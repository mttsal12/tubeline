/* Research (builder C): made-up ranked channels for the owner's niche, and hand-written sample ideas five at a time.
 * Tubeline makes short vertical videos for YouTube Shorts and TikTok only (owner, 2026-12-07): every channel listed is a
 * short-video creator, every upload a Short with its length in seconds, every idea a short idea.
 * URL keeps the place: #/research?tab=channels|ideas&ch=<id>&idea=<id>&batch=<id>&view=batch|fav|drafts|sent&len=&cad=&fit=
 * Opening a panel or switching tab adds a history entry (back closes it); filters replace the entry.
 * Demo only: data comes from js/research-demo.js. The live path throws "not connected yet" and the page says what is missing.
 */
import { html, raw, esc, chip, demoBadge, when, rel, num, dialog, $ } from '../ui.js';
import { ICONS, videoTarget, targetWords, zoneWords, placeLines } from '../shell.js';
import { STAGES } from '../contracts.js';
import * as LE from '../live-demo.js';
import { refreshDemoResearch, generateIdeas, liveResearch, liveIdeas, failNextTry, failNextArmed, KEEP_DAYS, WINDOW_DAYS, researchKey, researchProfile, nicheName, describeMatch, channelInsights, channelLines, ideaLines,
  batchSummary, batchAnswer, makesLength, lengthBand, lengthSpan, LENGTH_FILTERS, answerWords, SAMPLE_NICHES, SAMPLE_LINE, FAIL_LINE, sampleOf, sampleNicheFor, seenSampleIds, sampleStock,
  sameChannels, recount, methodText } from '../research-demo.js';
import { formatLabel, platformsLabel, lengthVerdict, takeItems, lengthFindingOf, fineReason, estimateGlance } from '../richard.js';
import { ready as productionReady, seedFor, buildTakes, estimate as productionEstimate, estimateSummary, demoInstead, costText, takeSeconds, lengthRange, lengthCheck } from '../production-demo.js';
/* Studio's own length rule, handed to richard.js lengthVerdict so Research, the Proceed dialog and RICHARD word it one way */
const PD = { lengthRange, lengthCheck, takeSeconds };

/* ---------- module state (survives the router's re-render on every hash change) ---------- */
let cur = null;                         // { el, ctx }
let inflight = false;                   // a research refresh is running
const gen = { busy: false, minH: 0 };   // idea generation
let attempts = 0;
let panelStack = [];                    // keys to refocus when panels close, e.g. ['idea-x', 'ch-y']
let pushed = [];                        // panel hashes we pushed, so Close can go back instead of adding history
let lastPanelHtml = '', lastPageHtml = '';
const open = { method: false, demo: false };
let place = '';                         // the Research address last painted, without an open panel: where to come back to
let internal = false;                   // the last route change stayed inside Research (a tab or a panel), so nothing is restored

/* ---------- place: leaving Research and coming back with the Research link opens the same tab, batch and scroll ----------
 * The tab, view and batch are saved in the workspace (ui.researchPlace, through ACTIONS.setUi) whenever they change; the scroll
 * position for each place is kept for this browser tab only. */
const isRx = (h) => /^#\/research(\?|$)/.test(h);
function leaving() {
  if (!place) return;
  sessionStorage.setItem('rx-scroll:' + place, String(scrollY));   // our own key: the router's key can be an older address
  internal = isRx(location.hash);
}
function comingBack(doc) {
  const back = !internal; internal = false;
  if (!back) return;
  const routerKey = 'scroll:' + location.hash, saved = String(doc.ui.researchPlace || '');
  // the Research link (no tab given): the place the owner left
  if (location.hash === '#/research' && isRx(saved) && saved !== location.hash) history.replaceState(history.state, '', saved);
  const q = query(), key = 'rx-scroll:' + hashFor({ ...q, ch: '', idea: '' });
  if (sessionStorage.getItem(key) != null) sessionStorage.setItem(routerKey, sessionStorage.getItem(key));   // the router scrolls after render
}

const STAR = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/></svg>`;
const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const chev = () => ICONS.chev.replace('<svg', '<svg class="chev"');

/* ---------- URL ---------- */
/* an idea link without a tab (#/research?idea=x) belongs to the Ideas tab */
const tabOf = (q) => q.tab === 'ideas' || (!q.tab && q.idea && !q.ch) ? 'ideas' : 'channels';
const ORDER = ['tab', 'view', 'batch', 'len', 'cad', 'fit', 'ch', 'idea'];
function query() { const qs = location.hash.split('?')[1] || ''; return Object.fromEntries(new URLSearchParams(qs)); }
function hashFor(q) { const p = new URLSearchParams(); for (const k of ORDER) if (q[k]) p.set(k, q[k]); const s = p.toString(); return '#/research' + (s ? '?' + s : ''); }
function nav(patch, { replace = false } = {}) {
  const h = hashFor({ ...query(), ...patch });
  if (h === location.hash) { paint(); return; }
  if (replace) { history.replaceState(history.state, '', h); paint(); return; }
  sessionStorage.setItem('scroll:' + location.hash, String(scrollY));   // the router keys scroll by hash
  sessionStorage.setItem('scroll:' + h, String(scrollY));               // keep the page where it is
  location.hash = h;
}
function openPanel(kind, id, fromKey, extra = {}) {
  if (fromKey) panelStack.push(fromKey);
  const patch = { ...extra, ch: kind === 'ch' ? id : '', idea: kind === 'idea' ? id : '' };
  nav(patch); pushed.push(hashFor({ ...query(), ...patch }));
}
function closePanel() {
  const q = query();
  // opened from a link or a reload: nothing to return to yet, so go back to the card or row it belongs to
  if (!panelStack.length && (q.idea || q.ch)) panelStack.push(q.ch ? 'ch-' + q.ch : 'idea-' + q.idea);
  if (pushed.length && pushed[pushed.length - 1] === location.hash) { pushed.pop(); history.back(); }
  else { pushed = []; nav({ ch: '', idea: '', tab: tabOf(q) === 'ideas' ? 'ideas' : '' }); }
}
/* after a repaint: put focus back on whatever opened the panel that just closed */
function restoreFocus(root, dlg) {
  if (!panelStack.length) return;
  const k = panelStack[panelStack.length - 1], sel = `[data-k="${CSS.escape(k)}"]`, scope = dlg.open ? dlg : root;
  if (!scope.querySelector(sel)) {
    if (dlg.open) return;
    // the card or row is not on screen (another batch, a filter): the section heading takes focus instead
    panelStack = []; const h = root.querySelector('[data-k="ideas-h"], [data-k="ch-h"]');
    if (h) setTimeout(() => h.focus({ preventScroll: true }), 0); return;
  }
  panelStack.pop();
  // after the router has finished (it focuses <main> right after render)
  setTimeout(() => scope.querySelector(sel)?.focus({ preventScroll: true }), 0);
}

/* ---------- words ---------- */
const fitWord = (n) => n >= 75 ? 'Strong' : n >= 55 ? 'Good' : n >= 35 ? 'Some' : 'Weak';
const momWord = (n) => n >= 65 ? 'Rising' : n >= 35 ? 'Steady' : 'Cooling';
/* lengths as counted from the uploads the drawer lists: "12 Shorts, 18 to 74 s" */
const lengthWord = (c) => { const n = (c.uploads || []).length, sp = lengthSpan(c);
  return `${n} ${n === 1 ? 'Short' : 'Shorts'}${sp ? sp.min === sp.max ? `, ${sp.min} s` : `, ${sp.min} to ${sp.max} s` : ''}`; };
/* a short video's length on a chip: "Short · 45 s", "Short · up to 3 min". Given where it goes (an idea, a draft, a booked or
 * posted video), it names those places instead, in the words Overview's queue rows use (shell.js videoFormat):
 * "TikTok · 45 s", "YouTube Shorts and TikTok · 45 s". A ranked channel's upload is a YouTube Short, so it keeps "Short". */
const shortChip = (sec, where = 'Short') => Number(sec) >= 180 ? `${where} · up to 3 min` : `${where} · ${Number(sec) || 45} s`;

/* ---------- one length story for a project (R17, R18): the same on Research, Overview, Studio and the estimate ----------
 * The target is where the video goes and how long it should run, from shell.js videoTarget, which Overview and Publishing
 * use too: until a video is booked or posted that is the owner's CURRENT answer to "Where you post and how long" (never
 * the copy saved on the video when it was made), so every idea, draft and queued project follows the answer when it
 * changes. Next to it, what the takes really run: an approved take as Overview says it ("Take A runs 49 s"), otherwise
 * every take; the example project before its takes exist: its example scripts, which do not change with the answer.
 * Too long or too short is judged ONLY by Studio's final checks (production-demo.js lengthRange and lengthCheck, worded by
 * richard.js lengthVerdict): the gap is worked out from the real numbers, the rule is quoted ("fine from 54 to 66 seconds
 * (within 10%)"), and it says plainly whether the length stops approval. The Channels filter uses the same window. */
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function lengthStory(i, doc) {
  const v = (i.videoId && doc.videos.find(x => x.id === i.videoId)) || null, answer = formatLabel(doc.profile);
  const tg = v ? videoTarget(doc, v) : { fromAnswer: true, platforms: doc.profile.platforms, lengthSec: Number(doc.profile.lengthSec) || 45, takeSec: 0, takeLabel: '' };
  /* where it goes: the owner's current answer until it is booked or posted (R21: a TikTok-only answer read "Short · 30 s target") */
  /* R46: `where` is returned too, so every sentence on Research that names where a video goes (the "Make three takes?" dialog
   * included) reads it from videoTarget, as Overview, Publishing, Live and Studio's header do */
  const where = platformsLabel(tg.platforms || doc.profile);
  if (!tg.fromAnswer) return { where, chip: shortChip(tg.lengthSec, where), takes: null, row: `Runs ${tg.lengthSec} s: its length when it was booked or posted. Your answer to where you post and how long is now “${answer}”.` };
  const target = tg.lengthSec, chipA = `${where} · ${targetWords(target)}`, rowA = `${cap(targetWords(target))}, from your answer to where you post and how long: “${answer}”.`;
  let items = [], who = '';
  if (tg.takeSec) { const t = v.variants.find(x => x.id === v.approvedVariantId), f = lengthFindingOf(t); items = [{ label: tg.takeLabel, secs: tg.takeSec, sev: f?.severity || '', resolved: !!f?.resolved, reason: fineReason(f), approved: true }]; who = 'approved'; }
  else if (v?.variants?.length) { items = takeItems(v, PD); who = 'takes'; }
  else { const s = v && seedFor(v); if (s) { items = s.takes.slice(0, 3).map((t, n) => ({ label: t.label || 'ABC'[n], secs: takeSeconds(t) })); who = 'example'; } }
  const vd = items.length ? lengthVerdict(items, doc, v, PD, { ahead: who === 'example' }) : null;
  if (!vd) return { where, chip: chipA, takes: null, row: rowA };
  const run = who === 'approved' ? `Take ${tg.takeLabel} runs ${vd.span}` : `${who === 'example' ? 'Example takes run' : 'Takes run'} ${vd.span}`;
  const lead = who === 'approved' ? `The approved Take ${tg.takeLabel} runs ${vd.span}` : who === 'example' ? `The example takes run ${vd.span}` : `The takes run ${vd.span}`;
  const fixed = who === 'example' ? ' They were written by hand for the demo and do not change with your answer.' : '';
  /* outside Studio's "fine" window (whether or not it stops approval) */
  const away = vd.level !== 'fine' || vd.markedLabels.length > 0 || items.some(x => x.sev && x.sev !== 'info');
  /* R28: whenever the gap is quoted, so is the owner marking that length as fine (with his reason). The card's note used to
   * say only "Take C runs 49 s: 19 s over your 30 s answer" while Studio and Overview said he had marked it fine. */
  const reason = items[0]?.reason, marked = !vd.markedLabels.length ? '' : who === 'approved'
    ? ` You marked its length as fine before approving it${reason ? ` (your reason: “${reason}”)` : ''}.` : ' ' + vd.marked;
  /* R29: an approved take whose length check needs him again (the answer changed after approving) stays approved; it says so
   * in Studio's words ("keep the approval only if the take still fits"), never only the rule as if nothing were open */
  const apprOpen = who === 'approved' && vd.level === 'block';
  const gate = who === 'approved' && !apprOpen ? `Studio's final checks call a take ${vd.rule}.${marked}` : vd.gate;
  const off = away ? `${lead}: ${vd.gap}.${fixed} ${gate}` : '';
  return { where, chip: chipA, takes: { text: run, warn: vd.level !== 'fine' && (who !== 'approved' || apprOpen) }, row: rowA + ' ' + (off || `${lead}: ${vd.gap}. ${vd.gate}`), off,
    note: away ? `${run}: ${vd.gap}. ${who === 'approved' && !apprOpen ? `Studio's final checks call a take ${vd.rule}.` : vd.short || `Studio's final checks call a take ${vd.rule}.`}${marked}` : '' };
}
const lengthChips = (i, doc, ls = lengthStory(i, doc)) => chip(ls.chip, 'idle') + (ls.takes ? chip(ls.takes.text, ls.takes.warn ? 'warn' : 'idle') : '');
const cadence = (c) => c == null ? 'cadence unknown' : c >= 1 ? `about ${c} a week` : `about ${Math.max(1, Math.round(c * 4.3))} a month`;
const scoreText = (n) => (Math.round(Number(n) * 10) / 10).toFixed(1);
const tag = (kind) => kind === 'obs' ? '<span class="rx-tag rx-tag-obs">Observed</span>' : kind === 'est' ? '<span class="rx-tag rx-tag-est">Tubeline estimate</span>' : kind === 'cnt' ? '<span class="rx-tag rx-tag-obs">Counted from the list</span>' : '<span class="rx-tag rx-tag-na">Not available</span>';
const quote = (s) => `“${s}”`;
/* the answers Research works from: the owner's niche when the demo has samples for it, else the sample niche picked to browse */
const rprof = (doc) => researchProfile(doc.profile, doc.ui.researchBrowse);
/* ---------- the channel list on screen (R22) ----------
 * A list made for other answers is never shown with the numbers of those answers. After the length answer changed, Research
 * showed "Refreshing…" with the fit scores and ranks counted for the OLD length under the NEW length filter, then corrected
 * itself. Now:
 * - made for these answers: shown as saved.
 * - only where you post or the length changed: the channels and their Shorts are the same (nothing they posted reads the
 *   owner's answers), so each channel's fit is counted again from its own listed Shorts at once (research-demo.js recount,
 *   which gives exactly what making the list again gives) and saved; nothing is fetched, so there is nothing to refresh.
 * - the niche, subtopics or the demo's method changed: the channels themselves change, so the old ones are kept off screen
 *   while the new list is made. If making it fails, the old channels are all there is: they are shown counted for the
 *   answers now, and the page says they were found for earlier answers.
 * {channels, mine (the list is for this niche), current, remaking, recounted, earlier} */
