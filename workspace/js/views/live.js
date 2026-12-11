/* Live (Wave 5): how the owner's Shorts are doing on YouTube Shorts and TikTok, and what RICHARD reads in the numbers.
 * Spec: docs/WAVE5-BRIEF.md (it decides every word on screen) and docs/PROVIDERS.md 4e "Wave 5" (never claim more).
 *
 * Top to bottom:
 *  - the header: source, platform, dates covered, last successful refresh and the state chip, all from the engine's freshness();
 *    Refresh now, busy while it runs (the engine's onBusy), then "Refreshed just now" or the plain reason;
 *  - the platform switch (YouTube Shorts | TikTok | side by side). The two are never added together;
 *  - channel cards: only the numbers each platform gives; the others are listed with the engine's reason (metricInfo), no number;
 *  - the equal-age comparison (engine equalAge): age, length band, kind of video and number; a chart (a list of links) and a sortable
 *    table; n, middle and spread; "Too few to compare"; missing snapshots, "Only you" posts and young videos said as such;
 *  - a Short's detail: its snapshots (numberAt), its first 7 days (sevenDayWindow), velocity, RICHARD's drivers (drivers) with the
 *    numbers they rest on highlighted on click, alternatives, one testable change, "Create experiment" and "Stage a metadata edit";
 *  - experiments (experimentResult words), posting windows (postingWindows), and "Try a problem (demo)" (tryProblem / putBack).
 *
 * URL: #/live?platform=youtube|tiktok (none = side by side)&age=1h|24h|7d&band=&kind=&metric=&sort=&dir=&video=<id>&xp=<id>
 * Opening a Short keeps the comparison in the URL, so Back returns to it. Rendering never writes data: only buttons the owner
 * presses change anything, through store.ACTIONS (directly, or through the engine's refreshNow / tryProblem / putBack, which call
 * them). Every number and every judgement is the engine's (live-demo.js); this file lays them out.
 */
import { html, raw, chip, demoBadge, when, num, esc, dialog } from '../ui.js';
import { scopeNote, ICONS, videoCover, relTime, relSpan, outTitle, titleOnYouTube, zoneWords, draftTarget } from '../shell.js';
import * as E from '../live-demo.js';

/* ---------- words ---------- */
const PN = { youtube: 'YouTube Shorts', tiktok: 'TikTok' };
/* R45: what one video is called on each platform. A TikTok post is never called a Short; side by side, a "video" */
const UNIT = { youtube: ['Short', 'Shorts'], tiktok: ['post', 'posts'], both: ['video', 'videos'] };
const one = (p) => (UNIT[p] || UNIT.both)[0], many = (p) => (UNIT[p] || UNIT.both)[1];
const count = (n, p, verb = '') => `${n} ${n === 1 ? one(p) : many(p)}${verb ? ` ${n === 1 ? verb : verb === 'is' ? 'are' : verb}` : ''}`;
const AGES = E.COMPARE_AGES || ['1h', '24h', '7d'];
const AT = (age) => `at ${E.AGE_WORDS[age] || age}`;
const STATE_CHIP = E.FRESH_LABELS;   // R49: the engine's one list (pending: "Refreshing…")
/* R48: what a change changes is the engine's word for the trait ("length", "topic", "posting day": drivers().change.thing, or for a
 * saved experiment xpTrait().f.thing, the same word experimentView's changeName gives), never "channel setup". The field words are
 * the fallback for an experiment saved without a reading. */
const FIELD_WORDS = { ...(E.XP_FIELD_WORDS || {}), hook: 'opening line (hook)', cover: 'cover text', title: 'title', description: 'description', timing: 'posting time', cadence: 'posting rhythm', setup: (E.XP_FIELD_WORDS || {}).setup || 'length or topic' };
const changeThing = (o) => String(o?.change?.thing || E.xpTrait(o)?.f?.thing || FIELD_WORDS[o?.change?.field] || o?.change?.field || 'change');
const ROW_WORDS = { missing: 'Missing', collecting: 'Still collecting', private: 'No numbers', unavailable: 'Not available', not_out: 'Not out' };
const YT_NOT = ['stayedToWatch', 'viewedVsSwiped', 'impressions', 'ctr'];
const TK_NOT = ['watchTime', 'retention', 'swipeAway', 'trafficSource'];
const YT_CH = ['views', 'engagedViews', 'likes', 'comments', 'shares', 'subscribersGained', 'avgViewDurationSec', 'avgViewPct', 'watchHours'];
/* drivers about how a Short opens or looks can be tried on a Short that is already out, as a drafted edit of its title, description
 * or cover text (a hook cannot be changed after it went out; its title can echo it). Timing and setup cannot. */
const STAGE_FROM = ['hook', 'cover', 'title', 'description'];
const META_FIELD_WORDS = { title: 'title', description: 'description', cover: 'cover text' };
/* R45: "Draft it in Studio" can also fill in the opening line (scene 1 of the script) of a Short not sent yet */
const DRAFT_FIELD_WORDS = { hook: 'opening line (scene 1)', ...META_FIELD_WORDS };
const A7 = ['engagedViews', 'avgViewPct', 'avgViewDurationSec', 'subscribersGained', 'shares'];
const PROBLEM_WORDS = {
  refresh_failed: ['Refresh fails', 'The next refresh fails and says why. The numbers stay as they were.', 'Put it back: refreshing works again'],
  signin_expired: ['Sign-in expired', 'Your YouTube sign-in shows as expired everywhere it is shown: here, in Settings, Connections, on Overview and on Publishing. Live stops refreshing until you reconnect YouTube in Settings, or put it back here.', 'Put it back: the sign-in works again'],
  allowance_used: ['Daily allowance used up', 'Refreshing fails until YouTube\'s daily allowance starts again.', 'Put it back: the allowance is back']
};

/* ---------- small helpers ---------- */
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const lower = (s) => String(s || '').charAt(0).toLowerCase() + String(s || '').slice(1);
const cap = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const fv = (v, metric, p) => E.fmtValue(v, metric, p);
const info = (p, k) => E.metricAbout(p, k);
const vidOf = (doc, id) => (doc.videos || []).find(v => v.id === id) || null;
/* R48: ONE name for a Short on Live, the one Overview, Publishing and the Experiments card use: the title it carries on YouTube
 * Shorts now (shell.js titleOnYouTube: a title change he marked as made, else the title it went out with, else the approved take's
 * title). The engine's rows carry the project's name in Studio (numberAt's title), so the chart, the table and At a glance name
 * every row by this instead. */
const nameOf = (doc, v) => v ? (titleOnYouTube(doc, v) || outTitle(v) || v.title || v.id) : '';
const titleOf = (doc, id) => { const v = vidOf(doc, id); return v ? nameOf(doc, v) : id; };
const rowTitle = (doc, r) => titleOf(doc, r.videoId) || r.title;
/** R48: a number that is not there, as one phrase on screen and when read out: "Still collecting: not 7 days old yet" (the label and
 *  its reason were two spans with nothing between them) */
const missHtml = (r) => { const rest = whyRest(r); return html`<span class="lv-miss">${ROW_WORDS[r.state] || r.state}${rest ? ':' : ''}</span>${raw(rest ? html` <span class="lv-why">${rest}</span>` : '')}`; };
/** R48: "its first hour is over", "its first 24 hours are over" (it said "its first 1 hour are over") */
const firstOver = (age) => age === '1h' ? 'its first hour is over' : `its first ${E.AGE_WORDS[age] || age} are over`;
const ageOf = (q) => AGES.includes(q.age) ? q.age : '24h';
const pfOf = (q) => ['youtube', 'tiktok'].includes(q.platform) ? q.platform : 'both';
const mainP = (pf) => pf === 'tiktok' ? 'tiktok' : 'youtube';
const qsOf = (q, patch = {}) => {
  const o = { ...q, ...patch }, p = new URLSearchParams();
  for (const k of ['platform', 'age', 'band', 'kind', 'metric', 'sort', 'dir', 'video', 'xp']) if (o[k]) p.set(k, o[k]);
  const s = p.toString(); return '#/live' + (s ? '?' + s : '');
};
/** the numbers a platform gives at an age, for the "Number" choice */
const metricsAt = (p, age) => Object.values(E.metricInfo[p] || {}).filter(m => m.available && (m.ages || []).includes(age));
/** R46: the engine's one rule picks the number (metricChoice: the one asked for when the platform gives it at this age, else views).
 *  Its note named a number the other platform has by its internal key ("avgViewPct: Tubeline does not read this number"); here the
 *  number is named in plain words, with the real reason (TikTok does not share it with apps). Asked of the engine as a lead request. */
function metricNoteOf(p, age, want) {
  const { metric, note } = E.metricChoice(p, age, want);
  if (!note || !want || (E.metricInfo[p] || {})[want] || /^ctr/i.test(want)) return { metric, note };
  const other = (E.metricInfo[p === 'tiktok' ? 'youtube' : 'tiktok'] || {})[want];
  const why = p === 'tiktok' ? E.metricInfo.tiktok.watchTime.why : 'YouTube does not give this one for a Short';
  return { metric, note: `${other?.label || 'That number'}: ${why}. Showing views.` };
}
const metricFor = (q, p) => metricNoteOf(p, ageOf(q), q.metric);
/** R46: RICHARD's "could not read" lines said "1 TikTok posts that are about biology": one of anything is said in the singular */
const VERB1 = { are: 'is', open: 'opens', run: 'runs', have: 'has' };
const oneNoun = (s) => String(s || '')
  .replace(/\bAll 1 of your (YouTube Shorts|TikTok posts|videos) with numbers (\w+)/g, (m, n, vb) => `Your one ${n.replace(/s$/, '')} with numbers ${VERB1[vb] || vb}`)
  .replace(/\b1 (YouTube Shorts|TikTok posts|videos|Shorts|posts)( that (\w+))?/g, (m, n, t, vb) => `1 ${n.replace(/s$/, '')}${t ? ` that ${VERB1[vb] || vb}` : ''}`);
/** the upcoming Shorts that go to a platform and are not out there yet (the experiment dialogs list them, each judged by experimentFit) */
const upcomingFor = (doc, p) => (doc.videos || []).filter(x => x.stage !== 'published' && x.stage !== 'idea' && !E.outOn(doc, x, p) && (x.platforms?.length ? x.platforms : ['youtube']).includes(p));
/** R46: a dialog keeps its form open when its main button cannot do anything yet (the same words as now, nothing chosen): the reason
 *  is said under the field and focus goes back to it. Runs before ui.dialog's own submit handler (capture on the dialog). */
function keepOpenUnless(dlg, idx, check) {
  dlg?.addEventListener('submit', (e) => {
    if (Number(e.submitter?.value) !== idx) return;
    const why = check(); if (!why) return;
    e.preventDefault(); e.stopPropagation();
    const n = dlg.querySelector('[data-dlg-note]'); if (n) n.textContent = why;
    dlg.querySelector('[data-dlg-focus]')?.focus();
  }, true);
}

/* ---------- view state that is not data (kept across repaints, never saved) ---------- */
const UI = { busy: false, said: null, ctlSaid: null, saidTimer: 0, hl: '', focus: '', lastVideo: '', revealed: new Set(), tryOpen: false, tblOpen: {}, drivers: [], drvAll: [], store: null,
  /* R46: a problem note that a refresh clears leaves "Up to date now" in its place, at the tallest note's height, until he hides it,
   * so nothing jumps */
  hadNote: false, noteH: 0, noteW: 0,
  /* R47: the platform view of the last paint (the state strip is redrawn on its own when a refresh starts or ends); and whether Live
   * was left for another screen (then an arrival by address or link opens the top of Live, not the last Short's place) */
  pf: 'both', away: false };
/* R47: how the last navigation happened ('traverse' = Back or Forward), where the browser says (the Navigation API). Only Back and
 * Forward put Live back at the place he left it when he comes from another screen; an address or a link opens its top. */
const NAV = { type: '' };
try { globalThis.navigation?.addEventListener?.('navigate', (e) => { NAV.type = e.navigationType || ''; }); } catch { /* not offered: the top */ }
/** every reading on the page (the Short's own, and the whole comparison's in "At a glance"), by id: one lookup for the buttons */
const driverById = (id) => (UI.drivers || []).find(x => x.id === id) || (UI.drvAll || []).find(x => x.id === id) || null;
/** "Went out" everywhere on Live: the shared when() (day, date, hour AND minutes, in his time zone), the same words Overview uses */
const wentOut = (iso, doc) => iso ? when(iso, doc) : '';
/** YouTube's daily allowance starts again at midnight Pacific time: the same moment in his own time zone ("2:00 AM, your time") */
function pacificMidnightIn(doc, now = Date.now()) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(now)).map(x => [x.type, Number(x.value)]));
    const at = now + ((24 * 60 - (p.hour * 60 + p.minute)) * 60 - p.second) * 1000;
    return { at: new Date(at).toISOString(), words: when(new Date(at).toISOString(), doc, { weekday: undefined, day: undefined, month: undefined }) };
  } catch { return null; }
}
/** a reason that says "midnight Pacific time" also gives that time in his time zone (said once, never changing the stored reason) */
function inHisZone(doc, s) {
  const t = String(s || ''); if (!/midnight Pacific time/i.test(t) || /your time/i.test(t)) return t;
  const m = pacificMidnightIn(doc); return m ? t.replace(/midnight Pacific time/i, `midnight Pacific time, which is ${m.words} in your time zone`) : t;
}

/* ---------- the header ---------- */
/** R46: the line under Refresh now. ONE rule (live-demo.js refreshLine) read from the workspace's refresh state each time it is
 *  drawn: on open, after his press, after a refresh started from Settings or by the timer. Only an answer that left no refresh
 *  record (the live workspace, not switched on yet; a press refused before anything ran) is the page's own, and only until the
 *  next refresh record or for a minute. */
function saidOf(doc, now = Date.now()) {
  const n = UI.said;
  if (!UI.busy && n && n.tryAt === (doc?.live?.lastTryAt || null) && now - n.at < E.REFRESHED_LINE_MS) return { cls: `lv-said ${n.kind === 'bad' ? 'is-bad' : 'is-ok'}`, html: esc(n.text), text: n.text, until: n.at + E.REFRESHED_LINE_MS };
  const r = E.refreshLine(doc, { now, busy: UI.busy });
  const text = r.kind === 'ok' ? `Refreshed ${relTime(r.at, doc)}.` : r.kind === 'bad' ? inHisZone(doc, r.words) : r.words;
  /* R48: a failure's whole reason is in the state strip right under the facts; the slot under the button says which state it is in
   * a few words, and is read out in full (it was cut off mid-word: "…so nothing ne…") */
  const st = E.freshness(doc, { now }).state, short = r.kind === 'bad' ? (st === 'held' ? 'Not refreshing. The reason is below.' : 'Refresh failed. The reason is below.') : '';
  const words = r.kind === 'ok' ? `Refreshed ${relSpan(r.at, doc)}.` : short ? `<span aria-hidden="true">${esc(short)}</span><span class="sr-only">${esc(text)}</span>` : esc(text);
  return { cls: `lv-said${r.kind === 'bad' ? ' is-bad' : r.kind === 'ok' ? ' is-ok' : ''}`, html: words, text, until: r.until };
}
/** writes the line from saidOf, and draws it again the moment it would go stale (a "just now" a minute old clears).
 *  R47: the line has ONE fixed slot of one line under the button; a long reason is cut short there (the whole of it is in its title,
 *  is read out in full, and is in the state strip under the facts), so the button never moves */
function paintSaid(root, doc) {
  clearTimeout(UI.saidTimer); UI.saidTimer = 0;
  const s = root.querySelector('[data-said]'); if (!s || !doc) return;
  const L = saidOf(doc);
  if (s.className !== L.cls) s.className = L.cls;
  if (s.innerHTML !== L.html) s.innerHTML = L.html;
  if ((s.getAttribute('title') || '') !== (L.text || '')) { if (L.text) s.setAttribute('title', L.text); else s.removeAttribute('title'); }
  if (L.until) UI.saidTimer = setTimeout(() => { if (root.isConnected) paintSaid(root, UI.store?.get?.()); }, Math.max(0, L.until - Date.now()) + 50);
}
/** the state chip: while a refresh runs it says so (never "Up to date" beside "Refreshing…") */
const freshChip = (F) => UI.busy ? chip('Refreshing…', 'info') : chip(STATE_CHIP[F.state] || F.words, F.kind);
/** "Dates covered" for the platform shown: YouTube's last 28 days of day rows; TikTok's account totals are as of a moment, not a range */
function coveredHtml(doc, F, pf) {
  const yt = F.coveredWords ? `${F.coveredWords} (the channel's last 28 days)` : 'No dates yet';
  const a = E.accountTotals(doc, 'tiktok'), tk = a ? `account totals as of ${when(a.fetchedAt, doc)}, not a date range` : 'no account totals yet';
  if (pf === 'youtube') return `${yt}; each Short at its own age below`;
  if (pf === 'tiktok') return `${cap(tk)}; each post at its own age below`;
  return `YouTube Shorts: ${yt}. TikTok: ${tk}. Each video at its own age below`;
}
const H1 = { youtube: 'How your Shorts are doing', tiktok: 'How your TikTok posts are doing', both: 'How your Shorts and TikTok posts are doing' };
/** L4 (Wave 6): on phones and tablets (1023 px and narrower; hidden wider by live.css) a row under the page title that moves focus to
 *  each section's heading (the 'jump' action: no smooth scroll under reduced motion). Not sticky. Only sections on the page are
 *  listed; RICHARD's readings are the open Short's when one is open. */
