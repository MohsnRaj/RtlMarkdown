/**
 * BiDi (Bidirectional) Layout & Typography Engine
 *
 * Implements strict bidirectional isolation, automatic script detection,
 * and Left-to-Right (LTR) alignment for English sentences embedded in RTL text.
 */

export type Direction = 'rtl' | 'ltr' | 'neutral';

export interface BiDiToken {
  type: 'rtl' | 'ltr';
  text: string;
}

export interface RehypeBidiOptions {
  baseDirection?: 'rtl' | 'ltr';
}

/**
 * Regex matching Right-to-Left (RTL) scripts including Arabic, Persian,
 * Urdu, Kurdish, Pashto, and Hebrew.
 */
export const RTL_REGEX = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
export const RTL_REGEX_GLOBAL = new RegExp(RTL_REGEX.source, 'g');

/**
 * Regex matching Latin / LTR alphabetical characters.
 */
export const LATIN_REGEX = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/;
export const LATIN_REGEX_GLOBAL = new RegExp(LATIN_REGEX.source, 'g');

/**
 * Characters that are not RTL (i.e. Latin, digits, spaces, standard symbols).
 */
const NON_RTL_REGEX_GLOBAL = /[^\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g;

/**
 * HTML tags that must never have their internal text direction altered.
 */
export const EXCLUDED_TAGS = new Set([
  'code',
  'pre',
  'svg',
  'math',
  'annotation',
  'semantics',
  'script',
  'style',
]);

/**
 * Determines whether a given string has any RTL characters.
 */
export function hasRtlCharacters(text: string): boolean {
  return RTL_REGEX.test(text);
}

/**
 * Determines whether a given string has any Latin / LTR characters.
 */
export function hasLatinCharacters(text: string): boolean {
  return LATIN_REGEX.test(text);
}

/**
 * Detects the overall predominant direction of the text.
 *
 * Persian/Arabic scripts carry decisive structural weight because Perso-Arabic orthography
 * omits short vowels (making Persian words concise), whereas English technical terms and loanwords
 * are often long (e.g. 'feature', 'Transformer', 'Overfitting', 'Convolutional Neural Network').
 *
 * Sentences or headings that contain core Persian words (outside secondary parenthetical notes)
 * are intrinsically RTL. An English sentence with a secondary parenthetical Persian gloss
 * (e.g. 'React is a library (توسعه وب)') remains LTR.
 */
export function detectDirection(text: string): Direction {
  const rtlMatches = text.match(RTL_REGEX_GLOBAL) || [];
  const latinMatches = text.match(LATIN_REGEX_GLOBAL) || [];

  if (rtlMatches.length === 0 && latinMatches.length === 0) {
    return 'neutral';
  }

  // Pure Latin / LTR
  if (rtlMatches.length === 0) {
    return 'ltr';
  }

  // Pure RTL
  if (latinMatches.length === 0) {
    return 'rtl';
  }

  // Check primary text excluding secondary parenthetical notes/glosses (e.g. '(توسعه وب)')
  const textWithoutParentheses = text.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();

  // If after stripping parenthetical notes there are no RTL characters left,
  // the core text is genuinely English/LTR
  if (!hasRtlCharacters(textWithoutParentheses) && hasLatinCharacters(textWithoutParentheses)) {
    return 'ltr';
  }

  // When primary text contains Persian words outside parentheses,
  // it is intrinsically RTL regardless of how many characters the English loanwords have.
  return 'rtl';
}

/**
 * Finds the direction of the first strongly directional character in text.
 * Ignores leading whitespace, digits, emojis, and neutral punctuation.
 */
export function getFirstStrongDirection(text: string): 'rtl' | 'ltr' | null {
  for (const char of text) {
    if (RTL_REGEX.test(char)) return 'rtl';
    if (LATIN_REGEX.test(char)) return 'ltr';
  }
  return null;
}

/**
 * Checks whether text is predominantly LTR (Latin characters strictly outnumber RTL characters).
 */
export function isPredominantlyLtr(text: string): boolean {
  return detectDirection(text) === 'ltr';
}

/**
 * Checks whether text is predominantly RTL.
 */
export function isPredominantlyRtl(text: string): boolean {
  return detectDirection(text) === 'rtl';
}

/**
 * Checks whether a single line of text represents a standalone LTR sentence or block.
 * A line is considered an LTR sentence if it has Latin characters or numbers/symbols,
 * and zero RTL characters.
 */
export function isLtrLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return !hasRtlCharacters(trimmed) && (hasLatinCharacters(trimmed) || /[0-9]/.test(trimmed));
}