let listMemo = { at: '', R: null, out: null };   // a paint asks many times (every idea card); count once per list and answers
function listOf(doc, rp = rprof(doc)) {
  const R = doc.research;
  if (doc.mode !== 'demo') return { channels: R.channels, mine: true, current: true };
  if (!rp || R.niche !== rp.niche) return { channels: [], mine: false, remaking: true };
  const made = String(doc.ui.researchKey || ''), key = researchKey(rp);
  if (made === key) return { channels: R.channels, mine: true, current: true };
  const at = [made, key, R.status].join('\u0001');
  if (listMemo.R === R && listMemo.at === at) return listMemo.out;
  const same = sameChannels(made, rp);
  const out = !same && R.status !== 'failed' ? { channels: [], mine: true, remaking: true }
    : { channels: recount(R.channels, rp).channels, mine: true, recounted: true, earlier: !same };
  listMemo = { at, R, out }; return out;
}
const listFor = (doc, rp = rprof(doc)) => !!rp && listOf(doc, rp).mine;
/* R28: the number on the Channels tab. While the demo is still ranking (the first visit, or the niche changed) there is no list
 * yet, and "Channels 0" read as a result: the activity list said "Ranked 12 channels" the same minute. So until a ranking is
 * there it says "ranking…"; a 0 is shown only when it is the answer (the last refresh failed with nothing ranked, or the demo
 * has no samples for the niche). */
function channelCount(doc) {
  const rp = rprof(doc), R = doc.research;
  if (doc.mode === 'demo' && !rp) return '0';
  const view = listOf(doc, rp), n = view.channels.filter(c => c.signals?.enough !== false).length;
  if (n || doc.mode !== 'demo' || R.status === 'failed') return String(n);
  return inflight || ['empty', 'loading'].includes(R.status) || view.remaking ? 'ranking…' : '0';
}
const bar = (label, word, n, id) => html`<span class="rx-meter${label === 'Fit' ? ' rx-meter-fit' : ''}"><span class="rx-m-l"><span class="faint">${label}</span> <b>${word}</b> <span class="faint num">${n}</span></span><span class="rx-bar" role="img" aria-label="${label}: ${word}, ${n} out of 100 (Tubeline estimate)"><i style="width:${Math.max(3, n)}%"></i></span></span>`;
function announce(msg) { const s = cur?.el.querySelector('#rx-live'); if (s) { s.textContent = ''; setTimeout(() => { s.textContent = msg; }, 30); } }

/* ---------- filters ---------- */
function filters(doc, q) {
  const setupLen = 'mine', len = LENGTH_FILTERS.some(([v]) => v === q.len) ? q.len : setupLen;
  const f = { len, cad: Number(q.cad || 0), fit: Number(q.fit || 0), profile: rprof(doc) || doc.profile };
  f.fromSetup = f.len === setupLen && !f.cad && !f.fit; f.setupLen = setupLen; return f;
}
/* the length filters ask "has at least one Short of that length", counted from the channel's listed uploads */
function passes(c, f) { return makesLength(c, f.len, f.profile) && (c.cadencePerWeek || 0) >= f.cad && c.fit >= f.fit; }

/* ---------- research actions ---------- */
async function refresh(actor = 'owner') {
  if (inflight) return;
  const { store } = cur.ctx, A = store.ACTIONS, d = store.get(), had = d.research.channels.length, rp = rprof(d);
  if (!rp && d.mode === 'demo') return;
  inflight = true;
  A.setResearch({ status: 'loading', error: '' });
  try {
    const patch = d.mode === 'live' ? await liveResearch() : await refreshDemoResearch(rp, { simulateFailures: !!store.get().ui.researchSimFail });
    const nR = patch.channels.filter(c => c.signals?.enough).length, nT = patch.channels.length - nR;
    inflight = false; A.setResearch(patch, actor, `Ranked ${nR} channels for ${nicheName(rp)}${nT ? ` (${nT} more had too little evidence)` : ''}${patch.demo ? ' (demo)' : ''}`);
    A.setUi({ researchKey: researchKey(rp), researchCounted: '' }); announce(`Channel list refreshed: ${nR} ranked channels.`);
  } catch (e) {
    inflight = false;
    const msg = d.mode === 'live' ? 'Research needs your YouTube channel connected and the server step switched on. Neither is ready yet.' : (e.message || 'The refresh did not finish.');
    A.setResearch({ status: 'failed', error: msg }); announce(had ? 'Refresh failed. The earlier list is still shown.' : 'Refresh failed.');
  }
}
/* the list was made for other channels (niche, subtopics or the demo's method changed since): it must be made again. Only
 * where you post or the length changed: the same channels are counted again instead (countAgain), with nothing fetched. */
const answersChanged = (doc) => { const rp = rprof(doc); return doc.mode === 'demo' && !!rp && ['ready', 'stale', 'partial'].includes(doc.research.status) && doc.ui.researchKey !== researchKey(rp) && !sameChannels(doc.ui.researchKey, rp); };
const toCount = (doc, rp = rprof(doc)) => doc.mode === 'demo' && !!rp && doc.research.niche === rp.niche && doc.research.channels.length > 0
  && !['empty', 'loading'].includes(doc.research.status) && doc.ui.researchKey !== researchKey(rp) && sameChannels(doc.ui.researchKey, rp);
function ensureResearch(doc) {
  const rp = rprof(doc);
  if (inflight || doc.mode !== 'demo' || !rp) return;
  const R = doc.research, expired = R.expiresAt && new Date(R.expiresAt) < new Date();
  if (R.status === 'empty' || R.status === 'loading' || R.niche !== rp.niche || answersChanged(doc) || expired) setTimeout(() => refresh('system'), 0);
  else if (toCount(doc, rp)) setTimeout(countAgain, 0);
}
/* Save the same channels counted for the answers now (the page already shows them so: listOf). Not a refresh: the Shorts and
 * the "Last refresh" time stay as they were, and nothing is added to the activity list. */
function countAgain() {
  if (!cur || inflight) return;
  const { store } = cur.ctx, d = store.get(), rp = rprof(d);
  if (!toCount(d, rp)) return;
  const r = recount(d.research.channels, rp), key = researchKey(rp);
  store.ACTIONS.setResearch({ channels: r.channels, method: r.method });
  store.ACTIONS.setUi({ researchKey: key, researchCounted: key });
}

/* ---------- idea actions ---------- */
/* which samples have been shown for a niche (since the owner last started them over) and how many are left */
function stockFor(doc, rp) {
  const seen = seenSampleIds(doc.ideas, rp.niche, (doc.ui.sampleResetAt || {})[rp.niche] || '');
  return { seen, ...sampleStock(rp, rp.niche, seen) };
}
async function generate() {
  if (gen.busy) return;
  const { store } = cur.ctx, A = store.ACTIONS, d = store.get(), rp = rprof(d);
  if (!rp && d.mode === 'demo') return;
  gen.busy = true; restarted = ''; gen.minH = cur.el.querySelector('[data-slot=ideas]')?.offsetHeight || 0;
  nav({ tab: 'ideas', view: '', batch: '' }, { replace: true }); announce('Picking five sample ideas…');
  try {
    const own = !rp.sampleBrowse, niche = rp.niche;
    const ideas = d.mode === 'live' ? await liveIdeas() : await generateIdeas({ profile: rp, niche, own, seen: stockFor(store.get(), rp).seen,
      counter: d.ideaBatches.length * 31 + (++attempts), simulateFailures: !!d.ui.researchSimFail });
    gen.busy = false;
    if (ideas.length < 5) { paint(); announce('There are not five unseen sample ideas left.'); setTimeout(() => cur?.el.querySelector('[data-k=restart]')?.focus({ preventScroll: true }), 0); return; }
    const b = A.addIdeaBatch(ideas, { basedOn: batchSummary(rp, niche, own), demo: d.mode === 'demo' });
    history.replaceState(history.state, '', hashFor({ ...query(), batch: b.id })); paint();
    announce('Five sample ideas are ready.');
    setTimeout(() => cur?.el.querySelector('[data-slot=ideas] .rx-idea-open')?.focus({ preventScroll: true }), 0);
  } catch (e) {
    gen.busy = false;
    A.failIdeaBatch(FAIL_LINE); paint(); announce(FAIL_LINE);
    setTimeout(() => cur?.el.querySelector('[data-k=retry-gen]')?.focus({ preventScroll: true }), 0);
  }
}
/* R28: said in the Sample ideas card itself (restarted), not in a floating message over Research's header */
let restarted = '';                     // the niche whose samples were just started over, until the next batch
function restartSamples() {
  const { store } = cur.ctx, d = store.get(), rp = rprof(d); if (!rp) return;
  restarted = rp.niche;
  store.ACTIONS.setUi({ sampleResetAt: { ...(d.ui.sampleResetAt || {}), [rp.niche]: new Date().toISOString() } });
  announce(`The samples for ${rp.niche} start over. Your batches, favourites and drafts are kept.`);
  setTimeout(() => cur?.el.querySelector('[data-k=gen]')?.focus({ preventScroll: true }), 0);
}
/* an idea sent to production straight from a batch was never a draft: its video was made at the moment it was sent */
function wasDraft(i, doc) {
  const v = i.videoId && doc.videos.find(x => x.id === i.videoId);
  return !!v && (!v.productionRequestedAt || Date.parse(v.productionRequestedAt) - Date.parse(v.createdAt) > 2000);
}
/* what an idea was made for: a sample's niche (and whether it was the owner's own niche then), or an older batch's stored line */
function madeFor(i, doc) {
  const m = sampleOf(i);
  if (m) { const nicheChanged = !!m.own && sampleNicheFor(doc.profile.niche) !== m.niche; return { niche: m.niche, sample: m, nicheChanged, stale: nicheChanged, computed: true }; }
  const b = doc.ideaBatches.find(x => x.id === i.batchId);
  const niche = b ? (b.basedOn.match(/niche “([^”]*)”/i) || [])[1] || '' : '';
  return { niche, seeded: !b && i.demo, nicheChanged: false, stale: true, computed: false };
}
/* ---------- the example project's lengths (R25) ----------
 * The example idea's note was the seed's fixed line "three short vertical takes, each under a minute", which stayed on the card
 * after a scene change made Take A run 1:06. The note is now written here from the takes as they are (their example scripts
 * before they are made), in the same seconds as the length chip, so it follows every change. */
