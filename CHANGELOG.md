# Changelog

All notable changes to **RTL Markdown Studio** will be documented in this file.
This project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [v1.5.1] - 2026-12-21

- Release v1.5.1

## [v1.5.0] - 2026-11-07

### 🚀 Features
- feat(diagrams): improve Mermaid rendering (5d73f9a)

## [v1.4.1] - 2026-11-06

### 🐛 Bug Fixes
- fix(math): normalize compact display equations (fdcbebd)

## [v1.4.0] - 2026-10-29

### 🚀 Features
- feat(ui): display application version badge in top navigation header (d651a23)

## [v1.3.5] - 2026-10-29

### 🐛 Bug Fixes
- fix(katex): prevent collapsed fbox overlay from creating vertical line artifact in boxed formulas (2748053)

## [v1.3.4] - 2026-10-25

### 🐛 Bug Fixes
- fix(math): support double-backslash delimiters and unescape subscripts (3ea964a)
- fix(table): enable intrinsic max-width horizontal scroll and prevent cell text squishing (9be2774)

## [v1.3.3] - 2026-10-14

### 🐛 Bug Fixes
- fix(bidi): align table cells by text direction (057425d)
- fix(bidi): prevent parenthesis tearing and trailing punctuation scramble in mixed text tokenization (c64ff98)

## [v1.3.2] - 2026-10-13

- Release v1.3.2

## [v1.3.1] - 2026-10-13

### 🐛 Bug Fixes
- fix(bidi): prevent parenthesis tearing and trailing punctuation scramble in mixed text tokenization (c64ff98)

## [v1.3.0] - 2026-10-02

### 🚀 Features
- feat(math): support standard LaTeX delimiters and Persian KaTeX typography (66b4aa6)

### 🐛 Bug Fixes
- fix(math): resolve KaTeX boxed border collapse using content wrapper (d55fda2)
- fix(math): prevent horizontal collapse of KaTeX boxed formulas with stretchy containers (d326f09)

## [v1.2.2] - 2026-09-28

### 🐛 Bug Fixes
- fix(bidi): enforce LTR layout on technical and numeric list containers (8e8cc0f)

## [v1.2.1] - 2026-09-24

### 🐛 Bug Fixes
- fix(bidi): prioritize primary RTL script to prevent false LTR block alignment (0cdcad4)

## [v1.2.0] - 2026-09-24

### 🚀 Features
- feat(release): automate git push of commits and tags during release (acd9aae)

## [v1.1.0] - 2026-09-24

### 🚀 Features
- feat(bidi): implement bidirectional script detection, English sentence auto-alignment, and test suite (17162da)
- feat(ui): disable nextjs development indicator badge (844a5d9)
- feat(ci): add github pages automated deployment and live web link (9c1f084)
- feat(dx): support commit-driven semver bump and add issue templates (f80001d)

### 🐛 Bug Fixes
- fix(ci): pin pnpm 10 and upgrade node to 22 in github workflows (d76435e)

### 🛠️ Improvements & Maintenance
- docs: streamline readme content and update maintainer perspective (9bf98a4)
- chore(dx): configure peer engineering guidelines across antigravity, codex, and cursor (2bc159a)
- chore(license): set the developer fullname (3ff0426)

## [v1.0.0] - 2026-09-24

### 🚀 Features
- **Strict BiDi Isolation Engine**: Solves symbol flipping, bracket inversion, and punctuation displacement in mixed RTL (Persian/Arabic) and LTR content.
- **LaTeX Math Support (KaTeX)**: Full rendering support for inline formulas (`$E=mc^2$`) and display equations with fractions, roots, matrices, and summations.
- **Dynamic Mermaid.js Integration**: Client-side SVG generation for flowcharts, sequence diagrams, and state diagrams with RTL text support.
- **Interactive Split-Pane Studio**: Live side-by-side editing and rendering, quick insertion toolbar, and custom view modes (Split, Editor only, Preview only).
- **Code Block Formatter**: Syntax formatting with one-click copy functionality and language badges.
- **CSS Logical Properties**: Responsive tables, blockquotes with right borders, and properly aligned bullet points.
- **Release Automation**: Integrated version controller and release pipeline with `pnpm release`.
