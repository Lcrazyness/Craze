(() => {
"use strict";
const OWNER="Lcrazyness", CONFIG_URL="config.json", LOCAL_KEY="craze-launcher-game-config-v1", TIME_KEY="craze-launcher-playtime-v1";
const PASSWORD_HASH="976ef07908f04e2dc6ef14af72f590790ee2d3071d869d5d4808ba9c963de952";
const SESSION_KEY="craze-control-center-unlocked-v1";
const $=id=>document.getElementById(id);
let config={version:1,defaults:{},repositories:{}}, repos=[], selected=null;
const defaults={visible:true,showInGames:true,playable:false,playUrl:"",embed:false,checkGithub:true,showGitHubLink:true,showStats:true,showReadme:true,showUpdates:true,timerEnabled:true,featured:false,category:"project",thumbnail:"",tags:[]};
const fields=["visible","showInGames","playable","embed","featured","checkGithub","showGitHubLink","showStats","showReadme","showUpdates","timerEnabled"];
const title=r=>r.name==="06-Tiles"?"06-Tiles":r.name==="BattleCats"?"Battle Cats":r.name==="Craze"?"CrazE Launcher":r.name.replace(/[-_]/g," ").replace(/\b\w/g,c=>c.toUpperCase());
function merged(name){return Object.assign({},defaults,config.defaults||{},config.repositories[name]||{});}
function persist(){try{localStorage.setItem(LOCAL_KEY,JSON.stringify(config));$("saveState").textContent="Saved in this browser";}catch{$("saveState").textContent="Could not save locally";}}
function renderList(){const q=$("repoSearch").value.toLowerCase();$("repoList").innerHTML=repos.filter(r=>r.name.toLowerCase().includes(q)).map(r=>'<button class="repo-choice '+(selected===r.name?"active":"")+'" data-name="'+r.name+'"><i class="repo-dot"></i><span><strong>'+title(r)+'</strong><small>'+r.name+'</small></span></button>').join("")||'<p class="muted">No repositories match.</p>';document.querySelectorAll("[data-name]").forEach(b=>b.addEventListener("click",()=>selectRepo(b.dataset.name)));}
function updateStats(){let time={};try{time=JSON.parse(localStorage.getItem(TIME_KEY)||"{}");}catch{}const total=Object.values(time).reduce((a,b)=>a+(Number(b)||0),0);const visible=repos.filter(r=>merged(r.name).visible).length,playable=repos.filter(r=>merged(r.name).playable&&merged(r.name).playUrl).length,tracked=repos.filter(r=>merged(r.name).checkGithub).length;$("stats").innerHTML=[["Repositories",repos.length],["Visible in launcher",visible],["Playable links",playable],["Tracked playtime",Math.floor(total/60)+" min"]].map(x=>'<div class="stat"><strong>'+x[1]+'</strong><span>'+x[0]+'</span></div>').join("");}
function selectRepo(name){selected=name;const r=repos.find(x=>x.name===name),c=merged(name);$("editorTitle").textContent=title(r);$("editorSubtitle").textContent=r.description||r.full_name;$("gameForm").classList.remove("hidden");$("emptyEditor").classList.add("hidden");$("title").value=c.title||title(r);$("category").value=c.category;$("description").value=c.description??(r.description||"");$("playUrl").value=c.playUrl||"";$("thumbnail").value=c.thumbnail||"";$("tags").value=(c.tags||[]).join(", ");fields.forEach(k=>$(k).checked=c[k]===true);renderList();}
function saveSelected(){if(!selected)return;const r=repos.find(x=>x.name===selected),c=merged(selected);c.title=$("title").value.trim();c.category=$("category").value;c.description=$("description").value.trim();c.playUrl=$("playUrl").value.trim();c.thumbnail=$("thumbnail").value.trim();c.tags=$("tags").value.split(",").map(x=>x.trim()).filter(Boolean);fields.forEach(k=>c[k]=$(k).checked);if(c.playable&&!c.playUrl&&r.homepage)c.playUrl=r.homepage;config.repositories[selected]=c;persist();updateStats();renderList();}
function exportConfig(){const blob=new Blob([JSON.stringify(config,null,2)+"\n"],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="config.json";a.click();URL.revokeObjectURL(url);}
async function init(){try{const [cfg,api]=await Promise.all([fetch(CONFIG_URL,{cache:"no-store"}),fetch("https://api.github.com/users/"+OWNER+"/repos?type=owner&per_page=100",{headers:{Accept:"application/vnd.github+json"}})]);if(cfg.ok)config=await cfg.json();if(api.ok)repos=await api.json();const local=JSON.parse(localStorage.getItem(LOCAL_KEY)||"null");if(local&&local.repositories)config=Object.assign({},config,local,{defaults:Object.assign({},config.defaults,local.defaults),repositories:Object.assign({},config.repositories,local.repositories)});if(!Array.isArray(repos))repos=[];}catch(e){$("repoList").innerHTML='<p class="muted">Could not load GitHub repositories. Check your connection and refresh.</p>';return;}renderList();updateStats();if(repos.length)selectRepo(repos[0].name);}
async function unlockControlCenter(password){
  const error=$("lockError");
  try{
    if(!window.crypto||!window.crypto.subtle) throw new Error("Secure password checking is unavailable in this browser.");
    const digest=await window.crypto.subtle.digest("SHA-256",new TextEncoder().encode(password));
    const actual=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
    if(actual!==PASSWORD_HASH){error.textContent="Incorrect password. Try again."; $("controlPassword").select(); return;}
    sessionStorage.setItem(SESSION_KEY,"1");
    $("lockScreen").classList.add("hidden");
    document.querySelector(".admin-shell").classList.remove("hidden");
    init();
  }catch(e){error.textContent=e.message||"Could not verify password.";}
}
$("unlockForm").addEventListener("submit",e=>{e.preventDefault();unlockControlCenter($("controlPassword").value);});
$("repoSearch").addEventListener("input",renderList);$("gameForm").addEventListener("submit",e=>{e.preventDefault();saveSelected();});$("exportConfig").addEventListener("click",exportConfig);$("resetGame").addEventListener("click",()=>{if(!selected)return;delete config.repositories[selected];persist();selectRepo(selected);updateStats();});
if(sessionStorage.getItem(SESSION_KEY)==="1"){
  $("lockScreen").classList.add("hidden");
  document.querySelector(".admin-shell").classList.remove("hidden");
  init();
}
})();