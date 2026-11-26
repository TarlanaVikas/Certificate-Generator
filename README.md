<div align="center">

<img src="assets/images/logo-mark.svg" alt="Certificate Generator logo" width="84" height="84" />

# Certificate Generator

**Design, issue and verify professional certificates, one at a time or hundreds at once.**

Live preview · Six crafted templates · QR verification · Print-quality PDF · Bulk CSV generation

</div>

<br />

![Certificate Generator studio in dark mode](docs/screenshots/studio-dark.jpg)

## Overview

Certificate Generator is a browser-based studio for creating polished, verifiable certificates for courses, workshops, conferences, training programmes and awards. You shape the wording and design on the left, watch the certificate update live on the right, and download a print-ready A4 PDF. For larger groups, import a CSV and export every certificate as a single ZIP.

Everything runs locally in the browser. There is no account, no server and no upload: recipient names, logos and signatures never leave the device.

## Key features

| | |
| --- | --- |
| **Live preview** | The certificate redraws as you type, with ghost placeholders for fields you have not filled in yet. |
| **Thirty-five templates** | Thirty-five distinct certificate styles, from formal archival frames to vivid modern, nature-inspired and technical designs. |
| **Deep customisation** | Accent colour (presets or any custom colour), paper tone, three typeface pairings, date style, seal and QR toggles. |
| **Your branding** | Upload a logo and signature images, add up to two signatories, or fall back to an automatic monogram and handwritten-style signature. |
| **Unique IDs and QR verification** | Every certificate gets a unique ID (`CG-7K4M-Q9XD` by default, prefix configurable) and a QR code that opens the built-in Verify page. |
| **High-quality PDF** | A4 landscape, Standard (2×) or High (3×) quality, with document metadata and a clickable QR link. |
| **Bulk generation** | Import a CSV, fix problems inline, preview each recipient, then download a ZIP of PDFs plus a manifest CSV. Progress and cancel are built in. |
| **History and management** | Search, filter by template, type or date, sort, preview, re-download, copy verification links, select many, delete, and export a CSV log. |
| **Smart text fitting** | Long names and course titles shrink to fit instead of overflowing. |
| **Light and dark themes** | A premium dark theme by default, with a light theme that is remembered across visits. |
| **Responsive and accessible** | Desktop, tablet and mobile layouts, keyboard navigation, focus management in dialogs, and full `prefers-reduced-motion` support. |

## Screenshots

| Template picker (live thumbnails) | Noir template with a custom accent |
| --- | --- |
| ![Template picker](docs/screenshots/templates.jpg) | ![Noir template](docs/screenshots/studio-noir.jpg) |

| Bulk import with validation | History |
| --- | --- |
| ![Bulk import](docs/screenshots/bulk-import.jpg) | ![History](docs/screenshots/history.jpg) |

| Verification result | Light theme |
| --- | --- |
| ![Verify page](docs/screenshots/verify.jpg) | ![Light theme](docs/screenshots/studio-light.jpg) |

<p align="center"><img src="docs/screenshots/mobile.jpg" alt="Mobile layout" width="260" /></p>

## Main functionalities

### Studio
The studio is split into a four-tab editor and a live stage.

- **Recipients** – a single recipient (name, course or achievement, type, date), or a CSV import for many.
- **Wording** – one-click styles (Completion, Achievement, Appreciation, Participation, Excellence) plus editable title, the lines above and below the name, and an optional footer note.
- **Design** – template picker with live thumbnails of *your* content, colour, paper, typeface, date style, seal, QR and PDF quality.
- **Issuer** – organisation name and logo, up to two signatories with optional signature images, ID prefix and the public verification URL.

Settings are saved automatically, so a refresh never loses your work.

### Bulk generation
The CSV importer accepts the original column layout (`name, date_of_event, event_name, event_type`) and common aliases such as `recipient`, `course` and `date`. Rows are validated as you edit: missing names or courses are flagged, exact duplicates are detected and can be removed in one click, and rows with problems are skipped from the export rather than silently producing blank certificates. Dates like `15-03-2024`, `2024-03-15` and `03/25/2024` are understood and shown in your chosen style. The ZIP contains one PDF per recipient and a `certificates.csv` manifest with every ID and verification link.