/**
 * Determines whether a block element (paragraph, heading, list item, list container, etc.)
 * should be rendered with LTR layout (dir="ltr" and bidi-ltr-block).
 *
 * A block is LTR if:
 * 1. It contains no RTL characters and contains Latin characters or numbers/symbols.
 * 2. Or, in mixed content, its primary direction is LTR and its first strong directional
 *    character is Latin.
 */
export function isLtrBlock(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  // Pure Latin / numeric / technical block with zero RTL characters
  if (!hasRtlCharacters(trimmed)) {
    return hasLatinCharacters(trimmed) || /[0-9]/.test(trimmed);
  }

  // Mixed block: must not start with RTL and must be predominantly LTR
  const firstStrong = getFirstStrongDirection(trimmed);
  return firstStrong === 'ltr' && isPredominantlyLtr(trimmed);
}

/**
 * Tokenizes a string of mixed RTL and LTR text into discrete directional segments.
 *
 * English phrases/sentences (including trailing sentence punctuation like periods,
 * question marks, exclamation marks, or closing parentheses) are captured as single
 * LTR tokens to prevent the Unicode Bidirectional Algorithm (UBA) from scrambling
 * punctuation when placed next to RTL characters.
 */
export function tokenizeBiDiText(text: string): BiDiToken[] {
  if (!text) return [];

  // Fast path: if text contains only RTL or only LTR, return immediately
  const containsRtl = hasRtlCharacters(text);
  const containsLatin = hasLatinCharacters(text);

  if (!containsRtl && containsLatin) {
    return [{ type: 'ltr', text }];
  }
  if (!containsLatin) {
    return [{ type: 'rtl', text }];
  }

  const segments: BiDiToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  // Reset regex lastIndex
  NON_RTL_REGEX_GLOBAL.lastIndex = 0;

  while ((match = NON_RTL_REGEX_GLOBAL.exec(text)) !== null) {
    const rawChunk = match[0];
    const matchStart = match.index;

    if (hasLatinCharacters(rawChunk)) {
      // Keep internal spaces and punctuation, but isolate boundary whitespace
      const leadingSpaceMatch = rawChunk.match(/^\s*/);
      const trailingSpaceMatch = rawChunk.match(/\s*$/);

      const leadingSpace = leadingSpaceMatch ? leadingSpaceMatch[0] : '';
      const trailingSpace = trailingSpaceMatch ? trailingSpaceMatch[0] : '';

      const trimmedContent = rawChunk.slice(
        leadingSpace.length,
        rawChunk.length - trailingSpace.length
      );

      let ltrStart = matchStart + leadingSpace.length;
      let content = trimmedContent;

      // If the matched chunk begins with punctuation directly following Persian text
      // (e.g., Persian period or colon preceding English), leave that punctuation in the RTL run.
      const leadingPunctMatch = content.match(/^([.,:;!?]+)\s+/);
      if (leadingPunctMatch) {
        content = content.slice(leadingPunctMatch[0].length);
        ltrStart += leadingPunctMatch[0].length;
      }

      // If the matched chunk ends with an unclosed opening delimiter (e.g., "HLS (" or "foo ["),
      // that delimiter opens the subsequent Persian/RTL clause. Leave that delimiter and any
      // preceding whitespace in the RTL run to prevent tearing parenthesized phrases.
      const trailingOpenMatch = content.match(/(\s*[\(\[\{«<"'“‘]+)$/);
      if (trailingOpenMatch) {
        content = content.slice(0, content.length - trailingOpenMatch[0].length);
      }

      // Trailing colons, semicolons, or commas on an inline English term or gloss
      // (e.g., "(Student Playback):" or "Method:") belong to the outer Persian sentence structure.
      // Keeping ":" inside the LTR token places it at the visual right edge, causing it to flip
      // adjacent to the preceding Persian text. Leave them in the RTL run.
      const trailingColonMatch = content.match(/(\s*[:;,]+)$/);
      if (trailingColonMatch) {
        content = content.slice(0, content.length - trailingColonMatch[0].length);
      }

      // Parenthesized or bracketed gloss followed by trailing sentence punctuation
      // (e.g., "(Student Playback)." or "[Note]!") where the punctuation belongs to the Persian sentence.
      const glossPunctMatch = content.match(/^[\(\[\{«<"'“‘].*[\)\]\}»>"'”’]([.,;!?]+)$/);
      if (glossPunctMatch) {
        content = content.slice(0, content.length - glossPunctMatch[1].length);
      }

      const trailingSpaces = content.match(/\s+$/);
      if (trailingSpaces) {
        content = content.slice(0, content.length - trailingSpaces[0].length);
      }

      if (hasLatinCharacters(content)) {
        if (ltrStart > lastIndex) {
          segments.push({ type: 'rtl', text: text.slice(lastIndex, ltrStart) });
        }
        segments.push({ type: 'ltr', text: content });
        lastIndex = ltrStart + content.length;
      }
    }
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'rtl', text: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'rtl', text }];
}

/**
 * Extracts raw textual content recursively from a HAST node.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getNodeText(node: any): string {
  if (!node) return '';
  if (node.type === 'text') return node.value || '';
  if (node.children && Array.isArray(node.children)) {
    return node.children.map(getNodeText).join('');
  }
  return '';
}

/**
 * Normalizes LaTeX math delimiters across a markdown document so that standard
 * LaTeX syntax (`\[ ... \]` for display math and `\( ... \)` for inline math)
 * is seamlessly converted into standard Markdown math syntax (`$$ ... $$` and `$ ... $`)
 * recognized by remark-math and KaTeX. Standalone `$$...$$` equations also get
 * delimiter-only lines so remark-math cannot mistake the first formula line for
 * fence metadata. Code blocks, inline code, and inline dollar math are preserved.
 */
export function normalizeMathDelimiters(content: string): string {
  if (!content) return '';

  let result = '';
  let i = 0;
  const len = content.length;
  const newline = content.includes('\r\n') ? '\r\n' : '\n';

  while (i < len) {
    // 1. Check for fenced code block at line start (or start of document)
    const isLineStart = i === 0 || content[i - 1] === '\n';
    if (isLineStart) {
      let indent = 0;
      while (indent < 3 && content[i + indent] === ' ') {
        indent++;
      }
      const fenceChar = content[i + indent];
      if (fenceChar === '`' || fenceChar === '~') {
        let fenceLen = 0;
        while (content[i + indent + fenceLen] === fenceChar) {
          fenceLen++;
        }
        if (fenceLen >= 3) {
          const fenceStr = fenceChar.repeat(fenceLen);
          let endOfBlock = len;
          let searchPos = i + indent + fenceLen;

          while (searchPos < len) {
            const nextNl = content.indexOf('\n', searchPos);
            const lineEnd = nextNl === -1 ? len : nextNl;
            const line = content.slice(searchPos, lineEnd);
            const trimmedLine = line.trimStart();
            const spaces = line.length - trimmedLine.length;

            if (spaces <= 3 && trimmedLine.startsWith(fenceStr)) {
              endOfBlock = nextNl === -1 ? len : nextNl + 1;
              break;
            }
            if (nextNl === -1) {
              endOfBlock = len;
              break;
            }
            searchPos = nextNl + 1;
          }

          result += content.slice(i, endOfBlock);
          i = endOfBlock;
          continue;
        }
      }
    }

    // 2. Check for inline code span: `+
    if (content[i] === '`') {
      let tickCount = 0;
      while (content[i + tickCount] === '`') {
        tickCount++;
      }
      const tickStr = '`'.repeat(tickCount);
      const closeIdx = content.indexOf(tickStr, i + tickCount);
      if (closeIdx !== -1) {
        const endOfSpan = closeIdx + tickCount;
        result += content.slice(i, endOfSpan);
        i = endOfSpan;
        continue;
      }
    }

    // 3. Check for existing display math: $$
    if (content[i] === '$' && content[i + 1] === '$') {
      const closeIdx = content.indexOf('$$', i + 2);
      if (closeIdx !== -1) {
        const endOfMath = closeIdx + 2;
        const lineStart = content.lastIndexOf('\n', i - 1) + 1;
        const nextNewline = content.indexOf('\n', endOfMath);
        const lineEnd = nextNewline === -1 ? len : nextNewline;
        const indent = content.slice(lineStart, i);
        const isStandalone = /^ {0,3}$/.test(indent)
          && /^[\t \r]*$/.test(content.slice(endOfMath, lineEnd));
        const mathContent = content.slice(i + 2, closeIdx);
        const hasDelimiterLines = /^[\t ]*\r?\n/.test(mathContent)
          && /\r?\n[\t ]*$/.test(mathContent);

        if (isStandalone && !hasDelimiterLines && mathContent.trim()) {
          const formula = mathContent.trim().replace(/\r?\n/g, `${newline}${indent}`);
          result += `$$${newline}${indent}${formula}${newline}${indent}$$`;
        } else {
          result += content.slice(i, endOfMath);
        }
        i = endOfMath;
        continue;
      }
    }

    // 4. Check for display math: \[ ... \] or \\[ ... \\]
    let bsCount = 0;
    while (i + bsCount < len && content[i + bsCount] === '\\') {
      bsCount++;
    }

    if ((bsCount === 1 || bsCount === 2) && content[i + bsCount] === '[') {
      const openLen = bsCount + 1;
      const openStart = i + openLen;
      let searchPos = openStart;
      let foundClose = -1;
      let closeLen = 0;

      while (searchPos < len) {
        // Disallow crossing markdown headers
        if (
          content[searchPos] === '\n' &&
          (content.startsWith('\n#', searchPos) || content.startsWith('\n##', searchPos))
        ) {
          break;
        }

        const idx = content.indexOf(']', searchPos);
        if (idx === -1) break;

        let cBs = 0;
        let cb = idx - 1;
        while (cb >= openStart && content[cb] === '\\') {
          cBs++;
          cb--;
        }

        if (cBs === 1 || cBs === 2) {
          foundClose = cb + 1;
          closeLen = cBs + 1;
          break;
        }
        searchPos = idx + 1;
      }

      if (foundClose !== -1) {
        let mathContent = content.slice(openStart, foundClose).trim();
        if (mathContent) {
          mathContent = mathContent.replace(/\\_/g, '_');
          const prefix = !result
            ? ''
            : result.endsWith('\n\n')
              ? ''
              : result.endsWith('\n')
                ? '\n'
                : '\n\n';
          result += `${prefix}$$\n${mathContent}\n$$\n\n`;
        }
        i = foundClose + closeLen;
        if (content[i] === '\r') i++;
        if (content[i] === '\n') i++;
        continue;
      }
    }

    // 5. Check for inline math: \( ... \) or \\( ... \\)
    if ((bsCount === 1 || bsCount === 2) && content[i + bsCount] === '(') {
      const openLen = bsCount + 1;
      const openStart = i + openLen;
      let searchPos = openStart;
      let foundClose = -1;
      let closeLen = 0;

      while (searchPos < len) {
        // Inline math cannot cross paragraph boundaries or markdown headers
        if (
          content.startsWith('\n\n', searchPos) ||
          content.startsWith('\r\n\r\n', searchPos) ||
          content.startsWith('\n#', searchPos)
        ) {
          break;
        }

        const idx = content.indexOf(')', searchPos);
        if (idx === -1) break;

        let cBs = 0;
        let cb = idx - 1;
        while (cb >= openStart && content[cb] === '\\') {
          cBs++;
          cb--;
        }

        if (cBs === 1 || cBs === 2) {
          foundClose = cb + 1;
          closeLen = cBs + 1;
          break;
        }
        searchPos = idx + 1;
      }

      if (foundClose !== -1) {
        let mathContent = content.slice(openStart, foundClose).trim();
        if (mathContent) {
          mathContent = mathContent.replace(/\\_/g, '_');
          result += `$${mathContent}$`;
        }
        i = foundClose + closeLen;
        continue;
      }
    }

    result += content[i];
    i++;
  }

  return result;
}

/**
 * Text-mode LaTeX commands whose RTL contents lack font metrics in KaTeX.
 */
const RTL_MATH_TEXT_COMMANDS = new Set([
  'text',
  'textrm',
  'textsf',
  'texttt',
  'textbf',
  'textit',
  'textup',
  'textnormal',
  'textmd',
  'hbox',
]);

/**
 * Finds the matching closing brace index for an opening `{` at `openIdx`,
 * respecting nested braces and backslash-escaped characters.
 */
function findMatchingBrace(source: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < source.length; i++) {
    const ch = source[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Injects zero-width vertical phantom struts (`\vphantom{(}`) alongside text-mode
 * LaTeX commands that contain RTL characters.
 *
 * KaTeX has no built-in font metrics for Arabic/Persian Unicode blocks, so it
 * computes height = 0 and depth = 0 for those glyphs and collapses underbraces,
 * overbraces, limits, and fraction padding straight through the text.
 * Appending `\vphantom{(}` (height 0.75em, depth 0.25em in KaTeX Main-Regular)
 * restores proportional vertical metrics at every math size while preserving
 * cursive shaping and horizontal width.
 */
export function addRtlMathStruts(tex: string): string {
  if (!tex || !hasRtlCharacters(tex)) return tex;

  let result = '';
  let i = 0;
  const len = tex.length;

  while (i < len) {
    if (tex[i] === '\\') {
      if (i + 1 >= len) {
        result += tex[i];
        break;
      }
      if (tex[i + 1] === '\\') {
        result += '\\\\';
        i += 2;
        continue;
      }

      if (/[A-Za-z]/.test(tex[i + 1])) {
        let cmdEnd = i + 1;
        while (cmdEnd < len && /[A-Za-z]/.test(tex[cmdEnd])) {
          cmdEnd++;
        }
        const cmdName = tex.slice(i + 1, cmdEnd);

        if (RTL_MATH_TEXT_COMMANDS.has(cmdName)) {
          let openIdx = cmdEnd;
          while (openIdx < len && (tex[openIdx] === ' ' || tex[openIdx] === '\t')) {
            openIdx++;
          }
          if (tex[openIdx] === '{') {
            const closeIdx = findMatchingBrace(tex, openIdx);
            if (closeIdx !== -1) {
              const commandExpr = tex.slice(i, closeIdx + 1);
              const inner = tex.slice(openIdx + 1, closeIdx);
              const trailing = tex.slice(closeIdx + 1);
              const alreadyStrutted = /^\s*\\vphantom\{\(/.test(trailing);

              if (hasRtlCharacters(inner) && !alreadyStrutted) {
                result += `{${commandExpr}\\vphantom{(}}`;
              } else {
                result += commandExpr;
              }
              i = closeIdx + 1;
              continue;
            }
          }
        }

        result += tex.slice(i, cmdEnd);
        i = cmdEnd;
        continue;
      }

      result += tex.slice(i, i + 2);
      i += 2;
      continue;
    }

    result += tex[i];
    i++;
  }

  return result;
}

export interface RehypeKatexRtlOptions {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rehypeKatex: (options?: any) => (tree: any, file: any) => any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  katexOptions?: Record<string, any>;
}

/**
 * Checks whether a HAST element's className includes any of the provided classes.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function hasAnyClass(node: any, targets: string[]): boolean {
  const className = node?.properties?.className;
  if (typeof className === 'string') {
    const parts = className.split(/\s+/);
    return targets.some((t) => parts.includes(t));
  }
  if (Array.isArray(className)) {
    return targets.some((t) => className.includes(t));
  }
  return false;
}

/**
 * Rehype plugin wrapper around `rehype-katex` that supplies vertical phantom
 * struts for RTL text inside math during layout, then restores the exact
 * unmodified TeX source inside MathML `<annotation encoding="application/x-tex">`.
 */
export function rehypeKatexRtl(options: RehypeKatexRtlOptions) {
  const { rehypeKatex, katexOptions } = options;
  const runKatex = rehypeKatex(katexOptions);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (tree: any, file: any) => {
    const originals = new Map<string, string>();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function injectStruts(node: any) {
      if (!node || !Array.isArray(node.children)) return;
      if (
        node.type === 'element' &&
        node.tagName === 'code' &&
        hasAnyClass(node, ['language-math', 'math-display', 'math-inline'])
      ) {
        const rawTex = getNodeText(node);
        const layoutTex = addRtlMathStruts(rawTex);
        if (layoutTex !== rawTex) {
          originals.set(layoutTex, rawTex);
          node.children = [{ type: 'text', value: layoutTex }];
        }
        return;
      }
      for (const child of node.children) {
        injectStruts(child);
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function restoreAnnotations(node: any) {
      if (!node || !Array.isArray(node.children)) return;
      if (
        node.type === 'element' &&
        node.tagName === 'annotation' &&
        node.properties?.encoding === 'application/x-tex' &&
        node.children.length === 1 &&
        node.children[0].type === 'text'
      ) {
        const original = originals.get(node.children[0].value);
        if (original !== undefined) {
          node.children[0].value = original;
        }
        return;
      }
      for (const child of node.children) {
        restoreAnnotations(child);
      }
    }

    injectStruts(tree);
    runKatex(tree, file);
    if (originals.size > 0) {
      restoreAnnotations(tree);
    }
  };
}

/**
 * Checks if a HAST element should be excluded from BiDi transformations.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isExcludedNode(node: any): boolean {
  if (!node || node.type !== 'element') return false;
  if (EXCLUDED_TAGS.has(node.tagName)) return true;

  const className = node.properties?.className;
  if (typeof className === 'string') {
    if (className.includes('katex') || className.includes('mermaid')) return true;
  } else if (Array.isArray(className)) {
    if (className.some((c: string) => c.includes('katex') || c.includes('mermaid'))) return true;
  }

  return false;
}

/**
 * Rehype plugin for Bidirectional Isolation and English Sentence Left-Alignment.
 *
 * Rules:
 * 1. Block elements (`p`, `h1`-`h6`, `li`, `blockquote`):
 *    - Predominantly LTR blocks receive `dir="ltr"` and `bidi-ltr-block` (enforcing left-alignment).
 *    - Predominantly RTL blocks receive `dir="rtl"` and `bidi-rtl-block`.
 * 2. Multi-line paragraphs:
 *    - Lines consisting of English sentences receive a block wrapper `<span dir="ltr" class="bidi-ltr-line">`
 *      ensuring they render left-aligned without breaking adjacent Persian lines.
 * 3. Mixed inline sentences and phrases:
 *    - Wrapped in `<bdi dir="ltr" class="bidi-ltr-isolate">` to isolate Latin text and trailing punctuation,
 *      eliminating the BiDi punctuation flip and layout scrambling.
 */
export function rehypeBidi(options: RehypeBidiOptions = {}) {
  const { baseDirection = 'rtl' } = options;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (tree: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function transform(node: any) {
      if (!node || !node.children || !Array.isArray(node.children)) return;
      if (isExcludedNode(node)) return;

      const tag = node.tagName;
      const isListContainer = tag === 'ul' || tag === 'ol';
      const isLeafBlock = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote'].includes(tag);
      const isTableCell = tag === 'th' || tag === 'td';

      if (isTableCell) {
        const fullText = getNodeText(node);
        node.properties = node.properties || {};
        const direction = node.properties.dir === 'ltr' || node.properties.dir === 'rtl'
          ? node.properties.dir
          : isLtrBlock(fullText) ? 'ltr' : hasRtlCharacters(fullText) ? 'rtl' : baseDirection;
        node.properties.dir = direction;

        // GFM's :--- marker adds align="left" to every cell. Let the cell's
        // detected direction control start alignment, while retaining centered columns.
        if (node.properties.align !== 'center') {
          delete node.properties.align;
          const existing = node.properties.className || [];
          const classes = Array.isArray(existing) ? existing : [existing];
          node.properties.className = [...classes, direction === 'ltr' ? 'bidi-ltr-block' : 'bidi-rtl-block'];
        }

        if (direction === 'ltr') return;
      } else if (isListContainer) {
        const fullText = getNodeText(node);
        node.properties = node.properties || {};

        if (isLtrBlock(fullText)) {
          node.properties.dir = 'ltr';
          const existing = node.properties.className || [];
          const classes = Array.isArray(existing) ? existing : [existing];
          node.properties.className = [...classes, 'bidi-ltr-block'];
        } else if (baseDirection === 'rtl') {
          node.properties.dir = 'rtl';
          const existing = node.properties.className || [];
          const classes = Array.isArray(existing) ? existing : [existing];
          node.properties.className = [...classes, 'bidi-rtl-block'];
        }
      } else if (isLeafBlock) {
        const fullText = getNodeText(node);
        node.properties = node.properties || {};

        if (isLtrBlock(fullText)) {
          node.properties.dir = 'ltr';
          const existing = node.properties.className || [];
          const classes = Array.isArray(existing) ? existing : [existing];
          node.properties.className = [...classes, 'bidi-ltr-block'];
          // Whole block is already LTR; no need to isolate inner text runs
          return;
        } else if (baseDirection === 'rtl') {
          node.properties.dir = 'rtl';
          const existing = node.properties.className || [];
          const classes = Array.isArray(existing) ? existing : [existing];
          node.properties.className = [...classes, 'bidi-rtl-block'];
        }
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const newChildren: any[] = [];

      for (const child of node.children) {
        if (child.type === 'text') {
          const val = child.value || '';

          if (val.includes('\n')) {
            const lines = val.split('\n');
            lines.forEach((line: string, idx: number) => {
              if (idx > 0) {
                newChildren.push({ type: 'text', value: '\n' });
              }

              if (isLtrLine(line)) {
                newChildren.push({
                  type: 'element',
                  tagName: 'span',
                  properties: { dir: 'ltr', className: ['bidi-ltr-line'] },
                  children: [{ type: 'text', value: line }],
                });
              } else {
                const tokens = tokenizeBiDiText(line);
                if (tokens.length > 1 || (tokens.length === 1 && tokens[0].type === 'ltr')) {
                  for (const tok of tokens) {
                    if (tok.type === 'ltr') {
                      newChildren.push({
                        type: 'element',
                        tagName: 'bdi',
                        properties: { dir: 'ltr', className: ['bidi-ltr-isolate'] },
                        children: [{ type: 'text', value: tok.text }],
                      });
                    } else {
                      newChildren.push({ type: 'text', value: tok.text });
                    }
                  }
                } else {
                  newChildren.push({ type: 'text', value: line });
                }
              }
            });
          } else {
            const tokens = tokenizeBiDiText(val);
            if (tokens.length > 1 || (tokens.length === 1 && tokens[0].type === 'ltr')) {
              for (const tok of tokens) {
                if (tok.type === 'ltr') {
                  newChildren.push({
                    type: 'element',
                    tagName: 'bdi',
                    properties: { dir: 'ltr', className: ['bidi-ltr-isolate'] },
                    children: [{ type: 'text', value: tok.text }],
                  });
                } else {
                  newChildren.push({ type: 'text', value: tok.text });
                }
              }
            } else {
              newChildren.push(child);
            }
          }
        } else {
          transform(child);
          newChildren.push(child);
        }
      }

      node.children = newChildren;
    }

    transform(tree);
  };
}

export default rehypeBidi;
