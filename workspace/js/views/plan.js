/* Plan (#/plan): Your 10 weeks of Shorts and the Money route. docs/WAVE6-BRIEF.md "Where it lives", sections 1 and 2. Builder B.
 *
 * Address (kept so a reload or a shared link opens the same place):
 *   #/plan  or  #/plan?tab=weeks         Your 10 weeks (the current week open)
 *   #/plan?week=4                        that week open, in view
 *   #/plan?step=sp-hub                   that step's week open, the step in view and focused
 *   #/plan?tab=money                     Money route
 *   #/plan?tab=money&sec=hub             one Money route section (link, places, say, hub, offer, checks, list)
 *
 * Rendering never writes data. Ticks, the start, the money answers, the link page draft and money checks change only through
 * store.ACTIONS, and only when he presses, picks or types. One tick is shared: the Money route checklist and Your 10 weeks show the
 * same `shortsPlan.ticks`. The judges are money.js (planWeek, stepShown, visibleSteps, nextPlanStep, seenHint, placesFor, bioLinkOn,
 * checkSummary, ...) and money-data.js (the words and sources); this file only lays them out.
 * No address he types is ever fetched, previewed or checked: it is shown as text, or as a link he can press.
 */
import { html, raw, esc, chip, demoBadge, tz, dialog } from '../ui.js';
import { ICONS, dayNumber, zoneWords, scopeNote } from '../shell.js';
import { PLATFORMS, PLATFORM_NAMES } from '../contracts.js';
import { PLAN } from '../plan-data.js';
import * as MD from '../money-data.js';
import * as M from '../money.js';

/* ---------- small words ---------- */
const DAY = 864e5;
const SECS = [
  ['link', 'Your money link', 'Your link'],
  ['places', 'Where your link can be tapped', 'Where to tap'],
  ['say', 'What to say in a Short', 'What to say'],
  ['hub', 'Your link page', 'Link page'],
  ['offer', 'Your own small offer', 'Your offer'],
  ['checks', 'Money checks', 'Money checks'],
  ['list', 'Your money steps', 'Checklist']
];
const SEC_NAME = Object.fromEntries(SECS.map(s => [s[0], s[1]]));
const ROUTE_NAME = { overview: 'Overview', research: 'Research', studio: 'Studio', publishing: 'Publishing', live: 'Live', settings: 'Settings' };
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const ucFirst = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDemoText = (s) => /\(demo\)|\.example\b/i.test(String(s || ''));
/** His platforms in plan order (both when unanswered), and their names: "YouTube Shorts", "TikTok", "YouTube Shorts and TikTok". */
const myPlats = (doc) => (doc.profile?.platforms?.length ? PLATFORMS.filter(p => doc.profile.platforms.includes(p)) : [...PLATFORMS]);
const platWords = (doc) => myPlats(doc).map(p => PLATFORM_NAMES[p]).join(' and ');
/** The plan's intro and subtitle for his platforms (R51: with YouTube Shorts only they said "Shorts and TikToks" and "YouTube Shorts
 *  and TikTok"). money.js planWords decides; the fallback (an older money.js) takes the other platform's words out here. */
function planWords(doc) {
  if (typeof M.planWords === 'function') { try { const w = M.planWords(doc); if (w?.intro) return { intro: w.intro, sub: w.sub || `Short vertical videos for ${platWords(doc)}, earning from paid links and one small offer of your own.` }; } catch (e) { console.warn('planWords', e); } }
  return { intro: introFallback(doc), sub: `Short vertical videos for ${platWords(doc)}, earning from paid links and one small offer of your own.` };
}
function introFallback(doc) {
  const mine = myPlats(doc);
  let t = String(PLAN.intro || '');
  if (mine.length === 1) {
    const yt = mine[0] === 'youtube';
    t = t.replace('Shorts and TikToks', yt ? 'Shorts' : 'TikToks')
      .replace(/\(YouTube's Shorts ad share needs ([^,()]+), and TikTok's Creator Rewards needs ([^()]+)\)/, (m, a, b) => yt ? `(YouTube's Shorts ad share needs ${a})` : `(TikTok's Creator Rewards needs ${b})`);
  }
  return t;
}
/** The intro's sources, for his platforms (yt- keys are YouTube's pages, tt- keys TikTok's). */
const introSources = (doc) => (Array.isArray(PLAN.introSrc) ? PLAN.introSrc : []).filter(k => myPlats(doc).includes(/^tt-/.test(k) ? 'tiktok' : /^yt-/.test(k) ? 'youtube' : '') || !/^(tt|yt)-/.test(k));

