/* Runs before paint. Workspace is dark unless the owner picks light (key tl-ws-theme, this device only). */
(function(){var d=document.documentElement,s=null;try{s=localStorage.getItem('tl-ws-theme')}catch(e){}
d.dataset.theme=s==='light'?'light':'dark';
window.TL_WS_THEME={toggle:function(){var n=d.dataset.theme==='dark'?'light':'dark';d.dataset.theme=n;try{localStorage.setItem('tl-ws-theme',n)}catch(e){}return n}};})();
