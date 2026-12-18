/* Tubeline workspace: the shell (builder A).
 * paintShell(doc, route, why) is called on every route change and store change. It builds the frame once and then
 * patches only the parts whose markup changed, so calling it often is cheap and never steals focus.
 * Also exports small shared pieces the views use: icons, derived facts (week, attention, next upload, refresh).
 */
import * as store from './store.js';
import { esc, chip, thumb, tz, when, useRel, num } from './ui.js';
import { CONN, STAGES, PLATFORMS, PLATFORM_NAMES, PUB_OPEN, PUB_MOVING, CHANNEL_PLACES, TIKTOK_NOT_SCHEDULED } from './contracts.js';
import { requestState, requestParts, takeSeconds, suggestFirst, ownLines, seedFor, metaLine, lengthRange, openLooks, ready as seedsReady } from './production-demo.js';
import { thumbnailSvg } from './player.js';
import { ZONE_NAMES, formatLabel, finishedBefore, partAnswer, setupStatus } from './richard.js';
import * as PUB from './publish-demo.js';
import { DEMO_CHANNEL } from './fixtures.js';
/* Wave 5: the Live engine is the one judge of how fresh the numbers are (live-demo.js freshness). A namespace import, so a name
 * the engine does not export yet reads as undefined instead of stopping the page. */
import * as LD from './live-demo.js';
import { setPaceJudge } from './money.js';
/* Wave 8: brands and accounts. brands.js decides every fact; views/switcher.js draws the chip's inside and the switcher. */
import { homeBrand, approvalCounts, needsYou as brandNeedsYou, tzWords as brandTzWords } from './brands.js';
import { phoneTz } from './schedule.js';   // R75: his phone's clock (Settings > Accounts), for the time an account was paused
import { chipParts, openSwitcher, switcherOpen } from './views/switcher.js';
export { brandTile, pfTag, healthWords, healthDot, HEALTH_WORDS, lastBrandSlug } from './views/switcher.js';

/* The skip link (index.html, href="#main") must move focus to the page without changing the route: the router reads the
 * hash, so following "#main" would drop the owner out of setup or Studio onto Overview. A "#main" left over in the address
 * (pressed before the workspace opened) is cleared before the first route, so the usual start page opens. */
if (location.hash === '#main') history.replaceState(null, '', location.pathname + location.search);
/* Wave 6: #/plan opens Plan again (the Shorts plan and the Money route), so R17's redirect of #/plan to Overview is gone: an old
 * bookmark now opens the new plan, which is the right place. */
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a.skip'); if (!a) return;
  e.preventDefault();
  const shellOn = !document.getElementById('shell')?.hidden;
  const t = shellOn ? document.getElementById('main') : (document.querySelector('#gate h1') || document.getElementById('gate'));
  if (!t) return;
  if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
  t.focus({ preventScroll: true }); t.scrollIntoView?.({ block: 'start' });
}, true);

/* ---------- between two pages (R27) ----------
 * The router (app.js) loads a page's code before it draws the page: a moment on a first visit. Until R26 the page before stayed
 * in #main, live, all that time, so reading the page right after a move still found Studio or Overview there, and a fast click
 * or a screen reader could land on it. Now, the moment the owner follows a link to another page (or the address changes; this
 * listener runs before the router's own):
 * - #main says it is busy (aria-busy), and the old page is shut and hidden at once: no clicks, no focus (inert), not read out
 *   (aria-hidden), not shown (visibility, so the page keeps its height and the router still saves the right scroll place);
 * - "Opening Research…" shows under the top bar: at once on a first visit (the page's code still has to load), after 50 ms for
 *   a page visited before (drawn within a few milliseconds, so the note never blinks). A timer, not an animation frame: a tab
 *   that is not being drawn runs no animation frames;
 * - the router's paint of the new page (paintShell with no `why`) opens #main again. A page drawn for an address that is no
 *   longer the current one (a slow first visit finishing after a quicker page opened) stays shut, and the current address is
 *   drawn again. A page that failed to load (the router's "This page did not load") is never left busy. */
const PAGE_WORDS = { brands: 'Brands', today: 'Today', calendar: 'Calendar', handoff: 'the post steps', approve: 'Approve', b: 'Brands', overview: 'Overview', research: 'Research', studio: 'Studio', publishing: 'Publishing', live: 'Live', plan: 'Plan', setup: 'Setup', settings: 'Settings', privacy: 'Privacy' };
function hashRoute(h = location.hash) {   // the router's own reading of an address (app.js parseRoute)
  const [path, qs] = String(h || '').replace(/^#\/?/, '').split('?');
  const [id, ...params] = (path || '').split('/').filter(Boolean);
  return { id: PAGE_WORDS[id] ? id : 'overview', params, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}
const routeKey = (r) => [r?.id || 'overview', ...(r?.params || [])].join('/') + '?' + Object.entries(r?.query || {}).map(([k, v]) => k + '=' + v).sort().join('&');
const between = { busy: false, navKey: null, inflight: 0, timer: 0, watch: 0, drawn: new Set(), page: '', same: false };
const mainEl = () => document.getElementById('main');
const shellOff = () => !!document.getElementById('shell')?.hidden;
/** Shut and hide whatever #main holds now (the page being left, or one drawn for an address no longer current).
 *  R29: a move within the same page (Research's channel drawer, a Settings or Publishing address with a part after it) draws
 *  that same page again a few milliseconds later. Hiding it in between made the whole page blink blank, so the page stays in
 *  sight (data-same): still shut (no clicks, no focus) and not read out, until the page is drawn again. */
function shutOld(same = between.same) {
  const main = mainEl(); if (!main) return;
  for (const c of main.children) { c.inert = true; c.setAttribute('aria-hidden', 'true'); c.setAttribute('data-leaving', ''); c.toggleAttribute('data-same', !!same); }
}
const opening = (id) => { const main = mainEl(); if (main && between.busy) main.dataset.opening = `Opening ${PAGE_WORDS[id] || 'the page'}…`; };
/** #main is busy until the page for `h` is drawn. */
function markBusy(h = location.hash) {
  const main = mainEl(); if (!main) return;
  const id = hashRoute(h).id;
  between.busy = true; main.setAttribute('aria-busy', 'true');
  between.same = !!between.page && id === between.page && between.drawn.has(id); shutOld();
  clearTimeout(between.timer);
  if (!between.drawn.has(id)) opening(id);
  else between.timer = setTimeout(() => opening(id), 50);
}
function settle() {
  const main = mainEl(); clearTimeout(between.timer); clearTimeout(between.watch);
  between.busy = false; if (!main) return;
  main.removeAttribute('aria-busy'); delete main.dataset.opening;
  /* normally the new page replaced what was shut; if nothing came (a link whose address change never followed), open it again */
  for (const c of main.children) if (c.hasAttribute('data-leaving')) { c.inert = false; c.removeAttribute('aria-hidden'); c.removeAttribute('data-leaving'); c.removeAttribute('data-same'); }
}
addEventListener('hashchange', () => {
  if (shellOff() || location.hash === '#main') return;
  between.navKey = routeKey(hashRoute()); between.inflight++; markBusy();
});
/* A link to another page: busy from the click itself, before the browser gets to the address change. Only a plain click that
 * nothing on the page took over (this listener runs last), and only when the address really changes; if no address change
 * follows within a second, the page is opened again. */
addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || shellOff()) return;
  const a = e.target.closest?.('a[href^="#/"]'); if (!a || (a.target && a.target !== '_self')) return;
  let h = ''; try { h = new URL(a.getAttribute('href'), location.href).hash; } catch { return; }
  if (!h || h === location.hash) return;   // the same address: no address change follows, so nothing to wait for
  markBusy(h);
  clearTimeout(between.watch); between.watch = setTimeout(() => { if (between.busy && !between.inflight) settle(); }, 1000);
});
/** The router drew a page for `route`: open it, unless it is for an address that is no longer the current one. */
function arrived(route) {
  between.inflight = Math.max(0, between.inflight - 1); between.drawn.add(route?.id || 'overview'); between.page = route?.id || 'overview';
  const k = routeKey(route), stale = between.navKey !== null && k !== between.navKey && k !== routeKey(hashRoute());
  if (!stale) { settle(); return; }
  markBusy();
  /* another page is still on its way: it is drawn next. Otherwise draw the current address again. */
  if (!between.inflight) setTimeout(() => dispatchEvent(new HashChangeEvent('hashchange', { oldURL: location.href, newURL: location.href })), 0);
}
/* the router's "This page did not load" (or a page whose drawing stopped half-way) has no paint after it: never leave it busy */
if (window.MutationObserver && mainEl()) new MutationObserver(() => {
  const main = mainEl(); if (between.busy && [...main.children].some(c => !c.inert)) { between.inflight = 0; settle(); }
}).observe(mainEl(), { childList: true });
/* R29: on a load or reload the frame shows before the first page's code is in (a moment, longer for Studio): the page area was
 * blank until then. It says which page is opening instead, as a move between pages does; the first page drawn clears it. */
if (mainEl() && !mainEl().children.length) markBusy();

