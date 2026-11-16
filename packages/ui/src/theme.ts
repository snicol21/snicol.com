export const themeStorageKey = "snicol-design-theme";
export const introStorageKey = "snicol-intro";

export const themeBootstrapScript = `(function(){try{var stored=window.localStorage.getItem(${JSON.stringify(
  themeStorageKey,
)});if(stored==="light"||stored==="dark"){document.documentElement.setAttribute("data-theme",stored);}var reduce=false;if(window.matchMedia){reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;}var seen=window.sessionStorage.getItem(${JSON.stringify(
  introStorageKey,
)});if(!seen&&!reduce){document.documentElement.setAttribute("data-intro","play");window.sessionStorage.setItem(${JSON.stringify(
  introStorageKey,
)},"1");}}catch(e){console.warn("snicol theme bootstrap failed",e);}})();`;