const NUM_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const andList = (xs) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
/** The takes of an idea's video with what each runs now: the takes once made, else the example scripts ([] for any other idea). */
function takeRuns(i, doc) {
  const v = i.videoId && doc.videos.find(x => x.id === i.videoId); if (!v) return { v: null, made: false, list: [] };
  if (v.variants?.length) return { v, made: true, list: v.variants.map((t, n) => ({ label: t.label || 'ABC'[n], secs: Math.round(takeSeconds(t)) })) };
  const s = seedFor(v); return { v, made: false, list: s ? s.takes.slice(0, 3).map((t, n) => ({ label: t.label || 'ABC'[n], secs: Math.round(takeSeconds(t)) })) : [] };
}
/** "Take A runs 66 s, Take B 49 s and Take C 48 s" */
const runsWords = (list) => andList(list.map((t, k) => `Take ${t.label} ${k ? '' : 'runs '}${t.secs} s`));
function seedNote(i, doc) {
  const v = i.videoId && doc.videos.find(x => x.id === i.videoId); if (!v || !seedFor(v)) return '';
  const r = takeRuns(i, doc), n = r.list.length;
  const what = `The demo's example project: ${NUM_WORDS[n] || n} short vertical take${n === 1 ? '' : 's'} (9:16), ${r.made ? 'made from example scripts' : 'with example scripts'} written for the demo and checked against the sources listed.`;
  const runs = n ? (r.made ? ` As they are now, ${runsWords(r.list)}.` : ` As written, ${runsWords(r.list)}.`) : '';
  return what + runs + (!r.made && !v.productionRequestedAt ? ' Proceed to production to watch them being made.' : '');
}
/** A length the idea's own words promise ("In under a minute: …") that a take now runs past: the warning line, or ''. Only for an
 *  idea whose takes (or example scripts) exist, so there is something real to set it against. */
const SAID_MAX = /(?:^|[^\p{L}])((?:in\s+)?(?:under|less than|no more than|up to|at most)\s+(a|an|one|\d+)[\s-]+(minutes?|mins?|seconds?|secs?))\b/iu;
function saidLengthNote(i, doc, t) {
  const r = takeRuns(i, doc); if (!r.list.length) return '';
  for (const [field, text] of [['viewer gets', t.payoff], ['hook', t.hook]]) {
    const m = SAID_MAX.exec(String(text || '')); if (!m) continue;
    const n = /^\d/.test(m[2]) ? Number(m[2]) : 1, max = n * (/^m/i.test(m[3]) ? 60 : 1);
    const over = r.list.filter(x => x.secs > max);
    if (over.length) return `This idea's “${cap(field)}” line says “${m[1]}”, but ${runsWords(over)}${r.made ? ' now' : ' as written'}.`;
  }
  return '';
}
const whyOf = (i, doc) => seedNote(i, doc) || i.why;
function staleNote(mf, doc) {
  return mf.nicheChanged ? html`<p class="note warn rx-stale">${raw(ICONS.info)}<span>It was made when your niche was “${mf.niche}”. Your niche is now “${doc.profile.niche}”.</span></p>` : '';
}
/* ---------- one estimate dialog for every way into production (R26) ----------
 * Research's "Proceed to production" and Studio's "Make three takes" (on its list and on the project's page) open THIS dialog,
 * so the owner sees the same facts whichever he starts from: the estimate at a glance (time, cost, the budget check, what is
 * charged now), the takes, the length against his answer (a warning when the takes run outside Studio's "fine" window), the
 * estimate line by line with what the demo uses instead, and what the demo charges. Before R26 Studio had its own copy with
 * neither the glance nor the length warning.
 * The example project (builder D1) really starts its three takes; any other idea is queued, because writing its scripts needs
 * RICHARD's AI, which is not switched on.
 * The dialog's buttons stay in view: only the text between the heading and the buttons scrolls (on a phone the estimate is
 * a couple of screens long). It is a labelled region that takes focus, so the keyboard can scroll it too. */
function pinActions(d) {
  const form = d.querySelector('form'), body = d.querySelector('.dlg-body'), acts = d.querySelector('.dlg-actions');
  if (!form || !body || !acts) return;
  Object.assign(form.style, { display: 'flex', flexDirection: 'column', maxHeight: 'calc(100dvh - 34px)', overflow: 'hidden' });
  Object.assign(body.style, { flex: '1 1 auto', minHeight: '0', overflowY: 'auto', overscrollBehavior: 'contain', margin: '0 calc(-1 * var(--sp-2))', padding: '0 var(--sp-2)' });
  Object.assign(acts.style, { flex: 'none', borderTop: '1px solid var(--line)', paddingTop: 'var(--sp-3)' });
  body.tabIndex = 0; body.setAttribute('role', 'region'); body.setAttribute('aria-label', 'What happens, and the estimate');
}
const STARTED_WORDS = 'Making three takes side by side, each starting a step after the one before. Watch each one as soon as it is ready.';
let proceedOpen = null, proceedLoading = false;           // the dialog on screen: a second click (from either page) never stacks another
/**
 * The estimate dialog before production, for Research and Studio alike.
 * ctx = { store, go, toast }; target = { ideaId } (Research) or { videoId } (Studio); the other is found from it.
 * opts.leave(href): how the caller moves to another page (default ctx.go; Research also forgets its open panels).
 * opts.started(videoId, words): after the example project's takes start, instead of the default (words = the message only a
 *   screen reader hears, then the project's page in Studio). Studio can pass its own live region and page change here.
 * Resolves true when it handled the press (opened the dialog, brought the open one back into focus, or went to the takes that
 * already exist), false when there is nothing to open (no such idea or video).
 */
export async function productionDialog(ctx, { ideaId = '', videoId = '' } = {}, opts = {}) {
  if (proceedLoading) return true;
  if (proceedOpen?.isConnected) { proceedOpen.querySelector('h2')?.focus(); return true; }
  proceedLoading = true;
  try { await productionReady; } finally { proceedLoading = false; }   // the example project's scripts (loaded once, normally long before)
  const { store, go, toast } = ctx, doc = store.get();
  let i = ideaId ? doc.ideas.find(x => x.id === ideaId) : null;
  const v = (i?.videoId && doc.videos.find(x => x.id === i.videoId)) || (!i && videoId && doc.videos.find(x => x.id === videoId)) || null;
  if (!i && v) i = doc.ideas.find(x => x.id === v.ideaId) || doc.ideas.find(x => x.videoId === v.id) || null;
  if (!i && !v) return false;
  const leave = typeof opts.leave === 'function' ? opts.leave : (href) => go(href);
  if (v?.variants?.length) { leave('#/studio/' + v.id); return true; }   // its takes already exist
  const seed = v ? seedFor(v) : null;
  if (!seed && !i) { toast('This video has no example script. Writing its scripts needs RICHARD\'s AI, which is not switched on.', { kind: 'warn' }); return true; }
  const title = (v && v.title) || i.title;
  /* the same estimate and the same sentences Studio shows (production-demo.js), so the two never disagree: time first, then cost
   * line by line, the total, and the comparison with the owner's budget answers. Both kinds of idea get all of it (R14). */
  const est = productionEstimate(v || { seed: '' }, doc), sum = estimateSummary(est, doc);
  const lines = html`<p class="small"><strong>Time:</strong> ${sum.timeWords}</p>
    <ul class="pd-lines" style="list-style:none;display:grid;gap:var(--sp-3);margin:0;padding:0">${est.lines.map(l => raw(html`<li style="display:grid;gap:2px">
      <span class="row-flex" style="justify-content:space-between;gap:var(--sp-2)"><strong>${l.provider}</strong><span class="num">${costText(l)}</span></span>
      <span class="xs faint">${l.basis}</span>${raw(seed && demoInstead(l) ? html`<span class="xs"><strong>${demoInstead(l)}</strong></span>` : '')}</li>`))}</ul>
    <p class="small"><strong>Total for real takes:</strong> ${sum.totalWords}</p>
    <p class="small"><strong>Against your budget:</strong> ${sum.budgetWords} <a href="#/settings/answer/budget" data-pd-example>Your budget answers</a></p>
    ${raw(est.note ? html`<p class="xs faint">${est.note}</p>` : '')}`;
  /* R20: the estimate in four facts at the very top, so the time, the total, the budget check and what is charged now are on the
   * first screen (a phone included) before the pinned button can be pressed; the full lines follow under it. R21: two by two at
   * every width, so the total's note (this video, on top of the plan, what is not counted) is not squeezed into a narrow column */
  const glance = html`<section aria-labelledby="pd-glance-h" data-pd="glance" style="border:1px solid var(--line);border-radius:var(--r-md, 12px);padding:var(--sp-3)">
      <h3 id="pd-glance-h" class="xs faint" style="margin:0 0 var(--sp-2);font-weight:600">The estimate at a glance</h3>
      <dl style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--sp-3);margin:0">${estimateGlance(est, sum, doc, { seed: !!seed }).map(g => raw(html`<div style="min-width:0"><dt class="xs faint">${g.label}</dt><dd class="small" style="margin:0"><strong>${g.value}</strong>${raw(g.note ? html`<span class="xs faint" style="display:block">${g.note}</span>` : '')}</dd></div>`))}</dl>
    </section>`;
  const example = !seed && doc.videos.find(x => x.seed && seedFor(x));
  /* the length story reads the video through the idea's videoId; a video with no idea record is read directly */
  const ls = lengthStory(i || { videoId: v.id }, doc);
  let d;
  if (seed) {
    d = dialog({ title: 'Make three takes?', body: html`<div class="stack">
      ${raw(glance)}
      <p>“${title}”: three takes of the same idea as short vertical videos (9:16) for ${ls.where}, each with its own hook, structure and pictures:</p>
      <ul style="margin:0;padding-left:1.2em">${seed.takes.slice(0, 3).map((t, n) => raw(html`<li><strong>Take ${t.label || 'ABC'[n]}</strong>: ${t.angle}</li>`))}</ul>
      <p class="xs faint">From example scripts written for the demo, checked against the sources listed.</p>
      ${raw(ls.off ? html`<p class="note warn" data-pd="length">${raw(ICONS.info)}<span><strong>Length.</strong> Your answer to where you post and how long is “${formatLabel(doc.profile)}”. ${ls.off}</span></p>`
        : html`<p class="small" data-pd="length"><strong>Length:</strong> ${ls.row}</p>`)}
      <h3 style="font-size:var(--fs-md)">The estimate line by line: time, and what real takes would cost</h3>
      ${raw(lines)}
      <p class="note"><span><strong>Nothing is charged in the demo.</strong> It uses this browser's own voice, pictures drawn by Tubeline and no music. The takes are made one step at a time while this page is open. Nothing runs while it is closed; it carries on when you come back.</span></p>
    </div>`, actions: [{ label: 'Not now' }, { label: 'Make three takes', primary: true, run: () => {
      const d2 = store.get(), v2 = d2.videos.find(x => x.id === v.id);
      if (v2?.variants?.length) { leave('#/studio/' + v2.id); return; }   // already started (another tab or a quick second press)
      const okStart = v2 && store.ACTIONS.startProduction(v2.id, { variants: buildTakes(v2, d2), estimate: productionEstimate(v2, d2) });
      if (!okStart) { toast('Could not start the takes. Try again.', { kind: 'bad' }); return; }
      if (typeof opts.started === 'function') { opts.started(v2.id, STARTED_WORDS); return; }
      /* R20: no floating message: on a phone it sat over Studio's player controls for seconds, and Studio's take cards and
       * next box already say what is happening. Screen readers still hear it (the message area is a live region). */
      toast(STARTED_WORDS, { kind: 'ok' });
      document.querySelector('#toasts')?.lastElementChild?.classList.add('sr-only');
      leave('#/studio/' + v2.id);
    } }] });
  } else {
    d = dialog({ title: 'Proceed to production?', body: html`<div class="stack">
      <p>“${title}”</p>
      <p class="note warn">${raw(ICONS.info)}<span><strong>Writing the scripts for this idea needs RICHARD's AI, which is not switched on yet.</strong> It waits in Studio, queued. Nothing is made or spent.</span></p>
      ${raw(glance)}
      <p class="small"><strong>You can undo this.</strong> In Studio, “Take it out of the queue” puts it back in your drafts.</p>
      <p class="small" data-pd="length"><strong>Length:</strong> ${ls.row}</p>
      <h3 style="font-size:var(--fs-md)">The estimate line by line, for when it is switched on: time and cost</h3>
      ${raw(lines)}
      ${raw(example ? html`<p class="small">To try the whole flow now, open the example project <a href="#/studio/${example.id}" data-pd-example>“${example.title}”</a>.</p>` : '')}
    </div>`, actions: [{ label: 'Not now' }, { label: 'Queue it for Studio', primary: true, run: () => {
      const fromDrafts = i.status === 'draft';
      const vid = store.ACTIONS.ideaToProduction(i.id); if (!vid) { toast('Could not queue that idea. Try again.', { kind: 'bad' }); return; }
      toast(`Queued for Studio. ${fromDrafts ? 'It has left your drafts. ' : ''}Find it under Research, Ideas, Sent to production. Its scripts are written once RICHARD's AI is switched on.`, { kind: 'ok' }); leave('#/studio/' + vid);
    } }] });
  }
  pinActions(d);
  proceedOpen = d; d.addEventListener('close', () => { if (proceedOpen === d) proceedOpen = null; });
  const h = d.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus(); }   // start at the top (on phones the estimate is long)
  d.addEventListener('click', (e) => { const a = e.target.closest('a[data-pd-example]'); if (!a) return; e.preventDefault(); d.close(); leave(a.getAttribute('href')); });
  return true;
}
/* Research's Proceed to production: the shared dialog; leaving Research forgets its open panels */
function proceed(id) {
  if (!cur) return;
  productionDialog(cur.ctx, { ideaId: id }, { leave: (href) => { pushed = []; panelStack = []; cur?.ctx.go(href); } });
}
/* R28: Save as draft says so in the idea's own panel, right where it was pressed, and the panel stays open. It used to close the
 * panel and raise a floating message, which at 1280px sat over Research's header text for seconds. The line "Saved in your
 * drafts" (with a way to the Drafts list) takes the button's place in the panel's footer and takes focus, so the keyboard is
 * not left on nothing; a screen reader hears it too. */
