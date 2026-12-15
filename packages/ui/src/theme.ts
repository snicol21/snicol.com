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

// Hand-minified arrival stamp. Inline in the head once. No client bundle.
// popstate drops a stamp that a same-document hop left behind (next/link).
// A cross-document Back does not fire popstate, so Home still reads the stamp.
export const navArrivalScript = "(function(){var d=document,e=d.documentElement,S=sessionStorage,k=\"snicol-nav\",s=600;function a(){try{var v=S.getItem(k);if(!v)return;S.removeItem(k);if(matchMedia(\"(prefers-reduced-motion: reduce)\").matches||Date.now()-v.slice(2)>5e3)return;var h=location.pathname==\"/\",n=v[0]==\"h\"?h?\"\":\"from-home\":v[0]==\"s\"&&h?\"to-home\":\"\";if(!n)return;e.setAttribute(\"data-nav-dir\",n);requestAnimationFrame(function(){requestAnimationFrame(function(){e.setAttribute(\"data-nav-go\",\"\")})});setTimeout(function(){e.removeAttribute(\"data-nav-dir\");e.removeAttribute(\"data-nav-go\")},s+400)}catch(x){}}d.prerendering?d.addEventListener(\"prerenderingchange\",a,{once:!0}):a();addEventListener(\"pageshow\",function(v){v.persisted&&a()});addEventListener(\"popstate\",function(){try{S.removeItem(k)}catch(x){}});addEventListener(\"click\",function(v){try{if(v.button|v.metaKey|v.ctrlKey|v.shiftKey|v.altKey)return;var t=v.target.closest&&v.target.closest(\"a[href],.site-shell-back,.to-back\");if(!t||t.tagName==\"A\"&&(t.target&&t.target!=\"_self\"||t.hasAttribute(\"download\")||t.origin!=location.origin||t.pathname==location.pathname))return;S.setItem(k,(location.pathname==\"/\"?\"h\":d.querySelector(\".site-shell-back\")?\"s\":\"x\")+\".\"+Date.now())}catch(x){}},!0)})();";

export const themeBootstrapScript = `${themeBootstrap}${navArrivalScript}`;
