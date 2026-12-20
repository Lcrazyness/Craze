# CrazE Launcher

A personal browser-based launcher for selected CrazE games and projects.

**Live site:** https://lcrazyness.github.io/Craze/

## Repository layout

- `index.html` — main launcher.
- `studio.html` — CrazE Studio, the library editor.
- `data/games.json` — public collection catalog.
- `games/` — browser game packages uploaded from Studio.
- `assets/covers/` — uploaded thumbnails.
- `assets/css/` — launcher and Studio styles.
- `assets/js/` — launcher and Studio logic.
- `.github/workflows/pages.yml` — GitHub Pages deployment.

## Add games

Open **https://lcrazyness.github.io/Craze/studio.html**.

Studio supports:
- Linking an existing browser game with a Play URL.
- Uploading a self-contained HTML file.
- Pasting a complete HTML document.
- Uploading a ZIP package with `index.html`, CSS, JavaScript, images, audio, fonts, and WebAssembly assets.
- Uploading a thumbnail from your computer.
- Editing or removing entries already in the catalog.

For ZIP packages, put `index.html` at the root (or inside one top-level folder). The current upload limits are 30 files, 25 MB total extracted size, and 10 MB per file. Very large builds should be hosted in a separate repository and linked by URL.

Studio writes the new files and catalog using GitHub's API in one commit. No separate server, database, Node process, or backend is required. To publish, create a fine-grained GitHub token restricted to this repository with **Contents: Read and write** permission. The token is kept in page memory only and is not stored in browser storage or committed to the repository.

## What code can run?

GitHub Pages serves static browser files: HTML, CSS, JavaScript, images, audio, and suitable WebAssembly builds. A ZIP must be a finished browser build. It cannot run Node.js server code, Python servers, PHP, or other backend processes.

A normal Windows `.exe` cannot be launched natively inside a browser. If a game can be built for WebAssembly or exported as an HTML5/browser game, that browser build can be added here. Otherwise, link to its download or source repository and let users run it outside the browser.

## Publish

GitHub Pages deploys through the Actions workflow on pushes to `main`. The launcher and uploaded browser games are static files.
