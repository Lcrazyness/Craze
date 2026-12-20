(() => {
  "use strict";

  const OWNER = "Lcrazyness";
  const REPO = "Craze";
  const BRANCH = "main";
  const API = "https://api.github.com/repos/" + OWNER + "/" + REPO;
  const CATALOG_PATH = "data/games.json";
  const MAX_PACKAGE_FILES = 30;
  const MAX_PACKAGE_BYTES = 25 * 1024 * 1024;
  const MAX_SINGLE_FILE_BYTES = 10 * 1024 * 1024;

  let githubToken = "";
  let catalog = [];
  let editingId = null;
  let existingCover = "";
  let selectedCoverFile = null;
  let selectedHtmlFile = null;
  let selectedZipFile = null;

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
      let message = data.message || ("GitHub returned " + response.status);
      if (response.status === 409 || response.status === 422) {
        message += " The repository may have changed; reconnect and try again.";
      }
      throw new Error(message);
    }
    return data;
  }

  async function readCatalogFromGitHub() {
    const file = await githubRequest("/contents/" + CATALOG_PATH + "?ref=" + BRANCH);
    const data = JSON.parse(decodeBase64(file.content));
    if (!Array.isArray(data)) throw new Error("The GitHub catalog file is not a JSON array.");
    return { data, sha: file.sha };
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const comma = result.indexOf(",");
        if (comma < 0) reject(new Error("Could not read the selected file."));
        else resolve(result.slice(comma + 1));
      };
      reader.onerror = () => reject(new Error("Could not read the selected file."));
      reader.readAsDataURL(file);
    });
  }

  async function getZipPackage(file) {
    if (!window.JSZip) throw new Error("The ZIP reader did not load. Refresh CrazE Studio and try again.");
    const zip = await window.JSZip.loadAsync(file);
    const extracted = [];
    let totalBytes = 0;

    for (const [rawName, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      let path = rawName.replace(/\\/g, "/").replace(/^\.\/+/, "");
      if (!path || path.startsWith("/") || path.split("/").some(part => part === ".." || part === "")) {
        throw new Error("The ZIP contains an unsafe file path.");
      }
      if (path.startsWith("__MACOSX/") || path.endsWith("/.DS_Store") || path === ".DS_Store" || path.split("/").includes(".git")) {
        continue;
      }
      if (path.split("/").some(part => part.startsWith("."))) {
        throw new Error("The ZIP contains hidden files. Remove hidden/system files and create the ZIP again.");
      }
      extracted.push({ path, entry });
      if (extracted.length > MAX_PACKAGE_FILES) {
        throw new Error("The ZIP contains more than 30 files. Keep the web build smaller or split it into fewer assets.");
      }
    }

    if (!extracted.length) throw new Error("The ZIP does not contain any usable files.");

    let hasRootIndex = extracted.some(item => item.path.toLowerCase() === "index.html");
    if (!hasRootIndex) {
      const firstSlash = extracted[0].path.indexOf("/");
      const prefix = firstSlash >= 0 ? extracted[0].path.slice(0, firstSlash + 1) : "";
      if (prefix && extracted.every(item => item.path.startsWith(prefix)) &&
          extracted.some(item => item.path.slice(prefix.length).toLowerCase() === "index.html")) {
        extracted.forEach(item => { item.path = item.path.slice(prefix.length); });
        hasRootIndex = true;
      }
    }
    if (!hasRootIndex) throw new Error("Your ZIP needs an index.html at the root, or inside one top-level folder.");

    const packageFiles = [];
    for (const item of extracted) {
      const content = await item.entry.async("base64");
      const actualBytes = Math.floor(content.length * 3 / 4);
      if (actualBytes > MAX_SINGLE_FILE_BYTES) {
        throw new Error(item.path + " is larger than the 10 MB per-file limit.");
      }
      totalBytes += actualBytes;
      if (totalBytes > MAX_PACKAGE_BYTES) {
        throw new Error("The extracted ZIP is larger than 25 MB.");
      }
      packageFiles.push({ path: item.path, content, encoding: "base64" });
    }
    return packageFiles;
  }

  async function createCommitBundle(records, message) {
    if (!records.length) throw new Error("There are no files to publish.");
    const ref = await githubRequest("/git/ref/heads/" + BRANCH);
    const parentSha = ref.object.sha;
    const parentCommit = await githubRequest("/git/commits/" + parentSha);
    const createdTreeEntries = [];

    for (let start = 0; start < records.length; start += 4) {
      const batch = records.slice(start, start + 4);
      const uploaded = await Promise.all(batch.map(record => githubRequest("/git/blobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: record.content, encoding: record.encoding })
      })));
      uploaded.forEach((blob, index) => {
        createdTreeEntries.push({
          path: batch[index].path,
          mode: "100644",
          type: "blob",
          sha: blob.sha
        });
      });
    }

    const tree = await githubRequest("/git/trees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base_tree: parentCommit.tree.sha, tree: createdTreeEntries })
    });
    const commit = await githubRequest("/git/commits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, tree: tree.sha, parents: [parentSha] })
    });
    await githubRequest("/git/refs/heads/" + BRANCH, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sha: commit.sha, force: false })
    });
    return commit.sha;
  }

  function jsonRecord(entries) {
    return {
      path: CATALOG_PATH,
      content: encodeBase64(JSON.stringify(entries, null, 2) + "\n"),
      encoding: "base64"
    };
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
      const hosted = item.sourceType === "html-file" || item.sourceType === "html-code" || item.sourceType === "zip";
      return '<article class="library-item"><div class="library-thumb">' + cover + '</div>' +
        '<div class="library-item-copy"><strong>' + escapeHTML(item.title) + '</strong>' +
        '<span>' + escapeHTML(item.type) + ' · ' + escapeHTML(item.status || "Added") + (hosted ? ' · HTML build' : '') + '</span></div>' +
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

  function updateSourceMode() {
    const mode = $("sourceMode").value;
    $("externalPlayFields").classList.toggle("hidden", mode !== "external");
    $("htmlFileWrap").classList.toggle("hidden", mode !== "html-file");
    $("htmlCodeWrap").classList.toggle("hidden", mode !== "html-code");
    $("zipWrap").classList.toggle("hidden", mode !== "zip");
    $("htmlGameFile").required = mode === "html-file";
    $("htmlGameCode").required = mode === "html-code";
    $("zipGameFile").required = mode === "zip";
    const notes = {
      external: "Use an existing Play URL above. If the website allows embedding, supply its Embed URL too.",
      "html-file": "Upload a single self-contained HTML file. Its CSS and JavaScript should be inside the HTML, or loaded from public URLs.",
      "html-code": "Paste a complete HTML document. For a game with several files, choose ZIP game package instead.",
      zip: "Upload your full browser game folder as a ZIP. It can contain HTML, CSS, JavaScript, images, audio, fonts, and WebAssembly assets."
    };
    $("sourceHelp").textContent = notes[mode];
  }

  function resetForm() {
    form.reset();
    editingId = null;
    existingCover = "";
    selectedCoverFile = null;
    selectedHtmlFile = null;
    selectedZipFile = null;
    $("editingId").value = "";
    $("formHeading").textContent = "Add a game or project";
    publishButton.textContent = "Publish to launcher";
    $("cancelEdit").classList.add("hidden");
    $("coverFile").value = "";
    $("htmlGameFile").value = "";
    $("zipGameFile").value = "";
    $("htmlGameCode").value = "";
    updateSourceMode();
    setPreview();
    setNotice(formNotice, "", "");
  }

  function beginEdit(id) {
    const item = catalog.find(entry => entry.id === id);
    if (!item) return;
    editingId = id;
    existingCover = item.cover || "";
    selectedCoverFile = null;
    selectedHtmlFile = null;
    selectedZipFile = null;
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
    $("sourceMode").value = "external";
    $("htmlGameFile").value = "";
    $("zipGameFile").value = "";
    $("htmlGameCode").value = "";
    updateSourceMode();
    $("formHeading").textContent = "Edit " + item.title;
    publishButton.textContent = "Save changes";
    $("cancelEdit").classList.remove("hidden");
    setPreview();
    $("gameTitle").focus();
    window.scrollTo({ top: 300, behavior: "smooth" });
  }

  async function prepareSourceFiles(id) {
    const mode = $("sourceMode").value;
    let packageFiles = [];
    if (mode === "html-file") {
      const file = selectedHtmlFile;
      if (!file) throw new Error("Choose an HTML game file.");
      if (file.size > MAX_SINGLE_FILE_BYTES) throw new Error("The HTML file is larger than 10 MB.");
      const text = await file.text();
      if (!/<html[\s>]/i.test(text) || !/<\/html>/i.test(text)) {
        throw new Error("The uploaded file needs to be a complete HTML document.");
      }
      packageFiles = [{ path: "index.html", content: await fileToBase64(file), encoding: "base64" }];
    } else if (mode === "html-code") {
      const code = $("htmlGameCode").value.trim();
      if (!code) throw new Error("Paste your complete HTML document.");
      if (!/<html[\s>]/i.test(code) || !/<\/html>/i.test(code)) {
        throw new Error("The code needs to contain a complete <html> document.");
      }
      if (new Blob([code]).size > MAX_SINGLE_FILE_BYTES) throw new Error("The HTML code is larger than 10 MB.");
      packageFiles = [{ path: "index.html", content: encodeBase64(code), encoding: "base64" }];
    } else if (mode === "zip") {
      if (!selectedZipFile) throw new Error("Choose a ZIP game package.");
      if (selectedZipFile.size > MAX_PACKAGE_BYTES) throw new Error("The ZIP file itself is larger than 25 MB.");
      packageFiles = await getZipPackage(selectedZipFile);
    }
    if (!packageFiles.length) return { files: [], playUrl: $("playUrl").value.trim() || null, embedUrl: $("embedUrl").value.trim() || null, sourceType: "external" };

    const packageId = slugify(id) + "-" + Date.now().toString(36);
    const prefix = "games/" + packageId + "/";
    const records = packageFiles.map(file => ({
      path: prefix + file.path,
      content: file.content,
      encoding: file.encoding
    }));
    const gameUrl = new URL(prefix + "index.html", window.location.href).href;
    return { files: records, playUrl: gameUrl, embedUrl: gameUrl, sourceType: mode };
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
      let cover = existingCover;
      let source;
      try {
        source = await prepareSourceFiles(id);
      } catch (error) {
        throw error;
      }

      const extraFiles = source.files.slice();
      if (selectedCoverFile) {
        const extension = selectedCoverFile.type === "image/png" ? "png" :
          selectedCoverFile.type === "image/webp" ? "webp" : "jpg";
        const coverPath = "assets/covers/" + slugify(id) + "-" + Date.now().toString(36) + "." + extension;
        extraFiles.push({ path: coverPath, content: await fileToBase64(selectedCoverFile), encoding: "base64" });
        cover = coverPath;
      }

      const firstColor = $("colorOne").value;
      const secondColor = $("colorTwo").value;
      const item = {
        id,
        title,
        type: $("gameType").value,
        status: $("gameStatus").value,
        description: $("gameDescription").value.trim(),
        playUrl: source.playUrl,
        embedUrl: source.embedUrl,
        repoUrl: $("repoUrl").value.trim() || null,
        cover: cover || "",
        sourceType: source.sourceType,
        art: "linear-gradient(135deg," + firstColor + " 0%," + secondColor + " 100%)",
        artTitle: title.toUpperCase(),
        artSubtitle: $("gameType").value === "game" ? "BROWSER GAME" : "CREATOR PROJECT",
        tags: $("gameTags").value.split(",").map(tag => tag.trim()).filter(Boolean),
        featured: $("gameFeatured").checked
      };

      setNotice(formNotice, "Checking the latest catalog…", "");
      const latest = await readCatalogFromGitHub();
      const remote = latest.data;
      const remoteIndex = remote.findIndex(entry => entry.id === id);
      if (remoteIndex >= 0) remote[remoteIndex] = item;
      else remote.unshift(item);

      extraFiles.push(jsonRecord(remote));
      setNotice(formNotice, "Publishing " + extraFiles.length + " file(s) to GitHub in one commit…", "");
      await createCommitBundle(extraFiles, (editingId ? "Update " : "Add ") + title + " in CrazE Launcher");

      catalog = remote;
      renderLibrary();
      resetForm();
      setNotice(formNotice, "Published! The game and its files are now in the CrazE Launcher repository. GitHub Pages will deploy the update.", "success");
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
    if (!window.confirm('Remove "' + item.title + '" from CrazE Launcher? Uploaded game files and cover images will remain in the repository.')) return;
    try {
      setNotice(notice, "Removing item from the catalog…", "");
      const latest = await readCatalogFromGitHub();
      const next = latest.data.filter(entry => entry.id !== id);
      await createCommitBundle([jsonRecord(next)], "Remove " + item.title + " from CrazE Launcher");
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
  $("sourceMode").addEventListener("change", updateSourceMode);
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
  $("htmlGameFile").addEventListener("change", event => {
    selectedHtmlFile = event.target.files && event.target.files[0] || null;
    if (selectedHtmlFile && (!selectedHtmlFile.name.toLowerCase().endsWith(".html") || selectedHtmlFile.size > MAX_SINGLE_FILE_BYTES)) {
      selectedHtmlFile = null;
      event.target.value = "";
      setNotice(formNotice, "Choose an .html file no larger than 10 MB.", "error");
    }
  });
  $("zipGameFile").addEventListener("change", event => {
    selectedZipFile = event.target.files && event.target.files[0] || null;
    if (selectedZipFile && (!selectedZipFile.name.toLowerCase().endsWith(".zip") || selectedZipFile.size > MAX_PACKAGE_BYTES)) {
      selectedZipFile = null;
      event.target.value = "";
      setNotice(formNotice, "Choose a .zip file no larger than 25 MB.", "error");
    }
  });
  form.addEventListener("submit", saveItem);
  updateSourceMode();
  setPreview();
  renderLibrary();
})();