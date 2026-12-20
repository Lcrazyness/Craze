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

  let repositories = [];
  const grid = document.getElementById("gameGrid");
  const emptyState = document.getElementById("emptyState");
  const searchInput = document.getElementById("searchInput");
  const heroSection = document.getElementById("heroSection");
  const detailsModal = document.getElementById("detailsModal");
  const playerModal = document.getElementById("playerModal");
  const gameFrame = document.getElementById("gameFrame");
  const fullscreenButton = document.getElementById("fullscreenGame");
  const refreshButton = document.getElementById("refreshRepos");
  let currentView = "discover";
  let currentFilter = "all";
  let selectedRepository = null;

  const sectionCopy = {
    discover: ["Discover", "Your repositories", "SYNCED FROM GITHUB", "All your public projects, automatically collected."],
    repositories: ["All repositories", "All repositories", "YOUR COMPLETE COLLECTION", "Every public repository owned by CrazE."],
    games: ["Games", "Your games", "GAMES & PLAYABLE PROJECTS", "Your game repositories in one place."],
    projects: ["Projects", "Your projects", "WEBSITES & EXPERIMENTS", "Your websites, experiments, and creations."],
    tools: ["Backends & tools", "Backends & tools", "SUPPORTING REPOSITORIES", "Backend services and supporting projects."]
  };

  const titleOverrides = {
    "06-tiles": "06-Tiles",
    "battlecats": "Battle Cats",
    "jupiter-2011": "Jupiter 2011",
    "crazeops": "CrazeOPS",
    "webblox": "WebBlox",
    "webblox-backend": "WebBlox Backend",
    "magic-tiles-3-playable": "Magic Tiles 3 Playable",
    "extremee-tiles": "Extremee Tiles",
    "webdash": "WebDash",
    "crazelearning": "Crazelearning",
    "06-tiles-backend": "06-Tiles Backend",
    "craze": "CrazE Launcher"
  };

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function titleFor(repo) {
    const key = repo.name.toLowerCase();
    if (titleOverrides[key]) return titleOverrides[key];
    return repo.name.replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  }

  function categoryFor(repo) {
    const key = repo.name.toLowerCase();
    if (key.includes("backend") || key.includes("api")) return "tool";
    if (KNOWN_GAMES.has(key)) return "game";
    return "project";
  }

  function playFor(repo) {
    const key = repo.name.toLowerCase();
    if (PLAY_LINKS[key]) return PLAY_LINKS[key];
    if (repo.homepage) return { url: repo.homepage, embed: false };
    return null;
  }

  function formatDate(value) {
    if (!value) return "Date unavailable";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";
    return "Updated " + new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
  }

  function normalizeRepository(repo) {
    const category = categoryFor(repo);
    const title = titleFor(repo);
    const play = playFor(repo);
    const updated = repo.updated_at || "";
    const cacheKey = updated ? Math.floor(new Date(updated).getTime() / 1000) : "1";
    const imageUrl = "https://opengraph.githubassets.com/" + cacheKey + "/" + OWNER + "/" + encodeURIComponent(repo.name);
    return {
      id: repo.full_name || OWNER + "/" + repo.name,
      name: repo.name,
      title,
      type: category,
      status: repo.language || (category === "tool" ? "Backend / tool" : "Repository"),
      description: repo.description || (category === "tool"
        ? "Supporting backend or tool repository."
        : "No repository description has been added yet."),
      repoUrl: repo.html_url || "https://github.com/" + OWNER + "/" + repo.name,
      playUrl: play ? play.url : null,
      embed: Boolean(play && play.embed),
      imageUrl,
      updatedAt: updated,
      tags: [repo.language, category === "tool" ? "Backend" : category === "game" ? "Game" : "Project"].filter(Boolean),
      featured: Boolean(play && play.embed)
    };
  }

  function currentItems() {
    const term = searchInput.value.trim().toLowerCase();
    return repositories.filter(repo => {
      const viewMatches = currentView === "games" ? repo.type === "game" :
        currentView === "projects" ? repo.type === "project" :
        currentView === "tools" ? repo.type === "tool" : true;
      const filterMatches = currentFilter === "all" || repo.type === currentFilter;
      const haystack = [repo.title, repo.name, repo.description, repo.status, repo.type, ...(repo.tags || [])].join(" ").toLowerCase();
      return viewMatches && filterMatches && (!term || haystack.includes(term));
    });
  }

  function cardMarkup(repo) {
    const title = escapeHTML(repo.title);
    const subtitle = escapeHTML(repo.status || "Repository");
    const action = repo.playUrl ? (repo.embed ? "Play now" : "Open website") : "View repository";
    const actionIcon = repo.playUrl ? (repo.embed ? "▶" : "↗") : "⌘";
    const image = '<img class="repo-cover-image" src="' + escapeHTML(repo.imageUrl) + '" alt="" loading="lazy">';
    const categoryLabel = repo.type === "tool" ? "BACKEND / TOOL" : repo.type.toUpperCase();
    return '<article class="game-card" data-repo-id="' + escapeHTML(repo.id) + '" tabindex="0" role="button" aria-label="View ' + title + '">' +
      '<div class="card-art" style="--art:linear-gradient(135deg,#343052,#182438)">' +
      image + '<span class="card-badge">' + (repo.featured ? "PLAYABLE" : categoryLabel) + '</span>' +
      '<div class="card-art-title">' + title + '<span class="card-art-subtitle">GITHUB REPOSITORY</span></div></div>' +
      '<div class="card-body"><div class="card-topline"><span class="card-category">' + categoryLabel +
      '</span><span class="card-status">' + subtitle + '</span></div>' +
      '<h3 class="card-title">' + title + '</h3><p class="card-description">' + escapeHTML(repo.description) + '</p>' +
      '<div class="card-bottom"><span class="card-action"><span>' + actionIcon + '</span>' + action +
      '</span><span class="card-repo">' + escapeHTML(formatDate(repo.updatedAt)) + '</span></div></div></article>';
  }

  function render() {
    const items = currentItems();
    grid.innerHTML = items.map(cardMarkup).join("");
    document.getElementById("visibleCount").textContent = String(items.length).padStart(2, "0");
    emptyState.classList.toggle("hidden", items.length !== 0);
    grid.classList.toggle("hidden", items.length === 0);
    grid.querySelectorAll(".game-card").forEach(card => {
      const open = () => openDetails(card.dataset.repoId);
      card.addEventListener("click", open);
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      });
    });
    grid.querySelectorAll(".repo-cover-image").forEach(image => {
      image.addEventListener("error", () => image.remove(), { once: true });
    });
  }

  async function loadFallback() {
    try {
      const response = await fetch("data/repositories.json", { cache: "no-store" });
      if (!response.ok) return false;
      const data = await response.json();
      if (!Array.isArray(data)) return false;
      repositories = data.map(normalizeRepository);
      render();
      document.getElementById("syncStatus").textContent = "Saved repository list";
      return true;
    } catch {
      return false;
    }
  }

  async function loadRepositories() {
    refreshButton.classList.add("is-refreshing");
    refreshButton.disabled = true;
    document.getElementById("syncStatus").textContent = "Syncing GitHub…";
    try {
      const all = [];
      let page = 1;
      while (page <= 10) {
        const response = await fetch(API + "&page=" + page, {
          headers: { Accept: "application/vnd.github+json" },
          cache: "no-store"
        });
        if (!response.ok) {
          if (response.status === 403 || response.status === 429) {
            throw new Error("GitHub's public API rate limit was reached. Showing the saved repository list.");
          }
          throw new Error("GitHub could not be reached (" + response.status + "). Showing the saved repository list.");
        }
        const batch = await response.json();
        if (!Array.isArray(batch)) throw new Error("GitHub returned an unexpected response.");
        all.push(...batch);
        if (batch.length < 100) break;
        page += 1;
      }
      repositories = all.map(normalizeRepository);
      render();
      document.getElementById("syncStatus").textContent = "Live from GitHub";
    } catch (error) {
      document.getElementById("syncStatus").textContent = repositories.length
        ? "Showing saved list"
        : "GitHub unavailable";
      if (!repositories.length) {
        grid.innerHTML = '<div class="catalog-error">' + escapeHTML(error.message) + '</div>';
      }
      console.warn("CrazE Launcher repository sync:", error);
    } finally {
      refreshButton.classList.remove("is-refreshing");
      refreshButton.disabled = false;
    }
  }

  function setView(view) {
    if (!sectionCopy[view]) return;
    currentView = view;
    currentFilter = "all";
    document.querySelectorAll(".filter-tab").forEach(button => {
      button.classList.toggle("active", button.dataset.filter === "all");
    });
    const copy = sectionCopy[view];
    document.getElementById("currentSection").textContent = copy[0];
    document.getElementById("sectionTitle").textContent = copy[1];
    document.getElementById("sectionEyebrow").textContent = copy[2];
    document.getElementById("sectionSubtitle").textContent = copy[3];
    heroSection.classList.toggle("hidden", view !== "discover");
    document.querySelectorAll(".nav-item[data-view]").forEach(button => {
      button.classList.toggle("active", button.dataset.view === view);
    });
    render();
  }

  function setFilter(filter) {
    currentFilter = filter;
    currentView = "repositories";
    document.querySelectorAll(".nav-item[data-view]").forEach(button => {
      button.classList.toggle("active", button.dataset.view === "repositories");
    });
    document.querySelectorAll(".filter-tab").forEach(button => {
      button.classList.toggle("active", button.dataset.filter === filter);
    });
    document.getElementById("currentSection").textContent = filter === "all" ? "All repositories" :
      filter === "game" ? "Games" : filter === "project" ? "Projects" : "Backends & tools";
    document.getElementById("sectionTitle").textContent = filter === "all" ? "All repositories" :
      filter === "game" ? "Your games" : filter === "project" ? "Your projects" : "Backends & tools";
    document.getElementById("sectionEyebrow").textContent = "FILTERED GITHUB COLLECTION";
    document.getElementById("sectionSubtitle").textContent = "Choose any repository to see its details and links.";
    heroSection.classList.add("hidden");
    render();
  }

  function openDetails(id) {
    const repo = repositories.find(item => item.id === id);
    if (!repo) return;
    selectedRepository = repo;
    const modalCover = document.getElementById("modalCover");
    modalCover.style.setProperty("--art", "linear-gradient(135deg,#343052,#182438)");
    modalCover.style.backgroundImage = repo.imageUrl
      ? 'linear-gradient(0deg,rgba(0,0,0,.58),transparent),url("' + repo.imageUrl + '")'
      : "";
    modalCover.style.backgroundSize = "cover";
    modalCover.style.backgroundPosition = "center";
    document.getElementById("modalCoverTitle").textContent = repo.title;
    document.getElementById("modalTitle").textContent = repo.title;
    document.getElementById("modalType").textContent = repo.type === "tool" ? "Backend / tool" : repo.type;
    document.getElementById("modalStatus").textContent = repo.status || "Repository";
    document.getElementById("modalDescription").textContent = repo.description;
    document.getElementById("modalTags").innerHTML = (repo.tags || []).map(tag =>
      '<span class="modal-tag">' + escapeHTML(tag) + '</span>').join("");
    document.getElementById("modalRepo").href = repo.repoUrl;
    const playButton = document.getElementById("modalPlay");
    playButton.textContent = repo.playUrl ? (repo.embed ? "▶  Play here" : "↗  Open website") : "No browser build linked";
    playButton.disabled = !repo.playUrl;
    playButton.style.opacity = repo.playUrl ? "1" : ".5";
    playButton.style.cursor = repo.playUrl ? "pointer" : "not-allowed";
    document.getElementById("modalNote").textContent = repo.playUrl
      ? (repo.embed ? "This browser game can be opened inside the launcher. Fullscreen is available in the player." : "This project has a website link and will open in a new tab.")
      : "This repository is still available on GitHub. A published browser version has not been linked yet.";
    detailsModal.classList.remove("hidden");
  }

  function closeDetails() {
    detailsModal.classList.add("hidden");
    selectedRepository = null;
  }

  function startSelectedRepository() {
    if (!selectedRepository || !selectedRepository.playUrl) return;
    const repo = selectedRepository;
    closeDetails();
    if (repo.embed) {
      document.getElementById("playerTitle").textContent = repo.title;
      document.getElementById("openInNewTab").href = repo.playUrl;
      gameFrame.src = repo.playUrl;
      playerModal.classList.remove("hidden");
    } else {
      window.open(repo.playUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function enterFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (gameFrame.requestFullscreen) {
        await gameFrame.requestFullscreen();
      } else {
        throw new Error("Fullscreen is not supported in this browser.");
      }
    } catch (error) {
      console.error("Fullscreen request failed:", error);
      alert("The browser could not enter fullscreen. Try opening the game in a new tab.");
    }
  }

  function closePlayer() {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    playerModal.classList.add("hidden");
    gameFrame.src = "about:blank";
  }

  document.querySelectorAll(".nav-item[data-view]").forEach(button => {
    button.addEventListener("click", () => setView(button.dataset.view));
  });
  document.querySelectorAll(".filter-tab").forEach(button => {
    button.addEventListener("click", () => setFilter(button.dataset.filter));
  });
  document.querySelector(".brand").addEventListener("click", event => {
    event.preventDefault();
    setView("discover");
  });
  document.getElementById("heroBrowse").addEventListener("click", () => setView("repositories"));
  document.getElementById("closeDetails").addEventListener("click", closeDetails);
  document.getElementById("modalPlay").addEventListener("click", startSelectedRepository);
  document.getElementById("closePlayer").addEventListener("click", closePlayer);
  fullscreenButton.addEventListener("click", enterFullscreen);
  refreshButton.addEventListener("click", loadRepositories);
  document.getElementById("clearSearch").addEventListener("click", () => {
    searchInput.value = "";
    render();
    searchInput.focus();
  });
  searchInput.addEventListener("input", render);
  detailsModal.addEventListener("click", event => {
    if (event.target === detailsModal) closeDetails();
  });
  playerModal.addEventListener("click", event => {
    if (event.target === playerModal) closePlayer();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeDetails();
      if (!document.fullscreenElement) closePlayer();
    }
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      event.preventDefault();
      searchInput.focus();
    }
  });

  loadFallback().finally(loadRepositories);
})();