/** Today as YYYY-MM-DD in his time zone. */
function todayYmd(doc) {
  try { const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz(doc), year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()), g = (k) => f.find(x => x.type === k)?.value;
    return `${g('year')}-${g('month')}-${g('day')}`; } catch { return new Date().toISOString().slice(0, 10); }
}
const ymdDay = (s) => Math.round(Date.parse(s + 'T00:00:00Z') / DAY);
const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
/** "11 Dec 2026" for a YYYY-MM-DD (a calendar date: no time zone moves it): money.js dayWords, the same words as Overview. */
function dayWords(s, { weekday = false } = {}) {
  if (!weekday && typeof M.dayWords === 'function') { const w = M.dayWords(String(s || '').slice(0, 10)); if (w) return w; }
  if (!/^\d{4}-\d\d-\d\d/.test(s || '')) return '';
  try { return new Date(String(s).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', ...(weekday ? { weekday: 'short' } : {}) }); } catch { return s; }
}
/** "11 Dec 2026" for an ISO moment, as the calendar date it fell on in his time zone. */
function isoDayWords(iso, doc) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleDateString('en-GB', { timeZone: tz(doc), day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; }
}
/** "$1,234.50": every money figure with a thousands separator and two decimals (R51: amounts of $1,000 or more read "$1234.50"). */
const usd = (n) => n == null ? 'not given' : (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- module state (screen only: never saved, never data) ---------- */
let cur = null;            // { el, ctx }
let lastHtml = '';
const S = {
  open: new Set(),         // data-open keys of <details> he opened (weeks: 'wk-N', step help: 'how-<id>', ...)
  closed: new Set(),       // data-open keys he closed that open by default
  drafts: {},              // data-k -> text being typed (kept until he leaves the field, so a repaint never loses a keystroke)
  check: null,             // the money check form: { id ('' = new), v: { from, to, earned, spent, clicks, sales, note }, err }
  msg: {},                 // data-k of a control -> a short line under it (a refusal reason, "Copied")
  hit: '',                 // a step a deep link pointed at (outlined until he moves on)
  deep: '',                // the address whose deep link was last honoured (a repaint never scrolls again)
  startKey: ''             // the start date and today's date the start-date lines were written for (forgetStaleStart)
};
const timers = {};

/* How he arrived (R51): a tab of this page, a link or an address he typed opens it at the top (or at the section the address names);
 * only Back, Forward and a reload put it back where he left it. The router remembers each address's scroll ('scroll:' + hash), so
 * "Money route" reopened at a place an earlier visit had reached ("Where your link can be tapped"), skipping "Your money link".
 * The browser says how each move happened (the Navigation API), as on Live. */
const NAV = { type: '' };
try { globalThis.navigation?.addEventListener?.('navigate', (e) => { NAV.type = e.navigationType || ''; }); } catch { /* not offered */ }
function keepPlace() {
  if (NAV.type) return NAV.type === 'traverse' || NAV.type === 'reload';
  /* no move seen since this file loaded: the page as it was loaded (a reload, or Back into it) keeps its place; else the top */
  try { const n = globalThis.navigation; if (n?.activation && n.currentEntry && n.activation.entry?.key === n.currentEntry.key) return ['reload', 'traverse'].includes(n.activation.navigationType); } catch { /* not offered */ }
  return false;
}

/* ---------- plan helpers ---------- */
/** The weeks in order; with a doc, every step in the words for his platforms (money.js allWeeks / stepText: R51, a YouTube-only
 *  owner never reads a TikTok rule in a step). Ids, weeks and order are the same either way. */
const weeksAll = (doc) => (typeof M.allWeeks === 'function' ? M.allWeeks(doc) : PLAN.phases.flatMap(p => p.weeks.map(w => ({ ...w, phase: p }))));
const textOf = (doc, st) => (typeof M.stepText === 'function' ? M.stepText(doc, st) : st);
const shown = (doc, st) => (typeof M.stepShown === 'function' ? M.stepShown(doc, st) : true);
const ticksOf = (doc) => doc.shortsPlan?.ticks || {};
function stepById(id, doc) { for (const w of weeksAll(doc)) { const st = w.steps.find(s => s.id === id); if (st) return { st, w }; } return null; }
function weekStats(doc, w) {
  const t = ticksOf(doc), steps = w.steps.filter(st => shown(doc, st)), done = steps.filter(st => t[st.id]).length;
  return { steps, done, total: steps.length };
}
const STATE_LOOK = { this: ['info', 'now'], complete: ['ok', 'done'], 'catch-up': ['warn', 'behind'], waiting: ['idle', ''], coming: ['idle', ''] };
function weekWords(doc, w, pw) {
  if (typeof M.weekState === 'function') { const ws = M.weekState(doc, w.n), [kind, cls] = STATE_LOOK[ws.state] || ['idle', ''];
    const isNow = pw.started && !pw.over && w.n === pw.n;
    return { label: ws.state === 'complete' && isNow ? 'This week, complete' : ws.words, kind, cls: isNow ? 'now' : cls }; }
  const s = weekStats(doc, w), complete = s.total > 0 && s.done === s.total;
  if (pw.started && !pw.over && w.n === pw.n) return { label: complete ? 'This week, complete' : 'This week', kind: complete ? 'ok' : 'info', cls: 'now' };
  if (complete) return { label: 'Complete', kind: 'ok', cls: 'done' };
  if (pw.started && (w.n < pw.n || pw.over)) return { label: 'Catch up', kind: 'warn', cls: 'behind' };
  return { label: 'Coming up', kind: 'idle', cls: '' };
}
/** Where a step is done: a workspace link, or a plain "Outside Tubeline: ..." line. */
function goParts(go) {
  const g = String(go || '');
  if (!g.startsWith('#/')) return { href: '', words: g || 'Outside Tubeline', outside: true };
  const [path, qs] = g.slice(2).split('?'), q = Object.fromEntries(new URLSearchParams(qs || '')), id = path.split('/')[0];
  if (id === 'plan') {
    if (q.tab === 'money') return { href: g, words: q.sec && SEC_NAME[q.sec] ? `Money route: ${SEC_NAME[q.sec]}` : 'Money route' };
    return { href: '', words: 'On this page', here: true };
  }
  let words = ROUTE_NAME[id] || ucFirst(id);
  if (id === 'research' && q.tab === 'ideas') words = 'Research: Ideas';
  if (id === 'live' && /time|window/.test(qs || '')) words = 'Live: Posting times';
  return { href: g, words };
}
/* money.js paceFor is the one judge (it asks shell.js cadenceOwn whether the number is his, as Overview's "Uploads this week" does) */
const paceWords = (doc) => M.paceFor(doc).words;
/** A seen hint from money.js (a string, or { words, demo }). Hints never tick for him. */
function seenHtml(doc, st) {
  if (typeof M.seenHint !== 'function') return '';
  let h = null; try { h = M.seenHint(doc, st); } catch (e) { console.warn('seenHint', e); return ''; }
  if (!h) return '';
  const words = typeof h === 'string' ? h : h.words || h.text || '';
  if (!words) return '';
  const demo = typeof h === 'object' ? !!h.demo : doc.mode === 'demo';
  return html`<p class="pn-seen small"><span>${words}.</span>${raw(demo ? ' ' + demoBadge() : '')}<span class="xs faint">A hint only: it never ticks the step for you.</span>${raw(seenCountsHtml(doc, h))}</p>`;
}
/** What the hint counts, said beside it (R51: Plan said "1 of 2 out this week" while Overview's "Uploads this week" said "2 of 2
 *  published or scheduled", and neither said why). The count is money.js seenHint's; this only names its days and what it includes. */
function seenCountsHtml(doc, h) {
  const pw = M.planWeek(doc), wk = typeof h === 'object' && h.week ? h.week : 0;
  if (!pw.started || !wk) return '';
  const first = addDays(pw.start, (wk - 1) * 7), last = addDays(first, 6);
  const wd = (y) => { try { return new Date(y + 'T12:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short' }) + ' '; } catch { return ''; } };
  const span = `${wd(first)}${dayWords(first).replace(first.slice(0, 4) === last.slice(0, 4) ? / \d{4}$/ : /$^/, '')} to ${wd(last)}${dayWords(last)}`;
  const cur = typeof h === 'object' ? h.current : false;
  return html`<span class="xs faint pn-seen-how">Plan week ${wk} is ${span}, counted from your start day. Counted: each Short with a YouTube or TikTok upload done on those days, private ones included; a scheduled one once its time has passed.${cur ? ' Overview\'s “Uploads this week” runs Monday to Sunday, includes Shorts scheduled for later and leaves out ones only you can see, so its number can differ.' : ''}</span>`;
}

/* ---------- sources and the Checked / Not confirmed label ---------- */
const READ = MD.READ || '2026-12-11';
const srcOf = (k) => (typeof k === 'string' ? MD.SOURCES?.[k] : k) || null;
const keysOf = (x) => { const k = x?.sources ?? []; return Array.isArray(k) ? k : [k]; };
const OWN = { YouTube: "YouTube's", TikTok: "TikTok's", Amazon: "Amazon's", FTC: "the FTC's" };
function publisherOf(s) {
  if (!s) return '';
  if (s.publisher) return s.publisher;
  try { const h = new URL(s.url).hostname; return /youtube|google/.test(h) ? 'YouTube' : /tiktok/.test(h) ? 'TikTok' : /amazon/.test(h) ? 'Amazon' : /ftc\.gov/.test(h) ? 'FTC' : h; } catch { return ''; }
}
const isChecked = (x) => x?.status === 'checked' || x?.status === MD.CHECKED;
/** "YouTube's own help page", "TikTok's own pages", "the FTC's own guidance pages" for a list of sources. */
function ownPages(list) {
  const pubs = [...new Set(list.map(publisherOf).filter(Boolean))], kinds = [...new Set(list.map(s => s.kind || 'page'))];
  const kind = kinds.length === 1 ? (list.length > 1 ? kinds[0].replace(/page$/, 'pages').replace(/^blog$/, 'blog posts') : kinds[0]) : 'pages';
  return `${pubs.length ? pubs.map(p => OWN[p] || p + "'s").join(' and ') : "the company's"} own ${kind}`;
}
/** money.js statusFor(item) when it is there (it adds "Read more than 3 months ago..." after 90 days); else the same rule here. */
function statusOf(x) {
  if (typeof M.statusFor === 'function') { try { const r = M.statusFor(x); if (r) return r; } catch (e) { console.warn('statusFor', e); } }
  const list = keysOf(x).map(srcOf).filter(Boolean), read = list[0]?.read || READ, d = Date.parse(read + 'T00:00:00Z');
  return { checked: isChecked(x), read, stale: Number.isFinite(d) && Date.now() - d > 90 * DAY, staleWords: '' };
}
function srcLinks(keys) {
  const list = [...new Set((Array.isArray(keys) ? keys : keys ? [keys] : []))].map(srcOf).filter(Boolean);
  if (!list.length) return '';
  const one = (s) => html`<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title || publisherOf(s) + ' page'}<span class="sr-only"> (opens in a new tab)</span></a> <span class="faint">(${publisherOf(s)} ${s.kind || 'page'}${s.pageDate ? `, page dated ${s.pageDate}` : ''}, read ${dayWords(s.read || READ)})</span>`;
  return html`<p class="pn-srcs">${list.length > 1 ? 'Sources' : 'Source'}: ${raw(list.map(one).join('; '))}</p>`;
}
/** The label for one item ({ status, why, sources }): words first, then the look (a tick and the word "Checked" on a plain line;
 *  a dashed box with "?" and the words "Not confirmed" for the rest). Colour is never the only difference. */
function statusLabel(x) {
  const st = statusOf(x), checked = st.status ? st.status === (MD.CHECKED || 'checked') : (st.checked ?? isChecked(x));
  const staleLine = st.stale ? html`<span class="pn-stale">${st.staleWords || 'Read more than 3 months ago: check the page again before you rely on it.'}</span>` : '';
  const list = keysOf(x).map(srcOf).filter(Boolean), read = dayWords(st.read || READ);
  if (checked) {
    const w = st.words && /^Checked\b/.test(st.words) ? st.words.replace(/^Checked\s*/, '') : `on ${ownPages(list)}, ${read}`;
    return html`<p class="pn-status pn-ok"><span class="pn-mark" aria-hidden="true">${raw(ICONS.check)}</span><span><strong>Checked</strong> ${w}.${raw(staleLine)}</span></p>`;
  }
  const why = st.words && /^Not confirmed:/.test(st.words) ? st.words.replace(/^Not confirmed:\s*/, '') : (x.why || 'Tubeline found no page from the company itself that settles this.');
  return html`<p class="pn-status pn-nc"><span class="pn-mark" aria-hidden="true">?</span><span><strong>Not confirmed:</strong> ${why} <span class="faint">${ucFirst(st.readWords || 'read ' + read)}.</span>${raw(staleLine)}</span></p>`;
}
/** A rule or note: its sentence, then its label, then its source links. */
const ruleHtml = (r, { links = true } = {}) => html`<div class="pn-rule">${raw(r.text ? html`<p class="pn-rule-t">${r.text}</p>` : '')}${raw(statusLabel(r))}${raw(links ? srcLinks(keysOf(r)) : '')}</div>`;

/* ---------- copy ---------- */
function copyBtn(k, text, label = 'Copy') {
  const done = S.msg[k] === 'Copied';
  return html`<button type="button" class="btn btn-ghost btn-sm pn-copy" data-copy="${text}" data-k="${k}" aria-describedby="${k}-st">${done ? 'Copied' : label}</button><span class="sr-only" id="${k}-st" role="status">${done ? 'Copied to the clipboard.' : ''}</span>`;
}
async function copyText(k, text) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; }
  catch {
    try { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch { ok = false; }
  }
  S.msg[k] = ok ? 'Copied' : 'Copy did not work in this browser: select the text and copy it yourself.';
  paint(); clearTimeout(timers['copy-' + k]);
  timers['copy-' + k] = setTimeout(() => { if (S.msg[k]) { delete S.msg[k]; paint(); } }, 2500);
}

/* ---------- details open state ---------- */
const isOpen = (key, byDefault = false) => S.open.has(key) || (byDefault && !S.closed.has(key));
const openAttr = (key, byDefault = false) => raw(isOpen(key, byDefault) ? 'open' : '');

/* ---------- text fields: drafts while typing, saved shortly after ---------- */
const val = (k, stored) => (k in S.drafts ? S.drafts[k] : stored ?? '');
function fieldMsg(k) { return S.msg[k] && S.msg[k] !== 'Copied' ? html`<p class="pn-err small" id="${k}-msg" role="alert">${S.msg[k]}</p>` : ''; }

/* =====================================================================================================================
 * Your 10 weeks
 * ===================================================================================================================== */
function stepHtml(doc, st, pw) {
  const t = ticksOf(doc), on = !!t[st.id], id = 'pn-tk-' + st.id, g = goParts(st.go);
  const plats = st.platforms?.length && st.platforms.length < PLATFORMS.length ? st.platforms.map(p => PLATFORM_NAMES[p] + ' only').join(', ') : '';
  const how = Array.isArray(st.how) ? st.how.filter(Boolean) : [];
  const isPost = /^sp-post-w\d+$/.test(st.id);
  return html`<li class="pn-step${on ? ' is-done' : ''}${S.hit === st.id ? ' is-hit' : ''}" id="pn-step-${st.id}" data-step="${st.id}">
    <input type="checkbox" class="check" id="${id}" data-tick="${st.id}" data-k="tk-${st.id}" aria-describedby="${id}-m" ${raw(on ? 'checked' : '')}>
    <div class="pn-step-b">
      <label class="pn-step-t" for="${id}">${st.t}</label>
      ${raw(st.why ? html`<p class="pn-why small">${st.why}</p>` : '')}
      <div class="pn-meta" id="${id}-m">
        ${raw(on ? chip('Done ' + isoDayWords(t[st.id], doc), 'ok') : '')}
        ${raw(chip('Time: ' + (st.time || 'not given'), 'idle'))}${raw(chip('Cost: ' + (st.cost || 'not given'), 'idle'))}
        ${raw(plats ? chip(plats, 'idle') : '')}${raw(st.route ? '<span class="pn-tag">On your Money route</span>' : '')}
        ${raw(g.href ? html`<a class="pn-go" href="${g.href}" data-k="go-${st.id}">Open ${g.words}${raw(ICONS.chev)}</a>` : html`<span class="pn-go-out">${g.words}</span>`)}
      </div>
      ${raw(isPost ? html`<p class="pn-pace small">${paceWords(doc)}${raw(M.paceFor(doc).own ? '' : html` · <a href="#/settings/answer/goals/uploads" data-k="pace-${st.id}">${M.paceFor(doc).n ? 'Pick your own number in Settings' : 'Answer it in Settings'}</a>`)}</p>` : '')}
      ${raw(waitHtml(doc, st))}
      ${raw(st.seen ? seenHtml(doc, { ...st, week: st.week || pw.n && stepById(st.id)?.w.n }) : '')}
      ${raw(how.length ? html`<details class="pn-how" data-open="how-${st.id}" ${openAttr('how-' + st.id, S.hit === st.id)}><summary data-k="how-${st.id}">How to do it <span class="faint">(${plural(how.length, 'line')})</span></summary><ol>${how.map(h => raw(html`<li>${h}</li>`))}</ol></details>` : '')}
    </div>
  </li>`;
}
/** A step that waits for a milestone (money.js stepState 'waiting', e.g. 1,000 TikTok followers): its words, with the number's
 *  source. It is not overdue, so it is never "Catch up". */
function stepStateOf(doc, st) { if (typeof M.stepState !== 'function') return null; try { return M.stepState(doc, st); } catch (e) { console.warn('stepState', e); return null; } }
function waitHtml(doc, st) {
  const ss = stepStateOf(doc, st); if (ss?.state !== 'waiting' || !ss.words) return '';
  return html`<p class="pn-wait small"><span class="pn-tag">Waiting</span> ${ss.words}${raw(ss.wait?.number?.demo ? ' ' + demoBadge() : '')}</p>`;
}
function weekHtml(doc, w, pw) {
  const s = weekStats(doc, w), ww = weekWords(doc, w, pw), key = 'wk-' + w.n;
  const byDefault = pw.started && !pw.over ? w.n === pw.n : !pw.started && w.n === 1;
  const hidden = w.steps.length - s.total;
  return html`<details class="card pn-week${ww.cls ? ' is-' + ww.cls : ''}" id="pn-week-${w.n}" data-open="${key}" ${openAttr(key, byDefault)}>
    <summary data-k="${key}">
      <span class="pn-wk-n" aria-hidden="true">${w.n}</span>
      <span class="pn-wk-tt"><span class="pn-wk-t">Week ${w.n}: ${w.title}</span><span class="pn-wk-g">${w.goal}</span></span>
      <span class="pn-wk-end">${raw(chip(ww.label, ww.kind))}<span class="small faint num">${s.done} of ${s.total}<span class="sr-only"> steps done</span></span>
        <span class="prog pn-wk-prog" aria-hidden="true"><i style="transform:scaleX(${s.total ? s.done / s.total : 0})"></i></span>${raw(ICONS.down.replace('<svg', '<svg class="pn-chev"'))}</span>
    </summary>
    <ul class="pn-steps">${s.steps.map(st => raw(stepHtml(doc, st, pw)))}</ul>
    ${raw(hidden ? html`<p class="xs faint pn-wk-hidden">${plural(hidden, 'step')} of this week ${hidden === 1 ? 'is' : 'are'} hidden for your answers and ${hidden === 1 ? 'does' : 'do'} not count.</p>` : '')}
  </details>`;
}
/** The ticks Start over clears, split as the page counts them (R52: with YouTube Shorts only the dialog said "21 ticks" while the
 *  card said "19 of 39": the other 2 were on TikTok steps hidden for his answers). `shown` is the card's own count (money.js
 *  visibleSteps, ticked); `hidden` is ticks on plan steps hidden for his platforms or money link (kept, not counted); `all` is every
 *  tick restartShortsPlan clears. One function for the card's line, the settings line and the dialog. */
function tickCounts(doc) {
  const t = ticksOf(doc), all = Object.keys(t).length;
  const vis = typeof M.visibleSteps === 'function' ? M.visibleSteps(doc) : weeksAll().flatMap(w => w.steps.filter(st => shown(doc, st)));
  const shownN = vis.filter(st => t[st.id]).length, steps = weeksAll().flatMap(w => w.steps);
  const hid = steps.filter(st => t[st.id] && !vis.some(v => v.id === st.id));
  const mine = myPlats(doc), byPlat = hid.filter(st => st.platforms && !st.platforms.some(p => mine.includes(p))).length;
  return { all, shown: shownN, hidden: hid.length, byPlat, byIf: hid.length - byPlat, other: Math.max(0, all - shownN - hid.length) };
}
/** "19 on steps you see and 2 on TikTok steps hidden for your answers": the words for a split count ('' when nothing is hidden). */
function tickSplitWords(doc, c) {
  if (!c.hidden && !c.other) return '';
  const mine = myPlats(doc), other = PLATFORMS.find(p => !mine.includes(p));
  const parts = [`${c.shown} on steps you see`];
  if (c.byPlat) parts.push(`${c.byPlat} on ${other ? PLATFORM_NAMES[other] + ' ' : ''}${c.byPlat === 1 ? 'step' : 'steps'} hidden for your answers`);
  if (c.byIf) parts.push(`${c.byIf} on ${c.byIf === 1 ? 'a step' : 'steps'} shown only for Amazon Associates`);
  if (c.other) parts.push(`${c.other} from steps no longer in the plan`);
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
function hiddenWords(doc) {
  const mine = doc.profile?.platforms?.length ? doc.profile.platforms : PLATFORMS;
  const all = weeksAll().flatMap(w => w.steps), byPlat = all.filter(st => st.platforms && !st.platforms.some(p => mine.includes(p))).length;
  const byAmazon = all.filter(st => st.onlyIf === 'amazon' && !shown(doc, st) && !(st.platforms && !st.platforms.some(p => mine.includes(p)))).length;
  const out = [];
  if (byPlat && mine.length === 1) out.push(html`${plural(byPlat, 'step is', 'steps are')} hidden: you post on ${PLATFORM_NAMES[mine[0]]} only. <a href="#/settings/answer/format/where" data-k="hid-set">Change this in Settings</a>; your ticks are kept${(() => { const c = tickCounts(doc); return c.byPlat ? ` (${c.byPlat} of the hidden ${c.byPlat === 1 ? 'step is' : 'steps are'} ticked and not counted here)` : ''; })()}.`);
  if (byAmazon) out.push(html`${plural(byAmazon, 'step shows', 'steps show')} only when your program is Amazon Associates (Money route: Your money link).`);
  return out;
}
/** The open steps of earlier weeks, "Catch up" (R52: the week list showed "Catch up" on week 3 while this card named only this
 *  week's next step, so the two said different things until this week was all ticked). money.js stepState is the one judge (the
 *  same state that makes a week's chip "Catch up"; a step waiting for a milestone is never one); money.js catchUpSteps when there. */
function catchUpOf(doc) {
  if (typeof M.catchUpSteps === 'function') { try { const r = M.catchUpSteps(doc); if (Array.isArray(r)) return r; } catch (e) { console.warn('catchUpSteps', e); } }
  return typeof M.visibleSteps === 'function' ? M.visibleSteps(doc).filter(st => st.state?.state === 'catch-up') : [];
}
/** "Catch up: 1 step still open in week 3" (with the first one), shown beside this week's next step. */
function catchUpLine(doc, nx) {
  const list = catchUpOf(doc).filter(st => st.id !== nx?.step?.id); if (!list.length) return '';
  const weeks = [...new Set(list.map(st => st.week))].sort((a, b) => a - b);
  const wk = weeks.length === 1 ? `week ${weeks[0]}` : `weeks ${weeks.slice(0, -1).join(', ')} and ${weeks[weeks.length - 1]}`;
  const first = list[0];
  return html`<p class="small pn-sum-next pn-sum-catch"><span class="pn-tag pn-tag-warn">Catch up</span> <span>${plural(list.length, nx?.catchUp ? 'more step' : 'step', nx?.catchUp ? 'more steps' : 'steps')} still open from ${wk}${list.length > 1 ? '. First:' : ':'}</span> <button type="button" class="pn-linkbtn" data-show-step="${first.id}" data-k="sum-catch">${first.t}</button></p>`;
}
function summaryHtml(doc, pw) {
  const steps = typeof M.visibleSteps === 'function' ? M.visibleSteps(doc) : weeksAll().flatMap(w => w.steps.filter(st => shown(doc, st)));
  const t = ticksOf(doc), done = steps.filter(st => t[st.id]).length, total = steps.length;
  const sp = doc.shortsPlan || {}, cw = weeksAll().find(w => w.n === pw.n);
  const nx = pw.started && typeof M.nextPlanStep === 'function' ? M.nextPlanStep(doc) : null;
  /* once he changes the start date himself, only the sample's earlier ticks are made up (the date is his: say so, never "made up") */
  const ownStart = (doc.audit || []).some(a => a.action === 'plan.start_change' && a.actor === 'owner');
  const demoLine = doc.mode === 'demo' && !sp.restartedAt && pw.started ? html`<p class="xs faint">${ownStart ? 'The sample channel\'s earlier ticks were made up for the demo; the start date is the one you chose.' : 'The sample channel\'s start date and earlier ticks were made up for the demo.'} Ticks you add are saved in this browser.</p>` : '';
  let head;
  if (!pw.started) head = html`<p class="pn-sum-t">Your 10 weeks have not started</p>
      <p class="small muted">Week 1 starts the day you press Start, or the day you tick your first step.</p>
      <div class="row-flex"><button type="button" class="btn btn-primary" data-start data-k="start">Start week 1 today</button></div>${raw(fieldMsg('start'))}`;
  else if (pw.over) {
    const nxt = stepById('sp-next-10', doc);
    head = html`<p class="pn-sum-t">Your 10 weeks are over</p>
      <p class="small muted">Started ${dayWords(sp.start)}. You ticked ${done} of ${total} steps.</p>
      ${raw(nxt ? html`<p class="small">Next: <button type="button" class="pn-linkbtn" data-show-step="sp-next-10" data-k="sum-next10">${nxt.st.t}</button>${t['sp-next-10'] ? ' (done)' : ''}</p>` : '')}`;
  } else head = html`<p class="pn-sum-t">Week ${pw.n} of ${pw.of}${cw ? `: ${cw.title}` : ''}</p>
      <p class="small muted">${startedWords(doc, pw)} Weeks count calendar days in your time zone (${zoneWords(doc)}).</p>
      ${raw(nx?.step ? html`<p class="small pn-sum-next">${raw(nx.catchUp ? html`<span class="pn-tag pn-tag-warn">Catch up, week ${nx.week}</span>` : 'Next:')} <button type="button" class="pn-linkbtn" data-show-step="${nx.step.id}" data-k="sum-next">${nx.step.t}</button> <span class="faint pn-nowrap">Time: ${nx.step.time}</span></p>${raw(catchUpLine(doc, nx))}` : html`<p class="small">Every step up to this week is ticked.</p>`)}`;
  const hid = hiddenWords(doc);
  return html`<section class="card pn-sum" aria-labelledby="pn-sum-h">
    <h2 id="pn-sum-h" class="sr-only">Where your 10 weeks stand</h2>
    <div class="pn-sum-main">${raw(head)}
      <div class="pn-sum-prog"><div class="row-flex pn-sum-row"><span class="small">Steps ticked</span><span class="small num">${done} of ${total}</span></div>
        <div class="prog" role="progressbar" aria-label="Steps ticked in your 10 weeks" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" aria-valuetext="${done} of ${total}"><i style="transform:scaleX(${total ? done / total : 0})"></i></div></div>
      ${raw(hid.length ? html`<p class="xs muted pn-sum-hid">${hid.map(h => raw(h + ' '))}</p>` : '')}
      ${raw(demoLine)}
    </div>
    ${raw(settingsHtml(doc, pw))}
  </section>`;
}
/** "Started 4 Dec 2026, 7 days ago." From planWeek's day count in his time zone, so it is true there. R51: a start set while
 *  Settings had a zone already in the next day (Auckland) read "today" back in US Central, where that day had not come yet. */
function startedWords(doc, pw) {
  const d = dayWords(pw.start);
  if (pw.day > 0) return `Started ${d}, ${plural(pw.day, 'day')} ago.`;
  if (pw.day === 0) return `Started ${d}, today.`;
  return `Your start date, ${d}, is ${pw.day === -1 ? 'tomorrow' : plural(-pw.day, 'day') + ' from now'} in your time zone: week 1 has not begun here yet. To count from today, change the start date under Plan settings.`;
}
function settingsHtml(doc, pw) {
  const today = todayYmd(doc), sp = doc.shortsPlan || {}, c = tickCounts(doc), split = tickSplitWords(doc, c);
  return html`<details class="pn-settings" data-open="settings" ${openAttr('settings')}>
    <summary data-k="settings">Plan settings${raw(ICONS.down.replace('<svg', '<svg class="pn-chev"'))}</summary>
    <div class="pn-settings-b">
      ${raw(pw.started ? html`<div class="field"><label for="pn-start-d">Change the start date</label>
        <div class="row-flex pn-inline"><input class="input" type="date" id="pn-start-d" data-k="start-d" max="${today}" value="${val('start-d', sp.start > today ? today : sp.start)}" aria-describedby="pn-start-d-h${S.msg['start-d'] ? ' start-d-msg' : ''}">
        <button type="button" class="btn btn-ghost btn-sm" data-start-change data-k="start-change">Save the start date</button></div>
        <p class="xs faint" id="pn-start-d-h">Today or an earlier day. Your ticks are kept.${sp.start > today ? ` Your start date now is ${dayWords(sp.start)}, after today (${dayWords(today)}) in your time zone, so the box shows today.` : ''}</p>${raw(fieldMsg('start-d'))}</div>
        <div class="pn-over"><p class="small">Start over clears ${c.all ? (split ? `all ${plural(c.all, 'tick')} of these 10 weeks (${split})` : `the ${plural(c.all, 'tick')} of these 10 weeks`) : 'the start date of these 10 weeks (nothing is ticked)'}${c.all ? ' and the start date' : ''}. Nothing else changes.</p>
        <button type="button" class="btn btn-ghost btn-sm" data-restart data-k="restart">Start over…</button></div>`
      : html`<div class="field"><label for="pn-start-d">Start on an earlier day</label>
        <div class="row-flex pn-inline"><input class="input" type="date" id="pn-start-d" data-k="start-d" max="${today}" value="${val('start-d', '')}" aria-describedby="pn-start-d-h${S.msg['start-d'] ? ' start-d-msg' : ''}">
        <button type="button" class="btn btn-ghost btn-sm" data-start-on data-k="start-on">Start on this day</button></div>
        <p class="xs faint" id="pn-start-d-h">If you began before today. Today or an earlier day.</p>${raw(fieldMsg('start-d'))}</div>`)}
    </div>
  </details>`;
}
function weeksTab(doc) {
  const pw = M.planWeek(doc);
  /* once he has started, where he stands comes first (on a phone the intro would push it below the fold); before that the intro explains */
  const intro = html`<div class="pn-intro-b"><p class="pn-intro">${planWords(doc).intro}</p>${raw(srcLinks(introSources(doc)))}</div>`, sum = summaryHtml(doc, pw);
  return html`${raw(pw.started ? sum + intro : intro + sum)}
    ${PLAN.phases.map((p, i) => raw(html`<section class="pn-phase" aria-labelledby="pn-ph-${i}">
      <div class="pn-phase-h"><h2 id="pn-ph-${i}">Weeks ${p.weeks[0].n} to ${p.weeks[p.weeks.length - 1].n}: ${p.name}</h2>${raw(p.sub ? html`<p class="small muted">${p.sub}</p>` : '')}</div>
      ${p.weeks.map(w => raw(weekHtml(doc, { ...w, steps: w.steps.map(st => ({ ...textOf(doc, st), week: w.n })) }, pw)))}
    </section>`))}`;
}

/* =====================================================================================================================
 * Money route
 * ===================================================================================================================== */
function secHead(key, n, sub = '') {
  return html`<div class="pn-sec-h"><span class="pn-sec-n" aria-hidden="true">${n}</span><div><h2 id="pn-h-${key}" tabindex="-1" data-k="h-${key}">${SEC_NAME[key]}</h2>${raw(sub ? html`<p class="small muted">${sub}</p>` : '')}</div></div>`;
}
function radio(name, value, label, checked, k, extra = '') {
  return html`<label class="pn-radio"><input type="radio" name="${name}" value="${value}" data-k="${k}" ${raw(checked ? 'checked' : '')} ${raw(extra)}><span>${label}</span></label>`;
}
/** An address he typed: a link he can press (never fetched); the demo's `.example` addresses are plain text. */
function addressHtml(s) {
  const a = String(s || '').trim(); if (!a) return '';
  if (isDemoText(a) || /\s/.test(a.replace(/\s*\(demo\)\s*$/i, ''))) return html`<span class="pn-addr">${a}</span>`;
  const href = /^https?:\/\//i.test(a) ? a : 'https://' + a;
  try { const u = new URL(href); if (!/^https?:$/.test(u.protocol)) return html`<span class="pn-addr">${a}</span>`; } catch { return html`<span class="pn-addr">${a}</span>`; }
  return html`<a class="pn-addr" href="${href}" target="_blank" rel="noopener noreferrer">${a}<span class="sr-only"> (opens in a new tab)</span></a>`;
}

/* 1a. Your money link */
function linkSec(doc) {
  const l = doc.money?.link || {}, kind = l.kind || '', MW = MD.MONEY_WORDS || {}, K = MW.kinds || {};
  return html`<section class="card pn-sec" id="pn-s-link" aria-labelledby="pn-h-link">
    ${raw(secHead('link', 1))}
    <fieldset class="pn-fs"><legend>What you will link to</legend>
      <div class="pn-radios">${raw(radio('pn-kind', 'own', K.own || 'My own small offer', kind === 'own', 'kind-own', 'data-money-kind'))}${raw(radio('pn-kind', 'affiliate', K.affiliate || 'One affiliate program', kind === 'affiliate', 'kind-aff', 'data-money-kind'))}${raw(radio('pn-kind', '', K[''] || 'Not decided yet', !kind, 'kind-none', 'data-money-kind'))}</div>
    </fieldset>
    <div class="pn-form">
      <div class="field"><label for="pn-l-name">Name of the product or offer</label><input class="input" id="pn-l-name" maxlength="80" data-k="l-name" data-money="link.name" value="${val('l-name', l.name)}" autocomplete="off"></div>
      ${raw(kind === 'affiliate' ? html`<div class="field"><label for="pn-l-prog">Which program</label>
        <select class="input" id="pn-l-prog" data-k="l-prog" data-money-sel="link.program"><option value="" ${raw(!l.program ? 'selected' : '')}>Not chosen yet</option><option value="amazon" ${raw(l.program === 'amazon' ? 'selected' : '')}>Amazon Associates</option><option value="other" ${raw(l.program === 'other' ? 'selected' : '')}>Other</option></select></div>
        ${raw(l.program === 'other' ? html`<div class="field"><label for="pn-l-pn">Name of the program</label><input class="input" id="pn-l-pn" maxlength="80" data-k="l-pn" data-money="link.programName" value="${val('l-pn', l.programName)}" autocomplete="off" aria-describedby="pn-l-pn-h">
          <p class="xs muted" id="pn-l-pn-h">${MW.otherProgram || "Tubeline has checked only Amazon Associates' rules. Read your program's own terms."}</p></div>` : '')}
        ${raw(l.program === 'amazon' && Array.isArray(MD.PROGRAM_RULES) ? html`<div class="pn-rules-box"><h3 class="pn-h3">Amazon Associates' rules</h3><ul class="pn-rules">${MD.PROGRAM_RULES.map(r => raw(html`<li>${raw(ruleHtml(r))}</li>`))}</ul>${raw(MW.noAmazonRates ? html`<p class="xs muted">${MW.noAmazonRates}</p>` : '')}${raw(stepLine(doc, 'sp-amazon-when'))}</div>` : '')}` : '')}
      <div class="field"><label for="pn-l-hub">Your link page address <span class="faint">(optional)</span></label><input class="input" id="pn-l-hub" maxlength="200" data-k="l-hub" data-money="link.hubUrl" value="${val('l-hub', l.hubUrl)}" autocomplete="off" inputmode="url" aria-describedby="pn-l-hub-h">
        <p class="xs faint" id="pn-l-hub-h">Kept as text. Tubeline never opens, previews or checks it. See "Your link page" below.</p>
        ${raw(l.hubUrl ? html`<p class="small">Your link page: ${raw(addressHtml(l.hubUrl))}${raw(isDemoText(l.hubUrl) ? ' <span class="xs faint">(a made-up address for the demo, so it is not a link)</span>' : '')}</p>` : '')}</div>
    </div>
    <p class="pn-principle">${MW.principle || 'One link page, linked from every place viewers can tap. Your Shorts say where it is.'}</p>
    ${raw(stepLine(doc, 'sp-pick-link'))}
  </section>`;
}

/* 1b. Where your link can be tapped */
const TAP_KIND = { yes: 'ok', no: 'bad', later: 'warn', unconfirmed: 'idle' };
/** Is a place secondary (he cannot use it yet, or it is not for him)? placesFor / money-data decide (`secondary`). */
const placeLater = (p) => (typeof p.secondary === 'boolean' ? p.secondary : !!p.mark);
/** His own state at a place (money.js placesFor `you`): words, and a number only when Tubeline has one (with its source and date). */
function numberHtml(doc, p) {
  const y = p.you || {}, n = y.number;
  if (!y.words && !n) return '';
  /* R52: the account type the demo filled in is not his answer until he picks: money.js rewardsFor words it from accountFromDemo
   * (the same judge as the account-type card's "Filled in for the made-up channel"); the line carries the demo badge as the card does */
  const filled = p.id === 'tt-rewards' && acctFilled(doc);
  return html`<div class="pn-num small"><p>${y.words || ''}${raw(filled ? ' ' + demoBadge() : '')}</p>${raw(n ? html`<p class="xs muted">${n.words}${raw(n.demo ? ' ' + demoBadge() : '')}</p>` : '')}</div>`;
}
function stepLine(doc, id) {
  const f = id && stepById(id, doc); if (!f || !shown(doc, f.st)) return '';
  const on = !!ticksOf(doc)[id];
  return html`<p class="xs pn-pn-step">Your plan step: <a href="#/plan?tab=money&amp;step=${id}" data-k="pls-${id}">${f.st.t}</a> <span class="faint">(week ${f.w.n}, ${on ? 'done' : 'not ticked yet'})</span></p>`;
}
function placeCard(doc, p) {
  const later = placeLater(p), notes = Array.isArray(p.notes) ? p.notes : [];
  const row = (label, v) => v ? html`<div class="pn-pn-row"><dt>${label}</dt><dd>${v}</dd></div>` : '';
  const keys = [...keysOf(p), ...notes.flatMap(keysOf)];
  return html`<li class="pn-place${later ? ' is-later' : ''}" id="pn-pn-${p.id}">
    <div class="pn-pn-top"><h4>${p.name}</h4><span class="pn-tap">Can viewers tap a link here? ${raw(chip(p.tap || 'Not confirmed', TAP_KIND[p.tapKind] || 'idle'))}</span></div>
    ${raw(p.markWords ? html`<p class="pn-later small"><strong>${p.markWords}</strong></p>` : p.reasonNow ? html`<p class="pn-later small"><strong>${p.reasonNow}</strong></p>` : '')}
    <dl class="pn-pn-kv">${raw(row('Where', p.where))}${raw(row('Who can use it', p.who))}${raw(row('What to do', p.todo))}${raw(row('What to say in the Short', p.say))}</dl>
    ${raw(numberHtml(doc, p))}
    ${raw(statusLabel(p))}
    ${notes.map(n => raw(ruleHtml(n, { links: false })))}
    ${raw(stepLine(doc, p.step))}
    ${raw(srcLinks(keys))}
  </li>`;
}
/** Was the TikTok account type filled in for the made-up channel (the demo's answer, not changed by him)? money.js accountFromDemo
 *  is the one judge (the Creator Rewards words and RICHARD read it too); the rule below is only for an older money.js. */
const acctFilled = (doc) => {
  if (typeof M.accountFromDemo === 'function') { try { return !!M.accountFromDemo(doc); } catch (e) { console.warn('accountFromDemo', e); } }
  return doc.mode === 'demo' && !!doc.money?.demo && !!doc.money?.tiktokAccount && !(doc.audit || []).some(e => e.action === 'money.tiktok_account' && e.actor === 'owner');
};
function accountCard(doc) {
  const a = doc.money?.tiktokAccount || '', T = MD.ACCOUNT_TYPES || {}, filled = acctFilled(doc);
  const col = (v) => { const c = T[v] || { name: ucFirst(v), points: [] };
    return html`<label class="pn-acct${a === v ? ' is-on' : ''}"><span class="pn-acct-h"><input type="radio" name="pn-acct" value="${v}" data-acct data-k="acct-${v}" ${raw(a === v ? 'checked' : '')}><strong>${c.name}</strong></span><ul>${(c.points || []).map(x => raw(html`<li>${x}</li>`))}</ul></label>`; };
  const lines = Array.isArray(T.lines) ? T.lines : [];
  return html`<div class="pn-acct-card" role="group" aria-labelledby="pn-acct-h">
    <h4 id="pn-acct-h">TikTok account type (in TikTok’s settings)</h4>
    <p class="small">TikTok calls its two types Personal and Business. This is the setting on your brand’s TikTok account, not your own personal TikTok, which Tubeline never uses.</p>
    <p class="small muted">Your choice, set out side by side: Tubeline does not recommend one. ${a ? (filled ? `Filled in for the made-up channel: ${ucFirst(a)} (demo). Change it, or clear it and pick again, to give your own answer.` : `Your answer: ${ucFirst(a)}.`) : 'Not chosen yet.'}${raw(filled ? ' ' + demoBadge() : '')}</p>
    <div class="pn-acct-cols">${raw(col('personal'))}${raw(col('business'))}</div>
    ${lines.map(l => raw(ruleHtml(l, { links: false })))}
    ${raw(srcLinks(lines.flatMap(keysOf)))}
    ${raw(a ? html`<button type="button" class="pn-linkbtn xs" data-acct-clear data-k="acct-clear">${filled ? 'Clear the demo answer' : 'Clear my answer'}</button>` : '')}
    ${raw(stepLine(doc, 'sp-tt-account'))}
    ${raw(a === 'business' ? verifiedHtml(doc) : '')}
  </div>`;
}
/* R52: a business account's bio link comes once TikTok verifies the business. Tubeline cannot see that, so it is his answer here
 * (store.ACTIONS.setMoney tiktokVerified); money.js bioLinkOn counts the bio link as on only with this answer AND the plan step
 * that adds the link (shown under it). Choosing "Business" alone never turns it on. */
function verifiedHtml(doc) {
  const on = typeof M.businessVerified === 'function' ? M.businessVerified(doc) : !!doc.money?.tiktokVerified, V = M.VERIFIED_WORDS || {};
  return html`<div class="pn-verified">
    <label class="pn-verified-l" for="pn-acct-verified"><input type="checkbox" id="pn-acct-verified" data-acct-verified data-k="acct-verified" aria-labelledby="pn-acct-verified-t" aria-describedby="pn-acct-verified-s" ${raw(on ? 'checked' : '')}><strong id="pn-acct-verified-t">${V.label || 'TikTok has verified my business'}</strong></label>
    <p class="xs muted" id="pn-acct-verified-s">${V.help || ''}</p>
    ${raw(stepLine(doc, 'sp-tt-1000'))}
  </div>`;
}
/** No place on a platform can be tapped for him yet: money.js placesSummary says so and names his next goal there (R51). */
function placesLine(doc, pf) {
  let r = null; if (typeof M.placesSummary === 'function') { try { r = M.placesSummary(doc, pf); } catch (e) { console.warn('placesSummary', e); } }
  if (!r?.line) return html`No place on ${PLATFORM_NAMES[pf]} can be tapped for you yet: the reasons are below.`;
  /* a number in the line (the demo's 286 followers) carries its source and date, and the demo badge, as on the place's card */
  const n = r.goal?.you?.number;
  return html`${r.line}${raw(n?.words ? html`<span class="xs muted pn-none-n">${n.words}${raw(n.demo ? ' ' + demoBadge() : '')}</span>` : '')}`;
}
function placesSec(doc) {
  const mine = doc.profile?.platforms?.length ? doc.profile.platforms : PLATFORMS;
  let places = [];
  try { places = typeof M.placesFor === 'function' ? M.placesFor(doc) || [] : []; } catch (e) { console.warn('placesFor', e); }
  if (!places.length && Array.isArray(MD.PLACES)) places = MD.PLACES.filter(p => mine.includes(p.platform));
  const groups = PLATFORMS.filter(p => mine.includes(p)).map(pf => {
    const list = places.filter(p => p.platform === pf), now = list.filter(p => !placeLater(p)), later = list.filter(placeLater);
    return html`<div class="pn-plat">
      <h3 id="pn-plat-${pf}">${PLATFORM_NAMES[pf]}</h3>
      ${raw(now.length ? html`<ul class="pn-places" aria-label="${PLATFORM_NAMES[pf]}: places viewers can tap">${now.map(p => raw(placeCard(doc, p)))}</ul>` : html`<p class="small pn-none">${raw(placesLine(doc, pf))}</p>`)}
      ${raw(pf === 'tiktok' ? accountCard(doc) : '')}
      ${raw(later.length ? html`<details class="pn-later-box" data-open="later-${pf}" ${openAttr('later-' + pf)}><summary data-k="later-${pf}">Not now, or not for you: ${plural(later.length, 'place')} on ${PLATFORM_NAMES[pf]}${raw(ICONS.down.replace('<svg', '<svg class="pn-chev"'))}</summary>
        <ul class="pn-places pn-places-later">${later.map(p => raw(placeCard(doc, p)))}</ul></details>` : '')}
    </div>`;
  });
  const rules = Array.isArray(MD.CHANNEL_RULES) && mine.includes('youtube') ? MD.CHANNEL_RULES : [];
  return html`<section class="card pn-sec" id="pn-s-places" aria-labelledby="pn-h-places">
    ${raw(secHead('places', 2, 'The places viewers can tap first. Places you cannot use yet, or that are not for you, come after them with the reason.'))}
    ${groups.map(g => raw(g))}
    ${raw(rules.length ? html`<div class="pn-rules-box">${rules.map(r => raw(ruleHtml(r)))}</div>` : '')}
  </section>`;
}

/* 1c. What to say in a Short */
function sayBlock(doc, key, b) {
  const mine = doc.profile?.platforms?.length ? doc.profile.platforms : PLATFORMS;
  /* discloseFor has already kept his platforms' lines, in their words for him; the filter is for an older money.js */
  const lines = (b?.lines || []).filter(l => !l.platforms || l.platforms.some(p => mine.includes(p)));
  if (!lines.length) return '';
  const k = doc.money?.link?.kind, yours = (key === 'affiliate' && k === 'affiliate') || (key === 'own' && k === 'own');
  return html`<div class="pn-say${key === 'never' ? ' is-never' : ''}" id="pn-say-${key}">
    <h3>${b.title}${raw(yours ? ' <span class="pn-tag">Your money link</span>' : '')}</h3>
    <ul class="pn-say-l">${lines.map(l => raw(html`<li>
      <p><strong>${l.head}</strong>${raw(l.say ? html`: <q class="pn-q">${l.say}</q>` : '')}</p>
      ${raw(l.say ? html`<div class="row-flex pn-say-copy">${raw(copyBtn('say-' + l.id, l.say))}</div>` : '')}
      ${raw(l.text ? html`<p class="small muted">${l.text}</p>` : '')}
      ${raw(statusLabel(l))}${raw(srcLinks(keysOf(l)))}</li>`))}</ul>
  </div>`;
}
function saySec(doc) {
  /* money.js discloseFor: each block's lines for his platforms, in the words for an owner on one platform (R51) */
  let D = null; if (typeof M.discloseFor === 'function') { try { D = M.discloseFor(doc); } catch (e) { console.warn('discloseFor', e); } }
  D = D || MD.DISCLOSE || {}; const order = ['affiliate', 'own', 'none', 'hub', 'never'];
  const keys = [...order.filter(k => D[k]), ...Object.keys(D).filter(k => !order.includes(k))];
  return html`<section class="card pn-sec" id="pn-s-say" aria-labelledby="pn-h-say">
    ${raw(secHead('say', 3, 'One block per kind of Short. Studio and Publishing look for these words in your Shorts.'))}
    ${raw(keys.map(k => sayBlock(doc, k, D[k])).join('') || '<p class="small muted">The words are being written.</p>')}
  </section>`;
}

/* 1d. Your link page */
const hubItems = (doc) => doc.money?.hub?.items || [];
function hubDisclosures(doc) {
  const items = hubItems(doc), paid = items.filter(i => i.kind === 'paid');
  const H = MD.HUB || {}, hubLines = MD.DISCLOSE?.hub?.lines || [];   // the sentences themselves (Amazon's exact words never change)
  const general = H.paidLine || 'Some links here are paid links: I earn a commission if you buy through them.';
  const amazonSentence = hubLines.find(l => l.id === 'hub-amazon-line')?.say || 'As an Amazon Associate I earn from qualifying purchases.';
  const amazon = doc.money?.link?.program === 'amazon' || paid.some(i => /amazon\.|amzn\./i.test(i.url));
  return [...(paid.length ? [general] : []), ...(amazon ? [amazonSentence] : [])];
}
function hubText(doc) {
  const items = hubItems(doc), own = items.filter(i => i.kind === 'own'), paid = items.filter(i => i.kind === 'paid');
  const lines = [...hubDisclosures(doc), ''];
  for (const i of own) lines.push(`${i.label || 'Untitled'}${i.url ? ` - ${i.url}` : ''}`);
  for (const i of paid) lines.push(`${i.label || 'Untitled'} (Paid link)${i.url ? ` - ${i.url}` : ''}`);
  return lines.join('\n').replace(/^\n/, '').trim();
}
function hubSec(doc) {
  const items = hubItems(doc), own = items.filter(i => i.kind === 'own'), paid = items.filter(i => i.kind === 'paid');
  let rules = null; if (typeof M.hubRulesFor === 'function') { try { rules = M.hubRulesFor(doc); } catch (e) { console.warn('hubRulesFor', e); } }
  rules = Array.isArray(rules) ? rules : Array.isArray(MD.HUB_RULES) ? MD.HUB_RULES : [];   // his platforms' words (R51)
  const ruleLi = (r) => html`<li>${raw(ruleHtml(r))}</li>`;
  const H = MD.HUB || {}, maxPaid = H.maxPaid || 5;
  const row = (i, n) => html`<li class="pn-hub-row" data-hub="${i.id}">
    <div class="field"><label for="pn-hl-${i.id}">Label</label><input class="input" id="pn-hl-${i.id}" maxlength="80" data-k="hl-${i.id}" data-hub-f="label" data-hub-id="${i.id}" value="${val('hl-' + i.id, i.label)}" autocomplete="off"></div>
    <div class="field"><label for="pn-hk-${i.id}">Kind</label><select class="input" id="pn-hk-${i.id}" data-k="hk-${i.id}" data-hub-f="kind" data-hub-id="${i.id}"><option value="own" ${raw(i.kind === 'own' ? 'selected' : '')}>Your own</option><option value="paid" ${raw(i.kind === 'paid' ? 'selected' : '')}>Paid link</option></select></div>
    <div class="field"><label for="pn-hu-${i.id}">Address <span class="faint">(text only)</span></label><input class="input" id="pn-hu-${i.id}" maxlength="300" data-k="hu-${i.id}" data-hub-f="url" data-hub-id="${i.id}" value="${val('hu-' + i.id, i.url)}" autocomplete="off" inputmode="url"></div>
    <div class="pn-hub-acts">
      <button type="button" class="btn btn-quiet btn-sm" data-hub-up="${i.id}" data-k="hup-${i.id}" ${raw(n === 0 ? 'aria-disabled="true"' : '')} aria-label="Move “${esc(i.label || 'this link')}” up">${raw(ICONS.arrowUp)}</button>
      <button type="button" class="btn btn-quiet btn-sm" data-hub-down="${i.id}" data-k="hdn-${i.id}" ${raw(n === items.length - 1 ? 'aria-disabled="true"' : '')} aria-label="Move “${esc(i.label || 'this link')}” down">${raw(ICONS.arrowDown)}</button>
      <button type="button" class="btn btn-quiet btn-sm" data-hub-rm="${i.id}" data-k="hrm-${i.id}" aria-label="Remove “${i.label || 'this link'}”">Remove</button>
    </div>
  </li>`;
  const disc = hubDisclosures(doc);
  const preview = html`<div class="pn-prev" role="group" aria-label="Preview of your link page, drawn by Tubeline">
    ${raw(disc.length ? html`<div class="pn-prev-disc">${disc.map(d => raw(html`<p>${d}</p>`))}</div>` : '')}
    <ul class="pn-prev-l">${own.map(i => raw(html`<li class="is-own"><span>${i.label || 'Untitled'}</span><span class="xs faint">${i.url}</span></li>`))}${paid.map(i => raw(html`<li><span>${i.label || 'Untitled'} <span class="pn-paid">Paid link</span></span><span class="xs faint">${i.url}</span></li>`))}</ul>
    ${raw(!items.length ? '<p class="small muted">Add your first link to see the page.</p>' : '')}
    <p class="xs faint">Your own offer comes first and every paid link says "Paid link". The preview puts these in itself; you cannot take them out.</p>
  </div>`;
  return html`<section class="card pn-sec" id="pn-s-hub" aria-labelledby="pn-h-hub">
    ${raw(secHead('hub', 4, 'A plan and a draft, not a website: Tubeline does not publish or host it.'))}
    <p class="small">${H.what || 'One page you own or control, listing your own offer first, then at most 5 paid links, each labelled "Paid link", with the disclosure sentence or sentences at the top.'}</p>
    ${raw(rules.length ? html`<h3 class="pn-h3">Rules it follows</h3><ul class="pn-rules">${rules.map(r => raw(ruleLi(r)))}</ul>` : '')}
    <h3 class="pn-h3" id="pn-hub-dh">Your draft</h3>
    <div class="pn-hub">
      <div class="pn-hub-ed">
        <ol class="pn-hub-list" aria-labelledby="pn-hub-dh">${items.map((i, n) => raw(row(i, n)))}</ol>
        <div class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-hub-add data-k="hub-add" ${raw(items.length >= 12 ? 'aria-disabled="true"' : '')}>Add a link</button>
          ${raw(items.length >= 12 ? '<span class="xs faint">The draft holds at most 12 links.</span>' : '')}
          ${raw(paid.length > maxPaid ? html`<span class="pn-tag pn-tag-warn">${paid.length} paid links: the plan is at most ${maxPaid}</span>` : '')}</div>
        <p class="xs faint">${H.draft || 'Addresses are kept as text: never opened or checked.'}</p>
      </div>
      <div class="pn-hub-pv"><div class="row-flex pn-pv-h"><h4>Preview</h4>${raw(copyBtn('hub-copy', hubText(doc), 'Copy as text'))}</div>${raw(preview)}${raw(fieldMsg('hub-copy'))}</div>
    </div>
    <p class="small pn-principle">Where to put it online is your choice: ${ucFirst(H.where || 'Any page you control. Keep it separate from the Tubeline guide.').replace(/^./, c => c.toLowerCase())}</p>
  </section>`;
}

/* 1e. Your own small offer */
function offerSec(doc) {
  const o = doc.money?.offer || {};
  const f = (k, key, label, max, hint = '', area = false) => html`<div class="field"><label for="pn-o-${k}">${label}</label>${raw(area
    ? html`<textarea class="input pn-ta" id="pn-o-${k}" rows="2" maxlength="${max}" data-k="o-${k}" data-money="offer.${key}">${val('o-' + k, o[key])}</textarea>`
    : html`<input class="input" id="pn-o-${k}" maxlength="${max}" data-k="o-${k}" data-money="offer.${key}" value="${val('o-' + k, o[key])}" autocomplete="off">`)}${raw(hint ? html`<p class="xs faint">${hint}</p>` : '')}</div>`;
  return html`<section class="card pn-sec" id="pn-s-offer" aria-labelledby="pn-h-offer">
    ${raw(secHead('offer', 5, 'A printable, a template or a short guide of your own.'))}
    <div class="pn-form pn-form-2">
      ${raw(f('name', 'name', 'Name', 80))}${raw(f('price', 'price', 'Price', 20, 'As you write it. Tubeline does no money sums with it.'))}
      ${raw(f('promise', 'promise', 'One-sentence promise', 160, '', true))}${raw(f('where', 'where', 'Where people buy it', 200, 'Kept as text, never opened.'))}
    </div>
    <p class="small muted">${MD.MONEY_WORDS?.offerFees || 'Payment and shop services have their own fees and rules. Tubeline has not checked them.'}</p>
    ${raw(stepLine(doc, 'sp-own-offer'))}
  </section>`;
}

/* 1f. Money checks */
function chargedIn(doc, from, to) {
  if (typeof M.chargedThrough === 'function') { try { const r = M.chargedThrough(doc, from, to); if (r != null) return typeof r === 'number' ? r : r.amount ?? 0; } catch (e) { console.warn('chargedThrough', e); } }
  if (!from || !to) return 0;
  const a = ymdDay(from), b = ymdDay(to); let sum = 0;
  for (const v of doc.videos || []) for (const t of v.variants || []) for (const c of t.costs || []) {
    if (c.estimate !== false) continue; const d = dayNumber(c.at, doc); if (d >= a && d <= b) sum += Number(c.amount) || 0;
  }
  return Math.round(sum * 100) / 100;
}
function summaryOf(c) {
  if (typeof M.checkSummary === 'function') return M.checkSummary(c);
  const net = c.earned != null && c.spent != null ? Math.round((c.earned - c.spent) * 100) / 100 : null;
  return { net, profitable: net == null ? null : net > 0, words: net == null ? 'Not added up' : net > 0 ? 'Profitable: yes' : 'Profitable: not yet' };
}
function checkRow(doc, c) {
  const s = summaryOf(c), demo = c.source === 'demo';
  const dd = (label, v) => html`<div><dt>${label}</dt><dd class="num">${v}</dd></div>`;
  return html`<li class="pn-chk" id="pn-chk-${c.id}">
    <div class="pn-chk-top"><strong>${dayWords(c.from)} to ${dayWords(c.to)}</strong>
      <span class="pn-src${demo ? ' pn-src-demo' : ''}">${s.sourceWords || (demo ? 'Demo numbers, made up for the sample channel' : 'Your numbers, typed by you')}</span></div>
    <dl class="pn-chk-kv">${raw(dd('Earned', usd(c.earned)))}${raw(dd('Spent', usd(c.spent)))}${raw(dd('Earned minus spent', s.net == null ? 'not added up' : usd(s.net)))}
      ${raw(c.clicks != null ? dd('Link page clicks', c.clicks.toLocaleString('en-US')) : '')}${raw(c.sales != null ? dd('Sales', c.sales.toLocaleString('en-US')) : '')}</dl>
    <p class="pn-chk-res"><span class="pn-res${s.profitable ? ' is-yes' : ''}">${s.words}</span> <span class="xs faint">for this period only</span></p>
    ${raw(c.note ? html`<p class="small muted">${c.note}</p>` : '')}
    <div class="row-flex pn-chk-acts"><button type="button" class="btn btn-ghost btn-sm" data-chk-edit="${c.id}" data-k="ce-${c.id}" aria-label="Edit the check for ${dayWords(c.from)} to ${dayWords(c.to)}">Edit</button>
      <button type="button" class="btn btn-quiet btn-sm" data-chk-del="${c.id}" data-k="cd-${c.id}" aria-label="Delete the check for ${dayWords(c.from)} to ${dayWords(c.to)}…">Delete…</button></div>
  </li>`;
}
function checkForm(doc) {
  const f = S.check, v = f.v, today = todayYmd(doc), ch = chargedIn(doc, v.from, v.to);
  const editing = f.id ? (doc.money?.checks || []).find(c => c.id === f.id) : null;
  const inp = (k, label, extra = '', hint = '') => html`<div class="field"><label for="pn-c-${k}">${label}</label><input class="input" id="pn-c-${k}" data-chk-f="${k}" data-k="c-${k}" value="${v[k] ?? ''}" ${raw(extra)}>${raw(hint ? html`<p class="xs faint">${raw(hint)}</p>` : '')}</div>`;
  return html`<form class="pn-chk-form card card-2" data-chk-form aria-labelledby="pn-chk-fh" novalidate>
    <h3 id="pn-chk-fh" tabindex="-1" data-k="chk-fh">${editing ? 'Change this money check' : 'Add a money check'}</h3>
    ${raw(editing?.source === 'demo' ? '<p class="xs muted">These are the demo\'s made-up numbers. If you change a number, the row becomes yours ("Your numbers, typed by you").</p>' : '')}
    <div class="pn-form pn-form-2">
      ${raw(inp('from', 'First day', `type="date" max="${today}"`))}${raw(inp('to', 'Last day', `type="date" max="${today}"`))}
      ${raw(inp('earned', 'Earned, in dollars', 'inputmode="decimal" autocomplete="off" placeholder="0.00"', 'From your affiliate dashboard and your own sales.'))}
      ${raw(inp('spent', 'Spent, in dollars', 'inputmode="decimal" autocomplete="off" placeholder="0.00"', ch > 0 ? html`Charged through Tubeline in this period: <strong>${usd(ch)}</strong>. Add what you spent anywhere else.` : html`Charged through Tubeline in this period: $0.00${doc.mode === 'demo' ? ' (the demo charges nothing)' : ''}. Add what you spent anywhere else.`))}
      ${raw(inp('clicks', 'Link page clicks (optional)', 'inputmode="numeric" autocomplete="off"', 'Only if the place your link page lives counts them.'))}${raw(inp('sales', 'Sales (optional)', 'inputmode="numeric" autocomplete="off"'))}
    </div>
    <div class="field"><label for="pn-c-note">Note (optional)</label><textarea class="input pn-ta" id="pn-c-note" rows="2" maxlength="300" data-chk-f="note" data-k="c-note">${v.note ?? ''}</textarea></div>
    ${raw(f.err ? html`<p class="pn-err small" role="alert">${f.err}</p>` : '')}
    <div class="row-flex"><button type="submit" class="btn btn-primary" data-k="chk-save">${editing ? 'Save the changes' : 'Save this money check'}</button><button type="button" class="btn btn-ghost" data-chk-cancel data-k="chk-cancel">Cancel</button></div>
  </form>`;
}
function checksSec(doc) {
  const checks = [...(doc.money?.checks || [])].sort((a, b) => (a.to < b.to ? 1 : -1));
  return html`<section class="card pn-sec" id="pn-s-checks" aria-labelledby="pn-h-checks">
    ${raw(secHead('checks', 6, 'Earned and spent for a period, typed from your own dashboards. Each check shows earned minus spent for its period, nothing else: no trend, no forecast.'))}
    ${raw(MD.MONEY_WORDS?.noRates ? html`<p class="xs muted">${MD.MONEY_WORDS.noRates}</p>` : '')}
    ${raw(checks.length ? html`<ul class="pn-chks">${checks.map(c => raw(checkRow(doc, c)))}</ul>` : '<p class="small muted">No money checks yet.</p>')}
    ${raw(S.check ? checkForm(doc) : html`<div class="row-flex"><button type="button" class="btn ${checks.length ? 'btn-ghost' : 'btn-primary'}" data-chk-add data-k="chk-add">Add a money check</button></div>`)}
  </section>`;
}

/* 1g. Checklist: the plan's money steps, one tick shared with Your 10 weeks */
function listSec(doc) {
  const steps = typeof M.routeChecklist === 'function' ? M.routeChecklist(doc) : (typeof M.visibleSteps === 'function' ? M.visibleSteps(doc) : []).filter(st => st.route);
  const t = ticksOf(doc), done = steps.filter(st => t[st.id]).length, pw = M.planWeek(doc);
  return html`<section class="card pn-sec pn-list" id="pn-s-list" aria-labelledby="pn-h-list">
    <div class="pn-sec-h"><span class="pn-sec-n" aria-hidden="true">${raw(ICONS.plan)}</span><div><h2 id="pn-h-list" tabindex="-1" data-k="h-list">${SEC_NAME.list}</h2>
      <p class="small muted">The money steps of Your 10 weeks. A tick here is the same tick there.</p></div></div>
    <div class="row-flex pn-sum-row"><span class="small">${done} of ${steps.length} ticked</span></div>
    <div class="prog" role="progressbar" aria-label="Money steps ticked" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${done}" aria-valuetext="${done} of ${steps.length}"><i style="transform:scaleX(${steps.length ? done / steps.length : 0})"></i></div>
    <ul class="pn-cl">${steps.map(st => { const on = !!t[st.id], id = 'pn-cl-' + st.id, ss = st.state?.state ? st.state : stepStateOf(doc, st);
      const sw = ss ? { done: ' · done', 'catch-up': ' · catch up', this: ' · this week', waiting: ' · waiting for a milestone', coming: '' }[ss.state] ?? ''
        : on ? ' · done' : pw.started && st.week < pw.n ? ' · catch up' : pw.started && st.week === pw.n ? ' · this week' : '';
      return raw(html`<li class="pn-cl-i${on ? ' is-done' : ''}${S.hit === st.id ? ' is-hit' : ''}" id="pn-cli-${st.id}"><input type="checkbox" class="check" id="${id}" data-tick="${st.id}" data-k="cl-${st.id}" aria-describedby="${id}-w" ${raw(on ? 'checked' : '')}>
        <div><label for="${id}">${st.t}</label><span class="xs faint pn-cl-w" id="${id}-w">Week ${st.week}${sw}</span>
        <a class="xs pn-cl-a" href="#/plan?step=${st.id}" data-k="cla-${st.id}">See it in Your 10 weeks<span class="sr-only">: ${st.t}</span></a></div></li>`); })}</ul>
  </section>`;
}
function moneyTab(doc) {
  const mine = doc.profile?.platforms?.length ? doc.profile.platforms : PLATFORMS;
  const one = mine.length === 1 ? mine[0] : '';
  const other = one === 'youtube' ? 'tiktok' : 'youtube';
  const posses = { youtube: "YouTube's", tiktok: "TikTok's" };
  return html`
    ${raw(one ? (() => { const line = typeof M.hiddenPlatformLine === 'function' ? M.hiddenPlatformLine(doc) : `You post on ${PLATFORM_NAMES[one]} only, so ${posses[other]} places are hidden. Change this in Settings.`;
      const [before] = line.split('Change this in Settings.');
      return html`<p class="note pn-onlyone">${raw(ICONS.info)}<span>${before}<a href="#/settings/answer/format/where" data-k="one-set">Change this in Settings.</a></span></p>`; })() : '')}
    <nav class="pn-jump" aria-label="Jump to a section">${SECS.map(([k, , short]) => raw(html`<button type="button" class="pn-jump-b" data-jump="${k}" data-k="j-${k}">${short}</button>`))}</nav>
    <div class="pn-money">
      <div class="pn-mcol">${raw(linkSec(doc))}${raw(placesSec(doc))}${raw(saySec(doc))}${raw(hubSec(doc))}${raw(offerSec(doc))}${raw(checksSec(doc))}</div>
      <aside class="pn-side" aria-label="Your money steps">${raw(listSec(doc))}</aside>
    </div>`;
}

/* =====================================================================================================================
 * paint, events
 * ===================================================================================================================== */
const tabOf = (q) => q.tab === 'money' || (!q.tab && q.sec) ? 'money' : 'weeks';
function query() { return Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || '')); }

