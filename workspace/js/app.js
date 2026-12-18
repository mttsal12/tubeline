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
import { placeOf, withRecent } from './brands.js';

export const ROUTES = {
  /* Wave 8 (docs/WAVE8-BRIEF.md B1): #/brands (All brands), #/b/<slug> (a brand), #/b/<slug>/<platform> (one account: youtube,
   * tiktok or instagram), #/approve (videos waiting) and #/approve/<finishedId> (one video). The landing page after setup stays
   * #/overview. */
  brands:     { label: 'Brands',     nav: true },
  /* Wave 9 (docs/WAVE9-BRIEF.md B1): #/today (the day), #/calendar?day=0..3 (today and the next 3 days) and #/handoff/<postId> (the
   * phone hand-off card; no nav item of its own: it sits under Today). R80: the workspace opens on #/today (the owner's answer). */
  today:      { label: 'Today',      nav: true },
  calendar:   { label: 'Calendar',   nav: true },
  handoff:    { label: 'Post steps' },
  approve:    { label: 'Approve',    nav: true },
  b:          { label: 'Brands' },
  overview:   { label: 'Overview',   nav: true },
  research:   { label: 'Research',   nav: true },
  studio:     { label: 'Studio',     nav: true },
  publishing: { label: 'Publishing', nav: true },
  live:       { label: 'Live',       nav: true },
  /* Wave 6: Plan, the Shorts plan (Your 10 weeks) and the Money route, at #/plan (?tab=weeks | money). nav: the side bar's main
   * group only; on phones and tablets it is the first item in More (the tab bar keeps its 5 pages and More). It replaces R17's
   * redirect of #/plan to Overview: the old guide's long-video weeks are gone, and their saved ticks stay unused in doc.plan. */
  plan:       { label: 'Plan',       nav: true },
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
  msg = typeof shell?.plainZones === 'function' ? shell.plainZones(msg) : String(msg ?? '');   // R34: "US Central (Chicago)", never "America/Chicago"
  /* R34: never a pile over the page: the same words again replace the earlier toast, and at most two show at once (the oldest
   * one without a button goes first) */
  for (const o of [...box.children]) if (o.dataset.msg === msg) o.remove();
  while (box.children.length >= 2) ([...box.children].find(o => !o.querySelector('button')) || box.firstElementChild).remove();
  t.className = 'toast toast-' + kind; t.textContent = msg; t.dataset.msg = msg;
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label; b.onclick = () => { action.run(); t.remove(); }; t.append(b); }
  /* R76: its life is wall-clock time, not only a timer: in a background tab timers run late (a minute or more), and an old message
   * ("Paused …" after he started the account again) must never show up late. sweepStale() drops it on every repaint and when the
   * tab is shown again. */
  const life = action ? 8000 : 4000; t.dataset.until = String(Date.now() + life);
  box.append(t); setTimeout(() => t.remove(), life);
}
/** R76: drop what is out of date before anything is drawn: a toast past its time, and a dialog that has closed (a closed dialog must
 *  not stay in the page holding words, such as a handle that has since gone on his personal list). */
export function sweepStale() {
  const box = $('#toasts'), now = Date.now();
  if (box) for (const o of [...box.children]) if (+o.dataset.until && now >= +o.dataset.until) o.remove();
  for (const d of document.querySelectorAll('body > dialog:not([open])')) d.remove();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) sweepStale(); });
addEventListener('pageshow', sweepStale);
setInterval(sweepStale, 1000);

function ctxFor(r, navTop = false) { return { doc: store.get(), params: r.params, query: r.query, store, go, toast, richard, navTop }; }

/* R46: a press on a main navigation item (the side bar, the phone tab bar, the More sheet's pages, the Tubeline mark, the top
 * bar's "Numbers refreshed" link) opens the TOP of that page. Its remembered scroll (sessionStorage 'scroll:' + hash, which can
 * be from another screen width) is dropped, and the view is told (ctx.navTop) so it does not move to a remembered place either.
 * Back, Forward and a page's own links ("Back to the comparison") keep restoring the place he left. */
const MAIN_NAV = '#nav a[href^="#/"], #tabbar a[href^="#/"], dialog .sheet-list a[href^="#/"], a.brand[href^="#/"], a.tb-ref[href^="#/"], dialog.sw-dlg a[href^="#/"]';   // Wave 8: the switcher's links too
let navTop = '';
document.addEventListener('click', (e) => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.(MAIN_NAV), h = a?.getAttribute('href'); if (!h || h === location.hash) return;
  navTop = h; try { sessionStorage.removeItem('scroll:' + h); } catch { /* storage off: nothing remembered anyway */ }
}, true);