function jumpHtml(q) {
  const drv = q.video ? 'lv-drv-h' : 'lv-drv-all';
  const items = [['lv-gl-h', 'Numbers'], ['lv-cmp', 'Comparison'], [drv, 'RICHARD\'s readings'], ['lv-xp', 'Experiments'], ['lv-win', 'Posting times']];
  return html`<nav class="lv-jump" aria-label="Jump to a section of Live"><ul>${items.map(([to, label], i) => raw(html`<li><button type="button" class="lv-jump-b" data-act="jump" data-to="${to}" data-k="jump-${to}">${label}</button>${raw(i < items.length - 1 ? '<span class="lv-jump-dot" aria-hidden="true">·</span>' : '')}</li>`))}</ul></nav>`;
}
function headHtml(doc, F, pf, q = {}) {
  const plats = pf === 'both' ? 'YouTube Shorts and TikTok, side by side (never added together)' : PN[pf];
  const L = saidOf(doc);
  return html`<header class="page-head lv-head">
    <div><div class="eyebrow">Live</div><h1>${H1[pf]}</h1>
      <p class="muted">Your ${many(pf)} compared at the same age, RICHARD's reading of why, and the experiments you run.${doc.mode === 'demo' ? ' In the live workspace, Tubeline reads your numbers from YouTube and TikTok; here every number is made up for the sample channel.' : ''}</p><p class="small muted" data-scope>${scopeNote(doc)}</p></div>
    <div class="lv-head-r">
      <div class="lv-head-chips">${raw(F.demo ? demoBadge() : '')}<span data-fresh-chip>${raw(freshChip(F))}</span></div>
      <div class="lv-refresh"><button type="button" class="btn btn-ghost" data-act="refresh" data-k="refresh"${raw(UI.busy ? ' aria-disabled="true" aria-busy="true"' : '')}>${raw(ICONS.clock)}<span data-busy-label>${UI.busy ? 'Refreshing…' : 'Refresh now'}</span></button>
        <div class="lv-said-w"><span class="${L.cls}" role="status" aria-live="polite" data-said${raw(L.text ? ` title="${esc(L.text)}"` : '')}>${raw(L.html)}</span></div></div>
    </div>
  </header>
  ${raw(jumpHtml(q))}
  <dl class="lv-facts card" aria-label="Where these numbers come from">
    <div><dt>Source</dt><dd>${F.sourceWords || 'No numbers yet'}</dd></div>
    <div><dt>Platform</dt><dd>${plats}</dd></div>
    <div><dt>Dates covered</dt><dd>${coveredHtml(doc, F, pf)}</dd></div>
    <div><dt>Last successful refresh</dt><dd>${raw(F.lastOkAt ? `${esc(when(F.lastOkAt, doc))} (${relSpan(F.lastOkAt, doc)})` : 'Never')}</dd></div>
  </dl>
  <div class="lv-state-w" data-k="state-w">${raw(stateNote(doc, F, pf))}</div>`;   // R46: one fixed slot, so a note coming or going never shifts the elements after it (the repaint matches them one by one)
}
/** R46: on the TikTok-only screen, a stop caused on YouTube's side (its sign-in, its answer, its daily allowance) is explained: one
 *  refresh reads both platforms, so the TikTok numbers wait too. True of the demo's refresh (refreshLive moves both or neither). */
function ytCause(F) { return !!F.problem || F.hold?.provider === 'youtube' || /YouTube/.test(String(F.reason || F.words || '')); }
const ONE_RUN = 'Tubeline refreshes your YouTube and TikTok numbers in one run, so while that run stops on YouTube\'s side, your TikTok numbers are not refreshed either. Nothing is wrong on TikTok\'s side.';
/** Why the state is not "Up to date", and the one thing to do about it. R46: when a refresh clears it, "Up to date now" takes its
 *  place at the same height until he hides it, so the page below does not jump. */
/* R47: the state strip is ALWAYS there, in one place under the facts, one height at a width: "Up to date" says when the numbers are
 * from and when they refresh; a problem says why, in the same place. So a refresh that fails never pushes the page down, and one
 * that works never pulls it up. While a refresh runs it says so first ("Checking again now"), in step with the chip and the button,
 * never "The last refresh failed." alone beside "Refreshing…". Its words come from freshness() and the busy state only. */
