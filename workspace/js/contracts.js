/* Tubeline workspace: shared contracts.
 * Every module reads and writes these shapes only. The lead owns this file; builders ask before changing it.
 * Shapes are plain JSON so the same records live in the demo (browser storage) and in Supabase (jsonb + columns).
 * Bump SCHEMA and add a step to MIGRATIONS whenever a shape changes. Never delete a field that saved data may hold.
 */
export const SCHEMA = 15;

import { demoHistory, DEMO_KINDS, demoMoney, demoShortsPlan, demoVideoMoney, demoBrandsSeed, rollDemoDay, DEMO_PATTERNS } from './fixtures.js';
import { SEED as MOON_SEED } from './seed/moon.js';

/* ---- enums ---- */
export const MODE = Object.freeze({ DEMO: 'demo', LIVE: 'live' });
export const PROVIDERS = Object.freeze(['youtube', 'tiktok', 'elevenlabs']);
/* Where videos go. Tubeline makes short vertical videos (9:16) only: YouTube Shorts and TikTok (owner, 2026-12-07). */
export const PLATFORMS = Object.freeze(['youtube', 'tiktok']);
export const PLATFORM_NAMES = Object.freeze({ youtube: 'YouTube Shorts', tiktok: 'TikTok', instagram: 'Instagram Reels' });
/* Wave 8 (docs/WAVE8-BRIEF.md): brands and accounts. A brand is one niche with at most one account on each of ACCOUNT_PLATFORMS.
 * PROVIDERS and PLATFORMS are NOT widened on purpose: they drive Waves 1-7's single-channel pipeline (connections, the top bar's
 * connection chips, takes, publish jobs, money), and adding Instagram there would add a "not connected" warning and an Instagram
 * column to screens that cannot post to it. Brand accounts use ACCOUNT_PLATFORMS; PLATFORM_NAMES knows all three. */
export const ACCOUNT_PLATFORMS = Object.freeze(['youtube', 'tiktok', 'instagram']);
export const PLATFORM_SHORT = Object.freeze({ youtube: 'YT', tiktok: 'TT', instagram: 'IG' });
/* R71: where Tubeline posts, said ONE way. Since Wave 8 there are three places (ACCOUNT_PLATFORMS): the entry page and every
 * description of the product quote ALL_PLACES. The Wave 1-7 pages (setup's "Where you post" answer, Studio's takes, Publishing,
 * Live, the plan) still work for one channel on CHANNEL_PLACES; shell.js scopeNote(doc) says so on them, with where the rest is. */
/** R73: the ONE way a list of 2 or more is joined in a sentence: "A, B and C" (brands.js, the guard line and Settings use it). */
export const andList = (a) => { const x = (a || []).filter(v => v != null && v !== ''); return x.length < 2 ? (x[0] ?? '') : x.slice(0, -1).join(', ') + ' and ' + x[x.length - 1]; };
/** R73: "a" or "an" before a word ("an Instagram account", "a TikTok account"): by its first letter (vowel sound), the brand names
 *  Tubeline uses all follow that rule. */
export const aAn = (w) => `${/^[aeiou]/i.test(String(w || '')) ? 'an' : 'a'} ${w}`;
export const ALL_PLACES = andList(ACCOUNT_PLATFORMS.map(p => PLATFORM_NAMES[p]));   // 'YouTube Shorts, TikTok and Instagram Reels'
export const CHANNEL_PLACES = andList(PLATFORMS.map(p => PLATFORM_NAMES[p]));       // 'YouTube Shorts and TikTok'
/* R77: what Tubeline makes, said ONE way at the top of the Wave 1-7 pages (Studio, Plan, Publishing). It names every place, Instagram
 * Reels included (added 2026-12-11); the scope note under it (shell.js scopeNote) says which of them that page works on. */
export const SHORTS_LINE = `Short vertical videos (9:16) for ${ALL_PLACES}.`;
/* R72: the one way every screen says why a TikTok time is only a reminder. TikTok's own web scheduler exists (tiktok.com, 15 minutes
 * to 10 days ahead, Business Account need unconfirmed: docs/MULTI-ACCOUNT-PLAN.md), so never say "TikTok has no scheduling":
 * it is Tubeline that does not schedule TikTok. */
export const TIKTOK_NOT_SCHEDULED = 'Tubeline does not schedule TikTok';
export const BRAND_RULES = Object.freeze(['fan-lore', 'health', 'general']);
export const ACCOUNT_ROUTES = Object.freeze(['by-hand', 'api']);
export const ACCOUNT_HEALTH = Object.freeze(['ok', 'check', 'warn', 'strike']);
export const FINISHED_SOURCES = Object.freeze(['studio', 'folder']);
export const FACT_KINDS = Object.freeze(['official', 'fan-made', 'claim']);
/* Wave 9 (schema 15): 'skipped' (he chose not to post it) and 'pencil' (a time Plan the next 3 days suggested for a video still waiting
 * for his approval; it becomes 'planned' only when he approves the video). 'due' and 'missed' are never saved: schedule.js works them
 * out from the time (brands.postState). */
export const POST_STATES = Object.freeze(['planned', 'posted', 'failed', 'by-hand', 'skipped', 'pencil']);
/** How a posted link was checked: 'handle' (the link shows the account's handle) or 'confirmed' (the link shows no handle, he confirmed). */
export const LINK_CHECKS = Object.freeze(['handle', 'confirmed']);
/** R80: why a post was moved to a time Tubeline offered (schedule.rescueMoves). */
export const MOVED_WHY = Object.freeze(['missed', 'over', 'quiet']);
/* the owner's numbers (11 Dec 2026): 2 to 3 posts a day per account (1 to 5 allowed; above 3 warns), ramp 1 then 2 a day, quiet hours 00:00-09:00 */
export const CAP_RANGE = Object.freeze({ min: 1, max: 5, warnAbove: 3, dflt: 2 });
export const RAMP_DEFAULT = Object.freeze({ week1: 1, week2: 2 });
export const QUIET = Object.freeze({ from: '00:00', to: '09:00' });
export const MIN_GAP_MIN = 120;
export const HISTORY_DAYS = 90;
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
/* Wave 5: Live numbers. See docs/WAVE5-BRIEF.md and docs/PROVIDERS.md 4e "Wave 5".
 * AGES: '1h', '24h', '7d' are ages since a video went out (equal-age comparisons); '28d' is the channel's last 28 days, a calendar
 * window (from..to), not an age. SNAP_KINDS: 'counters' = Tubeline's own snapshot of the public counters (views, likes, comments,
 * and shares on TikTok) taken at publish + age; 'days' = totals of the YouTube Analytics day rows from..to; 'account' = account
 * totals (TikTok followers and likes), as of fetchedAt. */
export const AGES = Object.freeze(['1h', '24h', '7d', '28d']);
export const SNAP_KINDS = Object.freeze(['counters', 'days', 'account', 'audience']);
/* 'audience' (join, 2026-12-11; docs/LIVE.md section 6): the channel's audience age groups over its last 28 days, as percentages of
 * logged-in viewers (YouTube's "Viewer demographics" report; PROVIDERS 4f confirms it). metrics: AUDIENCE_AGES keys. */
export const AUDIENCE_AGES = Object.freeze([['age13to17', '13 to 17'], ['age18to24', '18 to 24'], ['age25to34', '25 to 34'], ['age35to44', '35 to 44'], ['age45to54', '45 to 54'], ['age55to64', '55 to 64'], ['age65plus', '65 and over']]);
export const LIVE_STATUS = Object.freeze(['ok', 'failed', 'held']);
/* "Try a problem (demo)" on Live: one at a time; "Put it back" clears only the one it names */
export const LIVE_PROBLEMS = Object.freeze(['refresh_failed', 'signin_expired', 'allowance_used']);
export const EXPERIMENT_STATUS = Object.freeze(['planned', 'running', 'waiting', 'done', 'dropped']);
/* what one experiment changes (exactly one of these) */
/* R48: the kinds of Short Live's "Kind of video" compares: short format names that group videos. A video records its kind
 * (video.kind, for one that went out without a take in Tubeline, like the demo's records) and a take records its own (variant.kind,
 * from the script it was made from); a take's kind wins. '' = not known (Live lists it as "Kind not known", never as a kind). */
