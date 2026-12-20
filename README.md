# CrazE Launcher

A simple hub that automatically lists the public repositories owned by [Lcrazyness](https://github.com/Lcrazyness).

**Live site:** https://lcrazyness.github.io/Craze/

## How it works

- The launcher gets the public repository list directly from GitHub's public API.
- New public repositories appear automatically the next time the launcher syncs.
- Search, Games, Projects, and Backends & Tools filters help organize the list.
- Each card links to its GitHub repository. Known browser game/site URLs also get a Play or Open Website action.
- The launcher uses a local fallback snapshot if GitHub's public API is temporarily rate-limited.
- There is no separate server, database, token, Studio page, or manual catalog to maintain.

Only public repositories can be shown this way. Private repositories require authentication and should not be exposed to everyone on a public launcher.

## Add a thumbnail

Set a repository's **Social preview** in GitHub: open the repository, go to Settings, find Social preview, and upload an image. The launcher uses GitHub's generated repository preview image when one is available. If a repository has no preview, its card uses the launcher's gradient fallback.

## Browser games

A browser game can be embedded only if it has a public browser URL and allows iframe embedding. Sites that block iframes open in a separate tab. Native Windows `.exe` files cannot run directly inside the browser.

## Files

- `index.html` — launcher page.
- `assets/js/app.js` — live GitHub sync, filtering, repository cards, details, and game player.
- `assets/css/styles.css` — launcher design.
- `assets/css/player.css` — fullscreen player styling.
- `data/repositories.json` — fallback repository list.
- `.github/workflows/pages.yml` — GitHub Pages deployment.
