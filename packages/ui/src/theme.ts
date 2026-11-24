export const themeStorageKey = "snicol-design-theme";
export const themeChangeEvent = "snicol-design-theme-change";
export const wordmarkSessionKey = "snicol-wordmark-seen";

export const themeBootstrapScript = `(function(){try{var stored=window.localStorage.getItem(${JSON.stringify(
  themeStorageKey,
)});if(stored==="light"||stored==="dark"){document.documentElement.setAttribute("data-theme",stored);}}catch(e){console.warn("snicol theme bootstrap failed",e);}try{if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches&&!window.sessionStorage.getItem(${JSON.stringify(
  wordmarkSessionKey,
)})){document.documentElement.setAttribute("data-wordmark-play","");window.sessionStorage.setItem(${JSON.stringify(
  wordmarkSessionKey,
)},"1");}}catch(e){}})();`;
