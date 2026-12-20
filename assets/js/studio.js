(() => {
  "use strict";

  const OWNER = "Lcrazyness";
  const REPO = "Craze";
  const BRANCH = "main";
  const API = "https://api.github.com/repos/" + OWNER + "/" + REPO;
  const CATALOG_PATH = "data/games.json";

  let githubToken = "";
  let catalog = [];
  let editingId = null;
  let existingCover = "";
  let selectedCoverFile = null;

  const $ = id => document.getElementById(id);
  const form = $("gameForm");
  const connectButton = $("connectButton");
  const publishButton = $("publishButton");
  const notice = $("connectionNotice");
  const formNotice = $("formNotice");
  const library = $("studioLibrary");

  function setNotice(target, message, kind) {
    target.textContent = message || "";
    target.className = "notice" + (kind ? " " + kind : "");
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function slugify(value) {
    return String(value).toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "new-project";
  }

  function encodeBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary);
  }

  function decodeBase64(base64) {
    const binary = atob(String(base64).replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  async function githubRequest(path, options) {
    if (!githubToken) throw new Error("Connect your GitHub account first.");
    const response = await fetch(API + path, {
      ...(options || {}),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + githubToken,
        "X-GitHub-Api-Version": "2022-11-28",
        ...((options && options.headers) || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.message || ("GitHub returned " + response.status);
      throw new Error(detail);
    }
    return data;
  }

  async function readCatalogFromGitHub() {
    const file = await githubRequest("/contents/" + CATALOG_PATH + "?ref=" + BRANCH);
    const data = JSON.parse(decodeBase64(file.content));
    if (!Array.isArray(data)) throw new Error("The GitHub catalog file is not a JSON array.");
    return { data, sha: file.sha };
  }

  async function publishCatalog(entries, message, sha) {
    return githubRequest("/contents/" + CATALOG_PATH, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        content: encodeBase64(JSON.stringify(entries, null, 2) + "\n"),
        branch: BRANCH,
        sha
      })
    });
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const comma = result.indexOf(",");
        if (comma < 0) reject(new Error("Could not read the selected image."));
        else resolve(result.slice(comma + 1));
      };
      reader.onerror = () => reject(new Error("Could not read the selected image."));
      reader.readAsDataURL(file);
    });
  }

  async function uploadCover(file, id) {
    const extension = file.type === "image/png" ? "png" :
      file.type === "image/webp" ? "webp" : "jpg";
    const path = "assets/covers/" + slugify(id) + "-" + Date.now() + "." + extension;
    const base64 = await fileToBase64(file);
    await githubRequest("/contents/" + path, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Add cover art for " + id,
        content: base64,
        branch: BRANCH
      })
    });
    return path;
  }

  function renderLibrary() {
    if (!catalog.length) {
      library.innerHTML = '<div class="empty-library">Your launcher library is empty. Add your first game or project.</div>';
      return;
    }
    library.innerHTML = catalog.map(item => {
      const cover = item.cover
        ? '<img src="' + escapeHTML(item.cover) + '" alt="">'
        : '<span class="mini-cover-letter">' + escapeHTML((item.title || "?").slice(0, 1).toUpperCase()) + '</span>';
      return '<article class="library-item"><div class="library-thumb">' + cover + '</div>' +
        '<div class="library-item-copy"><strong>' + escapeHTML(item.title) + '</strong>' +
        '<span>' + escapeHTML(item.type) + ' · ' + escapeHTML(item.status || "Added") + '</span></div>' +
        '<button class="small-action" type="button" data-edit="' + escapeHTML(item.id) + '">Edit</button>' +
        '<button class="small-action delete-action" type="button" data-delete="' + escapeHTML(item.id) + '" aria-label="Remove ' + escapeHTML(item.title) + '">×</button></article>';
    }).join("");

    library.querySelectorAll("[data-edit]").forEach(button => {
      button.addEventListener("click", () => beginEdit(button.dataset.edit));
    });
    library.querySelectorAll("[data-delete]").forEach(button => {
      button.addEventListener("click", () => removeItem(button.dataset.delete));
    });
  }

  async function refreshCatalog() {
    try {
      const result = await readCatalogFromGitHub();
      catalog = result.data;
      renderLibrary();
    } catch (error) {
      library.innerHTML = '<div class="empty-library">Could not load the catalog. Connect GitHub to refresh it.</div>';
      if (githubToken) setNotice(notice, error.message, "error");
    }
  }

  async function connect() {
    const token = $("githubToken").value.trim();
    if (!token) {
      setNotice(notice, "Paste your fine-grained token first.", "error");
      return;
    }
    connectButton.disabled = true;
    connectButton.textContent = "Connecting…";
    setNotice(notice, "Checking access to Lcrazyness/Craze…", "");
    try {
      const previous = githubToken;
      githubToken = token;
      const repo = await githubRequest("");
      if (!repo.permissions || !repo.permissions.push) {
        throw new Error("This token does not have write access to Lcrazyness/Craze.");
      }
      $("tokenRow").classList.add("hidden");
      $("connectedState").classList.remove("hidden");
      $("connectedLabel").textContent = "Connected to " + OWNER + "/" + REPO;
      publishButton.disabled = false;
      setNotice(notice, "GitHub connected. Your collection is ready to edit.", "success");
      await refreshCatalog();
    } catch (error) {
      githubToken = "";
      setNotice(notice, error.message || "Could not connect to GitHub.", "error");
    } finally {
      connectButton.disabled = false;
      connectButton.textContent = "Connect";
    }
  }

  function disconnect() {
    githubToken = "";
    $("githubToken").value = "";
    $("tokenRow").classList.remove("hidden");
    $("connectedState").classList.add("hidden");
    publishButton.disabled = true;
    catalog = [];
    renderLibrary();
    setNotice(notice, "Disconnected. Your token has been cleared from this page.", "");
  }

  function setPreview() {
    const title = $("gameTitle").value.trim() || "YOUR GAME";
    $("coverPreviewTitle").textContent = title.toUpperCase();
    $("coverPreview").style.backgroundImage = "linear-gradient(135deg," + $("colorOne").value + "," + $("colorTwo").value + ")";
    if (selectedCoverFile) {
      const reader = new FileReader();
      reader.onload = () => {
        $("coverPreview").style.backgroundImage = 'linear-gradient(0deg,rgba(0,0,0,.25),transparent),url("' + reader.result + '")';
      };
      reader.readAsDataURL(selectedCoverFile);
      $("coverHelp").textContent = selectedCoverFile.name;
    } else if (existingCover) {
      $("coverPreview").style.backgroundImage = 'linear-gradient(0deg,rgba(0,0,0,.2),transparent),url("' + existingCover + '")';
      $("coverPreview").style.backgroundSize = "cover";
      $("coverPreview").style.backgroundPosition = "center";
      $("coverHelp").textContent = "Current cover will be kept unless you choose a replacement.";
    } else {
      $("coverHelp").textContent = "Choose an image to use it as the game's cover. It will be uploaded to this repository automatically.";
    }
  }

  function resetForm() {
    form.reset();
    editingId = null;
    existingCover = "";
    selectedCoverFile = null;
    $("editingId").value = "";
    $("formHeading").textContent = "Add a game or project";
    publishButton.textContent = "Publish to launcher";
    $("cancelEdit").classList.add("hidden");
    $("coverFile").value = "";
    setPreview();
    setNotice(formNotice, "", "");
  }

  function beginEdit(id) {
    const item = catalog.find(entry => entry.id === id);
    if (!item) return;
    editingId = id;
    existingCover = item.cover || "";
    selectedCoverFile = null;
    $("editingId").value = id;
    $("gameTitle").value = item.title || "";
    $("gameType").value = item.type || "game";
    $("gameDescription").value = item.description || "";
    $("gameStatus").value = item.status || "In development";
    $("gameTags").value = (item.tags || []).join(", ");
    $("playUrl").value = item.playUrl || "";
    $("embedUrl").value = item.embedUrl || "";
    $("repoUrl").value = item.repoUrl || "";
    $("gameFeatured").checked = Boolean(item.featured);
    $("formHeading").textContent = "Edit " + item.title;
    publishButton.textContent = "Save changes";
    $("cancelEdit").classList.remove("hidden");
    setPreview();
    $("gameTitle").focus();
    window.scrollTo({ top: 300, behavior: "smooth" });
  }

  async function saveItem(event) {
    event.preventDefault();
    if (!githubToken) {
      setNotice(formNotice, "Connect GitHub before publishing.", "error");
      return;
    }
    if (!form.reportValidity()) return;

    const title = $("gameTitle").value.trim();
    const id = editingId || slugify(title);
    if (!editingId && catalog.some(item => item.id === id)) {
      setNotice(formNotice, "An item with this name already exists. Edit it from the collection instead.", "error");
      return;
    }

    publishButton.disabled = true;
    publishButton.textContent = "Publishing…";
    setNotice(formNotice, "Preparing your item…", "");

    try {
      const next = catalog.slice();
      let cover = existingCover;
      if (selectedCoverFile) {
        setNotice(formNotice, "Uploading thumbnail…", "");
        cover = await uploadCover(selectedCoverFile, id);
      }

      const firstColor = $("colorOne").value;
      const secondColor = $("colorTwo").value;
      const item = {
        id,
        title,
        type: $("gameType").value,
        status: $("gameStatus").value,
        description: $("gameDescription").value.trim(),
        playUrl: $("playUrl").value.trim() || null,
        embedUrl: $("embedUrl").value.trim() || null,
        repoUrl: $("repoUrl").value.trim() || null,
        cover: cover || "",
        art: "linear-gradient(135deg," + firstColor + " 0%," + secondColor + " 100%)",
        artTitle: title.toUpperCase(),
        artSubtitle: $("gameType").value === "game" ? "BROWSER GAME" : "CREATOR PROJECT",
        tags: $("gameTags").value.split(",").map(tag => tag.trim()).filter(Boolean),
        featured: $("gameFeatured").checked
      };

      const existingIndex = next.findIndex(entry => entry.id === id);
      if (existingIndex >= 0) next[existingIndex] = item;
      else next.unshift(item);

      setNotice(formNotice, "Publishing catalog to GitHub…", "");
      const latest = await readCatalogFromGitHub();
      const remote = latest.data;
      const remoteIndex = remote.findIndex(entry => entry.id === id);
      if (remoteIndex >= 0) remote[remoteIndex] = item;
      else remote.unshift(item);

      await publishCatalog(remote, (editingId ? "Update " : "Add ") + title + " in CrazE Launcher", latest.sha);
      catalog = remote;
      renderLibrary();
      resetForm();
      setNotice(formNotice, "Published! Your item is now saved in the launcher repository. GitHub Pages will deploy the update.", "success");
    } catch (error) {
      setNotice(formNotice, error.message || "Something went wrong while publishing.", "error");
    } finally {
      publishButton.disabled = !githubToken;
      publishButton.textContent = editingId ? "Save changes" : "Publish to launcher";
    }
  }

  async function removeItem(id) {
    const item = catalog.find(entry => entry.id === id);
    if (!item || !githubToken) return;
    if (!window.confirm('Remove "' + item.title + '" from CrazE Launcher? The cover image file will remain in the repository.')) return;
    try {
      setNotice(notice, "Removing item from the catalog…", "");
      const latest = await readCatalogFromGitHub();
      const next = latest.data.filter(entry => entry.id !== id);
      await publishCatalog(next, "Remove " + item.title + " from CrazE Launcher", latest.sha);
      catalog = next;
      renderLibrary();
      if (editingId === id) resetForm();
      setNotice(notice, item.title + " was removed from the launcher catalog.", "success");
    } catch (error) {
      setNotice(notice, error.message || "Could not remove this item.", "error");
    }
  }

  connectButton.addEventListener("click", connect);
  $("githubToken").addEventListener("keydown", event => {
    if (event.key === "Enter") connect();
  });
  $("disconnectButton").addEventListener("click", disconnect);
  $("cancelEdit").addEventListener("click", resetForm);
  $("gameTitle").addEventListener("input", setPreview);
  $("colorOne").addEventListener("input", setPreview);
  $("colorTwo").addEventListener("input", setPreview);
  $("coverFile").addEventListener("change", event => {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      selectedCoverFile = null;
      setPreview();
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      event.target.value = "";
      setNotice(formNotice, "Choose a PNG, JPG, or WebP image.", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      event.target.value = "";
      setNotice(formNotice, "This image is larger than 5 MB. Choose a smaller thumbnail.", "error");
      return;
    }
    selectedCoverFile = file;
    setPreview();
  });
  form.addEventListener("submit", saveItem);
  setPreview();
  renderLibrary();
})();
