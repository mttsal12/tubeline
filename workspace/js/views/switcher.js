/* Tubeline workspace: the "You are in" chip's pieces and the switcher dialog (Wave 8, builder "shell").
 * docs/WAVE8-BRIEF.md B2 decides every word. Every fact comes from js/brands.js (placeOf, switcherRows, recentPlaces): this file
 * only draws them. Drawing never writes data; the switcher changes nothing at all (a link changes the address, and the router
 * remembers the place: app.js). Not a route view: shell.js opens it from the chip, `/` and Cmd/Ctrl+K.
 * Platforms are words or the short tags YT, TT, IG on a neutral grey chip: never a platform's logo. Brand logos are the brand's
 * initials on its colour (brand.logo) until real ones are designed.
 */
import { esc } from '../ui.js';
import { ACCOUNT_PLATFORMS, PLATFORM_SHORT, normHandle } from '../contracts.js';
import { switcherRows, recentPlaces, placeOf, brandBySlug, homeBrand, ACCOUNT_NAME, SWITCH_FILTERS, personalPromise } from '../brands.js';
import * as store from '../store.js';

/* ---------- small shared pieces (shell.js re-exports them for the views) ---------- */
const SHAPES = { square: 'bt-square', round: 'bt-round', cut: 'bt-cut' };
const hex = (c) => /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : '#4A4A52';
/** A brand's logo tile: its initials on its colour (decorative; the name is always written next to it). null brand = the
 *  neutral "All" tile. size: '' (28px), 'sm' (22px), 'lg' (44px). */
export function brandTile(brand, size = '') {
  const s = size ? ` bt-${size}` : '';
  /* the initials are drawn by CSS (data-i), so a tile adds no words to the text around it (the chip's words stay placeOf()'s) */
  if (!brand) return `<span class="bt bt-all${s}" data-i="All" aria-hidden="true"></span>`;
  const lg = brand.logo || {};
  return `<span class="bt ${SHAPES[lg.shape] || 'bt-square'}${s}" style="--bc:${esc(hex(lg.colour))}" data-i="${esc(lg.initials || brand.name?.[0] || 'B')}" aria-hidden="true"></span>`;
}
/** A platform's short tag (YT, TT, IG) on a neutral chip; `long` writes the platform's name instead. */
export const pfTag = (p, long = false) => `<span class="pf-tag" title="${esc(ACCOUNT_NAME[p] || p)}">${esc(long ? ACCOUNT_NAME[p] : PLATFORM_SHORT[p] || p)}</span>`;
/** An account's health in words, with the dot's colour: paused first, then its health state. */
export const HEALTH_WORDS = Object.freeze({ ok: ['OK', 'ok'], check: ['Check', 'warn'], warn: ['Warning', 'warn'], strike: ['Strike', 'bad'], paused: ['Paused', 'bad'] });
export function healthWords(a) { const k = a?.paused ? 'paused' : a?.health?.state || 'ok'; const [word, tone] = HEALTH_WORDS[k] || HEALTH_WORDS.ok; return { key: k, word, tone }; }
export const healthDot = (a) => { const h = healthWords(a); return `<span class="hdot hdot-${h.tone}" aria-hidden="true"></span><span class="hword hword-${h.tone}">${esc(h.word)}</span>`; };

/* ---------- the device's last brand (this browser only; not the workspace document) ---------- */
const LAST_KEY = 'tl-ws-last-brand';
export function lastBrandSlug() { try { return localStorage.getItem(LAST_KEY) || ''; } catch { return ''; } }
/** Called by the router (app.js) after a brand place opens, never from a render. */
export function rememberBrand(slug) { try { if (slug && localStorage.getItem(LAST_KEY) !== slug) localStorage.setItem(LAST_KEY, slug); } catch { /* storage off */ } }