### Verification
Each QR code encodes a link to the Verify page together with the certificate's key details (ID, recipient, course, date, issuer) and a short integrity code derived from them with SHA-256. The Verify page recomputes that code and reports one of three outcomes: verified, details do not match, or unreadable. Certificates issued from the current browser can also be looked up by ID.

> **What verification does and does not prove.** Because the app has no server, verification is tamper-evidence: it detects a printed or shared link whose details were altered after issue. It cannot prove who created a certificate, since anyone can generate a well-formed link. For high-stakes use, host the app at a public address, set it in **Issuer → Verification page URL**, and confirm authenticity with the issuer.

## Technology stack

- **Front end:** semantic HTML5, modern CSS (custom properties, grid, flexbox) and framework-free JavaScript, no build step.
- **Rendering and export:** [html2canvas](https://github.com/niklasvh/html2canvas), [jsPDF](https://github.com/parallax/jsPDF) and [JSZip](https://github.com/Stuk/jszip), rendered in an isolated iframe so exports stay fast.
- **Data handling:** [PapaParse](https://github.com/mholt/PapaParse) for CSV and [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) for QR codes.
- **Typography:** Instrument Serif and Hanken Grotesk for the interface; Playfair Display, Cormorant Garamond, Pinyon Script and Jost for certificates. All fonts and libraries are self-hosted, so the app works offline.
- **Persistence:** `localStorage` for settings, drafts and history (images are de-duplicated).
- **Testing:** dependency-free unit tests for hashing, identifiers, dates and verification, plus a Playwright end-to-end smoke test covering validation, single and bulk export, history, verification and tamper detection.

## Design system

Warm graphite neutrals with brushed-brass accents. The palette deliberately avoids blue, violet and neon tones. Motion is used sparingly: a single orchestrated entrance per page, restrained hover and focus micro-interactions, drifting ambient linework behind the interface, and animated progress and success states. Ambient effects pause while a PDF is being rendered, and all animation is disabled for visitors who prefer reduced motion.

## Project structure

```text
Certificate-Generator/
├── index.html              Application shell
├── css/
│   ├── app.css             Interface: tokens, themes, components, motion
│   ├── certificates.css    Certificate artwork (A4 landscape, 1123 × 794 px)
│   └── fonts.css           Self-hosted @font-face rules
├── js/
│   ├── core.js             Utilities, icons, storage, SHA-256, IDs, verification payloads
│   ├── templates.js        Themes, generative art, QR rendering, six template layouts
│   ├── model.js            Shared state, certificate model assembly, history records
│   ├── csv.js              CSV import, validation and export
│   ├── pdf.js              PDF and ZIP export
│   ├── ui.js               Toasts, dialogs, progress, theme switch, image handling
│   ├── studio.js           Studio view
│   ├── history.js          History view
│   ├── verifyview.js       Verify view
│   └── app.js              Routing, navigation and ambient background
├── vendor/                 Third-party libraries (see THIRD_PARTY_NOTICES.md)
├── assets/
│   ├── fonts/              Self-hosted woff2 files
│   ├── images/             Logo mark and favicon
│   └── samples/            Sample CSV
├── tests/
│   ├── core.test.js        Unit tests (no dependencies)
│   └── e2e_smoke.py        Browser end-to-end smoke test (Playwright)
└── docs/screenshots/       README images
```

## Notes and limitations

- **PDF content is raster.** Each page is a high-resolution image of the certificate, which guarantees the design prints exactly as previewed. Text in the PDF is therefore not selectable.
- **History lives in the browser.** Records are stored in `localStorage` on the device that issued them, and clearing site data removes them. Use **Export log** to keep a copy.
- **Language coverage.** Bundled certificate fonts cover Latin and Latin Extended scripts. Other scripts render with the visitor's system fonts.
- **QR links need a public address.** When the app is opened as a local file, QR codes point to that file on the same computer. Set a public verification URL for codes that work on other devices.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari. Features such as the colour-mixed result borders degrade gracefully on older engines.

## Licence

Released under the [MIT Licence](LICENSE). Bundled third-party components keep their own licences, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