export const VIDEO_KINDS = Object.freeze(['Countdown', 'Demonstration', 'Explainer', 'Myth check']);
export const EXPERIMENT_FIELDS = Object.freeze(['hook', 'cover', 'title', 'description', 'timing', 'cadence', 'setup']);
/* a drafted change to a video that is already out: never sent by the demo; the owner confirms or drops it */
export const META_FIELDS = Object.freeze(['title', 'description', 'cover']);
export const META_STATUS = Object.freeze(['staged', 'confirmed', 'dropped']);
/* Wave 6 (docs/WAVE6-BRIEF.md): what a Short earns from. video.money.kind '' = not answered (never filled in from anything else). */
export const MONEY_KINDS = Object.freeze(['none', 'affiliate', 'own']);
/* a step of the Shorts plan (js/plan-data.js): ids are kept forever, so saved ticks always match */
export const SHORTS_STEP_ID = /^sp-[a-z0-9-]{1,30}$/;
/* Wave 7 (docs/WAVE7-BRIEF.md): the sound in a video file made in Studio (Video file). 'none' = pictures and captions only (a silent
 * sound track), 'voice' = his own voice recorded here, 'file' = an audio file he chose. The practice voice is never one of them. */
export const FILE_SOUND = Object.freeze(['none', 'voice', 'file']);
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
  { k: 'format',    label: 'Where you post and how long', why: 'Picks YouTube Shorts, TikTok or both for this channel, and how many seconds your videos run. Research, ideas, scripts and the length check use it. Instagram Reels is set for each brand on Brands.' },
  { k: 'voice',     label: 'Voice and tone',             why: 'Saved for when RICHARD writes scripts. The demo\'s narration voice is chosen in Settings, Voice.' },
  { k: 'goals',     label: 'Goals and upload cadence',   why: 'Shown on your Overview: your goal under the greeting, and your weekly upload target in Uploads this week.' },
  { k: 'budget',    label: 'Budget and limits',          why: 'Will cap spending per video and per month once video making is switched on. Nothing is spent in the demo.' },
  { k: 'timezone',  label: 'Time zone',                  why: 'Overview, Automation and Publishing show their times in this time zone; the Overview’s brand-account posts show each brand’s own time zone, with your phone’s time in brackets when it differs. Today, the Calendar and quiet hours use “Your phone’s clock” instead (Settings, Brands and accounts).' },
  { k: 'boundaries',label: 'Creative boundaries',        why: 'Ideas that use words from your boundaries are left out.' },
  { k: 'availability', label: 'When you can review',     why: 'Saved for scheduling reviews later. The demo does not use it yet.' }
]);

/* ---- record factories (always build records through these) ---- */
const now = () => new Date().toISOString();
/* R51: what an opening line opens with: ONE judge for Live (live-demo.js lineKind: experiments, baselines, the Change and What changed
 * rows, Studio's draft box) and Studio's hook check (production-demo.js hookCheck). The kind is the kind of its FIRST sentence, so a
 * scene that opens with a question and then says "I earn a commission if you buy through my link." still opens with a question.
 * sentencesOf: a line break ends a sentence, and so do . ! ? (a full stop before a digit, as in "3.5 km", does not).
 * endsWithQuestion: a sentence that ends with a question mark (closing quotes or brackets after it allowed).
 * openingKind: 'question' | 'statement' | '' (no words). Pure. */
export const sentencesOf = (s) => String(s || '').split(/\s*\n\s*/).flatMap(l => l.match(/(?:[^.!?]|[.](?=\d))+[.!?]*/g) || []).map(x => x.trim()).filter(Boolean);
export const endsWithQuestion = (sentence) => /\?["”’')\]\s]*$/.test(String(sentence || '').trim());
export const openingKind = (line) => { const first = sentencesOf(line)[0] || ''; return !first ? '' : endsWithQuestion(first) ? 'question' : 'statement'; };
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
    approvedAt: x.approvedAt || null,
    /* Wave 5: what a video that went out WITHOUT a take in Tubeline (the demo's records) opened with, and its cover text, so
     * RICHARD can read the hook and the cover like a take's. A video with an approved take reads them from that take. */
    hook: str(x.hook, 240), coverText: str(x.coverText, 40),
    /* R48: its kind of Short (VIDEO_KINDS, '' = not known) for Live's "Kind of video"; a video with an approved take reads the take's */
    kind: oneOf(x.kind, VIDEO_KINDS, ''),
    /* Wave 6: what this Short earns from (Studio and Publishing ask; store.ACTIONS.setVideoMoney). kind '' = not answered */
    money: videoMoney(x.money),
    /* Wave 8 (schema 14): the brand this video belongs to, stamped ONCE (store.ACTIONS.stampVideoBrand refuses to change it; '' = not
     * assigned) and where it came from ('' = made before Wave 8, 'studio', 'folder') */
    brandId: str(x.brandId, 40), source: oneOf(x.source, FINISHED_SOURCES, '')
  };
}
/** Wave 6: what one Short earns from: kind '' (not answered) | MONEY_KINDS, and the product or offer's name. */
export function videoMoney(m) {
  const o = m && typeof m === 'object' ? m : {};
  return { kind: oneOf(o.kind, MONEY_KINDS, ''), product: str(o.product, 80) };
}

/** One of three takes. `stages` is per-stage status so a failed stage retries alone. */
export function variant(x = {}) {
  return {
    id: str(x.id, 40) || uid('var'), label: str(x.label, 2) || 'A', angle: str(x.angle, 160), version: num(x.version, 1, 999, 1),
    kind: oneOf(x.kind, VIDEO_KINDS, ''),   // R48: its kind of Short (VIDEO_KINDS), from the script it was made from; '' = not known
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
    log: Array.isArray(x.log) ? x.log.slice(-60).map(l => ({ at: l?.at || now(), stage: str(l?.stage, 20), kind: oneOf(l?.kind, ['info', 'error', 'retry'], 'info'), provider: str(l?.provider, 30), message: str(l?.message, 300) })) : [],
    /* Wave 7 (schema 12): the latest video file made of this take (one; making it again replaces it), or null. Only store.ACTIONS
     * markFileMade sets it; export.js fileState is the one judge of whether it still matches the take. */
    file: fileMade(x.file),
    /* R61 (schema 13): the sound he chose for this take's video file (Studio, Video file), kept with the take so a reload keeps it
     * and every screen judges the file against the same choice (export.js fileState). Only store.ACTIONS setTakeSound and
     * markFileMade set it. A take saved before schema 13 that has a file starts with the sound that file was made with. */
    sound: takeSound(x.sound) || soundOfFile(fileMade(x.file))
  };
}
/** R61: the sound chosen for a take's video file, or null (not chosen yet). kind: FILE_SOUND; key: voiceover.js soundKey of that
 *  choice when he picked it or his recordings changed (16 hex, '' for none; only a fingerprint, never the sound); at: when. */
export function takeSound(x) {
  if (!x || typeof x !== 'object' || !FILE_SOUND.includes(x.kind)) return null;
  return { kind: x.kind, key: x.kind === 'none' ? '' : str(x.key, 16), at: isoOr(x.at) };
}
/** R61: the sound a made file has, as a take's chosen sound (null when there is no file). */
export const soundOfFile = (f) => f ? takeSound({ kind: f.sound, key: f.soundKey, at: f.at }) : null;
/** Wave 7: the note that a video file was made of a take (Tubeline never keeps the file itself). null when empty (no name).
 *  version: the take version it shows; picture: export.js filePicture at the time (16 hex); engine: EXPORT.engine; name: its file
 *  name; bytes, sec, width, height, fps, codec: read from the made file; sound: FILE_SOUND; soundLabel: the words for its sound;
 *  soundKey: voiceover.js soundKey (16 hex, '' for none); soundAi: his answer "Is this an AI voice?" (null = not answered);
 *  savedAt: when he pressed Save to this computer (null = not yet); demo: made from demo data. */
export function fileMade(x) {
  if (!x || typeof x !== 'object' || !str(x.name, 120)) return null;
  return { at: isoOr(x.at), version: num(x.version, 1, 999, 1), picture: str(x.picture, 16), engine: str(x.engine, 12), name: str(x.name, 120),
    bytes: num(x.bytes, 0, 4e9, 0), sec: num(x.sec, 0, 600, 0), width: num(x.width, 1, 8192, 1080), height: num(x.height, 1, 8192, 1920), fps: num(x.fps, 1, 120, 30),
    codec: str(x.codec, 20), sound: oneOf(x.sound, FILE_SOUND, 'none'), soundLabel: str(x.soundLabel, 120), soundKey: str(x.soundKey, 16), soundAi: tri(x.soundAi),
    savedAt: typeof x.savedAt === 'string' && !Number.isNaN(Date.parse(x.savedAt)) ? x.savedAt : null, demo: !!x.demo };
}
/** R64: the demo's words for a file he can't save (canSaveFile below), the same on every screen. watch: the one sentence; card: on Studio's card and the ready and
 *  watch dialogs (where Save is in his own workspace); elsewhere: on screens that send him to Studio's card. */
