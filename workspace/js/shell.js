/* Tubeline workspace: the shell (builder A).
 * paintShell(doc, route, why) is called on every route change and store change. It builds the frame once and then
 * patches only the parts whose markup changed, so calling it often is cheap and never steals focus.
 * Also exports small shared pieces the views use: icons, derived facts (week, attention, next upload, refresh).
 */
import * as store from './store.js';
import { esc, chip, thumb, tz, when, useRel } from './ui.js';
import { CONN, STAGES, PLATFORMS, PLATFORM_NAMES } from './contracts.js';
import { requestState, requestParts, takeSeconds, suggestFirst, ownLines, seedFor, metaLine, lengthRange, openLooks, ready as seedsReady } from './production-demo.js';
import { thumbnailSvg } from './player.js';
import { ZONE_NAMES, formatLabel, finishedBefore, partAnswer } from './richard.js';

/* The skip link (index.html, href="#main") must move focus to the page without changing the route: the router reads the
 * hash, so following "#main" would drop the owner out of setup or Studio onto Overview. A "#main" left over in the address
 * (pressed before the workspace opened) is cleared before the first route, so the usual start page opens. */
if (location.hash === '#main') history.replaceState(null, '', location.pathname + location.search);
/* R17: the Channel plan (#/plan, the public guide's long-video weeks) is gone from the workspace. An old link or bookmark
 * opens Overview (app.js has no 'plan' route), and the address says #/overview to match. This runs before the router's own
 * hashchange listener (app.js adds it after loading this module), so the router only ever sees #/overview. */
