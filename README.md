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

## Files

- index.html — launcher page and dialogs.
- assets/js/app.js — GitHub sync, library state, details, README retrieval, settings, and game player.
- assets/css/styles.css — original launcher design.
- assets/css/library.css — library features, responsive layouts, and themes.
- assets/css/player.css — fullscreen player styling.
- data/repositories.json — fallback repository list.
- .github/workflows/pages.yml — GitHub Pages deployment.
