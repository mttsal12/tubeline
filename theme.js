/* Sets light or dark before the page paints. The choice stays on this device. */
(function(){var d=document.documentElement,m=matchMedia('(prefers-color-scheme:dark)'),s=null;
try{s=localStorage.getItem('tl-theme')}catch(e){}
function set(){d.dataset.theme=(s==='dark'||s==='light')?s:(m.matches?'dark':'light')}
set();m.addEventListener('change',set);
window.TL_THEME={toggle:function(){s=d.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('tl-theme',s)}catch(e){}set();return s}};})();
