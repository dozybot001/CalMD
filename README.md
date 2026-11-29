<p align="center">
  <img src="docs/assets/calmd-logo.svg" width="72" height="72" alt="CalMD">
</p>

<h1 align="center">CalMD</h1>

<p align="center">A pure, quiet Markdown reader</p>

<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-0.3.0-476A5B" alt="Version 0.3.0"></a>
  <a href="https://github.com/dozybot001/CalMD/actions/workflows/ci.yml"><img src="https://github.com/dozybot001/CalMD/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/dozybot001/CalMD" alt="License"></a>
</p>

<p align="center">
  <a href="https://tenonai.cn/products/calmd/">Website</a> · <a href="#documentation">Docs</a> · <a href="README.zh-CN.md">简体中文</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/calmd-reader-en-dark.png">
  <img src="docs/assets/calmd-reader-en-light.png" alt="CalMD showing a note on retrying with backoff on the paper theme: a quiet header bar above one column of serif text with a formula, a code block and a diagram">
</picture>

CalMD opens a local `.md` file, or a whole folder, in the browser and shows it as a quiet page for reading. There is no editor toolbar and no backend, and no file leaves your computer. It is for reading long documents such as READMEs, RFCs and essays.

## Quick start

Requires Node.js 22.12 or later.

```bash
npm install
npm run dev        # start the local dev server
npm run build      # build static files into dist/
npm test           # run the tests
```

## Features

- **Full-screen reading**: press `F` to go full screen; the header fades out as you scroll down.
- **Local files and folders**: drag in or pick a `.md` file, paste with `Cmd/Ctrl + V` or `V`, or open a folder so relative images and links between documents work. In Chromium-based browsers a saved file reloads in place and keeps your scroll position (`R` reloads by hand).
- **Paper themes and layout**: four color themes (`1`–`4`, `D` switches day and night), serif, sans-serif or monospace text (`Y`), five column widths (`W`) and three line spacings (`L`). A link can set the brightness and language too: add `?theme=light` or `?theme=dark`, and `?lang=en` or `?lang=zh`, to the address.
- **Single-key controls**: `J`/`K` scroll, `N`/`P` jump between sections, `G`/`Shift+G` go to the start or end, `,`/`.` switch documents in a folder; `?` lists every shortcut.
- **Focus mode**: `S` dims the paragraphs around the one you are reading.
- **Contents on demand**: a thin progress line at the top, the outline on `T` and the folder's documents on `B`.
- **Keyboard and screen readers**: every control can be reached with `Tab` and shows a focus ring, dialogs keep focus inside and hand it back when closed, and buttons, switches and panels announce their state. Text meets WCAG AA contrast in all four themes, and motion is reduced when the system asks for it.
- **Faithful CommonMark and GFM**: tables, task lists, GitHub alerts, front matter, code copy buttons, KaTeX math, Mermaid diagrams on demand and image zoom, without changing what the source says.

## Documentation

- [Changelog](CHANGELOG.md)
- [Project conventions](AGENTS.md), in Chinese

## Where your data goes

CalMD has no accounts and no server. Documents are parsed and sanitized with DOMPurify in your browser. Preferences, the recent-documents list and the document you have open are kept in this browser's storage (localStorage and IndexedDB), so a refresh brings you back to where you were. For a folder, that copy includes its Markdown files and images, up to 64 MB; it is removed when you go back to the home page or open something else. Nothing is uploaded.

The full texts are the [Privacy Policy](docs/legal/privacy.en.md) and the [Terms of Service](docs/legal/terms.en.md); both also open from About CalMD inside the app.

## Contributing

Bug reports, ideas and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Please report security problems privately, as described in [SECURITY.md](SECURITY.md), and not in a public issue.

## License

[MIT](LICENSE). Copyright (c) 2026 Tenon Artificial Intelligence Technology Co., Ltd. (长沙榫卯人工智能科技有限公司)

---

<p align="center">
  Publisher&emsp;<a href="https://tenonai.cn/"><img src="docs/assets/tenon-mark.svg" width="20" height="20" align="absmiddle" alt="Tenon AI logo"> <b>Tenon AI</b></a>
</p>
