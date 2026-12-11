/* Tubeline workspace: the Shorts plan and Money route engine (one source for Plan, Overview, Studio, Publishing and RICHARD).
 * docs/WAVE6-BRIEF.md sections 1 to 3. Owner: builder A. Pure functions: they read the document and never change it (changes go
 * through store.ACTIONS). Days are calendar days in his time zone (profile.timezone; the browser's zone when none, like ui.js tz).
 * No shell.js import (production-demo.js and publish-demo.js import this file; shell.js imports them).
 *
 * Exports
 *   planWeek(doc)               {started, n (1..10), day, over, of, start}
 *   stepShown(doc, step)        shown for his platforms and money link? (hidden steps do not count in progress)
 *   onlyPlatform(doc)           'youtube' | 'tiktok' when he posts on one platform only, else ''
 *   stepText(doc, step)         the step in the words for his platforms (plan-data `only`): every screen shows a step through it
 *   planWords(doc)              {intro, sub}: the plan page's intro and subtitle for his platforms
 *   allWeeks(doc?)              the weeks in order (with a doc: steps in his words, stepText)
 *   stepWait(doc, step)         {key, words, number} while a step waits for a milestone it has not reached (sp-tt-1000), else null
 *   stepState(doc, step)        {state: 'done'|'waiting'|'catch-up'|'this'|'coming', words, wait}: the ONE judge of a step's state
 *   visibleSteps(doc)           [{...stepText, week, state}] in plan order
 *   weekState(doc, n)           {n, state: 'this'|'complete'|'catch-up'|'waiting'|'coming', words, done, of, waiting}
 *                               a step that waits for a milestone never makes a week "Catch up" ('waiting': "Waiting for a milestone")
 *   planProgress(doc)           {done, of, words}  (visible steps only)
 *   nextPlanStep(doc)           {step, week, catchUp} | null
 *   routeChecklist(doc)         the Money route checklist: the visible `route` steps, in plan order, each once
 *   seenHint(doc, step)         upload steps: {key, week, count, pace, paceWords, words, demo} | null. Never ticks anything.
 *   statusFor(item, {now})      {status, label ('Checked'|'Not confirmed'), words, read, readWords, stale, staleWords, sources}
 *   placesFor(doc)              the places for his platforms, each with its status, notes, sources and `you` (his state there);
 *                               `secondary` (he cannot use it yet: drawn quieter) and, for his next goal on a platform, `nextGoal`
 *   placesSummary(doc, platform) {usable: n, line, goal}: "No place on TikTok can be tapped for you yet. Your next goal: ..." | ''
 *   hubRulesFor(doc)            HUB_RULES in the words for his platforms (`only`), each with its label
 *   discloseFor(doc)            DISCLOSE for his platforms: lines filtered by platform, `only` words applied, each with its label
 *   rewardsFor(doc)             Creator Rewards for him: {gaps, markWords, tap, tapKind, you} from his length, account type, followers
 *   hiddenPlatformLine(doc)     "You post on YouTube Shorts only, so TikTok's places are hidden. Change this in Settings." | ''
 *   tiktokFollowers(doc)        {value, source, demo, fetchedAt, words} | null (the newest TikTok account totals)
 *   bioLinkOn(doc)              is his TikTok bio link on?
 *   businessVerified(doc)       R52: his answer "TikTok has verified my business" (business accounts only)
 *   accountFromDemo(doc)        R52: is the TikTok account type still the one the demo filled in (not changed by him)?
 *   tickFromDemo(doc, id)       R52: is this plan tick still one the demo made (not ticked again by him)?
 *   tickedWords(doc, id)        R52: "This step is ticked on your plan (demo)." | "You ticked this step on your plan."
 *   linkFreeSay(v)              R52: the disclosure with no link words ("I earn a commission if you buy the plasma ball.")
 *   disclosureWithoutLink(sen, v)  R52: that line when `sen` is his disclosure (for the TikTok link-words look), else ''
 *   disclosureSay(v)            R52: the line Studio's money-said block suggests (link-free when the Short also goes to TikTok)
 *   moneyLine(doc, v, platform) the money line for a Short's description or caption ('' when none can be offered). Never a web address.
 *   linkWords(text, platform, {bioOn}?)  [{kind, words, index}]: words viewers can't tap, or that point where a link can't be tapped.
 *                               kind: 'address' | 'below' | 'description' | 'caption' | 'comments' | 'pinned' | 'bio' (TikTok only,
 *                               "link in my bio": a finding only while the bio link is not on; leave out with {bioOn: true})
 *   disclosureFindings(take, v) Studio's money-said and money-product findings: [{check, severity, kind, key, words, sceneId, at}]
 *   checkSummary(check)         {net, profitable, words, netWords, sourceWords, demo}: earned minus spent, nothing else
 *   chargedThrough(doc, from, to)  what Tubeline knows was actually charged in a period (costLine.estimate === false)
 *   selfCheck()                 async {ok, pass, fail}: the brief's acceptance check 1
 */
import { PLAN } from './plan-data.js';
import { READ, SOURCES, PLACES, DISCLOSE, DISCLOSE_WORDS, AFFILIATE_ALONE, HUB_RULES, ACCOUNT_TYPES, PROGRAM_RULES, CHANNEL_RULES, MONEY_WORDS, CHECKED, UNCONFIRMED } from './money-data.js';
import { PLATFORMS, SHORTS_STEP_ID } from './contracts.js';
import { DEMO_PLAN_DAYS } from './fixtures.js';