function saveDraft(id) {
  const { store, toast } = cur.ctx, vid = store.ACTIONS.saveIdeaDraft(id);
  if (!vid) { toast('Could not save that idea. Try again.', { kind: 'bad' }); return; }
  paint();
  cur?.el.querySelector('dialog.rx-panel #rx-p-saved')?.focus({ preventScroll: true });
  announce('Saved as a draft. It will still be here after a reload.');
}
/* the panel's "Show your drafts": the Drafts list, with focus on this idea's card */
function toDrafts(id) {
  pushed = []; panelStack = ['idea-' + id];
  nav({ tab: 'ideas', view: 'drafts', batch: '', idea: '', ch: '' });
}

/* ---------- a niche the demo has no samples for ---------- */
const needNiche = (what) => html`<div class="card empty rx-empty"><span class="em-ic">${raw(ICONS.research)}</span><h2>${what} needs your niche first</h2>
    <p>Tell RICHARD what your channel is about. It takes about a minute.</p>
    <a class="btn btn-primary" href="#/setup/niche?from=${encodeURIComponent('#/research')}">Add your niche</a></div>`;
const nicheButtons = (cur) => html`<ul class="rx-niches" role="list">${SAMPLE_NICHES.map(n => raw(html`<li><button type="button" class="rx-niche" data-browse="${n}" data-k="browse-${n}" aria-pressed="${n === cur}">${n}</button></li>`))}</ul>`;
/* Channels and Ideas both say it the same way: what the demo has, that it is not the owner's niche, and a way to browse */
function otherNiche(doc, tab) {
  const p = doc.profile;
  return html`<section class="card rx-other" aria-labelledby="rx-other-h">
    <h2 id="rx-other-h" tabindex="-1" data-k="${tab === 'ideas' ? 'ideas-h' : 'ch-h'}">The demo has no samples for “${p.niche}”</h2>
    <p>The demo has made-up channels and hand-written sample ideas only for the ${SAMPLE_NICHES.length} niches below. Your niche “${p.niche}” is not one of them, so nothing on this page is made from it. Real channels and ideas for any niche arrive when YouTube is connected and RICHARD's AI is switched on.</p>
    <p class="small rx-niches-l" id="rx-browse-l">Browse samples for:</p>
    ${raw(nicheButtons(''))}
    <p class="xs faint">Browsing shows another niche's samples so you can see how Research works. They are not about your niche. <a href="#/setup/niche?from=${encodeURIComponent('#/research')}">Change your niche</a></p>
  </section>`;
}
/* shown on both tabs while browsing another niche's samples */
function browsing(doc, rp) {
  if (!rp?.sampleBrowse) return '';
  return html`<div class="note warn rx-browse" role="region" aria-label="Browsing a sample niche">${raw(ICONS.info)}<div class="rx-browse-t">
      <p><strong>Browsing samples for “${rp.niche}”.</strong> This is not your niche “${doc.profile.niche}”: the demo has no samples for it.</p>
      <div class="rx-browse-c"><label class="rx-sel"><span>Browse samples for</span><select data-browse-pick data-k="browse-pick">${raw(SAMPLE_NICHES.map(n => `<option value="${esc(n)}"${n === rp.niche ? ' selected' : ''}>${esc(n)}</option>`).join(''))}</select></label>
      <button type="button" class="btn btn-ghost btn-sm" data-browse="" data-k="browse-stop">Stop browsing</button></div></div></div>`;
}