/* ---------- the chip ---------- */
/* The keys that open the switcher, in this device's words: brands.js decides (RICHARD says the same) */
import { isMac, switchKeys } from '../brands.js';
export { isMac, switchKeys };
/* R71: the Wave 1-7 pages (Overview, Research, Studio, Publishing, Live, Plan, and Setup) still work for ONE channel, the brand
 * set up first (brands.homeBrand; shell.js scopeNote says so on them). So the chip names that brand there, never "All brands":
 * Overview's "Pocket Physics (demo)" and the chip above it say the same thing. Brands, Approve, Settings and Privacy are about
 * every brand. */
export const CHANNEL_ROUTES = Object.freeze(['overview', 'research', 'studio', 'publishing', 'live', 'plan', 'setup']);
/** Where the chip says you are on `hash`: placeOf() of the place itself, or of the home brand on a one-channel page. The one
 *  answer for the chip's words, its tile and its stripe. */
export function chipPlace(doc, hash = '') {
  const id = String(hash).replace(/^#\/?/, '').split(/[/?]/)[0] || 'overview';
  const home = CHANNEL_ROUTES.includes(id) ? homeBrand(doc) : null;
  return placeOf(doc, home ? `#/b/${home.slug}` : hash);
}
/** The chip's inside and its accessible name, for the place at `hash`. Its visible words are chipPlace(doc, hash).words exactly
 *  (the separators are part of the words); the short platform tag for narrow screens and the key hint are drawn by CSS. */
export function chipParts(doc, hash) {
  const pl = chipPlace(doc, hash), b = pl.brand;
  let words;
  if (!b) words = `<span class="tp-w tp-all">${esc(pl.words)}</span>`;
  else {
    const parts = pl.words.split(' > ');   // [brand, platform?, handle?] as placeOf joined them
    const name = parts[0], pf = parts.length > 2 ? parts[1] : '', handle = parts.length > 2 ? parts.slice(2).join(' > ') : '';
    words = `<span class="tp-w tp-brand">${esc(name)}</span>` + (pf ? `<span class="tp-sep"> &gt; </span><span class="tp-w tp-pf" data-short="${esc(PLATFORM_SHORT[pl.platform] || '')}"><span>${esc(pf)}</span></span><span class="tp-sep"> &gt; </span><span class="tp-w tp-handle">${esc(handle)}</span>` : '');
  }
  return { html: `${brandTile(b, 'sm')}<span class="tp-words">${words}</span>`, colour: b ? hex(b.logo?.colour) : '', label: `You are in: ${pl.words}. Switch account (${switchKeys()})`, words: pl.words };
}

/* ---------- what the switcher shows: ONE answer (switcherView) for its rows, its lit cells and the top pick ---------- */
/* R71: a search for a platform ("tt", "tiktok", "ig", "yt") narrows to that platform's accounts, not to every brand that has one.
 * Each word of the search must be found in the brand (name or niche), or in the cell (its handle, or its platform's name or short
 * tag). A cell is "lit" when every word is; the other cells of a shown row are dimmed and left out of the arrow keys. */
const PF_TERMS = Object.freeze({ youtube: ['youtube', 'yt', 'shorts'], tiktok: ['tiktok', 'tt'], instagram: ['instagram', 'ig', 'insta', 'reels'] });
const pfHit = (p, w) => w.length >= 2 && PF_TERMS[p].some(t => t.startsWith(w));
/** The switcher's rows after search and filter: switcherRows (brands.js: order, cells, needs, the filter) plus, per row, `lit`
 *  (platform -> true when that cell matches) and `narrowed` (some cells are not lit); and `pick`, the first place Enter or
 *  ArrowDown goes: {slug, col} (col 0 = the brand's name, 1-3 = YouTube, TikTok, Instagram). */
export function switcherView(doc, { query = '', filter = 'all', now = Date.now() } = {}) {
  const raw = String(query).trim().toLowerCase();
  const words = /[/:?]/.test(raw) ? [normHandle(raw)].filter(Boolean) : raw.split(/\s+/).filter(Boolean);   // a pasted profile link finds its handle
  const pfFilter = ACCOUNT_PLATFORMS.includes(filter) ? filter : '';
  const rows = [];
  for (const r of switcherRows(doc, { filter, now })) {
    const b = r.brand, inBrand = (w) => `${b.name} ${b.niche || ''}`.toLowerCase().includes(w);
    const inCell = (p, w) => { const c = r.cells[p]; return pfHit(p, w) || (!!c && !c.personal && String(c.account.handle || '').toLowerCase().includes(w)); };
    const lit = Object.fromEntries(ACCOUNT_PLATFORMS.map(p => [p, (!pfFilter || pfFilter === p) && words.every(w => inBrand(w) || inCell(p, w))]));
    if (!(words.every(inBrand) || ACCOUNT_PLATFORMS.some(p => lit[p]))) continue;
    rows.push({ ...r, lit, narrowed: ACCOUNT_PLATFORMS.some(p => !lit[p]) });
  }
  let pick = null;
  for (const r of rows) {
    if (!r.narrowed) { pick = { slug: r.brand.slug, col: 0 }; break; }
    const i = ACCOUNT_PLATFORMS.findIndex(p => r.lit[p] && r.cells[p] && !r.cells[p].personal);
    if (i >= 0) { pick = { slug: r.brand.slug, col: i + 1 }; break; }
  }
  if (!pick && rows.length) pick = { slug: rows[0].brand.slug, col: 0 };
  return { rows, pick };
}
/** The Recent row: recentPlaces (brands.js), but only brands and accounts (the places the switcher switches to) and never the
 *  same words twice, so two chips never look alike and open different pages. */
export function recentChips(doc) {
  const seen = new Set();
  return recentPlaces(doc).filter(p => /^#\/b\//.test(p.hash) && !seen.has(p.words) && seen.add(p.words));
}

/* ---------- the switcher ---------- */
let open = null;
const cellLabel = (b, p, c) => `${b.name}, ${ACCOUNT_NAME[p]} ${c.account.handle}, ${healthWords(c.account).word}, ${c.today}${c.over ? `. ${c.overWords}` : ''}`;
function rowsHtml(doc, rows, last, pick = null) {
  return rows.map(r => {
    const b = r.brand, mark = !!last && b.slug === last, pk = (col) => pick && pick.slug === b.slug && pick.col === col ? ' sw-pick' : '';
    return `<div class="sw-row${mark ? ' sw-last' : ''}${r.narrowed ? ' sw-narrow' : ''}" style="--bc:${esc(hex(b.logo?.colour))}" data-slug="${esc(b.slug)}">
      <div class="sw-bn">${brandTile(b, 'sm')}<a class="sw-bname${pk(0)}" href="${esc(r.href)}" data-sw="0">${esc(b.name)}</a>${r.needs > 0 ? `<span class="chip chip-warn sw-need"><i aria-hidden="true"></i>Needs you: ${r.needs}</span>` : ''}${mark ? '<span class="sw-lastw faint">Last here</span>' : ''}</div>
      ${ACCOUNT_PLATFORMS.map((p, i) => {
        /* a cell the search or filter did not ask for is dimmed and left out of the arrow keys (still a link for a mouse or a tap) */
        const c = r.cells[p], on = r.lit ? r.lit[p] : true, dim = on ? '' : ' sw-dim';
        if (!c) return `<div class="sw-cell sw-none${dim}" data-col="${i + 1}">${pfTag(p)}<span class="sw-h">Not added</span></div>`;
        /* an account on his personal list is never listed as a brand account (brands.switcherRows): no handle, no link */
        if (c.personal) return `<div class="sw-cell sw-none${dim}" data-col="${i + 1}">${pfTag(p)}<span class="sw-h">On your personal list</span><span class="sw-st"><span class="sw-today">Paused, nothing posted now</span></span></div>`;
        return `<a class="sw-cell${dim}${pk(i + 1)}" href="${esc(c.href)}"${on ? ` data-sw="${i + 1}"` : ' tabindex="-1"'} data-col="${i + 1}" aria-label="${esc(cellLabel(b, p, c))}">${pfTag(p)}<span class="sw-h">${esc(c.account.handle)}</span><span class="sw-st">${healthDot(c.account)}<span class="sw-today">${esc(c.today)}</span></span>${c.over ? `<span class="sw-over xs br-amber" title="${esc(c.overWords)}">${esc(c.over)}</span>` : ''}</a>`;
      }).join('')}
    </div>`;
  }).join('');
}

/** Open the switcher (or focus its search when it is open already). */
export function openSwitcher() {
  if (open) { open.querySelector('#sw-q')?.focus(); return open; }
  const back = document.activeElement;
  const st = { query: '', filter: 'all' }, last = lastBrandSlug();
  const d = document.createElement('dialog'); d.className = 'dlg sw-dlg'; d.setAttribute('aria-labelledby', 'sw-h');
  const doc0 = store.get(), rec = recentChips(doc0);
  d.innerHTML = `<div class="sw-in">
    <div class="sw-head"><h2 id="sw-h">Switch to a brand or account</h2><button type="button" class="btn btn-ghost btn-sm" data-close>Close</button></div>
    <div class="field sw-q"><label for="sw-q">Search brands, handles or platforms</label><input id="sw-q" class="input" type="search" autocomplete="off" spellcheck="false" enterkeyhint="go"></div>
    <div class="sw-filters" role="group" aria-label="Show">${SWITCH_FILTERS.map(([k, l]) => `<button type="button" class="sw-f" data-f="${k}" aria-pressed="${k === st.filter}">${esc(l)}</button>`).join('')}</div>
    ${rec.length ? `<div class="sw-recent"><span class="small faint" id="sw-rec">Recent</span><nav class="sw-rchips" aria-labelledby="sw-rec">${rec.map(p => `<a class="sw-rchip" href="${esc(p.hash)}" style="--bc:${esc(hex(p.brand.logo?.colour))}">${brandTile(p.brand, 'xs')}<span>${esc(p.words)}</span></a>`).join('')}</nav></div>` : ''}
    <div class="sw-grid">
      <div class="sw-hd" aria-hidden="true"><span>Brand</span>${ACCOUNT_PLATFORMS.map(p => `<span>${esc(ACCOUNT_NAME[p])}</span>`).join('')}</div>
      <div class="sw-rows"></div>
    </div>
    <p class="sw-empty sr-only" role="status" aria-live="polite"></p>
    <div class="sw-foot"><a class="sw-all" href="#/brands">All brands</a><span class="small faint sw-keys">Arrow keys move between brands and accounts; Enter opens.</span><span class="small faint" data-promise>${esc(personalPromise(doc0, 'switcher'))}</span></div>
  </div>`;
  const q = d.querySelector('#sw-q'), list = d.querySelector('.sw-rows'), status = d.querySelector('.sw-empty');
  let view = { rows: [], pick: null };
  /* ONE status line: "N brands" for a screen reader while there are rows, the visible "Nothing matches" when there are none */
  const draw = () => {
    const doc = store.get(), searching = !!st.query.trim(); view = switcherView(doc, { query: st.query, filter: st.filter });
    const rows = view.rows;
    list.innerHTML = rowsHtml(doc, rows, searching || st.filter !== 'all' ? '' : last, searching ? view.pick : null);
    d.querySelector('.sw-grid').hidden = !rows.length;
    status.classList.toggle('sr-only', !!rows.length);
    status.textContent = rows.length ? `${rows.length} ${rows.length === 1 ? 'brand' : 'brands'}` : searching ? `Nothing matches “${st.query.trim()}”.` : 'Nothing matches this filter.';
  };
  const pickEl = () => view.pick && list.querySelector(`.sw-row[data-slug="${CSS.escape(view.pick.slug)}"] [data-sw="${view.pick.col}"]`);
  draw();
  q.addEventListener('input', () => { st.query = q.value; draw(); });
  d.querySelector('.sw-filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    st.filter = b.dataset.f; for (const x of d.querySelectorAll('[data-f]')) x.setAttribute('aria-pressed', String(x === b)); draw();
  });
  /* the keyboard: arrows move between brand names and cells (empty cells are skipped), Enter opens (a link's own), Escape closes */
  const matrix = () => [...list.querySelectorAll('.sw-row')].map(r => [0, 1, 2, 3].map(i => r.querySelector(`[data-sw="${i}"]`)));
  const nearest = (row, col) => { for (let k = 0; k < 4; k++) for (const c of [col - k, col + k]) if (row[c]) return row[c]; return null; };
  d.addEventListener('keydown', (e) => {
    /* Escape closes at once (Close is the first action), even from the search field, where it would only empty the field */
    if (e.key === 'Escape') { e.preventDefault(); d.close(); return; }
    /* Enter in the search field opens the top pick (outlined), as if it were pressed */
    if (e.key === 'Enter' && e.target === q && !e.isComposing) { const el = st.query.trim() && pickEl(); if (el) { e.preventDefault(); el.click(); } return; }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key; if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(k)) return;
    const m = matrix(); if (!m.length) return;
    if (e.target === q) {
      if (k !== 'ArrowDown') return;
      e.preventDefault();
      /* a search or a platform filter: its top pick (a TikTok account for "tt"); otherwise the last brand, or the first */
      if (st.query.trim() || st.filter !== 'all') { (pickEl() || nearest(m[0], 0))?.focus(); return; }
      const li = last ? m.findIndex((_, i) => list.children[i]?.classList.contains('sw-last')) : -1;
      nearest(m[li >= 0 ? li : 0], 0)?.focus(); return;
    }
    let ri = -1, ci = -1; m.forEach((row, i) => { const j = row.indexOf(e.target); if (j >= 0) { ri = i; ci = j; } });
    if (ri < 0) return;
    e.preventDefault();
    if (k === 'ArrowLeft' || k === 'ArrowRight') { const step = k === 'ArrowRight' ? 1 : -1; for (let j = ci + step; j >= 0 && j < 4; j += step) if (m[ri][j]) { m[ri][j].focus(); return; } return; }
    const ni = ri + (k === 'ArrowDown' ? 1 : -1);
    if (ni < 0) { q.focus(); return; }
    if (ni < m.length) nearest(m[ni], ci)?.focus();
  });
  let leaving = false;
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-close]')) { d.close(); return; }
    const a = e.target.closest('a[href^="#/"]'); if (a) { leaving = true; d.close(); }   // the link itself changes the address
  });
  d.addEventListener('close', () => {
    d.remove(); open = null;
    /* after a switch the router puts focus on the new page. After Close or Escape it goes back to the control that opened it: the
     * chip, or the field or button he was in when he pressed Cmd+K. Opened with `/` or Cmd+K from the page itself (the body, the
     * main area or a page title), the chip is what opens the switcher, so focus goes there (R71). */
    if (leaving) return;
    const ctl = back && back.isConnected && back !== document.body && back.matches?.('a[href], button, input, select, textarea, summary, [tabindex="0"]') ? back : document.querySelector('.tb-place');
    ctl?.focus?.({ preventScroll: true });
  });
  document.body.append(d); open = d; d.showModal(); q.focus();
  return d;
}
export const switcherOpen = () => !!open;

