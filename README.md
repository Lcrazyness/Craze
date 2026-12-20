# CrazE Launcher

A personal, browser-based library for selected games and projects created by CrazE.

**Live site:** https://lcrazyness.github.io/Craze/

## Repository structure

```text
Craze/
├── .github/workflows/pages.yml  # Publishes the static site to GitHub Pages
├── assets/
│   ├── covers/                  # Uploaded game/project thumbnails
│   ├── css/
│   │   ├── styles.css           # Main launcher design
│   │   ├── player.css           # Embedded player and fullscreen control
│   │   └── studio.css           # Creator Studio design
│   ├── js/
│   │   ├── app.js               # Library, search, cards, and game player
│   │   └── studio.js            # GitHub-backed library editor
│   └── favicon.svg
├── data/
│   └── games.json               # Public launcher catalog
├── index.html
└── studio.html                  # Add/edit/remove games and projects
```

## Add games using CrazE Studio

Open **https://lcrazyness.github.io/Craze/studio.html**.

1. Create a GitHub fine-grained personal access token.
2. Under repository access, choose **Only select repositories** and select **Lcrazyness/Craze**.
3. Under repository permissions, set **Contents** to **Read and write**. Leave other permissions off.
4. Paste the token into CrazE Studio and connect.
5. Fill in the title, description, category, links, and optional cover image. Publish.

Studio uploads the cover to `assets/covers/` and updates `data/games.json` through GitHub's API. You do not have to edit code or upload images by hand. The token stays in the page's memory only; it is not saved in localStorage or committed to the repository. Disconnect or close the page to clear it. Do not paste the token on a shared or untrusted computer.

**Important:** Publishing through Studio still creates commits in this GitHub repository. That is how the public launcher gets a shared, permanent catalog without a separate server or database.

## Game links and iframe support

- `playUrl` is the public browser version. If there is no `embedUrl`, the launcher opens the game in a new tab.
- `embedUrl` is optional. Set it only if the target website allows iframe embedding.
- The embedded player has its own fullscreen button. The browser can still block fullscreen requests in some environments, and some sites block iframe embedding entirely.
- `repoUrl` links to the source repository.
- A project can be listed without a playable URL while it is still in development.

## Hosting

The launcher is a static website hosted by GitHub Pages. The workflow in `.github/workflows/pages.yml` deploys after changes to `main`. There is no Node.js server, API server, or database to maintain.