function stateNote(doc, F, pf = 'both', { example = false } = {}) {
  const busy = !example && UI.busy, okAt = F.lastOkAt ? when(F.lastOkAt, doc) : '';
  const minH = UI.noteH && !example ? ` style="min-height:${UI.noteH}px"` : '';
  if (F.state === 'ok') {
    const head = busy ? 'Refreshing now.' : UI.hadNote ? 'Up to date again.' : 'Up to date.';
    const from = okAt ? `The numbers below are from the refresh at ${okAt}${busy ? ' and stay as they are until this one finishes' : ''}.` : '';
    const when5 = doc.mode === 'demo' ? ' Live re-reads the demo numbers when it opens, and every 5 minutes while the workspace is open on your screen.' : '';
    return html`<div class="note lv-state is-ok${busy ? ' is-busy' : ''}" data-k="state"${raw(minH)}>${raw(busy ? ICONS.clock : ICONS.check)}<div class="lv-state-t"><p><strong>${head}</strong> ${from}${when5}</p></div></div>`;
  }
  const prob = F.problem && PROBLEM_WORDS[F.problem];
  /* a sign-in or connection problem is fixed where sign-ins live (Settings, Connections); a problem tried in the demo can also be put back */
  /* R45: an expired sign-in says what to do in plain words ("Sign in to YouTube again") and goes where sign-ins live */
  const expired = F.hold?.status === 'expired' || F.problem === 'signin_expired';
  const act = [F.hold || expired ? html`<a class="btn btn-primary btn-sm" href="#/settings/connections" data-k="fix-conn">${expired ? `Sign in to ${F.hold?.name || 'YouTube'} again` : 'Open Settings, Connections'}</a>` : '',
    prob ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="put-back" data-problem="${F.problem}" data-k="put-back-note">${prob[2]} (demo)</button>` : ''].filter(Boolean).join('');
  const head = busy ? (F.state === 'stale' || F.state === 'pending' ? 'Refreshing now.' : 'Checking again now.') : { stale: 'Out of date.', held: 'Not refreshing.', failed: 'The last refresh failed.', pending: 'Refreshing.' }[F.state] || '';
  const why = inHisZone(doc, F.reason || F.words), whyS = `${cap(why)}${/[.!?]$/.test(why) ? '' : '.'}`;
  const lead = busy ? { failed: 'The last refresh failed: ', held: 'It was not refreshing: ' }[F.state] || '' : '';
  const body = busy && (F.state === 'stale' || F.state === 'pending') ? '' : F.state === 'stale' && !F.reason ? `There has been no successful refresh for more than a day.${busy ? '' : ' Press Refresh now to try again.'}` : `${lead ? lead + (/^(YouTube|TikTok|RICHARD|I\b)/.test(whyS) ? whyS : lower(whyS)) : whyS}${expired && !busy ? ' Sign-ins are in Settings, Connections.' : ''}`;
  const tk = pf === 'tiktok' && ytCause(F) ? ` ${ONE_RUN}` : '';
  return html`<div class="note warn lv-state${busy ? ' is-busy' : ''}${example ? ' is-ex' : ''}" data-k="${example ? 'state-ex' : 'state'}"${raw(minH)}>${raw(busy ? ICONS.clock : ICONS.alert)}<div class="lv-state-t"><p><strong>${head}</strong> ${body}${tk}${okAt ? ` The numbers below are from the last successful refresh, ${okAt}.` : ''}</p></div>
    ${raw(act ? `<div class="lv-state-a row-flex">${act}</div>` : '')}</div>`;
}
/** R47: the strip alone, redrawn when a refresh starts or ends (showBusy), in place (morph), so the chip, the button, the line under it
 *  and the strip always say the same thing at the same moment */
function paintState(root) {
  const slot = root.querySelector('[data-k="state-w"]'), d = UI.store?.get?.(); if (!slot || !d) return;
  const t = document.createElement('div'); t.innerHTML = stateNote(d, E.freshness(d), UI.pf);
  morphKids(slot, t);
}

/* ---------- the platform switch ---------- */
function switchHtml(q, pf) {
  const opt = (k, label) => html`<a class="lv-seg-o" href="${qsOf(q, { platform: k === 'both' ? '' : k, video: '' })}" data-nav="replace" data-k="pf-${k}"${raw(pf === k ? ' aria-current="true"' : '')}>${label}</a>`;
  /* R45: the three links are one labelled group ("Platform"), and the label is on screen too */
  return html`<nav class="lv-switch" aria-labelledby="lv-pf-l">
    <div class="lv-seg-row"><span class="lv-seg-l" id="lv-pf-l">Platform</span><div class="lv-seg" role="group" aria-labelledby="lv-pf-l">${raw(opt('youtube', 'YouTube Shorts'))}${raw(opt('tiktok', 'TikTok'))}${raw(opt('both', 'Side by side'))}</div></div>
    <p class="small faint">${pf === 'both' ? `${E.COMBINE_REFUSED} ${E.COMBINE_NOTE.replace(/^This adds two different kinds of view count: /, '')}`
      : `Showing your ${pf === 'tiktok' ? 'TikTok posts' : 'YouTube Shorts'} only. Choose Side by side to see YouTube Shorts and TikTok next to each other.`}</p></nav>`;   // R47: the "never added together" line only where both are shown
}

/* ---------- channel cards ---------- */
function notList(p, keys) {
  return html`<div class="lv-not"><h4>Not shown, and why</h4><ul>${keys.map(k => { const m = info(p, k); return raw(html`<li><span>${m.label}</span><span class="faint">${m.why}</span></li>`); })}</ul></div>`;
}
const prevWords = (m, k) => E.changeVsPrev(m, k).words;
/** the channel's audience age groups (YouTube, last 28 days): shares of signed-in viewers, never counts, never estimated */
function audienceHtml(doc) {
  const a = E.audienceOf(doc), lab = info('youtube', 'ageGroups').label;
  if (a.state !== 'ok') return html`<div class="lv-aud"><h4>${lab}</h4><p class="small faint">${a.words}. ${a.why}.</p></div>`;
  const max = Math.max(1, ...a.rows.map(r => r.pct));
  return html`<div class="lv-aud"><h4>${lab}</h4>
    <p class="lv-src">${a.sourceWords} · YouTube Shorts · the whole channel, ${a.words} (last 28 days) · shares of signed-in viewers, not counts</p>
    <table class="lv-aud-t"><caption class="sr-only">${lab}, ${a.words}: share of signed-in viewers in each age group</caption>
      <thead class="sr-only"><tr><th scope="col">Age group</th><th scope="col">Share of signed-in viewers</th></tr></thead>
      <tbody>${a.rows.map(r => raw(html`<tr><th scope="row">${r.label}</th><td><span class="lv-aud-bar" aria-hidden="true"><i style="width:${(r.pct / max * 100).toFixed(1)}%"></i></span><span class="num">${fv(r.pct, 'avgViewPct', 'youtube')}</span></td></tr>`))}</tbody></table>
    <p class="xs faint">${a.why}. ${doc.mode === 'demo' ? 'In the live workspace a small channel may get no age groups at all; then Live says so and shows none.' : ''}</p></div>`;
}
function ytCard(doc) {
  const s = E.channel28(doc, 'youtube');
  if (!s) return html`<article class="card lv-ch"><h3>YouTube Shorts</h3><p class="muted">No channel numbers yet.</p>${raw(notList('youtube', YT_NOT))}</article>`;
  const m = s.metrics || {}, z = E.zoneOf(doc);
  const prevN = m.prevFrom ? (doc.videos || []).filter(v => v.publishedAt && E.ymdIn(v.publishedAt, z) >= m.prevFrom && E.ymdIn(v.publishedAt, z) <= m.prevTo).length : 0;
  return html`<article class="card lv-ch" aria-labelledby="lv-ch-yt"><div class="lv-ch-h"><h3 id="lv-ch-yt">YouTube Shorts</h3>${raw(s.source === 'demo' ? demoBadge() : '')}</div>
    <p class="lv-src">${E.SOURCE_WORDS[s.source] || s.source} · ${s.account || 'your channel'} · YouTube Analytics day rows, ${E.dayWords(s.from)} to ${E.dayWords(s.to)} (last 28 days) · refreshed ${raw(relSpan(s.fetchedAt, doc))}</p>
    <dl class="lv-nums">${YT_CH.filter(k => isNum(m[k])).map(k => { const w = prevWords(m, k); return raw(html`<div><dt>${info('youtube', k).label}</dt><dd class="num">${fv(m[k], k, 'youtube')}</dd>${raw(w ? html`<dd class="xs faint">${w}</dd>` : '')}</div>`); })}</dl>
    ${raw(isNum(m.viewsPrev) && m.prevFrom ? html`<p class="xs faint">The 28 days before were ${E.dayWords(m.prevFrom)} to ${E.dayWords(m.prevTo)}: ${num(m.viewsPrev)} views${prevN ? `, from the ${plural(prevN, 'Short')} that went out then` : ''}.</p>` : '')}
    ${raw(audienceHtml(doc))}
    ${raw(notList('youtube', YT_NOT))}
    ${raw(doc.mode === 'demo' ? html`<details class="lv-how"><summary data-k="yt-how">How YouTube's own numbers differ in the live workspace</summary><ul>${E.LIVE_YOUTUBE_NOTES.map(n => raw(html`<li>${n}</li>`))}</ul><p class="xs faint">The sample numbers here are made up and add up exactly.</p></details>`
      : html`<ul class="lv-how-l xs faint">${E.LIVE_YOUTUBE_NOTES.map(n => raw(html`<li>${n}</li>`))}</ul>`)}</article>`;
}
function tkCard(doc) {
  const a = E.accountTotals(doc, 'tiktok');
  const outs = (doc.videos || []).map(v => E.outOn(doc, v, 'tiktok')).filter(Boolean), priv = outs.filter(o => o.private).length;
  if (!a) return html`<article class="card lv-ch"><h3>TikTok</h3><p class="muted">No TikTok numbers yet.</p>${raw(notList('tiktok', TK_NOT))}</article>`;
  const m = a.metrics || {};
  return html`<article class="card lv-ch" aria-labelledby="lv-ch-tk"><div class="lv-ch-h"><h3 id="lv-ch-tk">TikTok</h3>${raw(a.source === 'demo' ? demoBadge() : '')}</div>
    <p class="lv-src">${E.SOURCE_WORDS[a.source] || a.source} · ${a.account || 'your account'} · the account's own totals as of ${when(a.fetchedAt, doc)} · refreshed ${raw(relSpan(a.fetchedAt, doc))}</p>
    <dl class="lv-nums">${isNum(m.followers) ? raw(html`<div><dt>${info('tiktok', 'followers').label}</dt><dd class="num">${num(m.followers)}</dd></div>`) : ''}${isNum(m.likes) ? raw(html`<div><dt>${info('tiktok', 'accountLikes').label}</dt><dd class="num">${num(m.likes)}</dd></div>`) : ''}
      <div><dt>Posts with numbers</dt><dd class="num">${outs.length - priv} of ${outs.length}</dd>${raw(priv ? html`<dd class="xs faint">${plural(priv, 'post is', 'posts are')} “Only you”: TikTok shares numbers only for public posts</dd>` : '')}</div></dl>
    <p class="xs faint">Views, likes, comments and shares come per public post, in the comparison above. Followers and likes are TikTok's totals for the account, not added up by Tubeline.</p>
    ${raw(notList('tiktok', TK_NOT))}</article>`;
}
function cardsHtml(doc, pf) {
  const list = pf === 'both' ? [ytCard(doc), tkCard(doc)] : [pf === 'tiktok' ? tkCard(doc) : ytCard(doc)];
  return html`<section class="sec lv-rv" data-rv="cards" aria-labelledby="lv-cards"><div class="sec-h"><div><h2 id="lv-cards">${pf === 'tiktok' ? 'Account' : pf === 'youtube' ? 'Channel' : 'Channel and account'} totals</h2>
    <div class="sub">Only the numbers each platform gives Tubeline. The ones it does not give are listed with the reason, never guessed.</div></div></div>
    <div class="lv-chs${pf === 'both' ? ' is-two' : ''}">${raw(list.join(''))}</div></section>`;
}

/* ---------- the equal-age comparison ---------- */
/* R48: the kinds to choose between come from the engine (kindChoices: real format names, "Kind not known" last), never a take's plan */
const kindsOf = (doc, pf) => E.kindChoices(doc, { pf });
function compareOf(doc, q, p) {
  const age = ageOf(q), { metric, note } = metricFor(q, p);
  const c = E.equalAge(doc, { platform: p, age, band: q.band || '', format: q.kind || '', metric });
  return { ...c, rows: named(doc, c.rows), note, metricLabel: info(p, metric).label };
}
/** R48: the engine's rows, each named by its one name on Live (nameOf), so the chart, the table, its sort and At a glance agree */
const named = (doc, rows) => (rows || []).map(r => ({ ...r, title: titleOf(doc, r.videoId) || r.title }));
function sortRows(rows, q) {
  const dir = q.dir === 'asc' ? 1 : -1, k = q.sort || 'value';
  const val = (r) => k === 'title' ? String(r.title || '').toLowerCase() : k === 'date' ? Date.parse(r.postedAt || '') || 0 : k === 'length' ? Number(r.lengthSec) || 0 : k === 'kind' ? E.kindWords(r.kind).toLowerCase() : (r.state === 'ok' ? r.value : null);
  return [...rows].sort((a, b) => { const x = val(a), y = val(b); if (x === y) return 0; if (x === null) return 1; if (y === null) return -1; return x > y ? dir : -dir; });
}
function controlsHtml(doc, q, pf) {
  const age = ageOf(q), p = mainP(pf), kinds = kindsOf(doc, pf);
  const ms = metricsAt(p, age).map(m => [m.key, m.label]), { metric } = metricFor(q, p);
  /* R45: each choice is named by its label only (aria-labelledby); a hint is its description, not part of its name */
  const sel = (name, label, opts, cur, hint = '') => html`<div class="lv-ctl"><span id="lv-c-${name}">${label}</span><select class="input" name="${name}" data-k="ctl-${name}" aria-labelledby="lv-c-${name}"${raw(hint ? ` aria-describedby="lv-c-${name}-h"` : '')}>${opts.map(([v, t]) => raw(html`<option value="${v}"${raw(v === cur ? ' selected' : '')}>${t}</option>`))}</select>${raw(hint ? html`<span class="xs faint" id="lv-c-${name}-h">${hint}</span>` : '')}</div>`;
  /* a choice with one value filters nothing: it is said, not offered (unless the address already narrows by it, so it can be undone) */
  const cur = kinds.list.some(k => k.id === q.kind) ? [] : q.kind ? [{ id: q.kind, words: E.kindWords(q.kind), n: 0 }] : [];
  const kindCtl = kinds.offer || q.kind ? sel('kind', 'Kind of video', [['', 'Any kind'], ...[...kinds.list, ...cur].map(k => [k.id, k.words])], q.kind || '', doc.mode === 'demo' ? 'Kinds made up for the sample channel. A take has the kind of the script it was made from.' : 'A take has the kind of the script it was made from.')
    : html`<div class="lv-ctl"><span>Kind of video</span><p class="xs faint lv-ctl-n">${kinds.list.length ? `All your ${many(pf)} so far are ${kinds.list[0].id === E.KIND_UNKNOWN ? 'of a kind Tubeline cannot tell' : `one kind (${kinds.list[0].words})`}, so there is nothing to choose between yet.` : `No ${many(pf)} out yet.`}</p></div>`;
  return html`<form class="lv-ctls" data-form="cmp" aria-label="What to compare">
    ${raw(sel('age', 'Age', AGES.map(a => [a, E.AGE_LABELS[a]]), age))}
    ${raw(sel('band', 'Length', [['', 'Any length'], ...E.BANDS.map(b => [b.id, cap(b.words)])], q.band || ''))}
    ${raw(kindCtl)}
    ${raw(sel('metric', 'Number', ms, metric, pf === 'both' ? 'Numbers YouTube gives; TikTok shows the same one where it has it.' : ''))}
  </form>
  <p class="xs lv-ctl-said" role="status" data-k="ctl-said">${UI.ctlSaid && UI.ctlSaid.hash === location.hash ? UI.ctlSaid.text : ''}</p>`;
}
function summaryHtml(c) {
  const priv = c.rows.filter(r => r.state === 'private').length;
  const tail = [c.collecting ? `${count(c.collecting, c.platform, 'is')} still collecting` : '', c.missing ? `${plural(c.missing, 'snapshot is', 'snapshots are')} missing` : '',
    priv ? `${plural(priv, 'post is', 'posts are')} “Only you”` : ''].filter(Boolean);
  const head = c.n === 0 ? 'No numbers to compare yet.' : c.tooFew ? `Too few to compare: n = ${c.n}, and it takes at least 3. The ${many(c.platform)} are listed anyway.` : `${c.words}.`;
  return html`<p class="lv-sum${c.tooFew ? ' is-few' : ''}">${raw(c.tooFew ? chip('Too few to compare', 'warn') : chip(`n = ${c.n}`, 'idle'))}<span>${head}${tail.length ? ` Not counted: ${tail.join('; ')}.` : ''}</span></p>`;
}
/** a row's reason without the words already shown ("Still collecting: not 7 days old yet" after "Still collecting") */
const whyRest = (r) => { const l = ROW_WORDS[r.state] || '', w = String(r.why || ''); return l && w.startsWith(l) ? w.slice(l.length).replace(/^[:\s]+/, '') : w; };
function chartHtml(doc, q, c) {
  const ok = c.rows.filter(r => r.state === 'ok'), max = Math.max(1, ...ok.map(r => r.value));
  /* R48: each bar's name says what its number is ("…recordings?, views at 24 hours: 1,650"), not a bare "…recordings? 1,650" */
  const what = `${lower(c.metricLabel)} ${AT(c.age)}`;
  const rows = sortRows(c.rows, { sort: 'value', dir: 'desc' });
  const mid = isNum(c.middle) && !c.tooFew ? Math.min(100, c.middle / max * 100) : null;
  return html`<figure class="lv-chart" aria-labelledby="lv-chart-${c.platform}">
    <figcaption id="lv-chart-${c.platform}" class="xs faint">Chart: ${PN[c.platform]}, ${lower(c.metricLabel)} ${AT(c.age)}, one bar per ${one(c.platform)}, highest first.${mid != null ? ' The upright line marks the middle value.' : ''} Choose a ${one(c.platform)} to open it.</figcaption>
    <ol class="lv-bars"${raw(mid != null ? ` style="--mid:${mid.toFixed(2)}%"` : '')}>${rows.map(r => {
      const w = r.state === 'ok' ? Math.max(1.5, r.value / max * 100) : 0, sel = q.video === r.videoId;
      return raw(html`<li class="lv-bar is-${r.state}${sel ? ' is-sel' : ''}" data-vid="${r.videoId}">
        <a href="${qsOf(q, { video: r.videoId, xp: '' })}" data-k="bar-${c.platform}-${r.videoId}" data-open${raw(sel ? ' aria-current="true"' : '')}>
          <span class="lv-bar-t">${rowTitle(doc, r)}</span><span class="sr-only">, ${what}:</span>
          <span class="lv-bar-track" aria-hidden="true"><i style="width:${w.toFixed(2)}%"></i></span>
          <span class="lv-bar-v num">${r.state === 'ok' ? fv(r.value, c.metric, c.platform) : ROW_WORDS[r.state] || r.state}${raw(r.state !== 'ok' && whyRest(r) ? html`<span class="sr-only">: ${whyRest(r)}</span>` : '')}</span></a></li>`); })}</ol>
  </figure>`;
}
/** a row against the comparison's middle: the table and "At a glance" say it with these words */
function vsWords(r, c) {
  if (r.state !== 'ok' || !isNum(c.middle) || c.tooFew) return '';
  return r.value === c.middle ? 'At the middle' : r.value > c.middle ? `Above, by ${fv(r.value - c.middle, c.metric, c.platform)}` : `Below, by ${fv(c.middle - r.value, c.metric, c.platform)}`;
}
function tableHtml(doc, q, c) {
  const rows = sortRows(c.rows, q), cur = q.sort || 'value', asc = q.dir === 'asc', p = c.platform, U = cap(one(p));
  const th = (k, label, cls = '') => html`<th scope="col" class="${cls}" aria-sort="${cur === k ? (asc ? 'ascending' : 'descending') : 'none'}"><a href="${qsOf(q, { sort: k === 'value' ? '' : k, dir: cur === k && !asc ? 'asc' : '' })}" data-nav="replace" data-k="sort-${p}-${k}">${label}${raw(cur === k ? `<span aria-hidden="true"> ${asc ? '↑' : '↓'}</span>` : '')}</a></th>`;
  const vLabel = `${c.metricLabel} ${AT(c.age)}`;
  return html`<div class="lv-tbl-w"><table class="lv-tbl">
    <caption class="sr-only">${PN[p]}: ${vLabel}. Choose a column heading to sort.</caption>
    <thead><tr>${raw(th('title', U, 'is-t'))}${raw(th('date', 'Went out'))}${raw(th('length', 'Length'))}${raw(th('kind', 'Kind'))}<th scope="col">Opens with</th>${raw(th('value', vLabel, 'is-n'))}<th scope="col" class="is-n">Against the middle</th></tr></thead>
    <tbody>${rows.map(r => { const sel = q.video === r.videoId, vs = vsWords(r, c) || '—';
      return raw(html`<tr class="is-${r.state}${sel ? ' is-sel' : ''}" data-vid="${r.videoId}">
        <th scope="row" data-l="${U}" class="is-t"><a href="${qsOf(q, { video: r.videoId, xp: '' })}" data-k="row-${p}-${r.videoId}" data-open${raw(sel ? ' aria-current="true"' : '')}>${rowTitle(doc, r)}</a></th>
        <td data-l="Went out" class="is-d">${wentOut(r.postedAt, doc) || '—'}</td>
        <td data-l="Length">${r.lengthSec ? r.lengthSec + ' s' : '—'}</td>
        <td data-l="Kind" class="is-k">${E.kindWords(r.kind)}</td>
        <td data-l="Opens with">${r.hook === 'question' ? 'A question' : r.hook === 'statement' ? 'A statement' : '—'}</td>
        <td data-l="${vLabel}" class="is-n num">${r.state === 'ok' ? fv(r.value, c.metric, p) : raw(missHtml(r))}</td>
        <td data-l="Against the middle" class="is-n">${vs}</td></tr>`); })}</tbody></table></div>`;
}
function compareBlock(doc, q, p, many) {
  const c = compareOf(doc, q, p);
  const head = many ? html`<h3>${PN[p]}</h3>` : '';
  const src = html`<p class="lv-src">${c.sourceWords?.length ? c.sourceWords.join(', ') : (doc.mode === 'demo' ? E.SOURCE_WORDS.demo : '')} · ${PN[p]} · ${info(p, c.metric).why}${c.wentOutWords ? ` · ${c.n && c.n < c.rows.length ? `the ${c.n} counted ${c.wentOutWords}` : c.wentOutWords}` : ''}${q.band ? ` · ${E.BANDS.find(b => b.id === q.band)?.words || ''}` : ''}${c.kindWords ? ` · ${c.format === E.KIND_UNKNOWN ? 'kind not known' : c.kindWords}` : ''}</p>`;
  if (!c.rows.length) return html`<div class="lv-cmp card" data-platform="${p}">${raw(head)}${raw(src)}<p class="muted">No ${PN[p]} posts match these choices.</p></div>`;
  const off = !info(p, c.metric).available || !(info(p, c.metric).ages || []).includes(c.age);
  return html`<div class="lv-cmp card" data-platform="${p}">
    <div class="lv-cmp-h">${raw(head)}${raw(src)}</div>
    ${raw(c.note ? html`<p class="small faint">${c.note}</p>` : '')}
    ${raw(off ? html`<p class="muted">${c.words}</p>` : summaryHtml(c) + chartHtml(doc, q, c))}
    <details class="lv-tbl-d" data-tbl="${p}"${raw(UI.tblOpen[p] || q.sort ? ' open' : '')}><summary data-k="tbl-${p}">The same numbers as a table</summary>${raw(tableHtml(doc, q, c))}</details>
  </div>`;
}
function compareHtml(doc, q, pf) {
  const plats = pf === 'both' ? ['youtube', 'tiktok'] : [pf];
  return html`<section class="sec lv-rv" data-rv="cmp" aria-labelledby="lv-cmp" id="lv-cmp-sec"><div class="sec-h"><div><h2 id="lv-cmp" tabindex="-1">Compare your ${many(pf)} at the same age</h2>
    <div class="sub">One platform and one age; narrow it by length or kind if you like. A missed snapshot stays missing, never filled in. Open a ${one(pf)} to see why it may have done as it did.</div></div></div>
    ${raw(controlsHtml(doc, q, pf))}
    ${raw(plats.map(p => compareBlock(doc, q, p, plats.length > 1)).join(''))}
  </section>`;
}

/* ---------- RICHARD's drivers ---------- */
const domId = (s) => 'ev-' + String(s).replace(/[^\w-]/g, '_');
/** a reading in a few words, for the names of its buttons: "videos that open with a question, views at 24 hours" */
const driverAbout = (d) => `${many(d.platform)} that ${d.best?.words || d.change?.to || ''}, ${lower(info(d.platform, d.metric).label)} ${AT(d.age)}`;
/** R46: whether "Stage a metadata edit" can test this reading on this Short, which is out on YouTube Shorts: {show, ok, why}.
 *  First the engine's own answer (drivers().stage: not a field a Short that is out can change; it already has the trait, as
 *  "Why static electricity..." already opens with a question). Then the age: a change made now cannot show in a number at an age
 *  that is already over (its views at 1 hour, 12 days later). The age rule is asked of the engine as a lead request. */
function stageOf(doc, d, v) {
  const out = v && E.outOn(doc, v, 'youtube');
  if (!out || d.platform !== 'youtube') return { show: false, ok: false, why: '' };
  const s = d.stage || { ok: false, why: '' };
  if (!s.ok) return { show: !!s.why, ok: false, why: s.why };
  const r = E.numberAt(doc, v, { platform: 'youtube', age: d.age, metric: d.metric });
  if (r.state === 'collecting') return { show: true, ok: true, why: '' };
  return { show: true, ok: false, why: `It went out ${relTime(out.at, doc)}, so ${firstOver(d.age)}: a change made now cannot show in its ${lower(info('youtube', d.metric).label)} ${AT(d.age)}. Try this reading on an upcoming Short with Create experiment.` };
}
/** R49: when no reading at the age shown can be tried on this Short with a drafted edit, another age where one can (the same rules:
 *  the engine's drivers() for that age and stageOf), so "Stage a metadata edit" can be found from the default view: {age, d} or null.
 *  Only for a Short out on YouTube Shorts, and only when the address's platform reads it there. Pure. */
function stageElsewhere(doc, q, v, age) {
  if (!v || !E.outOn(doc, v, 'youtube')) return null;
  for (const a of AGES) {
    if (a === age) continue;
    const fo = E.liveFocus(doc, { ...q, age: a }); if (fo.videoPlatform !== 'youtube') continue;
    const d = E.drivers(doc, { videoId: v.id, platform: 'youtube', age: a, metric: fo.metric }).find(x => STAGE_FROM.includes(x.change.field) && stageOf(doc, x, v).ok);
    if (d) return { age: a, d, metric: fo.metric };
  }
  return null;
}
/** R47: a reading at a glance: what did better, the two middles it compares in large figures with their n, and the evidence chip; the
 *  engine's own numbers (drivers(): best and others), the same ones its sentence gives. Used by the readings and by At a glance. */
const groupNoun = (p) => p === 'tiktok' ? 'TikTok posts' : p === 'youtube' ? 'Shorts' : 'videos';
function drvTop(d, { h = 'h4' } = {}) {
  const p = d.platform, ml = lower(info(p, d.metric).label), f = (x) => fv(x, d.metric, p);
  return html`<div class="lv-drv-h"><${raw(h)} class="lv-drv-t">Your ${groupNoun(p)} that ${d.best.words} did better</${raw(h)}>${raw(chip(cap(d.strength) + ' evidence', d.strength === 'moderate' ? 'info' : 'idle'))}</div>
    <div class="lv-vs" role="group" aria-label="${`Middle ${ml} ${AT(d.age)}: ${f(d.best.middle)} for these (n = ${d.best.n}), against ${f(d.others.middle)} for the others (n = ${d.others.n})`}">
      <div class="lv-vs-c"><span class="lv-vs-v num" aria-hidden="true">${f(d.best.middle)}</span><span class="lv-vs-l" aria-hidden="true">these ${groupNoun(p)} · n = ${d.best.n}</span></div>
      <span class="lv-vs-x" aria-hidden="true">against</span>
      <div class="lv-vs-c is-2"><span class="lv-vs-v num" aria-hidden="true">${f(d.others.middle)}</span><span class="lv-vs-l" aria-hidden="true">the others · n = ${d.others.n}</span></div></div>
    <p class="xs faint">Middle ${ml} ${AT(d.age)} on ${PN[p]}. ${cap(d.strengthWords)}.</p>`;
}
/** R48: a reading's change in two lines, nothing reworded: what to do (the engine's change), then how it is measured (", then compare
 *  …" in its own words), so a card is not one dense paragraph */
function changeParts(words, lead = '') {
  const w = String(words || ''), i = w.indexOf(', then compare');
  if (i < 0) return html`<p class="lv-chg">${raw(lead)}${w}</p>`;
  return html`<p class="lv-chg">${raw(lead)}${w.slice(0, i)}.</p><p class="xs faint lv-chg-m">Then ${w.slice(i + 7)}</p>`;
}
function driverHtml(doc, d, v, i = 0) {
  const on = UI.hl === d.id, best = d.supports.filter(s => s.side === 'best'), rest = d.supports.filter(s => s.side !== 'best');
  const st = stageOf(doc, d, v), canStage = st.ok && STAGE_FROM.includes(d.change.field);
  const about = driverAbout(d);   // R45: every button says which reading it belongs to, so a list of buttons is never five alike
  /* R49: each group highest first (it listed them by date, so a group that "did better" could open with its weakest Short) */
  const evList = (list, label) => list.length ? html`<li class="lv-ev-g">${label} (n = ${list.length}), highest first</li>${[...list].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity)).map(s => raw(html`<li data-vid="${s.videoId}"><span>${titleOf(doc, s.videoId)}</span><span class="num">${fv(s.value, s.metric, s.platform)}</span></li>`))}` : '';
  return html`<li class="lv-drv${on ? ' is-on' : ''}" data-drv="${d.id}">
    ${raw(drvTop(d))}
    ${raw(d.forVideo ? html`<p class="small">${d.forVideo}</p>` : '')}
    <div class="lv-ev"><button type="button" class="btn btn-ghost btn-sm lv-ev-b" data-act="hl" data-drv-id="${d.id}" aria-expanded="${on ? 'true' : 'false'}" aria-controls="${domId(d.id)}" data-k="hl-${d.id}" aria-label="${on ? 'Hide the numbers' : `Show the ${plural(d.supports.length, 'number')} it rests on`}: ${about}">${on ? 'Hide the numbers' : `Show the ${plural(d.supports.length, 'number')} it rests on`}</button>
      <ul class="lv-ev-l" id="${domId(d.id)}"${raw(on ? '' : ' hidden')}>${raw(evList(best, `In the group: ${many(d.platform)} that ${d.change.to}`))}${raw(evList(rest, 'Compared with: the others'))}</ul>
      ${raw(on ? html`<p class="xs faint">Marked in the ${PN[d.platform]} comparison above: “In the group” and “Compared with”.</p>` : '')}</div>
    ${raw(d.alternatives.length ? html`<details class="lv-alt"><summary data-k="alt-${d.id}">Other explanations (${d.alternatives.length})</summary><ul>${d.alternatives.map(a => raw(html`<li>${a}</li>`))}</ul></details>` : '')}
    <div class="lv-test"><h5>One change to test: the ${changeThing(d)}</h5>${raw(changeParts(d.change.words))}
      <div class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="xp" data-drv-id="${d.id}" data-k="xp-${d.id}" aria-label="Create experiment: ${about}">Create experiment</button>
        ${raw(canStage ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="stage" data-drv-id="${d.id}" data-k="stage-${d.id}" aria-label="Stage a metadata edit: ${about}">Stage a metadata edit</button>` : '')}</div>
      ${raw(st.show && !canStage && st.why && STAGE_FROM.includes(d.change.field) ? html`<p class="xs faint">No metadata edit for this ${one(d.platform)}: ${lower(st.why)}</p>` : '')}</div>
  </li>`;
}
function driversHtml(doc, list, v, gaps = []) {
  const lab = E.estimateLabel(doc);
  const g = gaps.length ? html`<details class="lv-gaps"><summary data-k="gaps">What RICHARD could not read (${gaps.length})</summary><ul>${gaps.map(x => raw(html`<li>${oneNoun(x.words)}</li>`))}</ul></details>` : '';
  if (!list.length) return html`<p class="lv-est">${raw(ICONS.richard)}<span>${lab}.</span></p><p class="muted small">RICHARD sees no clear pattern in these numbers yet.</p>${raw(g)}`;
  return html`<p class="lv-est">${raw(ICONS.richard)}<span>${lab}. A pattern in a few videos can be chance.</span></p><ol class="lv-drvs">${list.map((d, i) => raw(driverHtml(doc, d, v, i)))}</ol>${raw(g)}`;
}

/* ---------- a Short's detail ---------- */
function snapsHtml(doc, v, p) {
  const keys = p === 'tiktok' ? ['views', 'likes', 'comments', 'shares'] : ['views', 'likes', 'comments'];
  return html`<ul class="lv-snaps">${AGES.map(age => {
    const r = E.numberAt(doc, v, { platform: p, age, metric: 'views' });
    if (r.state !== 'ok') return raw(html`<li class="is-${r.state}"><span class="lv-snap-a">${cap(AT(age))}</span><span>${raw(missHtml(r))}</span></li>`);
    const vals = keys.map(k => [k, E.numberAt(doc, v, { platform: p, age, metric: k })]).filter(([, x]) => x.state === 'ok').map(([k, x]) => `${num(x.value)} ${x.value === 1 ? lower(info(p, k).label).replace(/s$/, '') : lower(info(p, k).label)}`);
    return raw(html`<li><span class="lv-snap-a">${cap(AT(age))}</span><span class="num">${vals.join(' · ')}</span><span class="xs faint">taken ${when(r.takenAt, doc)}</span></li>`); })}</ul>`;
}
function velocityHtml(doc, v, p) {
  const r = E.velocity(doc, v.id, p);
  if (!isNum(r.value)) return html`<p class="small"><strong>Views per hour, first 24 hours:</strong> <span class="lv-why">${r.words}</span></p>`;
  return html`<p class="small"><strong>Views per hour, first 24 hours:</strong> <span class="num">${num(r.value)}</span> <span class="faint">(${lower(r.how)}${r.firstHour == null && r.firstHourWhy ? `; the first-hour snapshot: ${lower(r.firstHourWhy)}` : ''})</span></p>`;
}
function sevenHtml(doc, v) {
  const out = E.outOn(doc, v, 'youtube'); if (!out) return '';
  const w = E.sevenDayWindow(out.at, E.zoneOf(doc)), rows = A7.map(k => [k, E.numberAt(doc, v, { platform: 'youtube', age: '7d', metric: k })]);
  const ok = rows.filter(([, r]) => r.state === 'ok'), first = rows[0][1];
  return html`<section class="lv-det-s" aria-labelledby="lv-7d"><h3 id="lv-7d">YouTube Shorts: its first 7 days</h3>
    <p class="lv-src">${E.SOURCE_WORDS[first.source] || (doc.mode === 'demo' ? E.SOURCE_WORDS.demo : 'YouTube Analytics')} · YouTube Analytics day rows · ${w ? w.words : ''} (the day it went out plus the next 6, in your time zone, ${zoneWords(doc)})</p>
    ${raw(ok.length ? html`<dl class="lv-nums is-sm">${ok.map(([k, r]) => raw(html`<div><dt>${info('youtube', k).label}</dt><dd class="num">${fv(r.value, k, 'youtube')}</dd></div>`))}</dl>`
      : html`<p class="small">${raw(missHtml(first))}</p>`)}
    ${raw(notList('youtube', YT_NOT))}</section>`;
}
function detailHtml(doc, q, pf) {
  const v = vidOf(doc, q.video), back = qsOf(q, { video: '' });
  if (!v) return html`<aside class="card lv-det" aria-labelledby="lv-det-h" id="lv-det"><h2 id="lv-det-h" tabindex="-1">Video not found</h2><p class="muted">This video is not in your workspace any more.</p><a class="btn btn-ghost" href="${back}" data-k="det-back">Back to the comparison</a></aside>`;
  const outs = { youtube: E.outOn(doc, v, 'youtube'), tiktok: E.outOn(doc, v, 'tiktok') };
  /* the engine's one reading of the address: the same platform, age and number RICHARD's panel answers about */
  const fo = E.liveFocus(doc, q), on = fo.on, p0 = fo.videoPlatform, age = fo.age, metric = fo.metric;
  const list = E.drivers(doc, { videoId: v.id, platform: p0, age, metric });
  UI.drivers = list;
  const mNote = metricNoteOf(p0, age, q.metric).note, own = on.length ? E.numberAt(doc, v, { platform: p0, age, metric }) : { state: '' };
  const staged = (doc.metaEdits || []).filter(m => m.videoId === v.id && m.status === 'staged');
  const made = (doc.metaEdits || []).filter(m => m.videoId === v.id && m.status === 'confirmed');
  const where = ['youtube', 'tiktok'].filter(p => outs[p]).map(p => `${PN[p]}${outs[p].private ? ' (“Only you”)' : ''}`).join(' and ');
  /* R45: when it went out, per platform, in the same words as the table and Overview (wentOut); a video not out says so plainly */
  const went = ['youtube', 'tiktok'].filter(p => outs[p]?.at);
  const sameAt = went.length === 2 && wentOut(outs.youtube.at, doc) === wentOut(outs.tiktok.at, doc);
  const wentWords = !went.length ? 'Not out yet' : went.length === 1 || sameAt ? `Went out ${wentOut(outs[went[0]].at, doc)} (${relTime(outs[went[0]].at, doc)})${sameAt ? ' on both' : ''}`
    : went.map(p => `${p === 'youtube' ? 'Went out on YouTube Shorts' : 'on TikTok'} ${wentOut(outs[p].at, doc)} (${relTime(outs[p].at, doc)})`).join('; ');   // R49: each with its age, like a single date
  return html`<aside class="card lv-det" aria-labelledby="lv-det-h" id="lv-det">
    <div class="lv-det-top"><a class="btn btn-quiet btn-sm" href="${back}" data-k="det-back">← Back to the comparison</a><div class="row-flex">${raw(on.length ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="ask" data-k="ask-richard">${raw(ICONS.richard)}Ask RICHARD about this ${one(pf)}</button>` : '')}${raw(v.demo ? demoBadge() : '')}</div></div>
    <div class="lv-det-id">${raw(videoCover(v))}<div><h2 id="lv-det-h" tabindex="-1">${nameOf(doc, v)}</h2>${raw(v.title && v.title !== nameOf(doc, v) ? html`<p class="xs faint">Its project in Studio: “${v.title}”</p>` : '')}
      <p class="small faint">${wentWords} · ${E.lengthOf(v) ? E.lengthOf(v) + ' s' : 'length not known'}${where ? ` · ${where}` : ''}</p>
      ${raw(E.hookOf(v) ? html`<p class="small">Opens with: “${E.hookOf(v)}”</p>` : '')}${raw(E.coverTextOf(v) ? html`<p class="small faint">Cover text: “${E.coverTextOf(v)}”</p>` : '')}</div></div>
    ${raw(!on.length ? html`<p class="muted">Not out on ${pf === 'both' ? 'YouTube or TikTok' : PN[pf]}, so there are no numbers here.</p>` : '')}
    ${raw(on.map(p => html`<section class="lv-det-s" aria-labelledby="lv-sn-${p}"><h3 id="lv-sn-${p}">${PN[p]}: Tubeline's snapshots</h3>
      <p class="lv-src">${doc.mode === 'demo' ? E.SOURCE_WORDS.demo : E.SOURCE_WORDS[p === 'tiktok' ? 'tiktok' : 'youtube_data']} · ${PN[p]} · the public counters, taken 1 hour, 24 hours and 7 days after it went out</p>
      ${raw(snapsHtml(doc, v, p))}${raw(velocityHtml(doc, v, p))}${raw(p === 'tiktok' ? notList('tiktok', TK_NOT) : '')}</section>`).join(''))}
    ${raw(on.includes('youtube') ? sevenHtml(doc, v) : '')}
    ${raw(staged.length ? html`<section class="lv-det-s" aria-labelledby="lv-staged"><h3 id="lv-staged">Drafted changes, not sent</h3><ul class="lv-staged">${staged.map(m => raw(html`<li><p><strong>${PN[m.platform]}, the ${META_FIELD_WORDS[m.field] || m.field}:</strong> “${m.from || '(none)'}” → “${m.to || '(none)'}”</p>
      <p class="xs faint">Nothing was sent. Make this change yourself in ${m.platform === 'tiktok' ? 'the TikTok app' : 'YouTube Studio'}, then confirm it here.${m.demo ? ' Demo: there is no real video to change.' : ''}</p>
      <div class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="me-confirm" data-id="${m.id}" data-k="me-c-${m.id}">I made this change</button><button type="button" class="btn btn-quiet btn-sm" data-act="me-drop" data-id="${m.id}" data-k="me-d-${m.id}">Drop it</button></div></li>`))}</ul></section>` : '')}
    ${raw(made.length ? html`<section class="lv-det-s" aria-labelledby="lv-made"><h3 id="lv-made" tabindex="-1" data-k="lv-made">Changes you made by hand</h3><ul class="lv-staged">${made.map(m => raw(html`<li><p><strong>${PN[m.platform]}, the ${META_FIELD_WORDS[m.field] || m.field}:</strong> “${m.from || '(none)'}” → “${m.to || '(none)'}”</p>
      <p class="xs faint">You confirmed it ${when(m.at, doc)}. Numbers taken after that may reflect it; numbers from before cannot.${m.demo ? ' Demo: there is no real video.' : ''}</p></li>`))}</ul></section>` : '')}
    ${raw(on.length ? html`<section class="lv-det-s" aria-labelledby="lv-drv-h"><h3 id="lv-drv-h" tabindex="-1">Why it may have done this (${PN[p0]}, ${lower(info(p0, metric).label)} ${AT(age)}${q.band || q.kind ? `, against all your ${many(p0)} there: the length and kind choices do not narrow this` : ''})</h3>${raw(mNote ? html`<p class="small faint">${mNote}</p>` : '')}${raw(own.state === 'private'
      ? html`<p class="muted small">Nothing for RICHARD to read here: this ${one(p0)} is “Only you”, and ${String(whyRest(own) || 'TikTok shares numbers only for public posts').replace(/\.$/, '')}. With no numbers of its own, there is nothing to explain.</p>`
      : driversHtml(doc, list, v) + stageHintHtml(doc, q, v, list, age))}</section>` : '')}
    ${raw(!went.length ? beforeOutHtml(doc, v) : '')}
  </aside>`;
}
/** R49: under the readings of a Short that is out, when none of them offers "Stage a metadata edit" at this age but one does at another
 *  age: says so, and one press shows that age (the Short stays open, focus goes to that reading's button). Nothing is saved. */
function stageHintHtml(doc, q, v, list, age) {
  if (list.some(d => STAGE_FROM.includes(d.change.field) && stageOf(doc, d, v).ok)) return '';
  const o = stageElsewhere(doc, q, v, age); if (!o) return '';
  const aw = E.AGE_WORDS[o.age] || o.age;
  return html`<div class="note lv-stage-hint" data-k="stage-hint">${raw(ICONS.info)}<div><p class="small">None of the readings ${AT(age)} can be tried on this Short with a drafted edit. ${cap(AT(o.age))}, one can: your Shorts that ${o.d.best.words} did better, and you could draft a change to this Short's ${o.d.change.field === 'hook' ? 'title or cover text' : META_FIELD_WORDS[o.d.change.field] || 'title'} to test it.</p>
    <div class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="stage-age" data-age="${o.age}" data-metric="${q.metric && o.metric !== q.metric ? '' : q.metric || ''}" data-focus="stage-${o.d.id}" data-k="stage-age">Show the readings ${AT(o.age)}</button></div></div></div>`;
}
/** R46: the fields "Draft a change in Studio" can fill in for a Short not sent yet: {fields, platforms} or null when it is fixed on
 *  every platform it goes to (uploaded, scheduled or on its way: a change in Studio would not reach it). A TikTok post has no title. */
function draftableOf(doc, v) {
  if (!v || v.stage === 'published' || v.stage === 'idea') return null;
  const ps = (v.platforms?.length ? v.platforms : ['youtube']).filter(p => !E.fixedOn(doc, v, p));
  if (!ps.length) return null;
  const fields = Object.keys(DRAFT_FIELD_WORDS).filter(f => !(f === 'title' && !ps.includes('youtube')));
  return { fields, platforms: ps };
}
/** R46: a Short that is not out has no numbers, but RICHARD's readings of the others can still be tried on it, before it goes out:
 *  each reading with whether this Short can carry it (experimentFit, the engine's one judge, the same the experiment dialog uses),
 *  "Create experiment for this Short", and "Draft it in Studio" (Studio opens with the words filled in; nothing is saved here). */
function beforeOutHtml(doc, v) {
  const dr = draftableOf(doc, v), T = outTitle(v);
  const reads = (UI.drvAll || []).map(d => ({ d, fit: E.experimentFit(doc, E.xpTrait(d), v, { platform: d.platform }) }));
  const mine = E.experimentsFor(doc, v.id);
  const item = ({ d, fit }) => {
    /* one experiment per reading on a Short: an open one is linked, not made twice */
    const has = mine.find(o => o.x.createdFrom?.driverId === d.id && !['done', 'dropped'].includes(o.view.status));
    if (has) return html`<li class="lv-drv">${raw(drvTop(d))}
      <p class="small">This reading is already being tested on this Short. <a href="${qsOf({}, { xp: has.x.id })}" data-k="bo-has-${d.id}">See the experiment</a></p></li>`;
    const canDraft = !!dr && fit.ok && ['hook', 'cover', 'title', 'description'].includes(d.change.field) && dr.platforms.includes(d.platform);
    return html`<li class="lv-drv">${raw(drvTop(d))}
      <p class="small">${fit.ok ? (fit.words || `“${T}” can carry this change.`) : fit.why}</p>
      ${raw(fit.ok ? html`<div class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="xp" data-drv-id="${d.id}" data-pre="${v.id}" data-k="bo-xp-${d.id}" aria-label="Create experiment for this Short: ${driverAbout(d)}">Create experiment for this Short</button>${raw(canDraft ? html`<button type="button" class="btn btn-quiet btn-sm" data-act="draft" data-drv-id="${d.id}" data-field="${d.change.field}" data-k="bo-dr-${d.id}" aria-label="Draft it in Studio: ${driverAbout(d)}">Draft it in Studio</button>` : '')}</div>` : '')}</li>`;
  };
  return html`<section class="lv-det-s" aria-labelledby="lv-bo-h"><h3 id="lv-bo-h" tabindex="-1">Before it goes out</h3>
    ${raw(dr ? html`<p class="small">It has no numbers yet. You can still change its words in Studio, or try one of RICHARD's readings of your other Shorts on it.</p>
      <div class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="draft" data-k="bo-draft">Draft a change in Studio</button></div>
      <p class="xs faint">Opens Studio with your words filled in as a suggestion for its ${dr.fields.map(f => DRAFT_FIELD_WORDS[f]).join(', ').replace(/, ([^,]*)$/, ' or $1')}. Nothing is saved until you press Make these changes there.</p>`
      /* R49: one statement, not "you can still change its words" followed by "a change would not reach it" */
      : html`<p class="small">It has no numbers yet, and it is already uploaded, scheduled or on its way everywhere it goes, so a change in Studio would not reach it. ${reads.length ? 'Below, each of RICHARD\'s readings of your other Shorts says whether it can still be tried on this one.' : ''}</p>`)}
    ${raw(reads.length ? html`<p class="lv-est">${raw(ICONS.richard)}<span>${E.estimateLabel(doc)}. A pattern in a few videos can be chance.</span></p><ul class="lv-drvs">${reads.map(o => raw(item(o)))}</ul>`
      : html`<p class="small faint">RICHARD sees no clear pattern in your other videos yet, so there is nothing to try on it from here.</p>`)}
  </section>`;
}

/* ---------- experiments ---------- */
/** An experiment about how a Short opens or reads (hook, cover text, title or description) whose upcoming Short is not out on its
 *  platform yet: {field (the one to start with), fields, video} for "Draft it in Studio", else null.
 *  A hook lives in the script, so it starts with the title, which can carry the same question. A TikTok post has no title. */
function upcomingOf(doc, x) {
  if (!['hook', 'cover', 'title', 'description'].includes(x.change.field) || !x.videoId) return null;
  /* R46: a Short with no takes yet can have words suggested too: Studio shows them, and they go into Request changes once takes exist */
  const p = x.platform || 'youtube', v = vidOf(doc, x.videoId); if (!v || v.stage === 'published' || E.fixedOn(doc, v, p)) return null;
  const fields = Object.keys(DRAFT_FIELD_WORDS).filter(f => !(p === 'tiktok' && f === 'title'));
  const field = fields.includes(x.change.field) ? x.change.field : fields[0];
  return { field, fields, video: v };
}
/** R47: an experiment's result words (experimentView) in two parts, nothing reworded: the result itself, and what else it may come
 *  from ("It may come from the change, or from something else: ..."), which is one press away */
function resultParts(words) {
  const w = String(words || ''), cut = w.indexOf(' It may come from the change');
  return cut > 0 ? { lead: w.slice(0, cut), rest: w.slice(cut + 1) } : { lead: w, rest: '' };
}
/** R48: an experiment he moved with "Try it on the next Short" (engine tryOnNext: it creates the same idea for his next Short, then
 *  marks this one dropped, both by his one press) is not one he dropped: the experiment that took its place, or null. Read from the
 *  two records tryOnNext writes (same reading, same measure, the new one created in the same moment this one was dropped); the
 *  workspace keeps no "moved" mark of its own (asked of the lead: the engine and the activity line should own it). Pure. */
function movedOf(doc, x) {
  if (x?.status !== 'dropped' || !x.videoId) return null;
  const at = Date.parse(x.updatedAt || ''); if (!Number.isFinite(at)) return null;
  const same = (n) => (x.createdFrom?.driverId ? n.createdFrom?.driverId === x.createdFrom.driverId : n.hypothesis === E.ideaWords(x.hypothesis));
  return (doc.experiments || []).find(n => n.id !== x.id && same(n) && n.metric === x.metric && n.age === x.age && n.platform === x.platform
    && n.createdAt >= x.createdAt && Math.abs(Date.parse(n.createdAt) - at) < 5e3) || null;
}
const MOVED_WORDS = 'Moved to your next Short: it could not run on this one, so it has no result. Nothing on any video changed.';
function experimentsHtml(doc, q) {
  const list = [...(doc.experiments || [])].sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
  return html`<section class="sec lv-rv" data-rv="xp" aria-labelledby="lv-xp"><div class="sec-h"><div><h2 id="lv-xp" tabindex="-1">Experiments</h2>
    <div class="sub">One change on an upcoming Short, measured at one age against your earlier Shorts without that change. Results are said in plain words, never as certain.</div></div></div>
    ${raw(list.length ? html`<ul class="lv-xps">${list.map(x => { const xv = E.experimentView(doc, x), mv = movedOf(doc, x), [w, k] = mv ? ['Moved to your next Short', 'idle'] : xv.chip, sel = q.xp === x.id, up = upcomingOf(doc, x);
      return raw(html`<li class="card lv-xp${sel ? ' is-sel' : ''}" id="xp-${x.id}" tabindex="-1" data-k="xp-item-${x.id}">
        <div class="lv-xp-h"><h3>${xv.title}</h3><div class="row-flex">${raw(x.demo ? demoBadge() : '')}${raw(chip(w, k))}</div></div>
        ${raw(mv ? html`<p class="lv-xp-r">${MOVED_WORDS}</p><p class="small"><a href="${qsOf(q, { xp: mv.id, video: '' })}" data-nav="replace" data-xp="${mv.id}" data-k="xp-moved-${x.id}">See the experiment for your next Short</a></p>`
          : ((rp) => html`<p class="lv-xp-r">${rp.lead}${xv.detail ? ` ${xv.detail}` : ''}</p>${raw(rp.rest ? html`<details class="lv-alt"><summary data-k="xp-why-${x.id}">It may not be the change</summary><p class="small">${rp.rest}</p></details>` : '')}`)(resultParts(xv.words)))}
        <dl class="kv lv-xp-kv"><dt>Change</dt><dd>${xv.changeWords}</dd>
          <dt>Measure</dt><dd>${xv.measureWords}</dd>
          <dt>Baseline</dt><dd>${cap(xv.baselineWords)}</dd>
          <dt>Applies to</dt><dd>${raw(x.videoId && vidOf(doc, x.videoId) ? html`<a href="${qsOf({}, { video: x.videoId })}" data-k="xp-v-${x.id}">${xv.appliesWords.replace(/^“|”$/g, '')}</a>` : esc(xv.appliesWords))}${raw(x.videoId && vidOf(doc, x.videoId) && !E.outOn(doc, vidOf(doc, x.videoId), xv.platform) ? html` · <a href="#/studio/${encodeURIComponent(x.videoId)}" data-k="xp-st-${x.id}">Open it in Studio</a>` : '')}</dd>
          ${raw(mv ? '' : xv.made?.words ? html`<dt>What changed</dt><dd>${xv.made.words}</dd>` : '')}
          ${raw(mv ? '' : ((sw, l) => sw ? html`<dt>Same idea</dt><dd data-k="xp-same-${x.id}">${sw} ${raw(l.map((o, i) => html`<a href="${qsOf(q, { xp: o.id, video: '' })}" data-nav="replace" data-xp="${o.id}" data-k="xp-same-${x.id}-${o.id}">${l.length === 1 ? 'See that experiment' : `See experiment ${i + 1}`}</a>`).join(' · '))}</dd>` : '')(E.sameIdeaWords(doc, x), E.sameIdeaAs(doc, x)))}
</dl>
        ${raw(xv.canRetry ? html`<div class="row-flex"><button type="button" class="btn btn-primary btn-sm" data-act="xp-next" data-id="${x.id}" data-k="xp-next-${x.id}" aria-label="Try it on the next Short: ${xv.title}">Try it on the next Short</button><button type="button" class="btn btn-quiet btn-sm" data-act="xp-drop" data-id="${x.id}" data-k="xp-drop-${x.id}" aria-label="Drop it: ${xv.title}">Drop it</button></div>`
          : !['done', 'dropped'].includes(xv.status) ? html`<div class="row-flex">${raw(!x.videoId && xv.status === 'planned' ? html`<button type="button" class="btn btn-primary btn-sm" data-act="xp-choose" data-id="${x.id}" data-k="xp-choose-${x.id}">Choose its Short</button>` : '')}${raw(up ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="xp-studio" data-id="${x.id}" data-k="xp-studio-${x.id}">Draft it in Studio</button>` : '')}<button type="button" class="btn btn-quiet btn-sm" data-act="xp-drop" data-id="${x.id}" data-k="xp-drop-${x.id}">Drop this experiment</button></div>` : '')}
      </li>`); })}</ul>`
      : html`<div class="card lv-empty"><p class="muted">No experiments yet. Under one of RICHARD's readings, choose “Create experiment”.</p></div>`)}
  </section>`;
}

/* ---------- posting windows ---------- */
/** R48: an engine paragraph as its sentences, nothing reworded (a title inside one ends “…?” and never splits it) */
const sentences = (s) => String(s || '').trim().replace(/\.$/, '').split(/\. (?=[A-Z0-9“])/).map(x => x + '.');
/** R48: the days of the week compared (postingWindows daysWords), one line per day instead of one long paragraph */
function daysHtml(W) {
  if (!W.daysWords) return '';
  const w = String(W.daysWords).replace(/\.$/, ''), i = w.indexOf(': ');
  if (!W.daysCompared || i < 0) return html`<p class="small faint">${W.daysWords}</p>`;
  const items = w.slice(i + 2).split('; ');
  return html`<details class="card lv-hours"><summary data-k="days">Every day of the week, with its numbers (${items.length})</summary><p class="small">${w.slice(0, i)}:</p><ul>${items.map(x => { const j = x.indexOf(', ');
    return raw(html`<li><strong>${j > 0 ? x.slice(0, j) : x}:</strong> ${j > 0 ? x.slice(j + 2) : ''}</li>`); })}</ul></details>`;
}
function windowsHtml(doc, pf) {
  const p = mainP(pf), W = E.postingWindows(doc, { platform: p });
  const firstWith = W.windows.findIndex(w => w.oneClick);
  /* "Use this window" only for a window the engine offers (oneClick: YouTube Shorts, enough uploads that day); it carries its platform
   * and n, and Settings looks it up again with the same rule (windowFromLive). The others say why they are not offered. */
  return html`<section class="sec lv-rv" data-rv="win" aria-labelledby="lv-win"><div class="sec-h"><div><h2 id="lv-win" tabindex="-1">When to post</h2>
    <div class="sub">Your ${PN[p]} ${p === 'tiktok' ? 'posts' : 'uploads'} by the hour and day each went out, against its views at 24 hours. Times are in your time zone, ${W.zoneWords}; change it in Settings and they move with it.</div></div></div>
    <p class="lv-est">${raw(ICONS.richard)}<span>${W.label}. ${W.words}</span></p>
    ${raw(W.windows.length ? html`<ul class="lv-wins">${W.windows.map((w, i) => { const [first, ...rest] = sentences(w.why);
      /* R48: the card leads with its numbers (the engine's first sentence); why this hour and what else it could be are one press away */
      return raw(html`<li class="card lv-win${i === firstWith ? ' is-top' : ''}${w.evidence === 'some' ? '' : ' is-guess'}"><div class="lv-win-b"><div class="lv-win-h"><h3>${w.words}${w.evidence === 'some' ? '' : ' (a guess)'}</h3>${raw(w.strength ? chip(`${cap(w.strength)} evidence`, w.strength === 'moderate' ? 'info' : 'idle') : '')}</div>
        <p class="small">${w.evidence === 'some' ? `Estimate from ${lower(first)}` : first}</p>
        ${raw(rest.length ? html`<details class="lv-alt"><summary data-k="win-why-${w.day}-${w.hour}">Why this hour, and what else it could be (${rest.length})</summary><ul>${rest.map(x => raw(html`<li>${x}</li>`))}</ul></details>` : '')}
        ${raw(w.notOffered ? html`<p class="xs faint">${w.notOffered}.</p>` : '')}</div>
        ${raw(w.oneClick ? html`<a class="btn ${i === firstWith ? 'btn-primary' : 'btn-ghost'} btn-sm" href="#/settings/automation?window=${w.day}-${w.hour}&from=live&platform=${p}&n=${w.n}" data-k="win-${w.day}-${w.hour}" aria-label="Use this window: ${w.words}, from ${plural(w.n, 'YouTube Shorts upload')}">Use this window</a>` : '')}</li>`); })}</ul>`
      : html`<div class="card lv-empty"><p class="muted">${W.words || 'Too few uploads to suggest a time yet.'}</p></div>`)}
    ${raw(daysHtml(W))}
    ${raw(W.hours.length ? html`<details class="card lv-hours"><summary data-k="hours">Every time of day, with its numbers (${W.hours.length})</summary><ul>${W.hours.map(g => raw(html`<li><strong>${cap(g.words)}:</strong> ${g.spreadWords}</li>`))}</ul></details>` : '')}
    <p class="note">${raw(ICONS.info)}<span><strong>More than once a day:</strong> ${W.moreThanOnce.words}</span></p>
    <p class="xs faint">${p === 'tiktok' ? `${W.notYT}. Post from your phone around these times if you like.` : `“Use this window” opens Settings, Automation with the time filled in, and says it came from ${PN[p]} numbers. Nothing is saved until you save it there.`}</p>
  </section>`;
}

/* ---------- Try a problem (demo) ---------- */
function problemsHtml(doc, pf = 'both') {
  if (doc.mode !== 'demo') return '';
  const cur = E.problemOn(doc);
  return html`<details class="card lv-try"${raw(UI.tryOpen || cur ? ' open' : '')}><summary data-k="try-s"><strong>Try a problem (demo)</strong> <span class="faint">${cur ? `Being tried: ${lower(PROBLEM_WORDS[cur]?.[0] || cur)}.` : 'Simulated: nothing real happens, and nothing is sent to YouTube or TikTok.'}</span></summary>
    <ul class="lv-try-l">${Object.entries(PROBLEM_WORDS).map(([k, [label, what, put]]) => raw(html`<li><div><strong>${label}</strong><p class="small faint">${what}</p></div>
      ${raw(cur === k ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="put-back" data-problem="${k}" data-k="put-back-${k}">${put}</button>`
        : html`<button type="button" class="btn btn-ghost btn-sm" data-act="problem" data-problem="${k}" data-k="pr-${k}" aria-label="Try it: ${lower(label)}">Try it</button>`)}</li>`))}</ul>
    <p class="small lv-try-now" role="status" data-k="try-now">${tryNowText(doc)}</p>
    ${raw(pf === 'tiktok' ? html`<p class="xs faint">All three are problems on YouTube's side. ${ONE_RUN}</p>` : '')}
    ${raw(cur ? html`<p class="xs faint">One problem at a time: trying another one replaces “${lower(PROBLEM_WORDS[cur]?.[0] || cur)}”.</p>` : '')}
    ${raw(laterStatesHtml(doc, pf))}
  </details>`;
}
/** R49: "What Live says now" under a problem being tried: the same state as the header's chip at the same moment (freshChip's rule:
 *  while a refresh runs, "Refreshing…", never "Up to date" from before the problem took effect), then the engine's words for it.
 *  Redrawn by showBusy when a refresh starts or ends, like the chip and the strip. */
function tryNowText(doc) {
  if (!doc || !E.problemOn(doc)) return '';
  if (UI.busy) return `What Live says now: ${STATE_CHIP.pending} The header at the top of the page says the same; this line changes when the refresh ends.`;
  const w = inHisZone(doc, E.freshness(doc).words);
  return `What Live says now: ${w}${/[.!?]$/.test(w) ? '' : '.'} The header at the top of the page says the same.`;
}
/** R48: the two states the three problems cannot bring about, shown as examples (nothing changes): out of date, which takes a whole
 *  day with no refresh that works, and the delay in YouTube's own day rows. The strip is the real one (stateNote) drawn for that
 *  state; the words under each are the engine's (freshness ruleWords and lagWords). */
function laterStatesHtml(doc, pf) {
  const F = E.freshness(doc), ex = stateNote(doc, { state: 'stale', reason: '', lastOkAt: null, hold: null, problem: '' }, pf, { example: true });
  return html`<div class="lv-try-ex"><h4>Two states you cannot try here</h4>
    <ul class="lv-try-l">
      <li class="is-ex"><div><p class="lv-try-exh"><strong>Out of date</strong>${raw(chip('Example below: nothing changes', 'idle'))}</p>
        <p class="small faint">${F.ruleWords}</p>${raw(ex)}</div></li>
      <li class="is-ex"><div><strong>YouTube's newest days are late</strong>
        <p class="small faint">${F.lagWords}</p></div></li>
    </ul></div>`;
}

/* ---------- At a glance: the answer first, each from the same engine functions the sections below use ----------
 * R47: one large figure per platform (the middle), a small n chip, the spread and the newest one in a line each; then RICHARD's
 * strongest reading as two large middles with ONE primary button; then the newest experiment result. Always ALL the platform's
 * Shorts at that age (the engine's glanceCompare: the same set RICHARD's readings beside it use), and the figure's label says so;
 * the Length and Kind choices narrow only the comparison below, and the panel says that, with that n, when they are set. */
function doingKpi(doc, q, p, two) {
  const age = ageOf(q), { metric } = metricFor(q, p), m = info(p, metric), ml = lower(m.label);
  const g0 = E.glanceCompare(doc, { platform: p, age, metric, band: q.band || '', format: q.kind || '' }), g = { ...g0, rows: named(doc, g0.rows) };
  const byNew = [...g.rows].sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt));
  const nw = byNew.find(r => r.state === 'ok');
  /* R48: "Newest" is the newest WITH a number at this age; the ones that went out after it say why they have none yet */
  const newer = nw ? byNew.slice(0, byNew.indexOf(nw)) : [];
  /* the table's place against the middle (vsWords), said as a figure: "1,475 above the middle" */
  const vs = nw && !g.tooFew ? vsWords(nw, g).replace(/^(Above|Below), by (.+)$/, (m, w, x) => `${x} ${lower(w)} the middle`) : '';
  const scope = g.scopeWords.replace(/^all your [^,]+, /, `all ${g.rows.length} ${many(p)}, `);
  const big = !g.rows.length ? 'None yet' : !m.available ? 'Not read' : !g.n ? 'No numbers yet' : g.tooFew ? 'Too few' : fv(g.middle, metric, p);
  const n = g.rows.length && g.n ? chip(g.tooFew ? `n = ${g.n}, too few` : `n = ${g.n}`, g.tooFew ? 'warn' : 'idle') : '';
  const sub = !g.rows.length ? `No ${many(p)} out yet.` : !m.available ? m.why : !g.n ? `No ${ml} ${AT(age)} to compare yet.`
    : g.tooFew ? `It takes at least 3 to compare; ${count(g.n, p)} ${g.n === 1 ? 'has' : 'have'} a number.` : `Lowest ${fv(g.low, metric, p)} · highest ${fv(g.high, metric, p)}`;
  return html`<div class="lv-kpi${g.n && !g.tooFew ? '' : ' is-few'}">
    <p class="lv-kpi-l">${PN[p]} · middle ${ml} ${AT(age)}</p>
    <p class="lv-kpi-row"><span class="lv-kpi-v num">${big}</span>${raw(n)}</p>
    <p class="lv-kpi-s">${sub}</p>
    <p class="xs faint">${cap(scope)}${g.n && g.wentOutWords ? `; the ${g.n} counted ${g.wentOutWords}` : ''}.</p>
    ${raw(nw ? html`<p class="small lv-kpi-n">Newest with a number ${AT(age)}: <a href="${qsOf(q, { video: nw.videoId, xp: '' })}" data-open data-k="gl-new-${p}">“${nw.title}”</a>, <span class="num">${fv(nw.value, metric, p)}</span>${vs ? ` (${lower(vs)})` : ''}</p>` : '')}
    ${raw(newer.length ? html`<p class="xs faint lv-kpi-n">${newer.length === 1 ? raw(html`Went out after it: <a href="${qsOf(q, { video: newer[0].videoId, xp: '' })}" data-open data-k="gl-newer-${p}">“${newer[0].title}”</a>, ${lower(ROW_WORDS[newer[0].state] || newer[0].state)}${whyRest(newer[0]) ? ` (${whyRest(newer[0])})` : ''}.`)
      : `${count(newer.length, p)} went out after it and have no number ${AT(age)} yet.`}</p>` : '')}
  </div>`;
}
function glanceHtml(doc, q, pf) {
  const fo = E.liveFocus(doc, q);
  /* how they are doing, per platform (side by side: both, never added together) */
  const gps = pf === 'both' ? ['youtube', 'tiktok'] : [pf];
  const narrow = q.band || q.kind ? gps.map(p => `${gps.length > 1 ? `${PN[p]}: ` : ''}n = ${E.glanceCompare(doc, { platform: p, age: ageOf(q), metric: metricFor(q, p).metric, band: q.band || '', format: q.kind || '' }).narrowN}`) : [];
  const doing = html`<div class="lv-kpis${gps.length > 1 ? ' is-two' : ''}">${raw(gps.map(p => doingKpi(doc, q, p, gps.length > 1)).join(''))}</div>`
    + (narrow.length ? html`<p class="xs lv-gl-scope">${raw(ICONS.info)}<span>These figures use all your ${many(pf)}, like RICHARD's readings. The comparison below shows only the ones ${E.sliceWords({ band: q.band || '', format: q.kind || '' })} (${narrow.join('; ')}).</span></p>` : '');
  /* what to try next: RICHARD's strongest reading of the whole comparison, its two middles, its one change and the ONE primary button */
  const top = UI.drvAll[0] || null;
  const next = top ? html`${raw(drvTop(top, { h: 'p' }))}
      ${raw(changeParts(top.change.words, '<strong>To test:</strong> '))}
      <div class="row-flex"><button type="button" class="btn btn-primary btn-sm" data-act="xp" data-drv-id="${top.id}" data-k="gl-xp" aria-label="Create experiment: ${driverAbout(top)}">Create experiment</button>
        ${raw(!q.video || fo.on.length ? html`<button type="button" class="btn btn-quiet btn-sm" data-act="jump" data-to="${q.video ? 'lv-drv-h' : 'lv-drv-all'}" data-k="gl-all">${q.video ? `RICHARD's readings for this ${one(pf)}` : `All of RICHARD's readings (${UI.drvAll.length})`}</button>` : '')}</div>
      <p class="xs faint">${E.estimateLabel(doc)}.</p>`
    : html`<p class="small">RICHARD sees no clear pattern in these numbers yet.</p><p class="xs faint">${E.estimateLabel(doc)}.</p>`;
  /* the newest experiment result (the same one Overview shows), or where the experiments stand */
  /* R47: "still going" is the engine's one count (experimentsGoing): an experiment that can't run is never counted */
  const nr = E.newestResult(doc), open = E.experimentsGoing(doc);
  /* R47: the result in one line; what else it may come from (the engine's caveats, in its own words) one press away */
  const rp = nr ? resultParts(nr.view.words) : null;
  const res = nr ? html`<p class="lv-gl-r">${rp.lead}</p>${raw(rp.rest ? html`<details class="lv-alt"><summary data-k="gl-res-why">It may not be the change</summary><p class="small">${rp.rest}</p></details>` : '')}<p class="small faint">${nr.view.platformWords}, “${titleOf(doc, nr.x.videoId)}”: ${nr.view.title}${/[.!?]$/.test(nr.view.title) ? '' : '.'}${open ? ` ${plural(open, 'other experiment is', 'other experiments are')} still going.` : ''}</p>
      <a class="btn btn-quiet btn-sm" href="${qsOf(q, { xp: nr.x.id, video: '' })}" data-nav="replace" data-k="gl-res" data-xp="${nr.x.id}">See this experiment</a>`
    : html`<p class="small">${open ? `${plural(open, 'experiment is', 'experiments are')} still going; none has a result yet.` : 'No experiment has a result yet.'}</p>`;
  return html`<section class="lv-gl card" aria-labelledby="lv-gl-h"><div class="lv-gl-hd"><h2 id="lv-gl-h" tabindex="-1">At a glance</h2>${raw(doc.mode === 'demo' ? demoBadge() : '')}</div>
    <div class="lv-gl-g">
      <div class="lv-gl-c"><h3>How they are doing</h3>${raw(doing)}</div>
      <div class="lv-gl-c is-next"><h3>What to try next</h3>${raw(next)}</div>
      <div class="lv-gl-c"><h3>Newest experiment result</h3>${raw(res)}</div>
    </div>
    ${raw(doc.mode === 'demo' ? html`<p class="xs faint lv-gl-src">${E.SOURCE_WORDS.demo}. Dates and the last refresh are in the facts above.</p>` : '')}</section>`;
}
/* ---------- the page ---------- */
/** R47: the address every link on the page builds on: a Short or an experiment the workspace does not have is left out, so after
 *  "Video not found" a sort, a switch or a choice never carries the stale video= (or xp=) along */