const goneRoute = () => { if (/^#\/plan(?:[/?]|$)/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#/overview'); };
goneRoute(); addEventListener('hashchange', goneRoute);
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
const PAGE_WORDS = { overview: 'Overview', research: 'Research', studio: 'Studio', publishing: 'Publishing', live: 'Live', setup: 'Setup', settings: 'Settings', privacy: 'Privacy' };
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
  overview: P('<rect x="3" y="3" width="7.5" height="9" rx="2"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="2"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2"/><rect x="3" y="15" width="7.5" height="6" rx="2"/>'),
  research: P('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.5-4.5"/>'),
  studio: P('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.5 4.5 2.5-4.5 2.5z" fill="currentColor"/>'),
  publishing: P('<path d="M12 15V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  live: P('<path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/>'),
  plan: P('<path d="M8 6h12M8 12h12M8 18h12"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>'),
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
export const CONN_WORDS = { connected: ['Connected', 'ok'], not_connected: ['Not connected', 'idle'], skipped: ['Skipped for now', 'warn'], expired: ['Access expired', 'bad'], error: ['Problem', 'bad'], testing: ['Checking…', 'info'] };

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
/** Overview's queue numbers: unsent drafts are counted apart from videos in progress. */
export function queueCounts(doc) {
  const open = (doc.videos || []).filter(v => v.stage !== 'published');
  const drafts = open.filter(v => videoBucket(v) === 'draft').length;
  return { open, drafts, inProgress: open.length - drafts };
}
/** Wave 1 and 2 shipped pre-made "demo sample" videos whose takes never moved. Wave 3 removed them (contracts migration
 * 2 -> 3): the example project's takes are really made while the page is open. Kept only so older imports still load. */
export const isDemoSample = () => false;
/** Stage chip words for a video, aware of the production queue. */
export function videoChip(v) {
  if (isQueued(v)) return ['Queued for production', 'info'];
  if (approvedChecks(v).length) return ['Approved · needs you', 'warn'];   // the approved take's checks found something new (R17)
  return VSTAGE_WORDS[videoBucket(v)] || VSTAGE_WORDS[v.stage] || ['Draft', 'idle'];
}
/** A thumbnail next to the video's own title: decorative, so screen readers hear the title once, not twice.
 *  Videos are short and vertical (9:16), so css/app.css draws every .thumb tall. */
export function decorThumb(src, title, cls = '') {
  /* a Short has a 9:16 cover, not a thumbnail: the empty tile says so in the same word Studio uses (R18) */
  return thumb(src, title, cls).replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"').replace(/^<img ([^>]*)alt="[^"]*"/, '<img $1alt="" aria-hidden="true"')
    .replace('<span>No thumbnail yet</span>', '<span>No cover yet</span>');
}
/** The video's approved take, or null. */
export const approvedTake = (v) => (v?.approvedVariantId && (v.variants || []).find(t => t.id === v.approvedVariantId)) || null;
/** The video's 9:16 cover next to its title (decorative): the approved take's own cover, drawn by the player exactly as Studio
 *  shows it; otherwise the labelled placeholder tile (a demo record, or no take approved yet). */
export function videoCover(v, cls = '') {
  const t = approvedTake(v);
  if (t) return `<span class="thumb cover ${esc(cls)}" aria-hidden="true">${thumbnailSvg(t).replace(/ role="img"/, '').replace(/ aria-label="[^"]*"/, ' focusable="false"')}</span>`;
  return decorThumb(v?.thumb, v?.title || '', cls);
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
export const outTitle = (v) => String(approvedTake(v)?.title || '').trim() || v?.title || '';
/** When the title that goes out is not the project's name: "Title of take B, the approved take · project “…”" ('' otherwise). */
export function outTitleNote(v) {
  const t = approvedTake(v);
  return t && outTitle(v) !== v.title ? `Title of take ${t.label}, the approved take · project “${v.title}”` : '';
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
export function ownWords(v, doc = store.get()) {
  const t = approvedTake(v); if (!t || seedPending(v)) return null;
  let st = [];
  try { st = ownLines(t, v) || []; } catch (e) { console.warn('the lines you wrote could not be read', e); return null; }
  const fields = OWN_FIELDS.map(F => {
    const items = st.filter(o => o.field === F.k).map(o => ({ sen: o.sentence, state: o.state || 'open', d: ['checked', 'fine'].includes(o.state) ? decisionParts(o.resolution) : null }));
    if (!items.length) return null;
    const text = String(F.text(t) || '').trim(), whole = F.k !== 'description' && normT(items.map(i => i.sen).join(' ')).replace(/\s/g, '') === normT(text).replace(/\s/g, '');
    return { ...F, items, text, whole };
  }).filter(Boolean);
  /* the approved version's findings: every check he let through (the dialog's own rule: resolved, this version, not one of his
   * lines above), a scene's re-check among them, with the scene's words beside it */
  const fs = (t.findings || []).filter(f => f.version === t.version);
  const scenes0 = sceneItems(v, t, fs), bySceneCheck = new Map(scenes0.filter(x => x.f).map(x => [x.f.id, x]));
  /* a scene whose re-check is open again needs him: it is in the "needs you" list (approvedNeeds), not here */
  const scenes = scenes0.filter(x => !x.f);
  const ownIds = new Set(st.map(o => o.findingId).filter(Boolean));
  const ownByClaim = new Map(st.filter(o => o.claimId).map(o => [o.claimId, o]));
  const checks = [...fs.filter(f => f.resolved && !ownIds.has(f.id)).map(f => ({ f, name: checkName(f, t, v, ownByClaim), said: checkSaid(f), d: decisionParts(f.resolution), scene: bySceneCheck.get(f.id) || null })),
    ...approvalKeeps(doc, v, t, fs)];
  /* the "Look at this" checks still open on the approved version: they did not stop approval, and they go out as they are */
  let looks = []; try { looks = (openLooks(t) || []).map(f => ({ f, name: checkName(f, t, v, ownByClaim), said: checkSaid(f, true) })); } catch (e) { console.warn('the checks to look at could not be read', e); }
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
  const where = andWords(fields.map(f => f.k === 'cover' ? 'cover text' : f.k));
  /* compact places (Overview's rows): the same groups, counted the same way, apart with semicolons */
  const short = [all.length ? `${all.length} ${all.length === 1 ? 'line' : 'lines'} written by you in the ${where}` : '', W ? `${W} final ${W === 1 ? 'check' : 'checks'} ${how} by you` : '',
    scenes.length ? `words of ${scenes.length === 1 ? `scene ${scenes[0].n}` : `scenes ${andWords(scenes.map(x => String(x.n)))}`} changed by you` : '',
    L ? `${L} to look at, still open` : '', watch.unwatched ? 'approved without watching' : ''].filter(Boolean).join('; ');
  const words = groups.map(g => [g.k === 'watch' ? '' : `${g.head}.`, g.sub, ...g.items.map(i => `${noStop(i.main)}${i.who ? ` · ${i.who}` : ''}.${i.note ? ` ${i.note}` : ''}`)].filter(Boolean).join(' ')).join(' ').replace(/\s+/g, ' ').trim();
  /* scenes: every scene whose spoken words he changed (the dialog quotes each in full beside the title, cover and description),
   * listed in the "checks" group when it has a re-check of its own, in the "scenes" group otherwise */
  return { label, tone: bad ? 'bad' : 'warn', N, looksN: L, groups, lead, lines, words, short, watch, fields, scenes: scenes0, checks, looks, whole: !!fields.find(f => f.k === 'title')?.whole, cover: fields.find(f => f.k === 'cover') || null };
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
 *  Studio: [{f, name, said, href}] ([] when none, or nothing is approved). The note on an approved take is Studio's "approval
 *  note", named with what changed. */
export function approvedNeeds(v) {
  const t = approvedTake(v), fs = approvedChecks(v); if (!t || !fs.length) return [];
  let st = []; try { st = ownLines(t, v) || []; } catch (e) { st = []; }
  const ownByClaim = new Map(st.filter(o => o.claimId).map(o => [o.claimId, o]));
  return fs.map(f => { const said = checkSaid(f);
    return { f, name: f.check === 'approved_before' ? `the approval note${said ? ` (${noStop(said)})` : ''}` : checkName(f, t, v, ownByClaim), said, href: `#/studio/${v.id}?take=${t.id}&finding=${f.id}` }; });
}
/** A reason put inside a sentence ("On hold: YouTube is not connected"): a leading ordinary word is lower-cased, a name never
 *  is (R20: "youtube is not connected"). */
export const inSentence = (s) => { s = String(s || ''); return /^(YouTube|TikTok|ElevenLabs|RICHARD|Tubeline)\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1); };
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
  const js = (doc?.publishJobs || []).filter(j => j.videoId === v.id);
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
  const tg = videoTarget(doc, v), where = platformWords(tg.platforms);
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
setInterval(() => {
  for (const n of document.querySelectorAll('[data-rel-at]')) { const w = relTime(n.dataset.relAt); if (n.textContent !== w) n.textContent = w; }
}, 30e3);
/**
 * When a connection last worked and was last tested, said once. A test that works stamps both with the same moment, which
 * setup.js's line read twice ("Last working just now · last tested just now"); when the last test is when it last worked
 * (within a minute) this says "Last tested just now: it worked." Both only when they really differ ("Last working 5 minutes
 * ago · last tested 3 hours ago."). A moment a little ahead of this computer's clock (stamped by another computer) reads as
 * now, never "in under a minute". For a connected card; HTML ('' when neither time is known).
 */
export function connWhen(c, doc = store.get()) {
  const ms = (iso) => { const v = Date.parse(iso || ''); return Number.isFinite(v) ? Math.min(v, Date.now()) : null; };
  const ok = ms(c?.lastOkAt), test = ms(c?.lastTestAt), at = (v) => relSpan(new Date(v).toISOString(), doc);
  if (ok != null && test != null) return Math.abs(ok - test) < 60e3 ? `Last tested ${at(test)}: it worked.` : `Last working ${at(ok)} · last tested ${at(test)}.`;
  if (ok != null) return `Last working ${at(ok)}.`;
  return test != null ? `Last tested ${at(test)}.` : '';
}
/** Row target and trailing label for a video in a queue list. */
export function videoRowLink(doc, v) { return isOpenDraft(v) ? { href: draftLink(doc, v), label: 'Continue this draft' } : { href: `#/studio/${v.id}`, label: '' }; }
/** "just now" / "3 hours ago" / "2 days ago": calendar days in the owner's time zone (relTime). */
export const ago = (t, doc) => relTime(t, doc || store.get());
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
/** The newest channel snapshot (Live and Overview's Performance show it), or null. */
export const channelSnapshot = (doc) => (doc.analytics || []).filter(a => a.scope === 'channel').sort((a, b) => (a.fetchedAt < b.fetchedAt ? 1 : -1))[0] || null;
const HOLD_WORDS = { not_connected: 'is not connected', skipped: 'is not connected', expired: 'access expired', error: 'connection has a problem' };
const GONE_WORDS = { not_connected: 'was disconnected', skipped: 'was skipped', expired: 'access expired', error: 'had a connection problem' };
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
    const st = doc.connections?.[p]?.status || CONN.NONE;
    if (st === CONN.OK || st === CONN.TESTING) continue;
    const name = PROVIDER_WORDS[p] || p;
    const since = (doc.audit || []).filter(e => e.target === p && /^connection\.(not_connected|skipped|expired|error)$/.test(e.action)).map(e => e.at).sort().pop() || null;
    return { provider: p, name, status: st, words: `${name} ${HOLD_WORDS[st] || 'is not connected'}`, gone: GONE_WORDS[st] || 'was disconnected', since, before: !!since && !!snap.fetchedAt && snap.fetchedAt <= since };
  }
  return null;
}
/** One sentence for a page showing the held numbers: "YouTube is not connected, so these numbers cannot refresh. They were last
 *  refreshed Mon 7 Dec, 1:12 pm (3 hours ago), before YouTube was disconnected (5 minutes ago)." */
export function holdParts(doc, h, snap = channelSnapshot(doc)) {
  if (!h) return ['', ''];
  const at = snap?.fetchedAt;
  return [`${h.words}, so these numbers cannot refresh.`, `${at ? `They were last refreshed ${when(at, doc)} (${relTime(at, doc)})${h.before ? `, before ${h.name} ${h.gone} (${relTime(h.since, doc)})` : ''}. ` : ''}They stay as they are until you connect ${h.name} again.`];
}
export const holdSentence = (doc, h, snap) => holdParts(doc, h, snap).join(' ').trim();
/** The owner confirmed the connected YouTube channel is the one to upload to (same test as Setup and Settings). */
export const ytConfirmed = (doc) => { const y = doc.connections?.youtube; return !!y && y.status === CONN.OK && !!y.channelId && y.verifiedChannelId === y.channelId; };
/** Why nothing can go to YouTube right now, in plain words, or '' when uploads may go. Setup and Settings promise
 * "nothing uploads until you confirm it", so every upload status must agree with that. */
export function uploadHold(doc) {
  const y = doc.connections?.youtube;
  if (!y || y.status !== CONN.OK) return 'YouTube is not connected';
  if (!ytConfirmed(doc)) return 'Channel not confirmed';
  return '';
}
/** Videos waiting to go out (scheduled or approved, not yet published). */
export const waitingUploads = (doc) => (doc.videos || []).filter(v => ['scheduled', 'approved'].includes(v.stage));
export function nextUpload(doc) {
  const now = Date.now();
  const list = (doc.videos || []).filter(v => v.scheduledFor && new Date(v.scheduledFor) > now).sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor));
  const v = list[0]; if (!v) return null;
  const job = (doc.publishJobs || []).find(j => j.videoId === v.id) || null;
  return { video: v, job, at: v.scheduledFor, visibility: job?.visibility || 'private' };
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
    const approved = v.stage === 'approved' && v.approvedVariantId === t.id;
    if (!isTakeReady(t) || (settled(v) && !approved)) continue;
    /* on the approved take, the note that says why it needs a fresh look ("You approved this take before this change…")
     * comes first: it is what every screen quotes */
    const open = openChecks(t).sort((a, b) => approved ? (b.check === 'approved_before') - (a.check === 'approved_before') : 0);
    if (open.length) out.push({ video: v, take: t, findings: open, approved });
  }
  return out;
}
/** The approved take's open "needs you" checks (empty when none, or when nothing is approved). */
export const approvedChecks = (v) => { const t = v?.stage === 'approved' ? approvedTake(v) : null; return t && isTakeReady(t) ? openChecks(t).sort((a, b) => (b.check === 'approved_before') - (a.check === 'approved_before')) : []; };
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
/** Videos with an approved take. Publishing is not built yet (the next part of the build), so it waits here. */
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
  const waiting = (p) => (doc.videos || []).filter(v => ['approved', 'scheduled'].includes(v.stage) && videoTarget(doc, v).platforms.includes(p)).length;   // where it goes: the same source every screen uses
  if (c.elevenlabs && c.elevenlabs.status !== CONN.OK && voiceWork) out.push({ provider: 'elevenlabs', status: c.elevenlabs.status, why: 'Narration for takes in Studio needs a voice connection.' });
  if (c.youtube && c.youtube.status !== CONN.OK && waiting('youtube')) out.push({ provider: 'youtube', status: c.youtube.status, why: `${waiting('youtube')} approved or scheduled ${waiting('youtube') === 1 ? 'video is' : 'videos are'} meant for YouTube Shorts, which needs your channel connected.` });
  if (c.tiktok && c.tiktok.status !== CONN.OK && waiting('tiktok')) out.push({ provider: 'tiktok', status: c.tiktok.status, why: `${waiting('tiktok')} approved or scheduled ${waiting('tiktok') === 1 ? 'video is' : 'videos are'} meant for TikTok, which needs your TikTok account connected.` });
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
  if (c.status === CONN.OK) return c.provider === 'youtube' && !ytConfirmed(doc);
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
/** A setup question in the "answers still missing" list: "Goals and upload cadence" with only the main goal left (the uploads
 *  a week saved by him) is named by the part that is left, so it never reads as if his saved number were missing. */