/* ---------- channels tab ---------- */
function channelsHtml(doc, q) {
  const R = doc.research, p = doc.profile, rp = rprof(doc);
  if (!p.niche) return needNiche('Research');
  if (!rp) return otherNiche(doc, 'channels');
  const view = listOf(doc, rp), mine = view.mine;
  const f = filters(doc, q), loading = R.status === 'loading' || inflight || (!!view.remaking && doc.mode === 'demo');
  const ranked = view.channels.filter(c => c.signals?.enough !== false).sort((a, b) => a.rank - b.rank).slice(0, 20);
  const thin = view.channels.filter(c => c.signals?.enough === false);
  const shown = ranked.filter(c => passes(c, f)), hidden = ranked.length - shown.length;
  const expired = R.expiresAt && new Date(R.expiresAt) < new Date();
  const zone = zoneWords(doc);   // "US Central (Chicago)", the words setup, Settings and every other screen use
  const band = lengthBand(p);    // "near your length": Studio's own window (research-demo.js lengthBand)

  const meta = html`<section class="card rx-meta" aria-labelledby="rx-ch-h">
    <div class="rx-meta-top">
      <div><h2 id="rx-ch-h" tabindex="-1" data-k="ch-h">${rp.sampleBrowse ? `Demo channels for “${rp.niche}”, ranked` : 'Channels like yours, ranked'}</h2><p class="small muted">For ${nicheName(rp)}. ${ranked.length ? `${ranked.length} ranked${thin.length ? `, ${thin.length} with too little evidence` : ''}.` : ''}</p></div>
      <button type="button" class="btn btn-ghost rx-refresh" data-refresh data-k="refresh" ${raw(loading ? 'aria-disabled="true"' : '')} aria-describedby="rx-ref-when">
        <span class="rx-spin" aria-hidden="true" ${raw(loading ? '' : 'hidden')}></span>${loading ? 'Refreshing…' : 'Refresh'}</button>
    </div>
    ${raw(doc.mode === 'demo' ? html`<p class="small rx-match">${describeMatch(rp).text}</p>` : '')}
    <dl class="rx-facts">
      <div><dt>Source</dt><dd><span class="chip chip-info"><i aria-hidden="true"></i>${R.demo || doc.mode === 'demo' ? 'Public YouTube data (demo)' : 'Public YouTube data'}</span> ${raw(R.demo ? demoBadge() : '')}</dd></div>
      <div><dt>Evidence window</dt><dd>${R.window || `Last ${WINDOW_DAYS} days of public uploads`}</dd></div>
      <div><dt>Last refresh</dt><dd id="rx-ref-when">${R.refreshedAt ? rel(R.refreshedAt) : 'Not yet'}${raw(R.refreshedAt ? html` <span class="faint">· ${when(R.refreshedAt, doc)}, ${zone}</span>` : '')}</dd></div>
      <div><dt>Kept until</dt><dd>${R.expiresAt ? when(R.expiresAt, doc, { hour: undefined, minute: undefined }) : '—'}<span class="xs faint rx-dd-note">YouTube lets apps keep other channels' public data for ${KEEP_DAYS} days. After that Tubeline refreshes it or deletes it.</span></dd></div>
    </dl>
    <details class="rx-method" data-open="method" ${raw(open.method ? 'open' : '')}><summary data-k="method">How Tubeline ranks these channels ${raw(ICONS.down.replace('<svg', '<svg class="rx-sum-ic"'))}</summary>
      <p class="small">${doc.mode === 'demo' ? methodText(rp) : R.method || 'Not ranked yet.'}</p>
      ${raw(wordsLookedFor(rp))}
      <ul class="rx-sig small">
        <li>${raw(tag('obs'))} From public YouTube pages: subscriber counts (YouTube rounds these), upload titles, dates and view counts.</li>
        <li>${raw(tag('est'))} Worked out by Tubeline, not by YouTube: niche fit, momentum and upload cadence. Counts of words and video lengths are made from the listed uploads.</li>
        <li>${raw(tag('na'))} Watch time, retention, impressions and audience details. Only each channel's owner can see these.</li>
      </ul></details>
  </section>`;

  const state = R.status === 'failed' ? html`<p class="note warn" role="alert">${raw(ICONS.alert)}<span><strong>Refresh failed.</strong> ${R.error} ${ranked.length ? (view.earlier ? 'The channels below were found for your earlier answers, by the last refresh that worked. Their niche fit is counted for your answers now.' : 'The list below is from the last refresh that worked.') : ''}</span><button type="button" class="btn btn-ghost btn-sm" data-refresh data-k="retry-ref">Try again</button></p>`
    : expired ? html`<p class="note warn">${raw(ICONS.clock)}<span><strong>This list is older than ${KEEP_DAYS} days.</strong> Refresh it to keep using it; otherwise Tubeline deletes it.</span></p>`
    : R.niche && !mine ? html`<p class="note">${raw(ICONS.info)}<span>Making the list for ${nicheName(rp)}…</span></p>`
    : view.remaking ? html`<p class="note">${raw(ICONS.info)}<span>Your answers changed since this list was made, so it is being made again. The earlier channels are not shown meanwhile.</span></p>`
    : (view.recounted || doc.ui.researchCounted === researchKey(rp)) && doc.mode === 'demo' ? html`<p class="note">${raw(ICONS.info)}<span>Your answer to where you post and how long changed, so each channel's niche fit was counted again from the Shorts it lists. Nothing was fetched: the channels and their Shorts are the same.</span></p>` : '';

  const filt = html`<form class="rx-filters" aria-label="Filter ranked channels">
      <label class="rx-sel"><span>Video length</span><select data-f="len" data-k="f-len">${raw(LENGTH_FILTERS.map(([v, l]) => `<option value="${v}"${f.len === v ? ' selected' : ''}>${esc(v === 'mine' ? `${l} (${band.words}${band.tol ? ', ' + band.tol : ''})` : l)}</option>`).join(''))}</select></label>
      <label class="rx-sel"><span>Uploads</span><select data-f="cad" data-k="f-cad">${raw([[0, 'Any amount'], [1, 'At least 1 a week'], [2, 'At least 2 a week'], [3, 'At least 3 a week']].map(([v, l]) => `<option value="${v}"${f.cad === v ? ' selected' : ''}>${l}</option>`).join(''))}</select></label>
      <label class="rx-sel"><span>Niche fit</span><select data-f="fit" data-k="f-fit">${raw([[0, 'Any fit'], [35, 'Some fit or better'], [55, 'Good fit or better'], [75, 'Strong fit only']].map(([v, l]) => `<option value="${v}"${f.fit === v ? ' selected' : ''}>${l}</option>`).join(''))}</select></label>
    </form>
    <p class="small muted rx-setup-note">${f.fromSetup ? raw(html`Your answer to where you post and how long: “${formatLabel(p)}”. ${band.all ? 'Every Short counts as near your length, so no channel is hidden for its lengths.' : `Near your length means ${band.words} (${band.tol}), the same window Studio's final checks call fine.${band.past ? ` It runs past ${band.past} seconds, the longest length setup offers, because your answer is a target, not a limit.` : ''} Channels with no Short that long in their list are hidden.`} ${raw(band.all ? '' : '<button type="button" class="rx-linkbtn" data-allfmt data-k="allfmt">Show all lengths</button> · ')}<a href="#/setup/format?from=${encodeURIComponent('#/research')}">Change your answer</a>`)
      : raw(html`Your own filters, not your setup's. <button type="button" class="rx-linkbtn" data-setupf data-k="setupf">Back to my setup</button>`)}</p>`;

  let list;
  if (!ranked.length && loading) list = `<ol class="rows rx-list" aria-busy="true" aria-label="Loading channels">${Array.from({ length: 8 }, () => '<li class="rx-ch rx-skel-row"><span class="rx-sk" style="width:24px"></span><span class="rx-sk" style="width:60%"></span><span class="rx-sk"></span><span class="rx-sk"></span></li>').join('')}</ol>`;
  else if (!ranked.length) list = html`<div class="card empty"><h2>No channels ranked yet</h2><p>${R.status === 'failed' ? 'The last refresh failed before anything was ranked.' : 'Press Refresh to rank channels in your niche.'}</p><button type="button" class="btn btn-primary" data-refresh data-k="refresh-empty">Refresh</button></div>`;
  else list = html`<div class="rx-list-wrap${loading ? ' is-loading' : ''}" ${raw(loading ? 'aria-busy="true"' : '')}>
    <div class="rx-cols small faint" aria-hidden="true"><span>Rank</span><span>Channel</span><span>Niche fit</span><span>Momentum</span></div>
    ${raw(shown.length ? html`<ol class="rows rx-list" aria-label="Ranked channels">${shown.map(c => raw(html`<li><a class="rx-ch" href="${hashFor({ ...q, ch: c.id, idea: '' })}" data-open-ch="${c.id}" data-k="ch-${c.id}">
        <span class="rx-rank num" aria-label="Rank ${c.rank}">${c.rank}</span>
        <span class="rx-ch-main"><span class="row-t">${c.title}</span><span class="row-s"><b class="rx-score">Score ${scoreText(c.score)}</b> · ${num(c.subscribers)} subscribers · ${cadence(c.cadencePerWeek)} · ${lengthWord(c)}</span></span>
        ${raw(bar('Fit', fitWord(c.fit), c.fit))}${raw(bar('Momentum', momWord(c.momentum), c.momentum))}
        <span class="rx-go">${raw(chev())}</span></a></li>`))}</ol>`
      : html`<div class="card empty"><p>No ranked channel matches these filters.</p><button type="button" class="btn btn-ghost" data-setupf data-k="clear-empty">Back to my setup</button></div>`)}
  </div>`;

  /* R21: what is on screen comes first ("Showing 5 of 12 ranked channels"), so a count never reads as the rows shown when a
   * filter hides some; then why the ranking holds fewer than 20 */
  const notes = [];
  if (hidden) {
    const by = [f.len !== 'any' && (f.len === 'mine' ? `the “Near your length” filter${f.fromSetup ? ' from your setup' : ''}` : 'the video length filter'), f.cad && 'the uploads filter', f.fit && 'the niche fit filter'].filter(Boolean);
    notes.push(`Showing ${shown.length} of ${ranked.length} ranked channels: ${hidden} ${hidden === 1 ? 'is' : 'are'} hidden by ${by.length ? by.join(' and ') : 'your filters'}.`);
  }
  notes.push('Score = 0.6 × niche fit + 0.4 × momentum, from the whole numbers shown, to one decimal. A tie goes to the better fit. Open a channel to see how its fit is counted.');
  if (ranked.length > 1 && new Set(ranked.map(c => c.fit)).size === 1) notes.splice(hidden ? 1 : 0, 0, `Every ranked channel has the same niche fit (${ranked[0].fit}), so this order comes down to momentum alone.`);
  if (ranked.length && ranked.length < 20) notes.push(`Tubeline ranked ${ranked.length} channels, not 20: only ${ranked.length + thin.length} channels in this niche had public uploads in the window${thin.length ? `, and ${thin.length} of them had too few to compare fairly` : ''}. Tubeline does not pad the list.`);
  const thinHtml = thin.length ? html`<section class="sec rx-thin" aria-labelledby="rx-thin-h"><div class="sec-h"><div><h2 id="rx-thin-h">Not enough evidence to rank</h2><div class="sub">Fewer than 4 public uploads in the window, so momentum cannot be judged fairly.</div></div></div>
    <ul class="rows rx-list">${thin.map(c => raw(html`<li><a class="rx-ch rx-ch-thin" href="${hashFor({ ...q, ch: c.id, idea: '' })}" data-open-ch="${c.id}" data-k="ch-${c.id}"><span class="rx-rank" aria-hidden="true">–</span>
      <span class="rx-ch-main"><span class="row-t">${c.title}</span><span class="row-s">${num(c.subscribers)} subscribers · only ${c.uploads.length} public uploads in ${R.window ? 'the window' : WINDOW_DAYS + ' days'}</span></span>
      ${raw(bar('Fit', fitWord(c.fit), c.fit))}<span class="rx-meter"><span class="rx-m-l"><span class="faint">Momentum</span> <b>Not enough evidence</b></span></span><span class="rx-go">${raw(chev())}</span></a></li>`))}</ul></section>` : '';

  return html`${raw(browsing(doc, rp))}${raw(meta)}${raw(state)}<section class="sec" aria-label="Ranked channels">${raw(filt)}${raw(list)}${raw(notes.length ? html`<p class="small muted rx-limit">${raw(ICONS.info)}<span>${raw(notes.map((n, k) => hidden && k === 0 ? `<span style="display:block;margin-bottom:var(--sp-1)">${esc(n)} <button type="button" class="rx-linkbtn" data-clearf data-k="clearf">Show all</button></span>` : esc(n)).join(' '))}</span></p>` : '')}</section>${raw(thinHtml)}`;
}

/* ---------- channel panel ---------- */
/* the words Tubeline looks for in titles, from the owner's answers as typed */
function wordsLookedFor(p) {
  const aw = answerWords(p);
  if (!aw.niche) return '';
  const subs = p.sampleBrowse ? '' : `From your subtopics (a title needs every word of one): ${aw.subs.length ? aw.subs.map(x => `“${x.label}”${x.ws.length > 1 ? ` (${x.ws.join(', ')})` : ''}`).join(', ') : 'none given'}. `;
  return html`<p class="small rx-words">Words looked for in titles. ${subs}From ${nicheName(p)} (any one word): ${aw.nicheWords.map(quote).join(', ')}. Singular or plural both count.</p>`;
}
/* everything below is counted from the uploads the drawer lists (see channelInsights / channelLines) */
function answersInTitles(ins, p) {
  const items = [...ins.subHits.map(x => html`<li class="rx-topic${x.count ? ' rx-topic-own' : ''}"><span>Your subtopic “${x.label}”</span> <span class="xs">${x.count} of ${ins.n} titles</span></li>`),
    ...ins.nicheHits.map(x => html`<li class="rx-topic rx-topic-own"><span>“${x.w}” from ${p.sampleBrowse ? 'the sample niche' : 'your niche'}</span> <span class="xs">${x.count} of ${ins.n} titles</span></li>`)];
  return items.length ? html`<ul class="chips rx-topics">${items.map(raw)}</ul>` : html`<p class="small muted">None of these ${ins.n} titles has words from ${p.sampleBrowse ? 'the sample niche' : 'your niche or subtopics'}.</p>`;
}
function wordsHtml(ins) {
  if (!ins.words.length) return html`<p class="small muted">No word comes up in two or more of these ${ins.n} titles.</p>`;
  return html`<ul class="chips rx-topics">${ins.words.map(x => raw(html`<li class="rx-topic">“${x.w}” <span class="xs faint">${x.count} of ${ins.n}</span></li>`))}</ul>
    <p class="xs faint">Exact words that appear in two or more of the titles above, with how many. Pattern words every demo channel uses (like “up close”) are left out.</p>`;
}
function channelPanel(doc, c) {
  const R = doc.research, p = rprof(doc) || doc.profile, enough = c.signals?.enough !== false, ranked = listOf(doc).channels.filter(x => x.signals?.enough !== false).length;
  const ins = channelInsights(p, c), lines = channelLines(p, c, ins), fitLine = lines.find(l => l.key === 'fit'), gaps = lines.filter(l => l.key !== 'fit');
  const facts = [
    ['Subscribers', `${num(c.subscribers)} (rounded by YouTube)`, 'obs'],
    ['Public Shorts in the window', String(c.uploads.length), 'obs'],
    ['Lengths', lengthWord(c), 'cnt'],
    ['Upload cadence', cadence(c.cadencePerWeek), 'est'],
    ['Score', enough ? `${scoreText(c.score)} = 0.6 × fit ${c.fit} + 0.4 × momentum ${c.momentum}` : 'Not ranked', enough ? 'est' : 'na'],
    ['Niche fit', `${fitWord(c.fit)}, ${c.fit} out of 100`, 'est'],
    ['Momentum', enough ? `${momWord(c.momentum)}, ${c.momentum} out of 100: the median views of its last five uploads are about ${c.signals?.ratio ?? '?'}× the median of all its uploads listed` : 'Not enough evidence', enough ? 'est' : 'na']
  ];
  return html`<div class="rx-p-head"><div class="rx-p-title"><div class="eyebrow">${enough ? `Rank ${c.rank} of ${ranked}` : 'Not ranked: not enough evidence'}${enough && !passes(c, filters(doc, query())) ? ' · hidden by your filters' : ''}</div><h2 id="rx-p-h" tabindex="-1">${c.title}</h2>
      <div class="row-flex">${raw(c.demo ? demoBadge() : '')}${raw(c.demo || !c.url ? html`<span class="xs faint">No YouTube link: this channel is made up for the demo.</span>` : html`<a href="${c.url}" class="small" target="_blank" rel="noopener noreferrer">Open channel on YouTube<span class="sr-only"> (opens in a new tab)</span></a>`)}</div></div>
      <button type="button" class="btn btn-icon btn-quiet" data-close data-k="p-close" aria-label="Close channel details">${raw(CLOSE)}</button></div>
    <div class="rx-p-body">
      <section aria-labelledby="rx-p-g"><h3 id="rx-p-g">At a glance</h3><dl class="rx-lab">${facts.map(([k, v, t]) => raw(html`<div><dt>${k}</dt><dd>${v}</dd><dd class="rx-lab-t">${raw(tag(t))}</dd></div>`))}</dl>
        ${raw(fitLine ? html`<p class="small rx-fitline">How the fit is counted: ${fitLine.text}</p>` : '')}</section>
      <section aria-labelledby="rx-p-u"><h3 id="rx-p-u">Recent uploads <span class="faint small">(${c.uploads.length})</span></h3>
        <ol class="rx-ups">${c.uploads.map(u => raw(html`<li><div class="rx-up-t">${u.title}</div>
          <div class="xs faint">${when(u.publishedAt, doc, { hour: undefined, minute: undefined })} · ${num(u.views)} public views · ${shortChip(u.lengthSec)} ${raw(tag('obs'))}${raw(c.demo || !u.url ? '' : html` <a href="${u.url}" target="_blank" rel="noopener noreferrer">Watch on YouTube<span class="sr-only"> (opens in a new tab)</span></a>`)}</div></li>`))}</ol></section>
      <section aria-labelledby="rx-p-a"><h3 id="rx-p-a">${p.sampleBrowse ? 'Sample niche words in these titles' : 'Your answers in these titles'} ${raw(tag('cnt'))}</h3>${raw(answersInTitles(ins, p))}
        <p class="xs faint">A subtopic counts when a title has every one of its words; a niche word counts on its own. Singular or plural both count.</p></section>
      <section aria-labelledby="rx-p-t"><h3 id="rx-p-t">Words that come up again ${raw(tag('cnt'))}</h3>${raw(wordsHtml(ins))}</section>
      <section aria-labelledby="rx-p-o"><h3 id="rx-p-o">Gaps in these uploads ${raw(tag('cnt'))}</h3>
        ${raw(gaps.length ? html`<ul class="rx-opp">${gaps.map(o => raw(html`<li>${o.text}</li>`))}</ul>` : html`<p class="small muted">${ins.subHits.length ? `Each of your subtopics is in at least one of these ${ins.n} titles.` : p.sampleBrowse ? 'Your subtopics belong to your own niche, so they are not compared here.' : 'You gave no subtopics, so there is nothing to compare.'}</p>`)}
        <p class="xs faint">Tubeline suggestion: a gap is room for your own video. Never copy a creator's titles, scripts, thumbnails or voice.</p></section>
      <section aria-labelledby="rx-p-n"><h3 id="rx-p-n">Not available ${raw(tag('na'))}</h3><p class="small muted">Watch time, retention, impressions and audience age or location. Only the channel owner can see these, so Tubeline never shows or guesses them.</p></section>
    </div>
    <div class="rx-p-foot"><button type="button" class="btn btn-ghost" data-close data-k="p-close2">Close</button></div>`;
}