function linkQuery(doc, q) {
  const o = { ...q };
  if (o.video && !vidOf(doc, o.video)) o.video = '';
  if (o.xp && !(doc.experiments || []).some(x => x.id === o.xp)) o.xp = '';
  o.kind = E.kindParam(o.kind);   // R48: only a real kind name (or "unknown") is ever read from the address
  return o;
}
function pageHtml(doc, q0) {
  const q = linkQuery(doc, q0), pf = pfOf(q), F = E.freshness(doc), hasDet = !!q0.video;
  UI.pf = pf;
  { const { platform: p, age, metric } = E.liveFocus(doc, q); UI.drvAll = E.drivers(doc, { platform: p, age, metric }); }
  let all = '';
  if (!q.video) {
    const { platform: p, age, metric } = E.liveFocus(doc, q);
    UI.drivers = UI.drvAll;
    all = html`<section class="sec lv-rv" data-rv="drv" aria-labelledby="lv-drv-all"><div class="sec-h"><div><h2 id="lv-drv-all" tabindex="-1">What RICHARD reads in these numbers</h2>
      <div class="sub">${PN[p]}, ${lower(info(p, metric).label)} ${AT(age)}, all your ${many(p)}${q.band || q.kind ? ' (the length and kind choices above do not narrow this)' : ''}. Plausible reasons, each with the numbers it rests on.</div></div></div>
      <div class="card">${raw(driversHtml(doc, UI.drivers, null, E.driverGaps(doc, { platform: p, age, metric })))}</div></section>`;
  }
  /* R45: the answer first (At a glance), then the comparison and RICHARD's readings, the experiments and posting times; the
   * channel's totals and age groups after them */
  return html`<div class="page lv">
    ${raw(headHtml(doc, F, pf, q))}
    ${raw(switchHtml(q, pf))}
    ${raw(glanceHtml(doc, q, pf))}
    <div class="lv-main${hasDet ? ' has-det' : ''}">
      <div class="lv-main-l">${raw(compareHtml(doc, q, pf))}${raw(all)}</div>
      ${raw(hasDet ? html`<div class="lv-main-r">${raw(detailHtml(doc, q.video ? q : { ...q, video: q0.video }, pf))}</div>` : '')}
    </div>
    ${raw(experimentsHtml(doc, q))}
    ${raw(windowsHtml(doc, pf))}
    ${raw(cardsHtml(doc, pf))}
    ${raw(problemsHtml(doc, pf))}
  </div>`;
}