let painting = false;
function paint() {
  if (!cur || !cur.el.isConnected || painting) return;
  painting = true;
  try { paintNow(); } finally { painting = false; }
}
/** A line under the start date (a refusal, "already began on ...") is about the start as it stood and the day it was in his time
 *  zone: once either changes (Start over, Start week 1 today, a new date, a new time zone) it may no longer be true, so it goes,
 *  with any date he had typed. R51: "Week 1 already began on 27 Oct 2026" stayed after Start over and a start on 11 Dec. */
function forgetStaleStart(doc) {
  const key = `${doc.shortsPlan?.start || ''}|${todayYmd(doc)}`;
  if (S.startKey && S.startKey !== key) { delete S.msg['start-d']; delete S.msg.start; delete S.drafts['start-d']; }
  S.startKey = key;
}
function paintNow() {
  const doc = cur.ctx.store.get(), q = query(), tab = tabOf(q);
  forgetStaleStart(doc);
  const page = html`<section class="page pn-page" aria-labelledby="pn-title">
    <div class="page-head"><div><div class="eyebrow">Plan</div><h1 id="pn-title">${tab === 'money' ? 'Where your money link goes' : 'Your 10 weeks of Shorts'}</h1>
      <p class="muted">${tab === 'money' ? 'Your one money link, the places viewers can tap it, and what to say. Tubeline never signs in, applies or changes a setting for you: it says what to do and where, and you tick it.' : planWords(doc).sub}</p><p class="small muted" data-scope>${scopeNote(doc)}</p></div>
      ${raw(doc.mode === 'demo' ? demoBadge() : '')}</div>
    <nav class="pn-tabs" aria-label="Plan sections">
      <a href="#/plan" data-k="t-weeks" ${raw(tab === 'weeks' ? 'aria-current="page"' : '')}>Your 10 weeks</a>
      <a href="#/plan?tab=money" data-k="t-money" ${raw(tab === 'money' ? 'aria-current="page"' : '')}>Money route</a>
    </nav>
    <div class="pn-body">${raw(tab === 'money' ? moneyTab(doc) : weeksTab(doc))}</div>
  </section>`;
  if (page === lastHtml) return;
  const root = cur.el, a = document.activeElement, fk = root.contains(a) ? a.closest('[data-k]')?.dataset.k : '';
  const sel = fk && a && 'selectionStart' in a && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null;
  const sideY = root.querySelector('.pn-side')?.scrollTop || 0;   // the checklist scrolls on its own on wide screens: keep its place
  root.innerHTML = page; lastHtml = page;
  if (sideY) { const sd = root.querySelector('.pn-side'); if (sd) sd.scrollTop = sideY; }
  if (fk) {
    const n = root.querySelector(`[data-k="${CSS.escape(fk)}"]`);
    if (n) { n.focus({ preventScroll: true }); if (sel && 'setSelectionRange' in n) try { n.setSelectionRange(sel[0], sel[1]); } catch { /* date inputs */ } }
  }
}
/** Deep links: ?week=, ?step=, &sec=. Done once per address (a repaint never scrolls again), after the router's own scroll. */
function honourDeep() {
  const q = query(), key = location.hash; if (S.deep === key) return; S.deep = key;
  /* R52: in a microtask, not a 60 ms timer (the first frames showed the top of the page, then jumped: a noticeable delay). It runs
   * once the router has finished this route in the same task (shell.js restoreScrollNow and app.js's remembered-place check are
   * done) and before the first frame is drawn, so the page opens at the step. The router's own frame then sees the page already
   * moved and leaves it. Not smooth: a page still moving when the router checks focus (app.js watchFocus) would lose it. Looked up
   * when it runs: an engine repaint in between may have drawn the nodes again. One check a moment later puts it back only if
   * nothing else moved the page since (late fonts can shift it); a scroll of his own is never undone. */
  const go = (sel, focusSel = sel) => queueMicrotask(() => {
    const node = cur?.el.querySelector(sel), f = cur?.el.querySelector(focusSel); if (!node) return;
    node.scrollIntoView({ block: 'start' }); f?.focus({ preventScroll: true });
    const y = scrollY, top = node.getBoundingClientRect().top;
    setTimeout(() => { const n2 = cur?.el.querySelector(sel); if (!n2 || Math.abs(scrollY - y) > 1) return;
      if (Math.abs(n2.getBoundingClientRect().top - top) > 4) n2.scrollIntoView({ block: 'start' }); }, 250);
  });
  const E = (x) => CSS.escape(x);
  if (tabOf(q) === 'money') {
    if (q.step && stepById(q.step)) { S.hit = q.step; paint(); go(`#pn-cli-${E(q.step)}`, `#pn-cl-${E(q.step)}`); return; }
    if (q.sec && SEC_NAME[q.sec]) go(`#pn-s-${q.sec}`, `#pn-h-${q.sec}`);
    return;
  }
  if (q.step) { const f = stepById(q.step); if (f) { S.open.add('wk-' + f.w.n); S.closed.delete('wk-' + f.w.n); S.hit = q.step; paint(); go(`#pn-step-${E(q.step)}`, `#pn-tk-${E(q.step)}`); return; } }
  const n = Number(q.week); if (n && weeksAll().some(w => w.n === n)) { S.open.add('wk-' + n); S.closed.delete('wk-' + n); paint(); go(`#pn-week-${n}`, `#pn-week-${n} > summary`); }
}
/** Open a step's week and put it in view (the summary's "Next" link). */
function showStep(id) {
  const f = stepById(id); if (!f) return;
  S.open.add('wk-' + f.w.n); S.closed.delete('wk-' + f.w.n); S.hit = id; paint();
  const li = cur.el.querySelector(`#pn-step-${CSS.escape(id)}`); if (!li) return;
  li.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); li.querySelector('input')?.focus({ preventScroll: true });
}

/** A tick or untick he pressed, with Undo (as Overview's Done). R51: a tick on Money route had no Undo, and the first tick also
 *  started the 10 weeks with no way back: its Undo clears that tick and the start (Start over, as nothing else was ticked). */
function tick(id, on) {
  const { store, toast } = cur.ctx, d0 = store.get(), before = !!d0.shortsPlan?.start, hadTicks = Object.keys(d0.shortsPlan?.ticks || {}).length > 0;
  const why = store.ACTIONS.tickShortsPlan(id, on);
  if (why) { toast(why, { kind: 'warn' }); paint(); return; }
  const f = stepById(id, store.get()), t = f ? f.st.t : 'that step', started = !before && on && !!store.get().shortsPlan?.start;
  const both = f?.st.route ? (tabOf(query()) === 'money' ? ' It is the same tick on Your 10 weeks.' : ' It is the same tick on Money route.') : '';
  const back = () => cur?.el.querySelector(`[data-tick="${CSS.escape(id)}"]`)?.focus();
  const undo = () => {
    if (!cur) return;
    const A = store.ACTIONS;
    const left = Object.keys(store.get().shortsPlan?.ticks || {}).filter(k => k !== id);   // ticked since: never cleared by Undo
    if (started && !hadTicks && !left.length && store.get().shortsPlan?.start) { const w = A.restartShortsPlan(); toast(w || `Undone: “${t}” is not ticked, and your 10 weeks have not started.`, { kind: w ? 'warn' : 'info' }); }
    else { const w = A.tickShortsPlan(id, !on); toast(w || (on ? `Undone: “${t}” is not ticked.` : `Undone: “${t}” is ticked again.`), { kind: w ? 'warn' : 'info' }); }
    back();
  };
  toast(started ? `Ticked: “${t}”. Your 10 weeks started today, with this tick.` : on ? `Ticked: “${t}”.${both}` : `Not ticked any more: “${t}”.${both}`, { kind: 'ok', action: { label: 'Undo', run: undo } });
}
function msg(k, words) { if (words) S.msg[k] = words; else delete S.msg[k]; paint(); }

