/* Tubeline workspace: boot + router. The lead owns this file.
 *
 * View module contract (js/views/<id>.js):
 *   export default {
 *     title: 'Overview',
 *     render(el, ctx)  -> paint into el. ctx = { doc, params, query, store, go, toast, richard }
 *     update?(el, ctx, why) -> optional: repaint in place when the store changes (keep focus/scroll). If absent, render() runs again.
 *     destroy?()       -> optional cleanup (timers, observers)
 *   }
 * Routes are hashes: #/overview, #/studio/vid_d4, #/research?ch=ch_1 ... unknown routes fall back to overview.
 * Shell module (js/shell.js, builder A) exports paintShell(doc, route) and is called on every route/store change.
 * Gate module (js/auth.js, builder B) exports gate() -> Promise<{ mode, liveAdapter }> and shows sign-in / demo entry.
 * RICHARD module (js/richard.js, builder B) exports mountRichard(el, ctx) and returns { open(topic), close(), propose(change) }.
 */
import * as store from './store.js';

export const ROUTES = {
  overview:   { label: 'Overview',   nav: true },
  research:   { label: 'Research',   nav: true },
  studio:     { label: 'Studio',     nav: true },
  publishing: { label: 'Publishing', nav: true },
  live:       { label: 'Live',       nav: true },
  plan:       { label: 'Channel plan' },
  setup:      { label: 'Setup' },
  settings:   { label: 'Settings' },
  privacy:    { label: 'Privacy' }
};

const $ = (s) => document.querySelector(s);
let current = null, currentId = '', richard = null, shell = null, viewEl = null;
/* every route gets a fresh container so listeners a view adds to `el` can never pile up across visits */
function freshView() { const main = $('#main'); main.innerHTML = ''; viewEl = document.createElement('div'); viewEl.className = 'view'; main.append(viewEl); return viewEl; }

export function parseRoute(h = location.hash) {
  const [path, qs] = h.replace(/^#\/?/, '').split('?');
  const [id, ...params] = (path || '').split('/').filter(Boolean);
  return { id: ROUTES[id] ? id : 'overview', params, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}
export const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };

export function toast(msg, { kind = 'info', action } = {}) {
  const box = $('#toasts'), t = document.createElement('div');
  t.className = 'toast toast-' + kind; t.textContent = msg;
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label; b.onclick = () => { action.run(); t.remove(); }; t.append(b); }
  box.append(t); setTimeout(() => t.remove(), action ? 8000 : 4000);
}

function ctxFor(r) { return { doc: store.get(), params: r.params, query: r.query, store, go, toast, richard }; }

async function route() {
  const r = parseRoute(), main = $('#main');
  const scrollKey = 'scroll:' + location.hash;
  if (current && currentId) { sessionStorage.setItem('scroll:' + currentId, String(scrollY)); current.destroy?.(); }
  let mod;
  try { mod = (await import('./views/' + r.id + '.js')).default; }
  catch (e) { console.error(e); main.innerHTML = '<section class="page"><h1>Not built yet</h1><p class="muted">This part of the workspace arrives in a later wave.</p></section>'; return; }
  current = mod; currentId = location.hash;
  document.title = (mod.title || ROUTES[r.id].label) + ' · Tubeline Workspace';
  mod.render(freshView(), ctxFor(r));
  shell?.paintShell(store.get(), r);
  const y = Number(sessionStorage.getItem(scrollKey) || 0); requestAnimationFrame(() => scrollTo(0, y));
  if (document.activeElement === document.body || !document.activeElement) main.focus({ preventScroll: true });
}

store.subscribe((doc, why) => {
  if (!current || why === 'status') { shell?.paintShell(doc, parseRoute(), why); return; }
  const r = parseRoute();
  if (current.update) current.update(viewEl, ctxFor(r), why); else if (why !== 'ui' && why !== 'audit') { const y = scrollY; current.render(freshView(), ctxFor(r)); scrollTo(0, y); }
  shell?.paintShell(doc, r, why);
});

async function boot() {
  let gateMod = null;
  try { gateMod = await import('./auth.js'); } catch { /* not built yet: straight into demo */ }
  const { mode, liveAdapter } = gateMod ? await gateMod.gate() : { mode: 'demo', liveAdapter: null };
  await store.load({ mode, liveAdapter });
  try { shell = await import('./shell.js'); } catch { shell = null; }
  $('#gate').innerHTML = ''; $('#shell').hidden = false;
  try { const rm = await import('./richard.js'); richard = rm.mountRichard($('#richard'), { store, go, toast }); } catch { richard = null; }
  addEventListener('hashchange', route);
  if (!location.hash) { location.replace(store.get().setup.done ? '#/overview' : '#/setup'); return; }  // the hashchange routes it, once
  route();
}
boot();