/* ---------- painting: focus and the place on the page are kept ---------- */
/* R45: a repaint changes only what changed (morph). The engine's refresh when Live opens, or every 5 minutes, used to replace
 * every element, so a press that landed during it went to an element that had just been thrown away. Now a button, link or
 * select that is still on the page stays the same element, keeps focus, and its click lands. Rendering never writes data. */
const sameNode = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && (a.nodeType !== 1 || ((a.id || '') === (b.id || '') && (a.dataset.k || '') === (b.dataset.k || '')));
function morphKids(a, b) {
  const ak = [...a.childNodes], bk = [...b.childNodes];
  bk.forEach((n, i) => { const o = ak[i]; if (!o) a.append(n); else if (sameNode(o, n)) morphNode(o, n); else o.replaceWith(n); });
  for (let i = bk.length; i < ak.length; i++) ak[i].remove();
}
function morphNode(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  /* a <details> he opened stays open (the ones Live tracks are written open in the new page anyway) */
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'open' && a.tagName === 'DETAILS')) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  morphKids(a, b);
  if (a.tagName === 'SELECT') { const i = [...a.options].findIndex(o => o.hasAttribute('selected')); if (a.selectedIndex !== Math.max(0, i)) a.selectedIndex = Math.max(0, i); }
}
function paint(root, ctx) {
  const doc = ctx.store.get(), q = ctx.query || {};
  UI.store = ctx.store;
  const a = root.contains(document.activeElement) ? document.activeElement : null, k = a?.dataset?.k || '', id = !k && a?.id || '', y = scrollY;
  const next = document.createElement('div'); next.innerHTML = pageHtml(doc, q);
  for (const s of next.querySelectorAll('.lv-rv')) if (UI.revealed.has(s.dataset.rv)) s.classList.add('is-in');
  applyHl(next);
  const anc = root.firstElementChild ? anchorOf(root, a) : null, ancTop = anc ? anc.getBoundingClientRect().top : 0;
  if (root.firstElementChild) morphKids(root, next); else root.append(...next.childNodes);
  reveal(root);
  /* focus stays on the same control (or heading) across a repaint; if it is gone, on the page rather than nowhere */
  if ((k || id) && !root.contains(document.activeElement)) (root.querySelector(k ? `[data-k="${CSS.escape(k)}"]` : `#${CSS.escape(id)}`) || document.getElementById('main'))?.focus({ preventScroll: true });
  if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
  /* R46: what he is looking at stays where it is when something above it changes height (a problem note coming or going at the top
   * while he is lower down, at "Try a problem") */
  if (anc?.isConnected) { const dy = anc.getBoundingClientRect().top - ancTop; if (Math.abs(dy) > 1) scrollBy(0, dy); }
  /* R46: a problem note's height is kept, so "Up to date now" can take its place at that height when a refresh clears it */
  /* the tallest note since he last hid one: a note followed by a shorter one ("Put back: refreshing at the next check", then
   * "Up to date now") keeps that height, so the page below stays put through the whole sequence */
  /* R47: the strip is always there; its height is kept (the tallest at this width), so "Up to date" after a problem, or a problem after
   * "Up to date", takes the same room. A new width starts again (resize: see render) */
  const note = root.querySelector('.lv-state:not(.is-ex)'); if (note) { if (!note.classList.contains('is-ok')) UI.hadNote = true; keepNoteH(note); }
  paintSaid(root, doc);   // R46: and drawn again the moment its "just now" would go stale
}
/** R47: the strip's kept height at this width (0 after the width changes), written onto it so a repaint and paintState keep it */
function keepNoteH(note) {
  if (UI.noteW !== innerWidth) { UI.noteW = innerWidth; UI.noteH = 0; note.style.minHeight = ''; }
  const h = Math.ceil(note.getBoundingClientRect().height); if (h > UI.noteH) UI.noteH = h;
  if (UI.noteH) note.style.minHeight = UI.noteH + 'px';
}
/** R46: the block he is looking at, kept in place across a repaint: the one holding the focused control when it is on screen, else
 *  the first block whose top is on screen below the top bar */
