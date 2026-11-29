# Changelog

## Unreleased

### Changed

- **Screenshot script**: `npm run screenshots` now takes six views instead of one — the reader, the page with the header hidden, the landing page, a technical passage with code, a formula and a table, the shortcuts dialog, and focus mode — each in Chinese and English, light and dark. `npm run screenshots -- landing` retakes a single view. The app itself is unchanged.
- **Website link**: The Website link at the top of both READMEs now opens the CalMD page on tenonai.cn instead of the site's home page.

## 0.3.0 — 2026-11-29

### Added

- **About CalMD**: A dialog with the version and build number, a short description, the publisher, and links to the website, feedback by email and the source code. It opens from the bottom of the landing page and from the appearance panel while reading.
- **Privacy Policy and Terms of Service**: Both texts open inside the About dialog in the interface language, so the document being read stays where it is. The same texts are in `docs/legal/`.
- **Theme and language from a link**: `?theme=light` or `?theme=dark` and `?lang=en` or `?lang=zh` in the address set the brightness and the interface language. The choice is saved like any other preference and then removed from the address.
- **Link preview and home-screen icon**: Shared links show the CalMD logo with the title and description, and adding the page to a phone's home screen uses the CalMD icon.
- **Screenshot script**: `npm run screenshots` retakes the four README screenshots (Chinese and English, light and dark) from the sample notes in `scripts/`, using the local Chrome.

### Changed

- **The whole landing page is the drop area**: The dashed frame now runs around the whole window instead of a box in the middle, and it lights up in place while a file is dragged over any part of the page. The brand, the import buttons, recent documents and the notes are centred on one axis and toned down, so the drop prompt is the one thing that stands out.
- **One-line definition**: The landing page, the page title and description, the package description and both READMEs now use the same sentence: “A pure, quiet Markdown reader” (“纯粹、安静的 Markdown 阅读器”). The landing page title follows the interface language.

### Fixed

- **Local-only note**: The Chinese note at the bottom of the landing page no longer says the app never goes online. Images that a document links to by URL are loaded by the browser from their own site; documents are still never uploaded.
- **Diagram labels no longer cut off**: Mermaid diagrams are now laid out with the reading font and the width of the text column. Before, labels were measured with the interface font, so their ends were cut off when the text was set in serif or monospace. Gantt charts are drawn for the column width with text at its normal size, where they used to be drawn for the window width and shrunk to fit.
- **No leftover error graphic**: A diagram with a syntax error still shows its source, and no longer leaves Mermaid's error graphic at the bottom of the page.

## 0.2.0 — 2026-11-29

### Added

- **Full single-key keyboard control**: Added complete single-key navigation and reading controls (`J`/`K` smooth scroll, `N`/`P` next/prev heading, `G`/`Shift+G` top/bottom, `,`/`.` prev/next folder doc, `W`/`L`/`Y` width/spacing/font, `D` day/dark toggle, `B` file list, `M` header toggle, `H` home, `V` paste, `Shift+O` folder) with input-focus and modifier-key guards.
- **Live local document hot-reload, session restore & zero-flash dark boot**: Uses the browser File System Access API (`showOpenFilePicker`, `showDirectoryPicker`, drag-and-drop `getAsFileSystemHandle`) with `FileSystemObserver` / lightweight foreground checks to hot-reload edited local `.md` files in place while preserving scroll position (`R` for manual reload or clicking the live status indicator to re-authorize after refresh), persists the active reading session and scroll position across page refreshes via IndexedDB + `sessionStorage`, and eliminated light-theme flash when refreshing in dark themes.
- **Folders survive a refresh**: A document opened from a folder comes back after a refresh with its images, links to other documents and the file list. The folder's Markdown files and images are kept in this browser's IndexedDB (up to 64 MB) until you go back to the home page or open something else.
- **Same paragraph after a refresh**: The reading position is remembered by the block at the top of the window rather than as a share of the page, so a refresh returns to the same paragraph even when images above it have not loaded yet.
- **Keyboard and screen-reader access**: Every control shows a focus ring and can be reached with `Tab`. Opening the contents drawer, the appearance panel or a dialog moves focus into it and closing hands focus back; `Tab` stays inside an open dialog; the hidden header reappears when focus lands on it. Images can be enlarged with `Enter` or `Space`, and code blocks, tables, formulas and diagrams wider than the column can be focused and scrolled with the arrow keys. Buttons, tabs and the focus-mode switch announce their state, and their labels follow the interface language.
- **Reduced motion**: Transitions and smooth scrolling are turned off when the system asks for reduced motion.

