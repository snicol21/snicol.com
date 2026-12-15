export const themeStorageKey = "snicol-design-theme";
export const themeChangeEvent = "snicol-design-theme-change";
export const wordmarkSessionKey = "snicol-wordmark-seen";

const themeBootstrap = `(function(){try{var stored=window.localStorage.getItem(${JSON.stringify(
  themeStorageKey,
)});if(stored==="light"||stored==="dark"){document.documentElement.setAttribute("data-theme",stored);}}catch(e){console.warn("snicol theme bootstrap failed",e);}try{if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches&&!window.sessionStorage.getItem(${JSON.stringify(
  wordmarkSessionKey,
)})){document.documentElement.setAttribute("data-wordmark-play","");window.sessionStorage.setItem(${JSON.stringify(
  wordmarkSessionKey,
)},"1");}}catch(e){}})();`;

// esbuild --minify of the arrival stamp. Inline in every layout head. No client bundle.
export const navArrivalScript = "(function(){var r=document.documentElement,a=\"snicol-nav\",s=600;function i(){try{var e=sessionStorage.getItem(a);if(!e||(sessionStorage.removeItem(a),matchMedia(\"(prefers-reduced-motion: reduce)\").matches))return;var t=e.split(\".\");if(Date.now()-t[1]>5e3)return;var n=location.pathname===\"/\",o=t[0]===\"h\"?n?\"\":\"from-home\":t[0]===\"s\"&&n?\"to-home\":\"\";if(!o)return;r.setAttribute(\"data-nav-dir\",o),requestAnimationFrame(function(){requestAnimationFrame(function(){r.setAttribute(\"data-nav-go\",\"\")})}),setTimeout(function(){r.removeAttribute(\"data-nav-dir\"),r.removeAttribute(\"data-nav-go\")},s+400)}catch{}}document.prerendering?document.addEventListener(\"prerenderingchange\",i,{once:!0}):i(),addEventListener(\"pageshow\",function(e){e.persisted&&i()}),addEventListener(\"click\",function(e){try{if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var t=e.target.closest&&e.target.closest(\"a[href],.site-shell-back,.to-back\");if(!t||t.tagName===\"A\"&&(t.target&&t.target!==\"_self\"||t.hasAttribute(\"download\")||t.origin!==location.origin||t.pathname===location.pathname))return;var n=location.pathname===\"/\"?\"h\":document.querySelector(\".site-shell-back\")?\"s\":\"x\";sessionStorage.setItem(a,n+\".\"+Date.now())}catch{}},!0)})();\n";

export const themeBootstrapScript = `${themeBootstrap}${navArrivalScript}`;