const BLOCKS = '.lv-head,.lv-facts,.lv-state,.lv-switch,.lv-gl,.lv-cmp,.lv-det,.lv-xp,.lv-win,.lv-try,.sec';
function anchorOf(root, focused) {
  const top = document.getElementById('topbar')?.getBoundingClientRect().bottom || 0, seen = (n) => { const r = n.getBoundingClientRect(); return r.bottom > top && r.top < innerHeight; };
  const f = focused && focused.closest?.(BLOCKS); if (f && root.contains(f) && seen(f)) return f;
  return [...root.querySelectorAll(BLOCKS)].find(n => { const r = n.getBoundingClientRect(); return r.top >= top && r.top < innerHeight; }) || null;
}
/** the numbers a driver rests on, marked in the comparison of its platform */
function applyHl(root) {
  for (const n of root.querySelectorAll('.is-hl,.is-hl2')) n.classList.remove('is-hl', 'is-hl2');
  const d = UI.hl && driverById(UI.hl); if (!d) { UI.hl = ''; return; }
  /* the group the driver is about ("In the group") and the others it is set against ("Compared with") */
  for (const s of d.supports) for (const n of root.querySelectorAll(`.lv-cmp[data-platform="${CSS.escape(d.platform)}"] [data-vid="${CSS.escape(s.videoId)}"]`)) n.classList.add(s.side === 'best' ? 'is-hl' : 'is-hl2');
}
/** each section fades in once, the first time it comes into view; a repaint never hides it again */
function reveal(root) {
  root._io?.disconnect(); root._io = null;
  const items = [...root.querySelectorAll('.lv-rv:not(.is-in)')]; if (!items.length) return;
  if (typeof IntersectionObserver !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) { for (const s of items) { s.classList.add('is-in'); UI.revealed.add(s.dataset.rv); } return; }
  root.classList.add('lv-js');
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-in'); UI.revealed.add(e.target.dataset.rv); io.unobserve(e.target); } }, { rootMargin: '0px 0px -6% 0px' });
  for (const s of items) io.observe(s);
  root._io = io;
}
/** another Live address. replace: a choice on the page (Back does not step through every choice); the place on the page and the
 *  focused control are kept. Opening a Short is a new step, so Back returns to the comparison. */