const missingWords = (doc, f) => f.k === 'goals' && cadenceOwn(doc) && partAnswer(doc.profile, 'goals') ? `${partAnswer(doc.profile, 'goals').left.toLowerCase()} (part of ${f.label.toLowerCase()})` : f.label.toLowerCase();
function setupItem(doc) {
  if (doc.setup?.done) return null;
  const miss = store.missingSetupFields(doc);
  const missWords = miss.length ? `${miss.length} of 10 answers still missing: ${miss.length > 3 ? `${miss.slice(0, 3).map(f => missingWords(doc, f)).join(', ')}, and ${miss.length - 3} more` : andWords(miss.map(f => missingWords(doc, f)))}.` : '';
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
function checkItem(b) {
  const n = b.findings.length, L = b.take.label, need = n === 1 ? 'a final check needs you' : `${n} final checks need you`;
  const base = { key: 'check', about: `check:${b.take.id}`, kind: 'warn', icon: 'alert', link: `#/studio/${b.video.id}?take=${b.take.id}&finding=${b.findings[0].id}` };
  /* the approved take whose checks ran again after approval (R17): it stays approved, but Studio says it needs you */
  return b.approved
    ? { ...base, title: `Take ${L} is approved, but ${need}`, label: 'Look at it in Studio',
      detail: `${endStop(b.video.title)} ${endStop(checkWords(b.findings[0]))} Until you decide, it stays approved; nothing is uploaded or posted.` }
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
      'Give feedback, then approve the one you like. Approving does not publish anything: publishing is not built into Tubeline yet.'].filter(Boolean).join(' '),
    link: `#/studio/${r.video.id}${pick ? '?take=' + pick.id : ''}`, label: pick ? `Watch take ${pick.label} first` : 'Review the takes' };
}
function approvedItem(a) {
  const L = a.take.label;
  /* the other takes may still have a stopped step or an open check: say so, and that nothing waits on them now */
  const left = (a.video.variants || []).filter(t => t.id !== a.take.id).map(t => { const f = failedStages({ videos: [{ ...a.video, variants: [t] }] })[0], n = isTakeReady(t) ? openChecks(t).length : 0;
    return f ? `take ${t.label} stopped at ${STAGE_WORDS[f.stage].toLowerCase()}` : n ? `take ${t.label} has ${n} final ${n === 1 ? 'check' : 'checks'} open` : ''; }).filter(Boolean);
  return { key: 'approved', about: `approved:${a.video.id}`, kind: 'ok', icon: 'check', title: `Take ${L} is approved, waiting for publishing`,
    detail: `${endStop(a.video.title)} Publishing is not built into Tubeline yet, so it stays here and nothing is uploaded or posted. You can take the approval back in Studio.${left.length ? ` Also in Studio: ${andWords(left)}. Nothing waits on ${left.length === 1 ? 'it' : 'them'} while take ${L} is approved; it matters only if you switch takes.` : ''}`,
    link: `#/studio/${a.video.id}?take=${a.take.id}`, label: 'See the approved take' };
}
/** Everything that needs the owner, most urgent first, each in the words above. Each item links to the exact place. */
export function attention(doc) {
  const items = [];
  for (const f of failedStages(doc).filter(x => !x.optional)) items.push(failedItem(f));
  for (const b of blockingChecks(doc)) items.push(checkItem(b));
  for (const r of openRequests(doc)) items.push(requestItem(r));
  for (const r of readyTakes(doc)) items.push(reviewItem(r, doc));
  /* an approved take whose checks need him is listed above as "approved, but … need you": one item per take, never a calm
   * "waiting" one as well */
  for (const a of approvedWaiting(doc)) if (!approvedChecks(a.video).length) items.push(approvedItem(a));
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
      detail: (blocking ? blocking.why : p === 'youtube' ? 'Needed to read your channel\'s numbers and to post your Shorts.' : p === 'tiktok' ? 'Needed to post the videos you approve to TikTok and to read your public TikTok numbers. TikTok keeps posts made by apps it has not reviewed private, visible only to you.' : doc.mode === 'demo' ? 'Needed for real narration. Demo takes use this browser\'s own voice.' : 'Needed for narration.') + (blocking || p !== 'youtube' ? held : ''),
      link: '#/settings/connections', label: `Connect ${name}` });
  }
  const y = c0(doc).youtube;
  if (y && y.status === CONN.OK && !ytConfirmed(doc)) {
    const n = waitingUploads(doc).length, acc = y.account || 'the connected channel';
    items.push({ key: 'confirm', about: 'confirm:youtube', kind: 'warn', icon: 'plug', title: 'Confirm your YouTube channel',
      detail: `Nothing uploads until you confirm ${acc} is the right channel.${n ? ` ${n} ${n === 1 ? 'video is' : 'videos are'} waiting to go out.` : ''}`,
      link: '#/settings/connections', label: 'Confirm your channel' });
  }
  const r = latestRefresh(doc);
  if (r.stale) items.push({ key: 'numbers', about: 'numbers', kind: 'warn', icon: 'clock', title: r.at ? 'Channel numbers are out of date' : 'No channel numbers yet', detail: r.at ? `Last refreshed ${relTime(r.at, doc)}. Numbers older than a day may have changed.` : 'Connect YouTube to see real numbers.', link: '#/live', label: 'Open Live' });
  /* setup: the first one leads Overview (its next step); one started again after it was finished is the least urgent */
  const su = setupItem(doc); if (su) items.push(su);
  return items;
}
/** Connection chips. Before the first setup is finished they would claim connections the owner has not made, so show one
 *  neutral chip. A setup started again (R25) keeps the chips: the connections were made and are in use, and one that needs
 *  him must still say so here, as Overview does. */