/** Commit a Money route text field (money link, offer). */
function commitMoney(k, path, value) {
  const [part, field] = path.split('.'), A = cur.ctx.store.ACTIONS;
  const why = A.setMoney({ [part]: { [field]: value } });
  if (why) msg(k, why);
}
/** Commit the link page draft (a field, an order, an added or removed row). */
function commitHub(items) {
  const why = cur.ctx.store.ACTIONS.setHubItems(items);
  if (why) cur.ctx.toast(why, { kind: 'warn' });
}
function hubWithDrafts(doc) {
  return hubItems(doc).map(i => ({ ...i, label: val('hl-' + i.id, i.label), url: val('hu-' + i.id, i.url) }));
}
function parseNum(s, k) {
  const t = String(s ?? '').trim().replace(/[$,\s]/g, '');
  if (!t) return { v: null };
  const n = Number(t); if (!Number.isFinite(n) || n < 0) return { err: k === 'clicks' || k === 'sales' ? 'Type a whole number, like 12.' : 'Type an amount in dollars, like 6.40.' };
  if ((k === 'clicks' || k === 'sales') && !Number.isInteger(n)) return { err: 'Type a whole number, like 12.' };
  return { v: n };
}
function saveCheck() {
  const f = S.check; if (!f) return;
  const out = { from: f.v.from || '', to: f.v.to || '', note: String(f.v.note || '').slice(0, 300) };
  for (const k of ['earned', 'spent', 'clicks', 'sales']) { const r = parseNum(f.v[k], k); if (r.err) { f.err = `${{ earned: 'Earned', spent: 'Spent', clicks: 'Link page clicks', sales: 'Sales' }[k]}: ${r.err}`; paint(); cur.el.querySelector(`#pn-c-${k}`)?.focus(); return; } out[k] = r.v; }
  const A = cur.ctx.store.ACTIONS, why = f.id ? A.updateMoneyCheck(f.id, out) : A.addMoneyCheck(out);
  if (why) { f.err = why; paint(); return; }
  const id = f.id; S.check = null; paint();
  cur.ctx.toast(id ? 'Money check saved.' : 'Money check added.', { kind: 'ok' });
  (cur.el.querySelector(id ? `[data-k="ce-${CSS.escape(id)}"]` : '[data-k="chk-add"]') || cur.el.querySelector('#pn-h-checks'))?.focus({ preventScroll: true });
}
function openCheck(id = '') {
  const doc = cur.ctx.store.get(), today = todayYmd(doc);
  const c = id ? (doc.money?.checks || []).find(x => x.id === id) : null;
  const s = (n) => n == null ? '' : String(n);
  S.check = c ? { id, v: { from: c.from, to: c.to, earned: s(c.earned), spent: s(c.spent), clicks: s(c.clicks), sales: s(c.sales), note: c.note || '' }, err: '' }
    : { id: '', v: { from: addDays(today, -29), to: today, earned: '', spent: '', clicks: '', sales: '', note: '' }, err: '' };
  const ch = !c ? chargedIn(doc, S.check.v.from, S.check.v.to) : 0; if (ch > 0) S.check.v.spent = ch.toFixed(2);
  paint();
  const h = cur.el.querySelector('#pn-chk-fh'); if (!h) return;
  h.focus({ preventScroll: true });
  h.closest('form')?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
}