export const DEMO_FILE_WORDS = Object.freeze({
  watch: 'This is the demo, so the file is for watching only and is not saved to your computer.',
  card: 'In your own workspace, Save to this computer is here.',
  elsewhere: 'In your own workspace, Save to this computer is on Studio\'s Video file card.'
});
/** R64 (the owner's rule, 11 Dec 2026: nothing from the demo is downloaded to his computer): THE judge of whether a made video file
 *  may be saved to this computer. Never in the demo workspace (doc.mode === 'demo') and never for a file made from demo data
 *  (take.file.demo): a demo file is for watching only. export.js re-exports it; every screen (Save links, words) and
 *  store.ACTIONS.noteFileSaved ask it. doc may be null (then only the file's own demo flag decides). */
export function canSaveFile(doc, take) {
  return !(doc?.mode === MODE.DEMO || take?.file?.demo === true);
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

/** Analytics snapshot. Always says where it came from and which dates it covers.
 *  scope: 'channel' (the channel's totals), 'video' (one video), 'account' (TikTok account totals: followers, likes).
 *  age: AGES ('' = none, e.g. account totals). kind: SNAP_KINDS. fetchedAt: when it was read; for a 'counters' snapshot that is
 *  the moment it was taken (publish + age), and for a missed one the moment it was due.
 *  missing: the snapshot was due and was NOT taken; missingWhy says why in plain words. Its metrics stay empty: a missed snapshot
 *  is never filled in from neighbouring values. Metrics never hold a click-through rate (Tubeline does not read one). */
export function analyticsSnapshot(x = {}) {
  const scope = oneOf(x.scope, ['channel', 'video', 'account'], 'channel'), age = oneOf(x.age ?? x.metrics?.age, AGES, scope === 'channel' ? '28d' : '');
  const missing = !!x.missing, m = x.metrics && typeof x.metrics === 'object' && !missing ? { ...x.metrics } : {};
  delete m.age; for (const k of Object.keys(m)) if (/^ctr/i.test(k)) delete m[k];
  return { id: str(x.id, 40) || uid('an'), scope, videoId: str(x.videoId, 40),
    from: str(x.from, 10), to: str(x.to, 10), source: oneOf(x.source, ['demo', 'youtube_data', 'youtube_analytics', 'tiktok', 'manual'], 'demo'),
    platform: oneOf(x.platform, ['youtube', 'tiktok', 'all'], 'youtube'),
    channelId: str(x.channelId, 60), account: str(x.account, 100),   // R34: whose numbers these are ('' = not recorded)
    age, kind: oneOf(x.kind, SNAP_KINDS, scope === 'account' ? 'account' : age === '1h' || age === '24h' ? 'counters' : 'days'),
    publishedAt: x.publishedAt || null,   // join: a 'counters' snapshot keeps when its video went out (docs/LIVE.md section 10; 003 needs it)
    missing, missingWhy: missing ? str(x.missingWhy, 200) || 'Not taken (no reason recorded)' : '',
    metrics: m, fetchedAt: x.fetchedAt || now() };
}

/** Wave 5: one experiment the owner created from one of RICHARD's drivers. It changes ONE thing on an upcoming video and says
 *  what to measure, at which age, against which baseline (comparable uploads: middle value, lowest to highest, n, which ones).
 *  status: planned (no video yet) -> running (its video is out) -> waiting (for its age) -> done (result recorded) | dropped.
 *  result: what happened against the baseline, in plain words; never a claim of certainty. */
export function experiment(x = {}) {
  const ch = x.change && typeof x.change === 'object' ? x.change : {}, b = x.baseline && typeof x.baseline === 'object' ? x.baseline : {}, r = x.result && typeof x.result === 'object' ? x.result : null;
  const n = (v) => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);
  return { id: str(x.id, 40) || uid('xp'), videoId: str(x.videoId, 40) || null,
    createdFrom: { videoId: str(x.createdFrom?.videoId, 40), driverId: str(x.createdFrom?.driverId, 60) },
    hypothesis: str(x.hypothesis, 300),
    change: { field: oneOf(ch.field, EXPERIMENT_FIELDS, 'hook'), from: str(ch.from, 300), to: str(ch.to, 300) },
    metric: str(x.metric, 40), age: oneOf(x.age, ['1h', '24h', '7d'], '24h'),
    platform: oneOf(x.platform, PLATFORMS, 'youtube'),   // join: which platform it is measured on (a TikTok driver gives a TikTok experiment)
    baseline: { middle: n(b.middle), low: n(b.low), high: n(b.high), n: num(b.n, 0, 1000, 0), videoIds: arr(b.videoIds, 50, 40) },
    status: oneOf(x.status, EXPERIMENT_STATUS, 'planned'),
    result: r ? { value: n(r.value), betterThan: num(r.betterThan, 0, 1000, 0), of: num(r.of, 0, 1000, 0), words: str(r.words, 300), at: r.at || now() } : null,
    /* R49 (schema 9): what the takes of its Short were when the experiment was given that Short (store.js sets it whenever videoId is
     * set; null = not recorded, as for experiments saved before schema 9). Facts only, no reading: each take's id, label, version,
     * opening line (scene 1), cover text and length in seconds. The Live engine (live-demo.js changeMade) reads it, so a take that
     * already had the trait before the experiment is never credited with the change. */
    atStart: atStartRec(x.atStart),
    demo: !!x.demo, createdAt: x.createdAt || now(), updatedAt: x.updatedAt || x.createdAt || now() };
}
function atStartRec(a) {
  if (!a || typeof a !== 'object') return null;
  return { at: a.at || null, takes: (Array.isArray(a.takes) ? a.takes : []).slice(0, 12).map(t => ({ variantId: str(t?.variantId, 40), label: str(t?.label, 2), version: num(t?.version, 1, 999, 1),
    hook: str(t?.hook, 900), cover: str(t?.cover, 40), sec: num(t?.sec, 0, 7200, 0) })).filter(t => t.variantId) };
}
/** Wave 5: the state of the Live numbers' refresh. status '' = never tried. problem: a LIVE_PROBLEMS name the owner is trying
 *  in the demo ('' = none). lastOkAt: last successful refresh; lastTryAt: last try, successful or not. */
export function liveState(x = {}) {
  return { lastOkAt: x.lastOkAt || null, lastTryAt: x.lastTryAt || null, status: oneOf(x.status, LIVE_STATUS, ''), error: str(x.error, 240), problem: oneOf(x.problem, LIVE_PROBLEMS, '') };
}
/** Wave 5: a drafted change to a video that is already out (title, description or cover). Nothing is sent: the owner confirms it
 *  (he makes the change in YouTube Studio or the TikTok app; the demo never sends it) or drops it. */
export function metaEdit(x = {}) {
  return { id: str(x.id, 40) || uid('me'), videoId: str(x.videoId, 40), platform: oneOf(x.platform, PLATFORMS, 'youtube'), field: oneOf(x.field, META_FIELDS, 'title'),
    from: str(x.from, 5000), to: str(x.to, 5000), status: oneOf(x.status, META_STATUS, 'staged'), experimentId: str(x.experimentId, 40), demo: !!x.demo, at: x.at || now() };
}

/** Wave 6: the Shorts plan (Plan > Your 10 weeks). start: the day week 1 began, in his time zone ('' = not started).
 *  ticks: step id -> when it was ticked (ISO). Only ids that match SHORTS_STEP_ID are kept. The old guide's ticks stay in `plan`. */
export function shortsPlan(x = {}) {
  const t = x && typeof x.ticks === 'object' && x.ticks ? x.ticks : {}, ticks = {};
  for (const [k, v] of Object.entries(t)) if (SHORTS_STEP_ID.test(k) && v) ticks[k] = isoOr(v);
  return { start: ymd(x?.start), ticks, startedAt: x?.startedAt || null, restartedAt: x?.restartedAt || null };
}
/** Wave 6: one money check (Plan > Money route > Money checks): a period, what was earned and spent in it, optional link page clicks
 *  and sales, a note. Numbers are null when not given (never 0 by default). source: 'owner' (typed by him) or 'demo' (made up). */