/* ---------- self check (pure parts: words, tiles, rows) ---------- */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const C = await import('../contracts.js'), F = await import('../fixtures.js');
    const d = C.migrate(F.demoWorkspace());
    const ug = brandBySlug(d, 'untold-games');
    const strip = (h) => { const t = document.createElement('div'); t.innerHTML = h; return t.textContent; };
    for (const h of ['#/brands', '#/studio', '#/settings', '#/b/untold-games', '#/b/untold-games/tiktok', '#/b/pocket-physics/instagram', '#/b/nope']) {
      const c = chipParts(d, h); ok(strip(c.html) === chipPlace(d, h).words && c.label.startsWith(`You are in: ${chipPlace(d, h).words}. Switch account (`), `chip words equal chipPlace for ${h}`);
    }
    const home = homeBrand(d);
    ok(!!home && ['', '#/overview', '#/research', '#/studio', '#/publishing', '#/live', '#/plan'].every(h => chipPlace(d, h).brand === home && chipPlace(d, h).words === placeOf(d, `#/b/${home.slug}`).words), 'R71: the one-channel pages name the home brand, not "All brands"');
    ok(['#/brands', '#/approve', '#/settings', '#/privacy'].every(h => !chipPlace(d, h).brand && chipPlace(d, h).words.startsWith('All brands')), 'R71: Brands, Approve, Settings and Privacy say All brands');
    ok(chipParts(d, '#/b/untold-games/tiktok').colour === ug.logo.colour && chipParts(d, '#/brands').colour === '', 'chip stripe: the brand colour on brand places, none on All brands');
    const tt = switcherView(d, { query: 'tt' });
    ok(tt.rows.length === d.brands.length && tt.rows.every(r => r.lit.tiktok && !r.lit.youtube && !r.lit.instagram) && tt.pick?.col === 2, 'R71: "tt" lights only TikTok accounts; Enter and ArrowDown go to the first');
    ok(['tiktok', 'TikTok', 'tik'].every(x => switcherView(d, { query: x }).rows.every(r => r.lit.tiktok && !r.lit.youtube)) && switcherView(d, { query: 'ig' }).rows.every(r => r.lit.instagram && !r.lit.tiktok), 'R71: platform names and short tags narrow to that platform');
    const ugtt = switcherView(d, { query: 'untold tt' });
    ok(ugtt.rows.length === 1 && ugtt.rows[0].brand.slug === 'untold-games' && ugtt.pick?.slug === 'untold-games' && ugtt.pick.col === 2, 'R71: "untold tt" finds Untold Games > TikTok');
    const hm = switcherView(d, { query: 'home' });
    ok(hm.rows.length >= 1 && hm.rows.every(r => !r.narrowed) && hm.pick?.col === 0, 'R71: a brand name keeps the whole row and picks the brand');
    ok(!switcherView(d, { query: 'zzzz' }).rows.length && switcherView(d, { filter: 'tiktok' }).rows.every(r => r.lit.tiktok && !r.lit.youtube), 'R71: nothing found is empty; the TikTok filter lights TikTok only');
    const dr = { ...d, ui: { recentPlaces: ['#/b/untold-games', `#/approve/${(d.finished || []).find(f => f.brandId === ug.id)?.id || 'x'}`, '#/b/untold-games', '#/b/home-fit'] } };
    const rc = recentChips(dr);
    ok(rc.length === new Set(rc.map(p => p.words)).size && rc.every(p => p.hash.startsWith('#/b/')), 'R71: Recent never shows the same words twice, and only brands and accounts');
    ok(brandTile(null).includes('data-i="All"') && brandTile(ug).includes('data-i="UG"') && !/youtube|tiktok|instagram/i.test(brandTile(ug)), 'tiles: initials on the brand colour, a neutral All tile');
    const html = rowsHtml(d, switcherView(d, {}).rows, '');
    ok(!(d.personalAccounts || []).some(p => html.includes(p.handle)), 'switcher: personal accounts never appear');
    ok((html.match(/Not added/g) || []).length === 1 && html.indexOf('Untold Games') < html.indexOf('Pocket Physics'), 'switcher: one empty cell (Pocket Physics Instagram), growth order');
    ok(healthWords({ paused: { why: 'x' }, health: { state: 'ok' } }).word === 'Paused' && healthWords({ health: { state: 'check' } }).word === 'Check', 'health words: paused first');
  } catch (e) { fail.push('switcher self check stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