function wire(el) {
  el.addEventListener('click', (e) => {
    const t = e.target.closest('a,button'); if (!t || !el.contains(t)) return;
    if (t.matches('[aria-disabled=true]')) { e.preventDefault(); return; }
    const { store, toast } = cur.ctx, A = store.ACTIONS, doc = store.get();
    if (t.matches('[data-start]')) { const why = A.startShortsPlan(); if (why) msg('start', why); else { toast('Week 1 starts today.', { kind: 'ok' }); el.querySelector('[data-k="sum-next"], #pn-week-1 summary')?.focus({ preventScroll: true }); } return; }
    if (t.matches('[data-start-on]')) { const d = val('start-d', ''); const why = A.startShortsPlan(d); if (why) msg('start-d', why === 'Pick a date.' ? 'Pick a day first.' : why); else { delete S.drafts['start-d']; msg('start-d', ''); toast(`Your 10 weeks started on ${dayWords(d)}.`, { kind: 'ok' }); } return; }
    if (t.matches('[data-start-change]')) { const st0 = doc.shortsPlan?.start || '', today = todayYmd(doc), d = val('start-d', st0 > today ? today : st0); if (d === doc.shortsPlan?.start) { msg('start-d', `Week 1 already began on ${dayWords(d)}. Pick another day to change it.`); return; } const why = A.setShortsPlanStart(d); if (why) msg('start-d', why); else { delete S.drafts['start-d']; msg('start-d', ''); toast(`Week 1 now began on ${dayWords(d)}. Your ticks are kept.`, { kind: 'ok' }); } return; }
    if (t.matches('[data-restart]')) {
      const c = tickCounts(doc), split = tickSplitWords(doc, c);
      const what = !c.all ? 'This clears the start date of your 10 weeks (nothing is ticked).' : split
        ? `This clears all ${plural(c.all, 'tick')} of your 10 weeks and their start date: ${split}. “Steps ticked” on this page counts only the ${c.shown}.`
        : `This clears the ${plural(c.all, 'tick')} of your 10 weeks and their start date.`;
      (dialog({ title: 'Start your 10 weeks over?', body: html`<p>${what} "Start week 1 today" shows again.</p><p>Your Money route answers, your link page draft and your money checks stay as they are.</p>`,
        actions: [{ label: 'Keep my ticks', run: () => el.querySelector('[data-k="restart"]')?.focus() },
          { label: 'Start over', primary: true, run: () => { const why = A.restartShortsPlan(); if (why) toast(why, { kind: 'warn' }); else { toast('Your 10 weeks were started over. Nothing is ticked.', { kind: 'ok' }); el.querySelector('[data-k="start"]')?.focus(); } } }] }));
      return;
    }
    if (t.dataset.showStep) { showStep(t.dataset.showStep); return; }
    if (t.dataset.jump) { const k = t.dataset.jump, s = el.querySelector('#pn-s-' + k), h = el.querySelector('#pn-h-' + k); if (h) { h.focus({ preventScroll: true }); s.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } return; }
    if (t.dataset.copy != null) { copyText(t.dataset.k, t.dataset.copy); return; }
    if (t.matches('[data-acct-clear]')) { A.setMoney({ tiktokAccount: '' }); el.querySelector('[data-k="acct-personal"]')?.focus(); return; }
    if (t.matches('[data-hub-add]')) { const items = hubWithDrafts(doc); commitHub([...items, { label: '', kind: items.some(i => i.kind === 'own') ? 'paid' : 'own', url: '' }]);
      const last = hubItems(store.get()).slice(-1)[0]; if (last) el.querySelector(`#pn-hl-${CSS.escape(last.id)}`)?.focus(); return; }
    if (t.dataset.hubRm) { const items = hubWithDrafts(doc), i = items.findIndex(x => x.id === t.dataset.hubRm); if (i < 0) return;
      const gone = items[i]; commitHub(items.filter((_, n) => n !== i)); delete S.drafts['hl-' + gone.id]; delete S.drafts['hu-' + gone.id];
      toast(`Removed “${gone.label || 'a link'}” from the draft.`, { kind: 'ok', action: { label: 'Undo', run: () => { const now = hubItems(store.get()).slice(); now.splice(i, 0, gone); commitHub(now); } } });
      (el.querySelector('[data-k="hub-add"]'))?.focus(); return; }
    if (t.dataset.hubUp || t.dataset.hubDown) { const id = t.dataset.hubUp || t.dataset.hubDown, items = hubWithDrafts(doc), i = items.findIndex(x => x.id === id), j = t.dataset.hubUp ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]]; commitHub(items);
      const again = el.querySelector(`[data-k="${t.dataset.hubUp ? 'hup' : 'hdn'}-${CSS.escape(id)}"]`); if (again?.getAttribute('aria-disabled') === 'true') el.querySelector(`#pn-hl-${CSS.escape(id)}`)?.focus(); else again?.focus(); return; }
    if (t.matches('[data-chk-add]')) { openCheck(''); return; }
    if (t.dataset.chkEdit) { openCheck(t.dataset.chkEdit); return; }
    if (t.matches('[data-chk-cancel]')) { const id = S.check?.id; S.check = null; paint(); el.querySelector(id ? `[data-k="ce-${CSS.escape(id)}"]` : '[data-k="chk-add"]')?.focus(); return; }
    if (t.dataset.chkDel) {
      const c = (doc.money?.checks || []).find(x => x.id === t.dataset.chkDel); if (!c) return;
      (dialog({ title: 'Delete this money check?', body: html`<p>The check for ${dayWords(c.from)} to ${dayWords(c.to)} (earned ${usd(c.earned)}, spent ${usd(c.spent)}${c.source === 'demo' ? ', demo numbers' : ''}) is removed. Your activity list keeps a line saying so.</p>`,
        actions: [{ label: 'Keep it', run: () => el.querySelector(`[data-k="cd-${CSS.escape(c.id)}"]`)?.focus() },
          { label: 'Delete it', primary: true, run: () => { const why = A.deleteMoneyCheck(c.id); if (why) toast(why, { kind: 'warn' }); else { if (S.check?.id === c.id) S.check = null; toast('Money check deleted.', { kind: 'ok' }); (el.querySelector('[data-k="chk-add"]') || el.querySelector('#pn-h-checks'))?.focus(); } } }] }));
      return;
    }
  });
  el.addEventListener('submit', (e) => { if (e.target.matches('[data-chk-form]')) { e.preventDefault(); saveCheck(); } });
  el.addEventListener('input', (e) => {
    const t = e.target, k = t.dataset?.k; if (!k) return;
    if (t.dataset.chkF && S.check) { S.check.v[t.dataset.chkF] = t.value; if (S.check.err) { S.check.err = ''; } return; }
    if (t.id === 'pn-start-d') { S.drafts[k] = t.value; return; }
    if (t.dataset.money) { S.drafts[k] = t.value; clearTimeout(timers[k]); timers[k] = setTimeout(() => commitMoney(k, t.dataset.money, S.drafts[k] ?? t.value), 600); return; }
    if (t.dataset.hubF && t.tagName === 'INPUT') { S.drafts[k] = t.value; clearTimeout(timers.hub); timers.hub = setTimeout(() => commitHub(hubWithDrafts(cur.ctx.store.get())), 600); }
  });
  el.addEventListener('change', (e) => {
    const t = e.target, k = t.dataset?.k, A = cur.ctx.store.ACTIONS;
    /* Chrome sends "change" from a field with unsaved typing as a repaint takes it out of the page: its words are already in the
     * draft (and saved by the timer or the destroy step), so nothing is done here, and the repaint keeps his focus */
    if (!t.isConnected || painting) return;
    if (t.dataset.tick) { tick(t.dataset.tick, t.checked); return; }
    if (t.dataset.moneyKind !== undefined && t.type === 'radio') { const why = A.setMoney({ link: { kind: t.value } }); if (why) msg(k, why); return; }
    if (t.dataset.moneySel) { const [part, field] = t.dataset.moneySel.split('.'); const why = A.setMoney({ [part]: { [field]: t.value } }); if (why) msg(k, why); return; }
    if (t.dataset.acct !== undefined) { A.setMoney({ tiktokAccount: t.value }); return; }
    if (t.dataset.acctVerified !== undefined) { A.setMoney({ tiktokVerified: t.checked }); el.querySelector('[data-k="acct-verified"]')?.focus(); return; }
    /* a text field he leaves: saved after focus has moved on (a repaint during Tab would lose where Tab was going) */
    if (t.dataset.money) { clearTimeout(timers[k]); const v = t.value, path = t.dataset.money; setTimeout(() => { commitMoney(k, path, v); delete S.drafts[k]; paint(); }, 0); return; }
    if (t.dataset.hubF) {
      if (t.tagName === 'SELECT') { const items = hubWithDrafts(cur.ctx.store.get()).map(i => i.id === t.dataset.hubId ? { ...i, kind: t.value } : i); commitHub(items); return; }
      clearTimeout(timers.hub); setTimeout(() => { if (!cur) return; commitHub(hubWithDrafts(cur.ctx.store.get())); delete S.drafts[k]; paint(); }, 0); return;
    }
  });
  el.addEventListener('toggle', (e) => {
    const d = e.target, k = d.dataset?.open; if (!k) return;
    if (d.open) { S.open.add(k); S.closed.delete(k); } else { S.open.delete(k); S.closed.add(k); }
  }, true);
  /* a field he leaves: the draft is saved and dropped (the next repaint shows what is stored) */
  el.addEventListener('focusout', (e) => {
    const t = e.target, k = t.dataset?.k; if (!k || !(k in S.drafts) || t.id === 'pn-start-d' || painting || !t.isConnected) return;
    if (t.dataset.money || t.dataset.hubF) { /* change already fired when the value changed; an unchanged field just drops its draft */ setTimeout(() => { if (document.activeElement !== t) { delete S.drafts[k]; paint(); } }, 0); }
  });
}

