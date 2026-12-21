# CrazE Launcher

A static game and project launcher that automatically collects the public repositories owned by [Lcrazyness](https://github.com/Lcrazyness).

**Live site:** https://lcrazyness.github.io/Craze/

## Features

- Automatically syncs public repositories from the GitHub API.
- Search, category filters, and sorting by update date, name, creation date, or stars.
- Favorites and pinned repositories.
- Recently played history stored in this browser.
- A featured project banner and recently updated list.
- Repository details with metadata and an on-demand README preview.
- Per-repository custom cover image URLs.
- Theme choices: Dark, Midnight, and Light; plus a compact card layout.
- Hide repositories from the launcher and restore them from Settings.
- Browser game player with fullscreen support when a project allows embedding.
- Saved fallback repository snapshot for GitHub API outages.
- No separate server, database, token, or combined repository checkout is required.

## Personal preferences

Favorites, pins, recently played history, hidden repositories, custom covers, theme, compact mode, and sort preference are stored in the visitor's browser using local storage. They do not modify GitHub repositories or sync across devices.

## Thumbnails

The launcher uses GitHub's generated repository preview image by default. Set a custom image from a repository's details panel with the Custom cover control. Custom image URLs are stored locally in the current browser. For a preview that everyone can see, set the repository's Social preview in GitHub repository Settings.

## Browser games

A browser game can be embedded only if it has a public browser URL and allows iframe embedding. Websites that block iframes open in a separate tab. Native Windows executable files cannot run directly inside a browser.

## CrazE Studio and game publishing

- Visit `/studio/` to create a browser game with the HTML/CSS/JavaScript editor, sandboxed preview, folder import, `.craze.json` import/export, and single-file HTML export.
- A CrazE package is a JSON document with `format: "craze-game"`, `entry`, and a `files` object. A JSON file that contains ordinary data is not automatically an executable game; it must be part of a game package or be loaded by the game's code.
- Visit `/arcade/` for the public Featured catalog and your personal Arcade. Add a GitHub repository, GitHub Pages address, hosted HTML game, or public CrazE JSON package.
- **Add to My Arcade** saves to the current browser. **Submit for Featured** opens a prefilled GitHub issue for review. No GitHub token or secret is requested by CrazE; a submitted game is not automatically approved or published.
- A local file or folder remains on the current device until you host it at a public URL. CrazE cannot upload a visitor's computer files to a public host from GitHub Pages alone.
- Visit `/profile/` for local achievements, collections, personal playtime leaderboard, gamepad detection, keyboard preferences, and CrazE save backups.
- The PWA service worker caches the CrazE interface for offline access. Hosted external games still need their own network availability.

## Files

- index.html — launcher page and dialogs.
- assets/js/app.js — GitHub sync, library state, details, README retrieval, settings, and game player.
- assets/css/styles.css — original launcher design.
- assets/css/library.css — library features, responsive layouts, and themes.
- assets/css/player.css — fullscreen player styling.
- data/repositories.json — fallback repository list.
- data/featured.json — curated public Arcade catalog.
- studio/ — browser game editor, importer, preview, and package exporter.
- arcade/ — public Featured shelf, personal Arcade, and game details/player.
- profile/ — local player stats, achievements, collections, controls, and save manager.
- sw.js and manifest.webmanifest — offline shell and installable web-app settings.
- .github/workflows/pages.yml — GitHub Pages deployment.


## Game management

- Open **Manage games** in the launcher sidebar or visit `/games/`.
- `games/config.json` is the global configuration for each repository: visibility, game category, play URL, iframe embedding, thumbnail, GitHub checks, README and stats visibility, update badges, timer tracking, featured status, and tags.
- The management page saves changes in the current browser immediately and can export a replacement `config.json` for committing to this repository. This static GitHub Pages site does not store edits on GitHub automatically or expose a write token.
- Root-level `thumbnail.png` is scanned automatically in each repository's default branch. If it is missing or invalid, the launcher falls back to GitHub's generated repository preview.
- Playtime is tracked locally in the browser. Embedded sessions stop when the player closes; external launches can be stopped with the timer control.
- Update badges appear when a repository's GitHub `updated_at` value changes after the launcher's first sync. They are local to that browser and clear when the repository details are opened.


## Control Center access and playtime

- The Games Control Center displays a password prompt and remembers an unlock only for the current browser tab session.
- This is a lightweight front-end gate, not strong authentication: because GitHub Pages serves public static files, someone determined can inspect or bypass client-side checks. Do not store sensitive information here. Real access control requires a private app/backend or authenticated server-side service.
- Game playtime is displayed on repository cards and in repository details for regular launcher visitors. Each visitor's time is saved locally in their own browser; it is not a shared global leaderboard or account-wide statistic.
