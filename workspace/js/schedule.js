/* Tubeline workspace: planning and posting by hand (Wave 9). docs/WAVE9-BRIEF.md decides every word on screen.
 * The ONE place that decides each fact about weekday patterns, the times an account posts on a day, his quiet hours (midnight to
 * 9:00 on HIS phone's clock), the 2-hour gap, Plan the next 3 days, moving a post, a post's state and words, Today, the Calendar, the
 * phone hand-off card, the link check and the Mac's copy of a posted video. Every screen renders from these functions; none of them
 * writes data (store.ACTIONS change it, asking these same functions). Pure: (doc, ..., now) in, plain values out.
 * Nothing here posts, uploads, connects or fetches anything: he posts by hand; the link check only reads the text he pasted.
 * Never use an import while this file loads (brands.js imports this file too): only inside functions.
 */
import { QUIET, MIN_GAP_MIN, MODE, hhmm, ymdIn, zonedIso, hmIn, normHandle } from './contracts.js';
import {
  brandById, accountById, accountsOf, ACCOUNT_NAME, isPersonalClash, canPost, capToday, slotsOf, clockWords, dayWords, whenWords, tzWords, tzShort, hmWords, aiLabelWords,
  postStateIn, POST_WORDS, NEED_GROUPS, DUE_FOR_MIN, accountLabel, shownHandle, handleWords, needsYou, growthOrder, PLAN_DAYS, PERSONAL_RESUME, pausedWhy
} from './brands.js';

const DAY = 864e5;
/** Monday first: account.pattern[0] is Monday (docs/WAVE9-BRIEF.md A1). */
export const WEEKDAYS = Object.freeze(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
export const WEEKDAYS_SHORT = Object.freeze(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
/** A post moves in steps of this many minutes (Calendar: arrow keys move one step to the next allowed time). */
export const STEP_MIN = 15;
/** The Calendar's days: today and 1 to 3 days ahead. */
export const CAL_DAYS = Object.freeze({ from: 0, to: 3 });
/** The words for the gap (MIN_GAP_MIN): the same in every sentence. */
export const GAP_WORDS = '2 hours';
const APP = Object.freeze({ youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' });

/* ---------- days, clocks, quiet hours ---------- */
/** 'YYYY-MM-DD' -> 0 (Monday) .. 6 (Sunday). */
export function weekdayOf(ymd) { const [y, m, d] = String(ymd).split('-').map(Number); return (new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay() + 6) % 7; }
const toMin = (hm) => { const t = hhmm(hm); return t ? +t.slice(0, 2) * 60 + +t.slice(3) : 0; };
const fromMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const addDays = (ymd, n) => { const [y, m, d] = String(ymd).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
/** R80 (owner, 13 Dec 2026): his phone's clock is Central time unless he picks another one in Settings > Accounts. */
export const PHONE_TZ_DEFAULT = 'America/Chicago';
/** The time zone of HIS phone's clock (Settings > Accounts; Central time, PHONE_TZ_DEFAULT, until he sets it). */
export function phoneTz(doc) { return doc?.schedule?.phoneTz || PHONE_TZ_DEFAULT; }
/** Is moment iso inside his quiet hours (00:00 to 09:00 on his phone's clock)? */
export function inQuiet(doc, iso) { const hm = hmIn(phoneTz(doc), iso); return hm >= QUIET.from && hm < QUIET.to; }
/** Do the brand's clock and his phone's clock say the same time at this moment? */
const sameClock = (doc, b, iso) => hmIn(b?.timeZone, iso) === hmIn(phoneTz(doc), iso);
/** The one sentence about quiet hours (Today, Calendar, account page, Settings). */
export function quietHours(doc) {
  return { from: QUIET.from, to: QUIET.to, fromMin: toMin(QUIET.from), toMin: toMin(QUIET.to), tz: phoneTz(doc),
    words: `Quiet hours: midnight to 9:00 on your phone’s clock (${tzWords(phoneTz(doc))}). Nothing is planned then, and reminders never buzz then.` };
}
/** Is the brand's date at this moment another day than his phone's date? */
const otherDay = (doc, b, iso) => ymdIn(b?.timeZone, Date.parse(iso)) !== ymdIn(phoneTz(doc), Date.parse(iso));
const wday = (iso, tz) => WEEKDAYS_SHORT[weekdayOf(ymdIn(tz, Date.parse(iso)))];
/** A post time in the brand's time zone, with his phone's time when the clocks differ: "10:30 AM New York time (9:30 AM your time)".
 *  When the two clocks are on different days, both say their weekday: "Sat 7:00 PM New York time (Sun 12:00 AM your time)". */
export function timeWords(doc, b, iso) {
  const day = otherDay(doc, b, iso), tz = b?.timeZone, ptz = phoneTz(doc);
  const t = `${day ? `${wday(iso, tz)} ` : ''}${clockWords(iso, tz)} ${tzWords(tz)}`;
  return sameClock(doc, b, iso) ? t : `${t} (${day ? `${wday(iso, ptz)} ` : ''}${clockWords(iso, ptz)} your time)`;
}
/** R80: a post's date and time in one phrase, the weekday said once: "Sat, Dec 12, 8:00 PM Chicago time (2:00 AM your time)" (timeWords
 *  adds the weekdays when the two clocks are on different days; after the date the brand's weekday would repeat it, reviewers R79). */
export function dateTimeWords(doc, b, iso) {
  const tw = timeWords(doc, b, iso).replace(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) /, '');
  return `${dayWords(iso, b?.timeZone)}, ${tw}`;
}
/** R85 (reviewers R84: no bracket inside a bracket): dateTimeWords for use inside brackets or after a title: "Sun, Dec 13, 8:00 PM Chicago
 *  time, which is Mon 2:00 AM on your phone" (no brackets at all; his time only when the clocks differ). */
export function dateTimeFlat(doc, b, iso) {
  const tz = b?.timeZone, ptz = phoneTz(doc), head = `${dayWords(iso, tz)}, ${clockWords(iso, tz)} ${tzWords(tz)}`;
  if (sameClock(doc, b, iso) && !otherDay(doc, b, iso)) return head;
  return `${head}, which is ${otherDay(doc, b, iso) ? `${wday(iso, ptz)} ` : ''}${clockWords(iso, ptz)} on your phone`;
}
/** R83: the brand's "today" said so it can't contradict a page headed with his phone's day: "today" while the brand's date and his
 *  phone's date are the same, else the brand's date and clock: "on Sun, Dec 13, Chicago time" (short: "on Sun (Chicago time)"). */
export function brandToday(doc, b, now = Date.now(), short = false) {
  const tz = b?.timeZone, iso = new Date(now).toISOString();
  if (ymdIn(tz, now) === ymdIn(phoneTz(doc), now)) return 'today';
  return short ? `on ${WEEKDAYS_SHORT[weekdayOf(ymdIn(tz, now))]} (${tzWords(tz)})` : `on ${dayWords(iso, tz)}, ${tzWords(tz)}`;
}
/** R85 (reviewers R84: Brands home said "posted so far today" for the brands' Sunday under a page headed Monday): the brands' day as one
 *  phrase for a line that adds up every brand: "today" while each brand's date is his phone's date, else the brands' date, "on Sun,
 *  Dec 13 on the brands’ clocks", or, when the brands are on different dates, "on each brand’s own day (Sun, Dec 13 or Mon, Dec 14)". */
export function brandsDayRef(doc, now = Date.now()) {
  const pd = ymdIn(phoneTz(doc), now), used = (doc?.brands || []).filter(b => (doc?.accounts || []).some(a => a.brandId === b.id));
  const ymds = [...new Set(used.map(b => ymdIn(b.timeZone, now)))].sort();
  if (!ymds.length || ymds.every(y => y === pd)) return { today: true, words: 'today', ymds };
  const names = ymds.map(y => dayWords(zonedIso(y, '12:00', 'UTC'), 'UTC'));
  return { today: false, ymds, words: ymds.length === 1 ? `on ${names[0]} on the brands’ clocks` : `on each brand’s own day (${names.join(' or ')})` };
}
/** R76: the day of a moment on HIS phone, said the same everywhere (a post's reminder, the reminder sample, "Post it now anyway?"):
 *  "today", "tomorrow (Sun)" or "Mon". */
export function phoneDay(doc, iso, now = Date.now()) {
  const ptz = phoneTz(doc), d = ymdIn(ptz, Date.parse(iso)), t = ymdIn(ptz, now), wd = WEEKDAYS_SHORT[weekdayOf(d)];
  return d === t ? 'today' : d === addDays(t, 1) ? `tomorrow (${wd})` : wd;
}
/** R82: the weekday of a moment on HIS phone, to put before a clock time inside brackets: '' when it is today, else "Mon ". */
const phoneWd = (doc, iso, now = Date.now()) => { const d = phoneDay(doc, iso, now); return d === 'today' ? '' : `${d.replace(/^tomorrow \((\w+)\)$/, '$1')} `; };
/** The words on a post's block on the Calendar, whose hour axis is HIS phone's clock: his phone's time first (it matches the column
 *  the block sits in), then the brand's time when the clocks differ, with the brand's weekday when the brand's date is not the day
 *  shown: {phone: "6:00 PM", brand: "7:00 PM NY" | "Sat 7:00 PM NY" | '', text: "6:00 PM · 7:00 PM NY"}. Every block, free time and
 *  dialog on the Calendar uses this, so a block never shows a time that disagrees with its column or its day. */
export function chipWords(doc, b, iso) {
  const phone = clockWords(iso, phoneTz(doc));
  if (sameClock(doc, b, iso) && !otherDay(doc, b, iso)) return { phone, brand: '', text: phone };
  const brand = `${otherDay(doc, b, iso) ? `${wday(iso, b?.timeZone)} ` : ''}${clockWords(iso, b?.timeZone)} ${tzShort(b?.timeZone)}`;
  return { phone, brand, text: `${phone} · ${brand}` };
}

/* ---------- a post time against his quiet hours (R76: the limit is HIS phone's clock, never the brand's) ---------- */
/** The brand times on day ymd (brand's calendar) that are outside his quiet hours, as the longest run of STEP_MIN steps:
 *  {from, to} (HH:MM brand time, `to` the last allowed step) or null when none is. */
function openRun(doc, b, ymd) {
  let best = null, cur = null;
  for (let m = 0; m < 24 * 60; m += STEP_MIN) {
    if (!inQuiet(doc, zonedIso(ymd, fromMin(m), b?.timeZone))) { cur = cur ? { ...cur, to: m } : { from: m, to: m }; if (!best || cur.to - cur.from > best.to - best.from) best = cur; }
    else cur = null;
  }
  return best && { from: fromMin(best.from), to: fromMin(best.to) };
}
/** One post time (brand time HH:MM) on the brand's day ymd against his quiet hours: {quiet, words}. The ONE sentence the account
 *  page's refusals (acceptSlots, lockSlots), its amber lines and the Calendar's reasons use:
 *  "9:30 AM New York time is 8:30 AM on your phone, inside your quiet hours. Pick 10:00 AM New York time or later." */
export function slotQuiet(doc, b, time, ymd) {
  const t = hhmm(time); if (!t || !b) return { quiet: false, words: '' };
  const at = zonedIso(ymd, t, b.timeZone); if (!inQuiet(doc, at)) return { quiet: false, words: '' };
  const run = openRun(doc, b, ymd), z = tzWords(b.timeZone);
  const pick = !run ? 'No time that day is outside them, so change your phone’s clock in Settings first.'
    : run.to === fromMin(24 * 60 - STEP_MIN) ? `Pick ${hmWords(run.from)} ${z} or later.` : `Pick a time from ${hmWords(run.from)} to ${hmWords(run.to)} ${z}.`;
  /* R82 (reviewers R81): when his phone is already on the next day (or still on the day before), say so */
  const pd = ymdIn(phoneTz(doc), Date.parse(at)), side = pd === ymd ? '' : pd > ymd ? ' the next day' : ' the day before';
  return { quiet: true, at, words: `${hmWords(t)} ${z} is ${clockWords(at, phoneTz(doc))}${side} on your phone, inside your quiet hours. ${pick}` };
}
/** Why a set of post times can't be fixed because one is inside his quiet hours ('' = none is), on the brand's next days (today to
 *  PLAN_DAYS.to, so a clock change between them is caught too). brands.slotsProblem(a, times, doc) asks this. */
export function slotsQuietProblem(doc, a, times, now = Date.now()) {
  const b = brandById(doc, a?.brandId); if (!b) return '';
  for (let d = 0; d <= PLAN_DAYS.to; d++) for (const t of (times || []).map(hhmm).filter(Boolean)) { const q = slotQuiet(doc, b, t, ymdIn(b.timeZone, now + d * DAY)); if (q.quiet) return q.words; }
  return '';
}

/* ---------- weekday pattern and the day's times ---------- */
/** The most posts a weekday may ask for: his number (capPerDay), and no more than the account's post times. */
export const dayMax = (a) => Math.min(a?.capPerDay || 0, slotsOf(a).times.length);
/** The numbers the pattern editor offers for each weekday: 0 up to dayMax(a), and never fewer than 0 to 3 (the usual top number), so a
 *  number above his can be picked and setWeekdayPattern refuses it with its own sentence (docs/WAVE9-BRIEF.md D8). */
export const PATTERN_OFFER_MIN = 3;
export const patternChoices = (a) => Array.from({ length: Math.max(dayMax(a), PATTERN_OFFER_MIN) + 1 }, (_, n) => n);
/** An account's weekday pattern as screens show it: {custom, days: [{name, short, n, max}], words}. */
export function weekdayPattern(a) {
  const max = dayMax(a), custom = Array.isArray(a?.pattern);
  const days = WEEKDAYS.map((name, i) => ({ name, short: WEEKDAYS_SHORT[i], n: custom ? Math.min(a.pattern[i], a.capPerDay) : a?.capPerDay || 0, max }));
  return { custom, days, max, words: custom ? `Your pattern: ${days.map(d => `${d.short} ${d.n}`).join(', ')}` : `The same every day: your number, ${a?.capPerDay || 0} a day` };
}
/** Why a weekday pattern can't be saved ('' = it can). pattern: 7 numbers, Monday first, or null (his number every day). */
export function patternProblem(a, pattern) {
  if (!a) return 'That account is no longer in the workspace.';
  if (pattern == null) return '';
  if (!Array.isArray(pattern) || pattern.length !== 7) return 'Give a number for each day, Monday to Sunday.';
  for (let i = 0; i < 7; i++) {
    const v = Number(pattern[i]);
    if (!Number.isInteger(v) || v < 0) return `${WEEKDAYS[i]}: give a whole number, 0 or more.`;
    if (v > a.capPerDay) return `${WEEKDAYS[i]}: ${v} is more than this account’s number (${a.capPerDay} a day).`;
    if (v > slotsOf(a).times.length) return `${WEEKDAYS[i]}: ${v} posts need ${v} post times, and this account has ${slotsOf(a).times.length}. Add a time first.`;
  }
  if (pattern.every(v => Number(v) === 0)) return 'At least one day needs a post. To stop this account, pause it instead.';
  return '';
}
/** The times an account posts on the brand's calendar day ymd: {ymd, cap, want, free, why, note, slots: [{time, at}], dropped: [{time,
 *  at, why}]}. cap (= want) = the day's number: weekday pattern, new-account ramp, paused = 0 (R78: his quiet hours never lower it).
 *  slots = the times Tubeline plans that day (free of them: no more than cap, none in his quiet hours on his phone's clock: those are
 *  dropped with the reason (slotQuiet), and `note` says so). The times used are spread over the day. A personal-list or paused account
 *  gets none. */
export function slotsForDay(doc, a, ymd) {
  const b = brandById(doc, a?.brandId), none = (why) => ({ ymd, cap: 0, want: 0, why, slots: [], dropped: [] });
  if (!a || !b) return none('No account');
  if (isPersonalClash(doc, a)) return none('On your personal list: nothing is planned for it now');
  if (a.paused) return none(`Paused: ${pausedWhy(doc, a)}`);
  const tz = b.timeZone, noon = Date.parse(zonedIso(ymd, '12:00', tz)), c0 = capToday(a, noon, tz), ok = [], dropped = [], times = slotsOf(a, noon).times;
  /* never more than the account has post times (the pattern editor refuses more: patternProblem) */
  const c = c0.cap > times.length ? { cap: times.length, why: `${c0.why}, but it has only ${times.length} post ${times.length === 1 ? 'time' : 'times'}` } : c0;
  for (const time of times) {
    const at = zonedIso(ymd, time, tz);
    const q = slotQuiet(doc, b, time, ymd);
    if (q.quiet) dropped.push({ time, at, why: `Not used: ${q.words}` });   /* R82: a sentence that stands alone */
    else ok.push({ time, at });
  }
  /* R78: the day's number is his number for that day (pattern, ramp). His quiet hours only take away FREE times to plan in (a fixed
   * time inside them is not offered); they never lower the day's number, so a post he puts up by hand outside them still counts as
   * one of the day's posts and never makes the day "over" (owner's honesty rule). `free` is how many of its times can be planned. */
  const n = Math.min(c.cap, ok.length), slots = n >= ok.length ? ok : n <= 0 ? [] : n === 1 ? [ok[0]] : Array.from({ length: n }, (_, i) => ok[Math.round(i * (ok.length - 1) / (n - 1))]);
  const lost = c.cap > ok.length ? c.cap - ok.length : 0;
  return { ymd, cap: c.cap, want: c.cap, free: n, why: c.why, slots, dropped,
    note: lost ? `${lost === 1 ? 'One of its post times falls' : `${lost} of its post times fall`} in your quiet hours that day, so Tubeline plans ${n === 0 ? 'no time' : `only ${n} ${n === 1 ? 'time' : 'times'}`} there. A post you put up by hand outside your quiet hours still counts.` : '' };
}
/** Accepted times that fall in his quiet hours on a typical day (today), for the account page: [{time, why}]. */
export function quietClash(doc, a, now = Date.now()) {
  const b = brandById(doc, a?.brandId); if (!b) return [];
  return slotsForDay(doc, { ...a, paused: null, pattern: null, ramp: { ...a.ramp, startedAt: null } }, ymdIn(b.timeZone, now)).dropped.map(d => ({ time: d.time, why: d.why }));
}

/* ---------- the gap, free times, planning ---------- */
/** R77: the free times of an account on the brand's day ymd that can still be used (no video yet): still to come at `now`, keeping
 *  the gap from every post it holds, and only while the day is under its number. The Calendar's dashed "Free" blocks and the "of N"
 *  on Brands home both read this, so a free time that has passed is never counted. [{time, at}] */
export function openTimes(doc, a, ymd, now = Date.now()) {
  const b = brandById(doc, a?.brandId); if (!b) return [];
  const sl = slotsForDay(doc, a, ymd), out = [];
  let held = holding(doc, a, now).filter(p => ymdIn(b.timeZone, Date.parse(p.at)) === ymd).length;
  for (const s of sl.slots) { if (held >= sl.cap) break; if (Date.parse(s.at) > now && !gapProblem(doc, a, s.at, '', now)) { out.push(s); held++; } }
  return out;
}
/** Posts that hold a time on an account: planned, posted, failed, and suggested ones still to come (never skipped ones). */
export function holding(doc, a, now = Date.now(), ignoreId = '') {
  /* R77: a suggested time now inside his quiet hours (his phone's clock changed) holds nothing: approving never uses it */
  return (doc?.posts || []).filter(p => p.accountId === a?.id && p.id !== ignoreId && (['planned', 'posted', 'by-hand', 'failed'].includes(p.state) || (p.state === 'pencil' && Date.parse(p.at) > now && !inQuiet(doc, p.at))));
}
/** Why a post can't be at `at` on this account because of the gap ('' = it can): at least 2 hours from every other post it holds. */
export function gapProblem(doc, a, at, ignoreId = '', now = Date.now()) {
  const t = Date.parse(at), q = holding(doc, a, now, ignoreId).find(p => Math.abs(Date.parse(p.at) - t) < MIN_GAP_MIN * 60e3);
  if (!q) return '';
  const b = brandById(doc, a.brandId);
  /* R86 (reviewers R86: the brand's time with no zone, next to blocks that show his time first): timeWords, the zone named and his time
   * in brackets when the clocks differ */
  return `Keep at least ${GAP_WORDS} between two posts on ${accountLabel(doc, a)}: “${q.title}” is at ${timeWords(doc, b, q.at)}.`;
}
export const gapOk = (doc, a, at, ignoreId = '', now = Date.now()) => !gapProblem(doc, a, at, ignoreId, now);

/* ---------- R78: the ONE count of an account's day against its number ---------- */
/** Why the day's number is what it is, in a few words: "your pattern for Sundays", "new account, week 1: 1 a day", "your number". */
function capReason(a, sd, ymd) {
  const w = String(sd?.why || '');
  if (/^New account/.test(w)) return w[0].toLowerCase() + w.slice(1);
  if (Array.isArray(a?.pattern) && /\(your pattern\)/.test(w)) return `your pattern for ${WEEKDAYS[weekdayOf(ymd)]}s`;
  return 'your number';
}
/** R78: an account's posts on the BRAND's calendar day ymd, counted against that day's number. The one answer Today, the hand-off
 *  card, the Calendar, the account and brand pages, Brands home, the switcher and RICHARD give, so no two screens count a day
 *  differently.
 *  - posted: posts that went up that day (never "planned", never "over": what went up is history).
 *  - live: posts still to post that day, in time order (planned, due, missed on that day, failed), outside his quiet hours. A missed
 *    post of an EARLIER day is not on that day any more: posting it now puts it on today (nowClash counts it there).
 *  - quiet: planned posts still to come whose time is in his quiet hours. They never count against a post that can go up: they take
 *    only the room the live posts leave (quietKeep: he is told to move or skip them); R79: the ones beyond it are over, like any other.
 *  - keep / over: the first live posts that fit the number left after the posted ones (keep), and the rest (over: the latest ones,
 *    with the quiet ones that do not fit either), which every screen tells him to skip. A paused or personal-list account has none (its posts are held).
 *  - counted: posted + keep (what uses the day's number). pencils: suggested times still to come, outside his quiet hours.
 *  Words: `allows` ("today allows no posts on Instagram @x (your pattern for Sundays)"), `overWords` (names the posts to skip),
 *  `overShort` ("1 over today's number (0): skip it", Brands home and the switcher), `postWords` (one over post's own sentence). */
export function dayCount(doc, a, ymd, now = Date.now()) {
  const b = brandById(doc, a?.brandId), sd = slotsForDay(doc, a, ymd), tz = b?.timeZone, by = (x, y) => String(x.at).localeCompare(String(y.at));
  const mine = !b ? [] : (doc?.posts || []).filter(p => p.accountId === a.id && ymdIn(tz, Date.parse(p.at)) === ymd).sort(by);
  const today = b ? ymdIn(tz, now) : '', isToday = ymd === today, held = !a || !b || !!a.paused || isPersonalClash(doc, a);
  const posted = mine.filter(p => p.state === 'posted' || p.state === 'by-hand');
  const pending = held ? [] : mine.filter(p => p.state === 'planned' || p.state === 'failed');
  const quiet = pending.filter(p => p.state === 'planned' && Date.parse(p.at) > now && inQuiet(doc, p.at));
  const live = ymd < today ? [] : pending.filter(p => !quiet.includes(p));
  /* R79: a planned post in his quiet hours is still one of its day's posts when the day has no room for it: then it is over the
   * number like any other (the same "skip it" on every screen, whatever his phone's clock). Posts that can go up keep the room first;
   * quiet posts take what is left (quietKeep: told to move or skip), and the rest of them are over. */
  const room = Math.max(0, sd.cap - posted.length), keep = live.slice(0, room), left = Math.max(0, room - live.length);
  const quietKeep = quiet.slice(0, left), over = [...live.slice(room), ...quiet.slice(left)].sort(by);
  const pencils = held ? [] : mine.filter(p => p.state === 'pencil' && Date.parse(p.at) > now && !inQuiet(doc, p.at));
  /* R81: suggested times still to come that are in his quiet hours: they never count (approving uses another time), but the Calendar
   * draws them, so its row words name them */
  const quietPencils = held ? [] : mine.filter(p => p.state === 'pencil' && Date.parse(p.at) > now && inQuiet(doc, p.at));
  /* R83 (reviewers R82): the brand's "today" is called today only while it is his phone's day too; else its date (brandToday) */
  const td = isToday && b ? brandToday(doc, b, now) : 'today', bT = td === 'today', bName = bT ? '' : td.replace(/^on /, '');
  const label = a ? accountLabel(doc, a) : '', dayRef = isToday ? (bT ? 'today' : bName) : 'this day', n = sd.cap;
  const allowsN = `${dayRef} allows ${n === 0 ? 'no posts' : `${n} ${n === 1 ? 'post' : 'posts'}`}`, tail = ` (${capReason(a, sd, ymd)})${posted.length ? `, and ${posted.length} already went up` : ''}`;
  const numRef = isToday ? (bT ? 'today’s' : 'that day’s') : 'this day’s';
  const allows = `${allowsN} on ${label}${tail}`, ref = `Over ${numRef} number`;
  const named = over.map(p => `“${p.title}” (${clockWords(p.at, tz)})`).join(', ');
  return { ymd, isToday, cap: n, why: sd.why, posted, live, quiet, quietKeep, keep, over, overIds: over.map(p => p.id), counted: [...posted, ...keep], pencils, quietPencils, mine, allows,
    overWords: over.length ? `Over ${numRef} number: ${allows}. Skip ${named}.` : '',
    overShort: over.length ? `${over.length} over ${numRef} number (${n}): skip ${over.length === 1 ? 'it' : 'them'}` : '',
    postWords: over.length ? `${ref}: ${allows}. Skip it.` : '', itemWords: over.length ? `${ref}: ${allowsN}${tail}. Skip it.` : '' };
}
/** R78: the day already has as many posts as its number (posted plus the ones still to post that fit). */
const dayFull = (doc, a, ymd, now) => { const dc = dayCount(doc, a, ymd, now); return dc.counted.length >= dc.cap; };
/** R78: the dayCount of a post's own day when that post is one of its day's over posts, else null. */
export function overOf(doc, p, now = Date.now()) {
  const a = accountById(doc, p?.accountId), b = brandById(doc, a?.brandId); if (!a || !b || p.state !== 'planned') return null;
  const dc = dayCount(doc, a, ymdIn(b.timeZone, Date.parse(p.at)), now);
  return dc.overIds.includes(p.id) ? dc : null;
}
/** The next free time of an account 1 to 3 days ahead (brands.nextSlot and approveTargets ask this): a time Plan the next 3 days kept
 *  for this video (finishedId) first; else the first of the day's times (slotsForDay) that is still to come, not held, and keeps the
 *  gap, on a day still under its number. taken: times already given out in the same decision. {at, pencilId?} or null; with a kept time
 *  that can no longer be used, {at (the next allowed time, or null when none is free), keptAt, keptWhy}. */
export function freeSlot(doc, a, now = Date.now(), { taken = [], finishedId = '', ignoreId = '', fromDay = PLAN_DAYS.from, avoid = [], rescue, pmoves } = {}) {
  const b = brandById(doc, a?.brandId); if (!b || !canPost(doc, a)) return null;
  /* R87 (reviewers R87: two waiting videos whose suggested times fell in his quiet hours were BOTH promised "Wed, 12:00 PM", and the
   * Calendar drew that time as Free): the replacement times are handed out once, one video at a time (pencilMoves, oldest video first).
   * A video whose kept time can't be used gets ITS replacement; any other question (another video, a video with no kept time) treats
   * those replacement times as taken. pmoves: false inside pencilMoves and rescueMoves themselves. */
  if (pmoves !== false) {
    const pm = pencilMoves(doc, now), own = finishedId ? pm.get(`${finishedId}|${a.id}`) : null;
    if (own) return { ...own };
    const resv = [...pm.entries()].filter(([k, o]) => o.at && o.accountId === a.id && !k.startsWith(`${finishedId}|`)).map(([, o]) => o.at);
    if (resv.length) taken = [...taken, ...resv];
  }
  /* R80 (reviewers R80: Plan the next 3 days gave a suggested time to the time the Calendar shows as "Kept" for a missed post): the times
   * rescueMoves offers real posts that need a new time are taken here, before any suggested time. rescue: the map to use (planNextDays
   * passes the one it worked out before its suggestions), or false inside rescueMoves itself. A missed or over post's offer holds its
   * time like a post; a quiet post's new time (it already counts on that day) only keeps the gap. */
  const rescued = [];
  if (rescue !== false) {
    const rm = rescue instanceof Map ? rescue : rescueMoves(doc, now), mineIds = new Set((doc?.posts || []).filter(p => p.accountId === a.id).map(p => p.id));
    for (const [id, o] of rm) if (id !== ignoreId && mineIds.has(id)) { rescued.push(o.at); if (o.kind === 'quiet') avoid = [...avoid, o.at]; else taken = [...taken, o.at]; }
  }
  /* R77: a kept time is used only while it is still allowed NOW: not in his quiet hours on his phone's CURRENT clock (he may have
   * changed it since), keeping the gap, on a day still under its number. Else the next allowed time, with the kept one as keptAt and
   * why it was not used, so the Approve screen and its dialog say so. */
  const tz = b.timeZone, mine = finishedId ? (doc.posts || []).find(p => p.accountId === a.id && p.finishedId === finishedId && p.state === 'pencil' && Date.parse(p.at) > now) : null;
  /* R80: ignoreId = the post being placed (a missed or over post looking for the next free time: its own old time holds nothing);
   * fromDay 0 = today too; avoid = times kept for other posts that only need the gap kept from them (a quiet-hours post's new time
   * on the same day: it already counts on that day) */
  const others = holding(doc, a, now, ignoreId).filter(p => !mine || p.id !== mine.id);
  if (mine) {
    const why = rescued.some(x => Math.abs(Date.parse(x) - Date.parse(mine.at)) < MIN_GAP_MIN * 60e3) ? 'that time is now kept for a post that was missed or had to move' : keptProblem(doc, a, mine, others, taken, now);
    if (!why) return { at: mine.at, pencilId: mine.id };
    /* R81 (reviewers R80: with nothing else free, Approve said only "No free time" and lost why the kept time was dropped): the kept
     * time and why are returned even when no other time is free ({at: null, keptAt, keptWhy}) */
    const next = freeFrom(doc, a, now, others, taken, tz, fromDay, avoid); return { ...(next || { at: null }), keptAt: mine.at, keptWhy: why };
  }
  return freeFrom(doc, a, now, others, taken, tz, fromDay, avoid);
}
/** Why a kept (suggested) time can no longer be used ('' = it can): his quiet hours on his phone's current clock, the gap, the day's
 *  number. The words name the kept time the way the Calendar does. */
function keptProblem(doc, a, pen, others, taken = [], now = Date.now()) {
  const b = brandById(doc, a?.brandId), tz = b?.timeZone, t = Date.parse(pen.at);
  if (inQuiet(doc, pen.at)) return `it is in your quiet hours now (${phoneWd(doc, pen.at, now)}${clockWords(pen.at, phoneTz(doc))} on your phone)`;
  const all = [...others.map(p => p.at), ...taken], ymd = ymdIn(tz, t);
  if (all.some(x => Math.abs(Date.parse(x) - t) < MIN_GAP_MIN * 60e3)) return `it is now less than ${GAP_WORDS} from another post on that account`;
  if (all.filter(x => ymdIn(tz, Date.parse(x)) === ymd).length + 1 > slotsForDay(doc, a, ymd).cap) return 'that day is now full on that account';
  return '';
}
function freeFrom(doc, a, now, others, taken, tz, from = PLAN_DAYS.from, avoid = []) {
  for (let d = from; d <= PLAN_DAYS.to; d++) {
    const ymd = ymdIn(tz, now + d * DAY), sl = slotsForDay(doc, a, ymd);
    const held = [...others.map(p => p.at), ...taken].filter(x => ymdIn(tz, Date.parse(x)) === ymd);
    if (held.length >= sl.cap) continue;
    const near = [...held, ...avoid];
    for (const s of sl.slots) {
      if (Date.parse(s.at) <= now || near.some(x => Math.abs(Date.parse(x) - Date.parse(s.at)) < MIN_GAP_MIN * 60e3)) continue;
      return { at: s.at };
    }
  }
  return null;
}
/* ---------- R80: the one offer of a new time for each post that needs one ---------- */
/** R80 (owner, 13 Dec 2026): a missed post moves to the next free time (he presses Move; nothing moves by itself), a post over its day's
 *  number can move to a free day, and a planned post in his quiet hours to the allowed time quietFix names. Every screen (Today's rows,
 *  Needs you, the hand-off card, the Calendar dialog) reads THIS map, and store.ACTIONS.moveToOffered moves a post only to the time it
 *  holds, so two posts are never offered the same free time: the times are handed out one post at a time and each one given out is
 *  taken (reviewers R79: a missed Saturday post told "post now" and a quiet-hours post told "move to 5:45 PM" for the same last place
 *  of the day). Order: quiet-hours posts first (they are already on that day and keep its room), then missed and over posts, oldest
 *  first. Map(postId -> {kind: 'quiet' | 'missed' | 'over', at, words}); a post with no free time in the next 3 days has no entry. */
const rescueCache = { key: '', map: null };
const planKey = (doc, now) => { const minute = Math.floor(now / 60e3), posts = (doc?.posts || []).filter(p => p.state === 'planned' || p.state === 'pencil' || p.state === 'posted' || p.state === 'by-hand');
  return [minute, phoneTz(doc), (doc?.personalAccounts || []).map(p => p.handle).join(), (doc?.accounts || []).map(a => JSON.stringify([a.id, a.capPerDay, a.pattern, a.slots?.times, a.paused, a.ramp?.startedAt, a.brandId])).join(),
    (doc?.brands || []).map(b => b.id + b.timeZone).join(), posts.map(p => p.id + p.at + p.state + (p.byOwnerAt || '')).join(), (doc?.finished || []).map(f => f.id + f.state + f.brandId + f.madeAt).join()].join('|'); };
export function rescueMoves(doc, now = Date.now()) {
  const key = planKey(doc, now);
  if (rescueCache.key === key && rescueCache.map) return rescueCache.map;
  const map = new Map(), taken = new Map(), avoid = new Map(), push = (m, id, at) => m.set(id, [...(m.get(id) || []), at]);
  const planned = (doc?.posts || []).filter(p => p.state === 'planned').sort((x, y) => String(x.at).localeCompare(String(y.at)));
  for (const p of planned) {
    const a = accountById(doc, p.accountId); if (!canPost(doc, a) || Date.parse(p.at) <= now || !inQuiet(doc, p.at) || overOf(doc, p, now)) continue;
    const f = quietFix(doc, p, now); if (!f.at) continue;
    map.set(p.id, { kind: 'quiet', at: f.at, words: f.words }); push(avoid, a.id, f.at);
  }
  for (const p of planned) {
    if (map.has(p.id)) continue;
    const a = accountById(doc, p.accountId), b = brandById(doc, a?.brandId); if (!b || !canPost(doc, a)) continue;
    /* R82 (owner, 13 Dec 2026: a post moves to the next free slot): a planned post in his quiet hours whose day has no allowed time
     * left goes to the next free time too (kind 'quiet-next'), like a missed one, instead of only "skip it" */
    const st = postStateIn(doc, p, now), ov = overOf(doc, p, now), qn = st === 'planned' && !ov && Date.parse(p.at) > now && inQuiet(doc, p.at);
    if (st !== 'missed' && !ov && !qn) continue;
    const s = freeSlot(doc, a, now, { taken: taken.get(a.id) || [], ignoreId: p.id, fromDay: 0, avoid: avoid.get(a.id) || [], rescue: false, pmoves: false });
    if (!s) continue;
    map.set(p.id, { kind: ov ? 'over' : qn ? 'quiet-next' : 'missed', at: s.at, words: brandPlanned(doc, b, s.at, now) }); push(taken, a.id, s.at);
  }
  rescueCache.key = key; rescueCache.map = map;
  return map;
}
/** R87: the one answer for suggested times that approving can't use (in his quiet hours now, the day full, the gap): the time approving
 *  each video would use instead, handed out one video at a time, oldest video first, each time given out taken for the next video (so
 *  two waiting videos are never promised the same free time, and the Calendar shows that time as kept, not Free). Real posts that need
 *  a new time (rescueMoves) come first. Map(`${finishedId}|${accountId}` -> {at (null when nothing is free), keptAt, keptWhy,
 *  accountId, finishedId, title, pencilId: ''}). freeSlot returns these entries; approveTargets, the Calendar and Today read them. */
const pencilCache = { key: '', map: null };
export function pencilMoves(doc, now = Date.now()) {
  const key = planKey(doc, now);
  if (pencilCache.key === key && pencilCache.map) return pencilCache.map;
  const order = new Map((doc?.finished || []).filter(f => f.state === 'waiting').sort((x, y) => String(x.madeAt).localeCompare(String(y.madeAt)) || String(x.id).localeCompare(String(y.id))).map((f, i) => [f.id, i]));
  const pens = (doc?.posts || []).filter(p => p.state === 'pencil' && Date.parse(p.at) > now && order.has(p.finishedId))
    .sort((x, y) => order.get(x.finishedId) - order.get(y.finishedId) || String(x.at).localeCompare(String(y.at)));
  const map = new Map(), given = new Map();
  for (const pen of pens) {
    const a = accountById(doc, pen.accountId); if (!a || !canPost(doc, a)) continue;
    const s = freeSlot(doc, a, now, { finishedId: pen.finishedId, taken: given.get(a.id) || [], pmoves: false });
    if (!s || s.pencilId || !s.keptAt) continue;
    map.set(`${pen.finishedId}|${a.id}`, { at: s.at || null, keptAt: s.keptAt, keptWhy: s.keptWhy, accountId: a.id, finishedId: pen.finishedId, title: pen.title || '', pencilId: '' });
    if (s.at) given.set(a.id, [...(given.get(a.id) || []), s.at]);
  }
  pencilCache.key = key; pencilCache.map = map;
  return map;
}
/** R82: the advice for a planned post in his quiet hours, from the one offer (rescueMoves): the allowed time on its day (quietFix), or,
 *  when its day has none left, the next free time ("no time on its day is still allowed, so move it to the next free time, tomorrow
 *  (Mon) at 12:00 PM Chicago time, or skip it"), or skip it when nothing is free. */
export function quietAdvice(doc, p, now = Date.now()) {
  const o = rescueMoves(doc, now).get(p?.id);
  if (o?.kind === 'quiet-next') return `no time on its day is still allowed, so move it to the next free time, ${o.words}, or skip it`;
  const f = quietFix(doc, p, now);
  if (f.at || /allows/.test(f.advice)) return f.advice;
  /* R83: and why nothing else is free (noFreeWhy), so he can change what blocks it */
  const a = accountById(doc, p?.accountId), why = a ? noFreeWhy(doc, a, now, p.id) : '';
  return `no time on its day is still allowed and no other post time is free in the next ${PLAN_DAYS.to} days, so skip it${why ? `. ${why.replace(/\.$/, '')}` : ''}`;
}
/** R83 (reviewers R82: "No free time in the next 3 days" never said why, so he could not fix it): why an account has no free time in the
 *  next PLAN_DAYS.to days, in one or two sentences ('' when it can't post). The same reasons freeFrom stops on, day by day: every one of
 *  its post times is in his quiet hours (the account page's own sentence, slotQuiet, and where to change it), the free times are kept
 *  for posts that need a new time (rescueMoves), each day already has its number, or the day's number is 0 (its pattern). ignoreId:
 *  the post looking for a time (its own offer and old time hold nothing). */
export function noFreeWhy(doc, a, now = Date.now(), ignoreId = '') {
  const b = brandById(doc, a?.brandId); if (!b || !canPost(doc, a)) return '';
  const tz = b.timeZone, ptz = phoneTz(doc), ids = new Set((doc?.posts || []).filter(p => p.accountId === a.id).map(p => p.id));
  const keptE = [...rescueMoves(doc, now)].filter(([id, o]) => id !== ignoreId && ids.has(id) && o.kind !== 'quiet'), kept = keptE.map(([, o]) => o.at);
  /* R85 (reviewers R85: the missed post filled its old day, "2 of 2 posts", AND the day its new time is kept on): a post with a kept new
   * time counts only on its new day */
  const movedIds = new Set(keptE.map(([id]) => id)), holdP = holding(doc, a, now, ignoreId).filter(p => !movedIds.has(p.id)), others = holdP.map(p => p.at), gap = MIN_GAP_MIN * 60e3;
  /* R88 (reviewers R88: "Tue, Dec 15: 1 of 2 posts" on Approve for a day whose only item was a suggested time, while the Calendar row
   * said "1 suggested time of 2"): a suggested time (a video not yet approved) holds its time but is not a post, so each day says its
   * posts and its suggested times apart, "0 of 2 posts, 1 suggested time" */
  const penAt = new Set(holdP.filter(p => p.state === 'pencil').map(p => p.at));
  /* R85 (reviewers R84: "Every day already has its number" while the Calendar showed Mon 1 of 2): the reason day by day, on the brand's
   * clock, each with its count and what stops each of its other times: in his quiet hours (with his phone's time), kept for a post that
   * needs a new time, passed, or too close to another post. A day partly in his quiet hours says both. */
  /* R85 (reviewers R85: "No free time in the next 3 days" listed 4 days, the brand's today too): the next PLAN_DAYS days, as freeSlot */
  const days = [], seen = { quiet: false, all: true };
  for (let d = PLAN_DAYS.from; d <= PLAN_DAYS.to; d++) {
    const ymd = ymdIn(tz, now + d * DAY), sl = slotsForDay(doc, a, ymd), on = (x) => ymdIn(tz, Date.parse(x)) === ymd;
    const D = dayWords(zonedIso(ymd, '12:00', tz), tz);
    if (!sl.cap) { days.push(`${D}: no posts in its weekday pattern`); continue; }
    const held = others.filter(on), k = kept.filter(on), n = sl.cap, pc = held.filter(x => penAt.has(x)).length, real = held.length - pc;
    const sugW = pc ? `, ${pc} suggested ${pc === 1 ? 'time' : 'times'}` : '', nn = () => `${real} of ${n} ${n === 1 ? 'post' : 'posts'}${sugW}`;
    /* R85: a day whose times have all passed says so, never "already its number" */
    const allT = [...sl.slots, ...sl.dropped].map(s => Date.parse(s.at));
    if (allT.length && allT.every(t => t <= now)) { days.push(`${D}: ${nn()}; its times have passed`); continue; }
    if (held.length >= n) { days.push(`${D}: ${held.length > n ? `${real} ${real === 1 ? 'post' : 'posts'}${sugW}, and its number is ${n}` : `${nn()}, ${pc ? 'which fills its number' : 'already its number'}`}`); continue; }
    const why = [];
    if (k.length) why.push(`${k.length === 1 ? 'one time is' : `${k.length} times are`} kept for ${k.length === 1 ? 'a post that needs' : 'posts that need'} a new time`);
    if (held.length + k.length < n) {
      const busy = [...held, ...k], passed = [], close = [];
      for (const s of sl.slots) {
        const t = Date.parse(s.at); if (busy.some(x => Math.abs(Date.parse(x) - t) < 60e3)) continue;
        if (t <= now) passed.push(clockWords(s.at, tz)); else if (busy.some(x => Math.abs(Date.parse(x) - t) < gap)) close.push(clockWords(s.at, tz));
      }
      if (sl.dropped.length) { seen.quiet = true; why.push(`${sl.dropped.map(q => `${clockWords(q.at, tz)}${clockWords(q.at, ptz) === clockWords(q.at, tz) ? '' : ` (${clockWords(q.at, ptz)} on your phone)`}`).join(' and ')} ${sl.dropped.length === 1 ? 'is' : 'are'} in your quiet hours`); }
      else seen.all = false;
      if (passed.length) why.push(`${passed.join(' and ')} ${passed.length === 1 ? 'has' : 'have'} passed`);
      if (close.length) why.push(`${close.join(' and ')} ${close.length === 1 ? 'is' : 'are'} too close to another post`);
    }
    days.push(`${D}: ${nn()}${why.length ? `; ${why.join('; ')}` : ''}`);
  }
  if (!days.length) return '';
  return `Day by day (${tzWords(tz)}): ${days.join('. ')}.${seen.quiet ? ` To free a time, change that post time on its account page (Post times) to one between ${hmWords(QUIET.to)} and midnight on your phone.` : ''}`;
}
/** R80: the sentence for a missed post, the same on its row, Needs you and its hand-off card: "Missed: it was due Sat, Dec 12, 8:00 PM.
 *  Move it to the next free time, tomorrow (Mon) at 12:00 PM Chicago time, or skip it." */
export function missedWords(doc, p, now = Date.now()) {
  const a = accountById(doc, p?.accountId), b = brandById(doc, a?.brandId), r = rescueMoves(doc, now).get(p?.id);
  /* R82 (reviewers R81): the due time says whose clock it is, with his in brackets when they differ (dateTimeWords); a post whose time
   * fell in his quiet hours says so (it was never due: brands.postState makes it missed at once) */
  /* R83 (reviewers R82): quiet hours never stop him posting by hand, and his phone's clock may have been another one when it was due:
   * say only what is true now (Tubeline never showed it as due, because that time is in his quiet hours on his phone's clock now) */
  const due = p && b ? dateTimeWords(doc, b, p.at) : '', q = p && inQuiet(doc, p.at) && now - Date.parse(p.at) < DUE_FOR_MIN * 60e3 ? '. That time is in your quiet hours on your phone’s clock now, so Tubeline does not show it as due' : '';
  /* R85 (reviewers R84): the quiet-hours reason only while it is the reason (inside its due window, where it would otherwise be due
   * now), and in the present tense: Tubeline may have shown it as due on the clock he had before */
  /* R83 (reviewers R82): with no free time, why (noFreeWhy), so he can change what blocks it */
  const why = !r && a ? noFreeWhy(doc, a, now, p.id) : '';
  return `Missed: it was due ${due}${q}. ${r ? `Move it to the next free time, ${r.words}, or skip it.` : `No post time on ${a ? accountLabel(doc, a) : 'this account'} is free in the next ${PLAN_DAYS.to} days, so skip it for now.${why ? ` ${why}` : ''}`}`;
}

/** Plan the next 3 days: for every finished video waiting for his approval (oldest first), a suggested time on each of its brand's
 *  accounts that can post (a 'pencil'; it becomes planned only when he approves the video, and the Approve screen offers that time),
 *  and the free times left with no video. Suggested times of an earlier press are worked out again. Never on a paused or personal-list
 *  account, never in quiet hours, never closer than the gap, never above the day's number.
 *  {pencils: [{id, accountId, brandId, finishedId, title, at}], open: [{accountId, at}], videos, left, words, refuse} */
export function planNextDays(doc, now = Date.now()) {
  const work = { ...doc, posts: (doc?.posts || []).filter(p => p.state !== 'pencil') }, pencils = [];
  /* R80: real posts that need a new time (a missed or over post's next free time, a quiet post's allowed time) come before suggested
   * times for videos he has not approved yet: worked out once, without any suggested time, and every suggestion steps around them */
  const rm = rescueMoves(work, now), keptFor = (a) => { const out = { taken: [], avoid: [] }; for (const [id, o] of rm) { const p = work.posts.find(x => x.id === id); if (p?.accountId === a.id) out[o.kind === 'quiet' ? 'avoid' : 'taken'].push(o.at); } return out; };
  const keptN = [...rm.values()].filter(o => o.kind !== 'quiet').length;
  const waiting = (doc?.finished || []).filter(f => f.state === 'waiting' && brandById(doc, f.brandId)).sort((x, y) => String(x.madeAt).localeCompare(String(y.madeAt)));
  const noBrand = (doc?.finished || []).filter(f => f.state === 'waiting' && !brandById(doc, f.brandId)).length;
  for (const f of waiting) for (const a of accountsOf(doc, f.brandId)) {
    if (!canPost(doc, a)) continue;
    const s = freeSlot(work, a, now, { rescue: rm, pmoves: false }); if (!s) continue;
    const p = { id: `pencil_${f.id}_${a.id}`.slice(0, 60), accountId: a.id, brandId: a.brandId, finishedId: f.id, title: f.title, at: s.at, state: 'pencil' };
    pencils.push(p); work.posts = [...work.posts, p];
  }
  const open = [];
  for (const a of doc?.accounts || []) {
    const b = brandById(doc, a.brandId); if (!b || !canPost(doc, a)) continue;
    for (let d = PLAN_DAYS.from; d <= PLAN_DAYS.to; d++) {
      const ymd = ymdIn(b.timeZone, now + d * DAY), sl = slotsForDay(work, a, ymd);
      const k = keptFor(a), onDay = (x) => ymdIn(b.timeZone, Date.parse(x)) === ymd, near = (at) => [...k.taken, ...k.avoid].some(x => Math.abs(Date.parse(x) - Date.parse(at)) < MIN_GAP_MIN * 60e3);
      let held = holding(work, a, now).filter(p => onDay(p.at)).length + k.taken.filter(onDay).length;
      for (const s of sl.slots) { if (held >= sl.cap) break; if (Date.parse(s.at) > now && !gapProblem(work, a, s.at, '', now) && !near(s.at)) { open.push({ accountId: a.id, at: s.at }); held++; } }
    }
  }
  const nv = new Set(pencils.map(p => p.finishedId)).size, left = waiting.length - nv;
  const tail = noBrand ? ` ${noBrand} finished ${noBrand === 1 ? 'video has' : 'videos have'} no brand yet, so ${noBrand === 1 ? 'it is' : 'they are'} left out until you pick ${noBrand === 1 ? 'its brand' : 'their brands'}.` : '';
  const refuse = !waiting.length ? `Nothing to plan: no finished video is waiting for your approval.${tail}` : !pencils.length ? 'No post time is free in the next 3 days on these brands’ accounts. Nothing was changed.' : '';
  const words = refuse || `Tubeline suggests ${pencils.length} ${pencils.length === 1 ? 'time' : 'times'} for ${nv} ${nv === 1 ? 'video' : 'videos'} waiting for your approval. Each one still needs your approval; until then a suggested time is only kept for it.${keptN ? ` ${keptN === 1 ? 'The time kept for a missed or moved post is' : 'The times kept for missed or moved posts are'} left for ${keptN === 1 ? 'it' : 'them'}.` : ''}${left ? ` ${left} ${left === 1 ? 'video found' : 'videos found'} no free post time.` : ''}${tail}`;
  return { pencils, open, videos: nv, left, words, refuse };
}

/* ---------- a post: its state, words and what he can do ---------- */
/** Everything a screen says about one post: {post, account, brand, state, words, tone, time, when, phoneTime, can: {post, skip, move},
 *  handoff}. tone: a chip kind (ok | due | warn | idle). */
export function postView(doc, p, now = Date.now()) {
  const a = accountById(doc, p?.accountId), b = brandById(doc, a?.brandId || p?.brandId), st = p ? postStateIn(doc, p, now) : 'gone', tz = b?.timeZone;
  const pers = a && isPersonalClash(doc, a);
  const words0 = {
    posted: p?.linkCheck === 'handle' ? 'Posted (link checked)' : p?.linkCheck === 'confirmed' ? 'Posted (you confirmed the account)' : p?.example ? 'Posted (example)' : 'Posted',
    'by-hand': 'Posted', due: 'Due now: post it by hand', missed: POST_WORDS.missed,
    planned: p ? `${movedNote(doc, p)}Reminder ${phoneDay(doc, p.at, now) === 'today' ? '' : `${phoneDay(doc, p.at, now)} `}at ${clockWords(p.at, phoneTz(doc))} your time (reminders come in Wave 10)${movedNote(doc, p) ? '.' : ''}` : '',   /* R85: after the "Moved from" sentence it ends with a full stop too */ pencil: POST_WORDS.pencil, lapsed: POST_WORDS.lapsed,
    skipped: 'Skipped', failed: POST_WORDS.failed,
    /* R87: a suggested time (no approved video) of a paused or personal-list account is not a held post: it says what it is */
    held: p?.state === 'pencil' ? (pers ? 'Suggested time, not used: on your personal list, so approving the video plans no post here' : 'Suggested time, not used while the account is paused: approving the video plans no post here')
      : pers ? 'Held: on your personal list, never posted' : POST_WORDS.held
  }[st] || st;
  /* a planned post whose time is now inside his quiet hours (he changed his phone's clock, or a weekday or time after it was planned):
   * it stays where it is until he moves or skips it, and every screen says so */
  const quiet = (st === 'planned' || st === 'pencil') && !!p && inQuiet(doc, p.at);
  /* R77: a suggested time now in his quiet hours (he changed his phone's clock after Plan the next 3 days) is flagged the same way;
   * approving the video never uses it (freeSlot picks the next allowed time and the Approve screen says so) */
  /* R77: the advice names a time he can really move it to (quietFix: the nearest allowed time on its day, the same one the Calendar's
   * refusal and its "Move to" button use), never "a later time" when every later time is also quiet */
  /* R82: the advice is quietAdvice's (the next free time when its day has no allowed time left); a suggested time with no other free
   * time gets the allowed time on its day too (pencilFix), so the Calendar dialog and Approve can offer Move to */
  const fix = quiet && st === 'planned' ? { ...quietFix(doc, p, now), advice: quietAdvice(doc, p, now) } : quiet && st === 'pencil' ? pencilFix(doc, a, b, p, now) : null;
  /* R86 (reviewers R86: a suggested time over its day's number read "Suggested: approve the video first" on the Calendar and Today while
   * Approve moved it to another day): a suggested time that approving would NOT use (freeSlot's keptWhy: the day is now full, the gap)
   * says what approving does instead, as a quiet one does. R86: a quiet post's sentence ends with a full stop. */
  const kept = st === 'pencil' && !quiet ? pencilKeptWords(doc, a, b, p, now) : '';
  const words = kept || (!quiet ? words0 : st === 'pencil' ? pencilQuietWords(doc, a, b, p, now, fix) : `In your quiet hours (${phoneWd(doc, p.at, now)}${clockWords(p.at, phoneTz(doc))} on your phone): ${fix.advice.replace(/\.$/, '')}.`);
  /* R77: a due or missed post is checked against now (nowClash: today's number and the 2-hour gap), the same check its hand-off card
   * and markPosted make, so no screen offers "Post now" for a post that would be refused */
  /* R78: a post over its day's number (dayCount: the latest posts still to post beyond the number left after the posts that went up)
   * says so on every screen, in the same sentence, with Skip; it is never a reminder and never "post it as planned" */
  const ov = ['planned', 'due', 'missed'].includes(st) && a && b ? overOf(doc, p, now) : null;
  /* R80 (owner, 13 Dec 2026): a missed post is not posted late: it moves to the next free time (rescueMoves, the one offer: Move it
   * there, or skip it). So a missed post has no "Post now" and no nowClash; only a post due now is checked against now. */
  const clash = ov ? { kind: 'over', dc: ov, cap: ov.cap, label: accountLabel(doc, a) } : st === 'due' && a && b ? nowClash(doc, p, now) : null;
  /* R80: the one time Tubeline offers this post (a missed post's next free time, an over post's free day, a quiet post's allowed time) */
  const offer = p && (st === 'missed' || ov || quiet) ? rescueMoves(doc, now).get(p.id) || null : null;
  const words1 = st === 'missed' && !ov ? missedWords(doc, p, now) : !clash ? words : clash.kind === 'over' ? overMove(ov.postWords, offer) : clash.kind === 'cap' ? `Not today: ${clash.cap ? `today already has its ${clash.cap} ${clash.cap === 1 ? 'post' : 'posts'}` : 'no post time is left today'}, so skip it`
    : 'Not yet: too close to another post on this account (2-hour gap)';
  const tone = quiet || ov || kept ? 'warn' : { posted: 'ok', 'by-hand': 'ok', due: 'due', missed: 'warn', held: 'warn', failed: 'warn' }[st] || 'idle';
  const live = ['due', 'missed', 'planned'].includes(st);
  /* R83 (reviewers R82: the chip offered "move it to the next free time" over a sentence saying there is none): a short state for
   * chips, the same as POST_WORDS except a missed post with no free time */
  const stateShort = st === 'missed' && !ov ? (offer ? POST_WORDS.missed : 'Missed: skip it') : POST_WORDS[st] || st;
  return { post: p, account: a, brand: b, state: st, stateShort, quiet, pencilMoved: !!kept, fix, clash, over: ov, offer, calendar: p ? calendarHref(doc, p.at, now) : '#/calendar', words: words1, tone, time: p ? timeWords(doc, b, p.at) : '', when: p ? whenWords(p.at, tz) : '', phoneTime: p ? clockWords(p.at, phoneTz(doc)) : '',
    can: { post: live && st !== 'missed', skip: live, move: !!p && !ov && (st === 'planned' || st === 'pencil') && canPost(doc, a), offer: !!offer }, handoff: p ? `#/handoff/${p.id}` : '' };
}
/** R81 (reviewers R80: the block promised "the next allowed time" while Approve found none): a suggested time in his quiet hours says
 *  what approving the video would really do, from the same freeSlot answer the Approve screen uses: the time it would use instead, or
 *  that no time is free in the next 3 days. */
function pencilQuietWords(doc, a, b, p, now, fix = null) {
  const head = `In your quiet hours (${phoneWd(doc, p.at, now)}${clockWords(p.at, phoneTz(doc))} on your phone)`, s = a && b ? freeSlot(doc, a, now, { finishedId: p.finishedId }) : null;
  if (s?.at && !s.pencilId) return `${head}: approving the video uses the next allowed time instead, ${dateTimeWords(doc, b, s.at)}.`;
  /* R82 (reviewers R81): the time it can still move to (quietFix), named with its day, so he is never told to pick a time he can't */
  if (fix?.at) return `${head}. None of this account’s post times is free in the next ${PLAN_DAYS.to} days, so approving the video now would plan no post here. Move this suggested time to ${fix.words} first (press it, then Move to), or skip it on Approve.`;
  return `${head}. No other time is free on this account in the next ${PLAN_DAYS.to} days, so approving the video plans no post here.`;
}
/** R86: a suggested time outside his quiet hours that approving the video would not use (freeSlot's keptWhy: its day is now full on
 *  that account, or it is too close to another post): what approving does instead, the same answer the Approve screen gives. '' when
 *  approving uses it. */
function pencilKeptWords(doc, a, b, p, now) {
  const s = a && b ? freeSlot(doc, a, now, { finishedId: p.finishedId }) : null;
  if (!s || s.pencilId || !s.keptWhy) return '';
  /* R87: a sentence with its full stop, like the quiet one (the Calendar dialog shows it as it is) */
  return s.at ? `Suggested, but ${s.keptWhy}: approving the video uses ${dateTimeWords(doc, b, s.at)} instead.`
    : `Suggested, but ${s.keptWhy}. No other time is free on this account in the next ${PLAN_DAYS.to} days, so approving the video plans no post here.`;
}
/** R82: a suggested time in his quiet hours with no other free time: the allowed time on its day it can move to (quietFix), else null. */
function pencilFix(doc, a, b, p, now) {
  const s = a && b ? freeSlot(doc, a, now, { finishedId: p.finishedId }) : null;
  if (s?.at && !s.pencilId) return null;
  const f = quietFix(doc, p, now); return f.at ? f : null;
}
/** R80: an over post's sentence with the free day Tubeline offers it, when there is one (item 4 of R79: "Skip or move" is then true). */
const overMove = (w, offer) => offer ? `${w} Or move it to ${offer.words}.` : w;
/** R80: a post moved to a time Tubeline offered says where it came from, so a move is never silent: "Moved from Sat, Dec 12, 8:00 PM
 *  (missed). " ('' otherwise). */
function movedNote(doc, p) {
  if (!p?.movedWhy || !p.movedFrom) return '';
  const b = brandById(doc, accountById(doc, p.accountId)?.brandId);
  /* R80 (reviewers R80: after he changed his phone's clock, "(in your quiet hours)" was shown as a current fact and was false): history,
   * with the clock it was measured on when that is not his clock now */
  const was = p.movedWhy === 'quiet' ? `it was in your quiet hours${p.movedTz && p.movedTz !== phoneTz(doc) ? ` on ${tzWords(p.movedTz)} then` : ' then'}` : p.movedWhy === 'over' ? 'it was over its day’s number' : 'it was missed';
  return `Moved from ${b ? dateTimeWords(doc, b, p.movedFrom) : whenWords(p.movedFrom, '')}: ${was}. `;
}
/** Posts he should post now (due or missed; never on a paused or personal-list account), oldest first: [postView]. */
export function dueNow(doc, now = Date.now()) {
  return (doc?.posts || []).filter(p => p.state === 'planned' && Date.parse(p.at) <= now).map(p => postView(doc, p, now)).filter(v => v.state === 'due' || v.state === 'missed').sort((x, y) => x.post.at.localeCompare(y.post.at));
}
/** Counts of post states over a list of posts (for summaries): {posted, due, missed, planned, pencil, skipped, held}. */
export function postStates(doc, list, now = Date.now()) {
  const n = { posted: 0, due: 0, missed: 0, planned: 0, pencil: 0, skipped: 0, held: 0 };
  for (const p of list || []) { const s = postStateIn(doc, p, now), k = s === 'by-hand' ? 'posted' : s; if (k in n) n[k]++; }
  return n;
}

/* ---------- moving a post along its row ---------- */
/** The times a post may move to: its own account (its row), the same day on the BRAND's calendar (so the day's number never changes),
 *  every STEP_MIN minutes, still to come, not in his quiet hours (his phone's clock), keeping the gap. Its own time is included when it
 *  is allowed. R77: no longer limited to the same day on his phone, so a post that his phone's clock puts in quiet hours just after his
 *  midnight can move back to the brand's own evening (the Calendar's arrows and drag still offer only the day on screen:
 *  calendarRows). [] when it can't move. */
export function allowedTimes(doc, post, now = Date.now()) {
  const v = postView(doc, post, now); if (!v.can.move) return [];
  return moveTimes(doc, post, v.account, v.brand, now);
}
function moveTimes(doc, post, a, b, now) {
  const tz = b.timeZone, bday = ymdIn(tz, Date.parse(post.at)), out = [];
  /* R78: a post in his quiet hours does not count against the day's number (dayCount); moving it out of them would, so it can move
   * only while the day still has room */
  if (inQuiet(doc, post.at) && dayFull(doc, a, bday, now)) return out;
  for (let m = 0; m < 24 * 60; m += STEP_MIN) {
    const at = zonedIso(bday, fromMin(m), tz), t = Date.parse(at);
    if (ymdIn(tz, t) !== bday || t <= now || inQuiet(doc, at) || gapProblem(doc, a, at, post.id, now)) continue;
    out.push(at);
  }
  return out;
}
/** R77: where a post in his quiet hours (or a move into them) can go instead: the allowed time (moveTimes) nearest to `near` (default
 *  its own time). {at, advice, pick}: advice for a planned post ("move it to 5:45 PM Chicago time or earlier, or skip it"), pick for a
 *  refused move ("Pick 5:45 PM Chicago time or earlier."). "or earlier" / "or later" only when the step next to it is allowed too.
 *  at '' when no allowed time is left on its day. postView, moveProblem and the Calendar's "Move to" button all read this one answer. */
export function quietFix(doc, post, now = Date.now(), near = post?.at) {
  const a = accountById(doc, post?.accountId), b = brandById(doc, a?.brandId);
  if (!a || !b) return { at: '', advice: 'skip it', pick: '' };
  const list = moveTimes(doc, post, a, b, now), n = Date.parse(near);
  if (!list.length) {
    const tz = b.timeZone, bday = ymdIn(tz, Date.parse(post.at)), full = inQuiet(doc, post.at) && dayFull(doc, a, bday, now), al = full ? dayCount(doc, a, bday, now).allows : '';
    if (full) return { at: '', advice: `${al}, so skip it`, pick: `${al[0].toUpperCase()}${al.slice(1)}: skip it instead.` };
    return { at: '', advice: 'no time on its day is still allowed, so skip it', pick: 'No time on its day is still allowed: skip it instead.' };
  }
  const at = list.reduce((x, y) => Math.abs(Date.parse(y) - n) < Math.abs(Date.parse(x) - n) ? y : x), t = Date.parse(at), step = STEP_MIN * 60e3;
  const before = t <= n, more = list.some(x => Date.parse(x) === t + (before ? -step : step));
  const tw = dayAt(doc, b, at, now), side = more ? (before ? ' or earlier' : ' or later') : '';
  return { at, words: tw, advice: `move it to ${tw}${side}, or skip it`, pick: `Pick ${tw}${side}.` };
}
/** R77: the Calendar day (his phone's clock) a moment is on: "#/calendar?day=N", or "#/calendar" when it is not within the 4 days. */
export function calendarHref(doc, iso, now = Date.now()) {
  const ptz = phoneTz(doc), d = ymdIn(ptz, Date.parse(iso)), t = ymdIn(ptz, now);
  const off = Math.round((Date.parse(zonedIso(d, '12:00', ptz)) - Date.parse(zonedIso(t, '12:00', ptz))) / DAY);
  return off > CAL_DAYS.from && off <= CAL_DAYS.to ? `#/calendar?day=${off}` : '#/calendar';
}
/** Why a post can't move to `at` ('' = it can). One sentence, the first rule it breaks. */
export function moveProblem(doc, post, at, now = Date.now()) {
  if (!post) return 'That post is no longer planned.';
  const v = postView(doc, post, now);
  if (!v.can.move) return v.state === 'held' ? 'This account is paused, so its posts stay where they are.' : 'Only a planned post that is still to come can move.';
  const t = Date.parse(at); if (!at || Number.isNaN(t)) return 'Pick a time on the post’s own row.';
  const tz = v.brand.timeZone;
  if (ymdIn(tz, t) !== ymdIn(tz, Date.parse(post.at))) return 'A post moves only along its own row, on the same day.';
  if (t <= now) return 'That time has passed. Pick a later one.';
  if (inQuiet(doc, at)) {
    /* R83 (reviewers R82): when no time on its day is allowed but Tubeline offers it the next free time (rescueMoves 'quiet-next'), name
     * that time instead of "skip it instead" */
    const f = quietFix(doc, post, now, at), o = f.at ? null : rescueMoves(doc, now).get(post.id);
    return `That is inside your quiet hours (midnight to 9:00 on your phone). ${o ? `No time on its day is still allowed. Tubeline offers ${o.words} instead.` : f.pick}`;
  }
  if (inQuiet(doc, post.at) && dayFull(doc, v.account, ymdIn(tz, Date.parse(post.at)), now)) return quietFix(doc, post, now).pick;
  const g = gapProblem(doc, v.account, at, post.id, now); if (g) return g;
  if (toMin(hmIn(tz, at)) % STEP_MIN) return `Pick a time on a ${STEP_MIN}-minute step.`;
  return '';
}

/* ---------- Today ---------- */

/** Today's left side: needsYou's items in five groups (Not assigned, To approve, Post now, Weekly check, Health). The count and its
 *  sentence are needsYou's, so Today, Brands home, Overview and RICHARD say one number. {groups: [{key, title, items}], count, words} */
export function todayGroups(doc, now = Date.now()) {
  const ny = needsYou(doc, now), by = Object.fromEntries(NEED_GROUPS.map(([k]) => [k, []]));
  for (const i of ny.unassigned) by.assign.push({ ...i, brand: null });
  for (const [bid, items] of ny.byBrand) {
    const brand = brandById(doc, bid);
    for (const i of items) {
      by[i.group].push({ ...i, brand });
    }
  }
  return { groups: NEED_GROUPS.map(([key, title]) => ({ key, title, items: by[key] })).filter(g => g.items.length), count: ny.count, words: ny.words };
}
/** Today's right side: the day brand by brand (best growing first), each brand's posts on ITS calendar day, by time: [{brand, zone,
 *  rows: [postView + {label, platform}], notes: [string], empty}]. An account on his personal list is one note, never its handle or
 *  posts. A lapsed suggestion is left out. */
export function todayDay(doc, now = Date.now()) {
  return growthOrder(doc).map(b => {
    const day = ymdIn(b.timeZone, now), rows = [], notes = [];
    for (const a of accountsOf(doc, b.id)) {
      if (isPersonalClash(doc, a)) { notes.push(`${ACCOUNT_NAME[a.platform]}: on your personal list, so Tubeline plans and posts nothing for it now.`); continue; }
      if (a.paused) notes.push(`${handleWords(a)} is paused: ${pausedWhy(doc, a)}.`);
      for (const p of (doc.posts || []).filter(x => x.accountId === a.id && ymdIn(b.timeZone, Date.parse(x.at)) === day)) {
        const v = postView(doc, p, now); if (v.state === 'lapsed') continue;
        rows.push({ ...v, label: accountLabel(doc, a), platform: a.platform });
      }
    }
    rows.sort((x, y) => x.post.at.localeCompare(y.post.at));
    return { brand: b, zone: tzWords(b.timeZone), day: dayWords(new Date(now).toISOString(), b.timeZone), rows, notes, empty: 'Nothing planned today.' };
  });
}
/** R85 (reviewers R84: a post moved to "today" on his phone vanished from Today, whose lists are each brand's own day): the posts still
 *  to come on HIS phone's today that are not in todayDay because they are on their brand's NEXT day (the brand's clock is behind his),
 *  by time, so the page called Today shows every post still to come on his day. R87 (reviewers R87: after 11 PM Chicago the brand's
 *  earlier, posted Sunday posts were listed as "Later today … on their brand’s next day"): only posts whose brand date is AFTER the
 *  brand's today (so still to come); posts of the brand's previous day are history and are not listed. [{...postView, label, platform}] */
export function laterOnPhone(doc, now = Date.now()) {
  const ptz = phoneTz(doc), today = ymdIn(ptz, now), out = [];
  for (const b of growthOrder(doc)) {
    const bday = ymdIn(b.timeZone, now);
    for (const a of accountsOf(doc, b.id)) {
      if (isPersonalClash(doc, a)) continue;
      for (const p of (doc.posts || []).filter(x => x.accountId === a.id && ymdIn(ptz, Date.parse(x.at)) === today && ymdIn(b.timeZone, Date.parse(x.at)) > bday && Date.parse(x.at) > now)) {
        const v = postView(doc, p, now); if (v.state === 'lapsed' || v.state === 'skipped') continue;
        out.push({ ...v, label: accountLabel(doc, a), platform: a.platform });
      }
    }
  }
  return out.sort((x, y) => x.post.at.localeCompare(y.post.at));
}
/** A sample of the iPhone reminder (Today and Settings), R76: only a reminder that could really go off. A reminder buzzes at its
 *  post's time, never in his quiet hours (his phone's clock), and only for a post that is still to post: the one that went off last
 *  (a post due now) or else the next planned one. A missed post's reminder is over, and a post whose time is in his quiet hours never
 *  buzzes, so neither is shown: the next allowed one is. The time says its day (his phone's) when it is not today. No such post: a
 *  made-up example, said to be made up. Always labelled a sample. {app, title, body, label, link, at} */
export function reminderSample(doc, now = Date.now()) {
  const ptz = phoneTz(doc), today = ymdIn(ptz, now), tomorrow = addDays(today, 1);
  const live = (doc?.posts || []).filter(p => p.state === 'planned').map(p => postView(doc, p, now)).filter(v => (v.state === 'due' || v.state === 'planned') && !v.clash && v.account && canPost(doc, v.account));
  const buzzes = live.filter(v => !inQuiet(doc, v.post.at)), quietOnly = live.length > 0 && !buzzes.length;
  const due = buzzes.filter(v => v.state === 'due').sort((x, y) => y.post.at.localeCompare(x.post.at))[0];
  const next = due || buzzes.filter(v => v.state === 'planned').sort((x, y) => x.post.at.localeCompare(y.post.at))[0];
  const base = 'Reminders come in Wave 10; until then nothing buzzes.';
  if (!next) return { app: 'Tubeline', title: 'Post due: TikTok @yourbrand', body: '12:30 PM · Your video’s title. Tap for the steps.', link: '', at: '',
    label: `Sample, made up: what a reminder on your iPhone will look like. ${quietOnly ? 'Your planned posts are all in your quiet hours, so no reminder would buzz for them. ' : ''}${base}` };
  const pd = phoneDay(doc, next.post.at, now), dayPart = pd === 'today' ? '' : `${pd[0].toUpperCase()}${pd.slice(1)} `;
  const whenSaid = `${pd} at ${next.phoneTime}`;
  return { app: 'Tubeline', title: `Post due: ${handleWords(next.account)}`, body: `${dayPart}${next.phoneTime} · ${next.post.title}. Tap for the steps.`, link: next.handoff, at: next.post.at,
    label: `Sample: the reminder for this post, as it would show on your iPhone. ${next.state === 'due' ? `It would have buzzed ${whenSaid}` : `It would buzz ${whenSaid}`} on your phone, outside your quiet hours. ${base}` };
}

/** Today's empty and quiet states (builder "today"): whether it is his quiet hours now (his phone's clock), and what the day as a
 *  whole says when there is nothing to do: nothing planned in any brand, or everything planned today posted (or skipped). The Mac's
 *  copy line for the demo comes from macCopyState, so it says one thing everywhere.
 *  {quiet, quietWords, kind: 'nothing' | 'done' | '', words, macDemo} */
export function todayState(doc, now = Date.now()) {
  const quiet = inQuiet(doc, new Date(now).toISOString()), days = todayDay(doc, now), rows = days.flatMap(d => d.rows);
  const finished = rows.filter(r => r.state === 'posted' || r.state === 'by-hand' || r.state === 'skipped'), posted = rows.filter(r => r.state === 'posted' || r.state === 'by-hand');
  const kind = !rows.length ? 'nothing' : finished.length === rows.length ? 'done' : '';
  /* R83 (reviewers R82: "Nothing more to post today" under a reminder that buzzes today on his phone): Today's rows are each brand's day.
   * When a brand's day is not his phone's day, the line names the brands' day and never says "today" for it */
  const ptz = phoneTz(doc), other = days.find(d => ymdIn(d.brand.timeZone, now) !== ymdIn(ptz, now));
  const dayRef = other ? `for ${other.day} on the brands’ clocks` : 'today', tail = other ? 'Their next posts are on the Calendar.' : 'Nothing more to post today.';
  const words = kind === 'nothing' ? (other ? `Nothing is planned ${dayRef} in any brand. Approving a video plans its posts.` : 'Nothing is planned today in any brand. Approving a video plans its posts.')
    : kind === 'done' ? (posted.length === rows.length ? `Everything planned ${dayRef} is posted. ${tail}` : `Everything planned ${dayRef} is done: ${posted.length} posted, ${rows.length - posted.length} skipped. ${tail}`) : '';
  const demo = doc?.mode === MODE.DEMO;
  /* R83 (reviewers R82: "Nothing is planned until 9:00" while a post was still planned at 2:00 AM): the posts still planned in these quiet
   * hours (from now to 9:00 on his phone) are counted and named, with what to do */
  let quietWords = '';
  if (quiet) {
    const end = Date.parse(zonedIso(ymdIn(ptz, now), QUIET.to, ptz));
    const inside = (doc?.posts || []).filter(p => p.state === 'planned' && Date.parse(p.at) > now && Date.parse(p.at) < end && canPost(doc, accountById(doc, p.accountId))).sort((x, y) => String(x.at).localeCompare(String(y.at)));
    const named = inside.map(p => `${p.title}, ${clockWords(p.at, ptz)}`).join('; ');
    quietWords = !inside.length ? 'It is quiet hours on your phone now (midnight to 9:00). Nothing is planned until 9:00, and nothing buzzes.'
      : `It is quiet hours on your phone now (midnight to 9:00), and nothing buzzes until 9:00. ${inside.length === 1 ? '1 post is' : `${inside.length} posts are`} still planned in these quiet hours (${named}): move ${inside.length === 1 ? 'it' : 'them'} or skip ${inside.length === 1 ? 'it' : 'them'}.`;
  }
  return { quiet, quietWords, kind, words,
    macDemo: demo ? MAC_DEMO_WORDS : '' };
}

/* ---------- Calendar ---------- */
/** The Calendar for day `offset` (0 = today, 1 to 3 ahead) on his phone's clock: hours as columns (0 to 23, his time), accounts as rows
 *  grouped by brand (best growing first). Each row: its posts (minute of his day, brand time words, state, whether and where it can
 *  move), its free times (suggested, no video yet), the gap after each post, and how many of the day's number are used.
 *  {offset, ymd, words, days: [{offset, ymd, words}], hours: [{h, words}], quiet, gapMin, brands: [{brand, rows: [...]}]} */
export function calendarRows(doc, offset = 0, now = Date.now()) {
  const ptz = phoneTz(doc), off = Math.max(CAL_DAYS.from, Math.min(CAL_DAYS.to, Math.round(Number(offset) || 0)));
  const dayOf = (o) => { const ymd = ymdIn(ptz, now + o * DAY), noon = zonedIso(ymd, '12:00', ptz); return { offset: o, ymd, words: `${o === 0 ? 'Today' : o === 1 ? 'Tomorrow' : `In ${o} days`}, ${dayWords(noon, ptz)}` }; };
  const day = dayOf(off), start = Date.parse(zonedIso(day.ymd, '00:00', ptz)), end = Date.parse(zonedIso(addDays(day.ymd, 1), '00:00', ptz));
  const minOf = (iso) => Math.round((Date.parse(iso) - start) / 60e3);
  const pmo = [...pencilMoves(doc, now).values()].filter(o => o.at);
  const offers = [...rescueMoves(doc, now)].filter(([, o]) => o.kind !== 'quiet').map(([id, o]) => { const p = (doc.posts || []).find(x => x.id === id); return { ...o, accountId: p?.accountId, title: p?.title || '', due: p?.at || '' }; });
  const brands = growthOrder(doc).map(b => ({ brand: b, rows: accountsOf(doc, b.id).map(a => {
    const label = accountLabel(doc, a);
    if (isPersonalClash(doc, a)) return { account: a, label, platform: a.platform, blocked: 'personal', blockedWords: 'On your personal list: Tubeline plans and posts nothing for it now, and shows no posts for it.', posts: [], open: [], used: 0, cap: 0, words: '' };
    const posts = (doc.posts || []).filter(p => p.accountId === a.id && Date.parse(p.at) >= start && Date.parse(p.at) < end).map(p => postView(doc, p, now)).filter(v => v.state !== 'lapsed')
      .sort((x, y) => x.post.at.localeCompare(y.post.at)).map(v => ({ ...v, min: minOf(v.post.at), gapEnd: Math.min(24 * 60, minOf(v.post.at) + MIN_GAP_MIN), chip: chipWords(doc, b, v.post.at), moves: allowedTimes(doc, v.post, now).filter(at => Date.parse(at) >= start && Date.parse(at) < end).map(at => ({ at, min: minOf(at) })),
        label: `${label}: ${v.post.title}, ${v.time}, ${v.words}` }));
    /* the account's days that touch his day (two when the clocks differ) */
    const bdays = [...new Set([ymdIn(b.timeZone, start), ymdIn(b.timeZone, end - 1)])], open = [], main = ymdIn(b.timeZone, start + 12 * 36e5);
    const inDay = (iso) => Date.parse(iso) >= start && Date.parse(iso) < end, parts = [];
    let used = 0, cap = 0;
    for (const bd of bdays) {
      /* R80: a free time kept for a missed or over post (rescueMoves: offered to it, not yet moved) says so, so the Calendar never shows
       * it as free for anything else */
      for (const s of openTimes(doc, a, bd, now)) if (inDay(s.at)) { const kept = offers.find(o => o.accountId === a.id && Date.parse(o.at) === Date.parse(s.at));
        /* R87: a free time handed to a waiting video whose suggested time approving can't use (pencilMoves) is kept for it, never Free */
        const pk = kept ? null : pmo.find(o => o.accountId === a.id && Date.parse(o.at) === Date.parse(s.at));
        open.push({ at: s.at, min: minOf(s.at), time: timeWords(doc, b, s.at), chip: chipWords(doc, b, s.at), kept: kept ? kept.title : pk ? pk.title : '', pencilKept: !!pk,
          words: kept ? keptWords(doc, kept, b, s.at) : pk ? pencilKeptFor(doc, pk, b, s.at) : 'Free time: no video yet' }); }
      /* R78: each brand day is counted by dayCount, the same count Today, the hand-off card and the account page use; the row says how
       * many of that day's posts are drawn here, so its words always match the blocks in the row */
      const dc = dayCount(doc, a, bd, now), all = [...dc.posted, ...dc.live, ...dc.quiet, ...dc.pencils], here = all.filter(p => inDay(p.at)).length;
      /* R81 (reviewers R80: a suggested time in his quiet hours was drawn but not in the words): counted apart, never against the number */
      const qp = dc.quietPencils.filter(p => inDay(p.at)).length;
      if (bd === main) { cap = dc.cap; used = all.length; }
      /* R85 (reviewers R84: "1 of 1 post, not on this day" left him asking where): the Calendar days its other posts are drawn on */
      const pday = (iso) => { const o = Math.round((Date.parse(zonedIso(ymdIn(ptz, Date.parse(iso)), '12:00', ptz)) - Date.parse(zonedIso(ymdIn(ptz, now), '12:00', ptz))) / DAY);
        /* R86 (reviewers R86: "shown on Today" read as the Today page): the day tab named by its date, "under Mon, Dec 14" */
        return o === -1 ? 'yesterday, which the Calendar does not show' : o >= CAL_DAYS.from && o <= CAL_DAYS.to ? `under ${dayWords(iso, ptz)}` : `on ${dayWords(iso, ptz)}, which the Calendar does not show`; };
      const elsewhere = [...new Set(all.filter(p => !inDay(p.at)).sort((x, y) => String(x.at).localeCompare(String(y.at))).map(p => pday(p.at)))];
      if (bd === main || here || qp) parts.push({ bd, dc, n: all.length, here, qp, elsewhere });
    }
    /* R81 (reviewers R80: a skipped post's struck-through block was drawn over the Free block at the same time): a free time within the
     * gap of a block already drawn in the row (a skipped post, a suggested time in his quiet hours: they hold nothing) is not drawn as a
     * second block; the drawn block's words say its time is free again */
    const near = (x, y) => Math.abs(Date.parse(x) - Date.parse(y)) < MIN_GAP_MIN * 60e3;
    for (let i = open.length - 1; i >= 0; i--) {
      const v = open[i].kept ? null : posts.find(q => near(q.post.at, open[i].at)); if (!v) continue;
      const fw = `${Date.parse(v.post.at) === Date.parse(open[i].at) ? 'This time is free again' : `${open[i].chip.phone} is free`} for another video`;
      v.freeAgain = true; v.words = `${v.words.replace(/\.$/, '')}. ${fw}`; v.label = `${v.label.replace(/\.$/, '')}. ${fw}`;
      open.splice(i, 1);
    }
    const one = parts.length === 1 && parts[0].here === parts[0].n;
    /* R80 (reviewers R79: "3 of 2, 2 here" was cryptic): plain words. The brand's day by its weekday and the brand's clock ("Saturday,
     * New York time"); "2 of 2 posts" while the posts fit the day's number; more than the number says both apart ("3 posts, 2 allowed",
     * "1 post, none allowed"), or, with none over (they went up, or wait in his quiet hours), what they are; and how many of them are
     * drawn on the day on screen ("2 of them on this day", "none of them on this day") */
    const dayName = (bd) => `${WEEKDAYS[weekdayOf(bd)]}, ${tzWords(b.timeZone)}`;
    const nPosts = (n) => `${n} ${n === 1 ? 'post' : 'posts'}`;
    /* R85 (reviewers R85: "2 of 2 posts" here, "1 of 2" on Brands home and the account page, which count what went up): when a day
     * mixes posts that went up with ones still to post, say which is which ("2 of 2 posts (1 posted, 1 missed)") */
    /* R86 (reviewers R86: "2 of 3 posts" counted a suggested time, a video not yet approved, as a post): suggested times are named apart,
     * "1 post and 1 suggested time of 3" */
    const sug = (n) => `${n} suggested ${n === 1 ? 'time' : 'times'}`;
    const what = (x) => { const pc = x.dc.pencils.length, real = x.n - pc; return !pc ? nPosts(x.n) : !real ? sug(pc) : `${nPosts(real)} and ${sug(pc)}`; };
    const mix = (x) => { const ps = x.dc.posted.length; if (!ps || ps >= x.n) return '';
      const st = (p) => postStateIn(doc, p, now), miss = x.dc.live.filter(p => st(p) === 'missed').length, due = x.dc.live.filter(p => st(p) === 'due').length;
      const rest = x.n - ps - miss - due - x.dc.quiet.length - x.dc.pencils.length;
      return ` (${[`${ps} posted`, due && `${due} due now`, miss && `${miss} missed`, rest > 0 && `${rest} to post`, x.dc.quiet.length && `${x.dc.quiet.length} to move or skip`].filter(Boolean).join(', ')})`; };
    const nOf = (x) => x.n <= x.dc.cap ? `${x.dc.pencils.length ? `${what(x)} of ${x.dc.cap}` : `${x.n} of ${nPosts(x.dc.cap)}`}${mix(x)}` : x.dc.over.length ? `${what(x)}, ${x.dc.cap ? `${x.dc.cap} allowed` : 'none allowed'}`
      /* R87 (reviewers R87: "1 to post, 2 suggested" left out the day's number, unlike the rows next to it): the posts, the suggested
       * times and the number allowed, in the same form as the over branch, with what the posts are when they differ */
      : (() => { const kinds = [x.dc.posted.length && `${x.dc.posted.length} posted`, x.dc.keep.length && `${x.dc.keep.length} to post`, x.dc.quiet.length && `${x.dc.quiet.length} to move or skip`].filter(Boolean);
        return `${what(x)}, ${x.dc.cap ? `${x.dc.cap} allowed` : 'none allowed'}${kinds.length > 1 || x.dc.quiet.length ? ` (${kinds.join(', ')})` : ''}`; })();
    /* R80 (reviewers R80: "1 of 1 post · …, none of them on this day" left the first part's clause out): every part says it */
    const shownOn = (x) => x.elsewhere.length ? x.elsewhere.join(' and ') : 'on another day';
    const hereWords = (x) => x.n === 0 ? '' : x.here === x.n ? (x.n === 1 ? ' on this day' : ', all on this day') : x.here === 0 ? `, shown ${shownOn(x)}` : `, ${x.here} of them on this day, the rest ${shownOn(x)}`;
    const qpWords = (x) => x.qp ? `, ${x.qp === 1 ? '1 suggested time' : `${x.qp} suggested times`} in your quiet hours${one ? '' : ' on this day'}` : '';
    const words = one ? `${nOf(parts[0])} on this day${qpWords(parts[0])}` : parts.map(x => `${dayName(x.bd)}: ${nOf(x)}${hereWords(x)}${qpWords(x)}`).join(' · ');
    const overs = parts.filter(x => x.dc.over.length), overWords = overs.map(x => `${one ? '' : `${dayName(x.bd)}: `}${x.dc.overWords}`).join(' '), overShort = overs.map(x => `${one ? '' : `${WEEKDAYS[weekdayOf(x.bd)]}: `}${x.dc.overShort}`).join(' · ');
    return { account: a, label, platform: a.platform, blocked: a.paused ? 'paused' : '', blockedWords: a.paused ? `Paused: ${pausedWhy(doc, a)}. Its posts are held.` : '', posts, open, used, cap,
      over: !a.paused && overs.length > 0, overWords, overShort, words: a.paused ? 'Paused' : words };
  }) }));
  return { offset: off, ymd: day.ymd, words: day.words, days: Array.from({ length: CAL_DAYS.to - CAL_DAYS.from + 1 }, (_, i) => dayOf(CAL_DAYS.from + i)),
    hours: Array.from({ length: 24 }, (_, h) => ({ h, words: hmWords(fromMin(h * 60)) })), quiet: quietHours(doc), gapMin: MIN_GAP_MIN, nowMin: off === 0 ? minOf(new Date(now).toISOString()) : null,
    tzWords: `Hours are your phone’s clock (${tzWords(ptz)}). Each post shows your time first, then its brand’s time when that differs (“6:00 PM · 7:00 PM NY”).`, brands };
}

/** R80 (reviewers R80: "Move it here from Today" read as if the missed post was due today): the Kept block's words name the post, when it
 *  was due and the press that moves it. The Calendar adds the block's time after them. */
function keptWords(doc, k, b, at) {
  /* R83 (reviewers R82): the time it was due says whose clock it is, with his in brackets (dateTimeWords), like the rest of the Calendar */
  /* R85 (reviewers R84): no bracket inside a bracket (dateTimeFlat), the free time named in the sentence, and a full stop */
  const due = k.due ? dateTimeFlat(doc, b, k.due) : '';
  return `Kept for “${k.title}”, ${k.kind === 'missed' ? `missed on ${due}` : k.kind === 'quiet-next' ? `in your quiet hours on ${due}` : `over its day’s number on ${due}`}. Press Move it on the Today page to move it to this free time, ${timeWords(doc, b, at)}.`;
}

/** R87: the words of a free time kept for a waiting video whose own suggested time approving can't use (pencilMoves). The Calendar
 *  adds the block's time after them. */
function pencilKeptFor(doc, o, b, at) {
  return `Kept for “${o.title}”, waiting for your approval. Its suggested time, ${dateTimeFlat(doc, b, o.keptAt)}, can’t be used: ${o.keptWhy}. Approving it uses this time instead, ${timeWords(doc, b, at)}.`;
}

/* ---------- the link check ---------- */
const LINK_HOSTS = Object.freeze({ 'youtube.com': 'youtube', 'youtu.be': 'youtube', 'tiktok.com': 'tiktok', 'vm.tiktok.com': 'tiktok', 'vt.tiktok.com': 'tiktok', 'instagram.com': 'instagram' });
/** What a pasted link is, from its text only (nothing is fetched): {platform, handle ('' when the link shows none), id, canonical,
 *  problem ('' | 'empty' | 'not-link' | 'other-site' | 'not-post')}. */
export function parsePostLink(link) {
  const raw = String(link ?? '').trim(), out = (x) => ({ platform: '', handle: '', id: '', canonical: '', problem: '', ...x });
  if (!raw) return out({ problem: 'empty' });
  if (/\s/.test(raw)) return out({ problem: 'not-link' });
  let u; try { u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : 'https://' + raw); } catch { return out({ problem: 'not-link' }); }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return out({ problem: 'not-link' });
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, ''), platform = LINK_HOSTS[host];
  if (!platform) return out({ problem: 'other-site' });
  const parts = u.pathname.split('/').filter(Boolean), id = (x) => /^[A-Za-z0-9_-]{4,40}$/.test(x || '') ? x : '';
  if (platform === 'youtube') {
    const v = host === 'youtu.be' ? id(parts[0]) : parts[0] === 'shorts' ? id(parts[1]) : '';
    return v ? out({ platform, id: v, canonical: `https://www.youtube.com/shorts/${v}` }) : out({ platform, problem: 'not-post' });
  }
  if (platform === 'tiktok') {
    if (host !== 'tiktok.com') return id(parts[0]) ? out({ platform, id: parts[0], canonical: `https://${host}/${parts[0]}/` }) : out({ platform, problem: 'not-post' });
    if (parts[0] === 't' && id(parts[1])) return out({ platform, id: parts[1], canonical: `https://www.tiktok.com/t/${parts[1]}/` });
    if (/^@/.test(parts[0] || '') && parts[1] === 'video' && /^\d{6,25}$/.test(parts[2] || '')) return out({ platform, handle: normHandle(parts[0]), id: parts[2], canonical: `https://www.tiktok.com/${normHandle(parts[0])}/video/${parts[2]}` });
    return out({ platform, problem: 'not-post' });
  }
  const r = (x) => x === 'reel' || x === 'reels';
  if (r(parts[0]) && id(parts[1])) return out({ platform, id: parts[1], canonical: `https://www.instagram.com/reel/${parts[1]}/` });
  if (parts[0] && !r(parts[0]) && r(parts[1]) && id(parts[2])) return out({ platform, handle: normHandle(parts[0]), id: parts[2], canonical: `https://www.instagram.com/reel/${parts[2]}/` });
  return out({ platform, problem: 'not-post' });
}
const NOT_POST = Object.freeze({
  youtube: 'That is not a YouTube Shorts link. In the YouTube app, open the Short, tap Share, then Copy link, and paste it here.',
  tiktok: 'That is not a link to a TikTok video. In the TikTok app, open the video, tap Share, then Copy link, and paste it here.',
  instagram: 'That is not a link to an Instagram Reel. In the Instagram app, open the Reel, tap Share, then Copy link, and paste it here.'
});
const NO_HANDLE = Object.freeze({
  youtube: 'A YouTube Shorts link does not show which channel posted it, so Tubeline cannot check the account from the link alone.',
  tiktok: 'This short TikTok link does not show which account posted it, so Tubeline cannot check the account from the link alone.',
  instagram: 'This Instagram link does not show which account posted it, so Tubeline cannot check the account from the link alone.'
});
/** The link check for a post he posted by hand. A link must be a YouTube Shorts, TikTok video or Instagram Reel link of the post's
 *  platform; when the link shows a handle, it must be the post's account's handle. A link of any handle on his personal list is
 *  refused and never recorded, and the words never repeat that handle (nor any handle but the brand account's own). A link that shows
 *  no handle needs his confirmation (needsConfirm). {kind, ok, needsConfirm, words, canonical}. kind: empty | not-link | other-site |
 *  wrong-platform | not-post | personal | other-account | used | no-handle | match. */
export function checkPostLink(doc, post, link) {
  const a = accountById(doc, post?.accountId), L = parsePostLink(link), res = (kind, words, x = {}) => ({ kind, ok: false, needsConfirm: false, words, canonical: L.canonical, ...x });
  if (!a) return res('gone', 'That post is no longer planned.');
  const mine = shownHandle(doc, a), name = APP[a.platform];
  if (L.problem === 'empty') return res('empty', 'Paste the post’s link first.');
  if (L.problem === 'not-link') return res('not-link', 'That is not a link. In the app, tap Share, then Copy link, and paste it here.');
  if (L.problem === 'other-site') return res('other-site', 'That link is not from YouTube, TikTok or Instagram. Nothing was recorded.');
  if (L.platform !== a.platform) return res('wrong-platform', `That is ${L.platform === 'instagram' ? 'an' : 'a'} ${APP[L.platform]} link, but this post is for ${name}. Nothing was recorded.`);
  if (L.problem === 'not-post') return res('not-post', NOT_POST[a.platform]);
  if (L.handle) {
    const pers = (doc?.personalAccounts || []).some(p => normHandle(p.handle) === L.handle) || (doc?.accounts || []).some(x => x.handle === L.handle && isPersonalClash(doc, x));
    if (pers) return res('personal', 'That link is from an account on your personal list. Tubeline never records it. If it was a mistake, delete that post in the app.');
    if (L.handle !== a.handle) return res('other-account', `That link is from another account, not ${mine}. Nothing was recorded. Check which account you posted on.`);
  }
  if ((doc?.posts || []).some(p => p.id !== post.id && p.link && p.link === L.canonical)) return res('used', 'That link is already recorded for another post. Nothing was recorded.');
  if (!L.handle) return res('no-handle', `${NO_HANDLE[a.platform]} Was it posted on ${mine}?`, { needsConfirm: true, confirm: `Yes, it is on ${mine}` });
  return { kind: 'match', ok: true, needsConfirm: false, words: `This link is from ${mine}.`, canonical: L.canonical };
}

/* ---------- the phone hand-off card ---------- */
/** R77: would posting this post NOW break today's number or the 2-hour gap? Always checked against the real current time: the brand's
 *  day of `now` (the day it really goes up) and the moment `now`, whatever time it was planned for (early, due or missed). Today's
 *  number counts every other post that holds a time today (posted or still to post). The gap counts posts that went up and posts still
 *  to come, never another post whose time passed without being posted (it is not on the account). null or {kind: 'cap' | 'gap',
 *  cap, others, q (the post too close), label}. */
export function nowClash(doc, p, now = Date.now()) {
  const a = accountById(doc, p?.accountId), b = brandById(doc, a?.brandId); if (!a || !b) return null;
  /* R78: a post over its own day's number is refused as such (the same sentence on every screen), never "post it as planned" */
  const ov = overOf(doc, p, now); if (ov) return { kind: 'over', dc: ov, cap: ov.cap, label: accountLabel(doc, a) };
  /* R78: today's number counts what went up today and today's posts still to post that fit the number (dayCount.counted): never a
   * post in his quiet hours that he is told to move or skip, never a post over the number that he is told to skip */
  const tz = b.timeZone, bday = ymdIn(tz, now), dc = dayCount(doc, a, bday, now), cap = dc.cap, label = accountLabel(doc, a);
  /* R80: a quiet-hours post that was told it may move within today (quietKeep, rescueMoves) keeps that room: posting another post now
   * can't take it, so no two posts are told they may use the same last place of the day */
  const counted = [...dc.counted, ...dc.quietKeep].filter(q => q.id !== p.id), others = counted.length, posted = counted.filter(q => q.state === 'posted' || q.state === 'by-hand').length;
  if (others + 1 > cap) return { kind: 'cap', cap, others, posted, toPost: others - posted, label };
  const skip = new Set([...dc.overIds, ...dc.quiet.map(q => q.id)]);
  /* R80: a suggested time (a pencil: no approved video yet) never stops a real post from going up now */
  const q = holding(doc, a, now, p.id).filter(x => x.state !== 'pencil' && !skip.has(x.id) && !(x.state === 'planned' && Date.parse(x.at) <= now)).find(x => Math.abs(Date.parse(x.at) - now) < MIN_GAP_MIN * 60e3);
  return q ? { kind: 'gap', q, label, cap, others } : null;
}
/** The sentence for a nowClash (the same on the hand-off card and in the store's refusals). planned: how to say its own time. */
function clashWords(doc, c, p, planned, now) {
  if (!c) return '';
  const b = brandById(doc, accountById(doc, p.accountId)?.brandId), ptz = phoneTz(doc);
  if (c.kind === 'over') return c.dc.postWords;
  if (c.kind === 'cap') {
    const parts = [c.posted ? `${c.posted} posted` : '', c.toPost ? `${c.toPost} still to post` : ''].filter(Boolean).join(', ');
    /* R83 (reviewers R82): "today" here is the brand's day; when that is not his phone's day, the brand's date is said instead */
    const td = brandToday(doc, b, now), isT = td === 'today', its = isT ? 'today’s' : 'that day’s', num = isT ? 'today’s number' : 'the number for that day';
    /* R80: never "2 of 1": when more went up than today's number allows, the count and the number are said apart */
    const head = !c.cap ? `Not ${td}: ${c.label} allows no posts ${td}.` : c.others > c.cap ? `Not ${td}: ${c.label} already has ${c.others} posts ${td} (${parts}), and ${num} is ${c.cap}.` : `Not ${td}: ${c.label} already has ${c.others} of ${c.cap} ${c.cap === 1 ? 'post' : 'posts'} ${td} (${parts}).`;
    /* R78: never advise skipping a post that already went up: only the ones still to post can be skipped */
    return `${head} ${planned ? `Post this one ${planned} as planned${c.toPost ? `, or skip one of ${its} planned posts first` : ''}.` : `Skip this one${c.toPost ? `, or skip one of ${its} planned posts first and come back` : ''}.`}`;
  }
  const q = c.q, past = Date.parse(q.at) <= now, gap = `Keep at least ${GAP_WORDS} between two posts on ${c.label}: “${q.title}” ${past ? 'went up' : 'is planned'} at ${timeWords(doc, b, q.at)}.`;   /* R86: the zone named, like gapProblem */
  const from = new Date(Date.parse(q.at) + MIN_GAP_MIN * 60e3).toISOString();
  /* R80: for a post opened before its time, the gap is only why it can't go up EARLY: say when it could (from the end of the gap) as
   * well as its own planned time, so the 2-hour rule is never given as the reason it can't go up at all */
  return `Not now: ${gap} ${planned ? (past && Date.parse(from) < Date.parse(p.at) ? `You can post this one early from ${clockWords(from, ptz)} your time, or ${planned} as planned.` : `Post this one ${planned} as planned.`) : past ? `You can post this one from ${clockWords(from, ptz)} your time, or skip it.` : `Move “${q.title}” later on the Calendar, or skip one of them.`}`;
}
/** R79: a post's planned time with the BRAND's day relative to the brand's today ("tomorrow (Mon) at 7:00 PM New York time (12:00 AM
 *  your time)"), for the sentences that count "today" as the brand's day (nowClash). */
function brandPlanned(doc, b, iso, now) {
  const tz = b?.timeZone, ptz = phoneTz(doc), d = ymdIn(tz, Date.parse(iso)), t = ymdIn(tz, now), wd = WEEKDAYS_SHORT[weekdayOf(d)];
  /* R83 (reviewers R82: "tomorrow (Mon)" on a page whose heading is "Mon, Dec 14"): "today" and "tomorrow" are said only when the brand's
   * day and his phone's day are the same day, both now and at that time. Otherwise the brand's date, and his day in the bracket, counted
   * on his phone the way the page heading, reminders and Calendar tabs count it: "Mon, Dec 14, 6:45 PM New York time (11:45 PM your
   * time, today)". */
  if (t !== ymdIn(ptz, now) || d !== ymdIn(ptz, Date.parse(iso))) {
    const pd = phoneDay(doc, iso, now).replace(/^tomorrow \((\w+)\)$/, 'tomorrow $1');   /* "tomorrow Tue", never brackets in brackets */
    return `${dayWords(iso, tz)}, ${clockWords(iso, tz)} ${tzWords(tz)} (${sameClock(doc, b, iso) ? `${pd} on your phone` : `${clockWords(iso, ptz)} your time, ${pd}`})`;
  }
  const day = d === t ? 'today' : d === addDays(t, 1) ? `tomorrow (${wd})` : wd;
  /* R82: timeWords (his time in brackets, with both weekdays when the clocks are on different days); the brand's weekday is said once */
  return `${day} at ${timeWords(doc, b, iso).replace(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) /, '')}`;
}
/** R82 (reviewers R81: "Move it to 6:45 PM New York time" at 11:40 PM read as five minutes from now, though it meant Monday): a time a
 *  post can move to, with its day whenever that is not the brand's today: "6:45 PM New York time (11:45 PM your time)" today, else
 *  "tomorrow (Mon) at 6:45 PM New York time (11:45 PM your time)" or "Tue at …". */
export function dayAt(doc, b, iso, now = Date.now()) { const s = brandPlanned(doc, b, iso, now); return s.startsWith('today at ') ? s.slice(9) : s; }
/** R76: a post he opens before its time (it is planned for later today or a later day). If he posts it now it counts as posted NOW:
 *  today's row, today's number and the 2-hour gap around now, on every screen (store.ACTIONS.markPosted moves its time to the moment
 *  he marked it). {words, problem, accepted, wait, go, waitHref} or null when the post is not early. problem: why posting it now would
 *  break today's number or the gap ('' = it would not; nowClash). */
export function earlyPost(doc, p, now = Date.now()) {
  const v = postView(doc, p, now); if (v.state !== 'planned' || !v.account || !v.brand) return null;
  const b = v.brand, ptz = phoneTz(doc);
  const pday = ymdIn(ptz, Date.parse(p.at)), today = ymdIn(ptz, now), off = Math.round((Date.parse(zonedIso(pday, '12:00', ptz)) - Date.parse(zonedIso(today, '12:00', ptz))) / DAY);
  const planned = `${phoneDay(doc, p.at, now)} at ${v.phoneTime}`;
  const plannedFull = `${planned}${sameClock(doc, b, p.at) ? '' : ` your time (${timeWords(doc, b, p.at).replace(/ \(.*\)$/, '')})`}`;
  /* R79: "as planned" names the BRAND's day (the day nowClash counts as "today"), so "already has 2 of 2 posts today" and "post this one
   * tomorrow (Mon)" never speak of two different days */
  const nc = nowClash(doc, p, now), over = nc?.kind === 'over';
  /* R79: a planned time in his quiet hours is never "as planned" and never "Wait until then": the card says what its badge, Today, the
   * Calendar and the account page say (postView: move it to the nearest allowed time, or skip it; over the number: skip it), with Move
   * (when a time is allowed) and Skip */
  const quiet = v.quiet && !over;
  const problem = quiet ? `Not at that time: ${phoneWd(doc, p.at, now)}${v.phoneTime} on your phone is inside your quiet hours, so ${v.fix?.advice || 'skip it'}.` : clashWords(doc, nc, p, brandPlanned(doc, b, p.at, now), now);
  /* R80: the move offered is rescueMoves' (the same time Today, Needs you and the Calendar offer): a quiet post's allowed time, or an
   * over post's free day ("Skip or move" is then true) */
  const offer = (quiet || over) ? v.offer : null, moveAt = offer?.at || '';
  /* R85 (reviewers R85: at 2:15 AM in London "posted today" meant Monday to him, but markPosted counts it on the brand's day, Sunday in
   * Chicago, on Today, the Calendar, Brands home and the account page): name the brand's day whenever it is not his phone's day */
  const nowIso = new Date(now).toISOString(), countsOn = ymdIn(b.timeZone, now) === ymdIn(ptz, now) ? 'today' : `on ${dayWords(nowIso, b.timeZone)} (${tzWords(b.timeZone)})`;
  /* R87 (reviewers R87: "it counts as posted on Mon, Dec 14 (New York time) … not tomorrow (Mon) at 11:30 AM" named one date twice as if
   * they differed): when posting now keeps it on the same brand day, only the time changes, and the sentence says so with the time now */
  const nowClock = `now, ${clockWords(nowIso, ptz)} your time`, sameDay = ymdIn(b.timeZone, now) === ymdIn(b.timeZone, Date.parse(p.at)), plannedYour = `${planned}${sameClock(doc, b, p.at) ? '' : ' your time'}`;
  const counts = sameDay ? `it still counts ${countsOn}; only the time changes: it is recorded at the time you mark it (${nowClock}) instead of ${plannedYour}`
    : `it counts as posted ${countsOn}, at the time you mark it (${nowClock}), not ${plannedYour}`;
  return { words: `This is planned for ${plannedFull}. Post it now anyway? If you do, ${counts}.`,
    chosen: `You chose to post it now. It was planned for ${plannedFull}; ${sameDay ? `it still counts ${countsOn} and is recorded at the time you mark it` : `it counts as posted ${countsOn}, at the time you mark it`}.`,
    problem: over ? overMove(problem, offer) : problem, over, quiet, moveAt, moveWords: moveAt ? `Move it to ${offer.words}` : '', accepted: !!p.earlyAt && !quiet,
    wait: over || quiet ? 'Back to Today' : 'Wait until then', go: 'Post it now anyway', waitHref: over || quiet ? '#/today' : off >= 0 && off <= CAL_DAYS.to ? `#/calendar?day=${off}` : '#/today' };
}
/** R77: a post he opens after its time (due now, or missed: its time passed more than an hour ago, today or an earlier day). Like an
 *  early one, it counts as posted at the moment he marks it: today's row, today's number and the gap around now (markPosted moves its
 *  time), never the planned time. Before the steps show, today's number and the gap are checked against now (nowClash); when either
 *  would break, the card says so and shows no steps. {missed, words, problem, back, backWords} or null when the post is not late. */
export function latePost(doc, p, now = Date.now()) {
  const v = postView(doc, p, now); if (!(v.state === 'due' || v.state === 'missed') || !v.account || !v.brand) return null;
  const missed = v.state === 'missed', b = v.brand, ptz = phoneTz(doc);
  const words = 'If you post it now, it counts as posted at the time you mark it.';
  /* R80 (owner, 13 Dec 2026): a missed post is not posted late: the card offers the next free time (Move it there, the main action) or
   * Skip, and shows no steps until it is moved and due again. An over post that is due offers its free day the same way. */
  const offer = missed || v.over ? v.offer : null;
  const problem = missed && !v.over ? v.words : v.over ? overMove(clashWords(doc, nowClash(doc, p, now), p, '', now), offer) : clashWords(doc, nowClash(doc, p, now), p, '', now);
  return { missed, words, problem, back: '#/today', backWords: 'Back to Today', clockNow: clockWords(new Date(now).toISOString(), ptz),
    moveAt: offer?.at || '', moveWords: offer ? `Move it to ${offer.words}` : '' };
}
/** The hand-off card for one post (#/handoff/<postId>), full screen in the brand's colour. Step 1: switch the app to the handle. Step 2:
 *  "Which account is shown at the top?" (the brand handle, My personal account, Another account). The caption appears only after he
 *  answered with the brand handle (post.handoffAt, store.ACTIONS.answerHandoff). The platform's upload page is a plain link in his own
 *  workspace (the page's security policy allows plain links; nothing is fetched); in the demo it is words only. Never a download.
 *  {ok, refuse, ...} */
export function handoffSteps(doc, postId, now = Date.now()) {
  const p = (doc?.posts || []).find(x => x.id === postId), v = postView(doc, p, now), a = v.account, b = v.brand;
  const base = { ok: false, post: p || null, account: a || null, brand: b || null, back: '#/today', backWords: 'Back to Today' };
  if (!p || !a || !b) return { ...base, refuse: 'That post is no longer planned.' };
  if (isPersonalClash(doc, a)) return { ...base, refuse: `This account is on your personal list, so nothing is ever posted to it. ${PERSONAL_RESUME}` };
  if (a.paused) return { ...base, refuse: `${handleWords(a)} is paused (${pausedWhy(doc, a)}), so this post is held. Start the account again first.` };
  if (v.state === 'posted' || v.state === 'by-hand') return { ...base, refuse: 'This post is already marked as posted.', done: true };
  if (v.state === 'skipped') return { ...base, refuse: 'You skipped this post.' };
  if (v.state === 'pencil' || v.state === 'lapsed') return { ...base, refuse: 'This is only a suggested time. Approve the video first; then its post gets its steps.' };
  /* R76: before its time, the card first asks whether to post it now anyway; the steps show only after he says yes, and never while
   * posting it now would break today's number or the gap */
  const early = earlyPost(doc, p, now), late = early ? null : latePost(doc, p, now);
  const hold = (!!early && (!early.accepted || !!early.problem)) || (!!late && !!late.problem);
  /* the one sentence every step refuses with while the card holds (answerHandoff, markPosted) */
  const holdWords = !hold ? '' : early ? (early.problem || early.words) : late.problem;
  const h = a.handle, demo = doc.mode === MODE.DEMO, app = APP[a.platform], answered = !!p.handoffAt;
  const switchHow = { youtube: 'In the YouTube app, tap your profile picture, then Switch account, and pick the channel.', tiktok: 'In the TikTok app, go to Profile, tap your name at the top, and pick the account.', instagram: 'In the Instagram app, go to your profile, tap your name at the top, and pick the account.' }[a.platform];
  const web = { youtube: ['https://www.youtube.com/upload', 'YouTube’s upload page'], tiktok: ['https://www.tiktok.com/upload', 'TikTok’s upload page'], instagram: ['', ''] }[a.platform];
  const open = demo ? { href: '', words: `Demo: in your own workspace this step opens the ${app} app on your phone${web[0] ? `, or ${web[1]} on a computer` : ''}. Nothing opens in the demo.` }
    : web[0] ? { href: web[0], words: `On your phone, open the ${app} app. On a computer you can use ${web[1]} instead; check the account at the top there too.`, linkWords: `Open ${web[1]}` }
      : { href: '', words: 'Open the Instagram app on your phone (Reels are posted from the app).' };
  const cap = p.caption || (() => { const f = (doc.finished || []).find(x => x.id === p.finishedId), ap = f && (doc.approvals || []).find(x => x.id === f.approvalId), c = ap?.captions || f?.captions; if (!c) return null; return a.platform === 'youtube' ? { title: c.youtube.title, text: c.youtube.description } : { title: '', text: c[a.platform] || '' }; })();
  const remind = [a.platform === 'youtube' && b.rules === 'fan-lore' ? 'Set “Made for kids” to No.' : '', 'Choose the visibility as you post it.', b.rules === 'fan-lore' ? 'Keep “fan-made” in the caption.' : '', b.rules === 'health' ? 'If the video has a paid link, switch on the platform’s paid partnership setting too.' : ''].filter(Boolean);
  const colour = b.logo?.colour || '#4A4A52', video = (doc.finished || []).find(x => x.id === p.finishedId) || null;
  /* the AI label: the same answer (brands.needsAiLabel) as the Approve checklist's reminder, named for this platform */
  const ai = aiLabelWords(video, a.platform);
  return { ...base, ok: true, refuse: '', state: v.state, stateWords: v.over ? `Over ${v.over.isToday ? 'today’s' : 'this day’s'} number` : hold && v.quiet ? 'In your quiet hours' : hold && v.state === 'missed' ? 'Missed' : v.words, colour, ink: inkOn(colour), handle: h, platform: a.platform, platformName: ACCOUNT_NAME[a.platform], app,
    /* R87 (reviewers R87: after 11 PM Chicago a post on the brand's today but his phone's tomorrow lost its date): the time alone only
     * when the post is on today on BOTH clocks; otherwise its date (dateTimeWords) */
    head: `${b.name} · ${ACCOUNT_NAME[a.platform]} · ${ymdIn(b.timeZone, Date.parse(p.at)) === ymdIn(b.timeZone, now) && ymdIn(phoneTz(doc), Date.parse(p.at)) === ymdIn(phoneTz(doc), now) ? v.time : dateTimeWords(doc, b, p.at)}`, title: p.title, early, late, hold, holdWords,
    step1: hold ? null : { words: `Open the ${app} app and switch to ${h}.`, how: switchHow },
    step2: hold ? null : { question: 'Which account is shown at the top?', answers: [{ id: 'brand', label: h }, { id: 'personal', label: 'My personal account' }, { id: 'other', label: 'Another account' }], answered },
    step3: answered && !hold ? { caption: cap, copy: cap?.title ? 'Copy title' : '', copyText: 'Copy caption', file: demo ? 'Demo: there is no video file. This is what the steps look like.' : 'The video is on your phone from Studio’s export. This page never downloads anything.', open, ai, remind } : null,
    step4: answered && !hold ? { words: 'After posting, paste the post’s link here. Tubeline checks it is from ' + h + '.', field: 'The post’s link', button: 'Check and mark as posted' } : null,
    skip: 'Skip this post' };
}
/** The text colour on a brand colour: white when it reaches 4.5:1 contrast there, else Tubeline's ink (#0F0F0F). */
export function inkOn(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return '#FFFFFF';
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, n = parseInt(m[1], 16);
  const L = 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (L + 0.05) >= 4.5 ? '#FFFFFF' : '#0F0F0F';
}
/** The answers to "Which account is shown at the top?" that are refused (nothing recorded): the sentence the card shows, in red for
 *  personal. The brand's handle is the only answer that shows the caption. */
export function handoffAnswerWords(doc, post, answer) {
  const a = accountById(doc, post?.accountId), h = a ? shownHandle(doc, a) : 'the brand account';
  if (answer === 'personal') return `Stop. Never post a brand video on your personal account. Switch the app to ${h}, then answer again. Nothing was recorded.`;
  if (answer === 'other') return `Switch the app to ${h} first. The caption stays hidden until ${h} is shown at the top.`;
  return '';
}

/* ---------- the Mac's copy ---------- */
/** His copy of a finished video's file on this computer, once it is posted on every account he approved it for. A web page can delete
 *  only a file inside a folder he gave it (Chrome or Edge: "Choose folder", then permission to change it); it can never delete a file
 *  it saved as a download, and Safari can do neither for folders on a Mac. Tubeline has no folder of his yet, so it tells him which file
 *  to delete, and he presses "I deleted it" (store.ACTIONS.forgetMacCopy). Demo: no files at all.
 *  {state: 'demo' | 'none' | 'wait' | 'offer' | 'done', words, file, where, how, button} */
/** The demo's one line about the Mac's copy (macCopyState and Today say it). */
export const MAC_DEMO_WORDS = 'Demo: there are no video files on this computer, so there is nothing to delete.';
export function macCopyState(doc, finishedId) {
  const f = (doc?.finished || []).find(x => x.id === finishedId);
  if (!f) return { state: 'none', words: 'That video is no longer in the workspace.' };
  if (doc.mode === MODE.DEMO) return { state: 'demo', words: MAC_DEMO_WORDS };
  if (f.state !== 'approved') return { state: 'none', words: 'Not approved yet, so its file stays.' };
  /* R80 (reviewers R80: after Tubeline deleted it, the screens said "You deleted…"): who deleted it is kept (macCopy.by) and said */
  const ap = (doc.approvals || []).find(x => x.id === f.approvalId), ids = ap?.accountIds || [];
  const done = ids.filter(id => (doc.posts || []).some(p => p.finishedId === f.id && p.accountId === id && (p.state === 'posted' || p.state === 'by-hand')));
  const skipped = ids.filter(id => !done.includes(id) && (doc.posts || []).some(p => p.finishedId === f.id && p.accountId === id && p.state === 'skipped'));
  /* R81 (reviewers R80: "once every account had posted it" was said when he had skipped one): the same facts as the posted words */
  if (f.macCopy?.deletedAt) return f.macCopy.by === 'tubeline'
    ? { state: 'done', words: `Tubeline deleted ${f.macCopy?.saved?.name || f.fileName || 'its video file'} from iCloud Drive once it was posted on ${skipped.length ? 'every account you did not skip' : 'every account'}, so it is gone from this Mac and from your iPhone. It stays in Recently Deleted for 30 days. Nothing more to do.` }
    : { state: 'done', words: 'You deleted its copy on this computer. Nothing more to do.' };
  const togo = ids.length - done.length - skipped.length;
  /* R82 (reviewers R81): a skipped account is counted out here too, as in the 'done' words: the copy goes after the last account he did not skip */
  if (togo > 0) return { state: 'wait', words: skipped.length
    ? `Posted on ${done.length} of ${ids.length - skipped.length} accounts (you skipped ${skipped.length}). Its copy on this computer stays until it is posted on every account you did not skip.`
    : `Posted on ${done.length} of ${ids.length} accounts. Its copy on this computer stays until it is posted on all of them.` };
  /* R80 (reviewers R80): Tubeline deletes a file itself only when it saved that file into his iCloud Drive folder (macCopy.saved: the
   * folders and name it used then, so moving a post later never changes where it looks). Anything else is where he saved it. */
  const b = brandById(doc, f.brandId), folder = doc.schedule?.folder, saved = folder && f.macCopy?.saved?.parts?.length ? f.macCopy.saved : null;
  const file = saved?.name || f.fileName || 'its video file', ph = saved ? { parts: saved.parts, words: saved.parts.join(' › ') } : null;
  const where = saved ? `the iCloud Drive folder ${ph.words}` : f.source === 'folder' ? `your Tubeline › finished › ${b?.slug || 'brand'} folder` : 'where you saved it from Studio (usually your Downloads folder)';
  const posted = `Posted on ${done.length === ids.length ? 'all its accounts' : `${done.length} of ${ids.length} accounts (you skipped ${skipped.length})`}.`;
  /* R83 (owner, 13 Dec 2026: copies on the Mac are deleted automatically once a video is posted on all its accounts): with his iCloud
   * Drive folder picked in Chrome, Tubeline deletes the copy it saved there by itself while it is open in Chrome (js/icloud.js
   * autoDeletePosted, Live only). This state shows only until that happens; Delete it now is for when Chrome wants his OK again (a page
   * may not ask Chrome for it without his press). Else it says which file to delete and he presses I deleted it. */
  if (saved) return { state: 'auto', file, where, path: ph, button: 'Delete it now',
    words: `${posted} Tubeline deletes ${file} from ${where} by itself while Tubeline is open in Chrome. It is one file in iCloud Drive, so it goes from this Mac and from your iPhone too (it stays in Recently Deleted for 30 days).`,
    how: `If it is still here, Chrome wants your OK to change files in ${folder.name} again: press Delete it now and allow it.` };
  return { state: 'offer', file, where, path: null, button: 'I deleted it',
    words: `${posted} You can delete ${file} from ${where} on this Mac now.`,
    how: 'Tubeline cannot delete it for you: a web page may delete only files it saved into a folder you gave it, and Tubeline did not save this one there. In Finder, move the file to the Bin, then press I deleted it.' };
}
/** R80 (owner, 13 Dec 2026): where a finished video goes for his phone: iCloud Drive › Tubeline › <brand> › <date>. The date is the brand's
 *  day of its first planned (or posted) post, else the day it was approved, else the day it was made. {parts, words, brand, date} */
export const PHONE_LAYOUT = 'a folder for each brand and day';
export function phonePath(doc, f) {
  const b = brandById(doc, f?.brandId), tz = b?.timeZone || phoneTz(doc);
  const first = (doc?.posts || []).filter(p => p.finishedId === f?.id && ['planned', 'posted', 'by-hand'].includes(p.state)).map(p => p.movedFrom && p.state !== 'planned' ? p.movedFrom : p.at).sort()[0];
  const ap = (doc?.approvals || []).find(x => x.id === f?.approvalId), when = first || ap?.at || ap?.createdAt || f?.madeAt || new Date().toISOString();
  const brand = String(b?.name || 'No brand').replace(/[\\/:*?"<>|]+/g, '-').trim(), date = ymdIn(tz, Date.parse(when) || Date.now());
  return { parts: ['Tubeline', brand, date], words: `Tubeline › ${brand} › ${date}`, brand, date };
}
/** R80: the "iCloud Drive folder" row in Settings > Brands and accounts. A web page can save or delete files only inside a folder he
 *  gave it in Chrome or Edge (File System Access: "choose a folder", then allow it to change files there); Safari cannot. In the demo
 *  there are no files: nothing is ever saved or deleted. {state: 'demo' | 'none' | 'picked', words, how, button} */
export function phoneFolder(doc) {
  /* R80 (reviewers R80): honest about what is built. Nothing saves finished videos into this folder yet (Studio's export still saves to
   * Downloads), and deleting a file in iCloud Drive deletes it on his iPhone too. Plain words, no "<brand>" placeholders.
   * R83 (owner, 13 Dec 2026; reviewers R82): the copy is deleted automatically once the video is posted on every account he did not skip
   * (js/icloud.js autoDeletePosted, while Tubeline is open in Chrome), as he decided; no press needed. Short sentences, one per line
   * (`lines`; `words` is all of them). */
  /* R85 (reviewers R84: the row read as if deleting works today): two groups, "Now" (what happens today) and "When it is built" (the
   * future tense), and no dangling "Then:". `lines` is both groups in order; `groups` is what Settings draws. */
  /* R88 (reviewers R87: in Live, "When it is built: You pick your iCloud Drive folder once" stood next to a "Pick the folder" button
   * whose help says "You can pick it now", and the "Now" line began "In your own workspace:" although Live IS his own workspace):
   * picking the folder already works in Live, so the pick line is under "When it is built" only in the demo, where nothing can be
   * picked; Live says under "Now" that the folder can be picked (or is picked) and that Tubeline does not use it yet, and its Studio
   * line has no "In your own workspace:" in front. */
  const demo = doc?.mode === MODE.DEMO;
  const later = [
    ...(demo ? ['You pick your iCloud Drive folder once, in Chrome.'] : []),
    'Tubeline saves each finished video into a folder for its brand and day, like Tubeline › Home Fit Basics › 2026-12-14.',
    'Once that video is posted on every account you did not skip, Tubeline deletes it from that folder by itself, while Tubeline is open in Chrome. You will not need to press anything.',
    'Deleting it there deletes it from this Mac and from your iPhone too. It stays in Recently Deleted for 30 days.',
    'Tubeline will only ever delete a video it saved there itself.'
  ];
  const nowStudio = 'Studio saves finished videos to your Downloads folder, and Today tells you which file to delete once a video is posted on every account you did not skip. Nothing is saved into iCloud Drive yet, so Tubeline deletes nothing there.';
  const nowOwn = demo ? `In your own workspace: ${nowStudio}` : nowStudio;
  const out = (x, nowLines) => ({ ...x, groups: [{ title: 'Now', lines: nowLines }, { title: 'When it is built', lines: later }], lines: [...nowLines, ...later], words: [...nowLines, ...later].join(' ') });
  if (demo) return out({ state: 'demo', button: '', how: '' }, ['Demo: there are no video files, so nothing is ever saved to iCloud Drive or deleted, and no folder can be picked.', nowOwn]);
  const f = doc?.schedule?.folder;
  if (f) return out({ state: 'picked', button: 'Pick another folder', how: 'Only Chrome or Edge on this Mac can do this. If Chrome asks again, allow Tubeline to change files in that folder.' }, [`Picked: ${f.name}. Tubeline does not use the folder yet.`, nowOwn]);
  return out({ state: 'none', button: 'Pick the folder', how: 'You can pick it now in Chrome or Edge: choose iCloud Drive (or a folder in it), then allow Tubeline to change files there. Safari cannot do this.' }, ['Not picked yet. You can pick the folder now; Tubeline does not use it yet.', nowOwn]);
}
/** Every finished video whose Mac copy can be deleted now (state 'offer'), for Today's Needs you footer. */
export const macCopyOffers = (doc) => (doc?.finished || []).map(f => ({ finished: f, ...macCopyState(doc, f.id) })).filter(x => x.state === 'offer' || x.state === 'auto');

/* ---------- self check ---------- */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const C = await import('./contracts.js'), F = await import('./fixtures.js'), Bm = await import('./brands.js'), now = Date.now();
    const d = C.migrate(F.demoWorkspace()), ug = Bm.brandBySlug(d, 'untold-games'), hf = Bm.brandBySlug(d, 'home-fit');
    const ugyt = Bm.accountOn(d, ug.id, 'youtube'), ugtt = Bm.accountOn(d, ug.id, 'tiktok'), ugig = Bm.accountOn(d, ug.id, 'instagram'), hftt = Bm.accountOn(d, hf.id, 'tiktok'), hfig = Bm.accountOn(d, hf.id, 'instagram');
    ok(d.schema === 15 && d.demoDay === ymdIn(phoneTz(d), now) && d.schedule.phoneTz, 'fresh demo: schema 15, example posts made for today, a phone time zone');
    ok(weekdayOf('2026-12-14') === 0 && weekdayOf('2026-12-13') === 6, 'weekdayOf: Monday is 0, Sunday 6');
    ok(patternProblem(hftt, [2, 2, 2, 2, 2, 1, 1]) === '' && patternProblem(hftt, [3, 2, 2, 2, 2, 1, 1]).startsWith('Monday: 3 is more') && patternProblem(hftt, [0, 0, 0, 0, 0, 0, 0]) !== '' && patternProblem(hftt, [1, 1]) !== '' && patternProblem(hftt, null) === '', 'patternProblem: above his number, all zero, wrong length refused; null allowed');
    { const mon = '2026-12-14', sat = '2026-12-19';
      ok(slotsForDay(d, hftt, mon).cap === 2 && slotsForDay(d, hftt, sat).cap === 1 && slotsForDay(d, hftt, sat).slots.length === 1, 'slotsForDay: the weekday pattern decides the day’s number (Mon 2, Sat 1)');
      ok(slotsForDay(d, ugig, ymdIn(ug.timeZone, now)).cap === 1, 'slotsForDay: a week-1 account posts 1 a day');
      ok(slotsForDay(d, { ...hftt, paused: { at: '', why: 'x' } }, mon).cap === 0, 'slotsForDay: a paused account gets no times'); }
    { /* quiet hours follow HIS phone: a brand in London posting at 10:00 is 04:00 in Chicago */
      const w = { ...d, schedule: { phoneTz: 'America/Chicago' } }, lon = { ...ug, id: 'b_lon', timeZone: 'Europe/London' }, a = { ...ugtt, id: 'a_lon', brandId: 'b_lon', pattern: null, slots: { ...ugtt.slots, times: ['10:00', '18:00'] } };
      const w2 = { ...w, brands: [...w.brands, lon], accounts: [...w.accounts, a] }, s = slotsForDay(w2, a, '2026-12-14');
      ok(s.slots.map(x => x.time).join() === '18:00' && s.dropped[0]?.time === '10:00' && /quiet hours/.test(s.dropped[0].why) && inQuiet(w2, s.dropped[0].at), 'quiet hours: a London 10:00 slot is 4:00 AM on his phone in Chicago, so it is not used');
      ok(quietClash(w2, a, now).length === 1 && quietHours(w2).words.includes('Chicago time'), 'quietClash and quietHours words'); }
    { const all = d.posts.filter(p => p.example && ['planned', 'posted'].includes(p.state));
      ok(all.length > 10 && all.every(p => !inQuiet(d, p.at) && hmIn(Bm.brandById(d, p.brandId).timeZone, p.at) >= '09:00'), `example posts never fall in his quiet hours or before 9:00 brand time (${all.length} checked)`);
      ok(d.accounts.every(a => { const l = holding(d, a, now).map(p => Date.parse(p.at)).sort(); return l.every((t, i) => !i || t - l[i - 1] >= MIN_GAP_MIN * 60e3); }), 'example posts keep the 2-hour gap');
      ok(d.posts.some(p => p.example && p.state === 'skipped') && dueNow(d, now).some(v => v.state === 'missed' && v.account.id === hfig.id), 'example data: one skipped post and one missed post (Home Fit Basics’ Instagram)'); }
    { const tg = Bm.approveTargets(d, d.finished.find(f => f.id === 'fin_ug_43'), now);
      ok(tg.every(t => t.state === 'ready' && !inQuiet(d, t.at) && gapOk(d, t.account, t.at, '', now)), 'approveTargets asks freeSlot: no quiet hours, the gap kept'); }
    { const pl = planNextDays(d, now);
      ok(pl.pencils.length >= 3 && pl.videos === 3 && pl.pencils.every(p => !inQuiet(d, p.at) && Date.parse(p.at) > now && Date.parse(p.at) < now + 4 * DAY) && !pl.refuse, `planNextDays: suggests times for the 3 videos waiting (${pl.words})`);
      ok(pl.pencils.every(p => Bm.canPost(d, Bm.accountById(d, p.accountId))) && /no brand yet/.test(pl.words), 'planNextDays: only accounts that can post; the video with no brand is left out and said so');
      const w = { ...d, posts: [...d.posts, ...pl.pencils.map(p => C.brandPost(p))] }, f = w.finished.find(x => x.id === 'fin_ug_43'), t = Bm.approveTargets(w, f, now), pen = pl.pencils.filter(p => p.finishedId === f.id);
      ok(t.filter(x => x.state === 'ready').every(x => pen.some(p => p.accountId === x.account.id && p.at === x.at && x.pencilId === p.id)), 'the Approve screen offers the time Plan the next 3 days kept for that video');
      ok(planNextDays({ ...d, finished: [] }, now).refuse.startsWith('Nothing to plan'), 'planNextDays refuses when nothing is waiting');
      const pers = { ...w, personalAccounts: [...w.personalAccounts, C.personalAccount({ platform: 'tiktok', handle: ugtt.handle })] };
      ok(!planNextDays(pers, now).pencils.some(p => p.accountId === ugtt.id) && calendarRows(pers, 1, now).brands.flatMap(x => x.rows).find(r => r.account.id === ugtt.id).blocked === 'personal', 'a personal-list account never gets a suggestion and its Calendar row shows no posts'); }
    { const p = d.posts.find(x => x.example && x.state === "planned" && Date.parse(x.at) > now + 3 * 36e5 && ymdIn(phoneTz(d), Date.parse(x.at)) !== ymdIn(phoneTz(d), now)), at = allowedTimes(d, p, now);
      ok(at.length > 0 && at.every(x => moveProblem(d, p, x, now) === '') && at.includes(p.at), 'allowedTimes: every time offered passes moveProblem');
      const tz = Bm.brandById(d, p.brandId).timeZone, early = zonedIso(ymdIn(tz, Date.parse(p.at)), '08:00', tz);
      ok(moveProblem(d, p, early, now) !== '' && moveProblem(d, p, new Date(Date.parse(p.at) + DAY).toISOString(), now).includes('same day') && moveProblem(d, p, new Date(now - 60e3).toISOString(), now) !== '', 'moveProblem: quiet or early times, another day and the past are refused'); }
    { const p = d.posts.find(x => x.accountId === ugtt.id && x.state === 'planned');
      ok(checkPostLink(d, p, '').kind === 'empty' && checkPostLink(d, p, 'hello there').kind === 'not-link' && checkPostLink(d, p, 'https://example.com/x').kind === 'other-site', 'link check: empty, not a link, another site');
      ok(checkPostLink(d, p, 'https://www.tiktok.com/@untoldgames.ex/video/7400000000000000123?lang=en').kind === 'match' && checkPostLink(d, p, 'tiktok.com/@UntoldGames.ex/video/7400000000000000123').ok, 'link check: the account’s own TikTok video link matches (any capitals, no https)');
      const pers = checkPostLink(d, p, 'https://www.tiktok.com/@your.personal.tt/video/7400000000000000999');
      ok(pers.kind === 'personal' && !pers.words.includes('your.personal') && !pers.ok, 'link check: a personal handle is refused and never repeated');
      const oth = checkPostLink(d, p, 'https://www.tiktok.com/@someone.else/video/7400000000000000999');
      ok(oth.kind === 'other-account' && !oth.words.includes('someone.else') && oth.words.includes(ugtt.handle), 'link check: another account is refused without naming it');
      ok(checkPostLink(d, p, 'https://vm.tiktok.com/ZMabc123/').needsConfirm && checkPostLink(d, p, 'https://www.instagram.com/reel/Cabc123xyz/').kind === 'wrong-platform' && checkPostLink(d, p, 'https://www.tiktok.com/@untoldgames.ex').kind === 'not-post', 'link check: a short link needs his confirmation; a Reel link on a TikTok post and a profile link are refused');
      const y = d.posts.find(x => x.accountId === ugyt.id && x.state === 'planned'), i = d.posts.find(x => x.accountId === ugig.id && x.state === 'planned');
      ok(checkPostLink(d, y, 'https://youtube.com/shorts/abcDEF12345?si=x').needsConfirm && checkPostLink(d, y, 'https://youtu.be/abcDEF12345').needsConfirm && checkPostLink(d, y, 'https://www.youtube.com/watch?v=abcDEF12345').kind === 'not-post', 'link check: YouTube Shorts links carry no handle (confirm); a watch link is not a Shorts link');
      ok(!i || (checkPostLink(d, i, `https://www.instagram.com/${ugig.handle.slice(1)}/reel/Cabc123xyz/`).ok && checkPostLink(d, i, 'https://www.instagram.com/your.personal.ig/reel/Cabc123xyz/').kind === 'personal' && checkPostLink(d, i, 'https://www.instagram.com/p/Cabc123xyz/').kind === 'not-post'), 'link check: Instagram Reels with and without a handle; a personal Reel refused'); }
    { /* R77: a late post whose posting now would break today's number or the gap is held, so take one whose steps show */
      /* an early one counts once he said "Post it now anyway" (earlyAt), as long as it fits today's number and the gap */
      const dE = { ...d, posts: d.posts.map(x => x.state === 'planned' && Date.parse(x.at) > now ? { ...x, earlyAt: new Date(now).toISOString() } : x) };
      /* R80: late at night no example post may go up now (a missed one is only moved or skipped): then one made due now, alone on its account */
      let p = dueNow(d, now).map(v => v.post).find(x => !handoffSteps(d, x.id, now).hold) || dE.posts.find(x => x.state === 'planned' && !handoffSteps(dE, x.id, now).hold);
      if (!p) { const x = d.posts.find(y => y.accountId === ugtt.id && y.state === 'planned'); p = { ...x, at: new Date(now - 10 * 60e3).toISOString() }; dE.posts = [...dE.posts.filter(y => y.accountId !== ugtt.id), p]; }
      const h = handoffSteps(dE, p.id, now);
      ok(h.ok && h.step2.answers.map(a => a.id).join() === 'brand,personal,other' && h.step3 === null && h.step4 === null, 'hand-off: the caption is hidden until he answers with the brand handle');
      const h2 = handoffSteps({ ...dE, posts: dE.posts.map(x => x.id === p.id ? { ...x, handoffAt: new Date(now).toISOString() } : x) }, p.id, now);
      ok(h2.step3?.caption?.text && /Demo/.test(h2.step3.open.words) && !h2.step3.open.href && /no video file/.test(h2.step3.file), 'hand-off: after the right answer the caption shows; the demo opens nothing and has no file');
      ok(inkOn('#8B3F99') === '#FFFFFF' && inkOn('#0F7B7D') === '#FFFFFF' && inkOn('#F5D90A') === '#0F0F0F' && h.ink === inkOn(h.colour), 'hand-off: white text only where it reaches 4.5:1 on the brand colour');
      ok(handoffAnswerWords(d, p, 'personal').startsWith('Stop.') && !handoffAnswerWords(d, p, 'personal').includes('your.personal') && handoffAnswerWords(d, p, 'brand') === '', 'hand-off: My personal account stops him and names no personal handle');
      ok(!handoffSteps(d, d.posts.find(x => x.state === 'skipped').id, now).ok && !handoffSteps(d, 'nope', now).ok, 'hand-off: a skipped or unknown post has no steps'); }
    { const tg = todayGroups(d, now), titles = tg.groups.map(g => g.title);
      ok(tg.count === Bm.needsYou(d, now).count && titles.includes('Not assigned') && titles.includes('To approve') && (titles.includes('Post now') || titles.includes('Skip or move')) && titles.includes('Weekly check'), `Today’s Needs you: needsYou’s count, in its groups (${titles.join(', ')})`);
      const td = todayDay(d, now); ok(td.length === 3 && td[0].brand.id === ug.id && td.every(x => x.rows.every(r => r.state !== 'lapsed')), 'Today’s day: brand by brand, best growing first');
      { const ts = todayState(d, now); ok(ts.macDemo === MAC_DEMO_WORDS && typeof ts.quiet === 'boolean' && (ts.kind !== '' || td.some(x => x.rows.some(r => ['due', 'missed', 'planned', 'pencil', 'held', 'failed'].includes(r.state)))), 'Today’s state: the demo’s Mac line, quiet hours now, nothing planned or everything done'); }
      ok(reminderSample(d, now).label.startsWith('Sample:') && /Tap for the steps\.$/.test(reminderSample(d, now).body), 'the reminder sample is labelled a sample'); }
    { const c = calendarRows(d, 1, now);
      ok(c.days.length === 4 && c.offset === 1 && c.hours.length === 24 && c.quiet.toMin === 540 && c.brands.length === 3 && c.brands.flatMap(x => x.rows).every(r => r.posts.every(p => p.min >= 540)), 'Calendar: 4 days, 24 hours, quiet hours to 9:00, no post before 9:00 his time');
      ok(calendarRows(d, 9, now).offset === 3 && calendarRows(d, -2, now).offset === 0, 'Calendar: the day stays within today and 3 days ahead'); }
    { const w = JSON.parse(JSON.stringify(d)); w.mode = 'live';
      const f = C.finishedVideo({ id: 'fin_x', brandId: hf.id, state: 'approved', approvalId: 'ap_x', fileName: 'x.mp4', source: 'folder' }), ids = Bm.accountsOf(w, hf.id).map(a => a.id);
      w.finished.push(f); w.approvals.push(C.approval({ id: 'ap_x', videoId: 'fin_x', brandId: hf.id, accountIds: ids }));
      ids.forEach((id, i) => w.posts.push(C.brandPost({ id: 'px' + i, accountId: id, brandId: hf.id, finishedId: 'fin_x', at: new Date(now - 3600e3).toISOString(), state: i ? 'posted' : 'planned' })));
      ok(macCopyState(w, 'fin_x').state === 'wait', 'Mac copy: stays until posted on every account');
      w.posts.find(p => p.id === 'px0').state = 'posted';
      const m = macCopyState(w, 'fin_x'); ok(m.state === 'offer' && m.words.includes('x.mp4') && m.where.includes('home-fit') && /cannot delete it for you/.test(m.how), 'Mac copy: once posted everywhere, it says which file to delete and why Tubeline cannot');
      ok(macCopyState(d, d.finished[0].id).state === 'demo', 'Mac copy: the demo has no files'); }
    { /* the demo rolls on to the current day: untouched example posts are made again; posts he touched stay */
      const w = JSON.parse(JSON.stringify(d)), today = w.demoDay, mine = w.posts.find(p => p.example && p.state === 'planned');
      mine.byOwnerAt = new Date(now).toISOString(); mine.state = 'skipped';
      const back = (x) => new Date(Date.parse(x) - 2 * DAY).toISOString();
      for (const p of w.posts.filter(p => p.example && !p.byOwnerAt)) p.at = back(p.at);
      w.demoDay = addDays(today, -2); w.demoAt = back(w.demoAt || new Date(now).toISOString()); const ig = w.accounts.find(a => a.id === 'acct_ug_ig'), r0 = ig.ramp.startedAt; ig.ramp.startedAt = addDays(r0, -2);
      F.rollDemoDay(w, now);
      ok(w.demoDay === today && ig.ramp.startedAt === r0 && w.posts.find(p => p.id === mine.id)?.state === 'skipped' && w.posts.filter(p => p.example && !p.byOwnerAt && !p.exampleMissed).every(p => Math.abs(Date.parse(p.at) - now) < 3 * DAY) && w.posts.filter(p => p.exampleMissed && p.state === 'planned').length <= 1, 'rollDemoDay: example posts and ramps move on to today; a post he touched stays; the one missed post is never doubled');
      /* R83 (reviewers R82): a phone clock change alone rewrites nothing: same posts, same states, same times (a paused account keeps its posts) */
      { const v = JSON.parse(JSON.stringify(d)), ugt = v.accounts.find(a => a.id === 'acct_ug_tt'); ugt.paused = { at: new Date(now).toISOString(), why: 'test' };
        const sig = (x) => x.posts.map(p => p.id + p.at + p.state).sort().join(); const before = sig(v);
        v.schedule.phoneTz = 'Europe/London'; F.rollDemoDay(v, now);
        ok(sig(v) === before || ymdIn('Europe/London', Date.parse(d.demoAt || new Date(now).toISOString())) !== ymdIn('Europe/London', now), 'rollDemoDay (R83): changing his phone’s clock rewrites no example post, invents no missed one and keeps a paused account’s posts'); }
      ok(!F.rollDemoDay(w, now) && !F.rollDemoDay({ ...w, mode: 'live' }, now, { force: true }), 'rollDemoDay: nothing to do on the same day; never in his own workspace'); }
    { /* join: a planned post that falls in his quiet hours after he changes his phone's clock says so (amber), and can still move */
      const p = d.posts.find(x => x.state === 'planned' && Date.parse(x.at) > now && !inQuiet(d, x.at)), tz0 = d.schedule.phoneTz;
      const bt = brandById(d, p.brandId).timeZone, hm = hmIn(bt, p.at), off = ['Asia/Tokyo', 'Australia/Sydney', 'Europe/London', 'Pacific/Honolulu'].find(z => { d.schedule.phoneTz = z; return inQuiet(d, p.at); });
      const v = off ? postView(d, p, now) : null; d.schedule.phoneTz = tz0;
      ok(!off || (v.quiet && v.tone === 'warn' && /quiet hours/.test(v.words) && v.can.move), `a planned post in his quiet hours says so and can move (${hm} brand time, phone ${off || 'none found'})`);
      ok(!postView(d, p, now).quiet, 'the same post outside his quiet hours is not flagged'); }
    { /* R75: a Calendar block's visible time is his phone's time (its column), with the brand's time and day when they differ */
      const iso = '2026-12-13T00:00:00.000Z', w = { ...d, schedule: { ...d.schedule, phoneTz: 'America/Chicago' } }, lon = { ...d, schedule: { ...d.schedule, phoneTz: 'Europe/London' } };
      const c1 = chipWords(w, ug, iso), c2 = chipWords(lon, ug, iso), c3 = chipWords(w, hf, iso);
      ok(c1.phone === Bm.clockWords(iso, 'America/Chicago') && c1.brand === `${Bm.clockWords(iso, 'America/New_York')} NY` && c1.text === `${c1.phone} · ${c1.brand}`, `chipWords: Chicago phone, New York brand: phone time first, then NY (${c1.text})`);
      ok(c2.phone === Bm.clockWords(iso, 'Europe/London') && c2.brand.startsWith('Sat ') && /NY$/.test(c2.brand), `chipWords: London phone, Saturday 7 PM New York shows the brand's weekday (${c2.text})`);
      ok(c3.brand === '' && c3.text === c3.phone, 'chipWords: the same clock shows one time');
      ok(/^Sat .* New York time \(Sun .* your time\)$/.test(timeWords(lon, ug, iso)), `timeWords: both weekdays when the days differ (${timeWords(lon, ug, iso)})`);
      for (const ww of [w, lon]) for (let o = 0; o <= 3; o++) {
        const cal = calendarRows(ww, o, now);
        ok(cal.brands.every(g => g.rows.every(r => r.posts.every(v => v.chip.phone === Bm.clockWords(v.post.at, phoneTz(ww)) && Math.floor(v.min / 60) === +hmIn(phoneTz(ww), v.post.at).slice(0, 2)))), `Calendar ${phoneTz(ww)} day ${o}: every block's first time is its column's hour`); } }
    { /* R75: the hand-off card names the AI label for a video marked AI voice or AI pictures, the same answer as Approve */
      const f = d.finished.find(x => x.id === 'fin_ug_43'), mk = (a) => C.brandPost({ id: 'p_ai_' + a.platform, accountId: a.id, brandId: ug.id, finishedId: f.id, at: new Date(now - 10 * 60e3).toISOString(), state: 'planned', handoffAt: new Date(now).toISOString(), caption: { title: 't', text: 'c' } });
      /* R77: a late post is checked against today's number and the gap, so these test posts are the accounts' only posts */
      const w = { ...d, posts: [...d.posts.filter(p => ![ugyt.id, ugtt.id, ugig.id].includes(p.accountId)), ...[ugyt, ugtt, ugig].map(mk)] };
      const ai = (pf) => handoffSteps(w, 'p_ai_' + pf, now).step3?.ai || '';
      ok(/Altered or synthetic content/.test(ai('youtube')) && /TikTok’s AI-generated label/.test(ai('tiktok')) && /Instagram’s AI-generated label/.test(ai('instagram')) && /AI voice and AI pictures/.test(ai('youtube')), 'hand-off: an AI video names each platform’s AI label in step 3');
      const w2 = { ...w, finished: w.finished.map(x => x.id === f.id ? { ...x, aiVoice: false, aiVisuals: false } : x) };
      ok(handoffSteps(w2, 'p_ai_youtube', now).step3.ai === '' && Bm.needsAiLabel(f) && !Bm.needsAiLabel({ aiVoice: null }), 'hand-off: no AI label line when the video has no AI voice or pictures'); }
    { /* R76: a post time inside his quiet hours is refused on HIS phone's clock, with the one sentence the account page and Calendar use */
      const chi = { ...d, schedule: { ...d.schedule, phoneTz: 'America/Chicago' } }, lon = { ...d, schedule: { ...d.schedule, phoneTz: 'Europe/London' } }, day = ymdIn(ug.timeZone, now);
      const q1 = slotQuiet(chi, ug, '09:30', day), q2 = slotQuiet(chi, ug, '10:00', day), q3 = slotQuiet(lon, ug, '20:00', day);
      ok(q1.quiet && q1.words === `9:30 AM ${tzWords(ug.timeZone)} is 8:30 AM on your phone, inside your quiet hours. Pick 10:00 AM ${tzWords(ug.timeZone)} or later.` && !q2.quiet, `slotQuiet: 9:30 AM New York is 8:30 AM in Chicago (${q1.words})`);
      ok(q3.quiet && /Pick a time from 4:00 AM to 6:45 PM/.test(q3.words), `slotQuiet: a London phone gives a window, not "or later" (${q3.words})`);
      ok(Bm.slotsProblem(ugyt, ['09:30', '15:00'], chi) === q1.words && Bm.slotsProblem(ugyt, ['10:00', '15:00'], chi) === '' && slotsForDay(chi, { ...ugyt, slots: { ...ugyt.slots, times: ['09:30', '15:00'] } }, day).dropped[0]?.why.endsWith(q1.words),
        'slotsProblem with the workspace refuses a time in his quiet hours with slotQuiet’s sentence; slotsForDay drops it with the same sentence');
      const la = { ...hf, timeZone: 'America/Los_Angeles' }, d2 = { ...chi, brands: chi.brands.map(b => b.id === hf.id ? la : b) };
      ok(Bm.slotsProblem(Bm.accountOn(d2, hf.id, 'tiktok'), ['08:00', '14:00'], d2) === '', 'the 9:00 limit is his phone’s: 8:00 AM Los Angeles (10:00 AM in Chicago) is allowed'); }
    { /* R76: the reminder sample is only one that could really go off: not in his quiet hours, not a missed post; its day when not today */
      for (const z of ['America/Chicago', 'Europe/London', 'Asia/Tokyo']) {
        const w = { ...d, schedule: { ...d.schedule, phoneTz: z } }, r = reminderSample(w, now), p = r.link ? w.posts.find(x => `#/handoff/${x.id}` === r.link) : null, v = p && postView(w, p, now);
        const pd = p && ymdIn(z, Date.parse(p.at)), td = ymdIn(z, now);
        ok(!p || (!inQuiet(w, p.at) && (v.state === 'due' || v.state === 'planned') && (pd === td ? !/^(Tomorrow|Mon|Tue|Wed|Thu|Fri|Sat|Sun) /.test(r.body) : /^(Tomorrow|Mon|Tue|Wed|Thu|Fri|Sat|Sun) /.test(r.body))), `reminderSample (${z}): ${r.title} · ${r.body}`);
        ok(/^Sample/.test(r.label), 'reminderSample is labelled a sample'); }
      const allQuiet = { ...d, schedule: { ...d.schedule, phoneTz: 'America/Chicago' }, posts: [C.brandPost({ id: 'p_q', accountId: ugyt.id, brandId: ug.id, at: zonedIso(addDays(ymdIn('America/Chicago', now), 1), '02:00', 'America/Chicago'), state: 'planned', title: 'Q' })] };
      ok(!reminderSample(allQuiet, now).link && /no reminder would buzz/.test(reminderSample(allQuiet, now).label), 'reminderSample: a post in his quiet hours never buzzes; the made-up sample says so'); }
    { /* R76: a post opened before its time: the card asks first and shows no steps until he says yes */
      const fut = d.posts.find(x => x.state === 'planned' && Date.parse(x.at) > now + 36e5 && canPost(d, accountById(d, x.accountId)));
      if (fut) { const h = handoffSteps(d, fut.id, now), e = earlyPost(d, fut, now);
        ok(h.ok && h.hold && h.step1 === null && h.step2 === null && h.step4 === null && /^This is planned for .+\. Post it now anyway\?/.test(e.words) && e.wait === 'Wait until then', `earlyPost: ${e.words}`);
        const d3 = { ...d, posts: d.posts.map(x => x.id === fut.id ? { ...x, earlyAt: new Date(now).toISOString() } : x) }, h3 = handoffSteps(d3, fut.id, now);
        ok(e.problem ? h3.hold : (!h3.hold && h3.step2), 'earlyPost: after “Post it now anyway” the steps show (unless it breaks today’s number or the gap)'); }
      const dueP = dueNow(d, now)[0]; ok(!dueP || earlyPost(d, dueP.post, now) === null, 'earlyPost: a due post is not early'); }
    { /* R77: a late (missed) post is checked against NOW: today's number and the gap; the reviewers' Saturday 9:50 PM Chicago case */
      const T = Date.parse('2026-12-13T03:50:00Z'), ig = { ...hfig, pattern: null, capPerDay: 2, paused: null, ramp: { ...hfig.ramp, startedAt: null }, slots: { ...hfig.slots, times: ['12:00', '20:00'] } };
      const hfC = { ...hf, timeZone: 'America/Chicago' }, mk = (id, at, x = {}) => C.brandPost({ id, accountId: ig.id, brandId: hf.id, title: id, at, state: 'planned', ...x });
      const base = { ...d, schedule: { ...d.schedule, phoneTz: 'America/Chicago' }, brands: d.brands.map(b => b.id === hf.id ? hfC : b), accounts: d.accounts.map(a => a.id === ig.id ? ig : a), personalAccounts: [] };
      const posts = [mk('noon', '2026-12-12T18:00:00.000Z', { state: 'posted', postedAt: '2026-12-12T18:00:00.000Z' }), mk('walk', '2026-12-13T02:00:00.000Z'), mk('water', '2026-12-12T02:00:00.000Z')];
      const w = { ...base, posts: [...d.posts.filter(p => p.accountId !== ig.id), ...posts] };
      /* R80 (owner, 13 Dec 2026): a missed post is never posted late: it is offered the next free time (Move it, the main action) or Skip.
       * Both missed posts here ('water' yesterday, 'walk' today at 8:00 PM) are offered a time, never the same one (reviewers R79). */
      const lw = latePost(w, w.posts.find(p => p.id === 'water'), T), lk = latePost(w, w.posts.find(p => p.id === 'walk'), T), rm = rescueMoves(w, T);
      ok(lw?.missed && /^Missed: it was due .*\. Move it to the next free time, .+, or skip it\.$/.test(lw.problem) && handoffSteps(w, 'water', T).hold && handoffSteps(w, 'water', T).holdWords === lw.problem && handoffSteps(w, 'water', T).step2 === null && lw.moveAt === rm.get('water')?.at && /^Move it to /.test(lw.moveWords),
        `R80 latePost: a missed post offers the next free time, never the steps (${lw?.problem})`);
      { const vw = postView(w, w.posts.find(p => p.id === 'water'), T), it = [...Bm.needsYou(w, T).byBrand.values()].flat().find(i => i.id === 'water');
        ok(!vw.can.post && vw.offer?.at === lw.moveAt && vw.words === lw.problem && it?.blocked === 'missed' && it.group === 'skip' && it.move?.at === lw.moveAt && !/^Post now/.test(it.text) && Bm.todayAll(w, T).due === 0,
          `R80 postView and needsYou: a missed post is Move it or Skip, never "Post now" (${it?.text})`); }
      ok(lk?.missed && lk.moveAt && lk.moveAt !== lw.moveAt && Math.abs(Date.parse(lk.moveAt) - Date.parse(lw.moveAt)) >= 2 * 36e5 && !inQuiet(w, lk.moveAt) && Date.parse(lk.moveAt) > T, `R80 rescueMoves: two missed posts are never offered the same free time (${rm.get('water')?.words} / ${rm.get('walk')?.words})`);
      const w2 = { ...w, posts: w.posts.map(p => p.id === 'noon' ? { ...p, at: new Date(T - 50 * 60e3).toISOString() } : p.id === 'walk' ? { ...p, at: new Date(T - 20 * 60e3).toISOString() } : p) }, lg = latePost(w2, w2.posts.find(p => p.id === 'walk'), T);
      ok(/^Not now: Keep at least 2 hours between two posts on .*“noon” went up at 9:00 PM Chicago time\. You can post this one from 11:00 PM your time, or skip it\.$/.test(lg?.problem || ''), `latePost: a due post's gap is checked around now (${lg?.problem})`);
      const w3 = { ...w, posts: w.posts.map(p => p.id === 'walk' ? { ...p, state: 'posted', at: new Date(T).toISOString(), postedAt: new Date(T).toISOString(), movedFrom: p.at } : p) };
      ok(Bm.todayOf(w3, ig, T).posted === 2 && /^Missed: /.test(latePost(w3, w3.posts.find(p => p.id === 'water'), T).problem) && calendarRows(w3, 0, T).brands.flatMap(g => g.rows).find(r => r.account.id === ig.id).words === '2 of 2 posts on this day', 'latePost: once one went up, today counts it; the missed one is still only moved or skipped');
      ok(nowClash(w, w.posts.find(p => p.id === 'walk'), T) === null && openTimes(w, ig, '2026-12-12', T).length === 0 && Bm.todayOf(w, ig, T).canUse === 2, 'openTimes: a free time that has passed is never counted (canUse = posts + free times still to come)');
      const d0 = { ...w, posts: w.posts.filter(p => p.id === 'noon') };
      ok(Bm.todayOf(d0, ig, T).canUse === 1 && Bm.todayOf(d0, ig, Date.parse('2026-12-12T16:00:00Z')).canUse === 2, 'todayOf.canUse: the 8:00 PM free time counts before it passes, not after'); }
    { /* R77: quiet-hours advice names a time he can really move to (London phone, Chicago brand: 6:00 PM and 8:00 PM are 12:00 AM and
       * 2:00 AM on his phone; every later Chicago time that day is quiet too, so the advice points earlier, matching slotQuiet) */
      const T = Date.parse('2026-12-12T15:00:00Z'), ig = { ...hfig, pattern: null, capPerDay: 2, paused: null, ramp: { ...hfig.ramp, startedAt: null }, slots: { ...hfig.slots, times: ['18:00', '20:00'] } };
      const hfC = { ...hf, timeZone: 'America/Chicago' }, mk = (id, at) => C.brandPost({ id, accountId: ig.id, brandId: hf.id, title: id, at, state: 'planned' });
      const w = { ...d, schedule: { ...d.schedule, phoneTz: 'Europe/London' }, brands: d.brands.map(b => b.id === hf.id ? hfC : b), accounts: d.accounts.map(a => a.id === ig.id ? ig : a), personalAccounts: [],
        posts: [...d.posts.filter(p => p.accountId !== ig.id), mk('six', '2026-12-13T00:00:00.000Z'), mk('eight', '2026-12-13T02:00:00.000Z')] };
      const six = w.posts.find(p => p.id === 'six'), eight = w.posts.find(p => p.id === 'eight'), v6 = postView(w, six, T), v8 = postView(w, eight, T);
      ok(v6.quiet && /: move it to 5:45 PM Chicago time \(Sat 11:45 PM your time\)|: move it to .*5:45 PM Chicago time.* or earlier, or skip it\.$/.test(v6.words) && !/later time/.test(v6.words), `postView: quiet advice points to an allowed time (${v6.words})`);
      ok(v6.fix.at && moveProblem(w, six, v6.fix.at, T) === '' && !inQuiet(w, v6.fix.at), 'quietFix: the time named is one movePost accepts');
      ok(v8.quiet && v8.fix.at && moveProblem(w, eight, v8.fix.at, T) === '' && Math.abs(Date.parse(v8.fix.at) - Date.parse(six.at)) >= 2 * 36e5, `quietFix: the second post's time keeps the gap from the first (${v8.words})`);
      const r = moveProblem(w, six, '2026-12-13T01:00:00.000Z', T);
      ok(/^That is inside your quiet hours .*Pick .*5:45 PM Chicago time.* or earlier\.$/.test(r), `moveProblem: the quiet refusal names the allowed time (${r})`);
      const sq = slotQuiet(w, hfC, '18:00', '2026-12-12').words;
      ok(/to 5:45 PM Chicago time\./.test(sq), `slotQuiet agrees: ${sq}`);
      const late = { ...w, posts: w.posts }, Tl = Date.parse('2026-12-12T23:55:00Z');
      ok(/no time on its day is still allowed.*(so skip it|or skip it)(\.$|\. .*its account page \(Post times\) to one between 9:00 AM and midnight on your phone\.$)/.test(postView(late, six, Tl).words), `quietFix: nothing left on its day says skip it (${postView(late, six, Tl).words})`); }
    { /* R77: a kept (suggested) time that falls in his quiet hours after he changes his phone's clock is never used or approved */
      const T = Date.parse('2026-12-12T22:00:00Z'), w = { ...d, schedule: { ...d.schedule, phoneTz: 'America/Chicago' } }, plan = planNextDays(w, T);
      const wp = { ...w, posts: [...w.posts.filter(p => p.state !== 'pencil'), ...plan.pencils.map(p => C.brandPost({ ...p, state: 'pencil' }))] };
      const lon = { ...wp, schedule: { ...wp.schedule, phoneTz: 'Europe/London' } };
      const qp = lon.posts.filter(p => p.state === 'pencil' && Date.parse(p.at) > T && inQuiet(lon, p.at));
      ok(qp.length > 0, `a London phone puts some kept Chicago evening times in quiet hours (${qp.length})`);
      for (const pen of qp.slice(0, 3)) {
        const a = accountById(lon, pen.accountId), f = lon.finished.find(x => x.id === pen.finishedId), s = freeSlot(lon, a, T, { finishedId: f.id }), v = postView(lon, pen, T);
        ok(v.quiet && (s?.at ? v.words.endsWith(`approving the video uses the next allowed time instead, ${dateTimeWords(lon, brandById(lon, a.brandId), s.at)}.`) : /(No other time is free on this account in the next 3 days, so approving the video plans no post here|Move this suggested time to .+ first \(press it, then Move to\), or skip it on Approve)\.$/.test(v.words)), `postView (R81): a suggested time in his quiet hours names what Approve would do (${v.words})`);
        ok(!!s && (!s.at || !inQuiet(lon, s.at)) && s.keptAt === pen.at && !s.pencilId && /quiet hours/.test(s.keptWhy), `freeSlot: a kept time in quiet hours is replaced by the next allowed time, or none, and says why (${s ? s.at : 'none'})`);
        const t = Bm.approveTargets(lon, f, T).find(x => x.account?.id === a.id);
        ok(!t || t.state !== 'full' || (t.keptAt === pen.at && /^No post time is free in the next 3 days\. Plan the next 3 days had kept .+ for this video, but it is in your quiet hours now/.test(t.words)), `approveTargets (R81): with no free time it still says the kept time and why (${t?.words})`);
        ok(t && (t.state !== 'ready' || (!inQuiet(lon, t.at) && (!t.keptAt || /^.+, posted by you\. Moved from .+, the time Plan the next 3 days kept: it is in your quiet hours now/.test(t.words)))), `approveTargets: never a time in his quiet hours, and says it moved (${t?.words})`);
        const al = Bm.approvalLines(lon, f, Bm.approveTargets(lon, f, T)), tr = al?.rows.find(r => r.startsWith(`${Bm.ACCOUNT_NAME[a.platform]} ${a.handle}:`));
        ok(!t || t.state !== 'ready' || !t.keptAt || /\. Moved from .+quiet hours/.test(tr || ''), `approvalLines: the dialog says a kept time moved (${tr})`); }
      ok(qp.length === 0 || Bm.approveTargets(wp, wp.finished.find(x => x.id === qp[0].finishedId), T).some(t => t.pencilId), 'with the Chicago phone the kept times are still used');
      /* R87: two waiting videos whose kept times can't be used are never promised the same free time (pencilMoves) */
      { const by = new Map(); let clash = '';
        for (const pen of qp) { const s = freeSlot(lon, accountById(lon, pen.accountId), T, { finishedId: pen.finishedId }); if (!s?.at) continue; const k = `${pen.accountId}|${Date.parse(s.at)}`; if (by.has(k)) clash = `${by.get(k)} and ${pen.finishedId}`; by.set(k, pen.finishedId); }
        ok(!clash, `R87: each waiting video gets its own replacement time (${clash || 'no clash'})`); }
      /* R87: Today's "Later today on your phone" lists only posts on their brand's NEXT day, still to come (never the brand's earlier day) */
      { const T2 = Date.parse('2026-12-14T05:30:00Z'), lt = laterOnPhone(wp, T2);
        ok(lt.every(v => ymdIn(v.brand.timeZone, Date.parse(v.post.at)) > ymdIn(v.brand.timeZone, T2) && Date.parse(v.post.at) > T2), `R87: laterOnPhone never lists the brand's previous day (${lt.length})`); } }
    { /* R78: the reviewers' London cases. Sun Dec 13, 2:10 PM Chicago = 8:10 PM London. Home Fit YouTube: 3 a day at 9:00, 1:30 and
       * 6:00 Chicago; 6:00 PM Chicago is midnight in London (quiet hours). The quiet time must not shrink the day's number, the 6:00 PM post
       * must not count against the 1:30 PM post that is due, and every screen must give the same answer. */
      const T = Date.parse('2026-12-13T20:10:00Z'), hfC = { ...hf, timeZone: 'America/Chicago' }, hfyt = Bm.accountOn(d, hf.id, 'youtube');
      const yt = { ...hfyt, pattern: null, capPerDay: 3, paused: null, health: { state: 'ok' }, ramp: { ...hfyt.ramp, startedAt: null }, slots: { ...hfyt.slots, times: ['09:00', '13:30', '18:00'], lockedAt: '2026-12-01T00:00:00Z' } };
      const mk = (id, at, x = {}) => C.brandPost({ id, accountId: yt.id, brandId: hf.id, title: id, at, state: 'planned', ...x });
      const lon = { ...d, schedule: { ...d.schedule, phoneTz: 'Europe/London' }, brands: d.brands.map(b => b.id === hf.id ? hfC : b), accounts: d.accounts.map(a => a.id === yt.id ? yt : a), personalAccounts: [] };
      const sat = mk('sat6', '2026-12-13T00:00:00.000Z', { state: 'posted', postedAt: '2026-12-13T00:00:00.000Z' });
      const w = { ...lon, posts: [...d.posts.filter(p => p.accountId !== yt.id), sat, mk('am9', '2026-12-13T15:00:00.000Z', { state: 'posted', postedAt: '2026-12-13T15:00:00.000Z' }), mk('pm130', '2026-12-13T19:30:00.000Z'), mk('pm6', '2026-12-14T00:00:00.000Z')] };
      const P = (doc, id) => doc.posts.find(p => p.id === id), sd = slotsForDay(w, yt, '2026-12-13'), dc = dayCount(w, yt, '2026-12-13', T);
      ok(sd.cap === 3 && sd.slots.length === 2 && /quiet hours/.test(sd.note), `R78: a fixed time in his quiet hours does not shrink the day's number (cap ${sd.cap}, ${sd.note})`);
      ok(dc.posted.length === 1 && dc.quiet.length === 1 && dc.keep.length === 1 && !dc.over.length && dc.counted.length === 2, 'R78 dayCount: 1 posted, the due one kept, the quiet one apart, nothing over');
      const v = postView(w, P(w, 'pm130'), T), h = handoffSteps(w, 'pm130', T), item = [...Bm.needsYou(w, T).byBrand.values()].flat().find(i => i.id === 'pm130');
      ok(v.state === 'due' && !v.clash && !h.hold && h.step2 && item && !item.blocked && /^Post now on /.test(item.text) && Bm.todayAll(w, T).due >= 1, `R78: the due 1:30 PM post may go up on Today, its card and Needs you (${v.words})`);
      const t = Bm.todayOf(w, yt, T); ok(t.words === '1 of 3 today' && !t.overWords, `R78: the account page says ${t.words}`);
      const v6 = postView(w, P(w, 'pm6'), T); ok(v6.quiet && v6.fix.at && !inQuiet(w, v6.fix.at), `R78: the quiet 6:00 PM post is told to move to an allowed time (${v6.words})`);
      const wm = { ...w, posts: w.posts.map(p => p.id === 'pm6' ? { ...p, at: '2026-12-13T21:30:00.000Z' } : p) };
      const cm = postView(wm, P(wm, 'pm130'), T).clash, wm2 = { ...w, posts: w.posts.map(p => p.id === 'pm6' ? { ...p, at: '2026-12-13T22:15:00.000Z' } : p) };
      ok(cm?.kind === 'gap' && /Move “pm6” later/.test(handoffSteps(wm, 'pm130', T).holdWords) && !postView(wm2, P(wm2, 'pm130'), T).clash && !handoffSteps(wm2, 'pm130', T).hold && !dayCount(wm2, yt, '2026-12-13', T).over.length,
        `R78: once the 6:00 PM post is moved into the day, today's number never refuses the due post; only the 2-hour gap around now can (${handoffSteps(wm, 'pm130', T).holdWords})`);
      const cal = calendarRows(w, 0, T).brands.flatMap(g => g.rows).find(r => r.account.id === yt.id), drawn = cal.posts.filter(x => x.state !== 'skipped').length;
      /* R80: the row's plain words ("Saturday, Chicago time: 1 of 3 posts · Sunday, Chicago time: 3 of 3 posts, 2 of them on this day") */
      const hereOf = (part) => { const m = / (\d+) of them on this day, the rest .+$/.exec(part); if (m) return +m[1];
        if (/, shown .+$/.test(part)) return 0;
        const body = part.replace(/^[A-Z][a-z]+day, [^:]+: /, '').replace(/,? (all )?on this day$/, '').replace(/ \([^)]*\)$/, ''), of = /^(\d+) of \d+ posts?$/.exec(body), al = /^(\d+) posts?, /.exec(body);
        return of ? +of[1] : al ? +al[1] : (body.match(/\d+/g) || []).map(Number).reduce((x, y) => x + y, 0); };
      const here = cal.words.split(' · ').reduce((n, part) => n + hereOf(part), 0);
      ok(!cal.over && here === drawn && !/planned/.test(cal.words), `R78: the Calendar row counts the posts drawn in it, never calls posted ones planned (${cal.words}; ${drawn} drawn)`);
      /* Home Fit Instagram: two posts already went up today and the number is then lowered to 1: never "over", never "skip one" */
      const hfig2 = { ...hfig, pattern: [2, 2, 2, 2, 2, 2, 1], capPerDay: 2, paused: null, ramp: { ...hfig.ramp, startedAt: null }, slots: { ...hfig.slots, times: ['12:00', '20:00'], lockedAt: '2026-12-01T00:00:00Z' } };
      const mi = (id, at, x = {}) => C.brandPost({ id, accountId: hfig2.id, brandId: hf.id, title: id, at, state: 'posted', postedAt: at, ...x });
      const wi = { ...w, accounts: w.accounts.map(a => a.id === hfig2.id ? hfig2 : a), posts: [...w.posts.filter(p => p.accountId !== hfig2.id), mi('ig12', '2026-12-13T18:00:00.000Z'), mi('ig211', '2026-12-13T20:11:00.000Z'), mi('ig8', '2026-12-14T02:00:00.000Z', { state: 'skipped', postedAt: '' })] };
      const ti = Bm.todayOf(wi, hfig2, T), ci = calendarRows(wi, 0, T).brands.flatMap(g => g.rows).find(r => r.account.id === hfig2.id);
      ok(ti.words === '2 posted today' && !ti.overWords && !ci.over && !/planned|of 1/.test(ci.words) && !/skip/i.test((await import('./richard.js')).paceToday(wi, hfig2, T).words), `R78: two posts that went up are never "over" nor "planned" (${ti.words}; Calendar ${ci.words})`);
      /* Untold Games Instagram: Sat and Sun set to 0 while a post is planned today at 7:00 PM New York: over on every screen */
      const ug0 = { ...ugig, pattern: [1, 1, 1, 1, 1, 0, 0], capPerDay: 1, paused: null, ramp: { ...ugig.ramp, startedAt: null } };
      const wu = { ...lon, schedule: { ...d.schedule, phoneTz: 'America/Chicago' }, accounts: lon.accounts.map(a => a.id === ug0.id ? ug0 : a), posts: [...d.posts.filter(p => p.accountId !== ug0.id), C.brandPost({ id: 'ug7', accountId: ug0.id, brandId: ug.id, title: 'Year 12', at: '2026-12-14T00:00:00.000Z', state: 'planned' })] };
      const vu = postView(wu, P(wu, 'ug7'), T), hu = handoffSteps(wu, 'ug7', T), iu = [...Bm.needsYou(wu, T).byBrand.values()].flat().find(i => i.id === 'ug7');
      ok(vu.over && /^Over today’s number: today allows no posts on Instagram .* \(your pattern for Sundays\)\. Skip it\.( Or move it to .+\.)?$/.test(vu.words) && !vu.can.move, `R78: a post over today's number says so (${vu.words})`);
      ok(hu.hold && hu.holdWords === vu.words && !/as planned/.test(hu.holdWords) && hu.early?.wait === 'Back to Today', `R78: its hand-off card says the same and never "post it as planned" (${hu.holdWords})`);
      ok(iu?.blocked === 'over' && iu.text.includes(dayCount(wu, ug0, '2026-12-13', T).itemWords) && (!vu.offer || iu.move?.at === vu.offer.at) && /^Over today’s number: today allows no posts \(your pattern for Sundays\)\. Skip it\.$/.test(dayCount(wu, ug0, '2026-12-13', T).itemWords) && reminderSample(wu, T).link !== '#/handoff/ug7', `R78: Needs you lists it with Skip; it is never the reminder sample (${iu?.text})`);
      const cell = Bm.switcherRows(wu, { now: T }).find(r => r.brand.id === ug.id).cells.instagram, tu = Bm.todayOf(wu, ug0, T), cu = calendarRows(wu, 0, T).brands.flatMap(g => g.rows).find(r => r.account.id === ug0.id);
      ok(cell.over && cell.over === tu.overShort && cu.over && cu.overShort === tu.overShort && /“Year 12”/.test(tu.overWords), `R78: the switcher, Brands home and the Calendar carry the same warning (${cell.over})`);
      ok(nowClash(wu, P(wu, 'ug7'), T)?.kind === 'over' && Bm.todayAll(wu, T).due === Bm.todayAll({ ...wu, posts: wu.posts.filter(p => p.id !== 'ug7') }, T).due, 'R78: an over post is refused by markPosted’s check and is not "due now"');
      /* R79: the same over post with his phone on London time, where 7:00 PM New York is midnight (quiet hours): still over everywhere */
      const wl = { ...wu, schedule: { ...wu.schedule, phoneTz: 'Europe/London' } }, vl = postView(wl, P(wl, 'ug7'), T), hl = handoffSteps(wl, 'ug7', T), il = [...Bm.needsYou(wl, T).byBrand.values()].flat().find(i => i.id === 'ug7');
      const cl = Bm.switcherRows(wl, { now: T }).find(r => r.brand.id === ug.id).cells.instagram;
      ok(vl.quiet && vl.over && vl.words.split(' Or move')[0] === vu.words.split(' Or move')[0] && hl.holdWords === vl.words && !/as planned|12:00 AM/.test(hl.holdWords.split(' Or move')[0]) && hl.early?.wait === 'Back to Today' && il?.blocked === 'over' && il.group === 'skip' && cl.over === cell.over,
        `R79: over the number in his quiet hours: the same "skip it" on the post, its card, Needs you (Skip or move) and the switcher (${hl.holdWords})`);
      /* R79: the quiet 6:00 PM post (midnight London) with room left: its card says what its badge says, Move or Skip, never "as planned" */
      const h6 = handoffSteps(w, 'pm6', T);
      ok(h6.hold && h6.early?.quiet && h6.stateWords === 'In your quiet hours' && h6.holdWords.includes(v6.fix.advice) && !/as planned/.test(h6.holdWords) && h6.early.wait === 'Back to Today' && h6.early.moveAt === v6.fix.at && /^Move it to /.test(h6.early.moveWords),
        `R79: a planned time in his quiet hours: Move to ${v6.fix.words} or Skip, on the card as on its badge (${h6.holdWords})`);
      /* R79: the same post when the day is full (3 went up): over the number, "today allows 3 … and 3 already went up … Skip it" */
      const pd = (id, at) => mk(id, at, { state: 'posted', postedAt: at }), wf = { ...w, posts: [...w.posts.filter(p => p.id !== 'pm130'), pd('pm1', '2026-12-13T19:00:00.000Z'), pd('pm2', '2026-12-13T17:00:00.000Z')] };
      const vf = postView(wf, P(wf, 'pm6'), T), hf6 = handoffSteps(wf, 'pm6', T);
      ok(vf.over && /today allows 3 posts .*, and 3 already went up\. Skip it\.( Or move it to .+\.)?$/.test(vf.words) && hf6.holdWords === vf.words && !/as planned/.test(hf6.holdWords) && hf6.early.wait === 'Back to Today' && hf6.early.moveAt === (vf.offer?.at || ''),
        `R79: a quiet post on a full day: skip it, the same on the card (${hf6.holdWords})`);
      /* R79: a post he may not post now is never "due now" and never under Post now */
      const wc = { ...w, posts: [...w.posts, pd('pm0', '2026-12-13T17:00:00.000Z'), pd('pm00', '2026-12-13T16:00:00.000Z')] }, ic = [...Bm.needsYou(wc, T).byBrand.values()].flat().find(i => i.id === 'pm130');
      ok(ic?.blocked && ic.group === 'skip' && Bm.todayAll(wc, T).due === Bm.todayAll(w, T).due - 1, `R79: a due post on a full day is under Skip or move and not counted as due now (${ic?.text})`);
      /* R79: Brands home's total is the cards added up, a paused account's posts that went up included on both sides */
      const wp9 = { ...w, accounts: w.accounts.map(a => a.id === yt.id ? { ...a, paused: { at: '2026-12-13T19:00:00Z', why: 'Paused by you' } } : a) }, ta = Bm.todayAll(wp9, T);
      const sumOf = wp9.accounts.filter(a => !Bm.isPersonalClash(wp9, a)).reduce((n, a) => n + Bm.todayOf(wp9, a, T).of, 0), typ = Bm.todayOf(wp9, wp9.accounts.find(a => a.id === yt.id), T);
      ok(ta.of === sumOf && typ.of === typ.posted && typ.posted === 1 && /posted today, then paused/.test(typ.words), `R79: "N of M" on Brands home adds up the cards (${ta.posted} of ${ta.of}; paused: ${typ.words})`); }
    { /* R80: the owner's answers (13 Dec 2026) and the reviewers' R79 leftovers */
      ok(phoneTz({}) === 'America/Chicago' && phoneTz({ schedule: { phoneTz: 'Europe/London' } }) === 'Europe/London' && C.migrate({ ...JSON.parse(JSON.stringify(d)), schedule: {} }).schedule.phoneTz === 'America/Chicago', 'R80: his phone’s clock is Central time until he picks another');
      /* the reviewers' London case: Home Fit Instagram (Chicago brand), 2 a day at 12:00 and 8:00 PM. Sun Dec 13, 2:10 PM Chicago. The noon
       * post went up; the 8:00 PM post is 2:00 AM in London (quiet hours: move it to 5:45 PM); Saturday's 8:00 PM post was missed. */
      const T = Date.parse('2026-12-13T20:10:00Z'), hfC = { ...hf, timeZone: 'America/Chicago' }, ig = { ...hfig, pattern: null, capPerDay: 2, paused: null, health: { state: 'ok' }, ramp: { ...hfig.ramp, startedAt: null }, slots: { ...hfig.slots, times: ['12:00', '20:00'], lockedAt: '2026-12-01T00:00:00Z' } };
      const mk = (id, at, x = {}) => C.brandPost({ id, accountId: ig.id, brandId: hf.id, title: id, at, state: 'planned', ...x });
      const w = { ...d, schedule: { ...d.schedule, phoneTz: 'Europe/London' }, brands: d.brands.map(b => b.id === hf.id ? hfC : b), accounts: d.accounts.map(a => a.id === ig.id ? ig : a), personalAccounts: [],
        posts: [...d.posts.filter(p => p.accountId !== ig.id && p.state !== 'pencil'), mk('noon', '2026-12-13T18:00:00.000Z', { state: 'posted', postedAt: '2026-12-13T18:00:00.000Z' }), mk('eight', '2026-12-14T02:00:00.000Z'), mk('sat', '2026-12-13T02:00:00.000Z')] };
      const P = (id) => w.posts.find(p => p.id === id), rm = rescueMoves(w, T), q = rm.get('eight'), m = rm.get('sat'), ny = [...Bm.needsYou(w, T).byBrand.values()].flat();
      ok(q?.kind === 'quiet' && m?.kind === 'missed' && ymdIn('America/Chicago', Date.parse(q.at)) === '2026-12-13' && ymdIn('America/Chicago', Date.parse(m.at)) !== '2026-12-13' && postView(w, P('sat'), T).can.post === false,
        `R80 (R79 item 2): the last place today goes to one post only: the quiet post moves within today (${q?.words}), the missed one to another day (${m?.words})`);
      const iq = ny.find(i => i.id === 'eight'), im = ny.find(i => i.id === 'sat');
      ok(iq?.blocked === 'quiet' && iq.group === 'skip' && iq.move?.at === q.at && /5:45 PM Chicago time/.test(iq.text) && im?.group === 'skip' && im.move?.at === m.at, `R80 (R79 item 3): a quiet-hours post is in Needs you under Skip or move, with Move (${iq?.text})`);
      const wm = { ...w, posts: w.posts.map(p => p.id === 'sat' ? { ...p, at: m.at, movedFrom: p.at, movedWhy: 'missed' } : p) }, vm = postView(wm, wm.posts.find(p => p.id === 'sat'), T);
      ok(vm.state === 'planned' && /^Moved from Sat, Dec 12, 8:00 PM .*: it was missed\. Reminder /.test(vm.words), `R80: a moved missed post says where it came from (${vm.words})`);
      /* never "2 of 1": two went up on a 1-a-day account */
      const one = { ...ig, pattern: [1, 1, 1, 1, 1, 1, 1] }, w1 = { ...w, accounts: w.accounts.map(a => a.id === ig.id ? one : a), posts: [...w.posts.filter(p => p.accountId !== ig.id), mk('a1', '2026-12-13T15:00:00.000Z', { state: 'posted', postedAt: '2026-12-13T15:00:00.000Z' }), mk('a2', '2026-12-13T16:00:00.000Z', { state: 'posted', postedAt: '2026-12-13T16:00:00.000Z' }), mk('a3', '2026-12-13T23:00:00.000Z')] };
      const words = [handoffSteps(w1, 'a3', T).holdWords, Bm.todayOf(w1, one, T).words, ...calendarRows(w1, 0, T).brands.flatMap(g => g.rows).map(r => r.words)].join(' | ');
      ok(!/\b2 of 1\b/.test(words), `R80 (R79 item 11): never “2 of 1” (${words.slice(0, 160)})`);
      /* a suggested time never stops a real post from going up now; the weekday is said once after the date */
      const pen = C.brandPost({ id: 'pen', accountId: ig.id, brandId: hf.id, title: 'pen', at: new Date(T + 30 * 60e3).toISOString(), state: 'pencil' }), due = mk('due', new Date(T - 10 * 60e3).toISOString());
      const wp = { ...w, schedule: { ...w.schedule, phoneTz: 'America/Chicago' }, posts: [...w.posts.filter(p => p.accountId !== ig.id), due, pen] };
      ok(nowClash(wp, due, T) === null, 'R80 (R79 item 6): a suggested time never gives the 2-hour gap as a reason');
      const dt = dateTimeWords(w, hfC, '2026-12-13T02:00:00.000Z'); ok(/^Sat, Dec 12, 8:00 PM Chicago time \(Sun 2:00 AM your time\)$/.test(dt), `R80 (R79 item 5): the weekday is said once (${dt})`);
      ok(/^Demo: there are no video files, so nothing is ever saved to iCloud Drive or deleted/.test(phoneFolder(d).words) && phoneFolder({ ...d, mode: 'live', schedule: { folder: null } }).state === 'none' && /Nothing is saved into iCloud Drive yet/.test(phoneFolder(d).words) && phoneFolder(d).groups?.[1]?.title === 'When it is built' && /Tubeline › Home Fit Basics › 2026-12-14/.test(phoneFolder(d).words) && !/</.test(phoneFolder(d).words), 'R80: the iCloud Drive folder row: the demo saves and deletes nothing; Live asks for the folder once');
      const fx = d.finished.find(x => x.id === 'fin_hf_bed'); ok(phonePath(d, fx).parts[0] === 'Tubeline' && /^\d{4}-\d\d-\d\d$/.test(phonePath(d, fx).date) && phonePath(d, fx).brand === hf.name, `R80: finished videos go to iCloud Drive › ${phonePath(d, fx).words}`); }
    { /* R88: Day by day (Approve, the account page) counts a suggested time apart from posts */
      const y1 = ymdIn(hf.timeZone, now + DAY), sl = slotsForDay(d, hfig, y1);
      if (sl.slots.length) {
        const w = { ...d, posts: [...d.posts.filter(x => !(x.accountId === hfig.id && ymdIn(hf.timeZone, Date.parse(x.at)) === y1)), { id: 'pen_r88', accountId: hfig.id, state: 'pencil', at: sl.slots[0].at, title: 'x', finishedId: 'fin_hf_band' }] };
        const why = noFreeWhy(w, hfig, now);
        ok(new RegExp(`: 0 of ${sl.cap} posts?, 1 suggested time`).test(why) && !new RegExp(`: 1 of ${sl.cap} posts?[;,.]`).test(why.split('. ').find(x => x.includes('suggested time')) || ''), `R88: a day with only a suggested time reads "0 of ${sl.cap}, 1 suggested time" (${why.slice(0, 160)})`);
      } }
    { /* R88: Live never says "In your own workspace:" or lists picking the folder under "When it is built"; the demo still does both */
      const lv = phoneFolder({ ...d, mode: 'live', schedule: { folder: null } }), pk = phoneFolder({ ...d, mode: 'live', schedule: { folder: { name: 'Tubeline' } } }), dm = phoneFolder(d);
      ok(!/In your own workspace/.test(lv.words) && !/In your own workspace/.test(pk.words) && !lv.groups[1].lines.some(l => /^You pick/.test(l)) && !pk.groups[1].lines.some(l => /^You pick/.test(l))
        && /^Not picked yet\. You can pick the folder now/.test(lv.groups[0].lines[0]) && /^Picked: Tubeline\. Tubeline does not use the folder yet\.$/.test(pk.groups[0].lines[0])
        && /In your own workspace: Studio saves/.test(dm.words) && /^You pick your iCloud Drive folder once/.test(dm.groups[1].lines[0]) && lv.groups[1].lines.length === dm.groups[1].lines.length - 1,
        'R88: the iCloud Drive folder row in Live: the folder can be picked now and is not used yet; no "In your own workspace", no pick step under "When it is built"'); }
    { /* R81: a skipped post never sits on a Free block; a Live deletion after a skipped account says so; the London quiet pencil's row */
      const T = Date.now(), sk = d.posts.find(p => p.state === 'planned' && Date.parse(p.at) > T + 36e5);
      if (sk) { const w = { ...d, posts: d.posts.map(p => p.id === sk.id ? { ...p, state: 'skipped' } : p) }, rows = [0, 1, 2, 3].flatMap(o => calendarRows(w, o, T).brands.flatMap(g => g.rows));
        ok(rows.every(r => r.open.every(o => o.kept || !r.posts.some(v => Math.abs(Date.parse(v.post.at) - Date.parse(o.at)) < MIN_GAP_MIN * 60e3))), 'calendarRows (R81): a Free block is never drawn on a skipped post'); }
      const lw = { ...d, mode: MODE.LIVE, schedule: { ...d.schedule, folder: { name: 'iCloud Drive' } }, approvals: [{ id: 'ap_x', accountIds: ['a1', 'a2'] }],
        finished: [{ id: 'fin_x', brandId: d.brands[0].id, state: 'approved', approvalId: 'ap_x', fileName: 'x.mp4', macCopy: { saved: { parts: ['Tubeline', 'B', '2026-12-13'], name: 'x.mp4' } } }],
        posts: [{ id: 'p1', finishedId: 'fin_x', accountId: 'a1', state: 'posted', at: new Date(T).toISOString() }, { id: 'p2', finishedId: 'fin_x', accountId: 'a2', state: 'skipped', at: new Date(T).toISOString() }] };
      const au = macCopyState(lw, 'fin_x'), dn = macCopyState({ ...lw, finished: [{ ...lw.finished[0], macCopy: { ...lw.finished[0].macCopy, deletedAt: new Date(T).toISOString(), by: 'tubeline' } }] }, 'fin_x');
      ok(au.state === 'auto' && /Tubeline deletes .+ by itself while Tubeline is open in Chrome/.test(au.words) && dn.state === 'done' && /once it was posted on every account you did not skip/.test(dn.words), `macCopyState (R81): honest about a skipped account and when it deletes (${dn.words})`); }
  } catch (e) { fail.push('schedule self check stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
