/* Tubeline workspace: demo fixtures.
 * Every record here is synthetic and marked demo:true. The channel "Pocket Physics" does not exist.
 * Dates are relative to today so the demo always looks current, but the content is fixed (deterministic).
 * Thumbnails use the "grad:<hue>" convention: views draw a labelled gradient instead of a real image.
 */
import { workspace, video, variant, publishJob, analyticsSnapshot, auditEvent, idea, CONN } from './contracts.js';

const DAY = 864e5;
const iso = (d) => new Date(Date.now() + d * DAY).toISOString();
const ymd = (d) => iso(d).slice(0, 10);
const at = (d, h, m = 0) => { const x = new Date(Date.now() + d * DAY); x.setHours(h, m, 0, 0); return x.toISOString(); };

export const DEMO_CHANNEL = { title: 'Pocket Physics (demo)', id: 'UCdemo000000000000000001', handle: '@pocketphysics-demo' };

export function demoWorkspace() {
  const videos = [
    video({ id: 'vid_d1', title: 'Why static electricity makes your hair stand up', stage: 'published', format: 'long', youtubeId: 'demo00001', publishedAt: at(-12, 17), thumb: 'grad:204', cost: 3.1, demo: true }),
    video({ id: 'vid_d2', title: 'The 3-second rule is a lie: what germs actually do', stage: 'published', format: 'long', youtubeId: 'demo00002', publishedAt: at(-5, 17), thumb: 'grad:350', cost: 2.8, demo: true }),
    video({ id: 'vid_d3', title: 'Can you hear a black hole?', stage: 'scheduled', format: 'long', scheduledFor: at(2, 17), thumb: 'grad:262', cost: 3.4, demo: true }),
    video({ id: 'vid_d4', title: 'Why your phone dies faster in the cold', stage: 'review', format: 'long', thumb: 'grad:28', cost: 2.2, demo: true,
      variants: [
        variant({ id: 'var_d4a', label: 'A', angle: 'Cold open on a dead phone at a ski lift', stages: allDone(), media: { durationSec: 412 } }),
        variant({ id: 'var_d4b', label: 'B', angle: 'Kitchen experiment with a freezer and a timer', stages: allDone(), media: { durationSec: 455 } }),
        variant({ id: 'var_d4c', label: 'C', angle: 'Animated tour inside a lithium cell', stages: { ...allDone(), narration: { status: 'failed', attempts: 2, error: 'Demo: voice provider not connected' }, captions: { status: 'queued' }, assembly: { status: 'queued' }, metadata: { status: 'queued' }, preflight: { status: 'queued' } } })
      ] }),
    video({ id: 'vid_d5', title: 'Where an echo goes when it fades', stage: 'producing', format: 'short', thumb: 'grad:140', demo: true,
      variants: [ variant({ id: 'var_d5a', label: 'A', stages: { script: { status: 'done' }, facts: { status: 'running' } } }), variant({ id: 'var_d5b', label: 'B', stages: { script: { status: 'running' } } }), variant({ id: 'var_d5c', label: 'C' }) ] }),
    video({ id: 'vid_d6', ideaId: 'idea_d1', title: 'What if the Moon disappeared tonight?', stage: 'draft', format: 'long', thumb: 'grad:230', demo: true })
  ];
  const ideas = [
    idea({ id: 'idea_d1', batchId: 'b_demo1', videoId: 'vid_d6', title: 'What if the Moon disappeared tonight?', payoff: 'See the first hour, day and year without the Moon', hook: 'If the Moon vanished, what would change first: the tides, the nights, or the seasons?', audience: 'Curious adults', format: 'long', why: 'An example idea that comes with the demo, so the Drafts list is not empty (demo data).', evidence: [{ kind: 'preference', label: 'Example draft included with the demo' }], status: 'draft', demo: true })
  ];
  const publishJobs = [
    publishJob({ id: 'pub_d3', videoId: 'vid_d3', channelId: DEMO_CHANNEL.id, idempotencyKey: 'vid_d3:var:1', action: 'schedule', visibility: 'private', publishAt: at(2, 17), status: 'scheduled', youtubeId: 'demo00003' })
  ];
  const analytics = [
    analyticsSnapshot({ id: 'an_ch28', scope: 'channel', from: ymd(-28), to: ymd(-1), source: 'demo', fetchedAt: at(0, 7, 12),
      metrics: { views: 18420, viewsPrev: 11980, subscribersGained: 212, subscribersPrev: 140, watchHours: 731, watchHoursPrev: 466, impressions: 241000, ctr: 5.6, ctrPrev: 4.9, avgViewPct: 41.2 } }),
    analyticsSnapshot({ id: 'an_v1_7d', scope: 'video', videoId: 'vid_d1', from: ymd(-12), to: ymd(-5), source: 'demo', fetchedAt: at(0, 7, 12), metrics: { age: '7d', views: 6210, ctr: 6.1, avgViewPct: 44, subscribersGained: 71 } }),
    analyticsSnapshot({ id: 'an_v2_7d', scope: 'video', videoId: 'vid_d2', from: ymd(-5), to: ymd(-1), source: 'demo', fetchedAt: at(0, 7, 12), metrics: { age: '4d', views: 3880, ctr: 4.2, avgViewPct: 38, subscribersGained: 29 } })
  ];
  const audit = [
    auditEvent({ at: at(-5, 17), actor: 'system', action: 'publish.live', target: 'vid_d2', detail: 'Published "The 3-second rule is a lie" (demo)', link: '#/publishing/vid_d2' }),
    auditEvent({ at: at(-1, 10, 30), actor: 'owner', action: 'publish.schedule', target: 'vid_d3', detail: 'Scheduled "Can you hear a black hole?" privately for release (demo)', link: '#/publishing/vid_d3' }),
    auditEvent({ at: at(0, 6, 50), actor: 'richard', action: 'studio.stage_failed', target: 'vid_d4', detail: 'Take C narration failed twice: ElevenLabs is not connected (demo)', link: '#/studio/vid_d4?take=var_d4c' }),
    auditEvent({ at: at(0, 6, 40), actor: 'richard', action: 'studio.takes_ready', target: 'vid_d4', detail: 'Takes A and B of "Why your phone dies faster in the cold" are ready to review (demo)', link: '#/studio/vid_d4?take=var_d4a' }),
    auditEvent({ at: at(-2, 15, 5), actor: 'system', action: 'idea.save_draft', target: 'idea_d1', detail: 'Example draft "What if the Moon disappeared tonight?" added with the demo (demo)', link: '#/research?tab=ideas&idea=idea_d1' }),
    auditEvent({ at: at(0, 7, 12), actor: 'system', action: 'analytics.refresh', target: 'channel', detail: 'Channel numbers refreshed for the last 28 days (demo)', link: '#/live?range=28d' })
  ];
  return workspace({
    mode: 'demo',
    profile: { name: '', niche: 'Everyday science explained', subtopics: ['physics', 'biology', 'space'], audience: 'Curious adults, English', format: 'long', lengthMin: 8, cadencePerWeek: 2, budgetPerVideo: 5, budgetPerMonth: 40 },
    setup: { step: 0, done: false, skipped: [] },
    connections: {
      youtube: { status: CONN.OK, account: DEMO_CHANNEL.title, channelId: DEMO_CHANNEL.id, verifiedChannelId: DEMO_CHANNEL.id, scopes: ['youtube.readonly (demo)'], lastOkAt: at(0, 7, 12), lastTestAt: at(0, 7, 12), demo: true },
      elevenlabs: { status: CONN.SKIPPED, demo: true }
    },
    plan: { start: ymd(-24), ticks: { w1a: 1, w1b: 1, w1c: 1, w1d: 1, n1: 1, w2a: 1, w2b: 1, w2c: 1, w2d: 1, w3a: 1, w5b: 1, w3c: 1, s2: 1, w3b: 1, v4: 1 } },
    ideas, videos, publishJobs, analytics, audit
  });
}
function allDone() { return Object.fromEntries(['script', 'facts', 'storyboard', 'visuals', 'narration', 'captions', 'assembly', 'metadata', 'preflight'].map(s => [s, { status: 'done', attempts: 1 }])); }
