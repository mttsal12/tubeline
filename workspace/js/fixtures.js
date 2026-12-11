/* Tubeline workspace: demo fixtures.
 * Every record here is synthetic and marked demo:true. The channel "Pocket Physics" does not exist.
 * Dates are relative to today so the demo always looks current, but the content is fixed (deterministic).
 * Thumbnails use the "grad:<hue>" convention: views draw a labelled gradient instead of a real image.
 * Tubeline makes short vertical videos for YouTube Shorts and TikTok only (owner, 2026-12-07), so every demo video is a short.
 * Times that already happened are always in the past (now minus hours or days), never a clock time later today.
 */
import { workspace, video, publishJob, analyticsSnapshot, auditEvent, idea, CONN } from './contracts.js';

const DAY = 864e5;
const iso = (d) => new Date(Date.now() + d * DAY).toISOString();
const ymd = (d) => iso(d).slice(0, 10);
const at = (d, h, m = 0) => { const x = new Date(Date.now() + d * DAY); x.setHours(h, m, 0, 0); return x.toISOString(); };
const ago = (hours) => new Date(Date.now() - hours * 36e5).toISOString();   // a past moment, relative to now

export const DEMO_CHANNEL = { title: 'Pocket Physics (demo)', id: 'UCdemo000000000000000001', handle: '@pocketphysics-demo' };
export const DEMO_TIKTOK = { account: '@pocketphysics.demo (demo)', openId: 'demo-open-id-0001' };