/* ---------- icons (stroke, 24 grid, currentColor) ---------- */
const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  /* Wave 8: Brands (a brand's three accounts as stacked cards) and Approve (a tick in a seal). Line icons, never a platform logo. */
  brands: P('<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01M11 7h6M11 17h6"/>'),
  /* Wave 9: Today (a page with a dot: the day's list, never a sun) and Calendar (a grid calendar). Same line style. */
  today: P('<path d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v4h4"/><circle cx="12" cy="14" r="2.2" fill="currentColor"/>'),
  calendar: P('<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>'),
  approve: P('<path d="M12 3l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L12 21l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.9-2.6-.9-2.6 2.2-1.6.8-2.6 2.7.1z"/><path d="m8.8 12.2 2.2 2.2 4.2-4.6"/>'),
  overview: P('<rect x="3" y="3" width="7.5" height="9" rx="2"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="2"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2"/><rect x="3" y="15" width="7.5" height="6" rx="2"/>'),
  research: P('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.5-4.5"/>'),
  studio: P('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.5 4.5 2.5-4.5 2.5z" fill="currentColor"/>'),
  publishing: P('<path d="M12 15V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  live: P('<path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/>'),
  plan: P('<path d="M8 6h12M8 12h12M8 18h12"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>'),
  /* L5 (Wave 6): RICHARD's mark, the same "R" orb as the top bar's Ask RICHARD (app.css .btn-richard .r-orb), static: no rays, nothing
   * that turns, so it never reads as "loading" the way ICONS.sparkle did. Sized like the other icons by the slot it sits in. */
  richard: '<svg class="ic-richard" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" style="fill:var(--red-btn)"/><circle cx="12" cy="12" r="10.5" fill="none" style="stroke:var(--red-soft)" stroke-width="1.5"/><text x="12" y="16.4" text-anchor="middle" style="fill:#fff;font:800 12px var(--display),sans-serif">R</text></svg>',
  settings: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  privacy: P('<path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>'),
  more: P('<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>'),
  sun: P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: P('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),
  chev: P('<path d="m9 6 6 6-6 6"/>'),
  down: P('<path d="m6 9 6 6 6-6"/>'),
  arrowUp: P('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  arrowDown: P('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  alert: P('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.01"/>'),
  plug: P('<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>'),
  clock: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  info: P('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>'),
  check: P('<path d="m5 12 5 5 9-10"/>'),
  sparkle: P('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  calendar: P('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  play: '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M0 0l12 7-12 7z" fill="#fff"/></svg>',
  dice: P('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2" fill="currentColor"/><circle cx="16" cy="16" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="16" cy="8" r="1.2" fill="currentColor"/><circle cx="8" cy="16" r="1.2" fill="currentColor"/>'),
  chart: P('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>')
};
export const markSvg = () => `<span class="mark" aria-hidden="true">${ICONS.play}</span>`;

/* ---------- derived facts shared by shell and views ---------- */
const DAY = 864e5;
export const STALE_MS = DAY;
export const STAGE_WORDS = { script: 'Script', facts: 'Fact check', storyboard: 'Storyboard', visuals: 'Visuals', narration: 'Narration', captions: 'Captions', assembly: 'Assembly', metadata: 'Title and description', preflight: 'Final checks' };
export const JOB_WORDS = { queued: ['Waiting', 'idle'], running: ['Working', 'info'], needs_you: ['Needs you', 'warn'], failed: ['Failed', 'bad'], done: ['Done', 'ok'], cancelled: ['Cancelled', 'idle'] };
export const VSTAGE_WORDS = { idea: ['Idea', 'idle'], draft: ['Draft', 'idle'], producing: ['Producing', 'info'], review: ['Ready to review', 'warn'], approved: ['Approved', 'ok'], scheduled: ['Scheduled', 'ok'], published: ['Published', 'ok'] };
export const VIS_WORDS = { private: 'Private (only you can see it)', unlisted: 'Unlisted (anyone with the link)', public: 'Public (everyone)' };
export const PROVIDER_WORDS = { youtube: 'YouTube', tiktok: 'TikTok', elevenlabs: 'ElevenLabs' };
export const CONN_WORDS = { connected: ['Connected', 'ok'], not_connected: ['Not connected', 'idle'], skipped: ['Skipped for now', 'warn'], expired: ['Sign-in expired', 'bad'], error: ['Problem', 'bad'], testing: ['Checking…', 'info'] };

/** Owner pressed Proceed to production, and no takes exist yet. */
export const isQueued = (v) => !!v.productionRequestedAt && !(v.variants || []).length && ['idea', 'draft', 'producing'].includes(v.stage);
/** A draft the owner has not sent to production yet: it belongs back in Research. */
export const isOpenDraft = (v) => v.stage === 'draft' && !v.productionRequestedAt;
export function draftLink(doc, v) {
  const id = v.ideaId || (doc.ideas || []).find(i => i.videoId === v.id)?.id || (doc.ideas || []).find(i => i.title && i.title === v.title)?.id;
  return id ? `#/research?tab=ideas&idea=${encodeURIComponent(id)}` : `#/studio/${v.id}`;
}
/** One bucket per video, shared by Overview and Studio so their counts agree with Research:
 * a video the owner sent to production (productionRequestedAt) is 'queued', never a draft. */
export function videoBucket(v) {
  if (isQueued(v)) return 'queued';
  if (isOpenDraft(v)) return 'draft';
  if (v.stage === 'draft') return 'producing';   // sent to production and takes exist: no longer a draft
  return v.stage;
}
/** Overview's queue numbers: unsent drafts are counted apart from videos in progress. R32: a video counts as published once
 *  any place has it (the store marks it so when TikTok goes live), so one with an upload still to come elsewhere (YouTube
 *  scheduled, a TikTok post waiting for his phone, a review open) stays in the queue until nothing of it is still going. */
export function queueCounts(doc) {
  const open = (doc.videos || []).filter(v => v.stage !== 'published' || stillGoing(doc, v));
  const drafts = open.filter(v => videoBucket(v) === 'draft').length;
  return { open, drafts, inProgress: open.length - drafts };
}
/** Wave 1 and 2 shipped pre-made "demo sample" videos whose takes never moved. Wave 3 removed them (contracts migration
 * 2 -> 3): the example project's takes are really made while the page is open. Kept only so older imports still load. */
export const isDemoSample = () => false;
/** Stage chip words for a video, aware of the production queue. */
export function videoChip(v) {
  if (isQueued(v)) return ['Queued for production', 'info'];
  if (approvedChecks(v).length) return [`${v.stage === 'scheduled' ? 'Scheduled' : v.stage === 'published' ? 'Published' : 'Approved'} · needs you`, 'warn'];   // the approved take's checks found something new (R17)
  return VSTAGE_WORDS[videoBucket(v)] || VSTAGE_WORDS[v.stage] || ['Draft', 'idle'];
}
/** A thumbnail next to the video's own title: decorative, so screen readers hear the title once, not twice.
 *  Videos are short and vertical (9:16), so css/app.css draws every .thumb tall. */
export function decorThumb(src, title, cls = '', tile = '') {
  /* a Short has a 9:16 cover, not a thumbnail: the empty tile says so in the same word Studio uses (R18). R38: `tile`, the words
   * on a placeholder tile where the title is already written beside it (Overview's Next upload said the title twice) */
  if (tile && String(src || '').startsWith('grad:')) return thumb(src, tile, cls).replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"');
  return thumb(src, title, cls).replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"').replace(/^<img ([^>]*)alt="[^"]*"/, '<img $1alt="" aria-hidden="true"')
    .replace('<span>No thumbnail yet</span>', '<span>No cover yet</span>');
}
/** The video's approved take, or null. */
export const approvedTake = (v) => (v?.approvedVariantId && (v.variants || []).find(t => t.id === v.approvedVariantId)) || null;
/** The video's 9:16 cover next to its title (decorative): the approved take's own cover, drawn by the player exactly as Studio
 *  shows it; otherwise the labelled placeholder tile (a demo record, or no take approved yet). */
export function videoCover(v, cls = '', tile = '') {
  const t = approvedTake(v);
  if (t) return `<span class="thumb cover ${esc(cls)}" aria-hidden="true">${thumbnailSvg(t).replace(/ role="img"/, '').replace(/ aria-label="[^"]*"/, ' focusable="false"')}</span>`;
  return decorThumb(v?.thumb, (v ? outTitle(v) : '') || v?.title || '', cls, tile);   // R48: the name it carries now (a title he changed)
}
/** Where the cover shown for a video comes from, in words (for the larger cover on Overview and Publishing). */
export function coverWords(v) {
  const t = approvedTake(v);
  /* R28: cover text the owner wrote says so at the cover itself, as Studio does (ownWords, the same rule) */
  const mine = t && t.thumbnail?.text ? ownWords(v)?.cover : null, his = mine ? mine.whole ? ' (text written by you)' : ' (part of the text written by you)' : '';
  if (t) return `Cover of the approved take ${t.label}${t.thumbnail?.text ? `: “${t.thumbnail.text}”${his}` : ''}, drawn by Tubeline for the demo`;
  return v?.demo && !(v.variants || []).length ? 'Placeholder, not a real cover: this demo video has no takes in Tubeline' : 'Placeholder: the cover comes from the take you approve';
}
/** The title that goes out with a video: the approved take's own title (Studio's Title and description step), else the video's.
 *  The video's own title is the project's name in Studio, which is not what would be posted (R20). */
/** R48: the newest YouTube title change he marked as made on this Short ({to, from, at}), or null: read from the workspace the video
 *  belongs to (the store's own document unless another is passed; a video from any other document, such as a selfCheck's scratch
 *  copy, has none), so outTitle can be the ONE name every screen gives a Short (Live, Publishing, Overview and Studio named the same
 *  video by two titles after "I made this change"). live-demo.js titleNow reads the same records. */
export function titleChange(v, doc = store.get()) {
  if (!v?.id || !doc || !Array.isArray(doc.metaEdits) || !(doc.videos || []).includes(v)) return null;
  const m = doc.metaEdits.filter(x => x.videoId === v.id && x.platform === 'youtube' && x.field === 'title' && x.status === 'confirmed' && String(x.to || '').trim())
    .sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  return m ? { to: String(m.to).trim(), from: String(m.from || '').trim(), at: m.at } : null;
}
/** The take's own title (Studio's Title and description step), or ''. */
const takeTitle = (v) => String(approvedTake(v)?.title || '').trim();
export const outTitle = (v, doc) => titleChange(v, doc)?.to || takeTitle(v) || v?.title || '';
/** R47: the title a Short carries on YouTube Shorts NOW: the Live engine's one answer (live-demo.js titleNow: the newest title change
 *  he marked as made there, else the title it went out with, outTitle). Every screen that names a Short already out names it by
 *  this, so a change he confirmed in Studio never leaves the old title on Live, Publishing or Overview. */
export function titleOnYouTube(doc, v) {
  if (!v) return '';
  try { const t = typeof LD.titleNow === 'function' ? LD.titleNow(doc, v) : ''; if (t) return t; } catch (e) { console.warn('Live engine: titleNow', e); }
  return outTitle(v);
}
/** R47: the title change behind titleOnYouTube, for a "was …" beside it: the newest title change he marked as made on YouTube
 *  Shorts (the Live engine's editsFor, the same record Studio shows) as {from, to, at, words: "was “…”"}, or null when there is none. */
export function titleWas(doc, v) {
  if (!v) return null;
  let e = null; try { e = typeof LD.editsFor === 'function' ? LD.editsFor(doc, v.id).find(x => x.platform === 'youtube' && x.field === 'title') || null : null; } catch (err) { console.warn('Live engine: editsFor', err); }
  const from = String(e?.from || '').trim(); if (!e || !from || from === titleOnYouTube(doc, v)) return null;
  return { from, to: titleOnYouTube(doc, v), at: e.at, words: `was “${from}”` };
}
/** When the title that goes out is not the project's name: "Title of take B, the approved take · project “…”" ('' otherwise). */
export function outTitleNote(v, doc) {
  /* R48: a title he changed on YouTube and marked as made is not the take's: said as his change, with what it was */
  const c = titleChange(v, doc);
  if (c) return `Title you changed on YouTube Shorts and marked as made${c.from && c.from !== c.to ? ` · was “${c.from}”` : ''}${v.title !== c.to && v.title !== c.from ? ` · project “${v.title}”` : ''}`;
  const t = approvedTake(v);
  return t && takeTitle(v) && takeTitle(v) !== v.title ? `Title of take ${t.label}, the approved take · project “${v.title}”` : '';
}
/* R48: which take a change drafted on Live for a Short not sent yet goes to, and what that field says on it now. ONE answer for Live's
 * "Draft it in Studio" dialog and Studio's suggestion box (Live named take C's title, a take that stopped at Visuals and has no title
 * yet, while Studio put the words against take A). The take: the approved one; else the first take that has made the field (the
 * title, description and cover text are made at the Title and description step, the opening line at the Script step); else the
 * first take. A field its take has not made yet has no words now, and says so: a title is never shown for a take that has not
 * reached the title step. */
const DRAFT_STEP = { hook: 'script', title: 'metadata', description: 'metadata', cover: 'metadata' };
const DRAFT_NAME = { hook: 'opening line', title: 'title', description: 'description', cover: 'cover text' };
const stageMade = (t, s) => (Number(t?.stages?.[s]?.version) || 0) > 0;
const draftWords = (t, f) => !t ? '' : String(f === 'hook' ? t.scenes?.[0]?.text || '' : f === 'title' ? t.title || '' : f === 'cover' ? t.thumbnail?.text || '' : f === 'description' ? t.description || '' : '').trim();
/** {take (or null: no takes), made (the take has made this field), now (its words now; '' when not made), step, stepN, of, name,
 *  why ('approved' | 'made' | 'first' | 'lacks' | 'carries' | 'all_have'), line ("Now (take A, the approved take): “…”" or why there are no
 *  words yet), has (the take already has the trait), note (R49: why this take and not another, or why none can carry it; '')}.
 *  R49: trait (live-demo.js xpTrait: {feature, key, f}) is the thing the change is for. For a trait a take carries (the opening line,
 *  the cover text: live-demo.js takeKey), the words go to a take that does NOT have it yet: the approved take if it lacks it, else
 *  the first take that has made the field and lacks it. Live named take C ("Make the Moon vanish with one ball.") while Studio put
 *  the words into take A, which already opened with a question, so approving A was then shown as "Made". When every take already has
 *  it, the take is named as before and note says no take can carry the change. Pure. */
export function draftTarget(v, field, trait = null, carrier = null) {
  const ts = v?.variants || [], s = DRAFT_STEP[field] || 'metadata', name = DRAFT_NAME[field] || field, stepN = STAGES.indexOf(s) + 1, of = STAGES.length;
  const ap = approvedTake(v), firstMade = ts.find(t => stageMade(t, s)) || null;
  const tf = trait && ['hook', 'cover'].includes(trait.feature) && trait.f ? trait : null;
  const keyOf = (t) => tf ? LD.takeKey(t, tf.feature) : '', lacks = (t) => !!t && !!keyOf(t) && keyOf(t) !== tf.key;
  let take = ap || firstMade || ts[0] || null, why = ap ? 'approved' : firstMade ? 'made' : 'first', note = '';
  if (tf && ts.length) {
    const car = carrier && ts.find(t => t.id === carrier.id) && keyOf(carrier) === tf.key ? ts.find(t => t.id === carrier.id) : null;
    const pick = (ap && lacks(ap) ? ap : null) || [...ts.filter(t => stageMade(t, s)), ...ts].find(lacks) || null;
    /* R49: a take already changed for the experiment (live-demo.js carrierOf) is where more words go, before a take still to change */
    if (car && !(ap && lacks(ap))) { take = car; why = 'carries';
      note = `Take ${car.label} already ${tf.f.is(tf.key, false)}: ${LD.CARRIER_WHY}.${ap && ap.id !== car.id ? ` Take ${ap.label} is approved; approve take ${car.label} to make the change.` : ''}`; }
    else if (pick) { take = pick; why = pick === ap ? 'approved' : 'lacks';
      if (ap && pick !== ap) note = `Take ${ap.label} is approved, but it already ${tf.f.is(tf.key, false)}, so your words go to take ${pick.label}. Approve take ${pick.label} once it carries them.`; }
    else if (ts.every(t => keyOf(t) === tf.key)) { why = 'all_have'; note = `Every take already ${tf.f.is(tf.key, false)}, so no take can carry this change: a new version would not test it.`; }
  }
  const made = !!take && stageMade(take, s), now = made ? draftWords(take, field) : '', has = !!tf && !!take && keyOf(take) === tf.key;
  const who = !take ? '' : `take ${take.label}${why === 'approved' ? ', the approved take' : why === 'carries' ? `, the take that ${tf.f.is(tf.key, false)} now (${LD.CARRIER_WHY})` : why === 'lacks' ? `, the first take that does not ${tf.f.words(tf.key)} yet` : why === 'made' && ts.length > 1 ? `, the first take with its ${name} made` : ''}`;
  const line = !take ? 'Now: it has no takes yet, so there are no words to change.'
    : made ? `Now (${who}): ${now ? `“${now}”` : '(none)'}`
    : `Now: no take has reached the ${STAGE_WORDS[s]} step yet (step ${stepN} of ${of}), so there is no ${name} yet. Your words go to ${who}.`;
  return { take, made, now, step: s, stepN, of, name, why, line, has, note };
}
/** R37: does another project carry this title (its approved take's title, or the title of one of its uploads)? Practice copies of
 *  the example share their takes' titles, so a list that names an upload by its title alone could not tell them apart. */
export function titleShared(doc, v, title) {
  const ti = normT(title); if (!v || !ti) return false;
  return (doc?.videos || []).some(x => x.id !== v.id && (normT(outTitle(x)) === ti || normT(x.title) === ti || (doc.publishJobs || []).some(o => o.videoId === x.id && normT(o.title) === ti)));
}
/** R37: an upload named for a list: “Title” alone, or, when another project shares that title, “Project” (YouTube title
 *  “Title”): the engine's own naming (publish-demo.js rowName), the one the Automation cards use. */
export const uploadName = (doc, v, title) => titleShared(doc, v, title) ? PUB.rowName(v?.title, title) : `“${String(title || v?.title || '').trim()}”`;
/** R37: "take A, version 2" for a publish job ('' for a demo record with no take). */
export function jobTakeWords(doc, j) {
  const v = (doc?.videos || []).find(x => x.id === j?.videoId), t = j?.variantId && (v?.variants || []).find(x => x.id === j.variantId);
  return t ? `take ${t.label}, version ${j.version}` : '';
}
/* ---------- what goes out on the owner's word (R27, R28, R29) ----------
 * Studio marks every line of a take's title, description and cover text that the owner wrote (production-demo.js ownLines:
 * "Checked by you", "Marked as fine by you", "Source added by you", "Written by you, no source"), because Tubeline does not
 * check facts he writes. Publishing, Overview and Live show the same approved take, so they say the same, for all three fields
 * (R28: the cover line "No Moon?" was left out when only the title was read). Which lines are his comes from ownLines and
 * nothing else, so whatever Studio flags is flagged here too, and no line is read twice by two different rules.
 * R29: the approve dialog (studio.js approveWords) also lists every other final check he let through with his reason: a length
 * he marked as fine, a count in the title, a scene whose words he changed and whose re-check he marked as fine, the title and
 * description he kept after a change, keeping the approval after the checks ran again. Publishing listed only the three fields,
 * so a length override, a waived claim and the narration he rewrote disappeared after approval. ownWords now lists the same set
 * as the dialog, item for item, from the same data (the approved version's findings, resolved, with the words kept with each),
 * plus the scenes whose words he changed (spoken, so they go out too) and whether he watched the cut he approved. */
const normT = (s) => String(s || '').replace(/[’‘]/g, '\'').replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const clipT = (s, n = 80) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const lowFirst = (s) => s ? s[0].toLowerCase() + s.slice(1) : s;
const noStop = (s) => String(s || '').trim().replace(/[.\s]+$/, '');
/* the tail production-demo.js adds when a decision is carried to a later version or a later run (KEPT_RE there) */
const CARRIED = /\s*\((?:kept from version (\d+)(?:, at (\d+) seconds; now (\d+) seconds, no further from your answer)?|kept: this check says the same as when you gave it)\)\s*$/;
/** A decision kept with a final check, in parts, from the words Studio saved with it ("Marked as fine: <reason>", "Checked by
 *  you: <reason>", "Kept: <Tubeline's words>"): {kind: 'fine' | 'checked' | 'kept' | 'other', why (the reason exactly as he
 *  typed it), carried (when it was given on an earlier version, in words; '' otherwise)}. */
export function decisionParts(resolution) {
  let r = String(resolution || '').trim(), carried = '';
  const k = CARRIED.exec(r);
  if (k) { r = r.slice(0, k.index).trim(); carried = k[1] ? (k[2] ? `given on version ${k[1]}, when it ran ${k[2]} seconds; it now runs ${k[3]} seconds, no further from your answer` : `given on version ${k[1]}`) : 'given earlier, when this check said the same'; }
  const m = /^(Marked as fine(?: by you)?|Checked by you|Kept)\s*:\s*([\s\S]*)$/i.exec(r);
  if (!m) return { kind: 'other', why: r, carried };
  return { kind: /^kept/i.test(m[1]) ? 'kept' : /^checked/i.test(m[1]) ? 'checked' : 'fine', why: m[2].trim(), carried };
}
/** A decision in words: "marked as fine by you (your reason: “…”)". A reason is quoted exactly as typed. "Kept" carries
 *  Tubeline's own words ("you read the title … again for version 3, and they still fit"), so those are not quoted as his. */
export function decisionWords(d) {
  if (!d) return '';
  /* "Kept" words are Tubeline's own (production-demo.js findingActions), written for several fields: one field reads "it still fits" */
  if (d.kind === 'kept') { const w = lowFirst(noStop(d.why)), one = (w.match(/\b(?:title|description|cover text)\b/g) || []).length === 1;
    return `kept by you${w ? ` (${one ? w.replace(/\bthey still fit\b/, 'it still fits') : w})` : ''}`; }
  const who = d.kind === 'checked' ? 'checked by you' : d.kind === 'fine' ? 'marked as fine by you' : 'dealt with by you';
  return `${who} (${d.why ? `your reason: “${d.why}”` : 'no reason kept'}${d.carried ? `, ${d.carried}` : ''})`;
}
/** The example project's script loads a moment after the page opens (production-demo.js `ready`). Until it is in, nothing can
 *  tell its own lines from the owner's, so ownWords says nothing for that video rather than guess. */
let seedsIn = false; seedsReady.then(() => { seedsIn = true; }, () => { seedsIn = true; });
export const seedPending = (v) => !seedsIn && !!v?.seed && !seedFor(v);
/** Run `fn` once (when that script is in) if a video with an approved take still waits for it: a page drawn before it came.
 *  Once loading is over (loaded or not) nothing waits, so a page never draws itself again in a loop. */
export function afterSeeds(doc, fn) {
  if (!seedsIn && (doc?.videos || []).some(v => approvedTake(v) && seedPending(v))) seedsReady.then(fn).catch(() => {});
}
/* the three fields in the order a post shows them: title, cover, description */
const OWN_FIELDS = [
  { k: 'title', text: (t) => t.title, the: 'the title',
    what: (f) => f.whole ? 'this title' : f.items.length === 1 ? `“${clipT(f.items[0].sen, 60)}” in this title` : `${f.items.length} lines of this title`,
    noun: (f) => f.whole ? 'title' : 'part of the title' },
  { k: 'cover', text: (t) => t.thumbnail?.text, the: 'the cover text',
    what: (f) => f.whole ? `the cover text “${clipT(f.text, 60)}”` : f.items.length === 1 ? `“${clipT(f.items[0].sen, 60)}” in the cover text` : `${f.items.length} lines of the cover text`,
    noun: (f) => f.whole ? 'cover text' : 'part of the cover text' },
  { k: 'description', text: (t) => t.description, the: 'the description',
    what: (f) => f.items.length === 1 ? `“${clipT(f.items[0].sen, 60)}” in the description` : `${f.items.length} lines of the description`,
    noun: (f) => f.items.length === 1 ? 'a line of the description' : `${f.items.length} lines of the description` }
];
/* What each final check is about, in a few words: the names Studio's final checks use (studio.js CHECK_NAMES). */
const CHECK_NAMES = { hook: 'hook', length: 'length', length_limit: 'YouTube Shorts length limit', tiktok_length: 'TikTok length', loop: 'end that leads back to the start', audio: 'audio',
  voice: 'voice', narration_speed: 'narration speed', visual_repeat: 'repeated picture', pronunciation: 'pronunciation', caption_speed: 'caption speed', caption_safe: 'caption safe area',
  thumbnail: 'cover text', title: 'title', originality: 'title overlap', description: 'description', unsourced_claim: 'claim without a source', missing_claim: 'claim missing from the list',
  number_no_claim: 'number without a claim', claim_not_said: 'claim the words no longer say', picture_mismatch: 'picture', empty_scene: 'empty scene', opinion: 'opinion',
  source_owner: 'source you added', sources: 'sources', approved_before: 'approval note', meta_stale: 'title, description and cover text to read again' };
const STALE_FIELDS = [['title', 'title'], ['description', 'description'], ['cover', 'cover text']];
/** The check's message, short: its first sentence, without a lead that repeats the check's name ("Length: 55 seconds, …"). */
/* R30: a sentence ends at a full stop outside a quote, so "The check said" never stops inside the owner's own words */
function firstSentence(s) {
  let q = 0;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '“') q++; else if (c === '”') q = Math.max(0, q - 1); else if (!q && /[.!?]/.test(c) && (i + 1 === s.length || /\s/.test(s[i + 1]))) return s.slice(0, i + 1); }
  return s;
}
function checkSaid(f, whole = false) {
  /* a scene's re-check quotes the scene's words, which are listed whole beside it: say only what the check found */
  if (isRecheck(f)) return capFirst(String(f.message || '').replace(/^Needs a re-check:\s*/, '').replace(/:\s*“[\s\S]*$/, '').trim()) + '.';
  /* whole: a check still open is said in full (its first sentence alone can leave out what is wrong: "Scene 7: “…” became “…”.") */
  const s = checkWords(f), first = whole ? s : firstSentence(s).trim(), lead = first.indexOf(':');
  return lead > 0 && lead < 24 && /^(length|hook|title|description|cover text|caption[^:]*|pronunciation)$/i.test(first.slice(0, lead)) ? first.slice(lead + 1).trim() : first;
}
/** A final check's name, the way a reader finds it on Publishing: by the line it is about ("the line “3 Things…” in the
 *  title"), the scene ("scene 6 picture"), the claim's words, or what it checks ("the length"). */
function checkName(f, t, v, ownByClaim) {
  if (f.check === 'approved_before') return 'keeping your approval after the final checks ran again';
  if (f.check === 'length') return 'the length';
  if (f.check === 'meta_stale') {
    const heads = [...String(f.message || '').matchAll(/Written for (?:version \d+|an earlier version): ([^.]+)\./g)].map(m => m[1]).join(' ');
    const named = STALE_FIELDS.filter(([, w]) => new RegExp(`\\b${w}\\b`).test(heads)).map(([, w]) => w);
    return `the ${andWords(named.length ? named : STALE_FIELDS.map(([, w]) => w))}, written for an earlier version`;
  }
  const what = CHECK_NAMES[f.check] || 'final check', m = String(f.message || ''), q0 = (m.match(/“([^”]+)”/) || [])[1] || '';
  let ln = null; try { ln = metaLine(f, t, v); } catch (e) { ln = null; }
  /* a length or count a line says that the take does not have is a second check on that line: which one (Studio's names) */
  /* R30: named as Studio's final check names it ("your line “…” in the cover text: length"); "its length" read as the line's own length */
  if (ln) return `${ln.own === false ? 'the line' : 'your line'} “${clipT(ln.sentence, 60)}” in ${ln.the}${ln.kind === 'meta_length' ? `: ${/\bruns (?:about )?\d/.test(m) && /\bhas \d/.test(m) ? 'length and count' : /\bhas \d/.test(m) ? 'count' : 'length'}` : ''}`;
  const o = f.claimId && ownByClaim.get(f.claimId); if (o) return `your line “${clipT(o.sentence, 60)}” in ${o.the}: the ${what}`;
  /* a part of the title, description or cover that is not one line, named as Studio names it (studio.js fieldPart) */
  if (f.check === 'description' && /\bSources list\b/.test(m)) return 'the Sources list in the description';
  if (f.check === 'description' && /\bhashtag “[^”]+”/.test(m) && q0) return `the hashtag “${q0}” in the description`;
  if (f.check === 'description' && /\bcharacters\b.*\ballows\b/.test(m)) return 'the description length';
  if (f.check === 'title' && /\bcharacters\b.*\ballows\b/.test(m)) return 'the title length';
  if (f.check === 'thumbnail' && /\bhas \d+ words\b/.test(m)) return 'the cover text word count';
  if (f.check === 'thumbnail' && /\bdrawn smaller\b/.test(m)) return 'the cover text size';
  const n = f.sceneId ? (t.scenes || []).findIndex(s => s.id === f.sceneId) + 1 : 0, q = (String(f.message).match(/“([^”]+)”/) || [])[1] || '';
  if (f.check === 'pronunciation' && q) return `how the voice says “${q}”${n > 0 ? ` in scene ${n}` : ''}`;
  if (n > 0) return `scene ${n} ${what}`;
  const c = f.claimId && (t.claims || []).find(x => x.id === f.claimId);
  return c?.text ? `the claim “${clipT(c.text, 60)}”: ${what}` : `the ${what}`;
}
/* The example script's version of a take (same rule as production-demo.js seedTakeOf), or null. */
const seedTakeOf = (v, t) => { const s = seedFor(v); return s ? (s.takes || []).slice(0, 3).find((x, i) => (x.label || 'ABC'[i]) === t?.label) || null : null; };
const isRecheck = (f) => f?.check === 'unsourced_claim' && !!f.sceneId && /^Needs a re-check\b/.test(String(f.message || ''));
/** The scenes of the approved take whose spoken words the owner changed (against the example script), and the re-check of each:
 *  [{n, sen (the words as he wrote them), state: 'fine' | 'open' | 'source' | 'free' | 'unchecked', d (the decision), f}]. A
 *  re-check on a scene with no example script to compare with is listed too, from its finding. */
function sceneItems(v, t, fs) {
  const st = seedTakeOf(v, t), s0 = new Map((st?.scenes || []).map(s => [s.id, s])), out = [];
  (t.scenes || []).forEach((s, i) => {
    const o = s0.get(s.id), f = fs.find(x => isRecheck(x) && x.sceneId === s.id) || null;
    if (!(o && o.text !== s.text) && !f) return;
    const mine = (s.claimIds || []).some(id => String(id).startsWith('fc_') && (t.claims || []).find(c => c.id === id)?.source?.url);
    const state = f ? (f.resolved ? 'fine' : 'open') : mine ? 'source' : o && !(o.claimIds || []).length ? 'free' : 'unchecked';
    out.push({ n: i + 1, sen: String(s.text || '').trim(), state, f, d: f?.resolved ? decisionParts(f.resolution) : null });
  });
  return out;
}
const SCENE_SAID = {
  fine: (x) => `its re-check ${decisionWords(x.d)}`,
  open: () => 'it needs a re-check: no source Tubeline checked backs these words',
  source: () => 'source added by you, which Tubeline does not open',
  free: () => 'the example script had no source for this scene, so Tubeline looks there only for numbers that no source backs',
  unchecked: () => 'no source Tubeline checked backs these words'
};
/** Whether the owner played the cut he approved, from what Studio keeps (ui.studioWatched, per take and cut, with the time of
 *  the last second played): {unwatched, words} ('' words when he watched all of it before approving). */
function watchedWords(doc, v, t) {
  const r = doc?.ui?.studioWatched?.[t.id], cut = Number(t.stages?.assembly?.version) || 0;
  const bits = r && cut > 0 && r.cut === cut && typeof r.bits === 'string' ? r.bits : '', n = bits.length, sec = (bits.match(/1/g) || []).length;
  const after = !!(r?.at && v.approvedAt && r.at > v.approvedAt);
  if (!sec) return { unwatched: true, sec, n, after, words: `You approved take ${t.label} without watching it: Tubeline has no record of this cut being played${r && r.cut && r.cut !== cut && /1/.test(r.bits || '') ? ' (you played an earlier cut of it)' : ''}.` };
  if (sec < n - 1) return { unwatched: false, sec, n, after, words: after ? `You have watched ${sec} s of its ${n} s cut so far, some of it after you approved it.` : `You approved take ${t.label} after watching ${sec} s of its ${n} s cut.` };
  return { unwatched: false, sec, n, after, words: after ? `You have watched all of take ${t.label}, some of it after you approved it.` : '' };
}
/** R30: how the owner watched the take he approved, for the activity's approval line: {unwatched, sec, n, after, words}, or null
 *  when nothing is approved. */
export const approvalWatch = (v, doc = store.get()) => { const t = approvedTake(v); return t ? watchedWords(doc, v, t) : null; };
/** Everything about the approved take that goes out on the owner's word, in the approve dialog's own groups (null when there is
 *  nothing, or no approved take):
 *  {label (one neutral chip: "7 things on your word"), tone, looksN (the "to look at" checks still open), groups [{k, head, sub,
 *  items [{main, who, note, f}]}] (k: 'lines' | 'checks' | 'scenes' | 'looks' | 'watch'), lead (the groups' heads as one
 *  sentence), words (all of it as plain sentences), short (a few words for compact places), watch, fields, scenes, checks,
 *  looks, whole (the whole title is his), cover (the cover's field or null)}.
 *  R30: one grouping with the approve dialog (studio.js approveWords): "N lines written by you" are the lines of the title, cover
 *  text and description (ownLines); "N final checks marked as fine by you" are every other check of the approved version he let
 *  through, a scene's re-check included (Publishing listed the scene under "you wrote" and the dialog under the checks, so the
 *  counts differed for the same items); the "to look at" checks still open are listed too (the dialog said "1 thing to look at
 *  is still open" and Publishing said nothing). Scenes whose words he changed with no re-check of their own are a group of
 *  their own; the dialog does not list them yet. */
/* R29: keeping an approval is decided on the note the final checks write when they run again after it ("You approved this take
 * before this change: …"). The next run (Research ranked again, another answer changed) writes that note afresh with new words,
 * and the decision on the earlier words is not carried with it, while the approval still rests on it. So each decision on this
 * approval's note is read back from the store's own line for it in the activity ("Take A: <the note's words> (Marked as fine:
 * <reason>)", the finding's id in its link): the note's id comes from the approval's time, so a decision on an earlier approval
 * never counts. The note's current decision is listed with the other checks, so it is not listed twice. */
function approvalKeeps(doc, v, t, fs) {
  const note = fs.find(f => f.check === 'approved_before'); if (!note || !t) return [];
  const pre = `Take ${t.label}: `, since = Date.parse(v.approvedAt || '') || 0, now = note.resolved ? noStop(normT(note.message)) : null, out = new Map();
  for (const e of doc?.audit || []) {
    if (e?.action !== 'studio.finding_resolved' || e.target !== v.id || (Date.parse(e.at || '') || 0) < since) continue;
    if (/[?&]take=([^&#]+)/.exec(e.link || '')?.[1] !== t.id || /[?&]finding=([^&#]+)/.exec(e.link || '')?.[1] !== note.id) continue;
    const d = String(e.detail || ''); if (!d.startsWith(pre)) continue;
    let cut = -1, kind = '';
    for (const k of ['Marked as fine', 'Checked by you', 'Kept']) { const i = d.lastIndexOf(` (${k}: `); if (i > cut) { cut = i; kind = k; } }
    const whole = cut > 0 && d.endsWith(')') && d.length < 400;   // the activity keeps 400 characters a line: a longer one is cut short
    const msg = (whole ? d.slice(pre.length, cut) : d.slice(pre.length)).trim();
    if (now !== null && noStop(normT(msg)) === now) continue;
    const said = checkSaid({ check: 'approved_before', message: msg });
    const dd = whole ? decisionParts(`${kind}: ${d.slice(cut + kind.length + 4, -1)}`) : { kind: 'fine', why: '', carried: '' };
    out.set(msg, { f: { ...note, message: msg }, name: 'keeping your approval after the final checks ran again', said, d: dd, cut: !whole });
  }
  return [...out.values()];
}
/** A decision in two parts for a list row: {who ("Marked as fine by you"), why (his reason, quoted exactly, or Tubeline's own
 *  words for "Kept")}. The reason goes on its own line, in lighter text (R30). */
function decisionSplit(d) {
  if (!d) return { who: '', why: '' };
  if (d.kind === 'kept') { const w = lowFirst(noStop(d.why)), one = (w.match(/\b(?:title|description|cover text)\b/g) || []).length === 1;
    return { who: 'Kept by you', why: w ? capFirst(one ? w.replace(/\bthey still fit\b/, 'it still fits') : w) + '.' : '' }; }
  const who = d.kind === 'checked' ? 'Checked by you' : d.kind === 'fine' ? 'Marked as fine by you' : 'Dealt with by you';
  return { who, why: `${d.why ? `Your reason: “${d.why}”` : 'No reason kept'}${d.carried ? ` (${d.carried})` : ''}.` };
}
/** R39: what a TikTok post does not carry. TikTok has no title, and its cover is a frame of the video: the title and cover text he
 *  wrote, and the final checks about them (the title, the cover text, and originality, which compares the title), go out on
 *  YouTube only. One rule for every screen that says what goes out on his word on TikTok (Overview counted "1 line written by you
 *  in the title" for a TikTok post). */
export const NOT_ON_TIKTOK = Object.freeze({ fields: Object.freeze(['title', 'cover']), checks: Object.freeze(['title', 'thumbnail', 'originality']) });
/* the description is posted on TikTok as its caption, and is named so there (the review's own items say "The caption: …") */
const TT_CAPTION = { the: 'the caption',
  what: (f) => f.items.length === 1 ? `“${clipT(f.items[0].sen, 60)}” in the caption` : `${f.items.length} lines of the caption`,
  noun: (f) => f.items.length === 1 ? 'a line of the caption' : `${f.items.length} lines of the caption` };
/* opts.platform 'tiktok': only what a TikTok post carries (NOT_ON_TIKTOK), the description named as the caption, and `left` says
 * what was left out ({title, cover, checks, looks}: counts). Any other platform, or none: everything, as before. */
export function ownWords(v, doc = store.get(), { platform = '' } = {}) {
  const t = approvedTake(v); if (!t || seedPending(v)) return null;
  let st = [];
  try { st = ownLines(t, v) || []; } catch (e) { console.warn('the lines you wrote could not be read', e); return null; }
  const tt = platform === 'tiktok', left = { title: 0, cover: 0, checks: 0, looks: 0 };
  const fields = OWN_FIELDS.map(F => {
    const items = st.filter(o => o.field === F.k).map(o => ({ sen: o.sentence, state: o.state || 'open', d: ['checked', 'fine'].includes(o.state) ? decisionParts(o.resolution) : null }));
    if (!items.length) return null;
    if (tt && NOT_ON_TIKTOK.fields.includes(F.k)) { left[F.k] += items.length; return null; }
    const text = String(F.text(t) || '').trim(), whole = F.k !== 'description' && normT(items.map(i => i.sen).join(' ')).replace(/\s/g, '') === normT(text).replace(/\s/g, '');
    return { ...F, ...(tt && F.k === 'description' ? TT_CAPTION : {}), items, text, whole };
  }).filter(Boolean);
  /* the approved version's findings: every check he let through (the dialog's own rule: resolved, this version, not one of his
   * lines above), a scene's re-check among them, with the scene's words beside it */
  const fs = (t.findings || []).filter(f => f.version === t.version);
  const scenes0 = sceneItems(v, t, fs), bySceneCheck = new Map(scenes0.filter(x => x.f).map(x => [x.f.id, x]));
  /* a scene whose re-check is open again needs him: it is in the "needs you" list (approvedNeeds), not here */
  const scenes = scenes0.filter(x => !x.f);
  const ownIds = new Set(st.map(o => o.findingId).filter(Boolean));
  const ownByClaim = new Map(st.filter(o => o.claimId).map(o => [o.claimId, o]));
  const offTT = (f) => tt && NOT_ON_TIKTOK.checks.includes(f?.check);
  const checks = [...fs.filter(f => f.resolved && !ownIds.has(f.id)).filter(f => offTT(f) ? (left.checks++, false) : true).map(f => ({ f, name: checkName(f, t, v, ownByClaim), said: checkSaid(f), d: decisionParts(f.resolution), scene: bySceneCheck.get(f.id) || null })),
    ...approvalKeeps(doc, v, t, fs)];
  /* the "Look at this" checks still open on the approved version: they did not stop approval, and they go out as they are */
  let looks = []; try { looks = (openLooks(t) || []).filter(f => offTT(f) ? (left.looks++, false) : true).map(f => ({ f, name: checkName(f, t, v, ownByClaim), said: checkSaid(f, true) })); } catch (e) { console.warn('the checks to look at could not be read', e); }
  const watch = watchedWords(doc, v, t);
  const all = fields.flatMap(f => f.items.map(i => ({ ...i, f }))), W = checks.length, N = all.length + W + scenes.length, L = looks.length;
  if (!N && !L && !watch.words) return null;
  /* each line named the way a reader finds it: a field that is one line of his by the field ("the cover text"), any other line
   * by its own words and where it is ("“No Moon Tonight?” in the title"), so two lines of one title never read "The title" twice */
  const name = (i) => i.f.whole && i.f.items.length === 1 ? i.f.the : `“${clipT(i.sen, 60)}” in ${i.f.the}`;
  const LINE_STATE = { checked: (i) => decisionSplit(i.d), fine: (i) => decisionSplit(i.d), source: () => ({ who: 'Source added by you', why: 'Tubeline does not open it.' }),
    open: () => ({ who: 'No source yet', why: 'Add one, change it or vouch for it in Studio.' }), question: () => ({ who: 'Written by you', why: '' }) };
  const nK = checks.filter(x => x.d.kind === 'kept').length, nF = W - nK, how = nF && nK ? 'marked as fine or kept' : nK ? 'kept' : 'marked as fine';
  const groups = [
    all.length && { k: 'lines', head: `${all.length} ${all.length === 1 ? 'line' : 'lines'} written by you`, sub: `Tubeline does not check facts you write, so ${all.length === 1 ? 'it goes' : 'they go'} out on your word.`,
      items: all.map(i => { const x = LINE_STATE[i.state](i); return { main: capFirst(name(i)), who: x.who, note: x.why }; }) },
    W && { k: 'checks', head: `${W} final ${W === 1 ? 'check' : 'checks'} ${how} by you`, sub: `${W === 1 ? 'It' : 'They'} did not stop approval because of what you decided.`,
      items: checks.map(x => { const dd = x.cut ? { who: 'Marked as fine by you', why: 'Your reason is too long for the activity to have kept it whole, so it is not quoted here.' } : decisionSplit(x.d);
        const notes = [dd.why, x.scene ? `Spoken in scene ${x.scene.n}: “${x.scene.sen}”` : '', x.said ? `The check said: ${x.said}` : ''].filter(Boolean);
        return { main: capFirst(x.name), who: dd.who, note: notes.join(' '), notes, f: x.f }; }) },
    /* narration is spoken, so it goes out too: quoted in full, with the scene it is in */
    scenes.length && { k: 'scenes', head: `${scenes.length} ${scenes.length === 1 ? 'scene' : 'scenes'} with words you changed`, sub: 'Spoken in the video, so they go out too.',
      items: scenes.map(x => ({ main: `Scene ${x.n}`, who: 'Words changed by you', note: `“${x.sen}” ${capFirst(SCENE_SAID[x.state](x))}.` })) },
    L && { k: 'looks', head: `${L} ${L === 1 ? 'thing' : 'things'} to look at, still open`, sub: `${L === 1 ? 'It does' : 'They do'} not stop approval, and ${L === 1 ? 'it goes' : 'they go'} out as ${L === 1 ? 'it is' : 'they are'}. ${L === 1 ? 'It is' : 'They are'} in Studio's final checks.`,
      items: looks.map(x => ({ main: capFirst(x.name), who: 'Not looked at yet', note: x.said ? `The check said: ${x.said}` : '', f: x.f })) },
    watch.words && { k: 'watch', head: 'Watching', sub: '', items: [{ main: watch.words, who: '', note: '' }] }
  ].filter(Boolean);
  /* the sentence for one line (the approve dialog, studio.js onWordOf): what is on his word, by group, never what is still open */
  const mineG = groups.filter(g => ['lines', 'checks', 'scenes'].includes(g.k));
  const lead = mineG.length ? capFirst(andWords(mineG.map(g => g.head))) + '.' : '';
  /* every item on his word as one row, in the groups' order (the dialog lists these, item for item and in the same words) */
  const lines = mineG.flatMap(g => g.items.map(x => ({ main: `${noStop(x.main)}${x.who ? ` · ${x.who}` : ''}.`, note: x.note || '' })));
  const bad = all.some(i => i.state === 'open');
  const label = N ? `${N} ${N === 1 ? 'thing' : 'things'} on your word` : watch.unwatched ? 'Approved without watching' : L ? '' : 'About your approval';
  const where = andWords(fields.map(f => f.k === 'cover' ? 'cover text' : f.k === 'description' && tt ? 'caption' : f.k));
  /* compact places (Overview's rows): the same groups, counted the same way, apart with semicolons */
  const short = [all.length ? `${all.length} ${all.length === 1 ? 'line' : 'lines'} written by you in the ${where}` : '', W ? `${W} final ${W === 1 ? 'check' : 'checks'} ${how} by you` : '',
    scenes.length ? `words of ${scenes.length === 1 ? `scene ${scenes[0].n}` : `scenes ${andWords(scenes.map(x => String(x.n)))}`} changed by you` : '',
    L ? `${L} to look at, still open` : '', watch.unwatched ? 'approved without watching' : ''].filter(Boolean).join('; ');
  const words = groups.map(g => [g.k === 'watch' ? '' : `${g.head}.`, g.sub, ...g.items.map(i => `${noStop(i.main)}${i.who ? ` · ${i.who}` : ''}.${i.note ? ` ${i.note}` : ''}`)].filter(Boolean).join(' ')).join(' ').replace(/\s+/g, ' ').trim();
  /* scenes: every scene whose spoken words he changed (the dialog quotes each in full beside the title, cover and description),
   * listed in the "checks" group when it has a re-check of its own, in the "scenes" group otherwise */
  return { label, tone: bad ? 'bad' : 'warn', N, looksN: L, groups, lead, lines, words, short, watch, fields, scenes: scenes0, checks, looks, whole: !!fields.find(f => f.k === 'title')?.whole, cover: fields.find(f => f.k === 'cover') || null,
    platform: tt ? 'tiktok' : '', left };
}
/** Kept for older imports: the same as ownWords (it was the title only before R28). */
export const titleOwn = ownWords;
/** ownWords under a title (Publishing's card and detail, Overview, Live): a chip with the count on his word and one with what is
 *  still to look at, then the dialog's groups, each with its own heading and one row per item: what it is, what he decided, and
 *  his reason and what the check said on a line of their own in lighter text (R30: one dense block of text before). '' when
 *  nothing goes out on his word. cls: the block's classes. opts.links: a "Look at it in Studio" link on each check still open
 *  (never inside another link); opts.level: the groups' heading level, for a block under a heading. */
export function titleOwnHtml(v, cls = 'row-s', doc = store.get(), { links = false, level = 0 } = {}) {
  const o = ownWords(v, doc); if (!o) return '';
  const t = approvedTake(v);
  const go = (x, k) => links && x.f && k === 'looks' ? ` <a class="own-go" href="#/studio/${esc(v.id)}?take=${esc(t.id)}&amp;finding=${esc(x.f.id)}">Look at it in Studio<span class="sr-only">: ${esc(x.main)}</span></a>` : '';
  /* his reason, the scene's words and what the check said each on a line of their own */
  const row = (x, k) => `<span class="own-line" role="listitem"><span class="own-main">${esc(x.main)}</span>${x.who ? `<span class="own-who"> · ${esc(x.who)}</span>` : ''}${go(x, k)}${(x.notes || (x.note ? [x.note] : [])).map(n => `<span class="own-note">${esc(n)}</span>`).join('')}</span>`;
  const head = (g) => `<span class="own-h"${level ? ` role="heading" aria-level="${level}"` : ''}>${esc(g.head)}</span>${g.sub ? `<span class="own-sub">${esc(g.sub)}</span>` : ''}`;
  const chips = [o.label ? chip(o.label, o.tone) : '', o.looksN ? chip(`${o.looksN} to look at`, 'warn') : ''].filter(Boolean).join(' ');
  return `<span class="${esc(cls)} own-title" style="display:block"><span class="own-chips">${chips}</span>${o.groups.map(g => `<span class="own-group own-${g.k}">${head(g)}<span class="own-items" role="list">${g.items.map(x => row(x, g.k)).join('')}</span></span>`).join('')}</span>`;
}
/** R30: the approved take's open "needs you" checks, each named the way Publishing names every check, with the link to it in
 *  Studio: [{f, name, said, href}] ([] when none, or nothing is approved). platform 'tiktok': only the checks about what a TikTok
 *  post carries. The note on an approved take is Studio's "approval
 *  note", named with what changed. */
export function approvedNeeds(v, platform = '') {
  /* R40: on TikTok only what a TikTok post carries can hold it: never the title, the cover or the title check (NOT_ON_TIKTOK) */
  const t = approvedTake(v), fs = approvedChecks(v).filter(f => platform !== 'tiktok' || !NOT_ON_TIKTOK.checks.includes(f.check)); if (!t || !fs.length) return [];
  let st = []; try { st = ownLines(t, v) || []; } catch (e) { st = []; }
  const ownByClaim = new Map(st.filter(o => o.claimId).map(o => [o.claimId, o]));
  return fs.map(f => { const said = checkSaid(f);
    return { f, name: f.check === 'approved_before' ? `the approval note${said ? ` (${noStop(said)})` : ''}` : checkName(f, t, v, ownByClaim), said, href: `#/studio/${v.id}?take=${t.id}&finding=${f.id}` }; });
}
/** A reason put inside a sentence ("On hold: YouTube is not connected"): a leading ordinary word is lower-cased, a name never
 *  is (R20: "youtube is not connected"). */
export const inSentence = (s) => { s = String(s || ''); return /^(YouTube|TikTok|ElevenLabs|RICHARD|Tubeline)\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1); };
/* R71: the channel these Wave 1-7 pages work for, and where the rest is. ONE sentence on Setup, Studio, Publishing, Live and Plan:
 * since Wave 8 Tubeline posts to YouTube Shorts, TikTok and Instagram Reels (contracts ALL_PLACES) for many brands, while these
 * pages still work for the one channel from setup on YouTube Shorts and TikTok. The channel is its brand (brands.js homeBrand). */
export const scopeName = (doc) => homeBrand(doc)?.name || 'your channel';
export const scopeNote = (doc) => `This page is for ${scopeName(doc)} on ${CHANNEL_PLACES}. Instagram Reels, and every brand's own accounts, are on Brands and Approve.`;
/* R78: Today and Calendar always cover EVERY brand: picking a brand in the switcher opens that brand's own page (its day is there),
 * it never narrows Today or the Calendar, so their "You are in" chip says "All brands". ONE sentence says so: under the page title
 * on Today and the Calendar, and in the chip's name there. '' on every other page. */
export const ALL_BRANDS_PAGES = Object.freeze(['today', 'calendar']);
export const allBrandsNote = (hash = '') => {
  const id = String(hash).replace(/^#\/?/, '').split(/[/?]/)[0];
  return !ALL_BRANDS_PAGES.includes(id) ? '' : `${id === 'today' ? 'Today' : 'The Calendar'} always shows every brand. To see one brand’s day, open the brand from the switcher.`;
};
/** R71: what the connected YouTube channel is for (Settings > Connections and setup). "Tubeline will only ever upload here" was no
 *  longer true once Approve plans posts to other brands' channels: each brand posts only to its own accounts. */
export const onlyHereWords = (doc) => `Only ${homeBrand(doc) ? `${homeBrand(doc).name}'s` : 'this channel\'s'} videos are uploaded here; every other brand posts only to its own accounts.`;
/** "YouTube Shorts and TikTok" for a video (or a profile, or a list of platform keys). */
export const platformWords = (x) => { const l = Array.isArray(x) ? x : x?.platforms; const on = PLATFORMS.filter(p => (l?.length ? l : PLATFORMS).includes(p)); return (on.length ? on : PLATFORMS).map(p => PLATFORM_NAMES[p]).join(' and '); };

/* ---------- where a video goes and how long it runs: ONE source for every screen ---------- */
/** Has this video left Tubeline (booked on a platform, or posted)? Then where it went is a fact, not a target. */
export const isSent = (v) => ['scheduled', 'published'].includes(v?.stage);
/** The owner's current answer to "Where you post and how long", word for word as Settings shows it. */
export const answerWords = (doc) => formatLabel(doc?.profile || {});
/**
 * Where a video goes and how long it should run, the same on Overview, Publishing and Live (and what Studio's final checks
 * and the estimate before making takes already use):
 * - Not sent anywhere yet (an idea, a draft, queued, being made, ready to review, approved): the owner's CURRENT answer to
 *   "Where you post and how long" (profile.platforms, profile.lengthSec). When the answer changes, every screen changes with it.
 *   The copy saved on the video when it was made (video.platforms, video.lengthSec) is never shown for these.
 * - Scheduled or published: where it was really booked (its publish jobs) or posted (a YouTube video id or a live job), else
 *   its own record, and its own length.
 *   That is history, so when it is not what the owner's answer says now it is marked `older` and every screen says so.
 * {platforms, lengthSec, fromAnswer, older, lengthOff ('over' | 'under' | ''), takeSec, takeLabel}: takeSec/takeLabel = the
 *  approved take's real length, if any.
 */
export function videoTarget(doc, v) {
  const p = doc?.profile || {}, want = PLATFORMS.filter(x => (p.platforms?.length ? p.platforms : PLATFORMS).includes(x));
  const t = approvedTake(v), takeSec = t ? Math.round(takeSeconds(t)) : 0, takeLabel = t?.label || '';
  if (!isSent(v)) return { platforms: want, lengthSec: Number(p.lengthSec) || 45, fromAnswer: true, older: false, takeSec, takeLabel };
  /* SCHEMA 5: a job only books a platform once it was sent (a job still in review, cancelled or failed books nothing) */
  const js = (doc?.publishJobs || []).filter(j => j.videoId === v.id && JOB_BOOKED.includes(j.status));
  /* posted: only where there is a record of the post (a YouTube video id, or a live job); booked: where its jobs are */
  const posted = v.stage === 'published' ? PLATFORMS.filter(x => (x === 'youtube' && v.youtubeId) || js.some(j => (j.platform || 'youtube') === x && j.status === 'live')) : [];
  const jobs = js.map(j => j.platform || 'youtube');
  const list = posted.length ? posted : jobs.length ? jobs : v.platforms?.length ? v.platforms : PLATFORMS, platforms = PLATFORMS.filter(x => list.includes(x));
  const lengthSec = takeSec || Number(v.lengthSec) || 0;
  /* R29: the length drifts too (a 51 s record against a 30-second answer): outside the range Studio's length check allows for
   * the answer now (production-demo.js lengthRange, the same rule), it is 'over' or 'under' and every screen says so */
  let r = null; try { r = lengthRange(p, v); } catch { r = null; }
  const lengthOff = r && lengthSec ? (lengthSec > r.hi ? 'over' : lengthSec < r.lo ? 'under' : '') : '';
  return { platforms, lengthSec, fromAnswer: false, older: platforms.some(x => !want.includes(x)), lengthOff, takeSec, takeLabel };
}
/** A target length in seconds, in the words the queue rows use: "15 s target" (a 180 saved before round 16: "up to 180 s"). */
export const targetWords = (sec) => Number(sec) >= 180 ? 'up to 180 s' : `${Number(sec) || 45} s target`;
/** A booked or posted video that goes somewhere the owner's answer does not list: say it is an older setting. One whose length
 *  is outside what his answer now allows (R29): say it is longer or shorter than that answer. Empty otherwise. */
export function olderWords(doc, tg) {
  if (tg?.older) return `an older setting: your answer now is “${answerWords(doc)}”`;
  if (tg?.lengthOff) return `${tg.lengthOff === 'over' ? 'longer' : 'shorter'} than your answer now, “${answerWords(doc)}”`;
  return '';
}
/** One line: "TikTok · 15 s target · take A runs 49 s" (not sent yet) or "YouTube Shorts · 51 s" (booked or posted), with
 *  the older-setting note when it applies. Every screen that lists videos uses this, so they always agree. */
export function videoFormat(v, doc = store.get()) {
  /* R34: a sent video whose approved take still has a place to go (YouTube scheduled, TikTok not reviewed yet) names every place
   * it goes (sendTargets), not only the one booked so far: "YouTube Shorts · 49 s" hid the TikTok still to do on the same row */
  const tg = videoTarget(doc, v), where = platformWords(!tg.fromAnswer && approvedTake(v) ? sendTargets(doc, v) : tg.platforms);
  /* R28: a length he marked as fine in the final checks says so next to it, as Studio does, so "runs 49 s" against a 30 s
   * target never reads as an open problem on Publishing, Overview or Live */
  /* R29: with the reason he typed, as the approve dialog and the list of what goes out on his word give it */
  const at = approvedTake(v), lf = tg.takeSec ? (at?.findings || []).find(f => f.check === 'length' && f.severity !== 'info' && f.resolved && f.version === at.version) : null;
  const kept = lf ? `, length ${decisionWords(decisionParts(lf.resolution))}` : '';
  if (tg.fromAnswer) return `${where} · ${targetWords(tg.lengthSec)}${tg.takeSec ? ` · take ${tg.takeLabel} runs ${tg.takeSec} s${kept}` : ''}`;
  const o = olderWords(doc, tg);
  return `${where}${tg.lengthSec ? ` · ${tg.lengthSec} s` : ''}${o ? ` · ${o}` : ''}`;
}

/* ---------- times: the owner's time zone, counted in calendar days ---------- */
/** The owner's time zone in the words setup and Settings use: "US Central (Chicago)". A zone not on that list: its own name. */
export const zoneWords = (doc = store.get()) => { const z = tz(doc); return ZONE_NAMES[z] || String(z).replace(/_/g, ' '); };
/** R75: a time zone in plain words, for a non-developer: the setup list's name ("UK (London)"), else its place and region with the
 *  zone's everyday name when this browser knows it ("La Rioja (Argentina) · Argentina Standard Time"). Never a bare code. */
export function placeName(z) {
  const id = String(z || ''); if (ZONE_NAMES[id]) return ZONE_NAMES[id];
  const parts = id.split('/'), city = (parts[parts.length - 1] || id).replace(/_/g, ' '), region = parts.length > 2 ? parts[1].replace(/_/g, ' ') : parts.length > 1 ? parts[0] : '';
  let long = ''; try { long = new Intl.DateTimeFormat('en-US', { timeZone: id, timeZoneName: 'longGeneric' }).formatToParts(new Date()).find(x => x.type === 'timeZoneName')?.value || ''; } catch {}
  return `${city}${region && region !== city ? ` (${region})` : ''}${long && !/^GMT/.test(long) ? ` · ${long}` : ''}`;
}
const allZones = () => { try { return Intl.supportedValuesOf('timeZone'); } catch { return Object.keys(ZONE_NAMES); } };
/** R75: the places Settings > Your phone's clock offers, [{tz, words}]: with no search, the common places (the setup list) with the
 *  current one first; a search looks through every time zone by its plain name (city, country or region, or its everyday name). */
export function clockPlaces(cur, query = '') {
  const q = String(query || '').trim().toLowerCase(), seen = new Set(), out = [];
  const add = (z) => { if (!z || seen.has(z)) return; seen.add(z); out.push({ tz: z, words: placeName(z) }); };
  if (!q) { add(cur); Object.keys(ZONE_NAMES).forEach(add); return out; }
  const hit = (z) => `${placeName(z)} ${z.replace(/[_/]/g, ' ')}`.toLowerCase().includes(q);
  [...new Set([...Object.keys(ZONE_NAMES), ...allZones()])].filter(z => !/^Etc\//.test(z) && hit(z)).sort((x, y) => placeName(x).localeCompare(placeName(y))).forEach(add);
  return out;
}
/** R75: when an account was paused, on his phone's clock and saying so: "Sat, Dec 12, 4:28 PM your time (Chicago time)". Every
 *  screen that says "Paused since" uses this. */
export const pausedSince = (doc, a) => { const z = phoneTz(doc); return `${when(a?.paused?.at, doc, { timeZone: z })} your time (${brandTzWords(z)})`; };
/** R34: a line written by the publishing engine or the store names a time zone by its code ("America/Chicago"); every screen says
 *  it in the words setup and Settings use ("US Central (Chicago)"). For activity rows and toasts. */
const ZONE_CODE = /\b(?:Africa|America|Asia|Atlantic|Australia|Europe|Indian|Pacific)\/[A-Za-z_]+(?:\/[A-Za-z_]+)?\b/g;
export const plainZones = (s) => String(s ?? '').replace(ZONE_CODE, z => ZONE_NAMES[z] || z.replace(/_/g, ' '));
const ymdParts = (d, zone) => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d);
  const g = (t) => Number(f.find(x => x.type === t)?.value);
  return [g('year'), g('month'), g('day')];
};
/** Days since 1 Jan 1970 of the calendar date this moment falls on in the owner's time zone. */
export function dayNumber(d, doc = store.get()) {
  let zone = tz(doc); try { const [y, m, dd] = ymdParts(new Date(d), zone); return Math.round(Date.UTC(y, m - 1, dd) / DAY); }
  catch { zone = 'UTC'; const x = new Date(d); return Math.floor(x.getTime() / DAY); }
}
/** The moment a calendar day (dayNumber) starts in the owner's time zone. */
export function dayStart(n, doc = store.get()) {
  const zone = tz(doc), off = (t) => {   // how far the zone's clock is ahead of UTC at instant t
    try { const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(t));
      const g = (k) => Number(f.find(x => x.type === k)?.value); return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - Math.floor(t / 1000) * 1000; } catch { return 0; } };
  const guess = n * DAY; let t = guess - off(guess); t = guess - off(t); return new Date(t);
}
/**
 * "just now", "5 minutes ago", "3 hours ago", "yesterday", "2 days ago", "tomorrow", "in 2 days".
 * Under a day it counts whole minutes or hours, rounded down (never more time than really passed). From a day on it counts
 * CALENDAR days in the owner's time zone, so something from Saturday afternoon reads "2 days ago" all Monday, whatever the
 * hour, and a release on Wednesday reads "in 2 days" all Monday. (ui.js `rel` rounds 1.5 days up or down by the hour.)
 */
export function relTime(isoStr, doc = store.get()) {
  if (!isoStr) return 'never';
  const t = new Date(isoStr), now = Date.now(); if (Number.isNaN(t.getTime())) return '—';
  const s = (t - now) / 1000, a = Math.abs(s), past = s < 0, f = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  /* R26: a time stamped and shown in the same millisecond (a demo test finishing and the card repainting) is s === 0, which
   * read "in under a minute" ("Last working in under a minute"): this moment is "just now" too */
  if (a < 45) return s <= 0 ? 'just now' : 'in under a minute';
  if (a < 3600) return f.format((past ? -1 : 1) * Math.max(1, Math.floor(a / 60)), 'minute');
  if (a < 86400) return f.format((past ? -1 : 1) * Math.floor(a / 3600), 'hour');
  const days = dayNumber(t, doc) - dayNumber(now, doc);
  return f.format(days || (past ? -1 : 1), 'day');
}
useRel((iso) => relTime(iso));     // ui.rel follows the same calendar-day rule on every screen
/**
 * R26: "just now" printed into a page goes stale while the page stays open (nothing repaints a card nobody touches). A time
 * put in with relSpan carries its own moment (data-rel-at) and its words are brought up to date every 30 seconds; only that
 * text changes, so nothing moves and focus stays put. aria-live="off": inside a polite live region (a connection card's
 * status line) a screen reader is not told "1 minute ago", "2 minutes ago"… as the minutes pass.
 */
export function relSpan(iso, doc = store.get()) { return `<span data-rel-at="${esc(iso)}" aria-live="off">${esc(relTime(iso, doc))}</span>`; }
/** R45: every relSpan on screen read again at the same moment, so two places showing one time (the top bar's "Numbers refreshed …"
 *  and Overview's Live card) can never say "just now" and "1 minute ago" at once: every 10 seconds, after every top-bar paint
 *  and after a page opens. Only text changes; nothing is saved. */
export function retickRel(root = document) {
  for (const n of root.querySelectorAll('[data-rel-at]')) { const w = relTime(n.dataset.relAt); if (n.textContent !== w) n.textContent = w; }
}
setInterval(() => retickRel(), 10e3);
addEventListener('hashchange', () => requestAnimationFrame(() => retickRel()));
/**
 * When a connection last worked and was last tested, said once. A test that works stamps both with the same moment, which
 * setup.js's line read twice ("Last working just now · last tested just now"); when the last test is when it last worked
 * (within a minute) this says "Last tested just now: it worked." Both only when they really differ ("Last working 5 minutes
 * ago · last tested 3 hours ago."). A moment a little ahead of this computer's clock (stamped by another computer) reads as
 * now, never "in under a minute". For a connected card; HTML ('' when neither time is known).
 */
export function connWhen(c, doc = store.get()) { return connWhenParts(c, doc).map(x => typeof x === 'string' ? esc(x) : relSpan(x.at, doc)).join(''); }
/** connWhen as plain words (RICHARD's cards). */
export function connWhenWords(c, doc = store.get()) { return connWhenParts(c, doc).map(x => typeof x === 'string' ? x : relTime(x.at, doc)).join(''); }
/* R48: the times said are what really happened in this workspace. Settings said "Last tested 3 hours ago: it worked" for the demo's
 * YouTube and TikTok minutes after the demo was entered (the 3 hours are the example data's made-up history), and kept saying it after
 * the simulated expired sign-in was put back. A demo connection's test time that no press of his (Connect, Reconnect or Test
 * connection: the activity list's own line) stands behind is said as the example data's; a simulated sign-in problem put back since
 * the last test is said too. Strings and {at} times, in order. */
function connWhenParts(c, doc) {
  const ms = (iso) => { const v = Date.parse(iso || ''); return Number.isFinite(v) ? Math.min(v, Date.now()) : null; };
  const ok = ms(c?.lastOkAt), test = ms(c?.lastTestAt), iso = (v) => ({ at: new Date(v).toISOString() });
  const p = c?.provider || Object.keys(doc?.connections || {}).find(k => doc.connections[k] === c) || '', au = doc?.audit || [];
  const lines = au.filter(e => e.target === p && /^connection\./.test(e.action || ''));
  /* his last press on this connection: setup.js simulateConnect writes "connection.testing" as him, then the result */
  const pressed = [...lines].reverse().find(e => e.action === 'connection.testing' && e.actor === 'owner');
  const pAt = pressed ? ms(pressed.at) : null;
  const example = doc?.mode === 'demo' && !!c?.demo && test != null && !(pAt != null && pAt <= test + 1e3 && test - pAt < 120e3);
  /* a simulated expired sign-in put back since then (Live's or Publishing's "Put it back": the system sets it connected again) */
  let back = null;
  for (let k = lines.length - 1; k > 0; k--) {
    const e = lines[k]; if (ms(e.at) != null && test != null && ms(e.at) <= test) break;
    if (e.actor === 'system' && e.action === 'connection.connected' && lines.slice(0, k).reverse().find(x => /^connection\.(expired|connected|testing)$/.test(x.action))?.action === 'connection.expired') { back = ms(e.at); break; }
  }
  const out = example ? ['Connected in the demo\'s example data, not by you. Not tested yet: Test connection tries it (demo).']
    : ok != null && test != null ? (Math.abs(ok - test) < 60e3 ? ['Last tested ', iso(test), ': it worked.'] : ['Last working ', iso(ok), ' · last tested ', iso(test), '.'])
    : ok != null ? ['Last working ', iso(ok), '.'] : test != null ? ['Last tested ', iso(test), '.'] : [];
  if (back != null) out.push(' The simulated expired sign-in was put back ', iso(back), ' (demo).');
  return out;
}
/** Row target and trailing label for a video in a queue list. */
export function videoRowLink(doc, v) { return isOpenDraft(v) ? { href: draftLink(doc, v), label: 'Continue this draft' } : { href: `#/studio/${v.id}`, label: '' }; }
/** "just now" / "3 hours ago" / "2 days ago": calendar days in the owner's time zone (relTime). */
export const ago = (t, doc) => relTime(t, doc || store.get());
/* the OLD guide's week (doc.plan), kept for old readers only. Wave 6: the Shorts plan's week is money.js planWeek (doc.shortsPlan). */
export function weekNow(doc) {
  const s = doc.plan?.start;
  if (!/^\d{4}-\d\d-\d\d$/.test(s || '')) return { n: 1, started: false, of: 10 };
  const start = new Date(s + 'T00:00:00'), n = Math.floor((Date.now() - start) / (7 * DAY)) + 1;
  return { n: Math.max(1, Math.min(10, n)), started: true, of: 10, over: n > 10, start };
}
export function latestRefresh(doc) {
  const all = doc.analytics || [], ch = all.filter(a => a.scope === 'channel');   // the channel pull is the refresh that matters
  const t = (ch.length ? ch : all).map(a => a.fetchedAt).filter(Boolean).sort().pop() || null;
  return { at: t, stale: !t || Date.now() - new Date(t) > STALE_MS, hold: numbersHold(doc) };
}
/* ---------- how fresh the Live numbers are (Wave 5) ----------
 * One answer for the top bar, Overview's Live card and RICHARD: the Live engine's own (live-demo.js freshness), in the same four
 * states Live shows: 'ok' (up to date), 'stale' (no successful refresh for more than a day), 'held' (not refreshing: a connection is
 * missing, expired or on another channel, shell.js numbersHold) and 'failed' (the last refresh failed, with its reason). Should the
 * engine not answer (not loaded yet), the same rules are read from the workspace itself. */
export const FRESH_WORDS = { ok: 'Up to date', stale: 'Out of date', held: 'Not refreshing', failed: 'Refresh failed', pending: 'Refreshing…' };   // R49: pending = the cause is gone and the refresh runs at once (live-demo.js FRESH_LABELS)
export function liveFreshness(doc) {
  let f = null; try { f = typeof LD.freshness === 'function' ? LD.freshness(doc) : null; } catch (e) { console.warn('Live engine: freshness', e); f = null; }
  const live = doc?.live || {}, hold = numbersHold(doc), lastOk = live.lastOkAt || latestRefresh0(doc);
  if (!f || typeof f !== 'object') {
    const key = hold ? 'held' : live.status === 'failed' ? 'failed' : !lastOk || Date.now() - Date.parse(lastOk) > STALE_MS ? 'stale' : 'ok';
    f = { state: key, why: key === 'held' ? hold.words : key === 'failed' ? live.error || '' : key === 'stale' ? (lastOk ? 'There has been no successful refresh for more than a day.' : 'No successful refresh yet.') : '' };
  }
  const st = String(f.state || f.status || f.key || 'ok');
  const key = /fail/.test(st) ? 'failed' : /held|not_?refresh|hold/.test(st) ? 'held' : /pending/.test(st) ? 'pending' : /out|stale/.test(st) ? 'stale' : 'ok';
  const kind = f.kind || f.chip?.kind || (key === 'ok' ? 'ok' : key === 'failed' ? 'bad' : key === 'pending' ? 'info' : 'warn');
  /* the engine's {state, words ("Not refreshing: YouTube is not connected"), reason, sentence (source · platform · dates · last
   * refresh)}: label is the short state, why the plain reason, words the engine's whole phrase */
  const why = f.why || f.reason || f.error || (key === 'stale' ? (f.lastOkAt ?? lastOk ? 'There has been no successful refresh for more than a day.' : 'No successful refresh yet.') : '');
  return { key, label: f.label || f.chip?.label || FRESH_WORDS[key], kind, why, words: f.words || FRESH_WORDS[key], sentence: f.sentence || '', detail: f.detail || '',
    fix: f.fix || null, lastOkAt: f.lastOkAt ?? lastOk ?? null, lastTryAt: f.lastTryAt ?? live.lastTryAt ?? null, hold, demo: doc?.mode === 'demo' };
}
/* the newest channel pull, without numbersHold (latestRefresh calls it): the refresh time when the workspace has no Live record */
const latestRefresh0 = (doc) => (doc?.analytics || []).filter(a => a.scope === 'channel' && a.kind !== 'audience').map(a => a.fetchedAt).filter(Boolean).sort().pop() || null;
/** "Numbers up to date · refreshed 3 hours ago" for small places (the top bar); the state is the engine's. */
export function freshShort(doc, F = liveFreshness(doc)) {
  if (!F.lastOkAt) return F.key === 'ok' ? 'Numbers: none yet' : `Numbers: ${F.label.toLowerCase()}`;
  return `Numbers ${F.key === 'ok' ? 'refreshed' : 'last refreshed'} ${relTime(F.lastOkAt, doc)}`;
}
/** freshShort as markup for the top bar: its time is a relSpan, read again with every other one on screen (retickRel). */
export function freshShortHtml(doc, F = liveFreshness(doc)) {
  if (!F.lastOkAt) return esc(freshShort(doc, F));
  return `Numbers ${F.key === 'ok' ? 'refreshed' : 'last refreshed'} ${relSpan(F.lastOkAt, doc)}`;
}
/** The newest channel snapshot (Live and Overview's Performance show it), or null. */
export const channelSnapshot = (doc) => (doc.analytics || []).filter(a => a.scope === 'channel' && a.kind !== 'audience').sort((a, b) => (a.fetchedAt < b.fetchedAt ? 1 : -1))[0] || null;
/** R49: what a 28-day channel number is compared with ("Up 862% on the 28 days before"), so a big percentage is never shown without
 *  its starting number: {from, to, shorts (how many Shorts went out in those days), viewsPrev, words ("The 28 days before were Oct 16
 *  to Nov 12: 4,690 views, from the 4 Shorts that went out then."), before(k) (the number for metric k in those days, formatted as
 *  Live formats it, '' when none)} or null. ONE answer for Overview's Live card and Live's channel card. Pure. */
const PREV_OF = { views: 'viewsPrev', subscribersGained: 'subscribersPrev', avgViewPct: 'avgViewPctPrev', watchHours: 'watchHoursPrev' };
export function prevPeriod(doc, snap) {
  const m = snap?.metrics; if (!m?.prevFrom || !m.prevTo) return null;
  const z = LD.zoneOf ? LD.zoneOf(doc) : undefined, day = (y) => LD.dayWords ? LD.dayWords(y) : y;
  const shorts = LD.ymdIn ? (doc?.videos || []).filter(v => v.publishedAt && LD.ymdIn(v.publishedAt, z) >= m.prevFrom && LD.ymdIn(v.publishedAt, z) <= m.prevTo).length : 0;
  const isN = (x) => x != null && Number.isFinite(Number(x));
  const before = (k) => { const pk = (LD.PREV_KEY || PREV_OF)[k], x = pk ? m[pk] : null; return isN(x) ? (LD.fmtValue ? LD.fmtValue(Number(x), k, 'youtube') : num(Number(x))) : ''; };
  const words = isN(m.viewsPrev) ? `The 28 days before were ${day(m.prevFrom)} to ${day(m.prevTo)}: ${num(Number(m.viewsPrev))} views${shorts ? `, from the ${shorts === 1 ? '1 Short' : `${shorts} Shorts`} that went out then` : ''}.` : '';
  return { from: m.prevFrom, to: m.prevTo, shorts, viewsPrev: isN(m.viewsPrev) ? Number(m.viewsPrev) : null, words, before };
}
const HOLD_WORDS = { not_connected: 'is not connected', skipped: 'is not connected', expired: 'sign-in expired', error: 'connection has a problem' };
const GONE_WORDS = { not_connected: 'was disconnected', skipped: 'was skipped', expired: 'sign-in expired', error: 'had a connection problem' };
/**
 * Why the channel numbers cannot refresh right now (R20), or null when they can: the place they come from (the snapshot's
 * platform) is not connected, its access expired, or its connection has a problem. Then "Up to date" would be false, so Live,
 * Overview and the top bar say the numbers are not refreshing and, when the log shows it, that they are from before the
 * connection stopped. Numbers you entered yourself need no connection. Being checked (a test or reconnect) is not a hold.
 * {provider, name, status, words: "YouTube is not connected", gone: "was disconnected", since, before}
 */
export function numbersHold(doc, snap = channelSnapshot(doc)) {
  if (!snap || snap.source === 'manual') return null;
  const list = snap.platform === 'all' ? PLATFORMS : [PLATFORMS.includes(snap.platform) ? snap.platform : 'youtube'];
  for (const p of list) {
    const c = doc.connections?.[p] || {}, st = c.status || CONN.NONE;
    /* R34: connected, but to another channel than the one these numbers are from ("Second Channel (demo)" connected, Pocket
     * Physics' numbers shown under it): they are not this channel's and cannot refresh, so "Up to date" would be false */
    const sc = p === 'youtube' ? snapChannel(snap) : null;
    if (st === CONN.OK && sc && sc.id && c.channelId && c.channelId !== sc.id) {
      const since = (doc.audit || []).filter(e => e.target === p && /^connection\.(connected|update)$/.test(e.action) && e.detail === c.account).map(e => e.at).sort().pop() || null;
      return { provider: p, name: PROVIDER_WORDS[p] || p, status: 'other', other: true, owner: sc.title, now: c.account || 'another channel',
        words: `${PROVIDER_WORDS[p] || p} is connected to ${c.account || 'another channel'}, not ${sc.title}`, gone: `was connected to ${c.account || 'another channel'}`, since, before: !!since && !!snap.fetchedAt && snap.fetchedAt <= since };
    }
    if (st === CONN.OK || st === CONN.TESTING) continue;
    const name = PROVIDER_WORDS[p] || p;
    const since = (doc.audit || []).filter(e => e.target === p && /^connection\.(not_connected|skipped|expired|error)$/.test(e.action)).map(e => e.at).sort().pop() || null;
    return { provider: p, name, status: st, words: `${name} ${HOLD_WORDS[st] || 'is not connected'}`, gone: GONE_WORDS[st] || 'was disconnected', since, before: !!since && !!snap.fetchedAt && snap.fetchedAt <= since };
  }
  return null;
}
/** R34: whose numbers a snapshot holds: {id, title}, from the snapshot itself; the demo's own snapshots saved before R34 have no
 *  channel on them and are the demo channel's. null when it is not recorded. */
export function snapChannel(snap) {
  if (!snap) return null;
  if (snap.channelId) return { id: snap.channelId, title: snap.account || 'another channel' };
  return snap.source === 'demo' ? { id: DEMO_CHANNEL.id, title: DEMO_CHANNEL.title } : null;
}
/** One sentence for a page showing the held numbers: "YouTube is not connected, so these numbers cannot refresh. They were last
 *  refreshed Mon 7 Dec, 1:12 pm (3 hours ago), before YouTube was disconnected (5 minutes ago)." */
export function holdParts(doc, h, snap = channelSnapshot(doc)) {
  if (!h) return ['', ''];
  const at = snap?.fetchedAt;
  if (h.other) return [`These are ${h.owner}'s numbers, and ${h.name} is now connected to ${h.now}, so they cannot refresh.`,
    `${at ? `They were last refreshed ${when(at, doc)} (${relTime(at, doc)}). ` : ''}Tubeline has no numbers for ${h.now}${doc.mode === 'demo' ? ' in the demo' : ' yet'}. These stay as they are until you connect ${h.owner} again.`];
  return [`${h.words}, so these numbers cannot refresh.`, `${at ? `They were last refreshed ${when(at, doc)} (${relTime(at, doc)})${h.before ? `, before ${h.name} ${h.gone} (${relTime(h.since, doc)})` : ''}. ` : ''}They stay as they are until you connect ${h.name} again.`];
}
export const holdSentence = (doc, h, snap) => holdParts(doc, h, snap).join(' ').trim();
/** The owner confirmed the connected YouTube channel is the one to upload to (same test as Setup and Settings). */
export const ytConfirmed = (doc) => { const y = doc.connections?.youtube; return !!y && y.status === CONN.OK && !!y.channelId && y.verifiedChannelId === y.channelId; };
/** R34: WHO confirmed the connected YouTube channel, from the activity list (the rule Publishing uses): {by: 'owner' (he pressed
 *  "Yes, this is my channel" in setup or Settings), 'example' (the demo's example data starts with it confirmed, and he has not
 *  confirmed it himself), 'unknown' (confirmed, no record of who) or '' (not confirmed), at}. Every screen that says the channel
 *  is confirmed says by whom, so "the channel you confirmed" is never said of the example data's mark. */
export function ytConfirmedBy(doc) {
  if (!ytConfirmed(doc)) return { by: '', at: null };
  const e = [...(doc.audit || [])].reverse().find(x => x.target === 'youtube' && /^connection\.(un)?verify$/.test(x.action || ''));
  if (e && e.action === 'connection.verify' && e.actor === 'owner') return { by: 'owner', at: e.at };
  return { by: doc.mode === 'demo' || doc.connections?.youtube?.demo ? 'example' : 'unknown', at: null };
}
/** R48: why the connected YouTube channel is not confirmed now, when it was cleared by a reconnect: {at, words} or null. Reconnecting
 *  (setup.js simulateConnect) clears the confirmation on purpose, because a new sign-in could be to another channel; after a
 *  reconnect following the simulated expired sign-in, the channel lost its "marked as the right channel" state and the top bar said
 *  "YouTube needs you" with no line saying why. Every screen that asks him to confirm it (Settings, Overview, the top bar, RICHARD)
 *  says this one reason. From the activity list: the "unverify" line written right after a successful connect. */
export function unconfirmedWhy(doc) {
  const y = doc?.connections?.youtube; if (!y || y.status !== CONN.OK || ytConfirmed(doc)) return null;
  const au = doc.audit || []; let k = -1;
  for (let i = au.length - 1; i >= 0; i--) if (au[i].target === 'youtube' && /^connection\.(un)?verify$/.test(au[i].action || '')) { k = i; break; }
  if (k < 1 || au[k].action !== 'connection.unverify') return null;
  const prev = au.slice(0, k).reverse().find(e => e.target === 'youtube' && /^connection\./.test(e.action || ''));
  if (!prev || prev.action !== 'connection.connected' || Math.abs(Date.parse(au[k].at) - Date.parse(prev.at)) > 5e3) return null;
  const acc = y.account || 'the connected channel';
  const say = (t) => `You reconnected YouTube ${t}, so the channel must be confirmed again: a new sign-in could be to another channel. Nothing uploads until you confirm ${acc} is yours.`;
  /* html: the time ticks with the clock (relSpan), for a page that stays open */
  return { at: au[k].at, words: say(relTime(au[k].at, doc)), html: esc(say('\u0000')).replace('\u0000', relSpan(au[k].at, doc)) };
}
/** The confirmed channel in a sentence: "Pocket Physics (demo), the channel you confirmed" or "…, marked as the right channel in
 *  the demo's example data (not by you)". */
export function confirmedChannelWords(doc) {
  const y = doc.connections?.youtube || {}, c = ytConfirmedBy(doc), acc = y.account || 'your channel';
  return c.by === 'owner' ? `${acc}, the channel you confirmed` : c.by === 'example' ? `${acc}, marked as the right channel in the demo's example data (not by you)` : c.by ? `${acc}, the confirmed channel` : acc;
}
/** Why nothing can go to YouTube right now, in plain words, or '' when uploads may go. Setup and Settings promise
 * "nothing uploads until you confirm it", so every upload status must agree with that.
 * Wave 4: with a video, its YouTube publish job is read too, so this says what Publishing says for that video: a job already
 * on YouTube (scheduled, uploaded privately, live, being sent) is held by nothing here (YouTube releases a scheduled video
 * itself), and a job Publishing holds gives its own reason (a different channel, automation paused…). Without a video: the
 * connection and the channel only, the same reasons Publishing's account items give. */
export function uploadHold(doc, v = null) {
  const y = doc.connections?.youtube, j = v ? jobFor(doc, v, 'youtube') : null;
  if (j && JOB_BOOKED.includes(j.status)) return '';
  if (!y || y.status !== CONN.OK) return y?.status === CONN.EXPIRED ? 'YouTube sign-in expired' : y?.status === CONN.ERROR ? 'YouTube connection has a problem' : 'YouTube is not connected';
  if (!ytConfirmed(doc)) return 'Channel not confirmed';
  return j ? jobHold(doc, j) : '';
}
/** Videos waiting to go out (scheduled or approved, not yet published). */
export const waitingUploads = (doc) => (doc.videos || []).filter(v => ['scheduled', 'approved'].includes(v.stage));
/** The soonest YouTube release (kept for older callers): from the publish jobs, else a video's own release time. */
export function nextUpload(doc) {
  const y = nextUploads(doc).find(u => u.p === 'youtube' && u.kind === 'scheduled');
  if (y) return { video: y.video, job: y.job, at: y.at, visibility: y.job?.visibility || 'private' };
  const now = Date.now(), list = (doc.videos || []).filter(v => v.stage === 'scheduled' && v.scheduledFor && new Date(v.scheduledFor) > now).sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor));
  const v = list[0]; if (!v) return null;
  const job = jobFor(doc, v, 'youtube');
  return { video: v, job, at: v.scheduledFor, visibility: job?.visibility || 'private' };
}

/* ---------- Wave 4: publish jobs (contracts SCHEMA 5), read the same way on every screen ----------
 * One job per video per platform (a new approved version makes a new one; a sent job stays as history). Overview, the top bar,
 * Studio's approved take and Settings > Automation read a job's state through these, so they say what Publishing says. */
/** A job's status in words, with its chip colour. */
export const PUB_WORDS = {
  review: ['In review, not sent', 'warn'], ready: ['Ready to send', 'info'], uploading: ['Uploading', 'info'], processing: ['Processing', 'info'],
  scheduled: ['Scheduled', 'ok'], live: ['Live', 'ok'], private_done: ['Uploaded privately', 'ok'], phone: ['Waiting for you to post it from your phone', 'warn'],
  failed: ['Failed', 'bad'], uncertain: ['Checking whether it arrived', 'warn'], missed: ['Missed', 'bad'], cancelled: ['Cancelled', 'idle'], held: ['On hold', 'warn']
};
/** Sent: the job left Tubeline (or is leaving), so it books its platform and nothing here holds it any more. */
const JOB_BOOKED = ['uploading', 'processing', 'scheduled', 'live', 'private_done', 'phone', 'uncertain'];
/** Things on Publishing that need the owner before anything else happens to that job. */
const JOB_PROBLEM = ['uncertain', 'failed', 'held', 'missed'];
const jobTime = (j) => j.updatedAt || j.createdAt || '';
/** The job that counts for a video on one platform: the one for the approved take and version if there is one, else the newest
 *  that is not cancelled. `v` is a video or a video id. */
export function jobFor(doc, v, p) {
  const id = typeof v === 'string' ? v : v?.id;
  const js = (doc?.publishJobs || []).filter(j => j.videoId === id && (j.platform || 'youtube') === p && j.status !== 'cancelled');
  if (!js.length) return null;
  const t = typeof v === 'object' ? approvedTake(v) : null, key = t ? `${id}:${p}:${t.id}:v${t.version}` : '';
  return (key && js.find(j => j.idempotencyKey === key)) || js.slice().sort((a, b) => (jobTime(a) < jobTime(b) ? 1 : -1))[0];
}
/** The places an approved take goes, for its "Review and send" links: where the video was meant to go when it was made
 *  (video.platforms; for a video not sent anywhere yet, the owner's answer now), plus any place a job was already sent to.
 *  Unlike videoTarget, a place still to do stays listed after another one was sent (YouTube scheduled, TikTok not yet). */
export function sendTargets(doc, v) {
  const booked = (doc?.publishJobs || []).filter(j => j.videoId === v?.id && [...JOB_BOOKED, 'live'].includes(j.status)).map(j => j.platform || 'youtube');
  const want = isSent(v) ? (v.platforms || []) : videoTarget(doc, v).platforms;
  const l = PLATFORMS.filter(p => want.includes(p) || booked.includes(p));
  return l.length ? l : videoTarget(doc, v).platforms;
}
/** Does this job send the take and version that is approved now? */
export const jobIsCurrent = (v, j) => { const t = approvedTake(v); return !!t && !!j && j.variantId === t.id && Number(j.version) === Number(t.version); };
/** R38: why the take and version an upload was set up for is no longer the approved one, from what really happened, in order
 *  (publish-demo.js approvalStory: the engine's warning, its "Live" entry and the review say the same). '' while it still is. */
export function approvalGoneWords(doc, j) { try { return PUB.approvalGone(doc, j) || ''; } catch (e) { console.warn('why the approval changed could not be read', e); return ''; } }
/** The unresolved blocking item that holds a job (Publishing's own reason), or null. */
const holdItem = (j) => (j?.reviewItems || []).find(r => r.severity === 'block' && !r.resolved && (r.kind === 'account' || r.kind === 'automation')) || null;
/** Why this job cannot be sent now, in Publishing's words ('' when nothing holds it): its own hold, else a different channel or
 *  account than the one it was set up for (wrong-channel protection; Publishing's review says the same once it has run). */
export function jobHold(doc, j) {
  if (!j || JOB_BOOKED.includes(j.status) || ['live', 'cancelled'].includes(j.status)) return '';
  if (j.status === 'held') return j.holdReason || holdItem(j)?.message || 'On hold';
  const c = doc.connections?.[j.platform || 'youtube'];
  if (c && c.status === CONN.OK && j.channelId && c.channelId && j.channelId !== c.channelId)
    return `This was set up for ${j.account || 'another account'}. ${PROVIDER_WORDS[j.platform] || 'It'} is now connected to ${c.account || 'a different one'}.`;
  return '';
}
/** Jobs Publishing holds because of the account (sign-in, the wrong channel or account, a channel not confirmed), for one
 *  platform. The top bar reads these, so its connection chips agree with Publishing. */
export function accountHolds(doc, p) {
  return (doc?.publishJobs || []).filter(j => (j.platform || 'youtube') === p && PUB_OPEN.includes(j.status)).map(j => {
    const it = j.status === 'held' ? holdItem(j) : null, why = jobHold(doc, j);
    return (it && it.kind === 'account') || (j.status !== 'held' && why) || (j.status === 'held' && !it && why) ? { job: j, why } : null;
  }).filter(Boolean);
}
/** Everything on Publishing that waits for the owner: problems first (not sure it arrived, failed, on hold, missed), then
 *  TikTok posts waiting to be posted from his phone. */
export function publishProblems(doc) {
  const rank = (j) => JOB_PROBLEM.includes(j.status) ? JOB_PROBLEM.indexOf(j.status) : 9;
  return (doc?.publishJobs || []).filter(j => (JOB_PROBLEM.includes(j.status) || j.status === 'phone') && (doc.videos || []).some(v => v.id === j.videoId))
    .sort((a, b) => rank(a) - rank(b) || (jobTime(a) < jobTime(b) ? 1 : -1));
}
/** Where the approved take stands on one platform, in short words for lists ("not reviewed yet", "2 items need you in its
 *  review", "ready to send", "on hold: …", "scheduled", …). Only a job for the approved take and version counts. */
/** R36: what the engine's one record (platformRecord) adds to a job's short words: how many copies reached YouTube, and any copy
 *  left behind ('' when it simply reached it once). */
function recMore(doc, j) { return copiesMore(PUB.platformRecord(doc, j.videoId).entries.find(x => x.jobId === j.id)); }
/** R37: the same counts as platformRecord's short words ("; 2 copies on YouTube; 1 copy YouTube could not process is still in
 *  YouTube Studio"), read from its own fields (copies, leftovers with their attempt and take), but saying which copy is which:
 *  "; 2 copies reached YouTube: the one from attempt 2, which YouTube processed, and the copy from attempt 1 that YouTube could
 *  not process (still in YouTube Studio)".
 *  Publishing names the copies the same way (attempt numbers). '' when it simply reached the platform once. */
export function copiesMore(rec) {
  if (!rec) return '';
  const P = (rec.platform || 'youtube') === 'tiktok' ? 'TikTok' : 'YouTube', left = rec.leftovers || [];
  const att = (xs) => xs.length === 1 ? `the copy from attempt ${xs[0].attempt}` : `the copies from attempts ${andWords(xs.map(x => String(x.attempt)))}`;
  const own = (x) => x.label === rec.name || (String(x.version) === String(rec.version) && !/^Take /.test(x.label || ''));
  const mine = left.filter(own), good = Math.max(0, (rec.copies || 0) - mine.length), out = [];
  const where = (xs) => `that YouTube could not process${xs.length === 1 ? ' is' : ' are'} still in YouTube Studio`;
  const last = Number(rec.job?.attempts) || 0, okAt = good === 1 && last && mine.every(x => Number(x.attempt) < last) ? last : 0;
  if (rec.copies > 1 && mine.length && good) out.push(`${rec.copies} copies reached ${P}: ${okAt ? `the one from attempt ${okAt}, which YouTube processed` : good === 1 ? 'this one' : `${good} it processed`}, and ${att(mine)} that YouTube could not process (still in YouTube Studio)`);
  else if (rec.copies > 1) out.push(`${rec.copies} copies on ${P}`);
  else if (mine.length) out.push(`${att(mine)} ${where(mine)}`);
  if (rec.copies > 1 && mine.length && !good) out.push(`${att(mine)} ${where(mine)}`);
  const older = new Map(); for (const x of left) if (!own(x)) older.set(x.label, [...(older.get(x.label) || []), x]);
  for (const [lab, xs] of older) out.push(`${lowFirst(lab)}: ${att(xs)} ${where(xs)}`);
  return out.length ? `; ${out.join('; ')}` : '';
}
/** R38: why the YouTube connection holds an approved take whose review is not opened yet, as a clause ('' when nothing holds
 *  it): the same three cases Publishing's line shows as "On hold" with its fix, so no screen says "Review and send" for a place
 *  Publishing shows on hold. {why, label} or null. TikTok's phone route needs no connection, so TikTok is never held here. */
export function connHoldNow(doc, p) {
  if (p !== 'youtube') return null;
  const c = doc?.connections?.youtube || {};
  if (c.status === CONN.EXPIRED) return { why: 'your YouTube sign-in has expired', label: 'Sign in again', fix: 'sign in again' };
  if (c.status !== CONN.OK) return { why: c.status === CONN.ERROR ? 'the YouTube connection has a problem' : 'YouTube is not connected', label: 'Reconnect YouTube', fix: 'connect YouTube again' };
  if (!ytConfirmed(doc)) return { why: `you have not confirmed ${c.account || 'the connected channel'} as the channel to upload to`, label: 'Confirm the channel', fix: 'confirm the channel' };
  return null;
}
export function jobStateWords(doc, v, p) {
  const j0 = jobFor(doc, v, p), j = jobIsCurrent(v, j0) ? j0 : null;
  if (!j) { const h = connHoldNow(doc, p); return h ? `on hold: ${h.why}, so nothing can be sent there yet` : 'not reviewed yet'; }
  if (j.status === 'held') return `on hold: ${inSentence(noStop(jobHold(doc, j)))}`;
  const open = PUB.needsYou(j, doc).length;   // R36: the one count every screen shows
  if (j.status === 'review') return open ? `${open} ${open === 1 ? 'item needs' : 'items need'} you in its review` : 'in review';
  const hold = jobHold(doc, j); if (hold) return `on hold: ${inSentence(noStop(hold))}`;
  /* R34: a sent one in the words Publishing and the lists use ("marked as posted from your phone", "scheduled for …, private
   * until then"), never a bare "live (demo)" for a TikTok post he made from his phone */
  if (OUT_NOW.includes(j.status)) return outShort(doc, j) + recMore(doc, j);   // R36: with the copies the record counts
  return (PUB_WORDS[j.status] || [j.status])[0].toLowerCase() + (j.demo && JOB_BOOKED.includes(j.status) ? ' (demo)' : '');
}
/** R38: where the APPROVED take and version stands on each place it goes, from the engine's one record and decision
 *  (publish-demo.js approvedPlaces, platformRecord, automationPlanFor, needsYou): [{p, name, state, entry, job, needs, words}].
 *  Studio's summary, Overview's cards, Uploads this week and Needs your attention read it, so a copy that was sent and failed is
 *  never called "not sent yet" or "sent only once you confirm it". state: 'done' (on the platform, or ready for his phone) |
 *  'going' (being sent, or being checked) | 'failed' (sent, and it failed: it goes again only when he presses Try again) |
 *  'missed' (the time passed with nothing sent) | 'auto' (automation has the YouTube upload) | 'todo' (his to review and send).
 *  needs: how many things in its open review need him (needsYou, the one count). words: the end of a sentence after the place's
 *  name ("version 1 was sent by you and failed: the upload did not arrive"; otherwise jobStateWords). */
export function approvedPlaceStates(doc, v) {
  const t = approvedTake(v); if (!t) return [];
  const tg = sendTargets(doc, v), pl = PUB.approvedPlaces(doc, v.id, tg), rec = PUB.platformRecord(doc, v.id).entries;
  return tg.map(p => {
    const es = rec.filter(e => e.platform === p && e.takeId === t.id && e.version === t.version && e.status !== 'cancelled'), e = es[es.length - 1] || null;
    const j0 = jobFor(doc, v, p), job = jobIsCurrent(v, j0) ? j0 : null;
    const state = pl.done.includes(p) ? 'done' : pl.going.includes(p) ? 'going' : e?.status === 'failed' ? 'failed' : e?.status === 'missed' ? 'missed'
      : p === 'youtube' && pl.autoYT ? 'auto' : 'todo';
    const needs = job && PUB_OPEN.includes(job.status) ? PUB.needsYou(job, doc).length : 0;
    const why = e ? noStop(String(e.statusWords || '').replace(/^(failed|missed)(: )?/, '')) : '';
    const words = state === 'failed' ? `version ${t.version} was sent ${e.whoWords} and failed${why ? `: ${inSentence(why)}` : ''}`
      : state === 'missed' ? `the time for version ${t.version} passed with nothing sent` : jobStateWords(doc, v, p);
    return { p, name: PLATFORM_NAMES[p], state, entry: e, job, needs, words };
  });
}
/** R38: one sentence for a place where the approved version was sent and failed, or was missed: what happened, and that nothing
 *  goes again on its own. '' for any other state. */
/** R38: what happens next to a place whose approved version was sent and failed (or whose time passed), as a sentence; ''. */
export const placeProblemNext = (x) => x?.state === 'missed' ? 'Tubeline never posts late on its own: decide on Publishing.'
  : x?.state === 'failed' ? 'It is not sent again until you press Try again on Publishing.' : '';
export function placeProblemWords(x) {
  if (!x || !['failed', 'missed'].includes(x.state)) return '';
  return `${x.name}: ${x.words}. ${placeProblemNext(x)}`;
}
/** Was this job (or this activity event) the work of automation? */
export const isAutoJob = (j) => !!j?.auto;
/** The next upload on each platform, from the publish jobs: [{p, name, kind, at, job, video, hold}] in PLATFORMS order;
 *  kind '' (and no job) when nothing is planned there.
 *  kind: 'moving' (being sent now), 'phone' (waiting for him to post it from his phone; `at` is his reminder time, if set),
 *  'scheduled' (on YouTube as Private; YouTube makes it public at `at`), 'planned' (not sent yet; a time is set in its review). */
export function nextUploads(doc, now = Date.now()) {
  const vOf = (j) => (doc.videos || []).find(v => v.id === j.videoId);
  return PLATFORMS.map(p => {
    const c = (doc.publishJobs || []).filter(j => (j.platform || 'youtube') === p && vOf(j)).map(j => {
      const future = j.publishAt && new Date(j.publishAt) > now;
      if (PUB_MOVING.includes(j.status) || j.status === 'uncertain') return { kind: 'moving', rank: 0, at: j.publishAt || j.sentAt || null, job: j };
      if (j.status === 'phone') return { kind: 'phone', rank: 1, at: j.publishAt || null, job: j };
      if (j.status === 'scheduled' && future) return { kind: 'scheduled', rank: 2, at: j.publishAt, job: j };
      if (PUB_OPEN.includes(j.status) && future) return { kind: 'planned', rank: 2, at: j.publishAt, job: j };
      return null;
    }).filter(Boolean).sort((a, b) => a.rank - b.rank || ((a.at || '') < (b.at || '') ? -1 : 1))[0];
    /* an older record with a release time and no job (before Wave 4) */
    const old = !c && p === 'youtube' ? (doc.videos || []).filter(v => v.stage === 'scheduled' && v.scheduledFor && new Date(v.scheduledFor) > now && !jobFor(doc, v, 'youtube')).sort((a, b) => (a.scheduledFor < b.scheduledFor ? -1 : 1))[0] : null;
    if (old) return { p, name: PLATFORM_NAMES[p], kind: 'scheduled', at: old.scheduledFor, job: null, video: old, hold: '' };
    if (!c) return { p, name: PLATFORM_NAMES[p], kind: '', at: null, job: null, video: null, hold: '' };
    return { p, name: PLATFORM_NAMES[p], kind: c.kind, at: c.at, job: c.job, video: vOf(c.job), hold: jobHold(doc, c.job) };
  });
}

/* ---------- R32: an upload already set up is described by its OWN take and version ----------
 * Approving a newer version (or another take) makes a new job; an upload already scheduled, uploaded or waiting for his phone
 * stays the earlier one, with its own title, description, cover and the lines that went out on his word. Overview's cards, the
 * Production queue, Uploads this week, Needs your attention and Studio's approve area read it through these, so none of them
 * shows the take approved now as if it were the one on YouTube or TikTok, or says "nothing is sent" while an earlier one is. */
/** TikTok's rule for apps it has not approved, in the words Publishing uses (docs/PROVIDERS.md 4b, TikTok's own pages). */
export const TIKTOK_APP_RULE = 'TikTok lets apps it has not approved post only as “Only you”, and only to private accounts.';
/** Statuses where something of this video left Tubeline, or waits for him to post it from his phone. */
const OUT_NOW = ['uploading', 'processing', 'scheduled', 'live', 'private_done', 'phone', 'uncertain'];
/** Statuses that still change by themselves or wait for him (a release to come, a send under way, his phone). */
const OUT_GOING = ['uploading', 'processing', 'scheduled', 'phone', 'uncertain'];
/** The take a publish job was set up for (null for a demo record with no take). */
export const jobTake = (v, j) => (j?.variantId && (v?.variants || []).find(t => t.id === j.variantId)) || null;
/** "Take A, version 2" for a job ('' for a demo record with no take). */
export const jobVersionWords = (v, j) => { const t = jobTake(v, j); return t ? `Take ${t.label}, version ${j.version}` : ''; };
/** An earlier upload named next to the take approved now: "Version 2" (the same take), "Take B, version 1" (another take). */
export function earlierName(v, j) {
  const t = jobTake(v, j), ap = approvedTake(v);
  return !t ? 'An earlier upload' : ap && ap.id === t.id ? `Version ${j.version}` : `Take ${t.label}, version ${j.version}`;
}
/** Where one sent job stands, as the end of a sentence that starts with its name ("Version 2 is scheduled on YouTube Shorts…"). */
export function outWords(doc, j) {
  const p = j.platform || 'youtube', name = PLATFORM_NAMES[p], D = j.demo ? ' (demo)' : '';
  switch (j.status) {
    case 'scheduled': return `is scheduled on ${name}${D}: private now, and YouTube makes it public by itself at ${when(j.publishAt, doc)}, ${zoneWords(doc)} time`;
    case 'live': return p === 'tiktok' ? (j.action === 'phone' ? 'was marked as posted on TikTok from your phone' : j.action === 'private_post' ? `is posted on TikTok as Only you${D}` : `is posted on TikTok${D}`) : `is live on ${name}${D}`;
    case 'private_done': return `is on ${name} as Private${D}${j.cancelledAt ? ': you kept it private' : ''}`;
    case 'phone': return 'is ready for you to post on TikTok from your phone (nothing was sent to TikTok)';
    case 'uploading': case 'processing': return `is being sent to ${name}${D}`;
    case 'uncertain': return `may have reached ${name}${D}: Tubeline is checking your channel`;
  }
  return `is ${(PUB_WORDS[j.status] || [j.status])[0].toLowerCase()}`;
}
/** The same in short words for lists ("scheduled for Tue, Dec 8, 9:00 AM, private until then"). */
export function outShort(doc, j) {
  const p = j.platform || 'youtube', D = j.demo ? ' (demo)' : '';
  switch (j.status) {
    case 'scheduled': return `scheduled for ${when(j.publishAt, doc)}, private until then${D}`;
    case 'live': return p === 'tiktok' && j.action === 'phone' ? 'marked as posted from your phone' : p === 'tiktok' && j.action === 'private_post' ? `posted as Only you${D}` : `live${D}`;
    case 'private_done': return `uploaded as Private${j.cancelledAt ? ', release cancelled by you' : ''}${D}`;
    case 'phone': return 'waiting for you to post it from your phone';
    case 'uploading': case 'processing': return `being sent now${D}`;
    case 'uncertain': return `checking whether it arrived${D}`;
  }
  return (PUB_WORDS[j.status] || [j.status])[0].toLowerCase();
}
/** Every upload of this video that left Tubeline or waits for his phone: [{j, p, cur, name, words, short, going}] in PLATFORMS
 *  order, newest first within a platform. cur: it is the take and version approved now. */
export function jobsOut(doc, v) {
  if (!v) return [];
  const recs = PUB.platformRecord(doc, v.id).entries;
  return (doc?.publishJobs || []).filter(j => j.videoId === v.id && OUT_NOW.includes(j.status))
    .sort((a, b) => PLATFORMS.indexOf(a.platform || 'youtube') - PLATFORMS.indexOf(b.platform || 'youtube') || (jobTime(a) < jobTime(b) ? 1 : -1))
    .map(j => { const cur = jobIsCurrent(v, j), st = uploadStory(j, v), rec = recs.find(e => e.jobId === j.id) || null;
      /* R35: how many times it reached the platform, and any copy YouTube could not process that is still there ('' when it
       * simply reached it once), so no list reads as if one clean copy went out. R36: the short words carry it too, from the
       * engine's one record (platformRecord), so Overview's queue and Studio's lines never say only "uploaded as Private" */
      const more = copiesMore(rec);
      return { j, p: j.platform || 'youtube', cur, rec, name: cur ? '' : earlierName(v, j), words: outWords(doc, j), short: outShort(doc, j) + more, going: OUT_GOING.includes(j.status), story: st && !st.clean ? st.words : '' }; });
}
/** Uploads of an earlier version or another take (not the one approved now; demo records with no take left out). */
export const earlierOut = (doc, v) => jobsOut(doc, v).filter(x => !x.cur && jobTake(v, x.j));
/** One sentence per earlier upload: "Version 2 is scheduled on YouTube Shorts: …". */
export const earlierSentences = (doc, v) => earlierOut(doc, v).map(x => `${x.name} ${x.words}.${x.story ? ` ${x.story}` : ''}`);
/** Something of this video still changes by itself or waits for him (Overview keeps it in the Production queue). */
/* R49: a place its approved version is still to go to (approvedPlaceStates, the one answer "Your next step", Next upload and Needs your
 * attention read) keeps it in the queue too, before any job exists there: the Moon Short went public on YouTube with its TikTok post
 * still to review, and it left the Production queue while the next step and Next upload both said its TikTok was still to review. */
export const stillGoing = (doc, v) => (doc?.publishJobs || []).some(j => j.videoId === v?.id && [...OUT_GOING, ...PUB_OPEN, 'failed', 'missed'].includes(j.status))
  || approvedPlaceStates(doc, v).some(x => x.state !== 'done');
/** One line per place, for lists: "YouTube Shorts: version 4: not reviewed yet; version 2: scheduled for …, private until then".
 *  The approved version first (in Publishing's words), then every earlier upload there. Places come from sendTargets, plus any
 *  place an upload went; with nothing approved, only places where something went. */
export function placeLines(doc, v) {
  const out = jobsOut(doc, v), t = approvedTake(v);
  const ps = PLATFORMS.filter(p => (t && sendTargets(doc, v).includes(p)) || out.some(x => x.p === p));
  return ps.map(p => {
    const mine = out.filter(x => x.p === p), cur = mine.find(x => x.cur), old = mine.filter(x => !x.cur), tag = old.length && t ? `version ${t.version}: ` : '';
    const parts = [];
    if (t) parts.push(tag + (cur ? cur.short : jobStateWords(doc, v, p)));
    for (const o of old) parts.push(`${jobTake(v, o.j) ? lowFirst(o.name) + ': ' : ''}${o.short}`);
    return { p, words: `${PLATFORM_NAMES[p]}: ${parts.join('; ') || 'nothing set up'}`, going: mine.some(x => x.going) };
  });
}
/** The cover next to a publish job: the take's own cover as it was for that version, drawn by the player as Studio draws it.
 *  The cover is drawn from its cover text (and the title, when it has none): if either changed after that version, the earlier
 *  cover is not kept, and a labelled tile says so instead of showing the newer one. A demo record has the placeholder. */
export function jobCover(v, j, cls = '', tile = '') {
  if (!j || jobIsCurrent(v, j)) return videoCover(v, cls, tile);
  const t = jobTake(v, j); if (!t) return decorThumb(v?.thumb, v?.title || '', cls, tile);
  const ver = Number(j.version), later = (t.history || []).filter(h => Number(h.version) > ver);
  const known = Number(t.version) === ver || later.some(h => Number(h.version) === ver + 1);
  const changed = !known || later.some(h => /cover text/.test(h.what || '') || (!String(t.thumbnail?.text || '').trim() && /\btitle\b/.test(h.what || '')));
  if (!changed) return `<span class="thumb cover ${esc(cls)}" aria-hidden="true">${thumbnailSvg(t).replace(/ role="img"/, '').replace(/ aria-label="[^"]*"/, ' focusable="false"')}</span>`;
  return decorThumb('', '', cls).replace('<span>No cover yet</span>', `<span>Cover of version ${ver}: changed since, not kept</span>`);
}
/** Where a job's cover comes from, in words (next to the larger cover). */
export function jobCoverWords(v, j) {
  if (!j || jobIsCurrent(v, j)) return coverWords(v);
  const t = jobTake(v, j); if (!t) return 'Placeholder, not a real cover: this demo video has no takes in Tubeline';
  return `Cover of take ${t.label}, version ${j.version}, as it was sent`;
}
/** What went out on his word with one sent job, read from the job's own review as it stood when it was sent (sent jobs are frozen):
 *  the lines he wrote (with what he decided, here or in Studio), the Studio checks he let through, and what was still open to
 *  look at. {N, L, label, items, looks, short} or null. For the version approved now, ownWords says it from the take itself. */
export function jobOnWord(doc, v, j) {
  if (!j) return null;
  const items = [], looks = [], reason = /\s(Your reason: “[\s\S]*”|No reason was kept\.)$/;
  /* R39: a TikTok post carries no title and no cover text (NOT_ON_TIKTOK): the review's items about them are not on his word there */
  const tt = (j.platform || 'youtube') === 'tiktok', tk = tt ? jobTake(v, j) : null;
  const offTT = (id, m) => tt && ((id.startsWith('own-') && /^The (title|cover text)\b/.test(m)) || id === 'title-same'
    || (id.startsWith('claims-') && NOT_ON_TIKTOK.checks.includes((tk?.findings || []).find(f => ('claims-' + f.id).slice(0, 80) === id)?.check)));
  for (const r of j.reviewItems || []) {
    const id = String(r.id || ''), m = String(r.message || '');
    if (offTT(id, m)) continue;
    if (id.startsWith('own-') && r.severity === 'block') {
      const main = m.replace(PUB.OWN_LINE, '').trim(), res = String(r.resolution || '');
      if (!r.resolved) items.push({ main, who: 'Not dealt with', note: '' });
      else if (/^Source: /.test(res)) items.push({ main, who: 'Source added by you on Publishing', note: `“${clipT(res.replace(/^Source: /, ''), 120)}”. Tubeline does not open it.` });
      else items.push({ main, who: 'Marked as fine by you on Publishing', note: `Your reason: “${clipT(res, 160)}”` });
    } else if (id.startsWith('own-') && r.severity === 'info') {
      const k = [' You wrote this line. ', ' You dealt with it in Studio', ' You added a source'].map(s => m.indexOf(s)).filter(i => i > 0).sort((a, b) => a - b)[0] ?? -1;
      const main = k > 0 ? m.slice(0, k) : m, rest = k > 0 ? m.slice(k).replace(/^ You wrote this line\. /, '').trim() : '';
      const d = /^You dealt with it in Studio: ([^.]*)\.\s*([\s\S]*)$/.exec(rest);
      items.push(/^You added a source/.test(rest) ? { main, who: 'Source added by you in Studio', note: 'Tubeline does not open it.' }
        : d ? { main, who: `${capFirst(d[1])} in Studio`, note: d[2] } : { main, who: 'Written by you', note: rest });
    } else if (id.startsWith('claims-') && r.severity === 'info') {
      const h = /^([^:]*? by you in Studio): ([\s\S]*)$/.exec(m); if (!h) continue;
      const rm = reason.exec(h[2]); items.push({ main: rm ? h[2].slice(0, rm.index) : h[2], who: h[1], note: rm ? rm[1] : '' });
    } else if (id.startsWith('claims-') && r.severity === 'warn') looks.push({ main: m.replace(/^To look at in Studio: /, ''), who: 'Still open when it was set up', note: '' });
    /* R40: the title another upload has, which he marked as fine once, in Studio or on Publishing (one decision for both) */
    else if (id === 'title-same' && r.severity === 'info' && r.resolved) items.push({ main: m, who: 'Marked as fine by you', note: r.resolution ? `Your reason: “${clipT(r.resolution, 160)}”` : 'No reason was kept.' });
    else if (r.canMarkFine && r.resolved) items.push({ main: m, who: 'Marked as fine by you on Publishing', note: `Your reason: “${clipT(r.resolution, 160)}”` });
  }
  const N = items.length, L = looks.length; if (!N && !L) return null;
  const label = N ? `${N} ${N === 1 ? 'thing' : 'things'} on your word` : '';
  /* R35: Overview puts "on your word:" before this, so it is not said twice ("on your word: 2 things on your word in version 1") */
  const short = [N ? `${N} ${N === 1 ? 'thing' : 'things'} in version ${j.version}` : '', L ? `${L} still open when it was set up` : ''].filter(Boolean).join('; ');
  return { N, L, label, items, looks, short };
}
/** jobOnWord as a block under a title (Overview's Next upload), in the same look as titleOwnHtml. '' when nothing. */
export function jobOnWordHtml(doc, v, j, cls = 'row-s', { level = 0 } = {}) {
  const o = jobOnWord(doc, v, j); if (!o) return '';
  const ver = jobVersionWords(v, j) || 'this upload';
  const groups = [o.N && { k: 'lines', head: `${o.N} ${o.N === 1 ? 'thing' : 'things'} on your word in ${ver}`, sub: `As they were when ${ver.replace(/^Take/, 'take')} was set up. Tubeline does not check facts you write.`, items: o.items },
    o.L && { k: 'looks', head: `${o.L} ${o.L === 1 ? 'thing' : 'things'} to look at, still open when it was set up`, sub: `${o.L === 1 ? 'It' : 'They'} did not stop it.`, items: o.looks }].filter(Boolean);
  const row = (x) => `<span class="own-line" role="listitem"><span class="own-main">${esc(x.main)}</span>${x.who ? `<span class="own-who"> · ${esc(x.who)}</span>` : ''}${x.note ? `<span class="own-note">${esc(x.note)}</span>` : ''}</span>`;
  const head = (g) => `<span class="own-h"${level ? ` role="heading" aria-level="${level}"` : ''}>${esc(g.head)}</span><span class="own-sub">${esc(g.sub)}</span>`;
  const chips = [o.label ? chip(o.label, 'warn') : '', o.L ? chip(`${o.L} left open`, 'warn') : ''].filter(Boolean).join(' ');
  return `<span class="${esc(cls)} own-title" style="display:block"><span class="own-chips">${chips}</span>${groups.map(g => `<span class="own-group own-${g.k}">${head(g)}<span class="own-items" role="list">${g.items.map(row).join('')}</span></span>`).join('')}</span>`;
}

/* ---------- R35: how many times an upload reached YouTube or TikTok, and the copies left behind ----------
 * Read from the job's own log, the way Publishing reads it (publishing.js uploadLog: the same log lines, written by
 * publish-demo.js stepUpload, stepUncertain, stepProcessing and store.js confirmSend, retryJob, reconcileJob). Studio and
 * Overview said only "version 1: uploaded as Private (demo)" after a retry had put a second copy on the channel, while
 * Publishing said "uploaded 2 times … the copy from attempt 2 … is still in your YouTube Studio list". Now every screen says the
 * same. A copy YouTube could not process stays in YouTube Studio: Tubeline never deletes it. A job set up again for a newer
 * version keeps its log, so the log is read in parts, one per take and version ("Set up for take A, version 2"). */
/** The visibility a copy was sent with, in words. */
const SENT_AS_WORDS = { publish: 'Public', schedule: 'Private, with a release time', upload_private: 'Private', private_post: 'Only you' };
/** The job's log in parts (one per take and version), each with its tries: [{label, version, sentAs, tries: [{n, sent, arrived
 *  (true|false|null), procFailed, sim}]}]. A phone job sends nothing, so it has no tries. */
export function uploadParts(j) { return PUB.uploadLog(j).parts; }   // R36: the engine's one reading of the log
/** One copy (or several) YouTube could not process, in one sentence: what it is, where it is, the visibility it was sent with,
 *  and what he may want to do. `label` ("Take C, version 1") is said first when given. Publishing's words (leftoverWords). */
function leftSentence(label, attempts, sentAs, demo) {
  const one = attempts.length === 1, it = one ? 'it' : 'them';
  const what = one ? `the copy from attempt ${attempts[0]} that YouTube could not process is` : `the copies from attempts ${andWords(attempts.map(String))} that YouTube could not process are`;
  return `${label ? `${label}: ${what}` : capFirst(what)} still in your YouTube Studio list${demo ? ' (simulated: nothing is really there)' : ''}, sent as ${SENT_AS_WORDS[sentAs] || 'Private'}. Tubeline does not delete ${it}: you may want to delete ${it} there.`;
}
/** How a job's file got there, for the take and version it is for now, plus every copy YouTube could not process (this job's
 *  earlier versions included): {clean (one send, one copy, nothing left behind), copies, sends, lost, unsure, count (a sentence,
 *  '' when clean: "Uploaded to YouTube 2 times (the file was sent 3 times; 1 did not arrive)."), left: [sentences], words (both)}.
 *  null for a phone job (nothing is sent). */
export function uploadStory(j, v = null) {
  if (!j || j.action === 'phone') return null;
  const parts = uploadParts(j), cur = parts[parts.length - 1], tries = cur.tries, P = PROVIDER_WORDS[j.platform || 'youtube'] || 'YouTube';
  const sends = tries.filter(x => x.sent).length, copies = tries.filter(x => x.arrived === true).length;
  const lost = tries.filter(x => x.sent && x.arrived === false).length, unsure = tries.filter(x => x.sent && x.arrived === null).length;
  const failedNow = tries.filter(x => x.arrived === true && x.procFailed);
  const clean = sends <= 1 && copies <= 1 && !failedNow.length;
  const head = copies === 1 ? `Reached ${P} once` : copies ? `Uploaded to ${P} ${copies} times` : unsure ? `Not known yet whether it reached ${P}` : `Did not reach ${P}`;
  const tail = [lost ? `${lost} did not arrive` : '', unsure ? `${unsure} not checked yet` : ''].filter(Boolean).join('; ');
  const count = clean || !sends ? '' : `${head}${sends > 1 || tail ? ` (the file was sent ${sends} ${sends === 1 ? 'time' : 'times'}${tail ? `; ${tail}` : ''})` : ''}.`;
  const left = [];
  if ((j.platform || 'youtube') === 'youtube') for (const p of parts) {
    const bad = p.tries.filter(x => x.arrived === true && x.procFailed); if (!bad.length) continue;
    const L = p.label || jobTake(v, j)?.label || '', ver = p.version || j.version;
    left.push(leftSentence(p === cur ? '' : (L ? `Take ${L}, version ${ver}` : `Version ${ver}`), bad.map(x => x.n), p.sentAs || j.action, !!j.demo || bad.some(x => x.sim)));
  }
  return { clean: clean && !left.length, copies, sends, lost, unsure, count, left, words: [count, ...left].filter(Boolean).join(' ') };
}
/** Every upload of this video on one platform (or all) whose file did not simply reach it once, or that left a copy YouTube could
 *  not process behind, failed and cancelled ones included: [{j, name ("Take C, version 1"), words}], newest first. */
export function uploadStories(doc, v, p = '') {
  if (!v) return [];
  return (doc?.publishJobs || []).filter(j => j.videoId === v.id && (!p || (j.platform || 'youtube') === p))
    .sort((a, b) => (jobTime(a) < jobTime(b) ? 1 : -1))
    .map(j => { const s = uploadStory(j, v); return s && !s.clean ? { j, name: jobVersionWords(v, j) || 'An earlier upload', words: s.words, story: s } : null; }).filter(Boolean);
}

/* ---------- R35: a release still to come while the approved take has new checks that need him ----------
 * The final checks can run again after a take is approved and sent (another upload went live with the same title, his answer
 * changed). Studio says "Approved, but 2 final checks need you"; a YouTube release already scheduled does not wait for that:
 * YouTube makes it public at its time. Every screen that shows such a release says so, and that taking back the approval does
 * not cancel it (store.js unapproveTake leaves publish jobs alone; only "Keep it private", store.js cancelJob, does). */
export function releaseWarn(doc, v) {
  const t = approvedTake(v); if (!t || !isTakeReady(t)) return null;
  const fs = openChecks(t); if (!fs.length) return null;
  const js = (doc?.publishJobs || []).filter(x => x.videoId === v.id && (x.platform || 'youtube') === 'youtube' && x.status === 'scheduled' && jobIsCurrent(v, x) && Date.parse(x.publishAt) > Date.now())
    .sort((a, b) => (a.publishAt < b.publishAt ? -1 : 1));
  const j = js[0]; if (!j) return null;
  const n = fs.length, at = `${when(j.publishAt, doc)}, ${zoneWords(doc)} time`;
  const release = `This goes public at ${at} unless you keep it private. Taking back the approval does not cancel the release: only “Keep it private” does (in Studio's Approve area, or on Publishing).`;
  return { job: j, n, at, release, checks: `Its final checks ran again after you approved it, and ${n === 1 ? 'one now needs' : `${n} now need`} you in Studio.`,
    words: `Its final checks ran again after you approved it, and ${n === 1 ? 'one now needs' : `${n} now need`} you in Studio. ${release}` };
}
/** A title as a list shows it, with the project named when another project carries the same title (R35: practice copies of the
 *  example all read “What If the Moon Disappeared Tonight?”): {title, tag ('' or "practice copy 2" / "project “…”")}. */
export function titleTag(doc, v, title = '') {
  const T = String(title || outTitle(v) || '').trim(); if (!v) return { title: T, tag: '' };
  const named = (o) => [outTitle(o), ...(doc?.publishJobs || []).filter(j => j.videoId === o.id).map(j => j.title)].map(x => String(x || '').trim());
  const clash = (doc?.videos || []).some(o => o.id !== v.id && named(o).includes(T));
  if (!clash) return { title: T, tag: '' };
  const copy = /\((practice copy \d+)\)\s*$/.exec(v.title || '')?.[1];
  return { title: T, tag: copy || (v.copyOf ? 'a practice copy' : v.title && v.title !== T ? `project “${v.title}”` : v.seed ? 'the example project' : `project “${v.title}”`) };
}
/** titleTag as words: “Title” (practice copy 2). */
export const taggedTitle = (doc, v, title = '') => { const x = titleTag(doc, v, title); return `“${x.title}”${x.tag ? ` (${x.tag})` : ''}`; };
/** The same without the quotes, for a link's own words or a screen reader's name. */
export const taggedPlain = (doc, v, title = '') => { const x = titleTag(doc, v, title); return `${x.title}${x.tag ? ` (${x.tag})` : ''}`; };
/** R35: which of YouTube's three questions this job answers with his standing answers from Settings, Automation (store.js
 *  standingFill logs them), and not with an answer he gave on Publishing after that: a Set of 'madeForKids' | 'synthetic' |
 *  'paidPlacement'. Publishing's sent record and review items say "your standing answer from Settings" for these. */
export function standingAnswered(j) {
  const out = new Set(), K = [['madeForKids', /Made for kids/], ['synthetic', /Altered or synthetic content/], ['paidPlacement', /Paid product placement/]];
  for (const l of j?.log || []) {
    const t = String(l?.text || '');
    if (/^Answered from your standing answers\b/.test(t)) { for (const [k, re] of K) if (re.test(t)) out.add(k); }
    else if (/^You changed /.test(t)) for (const [k] of K) if (new RegExp(`\\b${k}\\b`).test(t)) out.delete(k);
  }
  return out;
}

/* ---------- Wave 4: automation (Settings > Automation) ----------
 * The engine (publish-demo.js) is the one judge of automation's rules: the next free posting window and what pausing leaves
 * scheduled come straight from it, so Settings, Overview, Studio and the engine can never disagree. */
/** The publishing engine module (kept for older callers). */
export const publishEngine = () => PUB;
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** "5 pm", "9 am", "12 noon", "12 midnight". */
export const hourWords = (h) => { h = Number(h) || 0; return h === 0 ? '12 midnight' : h === 12 ? '12 noon' : h < 12 ? `${h} am` : `${h - 12} pm`; };
/** One posting window, named: "Tuesdays at 5 pm". */
export const windowWords = (w) => `${DAY_NAMES[Number(w?.day) || 0]}s at ${hourWords(w?.hour)}`;
/** The next free posting window for automation (ISO), or null when no window is set, the limit is 0 a week, or none is free in
 *  the next three weeks: the engine's own answer (publish-demo.js nextWindow), the one it schedules into. */
export function nextWindow(doc) {
  try { const r = PUB.nextWindow(doc); return r && !Number.isNaN(Date.parse(r)) ? r : null; }
  catch (e) { console.warn('next window could not be read from the engine', e); return null; }
}
/** What pausing leaves scheduled, in the engine's words: {n, line, jobs: [{jobId, videoId, title, publishAt, at, auto, demo}]}
 *  (publish-demo.js pauseWords). Only jobs of videos still in the workspace are listed. */
export function pausedLeft(doc) {
  let r = null; try { r = PUB.pauseWords(doc); } catch (e) { console.warn('what pausing leaves could not be read from the engine', e); }
  const jobs = (r?.jobs || []).filter(x => (doc.videos || []).some(v => v.id === x.videoId)), n = jobs.length;
  const line = n === (r?.n || 0) && r?.line ? r.line : n ? `${n === 1 ? '1 upload is' : `${n} uploads are`} already scheduled on YouTube and will still go public at ${n === 1 ? 'its time' : 'their times'} unless you cancel ${n === 1 ? 'it' : 'them'}.` : 'Nothing is scheduled on YouTube, so nothing will go public on its own.';
  return { n, line, jobs };
}
/** Automation's state in one place: {on, paused, stopped (YouTube is now connected to another channel than the one it was
 *  turned on for: the engine does nothing until he sorts it), active (on, not paused, not stopped), word ('Off' | 'On' |
 *  'Paused' | 'Stopped'), kind (chip), next (ISO or null), scheduled (YouTube uploads already scheduled to go public, soonest
 *  first)}. */
export function automationState(doc) {
  /* R36: one answer (publish-demo.js automationStatus), so every screen says the same state, reason and next window */
  const st = PUB.automationStatus(doc), a = doc.automation || {};
  const scheduled = (doc.publishJobs || []).filter(j => st.scheduled.some(x => x.jobId === j.id)).sort((x, y) => (x.publishAt < y.publishAt ? -1 : 1));
  return { on: st.state !== 'off', paused: st.state === 'paused', stopped: st.state === 'stopped', active: st.state === 'on', blocked: st.stop === 'connection' ? st.reason : '',
    word: st.word, kind: st.kind, next: st.nextWindow, scheduled, a, status: st };
}
/** R40: the week automation's weekly limit counts ("at most N Shorts going public a week", publish-demo.js capWords and
 *  windowPlan), so a screen can say why the limit and Overview's "Uploads this week" can show different numbers. The limit counts
 *  each YouTube Short going public, whoever set it up (two takes or versions of one video count twice); Uploads this week counts
 *  each video once, wherever it went (TikTok too). Read from the uploads as the engine reads them (publish-demo.js releases):
 *  scheduled, released, or on its way to a release; a time picked on a review not sent yet does not count; the demo's records
 *  with no upload by their own dates. This calendar week, Monday to Sunday in his time zone (as Uploads this week).
 *  {from, to, n, perWeek, rows: [{t, how ('out'|'going'), job, video, name, who}], videos (how many different videos)}. */
export function capWeek(doc, now = Date.now()) {
  const today = dayNumber(now, doc), mon = today - (((today + 3) % 7) + 7) % 7;   // day 0 (1 Jan 1970) was a Thursday
  const from = dayStart(mon, doc).getTime(), to = dayStart(mon + 7, doc).getTime(), inW = (t) => Number.isFinite(t) && t >= from && t < to;
  const P = (s) => Date.parse(s || ''), jobs = doc?.publishJobs || [], rows = [], GOING = ['uploading', 'processing', 'uncertain'];
  const vOf = (id) => (doc?.videos || []).find(x => x.id === id) || null;
  for (const j of jobs) {
    if ((j.platform || 'youtube') !== 'youtube') continue;
    let t = NaN, how = 'out';
    if (j.status === 'scheduled') t = P(j.publishAt);
    else if (j.status === 'live') t = P(j.action === 'schedule' && j.publishAt ? j.publishAt : j.doneAt || j.publishAt);
    else if (GOING.includes(j.status) && j.action === 'schedule') { t = P(j.publishAt); how = 'going'; }
    else if (GOING.includes(j.status) && j.action === 'publish') { t = P(j.sentAt || j.confirmedAt); how = 'going'; }
    if (!inW(t)) continue;
    const v = vOf(j.videoId), ti = j.title || v?.title || '', e = v ? PUB.platformRecord(doc, v.id).entries.find(x => x.jobId === j.id) : null, tk = jobTakeWords(doc, j);
    rows.push({ t, how, job: j, video: v, name: `${v ? PUB.rowName(v.title, ti) : `“${ti}”`}${tk ? `, ${tk}` : ''}`, who: e?.who === 'demo' || !j.variantId ? 'demo record' : `set up ${e?.whoWords || 'by you'}` });
  }
  for (const v of doc?.videos || []) {
    if (jobs.some(j => j.videoId === v.id)) continue;
    const t = v.stage === 'scheduled' ? P(v.scheduledFor) : v.stage === 'published' ? P(v.publishedAt) : NaN;
    if (inW(t)) rows.push({ t, how: 'out', job: null, video: v, name: `“${v.title}”`, who: v.demo ? 'demo record' : 'set up by you' });
  }
  rows.sort((a, b) => a.t - b.t);
  return { from, to, n: rows.length, perWeek: Number(doc?.automation?.perWeek) || 0, rows, videos: new Set(rows.map(r => r.video?.id || r.job?.videoId)).size };
}
/** R40: capWeek in words, for automation's status block (beside the next free window and the rules) while automation is on,
 *  paused or stopped: {words, short, n, videos, perWeek}, or null when nothing goes public on YouTube this week or no limit is set.
 *  It names every Short it counts, says that a video sent twice counts twice, and that the limit holds back only automation. */
export function capWeekWords(doc, now = Date.now()) {
  const c = capWeek(doc, now), per = c.perWeek; if (!c.n || per < 1) return null;
  const zone = tz(doc), dw = (t) => new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(t));
  const range = `${dw(c.from)} – ${dw(c.to - DAY / 2)}`, S = (n) => `${n} ${n === 1 ? 'Short goes' : 'Shorts go'}`;
  const room = c.n >= per ? 'so automation schedules no more Shorts this week' : `so automation may schedule ${per - c.n} more this week`;
  const head = `This week (${range}), ${S(c.n)} public on YouTube, and you allow ${per} a week, ${room}.`;
  const list = c.rows.map(r => `${r.name} (${when(new Date(r.t).toISOString(), doc)}${r.how === 'going' ? ', being sent now' : ''}, ${r.who})`).join('; ');
  /* a video sent more than once counts once for each upload */
  const per1 = new Map(); for (const r of c.rows) { const id = r.video?.id || r.job?.videoId; per1.set(id, [...(per1.get(id) || []), r]); }
  const twice = [...per1.values()].filter(rs => rs.length > 1).map(rs => `${rs[0].video ? `“${rs[0].video.title}”` : rs[0].name} counts ${rs.length === 2 ? 'twice' : `${rs.length} times`}`);
  const again = twice.length ? ` Each upload counts, so ${twice.join(' and ')}. Overview's “Uploads this week” counts each video once, wherever it went, so there these ${c.n} Shorts are ${c.videos === 1 ? '1 video' : `${c.videos} videos`}.` : '';
  const over = c.n > per ? ` That is more than ${per} because the limit holds back only automation: an upload you send yourself goes out whatever the limit says.` : '';
  return { n: c.n, videos: c.videos, perWeek: per, words: `${head} Counted: ${list}.${again}${over}`,
    short: `${head}${c.n > per ? ' The limit holds back only automation, not uploads you send yourself.' : ''}` };
}
/** R36: automation's status, drawn the same way wherever it is shown (Publishing's Automation card, Settings › Automation,
 *  Overview), from the one answer (publish-demo.js automationStatus): the state and why, the next window (only when on), what it
 *  waits on him for, the approved takes it leaves to him, every YouTube release still to come with who set it up, and the
 *  rules that apply now. keep(x): the markup of a "Keep it private" button for a scheduled release (or ''); compact leaves the
 *  rules out (Overview links to Settings for them). */