/** after a dialog closes (it gives focus back to a button that may be gone after the repaint), focus what took its place */
function focusSoon(root, sel, { near = false } = {}) { setTimeout(() => { const n = sel.split(/,\s*/).map(x => root.querySelector(x)).find(Boolean); if (!n) return; n.focus({ preventScroll: true }); const r = n.getBoundingClientRect();
  /* R48: inside the Short's panel when it scrolls on its own (wide screens), only the panel moves, never the page behind it */
  const box = near ? n.closest('#lv-det') : null, topH = document.getElementById('topbar')?.getBoundingClientRect().bottom || 70;
  if (box && box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY)) {
    /* the part of the panel he can see: below the top bar, above the window's bottom */
    const b = box.getBoundingClientRect(), vt = Math.max(b.top, topH) + 8, vb = Math.min(b.bottom, innerHeight) - 8;
    if (r.top < vt) { const need = vt - r.top, can = Math.min(need, box.scrollTop); box.scrollTop -= can; if (need - can > 1) scrollBy(0, -(need - can)); }
    else if (r.bottom > vb) { const need = r.bottom - vb, can = Math.min(need, box.scrollHeight - box.clientHeight - box.scrollTop); box.scrollTop += can; if (need - can > 1) scrollBy(0, need - can); }
    return; }
  if (r.top < topH || r.bottom > innerHeight - 70) { if (near) scrollBy(0, r.top < topH ? r.top - topH - 12 : r.bottom - innerHeight + 82); else n.scrollIntoView({ block: 'center' }); } }, 30); }
