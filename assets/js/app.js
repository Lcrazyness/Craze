(() => {
  "use strict";

  let games = [];
  const grid = document.getElementById("gameGrid");
  const emptyState = document.getElementById("emptyState");
  const searchInput = document.getElementById("searchInput");
  const heroSection = document.getElementById("heroSection");
  const detailsModal = document.getElementById("detailsModal");
  const playerModal = document.getElementById("playerModal");
  const gameFrame = document.getElementById("gameFrame");
  const fullscreenButton = document.getElementById("fullscreenGame");
  let currentView = "discover";
  let currentFilter = "all";
  let selectedGame = null;

  const sectionCopy = {
    discover: ["Discover", "Your collection", "PICK UP WHERE YOU LEFT OFF", "A home for the things you're building."],
    library: ["My Library", "Your library", "EVERYTHING IN ONE PLACE", "All of the games and projects you've added."],
    games: ["Games", "Your games", "READY WHEN YOU ARE", "Browser games in your collection."],
    projects: ["Projects", "Your projects", "MADE BY CRAZE", "Your websites, experiments, and works in progress."]
  };

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function currentItems() {
    const term = searchInput.value.trim().toLowerCase();
    return games.filter(game => {
      const viewMatches = currentView === "games" ? game.type === "game" :
        currentView === "projects" ? game.type === "project" : true;
      const filterMatches = currentFilter === "all" || game.type === currentFilter;
      const searchText = [game.title, game.description, game.type, game.status].concat(game.tags || []).join(" ").toLowerCase();
      return viewMatches && filterMatches && (!term || searchText.includes(term));
    });
  }

  function cardMarkup(game) {
    const title = escapeHTML(game.title);
    const artTitle = escapeHTML(game.artTitle || game.title);
    const artSubtitle = escapeHTML(game.artSubtitle || (game.type === "game" ? "BROWSER GAME" : "CREATOR PROJECT"));
    const statusClass = game.status === "In development" ? "development" : "";
    const action = game.embedUrl ? "Play now" : game.playUrl ? "Open project" : "View details";
    const actionIcon = game.embedUrl ? "▶" : game.playUrl ? "↗" : "＋";
    const coverImage = game.cover ? '<img src="' + escapeHTML(game.cover) + '" alt="">' : "";
    return '<article class="game-card" data-game-id="' + escapeHTML(game.id) + '" tabindex="0" role="button" aria-label="View ' + title + '">' +
      '<div class="card-art" style="--art:' + escapeHTML(game.art || "linear-gradient(135deg,#333,#171722)") + '">' +
      coverImage + '<span class="card-badge">' + (game.featured ? "FEATURED" : (game.type === "game" ? "GAME" : "PROJECT")) + '</span>' +
      '<div class="card-art-title">' + artTitle + '<span class="card-art-subtitle">' + artSubtitle + '</span></div></div>' +
      '<div class="card-body"><div class="card-topline"><span class="card-category">' + escapeHTML(game.type) +
      '</span><span class="card-status ' + statusClass + '">' + escapeHTML(game.status || "Added") + '</span></div>' +
      '<h3 class="card-title">' + title + '</h3><p class="card-description">' + escapeHTML(game.description) + '</p>' +
      '<div class="card-bottom"><span class="card-action"><span>' + actionIcon + '</span>' + action +
      '</span><span class="card-repo">GitHub ↗</span></div></div></article>';
  }

  function render() {
    const items = currentItems();
    grid.innerHTML = items.map(cardMarkup).join("");
    document.getElementById("visibleCount").textContent = String(items.length).padStart(2, "0");
    emptyState.classList.toggle("hidden", items.length !== 0);
    grid.classList.toggle("hidden", items.length === 0);
    grid.querySelectorAll(".game-card").forEach(card => {
      const open = () => openDetails(card.dataset.gameId);
      card.addEventListener("click", open);
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      });
    });
  }

  async function loadCatalog() {
    try {
      const response = await fetch("data/games.json", { cache: "no-store" });
      if (!response.ok) throw new Error("Catalog request failed (" + response.status + ").");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("The game catalog must be a JSON array.");
      games = data;
      render();
    } catch (error) {
      grid.innerHTML = '<div class="catalog-error">The library could not be loaded. Please refresh the page.</div>';
      console.error("CrazE Launcher catalog:", error);
    }
  }

  function setView(view) {
    if (!sectionCopy[view]) return;
    currentView = view;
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
    document.querySelectorAll(".filter-tab").forEach(button => {
      button.classList.toggle("active", button.dataset.filter === filter);
    });
    render();
  }

  function openDetails(id) {
    const game = games.find(item => item.id === id);
    if (!game) return;
    selectedGame = game;
    const modalCover = document.getElementById("modalCover");
    modalCover.style.setProperty("--art", game.art || "linear-gradient(135deg,#333,#171722)");
    modalCover.style.backgroundImage = game.cover
      ? 'linear-gradient(0deg,rgba(0,0,0,.6),transparent),url("' + game.cover + '")'
      : "";
    modalCover.style.backgroundSize = "cover";
    modalCover.style.backgroundPosition = "center";
    document.getElementById("modalCoverTitle").textContent = game.artTitle || game.title;
    document.getElementById("modalTitle").textContent = game.title;
    document.getElementById("modalType").textContent = game.type;
    document.getElementById("modalStatus").textContent = game.status || "Added";
    document.getElementById("modalDescription").textContent = game.description || "";
    document.getElementById("modalTags").innerHTML = (game.tags || []).map(tag =>
      '<span class="modal-tag">' + escapeHTML(tag) + '</span>').join("");
    const repoLink = document.getElementById("modalRepo");
    repoLink.href = game.repoUrl || "#";
    repoLink.classList.toggle("hidden", !game.repoUrl);
    const playButton = document.getElementById("modalPlay");
    playButton.textContent = game.embedUrl ? "▶  Play here" : game.playUrl ? "↗  Open project" : "In development";
    playButton.disabled = !game.playUrl;
    playButton.style.opacity = game.playUrl ? "1" : ".55";
    playButton.style.cursor = game.playUrl ? "pointer" : "not-allowed";
    document.getElementById("modalNote").textContent = game.embedUrl
      ? "This title will open inside CrazE Launcher. If embedding is blocked, open it in a new tab."
      : game.playUrl
        ? "This project opens on its own website."
        : "This project is not published as a playable browser build yet. You can still visit its repository.";
    detailsModal.classList.remove("hidden");
  }

  function closeDetails() {
    detailsModal.classList.add("hidden");
    selectedGame = null;
  }

  function startSelectedGame() {
    if (!selectedGame || !selectedGame.playUrl) return;
    const game = selectedGame;
    closeDetails();
    if (game.embedUrl) {
      document.getElementById("playerTitle").textContent = game.title;
      document.getElementById("openInNewTab").href = game.playUrl;
      gameFrame.src = game.embedUrl;
      playerModal.classList.remove("hidden");
    } else {
      window.open(game.playUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function enterFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (gameFrame.requestFullscreen) {
        await gameFrame.requestFullscreen();
      } else if (gameFrame.webkitRequestFullscreen) {
        gameFrame.webkitRequestFullscreen();
      } else {
        alert("Fullscreen is not supported by this browser.");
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
  document.getElementById("heroBrowse").addEventListener("click", () => setView("library"));
  document.getElementById("closeDetails").addEventListener("click", closeDetails);
  document.getElementById("modalPlay").addEventListener("click", startSelectedGame);
  document.getElementById("closePlayer").addEventListener("click", closePlayer);
  fullscreenButton.addEventListener("click", enterFullscreen);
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
  loadCatalog();
})();