export function moneyCheck(x = {}) {
  return { id: str(x.id, 40) || uid('mc'), from: ymd(x.from), to: ymd(x.to),
    earned: cash(x.earned), spent: cash(x.spent), clicks: count(x.clicks), sales: count(x.sales),
    note: str(x.note, 300), source: oneOf(x.source, ['owner', 'demo'], 'owner'), at: x.at || now() };
}
/** Wave 6: the Money route. link: his one money link; tiktokAccount: his TikTok account type ('' = not chosen); tiktokVerified (R52,
 *  schema 11): his answer that TikTok has verified his business (business accounts only, false otherwise); offer: his own small
 *  offer; hub: his link page draft (addresses are text only, never fetched); checks: money checks, newest last. demo: the sample's. */
export function money(x = {}) {
  const l = x.link && typeof x.link === 'object' ? x.link : {}, o = x.offer && typeof x.offer === 'object' ? x.offer : {};
  const items = Array.isArray(x.hub?.items) ? x.hub.items : [];
  return {
    link: { kind: oneOf(l.kind, ['own', 'affiliate'], ''), name: str(l.name, 80), program: oneOf(l.program, ['amazon', 'other'], ''), programName: str(l.programName, 80), hubUrl: str(l.hubUrl, 200) },
    tiktokAccount: oneOf(x.tiktokAccount, ['personal', 'business'], ''),
    /* R52: his answer "TikTok has verified my business" (Tubeline cannot see it). Only with a business account: TikTok gives a business
     * account its bio link once it has verified the business, and does not keep the verification across a switch of account type */
    tiktokVerified: oneOf(x.tiktokAccount, ['personal', 'business'], '') === 'business' && x.tiktokVerified === true,
    offer: { name: str(o.name, 80), promise: str(o.promise, 160), price: str(o.price, 20), where: str(o.where, 200) },
    hub: { items: items.slice(0, 12).map(i => ({ id: str(i?.id, 40) || uid('hub'), label: str(i?.label, 80), kind: oneOf(i?.kind, ['own', 'paid'], 'paid'), url: str(i?.url, 300) })) },
    checks: Array.isArray(x.checks) ? x.checks.slice(-60).map(moneyCheck) : [],
    demo: !!x.demo
  };
}

/** Audit event: every consequential action, by the owner or by RICHARD. Append-only. */
export function auditEvent(x = {}) {
  return { id: str(x.id, 40) || uid('ev'), at: x.at || now(), actor: oneOf(x.actor, ['owner', 'richard', 'system'], 'system'),
    action: str(x.action, 60), target: str(x.target, 80), detail: str(x.detail, 400), link: str(x.link, 120) };
}

/* ---- Wave 8 (schema 14): brands and accounts. docs/WAVE8-BRIEF.md section A. Multi-tenant from the start: every brand, account,
 * personal account, finished video, approval and post carries ownerId (the workspace owner; one owner today, clients later get
 * their own workspace). Deciding functions live in brands.js; changes only through store.ACTIONS. ---- */
/** The bare handle inside anything he might type or paste: a profile link (https://www.instagram.com/name/, tiktok.com/@name?lang=en,
 *  youtube.com/@name), a leading @, a trailing slash, a ?query or #part, spaces and capitals all go. What is left may still be
 *  invalid (handleProblem says so). Used by EVERY comparison and save, so the personal-account guard sees one form only. */
export function bareHandle(h) {
  /* R72: a full stop at either end goes too ("your.personal.ig." copied from a sentence): no handle starts or ends with one */
  /* R73: two or more full stops in a row become one ("your..personal.ig" is a near-copy of "your.personal.ig"): handleProblem refuses
   * them when he types them, and every comparison (the personal guard included) sees the one form */
  return handleCore(String(h ?? '').replace(/\s+/g, '')).replace(/\.{2,}/g, '.').replace(/^\.+|\.+$/g, '');
}
/** What he typed with the link, @, query, slashes and capitals taken off, but nothing else changed (spaces inside and full stops at
 *  the ends stay), so handleProblem judges what he actually typed before any cleanup that would silently change it. */
/** Is this a profile link (a scheme like https://, or a TikTok, Instagram or YouTube address)? Only a link may lose its ?query or
 *  #part (R73): in plain text, "?" or "#" is refused. */
function isLink(h) {
  const t = String(h ?? '').trim().toLowerCase().replace(/^@+\s*/, '');
  return /^[a-z][a-z0-9+.-]*:\/\//.test(t) || /^(?:[a-z0-9-]+\.)*(?:tiktok\.com|instagram\.com|instagr\.am|youtube\.com|youtu\.be)(?=[/?#]|$)/.test(t);
}
function handleCore(h) {
  let t = String(h ?? '').trim().toLowerCase().replace(/^@+\s*/, '');
  t = t.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^(?:[a-z0-9-]+\.)*(?:tiktok\.com|instagram\.com|instagr\.am|youtube\.com|youtu\.be)(?=\/|$)/, '');
  t = t.replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '').replace(/^@+/, '');
  return t.slice(0, 60);
}
/** A handle as it is compared and saved everywhere: "@" + bareHandle ("@Untold.Games " and "https://www.tiktok.com/@untold.games?x=1"
 *  -> "@untold.games"). '' when empty. */
export const normHandle = (h) => { const t = bareHandle(h); return t ? '@' + t : ''; };
/** Letters, numbers, dots, underscores and hyphens only (what YouTube, TikTok and Instagram handles allow). */
const HANDLE_RE = /^[a-z0-9._-]{1,60}$/;
export const HANDLE_ONLY = 'Type the handle only, like @name.';
export const HANDLE_DOT = 'A handle cannot start or end with a full stop. Type the handle only, like @name.';
export const HANDLE_DOTS = 'A handle cannot have two full stops in a row. Type the handle only, like @name.';
/** Why a typed handle can't be used ('' = it can). Empty -> 'empty'; anything that is still not a handle once the link, @ and
 *  capitals are off (a second @, a "/", ":" or "?" left, another site's link, a space inside) -> HANDLE_ONLY; a full stop at either
 *  end -> HANDLE_DOT (R72: checked on what he typed, before bareHandle would quietly drop it). */