async function route() {
  const r = parseRoute(), main = $('#main');
  const top = !!navTop && navTop === location.hash; navTop = '';
  const scrollKey = 'scroll:' + location.hash;
  if (current && currentId) { sessionStorage.setItem('scroll:' + currentId, String(scrollY)); current.destroy?.(); }
  let mod;
  try { mod = (await import('./views/' + r.id + '.js')).default; }
  catch (e) { console.error(e); main.innerHTML = '<section class="page"><h1>This page did not load</h1><p class="muted">Reload the page to try again. Your work is saved in this browser.</p></section>'; return; }
  current = mod; currentId = location.hash;
  document.title = (mod.title || ROUTES[r.id].label) + ' · Tubeline Workspace';
  sweepStale();
  mod.render(freshView(), ctxFor(r, top));
  /* R46: a view may have put a remembered place into the address (Research's Research link): the top of it, too */
  if (top) try { sessionStorage.removeItem('scroll:' + location.hash); sessionStorage.removeItem(scrollKey); } catch { /* storage off */ }
  shell?.paintShell(store.get(), r);
  remember();   // after the page is open: a store change before it would shut the page being drawn (shell.js R27)
  /* R29: shell.js already put the page at y in this same task. In a tab that is not being drawn this frame comes much later, so
   * it skips when the page was scrolled since (an Edit opened, a deep link shown): only a restore the page could not reach yet
   * (it was still shorter than y) is done again here. */
  const y = top ? 0 : Number(sessionStorage.getItem(scrollKey) || 0), y0 = scrollY; requestAnimationFrame(() => { if (Math.abs(scrollY - y0) <= 1) scrollTo(0, y); });
  if (document.activeElement === document.body || !document.activeElement) main.focus({ preventScroll: true });
  watchFocus();
}

/* Wave 8: a brand place that opened (a brand, an account, a video on Approve) goes to the top of the Recent row (the workspace's
 * own list, doc.ui.recentPlaces, through store.ACTIONS.setUi, only when withRecent says it changed), and its brand is this
 * device's last brand (localStorage, views/switcher.js). Here in the router, never in a render. */
function remember() {
  try {
    /* R71: only brands and accounts (the places the switcher switches to): an Approve page's place reads like its brand's, so the
     * Recent row showed "Untold Games (example)" twice, one chip opening Approve */
    const doc = store.get(), h = location.hash, next = /^#\/b\//.test(h) ? withRecent(doc, h) : null;
    if (next) store.ACTIONS.setUi({ recentPlaces: next });
    const b = placeOf(doc, h).brand;
    if (b) import('./views/switcher.js').then(m => m.rememberBrand(b.slug)).catch(() => {});
  } catch (e) { console.warn('the place could not be remembered', e); }
}

/* R17: after a page opens (a reload included), keyboard focus must be where the owner can see it. The router puts the page
 * back at its remembered scroll position, and a view may then focus something of its own without scrolling (Studio focuses
 * the selected take's tab). When that element is out of view, the next Tab would land out of view too: focus moves to the
 * first control in view instead (or the page itself), and the scroll position stays. Watched for a moment after each route. */
let stopWatch = null;
function keepFocusInView() {
  const main = $('#main'), a = document.activeElement;
  if (!main || !a || a === main || !main.contains(a)) return;
  const tb = $('#tabbar'), top = $('#topbar')?.getBoundingClientRect().bottom || 0;
  const bottom = innerHeight - (tb && getComputedStyle(tb).display !== 'none' ? tb.getBoundingClientRect().height : 0);
  const r = a.getBoundingClientRect(); if (!r.width && !r.height) return;
  if (r.bottom > top + 4 && r.top < bottom - 4) return;
  const pick = [...main.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]')]
    .find(n => { const b = n.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.top >= top && b.bottom <= bottom && getComputedStyle(n).visibility !== 'hidden'; });
  (pick || main).focus({ preventScroll: true });
}
function watchFocus() {
  stopWatch?.();
  /* timers, not animation frames: checked just after the router's scroll restore and the view's own focus */
  const until = Date.now() + 1500, later = () => setTimeout(keepFocusInView, 80);
  const on = () => { if (Date.now() > until) stop(); else later(); };
  const t1 = setTimeout(later, 400), t2 = setTimeout(() => stop(), 1600);
  function stop() { document.removeEventListener('focusin', on); clearTimeout(t1); clearTimeout(t2); stopWatch = null; }
  document.addEventListener('focusin', on); stopWatch = stop;
}

store.subscribe((doc, why) => {
  sweepStale();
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
  /* Wave 3: the production engine moves takes on while this page is open (demo: the seed project). Nothing runs while it is closed. */
  try { const pe = await import('./production-demo.js'); pe.startEngine?.(store); } catch (e) { console.warn('production engine not loaded', e); }
  /* Wave 4: the publishing engine (demo: a simulated provider) moves sent jobs on and keeps review items current while this page is open. */
  try { const pd = await import('./publish-demo.js'); pd.startPublishEngine?.(store); } catch (e) { console.warn('publishing engine not loaded', e); }
  /* Wave 5: the Live engine (live-demo.js) refreshes the numbers when Live opens and every 5 minutes while this page is open and
   * visible (demo: it re-reads the demo data; nothing is fetched from YouTube or TikTok). It owns its timers and stops for a
   * hidden page. Nothing runs while the page is closed. */
  try { const ld = await import('./live-demo.js'); ld.startLiveEngine?.(store); } catch (e) { console.warn('live engine not loaded', e); }
  /* R83 (owner, 13 Dec 2026): in his own workspace (Live only), a posted video's copy in his iCloud Drive folder is deleted by itself once
   * it is posted on every account he did not skip, while this page is open in Chrome with the folder allowed (js/icloud.js). The demo has
   * no files: startAutoDelete returns at once there. */
  if (store.get()?.mode === 'live') { try { const ic = await import('./icloud.js'); ic.startAutoDelete?.(store); } catch (e) { console.warn('iCloud folder helper not loaded', e); } }
  addEventListener('hashchange', route);
  /* R80/R82 (owner, 13 Dec 2026; acceptance check D1): the workspace always opens on Today. Setup stays reachable from its own warning
   * chip and link. */
  if (!location.hash) { location.replace('#/today'); return; }  // the hashchange routes it, once
  route();
}
boot();