/* ---------- evidence ---------- */
/* stored evidence (ideas from other sources, and the example draft): a research chip links to the channel it quotes */
function evItem(e, doc, q, key) {
  const k = e.kind === 'research' ? 'Research' : 'Your answers';
  const ch = e.channelId && listOf(doc).channels.find(c => c.id === e.channelId);
  const same = ch && (e.channelTitle ? ch.title === e.channelTitle : String(e.label).startsWith(ch.title + ':'));
  if (e.channelId && !same) return html`<li class="rx-ev-${e.kind}"><span class="rx-ev-k">${k}</span>${e.label}<span class="rx-ev-note">Channel from an earlier ranking, no longer listed.</span></li>`;
  if (!ch) return html`<li class="rx-ev-${e.kind === 'research' ? 'research' : 'gen'}"><span class="rx-ev-k">${e.kind === 'research' ? k : 'Example'}</span>${e.label}</li>`;
  return html`<li class="rx-ev-${e.kind}"><span class="rx-ev-k">${k}</span><a class="rx-ev-a" href="${hashFor({ ...q, ch: ch.id, idea: '' })}" data-open-ch="${ch.id}" data-k="${key}-${ch.id}">${e.label}</a></li>`;
}
/* a demo idea's lines, worked out now from the answers and the channels on screen (see ideaLines) */
const LINE_K = { answer: ['preference', 'Your answer'], fact: ['research', 'Fact'], sample: ['gen', 'Sample'] };
function lineItem(l, doc, q, key) {
  const [cls, k] = LINE_K[l.kind] || LINE_K.fact;
  if (l.key === 'channel' && l.ref) {
    const ch = listOf(doc).channels.find(c => c.id === l.ref.channelId);
    if (ch) return html`<li class="rx-ev-${cls}"><span class="rx-ev-k">${k}</span><a class="rx-ev-a" href="${hashFor({ ...q, ch: ch.id, idea: '' })}" data-open-ch="${ch.id}" data-k="${key}-${ch.id}">${l.text}</a>${raw(l.ref.hidden ? html`<span class="rx-ev-note">This channel is hidden by your filter in the Channels list. <button type="button" class="rx-linkbtn" data-clearf-go data-k="${key}-clear">Show all channels</button></span>` : '')}</li>`;
  }
  return html`<li class="rx-ev-${cls}${l.warn ? ' rx-ev-warn' : ''}"><span class="rx-ev-k">${k}</span><span>${l.text}</span></li>`;
}
function linesFor(i, doc, q) {
  const f = filters(doc, { ...q, ch: '', idea: '' });
  const view = listOf(doc);   // the channels as the Channels tab shows them: never a list counted for other answers
  return ideaLines({ profile: doc.profile, idea: i, channels: view.channels, researchNiche: view.mine && view.channels.length ? doc.research.niche : '', visible: (c) => passes(c, f), date: (iso) => when(iso, doc, { hour: undefined, minute: undefined }) });
}

/* ---------- ideas tab ---------- */
/* a sample's own text (kept whole, and up to date if a sample is corrected); other ideas as stored */
const shown = (i, mf) => ({ payoff: mf.sample?.sample?.payoff || i.payoff, hook: mf.sample?.sample?.hook || i.hook });
/* Where a sent idea really is: read from its video in Studio, so Research never disagrees with Studio and Overview */
function studioState(i, doc) {
  const v = i.videoId && doc?.videos.find(x => x.id === i.videoId);
  if (!v || !v.variants?.length) return { words: 'Queued for Studio', kind: 'info', line: 'Its scripts are written once RICHARD\'s AI is switched on.' };
  const done = (t) => STAGES.every(s => t.stages?.[s]?.status === 'done' && (t.stages[s].version || 0) >= t.version);
  const ap = v.approvedVariantId && v.variants.find(t => t.id === v.approvedVariantId);
  /* R31: the line under "Sent to production" says when he marked a take's length as fine in Studio (with his reason when it is
   * one take), as the Length row and Studio do; it used to say only "is approved" or "ready to watch" */
  const fineOf = (t) => { const f = lengthFindingOf(t); return f?.resolved && f.severity !== 'info' ? f : null; };
  const markedWords = (ts) => { const m = ts.filter(fineOf); if (!m.length) return '';
    const why = m.length === 1 ? fineReason(fineOf(m[0])) : '';
    return ` You marked the length of Take${m.length > 1 ? 's' : ''} ${andList(m.map(t => t.label))} as fine in Studio${why ? ` (your reason: “${why}”)` : ''}.`; };
  /* R35: where it stands on Publishing, in Publishing's own words (shell.js placeLines). It said "Nothing is uploaded yet ...
   * sending it is part of Publishing (coming next)": Publishing is built, and the take may well be uploaded by now (by him, or by
   * automation). */
  if (ap) { const at = (() => { try { return placeLines(doc, v).map(x => x.words.replace(/\.?$/, '.')).join(' '); } catch { return ''; } })();
    return { words: `Approved in Studio: Take ${ap.label}`, kind: 'ok', line: `Take ${ap.label}, version ${ap.version}, is approved.${markedWords([ap])} The Publishing page lists it.${at ? ` ${at}` : ''}` }; }
  const ready = v.variants.filter(done).map(t => t.label);
  if (ready.length) return { words: 'Ready to review in Studio', kind: 'warn', line: `Take${ready.length > 1 ? 's' : ''} ${andList(ready)} ${ready.length > 1 ? 'are' : 'is'} ready to watch in Studio.${markedWords(v.variants.filter(done))}` };
  if (v.variants.some(t => STAGES.some(s => t.stages?.[s]?.status === 'failed'))) return { words: 'A step failed in Studio', kind: 'bad', line: 'A step stopped in Studio. Retry it there.' };
  return { words: 'Being made in Studio', kind: 'info', line: 'Its takes are made in Studio while this page is open. Nothing runs while it is closed.' };
}
/* A batch's stored line is history: the answers when it was made. When the answer to where you post and how long has changed
 * since, a second line says so, so the header never disagrees with the cards (which follow the answer now). */
function basedOnWords(b, doc) {
  const then = batchAnswer(b.basedOn), now = formatLabel(doc.profile);
  let text = String(b.basedOn || '');
  if (then && !text.includes('how long was')) text = text.replace(` · for ${then}`, ` · your answer to where you post and how long was “${then}”`);   // a batch made before round 17
  return { text, now: then && then !== now ? `Your answer is now “${now}”. The lengths on the cards below follow it.` : '' };
}
function ideaStatus(i, doc) { return i.status === 'producing' ? (({ words, kind }) => chip(words, kind))(studioState(i, doc)) : i.status === 'draft' ? chip('In your drafts', 'ok') : ''; }
/* R25: an idea card's content never sets the card's width. The card is a one-column grid with no column given, so the column
 * took the widest thing in it: at 1280px the length chip “YouTube Shorts and TikTok · 45 s target” beside the Star button needed
 * about 337px in a 314px card, and the chips, the Star, the title and the evidence lines ran past the right edge into the next
 * card. Now the column is at most the card's width, the chips have the top row to themselves, the Star sits beside the title
 * (which wraps), and a chip wider than the card (a 320px phone) wraps its words instead of running out. */
const CARD_FIT = 'grid-template-columns:minmax(0,1fr)';
const WRAP_CHIP = 'white-space:normal;height:auto;min-height:24px;padding-block:3px;line-height:1.3;max-width:100%';
const wrapChips = (s) => String(s).replace(/<span class="chip /g, `<span style="${WRAP_CHIP}" class="chip `);
const warnLine = (text) => text ? html`<p class="note warn rx-stale">${raw(ICONS.info)}<span>${text}</span></p>` : '';
function ideaCard(i, q, doc) {
  const mf = madeFor(i, doc);
  const lines = mf.computed ? linesFor(i, doc, q).filter(l => l.key !== 'format' && (l.key !== 'bound' || l.warn)) : [];
  const t = shown(i, mf), ls = lengthStory(i, doc);
  return html`<article class="card rx-idea" style="${CARD_FIT}" aria-labelledby="ih-${i.id}">
    <div class="rx-idea-top"><div class="row-flex" style="gap:var(--sp-2);min-width:0">${raw(wrapChips(lengthChips(i, doc, ls) + ideaStatus(i, doc)))}</div></div>
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:var(--sp-2);min-width:0">
      <h3 id="ih-${i.id}" style="flex:1 1 auto;min-width:0;overflow-wrap:break-word"><a class="rx-idea-open" href="${hashFor({ ...q, idea: i.id, ch: '' })}" data-open-idea="${i.id}" data-k="idea-${i.id}">${i.title}</a></h3>
      <button type="button" class="rx-star" style="flex:none" data-star="${i.id}" data-k="star-${i.id}" aria-pressed="${i.favorite}" aria-label="Star: ${i.title}">${raw(STAR(i.favorite))}<span class="xs">${i.favorite ? 'Starred' : 'Star'}</span></button></div>
    <dl class="rx-idl small">
      <div><dt>Viewer gets</dt><dd>${t.payoff}</dd></div>
      <div><dt>Hook</dt><dd>“${t.hook}”</dd></div>
      ${raw(mf.computed || !whyOf(i, doc) ? '' : html`<div><dt>${seedNote(i, doc) ? 'About this idea' : 'Note when made'}</dt><dd>${whyOf(i, doc)}</dd></div>`)}
    </dl>
    ${raw(staleNote(mf, doc))}
    ${raw(warnLine(ls.note))}
    ${raw(warnLine(saidLengthNote(i, doc, t)))}
    ${raw(mf.computed ? html`<ul class="rx-ev rx-ev-list" aria-label="What this idea is based on">${lines.map(l => raw(lineItem(l, doc, q, 'ev-' + i.id)))}</ul>`
      : i.evidence.length ? html`<ul class="rx-ev" aria-label="Evidence">${i.evidence.map(e => raw(evItem(e, doc, q, 'ev-' + i.id)))}</ul>` : '')}
    ${raw(i.status === 'producing' && i.videoId ? html`<p class="rx-idea-foot"><a class="btn btn-ghost btn-sm" href="#/studio/${i.videoId}" data-k="studio-${i.id}">Open in Studio</a></p>` : '')}
  </article>`;
}
function ideasHtml(doc, q) {
  const ideas = doc.ideas, batches = doc.ideaBatches, rp = rprof(doc);
  if (!doc.profile.niche && !ideas.length) return needNiche('Ideas');
  const ready = batches.filter(b => b.status === 'ready'), last = batches[batches.length - 1];
  const favs = ideas.filter(i => i.favorite && i.status !== 'dismissed');
  const newest = (a, b) => b.createdAt.localeCompare(a.createdAt);
  const drafts = ideas.filter(i => i.status === 'draft').sort(newest);
  const sent = ideas.filter(i => i.status === 'producing').sort(newest);
  const view = ['fav', 'drafts', 'sent'].includes(q.view) ? q.view : 'batch';
  const batchN = (b) => ready.indexOf(b) + 1;
  const sel = view === 'batch' ? (ready.find(b => b.id === q.batch) || (q.idea && ready.find(b => b.ideaIds.includes(q.idea))) || ready[ready.length - 1]) : null;
  const failedNow = view === 'batch' && !gen.busy && last?.status === 'failed' && (!q.batch || q.batch === last.id);

  let head;
  if (!rp && doc.mode === 'demo') head = otherNiche(doc, 'ideas');
  else if (doc.mode !== 'demo') head = html`<section class="card rx-gen" aria-labelledby="rx-gen-h"><div><h2 id="rx-gen-h" tabindex="-1" data-k="ideas-h">Ideas</h2><p class="small muted">Each press asks for five new ideas.</p></div>
    <button type="button" class="btn btn-primary btn-lg rx-dice" data-gen data-k="gen" ${raw(gen.busy ? 'aria-disabled="true"' : '')}>${raw(ICONS.dice)}Get 5 new ideas</button></section>`;
  else {
    const st = stockFor(doc, rp), out = !gen.busy && st.fresh < 5;
    const fitNote = st.total < st.all ? ` (${st.total} of its ${st.all} are short ideas${(doc.profile.boundaries || []).length ? ' without words from your boundaries' : ''})` : '';
    const again = restarted === rp.niche && !out ? html`<strong>Started over.</strong> The sample ideas for “${rp.niche}” you had seen can show again. Your batches, favourites and drafts are kept. ` : '';
    const intro = html`Sample ideas for ${nicheName(rp)}, written by hand for the demo, five at a time. They are examples, not made for your channel. Real ideas from RICHARD's AI come later, once you approve the cost. Nothing is paid for.`;
    head = html`${raw(browsing(doc, rp))}<section class="card rx-gen${out ? ' rx-gen-out' : ''}" aria-labelledby="rx-gen-h">
    <div><h2 id="rx-gen-h" tabindex="-1" data-k="ideas-h">${out ? (st.fresh ? 'Not enough sample ideas left for a batch' : `You've seen all ${st.total} sample ideas for ${rp.niche}`) : 'Sample ideas'}</h2>
      <p class="small muted">${raw(again)}${out ? (st.fresh ? `You've seen ${st.total - st.fresh} of the ${st.total} sample ideas for ${rp.niche}${fitNote}. The ${st.fresh} left are not enough for a batch of five.` : `You've seen all ${st.total} sample ideas for ${rp.niche}${fitNote}.`) + " Real ideas for any niche arrive when RICHARD's AI is switched on." : intro}</p>
      ${raw(out ? '<p class="xs faint">Starting over only forgets which samples you have seen. Your batches, favourites and drafts stay.</p>' : '')}</div>
    ${raw(out ? html`<button type="button" class="btn btn-primary btn-lg" data-restart data-k="restart">Start the samples over</button>`
      : html`<button type="button" class="btn btn-primary btn-lg rx-dice" data-gen data-k="gen" ${raw(gen.busy ? 'aria-disabled="true"' : '')}>${raw(ICONS.dice)}Show 5 sample ideas</button>`)}
  </section>`;
  }

  const tabs = html`<div class="rx-views" role="group" aria-label="Show ideas">
    ${raw([['batch', 'Batches', ready.length], ['fav', 'Favourites', favs.length], ['drafts', 'Drafts', drafts.length], ['sent', 'Sent to production', sent.length]].map(([v, l, n]) =>
      `<a class="rx-seg" href="${esc(hashFor({ ...q, view: v === 'batch' ? '' : v, idea: '', ch: '' }))}" data-k="v-${v}" ${view === v ? 'aria-current="true"' : ''}>${l} <span class="num faint">${n}</span></a>`).join(''))}
    ${raw(view === 'batch' && ready.length ? html`<label class="rx-sel rx-batch-pick"><span>Batch</span><select data-k="batch-pick" data-batch-pick>${ready.slice().reverse().map(b => raw(`<option value="${esc(b.id)}"${sel && b.id === sel.id ? ' selected' : ''}>Batch ${batchN(b)} · ${esc(when(b.createdAt, doc))}</option>`))}</select></label>` : '')}
  </div>`;

  let body;
  const grid = (list) => html`<div class="rx-ideas">${list.map(i => raw(ideaCard(i, q, doc)))}</div>`;
  if (gen.busy) body = html`<div class="rx-ideas" aria-busy="true" aria-label="Making five new ideas">${Array.from({ length: 5 }, () => raw('<div class="card rx-idea rx-skel"><span class="rx-sk" style="width:40%"></span><span class="rx-sk rx-sk-h"></span><span class="rx-sk"></span><span class="rx-sk" style="width:85%"></span><span class="rx-sk" style="width:70%"></span><span class="rx-sk" style="width:55%"></span></div>'))}</div>`;
  else if (view === 'fav') body = favs.length ? grid(favs) : html`<div class="card empty"><h2>No favourites yet</h2><p>Press the star on any idea to keep it here.</p></div>`;
  else if (view === 'drafts') {
    const movedN = sent.filter(i => wasDraft(i, doc)).length;
    const moved = movedN ? raw(html` ${movedN === 1 ? '1 draft you sent to production is' : `${movedN} drafts you sent to production are`} now under <a href="${hashFor({ ...q, view: 'sent', idea: '', ch: '' })}" data-k="to-sent">Sent to production</a>.`) : '';
    body = drafts.length ? html`<p class="small muted">Drafts stay here until you send them to production. Open one to carry on.${moved}</p>${raw(grid(drafts))}`
      : html`<div class="card empty"><h2>No drafts yet</h2><p>Open an idea and press Save as draft. It will be waiting here, even after a reload.${moved}</p></div>`;
  }
  else if (view === 'sent') body = sent.length ? html`<p class="small muted">Ideas you sent to production, newest first. Studio picks them up; open one there to follow it.</p>${raw(grid(sent))}`
    : html`<div class="card empty"><h2>Nothing sent to production yet</h2><p>Open an idea and press Proceed to production. It moves here and into Studio.</p></div>`;
  else if (!sel) {
    /* no batch yet, but the Ideas count is not zero: say where those ideas are (the example draft comes with the demo) */
    const where = (list, view, label) => {
      if (!list.length) return '';
      const link = `<a href="${esc(hashFor({ ...q, view, idea: '', ch: '' }))}" data-k="to-${view}">${label}</a>`;
      const ex = list.length === 1 && list[0].videoId && doc.videos.some(v => v.id === list[0].videoId && v.seed);
      return list.length === 1 ? ` ${ex ? 'The example draft' : 'Your idea'} “${esc(list[0].title)}” is under ${link}.` : ` ${list.length} of your ideas are under ${link}.`;
    };
    const elsewhere = where(drafts, 'drafts', 'Drafts') + where(sent, 'sent', 'Sent to production');
    body = failedNow || !rp ? '' : html`<div class="card empty"><span class="em-ic">${raw(ICONS.dice)}</span><h2>${elsewhere ? 'No batches yet' : 'No ideas yet'}</h2><p>Press <strong>Show 5 sample ideas</strong>. You get five at a time, and every batch is kept.${raw(elsewhere)}</p></div>`;
  }
  else {
    const list = sel.ideaIds.map(id => ideas.find(i => i.id === id)).filter(Boolean);
    const bl = basedOnWords(sel, doc);
    body = html`<div class="rx-bhead small"><strong>Batch ${batchN(sel)}</strong> <span class="faint">made ${when(sel.createdAt, doc)} (${rel(sel.createdAt)})</span>${raw(sel.demo ? ' ' + demoBadge() : '')}<span class="faint rx-based">${bl.text}</span>${raw(bl.now ? html`<span class="rx-based">${bl.now}</span>` : '')}</div>${raw(grid(list))}`;
  }
  const fail = failedNow && rp ? html`<div class="note warn rx-fail" role="alert">${raw(ICONS.alert)}<span><strong>That batch didn't load.</strong> Try again.${raw(sel ? ' Your last good batch is below.' : '')}</span><button type="button" class="btn btn-primary btn-sm" data-gen data-k="retry-gen">Try again</button></div>` : '';
  return html`${raw(head)}${raw(tabs)}${raw(fail)}<div data-slot="ideas" style="${gen.busy && gen.minH ? `min-height:${gen.minH}px` : ''}">${raw(body)}</div>`;
}

/* ---------- idea panel ---------- */
/* R45: an experiment from Live that this idea's video carries, in the Live engine's own words (experimentsFor), with links */
function xpNote(doc, v) {
  if (!v) return '';
  let l = []; try { l = LE.experimentsFor(doc, v.id); } catch { return ''; }
  if (!l.length) return '';
  /* R48: where each one stands is the Live engine's own status (experimentView chip: Planned, Running, Waiting for its age, Done,
   * Can't run), as Live, Studio's page and Overview say it: one that can't run read only "Not made: ..." here, with no status. The
   * sentence after it is the engine's own (made.words; the result once done), so "Can't run" is not said twice. */
  const stand = (view) => view.status === 'done' ? view.words : view.made?.words || '';
  return html`<div class="note rx-xp" data-k="p-xp">${raw(ICONS.info)}<div>${raw(l.map(({ x, view }) => html`<p class="small" data-xp-status="${view.status}"><strong>Experiment from Live (${view.chip[0]}):</strong> ${view.title}. The change: ${x.change.to || x.change.field}. ${stand(view)}</p>`).join(''))}
    <p class="xs"><a href="#/studio/${encodeURIComponent(v.id)}" data-k="p-xp-studio">Open it in Studio</a> · <a href="#/live?xp=${encodeURIComponent(l[0].x.id)}" data-k="p-xp-live">See it on Live</a></p></div></div>`;
}
function ideaPanel(doc, i) {
  const mf = madeFor(i, doc), q = query();
  const b = doc.ideaBatches.find(x => x.id === i.batchId), ready = doc.ideaBatches.filter(x => x.status === 'ready');
  const v = i.videoId && doc.videos.find(x => x.id === i.videoId);
  /* the answer to where you post and how long is quoted once, in the Length row (it used to be an evidence line too) */
  const lines = mf.computed ? linesFor(i, doc, q).filter(l => l.key !== 'format') : [], t = shown(i, mf), ls = lengthStory(i, doc);
  const ev = mf.computed ? lines.map(l => lineItem(l, doc, q, 'ev')) : i.evidence.map(e => evItem(e, doc, q, 'ev'));
  const foot = i.status === 'producing'
    ? html`<span class="small muted">Sent to production${v?.productionRequestedAt ? ' ' + rel(v.productionRequestedAt) : ''}. ${studioState(i, doc).line}</span><a class="btn btn-primary" href="#/studio/${i.videoId}" data-k="p-studio">Open in Studio</a>`
    : i.status === 'draft'
      ? html`<span class="small" id="rx-p-saved" tabindex="-1" data-k="p-saved" style="flex-basis:100%">Saved in your drafts. It stays here after a reload.${raw(q.view === 'drafts' ? '' : html` <button type="button" class="rx-linkbtn" data-to-drafts="${i.id}" data-k="p-to-drafts">Show your drafts</button>`)}</span>${raw(v ? html`<a class="btn btn-ghost" href="#/studio/${v.id}" data-k="p-studio">See the draft in Studio</a>` : '')}<button type="button" class="btn btn-primary" data-proceed="${i.id}" data-k="p-proceed">Proceed to production</button>`
      : html`<button type="button" class="btn btn-ghost" data-draft="${i.id}" data-k="p-draft">Save as draft</button><button type="button" class="btn btn-primary" data-proceed="${i.id}" data-k="p-proceed">Proceed to production</button>`;
  return html`<div class="rx-p-head"><div class="rx-p-title"><div class="eyebrow">${b ? `Idea from batch ${ready.indexOf(b) + 1} · ${when(b.createdAt, doc)}` : 'Saved idea'}</div><h2 id="rx-p-h" tabindex="-1">${i.title}</h2>
      <div class="row-flex" style="gap:var(--sp-2);min-width:0">${raw(wrapChips(lengthChips(i, doc, ls) + ideaStatus(i, doc)))}${raw(i.demo ? demoBadge() : '')}
      <button type="button" class="rx-star" data-star="${i.id}" data-k="p-star" aria-pressed="${i.favorite}" aria-label="Star: ${i.title}">${raw(STAR(i.favorite))}<span class="xs">${i.favorite ? 'Starred' : 'Star'}</span></button></div></div>
      <button type="button" class="btn btn-icon btn-quiet" data-close data-k="p-close" aria-label="Close idea">${raw(CLOSE)}</button></div>
    <div class="rx-p-body">
      ${raw(xpNote(doc, v))}
      <dl class="rx-idl">
        <div><dt>Viewer gets</dt><dd>${t.payoff || '—'}</dd></div>
        <div><dt>Hook</dt><dd>${t.hook ? `“${t.hook}”` : '—'}</dd></div>
        <div><dt>Length</dt><dd>${ls.row}</dd></div>
        ${raw(mf.computed || !whyOf(i, doc) ? '' : html`<div><dt>${seedNote(i, doc) ? 'About this idea' : 'Note when made'}</dt><dd>${whyOf(i, doc)}</dd></div>`)}
      </dl>
      ${raw(staleNote(mf, doc))}
      ${raw(warnLine(saidLengthNote(i, doc, t)))}
      ${raw(ev.length ? html`<section aria-labelledby="rx-p-e"><h3 id="rx-p-e">${mf.computed ? 'About this sample' : 'Evidence'}</h3><ul class="rx-ev rx-ev-list">${ev.map(x => raw(x))}</ul>
        ${raw(mf.computed ? '<p class="xs faint">Your answers are quoted as Settings shows them now, and channel facts come from the Channels tab, so these lines stay true if either changes.</p>' : '')}</section>` : '')}
      <p class="xs faint">${mf.computed ? SAMPLE_LINE + ' Nothing was paid for.' : `Made by ${i.source === 'richard_ai' ? 'RICHARD' : i.source === 'owner' ? 'you' : mf.seeded ? 'the demo, as an example' : 'the demo idea generator, which this demo no longer uses (rules, not AI; nothing paid)'}.`} Ideas never copy a creator's titles, scripts, thumbnails or voice.</p>
    </div>
    <div class="rx-p-foot">${raw(foot)}</div>`;
}

