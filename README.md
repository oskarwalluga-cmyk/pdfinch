<div align="center">
  <img src="public/icon.svg" alt="PDFinch" width="84" height="84" />
  <h1>PDFinch</h1>
  <p><strong>A fast, offline PDF toolkit.</strong><br/>
  Merge, split, convert and clean up PDFs right in your browser — your files never get uploaded anywhere.</p>
</div>

---

## What & why

PDFs are everywhere, but most online PDF tools quietly upload your documents to a
server you don't control. That's a non-starter for contracts, medical records,
financial statements, or anything confidential.

**PDFinch does all its work locally in your browser.** Nothing is uploaded —
every merge, split, rotate, and conversion runs on your own device using
[`pdf-lib`](https://github.com/Hopding/pdf-lib) and
[`pdf.js`](https://github.com/mozilla/pdf.js). It works fully offline, installs
as a desktop app or PWA, and is priced as a simple one-time purchase — no
subscription, no account, no tracking.

The wedge: clean UX + 100% local processing + a fair one-time price. Free tools
prove the demand but monetize at ~$0 and feel clunky; the premium incumbents are
expensive subscriptions. PDFinch owns "paid, private, pleasant."

## Features

**Free**
- **Merge** — combine multiple PDFs, drag to reorder, download.
- **Split / extract** — pull out page ranges (e.g. `1-3,5,8-10`) or split every N pages.
- **Reorder & delete pages** — thumbnail grid, drag to reorder, click to mark for deletion, export.
- **Rotate pages** — select pages and rotate 90° / 180° / 270°.
- **Images → PDF** — drop PNG/JPG, reorder, export as a PDF with fit/scale options.
- **Extract text** — pull selectable text from a PDF and save it as `.txt`.

**Pro** (one-time unlock)
- **PDF → Images** — render every page to a high-resolution PNG and download.
- **Add page numbers** — choose position and format, stamped onto the PDF.
- **Watermark / stamp** — diagonal or centered text watermark with adjustable opacity.
- **Compress (basic)** — lossless re-save, plus an optional image down-sampling pass for scan-heavy PDFs.
- **No output stamp** — removes the subtle "Made with PDFinch" footer from exports.

Every tool has drag-and-drop input, page thumbnails where relevant, and a clear
banner reminding you that **nothing is uploaded**.

## Screenshots

> Placeholder — see `docs/screenshot.png` (add a real screenshot before launch).

![PDFinch screenshot](docs/screenshot.png)

## Tech stack

- [Vite](https://vitejs.dev/) + vanilla TypeScript (no framework)
- [`pdf-lib`](https://github.com/Hopding/pdf-lib) for PDF creation & manipulation
- [`pdfjs-dist`](https://mozilla.github.io/pdf.js/) for rendering, thumbnails, and text extraction
- [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) for an offline-capable installable PWA
- [Tauri 2](https://tauri.app/) for the desktop builds (Windows / macOS / Linux)

## Getting started

```bash
npm install
npm run dev      # start the dev server (http://localhost:5173)
npm run build    # production build to ./dist
npm run preview  # preview the production build
```

The build output in `dist/` is a static SPA that works fully offline — host it
anywhere (or open it from disk).

## Desktop build (Tauri)

A Tauri 2 scaffold lives in `src-tauri/`. With the
[Tauri prerequisites](https://tauri.app/start/prerequisites/) installed:

```bash
npm install -g @tauri-apps/cli   # or use npx
npm run build                    # build the web app first
npx tauri build                  # produce native installers
```

CI builds installers for Windows, macOS, and Linux automatically when you push a
`v*` tag (see `.github/workflows/release.yml`).

## Privacy

PDFinch makes **no required network calls**. Your documents are read into memory,
processed locally, and offered back to you as a download. They are never sent
anywhere. The only optional network call is license-key verification at
activation time (see `src/pro.ts`), and even that fails open so the offline
desktop app keeps working.

## License

[MIT](LICENSE) © 2026 Oskar Walluga.

The MIT license covers the source code. Commercial **Pro licenses** for the
hosted/distributed product are sold separately — see
[MONETIZATION.md](MONETIZATION.md).

---

Made by Oskar Walluga.
