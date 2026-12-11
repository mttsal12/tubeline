/* Tubeline workspace: the Live engine (Wave 5). docs/WAVE5-BRIEF.md decides every word; docs/PROVIDERS.md 4e "Wave 5" decides
 * which numbers exist. Short vertical videos only (YouTube Shorts and TikTok).
 *
 * - The demo refresh: re-reads the demo numbers (nothing is fetched from YouTube or TikTok), when the workspace opens, when Live
 *   opens and every 5 minutes while the page is visible. Problems the owner can try: refresh fails, sign-in expired, daily
 *   allowance used up. "Put it back" removes only the problem it names. State changes only through store.ACTIONS.
 * - ONE rule each, used by every screen: freshness (up to date / out of date / not refreshing / refresh failed), sevenDayWindow
 *   (the publish day plus the next 6 days, in the owner's time zone), equalAge (same platform, same age, like with like), velocity,
 *   drivers (RICHARD's estimate), postingWindows (estimate), experimentBaseline and experimentResult (plain words, never
 *   significance), and metricInfo (what each number is, and the plain words for the ones Tubeline cannot show).
 * - A missed snapshot is never filled in. A video younger than the age is "still collecting". YouTube and TikTok are never added
 *   together without the note that they count views differently. A TikTok post that is "Only you" has no numbers.
 * - Every function that only reads is pure: opening a screen never changes the workspace.
 *
 * Exports (each has a one-line comment where it is defined):
 *   startLiveEngine(store), refreshTick(store), refreshNow(store), tryProblem(name, store), putBack(name, store), onBusy(fn),
 *   planRefresh(doc), freshness(doc), sevenDayWindow(publishedAt, tz), metricInfo, metricAbout(platform, key), numberAt(...),
 *   equalAge(doc, opts), addPlatforms(doc, videoId, opts), velocity(doc, videoId, platform), drivers(doc, opts),
 *   driverGaps(doc, opts), experimentFromDriver(doc, driver, opts), driverBaseline and compareWords (R51: a reading's "then compare"
 *   is the Create experiment dialog's baseline), postingWindows(doc, opts), experimentBaseline(doc, opts),
 *   experimentResult(doc, experiment), settleExperiments(store), selfCheck().
 *   Join (2026-12-11): channel28, accountTotals, changeVsPrev, audienceOf, LIVE_YOUTUBE_NOTES, metricChoice, liveFocus, XP_CHIPS,
 *   experimentView: one answer each for what Live, Overview and RICHARD's panel all show.
 *   R45: wentOutRange, sevenDayWords, failureGone, editsFor, titleNow, XP_FIELD_WORDS, SESSION_END_HOUR; drivers carry change.what,
 *   change.plan, others.words, stage {ok, why} and zone; experimentView carries title, changeWords and zoneNote.
 *   R46: refreshLine(doc, {busy}) and REFRESHED_LINE_MS (the line under Refresh now); posting windows carry videoId (the upload
 *   they name), strength, strengthWords and alternatives; vsMiddle (Against the middle: percentages in points; equalAge rows carry
 *   it as `against`); lengthWords (a draft's takes or target); releaseOf (a private upload's release time can still be set);
 *   howToMake; sendNotes (Publishing, before sending); experimentView carries changeName, how, caveats and a "may" title (ideaWords);
 *   XP_GOING / experimentsGoing (the count "still going"; 'cannot' = "Can't run" is never counted); levelOf; editsAll.
 *   R47: experimentResult says 'cannot' ("Can't run: ... went out on Friday, a weekday") when its Short went out without the change
 *   (madeOf decides; the engine never moves it on); experimentView.canRetry and tryOnNext(store, id) ("Try it on the next Short");
 *   sendNotes takes {action, publishAt} and says what that choice does (verdict, choiceWords, suggest from nextTimeFor); glanceCompare
 *   and sliceWords (At a glance is always all the Shorts, and says what the comparison below is narrowed to).
 *   R47 (engine): allowanceReset / problemReason / failureGoneWhy (the daily allowance names its NEXT reset and ends there by itself);
 *   atAge and AGE_NOTES ("at 7 days (168 hours)" for the counters, "over the first 7 calendar days" for YouTube's day rows);
 *   freshness carries ruleWords (how often it refreshes, when it is out of date), lagWords (YouTube's 2 to 3 day delay) and staleAt;
 *   sevenDayWords says how the dates map to YouTube's Pacific days; one "did better" rule (a group of 3+ against all the others, 3+);
 *   DURATION_NOTE (average view duration is not read against length); ideaOf (a practice copy opens like the Short it copies).
 *   R48: dayOfWeek / isWeekendDay (the day a post counts for is its CALENDAR day in the owner's time zone, midnight to midnight, for
 *   the day-of-week reading, its experiments, Publishing's checks and the posting windows; the "after midnight counts with the night
 *   before" rule is gone); videoKind is a real kind name (contracts.js VIDEO_KINDS, from the take or the record) or KIND_UNKNOWN,
 *   with kindWords, kindParam and kindChoices (what "Kind of video" offers); equalAge carries kindWords.
 *   R48 (fixer): readAll (one set of readings for drivers, driverGaps and the posting windows): a reading whose "did better" group
 *   changes with the age is held back as a gap that says so ("No reading by the topic, under any number. In views, ..."); mergeSame: two
 *   readings over exactly the same Shorts are one ("evening and at the weekend (the same 5 Shorts)"; drivers carry same[]);
 *   baselineWho and resultWords: a baseline and a result name the Shorts ("your 8 earlier YouTube Shorts, of any length"; "better
 *   than 7 of the 8 Shorts it was compared with"), never "similar uploads"; a stored result is said in these words from its counts.
 *   R49 (engine fixer): baselineFor and shortBand (ONE baseline rule for Create experiment, Try it on the next Short and Choose its
 *   Short: the reading's others read again now, of the same length band as the Short it runs on when there are at least 3, else all of
 *   them with the reason said by baselineWho); tryOnNext reads the baseline again ({any} for Publishing's move); experimentsOnShort
 *   (one change per Short: experimentFit refuses a second, experimentView.clashWords and sendNotes warn about an older pair, and a
 *   Short that went out with two tested changes gets no result); a day of the week is not pinned to the zone it was read in (xpTrait
 *   zone '' for it, madeIn kept for the note); posting windows carry hourNote ("The hour, 7 pm, is from one upload ..."), also in
 *   windowFromLive's words; planRefresh.keep and otherFreshness (TikTok's account totals are handed to the store while YouTube is held
 *   or failing).
 */
import { PLATFORMS, PLATFORM_NAMES, EXPERIMENT_FIELDS, LIVE_PROBLEMS, MODE, AUDIENCE_AGES, CONN, VIDEO_KINDS, openingKind } from './contracts.js';
import { DEMO_SOURCE_WORDS, TIKTOK_PRIVATE_WHY, MISSED_PC_OFF, demoWorkspace } from './fixtures.js';
import { numbersHold, channelSnapshot, relTime, inSentence, DAY_NAMES, hourWords, windowWords, zoneWords, outTitle, attention, videoTarget, isSent, draftTarget } from './shell.js';
import { platformRecord } from './publish-demo.js';
import { when } from './ui.js';

/* ---------- constants ---------- */
const HOUR = 36e5, DAY = 864e5;
/** How often the demo refresh runs while the page is visible. */
export const REFRESH_EVERY_MS = 5 * 60e3;
/** No successful refresh for longer than this: "out of date". */
export const STALE_AFTER_MS = DAY;
/** The ages an equal-age comparison can use. */
export const COMPARE_AGES = Object.freeze(['1h', '24h', '7d']);
const AGE_MS = { '1h': HOUR, '24h': DAY, '7d': 7 * DAY };
/** "24 hours": an age in words. */
export const AGE_WORDS = Object.freeze({ '1h': '1 hour', '24h': '24 hours', '7d': '7 days' });
/** "First 24 hours": an age as a heading. R47: "7 days" has two meanings, and the Age choice says both: Tubeline's snapshot of
 *  views, likes and comments is taken 168 hours after a Short went out; YouTube's other numbers cover 7 calendar days (sevenDayWindow). */
export const AGE_LABELS = Object.freeze({ '1h': 'First hour', '24h': 'First 24 hours', '7d': '7 days (168 hours, or 7 calendar days)' });
/** R47: what "7 days" means for each kind of number, in words for beside the Age choice. */
export const AGE_NOTES = Object.freeze({ '7d': 'At 7 days, views, likes and comments are Tubeline\'s snapshot taken 168 hours after a Short went out. YouTube\'s other numbers (engaged views, average percentage viewed, average view duration, subscribers gained, shares) cover 7 calendar days: the day it went out plus the next 6.' });
/** R47: an age for one number, ONE rule for every sentence that says it: "at 24 hours", "at 7 days (168 hours)" for a snapshot of the
 *  public counters, "over the first 7 calendar days" for YouTube's day-row numbers (the day it went out plus the next 6). */
export function atAge(age, metric = 'views', platform = 'youtube') {
  const k = metricAbout(platform, metric).kind;
  if (age === '7d') return k === 'days' ? 'over the first 7 calendar days' : 'at 7 days (168 hours)';
  return `at ${AGE_WORDS[age] || age}`;
}
/** The length bands (ids are used in the URL: band=30-60). */
export const BANDS = Object.freeze([
  { id: 'under-30', words: 'under 30 seconds', test: (s) => s < 30 },
  { id: '30-60', words: '30 to 60 seconds', test: (s) => s >= 30 && s <= 60 },
  { id: 'over-60', words: 'over 60 seconds', test: (s) => s > 60 }
]);
/** Which length band a number of seconds falls in. */
export const bandOf = (sec) => (BANDS.find(b => b.test(Number(sec) || 0)) || BANDS[0]).id;
const bandWords = (id) => BANDS.find(b => b.id === id)?.words || '';
/** Where the numbers come from, in words. */
export const SOURCE_WORDS = Object.freeze({ demo: DEMO_SOURCE_WORDS, youtube_data: 'YouTube (public numbers)', youtube_analytics: 'YouTube Analytics', tiktok: 'TikTok (public numbers)', manual: 'Entered by you' });
/** Which platform a block of numbers is from, in words. */
export const PLATFORM_WORDS = Object.freeze({ youtube: 'YouTube Shorts', tiktok: 'TikTok', all: 'YouTube Shorts and TikTok added together (two different kinds of view count)' });
/** The note every YouTube + TikTok total carries (PROVIDERS 4e point 4). */
export const COMBINE_NOTE = 'This adds two different kinds of view count: YouTube counts a view at every start or replay, and TikTok\'s page for apps does not say how it counts one.';
/** Why a comparison is never across both platforms. */
export const COMBINE_REFUSED = 'YouTube and TikTok are compared side by side, never added together: they count views differently.';
/** The label on everything RICHARD infers. */
export const estimateLabel = (doc) => doc?.mode === MODE.LIVE ? 'RICHARD\'s reading of your numbers: an estimate, not a fact' : 'RICHARD\'s reading of the demo numbers: an estimate, not a fact';
/** "Try a problem (demo)": the three problems, their button words and the plain reason each one gives. */
export const PROBLEMS = Object.freeze({
  refresh_failed: { name: 'refresh_failed', label: 'Refresh fails', result: 'failed', reason: 'YouTube did not answer, so nothing new was read (demo)' },
  /* the sign-in problem lives where every screen reads sign-ins: the YouTube connection itself (Settings, Overview, the top bar,
   * Publishing). Reconnecting YouTube in Settings ends it, exactly as a real reconnect would. */
  signin_expired: { name: 'signin_expired', label: 'Sign-in expired', result: 'connection', reason: 'your YouTube sign-in expired, so Tubeline cannot read your numbers until you sign in again (demo)' },
  /* R47: the reason names the NEXT reset (allowanceReset), with its day: "which is Sat, Dec 12, 2:00 AM in your time zone". The
   * static words below are only its start (failureGone matches a stored reason by it). */
  allowance_used: { name: 'allowance_used', label: 'Daily allowance used up', result: 'failed', reason: 'YouTube\'s daily allowance for reading numbers is used up; it starts again at midnight Pacific time (demo)' }
});
/** R47: the words every daily-allowance reason starts with (stored reasons are matched by them, whatever reset time they name). */
export const ALLOWANCE_LEAD = 'YouTube\'s daily allowance for reading numbers is used up';
const problemName = (n) => n === 'refresh_fails' ? 'refresh_failed' : n;
/** The words the YouTube connection carries while the sign-in problem is tried on Live (Settings shows them). */
export const SIGNIN_TRIED = 'Sign-in expired (simulated on Live for the demo). Reconnect YouTube to sign in again.';
const PACIFIC = 'America/Los_Angeles';
/** R47: the daily-allowance problem, ONE answer for its reason, for every screen (the status line, the banner, the top bar, Overview)
 *  and for the engine: the allowance was used up when he tried it (the activity line "Tried a problem on Live (demo): the daily
 *  allowance used up"), and it starts again at the first midnight Pacific time after that. Once that moment has passed the problem is
 *  over by itself (problemOn says ''), so the next refresh works: it never says "starts again at 2:00 AM" at 2:02 AM.
 *  {triedAt, at (the reset, ISO), passed, words ("Sat, Dec 12, 2:00 AM"), reason (the whole plain reason)}. Pure. */
export function allowanceReset(doc, { now = Date.now() } = {}) {
  const line = [...(doc?.audit || [])].reverse().find(e => e.action === 'analytics.problem' && /daily allowance/i.test(e.detail || ''));
  const t0 = Date.parse(line?.at || ''), triedAt = Number.isFinite(t0) ? t0 : now;
  const at = dayStartMs(addDays(ymdIn(triedAt, PACIFIC), 1), PACIFIC), iso = new Date(at).toISOString(), words = when(iso, doc);
  return { triedAt: new Date(triedAt).toISOString(), at: iso, passed: now >= at, words,
    reason: `${ALLOWANCE_LEAD}; it starts again at midnight Pacific time, which is ${words} in your time zone (demo)`,
    backWords: `YouTube's daily allowance started again at midnight Pacific time (${words} in your time zone)` };
}
/** The plain reason a tried problem gives now: the allowance one names its next reset (allowanceReset). */
export function problemReason(doc, name, { now = Date.now() } = {}) {
  const p = PROBLEMS[problemName(name)]; if (!p) return '';
  return p.name === 'allowance_used' ? allowanceReset(doc, { now }).reason : p.reason;
}
/** The problem being tried on Live now ('' = none), ONE answer for every screen: the sign-in problem is on only while the YouTube
 *  connection still shows it expired (he may have reconnected in Settings since); R47: the daily allowance one only until its reset
 *  (allowanceReset). */
export function problemOn(doc, { now = Date.now() } = {}) {
  const p = doc?.live?.problem || ''; if (!PROBLEMS[p]) return '';
  if (p === 'allowance_used' && allowanceReset(doc, { now }).passed) return '';
  return p === 'signin_expired' && doc?.connections?.youtube?.status !== CONN.EXPIRED ? '' : p;
}

/* ---------- metrics (PROVIDERS 4e Wave 5; never claim more) ---------- */
const COUNTER_WHY = 'Tubeline\'s own snapshot of the public counter, taken 1 hour, 24 hours and 7 days after the video went out';
const DAYS_WHY = 'YouTube\'s day rows added up over the first 7 days (the publish day plus the next 6)';
/* R46: an average is never added up: YouTube gives it for the whole date range asked for */
const AVG_WHY = 'YouTube\'s average for the first 7 days (the publish day plus the next 6), as one number for those dates, never added up';
const DAYS_ONLY = 'YouTube gives this only as whole days, so there is a 7-day number but no first-hour or 24-hour one';
const STUDIO_ONLY = 'Only in YouTube Studio';
const REPORT_FILES = 'Not read by Tubeline: YouTube gives these only in its daily report files';
const TIKTOK_NO = 'TikTok does not share this with apps';
const AUDIENCE_WHY = 'YouTube gives age groups for the whole channel as shares of signed-in viewers, not as counts, and only when enough people watched';
const M = (platform, key, label, o = {}) => Object.freeze({ key, label, platform, available: true, why: '', ages: [], kind: '', format: 'number', snapKey: key, agesWhy: '', ...o });
const off = (platform, key, label, why) => M(platform, key, label, { available: false, why });
/** Every metric the brief names: {key, label, platform, available, why, ages, kind ('counters' | 'days' | 'account'), format}. */
export const metricInfo = Object.freeze({
  youtube: Object.freeze({
    views: M('youtube', 'views', 'Views', { ages: COMPARE_AGES, kind: 'counters', why: COUNTER_WHY }),
    likes: M('youtube', 'likes', 'Likes', { ages: COMPARE_AGES, kind: 'counters', why: COUNTER_WHY }),
    comments: M('youtube', 'comments', 'Comments', { ages: COMPARE_AGES, kind: 'counters', why: COUNTER_WHY }),
    engagedViews: M('youtube', 'engagedViews', 'Engaged views', { ages: ['7d'], kind: 'days', why: DAYS_WHY, agesWhy: DAYS_ONLY }),
    shares: M('youtube', 'shares', 'Shares', { ages: ['7d'], kind: 'days', why: DAYS_WHY, agesWhy: DAYS_ONLY }),
    subscribersGained: M('youtube', 'subscribersGained', 'Subscribers gained', { ages: ['7d'], kind: 'days', why: DAYS_WHY, agesWhy: DAYS_ONLY }),
    avgViewDurationSec: M('youtube', 'avgViewDurationSec', 'Average view duration', { ages: ['7d'], kind: 'days', format: 'seconds', why: AVG_WHY, agesWhy: DAYS_ONLY }),
    avgViewPct: M('youtube', 'avgViewPct', 'Average percentage viewed', { ages: ['7d'], kind: 'days', format: 'percent', why: AVG_WHY, agesWhy: DAYS_ONLY }),
    stayedToWatch: off('youtube', 'stayedToWatch', 'Stayed to watch', STUDIO_ONLY),
    viewedVsSwiped: off('youtube', 'viewedVsSwiped', 'Viewed vs swiped away', STUDIO_ONLY),
    impressions: off('youtube', 'impressions', 'Impressions', REPORT_FILES),
    ctr: off('youtube', 'ctr', 'Click-through rate', REPORT_FILES),
    /* join: PROVIDERS 4f confirms both. Age groups: shares of signed-in viewers for the channel's last 28 days (no counts, no days,
     * none at all below YouTube's unpublished limit). Watch hours: YouTube's own estimate of the time watched. Channel only. */
    ageGroups: M('youtube', 'ageGroups', 'Audience age groups', { kind: 'audience', format: 'percent', why: AUDIENCE_WHY }),
    watchHours: M('youtube', 'watchHours', 'Watch hours (YouTube\'s estimate)', { kind: 'days', why: 'YouTube\'s own estimate of the time people spent watching, added up over the days' })
  }),
  tiktok: Object.freeze({
    views: M('tiktok', 'views', 'Views', { ages: COMPARE_AGES, kind: 'counters', why: COUNTER_WHY + ' (public posts only)' }),
    likes: M('tiktok', 'likes', 'Likes', { ages: COMPARE_AGES, kind: 'counters', why: COUNTER_WHY + ' (public posts only)' }),
    comments: M('tiktok', 'comments', 'Comments', { ages: COMPARE_AGES, kind: 'counters', why: COUNTER_WHY + ' (public posts only)' }),
    shares: M('tiktok', 'shares', 'Shares', { ages: COMPARE_AGES, kind: 'counters', why: COUNTER_WHY + ' (public posts only)' }),
    followers: M('tiktok', 'followers', 'Followers', { kind: 'account', why: 'From the TikTok account\'s own totals' }),
    accountLikes: M('tiktok', 'accountLikes', 'Likes on the account', { kind: 'account', snapKey: 'likes', why: 'From the TikTok account\'s own totals' }),
    watchTime: off('tiktok', 'watchTime', 'Watch time', TIKTOK_NO),
    retention: off('tiktok', 'retention', 'How long people stayed', TIKTOK_NO),
    swipeAway: off('tiktok', 'swipeAway', 'Swiped away', TIKTOK_NO),
    trafficSource: off('tiktok', 'trafficSource', 'Where viewers came from', TIKTOK_NO)
  })
});
/** One metric's facts for a platform; unknown keys (and any click-through rate) say why there is no number. */
export function metricAbout(platform, key) {
  const p = platform === 'tiktok' ? 'tiktok' : 'youtube';
  if (/^ctr/i.test(String(key || ''))) return metricInfo.youtube.ctr;
  return metricInfo[p][key] || off(p, String(key || ''), String(key || 'This number'), 'Tubeline does not read this number');
}
const lower = (label) => label.charAt(0).toLowerCase() + label.slice(1);
const nfmt = (x, d = 1) => new Intl.NumberFormat(undefined, { maximumFractionDigits: d }).format(x);
/** A value in words for its metric: "1,120", "84.1%", "35.3 s". */
export function fmtValue(value, metric = 'views', platform = 'youtube') {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const f = metricAbout(platform, metric).format;
  return f === 'percent' ? `${nfmt(value)}%` : f === 'seconds' ? `${nfmt(value)} s` : nfmt(value, value < 100 ? 1 : 0);
}

/** R46: one number against a middle, ONE rule for Live's "Against the middle" column and anything else that says it: "Above, by 120",
 *  "Below, by 3.2 s"; a percentage moves in points ("Above, by 14.8 points": 91.4% against 76.6% is 14.8 points, not 14.8%), as
 *  changeVsPrev says it. '' when either is missing. */
export function vsMiddle(value, middle, metric = 'views', platform = 'youtube') {
  if (value == null || middle == null || !Number.isFinite(Number(value)) || !Number.isFinite(Number(middle))) return '';
  const f = metricAbout(platform, metric).format, d = Math.round(Math.abs(value - middle) * 10) / 10;
  if (d === 0) return 'At the middle';
  return `${value > middle ? 'Above' : 'Below'}, by ${f === 'percent' ? `${nfmt(d)} ${d === 1 ? 'point' : 'points'}` : fmtValue(d, metric, platform)}`;
}

/* ---------- time: the owner's time zone, calendar days ---------- */
const browserZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
const validZone = (z) => { try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return z; } catch { return 'UTC'; } };
/** The owner's time zone (his answer, else this browser's). */
export const zoneOf = (doc) => validZone(doc?.profile?.timezone || browserZone());
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }, FMT = new Map();
function partsIn(t, zone) {
  let f = FMT.get(zone);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); FMT.set(zone, f); }
  const p = {}; for (const x of f.formatToParts(new Date(t))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, hour: (+p.hour) % 24, minute: +p.minute, second: +p.second, wd: WD[p.weekday] ?? 0 };
}
const pad = (n) => String(n).padStart(2, '0');
/** The calendar day (YYYY-MM-DD) a moment falls on in a time zone. */
export const ymdIn = (t, zone) => { const p = partsIn(t, zone); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; };
const addDays = (ymd, n) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
function dayStartMs(ymd, zone) {
  const [y, m, d] = ymd.split('-').map(Number), guess = Date.UTC(y, m - 1, d);
  const offset = (t) => { const p = partsIn(t, zone); return Date.UTC(p.y, p.m - 1, p.d, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; };
  let t = guess - offset(guess); t = guess - offset(t); return t;
}
/** "Nov 25": a calendar day in words. */
export const dayWords = (ymd) => ymd ? new Date(ymd + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }) : '—';
/** The 7-day window, ONE rule: the publish day plus the next 6 days in the owner's time zone (Nov 25 -> Nov 25 to Dec 1).
 *  {from, to, days: 7, zone, startsAt, endsAt (the moment the window is over), words}; null for a bad time. */
export function sevenDayWindow(publishedAt, tz) {
  const t = Date.parse(publishedAt || ''); if (!Number.isFinite(t)) return null;
  const zone = validZone(tz || browserZone()), from = ymdIn(t, zone), to = addDays(from, 6);
  return { from, to, days: 7, zone, startsAt: new Date(dayStartMs(from, zone)).toISOString(), endsAt: new Date(dayStartMs(addDays(from, 7), zone)).toISOString(), words: `${dayWords(from)} to ${dayWords(to)}` };
}
/** R45: the source line of a Short's first 7 days, ONE answer that agrees with LIVE_YOUTUBE_NOTES: the dates are the day it went out
 *  by the owner's calendar plus the next 6; YouTube counts those dates as Pacific-time days (PROVIDERS 4f, docs/LIVE.md section 4).
 *  {dates ("Nov 29 to Dec 5"), words (the whole line after the source), window}. In the demo the numbers are made up for those dates. */
export function sevenDayWords(doc, publishedAt) {
  const w = sevenDayWindow(publishedAt, zoneOf(doc)); if (!w) return { dates: '', words: '', window: null, pacificWords: '' };
  const how = `the day it went out (by your calendar, ${zw(w.zone)}) plus the next 6`;
  /* R47: how those dates map, said in the line itself: YouTube's days run midnight to midnight Pacific time, which is "Nov 7, 2:00 AM
   * to Nov 14, 2:00 AM" in his time zone (the same moments as his own days when he is on Pacific time) */
  const ps = dayStartMs(w.from, PACIFIC), pe = dayStartMs(addDays(w.to, 1), PACIFIC), clock = (t) => when(new Date(t).toISOString(), doc, { weekday: undefined });
  const same = ps === Date.parse(w.startsAt) && pe === Date.parse(w.endsAt);
  const pacificWords = same ? 'YouTube counts these dates as Pacific-time days, which are your own days' : `YouTube counts these dates as Pacific-time days, midnight to midnight Pacific time: ${clock(ps)} to ${clock(pe)} in your time zone`;
  return { dates: w.words, window: w, pacificWords, pacificFrom: new Date(ps).toISOString(), pacificTo: new Date(pe).toISOString(),
    words: doc?.mode === MODE.DEMO ? `${w.words}: ${how}. In the live workspace, ${pacificWords}; here the numbers are made up for these dates`
      : `${w.words}: ${how}. ${pacificWords}` };
}

/* ---------- one video's facts ---------- */
const takeOf = (v) => (v?.variants || []).find(x => x.id === v.approvedVariantId) || null;
const takeLen = (t) => Math.round(t?.media?.durationSec || (t?.scenes || []).reduce((a, s) => a + (Number(s.dur) || 0), 0) || 0);
/** How long a video runs: its approved take; else its takes when they all run the same length (R46: the Moon draft's takes run
 *  49 s, so it is 49 s, not its 45 s target); 0 when its takes differ (not known until one is approved); else the length it was made
 *  at. A target is never a run time: use lengthWords to say a draft's target. */
export function lengthOf(v) {
  const t = takeOf(v); if (t) return takeLen(t) || Math.round(v?.lengthSec || 0);
  const ts = (v?.variants || []).map(takeLen).filter(Boolean);
  if (ts.length) return new Set(ts).size === 1 ? ts[0] : 0;
  return Math.round(v?.lengthSec || 0);
}
/** R46: a Short's length in words, ONE answer for Live's Short detail, Studio and the experiment checks: {sec, words, from: 'take' |
 *  'takes' | 'target' | 'record' | ''}. "49 s" (its approved take), "49 s (all 3 takes)", "takes run 47 to 52 s", "45 s target (your
 *  answer; no takes yet)" for a Short not made yet (shell.js videoTarget: the owner's answer now), "51 s" (a record). */
export function lengthWords(doc, v) {
  if (!v) return { sec: 0, words: 'length not known', from: '' };
  const t = takeOf(v); if (t) { const sec = lengthOf(v); return { sec, words: sec ? `${sec} s` : 'length not known', from: 'take' }; }
  const ts = (v.variants || []).map(takeLen).filter(Boolean);
  if (ts.length) { const lo = Math.min(...ts), hi = Math.max(...ts); return lo === hi ? { sec: lo, words: ts.length === 1 ? `${lo} s (its take)` : `${lo} s (all ${ts.length} takes)`, from: 'takes' } : { sec: 0, words: `takes run ${lo} to ${hi} s`, from: 'takes' }; }
  if (!isSent(v) && !(doc?.publishJobs || []).some(j => j.videoId === v.id && j.status !== 'cancelled')) {
    let sec = 0; try { sec = Number(videoTarget(doc, v)?.lengthSec) || 0; } catch { sec = 0; }
    sec = sec || Number(doc?.profile?.lengthSec) || Number(v.lengthSec) || 0;
    return { sec, words: sec ? `${sec} s target (your answer; no takes yet)` : 'length not known', from: sec ? 'target' : '' };
  }
  const sec = Math.round(Number(v.lengthSec) || 0); return { sec, words: sec ? `${sec} s` : 'length not known', from: sec ? 'record' : '' };
}
/** What the video opens with: the approved take's first line, else the record's hook. */
export function hookOf(v) { const t = takeOf(v); return String(t?.scenes?.[0]?.text || v?.hook || '').trim(); }
/** 'question' (the line's FIRST sentence ends with a question mark), 'statement', or '' (no line). R51: contracts.js openingKind, the
 *  judge Studio's hook check uses too, so "What if the Moon disappeared tonight? Try it with a plasma ball." opens with a question on
 *  Live and in Studio alike (it was judged by its last sentence here). */
export const lineKind = (line) => openingKind(line);
export const hookKind = (v) => lineKind(hookOf(v));
/** The words on the cover: the approved take's cover text, else the record's. */
export function coverTextOf(v) { const t = takeOf(v); return String(t?.thumbnail?.text || v?.coverText || '').trim(); }
/** R48: a Short whose kind cannot be told: its id in the address (kind=unknown) and its words. Never a kind of its own. */
export const KIND_UNKNOWN = 'unknown';
export const KIND_UNKNOWN_WORDS = 'Kind not known';
/** The kind of video for "same kind" comparisons, ONE rule: its approved take's kind (the script it was made from), else the kind its
 *  record says (a Short that went out without a take in Tubeline), as a VIDEO_KINDS name ("Countdown"); KIND_UNKNOWN when it cannot be
 *  told. R48: it was the take's whole plan ("In the example script: a fast countdown ...") or the word "short", so the filter offered
 *  a 200-character sentence and put every older Short under "Short". */
export const videoKind = (v) => { const t = takeOf(v), k = t ? (t.kind || v?.kind) : v?.kind; return VIDEO_KINDS.includes(k) ? k : KIND_UNKNOWN; };
/** R48: a kind in words: its name, or "Kind not known". */
export const kindWords = (k) => VIDEO_KINDS.includes(k) ? k : KIND_UNKNOWN_WORDS;
/** R48: a kind from the address, checked: a VIDEO_KINDS name or KIND_UNKNOWN, else '' (any kind). */
export const kindParam = (k) => VIDEO_KINDS.includes(k) || k === KIND_UNKNOWN ? k : '';
/** R48: what "Kind of video" offers, ONE answer for Live's choice and its checks: the kinds of the Shorts out on a platform (pf
 *  'youtube' | 'tiktok' | 'both'), [{id, words, n}], real kinds by name, "Kind not known" last (only when a Short's kind cannot be
 *  told). offer: true when there are two or more to choose between. */
export function kindChoices(doc, { pf = 'both', now = Date.now() } = {}) {
  const ps = PLATFORMS.includes(pf) ? [pf] : PLATFORMS, m = new Map();
  for (const v of doc?.videos || []) if (ps.some(p => outOn(doc, v, p, now))) { const k = videoKind(v); m.set(k, (m.get(k) || 0) + 1); }
  const list = [...m.entries()].map(([id, n]) => ({ id, words: kindWords(id), n })).sort((a, b) => (a.id === KIND_UNKNOWN) - (b.id === KIND_UNKNOWN) || a.words.localeCompare(b.words));
  return { list, offer: list.length >= 2 };
}
/** When and how a video went out on a platform, from publish-demo.js platformRecord (the one judge of what is out):
 *  {at, private, jobId} or null (not out there, or YouTube private, or scheduled for later). */
/** Whether a Short already has an upload on a platform (public, private or scheduled): its words there are fixed by that upload, so a
 *  new Studio version would not reach it. Live's "Draft it in Studio" uses this; a Short that is out uses Stage a metadata edit. */
export function uploadedOn(doc, v, platform) {
  if (!v) return false;
  return platformRecord(doc, v.id).entries.some(e => e.platform === platform && (e.onPlatform || e.phonePosted) && ['live', 'private_done', 'scheduled'].includes(e.job?.status));
}

export function outOn(doc, v, platform, now = Date.now()) {
  if (!v) return null;
  const es = platformRecord(doc, v.id).entries.filter(e => e.platform === platform && (e.onPlatform || e.phonePosted));
  const found = [];
  for (const e of es) {
    const j = e.job;
    if (platform === 'youtube') {
      if (j.status === 'live') found.push({ at: j.doneAt || v.publishedAt || j.sentAt, private: false, jobId: j.id });
      else if (j.status === 'scheduled' && j.publishAt && Date.parse(j.publishAt) <= now) found.push({ at: j.publishAt, private: false, jobId: j.id });
    } else if (j.status === 'private_done' || (j.status === 'live' && j.tiktok?.privacy === 'SELF_ONLY')) found.push({ at: j.doneAt || j.sentAt, private: true, jobId: j.id });
    else if (j.status === 'live') found.push({ at: j.doneAt || j.sentAt, private: false, jobId: j.id });
  }
  return found.filter(x => x.at).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0] || null;
}
const snapOf = (doc, videoId, platform, age, kind) => (doc.analytics || []).filter(a => a.scope === 'video' && a.videoId === videoId && a.platform === platform && a.age === age && a.kind === kind)
  .sort((a, b) => (a.fetchedAt < b.fetchedAt ? 1 : -1))[0] || null;
const videoById = (doc, id) => (doc.videos || []).find(v => v.id === id) || null;
const NOT_TAKEN = (doc) => doc.mode === MODE.DEMO ? 'Not taken: the sample numbers stop on the day the sample was made (demo)' : 'Not taken: there is no snapshot at this age';
const NOT_READ = (doc) => doc.mode === MODE.DEMO ? 'Not read: the sample numbers stop on the day the sample was made (demo)' : 'Not read yet: YouTube\'s day rows for these dates are not in yet';

/** One number for one video at one age: {value, state: 'ok' | 'missing' | 'collecting' | 'private' | 'not_out' | 'unavailable', why,
 *  postedAt, dueAt, takenAt, from, to, source, snapshotId}. A missed snapshot is never filled in from its neighbours. */
export function numberAt(doc, videoId, { platform = 'youtube', age = '24h', metric = 'views', now = Date.now() } = {}) {
  const v = typeof videoId === 'object' ? videoId : videoById(doc, videoId), info = metricAbout(platform, metric);
  const base = { videoId: v?.id || String(videoId || ''), title: v?.title || '', platform, age, metric, value: null, why: '', postedAt: null, dueAt: null };
  if (!v) return { ...base, state: 'not_out', why: 'No such video' };
  if (!info.available) return { ...base, state: 'unavailable', why: info.why };
  if (!info.ages.includes(age)) return { ...base, state: 'unavailable', why: info.agesWhy || `${info.label} is not counted at this age` };
  const out = outOn(doc, v, platform, now);
  if (!out) return { ...base, state: 'not_out', why: `Not out on ${PLATFORM_NAMES[platform] || platform}` };
  base.postedAt = out.at;
  const due = info.kind === 'days' ? Date.parse(sevenDayWindow(out.at, zoneOf(doc)).endsAt) : Date.parse(out.at) + AGE_MS[age];
  base.dueAt = new Date(due).toISOString();
  if (out.private) return { ...base, state: 'private', why: TIKTOK_PRIVATE_WHY };
  const s = snapOf(doc, v.id, platform, age, info.kind);
  const at = s ? { snapshotId: s.id, takenAt: s.missing ? null : s.fetchedAt, from: s.from, to: s.to, source: s.source } : {};
  if (s?.missing) return { ...base, ...at, state: 'missing', why: s.missingWhy };
  const val = s ? Number(s.metrics?.[info.snapKey]) : NaN;
  if (s && s.metrics?.[info.snapKey] != null && Number.isFinite(val)) return { ...base, ...at, state: 'ok', value: val };
  if (now < due) return { ...base, state: 'collecting', why: info.kind === 'days' ? 'Still collecting: its first 7 calendar days are not over yet' : `Still collecting: not ${AGE_WORDS[age]} old yet` };
  if (s) return { ...base, ...at, state: 'missing', why: `${info.label} is not in that snapshot` };
  return { ...base, state: 'missing', why: info.kind === 'days' ? NOT_READ(doc) : NOT_TAKEN(doc) };
}

const median = (sorted) => { const n = sorted.length; if (!n) return null; return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2; };
const round = (x, f) => x == null ? null : f === 'number' ? Math.round(x) : Math.round(x * 10) / 10;
function spread(values, format) { const s = [...values].sort((a, b) => a - b); return { n: s.length, middle: round(median(s), format), low: s.length ? s[0] : null, high: s.length ? s[s.length - 1] : null }; }
const sourcesOf = (rows) => [...new Set(rows.map(r => r.source).filter(Boolean))].map(s => SOURCE_WORDS[s] || s);

/** Equal-age comparison, ONE rule: same platform, same age, optionally the same length band and kind of video.
 *  {platform, age, metric, label, band, format, rows: [per video], n, middle, low, high, tooFew (n < 3), words, collecting,
 *  missing, sourceWords, coveredFrom, coveredTo, refused}. Rows are shown even when there are too few to compare. */
export function equalAge(doc, { platform = 'youtube', age = '24h', band = '', format = '', metric = 'views', now = Date.now() } = {}) {
  const info = metricAbout(platform, metric), head = { platform, platformWords: PLATFORM_WORDS[platform] || '', age, ageWords: AGE_WORDS[age] || '', atWords: atAge(age, metric, platform), metric, label: info.label, band, bandWords: bandWords(band), format: kindParam(format), kindWords: kindParam(format) ? kindWords(kindParam(format)) : '' };
  if (!PLATFORMS.includes(platform)) return { ...head, rows: [], n: 0, middle: null, low: null, high: null, tooFew: true, collecting: 0, missing: 0, words: COMBINE_REFUSED, refused: COMBINE_REFUSED, sourceWords: [], coveredFrom: '', coveredTo: '' };
  const rows = [], fk = kindParam(format);   // R48: only a real kind (or "Kind not known") narrows; anything else is any kind
  for (const v of doc.videos || []) {
    const out = outOn(doc, v, platform, now); if (!out) continue;
    const len = lengthOf(v), b = bandOf(len);
    if (band && b !== band) continue;
    if (fk && videoKind(v) !== fk) continue;
    rows.push({ ...numberAt(doc, v, { platform, age, metric, now }), lengthSec: len, band: b, hook: hookKind(v), kind: videoKind(v), demo: !!v.demo });
  }
  rows.sort((a, b) => Date.parse(a.postedAt) - Date.parse(b.postedAt));
  const ok = rows.filter(r => r.state === 'ok'), sp = spread(ok.map(r => r.value), info.format);
  /* R47: average view duration across lengths says that length alone moves it */
  const caveat = metric === 'avgViewDurationSec' && !band && new Set(rows.map(r => r.band)).size > 1 ? `${DURATION_NOTE.charAt(0).toUpperCase()}${DURATION_NOTE.slice(1)}` : '';
  const words = !info.available ? info.why : !sp.n ? 'No numbers to compare yet' : sp.n < 3 ? `Too few to compare (n = ${sp.n})`
    : `Middle ${fmtValue(sp.middle, metric, platform)} ${lower(info.label)} ${atAge(age, metric, platform)}, lowest ${fmtValue(sp.low, metric, platform)} to highest ${fmtValue(sp.high, metric, platform)} (n = ${sp.n})${caveat ? `. Note: ${lower(caveat)}` : ''}`;
  /* R45: "went out X to Y" is ONE rule: the days the counted Shorts went out (the n the middle rests on), in the owner's time zone.
   * It was the last snapshot's date, so 24 hours said "to Dec 10" for a Short that went out Dec 9. With nothing counted yet, the
   * days of the Shorts listed. */
  const wentOut = wentOutRange(doc, ok.length ? ok : rows);
  /* R46: each row's place against the middle, in vsMiddle's words (only when there are enough to compare) */
  for (const r of rows) r.against = r.state === 'ok' && sp.n >= 3 ? vsMiddle(r.value, sp.middle, metric, platform) : '';
  return { ...head, rows, ...sp, tooFew: sp.n < 3, words, collecting: rows.filter(r => r.state === 'collecting').length, missing: rows.filter(r => r.state === 'missing').length,
    sourceWords: sourcesOf(ok), coveredFrom: wentOut.from, coveredTo: wentOut.to, wentOutWords: wentOut.words, refused: '', caveat };
}
/** The days a set of rows went out, in the owner's time zone: {from, to, words ("went out Oct 31 to Dec 2 (the 10 counted)")}. */
export function wentOutRange(doc, rows = []) {
  const days = rows.filter(r => r.postedAt).map(r => ymdIn(r.postedAt, zoneOf(doc))).sort();
  if (!days.length) return { from: '', to: '', words: '' };
  const from = days[0], to = days[days.length - 1];
  return { from, to, words: from === to ? `went out ${dayWords(from)}` : `went out ${dayWords(from)} to ${dayWords(to)}` };
}
/** One video's number on YouTube and on TikTok, side by side; a total only when both exist, and always with COMBINE_NOTE. */
export function addPlatforms(doc, videoId, { age = '24h', metric = 'views', now = Date.now() } = {}) {
  const youtube = numberAt(doc, videoId, { platform: 'youtube', age, metric, now }), tiktok = numberAt(doc, videoId, { platform: 'tiktok', age, metric, now });
  const both = youtube.state === 'ok' && tiktok.state === 'ok', total = both ? youtube.value + tiktok.value : null;
  return { youtube, tiktok, total, note: both ? COMBINE_NOTE : '', words: both ? `${fmtValue(total, metric)} added together. ${COMBINE_NOTE}` : 'Shown side by side: there is no number to add on one of the platforms.' };
}

/** Views per hour over the first 24 hours, worked out from Tubeline's snapshots: {value, why, views24, firstHour, words, how}. */
export function velocity(doc, videoId, platform = 'youtube', { now = Date.now() } = {}) {
  const c = numberAt(doc, videoId, { platform, age: '24h', metric: 'views', now });
  if (c.state !== 'ok') return { value: null, perHour: null, state: c.state, why: c.why, platform, words: `No views per hour: ${inSentence(c.why)}` };
  const h1 = numberAt(doc, videoId, { platform, age: '1h', metric: 'views', now }), value = Math.round(c.value / 24 * 10) / 10;
  return { value, perHour: value, state: 'ok', why: '', platform, views24: c.value, firstHour: h1.state === 'ok' ? h1.value : null, firstHourWhy: h1.state === 'ok' ? '' : h1.why,
    words: `About ${nfmt(value)} views an hour over the first 24 hours`, how: 'Worked out from Tubeline\'s snapshots: the views at 24 hours divided by 24', source: c.source };
}

/* ---------- RICHARD's drivers: deterministic rules over the numbers (an estimate) ---------- */
const BUCKETS = [
  /* R46: each block runs from one hour to where the next starts, so every minute has one block: 11:30 am is morning, 4:30 pm is
   * midday, 12:30 am is night. R48: a block is a time of day only; the day a post counts for is its calendar day (dayOfWeek) */
  { id: 'morning', words: 'went out in the morning (5 am to 12 noon)', at: 'in the morning (5 am to 12 noon', test: (h) => h >= 5 && h <= 11 },
  { id: 'midday', words: 'went out around midday (12 noon to 5 pm)', at: 'around midday (12 noon to 5 pm', test: (h) => h >= 12 && h <= 16 },
  { id: 'evening', words: 'went out in the evening (5 to 10 pm)', at: 'in the evening (5 to 10 pm', test: (h) => h >= 17 && h <= 21 },
  { id: 'night', words: 'went out at night (10 pm to 5 am)', at: 'at night (10 pm to 5 am', test: () => true }
];
const bucketOf = (h) => BUCKETS.find(b => b.test(h)).id;
const bucket = (k) => BUCKETS.find(b => b.id === k) || BUCKETS[3];
/** The hour the night time block (10 pm to 5 am) ends. R48: a time of day only, never a day boundary (it was the "counts with the
 *  night before" rule, which put Saturday 12:30 am on Friday and Monday 1 am on Sunday; that rule is gone). */
export const SESSION_END_HOUR = 5;
/** R48: the day of the week a moment counts for (0 = Sunday), ONE rule for the day-of-week reading, its experiments (key, baseline,
 *  "Can't run", Publishing's checks) and the posting windows: the CALENDAR day in the owner's time zone, midnight to midnight, the
 *  same days as sevenDayWindow. Saturday 12:30 am is Saturday; Monday 1 am is Monday; Friday 2:42 am is Friday. */
export const dayOfWeek = (t, zone) => partsIn(t, validZone(zone || browserZone())).wd;
/** R48: Saturday or Sunday (by dayOfWeek). */
export const isWeekendDay = (d) => d === 0 || d === 6;
const sessionDay = (p) => p.wd;   // R48: the calendar day (kept as a name so every older caller reads the same rule)
/* the owner's time zone in words, for anything that names a time ("US Central (Chicago)") */
const zw = (z) => zoneWords({ profile: { timezone: z } });
const inZone = (z) => z ? `, ${zw(z)} time` : ', your time';
/* words that tie a title to a subtopic (RICHARD's guess; only subtopics the owner answered are used) */
const TOPIC_WORDS = {
  physics: ['physic', 'electric', 'static', 'lightning', 'light', 'ice', 'float', 'spoon', 'bent', 'sound', 'voice', 'heat', 'hot', 'magnet', 'gravity', 'radioactiv', 'energy', 'force'],
  biology: ['biolog', 'cat', 'stomach', 'finger', 'skin', 'bee', 'honey', 'germ', 'body', 'brain', 'cell', 'animal', 'plant', 'fish'],
  space: ['space', 'sun', 'moon', 'planet', 'star', 'black hole', 'orbit', 'galax', 'astronaut', 'comet'],
  chemistry: ['chemi', 'atom', 'molecule', 'acid', 'reaction', 'element'],
  history: ['histor', 'ancient', 'war', 'empire', 'king', 'queen']
};
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** RICHARD's guess at a video's topic: the owner's subtopic its title and opening line name most ('' = not sure). */
export function topicOf(v, doc) {
  const subs = (doc.profile?.subtopics || []).map(s => String(s).toLowerCase().trim()).filter(Boolean); if (!subs.length) return '';
  const text = ` ${(v.title + ' ' + hookOf(v)).toLowerCase()} `;
  let best = '', score = 0;
  for (const s of subs) { const k = [s, ...(TOPIC_WORDS[s] || [])].filter(w => new RegExp('\\b' + reEsc(w)).test(text)).length; if (k > score) { best = s; score = k; } }
  return best;
}
/* Each thing RICHARD reads, in words (R45: one place for all of them):
 *   words(k): of several videos that went out ("open with a question", "went out in the evening (5 to 9 pm)");
 *   is(k, past, z): of one video, now or once it went out ("opens with a question"); z names the time zone for a time;
 *   plan(k, z): what an upcoming Short would do ("go out in the evening (5 to 9 pm, US Central (Chicago) time)");
 *   others(k): the uploads an experiment is compared with: the ones WITHOUT the trait;
 *   change(k, z): the one change, said to the owner; what: the thing it changes, for "One change to test: ..."; thing: its name
 *   ("opening line", "length", "posting day"; R46: an experiment's Change line says this, never "channel setup"); time: it names a
 *   time of day or a day, so it carries a time zone; how(k, z): R46, what to do on the chosen upcoming Short to make the change ("Set
 *   its release time on a Saturday or Sunday (US Central (Chicago) time)"), said wherever the change is still to be made. */
const FEATURES = [
  { id: 'hook', name: 'how they open', thing: 'opening line', field: 'hook', what: 'how your next Short opens (its opening line)', key: (r) => r.hook,
    words: (k) => k === 'question' ? 'open with a question' : 'open with a statement',
    is: (k, past) => `${past ? 'opened' : 'opens'} with a ${k === 'question' ? 'question' : 'statement'}`,
    plan: (k) => k === 'question' ? 'open with a question' : 'open with a plain statement',
    others: (k) => k === 'question' ? 'your Shorts that open with a statement' : 'your Shorts that open with a question',
    change: (k) => k === 'question' ? 'Open your next Short with a question' : 'Open your next Short with a plain statement instead of a question',
    how: (k) => k === 'question' ? 'Open it with a question' : 'Open it with a plain statement' },
  { id: 'length', name: 'their length', thing: 'length', field: 'setup', what: 'the length of your next Short', key: (r) => r.band,
    words: (k) => `run ${bandWords(k)}`, is: (k, past) => `${past ? 'ran' : 'runs'} ${bandWords(k)}`, plan: (k) => `run ${bandWords(k)}`,
    others: () => 'your Shorts of other lengths', change: (k) => `Make your next Short ${bandWords(k)} long`, how: (k) => `Make it ${bandWords(k)} long` },
  /* R49: pin: a time of day keeps the time zone RICHARD read it in ("the evening" stays the same hours after he changes his time zone);
   * a day of the week does not: it is ALWAYS the calendar day in his time zone now (dayOfWeek, the brief's one rule) */
  { id: 'hour', name: 'the time they went out', thing: 'posting time', field: 'timing', what: 'the time of day your next Short goes out', time: true, pin: true,
    key: (r, z) => bucketOf(partsIn(r.postedAt, z).hour), words: (k) => bucket(k).words,
    is: (k, past, z) => past ? `went out ${bucket(k).at}${z ? inZone(z) : ''})` : `is set to go out ${bucket(k).at}${inZone(z)})`,
    plan: (k, z) => `go out ${bucket(k).at}${inZone(z)})`, others: () => 'your Shorts that went out at other times of day',
    change: (k, z) => `Post your next Short ${bucket(k).at}${inZone(z)})`, how: (k, z) => `Set its release time ${bucket(k).at}${inZone(z)})` },
  { id: 'weekday', name: 'the day of the week', thing: 'posting day', field: 'timing', what: 'the day your next Short goes out', time: true, pin: false,
    key: (r, z) => isWeekendDay(dayOfWeek(r.postedAt, z)) ? 'weekend' : 'weekday',   // R48: the calendar day, midnight to midnight
    words: (k) => k === 'weekend' ? 'went out at the weekend' : 'went out on a weekday (Monday to Friday)',
    is: (k, past, z) => `${past ? 'went' : 'is set to go'} out ${k === 'weekend' ? 'at the weekend' : 'on a weekday (Monday to Friday)'}${z ? ` (${zw(z)} time)` : ''}`,
    plan: (k, z) => `go out ${k === 'weekend' ? 'at the weekend' : 'on a weekday (Monday to Friday)'} (${z ? `${zw(z)} time` : 'your time'})`,
    others: (k) => k === 'weekend' ? 'your Shorts that went out on weekdays' : 'your Shorts that went out at the weekend',
    change: (k, z) => `Post your next Short ${k === 'weekend' ? 'at the weekend' : 'on a weekday'} (${z ? `${zw(z)} time` : 'your time'})`,
    how: (k, z) => `Set its release time ${k === 'weekend' ? 'on a Saturday or Sunday' : 'on a weekday, Monday to Friday'} (${z ? `${zw(z)} time` : 'your time'})` },
  { id: 'cover', name: 'the cover text', thing: 'cover text', field: 'cover', what: 'the cover text of your next Short', key: (r) => r.cover ? 'with' : 'without',
    words: (k) => k === 'with' ? 'have words on the cover' : 'have no words on the cover',
    is: (k, past) => `${past ? 'had' : 'has'} ${k === 'with' ? 'words' : 'no words'} on the cover`,
    plan: (k) => k === 'with' ? 'have a few words on the cover' : 'have no words on the cover',
    others: (k) => k === 'with' ? 'your Shorts with no words on the cover' : 'your Shorts with words on the cover',
    change: (k) => k === 'with' ? 'Put a few words of cover text on your next Short\'s cover' : 'Try your next Short\'s cover with no words on it',
    how: (k) => k === 'with' ? 'Put a few words on its cover' : 'Leave its cover without words' },
  /* R46: a TikTok post has no title, so the topic is said as a guess from the Short's name in Tubeline and its opening line (topicOf) */
  { id: 'topic', name: 'the topic', thing: 'topic', field: 'setup', what: 'the topic of your next Short', key: (r) => r.topic,
    brief: (k) => `are about ${k}`, briefNote: 'the topics are RICHARD\'s guess from the names and opening lines',
    words: (k) => `are about ${k} (RICHARD's guess from their names and opening lines)`, is: (k, past) => `${past ? 'was' : 'is'} about ${k} (RICHARD's guess from its name and opening line)`,
    plan: (k) => `are about ${k}`, others: () => 'your Shorts on other topics', change: (k) => `Make your next Short about ${k}`, how: () => 'Choose an idea on that topic' }
];
/* one published video, in the words drivers use ("opens with a question", "went out in the evening (5 to 9 pm)") */
const oneWords = (f, k) => f.id === 'hour' || f.id === 'weekday' ? f.words(k) : f.is(k, false);
function driverRows(doc, { platform, age, metric, now, zone = '', band = '', format = '' }) {
  const ea = equalAge(doc, { platform, age, metric, now, band, format }), z = zone ? validZone(zone) : zoneOf(doc);
  const rows = ea.rows.map(r => { const v = videoById(doc, r.videoId); return { ...r, cover: coverTextOf(v), topic: topicOf(v, doc) }; });
  const keyed = rows.map(r => ({ ...r, keys: Object.fromEntries(FEATURES.map(f => [f.id, r.postedAt ? f.key(r, z) : ''])) }));
  return { ea, rows: keyed, ok: keyed.filter(r => r.state === 'ok'), zone: z };
}
/** R47: why average view duration is compared one length at a time (equalAge and RICHARD's readings say it). */
export const DURATION_NOTE = 'a longer Short gets a longer average view duration from its length alone, so compare Shorts of one length, or compare average percentage viewed';
/** The fewest uploads a group needs before RICHARD compares it ("did better", a posting window): drivers and posting windows share
 *  it. R45: 3, the brief's "fewer than 3 comparable videos: Too few to compare" (it was 2, so 2 against 2 got a reading and an
 *  experiment while the same card said there were too few to tell). */
export const MIN_GROUP = 3;
const NOUNS = { youtube: 'YouTube Shorts', tiktok: 'TikTok posts' }, NOUN_ONE = { youtube: 'YouTube Short', tiktok: 'TikTok post' };
/* R46: "1 TikTok post that opens with a question", "3 TikTok posts that open with a question": the count, the noun and the verb agree */
const countThat = (f, k, n, platform) => n === 1 ? `1 ${NOUN_ONE[platform] || 'video'} that ${oneWords(f, k)}` : `${n} ${NOUNS[platform] || 'videos'} that ${f.words(k)}`;
function analyse(doc, f, ok, rows, metric, platform, age) {
  const groups = new Map();
  for (const r of ok) { const k = r.keys[f.id]; if (!k) continue; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const used = [...groups.values()].flat();
  const fmt = (x) => fmtValue(x, metric, platform), ml = lower(metricAbout(platform, metric).label), noun = NOUNS[platform] || 'videos';
  /* R47: a longer Short gets a longer average view duration from its length alone, so length is not read against it */
  if (f.id === 'length' && metric === 'avgViewDurationSec') return { gap: { id: f.id, name: f.name, words: `Not read for average view duration: ${DURATION_NOTE}.`, n: used.length } };
  if (groups.size < 2) {
    const only = groups.size === 1 ? [...groups.keys()][0] : '';
    return { gap: { id: f.id, name: f.name, all: only, words: only ? (used.length === 1 ? `Your only ${NOUN_ONE[platform] || 'video'} with numbers ${oneWords(f, only)}, so there is nothing to compare yet.` : `All ${used.length} of your ${noun} with numbers ${f.words(only)}, so there is nothing to compare yet.`) : `RICHARD cannot tell ${f.name} apart for these videos.`, n: used.length } };
  }
  const stats = [...groups.entries()].map(([k, rs]) => ({ key: k, rows: rs, ...spread(rs.map(r => r.value), 'number') }))
    .sort((a, b) => (b.middle - a.middle) || (b.n - a.n) || (a.key < b.key ? -1 : 1));
  /* ONE rule for "did better" (drivers, posting times and posting days): a group of at least MIN_GROUP against ALL the others
   * together, which must also be at least MIN_GROUP; the best is the one with the highest middle of those. R47: it took two single
   * groups of 3, so evening (7) against morning 2 and midday 2 was "too few" while the same 7 against 5 others was compared. The
   * reading always compares a group with all the others, so that is what the rule counts. */
  const big = stats.filter(g => g.n >= MIN_GROUP && used.length - g.n >= MIN_GROUP);
  if (!big.length) return { gap: { id: f.id, name: f.name, words: `Too few to compare by ${f.name} at ${AGE_WORDS[age] || age}: ${stats.map(g => countThat(f, g.key, g.n, platform)).join(', ')} (n = ${used.length}). It takes at least ${MIN_GROUP} in one group and at least ${MIN_GROUP} others to compare it with.`, n: used.length } };
  const best = big[0], rest = used.filter(r => r.keys[f.id] !== best.key), restSp = spread(rest.map(r => r.value), 'number');
  const lead = restSp.middle > 0 ? best.middle / restSp.middle : Infinity;
  if (!(lead >= 1.1)) return { gap: { id: f.id, name: f.name, words: `No clear difference by ${f.name}: ${noun} that ${f.words(best.key)} have a middle of ${fmt(best.middle)} ${ml} ${atAge(age, metric, platform)} (n = ${best.n}), against ${fmt(restSp.middle)} for the others (n = ${rest.length}).`, n: used.length } };
  const beat = best.rows.filter(r => r.value > restSp.middle).length, n = used.length;
  const level = levelOf(n, best.n, rest.length, lead, beat);
  return { f, best, rest, restSp, lead, beat, n, level, stats };
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** R46: how strong a "did better" is, ONE rule for RICHARD's readings and the posting windows: 'moderate' with at least 10 uploads, 4
 *  in each group, a middle 30% higher and 3 in 4 of the group above the others' middle; else 'weak'. */
export function levelOf(n, groupN, othersN, lead, beat) { return n >= 10 && groupN >= 4 && othersN >= 4 && lead >= 1.3 && beat / groupN >= 0.75 ? 'moderate' : 'weak'; }
/* R46: the strongest other trait a group shares more than the uploads it is compared with ("3 of these 4 went out in the evening (5 to
 * 10 pm) too, against 2 of the 8 others"): the same rule as alternativesFor (at least 2, at least 30 points more common). skip: the
 * feature ids the group is defined by. */
function sharedTrait(group, others, skip = []) {
  let top = null;
  for (const g of FEATURES) {
    if (skip.includes(g.id) || g.id === 'topic') continue;
    for (const gk of new Set([...group, ...others].map(r => r.keys?.[g.id]).filter(Boolean))) {
      const c = group.filter(r => r.keys[g.id] === gk).length, o = others.filter(r => r.keys[g.id] === gk).length, diff = c / group.length - (others.length ? o / others.length : 0);
      if (c >= 2 && diff >= 0.3 && (!top || diff > top.diff)) top = { g, gk, c, o, diff };
    }
  }
  if (!top) return '';
  const who = top.c === group.length ? (top.c === 2 ? 'both of these' : `all ${top.c} of these`) : `${top.c} of these ${group.length}`;
  return `Could also be ${top.g.name}: ${who} ${top.g.words(top.gk)} too, against ${top.o} of the ${plural(others.length, 'other', 'others')}`;
}
/** Under this many comparable uploads, results say "small sample". */
export const SMALL_SAMPLE = 20;
/** The fields a drafted edit can change on a Short that is already out (YouTube Shorts): its opening line cannot change, but its title
 *  or cover text can carry the same idea. Timing, length and topic cannot change once it is out. */
const STAGEABLE = ['hook', 'cover', 'title', 'description'];
/* R45: the other explanations for one reading. Every reading gets at least one. Counts, never percentages ("5 of these 7 ... against 1
 * of the 5 others"); another trait counts when at least 2 of the group have it and it is at least 30 points more common there. The
 * strongest one per trait, at most 3. */
function alternativesFor(doc, f, a, ok, { metric, platform, age, topicGap, band = '' }) {
  const { best, rest, n } = a, fmt = (x) => fmtValue(x, metric, platform), ml = lower(metricAbout(platform, metric).label), alts = [];
  const conf = [];
  for (const g of FEATURES) {
    if (g.id === f.id) continue;
    const vals = [...new Set([...best.rows, ...rest].map(r => r.keys[g.id]).filter(Boolean))];
    const top = vals.map(gk => { const c = best.rows.filter(r => r.keys[g.id] === gk).length, o = rest.filter(r => r.keys[g.id] === gk).length;
      return { g, gk, c, o, diff: c / best.n - (rest.length ? o / rest.length : 0) }; }).filter(x => x.c >= 2 && x.diff >= 0.3).sort((x, y) => y.diff - x.diff)[0];
    if (top) conf.push(top);
  }
  conf.sort((x, y) => (y.diff - x.diff) || (x.g.id < y.g.id ? -1 : 1));
  for (const { g, gk, c, o } of conf.slice(0, 3)) {
    const who = c === best.n ? (c === 2 ? 'both of these' : `all ${c} of these`) : `${c} of these ${best.n}`;
    alts.push(`Could also be ${g.name}: ${who} ${g.words(gk)} too, against ${o} of the ${plural(rest.length, 'other', 'others')}.`);
  }
  /* R47: average view duration grows with a Short's length by itself */
  if (metric === 'avgViewDurationSec' && !band && !conf.some(x => x.g.id === 'length')) alts.push('Could also be their length: a longer Short gets a longer average view duration from its length alone. Average percentage viewed does not have this problem.');
  /* the topic: said once. Only when no topic line was given above and RICHARD could not compare topics here */
  if (f.id !== 'topic' && !conf.some(x => x.g.id === 'topic')) {
    const unknown = [...best.rows, ...rest].filter(r => !r.keys.topic).length;
    if (unknown) alts.push(`Could also be the topic: RICHARD cannot tell the topic of ${unknown} of these ${n} from ${unknown === 1 ? 'its name and opening line' : 'their names and opening lines'}.`);
    else if (topicGap) alts.push(`Could also be the topic: ${topicGap}`);
  }
  /* the channel grows: newer videos may start higher */
  const when = (rs) => median(rs.map(r => Date.parse(r.postedAt)).sort((x, y) => x - y));
  if (when(best.rows) - when(rest) >= 7 * DAY) {
    const all = [...ok].sort((x, y) => Date.parse(x.postedAt) - Date.parse(y.postedAt)), h = Math.floor(all.length / 2);
    const older = spread(all.slice(0, h).map(r => r.value), 'number').middle, newer = spread(all.slice(all.length - h).map(r => r.value), 'number').middle;
    if (newer > older) alts.push(`Could also be the channel growing: these Shorts are newer on average, and your newer half of Shorts has a higher middle (${fmt(newer)}) than the older half (${fmt(older)}).`);
  }
  /* a video that goes against the pattern */
  const top = [...ok].sort((x, y) => y.value - x.value)[0];
  if (top && top.keys[f.id] && top.keys[f.id] !== best.key && top.value > best.high) alts.push(`“${top.title}” goes against this: it ${oneWords(f, top.keys[f.id])} and has the highest ${ml} ${atAge(age, metric, platform)} (${fmt(top.value)}).`);
  if (n < SMALL_SAMPLE || !alts.length) alts.push(`Could also be chance: with ${n} Shorts, one or two unusual ones can move a middle.`);
  return alts;
}
/* R48: the readings at one age, ONE rule for drivers, driverGaps and the posting windows. Each thing RICHARD reads is analysed; a
 * reading whose "did better" group changes with the age (biology at 1 hour and 24 hours, physics at 7 days) is held back as a gap
 * that says so, so RICHARD never suggests one thing at one age and the opposite at another.
 * R49: whether a thing changes with the age is decided ONCE for the Shorts compared (ageFlips), from every number that exists at more
 * than one age, never number by number: the views reading of the topic flipped (so "no suggestion"), while engaged views, which
 * YouTube gives only at 7 days, had no other age to flip against and suggested physics for the same Shorts at the same age. Now a
 * thing that flips under any number is held back under every number, with the words that say which number it flipped in. */
function readAll(doc, { platform, age, metric, now, zone = '', band = '', format = '' }) {
  const dr = driverRows(doc, { platform, age, metric, now, zone, band, format });
  const results = FEATURES.map(f => ({ f, a: analyse(doc, f, dr.ok, dr.rows, metric, platform, age) }));
  /* L3 (Wave 6): a thing that flips with the age is held back with ONE reason under every number, whether or not the number picked
   * would have read it on its own ("No clear difference" under likes, the flip under views, at the same platform and age). The flip
   * is looked for in one fixed order (views first, never the number picked), and its words name the number it flips in, so picking
   * views, likes, engaged views and so on shows the same sentence. */
  const flips = ageFlips(doc, { platform, now, zone, band, format });
  results.forEach(x => { const fl = flips.get(x.f.id); if (fl) x.a = { gap: { ...fl, n: x.a.gap ? x.a.gap.n : x.a.n } }; });
  return { ...dr, results };
}
/** R49: the things RICHARD reads whose "did better" group changes with the age, for one platform and one set of Shorts (band,
 *  format): Map(feature id -> {id, name, flip: true, metric, ages, words}). ONE answer for every number and every age:
 *  readAll holds such a thing back under all of them. The numbers checked are the ones that exist at more than one age (views, likes
 *  and comments; on TikTok shares too), the number being read first, then views. Pure. */
export function ageFlips(doc, { platform = 'youtube', now = Date.now(), zone = '', band = '', format = '', first = 'views' } = {}) {
  const multi = Object.values(metricInfo[platform === 'tiktok' ? 'tiktok' : 'youtube']).filter(m => m.available && (m.ages || []).filter(g => COMPARE_AGES.includes(g)).length > 1).map(m => m.key);
  const order = [...new Set([first, 'views', ...multi])].filter(k => multi.includes(k)), out = new Map();
  for (const metric of order) {
    if (out.size === FEATURES.length) break;
    const at = COMPARE_AGES.filter(g => (metricAbout(platform, metric).ages || []).includes(g)).map(g => { const o = driverRows(doc, { platform, age: g, metric, now, zone, band, format });
      return { age: g, res: FEATURES.map(f => analyse(doc, f, o.ok, o.rows, metric, platform, g)) }; });
    FEATURES.forEach((f, i) => {
      if (out.has(f.id)) return;
      const says = at.map(o => ({ age: o.age, key: o.res[i].gap ? '' : o.res[i].best.key })).filter(s => s.key);
      if (new Set(says.map(s => s.key)).size > 1) out.set(f.id, flipGap(f, says, { platform, metric }));
    });
  }
  return out;
}
/* R48: the words for a reading that changes with the age. R52: "No reading by the topic, under any number. In views, which ones
 * did better changes with the age: at 1 hour and at 24 hours, your YouTube Shorts that are about biology did better; at 7
 * days (168 hours), the ones that are about physics did. ..."
 * R49: it names the number that flips. L3 (Wave 6): one sentence for every number (otherWords is gone). */
function flipGap(f, says, { platform, metric, n = 0 }) {
  const groups = []; for (const g of COMPARE_AGES) { const s = says.find(x => x.age === g); if (!s) continue; const last = groups[groups.length - 1];
    if (last && last.key === s.key) last.ages.push(g); else groups.push({ key: s.key, ages: [g] }); }
  const w = (k) => (f.brief || f.words)(k), noun = NOUNS[platform] || 'videos';
  const ml =lower(metricAbout(platform, metric).label), note = f.briefNote ? ` (${f.briefNote})` : '';
  const parts = groups.map((g, i) => { const a = andList(g.ages.map(x => atAge(x, metric, platform)));
    return i ? `${a}, the ones that ${w(g.key)} did` : `${a}, your ${noun} that ${w(g.key)} did better`; });
  /* L3 (Wave 6): ONE sentence for every number picked, so the reason never changes with the number. R52: it says first that it holds
   * for every number, then names the number it flipped in, so under views a flip in comments reads as the rule it is ("In comments,
   * ...: a reading that flips in one number is not trusted in the others"), not as a comments reading mixed into a views comparison */
  return { id: f.id, name: f.name, flip: true, n, ages: says, metric,
    words: `No reading by ${f.name}, under any number. In ${ml}, which ones did better changes with the age: ${parts.join('; ')}. A reading that flips like this in one number is not trusted in the others, so RICHARD makes no suggestion from it${note}.` };
}
/** RICHARD's plausible drivers for the comparison (or for one video), strongest lead first. Deterministic rules over the numbers;
 *  every driver is an estimate: {id, feature, group, words, strength, strengthWords ("weak: 12 videos"), n, best, others,
 *  supports: [{videoId, platform, metric, age, value, side}], alternatives: [words] (never empty), change: {field, what, from, to,
 *  plan, words}, stage: {ok, why} (one Short only: whether a drafted edit of its title or cover would test this), metric, age,
 *  platform, band, format, zone, estimate: true, label, forVideo}. band and format narrow the uploads compared (the comparison's own
 *  choices); the experiment's baseline is then the same narrowed uploads. */
export function drivers(doc, { videoId = '', platform = 'youtube', age = '24h', metric = 'views', band = '', format = '', now = Date.now() } = {}) {
  const { rows, ok, zone, results } = readAll(doc, { platform, age, metric, now, band, format });
  const tg = results.find(x => x.f.id === 'topic').a.gap, topicGap = tg ? (tg.all ? `all of them ${FEAT('topic').words(tg.all)}, so it cannot be told apart from the rest.` : tg.flip ? 'which topic did better changes with the age, so RICHARD cannot tell.' : 'RICHARD could not compare topics for these Shorts.') : '';
  const me = videoId ? rows.find(r => r.videoId === videoId) : null, meV = me ? videoById(doc, me.videoId) : null;
  const ml = lower(metricAbout(platform, metric).label), fmt = (x) => fmtValue(x, metric, platform), label = estimateLabel(doc);
  const narrowed = [band ? bandWords(band) : '', kindParam(format) ? `${lower(kindWords(kindParam(format)))} only` : ''].filter(Boolean).join(', ');
  const out = [];
  for (const { f, a } of results) {
    if (a.gap) continue;
    const { best, rest, restSp, n, level, beat } = a, z = f.time ? zone : '';
    const mine = me?.keys?.[f.id] || '';
    const others = `${f.others(best.key)}${narrowed ? ` (${narrowed})` : ''}`;
    /* R51: the "then compare ..." half is NOT the reading's others any more (835, n = 6, while Create experiment showed and stored 905,
     * n = 4, 30 to 60 s only): compareWords, below, reads it from driverBaseline, the very baseline that dialog shows and stores */
    const act = f.change(best.key, z);
    /* Stage a metadata edit: only on a Short out on YouTube Shorts, for a trait its title or cover can carry, and only when it does not
     * already have the trait (the top Short that already opens with a question has nothing to change) */
    const stage = !me ? { ok: false, why: '' } : !outOn(doc, meV, 'youtube', now) ? { ok: false, why: 'It is not out on YouTube Shorts, so there is nothing there to change.' }
      : !STAGEABLE.includes(f.field) ? { ok: false, why: `A Short that is out keeps its ${f.thing}, so this reading is tested on your next Short.` }
      : !mine ? { ok: false, why: `RICHARD cannot tell ${f.name} for this Short.` }
      : mine === best.key ? { ok: false, why: `This Short already ${oneWords(f, mine)}, so there is nothing to change on it.` } : { ok: true, why: '' };
    const base = `${f.id}:${best.key}:${platform}:${age}:${metric}`, id = z && `${base}:${z}`.length <= 60 ? `${base}:${z}` : base;
    out.push({
      id, feature: f.id, group: best.key, videoId: me?.videoId || '',
      words: `Your Shorts that ${f.words(best.key)} did better: middle ${fmt(best.middle)} ${ml} ${atAge(age, metric, platform)} (n = ${best.n}), against ${fmt(restSp.middle)} for the others (n = ${rest.length}).`,
      strength: level, strengthWords: `${level}: ${n} videos (${best.n} in this group, ${beat} of them above the others' middle)`, n,
      best: { key: best.key, words: f.words(best.key), n: best.n, middle: best.middle, low: best.low, high: best.high },
      others: { n: rest.length, middle: restSp.middle, low: restSp.low, high: restSp.high, words: others },
      supports: [...best.rows.map(r => ({ videoId: r.videoId, platform, metric, age, value: r.value, side: 'best' })), ...rest.map(r => ({ videoId: r.videoId, platform, metric, age, value: r.value, side: 'others' }))],
      alternatives: alternativesFor(doc, f, a, ok, { metric, platform, age, topicGap, band }),
      change: { field: f.field, thing: f.thing, what: f.what, from: '', to: f.words(best.key), plan: f.plan(best.key, z), act, words: '' },   // from: the chosen Short's real state, set when the experiment is made; words: compareWords, after mergeSame
      stage,
      forVideo: me ? (!mine ? `RICHARD cannot tell ${f.name} for this video.` : mine === best.key ? `This video ${oneWords(f, mine)}, like the ones that did better.` : `This video ${oneWords(f, mine)}; the ones that ${f.words(best.key)} did better.`) + (me.state === 'ok' ? '' : ` Its own number: ${inSentence(me.why)}.`) : '',
      metric, age, platform, band, format, zone: z, estimate: true, label, lead: Math.round(a.lead * 100) / 100
    });
  }
  /* moderate before weak, then the bigger lead */
  out.sort((x, y) => ((y.strength === 'moderate') - (x.strength === 'moderate')) || (y.lead - x.lead) || (x.id < y.id ? -1 : 1));
  const kept = mergeSame(out);
  for (const d of kept) d.change.words = compareWords(doc, d, { videoId: null, now });
  return kept;
}
/* R48: two readings over EXACTLY the same Shorts (the same group that did better and the same others: at 7 days the 5 evening Shorts
 * are the 5 weekend ones) are one reading, not two: the stronger one stays and says plainly that it is the same Shorts, so RICHARD
 * cannot tell the two apart; the other is not listed again (same: [{feature, group, words}]). */
function mergeSame(list) {
  const sig = (d) => ['best', 'others'].map(s => d.supports.filter(x => x.side === s).map(x => x.videoId).sort().join(',')).join('|'), kept = [];
  for (const d of list) {
    const k = kept.find(x => sig(x) === sig(d));
    if (!k) { kept.push({ ...d, same: [] }); continue; }
    const f = FEAT(d.feature), g = FEAT(k.feature), n = d.best.n;
    k.same.push({ feature: d.feature, group: d.group, words: d.best.words });
    /* the heading every screen builds from best.words ("Your Shorts that ... did better") names both, as one group */
    k.best = { ...k.best, words: f.time && g.time ? `${g.words(k.group)} and ${f.words(d.group).replace(/^went out /, '')} (the same ${n} Shorts)` : `${g.words(k.group)} (the same ${n} Shorts that ${f.words(d.group)})` };
    k.words += ` These are exactly the same ${n} Shorts that ${f.words(d.group)}, against the same ${k.others.n} others, so RICHARD cannot tell ${g.name} apart from ${f.name}: this is one reading, not two.`;
    k.alternatives = [`Could also be ${f.name}: these ${n} Shorts are the ones that ${f.words(d.group)}, so the numbers cannot tell the two apart.`, ...k.alternatives.filter(x => !x.startsWith(`Could also be ${f.name}:`))];
  }
  return kept;
}
/** What RICHARD could not read as a driver, and why (all the same, too few to compare, no clear difference, R48: changes with the
 *  age): [{id, name, words, n}]. */
export function driverGaps(doc, { platform = 'youtube', age = '24h', metric = 'views', band = '', format = '', now = Date.now() } = {}) {
  return readAll(doc, { platform, age, metric, now, band, format }).results.map(x => x.a.gap).filter(Boolean);
}
/* ---------- what a Short really is now, for the thing an experiment changes (ONE answer: the dialog, the store call, the card,
 * Studio and the result all read it) ---------- */
const FEAT = (id) => FEATURES.find(f => f.id === id) || null;
/** The trait a driver or an experiment tests: {feature, key, f, zone} from its driver id ("hook:question:youtube:24h:views", or for a
 *  time "hour:evening:youtube:24h:views:America/Chicago"), or null (an experiment saved without one). R45: zone is the time zone the
 *  owner had when RICHARD read it, so "the evening" keeps meaning the same hours after he changes his time zone ('' = not recorded:
 *  his time zone now). R49: only for a time of day (pin); a day of the week is always his calendar day now (zone ''), and madeIn is
 *  the zone it was read in. */
export function xpTrait(x) {
  const id = String(x?.createdFrom?.driverId || (x?.feature && x?.group ? `${x.feature}:${x.group}` : '') || ''), [feature, key, , , , ...zp] = id.split(':'), f = FEAT(feature);
  const at = f?.time ? (x?.zone || zp.join(':') || '') : '', madeIn = at && validZone(at) === at ? at : '';
  /* R49: only a time of day is pinned to the zone it was read in; a day of the week is the calendar day in his time zone NOW (zone ''
   * = zoneOf(doc) everywhere), so Publishing never judges a London release by Chicago days. madeIn: the zone it was read in (for the
   * note that says his days now follow his new time zone) */
  return f && key ? { feature, key, f, zone: f.pin ? madeIn : '', madeIn } : null;
}
/** When a Short is set to go out on a platform (a scheduled upload, else its planned time on YouTube), or null. */
function setFor(doc, v, platform) {
  const j = (doc.publishJobs || []).filter(x => x.videoId === v.id && (x.platform || 'youtube') === platform && x.status === 'scheduled' && x.publishAt).map(x => x.publishAt).sort()[0];
  return j || (platform === 'youtube' && v.stage === 'scheduled' ? v.scheduledFor || null : null);
}
/** Whether a Short's words and file are fixed on a platform: out, uploaded, scheduled, or on its way there (publish-demo.js
 *  platformRecord, the one judge of what is out). A change made in Studio would not reach it. */
export function fixedOn(doc, v, platform, now = Date.now()) {
  if (!v) return false;
  return !!outOn(doc, v, platform, now) || uploadedOn(doc, v, platform) || platformRecord(doc, v.id).entries.some(e => e.platform === platform && e.going);
}
/** R46: when a Short goes out on a platform, for the posting time and day (ONE answer for traitNow, the experiment cards and
 *  Publishing's notes): {at (when it went or is set to go out, or null), fixed (its time can no longer change: it is out, or on its
 *  way to go public at once), how: 'out' | 'going' | 'scheduled' | 'private' | ''}. A YouTube upload that is Private with no
 *  release time is NOT fixed: its release time can still be set (in YouTube Studio), so a posting-time change can still be made. */
export function releaseOf(doc, v, platform = 'youtube', now = Date.now()) {
  if (!v) return { at: null, fixed: false, how: '' };
  const o = outOn(doc, v, platform, now); if (o) return { at: o.at, fixed: true, how: 'out' };
  const es = platformRecord(doc, v.id).entries.filter(e => e.platform === platform);
  if (es.some(e => e.going && e.job?.action === 'publish')) return { at: null, fixed: true, how: 'going' };
  const going = es.find(e => e.going && e.job?.action === 'schedule' && e.job?.publishAt), sched = setFor(doc, v, platform) || going?.job?.publishAt || null;
  if (sched) return { at: sched, fixed: false, how: 'scheduled' };
  if (es.some(e => (e.onPlatform || e.going) && (e.job?.status === 'private_done' || e.job?.action === 'upload_private'))) return { at: null, fixed: false, how: 'private' };
  return { at: null, fixed: false, how: '' };
}
/** R47: the idea a Short was made from: its own, else (a practice copy of the example project, which has the same example scripts) the
 *  idea of the Short it copies. So the Moon draft and its practice copies open with the same line, and an experiment that would change
 *  nothing is refused on both. */
export function ideaOf(doc, v) {
  const find = (id) => id ? (doc?.ideas || []).find(i => i.id && i.id === id) || null : null;
  if (!v) return null;
  const own = find(v.ideaId); if (own) return own;
  const src = v.copyOf ? (doc?.videos || []).find(x => x.id === v.copyOf) : null;
  return src && src.id !== v.id ? find(src.ideaId) : null;
}
/** What a Short is NOW for one thing RICHARD reads (hook, length, hour, weekday, cover, topic): {feature, key ('' = not known yet),
 *  known, words ("opens with a question" | why it is not known), out (it went out there), fixed (fixedOn; for a time, releaseOf),
 *  at (when it went or goes out), release (releaseOf how), planned (R46: the key is only its target length, from his answer: no take
 *  runs yet)}. From its approved take, else its takes when they all agree, else the demo record, else (length) the target; never
 *  guessed. Pure. */
export function traitNow(doc, v, feature, { platform = 'youtube', now = Date.now(), zone = '' } = {}) {
  const f = FEAT(feature), base = { feature, key: '', known: false, words: '', out: false, fixed: false, at: null, release: '', planned: false };
  if (!v || !f) return { ...base, words: v ? 'RICHARD does not read this' : 'no Short chosen' };
  const o = outOn(doc, v, platform, now), rel = releaseOf(doc, v, platform, now), z = zone ? validZone(zone) : zoneOf(doc);
  const fixed = f.time ? rel.fixed : fixedOn(doc, v, platform, now), at = o?.at || rel.at;
  let planned = false, plannedWords = '';
  const takes = v.variants || [], ap = takeOf(v);
  const fromTakes = (kindOf, none) => {
    if (ap || !takes.length) return { k: kindOf(null), why: none };
    const ks = [...new Set(takes.map(t => kindOf(t)))];
    return ks.length === 1 ? { k: ks[0], why: none } : { k: '', why: 'its takes differ, and none is approved yet' };
  };
  let k = '', why = '';
  /* R45: a draft with no takes yet opens with its idea's hook (the Moon example's is a question), so that is what it is now */
  const ideaHook = String(ideaOf(doc, v)?.hook || '').trim();
  if (feature === 'hook') ({ k, why } = fromTakes(t => t ? takeKey(t, 'hook') : (hookKind(v) || (!o && v.stage !== 'published' ? lineKind(ideaHook) : '')), 'it has no opening line yet'));
  else if (feature === 'cover') ({ k, why } = fromTakes(t => t ? takeKey(t, 'cover') : (coverTextOf(v) ? 'with' : (takes.length || v.coverText != null && v.stage === 'published' ? 'without' : '')), 'it has no cover yet'));
  else if (feature === 'length') {
    if (ap || o || v.stage === 'published') k = bandOf(lengthOf(v));
    else if (takes.length) ({ k, why } = fromTakes(t => t ? takeKey(t, 'length') : '', ''));
    else {
      /* R46: no takes yet: it will be made at his answer to "how long" (shell.js videoTarget), so a 45-second answer already runs 30 to
       * 60 seconds. That is its plan, not a run time: planned, never credited as "made" */
      const L = lengthWords(doc, v);
      if (L.from === 'target' && L.sec) { k = bandOf(L.sec); planned = true; plannedWords = ` (its target length: ${L.sec} s, from your answer to how long your videos run; no takes yet)`; }
      else why = 'its length is set when its takes are made';
    }
  }
  else if (feature === 'hour' || feature === 'weekday') { if (at) k = f.key({ postedAt: at }, z); else why = rel.how === 'private' ? `it is uploaded privately on ${PLATFORM_NAMES[platform] || platform}, with no release time yet` : rel.how === 'going' ? `it is on its way to ${PLATFORM_NAMES[platform] || platform} now` : `no time to go out on ${PLATFORM_NAMES[platform] || platform} is set yet`; }
  else if (feature === 'topic') { k = topicOf(v, doc); if (!k) why = 'RICHARD cannot tell its topic from its name and opening line'; }
  if (feature === 'cover' && !k && !why) why = 'it has no cover yet';
  const line = feature === 'hook' && k && !takes.length && !hookOf(v) && ideaHook ? ` (its idea's opening line: “${ideaHook}”)` : '';
  return { feature, key: k || '', known: !!k, words: k ? f.is(k, !!o, f.time ? z : '') + line + plannedWords : why, out: !!o, fixed, at: at || null, release: f.time ? rel.how : '', planned };
}
/** R49: what one take is for a thing RICHARD reads that lives in a take (the opening line, the cover text, the length), '' otherwise:
 *  ONE rule for traitNow (a Short's takes), shell.js draftTarget (which take a change drafted on Live goes to) and hadBefore (whether
 *  a take already had it before an experiment). Pure. */
export function takeKey(t, feature) {
  if (!t) return '';
  if (feature === 'hook') return lineKind(t.scenes?.[0]?.text);
  if (feature === 'cover') return String(t.thumbnail?.text || '').trim() ? 'with' : 'without';
  if (feature === 'length') return bandOf(takeLen(t));
  return '';
}
/* the same reading of a take as it was recorded in an experiment's atStart (contracts.js) */
const startKey = (s, feature) => !s ? '' : feature === 'hook' ? lineKind(s.hook) : feature === 'cover' ? (String(s.cover || '').trim() ? 'with' : 'without') : feature === 'length' ? (s.sec ? bandOf(s.sec) : '') : '';
/** R49: the take of an experiment's Short that carries its change: it has the trait now and did not when the experiment was given
 *  the Short (x.atStart), or it is new since. ONE answer for madeOf ("Take B carries the change: approve take B"), and for shell.js
 *  draftTarget (Live's "Draft it in Studio" and Studio's box name it as the take the words go to). null when none, or nothing was
 *  recorded. Pure. */
/** R51: why a take is the carrier, in facts only. Tubeline records when a take changed, not why, so it never says a change was made
 *  "for this experiment": the owner may have changed it for any reason (Live, shell.js draftTarget and Studio all use these words). */
export const CARRIER_WHY = 'it did not when this experiment was given this Short';
export function carrierOf(x, v, tr = xpTrait(x)) {
  if (!x?.atStart || !v || !tr || !['hook', 'cover'].includes(tr.feature)) return null;
  return (v.variants || []).find(k => takeKey(k, tr.feature) === tr.key && startKey((x.atStart.takes || []).find(y => y.variantId === k.id), tr.feature) !== tr.key) || null;
}
/** R49: whether the take(s) a Short is read from now (its approved take, else all its takes) already had an experiment's trait when
 *  the experiment was given that Short (x.atStart, recorded by the store), so the Short carries no change: {takes, words ("take A,
 *  the approved take, already opened with a question (“What if the Moon disappeared tonight?”) before this experiment was given
 *  “Moon”")} or null (it did not, a take is new since, or nothing was recorded). ONE answer for madeOf (the card's What changed, the
 *  status), experimentResult (never a result for it), Studio, Publishing and Overview, which all read experimentView. Pure. */
export function hadBefore(doc, x, v, tr = xpTrait(x)) {
  if (!x?.atStart || !v || !tr || !['hook', 'cover', 'length'].includes(tr.feature)) return null;
  const ap = takeOf(v), read = ap ? [ap] : (v.variants || []); if (!read.length) return null;
  const was = (t) => startKey((x.atStart.takes || []).find(y => y.variantId === t.id), tr.feature);
  if (!read.every(t => was(t) === tr.key && takeKey(t, tr.feature) === tr.key)) return null;
  const past = tr.f.is(tr.key, true), T = `“${outTitle(v)}”`;
  const line = tr.feature === 'hook' && read.length === 1 ? ` (“${String(read[0].scenes?.[0]?.text || '').trim()}”)` : '';
  const who = ap ? `take ${ap.label}, the approved take,` : read.length === 1 ? `take ${read[0].label}, its only take,` : `all ${read.length} of its takes`;
  return { takes: read.map(t => t.id), words: `${who} already ${past}${line} before this experiment was given ${T}` };
}
/** R46: what to do on the chosen Short to make an experiment's change, and where: "Set its release time on a Saturday or Sunday (US
 *  Central (Chicago) time) in YouTube Studio to make the change." ONE answer for the experiment cards (madeOf) and Publishing's note
 *  before sending (sendNotes). '' when there is nothing to say (no Short, topic, or out already). */
export function howToMake(doc, x, v, { platform = 'youtube', now = Date.now() } = {}) {
  const tr = xpTrait(x); if (!tr || !v || !tr.f.how || tr.feature === 'topic') return '';
  const t = traitNow(doc, v, tr.feature, { platform, now, zone: tr.zone }); if (t.out || t.fixed) return '';
  /* R49: a take already changed for it (carrierOf) only needs approving */
  const car = !takeOf(v) ? carrierOf(x, v, tr) : null;
  if (car) return `Take ${car.label} ${tr.f.is(tr.key, false)} now (${CARRIER_WHY}): approve take ${car.label} to make the change.`;
  const how = tr.f.how(tr.key, tr.f.time ? (tr.zone || zoneOf(doc)) : '');
  const where = tr.f.time ? (t.release === 'private' || t.release === 'scheduled' ? ' in YouTube Studio' : ' when you send it on Publishing (choose Schedule)')
    : (v.variants || []).length ? inTake(v, tr, x) : ' when its takes are made in Studio';
  return `${how}${where} to make the change.`;
}
/* R49: which take a change made in Studio goes to (shell.js draftTarget, the take Live's dialog and Studio's box name) */
function inTake(v, tr, x) {
  if (!['hook', 'cover'].includes(tr.feature)) return ' in Studio (a new version of its take)';
  const D = draftTarget(v, tr.feature === 'cover' ? 'cover' : 'hook', tr, carrierOf(x, v, tr));
  return D.take && !D.has && D.why !== 'carries' ? ` in Studio (a new version of take ${D.take.label}${D.why === 'lacks' ? `, the first take that does not ${tr.f.words(tr.key)} yet` : D.why === 'approved' ? ', the approved take' : ''})` : ' in Studio (a new version of its take)';
}
/** Whether a Short can carry an experiment's change on its platform, decided BEFORE the experiment is made: {ok, why (when not),
 *  words (what it is now), now (traitNow)}. Refused: it does not go to that platform; it is out, uploaded, scheduled or on its way
 *  there (the change cannot reach it); it already has the trait (nothing would change); a topic (that is a new idea, not a change). */
export function experimentFit(doc, trait, v, { platform = 'youtube', now = Date.now(), except = '' } = {}) {
  const P = PLATFORM_NAMES[platform] || platform;
  if (!v) return { ok: true, why: '', words: 'Your next Short: make the change when you make it.', now: null };
  const T = `“${outTitle(v)}”`, t = trait ? traitNow(doc, v, trait.feature, { platform, now, zone: trait.zone }) : null, thing = trait?.f?.thing || 'words';
  if (!(v.platforms?.length ? v.platforms : ['youtube']).includes(platform)) return { ok: false, why: `${T} is not going to ${P}.`, now: t };
  if (t?.out || (!t && outOn(doc, v, platform, now))) return { ok: false, why: `${T} is already out on ${P}, so its ${thing} cannot change now.`, now: t };
  if (t?.fixed || (!t && fixedOn(doc, v, platform, now))) return { ok: false, why: t?.release === 'going' ? `${T} is on its way to ${P} to go public now, so its ${thing} cannot change.` : `${T} is already uploaded or scheduled on ${P}, so its ${thing} cannot change now.`, now: t };
  if (!trait) return { ok: true, why: '', words: '', now: null };
  if (trait.feature === 'topic') return { ok: false, why: `A Short's topic comes from its idea, so this is tested on a new Short, not on ${T}.`, now: t };
  if (t.known && t.key === trait.key) return { ok: false, why: trait.f.time ? `${T} ${t.words} already, so it would not test a change.` : `${T} already ${t.words}, so it would not test a change.`, now: t };
  /* R49: one change per Short: a Short that already carries another experiment still going is refused (its one upload's numbers would
   * be credited to both changes) */
  const busy = experimentsOnShort(doc, v.id, { except, now });
  if (busy.length) return { ok: false, why: `${T} already carries an experiment that is still going: ${busy.map(o => `“${ideaWords(o.hypothesis)}”`).join('; ')}. One Short tests one change, so its numbers can tell which change did it: choose another Short, or drop that experiment first.`, now: t, busy: busy.map(o => o.id) };
  const how = howToMake(doc, { createdFrom: { driverId: `${trait.feature}:${trait.key}` }, zone: trait.zone }, v, { platform, now });
  return { ok: true, why: '', words: `${t.known ? `${T} ${t.words} now; the experiment changes that.` : `${T}: ${t.words}.`}${how ? ` ${how}` : ''}`, now: t };
}
/** L8 (Wave 6): the Change row of "Create this experiment?" and "Choose its Short", for the Short chosen in it: that Short's state now
 *  (traitNow, the same answer Choose its Short records as "from") and the change: "The opening line of “Moon”: now it opens with a
 *  statement (take A, the approved take). Change to: open with a question." With no Short chosen ("My next Short"): the general
 *  words ("The opening line of your next Short: you make the change when you make it. Change to: open with a question."), never a
 *  number (L1: the dialog's only numbers are its Baseline row). general: other words to use instead. Pure. */
export function changeRowWords(doc, trait, v, { platform = 'youtube', now = Date.now(), general = '' } = {}) {
  if (!trait) return general;
  const z = trait.f.time ? (trait.zone || zoneOf(doc)) : '', to = trait.f.plan(trait.key, z), Thing = `The ${trait.f.thing}`;
  if (!v) return general || `${Thing} of your next Short: you make the change when you make it. Change to: ${to}.`;
  const t = traitNow(doc, v, trait.feature, { platform, now, zone: trait.zone });
  const ts = v.variants || [], ap = takeOf(v), inTakes = ['hook', 'cover', 'length'].includes(trait.feature) && ts.length;
  const which = !inTakes || !t.known ? '' : ap ? ` (take ${ap.label}, the approved take)` : ts.length === 1 ? ` (take ${ts[0].label}, its only take)` : ` (all ${ts.length} of its takes)`;
  const nowW = t.known ? `now it ${t.words}${which}` : `not known yet (${t.words})`;
  return `${Thing} of “${outTitle(v)}”: ${nowW}. Change to: ${to}.`;
}
/** R49: the other experiments still going on one Short (any platform: its opening line, cover and length go out on both), never done,
 *  dropped or "Can't run": ONE answer for experimentFit (one change per Short), experimentView's clashWords and Publishing's notes
 *  (sendNotes). except: an experiment id left out (its own). Pure. */
export function experimentsOnShort(doc, videoId, { except = '', now = Date.now() } = {}) {
  if (!videoId) return [];
  return (doc?.experiments || []).filter(o => o.videoId === videoId && o.id !== except && !['done', 'dropped'].includes(o.status)).filter(o => {
    const p = PLATFORMS.includes(o.platform) ? o.platform : 'youtube', v = videoById(doc, o.videoId);
    return madeOf(doc, o, v, p, now).state !== 'cannot' && experimentResult(doc, { ...o, platform: p }, { now, platform: p }).status !== 'cannot';
  });
}
/** R52: an experiment's idea, ONE sentence for every experiment made from a reading (experimentFromDriver: the dialog's "Idea to test"
 *  and the stored hypothesis) and for the demo's sample experiment (demoExperimentRule), so the same change never reads as two tests:
 *  "Shorts that open with a question may get more views at 24 hours". What it is compared with is the Baseline row's job (baselineLine),
 *  never repeated here (the reading's others and the stored baseline can differ in length, which read as two tests). Pure. */
export function ideaSentence(plan, { platform = 'youtube', metric = 'views', age = '24h' } = {}) {
  return `Shorts that ${String(plan || '').trim()} may get more ${lower(metricAbout(platform, metric).label)} ${atAge(age, metric, platform)}`;
}
/** R52: the idea an experiment tests, as ideaSentence says it: from its trait (xpTrait) when it was made from a reading, else its own
 *  saved words (ideaWords). Pure. */
export function ideaOfExperiment(x) {
  const tr = xpTrait(x), p = PLATFORMS.includes(x?.platform) ? x.platform : 'youtube';
  return tr ? ideaSentence(tr.f.plan(tr.key, tr.zone), { platform: p, metric: x.metric || 'views', age: x.age || '24h' }) : ideaWords(x?.hypothesis);
}
const ideaKey = (x) => { const tr = xpTrait(x); return tr ? [tr.feature, tr.key, PLATFORMS.includes(x.platform) ? x.platform : 'youtube', x.metric || 'views', x.age || '24h'].join(':') : ''; };
/** R52: the other experiments that test the same change, on the same platform, measured by the same number at the same age as x (an
 *  experiment, or a reading about to become one): newest first, dropped ones left out (they never ran). The demo's finished one and a
 *  new one made from the same reading are the same test run twice, each against the Shorts that were out when it was set up, so
 *  their baselines can differ; every screen that shows both says so from this. Pure. */
export function sameIdeaAs(doc, x, { except = '' } = {}) {
  const k = ideaKey(x); if (!k) return [];
  return (doc?.experiments || []).filter(o => o.id !== except && o.id !== x.id && o.status !== 'dropped' && ideaKey(o) === k).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
}
/** R52: those experiments in words, for the Create experiment dialog ("Tested before") and each card ("Same idea"), each in its own
 *  status sentence (experimentView statusWords, the words Live, Overview and the activity list use): "Another experiment tests the
 *  same change: Done: “Moon” did better than all 4 Shorts it was compared with at 24 hours (n = 4; small sample). Each is compared
 *  with the Shorts that were out when it was set up, so their baselines can differ." '' when there is none. Pure. */
export function sameIdeaWords(doc, x, { except = '', now = Date.now() } = {}) {
  const l = sameIdeaAs(doc, x, { except }); if (!l.length) return '';
  const said = l.map(o => { const w = experimentView(doc, o, { now }).statusWords; return /[.!?]$/.test(w) ? w : `${w}.`; });
  return `${l.length === 1 ? 'Another experiment tests the same change' : `${l.length} other experiments test the same change`}: ${said.join(' ')} Each is compared with the Shorts that were out when it was set up, so their baselines can differ.`;
}
/** The experiment a driver proposes, ready for store.ACTIONS.createExperiment when the owner presses the button (nothing is saved
 *  here). change.from is the chosen Short's real state now ('' when there is none or it is not known), never another Short's.
 *  R45: the baseline is the uploads the reading compared against (the others: the ones WITHOUT the trait, in the same narrowed
 *  comparison), never all of them: the evening idea's baseline used to include the evening uploads themselves. The idea is said as
 *  an idea ("may get more"), and a time names the time zone it was read in. */
export function experimentFromDriver(doc, d, { videoId = null, now = Date.now() } = {}) {
  /* R49: baselineFor, the one baseline rule (this, Try it on the next Short and Choose its Short): the reading's others, of the same
   * length as the Short it runs on when there are enough of them. R51: through driverBaseline, which the reading's own "then compare"
   * (compareWords) reads too */
  const v = videoId ? videoById(doc, videoId) : null, tr = xpTrait(d), t = v && tr ? traitNow(doc, v, tr.feature, { platform: d.platform, now, zone: tr.zone }) : null;
  const baseline = driverBaseline(doc, d, { videoId: v?.id || null, now });
  const plan = d.change.plan || d.change.to;
  return { hypothesis: ideaSentence(plan, { platform: d.platform, metric: d.metric, age: d.age }), change: { field: EXPERIMENT_FIELDS.includes(d.change.field) ? d.change.field : 'setup', from: t?.known ? t.words : '', to: plan },
    metric: d.metric, age: d.age, videoId, platform: d.platform, createdFrom: { videoId: d.videoId || '', driverId: d.id },
    baseline: storedBaseline(baseline),
    /* R48: the same words the saved experiment's Baseline line will show (baselineWho), never "similar". L1 (Wave 6): word for word
     * the card's Baseline row (baselineLine, the one function both call), from the very object the card will store */
    baselineWords: baselineLine(doc, { baseline: storedBaseline(baseline), platform: d.platform, metric: d.metric, age: d.age, trait: tr, forVideoId: v?.id || null, now }) };
}
/** R51: the baseline an experiment made from reading d would store, for the Short videoId (null = "your next Short", the Create
 *  experiment dialog's first choice): baselineFor with the reading's trait, platform, age, number and narrowing. ONE answer for
 *  experimentFromDriver (the dialog's Baseline row, the stored baseline, the card) and compareWords (the reading's own "then compare").
 *  Pure. */
export function driverBaseline(doc, d, { videoId = null, now = Date.now() } = {}) {
  return storedBaseline(baselineFor(doc, { trait: xpTrait(d), platform: d.platform, age: d.age, metric: d.metric, videoId: videoId || null, band: d.band || '', format: d.format || '', now }));
}
/** R51: a reading's one change and how it is measured, in words: "Open your next Short with a question, then compare its views at 24
 *  hours with the middle of your 4 earlier YouTube Shorts that open with a statement, all 30 to 60 seconds, like your next Short at your
 *  45 s target: 905 (n = 4; small sample)." The Shorts, the middle and n are driverBaseline's and the who is baselineWho's, so the
 *  reading's card, At a glance, RICHARD's panel and the Create experiment dialog's Baseline row (baselineLine) can never name two
 *  baselines. drivers() fills each reading's change.words from this (videoId null: "your next Short"). Pure. */
export function compareWords(doc, d, { videoId = null, now = Date.now() } = {}) {
  const b = driverBaseline(doc, d, { videoId, now }), p = d.platform, ml = lower(metricAbout(p, d.metric).label), act = d.change?.act || '';
  if (!b.n) return `${act}. There are no earlier ${NOUNS[p] || 'videos'} to compare it with yet.`;
  const tail = `compare its ${ml} ${atAge(d.age, d.metric, p)} with the middle of ${baselineWho(doc, { videoIds: b.videoIds, platform: p, trait: xpTrait(d), n: b.n, forVideoId: videoId || null, now })}: ${fmtValue(b.middle, d.metric, p)} (n = ${b.n}${b.n < 3 ? '; too few to compare' : b.n < SMALL_SAMPLE ? '; small sample' : ''})`;
  return `${act}, then ${tail}.`;
}
/** L1/L2 (Wave 6): the part of baselineFor an experiment stores: {middle, low, high, n, videoIds}. ONE shape for Create experiment,
 *  Choose its Short, Try it on the next Short and the demo's sample experiment (demoExperimentRule). Pure. */
export function storedBaseline(b) { return { middle: b?.middle ?? null, low: b?.low ?? null, high: b?.high ?? null, n: b?.n || 0, videoIds: [...(b?.videoIds || [])] }; }
/** L1 (Wave 6): an experiment's Baseline row in words, ONE function for the "Create this experiment?" dialog (experimentFromDriver)
 *  and the saved card (experimentView): which Shorts (baselineWho: how many, the trait they share, their length band), then the
 *  middle, lowest and highest at its age, and n. "your 4 earlier YouTube Shorts that open with a statement, of any length (...):
 *  middle 610 views at 24 hours, lowest 160 to highest 1,120 (n = 4; small sample)". Never "similar". Pure. */
export function baselineLine(doc, { baseline: b = {}, platform = 'youtube', metric = 'views', age = '24h', trait = null, forVideoId = null, now = Date.now() } = {}) {
  if (!b.n) return 'no earlier Shorts to compare with yet';
  const f = (val) => fmtValue(val, metric, platform), who = baselineWho(doc, { videoIds: b.videoIds || [], platform, trait, n: b.n, forVideoId, now });
  return `${who}: middle ${f(b.middle)} ${lower(metricAbout(platform, metric).label)} ${atAge(age, metric, platform)}, lowest ${f(b.low)} to highest ${f(b.high)} (n = ${b.n}${b.n < 3 ? '; too few to compare' : b.n < SMALL_SAMPLE ? '; small sample' : ''})`;
}
/** L2 (Wave 6): ONE baseline rule for every experiment, the demo's finished one included. store.js registers this (it wins over its
 *  own copy) and runs it once on the sample's own experiments (ids xp_demo...): when fresh demo data is made, and in migration 9 to
 *  10. The baseline is the one Create experiment would have shown and stored at the moment it was created (baselineFor, read as the
 *  workspace stood then: only the numbers taken by then, only the Shorts out by then; storedBaseline), then its result words again
 *  (experimentResult, resultWords). The sample's own "finished" activity line gets the same words. Changes x (and that line) in place:
 *  it is called on a document being made or migrated, before it is shown, never by a screen. */
export function demoExperimentRule(doc, x) {
  if (!doc || !x || !x.videoId) return;
  const made = Date.parse(x.createdAt) || Date.now(), tr = xpTrait(x), p = PLATFORMS.includes(x.platform) ? x.platform : 'youtube';
  const then = { ...doc, analytics: (doc.analytics || []).filter(a => Date.parse(a.fetchedAt) <= made),
    videos: (doc.videos || []).filter(v => v.id === x.videoId || !v.publishedAt || Date.parse(v.publishedAt) <= made) };
  x.baseline = storedBaseline(baselineFor(then, { trait: tr, platform: p, age: x.age || '24h', metric: x.metric || 'views', videoId: x.videoId, now: made }));
  /* R52: its idea in the words a new experiment from the same reading gets (ideaOfExperiment, through ideaSentence), and the sample's
   * own activity lines that quote it, so the same change never reads as two different tests */
  const idea = tr ? ideaOfExperiment({ ...x, platform: p }) : '', oldIdea = String(x.hypothesis || '').replace(/[.\s]+$/, '');
  if (idea && oldIdea && idea !== oldIdea) {
    x.hypothesis = idea;
    for (const e of doc.audit || []) if (e.actor === 'system' && /^experiment\./.test(e.action || '') && e.link === '#/live?xp=' + x.id && String(e.detail || '').includes(oldIdea))
      e.detail = String(e.detail).split(oldIdea).join(idea);
  }
  if (x.status !== 'done') return;
  const r = experimentResult(doc, x, { now: Date.now(), platform: p }), was = x.result?.words || '';
  if (!r?.result) return;
  x.result = { ...r.result };
  for (const e of doc.audit || []) if (e.actor === 'system' && e.action === 'experiment.update' && e.link === '#/live?xp=' + x.id && was && String(e.detail || '').includes(was))
    e.detail = e.detail.replace(was, x.result.words);
}
/** The owner pressed Create experiment: the SAME fit rule the dialog shows (experimentFit) decides, then store.ACTIONS.createExperiment.
 *  {id, why}: id '' and why when refused. */
export function createExperimentFrom(store, d, { videoId = null, fromVideoId = '', now = Date.now() } = {}) {
  const doc = store.get(), v = videoId ? videoById(doc, videoId) : null;
  if (videoId && !v) return { id: '', why: 'That Short is no longer in the workspace.' };
  const fit = experimentFit(doc, xpTrait(d), v, { platform: d.platform, now });
  if (!fit.ok) return { id: '', why: fit.why };
  const payload = experimentFromDriver(doc, d, { videoId: v?.id || null, now });
  const id = store.ACTIONS.createExperiment({ ...payload, createdFrom: { videoId: fromVideoId || payload.createdFrom.videoId, driverId: d.id } }, 'owner');
  return { id: id || '', why: id ? '' : 'The experiment was not created.' };
}

/** R49: "Choose its Short" (an experiment made for "my next Short"): the owner pressed Use this Short. The same fit rule as Create
 *  experiment (experimentFit, one change per Short included) decides; then ONE store.ACTIONS.updateExperiment sets the Short, what it
 *  is now (change.from) and its baseline read again for that Short (baselineFor: like with like, its length). {ok, why}. */
export function chooseShortFor(store, id, videoId, { now = Date.now() } = {}) {
  const doc = store.get(), x = (doc?.experiments || []).find(e => e.id === id), v = videoId ? videoById(doc, videoId) : null;
  if (!x) return { ok: false, why: 'That experiment is no longer in the workspace.' };
  if (!v) return { ok: false, why: 'That Short is no longer in the workspace.' };
  const tr = xpTrait(x), p = PLATFORMS.includes(x.platform) ? x.platform : 'youtube', fit = experimentFit(doc, tr, v, { platform: p, now, except: x.id });
  if (!fit.ok) return { ok: false, why: fit.why };
  const t = tr ? traitNow(doc, v, tr.feature, { platform: p, now, zone: tr.zone }) : null;
  const b = tr ? baselineFor(doc, { trait: tr, platform: p, age: x.age || '24h', metric: x.metric || 'views', videoId: v.id, now }) : null;
  const w = store.ACTIONS.updateExperiment(x.id, { videoId: v.id, change: { from: t?.known ? t.words : '' }, ...(b ? { baseline: storedBaseline(b) } : {}) }, 'owner');
  return { ok: !w, why: w || '' };
}
/** R47: "Try it on the next Short", for an experiment that can't run (experimentView status 'cannot', the one judge): the owner pressed
 *  it, so the same idea (its change, measure, age, platform, reading and baseline) is created again for "your next Short", and the one
 *  that can't run is marked dropped, through store.ACTIONS (two activity lines). {id (the new one), why ('' or why not)}. Nothing
 *  happens on its own: only his press calls this. */
export function tryOnNext(store, id, { now = Date.now(), any = false } = {}) {
  const doc = store.get(), x = (doc?.experiments || []).find(e => e.id === id);
  if (!x) return { id: '', why: 'That experiment is no longer in the workspace.' };
  /* R49: any: Publishing's "Move it to my next Short" while sending (the send is what makes it impossible); never a finished one */
  if (['done', 'dropped'].includes(x.status)) return { id: '', why: 'A finished or dropped experiment is not moved.' };
  if (!any && experimentView(doc, x, { now }).status !== 'cannot') return { id: '', why: 'Only an experiment that can\'t run is moved to your next Short.' };
  const A = store.ACTIONS, tr = xpTrait(x), p = PLATFORMS.includes(x.platform) ? x.platform : 'youtube';
  /* R49: its baseline is read again now (baselineFor, the rule Create experiment uses), so a Short that went out since counts; it kept
   * the old one ("against the same baseline", n = 6, after a new weekday Short went out) */
  const b = tr ? baselineFor(doc, { trait: tr, platform: p, age: x.age || '24h', metric: x.metric || 'views', videoId: null, now }) : null;
  const nid = A.createExperiment({ hypothesis: ideaWords(x.hypothesis), change: { field: x.change?.field, from: '', to: x.change?.to || '' }, metric: x.metric, age: x.age, platform: x.platform,
    videoId: null, createdFrom: { videoId: x.createdFrom?.videoId || '', driverId: x.createdFrom?.driverId || '' },
    baseline: b ? storedBaseline(b) : { ...(x.baseline || {}) }, demo: x.demo }, 'owner');
  if (!nid) return { id: '', why: 'The experiment was not created.' };
  const w = A.updateExperiment(x.id, { status: 'dropped' }, 'owner');
  return { id: nid, why: '', dropWhy: w || '' };
}

/* ---------- R47: At a glance ---------- */
/** The words for what a comparison is narrowed to ("under 30 seconds", "under 30 seconds, of the kind “list”"), or '' for all of them.
 *  ONE answer for the comparison's header and At a glance. */
export function sliceWords({ band = '', format = '' } = {}) {
  const k = kindParam(format);   // R48: a kind name ("of the kind Countdown"), or "whose kind is not known"; never free text
  return [band ? bandWords(band) : '', k === KIND_UNKNOWN ? 'whose kind is not known' : k ? `of the kind “${k}”` : ''].filter(Boolean).join(', ');
}
/** At a glance's "How they are doing" for one platform: ALWAYS all its Shorts at that age (any length, any kind), the same set
 *  RICHARD's readings ("What to try next", drivers) are read over, never the narrowed comparison below it, so the panel never puts the
 *  middle of 3 Shorts beside a reading of 12. {...equalAge (all), scopeWords ("all your YouTube Shorts, any length"), narrowWords ("The
 *  comparison below shows only the ones under 30 seconds (n = 3).", '' when nothing is narrowed)}. Pure. */
export function glanceCompare(doc, { platform = 'youtube', age = '24h', metric = 'views', band = '', format = '', now = Date.now() } = {}) {
  const all = equalAge(doc, { platform, age, metric, now }), sl = sliceWords({ band, format });
  const nar = sl ? equalAge(doc, { platform, age, metric, band, format, now }) : null;
  return { ...all, scopeWords: `all your ${NOUNS[platform] || 'videos'}, any length${kindParam(format) ? ' and kind' : ''}`,
    narrowWords: nar ? `The comparison below shows only the ones ${sl} (n = ${nar.n}).` : '', narrowN: nar ? nar.n : null };
}

/* ---------- posting windows (an estimate from his own uploads) ---------- */
/** Recommended posting windows in the owner's time zone (or opts.zone, to show how they move), from his own uploads against their
 *  views at 24 hours. ONE rule with the drivers (analyse, MIN_GROUP, 10% better):
 *  - the time of day "did better" only when two time blocks each have MIN_GROUP uploads;
 *  - a day of the week is compared only with MIN_GROUP or more uploads on it, against all his other uploads; only a day that did
 *    better becomes a window with evidence ('some'), and only those are one-click (YouTube Shorts: automation posts there only);
 *  - a day with fewer uploads is a guess ('one'), and a day with none is a guess ('none'); a day that did not do better is not offered;
 *  - R48: a post counts for its calendar day in his time zone (dayOfWeek), the same rule as the experiments and the 7-day window;
 *  - each window's day and hour are when its best upload really went out (R45: never the start of a time block, never an hour no
 *    upload went out at). Windows come best evidence first. Nothing is saved.
 *  {platform, zone, zoneWords, n, tooFew, estimate, label, compared, timeWords, hours, days, daysWords, daysCompared, bestHour, hour,
 *  windows: [{day, hour, words, n, middle, evidence: 'some' | 'one' | 'none', oneClick, why, notOffered, strength ('weak' |
 *  'moderate' | '' for a guess; R46: levelOf, the readings' own badge), strengthWords, alternatives}], moreThanOnce, words,
 *  sourceWords, notYT}. */
export function postingWindows(doc, { platform = 'youtube', zone = '', perWeek = null, now = Date.now() } = {}) {
  const z = validZone(zone || zoneOf(doc)), { ea, rows, ok } = driverRows(doc, { platform, age: '24h', metric: 'views', now, zone: z });
  const at = (r) => partsIn(r.postedAt, z), noun = NOUNS[platform] || 'uploads', one = platform === 'tiktok' ? 'TikTok post' : 'YouTube Shorts upload', ones = one + 's', post = platform === 'tiktok' ? 'post' : 'upload';
  const group = (keyOf, wordsOf) => { const m = new Map(); for (const r of ok) { const k = keyOf(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    return [...m.entries()].map(([key, rs]) => { const sp = spread(rs.map(r => r.value), 'number'); return { key, words: wordsOf(key), ...sp, rows: rs, videoIds: rs.map(r => r.videoId), hours: rs.map(r => at(r).hour).sort((a, b) => a - b),
      spreadWords: sp.n === 1 ? `${fmtValue(sp.middle)} views at 24 hours (n = 1)` : `middle ${fmtValue(sp.middle)} views at 24 hours, lowest ${fmtValue(sp.low)} to highest ${fmtValue(sp.high)} (n = ${sp.n})` }; })
      .sort((a, b) => (b.middle - a.middle) || (b.n - a.n) || (String(a.key) < String(b.key) ? -1 : 1)); };
  const hours = group(r => bucketOf(at(r).hour), k => bucket(k).words.replace(/^went out /, ''));
  const days = group(r => sessionDay(at(r)), k => `${DAY_NAMES[k]}s`);
  const n = ok.length;
  /* the time of day: the drivers' own rule (analyse), so Live's two sections can never disagree */
  const hv = readAll(doc, { platform, age: '24h', metric: 'views', now, zone: z }).results.find(x => x.f.id === 'hour').a, compared = !hv.gap;   // R48: the drivers' own readings (readAll), a flip included
  const bestBlock = compared ? hv.best.key : null, bestHour = compared ? hours.find(g => g.key === bestBlock) : null;
  const timeWords = !n ? 'No uploads with a 24-hour number yet, so there is no window to recommend.'
    : compared ? `Your ${noun} that ${hv.f.words(bestBlock)} did better: middle ${fmtValue(hv.best.middle)} views at 24 hours (n = ${hv.best.n}), against ${fmtValue(hv.restSp.middle)} for the others (n = ${hv.rest.length}). An estimate from ${plural(n, one, ones)}${n < SMALL_SAMPLE ? ' (small sample)' : ''}.`
    : hv.gap.words;
  /* the day and hour of a window: when the best upload of that day really went out (in the better time block when there is one) */
  const bestRow = (rs) => [...rs].sort((a, b) => (b.value - a.value) || (Date.parse(b.postedAt) - Date.parse(a.postedAt)))[0];
  /* R46: the REAL best upload of the day (in the better time block when there is one). Its own day and hour are the window's, so the
   * card never names a lesser upload as the best one. R48: the day is its calendar day (dayOfWeek), so night === day always. */
  const hourFor = (g) => { const inB = bestBlock ? g.rows.filter(r => bucketOf(at(r).hour) === bestBlock) : [], pool = inB.length ? inB : g.rows;
    const r = bestRow(pool), p = at(r); return { day: p.wd, hour: p.hour, inBest: !!inB.length, title: r.title, videoId: r.videoId, value: r.value }; };
  /* "5 pm is when … went out, your best Saturday upload …" (R48: its own calendar day, so the day is always the group's) */
  const bestSaid = (h, day) => `${hourWords(h.hour)} is when “${h.title}” went out, your best ${DAY_NAMES[day]} ${post}${h.inBest ? ' in the better time block' : ''}`;
  /* R49: the hour of a window is one upload's, never part of the estimate: said on the card (its first sentence), on Settings (the words
   * windowFromLive gives) and kept as hourNote */
  const hourNote = (h) => `The hour, ${hourWords(h.hour)}, is from one ${post} (“${h.title}”), not from the comparison: only the day is estimated`;
  /* each day with enough uploads against all his other uploads: the drivers' 10% rule */
  const judged = days.map(g => {
    if (g.n < MIN_GROUP) return { g, verdict: 'few' };
    const others = spread(ok.filter(r => !g.rows.includes(r)).map(r => r.value), 'number'), lead = others.middle > 0 ? g.middle / others.middle : Infinity;
    return { g, others, verdict: others.n >= MIN_GROUP && lead >= 1.1 ? 'better' : 'not' };
  });
  const big = judged.filter(j => j.verdict !== 'few'), daysCompared = big.length > 0;
  const daysWords = !n ? '' : daysCompared
    ? `Days with at least ${MIN_GROUP} ${noun}, each against all your other ${noun}: ${big.map(j => `${j.g.words}, ${j.g.spreadWords}, against ${fmtValue(j.others.middle)} for the others (n = ${j.others.n}): ${j.verdict === 'better' ? 'did better' : 'did not do better, so it is not suggested'}`).join('; ')}.`
    : `No day of the week can be compared yet: it takes at least ${MIN_GROUP} ${noun} on one day, and no day has more than ${Math.max(0, ...days.map(g => g.n))}.`;
  const want = Math.max(1, Math.min(7, Number(perWeek ?? (doc.automation?.perWeek || doc.profile?.cadencePerWeek || 2)) || 2));
  const notYT = platform !== 'youtube' ? 'Automation posts to YouTube Shorts only, so a TikTok time is not offered for it' : '';
  /* best evidence first: days that did better (best middle first), then days with too few uploads (most uploads first), then free days */
  const better = judged.filter(j => j.verdict === 'better').sort((a, b) => (b.g.middle - a.g.middle) || (a.g.key - b.g.key));
  const few = judged.filter(j => j.verdict === 'few').sort((a, b) => (b.g.n - a.g.n) || (b.g.middle - a.g.middle) || (a.g.key - b.g.key));
  const windows = [];
  for (const { g, others } of better) {
    const h = hourFor(g), hrs = [...new Set(g.hours)].map(hourWords).join(', ');
    /* R46: the same evidence badge as RICHARD's readings (levelOf), and what else the same uploads share (a Saturday window whose
     * uploads also went out in the evening may be the evening, not the day) */
    const rest = ok.filter(r => !g.rows.includes(r)), beat = g.rows.filter(r => r.value > others.middle).length, lead = others.middle > 0 ? g.middle / others.middle : Infinity;
    const strength = levelOf(n, g.n, others.n, lead, beat), strengthWords = `${strength}: ${plural(n, one, ones)} (${g.n} on ${DAY_NAMES[g.key]}s, ${beat} of them above the others' middle)`;
    const alt = sharedTrait(g.rows, rest, ['weekday']), alternatives = [alt, n < SMALL_SAMPLE ? `Could also be chance: with ${plural(n, one, ones)}, one or two unusual ones can move a middle` : ''].filter(Boolean);
    windows.push({ day: h.day, hour: h.hour, night: g.key, words: windowWords({ day: h.day, hour: h.hour }), n: g.n, middle: g.middle, evidence: 'some', oneClick: !notYT, videoId: h.videoId,
      strength, strengthWords, alternatives,
      hourNote: hourNote(h),
      why: `${plural(g.n, one, ones)} on ${DAY_NAMES[g.key]}s, at ${hrs}: ${g.spreadWords}, against ${fmtValue(others.middle)} for your other ${ones} (n = ${others.n}); the hour is from one ${post}. ${bestSaid(h, g.key)}. ${strength === 'moderate' ? 'Moderate' : 'Weak'} evidence: ${strengthWords.replace(/^\w+: /, '')}${alternatives.length ? `. ${alternatives.join('. ')}` : ''}`,
      notOffered: notYT });
  }
  for (const { g } of few) {
    if (windows.length >= want) break;
    const h = hourFor(g), hrs = [...new Set(g.hours)].map(hourWords).join(', ');
    windows.push({ day: h.day, hour: h.hour, night: g.key, words: windowWords({ day: h.day, hour: h.hour }), n: g.n, middle: g.middle, evidence: 'one', oneClick: false, videoId: h.videoId, strength: '', strengthWords: '', alternatives: [], hourNote: hourNote(h),
      why: `A guess from ${plural(g.n, one, ones)} on ${DAY_NAMES[g.key]}s, at ${hrs}: ${g.spreadWords}. ${hourWords(h.hour)} is when “${h.title}” went out${g.n > 1 ? `, your best ${DAY_NAMES[g.key]} ${post}${h.inBest ? ' in the better time block' : ''}` : ''}`,
      notOffered: notYT || `Not offered as a one-click window: ${plural(g.n, one, ones)} on ${DAY_NAMES[g.key]}s ${g.n === 1 ? 'is' : 'are'} too few to compare (it takes ${MIN_GROUP})` });
  }
  const guess = ok.length ? hourFor({ rows: ok }) : null;
  const used = new Set(days.map(g => g.key));
  while (windows.length < want && guess) {
    const free = [0, 1, 2, 3, 4, 5, 6].filter(d => !used.has(d) && !windows.some(w => w.night === d)); if (!free.length) break;
    const dist = (d) => Math.min(...windows.map(w => Math.min(Math.abs(w.night - d), 7 - Math.abs(w.night - d))), 7);
    const day = free.sort((a, b) => (dist(b) - dist(a)) || (a - b))[0];
    windows.push({ day, hour: guess.hour, night: day, words: windowWords({ day, hour: guess.hour }), n: 0, middle: null, evidence: 'none', oneClick: false, videoId: guess.videoId, strength: '', strengthWords: '', alternatives: [], hourNote: hourNote(guess),
      why: `A guess: no ${noun} on ${DAY_NAMES[day]}s yet. It puts a free day, to spread your posts out, with ${hourWords(guess.hour)}, when your best ${post}${guess.inBest ? ' in the better time block' : ''} went out`,
      notOffered: notYT || `Not offered as a one-click window: it is a guess, with no ${noun} on ${DAY_NAMES[day]}s` });
  }
  /* more than once a day: only days he really posted twice count as evidence */
  const perDay = new Map(); for (const r of ea.rows) if (r.postedAt) { const k = ymdIn(r.postedAt, z); perDay.set(k, [...(perDay.get(k) || []), r]); }
  const multi = [...perDay.values()].filter(rs => rs.length >= 2);
  let moreThanOnce;
  if (!multi.length) moreThanOnce = { evidence: false, days: 0, words: 'No evidence yet: you have never posted twice in one day.' };
  else {
    const two = spread(multi.flat().filter(r => r.state === 'ok').map(r => r.value), 'number'), oneD = spread([...perDay.values()].filter(rs => rs.length === 1).flat().filter(r => r.state === 'ok').map(r => r.value), 'number');
    moreThanOnce = { evidence: true, days: multi.length, twoADay: two, oneADay: oneD,
      words: `You posted more than once in one day on ${plural(multi.length, 'day', 'days')}. Those videos had a middle of ${fmtValue(two.middle)} views at 24 hours (n = ${two.n}), against ${fmtValue(oneD.middle)} on days with one post (n = ${oneD.n}). An estimate${two.n + oneD.n < SMALL_SAMPLE ? ' from a small sample' : ''}.` };
  }
  return { platform, zone: z, zoneWords: zoneWords({ profile: { timezone: z } }), n, tooFew: n < 3, estimate: true, label: estimateLabel(doc), compared, timeWords, hours, days, daysWords, daysCompared,
    bestHour, hour: guess ? guess.hour : null, windows, moreThanOnce, words: timeWords, sourceWords: ea.sourceWords, notYT };
}
/** A window Live offered for one click, looked up again by Settings > Automation (?window=<day>-<hour>&platform=): {ok, w, words, why}.
 *  ONE rule: the window must be one postingWindows offers now as oneClick; a TikTok window never becomes an automation window. */
export function windowFromLive(doc, { day, hour, platform = 'youtube' } = {}) {
  if (platform && platform !== 'youtube') return { ok: false, w: null, words: '', why: 'That time came from your TikTok numbers. Automation posts to YouTube Shorts only, so it was not filled in.' };
  const W = postingWindows(doc, { platform: 'youtube' }), w = W.windows.find(x => x.day === day && x.hour === hour && x.oneClick) || null;
  if (!w) return { ok: false, w: null, words: '', why: `${windowWords({ day, hour })} is not one of RICHARD's estimated windows now.` };
  return { ok: true, w, words: `RICHARD's estimated posting window: ${w.words}, from ${plural(w.n, 'YouTube Shorts upload', 'YouTube Shorts uploads')} on ${DAY_NAMES[w.night ?? w.day]}s (${w.strength ? `${w.strength} evidence; ` : ''}${w.n < SMALL_SAMPLE ? 'an estimate from a small sample' : 'an estimate'}). ${w.hourNote}`, why: '' };
}

/* ---------- experiments ---------- */
/** The baseline for an experiment: comparable uploads (same platform, age, metric, optionally band and kind), middle, lowest to
 *  highest, n and which ones. only: just these video ids (a reading's "others"); exclude: video ids left out (the experiment's own). */
export function experimentBaseline(doc, { platform = 'youtube', age = '24h', metric = 'views', band = '', format = '', only = null, exclude = [], now = Date.now() } = {}) {
  const ea = equalAge(doc, { platform, age, metric, band, format, now }), ok = ea.rows.filter(r => r.state === 'ok' && !exclude.includes(r.videoId) && (!Array.isArray(only) || only.includes(r.videoId)));
  const sp = spread(ok.map(r => r.value), metricAbout(platform, metric).format), ml = lower(metricAbout(platform, metric).label);
  return { platform, age, metric, band, format, ...sp, videoIds: ok.map(r => r.videoId), tooFew: sp.n < 3,
    words: !sp.n ? 'No earlier Shorts to compare with yet' : `Middle ${fmtValue(sp.middle, metric, platform)} ${ml} ${atAge(age, metric, platform)}, lowest ${fmtValue(sp.low, metric, platform)} to highest ${fmtValue(sp.high, metric, platform)} (n = ${sp.n}${sp.n < 3 ? '; too few to compare' : ''})` };
}
/** R49: the length an experiment's Short is compared at: {band, sec, who, target} or null (not known). A chosen Short: its length now
 *  (lengthWords: its approved take, its takes when they agree, else his answer to how long, for a Short not made yet); "your next
 *  Short": his answer to how long his videos run. ONE answer for baselineFor and baselineWho. */
export function shortBand(doc, v) {
  if (v) { const L = lengthWords(doc, v); return L.sec ? { band: bandOf(L.sec), sec: L.sec, target: L.from === 'target', who: L.from === 'target' ? `“${outTitle(v)}” at its ${L.sec} s target` : `“${outTitle(v)}”` } : null; }
  const sec = Number(doc?.profile?.lengthSec) || 0;
  return sec ? { band: bandOf(sec), sec, target: true, who: `your next Short at your ${sec} s target` } : null;
}
/** R49: an experiment's baseline, ONE rule for Create experiment (its dialog and the button), Try it on the next Short and Choose its
 *  Short: the uploads WITHOUT the tested trait (the reading's others, read again now; trait null = all), same platform, age and
 *  number, never its own Short; then, like with like, only the ones of the same length band as the Short it runs on (shortBand) when
 *  there are at least MIN_GROUP of them, else all of them (baselineWho says why). band: a narrowed reading's own band, which wins. A
 *  length experiment is never narrowed by length (the length is what it tests). {...experimentBaseline, lengthBand, narrowed}. Pure. */
export function baselineFor(doc, { trait = null, platform = 'youtube', age = '24h', metric = 'views', videoId = null, band = '', format = '', now = Date.now() } = {}) {
  const v = videoId ? videoById(doc, videoId) : null, dr = driverRows(doc, { platform, age, metric, now, zone: trait?.zone || '', band, format });
  let pool = dr.ok.filter(r => r.videoId !== videoId);
  if (trait) pool = pool.filter(r => r.keys[trait.feature] && r.keys[trait.feature] !== trait.key);
  const sb = !band && trait?.feature !== 'length' ? shortBand(doc, v) : null, inBand = sb ? pool.filter(r => r.band === sb.band) : [];
  const narrowed = !!sb && inBand.length >= MIN_GROUP, use = narrowed ? inBand : pool;
  const b = experimentBaseline(doc, { platform, age, metric, band: narrowed ? sb.band : band, format, only: use.map(r => r.videoId), exclude: videoId ? [videoId] : [], now });
  return { ...b, lengthBand: narrowed ? sb.band : band, narrowed };
}
/** R48: which Shorts an experiment is compared with, in words: ONE answer for the Baseline line, the result and its caveats, never
 *  "similar" (the 8 a Short is measured against may run 30 seconds or 72). From the Shorts themselves: how many, the platform, the
 *  trait they share when every one of them lacks the tested one (the reading's others), and their lengths ("your 6 earlier YouTube
 *  Shorts that went out on weekdays, of any length"; "your 3 earlier YouTube Shorts, all 30 to 60 seconds"). trait: xpTrait. Pure. */
export function baselineWho(doc, { videoIds = [], platform = 'youtube', trait = null, n = null, forVideoId, now = Date.now() } = {}) {
  const vs = (videoIds || []).map(id => videoById(doc, id)).filter(Boolean), N = n ?? vs.length;
  const noun = N === 1 ? (NOUN_ONE[platform] || 'video') : (NOUNS[platform] || 'videos');
  const isOthers = !!trait && vs.length > 0 && vs.every(v => { const k = traitNow(doc, v, trait.feature, { platform, now, zone: trait.zone }).key; return k && k !== trait.key; });
  const traitPart = isOthers ? ` ${trait.f.others(trait.key).replace(/^your Shorts /, '')}` : '';
  const bands = [...new Set(vs.map(v => bandOf(lengthOf(v))))];
  /* R49: against the length of the Short it runs on (shortBand; forVideoId null = your next Short, undefined = not said): "all 30 to 60
   * seconds, like “Moon” (its 45 s target)", or why it is of any length ("only 2 of them run 30 to 60 seconds like ...: too few to
   * compare on their own") */
  const sb = forVideoId !== undefined && trait?.feature !== 'length' ? shortBand(doc, forVideoId ? videoById(doc, forVideoId) : null) : null;
  const k = sb ? vs.filter(v => bandOf(lengthOf(v)) === sb.band).length : 0;
  const lengthPart = isOthers && trait.feature === 'length' ? '' : !vs.length ? ''
    : bands.length === 1 ? `, ${N === 1 ? '' : 'all '}${bandWords(bands[0])}${!sb ? '' : bands[0] === sb.band ? `, like ${sb.who}` : ` (${sb.who} runs ${bandWords(sb.band)}, and too few of those to compare on their own)`}`
    : `, of any length${!sb ? '' : k < MIN_GROUP ? ` (only ${k} of them ${k === 1 ? 'runs' : 'run'} ${bandWords(sb.band)} like ${sb.who}, too few to compare on their own)` : ` (${k} of them run ${bandWords(sb.band)} like ${sb.who})`}`;
  return `your ${N} earlier ${noun}${traitPart}${lengthPart}`;
}
/** R48: a finished result in words, ONE template for experimentResult, experimentView and the engine's activity line: "better than 7
 *  of the 8 Shorts it was compared with at 24 hours (n = 8; small sample)". Never "similar", never significance or certainty. */
export function resultWords(k, of, { age = '24h', metric = 'views', platform = 'youtube' } = {}) {
  const tail = ` ${atAge(age, metric, platform)} (n = ${of}${of < SMALL_SAMPLE ? '; small sample' : ''})`;
  return !of ? 'No earlier Shorts to compare with' : k === of ? `better than ${of === 1 ? 'the 1 Short' : `all ${of} Shorts`} it was compared with${tail}`
    : k === 0 ? `not better than any of the ${of} Shorts it was compared with${tail}` : `better than ${k} of the ${of} Shorts it was compared with${tail}`;
}
const STATUS_ORDER = { planned: 0, running: 1, waiting: 2, done: 3, dropped: 4 };
/* L6 (Wave 6): ONE sentence pattern per status, the Short's title in curly quotes (never an id): experimentResult, experimentView
 * (Live, Overview, Studio) and xpStatusWords (the activity list) all say these */
const XP_NEXT_WORDS = 'Planned for your next Short (not chosen yet).';
const AGE_ADJ = { '1h': '1-hour', '24h': '24-hour', '7d': '7-day' };
const dueWords = (doc, T, age, dueAt) => `${T} is out. Its ${AGE_ADJ[age] || age} numbers are due ${when(dueAt, doc)}, ${zoneWords(doc)} time.`;
/* a finished result as a sentence: "Done: “Title” did better than 4 of the 5 Shorts it was compared with at 24 hours (n = 5; small
 * sample)." (resultWords, never "similar"); no result: "Done, with no result: ..." */
function xpDoneWords(T, res) {
  const r = String(res || '').replace(/[.\s]+$/, '');
  if (/^No result/.test(r)) return `Done, with no result: ${r.replace(/^No result:?\s*/, '')}. Nothing was filled in.`;
  if (/^No earlier Shorts/.test(r)) return `Done: ${T} had no earlier Shorts to compare with.`;
  return `Done: ${T} did ${r.replace(/^not better than/, 'not do better than')}.`;
}
/** Where an experiment stands, from the numbers: {status, words, dueAt, result: {value, betterThan, of, words, at} | null}.
 *  Result words (resultWords) like "better than 4 of the 5 Shorts it was compared with at 24 hours (n = 5; small sample)": never
 *  significance or certainty. */
export function experimentResult(doc, x, { now = Date.now(), platform = '' } = {}) {
  const p = platform || x.platform || 'youtube', age = x.age || '24h', metric = x.metric || 'views', P = PLATFORM_NAMES[p] || p;
  if (x.status === 'dropped') return { status: 'dropped', words: 'Dropped.', result: x.result || null };
  if (!x.videoId) return { status: 'planned', words: XP_NEXT_WORDS, result: null };
  const v = videoById(doc, x.videoId);
  if (!v) return { status: x.status, words: 'Its video is no longer in the workspace.', result: x.result || null };
  /* R47: the change can no longer be made on its Short (it went out without it, or it is uploaded, scheduled or going public with its
   * words fixed): "Can't run", decided by madeOf, the same answer the card's What changed line shows. Never Running or Planned, and
   * the engine never moves it on (settleExperiments skips it), so it never reaches a "result" for a change that never happened. */
  if (x.status !== 'done') { const m = madeOf(doc, x, v, p, now); if (m.state === 'cannot') return { status: 'cannot', words: `Can't run: ${m.why}.`, why: m.why, result: null }; }
  const c = numberAt(doc, v, { platform: p, age, metric, now }), T = `“${outTitle(v)}”`;   // R45: one spelling of its title, as every card shows it
  if (c.state === 'not_out') { const rel = releaseOf(doc, v, p, now);
    /* L6 (Wave 6): one sentence per status ("Planned for “Title”."), then where it stands */
    return { status: 'planned', words: `Planned for ${T}. ${rel.how === 'private' ? `It is uploaded privately on ${P}, with no release time yet, so it is not public yet.` : rel.how === 'scheduled' ? `It is scheduled on ${P}; it is not public yet.` : `It is not out on ${P} yet.`}`, result: null }; }
  /* R47: its number's due time is named (it said "is due then", with no time) */
  if (c.state === 'collecting') return { status: 'running', words: dueWords(doc, T, age, c.dueAt), dueAt: c.dueAt, result: null };
  if (c.state === 'unavailable') return { status: x.status, words: c.why, result: null };
  if (c.state !== 'ok') return { status: 'done', words: `No result: ${inSentence(c.why)}. Nothing was filled in.`, result: { value: null, betterThan: 0, of: 0, words: `No result: ${inSentence(c.why)}`, at: c.dueAt } };
  /* never credit a result to a change that did not happen: the Short must have gone out WITH the change (traitNow, the same answer
   * the dialog, the card and Studio show) */
  const tr = xpTrait(x);
  if (tr) {
    const t = traitNow(doc, v, tr.feature, { platform: p, now, zone: tr.zone });
    /* R49: another experiment's change (a different thing) went out on the same Short too: its one number cannot tell them apart */
    const both = t.known && t.key === tr.key ? (doc.experiments || []).filter(o => o.id !== x.id && o.videoId === v.id && o.status !== 'dropped' && xpTrait(o) && xpTrait(o).feature !== tr.feature
      && madeOf(doc, o, v, PLATFORMS.includes(o.platform) ? o.platform : 'youtube', now).state === 'made') : [];
    const why = !t.known ? `RICHARD cannot tell whether ${T} went out with the change (${t.words || 'not known'}), so it says nothing about this idea`
      : t.key !== tr.key ? `${T} went out without the change (it ${t.words}), so it says nothing about this idea`
      : both.length ? `${T} went out with ${both.length + 1} changes being tested at once (its ${andList([tr.f.thing, ...both.map(o => xpTrait(o).f.thing)])}), so its numbers cannot tell which change did it` : '';
    if (why) return { status: 'done', words: `No result: ${why}. Nothing was filled in.`, result: { value: null, betterThan: 0, of: 0, words: `No result: ${why}`, at: c.takenAt || c.dueAt } };
  }
  const vals = (x.baseline?.videoIds || []).filter(id => id !== v.id).map(id => numberAt(doc, id, { platform: p, age, metric, now })).filter(r => r.state === 'ok').map(r => r.value);
  const of = vals.length, k = vals.filter(b => c.value > b).length, words = resultWords(k, of, { age, metric, platform: p });
  const ml = lower(metricAbout(p, metric).label);
  return { status: 'done', words, detail: `Its ${ml}: ${fmtValue(c.value, metric, p)}; the middle of those earlier Shorts when it was planned: ${fmtValue(x.baseline?.middle, metric, p)}.`,
    result: { value: c.value, betterThan: k, of, words, at: c.takenAt || c.dueAt } };
}
/** Engine tick: moves experiments forward (planned -> running -> waiting -> done) and records results, through the store. */
export function settleExperiments(store, { now = Date.now() } = {}) {
  const d = store.get(); if (!d) return 0; let n = 0;
  for (const e of d.experiments || []) {
    if (e.status === 'done' || e.status === 'dropped') continue;
    const r = experimentResult(d, e, { now });
    const ro = STATUS_ORDER[r.status] ?? -1, eo = STATUS_ORDER[e.status] ?? -1, newResult = !!r.result && JSON.stringify(r.result) !== JSON.stringify(e.result);
    if (ro < eo || (ro === eo && !newResult)) continue;   // only forward, and only when something changed
    if (store.ACTIONS.updateExperiment(e.id, { status: r.status, ...(r.result ? { result: r.result } : {}) }, 'system') === '') n++;
  }
  return n;
}

/* ---------- join (2026-12-11): ONE answer each for what several screens show ----------
 * Live, Overview, the top bar and RICHARD's panel all render from these, so they can never say two different things. */
/** The channel's last 28 days on a platform (YouTube Analytics day rows): the newest such snapshot, or null. */
export function channel28(doc, platform = 'youtube') {
  return (doc?.analytics || []).filter(a => a.scope === 'channel' && a.platform === platform && a.kind !== 'audience').sort((a, b) => (a.fetchedAt < b.fetchedAt ? 1 : -1))[0] || null;
}
/** A platform account's own totals (TikTok followers and likes), as of fetchedAt: the newest, or null. */
export function accountTotals(doc, platform = 'tiktok') {
  return (doc?.analytics || []).filter(a => a.scope === 'account' && a.platform === platform).sort((a, b) => (a.fetchedAt < b.fetchedAt ? 1 : -1))[0] || null;
}
const PREV_KEY = { views: 'viewsPrev', subscribersGained: 'subscribersPrev', avgViewPct: 'avgViewPctPrev', watchHours: 'watchHoursPrev' };
/** A 28-day number against the 28 days before: {cls 'up' | 'down' | 'flat' | '', words ("up 862% on the 28 days before"; '' when there
 *  is nothing to compare)}. Percentages move in points. */
export function changeVsPrev(m, key) {
  const cur = Number(m?.[key]), pk = PREV_KEY[key], prev = pk ? Number(m?.[pk]) : NaN;
  if (!pk || m?.[pk] == null || m?.[key] == null || !Number.isFinite(cur) || !Number.isFinite(prev)) return { cls: '', words: '' };
  if (key === 'avgViewPct') { const d = Math.round((cur - prev) * 10) / 10; return d === 0 ? { cls: 'flat', words: 'same as the 28 days before' } : { cls: d > 0 ? 'up' : 'down', words: `${d > 0 ? 'up' : 'down'} ${nfmt(Math.abs(d))} points on the 28 days before` }; }
  if (!prev) return { cls: 'flat', words: cur ? 'none in the 28 days before' : 'none in either 28 days' };
  const d = Math.round((cur - prev) / prev * 100);
  return d === 0 ? { cls: 'flat', words: 'same as the 28 days before' } : { cls: d > 0 ? 'up' : 'down', words: `${d > 0 ? 'up' : 'down'} ${nfmt(Math.abs(d), 0)}% on the 28 days before` };
}
/** The channel's audience age groups (YouTube, last 28 days): {state 'ok' | 'none', rows: [{key, label, pct}], from, to, words,
 *  source, sourceWords, fetchedAt, why}. Shares of signed-in viewers, never counts; never estimated when YouTube gives none. */
export function audienceOf(doc) {
  const s = (doc?.analytics || []).filter(a => a.kind === 'audience' && a.platform === 'youtube').sort((a, b) => (a.fetchedAt < b.fetchedAt ? 1 : -1))[0] || null;
  const rows = s ? AUDIENCE_AGES.map(([key, label]) => ({ key, label, pct: Number(s.metrics?.[key]) })).filter(r => Number.isFinite(r.pct)) : [];
  if (!s || !rows.length) return { state: 'none', rows: [], from: '', to: '', words: doc?.mode === MODE.DEMO ? 'No age groups in the sample numbers' : 'YouTube shares age groups only when enough people watched', source: '', sourceWords: '', fetchedAt: null, why: AUDIENCE_WHY };
  return { state: 'ok', rows, from: s.from, to: s.to, words: `${dayWords(s.from)} to ${dayWords(s.to)}`, source: s.source, sourceWords: SOURCE_WORDS[s.source] || s.source, fetchedAt: s.fetchedAt, why: AUDIENCE_WHY };
}
/** What the live workspace would add about YouTube's own numbers (PROVIDERS 4f), for a note beside them. Demo screens say these
 *  apply to the live workspace only. */
export const LIVE_YOUTUBE_NOTES = Object.freeze([
  'YouTube\'s day rows run midnight to midnight Pacific time and arrive 2 to 3 days late, so the newest days are not in yet. A Short\'s first 7 days are asked for by date (the day it went out by your calendar, plus the next 6), so YouTube counts those dates as Pacific-time days.',
  'The channel\'s totals can be more than the sum of its Shorts: they keep deleted videos, and YouTube holds back numbers when few people watched.',
  'A Short\'s subscribers gained counts only subscriptions from that video\'s own page, so it can be lower than what the Short really brought in.'
]);

/** The comparison's number: the one asked for when the platform gives it at this age, else views, with why ({metric, note}). */
export function metricChoice(platform, age, want = 'views') {
  const m = metricAbout(platform, want || 'views');
  if (m.available && (m.ages || []).includes(age)) return { metric: m.key, note: '' };
  return { metric: 'views', note: !want || want === 'views' ? '' : `${m.label}: ${m.available ? (m.agesWhy || `not counted at ${AGE_WORDS[age] || age}`) : m.why}. Showing views.` };
}
/** What Live is looking at, from its address (#/live?platform&age&band&kind&metric&video): {pf ('youtube' | 'tiktok' | 'both'),
 *  platform (the comparison's main one), age, metric, metricNote, band, kind, video, on (the platforms the video is out on, within pf),
 *  videoPlatform (the one its readings use)}. Live and RICHARD's "Ask about this Short" both read it, so they read the same numbers. */
export function liveFocus(doc, q = {}, { now = Date.now() } = {}) {
  const pf = PLATFORMS.includes(q.platform) ? q.platform : 'both', platform = pf === 'tiktok' ? 'tiktok' : 'youtube';
  const age = COMPARE_AGES.includes(q.age) ? q.age : '24h', band = BANDS.some(b => b.id === q.band) ? q.band : '', kind = kindParam(q.kind);
  const v = q.video ? videoById(doc, q.video) : null;
  const on = v ? PLATFORMS.filter(p => (pf === 'both' || pf === p) && outOn(doc, v, p, now)) : [];
  const videoPlatform = on.includes(platform) ? platform : on[0] || platform;
  const { metric, note } = metricChoice(v ? videoPlatform : platform, age, q.metric);
  return { pf, platform, age, metric, metricNote: note, band, kind, video: v, videoId: v?.id || '', on, videoPlatform };
}

/** What an experiment changes, in words, by its field (for one saved without a driver). R46: 'setup' is "length or topic", never
 *  "channel setup" (length is not his channel setup); an experiment made from a reading says its own thing (experimentView changeName). */
export const XP_FIELD_WORDS = Object.freeze({ hook: 'opening line (hook)', cover: 'cover text', title: 'title', description: 'description', timing: 'posting time', cadence: 'posting rhythm', setup: 'length or topic' });
/** R46: 'cannot' is a view status only ("Can't run": the change can no longer be made on its Short), never stored. */
export const XP_CHIPS = Object.freeze({ planned: ['Planned', 'idle'], running: ['Running', 'info'], waiting: ['Waiting for its age', 'warn'], done: ['Done', 'ok'], dropped: ['Dropped', 'idle'], cannot: ['Can\'t run', 'warn'] });
/** R46: the statuses that count as "still going" (Live's At a glance, Overview): never done, dropped or can't run. */
export const XP_GOING = Object.freeze(['planned', 'running', 'waiting']);
/** R46: how many experiments are still going, ONE count for Live's "Newest experiment result" and Overview. */
export const experimentsGoing = (doc, { now = Date.now() } = {}) => (doc?.experiments || []).filter(x => XP_GOING.includes(experimentView(doc, x, { now }).status)).length;
const andList = (a) => a.length < 2 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
/** R46: an idea said as an idea: "Videos that open with a question may get more views at 24 hours" (a saved "get more" becomes "may
 *  get more"); anything else that does not say "may" reads "Idea to test: ...". */
export function ideaWords(h) {
  const t = String(h || '').replace(/[.\s]+$/, ''); if (!t) return '';
  if (/\bmay\b/i.test(t)) return t;
  const m = t.match(/\b(gets|get|does|do|grows|grow|performs|perform)\b/i);
  return m ? t.slice(0, m.index) + 'may ' + ({ gets: 'get', does: 'do', grows: 'grow', performs: 'perform' }[m[1].toLowerCase()] || m[1].toLowerCase()) + t.slice(m.index + m[1].length) : `Idea to test: ${t}`;
}
/* R46: what else could explain a finished result, from the numbers (never percentages, never certain): the uploads it was compared
 * with that have the same trait, and the other readings RICHARD makes now that its Short also matches. [] when there is none. */
function resultCaveats(doc, x, v, p, tr, now) {
  if (!tr || !v) return [];
  const out = [], ids = (x.baseline?.videoIds || []).filter(id => id !== v.id);
  const same = ids.filter(id => { const bv = videoById(doc, id); return bv && traitNow(doc, bv, tr.feature, { platform: p, now, zone: tr.zone }).key === tr.key; });
  if (same.length) out.push(`${same.length === ids.length ? (ids.length === 2 ? 'both' : `all ${ids.length}`) : `${same.length} of the ${ids.length}`} Shorts it was compared with also ${tr.f.words(tr.key)}`);
  let ds = []; try { ds = drivers(doc, { platform: p, age: x.age || '24h', metric: x.metric || 'views', now }).filter(d => d.feature !== tr.feature); } catch { ds = []; }
  const also = ds.filter(d => { const t = traitNow(doc, v, d.feature, { platform: p, now, zone: d.zone }); return t.known && t.key === d.group; });
  if (also.length) {
    const out0 = !!outOn(doc, v, p, now), said = also.map(d => { const g = FEAT(d.feature); return g.time ? g.words(d.group) : g.is(d.group, out0); });
    out.push(`it also ${andList(said)}: RICHARD reads ${also.length === 1 ? 'that as a possible driver too' : 'these as possible drivers too'} (${also.length === 1 ? `${also[0].strength} evidence` : `${andList(also.map(d => d.strength))} evidence, in that order`})`); }
  return out;
}
/** An experiment as every screen shows it: {status (never behind what the numbers say; done and dropped stay; R46: 'cannot' when the
 *  change can no longer be made), chip: [words, kind], words (the result, or where it stands; a result names what else could explain
 *  it), detail, title (the idea, with "may"), changeName ("length", "posting day"), changeWords, measureWords, baselineWords,
 *  appliesWords, made, how (howToMake), caveats, zone, zoneNote, platform, platformWords}. Pure. */
export function experimentView(doc, x, { now = Date.now() } = {}) {
  const p = PLATFORMS.includes(x.platform) ? x.platform : 'youtube', r = experimentResult(doc, { ...x, platform: p }, { now, platform: p });
  const fixed = x.status === 'done' || x.status === 'dropped';
  const v = x.videoId ? videoById(doc, x.videoId) : null, tr = xpTrait(x), made = madeOf(doc, x, v, p, now);
  let status = fixed ? x.status : (STATUS_ORDER[r.status] ?? -1) > (STATUS_ORDER[x.status] ?? -1) ? r.status : x.status;
  /* R46: the change cannot be made on its Short any more (uploaded with a fixed file, or going public now) and it has no result: "Can't
   * run", not "Planned", and not counted as still going */
  const cannot = !fixed && status !== 'done' && (made.state === 'cannot' || r.status === 'cannot');
  if (cannot) status = 'cannot';
  /* R48: a stored result is said in today's words (resultWords) from its own counts, so an older "similar uploads" never shows */
  const sr = x.result, res = sr && sr.value != null && Number.isFinite(sr.of) && Number.isFinite(sr.betterThan) && sr.of > 0 ? resultWords(sr.betterThan, sr.of, { age: x.age || '24h', metric: x.metric || 'views', platform: p })
    : sr?.words || (r.status === 'done' && r.result?.words) || '';
  /* R46: a time is said in the time zone it was set up in; after he changes his time zone, every line says so where it names it */
  /* R49: a day of the week is not pinned (xpTrait): after a change of time zone its days are his days now, and every line says the
   * zone he has now (its saved words named the one he had); the note says the reading and its baseline were from the zone before */
  const zNow = zoneOf(doc), dayMoved = !!tr?.f?.time && !tr.f.pin && !!tr.madeIn && tr.madeIn !== zNow;
  const zoneNote = tr?.zone && tr.zone !== zNow ? `The times are in ${zw(tr.zone)} time, your time zone when you created it (it is ${zw(zNow)} now).`
    : dayMoved ? `Its days are your days now, in ${zw(zNow)} time. RICHARD read which day your earlier uploads went out in ${zw(tr.madeIn)} time, your time zone when you created it, and chose its baseline then.` : '';
  const zs = (w) => dayMoved ? String(w).split(`${zw(tr.madeIn)} time`).join(`${zw(zNow)} time`) : zoneNote ? String(w).split(`${zw(tr.zone)} time`).join(`${zw(tr.zone)} time, your time zone when you set it up`) : String(w);
  const resultValue = x.result?.value ?? (r.status === 'done' ? r.result?.value : null);
  const caveats = res && !/^No result/.test(res) && resultValue != null && x.status !== 'dropped' ? resultCaveats(doc, x, v, p, tr, now) : [];
  /* R49: another experiment still going on the same Short (experimentsOnShort, the rule Create experiment refuses by) */
  const clash = !fixed && !cannot && XP_GOING.includes(status) && v ? experimentsOnShort(doc, v.id, { except: x.id, now }) : [];
  const clashWords = clash.length ? `“${outTitle(v)}” also carries ${clash.length === 1 ? 'another experiment' : `${clash.length} other experiments`}: ${clash.map(o => `“${ideaWords(o.hypothesis)}”`).join('; ')}. One Short tests one change: if both changes go out on it, its numbers cannot tell them apart and neither gets a result. Drop one, or move one to your next Short.` : '';
  /* L6 (Wave 6): one sentence pattern per status, the same in Live, Overview and the activity list (xpStatusWords) */
  const T = v ? `“${outTitle(v)}”` : 'its Short';
  const words = x.status === 'dropped' ? (v ? `Dropped. Nothing on ${T} changed.` : 'Dropped. Nothing on any video changed.')
    : cannot ? `Can't run: ${made.why || r.why || 'the change can no longer be made on its Short'}. Drop it, or try the same idea on your next Short.`
    : res ? `${xpDoneWords(T, res)}${!/^No result/.test(res) && caveats.length ? ` It may come from the change, or from something else: ${caveats.join('; and ')}.` : ''}` : r.words;
  /* R48: which Shorts the baseline is (baselineWho, inside baselineLine): how many, the trait they share when none has the tested one,
   * and their lengths; never "similar" */
  const b = x.baseline || {}, metric = x.metric || 'views', info = metricAbout(p, metric);
  const changeName = tr ? tr.f.thing : (XP_FIELD_WORDS[x.change?.field] || x.change?.field || 'change');
  /* L6: the status sentence alone (no caveats, no second sentence): for a line that names only where it stands (Overview, the
   * activity list) */
  const statusWords = x.status === 'dropped' || cannot || res ? words.split(' It may come from the change')[0].replace(/ Drop it, or try the same idea on your next Short\.$/, '')
    : status === 'planned' ? (v ? `Planned for ${T}.` : x.videoId ? r.words : XP_NEXT_WORDS)
    : (status === 'running' || status === 'waiting') && v && r.dueAt ? dueWords(doc, T, x.age || '24h', r.dueAt) : r.words;
  return { status, chip: XP_CHIPS[status] || [status, 'idle'], words: zs(clashWords ? `${words} ${clashWords}` : words), statusWords: zs(statusWords), clashWords, clash: clash.map(o => o.id), detail: res && r.detail ? r.detail : '', platform: p, platformWords: PLATFORM_WORDS[p],
    made: { ...made, words: zs(made.words) }, how: zs(cannot || fixed ? '' : howToMake(doc, x, v, { platform: p, now })), caveats,
    /* the idea, said as an idea, with "may" */
    title: zs(ideaWords(x.hypothesis)), changeName,
    /* the Change line: what it changes ("The time of day your next Short goes out") and to what; never another Short's state */
    /* R49: once a Short is chosen, it is "this Short", not "your next Short" (Applies to names it) */
    changeWords: zs(`${tr ? (v ? tr.f.what.replace(/\byour next Short\b/, 'this Short') : tr.f.what).replace(/^./, (c) => c.toUpperCase()) : `The ${changeName}`}${x.change?.to ? `: ${x.change.to}` : ''}`) + (dayMoved ? `. ${zoneNote}` : ''),
    zone: tr?.zone || '', zoneNote,
    /* R47: "Try it on the next Short" (tryOnNext) is offered only when it can't run */
    canRetry: cannot,
    measureWords: `${info.label} ${atAge(x.age || '24h', metric, p)} on ${PLATFORM_WORDS[p]}`,
    baselineWords: baselineLine(doc, { baseline: b, platform: p, metric, age: x.age || '24h', trait: tr, forVideoId: x.videoId || null, now }),
    appliesWords: v ? `“${outTitle(v)}”` : x.videoId ? 'a video that is no longer in the workspace' : 'your next Short (not chosen yet)' };
}

/** L6 (Wave 6): where an experiment stands, in the one sentence pattern per status (experimentView statusWords): "Planned for
 *  “Title”." / "Planned for your next Short (not chosen yet)." / "“Title” is out. Its 24-hour numbers are due Thu, Dec 12, 6:00 PM,
 *  US Central (Chicago) time." / "Done: “Title” did better than 4 of the 5 Shorts it was compared with at 24 hours (n = 5; small
 *  sample)." / "Dropped. Nothing on “Title” changed." For Overview and the activity list, so they say what Live says. Pure. */
export function xpStatusWords(doc, x, { now = Date.now() } = {}) { return x ? experimentView(doc, x, { now }).statusWords : ''; }
/** Whether the change was made on its Short, from what the Short really is now (traitNow): {state 'made' | 'not_made' | 'cannot' |
 *  'waiting' | 'none' | '', words, why (for 'cannot': the plain reason)}. '' = an experiment saved without a driver (nothing to
 *  check). R46: a target length is a plan, never "made"; a posting time can still be made on a private upload with no release time,
 *  and the words say how (howToMake). */
function madeOf(doc, x, v, p, now) {
  const tr = xpTrait(x);
  if (x.status === 'dropped') return { state: 'none', words: 'Dropped: nothing on any video changed.' };
  if (!x.videoId) return { state: 'waiting', words: 'Not made yet: no Short is chosen for it.' };
  if (!v) return { state: 'none', words: 'Its Short is no longer in the workspace.' };
  if (!tr) return { state: '', words: '' };
  const t = traitNow(doc, v, tr.feature, { platform: p, now, zone: tr.zone }), T = `“${outTitle(v)}”`, line = tr.feature === 'hook' && hookOf(v) ? ` (“${hookOf(v)}”)` : '', P = PLATFORM_NAMES[p] || p;
  /* R49: the trait it has now was already there before the experiment was given this Short (hadBefore): never "Made", never credited.
   * Out or fixed with it: the change can no longer be made, so it can't run. Not yet: the take to put the change in is named
   * (shell.js draftTarget, the take Live's "Draft it in Studio" and Studio's box name too). */
  const pre = t.known && t.key === tr.key ? hadBefore(doc, x, v, tr) : null;
  if (pre) {
    const W = cap1(pre.words);
    if (t.out || t.fixed) { const why = `${W}, and it ${t.out ? `went out on ${P}` : `is already uploaded or scheduled on ${P}`} like that, so it never carried the change`;
      return { state: 'cannot', pre: true, why, words: `Not made: ${why}. No result is credited to it.` }; }
    const field = tr.feature === 'cover' ? 'cover' : 'hook', carrier = carrierOf(x, v, tr), D = tr.feature === 'length' ? null : draftTarget(v, field, tr, carrier), other = D?.take && !D.has ? D.take : null;
    const next = carrier ? ` Take ${carrier.label} carries the change (${CARRIER_WHY}): approve take ${carrier.label} instead.` : other ? ` Put the change in take ${other.label} in Studio (Request changes), then approve take ${other.label}.` : tr.feature === 'length' ? ` Make a take that ${tr.f.plan(tr.key)} and approve it.` : ` Every take already ${tr.f.is(tr.key, false)}, so this Short cannot test the change: drop it, or try the idea on your next Short.`;
    return { state: 'not_made', pre: true, words: `Not made: ${pre.words}, so approving it does not test a change.${next}` };
  }
  if (t.out && t.key === tr.key) return { state: 'made', words: `Made: ${T} ${t.words}${line}.` };
  /* R47: it went out WITHOUT the change: the change can no longer happen, so it can't run (it said "Not made" here while its Result
   * said "Running ... due then"). The reason names the day or time it really went out: "went out on Friday, a weekday". */
  if (t.out && t.known) { const why = outWithout(doc, tr, t, T, line);
    return { state: 'cannot', why, words: `Not made: ${why}, so the change can no longer be made and no result is credited to it.` }; }
  if (t.out) return { state: 'not_made', words: `Not known: ${t.words}.` };
  if (t.known && t.key === tr.key && !t.planned) return { state: 'made', words: `Made${takeOf(v) ? ' in its approved take' : (v.variants || []).length ? ' in its takes' : tr.f.time ? ' (its release time)' : ''}: ${T} ${t.words}${line}.` };
  if (t.fixed) { const why = t.release === 'going' ? `${T} is on its way to ${P} to go public now, so its ${tr.f.thing} cannot change` : `${T} is already uploaded or scheduled on ${P}${t.known ? ` and ${t.words}` : ''}, so its ${tr.f.thing} cannot change now`;
    return { state: 'cannot', why, words: `Not made: ${why}.` }; }
  const how = howToMake(doc, x, v, { platform: p, now });
  return { state: 'waiting', words: `${t.known ? `Not made yet: ${T} ${t.words} now.` : `Not made yet: ${T}: ${t.words}.`}${how ? ` ${how}` : ''}` };
}
/* R47: how a Short that is out went out, for "Can't run": its real day or time for a posting-time change ("“Moon” went out on Friday,
 * a weekday (US Central (Chicago) time)"), else what it is ("“Moon” opened with a statement"). */
const cap1 = (w) => String(w || '').charAt(0).toUpperCase() + String(w || '').slice(1);
const clockOf = (p) => !p.minute ? hourWords(p.hour) : `${p.hour % 12 || 12}:${pad(p.minute)} ${p.hour < 12 ? 'am' : 'pm'}`;
function outWithout(doc, tr, t, T, line = '') {
  if (!tr.f.time || !t.at) return `${T} ${t.words}${line}`;
  const z = tr.zone || zoneOf(doc), p = partsIn(Date.parse(t.at), z);
  if (tr.feature === 'weekday') { const d = sessionDay(p);   // R48: its calendar day (dayOfWeek), the day the experiment checks
    return `${T} went out on ${DAY_NAMES[d]}, ${isWeekendDay(d) ? 'at the weekend' : 'a weekday'} (${zw(z)} time)`; }
  return `${T} went out at ${clockOf(p)}, ${bucket(bucketOf(p.hour)).at}, ${zw(z)} time)`;
}
/** R47: the next time a Short could go out WITH a posting-time change, from a moment on (at least an hour ahead), at the hour he chose
 *  if it fits the change, else the start of its block ({at (ISO), words ("Sat, 12 Dec, 6:00 pm, US Central (Chicago) time")}), or null
 *  when the change is not a time. For a day of the week it keeps his hour (6 pm if his hour is after midnight); for a time of day it
 *  keeps his day. Pure: Publishing offers it as a suggestion, and nothing is saved until he presses the button. */
export function nextTimeFor(doc, x, { from = Date.now(), hour = null, minute = 0 } = {}) {
  const tr = xpTrait(x); if (!tr?.f.time) return null;
  const z = tr.zone || zoneOf(doc), start = Number(from) + HOUR;
  const B = { morning: 9, midday: 12, evening: 18, night: 22 };
  let h = Number.isInteger(hour) ? hour : 18, mi = Number.isInteger(hour) ? (Number(minute) || 0) : 0;
  if (tr.feature === 'hour' && bucketOf(h) !== tr.key) { h = B[tr.key] ?? 18; mi = 0; }
  for (let i = 0; i < 15; i++) {
    const ymd = addDays(ymdIn(start, z), i), at = dayStartMs(ymd, z) + h * HOUR + mi * 60e3;
    if (at < start) continue;
    if (tr.f.key({ postedAt: new Date(at).toISOString() }, z) !== tr.key) continue;
    const iso = new Date(at).toISOString();
    return { at: iso, words: `${when(iso, { profile: { timezone: z } })}, ${zw(z)} time` };
  }
  return null;
}
/** R46: what Publishing says before he sends a Short that has an experiment still to run on that platform: [{id, title, words, kind
 *  ('ok' | 'warn'), verdict, choiceWords, suggest}]. "Planned experiment on this Short: ... Set its release time on a Saturday or Sunday
 *  (...) to make the change." Pure.
 *  R47: with the way he chose to send it (opts.action: 'publish' | 'schedule' | 'upload_private' | 'phone', and opts.publishAt), it also
 *  says what THAT choice does to the experiment, from the same rule the experiment card uses (the trait's own key at that moment):
 *  verdict 'carries' (it goes out with the change), 'defeats' (it goes out without it: the experiment can't run), 'later' (uploaded
 *  privately: the release time is still to be set), '' (no choice yet, or not about time); choiceWords says it; suggest is a time that
 *  carries the change (nextTimeFor), for a posting-time experiment that the choice does not carry. */
export function sendNotes(doc, videoId, platform = 'youtube', { now = Date.now(), action = '', publishAt = null } = {}) {
  const v = videoById(doc, videoId); if (!v) return [];
  return (doc?.experiments || []).filter(x => x.videoId === videoId && (x.platform || 'youtube') === platform && !['done', 'dropped'].includes(x.status)).map(x => {
    const xv = experimentView(doc, x, { now }); if (!XP_GOING.includes(xv.status) && xv.status !== 'cannot') return null;
    const tr = xpTrait(x), t = tr ? traitNow(doc, v, tr.feature, { platform, now, zone: tr.zone }) : null;
    const made = xv.made.state === 'made';
    const tail = xv.status === 'cannot' ? '' : !tr ? '' : xv.made.pre ? ' Sent like this, it carries no change, so the experiment cannot run.' : made ? (tr.f.time ? ' Keep the release time as it is, or the experiment has nothing to measure.' : ' Send the version that carries it.')
      : tr.f.time ? ' Sent to go public at another time, it says nothing about this idea.'
      : ` Sent as it is (it ${t?.words || 'does not have the change'}), its ${tr.f.thing} is fixed and the experiment cannot run.`;
    let verdict = '', choiceWords = '', suggest = null;
    if (tr?.f.time && xv.status !== 'cannot') {
      const z = tr.zone || zoneOf(doc), at = action === 'publish' ? now : (action === 'schedule' || action === 'phone') && publishAt ? Date.parse(publishAt) : NaN;
      const want = tr.f.plan(tr.key, z), how = tr.f.how(tr.key, z);
      if (Number.isFinite(at)) {
        const k = tr.f.key({ postedAt: new Date(at).toISOString() }, z), said = outWithout(doc, tr, { at: new Date(at).toISOString(), words: '' }, '', '').replace(/^ ?went out /, '');
        const goes = action === 'publish' ? `Publish now goes public ${said}` : action === 'phone' ? `Your reminder is ${said}` : `This release time is ${said}`;
        verdict = k === tr.key ? 'carries' : 'defeats';
        choiceWords = verdict === 'carries' ? `${goes}: it carries the planned change (${want}).`
          : `${goes}: the planned experiment needs it to ${want}, so sent like this the experiment can't run.`;
      } else if (action === 'upload_private' && platform === 'youtube') {
        verdict = 'later'; choiceWords = `Upload privately sets no release time: to run the experiment, ${lower(how)} later in YouTube Studio, or choose Schedule here.`;
      } else if (action === 'schedule') choiceWords = `Pick a release time that will ${want}.`;
      if (verdict !== 'carries' && platform === 'youtube') { const p0 = Number.isFinite(at) ? partsIn(at, z) : null; suggest = nextTimeFor(doc, x, { from: now, hour: p0 ? p0.hour : null, minute: p0 ? p0.minute : 0 }); }
    }
    const kind = xv.status === 'cannot' || verdict === 'defeats' ? 'warn' : made || verdict === 'carries' ? 'ok' : 'warn';
    return { id: x.id, title: xv.title, kind, status: xv.status, verdict, choiceWords, suggest, time: !!tr?.f.time,
      words: xv.status === 'cannot' ? `Experiment on this Short that can't run: ${xv.title}. ${xv.made.words}` : `Planned experiment on this Short: ${xv.title}. ${xv.made.words}${tail}${xv.clashWords ? ` ${xv.clashWords}` : ''}`, clash: xv.clash };
  }).filter(Boolean);
}
/** The experiments that apply to one Short, newest first, each with its view (experimentView): what Live, Studio and Research show. */
export function experimentsFor(doc, videoId, { now = Date.now(), dropped = false } = {}) {
  return (doc?.experiments || []).filter(x => x.videoId === videoId && (dropped || x.status !== 'dropped')).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map(x => ({ x, view: experimentView(doc, x, { now }) }));
}
/** R45, close the loop on a drafted change he confirmed ("I made this change"): what changed, when, and the Short's numbers before and
 *  after, ONE answer for Live's Short detail, Studio and RICHARD. [{id, platform, field, from, to, at, words ("Title changed on Dec 11:
 *  “A” → “B”"), before: {age, value, takenAt, words} | null, after: {...} | null, afterWords}], newest first. A number taken before the
 *  change cannot show it; with no snapshot since, it says so and fills nothing in. */
export function editsFor(doc, videoId, { now = Date.now() } = {}) {
  const v = videoById(doc, videoId); if (!v) return [];
  const FW = { title: 'Title', description: 'Description', cover: 'Cover text' };
  return (doc.metaEdits || []).filter(m => m.videoId === videoId && m.status === 'confirmed').sort((a, b) => (a.at < b.at ? 1 : -1)).map(m => {
    const t = Date.parse(m.at), P = PLATFORM_NAMES[m.platform] || m.platform;
    const snaps = COMPARE_AGES.map(age => numberAt(doc, v, { platform: m.platform, age, metric: 'views', now })).filter(r => r.state === 'ok' && r.takenAt);
    const before = snaps.filter(r => Date.parse(r.takenAt) <= t).pop() || null, after = snaps.find(r => Date.parse(r.takenAt) > t) || null;
    const said = (r) => r ? { age: r.age, value: r.value, takenAt: r.takenAt, words: `${fmtValue(r.value)} views ${atAge(r.age, 'views', m.platform)} (taken ${dayWords(ymdIn(r.takenAt, zoneOf(doc)))})` } : null;
    const lastDue = snaps.length ? Date.parse(snaps[snaps.length - 1].dueAt || 0) : 0;
    const afterWords = after ? `After: ${said(after).words}.` : lastDue && lastDue <= t
      ? `After: no snapshot since. Tubeline's snapshots are taken 1 hour, 24 hours and 7 days after a Short goes out, so a change made later shows only in the channel's 28-day numbers.`
      : 'After: no snapshot since the change yet.';
    return { id: m.id, videoId, experimentId: m.experimentId || '', platform: m.platform, field: m.field, from: m.from, to: m.to, at: m.at, demo: !!m.demo,
      words: `${FW[m.field] || m.field} changed on ${P} on ${dayWords(ymdIn(m.at, zoneOf(doc)))}: “${m.from || '(none)'}” → “${m.to || '(none)'}”`,
      before: said(before), after: said(after), beforeWords: before ? `Before: ${said(before).words}.` : 'Before: no snapshot before the change.', afterWords };
  });
}
/** R46: every change he confirmed ("I made this change"), newest first, each as editsFor says it plus the Short's title now
 *  (titleNow): Live lists them, so a confirmed edit never disappears from Live. */
export function editsAll(doc, { now = Date.now() } = {}) {
  const ids = [...new Set((doc?.metaEdits || []).filter(m => m.status === 'confirmed').map(m => m.videoId))];
  return ids.flatMap(id => editsFor(doc, id, { now }).map(e => ({ ...e, titleNow: titleNow(doc, videoById(doc, id)) }))).sort((a, b) => (a.at < b.at ? 1 : -1));
}
/** The title a Short carries on YouTube now: the newest title change he confirmed there, else the title it went out with
 *  (shell.js outTitle). ONE answer for Live, Studio and Overview once a title edit is confirmed. */
export function titleNow(doc, v) {
  if (!v) return '';
  const m = (doc?.metaEdits || []).filter(x => x.videoId === v.id && x.platform === 'youtube' && x.field === 'title' && x.status === 'confirmed' && String(x.to || '').trim()).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  return m ? String(m.to).trim() : outTitle(v);
}
/** The newest experiment with a result (done), or null: Overview's "Newest result". */
export function newestResult(doc, { now = Date.now() } = {}) {
  const list = (doc?.experiments || []).map(x => ({ x, view: experimentView(doc, x, { now }) })).filter(o => o.view.status === 'done');
  return list.sort((a, b) => ((a.x.result?.at || a.x.updatedAt) < (b.x.result?.at || b.x.updatedAt) ? 1 : -1))[0] || null;
}

/* ---------- freshness: ONE function for every screen ---------- */
const busyDocs = new WeakSet(), busyFns = new Set(), STATE = new WeakMap();
/** Listen for a refresh starting or ending (busy true/false); returns a function that stops listening. */
export function onBusy(fn) { busyFns.add(fn); return () => busyFns.delete(fn); }
const emitBusy = (busy) => { for (const fn of busyFns) { try { fn(busy); } catch (e) { console.error(e); } } };
/** R49: the short state words every chip shows (Live's header, the top bar, Overview, RICHARD): ONE list. */
export const FRESH_LABELS = Object.freeze({ ok: 'Up to date', stale: 'Out of date', held: 'Not refreshing', failed: 'Refresh failed', pending: 'Refreshing…' });
/** How fresh the Live numbers are: {state: 'ok' | 'stale' | 'held' | 'failed' | 'pending', words, kind (chip colour), reason, busy, lastOkAt,
 *  lastTryAt, problem, hold (shell.js numbersHold), coveredFrom, coveredTo, coveredWords, platform, platformWords, source,
 *  sourceWords, demo, sentence}. */
export function freshness(doc, { now = Date.now() } = {}) {
  const L = doc?.live || {}, snap = channelSnapshot(doc), h = numbersHold(doc, snap), prob = problemOn(doc, { now });
  const lastOkAt = L.lastOkAt || null, okMs = Date.parse(lastOkAt || ''), stale = !Number.isFinite(okMs) || now - okMs > STALE_AFTER_MS;
  let state, words, reason = '';
  if (h) { state = 'held'; reason = h.words; words = `Not refreshing: ${inSentence(h.words)}`; }
  /* the hold is over (connected again) but the refresh that follows has not run yet: never "Not refreshing" for a cause that is gone */
  /* R49: the cause is gone and the refresh runs at once ('pending', "Refreshing…"): never "Out of date" for that. Out of date is said
   * only when there has been no successful refresh for more than a day (STALE_AFTER_MS), the rule Live states, whatever else is so */
  else if (L.status === 'held') { state = stale ? 'stale' : 'pending'; reason = 'Connected again: the numbers refresh at the next check'; words = 'Connected again: refreshing at the next check'; }
  /* R45: the failure was a demo problem he has since put back: never "Refresh failed" for a cause that is gone (the engine refreshes
   * at once: putBack, the next load, or the store change). R47: the daily allowance started again by itself at its reset. */
  else if (L.status === 'failed' && failureGoneWhy(doc, { now })) {
    state = stale ? 'stale' : 'pending';
    if (failureGoneWhy(doc, { now }) === 'allowance_back') { const a = allowanceReset(doc, { now }); reason = `${a.backWords}: the numbers refresh at the next check`; words = 'Daily allowance back: refreshing at the next check'; }
    else { reason = 'The problem was put back: the numbers refresh at the next check'; words = 'Put back: refreshing at the next check'; }
  }
  else if (L.status === 'failed') {
    /* R47: a daily-allowance failure is said from allowanceReset now (its next reset, in his time zone as it is now), never from the
     * words stored when it failed */
    const why = failedFrom(L)?.name === 'allowance_used' && doc?.mode === MODE.DEMO ? allowanceReset(doc, { now }).reason : L.error;
    state = 'failed'; reason = why; words = `Refresh failed: ${inSentence(why || 'no reason was given')}`;
  }
  else if (stale) { state = 'stale'; words = lastOkAt ? 'Out of date: no successful refresh for more than a day' : 'Not refreshed yet'; }
  else { state = 'ok'; words = 'Up to date'; }
  const source = snap?.source || (doc?.mode === MODE.DEMO ? 'demo' : ''), platform = snap?.platform || '';
  const coveredWords = snap?.from ? `${dayWords(snap.from)} to ${dayWords(snap.to)}` : '';
  const sentence = [SOURCE_WORDS[source] || '', PLATFORM_WORDS[platform] || '', coveredWords ? `last 28 days (${coveredWords})` : '', `last successful refresh ${relTime(lastOkAt, doc)}`].filter(Boolean).join(' · ');
  /* R47: how often it refreshes, when it counts as out of date, and YouTube's own delay, said where the dates are (not only in a
   * closed note) */
  const staleAt = Number.isFinite(okMs) ? new Date(okMs + STALE_AFTER_MS).toISOString() : null;
  const ruleWords = `${doc?.mode === MODE.DEMO ? 'The demo re-reads its numbers' : 'Tubeline refreshes your numbers'} when Live opens and every ${REFRESH_EVERY_MS / 60e3} minutes while the workspace is open on screen (never while it is closed). With no successful refresh for more than a day they show as out of date${staleAt && state === 'ok' ? `: that would be after ${when(staleAt, doc)}` : ''}.`;
  const lagWords = doc?.mode === MODE.DEMO ? `${coveredWords ? `The sample's last 28 days run ${coveredWords}, made up for those dates. ` : ''}In the live workspace, YouTube's day rows arrive 2 to 3 days late, so its last 28 days would end 2 to 3 days before today.`
    : `YouTube's day rows arrive 2 to 3 days late, so the newest days are not in yet${coveredWords ? ` (the last 28 days here run ${coveredWords})` : ''}.`;
  return { state, words, kind: state === 'ok' ? 'ok' : state === 'failed' ? 'bad' : state === 'pending' ? 'info' : 'warn', label: FRESH_LABELS[state], reason, stale, busy: busyDocs.has(doc), lastOkAt, lastTryAt: L.lastTryAt || null, problem: prob,
    hold: h, coveredFrom: snap?.from || '', coveredTo: snap?.to || '', coveredWords, platform, platformWords: PLATFORM_WORDS[platform] || '', source, sourceWords: SOURCE_WORDS[source] || '',
    demo: source === 'demo' || doc?.mode === MODE.DEMO, sentence, staleAt, ruleWords, lagWords, detail: ruleWords };
}

/** R46: how long "Refreshed just now" stays under Refresh now after a successful refresh: exactly as long as shell.js relTime
 *  calls that moment "just now" (45 seconds), then the line clears, so it never says "just now" beside "1 minute ago". */
export const REFRESHED_LINE_MS = 45e3;
/** R46: the line under Live's "Refresh now", ONE rule for every refresh (his press, a refresh started from Settings, opening Live,
 *  the 5-minute timer): read from the workspace's refresh state (freshness) every time it is drawn, never kept from an earlier
 *  press. So it can never say "Not refreshing: YouTube sign-in expired" after he reconnected, or "just now" once that has aged.
 *  {kind: 'busy' | 'ok' | 'bad' | '', words, at (the successful refresh's time, for a ticking "just now"), until (ms: redraw then)}.
 *  busy: the page's own busy flag (onBusy), else the engine's. Pure: nothing is saved. */
export function refreshLine(doc, { now = Date.now(), busy } = {}) {
  const F = freshness(doc, { now });
  if (busy ?? F.busy) return { kind: 'busy', words: 'Refreshing the demo numbers…', at: null, until: null };
  if (F.state === 'held' || F.state === 'failed') return { kind: 'bad', words: `${String(F.words).replace(/\.$/, '')}.`, at: null, until: null };
  const ok = Date.parse(F.lastOkAt || '');
  if (F.state === 'ok' && Number.isFinite(ok) && now - ok < REFRESHED_LINE_MS) return { kind: 'ok', words: 'Refreshed just now.', at: F.lastOkAt, until: ok + REFRESHED_LINE_MS };
  return { kind: '', words: '', at: null, until: null };   // "Connected again…", "Out of date…": the state chip and the note below say it
}

/* ---------- the demo refresh ---------- */
/** R45: the last refresh failed only because of a demo problem that is no longer being tried (he put it back): the next refresh
 *  would work. ONE answer for freshness() and for the engine, which then refreshes at once. */
export function failureGone(doc, { now = Date.now() } = {}) { return !!failureGoneWhy(doc, { now }); }
/* R47: which problem the stored failure came from ('' when none): the allowance one by its lead words, whatever reset it named */
const failedFrom = (L) => Object.values(PROBLEMS).find(p => p.result === 'failed' && (p.name === 'allowance_used' ? String(L.error || '').startsWith(ALLOWANCE_LEAD) : p.reason === L.error)) || null;
/** R47: why the stored failure is over ('' = it is not): 'put_back' (he put the problem back) or 'allowance_back' (the daily allowance
 *  started again at its reset, allowanceReset). ONE answer for freshness() and the engine, which then refreshes at once. */
export function failureGoneWhy(doc, { now = Date.now() } = {}) {
  const L = doc?.live || {}; if (L.status !== 'failed' || doc?.mode !== MODE.DEMO) return '';
  const from = failedFrom(L); if (!from || problemOn(doc, { now }) === from.name || !planRefresh(doc, { now })?.ok) return '';
  return from.name === 'allowance_used' && doc.live.problem === 'allowance_used' ? 'allowance_back' : 'put_back';
}
/** What a refresh would do right now (pure): {ok: true} | {ok: false, error} | {status: 'held', error} | null (live mode: not switched on). */
export function planRefresh(doc, { now = Date.now() } = {}) {
  if (!doc || doc.mode !== MODE.DEMO) return null;
  const h = numbersHold(doc); if (h) return { status: 'held', error: h.words, keep: stillRefreshing(doc, h.provider || 'youtube') };   // a sign-in problem is the connection's (shell.js numbersHold)
  const p = PROBLEMS[problemOn(doc, { now })];
  if (p && p.result !== 'connection') { const why = problemReason(doc, p.name, { now }), keep = stillRefreshing(doc, 'youtube'); return p.result === 'held' ? { status: 'held', error: why, keep } : { ok: false, error: why, keep }; }
  return { ok: true };
}
/* R49: while YouTube's numbers cannot refresh (its sign-in, its daily allowance, YouTube not answering: every demo problem is
 * YouTube's), the platforms that still can: TikTok, when it is connected and has account totals to re-read. [] otherwise. */
function stillRefreshing(doc, cause) {
  if (cause !== 'youtube' || doc?.connections?.tiktok?.status !== CONN.OK) return [];
  return (doc.analytics || []).some(a => a.platform === 'tiktok' && a.kind === 'account') ? ['tiktok'] : [];
}
/** R49: a platform whose numbers keep their own refresh while the Live state is not refreshing (YouTube held or failed): TikTok's
 *  account totals. {platform, platformWords, connected, lastOkAt, words} or null when there is nothing to say (Live is up to date, or
 *  TikTok is not connected or has no totals). The words are only what the record shows (when its totals were last re-read). Pure. */
export function otherFreshness(doc, { now = Date.now() } = {}) {
  const st = doc?.live?.status; if (!doc || doc.mode !== MODE.DEMO || !['held', 'failed'].includes(st)) return null;
  const a = accountTotals(doc, 'tiktok'), connected = doc?.connections?.tiktok?.status === CONN.OK;
  if (!a || !connected) return null;
  const ms = Date.parse(a.fetchedAt || ''), fresh = Number.isFinite(ms) && now - ms <= STALE_AFTER_MS;
  return { platform: 'tiktok', platformWords: PLATFORM_WORDS.tiktok, connected, lastOkAt: a.fetchedAt || null, fresh,
    words: `TikTok is still connected: its account totals (followers and likes) were last refreshed ${relTime(a.fetchedAt, doc)}${fresh ? '' : ', more than a day ago'}. The problem is on YouTube's side only.` };
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const doneWords = (live) => live.status === 'ok' ? 'Refreshed just now' : live.status === 'held' ? `Not refreshing: ${inSentence(live.error)}` : `Refresh failed: ${inSentence(live.error)}`;
const runSeq = (store) => STATE.get(store)?.seq || 0;
async function runRefresh(store, actor, { delayMs, after = null } = {}) {
  const st = STATE.get(store) || {}; STATE.set(store, st);
  /* R45: "Try it" and "Put it back" must show their own effect (after = the run count before they changed anything): a refresh that
   * started after the change is theirs; one that started before is waited for, then they refresh again. It used to hand back the
   * running one, whose result could be from before the change. */
  if (st.busy && (after == null || st.seq > after)) return st.busy;
  while (st.busy) { try { await st.busy; } catch { /* its own caller reports it */ } if (after != null && st.busy && st.seq > after) return st.busy; }
  st.seq = (st.seq || 0) + 1;
  const d0 = store.get();
  if (!d0) return { ok: false, status: '', words: 'The workspace is not loaded yet.' };
  if (d0.mode !== MODE.DEMO) return { ok: false, status: d0.live?.status || '', words: 'In the live workspace, Tubeline reads your numbers from YouTube and TikTok. That is not switched on yet, so nothing was refreshed.' };
  st.busy = (async () => {
    busyDocs.add(d0); emitBusy(true);
    try {
      await sleep(delayMs ?? 800 + Math.random() * 700);   // 0.8 to 1.5 s: the demo re-reads its own numbers
      /* he reconnected YouTube in Settings while the sign-in problem was on: that problem is over (the connection says so) */
      const d1 = store.get(); if (d1?.live?.problem === 'signin_expired' && !problemOn(d1)) store.ACTIONS.setLiveProblem(null, 'system');
      const plan = planRefresh(store.get()); if (!plan) return { ok: false, status: '', words: 'Nothing was refreshed.' };
      /* R49: YouTube cannot refresh, but TikTok is connected: its account totals are re-read all the same (only those snapshots are
       * handed over; the store keeps the last successful refresh time as YouTube's) */
      const at = new Date().toISOString(), keep = !plan.ok && plan.keep?.length ? (store.get().analytics || []).filter(a => plan.keep.includes(a.platform) && a.kind === 'account' && a.source === 'demo').map(a => ({ ...a, fetchedAt: at })) : null;
      const live = store.ACTIONS.refreshLive({ ok: plan.ok, error: plan.error, status: plan.status, at, ...(keep?.length ? { snapshots: keep } : {}) }, actor);
      settleExperiments(store);
      return { ok: live.status === 'ok', status: live.status, words: doneWords(live), live };
    } finally { busyDocs.delete(d0); st.busy = null; emitBusy(false); }
  })();
  return st.busy;
}
let engineStore = null;
const storeOr = (s) => s || engineStore;
/** The engine's refresh (every 5 minutes, when Live opens): adds an activity line only when the state changes. */
export function refreshTick(store, opts) { return runRefresh(storeOr(store), 'system', opts); }
/** The owner pressed "Refresh now": busy for 0.8 to 1.5 s, then {ok, status, words: "Refreshed just now" or the plain reason}. */
export function refreshNow(store, opts) { return runRefresh(storeOr(store), 'owner', opts); }
const args = (a, b) => typeof a === 'string' || a == null ? [a, storeOr(b)] : [b, storeOr(a)];
/** "Try a problem (demo)": records it (one at a time) and refreshes so its effect shows. Returns {ok, words}. */
export async function tryProblem(a, b, opts) {
  const [name, store] = args(a, b), p = PROBLEMS[problemName(name)];
  if (!p) return { ok: false, words: 'There is no such problem to try.' };
  const d = store.get(), yt = d?.connections?.youtube || {}, mark = runSeq(store);
  if (p.result === 'connection' && problemOn(d) !== p.name && yt.status !== CONN.OK) return { ok: false, words: yt.status === CONN.EXPIRED ? 'Your YouTube sign-in has already expired: reconnect it in Settings, Connections.' : 'YouTube is not connected now, so there is no sign-in to expire.' };
  /* one problem at a time: trying another one first puts the sign-in back, if that was the one on */
  if (problemOn(d) === 'signin_expired' && p.name !== 'signin_expired') store.ACTIONS.setConnection('youtube', { status: CONN.OK, error: '' }, 'system');
  /* R47: the daily allowance he tried earlier has started again by itself (allowanceReset), but the workspace still names it: trying
   * it again is a new try, with its own activity line, so its reset is the next midnight Pacific time from now */
  const again = p.name === 'allowance_used' && d?.live?.problem === p.name && problemOn(d) !== p.name;
  const why = store.ACTIONS.setLiveProblem(p.name, 'owner'); if (why) return { ok: false, words: why };
  if (again) store.ACTIONS.logAudit('owner', 'analytics.problem', 'channel', 'Tried a problem on Live (demo): the daily allowance used up', '#/live');
  if (p.result === 'connection' && store.get().connections.youtube.status !== CONN.EXPIRED) store.ACTIONS.setConnection('youtube', { status: CONN.EXPIRED, error: SIGNIN_TRIED }, 'system');
  return runRefresh(store, 'system', { ...opts, after: mark });
}
/** "Put it back": removes ONLY the named problem (refused when that one is not on), then refreshes. Returns {ok, words}. */
export async function putBack(a, b, opts) {
  const [name, store] = args(a, b), p = PROBLEMS[problemName(name)], d = store.get(), mark = runSeq(store);
  if (!p) return { ok: false, words: 'There is no such problem.' };
  if (problemOn(d) !== p.name) return { ok: false, words: `“${p.label}” is not being tried, so there is nothing to put back.` };
  const why = store.ACTIONS.setLiveProblem(null, 'owner'); if (why) return { ok: false, words: why };
  if (p.result === 'connection') store.ACTIONS.setConnection('youtube', { status: CONN.OK, error: '' }, 'system');   // the sign-in is as it was
  /* both problems put back the same way: the problem goes, and the numbers refresh at once */
  return runRefresh(store, 'system', { ...opts, after: mark });
}
/** Called once by app.js after the store loads: refreshes when the workspace and Live open and every 5 minutes while visible. */
export function startLiveEngine(store) {
  if (!store || engineStore === store) return; engineStore = store;
  const visible = () => document.visibilityState === 'visible', onLive = () => /^#\/live(?:[/?]|$)/.test(location.hash);
  const since = () => Date.now() - (Date.parse(store.get()?.live?.lastTryAt || '') || 0);
  /* a hold that is over (he connected again), or a failure whose demo problem he put back, is refreshed at once (also on a reload),
   * not at the next 5 minutes */
  const cleared = () => { const d = store.get(); return (d?.live?.status === 'held' && !!planRefresh(d) && !numbersHold(d)) || failureGone(d); };
  const kick = (gap) => { if (!visible() || !store.get()) return; settleExperiments(store); if (since() >= gap || cleared()) refreshTick(store); };
  kick(onLive() ? 60e3 : REFRESH_EVERY_MS);
  store.subscribe?.((d, why) => { if (((why === 'connection' && d?.connections?.youtube?.status === CONN.OK) || why === 'live') && visible() && cleared()) refreshTick(store); });
  addEventListener('hashchange', () => { if (onLive()) kick(60e3); });
  document.addEventListener('visibilitychange', () => kick(REFRESH_EVERY_MS));
  /* R46: checked every 15 seconds, so a timed refresh lands 5 minutes (at most 5 minutes 15 seconds) after the last try; it was a
   * 1-minute check, so up to 6 minutes. A timed refresh that changes nothing adds no Activity line (store.refreshLive), so the
   * proof it ran is "Last successful refresh" moving. */
  setInterval(() => kick(REFRESH_EVERY_MS), 15e3);
}

/* ---------- self check (a scratch copy of the workspace: never the real one) ---------- */
/** Runs every function on a scratch store (a second store.js instance with a fake adapter that saves nothing). {ok, pass, fail}. */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const S = await import('./store.js?live-selfcheck');
    const zone = browserZone(), base = demoWorkspace(); base.setup.done = true; base.profile.timezone = zone;
    await S.load({ mode: 'live', liveAdapter: { load: async () => JSON.parse(JSON.stringify(base)), save: async () => {} } }); S.get().mode = 'demo';
    const api = { get: S.get, ACTIONS: S.ACTIONS }, D = () => S.get(), J = (x) => JSON.stringify(x), clone = () => JSON.parse(J(D()));
    const ok0rows = (d) => equalAge(d, { platform: 'youtube', age: '24h' }).rows.filter(r => r.state === 'ok');

    /* 1. the 7-day window: ONE rule, the publish day plus the next 6 days in the owner's time zone */
    { const a = sevenDayWindow('2026-11-25T17:00:00-06:00', 'America/Chicago'), b = sevenDayWindow('2026-11-26T03:30:00Z', 'America/Chicago'), c = sevenDayWindow('2026-11-26T03:30:00Z', 'Asia/Tokyo');
      const dst = sevenDayWindow('2026-03-08T12:00:00-05:00', 'America/Chicago');
      ok(a.from === '2026-11-25' && a.to === '2026-12-01' && a.days === 7, `7-day window: a video published Nov 25 covers Nov 25 to Dec 1 (${a.from} to ${a.to}, "${a.words}")`);
      ok(b.from === '2026-11-25' && b.to === '2026-12-01' && c.from === '2026-11-26' && c.to === '2026-12-02', `7-day window: the day is the owner's (9:30 pm in Chicago is Nov 25; the same moment in Tokyo is Nov 26): ${b.from}, ${c.from}`);
      ok(dst.from === '2026-03-08' && dst.startsAt === '2026-03-08T06:00:00.000Z' && dst.endsAt === '2026-03-15T05:00:00.000Z', `7-day window: a change of clocks inside the window keeps whole calendar days (${dst.startsAt} to ${dst.endsAt})`);
      const a7 = D().analytics.filter(s => s.kind === 'days' && s.age === '7d'), bad = a7.filter(s => { const v = D().videos.find(x => x.id === s.videoId), w = sevenDayWindow(v.publishedAt, zone); return s.from !== w.from || s.to !== w.to; });
      ok(a7.length >= 8 && !bad.length, `7-day window: every demo 7-day Analytics snapshot covers exactly sevenDayWindow (${a7.length} checked${bad.length ? `; off: ${bad.map(s => `${s.id} ${s.from}..${s.to}`).join(', ')}` : ''})`); }

    /* 2. a missed snapshot is never filled in; still collecting is never a number */
    { const before = J(D()), e1 = equalAge(D(), { platform: 'youtube', age: '1h' }), d8 = e1.rows.find(r => r.videoId === 'vid_d8');
      const others = e1.rows.filter(r => r.videoId !== 'vid_d8' && r.state === 'ok').map(r => r.value).sort((x, y) => x - y);
      ok(d8 && d8.state === 'missing' && d8.value === null && d8.why === MISSED_PC_OFF && e1.n === others.length && e1.middle === Math.round(median(others)) && e1.rows.length === e1.n + 1,
        `missed snapshot: vid_d8's first hour stays missing ("${d8?.why}"), n = ${e1.n} leaves it out, the middle is from the others only`);
      ok(J(D().analytics.find(s => s.id === 'an_d8_1h')?.metrics) === '{}' && J(D()) === before, 'missed snapshot: its stored numbers stay empty and comparing changes nothing in the workspace');
      const e7 = equalAge(D(), { platform: 'youtube', age: '7d' }), col = e7.rows.filter(r => r.state === 'collecting').map(r => r.videoId).sort();
      ok(J(col) === J(['vid_d16', 'vid_d2']) && e7.rows.filter(r => r.state === 'collecting').every(r => r.value === null && /^Still collecting/.test(r.why)) && e7.collecting === 2,
        `still collecting: videos younger than 7 days have no 7-day number (${col.join(', ')})`);
      const a7 = equalAge(D(), { platform: 'youtube', age: '7d', metric: 'avgViewPct' }), a24 = equalAge(D(), { platform: 'youtube', age: '24h', metric: 'avgViewPct' });
      ok(a7.n >= 8 && a24.n === 0 && a24.rows.every(r => r.state === 'unavailable' && r.why === DAYS_ONLY), `average percentage viewed: a 7-day number from day rows (n = ${a7.n}); none at 24 hours ("${DAYS_ONLY}")`); }

    /* 3. too few to compare: shown anyway */
    { const o = equalAge(D(), { platform: 'youtube', age: '24h', band: 'over-60' }), t = equalAge(D(), { platform: 'tiktok', age: '24h', band: 'under-30' });
      ok(o.n === 2 && o.tooFew && o.rows.length === 2 && /^Too few to compare \(n = 2\)$/.test(o.words), `too few: over 60 seconds on YouTube has n = 2 and says "${o.words}", with both videos listed`);
      ok(t.tooFew && t.rows.length === 3 && t.n === 2, `too few: TikTok under 30 seconds lists 3 posts, counts 2 (n = ${t.n})`);
      const full = equalAge(D(), { platform: 'youtube', age: '24h' });
      ok(!full.tooFew && full.n === 12 && full.low <= full.middle && full.middle <= full.high && /^Middle .+ \(n = 12\)$/.test(full.words), `spread: "${full.words}"`);
      /* R45: "went out X to Y" is the days the counted Shorts went out, never a snapshot's date */
      const pubDay = (id) => ymdIn(outOn(D(), D().videos.find(v => v.id === id), 'youtube').at, zone), e7 = equalAge(D(), { platform: 'youtube', age: '7d' });
      const lastOk7 = e7.rows.filter(r => r.state === 'ok').map(r => ymdIn(r.postedAt, zone)).sort().pop(), tk7 = equalAge(D(), { platform: 'tiktok', age: '7d' });
      const tkLast = tk7.rows.filter(r => r.state === 'ok').map(r => ymdIn(r.postedAt, zone)).sort().pop();
      ok(full.coveredTo === pubDay('vid_d16') && e7.coveredTo === lastOk7 && tk7.coveredTo === tkLast && full.wentOutWords.startsWith('went out '),
        `R45 went out: 24 hours ends on the newest Short's day (${full.coveredTo}), 7 days on the newest counted one (${e7.coveredTo}), TikTok 7 days on its newest counted post (${tk7.coveredTo})`); }

    /* 4. a TikTok post that is "Only you" has no numbers */
    { const t = equalAge(D(), { platform: 'tiktok', age: '24h' }), p = t.rows.find(r => r.videoId === 'vid_d14'), vel = velocity(D(), 'vid_d14', 'tiktok');
      const c = clone(); for (const s of c.analytics) if (s.videoId === 'vid_d14' && s.platform === 'tiktok') { s.missing = false; s.missingWhy = ''; s.metrics = { views: 999 }; }
      const forced = numberAt(c, 'vid_d14', { platform: 'tiktok', age: '24h' });
      ok(p && p.state === 'private' && p.value === null && p.why === TIKTOK_PRIVATE_WHY && vel.value === null && forced.value === null && forced.state === 'private',
        `TikTok "Only you": no numbers, even if a number were stored ("${p?.why}")`); }

    /* 5. YouTube and TikTok are never added together without the note */
    { const all = equalAge(D(), { platform: 'all', age: '24h' }), s = addPlatforms(D(), 'vid_d1', { age: '24h' }), q = addPlatforms(D(), 'vid_d14', { age: '24h' }), yt = equalAge(D(), { platform: 'youtube', age: '24h' });
      ok(all.rows.length === 0 && all.refused === COMBINE_REFUSED, 'never summed: a comparison across both platforms is refused');
      ok(s.total === s.youtube.value + s.tiktok.value && s.note === COMBINE_NOTE && s.words.includes(COMBINE_NOTE) && q.total === null && !q.note, `never summed without the note: vid_d1 ${s.youtube.value} + ${s.tiktok.value}, with "${COMBINE_NOTE}"`);
      ok(yt.rows.every(r => r.platform === 'youtube'), 'never summed: a YouTube comparison holds only YouTube numbers'); }

    /* 6. velocity */
    { const v = velocity(D(), 'vid_d1', 'youtube'), v8 = velocity(D(), 'vid_d8', 'youtube'), v6 = velocity(D(), 'vid_d6', 'youtube');
      ok(v.value === Math.round(2840 / 24 * 10) / 10 && v.firstHour === 130 && /snapshots/.test(v.how), `velocity: vid_d1 ${v.words}`);
      ok(v8.value !== null && v8.firstHour === null && v8.firstHourWhy === MISSED_PC_OFF && v6.value === null && v6.state === 'not_out', 'velocity: a missed first hour stays missing; a draft has none'); }

    /* 7. metric words */
    { const y = metricInfo.youtube, t = metricInfo.tiktok;
      ok(['views', 'engagedViews', 'likes', 'comments', 'shares', 'subscribersGained', 'avgViewDurationSec', 'avgViewPct'].every(k => y[k].available && y[k].platform === 'youtube') && ['views', 'likes', 'comments', 'shares'].every(k => t[k].available && t[k].platform === 'tiktok'),
        'metrics: every number PROVIDERS 4e lists is available');
      ok(y.stayedToWatch.why === 'Only in YouTube Studio' && y.viewedVsSwiped.why === 'Only in YouTube Studio' && y.impressions.why === REPORT_FILES && y.ctr.why === REPORT_FILES && metricAbout('youtube', 'ctrShorts').available === false
        && ['watchTime', 'retention', 'swipeAway', 'trafficSource'].every(k => !t[k].available && t[k].why === TIKTOK_NO) && y.ageGroups.available && y.ageGroups.ages.length === 0,
        'metrics: Studio-only, report-file-only and TikTok-does-not-share numbers say so, with no number');
      ok(!D().analytics.some(s => Object.keys(s.metrics || {}).some(k => /^ctr/i.test(k))), 'metrics: no click-through rate anywhere in the numbers'); }

    /* 8. drivers: deterministic, labelled, linked to their numbers */
    { const before = J(D()), a = drivers(D(), { platform: 'youtube', age: '24h' }), b = drivers(D(), { platform: 'youtube', age: '24h' }), e24 = equalAge(D(), { platform: 'youtube', age: '24h' });
      const hook = a.find(d => d.feature === 'hook');
      ok(a.length >= 2 && J(a) === J(b) && J(D()) === before, `drivers: the same numbers give the same ${a.length} drivers, and reading them changes nothing`);
      ok(hook && hook.group === 'question' && hook.change.field === 'hook' && /question/.test(hook.change.words), `drivers: question hooks lead ("${hook?.words}")`);
      ok(a.every(d => d.estimate && d.label === estimateLabel(D()) && /estimate, not a fact/.test(d.label) && /^(weak|moderate): \d+ videos/.test(d.strengthWords) && EXPERIMENT_FIELDS.includes(d.change.field) && d.change.words && d.metric === 'views' && d.age === '24h'
        && d.supports.length === d.n && d.supports.every(s => e24.rows.find(r => r.videoId === s.videoId && r.state === 'ok' && r.value === s.value))), 'drivers: each is an estimate with its strength and n, one testable change, and links to real numbers');
      const all = [...a, ...drivers(D(), { platform: 'youtube', age: '7d' }), ...drivers(D(), { platform: 'tiktok', age: '24h' })].map(d => J(d)).join(' ');
      ok(!/significan|prove|certain|guarantee/i.test(all), 'drivers: never claim significance or certainty');
      const d7 = drivers(D(), { platform: 'youtube', age: '7d' }), sur = d7.some(d => d.alternatives.some(x => x.includes('Lightning is five times hotter')));
      ok(sur, 'drivers: at 7 days the surprise video (vid_d12) is named as going against a pattern');
      const one = drivers(D(), { platform: 'youtube', age: '24h', videoId: 'vid_d12' });
      ok(one.length && one.every(d => d.forVideo), `drivers for one video say how it fits ("${one[0]?.forVideo}")`);
      ok(driverGaps(D(), { platform: 'youtube', age: '24h' }).some(g => g.id === 'cover' && /nothing to compare/.test(g.words)), 'drivers: every video has cover text, so cover text is listed as not readable');
      /* R45: every reading has other explanations, in counts; groups of fewer than 3 are "Too few to compare" with no reading */
      const every = [...a, ...d7, ...drivers(D(), { platform: 'tiktok', age: '24h' }), ...drivers(D(), { platform: 'tiktok', age: '7d' })];
      ok(every.every(d => d.alternatives.length >= 1 && !d.alternatives.some(x => /%/.test(x)) && d.best.n >= MIN_GROUP && d.others.n >= MIN_GROUP),
        'R45 drivers: every reading lists other explanations, in counts (never a percentage), and both groups have at least 3');
      const len24 = a.find(d => d.feature === 'length'), phy7 = d7.find(d => d.feature === 'topic');
      ok((!len24 || len24.alternatives.some(x => /day of the week|time they went out/.test(x))) && (!phy7 || phy7.alternatives.some(x => /their length/.test(x))),
        `R45 drivers: the overlap on screen is named ("${len24?.alternatives[0] || 'no length reading'}"; "${phy7?.alternatives[0] || 'no topic reading'}")`);
      ok(every.every(d => !(d.alternatives.some(x => /^Could also be the topic: (both|all|\d+ of) these/.test(x)) && d.alternatives.some(x => /^Could also be the topic: RICHARD/.test(x)))), 'R45 drivers: the topic is never said both ways');
      const tg = driverGaps(D(), { platform: 'tiktok', age: '24h' });
      ok(drivers(D(), { platform: 'tiktok', age: '24h' }).length === 0 && tg.some(g => g.id === 'length' && /^Too few to compare by their length at 24 hours: /.test(g.words)), `R45 drivers: TikTok's 2 against 2 is "${tg.find(g => g.id === 'length')?.words}", with no experiment to create`);
      ok(a.every(d => d.change.what && d.change.thing && !/channel setup/.test(d.change.what)), 'R46 drivers: each change says what it is ("the length of your next Short"), never "channel setup"');
      const s1 = drivers(D(), { platform: 'youtube', age: '24h', videoId: 'vid_d1' }).find(d => d.feature === 'hook'), s2 = drivers(D(), { platform: 'youtube', age: '24h', videoId: 'vid_d2' }).find(d => d.feature === 'hook');
      ok(s1 && !s1.stage.ok && /already opens with a question/.test(s1.stage.why) && s2 && s2.stage.ok, `R45 stage: not offered where the Short already has the trait ("${s1?.stage.why}"); offered on one that opens with a statement`);
      const hr = a.find(d => d.feature === 'hour');
      ok(!hr || (xpTrait(hr).zone === zone && hr.change.plan.includes(zw(zone))), `R45 time readings carry the time zone they were read in ("${hr?.change.plan}")`); }

    /* 9. posting windows */
    { const p = postingWindows(D()), la = postingWindows(D(), { zone: 'America/Los_Angeles' }), tk = postingWindows(D(), { zone: 'Asia/Tokyo' });
      ok(p.estimate && /estimate/.test(p.label) && p.n === 12 && p.windows.length >= 1 && p.windows.every(w => w.day >= 0 && w.day <= 6 && w.hour >= 0 && w.hour <= 23 && w.words) && p.hours.every(g => g.n && g.spreadWords.includes('n = ')),
        `posting windows: ${p.windows.map(w => w.words).join(', ')} (${p.words})`);
      ok(p.moreThanOnce.evidence === false && p.moreThanOnce.words === 'No evidence yet: you have never posted twice in one day.', 'posting windows: no day had two posts, so there is no evidence for more than one a day');
      ok(la.hour !== tk.hour && la.zone === 'America/Los_Angeles', `posting windows follow the time zone (${la.hour}:00 in Los Angeles, ${tk.hour}:00 in Tokyo)`);
      const c = clone(), j15 = c.publishJobs.find(j => j.id === 'pub_d15'), j1 = c.publishJobs.find(j => j.id === 'pub_d1'); j15.doneAt = new Date(Date.parse(j1.doneAt) + 2 * HOUR).toISOString();
      const m = postingWindows(c);
      ok(m.moreThanOnce.evidence === true && m.moreThanOnce.days === 1 && /estimate/i.test(m.moreThanOnce.words), `posting windows: a day with two posts is counted ("${m.moreThanOnce.words}")`);
      /* R45: "did better" only when two time blocks each have enough uploads; the same words as the drivers' gap; hours he really posted at */
      const t = postingWindows(D(), { platform: 'tiktok' }), tg = driverGaps(D(), { platform: 'tiktok', age: '24h' }).find(g => g.id === 'hour');
      ok(!t.compared && /^All 4 of your TikTok posts with numbers went out in the evening \(5 to 10 pm\), so there is nothing to compare yet\.$/.test(t.words) && tg && tg.words === t.words && !/did (better|best)/.test(J(t)),
        `R45 posting windows: TikTok's posts all went out in the evening, so nothing is compared, in the drivers' own words ("${t.words}")`);
      ok(t.windows.every(w => !w.oneClick && w.notOffered) && !windowFromLive(D(), { day: t.windows[0]?.day, hour: t.windows[0]?.hour, platform: 'tiktok' }).ok,
        'R45 posting windows: a TikTok time is never offered for automation (YouTube Shorts only), and Settings refuses one');
      const yh = (day) => ok0rows(D()).filter(r => partsIn(r.postedAt, zoneOf(D())).wd === day).map(r => partsIn(r.postedAt, zoneOf(D())).hour);
      ok(p.compared && /did better/.test(p.words) && p.windows.filter(w => w.n).every(w => yh(w.day).includes(w.hour)) && p.windows.every(w => w.oneClick === (w.n >= MIN_GROUP)) && p.windows.filter(w => !w.n).every(w => /^A guess/.test(w.why)),
        `R45 posting windows: every window from uploads names an hour he really posted at on that day; only days with ${MIN_GROUP}+ uploads are one-click (${p.windows.map(w => `${w.words}, n = ${w.n}${w.oneClick ? ', one-click' : ''}`).join('; ')})`);
      const rank = { some: 0, one: 1, none: 2 };
      ok(p.windows.every((w, i, l) => !i || rank[l[i - 1].evidence] <= rank[w.evidence]) && p.windows.filter(w => w.oneClick).every(w => w.n >= MIN_GROUP && w.middle > 0),
        `R45 posting windows: best evidence first, and one-click only with ${MIN_GROUP}+ uploads on a day that did better (${p.daysWords})`);
      const lo = postingWindows(D(), { zone: 'Europe/London' }), lrows = ok0rows(D()).map(r => partsIn(r.postedAt, 'Europe/London'));
      ok(lo.windows.filter(w => w.n).every(w => lrows.some(x => x.wd === w.day && x.hour === w.hour)) && lo.windows.every(w => w.night === w.day) && !/late on|after midnight|night before/.test(J(lo)),
        `R48 posting windows in London: real calendar days and hours, a post after midnight counted on its own day (${lo.windows.map(w => w.words).join('; ')})`);
      /* R46: the upload a window names is the real best one of that night (in the better time block when there is one), after-midnight
       * uploads included: no other upload counted with the same night, in the same block, did better */
      const bestOf = (W, z) => W.windows.filter(w => w.n).every(w => { const rs = ok0rows(D()).map(r => ({ r, p: partsIn(r.postedAt, z) })).filter(x => x.p.wd === w.night);
        const named = rs.find(x => x.r.videoId === w.videoId); if (!named) return false;
        const blk = (h) => bucketOf(h), pool = W.compared && rs.some(x => blk(x.p.hour) === blk(named.p.hour) && x.r.videoId !== w.videoId) ? rs.filter(x => blk(x.p.hour) === blk(named.p.hour)) : rs;
        return named.p.wd === w.day && named.p.hour === w.hour && pool.every(x => x.r.value <= named.r.value) && w.day === w.night; });
      ok(bestOf(lo, 'Europe/London') && bestOf(p, zoneOf(D())) && bestOf(la, 'America/Los_Angeles') && bestOf(tk, 'Asia/Tokyo'),
        `R46 posting windows name the real best upload of the day (R48: calendar days) (London: ${lo.windows.filter(w => w.n).map(w => w.why.split('. ').pop()).join(' | ')})`);
      const oc = p.windows.find(w => w.oneClick), fl = oc ? windowFromLive(D(), { day: oc.day, hour: oc.hour, platform: 'youtube' }) : null;
      ok(!oc || (fl.ok && fl.words.includes(`from ${oc.n} YouTube Shorts uploads`) && !windowFromLive(D(), { day: oc.day, hour: (oc.hour + 3) % 24 }).ok), `R45 Settings: a one-click window carries its platform and n ("${fl?.words || 'none offered'}")`); }

    /* 10. experiments: baseline, result words, never filled in */
    { const bl = experimentBaseline(D(), { platform: 'youtube', age: '24h', exclude: ['vid_d16'] });
      ok(bl.n === 11 && !bl.videoIds.includes('vid_d16') && bl.low <= bl.middle && bl.middle <= bl.high, `baseline: ${bl.words}`);
      const id = api.ACTIONS.createExperiment({ hypothesis: 'Self check: a question hook gets more views at 24 hours', videoId: 'vid_d16', change: { field: 'hook', from: 'a statement', to: 'a question' }, metric: 'views', age: '24h', baseline: bl });
      const x = D().experiments.find(e => e.id === id), r = experimentResult(D(), x);
      ok(r.status === 'done' && r.result.words === 'better than 10 of the 11 Shorts it was compared with at 24 hours (n = 11; small sample)', `result: "${r.result?.words}"`);
      const audits = D().audit.length; settleExperiments(api);
      const after = D().experiments.find(e => e.id === id); settleExperiments(api);
      ok(after.status === 'done' && after.result?.words === r.result.words && D().audit.length === audits + 1, 'result: the engine records it once (one activity line), and a second tick changes nothing');
      const m = experimentResult(D(), { ...x, videoId: 'vid_d8', age: '1h', status: 'running' }), pl = experimentResult(D(), { ...x, videoId: 'vid_d3', status: 'planned' }), ru = experimentResult(D(), { ...x, videoId: 'vid_d16', age: '7d', status: 'running' });
      ok(m.result && m.result.value === null && m.words.includes(inSentence(MISSED_PC_OFF)) && pl.status === 'planned' && ru.status === 'running', `result: a missed snapshot gives no result ("${m.words}"); a scheduled video is still planned; a young one is running`);
      const d = drivers(D(), { platform: 'youtube', age: '24h' })[0], fx = experimentFromDriver(D(), d, { videoId: 'vid_d6' });
      const oth = d.supports.filter(x => x.side === 'others').map(x => x.videoId);
      ok(fx.baseline.n === oth.length && fx.baseline.videoIds.every(id => oth.includes(id)) && fx.baseline.middle === d.others.middle && /\bmay get more\b/.test(fx.hypothesis) && fx.hypothesis === ideaOfExperiment({ ...fx, id: 'x' }),
        `R45 baseline: the uploads the reading compared against, not all of them ("${fx.hypothesis}"; ${fx.baselineWords})`);
      const nb = drivers(D(), { platform: 'youtube', age: '24h', band: '30-60' }), nbx = nb[0] && experimentFromDriver(D(), nb[0]);
      ok(!nbx || nbx.baseline.videoIds.every(id => bandOf(lengthOf(D().videos.find(v => v.id === id))) === '30-60'), `R45 baseline: a narrowed comparison (30 to 60 s) gives a narrowed baseline (${nbx ? nbx.baselineWords : 'no reading in that band'})`);
      ok(fx.hypothesis && fx.baseline.n >= 3 && EXPERIMENT_FIELDS.includes(fx.change.field) && fx.createdFrom.driverId === d.id && D().experiments.length === base.experiments.length + 1, 'experiment from a driver: ready to save, and nothing is saved until the owner presses the button');

      /* R45: an experiment records only its Short's real state, is refused where nothing could change, and is never credited for a change
       * that did not happen */
      const hq = drivers(D(), { platform: 'youtube', age: '24h' }).find(x => x.feature === 'hook' && x.group === 'question'), v3 = D().videos.find(v => v.id === 'vid_d3'), v6 = D().videos.find(v => v.id === 'vid_d6');
      const f3 = experimentFit(D(), xpTrait(hq), v3, { platform: 'youtube' }), f6 = experimentFit(D(), xpTrait(hq), v6, { platform: 'youtube' }), x6 = experimentFromDriver(D(), hq, { videoId: 'vid_d6' });
      ok(!f3.ok && /already uploaded or scheduled on YouTube Shorts/.test(f3.why) && !f6.ok && /already opens with a question \(its idea's opening line: “If the Moon vanished tonight/.test(f6.why) && !/the Short it came from/.test(J(x6)),
        `R45 fit: “Can you hear a black hole?” is scheduled, so it is refused ("${f3.why}"); the Moon draft's idea already opens with a question ("${f6.why}")`);
      const n0 = D().experiments.length, rf = createExperimentFrom(api, hq, { videoId: 'vid_d3' });
      ok(rf.id === '' && rf.why === f3.why && D().experiments.length === n0, 'R45 fit: the button uses the same rule, and refuses with the same words');
      const ev = drivers(D(), { platform: 'youtube', age: '24h' }).find(x => x.feature === 'hour');
      ok(!ev || experimentFromDriver(D(), ev, { videoId: 'vid_d6' }).change.from === '', `R45: the Moon draft has no time to go out yet, so no "went out in the morning" is recorded for it`);
      /* R45: a time keeps its time zone: after a change of time zone the experiment's hours stay as created, and it says so */
      if (ev) { const other = zone === 'Europe/London' ? 'America/Chicago' : 'Europe/London', cz = clone(); cz.profile.timezone = other;
        const xz = { ...x, createdFrom: { driverId: ev.id }, videoId: 'vid_d16', change: { field: 'timing', from: '', to: ev.change.plan }, status: 'running', result: null };
        const vz = experimentView(cz, xz), t0 = traitNow(D(), D().videos.find(v => v.id === 'vid_d16'), 'hour', { zone }), tz = traitNow(cz, cz.videos.find(v => v.id === 'vid_d16'), 'hour', { zone: xpTrait(xz).zone });
        ok(vz.zoneNote.includes(zw(zone)) && vz.changeWords.includes(zw(zone)) && tz.key === t0.key, `R45 time zone: "${vz.changeWords}"`); }
      const cq = clone(); const m6 = cq.videos.find(v => v.id === 'vid_d6'); m6.hook = 'What if the Moon vanished?';
      const fq = experimentFit(cq, xpTrait(hq), m6, { platform: 'youtube' });
      ok(!fq.ok && /already opens with a question, so it would not test a change/.test(fq.why), `R45 fit: a Short that already has the trait is refused ("${fq.why}")`);
      const nr = experimentResult(D(), { ...x, createdFrom: { driverId: 'hook:statement:youtube:24h:views' }, videoId: 'vid_d16', status: 'running' }), mv = experimentView(D(), { ...x, createdFrom: { driverId: 'hook:statement:youtube:24h:views' }, videoId: 'vid_d16', status: 'running', result: null });
      ok(nr.status === 'cannot' && nr.result === null && /^Can't run: “.+” opened with a question/.test(nr.words) && mv.made.state === 'cannot' && mv.status === 'cannot' && mv.canRetry,
        `R45/R47 result: a Short that went out without the change gets no result: it can't run ("${nr.words}")`);
      const xv0 = experimentView(D(), { ...x, hypothesis: 'Videos that open with a question get more views at 24 hours', createdFrom: { driverId: 'hook:question:youtube:24h:views' } });
      ok(xv0.title === 'Videos that open with a question may get more views at 24 hours' && ideaWords('Shorts that run long') === 'Idea to test: Shorts that run long' && (x.videoId ? /^How this Short opens/ : /^How your next Short opens/).test(xv0.changeWords) && /^How your next Short opens/.test(experimentView(D(), { ...x, videoId: null, hypothesis: 'Videos that open with a question get more views at 24 hours', createdFrom: { driverId: 'hook:question:youtube:24h:views' } }).changeWords) && xv0.changeName === 'opening line',
        `R46 labels: an idea reads as an idea, with "may" ("${xv0.title}"), and the change says what it changes ("${xv0.changeWords}")`);
      const ex0 = (D().experiments || []).find(e => e.id === 'xp_demo1'), exr = ex0 && experimentResult(D(), ex0), exv = ex0 && experimentView(D(), ex0);
      ok(!!ex0 && ex0.status === 'done' && exr.status === 'done' && exr.result.betterThan === ex0.result.betterThan && exr.result.of === ex0.result.of && exr.result.value === ex0.result.value && exv.words.startsWith(`Done: “${outTitle(D().videos.find(v => v.id === ex0.videoId))}” did ${exr.result.words}.`) && exv.made.state === 'made' && /^Done: “[^”]+” did better than/.test(exv.words) && /n = \d+; small sample/.test(exv.words) && newestResult(base)?.x.id === 'xp_demo1',
        `R45 close the loop: the sample's finished experiment says what changed ("${exv?.made.words}") and its result, worked out by the same function ("${exv?.words}")`);
      const sf = experimentsFor(D(), 'vid_d1');
      ok(sf.length >= 1 && sf.every(o => o.x.videoId === 'vid_d1' && o.view.made), 'R45: experimentsFor gives Studio and Research the same experiments and words as Live'); }

    /* 11. refresh, problems and freshness */
    { const cAt = D().analytics.find(s => s.id === 'an_d1_24h').fetchedAt, dAt = D().analytics.find(s => s.id === 'an_ch28').fetchedAt, ok0 = D().live.lastOkAt;
      const r1 = await refreshTick(api, { delayMs: 0 }), f1 = freshness(D());
      ok(r1.ok && D().live.status === 'ok' && D().live.lastOkAt > ok0 && D().analytics.find(s => s.id === 'an_d1_24h').fetchedAt === cAt && D().analytics.find(s => s.id === 'an_ch28').fetchedAt > dAt && f1.state === 'ok' && f1.words === 'Up to date',
        'refresh: moves the refresh time of day rows only; snapshots keep the moment they were taken; "Up to date"');
      ok(f1.sourceWords === DEMO_SOURCE_WORDS && f1.platformWords === 'YouTube Shorts' && f1.coveredFrom && f1.coveredTo && f1.sentence.includes(DEMO_SOURCE_WORDS), `freshness says source, platform, dates and refresh: "${f1.sentence}"`);
      const n0 = D().audit.length; await refreshTick(api, { delayMs: 0 });
      ok(D().audit.length === n0, 'refresh: an automatic refresh that changes nothing adds no activity line');
      const busy = refreshNow(api, { delayMs: 30 }); const fb = freshness(D()); const rb = await busy;
      ok(fb.busy && rb.words === 'Refreshed just now' && !freshness(D()).busy && D().audit.length === n0 + 1, 'Refresh now: busy while it runs, then "Refreshed just now" and one activity line');
      const t1 = await tryProblem('refresh_failed', api, { delayMs: 0 }), f2 = freshness(D());
      ok(!t1.ok && D().live.problem === 'refresh_failed' && f2.state === 'failed' && /^Refresh failed: YouTube did not answer/.test(f2.words) && f2.kind === 'bad', `problem "refresh fails": "${f2.words}"`);
      const pb = await putBack('signin_expired', api, { delayMs: 0 });
      ok(!pb.ok && D().live.problem === 'refresh_failed', `Put it back names one problem: putting back another one changes nothing ("${pb.words}")`);
      const cf = clone(); cf.live.problem = ''; const ff = freshness(cf);
      ok(failureGone(cf) && ff.state === 'pending' && ff.label === 'Refreshing…' && /^Put back/.test(ff.words) && !failureGone(D()), `R45: a failure whose problem was put back never shows "Refresh failed" ("${ff.words}"), and the engine refreshes it at once`);
      const pb2 = await putBack('refresh_fails', api, { delayMs: 0 });
      ok(pb2.ok && D().live.problem === '' && freshness(D()).state === 'ok', 'Put it back removes only that problem, and the numbers refresh again');
      await tryProblem('signin_expired', api, { delayMs: 0 }); const f3 = freshness(D());
      ok(f3.state === 'held' && /^Not refreshing: YouTube sign-in expired/.test(f3.words) && D().connections.youtube.status === 'expired' && f3.problem === 'signin_expired',
        `R45 problem "sign-in expired" lives in the YouTube connection, where Settings and Overview read it: "${f3.words}"`);
      ok(attention(D()).some(it => it.about === 'connect:youtube' && it.link === '#/settings/connections'), 'R45: Needs your attention lists the expired sign-in, with a link to Settings');
      const lx = refreshLine(D());
      ok(lx.kind === 'bad' && lx.words === `${f3.words.replace(/\.$/, '')}.` && refreshLine(D(), { busy: true }).kind === 'busy', `R46: the line under Refresh now says the expired sign-in while it is expired ("${lx.words}"), "Refreshing…" while busy`);
      api.ACTIONS.setConnection('youtube', { status: 'connected', error: '' }, 'owner'); const fr = freshness(D()), lc = refreshLine(D());
      ok(fr.state !== 'held' && problemOn(D()) === '' && planRefresh(D()).ok, `R45: reconnecting in Settings ends it at once ("${fr.words}")`);
      ok(!/sign-in|sign in|expired/i.test(lc.words) && lc.kind !== 'bad', `R46: once he reconnects in Settings the line no longer tells him to sign in again ("${lc.words || '(empty)'}")`);
      const rr = await refreshTick(api, { delayMs: 0 });
      ok(rr.ok && freshness(D()).state === 'ok' && D().live.problem === '' && D().live.lastOkAt === D().live.lastTryAt, 'R45: the next refresh succeeds after reconnecting: "Up to date" with a new last successful refresh');
      const lo1 = refreshLine(D()), okAt = Date.parse(D().live.lastOkAt), lo2 = refreshLine(D(), { now: okAt + 44e3 }), lo3 = refreshLine(D(), { now: okAt + REFRESHED_LINE_MS + 1 });
      ok(lo1.kind === 'ok' && lo1.words === 'Refreshed just now.' && lo1.until === okAt + REFRESHED_LINE_MS && lo2.words === 'Refreshed just now.' && relTime(new Date(Date.now() - REFRESHED_LINE_MS - 1e3).toISOString()) !== 'just now' && lo3.kind === '' && lo3.words === '',
        `R46: a refresh the engine ran by itself (the timer, opening Live, after Settings) rewrites the line: "${lo1.words}", still at 44 seconds, then cleared as relTime stops saying "just now"; never "just now" once it has aged`);
      await tryProblem('signin_expired', api, { delayMs: 0 }); const pbs = await putBack('signin_expired', api, { delayMs: 0 });
      ok(pbs.ok && D().connections.youtube.status === 'connected' && freshness(D()).state === 'ok', 'R45: Put it back gives the sign-in back too');
      await tryProblem('signin_expired', api, { delayMs: 0 });
      await tryProblem('allowance_used', api, { delayMs: 0 }); const f4 = freshness(D());
      ok(D().live.problem === 'allowance_used' && f4.state === 'failed' && /daily allowance/.test(f4.words) && /midnight Pacific/.test(f4.words), `problem "daily allowance used up": "${f4.words}"`);
      await putBack('allowance_used', api, { delayMs: 0 });
      ok(D().live.problem === '' && freshness(D()).state === 'ok', 'Put it back: the allowance problem is gone');
      const ex = clone(); ex.connections.youtube.status = 'expired'; const fh = freshness(ex), ph = planRefresh(ex);
      ok(fh.state === 'held' && fh.hold && /YouTube sign-in expired/.test(fh.words) && ph.status === 'held', `held: a connection problem (shell.js numbersHold) stops the refresh ("${fh.words}")`);
      const st = clone(); st.live.lastOkAt = new Date(Date.now() - 2 * DAY).toISOString(); st.live.status = 'ok';
      ok(freshness(st).state === 'stale' && freshness(st).words === 'Out of date: no successful refresh for more than a day', 'out of date: no successful refresh for more than a day');
      const lv = clone(); lv.mode = 'live'; const lr = await refreshNow({ get: () => lv, ACTIONS: {} }, { delayMs: 0 });
      ok(!lr.ok && planRefresh(lv) === null, 'live mode: the demo refresh does nothing and says so'); }

    /* 12. join: one answer each for what several screens show */
    { const ch = channel28(D()), cv = changeVsPrev(ch.metrics, 'views'), cp = changeVsPrev(ch.metrics, 'avgViewPct'), au = audienceOf(D());
      ok(ch.id === 'an_ch28' && channelSnapshot(D()).id === 'an_ch28' && /^up [\d,]+% on the 28 days before$/.test(cv.words) && cv.cls === 'up' && /points on the 28 days before$/.test(cp.words) && changeVsPrev(ch.metrics, 'likes').words === '',
        `channel: the 28 days and their change are one answer ("${cv.words}", "${cp.words}"); the age-group row is never taken for the channel's 28 days`);
      const tot = au.rows.reduce((a, r) => a + r.pct, 0);
      ok(au.state === 'ok' && au.rows.length === 7 && Math.abs(tot - 100) < 0.5 && au.sourceWords === DEMO_SOURCE_WORDS && au.from === ch.from && au.to === ch.to, `age groups: 7 made-up shares for the same 28 days (${au.words}), adding to ${tot}%`);
      const c = clone(); c.analytics = c.analytics.filter(a => a.kind !== 'audience');
      ok(audienceOf(c).state === 'none' && audienceOf(c).rows.length === 0, 'age groups: none read means none shown, never estimated');
      const f1 = liveFocus(D(), { video: 'vid_d14', age: '24h', metric: 'avgViewPct' }), f2 = liveFocus(D(), { video: 'vid_d14', platform: 'tiktok', band: 'bogus' }), f3 = liveFocus(D(), { platform: 'youtube', age: '7d', metric: 'avgViewPct' });
      ok(f1.pf === 'both' && J(f1.on) === J(['youtube', 'tiktok']) && f1.videoPlatform === 'youtube' && f1.metric === 'views' && /Showing views/.test(f1.metricNote) && f2.videoPlatform === 'tiktok' && f2.band === '' && f3.metric === 'avgViewPct' && !f3.metricNote,
        'focus: Live and RICHARD read the same platform, age and number for a Short (a number not given at that age falls back to views, and says so)');
      const xid = api.ACTIONS.createExperiment({ hypothesis: 'Self check: TikTok', platform: 'tiktok', videoId: 'vid_d16', change: { field: 'hook', from: '', to: 'open with a question' }, metric: 'views', age: '24h', baseline: experimentBaseline(D(), { platform: 'tiktok', age: '24h', exclude: ['vid_d16'] }) });
      const tx = D().experiments.find(e => e.id === xid), tv = experimentView(D(), tx);
      ok(tx.platform === 'tiktok' && tv.platform === 'tiktok' && /on TikTok$/.test(tv.measureWords) && tv.status === 'done' && /^Done: “[^”]+” did better than (\d+ of the \d+|all \d+) Shorts it was compared with at 24 hours/.test(tv.words) && tx.status === 'planned',
        `experiments: a TikTok experiment is measured on TikTok ("${tv.words}"), and showing it changes nothing (stored status still ${tx.status})`);
      settleExperiments(api); const why = api.ACTIONS.updateExperiment(xid, { videoId: 'vid_d1' }, 'owner');
      ok(why && D().experiments.find(e => e.id === xid).videoId === 'vid_d16' && api.ACTIONS.updateExperiment(xid, { status: 'dropped' }, 'owner') === '', 'experiments: once started, its video and plan stay; it can still be dropped');
      ok(api.ACTIONS.stageMetaEdit({ videoId: 'vid_d1', platform: 'tiktok', field: 'title', from: 'a', to: 'b' }) === '' && api.ACTIONS.stageMetaEdit({ videoId: 'vid_d3', platform: 'youtube', field: 'title', from: 'a', to: 'b' }) === '',
        'drafted changes: never a TikTok title, and never for a Short that is scheduled but not out yet');
      const d0 = D(), vu = (d0.videos || []).find(v => uploadedOn(d0, v, 'youtube')), vn = (d0.videos || []).find(v => !platformRecord(d0, v.id).entries.length);
      const sw = sevenDayWords(D(), D().videos.find(v => v.id === 'vid_d1').publishedAt);
      ok(/Pacific-time days/.test(sw.words) && /Pacific-time days/.test(LIVE_YOUTUBE_NOTES[0]) && sw.dates === sevenDayWindow(D().videos.find(v => v.id === 'vid_d1').publishedAt, zone).words,
        `R45 7 days: the dates and YouTube's Pacific days are said the same way everywhere ("${sw.words}")`);
      const mid = api.ACTIONS.stageMetaEdit({ videoId: 'vid_d1', platform: 'youtube', field: 'title', from: outTitle(D().videos.find(v => v.id === 'vid_d1')), to: 'Why does static electricity lift your hair?' }, 'owner');
      api.ACTIONS.confirmMetaEdit(mid, 'owner'); const ed = editsFor(D(), 'vid_d1')[0];
      ok(ed && ed.before && /^Before: [\d,]+ views at 7 days/.test(ed.beforeWords) && !ed.after && /^After: no snapshot since/.test(ed.afterWords) && titleNow(D(), D().videos.find(v => v.id === 'vid_d1')) === 'Why does static electricity lift your hair?',
        `R45 close the loop: a confirmed title change has a dated marker with the numbers before and after ("${ed?.words}"; ${ed?.beforeWords} ${ed?.afterWords})`);
      ok(!!vu && (!vn || !uploadedOn(d0, vn, 'youtube')) && !uploadedOn(d0, null, 'youtube'), `uploaded: “${vu ? outTitle(vu) : '?'}” has a YouTube upload, so Studio cannot change its words there; a Short never sent has none`);
      const ea = editsAll(D());
      ok(ea.length >= 1 && ea[0].videoId === 'vid_d1' && ea[0].titleNow === 'Why does static electricity lift your hair?', 'R46: editsAll lists every confirmed change with the title the Short carries now, so it never disappears from Live'); }

    /* 13. R46: the reviewers' round */
    { const c = clone(), mv = c.videos.find(v => v.id === 'vid_d6'), ans = Number(c.profile.lengthSec) || 45, band = bandOf(ans);
      const lw = lengthWords(c, mv), lf = experimentFit(c, xpTrait({ createdFrom: { driverId: `length:${band}:youtube:24h:views` } }), mv, { platform: 'youtube' });
      ok(lw.from === 'target' && lw.sec === ans && !lf.ok && new RegExp(`runs ${bandWords(band)} \\(its target length: ${ans} s`).test(lf.why), `R46 length: a draft with no takes already runs its target band, so a length experiment is refused ("${lf.why}")`);
      const other = BANDS.find(b => b.id !== band).id, lo = experimentFit(c, xpTrait({ createdFrom: { driverId: `length:${other}:youtube:24h:views` } }), mv, { platform: 'youtube' });
      const lx = { id: 'xl', status: 'planned', platform: 'youtube', videoId: 'vid_d6', createdFrom: { driverId: `length:${band}:youtube:24h:views` }, change: { field: 'setup', to: `run ${bandWords(band)}` }, metric: 'views', age: '24h', hypothesis: 'x', baseline: {} };
      ok(lo.ok && experimentView(c, lx).made.state !== 'made' && experimentView(c, lx).changeName === 'length', `R46 length: another band is allowed ("${lo.words}"); a target is never credited as made, and the change is called "length"`);
      /* the takes: the Moon detail says what its takes run, not its target */
      const tk = clone(), tv = tk.videos.find(v => v.id === 'vid_d6'); tv.variants = [{ id: 't1', scenes: [{ dur: 20, text: 'a' }, { dur: 29, text: 'b' }] }, { id: 't2', scenes: [{ dur: 49, text: 'c' }] }];
      ok(lengthOf(tv) === 49 && lengthWords(tk, tv).words === '49 s (all 2 takes)', `R46 length: a draft whose takes all run 49 s is 49 s ("${lengthWords(tk, tv).words}")`);
      /* a private upload with no release time: a posting-day change can still be made; a hook change cannot */
      const pj = c.publishJobs.find(j => j.id === 'pub_d3'), z = zoneOf(c);
      c.publishJobs.push({ ...JSON.parse(J(pj)), id: 'pub_x6', videoId: 'vid_d6', platform: 'youtube', status: 'private_done', action: 'upload_private', publishAt: null, doneAt: new Date().toISOString(), cancelledAt: null });
      const wx = { id: 'xw', status: 'planned', platform: 'youtube', videoId: 'vid_d6', createdFrom: { driverId: `weekday:weekend:youtube:24h:views:${z}` }, change: { field: 'timing', to: 'go out at the weekend' }, metric: 'views', age: '24h', hypothesis: 'Shorts that go out at the weekend may get more views', baseline: {} };
      c.experiments = [...(c.experiments || []), wx];
      const wv = experimentView(c, wx), rel = releaseOf(c, mv, 'youtube');
      ok(rel.how === 'private' && !rel.fixed && wv.status === 'planned' && wv.made.state === 'waiting' && /Set its release time on a Saturday or Sunday .* in YouTube Studio to make the change\./.test(wv.made.words) && !/cannot be now/.test(J(wv)) && /uploaded privately/.test(wv.words),
        `R46 private upload: a weekend experiment is still planned and says how ("${wv.made.words}" / "${wv.words}")`);
      const g0 = experimentsGoing(c), hx = { ...wx, id: 'xh', createdFrom: { driverId: 'hook:statement:youtube:24h:views' }, change: { field: 'hook', to: 'open with a plain statement' } };
      c.experiments.push(hx); const hv = experimentView(c, hx);
      ok(hv.status === 'cannot' && hv.chip[0] === 'Can\'t run' && /^Can't run: /.test(hv.words) && /Drop it/.test(hv.words) && experimentsGoing(c) === g0 && XP_GOING.includes(wv.status),
        `R46 can't run: a hook change on an uploaded Short is "Can't run", offers Drop, and is not counted as still going ("${hv.words}")`);
      const sn = sendNotes(c, 'vid_d6', 'youtube');
      ok(sn.length === 2 && sn.some(x => /Saturday or Sunday/.test(x.words)) && sn.every(x => /^(Planned experiment on this Short|Experiment on this Short that can't run): /.test(x.words)), `R46 Publishing: the planned experiments are said before sending ("${sn[0]?.words}")`);
      /* the time zone it was set up in, said wherever the time is named */
      const cz = JSON.parse(J(c)); cz.profile.timezone = z === 'Europe/London' ? 'America/Chicago' : 'Europe/London'; const zv = experimentView(cz, wx);
      /* R49: a day of the week is his day now: the words name the zone he has now, and the Change line says it was read in the zone before */
      const zN = zoneOf(cz);
      ok(zv.zoneNote && /^Its days are your days now/.test(zv.zoneNote) && zv.made.words.includes(`${zw(zN)} time`) && !zv.made.words.includes(`${zw(z)} time`) && zv.changeWords.includes(zv.zoneNote) && zv.changeWords.includes(`in ${zw(z)} time, your time zone when you created it`),
        `R46/R49 time zone: a day experiment follows his time zone now ("${zv.made.words}"; "${zv.changeWords}")`);
      /* a percentage against its middle moves in points; an average is never "added up" */
      ok(vsMiddle(91.4, 76.6, 'avgViewPct') === 'Above, by 14.8 points' && vsMiddle(800, 1000) === 'Below, by 200' && vsMiddle(5, 5) === 'At the middle' && !/added up over/.test(metricInfo.youtube.avgViewPct.why) && !/added up over/.test(metricInfo.youtube.avgViewDurationSec.why)
        && equalAge(D(), { platform: 'youtube', age: '7d', metric: 'avgViewPct' }).rows.filter(r => r.state === 'ok').every(r => /points$|^At the middle$/.test(r.against)), `R46 points: "${vsMiddle(91.4, 76.6, 'avgViewPct')}"; "${metricInfo.youtube.avgViewPct.why}"`);
      /* the sample's finished result is an idea, and names what else could explain it */
      const dv = experimentView(D(), D().experiments.find(e => e.id === 'xp_demo1'));
      ok(/\bmay get more\b/.test(dv.title) && /^Done: “[^”]+” did better than .*It may come from the change, or from something else: /.test(dv.words) && /also open with a question/.test(dv.words) && dv.caveats.length >= 1,
        `R46 sample result: "${dv.title}": "${dv.words}"`);
      /* plain counts and clear time blocks */
      const gw = [...driverGaps(D(), { platform: 'tiktok', age: '24h' }), ...driverGaps(D(), { platform: 'tiktok', age: '7d' }), ...driverGaps(D(), { platform: 'youtube', age: '7d' })].map(g => g.words).join(' ');
      ok(!/\b1 (TikTok posts|YouTube Shorts|videos)\b/.test(gw) && !/guess from the title/.test(gw + J(drivers(D(), { platform: 'youtube', age: '7d' }))), `R46 words: "1 TikTok post", and topics are a guess from names and opening lines (${gw.slice(0, 160)})`);
      ok(bucket(bucketOf(11)).words.includes('5 am to 12 noon') && bucket(bucketOf(16)).words.includes('12 noon to 5 pm') && bucket(bucketOf(4)).words.includes('10 pm to 5 am') && SESSION_END_HOUR === 5, 'R46 time blocks: every hour has one block, and the night block ends at 5 am (R48: a time of day, never a day boundary)');
      const pw = postingWindows(D()).windows.filter(w => w.evidence === 'some');
      ok(pw.every(w => ['weak', 'moderate'].includes(w.strength) && /(Weak|Moderate) evidence: /.test(w.why) && w.alternatives.length >= 1), `R46 windows carry the readings' evidence badge and what else could explain them (${pw.map(w => `${w.words}: ${w.strength}; ${w.alternatives[0]}`).join(' | ')})`); }

    /* 14. R47: the reviewers' round */
    { const c = clone(), z = zoneOf(c), mv = c.videos.find(v => v.id === 'vid_d6'), pj = c.publishJobs.find(j => j.id === 'pub_d3');
      const wx = { id: 'xw7', status: 'planned', platform: 'youtube', videoId: 'vid_d6', createdFrom: { driverId: `weekday:weekend:youtube:24h:views:${z}` }, change: { field: 'timing', to: 'go out at the weekend' }, metric: 'views', age: '24h', hypothesis: 'Shorts that go out at the weekend may get more views at 24 hours', baseline: { middle: 900, low: 500, high: 2400, n: 6, videoIds: ['vid_d7', 'vid_d9'] } };
      c.experiments = [...(c.experiments || []), wx];
      /* before it is sent: Publishing says what each choice does to it, and suggests a weekend time */
      let wd = 0; for (let i = 1; i < 9 && !wd; i++) { const t0 = dayStartMs(addDays(ymdIn(Date.now(), z), -i), z) + 12 * HOUR, d = sessionDay(partsIn(t0, z)); if (d >= 1 && d <= 5) wd = t0; }   // noon on a recent weekday
      const pubNow = sendNotes(c, 'vid_d6', 'youtube', { action: 'publish', now: wd })[0];
      const sat = pubNow?.suggest, onSat = sat && sendNotes(c, 'vid_d6', 'youtube', { action: 'schedule', publishAt: sat.at, now: wd })[0], up = sendNotes(c, 'vid_d6', 'youtube', { action: 'upload_private', now: wd })[0];
      ok(pubNow && pubNow.verdict === 'defeats' && pubNow.kind === 'warn' && /^Publish now goes public on (Monday|Tuesday|Wednesday|Thursday|Friday), a weekday .*can't run\.$/.test(pubNow.choiceWords) && sat && [0, 6].includes(sessionDay(partsIn(Date.parse(sat.at), z))) && Date.parse(sat.at) > wd
        && onSat.verdict === 'carries' && onSat.kind === 'ok' && /at the weekend/.test(onSat.choiceWords) && up.verdict === 'later' && /Saturday or Sunday/.test(up.choiceWords),
        `R47 Publishing: Publish now on a weekday is said to defeat the weekend experiment ("${pubNow?.choiceWords}"); it suggests ${sat?.words}, which carries it; Upload privately says how ("${up?.choiceWords}")`);
      /* sent public on a weekday: "Can't run", never Running; not still going; the engine writes nothing; Try it on the next Short */
      const g0 = experimentsGoing(c); const at = new Date(wd).toISOString();
      c.publishJobs.push({ ...JSON.parse(J(pj)), id: 'pub_x7', videoId: 'vid_d6', platform: 'youtube', status: 'live', action: 'publish', publishAt: null, sentAt: at, doneAt: at, cancelledAt: null });
      const r7 = experimentResult(c, wx, { now: wd + HOUR }), v7 = experimentView(c, wx, { now: wd + HOUR });
      let writes = 0; settleExperiments({ get: () => c, ACTIONS: { updateExperiment: () => { writes++; return ''; } } }, { now: wd + HOUR });
      ok(r7.status === 'cannot' && /^Can't run: “.+” went out on (Monday|Tuesday|Wednesday|Thursday|Friday), a weekday/.test(r7.words) && v7.status === 'cannot' && v7.chip[0] === 'Can\'t run' && v7.canRetry
        && v7.made.state === 'cannot' && !/Running|due then/.test(J(v7)) && experimentsGoing(c, { now: wd + HOUR }) === g0 - 1 && writes === 0 && sendNotes(c, 'vid_d6', 'youtube', { now: wd + HOUR }).every(n => n.status === 'cannot'),
        `R47 can't run: sent public on a weekday, the weekend experiment is "${v7.chip[0]}" ("${v7.words}"), not counted as still going, and the engine writes nothing`);
      const cr = clone(); cr.analytics = cr.analytics.filter(a => !(a.videoId === 'vid_d16' && a.platform === 'youtube' && a.age === '24h'));
      const v16 = cr.videos.find(v => v.id === 'vid_d16'), h16 = hookKind(v16) || 'question';
      const ru = experimentResult(cr, { ...wx, videoId: 'vid_d16', createdFrom: { driverId: `hook:${h16}:youtube:24h:views` }, status: 'running' }, { now: Date.parse(outOn(cr, v16, 'youtube').at) + HOUR });
      ok(ru.status === 'running' && !/due then/.test(ru.words) && /^“[^”]+” is out\. Its 24-hour numbers are due .+, .+ time\.$/.test(ru.words), `R47 running: its number's due time is named ("${ru.words}")`);
      /* Try it on the next Short: the same idea for "your next Short", and the one that can't run is dropped; only through the store */
      const S2 = await import('./store.js?live-selfcheck-r47'); await S2.load({ mode: 'live', liveAdapter: { load: async () => JSON.parse(J(c)), save: async () => {} } }); S2.get().mode = 'demo';
      const api2 = { get: S2.get, ACTIONS: S2.ACTIONS }, n0 = S2.get().experiments.length, tn = tryOnNext(api2, 'xw7'), nx = S2.get().experiments.find(e => e.id === tn.id), old = S2.get().experiments.find(e => e.id === 'xw7');
      ok(tn.id && !tn.why && nx && nx.videoId === null && nx.status === 'planned' && nx.createdFrom.driverId === wx.createdFrom.driverId && /may get more/.test(nx.hypothesis) && old.status === 'dropped' && S2.get().experiments.length === n0 + 1
        && tryOnNext(api2, tn.id).why !== '', `R47 Try it on the next Short: a new planned experiment for your next Short (${nx?.id}), the old one dropped; refused for one that can still run`);
      /* At a glance: always all the Shorts, and it says so when the comparison below is narrowed */
      const ga = glanceCompare(D(), { platform: 'youtube', age: '24h', band: 'under-30' }), all = equalAge(D(), { platform: 'youtube', age: '24h' }), u30 = equalAge(D(), { platform: 'youtube', age: '24h', band: 'under-30' });
      ok(ga.n === all.n && ga.middle === all.middle && ga.n > u30.n && /under 30 seconds \(n = \d+\)\.$/.test(ga.narrowWords) && /^all your YouTube Shorts, any length$/.test(ga.scopeWords) && glanceCompare(D(), { platform: 'youtube' }).narrowWords === '',
        `R47 At a glance: all ${ga.n} Shorts (as RICHARD reads), never the ${u30.n} under 30 seconds; it says "${ga.narrowWords}"`);
      /* the sample's finished experiment is an idea, in the data too */
      const x1 = D().experiments.find(e => e.id === 'xp_demo1');
      ok(!x1 || /\bmay get more\b/.test(x1.hypothesis), `R47: the sample experiment's idea is hedged in the data ("${x1?.hypothesis}")`); }

    /* 15. R47 (engine round): the daily allowance names its next reset and ends there; "7 days" says which of its two meanings;
     * one "did better" rule; the 7 days mapped to YouTube's Pacific days; a practice copy opens like the Moon draft */
    { const mk = (tz, at) => ({ mode: 'demo', profile: { timezone: tz }, audit: [{ action: 'analytics.problem', detail: 'Tried a problem on Live (demo): the daily allowance used up', at }], live: { problem: 'allowance_used', status: 'failed', error: ALLOWANCE_LEAD + '; old words' }, connections: { youtube: { status: 'connected' } }, analytics: [] });
      const ch = mk('America/Chicago', '2026-12-11T08:00:59Z'), lo = mk('Europe/London', '2026-12-11T08:01:00Z');
      const r1 = allowanceReset(ch, { now: Date.parse('2026-12-11T08:01:30Z') }), r2 = allowanceReset(lo, { now: Date.parse('2026-12-11T08:02:00Z') });
      ok(r1.at === '2026-12-12T08:00:00.000Z' && !r1.passed && r1.reason.includes(when(r1.at, ch)) && r2.at === '2026-12-12T08:00:00.000Z' && r2.reason.includes(when(r2.at, lo)) && problemOn(ch, { now: Date.parse('2026-12-11T08:01:30Z') }) === 'allowance_used',
        `R47 allowance: tried at 2:00:59 AM Chicago, it names the NEXT reset ("${r1.reason}"); at 8:01 AM London, "${r2.words}"`);
      const after = Date.parse('2026-12-12T08:00:01Z'), fa = freshness(ch, { now: after }), fb = freshness(ch, { now: Date.parse('2026-12-11T09:00:00Z') });
      ok(problemOn(ch, { now: after }) === '' && planRefresh(ch, { now: after }).ok && failureGoneWhy(ch, { now: after }) === 'allowance_back' && fa.state === 'stale' && /^Daily allowance back/.test(fa.words) && !/starts again/.test(fa.reason)
        && fb.state === 'failed' && fb.reason === r1.reason && !/old words/.test(fb.words),
        `R47 allowance: once its reset has passed the problem is over and the next refresh works ("${fa.words}: ${fa.reason}"); before it, every screen gets the same words from allowanceReset`);
      ok(/every 5 minutes/.test(fb.ruleWords) && /more than a day/.test(fb.ruleWords) && /2 to 3 days late/.test(fb.lagWords) && fb.detail === fb.ruleWords, `R47 freshness says how often it refreshes and YouTube's delay ("${fb.ruleWords}" / "${fb.lagWords}")`);
      ok(/168 hours/.test(AGE_LABELS['7d']) && /calendar days/.test(AGE_LABELS['7d']) && atAge('7d', 'views') === 'at 7 days (168 hours)' && atAge('7d', 'avgViewPct') === 'over the first 7 calendar days' && atAge('24h', 'views') === 'at 24 hours'
        && / over the first 7 calendar days/.test(equalAge(D(), { platform: 'youtube', age: '7d', metric: 'avgViewPct' }).words) && /at 7 days \(168 hours\)/.test(equalAge(D(), { platform: 'youtube', age: '7d' }).words)
        && drivers(D(), { platform: 'youtube', age: '7d', metric: 'avgViewPct' }).every(d => !/at 7 days/.test(d.words + d.change.words)),
        `R47 7 days: the Age choice says both meanings ("${AGE_LABELS['7d']}"), and every reading says which one it uses`);
      const g1 = drivers(D(), { platform: 'youtube', age: '1h' }).find(d => d.feature === 'hour'), gp = driverGaps(D(), { platform: 'youtube', age: '1h' }).find(g => g.id === 'hour');
      ok(g1 && g1.best.n >= MIN_GROUP && g1.others.n >= MIN_GROUP && !gp && driverGaps(D(), { platform: 'tiktok', age: '24h' }).filter(g => /^Too few/.test(g.words)).every(g => /at least 3 in one group and at least 3 others/.test(g.words)),
        `R47 one rule: a group of 3+ against all the others (3+), so the first hour reads the time of day too ("${g1?.words}")`);
      const dg = driverGaps(D(), { platform: 'youtube', age: '7d', metric: 'avgViewDurationSec' }), de = equalAge(D(), { platform: 'youtube', age: '7d', metric: 'avgViewDurationSec' });
      /* L3 (Wave 6): when their length flips with the age, the one reason every number shows wins here too (it is still never read) */
      const lv = driverGaps(D(), { platform: 'youtube', age: '7d', metric: 'views' }).find(g => g.id === 'length');
      ok(dg.some(g => g.id === 'length' && (/from its length alone/.test(g.words) || (lv?.flip && g.words === lv.words))) && !drivers(D(), { platform: 'youtube', age: '7d', metric: 'avgViewDurationSec' }).some(d => d.feature === 'length') && /length alone/.test(de.caveat) && /Note: /.test(de.words) && !equalAge(D(), { platform: 'youtube', age: '7d', metric: 'avgViewDurationSec', band: '30-60' }).caveat,
        'R47 average view duration: never read against length, and compared across lengths only with a note');
      const v1 = D().videos.find(v => v.id === 'vid_d1'), sw = sevenDayWords({ ...D(), profile: { ...D().profile, timezone: 'America/Chicago' } }, v1.publishedAt), sp = sevenDayWords({ ...D(), profile: { ...D().profile, timezone: 'America/Los_Angeles' } }, v1.publishedAt);
      ok(/Pacific-time days, midnight to midnight Pacific time: .*2:00 AM to .*2:00 AM in your time zone/.test(sw.words) && /which are your own days/.test(sp.words), `R47 7 days mapped to YouTube's Pacific days, in the line itself ("${sw.words}")`);
      const S3 = await import('./store.js?live-selfcheck-r47b'); await S3.load({ mode: 'live', liveAdapter: { load: async () => JSON.parse(J(D())), save: async () => {} } }); S3.get().mode = 'demo';
      const cid = S3.ACTIONS.copyExample('owner'), cv = S3.get().videos.find(v => v.id === cid), mv = S3.get().videos.find(v => v.id === 'vid_d6');
      const tc = cv && traitNow(S3.get(), cv, 'hook'), tm = traitNow(S3.get(), mv, 'hook'), hq = drivers(S3.get(), { platform: 'youtube', age: '24h' }).find(d => d.feature === 'hook' && d.group === 'question');
      ok(!!cv && tc.key === tm.key && tc.key === 'question' && (!hq || (!experimentFit(S3.get(), xpTrait(hq), cv).ok && /already opens with a question/.test(experimentFit(S3.get(), xpTrait(hq), cv).why))),
        `R47 practice copy: opens like the Moon draft it copies ("${tc?.words}"), so a hook experiment that changes nothing is refused on it too`); }

    /* 16. R48: the day an experiment checks is the CALENDAR day (dayOfWeek), midnight to midnight, everywhere; and "Kind of video" lists
     * real kind names, with the Moon's take under the same kind as older uploads */
    { const z = 'America/Chicago', c = clone(); c.profile.timezone = z;
      const T = (s) => Date.parse(s), sat = T('2026-12-12T00:30:00-06:00'), mon = T('2026-12-14T01:00:00-06:00'), fri = T('2026-12-11T02:42:00-06:00'), thu = T('2026-12-10T12:00:00-06:00');
      ok(dayOfWeek(sat, z) === 6 && dayOfWeek(mon, z) === 1 && dayOfWeek(fri, z) === 5 && dayOfWeek(T('2026-12-12T23:59:00-06:00'), z) === 6 && dayOfWeek(T('2026-12-13T00:00:00-06:00'), z) === 0
        && FEAT('weekday').key({ postedAt: new Date(sat).toISOString() }, z) === 'weekend' && FEAT('weekday').key({ postedAt: new Date(mon).toISOString() }, z) === 'weekday',
        'R48 dayOfWeek: Saturday 12:30 AM is Saturday (the weekend), Monday 1:00 AM is Monday (a weekday), Friday 2:42 AM is Friday; midnight is the boundary');
      const wx = { id: 'xw8', status: 'planned', platform: 'youtube', videoId: 'vid_d6', createdFrom: { driverId: `weekday:weekend:youtube:24h:views:${z}` }, change: { field: 'timing', to: 'go out at the weekend' }, metric: 'views', age: '24h', hypothesis: 'Shorts that go out at the weekend may get more views at 24 hours', baseline: { middle: 900, low: 500, high: 2400, n: 6, videoIds: ['vid_d7', 'vid_d9'] } };
      c.experiments = [...(c.experiments || []), wx];
      const nSat = sendNotes(c, 'vid_d6', 'youtube', { action: 'schedule', publishAt: new Date(sat).toISOString(), now: thu })[0], nMon = sendNotes(c, 'vid_d6', 'youtube', { action: 'schedule', publishAt: new Date(mon).toISOString(), now: thu })[0];
      ok(nSat?.verdict === 'carries' && /^This release time is on Saturday, at the weekend .*carries the planned change/.test(nSat.choiceWords) && nMon?.verdict === 'defeats' && /^This release time is on Monday, a weekday .*can't run\.$/.test(nMon.choiceWords)
        && nMon.suggest && dayOfWeek(Date.parse(nMon.suggest.at), z) % 6 === 0 && !/after midnight|night \(/.test(J([nSat, nMon])),
        `R48 Publishing: Sat 12:30 AM carries the weekend change ("${nSat?.choiceWords}"); Mon 1:00 AM is a weekday ("${nMon?.choiceWords}"), with a weekend time offered (${nMon?.suggest?.words})`);
      /* published at 2:42 AM on Friday: "Can't run: ... went out on Friday, a weekday" in the result, the view and Publishing's note */
      const pj = c.publishJobs.find(j => j.id === 'pub_d3'), at = new Date(fri).toISOString();
      c.publishJobs.push({ ...JSON.parse(J(pj)), id: 'pub_x8', videoId: 'vid_d6', platform: 'youtube', status: 'live', action: 'publish', publishAt: null, sentAt: at, doneAt: at, cancelledAt: null });
      const r8 = experimentResult(c, wx, { now: fri + HOUR }), v8 = experimentView(c, wx, { now: fri + HOUR }), n8 = sendNotes(c, 'vid_d6', 'youtube', { now: fri + HOUR })[0];
      const fw = /went out on Friday, a weekday \(US Central \(Chicago\) time\)/;
      ok(r8.status === 'cannot' && /^Can't run: /.test(r8.words) && fw.test(r8.words) && v8.status === 'cannot' && fw.test(v8.words) && fw.test(v8.made.words) && n8 && fw.test(n8.words) && !/Thursday|after midnight/.test(J([r8, v8, n8])),
        `R48 sent at Fri 2:42 AM: every place says Friday ("${r8.words}")`);
      /* a Monday 1:00 AM upload is never credited to a weekend experiment, even once its 24 hours are over */
      const cm = JSON.parse(J(c)), jm = cm.publishJobs.find(j => j.id === 'pub_x8'), am = new Date(mon).toISOString(); jm.sentAt = am; jm.doneAt = am;
      cm.analytics.push({ id: 'an_x8_24h', scope: 'video', videoId: 'vid_d6', platform: 'youtube', age: '24h', kind: 'counters', source: 'demo', from: '2026-12-14', to: '2026-12-15', fetchedAt: new Date(mon + DAY).toISOString(), publishedAt: am, metrics: { views: 99999, likes: 1, comments: 0 } });
      const rm = experimentResult(cm, { ...wx, status: 'waiting' }, { now: mon + 2 * DAY });
      ok(rm.status === 'cannot' && /went out on Monday, a weekday/.test(rm.words) && !/better than/.test(rm.words), `R48 a Monday 1:00 AM upload is never credited to a weekend experiment ("${rm.words}")`);
      /* Kind of video: real names, never a plan sentence or "Short"; every sample record has a kind; the Moon's take joins its kind */
      const kc = kindChoices(D());
      ok(kc.offer && kc.list.every(k => VIDEO_KINDS.includes(k.id) && k.words.length <= 20) && !kc.list.some(k => /^short$/i.test(k.words)) && D().videos.filter(v => outOn(D(), v, 'youtube')).every(v => VIDEO_KINDS.includes(videoKind(v))),
        `R48 Kind of video offers real kind names (${kc.list.map(k => `${k.words} ${k.n}`).join(', ')})`);
      const ck = JSON.parse(J(c)), mv = ck.videos.find(v => v.id === 'vid_d6');
      mv.variants = [{ id: 'var_x8a', label: 'A', kind: 'Countdown', version: 1, treatment: { structure: 'In the example script: a fast countdown (first second, hour one, night one, year one, millions of years), one change per cut.' }, scenes: [{ id: 's1', text: 'What if the Moon disappeared tonight?', dur: 49 }] }];
      mv.approvedVariantId = 'var_x8a';
      const cd = equalAge(ck, { platform: 'youtube', age: '24h', format: 'Countdown', now: fri + HOUR }), kk = kindChoices(ck, { now: fri + HOUR });
      ok(videoKind(mv) === 'Countdown' && cd.rows.some(r => r.videoId === 'vid_d6') && cd.rows.length >= 3 && cd.n >= 2 && !/ to (\w+ \d+)$/.test('') && kk.list.every(k => k.words.length <= 20)
        && kindParam('In the example script: a fast countdown') === '' && sliceWords({ format: 'In the example script: a fast countdown' }) === '' && sliceWords({ format: 'Countdown' }) === 'of the kind “Countdown”',
        `R48 the Moon's Take A is a Countdown like ${cd.rows.length - 1} older uploads (n = ${cd.n}); a plan sentence is never a kind`);
      const cu = JSON.parse(J(ck)); delete cu.videos.find(v => v.id === 'vid_d7').kind; cu.videos.find(v => v.id === 'vid_d7').kind = '';
      const ku = kindChoices(cu), eu = equalAge(cu, { platform: 'youtube', age: '24h', format: KIND_UNKNOWN });
      ok(ku.list[ku.list.length - 1].id === KIND_UNKNOWN && ku.list[ku.list.length - 1].words === 'Kind not known' && eu.rows.length === 1 && eu.rows[0].videoId === 'vid_d7' && sliceWords({ format: KIND_UNKNOWN }) === 'whose kind is not known',
        'R48 a Short whose kind cannot be told is listed as "Kind not known", last, and is not given a kind of its own');
      ok(kindChoices({ ...cu, videos: cu.videos.map(v => ({ ...v, kind: '', variants: [] })) }).offer === false, 'R48 with no known kind there is nothing to choose between (Live keeps "All your Shorts so far are one kind")');
      const one = equalAge(ck, { platform: 'youtube', age: '24h', format: 'Countdown', now: fri + 2 * HOUR }), w1 = wentOutRange(ck, [{ postedAt: at }]);
      ok(w1.words === `went out ${dayWords(ymdIn(fri, zoneOf(ck)))}` && !/(\w+ \d+) to \1$/.test(one.wentOutWords || ''), `R48 one day of uploads reads "${w1.words}", never "Dec 11 to Dec 11"`); }

    /* 17. R48 (fixer): a reading that flips with the age is held back; two readings over the same Shorts are one; a baseline and a
     * result name the Shorts, never "similar" */
    { const g = (age) => driverGaps(D(), { platform: 'youtube', age }), dv = (age) => drivers(D(), { platform: 'youtube', age });
      const keys = COMPARE_AGES.map(a => dv(a).filter(d => d.feature === 'topic').map(d => d.group)).flat();
      const fl = COMPARE_AGES.map(a => g(a).find(x => x.id === 'topic' && x.flip)).filter(Boolean);
      ok(new Set(keys).size <= 1 && (!fl.length || fl.every(x => /^No reading by the topic, under any number\. In [\w ]+, which ones did better changes with the age: at /.test(x.words) && /RICHARD makes no suggestion/.test(x.words))),
        `R48 topics: no two ages suggest different topics (${fl[0]?.words || keys.join(', ') || 'no topic reading'})`);
      const every = COMPARE_AGES.flatMap(a => dv(a)), byF = {};
      for (const d of every) { (byF[d.feature] ||= new Set()).add(d.group); }
      ok(Object.values(byF).every(s => s.size === 1), `R48 every reading says the same group at every age (${Object.entries(byF).map(([f, s]) => `${f}: ${[...s].join('/')}`).join('; ')})`);
      const sig = (d) => ['best', 'others'].map(s => d.supports.filter(x => x.side === s).map(x => x.videoId).sort().join(',')).join('|');
      const d7 = dv('7d'), twin = d7.find(d => d.same.length);
      ok(COMPARE_AGES.every(a => { const l = dv(a); return new Set(l.map(sig)).size === l.length; }) && (!twin || (/These are exactly the same \d+ Shorts that/.test(twin.words) && /one reading, not two/.test(twin.words))),
        `R48 two readings over exactly the same Shorts are one (${twin ? twin.words : 'none at 7 days'})`);
      const hk = dv('24h').find(d => d.feature === 'hook'), fx = hk ? experimentFromDriver(D(), hk, { videoId: null }) : null;
      const xv = fx ? experimentView(D(), { id: 'x17', status: 'planned', ...fx }) : null;
      ok(!!xv && /^your \d+ earlier YouTube Shorts that open with a statement, (of any length|all [\w ]+)( \([^:]*\)|, like [^:]+)?: middle /.test(xv.baselineWords) && fx.baselineWords.startsWith(xv.baselineWords.split(':')[0]),
        `R48 the baseline names its Shorts ("${xv?.baselineWords}")`);
      const xd = D().experiments.find(x => x.id === 'xp_demo1'), vd = xd ? experimentView(D(), xd) : null;
      ok(!vd || (/^Done: “[^”]+” did better than/.test(vd.words) && !/similar/.test(J([vd.words, vd.baselineWords, vd.detail]))), `R48 the sample result says which Shorts, never "similar" ("${vd?.words}")`);
      ok(resultWords(4, 5) === 'better than 4 of the 5 Shorts it was compared with at 24 hours (n = 5; small sample)' && resultWords(1, 1) === 'better than the 1 Short it was compared with at 24 hours (n = 1; small sample)', 'R48 result words');
      ok(!/similar/i.test(J([...every, ...COMPARE_AGES.flatMap(a => g(a))])), 'R48 no reading calls other Shorts "similar"'); }

    /* 18. R49 (lead): one answer per fact across numbers, freshness and experiments */
    { /* a thing that flips with the age under ANY number is held back under EVERY number, at every age */
      const nums = Object.values(metricInfo.youtube).filter(m => m.available && (m.ages || []).length).flatMap(m => m.ages.filter(a => COMPARE_AGES.includes(a)).map(age => ({ metric: m.key, age })));
      const flipped = new Set(nums.flatMap(o => driverGaps(D(), { platform: 'youtube', ...o }).filter(g => g.flip).map(g => g.id)));
      const suggested = nums.flatMap(o => drivers(D(), { platform: 'youtube', ...o }).map(d => `${d.feature} (${o.metric} ${o.age})`)).filter(w => flipped.has(w.split(' ')[0]));
      const ev = driverGaps(D(), { platform: 'youtube', metric: 'engagedViews', age: '7d' }).find(g => g.id === 'topic');
      ok(flipped.has('topic') && !suggested.length && !!ev?.flip && / In views, which ones did better changes with the age: /.test(ev.words) && ev.words === driverGaps(D(), { platform: 'youtube', metric: 'views', age: '7d' }).find(g => g.id === 'topic')?.words && !drivers(D(), { platform: 'youtube', metric: 'engagedViews', age: '7d' }).some(d => d.feature === 'topic'),
        `R49 a reading that flips under one number gives no suggestion under any number (${[...flipped].join(', ')} held back; engaged views at 7 days: "${ev?.words}")${suggested.length ? ` but suggested: ${suggested.join('; ')}` : ''}`);
      /* the refresh that follows a problem put back is "Refreshing…", never "Out of date" while the last success is under a day old */
      const fp = clone(); fp.live = { ...fp.live, status: 'failed', problem: '', error: PROBLEMS.refresh_failed.reason, lastOkAt: new Date(Date.now() - 90e3).toISOString() };
      const fh = clone(); fh.live = { ...fh.live, status: 'held', problem: '', lastOkAt: new Date(Date.now() - 90e3).toISOString() };
      const fo = clone(); fo.live = { ...fo.live, status: 'failed', problem: '', error: PROBLEMS.refresh_failed.reason, lastOkAt: new Date(Date.now() - 2 * DAY).toISOString() };
      const [a1, a2, a3] = [fp, fh, fo].map(d => freshness(d));
      ok(a1.state === 'pending' && a1.label === 'Refreshing…' && a2.state === 'pending' && a3.state === 'stale' && a3.label === 'Out of date' && FRESH_LABELS.pending === 'Refreshing…',
        `R49 after Put it back or Reconnect the state is "${a1.label}" / "${a2.label}"; "Out of date" only with no success for over a day ("${a3.label}")`);
      /* an experiment given a Short whose take A already opens with a question: the change goes to take C; approving A is never "Made" */
      const C = await import('./contracts.js'), mk = (id, label, text) => C.variant({ id, label, version: 1, scenes: [{ id: id + '_s1', text, dur: 3 }, { id: id + '_s2', text: 'And then it falls.', dur: 20 }], stages: { script: { status: 'done', version: 1 }, metadata: { status: 'done', version: 1 } }, title: 'The Moon test ' + label });
      D().videos.push(C.video({ id: 'vid_r49', title: 'Self check: the Moon test', stage: 'review', platforms: ['youtube'], demo: true, variants: [mk('var_r49a', 'A', 'What if the Moon vanished tonight?'), mk('var_r49b', 'B', 'Can a ball hide the Moon?'), mk('var_r49c', 'C', 'Make the Moon vanish with one ball.')] }));
      const xid = api.ACTIONS.createExperiment({ hypothesis: 'Self check R49: Shorts that open with a question may get more views at 24 hours', videoId: 'vid_r49', change: { field: 'hook', from: '', to: 'open with a question' }, metric: 'views', age: '24h', createdFrom: { driverId: 'hook:question:youtube:24h:views' } }, 'owner');
      const x = D().experiments.find(e => e.id === xid), tr = xpTrait(x), v0 = D().videos.find(v => v.id === 'vid_r49'), dt = draftTarget(v0, 'hook', tr);
      ok(x?.atStart?.takes?.length === 3 && dt.take?.label === 'C' && dt.why === 'lacks' && /^Now \(take C, the first take that does not open with a question yet\): “Make the Moon vanish with one ball\.”$/.test(dt.line) && draftTarget(v0, 'title', tr).take?.label === 'C',
        `R49 the change goes to the take that does not have it yet ("${dt.line}"); Live's dialog and Studio's box both read draftTarget`);
      const ca = clone(); ca.videos.find(v => v.id === 'vid_r49').approvedVariantId = 'var_r49a';
      const va = experimentView(ca, ca.experiments.find(e => e.id === xid)), da = draftTarget(ca.videos.find(v => v.id === 'vid_r49'), 'hook', tr);
      ok(va.made.state === 'not_made' && va.made.pre && /take A, the approved take, already opened with a question \(“What if the Moon vanished tonight\?”\) before this experiment/.test(va.made.words) && /take C/.test(va.made.words)
        && !['running', 'waiting', 'done'].includes(va.status) && da.take?.label === 'C' && /^Take A is approved, but it already opens with a question/.test(da.note),
        `R49 approving take A, which already opened with a question, is not a change ("${va.made.words}"; status ${va.status})`);
      const cc = clone(), vc = cc.videos.find(v => v.id === 'vid_r49'); vc.variants.find(t => t.id === 'var_r49c').scenes[0].text = 'Can one ball make the Moon vanish?'; vc.variants.find(t => t.id === 'var_r49c').version = 2; vc.approvedVariantId = 'var_r49c';
      const vcv = experimentView(cc, cc.experiments.find(e => e.id === xid));
      ok(vcv.made.state === 'made' && !vcv.made.pre, `R49 take C, changed to a question for it and approved, is the change ("${vcv.made.words}")`);
      ok(hadBefore(D(), { ...x, atStart: null }, v0, tr) === null, 'R49 an experiment saved before schema 9 (no atStart) keeps the older rule');
      /* take C changed to a question after the experiment, take A approved: Live, Studio and the card all name take C */
      const cb = clone(), vb = cb.videos.find(v => v.id === 'vid_r49'); vb.variants.find(t => t.id === 'var_r49c').scenes[0].text = 'Can one ball hide the Moon?'; vb.approvedVariantId = 'var_r49a';
      const xb = cb.experiments.find(e => e.id === xid), car = carrierOf(xb, vb), vbv = experimentView(cb, xb), db = draftTarget(vb, 'hook', xpTrait(xb), car);
      ok(car?.label === 'C' && db.take?.label === 'C' && db.why === 'carries' && /approve take C instead/.test(vbv.made.words) && vbv.made.state === 'not_made' && /^Take C already opens with a question/.test(db.note),
        `R49 the take changed for the experiment is named everywhere ("${vbv.made.words}"; "${db.line}")`); }
    /* R51: the opening line is judged by its FIRST sentence, by ONE judge (contracts.js openingKind) for Live and Studio's hook check.
     * A Short that opens with a question and then says its disclosure in the same scene still opens with a question: it is not offered
     * an opening-line experiment, the Change row says so, and a take is named as carrying a change in facts only, never "changed for
     * this experiment" (Tubeline does not record why a take changed). */
    { const C = await import('./contracts.js'), P = await import('./production-demo.js');
      const QD = 'What if the Moon disappeared tonight? Try it with a plasma ball. I earn a commission if you buy through my link.';
      ok(lineKind(QD) === 'question' && lineKind('The Moon is leaving. Why?') === 'statement' && lineKind('“Where did it go?” Nobody knows.') === 'question' && lineKind('') === '' && lineKind('Moon facts\nWhy?') === 'statement',
        'R51 lineKind reads the first sentence ("…tonight? Try it… I earn a commission…" opens with a question)');
      const mk = (id, label, text) => C.variant({ id, label, version: 1, scenes: [{ id: id + '_s1', text, dur: 6 }, { id: id + '_s2', text: 'And then it falls.', dur: 20 }], stages: { script: { status: 'done', version: 1 }, metadata: { status: 'done', version: 1 } }, title: 'The Moon test ' + label });
      const d = clone(); d.videos.push(C.video({ id: 'vid_r51', title: 'Self check R51: the Moon test', stage: 'review', platforms: ['youtube'], demo: true, approvedVariantId: 'var_r51a', variants: [mk('var_r51a', 'A', QD)] }));
      const v = d.videos.find(x => x.id === 'vid_r51'), hk = P.hookCheck(v.variants[0]);
      const tq = { feature: 'hook', key: 'question', f: FEAT('hook') }, fit = experimentFit(d, tq, v), row = changeRowWords(d, tq, v);
      ok(hk && /opens with a \d+-word question|: a \d+-word question/.test(hk.message) && takeKey(v.variants[0], 'hook') === 'question' && traitNow(d, v, 'hook').key === 'question',
        `R51 Live and Studio's hook check agree: scene 1 opens with a question (${hk?.message.slice(0, 90)})`);
      ok(!fit.ok && /already opens with a question/.test(fit.why) && /now it opens with a question \(take A, the approved take\)/.test(row) && !/statement/.test(row.split('Change to')[0]),
        `R51 a Short that already opens with a question is not offered the change ("${fit.why}"; "${row}")`);
      /* an experiment saved before R51 with the disclosure in scene 1 (judged a statement then): now it already opened with a question */
      const x = { id: 'xp_r51', videoId: 'vid_r51', platform: 'youtube', status: 'waiting', createdFrom: { driverId: 'hook:question:youtube:24h:views' }, change: { field: 'hook', to: 'open with a question' },
        atStart: { takes: [{ variantId: 'var_r51a', version: 1, hook: QD, cover: '', sec: 26 }] } };
      const hb = hadBefore(d, x, v), car = carrierOf(x, v), how = howToMake(d, x, v);
      ok(hb && /already opened with a question/.test(hb.words) && car === null && !/changed for this experiment/.test(how), `R51 the disclosure-after-question take is never told to change, nor called changed for the experiment ("${hb?.words}")`);
      /* scene 1 set back to the question alone: still a question, nothing changed for the experiment */
      const v2 = JSON.parse(JSON.stringify(v)); v2.variants[0].scenes[0].text = 'What if the Moon disappeared tonight?'; v2.variants[0].version = 2;
      ok(carrierOf(x, v2) === null && !/changed for this experiment/.test(howToMake(d, x, v2)), 'R51 setting scene 1 back to the question is not called a change made for the experiment');
      /* a take that really did change (statement then, question now) is named in facts only */
      const x3 = { ...x, atStart: { takes: [{ variantId: 'var_r51a', version: 1, hook: 'The Moon is leaving us.', cover: '', sec: 26 }] } }, v3 = JSON.parse(JSON.stringify(v2)); v3.approvedVariantId = null;
      const c3 = carrierOf(x3, v3), h3 = howToMake(d, x3, v3), dt3 = draftTarget(v3, 'hook', xpTrait(x3), c3);
      ok(c3?.label === 'A' && h3.includes(CARRIER_WHY) && !/changed for this experiment/.test(h3 + dt3.note + dt3.line), `R51 a take that changed is named in facts only ("${h3}"; "${dt3.note}")`); }
    /* 19. R49 (engine fixer): like-with-like baselines, read again when moved; one change per Short; a day is his day now; the hour of a
     * window rests on one upload; TikTok keeps refreshing while YouTube cannot */
    { const sb = shortBand(D(), null), hk = drivers(D(), { platform: 'youtube', age: '24h' }).find(d => d.feature !== 'length'), fx = hk ? experimentFromDriver(D(), hk, { videoId: null }) : null;
      const fb = fx ? fx.baseline.videoIds.map(id => bandOf(lengthOf(D().videos.find(v => v.id === id)))) : [];
      ok(!fx || (fb.every(b => b === sb.band) && fb.length >= MIN_GROUP && /, like your next Short at your \d+ s target: /.test(fx.baselineWords)) || /of any length \(only \d+ of them runs? .* too few to compare on their own\): /.test(fx.baselineWords),
        `R49 a baseline is of the same length as the Short it runs on, or says why not ("${fx?.baselineWords}")`);
      const all = hk ? baselineFor(D(), { trait: xpTrait(hk), platform: 'youtube', age: '24h', videoId: null, band: '30-60' }) : null;
      ok(!all || all.videoIds.every(id => bandOf(lengthOf(D().videos.find(v => v.id === id))) === '30-60'), 'R49 a reading narrowed to 30 to 60 seconds keeps that band in its baseline');
      /* Try it on the next Short reads the baseline again (here: moved while still planned, as Publishing's send does) */
      const S3 = await import('./store.js?live-selfcheck-r49'); await S3.load({ mode: 'live', liveAdapter: { load: async () => JSON.parse(J(D())), save: async () => {} } }); S3.get().mode = 'demo';
      const api3 = { get: S3.get, ACTIONS: S3.ACTIONS }, z = zoneOf(S3.get());
      const wid = S3.ACTIONS.createExperiment({ hypothesis: 'Self check R49: Shorts that go out at the weekend may get more views at 24 hours', videoId: 'vid_d6', change: { field: 'timing', from: '', to: 'went out at the weekend' }, metric: 'views', age: '24h', createdFrom: { driverId: `weekday:weekend:youtube:24h:views:${z}` }, baseline: { middle: 1, low: 1, high: 1, n: 1, videoIds: ['vid_d1'] } }, 'owner');
      const mvd = tryOnNext(api3, wid, { any: true }), nx = S3.get().experiments.find(e => e.id === mvd.id), bf = baselineFor(S3.get(), { trait: xpTrait(nx || {}), platform: 'youtube', age: '24h', videoId: null });
      ok(mvd.id && nx && nx.baseline.n === bf.n && J(nx.baseline.videoIds) === J(bf.videoIds) && bf.n > 1 && tryOnNext(api3, wid).why !== '', `R49 Try it on the next Short reads the baseline again (n = ${nx?.baseline.n}, was 1)`);
      /* one change per Short */
      const hid = S3.ACTIONS.createExperiment({ hypothesis: 'Self check R49: Shorts that open with a statement may get more views at 24 hours', videoId: 'vid_d6', change: { field: 'hook', from: '', to: 'open with a statement' }, metric: 'views', age: '24h', createdFrom: { driverId: 'hook:statement:youtube:24h:views' } }, 'owner');
      const fw = experimentFit(S3.get(), xpTrait(nx), S3.get().videos.find(v => v.id === 'vid_d6'), { platform: 'youtube' });
      ok(hid && !fw.ok && /already carries an experiment that is still going: “Self check R49: Shorts that open with a statement/.test(fw.why) && ((r) => r.id === '' && r.why === fw.why)(createExperimentFrom(api3, { ...hk, feature: 'weekday', group: 'weekend', id: 'weekday:weekend:youtube:24h:views', change: { ...(hk?.change || {}), field: 'timing' } }, { videoId: 'vid_d6' })),
        `R49 one change per Short: a second experiment on the Moon draft is refused ("${fw.why}")`);
      const ch = chooseShortFor(api3, nx.id, 'vid_d6');
      ok(!ch.ok && ch.why === fw.why && S3.get().experiments.find(e => e.id === nx.id).videoId === null, 'R49 Choose its Short refuses a Short that already carries an experiment, with the same words');
      S3.ACTIONS.updateExperiment(nx.id, { videoId: 'vid_d6' }, 'owner');   // an older workspace could hold two: both say so, and Publishing too
      const hv = experimentView(S3.get(), S3.get().experiments.find(e => e.id === hid)), sn = sendNotes(S3.get(), 'vid_d6', 'youtube');
      ok(/also carries another experiment/.test(hv.clashWords) && hv.words.includes(hv.clashWords) && sn.length === 2 && sn.every(n => /One Short tests one change/.test(n.words)), `R49 two experiments on one Short both warn ("${hv.clashWords}")`);
      /* a Short that went out with two tested changes gets no result for either */
      const c2 = clone(), v16 = c2.videos.find(v => v.id === 'vid_d16'), o16 = outOn(c2, v16, 'youtube'), wk = FEAT('weekday').key({ postedAt: o16.at }, zoneOf(c2)), hk16 = hookKind(v16);
      c2.experiments = [{ id: 'xa', status: 'running', platform: 'youtube', videoId: 'vid_d16', createdFrom: { driverId: `hook:${hk16}:youtube:24h:views` }, change: { field: 'hook', to: '' }, metric: 'views', age: '24h', hypothesis: 'a', baseline: { n: 2, videoIds: ['vid_d1', 'vid_d2'] } },
        { id: 'xb', status: 'running', platform: 'youtube', videoId: 'vid_d16', createdFrom: { driverId: `weekday:${wk}:youtube:24h:views` }, change: { field: 'timing', to: '' }, metric: 'views', age: '24h', hypothesis: 'b', baseline: { n: 2, videoIds: ['vid_d1', 'vid_d2'] } }];
      const ra = experimentResult(c2, c2.experiments[0]);
      ok(ra.status === 'done' && ra.result?.value === null && /went out with 2 changes being tested at once \(its opening line and posting day\)/.test(ra.words), `R49 two changes on one upload: no result ("${ra.words}")`);
      /* a day of the week is his day now: a London Saturday 12:30 am carries a weekend experiment made in another time zone */
      const cl = clone(); cl.profile.timezone = 'Europe/London';
      let sat = 0; for (let i = 1; i < 9 && !sat; i++) { const t0 = dayStartMs(addDays(ymdIn(Date.now(), 'Europe/London'), i), 'Europe/London') + 30 * 60e3; if (dayOfWeek(t0, 'Europe/London') === 6) sat = t0; }
      const lx = { id: 'xlz', status: 'planned', platform: 'youtube', videoId: 'vid_d6', createdFrom: { driverId: 'weekday:weekend:youtube:24h:views:America/Chicago' }, change: { field: 'timing', to: 'went out at the weekend' }, metric: 'views', age: '24h', hypothesis: 'Shorts that go out at the weekend (US Central (Chicago) time) may get more views', baseline: {} };
      cl.experiments = [lx]; const ln = sendNotes(cl, 'vid_d6', 'youtube', { action: 'schedule', publishAt: new Date(sat).toISOString() })[0], lv = experimentView(cl, lx);
      ok(ln?.verdict === 'carries' && /on Saturday, at the weekend \(UK \(London\) time\)/.test(ln.choiceWords) && !/Chicago/.test(ln.choiceWords) && /UK \(London\) time/.test(lv.title) && /US Central \(Chicago\) time, your time zone when you created it/.test(lv.changeWords),
        `R49 a London Saturday 12:30 AM carries the weekend experiment ("${ln?.choiceWords}"; "${lv.title}")`);
      /* the hour of a window */
      const pw = postingWindows(D()), oc = pw.windows.find(w => w.oneClick), fl = oc ? windowFromLive(D(), { day: oc.day, hour: oc.hour }) : null;
      ok(pw.windows.every(w => /^The hour, .+, is from one upload \(“.+”\), not from the comparison: only the day is estimated$/.test(w.hourNote)) && (!oc || (/; the hour is from one upload\. /.test(oc.why) && fl.words.endsWith(oc.hourNote))),
        `R49 a window's hour is from one upload, on Live and Settings ("${fl?.words || pw.windows[0]?.hourNote}")`);
      /* TikTok keeps refreshing while YouTube cannot */
      const ce = clone(); ce.connections.youtube = { ...ce.connections.youtube, status: CONN.EXPIRED }; ce.live = { ...ce.live, status: 'held' };
      const pe = planRefresh(ce), oe = otherFreshness(ce), tkOn = ce.connections?.tiktok?.status === CONN.OK;
      ok(!tkOn || (pe.status === 'held' && J(pe.keep) === '["tiktok"]' && /^TikTok is still connected: its account totals \(followers and likes\) were last refreshed /.test(oe?.words || '') && otherFreshness(D()) === null),
        `R49 sign-in expired: TikTok is still refreshed ("${oe?.words}")`); }
    /* 20. Wave 6 leftovers (L1, L2, L3, L6, L8): one baseline in the dialog and the card, one baseline rule for the demo's experiment,
     * one "no length reading" reason for every number, one sentence per status, a Change row that follows the chosen Short */
    { /* L3: at one platform and age, every number gives the same reason for no length reading */
      const per = [];
      for (const p of ['youtube', 'tiktok']) for (const age of COMPARE_AGES) {
        const nums = Object.values(metricInfo[p]).filter(m => m.available && (m.ages || []).includes(age)).map(m => m.key);
        const ws = nums.map(metric => (driverGaps(D(), { platform: p, age, metric }).find(g => g.id === 'length') || {}).words || `(a reading under ${metric})`);
        per.push({ p, age, n: nums.length, ws: [...new Set(ws)] });
      }
      const bad = per.filter(o => o.ws.length !== 1);
      ok(!bad.length && per.every(o => o.n && !/included|single-age/.test(o.ws[0])), `L3 the "no length reading" reason is one sentence per platform and age, whatever number is picked (${per.map(o => `${o.p} ${o.age}: ${o.n} numbers, ${o.ws.length} reason${o.ws.length === 1 ? '' : 's'}`).join('; ')})`);
      const tk = per.filter(o => o.p === 'tiktok').map(o => o.ws[0]);
      ok(tk.every((w, i) => w.includes(`at ${AGE_WORDS[COMPARE_AGES[i]]}:`)) && per.filter(o => o.p === 'youtube').every(o => o.ws[0] === per[0].ws[0]),
        `L3 a reason that differs by age says which age ("${tk[2]}"); one that does not differ is the same at every age ("${per[0].ws[0]}")`);
      /* L1: the dialog's Baseline row is the card's, word for word, for "my next Short" and for a chosen Short */
      const S4 = await import('./store.js?live-selfcheck-w6'); await S4.load({ mode: 'live', liveAdapter: { load: async () => JSON.parse(J(base)), save: async () => {} } }); S4.get().mode = 'demo';
      const api4 = { get: S4.get, ACTIONS: S4.ACTIONS }, ds4 = COMPARE_AGES.flatMap(age => drivers(S4.get(), { platform: 'youtube', age }));
      const up4 = (S4.get().videos || []).filter(v => v.stage !== 'published' && v.stage !== 'idea');
      const fitPair = ds4.map(d => ({ d, v: up4.find(v => experimentFit(S4.get(), xpTrait(d), v, { platform: 'youtube' }).ok) })).find(o => o.v) || null;
      const hk = ds4.find(d => d.feature === 'hook') || ds4[0];
      const tries = hk ? [[hk, null], ...(fitPair ? [[fitPair.d, fitPair.v.id]] : [])] : [];
      const same = tries.map(([hk, vid]) => { const fx = experimentFromDriver(S4.get(), hk, { videoId: vid }), r = createExperimentFrom(api4, hk, { videoId: vid }), x = S4.get().experiments.find(e => e.id === r.id);
        const xv = x ? experimentView(S4.get(), x) : null; if (x) S4.ACTIONS.updateExperiment(x.id, { status: 'dropped' }, 'owner');
        return { vid, ok: !!xv && xv.baselineWords === fx.baselineWords && J(x.baseline) === J(fx.baseline) && (fx.baselineWords.match(/\bmiddle\b/g) || []).length === 1 && fx.baselineWords.includes(atAge(hk.age, hk.metric, 'youtube')), words: fx.baselineWords }; });
      ok(!!hk && same.length === 2 && same.every(o => o.ok), `L1 one baseline: the dialog's Baseline row = the card's, word for word (${same.map(o => `${o.vid || 'my next Short'}: "${o.words}"`).join('; ')})`);
      /* R51: every reading's own "then compare ..." names the SAME Shorts, middle and n as the Create experiment dialog's first choice
       * (my next Short): it said 835 (n = 6) while the dialog and the card said 905 (n = 4, 30 to 60 s only) */
      const rd = ['youtube', 'tiktok'].flatMap(p => COMPARE_AGES.flatMap(age => drivers(D(), { platform: p, age })));
      const off = rd.filter(d => { const fx = experimentFromDriver(D(), d, { videoId: null }), b = fx.baseline, f = (x) => fmtValue(x, d.metric, d.platform);
        const who = b.n ? baselineWho(D(), { videoIds: b.videoIds, platform: d.platform, trait: xpTrait(d), n: b.n, forVideoId: null }) : '';
        return !(b.n ? d.change.words.includes(`with the middle of ${who}: ${f(b.middle)} (n = ${b.n}`) && fx.baselineWords.startsWith(`${who}: middle ${f(b.middle)} `) : /no earlier/.test(d.change.words)); });
      const ev = rd.find(d => d.feature === 'hour') || rd.find(d => d.feature === 'hook');
      ok(rd.length > 2 && !off.length, `R51 each reading's "then compare" is the dialog's baseline (${rd.length} readings, ${off.length} off${off[0] ? `: "${off[0].change.words}"` : ''}; e.g. "${ev?.change.words}")`);
      /* L2: the sample's finished experiment gets its baseline from the one rule, read as the workspace stood when it was created */
      const c = clone(), x0 = c.experiments.find(e => e.id === 'xp_demo1'), made = Date.parse(x0.createdAt), was = x0.result?.words;
      const then = { ...c, analytics: c.analytics.filter(a => Date.parse(a.fetchedAt) <= made), videos: c.videos.filter(v => v.id === x0.videoId || !v.publishedAt || Date.parse(v.publishedAt) <= made) };
      const want = storedBaseline(baselineFor(then, { trait: xpTrait(x0), platform: 'youtube', age: x0.age, metric: x0.metric, videoId: x0.videoId, now: made }));
      demoExperimentRule(c, x0);
      const line = c.audit.find(e => e.action === 'experiment.update' && e.link === '#/live?xp=xp_demo1' && e.actor === 'system');
      ok(J(x0.baseline) === J(want) && J([...want.videoIds].sort()) === J(['vid_d10', 'vid_d12', 'vid_d13', 'vid_d8']) && want.middle === 610 && want.low === 160 && want.high === 1120 && want.n === 4
        && x0.result.words === 'better than all 4 Shorts it was compared with at 24 hours (n = 4; small sample)' && (!line || !was || line.detail.includes(x0.result.words)),
        `L2 the sample experiment's baseline is the Create experiment rule's at its creation (${want.videoIds.join(', ')}; middle ${want.middle}, ${want.low} to ${want.high}, n = ${want.n}; "${x0.result.words}")`);
      const C6 = await import('./contracts.js'), c2 = clone(); c2.mode = 'demo';
      c2.experiments.push({ ...JSON.parse(J(c2.experiments.find(e => e.id === "xp_demo1"))), id: "xp_mine1", demo: true });
      const mine0 = J(c2.experiments.find(e => e.id === 'xp_mine1')); C6.applyDemoExperimentRule(c2);
      ok(J(c2.experiments.find(e => e.id === 'xp_demo1').baseline) === J(want) && J(c2.experiments.find(e => e.id === 'xp_mine1')) === mine0, 'L2 the store runs this rule on the sample\'s own experiments only: one he made while trying the demo keeps its own baseline');
      /* L6: one sentence pattern per status, the Short's title in curly quotes, never an id */
      const xv = (o) => experimentView(c, o), ex = c.experiments.find(e => e.id === 'xp_demo1'), v16 = c.videos.find(v => v.id === 'vid_d16');
      const cr = clone(); cr.analytics = cr.analytics.filter(a => !(a.videoId === 'vid_d16' && a.platform === 'youtube' && a.age === '24h'));
      const at16 = Date.parse(outOn(cr, v16, 'youtube').at) + HOUR, hk16 = hookKind(v16) || 'question';
      const W = { next: xpStatusWords(c, { id: 'l6a', status: 'planned', platform: 'youtube', videoId: null, hypothesis: 'x', change: { field: 'hook', to: '' }, metric: 'views', age: '24h' }),
        planned: xpStatusWords(c, { id: 'l6b', status: 'planned', platform: 'youtube', videoId: 'vid_d6', hypothesis: 'x', change: { field: 'title', to: '' }, metric: 'views', age: '24h' }),
        running: xpStatusWords(cr, { id: 'l6c', status: 'running', platform: 'youtube', videoId: 'vid_d16', createdFrom: { driverId: `hook:${hk16}:youtube:24h:views` }, hypothesis: 'x', change: { field: 'hook', to: '' }, metric: 'views', age: '24h' }, { now: at16 }),
        done: xv(ex).statusWords, dropped: xpStatusWords(c, { ...ex, id: 'l6d', status: 'dropped' }) };
      ok(W.next === 'Planned for your next Short (not chosen yet).' && /^Planned for “[^”]+”\.$/.test(W.planned) && /^“[^”]+” is out\. Its 24-hour numbers are due .+, .+ time\.$/.test(W.running)
        && /^Done: “[^”]+” did better than all 4 Shorts it was compared with at 24 hours \(n = 4; small sample\)\.$/.test(W.done) && /^Dropped\. Nothing on “[^”]+” changed\.$/.test(W.dropped) && !/\b(vid|xp)_\w+/.test(J(W)) && xv(ex).words.startsWith(W.done),
        `L6 one sentence per status (${Object.values(W).map(w => `"${w}"`).join(' / ')})`);
      /* L8: the Change row follows the chosen Short: its state now (traitNow) and the change; "My next Short" shows the general words */
      const st = xpTrait({ createdFrom: { driverId: 'hook:statement:youtube:24h:views' } }), v6 = D().videos.find(v => v.id === 'vid_d6'), t6 = traitNow(D(), v6, 'hook');
      const cw = changeRowWords(D(), st, v6), gw = changeRowWords(D(), st, null, { general: 'The opening line: general words' }), g0 = changeRowWords(D(), st, null);
      ok(cw.startsWith(`The opening line of “${outTitle(v6)}”: ${t6.known ? `now it ${t6.words}` : 'not known yet'}`) && cw.endsWith('Change to: open with a plain statement.') && gw === 'The opening line: general words' && g0 === 'The opening line of your next Short: you make the change when you make it. Change to: open with a plain statement.',
        `L8 the Change row follows the chosen Short ("${cw}"); My next Short: "${g0}"`); }
    /* 21. R52 (fixer): a reading that flips in one number says so first, so under views a flip in comments never reads as a views
     * reading; the same change is one idea in one sentence (the demo's finished one and a new one from the same reading), and the
     * screens that show both say why their baselines differ */
    { const fl = ['youtube', 'tiktok'].flatMap(p => COMPARE_AGES.flatMap(age => Object.values(metricInfo[p]).filter(m => m.available && (m.ages || []).includes(age))
        .flatMap(m => driverGaps(D(), { platform: p, age, metric: m.key }).filter(g => g.flip).map(g => ({ p, age, picked: m.key, g })))));
      const off = fl.filter(o => !new RegExp(`^No reading by ${o.g.name}, under any number\\. In ${lower(metricAbout(o.p, o.g.metric).label)}, which ones did better changes with the age: at `).test(o.g.words) || / did better in /.test(o.g.words) || !/is not trusted in the others/.test(o.g.words));
      const lv = fl.find(o => o.g.id === 'length' && o.picked === 'views' && o.age === '24h');
      ok(fl.length > 0 && !off.length, `R52 a flip names its number up front and says it holds under every number (${fl.length} checked${off[0] ? `; off: "${off[0].g.words}"` : ''}; views at 24 hours, length: "${lv?.g.words || 'no length flip'}")`);
      const c = clone(); c.experiments = c.experiments.filter(e => /^xp_demo/.test(e.id));   // only the sample's own (earlier checks added some)
      const x0 = c.experiments.find(e => e.id === 'xp_demo1'), hq = drivers(c, { platform: 'youtube', age: '24h' }).find(d => d.id === x0?.createdFrom?.driverId);
      demoExperimentRule(c, x0);
      const fx = hq ? experimentFromDriver(c, hq, { videoId: null }) : null, sw = hq ? sameIdeaWords(c, hq) : '', lines = c.audit.filter(e => e.link === '#/live?xp=xp_demo1').map(e => e.detail);
      ok(!!fx && x0.hypothesis === fx.hypothesis && experimentView(c, x0).title === ideaWords(fx.hypothesis) && ideaOfExperiment(x0) === fx.hypothesis && !/\bthan\b/.test(fx.hypothesis)
        && lines.every(l => !/Videos that open with a question/.test(l)) && lines.some(l => l.includes(fx.hypothesis)),
        `R52 the demo's finished experiment and a new one from the same reading are one idea ("${x0.hypothesis}" / "${fx?.hypothesis}")`);
      ok(/^Another experiment tests the same change: Done: “[^”]+” did better than .+ Each is compared with the Shorts that were out when it was set up, so their baselines can differ\.$/.test(sw)
        && sameIdeaAs(c, { ...x0, id: 'other' }).map(o => o.id).join() === 'xp_demo1' && !sameIdeaAs(c, { ...x0, id: 'o2', metric: 'likes' }).length && !sameIdeaAs(c, { ...x0, id: 'o3', createdFrom: { driverId: 'hook:statement:youtube:24h:views' } }).length
        && !sameIdeaAs({ ...c, experiments: c.experiments.map(e => ({ ...e, status: 'dropped' })) }, { ...x0, id: 'o4' }).length,
        `R52 the same change, platform, number and age is named as the same test, dropped ones left out ("${sw}")`); }
  } catch (e) { fail.push('selfCheck stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
