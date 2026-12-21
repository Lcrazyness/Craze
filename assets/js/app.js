(() => {
  "use strict";
  const OWNER = "Lcrazyness";
  const API = "https://api.github.com/users/" + OWNER + "/repos?type=owner&per_page=100&sort=updated";
  const KNOWN_GAMES = new Set(["06-tiles", "battlecats", "jupiter-2011", "crazeops", "magic-tiles-3-playable", "extremee-tiles", "webdash"]);
  const PLAY_LINKS = {
    "06-tiles": { url: "https://lcrazyness.github.io/06-Tiles/", embed: true },
    "battlecats": { url: "https://lcrazyness.github.io/BattleCats/", embed: true },
    "webblox": { url: "https://lcrazyness.github.io/WebBlox/", embed: false },
    "webdash": { url: "https://web-dashers.github.io/", embed: false },
    "craze": { url: "https://lcrazyness.github.io/Craze/", embed: false }
  };
  const STORAGE = {
    favorites: "craze-launcher-favorites-v1", pinned: "craze-launcher-pinned-v1",
    recent: "craze-launcher-recent-v1", hidden: "craze-launcher-hidden-v1",
    covers: "craze-launcher-covers-v1", theme: "craze-launcher-theme-v1",
    compact: "craze-launcher-compact-v1", sort: "craze-launcher-sort-v1",
    gameConfig: "craze-launcher-game-config-v1", updates: "craze-launcher-update-state-v1",
    playtime: "craze-launcher-playtime-v1"
  };
  const GAME_CONFIG_URL = "games/config.json";
  let gameConfig = { defaults:{}, repositories:{} };
  let updateState = readObject(STORAGE.updates);
  let playtime = readObject(STORAGE.playtime);
  let activeTimer = null, timerInterval = null;
  let repositories = [];
  let favorites = readSet(STORAGE.favorites);
  let pinned = readSet(STORAGE.pinned);
  let hidden = readSet(STORAGE.hidden);
  let recent = readArray(STORAGE.recent);
  let customCovers = readObject(STORAGE.covers);
  let currentView = "discover", currentFilter = "all";
  let selectedRepository = null, featuredRepository = null, readmeRequest = 0;

  const $ = id => document.getElementById(id);
  const grid = $("gameGrid"), searchInput = $("searchInput"), heroSection = $("heroSection");
  const detailsModal = $("detailsModal"), playerModal = $("playerModal"), gameFrame = $("gameFrame");
  const fullscreenButton = $("fullscreenGame"), refreshButton = $("refreshRepos"), sortSelect = $("sortSelect");
  const sectionCopy = {
    discover: ["Discover", "Your repositories", "SYNCED FROM GITHUB", "All your public projects, automatically collected."],
    repositories: ["All repositories", "All repositories", "YOUR COMPLETE COLLECTION", "Every public repository owned by CrazE."],
    games: ["Games", "Your games", "GAMES & PLAYABLE PROJECTS", "Your game repositories in one place."],
    projects: ["Projects", "Your projects", "WEBSITES & EXPERIMENTS", "Your websites, experiments, and creations."],
    tools: ["Backends & tools", "Backends & tools", "SUPPORTING REPOSITORIES", "Backend services and supporting projects."],
    favorites: ["Favorites", "Your favorites", "YOUR PERSONAL SHORTLIST", "Repositories you've starred in this browser."],
    pinned: ["Pinned", "Pinned repositories", "QUICK ACCESS", "The projects you've pinned for quick access."],
    recent: ["Recently played", "Recently played", "PICK UP WHERE YOU LEFT OFF", "Games and websites you've opened from the launcher."],
    updates: ["Updates", "Recently updated", "LATEST FROM GITHUB", "Repositories with the most recent GitHub activity."]
  };
  const titleOverrides = {
    "06-tiles":"06-Tiles", "battlecats":"Battle Cats", "jupiter-2011":"Jupiter 2011",
    "crazeops":"CrazeOPS", "webblox":"WebBlox", "webblox-backend":"WebBlox Backend",
    "magic-tiles-3-playable":"Magic Tiles 3 Playable", "extremee-tiles":"Extremee Tiles",
    "webdash":"WebDash", "crazelearning":"Crazelearning",
    "06-tiles-backend":"06-Tiles Backend", "craze":"CrazE Launcher"
  };

  function readJSON(key, fallback) {
    try { const value = localStorage.getItem(key); return value == null ? fallback : JSON.parse(value); }
    catch { return fallback; }
  }
  function readSet(key) {
    const value = readJSON(key, []);
    return new Set(Array.isArray(value) ? value.filter(item => typeof item === "string") : []);
  }
  function readArray(key) {
    const value = readJSON(key, []);
    return Array.isArray(value) ? value.filter(item => typeof item === "string") : [];
  }
  function readObject(key) {
    const value = readJSON(key, {});
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (error) { console.warn("CrazE Launcher could not save a browser preference:", error); }
  }
  function persistSets() {
    save(STORAGE.favorites, Array.from(favorites));
    save(STORAGE.pinned, Array.from(pinned));
    save(STORAGE.hidden, Array.from(hidden));
  }
  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    }[char]));
  }
  function titleFor(repo) {
    const key = String(repo.name || "").toLowerCase();
    if (titleOverrides[key]) return titleOverrides[key];
    return String(repo.name || "Repository").replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }
  function categoryFor(repo) {
    const key = String(repo.name || "").toLowerCase();
    if (key.includes("backend") || key.includes("api")) return "tool";
    if (KNOWN_GAMES.has(key)) return "game";
    return "project";
  }
  function playFor(repo) {
    const key = String(repo.name || "").toLowerCase();
    if (PLAY_LINKS[key]) return PLAY_LINKS[key];
    return repo.homepage ? { url: repo.homepage, embed: false } : null;
  }
  function formatDate(value) {
    if (!value) return "Date unavailable";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";
    return new Intl.DateTimeFormat(undefined, { month:"short", day:"numeric", year:"numeric" }).format(date);
  }
  function statusFor(repo) {
    if (repo.playUrl) return repo.embed ? "Playable in launcher" : "Website linked";
    return repo.type === "tool" ? "Supporting tool" : "GitHub only";
  }
  function safeImageUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const url = new URL(value, window.location.href);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch { return ""; }
  }
  function configFor(name) {
    const overrides = gameConfig.repositories || {};
    return Object.assign({}, gameConfig.defaults || {}, overrides[name] || {});
  }
  function normalizeRepository(repo) {
    const id = repo.full_name || OWNER + "/" + repo.name;
    const config = configFor(repo.name);
    const inferredCategory = categoryFor(repo);
    const category = ["game","project","tool"].includes(config.category) ? config.category : inferredCategory;
    const title = config.title || titleFor(repo);
    const defaultPlay = playFor(repo);
    const playable = config.playable === true;
    const playUrl = playable ? safeImageUrl(config.playUrl || (defaultPlay && defaultPlay.url) || repo.homepage) : "";
    const embed = Boolean(playable && config.embed);
    const updated = repo.updated_at || "";
    const cacheKey = updated ? Math.floor(new Date(updated).getTime() / 1000) : "1";
    const baseImageUrl = "https://opengraph.githubassets.com/" + cacheKey + "/" + OWNER + "/" + encodeURIComponent(repo.name);
    const defaultBranch = repo.default_branch || "main";
    const automaticThumbnail = "https://raw.githubusercontent.com/" + OWNER + "/" + encodeURIComponent(repo.name) + "/" +
      defaultBranch.split("/").map(encodeURIComponent).join("/") + "/thumbnail.png";
    const thumbnail = safeImageUrl(config.thumbnail) || automaticThumbnail;
    const update = updateState[id] || {};
    return {
      id, name:repo.name, title, type:category, config,
      visible:config.visible !== false, showInGames:config.showInGames !== false,
      checkGithub:config.checkGithub !== false, showGitHubLink:config.showGitHubLink !== false,
      showStats:config.showStats !== false, showReadme:config.showReadme !== false,
      showUpdates:config.showUpdates !== false, timerEnabled:config.timerEnabled !== false,
      featured:config.featured === true, isNewUpdate:update.isNew === true,
      status:repo.language || (category === "tool" ? "Backend / tool" : "Repository"),
      linkStatus:playUrl ? (embed ? "Playable" : "Website linked") : "GitHub only",
      description:config.description || repo.description || (category === "tool" ? "Supporting backend or tool repository." : "No repository description has been added yet."),
      repoUrl:repo.html_url || "https://github.com/" + OWNER + "/" + repo.name,
      playUrl:playUrl || null, embed,
      baseImageUrl, imageUrl:safeImageUrl(customCovers[id]) || thumbnail || baseImageUrl,
      updatedAt:updated, createdAt:repo.created_at || "", defaultBranch,
      stars:Number(repo.stargazers_count) || 0, forks:Number(repo.forks_count) || 0,
      language:repo.language || "Not specified",
      tags:[repo.language, category === "tool" ? "Backend" : category === "game" ? "Game" : "Project"].concat(Array.isArray(config.tags) ? config.tags : []).filter(Boolean)
    };
  }
  function visibleRepositories() { return repositories.filter(repo => repo.visible && !hidden.has(repo.id)); }
  function sortItems(items) {
    const mode = sortSelect.value || "updated", sorted = items.slice();
    if (mode === "name") sorted.sort((a,b) => a.title.localeCompare(b.title));
    else if (mode === "created") sorted.sort((a,b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    else if (mode === "stars") sorted.sort((a,b) => b.stars - a.stars || new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
    else sorted.sort((a,b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
    return sorted;
  }
  function currentItems() {
    const term = searchInput.value.trim().toLowerCase();
    let items = visibleRepositories();
    if (currentView === "games") items = items.filter(repo => repo.type === "game" && repo.showInGames);
    else if (currentView === "projects") items = items.filter(repo => repo.type === "project");
    else if (currentView === "tools") items = items.filter(repo => repo.type === "tool");
    else if (currentView === "favorites") items = items.filter(repo => favorites.has(repo.id));
    else if (currentView === "pinned") items = items.filter(repo => pinned.has(repo.id));
    else if (currentView === "recent") {
      const byId = new Map(items.map(repo => [repo.id,repo]));
      items = recent.map(id => byId.get(id)).filter(Boolean);
    }
    items = currentView === "recent" ? items : sortItems(items);
    if (currentFilter !== "all" && !["favorites","pinned","recent","updates"].includes(currentView)) {
      items = items.filter(repo => repo.type === currentFilter);
    }
    if (term) items = items.filter(repo => [repo.title,repo.name,repo.description,repo.status,repo.linkStatus,repo.type,...(repo.tags || [])].join(" ").toLowerCase().includes(term));
    return items;
  }

  function cardMarkup(repo) {
    const favorite = favorites.has(repo.id), isPinned = pinned.has(repo.id);
    const action = repo.playUrl ? (repo.embed ? "Play now" : "Open website") : "View repository";
    const actionIcon = repo.playUrl ? (repo.embed ? "▶" : "↗") : "⌘";
    const image = '<img class="repo-cover-image" src="' + escapeHTML(repo.imageUrl) + '" data-fallback="' + escapeHTML(repo.baseImageUrl) + '" alt="" loading="lazy">';
    const categoryLabel = repo.type === "tool" ? "BACKEND / TOOL" : repo.type.toUpperCase();
    const badge = repo.isNewUpdate && repo.showUpdates ? "NEW UPDATE" : (repo.playUrl ? (repo.embed ? "PLAYABLE" : "WEBSITE") : (repo.type === "tool" ? "SUPPORTING TOOL" : "GITHUB REPO"));
    return '<article class="game-card" data-repo-id="' + escapeHTML(repo.id) + '">' +
      '<div class="card-management">' +
      '<button class="card-favorite' + (favorite ? " selected" : "") + '" data-favorite="' + escapeHTML(repo.id) + '" type="button" aria-label="' + (favorite ? "Remove favorite" : "Add favorite") + '" aria-pressed="' + favorite + '">★</button>' +
      '<button class="card-pin' + (isPinned ? " selected" : "") + '" data-pin="' + escapeHTML(repo.id) + '" type="button" aria-label="' + (isPinned ? "Unpin repository" : "Pin repository") + '" aria-pressed="' + isPinned + '">⌖</button></div>' +
      '<button class="card-open" type="button" data-open="' + escapeHTML(repo.id) + '" aria-label="View ' + escapeHTML(repo.title) + '">' +
      '<div class="card-art" style="--art:linear-gradient(135deg,#343052,#182438)">' + image + '<span class="card-badge">' + badge + '</span>' +
      '<div class="card-art-title">' + escapeHTML(repo.title) + '<span class="card-art-subtitle">GITHUB REPOSITORY</span></div></div>' +
      '<div class="card-body"><div class="card-topline"><span class="card-category">' + categoryLabel + '</span><span class="card-status">' + escapeHTML(repo.linkStatus) + '</span></div>' +
      '<h3 class="card-title">' + escapeHTML(repo.title) + '</h3><p class="card-description">' + escapeHTML(repo.description) + '</p>' +
      (repo.timerEnabled ? '<div class="card-playtime" data-playtime="' + escapeHTML(repo.id) + '">⏱ Played ' + escapeHTML(formatDuration(playtime[repo.id] || 0)) + '</div>' : '') +
      '<div class="card-bottom"><span class="card-action"><span>' + actionIcon + '</span>' + action + '</span><span class="card-repo">' + escapeHTML(formatDate(repo.updatedAt)) + '</span></div></div></button></article>';
  }
  function bindGrid(target) {
    target.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openDetails(button.dataset.open)));
    target.querySelectorAll("[data-favorite]").forEach(button => button.addEventListener("click", event => {
      event.stopPropagation(); toggleSet(favorites, button.dataset.favorite, STORAGE.favorites); render();
    }));
    target.querySelectorAll("[data-pin]").forEach(button => button.addEventListener("click", event => {
      event.stopPropagation(); toggleSet(pinned, button.dataset.pin, STORAGE.pinned); render();
    }));
    target.querySelectorAll(".repo-cover-image").forEach(image => image.addEventListener("error", () => {
      const fallback = image.dataset.fallback || "";
      if (fallback && image.src !== fallback) image.src = fallback;
      else image.remove();
    }, { once:true }));
  }
  function renderGrid(target, items) {
    target.innerHTML = items.map(cardMarkup).join("");
    bindGrid(target);
  }
  function toggleSet(set, id, storageKey) {
    if (set.has(id)) set.delete(id); else set.add(id);
    save(storageKey, Array.from(set));
    if (selectedRepository && selectedRepository.id === id) updateModalManagement();
  }
  function renderFeatured() {
    const available = visibleRepositories();
    featuredRepository = available.find(repo => repo.featured) || available.find(repo => pinned.has(repo.id)) ||
      available.find(repo => repo.playUrl && repo.name.toLowerCase() !== "craze") || sortItems(available)[0] || null;
    const banner = $("featuredBanner");
    if (!featuredRepository) {
      $("featuredTitle").textContent = "Your library is empty";
      $("featuredDescription").textContent = "Public repositories will appear here after GitHub sync.";
      $("featuredKicker").textContent = "FEATURED PROJECT";
      $("featuredLaunch").disabled = true;
      $("featuredArt").style.backgroundImage = "";
      return;
    }
    const repo = featuredRepository;
    $("featuredKicker").textContent = pinned.has(repo.id) ? "YOUR PINNED PROJECT" : (repo.playUrl ? "READY TO OPEN" : "LATEST PROJECT");
    $("featuredTitle").textContent = repo.title;
    $("featuredDescription").textContent = repo.description;
    $("featuredLaunch").textContent = repo.playUrl ? (repo.embed ? "▶  Play now" : "↗  Open website") : "View repository";
    $("featuredLaunch").disabled = false;
    $("featuredArt").style.backgroundImage = "linear-gradient(90deg,rgba(14,14,22,.1),rgba(14,14,22,.7)),url(" + JSON.stringify(repo.imageUrl) + ")";
  }
  function renderShelves() {
    const available = visibleRepositories();
    const pinnedItems = sortItems(available.filter(repo => pinned.has(repo.id)));
    const recentMap = new Map(available.map(repo => [repo.id,repo]));
    const recentItems = recent.map(id => recentMap.get(id)).filter(Boolean).slice(0,3);
    $("pinnedShelf").classList.toggle("hidden", currentView !== "discover" || pinnedItems.length === 0);
    $("recentShelf").classList.toggle("hidden", currentView !== "discover" || recentItems.length === 0);
    $("updatesShelf").classList.toggle("hidden", currentView !== "discover");
    renderGrid($("pinnedGrid"), pinnedItems.slice(0,3));
    renderGrid($("recentGrid"), recentItems);
    const taggedUpdates = sortItems(available.filter(repo => repo.isNewUpdate && repo.showUpdates));
    const updates = (taggedUpdates.length ? taggedUpdates : sortItems(available).filter(repo => repo.showUpdates)).slice(0,4);
    $("updatesList").innerHTML = updates.map(repo =>
      '<button class="update-row" type="button" data-update-open="' + escapeHTML(repo.id) + '">' +
      '<span class="update-icon">' + (repo.playUrl ? "▶" : "▦") + '</span><span class="update-copy"><strong>' + escapeHTML(repo.title) +
      '</strong><small>' + escapeHTML(repo.description) + '</small></span>' + (repo.isNewUpdate ? '<span class="update-tag">UPDATE</span>' : '') + '<span class="update-date">Updated ' +
      escapeHTML(formatDate(repo.updatedAt)) + '</span><span class="update-arrow">↗</span></button>'
    ).join("") || '<div class="settings-empty">No repositories to show yet.</div>';
    $("updatesList").querySelectorAll("[data-update-open]").forEach(button => button.addEventListener("click", () => openDetails(button.dataset.updateOpen)));
  }
  function render() {
    const items = currentItems();
    renderGrid(grid, items);
    $("visibleCount").textContent = String(items.length).padStart(2,"0");
    $("emptyState").classList.toggle("hidden", items.length !== 0);
    grid.classList.toggle("hidden", items.length === 0);
    $("emptyTitle").textContent = currentView === "favorites" ? "No favorites yet" : currentView === "pinned" ? "Nothing pinned yet" : currentView === "recent" ? "Nothing played yet" : "Nothing found";
    $("emptyDescription").textContent = currentView === "favorites" ? "Use the star on a repository card to add it here." :
      currentView === "pinned" ? "Pin your important repositories to keep them close." :
      currentView === "recent" ? "Open a game or website and it will appear here." : "Try another search or choose a different category.";
    renderShelves(); renderFeatured();
  }

  async function loadGameConfig() {
    try {
      const response = await fetch(GAME_CONFIG_URL, {cache:"no-store"});
      if (response.ok) gameConfig = await response.json();
    } catch (error) { console.warn("CrazE game settings could not load:", error); }
    const localOverrides = readObject(STORAGE.gameConfig);
    if (localOverrides && localOverrides.repositories) {
      gameConfig = Object.assign({}, gameConfig, localOverrides, {
        defaults:Object.assign({}, gameConfig.defaults || {}, localOverrides.defaults || {}),
        repositories:Object.assign({}, gameConfig.repositories || {}, localOverrides.repositories || {})
      });
    }
  }
  function trackRepositoryUpdates(rawRepositories) {
    let changed = false;
    rawRepositories.forEach(repo => {
      const id = repo.full_name || OWNER + "/" + repo.name;
      const config = configFor(repo.name);
      if (config.checkGithub === false) return;
      const stamp = repo.updated_at || "";
      if (!updateState[id]) updateState[id] = {updatedAt:stamp,isNew:false};
      else if (stamp && updateState[id].updatedAt && stamp !== updateState[id].updatedAt) {
        updateState[id] = {updatedAt:stamp,isNew:true,detectedAt:new Date().toISOString()};
      } else if (stamp && !updateState[id].updatedAt) updateState[id].updatedAt = stamp;
      changed = true;
    });
    if (changed) save(STORAGE.updates,updateState);
  }
  async function loadFallback() {
    try {
      const response = await fetch("data/repositories.json", { cache:"no-store" });
      if (!response.ok) return false;
      const data = await response.json();
      if (!Array.isArray(data)) return false;
      repositories = data.map(normalizeRepository);
      render(); $("syncStatus").textContent = "Saved repository list";
      return true;
    } catch { return false; }
  }
  async function loadRepositories() {
    refreshButton.classList.add("is-refreshing"); refreshButton.disabled = true;
    $("syncStatus").textContent = "Syncing GitHub…";
    try {
      const all = []; let page = 1;
      while (page <= 10) {
        const response = await fetch(API + "&page=" + page, { headers:{Accept:"application/vnd.github+json"}, cache:"no-store" });
        if (!response.ok) {
          if (response.status === 403 || response.status === 429) throw new Error("GitHub's public API rate limit was reached. Showing the saved repository list.");
          throw new Error("GitHub could not be reached (" + response.status + "). Showing the saved repository list.");
        }
        const batch = await response.json();
        if (!Array.isArray(batch)) throw new Error("GitHub returned an unexpected response.");
        all.push(...batch); if (batch.length < 100) break; page += 1;
      }
      trackRepositoryUpdates(all);
      repositories = all.map(normalizeRepository);
      render(); $("syncStatus").textContent = "Live from GitHub · " + repositories.length + " repos";
    } catch (error) {
      $("syncStatus").textContent = repositories.length ? "Showing saved list" : "GitHub unavailable";
      if (!repositories.length) grid.innerHTML = '<div class="catalog-error">' + escapeHTML(error.message) + '</div>';
      console.warn("CrazE Launcher repository sync:", error);
    } finally { refreshButton.classList.remove("is-refreshing"); refreshButton.disabled = false; }
  }

  function setView(view) {
    if (!sectionCopy[view]) return;
    currentView = view; currentFilter = "all";
    document.querySelectorAll(".filter-tab").forEach(button => button.classList.toggle("active", button.dataset.filter === "all"));
    const copy = sectionCopy[view];
    $("currentSection").textContent = copy[0]; $("sectionTitle").textContent = copy[1];
    $("sectionEyebrow").textContent = copy[2]; $("sectionSubtitle").textContent = copy[3];
    heroSection.classList.toggle("hidden", view !== "discover");
    $("featuredSection").classList.toggle("hidden", view !== "discover");
    document.querySelectorAll(".nav-item[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === view));
    render();
  }
  function setFilter(filter) {
    currentFilter = filter; currentView = "repositories";
    document.querySelectorAll(".nav-item[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === "repositories"));
    document.querySelectorAll(".filter-tab").forEach(button => button.classList.toggle("active", button.dataset.filter === filter));
    $("currentSection").textContent = filter === "all" ? "All repositories" : filter === "game" ? "Games" : filter === "project" ? "Projects" : "Backends & tools";
    $("sectionTitle").textContent = filter === "all" ? "All repositories" : filter === "game" ? "Your games" : filter === "project" ? "Your projects" : "Backends & tools";
    $("sectionEyebrow").textContent = "FILTERED GITHUB COLLECTION";
    $("sectionSubtitle").textContent = "Choose any repository to see its details and links.";
    heroSection.classList.add("hidden"); $("featuredSection").classList.add("hidden"); render();
  }
  function updateModalManagement() {
    if (!selectedRepository) return;
    const id = selectedRepository.id;
    $("modalFavorite").textContent = favorites.has(id) ? "★ Remove favorite" : "☆ Add favorite";
    $("modalPin").textContent = pinned.has(id) ? "⌖ Unpin" : "⌖ Pin";
  }

  async function loadReadme(repo) {
    if (!repo.showReadme || !repo.checkGithub) return;
    const requestId = ++readmeRequest;
    $("readmeStatus").textContent = "Fetching README from GitHub…";
    $("readmeText").textContent = "Loading…";
    const branch = String(repo.defaultBranch || "main").split("/").map(encodeURIComponent).join("/");
    const paths = ["README.md","readme.md"];
    try {
      let text = "";
      for (const file of paths) {
        const url = "https://raw.githubusercontent.com/" + OWNER + "/" + encodeURIComponent(repo.name) + "/" + branch + "/" + file;
        const response = await fetch(url, { cache:"no-store" });
        if (response.ok) { text = await response.text(); break; }
      }
      if (requestId !== readmeRequest) return;
      if (!text) {
        $("readmeText").textContent = "No README.md file was found in this repository.";
        $("readmeStatus").textContent = "README unavailable"; return;
      }
      $("readmeText").textContent = text.slice(0,60000);
      $("readmeStatus").textContent = "Loaded from GitHub";
    } catch {
      if (requestId !== readmeRequest) return;
      $("readmeText").textContent = "Could not load the README. You can still read it on GitHub.";
      $("readmeStatus").textContent = "Could not load README";
    }
  }
  function openDetails(id) {
    const repo = repositories.find(item => item.id === id);
    if (!repo || hidden.has(repo.id)) return;
    selectedRepository = repo;
    if (repo.isNewUpdate) {
      updateState[repo.id] = Object.assign({}, updateState[repo.id], {isNew:false});
      save(STORAGE.updates,updateState);
      repo.isNewUpdate = false;
    }
    $("modalCover").style.background = "linear-gradient(135deg,#373052,#14141c)";
    $("modalCover").style.backgroundImage = "linear-gradient(0deg,rgba(0,0,0,.58),transparent 70%),url(" + JSON.stringify(repo.imageUrl) + ")";
    $("modalCover").style.backgroundSize = "cover"; $("modalCover").style.backgroundPosition = "center";
    $("modalCoverTitle").textContent = repo.title; $("modalTitle").textContent = repo.title;
    $("modalType").textContent = repo.type === "tool" ? "Backend / tool" : repo.type;
    $("modalStatus").textContent = statusFor(repo); $("modalDescription").textContent = repo.description;
    $("modalFacts").innerHTML = (repo.showStats ? '<span>★ ' + repo.stars + ' stars</span><span>⑂ ' + repo.forks + ' forks</span><span>' +
      escapeHTML(repo.language) + '</span><span>Updated ' + escapeHTML(formatDate(repo.updatedAt)) + '</span>' : '') +
      (repo.timerEnabled ? '<span id="modalPlaytime">Playtime ' + escapeHTML(formatDuration(playtime[repo.id] || 0)) + '</span>' : '');
    $("modalFacts").classList.toggle("hidden", !repo.showStats && !repo.timerEnabled);
    $("modalRepo").classList.toggle("hidden", !repo.showGitHubLink);
    $("toggleReadme").classList.toggle("hidden", !repo.showReadme || !repo.checkGithub);
    $("readmePanel").classList.toggle("hidden", !repo.showReadme || !repo.checkGithub);
    $("modalTags").innerHTML = (repo.tags || []).map(tag => '<span class="modal-tag">' + escapeHTML(tag) + '</span>').join("");
    $("modalRepo").href = repo.repoUrl;
    $("modalPlay").textContent = repo.playUrl ? (repo.embed ? "▶  Play here" : "↗  Open website") : "No browser build linked";
    $("modalPlay").disabled = !repo.playUrl; $("modalPlay").classList.toggle("disabled-button", !repo.playUrl);
    $("modalNote").textContent = repo.playUrl
      ? (repo.embed ? "This browser game can open inside the launcher. Use the fullscreen control in the player." : "This project has a website link and opens in a new tab.")
      : "This repository is available on GitHub. A published browser version has not been linked yet.";
    $("readmeContent").classList.add("hidden"); $("toggleReadme").textContent = "Show README";
    $("readmeText").textContent = ""; $("readmeStatus").textContent = "Loads from GitHub when opened";
    $("modalHide").textContent = "Hide from library";
    updateModalManagement(); detailsModal.classList.remove("hidden");
  }
  function closeDetails() { detailsModal.classList.add("hidden"); selectedRepository = null; readmeRequest += 1; }
  function formatDuration(seconds) {
    const value = Math.max(0,Math.floor(Number(seconds) || 0));
    const hours = Math.floor(value / 3600), minutes = Math.floor((value % 3600) / 60), secs = value % 60;
    return hours ? hours + "h " + String(minutes).padStart(2,"0") + "m" : minutes + "m " + String(secs).padStart(2,"0") + "s";
  }
  function timerTick() {
    if (!activeTimer) return;
    const now = Date.now(), delta = Math.max(0,Math.floor((now - activeTimer.lastTick) / 1000));
    if (delta > 0) {
      playtime[activeTimer.id] = (Number(playtime[activeTimer.id]) || 0) + delta;
      activeTimer.lastTick += delta * 1000;
      save(STORAGE.playtime,playtime);
    }
    const label = $("playTimer");
    if (label) label.textContent = "⏱ " + formatDuration(Math.floor((now - activeTimer.startedAt) / 1000));
    const stop = $("stopTimer");
    if (stop) stop.classList.toggle("hidden", !activeTimer);
    updatePlaytimeLabels();
    if (selectedRepository && selectedRepository.id === activeTimer.id) {
      const fact = $("modalPlaytime");
      if (fact) fact.textContent = "Playtime " + formatDuration(playtime[activeTimer.id] || 0);
    }
  }
  function updatePlaytimeLabels() {
    document.querySelectorAll("[data-playtime]").forEach(label => {
      const id=label.dataset.playtime;
      label.textContent="⏱ Played " + formatDuration(playtime[id] || 0);
    });
  }
  function startTimer(repo) {
    stopTimer();
    if (!repo.timerEnabled) return;
    activeTimer = {id:repo.id,startedAt:Date.now(),lastTick:Date.now()};
    $("playTimer").textContent = "⏱ 0m 00s";
    $("stopTimer").classList.remove("hidden");
    timerInterval = window.setInterval(timerTick,1000);
  }
  function stopTimer() {
    if (activeTimer) timerTick();
    activeTimer = null;
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = null;
    $("stopTimer")?.classList.add("hidden");
    $("playTimer").textContent = "⏱ Timer idle";
  }
  function recordRecent(repo) {
    recent = [repo.id].concat(recent.filter(id => id !== repo.id)).slice(0,20);
    save(STORAGE.recent,recent);
  }
  function startRepository(repo) {
    if (!repo) return;
    if (!repo.playUrl) { openDetails(repo.id); return; }
    recordRecent(repo); startTimer(repo); render();
    if (repo.embed) {
      $("playerTitle").textContent = repo.title; $("openInNewTab").href = repo.playUrl;
      gameFrame.src = repo.playUrl; playerModal.classList.remove("hidden");
    } else window.open(repo.playUrl,"_blank","noopener,noreferrer");
  }
  function startSelectedRepository() {
    if (!selectedRepository || !selectedRepository.playUrl) return;
    const repo = selectedRepository; closeDetails(); startRepository(repo);
  }
  function setCustomCover() {
    if (!selectedRepository) return;
    const repo = selectedRepository;
    const value = window.prompt("Paste an image URL for this repository's cover. Leave blank to remove the custom cover.",customCovers[repo.id] || "");
    if (value === null) return;
    const trimmed = value.trim();
    if (!trimmed) delete customCovers[repo.id];
    else {
      const safe = safeImageUrl(trimmed);
      if (!safe) { window.alert("Please enter a valid http:// or https:// image URL."); return; }
      customCovers[repo.id] = safe;
    }
    save(STORAGE.covers,customCovers);
    const refreshed = repositories.find(item => item.id === repo.id);
    if (refreshed) refreshed.imageUrl = safeImageUrl(customCovers[repo.id]) || refreshed.baseImageUrl;
    openDetails(repo.id); render();
  }
  function hideSelectedRepository() {
    if (!selectedRepository) return;
    const id = selectedRepository.id;
    hidden.add(id); favorites.delete(id); pinned.delete(id); persistSets();
    closeDetails(); render(); renderHiddenRepositories();
  }
  async function enterFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (gameFrame.requestFullscreen) await gameFrame.requestFullscreen();
      else throw new Error("Fullscreen is not supported in this browser.");
    } catch (error) {
      console.error("Fullscreen request failed:",error);
      alert("The browser could not enter fullscreen. Try opening the game in a new tab.");
    }
  }
  function closePlayer() {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    playerModal.classList.add("hidden"); gameFrame.src = "about:blank";
    if (activeTimer) stopTimer();
  }
  function renderHiddenRepositories() {
    const list = repositories.filter(repo => hidden.has(repo.id));
    $("hiddenCount").textContent = String(list.length);
    $("hiddenRepos").innerHTML = list.map(repo => '<div class="hidden-repo-row"><span>' + escapeHTML(repo.title) +
      '</span><button type="button" data-unhide="' + escapeHTML(repo.id) + '">Restore</button></div>').join("") ||
      '<span class="settings-empty">No hidden repositories.</span>';
    $("hiddenRepos").querySelectorAll("[data-unhide]").forEach(button => button.addEventListener("click",() => {
      hidden.delete(button.dataset.unhide); save(STORAGE.hidden,Array.from(hidden)); renderHiddenRepositories(); render();
    }));
  }
  function applyPreferences() {
    const theme = readJSON(STORAGE.theme,"dark");
    const normalizedTheme = ["dark","midnight","light"].includes(theme) ? theme : "dark";
    document.documentElement.dataset.theme = normalizedTheme;
    document.body.classList.toggle("compact-mode",readJSON(STORAGE.compact,false) === true);
    document.querySelectorAll("[data-theme-option]").forEach(button => button.classList.toggle("active",button.dataset.themeOption === normalizedTheme));
    $("compactMode").checked = document.body.classList.contains("compact-mode");
    const savedSort = readJSON(STORAGE.sort,"updated");
    sortSelect.value = ["updated","name","created","stars"].includes(savedSort) ? savedSort : "updated";
  }
  function openSettings() { renderHiddenRepositories(); $("settingsModal").classList.remove("hidden"); }
  function closeSettings() { $("settingsModal").classList.add("hidden"); }

  document.querySelectorAll(".nav-item[data-view]").forEach(button => button.addEventListener("click",() => setView(button.dataset.view)));
  document.querySelectorAll("[data-view-link]").forEach(button => button.addEventListener("click",() => {
    setView(button.dataset.viewLink); window.scrollTo({top:0,behavior:"smooth"});
  }));
  document.querySelectorAll(".filter-tab").forEach(button => button.addEventListener("click",() => setFilter(button.dataset.filter)));
  document.querySelector(".brand").addEventListener("click",event => { event.preventDefault(); setView("discover"); window.scrollTo({top:0,behavior:"smooth"}); });
  $("heroBrowse").addEventListener("click",() => setView("repositories"));
  $("closeDetails").addEventListener("click",closeDetails);
  $("modalPlay").addEventListener("click",startSelectedRepository);
  $("modalFavorite").addEventListener("click",() => {
    if (!selectedRepository) return; toggleSet(favorites,selectedRepository.id,STORAGE.favorites); updateModalManagement(); render();
  });
  $("modalPin").addEventListener("click",() => {
    if (!selectedRepository) return; toggleSet(pinned,selectedRepository.id,STORAGE.pinned); updateModalManagement(); render();
  });
  $("modalCoverEdit").addEventListener("click",setCustomCover);
  $("modalHide").addEventListener("click",hideSelectedRepository);
  $("toggleReadme").addEventListener("click",() => {
    if (!selectedRepository) return;
    const panel = $("readmeContent"), opening = panel.classList.contains("hidden");
    panel.classList.toggle("hidden",!opening); $("toggleReadme").textContent = opening ? "Hide README" : "Show README";
    if (opening && !$("readmeText").textContent) loadReadme(selectedRepository);
  });
  $("closePlayer").addEventListener("click",closePlayer);
  fullscreenButton.addEventListener("click",enterFullscreen);
  refreshButton.addEventListener("click",loadRepositories);
  $("stopTimer").addEventListener("click",stopTimer);
  $("featuredLaunch").addEventListener("click",() => startRepository(featuredRepository));
  $("featuredDetails").addEventListener("click",() => { if (featuredRepository) openDetails(featuredRepository.id); });
  $("clearSearch").addEventListener("click",() => { searchInput.value = ""; render(); searchInput.focus(); });
  searchInput.addEventListener("input",render);
  sortSelect.addEventListener("change",() => { save(STORAGE.sort,sortSelect.value); render(); });
  $("openSettings").addEventListener("click",openSettings);
  $("closeSettings").addEventListener("click",closeSettings);
  $("closeSettingsBottom").addEventListener("click",closeSettings);
  $("settingsModal").addEventListener("click",event => { if (event.target === $("settingsModal")) closeSettings(); });
  document.querySelectorAll("[data-theme-option]").forEach(button => button.addEventListener("click",() => {
    save(STORAGE.theme,button.dataset.themeOption); applyPreferences();
  }));
  $("compactMode").addEventListener("change",event => { save(STORAGE.compact,event.target.checked); applyPreferences(); });
  detailsModal.addEventListener("click",event => { if (event.target === detailsModal) closeDetails(); });
  playerModal.addEventListener("click",event => { if (event.target === playerModal) closePlayer(); });
  document.addEventListener("keydown",event => {
    if (event.key === "Escape") {
      if (!detailsModal.classList.contains("hidden")) closeDetails();
      if (!$("settingsModal").classList.contains("hidden")) closeSettings();
      if (!document.fullscreenElement && !playerModal.classList.contains("hidden")) closePlayer();
    }
    if (event.key === "/" && !["INPUT","TEXTAREA","SELECT"].includes(document.activeElement.tagName)) {
      event.preventDefault(); searchInput.focus();
    }
  });

  applyPreferences();
  loadGameConfig().finally(() => loadFallback().finally(loadRepositories));
  window.addEventListener("beforeunload",() => { if (activeTimer) timerTick(); });
})();