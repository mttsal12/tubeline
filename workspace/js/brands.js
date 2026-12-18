/* Tubeline workspace: brands and accounts (Wave 8). docs/WAVE8-BRIEF.md decides every word on screen.
 * The ONE place that decides each fact about brands, accounts, the never-use list, caps, ramps, slots, Needs you, growth order,
 * caption limits, the safety check and where an approved video goes. Every screen renders from these functions; none of them
 * writes data (changes go through store.ACTIONS, which ask these same functions). Pure: (doc, ..., now) in, plain values out.
 */
import { ACCOUNT_PLATFORMS, PLATFORM_NAMES, PLATFORM_SHORT, CAP_RANGE, QUIET, MIN_GAP_MIN, CONN, normHandle, hhmm, ymdIn, zonedIso, hmIn, GUARD_FOUND, andList, aAn } from './contracts.js';
/* Wave 9: where a post can go is decided in schedule.js (weekday pattern, ramp, his quiet hours, the gap). The cycle is safe: neither
 * file uses the other while it loads. */
import { freeSlot, slotsForDay, slotsQuietProblem, weekdayOf, WEEKDAYS, openTimes, nowClash, dayCount, overOf, rescueMoves, missedWords, inQuiet, quietFix, quietAdvice, dateTimeWords, dateTimeFlat, brandToday, noFreeWhy, timeWords } from './schedule.js';

