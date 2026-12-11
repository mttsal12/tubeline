/* Tubeline workspace: shared contracts.
 * Every module reads and writes these shapes only. The lead owns this file; builders ask before changing it.
 * Shapes are plain JSON so the same records live in the demo (browser storage) and in Supabase (jsonb + columns).
 * Bump SCHEMA and add a step to MIGRATIONS whenever a shape changes. Never delete a field that saved data may hold.
 */
export const SCHEMA = 5;

/* ---- enums ---- */
export const MODE = Object.freeze({ DEMO: 'demo', LIVE: 'live' });
export const PROVIDERS = Object.freeze(['youtube', 'tiktok', 'elevenlabs']);
/* Where videos go. Tubeline makes short vertical videos (9:16) only: YouTube Shorts and TikTok (owner, 2026-12-07). */
export const PLATFORMS = Object.freeze(['youtube', 'tiktok']);
export const PLATFORM_NAMES = Object.freeze({ youtube: 'YouTube Shorts', tiktok: 'TikTok' });
export const SHORT_LIMIT_SEC = Object.freeze({ youtube: 180 });   // YouTube Shorts: up to 3 minutes. TikTok's limit is per account (read from TikTok when connected).
/* connection.status */
export const CONN = Object.freeze({ NONE: 'not_connected', SKIPPED: 'skipped', OK: 'connected', EXPIRED: 'expired', ERROR: 'error', TESTING: 'testing' });
/* job / stage status */
export const JOB = Object.freeze({ QUEUED: 'queued', RUNNING: 'running', NEEDS_YOU: 'needs_you', FAILED: 'failed', DONE: 'done', CANCELLED: 'cancelled' });
export const STAGES = Object.freeze(['script', 'facts', 'storyboard', 'visuals', 'narration', 'captions', 'assembly', 'metadata', 'preflight']);
/* where a video is in its life */
export const VIDEO_STAGE = Object.freeze(['idea', 'draft', 'producing', 'review', 'approved', 'scheduled', 'published']);
export const VISIBILITY = Object.freeze(['private', 'unlisted', 'public']);
export const SEVERITY = Object.freeze({ BLOCK: 'block', WARN: 'warn', INFO: 'info' });
/* Wave 4: a publish job's life. One job per video per platform; see docs/WAVE4-BRIEF.md. */
export const PUB_STATUS = Object.freeze(['review', 'ready', 'uploading', 'processing', 'scheduled', 'live', 'private_done', 'phone', 'failed', 'uncertain', 'missed', 'cancelled', 'held']);
/* not sent yet: the owner can still change the job */
export const PUB_OPEN = Object.freeze(['review', 'ready', 'held']);
/* sent and still moving: the engine moves these on while the page is open */
export const PUB_MOVING = Object.freeze(['uploading', 'processing']);
export const PUB_ACTIONS = Object.freeze({ youtube: ['upload_private', 'schedule', 'publish'], tiktok: ['phone', 'inbox', 'private_post'] });
/* TikTok's privacy options (creator info lists the ones an account may use). Unapproved apps may only use SELF_ONLY. */
export const TIKTOK_PRIVACY = Object.freeze(['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'FOLLOWER_OF_CREATOR', 'SELF_ONLY']);
export const REVIEW_KINDS = Object.freeze(['rights', 'music', 'voice', 'metadata', 'claims', 'platform', 'account', 'automation']);
/* What has to be made again when something changes. A change bumps the take's version and re-queues these stages only. */
export const DEPENDS = Object.freeze({
  scene:        ['facts', 'storyboard', 'narration', 'captions', 'assembly', 'preflight'],   // a line of the script was edited (its scene is re-timed to its words)
  claim:        ['facts', 'preflight'],                                         // a source was added or changed
  voice:        ['narration', 'captions', 'assembly', 'preflight'],             // a different voice or speed
  pronunciation:['narration', 'captions', 'assembly', 'preflight'],
  visual:       ['visuals', 'assembly', 'preflight'],
  metadata:     ['metadata', 'preflight']                                       // title, description or thumbnail
});

/* ---- the setup questions RICHARD asks, one at a time (order matters) ---- */
export const SETUP_FIELDS = Object.freeze([
  { k: 'name',      label: 'Preferred name',             why: 'So RICHARD and your Overview speak to you by name.' },
  { k: 'niche',     label: 'Niche and subtopics',        why: 'Decides which channels Research compares you with, and which sample ideas you see.' },
  { k: 'audience',  label: 'Language and target audience', why: 'Shown on your ideas so you can judge them for your viewers. Script writing will use it once video making is switched on.' },
  { k: 'format',    label: 'Where you post and how long', why: 'Picks YouTube Shorts, TikTok or both, and how many seconds your videos run. Research, ideas, scripts and the length check use it.' },
  { k: 'voice',     label: 'Voice and tone',             why: 'Saved for when RICHARD writes scripts. The demo\'s narration voice is chosen in Settings, Voice.' },
  { k: 'goals',     label: 'Goals and upload cadence',   why: 'Shown on your Overview: your goal under the greeting, and your weekly upload target in Uploads this week.' },
  { k: 'budget',    label: 'Budget and limits',          why: 'Will cap spending per video and per month once video making is switched on. Nothing is spent in the demo.' },
  { k: 'timezone',  label: 'Time zone',                  why: 'Every time and schedule is shown in your time zone.' },
  { k: 'boundaries',label: 'Creative boundaries',        why: 'Ideas that use words from your boundaries are left out.' },
  { k: 'availability', label: 'When you can review',     why: 'Saved for scheduling reviews later. The demo does not use it yet.' }
]);

/* ---- record factories (always build records through these) ---- */
const now = () => new Date().toISOString();
export const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Channel profile: the owner's answers. Every field editable later in Settings. */
export function channelProfile(x = {}) {
  return {
    name: str(x.name, 40), niche: str(x.niche, 80), subtopics: arr(x.subtopics, 12, 40),
    language: str(x.language, 30) || 'English', audience: str(x.audience, 120),
    format: 'short', lengthMin: num(x.lengthMin, 1, 60, 1),   // lengthMin: kept only for old data; Tubeline makes short videos only
    platforms: platformsOf(x.platforms), lengthSec: num(x.lengthSec, 15, 180, 45),
    tone: str(x.tone, 60), voiceId: str(x.voiceId, 60),
    goal: str(x.goal, 160), cadencePerWeek: num(x.cadencePerWeek, 0, 14, 2),
    budgetPerVideo: num(x.budgetPerVideo, 0, 500, 5), budgetPerMonth: num(x.budgetPerMonth, 0, 5000, 40),
    timezone: str(x.timezone, 60) || guessTz(), boundaries: arr(x.boundaries, 20, 80),
    availability: str(x.availability, 120), updatedAt: x.updatedAt || now()
  };
}

/** Provider connection. Tokens are NEVER stored here or anywhere in the browser: only status and public facts. */
export function providerConnection(provider, x = {}) {
  return {
    provider, status: oneOf(x.status, Object.values(CONN), CONN.NONE),
    account: str(x.account, 120),            // e.g. channel title or ElevenLabs workspace name (display only)
    channelId: str(x.channelId, 40),         // YouTube: the connected channel id; TikTok: the account's open id (display only)
    verifiedChannelId: x.channelId && x.verifiedChannelId === x.channelId ? x.verifiedChannelId : '', // owner confirmed this is the target channel; empty again if the channel changes
    scopes: arr(x.scopes, 10, 120), lastTestAt: x.lastTestAt || null, lastOkAt: x.lastOkAt || null,
    error: str(x.error, 240), demo: !!x.demo
  };
}

/** Research: one ranked channel. `signals` say where each number came from. */
export function researchChannel(x = {}) {
  return {
    id: str(x.id, 40) || uid('ch'), title: str(x.title, 120), url: str(x.url, 200), rank: num(x.rank, 1, 20, 1),
    score: num(x.score, 0, 100, 0), fit: num(x.fit, 0, 100, 0), momentum: num(x.momentum, 0, 100, 0),
    subscribers: x.subscribers ?? null, cadencePerWeek: x.cadencePerWeek ?? null,
    topics: arr(x.topics, 12, 60), formats: arr(x.formats, 6, 40), uploads: Array.isArray(x.uploads) ? x.uploads.slice(0, 25) : [],
    signals: x.signals || { source: 'public', window: '', refreshedAt: null }, demo: !!x.demo
  };
}

/** Idea card. `evidence` links back to research or to the owner's own feedback. */
export function idea(x = {}) {
  return {
    id: str(x.id, 40) || uid('idea'), batchId: str(x.batchId, 40), title: str(x.title, 100), payoff: str(x.payoff, 200),
    hook: str(x.hook, 240), audience: str(x.audience, 120), format: 'short',
    why: str(x.why, 300), evidence: Array.isArray(x.evidence) ? x.evidence.slice(0, 6) : [],
    favorite: !!x.favorite, status: oneOf(x.status, ['new', 'draft', 'producing', 'dismissed'], 'new'), createdAt: x.createdAt || now(), demo: !!x.demo,
    videoId: str(x.videoId, 40),             // set once saved as a draft or sent to production
    dismissedReason: str(x.dismissedReason, 120), source: oneOf(x.source, ['demo_generator', 'richard_ai', 'owner'], 'demo_generator')
  };
}

/** One generated batch of exactly five ideas. Batches are kept so earlier ones can be reopened. */
export function ideaBatch(x = {}) {
  return { id: str(x.id, 40) || uid('b'), createdAt: x.createdAt || now(), ideaIds: arr(x.ideaIds, 5, 40),
    basedOn: str(x.basedOn, 300), status: oneOf(x.status, ['ready', 'failed'], 'ready'), error: str(x.error, 240), demo: !!x.demo };
}

/** The research snapshot: up to 20 ranked channels, how they were ranked, and how fresh it is. */
export function research(x = {}) {
  return { channels: Array.isArray(x.channels) ? x.channels.slice(0, 20).map(researchChannel) : [],
    niche: str(x.niche, 80), method: str(x.method, 600), window: str(x.window, 60), refreshedAt: x.refreshedAt || null,
    expiresAt: x.expiresAt || null,          // YouTube rule: other channels' public data is kept at most 30 days
    status: oneOf(x.status, ['empty', 'loading', 'ready', 'partial', 'failed', 'stale'], 'empty'), error: str(x.error, 240), demo: !!x.demo };
}

/** A video in the pipeline. One idea -> one video -> three variants -> one approved. */
export function video(x = {}) {
  return {
    id: str(x.id, 40) || uid('vid'), ideaId: str(x.ideaId, 40), title: str(x.title, 100),
    stage: oneOf(x.stage, VIDEO_STAGE, 'idea'), variants: Array.isArray(x.variants) ? x.variants.map(variant) : [],
    approvedVariantId: str(x.approvedVariantId, 40), publishJobId: str(x.publishJobId, 40),
    youtubeId: str(x.youtubeId, 20), publishedAt: x.publishedAt || null, scheduledFor: x.scheduledFor || null,
    format: 'short', thumb: str(x.thumb, 300),
    platforms: platformsOf(x.platforms), lengthSec: num(x.lengthSec, 15, 180, 45),   // copied from the profile when the video is made
    cost: num(x.cost, 0, 10000, 0), createdAt: x.createdAt || now(), updatedAt: x.updatedAt || now(), demo: !!x.demo,
    productionRequestedAt: x.productionRequestedAt || null,  // owner pressed Proceed to production; Studio picks it up
    seed: str(x.seed, 30),                    // demo: which hand-made seed project fills its takes ('' = none, waits for RICHARD's AI)
    copyOf: str(x.copyOf, 40),                // R34 demo: the example project this is a practice copy of ('' = not a copy)
    estimate: x.estimate && typeof x.estimate === 'object' ? { minutesDemo: num(x.estimate.minutesDemo, 0, 600, 0), lines: Array.isArray(x.estimate.lines) ? x.estimate.lines.slice(0, 12).map(costLine) : [], note: str(x.estimate.note, 300) } : null,
    approvedAt: x.approvedAt || null
  };
}

/** One of three takes. `stages` is per-stage status so a failed stage retries alone. */
export function variant(x = {}) {
  return {
    id: str(x.id, 40) || uid('var'), label: str(x.label, 2) || 'A', angle: str(x.angle, 160), version: num(x.version, 1, 999, 1),
    stages: Object.fromEntries(STAGES.map(s => [s, stageState((x.stages || {})[s])])),
    media: { preview: str(x.media?.preview, 300), poster: str(x.media?.poster, 300), durationSec: num(x.media?.durationSec, 0, 7200, 0) },
    script: str(x.script, 40000), title: str(x.title, 100), description: str(x.description, 5000),
    cost: num(x.cost, 0, 10000, 0), provenance: Array.isArray(x.provenance) ? x.provenance.map(provenance) : [],
    /* ---- Wave 3 ---- */
    treatment: { hook: str(x.treatment?.hook, 300), structure: str(x.treatment?.structure, 200), visualApproach: str(x.treatment?.visualApproach, 200), tags: arr(x.treatment?.tags, 8, 40) },
    scenes: Array.isArray(x.scenes) ? x.scenes.slice(0, 120).map(scene) : [],
    claims: Array.isArray(x.claims) ? x.claims.slice(0, 60).map(claim) : [],
    thumbnail: { text: str(x.thumbnail?.text, 40), motif: str(x.thumbnail?.motif, 30), hue: num(x.thumbnail?.hue, 0, 360, 0) },
    voice: { provider: oneOf(x.voice?.provider, ['browser', 'elevenlabs'], 'browser'), name: str(x.voice?.name, 80), rate: num(x.voice?.rate, 0.5, 2, 1) },
    pronunciations: Array.isArray(x.pronunciations) ? x.pronunciations.slice(0, 40).map(p => ({ word: str(p?.word, 40), sayAs: str(p?.sayAs, 60) })).filter(p => p.word && p.sayAs) : [],
    findings: Array.isArray(x.findings) ? x.findings.slice(0, 80).map(preflightFinding) : [],
    history: Array.isArray(x.history) ? x.history.slice(-50).map(h => ({ version: num(h?.version, 1, 999, 1), at: h?.at || now(), what: str(h?.what, 200), actor: oneOf(h?.actor, ['owner', 'richard', 'system'], 'system') })) : [],
    costs: Array.isArray(x.costs) ? x.costs.slice(-60).map(costLine) : [],
    log: Array.isArray(x.log) ? x.log.slice(-60).map(l => ({ at: l?.at || now(), stage: str(l?.stage, 20), kind: oneOf(l?.kind, ['info', 'error', 'retry'], 'info'), provider: str(l?.provider, 30), message: str(l?.message, 300) })) : []
  };
}
/** One scene of a take: what is said, what is shown, which claims it makes. `dur` = planned seconds. */
export function scene(x = {}) {
  return { id: str(x.id, 40) || uid('sc'), text: str(x.text, 900), dur: num(x.dur, 1, 120, 8),
    visual: { kind: str(x.visual?.kind, 30) || 'title', caption: str(x.visual?.caption, 140), params: x.visual?.params && typeof x.visual.params === 'object' ? x.visual.params : {} },
    claimIds: arr(x.claimIds, 6, 40) };
}
/** A factual claim a take makes, and where it comes from. status 'sourced' needs a source url. */
export function claim(x = {}) {
  const src = { title: str(x.source?.title, 200), publisher: str(x.source?.publisher, 120), url: str(x.source?.url, 300) };
  return { id: str(x.id, 40) || uid('cl'), text: str(x.text, 400), source: src,
    status: oneOf(x.status, ['sourced', 'unsupported', 'opinion'], src.url ? 'sourced' : 'unsupported'), note: str(x.note, 300) };
}
/** One cost line. `estimate` true = Tubeline's estimate from list prices; false = actually charged. Demo charges nothing. */
export function costLine(x = {}) {
  return { at: x.at || now(), stage: str(x.stage, 20), provider: str(x.provider, 40), amount: num(x.amount, 0, 10000, 0), estimate: x.estimate !== false, basis: str(x.basis, 240) };
}
export function stageState(x = {}) {
  return { status: oneOf(x?.status, Object.values(JOB), JOB.QUEUED), attempts: num(x?.attempts, 0, 99, 0), error: str(x?.error, 240), updatedAt: x?.updatedAt || null, inputHash: str(x?.inputHash, 64),
    startedAt: x?.startedAt || null, version: num(x?.version, 0, 999, 0), reason: str(x?.reason, 160) };   // version = take version this stage last finished for; reason = why it is queued again
}

/** Where every asset came from and under what licence. */
export function provenance(x = {}) {
  return { assetId: str(x.assetId, 60), kind: oneOf(x.kind, ['voice', 'music', 'image', 'footage', 'font', 'caption', 'script'], 'image'),
    source: str(x.source, 120), licence: str(x.licence, 120), url: str(x.url, 300), synthetic: !!x.synthetic };
}

/** Feedback on one variant version. Preference signal only: never the same as approval. */
export function feedback(x = {}) {
  return { id: str(x.id, 40) || uid('fb'), videoId: str(x.videoId, 40), variantId: str(x.variantId, 40), version: num(x.version, 1, 999, 1),
    thumb: oneOf(x.thumb, ['up', 'down', ''], ''), tags: arr(x.tags, 10, 30), note: str(x.note, 1000), createdAt: x.createdAt || now(), editedAt: x.editedAt || null,
    requestChanges: !!x.requestChanges, requestStatus: oneOf(x.requestStatus, ['', 'open', 'done'], x.requestChanges ? 'open' : ''),
    madeVersion: num(x.madeVersion, 0, 999, 0) };   // a change request: the take version its changes made (0 = none). `version` is the one reviewed
}

/** Preflight finding. `at` is seconds into the cut, or null. */
export function preflightFinding(x = {}) {
  return { id: str(x.id, 40) || uid('pf'), check: str(x.check, 40), severity: oneOf(x.severity, Object.values(SEVERITY), SEVERITY.INFO),
    message: str(x.message, 300), at: x.at ?? null, fix: str(x.fix, 300), resolved: !!x.resolved,
    variantId: str(x.variantId, 40), version: num(x.version, 1, 999, 1), sceneId: str(x.sceneId, 40), claimId: str(x.claimId, 40),
    resolvedAt: x.resolvedAt || null, resolution: str(x.resolution, 300) };
}

/** Publish job, one per platform. `idempotencyKey` = <videoId>:<platform>:<variantId>:v<version>: the same key can never upload twice. */
export function publishJob(x = {}) {
  const platform = oneOf(x.platform, PLATFORMS, 'youtube'), tk = x.tiktok && typeof x.tiktok === 'object' ? x.tiktok : {};
  const status = ({ staged: 'ready' })[x.status] || x.status;      // schema 4 called a job nobody had sent "staged"
  return { id: str(x.id, 40) || uid('pub'), videoId: str(x.videoId, 40), platform, channelId: str(x.channelId, 60), account: str(x.account, 80),
    variantId: str(x.variantId, 40), version: num(x.version, 0, 9999, 0), idempotencyKey: str(x.idempotencyKey, 120),
    action: oneOf(x.action, PUB_ACTIONS[platform], ''), visibility: oneOf(x.visibility, VISIBILITY, 'private'), publishAt: x.publishAt || null, tz: str(x.tz, 60),
    status: oneOf(status, PUB_STATUS, 'review'), holdReason: str(x.holdReason, 240),
    title: str(x.title, 100), description: str(x.description, 5000), captions: 'burned', captionFile: !!x.captionFile,
    madeForKids: tri(x.madeForKids), synthetic: tri(x.synthetic), paidPlacement: tri(x.paidPlacement),
    tiktok: { nickname: str(tk.nickname, 80), privacy: oneOf(tk.privacy, TIKTOK_PRIVACY, ''), allowComment: !!tk.allowComment, allowDuet: !!tk.allowDuet, allowStitch: !!tk.allowStitch,
      commercial: { on: !!tk.commercial?.on, yourBrand: !!tk.commercial?.yourBrand, branded: !!tk.commercial?.branded }, aigc: tri(tk.aigc),
      coverMs: num(tk.coverMs, 0, 600000, 0), maxSec: tk.maxSec == null ? null : num(tk.maxSec, 1, 3600, null) },
    reviewItems: Array.isArray(x.reviewItems) ? x.reviewItems.slice(0, 60).map(reviewItem) : [],
    providerId: str(x.providerId || x.youtubeId, 60), youtubeId: str(x.youtubeId || (platform === 'youtube' ? x.providerId : ''), 20), url: str(x.url, 200),
    processing: oneOf(x.processing, ['', 'uploading', 'processing', 'succeeded', 'failed'], ''), progress: num(x.progress, 0, 100, 0), coverSet: !!x.coverSet,
    quotaUnits: num(x.quotaUnits, 0, 100000, 0), attempts: num(x.attempts, 0, 20, 0), error: str(x.error, 240), failedStep: str(x.failedStep, 20),
    lastCheckedAt: x.lastCheckedAt || null, nextCheckAt: x.nextCheckAt || null, reconciledAt: x.reconciledAt || null, problem: str(x.problem, 40),
    auto: !!x.auto, confirmedAt: x.confirmedAt || null, sentAt: x.sentAt || null, doneAt: x.doneAt || null, cancelledAt: x.cancelledAt || null,
    log: Array.isArray(x.log) ? x.log.slice(-60).map(l => ({ at: l?.at || now(), text: str(l?.text, 300), kind: oneOf(l?.kind, ['info', 'ok', 'warn', 'bad'], 'info') })) : [],
    demo: !!x.demo, createdAt: x.createdAt || x.updatedAt || now(), updatedAt: x.updatedAt || now() };
}
/** One thing to look at before a job can be sent (publish-demo.js reviewItems). Decisions are kept by id. */
export function reviewItem(x = {}) {
  return { id: str(x.id, 80) || uid('ri'), kind: oneOf(x.kind, REVIEW_KINDS, 'platform'), severity: oneOf(x.severity, Object.values(SEVERITY), SEVERITY.WARN),
    message: str(x.message, 300), fix: str(x.fix, 200), go: str(x.go, 160), canMarkFine: !!x.canMarkFine, source: str(x.source, 200),
    resolved: !!x.resolved, resolution: str(x.resolution, 200), at: x.at || null };
}
/** Hands-off publishing rules (Settings > Automation). Off until the owner opts in. Some rules are locked (see WAVE4-BRIEF). */
export function automation(a = {}) {
  const perWeek = num(a.perWeek ?? a.cadencePerWeek, 0, 14, 0), spendPerMonthMax = num(a.spendPerMonthMax ?? a.spendCapMonth, 0, 5000, 0), spendPerRunMax = num(a.spendPerRunMax ?? a.perRunCap, 0, 500, 0);
  return { enabled: !!a.enabled, channelId: str(a.channelId, 60), platforms: ['youtube'], perWeek,
    windows: Array.isArray(a.windows) ? a.windows.slice(0, 21).map(w => ({ day: num(w?.day, 0, 6, 0), hour: num(w?.hour, 0, 23, 17) })) : [],
    maxPerRun: num(a.maxPerRun, 1, 3, 1), spendPerRunMax, spendPerMonthMax,
    askBefore: { firstOnPlatform: a.askBefore?.firstOnPlatform !== false, anyLookAt: !!a.askBefore?.anyLookAt },
    paused: !!a.enabled && !!a.paused, pausedAt: a.pausedAt || null, pausedReason: str(a.pausedReason, 200), lastRunAt: a.lastRunAt || null, optedInAt: a.optedInAt || null,
    /* R34: the owner's standing answers to YouTube's three questions for automation's uploads only (null = ask me each time,
     * the default). Filled in only where the owner picked one; `at` = when he last changed them. */
    standing: { madeForKids: tri(a.standing?.madeForKids), synthetic: tri(a.standing?.synthetic), paidPlacement: tri(a.standing?.paidPlacement), at: a.standing?.at || null },
    cadencePerWeek: perWeek, spendCapMonth: spendPerMonthMax, perRunCap: spendPerRunMax };   // schema 4 names, kept for old readers
}

/** Analytics snapshot. Always says where it came from and which dates it covers. */
export function analyticsSnapshot(x = {}) {
  return { id: str(x.id, 40) || uid('an'), scope: oneOf(x.scope, ['channel', 'video'], 'channel'), videoId: str(x.videoId, 40),
    from: str(x.from, 10), to: str(x.to, 10), source: oneOf(x.source, ['demo', 'youtube_data', 'youtube_analytics', 'tiktok', 'manual'], 'demo'),
    platform: oneOf(x.platform, ['youtube', 'tiktok', 'all'], 'youtube'),
    channelId: str(x.channelId, 60), account: str(x.account, 100),   // R34: whose numbers these are ('' = not recorded)
    metrics: x.metrics && typeof x.metrics === 'object' ? x.metrics : {}, fetchedAt: x.fetchedAt || now() };
}

/** Audit event: every consequential action, by the owner or by RICHARD. Append-only. */
export function auditEvent(x = {}) {
  return { id: str(x.id, 40) || uid('ev'), at: x.at || now(), actor: oneOf(x.actor, ['owner', 'richard', 'system'], 'system'),
    action: str(x.action, 60), target: str(x.target, 80), detail: str(x.detail, 400), link: str(x.link, 120) };
}

/** The whole workspace document. One per owner. */
export function workspace(x = {}) {
  const conns = x.connections || {};
  return {
    schema: SCHEMA, mode: oneOf(x.mode, Object.values(MODE), MODE.DEMO),
    profile: channelProfile(x.profile || {}),
    setup: { step: num(x.setup?.step, 0, SETUP_FIELDS.length + 3, 0), done: !!x.setup?.done, skipped: arr(x.setup?.skipped, 20, 30), startedAt: x.setup?.startedAt || null },
    connections: Object.fromEntries(PROVIDERS.map(p => [p, providerConnection(p, conns[p] || {})])),
    plan: { start: str(x.plan?.start, 10), ticks: x.plan?.ticks && typeof x.plan.ticks === 'object' ? x.plan.ticks : {} },
    ideas: Array.isArray(x.ideas) ? x.ideas.slice(-300).map(idea) : [],
    ideaBatches: Array.isArray(x.ideaBatches) ? x.ideaBatches.slice(-60).map(ideaBatch) : [],
    research: research(x.research || {}),
    videos: Array.isArray(x.videos) ? x.videos.map(video) : [],
    feedback: Array.isArray(x.feedback) ? x.feedback.map(feedback) : [],
    publishJobs: Array.isArray(x.publishJobs) ? x.publishJobs.map(publishJob) : [],
    analytics: Array.isArray(x.analytics) ? x.analytics.map(analyticsSnapshot) : [],
    audit: Array.isArray(x.audit) ? x.audit.slice(-500).map(auditEvent) : [],
    automation: automation(x.automation || {}),
    beta: { baselineMinutesPerVideo: x.beta?.baselineMinutesPerVideo ?? null },
    learning: { resetAt: x.learning?.resetAt || null },   // feedback before this time no longer counts as a learned preference
    ui: x.ui && typeof x.ui === 'object' ? x.ui : {},
    updatedAt: x.updatedAt || now()
  };
}

/* ---- migrations: run on every load. Index n upgrades schema n to n+1. ---- */
export const MIGRATIONS = [
  /* 0 -> 1: first workspace. Imports the public guide's progress (localStorage 'autopilot-v1') when present. */
  (old, legacy) => {
    const w = workspace(old || {});
    if (legacy && typeof legacy === 'object') {
      if (!w.profile.name && legacy.name) w.profile.name = str(legacy.name, 40);
      if (!w.plan.start && /^\d{4}-\d\d-\d\d$/.test(legacy.start || '')) w.plan.start = legacy.start;
      if (legacy.ticks && typeof legacy.ticks === 'object') for (const k of Object.keys(legacy.ticks)) if (/^[\w-]{1,20}$/.test(k)) w.plan.ticks[k] = 1;
      if (legacy.ch?.niche && !w.profile.niche) w.profile.niche = str(legacy.ch.niche, 80);
    }
    w.schema = 1; return w;
  },
  /* 1 -> 2: research snapshot, idea batches, idea.videoId, video.productionRequestedAt. All have safe defaults. */
  (old) => { const w = workspace(old); w.schema = 2; return w; },
  /* 2 -> 3: Wave 3 takes (scenes, claims, findings, history, costs), feedback requests, learning reset.
   * Demo only: the status-only samples vid_d4 / vid_d5 are removed (the Moon seed project replaces them), with their activity. */
  (old) => {
    const w = workspace(old);
    if (w.mode === MODE.DEMO) {
      const gone = new Set(['vid_d4', 'vid_d5']);
      w.videos = w.videos.filter(v => !(gone.has(v.id) && v.demo));
      w.audit = w.audit.filter(e => !gone.has(e.target));
      w.feedback = w.feedback.filter(f => !gone.has(f.videoId));
      const moon = w.videos.find(v => v.id === 'vid_d6' && v.demo); if (moon && !moon.seed) moon.seed = 'moon';
    }
    w.schema = 3; return w;
  },
  /* 3 -> 4: Shorts and TikTok only (owner, 2026-12-07). Length in seconds from the old answer; every idea and video is a short.
   * The demo's three Moon takes were long; a demo document drops them so the new short takes can be made again. */
  (old) => {
    const p = old?.profile || {};
    const was = p.format, lm = Number(p.lengthMin) || 0;
    const w = workspace(old);
    if (!Number(p.lengthSec)) w.profile.lengthSec = was === 'short' && lm >= 3 ? 90 : 45;
    for (const v of w.videos) { const o = (old?.videos || []).find(x => x && x.id === v.id) || {}; if (!Number(o.lengthSec)) v.lengthSec = w.profile.lengthSec; if (!Array.isArray(o.platforms)) v.platforms = [...w.profile.platforms]; }
    if (w.mode === MODE.DEMO) {
      const moon = w.videos.find(v => v.id === 'vid_d6' && v.demo);
      if (moon && moon.variants.length) {
        moon.variants = []; moon.stage = 'draft'; moon.approvedVariantId = ''; moon.approvedAt = null; moon.estimate = null; moon.productionRequestedAt = null;
        w.feedback = w.feedback.filter(f => f.videoId !== 'vid_d6');
        w.audit.push(auditEvent({ actor: 'system', action: 'demo.shorts', target: 'vid_d6', detail: 'The example takes were remade as short vertical videos for YouTube Shorts and TikTok. Make three takes again to see them (demo).', link: '#/studio/vid_d6' }));
      }
      if (!old?.connections?.tiktok) w.connections.tiktok = providerConnection('tiktok', { status: CONN.OK, account: '@pocketphysics.demo (demo)', channelId: 'demo-open-id-0001', scopes: ['user.info.basic (demo)'], lastOkAt: new Date(Date.now() - 3 * 36e5).toISOString(), lastTestAt: new Date(Date.now() - 3 * 36e5).toISOString(), demo: true });
    }
    w.schema = 4; return w;
  },
  /* 4 -> 5: Wave 4 publishing. Jobs gain the take and version they send, review items, settings for each platform and a log.
   * A job nobody had sent ("staged") becomes "ready" (publishJob does that). Demo: the published demo videos get their
   * YouTube job records, so Publishing reads one source. */
  (old) => {
    const w = workspace(old);
    for (const j of w.publishJobs) { const v = w.videos.find(x => x.id === j.videoId); if (!j.variantId && v?.approvedVariantId) j.variantId = v.approvedVariantId; if (!j.tz) j.tz = w.profile.timezone; }
    if (w.mode === MODE.DEMO) for (const v of w.videos) {
      if (!v.demo || v.stage !== 'published' || !v.youtubeId || w.publishJobs.some(j => j.videoId === v.id && j.platform === 'youtube')) continue;
      const at = v.publishedAt || w.updatedAt;
      w.publishJobs.push(publishJob({ videoId: v.id, platform: 'youtube', channelId: w.connections.youtube.channelId, account: w.connections.youtube.account, idempotencyKey: `${v.id}:youtube:demo:v1`,
        action: 'publish', visibility: 'public', status: 'live', providerId: v.youtubeId, processing: 'succeeded', coverSet: true, title: v.title, tz: w.profile.timezone,
        madeForKids: false, synthetic: false, paidPlacement: false, confirmedAt: at, sentAt: at, doneAt: at, demo: true,
        log: [{ at, text: 'Published on YouTube (demo record: no real video)', kind: 'ok' }] }));
    }
    /* automation is opt-in from Wave 4: an older 'on' the owner never chose (no opt-in time) starts off */
    if (!w.automation.optedInAt) { w.automation.enabled = false; w.automation.paused = false; }
    w.schema = 5; return w;
  }
];
export function migrate(doc, legacy) {
  let d = doc && typeof doc === 'object' ? doc : null, v = d ? (Number(d.schema) || 0) : 0;
  if (!d) { d = MIGRATIONS[0](null, legacy); v = 1; }
  while (v < SCHEMA) { d = MIGRATIONS[v](d, legacy); v++; }
  return workspace(d);
}

/* ---- tiny validators ---- */
function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
function num(v, lo, hi, d) { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; }
function arr(v, n, len) { return Array.isArray(v) ? v.filter(s => typeof s === 'string').slice(0, n).map(s => s.slice(0, len)) : []; }
function oneOf(v, list, d) { return list.includes(v) ? v : d; }
function tri(v) { return v === true || v === false ? v : null; }   // yes, no, or not answered yet
function platformsOf(v) { const l = Array.isArray(v) ? PLATFORMS.filter(p => v.includes(p)) : []; return l.length ? l : [...PLATFORMS]; }
function guessTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } }
