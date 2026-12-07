/* Research (builder C): made-up ranked channels for the owner's niche, and hand-written sample ideas five at a time.
 * URL keeps the place: #/research?tab=channels|ideas&ch=<id>&idea=<id>&batch=<id>&view=batch|fav|drafts|sent&fmt=&cad=&fit=
 * Opening a panel or switching tab adds a history entry (back closes it); filters replace the entry.
 * Demo only: data comes from js/research-demo.js. The live path throws "not connected yet" and the page says what is missing.
 */
import { html, raw, esc, chip, demoBadge, when, rel, num, tz, dialog, $ } from '../ui.js';
import { ICONS } from '../shell.js';
import { refreshDemoResearch, generateIdeas, liveResearch, liveIdeas, failNextTry, KEEP_DAYS, researchKey, researchProfile, nicheName, describeMatch, channelInsights, channelLines, ideaLines,
  batchSummary, makesLength, answerWords, SAMPLE_NICHES, SAMPLE_LINE, FAIL_LINE, sampleOf, sampleNicheFor, seenSampleIds, sampleStock } from '../research-demo.js';
import { formatLabel } from '../richard.js';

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
const ORDER = ['tab', 'view', 'batch', 'fmt', 'cad', 'fit', 'ch', 'idea'];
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
/* video lengths as counted from the uploads the drawer lists: "8 long videos, 2 Shorts" */
const lengthWord = (c) => { const ups = c.uploads || [], S = ups.filter(u => u.format === 'short').length, L = ups.length - S;
  return !S ? `${L} long ${L === 1 ? 'video' : 'videos'}, no Shorts` : !L ? `${S} ${S === 1 ? 'Short' : 'Shorts'}, no long videos` : `${L} long ${L === 1 ? 'video' : 'videos'}, ${S} ${S === 1 ? 'Short' : 'Shorts'}`; };
const cadence = (c) => c == null ? 'cadence unknown' : c >= 1 ? `about ${c} a week` : `about ${Math.max(1, Math.round(c * 4.3))} a month`;
const scoreText = (n) => (Math.round(Number(n) * 10) / 10).toFixed(1);
const tag = (kind) => kind === 'obs' ? '<span class="rx-tag rx-tag-obs">Observed</span>' : kind === 'est' ? '<span class="rx-tag rx-tag-est">Tubeline estimate</span>' : kind === 'cnt' ? '<span class="rx-tag rx-tag-obs">Counted from the list</span>' : '<span class="rx-tag rx-tag-na">Not available</span>';
const quote = (s) => `“${s}”`;
/* the answers Research works from: the owner's niche when the demo has samples for it, else the sample niche picked to browse */
const rprof = (doc) => researchProfile(doc.profile, doc.ui.researchBrowse);
/* the channel list on screen belongs to those answers */
const listFor = (doc, rp = rprof(doc)) => !!rp && doc.research.niche === rp.niche;
const bar = (label, word, n, id) => html`<span class="rx-meter${label === 'Fit' ? ' rx-meter-fit' : ''}"><span class="rx-m-l"><span class="faint">${label}</span> <b>${word}</b> <span class="faint num">${n}</span></span><span class="rx-bar" role="img" aria-label="${label}: ${word}, ${n} out of 100 (Tubeline estimate)"><i style="width:${Math.max(3, n)}%"></i></span></span>`;
function announce(msg) { const s = cur?.el.querySelector('#rx-live'); if (s) { s.textContent = ''; setTimeout(() => { s.textContent = msg; }, 30); } }

/* ---------- filters ---------- */
function filters(doc, q) {
  const setupFmt = doc.profile.format === 'both' ? 'any' : doc.profile.format;
  const f = { fmt: q.fmt || setupFmt, cad: Number(q.cad || 0), fit: Number(q.fit || 0) };
  f.fromSetup = f.fmt === setupFmt && !f.cad && !f.fit; f.setupFmt = setupFmt; return f;
}
/* a channel that makes long videos AND Shorts passes both length filters: they ask "makes any", counted from its listed uploads */
function passes(c, f) { return makesLength(c, f.fmt) && (c.cadencePerWeek || 0) >= f.cad && c.fit >= f.fit; }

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
    A.setUi({ researchKey: researchKey(rp) }); announce(`Channel list refreshed: ${nR} ranked channels.`);
  } catch (e) {
    inflight = false;
    const msg = d.mode === 'live' ? 'Research needs your YouTube channel connected and the server step switched on. Neither is ready yet.' : (e.message || 'The refresh did not finish.');
    A.setResearch({ status: 'failed', error: msg }); announce(had ? 'Refresh failed. The earlier list is still shown.' : 'Refresh failed.');
  }
}
/* the list was made for other answers (subtopics or video length changed since): it must be remade */
const answersChanged = (doc) => { const rp = rprof(doc); return doc.mode === 'demo' && !!rp && (doc.research.status === 'ready' || doc.research.status === 'stale') && doc.ui.researchKey !== researchKey(rp); };
function ensureResearch(doc) {
  const rp = rprof(doc);
  if (inflight || doc.mode !== 'demo' || !rp) return;
  const R = doc.research, expired = R.expiresAt && new Date(R.expiresAt) < new Date();
  if (R.status === 'empty' || R.status === 'loading' || R.niche !== rp.niche || answersChanged(doc) || expired) setTimeout(() => refresh('system'), 0);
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
  gen.busy = true; gen.minH = cur.el.querySelector('[data-slot=ideas]')?.offsetHeight || 0;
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
function restartSamples() {
  const { store, toast } = cur.ctx, d = store.get(), rp = rprof(d); if (!rp) return;
  store.ACTIONS.setUi({ sampleResetAt: { ...(d.ui.sampleResetAt || {}), [rp.niche]: new Date().toISOString() } });
  toast(`The samples for “${rp.niche}” start over. Your batches, favourites and drafts are kept.`, { kind: 'ok' });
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
function staleNote(mf, doc) {
  return mf.nicheChanged ? html`<p class="note warn rx-stale">${raw(ICONS.info)}<span>It was made when your niche was “${mf.niche}”. Your niche is now “${doc.profile.niche}”.</span></p>` : '';
}
function proceed(id) {
  const { store, go, toast } = cur.ctx, i = store.get().ideas.find(x => x.id === id); if (!i) return;
  dialog({ title: 'Proceed to production?', body: html`<p>RICHARD will make three different takes. Production isn't switched on yet, so this queues it for Studio.</p><p class="small" style="margin-top:8px">“${i.title}”</p>`,
    actions: [{ label: 'Not now' }, { label: 'Queue it for Studio', primary: true, run: () => {
      const fromDrafts = i.status === 'draft';
      const vid = store.ACTIONS.ideaToProduction(id); if (!vid) { toast('Could not queue that idea. Try again.', { kind: 'bad' }); return; }
      pushed = []; panelStack = []; toast(`Sent to production. ${fromDrafts ? 'It has left your drafts. ' : ''}Find it under Research, Ideas, Sent to production. Production starts once it is switched on.`, { kind: 'ok' }); go('#/studio/' + vid);
    } }] });
}
function saveDraft(id) {
  const { store, toast } = cur.ctx, vid = store.ACTIONS.saveIdeaDraft(id);
  if (!vid) { toast('Could not save that idea. Try again.', { kind: 'bad' }); return; }
  closePanel();
  toast('Saved as a draft. It will still be here after a reload.', { kind: 'ok', action: { label: 'Open draft', run: () => { panelStack = []; pushed = []; openPanel('idea', id, '', { tab: 'ideas', view: 'drafts', batch: '' }); } } });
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
  const mine = listFor(doc, rp);
  const f = filters(doc, q), loading = R.status === 'loading' || inflight || (!mine && doc.mode === 'demo');
  const ranked = mine ? R.channels.filter(c => c.signals?.enough !== false).sort((a, b) => a.rank - b.rank).slice(0, 20) : [];
  const thin = mine ? R.channels.filter(c => c.signals?.enough === false) : [];
  const shown = ranked.filter(c => passes(c, f)), hidden = ranked.length - shown.length;
  const expired = R.expiresAt && new Date(R.expiresAt) < new Date();
  const zone = tz(doc);

  const meta = html`<section class="card rx-meta" aria-labelledby="rx-ch-h">
    <div class="rx-meta-top">
      <div><h2 id="rx-ch-h" tabindex="-1" data-k="ch-h">${rp.sampleBrowse ? `Demo channels for “${rp.niche}”, ranked` : 'Channels like yours, ranked'}</h2><p class="small muted">For ${nicheName(rp)}. ${ranked.length ? `${ranked.length} ranked${thin.length ? `, ${thin.length} with too little evidence` : ''}.` : ''}</p></div>
      <button type="button" class="btn btn-ghost rx-refresh" data-refresh data-k="refresh" ${raw(loading ? 'aria-disabled="true"' : '')} aria-describedby="rx-ref-when">
        <span class="rx-spin" aria-hidden="true" ${raw(loading ? '' : 'hidden')}></span>${loading ? 'Refreshing…' : 'Refresh'}</button>
    </div>
    ${raw(doc.mode === 'demo' ? html`<p class="small rx-match">${describeMatch(rp).text}</p>` : '')}
    <dl class="rx-facts">
      <div><dt>Source</dt><dd><span class="chip chip-info"><i aria-hidden="true"></i>${R.demo || doc.mode === 'demo' ? 'Public YouTube data (demo)' : 'Public YouTube data'}</span> ${raw(R.demo ? demoBadge() : '')}</dd></div>
      <div><dt>Evidence window</dt><dd>${R.window || 'Last 90 days of public uploads'}</dd></div>
      <div><dt>Last refresh</dt><dd id="rx-ref-when">${R.refreshedAt ? rel(R.refreshedAt) : 'Not yet'}${raw(R.refreshedAt ? html` <span class="faint">(${when(R.refreshedAt, doc)}, ${zone})</span>` : '')}</dd></div>
      <div><dt>Kept until</dt><dd>${R.expiresAt ? when(R.expiresAt, doc, { hour: undefined, minute: undefined }) : '—'}<span class="xs faint rx-dd-note">YouTube lets apps keep other channels' public data for ${KEEP_DAYS} days. After that Tubeline refreshes it or deletes it.</span></dd></div>
    </dl>
    <details class="rx-method" data-open="method" ${raw(open.method ? 'open' : '')}><summary data-k="method">How Tubeline ranks these channels ${raw(ICONS.down.replace('<svg', '<svg class="rx-sum-ic"'))}</summary>
      <p class="small">${R.method || 'Not ranked yet.'}</p>
      ${raw(wordsLookedFor(rp))}
      <ul class="rx-sig small">
        <li>${raw(tag('obs'))} From public YouTube pages: subscriber counts (YouTube rounds these), upload titles, dates and view counts.</li>
        <li>${raw(tag('est'))} Worked out by Tubeline, not by YouTube: niche fit, momentum and upload cadence. Counts of words and video lengths are made from the listed uploads.</li>
        <li>${raw(tag('na'))} Watch time, retention, impressions and audience details. Only each channel's owner can see these.</li>
      </ul></details>
  </section>`;

  const state = R.status === 'failed' ? html`<p class="note warn" role="alert">${raw(ICONS.alert)}<span><strong>Refresh failed.</strong> ${R.error} ${ranked.length ? 'The list below is from the last refresh that worked.' : ''}</span><button type="button" class="btn btn-ghost btn-sm" data-refresh data-k="retry-ref">Try again</button></p>`
    : expired ? html`<p class="note warn">${raw(ICONS.clock)}<span><strong>This list is older than ${KEEP_DAYS} days.</strong> Refresh it to keep using it; otherwise Tubeline deletes it.</span></p>`
    : R.niche && !mine ? html`<p class="note">${raw(ICONS.info)}<span>Making the list for ${nicheName(rp)}…</span></p>`
    : answersChanged(doc) ? html`<p class="note">${raw(ICONS.info)}<span>Your answers changed since this list was made. Refreshing it…</span></p>` : '';

  const filt = html`<form class="rx-filters" aria-label="Filter ranked channels">
      <label class="rx-sel"><span>Video length</span><select data-f="fmt" data-k="f-fmt">${raw([['any', 'Any length'], ['long', 'Makes long videos'], ['short', 'Makes Shorts']].map(([v, l]) => `<option value="${v}"${f.fmt === v ? ' selected' : ''}>${l}</option>`).join(''))}</select></label>
      <label class="rx-sel"><span>Uploads</span><select data-f="cad" data-k="f-cad">${raw([[0, 'Any amount'], [1, 'At least 1 a week'], [2, 'At least 2 a week'], [3, 'At least 3 a week']].map(([v, l]) => `<option value="${v}"${f.cad === v ? ' selected' : ''}>${l}</option>`).join(''))}</select></label>
      <label class="rx-sel"><span>Niche fit</span><select data-f="fit" data-k="f-fit">${raw([[0, 'Any fit'], [35, 'Some fit or better'], [55, 'Good fit or better'], [75, 'Strong fit only']].map(([v, l]) => `<option value="${v}"${f.fit === v ? ' selected' : ''}>${l}</option>`).join(''))}</select></label>
    </form>
    <p class="small muted rx-setup-note">${f.fromSetup ? raw(html`Your format answer: “${formatLabel(p)}”. ${f.fmt === 'any' ? 'No channel is hidden for its video length.' : f.fmt === 'long' ? 'Channels with no long videos in their list are hidden.' : 'Channels with no Shorts in their list are hidden.'} ${raw(f.fmt !== 'any' ? '<button type="button" class="rx-linkbtn" data-allfmt data-k="allfmt">Show all lengths</button> · ' : '')}<a href="#/setup/format?from=${encodeURIComponent('#/research')}">Change your format</a>`)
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

  const notes = ['Score = 0.6 × niche fit + 0.4 × momentum, from the whole numbers shown, to one decimal. A tie goes to the better fit. Open a channel to see how its fit is counted.'];
  if (ranked.length > 1 && new Set(ranked.map(c => c.fit)).size === 1) notes.unshift(`Every ranked channel has the same niche fit (${ranked[0].fit}), so this order comes down to momentum alone.`);
  if (ranked.length && ranked.length < 20) notes.push(`Showing ${ranked.length} ranked channels, not 20: only ${ranked.length + thin.length} channels in this niche had public uploads in the window${thin.length ? `, and ${thin.length} of them had too few to compare fairly` : ''}. Tubeline does not pad the list.`);
  if (hidden) notes.push(`${hidden} ranked ${hidden === 1 ? 'channel is' : 'channels are'} hidden by your filters.`);
  const thinHtml = thin.length ? html`<section class="sec rx-thin" aria-labelledby="rx-thin-h"><div class="sec-h"><div><h2 id="rx-thin-h">Not enough evidence to rank</h2><div class="sub">Fewer than 4 public uploads in the window, so momentum cannot be judged fairly.</div></div></div>
    <ul class="rows rx-list">${thin.map(c => raw(html`<li><a class="rx-ch rx-ch-thin" href="${hashFor({ ...q, ch: c.id, idea: '' })}" data-open-ch="${c.id}" data-k="ch-${c.id}"><span class="rx-rank" aria-hidden="true">–</span>
      <span class="rx-ch-main"><span class="row-t">${c.title}</span><span class="row-s">${num(c.subscribers)} subscribers · only ${c.uploads.length} public uploads in ${R.window ? 'the window' : '90 days'}</span></span>
      ${raw(bar('Fit', fitWord(c.fit), c.fit))}<span class="rx-meter"><span class="rx-m-l"><span class="faint">Momentum</span> <b>Not enough evidence</b></span></span><span class="rx-go">${raw(chev())}</span></a></li>`))}</ul></section>` : '';

  return html`${raw(browsing(doc, rp))}${raw(meta)}${raw(state)}<section class="sec" aria-label="Ranked channels">${raw(filt)}${raw(list)}${raw(notes.length ? html`<p class="small muted rx-limit">${raw(ICONS.info)}<span>${notes.join(' ')}${raw(hidden ? ' <button type="button" class="rx-linkbtn" data-clearf data-k="clearf">Show all</button>' : '')}</span></p>` : '')}</section>${raw(thinHtml)}`;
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
  const R = doc.research, p = rprof(doc) || doc.profile, enough = c.signals?.enough !== false, ranked = R.channels.filter(x => x.signals?.enough !== false).length;
  const ins = channelInsights(p, c), lines = channelLines(p, c, ins), fitLine = lines.find(l => l.key === 'fit'), gaps = lines.filter(l => l.key !== 'fit');
  const facts = [
    ['Subscribers', `${num(c.subscribers)} (rounded by YouTube)`, 'obs'],
    ['Public uploads in the window', String(c.uploads.length), 'obs'],
    ['Video length', lengthWord(c), 'cnt'],
    ['Upload cadence', cadence(c.cadencePerWeek), 'est'],
    ['Score', enough ? `${scoreText(c.score)} = 0.6 × fit ${c.fit} + 0.4 × momentum ${c.momentum}` : 'Not ranked', enough ? 'est' : 'na'],
    ['Niche fit', `${fitWord(c.fit)}, ${c.fit} out of 100`, 'est'],
    ['Momentum', enough ? `${momWord(c.momentum)}, ${c.momentum} out of 100: the median views of its last five uploads are about ${c.signals?.ratio ?? '?'}× the median of all its uploads listed` : 'Not enough evidence', enough ? 'est' : 'na']
  ];
  return html`<div class="rx-p-head"><div class="rx-p-title"><div class="eyebrow">${enough ? `Rank ${c.rank} of ${ranked}` : 'Not ranked: not enough evidence'}${enough && !passes(c, filters(doc, query())) ? ' · hidden by your filters' : ''}</div><h2 id="rx-p-h" tabindex="-1">${c.title}</h2>
      <div class="row-flex">${raw(c.demo ? demoBadge() : '')}<a href="#" data-demo-link class="small">Open channel on YouTube</a><span class="xs faint">Demo link: this channel is made up, so it goes nowhere.</span></div></div>
      <button type="button" class="btn btn-icon btn-quiet" data-close data-k="p-close" aria-label="Close channel details">${raw(CLOSE)}</button></div>
    <div class="rx-p-body">
      <section aria-labelledby="rx-p-g"><h3 id="rx-p-g">At a glance</h3><dl class="rx-lab">${facts.map(([k, v, t]) => raw(html`<div><dt>${k}</dt><dd>${v}</dd><dd class="rx-lab-t">${raw(tag(t))}</dd></div>`))}</dl>
        ${raw(fitLine ? html`<p class="small rx-fitline">How the fit is counted: ${fitLine.text}</p>` : '')}</section>
      <section aria-labelledby="rx-p-u"><h3 id="rx-p-u">Recent uploads <span class="faint small">(${c.uploads.length})</span></h3>
        <ol class="rx-ups">${c.uploads.map(u => raw(html`<li><div class="rx-up-t">${u.title}</div>
          <div class="xs faint">${when(u.publishedAt, doc, { hour: undefined, minute: undefined })} · ${num(u.views)} public views · ${u.format === 'short' ? 'Short' : 'Long video'} ${raw(tag('obs'))} <a href="#" data-demo-link>Watch on YouTube</a> <span class="faint">(demo link)</span></div></li>`))}</ol></section>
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
  const ch = e.channelId && doc.research.channels.find(c => c.id === e.channelId);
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
    const ch = doc.research.channels.find(c => c.id === l.ref.channelId);
    if (ch) return html`<li class="rx-ev-${cls}"><span class="rx-ev-k">${k}</span><a class="rx-ev-a" href="${hashFor({ ...q, ch: ch.id, idea: '' })}" data-open-ch="${ch.id}" data-k="${key}-${ch.id}">${l.text}</a>${raw(l.ref.hidden ? html`<span class="rx-ev-note">This channel is hidden by your filter in the Channels list. <button type="button" class="rx-linkbtn" data-clearf-go data-k="${key}-clear">Show all channels</button></span>` : '')}</li>`;
  }
  return html`<li class="rx-ev-${cls}${l.warn ? ' rx-ev-warn' : ''}"><span class="rx-ev-k">${k}</span><span>${l.text}</span></li>`;
}
function linesFor(i, doc, q) {
  const f = filters(doc, { ...q, ch: '', idea: '' });
  return ideaLines({ profile: doc.profile, idea: i, channels: doc.research.channels, researchNiche: listFor(doc) ? doc.research.niche : '', visible: (c) => passes(c, f), date: (iso) => when(iso, doc, { hour: undefined, minute: undefined }) });
}

/* ---------- ideas tab ---------- */
/* a sample's own text (kept whole, and up to date if a sample is corrected); other ideas as stored */
const shown = (i, mf) => ({ payoff: mf.sample?.sample?.payoff || i.payoff, hook: mf.sample?.sample?.hook || i.hook });
function ideaStatus(i) { return i.status === 'producing' ? chip('Queued for Studio', 'info') : i.status === 'draft' ? chip('In your drafts', 'ok') : ''; }
function ideaCard(i, q, doc) {
  const mf = madeFor(i, doc);
  const lines = mf.computed ? linesFor(i, doc, q).filter(l => l.key !== 'format' && (l.key !== 'bound' || l.warn)) : [];
  const t = shown(i, mf);
  return html`<article class="card rx-idea" aria-labelledby="ih-${i.id}">
    <div class="rx-idea-top"><div class="row-flex">${raw(chip(i.format === 'short' ? 'Short' : 'Long video', 'idle'))}${raw(ideaStatus(i))}</div>
      <button type="button" class="rx-star" data-star="${i.id}" data-k="star-${i.id}" aria-pressed="${i.favorite}" aria-label="Favourite: ${i.title}">${raw(STAR(i.favorite))}<span class="xs">${i.favorite ? 'Starred' : 'Star'}</span></button></div>
    <h3 id="ih-${i.id}"><a class="rx-idea-open" href="${hashFor({ ...q, idea: i.id, ch: '' })}" data-open-idea="${i.id}" data-k="idea-${i.id}">${i.title}</a></h3>
    <dl class="rx-idl small">
      <div><dt>Viewer gets</dt><dd>${t.payoff}</dd></div>
      <div><dt>Hook</dt><dd>“${t.hook}”</dd></div>
      ${raw(mf.computed || !i.why ? '' : html`<div><dt>Note when made</dt><dd>${i.why}</dd></div>`)}
    </dl>
    ${raw(staleNote(mf, doc))}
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
    <button type="button" class="btn btn-primary btn-lg rx-dice" data-gen data-k="gen" ${raw(gen.busy ? 'aria-disabled="true"' : '')}>${raw(ICONS.dice)}<span>Get 5 new ideas</span></button></section>`;
  else {
    const st = stockFor(doc, rp), out = !gen.busy && st.fresh < 5;
    const fitNote = st.total < st.all ? ` (${st.total} of its ${st.all} fit your format answer${(doc.profile.boundaries || []).length ? ' and your boundary words' : ''})` : '';
    const intro = html`Sample ideas for ${nicheName(rp)}, written by hand for the demo, five at a time. They are examples, not made for your channel. Real ideas from RICHARD's AI come later, once you approve the cost. Nothing is paid for.`;
    head = html`${raw(browsing(doc, rp))}<section class="card rx-gen${out ? ' rx-gen-out' : ''}" aria-labelledby="rx-gen-h">
    <div><h2 id="rx-gen-h" tabindex="-1" data-k="ideas-h">${out ? (st.fresh ? 'Not enough sample ideas left for a batch' : `You've seen all ${st.total} sample ideas for ${rp.niche}`) : 'Sample ideas'}</h2>
      <p class="small muted">${out ? (st.fresh ? `You've seen ${st.total - st.fresh} of the ${st.total} sample ideas for ${rp.niche}${fitNote}. The ${st.fresh} left are not enough for a batch of five.` : `You've seen all ${st.total} sample ideas for ${rp.niche}${fitNote}.`) + " Real ideas for any niche arrive when RICHARD's AI is switched on." : intro}</p>
      ${raw(out ? '<p class="xs faint">Starting over only forgets which samples you have seen. Your batches, favourites and drafts stay.</p>' : '')}</div>
    ${raw(out ? html`<button type="button" class="btn btn-primary btn-lg" data-restart data-k="restart">Start the samples over</button>`
      : html`<button type="button" class="btn btn-primary btn-lg rx-dice" data-gen data-k="gen" ${raw(gen.busy ? 'aria-disabled="true"' : '')}>${raw(ICONS.dice)}<span>Show 5 sample ideas</span></button>`)}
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
  else if (!sel) body = failedNow || !rp ? '' : html`<div class="card empty"><span class="em-ic">${raw(ICONS.dice)}</span><h2>No ideas yet</h2><p>Press <strong>Show 5 sample ideas</strong>. You get five at a time, and every batch is kept.</p></div>`;
  else {
    const list = sel.ideaIds.map(id => ideas.find(i => i.id === id)).filter(Boolean);
    body = html`<div class="rx-bhead small"><strong>Batch ${batchN(sel)}</strong> <span class="faint">made ${when(sel.createdAt, doc)} (${rel(sel.createdAt)})</span>${raw(sel.demo ? ' ' + demoBadge() : '')}<span class="faint rx-based">${sel.basedOn || ''}</span></div>${raw(grid(list))}`;
  }
  const fail = failedNow && rp ? html`<div class="note warn rx-fail" role="alert">${raw(ICONS.alert)}<span><strong>That batch didn't load.</strong> Try again.${raw(sel ? ' Your last good batch is below.' : '')}</span><button type="button" class="btn btn-primary btn-sm" data-gen data-k="retry-gen">Try again</button></div>` : '';
  return html`${raw(head)}${raw(tabs)}${raw(fail)}<div data-slot="ideas" style="${gen.busy && gen.minH ? `min-height:${gen.minH}px` : ''}">${raw(body)}</div>`;
}

/* ---------- idea panel ---------- */
function ideaPanel(doc, i) {
  const mf = madeFor(i, doc), q = query();
  const b = doc.ideaBatches.find(x => x.id === i.batchId), ready = doc.ideaBatches.filter(x => x.status === 'ready');
  const v = i.videoId && doc.videos.find(x => x.id === i.videoId);
  const lines = mf.computed ? linesFor(i, doc, q) : [], t = shown(i, mf);
  const ev = mf.computed ? lines.map(l => lineItem(l, doc, q, 'ev')) : i.evidence.map(e => evItem(e, doc, q, 'ev'));
  const foot = i.status === 'producing'
    ? html`<span class="small muted">Sent to production${v?.productionRequestedAt ? ' ' + rel(v.productionRequestedAt) : ''}. Production starts once it is switched on.</span><a class="btn btn-primary" href="#/studio/${i.videoId}" data-k="p-studio">Open in Studio</a>`
    : html`${raw(i.status === 'draft' && v ? html`<a class="btn btn-ghost" href="#/studio/${v.id}" data-k="p-studio">See the draft in Studio</a>` : html`<button type="button" class="btn btn-ghost" data-draft="${i.id}" data-k="p-draft">Save as draft</button>`)}<button type="button" class="btn btn-primary" data-proceed="${i.id}" data-k="p-proceed">Proceed to production</button>`;
  return html`<div class="rx-p-head"><div class="rx-p-title"><div class="eyebrow">${b ? `Idea from batch ${ready.indexOf(b) + 1} · ${when(b.createdAt, doc)}` : 'Saved idea'}</div><h2 id="rx-p-h" tabindex="-1">${i.title}</h2>
      <div class="row-flex">${raw(chip(i.format === 'short' ? 'Short' : 'Long video', 'idle'))}${raw(ideaStatus(i))}${raw(i.demo ? demoBadge() : '')}
      <button type="button" class="rx-star" data-star="${i.id}" data-k="p-star" aria-pressed="${i.favorite}" aria-label="Favourite: ${i.title}">${raw(STAR(i.favorite))}<span class="xs">${i.favorite ? 'Starred' : 'Star'}</span></button></div></div>
      <button type="button" class="btn btn-icon btn-quiet" data-close data-k="p-close" aria-label="Close idea">${raw(CLOSE)}</button></div>
    <div class="rx-p-body">
      <dl class="rx-idl">
        <div><dt>Viewer gets</dt><dd>${t.payoff || '—'}</dd></div>
        <div><dt>Hook</dt><dd>${t.hook ? `“${t.hook}”` : '—'}</dd></div>
        ${raw(mf.computed || !i.why ? '' : html`<div><dt>Note when made</dt><dd>${i.why}</dd></div>`)}
      </dl>
      ${raw(staleNote(mf, doc))}
      ${raw(ev.length ? html`<section aria-labelledby="rx-p-e"><h3 id="rx-p-e">${mf.computed ? 'About this sample' : 'Evidence'}</h3><ul class="rx-ev rx-ev-list">${ev.map(x => raw(x))}</ul>
        ${raw(mf.computed ? '<p class="xs faint">Your answers are quoted as Settings shows them now, and channel facts come from the Channels tab, so these lines stay true if either changes.</p>' : '')}</section>` : '')}
      <p class="xs faint">${mf.computed ? SAMPLE_LINE + ' Nothing was paid for.' : `Made by ${i.source === 'richard_ai' ? 'RICHARD' : i.source === 'owner' ? 'you' : mf.seeded ? 'the demo, as an example' : 'the demo idea generator, which this demo no longer uses (rules, not AI; nothing paid)'}.`} Ideas never copy a creator's titles, scripts, thumbnails or voice.</p>
      ${raw(i.status === 'draft' ? '<p class="small" id="rx-p-saved">Saved in your drafts. It stays here after a reload.</p>' : '')}
    </div>
    <div class="rx-p-foot">${raw(foot)}</div>`;
}

/* ---------- paint ---------- */
/* when the control that had focus disappears after a repaint, focus lands here instead of on the page */
const FALLBACK = { allfmt: 'f-fmt', setupf: 'f-fmt', clearf: 'f-fmt', 'clear-empty': 'f-fmt', 'refresh-empty': 'refresh', 'retry-ref': 'refresh', 'retry-gen': 'gen', gen: 'restart', restart: 'gen' };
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
      <a href="${hashFor({ tab: '', fmt: q.fmt, cad: q.cad, fit: q.fit })}" data-k="t-ch" ${raw(tab === 'channels' ? 'aria-current="page"' : '')}>Channels <span class="num faint">${listFor(doc) || doc.mode !== 'demo' ? doc.research.channels.filter(c => c.signals?.enough !== false).length : 0}</span></a>
      <a href="${hashFor({ tab: 'ideas', view: q.view, batch: q.batch })}" data-k="t-id" ${raw(tab === 'ideas' ? 'aria-current="page"' : '')}>Ideas <span class="num faint">${ideaCount}</span></a>
    </nav>
    <div class="rx-body">${raw(tab === 'ideas' ? ideasHtml(doc, q) : channelsHtml(doc, q))}</div>
    ${raw(doc.mode === 'demo' ? html`<details class="rx-demo card card-2" data-open="demo" ${raw(open.demo ? 'open' : '')}><summary data-k="demo">Demo controls ${raw(ICONS.down.replace('<svg', '<svg class="rx-sum-ic"'))}</summary>
      <div class="stack"><label class="rx-check"><input type="checkbox" data-simfail data-k="simfail" ${raw(doc.ui.researchSimFail ? 'checked' : '')}> Simulate failures (about 1 in 8 tries)</label>
      <div><button type="button" class="btn btn-ghost btn-sm" data-failnext data-k="failnext">Make the next try fail</button></div>
      <p class="xs faint">Only for trying the demo: lets you see what a failed refresh or batch looks like. Off by default.</p></div></details>` : '')}
  </div>`;
  if (lastPageHtml !== page) { root.innerHTML = page; lastPageHtml = page; if (focusKey) (root.querySelector(`[data-k="${CSS.escape(focusKey)}"]`) || root.querySelector(`[data-k="${FALLBACK[focusKey] || 'none'}"]`))?.focus({ preventScroll: true }); }

  // panel
  const c = q.ch && doc.research.channels.find(x => x.id === q.ch), i = !c && q.idea && doc.ideas.find(x => x.id === q.idea);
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
  const { store, toast } = ctx, A = store.ACTIONS;
  el.addEventListener('click', (e) => {
    const t = e.target.closest('a,button'); if (!t || !el.contains(t)) return;
    if (t.matches('[aria-disabled=true]')) { e.preventDefault(); return; }
    if (t.dataset.openCh) { e.preventDefault(); openPanel('ch', t.dataset.openCh, t.dataset.k); return; }
    if (t.dataset.openIdea) { e.preventDefault(); openPanel('idea', t.dataset.openIdea, t.dataset.k); return; }
    if (t.matches('[data-demo-link]')) { e.preventDefault(); toast('Demo link: this channel and its videos are made up, so there is nothing to open.'); return; }
    if (t.matches('[data-close]')) { closePanel(); return; }
    if (t.dataset.star) { const i = store.get().ideas.find(x => x.id === t.dataset.star); if (i) { A.updateIdea(i.id, { favorite: !i.favorite }); announce(i.favorite ? 'Starred. It is in Favourites.' : 'Star removed.'); } return; }
    if (t.matches('[data-gen]')) { generate(); return; }
    if (t.matches('[data-restart]')) { restartSamples(); return; }
    if (t.dataset.browse != null) { browse(t.dataset.browse); return; }
    if (t.matches('[data-refresh]')) { refresh(); return; }
    if (t.dataset.proceed) { proceed(t.dataset.proceed); return; }
    if (t.dataset.draft) { saveDraft(t.dataset.draft); return; }
    if (t.matches('[data-allfmt]')) { nav({ fmt: 'any' }, { replace: true }); return; }
    if (t.matches('[data-setupf]')) { nav({ fmt: '', cad: '', fit: '' }, { replace: true }); return; }
    if (t.matches('[data-clearf]')) { nav({ fmt: 'any', cad: '', fit: '' }, { replace: true }); return; }
    if (t.matches('[data-clearf-go]')) { pushed = []; panelStack = []; nav({ tab: '', view: '', batch: '', idea: '', ch: '', fmt: 'any', cad: '', fit: '' }); return; }
    if (t.matches('[data-failnext]')) { failNextTry(); toast('The next refresh or batch will fail once.'); return; }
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
    ensureResearch(ctx.store.get());
    restoreFocus(root, dlg);
  },
  update(el, ctx, why) {
    cur = { el: el.querySelector('.rx-wrap') || cur?.el, ctx };
    if (why === 'profile' || why === 'load' || why === 'ui') ensureResearch(ctx.store.get());
    paint();
  },
  destroy() { leaving(); const d = cur?.el.querySelector('dialog.rx-panel'); if (d?.open) d.close(); }
};
