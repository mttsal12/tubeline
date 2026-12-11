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
import { workspace, video, publishJob, analyticsSnapshot, auditEvent, idea, liveState, experiment, CONN } from './contracts.js';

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
  return workspace({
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
  });
}
