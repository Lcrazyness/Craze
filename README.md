# CrazE Launcher

A personal, browser-based library for selected games and projects created by CrazE.

**Live site:** https://lcrazyness.github.io/Craze/

## What this repository contains

```text
Craze/
├── .github/
│   └── workflows/
│       └── pages.yml       # Deploys the static site to GitHub Pages
├── assets/
│   ├── css/
│   │   └── styles.css      # Launcher design and responsive layout
│   ├── js/
│   │   ├── app.js          # Search, filters, cards, details, and player
│   │   └── catalog.js      # The games and projects shown in the launcher
│   └── favicon.svg
├── index.html
└── README.md
```

## Add a game or project

1. Open `assets/js/catalog.js`.
2. Copy one existing object in `window.CRAZE_GAMES`.
3. Change its `id`, `title`, `type`, `description`, URLs, art, and tags.
4. Commit the change. The launcher updates when GitHub Pages deploys.

Example:

```js
{
  id: "my-new-game",
  title: "My New Game",
  type: "game",
  status: "Playable",
  description: "A short description of the game.",
  playUrl: "https://yourname.github.io/my-new-game/",
  embedUrl: "https://yourname.github.io/my-new-game/",
  repoUrl: "https://github.com/yourname/my-new-game",
  cover: "assets/covers/my-new-game.png",
  art: "linear-gradient(135deg,#315b85,#1c233c)",
  artTitle: "MY NEW GAME",
  artSubtitle: "BROWSER GAME",
  tags: ["Action", "Browser game"],
  featured: false
}
```

### Playing without a backend server

CrazE Launcher is a static website. It does not need Node.js, an API server, or a database. Browser games can be hosted as static sites (for example, with GitHub Pages) and linked from the catalog.

- `playUrl`: the public browser version. Use this when the game should open in a new tab.
- `embedUrl`: optional. Set this to a URL only when that website allows iframe embedding. Leave it `null` to open the game externally instead.
- `repoUrl`: the GitHub source repository.
- `cover`: optional cover image path inside this repository.

Some sites block iframe embedding through their security headers. For those games, the launcher opens the game's own website in a new tab. Desktop-only games and projects without a browser build can still appear in the library with just a `repoUrl`.

## Publish with GitHub Pages

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, select **GitHub Actions** as the source.
3. The workflow in `.github/workflows/pages.yml` deploys the site after pushes to `main`.
4. Open the Pages URL shown in Settings → Pages.

No separate hosting server is needed for the launcher or for static browser games.
