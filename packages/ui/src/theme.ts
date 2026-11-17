export const themeStorageKey = "snicol-design-theme";

// The backdrop assignment is the temporary preview switch for ?backdrop=1|2.
// ?backdrop=3 and any other value leave the attribute unset, so scene 1 shows.
// Delete that assignment and SiteBackdrop after one scene is chosen. Keep the wordmark line.
export const themeBootstrapScript = `(function(){try{var stored=window.localStorage.getItem(${JSON.stringify(
  themeStorageKey,
)});if(stored==="light"||stored==="dark"){document.documentElement.setAttribute("data-theme",stored);}}catch(e){console.warn("snicol theme bootstrap failed",e);}try{if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.setAttribute("data-wordmark-play","");}catch(e){}try{var backdrop=new URLSearchParams(window.location.search).get("backdrop");if(backdrop==="1"||backdrop==="2")document.documentElement.setAttribute("data-backdrop",backdrop);}catch(e){}})();`;