const DAY = 864e5, STALE_DAYS = 90;
const PLATFORM_NAMES = { youtube: 'YouTube Shorts', tiktok: 'TikTok' };
/** Days since 1 Jan 1970 of the calendar date `t` falls on in his time zone (the same count as shell.js dayNumber). */
function dayIn(doc, t = Date.now()) {
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: doc?.profile?.timezone || undefined, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(t));
    const g = (k) => Number(f.find(x => x.type === k)?.value); return Math.round(Date.UTC(g('year'), g('month') - 1, g('day')) / DAY);
  } catch { return Math.floor(new Date(t).getTime() / DAY); }
}
const ymdDay = (s) => Math.round(Date.parse(s + 'T00:00:00Z') / DAY);
const isYmd = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '') && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "11 Dec 2026" for a YYYY-MM-DD. */
export const dayWords = (ymd) => { if (!isYmd(ymd)) return ''; const [y, m, d] = ymd.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const ymdOf = (doc, t) => { const n = dayIn(doc, t); return new Date(n * DAY).toISOString().slice(0, 10); };

const myPlatforms = (doc) => (doc?.profile?.platforms?.length ? PLATFORMS.filter(p => doc.profile.platforms.includes(p)) : [...PLATFORMS]);
/** 'youtube' or 'tiktok' when he posts on that platform only; '' for both. */
export function onlyPlatform(doc) { const m = myPlatforms(doc); return m.length === 1 ? m[0] : ''; }
/** A step in the words for his platforms (R51): plan-data's `only.<platform>` words replace the base words (t, why, how) when he
 *  posts on that platform only. Plan, Overview, the Money route checklist and RICHARD show a step through this, never raw data. */
export function stepText(doc, st) {
  if (!st) return st; const o = onlyPlatform(doc), v = o && st.only?.[o];
  let out = v ? { ...st, ...Object.fromEntries(['t', 'why', 'how'].filter(k => v[k] != null).map(k => [k, v[k]])) } : st;
  /* R64 (the owner's rule: nothing from the demo is downloaded): in the demo a step's how-to is its demo version when it has one */
  if (doc?.mode === 'demo' && Array.isArray(out.howDemo) && out.howDemo.length) out = { ...out, how: out.howDemo };
  /* R52: with a business account the bio link step waits for TikTok's verification, not 1,000 followers: say so in its title */
  if (st.waits === 'tt-1000' && doc?.money?.tiktokAccount === 'business') return { ...out, t: String(out.t || '').replace(/^At 1,000 TikTok followers:/, 'Once TikTok verifies your business:') };
  return out;
}
/** The plan page's intro and subtitle for his platforms: {intro, sub}. */
export function planWords(doc) {
  const o = onlyPlatform(doc);
  return { intro: PLAN.introFor ? PLAN.introFor(myPlatforms(doc)) : PLAN.intro, sub: (o && PLAN.subOnly?.[o]) || PLAN.sub || '' };
}
/** The weeks in plan order, each with its phase. With a doc, each step is in his words (stepText). */
export const allWeeks = (doc) => PLAN.phases.flatMap(p => p.weeks.map(w => ({ ...w, phase: p, steps: doc ? w.steps.map(st => stepText(doc, st)) : w.steps })));
export const weekCount = () => allWeeks().length;

/* ---------------- the 10 weeks ---------------- */
/** Where his 10 weeks stand: {started, n (1..10), day, over, of, start}. week n = floor((today - start) / 7) + 1. */
export function planWeek(doc, { now = Date.now() } = {}) {
  const of = weekCount(), s = doc?.shortsPlan?.start;
  if (!isYmd(s)) return { started: false, n: 1, day: 0, over: false, of, start: '' };
  const day = dayIn(doc, now) - ymdDay(s), n = Math.floor(day / 7) + 1;
  return { started: true, n: Math.max(1, Math.min(of, n)), day, over: day >= of * 7, of, start: s };
}
/** Is a step shown for his platforms and money link? (hidden steps do not count in progress; their ticks are kept) */
export function stepShown(doc, st) {
  const mine = myPlatforms(doc);
  if (st.platforms && !st.platforms.some(p => mine.includes(p))) return false;
  if (st.onlyIf === 'amazon' && !(doc?.money?.link?.kind === 'affiliate' && doc.money.link.program === 'amazon')) return false;
  return true;
}
const ticksOf = (doc) => doc?.shortsPlan?.ticks || {};
const weekOfStep = (id) => allWeeks().find(w => w.steps.some(s => s.id === id))?.n || 0;
/** A step that waits for a milestone he has not reached (R51): {key, words, number} | null. sp-tt-1000 waits for 1,000 TikTok
 *  followers: while the number Tubeline has is under 1,000 (or it has none) the step is not due, so it is never "catch up". A tick
 *  always counts (he may have reached it before Tubeline's number did). */
export function stepWait(doc, st) {
  if (!st || st.waits !== 'tt-1000' || ticksOf(doc)[st.id]) return null;
  /* R52: a business account waits for TikTok's verification (his answer), not for followers */
  if (doc?.money?.tiktokAccount === 'business') return businessVerified(doc) ? null : { key: 'tt-verified', number: null,
    words: `Not yet: a business account gets the bio link once TikTok verifies the business. Tick “${VERIFIED_WORDS.label}” on Plan, Money route when it has. This step waits until then; it is not overdue.` };
  const f = tiktokFollowers(doc);
  if (f && f.value >= 1000) return null;
  const src = f ? ` (${f.source}; TikTok account totals${f.fetchedAt ? `, refreshed ${dayWords(ymdOf(doc, Date.parse(f.fetchedAt)))}` : ''})` : '';
  return { key: 'tt-1000', number: f,
    words: f ? `Not yet: ${f.value.toLocaleString('en-US')} of 1,000 TikTok followers${src}. This step waits until then; it is not overdue.`
      : 'Waits for 1,000 TikTok followers. Tubeline has no follower number for your TikTok account: check it in the TikTok app, and tick this once you have done it.' };
}
const STEP_WORDS = { done: 'Done', waiting: 'Waiting', 'catch-up': 'Catch up', this: 'This week', coming: 'Coming up' };
/** A step's state, the ONE judge for every screen (weeks, the Money route checklist, Overview, RICHARD): done / waiting (for a
 *  milestone, never overdue) / catch up (an earlier week, still open) / this week / coming up. {state, words, wait}. */
export function stepState(doc, st, { now = Date.now(), pw = planWeek(doc, { now }) } = {}) {
  const week = st?.week || weekOfStep(st?.id);
  if (ticksOf(doc)[st?.id]) return { state: 'done', words: STEP_WORDS.done, wait: null };
  const wait = stepWait(doc, st);
  if (wait && pw.started && (pw.over || week <= pw.n)) return { state: 'waiting', words: wait.words, wait };
  const state = !pw.started ? (week === 1 ? 'this' : 'coming') : (pw.over || week < pw.n) ? 'catch-up' : week === pw.n ? 'this' : 'coming';
  return { state, words: STEP_WORDS[state], wait };
}
/** The steps he sees, in plan order and in his words, each with its week and state: [{ ...stepText, week, state }]. */
export function visibleSteps(doc, { now = Date.now() } = {}) {
  const pw = planWeek(doc, { now });
  return allWeeks(doc).flatMap(w => w.steps.filter(st => stepShown(doc, st)).map(st => ({ ...st, week: w.n, state: stepState(doc, { ...st, week: w.n }, { now, pw }) })));
}
/** One week's state: This week / Complete / Catch up / Coming up (the old plan's words), or "Waiting for a milestone" for an earlier
 *  week whose only open steps wait for a milestone (R51: never "Catch up" for a step he cannot do yet). */
export function weekState(doc, n, { now = Date.now() } = {}) {
  const pw = planWeek(doc, { now }), t = ticksOf(doc), steps = visibleSteps(doc, { now }).filter(s => s.week === n), done = steps.filter(s => t[s.id]).length;
  const all = steps.length > 0 && done === steps.length, waiting = steps.filter(s => s.state.state === 'waiting').length;
  const due = steps.some(s => s.state.state === 'catch-up');
  const state = all ? 'complete' : !pw.started ? (n === 1 ? 'this' : 'coming') : (pw.over || n < pw.n) ? (due ? 'catch-up' : 'waiting') : n === pw.n ? 'this' : 'coming';
  return { n, state, words: { this: 'This week', complete: 'Complete', 'catch-up': 'Catch up', waiting: 'Waiting for a milestone', coming: 'Coming up' }[state], done, of: steps.length, waiting };
}
/** Ticked of shown steps (hidden steps do not count). */
export function planProgress(doc) {
  const t = ticksOf(doc), vs = visibleSteps(doc), done = vs.filter(s => t[s.id]).length;
  return { done, of: vs.length, words: `${done} of ${vs.length} steps done` };
}
/** The next open step: the current week's first open one, else the earliest earlier week with one open ("Catch up"); null if none. */
export function nextPlanStep(doc, { now = Date.now() } = {}) {
  const pw = planWeek(doc, { now }); if (!pw.started) return null;
  /* a step that waits for a milestone is not next (R51): it is not due until he reaches it */
  const ticks = ticksOf(doc), open = visibleSteps(doc, { now }).filter(st => !ticks[st.id] && st.state.state !== 'waiting');
  const cur = !pw.over && open.find(st => st.week === pw.n); if (cur) return { step: cur, week: cur.week, catchUp: false };
  const early = open.find(st => st.week < pw.n || pw.over); return early ? { step: early, week: early.week, catchUp: true } : null;
}
/** The Money route checklist: the plan's `route` steps he sees, in plan order. One tick, shown in both places. */
export function routeChecklist(doc, { now = Date.now() } = {}) { const seen = new Set(); return visibleSteps(doc, { now }).filter(s => s.route && !seen.has(s.id) && seen.add(s.id)); }

/** Upload steps (seen: 'uploads'): Shorts with a YouTube or TikTok job that went out in that plan week, against his pace. A hint
 *  only: it never ticks for him. null for other steps, before the plan starts, and for a week that has not begun. */
export function seenHint(doc, step, { now = Date.now() } = {}) {
  if (!step || step.seen !== 'uploads') return null;
  const pw = planWeek(doc, { now }); if (!pw.started) return null;
  const week = step.week || allWeeks().find(w => w.steps.some(s => s.id === step.id))?.n; if (!week || week > pw.n) return null;
  const first = ymdDay(pw.start) + (week - 1) * 7, last = first + 6;
  const out = new Map();
  for (const j of doc?.publishJobs || []) {
    if (!['youtube', 'tiktok'].includes(j.platform)) continue;
    const t = j.status === 'live' || j.status === 'private_done' ? (j.doneAt || j.sentAt || j.publishAt)
      : j.status === 'scheduled' && j.publishAt && Date.parse(j.publishAt) <= now ? j.publishAt : null;
    if (!t || Number.isNaN(Date.parse(t)) || Date.parse(t) > now) continue;
    const d = dayIn(doc, Date.parse(t)); if (d < first || d > last) continue;
    const v = (doc.videos || []).find(x => x.id === j.videoId); if (!v) continue;
    out.set(v.id, out.get(v.id) || !!(v.demo || j.demo));
  }
  const count = out.size, demo = [...out.values()].some(Boolean), pace = Number(doc?.profile?.cadencePerWeek) || 0, cur = week === pw.n && !pw.over;
  const of = pace ? ` of ${pace}` : '';
  const words = `${cur ? 'Tubeline sees' : 'Tubeline saw'} ${count}${of} out ${cur ? 'this week' : `in week ${week}`}${demo ? ' (demo)' : ''}`;
  return { key: 'uploads', week, count, pace, paceWords: paceFor(doc).words, words, demo, current: cur };
}
/* Whether his weekly pace is his own answer or one Tubeline filled in is decided by shell.js cadenceOwn (the same judge Overview's
 * "Uploads this week" uses). shell.js imports this file, so it registers that judge here (setPaceJudge) instead of being imported. */
let paceJudge = null;
export function setPaceJudge(fn) { paceJudge = typeof fn === 'function' ? fn : null; }
/** His pace for the plan's upload steps: {n, own, words}. "your setup answer" only when the number is his (shell.js cadenceOwn). */
export function paceFor(doc) {
  const n = Number(doc?.profile?.cadencePerWeek) || 0;
  if (!n) return { n: 0, own: false, words: 'Your pace: not answered in setup' };
  let j = null; try { j = paceJudge ? paceJudge(doc) : null; } catch { j = null; }
  const own = j ? !!j.own : true;
  return { n, own, words: own ? `Your pace: ${n} a week (your setup answer)` : `Your pace: ${n} a week (${j.filledWords || 'filled in by Tubeline'}, not picked by you yet)` };
}

/* ---------------- Checked / Not confirmed ---------------- */
const OWNER = { YouTube: 'YouTube\'s', TikTok: 'TikTok\'s', Amazon: 'Amazon\'s', FTC: 'the FTC\'s' };
export const STALE_WORDS = 'Read more than 3 months ago: check the page again before you rely on it.';
/** The sources of a list of keys, in order (unknown keys are left out). */
export const sourcesOf = (keys) => (keys || []).map(k => SOURCES[k]).filter(Boolean);
/** The label a place or rule shows: Checked (whose page, when read) or Not confirmed (why), the date read, and the 90-day line. */
export function statusFor(item, { now = Date.now() } = {}) {
  const srcs = sourcesOf(item?.sources), s0 = srcs[0], read = srcs.map(s => s.read).sort()[0] || READ;
  const stale = (now - Date.parse(read + 'T00:00:00Z')) / DAY > STALE_DAYS;
  const checked = item?.status === CHECKED;
  const words = checked ? `Checked on ${OWNER[s0?.publisher] || 'the'} own ${s0?.kind || 'page'}, ${dayWords(read)}` : `Not confirmed: ${item?.why || 'Tubeline found no page that says it.'}`;
  return { status: checked ? CHECKED : UNCONFIRMED, label: checked ? 'Checked' : 'Not confirmed', words, read, readWords: `read ${dayWords(read)}`, stale, staleWords: stale ? STALE_WORDS : '', sources: srcs };
}

/* ---------------- where his link can be tapped ---------------- */
/** The newest TikTok account totals Tubeline has (demo: made up for the sample channel). null when none. */
export function tiktokFollowers(doc) {
  const a = (doc?.analytics || []).filter(x => x.scope === 'account' && x.platform === 'tiktok' && !x.missing && x.metrics?.followers != null)
    .sort((x, y) => (x.fetchedAt < y.fetchedAt ? 1 : -1))[0];
  if (!a) return null;
  const value = Number(a.metrics.followers), demo = a.source === 'demo', when = a.fetchedAt ? dayWords(ymdOf(doc, Date.parse(a.fetchedAt))) : '';
  const source = demo ? 'Demo numbers, made up for the sample channel' : 'From your TikTok account';
  return { value, demo, source, fetchedAt: a.fetchedAt, words: `${value.toLocaleString('en-US')} TikTok followers (${source}; TikTok account totals${when ? `, refreshed ${when}` : ''})` };
}
/** Is his TikTok bio link on? The ONE judge (Plan > Money route, RICHARD, Studio, Publishing's TikTok review, the money line).
 *  R52: on only once the plan's step that adds the link to his bio (sp-tt-1000) is ticked AND he qualifies: a personal account with
 *  at least 1,000 followers (the number Tubeline has), or a business account he has said TikTok verified (money.tiktokVerified, his
 *  answer: TikTok gives a business account its bio link only once it has verified the business, and Tubeline cannot see that).
 *  Choosing "business" alone, or ticking "Choose your TikTok account type", never turns it on. */
export function bioLinkOn(doc) {
  const t = ticksOf(doc), acct = doc?.money?.tiktokAccount || '';
  if (!t['sp-tt-1000']) return false;
  if (acct === 'business') return businessVerified(doc);
  const f = tiktokFollowers(doc)?.value;
  return acct === 'personal' && Number(f) >= 1000;
}
/** R52: his answer "TikTok has verified my business" (money.tiktokVerified), which counts only with a business account. */
export const businessVerified = (doc) => doc?.money?.tiktokAccount === 'business' && doc?.money?.tiktokVerified === true;
/** R52: the words for that answer, for the account-type card and the bio link's place. */
export const VERIFIED_WORDS = Object.freeze({
  label: 'TikTok has verified my business',
  help: 'Your answer: Tubeline can\'t see your TikTok account, so check in the TikTok app. TikTok gives a business account its bio link only once it has verified the business; you still add the link yourself (the plan step below).'
});
/** The bio link rule in one sentence (money-data.js, the tt-bio place), for Publishing's money-bio item and the money line's why. */
export const bioRuleWords = () => PLACES.find(p => p.id === 'tt-bio')?.short || '';
const STUDIO = 'Check this in YouTube Studio';
/** R52: who gave an answer the screens quote. The demo fills in answers and ticks for the made-up channel; once he changes one it
 *  is his, and no screen may call it the demo's any more (nor call a demo answer his). These two are the ONE judges: the Money
 *  route's places and account-type card, and RICHARD's "Where can my link go?", all read them.
 *  accountFromDemo: the TikTok account type is the demo's until he picks or clears it himself (store.js setMoney adds an activity
 *  line by him, 'money.tiktok_account'; the demo's own answer has none). */
export function accountFromDemo(doc) {
  return doc?.mode === 'demo' && !!doc?.money?.demo && !!doc?.money?.tiktokAccount
    && !(doc?.audit || []).some(e => e && e.action === 'money.tiktok_account' && e.actor === 'owner');
}
/** tickFromDemo: a tick is the demo's when it was made with the sample plan, before the demo began. The sample's plan started
 *  DEMO_PLAN_DAYS (45) days before the demo was made (shortsPlan.startedAt) and its newest tick is 6 days before that moment; a tick
 *  of his own (store.js tickShortsPlan stamps the time he presses it) comes after it. After "Start over" (restartedAt) every tick is
 *  his. A tick whose time cannot be read counts as the demo's, so a demo tick is never called his. */
export function tickFromDemo(doc, id) {
  const sp = doc?.shortsPlan || {}, v = sp.ticks?.[id];
  if (doc?.mode !== 'demo' || !v || sp.restartedAt) return false;
  const at = Date.parse(v), made = Date.parse(sp.startedAt || '');
  if (Number.isNaN(at) || Number.isNaN(made)) return true;
  return at < made + (DEMO_PLAN_DAYS - 1) * DAY;
}
/** The words for a ticked plan step at a place (R51, R52): a tick the demo made is never "You ticked" ("This step is ticked on your
 *  plan (demo)"); one he made himself, in the demo too, is his ("You ticked this step on your plan"). */
export const tickedWords = (doc, id) => (tickFromDemo(doc, id) ? 'This step is ticked on your plan (demo).' : 'You ticked this step on your plan.');
/** His own state at one place: {state: 'done'|'on'|'not-yet'|'check'|'', words, number}. Never a number Tubeline does not read. */
function youAt(doc, p) {
  const t = ticksOf(doc), stepT = p.step && t[p.step];
  if (p.id === 'yt-profile' || p.id === 'yt-related') return { state: stepT ? 'done' : 'check', words: (stepT ? tickedWords(doc, p.step) + ' ' : '') + STUDIO + ': whether advanced features are on.', number: null };
  if (p.id === 'yt-shopping') return { state: 'check', words: STUDIO + ': your subscribers and whether you are in the Partner Program.', number: null };
  if (p.id === 'tt-bio' || p.id === 'tt-shop') {
    const f = tiktokFollowers(doc), acct = doc?.money?.tiktokAccount || '';
    if (p.id === 'tt-bio') {
      /* R52: "demo" only while an answer or tick it rests on is still the demo's (accountFromDemo, tickFromDemo) */
      if (bioLinkOn(doc)) return { state: 'on', words: `Your bio link is on (from your Money route answers and ticks${accountFromDemo(doc) || tickFromDemo(doc, 'sp-tt-1000') ? ', demo' : ''}).`, number: acct === 'business' ? null : f };
      if (!acct) return { state: 'not-yet', words: 'Choose your TikTok account type first.', number: f };
      /* R52: a business account's bio link comes once TikTok verifies the business (his answer), then he adds it (his tick) */
      if (acct === 'business') return businessVerified(doc)
        ? { state: 'not-yet', words: 'Not on yet: you said TikTok has verified your business. Add your link page to your bio, then tick the step.', number: null }
        : { state: 'not-yet', words: `Not on yet: a business account gets the bio link only once TikTok verifies the business. When it has, tick “${VERIFIED_WORDS.label}” under TikTok account type${stepT ? '' : ', then add your link page to your bio and tick the step'}.`, number: null };
      if (!f) return { state: 'not-yet', words: 'Tubeline has no follower number for your TikTok account yet. Check it in the TikTok app.', number: null };
      return f.value >= 1000 ? { state: 'not-yet', words: `You have ${f.value.toLocaleString('en-US')} followers: add your link page to your bio, then tick the step.`, number: f }
        : { state: 'not-yet', words: `Not yet: ${f.value.toLocaleString('en-US')} followers; an account of TikTok’s Personal type needs 1,000.`, number: f };
    }
    if (!f) return { state: 'not-yet', words: 'Tubeline has no follower number for your TikTok account yet. Check it in the TikTok app.', number: null };
    return f.value >= 1000 ? { state: 'check', words: `You have ${f.value.toLocaleString('en-US')} followers: read TikTok Shop's affiliate rules in the app.`, number: f }
      : { state: 'not-yet', words: `Not yet: ${f.value.toLocaleString('en-US')} followers; TikTok Shop affiliate starts at 1,000.`, number: f };
  }
  return { state: '', words: '', number: null };
}
/** Creator Rewards (TikTok's view pay) for him: the ONE judge of what the tt-rewards place says (Plan > Money route, RICHARD's
 *  "Where can my link go?"). TikTok's rules (Checked on its help page, read 11 Dec 2026): a personal account (business accounts are
 *  not eligible), 18 or over, 10,000 followers, 100,000 video views in the last 30 days, videos at least one minute long.
 *  His gaps come from his own answers: his video length (setup answer, 15 s to 3 minutes; never a fixed range), his account type
 *  (Money route answer) and the follower number Tubeline has (with its source and date). Tubeline does not read 30-day views, so
 *  that rule is always named and never counted. Returns {gaps: [{key, words}], markWords, tap, tapKind, you: {state, words, number}}. */
export function rewardsFor(doc) {
  const sec = Number(doc?.profile?.lengthSec) || 0, acct = doc?.money?.tiktokAccount || '', f = tiktokFollowers(doc), gaps = [];
  const fmt = (n) => Number(n).toLocaleString('en-US');
  if (acct === 'business') gaps.push({ key: 'account', words: 'an account of TikTok’s Personal type (TikTok says Business accounts are not eligible)' });
  /* R52: the followers are his account's, never Tubeline's; a demo number says so */
  if (!f || f.value < 10000) gaps.push({ key: 'followers', words: f ? `10,000 followers (you have ${fmt(f.value)}${f.demo ? ', demo' : ''})` : '10,000 followers' });
  gaps.push({ key: 'views', words: '100,000 video views in the last 30 days' });
  if (sec && sec < 60) gaps.push({ key: 'length', words: `videos at least one minute long (yours are ${sec} seconds, your setup answer)` });
  const list = (xs) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
  const business = acct === 'business';
  /* R51: Creator Rewards is view pay, not a place for a link: "Can viewers tap a link here?" says so, and the mark is about the pay */
  const markWords = business ? 'View pay, not for a business account: TikTok says business accounts are not eligible.' : `View pay, not yet: it needs ${list(gaps.map(g => g.words))}.`;
  const lenWords = sec ? `Your videos: ${sec < 60 ? `${sec} seconds` : sec === 60 ? '1 minute' : sec % 60 ? `${sec} seconds` : `${sec / 60} minutes`} (your setup answer).` : '';
  /* R52: Studio's final checks accept a take a little shorter than his answer (production-demo.js lengthRange), so at a minute or
   * more one line says TikTok's own floor; under a minute the length is already one of the gaps above */
  const floorWords = sec >= 60 ? 'TikTok counts only videos of 60 seconds or more.' : '';
  /* R52: the demo's answer is labelled the demo's until he picks or clears it himself (accountFromDemo) */
  const acctWords = acct ? `TikTok account type: ${acct[0].toUpperCase() + acct.slice(1)} (${accountFromDemo(doc) ? 'filled in for the made-up channel, demo' : 'your Money route answer'}).` : 'TikTok account type: not chosen yet.';
  return { gaps, markWords, business, tap: PLACES.find(p => p.id === 'tt-rewards')?.tap || 'No', tapKind: 'no',
    you: { state: 'not-yet', words: [lenWords, floorWords, acctWords, f ? '' : 'Tubeline has no follower number for your TikTok account yet.', 'Views in the last 30 days: check them in the TikTok app.'].filter(Boolean).join(' '), number: f } };
}
/** The places his link can (or cannot) be tapped, for his platforms, in the brief's order. Each: the place's data, plus
 *  {label: statusFor(place), notes: [{...note, label}], sources: [SOURCES...], you: youAt(...)}. */
export function placesFor(doc, { now = Date.now() } = {}) {
  const mine = myPlatforms(doc);
  return PLACES.filter(p => mine.includes(p.platform)).map(p => {
    const r = p.id === 'tt-rewards' ? rewardsFor(doc) : null, you = r ? r.you : youAt(doc, p);
    /* R51: a goal place (the TikTok bio link) he cannot use yet is secondary, like YouTube's places he cannot use yet, and carries
     * the next-goal words; once he can use it (bio link on, or 1,000 followers, or a business account) it is a main place */
    const goalNow = p.goal ? usableNow(doc, p) : null;
    const goal = p.goal && !goalNow ? { secondary: true, nextGoal: `Your next goal on ${PLATFORM_NAMES[p.platform]}: ${p.name[0].toLowerCase()}${p.name.slice(1)}. ${you.words}` } : { nextGoal: '' };
    return { ...p, ...(r ? { markWords: r.markWords, tap: r.tap, tapKind: r.tapKind, gaps: r.gaps } : {}), ...goal, platformName: PLATFORM_NAMES[p.platform], label: statusFor(p, { now }),
      notes: p.notes.map(n => ({ ...n, label: statusFor(n, { now }) })), sourceList: sourcesOf(p.sources), you };
  });
}
/** Can he use a goal place now? The TikTok bio link: on, or a personal account with 1,000 followers (add it now), or a business
 *  account he said TikTok has verified (add it now; R52). Not with no account type chosen, under 1,000 followers, or a business
 *  account TikTok has not verified (as far as his answer says): then it stays under "Not now". */
function usableNow(doc, p) {
  if (p.id !== 'tt-bio') return true;
  if (bioLinkOn(doc)) return true;
  const acct = doc?.money?.tiktokAccount || '', f = tiktokFollowers(doc);
  return businessVerified(doc) || (acct === 'personal' && !!f && f.value >= 1000);
}
/** One platform's places in one line (R51), for the top of its group: when no place there can be tapped for him yet, say so first,
 *  and name his next goal. {usable, line, goal} ('' line when he has a place he can use). */
export function placesSummary(doc, platform, { now = Date.now() } = {}) {
  const list = placesFor(doc, { now }).filter(p => p.platform === platform), usable = list.filter(p => !p.secondary).length;
  const goal = list.find(p => p.nextGoal) || null;
  if (usable) return { usable, line: '', goal };
  return { usable, goal, line: `No place on ${PLATFORM_NAMES[platform]} can be tapped for you yet.${goal ? ` ${goal.nextGoal}` : ''}` };
}
/** The line shown when he answered one platform. */
export function hiddenPlatformLine(doc) {
  const mine = myPlatforms(doc); if (mine.length !== 1) return '';
  const other = PLATFORMS.find(p => p !== mine[0]);
  return `You post on ${PLATFORM_NAMES[mine[0]]} only, so ${other === 'tiktok' ? 'TikTok' : 'YouTube'}'s places are hidden. Change this in Settings.`;
}

/* ---------------- words in a description or caption ---------------- */
const TLD = 'com|net|org|io|co|uk|us|ca|au|de|fr|es|it|nl|me|ly|gl|gg|tv|app|dev|shop|store|link|page|site|online|info|biz|xyz|to|be|ai|example|club|blog|live|fm|so|sh|cc|eu';
const ADDRESS = [/\bhttps?:\/\/[^\s<>"”)\]]+/gi, /\bwww\.[^\s<>"”)\]]+/gi,
  new RegExp(`(?<![@\\w.-])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:${TLD})(?![\\w-])(?:\\/[^\\s<>"”)\\]]*)?`, 'gi')];
