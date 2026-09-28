export const themeStorageKey = "snicol-design-theme";

export const themeBootstrapScript = `(function(){try{var stored=window.localStorage.getItem(${JSON.stringify(
  themeStorageKey,
)});if(stored==="light"||stored==="dark"){document.documentElement.setAttribute("data-theme",stored);}}catch(e){console.warn("snicol theme bootstrap failed",e);}})();`;
