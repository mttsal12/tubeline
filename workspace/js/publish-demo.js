/* Tubeline workspace: the publishing engine and the demo's simulated provider (Wave 4, docs/WAVE4-BRIEF.md).
 *
 * Nothing here ever talks to YouTube or TikTok. In the demo a simulated provider moves sent jobs on while this page is open,
 * sped up (seconds, not minutes), and says "demo" or "simulated" wherever it reports a result. There is no real video, so no
 * job ever gets a youtube.com or tiktok.com link. In the live workspace the owner's PC does the sending (docs/PUBLISHING.md);
 * this engine then only keeps the review items current. Nothing runs while the page (demo) or the PC (live) is off.
 *
 * Every change goes through store.ACTIONS (stagePublish, setPublishFields, setReviewItems, resolveReviewItem, confirmSend,
 * patchJob, retryJob, reconcileJob, cancelJob, markPhonePosted, setAutomation, pauseAutomation, resumeAutomation, automationRan,
 * setConnection, setUi, logAudit). Jobs survive a reload: all their state is in the store; a reload mid-upload resumes from the
 * stored progress.
 *
 * Exports:
 *   reviewItems(job, doc)            the preflight list for one job (also accepts (job, video, take, doc), the brief's shape);
 *                                    R40: 'paid-match' (YouTube's paid product placement against TikTok's commercial content for the
 *                                    same take and version, to look at) and 'publish-near' (a release time close to another Short)
 *   tiktokCreatorInfo(doc)           the demo TikTok account's creator info (public account, app not approved by TikTok)
 *   actionBlock(job, action, doc)    '' or why that action cannot be sent now (checked before the confirm dialog)
 *   effectWords(job, action, doc)    {title, lines, units, confirm, blocked, onWord}: the confirm dialog's exact effect
 *   PROBLEMS, PUT_BACK, problemOptions(job, doc), tryProblem(store, jobId, key): the "Try a problem (demo)" menu; R40: it has a
 *                                    rights and a policy problem the preflight finds (review items that need him and stop sending,
 *                                    by him or by automation), kept in ui.pubFlags per job, take and version; simFlags(doc, job)
 *                                    names the ones on now
 *   releaseNear(job, doc), NEAR_RULE R40: a release time he picked within an hour of another Short going public (automation's own
 *                                    rule for its windows): a "Look at this" item and a line in the Schedule dialog
 *   startPublishEngine(store)        review items + simulated provider + automation, every second while the page is open
 *   automationTick(store)            one run of the hands-off rules (demo)
 *   nextWindow(doc, after)           the next free automation window (ISO), or null
 *   windowPlan(doc, after)           {at, skipped: [{at, why}], why}: the next free window, and why each sooner one was skipped
 *   nextWindowWords(doc)             "Next free posting window: … It skipped Mon, Dec 7, 10:00 PM: less than 15 minutes away …"
 *   pauseWords(doc)                  what pausing leaves scheduled ("2 uploads are already scheduled on YouTube ..."), and what is
 *                                    still being sent (pausing does not stop it; R37)
 *   sendingRows(doc)                 R37: YouTube uploads that will go public but are still being sent or checked: never "scheduled"
 *   zoneNote(doc)                    R37: what the posting windows mean since he changed his time zone ('' when nothing changed)
 *   checkWords(job, now)             "Last checked 3 s ago · checks every 5 s while this page is open (demo)"
 *   providerBlock(job, op, doc)      '' or why a step that needs YouTube or TikTok cannot run now: op 'cancel' (Keep it private,
 *                                    cancel a scheduled release) or 'retry'. "Connect YouTube first; until then it still goes
 *                                    public at …". The engine also guards store.ACTIONS.cancelJob and retryJob with it (below).
 *   keepPrivateWords(job, doc)       {title, lines, confirm, blocked}: the Keep it private dialog, or why it cannot be done now;
 *                                    R47: its lines include keepPrivateXp(job, doc): a planned posting-time experiment on that
 *                                    Short (from Live) and what to do so it can still run once the release is cancelled
 *   stillGoingPublic(doc, videoId?)  [{jobId, videoId, label, version, publishAt, at, line}]: uploads still scheduled to go public
 *                                    whose take is no longer approved (for "Take back approval" and Needs your attention)
 *   approvalGone(doc, job)           '' or why the version a job was set up for is no longer the approved one
 *   capWords(doc)                    what automation's "at most N a week" counts, in one sentence
 *   autoGaps(doc)                    [{kind: 'paused'|'stopped', from, to}]: when automation was on but not running (R35)
 *   approvedInGap(doc, video)        the gap the video's approval fell in, or null: such a take stays his to send (R35)
 *   autoMayPick(doc, video)          whether automation may still pick up this approved video's YouTube upload (the engine's
 *                                    own rules: on and running, approved after it was turned on and not while it was paused or
 *                                    stopped, and no YouTube job yet or only one automation has, or will take over)
 *   autoGapWords(doc, video)         '' or why automation leaves a take approved while it was paused or stopped to him
 *   automationPlanFor(doc, videoId)  R36/R37: THE automation decision for one video (code, words, next, thenSends, confirmNote,
 *                                    jobId, earlierId): the engine decides with it, and every screen renders its words
 *   automationStatus(doc, now, opts) automation's state, what waits on him, what it leaves to him, what is scheduled (rows name
 *                                    their project); R39: opts.optIn for the "Turn automation on?" dialog (its `skipped` rows
 *                                    name the takes approved before he turns it on, said before he does)
 *   channelUploads(doc, of)          R39: THE uploads on the YouTube channel other than one take and version's own, with the
 *                                    titles they went out with (other takes of the same project and scheduled demo records too)
 *   titleKey(s), titleOnChannel(...) R39: one rule for "the same title" (word for word, case and punctuation aside), and the
 *                                    uploads with a take's title, for Studio's final check and Publishing's review alike
 *   ONE_UPLOAD_RULE, ONE_UPLOAD_WHY  R39: automation's one-upload rule in one wording (the plan's reasons and Settings)
 *   platformRecord(doc, videoId)     what is on YouTube and TikTok, per take and version, with every copy left behind
 *   retryCopyWords(doc, jobId)       R44: what Try again does to the copies on the platform, in one true sentence (from platformRecord)
 *   problemsOnJob(doc, job), connProblems(doc, p), problemName(key, p)  R44: the simulated problems on now, each with its own Put it back
 *   alreadyOutWords(doc, ...)        "Already out" from a take's side ("being sent now" until it arrived)
 *   approvedPlaces(doc, videoId, tg) R37: the approved take's places (done, being sent, still to do) and automation's plan, for
 *                                    Studio's summary; R39: phone (done for Tubeline, waiting for him to post it from his phone)
 *   runningDoc(doc), resumedDoc(doc) R39: the workspace as automation sees it running (paused: as Resume leaves it), each open
 *                                    review brought up to date as the engine's next run writes it
 *   ruleChangeSends(doc, patch)      R39: what a change of automation's rules lets it send by itself ("Stop asking you first?")
 *   approvalsWhilePaused(doc)        R37: every take approved during the pause going on now, sent or not (the Resume dialog)
 *   unitsUsed(job)                   {uploads, shared, words}: a job's own share of the daily allowances (Tubeline's estimate), the
 *                                    two allowances kept apart; an upload is counted when the file was sent, whether or not it arrived
 *   jobAccount(doc, job)             Wave 8: the brand account a job (or a video's line on a platform) belongs to: {brand,
 *                                    account, words} ("Pocket Physics (demo) > YouTube > @pocketphysics-demo"), or null
 *   accountBlock(job, doc)           Wave 8: '' or why nothing may go out for that account: it, or the account connected now, is
 *                                    on his personal list (never used), or it is paused. actionBlock and confirmSend ask it first.
 *   brandPostRows(doc, now)          Wave 8: the brand accounts' posts today (YouTube, TikTok and Instagram), per brand, for the
 *                                    Publishing list; personal accounts are never in it
 *   selfCheck()                      async: {ok, pass, fail}, run on a scratch copy of the workspace (never the real one)
 *   Words shared with the screens: OWN_LINE (Studio's, re-exported), PREFLIGHT, PRIVATE_REFUSED, INBOX_LATER, NO_LINK,
 *   PRIVACY_WORDS, CAPTION_FILE_WORDS, SOURCES (first-party pages from docs/PROVIDERS.md section 4).
 *
 * Steps that need the platform (R32): cancelling a scheduled release and trying a send again both need YouTube (or TikTok) to
 * be reachable. While the sign-in has expired, the platform is not connected, or another channel is connected, they are refused
 * with what still happens ("it still goes public at …"), never reported as done. startPublishEngine wraps
 * store.ACTIONS.cancelJob and retryJob with providerBlock so every screen that calls them gets the same answer.
 *
 * A version that is no longer approved is never sent (R32): a TikTok post readied for the phone, a missed one, or a failed send
 * whose take changed (or whose approval was taken back) goes back to review with the take-changed item, as an unsent review
 * does. An upload already scheduled on YouTube is not changed (only he decides visibility): its log and the activity list say it
 * still goes public at its time unless he keeps it private.
 *
 * Owner lines (Wave 3 rule): a line of the job's title, description or TikTok caption that is not word for word Tubeline's own
 * text is the owner's. Tubeline never fact-checks it: it is a 'block' review item with Studio's exact words (OWN_LINE), which he
 * deals with by changing it here or marking it as fine with a reason. A line he already vouched for in Studio (same field, same
 * words, on the approved take) carries his Studio reason instead. Which lines are his comes from production-demo.js (metaReview,
 * ownLines): the same line diff Studio uses, never a second matcher.
 *
 * How it goes out (R34): a job is ready only once how it goes out is chosen (YouTube: Upload privately, Schedule or Publish;
 * TikTok: phone, inbox or private post). Until then the review has the item 'action', so "Review complete: ready to send" is never
 * logged before the visibility is chosen. A YouTube job automation set up is the exception: while automation would send it, the
 * item says automation chooses Schedule, and it is 'info' while anything else needs him (so it is not counted as his), and a
 * 'block' once it is the last thing open, which automation answers itself on its next run (within a second) before the job
 * becomes ready. If he chooses how it goes out himself, the job becomes his to send (job.auto off): automation never changes a
 * visibility he chose. startPublishEngine also wraps store.ACTIONS.resolveReviewItem so the store never calls the job ready
 * between his last answer and automation's choice.
 *
 * Field links: a review item fixed on the review screen has go = '#/publishing/<videoId>?p=<platform>&field=<name>', name one of
 * title, description, madeForKids, synthetic, paidPlacement, action, publishAt, privacy, aigc, commercial (focus that field).
 * The TikTok caption is job.description (TikTok's post has one text, its caption; up to 2,200 characters).
 * The item 'take-changed' with an approved newer version is fixed on this screen by store.ACTIONS.stagePublish(videoId, platform).
 *
 * Automation and approvals (R35), one rule everywhere: automation picks up only a take approved while it was on AND running. A take
 * approved before it was turned on, while it was paused, or while it was stopped (YouTube connected to another channel) stays his to
 * send, also after he resumes it: the approve dialog said "nothing happens on its own" then, and resuming never changes that. The
 * gaps come from the activity list (pause / resume / off / on, and the engine's own "stopped" and "runs again" entries). A take
 * approved while it was running is automation's even if he opened its review first (Studio's "Review and send" right after
 * approving): the job set up for that approval is taken over on the next run, unless he already chose or changed anything on it.
 *
 * Words said right the first time (R35): the store writes a few fixed log lines (confirmSend's "to be released at the time you
 * set", resolveReviewItem's "Marked as fine: <first 120 characters>"). guardActions wraps those actions, and the entry the store
 * has just written in that same call is given its full, true words before anything is drawn or saved (never an older entry, and
 * never a second "correction" entry). Keeping a scheduled release private also records its 50-unit video update and the time it
 * finished (store.cancelJob leaves both as they were).
 */
import { PUB_OPEN, PUB_ACTIONS, TIKTOK_PRIVACY, TIKTOK_NOT_SCHEDULED, REVIEW_KINDS, SEVERITY, CONN, PLATFORM_NAMES, SHORT_LIMIT_SEC, STAGES, JOB, stageState, preflightFinding } from './contracts.js';
import * as PD from './production-demo.js';
import * as TITLES from './titles.js';
/* Wave 6: the ONE judge of link words, the money line and the bio link (money.js), shared with Studio's final checks. A namespace
 * import: money.js is written in parallel, and a missing name never stops this module loading */
import * as MONEY from './money.js';
/* Wave 7: the ONE judge of whether a take's video file is up to date (export.js fileState) and its words (fileWords), shared with
 * Studio's Video file card, Overview and RICHARD. A namespace import, called through fileJudge() below: a missing name never stops
 * this module loading. Nothing here makes, keeps or uploads a file. */
import * as EX from './export.js';
import { when, tz as tzOf } from './ui.js';
import { ZONE_NAMES } from './richard.js';
import { demoWorkspace, DEMO_CHANNEL, DEMO_TIKTOK } from './fixtures.js';
/* Wave 8: brands and accounts (brands.js decides every fact about them; it imports only contracts.js) */
import * as BR from './brands.js';
/* R47: the Live engine, for what keeping a release private does to a planned posting-time experiment (keepPrivateXp). Loaded
 * after this module (live-demo.js imports this one), so it is only used when a dialog is drawn, never while modules load. */
let LIVE = null;
import('./live-demo.js').then(m => { LIVE = m; }).catch(() => {});

/* ---------- words shared with the screens ---------- */
export const OWN_LINE = PD.OWN_LINE || 'You wrote this line. Tubeline does not check facts you write, so it cannot tell whether it is true.';
export const PREFLIGHT = 'Tubeline\'s checks are a preflight. YouTube and TikTok make the final policy and rights decisions after you send.';
export const PRIVATE_REFUSED = 'TikTok only lets apps it has not approved post to private accounts. Your TikTok account is public.';
export const INBOX_LATER = 'TikTok has not confirmed this works for Tubeline. We will test it for free before offering it.';
export const NO_LINK = 'Demo: no real video, so no link';
/** R39: what happens to a post made ready for his phone, said the same wherever it is (Studio's approve area and its summary). */
export const PHONE_NEXT = 'Tubeline sends nothing to TikTok: post it in the TikTok app, then mark it as posted on Publishing.';
export const PRIVACY_WORDS = Object.freeze({ PUBLIC_TO_EVERYONE: 'Everyone', MUTUAL_FOLLOW_FRIENDS: 'Friends', FOLLOWER_OF_CREATOR: 'Followers', SELF_ONLY: 'Only you' });
/* first-party pages, all from docs/PROVIDERS.md section 4 */
export const SOURCES = Object.freeze({
  shortsLength: 'https://support.google.com/youtube/answer/15424877',          // Shorts up to 3 minutes; a Short over 1 minute with a copyright claim is blocked
  synthetic: 'https://support.google.com/youtube/answer/14328491',             // altered or synthetic content disclosure
  videos: 'https://developers.google.com/youtube/v3/docs/videos',              // made for kids, synthetic flag, publishAt
  revisions: 'https://developers.google.com/youtube/v3/revision_history',      // paid placement no longer defaults to "no" (2026-11-16)
  insert: 'https://developers.google.com/youtube/v3/docs/videos/insert',       // visibility left out = public
  quota: 'https://developers.google.com/youtube/v3/determine_quota_cost',      // daily allowance: uploads 100 a day, the rest 10,000 units
  cover: 'https://developers.google.com/youtube/v3/docs/thumbnails/set',       // cover only after processing
  devPolicies: 'https://developers.google.com/youtube/terms/developer-policies', // no text added by the app; show the channel
  ttGuidelines: 'https://developers.tiktok.com/doc/content-sharing-guidelines',
  ttDirectPost: 'https://developers.tiktok.com/doc/content-posting-api-reference-direct-post',
  ttCreatorInfo: 'https://developers.tiktok.com/doc/content-posting-api-reference-query-creator-info',
  ttAiLabel: 'https://www.tiktok.com/community-guidelines/en/integrity-authenticity',
  inauthentic: 'https://support.google.com/youtube/answer/1311392',          // YouTube's inauthentic (mass-produced, repetitive) content policy
  elevenBilling: 'https://elevenlabs.io/docs/overview/administration/billing',
  /* Wave 6 (docs/WAVE6-BRIEF.md "Sources", read 11 Dec 2026) */
  ytLinks: 'https://support.google.com/youtube/answer/13748639',               // links in Shorts descriptions and comments can't be tapped
  ytBranded: 'https://support.google.com/youtube/answer/154235',               // paid product placement
  ttBio: 'https://www.tiktok.com/support/faq_detail?id=7581821550328896012',   // the bio link: 1,000 followers, or a verified business account
  ttBranded: 'https://www.tiktok.com/legal/page/global/bc-policy/en',          // Branded Content Policy: viewers know the product without a link
  ttCommercial: 'https://www.tiktok.com/support/faq_detail?id=7636670088170904085', // the commercial content setting
  ftc: 'https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers'
});
const SITE = { youtube: 'YouTube', tiktok: 'TikTok' };
const APP_ONLY_YOU = 'TikTok only lets apps it has not approved post as “Only you”, and only to private accounts.';
const AUTO_MARK = 'Set up by Tubeline (automation)';           // the job log line that says automation staged it (kept for "first on platform")
const DROP_LINE = 'The connection dropped after the file was sent (simulated).';
/* the example project's first YouTube upload shows the brief's simulated drop: it is set when the upload starts, and said so */
const EXAMPLE_ARM = 'Simulated problem set for its step (demo): this is the example project\'s first YouTube upload, so the simulated YouTube drops the connection after the file is sent, to show how Tubeline checks before trying again. Its own Put it back, on the review screen, skips it (and only it).';
const EXAMPLE_NOTE = 'Demo: this is the example project\'s first YouTube upload, so the simulated YouTube drops the connection after the file is sent, to show how Tubeline checks whether it arrived before trying again. Nothing is uploaded twice.';
/** A caption file and the daily allowance, the two allowances kept apart (docs/PROVIDERS.md 4a, YouTube's quota page). */
export const CAPTION_FILE_WORDS = 'A caption file uses 400 of the 10,000 units YouTube allows a day for everything except uploads (the cover uses 50 of the same 10,000). Uploads have their own allowance: 100 a day, 1 each.';
const TICK_MS = 1000, CHECK_MS = 5000, RECONCILE_MS = 3000, UPLOAD_STEP = 17, LEAD_MS = 15 * 60e3;
/* the next check is due half a tick early, so with one tick a second it runs at 5 s, never 6 (R35: "9 s ago · every 5 s") */
const nextCheck = (now, gap = CHECK_MS) => iso(now + gap - TICK_MS / 2);
/** A video update (cancelling a scheduled release keeps it private): 50 of the 10,000 shared units a day (docs/PROVIDERS.md 4a). */
const UPDATE_UNITS = 50;
/* the activity-list entries the engine writes when automation stops for a change of channel, and when it runs again */
const STOP_HEAD = 'Tubeline (automation) stopped';
const STOP_END = 'Tubeline (automation) runs again';
/* the owner's standing answers (Settings > Automation), in the store's words (store.js STANDING) */
const STANDING = [['madeForKids', 'Made for kids'], ['synthetic', 'Altered or synthetic content'], ['paidPlacement', 'Paid product placement']];
/* automation's "Last run" is stamped at least this often while it is on and this page is open (and at once after he turns it on
 * or resumes it), so the time shown is never from before that: it reads "just now" while the page is open */
const HEARTBEAT_MS = 30e3;
/** The ways a job can go out, in the words the review screen uses. */
const ACTION_WORDS = Object.freeze({ upload_private: 'Upload privately', schedule: 'Schedule', publish: 'Publish', phone: 'Post from your phone', inbox: 'Send to your TikTok inbox', private_post: 'Post privately (only you)' });
/* the job log line automation writes when it chooses how a job goes out (and the R33 wording, for jobs saved before R34) */
const AUTO_CHOSE = 'Tubeline (automation) chose how it goes out: Schedule.';
const AUTO_CHOSE_RE = /^Tubeline \(automation\) (chose how it goes out|picked your next free posting window)/;
const ASK_FIRST = 'You asked to send automation\'s first YouTube upload yourself, so you choose how this one goes out and send it, or change that in Settings, Automation.';
const ASK_LOOK = 'You asked to be asked while anything is still to look at, so you choose how this one goes out and send it once you have looked.';
const SOON_WHY = 'less than 15 minutes away (Tubeline leaves 15 minutes to upload and process it first)';
const SECOND_CHANNEL = { title: 'Second Channel (demo)', id: 'UCdemo000000000000000002' };
const SECOND_TIKTOK = { account: '@another.account.demo (demo)', openId: 'demo-open-id-0002' };

/* ---------- small helpers ---------- */
const iso = (ms) => new Date(ms).toISOString();
const ms = (s) => { const t = Date.parse(s || ''); return Number.isFinite(t) ? t : NaN; };
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n - 1), sp = c.lastIndexOf(' '); return (sp > n * 0.6 ? c.slice(0, sp) : c).replace(/[\s,;:]+$/, '') + '…'; };
/* a line quoted as Studio quotes it: a full stop after the closing quote when the line has none of its own */
const qSen = (s, n) => { const c = clip(s, n); return `“${c}”${/[.!?…]["”')\]]*$/.test(c) ? '' : '.'}`; };
const fit = (n, ...tries) => tries.find(t => t.length <= n) || clip(tries[tries.length - 1], n);
/** Text of at most n characters made of whole sentences: the last sentences are left out until it fits, so nothing is cut off
 *  mid-sentence (R35). Only a first sentence longer than n on its own is shortened. */
const whole = (text, n) => {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t;
  const ss = sentences(t); let out = ss[0] || '';
  for (let i = 1; i < ss.length && (out + ' ' + ss[i]).length <= n; i++) out += ' ' + ss[i];
  return out.length <= n ? out : clip(out, n);
};
/** A text's sentences (R37): a sentence ends at . ! or ? outside quotes, or at a closing quote that follows one, when a capital
 *  or an opening quote comes next. A quoted title with a question mark inside (“Moon Gone? Giant Wave”) never ends a sentence,
 *  so no reason is ever cut short at its punctuation. */
function sentences(text) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim(), out = []; let depth = 0, start = 0;
  const next = (k) => t[k] === ' ' && /[A-Z“]/.test(t[k + 1] || '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '“') { depth++; continue; }
    if (c === '”') { depth = Math.max(0, depth - 1); if (!depth && /[.!?]/.test(t[i - 1] || '') && next(i + 1)) { out.push(t.slice(start, i + 1)); start = i + 2; i++; } continue; }
    if (depth || !/[.!?]/.test(c)) continue;
    let k = i + 1; while (k < t.length && /["')\]]/.test(t[k])) k++;
    if (next(k)) { out.push(t.slice(start, k)); start = k + 1; i = k; }
  }
  if (start < t.length) out.push(t.slice(start));
  return out.filter(Boolean);
}
/** Quote marks inside a quote become single ones (‘…’), so a reason quoted whole reads right: “The title ‘Moon Gone?’ is …”. */
const inner = (s) => String(s ?? '').replace(/“/g, '‘').replace(/”/g, '’');
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
/** A sentence used inside another: its first letter lower-cased, except a name (YouTube, TikTok, Tubeline). */
const lc = (s) => !s || /^(YouTube|TikTok|Tubeline)\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
const norm = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, '\'').replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const yn = (b) => b === true ? 'Yes' : b === false ? 'No' : 'not answered';
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const mmss = (n) => { n = Math.round(n); return n < 60 ? `${n} seconds` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const videoOf = (doc, id) => (doc?.videos || []).find(v => v.id === id) || null;
const takeOf = (v, id) => (v?.variants || []).find(t => t.id === id) || null;
const approvedOf = (v) => takeOf(v, v?.approvedVariantId);
const jobOf = (doc, id) => (doc?.publishJobs || []).find(j => j.id === id) || null;
const seedTakeOf = (v, t) => { const s = PD.seedFor(v); return s ? (s.takes || []).slice(0, 3).find((x, i) => (x.label || 'ABC'[i]) === t?.label) || null : null; };
const fieldLink = (job, name) => `#/publishing/${job.videoId}?p=${job.platform}&field=${name}`;
const studioLink = (v, t, f) => `#/studio/${v.id}${t ? `?take=${t.id}${f ? `&finding=${f.id}` : ''}` : ''}`;
/** The owner's time zone in the words setup and Settings use ("US Central (Chicago)"), never its code ("America/Chicago"):
 *  every line the engine writes reads the same on every screen and in the activity list (R34). */
const zoneWords = (doc) => { const z = tzOf(doc); return ZONE_NAMES[z] || String(z).replace(/_/g, ' '); };
/** The time in the owner's time zone, named: "Tue, Dec 9, 5:00 PM, US Central (Chicago) time". */
const atWords = (isoStr, doc) => `${when(isoStr, doc)}, ${zoneWords(doc)} time`;
/** The demo provider id for a job's upload attempt: the same attempt always gets the same id, so a check finds it again. */
const demoId = (j) => ('demo' + fnv(j.idempotencyKey + '#' + (j.attempts || 1))).slice(0, 11);
const lastLine = (j) => j?.log?.[j.log.length - 1]?.text || '';

/* ---------- TikTok creator info (simulated: TikTok is never asked in the demo) ---------- */
/** The demo TikTok account, as TikTok's creator info would describe it. The demo account is PUBLIC and TikTok has NOT approved
 *  Tubeline, so only "Only you" (SELF_ONLY) may be used by the app, and only on a private account: a private post is refused
 *  before sending (PRIVATE_REFUSED). Posting from the phone is always available. maxSec is null: TikTok's limit for the account
 *  is read from TikTok only when it is really connected. privacyOptions are the options TikTok returns for a public account
 *  (docs/PROVIDERS.md 4b); [] when TikTok is not connected (nothing could be read). */
export function tiktokCreatorInfo(doc) {
  const c = doc?.connections?.tiktok || {}, connected = c.status === CONN.OK, accountPrivate = false;
  const account = c.account || '', nickname = account === DEMO_TIKTOK.account ? 'Pocket Physics (demo)' : account;
  const options = accountPrivate ? ['FOLLOWER_OF_CREATOR', 'MUTUAL_FOLLOW_FRIENDS', 'SELF_ONLY'] : ['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'SELF_ONLY'];
  return { nickname, username: account, connected, privacyOptions: connected ? options : [], appAllowed: ['SELF_ONLY'],
    commentDisabled: false, duetDisabled: false, stitchDisabled: false, maxSec: null, accountPrivate, appApproved: false, demo: true,
    appReason: APP_ONLY_YOU, refused: !accountPrivate ? PRIVATE_REFUSED : '' };
}

/* ---------- review items ---------- */
/* R40: Studio's checks about what a TikTok post does not carry (no title; its cover is a frame of the video): never TikTok items */
const TIKTOK_OFF_CHECKS = ['title', 'thumbnail', 'originality'];
/* what a Studio final check is about, as a review kind */
const CHECK_KIND = { voice: 'voice', pronunciation: 'voice', narration_speed: 'voice', audio: 'music', length: 'platform', length_limit: 'platform', tiktok_length: 'platform',
  hook: 'platform', caption_speed: 'platform', caption_safe: 'platform', loop: 'platform', originality: 'metadata', title: 'metadata', description: 'metadata', thumbnail: 'metadata', meta_stale: 'metadata',
  'money-said': 'platform', 'money-product': 'platform', 'money-link': 'metadata' };
/* R40: ONE judge of "is this title already used?" (titles.js), shared with Studio's final check: the same rule, the same list of
 * uploads (every upload on the channel in any state, other takes, versions and practice copies too), the same words, and his
 * decision kept once, on Studio's originality finding of the take (Publishing's "Mark as fine" writes there: resolveTitleSame). */
export const titleKey = TITLES.titleKey;
export const TITLE_SAME_RULE = TITLES.TITLE_SAME_RULE;
/** A Studio decision in two parts: {who, why, kept}. "Marked as fine: x" -> his reason x; "Kept: …" is Tubeline's words. */
function decision(res) {
  const r = String(res || '').trim();
  for (const [re, who, kept] of [[/^Marked as fine:\s*/i, 'Marked as fine by you'], [/^Checked by you:\s*/i, 'Checked by you'], [/^Kept:\s*/i, 'Kept by you', true]]) if (re.test(r)) return { who, why: r.replace(re, '').trim(), kept: !!kept };
  return { who: 'Marked as fine by you', why: r, kept: false };
}
const reasonTail = (d, n) => d.kept ? (d.why ? ` (${clip(d.why, n)})` : '') : d.why ? ` Your reason: “${clip(d.why, n)}”` : ' No reason was kept.';
/** Studio's own-line findings are listed through the job's own lines (one item per line), never twice. */
function ownLineFinding(f, t, v) {
  if (String(f.claimId || '').startsWith('fm_')) return true;
  if (!['title', 'description', 'thumbnail', 'unsourced_claim'].includes(f.check)) return false;
  try { return PD.findingKind(f, t, v) === 'meta_claim'; } catch { return false; }
}
/* the job's own lines, worked out once per text (metaReview is Studio's line diff) */
const ownMemo = new Map();
function jobOwnLines(job, v, t) {
  const key = JSON.stringify([t.id, t.version, job.platform, job.title, job.description, t.title, t.description, t.thumbnail?.text || '', !!PD.seedFor(v), v?.money || null]);
  if (ownMemo.has(key)) return ownMemo.get(key);
  let out = [];
  try {
    const st = seedTakeOf(v, t), vouched = PD.ownLines(t, v) || [];
    const asJob = { ...t, title: job.title, description: job.description };
    /* R40: a TikTok post carries only its caption (the description): a title or cover line he wrote never holds it */
    const fields = job.platform === 'youtube' ? ['title', 'description', 'cover'] : ['description'];
    /* R51: with the video, Tubeline's own money line ("Add the money line") is Tubeline's words, not a line he wrote */
    out = PD.metaReview(asJob, st, v).filter(m => m.own && fields.includes(m.field.k)).map(m => {
      const prev = vouched.find(o => o.field === m.field.k && norm(o.sentence) === norm(m.sen));
      return { id: m.id, field: m.field.k, sen: m.sen, prev: prev && prev.state !== 'open' ? prev : null };
    });
  } catch (e) { console.warn('Tubeline could not read which lines are yours', e); out = null; }
  ownMemo.set(key, out); if (ownMemo.size > 40) ownMemo.delete(ownMemo.keys().next().value);
  return out;
}
/** THE uploads on the YouTube channel other than one take and version's own (titles.js, the one list Studio and Publishing read). */
export const channelUploads = TITLES.channelUploads;
/** Studio's question for one take: the uploads on the channel (not this take and version's own, and none sent after its own) whose
 *  title is the take's title word for word, case and punctuation aside. [] when none. */
export function titleOnChannel(doc, videoId, take) {
  return take?.title ? TITLES.titleCheck(doc, { videoId, variantId: take.id, version: take.version, title: take.title, channelId: doc?.connections?.youtube?.channelId || '' }).same : [];
}
const sentState = TITLES.sentState;
/** What a job's title is checked as (titles.js titleCheck): the job's own take, version and title, on the job's channel. */
const titleOfJob = (job) => ({ videoId: job.videoId, variantId: job.variantId, version: job.version, title: job.title, channelId: job.channelId, jobId: job.id, idempotencyKey: job.idempotencyKey });
/** R40: the job's title item, from the one judge and the one decision: null when the title is not used elsewhere. When the title
 *  going out is the take's own, his decision is the one on Studio's finding (a reason given in Studio or here); a title he changed
 *  here is decided here (its own item). {severity, message, fix, resolved, resolution, at, where, check (titleCheck's result)}. */
export function titleItemOf(job, doc) {
  if (!job || job.platform !== 'youtube') return null;
  const v = videoOf(doc, job.videoId), t = takeOf(v, job.variantId); if (!t) return null;
  const c = TITLES.titleCheck(doc, titleOfJob(job)); if (c.kind !== 'same' && c.kind !== 'near') return null;
  const asTake = titleKey(job.title) === titleKey(t.title);
  let d = null;
  if (asTake) d = TITLES.decisionOn(doc, { videoId: v.id, variantId: t.id, version: t.version, title: t.title }, PD.titleIdFor(t, c), t.findings);
  else d = TITLES.jobTitleDecision(job);
  const fresh = d ? TITLES.freshSince(c, d.at) : v.approvedVariantId === t.id && v.approvedAt && asTake ? TITLES.freshSince(c, v.approvedAt) : [];
  const sev = c.severity === 'block' ? SEVERITY.BLOCK : SEVERITY.WARN;
  if (c.ownAt && !(d && !fresh.length)) return { severity: SEVERITY.INFO, message: TITLES.titleWords(c, {}, 300 - SENT_HERE.length).message + SENT_HERE, fix: 'Nothing to do.', resolved: false, resolution: '', at: null, check: c };
  if (d && !fresh.length) {
    /* settled: Studio's own words for this pair of titles, unchanged, and his reason beside them (the review shows "Marked as fine
     * by you. Your reason: …" under it, as for any item he dealt with), so both screens say the same about the same titles */
    const why = String(d.resolution || '').replace(/^Marked as fine:\s*/i, '').replace(/ \(kept from version \d+\)$/, '').trim();
    return { severity: SEVERITY.INFO, message: TITLES.titleWords(c, { fresh: [], decided: true }).message, fix: 'Nothing to do: it goes out on your word. You can still change the title here.', resolved: true, resolution: clip(why, 200), at: d.at || null, where: d.where, check: c };
  }
  const w = TITLES.titleWords(c, { fresh, decided: !!d }), seeW = `${w.fix} ${FINE_NOT_SEE}`;
  /* R44: a near match says in one sentence why it is "Needs you" or only "Look at this": the judge's own severity and share of
   * main words (titles.js titleCheck), so a practice copy's near title and another take's are told apart by the words they share */
  const nw = nearWhy(c), msg = nw && `${w.message} ${nw}`.length <= 300 ? `${w.message} ${nw}` : w.message;
  const fix = nw && msg === w.message ? (`${nw} ${w.fix}`.length <= 200 ? `${nw} ${w.fix}` : w.fix) : seeW.length <= 200 ? seeW : w.fix;
  return { severity: sev, message: msg, fix, resolved: false, resolution: '', at: null, check: c, placeholder: w.placeholder };
}
/* titles.js titleCheck: a near match is 'block' when the two titles share 60% or more of their main words (overlap), else 'warn'.
 * Said here in words only; the judge decides. */
const NEAR_LINE = 60;
/** R44: why a near title is "Needs you" or "Look at this", in one sentence, or '' for any other kind. */
export function nearWhy(c) {
  if (c?.kind !== 'near' || !c.near) return '';
  const pct = Math.round((Number(c.near.o) || 0) * 100), block = c.severity === 'block';
  return `${block ? 'Needs you' : 'Look at this'}, not ${block ? '“Look at this”' : '“Needs you”'}: the two titles share ${pct}% of their main words, and Tubeline asks you to decide only at ${NEAR_LINE}% or more, whichever take or copy the other title belongs to.`;
}
const SENT_HERE = ' This upload already went out, so there is nothing to decide here now.';
/* R38's point, kept on Publishing after Studio's own fix line: marking the title as fine is not a choice of who can see it */
const FINE_NOT_SEE = 'Marking it as fine does not decide who can see it: you choose that, or automation does, when it is sent.';
/** R40: he marked the title item as fine on Publishing, with his reason. The title going out is the take's own: his reason is kept
 *  on Studio's title finding, the one place it is kept (store.js resolveFinding, as Studio keeps every reason), so Studio shows it
 *  dealt with and neither screen asks again. A title he changed here: kept on this review (store.js resolveReviewItem). The job's
 *  log says it either way. Returns whether it was kept. */
export function resolveTitleSame(store, jobId, reason) {
  const A = store?.ACTIONS, d = store?.get(), j = jobOf(d, jobId); if (!A || !j || !PUB_OPEN.includes(j.status)) return false;
  const v = videoOf(d, j.videoId), t = takeOf(v, j.variantId), why = String(reason || '').trim();
  const it = titleItemOf(j, d), f = t && it && titleKey(j.title) === titleKey(t.title) ? PD.titleFindingOf(t) : null;
  if (!f || f.severity === SEVERITY.INFO || f.id !== PD.titleIdFor(t, it.check) || typeof A.resolveFinding !== 'function') return A.resolveReviewItem(jobId, 'title-same', why);
  A.resolveFinding(v.id, t.id, f.id, `Marked as fine: ${why}`);
  const n = it?.check?.same?.length || 0, subj = n ? `the title “${inner(clip(j.title, 100))}”, word for word the title of ${n === 1 ? 'another upload' : `${n} other uploads`} sent to ${j.account || 'your channel'}` : `the title “${inner(clip(j.title, 100))}”, close to another title`;
  A.patchJob(jobId, {}, fit(300, `Marked as fine by you: ${subj}. Your reason: “${clip(why, 100)}”. Kept with take ${t.label}'s final checks in Studio, so neither screen asks again.`, `Marked as fine by you: ${subj}. Your reason: “${clip(why, 60)}”.`), 'info');
  try { reviewAll(store); } catch (e) { console.warn(e); }
  return true;
}
const fieldThe = (job, k) => k === 'cover' ? 'the cover text' : k === 'title' ? 'the title' : job.platform === 'tiktok' ? 'the caption' : 'the description';
/** Why the job's connection stops it moving: '' when it is fine. */
function connHold(doc, j) {
  const c = doc?.connections?.[j.platform] || {}, P = SITE[j.platform];
  if (c.status === CONN.EXPIRED) return `Your ${P} sign-in has expired${/simulated/i.test(c.error) ? ' (simulated)' : ''}`;
  if (c.status !== CONN.OK) return `${P} is not connected`;
  if (j.channelId && c.channelId && c.channelId !== j.channelId) return `${P} is now connected to ${c.account || 'another account'}, not ${j.account || 'the one this was set up for'}`;
  return '';
}
/* R38: a video's approvals, in the order they happened, from the activity list's own Studio entries (store.js approveTake,
 * unapproveTake, and a change to the approved take, which takes its approval back): {kind: 'approve' | 'back' | 'changed', label,
 * version (the version approved, or the one whose approval a change took back), to (the version a change made), at, mine}. */
const APPROVE_RE = /^Approved take (\w+) \(version (\d+)\)/, BACK_RE = /^Took back approval of take (\w*)/, CHANGED_RE = /^Approval of take (\w+) \(version (\d+)\) taken back: you changed it, so version (\d+)/;
function approvalEvents(doc, videoId) {
  const out = [];
  for (const e of doc?.audit || []) {
    if (e.target !== videoId || !/^studio\.(approve|unapprove)$/.test(e.action || '')) continue;
    const d = String(e.detail || ''), mine = e.actor !== 'system';
    if (e.action === 'studio.approve') { const m = APPROVE_RE.exec(d); if (m) out.push({ kind: 'approve', label: m[1], version: Number(m[2]), at: e.at, mine }); continue; }
    const c = CHANGED_RE.exec(d), b = !c && BACK_RE.exec(d);
    out.push(c ? { kind: 'changed', label: c[1], version: Number(c[2]), to: Number(c[3]), at: e.at, mine } : { kind: 'back', label: b ? b[1] : '', at: e.at, mine });
  }
  return out;
}
/** R38: why the take and version a job was set up for is no longer the approved one, from what really happened, in order (the
 *  activity list's approvals, takes-back and changes of this video): the step that ended THAT take's approval, with its own time,
 *  and what happened after it. Never the latest take-back of the video whatever take it was about (R37 said "you took back
 *  approval of take A (6:21)" when take A was replaced by take B at 6:18 and take B was changed at 6:21).
 *  {words ('' while it is still the approved take), end (the first sentence alone: the step that ended its approval), then (what
 *  happened after, '' when nothing), kind ('replaced' | 'approved_again' | 'back' | 'changed' | 'gone' | 'unknown' | ''),
 *  same (approving that take again, as it is now, would make it the approved take and version again)}. */
export function approvalStory(doc, j) {
  const none = { words: '', end: '', then: '', kind: '', same: false };
  const v = videoOf(doc, j?.videoId); if (!v || !j.variantId) return none;
  const t = takeOf(v, j.variantId), ap = approvedOf(v);
  if (ap && ap.id === j.variantId && ap.version === j.version) return none;
  if (!t) return { ...none, words: 'The take this was set up for is no longer in Studio.', end: 'The take this was set up for is no longer in Studio.', kind: 'gone' };
  const L = t.label, V = j.version, same = t.version === V;
  /* R35: when it happened, said in the sentence itself: a line written later never reads as if it happened at the line's own time */
  const on = (x) => Number.isFinite(ms(x)) ? ` (${when(x, doc)})` : '';
  const evs = approvalEvents(doc, v.id);
  let cur = null, endAt = -1;
  evs.forEach((e, i) => {
    const was = !!cur && cur.label === L && cur.version === V;
    cur = e.kind === 'approve' ? { label: e.label, version: e.version } : null;   // a take-back or a change ends the approval there is
    if (was && !(cur && cur.label === L && cur.version === V)) endAt = i;
  });
  const youOr = (e, mine, other) => e.mine ? mine : other;
  let end = '', kind = '';
  if (endAt >= 0) {
    const e = evs[endAt];
    if (e.kind === 'approve' && e.label === L) { kind = 'approved_again'; end = `${youOr(e, 'You approved', 'Tubeline approved')} take ${L}, version ${e.version}${on(e.at)}, after this was set up for version ${V}.`; }
    else if (e.kind === 'approve') { kind = 'replaced'; end = `Take ${L}, version ${V} stopped being the approved take when ${youOr(e, 'you', 'Tubeline')} approved take ${e.label}${on(e.at)}.`; }
    else if (e.kind === 'back') { kind = 'back'; end = `${youOr(e, 'You took', 'Tubeline took')} back approval of take ${L}, version ${V}${on(e.at)}.`; }
    else { kind = 'changed'; end = `${youOr(e, 'You changed', 'Tubeline changed')} take ${L}${on(e.at)} after you approved it, which took back its approval: this was set up for version ${V}, and take ${L} is now version ${t.version}.`; }
  } else {
    /* the activity list does not reach back to it (it keeps the last 500 entries): only what the take itself says, never a
     * take-back that may have been about another take */
    kind = 'unknown';
    const changed = [...(t.history || [])].reverse().find(h => h.version === t.version)?.at;
    end = !same ? `Take ${L} changed${on(changed)} after this was set up for version ${V}: it is now version ${t.version}.`
      : ap ? `Take ${L}, version ${V} is no longer the approved take: take ${ap.label}, version ${ap.version} is approved${on(v.approvedAt)}.`
        : `Take ${L}, version ${V} is no longer the approved take.`;
  }
  /* what happened after it, so the reason given is never the last step alone: the steps since, the latest two named */
  const after = endAt >= 0 ? evs.slice(endAt + 1) : [];
  const said = (e) => e.kind === 'approve' ? `${youOr(e, 'you', 'Tubeline')} approved take ${e.label}, version ${e.version}${on(e.at)}`
    : e.kind === 'back' ? `${youOr(e, 'you', 'Tubeline')} took back approval of take ${e.label || 'the approved take'}${on(e.at)}`
      : `${youOr(e, 'you', 'Tubeline')} changed take ${e.label}${on(e.at)}, which took back its approval`;
  const last = after.slice(-2), more = after.length - last.length;
  const nowWords = ap ? '' : ', so no take is approved now';
  const then = last.length ? `${more ? `Since then the approval changed ${more + last.length} times; last, ` : 'Then '}${and(last.map(said))}${nowWords}.`
    : !ap && kind !== 'back' && kind !== 'changed' && kind !== 'unknown' ? 'No take is approved now.' : '';
  const words = then ? `${end} ${cap(then)}` : end;
  return { words, end, then: then ? cap(then) : '', kind, same };
}
/** '' while the take and version a job was set up for is still the approved one; otherwise why not (approvalStory's words).
 *  Jobs with no take (the demo's own records from before Studio) are never judged. */
export function approvalGone(doc, j) { return approvalStory(doc, j).words; }
/** approvalStory's words in a line of at most n characters with `before` and `after` around them: whole, or, when they do not fit,
 *  only the step that ended the approval (never cut inside a sentence). */
function storyFit(n, before, story, after = '', f = (x) => x) {
  const full = `${before}${f(story.words)}${after}`; if (full.length <= n || !story.then) return whole(full, n);
  return whole(`${before}${f(story.end)}${after}`, n);
}

/** The review items for one job: [{id, kind (REVIEW_KINDS), severity ('block'|'warn'|'info'), message, fix, go (a hash link to
 *  where it is fixed; a '&field=' link for a field on the review screen; '' when the button on this screen fixes it), canMarkFine,
 *  source (a first-party page from docs/PROVIDERS.md, or '')}]. Ids are stable, so decisions are kept (store.setReviewItems).
 *  A job is ready only when no 'block' item is unresolved; 'account' and 'automation' blocks hold it. */
export function reviewItems(job, docOrVideo, ...rest) {
  const doc = rest.length >= 2 ? rest[1] : docOrVideo;
  if (!job || !doc) return [];
  const items = [], yt = job.platform === 'youtube', P = SITE[job.platform];
  const add = (id, kind, severity, message, fix = '', go = '', canMarkFine = false, source = '') =>
    items.push({ id, kind: REVIEW_KINDS.includes(kind) ? kind : 'platform', severity, message: clip(message, 300), fix: clip(fix, 200), go: String(go || '').slice(0, 160), canMarkFine: !!canMarkFine, source });
  const v = videoOf(doc, job.videoId), t = takeOf(v, job.variantId), ap = approvedOf(v), c = doc.connections?.[job.platform] || {};
  const conns = '#/settings/connections';

  /* ---- account: the connection, the channel he confirmed, and the channel this was set up for ---- */
  const connWords = c.status === CONN.EXPIRED ? `Your ${P} sign-in has expired${/simulated/i.test(c.error) ? ' (simulated)' : ''}` : c.status === CONN.ERROR ? `${P}'s connection has a problem${c.error ? `: ${clip(c.error, 120)}` : ''}`
    : c.status === CONN.TESTING ? `${P}'s connection is being tested` : `${P} is not connected`;
  if (yt) {
    if (c.status !== CONN.OK) add('conn', 'account', 'block', `${connWords}, so nothing can be sent.`, 'Sign in again in Settings, Connections.', conns);
    else if (job.channelId && c.channelId && job.channelId !== c.channelId)
      add('wrong-channel', 'account', 'block', `This was set up for ${job.account || 'another channel'}. YouTube is now connected to ${c.account || 'another channel'}.`, `Connect ${job.account || 'that channel'} again in Settings, Connections, or cancel this one.`, conns);
    else if (!c.channelId || c.verifiedChannelId !== c.channelId)
      add('channel', 'account', 'block', `You have not confirmed that ${c.account || 'the connected channel'} is the channel to upload to.`, 'Confirm the channel in Settings, Connections.', conns);
  } else {
    /* the phone route needs no connection, so a TikTok connection problem is a warning; posting privately through TikTok is refused (actionBlock) */
    if (c.status !== CONN.OK) add('conn', 'account', 'warn', `${connWords}. Posting from your phone still works; posting through TikTok needs you to sign in again.`, 'Sign in again in Settings, Connections, or post from your phone.', conns);
    else if (job.channelId && c.channelId && job.channelId !== c.channelId)
      add('wrong-channel', 'account', 'warn', `This was set up for ${job.account || 'another account'}. TikTok is now connected to ${c.account || 'another account'}.`, 'Post from your phone to the account you mean, or connect that account again in Settings, Connections.', conns);
  }

  /* ---- the approved take: the job must send exactly the version he approved ---- */
  if (!v) { add('take-changed', 'claims', 'block', 'The video this was set up for is gone.', 'Cancel this one.', ''); return items; }
  if (!ap || !t || ap.id !== job.variantId || ap.version !== job.version) {
    /* R36: the job's own record of what happened (approvalGone): a take-back is said as that, never as "Take A changed" */
    /* R38: what really happened, in order (approvalStory): the step that ended this take's approval, then what came after */
    if (!ap) { const st = t ? approvalStory(doc, job) : null, gone = st ? storyFit(300, '', st) : '';
      add('take-changed', 'claims', 'block', gone || 'Nothing is approved for this video any more.',
        st?.same ? `Nothing is sent while no take is approved. Approve take ${t.label} again in Studio to carry on with this review, or approve another take.` : 'Review the new version in Studio and approve it. Then set this up again for it.', studioLink(v, t));
      /* R39: approving the same take and version again carries on with this review "where you left it" (Studio's approve dialog,
       * alreadyOutWords): so what he marked as fine here stays listed with it, word for word, and the store keeps his reasons. They
       * were dropped with the rest of the list, and came back after the re-approval as "Needs you" (the same title, marked as fine
       * with "I am reusing this title on purpose", asked again). A new version or another take starts a new review (stagePublish). */
      if (st?.same) for (const r of job.reviewItems || []) if (r.resolved && r.canMarkFine && r.id !== 'take-changed' && !items.some(x => x.id === r.id))
        items.push({ id: r.id, kind: REVIEW_KINDS.includes(r.kind) ? r.kind : 'platform', severity: r.severity, message: r.message, fix: r.fix || '', go: r.go || '', canMarkFine: true, source: r.source || '' }); }
    else add('take-changed', 'claims', 'block', `You approved take ${ap.label}, version ${ap.version}, after this was set up for take ${t?.label || '?'}, version ${job.version}.`,
      fit(200, `Set this up again for take ${ap.label}, version ${ap.version}. ${RESTAGE_WORDS}`, `Set this up again for take ${ap.label}, version ${ap.version}. It starts with no answers, as a new review does; the title and description are copied from it.`), '');
    return items;   // nothing else is worth checking against a version that will not be sent
  }

  /* ---- metadata: the lines that go out ---- */
  const own = jobOwnLines(job, v, t);
  /* R40: the title item, from the one judge Studio's final check uses too (titles.js); YouTube only: a TikTok post has no title */
  const ti = yt ? titleItemOf(job, doc) : null;
  if (own === null) add('own-unread', 'metadata', 'block', 'Tubeline could not read which lines of the title and description are yours, so it cannot say what goes out unchecked.', 'Reload the page. If it stays, open the take in Studio.', studioLink(v, t));
  for (const o of own || []) {
    const the = fieldThe(job, o.field), id = ('own-' + o.id).slice(0, 80);
    if (o.prev) {
      const said = o.prev.state === 'source' ? 'You added a source for it in Studio, which Tubeline does not open.' : (() => { const d = decision(o.prev.resolution); return `You dealt with it in Studio: ${d.who.toLowerCase()}.${reasonTail(d, 100)}`; })();
      add(id, 'metadata', 'info', fit(300, `${cap(the)}: ${qSen(o.sen, 140)} You wrote this line. ${said}`, `${cap(the)}: ${qSen(o.sen, 70)} You wrote this line. ${said}`, `${cap(the)}: ${qSen(o.sen, 40)} ${said}`), 'Nothing to do here.', studioLink(v, t));
    } else {
      const msg = [200, 140, 100, 70, 40].map(k => `${cap(the)}: ${qSen(o.sen, k)} ${OWN_LINE}`).find(x => x.length <= 300) || clip(`${cap(the)}: ${qSen(o.sen, 30)} ${OWN_LINE}`, 300);
      add(id, 'metadata', 'block', msg, o.field === 'cover' ? 'Change the cover text in Studio, or mark this line as fine and say how you checked it.' : `Change this line of ${the} here, or mark it as fine and say how you checked it.`,
        o.field === 'cover' ? studioLink(v, t) : fieldLink(job, o.field), true);
    }
  }
  if (yt) {
    if (!String(job.title || '').trim()) add('title-len', 'metadata', 'block', 'The title is empty.', 'Write a title, up to 100 characters.', fieldLink(job, 'title'));
    /* R40: ONE item for "is this title already used?", in Studio's words (titles.js titleWords), carrying his decision from
     * either screen (titleItemOf). Marking it as fine decides nothing about who can see it: he chooses that, or automation does,
     * when it is sent (and a reason that says "private" stops automation making it public: autoChooser). */
    if (ti) {
      add('title-same', 'metadata', ti.severity, ti.message, ti.fix, fieldLink(job, 'title'), ti.severity !== SEVERITY.INFO, SOURCES.inauthentic);
      if (ti.resolved) Object.assign(items[items.length - 1], { resolved: true, resolution: ti.resolution, at: ti.at });
    }
    add('cover', 'metadata', 'info', `Cover: take ${t.label}'s 9:16 cover, applied after YouTube finishes processing the video.`, 'Change the cover text in Studio.', studioLink(v, t), false, SOURCES.cover);
    add('added-text', 'metadata', 'info', 'Tubeline adds nothing to your title or description: no “made with Tubeline”, and no #Shorts (no YouTube page Tubeline found says a Short needs it).', 'Nothing to do.', '', false, SOURCES.devPolicies);
  } else {
    const n = String(job.description || '').length;
    if (n > 2200) add('caption-len', 'metadata', 'block', `The caption has ${n.toLocaleString('en-US')} characters. TikTok takes up to 2,200.`, 'Shorten the caption.', fieldLink(job, 'description'), false, SOURCES.ttDirectPost);
    add('tt-cover', 'metadata', 'info', `Cover: the frame at ${(job.tiktok.coverMs / 1000).toFixed(1)} seconds. TikTok uses a frame of the video as the cover.`, 'Pick another frame on this screen if you like.', fieldLink(job, 'coverMs'), false, SOURCES.ttDirectPost);
  }
  add('captions', 'metadata', 'info', `Captions are drawn into the video, so they are always on${yt && job.captionFile ? '. A caption file is added too, after processing' : ''}.`, 'Nothing to do.', '');

  /* ---- Studio's final checks of the approved version: what still needs him, what is open to look at, what he marked as fine ---- */
  for (const f of (t.findings || []).filter(x => x.version === t.version && x.severity !== SEVERITY.INFO)) {
    if (ownLineFinding(f, t, v)) continue;
    if ((yt && f.check === 'tiktok_length') || (!yt && f.check === 'length_limit')) continue;
    if (f.check === 'originality') continue;   // R40: the title item above says it, from the same judge, with his decision
    if (!yt && TIKTOK_OFF_CHECKS.includes(f.check)) continue;   // R40: a TikTok post has no title, and its cover is a frame of the video
    /* Wave 6: the description's money-link item below reads what goes out here (this review's own words). R52: a link said in the
     * video (Studio's money-link on a scene: PD.spokenLinkWords) can't be changed here, so it is carried like Studio's other checks */
    if (f.check === 'money-link' && !f.sceneId) continue;
    if (f.check === 'money-unset') continue;  // R51: the money-unset item below asks it, judged now (PD.moneyUnset), answered on this screen
    /* R51: the product's name written in what goes out here (the description, TikTok's caption) names it, as Studio's check reads it */
    if (f.check === 'money-product' && !f.resolved && PD.productNamedIn?.(job.description, v)) continue;

    const kind = f.check === 'money-link' && f.sceneId ? 'platform' : CHECK_KIND[f.check] || 'claims', go = studioLink(v, t, f), id = ('claims-' + f.id).slice(0, 80);
    if (f.resolved) {
      const d = decision(f.resolution), head = `${d.who} in Studio`;
      add(id, kind, 'info', fit(300, `${head}: ${f.message}${reasonTail(d, 120)}`, `${head}: ${clip(f.message, 150)}${reasonTail(d, 100)}`, `${head}: ${clip(f.message, 100)}${reasonTail(d, 60)}`), 'Nothing to do: it goes out on your word.', go);
    } else if (f.severity === SEVERITY.BLOCK) add(id, kind, 'block', fit(300, `Needs you in Studio: ${f.message}`, `Needs you in Studio: ${clip(f.message, 250)}`), 'Open it in Studio and deal with it there.', go);
    else add(id, kind, 'warn', fit(300, `To look at in Studio: ${f.message}`, `To look at in Studio: ${clip(f.message, 250)}`), 'Look at it in Studio. It does not stop sending.', go);
  }

  /* ---- platform rules and the owner's answers ---- */
  const secs = Math.round(PD.effSeconds ? PD.effSeconds(t) : PD.takeSeconds(t)), limit = SHORT_LIMIT_SEC.youtube;
  let actionAt = -1;   // where "how it goes out" is listed: after the answers, before the time (the screen's order)
  if (yt) {
    if (secs > limit) add('yt-length', 'platform', 'block', `This take runs ${mmss(secs)}. YouTube Shorts can be up to 3 minutes.`, 'Shorten the take in Studio.', studioLink(v, t), false, SOURCES.shortsLength);
    else add('yt-length', 'platform', 'info', `Length: ${mmss(secs)}, within the 3 minutes a YouTube Short can be.`, 'Nothing to do.', '', false, SOURCES.shortsLength);
    if (job.madeForKids == null) add('kids', 'platform', 'block', 'Made for kids: not answered. Tubeline sends your answer with every upload, so it needs a yes or a no.' + clearedWords(job, t, 'Made for kids'), 'Answer it on this screen.', fieldLink(job, 'madeForKids'), false, SOURCES.videos);
    if (job.synthetic == null) add('synthetic', 'platform', 'block', 'Altered or synthetic content: not answered. YouTube asks you to say so when a realistic scene was made or changed, for example with AI.' + clearedWords(job, t, 'Altered or synthetic content'), 'Answer it on this screen.', fieldLink(job, 'synthetic'), false, SOURCES.synthetic);
    if (job.paidPlacement == null) add('paid', 'platform', 'block', 'Paid product placement: not answered. Since 16 Nov 2026 YouTube no longer fills in “No” for you, so Tubeline always sends your answer.' + clearedWords(job, t, 'Paid product placement'), 'Answer it on this screen.', fieldLink(job, 'paidPlacement'), false, SOURCES.revisions);
    { const pm = paidMatch(job, doc, t); if (pm) add('paid-match', 'platform', 'warn', pm.message, pm.fix, fieldLink(job, 'paidPlacement'), true); }
    actionAt = items.length;
    /* the release time belongs to the choice "Schedule": missing or past, it stops sending (the send button and the store refuse
     * it too), so it is a block here, never a "does not stop sending" warning */
    if (job.action === 'schedule' && !job.publishAt) add('publish-time', 'platform', 'block', 'Release time: not picked yet. You chose to schedule it, so YouTube needs the time it makes it Public.', 'Pick a release time on this screen, or choose another way to send it.', fieldLink(job, 'publishAt'));
    else if (job.action === 'schedule' && ms(job.publishAt) <= Date.now()) add('publish-time', 'platform', 'block', `The release time you picked, ${atWords(job.publishAt, doc)}, has passed. YouTube makes a video with a past release time Public at once, so Tubeline does not send it.`,
      'Pick a new release time on this screen, or choose another way to send it.', fieldLink(job, 'publishAt'), false, SOURCES.videos);
    /* R40: a time he picked within an hour of another Short going public: automation skips such windows, so it is said here too
     * (to look at; it does not stop sending) */
    else { const rn = releaseNear(job, doc); if (rn) add('publish-near', 'platform', 'warn', rn.words, `Pick another time on this screen, or keep this one: it does not stop sending. ${NEAR_RULE}`, fieldLink(job, 'publishAt')); }
  } else {
    const ci = tiktokCreatorInfo(doc), opts = ci.privacyOptions, pv = job.tiktok.privacy, cm = job.tiktok.commercial;
    if (job.tiktok.maxSec && secs > job.tiktok.maxSec) add('tt-length', 'platform', 'block', `This take runs ${mmss(secs)}. TikTok lets your account post up to ${mmss(job.tiktok.maxSec)}.`, 'Shorten the take in Studio.', studioLink(v, t), false, SOURCES.ttCreatorInfo);
    else add('tt-length', 'platform', 'info', ci.connected ? 'TikTok length: not checked. This is a demo account, not checked by TikTok.' : 'TikTok length: not checked: TikTok is not connected.', 'Nothing to do now.', '', false, SOURCES.ttCreatorInfo);
    if (!ci.connected) add('tt-privacy', 'platform', 'warn', 'Who can see it: TikTok is not connected, so Tubeline cannot read your choices. Pick it in the TikTok app when you post.', 'Sign in again in Settings, Connections, or post from your phone.', conns, false, SOURCES.ttGuidelines);
    else if (!pv) add('tt-privacy', 'platform', 'block', 'Who can see it on TikTok: not chosen. TikTok\'s rules say there is no default, so you pick.' + clearedWords(job, t, 'Who can see it'), 'Pick it on this screen.', fieldLink(job, 'privacy'), false, SOURCES.ttGuidelines);
    else if (!opts.includes(pv)) add('tt-privacy', 'platform', 'block', `“${PRIVACY_WORDS[pv] || pv}” is not one of the choices TikTok gives your account.`, 'Pick another one on this screen.', fieldLink(job, 'privacy'), false, SOURCES.ttCreatorInfo);
    if (cm.on && !cm.yourBrand && !cm.branded) add('tt-commercial', 'platform', 'block', 'Commercial content is on, but neither “Your brand” nor “Branded content” is ticked. TikTok needs one of them before posting.', 'Tick one, or turn commercial content off.', fieldLink(job, 'commercial'), false, SOURCES.ttGuidelines);
    else if (cm.on && cm.branded && pv === 'SELF_ONLY') add('tt-commercial', 'platform', 'block', 'Branded content cannot be “Only you” on TikTok.', 'Pick who can see it, or untick Branded content.', fieldLink(job, 'commercial'), false, SOURCES.ttGuidelines);
    { const pm = paidMatch(job, doc, t); if (pm) add('paid-match', 'platform', 'warn', pm.message, pm.fix, fieldLink(job, 'commercial'), true); }
    if (job.tiktok.aigc == null) add('tt-ai', 'platform', 'block', 'AI-generated label: not answered. TikTok asks creators to label AI-generated or significantly edited content that shows realistic-looking scenes or people.' + clearedWords(job, t, 'AI-generated label'), 'Answer it on this screen.', fieldLink(job, 'aigc'), false, SOURCES.ttAiLabel);
    actionAt = items.length;
    add('tt-route', 'platform', 'info', `${APP_ONLY_YOU} Your TikTok account is public, so posting from your phone is how others get to see it.`, 'Pick “Post from your phone” when you send.', '', false, SOURCES.ttGuidelines);
    if (job.action === 'phone' && job.publishAt && ms(job.publishAt) <= Date.now()) add('publish-time', 'platform', 'block', `The reminder time you set, ${atWords(job.publishAt, doc)}, has passed. ${TIKTOK_NOT_SCHEDULED}: it is only your reminder.`,
      'Pick a new reminder time on this screen, or clear it.', fieldLink(job, 'publishAt'));
  }

  /* ---- Wave 7 (docs/WAVE7-BRIEF.md section 4): the video file of the approved take, from export.js fileState (the one judge).
   *      None of these blocks, none can change an answer, and 'file-old' can't be marked as fine: it clears once a file that matches
   *      is made in Studio. ---- */
  for (const m of fileItems(job, doc, v, t)) add(...m);

  /* ---- Wave 6 (docs/WAVE6-BRIEF.md section 3): what this Short earns from, the money link, and the disclosures it decides ---- */
  for (const m of moneyItems(job, doc, v, t)) add(...m);

  /* ---- rights: fonts, pictures, footage (from the take's provenance) ---- */
  const prov = t.provenance || [];
  if (!prov.length) add('rights', 'rights', 'warn', 'Tubeline has no record of where this take\'s pictures, fonts and voice came from.', 'Open the take in Studio and look at “Where everything came from”.', studioLink(v, t));
  const fonts = prov.filter(p => p.kind === 'font');
  if (fonts.length) { const lic = [...new Set(fonts.map(p => p.licence).filter(Boolean))];
    add('fonts', 'rights', fonts.every(p => p.licence) ? 'info' : 'warn', `Fonts: ${fonts.map(p => p.source.replace(/,\s*from .*$/i, '')).join(' and ')}${lic.length ? `, ${lic.length === 1 && fonts.length > 1 ? 'both under the ' : 'under the '}${lic.join(' and ')}` : ', with no licence noted'}.`, 'Nothing to do.', ''); }
  for (const p of prov.filter(x => x.kind === 'image' || x.kind === 'footage')) {
    const id = ('pictures-' + (p.assetId || p.kind)).slice(0, 80);
    if (p.licence) add(id, 'rights', 'info', `${p.kind === 'image' ? 'Pictures' : 'Footage'}: ${String(p.source).replace(/[.\s]+$/, '')}. ${String(p.licence).replace(/[.\s]+$/, '')}.`, 'Nothing to do.', '');
    else add(id, 'rights', 'warn', `${p.kind === 'image' ? 'Pictures' : 'Footage'}: ${p.source || 'unknown source'}, with no licence noted.`, 'Check where it came from in Studio, or replace it.', studioLink(v, t));
  }

  /* ---- R40: a policy or rights problem the preflight found ("Try a problem (demo)": simulated, and said so). It needs him and
   *      stops sending, by him or by automation (a locked rule), until he changes the take in Studio (a new version is checked
   *      afresh) or marks it as fine with a reason; Put it back takes it away. ---- */
  const flags = simFlags(doc, job), back = 'Its own Put it back takes away only this simulated problem.';
  if (flags.includes('rights_flag')) add('sim-rights', 'rights', 'block', `Rights (simulated problem, demo): the preflight cannot confirm the licence of a picture in take ${t.label}, version ${t.version}. Until you deal with it, nothing is sent, by you or by automation.`,
    `Replace the picture in Studio (a new version), or mark this as fine and say how you hold the licence. ${back}`, studioLink(v, t), true);
  if (flags.includes('policy_flag')) add('sim-policy', 'platform', 'block', yt
    ? `Policy (simulated problem, demo): the preflight flags take ${t.label}, version ${t.version} as looking like many of your other takes. YouTube's policy on inauthentic content covers mass-produced, repetitive videos. Until you deal with it, nothing is sent.`
    : `Policy (simulated problem, demo): the preflight flags take ${t.label}, version ${t.version} as looking like many of your other takes. TikTok keeps unoriginal or reused material out of the For You feed. Until you deal with it, nothing is sent.`,
    `Make the take more your own in Studio (a new version), or mark this as fine and say why. ${back}`, studioLink(v, t), true, yt ? SOURCES.inauthentic : SOURCES.ttAiLabel);

  /* ---- music ---- */
  const music = prov.filter(p => p.kind === 'music');
  if (!music.length) add('music', 'music', 'info', yt ? 'Music: none in this cut (demo), so YouTube\'s rule on claimed music in Shorts over one minute does not apply.' : 'Music: none in this cut (demo).', 'Nothing to do.', '', false, yt ? SOURCES.shortsLength : '');
  else for (const p of music) {
    const id = ('music-' + (p.assetId || 'track')).slice(0, 80), lib = /YouTube Audio Library/i.test(p.source);
    if (yt && secs > 60 && !lib) add(id, 'music', 'warn', `This take runs over one minute and has music from ${clip(p.source || 'an unknown source', 80)}. YouTube blocks a Short over one minute with any active copyright claim, worldwide.`, 'Use a YouTube Audio Library track, or keep the take to one minute.', studioLink(v, t), false, SOURCES.shortsLength);
    else add(id, 'music', 'info', `Music: ${clip(p.source, 100)}${p.licence ? `, ${clip(p.licence, 80)}` : ''}.`, 'Nothing to do.', '');
  }

  /* ---- voice ---- */
  /* R62: with a video file that matches the take, the voice item says the sound IN THE FILE, in the file's own Sound words (the
   * same as Studio's "Sound" fact, export.js soundFact, kept on the note as soundLabel), and that the practice voice is not in it */
  const vfs = fileJudge(t), vrec = vfs.state === 'current' ? vfs.rec : null;
  if ((t.voice?.provider || 'browser') === 'browser' && vrec) add('voice', 'voice', 'warn', `Sound in the video file: ${fileSoundWords(vrec)}. The practice voice you hear in the player (this device's own voice) is not in the file.${v.demo || t.demo ? ' The demo cut is not something to publish for real.' : ''}`, 'Nothing to do for the file. To change its sound, pick another under Video file in Studio and make it again.', fileLink(v, t));
  else if ((t.voice?.provider || 'browser') === 'browser') add('voice', 'voice', 'warn', 'The narration is this device\'s own voice (the practice voice), for the demo only. The demo cut is not something to publish for real.', 'Real takes use an ElevenLabs voice once you approve a paid test.', studioLink(v, t));
  else add('voice', 'voice', 'info', 'Narration: an ElevenLabs voice. ElevenLabs\' paid plans give commercial rights; its free plan does not.', 'Check your ElevenLabs plan before you post.', '', false, SOURCES.elevenBilling);

  /* ---- automation ---- */
  const a = doc.automation || {};
  /* R40: sending it himself is choosing how it goes out here (the upload is then his: reviewAll), never "mark this as fine" */
  if (job.auto && a.enabled && a.paused) add('paused', 'automation', 'block', 'Automation is paused, so Tubeline (automation) does not send this now.', 'Resume automation in Settings, Automation. Or send it yourself: choose how it goes out on this screen, and it is yours to send.', '#/settings/automation');
  else if (job.auto && !a.enabled) add('auto-off', 'automation', 'info', 'Automation is off, so this waits for you to send it.', 'Send it yourself, or turn automation on in Settings, Automation.', '#/settings/automation');

  /* ---- how it goes out: nothing is ready to send until it is chosen (R34). Listed after his answers, before the time. ---- */
  if (!job.action) {
    const saved = new Map((job.reviewItems || []).map(r => [r.id, r]));
    const cur = items.map(r => { const s = saved.get(r.id); return s && s.message === r.message && !r.resolved ? { ...r, resolved: !!s.resolved, resolution: s.resolution } : r; });
    const who = autoChooser(job, doc, cur), othersOpen = cur.some(r => r.severity === SEVERITY.BLOCK && !r.resolved);
    const head = yt ? 'Who can see it, and when: not chosen yet.' : 'How it goes to TikTok: not chosen yet.', src = yt ? SOURCES.insert : SOURCES.ttGuidelines;
    if (who === '') {
      /* automation chooses Schedule itself: not his to do while anything else needs him; the last thing open, it answers it on its next run */
      const nw = nextWindow(doc, undefined, job.id);
      add('action', 'platform', othersOpen ? 'info' : 'block', `${head} Once nothing else here needs you, Tubeline (automation) chooses Schedule: Private now, public at your next free posting window${nw ? `, now ${atWords(nw, doc)}` : ''}. If you choose yourself, it is yours to send.`,
        'Nothing to do: Tubeline (automation) chooses it. Or pick one yourself on this screen.', fieldLink(job, 'action'), false, src);
    } else add('action', 'platform', 'block', `${head} ${who || (yt ? 'If an upload does not say who can see it, YouTube makes it public, so Tubeline always says, and nothing is chosen until you choose.' : 'Nothing is sent or got ready for your phone until you choose.')}`,
      yt ? 'Pick one on this screen: Upload privately, Schedule or Publish.' : 'Pick one on this screen. Posting from your phone works with any account.', fieldLink(job, 'action'), false, src);
    const it = items.pop(); items.splice(actionAt < 0 ? items.length : actionAt, 0, it);
  }
  return items;
}
/* ---------- Wave 7: the video file (docs/WAVE7-BRIEF.md section 4) ----------
 * Tubeline keeps only a note that a file was made (take.file, store.ACTIONS.markFileMade), never the file. Whether that note still
 * matches the take is export.js fileState's answer alone, and its words are export.js fileWords': Studio's card, Publishing, Overview
 * and RICHARD all ask the same two functions, so they can never say different things about the same file. */
const FILE_NONE = { state: 'none', why: '', rec: null, sameVersion: false };
/** export.js fileState(take), or "none" when the judge is not there (never a guess that a file exists). R61: sound is judged by
 *  fileState itself from the take's chosen sound (take.sound), exactly as on Studio's card. */
export function fileJudge(take) {
  try { const r = typeof EX.fileState === 'function' ? EX.fileState(take) : null; return r && r.state ? r : { ...FILE_NONE, rec: take?.file || null, state: take?.file ? 'old' : 'none' }; }
  catch (e) { console.warn('export.js fileState', e); return FILE_NONE; }
}
/** export.js fileWords for the take: { line, short, kind }. */
export function fileWordsOf(take, doc, fs = fileJudge(take)) {
  try { if (typeof EX.fileWords === 'function') { const w = EX.fileWords(fs, take, doc); if (w?.line) return w; } } catch (e) { console.warn('export.js fileWords', e); }
  return fs.state === 'none' ? { line: 'No video file made yet.', short: 'No file yet', kind: 'idle' } : fs.state === 'current' ? { line: 'File made.', short: 'File made', kind: 'ok' } : { line: 'Out of date: make it again.', short: 'File out of date', kind: 'warn' };
}
/** R62: the Sound fact of a made file, as Studio's card and the ready dialog show it (the note's soundLabel, written from export.js
 *  soundFact when the file was made), without its end stop. */
export function fileSoundWords(rec) {
  try { if (typeof EX.fileSoundWords === 'function') return EX.fileSoundWords(rec); } catch { /* the words below */ }   // R63: the one function
  const lab = String(rec?.soundLabel || '').trim().replace(/[.\s]+$/, '');
  if (lab) return lab;
  try { if (typeof EX.soundFact === 'function') return EX.soundFact(rec?.sound || 'none'); } catch { /* the words below */ }
  return { none: 'No voice: a silent sound track, with the pictures and captions', voice: 'Your voice', file: 'Your audio file' }[rec?.sound] || 'No voice';
}
/** R63: the "Made from" words of a made file (export.js madeFromWords, the one function Studio's card and ready dialog use):
 *  "approved" only when the approved version IS the file's version. */
export function fileMadeFrom(video, take, rec = take?.file) {
  try { if (typeof EX.madeFromWords === 'function') return EX.madeFromWords(video, take, rec); } catch { /* the words below */ }
  return `Take ${take?.label || '?'}, version ${rec?.version || 1}`;
}
/** Studio's Video file card for a take. */
export const fileLink = (v, t) => `#/studio/${v?.id || ''}${t ? `?take=${t.id}&panel=file` : ''}`;
/** The sound in a made file, in the few words the activity line uses (store.js markFileMade). */
export const FILE_SOUND_SHORT = Object.freeze({ none: 'no voice', voice: 'your own voice', file: 'your audio file' });
/** Why the file is out of date, as fileWords says it ("the file shows version 3; the take is now version 5 and its scenes
 *  changed"), without its "Out of date:" lead and its "Make it again." end, so another sentence can carry it in the same words. */
export function fileOldWhy(take, doc, fs = fileJudge(take)) {
  const w = fileWordsOf(take, doc, fs); if (typeof w.because === 'string' && w.because.trim()) return w.because.trim();   // fileWords' own clause
  const line = w.line || '', m = /^Out of date:\s*([\s\S]*?)[.\s]*(?:Make it again\.?)?$/.exec(line.trim());
  const why = m && m[1] ? m[1].trim() : '';
  return why || ({ picture: 'its scenes changed', engine: 'Tubeline changed how files are drawn', sound: 'the sound you chose changed' }[fs.why] || 'the take changed since it was made');
}
/** The "Still matches" note fileWords adds when only the title, description or cover changed since the file was made, or ''. */
export function fileStillMatches(take, doc, fs = fileJudge(take)) {
  if (fs.state !== 'current' || fs.sameVersion) return '';
  const w = fileWordsOf(take, doc, fs); if (typeof w.quiet === 'string') return w.quiet.trim();   // fileWords' own note
  const m = /Still matches:[\s\S]*$/.exec(w.line || '');
  return m ? m[0].trim() : '';
}
/* R61: the words for a file that was made and matches but was never saved, or that he pressed Save for, used only when export.js
 * fileWords gives none of its own ("keep"); fileWords' sentence always wins, so every screen says the same thing. */
const UNSAVED_KEEP = 'It was made but not saved, and this page no longer has it (Tubeline keeps a file only until the page is closed or reloaded). Make it again to save it.';
const PRESSED_KEEP = 'Tubeline doesn\'t keep the file and can\'t see where your browser put it.';
/* R64: the demo's words when export.js has none of its own (contracts.js DEMO_FILE_WORDS, through export.js) */
const DEMO_SHORT = 'File made (demo, for watching only)';
const DEMO_KEEP = 'This is the demo, so the file is for watching only and is not saved to your computer.';
/** R64: export.js canSaveFile (THE judge: never in the demo), or "not in the demo" when export.js is not there. */
export function canSaveFileOf(doc, take) {
  try { if (typeof EX.canSaveFile === 'function') return !!EX.canSaveFile(doc, take); } catch { /* the rule below */ }
  return !(doc?.mode === 'demo' || take?.file?.demo === true);
}
/** R61: THE hand-off state of a take's file, for every screen that does not hold the file itself (Publishing's file block, the TikTok
 *  phone step, the review items, the phone send dialog, Overview's queue and next step). Built only from export.js: fileState (is it
 *  up to date) and fileWords (its words, and `saved`: whether he pressed Save to this computer). Tubeline can't see whether a file
 *  he pressed Save for reached his computer, so it never says "saved" for that: it says he pressed Save.
 *  -> { fs, w, rec, state: 'none' | 'old' | 'unsaved' | 'pressed' | 'demo', short, kind: 'idle'|'warn'|'ok', keep, pressed, ready, held, demo }
 *  R64: 'demo' = made and matching in the demo: for watching only, never saved (no item asks him to save it).
 *  held (R62): export.js heldFile says the file is still in this page (fileWords' `held`): an unsaved file can then be saved from
 *  Studio's card without making it again, and `keep` says so.
 *  short: fileWords' short words, with "not saved" when the file matches but was never saved (Overview's queue, Publishing's chip);
 *  keep: fileWords' sentence on where the file is now; pressed: "You pressed Save to this computer on Thu 11 Dec, 3:40 PM." or ''. */
export function fileHandoff(take, doc, fs = fileJudge(take)) {
  const w = fileWordsOf(take, doc, fs), rec = fs.rec;
  /* R64 (the owner's rule): in the demo there is no Save (export.js canSaveFile, through fileWords' `canSave`): a matching file is
   * 'demo', for watching only; nothing asks him to save it */
  const demo = w.canSave === false || (typeof w.canSave !== 'boolean' && !canSaveFileOf(doc, take));
  const saved = !demo && (typeof w.saved === 'boolean' ? w.saved : !!rec?.savedAt);
  const state = fs.state === 'none' || !rec ? 'none' : fs.state === 'old' ? 'old' : demo ? 'demo' : saved ? 'pressed' : 'unsaved';
  const short = state === 'demo' ? DEMO_SHORT : state === 'unsaved' && !/not saved/i.test(w.short || '') ? 'File made, not saved' : (w.short || (state === 'none' ? 'No file yet' : state === 'old' ? 'File out of date' : 'File made'));
  const keep = state === 'unsaved' ? (w.keep || UNSAVED_KEEP) : state === 'pressed' ? (w.keep || PRESSED_KEEP) : state === 'demo' ? (w.keep || DEMO_KEEP) : '';
  const pressed = state === 'pressed' && rec.savedAt ? `You pressed Save to this computer on ${when(rec.savedAt, doc)}.` : '';
  return { fs, w, rec, state, short, kind: state === 'pressed' ? 'ok' : state === 'old' ? 'warn' : 'idle', keep, pressed, ready: state === 'pressed', held: !!w.held, demo };
}
/** The review items about the video file of job's take (args for add() in reviewItems). */
function fileItems(job, doc, v, t) {
  const out = [], fs = fileJudge(t), go = fileLink(v, t), yt = job.platform === 'youtube', rec = fs.rec, phone = !yt && job.action === 'phone';
  if (fs.state === 'none') {
    if (phone) out.push(['file-none', 'platform', 'warn', 'You post this from your phone, so you need the video file. Make it in Studio.', 'Open the take in Studio and press Make the video file, under Video file.', go]);
    else out.push(['file-none', 'platform', 'info', 'No video file yet. You need one only to post it yourself.', 'Make it in Studio, under Video file, if you want to post it yourself.', go]);
    return out;
  }
  /* R61: made and matching, but never saved: there is no file to post (Tubeline doesn't keep it). The phone route needs one. */
  const ho = fileHandoff(t, doc, fs);
  if (ho.state === 'unsaved') {
    /* R62: still in this page: Save is enough; gone: make it again, then save */
    const fix = ho.held ? 'Open the take in Studio and press Save to this computer, under Video file.' : 'Open the take in Studio, press Make it again under Video file, then Save to this computer.';
    if (phone) out.push(['file-unsaved', 'platform', 'warn', `You post this from your phone, so you need the video file. ${ho.keep}`, fix, go]);
    else out.push(['file-unsaved', 'platform', 'info', `${ho.keep} You need the file only to post it yourself.`, ho.held ? 'Save it from Studio, under Video file, if you want to post it yourself.' : 'Make it again in Studio, under Video file, and save it, if you want to post it yourself.', go]);
  }
  if (fs.state === 'old') out.push(['file-old', 'platform', 'warn', `The video file is out of date: ${fileOldWhy(t, doc, fs)}. Make it again in Studio.`, 'Open the take in Studio and press Make it again, under Video file.', go, false]);
  if (rec?.sound === 'none') out.push(['file-voice', 'platform', 'info', 'The file has no voice: only pictures and captions.', 'Nothing to do. You can add sound in the TikTok or YouTube app before you post.', '']);
  if (rec?.sound === 'file' && rec.soundAi === true) out.push(['file-ai', 'platform', 'info', 'You said this file\'s voice is made by AI. If it sounds like a real person, YouTube asks you to answer Yes to altered or synthetic content, and TikTok asks for its AI-generated label. For a voice that is clearly not a real person: Not confirmed.',
    yt ? 'Your answer to altered or synthetic content is yours: answer it on this screen.' : 'Your answer to the AI-generated label is yours: answer it on this screen.', '', false, yt ? SOURCES.synthetic : SOURCES.ttAiLabel]);
  return out;
}

/* ---------- Wave 6: what this Short earns from, links viewers can't tap, and the disclosures (docs/WAVE6-BRIEF.md section 3) ----------
 * His answer is the video's (video.money, store.ACTIONS.setVideoMoney): the same field in Studio and here, both platforms read it,
 * never filled in for him. money.js judges the link words, the money line and whether his bio link is on; these items only say it. */
const callMoney = (name, ...a) => { try { return typeof MONEY[name] === 'function' ? MONEY[name](...a) : null; } catch (e) { console.warn(`money.js ${name}`, e); return null; } };
export const MONEY_UNSET = 'Answer what this Short earns from. It decides the disclosures below.';
export const BIO_NOT_ON = 'Your bio link is not on yet.';
export const LABEL_FIXED = 'You can\'t change this label after posting.';
const isBioWords = (x) => x?.kind === 'bio';
/** The link words money.js finds in a description or caption: {tap: [can't be tapped], bio: ["link in my bio"]}.
 *  R52: on YouTube there is no bio: "link in my bio" he wrote in a YouTube description sends viewers nowhere, so it is listed with
 *  the words viewers can't tap. Tubeline's own money line is left out of that (money-where says it, in its own words). `video`
 *  (optional) tells which lines are Tubeline's. */
export function linkFindings(text, platform, doc = null, video = null) {
  /* money.js lists "link in my bio" on TikTok only while his bio link is not on (it is told whether it is) */
  const s = String(text || ''), all = callMoney('linkWords', s, platform, { bioOn: doc ? bioOn(doc) : true }), lw = Array.isArray(all) ? all.filter(x => x && (x.words || x.text)) : [];
  const out = { tap: lw.filter(x => !isBioWords(x)), bio: lw.filter(isBioWords) };
  if (platform === 'youtube') {
    let rest = s; for (const m of (PD.moneyLinesIn ? PD.moneyLinesIn(s, video) : [])) rest = rest.split(m.sen).join(' '.repeat(m.sen.length));
    const yb = callMoney('linkWords', rest, 'tiktok', { bioOn: false });
    if (Array.isArray(yb)) out.tap = [...out.tap, ...yb.filter(x => isBioWords(x) && x.words)].sort((a, b) => a.index - b.index);
  }
  return out;
}
/** R52: Tubeline's money line as it sits in this description or caption ('' when it is not there): the line for this platform
 *  first, then the other forms Tubeline gives (PD.moneyLineTexts), so a line added while the TikTok bio link was on is still found
 *  after it goes off. "Take the money line out" stays as long as this finds a line. */
export function moneyLineIn(job, doc, text = job?.description) {
  const v = videoOf(doc, job?.videoId), s = String(text || ''); if (!v || !s) return '';
  const lines = PD.moneyLineTexts ? PD.moneyLineTexts(v) : [], mine = job?.platform === 'tiktok' ? [...lines].reverse() : lines;
  return mine.find(l => l && s.includes(l)) || '';
}
/** Is his TikTok bio link on (money.js bioLinkOn)? */
export const bioOn = (doc) => !!callMoney('bioLinkOn', doc);
/** The review items for what the Short earns from: [[id, kind, severity, message, fix, go, canMarkFine, source]]. */
function moneyItems(job, doc, v, t) {
  const out = [], yt = job.platform === 'youtube', kind = v?.money?.kind || '', earns = kind === 'affiliate' || kind === 'own';
  const field = yt ? 'description' : 'caption', cm = job.tiktok?.commercial || {};
  /* not answered: one look, resolved by answering it (here under Disclosures, or in Studio) */
  if (PD.moneyUnset ? PD.moneyUnset(v) : !kind) out.push(['money-unset', 'metadata', 'warn', MONEY_UNSET, 'Answer it on this screen, under Disclosures. Studio asks the same question.', fieldLink(job, 'money'), false, '']);
  /* money-link: Studio's test, on the words that go out here */
  const lf = linkFindings(job.description, job.platform, doc, v), what = PD.linkWordsList ? PD.linkWordsList(lf.tap) : lf.tap.map(x => `“${x.words || x.text}”`).join(', ');
  if (lf.tap.length) out.push(['money-link', 'metadata', 'warn', fit(300,
    `The ${field} has ${what}. ${yt ? PD.CHANNEL_PAGE_ADVICE : PD.TIKTOK_CAPTION_ADVICE}`, `The ${field} has words that send viewers to a link. ${yt ? PD.CHANNEL_PAGE_ADVICE : PD.TIKTOK_CAPTION_ADVICE}`),
    yt ? 'Take it out of the description here, or mark this as fine and say why. A Sources list with publisher names and no addresses is fine.' : 'Take it out of the caption here, or mark this as fine and say why. Use your bio link once it is on.',
    fieldLink(job, 'description'), true, yt ? SOURCES.ytLinks : SOURCES.ttBio]);
  /* TikTok: "link in my bio" while his bio link is not on yet (money.js bioLinkOn: the Money route's answers) */
  if (!yt && lf.bio.length && !bioOn(doc)) out.push(['money-bio', 'metadata', 'warn', fit(300,
    `The caption says ${PD.linkWordsList ? PD.linkWordsList(lf.bio) : '“link in bio”'}. ${BIO_NOT_ON} ${callMoney('bioRuleWords') || ''}`.trim(), `The caption points to your bio. ${BIO_NOT_ON}`),
    'Take those words out of the caption here, or mark this as fine and say why. Your account type and followers are on Plan, Money route.', fieldLink(job, 'description'), true, SOURCES.ttBio]);
  /* R51: the money line (Tubeline's words, not his: PD.metaReview) says where the link is: it goes out true only once it is there */
  const mw = moneyWhere(job, doc, v, lf.bio.length > 0);
  if (mw) out.push(['money-where', 'metadata', 'warn', mw.message, mw.fix, fieldLink(job, 'description'), true, yt ? SOURCES.ytLinks : SOURCES.ttBio]);
  /* R51: one video for both platforms: words in it about a link play on TikTok too, where his bio link may not be on yet
   * (PD.tiktokLinkTalk, the one judge Studio shows beside "What this Short earns from") */
  const tl = !yt && PD.tiktokLinkTalk ? PD.tiktokLinkTalk(t, v, doc, { tiktok: true }) : null;
  /* R51: the product's name, read in what goes out here: Studio's look is carried above while this text does not name it; when
   * Studio had none (its description named it) but this description or caption no longer does, the same judge says so here */
  if (!(t.findings || []).some(f => f.check === 'money-product' && f.version === t.version)) {
    const pl = PD.productLook ? PD.productLook(t, v, job.description) : null;
    if (pl) out.push(['money-product', 'metadata', 'warn', pl.message, pl.kind === 'product-missing' ? `Write it in the ${field} here, or say it in a scene or put it in the cover text in Studio. Or mark this as fine and say why.` : 'Type the name under “What this Short earns from”, on this screen. Or mark this as fine and say why.', fieldLink(job, 'description'), true, SOURCES.ttBranded]);
  }
  /* R52: the words of what to do are the judge's too (tl.reviewFix): for a disclosure, keep it and take out only the link words */
  if (tl) out.push(['money-tt-link', 'platform', 'warn', tl.message,
    tl.reviewFix || 'Post this Short to YouTube only for now (cancel this TikTok post), or change those words in Studio (the same words go to YouTube), or mark this as fine and say why.', studioLink(v, t), true, SOURCES.ttBio]);
  if (yt && kind === 'affiliate' && job.paidPlacement === false) out.push(['money-paid', 'platform', 'warn',
    /* the Not confirmed words are money.js's own label for the rule (aff-yt-paid), the one the Money route and the hint show */
    `This Short earns from an affiliate link (paid link) and Paid product placement is No. Tubeline suggests Yes for affiliate Shorts. ${callMoney('ruleLabel', 'aff-yt-paid')?.words || 'Not confirmed.'} Yes, and saying it in the Short, is the safe choice.`,
    'Change the answer here, or mark this as fine and say why. Tubeline never answers it for you.', fieldLink(job, 'paidPlacement'), true, SOURCES.ytBranded]);
  if (!yt && earns) {
    const box = kind === 'affiliate' ? 'Branded content' : 'Your brand', label = kind === 'affiliate' ? '“Paid partnership”' : '“Promotional content”';
    if (!cm.on) out.push(['money-commercial', 'platform', 'block', `TikTok requires the commercial content setting for a post that earns you money. Turn it on and tick ${box}. ${LABEL_FIXED}`,
      `Turn commercial content on here and tick ${box}, or change your answer to what this Short earns from.`, fieldLink(job, 'commercial'), false, SOURCES.ttBranded]);
    else if (kind === 'affiliate' && cm.yourBrand && !cm.branded) out.push(['money-commercial', 'platform', 'warn', `This Short earns from an affiliate link (paid link), but only Your brand is ticked. Tick Branded content (TikTok labels it ${label}). ${LABEL_FIXED}`,
      'Tick Branded content here, or mark this as fine and say why.', fieldLink(job, 'branded'), true, SOURCES.ttBranded]);
    else if (kind === 'own' && cm.branded && !cm.yourBrand) out.push(['money-commercial', 'platform', 'warn', `This Short is about your own offer, but only Branded content is ticked. Tick Your brand (TikTok labels it ${label}). ${LABEL_FIXED}`,
      'Tick Your brand here, or mark this as fine and say why.', fieldLink(job, 'yourBrand'), true, SOURCES.ttBranded]);
  }
  return out;
}
/** The money line for this review's description or caption, from money.js (never a web address): {line, why}. line '' says why
 *  (why: '' when it earns from nothing or is not answered, so no button is shown). "Add the money line" uses it. */
export function moneyLineFor(job, doc) {
  const v = videoOf(doc, job?.videoId), kind = v?.money?.kind || '';
  if (!job || !(kind === 'affiliate' || kind === 'own')) return { line: '', why: '' };
  if (job.platform === 'tiktok' && !bioOn(doc)) return { line: '', why: `No money line for TikTok yet: it would say the link is in your bio, and ${BIO_NOT_ON.toLowerCase().replace(/\.$/, '')}. ${String(callMoney('bioRuleWords') || '').replace(/\.$/, '')} (Plan, Money route).` };
  const line = String(callMoney('moneyLine', doc, v, job.platform) || '').trim();
  if (!line) return { line: '', why: v.money.product ? 'Tubeline has no money line to offer for this Short yet.' : 'Add the product\'s name under “What this Short earns from” first: the money line names it.' };
  /* never a web address (money.js promises it; checked again here, the same judge) */
  if (linkFindings(line, job.platform).tap.length) return { line: '', why: 'Tubeline has no money line to offer for this Short yet.' };
  return { line, why: '' };
}
/** R51: the money line (or the Money route's "where the link is" words) in the description or caption says where his link is.
 *  {message, fix} when it does not hold yet, or null. YouTube: "on my channel page" while the plan's step that puts it there
 *  (sp-yt-link) is not ticked; "in my bio" is TikTok's place. TikTok: "in my bio" while his bio link is not on (money.js bioLinkOn;
 *  left to money-bio when that item already says it); "on my channel page" sends TikTok viewers to his YouTube channel. */
export function moneyWhere(job, doc, v = videoOf(doc, job?.videoId), bioSaid = false) {
  const found = PD.moneyLinesIn ? PD.moneyLinesIn(job?.description, v) : []; if (!found.length) return null;
  const yt = job.platform === 'youtube', field = yt ? 'description' : 'caption', q = (x) => `“${clip(x.sen, 90)}”`;
  const ch = found.find(x => x.place === 'channel'), bio = found.find(x => x.place === 'bio');
  if (yt) {
    if (ch && !doc?.shortsPlan?.ticks?.['sp-yt-link']) {
      const st = (callMoney('allWeeks', doc) || []).flatMap(w => w.steps || []).find(x => x.id === 'sp-yt-link'), name = st?.t ? `“${st.t}”` : 'that puts your link page on your channel page';
      return { message: fit(300, `The description says ${q(ch)} Your plan's step ${name} is not ticked yet. Put your link page there before this goes out.`, `The description says your link is on your channel page. Your plan's step that puts it there is not ticked yet.`),
        fix: 'Tick the step on Plan once your link page is there, or take the line out here, or mark this as fine and say why.' };
    }
    if (bio) return { message: `The description says ${q(bio)} On YouTube, viewers find your link on your channel page, not in a bio.`, fix: 'Change the line here, or mark this as fine and say why.' };
    return null;
  }
  if (ch) return { message: `The caption says ${q(ch)} That is your YouTube channel: on TikTok your link goes in your bio, once it is on.`, fix: 'Take the line out of the caption here, or mark this as fine and say why.' };
  if (bio && !bioSaid && !bioOn(doc)) return { message: `The caption says ${q(bio)} ${BIO_NOT_ON}`, fix: 'Take the line out of the caption here, or mark this as fine and say why. Your account type and followers are on Plan, Money route.' };
  return null;
}
/** R51: the description or caption with the money line taken out (the line and the blank line it was given), or '' when it is not
 *  there. "Take the money line out" uses it: a control that stays as long as the line is in the box. */
export function withoutMoneyLine(text, line) {
  const s = String(text || ''), l = String(line || '').trim(); if (!l || !s.includes(l)) return '';
  const i = s.lastIndexOf(l);
  return (s.slice(0, i) + s.slice(i + l.length)).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').replace(/\s+$/, '');
}
/** Where "Add the money line" puts the line: at the end, before the closing hashtag line. Returns the new text ('' when it is there already). */
export function withMoneyLine(text, line) {
  const s = String(text || ''), l = String(line || '').trim(); if (!l) return '';
  if (s.includes(l)) return '';
  const lines = s.replace(/\s+$/, '').split('\n'); let i = lines.length;
  while (i > 0 && /^\s*(#[\p{L}\p{N}_]+\s*)+$/u.test(lines[i - 1])) i--;
  while (i > 0 && !lines[i - 1].trim()) i--;
  const head = lines.slice(0, i).join('\n'), tail = lines.slice(i).join('\n').replace(/^\n+/, '');
  return [head, l, tail].filter(x => x.trim()).join('\n\n');
}

/** R40: the same take and version's upload on the other platform (YouTube ↔ TikTok), the newest not removed, or null. */
/** The same take and version's job on the other platform (not cancelled), or null. R44: exported for the TikTok commercial hint. */
export function otherPlatformJob(doc, job) {
  const other = job.platform === 'youtube' ? 'tiktok' : 'youtube';
  return (doc?.publishJobs || []).filter(x => x.id !== job.id && x.videoId === job.videoId && x.platform === other && x.variantId === job.variantId && x.version === job.version && x.status !== 'cancelled')
    .sort((x, y) => (ms(x.createdAt) || 0) - (ms(y.createdAt) || 0)).pop() || null;
}
/** R40: YouTube's "Paid product placement" and TikTok's "Commercial content" for the same take and version, when they disagree:
 *  {message, fix} (a "Look at this" he can mark as fine with a reason), or null. Tubeline only checks that the two answers agree;
 *  it claims no rule of either platform about when to say it. The TikTok review is asked both ways; the YouTube review only about
 *  commercial content he turned on (off is TikTok's default, not an answer). */
function paidMatch(job, doc, t) {
  const o = otherPlatformJob(doc, job); if (!o) return null;
  const yj = job.platform === 'youtube' ? job : o, tj = job.platform === 'youtube' ? o : job;
  const paid = yj.paidPlacement, comm = !!tj.tiktok?.commercial?.on;
  if (paid == null || paid === comm) return null;
  const what = `take ${t?.label || '?'}, version ${job.version}`, here = job.platform === 'youtube';
  /* TikTok's toggle starts off (its rule: off by default), so "off" there is no answer of his: the YouTube review is asked only
   * about commercial content he turned on; the TikTok review is asked both ways */
  if (here && !comm) return null;
  const ytSays = `paid product placement: ${paid ? 'Yes' : 'No'}`, ttSays = `commercial content ${comm ? 'on' : 'off'}`;
  const message = here ? `Your answer here is ${ytSays}, but the TikTok post of ${what} has ${ttSays}. Tubeline checks that the two answers agree.`
    : `Commercial content is ${comm ? 'on' : 'off'} here, but the YouTube upload of ${what} answers ${ytSays}. Tubeline checks that the two answers agree.`;
  /* the other one can still be changed only while its review is open (a sent upload, or a post made ready, keeps its answer) */
  const there = PUB_OPEN.includes(o.status);
  const fix = here ? (there ? `Change your answer here, or turn commercial content ${comm ? 'off' : 'on'} on the TikTok review. Or mark this as fine with a reason.` : 'Change your answer here: the TikTok post is already made ready or sent. Or mark this as fine with a reason.')
    : paid ? `Turn commercial content on and tick “Your brand” or “Branded content”${there ? ', or change the YouTube answer' : ''}. Or mark this as fine with a reason.`
      : `Turn commercial content off${there ? ', or change the YouTube answer' : ''}. Or mark this as fine with a reason.`;
  return { message, fix };
}
/** For a YouTube job automation set up and would send: '' when automation chooses how it goes out (Schedule, into the next free
 *  posting window) itself once nothing else needs him; otherwise the sentence saying why he chooses. null for a job that is not
 *  automation's (a TikTok job, one he made his own, or automation off). items: the job's review items with his decisions. */
function autoChooser(j, doc, items = j?.reviewItems || []) {
  const a = doc?.automation || {};
  if (!j?.auto || j.platform !== 'youtube' || !a.enabled) return null;
  if (a.paused) return 'Automation is paused, so you choose how it goes out and send it yourself, or resume automation in Settings, Automation.';
  const yc = doc.connections?.youtube || {};
  if (a.channelId && yc.channelId && a.channelId !== yc.channelId) return `Tubeline (automation) stopped: YouTube is now connected to ${yc.account || 'another channel'}, not the channel you turned it on for. A change of channel needs you.`;
  const ask = askRuleOf(j, doc, items);
  if (ask) return ask === 'firstOnPlatform' ? ASK_FIRST : ASK_LOOK;
  /* R38: a reason he gave on this review that says it stays private (“a practice copy I keep private”) is never overruled by
   * automation scheduling it to go public: it waits for him, and says why, in his words */
  const ps = privateSaid(items);
  if (ps) return privateWords(ps, 'Tubeline (automation) would make it public, so you choose how it goes out and send it yourself (Upload privately keeps it private).');
  const plan = windowPlan(doc, undefined, j.id);
  if (!plan.at) return `Tubeline (automation) has no posting window to use: ${plan.why}. You choose how it goes out and send it, or change that in Settings, Automation.`;
  return '';
}
/** R39: which of his "Ask me first" rules holds this upload of automation's for him ('firstOnPlatform' | 'anyLookAt' | ''),
 *  whatever else holds it (a pause, a change of channel). autoChooser decides with it, and the line a job's log gets when he
 *  switches that rule off (guardActions) names the same rule. */
function askRuleOf(j, doc, items = j?.reviewItems || []) {
  const a = doc?.automation || {};
  if (!j?.auto || j.platform !== 'youtube') return '';
  if (a.askBefore?.firstOnPlatform && !autoFirstDone(doc)) return 'firstOnPlatform';
  if (a.askBefore?.anyLookAt && (items || []).some(r => r.severity === SEVERITY.WARN && !r.resolved)) return 'anyLookAt';
  return '';
}
/* R38: words in a reason of his that say the upload stays private (checked against what would make it public) */
const PRIVATE_RE = /\b(private(ly)?|only (me|you|i) (can )?see|only for me|unlisted|not public|never public|not (go|going|to go) public|keep(s|ing)? it hidden)\b/i;
/** A reason he gave on this review (his own decision here, or one from Studio carried into an item: "Your reason: “…”") that says
 *  it stays private: {r (the item), why (his words)}, or null. A source he added is not a reason. */
function privateSaid(items) {
  for (const r of items || []) {
    let why = '';
    if (r.resolved && r.resolution && !/^Source: /.test(String(r.resolution))) why = String(r.resolution);
    else if (!r.resolved && r.severity === SEVERITY.INFO) why = (/Your reason: “([^”]*)”/.exec(String(r.message || '')) || [])[1] || '';
    if (why && PRIVATE_RE.test(why)) return { r, why };
  }
  return null;
}
/** What the reason was about, in a few words: "the title another upload already has", "the title line “…”". */
function reasonAbout(r) {
  if (r.id === 'title-same') return 'the title another upload already has';
  const m = r.id.startsWith('own-') && /^(The title|The description|The caption|The cover text): (“[^”]*”)/.exec(String(r.message || ''));
  if (m) return `${lc(m[1])} line ${m[2].length > 70 ? `“${clip(m[2].slice(1, -1), 60)}”` : m[2]}`;
  if (r.id.startsWith('claims-')) return 'a Studio check';
  return `“${inner(clip(itemName(r), 60))}”`;
}
/** "Your reason for <what> says “<his words>”, and <then>" in at most 250 characters. */
const privateWords = (ps, then) => fit(250, `Your reason for ${reasonAbout(ps.r)} says “${clip(ps.why, 90)}”, and ${lc(then)}`, `Your reason for ${reasonAbout(ps.r)} says “${clip(ps.why, 50)}”, and ${lc(then)}`, `Your reason says “${clip(ps.why, 40)}”, and ${lc(then)}`);
/** Was a YouTube upload automation set up already sent (so "ask before the first upload" no longer applies)? */
const autoFirstDone = (doc) => (doc?.publishJobs || []).some(x => x.platform === 'youtube' && x.confirmedAt && x.status !== 'cancelled' && autoStaged(x));
/** Did he choose how this job goes out himself (after any choice automation made)? A job automation set up whose action he chose
 *  becomes his to send: automation never changes a visibility he chose. */
function ownerChose(j) {
  if (!j?.action) return false;
  let you = -1, auto = -1; (j.log || []).forEach((l, i) => { if (/^You changed .*\baction\b/.test(l.text)) you = i; else if (AUTO_CHOSE_RE.test(l.text)) auto = i; });
  return auto < 0 || you > auto;
}

/* ---------- what an action does ---------- */
/** '' or why this action cannot be sent now, in plain words. Checked before the confirm dialog, so a refused action never
 *  reaches store.confirmSend (which checks readiness and the key itself). TikTok's own refusals come first. */
export function actionBlock(job, action, doc) {
  if (!job) return 'No such job.';
  if (!PUB_ACTIONS[job.platform]?.includes(action)) return 'That action does not fit this platform.';
  if (action === 'inbox') return INBOX_LATER;
  /* Wave 8: a personal or paused account never gets anything, by any route (the phone route included) */
  { const ab = accountBlock(job, doc); if (ab) return ab; }
  if (action === 'private_post') {
    const ci = tiktokCreatorInfo(doc), c = doc?.connections?.tiktok || {};
    if (!ci.connected) return 'TikTok is not connected. Post from your phone, or sign in again in Settings, Connections.';
    if (job.channelId && c.channelId !== job.channelId) return `TikTok is now connected to ${c.account || 'another account'}, not ${job.account}. Post from your phone instead.`;
    if (!ci.appApproved && !ci.accountPrivate) return PRIVATE_REFUSED;
    if (job.tiktok?.privacy !== 'SELF_ONLY') return 'Apps TikTok has not approved can only post as “Only you”. Pick “Only you” first.';
    if (job.tiktok?.commercial?.branded) return 'Branded content cannot be “Only you” on TikTok.';
  }
  if (job.status === 'held') return job.holdReason || 'This one is on hold.';
  if (!PUB_OPEN.includes(job.status)) return 'This one was already sent.';
  /* the time belongs to the action: say exactly what is wrong with it (it is also a review item while that action is chosen) */
  if (action === 'schedule' && !job.publishAt) return 'Pick a release time first.';
  if (action === 'schedule' && !(ms(job.publishAt) > Date.now())) return `The release time you picked, ${atWords(job.publishAt, doc)}, has passed. Pick a new one.`;
  if (action === 'phone' && job.publishAt && !(ms(job.publishAt) > Date.now())) return `The reminder time you set, ${atWords(job.publishAt, doc)}, has passed. Pick a new one, or clear it.`;
  if (job.status !== 'ready') return 'Something still needs you in the review.';
  return '';
}
/* ---------- Wave 8: which brand account a job belongs to (docs/WAVE8-BRIEF.md) ---------- */
/** The brand account a job (or {videoId, platform}) belongs to: the video's brand (brands.brandOf: its stamp, set once) and that
 *  brand's account on the platform. {brand, account (or null: not added), words}; null when the workspace has no brand for it. */
export function jobAccount(doc, job) {
  if (!job) return null;
  const b = BR.brandOf(doc, videoOf(doc, job.videoId)); if (!b) return null;
  const a = BR.accountOn(doc, b.id, job.platform);
  /* R71: an account on his personal list is never named by its handle (brands.accountLabel's rule) */
  return { brand: b, account: a, words: [b.name, BR.ACCOUNT_NAME[job.platform] || job.platform, !a ? 'not added' : BR.isPersonalClash(doc, a) ? 'on your personal list' : a.handle].join(' > ') };
}
/** The handle of the account connected now on a platform ('' when none or not a handle): TikTok's account reads "@name (demo)". */
const connHandle = (doc, p) => { const c = doc?.connections?.[p]; if (!c || c.status !== CONN.OK) return ''; const h = String(c.handle || (p === 'youtube' ? '' : c.account) || '').trim().split(/\s+/)[0]; return /^@/.test(h) ? h : ''; };
/** '' or why nothing may go out for this job's account, in one sentence: the account connected now is on his personal list, the
 *  brand account is (it is paused then too), or the brand account is paused. His personal accounts are never posted to. */
export function accountBlock(job, doc) {
  if (!job) return '';
  const ch = connHandle(doc, job.platform), cp = ch ? BR.personalBlocked(doc, job.platform, ch) : '';
  if (cp) return `${SITE[job.platform] || job.platform} is connected to an account on your personal list. Tubeline never uses it. Connect your brand account instead.`;   /* R79: never its handle */
  const ja = jobAccount(doc, job), a = ja?.account; if (!a) return '';
  if (BR.isPersonalClash(doc, a) || BR.personalBlocked(doc, a.platform, a.handle)) return `${BR.accountLabel(doc, a)}: paused, nothing more is sent through it. ${BR.PERSONAL_RESUME}`;   /* R72: never its handle */
  if (a.paused) return `${BR.handleWords(a)} is paused (${String(BR.pausedWhy(doc, a)).replace(/[.\s]+$/, '')}). Only this account stops; start it again on its page in Brands.`;
  return '';
}
/** The brand accounts' posts today, for the Publishing list: one entry per brand (growth order) with a row per platform (YouTube,
 *  TikTok, Instagram): {platform, account (or null), href, state words, today (brands.todayOf), block (accountBlock words)}.
 *  Only brand accounts: his personal accounts are never brand accounts (store.addAccount refuses them in any form, a profile link
 *  included); one he marks personal later is paused, and the view names it by brands.accountLabel (never its handle). */
export function brandPostRows(doc, now = Date.now()) {
  return BR.growthOrder(doc).map(b => ({ brand: b, href: `#/b/${b.slug}`, rows: ['youtube', 'tiktok', 'instagram'].map(p => {
    const a = BR.accountOn(doc, b.id, p);
    if (!a) return { platform: p, account: null, href: `#/b/${b.slug}`, state: 'Not added', today: null, block: '' };
    /* R71: the state and its chip are brands.healthOf's (the one judge every screen uses), never words made up here */
    const pers = BR.isPersonalClash(doc, a), h = BR.healthOf(a, doc);
    return { platform: p, account: a, href: `#/b/${b.slug}/${p}`, today: BR.todayOf(doc, a, now),
      state: pers ? 'On your personal list: paused' : h.word, kind: pers ? 'bad' : h.kind,
      block: pers ? 'Paused: nothing more is sent through it. Its handle is on your personal list.' : a.paused ? `Paused: ${BR.pausedWhy(doc, a)}` : '' };
  }) }));
}
/** '' or why a step that needs the platform cannot run now (op 'cancel': keep a scheduled YouTube upload private, cancelling its
 *  release; op 'retry': send a failed job again). The release is cancelled, and a send tried again, only when Tubeline can reach
 *  the platform for the account the job was set up for: otherwise it says what still happens. */
export function providerBlock(job, op, doc) {
  if (!job) return 'No such job.';
  const P = SITE[job.platform], demo = job.demo || doc?.mode === 'demo';
  if (op === 'cancel') {
    if (!(job.status === 'scheduled' && job.platform === 'youtube')) return '';
    const at = job.publishAt ? atWords(job.publishAt, doc) : 'its release time';
    if (job.publishAt && ms(job.publishAt) <= Date.now()) return `Its release time, ${at}, has passed: YouTube has made it Public. Change it in YouTube Studio${demo ? ' (demo: no real video)' : ''}.`;
    const hold = connHold(doc, job); if (!hold) return '';
    const c = doc?.connections?.youtube || {};
    const fix = c.status === CONN.EXPIRED ? 'Sign in to YouTube again first' : c.status !== CONN.OK ? 'Connect YouTube first' : `Connect ${job.account || 'that channel'} again first`;
    return `${hold}, so Tubeline cannot reach YouTube to cancel the release: it still goes public at ${at}. ${fix} (Settings, Connections), then keep it private.${demo ? ' In the live workspace you could also keep it private in YouTube Studio yourself.' : ' Or keep it private in YouTube Studio yourself.'}`;
  }
  if (op === 'retry') {
    if (!['failed', 'missed'].includes(job.status)) return '';
    const gone = approvalGone(doc, job); if (gone) return `${gone} Version ${job.version} is not sent again: approve the version you want in Studio, then set it up again on Publishing.`;
    if (job.action === 'phone') return '';
    const hold = connHold(doc, job); if (!hold) return '';
    return `${hold}, so nothing can be sent to ${P}. ${/expired/.test(hold) ? 'Sign in again' : 'Connect it again'} in Settings, Connections, then try again.`;
  }
  return '';
}
/** The Keep it private dialog for a scheduled YouTube upload: {title, lines, confirm, blocked}. blocked ('' or providerBlock's
 *  reason): do not offer the button; say the reason, which names when it still goes public. */
export function keepPrivateWords(job, doc) {
  const blocked = providerBlock(job, 'cancel', doc), demo = job?.demo || doc?.mode === 'demo';
  if (!job || job.status !== 'scheduled' || job.platform !== 'youtube') return { title: 'Keep it private?', lines: ['Only an upload scheduled on YouTube can be kept private here.'], confirm: '', blocked: blocked || 'Only an upload scheduled on YouTube can be kept private here.' };
  const at = job.publishAt ? atWords(job.publishAt, doc) : 'its release time';
  if (blocked) return { title: 'Keep it private?', lines: [`Not possible now. ${blocked}`], confirm: '', blocked };
  return { title: 'Keep it private?', confirm: 'Keep it private', blocked: '',
    lines: [`Tubeline asks YouTube to cancel the release at ${at}. It stays Private: only you can see it, in YouTube Studio.`, ...keepPrivateXp(job, doc), ...(demo ? ['Demo: the simulated YouTube answers at once. Nothing was really uploaded.'] : ['Tubeline says it is cancelled once YouTube confirms it.'])] };
}
/** R47: what keeping a scheduled YouTube release private does to a planned posting-time experiment on that Short, in the Live
 *  engine's own words for the Short as it would be afterwards (uploaded privately, no release time): ["Planned experiment on this
 *  Short: <idea>. Kept private, it has no release time: set its release time on a Saturday or Sunday (US Central (Chicago) time) in
 *  YouTube Studio to make the change."]. [] when there is none, or the Live engine is not loaded. Pure: nothing is changed. */
export function keepPrivateXp(job, doc, { now = Date.now() } = {}) {
  if (!LIVE || !job || !doc || job.platform !== 'youtube' || job.status !== 'scheduled') return [];
  const xs = (doc.experiments || []).filter(x => x.videoId === job.videoId && (x.platform || 'youtube') === 'youtube' && !['done', 'dropped'].includes(x.status));
  if (!xs.length) return [];
  /* the workspace as Keep it private leaves it (store.js cancelJob): this job private, with no release time */
  const after = { ...doc, publishJobs: (doc.publishJobs || []).map(o => o.id === job.id ? { ...o, status: 'private_done', publishAt: null, cancelledAt: new Date(now).toISOString() } : o),
    videos: (doc.videos || []).map(v => v.id === job.videoId && v.stage === 'scheduled' ? { ...v, stage: 'approved', scheduledFor: null } : v) };
  const out = [];
  for (const x of xs) {
    let xv = null, how = ''; try { xv = LIVE.experimentView(after, x, { now }); how = xv.how || ''; } catch { xv = null; }
    /* R49: a change already made (a hook made in its approved take) needs nothing: experimentView's how can still name a Studio step */
    if (!xv || !how || !LIVE.XP_GOING.includes(xv.status) || xv.made?.state === 'made') continue;
    out.push(`Planned experiment on this Short: ${xv.title.replace(/[.\s]+$/, '')}. Kept private, it has no release time: ${how.charAt(0).toLowerCase()}${how.slice(1)}`);
  }
  return out;
}
/** Whether the owner played the approved cut, from what Studio keeps (ui.studioWatched; the same rule as shell.js). */
function watchedLine(doc, t) {
  const r = doc?.ui?.studioWatched?.[t.id], cut = Number(t.stages?.assembly?.version) || 0;
  const bits = r && cut > 0 && r.cut === cut && typeof r.bits === 'string' ? r.bits : '', n = bits.length, sec = (bits.match(/1/g) || []).length;
  if (!sec) return `Watching: Tubeline has no record of you playing take ${t.label}'s cut.`;
  if (sec < n - 1) return `Watching: you have played ${sec} s of take ${t.label}'s ${n} s cut.`;
  return `Watching: you have played all of take ${t.label}.`;
}
/** His reason in his words, or the source he added (kept as 'Source: …'), said as a source and never as "Your reason: Source: …". */
function whyWords(resolution, n) {
  const res = String(resolution || '').trim();
  if (/^Source: /.test(res)) return `Your source: “${clip(res.replace(/^Source: /, '').trim(), n)}”. Tubeline does not open it.`;
  return res ? `Your reason: “${clip(res, n)}”` : 'No reason kept.';
}
/** Everything that goes out on his word, one plain sentence each: lines he wrote (with his reason), Studio checks he marked as
 *  fine (with his reason), checks still open to look at, and what he has watched. */
function onWordLines(job, doc) {
  const v = videoOf(doc, job.videoId), t = takeOf(v, job.variantId); if (!t) return [];
  const saved = new Map((job.reviewItems || []).map(r => [r.id, r])), out = [];
  for (const r0 of reviewItems(job, doc)) {
    const r = saved.get(r0.id)?.message === r0.message && !r0.resolved ? { ...r0, resolved: saved.get(r0.id).resolved, resolution: saved.get(r0.id).resolution } : r0;
    if (r.id.startsWith('own-') && r.severity === SEVERITY.BLOCK) out.push(r.resolved ? fit(300, `${r.message.replace(OWN_LINE, '').trim()} You wrote it, and it goes out on your word. ${whyWords(r.resolution, 120)}`, `${clip(r.message.replace(OWN_LINE, ''), 150)} Goes out on your word. ${whyWords(r.resolution, 80)}`)
      : `${r.message.replace(OWN_LINE, '').trim()} You wrote it, and it is not dealt with yet.`);
    else if (r.id === 'title-same' && r.severity === SEVERITY.INFO && r.resolved) out.push(fit(300, `${r.message} Marked as fine by you. ${whyWords(r.resolution, 120)}`, `${clip(r.message, 150)} Marked as fine by you. ${whyWords(r.resolution, 80)}`));   // R40: his one decision on the title
    else if ((r.id.startsWith('own-') || r.id === 'title-same') && r.severity === SEVERITY.INFO) out.push(r.message);   // his Studio decision, carried
    else if (r.id.startsWith('claims-') && r.severity !== SEVERITY.BLOCK) out.push(r.severity === SEVERITY.WARN ? r.message.replace(/^To look at in Studio: /, 'Still open, goes out as it is: ') : r.message);
    else if (r.canMarkFine && r.resolved) out.push(/^Source: /.test(String(r.resolution || '')) ? fit(300, `${r.message} ${whyWords(r.resolution, 120)}`, `${clip(r.message, 150)} ${whyWords(r.resolution, 80)}`)
      : fit(300, `${r.message} Marked as fine by you. ${whyWords(r.resolution, 120)}`, `${clip(r.message, 150)} Marked as fine by you. ${whyWords(r.resolution, 80)}`));
  }
  out.push(watchedLine(doc, t));
  return out;
}
/** The confirm dialog for one action: {title, lines (plain sentences: what it does for this account, video, take and version,
 *  visibility and time, in the owner's time zone, named; when the action cannot be sent, the first line says why), units (the
 *  YouTube daily-allowance estimate in units: upload 1 from its own 100-a-day allowance + cover 50 after processing + caption
 *  file 400 if chosen; 0 for TikTok), unitsParts ({upload, cover, captionFile, shared}: shared is out of 10,000 a day),
 *  unitsWords (one sentence), confirm (the button's words; '' when it cannot be sent), blocked ('' or actionBlock's reason: do
 *  not offer the button), onWord (what goes out on his word, one sentence each: his lines and reasons, Studio checks he marked
 *  as fine and his reasons, checks still open, and what he watched; for a dialog that does not list these itself)}. */
export function effectWords(job, action, doc) {
  if (!job) return { title: '', lines: [], units: 0, unitsParts: { upload: 0, cover: 0, captionFile: 0, shared: 0 }, unitsWords: '', confirm: '', blocked: 'No such job.', onWord: [] };
  const v = videoOf(doc, job.videoId), t = takeOf(v, job.variantId), yt = job.platform === 'youtube', demo = job.demo || doc?.mode === 'demo';
  const acct = job.account || doc?.connections?.[job.platform]?.account || `your ${SITE[job.platform]} account`;
  const what = `${t ? `take ${t.label}, version ${job.version}` : `version ${job.version}`} of “${clip(job.title || v?.title || 'this video', 100)}”`;
  const at = job.publishAt ? atWords(job.publishAt, doc) : '', zone = zoneWords(doc);
  const cf = yt && job.captionFile ? 400 : 0;
  const unitsParts = yt ? { upload: 1, cover: 50, captionFile: cf, shared: 50 + cf } : { upload: 0, cover: 0, captionFile: 0, shared: 0 };
  /* two separate allowances: never one total */
  const unitsWords = yt ? `Daily allowance (Tubeline's estimate), two separate allowances: the upload uses 1 of the 100 uploads YouTube allows a day; after processing, the cover uses 50 of the 10,000 units a day everything else shares${cf ? ', and the caption file 400 more of those 10,000' : ''}.` : '';
  const answers = `Your answers go with it: made for kids ${yn(job.madeForKids)}, altered or synthetic content ${yn(job.synthetic)}, paid product placement ${yn(job.paidPlacement)}.`;
  const cover = 'The cover is the take\'s 9:16 cover, applied after YouTube finishes processing.', caps = `Captions are drawn into the video${cf ? ', and a caption file is added' : ''}.`;
  const demoYt = 'Demo: nothing is sent to YouTube. A simulated YouTube runs while this page is open, sped up. There is no real video, so no link.';
  const ci = tiktokCreatorInfo(doc), nick = job.tiktok?.nickname || ci.nickname || acct, tk = job.tiktok || {};
  let title = '', lines = [], confirm = '';
  if (action === 'upload_private') { title = 'Upload privately to YouTube?'; confirm = 'Upload privately';
    lines = [`Uploads ${what} to ${acct} as Private.`, 'Only you can see it, in YouTube Studio. Nothing is public.', answers, cover, caps]; }
  else if (action === 'schedule') { title = 'Schedule on YouTube?'; confirm = 'Schedule';
    lines = [`Uploads ${what} to ${acct} now as Private, then YouTube makes it Public at ${at || 'the time you pick'}.`, 'YouTube does this itself; your PC can be off. You can cancel before then.',
      ...(demo ? ['Demo: the simulated YouTube makes it public only while this page is open.'] : []), `Times are in your time zone, ${zone}.`, answers, cover, caps]; }
  else if (action === 'publish') { title = 'Publish on YouTube now?'; confirm = 'Publish now';
    lines = [`Uploads ${what} to ${acct}.`, 'Public right away: anyone can watch it.', answers, cover, caps]; }
  else if (action === 'phone') { title = 'Post from your phone?'; confirm = 'Ready to post from my phone';
    const set = [`who can see it: ${PRIVACY_WORDS[tk.privacy] || 'pick it in the app'}`, `comments ${tk.allowComment ? 'on' : 'off'}`, `duet ${tk.allowDuet ? 'on' : 'off'}`, `stitch ${tk.allowStitch ? 'on' : 'off'}`,
      `AI-generated label ${tk.aigc === true ? 'on' : tk.aigc === false ? 'off' : 'not answered'}`, ...(tk.commercial?.on ? [`commercial content on (${[tk.commercial.yourBrand && 'Your brand', tk.commercial.branded && 'Branded content'].filter(Boolean).join(' and ') || 'nothing ticked'})`] : [])];
    lines = ['Nothing is sent. Tubeline marks this ready for you to post from your phone.', `In the TikTok app, post ${what} to ${nick} with the caption from this screen, the cover frame at ${((tk.coverMs || 0) / 1000).toFixed(1)} seconds, ${set.join(', ')}.`,
      at ? `Reminder: ${at}. ${TIKTOK_NOT_SCHEDULED}: if the time passes with nothing posted, Tubeline marks it Missed and asks you. Nothing is ever posted for you.` : 'No reminder time: it waits until you mark it posted.']; }
  else if (action === 'private_post') { title = 'Post privately on TikTok?'; confirm = 'Post privately';
    lines = [`Posts ${what} to ${nick} as Only you.`, 'Processing may take a few minutes.', ...(demo ? ['Demo: nothing is sent to TikTok. A simulated TikTok runs while this page is open. There is no real post, so no link.'] : [])]; }
  else if (action === 'inbox') { title = 'Send to your TikTok inbox?'; lines = [INBOX_LATER]; }
  /* R38: a reason he gave that says it stays private, beside an action that makes it public: said before he confirms */
  if (yt && (action === 'schedule' || action === 'publish')) { const ps = privateSaid(job.reviewItems);
    if (ps) lines.splice(1, 0, privateWords(ps, `this ${action === 'schedule' ? `goes public at ${at || 'the time you pick'}` : 'goes public right away'}. To keep it private, go back and choose Upload privately.`)); }
  /* R40: a release time close to another Short going public is said before he confirms (automation never picks one that close) */
  if (yt && action === 'schedule') { const rn = releaseNear({ ...job, action: 'schedule' }, doc); if (rn) lines.splice(2, 0, `${rn.words} ${NEAR_RULE} To pick another time, cancel and change it.`); }
  if (yt && demo && lines.length) lines.push(demoYt);
  /* the example project's first upload shows the simulated drop: said before he confirms, not only after it happens */
  if (yt && demo && ['upload_private', 'schedule', 'publish'].includes(action) && !job.problem && firstExampleUpload(doc, { ...job, attempts: 1 })) lines.push(EXAMPLE_NOTE);
  const blocked = actionBlock(job, action, doc);
  if (blocked) { confirm = ''; if (lines[0] !== blocked) lines.unshift(`Not possible now. ${blocked}`); }
  const onWord = lines.length ? onWordLines(job, doc) : [];
  /* units: the shared 10,000-a-day allowance only; uploads: the separate 100-a-day upload allowance. Never add the two. */
  return { title, lines, units: unitsParts.shared, uploads: unitsParts.upload, unitsParts, unitsWords, confirm, blocked, onWord };
}
/** A job's daily-allowance estimate, the two allowances kept apart: {uploads (of the 100 a day YouTube allows; 1 for each time
 *  the file was sent), shared (units of the 10,000 a day everything else shares: the cover 50, a caption file 400), words}. */
export function unitsUsed(job) {
  if (!job || job.platform !== 'youtube') return { uploads: 0, shared: 0, words: '' };
  /* a release he cancelled (Keep it private) is a video update, 50 more; counted once its finish time is the cancel (keptPrivate) */
  const kept = releaseKept(job) ? UPDATE_UNITS : 0, cover = job.coverSet ? 50 + (job.captionFile ? 400 : 0) : 0;
  const total = Number(job.quotaUnits) || 0, shared = cover + kept, uploads = Math.max(0, total - shared);
  if (!total) return { uploads: 0, shared: 0, words: '' };
  const parts = [job.coverSet ? 'the cover 50' : '', job.coverSet && job.captionFile ? 'the caption file 400' : '', kept ? `cancelling the release ${UPDATE_UNITS}` : ''].filter(Boolean);
  /* R37: this upload's own share, never read as the day's total: counted each time the file was sent, whether or not it arrived
   * (so "1 of the 100" sits beside "not known yet whether it arrived" without contradicting it) */
  const words = `This upload's own share, Tubeline's estimate (two separate allowances): ${uploads} of the 100 uploads YouTube allows a day, ${uploads > 1 ? 'one for each time the file was sent' : 'counted when the file was sent'}, whether or not it arrived; ${shared ? `${shared.toLocaleString('en-US')} of the 10,000 units a day everything else shares (${parts.join(', ')})` : 'none yet of the 10,000 units a day everything else shares'}. Other uploads that day count toward the same allowances.`;
  return { uploads, shared, words };
}
/** A scheduled YouTube upload he kept private, with its update counted (its finish time is the cancel). */
const releaseKept = (j) => !!j && j.platform === 'youtube' && j.status === 'private_done' && !!j.cancelledAt && j.doneAt === j.cancelledAt;
/** "Last checked 3 s ago · checks every 5 s while this page is open (demo)" while it is moving (uploading, processing, or
 *  checking whether it arrived); once it stopped moving only "Last checked … ago", since nothing is checked any more. A check that
 *  is late (the browser runs a page in the background less often) says so, never "every 5 s" beside "9 s ago". '' before the first. */
export function checkWords(job, now = Date.now()) {
  if (!job?.lastCheckedAt) return '';
  const s = Math.max(0, Math.round((now - ms(job.lastCheckedAt)) / 1000)), d = job.demo ? ' (demo)' : '';
  const ago = `Last checked ${s < 60 ? `${s} s` : `${Math.round(s / 60)} min`} ago`;
  if (!['uploading', 'processing', 'uncertain'].includes(job.status)) return `${ago}${d}`;
  /* checks come at least every 5 s while the page runs in front (a sending step every second, the check whether it arrived after 3 s) */
  return s > CHECK_MS / 1000 + 1 ? `${ago} · the next check is late: it checks every 5 s only while this page is open and in front${d}` : `${ago} · checks every 5 s while this page is open${d}`;
}

/* ---------- "Try a problem (demo)" ---------- */
/** The demo menu: [{key, label, what, platform? (only for that platform)}]. Each one is simulated, and says so wherever it shows. */
export const PROBLEMS = Object.freeze([
  { key: 'drop_found', label: 'Connection drops, the upload arrived', what: 'Simulated: the connection drops after the file is sent. Tubeline checks the channel\'s latest uploads, finds the video and carries on. It is not uploaded twice.' },
  { key: 'drop_lost', label: 'Connection drops, the upload did not arrive', what: 'Simulated: the connection drops after the file is sent. Tubeline checks the channel, the video is not there, and Try again is offered.' },
  { key: 'processing_failed', platform: 'youtube', label: 'YouTube cannot process the file', what: 'Simulated: YouTube says the file could not be processed. Try again uploads it again for the same take and version.' },
  { key: 'signin_expired', label: 'Sign-in expires', what: 'Simulated: your sign-in expires. Anything not sent yet is on hold until you sign in again. Put it back undoes it.' },
  { key: 'wrong_channel', label: 'Another channel is connected', what: 'Simulated: another channel or account is connected. Anything set up for yours is on hold. Put it back undoes it.' },
  /* R40: a policy or rights problem the preflight finds: it needs him and stops sending, by him or by automation, until he deals with it */
  { key: 'rights_flag', label: 'A rights problem shows up', what: 'Simulated: the preflight cannot confirm the licence of a picture in this take. It needs you and stops sending, by you or by automation, until you replace the picture in Studio or mark it as fine with a reason. Put it back takes it away.' },
  { key: 'policy_flag', label: 'A policy problem shows up', what: 'Simulated: the preflight flags this take as looking like many of your other takes. It needs you and stops sending, by you or by automation, until you change the take in Studio or mark it as fine with a reason. Put it back takes it away.' },
  { key: 'pc_off_tiktok', platform: 'tiktok', label: 'PC off at the TikTok time', what: 'Simulated: the demo moves the TikTok time to now, and it passes with nothing posted (in the live workspace, this happens when the PC is off at that time). The job is Missed; Tubeline asks you and never posts late on its own. The time you set is kept in its log.' }
]);
export const PUT_BACK = Object.freeze({ key: 'put_back', label: 'Put it back', what: 'Undoes only the simulated problem it names. Anything else you tried stays on until you put it back too.' });
const ARMED = ['drop_found', 'drop_lost', 'processing_failed'];
const CONN_PROBLEMS = ['signin_expired', 'wrong_channel'];
/* R44: a simulated problem's name for the platform it is on (TikTok has accounts, not channels) */
export const problemName = (key, p) => key === 'wrong_channel' && p === 'tiktok' ? 'Another account is connected' : (PROBLEMS.find(x => x.key === key)?.label || key);
/* R40: the simulated problems the preflight finds (review items), kept per job, take and version in ui.pubFlags (never on the job:
 * job.problem holds the problem set for an upload step, and both can be on at once). A new version is a new check: its flag is gone. */
const FLAGS = ['rights_flag', 'policy_flag'];
const flagKey = (j, key) => `${j.id}:${key}`;
/** The simulated preflight problems on this job now: ['rights_flag' | 'policy_flag'] (only while its review is open). */
export function simFlags(doc, j) {
  if (!j || !PUB_OPEN.includes(j.status) || doc?.mode !== 'demo' || !j.demo) return [];
  const f = doc?.ui?.pubFlags || {};
  return FLAGS.filter(k => { const x = f[flagKey(j, k)]; return !!x && x.variantId === j.variantId && Number(x.version) === Number(j.version); });
}
/** R44: the simulated connection problems on one platform now: [{key, jobId, at}]. Each is on only while the connection still
 *  shows it (the sign-in still expired, another channel or account still connected): a real reconnect by him in Settings ends it,
 *  and the engine then forgets the note (forgetStale). ui.pubProblem[p] = {status, account, channelId, verifiedChannelId, error,
 *  lastOkAt, lastTestAt (the connection before any problem), on: {signin_expired | wrong_channel: {jobId, at}}}; a note saved
 *  before R44 has no `on`, and its problems are read from the connection itself. */
export function connProblems(doc, p) {
  if (doc?.mode !== 'demo') return [];
  const was = doc?.ui?.pubProblem?.[p], c = doc?.connections?.[p] || {}; if (!was || typeof was !== 'object') return [];
  const on = was.on && typeof was.on === 'object' ? was.on : { signin_expired: {}, wrong_channel: {} };
  const holds = { signin_expired: c.status === CONN.EXPIRED && was.status !== CONN.EXPIRED, wrong_channel: !!c.channelId && !!was.channelId && c.channelId !== was.channelId };
  return CONN_PROBLEMS.filter(k => on[k] && holds[k]).map(k => ({ key: k, jobId: on[k].jobId || '', at: on[k].at || '' }));
}
/** R44: every simulated problem on this job now, each with its own Put it back: [{key, scope: 'connection'|'step'|'review',
 *  name, by: 'you'|'demo', back: 'put_back:<key>'}]. A connection problem is listed on the job he tried it on (its platform's
 *  other jobs show the connection banner, whose Put it back names that job). */
export function problemsOnJob(doc, j) {
  if (!j || doc?.mode !== 'demo' || !j.demo) return [];
  const p = j.platform || 'youtube', out = [];
  for (const x of connProblems(doc, p).filter(o => !o.jobId || o.jobId === j.id)) out.push({ key: x.key, scope: 'connection', name: problemName(x.key, p), by: 'you', jobId: x.jobId, back: `put_back:${x.key}` });
  if (ARMED.includes(j.problem)) out.push({ key: j.problem, scope: 'step', name: problemName(j.problem, p), by: armedBy(j), back: `put_back:${j.problem}` });
  for (const k of simFlags(doc, j)) out.push({ key: k, scope: 'review', name: problemName(k, p), by: 'you', back: `put_back:${k}` });
  return out;
}
/* who set the problem waiting for this upload's step: the demo itself on the example project's first YouTube upload, or he did */
function armedBy(j) {
  const l = [...(j?.log || [])].reverse().find(x => /^Simulated problem set for its step\b/.test(String(x?.text || '')));
  return l && /^Simulated problem set for its step \(demo\): this is the example project/.test(String(l.text)) ? 'demo' : 'you';
}
/** Which problems can be tried on this job now: [{key, label, what, ok, why}], then one Put it back for each problem on now
 *  (key 'put_back:<problem>', its label naming that problem). */
export function problemOptions(job, doc) {
  const out = PROBLEMS.map(p => { const why = problemWhyNot(job, p.key, doc); return { ...p, ok: !why, why }; });
  for (const x of problemsOnJob(doc, job)) out.push({ key: x.back, label: `Put it back: ${x.name}`, what: `Undoes only “${x.name}”${x.scope === 'connection' ? ` on ${SITE[job.platform || 'youtube']}` : ''}. Anything else you tried stays on.`, ok: true, why: '', back: x.key });
  return out;
}
function problemWhyNot(j, key, doc) {
  if (!j) return 'Pick a video first.';
  if (doc?.mode !== 'demo' || !j.demo) return 'Problems can only be tried in the demo.';
  const sent = !PUB_OPEN.includes(j.status);
  if (key === 'drop_found' || key === 'drop_lost') { if (j.action === 'phone' || j.status === 'phone') return 'Nothing is sent on the phone route.'; if (j.platform === 'tiktok' && tiktokCreatorInfo(doc).refused) return 'This TikTok account can only use the phone route, where nothing is sent.'; if (sent && !(j.status === 'uploading' || j.status === 'failed')) return 'The file was already sent. Try this before sending, or while it uploads.'; return ''; }
  if (key === 'processing_failed') { if (j.platform !== 'youtube') return 'This one is about YouTube.'; if (sent && !['uploading', 'processing', 'uncertain', 'failed'].includes(j.status)) return 'YouTube already processed it.'; if (j.status === 'processing' && j.processing === 'succeeded') return 'YouTube already processed it.'; return ''; }
  if (key === 'pc_off_tiktok') { if (j.platform !== 'tiktok') return 'This one is about TikTok.'; if (j.status !== 'phone') return 'Mark it ready to post from your phone first.'; return ''; }
  if (FLAGS.includes(key)) {
    if (sent) return 'The preflight runs before sending. Try this on a review not sent yet.';
    const ap = approvedOf(videoOf(doc, j.videoId)); if (!ap || ap.id !== j.variantId || ap.version !== j.version) return 'Set this review up for the approved take first.';
    if (simFlags(doc, j).includes(key)) return 'It is on now. Put it back takes it away.';
    return '';
  }
  if (CONN_PROBLEMS.includes(key)) {
    if (connProblems(doc, j.platform || 'youtube').some(x => x.key === key)) return 'It is on now. Put it back undoes it.';
    const c = doc.connections?.[j.platform || 'youtube'] || {};
    const ours = connProblems(doc, j.platform || 'youtube').some(x => x.key === 'signin_expired');
    if (c.status !== CONN.OK && !ours) return `${SITE[j.platform || 'youtube']} is not connected now, so there is no sign-in or ${j.platform === 'tiktok' ? 'account' : 'channel'} to change.`;
  }
  return '';
}
/** Arm or apply one simulated problem on a job ('put_back:<problem>' undoes only that one; plain 'put_back' undoes the only one
 *  on, and asks which when there are several). Returns '' or why not. Problems on a job (drop_found, drop_lost,
 *  processing_failed) wait for the step they belong to; sign-in expired and wrong channel change the demo connection through
 *  ACTIONS.setConnection, and remember the connection before (ui.pubProblem) so Put it back can restore just that part; PC off at
 *  the TikTok time marks a phone job Missed. */
export function tryProblem(store, jobId, key) {
  const doc = store.get(), A = store.ACTIONS, j = jobOf(doc, jobId), P = PROBLEMS.find(p => p.key === key);
  if (key === PUT_BACK.key || String(key || '').startsWith(PUT_BACK.key + ':')) return putBack(store, jobId, String(key).slice(PUT_BACK.key.length + 1));
  if (!P) return 'There is no such problem.';
  const why = problemWhyNot(j, key, doc); if (why) return why;
  if (ARMED.includes(key)) { A.patchJob(j.id, { problem: key }, `Simulated problem set for its step: ${P.label.toLowerCase()} (demo).`, 'warn'); return ''; }
  /* R40: a policy or rights problem the preflight finds: a review item that needs him (reviewItems), at once */
  if (FLAGS.includes(key)) {
    A.setUi({ pubFlags: { ...(doc.ui?.pubFlags || {}), [flagKey(j, key)]: { variantId: j.variantId, version: j.version, at: iso(Date.now()) } } });
    A.patchJob(j.id, {}, `Simulated problem: ${P.label.toLowerCase()} (demo). Nothing is sent while it is open, by you or by automation. Its own Put it back takes away only this one.`, 'warn');
    const d = store.get(), j2 = jobOf(d, j.id); if (j2) A.setReviewItems(j.id, reviewItems(j2, d));
    return ''; }
  /* R37: never "missed" while the time he set is still to come: the simulated problem moves the time to now (said in the log, with
   * the time he set), and the job is then missed exactly as when a real time passes (missPhone, the engine's own words) */
  if (key === 'pc_off_tiktok') {
    const now = Date.now(), set = j.publishAt && ms(j.publishAt) > now ? j.publishAt : '';
    A.patchJob(j.id, { publishAt: iso(now) }, whole(`Simulated problem: ${P.label.toLowerCase()} (demo). The demo moves the TikTok time to now${set ? ` (you set ${atWords(set, doc)})` : ''}, so it passes with nothing posted. In the live workspace this happens when the PC is off at that time.`, 300), 'warn');
    const d = store.get(); missPhone(store, d, jobOf(d, j.id), true, now); return ''; }
  /* the connection problems: the connection before any problem is kept once, and which problems are on (and where he tried them) */
  const p = j.platform || 'youtube', c = doc.connections[p];
  const snap = { ...(doc.ui?.pubProblem || {}) };
  const before = connProblems(doc, p).length ? snap[p] : { status: c.status, account: c.account, channelId: c.channelId, verifiedChannelId: c.verifiedChannelId, error: c.error, lastOkAt: c.lastOkAt, lastTestAt: c.lastTestAt, on: {} };
  const live = Object.fromEntries(connProblems(doc, p).map(x => [x.key, { jobId: x.jobId, at: x.at }]));
  snap[p] = { ...before, on: { ...live, [key]: { jobId: j.id, at: iso(Date.now()) } } };
  A.setUi({ pubProblem: snap });
  if (key === 'signin_expired') A.setConnection(p, { status: CONN.EXPIRED, error: 'Sign-in expired (simulated for the demo)' }, 'system');
  else if (p === 'youtube') A.setConnection(p, { channelId: SECOND_CHANNEL.id, account: SECOND_CHANNEL.title, verifiedChannelId: '' }, 'system');
  else A.setConnection(p, { channelId: SECOND_TIKTOK.openId, account: SECOND_TIKTOK.account }, 'system');
  A.patchJob(j.id, {}, `Simulated problem: ${problemName(key, p).toLowerCase()} (demo). Its own Put it back undoes only this one.`, 'warn');
  return '';
}
/** R44: Put it back undoes only the problem it names (which = a problem key), and says which, and what is still on. */
function putBack(store, jobId, which = '') {
  const doc = store.get(), A = store.ACTIONS, j = jobOf(doc, jobId);
  if (!j) return 'Pick a video first.';
  const on = problemsOnJob(doc, j);
  if (!on.length) return 'Nothing to put back.';
  if (!which) { if (on.length > 1) return `More than one simulated problem is on (${and(on.map(x => `“${x.name}”`))}): pick which one to put back.`; which = on[0].key; }
  const x = on.find(o => o.key === which); if (!x) return `“${problemName(which, j.platform)}” is not on for this ${j.platform === 'tiktok' ? 'post' : 'upload'}, so there is nothing to put back.`;
  const p = j.platform || 'youtube', rest = () => problemsOnJob(store.get(), jobOf(store.get(), j.id)).filter(o => o.key !== which).map(o => `“${o.name}”`);
  const still = () => { const r = rest(); return r.length ? ` Still on: ${and(r)}.` : ''; };
  if (x.scope === 'connection') {
    const snap = { ...(doc.ui?.pubProblem || {}) }, was = snap[p] || {};
    if (which === 'signin_expired') A.setConnection(p, { status: was.status || CONN.OK, error: was.error || '' }, 'system');
    else A.setConnection(p, { channelId: was.channelId, account: was.account, verifiedChannelId: was.verifiedChannelId }, 'system');
    const left = connProblems(store.get(), p).filter(o => o.key !== which);
    if (left.length) snap[p] = { ...was, on: Object.fromEntries(left.map(o => [o.key, { jobId: o.jobId, at: o.at }])) }; else delete snap[p];
    A.setUi({ pubProblem: Object.keys(snap).length ? snap : null });
    A.patchJob(j.id, {}, `Put back (demo): “${x.name}” is undone${which === 'signin_expired' ? `: the ${SITE[p]} sign-in is as it was` : `: ${SITE[p]} is connected to ${was.account || 'your ' + (p === 'tiktok' ? 'account' : 'channel')} again`}.${still()}`, 'info');
    return '';
  }
  if (x.scope === 'step') { A.patchJob(j.id, { problem: '' }, `Put back (demo): “${x.name}” is taken back before it happened.${still()}`, 'info'); return ''; }
  /* R40: the simulated policy or rights problem on this job is taken away, and its review says so at once */
  const fl = doc.ui?.pubFlags || {};
  A.setUi({ pubFlags: Object.fromEntries(Object.entries(fl).filter(([k]) => k !== flagKey(j, which))) });
  A.patchJob(j.id, {}, `Put back (demo): “${x.name}” is taken away.${still()}`, 'info');
  const d = store.get(), j2 = jobOf(d, j.id); if (j2 && PUB_OPEN.includes(j2.status)) A.setReviewItems(j.id, reviewItems(j2, d));
  return '';
}
/** R44: a simulated connection problem whose connection no longer shows it (he reconnected or signed in again in Settings) is
 *  forgotten by the engine, so no leftover note says it is still on. */
function forgetStale(api) {
  const doc = api.get(), snap = doc?.ui?.pubProblem; if (!snap || typeof snap !== 'object') return;
  const next = {}; let changed = false;
  for (const p of Object.keys(snap)) {
    const on = connProblems(doc, p);
    if (!on.length) { changed = true; continue; }
    const was = snap[p], keep = Object.fromEntries(on.map(o => [o.key, { jobId: o.jobId, at: o.at }]));
    if (!was.on || Object.keys(was.on).length !== on.length) changed = true;
    next[p] = { ...was, on: keep };
  }
  if (changed) api.ACTIONS.setUi({ pubProblem: Object.keys(next).length ? next : null });
}

/* ---------- the engine ---------- */
const engines = new Map();
/** Start the engine for this store (once). Every second while the page is open: review items for every job not sent yet; sent
 *  demo jobs moved on by the simulated provider; automation. Also recomputes review items right after any change. Returns stop. */
export function startPublishEngine(store) {
  if (!store?.get || !store?.ACTIONS) return () => {};
  if (engines.has(store)) return engines.get(store);
  guardActions(store);
  /* nothing is reviewed before the example scripts are loaded: without them every line would read as the owner's */
  const mem = newMem(); let queued = false, on = false;
  const review = () => { queued = false; try { reviewAll(store); } catch (e) { console.error(e); } };
  const unsub = typeof store.subscribe === 'function' ? store.subscribe((d, why) => { if (!on || ['status', 'ui', 'audit'].includes(why) || queued) return; queued = true; queueMicrotask(review); }) : null;
  const timer = setInterval(() => { if (!on) return; try { tick(store, Date.now(), mem); } catch (e) { console.error(e); } }, TICK_MS);
  const ready = PD.ready && typeof PD.ready.then === 'function' ? PD.ready : Promise.resolve();
  ready.then(() => { on = true; try { reviewAll(store); } catch (e) { console.error(e); } });
  const stop = () => { clearInterval(timer); if (typeof unsub === 'function') unsub(); engines.delete(store); };
  engines.set(store, stop); return stop;
}
/* per page load: moving = uploads this page has moved since it opened (one met mid-way was interrupted by a reload or a closed
 * page); zone = the time zone seen last (a change moves what the posting windows mean) */
const newMem = () => ({ ranAt: 0, waits: new Map(), channelStop: '', state: '', moving: new Set(), zone: '' });
const autoMem = newMem();
/** One tick: review, move, automate. now is a time in ms (selfCheck passes a fake clock). */
function tick(api, now = Date.now(), mem = autoMem) {
  if (!api.get()) return;
  forgetStale(api);
  reviewAll(api);
  approvalsAll(api, now);
  zoneWatch(api, mem);
  moveAll(api, now, mem);
  automationTick(api, now, mem);
}
/* ---------- steps that need the platform (R32) ---------- */
const guarded = new WeakSet();
/** Wrap store.ACTIONS.cancelJob and retryJob with providerBlock, once per store: while YouTube (or TikTok) cannot be reached for
 *  the job's account, cancelling a scheduled release or sending again is refused with what still happens, and the job's log says
 *  so (once). Every screen that calls them (Publishing, Settings > Automation, Overview) gets the same answer. */
export function guardActions(store) {
  const A = store?.ACTIONS; if (!A || guarded.has(A)) return;
  guarded.add(A);
  const wrap = (name, op) => {
    const orig = A[name]; if (typeof orig !== 'function') return;
    A[name] = function (jobId, ...rest) {
      const doc = store.get(), j = jobOf(doc, jobId), why = j ? providerBlock(j, op, doc) : '';
      if (!why) return orig.call(this, jobId, ...rest);
      const line = whole(`${op === 'cancel' ? 'Not cancelled' : 'Not tried again'}: ${why}`, 300);
      if (lastLine(j) !== line) { try { A.patchJob(j.id, {}, line, 'warn'); } catch (e) { console.warn(e); } }
      return why;
    };
  };
  wrap('cancelJob', 'cancel'); wrap('retryJob', 'retry');
  /* R39: when he switches an "Ask me first" rule off, each upload of automation's that the rule held says so in its own log, with
   * who switched it off and what automation then does with it (the decision every screen shows), at the moment he does it, also
   * while automation is paused: its record went from "1 item needs you" to "Review complete" with nothing between */
  const setAuto = A.setAutomation;
  if (typeof setAuto === 'function') A.setAutomation = function (patch = {}, actor = 'owner', ...rest) {
    let held = [];
    try { const d0 = store.get(); if (patch?.askBefore) held = (d0?.publishJobs || []).filter(j => j.auto && j.platform === 'youtube' && PUB_OPEN.includes(j.status)).map(j => [j.id, askRuleOf(j, d0)]).filter(([, k]) => k); } catch (e) { console.warn(e); }
    const why = setAuto.call(this, patch, actor, ...rest);
    if (!why && held.length) { try { askLifted(store, held, actor === 'owner'); } catch (e) { console.warn(e); } }
    return why;
  };
  /* R38: a review set up again for another take or version starts with no answers, as a new review does (a new upload of a take
   * whose earlier one was sent starts empty): an answer about what is in the video, or who may see it, is never carried silently
   * onto a different video. TikTok's rule is that who can see it has no default. What was cleared is said in the job's log; an
   * upload automation set up gets his standing answers again, as a new one does (store.js standingFill). */
  const stage = A.stagePublish;
  if (typeof stage === 'function') A.stagePublish = function (videoId, platform, ...rest) {
    const d0 = store.get(), was = (d0?.publishJobs || []).find(j => j.videoId === videoId && j.platform === platform && PUB_OPEN.includes(j.status));
    const before = was ? JSON.parse(JSON.stringify(was)) : null;
    const id = stage.call(this, videoId, platform, ...rest);
    if (id && before && id === before.id) { try { restaged(store, before); } catch (e) { console.warn('Tubeline could not clear the answers for the new version', e); } }
    return id;
  };
  /* R35: Keep it private (a scheduled release cancelled) asks YouTube to update the video: its 50 units are counted, and the upload
   * finished at the cancel, not when it was first scheduled ("Finished 9:13 PM" beside a cancel at 9:15) */
  const cancel = A.cancelJob;
  A.cancelJob = function (jobId, ...rest) {
    const why = cancel.call(this, jobId, ...rest);
    if (!why) { try { keptPrivate(A, jobOf(store.get(), jobId)); } catch (e) { console.warn(e); } }
    return why;
  };
  /* R36: "You can try again: it will not make a second copy" is true only when no earlier attempt left a copy on the channel.
   * When one did (a copy YouTube could not process stays in YouTube Studio), the job's error says so, from platformRecord. */
  const reconcile = A.reconcileJob;
  if (typeof reconcile === 'function') A.reconcileJob = function (jobId, found, ...rest) {
    const done = reconcile.call(this, jobId, found, ...rest);
    if (done && !found) { try {
      const d = store.get(), j = jobOf(d, jobId), left = j ? platformRecord(d, j.videoId).leftovers.filter(x => x.jobId === jobId) : [];
      if (left.length) A.patchJob(jobId, { error: clip(`The upload did not arrive. Trying again sends the file once more. ${left.length === 1 ? `The copy from attempt ${left[0].attempt} that YouTube could not process is` : `${left.length} copies YouTube could not process are`} still in your YouTube Studio list${j.demo ? ' (simulated)' : ''}.`, 240) }, '');
    } catch (e) { console.warn(e); } }
    return done;
  };
  /* R35: automation's send names the release time it picked, in the store's own entry (never "the time you set", then a
   * correction). The entry keeps its first words ("Uploading as Private, to be released"), which Publishing reads. */
  const confirm = A.confirmSend;
  if (typeof confirm === 'function') A.confirmSend = function (jobId, action, actor, opts, ...rest) {
    /* Wave 8: never to a personal or paused account, whoever sends (automation included); nothing changes then */
    { const d0 = store.get(), j0 = jobOf(d0, jobId), ab = j0 ? accountBlock(j0, d0) : ''; if (ab) return ab; }
    const mark = marks(store.get(), jobId), why = confirm.call(this, jobId, action, actor, opts, ...rest);
    if (!why && action === 'schedule') { try {
      const d = store.get(), j = jobOf(d, jobId), at = j?.publishAt ? atWords(j.publishAt, d) : '';
      if (at) retext(A, store, jobId, mark, 'Uploading as Private, to be released at the time you set', (opts?.auto
        ? `Uploading as Private, to be released at ${at}, the posting window Tubeline (automation) picked`
        : `Uploading as Private, to be released at ${at}, the time you set`) + (j.demo ? ' (demo: simulated, nothing leaves this browser)' : ''));
    } catch (e) { console.warn(e); } }
    return why;
  };
  /* R34: when he deals with the last thing that needs him on a job automation set up, "how it goes out" becomes the last thing
   * open (automation answers it on its next run). The store would call the job ready the moment his item is resolved, before
   * anything chose who can see it; so the review is brought up to date first, as if his item were already dealt with.
   * R35: the store's entry for it ("Marked as fine: <its first 120 characters>") says what he did in full: a source he added is
   * "You added a source", never "Marked as fine", and nothing is cut off mid-word. The activity list's entry likewise. */
  const resolve = A.resolveReviewItem;
  if (typeof resolve === 'function') A.resolveReviewItem = function (jobId, itemId, resolution = '', ...rest) {
    let item = null;
    try {
      const doc = store.get(), j = jobOf(doc, jobId); item = j?.reviewItems.find(r => r.id === itemId) || null;
      if (j && !j.action && PUB_OPEN.includes(j.status)) {
        const its = reviewItems({ ...j, reviewItems: j.reviewItems.map(r => r.id === itemId ? { ...r, resolved: true } : r) }, doc);
        if (its.some(r => r.id === 'action' && r.severity === SEVERITY.BLOCK)) A.setReviewItems(jobId, its);
      }
    } catch (e) { console.warn('Tubeline could not bring the review up to date first', e); }
    const mark = marks(store.get(), jobId), done = resolve.call(this, jobId, itemId, resolution, ...rest);
    if (done && item) { try { resolvedWords(A, store, jobId, mark, item, resolution); } catch (e) { console.warn(e); } }
    return done;
  };
}
/** What setting a review up again for another take or version does to his answers (the take-changed item and automation say
 *  it the same way). */
export const RESTAGE_WORDS = 'It starts with no answers, as a new review does: you answer again for the video as it is now. The title and description are copied from it again.';
/** The answers a review has, in the review screen's words: [[field, words]] (only the ones answered). */
function answersOf(j, doc) {
  const out = [], yn2 = (b) => b ? 'Yes' : 'No';
  if (j.platform === 'youtube') {
    for (const [k, w] of STANDING) if (typeof j[k] === 'boolean') out.push([k, `${w}: ${yn2(j[k])}`]);
    if (j.captionFile) out.push(['captionFile', 'Caption file: added']);
    if (j.publishAt) out.push(['publishAt', `Release time: ${when(j.publishAt, doc)}`]);
  } else {
    const tk = j.tiktok || {};
    if (tk.privacy) out.push(['privacy', `Who can see it: ${PRIVACY_WORDS[tk.privacy] || tk.privacy}`]);
    if (typeof tk.aigc === 'boolean') out.push(['aigc', `AI-generated label: ${yn2(tk.aigc)}`]);
    if (tk.commercial?.on) out.push(['commercial', 'Commercial content: on']);
    const on = [tk.allowComment && 'comments', tk.allowDuet && 'duet', tk.allowStitch && 'stitch'].filter(Boolean);
    if (on.length) out.push(['allow', `Allowed: ${and(on)}`]);
    if (tk.coverMs) out.push(['coverMs', `Cover frame: ${(tk.coverMs / 1000).toFixed(1)} seconds`]);
    if (j.publishAt) out.push(['publishAt', `Reminder: ${when(j.publishAt, doc)}`]);
  }
  return out;
}
/** After store.stagePublish set an open review up again for another take or version (before: the job as it was): its answers are
 *  cleared, said once in its log; an automated upload gets his standing answers again. */
function restaged(store, before) {
  const A = store.ACTIONS, d = store.get(), j = jobOf(d, before.id); if (!j) return;
  if (j.variantId === before.variantId && j.version === before.version) return;
  const v = videoOf(d, j.videoId), fromT = takeOf(v, before.variantId)?.label || '', toT = takeOf(v, j.variantId)?.label || '';
  const had = answersOf(before, d); if (!had.length) return;
  const tk = j.tiktok || {};
  const clear = j.platform === 'youtube' ? { madeForKids: null, synthetic: null, paidPlacement: null, captionFile: false, publishAt: null }
    : { publishAt: null, tiktok: { ...tk, privacy: '', aigc: null, allowComment: false, allowDuet: false, allowStitch: false, coverMs: 0, commercial: { on: false, yourBrand: false, branded: false } } };
  const from = `${fromT ? `take ${fromT}, ` : ''}version ${before.version}`, to = `${toT ? `take ${toT}, ` : ''}version ${j.version}`;
  const why = fromT && toT && fromT !== toT ? `${cap(to)} is a different take` : `${cap(to)} is a changed video`;
  const tt = j.platform === 'tiktok' && had.some(([k]) => k === 'privacy') ? ' TikTok\'s rules say who can see it has no default, so you pick it again.' : '';
  A.patchJob(j.id, clear, whole(`Your answers for ${from} are not carried over: ${why}, so it starts with no answers, as a new review does. Cleared: ${had.map(([, w]) => w).join('; ')}.${tt}`, 300), 'info');
  /* an upload automation set up: his standing answers again, as for a new one (only the ones he set) */
  const s = d.automation?.standing || {}, set = j.auto && j.platform === 'youtube' && d.automation?.enabled ? STANDING.filter(([k]) => typeof s[k] === 'boolean') : [];
  if (set.length) A.patchJob(j.id, Object.fromEntries(set.map(([k]) => [k, s[k]])), `Answered from your standing answers in Settings, Automation (you chose them there): ${set.map(([k, w]) => `${w}: ${s[k] ? 'Yes' : 'No'}`).join('; ')}.`, 'info');
  const d2 = store.get(), j2 = jobOf(d2, j.id); if (j2) A.setReviewItems(j.id, reviewItems(j2, d2));
}
/** R38: what setting this review up again cleared, from its newest log line (restaged): { from: 'take A, version 1', said: Map
 *  of the screen's label ('Who can see it', 'Made for kids', …) to his answer then }, or null. The unanswered question says it,
 *  so a cleared answer is never cleared silently (the log is shown only once it is sent). */
function clearedAnswers(job) {
  /* only the line written for the newest set-up (set up again with no answers to clear, nothing was cleared that time) */
  const log = job?.log || [], at = log.findLastIndex(x => /^Set up again for /.test(String(x?.text || '')));
  const l = at >= 0 && log.slice(at + 1).find(x => /^Your answers for .+? are not carried over: /.test(String(x?.text || '')));
  const m = l && /^Your answers for (.+?) are not carried over: .*?Cleared: (.+?)\.(?= TikTok's|$)/.exec(String(l.text));
  if (!m) return null;
  const said = new Map();
  for (const p of m[2].split('; ')) { const i = p.indexOf(': '); if (i > 0) said.set(p.slice(0, i), p.slice(i + 2)); }
  return { from: m[1], said };
}
/** The sentence an unanswered question gets when the review was set up again: "Your answer for take A, version 1 was “Everyone”;
 *  it is not carried over to take B, version 1." ('' when there was none). */
function clearedWords(job, t, label) {
  const c = clearedAnswers(job), a = c?.said.get(label);
  return a ? ` Your answer for ${c.from} was “${a}”; it is not carried over to ${t?.label ? `take ${t.label}, ` : ''}version ${job.version}.` : '';
}
/** What was already there before an action ran: the job's log entries and the activity list's events (by identity). */
const marks = (doc, jobId) => ({ log: new Set(jobOf(doc, jobId)?.log || []), audit: new Set(doc?.audit || []) });
/** The entry the store has just written in this call (not one of `mark`'s), starting with `starts`, gets its true words; the change
 *  is saved at once through patchJob (no new entry). The store wrote it a moment ago in the same call, so nothing has been drawn
 *  or saved with the old words. Returns whether it found it. */
function retext(A, store, jobId, mark, starts, text) {
  const j = jobOf(store.get(), jobId), l = (j?.log || []).find(x => !mark.log.has(x) && String(x.text).startsWith(starts));
  if (!l) return false;
  l.text = whole(text, 300); A.patchJob(jobId, {}, ''); return true;
}
/** The activity list's event the store has just written in this call, with action `action`, gets `detail` (same rules as retext). */
function reaudit(store, mark, action, detail) {
  const e = [...(store.get()?.audit || [])].reverse().find(x => !mark.audit.has(x) && x.action === action);
  if (e) e.detail = whole(detail, 400);
  return !!e;
}
/** A review item he dealt with, in full words: what it was about (its first sentence, or the line he wrote) and what he did. */
function resolvedWords(A, store, jobId, mark, item, resolution) {
  const j = jobOf(store.get(), jobId); if (!j) return;
  const res = String(resolution || '').trim(), src = /^Source: /.test(res) ? res.replace(/^Source: /, '').trim() : '';
  const msg = String(item.message || '').replace(OWN_LINE, '').trim();
  /* the subject: a line he wrote is "the title line “…”"; anything else its first sentence. Cut only when nothing else fits. */
  const own = item.id.startsWith('own-') && /^(The title|The description|The caption|The cover text): (“[^”]*”)/.exec(msg);
  /* R38: the duplicate title said in a few words (its item names every upload, which a log line has no room for) */
  const twins = item.id === 'title-same' ? (titleItemOf(j, store.get())?.check?.same?.length || 0) : 0, acct = j.account || 'your channel';
  const first = own ? `${own[1]} line ${own[2]}` : twins ? `the title “${inner(clip(j.title, 100))}”, word for word the title of ${twins === 1 ? 'another upload' : `${twins} other uploads`} sent to ${acct}`
    : (msg.match(/^.*?[.!?](?=\s|$)/) || [msg])[0];
  const subj = (n) => { const s = lc(clip(first, n)); return /[.!?]$/.test(s) ? s.slice(0, -1) : s; };
  const said = (n) => src ? `You added a source for ${subj(n)}: “${clip(src, 120)}”. Tubeline does not open it; it goes out on your word.`
    : `Marked as fine by you: ${subj(n)}${/…$/.test(subj(n)) ? '' : '.'}${res ? ` Your reason: “${clip(res, 100)}”` : ''}`;
  const line = [220, 150, 100, 70, 40].map(said).find(x => x.length <= 300) || said(30);
  retext(A, store, jobId, mark, 'Marked as fine: ', line);
  const P = PLATFORM_NAMES[j.platform] || SITE[j.platform];
  const t = videoOf(store.get(), j.videoId)?.title || j.title || '';
  reaudit(store, mark, 'publish.resolve', src ? `${P}, “${clip(t, 80)}”: you added a source for ${subj(200)}: “${clip(src, 100)}”.`
    : `${P}, “${clip(t, 80)}”: marked as fine by you: ${subj(200)}${/…$/.test(subj(200)) ? '' : '.'}${res ? ` Your reason: “${clip(res, 100)}”` : ''}`);
}
/** Keep it private on a scheduled YouTube upload (store.cancelJob made it private_done with cancelledAt): the video update's 50
 *  units are added and it finished at the cancel. Once only (its finish time is then the cancel); also mends jobs kept private
 *  before R35 (approvalsAll). */
function keptPrivate(A, j) {
  if (!j || j.platform !== 'youtube' || j.status !== 'private_done' || !j.cancelledAt || j.doneAt === j.cancelledAt) return;
  A.patchJob(j.id, { doneAt: j.cancelledAt, quotaUnits: (Number(j.quotaUnits) || 0) + UPDATE_UNITS }, '');
}
/** Approvals, in every mode (the live PC never sends a version he no longer approves either): a job readied for his phone, missed,
 *  or failed, whose take and version is no longer the approved one, goes back to review (where the take-changed item says why,
 *  as it does for an unsent review); an upload already scheduled on YouTube is never changed, but its log and the activity list
 *  say it still goes public (and, while the platform cannot be reached, that Tubeline cannot cancel it). */
/** R39: the one rule for what a change of approval does to a job: one readied for his phone, one whose reminder time passed
 *  (missed) and one that failed go back to review once its take and version is no longer the approved one (approvalsAll); every
 *  other upload stays as it is. Studio's Take back approval dialog and Needs your attention say it from this, never "not changed". */
export const unreadiedByChange = (j) => ['phone', 'missed', 'failed'].includes(j?.status);
/** What that does, said before it happens (after "Version 1 (“…”) on TikTok"): "is then no longer ready for your phone: …". */
export function unreadyAhead(j) {
  const w = j.status === 'phone' ? 'is then no longer ready for your phone' : j.status === 'missed' ? 'is then no longer waiting to be posted' : 'is then not tried again';
  return `${w}: it goes back to its review on Publishing${j.action === 'phone' ? `, so do not post version ${j.version} from your phone` : ''}. To ${j.action === 'phone' ? 'post' : 'send'} one, approve the take you want, then set it up again there.`;
}
function approvalsAll(api, now) {
  for (const id of (api.get()?.publishJobs || []).map(j => j.id)) {
    const doc = api.get(), j = jobOf(doc, id); if (!j) continue;
    try {
      if (unreadiedByChange(j)) { const st = approvalStory(doc, j); if (st.words) unready(api, doc, j, st); }
      else if (j.status === 'scheduled' && j.platform === 'youtube' && j.publishAt && ms(j.publishAt) > now) scheduledNote(api, doc, j);
      else if (j.status === 'private_done' && j.cancelledAt) keptPrivate(api.ACTIONS, j);   // kept private before R35: counted now
    } catch (e) { console.error('publishing check failed', e); }
  }
}
/** Back to review: the version it was readied or sent for is no longer approved (st: approvalStory). Nothing was posted by
 *  Tubeline. R38: what to do comes first, then why (whole, or the step that ended the approval when it does not all fit). */
function unready(api, doc, j, st) {
  const P = PLATFORM_NAMES[j.platform] || SITE[j.platform], v = videoOf(doc, j.videoId), link = `#/publishing/${j.videoId}?p=${j.platform}`;
  const head = j.status === 'phone' ? 'No longer ready for your phone' : j.status === 'missed' ? 'No longer waiting to be posted' : 'Not tried again';
  const tail = j.action === 'phone' ? `Do not post version ${j.version} from your phone: it is not the version you approve now.` : `Version ${j.version} is not sent again.`;
  api.ACTIONS.patchJob(j.id, { status: 'review', confirmedAt: null, error: '', failedStep: '', processing: '', progress: 0, nextCheckAt: null, problem: '' },
    storyFit(300, `${head}: ${tail} Approve the version you want in Studio, then set this up again here. `, st), 'warn');
  const d = api.get(), j2 = jobOf(d, j.id); if (j2) api.ACTIONS.setReviewItems(j.id, reviewItems(j2, d));   // its review says why at once
  api.ACTIONS.logAudit('system', 'publish.unready', j.videoId, storyFit(400, `${P}: “${clip(j.title || v?.title || '', 80)}” went back to review. ${tail} `, st), link);
}
/** One line in a scheduled upload's log (and, for a take no longer approved, in the activity list), only when it changes. */
function scheduledNote(api, doc, j) {
  /* R38: the reason is approvalStory's (what really ended this take's approval, with its own time, then what came after), the
   * same words the review, Overview and the "Live" entry give; the line says first that it still goes public */
  const st = approvalStory(doc, j), hold = connHold(doc, j), at = atWords(j.publishAt, doc);
  const holdW = hold ? ` ${hold}, so Tubeline cannot reach YouTube to change this upload${st.words ? '' : `. It still goes public at ${at}: YouTube does that itself`}.` : '';
  if (!st.words && !holdW) return;
  const line = st.words ? storyFit(300, `This upload of version ${j.version} is still scheduled: YouTube makes it Public at ${at} unless you keep it private. `, st, holdW) : whole(holdW.trim(), 300);
  if (lastLine(j) === line) return;
  api.ACTIONS.patchJob(j.id, {}, line, 'warn');
  if (st.words) api.ACTIONS.logAudit('system', 'publish.warn', j.videoId, storyFit(400, `YouTube Shorts: “${clip(j.title || videoOf(doc, j.videoId)?.title || '', 80)}” is still scheduled to go public at ${at}, but `, st, ' Keep it private on Publishing to stop it.', lc), `#/publishing/${j.videoId}?p=youtube`);
}
/** Uploads still scheduled to go public whose take and version is no longer approved (all videos, or one), soonest first:
 *  [{jobId, videoId, label, version, publishAt, at, line}]. line: "Take A, version 2 is still scheduled to go public on YouTube at
 *  …. Taking back approval does not stop that. Keep it private?" (for Studio's Take back approval, and Needs your attention). */
export function stillGoingPublic(doc, videoId = '', now = Date.now()) {
  return (doc?.publishJobs || []).filter(j => j.platform === 'youtube' && j.status === 'scheduled' && ms(j.publishAt) > now && (!videoId || j.videoId === videoId) && (videoId || approvalGone(doc, j)))
    .sort((x, y) => ms(x.publishAt) - ms(y.publishAt)).map(j => {
      const t = takeOf(videoOf(doc, j.videoId), j.variantId), label = t?.label || '', at = atWords(j.publishAt, doc);
      return { jobId: j.id, videoId: j.videoId, label, version: j.version, publishAt: j.publishAt, at, gone: approvalGone(doc, j),
        line: `${label ? `Take ${label}, version ${j.version}` : `“${clip(j.title, 80)}”`} is still scheduled to go public on YouTube at ${at}. Taking back approval does not stop that. Keep it private?` };
    });
}
/** Review items for every job that is not sent yet (setReviewItems commits only when something changed). A job automation set up
 *  whose way out he chose himself becomes his to send first (automation never overrides a visibility he chose). */
function reviewAll(api) {
  const ids = (api.get()?.publishJobs || []).filter(j => PUB_OPEN.includes(j.status)).map(j => j.id);
  for (const id of ids) {
    const doc = api.get(), j = jobOf(doc, id); if (!j || !PUB_OPEN.includes(j.status)) continue;
    if (j.auto && ownerChose(j)) api.ACTIONS.patchJob(j.id, { auto: false }, `You chose how it goes out yourself (${ACTION_WORDS[j.action] || j.action}), so this one is yours to send: Tubeline (automation) leaves it to you.`, 'info');
    const d = api.get(), j2 = jobOf(d, id); if (j2) api.ACTIONS.setReviewItems(id, reviewItems(j2, d));
  }
}
/** A wait line in a job's log, once (not again while it is the last line). */
const waitLine = (j, text) => lastLine(j) === text ? '' : text;
function moveAll(api, now, mem = null) {
  const doc0 = api.get(); if (doc0?.mode !== 'demo') return;   // live: the owner's PC sends, never this page
  for (const id of doc0.publishJobs.map(j => j.id)) {
    let doc = api.get(), j = jobOf(doc, id); if (!j || !j.demo) continue;
    try {
      /* R38: a send this page meets on its way (uploading part-way, processing, or being checked) was interrupted by a reload or a
       * closed page: its record says so, once, with what was checked after the reload, before anything moves on */
      if (mem && ON_ITS_WAY.includes(j.status) && !mem.moving.has(j.id)) {
        mem.moving.add(j.id);
        if (interrupted(api, doc, j, now)) { doc = api.get(); j = jobOf(doc, id); if (!j) continue; }
      }
      if (j.status === 'uploading') stepUpload(api, doc, j, now, mem);
      else if (j.status === 'uncertain') stepUncertain(api, doc, j, now);
      else if (j.status === 'processing') stepProcessing(api, doc, j, now);
      else if (j.status === 'scheduled' && j.platform === 'youtube' && j.publishAt && ms(j.publishAt) <= now) {
        /* R38: the same reason as the warning before it (approvalStory), never a take-back he did not make */
        const st = approvalStory(doc, j), rel = `Released: YouTube made it Public at ${atWords(j.publishAt, doc)}, by itself (demo: no real video, so no link).`;
        api.ACTIONS.patchJob(j.id, { status: 'live', visibility: 'public', lastCheckedAt: iso(now), nextCheckAt: null }, st.words ? storyFit(300, `${rel} The release was not cancelled, so version ${j.version} went public. `, st) : rel, st.words ? 'warn' : 'ok');
      }
      else if (j.status === 'phone' && j.publishAt && ms(j.publishAt) <= now) missPhone(api, doc, j, false, now);
    } catch (e) { console.error('publishing step failed', e); }
  }
}
/** R38: a send this page meets on its way, after a reload (or a closed page opened again): one line in its record saying it was
 *  interrupted, for how long nothing was checked, and what was checked with the platform after the reload (demo: simulated).
 *  An upload met part-way carries on from the stored progress; one being processed waits for its next check (so the reload is seen,
 *  never a jump straight to done); one being checked is checked again now. Returns whether it wrote the line. */
function interrupted(api, doc, j, now) {
  const P = SITE[j.platform], yt = j.platform === 'youtube', D = j.demo ? ' (demo: simulated)' : '';
  const gapS = Number.isFinite(ms(j.lastCheckedAt)) ? Math.max(0, Math.round((now - ms(j.lastCheckedAt)) / 1000)) : NaN;
  const gap = Number.isFinite(gapS) ? `: nothing was checked for ${gapS < 60 ? `${gapS} s` : `${Math.round(gapS / 60)} min`}` : '';
  const head = 'The page was reloaded (or closed and opened again)';
  if (j.status === 'uploading') {
    if (!(j.progress > 0 && j.progress < 100) || j.action === 'phone') return false;
    api.ACTIONS.patchJob(j.id, { lastCheckedAt: iso(now) }, whole(`${head} during the upload, at ${j.progress}%${gap}. Checked with ${P} after the reload${D}: ${j.progress}% of the file had arrived, so it carries on from there and nothing is sent twice.`, 300), 'info');
    return true;
  }
  if (j.status === 'processing') {
    api.ACTIONS.patchJob(j.id, { lastCheckedAt: iso(now), nextCheckAt: nextCheck(now) }, whole(`${head} while ${P} was processing the upload${gap}. Checked with ${P} after the reload${D}: the file had arrived and ${P} is still processing it, so nothing is sent again. The next check is in 5 s.`, 300), 'info');
    return true;
  }
  if (j.status === 'uncertain') {
    api.ACTIONS.patchJob(j.id, { lastCheckedAt: iso(now) }, whole(`${head} while Tubeline was checking whether the upload arrived${gap}. It checks ${yt ? 'your channel\'s latest uploads' : 'the post\'s status'} again now, after the reload${D}; nothing is sent again meanwhile.`, 300), 'info');
    return true;
  }
  return false;
}
/** A post readied for his phone whose time came and went with nothing marked as posted: Missed. Only once its time has really
 *  passed (the simulated problem first moves the time to now, and says so). Nothing is ever posted for him. */
function missPhone(api, doc, j, sim, now = Date.now()) {
  if (!j || j.status !== 'phone' || !j.publishAt || ms(j.publishAt) > now) return;
  api.ACTIONS.patchJob(j.id, { status: 'missed', error: `The time passed with nothing posted${sim ? ' (simulated)' : ''}.` },
    `Missed${sim ? ' (simulated)' : ''}: ${atWords(j.publishAt, doc)} passed and nothing was marked as posted. Nothing is ever posted for you: post it from your phone now, or cancel it.`, 'warn');
}
function stepUpload(api, doc, j, now, mem = null) {
  const A = api.ACTIONS, yt = j.platform === 'youtube', P = SITE[j.platform];
  if (mem) mem.moving.add(j.id);   // met by this page (moveAll says it first when a reload interrupted it)
  /* before anything is sent (a new attempt): never a version he no longer approves; say what this attempt carries */
  if (!(j.progress > 0)) {
    const st = approvalStory(doc, j); if (st.words) return unready(api, doc, j, st);
    if (yt && j.failedStep === 'processing') { A.patchJob(j.id, { failedStep: '' }, `Uploading a new copy (attempt ${j.attempts}). The copy YouTube could not process stays in your YouTube Studio list${j.demo ? ' (simulated: nothing is really there)' : ''}; Tubeline does not delete it.`, 'info'); j = jobOf(api.get(), j.id); }
    if (j.action !== 'phone' && !j.problem && firstExampleUpload(doc, j)) { A.patchJob(j.id, { problem: 'drop_found' }, EXAMPLE_ARM, 'warn'); j = jobOf(api.get(), j.id); }
  }
  /* a phone job sent again after it was missed (retryJob): nothing is ever uploaded on the phone route */
  if (j.action === 'phone') return A.patchJob(j.id, { status: 'phone', processing: '', progress: 0, error: '', failedStep: '', publishAt: null }, 'Ready again for you to post from your phone. Nothing was sent to TikTok.', 'ok');
  if (!yt) { const why = actionBlock({ ...j, status: 'ready' }, 'private_post', doc);
    if (why) return A.patchJob(j.id, { status: 'failed', failedStep: 'uploading', processing: 'failed', error: clip(why, 240), lastCheckedAt: iso(now) }, `TikTok refused it before anything was posted (simulated): ${why}`, 'bad'); }
  const hold = connHold(doc, j);
  if (hold) return A.patchJob(j.id, { status: 'failed', failedStep: 'uploading', processing: 'failed', error: clip(`${hold}, so the upload stopped before the file was sent. Nothing arrived.`, 240), lastCheckedAt: iso(now) },
    `The upload stopped: ${lc(hold)}. Nothing arrived${j.demo ? ' (demo)' : ''}. Fix it in Settings, Connections, then press Try again.`, 'bad');
  const p = Math.min(100, (j.progress || 0) + UPLOAD_STEP);
  if (p < 100) return A.patchJob(j.id, { progress: p, lastCheckedAt: iso(now) }, (j.progress || 0) === 0 ? `Sending the file to ${P} (demo: simulated, sped up)` : '');
  /* the file is sent: an armed drop (set by him, or announced for the example project's first YouTube upload) loses the answer */
  const drop = j.problem === 'drop_found' || j.problem === 'drop_lost' ? j.problem : '';
  const units = (j.quotaUnits || 0) + (yt ? 1 : 0);
  if (drop) return A.patchJob(j.id, { status: 'uncertain', progress: 100, processing: '', problem: drop === 'drop_lost' ? 'reconcile_lost' : 'reconcile_found', quotaUnits: units, error: DROP_LINE, lastCheckedAt: iso(now), nextCheckAt: nextCheck(now, RECONCILE_MS) },
    `${DROP_LINE} Tubeline does not know yet whether ${P} got it, so it checks ${yt ? 'the channel\'s latest uploads' : 'the post\'s status'} before doing anything else.`, 'warn');
  const id = demoId(j);
  return A.patchJob(j.id, { status: 'processing', progress: 100, processing: 'processing', providerId: id, ...(yt ? { youtubeId: id } : {}), quotaUnits: units, lastCheckedAt: iso(now), nextCheckAt: nextCheck(now) },
    yt ? 'File sent. YouTube is processing it (demo).' : 'File sent. TikTok is processing it; processing may take a few minutes (demo).', 'info');
}
/** The example project's first YouTube upload gets the brief's labelled simulated drop, once per workspace: set (and said, in the
 *  confirm dialog and the log) when its upload starts, so it never happens unannounced; Put it back skips it. */
function firstExampleUpload(doc, j) {
  if (j.platform !== 'youtube' || j.videoId !== 'vid_d6' || !j.demo || (j.attempts || 1) !== 1 || j.reconciledAt) return false;
  /* R37: "first" means nothing of the example project was ever sent to YouTube before, whatever became of it: another take or
   * version sent (also one he set a different simulated problem on, which never got this drop), or an earlier version sent on
   * this same job before it was set up again. Before it is sent, this job's own log has no send; while its upload starts, one. */
  const tries = (x) => uploadLog(x).parts.reduce((n, p) => n + p.tries.length, 0);
  const sentBefore = (x) => !!(x.confirmedAt || x.sentAt || x.reconciledAt || x.providerId) || ON_PLATFORM.includes(x.status) || tries(x) > 0
    || (x.log || []).some(l => String(l.text).includes(DROP_LINE) || l.text === EXAMPLE_ARM);
  if ((doc.publishJobs || []).some(x => x.id !== j.id && x.videoId === 'vid_d6' && x.platform === 'youtube' && sentBefore(x))) return false;
  return tries(j) <= (PUB_OPEN.includes(j.status) ? 0 : 1) && !(j.log || []).some(l => String(l.text).includes(DROP_LINE) || l.text === EXAMPLE_ARM);
}
function stepUncertain(api, doc, j, now) {
  if (j.nextCheckAt && now < ms(j.nextCheckAt)) return;
  const A = api.ACTIONS, hold = connHold(doc, j);
  if (hold) { const w = waitLine(j, `Waiting to check whether the upload arrived: ${lc(hold)}. Nothing is sent again meanwhile.`);
    return A.patchJob(j.id, { lastCheckedAt: iso(now), nextCheckAt: nextCheck(now) }, w, 'warn'); }
  const found = j.problem !== 'reconcile_lost';
  A.reconcileJob(j.id, found, demoId(j));
  A.patchJob(j.id, { problem: '', lastCheckedAt: iso(now), nextCheckAt: found ? nextCheck(now) : null, ...(found && j.platform === 'youtube' ? { youtubeId: demoId(j) } : {}) }, '');
}
function stepProcessing(api, doc, j, now) {
  const A = api.ACTIONS, yt = j.platform === 'youtube';
  if (!j.nextCheckAt) return A.patchJob(j.id, { lastCheckedAt: iso(now), nextCheckAt: nextCheck(now) }, '');
  if (now < ms(j.nextCheckAt)) return;
  const hold = connHold(doc, j);
  if (hold) { const w = waitLine(j, `Waiting: ${lc(hold)}, so Tubeline cannot check on it. The video is not sent again.`);
    return A.patchJob(j.id, { lastCheckedAt: iso(now), nextCheckAt: nextCheck(now) }, w, 'warn'); }
  if (j.processing !== 'succeeded') {
    if (j.problem === 'processing_failed') return A.patchJob(j.id, { status: 'failed', failedStep: 'processing', processing: 'failed', problem: '', error: 'YouTube says the file could not be processed (simulated). That copy stays in your YouTube Studio list; Try again uploads a new copy.', lastCheckedAt: iso(now), nextCheckAt: null },
      `YouTube says the file could not be processed (simulated). That copy stays in your YouTube Studio list${j.demo ? ' (simulated: nothing is really there)' : ''}; Tubeline does not delete it. Try again uploads a new copy of the same take and version.`, 'bad');
    if (!yt) return A.patchJob(j.id, { status: 'live', processing: 'succeeded', lastCheckedAt: iso(now), nextCheckAt: null }, `Posted to ${j.tiktok?.nickname || j.account} as Only you (demo: no real post, so no link).`, 'ok');
    A.patchJob(j.id, { processing: 'succeeded', lastCheckedAt: iso(now) }, 'YouTube finished processing it (demo).', 'ok');
    j = jobOf(api.get(), j.id); if (!j) return;
  }
  /* R34: the cover goes on after processing, and the upload finishes, in the same step (each still has its own log line, in
   * order): the status chip never says "Processing" while every step under it already says Done */
  if (yt && !j.coverSet) {
    A.patchJob(j.id, { coverSet: true, quotaUnits: (j.quotaUnits || 0) + 50 + (j.captionFile ? 400 : 0), lastCheckedAt: iso(now) }, `Cover applied after processing${j.captionFile ? ', and the caption file added' : ''} (demo).`, 'ok');
    j = jobOf(api.get(), j.id); if (!j) return;
  }
  if (j.action === 'schedule' && j.publishAt && ms(j.publishAt) > now)
    return A.patchJob(j.id, { status: 'scheduled', visibility: 'private', lastCheckedAt: iso(now), nextCheckAt: null }, `Scheduled: Private until ${atWords(j.publishAt, doc)}, then YouTube makes it Public by itself (demo: no real video, so no link).`, 'ok');
  if (j.action === 'schedule') return A.patchJob(j.id, { status: 'live', visibility: 'public', lastCheckedAt: iso(now), nextCheckAt: null }, 'The release time had already passed, so YouTube made it Public at once (demo: no real video, so no link).', 'ok');
  if (j.action === 'publish') return A.patchJob(j.id, { status: 'live', visibility: 'public', lastCheckedAt: iso(now), nextCheckAt: null }, 'Live: Public on YouTube (demo: no real video, so no link).', 'ok');
  return A.patchJob(j.id, { status: 'private_done', visibility: 'private', lastCheckedAt: iso(now), nextCheckAt: null }, 'Done: uploaded as Private. Only you can see it, in YouTube Studio (demo: no real video, so no link).', 'ok');
}

/* ---------- automation (Settings > Automation) ---------- */
const autoStaged = (j) => !!j.auto || (j.log || []).some(l => l.text.startsWith(AUTO_MARK));
/** When automation was on but not running, from the activity list: [{kind: 'paused'|'stopped', from, to}] (ms; to = Infinity while
 *  it lasts). Paused: Pause → Resume (or off / on). Stopped (YouTube connected to another channel than the one it was turned on
 *  for): the engine's "stopped" entry → its "runs again" entry (or off / on). A stretch whose end was never written while the
 *  state says it is over is left out (the engine writes the end on its next run). */
export function autoGaps(doc) {
  const out = [], open = { paused: null, stopped: null }, a = doc?.automation || {};
  const start = (k, t) => { if (open[k] == null) open[k] = t; };
  const end = (k, t) => { if (open[k] != null) { out.push({ kind: k, from: open[k], to: t }); open[k] = null; } };
  for (const e of doc?.audit || []) {
    const t = ms(e.at); if (!Number.isFinite(t)) continue;
    if (e.action === 'automation.pause') start('paused', t);
    else if (e.action === 'automation.resume') end('paused', t);
    else if (e.action === 'automation.off' || e.action === 'automation.on') { end('paused', t); end('stopped', t); }
    else if (e.action === 'automation.wait' && String(e.detail || '').startsWith(STOP_HEAD)) start('stopped', t);
    else if (e.action === 'automation.wait' && String(e.detail || '').startsWith(STOP_END)) end('stopped', t);
    else if (ranAgain(e)) end('stopped', t);
  }
  if (a.enabled && a.paused && open.paused == null && Number.isFinite(ms(a.pausedAt))) open.paused = ms(a.pausedAt);
  const yc = doc?.connections?.youtube || {}, stoppedNow = !!a.enabled && !a.paused && !!a.channelId && !!yc.channelId && a.channelId !== yc.channelId;
  if (open.paused != null && a.enabled && a.paused) out.push({ kind: 'paused', from: open.paused, to: Infinity });
  if (open.stopped != null && (stoppedNow || (a.enabled && a.paused))) out.push({ kind: 'stopped', from: open.stopped, to: Infinity });
  return out;
}
/** Is a stop written in the activity list still open (no "runs again" after it)? */
function stopOpen(doc) {
  let on = false;
  for (const e of doc?.audit || []) {
    if (e.action === 'automation.off' || e.action === 'automation.on') on = false;
    else if (e.action === 'automation.wait' && String(e.detail || '').startsWith(STOP_HEAD)) on = true;
    else if (e.action === 'automation.wait' && String(e.detail || '').startsWith(STOP_END)) on = false;
    else if (ranAgain(e)) on = false;
  }
  return on;
}
/* automation staged or sent something: it was running then (ends a stop written before R35, which had no "runs again" entry) */
const ranAgain = (e) => e.actor === 'system' && (e.action === 'automation.stage' || (e.action === 'publish.confirm' && /^Automation: /.test(String(e.detail || ''))));
/** The stretch (paused or stopped) the video's approval fell in, or null. Such a take stays his to send (R35). */
export function approvedInGap(doc, v) {
  const t = ms(v?.approvedAt); if (!Number.isFinite(t)) return null;
  return autoGaps(doc).find(g => t >= g.from && t < g.to) || null;
}
/** Automation may set up this approved video's YouTube upload: meant for YouTube, approved after automation was turned on, and
 *  not while it was paused or stopped. */
function mayStage(doc, v, since = ms(doc?.automation?.optedInAt)) {
  return !!approvedOf(v) && (v.platforms || []).includes('youtube') && ms(v.approvedAt) >= since && !approvedInGap(doc, v);
}
/** The review he opened himself for a take automation should send (see automationTick 1b), or null. */
function takeOver(doc, v, since = ms(doc?.automation?.optedInAt)) {
  if (!mayStage(doc, v, since)) return null;
  const t = approvedOf(v), js = (doc.publishJobs || []).filter(j => j.videoId === v.id && j.platform === 'youtube');
  if (js.length !== 1) return null;
  const j = js[0];
  if (j.auto || !PUB_OPEN.includes(j.status) || j.action || j.variantId !== t.id || j.version !== t.version || !(ms(j.createdAt) >= ms(v.approvedAt))) return null;
  /* anything he did on it (a field changed, an item marked as fine, a source added, a way out chosen) makes it his */
  if ((j.log || []).some(l => /^(You |Marked as fine)/.test(String(l.text)) || AUTO_CHOSE_RE.test(String(l.text)) || String(l.text).startsWith(AUTO_MARK))) return null;
  return j;
}
/** Whether automation, on and running, may still pick up this approved video's YouTube upload by itself: the engine's own rules
 *  (approved after it was turned on and not while it was paused or stopped; no YouTube job yet, or one automation has or takes
 *  over on its next run). For Studio, Overview, Settings and Publishing, so they say what the engine does. */
export function autoMayPick(doc, v) { return !!v && automationPlanFor(doc, v.id).picks; }
/** '' or why automation leaves this approved take to him because he approved it while automation was paused or stopped
 *  (automationPlanFor's own words). */
export function autoGapWords(doc, v) {
  const p = v ? automationPlanFor(doc, v.id) : null;
  return p && ['approved_paused', 'approved_stopped'].includes(p.code) ? p.words : '';
}
/** The first words of the line a review of such a take gets in its record (automationTick 1c; automationPlanFor's log). */
const GAP_HEAD = 'Automation leaves this one to you: you approved';
/** R37: the gap a review's own record says the approved take was approved in: the 1c line for this take and version, written
 *  after this approval (a later approval of it is a new decision). Kept as the record, so the reason never changes because the
 *  activity list moved on. null when the record has no such line. */
function gapFromLog(j, v, T) {
  if (!j || !T || j.variantId !== T.id || j.version !== T.version) return null;
  const head = `${GAP_HEAD} take ${T.label}, version ${T.version} while automation was `, since = ms(v?.approvedAt);
  const l = [...(j.log || [])].reverse().find(x => String(x.text || '').startsWith(head)); if (!l || !(ms(l.at) >= since)) return null;
  const paused = String(l.text).slice(head.length).startsWith('paused');
  return { kind: paused ? 'paused' : 'stopped', from: since, to: paused ? since + 1 : Infinity, fromLog: true };
}
/* store.setPublishFields writes field keys ("You changed madeForKids"): said in words, as the review screen says them */
const FIELD_WORDS = { title: 'the title', description: 'the description', captionFile: 'the caption file', visibility: 'who can see it', publishAt: 'the time', tz: 'the time zone', action: 'how it goes out', 'TikTok settings': 'the TikTok settings' };
const QUESTION_WORDS = Object.fromEntries(STANDING);
/** What he did on a review, from its log line, in plain words: "you answered “Made for kids”", "you changed the title", "you
 *  marked an item as fine", "you added a source". Never a field's key. */
function didWords(j, text) {
  const t = String(text || ''), m = /^You changed (.+?)\.?$/.exec(t);
  if (m) {
    const ks = m[1].split(', '), qs = ks.filter(k => QUESTION_WORDS[k]).map(k => `“${QUESTION_WORDS[k]}”`);
    const fs = ks.filter(k => !QUESTION_WORDS[k]).map(k => k === 'description' && j?.platform === 'tiktok' ? 'the caption' : FIELD_WORDS[k] || 'a setting');
    return [qs.length ? `you answered ${and(qs)}` : '', fs.length ? `you changed ${and([...new Set(fs)])}` : ''].filter(Boolean).join(' and ');
  }
  if (/^You added a source/.test(t)) return 'you added a source for a line';
  if (/^Marked as fine/.test(t)) return 'you marked an item as fine';
  if (/^You chose how it goes out/.test(t)) return 'you chose how it goes out';
  return 'you changed it';
}
/* ---------- R39: an "Ask me first" rule lifted, said in the record of each upload it held ---------- */
const RULE_NAME = Object.freeze({ firstOnPlatform: 'the first upload to a platform', anyLookAt: 'any take with a “Look at this” check' });
/** The first words of the line a job's log gets when he switches off an "Ask me first" rule that held it. */
export const LIFT_HEAD = 'You switched off your “Ask me first” rule for';
const FIRST_DONE_HEAD = 'Your “Ask me first” rule for the first upload covers only automation\'s first YouTube Shorts upload';
/** The line for an upload of automation's that the rule `k` held, once he switched it off: who did it, and what automation then
 *  does with it, from the engine's own decision read as it runs (runningDoc): it uploads it, or what it still waits for. */
function liftWords(doc, j, k, byOwner, now = Date.now()) {
  const st = runState(doc).state, rd = runningDoc(doc, now, j.videoId), rp = automationPlanFor(rd, j.videoId, { now }), other = askRuleOf(jobOf(rd, j.id) || j, rd);
  const head = `${byOwner ? LIFT_HEAD : 'Your “Ask me first” rule was switched off for'} ${RULE_NAME[k]} in Settings, Automation, so Tubeline (automation) no longer waits for you to send this one.`;
  const lead = st === 'on' ? 'On its next run, it' : st === 'paused' ? 'When you resume automation, it' : 'When automation is on, it';
  const then = rp.jobId !== j.id ? ''
    : rp.sends ? `${lead} ${sendClause(doc, 'it', null)}.`
    : other ? `Your “Ask me first” rule for ${RULE_NAME[other]} still holds it for you.`
    : rp.code === 'needs_you' ? `It still waits for you: ${needWords(rp.items.length)} in this review${rp.thenSends ? `; then it ${sendClause(doc, 'it', null)}` : ''}.`
    : rp.code === 'no_window' ? 'It still waits for a free posting window.' : '';
  return fit(300, `${head} ${then}`.trim(), head);
}
/** Each upload in `held` ([jobId, rule]) that its rule no longer holds, now that he switched it off: its log says so, once. */
function askLifted(store, held, byOwner, now = Date.now()) {
  for (const [id, k] of held) {
    const d = store.get(), j = jobOf(d, id);
    if (!j || !PUB_OPEN.includes(j.status) || d.automation?.askBefore?.[k] !== false || askRuleOf(j, d) === k) continue;
    store.ACTIONS.patchJob(id, {}, liftWords(d, j, k, byOwner, now), 'info');
  }
}
/** '' or the line for an upload the first-upload rule held, now that automation's first YouTube Shorts upload went out (the rule
 *  is still on, and covers only that first one): written by the engine once, before it acts on the upload. */
function firstDoneLine(doc, j) {
  if (!doc?.automation?.askBefore?.firstOnPlatform || !autoFirstDone(doc) || askRuleOf(j, doc) === 'firstOnPlatform') return '';
  const texts = (j.log || []).map(l => String(l.text || '')), low = ASK_FIRST.toLowerCase();
  let at = -1; texts.forEach((t, i) => { if (t.toLowerCase().includes(low) || /“Ask me first” rule for the first upload is on/.test(t)) at = i; });
  if (at < 0 || texts.slice(at + 1).some(t => t.startsWith(FIRST_DONE_HEAD) || t.startsWith(LIFT_HEAD))) return '';
  const first = (doc.publishJobs || []).filter(x => x.platform === 'youtube' && x.confirmedAt && x.status !== 'cancelled' && autoStaged(x)).sort((x, y) => ms(x.confirmedAt) - ms(y.confirmedAt))[0];
  const fv = first ? videoOf(doc, first.videoId) : null, ft = fv ? takeOf(fv, first.variantId) : null;
  return fit(300, `${FIRST_DONE_HEAD}, and that one went out (${ft ? `take ${ft.label}, version ${first.version} of “${inner(clip(fv.title, 80))}”` : 'an earlier upload'}), so Tubeline (automation) no longer waits for you to send this one.`,
    `${FIRST_DONE_HEAD}, and that one went out, so Tubeline (automation) no longer waits for you to send this one.`);
}
/** One run of the hands-off rules (demo; in the live workspace the PC runs them). When automation is on and not paused: every
 *  take approved since the owner opted in, for a video meant for YouTube with no YouTube job yet, is staged; a staged job whose
 *  review has nothing of his open (and no "ask before" rule needs him) gets how it goes out chosen (Schedule: Private, public at
 *  the next free posting window, in his time zone) and is sent, at most perWeek a week and maxPerRun per run. How it goes out
 *  and its release time are the only things automation answers, and only on a job it set up whose way out he did not choose.
 *  Never publishes right away, never posts to TikTok, never approves, never answers for him, never follows a change of channel.
 *  Anything that needs him is left as it is, with one log line saying why. "Last run" (automation.lastRunAt) is stamped on the
 *  first run after he turns it on or resumes it, whenever it staged or sent something, and at least every 30 s while it is on.
 *  Returns {staged: [jobIds], sent: [jobIds]}. */
export function automationTick(store, now = Date.now(), mem = autoMem) {
  const out = { staged: [], sent: [] }, doc = store.get(), a = doc?.automation, A = store.ACTIONS;
  const state = !a?.enabled ? 'off' : a.paused ? 'paused' : `on ${a.optedInAt || ''}`, fresh = mem.state !== state; mem.state = state;
  if (!a?.enabled || a.paused || doc.mode !== 'demo') return out;
  const yc = doc.connections.youtube;
  /* locked rule: a change of channel needs the owner */
  if (a.channelId && yc.channelId && a.channelId !== yc.channelId) {
    const line = `${STOP_HEAD}: it was turned on for another channel, and YouTube is now connected to ${yc.account || 'another channel'}. A change of channel needs you.`;
    if (mem.channelStop !== line) { mem.channelStop = line; A.logAudit('system', 'automation.wait', 'workspace', line, '#/settings/automation'); }
    return out;
  }
  mem.channelStop = '';
  /* the end of a stop is written down too, so a take approved while it was stopped is known as that later (R35) */
  if (stopOpen(doc)) A.logAudit('system', 'automation.wait', 'workspace', `${STOP_END}: YouTube is connected again to ${yc.account || 'the channel'}, the channel you turned it on for. Takes you approved while it was stopped stay yours to send.`, '#/settings/automation');
  /* R36: every decision below is automationPlanFor's, the answer every screen shows, so the words and the behaviour are one */
  /* 1. stage takes approved while automation was on and running (R35: not one approved while it was paused or stopped), and
   *    1b. take over a review he opened himself before automation's next run, which he has not changed (plan.takeOver) */
  for (const v of [...store.get().videos]) {
    const plan = automationPlanFor(store.get(), v.id, { now }); if (!plan.stage) continue;
    const t = approvedOf(v), link = `#/publishing/${v.id}?p=youtube`;
    if (!plan.takeOver) {
      const id = A.stagePublish(v.id, 'youtube', 'system'); if (!id) continue;
      A.patchJob(id, { auto: true }, `${AUTO_MARK}. It is scheduled privately into your next free posting window once nothing here needs you.`, 'info');
      A.logAudit('system', 'automation.stage', v.id, `Tubeline (automation): set up the YouTube Shorts review for “${clip(v.title, 120)}” (take ${t.label}, version ${t.version})`, link);
      const d = store.get(), j = jobOf(d, id); if (j) A.setReviewItems(id, reviewItems(j, d));
      out.staged.push(id); continue;
    }
    const j = plan.takeOver;
    A.patchJob(j.id, { auto: true }, fit(300, `${AUTO_MARK} from the review you opened: you approved take ${t.label}, version ${t.version} while automation was on, so it is scheduled privately into your next free posting window once nothing here needs you. To send it yourself, choose how it goes out.`), 'info');
    A.logAudit('system', 'automation.stage', v.id, `Tubeline (automation): takes the YouTube Shorts upload of “${clip(v.title, 120)}” (take ${t.label}, version ${t.version}), which you approved while it was on. You opened its review first; that does not make it yours.`, link);
    /* his standing answers fill only what is not answered, as for an upload automation set up itself (store.js standingFill) */
    const s = store.get().automation?.standing || {}, j1 = jobOf(store.get(), j.id), set = STANDING.filter(([k]) => j1[k] == null && typeof s[k] === 'boolean');
    if (set.length) {
      const words = set.map(([k, w]) => `${w}: ${s[k] ? 'Yes' : 'No'}`).join('; ');
      A.patchJob(j.id, Object.fromEntries(set.map(([k]) => [k, s[k]])), `Answered from your standing answers in Settings, Automation (you chose them there): ${words}.`, 'info');
      A.logAudit('system', 'automation.answers', v.id, `Tubeline (automation) used your standing answers for "${v.title}": ${words}`, link);
    }
    const d2 = store.get(), j2 = jobOf(d2, j.id); if (j2) A.setReviewItems(j.id, reviewItems(j2, d2));
    out.staged.push(j.id);
  }
  /* 1c. R35: the review of a take he approved while automation was paused or stopped says, once, in its own record, that it
   *     stays his and why: the plan's own words */
  for (const j of [...store.get().publishJobs]) {
    if (j.platform !== 'youtube' || j.auto || !PUB_OPEN.includes(j.status) || (j.log || []).some(l => String(l.text).startsWith(GAP_HEAD))) continue;
    const d = store.get(), t = approvedOf(videoOf(d, j.videoId));
    if (!t || j.variantId !== t.id || j.version !== t.version) continue;
    const plan = automationPlanFor(d, j.videoId, { now });
    if (['approved_paused', 'approved_stopped'].includes(plan.code) && plan.log) A.patchJob(j.id, {}, plan.log, 'info');
  }
  /* 2. choose how it goes out and send what nothing of his holds back; else one line saying what it waits for */
  for (const id of store.get().publishJobs.filter(j => j.auto && j.platform === 'youtube' && PUB_OPEN.includes(j.status)).map(j => j.id)) {
    const d0 = store.get(), j0 = jobOf(d0, id); if (!j0 || !j0.auto) continue;
    /* R39: the first-upload rule that held it no longer applies (automation's first upload went out): said in its record first */
    { const fl = firstDoneLine(d0, j0); if (fl) A.patchJob(j0.id, {}, fl, 'info'); }
    const d = store.get(), j = jobOf(d, id);
    const wait = (text) => { const w = waitLine(j, text); if (w) A.patchJob(j.id, {}, w, 'warn'); };
    const plan = automationPlanFor(d, j.videoId, { now, sentThisRun: out.sent.length });
    if (plan.jobId !== j.id) continue;   // not the upload automation acts on for this video
    if (plan.code === 'per_run') break;
    if (!plan.sends) { if (plan.log) wait(plan.log); continue; }
    const at = plan.at;
    /* chosen before the job can be ready, so "Review complete: ready to send" comes after who can see it is decided */
    /* R35: whole sentences, each entry complete: the choice, then (its own entry) the sooner windows it passed over */
    A.patchJob(j.id, { publishAt: at, tz: tzOf(d), action: 'schedule' }, `${AUTO_CHOSE} Private now, then YouTube makes it public at ${atWords(at, d)}, your next free posting window.`, 'info');
    const sk = skipWords(plan.plan, d); if (sk) A.patchJob(j.id, {}, sk, 'info');
    { const d2 = store.get(), j2 = jobOf(d2, j.id); if (j2) A.setReviewItems(j.id, reviewItems(j2, d2)); }
    /* the send entry names the time automation picked (guardActions' confirmSend), right the first time */
    const err = A.confirmSend(j.id, 'schedule', 'system', { auto: true });
    if (err) wait(`Waiting: ${clip(err, 200)}`);
    else out.sent.push(j.id);
  }
  if (fresh || out.staged.length || out.sent.length || now - mem.ranAt >= HEARTBEAT_MS) { mem.ranAt = now; A.automationRan(); }
  return out;
}

/* ---------- posting windows, in the owner's time zone ---------- */
const partsMemo = new Map();
function zoneParts(t, zone) {
  let f = partsMemo.get(zone);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }); partsMemo.set(zone, f); }
  const o = {}; for (const p of f.formatToParts(new Date(t))) if (p.type !== 'literal') o[p.type] = Number(p.value);
  return { y: o.year, m: o.month, d: o.day, h: o.hour % 24, mi: o.minute, s: o.second };
}
/** The instant (ms) of a wall-clock time in a time zone. */
function zoned(y, m, d, h, zone) {
  const guess = Date.UTC(y, m - 1, d, h), off = (t) => { const p = zoneParts(t, zone); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - t; };
  let t = guess - off(guess); const o2 = off(t); if (guess - o2 !== t) t = guess - o2; return t;
}
/** Monday 00:00 of the week t falls in, in the zone, as a day number (for "at most perWeek a week"). */
const weekKey = (t, zone) => { const p = zoneParts(t, zone), day = Date.UTC(p.y, p.m - 1, p.d) / 864e5, wd = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); return day - ((wd + 6) % 7); };
/** When YouTube Shorts go (or went) public: [{t (ms), counts}]. counts: it counts toward "at most perWeek a week": every upload
 *  scheduled, released, or on its way to a release (whoever set it up, you or automation), and the demo's own records; a time
 *  you picked on a review not sent yet only keeps its hour free (counts false). Private uploads never go public, so never count. */
function releases(doc, exceptId = '') {
  /* how (R37): 'out' (on YouTube: scheduled or released), 'going' (being sent now) or 'checking' (sent, Tubeline is checking
   * whether it arrived): either holds its time, but nothing is on YouTube yet; 'picked' (a time picked on a review not sent yet) */
  const out = [], jobs = doc?.publishJobs || [], push = (t, counts, title, how = 'out') => { if (Number.isFinite(t)) out.push({ t, counts, title: String(title || ''), how }); };
  for (const j of jobs) {
    if (j.platform !== 'youtube' || j.id === exceptId) continue;
    const ti = j.title || videoOf(doc, j.videoId)?.title || '';
    if (j.status === 'scheduled') push(ms(j.publishAt), true, ti);
    else if (j.status === 'live') push(ms(j.action === 'schedule' && j.publishAt ? j.publishAt : j.doneAt || j.publishAt), true, ti);
    else if (ON_ITS_WAY.includes(j.status) && j.action === 'schedule') push(ms(j.publishAt), true, ti, j.status === 'uncertain' ? 'checking' : 'going');
    else if (ON_ITS_WAY.includes(j.status) && j.action === 'publish') push(ms(j.sentAt || j.confirmedAt), true, ti, j.status === 'uncertain' ? 'checking' : 'going');
    else if (PUB_OPEN.includes(j.status) && j.action === 'schedule' && ms(j.publishAt) > Date.now()) push(ms(j.publishAt), false, ti, 'picked');
  }
  /* records from before publishing jobs (no job at all): as Overview's "Uploads this week" counts them */
  for (const v of doc?.videos || []) {
    if (jobs.some(j => j.videoId === v.id)) continue;
    if (v.stage === 'scheduled') push(ms(v.scheduledFor), true, v.title); else if (v.stage === 'published') push(ms(v.publishedAt), true, v.title);
  }
  return out;
}
/* ---------- R37: a change of time zone moves what the posting windows mean ----------
 * Windows are clock times in his time zone ({day, hour}, no zone of their own). When he changes his time zone, "Tuesdays at
 * 5:00 PM" means 5:00 PM in the new zone from then on, and an upload already scheduled keeps its moment (it only shows in the
 * new zone). The engine says so once in the activity list, when it sees the change while automation is on (the entry's target
 * keeps the two zones: "zone:<from>><to>"), and automationStatus lists it as a rule until he sets the windows again. */
const DAY_WORDS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const hourWords = (h) => `${((Number(h) + 11) % 12) + 1}:00 ${Number(h) < 12 ? 'AM' : 'PM'}`;
const zoneName = (z) => ZONE_NAMES[z] || String(z || '').replace(/_/g, ' ');
const ZONE_HEAD = 'Tubeline (automation): your time zone changed';
/** "Tuesday 10:00 PM": an instant's weekday and time in a zone. */
function dayTimeIn(t, zone) {
  const o = {}; for (const p of new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'long', hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }).formatToParts(new Date(t))) o[p.type] = p.value;
  return `${o.weekday} ${o.hour}:${o.minute} ${String(o.dayPeriod || '').toUpperCase()}`.trim();
}
/** One window in both zones: "Tuesdays at 5:00 PM is now 5:00 PM UK (London) time (before: 5:00 PM US Eastern (New York) time,
 *  which is Tuesday 10:00 PM UK (London) time)". */
function windowBoth(w, from, to, now = Date.now()) {
  const p = zoneParts(now, from), base = new Date(Date.UTC(p.y, p.m - 1, p.d)), add = (w.day - base.getUTCDay() + 7) % 7;
  const d = new Date(Date.UTC(p.y, p.m - 1, p.d + add)), t = zoned(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), w.hour, from);
  const T = zoneName(to);
  return `${DAY_WORDS[w.day]}s at ${hourWords(w.hour)} is now ${hourWords(w.hour)} ${T} time (before: ${hourWords(w.hour)} ${zoneName(from)} time, which is ${dayTimeIn(t, to)} ${T} time)`;
}
function zoneChangeWords(doc, from, to) {
  const ws = [...(doc?.automation?.windows || [])].sort((x, y) => x.day - y.day || x.hour - y.hour), F = zoneName(from), T = zoneName(to);
  const ex = ws.length ? `: ${windowBoth(ws[0], from, to)}` : '';
  return whole(`${ZONE_HEAD} from ${F} to ${T}, so your posting windows now mean ${T} time${ex}. Uploads already scheduled keep their moment. To keep the old times, change the windows in Settings, Automation.`, 400);
}
/** Watch the time zone (every second, while the page is open): a change while automation is on with posting windows is written
 *  to the activity list once, with both zones. */
function zoneWatch(api, mem) {
  const doc = api.get(), z = tzOf(doc), was = mem.zone; mem.zone = z;
  if (!was || was === z) return;
  const a = doc?.automation || {}; if (!a.enabled || !(a.windows || []).length) return;
  api.ACTIONS.logAudit('system', 'automation.zone', `zone:${was}>${z}`.slice(0, 80), zoneChangeWords(doc, was, z), '#/settings/automation');
}
/** The rule a change of time zone leaves while the windows were not set again since: '' otherwise. */
export function zoneNote(doc) {
  const au = doc?.audit || [], a = doc?.automation || {}; if (!a.enabled || !(a.windows || []).length) return '';
  let k = -1; for (let i = au.length - 1; i >= 0; i--) if (au[i].action === 'automation.zone') { k = i; break; }
  if (k < 0) return '';
  const m = /^zone:(.+)>(.+)$/.exec(au[k].target || ''); if (!m || m[2] !== tzOf(doc)) return '';
  if (au.slice(k + 1).some(e => e.action === 'automation.on' || (e.action === 'automation.update' && /^Changed automation: .*\bwindows\b/.test(e.detail || '')))) return '';
  const ws = [...a.windows].sort((x, y) => x.day - y.day || x.hour - y.hour);
  return whole(`Your posting windows are clock times in ${zoneName(m[2])} time since you changed your time zone from ${zoneName(m[1])} (${when(au[k].at, doc)}).${ws.length ? ` ${cap(windowBoth(ws[0], m[1], m[2]))}.` : ''} Uploads already scheduled keep their moment. To keep the old times, change the windows in Settings, Automation.`, 600);
}

/** What automation's weekly cap counts, in one sentence. */
export function capWords(doc) {
  const n = Number(doc?.automation?.perWeek) || 0;
  if (!n) return 'Automation is set to 0 uploads a week, so it schedules nothing.';
  return `At most ${n} ${n === 1 ? 'Short goes' : 'Shorts go'} public on YouTube in a week (Monday to Sunday, ${zoneWords(doc)} time). Every Short already scheduled or published that week counts, whether you or automation set it up.`;
}
/** The next free automation window after `after` (ISO; default now + 15 minutes, time to upload and process), as an ISO time,
 *  or null. Windows are {day 0-6 (0 = Sunday), hour 0-23} in the owner's time zone (doc.profile.timezone). A window is free when
 *  no YouTube Short goes public within the hour around it, and its week (Monday to Sunday, his zone) has fewer than perWeek Shorts
 *  going public, counting every one scheduled or published that week, by him or by automation (capWords). exceptId: the job
 *  being scheduled (its own old time does not count). Looks 3 weeks ahead. windowPlan says why sooner windows were skipped. */
export function nextWindow(doc, after, exceptId = '') { return windowPlan(doc, after, exceptId).at; }
/** The next free automation window and the reasons sooner ones were passed over: {at (ISO or null), skipped: [{at, why}] (windows
 *  still to come that were not free, soonest first, at most 12), why (when at is null: why there is none)}. A window less than
 *  15 minutes away is skipped because Tubeline leaves that long to upload and process it (LEAD_MS). */
export function windowPlan(doc, after, exceptId = '') {
  const out = { at: null, skipped: [], why: '' }, a = doc?.automation;
  if (!a || !a.windows?.length) { out.why = 'no posting window is set'; return out; }
  if (!(a.perWeek > 0)) { out.why = 'uploads a week is set to 0'; return out; }
  const zone = tzOf(doc), from = after ? ms(after) : Date.now() + LEAD_MS; if (!Number.isFinite(from)) { out.why = 'the time to start from could not be read'; return out; }
  const soon = from - LEAD_MS, rel = releases(doc, exceptId);
  const perWeek = new Map(), goingWeek = new Map();
  for (const r of rel) if (r.counts) { const k = weekKey(r.t, zone); perWeek.set(k, (perWeek.get(k) || 0) + 1); if (r.how === 'going' || r.how === 'checking') goingWeek.set(k, (goingWeek.get(k) || 0) + 1); }
  const skip = (t, why) => { if (out.skipped.length < 12) out.skipped.push({ at: iso(t), why }); };
  const p0 = zoneParts(soon, zone), wins = [...a.windows].sort((x, y) => x.hour - y.hour);
  for (let dd = 0; dd <= 22; dd++) {
    const day = new Date(Date.UTC(p0.y, p0.m - 1, p0.d + dd)), wd = day.getUTCDay();
    for (const w of wins) {
      if (w.day !== wd) continue;
      const t = zoned(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), w.hour, zone);
      if (t <= soon || t - soon > 21 * 864e5 + LEAD_MS) continue;   // gone, or past the 3 weeks looked at
      if (t <= from) { skip(t, SOON_WHY); continue; }
      const near = rel.find(r => Math.abs(r.t - t) < NEAR_MS);
      if (near) { skip(t, nearWords(near, t, doc)); continue; }
      const wk = weekKey(t, zone), n = perWeek.get(wk) || 0, g = goingWeek.get(wk) || 0;
      if (n >= a.perWeek) { skip(t, g ? `${n} ${n === 1 ? 'Short is' : 'Shorts are'} set to go public that week (${g === n ? (n === 1 ? 'it is' : 'they are') : `${g} of them ${g === 1 ? 'is' : 'are'}`} not on YouTube yet), and you allow ${a.perWeek} a week`
        : `${n} ${n === 1 ? 'Short already goes' : 'Shorts already go'} public that week, and you allow ${a.perWeek} a week`); continue; }
      out.at = iso(t); return out;
    }
  }
  out.why = 'no posting window is free in the next 3 weeks'; return out;
}
/* R40: two Shorts going public within this long of each other are "close": automation never picks such a window, and a time he
 * picks himself that close is a "Look at this" on its review (releaseNear) */
const NEAR_MS = 3600e3;
/** Which Short already holds the hour around t, said as it is (R37: one being sent is not on YouTube yet, and a time picked on a
 *  review not sent is only picked), in his words: the reason automation skipped that window, and the review's note when he picks
 *  that time himself. n: how much of the title to quote. */
function nearWords(near, t, doc, n = 100) {
  const who = near.title ? `“${clip(near.title, n)}”` : 'another Short', same = near.t === t, at2 = when(iso(near.t), doc);
  return near.how === 'going' ? (same ? `${who} is being sent now, set to go public then once it arrives` : `${who} is being sent now, set to go public within an hour of it, at ${at2}, once it arrives`)
    : near.how === 'checking' ? (same ? `${who} was sent and Tubeline is checking whether it arrived; if it did, it goes public then` : `${who} was sent and Tubeline is checking whether it arrived; if it did, it goes public within an hour of it, at ${at2}`)
    : near.how === 'picked' ? (same ? `you picked that time for ${who} on its review, not sent yet` : `you picked ${at2} for ${who} on its review, not sent yet, within an hour of it`)
    : same ? `${who} already goes public then` : `${who} goes public within an hour of it, at ${at2}`;
}
/** R40: a release time he picked himself (YouTube, Schedule, a time still to come) within an hour of another Short going public,
 *  the rule automation keeps for its own windows (windowPlan): {at (ISO), near, words (one whole sentence, at most n characters)}, or
 *  null. Automation skipped such windows, but a time he picked that close was sent with no word about it. */
export function releaseNear(job, doc, n = 300) {
  if (!job || job.platform !== 'youtube' || job.action !== 'schedule' || !(ms(job.publishAt) > Date.now())) return null;
  const t = ms(job.publishAt), near = releases(doc, job.id).filter(r => Math.abs(r.t - t) < NEAR_MS).sort((x, y) => Math.abs(x.t - t) - Math.abs(y.t - t))[0];
  if (!near) return null;
  const say = (k) => `The release time you picked, ${atWords(job.publishAt, doc)}, is close to another Short: ${nearWords(near, t, doc, k)}.`;
  return { at: iso(t), near, words: fit(n, say(100), say(60), say(30), say(12)) };
}
/** R40: the rule automation keeps for its own posting windows, said beside a time he picked that breaks it (never a YouTube rule). */
export const NEAR_RULE = 'Tubeline (automation) never picks a time within an hour of another Short going public.';
/** Why sooner windows were passed over, as one whole sentence of at most n characters ("It skipped …: …."), or ''. Two named
 *  with their reasons when that fits, else one, else only how many: never cut off (R35: "and Tue, Dec…"). */
function skipWords(plan, doc, n = 300) {
  const s = plan?.skipped || []; if (!s.length) return '';
  const say = (k) => {
    const named = s.slice(0, k).map(x => `${when(x.at, doc)}: ${x.why}`), more = s.length - named.length;
    const rest = more > 0 ? `${k ? `${more} more` : `${more} sooner`} ${more === 1 ? 'window that was' : 'windows that were'} not free` : '';
    return `It skipped ${[...named, rest].filter(Boolean).join('; and ')}.`;
  };
  return [2, 1, 0].map(say).find(x => x.length <= n) || '';
}
/** Automation's next free posting window in one sentence, with why any sooner window was skipped:
 *  "Next free posting window: Tue, Dec 8, 8:00 AM, US Central (Chicago) time. It skipped Mon, Dec 7, 10:00 PM: less than 15 minutes away …" */
export function nextWindowWords(doc, now = Date.now()) {
  const p = windowPlan(doc, iso(now + LEAD_MS));
  if (!p.at) return `No free posting window: ${p.why}.`;
  const head = `Next free posting window: ${atWords(p.at, doc)}.`, sk = skipWords(p, doc, 400 - head.length - 1);
  return sk ? `${head} ${sk}` : head;
}
/** What pausing leaves scheduled: {n, line, jobs: [{jobId, videoId, title, publishAt, at, auto}]}. Each can be kept private
 *  (store.cancelJob). "2 uploads are already scheduled on YouTube and will still go public at their times unless you cancel them". */
export function pauseWords(doc, now = Date.now()) {
  const jobs = (doc?.publishJobs || []).filter(j => j.platform === 'youtube' && j.status === 'scheduled' && ms(j.publishAt) > now)
    .sort((x, y) => ms(x.publishAt) - ms(y.publishAt))
    .map(j => ({ jobId: j.id, videoId: j.videoId, title: j.title || videoOf(doc, j.videoId)?.title || '', publishAt: j.publishAt, at: atWords(j.publishAt, doc), auto: autoStaged(j), demo: j.demo }));
  const n = jobs.length, sending = sendingRows(doc, now), g = sending.length;
  /* R37: an upload still being sent is not scheduled yet, but pausing does not stop it: said apart, never "nothing will go public" */
  const gl = g ? `${n ? ` ${g === 1 ? '1 more upload is' : `${g} more uploads are`}` : `${g === 1 ? '1 upload is' : `${g} uploads are`}`} ${sending.some(r => r.status === 'uncertain') ? `on ${g === 1 ? 'its' : 'their'} way` : 'being sent now'}${goingDemo(sending)}; pausing does not stop ${g === 1 ? 'it' : 'them'}: ${sending.map(r => goingRow(r, [])).join('; ')}.` : '';
  const line = n ? `${n === 1 ? '1 upload is' : `${n} uploads are`} already scheduled on YouTube and will still go public at ${n === 1 ? 'its time' : 'their times'} unless you cancel ${n === 1 ? 'it' : 'them'}.${gl}`
    : g ? `Nothing is scheduled on YouTube yet. ${gl.trim()}` : 'Nothing is scheduled on YouTube, so nothing will go public on its own.';
  return { n, line, jobs, sending };
}

/* ---------- R36: one answer per question, for the engine and for every screen ----------
 * automationStatus (is automation running, what it waits for, what it leaves to him, what is scheduled), automationPlanFor (what
 * automation will do with one video's approved take, and if nothing, why), platformRecord (what is on YouTube and TikTok, per take
 * and version, with every copy left behind) and needsYou (what in one review needs him). automationTick decides with
 * automationPlanFor, so what a screen says and what the engine does are the same answer. Screens render these; they never write
 * their own sentence about the same thing. */

/* the job's log, read in parts (one per take and version): how many times the file reached the platform, and the copies left */
const UL = { start: /^(Uploading as Private|Uploading to publish right away|Posting as Only you)/, retry: /^Trying again \(attempt (\d+)\)/,
  setup: /^Set up (?:again )?for take (\w+), version (\d+)/, sent: /^File sent\b/, drop: /^The connection dropped after the file was sent/,
  found: /^Checked your channel's latest uploads: the video had arrived/, gone: /^Checked your channel's latest uploads: the video is not there/,
  procFail: /^YouTube says the file could not be processed/, stopped: /^The upload stopped\b/, processed: /^YouTube finished processing it/ };
const sentAsOf = (t) => /^Uploading to publish right away/.test(t) ? 'publish' : /^Uploading as Private, to be released/.test(t) ? 'schedule' : /^Posting as Only you/.test(t) ? 'private_post' : 'upload_private';
/** The visibility a copy was sent with, in words. */
export const SENT_AS_WORDS = Object.freeze({ publish: 'Public', schedule: 'Private, with a release time', upload_private: 'Private', private_post: 'Only you' });
/** A job's log in parts: {parts: [{label, version, sentAs, tries: [{n, sent, dropped, arrived (true|false|null), procFailed,
 *  stopped, processed, sim}]}], cur (the last part: the take and version the job is for now)}. A phone job sends nothing. */
export function uploadLog(j) {
  const parts = []; let part = null, cur = null;
  const newPart = (label, version) => { part = { label, version, sentAs: '', tries: [] }; parts.push(part); cur = null; };
  for (const l of j?.log || []) {
    const t = String(l?.text || ''); let m;
    if ((m = UL.setup.exec(t))) { newPart(m[1], Number(m[2])); continue; }
    if (!part) newPart('', j.version);
    const fresh = (n, sim) => ({ n, sent: false, dropped: false, arrived: null, procFailed: false, stopped: false, processed: false, sim });
    if (UL.start.test(t)) { part.sentAs = sentAsOf(t); cur = fresh(1, /simulated|demo/.test(t)); part.tries.push(cur); continue; }
    if ((m = UL.retry.exec(t)) && j.action !== 'phone') { cur = fresh(Number(m[1]), part.tries[0]?.sim || false); part.tries.push(cur); continue; }
    if (!cur) continue;
    if (UL.sent.test(t)) { cur.sent = true; cur.arrived = true; }
    else if (UL.drop.test(t)) { cur.sent = true; cur.dropped = true; }
    else if (UL.found.test(t)) cur.arrived = true;
    else if (UL.gone.test(t)) cur.arrived = false;
    else if (UL.procFail.test(t)) cur.procFailed = true;
    else if (UL.stopped.test(t)) cur.stopped = true;
    else if (UL.processed.test(t)) cur.processed = true;
  }
  if (!parts.length) newPart('', j?.version || 0);
  return { parts, cur: parts[parts.length - 1] };
}
const and = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
/** Copies YouTube could not process, in one sentence (Tubeline never deletes them). */
function leftWords(label, attempts, sentAs, demo) {
  const one = attempts.length === 1, it = one ? 'it' : 'them';
  const what = one ? `the copy from attempt ${attempts[0]} that YouTube could not process is` : `the copies from attempts ${and(attempts.map(String))} that YouTube could not process are`;
  return `${label ? `${label}: ${what}` : cap(what)} still in your YouTube Studio list${demo ? ' (simulated: nothing is really there)' : ''}, sent as ${SENT_AS_WORDS[sentAs] || 'Private'}. Tubeline does not delete ${it}: you may want to delete ${it} there.`;
}
const ON_PLATFORM = ['scheduled', 'live', 'private_done'], ON_ITS_WAY = ['uploading', 'processing', 'uncertain'];
/** Who set a scheduled or sent upload up: 'automation' (automation sent it), 'demo' (the demo's own records, from before
 *  Studio: no take), or 'you'. Fixtures are never "by you". */
export const WHO_WORDS = Object.freeze({ you: 'by you', automation: 'by Tubeline (automation)', demo: 'demo record' });
const whoOf = (j) => !j?.variantId ? 'demo' : j.auto || (j.confirmedAt && autoSentLog(j)) ? 'automation' : 'you';
const autoSentLog = (j) => (j.log || []).some(l => /^Uploading as Private, to be released at .*Tubeline \(automation\) picked/.test(String(l.text || '')));
/** Where one job stands, in a few words (the record's own). */
function recStatus(doc, j) {
  const yt = (j.platform || 'youtube') === 'youtube', D = j.demo ? ' (demo)' : '';
  switch (j.status) {
    case 'scheduled': return `scheduled${D}: private now, public at ${atWords(j.publishAt, doc)}`;
    case 'live': return !yt ? (j.action === 'phone' ? 'posted from your phone (you marked it as posted)' : `posted as Only you${D}`) : `live, Public${D}`;
    case 'private_done': return !yt ? `posted as Only you${D}` : j.cancelledAt ? `on YouTube as Private${D}: you kept it private (release cancelled)` : `on YouTube as Private${D}`;
    case 'uploading': case 'processing': return j.action === 'phone' ? 'being made ready for your phone' : `being sent now${D}`;
    case 'uncertain': return `sent${D}; Tubeline is checking whether it arrived`;
    case 'failed': return `failed${j.error ? `: ${clip(j.error, 140).replace(/[.\s]+$/, '')}` : ''}`;
    case 'missed': return 'missed: the time passed with nothing sent';
    case 'cancelled': return j.sentAt && j.action !== 'phone' ? 'cancelled after it failed' : 'removed before sending';
    case 'phone': return 'ready for you to post from your phone (nothing was sent to TikTok)';
  }
  return 'not sent yet';
}
/** What is on YouTube and TikTok for one video, per take and version, read from its publish jobs (their logs): the one record
 *  Publishing's status page, Studio's approve area, "Already out" and version history, and Overview's production queue show.
 *  {videoId, entries: [entry] (oldest first), leftovers: [...] (every copy YouTube could not process), out (entries on the
 *  platform or on their way), lines: [{p, words}] (one per platform with anything)}.
 *  entry: {jobId, job, platform, place, status, takeId, label, version, name ("Take A, version 2"; "Demo record"), current (the
 *  take and version approved now), who, whoWords, sends, copies, lost, unsure, onPlatform, going, phonePosted, publishAt,
 *  takenBack (why the approval it was set up for is gone, or ''), leftovers: [{attempt, sentAs, sentAsWords, label, version,
 *  demo, words}], copiesWords ('' when it simply reached the platform once), statusWords, words (whole sentences), short}. */
export function platformRecord(doc, videoId) {
  const v = videoOf(doc, videoId), out = { videoId, entries: [], leftovers: [], out: [], lines: [] }; if (!v) return out;
  const ap = approvedOf(v);
  const jobs = (doc.publishJobs || []).filter(j => j.videoId === v.id).sort((a, b) => (ms(a.createdAt || a.confirmedAt) || 0) - (ms(b.createdAt || b.confirmedAt) || 0));
  for (const j of jobs) {
    const p = j.platform || 'youtube', yt = p === 'youtube', P = SITE[p], { parts, cur } = uploadLog(j), tries = cur.tries;
    const phone = j.action === 'phone';
    let sends = tries.filter(x => x.sent).length, copies = tries.filter(x => x.arrived === true).length;
    const lost = tries.filter(x => x.sent && x.arrived === false).length, unsure = tries.filter(x => x.sent && x.arrived === null).length;
    /* the demo's own records (and any job that reached the platform with no log of it) count as one copy */
    if (!phone && !copies && ON_PLATFORM.includes(j.status)) { copies = 1; sends = Math.max(sends, 1); }
    const t = takeOf(v, j.variantId), label = t?.label || cur.label || '';
    const name = !j.variantId ? 'Demo record' : `Take ${label || '?'}, version ${j.version}`;
    const left = [];
    if (yt) for (const pt of parts) {
      const bad = pt.tries.filter(x => x.arrived === true && x.procFailed); if (!bad.length) continue;
      const L = pt.label || label, ver = pt.version || j.version, lab = L ? `Take ${L}, version ${ver}` : `Version ${ver}`, sa = pt.sentAs || j.action, demo = !!j.demo || bad.some(x => x.sim);
      for (const b of bad) left.push({ jobId: j.id, attempt: b.n, sentAs: sa, sentAsWords: SENT_AS_WORDS[sa] || 'Private', label: lab, version: ver, demo });
      left[left.length - 1].words = leftWords(pt === cur ? '' : lab, bad.map(x => x.n), sa, demo);   // its own version: said once, in the entry's name
    }
    const head = copies === 1 ? `reached ${P} once` : copies ? `uploaded to ${P} ${copies} times` : unsure ? `not known yet whether it reached ${P}` : `did not reach ${P}`;
    const tail = [lost ? `${lost} did not arrive` : '', unsure ? `${unsure} not checked yet` : ''].filter(Boolean).join('; ');
    const clean = sends <= 1 && copies <= 1 && !left.length;
    const copiesWords = phone || clean || !sends ? '' : `${cap(head)}${sends > 1 || tail ? ` (the file was sent ${sends} ${sends === 1 ? 'time' : 'times'}${tail ? `; ${tail}` : ''})` : ''}.`;
    const current = !!ap && ap.id === j.variantId && ap.version === j.version, who = whoOf(j);
    const takenBack = j.variantId && !current ? approvalGone(doc, j) : '';
    const statusWords = recStatus(doc, j), onPlatform = ON_PLATFORM.includes(j.status) || (!phone && copies > 0 && j.status !== 'cancelled') , going = ON_ITS_WAY.includes(j.status);
    const lw = left.filter(x => x.words).map(x => x.words);
    const words = [`${name}: ${statusWords}.`, copiesWords, ...lw].filter(Boolean).join(' ');
    const short = `${statusWords}${copies > 1 ? `; ${copies} copies on ${P}` : ''}${left.length ? `; ${left.length === 1 ? '1 copy YouTube could not process is' : `${left.length} copies YouTube could not process are`} still in YouTube Studio` : ''}`;
    const e = { jobId: j.id, job: j, platform: p, place: PLATFORM_NAMES[p] || P, status: j.status, takeId: j.variantId || '', label, version: j.version, name, current, who, whoWords: WHO_WORDS[who],
      sends, copies, lost, unsure, onPlatform, going, phonePosted: !yt && phone && j.status === 'live', publishAt: j.status === 'scheduled' ? j.publishAt : null,
      takenBack, leftovers: left, copiesWords, statusWords, words, short };
    out.entries.push(e); out.leftovers.push(...left);
    if (onPlatform || going || j.status === 'phone') out.out.push(e);
  }
  for (const p of ['youtube', 'tiktok']) {
    const es = out.entries.filter(e => e.platform === p && (e.onPlatform || e.going || e.status === 'phone' || e.leftovers.length));
    if (es.length) out.lines.push({ p, words: `${PLATFORM_NAMES[p]}: ${es.map(e => `${e.name.replace(/^Take/, 'take')}: ${e.short}`).join('; ')}` });
  }
  return out;
}
/** R44: what pressing Try again does to the copies on the platform, in ONE true sentence read from platformRecord (the retry
 *  dialog said both "puts another copy on YouTube" and "this does not make a second copy"). It counts the copies of this take and
 *  version that arrived (and the ones YouTube could not process, which stay in YouTube Studio), and the uploads of other takes,
 *  versions or demo records that stay as they are. studio: false leaves out the Studio copies (a screen that lists them already).
 *  '' for a job that cannot be tried again. */
export function retryCopyWords(doc, jobId, { studio = true } = {}) {
  const j = jobOf(doc, jobId); if (!j || j.action === 'phone') return '';
  const rec = platformRecord(doc, j.videoId), e = rec.entries.find(x => x.jobId === j.id); if (!e) return '';
  const p = j.platform || 'youtube', P = SITE[p], { cur } = uploadLog(j), last = cur.tries[cur.tries.length - 1];
  const others = rec.out.filter(x => x.platform === p && x.jobId !== j.id && x.status !== 'phone').length;
  const besides = others ? `, beside ${others === 1 ? 'the 1 other upload' : `the ${others} other uploads`} of this project on ${P} (other takes, versions or demo records), which stay as they are` : '';
  const left = e.leftovers.filter(x => x.version === j.version).length;
  const ok = e.copies - left;   // copies of this version that arrived and were processed
  const lead = last?.sent && last.arrived === false ? `Tubeline checked ${p === 'tiktok' ? 'your TikTok account' : 'your channel'}: attempt ${last.n} did not arrive, so`
    : last && last.procFailed ? `YouTube could not process attempt ${last.n}, so`
    : last && (last.stopped || !last.sent) ? `Attempt ${last.n} stopped before the file was sent, so`
    : 'So';
  const now = ok > 0 ? `there ${ok === 1 ? 'is already 1 copy' : `are already ${ok} copies`} of this version on ${P}, and trying again adds 1 more`
    : `trying again puts 1 copy of this version on ${P}`;
  const inStudio = studio && left ? ` (${left === 1 ? 'the copy YouTube could not process stays' : `the ${left} copies YouTube could not process stay`} in your YouTube Studio list until you delete ${left === 1 ? 'it' : 'them'} there)` : '';
  return `${lead} ${now}${inStudio}${besides}.`;
}
/** R37: the heading over a video's uploads: "Already out" only for ones that arrived; one still being sent (or being checked) is
 *  "on its way", never "already out". items: platformRecord entries, or shell.js jobsOut rows (read by their record: a jobsOut
 *  row's own `going` also counts a scheduled release, which is already on YouTube). */
const sentNotThere = (x) => x?.rec ? !!x.rec.going : x?.j ? ON_ITS_WAY.includes(x.j.status) : !!x?.going;
/* R39: one made ready for his phone is neither out nor on its way: nothing was sent, and it waits for him to post it */
const forPhone = (x) => (x?.rec ? x.rec.status : x?.j ? x.j.status : x?.status) === 'phone';
export const outHead = (items) => {
  const xs = items || [], ks = [xs.some(x => !forPhone(x) && !sentNotThere(x)) && 'already out', xs.some(x => !forPhone(x) && sentNotThere(x)) && 'on its way', xs.some(forPhone) && 'ready for you to post from your phone'].filter(Boolean);
  return !ks.length ? 'Already out' : cap(ks.length < 3 ? ks.join(', or ') : `${ks[0]}, ${ks[1]}, or ${ks[2]}`);
};
/** For approving (or having approved) take t, version ver: what is already on each platform, said from that take's side. One
 *  sentence per entry, then what sending (or approving) does: never "another copy" about a version that is already there.
 *  {rows: [{entry, words}], head (outHead: "Already out" only once arrived), tail, scheduled (any release still to come)}.
 *  how: 'approving' | 'approved'. */
export function alreadyOutWords(doc, videoId, takeId, ver, how = 'approved') {
  const rec = platformRecord(doc, videoId), v = videoOf(doc, videoId), t = takeOf(v, takeId);
  const out = rec.out.filter(e => e.takeId), rows = out.map(e => ({ entry: e, words: `${e.takeId === takeId ? `Version ${e.version}` : e.name}${e.job.title ? ` (“${clip(e.job.title, 90)}”)` : ''}: ${e.statusWords}.${e.copiesWords ? ` ${e.copiesWords}` : ''}${e.leftovers.filter(x => x.words).map(x => ` ${x.words}`).join('')}` }));
  if (!t) return { rows, head: outHead(out), tail: '', scheduled: out.some(e => e.status === 'scheduled') };
  const mine = (p) => out.filter(e => e.platform === p && e.takeId === takeId && e.version === ver);
  const openMine = (doc.publishJobs || []).filter(j => j.videoId === videoId && j.variantId === takeId && j.version === ver && PUB_OPEN.includes(j.status));
  const tails = [];
  for (const p of ['youtube', 'tiktok']) {
    const m0 = mine(p); if (!m0.length) continue;
    /* R37: "already on YouTube" only once it arrived (scheduled, live or private): while it is being sent, it says so */
    const m = m0.filter(e => !e.going), going = m0.filter(e => e.going);
    if (!m.length) { tails.push(`Version ${ver} of take ${t.label} ${going.every(e => e.status === 'uncertain') ? `was sent to ${SITE[p]}, and Tubeline is checking whether it arrived` : `is being sent to ${SITE[p]} now`}: ${how === 'approving' ? `approving it again does not ${p === 'tiktok' ? 'post' : 'upload'} it again` : `it is not ${p === 'tiktok' ? 'posted' : 'uploaded'} again unless you send it again yourself`}.`); continue; }
    const n = m.reduce((s, e) => s + Math.max(e.copies, e.onPlatform ? 1 : 0), 0);
    /* R39: made ready for his phone is not on TikTok: nothing was sent or posted, and it waits for him (the record's own status) */
    const posted = m.filter(e => e.status !== 'phone');
    if (p === 'tiktok' && !posted.length) { tails.push(`Version ${ver} of take ${t.label} is ready for you to post from your phone, and is not on TikTok yet. ${PHONE_NEXT}${how === 'approving' ? ' Approving it again does not change that.' : ''}`); continue; }
    tails.push(p === 'tiktok' ? `Version ${ver} of take ${t.label} is already on TikTok${posted.some(e => e.phonePosted) ? ' (posted from your phone)' : ''}: ${how === 'approving' ? 'approving it again does not post it again' : 'it is not posted again unless you set it up again yourself'}.`
      : `Version ${ver} of take ${t.label} is already on YouTube${n > 1 ? `, ${n} copies` : ''}${going.length ? ', and another copy is being sent now' : ''}: ${how === 'approving' ? 'approving it again does not upload it again' : 'it is not uploaded again unless you send it again yourself'}.`);
  }
  if (openMine.length && how === 'approving') tails.push(`Its review${openMine.length > 1 ? 's are' : ' is'} kept: approving version ${ver} again picks ${openMine.length > 1 ? 'them' : 'it'} up where you left ${openMine.length > 1 ? 'them' : 'it'}, with no separate upload.`);
  const others = out.filter(e => !(e.takeId === takeId && e.version === ver));
  const sentPs = new Set(out.filter(e => e.takeId === takeId && e.version === ver).map(e => e.platform));
  const newPs = [...new Set(others.map(e => e.platform))].filter(p => !sentPs.has(p));
  /* R40: a copy with the same title says so in the one rule's words (titles.js), as the title check does */
  const sameT = newPs.includes('youtube') && others.some(e => e.platform === 'youtube' && titleKey(e.job?.title) === titleKey(t.title)) ? ', with the same title word for word' : '';
  if (newPs.length) tails.push(`${how === 'approving' ? `Approving version ${ver} of take ${t.label} does not change ${others.length === 1 ? 'the one above' : 'those above'}; sending it` : `Sending version ${ver} of take ${t.label}`} to ${and(newPs.map(p => PLATFORM_NAMES[p]))} puts another copy there${sameT}, separate from ${others.length === 1 ? 'that one' : 'those'}.`);
  else if (others.length) tails.push(`${how === 'approving' ? 'Approving' : 'Sending'} does not change ${others.length === 1 ? 'the earlier one' : 'the earlier ones'}${others.some(e => e.status === 'scheduled') ? ' (keep a release private if you do not want it to go public)' : ''}.`);
  return { rows, head: outHead(out), tail: tails.join(' '), scheduled: out.some(e => e.status === 'scheduled') };
}

/** Why the way out he chose cannot go now though the review is otherwise done (the engine's own refusal), or ''. A way TikTok
 *  refuses whatever else he answers is said at once, also while the review is open. */
export function sendStopWhy(job, doc) {
  if (!job?.action || !['ready', 'review'].includes(job.status)) return '';
  const route = job.action === 'private_post' || job.action === 'inbox';
  if (job.status === 'review' && !route) return '';
  return actionBlock(job.status === 'review' ? { ...job, status: 'ready' } : job, job.action, doc);
}
/** What in a review needs him: its unresolved 'block' items, plus the chosen way out's refusal (sendStopWhy, in place of a
 *  passed release time), less what automation answers itself (how it goes out and its time, on a job automation would send).
 *  items: a screen's own list of the job's items (with the refusal as id 'send-now'); default the job's saved items. The ONE
 *  count every screen shows ("N things need you", "N items need you", "Fix N items first"), and the one the engine waits on. */
export function needsYou(job, doc, items = null) {
  if (!job || !PUB_OPEN.includes(job.status)) return [];
  let its = items;
  if (!its) {
    its = job.reviewItems || [];
    const why = sendStopWhy(job, doc);
    if (why) its = [...its.filter(r => r.id !== 'publish-time'), { id: 'send-now', kind: 'platform', severity: SEVERITY.BLOCK, resolved: false, message: why, pseudo: true }];
  }
  const autoAnswers = autoChooser(job, doc) === '' && !ownerChose(job);
  return its.filter(r => r.severity === SEVERITY.BLOCK && !r.resolved && !(autoAnswers && ['action', 'publish-time', 'send-now'].includes(r.id)));
}
export const needsCount = (job, doc) => needsYou(job, doc).length;
/** "N things need you" in words. */
export const needWords = (n, thing = 'thing') => `${n} ${n === 1 ? `${thing} needs` : `${thing}s need`} you`;
/* a review item's first sentence, whole, for naming it in a list (R37: never cut at a question mark inside a quoted title, and
 * never shortened, so the real reason is said in full) */
const itemName = (r) => (sentences(r?.message || '')[0] || '').replace(/(?<![”’])[.!?]$/, '').replace(/([”’])\.$/, '$1');

/** Is automation running? {state: 'off'|'on'|'paused'|'stopped', stop: 'channel'|'connection'|'', reason (lower-case clause),
 *  fix {label, href}}. Stopped: YouTube connected to another channel than it was turned on for (it does nothing), or the YouTube
 *  connection cannot send (sign-in expired, a problem, not connected, the channel not confirmed: it still sets up reviews). */
function runState(doc) {
  const a = doc?.automation || {}, c = doc?.connections?.youtube || {}, acct = c.account ? ` for ${c.account}` : '';
  if (!a.enabled) return { state: 'off', stop: '', reason: '', fix: { label: 'Open Settings, Automation', href: '#/settings/automation' } };
  if (a.paused) return { state: 'paused', stop: '', reason: 'you paused it', fix: { label: 'Resume it in Settings, Automation', href: '#/settings/automation' } };
  const conns = '#/settings/connections';
  if (a.channelId && c.channelId && a.channelId !== c.channelId) return { state: 'stopped', stop: 'channel', reason: `YouTube is now connected to ${c.account || 'another channel'}, not the channel you turned automation on for`, fix: { label: 'Open Settings, Connections', href: conns } };
  if (c.status === CONN.EXPIRED) return { state: 'stopped', stop: 'connection', reason: `your YouTube sign-in${acct} has expired`, fix: { label: 'Sign in again in Settings, Connections', href: conns } };
  if (c.status === CONN.ERROR) return { state: 'stopped', stop: 'connection', reason: 'the YouTube connection has a problem', fix: { label: 'Open Settings, Connections', href: conns } };
  if (c.status !== CONN.OK && c.status !== CONN.TESTING) return { state: 'stopped', stop: 'connection', reason: 'YouTube is not connected', fix: { label: 'Connect YouTube in Settings, Connections', href: conns } };
  if (c.status === CONN.OK && (!c.channelId || c.verifiedChannelId !== c.channelId)) return { state: 'stopped', stop: 'connection', reason: `${c.account || 'the connected channel'} is not confirmed as your channel yet`, fix: { label: 'Confirm it in Settings, Connections', href: conns } };
  return { state: 'on', stop: '', reason: '', fix: null };
}
/** R40: why YouTube cannot take an upload of this video now, by him or by automation: {code ('signin'|'conn'|'channel'|'confirm'),
 *  why (a clause), fix (a clause, done in Settings, Connections), set (code 'channel': the channel it was set up for)}, or null.
 *  The same three cases, in the same order, its review holds it for (reviewItems: 'conn', 'wrong-channel', 'channel'). j: the
 *  upload the words are about, or null (none set up yet: it would be set up for the channel connected now). */
function ytSendHold(doc, j) {
  const c = doc?.connections?.youtube || {}, acct = c.account ? ` for ${c.account}` : '';
  if (c.status === CONN.EXPIRED) return { code: 'signin', why: `your YouTube sign-in${acct} has expired`, fix: 'sign in again' };
  if (c.status !== CONN.OK) return { code: 'conn', why: c.status === CONN.ERROR ? 'the YouTube connection has a problem' : c.status === CONN.TESTING ? 'the YouTube connection is being tested' : 'YouTube is not connected', fix: 'connect YouTube again' };
  if (j && j.channelId && c.channelId && j.channelId !== c.channelId) return { code: 'channel', set: j.account || 'the channel it was set up for', why: `YouTube is now connected to ${c.account || 'another channel'}, not ${j.account || 'the channel it was set up for'}`, fix: `connect ${j.account || 'that channel'} again` };
  if (!c.channelId || c.verifiedChannelId !== c.channelId) return { code: 'confirm', why: `you have not confirmed ${c.account || 'the connected channel'} as the channel to upload to`, fix: 'confirm the channel' };
  return null;
}
/** R40: the hold that applies to sending this take himself: the upload's own (while its review is open), or, with none set up (or
 *  the one he removed), the connection's for a new one. null for an upload already sent: nothing of it is sent again. */
function sendHoldFor(doc, j) {
  if (j && j.status === 'cancelled') j = null;
  if (j && !PUB_OPEN.includes(j.status)) return null;
  return ytSendHold(doc, j);
}
/** R40: the sentence that leaves a take to him: "Review and send it yourself on Publishing." While YouTube cannot take it
 *  (ytSendHold), it says so instead, with the fix first: the review screen's side panel said "Review and send it yourself here"
 *  beside "On hold" while another channel was connected. opts.too: automation's own stop was just said (its sending is on hold
 *  too, and the channel connected now was named); opts.alt: another fix in Settings, Connections ("connect that channel again"). */
function sendSelf(doc, j, what = 'it', opts = {}) {
  const h = sendHoldFor(doc, j), alt = opts.alt || '';
  if (!h) return `Review and send ${what} yourself on Publishing${alt ? `, or ${alt} in Settings, Connections` : ''}.`;
  const why = opts.too && h.code === 'channel' ? `it was set up for ${h.set}` : h.why;
  const fix = alt && h.code !== 'channel' ? `${cap(h.fix)}, or ${alt}, in Settings, Connections first` : `${cap(h.fix)} in Settings, Connections first`;
  return `Sending ${what} yourself is on hold${opts.too ? ' too' : ''}: ${why}. ${fix}, then review and send ${what} yourself on Publishing.`;
}
/** R40: "press Try again on Publishing", or, while YouTube cannot be reached for that upload (providerBlock refuses it), what to fix first. */
function tryAgainWords(doc, j) {
  const h = j ? connHold(doc, j) : '';
  if (!h) return 'press Try again on Publishing.';
  return `trying again is on hold: ${lc(h)}. ${/expired/.test(h) ? 'Sign in again' : 'Connect it again'} in Settings, Connections first, then press Try again on Publishing.`;
}
/* the "ask before the first upload" rule comes switched on; he never asked for it unless the activity list has his change */
const askFirstDefault = (doc) => !(doc?.audit || []).some(e => e.action === 'automation.update' && e.actor === 'owner' && /\baskBefore\b/.test(e.detail || ''));
const standingMissing = (doc) => STANDING.filter(([k]) => typeof doc?.automation?.standing?.[k] !== 'boolean').map(([, w]) => w);
const PLAN_PICKS = ['will_stage', 'will_send', 'per_run', 'needs_you', 'ask_first', 'ask_look', 'no_window', 'auto_failed', 'auto_sending', 'auto_sent'];
/** R39: is this workspace only a preview of turning automation on (the "Turn automation on?" dialog reads the engine on the
 *  workspace as turning it on would leave it: Settings' auAfter, or runningDoc here)? Its newest on/off entry is then the preview's
 *  own "automation.on", which the store never writes that way: every entry the store keeps has its own id. */
function optInPreview(doc) {
  if (!doc?.automation?.enabled) return false;
  const e = [...(doc.audit || [])].reverse().find(x => x.action === 'automation.on' || x.action === 'automation.off');
  return !!e && e.action === 'automation.on' && (!e.id || e.id === 'on-preview');
}
/** R39: automation's one-upload rule in ONE wording, for every screen that states it (the plan's reasons here, and Settings'
 *  practice-copy card, which said "a video that has no …" while each job's card said "a video with no …, so …"). The why is its
 *  own sentence, said where a second copy is the point. */
export const ONE_UPLOAD_RULE = 'Automation only picks up a video that has no YouTube Shorts upload set up yet.';
export const ONE_UPLOAD_WHY = 'It never puts a second copy on your channel by itself.';
/* the plan's codes that leave the take to him (Approved, and left to you), and the ones where automation waits on him */
export const PLAN_LEFT = Object.freeze(['approved_paused', 'approved_stopped', 'before_on', 'has_job', 'owner_chose']);
export const PLAN_WAITS = Object.freeze(['needs_you', 'ask_first', 'ask_look', 'no_window', 'auto_failed']);
const byMade = (x, y) => (ms(x.createdAt || x.confirmedAt) || 0) - (ms(y.createdAt || y.confirmedAt) || 0);
/** R38: the workspace exactly as Resume would leave it (not paused, and the resume written in the activity list, as the store
 *  writes it): what automation decides while paused is what it will decide once he resumes. */
export function resumedDoc(doc, now = Date.now(), videoId = '') {
  const a = doc?.automation || {};
  if (!a.paused) return doc;
  /* R39: with each open review brought up to date as the engine's first run after the resume does (reviewAll, before it decides):
   * the saved review of an upload held by the pause still has its "Automation is paused" item, which the resume takes away, so
   * the decision read on the saved one ("1 thing needs you: automation is paused") was not the one Resume really makes */
  return refreshedDoc({ ...doc, automation: { ...a, paused: false, pausedAt: null, pausedReason: '' }, audit: [...(doc.audit || []), { id: 'resume-preview', action: 'automation.resume', at: iso(now), actor: 'owner', target: 'workspace', detail: '' }] }, videoId);
}
/** R39: the workspace as automation sees it running, the one its decisions are read on for "what happens once it runs": paused →
 *  as Resume leaves it (resumedDoc); off → as "Turn automation on" leaves it (on from now, for the channel connected now); on or
 *  stopped → as it is. videoId: bring only that video's open reviews up to date ('' = all). */
export function runningDoc(doc, now = Date.now(), videoId = '') {
  const a = doc?.automation || {};
  if (a.enabled && a.paused) return resumedDoc(doc, now, videoId);
  if (!a.enabled) return refreshedDoc({ ...doc, automation: { ...a, enabled: true, paused: false, pausedAt: null, pausedReason: '', optedInAt: iso(now), channelId: a.channelId || doc?.connections?.youtube?.channelId || '' },
    audit: [...(doc?.audit || []), { id: 'on-preview', action: 'automation.on', at: iso(now), actor: 'owner', target: 'workspace', detail: 'Turned automation on' }] }, videoId);
  return doc;
}
/* each open review (of one video, or all) as the engine's next run writes it: its items worked out again, his decisions kept as the
 * store keeps them (an item whose words did not change), and its status as the store sets it from them (store.setReviewItems) */
function refreshedDoc(d, videoId = '') {
  return { ...d, publishJobs: (d.publishJobs || []).map(j => {
    if (!PUB_OPEN.includes(j.status) || (videoId && j.videoId !== videoId)) return j;
    const prev = new Map((j.reviewItems || []).map(r => [r.id, r]));
    const its = reviewItems(j, d).map(r => { const p = prev.get(r.id); return p && p.message === r.message && !r.resolved ? { ...r, resolved: !!p.resolved, resolution: p.resolution, at: p.at } : r; });
    const open = its.filter(r => r.severity === SEVERITY.BLOCK && !r.resolved), hold = open.find(r => r.kind === 'account' || r.kind === 'automation');
    return { ...j, reviewItems: its, status: hold ? 'held' : open.length ? 'review' : 'ready', holdReason: hold ? hold.message : '' };
  }) };
}
/** One upload named from the record, said once, the same everywhere (R37): "take A, version 1, set up by you, now scheduled (demo):
 *  private now, public at …". Never the job being described: the caller passes the upload that really came first. */
function uploadRef(doc, v, j) {
  const e = platformRecord(doc, v.id).entries.find(x => x.jobId === j.id);
  if (!e) return 'an earlier one';
  /* one still on its way says so in its own words ("being sent now", "sent; Tubeline is checking…"), never "now being sent now" */
  const now = e.going ? '' : 'now ';
  if (e.who === 'demo') return `a demo record, ${now}${e.statusWords}`;
  return `${e.name.replace(/^Take/, 'take')}, set up ${e.whoWords}, ${now}${e.statusWords}`;
}
/** R38: '' or one sentence: take T's title is word for word the title of uploads already sent to the connected channel (named as
 *  uploads), so its review waits for him to change it or mark it as fine. '' when he already marked that as fine in Studio. */
export function titleTwinWords(doc, v, T) {
  if (!v || !T?.title) return '';
  /* R40: the one judge and the one decision (titleItemOf, the review's own title item): '' once he decided it, in Studio or here */
  const it = titleItemOf({ id: '', platform: 'youtube', videoId: v.id, variantId: T.id, version: T.version, title: T.title, channelId: doc?.connections?.youtube?.channelId || '', reviewItems: [] }, doc);
  const twins = it && !it.resolved && it.severity !== SEVERITY.INFO ? it.check.same : [];
  if (!twins.length) return '';
  return ` Its title is word for word the title of ${twins.length === 1 ? 'another upload' : `${twins.length} other uploads`} already sent to your channel (${TITLES.uploadsWords(twins, true)}), so its review waits for you to change the title or mark it as fine first.`;
}
/** A list of names quoted whole (never cut), as many as fit in n characters with what comes before and after; the rest counted. */
function namedFit(n, head, names, tail) {
  for (let k = names.length; k >= 0; k--) {
    const more = names.length - k, list = names.slice(0, k).map(s => `“${inner(s)}”`).join('; ');
    const said = k ? `${list}${more ? `; and ${more} more` : ''}` : `${names.length} ${names.length === 1 ? 'thing' : 'things'}`;
    const t = `${head}${said}${tail}`; if (t.length <= n) return t;
  }
  return `${head}${names.length} ${names.length === 1 ? 'thing' : 'things'}${tail}`;
}
/** R39: the ONE clause for an upload automation sends by itself, wherever it is said before it happens (the paused plan, the
 *  "Stop asking you first?" and Resume dialogs, the job's log): "uploads “Project” take A, version 1 as Private[ when] and sets it
 *  to go public at Tue, Dec 8, 5:00 PM, US Central (Chicago) time". at null: "at your next free posting window". */
function sendClause(doc, what, at, whenW = '') {
  return `uploads ${what} as Private${whenW ? ` ${whenW}` : ''} and sets it to go public at ${at ? atWords(at, doc) : 'your next free posting window'}`;
}
/* R39: which of automation's runs sends an upload, when it sends at most maxPerRun each time: "on its first run", "on its second run" */
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const runWords = (n, base = 'next') => n <= 1 ? `on its ${base} run` : `on its ${ORDINAL[n - 1] || `${n}th`} run${base === 'next' ? ' from now' : ''}`;
/* R39: the order the engine takes uploads in on a run (automationTick: the uploads it has, as the store keeps them), then the
 * videos with none yet; the dialogs and the paused plan decide in the same order */
const engineOrder = (doc) => [...new Set([...(doc?.publishJobs || []).filter(j => j.auto && j.platform === 'youtube' && PUB_OPEN.includes(j.status)).map(j => j.videoId), ...(doc?.videos || []).map(v => v.id)])];
/* R39: a decision to send, taken: the upload scheduled at its window, so the next upload decided after it on the same runs finds
 * that window taken (and the first upload done), as the engine does */
const tookWindow = (D, p, now) => p.sends && p.at && p.jobId ? { ...D, publishJobs: D.publishJobs.map(x => x.id === p.jobId ? { ...x, status: 'scheduled', action: 'schedule', publishAt: p.at, confirmedAt: iso(now) } : x) } : D;
/** R39: what Resume does with every video, decided in the engine's order on the workspace as Resume leaves it (resumedDoc), each
 *  upload it would send taking its window before the next one is decided, and at most maxPerRun on each run: Map videoId →
 *  {plan, run (which run sends it)}. Without this, two takes Resume releases were each said to go public at the same window.
 *  Kept per workspace change (and minute). */
const resumeMemo = new WeakMap();
/* everything those decisions read, so a cached answer is never one from before a change (two changes can share a millisecond) */
const resumeKey = (doc, now) => [Math.floor(now / 60e3), doc?.updatedAt, JSON.stringify(doc?.automation || {}), JSON.stringify(doc?.connections?.youtube || {}), doc?.profile?.timezone, (doc?.audit || []).length,
  (doc?.publishJobs || []).map(j => `${j.id}:${j.status}:${j.action}:${j.auto}:${j.variantId}:${j.version}:${j.publishAt}:${j.updatedAt}:${(j.log || []).length}:${(j.reviewItems || []).map(r => r.resolved ? 1 : 0).join('')}`).join(','),
  (doc?.videos || []).map(v => `${v.id}:${v.approvedVariantId}:${v.approvedAt}:${(v.variants || []).map(t => t.version).join('.')}`).join(',')].join('|');
function resumeQueue(doc, now = Date.now()) {
  const key = resumeKey(doc, now), m = resumeMemo.get(doc); if (m && m.key === key) return m.map;
  let R = resumedDoc(doc, now); const map = new Map(), per = Math.max(1, Number(doc?.automation?.maxPerRun) || 1); let n = 0;
  for (const id of engineOrder(doc)) {
    const p = automationPlanFor(R, id, { now });
    map.set(id, { plan: p, run: p.sends ? Math.floor(n / per) + 1 : 1 });
    if (p.sends) n++;
    R = tookWindow(R, p, now);
  }
  if (doc && typeof doc === 'object') resumeMemo.set(doc, { key, map });
  return map;
}
/** R39: a take and version named for these sentences, with its project when asked: “Project” take A, version 1. */
const takeWhat = (v, label, ver, project = false) => `${project && v?.title ? `“${inner(v.title)}” ` : ''}take ${label || '?'}, version ${ver}`;
/** R39: what Resume does with a take automation has (or picks up), from the decision once he resumes (on = automationPlanFor on
 *  resumedDoc): {words, short}. Whether it uploads it on its first run and when it goes public; or that it carries on with it
 *  but waits, and for what (the plan's own words). */
function resumeWords(doc, v, on, autoJob, run = 1) {
  const j = autoJob || (on.jobId ? jobOf(doc, on.jobId) : null), T = j ? takeOf(v, j.variantId) : approvedOf(v), ver = j ? j.version : T?.version;
  const name = takeWhat(v, T?.label, ver), demo = doc?.mode === 'demo' ? ' Demo: simulated, and only while this page is open.' : '';
  if (on.sends) return { words: `When you resume it, Tubeline (automation) ${sendClause(doc, name, on.at, runWords(run, 'first'))}, your next free posting window. You can keep it private until then, or send it yourself on Publishing now.${demo}`,
    short: `Paused: when you resume it, it uploads this, public ${when(on.at, doc)}` };
  if (!autoJob && on.code === 'will_stage') return { words: `You approved it while automation was on, so when you resume it, automation picks it up. ${on.next}`, short: 'Automation is paused: picked up when you resume it' };
  if (PLAN_WAITS.includes(on.code) || on.code === 'per_run') return { words: `When you resume it, automation carries on with ${name} but does not upload it yet. ${on.words}`,
    short: `Paused, then ${lc(on.short || 'waiting for you')}` };
  return { words: `When you resume it, automation carries on with ${name}. ${on.words}`, short: 'Automation is paused: picked up when you resume it' };
}
/** What automation will do with this video's approved take (or, with ctx.approving = a take id, with that take once he approves
 *  it now), and if nothing, why. ONE answer (R36, R37): the engine (automationTick) decides with it, and Studio, Overview, both
 *  Automation cards, the review screen and its side panel all render it; none of them writes its own sentence about it.
 *  ctx.sentThisRun: uploads this run already sent (for "at most N each time it runs"); ctx.now.
 *  {code: 'none' (nothing approved) | 'no_youtube' | 'off' | 'paused' | 'stopped' | 'approved_paused' | 'approved_stopped' |
 *  'before_on' | 'has_job' | 'owner_chose' | 'you_sent' | 'will_stage' | 'needs_you' | 'ask_first' | 'ask_look' | 'no_window' |
 *  'per_run' | 'will_send' | 'auto_sending' | 'auto_sent' | 'auto_failed', picks (automation has it, or acts on it), sends (it
 *  sends on this run), stage (it sets up the review on this run), takeOver (the job it takes over), jobId (the job described),
 *  earlierId (the upload that came first, when that is the reason), at (the window it would use), items (what needs him),
 *  thenSends (once he deals with what needs him, automation sends it by itself), words (whole sentences, never cut inside a
 *  quote; R40: where it leaves the take to him while YouTube cannot take it, "send it yourself" says it is on hold, and hold is
 *  ytSendHold's {code, why, fix}, else null), next (the same decision as Studio's "Next:" sentence), confirmNote (the review screen's note before the answer that
 *  lets automation send it, '' when no answer of his does), short, log (the job-log line the engine writes when it waits),
 *  resumes (R38: paused, and Resume hands it to automation), then (R38: paused: the decision once he resumes), resume (R39: paused:
 *  what Resume then does with it, whole sentences: whether it uploads it on its first run and when it goes public), lead (R38: bold
 *  words before them, '' unless automation does not send it), project (the video's name in Tubeline), link}. TikTok is never in these words: it always waits for him (the screens say so once). */
export function automationPlanFor(doc, videoId, ctx = {}) {
  const v = videoOf(doc, videoId), a = doc?.automation || {}, now = ctx.now || Date.now(), link = v ? `#/publishing/${v.id}?p=youtube` : '';
  const res = (code, words, x = {}) => { const w = whole(words || '', 900);
    /* R38: lead, the bold words a screen may put before them: only for a take automation does not send (so the review screen never
     * says "Automation does not send this one" above "when you resume it, automation picks it up") */
    const lead = PLAN_LEFT.includes(code) || ['you_sent', 'no_youtube'].includes(code) || (code === 'paused' && !x.resumes && !ctx.approving) ? 'Automation does not send this one.' : '';
    return { code, picks: PLAN_PICKS.includes(code), sends: false, stage: false, takeOver: null, jobId: '', earlierId: '', at: null, items: [], thenSends: false, confirmNote: '', short: '', log: '', resumes: false, then: null, resume: '', hold: null, lead, link, project: v?.title || '', ...x, words: w, next: whole(x.next || w, 900) }; };
  if (!v) return res('none', '');
  const T = ctx.approving ? takeOf(v, ctx.approving) : approvedOf(v);
  const js = (doc.publishJobs || []).filter(j => j.videoId === v.id && j.platform === 'youtube').sort(byMade);
  const autoJob = js.find(j => j.auto && PUB_OPEN.includes(j.status)) || null;
  if (!(v.platforms || []).includes('youtube')) return res('no_youtube', 'Automation only sends YouTube Shorts, and this video is not meant for YouTube, so everything here is yours to send.', { short: 'Not for YouTube' });
  if (!T && !autoJob) return res('none', '');
  const rs = runState(doc), TT = T ? `take ${T.label}` : 'this take';
  /* R37: the job this answer is about (the approved take and version's own, newest first, one not removed before any other), and
   * every other YouTube upload of this video, first set up first: the one that really came first is the one ever cited */
  const curJs = T ? js.filter(j => j.variantId === T.id && j.version === T.version) : [];
  const cur = curJs.filter(j => j.status !== 'cancelled').pop() || curJs[curJs.length - 1] || null;
  const earlier = js.filter(j => !curJs.includes(j));
  const mineAuto = (j) => !!j && (whoOf(j) === 'automation' || (autoStaged(j) && !j.confirmedAt));
  /* R37: automation's own upload of this take and version, already sent (or failed): what it really did, never "set up before" */
  if (!ctx.approving && cur && !PUB_OPEN.includes(cur.status) && cur.status !== 'cancelled' && cur.confirmedAt && whoOf(cur) === 'automation') {
    const name = `take ${T.label}, version ${T.version}`, e = platformRecord(doc, v.id).entries.find(x => x.jobId === cur.id), st = e?.statusWords || recStatus(doc, cur);
    if (cur.status === 'failed') {
      const words = cur.failedStep === 'processing' ? `Automation's upload of ${name} reached YouTube, but YouTube could not process it; it does not try again by itself; ${tryAgainWords(doc, cur)}`
        : `Automation's upload of ${name} did not arrive; it does not try again by itself; ${tryAgainWords(doc, cur)}`;
      return res('auto_failed', words, { jobId: cur.id, short: 'Waiting for you: its upload failed', next: words });
    }
    if (ON_ITS_WAY.includes(cur.status)) {
      const words = cur.status === 'uncertain' ? `Tubeline (automation) sent ${name} to YouTube Shorts and is checking your channel's latest uploads to see whether it arrived. It never sends it twice.`
        : `Tubeline (automation) is sending ${name} to YouTube Shorts now, as Private${cur.action === 'schedule' && cur.publishAt ? `, set to go public at ${atWords(cur.publishAt, doc)}` : ''}.`;
      return res('auto_sending', words, { jobId: cur.id, short: 'Being sent now by Tubeline (automation)' });
    }
    return res('auto_sent', `Tubeline (automation) sent ${name} to YouTube Shorts: ${st}.`, { jobId: cur.id, short: `Sent by Tubeline (automation): ${clip(st, 80)}` });
  }
  /* R40: while YouTube cannot take it (another channel, a sign-in, a channel not confirmed), "send it yourself" says it is on hold */
  if (rs.state === 'off') { const offJ = autoJob || cur, held = !!sendHoldFor(doc, offJ);
    return res('off', autoJob ? (held ? `Automation is off, so this YouTube Shorts upload waits for you. ${sendSelf(doc, offJ)}` : 'Automation is off, so this YouTube Shorts upload waits for you to send it on Publishing.')
      : held ? `Automation is off, so nothing happens on its own. ${sendSelf(doc, offJ)}` : 'Automation is off, so nothing happens on its own: you review and send it yourself on Publishing.', { short: 'Automation is off', jobId: autoJob?.id || '', hold: sendHoldFor(doc, offJ) }); }
  /* R35 rule, kept: a take approved while automation was paused or stopped stays his to send, also after it runs again.
   * R37: one reason, from one source: the gap comes from the activity list, and once the review's own record says the take was
   * approved in a gap (the line automationTick 1c writes, for this approval), that record keeps deciding it, so the review, its
   * side panel, the Automation cards and the job's log never give three different reasons */
  const gap = !ctx.approving && T && !(autoJob && autoJob.variantId === T.id && autoJob.version === T.version) ? approvedInGap(doc, v) || gapFromLog(cur, v, T) : null;
  if (gap) {
    const paused = gap.kind === 'paused', at = when(v.approvedAt, doc), still = gap.to === Infinity;
    const words = paused ? `Automation leaves this one to you: you approved ${TT}, version ${T.version} while automation was paused (${at}), and a take approved then stays yours to send, also after you resume it. ${sendSelf(doc, cur)}`
      : `Automation leaves this one to you: you approved ${TT}, version ${T.version} while automation was stopped because YouTube was connected to another channel (${at}), and a take approved then stays yours to send${still ? '' : ', also now that it runs again'}. ${sendSelf(doc, cur)}`;
    return res(paused ? 'approved_paused' : 'approved_stopped', words, { jobId: cur?.id || '', short: `Yours to send: approved while automation was ${paused ? 'paused' : 'stopped'}`, hold: sendHoldFor(doc, cur),
      log: `${GAP_HEAD} take ${T.label}, version ${T.version} while automation was ${paused ? 'paused' : 'stopped because YouTube was connected to another channel'} (${at}), and a take approved then stays yours to send${paused ? ', also after you resume it' : ''}. You choose how it goes out and send it.` });
  }
  if (rs.state === 'paused') {
    if (ctx.approving) { const h = sendHoldFor(doc, null);
      return res('paused', `Automation is paused, so nothing happens on its own: a take you approve while it is paused stays yours to send, also after you resume it. ${h ? sendSelf(doc, null) : 'You review and send it yourself on Publishing.'}`, { short: 'Automation is paused', jobId: autoJob?.id || '', hold: h }); }
    /* R38: while paused, each video gets the SAME decision it has while automation runs: the rules worked out on the workspace
     * exactly as Resume leaves it (resumedDoc). A take automation would not pick up (approved before it was turned on, one with an
     * earlier upload, one he chose the way out for, one he sent) reads the same as while it runs, on every screen, and Resume
     * never "picks it up"; only a take Resume really hands to automation is said to be picked up then (resumes: true, listed by
     * automationStatus and the Resume dialog). R37 said "you approved it while automation was on, so when you resume it,
     * automation picks it up" of a take approved before it was turned on, which Resume then left alone. */
    const q = resumeQueue(doc, now).get(videoId), on = q?.plan || automationPlanFor(resumedDoc(doc, now, videoId), videoId, { now });
    if (!on.picks && on.code !== 'stopped') return on;
    if (on.code === 'stopped') return res('paused', `Automation is paused, and ${lc(runState({ ...doc, automation: { ...a, paused: false } }).reason)}: a change of channel needs you, so resuming it does not hand ${TT} to automation. ${sendSelf(doc, cur || autoJob, 'it', { too: true, alt: 'connect that channel again' })}`, { short: 'Automation is paused', jobId: autoJob?.id || '', hold: sendHoldFor(doc, cur || autoJob) });
    /* R39: what Resume then does with it, from that same decision (on): whether it uploads it on its first run and when it goes
     * public, or what it still waits for. It said only "automation carries on with it", and Resume then uploaded it at once. */
    const r = resumeWords(doc, v, on, autoJob, q?.run || 1);
    return res('paused', `${autoJob ? 'Automation is paused, so it sends nothing now.' : `Automation is paused, so it does nothing with ${TT} now.`} ${r.words}`,
      { short: r.short, jobId: autoJob?.id || on.jobId || '', resumes: true, then: on, resume: r.words, at: on.sends ? on.at : null });
  }
  /* R40: sending it himself is on hold too while it was set up for the channel automation was on for (its review holds it): said,
   * with the fix first, never "Review and send it yourself here" beside "On hold" */
  if (rs.stop === 'channel') return res('stopped', `Automation is stopped: ${rs.reason}. A change of channel needs you, so it does nothing with ${TT}${ctx.approving ? ', and a take you approve while it is stopped stays yours to send' : ''}. ${sendSelf(doc, ctx.approving ? null : cur || autoJob, 'it', { too: true, alt: 'connect that channel again' })}`, { short: 'Automation is stopped', jobId: autoJob?.id || '', hold: sendHoldFor(doc, ctx.approving ? null : cur || autoJob) });
  const since = ms(a.optedInAt), approvedAt = ctx.approving ? now : ms(v.approvedAt);
  /* R39: ctx.optIn, or a workspace that only previews turning it on (the "Turn automation on?" dialog: optInPreview): the same
   * sentence, said before he turns it on ("after you turn it on"), so the take it leaves to him is named at the opt-in moment too,
   * never with "after you turned it on (<now>)" before he has */
  if (!autoJob && !(approvedAt >= since)) return res('before_on', ctx.optIn || optInPreview(doc)
    ? `Automation leaves this one to you: it only picks up takes approved after you turn it on, and ${TT} was approved before that (${when(v.approvedAt, doc)}). ${sendSelf(doc, cur)}`
    : `Automation leaves this one to you: it only picks up takes approved after you turned it on (${when(a.optedInAt, doc)}), and ${TT} was approved before that (${when(v.approvedAt, doc)}). ${sendSelf(doc, cur)}`, { short: 'Yours to send: approved before automation was on', jobId: cur?.id || '', hold: sendHoldFor(doc, cur) });
  const connCut = rs.stop === 'connection' ? ` It cannot send anything while ${rs.reason}, so it waits there until you sort that out (${lc(rs.fix.label)}).` : '';
  if (!autoJob) {
    const to = ctx.approving ? null : takeOver(doc, v, since);
    if (!js.length || to) {
      /* what happens once its review is set up: the same rules as below, said ahead */
      const miss = standingMissing(doc), first = a.askBefore?.firstOnPlatform && !autoFirstDone(doc);
      const plan = windowPlan(doc, iso(now + LEAD_MS)), nw = plan.at ? `${atWords(plan.at, doc)}` : '';
      const goes = `uploads it as Private, set to go public at your next free posting window${nw ? ` (now ${nw})` : `, but ${plan.why}, so it waits`}`;
      const then = connCut || (first ? ` Your “Ask me first” rule for the first upload is on${askFirstDefault(doc) ? ' (it comes switched on)' : ''}, so automation's first YouTube Shorts upload then waits for you to send it on Publishing.`
        : `${miss.length ? ` No standing answer is set for ${and(miss.map(w => `“${w}”`))}, so it waits on Publishing for your answer${miss.length > 1 ? 's' : ''} first.` : ''}${a.askBefore?.anyLookAt ? ' If anything there is still to look at, it waits for you (your “Ask me first” rule).' : ''} Once nothing there needs you, it ${goes}. It never makes anything public right away.`);
      const head = to ? `Automation takes this one over: you opened its YouTube Shorts review yourself, but you approved ${TT} while automation was on and have not changed anything there, so on its next run Tubeline (automation) carries on with it.`
        : ctx.approving ? `Automation is on: once you approve, Tubeline (automation) sets up the YouTube Shorts review by itself.` : `Automation picks this one up: on its next run Tubeline (automation) sets up its YouTube Shorts review.`;
      /* Studio's "Next:" sentence: the same decision, shorter */
      const next = connCut ? `Tubeline (automation) sets up its YouTube Shorts review on its next run, but it cannot send anything while ${rs.reason} (${lc(rs.fix.label)}).`
        : first ? `Tubeline (automation) sets up its YouTube Shorts review on its next run; your “Ask me first” rule for the first upload is on, so you then send it yourself on Publishing.`
        : miss.length ? `Tubeline (automation) sets up its YouTube Shorts review on its next run, waits there for your answer${miss.length > 1 ? 's' : ''} to ${and(miss.map(w => `“${w}”`))}, then ${goes}.`
        : a.askBefore?.anyLookAt ? `Tubeline (automation) sets up its YouTube Shorts review on its next run; if anything there is still to look at, it waits for you, else it ${goes}.`
        : plan.at ? `Tubeline (automation) uploads it to YouTube Shorts as Private on its next run, set to go public at your next free posting window (now ${nw}).`
        : `Tubeline (automation) sets up its YouTube Shorts review on its next run, but ${plan.why}, so it waits.`;
      /* R38: a title already sent to the channel word for word stops its review for him (the duplicate-title item): said now, from
       * the same check Publishing makes, so approving never reads as if nothing about the title will need him */
      const twinW = titleTwinWords(doc, v, T);
      return res('will_stage', `${head}${twinW}${then}${doc.mode === 'demo' ? ' Demo: simulated, and only while this page is open.' : ''}`, { stage: true, takeOver: to, jobId: to?.id || '', short: connCut ? 'Automation sets up its review; nothing can be sent now' : 'Automation picks it up', next: `${next}${twinW}`,
        thenSends: !connCut && !first && !!plan.at });
    }
    /* R37: a YouTube Shorts upload of this video automation does not have: why it is his, from the job it is about (never the
     * newest job whatever it is: that was the job being described, cited as its own earlier upload) */
    const took = cur && PUB_OPEN.includes(cur.status) && ((cur.log || []).some(l => /^You chose how it goes out yourself/.test(String(l.text || ''))) || (autoStaged(cur) && ownerChose(cur)));
    if (took) return res('owner_chose', `Automation leaves this one to you: Tubeline (automation) set it up, then you chose how it goes out yourself (${ACTION_WORDS[cur.action] || 'your choice'}), so it is yours to send. Automation never changes a choice you made.`, { jobId: cur.id, short: 'Yours to send: you chose how it goes out' });
    /* R39: the rule in ONE wording (ONE_UPLOAD_RULE), the sentence Settings' practice-copy card says, then why */
    const rule = `${ONE_UPLOAD_RULE} ${ONE_UPLOAD_WHY}`;
    if (earlier.length) {
      /* the rule: automation only picks up a video with no YouTube Shorts upload set up yet. The one that came first is named */
      const first = earlier[0], more = earlier.length - 1;
      return res('has_job', `Automation leaves this one to you: another YouTube Shorts upload of this video came first: ${uploadRef(doc, v, first)}${more ? ` (and ${more} more after it)` : ''}. ${rule} ${sendSelf(doc, cur, `${TT}, version ${T.version}`)}`,
        { jobId: cur?.id || '', earlierId: first.id, hold: sendHoldFor(doc, cur), short: `Yours to send: ${first.variantId ? `take ${takeOf(v, first.variantId)?.label || '?'}, version ${first.version}` : 'a demo record'} came first` });
    }
    if (cur && ctx.approving) return res('has_job', `Automation leaves this one to you: a YouTube Shorts upload of ${TT}, version ${T.version} was already set up: ${uploadRef(doc, v, cur)}. ${rule} ${sendSelf(doc, cur)}`, { jobId: cur.id, earlierId: cur.id, short: 'Yours to send: set up before', hold: sendHoldFor(doc, cur) });
    if (cur && PUB_OPEN.includes(cur.status) && !ctx.approving) {
      const did = (cur.log || []).find(l => /^(You |Marked as fine)/.test(String(l.text || '')));
      const before = !(ms(cur.createdAt) >= ms(v.approvedAt));
      return res('has_job', did ? `Automation leaves this one to you: you worked on its YouTube Shorts review yourself (${didWords(cur, did.text)}), and automation never takes over a review you changed. ${sendSelf(doc, cur)}`
        : before ? `Automation leaves this one to you: its YouTube Shorts review was set up before you approved ${TT}, version ${T.version}. ${ONE_UPLOAD_RULE} ${sendSelf(doc, cur)}`
          : `Automation leaves this one to you: it has its own YouTube Shorts review, which you opened. ${sendSelf(doc, cur)}`, { jobId: cur.id, short: 'Yours to send: you worked on its review', hold: sendHoldFor(doc, cur) });
    }
    if (cur && !ctx.approving) {
      /* his own upload of this take and version (or one he removed): said as what it is */
      const name = `take ${T.label}, version ${T.version}`, st = platformRecord(doc, v.id).entries.find(x => x.jobId === cur.id)?.statusWords || recStatus(doc, cur);
      if (cur.status === 'cancelled') return res('has_job', mineAuto(cur) ? `Automation leaves this one to you: you removed its YouTube Shorts upload of ${name} (${st}), and automation never sets up the same take and version again. ${sendSelf(doc, null)}`
        : `Automation leaves this one to you: you removed your YouTube Shorts upload of ${name} (${st}), and automation never sets up a take and version you removed. ${sendSelf(doc, null)}`, { jobId: cur.id, short: 'Yours to send: you removed its upload', hold: sendHoldFor(doc, null) });
      if (cur.status === 'failed') return res('has_job', `Automation leaves this one to you: you sent ${name} yourself and it ${st}. Automation never takes over an upload you sent; ${tryAgainWords(doc, cur)}`, { jobId: cur.id, short: 'Yours: your upload failed' });
      return res('you_sent', `You sent ${name} to YouTube Shorts yourself: ${st}. Automation never sends a take you sent.`, { jobId: cur.id, short: `Sent by you: ${clip(st, 80)}` });
    }
    return res('has_job', `Automation leaves this one to you: a YouTube Shorts upload of this video was already set up. ${ONE_UPLOAD_RULE} ${sendSelf(doc, cur)}`, { jobId: cur?.id || '', short: 'Yours to send: set up before', hold: sendHoldFor(doc, cur) });
  }
  /* automation has this upload: what it waits for, or what it does on its next run */
  const j = autoJob, x = { jobId: j.id };
  if (ctx.approving && T) {
    /* approving now, while automation has a review of this video: said for the take being approved, not for its old state */
    if (j.variantId === T.id && j.version === T.version) return res('will_stage', `Automation carries on with the YouTube Shorts review it set up for take ${T.label}, version ${T.version}: once nothing there needs you, it uploads it as Private, set to go public at your next free posting window.${connCut}`, { ...x, short: 'Automation carries on with it' });
    const old = takeOf(v, j.variantId);
    return res('needs_you', `Automation's YouTube Shorts review of this video is for take ${old?.label || '?'}, version ${j.version}. After you approve take ${T.label}, version ${T.version}, that review waits for you: set it up again for take ${T.label} on Publishing, where it starts with no answers, as a new review does.`, { ...x, short: 'Waiting for you: set it up again' });
  }
  if (j.status === 'held') return res('needs_you', `Automation is waiting for you: its YouTube Shorts upload is on hold (${clip(String(j.holdReason || 'something needs you').replace(/[.\s]+$/, ''), 200)}).`, { ...x, short: 'Waiting for you: on hold', log: `Waiting for you: on hold (${clip(j.holdReason, 160)}). Tubeline (automation) does not send it.` });
  if (ownerChose(j)) return res('owner_chose', `Automation leaves this one to you: you chose how it goes out yourself (${ACTION_WORDS[j.action] || j.action}), so it is yours to send. Automation never changes a choice you made.`, { ...x, short: 'Yours to send: you chose how it goes out' });
  const why = autoChooser(j, doc) ?? '', need = needsYou(j, doc), n = need.length;
  const lookN = (j.reviewItems || []).filter(r => r.severity === SEVERITY.WARN && !r.resolved).length;
  if (n) {
    const qs = STANDING.filter(([k]) => j[k] == null).map(([, w]) => w).filter(w => need.some(r => itemName(r).startsWith(w)));
    const onlyHow = n === 1 && need[0].id === 'action';
    const qWords = qs.length ? ` YouTube's ${qs.length === 1 ? 'question' : 'questions'} ${and(qs.map(w => `“${w}”`))} ${qs.length === 1 ? 'has' : 'have'} no answer: answer on Publishing, or set standing answers in Settings, Automation (Tubeline uses only answers you chose).` : '';
    /* R37: the rule that decides what happens once he has dealt with them comes FIRST, said whole, so it is never the part left
     * out; and automation is never said to send what that rule keeps for him */
    const rule = why === ASK_FIRST ? `Your “Ask me first” rule for the first upload is on${askFirstDefault(doc) ? ' (it comes switched on)' : ''}, so automation does not send its first YouTube Shorts upload by itself: once you have dealt with ${n === 1 ? 'it' : 'them'}, you choose how it goes out and send it yourself on Publishing, or switch that rule off in Settings, Automation.`
      : why === ASK_LOOK ? `You asked to be asked while anything is still to look at, so once you have dealt with ${n === 1 ? 'it' : 'them'} and looked at the rest, you choose how it goes out and send it yourself.`
      : why ? why
      : `Once you have dealt with ${n === 1 ? 'it' : 'them'}, Tubeline (automation) uploads it as Private on its next run, set to go public at your next free posting window.`;
    const thenSends = !why;
    if (onlyHow && why) return res('needs_you', `Automation is waiting for you: ${lc(why)}`,
      { ...x, items: need, short: why === ASK_FIRST ? 'Waiting for you: first upload is yours to send' : why === ASK_LOOK ? 'Waiting for you: things to look at' : `Waiting for you: ${needWords(n)}`, log: `Waiting for you: ${lc(why)}` });
    /* YouTube's unanswered questions are said in their own sentence; every other item is named whole, quoted */
    const named = need.filter(r => !qs.some(w => itemName(r).startsWith(w)));
    const head = `Automation is waiting for you: ${needWords(n)} in its YouTube Shorts review of ${TT}, version ${j.version}`;
    const words = named.length ? namedFit(900, `${head}: `, named.map(itemName), `.${qWords} ${rule}`) : `${head}.${qWords} ${rule}`;
    return res('needs_you', words,
      { ...x, items: need, thenSends, confirmNote: thenSends && doc.mode === 'demo' ? 'When you answer the last thing it waits for, Tubeline asks you first: it sends within a few seconds of that answer.' : '',
        short: why === ASK_FIRST ? `Waiting for you: ${needWords(n)}; first upload is yours to send` : `Waiting for you: ${needWords(n)}`,
        log: whole(`Waiting for you: ${needWords(n)}${why ? `. ${why}` : ' before Tubeline (automation) can schedule it.'}`, 300) });
  }
  if (why === ASK_FIRST) return res('ask_first', `Automation is waiting for you: your “Ask me first” rule for the first upload is on${askFirstDefault(doc) ? ' (it comes switched on)' : ''}, so you send automation's first YouTube Shorts upload yourself. Send this one on Publishing, or switch that rule off in Settings, Automation.`, { ...x, short: 'Waiting for you: first upload', log: `Waiting for you: ${lc(ASK_FIRST)}` });
  if (why === ASK_LOOK) return res('ask_look', `Automation is waiting for you: you asked to be asked while anything is still to look at, and its YouTube Shorts review has ${lookN === 1 ? '1 thing' : `${lookN} things`} to look at. Look at ${lookN === 1 ? 'it' : 'them'}, then send it yourself.`, { ...x, short: 'Waiting for you: things to look at', log: `Waiting for you: ${lc(ASK_LOOK)}` });
  const plan = windowPlan(doc, iso(Math.max(now, Date.now()) + LEAD_MS), j.id);
  if (why || !plan.at) {
    const w = !(a.windows || []).length ? 'no posting window is set' : !(a.perWeek > 0) ? 'it is set to 0 uploads a week' : 'no posting window is free in the next 3 weeks';
    return res('no_window', `Automation is waiting: ${w}. Change that in Settings, Automation, or send it yourself on Publishing.${w.startsWith('no posting window is free') ? ` ${capWords(doc)}` : ''}`, { ...x, short: 'Waiting: no free posting window',
      log: !(a.windows || []).length ? 'Waiting: no posting window is set.' : a.perWeek ? whole(`Waiting: no free posting window in the next 3 weeks. ${capWords(doc)}`, 300) : 'Waiting: automation is set to 0 uploads a week.' });
  }
  const sentRun = ctx.sentThisRun || 0;
  if (sentRun >= (a.maxPerRun || 1)) return res('per_run', `Automation sends at most ${a.maxPerRun || 1} each time it runs, and it has sent ${sentRun} on this run: this one is next, on its next run.`, { ...x, short: 'Next on its next run' });
  const sk = skipWords(plan, doc);
  return res('will_send', `Automation uploads it to YouTube Shorts as Private on its next run, set to go public at ${atWords(plan.at, doc)}, your next free posting window.${sk ? ` ${sk}` : ''} You can keep it private until then.${doc.mode === 'demo' ? ' Demo: simulated, and only while this page is open.' : ''}`,
    { ...x, sends: true, thenSends: true, at: plan.at, plan, short: `Goes out on its next run, public ${when(plan.at, doc)}`,
      next: `Tubeline (automation) uploads it to YouTube Shorts as Private on its next run, set to go public at ${atWords(plan.at, doc)}, your next free posting window.` });
}

/** A row's name in the Automation lists (R37): “Project”, with the YouTube title beside it when it differs. Overview names a
 *  failed upload the same way when another project shares its title. */
export const rowName = (project, title) => { const p = String(project || '').trim(), t = String(title || '').trim();
  return !p ? `“${t}”` : !t || norm(t) === norm(p) ? `“${p}”` : `“${p}” (YouTube title “${t}”)`; };
/** Automation, in one answer for every screen (Publishing's Automation card, Settings › Automation, Overview, and the Pause,
 *  Resume, "Stop asking you first?" and "Turn automation on?" dialogs).
 *  {state ('off'|'on'|'paused'|'stopped'), word, kind (chip), stop ('channel'|'connection'|''), reason, fix {label, href},
 *  headline (one line), nextWindow (ISO; only when on and nothing stops it), nextWords (with why sooner windows were skipped,
 *  the 15-minute lead included), rules: [lines that apply now], waiting: [{videoId, jobId, title, platform, reason, short, code,
 *  link}], skipped: [{videoId, title, reason, short, code, link}] (approved takes automation will NOT pick up), resumes: [same
 *  rows] (R38: while paused, exactly the takes Resume hands to automation, each with the plan's own words; R39: resume, what Resume
 *  then does with it, and at, when it goes public if Resume uploads it), scheduled:
 *  [{jobId, videoId, title, publishAt, at, who, whoWords, link}], where (demo or PC words), lastRunAt, pausedAt, pausedReason}.
 *  R39: opts.optIn, for the "Turn automation on?" dialog (doc = the workspace as turning it on leaves it): the rows' reasons are
 *  said before he turns it on, so `skipped` names each take approved before then that it leaves to him ("it only picks up takes
 *  approved after you turn it on, and take B was approved before that (11:09 AM)"), the sentence every later screen shows. */
export function automationStatus(doc, now = Date.now(), opts = {}) {
  const a = doc?.automation || {}, rs = runState(doc), demo = doc?.mode === 'demo', optIn = !!opts?.optIn;
  const word = { off: 'Off', on: 'On', paused: 'Paused', stopped: 'Stopped' }[rs.state], kind = rs.state === 'on' ? 'ok' : rs.state === 'off' ? 'idle' : 'warn';
  const where = demo ? 'Demo: simulated, and only while this page is open.' : 'Only while your PC is on.';
  const headline = rs.state === 'off' ? 'Off: nothing is sent on its own. Every upload waits for you to review it and send it.'
    : rs.state === 'paused' ? `Paused${a.pausedAt ? ` since ${when(a.pausedAt, doc)}` : ''}${a.pausedReason ? ` (your reason: “${clip(a.pausedReason, 120)}”)` : ''}: automation sets up nothing and starts sending nothing until you resume it.`
    : rs.stop === 'channel' ? `Stopped: ${rs.reason}. It does nothing on its own: it never follows a change of channel. Connect that channel again, or turn automation off and on again to use this one.`
    : rs.stop === 'connection' ? `Stopped: ${rs.reason}, so automation cannot send anything. It still sets up the review of each take you approve; nothing goes out until you sort that out (${lc(rs.fix.label)}).`
    : 'On: after you approve a take meant for YouTube, Tubeline (automation) sets up its YouTube Shorts review and, once nothing there needs you, uploads it as Private, set to go public at your next free posting window.';
  const on = rs.state === 'on', plan = on ? windowPlan(doc, iso(now + LEAD_MS)) : null;
  const rules = [];
  if (rs.state !== 'off') {
    const miss = standingMissing(doc), set = STANDING.filter(([k]) => typeof a.standing?.[k] === 'boolean');
    rules.push(miss.length === 3 ? 'No standing answers are set, so each automated upload waits on Publishing for your three answers: made for kids, altered or synthetic content, and paid product placement. You can set standing answers in Settings, Automation.'
      : miss.length ? `Standing answers you set: ${set.map(([k, w]) => `${w}: ${a.standing[k] ? 'Yes' : 'No'}`).join('; ')}. ${and(miss.map(w => `“${w}”`))} ${miss.length === 1 ? 'is' : 'are'} not set, so each automated upload waits on Publishing for that answer.`
        : `Standing answers you set: ${set.map(([k, w]) => `${w}: ${a.standing[k] ? 'Yes' : 'No'}`).join('; ')}. Tubeline uses them only for uploads automation sets up.`);
    if (a.askBefore?.firstOnPlatform && !autoFirstDone(doc)) rules.push(`Ask before the first upload${askFirstDefault(doc) ? ' (it comes switched on)' : ''}: automation's first YouTube Shorts upload waits for you to send it yourself.`);
    if (a.askBefore?.anyLookAt) rules.push('Ask before anything you have not looked at: an upload with anything still to look at waits for you to send it.');
    rules.push(`At most ${a.maxPerRun || 1} each time it runs, and at most ${Number(a.perWeek) || 0} ${Number(a.perWeek) === 1 ? 'Short' : 'Shorts'} going public a week (Monday to Sunday, ${zoneWords(doc)} time), counting every one you or automation scheduled.`);
    { const zn = zoneNote(doc); if (zn) rules.push(zn); }
    rules.push('It never makes anything public right away, never approves a take for you, and never posts to TikTok.');
  }
  const waiting = [], skipped = [], resumes = [];
  for (const v of doc?.videos || []) {
    if (!(v.platforms || []).includes('youtube')) continue;
    const p = automationPlanFor(doc, v.id, { now, optIn }); if (p.code === 'none' || p.code === 'off') continue;
    /* R37: each row names its project (Tubeline's name for it), and the YouTube title only beside it: practice copies share a title */
    const j = p.jobId ? jobOf(doc, p.jobId) : null, title = j?.title || approvedOf(v)?.title || v.title;
    const row = { videoId: v.id, jobId: p.jobId, title, project: v.title, name: rowName(v.title, title), platform: 'YouTube Shorts', reason: p.words, resume: p.resume || '', at: p.at || null, short: p.short, code: p.code, link: p.link };
    if (PLAN_WAITS.includes(p.code)) waiting.push(row);
    /* R38: while paused, the takes Resume hands to automation (the plan's own decision for the workspace as Resume leaves it) */
    else if (p.resumes) resumes.push(row);
    else if (PLAN_LEFT.includes(p.code)) {
      /* only a take still to send: one whose approved version is already on YouTube or on its way is not "left" */
      const ap = approvedOf(v); if (!ap) continue;
      const rec = platformRecord(doc, v.id).entries.filter(e => e.platform === 'youtube' && e.takeId === ap.id && e.version === ap.version);
      if (rec.some(e => e.onPlatform || e.going)) continue;
      skipped.push(row);
    }
  }
  /* R37: "Scheduled on YouTube" only once YouTube has it; an upload still being sent (or being checked) is listed apart, as that */
  const scheduled = (doc?.publishJobs || []).filter(j => j.platform === 'youtube' && j.status === 'scheduled' && ms(j.publishAt) > now && videoOf(doc, j.videoId))
    .sort((x, y) => ms(x.publishAt) - ms(y.publishAt))
    .map(j => { const who = whoOf(j), pv = videoOf(doc, j.videoId), ti = j.title || pv?.title || ''; return { jobId: j.id, videoId: j.videoId, title: ti, project: pv?.title || '', name: rowName(pv?.title || '', ti), publishAt: j.publishAt, at: atWords(j.publishAt, doc), who, whoWords: WHO_WORDS[who], whoLine: who === 'demo' ? 'demo record (nothing is really on YouTube)' : `scheduled ${WHO_WORDS[who]}`, status: j.status, link: `#/publishing/${j.videoId}?p=youtube` }; });
  const sending = sendingRows(doc, now), sendLine = sendingLine(sending, rs.state);
  return { state: rs.state, word, kind, stop: rs.stop, reason: rs.reason, fix: rs.fix, headline: sendLine ? `${headline} ${sendLine}` : headline, where,
    nextWindow: on && plan?.at ? plan.at : null, nextWords: on ? nextWindowWords(doc, now) : '', rules, waiting, skipped, resumes, scheduled, sending, sendingLine: sendLine,
    lastRunAt: a.lastRunAt || null, pausedAt: a.pausedAt || null, pausedReason: a.pausedReason || '', perWeek: Number(a.perWeek) || 0, maxPerRun: a.maxPerRun || 1 };
}
/** R39: what a change of automation's own rules (patch, as Settings saves it: {askBefore: {...}}, standing answers, windows, …)
 *  lets automation send by itself, worked out from the uploads really waiting, with the engine's own decision (automationPlanFor)
 *  read on the workspace as automation sees it running (runningDoc), before and after the change. The "Stop asking you first?"
 *  dialog lists it, so it names every take the change releases and when it goes public (it said "No upload waiting now would go
 *  out because of this change" while paused, and Resume then uploaded the take at once). Uploads are taken in the engine's order,
 *  and each one it would send takes its window before the next one is worked out, as on its runs.
 *  {state, sends: [{videoId, jobId, project, label, version, at, words}], later: [same, with words], none}. */
export function ruleChangeSends(doc, patch = {}, now = Date.now()) {
  const a = doc?.automation || {}, state = runState(doc).state;
  const after = { ...doc, automation: { ...a, ...patch, askBefore: { ...(a.askBefore || {}), ...(patch.askBefore || {}) }, standing: { ...(a.standing || {}), ...(patch.standing || {}) } } };
  let B = runningDoc(doc, now), F = runningDoc(after, now);
  const sends = [], later = [], per = Math.max(1, Number(a.maxPerRun) || 1);
  const lead = (n) => state === 'on' ? `${cap(runWords(Math.floor(n / per) + 1))}, Tubeline (automation)` : 'When automation is on, it';
  for (const id of engineOrder(doc)) {
    const v = videoOf(doc, id); if (!v || !(v.platforms || []).includes('youtube')) continue;
    const pb = automationPlanFor(B, id, { now }), pf = automationPlanFor(F, id, { now });
    const j = pf.jobId ? jobOf(F, pf.jobId) : null, T = j ? takeOf(v, j.variantId) : approvedOf(v), ver = j ? j.version : T?.version;
    const staged = (p) => p.code === 'will_stage' && p.thenSends, what = takeWhat(v, T?.label, ver, true);
    const row = { videoId: id, jobId: pf.jobId || '', project: v.title, label: T?.label || '', version: ver };
    if (pf.sends && !pb.sends) sends.push({ ...row, at: pf.at, words: `${lead(sends.length)} ${sendClause(F, what, pf.at)}.` });
    else if (staged(pf) && !staged(pb) && !pb.sends) { const at = windowPlan(F, iso(now + LEAD_MS)).at;
      sends.push({ ...row, at, words: `${lead(sends.length)} sets up the YouTube Shorts review of ${what}, then ${sendClause(F, 'it', at)}.` }); }
    else if (pf.code === 'needs_you' && pf.thenSends && !pb.thenSends && !pb.sends) later.push({ ...row, at: null,
      words: `${cap(what)} no longer waits for you to send it: once nothing in its review needs you (${needWords(pf.items.length)} now), ${state === 'on' ? 'Tubeline (automation)' : 'automation, when it is on,'} ${sendClause(F, 'it', null)}.` });
    B = tookWindow(B, pb, now); F = tookWindow(F, pf, now);
  }
  return { state, sends, later, none: sends.length || later.length ? '' : 'No upload waiting now would go out because of this change.' };
}
/** The scheduled releases in one sentence: "1 upload is already scheduled on YouTube and will still go public at its time
 *  unless you keep it private: “Title” (Tue, Dec 8, 9:00 AM, US Central time, by you)." */
export function scheduledWords(doc, now = Date.now()) {
  const st = automationStatus(doc, now), s = st.scheduled, n = s.length, g = st.sending.length ? ` ${goingWords(st.sending)}` : '';
  if (!n) return g ? `Nothing is scheduled on YouTube yet.${g}` : 'Nothing is scheduled on YouTube, so nothing will go public on its own.';
  return `${n === 1 ? '1 upload is' : `${n} uploads are`} already scheduled on YouTube and will still go public at ${n === 1 ? 'its time' : 'their times'} unless you keep ${n === 1 ? 'it' : 'them'} private: ${s.map(x => `${x.name || `“${x.title}”`} (${x.at}, ${x.who === 'demo' ? 'demo record' : `scheduled ${x.whoWords}`})`).join('; ')}.${g}`;
}
/** R37: YouTube uploads that will go public but are still being sent (or being checked whether they arrived): not on YouTube yet,
 *  so never "scheduled on YouTube" and never "already goes public". [{jobId, videoId, title, project, name, publishAt, at, who,
 *  whoWords, words, status, link}], soonest first. Pausing or turning automation off does not stop them. */
export function sendingRows(doc, now = Date.now()) {
  return (doc?.publishJobs || []).filter(j => j.platform === 'youtube' && ON_ITS_WAY.includes(j.status) && (j.action === 'schedule' || j.action === 'publish') && videoOf(doc, j.videoId))
    .sort((x, y) => (ms(x.publishAt || x.sentAt) || 0) - (ms(y.publishAt || y.sentAt) || 0))
    .map(j => { const who = whoOf(j), pv = videoOf(doc, j.videoId), ti = j.title || pv?.title || '', D = j.demo ? ' (demo)' : '', by = who === 'automation' ? 'by Tubeline (automation)' : 'by you';
      const at = j.action === 'schedule' && j.publishAt ? atWords(j.publishAt, doc) : '';
      const words = j.status === 'uncertain' ? `sent${D} ${by}; Tubeline is checking whether it arrived. If it did, ${at ? `it goes public at ${at}` : 'it is public'}`
        : `being sent now${D} ${by}, ${at ? `set to go public at ${at} once it arrives` : 'to go public as soon as it arrives'}`;
      return { jobId: j.id, videoId: j.videoId, title: ti, project: pv?.title || '', name: rowName(pv?.title || '', ti), publishAt: at ? j.publishAt : null, at, who, whoWords: WHO_WORDS[who], words, status: j.status, link: `#/publishing/${j.videoId}?p=youtube` }; });
}
/** One row after a lead-in that already says "being sent now": "“X”, by Tubeline (automation), set to go public at T once it
 *  arrives" (a row still being checked keeps its own words). */
const goingDemo = (rows) => rows.length && rows.every(r => /\(demo\)/.test(r.words)) ? ' (demo)' : '';
const allChecking = (rows) => rows.length > 0 && rows.every(r => r.status === 'uncertain');
const goingRow = (r, rows) => `${r.name}, ${r.status !== 'uncertain' ? r.words.replace(/^being sent now(?: \(demo\))? /, '')
  : allChecking(rows) ? r.words.replace(/^sent(?: \(demo\))? /, '') : r.words.replace(/^sent \(demo\) /, 'sent ')}`;
const goingRows = (rows) => rows.map(r => goingRow(r, rows)).join('; ');
/** The uploads still being sent, in one sentence: "Being sent now (demo), not on YouTube yet: “X”, by Tubeline (automation), set to
 *  go public at T once it arrives." One sent and being checked: "Sent (demo), not confirmed on YouTube yet: “X”, by you; Tubeline is
 *  checking whether it arrived. If it did, it goes public at T." */
const goingWords = (rows) => !rows.length ? '' : `${allChecking(rows) ? `Sent${goingDemo(rows)}, not confirmed on YouTube yet` : rows.some(r => r.status === 'uncertain')
  ? `Being sent or checked now${goingDemo(rows)}, not on YouTube yet` : `Being sent now${goingDemo(rows)}, not on YouTube yet`}: ${goingRows(rows)}.`;
/** The same, for automation's headline: while it is not on, said as something that carries on. */
function sendingLine(rows, state) {
  if (!rows.length) return '';
  if (state === 'on') return goingWords(rows);
  const one = rows.length === 1;
  return `${one ? 'One upload was' : `${rows.length} uploads were`} already on ${one ? 'its' : 'their'} way${goingDemo(rows)}, so ${one ? 'it carries' : 'they carry'} on, not on YouTube yet: ${rows.map(r => goingRow(r, [])).join('; ')}.`;
}

/** R37: every take he approved during the pause going on now, from the activity list (his approvals since automation was paused),
 *  for the Resume dialog. Each stays his to send (R35); one he already sent, or approved and then replaced, is said as that, so the
 *  dialog never says "you approved no take" when he did.
 *  {since (ISO or null), rows: [{videoId, project, label, version, at, state ('yours'|'sent'|'replaced'), words}], head, none}. */
export function approvalsWhilePaused(doc) {
  const a = doc?.automation || {}, gap = autoGaps(doc).find(g => g.kind === 'paused' && g.to === Infinity);
  if (!a.enabled || !a.paused || !gap) return { since: null, rows: [], head: '', none: '' };
  const since = iso(gap.from), seen = new Set(), rows = [];
  const evs = (doc.audit || []).filter(e => e.action === 'studio.approve' && ms(e.at) >= gap.from).sort((x, y) => ms(y.at) - ms(x.at));
  for (const e of evs) {
    const v = videoOf(doc, e.target), m = /^Approved take (\w+) \(version (\d+)\)/.exec(String(e.detail || ''));
    if (!v || !m) continue;
    const label = m[1], version = Number(m[2]), key = `${v.id}:${label}:${version}`; if (seen.has(key)) continue; seen.add(key);
    const ap = approvedOf(v), cur = !!ap && ap.label === label && ap.version === version, name = `take ${label}, version ${version}`;
    const out = platformRecord(doc, v.id).entries.filter(x => x.platform === 'youtube' && x.label === label && x.version === version && (x.onPlatform || x.going));
    const sent = out[out.length - 1] || null;
    const state = sent ? 'sent' : cur ? 'yours' : 'replaced';
    const words = sent ? `You approved ${name} on ${when(e.at, doc)}. Already sent ${sent.whoWords} on YouTube Shorts: ${sent.statusWords}.`
      : cur ? (() => { const p = automationPlanFor(doc, v.id); return p.code === 'approved_paused' ? p.words : `You approved ${name} on ${when(e.at, doc)}. It stays yours to send, also after you resume automation: review and send it yourself on Publishing.`; })()
      : `You approved ${name} on ${when(e.at, doc)}; it is no longer the approved take, so nothing of it is waiting to be sent.`;
    rows.push({ videoId: v.id, project: v.title, label, version, at: e.at, state, words, link: `#/publishing/${v.id}?p=youtube` });
  }
  rows.reverse();
  const n = rows.length, waiting = rows.filter(r => r.state === 'yours').length;
  const head = n ? `While automation was paused (since ${when(since, doc)}), you approved ${n === 1 ? '1 take' : `${n} takes`}. A take approved while it was paused stays yours to send, also after you resume it.${waiting ? '' : n === 1 ? ' It is no longer waiting for you to send it.' : ' None of them is still waiting for you to send it.'}` : '';
  return { since, rows, head, none: n ? '' : `You have approved no take since you paused automation (${when(since, doc)}).` };
}
/** R37: the approved take's places for Studio's summary, from the one record and the one automation answer: done (on the platform,
 *  or made ready for his phone), going (being sent now: under "Still to do", never "Already done"), todo (the rest), and the plan
 *  (automationPlanFor) whose `next` sentence says what automation does with YouTube. autoYT: automation takes the YouTube upload
 *  (it is still to do there and the plan acts on it), so nothing may say "nothing is sent until you do" about YouTube. */
export function approvedPlaces(doc, videoId, targets = null) {
  const v = videoOf(doc, videoId), t = approvedOf(v), out = { done: [], going: [], todo: [], phone: [], plan: null, autoYT: false };
  if (!v || !t) return out;
  const tg = targets || v.platforms || ['youtube'], rec = platformRecord(doc, v.id).entries;
  for (const p of tg) {
    const es = rec.filter(e => e.platform === p && e.takeId === t.id && e.version === t.version && e.status !== 'cancelled'), e = es[es.length - 1] || null;
    (e && ['scheduled', 'live', 'private_done', 'phone'].includes(e.status) ? out.done : e && e.going ? out.going : out.todo).push(p);
    /* R39: done for Tubeline (nothing left to send), but not on the platform: made ready for his phone, waiting for him to post it */
    if (e && e.status === 'phone') out.phone.push(p);
  }
  out.plan = tg.includes('youtube') ? automationPlanFor(doc, v.id) : null;
  /* R38: paused counts only when Resume hands it to automation (plan.resumes): a take it would not pick up is his, as while it runs */
  out.autoYT = !!out.plan && out.todo.includes('youtube') && (out.plan.picks || out.plan.resumes || out.plan.code === 'stopped');
  return out;
}

/* ---------- self check (a scratch copy of the workspace: never the real one) ---------- */
/** Runs the real store.ACTIONS on a scratch copy: a second instance of store.js (its own module URL) loaded with a fake live
 *  adapter that saves nothing, so the owner's workspace and browser storage are never touched. The engine runs on a fake clock
 *  (no timers). Async because the scratch store loads like the real one. Returns {ok, pass: [...], fail: [...]}. */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  const seen = { items: [], lines: [] };
  try {
    await PD.ready;
    if (!PD.seedFor({ seed: 'moon' })) return { ok: false, pass, fail: ['The example project (moon) did not load'] };
    const S = await import('./store.js?publish-selfcheck');
    const base = scratchDoc();
    const loadScratch = async (d) => { await S.load({ mode: 'live', liveAdapter: { load: async () => JSON.parse(JSON.stringify(d)), save: async () => {} } }); S.get().mode = 'demo'; };
    await loadScratch(base);
    const api = { get: S.get, ACTIONS: S.ACTIONS, subscribe: S.subscribe }, A = S.ACTIONS;
    let mem = newMem();   // one per page load: a reload starts a new one
    guardActions(api);
    let now = Date.now();
    const J = (id) => jobOf(S.get(), id), D = () => S.get();
    const run = (n = 1, step = TICK_MS) => { for (let i = 0; i < n; i++) { now += step; tick(api, now, mem); for (const j of D().publishJobs) if (PUB_OPEN.includes(j.status)) { const its = reviewItems(j, D()); seen.items.push(...its); } } };
    const items = (id) => J(id).reviewItems, item = (id, rid) => items(id).find(r => r.id === rid);
    const openBlocks = (id) => items(id).filter(r => r.severity === SEVERITY.BLOCK && !r.resolved);
    const readyRule = () => D().publishJobs.filter(j => PUB_OPEN.includes(j.status)).every(j => (j.status === 'ready') === !j.reviewItems.some(r => r.severity === SEVERITY.BLOCK && !r.resolved));
    const takeA = () => D().videos.find(v => v.id === 'vid_d6').variants[0];

    /* R39: one rule for "the same title" (case and punctuation aside), and one list of what is on the channel: the scheduled demo
     *      record "Can you hear a black hole?" is on it, so Studio and Publishing can never disagree about it */
    { const bh = titleOnChannel(D(), 'vid_d6', { ...takeA(), title: 'Can You Hear a Black Hole' }), cu = channelUploads(D(), { videoId: 'vid_d6' });
      ok(titleKey('Moon Gone, Giant Wave? Three Myths Checked') === titleKey('moon gone giant wave three myths checked') && titleKey('What If the Moon Disappeared Tonight?') === titleKey('What if the Moon disappeared tonight')
        && titleKey('Moon Gone? Giant Wave') !== titleKey('Moon Gone, Giant Wave? Three Myths Checked') && titleKey('Don’t look up') === titleKey('Dont look up!'),
        'R39: two titles are the same when they match word for word, case and punctuation aside');
      ok(bh.length === 1 && bh[0].jobId === 'pub_d3' && bh[0].record && /^scheduled to go public at /.test(bh[0].state) && cu.some(x => x.title === 'Can you hear a black hole?') && cu.some(x => x.jobId === 'pub_d1') && !cu.some(x => /Moon disappeared/.test(x.title)),
        `R39: the channel's uploads include the scheduled demo record, found by a take with that title in other case and punctuation (${bh.map(x => x.state).join(' | ')})`);
      /* R40: the one judge (titles.js) says "word for word" for a title that differs only in case and punctuation, in Studio's
       *      finding and on Publishing alike, and "shares most of its words" only for a near one */
      const t0 = { ...takeA(), title: 'can you hear a BLACK hole!!' }, c0 = TITLES.titleCheck(D(), PD.titleOf(t0, videoOf(D(), 'vid_d6'), D()));
      const f0 = PD.runChecks(t0, D()).find(f => f.check === 'originality'), w0 = TITLES.titleWords(c0);
      const cn = TITLES.titleCheck(D(), { videoId: 'vid_d6', variantId: t0.id, version: 1, title: 'Can you hear a black hole in space at night?' });
      ok(c0.kind === 'same' && c0.severity === 'block' && c0.same.some(x => x.jobId === 'pub_d3') && f0?.severity === SEVERITY.BLOCK && f0.message === w0.message && f0.fix === w0.fix
        && /is word for word the title of another upload sent to /.test(f0.message) && !/shares most/.test(f0.message) && w0.placeholder === TITLES.SAME_PLACEHOLDER && w0.fix.startsWith(TITLES.SAME_FIX)
        && cn.kind === 'near' && /^The title shares most of its words with “/.test(TITLES.titleWords(cn).message) && !/word for word/.test(TITLES.titleWords(cn).message),
        `R40: case and punctuation differences count as word for word, in Studio's own finding (${f0?.message})`);
      /* R44: a near match says in one sentence why it is "Needs you" or "Look at this", from the judge's own severity and share */
      const nw = nearWhy(cn), lo = { ...cn, severity: 'warn', near: { ...cn.near, o: 0.4 } }, hi = { ...cn, severity: 'block', near: { ...cn.near, o: 0.75 } };
      ok(new RegExp(`^${cn.severity === 'block' ? 'Needs you' : 'Look at this'}, not `).test(nw) && /^Needs you, not “Look at this”: the two titles share 75% of their main words, and Tubeline asks you to decide only at 60% or more, whichever take or copy the other title belongs to\.$/.test(nearWhy(hi))
        && /^Look at this, not “Needs you”: the two titles share 40% of their main words/.test(nearWhy(lo)) && nearWhy(c0) === '' && nearWhy(hi).length + 75 <= 300, `R44: why a near title needs him or is only to look at, in one sentence (${nw})`); seen.lines.push(nw); }
    /* 1. approve the Moon take A, stage YouTube */
    ok(A.approveTake('vid_d6', takeA().id) === '', 'the example take A is approved in the scratch copy');
    /* R39: turning automation on names each take approved before then that it leaves to him, said before he turns it on */
    { await new Promise(r => setTimeout(r, 5));   // turned on after the approval, as in the dialog
      const pre = runningDoc(D()), oi = automationStatus(pre, Date.now(), { optIn: true }), row = oi.skipped.find(x => x.videoId === 'vid_d6');
      /* Settings' dialog previews it with an entry the store never writes (no id); once really on, the entry has its id */
      const asSettings = { ...pre, audit: pre.audit.map(e => e.id === 'on-preview' ? { ...e, id: '' } : e) }, really = { ...pre, audit: pre.audit.map(e => e.id === 'on-preview' ? { ...e, id: 'ev_selfcheck_on' } : e) };
      const sRow = automationStatus(asSettings).skipped.find(x => x.videoId === 'vid_d6'), later = automationStatus(really).skipped.find(x => x.videoId === 'vid_d6');
      ok(oi.state === 'on' && row?.code === 'before_on' && /^Automation leaves this one to you: it only picks up takes approved after you turn it on, and take A was approved before that \([^)]+\)\. Review and send it yourself on Publishing\.$/.test(row.reason)
        && sRow?.reason === row.reason && /after you turned it on \([^)]+\)/.test(later?.reason || '') && later.reason.replace(/ after you turned it on \([^)]+\)/, ' after you turn it on') === row.reason,
        `R39: the "Turn automation on?" dialog can name the take approved before it, in the words every later screen shows (${row?.reason})`); seen.lines.push(row?.reason || ''); }
    const yj = A.stagePublish('vid_d6', 'youtube'); run(1);
    ok(!!yj && J(yj).status === 'review', `staging makes a YouTube job in review (${J(yj)?.status})`);
    ok(['kids', 'synthetic', 'paid'].every(k => item(yj, k)?.severity === SEVERITY.BLOCK && !item(yj, k).canMarkFine), 'made for kids, synthetic content and paid placement must be answered (blocks, no Mark as fine)');
    ok(item(yj, 'paid').source === SOURCES.revisions && item(yj, 'synthetic').source === SOURCES.synthetic && item(yj, 'yt-length')?.source === SOURCES.shortsLength, 'platform rules carry their first-party source');
    ok(item(yj, 'voice')?.severity === SEVERITY.WARN && /not something to publish for real/.test(item(yj, 'voice').message), 'the demo voice says plainly the demo cut is not for real publishing');
    ok(item(yj, 'claims-pf_selfcheck1')?.severity === SEVERITY.INFO && /Your reason: “I read it at that speed”/.test(item(yj, 'claims-pf_selfcheck1').message), `a Studio check marked as fine shows his reason (${item(yj, 'claims-pf_selfcheck1')?.message})`);
    ok(item(yj, 'music')?.kind === 'music' && item(yj, 'fonts')?.kind === 'rights' && /SIL Open Font License/.test(item(yj, 'fonts').message), 'music and font rights are listed from the take\'s provenance');
    ok(!items(yj).some(r => r.id.startsWith('own-')), 'Tubeline\'s own title and description make no "you wrote this" items');
    ok(item(yj, 'action')?.severity === SEVERITY.BLOCK && /^Who can see it, and when: not chosen yet\./.test(item(yj, 'action').message) && /&field=action$/.test(item(yj, 'action').go) && item(yj, 'action').source === SOURCES.insert && !item(yj, 'action').canMarkFine,
      `how it goes out is a block until he chooses, with a link to that field (${item(yj, 'action')?.message})`);
    A.setPublishFields(yj, { madeForKids: false, synthetic: false, paidPlacement: false }); run(1);
    ok(J(yj).status === 'review' && openBlocks(yj).map(r => r.id).join() === 'action' && !J(yj).log.some(l => /^Review complete/.test(l.text)),
      `answers given but how it goes out not chosen: not ready, and "Review complete" is not said yet (${J(yj).status}: ${openBlocks(yj).map(r => r.id).join()})`);
    A.setPublishFields(yj, { action: 'upload_private' }); run(1);
    const rcAt = J(yj).log.findIndex(l => /^Review complete: ready to send$/.test(l.text)), chAt = J(yj).log.findIndex(l => /^You changed .*\baction\b/.test(l.text));
    ok(J(yj).status === 'ready' && readyRule() && chAt >= 0 && rcAt > chAt, `chosen: ready, and "Review complete: ready to send" comes after the choice (${J(yj).status}, line ${rcAt} after ${chAt})`);

    /* 2. owner lines */
    A.setPublishFields(yj, { title: 'Moon Gone: Seven Big Changes' }); run(1);
    const own = items(yj).find(r => r.id.startsWith('own-'));
    ok(own?.severity === SEVERITY.BLOCK && own.kind === 'metadata' && own.canMarkFine && own.message === `The title: “Moon Gone: Seven Big Changes”. ${OWN_LINE}` && /&field=title$/.test(own.go) && J(yj).status === 'review',
      `a title he wrote is a block with Studio's words, Mark as fine allowed, and a link that focuses the title (${own?.message} | ${own?.go})`);
    ok(A.resolveReviewItem(yj, own.id, 'Checked NASA\'s Moon pages myself'), 'he can mark his line as fine with a reason'); run(1);
    ok(J(yj).status === 'ready' && item(yj, own.id).resolved, 'with his reason, the job is ready');
    const ew0 = effectWords(J(yj), 'upload_private', D());
    ok(ew0.onWord.some(l => /Moon Gone: Seven Big Changes/.test(l) && /Your reason: “Checked NASA's Moon pages myself”/.test(l)) && ew0.onWord.some(l => /^Watching: /.test(l)),
      `the confirm dialog lists what goes out on his word, with his reason, and what he watched (${ew0.onWord.join(' | ').slice(0, 300)})`);
    const fineL = J(yj).log.find(l => l.text.startsWith('Marked as fine by you: '));
    ok(/^Marked as fine by you: the title line “Moon Gone: Seven Big Changes”\. Your reason: “Checked NASA's Moon pages myself”$/.test(fineL?.text || '') && !J(yj).log.some(l => /^Marked as fine: /.test(l.text)) && D().audit.some(e => e.action === 'publish.resolve' && /marked as fine by you: the title line “Moon Gone: Seven Big Changes”\. Your reason: “Checked NASA's Moon pages myself”$/.test(e.detail)),
      `the log and the activity say what he marked as fine in full, never cut off (${fineL?.text})`);
    A.setPublishFields(yj, { title: takeA().title }); run(1);
    ok(!items(yj).some(r => r.id.startsWith('own-')) && J(yj).status === 'ready', 'his line gone (Tubeline\'s title back): nothing of his to flag');
    /* R35: a source he adds is logged as a source, never as "Marked as fine" */
    A.setPublishFields(yj, { title: 'Moon Gone: Seven Big Changes' }); run(1);
    const own2 = items(yj).find(r => r.id.startsWith('own-'));
    ok(!!own2 && !own2.resolved && A.resolveReviewItem(yj, own2.id, 'Source: https://science.nasa.gov/moon/'), 'he can add a source for his line'); run(1);
    const srcL = J(yj).log[J(yj).log.findIndex(l => /^You added a source for /.test(l.text))]?.text || '';
    ok(/^You added a source for the title line “Moon Gone: Seven Big Changes”: “https:\/\/science\.nasa\.gov\/moon\/”\. Tubeline does not open it; it goes out on your word\.$/.test(srcL) && !J(yj).log.slice(-4).some(l => /^Marked as fine/.test(l.text)) && /you added a source for the title line/.test(D().audit.filter(e => e.action === 'publish.resolve').pop()?.detail || ''),
      `an added source is logged as a source (${srcL})`); seen.lines.push(srcL, fineL?.text || '');
    const srcW = (effectWords(J(yj), 'upload_private', D()).onWord || []).find(l => /Moon Gone: Seven Big Changes/.test(l)) || '';
    ok(/Your source: “https:\/\/science\.nasa\.gov\/moon\/”\. Tubeline does not open it\.$/.test(srcW) && !/Your reason: “Source: /.test(srcW), `the confirm dialog says an added source as a source, not as a reason (${srcW})`);
    A.setPublishFields(yj, { title: takeA().title }); run(1);

    /* 3. account protection: wrong channel, expired sign-in, put back */
    ok(tryProblem(api, yj, 'wrong_channel') === '', 'wrong channel can be tried'); run(1);
    ok(J(yj).status === 'held' && /^This was set up for Pocket Physics \(demo\)\. YouTube is now connected to Second Channel \(demo\)\.$/.test(J(yj).holdReason), `wrong channel holds the job (${J(yj).holdReason})`);
    ok(A.confirmSend(yj, 'upload_private') !== '' && actionBlock(J(yj), 'upload_private', D()) !== '', 'a held job cannot be sent');
    ok(tryProblem(api, yj, 'put_back') === '', 'put it back'); run(1);
    ok(J(yj).status === 'ready' && D().connections.youtube.channelId === DEMO_CHANNEL.id && D().connections.youtube.verifiedChannelId === DEMO_CHANNEL.id, 'put back: the channel and its confirmation are as they were, and the job is ready again');
    tryProblem(api, yj, 'signin_expired'); run(1);
    ok(J(yj).status === 'held' && /sign-in has expired \(simulated\)/.test(J(yj).holdReason) && item(yj, 'conn')?.go === '#/settings/connections', `expired sign-in holds, with a way to Settings, Connections (${J(yj).holdReason})`);
    tryProblem(api, yj, 'put_back'); run(1);
    ok(J(yj).status === 'ready' && D().connections.youtube.status === CONN.OK, 'sign-in put back: ready again');
    /* R44: Put it back undoes only the problem it names. Both connection problems on at once: each one restores only its own part
     * of the connection, and says so; a step problem is taken back on its own; a note is shown only on its job and platform */
    { ok(tryProblem(api, yj, 'signin_expired') === '' && tryProblem(api, yj, 'wrong_channel') === '' && tryProblem(api, yj, 'drop_lost') === '', 'R44: sign-in, channel and a step problem all on at once'); run(1);
      const po = problemOptions(J(yj), D()).filter(x => x.key.startsWith('put_back:')).map(x => x.label);
      ok(po.length === 3 && po.includes('Put it back: Sign-in expires') && po.includes('Put it back: Another channel is connected') && po.includes('Put it back: Connection drops, the upload did not arrive'),
        `R44: one Put it back per problem, each naming its problem (${po.join(' | ')})`);
      const tk = D().publishJobs.find(j => j.platform === 'tiktok' && j.videoId === J(yj).videoId) || { ...J(yj), id: 'x', platform: 'tiktok' };
      ok(!problemsOnJob(D(), { ...tk, problem: '' }).length && !problemsOnJob(D(), { ...J(yj), id: 'other-job', problem: '' }).length, 'R44: the notes show only on the job (and platform) they were tried on');
      ok(tryProblem(api, yj, 'put_back:signin_expired') === '' && D().connections.youtube.status === CONN.OK && D().connections.youtube.channelId === SECOND_CHANNEL.id && J(yj).problem === 'drop_lost'
        && /^Put back \(demo\): “Sign-in expires” is undone: the YouTube sign-in is as it was\. Still on: “Another channel is connected” and “Connection drops, the upload did not arrive”\.$/.test(lastLine(J(yj))),
        `R44: Put it back (sign-in) undoes only the sign-in, and says what is still on (${lastLine(J(yj))})`); seen.lines.push(lastLine(J(yj)));
      ok(tryProblem(api, yj, 'put_back:drop_lost') === '' && !J(yj).problem && D().connections.youtube.channelId === SECOND_CHANNEL.id && /^Put back \(demo\): “Connection drops, the upload did not arrive” is taken back before it happened\. Still on: “Another channel is connected”\.$/.test(lastLine(J(yj))),
        `R44: Put it back (step) takes back only that problem (${lastLine(J(yj))})`); seen.lines.push(lastLine(J(yj)));
      ok(tryProblem(api, yj, 'put_back:wrong_channel') === '' && D().connections.youtube.channelId === DEMO_CHANNEL.id && D().connections.youtube.verifiedChannelId === DEMO_CHANNEL.id && !D().ui.pubProblem
        && /^Put back \(demo\): “Another channel is connected” is undone: YouTube is connected to Pocket Physics \(demo\) again\.$/.test(lastLine(J(yj))), `R44: Put it back (channel) restores the channel and its confirmation (${lastLine(J(yj))})`);
      ok(tryProblem(api, yj, 'put_back') === 'Nothing to put back.' && tryProblem(api, yj, 'put_back:signin_expired') !== '', 'R44: nothing left to put back is said');
      run(1);
      /* a real reconnect (he signs in again in Settings) ends the simulated problem: its note is forgotten by the engine's next run */
      tryProblem(api, yj, 'signin_expired'); run(1);
      A.setConnection('youtube', { status: CONN.OK, error: '', lastOkAt: iso(Date.now()) }); ok(!problemsOnJob(D(), J(yj)).length, 'R44: after a real reconnect the note is gone at once');
      run(1); ok(!D().ui.pubProblem && !problemOptions(J(yj), D()).some(x => x.key.startsWith('put_back')), 'R44: and the engine forgets it on its next run'); run(1);
      ok(J(yj).status === 'ready', 'R44: ready again after the reconnect'); }

    /* 4. effect words */
    A.setPublishFields(yj, { publishAt: iso(Date.now() + 3 * 864e5) });
    const ews = effectWords(J(yj), 'schedule', D()), all = ews.lines.join(' ');
    ok(all.includes('Pocket Physics (demo)') && /as Private/.test(all) && /Public at /.test(all) && all.includes(', US Central (Chicago) time') && !all.includes('America/') && /your PC can be off/.test(all) && ews.confirm === 'Schedule' && !ews.blocked,
      `effect words name the account, visibility, time and time zone (${ews.lines[0]})`);
    ok(ews.units === 50 && ews.uploads === 1 && ews.unitsParts.upload === 1 && ews.unitsParts.shared === 50 && /1 of the 100 uploads/.test(ews.unitsWords) && /50 of the 10,000/.test(ews.unitsWords) && /two separate allowances/.test(ews.unitsWords),
      `daily allowance estimate, the two allowances kept apart (${ews.uploads} upload, ${ews.units} units: ${ews.unitsWords})`);
    A.setPublishFields(yj, { captionFile: true });
    ok(effectWords(J(yj), 'upload_private', D()).units === 450 && /400 more of those 10,000/.test(effectWords(J(yj), 'upload_private', D()).unitsWords), 'a caption file adds 400 to the shared allowance, not to the uploads');
    A.setPublishFields(yj, { captionFile: false, publishAt: null });
    ok(/Public right away: anyone can watch it\./.test(effectWords(J(yj), 'publish', D()).lines.join(' ')), 'publish says it is public right away');
    /* the release time belongs to "Schedule": past or missing, it stops sending, and the review says so (never "does not stop sending") */
    A.setPublishFields(yj, { action: 'schedule', publishAt: iso(Date.now() - 3600e3) }); run(1);
    ok(item(yj, 'publish-time')?.severity === SEVERITY.BLOCK && J(yj).status === 'review' && /has passed/.test(actionBlock(J(yj), 'schedule', D())) && A.confirmSend(yj, 'schedule') !== '',
      `a past release time is a block, and the send says why (${item(yj, 'publish-time')?.message} | ${actionBlock(J(yj), 'schedule', D())})`);
    A.setPublishFields(yj, { publishAt: null }); run(1);
    ok(/not picked yet/.test(item(yj, 'publish-time')?.message || '') && J(yj).status === 'review' && actionBlock(J(yj), 'schedule', D()) === 'Pick a release time first.', 'schedule with no time picked: a block until he picks one');
    A.setPublishFields(yj, { action: 'upload_private' }); run(1);
    ok(!item(yj, 'publish-time') && J(yj).status === 'ready', 'another way chosen: no time needed, ready again');
    seen.lines.push(...ews.lines, ews.unitsWords, ...ew0.onWord, ...effectWords(J(yj), 'publish', D()).lines, ...effectWords(J(yj), 'upload_private', D()).lines);

    /* 5. send: the example's first upload drops (simulated), is reconciled (found), and is never uploaded twice */
    run(1);
    const ewEx = effectWords(J(yj), 'upload_private', D()); seen.lines.push(...ewEx.lines);
    ok(ewEx.lines.includes(EXAMPLE_NOTE), 'the confirm dialog says before sending that the example\'s first upload shows a simulated drop');
    ok(A.confirmSend(yj, 'upload_private') === '', 'upload privately is sent');
    ok(A.confirmSend(yj, 'upload_private') !== '', 'the same job cannot be sent twice');
    ok(A.stagePublish('vid_d6', 'youtube') === yj && D().publishJobs.filter(j => j.idempotencyKey === J(yj).idempotencyKey).length === 1, 'the same take and version never gets a second job (same key)');
    const seenSt = new Set(); let refusedWhileUncertain = false, lagged = '';
    for (let i = 0; i < 40 && !['private_done', 'failed'].includes(J(yj).status); i++) { run(1); seenSt.add(J(yj).status); if (J(yj).status === 'uncertain' && !refusedWhileUncertain) refusedWhileUncertain = A.retryJob(yj) !== '';
      if (J(yj).status === 'processing' && (J(yj).processing === 'succeeded' || J(yj).coverSet)) lagged = `${J(yj).processing}, cover ${J(yj).coverSet}`; }
    ok(!lagged, `the status never says Processing once processing is done (the cover and the end follow in the same step)${lagged ? ' (' + lagged + ')' : ''}`);
    const yjob = J(yj);
    ok(seenSt.has('uploading') && seenSt.has('uncertain') && seenSt.has('processing') && yjob.status === 'private_done', `uploading → uncertain → processing → private_done (${[...seenSt].join(', ')})`);
    ok(refusedWhileUncertain, 'retry is refused while uncertain');
    ok(yjob.attempts === 1 && yjob.quotaUnits === 51 && /^demo/.test(yjob.providerId) && yjob.reconciledAt && yjob.log.some(l => /It was not uploaded twice/.test(l.text)) && yjob.log.some(l => l.text.includes(DROP_LINE)),
      `reconciled: found, one upload only (attempts ${yjob.attempts}, ${yjob.quotaUnits} units, id ${yjob.providerId})`);
    ok(yjob.coverSet && yjob.visibility === 'private' && yjob.url === '', 'cover applied after processing; private; no link');
    ok(yjob.log.some(l => l.text === EXAMPLE_ARM) && yjob.log.findIndex(l => l.text === EXAMPLE_ARM) < yjob.log.findIndex(l => l.text.includes(DROP_LINE)), 'the simulated drop was set for its step, and said so, before it happened');
    const uu = unitsUsed(yjob);
    ok(uu.uploads === 1 && uu.shared === 50 && /1 of the 100 uploads/.test(uu.words) && /50 of the 10,000 units/.test(uu.words), `allowance used, kept apart (${uu.words})`); seen.lines.push(uu.words);
    ok(/^This upload's own share, Tubeline's estimate/.test(uu.words) && /counted when the file was sent, whether or not it arrived/.test(uu.words), `R37: the allowance a job used reads as its own share, never as the day's total (${uu.words})`);
    /* R37: "the example project's first YouTube upload" only while nothing of it was ever sent: a later take or version never gets
     *      the simulated drop, also when the earlier upload had another simulated problem and no drop */
    { const sentA = J(yj), later = { ...JSON.parse(JSON.stringify(sentA)), id: 'pub_selfcheck_b', idempotencyKey: 'vid_d6:youtube:b:v1', status: 'ready', confirmedAt: null, sentAt: null, reconciledAt: null, providerId: '', attempts: 1, log: [{ at: iso(Date.now()), text: 'Set up for take B, version 1', kind: 'info' }] };
      const noDrop = { ...D(), publishJobs: [...D().publishJobs.map(j => j.id === yj ? { ...j, reconciledAt: null, log: j.log.filter(l => !l.text.includes(DROP_LINE) && l.text !== EXAMPLE_ARM && !/^Checked your channel/.test(l.text)) } : j), later] };
      ok(!firstExampleUpload({ ...D(), publishJobs: [...D().publishJobs, later] }, later) && !firstExampleUpload(noDrop, later) && !effectWords(later, 'upload_private', noDrop).lines.includes(EXAMPLE_NOTE),
        'R37: once take A was uploaded (with or without the simulated drop), take B is never called the example project\'s first YouTube upload'); }

    /* 6. TikTok: creator info, privacy, commercial content, AI label, the refused private post, the phone route */
    const tj = A.stagePublish('vid_d6', 'tiktok'); run(1);
    const ci = tiktokCreatorInfo(D());
    ok(ci.demo && ci.accountPrivate === false && ci.appApproved === false && ci.maxSec === null && ci.privacyOptions.includes('SELF_ONLY') && ci.nickname === 'Pocket Physics (demo)', 'demo creator info: public account, app not approved, length not given');
    ok(item(tj, 'tt-privacy')?.severity === SEVERITY.BLOCK && item(tj, 'tt-ai')?.severity === SEVERITY.BLOCK && /demo account, not checked by TikTok/.test(item(tj, 'tt-length')?.message || '') && !item(tj, 'kids'),
      'TikTok: privacy and AI label must be answered; length not checked (demo account); no YouTube questions');
    ok(item(tj, 'action')?.severity === SEVERITY.BLOCK && /^How it goes to TikTok: not chosen yet\./.test(item(tj, 'action').message) && /&field=action$/.test(item(tj, 'action').go), 'TikTok: how it goes out is a block until he chooses');
    A.setPublishFields(tj, { tiktok: { privacy: 'PUBLIC_TO_EVERYONE', aigc: false } }); run(1);
    ok(J(tj).status === 'review' && openBlocks(tj).map(r => r.id).join() === 'action', `TikTok answered, how it goes out not chosen: not ready (${J(tj).status})`);
    A.setPublishFields(tj, { action: 'phone' }); run(1);
    ok(J(tj).status === 'ready', `TikTok answered and chosen: ready (${J(tj).status})`);
    A.setPublishFields(tj, { tiktok: { commercial: { on: true } } }); run(1);
    ok(item(tj, 'tt-commercial')?.severity === SEVERITY.BLOCK && J(tj).status === 'review', 'commercial content on with nothing ticked: blocked');
    A.setPublishFields(tj, { tiktok: { privacy: 'SELF_ONLY', commercial: { branded: true } } }); run(1);
    ok(/Branded content cannot be “Only you”/.test(item(tj, 'tt-commercial')?.message || ''), 'branded content cannot be Only you');
    A.setPublishFields(tj, { tiktok: { privacy: 'PUBLIC_TO_EVERYONE', commercial: { on: false, branded: false, yourBrand: false } } }); run(1);
    const pp = effectWords(J(tj), 'private_post', D());
    ok(actionBlock(J(tj), 'private_post', D()) === PRIVATE_REFUSED && pp.blocked === PRIVATE_REFUSED && pp.confirm === '' && pp.lines[0] === `Not possible now. ${PRIVATE_REFUSED}`, 'posting privately through TikTok is refused before sending: the account is public');
    ok(actionBlock(J(tj), 'inbox', D()) === INBOX_LATER && A.confirmSend(tj, 'inbox') !== '', 'the TikTok inbox route is not available yet');
    A.setPublishFields(tj, { publishAt: iso(Date.now() + 3600e3) });
    const ph = effectWords(J(tj), 'phone', D()); seen.lines.push(...ph.lines, ...pp.lines);
    ok(/^Nothing is sent\. Tubeline marks this ready for you to post from your phone\.$/.test(ph.lines[0]) && /who can see it: Everyone/.test(ph.lines[1]) && /, US Central \(Chicago\) time/.test(ph.lines[2]), 'phone effect words: nothing sent, settings to pick, the reminder in his time zone');
    ok(A.confirmSend(tj, 'phone') === '' && J(tj).status === 'phone', 'the phone route works');
    /* R39: made ready for his phone is not on TikTok: Studio's approve area (alreadyOutWords), its heading (outHead) and its summary
     *      (approvedPlaces.phone) say it waits for him to post it, never "already on TikTok" */
    { const tk = J(tj), aoP = alreadyOutWords(D(), 'vid_d6', tk.variantId, tk.version, 'approved'), aoA = alreadyOutWords(D(), 'vid_d6', tk.variantId, tk.version, 'approving'), plP = approvedPlaces(D(), 'vid_d6', ['youtube', 'tiktok']);
      const row = aoP.rows.find(r => r.entry.jobId === tj); seen.lines.push(aoP.tail, aoA.tail, aoP.head);
      ok(!/already on TikTok/.test(aoP.tail + aoA.tail) && aoP.tail.includes(`is ready for you to post from your phone, and is not on TikTok yet. ${PHONE_NEXT}`) && /Approving it again does not change that\.$/.test(aoA.tail)
        && /ready for you to post from your phone$/.test(aoP.head) && !/^Already out$/.test(aoP.head) && /ready for you to post from your phone \(nothing was sent to TikTok\)/.test(row?.words || '')
        && plP.phone.includes('tiktok') && plP.done.includes('tiktok') && outHead([{ j: { status: 'phone' } }]) === 'Ready for you to post from your phone',
        `R39: a post made ready for the phone is said as waiting for him, on every line of Studio's approve area (${aoP.head}: ${aoP.tail})`);
      /* R39: taking back the approval sends it back to review (the engine's rule, unreadiedByChange): Studio's Take back approval
       * dialog and Needs your attention say so from the same rule, never "not changed by taking it back" */
      const ua = unreadyAhead(tk); seen.lines.push(ua);
      ok(unreadiedByChange(tk) && !unreadiedByChange({ status: 'scheduled' }) && !unreadiedByChange({ status: 'live' })
        && ua === `is then no longer ready for your phone: it goes back to its review on Publishing, so do not post version ${tk.version} from your phone. To post one, approve the take you want, then set it up again there.`,
        `R39: what taking back the approval does to a post made ready for the phone is said before it happens (${ua})`); }
    const nowBefore = now; now = ms(J(tj).publishAt) - TICK_MS; run(2); now = Math.max(now, nowBefore);
    ok(J(tj).status === 'missed' && /Missed: /.test(lastLine(J(tj))), `the reminder time passed with nothing posted: missed (${J(tj).status})`);
    ok(A.retryJob(tj) === '', 'a missed phone job can be tried again'); run(1);
    ok(J(tj).status === 'phone' && !J(tj).publishAt, `tried again: back to the phone, nothing uploaded (${J(tj).status})`);
    /* R37: PC off at the TikTok time: never Missed while the time he set is still to come; the demo moves it to now and says so */
    A.patchJob(tj, { publishAt: iso(Date.now() + 20 * 60e3) }, '');
    ok(tryProblem(api, tj, 'pc_off_tiktok') === '', 'R37: PC off at the TikTok time can be tried on a post readied for the phone');
    { const pl = J(tj).log.slice(-2).map(l => l.text); seen.lines.push(...pl);
      ok(J(tj).status === 'missed' && ms(J(tj).publishAt) <= Date.now() && /^Simulated problem: pc off at the tiktok time \(demo\)\. The demo moves the TikTok time to now \(you set .+ time\), so it passes with nothing posted\./.test(pl[0]) && /^Missed \(simulated\): .+ passed and nothing was marked as posted\./.test(pl[1]),
        `R37: missed only once the time (moved to now, and said so) has passed (${pl.join(' | ')})`); }
    ok(A.retryJob(tj) === '', 'R37: Try again is accepted on the missed phone post'); run(1);
    ok(J(tj).status === 'phone', 'R37: tried again after the simulated miss: ready for the phone again');
    ok(A.markPhonePosted(tj, 'https://www.youtube.com/watch?v=x') !== '', 'a link that is not TikTok\'s is refused');
    ok(A.markPhonePosted(tj, '') === '' && J(tj).status === 'live' && J(tj).url === '', 'marked as posted from the phone: live, no link');

    /* 7. a changed approved take makes the job stale */
    const before = D().videos.find(v => v.id === 'vid_d6');
    const tj2 = A.stagePublish('vid_auto', 'tiktok');
    A.approveTake('vid_auto', D().videos.find(v => v.id === 'vid_auto').variants[0].id);
    const tj3 = A.stagePublish('vid_auto', 'tiktok'); run(1);
    ok(!tj2 && !!tj3, 'nothing to stage before a take is approved');
    A.setTakeVoice('vid_auto', D().videos.find(v => v.id === 'vid_auto').variants[0].id, { rate: 1.1 }); await Promise.resolve(); run(1);
    ok(item(tj3, 'take-changed')?.severity === SEVERITY.BLOCK && /changed .*after you approved it/.test(item(tj3, 'take-changed').message) && J(tj3).status === 'review', `the take changed after approval: the job is stale (${item(tj3, 'take-changed')?.message})`);
    readyTake(D(), 'vid_auto', 0); const re2 = A.approveTake('vid_auto', D().videos.find(v => v.id === 'vid_auto').variants[0].id);
    ok(re2 === '', `the new version is approved${re2 ? ' (' + re2 + ': ' + D().videos.find(v => v.id === 'vid_auto').variants[0].findings.filter(f => f.severity === 'block' && !f.resolved).map(f => f.check + ' ' + f.message.slice(0, 120)).join(' | ') + ')' : ''}`); run(1);
    ok(/^You approved take A, version 2, after this was set up for take A, version 1\.$/.test(item(tj3, 'take-changed')?.message || ''), 'approved again: still stale until set up for the new version');
    A.stagePublish('vid_auto', 'tiktok'); run(1);
    ok(J(tj3).version === 2 && !item(tj3, 'take-changed'), 'set up again for version 2: no longer stale');
    ok(!!before, 'the example video is still there');

    /* 8. TikTok private post sent anyway (bypassing actionBlock): the simulated TikTok refuses it */
    A.setPublishFields(tj3, { tiktok: { privacy: 'SELF_ONLY', aigc: true }, action: 'private_post' }); run(1);
    ok(J(tj3).status === 'ready' && A.confirmSend(tj3, 'private_post') === '', 'a private post the store lets through');
    run(2);
    ok(J(tj3).status === 'failed' && J(tj3).error === PRIVATE_REFUSED && J(tj3).url === '', `the simulated TikTok refuses it: public account (${J(tj3).error})`);

    /* 8b. a failed send whose take changed is not tried again; a post readied for the phone goes back to review when the take changes */
    const vA = () => D().videos.find(v => v.id === 'vid_auto');
    A.setTakeVoice('vid_auto', vA().variants[0].id, { rate: 1.2 }); await Promise.resolve();
    const rWhy = A.retryJob(tj3);
    ok(/is not sent again/.test(rWhy) && J(tj3).status === 'failed' && /^Not tried again: /.test(lastLine(J(tj3))), `retrying a version no longer approved is refused (${rWhy})`);
    run(1);
    ok(J(tj3).status === 'review' && item(tj3, 'take-changed')?.severity === SEVERITY.BLOCK, `a failed send whose take changed goes back to review (${J(tj3).status})`);
    readyTake(D(), 'vid_auto', 0); ok(A.approveTake('vid_auto', vA().variants[0].id) === '', 'version 3 approved');
    A.stagePublish('vid_auto', 'tiktok');
    /* R38: set up again for another version: nothing carried over silently (TikTok: who can see it has no default) */
    { const rs = J(tj3), rl = rs.log.find(l => /^Your answers for take A, version 2 are not carried over/.test(l.text))?.text || ''; seen.lines.push(rl);
      ok(rs.version === 3 && rs.tiktok.privacy === '' && rs.tiktok.aigc === null && /^Your answers for take A, version 2 are not carried over: Take A, version 3 is a changed video, so it starts with no answers, as a new review does\. Cleared: Who can see it: Only you; AI-generated label: Yes\. TikTok's rules say who can see it has no default, so you pick it again\.$/.test(rl),
        `R38: set up again for take A, version 3: the answers for version 2 are cleared, and the log says which (${rl})`);
      /* the log is shown only once it is sent: the questions themselves say what he answered before, so nothing is cleared silently */
      const pv = item(tj3, 'tt-privacy')?.message || '', ai = item(tj3, 'tt-ai')?.message || ''; seen.lines.push(pv, ai);
      ok(/ Your answer for take A, version 2 was “Only you”; it is not carried over to take A, version 3\.$/.test(pv) && / Your answer for take A, version 2 was “Yes”; it is not carried over to take A, version 3\.$/.test(ai),
        `R38: the unanswered questions say the answer that was not carried over (${pv} | ${ai})`); }
    A.setPublishFields(tj3, { tiktok: { privacy: 'PUBLIC_TO_EVERYONE', aigc: true, commercial: { on: false, branded: false } }, action: 'phone', publishAt: iso(Date.now() + 7200e3) }); run(1);
    ok(J(tj3).version === 3 && J(tj3).status === 'ready' && A.confirmSend(tj3, 'phone') === '' && J(tj3).status === 'phone', `readied for the phone at version 3 (${J(tj3).status})`);
    A.setTakeVoice('vid_auto', vA().variants[0].id, { rate: 1.3 }); await Promise.resolve(); run(1);
    ok(J(tj3).status === 'review' && item(tj3, 'take-changed')?.severity === SEVERITY.BLOCK && J(tj3).log.some(l => /^No longer ready for your phone: .*Do not post version 3 from your phone/.test(l.text)) && D().audit.some(e => e.action === 'publish.unready'),
      `the phone post of a changed take goes back to review, with "do not post it" (${J(tj3).status}: ${lastLine(J(tj3))})`);
    ok(A.markPhonePosted(tj3, '') !== '' && A.retryJob(tj3) !== '', 'version 3 is no longer waiting to be posted from the phone');

    /* 9. automation: opt in, stage, wait for him, schedule privately, never publish, never TikTok */
    const allDays = [0, 1, 2, 3, 4, 5, 6].map(day => ({ day, hour: 17 }));
    ok(A.setAutomation({ enabled: true, perWeek: 3, windows: allDays, maxPerRun: 1, askBefore: { firstOnPlatform: true } }) === '', 'automation turned on by the owner');
    ok(A.setAutomation({ enabled: false }) === '' && A.setAutomation({ enabled: true }, 'system') !== '', 'only the owner can turn automation on');
    A.setAutomation({ enabled: true });
    ok(nextWindow(D()) && /:00:00\.000Z$/.test(nextWindow(D())), `next window is on the hour (${nextWindow(D())})`);
    /* the weekly cap counts every Short going public that week, his own schedules too (pub_d3 is one he scheduled) */
    A.setAutomation({ perWeek: 1 });
    const zn = tzOf(D()), wk = (t) => weekKey(typeof t === 'number' ? t : ms(t), zn), nw1 = nextWindow(D());
    ok(nw1 && wk(nw1) !== wk(J('pub_d3').publishAt) && !releases(D()).some(r => r.counts && wk(r.t) === wk(nw1)), `at most 1 a week counts the uploads he scheduled himself (his: ${J('pub_d3').publishAt}; next window ${nw1})`);
    ok(/Every Short already scheduled or published that week counts, whether you or automation set it up\./.test(capWords(D())), 'the cap says what it counts'); seen.lines.push(capWords(D()));
    A.setAutomation({ perWeek: 3 });
    await new Promise(r => setTimeout(r, 5));
    ok(A.approveTake('vid_auto2', D().videos.find(v => v.id === 'vid_auto2').variants[0].id) === '', 'a take approved after opting in'); run(1);
    const aj = D().publishJobs.find(j => j.videoId === 'vid_auto2' && j.platform === 'youtube');
    /* R35: the scratch videos share the example's titles, and the example's take A was uploaded above: the same title is caught */
    const same0 = item(aj.id, 'title-same');
    ok(same0?.severity === SEVERITY.BLOCK && same0.kind === 'metadata' && same0.canMarkFine && same0.source === SOURCES.inauthentic && /is word for word the title of another upload sent to Pocket Physics \(demo\): take A, version 1 of “[^”]+” \(on YouTube as Private\)\. YouTube's inauthentic content policy covers repetitive videos\.$/.test(same0.message)
      && !/keep private/.test(same0.fix) && /does not decide who can see it/.test(same0.fix) && /&field=title$/.test(same0.go),
      `R38: a title word for word the same as one already sent to the channel is a block he can mark as fine, naming that upload's take, version, project and where it stands (${same0?.message})`); seen.items.push(same0 || {});
    { const tw2 = titleTwinWords(D(), videoOf(D(), 'vid_auto2'), approvedOf(videoOf(D(), 'vid_auto2'))); seen.lines.push(tw2);
      ok(/^ Its title is word for word the title of another upload already sent to your channel \(take A, version 1 of “[^”]+” \([^()]+\)\), so its review waits for you to change the title or mark it as fine first\.$/.test(tw2),
        `R38: automation's plan can say before approving that the title is already on the channel (${tw2})`); }
    ok(A.resolveReviewItem(aj.id, 'title-same', 'Self check: a scratch copy of the example'), 'he marks the same title as fine, with a reason'); run(1);
    ok(!!aj && aj.auto && aj.status === 'review' && /^Waiting for you: 4 things need you\. You asked to send automation's first YouTube upload yourself/.test(lastLine(aj)) && item(aj.id, 'action')?.severity === SEVERITY.BLOCK && /You asked to send automation's first YouTube upload yourself/.test(item(aj.id, 'action').message),
      `automation stages it and waits for his answers; how it goes out is his, as he asked to send the first one himself (${aj && lastLine(aj)})`);
    ok(!D().publishJobs.some(j => j.videoId === 'vid_auto2' && j.platform === 'tiktok'), 'automation never sets up TikTok');
    ok(D().audit.some(e => e.action === 'automation.stage' && /^Tubeline \(automation\)/.test(e.detail)), 'staging is in the activity as Tubeline (automation)');
    A.setPublishFields(aj.id, { madeForKids: false, synthetic: false, paidPlacement: false }); run(2);
    ok(J(aj.id).status === 'review' && openBlocks(aj.id).map(r => r.id).join() === 'action' && /^Waiting for you: you asked to send automation's first YouTube upload yourself/.test(lastLine(J(aj.id))) && !J(aj.id).log.some(l => /^Review complete/.test(l.text)),
      `ask before the first upload: it waits for him, and is not called ready before how it goes out is chosen (${lastLine(J(aj.id))})`);
    /* R39: the reviewer's path. Paused; his standing answers set; the first-upload rule switched off; then Resume. Before the change,
     *      the paused plan says Resume does not upload it yet; the dialog's answer (ruleChangeSends) names the take and when it goes
     *      public; the job's log says he lifted the rule; the paused plan, the Automation card's row and the Resume dialog then say
     *      Resume uploads it, with the same time; and Resume does exactly that */
    A.pauseAutomation('self check: R39'); run(1);
    const p39a = automationPlanFor(D(), 'vid_auto2'), ch39 = ruleChangeSends(D(), { askBefore: { firstOnPlatform: false } }), ch39b = ruleChangeSends(D(), { askBefore: { anyLookAt: true } });
    seen.lines.push(p39a.words, ...ch39.sends.map(x => x.words));
    ok(p39a.code === 'paused' && p39a.resumes && p39a.then?.code === 'needs_you' && /When you resume it, automation carries on with take A, version 1 but does not upload it yet\. Automation is waiting for you: /.test(p39a.words) && !/carries on with it;/.test(p39a.words)
      && ch39.sends.length === 1 && ch39.sends[0].jobId === aj.id && !ch39.later.length && ch39b.none === 'No upload waiting now would go out because of this change.'
      && ch39.sends[0].words === `When automation is on, it uploads “Self check: automation” take A, version 1 as Private and sets it to go public at ${atWords(ch39.sends[0].at, D())}.`,
      `R39: paused, unticking the first-upload rule names the take it releases and when it goes public (${ch39.sends[0]?.words} | ${p39a.words})`);
    const nLog = J(aj.id).log.length;
    A.setAutomation({ askBefore: { firstOnPlatform: false } }); run(1);
    const lift = J(aj.id).log.slice(nLog).find(l => l.text.startsWith(LIFT_HEAD))?.text || '', p39b = automationPlanFor(D(), 'vid_auto2'), row39 = automationStatus(D()).resumes.find(x => x.jobId === aj.id);
    seen.lines.push(lift, p39b.words);
    ok(lift === 'You switched off your “Ask me first” rule for the first upload to a platform in Settings, Automation, so Tubeline (automation) no longer waits for you to send this one. When you resume automation, it uploads it as Private and sets it to go public at your next free posting window.'
      && !J(aj.id).confirmedAt && p39b.then?.sends && p39b.at === ch39.sends[0].at
      && p39b.words.includes(`When you resume it, Tubeline (automation) uploads take A, version 1 as Private on its first run and sets it to go public at ${atWords(ch39.sends[0].at, D())}, your next free posting window.`)
      && row39?.reason === p39b.words,
      `R39: his change is in the job's log, by him; the paused plan and the Automation card's row say what Resume does, at the same time (${lift} | ${p39b.words})`);
    /* R39: two takes Resume releases are decided in the engine's order, at most one each run here: the second goes on its second
     *      run, into the next free window; the paused rows and the Stop-asking dialog's answer give the same times */
    { const d2 = JSON.parse(JSON.stringify(D())), v6 = d2.videos.find(v => v.id === 'vid_auto6'), t6 = v6.variants[0], j1 = d2.publishJobs.find(j => j.id === aj.id);
      d2.automation.perWeek = 14; v6.approvedVariantId = t6.id; v6.approvedAt = videoOf(d2, 'vid_auto2').approvedAt;
      d2.publishJobs.push({ ...JSON.parse(JSON.stringify(j1)), id: 'pub_r39two', videoId: 'vid_auto6', variantId: t6.id, version: t6.version, idempotencyKey: `vid_auto6:youtube:${t6.id}:v${t6.version}`, createdAt: iso(ms(j1.createdAt) + 1) });
      const st2 = automationStatus(d2), r1 = st2.resumes.find(x => x.videoId === 'vid_auto2'), r2 = st2.resumes.find(x => x.videoId === 'vid_auto6');
      const c2 = ruleChangeSends({ ...d2, automation: { ...d2.automation, askBefore: { ...d2.automation.askBefore, firstOnPlatform: true } } }, { askBefore: { firstOnPlatform: false } });
      seen.lines.push(r1?.resume || '', r2?.resume || '', ...c2.sends.map(x => x.words));
      ok(!!r1?.at && !!r2?.at && ms(r2.at) > ms(r1.at) && /on its first run/.test(r1.resume) && /on its second run/.test(r2.resume) && r2.resume.includes(atWords(r2.at, d2))
        && c2.sends.map(x => x.at).join() === [r1.at, r2.at].join() && c2.sends[1]?.words.includes(atWords(r2.at, d2)),
        `R39: two takes released at once get their own windows, in the engine's order, the same in the paused rows and the dialog (${r1?.at} / ${r2?.at}; ${c2.sends.map(x => x.at).join()})`); }
    A.resumeAutomation(); run(1);
    const sj = J(aj.id);
    { const li = sj.log.findIndex(l => l.text.startsWith(LIFT_HEAD)), ci = sj.log.findIndex(l => l.text.startsWith(AUTO_CHOSE));
      ok(sj.publishAt === ch39.sends[0].at && li >= 0 && ci > li && !!sj.confirmedAt, `R39: Resume did what the dialog said, at the time it said (${sj.publishAt} vs ${ch39.sends[0].at}), and the log says why before it (${li} < ${ci})`); }
    ok(sj.action === 'schedule' && sj.auto && sj.visibility === 'private' && ms(sj.publishAt) > Date.now() + 10 * 60e3 && !['live', 'publish'].includes(sj.status), `automation schedules privately into a window, never right away (${sj.status}, ${sj.publishAt})`);
    ok(D().audit.some(e => e.action === 'publish.confirm' && /^Automation: Schedule/.test(e.detail)), 'the send is in the activity as automation');
    const choseAt = sj.log.findIndex(l => l.text.startsWith(AUTO_CHOSE)), rcA = sj.log.findIndex(l => /^Review complete: ready to send$/.test(l.text));
    ok(choseAt >= 0 && rcA > choseAt && /Private now, then YouTube makes it public at .*, your next free posting window\./.test(sj.log[choseAt].text), `automation chose how it goes out before the job was called ready (${sj.log[choseAt]?.text})`);
    const sendL = sj.log.find(l => /^Uploading as Private, to be released at /.test(l.text))?.text || '';
    ok(/^Uploading as Private, to be released at .+, US Central \(Chicago\) time, the posting window Tubeline \(automation\) picked \(demo: simulated, nothing leaves this browser\)$/.test(sendL) && !sj.log.some(l => /the time you set|^Correction/.test(l.text)),
      `the send entry names the time automation picked, right the first time, with no correction after it (${sendL})`); seen.lines.push(sendL);
    run(16);
    ok(J(aj.id).status === 'scheduled', `the automated upload ends scheduled (${J(aj.id).status})`);
    /* a sooner window that is not free is named, with its reason */
    const zw = tzOf(D()), bp = zoneParts(Date.now() + 12 * 864e5, zw), T3 = zoned(bp.y, bp.m, bp.d, 3, zw), wd3 = new Date(Date.UTC(bp.y, bp.m - 1, bp.d)).getUTCDay();
    const wdoc = { ...D(), automation: { ...D().automation, perWeek: 14, windows: [{ day: wd3, hour: 3 }, { day: wd3, hour: 6 }] } };
    const wp = windowPlan(wdoc, iso(T3 + 5 * 60e3));
    ok(wp.at === iso(zoned(bp.y, bp.m, bp.d, 6, zw)) && wp.skipped[0]?.at === iso(T3) && wp.skipped[0].why === SOON_WHY, `a window less than 15 minutes away is skipped, with the reason (${JSON.stringify(wp.skipped[0])} → ${wp.at})`);
    const ajAt = ms(J(aj.id).publishAt), ap = zoneParts(ajAt, zw), awd = new Date(Date.UTC(ap.y, ap.m - 1, ap.d)).getUTCDay();
    const wp2 = windowPlan({ ...D(), automation: { ...D().automation, perWeek: 14, windows: [{ day: awd, hour: ap.h }, { day: awd, hour: Math.min(23, ap.h + 2) }] } }, iso(ajAt - 3 * 3600e3));
    ok(wp2.skipped[0]?.at === J(aj.id).publishAt && /^“.+” already goes public then$/.test(wp2.skipped[0].why), `a window another Short already holds is skipped, naming that Short (${JSON.stringify(wp2.skipped[0])})`);
    const wd30 = { ...D(), publishJobs: D().publishJobs.map(j => j.id === aj.id ? { ...j, publishAt: iso(ajAt + 30 * 60e3) } : j), automation: { ...D().automation, perWeek: 14, windows: [{ day: awd, hour: ap.h }, { day: awd, hour: Math.min(23, ap.h + 2) }] } };
    const wp3 = windowPlan(wd30, iso(ajAt - 3 * 3600e3));
    ok(wp3.skipped[0]?.at === J(aj.id).publishAt && /^“.+” goes public within an hour of it, at /.test(wp3.skipped[0].why), `a window within an hour of another release is skipped, with when (${JSON.stringify(wp3.skipped[0])})`);
    const nww = nextWindowWords(wdoc, T3 + 5 * 60e3 - LEAD_MS);
    ok(/^Next free posting window: .*\. It skipped .*: less than 15 minutes away/.test(nww), `the next window is said with why a sooner one was skipped (${nww})`); seen.lines.push(nww, ...wp2.skipped.map(x => x.why));
    ok(!D().publishJobs.some(j => j.auto && (j.platform === 'tiktok' || j.action === 'publish')), 'automation never posts to TikTok and never publishes right away');
    /* pause: blocks automated jobs, discloses what is scheduled */
    await new Promise(r => setTimeout(r, 5));
    A.approveTake('vid_auto3', D().videos.find(v => v.id === 'vid_auto3').variants[0].id); run(1);
    const bj = D().publishJobs.find(j => j.videoId === 'vid_auto3' && j.platform === 'youtube');
    ok(!!bj?.auto, 'a second take approved: staged by automation');
    ok(/is word for word the title of 2 other uploads sent to Pocket Physics \(demo\): take A, version 1 of “[^”]+” \((on YouTube as )?Private\); and take A, version 1 of “Self check: automation” \(scheduled to go public( at [^)]+)?\)\./.test(item(bj.id, 'title-same')?.message || '')
      && /YouTube's inauthentic content policy covers repetitive videos\.$/.test(`${item(bj.id, 'title-same')?.message} ${item(bj.id, 'title-same')?.fix}`) && A.resolveReviewItem(bj.id, 'title-same', 'Self check: a scratch copy'),
      `R38: the same title, sent twice already, names both uploads (take, version, project, where each stands) (${item(bj.id, 'title-same')?.message})`); run(1);
    ok(item(bj.id, 'action')?.severity === SEVERITY.INFO && /Tubeline \(automation\) chooses Schedule/.test(item(bj.id, 'action').message) && /^Waiting for you: 3 things need you before Tubeline \(automation\) can schedule it\.$/.test(lastLine(J(bj.id))),
      `while his answers are open, how it goes out is automation's, and not counted as his (${lastLine(J(bj.id))})`);
    /* his last item dealt with: how it goes out is then the last thing open; the job is never called ready before it is chosen */
    A.setPublishFields(bj.id, { madeForKids: false, synthetic: false, paidPlacement: false, title: 'Self check: a line I wrote myself' }); reviewAll(api);
    const bown = items(bj.id).find(r => r.id.startsWith('own-')), nb = J(bj.id).log.length;
    ok(!!bown && item(bj.id, 'action')?.severity === SEVERITY.INFO && J(bj.id).status === 'review', `his own line is the last thing of his open (${bown?.message})`);
    ok(A.resolveReviewItem(bj.id, bown.id, 'Self check: I checked it') && J(bj.id).status === 'review' && item(bj.id, 'action')?.severity === SEVERITY.BLOCK && !J(bj.id).log.slice(nb).some(l => /^Review complete/.test(l.text)),
      `dealt with: how it goes out is the last thing open, and the job was not called ready first (${J(bj.id).log.slice(nb).map(l => l.text).join(' | ')})`);
    A.setPublishFields(bj.id, { title: D().videos.find(v => v.id === 'vid_auto3').variants[0].title }); reviewAll(api);
    A.resolveReviewItem(bj.id, 'title-same', 'Self check: a scratch copy');
    A.pauseAutomation('self check'); run(1);
    /* R36: titles are compared as they went out on the channel, never by a project's name in Tubeline. A practice copy is named
     * "<example> (practice copy 1)" but went out under its take's own title; one posted only on TikTok has no title on YouTube. */
    { const moonV = videoOf(D(), 'vid_d6'), base = JSON.parse(JSON.stringify(D())), copyName = `${moonV.title} (practice copy 1)`, outT = 'No Moon means 6-hour days on Earth';
      const pc = (id, name, jobs) => { base.videos.push({ ...JSON.parse(JSON.stringify(moonV)), id, title: name, copyOf: 'vid_d6', stage: 'published', publishedAt: iso(Date.now() - 36e5), approvedVariantId: '', youtubeId: '' });
        for (const j of jobs) base.publishJobs.push({ ...JSON.parse(JSON.stringify(J(yj))), id: 'pub_' + id + j.platform, videoId: id, idempotencyKey: `${id}:${j.platform}:x:v1`, reviewItems: [], log: [], ...j }); };
      pc('vid_pc1', copyName, [{ platform: 'youtube', status: 'private_done', title: outT }]);
      const orig = PD.runChecks(takeOf(videoOf(base, 'vid_d6'), J(yj).variantId), base).filter(f => f.check === 'originality');
      ok(!orig.some(f => /\(practice copy \d\)/.test(f.message)), `Studio's title check compares a practice copy by the title it went out with, not its project name (${orig.map(f => f.message).join(' | ')})`);
      pc('vid_pc2', `${moonV.title} (practice copy 2)`, [{ platform: 'tiktok', action: 'phone', status: 'live', channelId: DEMO_TIKTOK.openId, account: DEMO_TIKTOK.account, title: `${moonV.title} (practice copy 2)` }]);
      /* R40: a title he typed here is checked as it is, with no decision carried from another title (reviewItems cleared) */
      const probe = (title) => reviewItems({ ...J(bj.id), title, reviewItems: [] }, base).find(r => r.id === 'title-same');
      const pw1 = probe(copyName), pw2 = probe(`${moonV.title} (practice copy 2)`);
      ok(![pw1, pw2].some(r => r && (/word for word/.test(r.message) || /\(practice copy \d\)”/.test(r.message))), `a practice copy's name in Tubeline is never taken for its title on the channel (${pw1?.message || pw2?.message || 'none'})`);
      const hit = probe(outT);
      ok(!!hit && new RegExp(`take A, version \\d+ of “${copyName.replace(/[?()]/g, '\\$&')}” \\(on YouTube as Private\\)`).test(hit.message) && hit.message.includes(`“${outT}”`), `the title the copy went out with is what is compared (${hit?.message})`);
      /* R38, R40: Studio's title check is the same finding as Publishing's title item (one judge, one id): his Studio decision is
       *      one item on Publishing, never asked twice, and no Studio title check is listed again under another heading */
      const base2 = JSON.parse(JSON.stringify(base)), v3 = videoOf(base2, 'vid_auto3'), t3 = takeOf(v3, J(bj.id).variantId);
      t3.title = outT;
      const c3 = TITLES.titleCheck(base2, PD.titleOf(t3, v3, base2)), id3 = PD.titleIdFor(t3, c3), w3 = TITLES.titleWords(c3);
      const orig3 = (resolved) => preflightFinding({ id: id3, check: 'originality', severity: 'block', message: w3.message, fix: w3.fix,
        resolved, resolvedAt: resolved ? iso(Date.now() + 1000) : null, resolution: resolved ? 'Marked as fine: a practice copy for trying automation' : '', variantId: t3.id, version: t3.version });
      const keepF = (t3.findings || []).filter(f => f.check !== 'originality');
      t3.findings = [...keepF, orig3(true)];
      const its = reviewItems({ ...J(bj.id), title: outT, reviewItems: [] }, base2), ts = its.find(r => r.id === 'title-same');
      ok(c3.kind === 'same' && ts?.severity === SEVERITY.INFO && !ts.canMarkFine && ts.resolved && ts.message === w3.message && ts.resolution === 'a practice copy for trying automation'
        && !its.some(r => /^claims-/.test(r.id) && r.id.endsWith(id3)) && ts.message.length <= 300,
        `R38: the same title found in Studio and on Publishing is one item, with his Studio reason (${ts?.message})`); seen.items.push(...its);
      ok(onWordLines({ ...J(bj.id), title: outT, reviewItems: its }, base2).some(l => l.startsWith(ts.message.slice(0, 60)) && l.endsWith('Marked as fine by you. Your reason: “a practice copy for trying automation”')), 'R38: the carried Studio decision is listed with what goes out on his word, with his reason');
      t3.findings = [...keepF, orig3(false)];
      const its2 = reviewItems({ ...J(bj.id), title: outT, reviewItems: [] }, base2);
      ok(its2.find(r => r.id === 'title-same')?.severity === SEVERITY.BLOCK && its2.filter(r => r.id === 'title-same' || (/^claims-/.test(r.id) && r.id.endsWith(id3))).length === 1, 'R38: still open in Studio: one block on Publishing, not two items'); }
    /* R40: sending it himself is choosing how it goes out (it is then his: reviewAll), never "mark this as fine to send it yourself" */
    { const pz = item(bj.id, 'paused'), mineNow = reviewItems({ ...J(bj.id), auto: false, action: 'upload_private' }, D());
      ok(J(bj.id).status === 'held' && pz?.kind === 'automation' && !pz.canMarkFine && /choose how it goes out on this screen, and it is yours to send/.test(pz.fix) && !/mark (this|it) as fine/i.test(pz.fix)
        && ownerChose({ ...J(bj.id), action: 'upload_private', log: [...J(bj.id).log, { text: 'You changed action' }] }) && !mineNow.some(r => r.id === 'paused' || (r.severity === SEVERITY.BLOCK && (r.kind === 'automation' || r.kind === 'account'))),
        `R40: paused: the automated job is held, and he sends it himself by choosing how it goes out, never by marking the pause as fine (${pz?.fix})`); seen.items.push(...(pz ? [pz] : [])); }
    const pw = pauseWords(D(), now);
    ok(pw.n >= 2 && pw.jobs.some(x => x.jobId === aj.id && x.auto) && pw.jobs.some(x => x.jobId === 'pub_d3') && /uploads are already scheduled on YouTube and will still go public at their times unless you cancel them\.$/.test(pw.line),
      `pausing discloses what is already scheduled (${pw.line})`);
    A.setPublishFields(bj.id, { madeForKids: false, synthetic: false, paidPlacement: false }); run(3);
    ok(J(bj.id).status === 'held' && !J(bj.id).confirmedAt, 'nothing automated is sent while paused');
    /* resumed: "Last run" is a run after the resume, never a time from before it */
    A.setAutomation({ askBefore: { anyLookAt: true } }); A.resumeAutomation(); const resumedAt = D().audit.filter(e => e.action === 'automation.resume').pop()?.at; run(1);
    ok(!!resumedAt && ms(D().automation.lastRunAt) >= ms(resumedAt) && J(bj.id).status === 'review' && !J(bj.id).confirmedAt && /^Waiting for you: you asked to be asked while anything is still to look at/.test(lastLine(J(bj.id))),
      `resumed: the first run right after it stamps "Last run" (${resumedAt} → ${D().automation.lastRunAt}), and nothing is sent while he asked to look first (${lastLine(J(bj.id))})`);
    A.setAutomation({ enabled: false }); run(1);
    ok(J(bj.id).status === 'review' && item(bj.id, 'auto-off') && item(bj.id, 'action')?.severity === SEVERITY.BLOCK && !/Tubeline \(automation\) chooses/.test(item(bj.id, 'action').message), 'automation off: the job waits for him to choose how it goes out, not held');
    /* he chooses how it goes out on a job automation set up: it is his to send, and automation (on again) leaves it alone */
    A.setAutomation({ enabled: true, askBefore: { anyLookAt: false } }); A.setPublishFields(bj.id, { action: 'upload_private' }); run(2);
    ok(!J(bj.id).auto && J(bj.id).status === 'ready' && J(bj.id).action === 'upload_private' && !J(bj.id).confirmedAt && J(bj.id).log.some(l => /^You chose how it goes out yourself \(Upload privately\), so this one is yours to send/.test(l.text)),
      `he chose Upload privately: the job is his, and automation neither sends it nor changes it to Schedule (${J(bj.id).status}, ${J(bj.id).action})`);
    A.setAutomation({ enabled: false });

    /* 10. a lost upload (retry allowed), a reload mid-upload, processing failed (retried with the same key) */
    ok(tryProblem(api, bj.id, 'drop_lost') === '' && J(bj.id).problem === 'drop_lost', 'connection drop (not found) armed');
    ok(A.confirmSend(bj.id, 'upload_private') === '', 'sent by the owner');
    run(3);
    const mid = J(bj.id).progress;
    await loadScratch(JSON.parse(JSON.stringify(D()))); mem = newMem();
    ok(J(bj.id).status === 'uploading' && J(bj.id).progress === mid && mid > 0 && mid < 100, `a reload mid-upload keeps the stored progress (${mid}%)`);
    run(1); run(1);
    { const rl = J(bj.id).log.filter(l => /^The page was reloaded/.test(l.text)); seen.lines.push(rl[0]?.text || '');
      ok(rl.length === 1 && rl[0].text.startsWith(`The page was reloaded (or closed and opened again) during the upload, at ${mid}%: nothing was checked for `) && rl[0].text.endsWith(`Checked with YouTube after the reload (demo: simulated): ${mid}% of the file had arrived, so it carries on from there and nothing is sent twice.`),
        `R37/R38: the record says the page was reloaded mid-upload, what was checked after it, and where it carried on from, once (${rl[0]?.text})`); }
    let refused2 = false;
    for (let i = 0; i < 20 && J(bj.id).status !== 'failed'; i++) { run(1); if (J(bj.id).status === 'uncertain' && !refused2) refused2 = A.retryJob(bj.id) !== ''; }
    ok(refused2 && J(bj.id).status === 'failed' && /did not arrive/.test(J(bj.id).error) && J(bj.id).failedStep === 'uploading', `uncertain, checked, not there: failed with retry allowed (${J(bj.id).error})`);
    /* R44: the retry's words about copies are one true sentence (never "another copy" beside "no second copy") */
    { const rw = retryCopyWords(D(), bj.id); seen.lines.push(rw);
      ok(/^Tubeline checked your channel: attempt 1 did not arrive, so trying again puts 1 copy of this version on YouTube\.$/.test(rw) && !/another copy|second copy/.test(rw), `R44: retry words after a lost upload (${rw})`); }
    ok(A.retryJob(bj.id) === '' && J(bj.id).attempts === 2 && J(bj.id).status === 'uploading', 'try again: a normal retry, attempt 2');
    ok(tryProblem(api, bj.id, 'processing_failed') === '', 'processing failure armed');
    for (let i = 0; i < 20 && J(bj.id).status !== 'failed'; i++) run(1);
    ok(J(bj.id).status === 'failed' && J(bj.id).failedStep === 'processing' && /could not be processed \(simulated\)/.test(J(bj.id).error) && /YouTube Studio/.test(J(bj.id).error), 'YouTube could not process the file (simulated); the copy stays in YouTube Studio');
    { const rw = retryCopyWords(D(), bj.id), rn = retryCopyWords(D(), bj.id, { studio: false }); seen.lines.push(rw);
      ok(/^YouTube could not process attempt 2, so trying again puts 1 copy of this version on YouTube \(the copy YouTube could not process stays in your YouTube Studio list until you delete it there\)\.$/.test(rw)
        && !/YouTube Studio/.test(rn) && !/another copy|second copy|does not make/.test(rw), `R44: retry words after YouTube could not process it (${rw})`); }
    const key = J(bj.id).idempotencyKey;
    ok(A.retryJob(bj.id) === '' && J(bj.id).status === 'uploading' && J(bj.id).attempts === 3, 'try again uploads it again');
    /* R38: a reload while YouTube processes it: the record says so and what was checked after the reload, and it waits for its next
     * check instead of jumping straight to done */
    for (let i = 0; i < 20 && J(bj.id).status !== 'processing'; i++) run(1);
    { const was = J(bj.id).status; now += 7000; await loadScratch(JSON.parse(JSON.stringify(D()))); mem = newMem(); run(1);
      const pl = J(bj.id).log.filter(l => /^The page was reloaded \(or closed and opened again\) while YouTube was processing the upload/.test(l.text)); seen.lines.push(pl[0]?.text || '');
      ok(was === 'processing' && pl.length === 1 && /: nothing was checked for \d+ s\. Checked with YouTube after the reload \(demo: simulated\): the file had arrived and YouTube is still processing it, so nothing is sent again\./.test(pl[0].text) && J(bj.id).status === 'processing',
        `R38: a reload while YouTube processes it is said, with the check after the reload, and the status does not jump to done (${J(bj.id).status}: ${pl[0]?.text})`); }
    for (let i = 0; i < 30 && J(bj.id).status !== 'private_done'; i++) run(1);
    ok(J(bj.id).status === 'private_done' && J(bj.id).idempotencyKey === key && D().publishJobs.filter(j => j.idempotencyKey === key).length === 1 && J(bj.id).quotaUnits === 3 + 50,
      `uploaded with the same key, one job (${J(bj.id).status}, ${J(bj.id).quotaUnits} units over 3 attempts)`);
    ok(J(bj.id).log.some(l => /^Uploading a new copy \(attempt 3\)\. The copy YouTube could not process stays in your YouTube Studio list/.test(l.text)) && unitsUsed(J(bj.id)).uploads === 3 && unitsUsed(J(bj.id)).shared === 50,
      'the retry says the failed copy stays in YouTube Studio; 3 uploads and 50 units, kept apart');
    /* R36: one record of what is on YouTube: after a copy YouTube could not process and Try again, 2 copies reached YouTube and
     *      the failed one is listed as left behind; "Already out" never offers another copy of a version already there */
    { const rec = platformRecord(D(), 'vid_auto3'), e = rec.entries.find(x => x.jobId === bj.id), t3 = takeOf(videoOf(D(), 'vid_auto3'), J(bj.id).variantId);
      ok(!!e && e.copies === 2 && e.leftovers.length === 1 && e.leftovers[0].attempt === 2 && /^Uploaded to YouTube 2 times/.test(e.copiesWords) && /still in your YouTube Studio list/.test(e.leftovers[0].words) && /still in YouTube Studio/.test(e.short),
        `processing failed, then Try again: 2 uploads and the failed copy left behind, in one record (${e?.copiesWords} ${e?.leftovers[0]?.words})`); seen.lines.push(e?.words || '');
      const ao = alreadyOutWords(D(), 'vid_auto3', t3.id, J(bj.id).version, 'approved'), aa = alreadyOutWords(D(), 'vid_auto3', t3.id, J(bj.id).version, 'approving');
      ok(!/another copy/.test(ao.tail) && /is already on YouTube, 2 copies/.test(ao.tail) && /approving it again does not upload it again/.test(aa.tail) && !/another copy/.test(aa.tail) && ao.rows.length === 1,
        `“Already out” says the sent version is already there, never “another copy” (${ao.tail} | ${aa.tail})`); seen.lines.push(ao.tail, aa.tail, ...ao.rows.map(r => r.words)); }

    /* 11. cancelling a release needs YouTube: refused while the sign-in has expired or YouTube is not connected, with when it
     *     still goes public; a take no longer approved is flagged on the scheduled upload. Then: it stays private. */
    ok(stillGoingPublic(D(), 'vid_auto2').some(x => x.jobId === aj.id) && !stillGoingPublic(D()).some(x => x.jobId === aj.id), 'before taking back approval, Studio can say the upload is still scheduled');
    A.unapproveTake('vid_auto2'); run(1);
    { const tc = reviewItems(J(aj.id), D()).find(r => r.id === 'take-changed');
      ok(!!tc && /^You took back approval of take A, version \d+/.test(tc.message) && !/changed after you approved|now version/.test(tc.message), `a take-back is said as that (${tc?.message})`); seen.lines.push(tc?.message || ''); }
    const sg = stillGoingPublic(D()).find(x => x.jobId === aj.id);
    ok(!!sg && /is still scheduled to go public on YouTube at .*Keep it private\?$/.test(sg.line) && /still scheduled: YouTube makes it Public at /.test(lastLine(J(aj.id))) && D().audit.some(e => e.action === 'publish.warn' && e.target === 'vid_auto2'),
      `approval taken back: the scheduled upload says it still goes public (${sg?.line})`); seen.lines.push(sg?.line || '', lastLine(J(aj.id)));
    run(2); ok(J(aj.id).log.filter(l => /still scheduled: YouTube makes it Public/.test(l.text)).length === 1, 'said once, not every second');
    ok(A.approveTake('vid_auto2', D().videos.find(v => v.id === 'vid_auto2').variants[0].id) === '', 'approved again');
    tryProblem(api, aj.id, 'signin_expired'); run(1);
    const cw = A.cancelJob(aj.id), kw = keepPrivateWords(J(aj.id), D());
    ok(/sign-in has expired/.test(cw) && /it still goes public at /.test(cw) && J(aj.id).status === 'scheduled' && !J(aj.id).cancelledAt && /^Not cancelled: /.test(lastLine(J(aj.id))) && kw.blocked && !kw.confirm,
      `sign-in expired: Keep it private is refused, and it says it still goes public (${cw})`); seen.lines.push(cw, ...kw.lines);
    tryProblem(api, aj.id, 'put_back'); run(1);
    const yc0 = { ...D().connections.youtube }; A.setConnection('youtube', { status: CONN.NONE });
    const cw2 = A.cancelJob(aj.id);
    ok(/^YouTube is not connected, so Tubeline cannot reach YouTube to cancel the release: it still goes public at .*Connect YouTube first/.test(cw2) && J(aj.id).status === 'scheduled', `YouTube disconnected: refused (${cw2})`); seen.lines.push(cw2);
    A.setConnection('youtube', { status: yc0.status, account: yc0.account, channelId: yc0.channelId, verifiedChannelId: yc0.verifiedChannelId }); run(1);
    ok(!keepPrivateWords(J(aj.id), D()).blocked && keepPrivateWords(J(aj.id), D()).confirm === 'Keep it private', 'connected again: Keep it private is offered'); seen.lines.push(...keepPrivateWords(J(aj.id), D()).lines);
    ok(A.cancelJob(aj.id) === '' && J(aj.id).status === 'private_done' && J(aj.id).visibility === 'private' && !J(aj.id).publishAt, 'cancelling a scheduled release keeps it private');
    /* R35: the video update that cancels the release is counted, and it finished at the cancel */
    const ku = unitsUsed(J(aj.id));
    ok(J(aj.id).doneAt === J(aj.id).cancelledAt && J(aj.id).quotaUnits === 101 && ku.uploads === 1 && ku.shared === 100 && /100 of the 10,000 units a day everything else shares \(the cover 50, cancelling the release 50\)/.test(ku.words),
      `kept private: the update's 50 units are counted and it finished at the cancel (${J(aj.id).quotaUnits} units, ${ku.words})`); seen.lines.push(ku.words);
    run(2); ok(J(aj.id).quotaUnits === 101, 'counted once, not on every run');
    now = ms(J('pub_d3').publishAt) + TICK_MS; run(1);
    ok(J('pub_d3').status === 'live' && /Released: YouTube made it Public/.test(lastLine(J('pub_d3'))), 'a scheduled upload goes live at its time (YouTube does it)');

    /* 11b. R35: a take approved while automation was paused stays his, also after he resumes it; a review he opened before
     *      automation's next run is still automation's; checks say when they are late; skipped windows are said whole */
    A.setAutomation({ enabled: true, askBefore: { firstOnPlatform: false, anyLookAt: false } }); run(1);
    await new Promise(r => setTimeout(r, 5)); A.pauseAutomation('self check: approve while paused'); await new Promise(r => setTimeout(r, 5));
    const v4 = () => D().videos.find(v => v.id === 'vid_auto4'), v5 = () => D().videos.find(v => v.id === 'vid_auto5');
    ok(A.approveTake('vid_auto4', v4().variants[0].id) === '', 'a take approved while automation is paused'); run(1);
    await new Promise(r => setTimeout(r, 5)); A.resumeAutomation(); run(3);
    ok(!D().publishJobs.some(j => j.videoId === 'vid_auto4') && approvedInGap(D(), v4())?.kind === 'paused' && !autoMayPick(D(), v4()) && /while automation was paused/.test(autoGapWords(D(), v4())),
      `resumed: a take approved while paused is not picked up, and why is said (${autoGapWords(D(), v4())})`); seen.lines.push(autoGapWords(D(), v4()));
    const j4 = A.stagePublish('vid_auto4', 'youtube'); run(2);
    { const p4 = automationPlanFor(D(), 'vid_auto4'), st4 = automationStatus(D()), sk4 = st4.skipped.find(x => x.videoId === 'vid_auto4');
      ok(p4.code === 'approved_paused' && !p4.picks && /while automation was paused/.test(p4.words) && !!sk4 && sk4.reason === p4.words && st4.state === 'on',
        `after Resume, the plan and the status say the same reason for a take approved while paused (${p4.words})`); seen.lines.push(p4.words); }
    const gapL = J(j4).log.filter(l => l.text.startsWith('Automation leaves this one to you: you approved take A, version 1 while automation was paused'));
    ok(!J(j4).auto && !J(j4).log.some(l => l.text.startsWith(AUTO_MARK)) && gapL.length === 1 && /stays yours to send, also after you resume it\. You choose how it goes out and send it\.$/.test(gapL[0].text),
      `his review of a take approved while paused stays his, and its record says why, once (${gapL[0]?.text})`); seen.lines.push(gapL[0]?.text || '');
    /* R37: one reason everywhere: once the review's record says it was approved while paused, that stays the reason (also when the
     *      activity list no longer has the pause, and after he answers a question there); a reason about his own work on a review
     *      names it in words, never a field's key */
    { A.setPublishFields(j4, { madeForKids: false }); run(1);
      const noPause = { ...D(), audit: D().audit.filter(e => !/^automation\.(pause|resume)$/.test(e.action)) }, p4 = automationPlanFor(D(), 'vid_auto4'), p4n = automationPlanFor(noPause, 'vid_auto4');
      ok(p4.code === 'approved_paused' && p4n.code === 'approved_paused' && p4n.words === p4.words && !/madeForKids/.test(p4.words), `R37: the reason stays the review's own record (${p4n.code}: ${p4n.words})`);
      const bare = { ...noPause, publishJobs: noPause.publishJobs.map(j => j.id === j4 ? { ...j, log: j.log.filter(l => !l.text.startsWith(GAP_HEAD)) } : j) }, pb = automationPlanFor(bare, 'vid_auto4');
      ok(pb.code === 'has_job' && /you answered “Made for kids”/.test(pb.words) && !/madeForKids|You changed/.test(pb.words), `R37: his work on a review is said in plain words (${pb.words})`); seen.lines.push(p4.words, pb.words); }
    await new Promise(r => setTimeout(r, 5));
    ok(A.approveTake('vid_auto5', v5().variants[0].id) === '' && autoMayPick(D(), v5()), 'a take approved while automation runs: automation may pick it up');
    const j5 = A.stagePublish('vid_auto5', 'youtube');
    ok(!J(j5).auto && autoMayPick(D(), v5()), 'he opened its review before automation\'s next run: still automation\'s to pick up'); run(1);
    ok(J(j5).auto && J(j5).log.some(l => l.text.startsWith(`${AUTO_MARK} from the review you opened: you approved take A, version`)) && D().audit.some(e => e.action === 'automation.stage' && e.target === 'vid_auto5'),
      `the review he opened first is taken over by automation, as the approve dialog said (${J(j5).log.find(l => l.text.startsWith(AUTO_MARK))?.text})`); seen.lines.push(J(j5).log.find(l => l.text.startsWith(AUTO_MARK))?.text || '');
    /* R36: stopped (another channel, or a sign-in that expired): no next window anywhere, and every screen's words say why */
    { tryProblem(api, j5, 'wrong_channel'); run(1);
      const sc = automationStatus(D()), pc = automationPlanFor(D(), 'vid_auto5');
      ok(sc.state === 'stopped' && sc.stop === 'channel' && !sc.nextWindow && !sc.nextWords && /^Stopped: YouTube is now connected to/.test(sc.headline) && pc.code === 'stopped' && !pc.sends,
        `another channel: stopped, no next window (${sc.headline})`); seen.lines.push(sc.headline, pc.words);
      /* R40: with another channel connected, sending it himself is on hold too (its review holds it): never "Review and send it
       *      yourself" beside "On hold", on any screen (the side panel said "Review and send it yourself here") */
      ok(J(j5).status === 'held' && pc.hold?.code === 'channel' && /Sending it yourself is on hold too: it was set up for Pocket Physics \(demo\)\. Connect Pocket Physics \(demo\) again in Settings, Connections first, then review and send it yourself on Publishing\.$/.test(pc.words)
        && !/Review and send it yourself/.test(pc.words), `R40: another channel: sending it himself is said to be on hold, with the fix first (${pc.words})`);
      const hs = sendSelf(D(), null), hf = tryAgainWords(D(), { ...J(j5), status: 'failed' });
      ok(/^Sending it yourself is on hold: you have not confirmed Second Channel \(demo\) as the channel to upload to\. Confirm the channel in Settings, Connections first, then review and send it yourself on Publishing\.$/.test(hs)
        && /^trying again is on hold: YouTube is now connected to Second Channel \(demo\), not Pocket Physics \(demo\)\. Connect it again in Settings, Connections first, then press Try again on Publishing\.$/.test(hf),
        `R40: one not set up yet, and Try again, are said as on hold too (${hs} | ${hf})`); seen.lines.push(hs, hf);
      tryProblem(api, j5, 'put_back'); run(1); tryProblem(api, j5, 'signin_expired'); run(1);
      const se = automationStatus(D());
      ok(se.state === 'stopped' && se.stop === 'connection' && !se.nextWindow && /sign-in.*has expired/.test(se.reason) && se.rules.length >= 3 && se.rules.some(r => /at most 1 each time it runs/i.test(r)) && !se.rules.some(r => /1 at a time/.test(r)),
        `sign-in expired: stopped with its reason, no next window, rules worded “at most 1 each time it runs” (${se.headline})`); seen.lines.push(se.headline, ...se.rules);
      tryProblem(api, j5, 'put_back'); run(1);
      const wj = automationStatus(D()).waiting.find(x => x.jobId === j5), n5 = needsYou(J(j5), D()).length;
      ok(!wj || (wj.reason.includes(needWords(n5)) || !n5), `the waiting list counts what needs him with needsYou (${wj?.reason || 'not waiting'})`); }
    A.setAutomation({ enabled: false });

    /* 11c. R37: ONE automation decision per job, the same words on every screen, naming the upload that really came first */
    { const sleep = () => new Promise(r => setTimeout(r, 5)), vv = (id) => videoOf(D(), id), ytJob = (id) => D().publishJobs.filter(j => j.videoId === id && j.platform === 'youtube').pop();
      const clear = (id) => { for (const r of openBlocks(id)) if (r.canMarkFine) A.resolveReviewItem(id, r.id, 'Self check: a scratch copy'); };
      const toDone = (id, st) => { for (let i = 0; i < 40 && J(id).status !== st; i++) run(1); return J(id).status === st; };
      /* a. he sent take A, version 1 himself; automation on; then take B approved: the reason names take A, version 1 (his), never
       *    take B's own review, before and after he opens it */
      ok(A.approveTake('vid_auto6', vv('vid_auto6').variants[0].id) === '', 'R37: take A of a video approved (automation off)');
      const ja = A.stagePublish('vid_auto6', 'youtube'); A.setPublishFields(ja, { madeForKids: false, synthetic: false, paidPlacement: false, action: 'upload_private' }); run(1); clear(ja); run(1);
      ok(A.confirmSend(ja, 'upload_private') === '' && toDone(ja, 'private_done'), `R37: he sent take A, version 1 himself (${J(ja).status})`);
      const wins = [0, 1, 2, 3, 4, 5, 6].flatMap(day => [9, 13, 17, 21].map(hour => ({ day, hour })));
      A.setAutomation({ enabled: true, perWeek: 14, windows: wins, maxPerRun: 3, askBefore: { firstOnPlatform: false, anyLookAt: false } }); run(1); await sleep();
      ok(A.approveTake('vid_auto6', vv('vid_auto6').variants[1].id) === '', 'R37: take B approved while automation runs');
      const p6a = automationPlanFor(D(), 'vid_auto6'); const jb = A.stagePublish('vid_auto6', 'youtube'); const p6b = automationPlanFor(D(), 'vid_auto6'); run(1);
      const sk6 = automationStatus(D()).skipped.find(x => x.videoId === 'vid_auto6');
      ok([p6a, p6b].every(p => p.code === 'has_job' && p.earlierId === ja && /came first: take A, version 1, set up by you, now on YouTube as Private/.test(p.words) && !/take B, version 1, set up/.test(p.words) && !/not sent yet\)/.test(p.words))
        && p6a.words === p6b.words && !J(jb).auto && sk6?.reason === p6b.words && sk6.name === `“${vv('vid_auto6').title}” (YouTube title “${J(jb).title}”)`,
        `R37: "set up before" names the upload that came first (take A, version 1, by you), never the job it describes, the same before and after he opens the review (${p6b.words} | ${sk6?.name})`); seen.lines.push(p6b.words);
      /* a2. he changes take A (version 2) and approves it: the reason still names take A, version 1 (the upload that came first),
       *     never "take A, version 2: not sent yet", before and after its review is set up */
      A.setTakeVoice('vid_auto6', vv('vid_auto6').variants[0].id, { rate: 1.1 }); await Promise.resolve(); run(1); readyTake(D(), 'vid_auto6', 0);
      ok(A.approveTake('vid_auto6', vv('vid_auto6').variants[0].id) === '' && vv('vid_auto6').variants[0].version === 2, 'R37: take A, version 2 approved');
      const p6c = automationPlanFor(D(), 'vid_auto6'); const jc = A.stagePublish('vid_auto6', 'youtube'); run(1); const p6d = automationPlanFor(D(), 'vid_auto6');
      ok([p6c, p6d].every(p => p.code === 'has_job' && p.earlierId === ja && /came first: take A, version 1, set up by you, now on YouTube as Private/.test(p.words) && !/take A, version 2, set up|version 2: not sent yet/.test(p.words)) && J(jc)?.version === 2,
        `R37: after a change, "set up before" still names take A, version 1, never take A, version 2 itself (${p6d.words})`); seen.lines.push(p6d.words);
      /* R39: the rule in one wording (Settings' practice-copy card says ONE_UPLOAD_RULE too), and the same title is caught on its own
       *      project: take A, version 2 goes out with take A, version 1's title, which is already on the channel */
      ok([p6b, p6d].every(p => p.words.includes(` ${ONE_UPLOAD_RULE} ${ONE_UPLOAD_WHY} `)) && !/only picks up a video with no/.test(p6b.words + p6d.words),
        `R39: the one-upload rule reads the same in every reason as in Settings (${p6b.words})`);
      { const sm = item(jc, 'title-same'); seen.items.push(sm || {});
        /* (the scratch videos share the example's titles, so other projects' uploads have this title too) */
        ok(J(jc).title === J(ja).title && !!sm && /(is word for word the title of \d+ other uploads sent to|other uploads sent to Pocket Physics \(demo\) have this title word for word)/.test(sm.message)
          && !TITLES.titleCheck(D(), titleOfJob(J(ja))).same.some(x => x.jobId === ja) && TITLES.titleCheck(D(), titleOfJob(J(jc))).same.some(x => x.jobId === ja && x.own)
          && TITLES.titleWords({ ...TITLES.titleCheck(D(), titleOfJob(J(jc))), same: TITLES.titleCheck(D(), titleOfJob(J(jc))).same.filter(x => x.own) }).message.startsWith(`The title “${J(jc).title}” is word for word the title of another upload sent to Pocket Physics (demo): take A, version 1 of “Self check: set up first” (on YouTube as Private`),
          `R39: the identical-title check covers another take or version of the same project already on the channel, never the upload itself (${sm?.message})`);
        /* R39: taking the approval back and approving the same take and version again carries on with this review where he left it
         *      (Studio's approve dialog says so): what he marked as fine here stays with it, and the store keeps his reason (here the
         *      same title is Studio's carried decision, so a block he marked as fine on Publishing is put in its place) */
        const mine = { id: 'title-same', kind: 'metadata', severity: SEVERITY.BLOCK, message: 'Self check: the same title, marked as fine here.', fix: '', go: '', canMarkFine: true, source: '', resolved: true, resolution: 'Self check: I am reusing this title on purpose', at: null };
        const withMine = (j) => ({ ...j, reviewItems: [...(j.reviewItems || []).filter(r => r.id !== 'title-same'), mine] });
        const tA = vv('vid_auto6').variants[0]; A.unapproveTake('vid_auto6'); run(1);
        const gap = reviewItems(withMine(J(jc)), D()), kept = gap.find(r => r.id === 'title-same');
        ok(gap.find(r => r.id === 'take-changed')?.severity === SEVERITY.BLOCK && kept?.message === mine.message && kept.canMarkFine && kept.severity === SEVERITY.BLOCK
          && !reviewItems(withMine(J(jc)), { ...D(), videos: D().videos.map(v => v.id === 'vid_auto6' ? { ...v, variants: v.variants.map((t, i) => i ? t : { ...t, version: 3 }) } : v) }).some(r => r.id === 'title-same'),
          `R39: while no take is approved, what he marked as fine stays listed with the review, for the same take and version only (${gap.map(r => r.id).join(', ')})`);
        await sleep(); ok(A.approveTake('vid_auto6', tA.id) === '' && vv('vid_auto6').variants[0].version === 2, 'R39: the same take and version approved again'); run(1);
        ok(!item(jc, 'take-changed') && !!item(jc, 'title-same'), 'R39: approved again, the review carries on'); }
      /* b. automation will take it: Studio's summary reads the plan (never "nothing is sent until you do"); TikTok is not in its words */
      await sleep(); ok(A.approveTake('vid_auto7', vv('vid_auto7').variants[0].id) === '', 'R37: a take approved while automation runs');
      const pl7 = approvedPlaces(D(), 'vid_auto7', ['youtube', 'tiktok']);
      ok(pl7.autoYT && pl7.todo.join() === 'youtube,tiktok' && /^Tubeline \(automation\) sets up its YouTube Shorts review on its next run, waits there for your answers to .*, then uploads it as Private, set to go public at your next free posting window \(now /.test(pl7.plan.next) && pl7.plan.thenSends && !/TikTok/.test(pl7.plan.words + pl7.plan.next),
        `R37: Studio's summary says automation takes the YouTube upload, and the plan never speaks for TikTok (${pl7.plan.next})`); seen.lines.push(pl7.plan.next, pl7.plan.words);
      run(1); const j7 = ytJob('vid_auto7')?.id;
      ok(!!j7 && J(j7).auto, 'R37: automation set up its review'); A.setPublishFields(j7, { madeForKids: false, synthetic: false, paidPlacement: false }); clear(j7); run(1);
      const pl7b = approvedPlaces(D(), 'vid_auto7', ['youtube', 'tiktok']), ao7 = alreadyOutWords(D(), 'vid_auto7', J(j7).variantId, J(j7).version, 'approved'), p7s = automationPlanFor(D(), 'vid_auto7');
      ok(J(j7).status === 'uploading' && pl7b.going.join() === 'youtube' && !pl7b.done.length && !/already on YouTube/.test(ao7.tail) && /being sent to YouTube now/.test(ao7.tail) && ao7.head === 'On its way' && p7s.code === 'auto_sending',
        `R37: while automation's upload runs it is "being sent now", never "already on YouTube" or done (${J(j7).status}: ${ao7.tail} | ${p7s.words})`); seen.lines.push(ao7.tail, p7s.words);
      /* R37: an upload still being sent is never "Scheduled on YouTube", and the window it holds says it is being sent */
      { const st = automationStatus(D()), sr = st.sending.find(x => x.jobId === j7), wpx = windowPlan(D(), iso(ms(J(j7).publishAt) - 60e3)), sw7 = wpx.skipped.find(x => x.at === J(j7).publishAt);
        ok(!st.scheduled.some(x => x.jobId === j7) && !!sr && /^being sent now \(demo\) by Tubeline \(automation\), set to go public at .+ once it arrives$/.test(sr.words) && /Being sent now \(demo\), not on YouTube yet: .+, by Tubeline \(automation\), set to go public at .+ once it arrives\./.test(st.headline) && (st.headline.match(/being sent now/gi) || []).length === 1
          && /is being sent now, set to go public then once it arrives$/.test(sw7?.why || '') && !/already goes public/.test(sw7?.why || '') && /Being sent now \(demo\), not on YouTube yet/.test(scheduledWords(D())) && /being sent now \(demo\); pausing does not stop it: .+, by Tubeline \(automation\), set to go public at /.test(pauseWords(D()).line),
          `R37: automation's upload on its way is listed as being sent, not scheduled, and the window it holds says so (${sr?.words} | ${sw7?.why})`); seen.lines.push(sr?.words || '', sw7?.why || '', st.headline, scheduledWords(D()), pauseWords(D()).line); }
      /* R37: one sent and being checked is said as that, and "being sent now" or "sent" is never said twice in one sentence */
      { const ck = { name: '“X”', status: 'uncertain', words: 'sent (demo) by you; Tubeline is checking whether it arrived. If it did, it goes public at T' },
          go = { name: '“Y”', status: 'uploading', words: 'being sent now (demo) by Tubeline (automation), set to go public at T once it arrives' };
        const w1 = goingWords([ck]), w2 = goingWords([go, ck]), w3 = sendingLine([go, ck], 'paused');
        ok(w1 === 'Sent (demo), not confirmed on YouTube yet: “X”, by you; Tubeline is checking whether it arrived. If it did, it goes public at T.'
          && w2 === 'Being sent or checked now (demo), not on YouTube yet: “Y”, by Tubeline (automation), set to go public at T once it arrives; “X”, sent by you; Tubeline is checking whether it arrived. If it did, it goes public at T.'
          && /^2 uploads were already on their way \(demo\), so they carry on, not on YouTube yet: /.test(w3),
          `R37: an upload being checked reads as sent, not as being sent (${w1} | ${w2} | ${w3})`); seen.lines.push(w1, w2, w3); }
      const ref7 = uploadRef(D(), vv('vid_auto7'), J(j7));
      ok(/^take A, version 1, set up by Tubeline \(automation\), being sent now/.test(ref7) && !/now being sent now/.test(ref7), `R37: an upload on its way is named without "now being sent now" (${ref7})`);
      /* c. automation's own upload did not arrive: said as exactly that, and waiting for him, never "left to you" as an earlier upload */
      ok(tryProblem(api, j7, 'drop_lost') === '', 'R37: connection drop (not found) armed on automation\'s upload');
      let ao7u = null; for (let i = 0; i < 30 && J(j7).status !== 'failed'; i++) { run(1); if (!ao7u && J(j7).status === 'uncertain') ao7u = alreadyOutWords(D(), 'vid_auto7', J(j7).variantId, J(j7).version, 'approved'); }
      ok(!!ao7u && ao7u.head === 'On its way' && /was sent to YouTube, and Tubeline is checking whether it arrived/.test(ao7u.tail) && !/already on YouTube|being sent to YouTube now/.test(ao7u.tail),
        `R37: while Tubeline checks whether it arrived, it is "on its way", never "already out" (${ao7u?.head}: ${ao7u?.tail})`); if (ao7u) seen.lines.push(ao7u.tail);
      ok(outHead([{ j: { status: 'scheduled' }, going: true }]) === 'Already out' && outHead([{ j: { status: 'uploading' }, going: true }]) === 'On its way'
        && outHead([{ j: { status: 'live' } }, { j: { status: 'uncertain' }, going: true }]) === 'Already out, or on its way',
        'R37: a scheduled release is "already out" (it is on YouTube), one being sent or checked is "on its way"');
      const p7 = automationPlanFor(D(), 'vid_auto7'), st7 = automationStatus(D());
      ok(J(j7).status === 'failed' && p7.code === 'auto_failed' && p7.words === 'Automation\'s upload of take A, version 1 did not arrive; it does not try again by itself; press Try again on Publishing.'
        && st7.waiting.some(x => x.videoId === 'vid_auto7' && x.reason === p7.words) && !st7.skipped.some(x => x.videoId === 'vid_auto7'),
        `R37: automation's own failed upload is said as that, under waiting (${p7.words})`); seen.lines.push(p7.words);
      /* d. the "Ask me first" rule for the first upload: automation is never said to send what that rule keeps for him */
      await sleep(); ok(A.approveTake('vid_auto9', vv('vid_auto9').variants[0].id) === '', 'R37: another take approved while automation runs'); run(1);
      const j9 = ytJob('vid_auto9')?.id, p9 = automationPlanFor(D(), 'vid_auto9');
      ok(!!j9 && J(j9).auto && p9.code === 'needs_you' && p9.thenSends && /^When you answer the last thing it waits for, Tubeline asks you first/.test(p9.confirmNote), `R37: with no rule in the way, it says it sends once he has answered (${p9.words})`);
      const firstDoc = { ...D(), automation: { ...D().automation, askBefore: { firstOnPlatform: true, anyLookAt: false } }, publishJobs: D().publishJobs.map(j => j.id === j9 ? j : { ...j, confirmedAt: null }) };
      const pf = automationPlanFor(firstDoc, 'vid_auto9');
      ok(pf.code === 'needs_you' && !pf.thenSends && !pf.confirmNote && /Your “Ask me first” rule for the first upload is on/.test(pf.words) && /you choose how it goes out and send it yourself on Publishing/.test(pf.words) && !/within a few seconds|uploads it as Private on its next run/.test(pf.words + pf.next),
        `R37: with "Ask me first" for the first upload, no send is promised (${pf.words})`); seen.lines.push(pf.words);
      /* R38: a reason of his that says it stays private is never overruled by automation making it public; his own Schedule says it */
      { const pj = { ...J(j9), reviewItems: [...J(j9).reviewItems.filter(r => r.id !== 'title-same'), { id: 'title-same', kind: 'metadata', severity: SEVERITY.BLOCK, message: 'The title is word for word the title of another upload sent to Pocket Physics (demo): take A, version 1 of “x” (public). YouTube\'s inauthentic content policy covers repetitive videos.', fix: '', go: '', canMarkFine: true, source: '', resolved: true, resolution: 'A practice copy I keep private', at: null }] };
        const ac = autoChooser(pj, D()), pdoc = { ...D(), publishJobs: D().publishJobs.map(j => j.id === j9 ? pj : j) }, pp = automationPlanFor(pdoc, 'vid_auto9');
        const ew = effectWords({ ...pj, status: 'ready', publishAt: iso(Date.now() + 864e5) }, 'schedule', D()), pl = ew.lines.find(l => /^Your reason for /.test(l)) || '';
        ok(/^Your reason for the title another upload already has says “A practice copy I keep private”, and Tubeline \(automation\) would make it public, so you choose how it goes out and send it yourself \(Upload privately keeps it private\)\.$/.test(ac)
          && !pp.sends && !pp.thenSends && pp.words.includes('A practice copy I keep private') && /^Your reason for the title another upload already has says “A practice copy I keep private”, and this goes public at .+\. To keep it private, go back and choose Upload privately\.$/.test(pl)
          && !autoChooser({ ...pj, reviewItems: pj.reviewItems.map(r => r.id === 'title-same' ? { ...r, resolution: 'A practice copy for trying automation' } : r) }, D()),
          `R38: "keep private" in his reason stops automation making it public, and his own Schedule says it before he confirms (${ac} | ${pl})`); seen.lines.push(ac, pl, pp.words); }
      /* e. a duplicate title with a question mark is said whole, with the project it belongs to */
      const tq = 'Moon Gone? Giant Wave', dup = `The title “${tq}” is word for word the title of another upload sent to Pocket Physics (demo): take A, version 1 of “What if the Moon disappeared tonight? (practice copy 1)” (Private). YouTube's inauthentic content policy covers repetitive videos.`;
      const dupDoc = { ...D(), publishJobs: D().publishJobs.map(j => j.id === j9 ? { ...j, reviewItems: [{ id: 'title-same', kind: 'metadata', severity: SEVERITY.BLOCK, resolved: false, message: dup, fix: '', go: '', canMarkFine: true }, ...j.reviewItems.filter(r => r.id !== 'title-same')] } : j) };
      const pd9 = automationPlanFor(dupDoc, 'vid_auto9'), wd9 = automationStatus(dupDoc).waiting.find(x => x.videoId === 'vid_auto9');
      ok(pd9.words.includes(`“The title ‘${tq}’ is word for word the title of another upload sent to Pocket Physics (demo): take A, version 1 of ‘What if the Moon disappeared tonight? (practice copy 1)’ (Private)”`) && wd9?.reason === pd9.words && wd9.name.startsWith(`“${vv('vid_auto9').title}”`) && whole(`Before. ${dup}`, 120) === 'Before.',
        `R37: a duplicate title with "?" in it is never cut at the "?", and the row names its project (${pd9.words} | ${wd9?.name})`); seen.lines.push(pd9.words);
      /* f. Resume: every take approved during this pause is named, also one he then sent himself; "none" only when there is none */
      A.pauseAutomation('self check: R37'); await sleep();
      const w0 = approvalsWhilePaused(D());
      ok(!w0.rows.length && /^You have approved no take since you paused automation/.test(w0.none), `R37: nothing approved yet during this pause (${w0.none})`);
      ok(A.approveTake('vid_auto8', vv('vid_auto8').variants[1].id) === '', 'R37: a take approved while automation is paused');
      const j8 = A.stagePublish('vid_auto8', 'youtube'); A.setPublishFields(j8, { madeForKids: false, synthetic: false, paidPlacement: false, action: 'upload_private' }); run(1); clear(j8); run(1);
      ok(A.confirmSend(j8, 'upload_private') === '' && toDone(j8, 'private_done'), 'R37: he sent it himself while automation was paused');
      const w1 = approvalsWhilePaused(D()), r1 = w1.rows.find(x => x.videoId === 'vid_auto8');
      ok(w1.rows.length === 1 && r1?.state === 'sent' && /^You approved take B, version 1 on .*\. Already sent by you on YouTube Shorts: on YouTube as Private/.test(r1.words) && /you approved 1 take\. A take approved while it was paused stays yours to send/.test(w1.head) && !w1.none,
        `R37: the Resume dialog names the take approved while paused, already sent by him (${w1.head} ${r1?.words})`); seen.lines.push(w1.head, r1?.words || '');
      A.resumeAutomation(); A.setAutomation({ enabled: false });
      /* g. R37: a change of time zone moves what the posting windows mean: said once in the activity list and as a rule */
      A.setAutomation({ enabled: true, windows: [{ day: 2, hour: 17 }] }); run(1);
      A.setProfile({ timezone: 'Europe/London' }); run(2);
      const zs = D().audit.filter(e => e.action === 'automation.zone'), zr = automationStatus(D()).rules.find(r => /clock times in UK \(London\) time/.test(r)) || '';
      ok(zs.length === 1 && zs[0].target === 'zone:America/Chicago>Europe/London' && /^Tubeline \(automation\): your time zone changed from US Central \(Chicago\) to UK \(London\), so your posting windows now mean UK \(London\) time: Tuesdays at 5:00 PM is now 5:00 PM UK \(London\) time \(before: 5:00 PM US Central \(Chicago\) time, which is Tuesday 11:00 PM UK \(London\) time\)\. Uploads already scheduled keep their moment\. To keep the old times, change the windows in Settings, Automation\.$/.test(zs[0].detail)
        && /since you changed your time zone from US Central \(Chicago\)/.test(zr), `R37: the change of time zone says what the windows now mean, once (${zs[0]?.detail} | ${zr})`); seen.lines.push(zs[0]?.detail || '', zr);
      A.setAutomation({ windows: [{ day: 2, hour: 18 }] }); run(1);
      ok(!automationStatus(D()).rules.some(r => /clock times in UK \(London\) time since/.test(r)), 'R37: windows set again in the new time zone: the note goes');
      A.setAutomation({ enabled: false }); A.setProfile({ timezone: 'America/Chicago' }); run(1);
      ok(D().audit.filter(e => e.action === 'automation.zone').length === 1, 'R37: with automation off, a change of time zone writes nothing about windows');

      /* R38a. the audit trail names what really happened: take A, version 1 scheduled; take B approved (A replaced); take B changed
       *       (B's approval taken back). Never "you took back approval of take A" at the time take B was changed; the warning, the
       *       review, the record and the "Live" entry give the same reason */
      { const V = 'vid_r38a', va = () => vv(V), at0 = iso(Math.max(now, Date.now()) + 2 * 3600e3);
        ok(A.approveTake(V, va().variants[0].id) === '', 'R38: take A approved (automation off)');
        const js = A.stagePublish(V, 'youtube'); A.setPublishFields(js, { madeForKids: false, synthetic: false, paidPlacement: false, action: 'schedule', publishAt: at0 }); run(1); clear(js); run(1);
        ok(A.confirmSend(js, 'schedule') === '' && toDone(js, 'scheduled'), `R38: take A, version 1 scheduled (${J(js).status})`);
        await sleep(); ok(A.approveTake(V, va().variants[1].id) === '', 'R38: take B approved instead'); run(1);
        const s1 = approvalStory(D(), J(js)), w1 = D().audit.filter(e => e.action === 'publish.warn' && e.target === V).pop()?.detail || '';
        ok(s1.kind === 'replaced' && /^Take A, version 1 stopped being the approved take when you approved take B \(/.test(s1.words) && !s1.then && /but take A, version 1 stopped being the approved take when you approved take B \(/.test(w1),
          `R38: replaced by take B: said as that, in the story and the activity list (${s1.words} | ${w1})`); seen.lines.push(s1.words, w1);
        await sleep(); A.setTakeVoice(V, va().variants[1].id, { rate: 1.1 }); await Promise.resolve(); run(1);
        const s2 = approvalStory(D(), J(js)), bAt = when(va().variants[1].history.slice(-1)[0].at, D());
        const warns = D().audit.filter(e => e.action === 'publish.warn' && e.target === V).map(e => e.detail), tc = reviewItems(J(js), D()).find(r => r.id === 'take-changed');
        ok(!va().approvedVariantId && s2.kind === 'replaced' && s2.end === s1.end && s2.then === `Then you changed take B (${bAt}), which took back its approval, so no take is approved now.`
          && !warns.some(w => /took back approval of take A/i.test(w)) && !/took back approval of take A/i.test(lastLine(J(js))) && !/took back approval of take A/i.test(approvalGone(D(), J(js))),
          `R38: take B changed: the story names take B's change at its own time, and never credits him with taking back take A (${s2.words})`); seen.lines.push(s2.words, lastLine(J(js)), ...warns);
        const rec = platformRecord(D(), V).entries.find(e => e.jobId === js), sg = stillGoingPublic(D(), V).find(x => x.jobId === js);
        ok(rec?.takenBack === s2.words && sg?.gone === s2.words, `R38: the record and "still going public" give the same reason (${rec?.takenBack})`);
        now = ms(J(js).publishAt) + TICK_MS; run(1);
        const live = lastLine(J(js)), liveE = D().audit.filter(e => e.action === 'publish.live' && e.target === V).pop()?.detail || '';
        ok(J(js).status === 'live' && /^Released: /.test(live) && live.includes(s2.end) && !/took back approval of take A/i.test(live + liveE) && liveE.includes(s2.end) && live.length <= 300,
          `R38: the "Live" entry gives the same true reason (${live})`); seen.lines.push(live, liveE);
        /* a take-back he really made is still said as his, about that take */
        const s3 = approvalStory({ ...D(), audit: [...D().audit, { action: 'studio.approve', target: V, actor: 'owner', at: iso(Date.now() + 1000), detail: 'Approved take C (version 1) of "x"' }, { action: 'studio.unapprove', target: V, actor: 'owner', at: iso(Date.now() + 2000), detail: 'Took back approval of take C' }] }, J(js));
        ok(s3.end === s2.end && /you took back approval of take C \(/.test(s3.then) && !/take A, version 1 \(/.test(s3.then), `R38: later steps are named for the take they were about (${s3.then})`); }

      /* R38b. paused: one decision, the same as while automation runs. A take approved before automation was turned on is left to
       *       him while paused (never "picked up when you resume"), the Resume list has exactly what Resume hands over, and Resume
       *       does what the paused screens said */
      { const V1 = 'vid_r38b', V2 = 'vid_r38c';
        ok(A.approveTake(V1, vv(V1).variants[1].id) === '', 'R38: take B approved while automation is off'); await sleep();
        A.setAutomation({ enabled: true, perWeek: 14, windows: wins, maxPerRun: 3, askBefore: { firstOnPlatform: false, anyLookAt: false } }); run(1);
        const on1 = automationPlanFor(D(), V1); await sleep();
        ok(A.approveTake(V2, vv(V2).variants[0].id) === '', 'R38: another take approved while automation runs (not picked up yet)');
        await sleep(); A.pauseAutomation('self check: R38'); run(1);
        const p1 = automationPlanFor(D(), V1), p2 = automationPlanFor(D(), V2), st = automationStatus(D());
        ok(on1.code === 'before_on' && p1.code === 'before_on' && p1.words === on1.words && !p1.resumes && !/when you resume it, automation picks it up/.test(p1.words) && p1.lead === 'Automation does not send this one.'
          && st.skipped.some(x => x.videoId === V1 && x.reason === p1.words) && !st.resumes.some(x => x.videoId === V1),
          `R38: paused, a take approved before automation was on reads as while it runs, and is left to him (${p1.words})`); seen.lines.push(p1.words);
        const handed = D().videos.filter(v => (v.platforms || []).includes('youtube') && (p => p.picks && !/^auto_/.test(p.code))(automationPlanFor(resumedDoc(D()), v.id))).map(v => v.id).sort().join();
        ok(p2.code === 'paused' && p2.resumes && !p2.lead && /when you resume it, automation picks it up/.test(p2.words) && st.resumes.some(x => x.videoId === V2 && x.reason === p2.words)
          && st.resumes.map(x => x.videoId).sort().join() === handed
          && !approvedPlaces(D(), V1).autoYT && approvedPlaces(D(), V2).autoYT,
          `R38: paused, the take Resume hands over is the only one listed as picked up, with the same words (${p2.words})`); seen.lines.push(p2.words);
        A.resumeAutomation(); run(2);
        const r1 = automationPlanFor(D(), V1), jb2 = D().publishJobs.find(j => j.videoId === V2 && j.platform === 'youtube');
        ok(r1.code === 'before_on' && r1.words === p1.words && !D().publishJobs.some(j => j.videoId === V1) && !!jb2?.auto,
          `R38: Resume did exactly what the paused screens said: take B left to him, the other take picked up (${r1.code}, ${jb2?.auto})`);
        A.setAutomation({ enabled: false }); run(1); } }
    const lateW = checkWords({ status: 'processing', lastCheckedAt: iso(Date.now() - 9000), demo: true }), doneW = checkWords({ status: 'private_done', lastCheckedAt: iso(Date.now() - 9000), demo: true }), okW = checkWords({ status: 'processing', lastCheckedAt: iso(Date.now() - 4000), demo: true });
    ok(/^Last checked 9 s ago · the next check is late/.test(lateW) && doneW === 'Last checked 9 s ago (demo)' && okW === 'Last checked 4 s ago · checks every 5 s while this page is open (demo)', `checks never say "every 5 s" beside a late or finished check (${lateW} | ${doneW})`); seen.lines.push(lateW, doneW, okW);
    const many = { skipped: Array.from({ length: 9 }, (_, i) => ({ at: iso(Date.now() + (i + 1) * 3600e3), why: i % 2 ? SOON_WHY : '“A title of about sixty characters, written out in full here” already goes public then' })) };
    const sw = [skipWords(many, D()), skipWords({ skipped: many.skipped.slice(0, 1) }, D()), skipWords(many, D(), 60)];
    ok(sw.every(x => x.length <= 300 && /^It skipped .*\.$/.test(x) && !/…/.test(x)) && /and 7 more windows that were not free\.$/.test(sw[0]) && sw[2] === 'It skipped 9 sooner windows that were not free.', `skipped windows are said whole, never cut off (${sw[0]})`); seen.lines.push(...sw);

    /* 12. every kind, the lengths the store keeps, plain words, and no links to a demo video */
    for (const j of D().publishJobs) seen.items.push(...reviewItems(j, D()));
    const kinds = new Set(seen.items.map(r => r.kind)), missing = REVIEW_KINDS.filter(k => !kinds.has(k));
    ok(!missing.length, `review items cover every kind${missing.length ? ' (missing: ' + missing.join(', ') + ')' : ''}`);
    const long = seen.items.filter(r => r.message.length > 300 || r.fix.length > 200 || r.go.length > 160 || r.id.length > 80);
    ok(!long.length, `every item fits what the store keeps${long.length ? ' (' + long[0].id + ')' : ''}`);
    const JARGON = /\b(OAuth|tokens?|idempoten\w*|API|webhooks?|quota)\b/i;
    seen.lines.push(CAPTION_FILE_WORDS, EXAMPLE_ARM, EXAMPLE_NOTE, ...D().audit.filter(e => /^publish\.(warn|unready)$/.test(e.action)).map(e => e.detail));
    const texts = [...seen.items.flatMap(r => [r.message, r.fix]), ...seen.lines, ...D().publishJobs.flatMap(j => j.log.map(l => l.text)), ...PROBLEMS.flatMap(p => [p.label, p.what])];
    const jar = texts.filter(s => JARGON.test(s));
    ok(!jar.length, `no jargon on screen${jar.length ? ' (' + jar[0].slice(0, 120) + ')' : ''}`);
    const LINK = /(youtube\.com|youtu\.be|tiktok\.com)/i;
    const links = [...D().publishJobs.filter(j => j.demo).flatMap(j => [j.url, ...j.log.map(l => l.text)]), ...seen.lines, ...seen.items.flatMap(r => [r.message, r.fix, r.go])].filter(s => LINK.test(s || ''));
    ok(!links.length && D().publishJobs.filter(j => j.demo).every(j => !j.url), `no youtube.com or tiktok.com link for a demo job${links.length ? ' (' + links[0].slice(0, 100) + ')' : ''}`);
    ok(readyRule(), 'every open job is ready exactly when no block is open');
    /* R35: nothing the engine or the store writes is cut off mid-sentence (an ellipsis outside a quoted title) */
    const cut = [...D().publishJobs.flatMap(j => j.log.map(l => l.text)), ...seen.lines, ...D().audit.filter(e => /^(publish|automation)\./.test(e.action)).map(e => e.detail)].filter(t => /…(?![”"])/.test(t || ''));
    ok(!cut.length, `nothing is cut off mid-sentence${cut.length ? ' (' + cut[0].slice(0, 160) + ')' : ''}`);
    /* 13. R40: ONE title judge and ONE decision for Studio and Publishing, and opening a screen changes nothing. A fresh scratch
     *     copy; Studio's engine is run by hand (PD.outsideNow, which the page runs on every store change it listens to). */
    { await loadScratch(scratchDoc()); mem = newMem();
      const SH = await import('./shell.js');
      const sleep = () => new Promise(r => setTimeout(r, 5)), vv = (id) => videoOf(D(), id), tk = (id, i) => vv(id).variants[i];
      const studio = () => PD.outsideNow(api), tf = (id, i) => PD.titleFindingOf(tk(id, i)), note = (id, i) => (tk(id, i).findings || []).find(f => f.check === 'approved_before') || null;
      const toDone = (id, st) => { for (let i = 0; i < 40 && J(id).status !== st; i++) run(1); return J(id).status === st; };
      const clearAll = (id) => { for (const r of openBlocks(id)) if (r.canMarkFine && r.id !== 'title-same') A.resolveReviewItem(id, r.id, 'Self check: R40'); };
      const okStudio = (id, i) => { const t = tk(id, i); for (const f of t.findings || []) if (f.severity === SEVERITY.BLOCK && !f.resolved && f.version === t.version) A.resolveFinding(id, t.id, f.id, 'Marked as fine: Self check: R40'); };
      const remade = (id, i) => { const t = tk(id, i); for (const s of STAGES) t.stages[s] = stageState({ status: JOB.DONE, version: t.version, updatedAt: iso(Date.now()) }); t.findings = []; };
      const answer = { madeForKids: false, synthetic: false, paidPlacement: false };
      A.setAutomation({ enabled: false }); studio();
      const P1 = 'vid_d6', P2 = 'vid_auto', T0 = tk(P1, 0).title;
      /* a. a practice copy's take A is approved first; then the example's take A, with the same title, is scheduled */
      okStudio(P2, 0); ok(A.approveTake(P2, tk(P2, 0).id) === '' && tk(P2, 0).title === T0, 'R40: a practice copy\'s take A approved before anything with its title was sent');
      await sleep(); okStudio(P1, 0); ok(A.approveTake(P1, tk(P1, 0).id) === '', 'R40: the example\'s take A approved');
      const j1 = A.stagePublish(P1, 'youtube'); A.setPublishFields(j1, { ...answer, action: 'schedule', publishAt: iso(Date.now() + 3 * 86400e3) }); run(1); clearAll(j1); run(1);
      ok(A.confirmSend(j1, 'schedule') === '' && toDone(j1, 'scheduled'), `R40: the example's take A, version 1 scheduled (${J(j1).status}; ${openBlocks(j1).map(r => r.id).join()})`);
      studio();
      /* b. another take of the same project, already scheduled, is found: word for word, case and punctuation aside */
      A.setTakeMeta(P1, tk(P1, 1).id, { title: T0.toLowerCase().replace(/[?!.]+$/, '') }); remade(P1, 1); studio();
      const fB = tf(P1, 1), cB = TITLES.titleCheck(D(), PD.titleOf(tk(P1, 1), vv(P1), D()));
      ok(cB.kind === 'same' && cB.same.some(x => x.jobId === j1 && x.own) && fB?.severity === SEVERITY.BLOCK && !fB.resolved && /is word for word the title of another upload sent to /.test(fB.message)
        && fB.message.includes(`take A, version 1 of “${vv(P1).title}” (scheduled to go public`) && !/shares most/.test(fB.message),
        `R40: Studio finds another take of the same project already scheduled, word for word with case and punctuation aside (${fB?.message})`);
      /* c. the practice copy's approved take A: the new upload reopens its title check in Studio, named, and the approval stays */
      const fA2 = tf(P2, 0), n2 = note(P2, 0);
      ok(vv(P2).approvedVariantId === tk(P2, 0).id && fA2?.severity === SEVERITY.BLOCK && !fA2.resolved && /New since you approved it: take A, version 1 of “/.test(fA2.message) && (!n2 || n2.severity !== SEVERITY.BLOCK),
        `R40: a new upload with the same title reopens the approved take's title check, naming it, and the approval stays (${fA2?.message})`);
      const j2 = A.stagePublish(P2, 'youtube'); A.setPublishFields(j2, answer); reviewAll(api);
      const i2 = item(j2, 'title-same');
      ok(i2?.severity === SEVERITY.BLOCK && i2.canMarkFine && i2.message === tf(P2, 0).message && i2.fix.startsWith(TITLES.SAME_FIX) && TITLES.SAME_PLACEHOLDER === 'For example: I am reusing this title on purpose',
        `R40: the same pair of titles gets the same words in Studio and on Publishing (${i2?.message} | ${tf(P2, 0)?.message})`);
      ok(resolveTitleSame(api, j2, 'Self check: R40, reusing it on purpose') && tf(P2, 0).resolved && tf(P2, 0).resolution === 'Marked as fine: Self check: R40, reusing it on purpose',
        `R40: a reason given on Publishing is kept on Studio's title check (${tf(P2, 0)?.resolution})`);
      studio(); reviewAll(api);
      const i2b = item(j2, 'title-same');
      ok(tf(P2, 0).resolved && i2b?.severity === SEVERITY.INFO && i2b.resolved && i2b.resolution === 'Self check: R40, reusing it on purpose' && i2b.message === tf(P2, 0).message && !/New since/.test(i2b.message) && !openBlocks(j2).some(r => r.id === 'title-same'),
        `R40: settled on Publishing, it is settled in Studio, in the same words, and neither asks again (${i2b?.message})`);
      /* d. the reverse: a reason given in Studio settles it on Publishing */
      A.resolveFinding(P1, tk(P1, 1).id, tf(P1, 1).id, 'Marked as fine: Self check: R40, the same title on purpose'); okStudio(P1, 1); studio();
      await sleep(); ok(A.approveTake(P1, tk(P1, 1).id) === '', `R40: take B approved once its title is settled in Studio (${(tk(P1, 1).findings || []).filter(f => f.severity === SEVERITY.BLOCK && !f.resolved).map(f => f.check).join()})`);
      const j3 = A.stagePublish(P1, 'youtube'); A.setPublishFields(j3, answer); reviewAll(api);
      const i3 = item(j3, 'title-same');
      ok(J(j3).variantId === tk(P1, 1).id && i3?.severity === SEVERITY.INFO && i3.resolved && i3.resolution === 'Self check: R40, the same title on purpose' && !i3.canMarkFine && i3.message === tf(P1, 1).message,
        `R40: a reason given in Studio settles it on Publishing, in the same words (${i3?.message})`);
      ok(items(j3).some(r => r.id.startsWith('own-') && /^The title: /.test(r.message)), 'R40: a title he wrote that another upload has gets both "you wrote this line" and the same-title item');
      /* e. a re-run after another upload goes public reopens nothing and takes back no approval */
      const b5 = { f: { ...tf(P2, 0) }, n: JSON.stringify(note(P2, 0)), at: vv(P2).approvedAt };
      run(1, 4 * 86400e3); studio(); run(1);
      const f5 = tf(P2, 0);
      ok(J(j1).status === 'live' && f5.id === b5.f.id && f5.resolved && f5.resolution === b5.f.resolution && f5.message.includes('(public)') && JSON.stringify(note(P2, 0)) === b5.n
        && vv(P2).approvedVariantId === tk(P2, 0).id && vv(P2).approvedAt === b5.at && item(j2, 'title-same')?.resolved && item(j2, 'title-same').message === f5.message,
        `R40: a re-run after another upload goes public does not reopen the decision or take back the approval (${J(j1).status}: ${f5.message})`);
      /* f. only a genuinely new upload with this title reopens it, and the words name it */
      A.setPublishFields(j3, { action: 'upload_private' }); run(1); clearAll(j3); run(1);
      ok(A.confirmSend(j3, 'upload_private') === '' && toDone(j3, 'private_done'), `R40: the example's take B sent as Private (${J(j3).status}; ${openBlocks(j3).map(r => r.id).join()})`);
      studio(); run(1);
      const f6 = tf(P2, 0);
      ok(f6.severity === SEVERITY.BLOCK && !f6.resolved && /New since you marked it as fine: take B, version \d+ of “/.test(f6.message) && item(j2, 'title-same')?.severity === SEVERITY.BLOCK && !item(j2, 'title-same').resolved
        && item(j2, 'title-same').message === f6.message && vv(P2).approvedVariantId === tk(P2, 0).id,
        `R40: a new upload with this title reopens it in both places, named (${f6.message} | ${item(j2, 'title-same')?.severity} ${item(j2, 'title-same')?.resolved} ${item(j2, 'title-same')?.message === f6.message ? 'same words' : item(j2, 'title-same')?.message} | ${vv(P2).approvedVariantId === tk(P2, 0).id})`);
      /* g. TikTok is never held by a title check, also while the title check is open in Studio */
      const tj = A.stagePublish(P2, 'tiktok'); reviewAll(api);
      const ttOnly = PD.runChecks(tk(P2, 0), { ...D(), videos: D().videos.map(v => v.id === P2 ? { ...v, platforms: ['tiktok'] } : v) }).find(f => f.check === 'originality');
      ok(!!tj && !items(tj).some(r => r.id === 'title-same' || (/^claims-/.test(r.id) && r.id.endsWith(f6.id)) || (r.severity === SEVERITY.BLOCK && /title/i.test(r.id)))
        && !SH.approvedNeeds(vv(P2), 'tiktok').some(x => x.f.check === 'originality') && SH.approvedNeeds(vv(P2), 'youtube').some(x => x.f.check === 'originality') && ttOnly?.severity === SEVERITY.INFO,
        `R40: TikTok is never held by a title check (${items(tj).filter(r => r.severity === SEVERITY.BLOCK).map(r => r.id).join()} | ${ttOnly?.message})`);
      /* h. opening a screen changes nothing, and a take approved while automation was paused is never picked up */
      const V = 'vid_auto3', wins = [0, 1, 2, 3, 4, 5, 6].flatMap(day => [9, 13, 17, 21].map(hour => ({ day, hour })));
      A.setAutomation({ enabled: true, perWeek: 14, windows: wins, maxPerRun: 3, askBefore: { firstOnPlatform: false, anyLookAt: false } }); run(1); await sleep();
      okStudio(V, 1); ok(A.approveTake(V, tk(V, 1).id) === '', 'R40: take B approved while automation runs'); run(1);
      const aj = D().publishJobs.find(j => j.videoId === V && j.platform === 'youtube' && j.auto), ajId = aj?.id || '';
      ok(!!aj && aj.variantId === tk(V, 1).id && PUB_OPEN.includes(aj.status), `R40: automation set up take B's review and waits (${aj?.status})`);
      await sleep(); A.pauseAutomation('Self check: R40'); run(1); await sleep();
      okStudio(V, 2); ok(A.approveTake(V, tk(V, 2).id) === '', 'R40: take C approved while automation is paused'); run(1);
      /* a copy of the view of its own (the query makes a separate module), so the Publishing page open in this tab keeps its own
       * state, store and listeners: drawing and destroying the shared one left the open page deaf to his answers until he moved on */
      const view = (await import('./views/publishing.js?publish-selfcheck')).default, el = document.createElement('div'), snap = JSON.stringify(D());
      /* drawn in the page (hidden), as the router draws it: the view paints only into a connected element */
      el.hidden = true; document.body.append(el); let txt = '';
      try { view.render(el, { store: api, params: [V], query: { p: 'youtube' }, toast() {}, go() {} }); await Promise.resolve(); txt = el.textContent; } finally { view.destroy?.(); el.remove(); }
      ok(JSON.stringify(D()) === snap && J(ajId).variantId === tk(V, 1).id && !D().publishJobs.some(j => j.videoId === V && j.variantId === tk(V, 2).id) && /Set it up for take C, version 1/.test(txt),
        `R40: drawing the review of a take approved while paused leaves the workspace exactly as it was${JSON.stringify(D()) === snap ? '' : ` (changed: ${(() => { const a = JSON.stringify(D()); let i = 0; while (i < a.length && a[i] === snap[i]) i++; return a.slice(Math.max(0, i - 200), i + 200); })()})`} (${J(ajId)?.variantId === tk(V, 1).id}, ${D().publishJobs.filter(j => j.videoId === V).map(j => `${j.variantId}:${j.status}:${j.auto}`).join()}, ${tk(V, 1).id}, ${tk(V, 2).id}, ${txt.length}: ${txt.slice(0, 300)})`);
      const st0 = automationStatus(D()), wp = approvalsWhilePaused(D()), inWp = new Set(wp.rows.map(x => x.videoId)), left = st0.skipped.filter(x => !inWp.has(x.videoId));
      ok([...st0.resumes, ...wp.rows, ...left].filter(x => x.videoId === V).length === 1 && !st0.resumes.some(x => x.videoId === V),
        `R40: the Resume dialog lists the take once, with one plan (${[...st0.resumes.filter(x => x.videoId === V).map(x => `Resume: ${x.code}`), ...wp.rows.filter(x => x.videoId === V).map(x => `approved while paused: take ${x.label}, version ${x.version} (${x.state})`), ...left.filter(x => x.videoId === V).map(x => `left: ${x.code}`)].join('; ') || 'not listed'})`);
      A.resumeAutomation(); run(3);
      const pv = automationPlanFor(D(), V);
      ok(pv.code === 'approved_paused' && J(ajId).variantId === tk(V, 1).id && !J(ajId).confirmedAt && !D().publishJobs.some(j => j.videoId === V && j.variantId === tk(V, 2).id),
        `R40: after Resume, the take approved while paused is not picked up, and automation's review keeps take B (${pv.code}, ${J(ajId).status})`);
      const mine = A.stagePublish(V, 'youtube'); run(3);
      ok(mine && mine !== ajId && J(ajId).status === 'cancelled' && /^Ended: you set up the review of take C, version 1 yourself, so automation's review of take B, version 1 ends here\. Nothing was sent\.$/.test(lastLine(J(ajId)))
        && !J(mine).auto && !J(mine).confirmedAt && automationPlanFor(D(), V).code === 'approved_paused',
        `R40: setting up take C himself ends automation's review of take B, named by letter, and automation never takes take C (${lastLine(J(ajId))})`);
      A.setAutomation({ enabled: false }); run(1); }
    /* 14. R40: a policy or rights problem shows up and blocks (simulated), a release time he picks close to another Short is said,
     *     and YouTube's paid product placement is checked against TikTok's commercial content for the same take and version */
    { await loadScratch(scratchDoc()); mem = newMem();
      const P = 'vid_d6', tA = () => videoOf(D(), P).variants[0];
      ok(A.approveTake(P, tA().id) === '', 'R40: take A approved for the last checks');
      const yt = A.stagePublish(P, 'youtube'), tt = A.stagePublish(P, 'tiktok'); run(1);
      /* a. the simulated rights and policy problems: review items that need him, at once; refused twice; Put it back takes them away */
      const po = problemOptions(J(yt), D());
      ok(['rights_flag', 'policy_flag'].every(k => po.find(x => x.key === k)?.ok) && !po.some(x => x.key === 'put_back'), 'R40: the problem menu offers a rights and a policy problem on a review not sent yet');
      ok(tryProblem(api, yt, 'rights_flag') === '' && item(yt, 'sim-rights')?.severity === SEVERITY.BLOCK && item(yt, 'sim-rights').kind === 'rights' && item(yt, 'sim-rights').canMarkFine
        && /^Rights \(simulated problem, demo\): /.test(item(yt, 'sim-rights').message) && J(yt).status !== 'ready' && needsYou(J(yt), D()).some(r => r.id === 'sim-rights')
        && /^Simulated problem: a rights problem shows up \(demo\)\./.test(lastLine(J(yt))) && tryProblem(api, yt, 'rights_flag') === 'It is on now. Put it back takes it away.',
        `R40: a rights problem shows up at once and blocks sending (${item(yt, 'sim-rights')?.message})`);
      ok(tryProblem(api, yt, 'policy_flag') === '' && item(yt, 'sim-policy')?.severity === SEVERITY.BLOCK && item(yt, 'sim-policy').source === SOURCES.inauthentic && /YouTube's policy on inauthentic content/.test(item(yt, 'sim-policy').message)
        && tryProblem(api, tt, 'policy_flag') === '' && /TikTok keeps unoriginal or reused material out of the For You feed/.test(item(tt, 'sim-policy')?.message || '') && item(tt, 'sim-policy').source === SOURCES.ttAiLabel
        && problemOptions(J(yt), D()).some(x => x.key === 'put_back:policy_flag' && x.ok && x.label === 'Put it back: A policy problem shows up'), `R40: a policy problem, in each platform's own cited words (${item(tt, 'sim-policy')?.message})`);
      seen.items.push(...items(yt), ...items(tt));
      /* marked as fine with a reason: it no longer blocks, and goes out on his word (listed with what he approves) */
      const rsv = A.resolveReviewItem(yt, 'sim-rights', 'I drew this picture myself');
      ok(rsv && item(yt, 'sim-rights').resolved && !needsYou(J(yt), D()).some(r => r.id === 'sim-rights') && needsYou(J(yt), D()).some(r => r.id === 'sim-policy')
        && onWordLines(J(yt), D()).some(l => /^Rights \(simulated problem, demo\): .*Marked as fine by you\. Your reason: “I drew this picture myself”$/.test(l)), 'R40: a rights problem marked as fine with his reason stops blocking and is listed with what goes out on his word');
      /* R44: with two on, a plain Put it back asks which; each Put it back undoes only the one it names, and says what is still on */
      ok(/^More than one simulated problem is on \(“A rights problem shows up” and “A policy problem shows up”\): pick which one to put back\.$/.test(tryProblem(api, yt, 'put_back')) && !!item(yt, 'sim-rights') && !!item(yt, 'sim-policy'),
        'R44: a plain Put it back with two problems on asks which, and changes nothing');
      ok(tryProblem(api, yt, 'put_back:rights_flag') === '' && !item(yt, 'sim-rights') && !!item(yt, 'sim-policy') && /^Put back \(demo\): “A rights problem shows up” is taken away\. Still on: “A policy problem shows up”\.$/.test(lastLine(J(yt)))
        && !!item(tt, 'sim-policy'), `R44: Put it back (rights) takes away only the rights problem, on this job only (${lastLine(J(yt))})`); seen.lines.push(lastLine(J(yt)));
      ok(tryProblem(api, yt, 'put_back:rights_flag') !== '' && tryProblem(api, yt, 'put_back:policy_flag') === '' && !item(yt, 'sim-policy') && /^Put back \(demo\): “A policy problem shows up” is taken away\.$/.test(lastLine(J(yt)))
        && tryProblem(api, tt, 'put_back') === '' && !item(tt, 'sim-policy') && !D().ui.pubFlags?.[`${yt}:rights_flag`], `R40: Put it back takes the simulated problems away (${lastLine(J(yt))})`);
      /* b. automation waits on a rights problem, and sends once he has dealt with it */
      const V = 'vid_auto2', wins = [0, 1, 2, 3, 4, 5, 6].flatMap(day => [9, 13, 17, 21].map(hour => ({ day, hour })));
      A.setAutomation({ enabled: true, perWeek: 14, windows: wins, maxPerRun: 3, askBefore: { firstOnPlatform: false, anyLookAt: false } }); run(1);
      await new Promise(r => setTimeout(r, 5)); ok(A.approveTake(V, videoOf(D(), V).variants[0].id) === '', 'R40: a take approved while automation runs'); run(1);
      const aj = D().publishJobs.find(j => j.videoId === V && j.platform === 'youtube' && j.auto)?.id || '';
      ok(!!aj && tryProblem(api, aj, 'rights_flag') === '', 'R40: a rights problem on automation\'s upload');
      A.setPublishFields(aj, { madeForKids: false, synthetic: false, paidPlacement: false }); run(3);
      const pw = automationPlanFor(D(), V);
      ok(!J(aj).confirmedAt && pw.code === 'needs_you' && /“Rights \(simulated problem, demo\): the preflight cannot confirm the licence of a picture in take A, version 1”/.test(pw.words),
        `R40: automation does not send while a rights problem is open, and says so (${pw.code}: ${pw.words})`); seen.lines.push(pw.words);
      A.resolveReviewItem(aj, 'sim-rights', 'I hold the licence for this picture'); run(3);
      ok(!!J(aj).confirmedAt && J(aj).action === 'schedule', `R40: once he dealt with it, automation sends it as it said (${J(aj).status})`);
      A.setAutomation({ enabled: false }); run(1);
      /* c. a release time he picks within an hour of another Short going public: to look at, said before he confirms; not otherwise */
      const d3 = jobOf(D(), 'pub_d3');
      A.setPublishFields(yt, { action: 'schedule', publishAt: d3.publishAt }); run(1);
      const pn = item(yt, 'publish-near'), ewn = effectWords(J(yt), 'schedule', D());
      ok(pn?.severity === SEVERITY.WARN && /^The release time you picked, .*, is close to another Short: “Can you hear a black hole\?” already goes public then\.$/.test(pn.message) && pn.fix.endsWith(NEAR_RULE)
        && ewn.lines.some(l => l.includes('already goes public then') && l.includes(NEAR_RULE)) && !needsYou(J(yt), D()).some(r => r.id === 'publish-near'),
        `R40: a time he picks where another Short goes public is said, and does not stop sending (${pn?.message})`);
      A.setPublishFields(yt, { publishAt: iso(ms(d3.publishAt) + 30 * 60e3) }); run(1);
      ok(/goes public within an hour of it, at /.test(item(yt, 'publish-near')?.message || ''), `R40: within the hour is said with the other Short's time (${item(yt, 'publish-near')?.message})`);
      A.setPublishFields(yt, { publishAt: iso(ms(d3.publishAt) + 3 * 3600e3) }); run(1);
      ok(!item(yt, 'publish-near') && !effectWords(J(yt), 'schedule', D()).lines.some(l => l.includes(NEAR_RULE)), 'R40: a time more than an hour from any other Short says nothing');
      seen.items.push(...(pn ? [pn] : [])); seen.lines.push(...ewn.lines);
      /* d. paid product placement (YouTube) against commercial content (TikTok), the same take and version */
      A.setPublishFields(yt, { paidPlacement: true }); run(1);
      const pmT = item(tt, 'paid-match');
      ok(pmT?.severity === SEVERITY.WARN && pmT.canMarkFine && /^Commercial content is off here, but the YouTube upload of take A, version 1 answers paid product placement: Yes\. Tubeline checks that the two answers agree\.$/.test(pmT.message)
        && !item(yt, 'paid-match'), `R40: TikTok's commercial content off beside YouTube's Yes is to look at, on the TikTok review only (TikTok's off is its default) (${pmT?.message})`);
      A.setPublishFields(tt, { tiktok: { commercial: { on: true, yourBrand: true } } }); run(1);
      ok(!item(tt, 'paid-match') && !item(yt, 'paid-match'), 'R40: the two answers agree: nothing to look at');
      A.setPublishFields(yt, { paidPlacement: false }); run(1);
      const pmY = item(yt, 'paid-match'), pmT2 = item(tt, 'paid-match');
      ok(/^Your answer here is paid product placement: No, but the TikTok post of take A, version 1 has commercial content on\./.test(pmY?.message || '') && /^Commercial content is on here, but the YouTube upload of take A, version 1 answers paid product placement: No\./.test(pmT2?.message || ''),
        `R40: commercial content on beside YouTube's No is asked on both reviews (${pmY?.message} | ${pmT2?.message})`);
      ok(A.resolveReviewItem(tt, 'paid-match', 'Only the TikTok version mentions my own guide') && item(tt, 'paid-match').resolved, 'R40: he can mark the difference as fine, with his reason');
      seen.items.push(...items(yt), ...items(tt)); }
    /* R47: Keep it private on a Short with a planned posting-time experiment says what to do so it can still run (the Live engine's
     *      own words for the Short as it is afterwards); with no experiment it says nothing more, and nothing is changed */
    { LIVE = LIVE || await import('./live-demo.js');
      const K = scratchDoc(), KD = () => K, kj = (K.publishJobs || []).find(o => o.status === 'scheduled' && o.platform === 'youtube');
      if (!kj) ok(false, 'R47: a scheduled YouTube upload to keep private');
      else {
        const before = JSON.stringify(KD()), none = keepPrivateXp(kj, KD());
        const dx = { ...KD(), experiments: [...(KD().experiments || []), { id: 'xp_r47', videoId: kj.videoId, platform: 'youtube', status: 'planned', hypothesis: 'Shorts that go out on a weekday may get more views at 24 hours',
          change: { field: 'timing', from: '', to: 'go out on a weekday' }, metric: 'views', age: '24h', createdFrom: { videoId: '', driverId: 'weekday:weekday' }, zone: '', baseline: {} }] };
        const kx = keepPrivateXp(kj, dx), kl = keepPrivateWords(kj, dx).lines;
        ok(!none.length && kx.length === 1 && /^Planned experiment on this Short: .+\. Kept private, it has no release time: set its release time on a weekday, Monday to Friday \(.+ time\) in YouTube Studio to make the change\.$/.test(kx[0])
          && kl.includes(kx[0]) && JSON.stringify(KD()) === before, `R47: Keep it private says what a planned posting-time experiment needs (${kx[0]})`);
        seen.lines.push(...kx);
      } }
    /* Wave 6 (R50): what this Short earns from, links viewers can't tap, and the disclosures it decides. A fresh scratch copy;
     *      money.js judges the link words, the money line and the bio link (the demo's TikTok: personal, 286 followers, not on). */
    { await loadScratch(scratchDoc()); mem = newMem();
      const V = 'vid_auto5', vv = () => videoOf(D(), V), tk = () => vv().variants[0], its = [];
      const say = (id) => { const xs = items(id); its.push(...xs); return xs; };
      A.setAutomation({ enabled: false });
      for (const f of tk().findings || []) if (f.severity === SEVERITY.BLOCK && !f.resolved && f.version === tk().version) A.resolveFinding(V, tk().id, f.id, 'Marked as fine: Self check: R50');
      ok(A.approveTake(V, tk().id) === '', 'R50: a scratch take approved');
      const yt = A.stagePublish(V, 'youtube'), tt = A.stagePublish(V, 'tiktok'); PD.outsideNow(api); run(1);
      const mu = item(yt, 'money-unset'), mt = item(tt, 'money-unset');
      /* R51: Studio asks it too (a look in its final checks); here it is this screen's own item, judged now, never twice */
      ok((tk().findings || []).some(f => f.check === 'money-unset' && f.version === tk().version) && ![...items(yt), ...items(tt)].some(r => r.id.startsWith('claims-') && r.message.includes(PD.MONEY_UNSET_STUDIO.slice(0, 40))),
        'R51: not answered is a look in Studio\'s final checks too, and Publishing lists it once (its own item)');
      ok(vv().money.kind === '' && mu?.severity === SEVERITY.WARN && mt?.severity === SEVERITY.WARN && mu.message === MONEY_UNSET && !mu.canMarkFine && /&field=money$/.test(mu.go) && !needsYou(J(yt), D()).some(r => r.id === 'money-unset')
        && !item(yt, 'money-paid') && !item(tt, 'money-commercial'), `R50: not answered: one look on both platforms, answered on the screen, nothing filled in for him (${mu?.message})`);
      ok(A.setVideoMoney(V, { kind: 'affiliate', product: 'Plasma ball (demo)' }) === '', 'R50: he answers “An affiliate link” with a product'); run(1);
      ok(!item(yt, 'money-unset') && !item(tt, 'money-unset'), 'R50: answering it resolves the look on both platforms (the same field)');
      const mc = item(tt, 'money-commercial');
      ok(mc?.severity === SEVERITY.BLOCK && !mc.canMarkFine && /^TikTok requires the commercial content setting for a post that earns you money\. Turn it on and tick Branded content\. You can't change this label after posting\.$/.test(mc.message) && J(tt).status !== 'ready',
        `R50: TikTok, affiliate with commercial content off: blocked (${mc?.message})`);
      A.setPublishFields(tt, { tiktok: { commercial: { on: true, yourBrand: true } } }); run(1);
      const mw = item(tt, 'money-commercial');
      ok(mw?.severity === SEVERITY.WARN && mw.canMarkFine && /only Your brand is ticked\. Tick Branded content \(TikTok labels it “Paid partnership”\)\. You can't change this label after posting\.$/.test(mw.message), `R50: affiliate with only Your brand: a look (${mw?.message})`);
      A.setPublishFields(tt, { tiktok: { commercial: { branded: true } } }); run(1);
      ok(!item(tt, 'money-commercial'), 'R50: Branded content ticked: the money check is satisfied');
      ok(A.setVideoMoney(V, { kind: 'own', product: 'Moon cards (demo)' }) === '', 'R50: he changes the answer to his own offer'); A.setPublishFields(tt, { tiktok: { commercial: { yourBrand: false, branded: true } } }); run(1);
      const ow = item(tt, 'money-commercial');
      ok(ow?.severity === SEVERITY.WARN && /^This Short is about your own offer, but only Branded content is ticked\. Tick Your brand \(TikTok labels it “Promotional content”\)\./.test(ow.message), `R50: own offer with only Branded content: a look (${ow?.message})`);
      A.setVideoMoney(V, { kind: 'affiliate' }); A.setPublishFields(yt, { madeForKids: false, synthetic: false, paidPlacement: false }); run(1);
      const mp = item(yt, 'money-paid');
      ok(mp?.severity === SEVERITY.WARN && mp.canMarkFine && /Tubeline suggests Yes for affiliate Shorts\. Not confirmed: YouTube's pages do not say whether an affiliate link alone counts\./.test(mp.message) && J(yt).paidPlacement === false,
        `R50: “Paid product placement: No” on an affiliate Short: a look, and his answer stays No (${mp?.message})`);
      ok(A.resolveReviewItem(yt, 'money-paid', 'Self check: my program is not a paid placement') && item(yt, 'money-paid').resolved, 'R50: he can mark it as fine with a reason');
      A.setPublishFields(yt, { paidPlacement: true }); run(1); ok(!item(yt, 'money-paid'), 'R50: Yes: nothing to look at');
      /* the description and the caption: web addresses and words that send viewers where a link can't be tapped */
      const d0 = J(yt).description;
      A.setPublishFields(yt, { description: 'Get the kit: https://shop.example/kit (link below)\n\n' + d0 }); run(1);
      const ml = item(yt, 'money-link');
      ok(ml?.severity === SEVERITY.WARN && ml.canMarkFine && ml.message.includes(PD.CHANNEL_PAGE_ADVICE) && /https:\/\/shop\.example\/kit/.test(ml.message) && /link below/.test(ml.message) && ml.source === SOURCES.ytLinks && /&field=description$/.test(ml.go),
        `R50: a web address and “link below” in a YouTube description: a look, with the channel-page advice (${ml?.message})`);
      ok(!items(yt).some(r => r.id.startsWith('claims-') && /description has/.test(r.message)), 'R50: one money-link item, from the words that go out (not Studio\'s too)');
      /* R52: a line he wrote that only points at a link is not a fact to check: the link look is its only item, never "Needs you" */
      ok(!items(yt).some(r => r.id.startsWith('own-') && /shop\.example/.test(r.message)) && !needsYou(J(yt), D()).some(r => /shop\.example/.test(r.message)),
        'R52: “Get the kit: https://… (link below)” is a link look only, not a line to fact-check');
      A.setPublishFields(yt, { description: d0 + '\nLink in my bio.\nThe kit cures headaches, link below.' }); run(1);
      const ybio = item(yt, 'money-link'), yown = items(yt).filter(r => r.id.startsWith('own-')).map(r => r.message);
      ok(/Link in my bio/.test(ybio?.message || '') && /link below/.test(ybio?.message || '') && yown.length === 1 && /cures headaches/.test(yown[0]),
        `R52: on YouTube “link in my bio” is a link viewers can't use (no bio there); a link line with a claim in it still needs him (${ybio?.message} | ${yown.join(' | ')})`);
      A.setPublishFields(yt, { description: d0 }); run(1); ok(!item(yt, 'money-link'), 'R50: the take\'s description (Sources by publisher name, no addresses) has nothing to look at');
      A.setPublishFields(tt, { description: 'Moon cards! www.shop.example/cards\n\n#moon' }); run(1);
      const mlt = item(tt, 'money-link');
      ok(mlt?.severity === SEVERITY.WARN && mlt.message.includes(PD.TIKTOK_CAPTION_ADVICE) && !/channel page/.test(mlt.message), `R50: an address in a TikTok caption: TikTok's wording (${mlt?.message})`);
      A.setPublishFields(tt, { description: 'Moon cards! The link is in my bio.\n\n#moon' }); run(1);
      const mb = item(tt, 'money-bio');
      ok(!bioOn(D()) && mb?.severity === SEVERITY.WARN && mb.message.includes(BIO_NOT_ON) && mb.canMarkFine && !item(tt, 'money-link'), `R50: “link in my bio” while the demo's bio link is not on (personal, 286 followers): a look (${mb?.message})`);
      /* Add the money line: money.js's line, never a web address; before the hashtags; nothing when there is none to offer */
      const lnY = moneyLineFor(J(yt), D()), lnT = moneyLineFor(J(tt), D());
      ok(!!lnY.line && !linkFindings(lnY.line, 'youtube').tap.length && !/https?:|www\.|\.(com|example|net|org)\b/i.test(lnY.line) && !lnT.line && /bio link is not on yet/.test(lnT.why),
        `R50: the money line names no web address; TikTok has none while the bio link is not on, and says why (${lnY.line} | ${lnT.why})`);
      const wl = withMoneyLine('Moon myths.\n\nSources:\n- NASA Science\n\n#moon #space', 'X is linked on my channel page.');
      ok(wl === 'Moon myths.\n\nSources:\n- NASA Science\n\nX is linked on my channel page.\n\n#moon #space' && withMoneyLine(wl, 'X is linked on my channel page.') === '' && withMoneyLine('No tags', 'L.') === 'No tags\n\nL.',
        'R50: the money line goes at the end, before the hashtag line, and is never added twice');
      A.setVideoMoney(V, { kind: 'none' }); run(1);
      ok(!moneyLineFor(J(yt), D()).line && !moneyLineFor(J(yt), D()).why && !item(yt, 'money-unset') && !item(tt, 'money-commercial'), 'R50: earns from nothing: no money line button, nothing asked');
      /* Studio's disclosure check is carried here as it stands in Studio (the same severity) */
      A.setVideoMoney(V, { kind: 'affiliate', product: 'Plasma ball (demo)' }); PD.outsideNow(api); run(1);
      const sf = (tk().findings || []).find(f => f.check === 'money-said' && f.version === tk().version), cs = sf && item(yt, ('claims-' + sf.id).slice(0, 80));
      ok(sf?.severity === SEVERITY.BLOCK && cs?.severity === SEVERITY.BLOCK && cs.message.includes(sf.message.slice(0, 60)), `R50: Studio's “never says so” needs him on Publishing too (${cs?.message})`);
      /* R51: the product named in the caption counts (TikTok's policy accepts the text caption): Studio's look is not carried */
      const pf = (tk().findings || []).find(f => f.check === 'money-product' && f.version === tk().version && !f.resolved), pid = pf && ('claims-' + pf.id).slice(0, 80);
      A.setPublishFields(tt, { description: 'Plasma ball (demo) and the Moon.\n\n#moon' }); run(1);
      ok(!!pf && !!item(yt, pid) && !item(tt, pid), `R51: the product's name in the TikTok caption names it; the YouTube description without it keeps Studio's look (${pf?.message})`);
      /* R51: one judge for the product's name in what goes out (PD.productLook): the same text, the same answer; never listed twice */
      const plN = PD.productLook(tk(), vv(), 'Nothing about it.'), plY = PD.productLook(tk(), vv(), 'Plasma ball (demo) and the Moon.');
      ok(!!plN && plN.kind === 'product-missing' && !plY && !item(yt, 'money-product') && !item(tt, 'money-product'),
        `R51: the product's name: one judge, Studio's look carried rather than repeated (${plN?.message})`);
      /* R51: "Add the money line" puts Tubeline's sentence in: not a line he wrote (no "Needs you" to fact-check it), and a control
       * that stays takes it out again; the line says where the link is, so it holds only once it is there (money-where) */
      const ln51 = moneyLineFor(J(yt), D()).line, dY = J(yt).description, withL = withMoneyLine(dY, ln51);
      A.setPublishFields(yt, { description: withL }); run(1);
      const ownL = items(yt).filter(r => r.id.startsWith('own-') && r.message.includes(ln51.split('. ')[0]));
      ok(!!ln51 && !ownL.length && !needsYou(J(yt), D()).some(r => r.id.startsWith('own-')) && withoutMoneyLine(withL, ln51) === dY.replace(/\s+$/, '') && withoutMoneyLine(dY, ln51) === '',
        `R51: the money line is Tubeline's, so it adds no “You wrote this line” item; taking it out leaves his words as they were (${ownL.map(r => r.message).join(' | ')})`);
      const tick0 = !!D().shortsPlan?.ticks?.['sp-yt-link'];
      if (tick0) A.tickShortsPlan('sp-yt-link', false); run(1);
      const mwh = item(yt, 'money-where');
      ok(mwh?.severity === SEVERITY.WARN && mwh.canMarkFine && /is not ticked yet/.test(mwh.message) && mwh.message.includes(ln51.split('. ')[0]), `R51: the money line says the link is on the channel page while the plan's step is open: a look (${mwh?.message})`);
      A.tickShortsPlan('sp-yt-link', true); run(1);
      ok(!item(yt, 'money-where'), 'R51: the step ticked: nothing to look at');
      if (!tick0) A.tickShortsPlan('sp-yt-link', false);
      A.setPublishFields(tt, { description: 'Moon cards! ' + ln51 + '\n\n#moon' }); run(1);
      const mwt = item(tt, 'money-where');
      ok(mwt?.severity === SEVERITY.WARN && /That is your YouTube channel/.test(mwt.message), `R51: the YouTube money line in a TikTok caption: a look (${mwt?.message})`);
      say(yt); say(tt);
      const lng = its.filter(r => r.message.length > 300 || r.fix.length > 200);
      ok(!lng.length && !its.some(r => /\b(OAuth|tokens?|API|quota)\b/.test(r.message + r.fix)), `R50: the money items fit what the store keeps, in plain words${lng.length ? ' (' + lng[0].id + ')' : ''}`);
      /* R52: the TikTok money line added while the bio link was on stays Tubeline's line when it goes off: "Take the money line out"
       * still finds it (moneyLineIn), and the caption's bio words are a look, not a line he has to fact-check */
      { const m0 = JSON.parse(JSON.stringify(D().money || {})), t1000 = !!D().shortsPlan?.ticks?.['sp-tt-1000'];
        A.setMoney({ tiktokAccount: 'business' }); A.setMoney({ tiktokVerified: true }); if (!t1000) A.tickShortsPlan('sp-tt-1000', true); run(1);
        const lnOn = moneyLineFor(J(tt), D()).line, capOn = withMoneyLine('Moon cards!\n\n#moon', lnOn);
        A.setPublishFields(tt, { description: capOn }); run(1);
        const onOk = bioOn(D()) && !!lnOn && /in my bio/.test(lnOn) && moneyLineIn(J(tt), D()) === lnOn;
        A.setMoney({ tiktokAccount: 'personal' }); run(1);
        const offIn = moneyLineIn(J(tt), D()), offOwn = items(tt).filter(r => r.id.startsWith('own-') && /in my bio|Paid link/.test(r.message));
        ok(onOk && !bioOn(D()) && !moneyLineFor(J(tt), D()).line && offIn === lnOn && withoutMoneyLine(J(tt).description, offIn) === 'Moon cards!\n\n#moon' && !!item(tt, 'money-bio') && !offOwn.length,
          `R52: the bio link goes off after the TikTok money line went in: the line is still found to take out, the caption gets the bio look, nothing to fact-check (${offIn} | ${offOwn.map(r => r.message).join(' | ')})`);
        A.setMoney({ tiktokAccount: m0.tiktokAccount || '' }); if (!t1000) A.tickShortsPlan('sp-tt-1000', false); run(1); }
      /* R51: a Short for both platforms whose words talk about a link: the TikTok review points it out while the bio link is not on
       * (PD.tiktokLinkTalk, the judge Studio shows too); a take with no such words has nothing */
      ok(!item(tt, 'money-tt-link') === !PD.tiktokLinkTalk(tk(), vv(), D(), { tiktok: true }) && !item(yt, 'money-tt-link'), 'R51: the TikTok review says what the one judge says about link words; YouTube says nothing about it'); }
    /* Wave 7 (docs/WAVE7-BRIEF.md section 4): the video file items, from export.js fileState (the one judge). A fresh scratch copy:
     *      none blocks, none changes an answer or the job's status, 'file-old' can't be marked as fine, and the file note never
     *      makes a new version or takes the approval back. */
    { await loadScratch(scratchDoc()); mem = newMem();
      const V = 'vid_auto6', vv = () => videoOf(D(), V), tk = () => vv().variants[0];
      A.setAutomation({ enabled: false });
      for (const f of tk().findings || []) if (f.severity === SEVERITY.BLOCK && !f.resolved && f.version === tk().version) A.resolveFinding(V, tk().id, f.id, 'Marked as fine: Self check: Wave 7');
      ok(A.approveTake(V, tk().id) === '', 'Wave 7: a scratch take approved');
      const yt = A.stagePublish(V, 'youtube'), tt = A.stagePublish(V, 'tiktok'); PD.outsideNow(api); run(1);
      const sevOf = (id, rid) => item(id, rid)?.severity || '';
      const fy = item(yt, 'file-none'), ft = item(tt, 'file-none');
      ok(fy?.severity === SEVERITY.INFO && ft?.severity === SEVERITY.INFO && fy.message === 'No video file yet. You need one only to post it yourself.' && fy.kind === 'platform' && !fy.canMarkFine
        && fy.go === `#/studio/${V}?take=${tk().id}&panel=file` && fileJudge(tk()).state === 'none' && !item(yt, 'file-old') && !item(yt, 'file-voice'),
        `Wave 7: no file made: an info item on both reviews, linking to Studio's Video file card (${fy?.message})`);
      const st0 = J(tt).status, ans0 = JSON.stringify([J(tt).tiktok, J(yt).madeForKids, J(yt).synthetic, J(yt).paidPlacement]);
      A.setPublishFields(tt, { action: 'phone' }); run(1);
      const fp = item(tt, 'file-none');
      ok(fp?.severity === SEVERITY.WARN && fp.message === 'You post this from your phone, so you need the video file. Make it in Studio.' && !fp.canMarkFine && !needsYou(J(tt), D()).some(r => r.id.startsWith('file-'))
        && !openBlocks(tt).some(r => r.id.startsWith('file-')), `Wave 7: posting from the phone with no file: a look (warn), never "Needs you" (${fp?.message})`);
      const ver0 = tk().version, picture = typeof EX.filePicture === 'function' ? EX.filePicture(tk()) : '', engine = EX.EXPORT?.engine || '';
      const rec = { version: ver0, picture, engine, name: typeof EX.fileName === 'function' ? EX.fileName(vv(), tk()) : 'self-check-take-a-v1-demo.mp4', bytes: 31.2e6, sec: 49, width: 1080, height: 1920, fps: 30, codec: 'avc1.640028', sound: 'none', soundLabel: 'None: pictures and captions only', soundKey: '', soundAi: null };
      const auditN = D().audit.length;
      ok(A.markFileMade(V, tk().id, rec) === '' && tk().version === ver0 && vv().approvedVariantId === tk().id, 'Wave 7: noting a made file keeps the version and the approval');
      run(1);
      ok(fileJudge(tk()).state === 'current' && !item(tt, 'file-none') && !item(yt, 'file-none') && !item(yt, 'file-old') && sevOf(yt, 'file-voice') === SEVERITY.INFO && sevOf(tt, 'file-voice') === SEVERITY.INFO
        && item(yt, 'file-voice').message === 'The file has no voice: only pictures and captions.' && !item(yt, 'file-ai') && D().audit.length === auditN + 1,
        `Wave 7: a file that matches: no "no file" item, the no-voice note on both reviews (${item(yt, 'file-voice')?.message})`);
      /* R63: Publishing's Sound and Made from words are export.js's own (the same functions as Studio's card and ready dialog) */
      { const r0 = tk().file, other = { ...r0, version: Math.max(1, ver0 - 1) };
        ok(typeof EX.fileSoundWords === 'function' && fileSoundWords(r0) === EX.fileSoundWords(r0) && fileMadeFrom(vv(), tk(), r0) === EX.madeFromWords(vv(), tk(), r0)
          && fileMadeFrom(vv(), tk(), r0).endsWith(', approved') && (ver0 > 1 ? / \(not the approved version: version \d+ is\)$/.test(fileMadeFrom(vv(), tk(), other)) : true)
          && fileSoundWords({ sound: 'file', soundLabel: 'Your file: short20.wav (0:20; the last 29 seconds are silent)' }) === 'Your file: short20.wav (0:20; the last 29 seconds are silent)',
          `R63: Publishing's file words come from export.js (Made from “${fileMadeFrom(vv(), tk(), r0)}”)`); }
      /* R64 (the owner's rule): this scratch copy is the demo, so the file is for watching only: no "save it" item on either review,
       * the hand-off says "for watching only", and Save can't be noted (store.ACTIONS.noteFileSaved refuses, through canSaveFile) */
      { const hd = fileHandoff(tk(), D()), SAVE_ASK = /save it|press Save|not saved yet|Make it again to save|then Save/i;
        ok(D().mode === 'demo' && hd.state === 'demo' && hd.demo && !hd.ready && hd.short === 'File made (demo, for watching only)' && hd.keep.startsWith('This is the demo, so the file is for watching only and is not saved to your computer.')
          && !item(tt, 'file-unsaved') && !item(yt, 'file-unsaved') && !reviewItems(J(tt), D()).some(r => SAVE_ASK.test(`${r.message} ${r.fix}`)) && !reviewItems(J(yt), D()).some(r => SAVE_ASK.test(`${r.message} ${r.fix}`))
          && canSaveFileOf(D(), tk()) === false, `R64: a demo file is for watching only: no item asks him to save it (${hd.keep})`);
        const nA = D().audit.length;
        ok(A.noteFileSaved(V, tk().id) !== '' && tk().file.savedAt === null && D().audit.length === nA && (run(1), fileHandoff(tk(), D()).state === 'demo'), 'R64: Save can never be noted in the demo (noteFileSaved refuses; nothing changes)'); }
      /* R61: his own workspace (a live copy of the same document, judged by the same functions; the store is not touched): made but
       * never saved: no file to post. The phone route gets a look (warn), the other review a note; every hand-off screen reads
       * fileHandoff (export.js fileState + fileWords' `saved`). Pressing Save: the items go, and it says he pressed Save. */
      { const LD = (savedAt = null) => { const d = JSON.parse(JSON.stringify(D())); d.mode = 'live'; for (const x of d.videos) for (const t of x.variants) if (t.file) { t.file.demo = false; if (x.id === V) t.file.savedAt = savedAt; } return d; };
        const LT = (d) => videoOf(d, V).variants[0], LI = (d, id, rid) => reviewItems(jobOf(d, id), d).find(r => r.id === rid);
        const d0 = LD(), h0 = fileHandoff(LT(d0), d0), u1 = LI(d0, tt, 'file-unsaved'), u2 = LI(d0, yt, 'file-unsaved');
        ok(canSaveFileOf(d0, LT(d0)) && h0.state === 'unsaved' && /not saved/i.test(h0.short) && h0.kind !== 'ok' && !h0.ready && /not saved/.test(h0.keep) && u1?.severity === SEVERITY.WARN && u1.message.startsWith('You post this from your phone, so you need the video file. ')
          && u1.message.includes(h0.keep) && !u1.canMarkFine && u2?.severity === SEVERITY.INFO && u2.message.includes(h0.keep) && !needsYou(jobOf(d0, tt), d0).some(r => r.id.startsWith('file-')),
          `R61: made but not saved: "${h0.short}"; a look on the phone route, a note on YouTube, never "Needs you" (${u1?.message})`);
        /* R62: with a current file the voice item says the sound IN the file, and that the practice voice is not in it */
        { const vo = item(yt, 'voice');
          ok(vo?.message.startsWith(`Sound in the video file: ${fileSoundWords(tk().file)}. The practice voice you hear in the player (this device's own voice) is not in the file.`) && !/narration is this browser's voice/.test(vo.message),
            `R62: the voice item states the file's sound (${vo?.message})`); }
        /* R62: the file is still in this page (export.js heldFile): Save is enough, and every hand-off screen says so */
        /* (skipped when this page keeps a real file under the same take id: the check never replaces his file) */
        if (typeof EX.holdFile === 'function' && typeof EX.keepsFileFor === 'function' && !EX.keepsFileFor(tk().id) && typeof Blob !== 'undefined' && typeof URL?.createObjectURL === 'function') {
          try {
            EX.holdFile(tk().id, { blob: new Blob(['x']), name: tk().file.name, at: tk().file.at, version: tk().file.version });
            const dh = LD(), hh = fileHandoff(LT(dh), dh), uh = LI(dh, tt, 'file-unsaved');
            ok(hh.held && hh.state === 'unsaved' && /^It is not saved yet: press Save to this computer on Studio's Video file card\. Tubeline keeps it only until this page is closed or reloaded\.$/.test(hh.keep)
              && uh?.message.includes(hh.keep) && uh.fix === 'Open the take in Studio and press Save to this computer, under Video file.', `R62: a made file still in this page: save it, no need to make it again (${uh?.message})`);
            /* R64: the same held file in the demo: watch it, never save it */
            const hdh = fileHandoff(tk(), D());
            ok(hdh.held && hdh.state === 'demo' && !/press Save|save it/i.test(hdh.keep.replace(/In your own workspace, Save to this computer is on Studio's Video file card\./, '')) && !item(tt, 'file-unsaved'), `R64: a demo file still in this page: watch it, never save it (${hdh.keep})`);
          } finally { if (typeof EX.releaseFile === 'function') EX.releaseFile(tk().id); run(1); }
        } else pass.push('R62 (note): the "file still in this page" case was not run: this page keeps a real file of that take');
        const dp = LD('2026-12-11T15:41:00Z'), hp = fileHandoff(LT(dp), dp);
        ok(!LI(dp, tt, 'file-unsaved') && !LI(dp, yt, 'file-unsaved') && hp.state === 'pressed' && hp.ready
          && /^You pressed Save to this computer on /.test(hp.pressed) && !/\bsaved the\b/i.test(hp.pressed + hp.keep),
          `R61: Save pressed: no "not saved" item; it says he pressed Save (${hp.pressed} ${hp.keep})`); }
      /* only the title changed (not in the picture): still matches; a scene's words changed: out of date, in fileWords' own words */
      const d1 = JSON.parse(JSON.stringify(D())), t1 = videoOf(d1, V).variants[0]; t1.title = 'Self check: a new title'; t1.version += 1;
      const s1 = fileJudge(t1);
      ok(s1.state === 'current' && !s1.sameVersion && (fileStillMatches(t1, d1) === '' || /^Still matches:/.test(fileStillMatches(t1, d1))), `Wave 7: only the title changed: the file still matches (${fileStillMatches(t1, d1) || 'no note'})`);
      const d2 = JSON.parse(JSON.stringify(D())), v2 = videoOf(d2, V), t2 = v2.variants[0]; t2.scenes[1].text = `${t2.scenes[1].text} Self check.`; t2.version += 1;
      const j2 = { ...jobOf(d2, yt), version: t2.version }, o2 = reviewItems(j2, d2).find(r => r.id === 'file-old'), w2 = fileWordsOf(t2, d2);
      ok(fileJudge(t2).state === 'old' && o2?.severity === SEVERITY.WARN && !o2.canMarkFine && o2.message.startsWith('The video file is out of date: ') && o2.message.endsWith(' Make it again in Studio.')
        && o2.message.includes(fileOldWhy(t2, d2)) && w2.short === 'File out of date' && !reviewItems(j2, d2).some(r => r.id === 'file-none'),
        `Wave 7: a scene changed: "file-old", in fileWords' words, and it can't be marked as fine (${o2?.message} | ${w2.line})`);
      /* his audio file, which he said is an AI voice: a note on both reviews, never an answer filled in */
      ok(A.markFileMade(V, tk().id, { ...rec, sound: 'file', soundLabel: 'Your file: narration.mp3, cut to 0:49', soundAi: true }) === '', 'Wave 7: a file with his own audio file noted');
      run(1);
      const ay = item(yt, 'file-ai'), at = item(tt, 'file-ai');
      ok(ay?.severity === SEVERITY.INFO && at?.severity === SEVERITY.INFO && ay.source === SOURCES.synthetic && at.source === SOURCES.ttAiLabel && /: Not confirmed\.$/.test(ay.message) && !item(yt, 'file-voice')
        && J(yt).synthetic === JSON.parse(ans0)[2] && J(tt).tiktok.aigc === JSON.parse(ans0)[0].aigc, `Wave 7: an AI voice he named: a note on both reviews, his answers left for him (${ay?.message})`);
      ok(A.markFileMade(V, tk().id, { ...rec, soundAi: false, sound: 'file' }) === '' && (run(1), !item(yt, 'file-ai')), 'Wave 7: "No, not an AI voice": no AI note');
      /* R61: the sound he chose is kept with the take (store.ACTIONS setTakeSound): another audio file chosen after the file was made
       * is out of date here exactly as on Studio's card (export.js fileState with the take alone); choosing the file's sound again
       * matches; a version and the approval are kept */
      { const K1 = 'a1a1a1a1a1a1a1a1', K2 = 'b2b2b2b2b2b2b2b2', vr = tk().version;
        ok(A.markFileMade(V, tk().id, { ...rec, sound: 'file', soundKey: K1, soundAi: false }) === '' && tk().sound?.kind === 'file' && tk().sound.key === K1 && (run(1), fileJudge(tk()).state === 'current' && !item(yt, 'file-old')),
          'R61: making the file keeps its sound as the take\'s chosen sound: it matches');
        ok(A.setTakeSound(V, tk().id, 'file', K2) === '' && (run(1), fileJudge(tk()).why === 'sound') && item(yt, 'file-old')?.message === `The video file is out of date: ${fileOldWhy(tk(), D())}. Make it again in Studio.`
          && item(tt, 'file-old') && fileWordsOf(tk(), D()).line === EX.fileWords(EX.fileState(tk()), tk(), D()).line && tk().version === vr && vv().approvedVariantId === tk().id,
          `R61: another audio file chosen: out of date on both reviews, in fileWords' words (${item(yt, 'file-old')?.message})`);
        ok(A.setTakeSound(V, tk().id, 'none', '') === '' && (run(1), /you have now chosen “No voice/.test(fileWordsOf(tk(), D()).line)) && A.setTakeSound(V, tk().id, 'file', K1) === '' && (run(1), fileJudge(tk()).state === 'current' && !item(yt, 'file-old')),
          `R61: "No voice" chosen: says the file was made with another sound (${fileWordsOf(tk(), D()).line}); the file's own sound chosen again: it matches`);
        ok(A.setTakeSound(V, tk().id, 'voice', 'nothex') !== '' && A.setTakeSound(V, tk().id, 'music', '') !== '' && tk().sound.key === K1, 'R61: setTakeSound refuses a sound it does not know and a key that is not a fingerprint'); }
      ok(J(tt).status === st0 || PUB_OPEN.includes(J(tt).status), `Wave 7: the TikTok review's status moves only by its own rules (${st0} -> ${J(tt).status})`);
      ok(JSON.parse(ans0)[1] === J(yt).madeForKids && JSON.parse(ans0)[2] === J(yt).synthetic && JSON.parse(ans0)[3] === J(yt).paidPlacement, 'Wave 7: no YouTube answer was filled in by the file items');
      ok(readyRule(), 'Wave 7: every open review is ready exactly when nothing blocks it'); }

    /* Wave 8: every job belongs to an account of a brand; a paused or personal account gets nothing, by any route */
    { const pp = BR.homeBrand(D()), yt = BR.accountOn(D(), pp?.id, 'youtube'), tt = BR.accountOn(D(), pp?.id, 'tiktok');
      const fy = { videoId: 'vid_d6', platform: 'youtube', status: 'ready', action: 'upload_private' }, ft = { videoId: 'vid_d6', platform: 'tiktok', status: 'ready', action: 'phone' };
      ok(pp && jobAccount(D(), fy)?.account?.id === yt?.id && jobAccount(D(), fy).words === `${pp.name} > YouTube > ${yt.handle}` && accountBlock(fy, D()) === '' && accountBlock(ft, D()) === '', 'Wave 8: a job belongs to its video\'s brand account; nothing blocks it while the account is fine');
      const oj = D().publishJobs.find(j => j.platform === 'youtube' && j.videoId === 'vid_d6') || D().publishJobs.find(j => j.platform === 'youtube'), n0 = JSON.stringify(D().publishJobs);
      ok(A.pauseAccount(yt.id, 'A warning from YouTube (self check)') === '' && /is paused/.test(actionBlock(fy, 'upload_private', D())) && actionBlock(ft, 'phone', D()) === ''
        && (!oj || A.confirmSend(oj.id, 'upload_private') === accountBlock(oj, D())) && JSON.stringify(D().publishJobs) === n0, 'Wave 8: a paused account refuses every send (confirmSend included) and changes nothing; the brand\'s TikTok keeps going');
      ok(A.resumeAccount(yt.id) === '' && accountBlock(fy, D()) === '', 'Wave 8: started again, it may send');
      ok(A.markPersonal({ platform: 'tiktok', handle: tt.handle }) === '' && /personal TikTok|TikTok: on your personal list|TikTok is connected to an account on your personal list/.test(actionBlock(ft, 'phone', D())) && !actionBlock(ft, 'phone', D()).includes(tt.handle) && A.resumeAccount(tt.id) !== '', 'Wave 8: a brand handle marked personal is never posted to, not even from the phone (R79: the refusal never names the handle)');
      const pid = D().personalAccounts.find(x => x.handle === tt.handle)?.id; A.unmarkPersonal(pid); A.resumeAccount(tt.id);
      const c0 = D().connections.tiktok.account; D().connections.tiktok.account = '@your.personal.tt (demo)';
      ok(/connected to an account on your personal list/.test(accountBlock(ft, D())) && !/your\.personal/.test(accountBlock(ft, D())), 'Wave 8: the personal account connected on a platform blocks every send there (R79: without naming its handle)');
      D().connections.tiktok.account = c0;
      const rows = brandPostRows(D());
      ok(rows.length === D().brands.length && rows.every(r => r.rows.length === 3 && r.rows.map(x => x.platform).join() === 'youtube,tiktok,instagram') && rows.some(r => r.rows.find(x => x.platform === 'instagram')?.account)
        && !rows.some(r => r.rows.some(x => x.account && D().personalAccounts.some(p => p.handle === x.account.handle))), 'Wave 8: Publishing lists each brand\'s YouTube, TikTok and Instagram; no personal account'); }
  } catch (e) { fail.push('selfCheck stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
/** Make a take's every stage done for its current version and run its final checks (selfCheck only: a scratch document). */
function readyTake(doc, videoId, i) {
  const v = doc.videos.find(x => x.id === videoId), t = v.variants[i];
  for (const s of STAGES) t.stages[s] = stageState({ status: JOB.DONE, version: t.version, updatedAt: new Date().toISOString() });
  /* the scratch videos share one example script, so their titles match each other: the owner would mark that as fine */
  t.findings = PD.runChecks(t, doc).map(f => preflightFinding({ ...f, variantId: t.id, version: t.version,
    ...(f.check === 'originality' && f.severity === SEVERITY.BLOCK ? { resolved: true, resolution: 'Marked as fine: self check, the scratch videos share one example script' } : {}) }));
}
/** The scratch workspace: the demo's own data, setup done, the Moon project's three takes made, and two more videos from the
 *  same example script for automation. */
function scratchDoc() {
  const d = demoWorkspace();
  d.setup.done = true; d.profile.timezone = 'America/Chicago'; d.profile.name = 'Self check';
  const mk = (id, title) => { let v = d.videos.find(x => x.id === id); if (!v) { v = { ...d.videos.find(x => x.id === 'vid_d6'), id, ideaId: '', title }; d.videos.push(v); }
    v.stage = 'review'; v.productionRequestedAt = new Date().toISOString(); v.variants = PD.buildTakes(v, d);
    v.variants.forEach((_, i) => readyTake(d, id, i)); return v; };
  mk('vid_d6'); mk('vid_auto', 'Self check: a second video'); mk('vid_auto2', 'Self check: automation'); mk('vid_auto3', 'Self check: automation, paused');
  mk('vid_auto4', 'Self check: approved while paused'); mk('vid_auto5', 'Self check: review opened first');
  mk('vid_auto6', 'Self check: set up first'); mk('vid_auto7', 'Self check: automation upload lost'); mk('vid_auto8', 'Self check: sent while paused'); mk('vid_auto9', 'Self check: ask first');
  mk('vid_r38a', 'Self check: replaced, then changed'); mk('vid_r38b', 'Self check: approved before automation'); mk('vid_r38c', 'Self check: picked up on resume');
  const t = d.videos.find(x => x.id === 'vid_d6').variants[0];
  t.findings.push(preflightFinding({ id: 'pf_selfcheck1', check: 'caption_speed', severity: 'warn', message: 'Scene 2: captions go by fast (self check).', fix: 'Cut some words.', resolved: true, resolution: 'Marked as fine: I read it at that speed', variantId: t.id, version: t.version }));
  return d;
}
