/* Runs before paint. The look follows the device (light or dark) until the owner picks one with the look button; his pick is
 * kept in tl-ws-theme, this device only (CLAUDE.md "Light/dark": follows the system until the visitor picks). While nothing is
 * picked, a change of the device's own setting is followed at once, and 'tl-ws-theme' is fired so the look button repaints. */
(function(){var d=document.documentElement,q=null;try{q=window.matchMedia('(prefers-color-scheme: dark)')}catch(e){}
function picked(){var s=null;try{s=localStorage.getItem('tl-ws-theme')}catch(e){}return s==='light'||s==='dark'?s:''}
function system(){return q&&!q.matches?'light':'dark'}
function apply(){d.dataset.theme=picked()||system()}
apply();
if(q){var f=function(){if(picked())return;apply();try{window.dispatchEvent(new Event('tl-ws-theme'))}catch(e){}};if(q.addEventListener)q.addEventListener('change',f);else if(q.addListener)q.addListener(f)}
window.TL_WS_THEME={toggle:function(){var n=d.dataset.theme==='dark'?'light':'dark';d.dataset.theme=n;try{localStorage.setItem('tl-ws-theme',n)}catch(e){}return n},picked:picked};})();