/* ---------- paint ---------- */
/* when the control that had focus disappears after a repaint, focus lands here instead of on the page */
const FALLBACK = { allfmt: 'f-len', setupf: 'f-len', clearf: 'f-len', 'clear-empty': 'f-len', 'refresh-empty': 'refresh', 'retry-ref': 'refresh', 'retry-gen': 'gen', gen: 'restart', restart: 'gen' };
function paint() {
  if (!cur || !cur.el.isConnected) return;
  const { el, ctx } = cur, doc = ctx.store.get(), q = query(), tab = tabOf(q);
  if (isRx(location.hash)) {
    place = hashFor({ ...q, ch: '', idea: '' });
    if (doc.ui.researchPlace !== place) queueMicrotask(() => { if (place && cur?.ctx.store.get().ui.researchPlace !== place) cur.ctx.store.ACTIONS.setUi({ researchPlace: place }); });
  }
  const root = el.querySelector('.rx-root'), dlg = el.querySelector('dialog.rx-panel');
  const focusKey = root.contains(document.activeElement) ? document.activeElement.closest('[data-k]')?.dataset.k : '';
  const ideaCount = doc.ideas.filter(i => i.status !== 'dismissed').length;
  const page = html`<div class="page rx">
    <div class="page-head"><div><div class="eyebrow">Research</div><h1>Find what works in your niche</h1><p class="muted">${doc.mode === 'demo' ? 'Made-up channels ranked with the evidence on show, and hand-written sample ideas, five at a time.' : 'Channels like yours ranked with the evidence on show, and ideas five at a time.'}</p></div>${raw(doc.mode === 'demo' ? demoBadge() : '')}</div>
    ${raw(doc.mode === 'live' ? html`<p class="note warn">${raw(ICONS.plug)}<span><strong>Research is not connected yet.</strong> It needs your YouTube channel connected and the server step switched on. <a href="#/settings/connections">Connections</a></span></p>` : '')}
    <nav class="rx-tabs" aria-label="Research sections">
      <a href="${hashFor({ tab: '', len: q.len, cad: q.cad, fit: q.fit })}" data-k="t-ch" ${raw(tab === 'channels' ? 'aria-current="page"' : '')}>Channels <span class="num faint">${channelCount(doc)}</span></a>
      <a href="${hashFor({ tab: 'ideas', view: q.view, batch: q.batch })}" data-k="t-id" ${raw(tab === 'ideas' ? 'aria-current="page"' : '')}>Ideas <span class="num faint">${ideaCount}</span></a>
    </nav>
    <div class="rx-body">${raw(tab === 'ideas' ? ideasHtml(doc, q) : channelsHtml(doc, q))}</div>
    ${raw(doc.mode === 'demo' ? html`<details class="rx-demo card card-2" data-open="demo" ${raw(open.demo ? 'open' : '')}><summary data-k="demo">Demo controls ${raw(ICONS.down.replace('<svg', '<svg class="rx-sum-ic"'))}</summary>
      <div class="stack"><label class="rx-check" for="rx-simfail"><input type="checkbox" id="rx-simfail" data-simfail data-k="simfail" ${raw(doc.ui.researchSimFail ? 'checked' : '')}> Simulate failures (about 1 in 8 tries)</label>
      <div class="row-flex" style="gap:var(--sp-2) var(--sp-3);flex-wrap:wrap"><button type="button" class="btn btn-ghost btn-sm" data-failnext data-k="failnext" ${raw(failNextArmed() ? 'aria-disabled="true"' : '')}>Make the next try fail</button>${raw(failNextArmed() ? '<span class="small">Set: the next refresh or batch will fail once.</span>' : '')}</div>
      <p class="xs faint">Only for trying the demo: lets you see what a failed refresh or batch looks like. Off by default.</p></div></details>` : '')}
  </div>`;
  if (lastPageHtml !== page) { root.innerHTML = page; lastPageHtml = page; if (focusKey) (root.querySelector(`[data-k="${CSS.escape(focusKey)}"]`) || root.querySelector(`[data-k="${FALLBACK[focusKey] || 'none'}"]`))?.focus({ preventScroll: true }); }

  // panel
  const c = q.ch && listOf(doc).channels.find(x => x.id === q.ch), i = !c && q.idea && doc.ideas.find(x => x.id === q.idea);
  const ph = c ? channelPanel(doc, c) : i ? ideaPanel(doc, i) : '';
  if (!ph) { if (dlg.open) dlg.close(); lastPanelHtml = ''; return; }
  if (ph !== lastPanelHtml || !dlg.firstChild) {
    const fk = dlg.contains(document.activeElement) ? document.activeElement.closest('[data-k]')?.dataset.k : '';
    dlg.innerHTML = ph; lastPanelHtml = ph; dlg.setAttribute('aria-labelledby', 'rx-p-h');
    if (fk) dlg.querySelector(`[data-k="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true });
  }
  if (!dlg.open) { dlg.showModal(); dlg.querySelector('#rx-p-h')?.focus({ preventScroll: true }); dlg.querySelector('.rx-p-body')?.scrollTo(0, 0); }
}

/* ---------- events (bound once per render on the container) ---------- */
function wire(el, ctx) {
  const { store } = ctx, A = store.ACTIONS;
  el.addEventListener('click', (e) => {
    const t = e.target.closest('a,button'); if (!t || !el.contains(t)) return;
    if (t.matches('[aria-disabled=true]')) { e.preventDefault(); return; }
    if (t.dataset.openCh) { e.preventDefault(); openPanel('ch', t.dataset.openCh, t.dataset.k); return; }
    if (t.dataset.openIdea) { e.preventDefault(); openPanel('idea', t.dataset.openIdea, t.dataset.k); return; }
    if (t.matches('[data-close]')) { closePanel(); return; }
    if (t.dataset.star) { const i = store.get().ideas.find(x => x.id === t.dataset.star); if (i) { A.updateIdea(i.id, { favorite: !i.favorite }); announce(i.favorite ? 'Starred. It is in Favourites.' : 'Star removed.'); } return; }
    if (t.matches('[data-gen]')) { generate(); return; }
    if (t.matches('[data-restart]')) { restartSamples(); return; }
    if (t.dataset.browse != null) { browse(t.dataset.browse); return; }
    if (t.matches('[data-refresh]')) { refresh(); return; }
    if (t.dataset.proceed) { proceed(t.dataset.proceed); return; }
    if (t.dataset.draft) { saveDraft(t.dataset.draft); return; }
    if (t.dataset.toDrafts) { toDrafts(t.dataset.toDrafts); return; }
    if (t.matches('[data-allfmt]')) { nav({ len: 'any' }, { replace: true }); return; }
    if (t.matches('[data-setupf]')) { nav({ len: '', cad: '', fit: '' }, { replace: true }); return; }
    if (t.matches('[data-clearf]')) { nav({ len: 'any', cad: '', fit: '' }, { replace: true }); return; }
    if (t.matches('[data-clearf-go]')) { pushed = []; panelStack = []; nav({ tab: '', view: '', batch: '', idea: '', ch: '', len: 'any', cad: '', fit: '' }); return; }
    if (t.matches('[data-failnext]')) { failNextTry(); paint(); announce('The next refresh or batch will fail once.'); return; }   // said beside the button (R28: no floating message over the header)
    if (t.classList.contains('rx-seg') || t.closest('.rx-tabs')) { e.preventDefault(); nav(hashPatch(t.getAttribute('href'))); }
  });
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.f) { const v = t.value, patch = { [t.dataset.f]: v === '0' ? '' : v }; nav(patch, { replace: true }); announce('Filter applied.'); return; }
    if (t.matches('[data-batch-pick]')) { nav({ batch: t.value, view: '' }); return; }
    if (t.matches('[data-browse-pick]')) { browse(t.value); return; }
    if (t.matches('[data-simfail]')) { A.setUi({ researchSimFail: t.checked }); return; }
  });
  el.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset?.open) open[d.dataset.open] = d.open; }, true);
}
/* pick (or stop browsing) a sample niche: both tabs follow it */
function browse(n) {
  const { store } = cur.ctx, d = store.get(), v = sampleNicheFor(n);
  if ((d.ui.researchBrowse || '') === v) return;
  store.ACTIONS.setUi({ researchBrowse: v });
  announce(v ? `Browsing samples for ${v}. This is not your niche.` : 'Stopped browsing samples.');
  setTimeout(() => cur?.el.querySelector(v ? '[data-k="browse-pick"]' : '[data-k="browse-' + CSS.escape(SAMPLE_NICHES[0]) + '"]')?.focus({ preventScroll: true }), 0);
}
/* a tab or view link: everything in its href, with the other keys cleared */
function hashPatch(href) { const q = Object.fromEntries(new URLSearchParams(href.split('?')[1] || '')); const out = {}; for (const k of ORDER) out[k] = q[k] || ''; return out; }

export default {
  title: 'Research',
  render(el, ctx) {
    // everything lives in our own wrapper: <main> survives route changes, so listeners must not go on it
    comingBack(ctx.store.get());
    const wrap = document.createElement('div'); wrap.className = 'rx-wrap';
    cur = { el: wrap, ctx }; lastPageHtml = ''; lastPanelHtml = '';
    const root = document.createElement('div'); root.className = 'rx-root';
    const live = document.createElement('p'); live.className = 'sr-only'; live.id = 'rx-live'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
    const dlg = document.createElement('dialog'); dlg.className = 'rx-panel';
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closePanel(); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closePanel(); });   // click on the dimmed backdrop
    wrap.append(root, live, dlg); el.append(wrap); wire(wrap, ctx);
    paint();
    productionReady.then(() => paint());   // the example project's scripts: what its takes run shows once they are loaded
    ensureResearch(ctx.store.get());
    restoreFocus(root, dlg);
  },
  update(el, ctx, why) {
    cur = { el: el.querySelector('.rx-wrap') || cur?.el, ctx };
    if (why === 'profile' || why === 'load' || why === 'ui') ensureResearch(ctx.store.get());
    paint();
  },
  destroy() { leaving(); if (!isRx(location.hash)) restarted = ''; const d = cur?.el.querySelector('dialog.rx-panel'); if (d?.open) d.close(); }
};