export function healthHtml(doc, { compact = false } = {}) {
  if (firstSetupOpen(doc)) return `<a href="#/setup" class="chip-link" title="Connections are set up during setup">${chip('Setup in progress', 'idle')}</a>`;
  /* a place the owner does not post to (setup question 4) and never connected is left out, as on Overview */
  const want = doc.profile?.platforms || PLATFORMS;
  const conns = Object.values(doc.connections || {}).filter(c => !(PLATFORMS.includes(c.provider) && !want.includes(c.provider) && c.status !== CONN.OK));
  /* connected but not confirmed: Setup and Settings say nothing uploads yet, so the chip must not read as all good */
  const unconf = (c) => c.provider === 'youtube' && c.status === CONN.OK && !ytConfirmed(doc);
  /* amber or red only when the connection needs him (connNeedsYou, as on Overview); one nothing waits on is neutral, with why */
  const words = (c) => {
    if (unconf(c)) return ['Channel not confirmed', 'warn'];
    const [w, k] = CONN_WORDS[c.status] || ['Unknown', 'idle'];
    return [w, c.status === CONN.OK || connNeedsYou(doc, c) ? k : 'idle'];
  };
  const why = (c) => c.status === CONN.OK || connNeedsYou(doc, c) ? '' : c.provider === 'elevenlabs' && doc.mode === 'demo'
    ? '. Nothing waits on it: the demo reads takes with this browser\'s own voice' : '. Nothing waits on it right now';
  const full = conns.map(c => {
    const [w, k] = words(c);
    return `<a href="#/settings/connections" class="chip-link${compact ? ' hl-full' : ''}" title="${esc(PROVIDER_WORDS[c.provider] + ': ' + w + why(c))}">${chip(PROVIDER_WORDS[c.provider] + ' ' + w.toLowerCase(), k)}</a>`;
  }).join('');
  if (!compact) return full;
  /* Narrower top bars get one summary chip instead, so the channel name keeps its room. */
  const bad = conns.filter(c => connNeedsYou(doc, c));
  const calm = conns.filter(c => c.status !== CONN.OK && !bad.includes(c));   // not connected, but nothing waits on it
  const worst = bad.some(c => c.status === CONN.EXPIRED || c.status === CONN.ERROR) ? 'bad' : 'warn';
  const title = conns.map(c => PROVIDER_WORDS[c.provider] + ': ' + words(c)[0] + why(c)).join('; ');
  const SHORT = { skipped: 'skipped', not_connected: 'not connected', testing: 'checking…' };
  const sum = bad.length ? chip(bad.length === 1 ? `${PROVIDER_WORDS[bad[0].provider]} needs you` : `${bad.length} connections need you`, worst)
    : calm.length === 1 ? chip(`${PROVIDER_WORDS[calm[0].provider]}: ${SHORT[calm[0].status] || words(calm[0])[0].toLowerCase()}`, 'idle')
    : calm.length ? chip(`${calm.length} not connected`, 'idle') : chip('All connected', 'ok');
  return full + `<a href="#/settings/connections" class="chip-link hl-sum" title="${esc(title)}">${sum}</a>`;
}
let lastDoc = null;
export function saveState() {
  const s = store.status;
  if (s.offline) return ['offline', 'Offline, changes kept on this device'];
  if (s.error) return ['error', s.error];
  if (!s.saved) return ['saving', 'Saving…'];
  return ['saved', 'Saved'];
}