function nav(hash, { replace = false, focus = '' } = {}) {
  sessionStorage.setItem('scroll:' + hash, String(scrollY));
  UI.focus = focus;
  if (replace) location.replace(hash); else location.hash = hash;
}
/** the busy state changes only the button's words and the line under it: nothing else moves */
function showBusy(root, busy) {
  UI.busy = busy; if (busy) UI.said = null;
  const doc0 = UI.store?.get?.();
  const b = root.querySelector('[data-act=refresh]'), l = root.querySelector('[data-busy-label]'), s = root.querySelector('[data-said]');
  if (b) { if (busy) { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); } else { b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled'); } }
  if (l) l.textContent = busy ? 'Refreshing…' : 'Refresh now';
  /* R45: the state chip says "Refreshing…" while it runs, then the state the engine gives (never "Up to date" beside "Refreshing…") */
  const c = root.querySelector('[data-fresh-chip]'), d = UI.store?.get?.(); if (c && d) { const w = freshChip(E.freshness(d)); if (c.innerHTML !== w) c.innerHTML = w; }
  /* R46: the line is the refresh state's own words (refreshLine), whoever started the refresh: never an earlier press's */
  if (s && doc0) paintSaid(root, doc0);
  /* R47: and the strip under the facts says the same at the same moment ("Checking again now"), never "The last refresh failed."
   * alone beside "Refreshing…" */
  paintState(root); const n = root.querySelector('.lv-state:not(.is-ex)'); if (n) keepNoteH(n);
  /* R49: and "What Live says now" under Try a problem, in the same moment (it said "Up to date" beside "Refreshing…") */
  const tn = root.querySelector('[data-k="try-now"]'); if (tn && d) { const w = tryNowText(d); if (tn.textContent !== w) tn.textContent = w; }
}
async function doRefresh(root, ctx, run, focus = '') {
  if (UI.busy) return;
  let r; try { r = await run(); } catch (e) { console.warn(e); r = { ok: false, words: 'Something went wrong on this page. Try again.' }; }
  /* R46: a refresh that ran left its record in the workspace, and the line is read from that (refreshLine); only an answer with
   * no record (nothing ran) is kept here, tied to the record it was given beside */
  UI.said = r?.live ? null : { kind: r?.ok ? 'ok' : 'bad', text: r?.words ? `${inHisZone(ctx.store.get(), r.words).replace(/\.$/, '')}.` : 'Nothing was refreshed.', at: Date.now(), tryAt: ctx.store.get()?.live?.lastTryAt || null };
  if (!root.isConnected) return;
  paint(root, { ...ctx, doc: ctx.store.get() });
  if (focus) root.querySelector(`[data-k="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });   // the button that replaced the one he pressed
}

function experimentDialog(ctx, d, v, pre = '') {
  const doc = ctx.store.get(), tr = E.xpTrait(d);
  /* every Short not out yet that goes to this platform, each judged by the engine's one rule (experimentFit): one the change cannot
   * reach (uploaded or scheduled), or one that already has it, is shown but cannot be chosen, with the reason */
  const up = upcomingFor(doc, d.platform).map(x => ({ v: x, fit: E.experimentFit(doc, tr, x, { platform: d.platform }) }));
  const none = up.length && !up.some(o => o.fit.ok), preOk = !!up.find(o => o.v.id === pre && o.fit.ok);
  const fit0 = preOk ? up.find(o => o.v.id === pre).fit : E.experimentFit(doc, tr, null);
  /* L1 (Wave 6): the Baseline row is the one the card will store and show, word for word (experimentFromDriver: baselineFor, then
   * baselineLine, the function the card's row calls), for the Short chosen here; it is read again when the choice changes.
   * L8: the Change row is that Short's state now and the change (changeRowWords: traitNow, as Choose its Short records it). */
  const rows = (vid) => { const d2 = ctx.store.get(), cv = vid ? vidOf(d2, vid) : null;
    return { base: E.experimentFromDriver(d2, d, { videoId: cv?.id || null }).baselineWords, change: E.changeRowWords(d2, tr, cv, { platform: d.platform, general: tr ? '' : `The ${changeThing(d)}: ${d.change.plan || d.change.to}.` }) }; };
  const r0 = rows(preOk ? pre : null);
  /* R46: the label is its own element (for=), so the field's name is the label only, never the option or words inside it */
  const body = html`<p>This sets up a test on one upcoming Short. Nothing changes on any video: you make the change yourself when you make that Short.</p>
    <dl class="kv lv-dlg-kv"><dt>Idea to test</dt><dd>${E.experimentFromDriver(doc, d, { videoId: null }).hypothesis}.</dd><dt>Change</dt><dd id="lv-xp-chg">${r0.change}</dd>
      <dt>Measure</dt><dd>${info(d.platform, d.metric).label} ${AT(d.age)} on ${PN[d.platform]}</dd>
      <dt>Baseline</dt><dd id="lv-xp-base">${cap(r0.base)}</dd>
      <dt>Why</dt><dd>${whyWords(d)} ${E.estimateLabel(doc)}.</dd>${raw(((w) => w ? html`<dt>Tested before</dt><dd data-k="xp-same-dlg">${w}</dd>` : '')(E.sameIdeaWords(doc, d)))}</dl>
    <div class="lv-ctl"><label for="lv-xp-vid">Which upcoming Short it applies to</label><select class="input" id="lv-xp-vid" aria-describedby="lv-xp-fit"><option value="">My next Short (I will choose later)</option>${up.map(o => raw(html`<option value="${o.v.id}"${raw(o.fit.ok ? '' : ' disabled')}${raw(preOk && o.v.id === pre ? ' selected' : '')}>${outTitle(o.v)}${o.fit.ok ? '' : ' (cannot be chosen)'}</option>`))}</select></div>
    <p class="small" id="lv-xp-fit" role="status">${fit0.words}</p>
    ${raw(up.some(o => !o.fit.ok) ? html`<ul class="small faint lv-xp-not">${up.filter(o => !o.fit.ok).map(o => raw(html`<li>${o.fit.why}</li>`))}</ul>` : '')}
    ${raw(none ? html`<p class="small faint">None of your upcoming Shorts can carry this change, so it applies to your next Short.</p>` : '')}`;
  let sel = null;
  const dlg = dialog({ title: 'Create this experiment?', body, actions: [
    { label: 'Not now' },
    { label: 'Create experiment', primary: true, run: () => {
      const vid = sel?.value || null;
      const r = E.createExperimentFrom(ctx.store, d, { videoId: vid, fromVideoId: v?.id || '' });
      if (!r.id) { ctx.toast(r.why || 'The experiment was not created.', { kind: 'warn' }); return; }
      /* R46: say where it really is: on a chosen Short in Studio too; for "my next Short", only under Experiments, where he chooses it */
      const cv = vid && vidOf(ctx.store.get(), vid);
      ctx.toast(cv ? `Experiment created. It is listed under Experiments, below, and on “${outTitle(cv)}” in Studio.`
        : 'Experiment created for your next Short. It is listed under Experiments, below: when you know which Short it is, press Choose its Short there.', { kind: 'ok' });
      nav(qsOf(ctx.query || {}, { xp: r.id, video: '' }), { replace: true, focus: cv ? 'xp-item-' + r.id : 'xp-choose-' + r.id });
    } }] });
  sel = dlg.querySelector('#lv-xp-vid');
  sel?.addEventListener('change', () => { const o = up.find(x => x.v.id === sel.value), f = o ? o.fit : E.experimentFit(ctx.store.get(), tr, null); const n = dlg.querySelector('#lv-xp-fit'); if (n) n.textContent = f.ok ? f.words : f.why;
    const rr = rows(o && o.fit.ok ? o.v.id : null), bn = dlg.querySelector('#lv-xp-base'), cn = dlg.querySelector('#lv-xp-chg');
    if (bn) bn.textContent = cap(rr.base); if (cn) cn.textContent = rr.change; });
}
/** L1 (Wave 6): why RICHARD suggests a reading, in words and without its numbers (the numbers are in the reading itself and in the
 *  Baseline row): "Your Shorts that open with a question did better than your Shorts that open with a statement (weak evidence)." */
const whyWords = (d) => `Your ${groupNoun(d.platform)} that ${d.best?.words || d.change?.to || ''} did better than ${d.others?.words || 'the others'} (${d.strength} evidence).`;
/** R46: "Choose its Short" for an experiment made for "my next Short": the same list and the same judge (experimentFit) as the
 *  dialog that made it, and the choice goes through store.ACTIONS.updateExperiment. What the Short is now is recorded as "from". */
function chooseDialog(ctx, root, x) {
  const doc = ctx.store.get(), tr = E.xpTrait(x), p = x.platform || 'youtube';
  const up = upcomingFor(doc, p).map(v => ({ v, fit: E.experimentFit(doc, tr, v, { platform: p }) })), can = up.filter(o => o.fit.ok);
  const T = (v) => `“${outTitle(v)}”`;
  /* L8 (Wave 6): the Change row follows the Short chosen here (changeRowWords: traitNow, the same answer the experiment dialog shows) */
  const general = tr ? E.changeRowWords(doc, tr, null, { platform: p }) : `The ${changeThing(x)}${x.change.to ? `: ${x.change.to}` : ''}`;
  const body = html`<p>Choose the upcoming Short that will carry this change. Nothing changes on it: you make the change yourself when you make it.</p>
    <dl class="kv lv-dlg-kv"><dt>Experiment</dt><dd>${E.ideaWords(x.hypothesis)}</dd><dt>Change</dt><dd id="lv-ch-chg">${general}</dd><dt>Platform</dt><dd>${PN[p]}</dd></dl>
    ${raw(can.length ? html`<div class="lv-ctl"><label for="lv-ch-vid">Which upcoming Short</label><select class="input" id="lv-ch-vid" aria-describedby="lv-ch-fit" data-dlg-focus><option value="">Choose a Short</option>${up.map(o => raw(html`<option value="${o.v.id}"${raw(o.fit.ok ? '' : ' disabled')}>${outTitle(o.v)}${o.fit.ok ? '' : ' (cannot be chosen)'}</option>`))}</select></div>
      <p class="small" id="lv-ch-fit" role="status" data-dlg-note></p>`
      : html`<p class="small">${up.length ? `None of your upcoming Shorts for ${PN[p]} can carry this change yet.` : `You have no upcoming Shorts for ${PN[p]} yet.`} Make one from an idea in Research, then choose it here.</p>`)}
    ${raw(up.some(o => !o.fit.ok) ? html`<ul class="small faint lv-xp-not">${up.filter(o => !o.fit.ok).map(o => raw(html`<li>${o.fit.why}</li>`))}</ul>` : '')}`;
  let sel = null;
  const dlg = dialog({ title: 'Choose its Short', body, actions: can.length ? [
    { label: 'Not now' },
    { label: 'Use this Short', primary: true, run: () => {
      const v = vidOf(ctx.store.get(), sel?.value || ''); if (!v) return;
      /* L1/L8 (Wave 6): the engine's chooseShortFor: the same fit rule judged again on the workspace as it is now, what the Short is now
       * ("from", traitNow) and its baseline read again for that Short (baselineFor), in one store.ACTIONS.updateExperiment */
      const r = E.chooseShortFor(ctx.store, x.id, v.id), w = r.ok ? '' : r.why || 'Nothing changed.';
      ctx.toast(w || `It now applies to ${T(v)}. It is listed on that Short in Studio too.`, { kind: w ? 'warn' : 'ok' });
      if (!w) focusSoon(root, `[data-k="xp-item-${CSS.escape(x.id)}"]`);
    } }] : [{ label: 'Close' }] });
  sel = dlg.querySelector('#lv-ch-vid');
  sel?.addEventListener('change', () => { const o = up.find(y => y.v.id === sel.value), n = dlg.querySelector('#lv-ch-fit'), c = dlg.querySelector('#lv-ch-chg'); if (n) n.textContent = o ? (o.fit.ok ? o.fit.words : o.fit.why) : '';
    if (c) c.textContent = o && o.fit.ok ? E.changeRowWords(ctx.store.get(), tr, o.v, { platform: p, general }) : general; });
  keepOpenUnless(dlg, 1, () => sel && !sel.value ? 'Choose a Short first.' : '');
}
function stageDialog(ctx, d, v) {
  const doc = ctx.store.get(), out = E.outOn(doc, v, 'youtube');
  if (!out) { ctx.toast('This Short is not out on YouTube Shorts, so there is nothing to change there.', { kind: 'warn' }); return; }
  const st = stageOf(doc, d, v); if (!st.ok) { ctx.toast(st.why || 'This reading cannot be tested on this Short.', { kind: 'warn' }); return; }
  const t = (v.variants || []).find(x => x.id === v.approvedVariantId);
  const nowOf = (f) => f === 'title' ? E.titleNow(doc, v) : f === 'cover' ? E.coverTextOf(v) : String(t?.description || '');
  const maxOf = (f) => f === 'title' ? 100 : f === 'cover' ? 40 : 5000;
  const first = ['title', 'description', 'cover'].includes(d.change.field) ? d.change.field : 'title';
  const due = E.numberAt(doc, v, { platform: 'youtube', age: d.age, metric: d.metric }).dueAt, hook = E.hookOf(v);
  const body = html`<p>This drafts a change to a Short that is already out. <strong>Nothing is sent and nothing on the video changes.</strong> You make the change yourself in YouTube Studio, then confirm it here. (A TikTok post has no title, and its cover is a frame of the video, so this is for YouTube Shorts only.)</p>
    <dl class="kv lv-dlg-kv"><dt>Short</dt><dd>${nameOf(doc, v)}</dd><dt>Where</dt><dd>YouTube Shorts</dd>
      ${raw(d.change.field === 'hook' && hook ? html`<dt>It opens with</dt><dd>“${hook}” (${E.lineKind(hook) === 'question' ? 'a question' : 'a statement'})</dd>` : '')}
      <dt>RICHARD's reading</dt><dd>${d.words} (${E.estimateLabel(doc)})${d.change.field === 'hook' ? ' A Short that is out keeps its opening line, so its title or cover text would carry the change.' : ''}</dd>
      <dt>Measured</dt><dd>Its ${lower(info('youtube', d.metric).label)} ${AT(d.age)}${due ? `, due ${when(due, doc)}` : ''}: only a change made before then can show in it.</dd></dl>
    <div class="lv-ctl"><label for="lv-me-f">What to change</label><select class="input" id="lv-me-f">${Object.entries(META_FIELD_WORDS).map(([k, w]) => raw(html`<option value="${k}"${raw(k === first ? ' selected' : '')}>The ${w}</option>`))}</select></div>
    <p class="small" id="lv-me-now">Now: ${nowOf(first) ? `“${nowOf(first)}”` : '(none)'}</p>
    <div class="lv-ctl"><label for="lv-me-to">Your new version</label><textarea class="input lv-me-to" id="lv-me-to" rows="3" maxlength="${maxOf(first)}" aria-describedby="lv-me-note" data-dlg-focus>${nowOf(first)}</textarea></div>
    <p class="small lv-dlg-note" id="lv-me-note" role="status" data-dlg-note></p>
    ${raw(v.demo ? '<p class="small faint">Demo: there is no real video, so this is only practice.</p>' : '')}`;
  let inp = null, fld = null;
  const dlg = dialog({ title: 'Draft a change to this Short?', body, actions: [
    { label: 'Not now' },
    { label: 'Draft the change', primary: true, run: () => {
      const field = fld?.value || first, to = String(inp?.value || '').trim();
      const id = ctx.store.ACTIONS.stageMetaEdit({ videoId: v.id, platform: 'youtube', field, from: nowOf(field), to }, 'owner');
      ctx.toast(id ? 'Drafted. Nothing was sent: it is listed under “Drafted changes, not sent” for this Short.' : 'Not drafted: nothing changed.', { kind: id ? 'ok' : 'warn' });
      if (id) document.querySelector(`[data-k="me-c-${CSS.escape(id)}"]`)?.focus();   // the drafted change, where he confirms or drops it
    } }] });
  inp = dlg.querySelector('#lv-me-to'); fld = dlg.querySelector('#lv-me-f');
  fld?.addEventListener('change', () => { const n = nowOf(fld.value); dlg.querySelector('#lv-me-now').textContent = `Now: ${n ? `“${n}”` : '(none)'}`; inp.value = n; inp.maxLength = maxOf(fld.value); dlg.querySelector('#lv-me-note').textContent = ''; });
  /* R46: the same words as now keep the form open with the reason under the field (it used to close and say so in a toast) */
  keepOpenUnless(dlg, 1, () => { const f = fld?.value || first, to = String(inp?.value || '').trim(); return to === String(nowOf(f) || '').trim() ? `Not drafted yet: this is the same as the ${META_FIELD_WORDS[f]} now. Change the words, or press Not now.` : ''; });
}

/** "Draft it in Studio": for an upcoming Short, Studio opens with the words filled in as a suggestion. Nothing is saved here or by
 *  opening Studio; he saves it there with Make these changes. From an experiment (x), or (R46) from a Short's detail on Live when it is
 *  not out yet, with or without one of RICHARD's readings (d). */
function draftDialog(ctx, { v, field, fields, x = null, d = null }) {
  /* R49: the take the words go to, and what it says now, are shell.js draftTarget's, with the experiment's (or the reading's) trait:
   * the same call Studio's box makes, so both name the same take (the one that does not have the trait yet). The field for the new
   * version starts EMPTY: what is there now is shown above it, so typing never adds to the old line. */
  const tr = x ? E.xpTrait(x) : d ? E.xpTrait({ createdFrom: { driverId: d.id } }) : null;
  const car = x ? E.carrierOf(x, v, tr) : null, T = (f) => draftTarget(v, f, tr, car), t = T(field).take;
  const nowOf = (f) => T(f).now;
  const maxOf = (f) => f === 'hook' ? 900 : f === 'title' ? 100 : f === 'cover' ? 40 : 5000;
  const nowLine = (f) => { const D = T(f); return `${D.line}${D.note ? ` ${D.note}` : ''}`; };
  const why = x ? html`<dt>Experiment</dt><dd>${E.ideaWords(x.hypothesis)}</dd><dt>Change</dt><dd>The ${changeThing(x)}${x.change.to ? `: ${x.change.to}` : ''}${x.change.field === 'hook' ? '. The opening line is scene 1 of the script.' : ''}</dd>`
    : d ? html`<dt>RICHARD's reading</dt><dd>${d.words} (${E.estimateLabel(ctx.store.get())})</dd><dt>To test</dt><dd>${d.change.words}</dd>` : '';
  const body = html`<p>This opens “${outTitle(v)}” in Studio with your words filled in as a suggestion. <strong>Nothing is saved</strong> until you put it in Request changes there and press Make these changes.${t ? '' : ' It has no takes yet: Studio shows your words, and once its takes are made you put them in Request changes.'}</p>
    <dl class="kv lv-dlg-kv"><dt>Short</dt><dd>${outTitle(v)}</dd>${raw(why)}</dl>
    <div class="lv-ctl"><label for="lv-st-f">What to fill in</label><select class="input" id="lv-st-f">${fields.map(f => raw(html`<option value="${f}"${raw(f === field ? ' selected' : '')}>The ${DRAFT_FIELD_WORDS[f]}</option>`))}</select></div>
    <p class="small" id="lv-st-now">${nowLine(field)}</p>
    <div class="lv-ctl"><label for="lv-st-to">Your new version</label><textarea class="input lv-me-to" id="lv-st-to" rows="3" maxlength="${maxOf(field)}" aria-describedby="lv-st-now lv-st-note" placeholder="Write the new ${DRAFT_FIELD_WORDS[field]}" data-dlg-focus></textarea></div>
    <p class="small lv-dlg-note" id="lv-st-note" role="status" data-dlg-note></p>`;
  let inp = null, fld = null;
  const dlg = dialog({ title: 'Draft it in Studio?', body, actions: [
    { label: 'Not now' },
    { label: 'Open in Studio', primary: true, run: () => {
      const f = fld?.value || field, text = String(inp?.value || '').trim();
      if (!text || text === nowOf(f).trim()) return;   // kept open by keepOpenUnless
      location.hash = `#/studio/${encodeURIComponent(v.id)}?suggest=${f}&text=${encodeURIComponent(text)}${x ? `&xp=${encodeURIComponent(x.id)}` : d ? `&drv=${encodeURIComponent(d.id)}` : ''}`;
    } }] });
  inp = dlg.querySelector('#lv-st-to'); fld = dlg.querySelector('#lv-st-f');
  fld?.addEventListener('change', () => { dlg.querySelector('#lv-st-now').textContent = nowLine(fld.value); inp.value = ''; inp.placeholder = `Write the new ${DRAFT_FIELD_WORDS[fld.value]}`; inp.maxLength = maxOf(fld.value); dlg.querySelector('#lv-st-note').textContent = ''; });
  keepOpenUnless(dlg, 1, () => { const f = fld?.value || field, text = String(inp?.value || '').trim(); return !text ? 'Write the words to suggest first.' : text === nowOf(f).trim() ? `These are the same words as the ${DRAFT_FIELD_WORDS[f]} now. Change them, or press Not now.` : ''; });
}
function studioDialog(ctx, x) {
  const up = upcomingOf(ctx.store.get(), x); if (!up) return;
  draftDialog(ctx, { v: up.video, field: up.field, fields: up.fields, x });
}

export default {
  title: 'Live',
  render(el, ctx) {
    const root = document.createElement('div'); root.className = 'lv-root'; el.append(root);
    if (!document.querySelector('link[href$="css/live.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/live.css'; document.head.append(l); }
    const q = ctx.query || {};
    UI.busy = !!E.freshness(ctx.store.get()).busy;
    if (UI.said && Date.now() - (UI.said.at || 0) > E.REFRESHED_LINE_MS) UI.said = null;
    /* Back from a Short: focus its bar in the chart. R46: not when he opened Live from the main navigation (the top of the page).
     * R47: nor when he comes from another screen by an address or a link (Overview, the address bar): Live opens at its top, with no
     * remembered place and no remembered Short; only Back or Forward puts it back where he left it */
    const away = UI.away; UI.away = false;
    if (ctx.navTop || away) { UI.lastVideo = ''; UI.focus = ''; UI.hadNote = false; UI.noteH = 0; }
    if (away && !ctx.navTop && NAV.type !== 'traverse' && !q.video && !q.xp) { try { sessionStorage.removeItem('scroll:' + location.hash); } catch { /* storage off: nothing remembered */ } }
    if (!q.video && UI.lastVideo && !UI.focus) UI.focus = `bar-${mainP(pfOf(q))}-${UI.lastVideo}`;
    paint(root, ctx);
    const f = UI.focus; UI.focus = '';
    /* after the router puts the page back: two frames, or 60 ms when frames are slow (a tab that is not being drawn), once */
    const later = (fn) => { let done = false; const go = () => { if (done || !root.isConnected) return; done = true; fn(); }; requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 60); };
    const focusKey = (k) => later(() => { const n = root.querySelector(`[data-k="${CSS.escape(k)}"]`); if (!n) return; n.focus({ preventScroll: true }); const r = n.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 80) n.scrollIntoView({ block: 'center' }); });
    UI.lastVideo = q.video || '';
    if (f) focusKey(f);   // the control he just used, or what it made (a new experiment)
    else if (q.video) {
      /* wide screens: the detail sits beside the comparison and stays in view while it can (sticky); narrower ones: it is below
       * the comparison. Either way, when its top is not in view the page moves just enough to show it */
      later(() => { const h = root.querySelector('#lv-det-h'), det = root.querySelector('#lv-det'); if (!h || !det) return; det.scrollTop = 0; h.focus({ preventScroll: true });
        const top = (document.getElementById('topbar')?.getBoundingClientRect().bottom || 0) + 12, t = det.getBoundingClientRect().top;
        if (t < top || t > innerHeight * .5) scrollBy(0, t - top); });
    } else if (q.xp) focusKey('xp-item-' + q.xp);
    this._offBusy?.(); this._offBusy = E.onBusy((busy) => { if (root.isConnected) showBusy(root, busy); });
    /* R47: a new width measures the state strip again (its kept height was for the old width) */
    let rz = 0; this._onResize = () => { clearTimeout(rz); rz = setTimeout(() => { if (!root.isConnected) return; const n = root.querySelector('.lv-state:not(.is-ex)'); if (n) keepNoteH(n); }, 150); };
    addEventListener('resize', this._onResize);

    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act], a[data-nav], a[data-open]'); if (!t || !root.contains(t)) return;
      if (t.matches('a[data-nav]')) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); nav(t.getAttribute('href'), { replace: true, focus: t.dataset.xp ? 'xp-item-' + t.dataset.xp : t.dataset.k }); return; }
      if (t.matches('a[data-open]')) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); nav(t.getAttribute('href')); return; }
      const act = t.dataset.act, A = ctx.store.ACTIONS, run = (fn) => doRefresh(root, ctx, fn);
      if (act === 'refresh') { if (t.getAttribute('aria-disabled') === 'true') return; run(() => E.refreshNow(ctx.store)); return; }
      if (act === 'problem') { UI.tryOpen = true; doRefresh(root, ctx, () => E.tryProblem(t.dataset.problem, ctx.store), 'put-back-' + t.dataset.problem); return; }
      if (act === 'put-back') { UI.tryOpen = true; doRefresh(root, ctx, () => E.putBack(t.dataset.problem, ctx.store), t.dataset.k === 'put-back-note' ? 'refresh' : 'pr-' + t.dataset.problem); return; }
      if (act === 'ask') { const qq = ctx.query || {}; if (ctx.richard?.askLive) ctx.richard.askLive({ video: qq.video, platform: qq.platform, age: qq.age, band: qq.band, kind: qq.kind, metric: qq.metric }); else ctx.toast('RICHARD is not loaded on this page. Reload to try again.', { kind: 'warn' }); return; }
      if (act === 'jump') { const h = root.querySelector('#' + CSS.escape(t.dataset.to || '')) || (t.dataset.to === 'lv-drv-h' ? root.querySelector('#lv-bo-h') || root.querySelector('#lv-det-h') : null); if (h) { h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start' }); } return; }   // L4: straight there (a smooth scroll could stop short on a long page), so never smooth under reduced motion either
      /* R49: the readings at another age, where one can be tried on this Short with a drafted edit: the Short stays open */
      if (act === 'stage-age') { const q0 = ctx.query || {}; nav(qsOf(q0, { age: t.dataset.age, metric: t.dataset.metric || '' }), { replace: true, focus: t.dataset.focus }); return; }
      if (act === 'hl') { UI.hl = UI.hl === t.dataset.drvId ? '' : t.dataset.drvId; paint(root, { ...ctx, doc: ctx.store.get() }); return; }
      const d = driverById(t.dataset.drvId), v = vidOf(ctx.store.get(), (ctx.query || {}).video);
      if (act === 'xp' && d) { experimentDialog(ctx, d, v, t.dataset.pre || ''); return; }
      if (act === 'draft') { const dr = draftableOf(ctx.store.get(), v); if (!v || !dr) { ctx.toast('This Short is already uploaded, scheduled or on its way, so a change in Studio would not reach it.', { kind: 'warn' }); return; }
        const f = t.dataset.field && dr.fields.includes(t.dataset.field) ? t.dataset.field : dr.fields.includes('title') ? 'title' : dr.fields[0];
        draftDialog(ctx, { v, field: f, fields: dr.fields, d: t.dataset.drvId ? d : null }); return; }
      if (act === 'xp-choose') { const x = (ctx.store.get().experiments || []).find(e => e.id === t.dataset.id); if (x) chooseDialog(ctx, root, x); return; }
      if (act === 'stage' && d && v) { stageDialog(ctx, d, v); return; }
      if (act === 'xp-studio') { const x = (ctx.store.get().experiments || []).find(e => e.id === t.dataset.id); if (x) studioDialog(ctx, x); return; }
      /* R47: an experiment that can't run (its Short went out without the change): the same idea again for his next Short, and this one
       * dropped. The dialog says both, exactly; Escape keeps it as it is */
      if (act === 'xp-next') { const id = t.dataset.id, x0 = (ctx.store.get().experiments || []).find(e => e.id === id); if (!x0) return; const xv0 = E.experimentView(ctx.store.get(), x0);
        dialog({ title: 'Try it on the next Short?', body: html`<p>A new experiment with the same idea is created for your next Short: “${xv0.title}”. It measures ${lower(xv0.measureWords)}, against the same baseline. You choose which Short under Experiments when you know it.</p><p>This one, on ${xv0.appliesWords}, is marked as moved to your next Short: it could not run on that Short, so it keeps no result. Nothing on any video changes.</p>`,
          actions: [{ label: 'Keep it as it is' }, { label: 'Try it on the next Short', run: () => { const r = E.tryOnNext(ctx.store, id); if (r.why) ctx.toast(r.why, { kind: 'warn' }); else { ctx.toast('Moved to your next Short. The one that could not run keeps no result.', { kind: 'ok' }); focusSoon(root, `[data-k="xp-item-${CSS.escape(r.id)}"]`); } } }] }); return; }
      if (act === 'xp-drop') { const id = t.dataset.id; dialog({ title: 'Drop this experiment?', body: '<p>It stays in the list as dropped, with no result. Nothing on any video changes.</p>', actions: [{ label: 'Keep it' }, { label: 'Drop it', run: () => { const w = A.updateExperiment(id, { status: 'dropped' }, 'owner'); if (w) ctx.toast(w, { kind: 'warn' }); else focusSoon(root, `[data-k="xp-item-${CSS.escape(id)}"]`); } }] }); return; }
      if (act === 'me-confirm') { const id = t.dataset.id; dialog({ title: 'Did you make this change?', body: '<p>Confirm only once you have changed it yourself in YouTube Studio. Tubeline does not send it.</p>', actions: [{ label: 'Not yet' }, { label: 'Yes, I made it', primary: true, run: () => { const w = A.confirmMetaEdit(id, 'owner'); ctx.toast(w || 'Confirmed. It is listed under “Changes you made by hand” and in your activity list.', { kind: w ? 'warn' : 'ok' }); if (!w) focusSoon(root, '[data-k="lv-made"]'); } }] }); return; }
      /* R48: focus moves to what is now in the dropped change's place (the next drafted change, else RICHARD's readings just below),
       * scrolled only as far as needed: it went to the Short's name at the top of the panel, centred, so the page jumped */
      if (act === 'me-drop') { const w = A.dropMetaEdit(t.dataset.id, 'owner'); ctx.toast(w || 'Dropped. Nothing was sent.', { kind: w ? 'warn' : 'ok' }); if (!w) focusSoon(root, '#lv-det [data-act="me-confirm"], #lv-drv-h, #lv-det-h', { near: true }); }
    });
    root.addEventListener('change', (e) => {
      const s = e.target.closest('form[data-form=cmp] select'); if (!s) return;
      const q0 = ctx.query || {}, patch = { [s.name]: s.value, video: '' };
      /* R48: a new age the chosen number is not counted at: the address says the number shown (views), not the old one, and the line
       * under the choices says why it changed */
      if (s.name === 'age' && q0.metric) {
        const p = mainP(pfOf(q0)), m = info(p, q0.metric);
        if (!metricsAt(p, s.value).some(x => x.key === q0.metric)) { patch.metric = ''; UI.ctlSaid = { hash: qsOf(q0, patch), text: `The number is now Views. ${m.label}: ${m.agesWhy ? `${String(m.agesWhy).replace(/\.$/, '')}.` : `not counted ${AT(s.value)}.`}` }; }
      }
      nav(qsOf(q0, patch), { replace: true, focus: s.dataset.k });
    });
    root.addEventListener('submit', (e) => { if (e.target.closest('form[data-form=cmp]')) e.preventDefault(); });
    root.addEventListener('toggle', (e) => {
      const d = e.target; if (d.matches?.('details.lv-try')) UI.tryOpen = d.open;
      if (d.matches?.('details[data-tbl]')) UI.tblOpen[d.dataset.tbl] = d.open;
    }, true);
    this._root = root;
  },
  update(el, ctx, why) {
    const root = el.querySelector('.lv-root'); if (!root || why === 'ui' || why === 'status' || why === 'audit') return;
    paint(root, ctx);
    if (UI.focus) { const n = root.querySelector(`[data-k="${CSS.escape(UI.focus)}"]`); UI.focus = ''; n?.focus({ preventScroll: true }); }
  },
  destroy() {
    this._root?._io?.disconnect?.(); this._offBusy?.(); this._offBusy = null; clearTimeout(UI.saidTimer); UI.saidTimer = 0;
    if (this._onResize) removeEventListener('resize', this._onResize); this._onResize = null;
    /* R47: the router calls this after the address changed: leaving Live for another screen forgets the Short he had open there */
    if (!/^#\/live(?:[/?]|$)/.test(location.hash)) { UI.away = true; UI.lastVideo = ''; UI.focus = ''; }
  }
};