export default {
  title: 'Plan',
  render(el, ctx) {
    const wrap = document.createElement('div'); wrap.className = 'pn-wrap';
    el.append(wrap); cur = { el: wrap, ctx }; lastHtml = ''; S.hit = ''; S.deep = ''; S.msg = {}; S.startKey = '';
    for (const k of Object.keys(timers)) clearTimeout(timers[k]);
    /* not Back, Forward or a reload: the top, or the section the address names (honourDeep), never a remembered place */
    if (!keepPlace()) try { sessionStorage.removeItem('scroll:' + location.hash); } catch { /* storage off: nothing remembered */ }
    NAV.type = '';
    wire(wrap); paint(); honourDeep();
  },
  update(el, ctx, why) {
    if (why === 'status' || why === 'audit' || why === 'ui') return;
    cur = { el: el.querySelector('.pn-wrap') || cur?.el, ctx };
    paint();
  },
  destroy() {
    for (const k of Object.keys(timers)) clearTimeout(timers[k]);
    /* typing that had not been saved yet is saved as he leaves (a field's last keystrokes are never lost to the delay) */
    const doc = cur?.ctx.store.get(); if (!doc) return;
    for (const [k, v] of Object.entries(S.drafts)) {
      const n = cur.el.querySelector(`[data-k="${CSS.escape(k)}"]`);
      if (n?.dataset.money) { const [part, field] = n.dataset.money.split('.'); const was = doc.money?.[part]?.[field] ?? ''; if (was !== v) cur.ctx.store.ACTIONS.setMoney({ [part]: { [field]: v } }); }
    }
    const items = hubItems(doc), withD = hubWithDrafts(doc); if (JSON.stringify(items) !== JSON.stringify(withD)) cur.ctx.store.ACTIONS.setHubItems(withD);
    S.drafts = {}; S.check = null;
  }
};
