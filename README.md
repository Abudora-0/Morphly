<div align="center">

<img src=".github/banner.svg" alt="Morphly" width="100%" />

<br />

[![License: all rights reserved](https://img.shields.io/badge/license-All_rights_reserved-141414?style=flat-square)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-141414?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-2B579A?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-141414?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com)
[![Deployed on Vercel](https://img.shields.io/badge/deployed-vercel-141414?style=flat-square&logo=vercel&logoColor=white)](https://morphlyy.vercel.app)

[![.DOCX](https://img.shields.io/badge/.DOCX-2B579A?style=flat-square)](#)
[![.XLSX](https://img.shields.io/badge/.XLSX-217346?style=flat-square)](#)
[![.PPTX](https://img.shields.io/badge/.PPTX-C8410C?style=flat-square)](#)
[![Notes .PDF](https://img.shields.io/badge/NOTES_.PDF-5B4B8A?style=flat-square)](#)

**Paste raw text or AI-generated output. Export a real Office file or a page of handwritten notes.**

[Live demo](https://morphlyy.vercel.app) · [Report a bug](https://github.com/Abudora-0/Morphly/issues)

English · [اردو](docs/i18n/README.ur.md) · [हिन्दी](docs/i18n/README.hi.md) · [简体中文](docs/i18n/README.zh-CN.md) · [Español](docs/i18n/README.es.md) · [Français](docs/i18n/README.fr.md) · [العربية](docs/i18n/README.ar.md)

</div>

---

Morphly converts pasted text, whether Markdown or raw output from ChatGPT, Claude, Gemini, or anywhere else, into a native `.docx`, `.xlsx`, or `.pptx` file, or into handwritten notes saved as a PDF. There are no accounts. Office files are built by your own Next.js server, and notes are drawn in your browser.

## Features

- Word, Excel and PowerPoint exports are real Office files. Headings, lists and tables use native Word styles, each table becomes its own Excel sheet with a filter, and headings start new slides.
- Handwritten notes, for English text, come in eighteen handwriting styles. Choose the ink, paper, lines and writing size, style single words, and give the pages the look of a phone photo.
- Nested and numbered lists, task boxes, footnotes, links and code blocks survive the conversion.
- Long content continues on a new slide instead of running off the edge.
- Each format has its own options: page size and title page for Word, overview sheet and frozen header for Excel, slide size and title slide for PowerPoint.
- An image on its own line, `![alt](url)`, is embedded in Office files after server-side checks (see [Security](#security)). Images inside a sentence are left out, and handwritten notes show a picture's description instead of the picture.
- Smart Format is an optional pass through a local [Ollama](https://ollama.com) model that tidies messy input before conversion.

## Handwritten notes

Choose Notes .pdf in the workspace. The panel previews the first four pages, and Export .pdf saves all of them.

The settings on the right cover the handwriting (eighteen styles), text size, ink (five colours), paper (white, cream or yellow), lines (ruled, grid, dots or plain), look and page size (A4 or Letter). The Photo look tilts the page slightly and adds uneven light, shadow and grain.

To style particular words, select them in the text box and press a button above it, or use Ctrl+B, Ctrl+I and Ctrl+U (Cmd on a Mac). Bold and italic are ordinary Markdown, so those two shortcuts work for every format. The other buttons add small tags, which you can also type yourself:

```
{red}red ink{/red}   {blue}blue{/blue}   {green}green{/green}
{highlight}marked{/highlight}   {underline}underlined{/underline}   {big}larger{/big}
```

Word, Excel and PowerPoint exports ignore these tags. Words inside tables keep the page's ink.

### Your own handwriting

Choose **+ My handwriting**, download the sheet and print it. Write each letter, number and mark in its box, photograph the page with all four black squares showing, and tap the squares on the photo. Morphly cuts out your letters and writes the notes with them. Filling two or three pages gives each letter more than one version.

Letters do not join as they would in cursive, and a dim or blurry photo gives rough edges. Characters that are not on the sheet are written with a built-in hand.

You can also upload a `.ttf`, `.otf`, `.woff` or `.woff2` font of up to 5 MB. Both are kept in your browser's storage and are never sent to the server.

The pages are drawn on a canvas with slightly uneven letters and lines, so the result looks written rather than typed. It is still a font, not a copy of anyone's handwriting. Each page is stored as an image, which means the text in the PDF can't be selected or searched.

The fonts come from Google Fonts. They are downloaded when the app is built and served by the app itself.

## How it works

One parser feeds every format:

```
Pasted text
   │
   ▼
Parser (deterministic Markdown, or Smart Format via a local Ollama model)
   │
   ▼
MorphlyDocument (headings, paragraphs, lists, tables, quotes, code, images, dividers)
   │
   ├──► docx generator  (Word)
   ├──► xlsx generator  (Excel: tables become their own sheets)
   ├──► pptx generator  (PowerPoint: headings become slide breaks)
   └──► notes renderer  (handwritten PDF, in the browser)
```

The parsing and schema logic lives in [`lib/parser/`](lib/parser). The Office generators are in [`lib/generators/`](lib/generators) and the notes renderer is in [`lib/notes/`](lib/notes).

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), paste some text, pick a format, and export.

Run the test suite with:

```bash
npm test
```

It runs as two projects: `lib` covers the parser, generators, and image safety under Node, while `components` renders the UI under jsdom. Target one with `npm test -- --project lib`.

Export settings (chosen format and its per-format options) are remembered in `localStorage` under `morphly.export-preferences.v1`. Nothing else is stored, and the record is validated field by field on read, so an edited or outdated one degrades to defaults rather than reaching the generators.

## Smart Format (optional)

Smart Format uses a local [Ollama](https://ollama.com) model to restructure messy, non-Markdown input into clean Markdown before conversion. It's entirely optional, since the deterministic parser works without it.

1. Install Ollama and pull a model: `ollama pull llama3.1`
2. Run `ollama serve`
3. Copy `.env.local.example` to `.env.local` and adjust `OLLAMA_HOST` / `OLLAMA_MODEL` if needed

This only works when Morphly itself is running locally, since a deployed instance (e.g. on Vercel) has no network path to your machine's Ollama.

Because of that, Smart Format hides itself on a hosted deployment rather than offering a button that always fails, and `/api/smart-format` returns 404 there. Local development is unaffected. If you do host a reachable Ollama, set `OLLAMA_HOST` to it and the feature turns back on; `SMART_FORMAT=1` or `SMART_FORMAT=0` overrides the detection either way. The check runs at build time, so changing these on a deployment requires a rebuild.

## Security

- Rate limiting and a 100,000-character input cap on both API routes.
- Image fetching is SSRF-guarded: only `http(s)` and `data:` URLs are allowed, the DNS-resolved IP is checked against private/reserved ranges (including cloud metadata addresses) before every request and after every redirect hop, and fetches are capped by size and time.
- Image bytes are identified by signature, not by the server's `Content-Type`, and anything that is not a PNG, JPEG, or GIF is dropped before the dimension parser runs. The parser (`image-size`) has published infinite-loop advisories for its ICNS, JXL, and HEIF paths with no fixed release, and it selects a parser from the magic bytes, so checking first is what keeps those paths unreachable.
- A blocked or failed image degrades to a visible "unavailable" notice rather than silently failing the whole export.

## Project structure

- `app/api/convert`: POST `{ text, format, options }` → streams back the generated file
- `app/api/smart-format`: POST `{ text }` → cleaned Markdown via Ollama
- `components/workspace/`: the split-screen UI (source text, format tabs, per-format config, live structure preview)
- `lib/parser/`: Markdown → `MorphlyDocument` schema
- `lib/generators/`: `MorphlyDocument` → `.docx` / `.xlsx` / `.pptx`
- `lib/notes/`: page layout, canvas drawing and PDF writing for handwritten notes
- `lib/images/`: SSRF-safe image fetching and resolution
- `lib/llm/`: the Smart Format provider abstraction (Ollama today; swappable)

## Tech stack

Next.js (App Router) + TypeScript + Tailwind CSS, [`docx`](https://www.npmjs.com/package/docx), [`exceljs`](https://www.npmjs.com/package/exceljs), and [`pptxgenjs`](https://www.npmjs.com/package/pptxgenjs) for file generation, [`remark`](https://github.com/remarkjs/remark) for Markdown parsing, [Vitest](https://vitest.dev) for testing.

## License

© 2026 Muhammad Abdullah. All rights reserved. You may read the code and run it for your own use. Publishing or selling it needs written permission. See [LICENSE](LICENSE).