const DAY = 864e5;
/** Fewer videos than this behind a "What works" line = a weak signal, shown with a warning (owner, 11 Dec 2026). */
export const WEAK_N = 10;
/** Tubeline plans posts 1 to 3 days ahead (owner, 11 Dec 2026). */
export const PLAN_DAYS = Object.freeze({ from: 1, to: 3 });
/** Caption limits (docs/MULTI-ACCOUNT-PLAN.md section 4): YouTube title 100 and description 5,000; TikTok and Instagram 2,200. */
export const CAPTION_LIMITS = Object.freeze({ youtube: { title: 100, description: 5000 }, tiktok: 2200, instagram: 2200 });
export const ACCOUNT_NAME = Object.freeze({ youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' });
/** Suggested post times per platform (brand time zone), all outside the quiet hours and at least 2 hours apart (our rule). */
export const SLOT_SUGGESTIONS = Object.freeze({ youtube: ['10:00', '14:30', '19:00'], tiktok: ['12:30', '17:00', '21:00'], instagram: ['11:00', '15:30', '20:00'] });
export const RULE_NAMES = Object.freeze({ 'fan-lore': 'Fan lore (fan-made, never canon)', health: 'Health (every claim needs a source)', general: 'General' });
/** Filters in the switcher. */
export const SWITCH_FILTERS = Object.freeze([['all', 'All'], ['youtube', 'YouTube'], ['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['needs', 'Needs you']]);

/* ---------- finding things ---------- */
export const brandById = (doc, id) => (doc?.brands || []).find(b => b.id === id) || null;
export const brandBySlug = (doc, slug) => (doc?.brands || []).find(b => b.slug === slug) || null;
export const accountById = (doc, id) => (doc?.accounts || []).find(a => a.id === id) || null;
/** The brand made from the Wave 1-7 connection (Pocket Physics in the demo), or null. */
export function homeBrand(doc) { const a = (doc?.accounts || []).find(x => x.fromConnection); return a ? brandById(doc, a.brandId) : null; }
/** The brand a thing belongs to: its brandId; a Studio video made with no stamp belongs to the brand made from the connection (the
 *  Wave 1-7 pipeline is that channel's). A finished video with no brand has none (Not assigned). */
export function brandOf(doc, thing) {
  if (!thing) return null;
  if (thing.brandId) return brandById(doc, thing.brandId);
  return Array.isArray(thing.variants) ? homeBrand(doc) : null;
}
/** A brand's accounts in platform order (YouTube, TikTok, Instagram). */
export const accountsOf = (doc, brandId) => (doc?.accounts || []).filter(a => a.brandId === brandId).sort((a, b) => ACCOUNT_PLATFORMS.indexOf(a.platform) - ACCOUNT_PLATFORMS.indexOf(b.platform));
export const accountOn = (doc, brandId, platform) => (doc?.accounts || []).find(a => a.brandId === brandId && a.platform === platform) || null;
/** Connection status of an account: one made from the Wave 1-7 connection reads it there; the others carry their own (demo). */
export function accountConnection(doc, a) { return a?.fromConnection ? (doc?.connections?.[a.fromConnection]?.status || CONN.NONE) : (a?.connection?.status || CONN.NONE); }

/* ---------- words ---------- */
/** "America/New_York" -> "New York time". */
export function tzWords(tz) { const t = String(tz || '').split('/').pop().replace(/_/g, ' '); return t ? `${t} time` : 'your time'; }
/** A brand's zone in a few letters, for the Calendar's small post blocks: the city, its initials when it has two or more words
 *  ("New York" -> "NY", "Los Angeles" -> "LA", "Chicago" -> "Chicago", "London" -> "London"). */
export function tzShort(tz) { const t = String(tz || '').split('/').pop().replace(/_/g, ' ').trim(), w = t.split(/\s+/).filter(Boolean); return w.length > 1 ? w.map(x => x[0].toUpperCase()).join('') : t; }
/* R71: every brand screen says a time the way Overview and Publishing do (ui.js when(): "Sun, Dec 13, 5:00 PM", 12-hour in an
 * English-US browser), but in the BRAND's time zone. These three decide it; no screen formats a brand time itself. */
const fmtIn = (iso, tz, o) => { try { return new Intl.DateTimeFormat(undefined, { timeZone: tz || undefined, ...o }).format(new Date(iso)); } catch { return String(iso).slice(0, 16).replace('T', ' '); } };
/** "Sun, Dec 13" for moment iso in time zone tz (the day part of ui.js when()). */
export function dayWords(iso, tz) { return fmtIn(iso, tz, { weekday: 'short', day: 'numeric', month: 'short' }); }
/** "5:00 PM" for moment iso in time zone tz (the time part of ui.js when()). */
export function clockWords(iso, tz) { return fmtIn(iso, tz, { hour: 'numeric', minute: '2-digit' }); }
/** "Sun, Dec 13, 5:00 PM" for moment iso in time zone tz: ui.js when() with the brand's zone. */
export function whenWords(iso, tz) { return fmtIn(iso, tz, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
/** "5:00 PM" for a post time 'HH:MM' (an account's slot, not a moment): the same clock words as clockWords. */
export function hmWords(hm) { const t = hhmm(hm); if (!t) return String(hm || ''); const [h, m] = t.split(':').map(Number); return clockWords(new Date(Date.UTC(2026, 0, 5, h, m)).toISOString(), 'UTC'); }
/** Removing a brand account (a typo, the wrong account): the dialog's words, the same on the Account page and in Settings (R72).
 *  Keep it comes first, so Escape changes nothing. */
export function removeWords(doc, a) {
  const b = brandById(doc, a?.brandId), bn = b?.name || 'the brand', label = accountLabel(doc, a), pf = ACCOUNT_NAME[a?.platform] || 'the platform', n = plannedPostsOf(doc, a).length;
  /* R73: planned posts are cancelled only in the same press that removes the account, and the dialog says so plainly first */
  const cancel = n ? ` Its ${n === 1 ? 'planned post is' : `${n} planned posts are`} cancelled with it.` : '';
  return { title: `Remove ${label} from ${bn}?`, body: `It comes off ${bn}, with its post times.${cancel} Nothing on ${pf} is touched. You can add the right account afterwards.`,
    keep: 'Keep it', ok: n ? `Remove it and cancel ${n === 1 ? 'its post' : `${n} posts`}` : 'Remove account', planned: n,
    done: `Removed ${label} from ${bn}${n ? ` and cancelled ${n === 1 ? 'its planned post' : `its ${n} planned posts`}` : ''}. Nothing on ${pf} was touched.`,
    refuse: a?.fromConnection ? `This account comes from your ${ACCOUNT_NAME[a.fromConnection] || pf} connection. Change it in Settings > Connections.` : '' };
}
/** A brand account's posts still planned (not posted): what removing it would cancel. */
export const plannedPostsOf = (doc, a) => (doc?.posts || []).filter(p => p.accountId === a?.id && p.state === 'planned');
export const handleWords = (a) => a ? `${ACCOUNT_NAME[a.platform]} ${a.handle}` : '';
export function fmtCount(n) { if (n == null) return '–'; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : String(n); }
/** The label every made-up number carries. */
export function numbersSource(a) { const s = a?.numbers?.source; return s === 'example' ? 'Example numbers (made up)' : s === 'demo' ? 'Demo numbers, made up for the sample channel' : s === 'live' ? 'From the platform' : 'No numbers yet'; }
/** The whole line under an account's numbers (account page): where they come from, never contradicting what is shown. An account
 *  with no numbers says so, and never calls its dashes "examples" (R71). */
export function numbersNote(a) {
  const s = a?.numbers?.source, has = !!a?.numbers && ['followers', 'viewsToday', 'views7', 'views28', 'viewsStart'].some(k => a.numbers[k] != null);
  if (!has) return 'No numbers yet. They come from the platform later, once this account is connected and has posted.';
  if (s === 'live') return 'From the platform.';
  if (s === 'demo' || a?.fromConnection) return `${numbersSource(a)}. These are the demo channel’s numbers, as on Live.`;
  return `${numbersSource(a)}. Real numbers come later from the platform.`;
}

/* ---------- ramp, cap, slots ---------- */
/** Ramp of a new account on day `now`: {week (1, 2, or null when done), limit (posts a day the ramp allows, or null), words}. */
export function rampToday(a, now = Date.now()) {
  if (!a?.ramp?.startedAt) return { week: null, limit: null, words: 'Ramp done: your number' };
  const st = /^\d{4}-\d\d-\d\d$/.test(a.ramp.startedAt) ? a.ramp.startedAt + 'T00:00:00' : a.ramp.startedAt, days = Math.floor((now - Date.parse(st)) / DAY);
  if (days < 0) return { week: 1, limit: a.ramp.week1, words: `New account, week 1: ${a.ramp.week1} a day` };
  const week = Math.floor(days / 7) + 1;
  if (week === 1) return { week, limit: a.ramp.week1, words: `New account, week 1: ${a.ramp.week1} a day` };
  if (week === 2) return { week, limit: a.ramp.week2, words: `New account, week 2: ${a.ramp.week2} a day` };
  return { week: null, limit: null, words: 'Ramp done: your number' };
}
/** Posts this account may make on day `now`: 0 when paused, else the ramp's limit or his number for that weekday (his weekday
 *  pattern, Wave 9; else his number), whichever is lower. tz: the brand's time zone, which decides the weekday (give it; without it
 *  this browser's day is used). */
export function capToday(a, now = Date.now(), tz = undefined) {
  if (!a) return { cap: 0, why: 'No account' };
  if (a.paused) return { cap: 0, why: `Paused: ${a.paused.why}` };
  const wd = weekdayOf(ymdIn(tz, now)), pat = Array.isArray(a.pattern) ? Math.min(a.pattern[wd], a.capPerDay) : a.capPerDay;
  const r = rampToday(a, now), cap = r.limit == null ? pat : Math.min(r.limit, pat);
  const mine = Array.isArray(a.pattern) ? `${WEEKDAYS[wd]}: ${pat} (your pattern)` : `Your number: ${a.capPerDay} a day`;
  return { cap, why: r.limit == null || r.limit >= pat ? mine : r.words };
}
/** A cap above CAP_RANGE.warnAbove gets the spam-rule warning (docs/MULTI-ACCOUNT-PLAN.md section 6). */
export const capWarning = (n) => n > CAP_RANGE.warnAbove ? 'More than 3 a day on one account raises the risk under the platforms’ spam rules.' : '';
/** Tubeline's suggested times for an account (its number of them), or the locked ones. {times, locked, words, rampNote}.
 *  The times are fixed for good, so there is one for each post of his number a day; while a new account ramps up, fewer are used
 *  each day (nextSlot takes the first free ones), and rampNote says so (R71: a week-1 account offered 2 times). */
export function slotsOf(a, now = Date.now()) {
  const r = rampToday(a, now), note = (n) => r.limit != null && r.limit < n ? `${r.words}, so only ${r.limit === 1 ? 'one of these times is' : `${r.limit} of these times are`} used each day until the ramp ends.` : '';
  if (a?.slots?.lockedAt && a.slots.times.length) return { times: [...a.slots.times], locked: true, words: 'Your times (fixed)', rampNote: note(a.slots.times.length) };
  const base = a?.slots?.times?.length ? a.slots.times : SLOT_SUGGESTIONS[a?.platform] || SLOT_SUGGESTIONS.youtube, times = [...base].slice(0, Math.min(base.length, a?.capPerDay || 1));
  return { times, locked: false, words: 'Suggested times: accept them to fix them', rampNote: note(times.length) };
}
/** The time to offer when he adds one to his list before accepting: the platform's next suggestion (else the next hour or half
 *  hour) that is not in the quiet hours and keeps 2 hours from every valid time already on it; '' when none fits (NO_FREE_TIME). */
export function nextFreeTime(a, times, doc = null) {
  const min = (x) => +x.slice(0, 2) * 60 + +x.slice(3), have = (times || []).map(hhmm).filter(Boolean);
  const all = [...(SLOT_SUGGESTIONS[a?.platform] || []), ...Array.from({ length: 30 }, (_, i) => `${String(9 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)];
  /* R76: with the workspace, never a time inside his quiet hours on his phone's clock */
  return all.find(t => t >= QUIET.to && !(doc && a && slotsQuietProblem(doc, a, [t])) && !have.some(x => Math.abs(min(x) - min(t)) < MIN_GAP_MIN)) || '';
}
/** R73: Tubeline's planning rule for post times (brand time; slotsProblem), said apart from his quiet hours, which follow HIS phone's
 *  clock (docs/MULTI-ACCOUNT-PLAN.md section 5). */
export const SLOTS_EARLY = 'Post times start at 9:00 or later in the brand’s time zone.';
/** The account page's line on quiet hours and post times. Reminders (Wave 10) follow his phone's clock; post times are the brand's. */
export function quietWords(brand) {
  return `Quiet hours: no reminders between midnight and 9:00 your time (your phone’s clock). Post times here are ${tzWords(brand?.timeZone)}; a time inside your quiet hours is refused.`;
}
export const NO_FREE_TIME = 'No time is left that keeps 2 hours from the others. Change a time first.';
/** Why a set of times can't be fixed ('' = fine): HH:MM only, none in the quiet hours (00:00 to 09:00), at least 2 hours apart,
 *  at most his number for the account. */
export function slotsProblem(a, times, doc = null) {
  const t = (Array.isArray(times) ? times : []).map(hhmm);
  if (!t.length || t.some(x => !x)) return 'Give each time as hours and minutes, for example 09:30.';
  const s = [...new Set(t)].sort(), min = (x) => +x.slice(0, 2) * 60 + +x.slice(3);
  if (s.length !== t.length) return 'Two of the times are the same.';
  /* R76: with the workspace (every screen and action passes it), the limit is his quiet hours on HIS phone's clock (schedule.slotQuiet,
   * the same sentence the account page and the Calendar show); without it, the brand-time rule */
  if (doc && a) { const q = slotsQuietProblem(doc, a, s); if (q) return q; } else if (s.some(x => x < QUIET.to)) return SLOTS_EARLY;
  if (s.some((x, i) => i && min(x) - min(s[i - 1]) < MIN_GAP_MIN)) return 'Keep at least 2 hours between two posts on one account.';
  if (a && s.length > a.capPerDay) return `This account posts at most ${a.capPerDay} a day, so it needs at most ${a.capPerDay} ${a.capPerDay === 1 ? 'time' : 'times'}.`;
  return '';
}

/* ---------- posts ---------- */
/** A post's state at `now`: a planned post whose time has come is 'due' (he posts it by hand). Given the post's account `a`, a
 *  planned or due post of a paused account (or one on his personal list) is 'held': it is not posted, and no screen tells him to. */
/* Wave 9: a planned post is 'due' for DUE_FOR_MIN minutes from its time, then 'missed' (still his to post or skip; Tubeline never moves
 * it to another account). A 'pencil' (a suggested time for a video still waiting for approval) whose time passed is 'lapsed'. */
export function postState(p, now = Date.now(), a = undefined) {
  let s = p.state;
  /* R82 (reviewers R81): a post whose time fell inside his quiet hours (a.quiet, his phone's clock) is never "due now": nothing may be
   * posted then, so once its time has passed it is missed (and offered the next free time) */
  if (s === 'planned') { const t = Date.parse(p.at); s = t > now ? 'planned' : a?.quiet ? 'missed' : now - t <= DUE_FOR_MIN * 60e3 ? 'due' : 'missed'; }
  else if (s === 'pencil' && Date.parse(p.at) <= now) s = 'lapsed';
  return (s === 'planned' || s === 'due' || s === 'missed' || s === 'pencil') && a && (a.paused || a.personalClash) ? 'held' : s;
}
/** Wave 9: minutes a planned post stays "due now" after its time; after that it is "missed" (docs/WAVE9-BRIEF.md A4). */
export const DUE_FOR_MIN = 60;
/** postState with the post's own account looked up in doc (every screen that lists brand posts uses this). */
export const postStateIn = (doc, p, now = Date.now()) => { const a = accountById(doc, p?.accountId); return postState(p, now, a && { paused: a.paused, personalClash: isPersonalClash(doc, a), quiet: p?.state === 'planned' && !!p.at && inQuiet(doc, p.at) }); };
/** Posts of an account on the brand's calendar day of `now`, by time. */
export function postsOn(doc, a, now = Date.now()) {
  const b = brandById(doc, a?.brandId), tz = b?.timeZone, day = ymdIn(tz, now);
  return (doc?.posts || []).filter(p => p.accountId === a?.id && ymdIn(tz, Date.parse(p.at)) === day).sort((x, y) => x.at.localeCompare(y.at));
}
/** Today on one account: {posted, due, planned, cap, words} ("1 of 2 today"). */
export function todayOf(doc, a, now = Date.now()) {
  /* R78: today's number and today's count are schedule.dayCount's (the brand's day; pattern and ramp; his quiet hours never lower
   * it), the same answer Today, the hand-off card, the Calendar and RICHARD give */
  const tz = brandById(doc, a?.brandId)?.timeZone, list = postsOn(doc, a, now), st = list.map(p => postStateIn(doc, p, now)), dc = a && tz ? dayCount(doc, a, ymdIn(tz, now), now) : null, c = dc ? { cap: dc.cap } : capToday(a, now, tz);
  /* Wave 9: a missed post is still to post now (due counts it too); a pencil (suggested, not approved) and a skipped post are neither */
  const posted = st.filter(s => s === 'posted' || s === 'by-hand').length, missed = st.filter(s => s === 'missed').length, due = st.filter(s => s === 'due').length + missed, planned = st.filter(s => s === 'planned').length, held = st.filter(s => s === 'held').length;
  /* R77: what can still happen today: its posts that went up or are still to post, plus its free times still to come (a free time
   * that passed is not counted: schedule.openTimes). R78: a post over today's number is not one that can still happen. */
  const open = a && tz && !a.paused ? openTimes(doc, a, ymdIn(tz, now), now).length : 0, over = dc ? dc.over.length : 0;
  /* R78: posts that went up are never called over the number: more posted than today's number is simply "N posted today" */
  /* R79: `of` is the number after "of" on the account's card ("1 of 2 today": today's number; more posted than it: "3 posted today",
   * i.e. 3 of 3; paused: what went up before the pause). Brands home's "Today, all brands" adds these up, so its total always equals
   * the cards' */
  const of = a?.paused ? posted : Math.max(c.cap, posted);
  return { posted, due, missed, planned, held, open, over, overWords: dc?.overWords || '', overShort: dc?.overShort || '', canUse: a?.paused ? 0 : posted + due + planned - over + open, cap: c.cap, of,
    /* R83 (reviewers R82): "today" is the brand's day; when that is not his phone's day, its weekday and clock are said instead */
    words: (() => { const td = tz ? brandToday(doc, brandById(doc, a?.brandId), now, true) : 'today';
      return a?.paused ? (posted ? `${posted} posted ${td}, then paused` : 'Paused') : posted > c.cap ? `${posted} posted ${td}` : `${posted} of ${c.cap} ${td}`; })(), list: list.map((p, i) => ({ ...p, now: st[i] })) };
}

/** The words for a post's state at `now` (every screen that lists posts uses these). */
export const POST_WORDS = Object.freeze({ posted: 'Posted', 'by-hand': 'Posted', due: 'Due now: post it by hand', planned: 'Planned', failed: 'Failed: post it by hand', held: 'Held: account paused, not posted',
  /* Wave 9 */ missed: 'Missed: move it to the next free time, or skip it', skipped: 'Skipped', pencil: 'Suggested: approve the video first', lapsed: 'Suggested time passed' });
/** The sentence under a list of planned posts: held posts are named, so he is never told to post to a paused or personal account. */
export function heldWords(list, doc = null) {
  /* R72: a post held because its account's handle is on his personal list is never told "start the account again" (that is refused):
   * it says to take the handle off the list first. Given doc, each held post's account is looked up. */
  /* R87 (reviewers R87: a paused account's suggested time, a video not yet approved, was counted as a held post that starting the
   * account would post): suggested times are counted and worded apart from posts; "its account" when the held ones share one account */
  const all = (list || []).filter(p => p.now === 'held'), held = all.filter(p => p.state !== 'pencil'), pens = all.filter(p => p.state === 'pencil');
  const isPers = (p) => !!doc && isPersonalClash(doc, p.account || accountById(doc, p.accountId)), oneAcct = (xs) => new Set(xs.map(p => p.accountId || p.account?.id)).size <= 1;
  const pers = held.filter(isPers), paused = held.filter(p => !isPers(p)), n = paused.length, out = [];
  const acc = (xs, one) => xs.length === 1 || oneAcct(xs) ? one : null;
  if (n) out.push(`${n === 1 ? 'One post is' : `${n} posts are`} held because ${acc(paused, 'its account is') || 'their accounts are'} paused: ${n === 1 ? 'it is' : 'they are'} not posted. Start the account again to post ${n === 1 ? 'it' : 'them'}.`);
  if (pers.length) out.push(`${pers.length === 1 ? 'One post is' : `${pers.length} posts are`} held because ${acc(pers, 'its account’s handle is') || 'their accounts’ handles are'} on your personal list: never posted. ${PERSONAL_RESUME}`);
  const pp = pens.filter(p => !isPers(p)), pq = pens.filter(isPers);
  if (pp.length) out.push(`${pp.length === 1 ? 'One suggested time is' : `${pp.length} suggested times are`} not used because ${acc(pp, 'its account is') || 'their accounts are'} paused: ${pp.length === 1 ? 'it is' : 'they are'} only suggested (the video still waits for your approval), and approving the video plans no post there while the account is paused.`);
  if (pq.length) out.push(`${pq.length === 1 ? 'One suggested time is' : `${pq.length} suggested times are`} not used because ${acc(pq, 'its account’s handle is') || 'their accounts’ handles are'} on your personal list: approving the video never plans a post there.`);
  return out.join(' ');
}
/** Health of an account for a dot and its word: {state, word, kind}. kind is a chip kind (ok | warn | bad). Paused wins. */
export function healthOf(a) {
  if (!a) return { state: 'none', word: 'Not added', kind: 'idle' };
  if (a.paused) return { state: 'paused', word: 'Paused', kind: 'bad' };
  const s = a.health?.state || 'ok';
  return { state: s, word: { ok: 'OK', check: 'Check', warn: 'Warning', strike: 'Strike' }[s] || 'OK', kind: s === 'ok' ? 'ok' : s === 'strike' ? 'bad' : 'warn' };
}
/** Today across every brand account (Brands home, Overview): {posted, due, planned, cap}. Each account's day is its brand's calendar
 *  day. Accounts on his personal list are left out of every part (R73). */
export function todayAll(doc, now = Date.now()) {
  const t = { posted: 0, due: 0, planned: 0, cap: 0, canUse: 0, of: 0 };
  /* R73: an account on his personal list is not counted at all (neither its posts nor its number a day): it is never posted to */
  for (const a of doc?.accounts || []) { if (isPersonalClash(doc, a)) continue; const x = todayOf(doc, a, now); t.posted += x.posted; t.planned += x.planned; t.cap += x.cap; t.canUse += x.canUse;
    /* Wave 9: "due now" is every post to post now, a missed one from an earlier day too (the same posts as Needs you's Post now) */
    /* R79: only posts he may post now (nowClash: none over the number, none on a full day, none too close): Needs you's Post now */
    /* R80: a missed post is not posted late (it moves to the next free time), so only posts due now count */
    if (!a.paused) t.due += (doc.posts || []).filter(p => p.accountId === a.id && p.state === 'planned' && postStateIn(doc, p, now) === 'due' && !nowClash(doc, p, now)).length;
    t.of += x.of; }
  return t;
}
/** A brand's posts still to come (time not reached), soonest first, each with its account and its state `now` ('planned', or
 *  'held' while its account is paused or on his personal list). */
export function upcomingOf(doc, brandId, now = Date.now()) {
  return (doc?.posts || []).filter(p => p.brandId === brandId && p.state === 'planned' && Date.parse(p.at) > now).sort((x, y) => x.at.localeCompare(y.at)).map(p => ({ ...p, account: accountById(doc, p.accountId), now: postStateIn(doc, p, now) })).filter(p => p.account);
}
/** Finished videos of a brand still waiting for his approval, newest first. */
export const waitingOf = (doc, brandId) => (doc?.finished || []).filter(f => f.state === 'waiting' && f.brandId === brandId).sort((a, b) => String(b.madeAt).localeCompare(String(a.madeAt)));

/* ---------- the never-use list ---------- */
/** Why a handle may not be used for a brand account ('' = it may). His personal accounts are blocked on every platform: the same
 *  handle elsewhere is almost always the same person. R79: the sentence never repeats the handle (a personal handle is shown only
 *  in Settings > Your personal accounts), so every screen that shows this refusal (Brands > Add an account, Publishing) is safe. */
export function personalBlocked(doc, platform, handle) {
  const h = normHandle(handle); if (!h) return '';
  const p = (doc?.personalAccounts || []).find(x => normHandle(x.handle) === h);
  if (!p) return '';
  return p.platform === platform ? `That handle is your personal ${ACCOUNT_NAME[platform]} account. Tubeline never uses it.` : `That handle is your personal ${ACCOUNT_NAME[p.platform]} account. Tubeline never uses it for a brand.`;
}
/** Brand accounts whose handle is on the never-use list (should never happen; Health shows it, and they are paused). */
export const personalClashes = (doc) => (doc?.accounts || []).filter(a => isPersonalClash(doc, a));
/** This brand account's handle is on his personal list (it is paused then, and shown without its handle in lists of brand accounts). */
export function isPersonalClash(doc, a) { const h = normHandle(a?.handle); return !!h && (doc?.personalAccounts || []).some(p => normHandle(p.handle) === h); }
/** How an account is named in lists of brand accounts (switcher, Overview): "TikTok @name", or, for one on his personal list,
 *  "TikTok: on your personal list" (its handle is never listed as a brand account). */
export const accountLabel = (doc, a) => !a ? '' : isPersonalClash(doc, a) ? `${ACCOUNT_NAME[a.platform]}: on your personal list` : `${ACCOUNT_NAME[a.platform]} ${a.handle}`;
/** R72: a brand account's handle as EVERY screen shows it (the chip, Recent, the account page, Approve, the activity): its handle,
 *  or "on your personal list" once that handle is on his personal list (never the handle). */
export const shownHandle = (doc, a) => !a ? '' : isPersonalClash(doc, a) ? 'on your personal list' : a.handle;
/** What to do about a brand account whose handle is on his personal list: starting it again is refused until the handle is off it. */
export const PERSONAL_RESUME = 'To use it as a brand account, take the handle off your personal list first, in Settings > Brands and accounts.';
/** Why an account is paused, as every screen says it. For one on his personal list: who put it there (he marked it, or Tubeline
 *  found it when the workspace opened, contracts.guardAtLoad), never the handle; saved reasons that name a handle are not shown. */
export function pausedWhy(doc, a) {
  if (!a?.paused) return '';
  if (isPersonalClash(doc, a)) return String(a.paused.why || '').startsWith(GUARD_FOUND) ? GUARD_FOUND : 'You put this handle on your personal list';
  /* off his list again: the saved reason is no longer true, so it says what is */
  if (/^(Tubeline found this handle|You put this handle|You marked @)/.test(String(a.paused.why || ''))) return 'its handle was on your personal list and is off it now, so you can start it again';   /* R86: read after a colon */
  return a.paused.why || 'Paused by you';
}
/** The account page of a brand account on his personal list (R72): what it says instead of a handle, a connection, posts or
 *  a Start again button. {title, why, todo}. */
export function personalAccountWords(doc, a) {
  const b = brandById(doc, a?.brandId);
  return { title: accountLabel(doc, a), why: `${pausedWhy(doc, a)}, so ${b ? `${b.name}’s ${ACCOUNT_NAME[a.platform]} account` : 'this account'} is paused: Tubeline plans and posts nothing for it now, and shows no handle, connection, posts or numbers for it.`, todo: PERSONAL_RESUME };
}
/** An activity line about a brand account (audit events whose target is an account id) with any handle on his personal list taken
 *  out (R72: the line was written before he marked it, or by an older version). Other lines are returned as they are. */
export function auditDetail(doc, e) {
  let d = String(e?.detail || '');
  /* R73: a personal handle is shown ONLY in Settings > Your personal accounts. Lines saved before R73 named it ("Marked @x
   * (Instagram) as personal: never used"); they read as the store writes them now (personalAuditWords), whatever the handle. */
  if (e?.action === 'personal.add' || e?.action === 'personal.remove') {
    const demo = / \(demo\)$/.test(d) ? ' (demo)' : '', m = /^Marked @\S* \((YouTube|TikTok|Instagram)\) as personal: never used/.exec(d);
    if (m) return personalAuditWords('add', Object.keys(ACCOUNT_NAME).find(k => ACCOUNT_NAME[k] === m[1])) + demo;
    if (/^Took @\S* off your personal list/.test(d)) return personalAuditWords('remove', '') + demo;
    return d;
  }
  const clash = personalClashes(doc), mine = new Set((doc?.personalAccounts || []).map(p => normHandle(p.handle)));
  if (!mine.size) return d;
  for (const a of clash) { d = d.split(`${ACCOUNT_NAME[a.platform]} ${a.handle}`).join(`${aAn(ACCOUNT_NAME[a.platform])} account now on your personal list`); }
  /* any other form of a handle on his list goes too (a link, capitals, an older saved form, an account removed since: R73) */
  return d.split(/(\s+)/).map(w => { const core = w.replace(/^[(“"']+|[)”"',:;!?]+$/g, '').replace(/\.$/, ''); return core && /[@./]/.test(core) && mine.has(normHandle(core)) ? w.replace(core, 'a handle on your personal list') : w; }).join('');
}
/** R73: the activity line for his personal list, never naming the handle: "Marked an Instagram handle as personal: never used",
 *  "Took a TikTok handle off your personal list". kind 'add' | 'remove'; platform may be '' (then "a handle"). The store writes these. */
export function personalAuditWords(kind, platform) {
  const what = ACCOUNT_NAME[platform] ? `${aAn(ACCOUNT_NAME[platform])} handle` : 'a handle';
  return kind === 'remove' ? `Took ${what} off your personal list` : `Marked ${what} as personal: never used`;
}
/** R73: can this brand account post? Not while it is paused, and never while its handle is on his personal list. */
export const canPost = (doc, a) => !!a && !a.paused && !isPersonalClash(doc, a);
/** R73: the ONE count of accounts that can post (RICHARD, Overview, a brand's place): of one brand (brandId) or of all brands.
 *  {total, can, personal, paused, words}: "2 of 3 accounts can post; YouTube is on your personal list". For one brand the
 *  accounts that can't post are named by platform (never by handle); for all brands they are counted. */
export function accountCounts(doc, brandId = null) {
  const list = brandId ? accountsOf(doc, brandId) : [...(doc?.accounts || [])];
  const personal = list.filter(a => isPersonalClash(doc, a)), paused = list.filter(a => a.paused && !isPersonalClash(doc, a)), can = list.length - personal.length - paused.length;
  const be = (n) => n === 1 ? 'is' : 'are', names = (l) => andList(l.map(a => ACCOUNT_NAME[a.platform]));
  const why = [personal.length ? (brandId ? `${names(personal)} ${be(personal.length)} on your personal list` : `${personal.length} ${be(personal.length)} on your personal list`) : '',
    paused.length ? (brandId ? `${names(paused)} ${be(paused.length)} paused` : `${paused.length} ${be(paused.length)} paused`) : ''].filter(Boolean);
  const head = !list.length ? 'No accounts yet' : `${can} of ${list.length} ${list.length === 1 ? 'account' : 'accounts'} can post`;
  return { total: list.length, can, personal: personal.length, paused: paused.length, words: why.length ? `${head}; ${andList(why)}` : head };
}
/** The promise under a list of brand accounts, true of what that list shows. place: 'switcher' | 'publishing'. */
export function personalPromise(doc, place) {
  const c = personalClashes(doc), base = place === 'switcher' ? 'Your personal accounts are never in this list.' : 'Your personal accounts are never listed here.';
  return c.length ? `${base} ${c.length === 1 ? 'One brand account is' : `${c.length} brand accounts are`} on your personal list: paused, and Tubeline plans and posts nothing for it now.` : base;
}
/** The guard's state for Health and Settings. */
export function guardState(doc) {
  const n = (doc?.personalAccounts || []).length, clash = personalClashes(doc);
  return { on: n > 0, count: n, clash, chip: clash.length ? 'Needs you' : n ? 'Guard on' : 'Guard off', words: clash.length ? `Needs you: ${andList(clash.map(a => `the ${ACCOUNT_NAME[a.platform]} account of ${brandById(doc, a.brandId)?.name || 'a brand'}`))} ${clash.length === 1 ? 'is' : 'are'} on your personal list, so ${clash.length === 1 ? 'it is' : 'they are'} paused: Tubeline plans and posts nothing for ${clash.length === 1 ? 'it' : 'them'} now.`
    : n ? `On: ${n} personal ${n === 1 ? 'account is' : 'accounts are'} never used. Adding ${n === 1 ? 'it' : 'one'} as a brand account is refused.` : 'Off: add your personal TikTok and Instagram handles so Tubeline can refuse them.' };
}

/* ---------- needs you ---------- */
/** Everything waiting on him, by brand: {byBrand: Map(brandId -> items), unassigned: items, count}. Item: {kind, text, link, id}.
 *  kinds: approve (a finished video), post (a post due now), paused, health, personal (a clash), slots (times to accept). */
export function needsYou(doc, now = Date.now()) {
  const byBrand = new Map((doc?.brands || []).map(b => [b.id, []])), unassigned = [];
  for (const f of doc?.finished || []) {
    if (f.state !== 'waiting') continue;
    const b = brandById(doc, f.brandId);
    if (!b) { unassigned.push({ kind: 'assign', id: f.id, text: `${f.fileName || f.title}: pick its brand`, link: `#/approve/${f.id}` }); continue; }
    byBrand.get(b.id).push({ kind: 'approve', id: f.id, text: `Approve “${f.title}”`, link: `#/approve/${f.id}` });
  }
  const clash = new Set(personalClashes(doc).map(a => a.id));
  for (const a of doc?.accounts || []) {
    const list = byBrand.get(a.brandId); if (!list) continue;
    const b = brandById(doc, a.brandId), link = `#/b/${b.slug}/${a.platform}`;
    if (clash.has(a.id)) list.push({ kind: 'personal', id: a.id, text: `The ${ACCOUNT_NAME[a.platform]} account is on your personal list: paused, and Tubeline plans and posts nothing for it now`, link: '#/settings/accounts' });
    if (clash.has(a.id)) continue;   /* a personal handle is never named as a brand account: the one item above says it all */
    if (a.paused) list.push({ kind: 'paused', id: a.id, text: `${handleWords(a)} is paused`, link });
    else if (a.health.state !== 'ok') list.push({ kind: 'health', id: a.id, text: `${handleWords(a)}: ${a.health.why || 'needs a look'}`, link });
    /* Wave 9: every post due now or missed (any day: a missed post stays here until he posts or skips it), opening its hand-off card */
    if (!a.paused) for (const p of (doc.posts || []).filter(x => x.accountId === a.id && x.state === 'planned').sort((x, y) => x.at.localeCompare(y.at))) {
      /* R78: a post over its day's number (schedule.dayCount, e.g. after he lowers a weekday in his pattern) needs him too: Skip */
      /* R80: so does a planned post in his quiet hours (Move it to the allowed time, or Skip: reviewers R79 found them missing here) */
      const st = postStateIn(doc, p, now), ov = overOf(doc, p, now), quiet = st === 'planned' && !ov && Date.parse(p.at) > now && inQuiet(doc, p.at);
      if (st !== 'due' && st !== 'missed' && !ov && !quiet) continue;
      /* R80: the one time Tubeline offers it (schedule.rescueMoves: no two posts are offered the same free time) */
      const o = rescueMoves(doc, now).get(p.id), move = o ? { at: o.at, words: o.words, kind: o.kind, next: o.kind === 'quiet-next' } : null;
      if (quiet) {
        /* R82: the advice names the time Tubeline offers (quietAdvice: the allowed time on its day, else the next free time) */
        /* the advice names the day of the time it offers when that is not today (schedule.dayAt), so no "On that day" is needed */
        const adv = quietAdvice(doc, p, now);
        list.push({ kind: 'post', id: p.id, state: st, blocked: 'quiet', move, text: `In your quiet hours on ${handleWords(a)}: ${p.title}, planned for ${dateTimeFlat(doc, b, p.at)}. ${adv[0].toUpperCase()}${adv.slice(1)}.`, short: `${handleWords(a)}: ${p.title}. In your quiet hours: ${move ? 'move it or skip it' : 'skip it'}`, link: `#/handoff/${p.id}` });
        continue;
      }
      /* R80 (owner, 13 Dec 2026): a missed post moves to the next free time (Move, the main action) or is skipped; never posted late */
      if (st === 'missed' && !ov) { list.push({ kind: 'post', id: p.id, state: st, blocked: 'missed', move, text: `${handleWords(a)}: ${p.title}. ${missedWords(doc, p, now)}`, short: `${handleWords(a)}: ${p.title}. ${move ? 'Missed: move it or skip it' : 'Missed: skip it'}`, link: `#/handoff/${p.id}` }); continue; }
      /* R77: posting it now is checked against now (schedule.nowClash, the same check as its hand-off card): when today is full or it is
       * too close to another post, the item says so instead of "Post now" */
      const c = nowClash(doc, p, now), was = st === 'missed' ? ` (missed: it was due ${whenWords(p.at, b.timeZone)})` : '';
      const text = !c ? `Post now on ${handleWords(a)}: ${p.title}${was}` : c.kind === 'over' ? `Not ${ov.isToday ? brandToday(doc, b, now) : `on ${dayWords(p.at, b.timeZone)}`} on ${handleWords(a)}: ${p.title}, at ${timeWords(doc, b, p.at)}. ${ov.itemWords}${move ? ` Or move it to ${move.words}.` : ''}` : c.kind === 'cap' ? `Not ${brandToday(doc, b, now)} on ${handleWords(a)}: ${p.title}${was}. ${brandToday(doc, b, now) === 'today' ? 'Today' : 'That day'} already has its ${c.cap} ${c.cap === 1 ? 'post' : 'posts'}: skip it` : `Not yet on ${handleWords(a)}: ${p.title}${was}. Too close to another post: open it to see when`;
      /* R85 (reviewers R84): a short form for the summaries (Overview, Brands home); Today and the post keep the full text */
      const short = !c ? text : `${handleWords(a)}: ${p.title}. ${c.kind === 'over' ? (move ? 'Over its day’s number: move it or skip it' : 'Over its day’s number: skip it') : c.kind === 'cap' ? 'Not today: skip it' : 'Not yet: too close to another post'}`;
      list.push({ kind: 'post', id: p.id, state: st, blocked: c ? c.kind : '', move: c?.kind === 'over' ? move : null, text, short, ...(c ? { button: 'See why' } : {}), link: `#/handoff/${p.id}` });
    }
    if (!a.slots.lockedAt) list.push({ kind: 'slots', id: a.id, text: `${handleWords(a)}: accept its post times`, link });
  }
  /* Wave 9 join: each item's group (Today's headings and the Brands home's tags read it, so both screens say one thing) */
  for (const i of unassigned) i.group = 'assign';
  const gi = Object.fromEntries(NEED_GROUPS.map(([k], n) => [k, n]));
  for (const l of byBrand.values()) { for (const i of l) i.group = needGroup(doc, i); l.sort((x, y) => gi[x.group] - gi[y.group]); }
  let count = unassigned.length; for (const l of byBrand.values()) count += l.length;
  return { byBrand, unassigned, count, inBrands: count - unassigned.length, words: needsWords(count, unassigned.length) };
}
/** Wave 9: the groups of needsYou's items, in Today's order, with their headings (Today's Needs you and the Brands home's tags). */
/* R79: a post he may NOT post now is never under "Post now": one over the day's number, or missed on a full day, is under "Skip or
 * move"; one too close to another post (the 2-hour gap) is under "Not yet". */
export const NEED_GROUPS = Object.freeze([['assign', 'Not assigned'], ['approve', 'To approve'], ['post', 'Post now'], ['skip', 'Skip or move'], ['wait', 'Not yet'], ['weekly', 'Weekly check'], ['health', 'Health']]);
export const NEED_TITLE = Object.freeze(Object.fromEntries(NEED_GROUPS));
/** The ONE rule for which group a needsYou item is in: approvals and post times to accept are To approve; a due or missed post he
 *  may post now is Post now (R79: one its hand-off card refuses now is Skip or move, or Not yet for the gap); an account whose health is "check" (the weekly Account Status check) is Weekly check; paused, personal and other
 *  health items are Health. */
export function needGroup(doc, i) {
  if (i.kind === 'assign') return 'assign';
  if (i.kind === 'approve' || i.kind === 'slots') return 'approve';
  if (i.kind === 'post') return !i.blocked ? 'post' : i.blocked === 'gap' ? 'wait' : 'skip';   /* R80: missed and quiet-hours posts: Skip or move */
  if (i.kind === 'health' && accountById(doc, i.id)?.health?.state === 'check') return 'weekly';
  return 'health';
}
/** R72: the ONE sentence for how many things need him in the brands (Brands home, Overview, RICHARD say this, from needsYou's
 *  count): "7 things need you: 5 in your brands and 2 finished videos with no brand yet". */
export function needsWords(count, unassigned = 0) {
  if (!count) return 'Nothing needs you in your brands right now.';
  const head = `${count} ${count === 1 ? 'thing needs' : 'things need'} you`, inB = count - unassigned;
  return unassigned ? `${head}: ${inB ? `${inB} in your brands and ` : ''}${unassigned} finished ${unassigned === 1 ? 'video' : 'videos'} with no brand yet` : `${head} in your brands`;
}
/** R73: how Overview says its share of needsYou's count: "6 of them for your brands and 1 finished video with no brand yet" (the
 *  same split as needsWords, so Overview, the Brands home and RICHARD say one thing). */
export function needsShareWords(ny) {
  const u = ny?.unassigned?.length || 0, inB = (ny?.count || 0) - u;
  return andList([inB ? `${inB} of them for your brands` : '', u ? `${u} finished ${u === 1 ? 'video' : 'videos'} with no brand yet` : '']);
}
export const needsYouByBrand = (doc, now) => needsYou(doc, now).byBrand;
/** Finished videos waiting on him, split by what he can do (R71: a video with no brand cannot be approved, so it is never counted
 *  as "waiting for approval"). Every screen that counts them uses this: Brands home, the Approve badge, Overview, Richard.
 *  {approve, assign, total, words, assignWords, label}. */
export function approvalCounts(doc) {
  const w = (doc?.finished || []).filter(f => f.state === 'waiting'), approve = w.filter(f => brandById(doc, f.brandId)).length, assign = w.length - approve;
  const words = approve ? `${approve} waiting for approval` : 'Nothing waiting for approval';
  const assignWords = assign ? `${assign} finished ${assign === 1 ? 'video has' : 'videos have'} no brand yet` : '';
  return { approve, assign, total: w.length, words, assignWords, label: [approve ? `${approve} waiting for approval` : '', assign ? `${assign} with no brand yet` : ''].filter(Boolean).join(', ') };
}

/* ---------- numbers ---------- */
/** A brand's numbers summed over its accounts: {viewsToday, viewsStart, followers, followers28, source}. null parts stay null. */
/** The numbers a screen may show for an account: null for a brand account whose handle is on his personal list (Settings promises
 *  personal accounts are never shown; R72). Every card, sum and summary reads numbers through this. */
export function shownNumbers(doc, a) { return !a || isPersonalClash(doc, a) ? null : (a.numbers || null); }
export function brandNumbers(doc, brandId) {
  const shown = accountsOf(doc, brandId).filter(a => !isPersonalClash(doc, a));
  const add = (k) => { const v = shown.map(a => shownNumbers(doc, a)?.[k]).filter(v => v != null); return v.length ? v.reduce((x, y) => x + y, 0) : null; };
  const srcs = new Set(shown.map(a => numbersSource(a)));
  return { viewsToday: add('viewsToday'), views7: add('views7'), viewsStart: add('viewsStart'), followers: add('followers'), followers28: add('followers28'), source: [...srcs].join('; ') };
}
/** Brands home order: best growing first = most followers gained in the last 28 days across the brand's accounts, then most views
 *  since start, then name. */
export function growthOrder(doc) {
  const n = new Map((doc?.brands || []).map(b => [b.id, brandNumbers(doc, b.id)]));
  return [...(doc?.brands || [])].sort((a, b) => (n.get(b.id).followers28 ?? -1) - (n.get(a.id).followers28 ?? -1) || (n.get(b.id).viewsStart ?? -1) - (n.get(a.id).viewsStart ?? -1) || a.name.localeCompare(b.name));
}
export const GROWTH_WORDS = 'Best growing first: most followers gained in the last 28 days.';
/** A brand's "What works": {line, n, weak, warning, chart} or null. */
export function whatWorks(brand) {
  const w = brand?.whatWorks; if (!w || !w.line) return null;
  const weak = w.n < WEAK_N;
  return { line: w.line, n: w.n, weak, chart: w.chart, warning: weak ? `Weak signal: only ${w.n} videos so far. Treat it as a hint.` : '' };
}

/* ---------- Google logins ---------- */
/** YouTube channels grouped by Google login (one login per 3 to 4 brands, so one ban can't take everything). */
export function googleGroups(doc) {
  const m = new Map();
  for (const b of doc?.brands || []) { if (!m.has(b.googleGroup)) m.set(b.googleGroup, []); m.get(b.googleGroup).push(b); }
  return [...m].map(([name, brands]) => ({ name, brands, over: brands.length > 4, words: brands.length > 4 ? `${brands.length} brands share ${name}. Keep it to 3 or 4, so one lost login can't take every channel.` : `${brands.length} of 4 brands` }));
}

/* ---------- switcher and "You are in" ---------- */
/** Where a route is: {brand, platform, account, words}. Routes: #/brands, #/b/<slug>, #/b/<slug>/<platform>, #/approve/<id>. */
/** This device is a Mac (or iPhone or iPad): Cmd, not Ctrl. userAgentData says "macOS", navigator.platform "MacIntel". */
export const isMac = () => typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '');
/** The keys that open the switcher, as every screen says them: "/ or Cmd+K" (Ctrl+K off a Mac). */
export const switchKeys = () => `/ or ${isMac() ? 'Cmd' : 'Ctrl'}+K`;
export function placeOf(doc, hash = '') {
  const [path] = String(hash).replace(/^#\/?/, '').split('?'), [id, slug, platform] = path.split('/').filter(Boolean);
  let brand = null, acct = null, pf = '';
  if (id === 'b') { brand = brandBySlug(doc, slug); if (brand && ACCOUNT_PLATFORMS.includes(platform)) { pf = platform; acct = accountOn(doc, brand.id, platform); } }
  if (id === 'approve' && slug) { const f = (doc?.finished || []).find(x => x.id === slug); brand = f ? brandById(doc, f.brandId) : null; }
  /* Wave 9: a hand-off card is in its post's account (brand > platform > the handle shownHandle allows) */
  if (id === 'handoff' && slug) { const p = (doc?.posts || []).find(x => x.id === slug), a = p ? accountById(doc, p.accountId) : null; if (a) { brand = brandById(doc, a.brandId); pf = a.platform; acct = a; } }
  const na = (doc?.accounts || []).length;
  const words = !brand ? `All brands · ${na} ${na === 1 ? 'account' : 'accounts'}` : [brand.name, pf && ACCOUNT_NAME[pf], (acct ? shownHandle(doc, acct) : '') || (pf ? 'not added' : '')].filter(Boolean).join(' > ');
  return { brand, platform: pf, account: acct, words };
}
/** The switcher's rows: one per brand (growth order) with a cell per platform, after search and filter. */
export function switcherRows(doc, { query = '', filter = 'all', now = Date.now() } = {}) {
  const q0 = String(query).trim().toLowerCase(), q = /[/:?]/.test(q0) ? normHandle(q0) : q0, ny = needsYou(doc, now).byBrand;   /* a pasted profile link finds its handle */
  return growthOrder(doc).map(b => {
    /* an account on his personal list is never listed as a brand account: its cell says so, without the handle or a link */
    const cells = Object.fromEntries(ACCOUNT_PLATFORMS.map(p => { const a = accountOn(doc, b.id, p); const t = a ? todayOf(doc, a, now) : null;
      /* R78: the same over-the-number warning as Brands home's account card (todayOf().overShort, from schedule.dayCount) */
      return [p, a ? { account: a, personal: isPersonalClash(doc, a), href: `#/b/${b.slug}/${p}`, today: t.words, over: isPersonalClash(doc, a) ? '' : t.overShort, overWords: t.overWords, health: a.paused ? 'paused' : a.health.state } : null]; }));
    const needs = (ny.get(b.id) || []).length;
    const hay = [b.name, b.niche, ...accountsOf(doc, b.id).flatMap(a => [isPersonalClash(doc, a) ? '' : a.handle, ACCOUNT_NAME[a.platform], PLATFORM_SHORT[a.platform]])].join(' ').toLowerCase();
    return { brand: b, href: `#/b/${b.slug}`, cells, needs, match: !q || hay.includes(q) };
  }).filter(r => r.match && (filter === 'all' || (filter === 'needs' ? r.needs > 0 : !!r.cells[filter])));
}
/** The last 3 places he went (doc.ui.recentPlaces, newest first), still valid. */
export function recentPlaces(doc) {
  return (Array.isArray(doc?.ui?.recentPlaces) ? doc.ui.recentPlaces : []).map(h => ({ hash: h, ...placeOf(doc, h) })).filter(p => p.brand).slice(0, 3);
}
/** The list to save after visiting `hash` (the view passes it to store.ACTIONS.setUi({recentPlaces})); null when nothing changes. */
export function withRecent(doc, hash) {
  hash = String(hash || '').split('?')[0];   /* R73: a page's ?note (e.g. ?approved=) is not part of the place */
  if (/^#\/handoff\//.test(hash) || !placeOf(doc, hash).brand) return null;   /* Wave 9: one post's steps card is not a place to go back to */
  const cur = Array.isArray(doc?.ui?.recentPlaces) ? doc.ui.recentPlaces : [], next = [hash, ...cur.filter(h => h !== hash)].slice(0, 3);
  return JSON.stringify(next) === JSON.stringify(cur) ? null : next;
}

/* ---------- approve ---------- */
/** Character counts per caption field: {youtubeTitle, youtubeDescription, tiktok, instagram} each {len, max, over}. */
export function captionCounts(c) {
  const f = (s, max) => { const len = [...String(s || '')].length; return { len, max, over: len > max }; };
  return { youtubeTitle: f(c?.youtube?.title, CAPTION_LIMITS.youtube.title), youtubeDescription: f(c?.youtube?.description, CAPTION_LIMITS.youtube.description), tiktok: f(c?.tiktok, CAPTION_LIMITS.tiktok), instagram: f(c?.instagram, CAPTION_LIMITS.instagram) };
}
export const captionLimits = () => CAPTION_LIMITS;
/** Phrases the health brand never uses (docs/BRAND-RULES.md: no "burns fat", "melts", "detox", no speed promises such as "lose 10 kg in
 *  2 weeks" or "flat belly in 7 days", no starving or skipping meals). Patterns, so every form is caught: burns, burning, burned fat;
 *  lose, drop or shed any amount or "fast"; "in a week", "in 10 days", "overnight". */
const N = '(?:\\d+(?:[.,]\\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fourteen|thirty)';
const BANNED_HEALTH = [
  ['burns fat', /\b(?:burn|burns|burning|burned|burnt|torch(?:es)?|blast(?:s)?|melt(?:s)?)\b[^.!?\n]{0,25}\b(?:fat|pounds|kilos?)\b|\bfat[- ]?(?:burn|burner|burning|loss fast)/i],
  ['melt', /\bmelt(?:s|ing|ed)?\b/i],
  ['detox', /\bdetox/i],
  ['a weight-loss promise', new RegExp(`\\b(?:lose|loses|losing|lost|drop|drops|dropping|shed|sheds|shedding|shred|cut)\\b[^.!?\\n]{0,30}?(?:\\b${N}\\s*(?:kg|kgs|kilos?|kilograms?|lbs?|pounds?|stone|dress sizes?|sizes?|inches)\\b|\\bweight\\s+(?:fast|quick(?:ly)?|rapidly)|\\bfat\\s+(?:fast|quick(?:ly)?))`, 'i')],
  ['a speed promise', new RegExp(`\\b(?:in|within|after)\\s+(?:just\\s+|only\\s+)?${N}\\s+(?:days?|weeks?|nights?)\\b|\\bovernight\\b|\\b(?:fast|quick|rapid|instant)\\s+(?:weight[- ]?loss|fat[- ]?loss|results)\\b|\\b(?:lose|drop|shed)\\s+weight\\s+fast`, 'i')],
  ['flat belly', /\bflat (?:belly|stomach|tummy)\b/i],
  ['starve', /\bstarv(?:e|es|ing|ation)\b/i],
  ['skip meals', /\bskip(?:ping|s)?\s+(?:a\s+|your\s+)?meals?\b/i],
  ['miracle', /\bmiracle\b/i],
  ['before and after', /\bbefore\s*(?:and|&|\/)\s*after\b/i]
];
/** The banned health phrases in a text, as he wrote them (so the fix names his own words): [{rule, words}]. */
export function bannedHealthHits(text) {
  const t = String(text || ''), out = [];
  for (const [rule, re] of BANNED_HEALTH) { const m = re.exec(t); if (m && !out.some(o => o.words.toLowerCase() === m[0].trim().toLowerCase())) out.push({ rule, words: m[0].trim() }); }
  return out;
}
/** R72: the banned health words in each caption box, grouped so boxes with the same words share one group:
 *  [{fields: [captionCounts keys], words: [his words]}], in box order. The one answer for which caption holds which words. */
export function captionHits(captions) {
  const c = captions || {}, T = { youtubeTitle: c.youtube?.title || '', youtubeDescription: c.youtube?.description || '', tiktok: c.tiktok || '', instagram: c.instagram || '' }, out = [];
  for (const k of Object.keys(T)) {
    const words = bannedHealthHits(T[k]).map(h => h.words); if (!words.length) continue;
    const key = words.map(w => w.toLowerCase()).join('|'), g = out.find(x => x.key === key);
    if (g) g.fields.push(k); else out.push({ key, fields: [k], words });
  }
  return out.map(({ fields, words }) => ({ fields, words }));
}
const KID_WORDS = ['for kids', 'for everyone', 'family', '#kids'];
const TOLD_YEARS = [10, 50, 74, 75];
/** 43 -> "43rd", 11 -> "11th", 22 -> "22nd". */
export const ordinal = (n) => { const t = n % 100, u = n % 10; return n + (t >= 11 && t <= 13 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th'); };
/** The brand's safety check (docs/BRAND-RULES.md section 5 and docs/MULTI-ACCOUNT-PLAN.md section 4, without hashtags: none are
 *  required). Lines: {id, words, ok, tick (only he can tick it), fix}. ok = every line passes (auto lines pass, tick lines ticked).
 *  video: a finishedVideo; captions: the captions on screen; accountIds: where it would go (optional). */
export function safetyCheck(brand, video, captions, { doc = null, accountIds = null, now = Date.now() } = {}) {
  const c0 = captions || video?.captions || {}, ticks = video?.ticks || {}, lines = [];
  /* R73: a platform this video cannot go to (its account is on his personal list, paused, or not added) is left out of the caption
   * lines: no "Start the Instagram caption with Ad:" for an Instagram account that is never posted to. Needs doc. */
  const ex = new Set(doc ? excludedPlatforms(doc, brand) : []), FP = { youtubeTitle: 'youtube', youtubeDescription: 'youtube', tiktok: 'tiktok', instagram: 'instagram' };
  const c = ex.size ? { youtube: ex.has('youtube') ? { title: '', description: '' } : c0.youtube, tiktok: ex.has('tiktok') ? '' : c0.tiktok, instagram: ex.has('instagram') ? '' : c0.instagram } : c0;
  /* R71: every line names the caption fields it is about (`fields`, captionCounts' keys), so the fix says which caption and the
   * screen marks exactly those boxes; `remind` lines are things only he can do when he posts by hand (never shown as passed). */
  const T = { youtubeTitle: c.youtube?.title || '', youtubeDescription: c.youtube?.description || '', tiktok: c.tiktok || '', instagram: c.instagram || '' };
  const keep = (k) => !ex.has(FP[k]), ALL = Object.keys(T).filter(keep), CAPS = ['youtubeTitle', 'tiktok', 'instagram'].filter(keep), BODY = ['youtubeDescription', 'tiktok', 'instagram'].filter(keep);
  /* the line's words: as always when nothing is left out, else naming only the captions that are checked */
  const say = (orig, made) => ex.size ? made : orig, inFields = fieldList;
  const where = (keys, test) => keys.filter(k => test(T[k]));
  /* needs: what to do in each named box, short ("add “fan-made”"), for the note under that box; (k) => words */
  const auto = (id, ok, words, fix = '', fields = [], need = null) => lines.push({ id, words, ok: !!ok, tick: false, remind: false, fix: ok ? '' : fix, fields: ok ? [] : fields, needs: ok || !need ? {} : Object.fromEntries(fields.map(k => [k, typeof need === 'function' ? need(k) : need])) });
  const tick = (id, words) => lines.push({ id, words, ok: !!ticks[id], tick: true, remind: false, fix: '', fields: [], needs: {} });
  const remind = (id, words) => lines.push({ id, words, ok: true, tick: false, remind: true, fix: '', fields: [], needs: {} });
  const cc = captionCounts(c), over = ALL.filter(k => cc[k].over);
  auto('lengths', !over.length, 'Every caption is within its platform’s length',
    `Shorten ${andList(over.map(k => `the ${FIELD_NAMES[k]} (too long by ${(cc[k].len - cc[k].max).toLocaleString('en-US')})`))}.`, over, (k) => `shorten it by ${(cc[k].len - cc[k].max).toLocaleString('en-US')}`);
  const empty = where(CAPS, x => !x.trim());
  auto('filled', !empty.length, say('The YouTube title and the TikTok and Instagram captions are filled in', `${cap1(inFields(CAPS))} ${CAPS.length === 1 ? 'is' : 'are'} filled in`), `Write ${fieldList(empty)}.`, empty, 'write it');
  if (brand?.rules === 'fan-lore') {
    const noFan = where(CAPS, x => !/fan[- ]made|fan film/i.test(x));
    auto('fan-made', !noFan.length, say('“Fan-made” is in the YouTube title and in the TikTok and Instagram captions', `“Fan-made” is in ${inFields(CAPS)}`), `Add “fan-made” to ${fieldList(noFan)}.`, noFan, 'add “fan-made”');
    const noAff = where(BODY, x => !/not affiliated/i.test(x));
    auto('not-affiliated', !noAff.length, say('The “not affiliated” line is in the YouTube description and in the TikTok and Instagram captions', `The “not affiliated” line is in ${inFields(BODY)}`), `Add the brand’s “not affiliated” line to ${fieldList(noAff)}.`, noAff, 'add the brand’s “not affiliated” line');
    const kid = where(ALL, x => KID_WORDS.some(w => x.toLowerCase().includes(w))), kw = KID_WORDS.filter(w => kid.some(k => T[k].toLowerCase().includes(w)));
    auto('no-kids', !kid.length, 'No “for kids”, “for everyone” or “family” anywhere', `Take ${andList(kw.map(w => `“${w}”`))} out of ${fieldList(kid)}: these words are aimed at children.`, kid, (k) => `take out ${andList(KID_WORDS.filter(w => T[k].toLowerCase().includes(w)).map(w => `“${w}”`))}`);
    const rb = where(CAPS, x => /roblox/i.test(x));
    auto('no-roblox', !rb.length, say('No “Roblox” in the YouTube title or the TikTok and Instagram captions', `No “Roblox” in ${inFields(CAPS).replace(/ and (?=the )/, ' or ')}`), `Take “Roblox” out of ${fieldList(rb)}.`, rb, 'take out “Roblox”');
    if (video?.year == null) tick('year-none', 'No Games year is given: this video does not retell the 10th, 50th, 74th or 75th Games, which the books tell');
    else auto('year', !TOLD_YEARS.includes(video.year), `The ${ordinal(video.year)} Games is not a year the books tell`, 'This year is told in the books: pick an untold year.');
    tick('facts', 'Official facts are stated as facts, and every invented event is labelled fan-made in the video');
    tick('shots', 'I checked every shot: no film footage, stills, film music, posters, logos, mockingjay or Roblox logo');
    tick('violence', 'Violence is implied only; the cover and the first 7 seconds are clean');
  }
  if (brand?.rules === 'health') {
    const claims = (video?.facts || []).filter(f => f.kind === 'claim'), unsourced = claims.find(f => !f.source.trim());
    /* R72: a banned phrase in a caption is a claim with no source too: the sources line never says OK over it. captionHits decides,
     * per caption box, which of his words are banned, so each fix names only the boxes that really hold those words. */
    const groups = captionHits(c), hitIn = groups.flatMap(g => g.fields), quote = (ws) => andList(ws.map(w => `“${w}”`));
    const factHits = bannedHealthHits((video?.facts || []).map(f => f.text).join('\n')).map(h => h.words);
    const says = andList(groups.map((g, i) => `${i ? fieldList(g.fields) : cap1(fieldList(g.fields))} ${g.fields.length === 1 ? 'says' : 'say'} ${quote(g.words)}`));
    const nWords = groups.reduce((n, g) => n + g.words.length, 0);
    auto('sources', !unsourced && !groups.length, claims.length ? `Every claim has a source (${claims.length} ${claims.length === 1 ? 'claim' : 'claims'}), and no caption adds one` : 'No health claims listed, and no caption makes one',
      [unsourced ? `Add a source for: “${unsourced.text.replace(/[.!?]+$/, '')}”, or cut it.` : '',
        groups.length ? `${says}: no source backs ${nWords === 1 ? 'that claim' : 'these claims'}. Cut ${nWords === 1 ? 'it' : 'them'}.` : ''].filter(Boolean).join(' '),
      hitIn, (k) => `cut ${quote(groups.find(g => g.fields.includes(k))?.words || [])}`);
    auto('banned', !groups.length && !factHits.length, 'No fast weight-loss promises or banned phrases',
      `Take out ${andList([...groups.map(g => `${quote(g.words)} from ${fieldList(g.fields)}`), ...(factHits.length ? [`${quote(factHits)} from the facts list`] : [])])}.`,
      hitIn, (k) => `cut ${quote(groups.find(g => g.fields.includes(k))?.words || [])}`);
    if (video?.paid) {
      const noAd = where(BODY, x => !/^\s*ad:/i.test(x));
      auto('ad-first', !noAd.length, say('Paid link: the YouTube description and the TikTok and Instagram captions start with “Ad:”', `Paid link: ${inFields(BODY)} ${BODY.length === 1 ? 'starts' : 'start'} with “Ad:”`), `Start ${fieldList(noAd)} with “Ad:”.`, noAd, 'start it with “Ad:”');
      tick('ftc', 'The paid-link disclosure is said and shown in the video itself');
    }
    tick('calories', 'No calorie target below a normal adult level and no fasting challenge');
  }
  auto('length', (video?.lengthSec || 0) > 60, `Over 1 minute (${Math.floor((video?.lengthSec || 0) / 60)}:${String((video?.lengthSec || 0) % 60).padStart(2, '0')})`, 'Videos must be over 1 minute (TikTok Creator Rewards counts only those).');
  if (doc && Array.isArray(accountIds)) {
    const own = accountIds.every(id => accountById(doc, id)?.brandId === brand?.id), pers = accountIds.some(id => personalBlocked(doc, accountById(doc, id)?.platform, accountById(doc, id)?.handle));
    auto('only-brand', own && !pers, 'Goes only to this brand’s accounts; personal accounts excluded', 'One of the accounts is not this brand’s, or is personal.');
    /* caps: the same answer the Where and when rows show (approveTargets), so the check and the rows never disagree */
    const full = own && video?.brandId ? approveTargets(doc, video, now).filter(t => t.account && accountIds.includes(t.account.id) && t.state !== 'ready') : [];
    auto('caps', !full.length, 'Each account stays within its posts a day (and its new-account ramp)', `${andList(full.map(t => handleWords(t.account)))}: ${full[0]?.words || ''}. Switch ${full.length === 1 ? 'it' : 'them'} off below.`);
  }
  tick('clean', 'Clean file: no other app’s watermark');
  /* R71: today he posts by hand, so Tubeline cannot set these on the platforms: they are reminders for when he posts, never "OK" */
  if (brand?.rules === 'fan-lore') remind('kids-no', 'When you post it on YouTube, set “Made for kids” to No (always No for this brand)');
  if (needsAiLabel(video)) remind('ai-label', `When you post it, switch on each platform’s AI label: Tubeline cannot do it while you post by hand (${AI_LABEL_WORDS})`);
  const tags = /(^|\s)#\w/.test(BODY.map(k => T[k]).join(' '));
  return { lines, ok: lines.every(l => l.ok), excluded: [...ex], note: tags ? 'There are hashtags in a caption. Your plan is no hashtags at first; they are allowed.' : '' };
}
/** R73: the platforms a brand's video cannot go to now (no account, paused, or on his personal list): their captions are not checked,
 *  the confirmation says they are not sent, and Approve says so under their caption. */
export function excludedPlatforms(doc, brand) {
  if (!brand) return [];
  return ACCOUNT_PLATFORMS.filter(p => { const a = accountOn(doc, brand.id, p); return !canPost(doc, a); });
}
/** Why a platform is left out, in words that never name a personal handle: "on your personal list", "paused", "no account yet". */
export function excludedWhy(doc, brand, p) {
  const a = accountOn(doc, brand?.id, p);
  return !a ? `no ${ACCOUNT_NAME[p]} account in ${brand?.name || 'this brand'} yet` : isPersonalClash(doc, a) ? 'on your personal list' : a.paused ? 'paused' : '';
}
/** The caption fields by name, for fixes ("the TikTok and Instagram captions"). Keys as captionCounts. */
export const FIELD_NAMES = Object.freeze({ youtubeTitle: 'YouTube title', youtubeDescription: 'YouTube description', tiktok: 'TikTok caption', instagram: 'Instagram caption' });
/** Where the AI label is (docs/BRAND-RULES.md 3 and docs/PROVIDERS.md; only YouTube's wording is confirmed there). */
const AI_LABEL_WORDS = 'on YouTube it is “Altered or synthetic content”; on TikTok and Instagram, their AI-generated label';
/** Each platform's AI label, by name (the same names as AI_LABEL_WORDS). */
export const AI_LABEL = Object.freeze({ youtube: 'YouTube’s “Altered or synthetic content” label', tiktok: 'TikTok’s AI-generated label', instagram: 'Instagram’s AI-generated label' });
/** Does this video need the platforms' AI label? Yes when he said it has an AI voice or AI pictures. The ONE answer the Approve
 *  checklist's reminder and the phone hand-off card both use. */
export const needsAiLabel = (video) => video?.aiVoice === true || video?.aiVisuals === true;
/** The hand-off card's line for one platform: which label to switch on and why ('' when the video needs none). */
export function aiLabelWords(video, platform) {
  if (!needsAiLabel(video) || !AI_LABEL[platform]) return '';
  const what = video.aiVoice === true && video.aiVisuals === true ? 'an AI voice and AI pictures' : video.aiVoice === true ? 'an AI voice' : 'AI pictures';
  return `Switch on ${AI_LABEL[platform]} as you post it: this video has ${what}. Only you can do this.`;
}
const cap1 = (t) => t ? t[0].toUpperCase() + t.slice(1) : t;
/** The tag on the Approve preview placeholder: "FAN-MADE" only when the video lists a fan-made fact (R71: never a label the video
 *  does not carry); otherwise its shape, "9:16". */
export function coverTag(brand, f) { return brand?.rules === 'fan-lore' && (f?.facts || []).some(x => x.kind === 'fan-made') ? 'FAN-MADE' : '9:16'; }
function fieldList(keys) {
  const k = [...keys], both = k.includes('tiktok') && k.includes('instagram'), rest = k.filter(x => !(both && (x === 'tiktok' || x === 'instagram')));
  const parts = rest.map(x => `the ${FIELD_NAMES[x]}`); if (both) parts.push('the TikTok and Instagram captions');
  return andList(parts);
}
/** The next free slot of an account 1 to 3 days ahead of `now` (brand time zone), skipping slots already taken and days at its cap.
 *  {at, day, time} or null. */
/* Wave 9: schedule.freeSlot decides (the weekday pattern, the ramp, his quiet hours on his phone's clock, the 2-hour gap, and a time
 *  Plan the next 3 days kept for this video). finishedId: the video being approved. */
export function nextSlot(doc, a, now = Date.now(), taken = [], finishedId = '') {
  const b = brandById(doc, a?.brandId); if (!a || !b || a.paused) return null;
  const s = freeSlot(doc, a, now, { taken, finishedId }); if (!s) return null;
  /* R81: no free time, but a time Plan the next 3 days kept was dropped: the kept time and why, so Approve can say both */
  if (!s.at) return { at: null, keptAt: s.keptAt || '', keptWhy: s.keptWhy || '' };
  const tz = b.timeZone;
  return { at: s.at, pencilId: s.pencilId || '', keptAt: s.keptAt || '', keptWhy: s.keptWhy || '', day: dayWords(s.at, tz), time: clockWords(s.at, tz), when: whenWords(s.at, tz) };
}
/** Where and when an approved video would go: one row per platform. state: ready | paused | missing | personal | full. */
export function approveTargets(doc, f, now = Date.now()) {
  const b = brandById(doc, f?.brandId); if (!b) return [];
  return ACCOUNT_PLATFORMS.map(p => {
    const a = accountOn(doc, b.id, p);
    if (!a) return { platform: p, account: null, shown: '', label: ACCOUNT_NAME[p], state: 'missing', words: `No ${ACCOUNT_NAME[p]} account in this brand yet` };
    if (isPersonalClash(doc, a) || personalBlocked(doc, p, a.handle)) return { platform: p, account: a, shown: shownHandle(doc, a) || 'on your personal list', label: `${ACCOUNT_NAME[p]}: on your personal list`, state: 'personal', words: 'Paused and never used: this handle is on your personal list' };
    const shown = a.handle, label = `${ACCOUNT_NAME[p]} ${a.handle}`;
    if (a.paused) return { platform: p, account: a, shown, label, state: 'paused', words: `Paused: ${pausedWhy(doc, a)}` };
    const s = nextSlot(doc, a, now, [], f.id);
    /* R87 (reviewers R87: "the time Plan the next 3 days kept" for a time he had moved himself): whose time the kept one is, read from
     * the suggested time itself (byOwnerAt: he moved it on the Calendar), in every branch below */
    const keptPen = s?.keptAt ? (doc.posts || []).find(x => x.accountId === a.id && x.finishedId === f.id && x.state === 'pencil' && Date.parse(x.at) === Date.parse(s.keptAt)) : null;
    const keptSrc = keptPen?.byOwnerAt ? 'the time you picked on the Calendar' : 'the time Plan the next 3 days kept';
    if (!s?.at) {
      /* R82 (reviewers R81): a kept time now in his quiet hours can still move along its row to the allowed time quietFix names (the
       * same time the Calendar block and its dialog's Move button offer), so say where, instead of only "no free time" */
      const pen = s?.keptAt ? (doc.posts || []).find(x => x.accountId === a.id && x.finishedId === f.id && x.state === 'pencil' && Date.parse(x.at) > now) : null;
      const fx = pen && inQuiet(doc, pen.at) ? quietFix(doc, pen, now) : null;
      const fix = fx?.at ? ` You can move its suggested time to ${dateTimeWords(doc, b, fx.at)} on the Calendar (press its suggested time there, then Move to), then approve the video` : '';
      return { platform: p, account: a, shown, label, state: 'full', keptAt: s?.keptAt || '', keptWhy: s?.keptWhy || '', fixAt: fx?.at || '',
        /* R83 (reviewers R82): and why no time is free (schedule.noFreeWhy), so he can change what blocks it */
        words: (() => { const head = `No post time is free in the next 3 days${s?.keptAt ? `. ${keptPen?.byOwnerAt ? 'You had picked' : 'Plan the next 3 days had kept'} ${dateTimeWords(doc, b, s.keptAt)} for this video${keptPen?.byOwnerAt ? ' on the Calendar' : ''}, but ${s.keptWhy}.${fix}` : ''}`, w = noFreeWhy(doc, a, now).replace(/\.$/, '');
          return w ? `${head}${/\.$/.test(head) ? ' ' : '. '}${w}.` : `${head.replace(/\.$/, '')}.`; })() };   /* R85: ends with a full stop */
    }
    /* R77: a kept time that can no longer be used (now in his quiet hours, say) is replaced by the next allowed time, and said */
    /* R82 (reviewers R81): both times say whose clock they are (dateTimeWords: the brand's, with his in brackets when they differ) */
    const moved = s.keptAt ? `Moved from ${dateTimeWords(doc, b, s.keptAt)}, ${keptSrc}: ${s.keptWhy}` : '';
    /* R86 (reviewers R86: Approve credited Plan the next 3 days with a time he had moved himself on the Calendar): a kept time he moved
     * (byOwnerAt) is his own pick, as the Calendar calls it */
    const mine = s.pencilId ? (doc.posts || []).find(x => x.id === s.pencilId) : null;
    const keptBy = mine?.byOwnerAt ? '. You picked this time on the Calendar' : '. Plan the next 3 days kept this time for it';
    return { platform: p, account: a, shown, label, state: 'ready', at: s.at, pencilId: s.pencilId, keptAt: s.keptAt, moved, words: `${dateTimeWords(doc, b, s.at)}, posted by you${s.pencilId ? keptBy : moved ? `. ${moved}` : ''}.` };
  });
}
/** R72: the confirmation as one decision: a head line, one line per account (platform, handle, day and time) and a foot line
 *  naming the time zone once. {head, rows: [string], foot}, or null when nothing would go. The dialog lists these lines. */
export function approvalLines(doc, f, targets) {
  const b = brandById(doc, f?.brandId), go = (targets || []).filter(t => t.state === 'ready');
  if (!b || !go.length) return null;
  /* R73: the accounts it is NOT sent to are named too (never by a personal handle): left out, or switched off by him */
  const on = new Set(go.map(t => t.platform)), skipped = ACCOUNT_PLATFORMS.filter(p => !on.has(p) && accountOn(doc, b.id, p)).map(p => {
    const why = excludedWhy(doc, b, p); return `Not sent to ${ACCOUNT_NAME[p]}: ${why || 'you switched it off'}`; });
  return { head: `Approve “${f.title}” for ${go.length} ${go.length === 1 ? 'account' : 'accounts'} of ${b.name}:`,
    /* R82 (reviewers R81): his time in brackets where his phone's clock differs (dateTimeWords), as on every other Wave 9 screen */
    rows: go.map(t => `${ACCOUNT_NAME[t.platform]} ${t.account.handle}: ${dateTimeWords(doc, b, t.at)}${t.moved ? `. ${t.moved}` : ''}`), skipped,
    foot: `${go.every(t => !/your time\)/.test(dateTimeWords(doc, b, t.at))) ? `All times are ${tzWords(b.timeZone)}` : `Times are ${tzWords(b.timeZone)}, with your phone’s time in brackets`}. You post each one by hand when it is due.` };
}
/** The confirmation's exact words (saved with the approval): approvalLines, one per line. targets: approveTargets rows he kept on. */
export function approvalWords(doc, f, targets) {
  const l = approvalLines(doc, f, targets);
  return l ? [l.head, ...l.rows, ...l.skipped, l.foot].join('\n') : '';
}
/** R73: the note on the page he lands on after approving (the brand page, ?approved=<id>): "Approved “…” for TikTok and Instagram
 *  (demo). Its posts are planned below; you post each one by hand when it is due." '' when there is no such approval. */
export function approvedNotice(doc, finishedId) {
  const f = (doc?.finished || []).find(x => x.id === finishedId), ap = f?.approvalId && (doc?.approvals || []).find(x => x.id === f.approvalId);
  if (!f || f.state !== 'approved' || !ap) return '';
  const pfs = ACCOUNT_PLATFORMS.filter(p => ap.accountIds.some(id => accountById(doc, id)?.platform === p)).map(p => ACCOUNT_NAME[p]);
  return `Approved “${f.title}” for ${andList(pfs) || 'its accounts'}${ap.demo ? ' (demo)' : ''}. Its posts are planned below; you post each one by hand when it is due.`;
}

/* ---------- self check ---------- */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const C = await import('./contracts.js'), F = await import('./fixtures.js'), now = Date.now();
    const d = C.migrate(F.demoWorkspace());
    const ug = brandBySlug(d, 'untold-games'), hf = brandBySlug(d, 'home-fit'), pp = brandBySlug(d, 'pocket-physics');
    ok(d.schema === C.SCHEMA && ug && hf && pp && d.brands.length === 3 && accountsOf(d, ug.id).length === 3 && accountsOf(d, hf.id).length === 3 && accountsOf(d, pp.id).map(a => a.platform).join() === 'youtube,tiktok', 'fresh demo: 3 brands; the examples have 3 accounts each, Pocket Physics YouTube and TikTok');
    ok(d.brands.filter(b => b.example).every(b => /\(example\)$/.test(b.name)) && /\(demo\)$/.test(pp.name) && d.accounts.every(a => a.demo && a.personal === false), 'every brand is labelled example or demo; no account is personal');
    ok(d.videos.every(v => v.brandId === pp.id), 'every earlier video is stamped with Pocket Physics');
    ok(C.normHandle('  @@Untold.Games ') === '@untold.games' && C.normHandle('') === '' && C.slugify('Untold Games (example)') === 'untold-games-example', 'normHandle and slugify');
    ok(['https://www.instagram.com/your.personal.ig/', 'instagram.com/your.personal.ig', 'HTTP://Instagram.com/Your.Personal.IG/?igsh=x#a', ' @ your.personal.ig '].every(h => C.normHandle(h) === '@your.personal.ig' && C.handleProblem(h) === '')
      && ['https://www.tiktok.com/@your.personal.tt?lang=en', 'www.tiktok.com/@Your.Personal.TT/', 'vm.tiktok.com/@your.personal.tt'].every(h => C.normHandle(h) === '@your.personal.tt') && C.normHandle('youtube.com/@untold-games') === '@untold-games', 'R71: normHandle turns a profile link, query, slash, @, spaces and capitals into the bare handle');
    ok(['a@b', 'https://evil.example/x', 'youtube.com/channel/UC1', 'x:y', '@a/b', '@@'].every(h => C.handleProblem(h) !== '') && C.handleProblem('') === 'empty' && C.handleProblem('@untold.games.ex') === '', 'R71: handleProblem refuses what is still not a handle');
    { const w = C.migrate(JSON.parse(JSON.stringify(d))); w.accounts.push(C.account({ id: 'acct_bypass', brandId: w.brands[0].id, platform: 'instagram', handle: '@https://www.instagram.com/your.personal.ig/' }));
      const w2 = C.migrate(JSON.parse(JSON.stringify(w))), a = w2.accounts.find(x => x.id === 'acct_bypass');
      ok(a.handle === '@your.personal.ig' && a.paused && isPersonalClash(w2, a) && guardState(w2).clash.length === 1 && !/^On/.test(guardState(w2).words) && guardState(w2).chip === 'Needs you', 'R71: an account saved before the guard understood links is cleaned and paused at load; the guard line never says On then');
      const r = switcherRows(w2, {}).flatMap(x => Object.values(x.cells)).find(c => c?.account.id === 'acct_bypass');
      ok(r?.personal && !switcherRows(w2, { query: 'your.personal' }).length && accountLabel(w2, a) === 'Instagram: on your personal list' && personalPromise(w2, 'switcher').includes('plans and posts nothing for it now'), 'R71: the switcher and lists never name a personal handle as a brand account');
      const p = { id: 'p1', accountId: a.id, brandId: a.brandId, state: 'planned', at: new Date(now + 3600e3).toISOString(), title: 'x' }; w2.posts.push(p);
      ok(postStateIn(w2, p, now) === 'held' && upcomingOf(w2, a.brandId, now).find(x => x.id === 'p1')?.now === 'held' && heldWords([{ now: 'held' }]).includes('not posted') && postState({ ...p, at: new Date(now - 60e3).toISOString() }, now) === 'due', 'R71: posts of a paused or personal account are held, never planned or due'); }
    /* R72: a full stop at either end, and a space inside, are refused before any cleanup; the guard compares without them */
    ok(['your.personal.ig.', '.your.personal.ig', '@your.personal.ig.', 'instagram.com/your.personal.ig./'].every(h => C.handleProblem(h) === C.HANDLE_DOT && C.normHandle(h) === '@your.personal.ig')
      && C.handleProblem('your personal.ig') === C.HANDLE_ONLY && C.handleProblem(' @ your.personal.ig ') === '' && personalBlocked(d, 'instagram', 'your.personal.ig.') !== '', 'R72: full stops at the ends and spaces inside are refused; the guard still sees the handle');
    { const w = C.migrate(JSON.parse(JSON.stringify(d))), hf2 = brandBySlug(w, 'home-fit'), ig2 = accountOn(w, hf2.id, 'instagram');
      ig2.handle = '@your.personal.ig.'; ig2.paused = null; w.ui = { ...(w.ui || {}), recentPlaces: [`#/b/${hf2.slug}/instagram`] };
      w.audit.push(C.auditEvent({ action: 'account.add', target: ig2.id, detail: 'Added Instagram @your.personal.ig to Home Fit Basics (example). Nothing was connected' }));
      const w2 = C.migrate(JSON.parse(JSON.stringify(w))), a = accountById(w2, ig2.id), hash = `#/b/${hf2.slug}/instagram`;
      const f = { id: 'fx', brandId: hf2.id, state: 'waiting', title: 'x' }, t = approveTargets(w2, f, now).find(x => x.platform === 'instagram');
      ok(a.handle === '@your.personal.ig' && a.paused && pausedWhy(w2, a) === C.GUARD_FOUND && !/your\.personal/.test(a.paused.why) && guardState(w2).chip === 'Needs you', 'R72: a saved handle with a full stop is cleaned and paused at load; it says Tubeline found it');
      ok(!placeOf(w2, hash).words.includes('@your') && placeOf(w2, hash).words.endsWith('> on your personal list') && recentPlaces(w2).every(r => !r.words.includes('@your')), 'R72: the chip and Recent never show a personal handle as a brand account');
      ok(t.state === 'personal' && t.label === 'Instagram: on your personal list' && !JSON.stringify([t.words, t.label, t.shown]).includes('@your'), 'R72: Approve names it only as on your personal list');
      ok(!auditDetail(w2, w2.audit[w2.audit.length - 1]).includes('@your'), 'R72: activity lines about the brand account drop the handle');
      ok(auditDetail(w2, { action: 'personal.add', detail: 'Marked @your.personal.ig (Instagram) as personal: never used (demo)', target: '@your.personal.ig' }) === 'Marked an Instagram handle as personal: never used (demo)'
        && auditDetail(w2, { action: 'personal.remove', detail: 'Took @your.personal.tt off your personal list' }) === 'Took a handle off your personal list'
        && auditDetail(w2, { action: 'personal.add', detail: 'Marked a TikTok handle as personal: never used' }) === 'Marked a TikTok handle as personal: never used'
        && personalAuditWords('add', 'instagram') === 'Marked an Instagram handle as personal: never used', 'R73: activity lines about his personal list never name the handle (old saved lines too)');
      const pw = personalAccountWords(w2, a); ok(!JSON.stringify(pw).includes('@your') && pw.todo.includes('take the handle off your personal list first') && /Tubeline found/.test(pw.why), 'R72: its page says to take it off the list first, never Start again');
      const p = { id: 'p2', accountId: a.id, brandId: a.brandId, state: 'planned', at: new Date(now + 3600e3).toISOString(), title: 'x', now: 'held' };
      ok(!heldWords([p], w2).includes('Start the account again') && heldWords([p], w2).includes('personal list') && heldWords([{ now: 'held' }]).includes('Start the account again'), 'R72: held posts of a personal-list account never say start it again'); }
    { const ny = needsYou(d, now); let inB = 0; for (const l of ny.byBrand.values()) inB += l.length;
      ok(ny.count === inB + ny.unassigned.length && ny.words.startsWith(`${ny.count} `) && needsWords(0) === 'Nothing needs you in your brands right now.', 'R72: one count and one sentence for what needs him'); }
    { const hf = d.brands.find(b => b.rules === 'health'), fv = d.finished.find(f => f.id === 'fin_hf_bed'), chk = (ig) => safetyCheck(hf, fv, { ...fv.captions, instagram: ig }).lines;
      for (const bad of ['This burns fat: lose 10 kg in a week!', 'Drop 5 pounds fast.', 'Burns fat', 'Flat belly in 7 days', 'Results overnight', 'Lose weight fast', 'Shed two dress sizes'])
        ok(chk(bad).find(l => l.id === 'banned').ok === false && chk(bad).find(l => l.id === 'sources').ok === false, `R71: the health check catches “${bad}” (banned and unsourced)`);
      ok(chk(fv.captions.instagram).every(l => l.tick || l.ok) && bannedHealthHits('Adults need 150 minutes of activity a week. Breakfast, fast walk.').length === 0, 'R71: ordinary captions still pass the health check');
      const two = safetyCheck(hf, fv, { ...fv.captions, tiktok: 'This burns fat.', instagram: 'A gentle detox.' }).lines, src = two.find(l => l.id === 'sources'), ban = two.find(l => l.id === 'banned');
      ok(src.fix.startsWith('The TikTok caption says “burns fat” and the Instagram caption says “detox”') && !/captions make/.test(src.fix) && src.needs.tiktok === 'cut “burns fat”' && src.needs.instagram === 'cut “detox”'
        && ban.fix === 'Take out “burns fat” from the TikTok caption and “detox” from the Instagram caption.', 'R72: each caption is named with only its own banned words');
      const one = safetyCheck(hf, fv, { ...fv.captions, tiktok: 'This burns fat.' }).lines.find(l => l.id === 'sources');
      ok(one.fields.join() === 'tiktok' && one.fix.startsWith('The TikTok caption says “burns fat”: no source backs that claim') && !one.fix.includes('Instagram'), 'R72: only the TikTok caption is named when only it says “burns fat”');
      const same = captionHits({ tiktok: 'Burns fat', instagram: 'burns fat' }); ok(same.length === 1 && same[0].fields.join() === 'tiktok,instagram', 'R72: boxes with the same words share one group'); }
    ok(personalBlocked(d, 'tiktok', '@Your.Personal.TT') !== '' && personalBlocked(d, 'instagram', 'your.personal.tt') !== '' && personalBlocked(d, 'tiktok', '@untoldgames.ex') === '', 'personalBlocked: blocks his personal handles on any platform, and only them');
    const ig = accountOn(d, ug.id, 'instagram');
    ok(rampToday(ig, now).week === 1 && capToday(ig, now).cap === 1 && capToday(accountOn(d, hf.id, 'youtube'), now).cap === 3 && capToday({ ...ig, paused: { at: '', why: 'x' } }, now).cap === 0, 'ramp: week 1 = 1 a day; ramp done = his number; paused = 0');
    ok(rampToday({ ...ig, ramp: { ...ig.ramp, startedAt: C.ymdIn('UTC', now - 9 * DAY) } }, now).limit === 2, 'ramp: week 2 = 2 a day');
    ok(slotsProblem(ig, ['08:30']) !== '' && slotsProblem(ig, ['10:00', '11:00']) !== '' && slotsProblem(accountOn(d, ug.id, 'youtube'), ['10:00', '12:00']) === '' && slotsProblem(ig, ['1000']) !== '', 'slotsProblem: quiet hours, 2-hour gap, cap, format');
    { const ac = approvalCounts(d); ok(ac.approve === 3 && ac.assign === 1 && ac.total === 4 && ac.words === '3 waiting for approval' && ac.label === '3 waiting for approval, 1 with no brand yet', 'R71: approvalCounts never counts a video with no brand as waiting for approval'); }
    { const na = C.account({ id: 'acct_new', brandId: ug.id, platform: 'tiktok', handle: '@new.tt', capPerDay: 2, ramp: { startedAt: C.ymdIn('UTC', now) }, slots: { times: ['12:30', '17:00'] } });
      ok(/^No numbers yet/.test(numbersNote(na)) && !/example/i.test(numbersNote(na)) && /made up/.test(numbersNote(ig)) && /as on Live/.test(numbersNote(accountOn(d, pp.id, 'youtube'))), 'R71: numbersNote never calls missing numbers examples');
      ok(slotsOf(na, now).times.length === 2 && /week 1: 1 a day, so only one of these times is used/.test(slotsOf(na, now).rampNote) && slotsOf(accountOn(d, hf.id, 'youtube'), now).rampNote === '', 'R71: a ramping account says only some of its times are used each day');
      const nf = nextFreeTime(na, ['12:30']); ok(nf && slotsProblem(na, ['12:30', nf]) === '' && nextFreeTime(na, []) === '12:30' && nextFreeTime(na, ['08:00']) === '12:30' && nextFreeTime(na, ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00', '23:00']) === '', 'R71: nextFreeTime offers a time that keeps the gaps'); }
    ok(growthOrder(d)[0].id === ug.id && growthOrder(d).length === 3, 'growth order: Untold Games (most followers gained in 28 days) first');
    ok(whatWorks(ug).weak && !whatWorks(hf).weak && whatWorks(ug).warning.includes('9'), 'What works: under 10 videos is a weak signal');
    const ny = needsYou(d, now);
    ok(ny.unassigned.length === 1 && ny.byBrand.get(ug.id).some(i => i.kind === 'approve') && ny.byBrand.get(hf.id).some(i => i.kind === 'health') && ny.byBrand.get(ug.id).some(i => i.kind === 'slots'), 'Needs you: the unassigned video, approvals, the health check, times to accept');
    const f1 = d.finished.find(x => x.id === 'fin_ug_43'), s1 = safetyCheck(ug, f1, f1.captions);
    ok(s1.lines.filter(l => !l.tick).every(l => l.ok) && !s1.ok && s1.lines.some(l => l.tick), 'safety check (fan lore): example captions pass every automatic line; ticks still needed');
    const t1 = { ...f1, ticks: Object.fromEntries(s1.lines.filter(l => l.tick).map(l => [l.id, new Date().toISOString()])) };
    { const L = (caps, v = f1) => safetyCheck(ug, v, caps).lines, by = (ls, id) => ls.find(l => l.id === id);
      const ig1 = by(L({ ...f1.captions, instagram: f1.captions.instagram.replace(/fan-made/gi, 'fan story') }), 'fan-made');
      ok(!ig1.ok && ig1.fields.join() === 'instagram' && ig1.fix === 'Add “fan-made” to the Instagram caption.' && ig1.needs.instagram === 'add “fan-made”' && Object.keys(ig1.needs).join() === 'instagram', `R71: a missing “fan-made” names the Instagram caption only (${ig1.fix})`);
      const na = by(L({ ...f1.captions, tiktok: 'fan-made', instagram: 'fan-made' }), 'not-affiliated');
      ok(na.fields.join() === 'tiktok,instagram' && /the TikTok and Instagram captions\.$/.test(na.fix) && !/both captions/.test(L(f1.captions).map(l => l.words).join(' ')), 'R71: “not affiliated” names the fields, never “both captions”');
      const lg = by(L({ ...f1.captions, tiktok: f1.captions.tiktok + 'x'.repeat(2200) }), 'lengths');
      ok(lg.fields.join() === 'tiktok' && /TikTok caption \(too long by/.test(lg.fix), 'R71: the length fix names the caption and by how much');
      const rm = L(f1.captions).filter(l => l.remind);
      ok(rm.map(l => l.id).join() === 'kids-no,ai-label' && rm.every(l => l.ok && !l.tick && /^When you post it/.test(l.words)) && !L(f1.captions).some(l => !l.remind && /switched on|locked/.test(l.words)), 'R71: the AI label and Made for kids are reminders for when he posts, never shown as passed');
      const ny = L(f1.captions, { ...f1, year: null, ticks: {} });
      ok(by(ny, 'year-none')?.tick && !by(ny, 'year') && !safetyCheck(ug, { ...t1, year: null }, f1.captions).ok && safetyCheck(ug, { ...t1, year: null, ticks: { ...t1.ticks, 'year-none': 'x' } }, f1.captions).ok, 'R71: a fan-lore video with no Games year needs his tick, never “OK”');
      ok(coverTag(ug, f1) === 'FAN-MADE' && coverTag(ug, { ...f1, facts: [] }) === '9:16' && coverTag(hf, f1) === '9:16', 'R71: the preview says FAN-MADE only for a video that lists fan-made facts'); }
    ok(safetyCheck(ug, t1, f1.captions).ok && !safetyCheck(ug, t1, { ...f1.captions, tiktok: 'The 43rd Games for kids, fan-made. Not affiliated.' }).ok && !safetyCheck(ug, t1, { ...f1.captions, youtube: { ...f1.captions.youtube, title: 'x'.repeat(101) } }).ok, 'safety check: passes with ticks; kid words and an over-long title stop it');
    ok(!safetyCheck(ug, { ...t1, year: 74 }, f1.captions).ok && !safetyCheck(ug, { ...t1, lengthSec: 58 }, f1.captions).ok, 'safety check: a told year and a video under a minute stop it');
    const band = d.finished.find(x => x.id === 'fin_hf_band'), sb = safetyCheck(hf, band, band.captions);
    ok(['sources', 'banned', 'ad-first'].every(id => sb.lines.find(l => l.id === id)?.ok === false) && sb.lines.some(l => l.id === 'ftc'), 'safety check (health): missing source, banned phrases and a missing "Ad:" stop the band video');
    ok(safetyCheck(hf, band, band.captions).note === '' && safetyCheck(hf, band, { ...band.captions, tiktok: 'Ad: try it #fitness' }).note !== '', 'no hashtags are required; hashtags only add a note');
    const tg = approveTargets(d, f1, now);
    ok(tg.length === 3 && tg.every(t => t.state === 'ready' && Date.parse(t.at) > now && Date.parse(t.at) < now + 4 * DAY) && approvalWords(d, f1, tg).includes('@untold.games.ex'), 'approveTargets: 3 accounts, 1 to 3 days ahead; the confirmation names every handle');
    { const al = approvalLines(d, f1, tg); ok(al.rows.length === 3 && al.rows.every(r => /^(YouTube|TikTok|Instagram) @\S+: /.test(r)) && /^(All times are |Times are )/.test(al.foot) && approvalWords(d, f1, tg) === [al.head, ...al.rows, al.foot].join('\n') && approvalLines(d, f1, []) === null, 'R72: the confirmation is one line per account, the time zone once'); }
    const ids = tg.map(t => t.account.id), sc = safetyCheck(ug, t1, f1.captions, { doc: d, accountIds: ids, now });
    const dFull = { ...d, posts: [...d.posts, ...[1, 2, 3].flatMap(k => ['09:10', '13:10', '17:10', '21:10', '23:10'].map(t => ({ id: `p_full${k}${t}`, accountId: ids[2], brandId: ug.id, at: C.zonedIso(C.ymdIn(ug.timeZone, now + k * DAY), t, ug.timeZone), state: 'planned' })))] };
    ok(sc.ok && sc.lines.find(l => l.id === 'caps')?.ok && sc.lines.find(l => l.id === 'only-brand')?.ok && approveTargets(dFull, f1, now)[2].state === 'full'
      && safetyCheck(ug, t1, f1.captions, { doc: dFull, accountIds: ids, now }).lines.find(l => l.id === 'caps')?.ok === false, 'safety check: caps and right brand only, read from the same rows as Where and when');
    ok(placeOf(d, '#/b/untold-games/tiktok').words === 'Untold Games (example) > TikTok > @untoldgames.ex' && placeOf(d, '#/brands').words === `All brands · ${d.accounts.length} accounts` && placeOf(d, '#/b/pocket-physics/instagram').words.endsWith('not added'), 'placeOf: "You are in" words');
    ok(switcherRows(d, { query: 'untoldgames' }).length === 1 && switcherRows(d, { filter: 'instagram' }).length === 2 && switcherRows(d, { filter: 'needs' }).length >= 2, 'switcher: search and filters');
    const dd = { ...d, ui: {} }, r1 = withRecent(dd, '#/b/home-fit'); dd.ui = { recentPlaces: r1 };
    ok(r1 && withRecent(dd, '#/b/home-fit') === null && withRecent(dd, '#/studio') === null && recentPlaces(dd)[0].brand.id === hf.id, 'recent places: newest first, only brand places');
    ok(healthOf(accountOn(d, hf.id, 'instagram')).word === 'Check' && healthOf({ ...ig, paused: { at: '', why: 'x' } }).word === 'Paused' && healthOf(null).word === 'Not added', 'healthOf: Check, Paused, Not added');
    ok(todayAll(d, now).cap === d.accounts.reduce((n, a) => n + todayOf(d, a, now).cap, 0) && waitingOf(d, ug.id).length === 1 && upcomingOf(d, ug.id, now).every(p => p.account.brandId === ug.id), 'todayAll sums todayOf; waitingOf and upcomingOf stay in their brand');
    { const pa = d.accounts.find(a => a.numbers?.viewsStart != null), b0 = brandById(d, pa.brandId), dp = { ...d, personalAccounts: [...(d.personalAccounts || []), { id: 'pp_sc', platform: pa.platform, handle: pa.handle }] };
      ok(shownNumbers(dp, pa) === null && shownNumbers(d, pa) === pa.numbers && (brandNumbers(dp, b0.id).viewsStart ?? 0) === (brandNumbers(d, b0.id).viewsStart ?? 0) - pa.numbers.viewsStart, 'R72: a personal-listed account shows no numbers and adds none to its brand');
      ok(removeWords(dp, pa).title.includes('on your personal list') && !removeWords(dp, pa).title.includes(pa.handle) && removeWords(d, pa).keep === 'Keep it', 'R72: remove words never name a personal handle; Keep it first'); }
    /* R73: the handle check (2), grammar (3), the can-post count (4), Today without personal accounts (5), excluded platforms (7) */
    ok(C.handleProblem('@your..personal.ig') === C.HANDLE_DOTS && C.handleProblem('your...personal.ig') === C.HANDLE_DOTS && C.normHandle('@your..personal.ig') === '@your.personal.ig'
      && personalBlocked(d, 'instagram', '@your..personal.ig') !== '' && personalBlocked(d, 'tiktok', 'your..personal.ig') !== '', 'R73: two full stops in a row are refused, and the guard treats them as a near-copy of the listed handle');
    ok(['your.personal.ig?x', 'name#tag', '@name?', '#name', '@your.personal.ig?igsh=x'].every(h => C.handleProblem(h) === C.HANDLE_ONLY)
      && ['https://www.instagram.com/your.personal.ig/?igsh=x', 'instagram.com/your.personal.ig?igsh=x#top', 'www.tiktok.com/@name?lang=en'].every(h => C.handleProblem(h) === ''), 'R73: plain text with ? or # is refused; only a link loses its ?query and #part');
    ok(C.andList(['a']) === 'a' && C.andList(['a', 'b']) === 'a and b' && C.andList(['a', 'b', 'c']) === 'a, b and c' && C.andList([]) === '' && C.aAn('Instagram') === 'an Instagram' && C.aAn('TikTok') === 'a TikTok' && C.aAn('YouTube') === 'a YouTube', 'R73: one list helper (“and”) and one a/an helper');
    { const w = C.migrate(JSON.parse(JSON.stringify(d))), u = brandBySlug(w, 'untold-games'), yt = accountOn(w, u.id, 'youtube'), tt = accountOn(w, u.id, 'tiktok');
      ok(accountCounts(w, u.id).words === '3 of 3 accounts can post' && accountCounts(w).can === w.accounts.length, 'R73: every account can post in the fresh demo');
      const t0 = todayAll(w, now), y0 = todayOf(w, yt, now), tc0 = todayOf(w, tt, now).cap;
      w.personalAccounts.push(C.personalAccount({ platform: 'youtube', handle: yt.handle })); C.guardAtLoad(w); tt.paused = { at: new Date(now).toISOString(), why: 'x' };
      const k = accountCounts(w, u.id);
      ok(k.can === 1 && k.words === '1 of 3 accounts can post; YouTube is on your personal list and TikTok is paused' && accountCounts(w).words.startsWith(`${w.accounts.length - 2} of ${w.accounts.length} accounts can post; 1 is on your personal list and 1 is paused`), `R73: accountCounts counts only accounts that can post (${k.words})`);
      const t1 = todayAll(w, now);
      ok(t1.posted === t0.posted - y0.posted && t1.cap === t0.cap - y0.cap - tc0, `R73: Today, all brands leaves the personal-list account out of the total and the posted count (${t1.posted} of ${t1.cap})`);
      const ig = accountOn(w, u.id, 'instagram'); ig.paused = null;
      ok(JSON.stringify(excludedPlatforms(w, u)) === '["youtube","tiktok"]' && excludedWhy(w, u, 'youtube') === 'on your personal list' && excludedWhy(w, u, 'tiktok') === 'paused', 'R73: excludedPlatforms and their reasons'); }
    { const w = C.migrate(JSON.parse(JSON.stringify(d))), h = brandBySlug(w, 'home-fit'), band = w.finished.find(x => x.id === 'fin_hf_band'), hig = accountOn(w, h.id, 'instagram');
      const adIg = (x) => safetyCheck(h, band, { ...band.captions, youtube: { ...band.captions.youtube, description: 'Ad: ' + band.captions.youtube.description }, tiktok: 'Ad: ' + band.captions.tiktok, instagram: x }, { doc: w }).lines.find(l => l.id === 'ad-first');
      const before = adIg('no ad here');
      w.personalAccounts.push(C.personalAccount({ platform: 'instagram', handle: hig.handle })); C.guardAtLoad(w);
      const after = adIg('no ad here'), al = approvalLines(w, band, approveTargets(w, band, now).filter(t => t.state === 'ready'));
      ok(before.ok === false && /Instagram/.test(before.fix) && after.ok === true && !/Instagram/.test(after.words) && !safetyCheck(h, band, band.captions, { doc: w }).lines.some(l => (l.fields || []).includes('instagram')), 'R73: the safety check ignores an excluded platform (no “Start the Instagram caption with Ad:”)');
      ok(al && al.skipped.includes('Not sent to Instagram: on your personal list') && approvalWords(w, band, approveTargets(w, band, now).filter(t => t.state === 'ready')).includes('Not sent to Instagram: on your personal list') && !JSON.stringify(al).includes(hig.handle), 'R73: the confirmation names the excluded account without its handle'); }
    { const ny = needsYou(d, now); ok(needsShareWords(ny) === `${ny.count - ny.unassigned.length} of them for your brands and ${ny.unassigned.length} finished video with no brand yet`, 'R73: Overview’s split of the Needs you count is needsYou’s'); }
    ok(withRecent({ ...d, ui: {} }, '#/b/home-fit?approved=x')?.[0] === '#/b/home-fit' && slotsProblem(ig, ['08:30']) === SLOTS_EARLY && /your time/.test(quietWords(hf)) && /time; a time inside your quiet hours is refused/.test(quietWords(hf)), 'R73: a ?note is not a place; post times and quiet hours are worded apart');
    { const pa = d.accounts.find(a => !a.fromConnection), w = { ...d, posts: [...d.posts, { id: 'p_rm', accountId: pa.id, state: 'planned', at: new Date(now + DAY).toISOString() }] }, rw = removeWords(w, pa);
      ok(rw.planned >= 1 && /cancelled with it/.test(rw.body) && /^Remove it and cancel/.test(rw.ok) && rw.refuse === '' && removeWords(d, accountOn(d, pp.id, 'youtube')).refuse.includes('Settings > Connections'), 'R73: remove words say the planned posts are cancelled; a connection account is refused'); }
    ok(googleGroups(d)[0].brands.length === 3 && !googleGroups(d)[0].over, 'Google login groups');
    ok(captionCounts({ youtube: { title: 'é'.repeat(100) } }).youtubeTitle.over === false && captionCounts({ tiktok: 'x'.repeat(2201) }).tiktok.over, 'caption counters');
    ok(tzWords('America/New_York') === 'New York time' && whenWords('2026-12-13T17:00:00Z', 'UTC').startsWith(dayWords('2026-12-13T17:00:00Z', 'UTC')) && whenWords('2026-12-13T17:00:00Z', 'UTC').endsWith(clockWords('2026-12-13T17:00:00Z', 'UTC')) && hmWords('17:00') === clockWords('2026-12-13T17:00:00Z', 'UTC'), 'time words: one format (day, then clock), as ui.js when()');
    ok(ordinal(43) === '43rd' && ordinal(11) === '11th' && ordinal(22) === '22nd' && ordinal(71) === '71st' && ordinal(112) === '112th', 'ordinal words (the 43rd Games)');
    const z = C.zonedIso('2026-07-01', '09:30', 'America/New_York'), zw = C.zonedIso('2026-12-01', '09:30', 'America/New_York');
    ok(z === '2026-07-01T13:30:00.000Z' && zw === '2026-12-01T14:30:00.000Z' && C.hmIn('America/New_York', z) === '09:30', 'zonedIso: summer and winter time');
  } catch (e) { fail.push('brands self check stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