export function autoStatusHtml(doc, { keep = null, compact = false, k = 'auto', fix = null, inPage = null } = {}) {
  const s = PUB.automationStatus(doc), out = [];
  /* R40: on Settings › Automation itself, a sentence that sends him to "Settings, Automation" says where on this page instead, with a
   * button that goes there (the caller's inPage(text) returns that markup, or null to keep the sentence as it is) */
  const said = (t) => { const h = typeof inPage === 'function' ? inPage(t) : null; return h == null ? esc(t) : h; };
  /* R37: each row is named by its project (practice copies share a YouTube title), with the YouTube title beside it, and the take
   * and version it is about (two uploads of one project, or two copies with one title, are never two lines that read the same);
   * its reason is the plan's own sentence, whole. The link and the "Keep it private" button carry the same whole name, so no
   * two of them are announced alike. */
  const takeOf = (x) => {
    const j = x.jobId ? (doc.publishJobs || []).find(o => o.id === x.jobId) : null;
    if (j) return jobTakeWords(doc, j);   // a demo record has no take: its line says "demo record" already
    const t = approvedTake((doc.videos || []).find(o => o.id === x.videoId)); return t ? `take ${t.label}, version ${t.version}` : '';
  };
  const nameOf = (x) => { const tk = takeOf(x); return `${x.name || `“${x.title}”`}${tk ? `, ${tk}` : ''}`; };
  /* R38: the row's name and its reason are two parts, never one run-on line ("take A, version 1 Automation leaves this one to
   * you"): the name on its own line, a colon between them for a screen reader, the reason under it */
  const item = (x, words, extra = '') => `<li data-k="${esc(k)}-${esc(x.jobId || x.videoId)}"><div><a href="${esc(x.link)}">${esc(nameOf(x))}</a><span class="sr-only">:</span> <span class="small au-why">${said(words)}</span></div>${extra}</li>`;
  /* the keep button gets the row's whole name as its title (Publishing and Settings say "Keep it private: <title>" to a screen
   * reader); the YouTube title stays in youtubeTitle */
  const keepFor = (x) => keep ? keep({ ...x, label: nameOf(x), title: nameOf(x), youtubeTitle: x.title }) : '';
  /* R37: the way out is said once. The headline of a stopped automation already ends "(sign in again in Settings, Connections)":
   * those words become the link, instead of the same words again as a link after it. On the page the way out is on (Settings,
   * Automation, when paused), the caller's fix(s.fix) says what to press there instead of sending him to where he already is. */
  const here = s.fix && ['paused', 'stopped'].includes(s.state) && typeof fix === 'function' ? fix(s.fix) : null;
  let head = esc(s.headline);
  if (s.fix && ['paused', 'stopped'].includes(s.state) && here == null) {
    const at = s.headline.toLowerCase().indexOf(s.fix.label.toLowerCase()), link = (w) => `<a href="${esc(s.fix.href)}">${esc(w)}</a>`;
    head = at >= 0 ? `${esc(s.headline.slice(0, at))}${link(s.headline.slice(at, at + s.fix.label.length))}${esc(s.headline.slice(at + s.fix.label.length))}` : `${head} ${link(s.fix.label)}`;
  } else if (here) head = `${head} ${here}`;
  out.push(`<p class="small" data-k="${esc(k)}-head">${head}</p>`);
  if (s.state === 'on') out.push(`<p class="small" data-k="${esc(k)}-next">${esc(s.nextWords)}</p>`);
  /* R40: this week against the weekly limit, right under the next window: a window skipped because another Short holds its hour
   * may be in a week that is full anyway, and the limit counts differently from Overview's "Uploads this week" (capWeekWords) */
  if (s.state !== 'off') { const cw = capWeekWords(doc); if (cw) out.push(`<p class="small" data-k="${esc(k)}-week">${esc(compact ? cw.short : cw.words)}</p>`); }
  if (s.waiting.length) out.push(`<p class="small"><strong>Waiting for you (${s.waiting.length}):</strong></p><ul class="au-list" data-k="${esc(k)}-wait" aria-label="Automated uploads waiting for you">${s.waiting.map(w => item(w, w.reason)).join('')}</ul>`);
  /* R38: while paused, exactly the takes Resume hands to automation, each with the plan's own sentence (the one Overview, the
   * review screen and Studio show); a take it would not pick up is under "Approved, and left to you", with its own reason */
  if (s.resumes?.length) out.push(`<p class="small"><strong>Picked up when you resume it (${s.resumes.length}):</strong></p><ul class="au-list" data-k="${esc(k)}-picks" aria-label="Takes automation picks up when you resume it">${s.resumes.map(w => item(w, w.reason)).join('')}</ul>`);
  else if (s.state === 'paused') out.push(`<p class="small" data-k="${esc(k)}-picks">Nothing is picked up when you resume it: no approved take is waiting for automation.</p>`);
  if (s.skipped.length) out.push(`<p class="small"><strong>Approved, and left to you (${s.skipped.length}):</strong></p><ul class="au-list" data-k="${esc(k)}-skip" aria-label="Approved takes automation leaves to you">${s.skipped.map(w => item(w, w.reason)).join('')}</ul>`);
  if (s.scheduled.length) out.push(`<p class="small"><strong>Scheduled on YouTube (${s.scheduled.length}):</strong> ${esc(s.state === 'off' || s.state === 'on' ? '' : `${s.scheduled.length === 1 ? 'It still goes' : 'They still go'} public at ${s.scheduled.length === 1 ? 'its time' : 'their times'}: YouTube does that by itself. `)}To cancel a release, keep it private.</p><ul class="au-list" data-k="${esc(k)}-sched" aria-label="Uploads scheduled on YouTube">${s.scheduled.map(x => item(x, `goes public ${x.at} · ${x.whoLine}`, keepFor(x))).join('')}</ul>`);
  if (!compact && s.rules.length) out.push(`<p class="small"><strong>Rules that apply now:</strong></p><ul class="rs-facts small" data-k="${esc(k)}-rules">${s.rules.map(r => `<li>${said(r)}</li>`).join('')}</ul>`);
  if (s.state !== 'off') out.push(`<p class="xs faint">${s.state === 'on' ? (s.lastRunAt ? `Last ran ${esc(when(s.lastRunAt, doc))} (${esc(relTime(s.lastRunAt, doc))}). ` : 'It has not run yet. ') : ''}${esc(s.where)}</p>`);
  return out.join('');
}
/** Why nothing can be sent to YouTube now ('' when it can): the engine's own reason (automationStatus). */
export function autoConnBlock(doc) { const st = PUB.automationStatus(doc); return st.stop === 'connection' ? st.reason : ''; }
/** What to do about it, in a few words with where (the engine's own). */
export const autoConnFix = (doc) => PUB.automationStatus(doc).fix?.label || 'Open Settings, Connections';
/** Kept for older callers: the stopped headline is automationStatus's own now. */
export const AUTO_STOPPED = 'YouTube is now connected to a different channel from the one automation was turned on for, so it does nothing on its own. It never follows a change of channel: connect your channel again, or turn automation off and on again to use this one.';
/* R36: what automation does with one video is ONE answer, publish-demo.js automationPlanFor, which the engine decides with too.
 * These are its words for the callers that existed before; none of them writes its own sentence. */