export function handleProblem(h) {
  if (!String(h ?? '').trim()) return 'empty';
  if (!isLink(h) && /[?#]/.test(String(h))) return HANDLE_ONLY;   /* R73: plain text keeps its "?" or "#", so it is not a handle */
  const core = handleCore(h);
  if (/\s/.test(core) || !HANDLE_RE.test(core)) return HANDLE_ONLY;
  if (/\.\./.test(core)) return HANDLE_DOTS;
  return /^\.|\.$/.test(core) ? HANDLE_DOT : '';
}
/** A brand's address part: "Untold Games (example)" -> "untold-games-example". */
export const slugify = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
/** 'HH:MM' (24 h) or ''. */
export const hhmm = (v) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? '').trim()); if (!m) return ''; const h = +m[1], mi = +m[2]; return h < 24 && mi < 60 ? `${String(h).padStart(2, '0')}:${m[2]}` : ''; };
const hex = (v, d) => /^#[0-9a-fA-F]{6}$/.test(String(v ?? '')) ? String(v).toUpperCase() : d;
const ymdOr = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null;
/** The calendar day (YYYY-MM-DD) at time t in time zone tz. */
export function ymdIn(tz, t = Date.now()) {
  try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t)).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}`; }
  catch { return new Date(t).toISOString().slice(0, 10); }
}
/** The moment (ISO) that is clock time hm ('HH:MM') on day ymd in time zone tz. Pure; daylight-saving safe (two passes). */
export function zonedIso(ymd, hm, tz) {
  const [y, mo, d] = String(ymd).split('-').map(Number), [h, mi] = (hhmm(hm) || '00:00').split(':').map(Number), want = Date.UTC(y, mo - 1, d, h, mi);
  const off = (t) => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - t; } catch { return 0; } };
  let t = want - off(want); t = want - off(t); return new Date(t).toISOString();
}
/** The clock time 'HH:MM' of moment iso in time zone tz. */
export function hmIn(tz, iso) {
  try { return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)); } catch { return new Date(iso).toISOString().slice(11, 16); }
}
/** Brand. logo: placeholder initials and colour until a logo is designed (designed: false). rules: which safety check its videos get
 *  (fan-lore: Untold Games' list; health: Home Fit Basics' list; general: the checks every brand gets). googleGroup: which Google login
 *  holds its YouTube channel (one login per 3 to 4 brands). whatWorks: the example "What works" sentence (Wave 12 works it out). */
export function brand(x = {}) {
  const name = str(x.name, 60), lg = x.logo && typeof x.logo === 'object' ? x.logo : {}, f = x.fingerprint && typeof x.fingerprint === 'object' ? x.fingerprint : {};
  const initials = (str(lg.initials, 3) || name.replace(/\(.*?\)/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('')).toUpperCase().slice(0, 3);
  const ww = x.whatWorks && typeof x.whatWorks === 'object' ? x.whatWorks : null;
  return { id: str(x.id, 40) || uid('brand'), ownerId: str(x.ownerId, 60), name, slug: slugify(x.slug || name) || 'brand',
    logo: { initials: initials || 'B', colour: hex(lg.colour, '#4A4A52'), shape: oneOf(lg.shape, ['round', 'square', 'cut'], 'square'), designed: !!lg.designed },
    niche: str(x.niche, 120), audience: str(x.audience, 200), language: str(x.language, 30) || 'English', timeZone: str(x.timeZone, 60) || guessTz(),
    rules: oneOf(x.rules, BRAND_RULES, 'general'), googleGroup: str(x.googleGroup, 40) || 'Google login 1',
    fingerprint: { voice: str(f.voice, 80), music: str(f.music, 80), look: str(f.look, 120), scriptShape: str(f.scriptShape, 120) },
    notAffiliated: str(x.notAffiliated, 240),
    whatWorks: ww ? { line: str(ww.line, 240), n: num(ww.n, 0, 10000, 0), chart: Array.isArray(ww.chart) ? ww.chart.slice(0, 6).map(c => ({ label: str(c?.label, 30), value: num(c?.value, 0, 1e9, 0) })) : [], source: oneOf(ww.source, ['example', 'demo', 'live'], 'example') } : null,
    createdAt: x.createdAt || now(), demo: !!x.demo, example: !!x.example };
}
/** The account's numbers block (made-up example or demo numbers until Wave 12 reads real ones). null = none yet. spark: views per day,
 *  oldest first (at most 28). */
export function accountNumbers(n) {
  if (!n || typeof n !== 'object') return null;
  const c = (v) => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Math.max(0, Math.round(Number(v)));
  return { source: oneOf(n.source, ['example', 'demo', 'live'], 'example'), asOf: n.asOf || null,
    followers: c(n.followers), followers28: c(n.followers28), viewsToday: c(n.viewsToday), views7: c(n.views7), views28: c(n.views28), viewsStart: c(n.viewsStart),
    spark: Array.isArray(n.spark) ? n.spark.slice(-28).map(v => c(v) ?? 0) : [] };
}
/** Account: one brand's account on one platform. brandId never changes after it is made. personal is ALWAYS false: personal accounts
 *  are never accounts (see personalAccount). route: how a post goes out ('by-hand' until the platform approves Tubeline).
 *  capPerDay: his number for this account (CAP_RANGE). ramp: new accounts post week1 a day in their first week, week2 in the second.
 *  slots: post times in the brand's time zone; Tubeline suggests them (suggestedAt) and once he accepts them they are fixed (lockedAt).
 *  paused: {at, why} or null; only this account stops. fromConnection: the Wave 1-7 connection this account was made from (its
 *  connection status is read there, brands.js accountConnection); '' for the others, whose (demo) status is `connection`. */
export function account(x = {}) {
  const r = x.ramp && typeof x.ramp === 'object' ? x.ramp : {}, sl = x.slots && typeof x.slots === 'object' ? x.slots : {}, h = x.health && typeof x.health === 'object' ? x.health : {};
  const cn = x.connection && typeof x.connection === 'object' ? x.connection : {};
  const times = [...new Set((Array.isArray(sl.times) ? sl.times : []).map(hhmm).filter(Boolean))].sort().slice(0, CAP_RANGE.max);
  return { id: str(x.id, 40) || uid('acct'), ownerId: str(x.ownerId, 60), brandId: str(x.brandId, 40), platform: oneOf(x.platform, ACCOUNT_PLATFORMS, 'youtube'),
    handle: normHandle(x.handle), platformId: str(x.platformId, 80), personal: false, route: oneOf(x.route, ACCOUNT_ROUTES, 'by-hand'),
    capPerDay: Math.round(num(x.capPerDay, CAP_RANGE.min, CAP_RANGE.max, CAP_RANGE.dflt)),
    ramp: { startedAt: ymdOr(r.startedAt), week1: Math.round(num(r.week1, 1, CAP_RANGE.max, RAMP_DEFAULT.week1)), week2: Math.round(num(r.week2, 1, CAP_RANGE.max, RAMP_DEFAULT.week2)) },
    slots: { times, suggestedAt: ymdOr(sl.suggestedAt), lockedAt: times.length ? ymdOr(sl.lockedAt) : null },
    paused: x.paused && typeof x.paused === 'object' ? { at: isoOr(x.paused.at), why: str(x.paused.why, 240) || 'Paused by you' } : null,
    health: { state: oneOf(h.state, ACCOUNT_HEALTH, 'ok'), why: str(h.why, 240), at: h.at || null },
    connection: { status: oneOf(cn.status, Object.values(CONN), CONN.NONE), demo: !!cn.demo }, fromConnection: oneOf(x.fromConnection, ['youtube', 'tiktok'], ''),
    /* Wave 9 (schema 15): his posts for each weekday, Monday first (7 whole numbers, each 0 to capPerDay), or null = his number every day */
    pattern: weekPattern(x.pattern, Math.round(num(x.capPerDay, CAP_RANGE.min, CAP_RANGE.max, CAP_RANGE.dflt))),
    numbers: accountNumbers(x.numbers), createdAt: x.createdAt || now(), demo: !!x.demo, example: !!x.example };
}
/** A weekday pattern: 7 whole numbers (Monday first), each 0 to cap, or null. Anything else is null (his number every day). */
export function weekPattern(p, cap = CAP_RANGE.max) {
  if (!Array.isArray(p) || p.length !== 7 || p.some(v => !Number.isFinite(Number(v)))) return null;
  return p.map(v => Math.max(0, Math.min(cap, Math.round(Number(v)))));
}
/** A personal account on the never-use list: platform and handle only (never a password). Never connected, never posted to. */
export function personalAccount(x = {}) {
  return { id: str(x.id, 40) || uid('pers'), ownerId: str(x.ownerId, 60), platform: oneOf(x.platform, ACCOUNT_PLATFORMS, 'tiktok'), handle: normHandle(x.handle), at: x.at || now(), demo: !!x.demo };
}
function captionSet(c) {
  const o = c && typeof c === 'object' ? c : {}, y = o.youtube && typeof o.youtube === 'object' ? o.youtube : {};
  return { youtube: { title: str(y.title, 100), description: str(y.description, 5000) }, tiktok: str(o.tiktok, 2200), instagram: str(o.instagram, 2200) };
}
export { captionSet };
/** A finished video waiting to go out (docs/HANDOFF-VIDEO.md): from Studio (videoId set) or the watched folder (fileName set).
 *  brandId is stamped once ('' = Not assigned: nothing can happen to it until he picks a brand). captions: the drafts he edits
 *  (draftedBy 'demo' = made-up demo drafts, free). ticks: the safety-check lines only he can tick (line id -> when). state: 'waiting'
 *  (for approval) or 'approved' (approvalId set). A rejected video is removed (store.ACTIONS.rejectFinished). */
export function finishedVideo(x = {}) {
  const s = x.series && typeof x.series === 'object' && str(x.series.name, 80) ? { name: str(x.series.name, 80), part: Math.round(num(x.series.part, 1, 999, 1)), of: x.series.of == null ? null : Math.round(num(x.series.of, 1, 999, 1)) } : null;
  const t = x.ticks && typeof x.ticks === 'object' ? x.ticks : {}, ticks = {};
  for (const [k, v] of Object.entries(t)) if (/^[a-z0-9-]{1,30}$/.test(k) && v) ticks[k] = isoOr(v);
  return { id: str(x.id, 40) || uid('fin'), ownerId: str(x.ownerId, 60), brandId: str(x.brandId, 40), source: oneOf(x.source, FINISHED_SOURCES, 'folder'),
    videoId: str(x.videoId, 40), fileName: str(x.fileName, 120), title: str(x.title, 120), lengthSec: Math.round(num(x.lengthSec, 0, 600, 0)),
    series: s, aiVoice: tri(x.aiVoice), aiVisuals: tri(x.aiVisuals), year: x.year == null || x.year === '' ? null : Math.round(num(x.year, 1, 999, 1)), paid: !!x.paid,
    facts: Array.isArray(x.facts) ? x.facts.slice(0, 40).map(f => ({ text: str(f?.text, 300), kind: oneOf(f?.kind, FACT_KINDS, 'claim'), source: str(f?.source, 300) })).filter(f => f.text) : [],
    cover: { text: str(x.cover?.text, 40), hue: num(x.cover?.hue, 0, 360, 0) }, madeAt: x.madeAt || now(),
    captions: captionSet(x.captions), draftedBy: oneOf(x.draftedBy, ['demo', 'ai', 'owner'], ''), ticks,
    state: oneOf(x.state, ['waiting', 'approved'], 'waiting'), approvalId: str(x.approvalId, 40),
    /* Wave 9 (schema 15): his copy of the file on this computer. deletedAt: when he told Tubeline he deleted it (Tubeline cannot delete
     * it itself: schedule.macCopyState) */
    /* R80: by: who deleted it ('owner' pressed I deleted it, 'tubeline' deleted it in his iCloud Drive folder); saved: where Tubeline
     * itself saved the file in that folder ({parts, name}, Live only: js/icloud.js saveFinished). Only a saved file is ever deleted by
     * Tubeline, at the place it was saved. */
    macCopy: { deletedAt: x.macCopy?.deletedAt ? isoOr(x.macCopy.deletedAt) : null, by: oneOf(x.macCopy?.by, ['owner', 'tubeline'], ''),
      saved: Array.isArray(x.macCopy?.saved?.parts) && x.macCopy.saved.parts.length && str(x.macCopy.saved.name, 160)
        ? { parts: x.macCopy.saved.parts.slice(0, 6).map(q => str(q, 120)).filter(Boolean), name: str(x.macCopy.saved.name, 160), at: x.macCopy.saved.at ? isoOr(x.macCopy.saved.at) : null } : null },
    demo: !!x.demo, example: !!x.example };
}
/** His approval of one finished video for its brand's accounts: the final captions, where and when (brand time zone), the exact words
 *  of the confirmation he pressed, the safety-check results. Append-only: never edited after it is made. */
export function approval(x = {}) {
  return { id: str(x.id, 40) || uid('appr'), ownerId: str(x.ownerId, 60), videoId: str(x.videoId, 40), brandId: str(x.brandId, 40), accountIds: arr(x.accountIds, 3, 40),
    captions: captionSet(x.captions), when: Array.isArray(x.when) ? x.when.slice(0, 3).map(w => ({ accountId: str(w?.accountId, 40), at: isoOr(w?.at) })) : [],
    text: str(x.text, 600), checks: Array.isArray(x.checks) ? x.checks.slice(0, 40).map(c => ({ id: str(c?.id, 30), ok: !!c?.ok })) : [],
    at: x.at || now(), actor: oneOf(x.actor, ['owner'], 'owner'), demo: !!x.demo };
}
/** One post of a finished video on one account. 'planned' becomes due at `at` (brands.js postState); 'by-hand' = handed to him. */
export function brandPost(x = {}) {
  const c = x.caption && typeof x.caption === 'object' ? x.caption : null;
  return { id: str(x.id, 60) || uid('post'), ownerId: str(x.ownerId, 60), accountId: str(x.accountId, 40), brandId: str(x.brandId, 40), finishedId: str(x.finishedId, 40),
    title: str(x.title, 120), at: isoOr(x.at), state: oneOf(x.state, POST_STATES, 'planned'),
    /* Wave 9 (schema 15): the caption for this post's platform as approved ({title, text}; title only on YouTube), the link he pasted
     * after posting by hand and how it was checked, when he posted or skipped it, when he answered the hand-off card's account question
     * with the brand's handle, where it was before he moved it, and when HE last changed it (byOwnerAt: example posts he touched are
     * kept as they are when the demo rolls to a new day, fixtures.rollDemoDay) */
    caption: c ? { title: str(c.title, 100), text: str(c.text, 5000) } : null,
    link: str(x.link, 300), linkCheck: oneOf(x.linkCheck, LINK_CHECKS, ''), postedAt: x.postedAt ? isoOr(x.postedAt) : null, skippedAt: x.skippedAt ? isoOr(x.skippedAt) : null,
    handoffAt: x.handoffAt ? isoOr(x.handoffAt) : null, movedFrom: x.movedFrom ? isoOr(x.movedFrom) : null, byOwnerAt: x.byOwnerAt ? isoOr(x.byOwnerAt) : null,
    /* R80: why he last moved it to a time Tubeline offered: 'missed' (the next free time after it was missed), 'over' (a free day after
     * it went over its day's number), 'quiet' (out of his quiet hours), or '' (he picked the time himself, or never moved it) */
    movedWhy: oneOf(x.movedWhy, MOVED_WHY, ''),
    /* R80: his phone's clock when he moved it (movedWhy 'quiet' was measured on it; schedule.movedNote names it when his clock changed) */
    movedTz: str(x.movedTz, 60),
    /* R81 (reviewers R80: after a reload the hand-off card asked "Post it now anyway?" again): when he said "Post it now anyway"
     * (store.ACTIONS.postEarly) */
    earlyAt: x.earlyAt ? isoOr(x.earlyAt) : null,
    /* R83: the one demo example post made missed on purpose (fixtures.rollDemoDay keeps it missed and never invents another) */
    exampleMissed: !!x.exampleMissed,
    demo: !!x.demo, example: !!x.example };
}
/** The brand and accounts made from the Wave 1-7 single connection (migration 13 -> 14 and fresh demo data). Demo: "Pocket Physics
 *  (demo)" (fixtures.js). His own workspace: one brand named after the connected YouTube channel, only if something is connected. Every
 *  video made before gets this brand (stamped once). Returns {brands, accounts}; nothing when the document already has brands. */
export function brandsFromConnections(w) {
  if ((w.brands || []).length) return { brands: [], accounts: [] };
  const c = w.connections || {}, used = ['youtube', 'tiktok'].filter(p => c[p] && (c[p].status !== CONN.NONE || c[p].account));
  const demo = w.mode === MODE.DEMO, seed = demo ? demoBrandsSeed(w) : null;
  if (!seed && !used.length) return { brands: [], accounts: [] };
  const b = brand(seed ? { ...seed.legacy, ownerId: w.ownerId } : { name: str(c.youtube?.account, 60) || 'My brand', niche: w.profile?.niche, language: w.profile?.language, timeZone: w.profile?.timezone, rules: 'general', ownerId: w.ownerId });
  const handleOf = (p) => p === 'youtube' ? (seed?.legacyHandles?.youtube || c.youtube?.account || '') : (c.tiktok?.account || '').replace(/\s*\(demo\)\s*$/, '');
  const accounts = used.map(p => account({ id: `acct_${b.id}_${p}`, ownerId: w.ownerId, brandId: b.id, platform: p, handle: handleOf(p), platformId: c[p].channelId, fromConnection: p,
    capPerDay: seed ? 1 : CAP_RANGE.dflt, ramp: { startedAt: seed?.legacyStart || null }, slots: seed?.legacySlots?.[p] || {}, numbers: seed?.legacyNumbers?.[p] || null, createdAt: b.createdAt, demo }));
  return { brands: [b], accounts };
}

/** Wave 8: give a document with no brands its brands (migration 13 -> 14 and fresh demo data, fixtures.js demoWorkspace): the brand
 *  made from the single connection (brandsFromConnections), every earlier video stamped with it, and in the demo the example brands,
 *  never-use list, finished videos and posts. Changes w and returns it. */
export function addBrands(w) {
  if ((w.brands || []).length) return w;
  const made = brandsFromConnections(w); w.brands.push(...made.brands); w.accounts.push(...made.accounts);
  const home = made.brands[0];
  if (home) for (const v of w.videos) if (!v.brandId) v.brandId = home.id;
  if (w.mode === MODE.DEMO) { const ex = demoBrandsSeed(w); w.brands.push(...ex.brands.map(brand)); w.accounts.push(...ex.accounts.map(account));
    w.personalAccounts.push(...ex.personal.map(personalAccount)); w.finished.push(...ex.finished.map(finishedVideo));
    /* Wave 9: the example posts (yesterday, today and the next days) come from the accounts' own patterns and times, so they never
     * fall in his quiet hours; demoDay is the day they were made for (fixtures.rollDemoDay moves them on to the current day) */
    rollDemoDay(w, Date.now(), { force: true }); }
  return w;
}
/** The whole workspace document. One per owner. */
export function workspace(x = {}) {
  const conns = x.connections || {};
  return {
    schema: SCHEMA, mode: oneOf(x.mode, Object.values(MODE), MODE.DEMO),
    profile: channelProfile(x.profile || {}),
    setup: { step: num(x.setup?.step, 0, SETUP_FIELDS.length + 3, 0), done: !!x.setup?.done, skipped: arr(x.setup?.skipped, 20, 30), startedAt: x.setup?.startedAt || null },
    connections: Object.fromEntries(PROVIDERS.map(p => [p, providerConnection(p, conns[p] || {})])),
    plan: { start: str(x.plan?.start, 10), ticks: x.plan?.ticks && typeof x.plan.ticks === 'object' ? x.plan.ticks : {} },   // the old guide's ticks: kept, unused since Wave 6
    shortsPlan: shortsPlan(x.shortsPlan || {}),
    money: money(x.money || {}),
    ideas: Array.isArray(x.ideas) ? x.ideas.slice(-300).map(idea) : [],
    ideaBatches: Array.isArray(x.ideaBatches) ? x.ideaBatches.slice(-60).map(ideaBatch) : [],
    research: research(x.research || {}),
    videos: Array.isArray(x.videos) ? x.videos.map(video) : [],
    feedback: Array.isArray(x.feedback) ? x.feedback.map(feedback) : [],
    publishJobs: Array.isArray(x.publishJobs) ? x.publishJobs.map(publishJob) : [],
    analytics: Array.isArray(x.analytics) ? x.analytics.map(analyticsSnapshot) : [],
    experiments: Array.isArray(x.experiments) ? x.experiments.slice(-200).map(experiment) : [],
    live: liveState(x.live || {}),
    metaEdits: Array.isArray(x.metaEdits) ? x.metaEdits.slice(-200).map(metaEdit) : [],
    audit: Array.isArray(x.audit) ? x.audit.slice(-500).map(auditEvent) : [],
    automation: automation(x.automation || {}),
    beta: { baselineMinutesPerVideo: x.beta?.baselineMinutesPerVideo ?? null },
    learning: { resetAt: x.learning?.resetAt || null },   // feedback before this time no longer counts as a learned preference
    ui: x.ui && typeof x.ui === 'object' ? x.ui : {},
    /* Wave 8 (schema 14): brands and accounts. ownerId: the workspace owner ('owner_demo' in the demo; his user id when live). */
    ownerId: str(x.ownerId, 60) || (oneOf(x.mode, Object.values(MODE), MODE.DEMO) === MODE.DEMO ? 'owner_demo' : ''),
    brands: Array.isArray(x.brands) ? x.brands.slice(0, 100).map(brand) : [],
    accounts: Array.isArray(x.accounts) ? x.accounts.slice(0, 300).map(account) : [],
    personalAccounts: Array.isArray(x.personalAccounts) ? x.personalAccounts.slice(0, 20).map(personalAccount) : [],
    finished: Array.isArray(x.finished) ? x.finished.slice(-300).map(finishedVideo) : [],
    approvals: Array.isArray(x.approvals) ? x.approvals.slice(-1000).map(approval) : [],
    posts: Array.isArray(x.posts) ? x.posts.slice(-3000).map(brandPost) : [],
    /* Wave 9 (schema 15): phoneTz = the time zone of HIS phone's clock (quiet hours, midnight to 9:00, follow it; post times are the
     * brand's). demoDay: the day (his phone's) the demo's example posts are for ('' outside the demo). */
    /* R80 (owner, 13 Dec 2026): his phone's clock is Central time (America/Chicago) until he picks another. folder: the iCloud Drive
     * folder he picked in Chrome for the finished videos (Live mode only; its name and when; the folder's handle itself stays in this
     * browser, js/icloud.js), or null. */
    schedule: { phoneTz: validZone(x.schedule?.phoneTz) || 'America/Chicago',
      folder: x.schedule?.folder?.name ? { name: str(x.schedule.folder.name, 120), at: isoOr(x.schedule.folder.at) } : null },
    demoDay: ymd(x.demoDay),
    /* R83: the moment the demo's example posts last rolled on (fixtures.rollDemoDay counts new days from it, so a phone clock change alone
     * moves nothing) */
    demoAt: x.demoAt && !Number.isNaN(Date.parse(x.demoAt)) ? new Date(x.demoAt).toISOString() : '',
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
  },
  /* 5 -> 6: Wave 5 Live. Snapshots gain age, kind and missing (analyticsSnapshot moves metrics.age to age and drops any click-
   * through rate). New: experiments, live (refresh state), metaEdits. The last refresh is the newest channel snapshot's time.
   * Demo: the sample channel's history grows to 12 Shorts over 6 weeks (fixtures.js demoHistory), placed around the document's
   * own vid_d1 so its dates stay where the owner saw them; the old demo snapshots (with their click-through rates and the old
   * 7-day window that ended a day late) are replaced by the new ones. Anything the owner made is kept as it is. */
  (old) => {
    const w = workspace(old);
    const ch = w.analytics.filter(a => a.scope === 'channel').map(a => a.fetchedAt).filter(Boolean).sort().pop() || null;
    if (!old?.live) w.live = liveState(ch ? { lastOkAt: ch, lastTryAt: ch, status: 'ok' } : {});
    const d1 = w.mode === MODE.DEMO && w.videos.find(v => v.id === 'vid_d1' && v.demo && v.publishedAt);
    if (d1) {
      const h = demoHistory(new Date(d1.publishedAt).setDate(new Date(d1.publishedAt).getDate() + 12)), has = (list, id) => list.some(x => x.id === id);
      for (const v of h.videos) { const mine = w.videos.find(x => x.id === v.id); if (!mine) w.videos.push(v); else if (mine.demo) { mine.hook ||= v.hook; mine.coverText ||= v.coverText; } }
      for (const j of h.publishJobs) if (!has(w.publishJobs, j.id) && w.videos.some(v => v.id === j.videoId)) w.publishJobs.push(j);
      w.analytics = [...w.analytics.filter(a => a.source !== 'demo'), ...h.analytics];
      for (const e of h.audit) if (!w.audit.some(x => x.action === e.action && x.target === e.target)) w.audit.push(e);
      if (!old?.live) w.live = liveState(h.live);
    }
    w.schema = 6; return w;
  },
  /* 6 -> 7 (join, 2026-12-11): experiment.platform (missing = 'youtube', as before), snapshot.publishedAt and the snapshot kind
   * 'audience'. A counters snapshot learns when its video went out (YouTube: the video's publish time; TikTok: its TikTok record's).
   * A demo document that has no audience row gets the sample channel's made-up age groups (fixtures.js demoHistory), placed like
   * step 5 -> 6. Nothing the owner made changes. */
  (old) => {
    const w = workspace(old);
    for (const a of w.analytics) if (a.kind === 'counters' && !a.publishedAt && a.videoId) {
      const v = w.videos.find(x => x.id === a.videoId), j = a.platform === 'tiktok' && w.publishJobs.filter(x => x.videoId === a.videoId && x.platform === 'tiktok' && x.doneAt).map(x => x.doneAt).sort()[0];
      a.publishedAt = a.platform === 'tiktok' ? (j || null) : (v?.publishedAt || null);
    }
    const d1 = w.mode === MODE.DEMO && !w.analytics.some(a => a.kind === 'audience') && w.videos.find(v => v.id === 'vid_d1' && v.demo && v.publishedAt);
    if (d1) w.analytics.push(...demoHistory(new Date(d1.publishedAt).setDate(new Date(d1.publishedAt).getDate() + 12)).analytics.filter(a => a.kind === 'audience'));
    w.schema = 7; return w;
  },
  /* 7 -> 8 (R48): video.kind and variant.kind, so Live's "Kind of video" groups Shorts by real format names (it used to offer a take's
   * whole plan, "In the example script: a fast countdown ...", and the word "Short"). Demo: the sample channel's records get their
   * made-up kinds (fixtures.js DEMO_KINDS), and the takes of the example project and its practice copies get the kind of the example
   * script they were made from (seed/moon.js, by take label). Nothing else changes; a kind already set is kept. */
  (old) => {
    const w = workspace(old);
    if (w.mode === MODE.DEMO) for (const v of w.videos) {
      if (v.demo && !v.kind && DEMO_KINDS[v.id]) v.kind = DEMO_KINDS[v.id];
      if (v.seed === MOON_SEED.key) for (const t of v.variants) if (!t.kind) t.kind = MOON_SEED.takes.find(x => x.label === t.label)?.kind || '';
    }
    w.schema = 8; return w;
  },
  /* 8 -> 9 (R49): experiment.atStart, what its Short's takes were when it was given that Short. Experiments saved before have none
   * (null: not recorded, so the older rule applies to them); nothing is guessed for them and nothing else changes. */
  (old) => { const w = workspace(old); w.schema = 9; return w; },
  /* 9 -> 10 (Wave 6): shortsPlan, money and video.money (all empty: '' = not answered); the old guide's `plan` is kept as it is.
   * Demo documents only (the sample channel's vid_d1 is there), and only where the document has none yet: the sample's plan started
   * 45 days before the history's "today" (week 7), its money route, link page, TikTok account and one money check (fixtures.js
   * demoShortsPlan, demoMoney), and what the sample's Shorts earn from (DEMO_VIDEO_MONEY: vid_d12 an affiliate link, with its
   * disclosure in its YouTube record's description; the sample's other Shorts that are out or scheduled: nothing). The example
   * project and its copies stay unanswered. L2: the demo experiments' baselines and result words are worked out again by the Live
   * engine's one rule (registered by store.js, demoExperimentRule); the owner's experiments keep theirs. Nothing he made changes. */
  (old) => {
    const w = workspace(old);
    const d1 = w.mode === MODE.DEMO && w.videos.find(v => v.id === 'vid_d1' && v.demo && v.publishedAt);
    if (d1) {
      const ref = new Date(d1.publishedAt); ref.setDate(ref.getDate() + 12);
      if (!old?.shortsPlan) w.shortsPlan = shortsPlan(demoShortsPlan(ref.getTime()));
      if (!old?.money) w.money = money(demoMoney(ref.getTime()));
      demoVideoMoney(w.videos, w.publishJobs, (v) => !!(old?.videos || []).find(x => x && x.id === v.id)?.money);
      for (const v of w.videos) v.money = videoMoney(v.money);
    }
    if (w.mode === MODE.DEMO) applyDemoExperimentRule(w);
    w.schema = 10; return w;
  },
  /* 10 -> 11 (R52): money.tiktokVerified, his answer that TikTok has verified his business (false until he ticks it). A business
   * account's bio link counts as on only with that answer and the plan's step that adds the link (money.js bioLinkOn); choosing
   * "business" alone no longer turns it on. Nothing else changes. */
  (old) => { const w = workspace(old); w.schema = 11; return w; },
  /* 11 -> 12 (Wave 7): variant.file, the note that a video file was made of a take. Every take gains file: null (variant() does it);
   * nothing else changes. No demo document gets a file record: a "File made" with no file behind it would be untrue. */
  (old) => { const w = workspace(old); w.schema = 12; return w; },
  /* 12 -> 13 (R61): variant.sound, the sound he chose for the take's video file (variant() does it): a take with a file gets the
   * sound that file was made with (so nothing that matched before is called out of date); every other take gets null. */
  (old) => { const w = workspace(old); w.schema = 13; return w; },
  /* 13 -> 14 (Wave 8): brands and accounts. Every field kept. Today's single YouTube and TikTok connection become the accounts of one
   * brand (demo: "Pocket Physics (demo)"; his own workspace: named after the connected channel, only when something is connected);
   * the connections stay where they are (Waves 1-7 read them). Every video made before is stamped with that brand. A demo document
   * also gets the two example brands, the example never-use list, finished videos and today's example posts (fixtures.js). */
  (old) => {
    const w = workspace(old);
    if (!(old?.brands || []).length) addBrands(w);
    w.schema = 14; return w;
  },
  /* 14 -> 15 (Wave 9): weekday patterns (account.pattern, null = his number every day), the post's caption, link, link check, posted,
   * skipped, hand-off and moved times, the finished video's macCopy, the workspace's schedule (his phone's time zone) and demoDay.
   * Every field kept. A demo document's example posts (made in Wave 8 for the day the demo was made only) are made again for the
   * current day by fixtures.rollDemoDay; nothing he made or changed is touched. */
  (old) => {
    const w = workspace(old);
    if (w.mode === MODE.DEMO && (w.accounts || []).some(a => a.example)) {
      /* the example accounts get their example weekday patterns (a field they did not have), then today's example posts */
      for (const a of w.accounts) if (a.example && !a.pattern && DEMO_PATTERNS[a.id]) a.pattern = weekPattern(DEMO_PATTERNS[a.id], a.capPerDay);
      rollDemoDay(w, Date.now(), { force: true });
    }
    w.schema = 15; return w;
  }
];
/* L2 (Wave 6): ONE baseline rule for every experiment, the demo's finished one included. The rule lives in the Live engine
 * (live-demo.js), which cannot be imported here (it imports this file). store.js registers it before the first load; a demo
 * experiment's baseline and result words are worked out again by it once: by migration 9 -> 10, and when fresh demo data is made. */
let demoXpRule = null;
export function setDemoExperimentRule(fn) { demoXpRule = typeof fn === 'function' ? fn : null; }
/** Work out the demo experiments' baselines and result words again with the registered rule (nothing when none is registered).
 *  The owner's experiments (demo: false) are never touched. Returns the document. */
export function applyDemoExperimentRule(w) {
  if (!demoXpRule || !w || w.mode !== MODE.DEMO) return w;
  /* only the experiments that come with the demo (ids xp_demo...): one the owner created while trying the demo is his, and keeps its own */
  for (const x of w.experiments || []) if (x.demo && /^xp_demo/.test(x.id)) { try { demoXpRule(w, x); } catch (e) { console.warn('demo experiment rule', e); } }
  return w;
}
/* fixtures.js imports this file too; the cycle is safe because neither file calls the other while it loads */
export function migrate(doc, legacy) {
  let d = doc && typeof doc === 'object' ? doc : null, v = d ? (Number(d.schema) || 0) : 0;
  if (!d) { d = MIGRATIONS[0](null, legacy); v = 1; }
  while (v < SCHEMA) { d = MIGRATIONS[v](d, legacy); v++; }
  return guardAtLoad(workspace(d));
}
/** The personal-account guard, checked again at every load: handles are saved in their bare form (account() and personalAccount()
 *  clean them), so a brand account saved before the guard understood links (for example "@https://www.instagram.com/name/") now
 *  shows its real handle, and if that handle is on his personal list the account is paused at once. */
/** Why a brand account was paused by the load-time check (R72: Tubeline found it; he did not mark it). No handle in it: a brand
 *  account on his personal list is never named by its handle. brands.pausedWhy reads it. */
export const GUARD_FOUND = 'Tubeline found this handle on your personal list';
export const YOU_MARKED = 'You put this handle on your personal list';
export function guardAtLoad(w) {
  const mine = new Set((w.personalAccounts || []).map(p => p.handle).filter(Boolean));
  for (const a of w.accounts || []) if (mine.has(a.handle) && !a.paused) a.paused = { at: now(), why: GUARD_FOUND };
  return w;
}

/* ---- tiny validators ---- */
function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
function num(v, lo, hi, d) { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; }
function arr(v, n, len) { return Array.isArray(v) ? v.filter(s => typeof s === 'string').slice(0, n).map(s => s.slice(0, len)) : []; }
function oneOf(v, list, d) { return list.includes(v) ? v : d; }
function tri(v) { return v === true || v === false ? v : null; }   // yes, no, or not answered yet
function platformsOf(v) { const l = Array.isArray(v) ? PLATFORMS.filter(p => v.includes(p)) : []; return l.length ? l : [...PLATFORMS]; }
function ymd(v) { return typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : ''; }
function isoOr(v) { return typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : now(); }
function cash(v) { if (v == null || v === '') return null; v = Number(v); return Number.isFinite(v) ? Math.round(Math.min(1e7, Math.max(0, v)) * 100) / 100 : null; }
function count(v) { if (v == null || v === '') return null; v = Number(v); return Number.isFinite(v) ? Math.round(Math.min(1e9, Math.max(0, v))) : null; }
function validZone(z) { if (typeof z !== 'string' || !z || z.length > 60) return ''; try { new Intl.DateTimeFormat('en', { timeZone: z }); return z; } catch { return ''; } }
function guessTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } }
