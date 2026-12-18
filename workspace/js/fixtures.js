/* Tubeline workspace: demo fixtures.
 * Every record here is synthetic and marked demo:true. The channel "Pocket Physics" does not exist.
 * Dates are relative to today so the demo always looks current, but the content is fixed (deterministic).
 * Thumbnails use the "grad:<hue>" convention: views draw a labelled gradient instead of a real image.
 * Tubeline makes short vertical videos for YouTube Shorts and TikTok only (owner, 2026-12-07), so every demo video is a short.
 * Times that already happened are always in the past (now minus hours or days), never a clock time later today.
 *
 * Wave 5 (docs/WAVE5-BRIEF.md "Demo data"): the sample channel has 12 published Shorts over the last 6 weeks, about 2 a week, never
 * 2 on one day, at the owner's local hours (his time zone is this browser's unless he answers otherwise). 5 also went to TikTok,
 * one of them as "Only you" (so it has no numbers). Every number is MADE UP for the sample channel. They are shaped so RICHARD
 * finds real but noisy patterns: question hooks, evening posts and the 30 to 60 second band tend to do better, the channel grows
 * over time (so a later video has an easier start), and one video goes against the pattern (vid_d12: a morning post, a statement
 * hook and over 60 seconds, yet the most viewed). Dates are calendar days in local time (never UTC slices, which put an evening
 * post on the next day).
 */
import { workspace, video, publishJob, analyticsSnapshot, auditEvent, idea, liveState, experiment, CONN, ymdIn, zonedIso, addBrands, brandPost, MODE } from './contracts.js';
import { slotsForDay } from './schedule.js';

const DAY = 864e5, HOUR = 36e5;

export const DEMO_CHANNEL = { title: 'Pocket Physics (demo)', id: 'UCdemo000000000000000001', handle: '@pocketphysics-demo' };
export const DEMO_TIKTOK = { account: '@pocketphysics.demo (demo)', openId: 'demo-open-id-0001' };
export const DEMO_SOURCE_WORDS = 'Demo numbers, made up for the sample channel';
export const MISSED_PC_OFF = 'Not taken: your PC was off at that time (demo)';
export const TIKTOK_PRIVATE_WHY = 'TikTok shares numbers only for public posts';
/** R48: the made-up kind of each sample Short (contracts.js VIDEO_KINDS), for Live's "Kind of video". Each kind has at least 2 older
 *  uploads, so the example project's takes (seed/moon.js: A Countdown, B Myth check, C Demonstration) land in a kind that already
 *  has Shorts to compare with after his first upload. Made up for the sample channel, like its numbers. */
export const DEMO_KINDS = Object.freeze({
  vid_d7: 'Countdown', vid_d13: 'Countdown', vid_d15: 'Countdown',                  // a fall, a lining and a bee's life, step by step
  vid_d8: 'Explainer', vid_d11: 'Explainer', vid_d12: 'Explainer', vid_d14: 'Explainer', vid_d16: 'Explainer', vid_d3: 'Explainer',
  vid_d9: 'Demonstration', vid_d1: 'Demonstration',                                 // a spoon in water, a balloon on hair
  vid_d10: 'Myth check', vid_d2: 'Myth check'                                        // "and that is fine", "the 3-second rule is a lie"
});

const pad = (n) => String(n).padStart(2, '0');
/** A calendar day in local time, YYYY-MM-DD. */
export const localYmd = (t) => { const x = new Date(t); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
/** d calendar days from ref, at h:m local time (calendar days, so a change of clocks in between never moves it to another day). */
const calAt = (ref, d, h, m = 0) => { const x = new Date(ref); x.setDate(x.getDate() + d); x.setHours(h, m, 0, 0); return x.toISOString(); };
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

/* The sample channel's Shorts, oldest first. d = days before today, h:m = local time it went out, len = seconds, q = the hook is a
 * question. yt = public counters at 1 hour, 24 hours and 7 days (null = still collecting; vid_d8's 1-hour one was missed).
 * a7 = YouTube Analytics for the first 7 days (average % viewed, subscribers gained). in28 = views inside the channel's last 28 days,
 * prev = views in the 28 days before that. tk = TikTok: posted min minutes after YouTube; public counters (null = Only you). */
const SHORTS = [
  { id: 'vid_d7',  d: -41, h: 17, len: 34, q: true,  hue: 28,  title: 'How do cats land on their feet?', hook: 'How does a falling cat flip over in mid-air?', cover: 'The cat flip',
    yt: [38, 410, 1240], a7: [78.5, 9], in28: 160, prev: 1420 },
  { id: 'vid_d8',  d: -38, h: 8,  len: 58, q: false, hue: 190, title: 'Ice floats, and that is why fish survive winter', hook: 'Almost every solid sinks in its own liquid, but ice floats.', cover: 'Ice breaks the rule',
    yt: [null, 160, 520], missed1h: true, a7: [61.0, 3], in28: 70, prev: 600 },
  { id: 'vid_d9',  d: -34, h: 18, len: 27, q: true,  hue: 48,  title: 'Why does a spoon look bent in water?', hook: 'Is this spoon really bent?', cover: 'Bent or not?',
    yt: [55, 890, 2310], a7: [91.4, 19], in28: 340, prev: 2200, tk: { min: 30, n: [120, 1480, 3050] } },
  { id: 'vid_d10', d: -31, h: 12, len: 66, q: false, hue: 75,  title: 'Bananas are slightly radioactive, and that is fine', hook: 'The banana in your kitchen is a little radioactive.', cover: 'Radioactive snack',
    yt: [19, 240, 760], a7: [52.4, 5], in28: 290, prev: 470 },
  { id: 'vid_d11', d: -27, h: 19, len: 44, q: true,  hue: 300, title: 'Why does your voice sound weird on recordings?', hook: 'Why do you hate hearing your own voice?', cover: 'Is that me?',
    yt: [92, 1650, 4870], a7: [82.3, 41], in28: 6120, prev: 0, tk: { min: 25, n: [85, 640, 1120] } },
  { id: 'vid_d12', d: -24, h: 8,  len: 72, q: false, hue: 55,  title: 'Lightning is five times hotter than the Sun\'s surface', hook: 'A lightning bolt is hotter than the surface of the Sun.', cover: 'Hotter than the Sun',
    yt: [21, 980, 9640], a7: [71.9, 88], in28: 13800, prev: 0, surprise: true },
  { id: 'vid_d13', d: -20, h: 17, len: 39, q: false, hue: 10,  title: 'Your stomach replaces its inner lining every few days', hook: 'Your stomach lining is never more than a few days old.', cover: 'Brand new stomach',
    yt: [64, 1120, 2980], a7: [74.6, 22], in28: 3640, prev: 0 },
  { id: 'vid_d14', d: -17, h: 13, len: 24, q: true,  hue: 40,  title: 'What makes popcorn pop?', hook: 'What is inside a popcorn kernel that makes it explode?', cover: 'Pop!',
    yt: [47, 760, 1890], a7: [88.2, 13], in28: 2350, prev: 0, tk: { min: 20, n: null } },
  { id: 'vid_d1',  d: -12, h: 17, len: 42, q: true,  hue: 204, title: 'Why static electricity makes your hair stand up', hook: 'Ever rubbed a balloon on your hair and watched it rise?', cover: 'Hair vs balloon',
    yt: [130, 2840, 7420], a7: [84.0, 58], in28: 8960, prev: 0, tk: { min: 80, n: [210, 3900, 6800] } },
  { id: 'vid_d15', d: -9,  h: 9,  len: 51, q: false, hue: 45,  title: 'Twelve bees spend their whole lives making one teaspoon of honey', hook: 'One teaspoon of honey is the life\'s work of twelve bees.', cover: '12 bees, 1 spoon',
    yt: [33, 690, 1980], a7: [69.8, 14], in28: 2410, prev: 0 },
  { id: 'vid_d2',  d: -5,  h: 17, len: 38, q: false, hue: 350, title: 'The 3-second rule is a lie: what germs actually do', hook: 'Germs do not wait three seconds.', cover: 'Germs are fast',
    yt: [88, 1930, null], a7: [77.1, null], subs28: 31, in28: 4280, prev: 0 },
  { id: 'vid_d16', d: -2,  h: 18, len: 29, q: true,  hue: 160, title: 'Why do your fingers wrinkle in the bath?', hook: 'Why do your fingers wrinkle in water but your arms don\'t?', cover: 'Wrinkly fingers',
    yt: [140, 2410, null], a7: [89.5, null], subs28: 24, in28: 2690, prev: 0, tk: { min: 40, n: [60, 950, null] } }
];
/* made-up rates for the counters and the Analytics numbers (per view): likes, comments and shares a little higher for question
 * hooks; the surprise video was shared most. Engaged views follow how much of the video people watched. */
const rates = (s) => ({ like: s.surprise ? 0.052 : s.q ? 0.046 : 0.039, comment: s.q ? 0.0045 : 0.003, share: s.surprise ? 0.011 : s.q ? 0.006 : 0.0045, engaged: 0.40 + s.a7[0] * 0.0035 });
const TK = { like: 0.075, comment: 0.006, share: 0.009 };
const r0 = (x) => Math.round(x), r1 = (x) => Math.round(x * 10) / 10;

/**
 * The sample channel's published history and its numbers, relative to `ref` (now, or where a saved demo document's vid_d1 puts
 * "now" when it is migrated, so its dates stay where the owner saw them). Returns {videos, publishJobs, analytics, audit, experiments, experimentAudit (R45: the finished sample experiment and its lines), live}.
 * The channel's 28-day totals are the sums of its videos' rows for the same days (built here from those rows, so they always add up).
 */
export function demoHistory(ref = Date.now()) {
  const at = (d, h, m = 0) => calAt(ref, d, h, m);
  const ago = (hours) => new Date(ref - hours * HOUR).toISOString();
  const plus = (iso, ms) => new Date(Date.parse(iso) + ms).toISOString();
  const dayAdd = (iso, n) => { const x = new Date(iso); x.setDate(x.getDate() + n); return x; };
  const refreshed = ago(3.2), TZ = tz(), today = localYmd(ref);
  const from28 = localYmd(dayAdd(new Date(ref).toISOString(), -28)), to28 = localYmd(dayAdd(new Date(ref).toISOString(), -1));
  const prevFrom = localYmd(dayAdd(new Date(ref).toISOString(), -56)), prevTo = localYmd(dayAdd(new Date(ref).toISOString(), -29));
  const yt = { platform: 'youtube', channelId: DEMO_CHANNEL.id, account: DEMO_CHANNEL.title, source: 'demo' };
  const tk = { platform: 'tiktok', channelId: DEMO_TIKTOK.openId, account: DEMO_TIKTOK.account, source: 'demo' };
  const videos = [], publishJobs = [], analytics = [], rows28 = [];

  for (const s of SHORTS) {
    const pub = at(s.d, s.h), R = rates(s), both = !!s.tk, n = s.id.slice(4);
    videos.push(video({ id: s.id, title: s.title, stage: 'published', format: 'short', platforms: both || s.id === 'vid_d2' ? ['youtube', 'tiktok'] : ['youtube'], lengthSec: s.len,
      youtubeId: 'demo' + n.padStart(5, '0'), publishedAt: pub, thumb: 'grad:' + s.hue, cost: 0, hook: s.hook, coverText: s.cover, kind: DEMO_KINDS[s.id] || '', createdAt: plus(pub, -3 * DAY), updatedAt: pub, demo: true }));
    /* its YouTube record (published right away) and, where it went to TikTok, the TikTok one: posted from his phone, or "Only you" */
    const pid = s.id === 'vid_d1' ? 'pub_d1' : s.id === 'vid_d2' ? 'pub_d2' : 'pub_' + n;
    publishJobs.push(publishJob({ id: pid, videoId: s.id, platform: 'youtube', channelId: DEMO_CHANNEL.id, account: DEMO_CHANNEL.title, tz: TZ, idempotencyKey: `${s.id}:youtube:demo:v1`,
      action: 'publish', visibility: 'public', status: 'live', providerId: 'demo' + n.padStart(5, '0'), title: s.title, madeForKids: false, synthetic: false, paidPlacement: false,
      processing: 'succeeded', coverSet: true, quotaUnits: 51, attempts: 1, confirmedAt: plus(pub, -12 * 60e3), sentAt: plus(pub, -12 * 60e3), doneAt: pub, createdAt: plus(pub, -DAY), updatedAt: pub, demo: true,
      log: [{ at: pub, text: 'Published on YouTube (demo record: no real video)', kind: 'ok' }] }));
    if (s.tk) {
      const t = plus(pub, s.tk.min * 60e3), tid = s.id === 'vid_d1' ? 'pub_d1t' : 'pub_' + n + 't', only = !s.tk.n;
      publishJobs.push(publishJob({ id: tid, videoId: s.id, platform: 'tiktok', channelId: DEMO_TIKTOK.openId, account: DEMO_TIKTOK.account, idempotencyKey: `${s.id}:tiktok:demo:v1`, tz: TZ, title: s.title, demo: true,
        action: only ? 'private_post' : 'phone', status: only ? 'private_done' : 'live', processing: only ? 'succeeded' : '',
        tiktok: { nickname: 'Pocket Physics (demo)', privacy: only ? 'SELF_ONLY' : 'PUBLIC_TO_EVERYONE', aigc: false }, confirmedAt: plus(t, -20 * 60e3), sentAt: only ? plus(t, -20 * 60e3) : null, doneAt: t,
        createdAt: plus(pub, -DAY), updatedAt: t,
        log: only ? [{ at: plus(t, -20 * 60e3), text: 'Posting as Only you (demo record: nothing was sent to TikTok)', kind: 'info' }, { at: t, text: 'Posted on TikTok as Only you (demo record)', kind: 'ok' }]
          : [{ at: plus(t, -20 * 60e3), text: 'Ready for you to post from your phone. Nothing was sent to TikTok.', kind: 'ok' }, { at: t, text: 'You posted it from your phone (no link added) (demo record)', kind: 'ok' }] }));
    }
    /* YouTube: Tubeline's snapshots of the public counters at +1 hour, +24 hours and +7 days, only once that moment has passed */
    const day0 = localYmd(pub);
    ['1h', '24h', '7d'].forEach((age, i) => {
      const due = plus(pub, [HOUR, DAY, 7 * DAY][i]); if (Date.parse(due) > ref) return;   // younger than this age: still collecting
      const v = s.yt[i], base = { ...yt, id: `an_${n}_${age}`, scope: 'video', videoId: s.id, age, kind: 'counters', from: day0, to: localYmd(due), fetchedAt: due, publishedAt: pub };
      if (i === 0 && s.missed1h) { analytics.push(analyticsSnapshot({ ...base, missing: true, missingWhy: MISSED_PC_OFF })); return; }
      analytics.push(analyticsSnapshot({ ...base, metrics: { views: v, likes: r0(v * R.like), comments: r0(v * R.comment) } }));
    });
    /* YouTube Analytics, first 7 days: the publish day plus the next 6 (local calendar days), once all 7 days are over */
    const end7 = localYmd(dayAdd(pub, 6));
    if (s.a7[1] != null && end7 < today) {
      const v7 = s.yt[2], pct = s.a7[0];
      analytics.push(analyticsSnapshot({ ...yt, id: `an_${n}_a7`, scope: 'video', videoId: s.id, age: '7d', kind: 'days', from: day0, to: end7, fetchedAt: refreshed,
        metrics: { engagedViews: r0(v7 * R.engaged), avgViewPct: pct, avgViewDurationSec: r1(pct * s.len / 100), subscribersGained: s.a7[1], shares: r0(v7 * R.share) } }));
    }
    /* the video's share of the channel's last 28 days (and of the 28 days before), YouTube Analytics day rows */
    const subsRate = s.a7[1] != null ? s.a7[1] / s.yt[2] : s.subs28 / s.in28, dur = s.a7[0] * s.len / 100;
    const row = { views: s.in28, engagedViews: r0(s.in28 * R.engaged), likes: r0(s.in28 * R.like), comments: r0(s.in28 * R.comment), shares: r0(s.in28 * R.share),
      subscribersGained: r0(s.in28 * subsRate), watchMinutes: r0(s.in28 * dur / 60), avgViewPct: s.a7[0], avgViewDurationSec: r1(dur),
      viewsPrev: s.prev, subscribersPrev: r0(s.prev * subsRate), watchMinutesPrev: r0(s.prev * dur / 60) };
    if (s.in28) { rows28.push(row); analytics.push(analyticsSnapshot({ ...yt, id: `an_${n}_28`, scope: 'video', videoId: s.id, age: '28d', kind: 'days', from: from28, to: to28, fetchedAt: refreshed, metrics: row })); }
    /* TikTok: the same three snapshots of a public post's counters (views, likes, comments, shares). Only you: none to take. */
    if (s.tk) {
      const t = plus(pub, s.tk.min * 60e3);
      ['1h', '24h', '7d'].forEach((age, i) => {
        const due = plus(t, [HOUR, DAY, 7 * DAY][i]); if (Date.parse(due) > ref) return;
        const base = { ...tk, id: `an_${n}_t${age}`, scope: 'video', videoId: s.id, age, kind: 'counters', from: localYmd(t), to: localYmd(due), fetchedAt: due, publishedAt: t };
        if (!s.tk.n) { analytics.push(analyticsSnapshot({ ...base, missing: true, missingWhy: TIKTOK_PRIVATE_WHY })); return; }
        const v = s.tk.n[i]; if (v == null) return;
        analytics.push(analyticsSnapshot({ ...base, metrics: { views: v, likes: r0(v * TK.like), comments: r0(v * TK.comment), shares: r0(v * TK.share) } }));
      });
    }
  }

  /* the channel's last 28 days = the sum of its videos' rows for those days; average % viewed and duration weighted by views */
  const sum = (k) => rows28.reduce((a, r) => a + r[k], 0), views = sum('views'), prevViews = sum('viewsPrev');
  const wpct = (k) => r1(rows28.reduce((a, r) => a + r[k] * r.avgViewPct, 0) / Math.max(1, rows28.reduce((a, r) => a + r[k], 0)));
  analytics.unshift(analyticsSnapshot({ ...yt, id: 'an_ch28', scope: 'channel', age: '28d', kind: 'days', from: from28, to: to28, fetchedAt: refreshed,
    metrics: { views, engagedViews: sum('engagedViews'), likes: sum('likes'), comments: sum('comments'), shares: sum('shares'), subscribersGained: sum('subscribersGained'),
      watchMinutes: sum('watchMinutes'), watchHours: r0(sum('watchMinutes') / 60), avgViewPct: wpct('views'), avgViewDurationSec: r1(sum('watchMinutes') * 60 / Math.max(1, views)),
      videos: rows28.length,
      /* the 28 days before (prevFrom..prevTo): the channel's first 4 Shorts went out then */
      prevFrom, prevTo, viewsPrev: prevViews, subscribersPrev: sum('subscribersPrev'), watchHoursPrev: r0(sum('watchMinutesPrev') / 60), avgViewPctPrev: wpct('viewsPrev') } }));
  /* the channel's audience age groups over the same 28 days: made-up shares of logged-in viewers (YouTube's "Viewer demographics"
   * gives percentages, not counts, and none for a channel too small to pass its unpublished privacy limit; PROVIDERS 4f) */
  analytics.push(analyticsSnapshot({ ...yt, id: 'an_aud28', scope: 'channel', age: '28d', kind: 'audience', from: from28, to: to28, fetchedAt: refreshed,
    metrics: { age13to17: 9.4, age18to24: 27.1, age25to34: 31.6, age35to44: 16.2, age45to54: 8.3, age55to64: 4.9, age65plus: 2.5 } }));
  /* TikTok account totals (from the account, not added up by Tubeline): followers, and likes across all its public posts */
  const tkLikes = SHORTS.filter(s => s.tk?.n).reduce((a, s) => a + r0((s.tk.n[2] ?? s.tk.n[1]) * TK.like), 0);
  analytics.push(analyticsSnapshot({ ...tk, id: 'an_tk_acct', scope: 'account', kind: 'account', age: '', from: '', to: '', fetchedAt: refreshed, metrics: { followers: 286, likes: r0(tkLikes * 1.08) } }));

  /* R45: one finished sample experiment, so the demo shows the loop closed: two days before "Why static electricity makes your hair
   * stand up" went out, an experiment "open with a question" was made for it (it did open with one), measured at 24 hours against
   * the uploads that had their 24-hour number by then. The result words are the Live engine's template (live-demo.js
   * experimentResult; its selfCheck checks they match). Made up for the sample channel, like every number here.
   * L2 (Wave 6): these hand-worked numbers are only the fallback. store.js works the baseline and the result words out again with the
   * Live engine's one rule (baselineFor, read as the workspace stood when the experiment was created; then experimentResult) whenever
   * fresh demo data is made, and migration 9 -> 10 does the same for a saved demo (contracts.js applyDemoExperimentRule). */
  const xs = SHORTS.find(s => s.id === 'vid_d1'), xCreated = at(xs.d - 2, 10), xPub = at(xs.d, xs.h);
  const base = SHORTS.filter(s => s.id !== xs.id && s.yt[1] != null && Date.parse(plus(at(s.d, s.h), DAY)) <= Date.parse(xCreated));
  const bv = base.map(s => s.yt[1]).sort((a, b) => a - b), bn = bv.length, bmid = bn % 2 ? bv[(bn - 1) / 2] : Math.round((bv[bn / 2 - 1] + bv[bn / 2]) / 2);
  const xv = xs.yt[1], beat = bv.filter(b => xv > b).length, xAt = plus(xPub, DAY), tail = ` at 24 hours (n = ${bn}${bn < 20 ? '; small sample' : ''})`;
  const xWords = beat === bn ? `better than all ${bn} similar uploads${tail}` : beat === 0 ? `not better than any of the ${bn} similar uploads${tail}` : `better than ${beat} of ${bn} similar uploads${tail}`;
  const experiments = Date.parse(xAt) <= ref ? [experiment({ id: 'xp_demo1', videoId: xs.id, createdFrom: { videoId: '', driverId: 'hook:question:youtube:24h:views' },
    hypothesis: 'Videos that open with a question may get more views at 24 hours', change: { field: 'hook', from: '', to: 'open with a question' }, metric: 'views', age: '24h', platform: 'youtube',
    baseline: { middle: bmid, low: bv[0], high: bv[bn - 1], n: bn, videoIds: base.map(s => s.id) }, status: 'done',
    result: { value: xv, betterThan: beat, of: bn, words: xWords, at: xAt }, demo: true, createdAt: xCreated, updatedAt: xAt })] : [];
  const newest = SHORTS[SHORTS.length - 1];
  /* the sample experiment's activity lines: demoWorkspace adds them (a migrated document keeps its own list, with no sample) */
  const experimentAudit = experiments.length ? [
      auditEvent({ at: xCreated, actor: 'system', action: 'experiment.create', target: xs.id, detail: `Sample experiment that comes with the demo: Videos that open with a question may get more views at 24 hours. It changes the hook of "${xs.title}" and measures views 24 hours after it goes out (demo)`, link: '#/live?xp=xp_demo1' }),
      auditEvent({ at: xAt, actor: 'system', action: 'experiment.update', target: xs.id, detail: `Experiment "Videos that open with a question may get more views at 24 hours": finished: ${xWords} (demo)`, link: '#/live?xp=xp_demo1' })] : [];
  const audit = [
    auditEvent({ at: at(newest.d, newest.h), actor: 'system', action: 'publish.live', target: newest.id, detail: `Published "${newest.title}" (demo)`, link: '#/publishing/' + newest.id })
  ];
  return { videos, publishJobs, analytics, audit, experiments, experimentAudit, live: { lastOkAt: refreshed, lastTryAt: refreshed, status: 'ok', error: '', problem: '' } };
}

/* ---------- Wave 6 (docs/WAVE6-BRIEF.md "Data"): the sample's Shorts plan and Money route. Made up for the sample channel. ----------
 * Placed relative to `ref` (the history's "today"), like demoHistory, so a migrated document's dates stay where the owner saw them. */
/** Shorts plan steps the sample ticked, by plan week (js/plan-data.js ids). Weeks 1 to 5 are done except sp-related (so week 3 shows
 *  Catch up) and sp-amazon-when (shown only to an Amazon Associates link; the sample's link is its own offer). Week 6: two of four. */
const DEMO_TICKS = [
  ['sp-pick-link', 'sp-hub', 'sp-advanced', 'sp-yt-link', 'sp-tt-account', 'sp-ideas'],
  ['sp-first-short', 'sp-post-w2', 'sp-money-line', 'sp-labels'],
  ['sp-hub-short', 'sp-post-w3', 'sp-clean-file'],
  ['sp-post-w4', 'sp-baseline', 'sp-first-xp', 'sp-clicks'],
  ['sp-own-offer', 'sp-offer-short', 'sp-post-w5'],
  ['sp-xp-read', 'sp-money-check-1']
];
export const DEMO_PLAN_DAYS = 45;   // the sample's plan started 45 days before "today": week 7 of 10
/** The sample's Shorts plan: {start, ticks, startedAt, restartedAt}. Ticks fall on days of their own week, all in the past. */
export function demoShortsPlan(ref = Date.now()) {
  const day0 = -DEMO_PLAN_DAYS, ticks = {};
  DEMO_TICKS.forEach((ids, w) => ids.forEach((id, i) => { ticks[id] = calAt(ref, day0 + w * 7 + Math.min(6, w === 5 ? 2 + i * 2 : i), 19, 30); }));
  return { start: localYmd(calAt(ref, day0, 12)), ticks, startedAt: calAt(ref, day0, 9), restartedAt: null };
}
/** The sample's Money route: its own small offer as the money link, one paid link on its link page, a personal TikTok account (286
 *  followers in an_tk_acct, so its bio link is not on yet) and one money check for days -36..-7 that is NOT profitable. Addresses
 *  end in .example (they never open anything) and are kept as plain text. */
export function demoMoney(ref = Date.now()) {
  const cards = 'Pocket Physics experiment cards (demo)';
  return {
    link: { kind: 'own', name: cards, program: '', programName: '', hubUrl: 'pocketphysics.example/links (demo)' },
    tiktokAccount: 'personal',
    offer: { name: cards, promise: 'Twelve printable cards, each a two-minute experiment with things from your kitchen (demo).', price: '$4 (demo)', where: 'pocketphysics.example/cards (demo)' },
    hub: { items: [
      { id: 'hub_demo_own', label: cards, kind: 'own', url: 'pocketphysics.example/cards (demo)' },
      { id: 'hub_demo_paid1', label: 'Plasma ball (demo)', kind: 'paid', url: 'shop.example/plasma-ball (demo)' }] },
    checks: [{ id: 'mc_demo1', from: localYmd(calAt(ref, -36, 12)), to: localYmd(calAt(ref, -7, 12)), earned: 6.40, spent: 9.00, clicks: 38, sales: 2,
      note: 'Made up for the sample channel (demo).', source: 'demo', at: calAt(ref, -6, 19, 30) }],
    demo: true
  };
}
/** What the sample's Shorts earn from (video.money). vid_d12 earns from an affiliate link: its YouTube record's description carries the
 *  money line, and its paid product placement answer is Yes. The sample's other Shorts that are out or scheduled earn from nothing
 *  (contracts.js migration 9 -> 10 and demoWorkspace); the example project and its practice copies stay unanswered. */
export const DEMO_VIDEO_MONEY = Object.freeze({
  vid_d12: { kind: 'affiliate', product: 'Plasma ball (demo)', description: 'The plasma ball from this Short is linked on my channel page. Paid link: I earn if you buy.\n\n#science #lightning #physics' }
});
/** Fill in video.money for the sample's records (and vid_d12's YouTube description): demoWorkspace and migration 9 -> 10.
 *  keep(v): true for a video whose answer must stay as it is (migration: one that already had an answer). */
export function demoVideoMoney(videos, publishJobs, keep = () => false) {
  for (const v of videos) {
    if (!v.demo || keep(v)) continue;
    const m = DEMO_VIDEO_MONEY[v.id] || (['published', 'scheduled'].includes(v.stage) && !v.seed && !v.copyOf ? { kind: 'none', product: '' } : null);
    if (!m) continue;
    v.money = { kind: m.kind, product: m.product };
    if (m.description) for (const j of publishJobs) if (j.videoId === v.id && j.platform === 'youtube' && j.demo && !j.description) { j.description = m.description; if (m.kind === 'affiliate') j.paidPlacement = true; }
  }
}

export function demoWorkspace() {
  const ref = Date.now(), DAYMS = DAY;
  const at = (d, h, m = 0) => calAt(ref, d, h, m);
  const ago = (hours) => new Date(ref - hours * HOUR).toISOString();
  const H = demoHistory(ref), TZ = tz();
  const videos = [
    ...H.videos,
    video({ id: 'vid_d3', title: 'Can you hear a black hole?', stage: 'scheduled', format: 'short', platforms: ['youtube'], lengthSec: 51, scheduledFor: at(2, 17), thumb: 'grad:262', cost: 0.45, hook: 'Can you hear a black hole?', coverText: 'Black hole sound', kind: DEMO_KINDS.vid_d3, demo: true }),
    video({ id: 'vid_d6', ideaId: 'idea_d1', title: 'What if the Moon disappeared tonight?', stage: 'draft', format: 'short', platforms: ['youtube', 'tiktok'], lengthSec: 45, thumb: 'grad:230', demo: true, seed: 'moon' })
  ];
  /* the first two demo records kept their made-up costs from Wave 1 */
  for (const [id, c] of [['vid_d1', 0.4], ['vid_d2', 0.35]]) { const v = videos.find(x => x.id === id); if (v) v.cost = c; }
  const ideas = [
    idea({ id: 'idea_d1', batchId: 'b_demo1', videoId: 'vid_d6', title: 'What if the Moon disappeared tonight?', payoff: 'In under a minute: what changes first, and what stays the same, if the Moon vanished', hook: 'If the Moon vanished tonight, what would you notice first?', audience: 'Curious adults', format: 'short', why: 'The example project that comes with the demo: three short takes can be made from it (demo data).', evidence: [{ kind: 'preference', label: 'Example draft included with the demo' }], status: 'draft', demo: true })
  ];
  /* Publish jobs: the published Shorts' records (demoHistory) and the scheduled one. No real video exists, so no link. */
  const publishJobs = [
    ...H.publishJobs,
    publishJob({ id: 'pub_d3', videoId: 'vid_d3', platform: 'youtube', channelId: DEMO_CHANNEL.id, account: DEMO_CHANNEL.title, tz: TZ, madeForKids: false, synthetic: false, paidPlacement: false,
      processing: 'succeeded', coverSet: true, quotaUnits: 51, attempts: 1, demo: true, idempotencyKey: 'vid_d3:youtube:demo:v1', action: 'schedule', visibility: 'private', publishAt: at(2, 17), status: 'scheduled', providerId: 'demo00003', title: 'Can you hear a black hole?',
      confirmedAt: at(-1, 10, 30), sentAt: at(-1, 10, 30), doneAt: at(-1, 10, 32), log: [{ at: at(-1, 10, 32), text: 'Uploaded as Private. YouTube releases it at the time you set (demo record: no real video).', kind: 'ok' }] })
  ];
  const audit = [
    auditEvent({ at: at(-5, 17), actor: 'system', action: 'publish.live', target: 'vid_d2', detail: 'Published "The 3-second rule is a lie: what germs actually do" (demo)', link: '#/publishing/vid_d2' }),
    ...H.audit, ...H.experimentAudit,
    auditEvent({ at: at(-1, 10, 30), actor: 'owner', action: 'publish.schedule', target: 'vid_d3', detail: 'Scheduled "Can you hear a black hole?" privately for release (demo)', link: '#/publishing/vid_d3' }),
    auditEvent({ at: at(-2, 15, 5), actor: 'system', action: 'idea.save_draft', target: 'idea_d1', detail: 'Example draft "What if the Moon disappeared tonight?" added with the demo (demo)', link: '#/research?tab=ideas&idea=idea_d1' }),
    auditEvent({ at: ago(3.2), actor: 'system', action: 'analytics.refresh', target: 'channel', detail: 'Channel numbers refreshed for the last 28 days (demo)', link: '#/live?range=28d' })
  ];
  demoVideoMoney(videos, publishJobs);
  /* Wave 8: the brands (Pocket Physics from the connections above, the two example brands), as migration 13 -> 14 gives them */
  return addBrands(workspace({
    mode: 'demo',
    shortsPlan: demoShortsPlan(ref), money: demoMoney(ref),
    profile: { name: '', niche: 'Everyday science explained', subtopics: ['physics', 'biology', 'space'], audience: 'Curious adults, English', format: 'short', platforms: ['youtube', 'tiktok'], lengthSec: 45, cadencePerWeek: 2, budgetPerVideo: 5, budgetPerMonth: 40 },
    setup: { step: 0, done: false, skipped: [] },
    connections: {
      youtube: { status: CONN.OK, account: DEMO_CHANNEL.title, channelId: DEMO_CHANNEL.id, verifiedChannelId: DEMO_CHANNEL.id, scopes: ['youtube.readonly (demo)'], lastOkAt: ago(3.2), lastTestAt: ago(3.2), demo: true },
      tiktok: { status: CONN.OK, account: DEMO_TIKTOK.account, channelId: DEMO_TIKTOK.openId, scopes: ['user.info.basic (demo)'], lastOkAt: ago(3.2), lastTestAt: ago(3.2), demo: true },
      elevenlabs: { status: CONN.SKIPPED, demo: true }
    },
    plan: { start: localYmd(ref - 24 * DAYMS), ticks: { w1a: 1, w1b: 1, w1c: 1, w1d: 1, n1: 1, w2a: 1, w2b: 1, w2c: 1, w2d: 1, w3a: 1, w5b: 1, w3c: 1, s2: 1, w3b: 1, v4: 1 } },
    ideas, videos, publishJobs, analytics: H.analytics, audit, experiments: H.experiments, metaEdits: [], live: liveState(H.live)
  }));
}

/* ---------- Wave 8 (docs/WAVE8-BRIEF.md "Example data"): brands and accounts ----------
 * The demo's own channel becomes the brand "Pocket Physics (demo)" (its YouTube channel and TikTok account, no Instagram yet), and
 * two made-up example brands show a network of accounts: "Untold Games (example)" (fan lore, fan-made, never canon) and "Home Fit
 * Basics (example)" (beginner home fitness, strict health-claim checks), 3 accounts each. Every handle, id and number is MADE UP
 * and labelled. No hashtags in any caption (the owner: "lets try and get on the feed first"). Wave 9 fixed the Wave 8 note that the
 * example posts were made for the day the demo was made only: demoExamplePosts makes them for yesterday, today and the next two days,
 * and rollDemoDay makes them again whenever the demo is opened on a later day (posts he changed stay as they are). Called by contracts.js (migration 13 -> 14 and
 * brandsFromConnections) with the workspace document being built. */
export const DEMO_BRAND_IDS = Object.freeze({ pp: 'brand_pocket_physics', ug: 'brand_untold_games', hf: 'brand_home_fit' });
export const EXAMPLE_WORDS = 'Example: a made-up brand. Nothing here is real or sent anywhere.';
export function demoBrandsSeed(w = {}, ref = Date.now()) {
  const owner = w.ownerId || 'owner_demo', dayAgo = (d) => localYmd(ref - d * DAY), { pp, ug, hf } = DEMO_BRAND_IDS;
  const an = Array.isArray(w.analytics) ? w.analytics : [], ch = an.find(a => a.id === 'an_ch28')?.metrics || {}, tk = an.find(a => a.id === 'an_tk_acct')?.metrics || {};
  const tkViews = an.filter(a => a.platform === 'tiktok' && a.scope === 'video' && a.metrics?.views != null).reduce((m, a) => (m[a.videoId] = Math.max(m[a.videoId] || 0, a.metrics.views), m), {});
  const asOf = an.find(a => a.id === 'an_ch28')?.fetchedAt || new Date(ref).toISOString();
  const ptz = w.profile?.timezone || tz();
  const legacy = { id: pp, ownerId: owner, name: 'Pocket Physics (demo)', slug: 'pocket-physics', logo: { initials: 'PP', colour: '#C70028', shape: 'round' }, niche: w.profile?.niche || 'Everyday science explained',
    audience: 'Curious adults (demo)', language: 'English', timeZone: ptz, rules: 'general', googleGroup: 'Google login 1', createdAt: new Date(ref - 60 * DAY).toISOString(),
    fingerprint: { voice: 'This browser’s own voice (demo)', music: 'None', look: 'Bold captions over simple diagrams', scriptShape: 'Question, three steps, answer' },
    whatWorks: { line: 'Question openings and evening posts tended to do better (demo numbers, 12 Shorts).', n: 12, source: 'demo', chart: [{ label: 'Question', value: 1640 }, { label: 'Statement', value: 1120 }] }, demo: true };
  const legacyNumbers = {
    youtube: { source: 'demo', asOf, followers: (ch.subscribersGained || 0) + (ch.subscribersPrev || 0), followers28: ch.subscribersGained ?? null, viewsToday: null, views7: null, views28: ch.views ?? null, viewsStart: (ch.views || 0) + (ch.viewsPrev || 0) || null },
    tiktok: { source: 'demo', asOf, followers: tk.followers ?? null, followers28: null, viewsToday: null, views7: null, views28: null, viewsStart: Object.values(tkViews).reduce((a, b) => a + b, 0) || null } };
  const B = (x) => ({ ownerId: owner, demo: true, example: true, createdAt: new Date(ref - 40 * DAY).toISOString(), ...x });
  const brands = [
    B({ id: ug, name: 'Untold Games (example)', slug: 'untold-games', logo: { initials: 'UG', colour: '#8B3F99', shape: 'cut' }, niche: 'Fan lore: the untold Hunger Games years. Fan-made, for fans.',
      audience: 'Fans of the books and films. Never “for kids” or “for everyone”. Made for kids: No.', language: 'English', timeZone: 'America/New_York', rules: 'fan-lore', googleGroup: 'Google login 1',
      fingerprint: { voice: 'One AI narrator voice, labelled AI (example)', music: 'Own orchestral bed (example)', look: 'Blocky game-style 3D, own characters, no Roblox logo', scriptShape: 'Year, arena, twist, fan-made ending' },
      notAffiliated: 'Fan-made. Not affiliated with or endorsed by Lionsgate, Suzanne Collins, Scholastic or Roblox.',
      whatWorks: { line: 'Videos that name the Games year in the first line kept more viewers past 3 seconds (example numbers, 9 videos).', n: 9, chart: [{ label: 'Year first', value: 71 }, { label: 'Other', value: 58 }] } }),
    B({ id: hf, name: 'Home Fit Basics (example)', slug: 'home-fit', logo: { initials: 'HF', colour: '#0F7B7D', shape: 'round' }, niche: 'Beginner workouts at home, with diet basics',
      audience: 'Adult beginners and people trying to lose weight. Every claim has a source; no fast weight-loss promises.', language: 'English', timeZone: 'America/Chicago', rules: 'health', googleGroup: 'Google login 1',
      fingerprint: { voice: 'Bright coach narrator (example)', music: 'Light beat bed (example)', look: 'An animated figure shows each move', scriptShape: 'Move, why it works, source' },
      whatWorks: { line: 'Morning posts on TikTok got about twice the views of evening posts (example numbers, 14 videos).', n: 14, chart: [{ label: 'Morning', value: 3900 }, { label: 'Evening', value: 1900 }] } })
  ];
  /* spark: views per day for the last 14 days (made up) */
  const sp = (start, step, wob = 0) => Array.from({ length: 14 }, (_, i) => Math.max(0, Math.round(start + step * i + (i % 3 === 0 ? -wob : wob))));
  const A = (x) => ({ ownerId: owner, demo: true, example: true, connection: { status: 'connected', demo: true }, createdAt: new Date(ref - 40 * DAY).toISOString(), ...x, numbers: { source: 'example', asOf: new Date(ref - 2 * HOUR).toISOString(), ...x.numbers } });
  const accounts = [
    A({ id: 'acct_ug_yt', brandId: ug, platform: 'youtube', handle: '@untoldgames.example', platformId: 'UCexample0000000000000001', capPerDay: 2, ramp: { startedAt: dayAgo(16) }, slots: { times: ['10:30', '15:00'], suggestedAt: dayAgo(16), lockedAt: dayAgo(15) }, pattern: DEMO_PATTERNS.acct_ug_yt,
      numbers: { followers: 212, followers28: 168, viewsToday: 4100, views7: 23800, views28: 61000, viewsStart: 64800, spark: sp(1200, 230, 150) } }),
    A({ id: 'acct_ug_tt', brandId: ug, platform: 'tiktok', handle: '@untoldgames.ex', platformId: 'example-open-id-ug', capPerDay: 2, ramp: { startedAt: dayAgo(16) }, slots: { times: ['12:30', '18:00'], suggestedAt: dayAgo(16), lockedAt: dayAgo(15) }, pattern: DEMO_PATTERNS.acct_ug_tt,
      numbers: { followers: 1480, followers28: 1190, viewsToday: 9600, views7: 51200, views28: 132000, viewsStart: 141500, spark: sp(3000, 480, 300) } }),
    A({ id: 'acct_ug_ig', brandId: ug, platform: 'instagram', handle: '@untold.games.ex', platformId: 'example-ig-user-ug', capPerDay: 2, ramp: { startedAt: dayAgo(3) }, slots: { times: ['19:00'], suggestedAt: dayAgo(3), lockedAt: null },
      numbers: { followers: 96, followers28: 96, viewsToday: 700, views7: 3100, views28: 3100, viewsStart: 3100, spark: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 600, 900, 700] } }),
    A({ id: 'acct_hf_yt', brandId: hf, platform: 'youtube', handle: '@homefitbasics.example', platformId: 'UCexample0000000000000002', capPerDay: 3, ramp: { startedAt: dayAgo(38) }, slots: { times: ['09:00', '13:30', '18:00'], suggestedAt: dayAgo(38), lockedAt: dayAgo(37) },
      numbers: { followers: 318, followers28: 141, viewsToday: 5200, views7: 30400, views28: 118000, viewsStart: 162000, spark: sp(3600, 120, 400) } }),
    A({ id: 'acct_hf_tt', brandId: hf, platform: 'tiktok', handle: '@homefitbasics.ex', platformId: 'example-open-id-hf', capPerDay: 2, ramp: { startedAt: dayAgo(38) }, slots: { times: ['11:00', '16:30'], suggestedAt: dayAgo(38), lockedAt: dayAgo(37) }, pattern: DEMO_PATTERNS.acct_hf_tt,
      numbers: { followers: 2210, followers28: 820, viewsToday: 7400, views7: 44900, views28: 171000, viewsStart: 233000, spark: sp(5400, 160, 500) } }),
    A({ id: 'acct_hf_ig', brandId: hf, platform: 'instagram', handle: '@home.fit.basics.ex', platformId: 'example-ig-user-hf', capPerDay: 2, ramp: { startedAt: dayAgo(38) }, slots: { times: ['12:00', '20:00'], suggestedAt: dayAgo(38), lockedAt: dayAgo(37) },
      health: { state: 'check', why: 'The weekly Account Status check in the Instagram app is due (example).', at: new Date(ref - 5 * HOUR).toISOString() },
      numbers: { followers: 540, followers28: 210, viewsToday: 1900, views7: 9800, views28: 37000, viewsStart: 52000, spark: sp(1100, 60, 200) } })
  ];
  /* Wave 9: the example posts are made by demoExamplePosts (from the accounts' own patterns and times), not here */
  const posts = [];
  const F = (x) => ({ ownerId: owner, demo: true, example: true, draftedBy: 'demo', ...x });
  const finished = [
    F({ id: 'fin_ug_43', brandId: ug, source: 'folder', fileName: 'untold-43rd-flooded-city.mp4', title: 'What happened in the 43rd Hunger Games? (fan-made)', lengthSec: 72, year: 43, aiVoice: true, aiVisuals: true,
      series: { name: 'The 43rd Games', part: 1, of: 2 }, cover: { text: 'THE 43RD GAMES', hue: 285 }, madeAt: new Date(ref - 50 * 60e3).toISOString(),
      facts: [{ text: 'Tributes are chosen at the reaping, one boy and one girl from each district.', kind: 'official', source: 'The Hunger Games (novel), chapter 1' }, { text: 'The 43rd arena was a flooded city.', kind: 'fan-made' }, { text: 'The victor was Mara of District 7.', kind: 'fan-made' }],
      captions: { youtube: { title: 'What happened in the 43rd Hunger Games? Part 1 (fan-made)', description: 'A fan-made story of the 43rd Games: the flooded city arena. The arena and the victor are invented by fans; official facts are stated as facts. Fan-made. Not affiliated with or endorsed by Lionsgate, Suzanne Collins, Scholastic or Roblox.' },
        tiktok: 'The 43rd Hunger Games nobody told you about, part 1. A fan-made story: invented events, labelled in the video. Not affiliated with Lionsgate, Suzanne Collins or Scholastic.',
        instagram: 'The 43rd Games, fan-made: a flooded city arena and the tribute who learned to swim in the dark. Invented events, clearly labelled. Not affiliated with Lionsgate, Suzanne Collins or Scholastic.' } }),
    F({ id: 'fin_hf_bed', brandId: hf, source: 'folder', fileName: 'homefit-3-moves-bed.mp4', title: '3 beginner moves you can do next to your bed', lengthSec: 64, aiVoice: true, aiVisuals: true, cover: { text: '3 MOVES BY YOUR BED', hue: 178 }, madeAt: new Date(ref - 2.4 * HOUR).toISOString(),
      facts: [{ text: 'Adults need at least 150 minutes of moderate activity a week.', kind: 'claim', source: 'CDC physical activity guidelines (example source)' }, { text: 'Muscle-strengthening work twice a week is recommended.', kind: 'claim', source: 'WHO guidelines on physical activity (example source)' }],
      captions: { youtube: { title: '3 beginner moves you can do next to your bed', description: 'Start small: three moves, no equipment. Sources: CDC and WHO activity guidelines. Talk to your doctor before starting if you have a health condition.' },
        tiktok: 'No gym, no gear: 3 moves next to your bed. Sources in the video.', instagram: 'Three beginner moves you can do next to your bed. Sources shown in the video (CDC, WHO).' } }),
    F({ id: 'fin_hf_band', brandId: hf, source: 'folder', fileName: 'homefit-band-small-room.mp4', title: 'A resistance band workout for small rooms', lengthSec: 69, paid: true, aiVoice: true, aiVisuals: true, cover: { text: 'ONE BAND, SMALL ROOM', hue: 190 }, madeAt: new Date(ref - 26 * HOUR).toISOString(),
      facts: [{ text: 'Resistance bands can be used for muscle-strengthening exercise.', kind: 'claim', source: 'NHS strength exercises page (example source)' }, { text: 'Burn fat in 7 days with this band.', kind: 'claim' }],
      captions: { youtube: { title: 'A resistance band workout for small rooms', description: 'Ad: I earn from the band link on my profile. A 6-move band workout for a small room. Source: NHS strength exercises.' },
        tiktok: 'Ad: I earn from the band link in my profile. 6 moves, one band, a small room. Burn fat in 7 days!', instagram: 'Six moves, one band, a small room. Link in bio.' } }),
    F({ id: 'fin_none_1402', brandId: '', source: 'folder', fileName: 'export_1402.mp4', title: 'export_1402.mp4', lengthSec: 63, cover: { text: '', hue: 0 }, madeAt: new Date(ref - 9 * 60e3).toISOString(), draftedBy: '' })
  ];
  const personal = [{ id: 'pers_demo_tt', ownerId: owner, platform: 'tiktok', handle: '@your.personal.tt', demo: true }, { id: 'pers_demo_ig', ownerId: owner, platform: 'instagram', handle: '@your.personal.ig', demo: true }];
  return { legacy, legacyHandles: { youtube: DEMO_CHANNEL.handle }, legacyStart: dayAgo(60), legacyNumbers,
    legacySlots: { youtube: { times: ['17:00'], suggestedAt: dayAgo(60), lockedAt: dayAgo(59) }, tiktok: { times: ['18:30'], suggestedAt: dayAgo(60), lockedAt: dayAgo(59) } },
    brands, accounts, personal, finished, posts };
}

/* ---------- Wave 9 (docs/WAVE9-BRIEF.md "Example data"): weekday patterns and example posts that never go stale ---------- */
/** Example weekday patterns (Monday first): fewer posts at the weekend. The other example accounts post their number every day. */
export const DEMO_PATTERNS = Object.freeze({ acct_ug_yt: [2, 2, 2, 2, 2, 1, 1], acct_ug_tt: [2, 2, 2, 2, 2, 1, 2], acct_hf_tt: [2, 2, 2, 2, 2, 1, 1] });
const EX_TITLES = {
  'fan-lore': ['The 43rd Games: the flooded arena (fan-made)', 'The 22nd Games: the glass desert (fan-made)', 'The 31st Games: the cold arena (fan-made)', 'The 58th Games: the clock tower (fan-made)',
    'The 12th Games: the salt flats (fan-made)', 'The 67th Games: the sunken train (fan-made)', 'The 36th Games: the mirror maze (fan-made)', 'The 19th Games: the ash forest (fan-made)'],
  health: ['Wall push-ups, step by step', 'How much water? What the sources say', 'A 5-minute stretch before bed', 'Chair squats for beginners', 'Walking breaks at your desk', 'Three ways to start moving at home',
    'Breathing while you work out', 'A gentle warm-up for stiff mornings']
};
/** The example caption of one post (its platform's): fan lore says fan-made and not affiliated; health says where the sources are. */
function exampleCaption(b, platform, title) {
  if (b.rules === 'fan-lore') {
    const line = 'A fan-made story: invented events are labelled in the video; official facts are stated as facts.';
    return platform === 'youtube' ? { title, text: `${line} ${b.notAffiliated}` } : { title: '', text: `${title}. ${line} Not affiliated with Lionsgate, Suzanne Collins or Scholastic.` };
  }
  const line = 'For beginners, no equipment. Sources are shown in the video.';
  return platform === 'youtube' ? { title, text: `${line} Talk to your doctor before starting if you have a health condition.` } : { title: '', text: `${title}. ${line}` };
}
/** The example posts of the example accounts, for yesterday, today, tomorrow (one post per account) and nothing the day after (so
 *  Plan the next 3 days has room). Each day uses slotsForDay, the same rule real planning uses (weekday pattern, ramp, his quiet hours).
 *  The same video goes to a brand's three accounts. Yesterday: posted, except one missed (Home Fit Basics' Instagram, still to post)
 *  and one skipped (Untold Games' TikTok). Today: a time more than an hour ago is posted; later ones are planned. All made up. */
export function demoExamplePosts(w, ref = Date.now()) {
  const out = [], owner = w.ownerId || 'owner_demo';
  for (const a of (w.accounts || []).filter(x => x.example)) {
    const b = (w.brands || []).find(x => x.id === a.brandId); if (!b) continue;
    const titles = EX_TITLES[b.rules] || EX_TITLES.health;
    [-1, 0, 1].forEach((d, di) => {
      const ymd = ymdIn(b.timeZone, ref + d * DAY), sl = slotsForDay(w, a, ymd).slots.slice(0, d === 1 ? 1 : 9);
      sl.forEach((s, i) => {
        const title = titles[(di * 3 + i) % titles.length], last = i === sl.length - 1;
        let state = d < 0 ? 'posted' : d === 0 && Date.parse(s.at) < ref - HOUR ? 'posted' : 'planned';
        if (d < 0 && a.id === 'acct_hf_ig' && last) state = 'planned';   // missed yesterday: still in Needs you as Post now
        if (d < 0 && a.id === 'acct_ug_tt' && i === 0) state = 'skipped';
        out.push({ id: `post_ex_${a.id}_${ymd}_${i}`, ownerId: owner, accountId: a.id, brandId: a.brandId, finishedId: '', title, at: s.at, state, caption: exampleCaption(b, a.platform, title),
          postedAt: state === 'posted' ? new Date(Date.parse(s.at) + 4 * 60e3).toISOString() : null, skippedAt: state === 'skipped' ? s.at : null, demo: true, example: true,
          /* R83: the one example post made missed on purpose (rollDemoDay keeps it missed; any other example post whose time passes is posted) */
          exampleMissed: d < 0 && a.id === 'acct_hf_ig' && last });
      });
    });
  }
  return out;
}
const addDaysYmd = (ymd, n) => { const [y, m, d] = String(ymd).split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };
const ymdDiff = (a, b) => Math.round((Date.UTC(...b.split('-').map((v, i) => i === 1 ? v - 1 : +v)) - Date.UTC(...a.split('-').map((v, i) => i === 1 ? v - 1 : +v))) / DAY);
/** Wave 9: the demo's example posts are for the current day, always (a load step, like contracts.guardAtLoad: never run while a page
 *  renders). When the demo opens on a later day than its example posts were made for (doc.demoDay, his phone's day), or with force:
 *  the example accounts' and videos' relative dates (ramp start, accepted-times dates, numbers' age, made time) move on by the same
 *  number of days; the example posts he never changed are made again (demoExamplePosts); posts he changed (byOwnerAt), and every
 *  post, brand, account or video he made himself, stay exactly as they are. Returns true when something changed. Demo only. */
export function rollDemoDay(w, now = Date.now(), { force = false } = {}) {
  if (!w || w.mode !== MODE.DEMO) return false;
  const ptz = w.schedule?.phoneTz || 'America/Chicago', today = ymdIn(ptz, now);   /* R80: his phone is on Central time until he picks another */
  if (!force && w.demoDay === today) return false;
  /* a Wave 8 document has no demoDay: its example posts (ids post_acct_...) were made for the day the demo was made */
  /* R83 (reviewers R82: changing his phone's clock to London "rolled" the demo a day and rewrote what was on screen): the days are
   * counted from the MOMENT the demo last rolled (demoAt), read on his phone's current clock, so a clock change alone moves nothing */
  let from = w.demoAt && !force ? ymdIn(ptz, Date.parse(w.demoAt)) : w.demoDay;   /* force: a new or migrated demo, as before */
  /* read on his phone's clock, like today, so the two days are counted in one time zone */
  if (!from) { const p = (w.posts || []).find(x => x.example && /^post_acct_/.test(x.id)); from = p ? ymdIn(ptz, Date.parse(p.at)) : ''; }
  const delta = from ? ymdDiff(from, today) : 0;
  if (delta) {   /* back too: moving his phone's clock west by a day shifts the example dates back, so their ages stay right */
    const sh = (iso) => iso ? new Date(Date.parse(iso) + delta * DAY).toISOString() : iso, shY = (y) => y ? addDaysYmd(y, delta) : y;
    for (const a of (w.accounts || []).filter(x => x.example)) {
      a.ramp.startedAt = shY(a.ramp.startedAt); a.slots.suggestedAt = shY(a.slots.suggestedAt); a.slots.lockedAt = shY(a.slots.lockedAt);
      a.createdAt = sh(a.createdAt); if (a.numbers) a.numbers.asOf = sh(a.numbers.asOf); if (a.health?.at) a.health.at = sh(a.health.at);
    }
    for (const b of (w.brands || []).filter(x => x.example)) b.createdAt = sh(b.createdAt);
    for (const f of (w.finished || []).filter(x => x.example && x.state === 'waiting')) f.madeAt = new Date(Math.min(now - 60e3, Date.parse(sh(f.madeAt)))).toISOString();
  }
  const accById = new Map((w.accounts || []).map(a => [a.id, a])), tzOf = (p) => (w.brands || []).find(b => b.id === accById.get(p.accountId)?.brandId)?.timeZone || ptz;
  const bday = (p) => ymdIn(tzOf(p), Date.parse(p.at));
  if (force) w.posts = (w.posts || []).filter(p => !p.example || p.byOwnerAt);   /* a new or migrated demo: all example posts made fresh */
  else {
    /* R83 (reviewers R82): what is on screen is never rewritten. Example posts that went up or were skipped keep their state, a paused
     * account keeps its history, and no missed post is invented: an untouched example post stays as it is, except
     *  - one older than the brand's yesterday is dropped (out of every screen; the one missed on purpose stays in Needs you), and
     *  - one still planned whose time passed more than an hour ago, on an account that can post, is the demo's made-up "it went up"
     *    (like a fresh demo's earlier posts of the day), never a new missed post. */
    const keep = [];
    for (const p of w.posts || []) {
      if (!p.example || p.byOwnerAt) { keep.push(p); continue; }
      const tz = tzOf(p), yday = addDaysYmd(ymdIn(tz, now), -1), a = accById.get(p.accountId);
      const missedOnPurpose = p.state === 'planned' && (p.exampleMissed || (p.accountId === 'acct_hf_ig' && !w.demoAt && from && bday(p) < from));
      if (bday(p) < yday && !missedOnPurpose) continue;
      if (p.state === 'planned' && !missedOnPurpose && Date.parse(p.at) < now - HOUR && a && !a.paused && !(w.personalAccounts || []).some(x => x.handle === a.handle)) {
        p.state = 'posted'; p.postedAt = new Date(Date.parse(p.at) + 4 * 60e3).toISOString();
      }
      keep.push(p);
    }
    w.posts = keep;
  }
  /* new example posts only for an example account's brand day that has none yet (the next day, once the demo moves on) */
  const has = new Set(w.posts.filter(p => p.example).map(p => `${p.accountId}|${bday(p)}`)), ids = new Set(w.posts.map(p => p.id));
  /* only one example post is ever missed on purpose: while it is still there, a new day's would-be missed one went up instead */
  const missedThere = w.posts.some(p => p.exampleMissed && p.state === 'planned');
  w.posts.push(...demoExamplePosts(w, now).filter(p => !ids.has(p.id) && !has.has(`${p.accountId}|${bday(p)}`))
    .map(p => missedThere && p.exampleMissed ? { ...p, state: 'posted', postedAt: new Date(Date.parse(p.at) + 4 * 60e3).toISOString(), exampleMissed: false } : p).map(brandPost));
  w.demoDay = today; w.demoAt = new Date(now).toISOString();
  return true;
}
