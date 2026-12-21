(() => {
"use strict";
if(!("serviceWorker" in navigator))return;
const root=new URL("./",location.href);
let installPrompt=null;
function addInstallButton(){
 const bar=document.querySelector(".topbar-actions");if(!bar||document.getElementById("installCraze"))return;
 const button=document.createElement("button");button.id="installCraze";button.type="button";button.className="secondary-button";button.textContent="＋ Install CrazE";button.hidden=true;
 button.addEventListener("click",async()=>{if(!installPrompt){alert("Use your browser menu and choose Install app or Add to Home screen.");return;}installPrompt.prompt();const choice=await installPrompt.userChoice;installPrompt=null;button.hidden=true;if(choice.outcome==="accepted")button.textContent="Installed";});
 bar.insertBefore(button,bar.firstChild);
}
addInstallButton();
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;const button=document.getElementById("installCraze");if(button)button.hidden=false;});
window.addEventListener("appinstalled",()=>{const button=document.getElementById("installCraze");if(button){button.hidden=false;button.textContent="CrazE installed";button.disabled=true;}});
window.addEventListener("load",()=>{navigator.serviceWorker.register(new URL("sw.js",root),{scope:root.pathname}).then(reg=>{if(reg.waiting)reg.waiting.postMessage({type:"SKIP_WAITING"});}).catch(error=>console.warn("CrazE offline support could not register:",error));});
})();