/* ---------- painting ---------- */
const MAIN = ['overview', 'research', 'studio', 'publishing', 'live'];
/* The Channel plan (#/plan) is the free public guide's 10-week plan, written for long videos. Tubeline makes short vertical
 * videos only (owner, 2026-12-07), so the workspace no longer links to it (R16). Its ticks stay saved; nothing is deleted. */
const SECOND = [['settings', 'Settings'], ['privacy', 'Privacy']];
const LABEL = { overview: 'Overview', research: 'Research', studio: 'Studio', publishing: 'Publishing', live: 'Live' };
const last = new Map();
let built = false;

function patch(el, key, markup) { if (!el) return; if (last.get(key) === markup) return; last.set(key, markup); el.innerHTML = markup; }
function cur(id, routeId) { return id === routeId ? ' aria-current="page"' : ''; }
const navRoute = (id) => id === 'setup' ? '' : id;

function build() {
  const top = document.getElementById('topbar');
  top.innerHTML = `<div class="tb-brand" data-p="brand"></div><div class="tb-channel" data-p="channel"></div><div class="tb-health" data-p="health" role="group" aria-label="Connections"></div>
    <div class="tb-meta" data-p="meta"></div>
    <div class="tb-actions"><button type="button" class="btn btn-quiet btn-icon tb-theme" data-act="theme"></button>
    <button type="button" class="btn btn-ghost btn-richard" data-act="richard" aria-controls="richard" aria-expanded="false" aria-label="Ask RICHARD, your assistant"><span class="r-orb" aria-hidden="true">R</span><span class="r-label" aria-hidden="true">Ask RICHARD</span></button></div>`;
  top.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'theme') { window.TL_WS_THEME?.toggle(); paintTheme(); }
    if (a.dataset.act === 'richard') document.dispatchEvent(new CustomEvent('richard:open'));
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
function placeToasts() {
  const box = document.getElementById('toasts'); if (!box) return;
  const set = (spot, under) => { box.classList.toggle('toasts-low', spot === 'low'); box.style.top = spot === 'under' && under ? Math.round(under + 8) + 'px' : ''; box.dataset.spot = spot; };
  if (!box.children.length) { if (box.dataset.spot) { set('top'); delete box.dataset.spot; } return; }
  const seen = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  const keep = document.getElementById('shell')?.hidden ? [] : [...document.querySelectorAll(TOAST_KEEP)].map(e => e.getBoundingClientRect()).filter(seen);
  /* "under": just below the lowest of them (setup: its title, under the step line), while that is in the top half */
  const under = keep.length ? Math.max(...keep.map(r => r.bottom)) : 0;
  const ctrls = [...document.querySelectorAll(TOAST_CTRLS)].map(e => e.getBoundingClientRect()).filter(seen);
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const cost = () => {
    let r = null;
    for (const t of box.children) { const b = t.getBoundingClientRect(); r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) } : b; }
    if (!r) return 0;
    return keep.filter(k => hit(r, k)).length * 1000 + ctrls.filter(c => hit(r, c)).length + (r.bottom > innerHeight || r.top < 0 ? 500 : 0);
  };
  const now = box.dataset.spot === 'under' && !under ? 'top' : box.dataset.spot || 'top';
  set(now, under); const here = cost(); if (!here) return;
  const spots = ['top', 'low', ...(under && under < innerHeight * 0.5 ? ['under'] : [])].filter(s => s !== now);
  let best = now, bestCost = here;
  for (const s of spots) { set(s, under); const c = cost(); if (c < bestCost) { best = s; bestCost = c; } }
  set(best, under);
}
/* A message left by an action that loaded the page again (Settings > Reset demo data): shown once, as a toast. */
function bootNote() {
  let msg = ''; try { msg = sessionStorage.getItem('tl-ws-note') || ''; sessionStorage.removeItem('tl-ws-note'); } catch {}
  const box = document.getElementById('toasts'); if (!msg || !box) return;
  const t = document.createElement('div'); t.className = 'toast toast-ok'; t.textContent = msg.slice(0, 200);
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
  const id = navRoute(route?.id || 'overview');
  moreRoute = id;
  document.getElementById('shell')?.classList.toggle('is-setup', route?.id === 'setup');
  const demo = doc.mode === 'demo';
  const failed = studioNeeds(doc);

  patch(document.getElementById('nav'), 'nav', `
    <a class="brand" href="#/overview" aria-label="Tubeline workspace, Overview">${markSvg()}<span>Tubeline<small>Workspace</small></span></a>
    ${MAIN.map(k => { const need = k === 'studio' && failed ? `${failed} ${failed === 1 ? 'needs' : 'need'} you` : '';
      /* R24: every link names itself (aria-label = its visible words), so tools that read only a link's own label never list
       * a nameless link; the badge's count is part of the name */
      return `<a class="nav-link" href="#/${k}"${cur(k, id)} aria-label="${LABEL[k]}${need ? ', ' + need : ''}">${ICONS[k]}<span>${LABEL[k]}</span>${need ? `<span class="badge" title="${need}" aria-hidden="true">${failed}</span>` : ''}</a>`; }).join('')}
    <div class="nav-sep" role="presentation"></div>
    ${SECOND.map(([k, l]) => `<a class="nav-link" href="#/${k}"${cur(k, id)} aria-label="${l}">${ICONS[k]}<span>${l}</span></a>`).join('')}
    <div class="nav-foot">${demo ? `<div class="nav-demo"><strong>Demo mode</strong>Sample channel and numbers. Nothing is posted and nothing is paid for.</div>` : ''}</div>`);

  patch(document.querySelector('[data-p=brand]'), 'brand', `<a class="brand" href="#/overview" aria-label="Tubeline workspace, Overview">${markSvg()}<span class="brand-text">Tubeline</span></a>`);

  const yt = doc.connections?.youtube;
  const chName = yt?.account || '';
  patch(document.querySelector('[data-p=channel]'), 'channel', chName
    ? `<span class="av" aria-hidden="true">${esc(chName.trim()[0] || 'C')}</span><span class="name" title="${demo ? 'Sample channel for the demo, not a real channel' : 'Selected channel'}">${esc(chName)}</span>${demo ? `<span class="tb-sample chip chip-demo"><i aria-hidden="true"></i>Sample<span class="wide-only" style="margin-left:-2px">channel</span></span>` : ''}`
    : `<span class="name muted">No channel connected</span> <a href="#/settings/connections" class="small">Connect</a>`);

  patch(document.querySelector('[data-p=health]'), 'health', healthHtml(doc, { compact: true }));

  /* say WHAT was refreshed: the channel's numbers (Live and Overview's Performance), not Research's channel list (R18) */
  const r = latestRefresh(doc), [sk, sw] = saveState();
  /* R20: while the connection the numbers come from is off, they cannot refresh: say so here too, as Live and Overview do */
  const refTitle = r.at ? `Your channel's numbers (Live and Overview) were last refreshed ${when(r.at, doc)}, ${zoneWords(doc)} time${r.hold ? `. ${r.hold.words}, so they are not refreshing` : r.stale ? '. Older than a day, so they may have changed' : ''}` : 'Your channel\'s numbers have not been refreshed yet';
  patch(document.querySelector('[data-p=meta]'), 'meta',
    `<a class="opt tb-ref" href="#/live" title="${esc(refTitle)}">${r.at ? `Channel numbers refreshed ${esc(relTime(r.at, doc))}` : 'No channel numbers yet'}${r.at && r.hold ? ' <span class="tb-stale">· not refreshing</span>' : r.stale && r.at ? ' <span class="tb-stale">· out of date</span>' : ''}</a><span class="dot" aria-hidden="true"></span>
     <span class="tb-save" data-s="${sk}" role="status">${esc(sw)}</span>`);

  paintTheme();

  patch(document.getElementById('tabbar'), 'tabbar',
    MAIN.map(k => `<a class="tab" href="#/${k}"${cur(k, id)} aria-label="${LABEL[k]}">${ICONS[k]}<span>${LABEL[k]}</span></a>`).join('') +
    `<button type="button" class="tab" data-act="more" aria-haspopup="dialog" aria-label="More: Settings, Privacy, connections"${SECOND.some(([k]) => k === id) ? ' aria-current="page"' : ''}>${ICONS.more}<span>More</span></button>`);
  placeToasts();   // the page under a toast may have changed (a new page drawn after the toast that announced it)
}