/** Whether automation picks this approved video's YouTube upload up (now or on its next run). */
export function autoMayTake(doc, v) { return !!v && PUB.automationPlanFor(doc, v.id).picks; }
/** What automation does next with this approved video's YouTube Shorts upload, as {words, waits, code}; null when it will not pick
 *  it up (autoSkipWords says why). */
export function autoNext(doc, v) {
  /* R38: paused, a take Resume hands to automation (plan.resumes) is automation's too: its words say it waits for the resume */
  if (!v) return null; const p = PUB.automationPlanFor(doc, v.id); if (!p.picks && !p.resumes) return null;
  const cut = p.code === 'will_stage' && PUB.automationStatus(doc).stop === 'connection';
  return { waits: cut || !['will_send', 'will_stage', 'per_run'].includes(p.code), words: p.words, code: p.code };
}
/** Uploads automation has that wait on him (or on a free window), each with its reason: [{job, video, words}]. */
export function autoWaiting(doc) {
  return PUB.automationStatus(doc).waiting.map(w => ({ job: (doc.publishJobs || []).find(j => j.id === w.jobId), video: (doc.videos || []).find(v => v.id === w.videoId), words: w.reason }))
    .filter(x => x.job && x.video);
}
/** What automation does once take `takeId` is approved: {words, acts, code}, or null when automation is off or the video is not
 *  meant for YouTube. */