const PHRASES = [
  ['below', /\blinks?\s+(?:is\s+|are\s+)?(?:down\s+)?below\b/gi],
  ['description', /\blinks?\s+(?:is\s+|are\s+)?in\s+(?:the\s+|my\s+)?description\b/gi],
  ['caption', /\blinks?\s+(?:is\s+|are\s+)?in\s+(?:the\s+|my\s+)?caption\b/gi],
  ['comments', /\bin\s+the\s+comments\b/gi],
  ['pinned', /\bpinned\s+comments?\b/gi]
];
const BIO = /\blink(?:ed|s)?\s+(?:is\s+|are\s+)?in\s+(?:my\s+|the\s+)?bio\b/gi;
/** Words viewers can't tap in a description or caption, or that send them where a link can't be tapped. A Sources list with
 *  publisher names and no addresses has none. [{kind, words, index}] in text order. */
export function linkWords(text, platform = 'youtube', { bioOn } = {}) {
  const s = String(text ?? '').replace(/[’‘]/g, "'"), out = [], taken = [];
  const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
  for (const re of ADDRESS) for (const m of s.matchAll(re)) {
    const w = m[0].replace(/[.,;:!?'"]+$/, ''), a = m.index, b = a + w.length;
    if (w && free(a, b)) { taken.push([a, b]); out.push({ kind: 'address', words: w, index: a }); }
  }
  for (const [kind, re] of PHRASES) for (const m of s.matchAll(re)) out.push({ kind, words: m[0], index: m.index });
  if (platform === 'tiktok' && bioOn !== true) for (const m of s.matchAll(BIO)) out.push({ kind: 'bio', words: m[0], index: m.index });
  return out.sort((x, y) => x.index - y.index);
}
/** A product name with any web address taken out (a money line never carries one). */
function cleanName(p) {
  let s = String(p || '').replace(/\s+/g, ' ').trim();
  for (const f of linkWords(s, 'youtube').filter(x => x.kind === 'address').reverse()) s = s.slice(0, f.index) + s.slice(f.index + f.words.length);
  return s.replace(/\s{2,}/g, ' ').replace(/^[\s,:;.-]+|[\s,:;-]+$/g, '').trim();
}
/** The money line for a Short's description or caption: YouTube "[Product] is linked on my channel page. Paid link: I earn if you
 *  buy." (own offer: "My [offer] is on my channel page."); TikTok the same with "in my bio", only once the bio link is on. ''
 *  when the Short earns from nothing, is not answered, has no product name, or (TikTok) the bio link is not on. Never a web address. */
export function moneyLine(doc, v, platform = 'youtube') {
  const kind = v?.money?.kind || ''; if (kind !== 'affiliate' && kind !== 'own') return '';
  const name = cleanName(v.money.product); if (!name) return '';
  const tt = platform === 'tiktok'; if (tt && !bioLinkOn(doc)) return '';
  const place = tt ? 'in my bio' : 'on my channel page';
  const line = kind === 'affiliate' ? `${name[0].toUpperCase()}${name.slice(1)} is linked ${place}. Paid link: I earn if you buy.` : `My ${name} is ${place}.`;
  return linkWords(line, platform, { bioOn: true }).length ? '' : line;
}

/* ---------------- disclosures said in the Short (Studio's money-said and money-product) ---------------- */
const norm = (s) => String(s || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasPhrase = (text, list) => list.some(p => new RegExp(`(^|[^a-z0-9])${esc(norm(p))}([^a-z0-9]|$)`).test(norm(text)));
const productName = (p) => norm(String(p || '').replace(/\([^)]*\)/g, '')).trim();
function sceneAt(take, i) { let n = 0; for (let k = 0; k < i; k++) n += Number(take.scenes[k]?.dur) || 0; return n; }
/** The platforms a Short goes to (its own answer, else both). */
const shortPlatforms = (video) => (Array.isArray(video?.platforms) && video.platforms.length ? video.platforms : PLATFORMS);
/** The product's name as a sentence says it: no address, no bracketed note ("(demo)"), no leading article, first letter small
 *  unless the name starts with capitals ("LEGO"). '' when none. */
function sayName(product) {
  let n = cleanName(String(product || '').replace(/\([^)]*\)/g, ' ')).replace(/[.!?;:,]+$/, '').trim().replace(/^(?:the|a|an|my|your)\s+/i, '').trim();
  if (n.length > 1 && /^[A-Z][a-z]/.test(n)) n = n[0].toLowerCase() + n.slice(1);
  return n;
}
/** R52: the disclosure to say for a Short that goes to TikTok: it says the Short earns from it and names the product, with no words
 *  about a link (one video plays on both platforms, and TikTok viewers have no link to tap until his bio link is on). It still
 *  passes Studio's money-said check (it has a DISCLOSE_WORDS phrase). Affiliate: "I earn a commission if you buy the [product]."
 *  (no name: "I earn from it if you buy."); own offer: "I sell the [offer] myself." (no name: the Money route's "This is my own guide.").
 *  '' when the Short earns from nothing or is not answered. */
export function linkFreeSay(video) {
  const kind = video?.money?.kind || '', name = sayName(video?.money?.product);
  if (kind === 'affiliate') return name ? `I earn a commission if you buy the ${name}.` : (DISCLOSE.affiliate.lines.find(l => l.id === 'aff-say')?.say || 'I earn a commission if you buy it.');
  if (kind === 'own') return name ? `I sell the ${name.replace(/^own\s+/i, '')} myself.` : (DISCLOSE.own.lines.find(l => l.id === 'own-say')?.say || 'This is my own guide.');
  return '';
}
/** R53: is this sentence a money line only (a disclosure, "paid link", or where the link is) and nothing else? Such a sentence is
 *  not a fact that needs a source, so Studio's fact check leaves it out when it compares a scene's words with the checked ones.
 *  A sentence with a digit in it is never one (it may say a fact). */
export function isMoneyLine(sen) {
  const t = String(sen || '').trim(); if (!t || /\d/.test(t)) return false;
  const where = [DISCLOSE.affiliate.lines.find(l => l.id === 'aff-where')?.say, DISCLOSE.affiliate.lines.find(l => l.id === 'aff-where-tt')?.say].filter(Boolean);
  return hasPhrase(t, [...DISCLOSE_WORDS.affiliate, ...DISCLOSE_WORDS.own, AFFILIATE_ALONE]) || where.some(w => norm(t) === norm(w));
}
/** R52: is this sentence his disclosure (it says the Short earns from his affiliate link or is his own offer, or says "affiliate
 *  link")? Then the same disclosure with no link words (linkFreeSay), for the TikTok link-words look: the disclosure must stay, only
 *  the link words go. '' when the sentence is not a disclosure, or the Short earns from nothing. */
export function disclosureWithoutLink(sen, video) {
  const kind = video?.money?.kind || ''; if (kind !== 'affiliate' && kind !== 'own') return '';
  const isDisc = hasPhrase(sen, DISCLOSE_WORDS[kind]) || (kind === 'affiliate' && hasPhrase(sen, [AFFILIATE_ALONE]));
  return isDisc ? linkFreeSay(video) : '';
}
/** The line Studio's money-said block suggests: the Money route's words ("I earn a commission if you buy it.") for a
 *  Short that goes to YouTube only; for a Short that also goes to TikTok the link-free disclosure (linkFreeSay), so following the
 *  advice never trips the TikTok link-words look (R52). */
export function disclosureSay(video) {
  const kind = video?.money?.kind || ''; if (kind !== 'affiliate' && kind !== 'own') return '';
  /* the own-offer line ("This is my own guide.") has no link words: it is the same on both platforms */
  return kind === 'affiliate' && shortPlatforms(video).includes('tiktok') ? linkFreeSay(video) : DISCLOSE[kind].lines[0].say;
}
/** Findings for a take of a Short that earns from something (video.money.kind 'affiliate' or 'own'); [] otherwise.
 *  money-said: no spoken line says it -> block; "affiliate link" alone -> warn; said after the product's first mention -> warn; said
 *  -> info (captions show it at the same time). money-product: the product's name in no scene and not in the cover text -> warn. */
export function disclosureFindings(take, video) {
  const kind = video?.money?.kind || ''; if (kind !== 'affiliate' && kind !== 'own') return [];
  const scenes = Array.isArray(take?.scenes) ? take.scenes : [], words = DISCLOSE_WORDS[kind], out = [];
  const what = kind === 'own' ? 'your own offer' : 'your affiliate link', like = disclosureSay(video);
  const said = scenes.findIndex(s => hasPhrase(s.text, words)), prod = productName(video.money.product);
  const first = prod ? scenes.findIndex(s => norm(s.text).includes(prod)) : -1;
  const f = (check, severity, k, w, i = -1) => out.push({ check, severity, kind: k, key: k, words: w, sceneId: i >= 0 ? scenes[i].id || '' : '', at: i >= 0 ? sceneAt(take, i) : null });
  if (said < 0) {
    const alone = kind === 'affiliate' ? scenes.findIndex(s => hasPhrase(s.text, [AFFILIATE_ALONE])) : -1;
    if (alone >= 0) f('money-said', 'warn', 'affiliate-alone', 'Add “paid link” or “I earn from it”: “affiliate link” alone may not be understood (FTC).', alone);
    else f('money-said', 'block', 'said-missing', `This Short earns from ${what}, but it never says so. Add a line like “${like}”`);
  } else {
    if (first >= 0 && said > first) f('money-said', 'warn', 'said-late', 'The line that says what this Short earns from comes after the product is first mentioned. Say it earlier: before or as the product comes up.', said);
    f('money-said', 'info', 'captions-info', 'Your captions show the spoken line on screen at the same time.', said);
  }
  /* R51: "TikTok needs ..." is TikTok's rule: a Short made for YouTube only gets the same look in words that do not cite TikTok
   * (the Money route's "Name the product" line for a YouTube-only owner, money-data aff-name only.youtube) */
  const plats = shortPlatforms(video), ttRule = plats.includes('tiktok');
  const why = ttRule ? 'TikTok needs viewers to know it without opening your profile.' : `so viewers know what ${kind === 'own' ? 'your offer' : 'your paid link'} is for (Tubeline's suggestion).`;
  if (!prod) f('money-product', 'warn', 'product-unnamed', `Type the product's name under “What this Short earns from”, then say or show it${ttRule ? ': ' : ', '}${why}`);
  else if (first < 0 && !norm(take?.thumbnail?.text).includes(prod)) f('money-product', 'warn', 'product-missing', `Say or show the product's name${ttRule ? ': ' : ', '}${why}`);
  return out;
}

/* ---------------- money checks ---------------- */
const usd = (n) => (n < 0 ? '−$' : '$') + Math.abs(n).toFixed(2);
/** One money check added up: earned minus spent, and whether that period was profitable. Nothing else (no trend, no forecast). */
export function checkSummary(c) {
  const net = c && c.earned != null && c.spent != null ? Math.round((c.earned - c.spent) * 100) / 100 : null, demo = c?.source === 'demo';
  return { net, profitable: net == null ? null : net > 0, demo,
    words: net == null ? 'Not added up: earned or spent is missing.' : net > 0 ? 'Profitable: yes' : 'Profitable: not yet',
    netWords: net == null ? '' : `Earned minus spent: ${usd(net)}`,
    sourceWords: demo ? 'Demo numbers, made up for the sample channel' : 'Your numbers, typed by you' };
}
/** What Tubeline knows was actually charged between two days (YYYY-MM-DD, in his time zone): cost lines with estimate false. */
export function chargedThrough(doc, from, to) {
  if (!isYmd(from) || !isYmd(to)) return { amount: 0, n: 0, words: '' };
  const a = ymdDay(from), b = ymdDay(to); let amount = 0, n = 0;
  for (const v of doc?.videos || []) for (const t of v.variants || []) for (const l of t.costs || []) {
    if (l.estimate !== false || !l.at) continue; const d = dayIn(doc, Date.parse(l.at)); if (d < a || d > b) continue; amount += Number(l.amount) || 0; n++;
  }
  amount = Math.round(amount * 100) / 100;
  return { amount, n, words: `${usd(amount)} charged through Tubeline` };
}

/* ---------------- what to say, for his platforms ---------------- */
/** A disclosure line in the words for an owner on one platform (money-data `only`): its text, status, why and sources replaced. */
function lineFor(l, o) { const v = o && l.only?.[o]; if (!v) return l; const { only, ...rest } = l; return { ...rest, ...v, base: l.id }; }
/** What to say in a Short (Plan > Money route, section 3), for his platforms (R51): each block's lines for his platforms only, in the
 *  words for an owner on one platform (no TikTok rule shown to a YouTube-only owner), each with its label (statusFor).
 *  { affiliate|own|none|hub|never: { title, lines: [{...line, label}] } } (a block with no line for him is left out). */
export function discloseFor(doc, { now = Date.now() } = {}) {
  const mine = myPlatforms(doc), o = onlyPlatform(doc), out = {};
  for (const [k, b] of Object.entries(DISCLOSE)) {
    const lines = b.lines.filter(l => !l.platforms || l.platforms.some(p => mine.includes(p))).map(l => lineFor(l, o)).map(l => ({ ...l, label: statusFor(l, { now }) }));
    if (lines.length) out[k] = { ...b, lines };
  }
  return out;
}

/** The link page's rules (Plan > Money route > Link page) in the words for his platforms, each with its label. */
export function hubRulesFor(doc, { now = Date.now() } = {}) { const o = onlyPlatform(doc); return HUB_RULES.map(r => lineFor(r, o)).map(r => ({ ...r, label: statusFor(r, { now }) })); }

/* ---------------- every rule, for checks and for RICHARD ---------------- */
/** Every place, note and rule with an id, status and sources: [{id, where, status, why?, sources, text}]. A line's words for an owner
 *  on one platform (`only`) are a rule of their own, id "<id>@<platform>". */
export function allRules() {
  const r = [];
  for (const p of PLACES) { r.push({ id: p.id, where: 'place', status: p.status, why: p.why, sources: p.sources, text: p.name }); for (const n of p.notes) r.push({ ...n, where: 'place note' }); }
  for (const [k, b] of Object.entries(DISCLOSE)) for (const l of b.lines) {
    r.push({ ...l, where: 'disclose.' + k });
    for (const o of Object.keys(l.only || {})) r.push({ ...lineFor(l, o), id: `${l.id}@${o}`, where: 'disclose.' + k });
  }
  for (const l of [...HUB_RULES, ...ACCOUNT_TYPES.lines, ...PROGRAM_RULES, ...CHANNEL_RULES]) {
    r.push({ ...l, where: 'rule' });
    for (const o of Object.keys(l.only || {})) r.push({ ...lineFor(l, o), id: `${l.id}@${o}`, where: 'rule' });
  }
  return r;
}
/** One place, note or rule by its id (allRules), or null. Screens label a rule with statusFor(ruleById(id)), never words of their own. */
export const ruleById = (id) => allRules().find(r => r.id === id) || null;
/** A rule's label by id: statusFor(ruleById(id)), plus its first source. null for an unknown id. */
export function ruleLabel(id, { now = Date.now() } = {}) { const r = ruleById(id); if (!r) return null; const st = statusFor(r, { now }); return { ...st, rule: r, source: st.sources[0] || null }; }
/** What a Short that earns from `kind` should say (Studio's help line under "What this Short earns from"), built from DISCLOSE and
 *  the places' own "what to say" words, for his platforms. '' when not answered. */
export function earnsHelp(kind, platforms = PLATFORMS, video = null) {
  const say = (id) => (PLACES.find(p => p.id === id)?.say || '').replace(/\s*\(.*\)\s*$/, ''), ln = (b, id) => DISCLOSE[b].lines.find(l => l.id === id) || {};
  const yt = platforms.includes('youtube'), tt = platforms.includes('tiktok'), bio = `“${say('tt-bio')}” (only once your bio link is on)`;
  /* R52: a Short for both platforms is one video: words about a link in it play on TikTok too, so where the link is goes in the
   * description (YouTube) and the caption (TikTok), and the spoken disclosure has no link words (linkFreeSay) */
  const where = yt ? (tt ? `in the description, “${say('yt-profile')}” On TikTok, in the caption: ${bio}.` : `“${say('yt-profile')}”`) : `${bio}.`;
  if (kind === 'none') return ln('none', 'none').text || '';
  const affSay = tt ? linkFreeSay({ money: { kind: 'affiliate', product: video?.money?.product || '' } }) : ln('affiliate', 'aff-say').say;
  if (kind === 'affiliate') return `${ln('affiliate', 'aff-say').head}, out loud: “${affSay}”${tt ? (yt ? ' No words about a link in it: the video plays on TikTok too.' : ' No words about a link in it before your bio link is on.') : ''} ${ln('affiliate', 'aff-name').head}, and say where the link is: ${where}`;   // aff-name's head is the same on every platform
  if (kind === 'own') return `${ln('own', 'own-say').head} (“${ln('own', 'own-say').say}”), name it, and say where it is: ${where}`;
  return '';
}
/** The brief's UNCONFIRMED items (and its "Still open" list): each must read "Not confirmed". */
export const MUST_BE_UNCONFIRMED = Object.freeze(['yt-profile-advanced', 'yt-posts', 'aff-yt-paid', 'tt-shop-business', 'tt-account-shop', 'tt-caption',
  'hub-third-party', 'hub-amzn-to', 'yt-comments-pinned', 'own-yt-paid', 'yt-ppp-wording']);
export const FIRST_PARTY_HOSTS = Object.freeze(['support.google.com', 'blog.youtube', 'developers.google.com', 'www.tiktok.com', 'developers.tiktok.com',
  'seller-us.tiktok.com', 'newsroom.tiktok.com', 'affiliate-program.amazon.com', 'www.aboutamazon.com', 'www.ftc.gov']);
const PLAN_TABS = ['weeks', 'money'], MONEY_SECS = ['link', 'places', 'say', 'hub', 'offer', 'checks'];

/* ---------------- selfCheck: acceptance check 1 ---------------- */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, w) => (c ? pass : fail).push(w);
  try {
    const weeks = allWeeks(), steps = weeks.flatMap(w => w.steps), ids = steps.map(s => s.id);
    ok(weeks.length === 10 && weeks.every((w, i) => w.n === i + 1), `weeks run 1..10 with no gaps (${weeks.map(w => w.n).join(',')})`);
    ok(new Set(ids).size === ids.length, `every step id is unique (${ids.length} steps)`);
    ok(ids.every(id => id.startsWith('sp-') && SHORTS_STEP_ID.test(id)), 'every step id starts sp- and matches the contract pattern');
    const bad = steps.filter(s => !s.t || !s.why || !Array.isArray(s.how) || s.how.length < 2 || s.how.length > 4 || !s.time || !s.cost || !s.go);
    ok(!bad.length, `every step has a title, a why, 2 to 4 how lines, time, cost and where${bad.length ? ': ' + bad.map(s => s.id).join(', ') : ''}`);
    ok(steps.every(s => !s.platforms || s.platforms.every(p => PLATFORMS.includes(p))) && steps.every(s => !s.onlyIf || s.onlyIf === 'amazon'), 'platforms and onlyIf use known values');
    { const cf = steps.find(s => s.id === 'sp-clean-file'), dd = stepText({ mode: 'demo' }, cf), dl = stepText({ mode: 'live' }, cf);
      ok(cf && dd.how.length >= 2 && dd.how.length <= 4 && !dd.how.some(h => /^Press Save|press Save to this computer/i.test(h)) && dd.how.some(h => h.includes('for watching only')) && dl.how.some(h => /^Press Save to this computer/.test(h)),
        'R64: in the demo the clean-file step never tells him to press Save (its demo how-to); in his own workspace it does'); }
    ok(steps.every(s => !s.src || s.src.every(k => SOURCES[k])) && (PLAN.introSrc || []).every(k => SOURCES[k]), 'every source key a step names exists');
    /* every week has a step for YouTube-only, TikTok-only and both */
    const docFor = (platforms, extra = {}) => ({ profile: { platforms, timezone: 'UTC' }, shortsPlan: { start: '', ticks: {} }, money: { link: { kind: '', program: '' }, tiktokAccount: '' }, ...extra });
    const combos = [['youtube'], ['tiktok'], ['youtube', 'tiktok']];
    for (const c of combos) { const vs = visibleSteps(docFor(c)); ok(weeks.every(w => vs.some(s => s.week === w.n)), `every week has a step for ${c.join(' and ')}`); }
    ok(!visibleSteps(docFor(['youtube'])).some(s => s.platforms && !s.platforms.includes('youtube')) && !visibleSteps(docFor(['tiktok'])).some(s => s.platforms && !s.platforms.includes('tiktok')), 'a one-platform plan shows no other platform\'s steps');
    const amz = docFor(['youtube', 'tiktok'], { money: { link: { kind: 'affiliate', program: 'amazon' }, tiktokAccount: '' } });
    ok(!visibleSteps(docFor(['youtube', 'tiktok'])).some(s => s.id === 'sp-amazon-when') && visibleSteps(amz).some(s => s.id === 'sp-amazon-when'), 'sp-amazon-when shows only for Amazon Associates');
    /* every go link opens an existing route */
    let routes = ['overview', 'research', 'studio', 'publishing', 'live', 'plan', 'setup', 'settings', 'privacy'];
    try { if (typeof document !== 'undefined' && document.querySelector('script[src$="js/app.js"]')) routes = Object.keys((await import('./app.js')).ROUTES); } catch { /* keep the list */ }
    const goBad = steps.filter(s => {
      if (s.go === 'Outside Tubeline: YouTube Studio' || s.go === 'Outside Tubeline: the TikTok app') return false;
      const m = /^#\/([a-z]+)(?:\?(.*))?$/.exec(s.go); if (!m || !routes.includes(m[1])) return true;
      const q = Object.fromEntries(new URLSearchParams(m[2] || ''));
      if (m[1] === 'plan') return (q.tab && !PLAN_TABS.includes(q.tab)) || (q.sec && (!MONEY_SECS.includes(q.sec) || q.tab !== 'money'));
      if (m[1] === 'research') return q.tab && !['channels', 'ideas'].includes(q.tab);
      return false;
    });
    ok(!goBad.length, `every go link opens an existing route${goBad.length ? ': ' + goBad.map(s => `${s.id} ${s.go}`).join(', ') : ` (routes: ${routes.join(', ')})`}`);
    /* the Money route checklist: every route step, each once, in plan order */
    for (const d of [docFor(['youtube', 'tiktok']), amz, docFor(['youtube']), docFor(['tiktok'])]) {
      const cl = routeChecklist(d).map(s => s.id), want = visibleSteps(d).filter(s => s.route).map(s => s.id);
      ok(new Set(cl).size === cl.length && cl.join() === want.join(), `every route step is on the Money route checklist once, in plan order (${(d.profile.platforms).join('+')}${d === amz ? ', Amazon' : ''}: ${cl.length})`);
    }
    ok(steps.filter(s => s.route).every(s => routeChecklist(amz).some(x => x.id === s.id)), 'every route step reaches the checklist for some answer');
    /* sources: first-party, dated, quoted under 15 words */
    const srcBad = Object.values(SOURCES).filter(s => { try { const u = new URL(s.url); return u.protocol !== 'https:' || !FIRST_PARTY_HOSTS.includes(u.host); } catch { return true; } });
    ok(!srcBad.length, `every source is on a first-party host${srcBad.length ? ': ' + srcBad.map(s => s.key).join(', ') : ''}`);
    ok(Object.values(SOURCES).every(s => s.read === '2026-12-11' && s.read === READ), 'every source says read 2026-12-11');
    ok(Object.values(SOURCES).every(s => s.quote.split(/\s+/).filter(Boolean).length < 15), 'every quote is under 15 words');
    const rules = allRules();
    const noSrc = rules.filter(r => !r.sources?.length || !r.sources.some(k => SOURCES[k] && FIRST_PARTY_HOSTS.includes(new URL(SOURCES[k].url).host)) || r.sources.some(k => !SOURCES[k]));
    ok(!noSrc.length, `every place and rule has at least one first-party source, and every key exists (${rules.length} items)${noSrc.length ? ': ' + noSrc.map(r => r.id).join(', ') : ''}`);
    ok(rules.every(r => r.sources.some(k => SOURCES[k]?.quote)), 'every place and rule rests on at least one quoted source');
    ok(rules.every(r => [CHECKED, UNCONFIRMED].includes(r.status) && (r.status === CHECKED || r.why)), 'every item is Checked or Not confirmed, and every Not confirmed says why');
    ok(new Set(rules.map(r => r.id)).size === rules.length, 'every place and rule id is unique');
    const unc = MUST_BE_UNCONFIRMED.map(id => [id, rules.find(r => r.id === id)]);
    ok(unc.every(([, r]) => r && r.status === UNCONFIRMED && statusFor(r).label === 'Not confirmed'), `every UNCONFIRMED item in the brief reads Not confirmed (${unc.filter(([, r]) => !r || r.status !== UNCONFIRMED).map(([i]) => i).join(', ') || 'all ' + unc.length})`);
    ok(['yt-desc', 'yt-comments', 'yt-related', 'yt-shopping', 'yt-brand', 'tt-bio', 'tt-shop', 'tt-rewards', 'yt-profile'].every(id => PLACES.find(p => p.id === id)?.status === CHECKED), 'the places the brief marks Checked are Checked');
    ok(PLACES.map(p => p.id).join() === 'yt-profile,yt-desc,yt-comments,yt-related,yt-posts,yt-shopping,yt-brand,tt-bio,tt-caption,tt-shop,tt-rewards', 'the places are in the brief\'s order');
    /* labels: date, 90-day rule */
    const st = statusFor(PLACES[1], { now: Date.parse('2026-12-12T12:00:00Z') }), old = statusFor(PLACES[1], { now: Date.parse('2027-03-12T12:00:00Z') });
    ok(st.words === 'Checked on YouTube\'s own help page, 11 Dec 2026' && st.readWords === 'read 11 Dec 2026' && !st.stale, `Checked label: "${st.words}"`);
    ok(old.stale && old.staleWords === STALE_WORDS && !statusFor(PLACES[1], { now: Date.parse('2027-03-10T12:00:00Z') }).stale, 'after 90 days the label adds "Read more than 3 months ago"');
    ok(statusFor(PLACES.find(p => p.id === 'yt-posts')).words === 'Not confirmed: YouTube\'s pages disagree. Test it on your own channel.', 'Not confirmed label says why in plain words');
    ok(['yt-desc', 'tt-caption', 'aff-yt-paid', 'own-yt-paid', 'aff-tt-commercial', 'own-tt'].every(id => ruleLabel(id)?.words === statusFor(ruleById(id)).words) && ruleLabel('aff-yt-paid').label === 'Not confirmed' && ruleLabel('nope') === null,
      'ruleLabel(id) is statusFor of the Money route\'s own rule (the labels Publishing shows)');
    ok(earnsHelp('affiliate', ['youtube']).includes(DISCLOSE.affiliate.lines[0].say) && !earnsHelp('affiliate', ['youtube']).includes('TikTok') && earnsHelp('own', ['tiktok']).includes('in my bio') && earnsHelp('', PLATFORMS) === '',
      'earnsHelp builds Studio\'s help line from DISCLOSE and the places, for his platforms');
    /* places for his platforms */
    const yOnly = placesFor(docFor(['youtube'])), tOnly = placesFor(docFor(['tiktok']));
    ok(yOnly.every(p => p.platform === 'youtube') && tOnly.every(p => p.platform === 'tiktok') && /TikTok's places are hidden/.test(hiddenPlatformLine(docFor(['youtube']))) && hiddenPlatformLine(docFor(['youtube', 'tiktok'])) === '', 'places follow his platforms, with the hidden-platform line');
    ok(yOnly.filter(p => p.needs === 'yt-studio').every(p => p.you.number === null && /Check this in YouTube Studio/.test(p.you.words)), 'numbers Tubeline does not read say "Check this in YouTube Studio" and show none');
    /* Creator Rewards: his own length, account type and followers decide the "why not" (R51) */
    const rw = (sec, acct, n) => placesFor(docFor(['tiktok'], { profile: { platforms: ['tiktok'], timezone: 'UTC', lengthSec: sec }, money: { link: {}, tiktokAccount: acct }, analytics: n == null ? [] : [{ scope: 'account', platform: 'tiktok', source: 'demo', fetchedAt: '2026-12-09T18:00:00Z', metrics: { followers: n } }] })).find(p => p.id === 'tt-rewards');
    const r90 = rw(90, 'personal', 286), r45 = rw(45, '', 286), rB = rw(90, 'business', 286), rBig = rw(120, 'personal', 20000);
    ok(r90 && ![r90.who, r90.markWords, r90.you.words].join(' ').match(/20 to 60|1-minute|one minute long \(yours/) && /10,000 followers \(you have 286, demo\)/.test(r90.markWords) && !/Tubeline has/.test(r90.markWords + r90.you.words) && /100,000 video views in the last 30 days/.test(r90.markWords) && /Your videos: 90 seconds \(your setup answer\)/.test(r90.you.words) && r90.you.number?.value === 286,
      `Creator Rewards at 90 seconds names the follower and view gaps, never the length (${r90?.markWords})`);
    ok(/yours are 45 seconds, your setup answer/.test(r45.markWords) && !/20 to 60/.test(r45.who + r45.markWords), `at 45 seconds the length is a gap, in his own answer's words (${r45.markWords})`);
    ok(rB.markWords === 'View pay, not for a business account: TikTok says business accounts are not eligible.' && /^No: it pays for views/.test(rB.tap) && /^No: it pays for views/.test(r90.tap) && /business accounts are not eligible/.test(ACCOUNT_TYPES.business.points.join(' ')) && !/1-minute|minute videos anyway/.test(ACCOUNT_TYPES.business.points.join(' ')), 'a business account: TikTok\'s own reason, on the place and on the account-type card');
    ok(!/followers \(/.test(rBig.markWords) && /100,000 video views/.test(rBig.markWords) && !/minute/.test(rBig.markWords), `20,000 followers at 2 minutes: only the views rule is left (${rBig.markWords})`);
    ok(!/20 to 60/.test(JSON.stringify(PLACES) + JSON.stringify(ACCOUNT_TYPES)), 'no place or account point states a fixed "20 to 60 seconds"');
    /* R51: what a Checked label covers, and what sits under a Not confirmed note */
    const ytp = PLACES.find(p => p.id === 'yt-profile'), ytc = PLACES.find(p => p.id === 'yt-comments');
    ok(!/^Any channel\.?$/.test(ytp.who) && /not confirmed/i.test(ytp.who) && /advanced features/.test(ytp.tap) && ytp.notes.some(n => n.id === 'yt-profile-advanced' && n.status === UNCONFIRMED),
      `channel page links: the Checked card does not claim tappable links without advanced features (${ytp.tap} | ${ytp.who})`);
    ok(!/pinned/i.test(ytc.name + ytc.who + ytc.tap) && ytc.notes.some(n => n.id === 'yt-comments-pinned' && n.status === UNCONFIRMED), 'comments: pinned comments are only in the Not confirmed note, not in the Checked card\'s title');
    ok(ACCOUNT_TYPES.lines.some(l => l.id === 'tt-account-anchors' && l.status === UNCONFIRMED && l.sources.includes('tt-accounts')) && /Links on posts/.test(ACCOUNT_TYPES.business.points.join(' ')) && /Links on posts/.test(ACCOUNT_TYPES.personal.points.join(' ')),
      'the account-type comparison names links on posts (TikTok\'s page), Not confirmed beyond that');
    const rwP = PLACES.find(p => p.id === 'tt-rewards');
    ok(/^No: it pays for views/.test(rwP.tap) && !/Not for you/.test(rwP.tap) && /^View pay/.test(r90.markWords), `Creator Rewards: "Can viewers tap a link here?" says it is view pay, not a place for a link (${r90.tap})`);
    /* bio link and the money line */
    const snap = (n, source = 'demo') => [{ scope: 'account', platform: 'tiktok', source, fetchedAt: '2026-12-09T18:00:00Z', metrics: { followers: n } }];
    const demoTk = docFor(['youtube', 'tiktok'], { money: { link: { kind: 'own' }, tiktokAccount: 'personal' }, shortsPlan: { start: '2026-10-27', ticks: { 'sp-tt-account': 'x' } }, analytics: snap(286) });
    const tkBio = tOnly.find(p => p.id === 'tt-bio'), demoBio = placesFor(demoTk).find(p => p.id === 'tt-bio');
    ok(!bioLinkOn(demoTk) && demoBio.you.number?.value === 286 && /Demo numbers, made up/.test(demoBio.you.number.words) && /refreshed 9 Dec 2026/.test(demoBio.you.number.words) && /needs 1,000/.test(demoBio.you.words) && tkBio.you.number === null,
      `the demo's 286 TikTok followers show with source and date, bio link not on (${demoBio.you.number?.words})`);
    const onDoc = { ...demoTk, analytics: snap(1200), shortsPlan: { start: '2026-10-27', ticks: { 'sp-tt-1000': 'x' } } };
    /* R51: the TikTok bio link is his next goal, drawn quieter, while he cannot use it; TikTok then says first that nothing can be tapped */
    const sumT = placesSummary(demoTk, 'tiktok'), at1200 = placesFor({ ...demoTk, analytics: snap(1200) }).find(p => p.id === 'tt-bio');
    ok(demoBio.secondary === true && /^Your next goal on TikTok: website link in your bio\. Not yet: 286 followers/.test(demoBio.nextGoal) && sumT.usable === 0 && /^No place on TikTok can be tapped for you yet\. Your next goal on TikTok/.test(sumT.line),
      `286 followers: no TikTok place can be tapped yet, the bio link is the next goal (${sumT.line})`);
    const bizV = { ...demoTk, money: { link: {}, tiktokAccount: 'business', tiktokVerified: true } };
    ok(at1200.secondary === false && !at1200.nextGoal && placesSummary({ ...demoTk, analytics: snap(1200) }, 'tiktok').line === '' && placesFor(bizV).find(p => p.id === 'tt-bio').secondary === false
      && placesSummary(demoTk, 'youtube').line === '', 'at 1,000 followers (or a business account TikTok verified, his answer) the bio link is a main place; YouTube has places he can use');
    ok(/^This step is ticked on your plan \(demo\)/.test(placesFor({ ...docFor(['youtube']), mode: 'demo', shortsPlan: { start: '2026-10-27', ticks: { 'sp-yt-link': 'x' } } }).find(p => p.id === 'yt-profile').you.words)
      && /^You ticked this step/.test(placesFor({ ...docFor(['youtube']), mode: 'live', shortsPlan: { start: '2026-10-27', ticks: { 'sp-yt-link': 'x' } } }).find(p => p.id === 'yt-profile').you.words), 'a tick in the demo is "ticked on your plan (demo)", never "You ticked"');
    /* R52: who gave the answer. A tick or account type the demo made is the demo's; once he ticks again or picks himself, it is his */
    { const st = '2026-10-27T09:00:00Z', yt = (ticks, extra = {}) => placesFor({ ...docFor(['youtube']), mode: 'demo', shortsPlan: { start: '2026-10-27', startedAt: st, restartedAt: null, ticks }, ...extra }).find(p => p.id === 'yt-profile').you.words;
      ok(/^This step is ticked on your plan \(demo\)/.test(yt({ 'sp-yt-link': '2026-10-30T19:30:00Z' })) && /^You ticked this step/.test(yt({ 'sp-yt-link': '2026-12-11T12:00:00Z' }))
        && /^You ticked this step/.test(placesFor({ ...docFor(['youtube']), mode: 'demo', shortsPlan: { start: '2026-12-01', startedAt: '2026-12-01T09:00:00Z', restartedAt: '2026-12-01T09:00:00Z', ticks: { 'sp-yt-link': '2026-12-02T10:00:00Z' } } }).find(p => p.id === 'yt-profile').you.words),
        'R52: the demo\'s tick says "(demo)"; a tick he made himself after the demo began (or after Start over) says "You ticked"');
      const acctDoc = (audit) => ({ ...docFor(['tiktok'], { profile: { platforms: ['tiktok'], timezone: 'UTC', lengthSec: 45 } }), mode: 'demo', money: { link: {}, tiktokAccount: 'personal', demo: true }, audit });
      const aDemo = rewardsFor(acctDoc([])).you.words, aHis = rewardsFor(acctDoc([{ action: 'money.tiktok_account', actor: 'owner' }])).you.words;
      ok(accountFromDemo(acctDoc([])) && /TikTok account type: Personal \(filled in for the made-up channel, demo\)/.test(aDemo) && !/your Money route answer/.test(aDemo)
        && !accountFromDemo(acctDoc([{ action: 'money.tiktok_account', actor: 'owner' }])) && /TikTok account type: Personal \(your Money route answer\)/.test(aHis),
        `R52: the demo's account type is labelled the demo's until he picks it himself (${aDemo})`); }
    /* R52: at a minute or more, TikTok's own floor is said once (Studio accepts a take a little shorter than his answer) */
    { const r60 = rw(60, 'personal', 286), r120 = rw(120, 'personal', 286);
      ok(!r60.gaps.some(g => g.key === 'length') && /TikTok counts only videos of 60 seconds or more\./.test(r60.you.words) && /TikTok counts only videos of 60 seconds or more\./.test(r120.you.words) && !/counts only videos/.test(r45.you.words),
        `R52: at 60 seconds the length is no gap, and TikTok's 60-second floor is said (${r60.you.words})`); }
    /* R53: a disclosure or a where-the-link-is line is a money line, never a fact to source; a sentence with a number never is */
    ok(isMoneyLine('I earn a commission if you buy the moon lamp.') && isMoneyLine('The link is on my channel page.') && isMoneyLine('This is my own guide.')
      && !isMoneyLine('The Moon is 384,400 km away.') && !isMoneyLine('I earn 5 dollars a sale.') && !isMoneyLine('First second: no bang.'), 'R53: isMoneyLine');
    ok(DISCLOSE.affiliate.lines[0].say === 'I earn a commission if you buy it.' && linkWords(DISCLOSE.affiliate.lines[0].say, 'tiktok').length === 0, 'R53: the Money route\'s copyable line has no link words');
    /* R52: "Never" rests on the FTC's FAQ (say it out loud in a video too), not on Disclosures 101 alone, which calls #ad fine */
    { const nv = DISCLOSE.never.lines[0], dy = discloseFor(docFor(['youtube'])).never.lines[0], dt = discloseFor(docFor(['tiktok'])).never.lines[0];
      ok(nv.sources[0] === 'ftc-faq' && dy.sources[0] === 'ftc-faq' && dt.sources[0] === 'ftc-faq' && /out loud together/.test(nv.text) && !/instead of saying it/.test(nv.text),
        `R52: the Never rule cites the FTC's Endorsement Guides FAQ first, on both platforms (${dy.sources.join(', ')} | ${dt.sources.join(', ')})`); }
    ok(bioLinkOn(onDoc) && !bioLinkOn({ ...onDoc, shortsPlan: { start: '2026-10-27', ticks: {} } }) && !bioLinkOn({ ...onDoc, analytics: snap(286) }), 'bio link on: personal at 1,000 with the step ticked; never with the step open, or under 1,000');
    /* R52: choosing "business" only records the account type. TikTok gives a business account its bio link once it has verified the
     * business, and he still adds the link: on only with his "TikTok has verified my business" answer AND the bio step ticked */
    { const biz = (verified, ticks) => ({ ...demoTk, mode: 'demo', money: { link: { kind: 'own' }, tiktokAccount: 'business', tiktokVerified: verified }, shortsPlan: { start: '2026-10-27', ticks } });
      const pick = biz(false, { 'sp-tt-account': 'x' }), ver = biz(true, { 'sp-tt-account': 'x' }), both = biz(true, { 'sp-tt-account': 'x', 'sp-tt-1000': 'x' }), stepOnly = biz(false, { 'sp-tt-account': 'x', 'sp-tt-1000': 'x' });
      const bio = (d) => placesFor(d).find(p => p.id === 'tt-bio'), wNow = Date.parse('2026-12-11T12:00:00Z');
      ok(!bioLinkOn(pick) && !bioLinkOn(ver) && !bioLinkOn(stepOnly) && bioLinkOn(both) && !businessVerified({ money: { tiktokAccount: 'personal', tiktokVerified: true } }),
        'R52: business alone, verified without the bio step, or the step without verification: not on; both: on');
      ok(bio(pick).secondary === true && /^Not on yet: a business account gets the bio link only once TikTok verifies the business/.test(bio(pick).you.words) && /^No place on TikTok can be tapped for you yet/.test(placesSummary(pick, 'tiktok').line)
        && bio(ver).secondary === false && /^Not on yet: you said TikTok has verified your business/.test(bio(ver).you.words) && bio(both).you.state === 'on',
        `R52: the bio link stays under "Not now" until he says TikTok verified the business (${bio(pick).you.words})`);
      const stP = visibleSteps(pick, { now: wNow }).find(s => s.id === 'sp-tt-1000'), stV = visibleSteps(ver, { now: wNow }).find(s => s.id === 'sp-tt-1000');
      ok(/^Once TikTok verifies your business: add your link page to your bio/.test(stP.t) && stP.state.state === 'waiting' && /TikTok verifies the business/.test(stP.state.words) && stV.state.state !== 'waiting',
        `R52: with a business account the bio step waits for TikTok's verification, not 1,000 followers (${stP.t}: ${stP.state.words})`);
      ok(moneyLine(pick, { money: { kind: 'affiliate', product: 'Plasma ball (demo)' } }, 'tiktok') === '' && moneyLine(both, { money: { kind: 'affiliate', product: 'Plasma ball (demo)' } }, 'tiktok') !== '',
        'R52: no TikTok money line ("linked in my bio") until the bio link is on'); }
    const urls = ['shop.example/plasma-ball', 'https://amzn.to/3xYz', 'www.example.com/kit', 'Kit at bit.ly/abc', 'Plasma ball (demo)', 'pocketphysics.example/links (demo)', ''];
    const lines = [];
    for (const kind of ['', 'none', 'affiliate', 'own']) for (const product of urls) for (const p of ['youtube', 'tiktok']) for (const d of [demoTk, onDoc]) {
      const l = moneyLine(d, { money: { kind, product } }, p); lines.push([kind, product, p, l]);
    }
    ok(lines.every(([, , p, l]) => !linkWords(l, p, { bioOn: true }).length && !/https?:|www\.|\.(com|to|ly|example)\b/i.test(l)), 'moneyLine never returns a web address');
    ok(lines.filter(([k, pr]) => k === 'none' || k === '' || !pr).every(([, , , l]) => l === ''), 'no money line when the Short earns from nothing, is not answered or has no product name');
    ok(moneyLine(demoTk, { money: { kind: 'affiliate', product: 'Plasma ball (demo)' } }, 'youtube') === 'Plasma ball (demo) is linked on my channel page. Paid link: I earn if you buy.'
      && moneyLine(demoTk, { money: { kind: 'affiliate', product: 'Plasma ball' } }, 'tiktok') === '' && moneyLine(onDoc, { money: { kind: 'affiliate', product: 'plasma ball' } }, 'tiktok') === 'Plasma ball is linked in my bio. Paid link: I earn if you buy.'
      && moneyLine(demoTk, { money: { kind: 'own', product: 'experiment cards' } }, 'youtube') === 'My experiment cards is on my channel page.', 'the money line reads as the brief writes it, and TikTok\'s waits for the bio link');
    /* linkWords */
    const lw = (t, p = 'youtube', o) => linkWords(t, p, o).map(x => x.kind).join();
    ok(lw('Get it at https://shop.example/kit, link below!') === 'address,below' && lw('Visit www.example.com') === 'address' && lw('kit at amzn.to/abc') === 'address' && lw('See pocketphysics.example/links (demo)') === 'address',
      'linkWords finds web addresses (https, www., bare domains) and "link below"');
    ok(lw('Link in the description. Link in my description') === 'description,description' && lw('Check the link in the comments') === 'comments' && lw('See my pinned comment') === 'pinned', 'linkWords finds "link in (the) description", "in the comments", "pinned comment"');
    ok(lw('Link in my bio', 'tiktok') === 'bio' && lw('Link in my bio', 'tiktok', { bioOn: true }) === '' && lw('Link in my bio', 'youtube') === '', '"link in my bio" is a TikTok finding only while the bio link is not on');
    ok(lw('Sources:\n- NASA Science: Tides; Moonlight\n- NOAA National Ocean Service: Are tides higher?\n- Nature (Laskar, 1993): e.g. U.S. data, 3.5 km, Moon\'s tilt\n\n#moon #science') === '', 'a Sources list with publisher names and no addresses is fine');
    /* every description and caption template listed in section 3 passes linkWords */
    const tpl = [];
    try { const { SEED } = await import('./seed/moon.js'); for (const t of SEED.takes || []) tpl.push(['seed/moon.js ' + (t.label || t.id), t.description]); } catch (e) { fail.push('seed/moon.js did not load: ' + e); }
    try {
      const F = await import('./fixtures.js'); const w = F.demoWorkspace();
      for (const j of w.publishJobs || []) if (j.description) tpl.push([`demo record ${j.id}`, j.description, j.platform]);
      for (const [id, m] of Object.entries(F.DEMO_VIDEO_MONEY || {})) if (m.description) tpl.push([`demo money line ${id}`, m.description]);
      for (const v of w.videos || []) for (const t of v.variants || []) if (t.description) tpl.push([`demo take ${v.id} ${t.label}`, t.description]);
    } catch (e) { fail.push('fixtures.js did not load: ' + e); }
    try {
      const P = await import('./production-demo.js'); await P.ready;
      const S = (await import('./seed/moon.js')).SEED, built = typeof P.buildTakes === 'function' ? P.buildTakes({ id: 'vid_chk', seed: S.key, title: 'x', platforms: ['youtube', 'tiktok'] }, null) : [];
      for (const t of Array.isArray(built) ? built : []) if (t?.description) tpl.push(['production-demo metadata stage ' + (t.label || ''), t.description]);
    } catch (e) { pass.push('production-demo buildTakes not run here (' + String(e).slice(0, 60) + '); its takes are the seed\'s, checked above'); }
    for (const [, , p, l] of lines) if (l) tpl.push(['money line', l, p]);
    const tplBad = tpl.filter(([, text, p]) => linkWords(text, p || 'youtube', { bioOn: true }).length || (p !== 'tiktok' && linkWords(text, 'tiktok', { bioOn: true }).length));
    ok(tpl.length >= 5 && !tplBad.length, `every description and caption template passes linkWords (${tpl.length} checked)${tplBad.length ? ': ' + tplBad.map(([n, t, p]) => `${n}: ${linkWords(t, p || 'youtube', { bioOn: true }).map(x => x.words).join(' | ')}`).join('; ') : ''}`);
    /* disclosures said in the Short */
    const sc = (...texts) => ({ scenes: texts.map((text, i) => ({ id: 's' + i, text, dur: 5 })), thumbnail: { text: '' } });
    const aff = { money: { kind: 'affiliate', product: 'Plasma ball (demo)' } }, own = { money: { kind: 'own', product: 'experiment cards' } };
    const ks = (t, v) => disclosureFindings(t, v).map(f => `${f.check}:${f.severity}:${f.kind}`).join();
    ok(ks(sc('Lightning in a jar.', 'This plasma ball shows it.'), aff) === 'money-said:block:said-missing', 'no disclosure: blocked');
    ok(ks(sc('This plasma ball is great.', 'I earn a commission if you buy through my link.'), aff) === 'money-said:warn:said-late,money-said:info:captions-info', 'disclosure after the product: warn');
    ok(ks(sc('I earn a commission if you buy through my link.', 'This plasma ball is great.'), aff) === 'money-said:info:captions-info', 'disclosure first: clear (info only)');
    ok(ks(sc('Here is my affiliate link for the plasma ball.'), aff) === 'money-said:warn:affiliate-alone', '"affiliate link" alone: warn');
    ok(ks(sc('I made these cards.', 'Try them.'), own) === 'money-said:info:captions-info,money-product:warn:product-missing' && ks({ ...sc('I made these.'), thumbnail: { text: 'Experiment cards' } }, own) === 'money-said:info:captions-info', 'product named nowhere: warn; on the cover: fine');
    ok(!disclosureFindings(sc('Anything'), { money: { kind: 'none', product: '' } }).length && !disclosureFindings(sc('Anything'), { money: { kind: '', product: '' } }).length, 'a Short that earns from nothing, or not answered, has no disclosure findings');
    ok(disclosureFindings(sc('x'), { ...aff, platforms: ['youtube'] }).find(f => f.kind === 'said-missing').words === 'This Short earns from your affiliate link, but it never says so. Add a line like “I earn a commission if you buy it.”', 'the block says the brief\'s words (YouTube only)');
    /* R52: a Short that also goes to TikTok is told a disclosure with no link words, which itself passes the check */
    { const ttA = { ...aff, platforms: ['youtube', 'tiktok'] }, w = disclosureFindings(sc('x'), ttA).find(f => f.kind === 'said-missing')?.words || '';
      const said = linkFreeSay(ttA);
      ok(/Add a line like “I earn a commission if you buy the plasma ball\.”$/.test(w) && ks(sc(said, 'This plasma ball is great.'), ttA) === 'money-said:info:captions-info'
        && linkFreeSay({ money: { kind: 'affiliate', product: '' } }) === 'I earn a commission if you buy it.' && ks(sc('I earn from it if you buy.', 'This plasma ball is great.'), ttA) === 'money-said:info:captions-info'
        && disclosureWithoutLink('I earn a commission if you buy through my link to a plasma ball.', ttA) === said && disclosureWithoutLink('This is my affiliate link.', ttA) === said
        && disclosureWithoutLink('The link is on my channel page.', ttA) === '' && disclosureWithoutLink('My own cards are in my bio.', { money: { kind: 'own', product: 'Moon cards (demo)' } }) === 'I sell the moon cards myself.'
        && /“I earn a commission if you buy the moon lamp\.” No words about a link in it: the video plays on TikTok too\./.test(earnsHelp('affiliate', ['youtube', 'tiktok'], { money: { kind: 'affiliate', product: 'Moon lamp' } })),
        `R52: link-free disclosure for TikTok Shorts (${w})`); }
    /* plan week and hints */
    const zone = (tz, start, ticks = {}) => ({ profile: { platforms: ['youtube', 'tiktok'], timezone: tz, cadencePerWeek: 2, goal: 'First profitable month' }, shortsPlan: { start, ticks }, money: { link: {} } });
    const nyLate = Date.parse('2026-12-11T03:30:00Z');   // 10 Dec, 10:30 pm in New York; 11 Dec in UTC
    ok(planWeek(zone('America/New_York', '2026-12-04'), { now: nyLate }).n === 1 && planWeek(zone('UTC', '2026-12-04'), { now: nyLate }).n === 2, 'the current week follows his time zone near midnight');
    ok(planWeek(zone('UTC', '2026-10-01'), { now: Date.parse('2026-12-11T12:00:00Z') }).over && !planWeek(zone('UTC', ''), {}).started, 'after day 70 the weeks are over; no start, not started');
    const pd = zone('UTC', '2026-11-30', { 'sp-pick-link': 'x' }), nx = nextPlanStep(pd, { now: Date.parse('2026-12-08T12:00:00Z') });
    ok(nx && nx.week === 2 && !nx.catchUp, 'next step: the current week\'s first open step');
    const all2 = Object.fromEntries(visibleSteps(pd).filter(s => s.week === 2).map(s => [s.id, 'x'])), nx2 = nextPlanStep({ ...pd, shortsPlan: { start: '2026-11-30', ticks: all2 } }, { now: Date.parse('2026-12-08T12:00:00Z') });
    ok(nx2 && nx2.week === 1 && nx2.catchUp && weekState({ ...pd, shortsPlan: { start: '2026-11-30', ticks: all2 } }, 1, { now: Date.parse('2026-12-08T12:00:00Z') }).words === 'Catch up', 'else the earliest earlier open step, "Catch up"');
    const jobs = [{ platform: 'youtube', status: 'live', videoId: 'v1', doneAt: '2026-12-01T10:00:00Z', demo: true }, { platform: 'tiktok', status: 'live', videoId: 'v1', doneAt: '2026-12-02T10:00:00Z', demo: true },
      { platform: 'youtube', status: 'ready', videoId: 'v2', demo: true }, { platform: 'youtube', status: 'live', videoId: 'v3', doneAt: '2026-11-29T10:00:00Z', demo: true }];
    const hd = { ...pd, publishJobs: jobs, videos: [{ id: 'v1', demo: true }, { id: 'v2', demo: true }, { id: 'v3', demo: true }] };
    const h = seenHint(hd, { id: 'sp-post-w2', seen: 'uploads', week: 2 }, { now: Date.parse('2026-12-08T12:00:00Z') }), h1 = seenHint(hd, { id: 'x', seen: 'uploads', week: 1 }, { now: Date.parse('2026-12-08T12:00:00Z') });
    ok(h1 && h1.count === 1 && h1.words === 'Tubeline saw 1 of 2 out in week 1 (demo)' && h && h.count === 0 && h.words === 'Tubeline sees 0 of 2 out this week' && h.paceWords === 'Your pace: 2 a week (your setup answer)',
      `upload hint counts Shorts out in that plan week (${h1?.words}; ${h?.words})`);
    ok(seenHint(hd, { id: 'x', seen: 'uploads', week: 3 }, { now: Date.parse('2026-12-08T12:00:00Z') }) === null && hd.shortsPlan.ticks['sp-post-w2'] === undefined, 'hints never tick and say nothing about weeks to come');
    /* R51: a step that waits for a milestone (sp-tt-1000) is never "catch up" before he reaches it */
    const wNow = Date.parse('2026-12-11T12:00:00Z'), wd = (n, ticks = {}) => ({ ...docFor(['youtube', 'tiktok']), mode: 'demo', shortsPlan: { start: '2026-10-27', ticks }, money: { link: { kind: 'own' }, tiktokAccount: 'personal' }, analytics: n == null ? [] : snap(n) });
    const w6 = Object.fromEntries(visibleSteps(wd(286)).filter(s => s.week <= 6 && s.id !== 'sp-tt-1000').map(s => [s.id, 'x']));
    const s286 = stepState(wd(286, w6), { id: 'sp-tt-1000', waits: 'tt-1000' }, { now: wNow }), s1200 = stepState(wd(1200, w6), { id: 'sp-tt-1000', waits: 'tt-1000' }, { now: wNow }), sNone = stepState(wd(null, w6), { id: 'sp-tt-1000', waits: 'tt-1000' }, { now: wNow });
    ok(s286.state === 'waiting' && /^Not yet: 286 of 1,000 TikTok followers \(Demo numbers, made up for the sample channel; TikTok account totals, refreshed 9 Dec 2026\)/.test(s286.words) && s1200.state === 'catch-up' && sNone.state === 'waiting' && /no follower number/.test(sNone.words),
      `sp-tt-1000 waits at 286 followers (${s286.words}); at 1,200 it is due`);
    const ws286 = weekState(wd(286, w6), 6, { now: wNow });
    ok(ws286.state === 'waiting' && ws286.words === 'Waiting for a milestone' && ws286.waiting === 1 && weekState(wd(1200, w6), 6, { now: wNow }).state === 'catch-up',
      `a past week whose only open step waits is "${ws286.words}", not "Catch up"`);
    const nxW = nextPlanStep(wd(286, w6), { now: wNow });
    ok(!nxW || nxW.step.id !== 'sp-tt-1000', 'a waiting step is never the next step');
    ok(routeChecklist(wd(286, w6), { now: wNow }).find(s => s.id === 'sp-tt-1000')?.state.state === 'waiting', 'the Money route checklist carries the same state');
    /* R51: one platform answered: no other platform's words in the plan or in what to say */
    const textOf = (d) => [planWords(d).intro, planWords(d).sub, ...visibleSteps(d).flatMap(s => [s.t, s.why, ...s.how]),
      ...Object.values(discloseFor(d)).flatMap(b => [b.title, ...b.lines.flatMap(l => [l.head, l.text, l.say, l.label.words])]),
      ...hubRulesFor(d).flatMap(r => [r.text, r.label.words]), MONEY_WORDS.noRates].join('\n');
    const ytText = textOf(docFor(['youtube'])), ttText = textOf(docFor(['tiktok'])), both = textOf(docFor(['youtube', 'tiktok']));
    ok(!/TikTok/.test(ytText), `YouTube Shorts only: no TikTok words in the plan or the disclosures${/TikTok/.test(ytText) ? ': ' + ytText.split('\n').filter(x => /TikTok/.test(x)).slice(0, 3).join(' | ') : ''}`);
    ok(!/YouTube|channel page/.test(ttText), `TikTok only: no YouTube words in the plan or the disclosures${/YouTube|channel page/.test(ttText) ? ': ' + ttText.split('\n').filter(x => /YouTube|channel page/.test(x)).slice(0, 3).join(' | ') : ''}`);
    ok(/TikTok/.test(both) && /YouTube/.test(both) && planWords(docFor(['youtube', 'tiktok'])).intro === PLAN.intro, 'both platforms: the brief\'s words');
    ok([...Object.values(discloseFor(docFor(['youtube']))).flatMap(b => b.lines), ...hubRulesFor(docFor(['youtube']))].every(l => sourcesOf(l.sources).every(x => x.publisher !== 'TikTok')), 'YouTube Shorts only: no disclosure or link page rule rests on a TikTok page');
    ok(visibleSteps(docFor(['youtube'])).map(s => s.t).join() === visibleSteps(docFor(['youtube', 'tiktok'])).filter(s => !s.platforms || s.platforms.includes('youtube')).map(s => s.t).join(), 'a step\'s title is the same for one platform and both (only the how and why lines change)');
    const vY = { money: { kind: 'affiliate', product: 'Plasma ball (demo)' }, platforms: ['youtube'] }, vB = { ...vY, platforms: ['youtube', 'tiktok'] };
    ok(!/TikTok/.test(disclosureFindings(sc('I earn a commission if you buy through my link.'), vY).map(f => f.words).join(' ')) && /TikTok needs/.test(disclosureFindings(sc('I earn a commission if you buy through my link.'), vB).map(f => f.words).join(' ')),
      'Studio\'s product look cites TikTok only for a Short going to TikTok');
    /* money checks */
    const cs = checkSummary({ earned: 6.4, spent: 9, source: 'demo' });
    ok(cs.net === -2.6 && cs.profitable === false && cs.words === 'Profitable: not yet' && cs.netWords === 'Earned minus spent: −$2.60' && /made up/.test(cs.sourceWords), 'the demo money check: earned $6.40 minus spent $9.00 = −$2.60, not yet profitable');
    ok(checkSummary({ earned: 10, spent: null }).net === null && checkSummary({ earned: 12, spent: 9, source: 'owner' }).words === 'Profitable: yes' && checkSummary({ earned: 12, spent: 9, source: 'owner' }).sourceWords === 'Your numbers, typed by you', 'earned minus spent and Profitable, nothing else');
  } catch (e) { fail.push('selfCheck stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