export function demoWorkspace() {
  const videos = [
    video({ id: 'vid_d1', title: 'Why static electricity makes your hair stand up', stage: 'published', format: 'short', platforms: ['youtube', 'tiktok'], lengthSec: 42, youtubeId: 'demo00001', publishedAt: at(-12, 17), thumb: 'grad:204', cost: 0.4, demo: true }),
    video({ id: 'vid_d2', title: 'The 3-second rule is a lie: what germs actually do', stage: 'published', format: 'short', platforms: ['youtube', 'tiktok'], lengthSec: 38, youtubeId: 'demo00002', publishedAt: at(-5, 17), thumb: 'grad:350', cost: 0.35, demo: true }),
    video({ id: 'vid_d3', title: 'Can you hear a black hole?', stage: 'scheduled', format: 'short', platforms: ['youtube'], lengthSec: 51, scheduledFor: at(2, 17), thumb: 'grad:262', cost: 0.45, demo: true }),
    video({ id: 'vid_d6', ideaId: 'idea_d1', title: 'What if the Moon disappeared tonight?', stage: 'draft', format: 'short', platforms: ['youtube', 'tiktok'], lengthSec: 45, thumb: 'grad:230', demo: true, seed: 'moon' })
  ];
  const ideas = [
    idea({ id: 'idea_d1', batchId: 'b_demo1', videoId: 'vid_d6', title: 'What if the Moon disappeared tonight?', payoff: 'In under a minute: what changes first, and what stays the same, if the Moon vanished', hook: 'If the Moon vanished tonight, what would you notice first?', audience: 'Curious adults', format: 'short', why: 'The example project that comes with the demo: three short takes can be made from it (demo data).', evidence: [{ kind: 'preference', label: 'Example draft included with the demo' }], status: 'draft', demo: true })
  ];
  /* Publish jobs (schema 5): the two published Shorts and the scheduled one, as the demo's records. No real video exists, so no
   * link. vid_d1 also went to TikTok, posted from the owner's phone (the main TikTok route; see docs/WAVE4-BRIEF.md). */
  const yt = (o) => publishJob({ platform: 'youtube', channelId: DEMO_CHANNEL.id, account: DEMO_CHANNEL.title, tz: 'America/Chicago', madeForKids: false, synthetic: false, paidPlacement: false,
    processing: 'succeeded', coverSet: true, quotaUnits: 51, attempts: 1, demo: true, ...o });
  const publishJobs = [
    yt({ id: 'pub_d1', videoId: 'vid_d1', idempotencyKey: 'vid_d1:youtube:demo:v1', action: 'publish', visibility: 'public', status: 'live', providerId: 'demo00001', title: 'Why static electricity makes your hair stand up',
      confirmedAt: at(-12, 16, 50), sentAt: at(-12, 16, 50), doneAt: at(-12, 17), log: [{ at: at(-12, 17), text: 'Published on YouTube (demo record: no real video)', kind: 'ok' }] }),
    publishJob({ id: 'pub_d1t', videoId: 'vid_d1', platform: 'tiktok', channelId: DEMO_TIKTOK.openId, account: DEMO_TIKTOK.account, idempotencyKey: 'vid_d1:tiktok:demo:v1', action: 'phone', status: 'live', tz: 'America/Chicago',
      title: 'Why static electricity makes your hair stand up', tiktok: { nickname: 'Pocket Physics (demo)', privacy: 'PUBLIC_TO_EVERYONE', aigc: false }, confirmedAt: at(-12, 18), doneAt: at(-12, 18, 20), demo: true,
      log: [{ at: at(-12, 18), text: 'Ready for you to post from your phone. Nothing was sent to TikTok.', kind: 'ok' }, { at: at(-12, 18, 20), text: 'You posted it from your phone (no link added) (demo record)', kind: 'ok' }] }),
    yt({ id: 'pub_d2', videoId: 'vid_d2', idempotencyKey: 'vid_d2:youtube:demo:v1', action: 'publish', visibility: 'public', status: 'live', providerId: 'demo00002', title: 'The 3-second rule is a lie: what germs actually do',
      confirmedAt: at(-5, 16, 45), sentAt: at(-5, 16, 45), doneAt: at(-5, 17), log: [{ at: at(-5, 17), text: 'Published on YouTube (demo record: no real video)', kind: 'ok' }] }),
    yt({ id: 'pub_d3', videoId: 'vid_d3', idempotencyKey: 'vid_d3:youtube:demo:v1', action: 'schedule', visibility: 'private', publishAt: at(2, 17), status: 'scheduled', providerId: 'demo00003', title: 'Can you hear a black hole?',
      confirmedAt: at(-1, 10, 30), sentAt: at(-1, 10, 30), doneAt: at(-1, 10, 32), log: [{ at: at(-1, 10, 32), text: 'Uploaded as Private. YouTube releases it at the time you set (demo record: no real video).', kind: 'ok' }] })
  ];
  const analytics = [
    analyticsSnapshot({ id: 'an_ch28', scope: 'channel', from: ymd(-28), to: ymd(-1), source: 'demo', fetchedAt: ago(3.2), platform: 'youtube', channelId: DEMO_CHANNEL.id, account: DEMO_CHANNEL.title,
      /* the demo channel's first Short went out 12 days ago, so these 28 days are its whole life: the two published Shorts add up to
       these totals (lifetime views 70,400 + 38,800), and there is no earlier period to compare with */
      metrics: { views: 109200, viewsPrev: null, subscribersGained: 118, subscribersPrev: null, watchHours: 1000, watchHoursPrev: null, avgViewPct: 81.2, avgViewPctPrev: null } }),
    analyticsSnapshot({ id: 'an_v1_7d', scope: 'video', videoId: 'vid_d1', from: ymd(-12), to: ymd(-5), source: 'demo', platform: 'youtube', channelId: DEMO_CHANNEL.id, account: DEMO_CHANNEL.title, fetchedAt: ago(3.2), metrics: { age: '7d', views: 62100, ctr: 6.1, avgViewPct: 84, subscribersGained: 71 } }),
    analyticsSnapshot({ id: 'an_v2_7d', scope: 'video', videoId: 'vid_d2', from: ymd(-5), to: ymd(-1), source: 'demo', platform: 'youtube', channelId: DEMO_CHANNEL.id, account: DEMO_CHANNEL.title, fetchedAt: ago(3.2), metrics: { age: '4d', views: 38800, ctr: 4.2, avgViewPct: 76, subscribersGained: 29 } })
  ];
  const audit = [
    auditEvent({ at: at(-5, 17), actor: 'system', action: 'publish.live', target: 'vid_d2', detail: 'Published "The 3-second rule is a lie: what germs actually do" (demo)', link: '#/publishing/vid_d2' }),
    auditEvent({ at: at(-1, 10, 30), actor: 'owner', action: 'publish.schedule', target: 'vid_d3', detail: 'Scheduled "Can you hear a black hole?" privately for release (demo)', link: '#/publishing/vid_d3' }),
    auditEvent({ at: at(-2, 15, 5), actor: 'system', action: 'idea.save_draft', target: 'idea_d1', detail: 'Example draft "What if the Moon disappeared tonight?" added with the demo (demo)', link: '#/research?tab=ideas&idea=idea_d1' }),
    auditEvent({ at: ago(3.2), actor: 'system', action: 'analytics.refresh', target: 'channel', detail: 'Channel numbers refreshed for the last 28 days (demo)', link: '#/live?range=28d' })
  ];
  return workspace({
    mode: 'demo',
    profile: { name: '', niche: 'Everyday science explained', subtopics: ['physics', 'biology', 'space'], audience: 'Curious adults, English', format: 'short', platforms: ['youtube', 'tiktok'], lengthSec: 45, cadencePerWeek: 2, budgetPerVideo: 5, budgetPerMonth: 40 },
    setup: { step: 0, done: false, skipped: [] },
    connections: {
      youtube: { status: CONN.OK, account: DEMO_CHANNEL.title, channelId: DEMO_CHANNEL.id, verifiedChannelId: DEMO_CHANNEL.id, scopes: ['youtube.readonly (demo)'], lastOkAt: ago(3.2), lastTestAt: ago(3.2), demo: true },
      tiktok: { status: CONN.OK, account: DEMO_TIKTOK.account, channelId: DEMO_TIKTOK.openId, scopes: ['user.info.basic (demo)'], lastOkAt: ago(3.2), lastTestAt: ago(3.2), demo: true },
      elevenlabs: { status: CONN.SKIPPED, demo: true }
    },
    plan: { start: ymd(-24), ticks: { w1a: 1, w1b: 1, w1c: 1, w1d: 1, n1: 1, w2a: 1, w2b: 1, w2c: 1, w2d: 1, w3a: 1, w5b: 1, w3c: 1, s2: 1, w3b: 1, v4: 1 } },
    ideas, videos, publishJobs, analytics, audit
  });
}