### Changed

- **Quieter icon-first UI**: Replaced text-heavy reader bar and code copy controls with crisp SVG icons (floating copy icon on code blocks, icon-only reader chrome, icon + label landing actions and drawer tabs).
- **Editorial typography without console stripes**: Replaced legacy left-bar card styles on GitHub callouts (now subtle soft surfaces with 1px hairline border + semantic icons), active TOC items (soft highlight pill), and body blockquotes (pure transparent book-style indentation with a whisper-thin neutral hairline).
- **More line-width steps & number-free line spacing**: Expanded line width to 5 visual levels (Compact, Narrow, Book, Wide, Full — up to `1200px` for dense tables) and replaced raw line-height decimals with icon + label presets (Tight / Normal / Relaxed).
- **Refined reading details**: Unified table font inheritance with body typography, replaced disabled native task-list checkboxes with optically centered custom checkboxes matching the active theme, softened CJK punctuation opacity, and redesigned `「」`/`『』` corner brackets with low-noise geometric strokes while preserving original copyable text.
- **Readable secondary text and controls**: Muted text, code comments and code language labels now meet a 4.5:1 contrast ratio in all four themes, and the code copy icon is easier to see before you hover. The paste box, the focus-mode switch and task checkboxes have stronger outlines, and a selected icon-only button carries a small bar so the selection does not rely on tint alone.
- **Steadier dialogs**: Dialogs keep one height and scroll inside, with a fade at the bottom while there is more to read; the page behind no longer scrolls. The paste box grows with its content.

### Fixed

- **Appearance panel stays open**: Choosing a theme, font, width or spacing, toggling focus mode or switching language no longer closes the panel.
- **CommonMark / GFM fidelity**: Disabled `typographer` auto-replacements (preventing mutations like `Q3(c)` -> `Q3©` and altered quotes), fixed frontmatter parsing not to swallow prose between `---` horizontal rules, improved AST-based heading/TOC extraction (preserving underscores and stripping raw link syntax), unified indented and fenced code blocks without fabricated `text` labels, fixed loose/nested task lists, strict GFM alert parsing, natural table header wrapping, inline vs. standalone image display, relative `.md` link navigation inside folder bundles, and hardened `DOMPurify` against raw `<button>`/`<input>` controls.

### Security

- **Dependency updates**: Updated KaTeX, Mermaid and DOMPurify to releases with no known advisories. Diagrams keep the same flat look. Building from source now needs Node.js 22.12 or later.

## 0.1.0 — 2026-11-19

- Initial MVP of CalMD, a pure browser-based Markdown reader focused on immersive reading.
- Drag-and-drop and picker import for local `.md` files and folders (with automatic relative local image resolution and multi-file switching), plus instant clipboard paste.
- Fullscreen immersive reading mode (`F`), auto-hiding floating header, reading progress hairline, and paragraph Focus Mode (`S`).
- Four reading themes (Paper, Sepia, Mist, Ink), three typeface families (Serif, Sans, Mono), adjustable font size, measure, and line height.
- GFM tables, task lists, GitHub-style alerts, YAML frontmatter, Highlight.js code blocks with copy button, KaTeX math, lazy-loaded Mermaid diagrams, click-to-zoom lightbox, and strict DOMPurify XSS sanitization.
- Local reading history with scroll position restore via IndexedDB, and bilingual Chinese / English UI.
