/*
  CrazE Launcher catalog
  Add or remove entries in this array to manage the library.
  A playable browser game needs a public playUrl. Set embedUrl to the same
  URL only when the site allows iframe embedding; otherwise leave it null.
*/
window.CRAZE_GAMES = [
  {
    id: "06-tiles",
    title: "06-Tiles",
    type: "game",
    status: "Playable",
    description: "A rhythm game inspired by Magic Tiles. Open the browser version and jump straight into a run.",
    playUrl: "https://lcrazyness.github.io/06-Tiles/",
    embedUrl: "https://lcrazyness.github.io/06-Tiles/",
    repoUrl: "https://github.com/Lcrazyness/06-Tiles",
    cover: "",
    art: "linear-gradient(135deg,#2b5a87 0%,#26345e 48%,#17182b 100%)",
    artTitle: "06-TILES",
    artSubtitle: "RHYTHM · ACTION",
    tags: ["Rhythm", "Browser game"],
    featured: true
  },
  {
    id: "battle-cats",
    title: "Battle Cats",
    type: "game",
    status: "Playable",
    description: "A Battle Cats-inspired project with units, enemies, stages, upgrades, and battle systems.",
    playUrl: "https://lcrazyness.github.io/BattleCats/",
    embedUrl: "https://lcrazyness.github.io/BattleCats/",
    repoUrl: "https://github.com/Lcrazyness/BattleCats",
    cover: "",
    art: "linear-gradient(135deg,#9a633f 0%,#583a52 50%,#211c35 100%)",
    artTitle: "BATTLE CATS",
    artSubtitle: "STRATEGY · DEFENSE",
    tags: ["Strategy", "Tower defense"],
    featured: true
  },
  {
    id: "webblox",
    title: "WebBlox",
    type: "project",
    status: "Online",
    description: "A Roblox-inspired web experience browser for discovering games, viewing details, and jumping to Roblox.",
    playUrl: "https://lcrazyness.github.io/WebBlox/",
    embedUrl: null,
    repoUrl: "https://github.com/Lcrazyness/WebBlox",
    cover: "",
    art: "linear-gradient(135deg,#257a78 0%,#24516c 48%,#19263d 100%)",
    artTitle: "WEBBLOX",
    artSubtitle: "DISCOVERY · WEB",
    tags: ["Website", "Discovery"],
    featured: true
  },
  {
    id: "jupiter-2011",
    title: "Jupiter 2011",
    type: "project",
    status: "In development",
    description: "A 3D browser game project with a custom character, movement, animation, and mission systems.",
    playUrl: null,
    embedUrl: null,
    repoUrl: "https://github.com/Lcrazyness/jupiter-2011",
    cover: "",
    art: "linear-gradient(135deg,#76583e 0%,#51405f 50%,#202035 100%)",
    artTitle: "JUPITER 2011",
    artSubtitle: "3D · ACTION",
    tags: ["3D", "In development"],
    featured: true
  },
  {
    id: "crazeops",
    title: "CrazeOPS",
    type: "project",
    status: "In development",
    description: "A first-person shooter project combining Black Ops-inspired ideas with fast arcade gameplay.",
    playUrl: null,
    embedUrl: null,
    repoUrl: "https://github.com/Lcrazyness/CrazeOPS",
    cover: "",
    art: "linear-gradient(135deg,#687044 0%,#374b4b 48%,#1b222a 100%)",
    artTitle: "CRAZEOPS",
    artSubtitle: "FPS · ACTION",
    tags: ["FPS", "In development"],
    featured: false
  }
];