export function afterApproval(doc, v = null, takeId = '') {
  if (!v) return null;
  const p = PUB.automationPlanFor(doc, v.id, { approving: takeId || v.approvedVariantId || (v.variants || [])[0]?.id || '' });
  return ['none', 'off', 'no_youtube'].includes(p.code) ? null : { words: p.words, acts: p.picks, code: p.code };
}
/** afterApproval's sentence alone ('' when automation does nothing). */
export const afterApprovalWords = (doc, v = null, takeId = '') => afterApproval(doc, v, takeId)?.words || '';
/** Why automation leaves this APPROVED video's YouTube Shorts upload to him (paused, stopped, approved while paused or stopped,
 *  approved before it was turned on, set up before, his choice), or '' when it picks it up, is off, or the video is not meant
 *  for YouTube. */
export function autoSkipWords(doc, v) {
  if (!v || !approvedTake(v)) return '';
  const p = PUB.automationPlanFor(doc, v.id);
  return p.picks || p.resumes || ['none', 'off', 'no_youtube'].includes(p.code) ? '' : p.words;
}
/** A video with a take approved (or further along): its other takes no longer hold anything up. */
export const settled = (v) => ['approved', 'scheduled', 'published'].includes(v?.stage);
/** Stopped steps. `optional` = on a take of a video whose other take is approved: nothing waits on it any more. */
export function failedStages(doc) {
  const out = [];
  for (const v of doc.videos || []) for (const t of v.variants || []) for (const s of STAGES) {
    const st = t.stages?.[s]; if (st && (st.status === 'failed' || st.status === 'needs_you')) out.push({ video: v, take: t, stage: s, state: st, optional: settled(v) && v.approvedVariantId !== t.id });
  }
  return out;
}
/** Open blocking final checks on a take's current version (whether or not anything waits on them). */
export const openChecks = (t) => (t?.findings || []).filter(f => f.severity === 'block' && !f.resolved && f.version === t.version);
/** The other takes of a video, apart from the given ones, split into stopped and still being made. */
export function otherTakes(v, except = []) {
  const ids = new Set(except.map(t => t.id)), rest = (v.variants || []).filter(t => !ids.has(t.id) && !isTakeReady(t));
  const stopped = rest.filter(t => STAGES.some(s => ['failed', 'needs_you'].includes(t.stages?.[s]?.status)));
  return { stopped, making: rest.filter(t => !stopped.includes(t)) };
}
/** "1 stopped at Visuals · 1 still being made" (empty when nothing is left). */
export function othersWords(v, except = []) {
  const { stopped, making } = otherTakes(v, except), out = [];
  if (stopped.length) out.push(stopped.length === 1 ? `take ${stopped[0].label} stopped at ${STAGE_WORDS[STAGES.find(s => ['failed', 'needs_you'].includes(stopped[0].stages[s].status))].toLowerCase()}` : `takes ${takeWord(stopped)} stopped`);
  if (making.length) out.push(`${making.length === 1 ? `take ${making[0].label} is` : `takes ${takeWord(making)} are`} still being made`);
  return out.join(' · ');
}
/** Every stage of the take is done (same test as store.takeReady and Studio). */
export const isTakeReady = (t) => STAGES.every(s => t.stages?.[s]?.status === 'done');
/** Takes whose every stage is done, on videos waiting for review (not yet approved). */
export function readyTakes(doc) {
  const out = [];
  for (const v of doc.videos || []) if (v.stage === 'review' || (v.stage === 'producing' && (v.variants || []).some(isTakeReady))) {
    const ready = (v.variants || []).filter(isTakeReady); if (ready.length) out.push({ video: v, takes: ready });
  }
  return out;
}
/** Final checks that need the owner on a finished take: blocking, not dealt with, for the take's current version.
 *  - A take waiting for review: they stop it from being approved.
 *  - The APPROVED take (R17): its checks ran again after he approved it (for example his length answer changed) and found
 *    something new. It stays approved, but Studio says "needs you", so every other screen must say so too (`approved: true`).
 *  - The other takes of a video with an approved take: nothing waits on them, so they are left out. */
export function blockingChecks(doc) {
  const out = [];
  for (const v of doc.videos || []) for (const t of v.variants || []) {
    /* R35: an approved take that was already sent (scheduled, uploaded, live) counts too: Studio says it needs him, and a release
     * still to come goes public at its time whatever he decides (releaseWarn) */
    const approved = settled(v) && v.approvedVariantId === t.id;
    if (!isTakeReady(t) || (settled(v) && !approved)) continue;
    /* on the approved take, the note that says why it needs a fresh look ("You approved this take before this change…")
     * comes first: it is what every screen quotes */
    const open = openChecks(t).sort((a, b) => approved ? (b.check === 'approved_before') - (a.check === 'approved_before') : 0);
    if (open.length) out.push({ video: v, take: t, findings: open, approved });
  }
  return out;
}
/** The approved take's open "needs you" checks (empty when none, or when nothing is approved). */
export const approvedChecks = (v) => { const t = settled(v) ? approvedTake(v) : null; return t && isTakeReady(t) ? openChecks(t).sort((a, b) => (b.check === 'approved_before') - (a.check === 'approved_before')) : []; };
/** A finding's words for screens outside Studio (Overview, Needs your attention, Publishing).
 *  The note on an approved take (check 'approved_before', written by production-demo.js for Studio's final checks) says
 *  "…, below." and "New to look at, below: …". Outside Studio "below" points at nothing (R22: Overview said "the length against your answer, below." with
 *  nothing about length under it), so it says where those checks are: Studio's final checks, where the link goes. Only the
 *  note's own location words change; other findings can quote your words, which are never rewritten. "(below)" from older
 *  saved findings is dropped, as before. */
const IN_STUDIO = 'in Studio\'s final checks';
/* R23: the note names the change that made the checks run again. Up to R22 production-demo.js wrote "Your answer for where you
 * post and how long, in Settings, changed", but that answer is also changed on the setup summary (#/setup/format) and from
 * Research's "Change your answer" link, and Tubeline does not record where it was changed. So outside Studio the change is named
 * without a place, in the words Overview uses for that answer. Saved notes keep their words; only what is shown changes. */
const CHANGE_WORDS = [
  [/\byour answer for where you post and how long, in Settings, changed\b/gi, 'your answer to “Where you post and how long” changed'],
  [/\bwhere you post, in Settings, changed\b/gi, 'your answer to where you post changed']
];
const sameCase = (was, now) => /^[A-Z]/.test(was) ? now[0].toUpperCase() + now.slice(1) : now;
export const checkWords = (f) => {
  let s = String(f?.message || '').replace(/ \((?:see )?below\)/g, '');
  if (f?.check === 'approved_before') {
    s = s.replace(/, below:/g, ` ${IN_STUDIO}:`).replace(/, below(?=[.;,]|$)/g, `, listed ${IN_STUDIO}`);
    for (const [re, now] of CHANGE_WORDS) s = s.replace(re, (m) => sameCase(m, now));
  }
  /* a name is never lower-cased: production-demo.js lower-cases the first letter of a reason it puts after a colon ("before
   * this change: tubeline's final checks were updated"). Only that spot is mended, outside any quote, so words the owner wrote
   * are never touched. */
  s = s.replace(/(change: )(tubeline|richard|youtube|tiktok|elevenlabs)(?=['’]s\b|\s)/g, (m, a, w) => a + ({ tubeline: 'Tubeline', richard: 'RICHARD', youtube: 'YouTube', tiktok: 'TikTok', elevenlabs: 'ElevenLabs' })[w]);
  return s.replace(/\s+/g, ' ').trim();
};
/** Change requests that still need the owner, with the take they are about. A request whose changes were made into a new
 *  version is handled (being made, or done) and is not listed. Left: a written request nothing acted on yet ('open'), and one
 *  where a later version is finished and the owner can close it in Studio ('newer'). Each item has state, note and changed. */
export function openRequests(doc) {
  return (doc.feedback || []).filter(f => f.requestChanges && f.requestStatus !== 'done').map(f => {
    const v = (doc.videos || []).find(x => x.id === f.videoId), t = v?.variants.find(x => x.id === f.variantId);
    const st = v && t ? requestState(f, t) : null;
    return st && (st.state === 'open' || st.state === 'newer') ? { video: v, take: t, fb: f, ...st, ...requestParts(f) } : null;
  }).filter(Boolean);
}
/** Videos with an approved take that is not scheduled or published yet (it is reviewed and sent on Publishing). */
export const approvedWaiting = (doc) => (doc.videos || []).filter(v => v.stage === 'approved' && v.approvedVariantId)
  .map(v => ({ video: v, take: v.variants.find(t => t.id === v.approvedVariantId) })).filter(x => x.take);
/** Takes being made right now (some stage not done, none stopped). */
export function makingNow(doc) {
  const out = [];
  for (const v of doc.videos || []) if (['producing', 'review'].includes(v.stage)) {
    const going = (v.variants || []).filter(t => !isTakeReady(t) && !STAGES.some(s => ['failed', 'needs_you'].includes(t.stages?.[s]?.status)));
    if (going.length) out.push({ video: v, takes: going, done: (v.variants || []).reduce((n, t) => n + STAGES.filter(s => t.stages?.[s]?.status === 'done').length, 0), total: (v.variants || []).length * STAGES.length });
  }
  return out;
}
/** The example project (a seed draft) when the owner has not started its takes yet. */
export const seedDraft = (doc) => (doc.videos || []).find(v => v.seed && isOpenDraft(v) && !(v.variants || []).length) || null;
/** Providers that are not connected AND that some current work depends on. In the demo, narration uses the browser's
 * own voice, so ElevenLabs blocks nothing there. */
export function blockingProviders(doc) {
  const out = [], c = doc.connections || {};
  const voiceWork = doc.mode !== 'demo' && (doc.videos || []).some(v => ['producing', 'review'].includes(v.stage));
  /* R32: only an approved version not sent there yet waits on the connection. One already scheduled on YouTube needs nothing
   * (YouTube makes it public by itself), so it is not counted; where it goes is the same source every screen uses */
  const waiting = (p) => (doc.videos || []).filter(v => { const t = approvedTake(v); if (!t || !sendTargets(doc, v).includes(p)) return false;
    const j = jobFor(doc, v, p); return !(j && jobIsCurrent(v, j) && [...OUT_NOW, 'live'].includes(j.status)); }).length;
  if (c.elevenlabs && c.elevenlabs.status !== CONN.OK && voiceWork) out.push({ provider: 'elevenlabs', status: c.elevenlabs.status, why: 'Narration for takes in Studio needs a voice connection.' });
  const ny = waiting('youtube'), nt = waiting('tiktok');
  if (c.youtube && c.youtube.status !== CONN.OK && ny) out.push({ provider: 'youtube', status: c.youtube.status, why: `${ny} approved ${ny === 1 ? 'video is' : 'videos are'} waiting to be sent to YouTube Shorts, which needs your channel connected. Anything already scheduled there goes public at its time without it.` });
  /* TikTok: posting from his phone works without the connection (docs/PROVIDERS.md 4b), so it is said, not counted as blocking words */
  if (c.tiktok && c.tiktok.status !== CONN.OK && nt) out.push({ provider: 'tiktok', status: c.tiktok.status, why: `${nt} approved ${nt === 1 ? 'video is' : 'videos are'} not on TikTok yet. Posting from your phone works without connecting. Posting through TikTok needs your account connected, and ${TIKTOK_APP_RULE}` });
  return out;
}
/**
 * Does this connection need the owner? ONE answer for the top bar, the More sheet and Overview's "Needs your attention", so a
 * chip never says "needs you" where setup, Overview and Settings say nothing waits on it (R18).
 * - Expired or a problem: yes. Connected: only a YouTube channel that is not confirmed yet (nothing uploads until then).
 * - Not connected or skipped: when current work waits on it (blockingProviders); YouTube or TikTok when the owner posts there
 *   (his answer to "Where you post and how long"); ElevenLabs outside the demo (real narration needs it).
 * - In the demo, takes are read by this browser's own voice, so a skipped ElevenLabs needs nothing. Being checked: not yet.
 */
export function connNeedsYou(doc, c) {
  if (!c) return false;
  if (c.status === CONN.EXPIRED || c.status === CONN.ERROR) return true;
  /* connected: a YouTube channel not confirmed yet, or uploads Publishing holds because of the account (Wave 4: a job set up for
   * another channel or account), so the chip says what Publishing says */
  if (c.status === CONN.OK) return (c.provider === 'youtube' && !ytConfirmed(doc)) || (PLATFORMS.includes(c.provider) && accountHolds(doc, c.provider).length > 0);
  if (c.status === CONN.TESTING) return false;
  if (blockingProviders(doc).some(b => b.provider === c.provider)) return true;
  if (PLATFORMS.includes(c.provider)) return (doc.profile?.platforms?.length ? doc.profile.platforms : PLATFORMS).includes(c.provider);
  return doc.mode !== 'demo';
}
/** Things in Studio that need the owner: stopped steps, blocking final checks and open change requests. */
export const studioNeeds = (doc) => failedStages(doc).filter(f => !f.optional).length + blockingChecks(doc).length + openRequests(doc).length;
const takeWord = (list) => list.map(t => t.label).join(list.length === 2 ? ' and ' : ', ').replace(/, ([^,]*)$/, ' and $1');
const c0 = (doc) => doc.connections || {};
/** A sentence ender: a title that already ends a sentence ("…tonight?") gets no extra full stop. */
const endStop = (t) => { const s = String(t || '').trim(); return !s || /[.?!…”"]$/.test(s) ? s : s + '.'; };
const capFirst = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
const andWords = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
/** The FIRST setup is still open: setup has never been finished. While it is, connections are part of setup (the top bar
 *  shows "Setup in progress" and Overview leaves connection problems out). A setup started again after it was finished
 *  (Settings > Restart setup) is not this: the owner's connections and answers are already in use, so they show as usual (R25). */
export const firstSetupOpen = (doc) => !doc?.setup?.done && !finishedBefore(doc);
/* ---------- what needs the owner, in ONE set of words (R25) ----------
 * Overview shows each of these in one of two places: the red "Your next step" box (the most urgent) or a row under "Needs your
 * attention" (the rest). Which place depends on what else is going on: a setup started again used to take the red box, and
 * then the approved take's open checks moved to a row worded differently ("Take B is approved · 2 final checks need you",
 * no "nothing is uploaded"), and the other takes' leftovers ("take A has 1 final check open") were said in one place only.
 * So every item has exactly one title, one sentence and one button label, and Overview's next step uses the item as it is.
 *   key: what kind of thing ('setup', 'failed', 'check', 'request', 'review', 'approved', 'connect', 'confirm', 'numbers')
 *   about: which thing it is ('failed:<take>:<stage>', 'check:<take>', 'request:<feedback>', 'review:<video>',
 *          'approved:<video>', 'connect:<provider>', 'confirm:youtube', 'setup'), so Overview never lists one thing twice (R24)
 *   title, detail (whole sentences), link, label (the button or link words, the same in both places), kind, icon */
/* ---------- the weekly upload target: his answer, or the value it came filled in with (R28) ----------
 * "Goals and upload cadence" is one question with two parts. The uploads a week come filled in (2), so with the question not
 * answered Overview said "your target: 2 a week (your answer)" while the next step listed "goals and upload cadence" as missing.
 * The number is his answer once he answered that question (a main goal is saved with it, from the same form), saved a number
 * himself (setup, Settings, or a change RICHARD made that he confirmed), or it differs from the filled-in 2 (an older workspace
 * whose activity list no longer has the change). Otherwise it is the filled-in value, and every screen says so. */
const CADENCE_FILLED = 2;
export function cadenceOwn(doc) {
  const p = doc?.profile || {}, n = Number(p.cadencePerWeek) || 0;
  if (!n) return false;
  if (String(p.goal || '').trim()) return true;
  if ((doc.audit || []).some(e => e.action === 'profile.update' && e.actor !== 'system' && String(e.target || '').split(', ').includes('cadencePerWeek'))) return true;
  return n !== CADENCE_FILLED && finishedBefore(doc);
}
/** Where a filled-in weekly target came from, in words: "filled in for the made-up channel" (demo) or "filled in by Tubeline". */
export const cadenceFilledWords = (doc) => doc?.mode === 'demo' ? 'filled in for the made-up channel' : 'filled in by Tubeline';
/* Wave 6: the plan's upload steps say "your setup answer" only when this judge says the number is his (money.js paceFor) */
setPaceJudge((doc) => ({ own: cadenceOwn(doc), filledWords: cadenceFilledWords(doc) }));
/** A setup question in the "answers still missing" list: "Goals and upload cadence" with only the main goal left (the uploads
 *  a week saved by him) is named by the part that is left, so it never reads as if his saved number were missing. */
const missingWords = (doc, f) => f.k === 'goals' && cadenceOwn(doc) && partAnswer(doc.profile, 'goals') ? `${partAnswer(doc.profile, 'goals').left.toLowerCase()} (part of ${f.label.toLowerCase()})` : f.label.toLowerCase();
function setupItem(doc) {
  const st = setupStatus(store, doc);   // R71: the same judge as RICHARD's card and the top bar's chip
  if (!st) return null;
  const miss = st.miss;
  const missWords = miss.length ? `${st.missWords}: ${miss.length > 3 ? `${miss.slice(0, 3).map(f => missingWords(doc, f)).join(', ')}, and ${miss.length - 3} more` : andWords(miss.map(f => missingWords(doc, f)))}.` : '';
  /* R25: nothing in the workspace is locked while setup is open (every page and action works), so never say "unlock" */
  if (!finishedBefore(doc)) return { key: 'setup', about: 'setup', kind: 'warn', icon: 'alert', title: 'Finish setup with RICHARD', link: '#/setup', label: 'Finish setup with RICHARD',
    detail: miss.length ? `${missWords} Research, ideas and Studio's final checks use your answers.` : 'Your answers are in. Look them over on the last step of setup and press Finish setup. Every page already works in the meantime.' };
  return { key: 'setup', about: 'setup', kind: 'info', icon: 'info', title: 'You started setup again and have not finished it', link: '#/setup', label: 'Continue setup',
    detail: `${missWords ? missWords + ' ' : ''}Your answers are kept and still used, and every page works as before. Finish it when you like.` };
}
function failedItem(f) {
  const failed = f.state.status === 'failed', L = f.take.label, step = STAGE_WORDS[f.stage].toLowerCase();
  return { key: 'failed', about: `failed:${f.take.id}:${f.stage}`, kind: failed ? 'bad' : 'warn', icon: 'alert',
    title: failed ? `Take ${L} stopped at ${step}` : `Take ${L} needs you at the ${step} step`,
    detail: `${endStop(f.video.title)} ${endStop(f.state.error || 'This step needs you before the take can finish.')}${failed && !/retry/i.test(f.state.error || '') ? ' Retry runs only this step again; the rest of the take is kept.' : ''}`,
    link: `#/studio/${f.video.id}?take=${f.take.id}`, label: failed ? 'Retry it in Studio' : 'Open this take in Studio' };
}
function checkItem(b, doc) {
  const n = b.findings.length, L = b.take.label, need = n === 1 ? 'a final check needs you' : `${n} final checks need you`;
  const base = { key: 'check', about: `check:${b.take.id}`, kind: 'warn', icon: 'alert', link: `#/studio/${b.video.id}?take=${b.take.id}&finding=${b.findings[0].id}` };
  /* the approved take whose checks ran again after approval (R17): it stays approved, but Studio says it needs you.
   * R35: what of it is already out is said as it is: a YouTube release still to come goes public at its time unless he keeps it
   * private (taking back the approval does not cancel it), and one already uploaded or posted stays there. "Nothing is uploaded
   * or posted" was said of a take uploaded as Private. */
  if (b.approved) {
    const rw = releaseWarn(doc, b.video), all = jobsOut(doc, b.video).filter(x => x.cur && !(rw && x.j === rw.job));
    /* R39: one readied for his phone is not out, and a change of approval sends it back to review (the engine's own rule,
     * unreadiedByChange): never "neither does taking back the approval" about it */
    const out = all.filter(x => !PUB.unreadiedByChange(x.j)), ph = all.filter(x => PUB.unreadiedByChange(x.j));
    const outW = [out.length ? `${PUB.outHead(out)}: ${out.map(x => `${PLATFORM_NAMES[x.p]}: ${x.short}${x.story ? ` (${noStop(x.story)})` : ''}`).join('; ')}. Deciding here does not change ${out.length === 1 ? 'it' : 'them'}, and neither does taking back the approval.` : '',
      ...ph.map(x => `${PLATFORM_NAMES[x.p]}: ${x.short}. If you change this take or take back the approval, version ${x.j.version} for ${PLATFORM_NAMES[x.p]} ${PUB.unreadyAhead(x.j)}`)].filter(Boolean).join(' ');
    const tail = rw || all.length ? [rw ? rw.release : '', outW].filter(Boolean).join(' ') : 'Until you decide, it stays approved; nothing is uploaded or posted.';
    /* R36: a take already out everywhere it goes (nothing still to come) is not "approved, but N final checks need you": the checks
     * ran again after it went out, and they change nothing that is there; they matter only if it is sent again */
    const left = sendTargets(doc, b.video).filter(p => !out.some(x => x.p === p));
    if (!rw && out.length && !left.length && !ph.length) return { ...base, kind: 'info', label: 'Look at it in Studio',
      title: `Take ${L} is already out; ${n === 1 ? 'a final check' : `${n} final checks`} ran again since`,
      detail: `${endStop(b.video.title)} ${endStop(checkWords(b.findings[0]))} ${outW.replace(/ Deciding here does not change (it|them), and neither does taking back the approval\.$/, '')} ${n === 1 ? 'It changes' : 'They change'} nothing that is already out; ${n === 1 ? 'it matters' : 'they matter'} only if you send this take again.` };
    return { ...base, title: rw ? `Take ${L} is scheduled to go public, but ${need}` : `Take ${L} is approved, but ${need}`, label: 'Look at it in Studio', kind: rw ? 'bad' : 'warn',
      detail: `${endStop(b.video.title)} ${endStop(checkWords(b.findings[0]))} ${tail}` };
  }
  return b.approved
    ? null
    : { ...base, title: `Take ${L}: ${need} before approval`, label: 'Resolve it in Studio',
      detail: `${endStop(b.video.title)} ${endStop(checkWords(b.findings[0]))} Take ${L} cannot be approved until ${n === 1 ? 'this is' : 'they are'} dealt with.` };
}
function requestItem(r) {
  const L = r.take.label, said = r.note ? ` You wrote on version ${r.fb.version}: “${r.note.slice(0, 160)}${r.note.length > 160 ? '…' : ''}”` : '';
  const base = { key: 'request', about: `request:${r.fb.id}`, kind: 'warn', icon: 'studio', link: `#/studio/${r.video.id}?take=${r.take.id}` };
  return r.state === 'newer'
    ? { ...base, title: `Take ${L} has a new version: close your request?`, label: 'Check it in Studio',
      detail: `${endStop(r.video.title)}${said} Version ${r.version} is finished. If it covers your request, press Close request on it in Studio.` }
    : { ...base, title: `Your written request on take ${L} is open`, label: 'Open the take in Studio',
      detail: `${endStop(r.video.title)}${said} RICHARD's AI is not switched on to act on written notes. Make the change yourself with Request changes in Studio, or delete the request there.` };
}
function reviewItem(r, doc) {
  const sg = suggestFirst(r.video, doc), pick = sg.takeId && r.takes.find(t => t.id === sg.takeId), one = r.takes.length === 1;
  const chk = r.takes.map(t => [t, openChecks(t).length]).filter(([, n]) => n).map(([t, n]) => `take ${t.label} has ${n} final ${n === 1 ? 'check' : 'checks'} to resolve before approval`);
  const rest = othersWords(r.video, r.takes);
  return { key: 'review', about: `review:${r.video.id}`, kind: 'warn', icon: 'studio',
    title: `${one ? `Take ${r.takes[0].label} is` : `Takes ${takeWord(r.takes)} are`} ready to review`,
    detail: [endStop(r.video.title), pick ? endStop(sg.reason) : '', chk.length ? endStop(capFirst(andWords(chk))) : '',
      rest ? `${capFirst(rest.replace(' · ', '; '))}; you can watch ${one ? `take ${r.takes[0].label}` : `takes ${takeWord(r.takes)}`} now.` : '',
      'Give feedback, then approve the one you like. Approving does not send anything: you review it and confirm each upload on Publishing.'].filter(Boolean).join(' '),
    link: `#/studio/${r.video.id}${pick ? '?take=' + pick.id : ''}`, label: pick ? `Watch take ${pick.label} first` : 'Review the takes' };
}
/* Wave 4: an approved take is reviewed and sent on Publishing, one job per place he posts. The item says where each one stands
 * (not reviewed yet, what needs him, ready to send) in Publishing's words, and goes to the first one still to do. A platform
 * whose job for this version was sent (or has its own problem item above) is not repeated here; when every one is, no item. */
const SENT_OR_OWN = [...JOB_BOOKED, 'live', ...JOB_PROBLEM];
function approvedItem(a, doc) {
  const L = a.take.label, v = a.video;
  const per = sendTargets(doc, v).map(p => { const j = jobFor(doc, v, p); return { p, j: jobIsCurrent(v, j) ? j : null }; });
  const todo = per.filter(x => !(x.j && SENT_OR_OWN.includes(x.j.status)));
  if (!todo.length) return null;
  const where = todo.map(x => `${PLATFORM_NAMES[x.p]}: ${jobStateWords(doc, v, x.p)}`).join('; ');
  const ready = todo.every(x => x.j?.status === 'ready');
  /* the other takes may still have a stopped step or an open check: say so, and that nothing waits on them now */
  const left = (v.variants || []).filter(t => t.id !== a.take.id).map(t => { const f = failedStages({ videos: [{ ...v, variants: [t] }] })[0], n = isTakeReady(t) ? openChecks(t).length : 0;
    return f ? `take ${t.label} stopped at ${STAGE_WORDS[f.stage].toLowerCase()}` : n ? `take ${t.label} has ${n} final ${n === 1 ? 'check' : 'checks'} open` : ''; }).filter(Boolean);
  /* automation (when he turned it on) may send the YouTube Shorts upload by itself: say what it does next, in the words Studio
   * and Settings use, and that everything else still waits for him */
  const auto = todo.some(x => x.p === 'youtube') ? autoNext(doc, v) : null, others = todo.filter(x => x.p !== 'youtube').map(x => PLATFORM_NAMES[x.p]);
  /* once one place was sent (by him or by automation), the sentence is about the places still to do */
  const someSent = per.some(x => x.j && SENT_OR_OWN.includes(x.j.status));
  /* R32: an earlier version (or another take) already scheduled, uploaded or posted is named, with what approving this one does
   * not change, so "nothing is uploaded" is never said while one is */
  const early = earlierOut(doc, v), keep = early.some(x => x.j.status === 'scheduled');
  const skip = !auto && todo.some(x => x.p === 'youtube') ? autoSkipWords(doc, v) : '';
  /* R38: the upload automation's reason already names (the one that came first, with its schedule) is not named again here: the
   * next step said take A's schedule twice. What approving does not change is still said once, after the reason. */
  const cited = skip ? PUB.automationPlanFor(doc, v.id).earlierId || '' : '', shown = early.filter(x => x.j.id !== cited), one = early.length === 1;
  /* R44 (Wave 4 leftover): only a YouTube release still to come can be kept private. With a TikTok post among them, "They stay as
   * they are unless you keep it private" read as if the TikTok post could be kept private too: Tubeline does not schedule TikTok and a phone
   * post is his, in the TikTok app. So the YouTube one is named. */
  const keepW = !keep ? '' : one ? ' unless you keep it private on Publishing' : `; the one scheduled on YouTube Shorts still goes public at its time unless you keep it private on Publishing${early.some(x => x.p === 'tiktok') ? ` (a TikTok post is yours to change in the TikTok app: ${TIKTOK_NOT_SCHEDULED})` : ''}`;
  const earlyTail = early.length ? ` ${one ? (shown.length ? 'It stays' : 'That upload stays') : 'They stay'} as ${one ? 'it is' : 'they are'}${keepW}: version ${a.take.version} of take ${L} is a separate upload.` : '';
  const earlyWords = early.length && shown.length === early.length ? ` ${shown.map(x => `${x.name} ${x.words}.`).join(' ')}${earlyTail}` : shown.length ? ` ${shown.map(x => `${x.name} ${x.words}.`).join(' ')}` : '';
  const earlyAfter = early.length && shown.length < early.length ? earlyTail : '';
  const sendWords = auto ? `${auto.words}${others.length ? ` Nothing goes to ${others.join(' or ')} until you confirm it on Publishing.` : ''}`
    : skip ? skip.replace(/ Review and send (it|take \w+, version \d+) yourself on Publishing\.$/, '') + ` Version ${a.take.version} goes to ${todo.map(x => PLATFORM_NAMES[x.p]).join(' or ')} only once you confirm it on Publishing.`
    : someSent || early.length ? `Version ${a.take.version} goes to ${todo.map(x => PLATFORM_NAMES[x.p]).join(' or ')} only once you confirm it on Publishing.` : 'Nothing is uploaded or posted until you confirm it on Publishing.';
  /* R34: once one place was sent, the title names the places still to do ("Take A: TikTok still to review and send"), never the
   * whole video as if nothing had gone out */
  const left2 = todo.map(x => PLATFORM_NAMES[x.p]).join(' and ');
  /* R38: a place whose review is not opened yet and that the YouTube connection holds is "On hold" on Publishing, with the fix as
   * its button: the next step says the same and goes to the fix, never "Review and send" (connHoldNow, Publishing's three cases) */
  const held = todo.filter(x => !x.j && connHoldNow(doc, x.p)), hold = held.length ? connHoldNow(doc, held[0].p) : null;
  const title = hold ? `Take ${L} is approved: ${held.map(x => PLATFORM_NAMES[x.p]).join(' and ')} on hold`
    : someSent ? (ready ? `Take ${L}: ${left2} ready to send` : `Take ${L}: ${left2} still to review and send`) : ready ? `Take ${L} is ready to send` : `Take ${L} is approved: review and send it`;
  return { key: 'approved', about: `approved:${v.id}`, kind: hold ? 'warn' : ready ? 'info' : 'ok', icon: 'publishing', title,
    detail: `${endStop(v.title)} ${where}.${earlyWords} ${sendWords}${earlyAfter}${hold ? ` ${capFirst(hold.fix)} in Settings, Connections first.` : ''}${left.length ? ` Also in Studio: ${andWords(left)}. Nothing waits on ${left.length === 1 ? 'it' : 'them'} while take ${L} is approved; it matters only if you switch takes.` : ''}`,
    link: hold ? '#/settings/connections' : `#/publishing/${v.id}?p=${todo[0].p}`, label: hold ? hold.label : ready ? 'Send it on Publishing' : 'Review and send' };
}
/* Wave 4: a job on Publishing that needs him, each with a link to its review screen. Its own reason (the job's error or hold)
 * is quoted as Publishing shows it; the rest says what Tubeline does and does not do next. */
function publishItem(doc, j) {
  /* R37: a title another project shares (a practice copy of the example) is named with its project, whatever the status */
  const v = (doc.videos || []).find(x => x.id === j.videoId), name = PLATFORM_NAMES[j.platform] || 'YouTube Shorts', T = v ? uploadName(doc, v, j.title || outTitle(v)) : `“${j.title || ''}”`;
  const link = `#/publishing/${j.videoId}?p=${j.platform}`, demo = j.demo ? ' (demo)' : '', base = { key: 'publish', about: `publish:${j.id}`, icon: 'alert', link, platform: j.platform || 'youtube', what: `the ${name} upload of ${T}` };
  if (j.status === 'uncertain') return { ...base, kind: 'warn', title: `${name}: not sure the upload of ${T} arrived${demo}`,
    detail: `${endStop(j.error || 'The answer was lost after the file was sent.')} Tubeline checks your channel's latest uploads before anything else, so it is never sent twice. Retry stays off until then.`, label: 'Check it on Publishing' };
  /* R34: when the connection is why it cannot be retried, say so (the engine's own reason), and the connection item comes first */
  let refused = ''; try { refused = PUB.providerBlock(j, 'retry', doc) || ''; } catch { refused = ''; }
  if (j.status === 'failed') {
    /* R37: automation's own failed upload is said in the engine's one sentence (automationPlanFor 'auto_failed'), the words its
     * Automation cards, Studio and Publishing show; and a title another project shares is named with its project */
    let plan = null; try { plan = PUB.automationPlanFor(doc, j.videoId); } catch { plan = null; }
    const autoW = plan && plan.code === 'auto_failed' && plan.jobId === j.id ? plan.words : '';
    return { ...base, kind: 'bad', title: `${name}: ${autoW ? 'automation\'s upload of' : 'sending'} ${T} failed${demo}`,
      detail: autoW ? `${autoW}${refused ? ` Try again waits for that: ${endStop(plainZones(refused))}` : ''}`
        : `${endStop(j.error || 'The last step did not finish.')} ${refused ? `Retry waits for that: ${endStop(plainZones(refused))}` : 'Retry on Publishing runs the step that failed again.'}`, label: 'See what failed' };
  }
  if (j.status === 'held') return { ...base, kind: 'warn', title: `${name}: ${T} is on hold${demo}`,
    detail: `${endStop(j.holdReason || holdItem(j)?.message || 'Something in its review holds it.')} Nothing is sent until this is sorted.`, label: 'See why on Publishing' };
  if (j.status === 'missed') return { ...base, kind: 'bad', title: `${name}: the time for ${T} passed with nothing sent${demo}`,
    detail: `${j.error ? endStop(j.error) + ' ' : ''}Nothing runs while ${doc.mode === 'demo' ? 'this page' : 'your PC'} is off, and Tubeline never posts late on its own. Pick a new time, post it from your phone, or cancel it.`, label: 'Decide on Publishing' };
  if (j.status === 'phone') return { ...base, key: 'phone', kind: 'info', icon: 'publishing', title: `Post ${T} from your phone on TikTok${demo}`,
    detail: `Tubeline prepared the caption, the cover frame and the settings to pick${j.publishAt ? `, for ${when(j.publishAt, doc)} (${zoneWords(doc)} time, a reminder: ${TIKTOK_NOT_SCHEDULED})` : ''}. Post it in the TikTok app, then mark it as posted. Nothing was sent to TikTok.`, label: 'See what to post' };
  return null;
}
/** Everything that needs the owner, most urgent first, each in the words above. Each item links to the exact place. */
export function attention(doc) {
  const items = [];
  /* Wave 4: a send that went wrong or is held comes first: it is about a real upload */
  const pubs = publishProblems(doc).map(j => publishItem(doc, j)).filter(Boolean);
  /* R34: the cause before what it causes. A connection (an expired sign-in, a problem, not connected) or a channel not confirmed
   * that stops a failed or held upload is listed BEFORE that upload, with what it holds up: retrying first could not work. */
  const probs = pubs.filter(x => x.key === 'publish'), roots = connItems(doc).filter(it => probs.some(x => it.about === `connect:${x.platform}` || (it.about === 'confirm:youtube' && x.platform === 'youtube')));
  for (const it of roots) {
    const held = probs.filter(x => it.about === `connect:${x.platform}` || (it.about === 'confirm:youtube' && x.platform === 'youtube'));
    items.push({ ...it, root: true, detail: `${it.detail} Sort this out first: ${held.length === 1 ? `${held[0].what} waits on it` : `${held.length} uploads on Publishing wait on it`}. Nothing is sent there until then.` });
  }
  for (const p of probs) items.push(p);
  for (const f of failedStages(doc).filter(x => !x.optional)) items.push(failedItem(f));
  for (const b of blockingChecks(doc)) items.push(checkItem(b, doc));
  for (const r of openRequests(doc)) items.push(requestItem(r));
  for (const r of readyTakes(doc)) items.push(reviewItem(r, doc));
  /* an approved take whose checks need him is listed above as "approved, but … need you": one item per take, never a calm
   * "waiting" one as well */
  for (const a of approvedWaiting(doc)) if (!approvedChecks(a.video).length) { const it = approvedItem(a, doc); if (it) items.push(it); }
  /* Wave 4: a video already scheduled or published in one place can still be waiting for another (YouTube scheduled, TikTok not
   * sent yet): its approved take keeps its item for the places still to do */
  for (const v of (doc.videos || []).filter(x => isSent(x) && approvedTake(x) && !approvedChecks(x).length)) { const it = approvedItem({ video: v, take: approvedTake(v) }, doc); if (it) items.push(it); }
  for (const p of pubs.filter(x => x.key === 'phone')) items.push(p);
  /* R62: an open review that needs him (publish-demo.js needsYou, the count Publishing shows) for a take or version that is not the
   * approved one now: no approved-take item above speaks for it, so it is listed here in Publishing's own words */
  for (const it of staleReviewItems(doc)) items.push(it);
  for (const it of connItems(doc)) if (!roots.some(r => r.about === it.about)) items.push(it);
  /* Wave 5: from the Live engine's one answer (liveFreshness). A connection that holds the numbers is listed above as itself. */
  const F = liveFreshness(doc);
  if (F.key === 'failed') items.push({ key: 'numbers', about: 'numbers', kind: 'warn', icon: 'clock', title: 'The last refresh of your numbers failed', detail: `${F.why ? endStop(F.why) + ' ' : ''}${F.lastOkAt ? `The numbers on Live are from ${when(F.lastOkAt, doc)} (${relTime(F.lastOkAt, doc)}).` : 'There are no numbers yet.'}${F.demo ? ' Demo: nothing is fetched from YouTube or TikTok.' : ''}`, link: '#/live', label: 'Open Live' });
  else if (F.key === 'stale') items.push({ key: 'numbers', about: 'numbers', kind: 'warn', icon: 'clock', title: F.lastOkAt ? 'Your numbers are out of date' : 'No numbers yet', detail: F.lastOkAt ? `Last refreshed ${relTime(F.lastOkAt, doc)}. Numbers older than a day may have changed.` : 'Connect YouTube to see real numbers.', link: '#/live', label: 'Open Live' });
  /* setup: the first one leads Overview (its next step); one started again after it was finished is the least urgent */
  const su = setupItem(doc); if (su) items.push(su);
  return items;
}
/** R62: open reviews (review or ready) whose take and version are not the approved ones now, and that need him on Publishing
 *  (publish-demo.js needsYou, the one count every screen shows). An approved, current review is spoken for by the approved take's
 *  item ("TikTok: 1 item needs you in its review"); these would otherwise be on Publishing only. */
export function staleReviewItems(doc) {
  const out = [];
  for (const j of doc?.publishJobs || []) {
    if (!['review', 'ready'].includes(j.status)) continue;
    const v = (doc.videos || []).find(x => x.id === j.videoId); if (!v || jobIsCurrent(v, j)) continue;
    let needs = []; try { needs = PUB.needsYou(j, doc) || []; } catch { needs = []; }
    if (!needs.length) continue;
    const name = PLATFORM_NAMES[j.platform] || 'YouTube Shorts', T = uploadName(doc, v, j.title || outTitle(v)), n = needs.length;
    out.push({ key: 'publish', about: `publish:${j.id}`, kind: 'warn', icon: 'alert', platform: j.platform || 'youtube', what: `the ${name} upload of ${T}`,
      title: `${name}: the review of ${T} needs you${j.demo ? ' (demo)' : ''}`,
      detail: `${n} ${n === 1 ? 'item needs' : 'items need'} you in its review: ${endStop(needs[0].message)}${n > 1 ? ` And ${n - 1} more.` : ''} Nothing is sent until you deal with ${n === 1 ? 'it' : 'them'}.`,
      link: `#/publishing/${j.videoId}?p=${j.platform || 'youtube'}`, label: 'See it on Publishing' });
  }
  return out;
}
/** The connection items of attention(): one per connection that needs him, then "Confirm your YouTube channel". */
function connItems(doc) {
  const items = [];
  for (const [p, c] of Object.entries(doc.connections || {})) {
    /* only what really needs him (connNeedsYou, the same test as the top bar): a place he does not post to, or ElevenLabs in
     * the demo (takes use this browser's own voice, so nothing waits on it), is not listed. A connected YouTube channel that
     * is not confirmed has its own item below. */
    if (c.status === CONN.OK || !connNeedsYou(doc, { ...c, provider: c.provider || p })) continue;
    const blocking = blockingProviders(doc).find(b => b.provider === p), name = PROVIDER_WORDS[p] || p;
    const [w] = CONN_WORDS[c.status] || ['Not connected'];
    /* the channel numbers come from this connection: say they stopped refreshing (R20) */
    const held = numbersHold(doc)?.provider === p ? ` Your channel numbers on Live and Overview do not refresh until it is connected again.` : '';
    items.push({ key: 'connect', about: `connect:${p}`, kind: c.status === CONN.EXPIRED || c.status === CONN.ERROR ? 'bad' : 'warn', icon: 'plug', title: `${name}: ${w.toLowerCase()}`,
      detail: (blocking ? blocking.why : p === 'youtube' ? 'Needed to read your channel\'s numbers and to post your Shorts.' : p === 'tiktok' ? `Needed to read your public TikTok numbers and to post through TikTok. Posting from your phone works without it. ${capFirst(TIKTOK_APP_RULE)}` : doc.mode === 'demo' ? 'Needed for real narration. Demo takes use this browser\'s own voice.' : 'Needed for narration.') + (blocking || p !== 'youtube' || c.status === CONN.EXPIRED ? held : ''),
      link: '#/settings/connections', label: `${c.status === CONN.EXPIRED || c.status === CONN.ERROR ? 'Reconnect' : 'Connect'} ${name}` });
  }
  const y = c0(doc).youtube;
  if (y && y.status === CONN.OK && !ytConfirmed(doc)) {
    /* only videos whose YouTube upload is not sent yet wait on this: one already scheduled or uploaded is on YouTube (uploadHold) */
    const n = waitingUploads(doc).filter(v => uploadHold(doc, v)).length, acc = y.account || 'the connected channel';
    /* the uploads (or automation) were set up for another channel: confirming this one is not the only way out */
    const auto = doc.automation?.enabled && doc.automation.channelId && doc.automation.channelId !== y.channelId;
    const was = (doc.publishJobs || []).find(j => (j.platform || 'youtube') === 'youtube' && j.channelId && j.channelId !== y.channelId && j.account)?.account || '';
    const other = was ? ` Your uploads${auto ? ' and automation' : ''} were set up for ${was}. If that is your channel, reconnect it in Settings instead.` : '';
    items.push({ key: 'confirm', about: 'confirm:youtube', kind: 'warn', icon: 'plug', title: 'Confirm your YouTube channel',
      detail: `${unconfirmedWhy(doc)?.words || `Nothing uploads until you confirm ${acc} is the right channel.`}${n ? ` ${n} ${n === 1 ? 'video is' : 'videos are'} waiting to go out.` : ''}${other}`,
      link: '#/settings/connections', label: 'Confirm your channel' });
  }
  return items;
}
/** Connection chips. Before the first setup is finished they would claim connections the owner has not made, so show one
 *  neutral chip. A setup started again (R25) keeps the chips: the connections were made and are in use, and one that needs
 *  him must still say so here, as Overview does. */
export function healthHtml(doc, { compact = false } = {}) {
  if (firstSetupOpen(doc)) return `<a href="#/setup" class="chip-link" title="Connections are set up during setup">${chip(setupStatus(store, doc)?.chip || 'Setup in progress', 'idle')}</a>`;
  /* a place the owner does not post to (setup question 4) and never connected is left out, as on Overview */
  const want = doc.profile?.platforms || PLATFORMS;
  const conns = Object.values(doc.connections || {}).filter(c => !(PLATFORMS.includes(c.provider) && !want.includes(c.provider) && c.status !== CONN.OK));
  /* connected but not confirmed: Setup and Settings say nothing uploads yet, so the chip must not read as all good */
  const unconf = (c) => c.provider === 'youtube' && c.status === CONN.OK && !ytConfirmed(doc);
  /* amber or red only when the connection needs him (connNeedsYou, as on Overview); one nothing waits on is neutral, with why */
  /* Wave 4: uploads Publishing holds because of this account (set up for another channel or account): the chip says so, with
   * Publishing's own reason in its title */
  const held = (c) => c.status === CONN.OK && PLATFORMS.includes(c.provider) ? accountHolds(doc, c.provider) : [];
  const words = (c) => {
    if (unconf(c)) return ['Channel not confirmed', 'warn'];
    const h = held(c); if (h.length) return [h.length === 1 ? (c.provider === 'tiktok' ? 'Post on hold' : 'Upload on hold') : `${h.length} ${c.provider === 'tiktok' ? 'posts' : 'uploads'} on hold`, 'warn'];
    const [w, k] = CONN_WORDS[c.status] || ['Unknown', 'idle'];
    return [w, c.status === CONN.OK || connNeedsYou(doc, c) ? k : 'idle'];
  };
  const why = (c) => unconf(c) ? `. ${noStop(unconfirmedWhy(doc)?.words || 'Nothing uploads until you confirm it is the right channel')}` : held(c).length ? `. On Publishing: ${noStop(held(c)[0].why)}` : c.status === CONN.OK || connNeedsYou(doc, c) ? '' : c.provider === 'elevenlabs' && doc.mode === 'demo'
    ? '. Nothing waits on it: the demo reads takes with this browser\'s own voice' : '. Nothing waits on it right now';
  const full = conns.map(c => {
    const [w, k] = words(c);
    const h = held(c), href = h.length && !unconf(c) ? `#/publishing/${h[0].job.videoId}?p=${c.provider}` : '#/settings/connections';
    return `<a href="${href}" class="chip-link${compact ? ' hl-full' : ''}" title="${esc(PROVIDER_WORDS[c.provider] + ': ' + w + why(c))}">${chip(PROVIDER_WORDS[c.provider] + ' ' + w.toLowerCase(), k)}</a>`;
  }).join('');
  if (!compact) return full;
  /* Narrower top bars get one summary chip instead, so the channel name keeps its room. */
  const bad = conns.filter(c => connNeedsYou(doc, c));
  const calm = conns.filter(c => c.status !== CONN.OK && !bad.includes(c));   // not connected, but nothing waits on it
  const worst = bad.some(c => c.status === CONN.EXPIRED || c.status === CONN.ERROR) ? 'bad' : 'warn';
  const title = conns.map(c => PROVIDER_WORDS[c.provider] + ': ' + words(c)[0] + why(c)).join('; ');
  const SHORT = { skipped: 'skipped', not_connected: 'not connected', testing: 'checking…' };
  /* R46: one summary never counts different states as one: while YouTube was being connected (checking) and ElevenLabs was
   * skipped it said "2 not connected", though neither was "not connected". A connection being checked is said by name first (it
   * is what he just pressed); the rest are counted by their own state. */
  const busy = calm.filter(c => c.status === CONN.TESTING), rest = calm.filter(c => c.status !== CONN.TESTING);
  const byState = (list) => { const n = {}; for (const c of list) { const w = SHORT[c.status] || words(c)[0].toLowerCase(); n[w] = (n[w] || 0) + 1; } return Object.entries(n).map(([w, k]) => `${k} ${w}`).join(', '); };
  const sum = bad.length ? chip(bad.length === 1 ? `${PROVIDER_WORDS[bad[0].provider]} needs you` : `${bad.length} connections need you`, worst)
    : busy.length ? chip(busy.length === 1 ? `${PROVIDER_WORDS[busy[0].provider]}: checking…` : `${busy.length} being checked…`, 'idle')
    : rest.length === 1 ? chip(`${PROVIDER_WORDS[rest[0].provider]}: ${SHORT[rest[0].status] || words(rest[0])[0].toLowerCase()}`, 'idle')
    : rest.length ? chip(byState(rest), 'idle') : chip('All connected', 'ok');
  return full + `<a href="#/settings/connections" class="chip-link hl-sum" title="${esc(title)}">${sum}</a>`;
}
let lastDoc = null;
/* R40: the store writes a change 400 ms after the last one. While the engines change something more often than that (an upload
 * moving, takes being made, automation running), that write kept being put off, and the top bar said "Saving…" long after anything
 * new had been changed. paintShell runs after every change: a change left unsaved for more than 1.5 s is written now (store.flush),
 * so "Saving…" only ever shows for a moment, and only while something really is not saved yet. */
const SAVE_WAIT_MS = 1500;
let unsavedSince = 0, flushQueued = false;
function saveSoon() {
  const s = store.status;
  if (s.saved || s.offline || s.error) { unsavedSince = 0; return; }
  if (!unsavedSince) { unsavedSince = Date.now(); return; }
  if (Date.now() - unsavedSince < SAVE_WAIT_MS || flushQueued) return;
  flushQueued = true; unsavedSince = 0;
  queueMicrotask(() => { flushQueued = false; try { store.flush?.(); } catch (e) { console.warn('could not save now', e); } });
}
export function saveState() {
  const s = store.status;
  if (s.offline) return ['offline', 'Offline, changes kept on this device'];
  if (s.error) return ['error', s.error];
  if (!s.saved) return ['saving', 'Saving…'];
  return ['saved', 'Saved'];
}

/* ---------- painting ---------- */
/* Wave 8 (docs/WAVE8-BRIEF.md B1), Wave 9 (docs/WAVE9-BRIEF.md B1). The side bar (1024px and wider): a first group, Brands, Today
 * (with the count of things that need him, brands.needsYou), Calendar and Approve (with the count of videos waiting), then the Wave
 * 1-7 pages Overview, Research, Studio, Publishing, Live, Plan; Settings and Privacy below.
 * The phone and tablet tab bar (under 1024px), still six columns: Brands, Today, Approve, Studio, Live and More; More holds
 * Overview, Calendar, Publishing, Research, Plan, Settings, Privacy. Nothing is unreachable at any width. */
const NAV_FIRST = ['brands', 'today', 'calendar', 'approve'];
const NAV_MAIN = ['overview', 'research', 'studio', 'publishing', 'live', 'plan'];
const MAIN = ['brands', 'today', 'approve', 'studio', 'live'];
const SECOND = [['overview', 'Overview'], ['calendar', 'Calendar'], ['publishing', 'Publishing'], ['research', 'Research'], ['plan', 'Plan'], ['settings', 'Settings'], ['privacy', 'Privacy']];
const NAV_SECOND = SECOND.filter(([k]) => ![...NAV_FIRST, ...NAV_MAIN].includes(k));
const MORE_LABEL = 'More: Overview, Calendar, Publishing, Research, Plan, Settings, Privacy';
const LABEL = { brands: 'Brands', today: 'Today', calendar: 'Calendar', approve: 'Approve', overview: 'Overview', research: 'Research', studio: 'Studio', publishing: 'Publishing', live: 'Live', plan: 'Plan' };
/** R72: the Approve badge, from brands.approvalCounts (the ONE count Brands home, the Approve page, Overview and RICHARD read).
 *  Its number is every finished video that needs him on Approve: those waiting for approval AND those with no brand yet (he picks
 *  the brand there first). So it never says "waiting" (the Approve page keeps "waiting for approval" for the ones he can approve);
 *  it says "need you", and its full words split the number the way the Approve page does:
 *  "4 need you: 3 waiting for approval, 1 with no brand yet". {n, short, words}. */
export function approveBadge(doc) {
  const ac = approvalCounts(doc), n = ac.total;
  const short = n ? `${n} ${n === 1 ? 'needs' : 'need'} you` : '';
  return { n, short, words: n ? `${short}: ${ac.label}` : '' };
}
/** Wave 9: Today's badge: brands.needsYou's count and sentence (the number Today's "Needs you", the Brands home and RICHARD say).
 *  {n, words}; the side bar's aria name is "Today, <words>" (docs/WAVE9-BRIEF.md B1). */
export function todayBadge(doc) {
  let ny = null; try { ny = brandNeedsYou(doc); } catch (e) { console.warn('brands.needsYou', e); }
  return { n: ny?.count || 0, words: ny?.count ? ny.words : '' };
}
/** The Approve badge's number (approveBadge().n). */
export const approveCount = (doc) => approveBadge(doc).n;
const last = new Map();
let built = false;

function patch(el, key, markup) { if (!el) return; if (last.get(key) === markup) return; last.set(key, markup); el.innerHTML = markup; }
function cur(id, routeId) { return id === routeId ? ' aria-current="page"' : ''; }
/* R76: a hand-off card sits under the page it was opened from: Calendar when he came from the Calendar, else Today (the brief's
 * default). Remembered for this tab only (sessionStorage, screen state, never the workspace), so a reload on the card keeps it. */
const HANDOFF_NAV_KEY = 'tl-handoff-nav';
let handoffNav = (() => { try { return sessionStorage.getItem(HANDOFF_NAV_KEY) === 'calendar' ? 'calendar' : 'today'; } catch { return 'today'; } })();
function noteHandoffFrom(routeId) {
  if (!routeId || routeId === 'handoff') return;
  const n = routeId === 'calendar' ? 'calendar' : 'today'; if (n === handoffNav) return;
  handoffNav = n; try { sessionStorage.setItem(HANDOFF_NAV_KEY, n); } catch { /* storage off: this page view only */ }
}
const navRoute = (id) => id === 'setup' ? '' : id === 'b' ? 'brands' : id === 'handoff' ? handoffNav : id;   // a brand or account page is under Brands; a hand-off card under Today or Calendar

function build() {
  /* Wave 8: the chip's and the switcher's styles (css/brands.css), linked once here unless the page links them already */
  if (!document.querySelector('link[href$="css/brands.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/brands.css'; document.head.append(l); }
  const top = document.getElementById('topbar');
  window.addEventListener('tl-ws-theme', paintTheme);   // R72: the device's own look changed while none is picked (theme.js)
  top.innerHTML = `<div class="tb-brand" data-p="brand"></div><button type="button" class="tb-place" data-act="switch" aria-haspopup="dialog"></button><div class="tb-health" data-p="health" role="group" aria-label="Connections"></div>
    <div class="tb-meta" data-p="meta"></div>
    <div class="tb-actions"><button type="button" class="btn btn-quiet btn-icon tb-theme" data-act="theme"></button>
    <button type="button" class="btn btn-ghost btn-richard" data-act="richard" aria-controls="richard" aria-expanded="false" aria-label="Ask RICHARD, your assistant"><span class="r-orb" aria-hidden="true">R</span><span class="r-label" aria-hidden="true">Ask RICHARD</span></button></div>`;
  top.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'theme') { window.TL_WS_THEME?.toggle(); paintTheme(); }
    if (a.dataset.act === 'richard') document.dispatchEvent(new CustomEvent('richard:open'));
    if (a.dataset.act === 'switch') openSwitcher();
  });
  /* Wave 8: `/` (not while typing in a field) and Cmd+K / Ctrl+K anywhere open the switcher. Never over another open dialog,
   * never before the workspace is open. */
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || shellOff()) return;
    const cmdK = (e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.shiftKey;
    const slash = e.key === '/' && !e.metaKey && !e.ctrlKey;
    if (!cmdK && !slash) return;
    if (slash) { const t = e.target, tag = t?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return; }
    if (switcherOpen()) { e.preventDefault(); openSwitcher(); return; }
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault(); openSwitcher();
  });
  document.getElementById('tabbar').addEventListener('click', (e) => { if (e.target.closest('[data-act=more]')) openMore(); });
  built = true;
  const box = document.getElementById('toasts');
  if (box && window.MutationObserver) new MutationObserver(placeToasts).observe(box, { childList: true });
  bootNote();
}
/* ---------- where a toast sits (R19) ----------
 * app.js's toast() puts messages at the top, under the top bar (R17: at the bottom they covered forms' action buttons and the
 * phone's sticky action bar). But right after an action that opens another page ("Queue it for Studio", "Make three takes")
 * the new page's title is exactly there, so the first thing the owner saw was unreadable for seconds. So while a toast is up
 * the shell picks the spot that covers the least, measured on the page as it is: never the page title if any spot avoids it,
 * then as few buttons, links and fields as possible. Spots: the top (the default), the bottom (above the phone tab bar), or
 * just under the title. It stays where it is while that spot covers nothing, so it never hops about. Runs when a toast
 * appears and after every repaint (a new page is drawn after the toast that announced it). */
const TOAST_CTRLS = '#main a[href], #main button, #main input, #main select, #main textarea, #main summary, #main [tabindex="0"], .rs-launch';
/* R23: what tells the owner where he is, never covered: the page title, and setup's step line with its progress bar ("Connection
 * step 1 of 2 · Connect YouTube and TikTok", "Welcome · 10 questions…"). That line sits above setup's title, right where the top
 * spot is, so a toast there ran into it. Overview's "Your next step" too: finishing setup lands there with two toasts, which sat
 * on it on a phone. Each is measured on its own: the gaps between them are not protected. */
const TOAST_KEEP = '#main h1, #main .rs-progress, #main [data-slot=next]';
/* R37: the page's words count too (a little, against a button's 1): at the top centre a toast sat on paragraphs and list lines,
 * so on a wide screen it now also tries the right-hand edge, top and bottom, and takes whichever covers the least */
const TOAST_TEXT = '#main p, #main li, #main dt, #main dd, #main h2, #main h3, #main h4, #main td, #main th, #main label, #main figcaption';
function placeToasts() {
  const box = document.getElementById('toasts'); if (!box) return;
  const set = (spot, under) => { box.classList.toggle('toasts-low', spot === 'low' || spot === 'low-end'); box.classList.toggle('toasts-end', spot.endsWith('-end'));
    box.style.top = spot === 'under' && under ? Math.round(under + 8) + 'px' : ''; box.dataset.spot = spot; };
  if (!box.children.length) { if (box.dataset.spot) { set('top'); delete box.dataset.spot; } return; }
  const seen = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  const keep = document.getElementById('shell')?.hidden ? [] : [...document.querySelectorAll(TOAST_KEEP)].map(e => e.getBoundingClientRect()).filter(seen);
  /* "under": just below the lowest of them (setup: its title, under the step line), while that is in the top half */
  const under = keep.length ? Math.max(...keep.map(r => r.bottom)) : 0;
  const ctrls = [...document.querySelectorAll(TOAST_CTRLS)].map(e => e.getBoundingClientRect()).filter(seen);
  const words = [...document.querySelectorAll(TOAST_TEXT)].filter(e => !e.closest('[data-leaving]')).map(e => e.getBoundingClientRect()).filter(seen);
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const cost = () => {
    let r = null;
    for (const t of box.children) { const b = t.getBoundingClientRect(); r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) } : b; }
    if (!r) return 0;
    return keep.filter(k => hit(r, k)).length * 1000 + ctrls.filter(c => hit(r, c)).length + words.filter(w => hit(r, w)).length * 0.25 + (r.bottom > innerHeight || r.top < 0 ? 500 : 0);
  };
  const wide = innerWidth >= 1024;
  let now = box.dataset.spot === 'under' && !under ? 'top' : box.dataset.spot || 'top'; if (!wide && now.endsWith('-end')) now = now === 'low-end' ? 'low' : 'top';
  set(now, under); const here = cost(); if (!here) return;
  const spots = ['top', 'low', ...(wide ? ['top-end', 'low-end'] : []), ...(under && under < innerHeight * 0.5 ? ['under'] : [])].filter(s => s !== now);
  let best = now, bestCost = here;
  /* it moves only for a clearly better spot (a button, or several lines of words, fewer), so it never hops about on a repaint */
  for (const s of spots) { set(s, under); const c = cost(); if (c < bestCost - 0.5) { best = s; bestCost = c; } }
  set(best, under);
}
/* A message left by an action that loaded the page again (Settings > Reset demo data): shown once, as a toast. */
function bootNote() {
  let msg = ''; try { msg = sessionStorage.getItem('tl-ws-note') || ''; sessionStorage.removeItem('tl-ws-note'); } catch {}
  const box = document.getElementById('toasts'); if (!msg || !box) return;
  const t = document.createElement('div'); t.className = 'toast toast-ok'; t.textContent = msg.slice(0, 200); t.dataset.until = String(Date.now() + 5000);
  box.append(t); setTimeout(() => t.remove(), 5000);
}
function paintTheme() {
  const b = document.querySelector('[data-act=theme]'); if (!b) return;
  const dark = document.documentElement.dataset.theme !== 'light';
  const m = dark ? ICONS.sun + '<span class="sr-only">Switch to light look</span>' : ICONS.moon + '<span class="sr-only">Switch to dark look</span>';
  patch(b, 'theme', m); b.title = dark ? 'Light look' : 'Dark look';
}
let moreRoute = '';
function openMore() {
  const d = document.createElement('dialog'); d.className = 'dlg sheet'; d.setAttribute('aria-label', 'More');
  d.innerHTML = `<div class="dlg-in"><h2>More</h2><nav class="sheet-list" aria-label="More pages">${SECOND.map(([id, l]) => `<a href="#/${id}"${cur(id, moreRoute)}>${ICONS[id]}${l}</a>`).join('')}
    </nav><div class="sheet-sec"><h3 class="small">Connections</h3><div class="chips">${lastDoc ? healthHtml(lastDoc) : ''}</div></div><nav class="sheet-list" aria-label="Look">
    <a href="#" data-act="theme">${document.documentElement.dataset.theme === 'light' ? ICONS.moon + 'Dark look' : ICONS.sun + 'Light look'}</a></nav>
    <div class="dlg-actions"><button type="button" class="btn btn-ghost" data-close>Close</button></div></div>`;
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-close]')) return d.close();
    const t = e.target.closest('[data-act=theme]'); if (t) { e.preventDefault(); window.TL_WS_THEME?.toggle(); paintTheme(); d.close(); return; }
    if (e.target.closest('a')) d.close();
  });
  d.addEventListener('close', () => { d.remove(); document.querySelector('[data-act=more]')?.focus(); });
  document.body.append(d); d.showModal();
}

/* A route change (the router calls paintShell with no `why`, right after the new page is drawn): put the page at its
 * remembered scroll position NOW, in the same frame, instead of one frame later. Otherwise the first frame shows the new page
 * at the old page's scroll position (or a part not painted yet) and then jumps: the black or half-drawn flash between pages.
 * Same key and value the router uses (sessionStorage 'scroll:' + hash), so its own later restore changes nothing. */
let lastHash = null;
function restoreScrollNow() {
  if (location.hash === lastHash) return; lastHash = location.hash;
  let y = 0; try { y = Number(sessionStorage.getItem('scroll:' + location.hash) || 0) || 0; } catch {}
  if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
}

export function paintShell(doc, route, why) {
  if (!doc) return;
  if (!built) build();
  /* R27: the router's paint of a new page opens #main again; a store repaint while the next page loads keeps the old one shut */
  if (why === undefined) arrived(route); else if (between.busy) shutOld();
  if (why === undefined) restoreScrollNow();
  lastDoc = doc;
  if (why === undefined) noteHandoffFrom(route?.id || 'overview');   // a route change only, never a store repaint
  const id = navRoute(route?.id || 'overview');
  moreRoute = id;
  document.getElementById('shell')?.classList.toggle('is-setup', route?.id === 'setup');
  const demo = doc.mode === 'demo';
  const failed = studioNeeds(doc);
  /* Wave 4: jobs on Publishing that wait for the owner (not sure it arrived, failed, on hold, missed, to post from the phone) */
  const pubN = publishProblems(doc).length + staleReviewItems(doc).length, NEED = { studio: failed, publishing: pubN };   // R62: with the open reviews Overview lists
  const ap = approveBadge(doc), apN = ap.n, apWords = ap.words;   // R72: one count and one wording (approveBadge)
  const td = todayBadge(doc), tdN = td.n, tdWords = td.words;     // Wave 9: Today's count is brands.needsYou's (the Brands home's number)
  const navLink = (k) => { const n = NEED[k] || 0, need = n ? `${n} ${n === 1 ? 'needs' : 'need'} you` : '';
    /* R24: every link names itself (aria-label = its visible words), so tools that read only a link's own label never list
     * a nameless link; the badge's count is part of the name */
    return `<a class="nav-link" href="#/${k}"${cur(k, id)} aria-label="${LABEL[k]}${need ? ', ' + need : ''}">${ICONS[k]}<span>${LABEL[k]}</span>${need ? `<span class="badge" title="${need}" aria-hidden="true">${n}</span>` : ''}</a>`; };

  patch(document.getElementById('nav'), 'nav', `
    <a class="brand" href="#/overview" aria-label="Tubeline workspace, Overview">${markSvg()}<span>Tubeline<small>Workspace</small></span></a>
    <a class="nav-link" href="#/brands"${cur('brands', id)} aria-label="Brands">${ICONS.brands}<span>Brands</span></a>
    <a class="nav-link" href="#/today"${cur('today', id)} aria-label="Today${tdN ? ', ' + tdWords : ''}">${ICONS.today}<span>Today</span>${tdN ? `<span class="badge" title="${esc(tdWords)}" aria-hidden="true">${tdN}</span>` : ''}</a>
    <a class="nav-link" href="#/calendar"${cur('calendar', id)} aria-label="Calendar">${ICONS.calendar}<span>Calendar</span></a>
    <a class="nav-link" href="#/approve"${cur('approve', id)} aria-label="Approve${apWords ? ', ' + apWords : ''}">${ICONS.approve}<span>Approve</span>${apN ? `<span class="badge" title="${apWords}" aria-hidden="true">${apN}</span>` : ''}</a>
    <div class="nav-sep" role="presentation"></div>
    ${NAV_MAIN.map(navLink).join('')}
    <div class="nav-sep" role="presentation"></div>
    ${NAV_SECOND.map(([k, l]) => `<a class="nav-link" href="#/${k}"${cur(k, id)} aria-label="${l}">${ICONS[k]}<span>${l}</span></a>`).join('')}
    <div class="nav-foot">${demo ? `<div class="nav-demo"><strong>Demo mode</strong>Sample channel and numbers. Nothing is posted and nothing is paid for.</div>` : ''}</div>`);

  patch(document.querySelector('[data-p=brand]'), 'brand', `<a class="brand" href="#/overview" aria-label="Tubeline workspace, Overview">${markSvg()}<span class="brand-text">Tubeline</span></a>`);

  /* Wave 8: the "You are in" chip, where the channel chip was: the brand's tile and placeOf()'s words, a stripe in the brand's
   * colour; the home brand on the one-channel pages (Overview, Research, Studio, Publishing, Live, Plan: switcher.js chipPlace,
   * R71) and "All brands · N accounts" on Brands, Approve, Settings and Privacy. It is one button (patched inside, never replaced, so
   * focus stays on it); it opens the switcher. */
  const place = document.querySelector('.tb-place');
  if (place) {
    const c = chipParts(doc, location.hash), note = allBrandsNote(location.hash), label = note ? `${c.label}. ${note}` : c.label;
    patch(place, 'place', c.html);
    if (place.getAttribute('aria-label') !== label) place.setAttribute('aria-label', label);
    if (place.dataset.words !== c.words) place.dataset.words = c.words;
    place.title = label;
    place.style.setProperty('--bc', c.colour || 'transparent'); place.classList.toggle('tp-on', !!c.colour);
    fitChipBrand(place);
  }

  patch(document.querySelector('[data-p=health]'), 'health', healthHtml(doc, { compact: true }));

  /* say WHAT was refreshed: the channel's numbers (Live and Overview's Performance), not Research's channel list (R18) */
  saveSoon();
  const [sk, sw] = saveState();
  /* R46: a state that is not "up to date" comes FIRST ("Numbers: refresh failed · last refreshed 1 minute ago"), so on a narrow bar
   * the time gives way, never the state, and never the connection chip beside it (app.css: the chip does not shrink; this does).
   * R20: while the connection the numbers come from is off, they cannot refresh: say so here too, as Live and Overview do.
   * Wave 5: the state is the Live engine's one answer (liveFreshness): up to date, out of date, not refreshing, refresh failed. */
  const F = liveFreshness(doc), stateW = F.key === 'ok' ? '' : F.label.toLowerCase();
  const refTitle = `${F.demo ? 'Demo numbers, made up for the sample channel. ' : ''}${F.lastOkAt ? `Your numbers (Live and Overview) were last refreshed ${when(F.lastOkAt, doc)}, ${zoneWords(doc)} time` : 'Your numbers have not been refreshed yet'}. ${F.label}${F.why ? `: ${noStop(F.why)}` : ''}.`;
  patch(document.querySelector('[data-p=meta]'), 'meta',
    `<a class="opt tb-ref${stateW ? ' tb-ref-st' : ''}" href="#/live" title="${esc(refTitle)}" aria-label="${esc(refTitle)} Open Live.">${F.lastOkAt ? `<span class="tb-ref-full">${stateW ? `Numbers: <span class="tb-stale">${esc(stateW)}</span> · last refreshed ${relSpan(F.lastOkAt, doc)}` : freshShortHtml(doc, F)}</span><span class="tb-ref-short" aria-hidden="true">${stateW ? `Numbers: <span class="tb-stale">${esc(stateW)}</span>` : `Numbers ${relSpan(F.lastOkAt, doc)}`}</span>` : esc(freshShort(doc, F))}</a><span class="dot" aria-hidden="true"></span>
     <span class="tb-save" data-s="${sk}" role="status">${esc(sw)}</span>`);
  retickRel();   // R45: every time on screen in step with the one just painted

  paintTheme();

  patch(document.getElementById('tabbar'), 'tabbar',
    MAIN.map(k => { const n = k === 'approve' ? apN : k === 'today' ? tdN : 0, nw = k === 'approve' ? apWords : k === 'today' ? tdWords : '';
      return `<a class="tab" href="#/${k}"${cur(k, id)} aria-label="${LABEL[k]}${n ? ', ' + esc(nw) : ''}">${ICONS[k]}<span>${LABEL[k]}</span>${n ? `<b class="tab-n" aria-hidden="true">${n}</b>` : ''}</a>`; }).join('') +
    `<button type="button" class="tab" data-act="more" aria-haspopup="dialog" aria-label="${MORE_LABEL}"${SECOND.some(([k]) => k === id) ? ' aria-current="page"' : ''}>${ICONS.more}<span>More</span></button>`);
  placeToasts();   // the page under a toast may have changed (a new page drawn after the toast that announced it)
}

/* R86 (reviewers R86: on a phone the chip squeezed the brand name to a 4 px sliver of its first letter): when the brand name can't show
 * at least 40 px of itself, it is hidden with the separator after it (the brand's tile beside it still shows the brand; the chip's
 * accessible name keeps every word). Measured again when the chip changes size. Drawing only, never data. */
let chipRo = null;
function fitChipBrand(place0) {
  const fit = () => {
    const place = document.querySelector('.tb-place') || place0; if (!place) return;
    place.classList.remove('tp-nobrand');
    const el = place.querySelector('.tp-brand'); if (!el || !place.querySelector('.tp-handle')) return;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth < 40) place.classList.add('tp-nobrand');
  };
  fit();
  /* the chip's own size, and the window's (a chip as wide as its words keeps its size while the brand is hidden) */
  if (!chipRo && typeof ResizeObserver === 'function') { chipRo = new ResizeObserver(() => fit()); chipRo.observe(place0); addEventListener('resize', fit, { passive: true }); }
}
