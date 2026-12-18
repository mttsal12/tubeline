/* Publishing (Wave 4): review, send and track short vertical videos (9:16) on YouTube Shorts and TikTok.
 *
 *   #/publishing                          the list: one row per video that is approved, sending, scheduled, live or held, with one
 *                                         line per platform, grouped Needs you · In progress · Scheduled · Done
 *   #/publishing/<videoId>?p=youtube      the review screen for the approved take on one platform (docs/WAVE4-BRIEF.md order);
 *   #/publishing/<videoId>?p=tiktok       once sent, the same screen shows the job's status
 *
 * Every change goes through store.ACTIONS (stagePublish, setPublishFields, setReviewItems, resolveReviewItem, confirmSend,
 * retryJob, cancelJob, markPhonePosted). The demo never sends anything: publish-demo.js is a simulated provider that runs only
 * while this page is open, and there is never a youtube.com or tiktok.com link for a demo upload.
 * Wave 3 carries in: what goes out on the owner's word (shell.js ownWords: every line he wrote, every check he marked as fine with
 * his reason, whether he watched the cut) is shown in the same words as before, and nothing he writes here is fact-checked:
 * the engine's review items flag each such line, and sending waits until he deals with it.
 * The screen is drawn in regions; a region is replaced only when its HTML changes, and text he is typing is never replaced, so
 * focus, typed text and scroll stay put while statuses move.
 */
import { html, raw, esc, chip, demoBadge, when, tz, dialog } from '../ui.js';
import { PLATFORMS, PLATFORM_NAMES, CONN, PUB_OPEN, SEVERITY, CHANNEL_PLACES, TIKTOK_NOT_SCHEDULED, SHORTS_LINE } from '../contracts.js';
import * as BR from '../brands.js';
import * as SCH from '../schedule.js';   /* R83: a missed post's chip (postView().stateShort) */
import { ICONS, CONN_WORDS, VIS_WORDS, videoCover, coverWords, videoFormat, videoTarget, answerWords, approvedTake, approvedNeeds, approvalWatch,
  relTime, zoneWords, outTitle, outTitleNote, ownWords, titleOwnHtml, afterSeeds, ytConfirmed, ytConfirmedBy, inSentence, autoNext,
  automationState, autoWaiting, autoConnFix, AUTO_STOPPED, decorThumb, autoStatusHtml, attention, jobCover, NOT_ON_TIKTOK } from '../shell.js';
import { thumbnailSvg, stillAt, formatTime } from '../player.js';
import * as PD from '../production-demo.js';
/* the publishing engine: review items, creator info, what an action does, the demo's problems, automation windows. This screen
 * never works these out itself; it only draws what the engine says. */
import * as PUB from '../publish-demo.js';
import * as TITLES from '../titles.js';
/* Wave 6: money.js is the one judge of the Checked / Not confirmed labels (ruleLabel) */
import * as MONEY from '../money.js';
/* R47: a planned experiment from Live on this Short, said before he sends, in the Live engine's own words (sendNotes: the same rule
 * the experiment card uses, so Publishing and Live never disagree about what a send does to it) */
import * as LE from '../live-demo.js';

/* ---------- words ---------- */
const SITE = { youtube: 'YouTube', tiktok: 'TikTok' };
/* first-party pages (the engine's, from docs/PROVIDERS.md section 4), each with the words a screen reader says for it */
const SRC = {
  policies: [PUB.SOURCES.devPolicies, 'YouTube Developer Policies'],
  thumbs: [PUB.SOURCES.cover, 'YouTube’s guide for apps, setting a cover'],
  quota: [PUB.SOURCES.quota, 'YouTube’s guide for apps, daily allowance costs'],
  videos: [PUB.SOURCES.videos, 'YouTube’s guide for apps, the video record'],
  insert: [PUB.SOURCES.insert, 'YouTube’s guide for apps, uploading a video'],
  synthetic: [PUB.SOURCES.synthetic, 'YouTube Help, altered or synthetic content'],
  revisions: [PUB.SOURCES.revisions, 'YouTube’s guide for apps, revision history'],
  ttGuide: [PUB.SOURCES.ttGuidelines, 'TikTok Content Sharing Guidelines'],
  ttDirect: [PUB.SOURCES.ttDirectPost, 'TikTok Direct Post reference'],
  ttAi: [PUB.SOURCES.ttAiLabel, 'TikTok Community Guidelines, AI-generated content'],
  ttCreator: [PUB.SOURCES.ttCreatorInfo, 'TikTok creator info reference'],
  /* docs/PROVIDERS.md 4b, "Audit outlook": not one of the engine's sources */
  ttReview: ['https://developers.tiktok.com/doc/app-review-guidelines', 'TikTok App Review guidelines'],
  /* Wave 6 (docs/WAVE6-BRIEF.md "Sources", read 11 Dec 2026) */
  ytLinks: [PUB.SOURCES.ytLinks, 'YouTube Help, links on YouTube'],
  ytBranded: [PUB.SOURCES.ytBranded, 'YouTube Help, paid product placements'],
  ttBio: [PUB.SOURCES.ttBio, 'TikTok Help, the website link in your bio'],
  ttBranded: [PUB.SOURCES.ttBranded, 'TikTok Branded Content Policy'],
  ttCommercial: [PUB.SOURCES.ttCommercial, 'TikTok Help, the commercial content setting']
};
const PRIVACY_WORDS = PUB.PRIVACY_WORDS;
const KIND_WORDS = { rights: 'Rights', music: 'Music', voice: 'Voice', metadata: 'Title and description', claims: 'Claims', platform: 'Platform rule', account: 'Account', automation: 'Automation' };
/* a review item's label by its id, where the kind alone would mislead (the engine files "the take changed" under claims) */
const ID_WORDS = { 'take-changed': 'Approved take', 'send-now': 'How it goes out', 'claims-none': 'Claims',
  /* Wave 6 */ 'money-unset': 'What this Short earns from', 'money-link': 'A link viewers can\'t tap', 'money-bio': 'Your bio link', 'money-paid': 'Paid product placement', 'money-commercial': 'Commercial content',
  /* R51 */ 'money-where': 'Where your link is', 'money-tt-link': 'Link words on TikTok', 'money-product': 'The product\'s name',
  /* Wave 7 */ 'file-none': 'The video file', 'file-old': 'The video file', /* R61 */ 'file-unsaved': 'The video file', 'file-voice': 'Sound in the file', 'file-ai': 'An AI voice in the file' };
/** A review item's label (R51: on TikTok no TikTok page confirms that a link in the caption can't be tapped, so the TikTok item says
 *  "may not be able to tap", the words its own message gives). */
const itemLabel = (r, j) => r.id === 'money-link' && j?.platform === 'tiktok' ? 'A link viewers may not be able to tap' : ID_WORDS[r.id];
const ACTION_NAMES = { upload_private: 'Upload privately', schedule: 'Schedule', publish: 'Publish', phone: 'Post from your phone', inbox: 'Send to your TikTok inbox', private_post: 'Post privately (only you)' };
const ACTION_BUTTON = { upload_private: 'Upload privately…', schedule: 'Schedule…', publish: 'Publish…', phone: 'Get it ready for my phone…', private_post: 'Post as Only you…' };
const PREFLIGHT = PUB.PREFLIGHT;
const SENT_STATES = ['uploading', 'processing', 'scheduled', 'live', 'private_done', 'phone', 'failed', 'uncertain', 'missed'];
const MOVING = ['uploading', 'processing', 'uncertain'];
const GROUPS = [['needs', 'Needs you'], ['progress', 'In progress'], ['scheduled', 'Scheduled'], ['done', 'Done']];

const cap1 = (s) => { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
/** A sentence used after a colon: its first letter lower-cased, except a name (YouTube, TikTok, Tubeline). */
const low1 = (s) => { s = String(s || ''); return /^(YouTube|TikTok|Tubeline)\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1); };
const andList = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** The first words of a text, cut at a word, with "…" when cut. */
const clipW = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n - 1), sp = c.lastIndexOf(' '); return (sp > n * 0.6 ? c.slice(0, sp) : c) + '…'; };
/** R44: the TikTok cover frame's time in words ("0:12 of 0:45", "0:00 of 0:45, the first frame"), and the slider's spoken name. */
const frameWords = (ms, total) => `${formatTime((Number(ms) || 0) / 1000)} of ${formatTime((Number(total) || 0) / 1000)}${!Number(ms) ? ', the first frame' : ''}`;
const frameName = (ms, total) => `TikTok cover frame time: ${frameWords(ms, total)}`;
const srcLink = (k) => { const s = SRC[k]; return s ? `<a class="pub-src" href="${esc(s[0])}" target="_blank" rel="noopener noreferrer">Source<span class="sr-only">: ${esc(s[1])} (opens in a new tab)</span></a>` : ''; };
const whyHtml = (text, src) => `<p class="pub-why">${esc(text)}${src ? ' ' + srcLink(src) : ''}</p>`;
/* a why line made of sentences that each quote a different first-party page */
const whyParts = (parts) => `<p class="pub-why">${parts.map(([t, k]) => `${esc(t)}${k ? ' ' + srcLink(k) : ''}`).join(' ')}</p>`;
const icon = (k) => ICONS[k] || '';
/* ui.dialog, marked as this page's (its buttons keep their focus ring: publishing.css) */
const pubDialog = (o) => {
  const d = dialog(o); if (!d) return d;
  d.classList.add('pub-dlg');
  /* the summary at the top is what he reads first: the body scrolls on its own (publishing.css), so the buttons stay in view and
   * the focus on the first button never scrolls the summary away */
  const b = d.querySelector('.dlg-body'); if (b) { b.scrollTop = 0; requestAnimationFrame(() => { b.scrollTop = 0; }); scrollable(b, d); }
  return d;
};
/** R38: a dialog body taller than its box can be scrolled from the keyboard: it takes the focus first (named, so a screen reader
 *  says what it is), and the arrow keys and Page Down move it. Tab goes on to the buttons. A body that fits is left alone. */
function scrollable(b, d) {
  const fit = () => {
    if (!b.isConnected) return;
    const over = b.scrollHeight > b.clientHeight + 4;
    b.classList.toggle('is-over', over);
    if (over && !b.hasAttribute('tabindex')) {
      b.tabIndex = 0; b.setAttribute('role', 'region');
      b.setAttribute('aria-label', `${d.querySelector('h2')?.textContent || 'Details'}: details. Use the arrow keys to read on; Tab goes to the ${b.querySelector('input,select,textarea') ? 'choices in it, then the buttons' : 'buttons'}.`);
      if (d.contains(document.activeElement) && document.activeElement !== b) b.focus({ preventScroll: true });
    }
  };
  fit(); requestAnimationFrame(fit);
  /* "more below" shows until he has read to the end */
  b.addEventListener('scroll', () => b.classList.toggle('is-end', b.scrollTop + b.clientHeight >= b.scrollHeight - 4), { passive: true });
}
/** The engine names the time zone by its code ("(America/Chicago)"); every screen here says it the way setup does
 *  ("US Central (Chicago)"), so one sentence never names it two ways. */
function zoneFix(s, doc) {
  const z = tz(doc), w = zoneWords(doc), t = String(s ?? '');
  if (!z || !w || w === z) return t;
  return t.split(` (${z})`).join(`, ${w} time`).split(`(${z})`).join(`(${w} time)`).split(z).join(w);
}

/* ---------- jobs ---------- */
const keyOf = (v, p) => { const t = approvedTake(v); return t ? `${v.id}:${p}:${t.id}:v${t.version}` : ''; };
const stamp = (j) => j.createdAt || j.updatedAt || '';
const jobsFor = (doc, vid, p) => (doc.publishJobs || []).filter(j => j.videoId === vid && j.platform === p).sort((a, b) => (stamp(a) < stamp(b) ? 1 : -1));
/** The job this screen is about for one platform: the one for the approved take and version (its key), else the newest. A new
 *  version with no job yet has none (an older job is history). */
function currentJob(doc, v, p) {
  const js = jobsFor(doc, v.id, p), key = keyOf(v, p);
  if (key) return js.find(j => j.idempotencyKey === key && j.status !== 'cancelled') || js.find(j => j.idempotencyKey === key) || js.find(j => PUB_OPEN.includes(j.status)) || null;
  return js.find(j => j.status !== 'cancelled') || js[0] || null;
}
const olderJobs = (doc, v, p, cur) => jobsFor(doc, v.id, p).filter(j => j !== cur);
/** An earlier job, named with its take: "Take A, version 2" (R38: "Version 1" under take B's line read as take B's version 1). */
const verOf = (v, o) => { const t = (v?.variants || []).find(x => x.id === o.variantId); return t ? `Take ${t.label}, version ${o.version}` : `Version ${o.version}`; };
/** One upload named in full, for a button's spoken name or a dialog (R38: three practice copies share one YouTube title, and
 *  "Keep it private: version 1" said neither the video nor the take): “Project”, take A, version 1, YouTube Shorts. */
function jobFullName(doc, o) {
  const v = (doc?.videos || []).find(x => x.id === o?.videoId), t = v ? takeOf(v, o) : null;
  return [v ? `“${v.title}”` : '', t ? `take ${t.label}, version ${o.version}` : o?.version ? `version ${o.version}` : '', PLATFORM_NAMES[o?.platform] || ''].filter(Boolean).join(', ');
}
/** Platforms a video has a line for: where the owner's answer (or its booking) sends it, and any platform it has a job on. */
function platformsFor(doc, v) {
  const tg = videoTarget(doc, v).platforms, js = (doc.publishJobs || []).filter(j => j.videoId === v.id && j.status !== 'cancelled').map(j => j.platform);
  /* an approved take still goes everywhere his answer says once one platform is sent: a scheduled YouTube upload (his, or
   * automation's) must not hide the TikTok review that was never opened (videoTarget lists only booked platforms once sent) */
  const ans = doc.profile?.platforms?.length ? doc.profile.platforms : PLATFORMS, want = approvedTake(v) ? ans : [];
  return PLATFORMS.filter(p => tg.includes(p) || js.includes(p) || want.includes(p));
}
const inScope = (doc, v) => !!approvedTake(v) || ['approved', 'scheduled', 'published'].includes(v.stage) || (doc.publishJobs || []).some(j => j.videoId === v.id && j.status !== 'cancelled');
const takeOf = (v, j) => (v?.variants || []).find(t => t.id === j?.variantId) || null;
const open = (j) => !!j && PUB_OPEN.includes(j.status);
/** The job the review screen shows for one platform: the one its address names ("&job=", an earlier upload opened from the list
 *  or the history), when that job is sent or is the current one; otherwise the current job (R35: "See status" for version 1 opened
 *  version 2's review). */
function shownJob(doc, v, p) {
  const cur = currentJob(doc, v, p);
  if (!S.jobId || !v || v.id !== S.vid) return cur;
  const o = (doc.publishJobs || []).find(x => x.id === S.jobId && x.videoId === v.id && x.platform === p);
  return o && (o === cur || !open(o)) ? o : cur;
}
/** The address of one job's screen: the platform's own address for the current job, with "&job=" for any other. */
function jobHref(doc, v, j, p = j?.platform) {
  const base = `#/publishing/${v.id}?p=${p}`;
  return j && j !== currentJob(doc, v, p) ? `${base}&job=${encodeURIComponent(j.id)}` : base;
}
/** "take A, version 2" for a job, or for the approved take ('' when there is none). */
const takeVer = (v, j) => { const t = j ? takeOf(v, j) : approvedTake(v); return t ? `take ${t.label}, version ${j ? j.version : t.version}` : ''; };

/* ---------- YouTube's three questions, and his standing answers (Settings › Automation) ----------
 * store.js standingFill answers a question on an upload automation sets up from the standing answer he chose, and writes one line
 * in that upload's log. Every screen here that shows those answers says where they came from (R35: the record said "No" with no
 * word of it, though Settings promises "each upload's record says so"). */
const STAND = [['madeForKids', 'Made for kids'], ['synthetic', 'Altered or synthetic content'], ['paidPlacement', 'Paid product placement']];
const STAND_LOG = /^Answered from your standing answers\b/;
/** The questions on this job that hold his standing answer and that he has not changed on this screen since: a Set of keys. */
function fromStanding(j) {
  const out = new Set();
  for (const l of j?.log || []) {
    const t = String(l?.text || ''), m = /^You changed (.+)$/.exec(t);
    if (STAND_LOG.test(t)) { for (const [k, w] of STAND) if (t.includes(`${w}: `)) out.add(k); }
    else if (m) for (const k of m[1].split(', ')) out.delete(k);
  }
  return out;
}
/** One of YouTube's three answers on a job, in words, with where it came from: "No (your standing answer, from Settings ›
 *  Automation)" when automation filled it from his standing answer, else "No". */
const answerFrom = (j, k) => { const b = j?.[k], w = b === true ? 'Yes' : b === false ? 'No' : 'Not answered';
  return b != null && fromStanding(j).has(k) ? `${w} (your standing answer, from Settings › Automation)` : w; };
/** Did automation choose how this job goes out (its own log line, after any choice of his)? The engine's rule (publish-demo.js
 *  ownerChose), read from the same log lines. */
function autoChoseAction(j) {
  if (!j?.action) return false;
  let you = -1, auto = -1;
  (j.log || []).forEach((l, i) => { const t = String(l?.text || ''); if (/^You changed .*\baction\b/.test(t)) you = i; else if (/^Tubeline \(automation\) (chose how it goes out|picked your next free posting window)/.test(t)) auto = i; });
  return auto >= 0 && auto > you;
}

/* ---------- how many times a job's file reached the platform, from its own log ----------
 * The engine and the store write one line for each step of an upload (publish-demo.js stepUpload, stepUncertain, stepProcessing;
 * store.js confirmSend, retryJob, reconcileJob). Read in order, they say for every attempt whether the file was sent, whether it
 * arrived, and whether YouTube could not process it. A copy YouTube could not process stays in YouTube Studio: Tubeline never
 * deletes it, so every screen that lists what is on the channel says so. A job set up again for a newer version keeps its log,
 * so the log is read in parts, one per take and version ("Set up for take A, version 2"). */
/* R36: read by the engine (publish-demo.js uploadLog), the one reading every screen uses */
function uploadLog(j) { return PUB.uploadLog(j); }
/** The visibility a copy was sent with, in words ("Public", "Private", "Private, with a release time"). */
const sentAsWords = (a) => ({ publish: 'Public', schedule: 'Private, with a release time', upload_private: 'Private', private_post: 'Only you' })[a] || 'Private';
/** The upload count for the take and version a job is for now: {tries, sends (the file sent), copies (it arrived), failed (tries
 *  whose copy YouTube could not process), sentAs}. */
function uploadsOf(j) {
  const p = uploadLog(j).cur, tries = p.tries;
  const sends = tries.filter(x => x.sent).length, copies = tries.filter(x => x.arrived === true).length;
  return { tries, sends, copies, failed: tries.filter(x => x.arrived === true && x.procFailed), sentAs: p.sentAs || j.action, part: p };
}
/** Copies YouTube could not process, for one video on one platform (every job, every version): [{job, label (take and version),
 *  attempts: [n], sentAs, demo}]. They stay in YouTube Studio until he deletes them there. */
function leftovers(doc, v, p) {
  if (p !== 'youtube') return [];
  /* R36: from the engine's one record (platformRecord), grouped as one sentence per take and version */
  const out = [], jobs = new Map((doc.publishJobs || []).map(j => [j.id, j]));
  for (const x of PUB.platformRecord(doc, v.id).leftovers) {
    const g = out.find(o => o.job.id === x.jobId && o.label === x.label);
    if (g) { g.attempts.push(x.attempt); if (x.words) g.words = x.words; continue; }
    out.push({ job: jobs.get(x.jobId), label: x.label, version: x.version, attempts: [x.attempt], sentAs: x.sentAs, demo: x.demo, words: x.words || '' });
  }
  return out.filter(o => o.job);
}
/** One leftover, in one sentence: the engine's own (what it is, where it is, the visibility it was sent with, what he may do).
 *  The engine names the take and version only for a copy of an EARLIER version of the job ("Take A, version 1: the copy …"); a
 *  copy of the version the job is for now starts "The copy …", because its record already names it. */
function leftoverWords(x) {
  if (x.words) return x.words;
  const one = x.attempts.length === 1, it = one ? 'it' : 'them';
  return `${x.label}: ${one ? `the copy from attempt ${x.attempts[0]} that YouTube could not process is` : `the copies from attempts ${andList(x.attempts.map(String))} that YouTube could not process are`} still in your YouTube Studio list${x.demo ? ' (simulated: nothing is really there)' : ''}, sent as ${sentAsWords(x.sentAs)}. Tubeline does not delete ${it}: you may want to delete ${it} there.`;
}
/* R37: the engine's sentence with the take and version said once, whether or not the engine put them in (R36 cut everything up to
 * the first ": " off a sentence that had no label, leaving "Nothing is really there), sent as Private"). */
/** The leftover, named: "Take A, version 2: the copy from attempt 1 … ". For a place that lists copies of several versions. */
function leftFull(x) { const w = leftoverWords(x), p = `${x.label}: `; return !x.label || w.startsWith(p) ? w : p + low1(w); }
/** The leftover without its name: "The copy from attempt 1 … ". For a place that already names the take and version. */
function leftBare(x) { const w = leftoverWords(x), p = `${x.label}: `; return cap1(x.label && w.startsWith(p) ? w.slice(p.length) : w); }
/** On the record of job j: its own version's copies bare, an earlier version's (the job was set up again since) named. */
const leftFor = (x, j) => x.job === j && Number(x.version) === Number(j.version) ? leftBare(x) : leftFull(x);
/** Why the action he chose cannot go out now, though the review is complete (status 'ready'): the engine's own refusal
 *  (actionBlock), as one more "Needs you" item, so the count, the chip and the send button always say the same thing.
 *  {id:'send-now', ..., chip (the status in two or three words), button, focus (the field that fixes it), why}, or null. */
function sendStop(doc, j) {
  if (!doc || !j || !j.action || !['ready', 'review'].includes(j.status)) return null;
  const a = j.action, route = a === 'private_post' || a === 'inbox';
  /* a way out TikTok refuses whatever else he answers (its rules for apps it has not approved, the inbox not offered yet) is said
   * at once, first, not only after every other item is answered (R35: he learned it last). Asked as if the review were complete. */
  if (j.status === 'review' && !route) return null;
  const blk = PUB.actionBlock(j.status === 'review' ? { ...j, status: 'ready' } : j, a, doc); if (!blk) return null;
  const past = !!j.publishAt && !(Date.parse(j.publishAt) > Date.now());
  const base = { id: 'send-now', kind: 'platform', severity: SEVERITY.BLOCK, resolved: false, canMarkFine: false, pseudo: true, route, why: zoneFix(blk, doc) };
  if (a === 'schedule') {
    /* the engine's own item for a release time that has passed names the time: it stops sending, so it is listed here. Before the
     * engine has looked again, the time is said from the job itself (R35: a time that had passed read "no release time is set") */
    const eng = (j.reviewItems || []).find(r => r.id === 'publish-time' && !r.resolved);
    const msg = eng ? zoneFix(eng.message, doc) : past ? `The release time you picked, ${when(j.publishAt, doc)}, ${zoneWords(doc)} time, has passed. YouTube makes a video with a past release time Public at once, so Tubeline does not send it.` : 'Schedule: no release time is set yet.';
    return { ...base, message: msg, fix: past ? 'Pick a later release time.' : 'Pick the time YouTube makes it public.',
      chip: past ? 'Release time has passed' : 'Needs a release time', button: past ? 'Pick a later release time' : 'Pick a release time', focus: 'pub-f-time', go: 'field:publishAt' };
  }
  if (a === 'phone') return { ...base, message: `Your reminder time, ${when(j.publishAt, doc)}, ${zoneWords(doc)} time, has passed.`, fix: 'Pick a new reminder time, or clear it.',
    chip: 'Reminder time has passed', button: 'Pick a new reminder time', focus: 'pub-f-time', go: 'field:publishAt' };
  if (a === 'private_post' && !PUB.actionBlock({ ...j, tiktok: { ...j.tiktok, privacy: 'SELF_ONLY', commercial: { ...j.tiktok.commercial, branded: false } } }, a, doc)) {
    const branded = j.tiktok.commercial.on && j.tiktok.commercial.branded;
    return { ...base, message: branded ? 'Post privately (only you): Branded content cannot be “Only you” on TikTok, and Tubeline may only post as “Only you”.' : 'Post privately (only you): Tubeline may only post as “Only you”, and it is not chosen.',
      fix: branded ? 'Untick Branded content, or choose “Post from your phone”.' : 'Choose “Only you” under Who can see it.', chip: branded ? 'Not possible with Branded content' : 'Needs “Only you”',
      /* the button does what it says (R34: "Untick Branded content" only moved the focus): it unticks, or chooses "Only you" */
      button: branded ? 'Untick Branded content' : 'Choose “Only you”', act: branded ? 'unbrand' : 'choose-selfonly', focus: branded ? 'pub-f-branded' : 'pub-f-privacy', go: branded ? 'field:branded' : 'field:privacy' };
  }
  const tt = a === 'private_post' || a === 'inbox';
  return { ...base, message: `${ACTION_NAMES[a] || 'This way'} is not possible now: ${inSentence(zoneFix(blk, doc))}`, fix: tt ? 'Choose “Post from your phone”.' : 'Choose another way to send it.',
    chip: a === 'inbox' ? 'Not available yet' : 'Not possible this way', button: tt ? 'Choose “Post from your phone”' : 'Choose another way', act: tt ? 'choose-phone' : '', focus: tt ? 'pub-g-action-phone' : 'pub-g-action', go: 'field:action' };
}
/* an info item that says Tubeline could not check something: never "Fine" */
const unchecked = (r) => r.severity === SEVERITY.INFO && !r.resolved && /\bnot checked\b/i.test(r.message || '');
/** The review items in four groups. With doc, the chosen action's own refusal joins "Needs you" (sendStop) in place of the
 *  engine's "release time has passed" look-at item, and a claims line is added when no claims item says anything. */
function itemsOf(j, doc) {
  /* plain wording for the engine's "got ready for your phone" (R34 wording note): Tubeline makes it ready, it does not get ready */
  let its = (j?.reviewItems || []).map(r => /\bgot ready\b/.test(r.message || '') ? { ...r, message: r.message.replace(/\bgot ready\b/g, 'made ready') } : r);
  const stop = sendStop(doc, j);
  /* a refused way out comes first; and TikTok's rule for apps it has not approved is then said once, as what needs him, never
   * also under "Fine" (R35: the same rule was listed in both) */
  if (stop?.route) its = [stop, ...its.filter(r => r.id !== 'publish-time' && !(j.action === 'private_post' && r.id === 'tt-route'))];
  else if (stop) its = [...its.filter(r => r.id !== 'publish-time'), stop];
  const cl = doc && j ? claimsNone(doc, j, its) : null; if (cl) its.push(cl);
  its.push(...answeredItems(j, its));
  /* R47: a planned experiment from Live, in the Live engine's words for the way he chose (LE.sendNotes) */
  if (doc && j) its.push(...xpItems(doc, j));
  /* R36: what needs him is the engine's one answer (publish-demo.js needsYou): the same count as the engine's own "Waiting for
   * you: N things need you", Overview, the chip and the send button. What automation answers itself (how it goes out, on a job
   * it would send) is listed under "Fine", with its own words, not counted as his. */
  const live = !!j && PUB_OPEN.includes(j.status), needs = live ? PUB.needsYou(j, doc, its) : its.filter(r => r.severity === SEVERITY.BLOCK && !r.resolved), mine = new Set(needs), looks = its.filter(r => r.severity === SEVERITY.WARN && !r.resolved);
  const unk = its.filter(unchecked), fine = its.filter(r => ((r.resolved || r.severity === SEVERITY.INFO) && !unchecked(r)) || (live && r.severity === SEVERITY.BLOCK && !r.resolved && !mine.has(r)));
  return { needs, looks, fine, unchecked: unk, all: its, stop };
}
/** The questions he has answered on this screen, as "Fine" lines. The engine lists a question only while it is not answered, so
 *  answering it took it out of every count (R34: "2 need you · 8 fine" became "0 need you · 8 fine"). Each says his answer. */
function answeredItems(j, its) {
  if (!open(j)) return [];
  const out = [], has = (id) => its.some(r => r.id === id && !r.resolved && r.severity !== SEVERITY.INFO);
  const add = (id, message) => out.push({ id, kind: 'platform', severity: SEVERITY.INFO, resolved: false, canMarkFine: false, pseudo: true, go: '', fix: '', message });
  const yn = (b) => b ? 'Yes' : 'No';
  /* the way out, once chosen, is listed as answered (R37: answering it took it out of the count, 15 became 14). Not while the
   * chosen way is refused (its own item, "send-now", says why). Who chose it: him, or automation (its own log line). */
  const chose = j.action && !has('action') && !its.some(r => r.id === 'send-now');
  if (j.platform === 'youtube') {
    /* R37: an answer automation filled from his standing answer says so (store.js standingFill writes it in the job's log) */
    const stand = fromStanding(j);
    const said = (k, w, b) => stand.has(k) ? `${w}: your standing answer is ${yn(b)} (you set it in Settings › Automation). Tubeline (automation) used it for this upload, and it is sent with the upload.`
      : `${w}: you answered ${yn(b)}. It is sent with the upload as your answer.`;
    if (j.madeForKids != null) add('ans-kids', said('madeForKids', 'Made for kids', j.madeForKids));
    if (j.synthetic != null) add('ans-synthetic', said('synthetic', 'Altered or synthetic content', j.synthetic));
    if (j.paidPlacement != null) add('ans-paid', said('paidPlacement', 'Paid product placement', j.paidPlacement));
    if (chose) add('ans-action', `Who can see it, and when: ${autoChoseAction(j) ? 'Tubeline (automation) chose' : 'you chose'} ${ACTION_NAMES[j.action] || j.action}.`);
    if (j.action === 'schedule' && j.publishAt && !has('publish-time') && Date.parse(j.publishAt) > Date.now()) add('ans-time', `Release time: ${autoChoseAction(j) ? 'picked by Tubeline (automation), your next free posting window' : 'picked by you'} (shown under Release time).`);
  } else {
    if (chose) add('ans-action', `How it goes to TikTok: you chose ${ACTION_NAMES[j.action] || j.action}.`);
    const tk = j.tiktok || {};
    if (tk.privacy && !has('tt-privacy') && !has('tt-commercial')) add('ans-privacy', `Who can see it on TikTok: you chose “${PRIVACY_WORDS[tk.privacy] || tk.privacy}”.`);
    if (tk.aigc != null) add('ans-ai', `AI-generated label: you answered ${tk.aigc ? 'Yes, label it' : 'No label'}.`);
    if (tk.commercial?.on && !has('tt-commercial')) add('ans-commercial', `Commercial content: on, with ${andList([tk.commercial.yourBrand && 'Your brand', tk.commercial.branded && 'Branded content'].filter(Boolean))} ticked.`);
  }
  return out;
}
const countWords = (c) => `${c.needs.length} ${c.needs.length === 1 ? 'needs' : 'need'} you · ${c.looks.length} to look at${c.unchecked?.length ? ` · ${c.unchecked.length} not checked` : ''} · ${c.fine.length} fine`;
/** The brief's "misleading claims" kind, said even when Studio's final checks left nothing about it: which version was checked,
 *  and that nothing is open or was let through. Only when the engine listed no claims item for this take and version. */
function claimsNone(doc, j, its) {
  if (!open(j) || its.some(r => r.kind === 'claims')) return null;
  const v = (doc.videos || []).find(x => x.id === j.videoId), t = takeOf(v, j); if (!t || t.version !== j.version) return null;
  const any = (t.findings || []).some(f => f.version === t.version);
  if (!any) return null;   // the final checks have not run for this version: nothing to say about them
  return { id: 'claims-none', kind: 'claims', severity: SEVERITY.INFO, resolved: false, canMarkFine: false, pseudo: true, go: '', fix: '',
    message: `Misleading claims: Studio's final checks of take ${t.label}, version ${t.version} left nothing about its facts open, and you marked none of them as fine. Lines you wrote yourself are listed on their own.` };
}

/* ---------- automation and this job ---------- */
/** R36: what automation does with this video's YouTube Shorts upload is ONE answer (publish-demo.js automationPlanFor), the one
 *  the engine decides with and Studio, Overview and Settings show. For a job it does not have: why it leaves it to him ('' when
 *  automation is off, or the video is not his to send by automation's rules at all). */
function autoLeavesWords(doc, v, j) {
  if (!j || j.platform !== 'youtube' || j.auto || !open(j) || !(v.platforms || []).includes('youtube')) return '';
  const p = PUB.automationPlanFor(doc, v.id);
  return p.picks || ['none', 'off', 'no_youtube'].includes(p.code) ? '' : onHere(zoneFix(p.words, doc));
}
/** For a job automation has: what it does next, or what it waits for (the plan's words), or ''. */
function autoNextWords(doc, v, j) {
  if (!j?.auto || !open(j)) return '';
  const p = PUB.automationPlanFor(doc, v.id);
  return p.jobId === j.id || p.code === 'paused' || p.code === 'stopped' || p.code === 'off' ? onHere(zoneFix(p.words, doc)) : '';
}
/** The plan's words are the same on every screen; on Publishing itself "… yourself on Publishing" sent him where he already is
 *  (R38), so here they say "here". Nothing else in the sentence changes. */
const onHere = (s) => String(s || '').replace(/ on Publishing\b/g, ' here');
/** What automation does with this upload, or why it leaves it to him: the plan's one answer, said on this screen ('' when it
 *  has nothing to say about this job). {lead, words}. */
function autoReason(doc, v, j) {
  if (!j || j.platform !== 'youtube' || !open(j)) return { lead: '', words: '' };
  const words = j.auto ? autoNextWords(doc, v, j) : autoLeavesWords(doc, v, j);
  return { lead: words && !j.auto ? PUB.automationPlanFor(doc, v.id).lead || '' : '', words };
}
/** If this change (the job as it would be after it) is the last thing automation waits for, the time it would schedule it for
 *  (ISO), else ''. The engine schedules a job within a second of its review clearing (automationTick), so the answer that clears
 *  it is asked first, with "Let automation send it" (R34: a mis-tap sent it at once). The engine's own rules, read here. */
function autoWouldSend(doc, j, next) {
  if (!j?.auto || j.platform !== 'youtube' || !open(j) || doc.mode !== 'demo') return '';
  if (j.status === 'held' || (next.action && next.action !== j.action)) return '';   // held, or he chooses how it goes out: his to send
  /* R36: the engine's own answer (automationPlanFor) before and after the change: it asks only when this answer is what lets
   * automation send it on its next run */
  const before = PUB.automationPlanFor(doc, j.videoId); if (before.jobId !== j.id || before.sends) return '';
  let its; try { its = PUB.reviewItems(next, doc); } catch { return ''; }
  const saved = new Map([...(j.reviewItems || []), ...(next.reviewItems || [])].map(r => [r.id, r]));
  its = its.map(r => { const x = saved.get(r.id); return x && x.message === r.message && !r.resolved ? { ...r, resolved: !!x.resolved, resolution: x.resolution } : r; });
  const after = PUB.automationPlanFor({ ...doc, publishJobs: (doc.publishJobs || []).map(x => x.id === j.id ? { ...next, reviewItems: its } : x) }, j.videoId);
  return after.sends ? after.at || '' : '';
}
/** Ask before the answer that lets automation send it: run() makes the change. */
function guardAuto(doc, j, next, run, back) {
  const at = autoWouldSend(doc, j, next); if (!at) return run();
  const A = S.ctx.store.ACTIONS, v = (doc.videos || []).find(x => x.id === j.videoId), t = takeOf(v, j);
  const restore = () => { S.regions = new Map(); paint(); back?.(); };
  pubDialog({ title: 'Let automation send it?', body: html`<p><strong>This is the last thing Tubeline (automation) is waiting for.</strong> Once you answer, it uploads take ${t?.label || ''}, version ${j.version} to ${j.account || 'your channel'} as Private within a few seconds, set to go public at ${when(at, doc)}, ${zoneWords(doc)} time, your next free posting window.</p>
      <p>It never makes anything public right away. You can keep it private before that time.${doc.mode === 'demo' ? ' Demo: nothing is sent to YouTube; a simulated YouTube runs while this page is open.' : ''}</p>
      <p class="small muted">To send it yourself instead, pause automation first: your answer is kept, and nothing is sent until you send it yourself.</p>`,
    actions: [{ label: 'Go back', run: restore },
      { label: 'Pause automation, then answer', run: () => { A.pauseAutomation('Paused on Publishing, to send it yourself'); run(); S.ctx.toast('Automation is paused. Your answer is kept; nothing is sent until you send it yourself.', { kind: 'info' }); } },
      { label: 'Answer and let automation send it', primary: true, run }] });
}

/** TikTok creator info, as the engine has it (the demo's simulated answer; TikTok is never asked in the demo). */
const creatorInfo = (doc) => PUB.tiktokCreatorInfo(doc);

/* ---------- times in the owner's zone ---------- */
function zoneParts(ms, zone) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms));
  const g = (k) => f.find(x => x.type === k)?.value || '00';
  return { y: g('year'), m: g('month'), d: g('day'), h: String(Number(g('hour')) % 24).padStart(2, '0'), mi: g('minute') };
}
/** An instant as the value of a date-time box in the owner's time zone ("2026-12-09T17:00"). */
function toLocalInput(iso, zone) { if (!iso) return ''; try { const p = zoneParts(Date.parse(iso), zone); return `${p.y}-${p.m}-${p.d}T${p.h}:${p.mi}`; } catch { return ''; } }
/** A date-time box's value, read in the owner's time zone, as an instant (ISO), or null. */
function fromLocalInput(s, zone) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(String(s || '')); if (!m) return null;
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]); let t = want;
  try { for (let i = 0; i < 3; i++) { const p = zoneParts(t, zone); t += want - Date.UTC(+p.y, +p.m - 1, +p.d, +p.h, +p.mi); } } catch { return null; }
  return new Date(t).toISOString();
}
const atWords = (iso, doc) => iso ? `${when(iso, doc)} (${relTime(iso, doc)})` : '';

/* ---------- the approved take ---------- */
const takeSec = (t) => Number(PD.takeSeconds(t)) || 0;
function lengthWords(t) {
  const planned = takeSec(t), eff = Number(PD.effSeconds(t)) || planned, rate = PD.narrationRate(t);
  return Math.round(eff) > planned ? `${formatTime(planned)} cut (about ${formatTime(eff)} with the narration at ${rate}×, a Tubeline estimate)` : formatTime(planned);
}
/* Whether every version after `from` kept the cut it was watched in (Studio's rule, views/studio.js keptSince): each version has
 * its history entry and none of its changes makes the cut again (new scene words, voice, pronunciation or picture). */
const CUT_KINDS = ['scene', 'voice', 'pronunciation', 'visual'];
function keptSince(t, from) {
  const n = Number(from) || 0; if (!n || !(t?.version > n)) return false;
  for (let k = n + 1; k <= t.version; k++) {
    if (!(t.history || []).some(h => h.version === k)) return false;
    let kinds; try { kinds = PD.changeKinds(t, k); } catch { return false; }
    if ([...kinds].some(x => CUT_KINDS.includes(x))) return false;
  }
  return true;
}
/** What changed since the version a kept cut was watched in, in Studio's words ("the description", "the title and a source"). */
function changedSince(t, from) {
  const kinds = new Set(), fields = new Set();
  for (let k = (Number(from) || 0) + 1; k <= (t?.version || 0); k++) {
    try { for (const x of PD.changeKinds(t, k) || []) kinds.add(x); } catch { /* nothing said */ }
    for (const h of (t.history || []).filter(y => y.version === k)) for (const part of String(h.what || '').split(/;\s*/)) {
      const m = /^Changed (.+)$/.exec(part.trim()); if (m) for (const f of m[1].split(/,\s*/)) fields.add(f === 'thumbnail' || /cover/.test(f) ? 'the cover text' : 'the ' + f);
    }
  }
  return andList([...(kinds.has('metadata') ? (fields.size ? [...fields] : ['the title, description or cover text']) : []), kinds.has('claim') ? 'a source' : ''].filter(Boolean));
}
/** Whether he watched the cut he approved, in Studio's words. shell.js ownWords already says "approved without watching" and a
 *  part watched; this adds the case it leaves out (all of it, before approving) and a cut kept from an earlier version. */
function watchLines(doc, v, t) {
  const w = approvalWatch(v, doc); if (!w || w.unwatched) return [];
  const out = [];
  /* "watched" only for the cut the take has now, played to its end (production-demo.js watchedInFull, Studio's rule); a part
   * played, or an older cut, is said by shell.js in its own words */
  const all = PD.watchedInFull(t, doc), r = doc.ui?.studioWatched?.[t.id] || {};
  if (!w.words && all) out.push(`You watched all of take ${t.label}'s cut (${formatTime(takeSec(t))}) before approving it.`);
  const v0 = Number(r.ver) || Number(r.cut) || 0, seenIn = all && v0 > 0 && v0 < t.version ? v0 : 0;
  if (seenIn) {
    /* Studio's words (views/studio.js keptSinceWords): the same cut, so either only the title, description, cover or a source
     * changed since, or changes were put back */
    const vs = t.version - seenIn === 1 ? `version ${t.version}` : `versions ${seenIn + 1} to ${t.version}`, since = changedSince(t, seenIn);
    out.push(!keptSince(t, seenIn) || !since ? `You watched this same cut in version ${seenIn}: the scenes' words, pictures and voice are the same now as then.`
      : `You watched this same cut in version ${seenIn}: ${vs} changed only ${since}, not the video's pictures or sound.`);
  }
  return out;
}
/** The frame on screen at `ms`, as the player shows it paused there: the picture with the words burned into the video (the
 *  opening words, the scene's words and the caption), from the player's own stillAt. {svg, at: {i, scene, start}, cue} or empty.
 *  R37: the bare picture (drawVisual) left the words out, so the cover preview was not the frame TikTok shows. */
function frameSvg(t, ms) {
  let s = null;
  try { s = stillAt(t, (Number(ms) || 0) / 1000); } catch (e) { console.warn('frame', e); s = null; }
  if (!s || !s.svg) return { svg: '', at: null, cue: null };
  return { svg: s.svg, at: { i: s.i, scene: s.scene, start: s.start }, cue: s.cue || null };
}
/** The drawings give their gradients a new random id on every call, so the same picture would read as changed on every repaint
 *  (and its region be replaced). Ids are renamed in order with a stable prefix, one per place on the screen. */
function stableIds(svg, prefix) {
  let out = String(svg || '');
  const ids = [...new Set([...out.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))];
  ids.forEach((id, i) => { const n = `${prefix}${i}`; out = out.split(`"${id}"`).join(`"${n}"`).split(`#${id})`).join(`#${n})`).split(`#${id}"`).join(`#${n}"`); });
  return out;
}
const quietSvg = (s) => String(s || '').replace(/ role="img"/, '').replace(/ aria-label="[^"]*"/, ' aria-hidden="true" focusable="false"');

/* ---------- one line per platform: status in words, what needs him, the next action ---------- */
/** For a job already sent: why YouTube (or TikTok) cannot be reached for it now: {head, label} or null. The engine refuses
 *  "Keep it private" and "Try again" while this is so (providerBlock), so the screens say it before he presses anything. */
function connNow(doc, j) {
  if (!j) return null;
  const p = j.platform, c = doc.connections?.[p] || {}, P = SITE[p], sim = /simulated/i.test(c.error || '') ? ' (simulated)' : '';
  /* what fixes it, in the words every sentence and button here uses (R36: with another channel connected the status said "until
   * you sign in again", and the button "sign in first", though the fix is to connect the channel it was set up for again) */
  if (c.status === CONN.EXPIRED) return { head: `Your ${P} sign-in has expired${sim}.`, label: 'Sign in again', fix: 'sign in again', first: 'sign in first' };
  if (c.status !== CONN.OK) return { head: `${c.status === CONN.ERROR ? `${P}'s connection has a problem` : `${P} is not connected`}.`, label: `Reconnect ${P}`, fix: `connect ${P} again`, first: `connect ${P} first` };
  if (j.channelId && c.channelId && j.channelId !== c.channelId) {
    const was = j.account || (p === 'youtube' ? 'the channel it was set up for' : 'the account it was set up for');
    return { head: `${P} is now connected to ${c.account || 'another account'}, not ${j.account || 'the one this was set up for'}.`, label: `Reconnect ${P}`, fix: `connect ${was} again`, first: `reconnect ${was} first`, other: true };
  }
  return null;
}
/** What the connection problem stops for this sent job, in one sentence (the engine's own refusal where it has one), or ''. */
function connStops(doc, j) {
  const cn = connNow(doc, j); if (!cn || j.action === 'phone') return '';
  if (j.status === 'scheduled' && j.platform === 'youtube') return zoneFix(PUB.providerBlock(j, 'cancel', doc), doc);
  if (j.status === 'failed' || j.status === 'missed') return zoneFix(PUB.providerBlock(j, 'retry', doc), doc);
  if (MOVING.includes(j.status)) return `${cn.head} Tubeline cannot check on it until you ${cn.fix}, and it is not sent again meanwhile.`;
  return '';
}
function lineState(doc, v, p, j) {
  const st = lineState0(doc, v, p, j), stop = j && !open(j) ? connStops(doc, j) : '';
  if (!stop) return st;
  return { ...st, kind: st.kind === 'bad' ? 'bad' : 'warn', need: stop, next: { label: connNow(doc, j).label, href: '#/settings/connections' } };
}
function lineState0(doc, v, p, j) {
  /* R37: an earlier upload's line opens its own status ("&job="), never the review of the version approved now */
  const href = jobHref(doc, v, j, p), t = approvedTake(v), d = (j ? j.demo : v.demo) ? ' (demo)' : '';
  const go = (label) => ({ label, href });
  if (!j || (j.status === 'cancelled' && t && j.idempotencyKey === keyOf(v, p))) {
    /* R36: approval taken back, nothing sent here: not "done". It needs him (approve a take again), with why and where */
    const back = !t && (v.variants || []).length ? unapprovedWords(doc, v) : '';
    if (back) return { words: 'Not sent', kind: 'warn', group: 'needs', need: `${back}Nothing is sent to ${SITE[p]} until you approve a take again in Studio.`, next: { label: 'Open in Studio', href: `#/studio/${v.id}` }, at: '' };
    if (!t) return { words: v.stage === 'published' ? (v.demo ? `No ${SITE[p]} record in the demo` : 'No record of a post') : 'Not sent', kind: 'idle', group: 'done', need: '', next: null, at: '' };
    const needs = approvedNeeds(v, p);
    if (needs.length) return { words: 'Not sent yet', kind: 'warn', group: 'needs', need: `Take ${t.label} is approved, but ${needs.length === 1 ? 'a final check needs' : needs.length + ' final checks need'} you in Studio.`, next: { label: 'Fix in Studio', href: needs[0].href }, at: '' };
    /* the connection holds it before any review is opened (the review would say the same once opened) */
    const ch = connHoldWords(doc, p);
    if (ch) return { words: 'On hold', kind: 'warn', group: 'needs', need: ch.words, next: { label: ch.label, href: '#/settings/connections' }, at: '' };
    /* a job cancelled after its upload failed was sent once: it was not "removed before sending" */
    const after = j && j.sentAt && j.action !== 'phone';
    /* R40: what automation does with it, in the plan's own short words (automationPlanFor .short), the same answer the review,
     * Studio, Overview and Settings give: a take approved while automation was paused said only "Review it before anything is sent" */
    const plan = !j && p === 'youtube' ? PUB.automationPlanFor(doc, v.id) : null;
    const autoW = plan && plan.short && !['none', 'off', 'no_youtube'].includes(plan.code) ? `${plan.short.replace(/[.\s]+$/, '')}. ${plan.picks ? 'You can also review it and send it yourself.' : 'Review it before anything is sent.'}` : '';
    return { words: !j ? 'Not sent yet' : after ? 'Cancelled after it failed' : 'Removed before sending', kind: 'warn', group: 'needs', need: !j ? autoW || 'Review it before anything is sent.' : after ? 'You cancelled it after the upload failed. Review it again to send it.' : 'You removed it before sending. Review it again to send it.', next: go('Review and send'), at: '' };
  }
  const c = itemsOf(j, doc), n = c.needs.length;
  switch (j.status) {
    case 'review': return n ? { words: `${plural(n, 'item needs', 'items need')} you`, kind: 'warn', group: 'needs', need: zoneFix(c.needs[0].message, doc), next: go('Review and send'), at: plannedAt(j, doc) }
      : { words: 'Being checked', kind: 'info', group: 'needs', need: 'Tubeline is checking it before you send.', next: go('Review and send'), at: plannedAt(j, doc) };
    case 'ready': {
      /* the chip says what the send button says: never "Ready to send" while the button cannot send */
      if (c.stop) return { words: c.stop.chip, kind: 'warn', group: 'needs', need: c.stop.message, next: go('Review and send'), at: plannedAt(j, doc) };
      /* automation: what it does with a job it set up, or why it leaves this one to him (R34: "Nothing blocks it" said neither) */
      const aw = p === 'youtube' ? (j.auto ? autoNextWords(doc, v, j) : autoLeavesWords(doc, v, j)) : '';
      const mine = j.action ? `You chose ${ACTION_NAMES[j.action]}. Nothing goes out until you press it and confirm.` : 'Nothing blocks it: choose how it goes out, then confirm.';
      const need = aw ? (j.auto ? aw : `${aw} ${j.action ? `You chose ${ACTION_NAMES[j.action]}: nothing goes out until you press it and confirm.` : 'Choose how it goes out, then confirm.'}`) : mine;
      if (!j.action) return { words: 'Choose how to send', kind: 'info', group: 'needs', need, next: go('Review and send'), at: plannedAt(j, doc) };
      return { words: 'Ready to send', kind: 'ok', group: 'needs', need, next: go('Review and send'), at: plannedAt(j, doc) };
    }
    case 'held': { const h = c.needs.find(r => r.kind === 'account' || r.kind === 'automation');
      return { words: 'On hold', kind: 'warn', group: 'needs', need: j.holdReason || h?.message || 'Something blocks it.', next: h?.go?.startsWith('#/') && !h.go.startsWith('#/publishing') ? { label: goLabel(h), href: h.go } : go('See why'), at: '' }; }
    case 'uploading': if (j.action === 'phone') return { words: 'Getting it ready again', kind: 'info', group: 'needs', need: 'Nothing is sent to TikTok.', next: go('Post from your phone'), at: '' };
      return { words: `Uploading${d}`, kind: 'info', group: 'progress', need: '', next: go('See status'), at: j.sentAt ? `Sent ${relTime(j.sentAt, doc)}` : '' };
    case 'processing': return { words: `Processing${d}`, kind: 'info', group: 'progress', need: '', next: go('See status'), at: j.sentAt ? `Sent ${relTime(j.sentAt, doc)}` : '' };
    case 'uncertain': return { words: `Checking whether it arrived${d}`, kind: 'warn', group: 'progress', need: 'Tubeline checks before trying again, so it is never uploaded twice.', next: go('See status'), at: j.sentAt ? `Sent ${relTime(j.sentAt, doc)}` : '' };
    case 'scheduled': return { words: `Scheduled${d}`, kind: 'ok', group: 'scheduled', need: '', next: go('See status'), at: j.publishAt ? `Goes public ${atWords(j.publishAt, doc)}` : '' };
    case 'live': return { words: j.action === 'phone' ? `Posted from your phone${d}` : `Live${d}`, kind: 'ok', group: 'done', need: '', next: go('See status'), at: j.doneAt ? `${j.action === 'phone' ? 'Posted' : 'Went live'} ${atWords(j.doneAt, doc)}` : '' };
    case 'private_done': return { words: j.cancelledAt ? `Kept private, release cancelled${d}` : p === 'tiktok' ? `Posted as Only you${d}` : `Uploaded privately${d}`, kind: 'ok', group: 'done', need: '', next: go('See status'), at: j.doneAt ? `Finished ${atWords(j.doneAt, doc)}` : '' };
    case 'phone': return { words: 'Ready for your phone', kind: 'warn', group: 'needs', need: 'Post it from the TikTok app, then mark it as posted.', next: go('Post from your phone'), at: j.publishAt ? `Your reminder: ${atWords(j.publishAt, doc)}` : '' };
    case 'failed': return { words: `Failed${d}`, kind: 'bad', group: 'needs', need: j.error || 'The last step did not work.', next: go('See what failed'), at: '' };
    case 'missed': return { words: 'Missed', kind: 'bad', group: 'needs', need: 'The time passed with nothing sent. Tubeline never posts late on its own.', next: go('Decide what to do'), at: j.publishAt ? `Was due ${atWords(j.publishAt, doc)}` : '' };
    case 'cancelled': return { words: j.sentAt && j.action !== 'phone' ? 'Cancelled after it failed' : 'Removed before sending', kind: 'idle', group: 'done', need: '', next: null, at: '' };
    default: return { words: j.status, kind: 'idle', group: 'done', need: '', next: go('See status'), at: '' };
  }
}
/** Why the YouTube connection stops anything being sent, before a review is opened: {words, label} or null. (TikTok's phone route
 *  needs no connection, so TikTok is never held here.) The same three cases the engine's account items hold a job for. */
function connHoldWords(doc, p) {
  if (p !== 'youtube') return null;
  const c = doc.connections?.youtube || {};
  if (c.status === CONN.EXPIRED) return { words: 'Your YouTube sign-in has expired, so nothing can be sent. Sign in again in Settings › Connections.', label: 'Sign in again' };
  if (c.status !== CONN.OK) return { words: `${c.status === CONN.ERROR ? 'YouTube\'s connection has a problem' : 'YouTube is not connected'}, so nothing can be sent. Connect it again in Settings › Connections.`, label: 'Reconnect YouTube' };
  if (!ytConfirmed(doc)) return { words: `You have not confirmed that ${c.account || 'the connected channel'} is the channel to upload to.`, label: 'Confirm the channel' };
  return null;
}
function plannedAt(j, doc) { return j.action === 'schedule' && j.publishAt ? `Planned for ${atWords(j.publishAt, doc)}` : ''; }
/** A review item's fix, as a button label. */
function goLabel(it) {
  const f = String(it.fix || '').trim(), g = String(it.go || '');
  if (g.startsWith('#/studio')) return 'Open in Studio';
  if (g.startsWith('#/settings/connections')) return it.id === 'channel' ? 'Confirm the channel' : it.id === 'conn' ? 'Reconnect' : 'Open Connections';
  if (g.startsWith('#/settings/automation')) return 'Open Automation';
  if (g.startsWith('#/settings')) return 'Open Settings';
  if (fieldOf(g)) {
    if (/^Answer/i.test(f)) return 'Answer';
    if (/^Pick/i.test(f)) return 'Pick it';
    if (/^Change this line/i.test(f)) return 'Change it';
    if (/^Write/i.test(f)) return 'Write it';
    if (/^Shorten/i.test(f)) return 'Shorten it';
    if (/^Tick/i.test(f)) return 'Tick one';
    return 'Go to it';
  }
  if (f && f.length <= 32 && !/[.:]$/.test(f)) return f;
  return 'Open';
}
/* a line the owner wrote that is not dealt with yet (the engine's own-line block): it offers Add a source, Change it, Mark as fine */
const ownLineItem = (r) => String(r.id || '').startsWith('own-') && r.severity === SEVERITY.BLOCK;
const SOURCE_MARK = 'Source: ';

/* ---------- fields on this screen, by key (a review item's `go` may name one: "field:title", "#pub-f-title", "...&field=title") ---------- */
const FIELD_IDS = { title: 'pub-f-title', description: 'pub-f-desc', caption: 'pub-f-desc', cover: 'pub-sec-cover', coverMs: 'pub-f-frame', frame: 'pub-f-frame',
  captionFile: 'pub-f-capfile', captions: 'pub-sec-captions', madeForKids: 'pub-g-kids', audience: 'pub-g-kids', kids: 'pub-g-kids', synthetic: 'pub-g-syn',
  paidPlacement: 'pub-g-paid', paid: 'pub-g-paid', action: 'pub-g-action', visibility: 'pub-g-action', publishAt: 'pub-f-time', time: 'pub-f-time', tz: 'pub-f-time',
  privacy: 'pub-f-privacy', allowComment: 'pub-f-comment', allowDuet: 'pub-f-duet', allowStitch: 'pub-f-stitch', interactions: 'pub-f-comment',
  commercial: 'pub-f-comm', yourBrand: 'pub-f-brand', branded: 'pub-f-branded', aigc: 'pub-g-aigc', account: 'pub-sec-account', checks: 'pub-checks', money: 'pub-g-money' };
function fieldOf(go) {
  const g = String(go || '');
  const m = /^field:([\w.]+)$/.exec(g) || /[?&]field=([\w.]+)/.exec(g) || /^#(pub-[\w-]+)$/.exec(g);
  if (!m) return '';
  const k = m[1].replace(/^tiktok\./, '').replace(/^commercial\./, '');
  return FIELD_IDS[k] || (k.startsWith('pub-') ? k : '');
}

/* ---------- state for the screen on show ---------- */
const S = { root: null, ctx: null, vid: '', p: '', regions: new Map(), drafts: {}, timers: {}, said: new Map(), rendering: false, tick: 0, tryOpen: false, histOpen: false, logOpen: false, upOpen: false, autoOpen: null, here: null, refusal: '', posted: '', painting: false, again: false, swapping: false };

/* A link into Publishing opens it at the top. The router puts every page back where it was last left (right for Back), so the
 * list opened half-way down when he followed a link to it. Only the place for the page the link opens is forgotten. */
document.addEventListener('click', (e) => {
  const a = e.target?.closest?.('a[href^="#/publishing"]');
  if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  try { sessionStorage.removeItem('scroll:' + a.getAttribute('href')); } catch { /* storage off: nothing remembered anyway */ }
}, true);
/* R38: that listener exists only once this file has loaded, so after a reload on another page the tab bar's Publishing (or a
 * button that moves the address itself) still opened the list half-way down, and a review could open at the old list's place.
 * A Publishing page reached by a new step in this tab's history (a link, the tab bar, a button) opens at the top; one reached
 * by Back or Forward, or a reload, opens where he left it. The browser's own record of the history step tells which: a step
 * Publishing has drawn before is one he goes back to. Only this tab's history keys are kept (sessionStorage), nothing else. */
const SEEN_KEY = 'tl-pub-seen';
function arrivedNew() {
  const key = window.navigation?.currentEntry?.key; if (!key) return false;
  let seen = []; try { seen = JSON.parse(sessionStorage.getItem(SEEN_KEY) || '[]'); } catch { seen = []; }
  if (seen.includes(key)) return false;
  try { sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen, key].slice(-200))); } catch { /* storage off */ }
  return true;
}

/* ---------- the list ---------- */
/* An earlier job is listed on its own when it is out, on its way, scheduled or waiting for him (not a review he left). */
const OLDER_SHOWN = ['uploading', 'processing', 'uncertain', 'scheduled', 'phone', 'failed', 'missed', 'live', 'private_done'];
/** Every upload line: one per platform for the version on show (or the approved take), and one for each earlier version that is
 *  out or on its way. Each line sits in its own group (R34: a video's row sat in one group, so "scheduled 2" read against a
 *  Scheduled header of 1, and a scheduled YouTube upload was listed under Needs you). A video with lines in two groups is
 *  listed in both, each time with the lines that belong there. */
function listLines(doc) {
  const out = [];
  for (const v of (doc.videos || []).filter(x => inScope(doc, x))) for (const p of platformsFor(doc, v)) {
    const j = currentJob(doc, v, p);
    out.push({ v, p, j, st: lineState(doc, v, p, j), cur: true });
    for (const o of olderJobs(doc, v, p, j).filter(x => OLDER_SHOWN.includes(x.status))) out.push({ v, p, j: o, st: lineState(doc, v, p, o), cur: false, curJob: j });
  }
  return out;
}
function listRegions(doc) {
  const lines = listLines(doc), vids = (doc.videos || []).filter(v => inScope(doc, v));
  const by = {};
  for (const [k] of GROUPS) {
    const rows = [];
    for (const l of lines.filter(x => x.st.group === k)) { let r = rows.find(x => x.v === l.v); if (!r) rows.push(r = { v: l.v, lines: [] }); r.lines.push(l); }
    by[k] = rows;
  }
  const t0 = (r, f) => r.lines.map(l => l.j?.[f]).filter(Boolean).sort()[0] || '';
  by.scheduled.sort((a, b) => (t0(a, 'publishAt') < t0(b, 'publishAt') ? -1 : 1));
  by.done.sort((a, b) => ((t0(a, 'doneAt') || a.v.publishedAt || '') < (t0(b, 'doneAt') || b.v.publishedAt || '') ? 1 : -1));
  by.progress.sort((a, b) => (t0(a, 'sentAt') < t0(b, 'sentAt') ? 1 : -1));
  const n = Object.fromEntries(GROUPS.map(([k]) => [k, by[k].reduce((s, r) => s + r.lines.length, 0)]));
  const demo = vids.some(v => v.demo) || doc.mode === 'demo';
  const out = new Map();
  out.set('head', html`<div class="page-head"><div><div class="eyebrow">Publishing</div><h1>Review, send and track</h1>
    <p class="muted">${SHORTS_LINE} ${pubScopeWords(doc)} Your answer to “Where you post and how long”: “${answerWords(doc)}”. Times are in your time zone, ${zoneWords(doc)}.</p>
    ${raw(doc.mode === 'demo' ? html`<p class="muted pub-demo-line"><strong>Demo:</strong> nothing is sent to YouTube, TikTok or Instagram. A simulated service stands in, and it runs only while this page is open.</p>` : html`<p class="muted">Your PC does the uploads. Nothing runs while it is off.</p>`)}</div>${raw(demo ? demoBadge() : '')}</div>`);
  out.set('conn', listConnHtml(doc));
  out.set('auto', autoHtml(doc));
  out.set('brands', brandsHtml(doc));
  const total = GROUPS.reduce((s, [k]) => s + n[k], 0);
  out.set('summary', total ? html`<p class="pub-sum" role="status">${plural(total, 'upload line', 'upload lines')}, one for each platform and version: ${GROUPS.map(([k, w]) => `${w.toLowerCase()} ${n[k]}`).join(' · ')}. <span class="faint">A video with platforms in different groups is listed in each of them.</span></p>` : '');
  const empty = {
    needs: vids.length ? html`<div class="card pub-empty"><p><strong>Nothing needs you.</strong> When you approve a take in Studio, it shows here to review and send, one line per platform.</p><a class="btn btn-ghost btn-sm" href="#/studio">Open Studio</a></div>`
      : html`<div class="card empty"><span class="em-ic">${raw(icon('publishing'))}</span><p><strong>No approved take yet.</strong> Make three takes of an idea in Studio, watch them, and approve the one you like. It shows here to review, then you choose how it goes out.</p><a class="btn btn-primary" href="#/studio">Open Studio</a></div>`,
    progress: html`<p class="pub-none">Nothing is uploading or being checked right now.</p>`,
    scheduled: html`<p class="pub-none">Nothing is scheduled. A scheduled upload waits on YouTube as Private, then YouTube makes it public at its time.</p>`,
    done: html`<p class="pub-none">Nothing has gone out yet.</p>`
  };
  /* R71: "Needs you 0 ... Nothing needs you" sat under an Approve badge of 3: the upload lines are not all that needs him, so the
   * group says what else waits (brands.approvalCounts, the count the Approve badge, Brands home and Overview read) */
  const ac = BR.approvalCounts(doc), also = ac.total ? html`<p class="small pub-also">${ac.label ? `Also waiting, on Approve: ${ac.label}.` : ''} <a href="#/approve">Open Approve</a></p>` : '';
  if (ac.total) empty.needs = empty.needs.replace('<strong>Nothing needs you.</strong>', '<strong>No upload line needs you.</strong>');
  for (const [k, w] of GROUPS) {
    const list = by[k];
    out.set('g-' + k, html`<section class="sec pub-group" aria-labelledby="pub-g-${k}"><div class="sec-h"><div><h2 id="pub-g-${k}">${w} <span class="pub-count">${n[k]}<span class="sr-only"> ${n[k] === 1 ? 'upload line' : 'upload lines'}</span></span></h2></div></div>
      ${raw(k === 'needs' ? also : '')}${raw(list.length ? html`<ul class="pub-rows">${list.map(r => raw(rowHtml(doc, r, k)))}</ul>` : empty[k])}</section>`);
  }
  return out;
}
/* ---------- Wave 8: brand accounts (docs/WAVE8-BRIEF.md) ----------
 * Every upload line belongs to an account of a brand (publish-demo.js jobAccount). The brands' own posts today, on YouTube, TikTok
 * and Instagram, are listed here from the engine's one list (brandPostRows), read only: he posts each one by hand when it is due.
 * His personal accounts are never in it. Brand colours only on the logo tile. */
const AUTO_LATER = 'Today you post each one by hand when it is due. Once YouTube, TikTok or Instagram approves Tubeline, your approved videos can post there by themselves (your brand accounts only, never your personal ones).';
const BR_NAME = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };
const POST_WORDS = BR.POST_WORDS;   /* one set of words for a post's state (brands.js), 'Held' included */
const logoTile = (b) => `<span aria-hidden="true" style="display:inline-grid;place-items:center;flex:none;width:30px;height:30px;border-radius:8px;background:${esc(b.logo?.colour || '#5f5f5f')};color:#fff;font:700 12px/1 var(--display)">${esc(b.logo?.initials || '?')}</span>`;
function brandsHtml(doc) {
  const list = typeof PUB.brandPostRows === 'function' ? PUB.brandPostRows(doc) : [];
  if (!list.length) return '';
  const demo = doc.mode === 'demo', home = (doc.videos || []).map(v => PUB.jobAccount?.(doc, { videoId: v.id, platform: 'youtube' })?.brand).find(Boolean) || null;
  const row = (b, r) => {
    const name = r.account ? BR.accountLabel(doc, r.account) : BR_NAME[r.platform];   /* never a personal handle (brands.accountLabel) */
    if (!r.account) return html`<li><div><strong>${BR_NAME[r.platform]}</strong><span class="au-by small muted">Not added</span></div></li>`;
    const t = r.today, posts = t?.list || [];
    const kind = r.block ? 'warn' : r.state === 'OK' ? 'ok' : 'warn';
    return html`<li><div><a href="${r.href}" style="color:inherit"><strong>${name}</strong></a>
      <span class="au-by small muted">${t ? t.words : ''}</span>
      ${raw(posts.map(p => html`<span class="au-by small">${BR.clockWords(p.at, b.timeZone)} <strong>${p.now === 'missed' ? SCH.postView(doc, p).stateShort : POST_WORDS[p.now] || p.now}</strong>: ${p.title}</span>`).join(''))}
      ${raw(r.block ? html`<span class="au-by small">${r.block}</span>` : '')}${raw(BR.heldWords(posts, doc) ? html`<span class="au-by small">${BR.heldWords(posts, doc)}</span>` : '')}</div>${raw(chip(r.state, r.kind || kind))}</li>`;
  };
  return html`<section class="card pub-sec" id="pub-brands" aria-labelledby="pub-brands-h"><div class="sec-h"><div><h2 id="pub-brands-h">Brand accounts today</h2>
      <div class="sub">Each video goes only to its own brand's YouTube, TikTok and Instagram accounts. Times are in each brand's time zone.</div></div>${raw(demo ? demoBadge() : '')}</div>
    <p class="small muted">${AUTO_LATER}${demo ? ' In the demo every brand, handle and post is made up, and nothing is sent anywhere.' : ''} ${BR.personalPromise(doc, 'publishing')}</p>
    <div class="rs-conns">${list.map(({ brand: b, href, rows }) => raw(html`<div class="rs-conn"><div class="rs-conn-head">${raw(logoTile(b))}<h3><a href="${href}" style="color:inherit">${b.name}</a></h3>${raw(b.example ? chip('Example', 'demo') : b.demo ? chip('Demo', 'demo') : '')}</div>
      <p class="rs-small">${b.niche} · ${BR.tzWords(b.timeZone)}${home && home.id === b.id ? '. Its Shorts are in the list below, one line per platform.' : ''}</p>
      <ul class="au-list">${rows.map(r => raw(row(b, r)))}</ul></div>`))}</div>
    <p class="row-flex"><a class="btn btn-ghost btn-sm" href="#/brands">Open Brands</a><a class="btn btn-ghost btn-sm" href="#/approve">${BR.approvalCounts(doc).total ? `Approve: ${BR.approvalCounts(doc).total} waiting` : 'Approve'}</a></p></section>`;
}
/** R71: what this page covers: the Shorts of the channel from setup (its brand) on YouTube Shorts and TikTok, in the upload lines,
 *  and every brand account's posts today on YouTube, TikTok and Instagram (Brand accounts today). */
function pubScopeWords(doc) {
  const hb = BR.homeBrand(doc), nb = (doc.brands || []).length;
  return `The upload lines below are ${hb ? `${hb.name}’s` : 'your'} Shorts on ${CHANNEL_PLACES}.${nb ? ` Every brand’s YouTube, TikTok and Instagram posts for today are under Brand accounts today.` : ''}`;
}
/** The connection problem every YouTube upload line shares, said once at the top of the list (each line also says what it
 *  stops for that upload). '' when YouTube can be reached. */
function listConnHtml(doc) {
  const c = doc.connections?.youtube || {}; if (c.status === CONN.OK) return confirmBannerHtml(doc) + otherChannelHtml(doc);
  const yt = (doc.publishJobs || []).filter(j => j.platform === 'youtube' && j.status !== 'cancelled');
  if (!yt.length && !(doc.videos || []).some(v => approvedTake(v))) return '';
  const sched = yt.filter(j => j.status === 'scheduled' && Date.parse(j.publishAt) > Date.now()), failed = yt.filter(j => ['failed', 'missed'].includes(j.status));
  const cn = connNow(doc, { platform: 'youtube' }) || { head: 'YouTube is not connected.', label: 'Reconnect YouTube', fix: 'connect YouTube again' };
  /* one short sentence each, so the list reads plainly (a comma list ran three clauses together) */
  const stops = ['Nothing can be sent to YouTube.',
    sched.length ? `Tubeline cannot keep ${sched.length === 1 ? 'the scheduled upload' : `the ${sched.length} scheduled uploads`} private: ${sched.length === 1 ? 'it still goes public at its time' : 'they still go public at their times'}.` : '',
    failed.length ? `${failed.length === 1 ? 'The failed upload' : `The ${failed.length} failed uploads`} cannot be tried again.` : ''].filter(Boolean);
  return html`<div class="note warn pub-conn" role="status">${raw(icon('alert'))}<div class="pub-conn-b"><p><strong>YouTube needs you. ${cn.head}</strong> Until you ${cn.fix}:</p>
    <ul class="pub-conn-l small">${stops.map(s => raw(html`<li>${s}</li>`))}</ul>
    <p><a class="btn btn-primary btn-sm" href="#/settings/connections">${cn.label}<span class="sr-only"> in Settings, Connections</span></a></p></div></div>`;
}
/** Open YouTube reviews set up for another channel than the one connected now. */
function otherChannelJobs(doc) {
  const c = doc.connections?.youtube || {};
  if (c.status !== CONN.OK || !c.channelId) return [];
  return (doc.publishJobs || []).filter(j => j.platform === 'youtube' && open(j) && j.channelId && j.channelId !== c.channelId && (doc.videos || []).some(v => v.id === j.videoId));
}
/** R37: YouTube is connected to another channel than an open review was set up for. Said on the list while it is so, also after he
 *  confirmed the channel connected now (the only banner was "confirm the channel", and it went away once he did), with the two ways
 *  on: connect the first channel again, or set each one up for the channel connected now (on its own screen). */
function otherChannelHtml(doc) {
  const js = otherChannelJobs(doc); if (!js.length) return '';
  const c = doc.connections.youtube, ok = ytConfirmed(doc), one = js.length === 1;
  const was = [...new Set(js.map(j => j.account || 'another channel'))];
  const items = js.map(j => { const v = doc.videos.find(x => x.id === j.videoId), t = takeOf(v, j);
    return html`<li><a href="${jobHref(doc, v, j, 'youtube')}">${v.title}${t ? `, take ${t.label}, version ${j.version}` : ''}</a> <span class="faint">set up for ${j.account || 'another channel'}</span></li>`; });
  const sim = PUB.connProblems(doc, 'youtube').find(x => x.key === 'wrong_channel');
  return html`<div class="note warn pub-conn" role="status">${raw(icon('alert'))}<div class="pub-conn-b"><p><strong>${one ? 'A YouTube review is' : `${js.length} YouTube reviews are`} set up for ${andList(was)}, not ${c.account || 'the channel connected now'}.</strong> Nothing is sent to a channel you did not set it up for.
    ${ok ? `To upload ${one ? 'it' : 'one'} to ${c.account}, open it and press “Set it up for ${c.account}”.` : `If ${c.account || 'the channel connected now'} is the channel to upload to, confirm it in Settings › Connections; then you can set ${one ? 'it' : 'each one'} up for that channel.`} To keep ${andList(was)}, connect ${was.length === 1 ? 'it' : 'them'} again.</p>
    <ul class="pub-conn-l small">${items.map(x => raw(x))}</ul>
    <p class="row-flex"><a class="btn btn-ghost btn-sm" href="#/settings/connections">Open Settings › Connections</a>${raw(sim ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="put-back" data-job="${sim.jobId || js[0].id}" data-which="wrong_channel">Put it back: ${PUB.problemName('wrong_channel', 'youtube')} (demo)</button>` : '')}</p></div></div>`;
}
/** YouTube is connected, but he has not confirmed the channel (after reconnecting, say): Overview's own "Confirm your YouTube
 *  channel" item (shell.js attention), in its words, so the two screens say the same (R36: Publishing said nothing). '' when
 *  confirmed. */
function confirmBannerHtml(doc) {
  if (ytConfirmed(doc) || doc.connections?.youtube?.status !== CONN.OK) return '';
  let it = null; try { it = attention(doc).find(i => i.key === 'confirm'); } catch (e) { console.warn('attention', e); }
  if (!it) return '';
  return html`<div class="note warn pub-conn" role="status">${raw(icon('alert'))}<div class="pub-conn-b"><p><strong>${String(it.title).replace(/[.\s]*$/, '.')}</strong> ${it.detail}</p>
    <p><a class="btn btn-primary btn-sm" href="${it.link || '#/settings/connections'}">${it.label || 'Confirm your channel'}<span class="sr-only"> in Settings, Connections</span></a></p></div></div>`;
}
/** Under the title: where the video goes and how long it runs, in one form on every row (R34: two forms, and "TikTok · 49 s"
 *  for a video also scheduled on YouTube). The platforms are the lines Publishing shows for it; the length is the take's. */
function rowSub(doc, v) {
  const plats = platformsFor(doc, v), t = approvedTake(v);
  /* R39: with no take approved (between taking an approval back and approving again) no take is named: the newest job's take
   * read as if it were the one going out ("take A runs 49 s") */
  if (!t && (v.variants || []).length) return [andList(plats.map(p => PLATFORM_NAMES[p])), 'no take is approved now'].filter(Boolean).join(' · ');
  const secs = t ? Math.round(takeSec(t)) : Number(v.lengthSec) || 0;
  return [andList(plats.map(p => PLATFORM_NAMES[p])), secs ? (t ? `take ${t.label} runs ${secs} s` : `${secs} s`) : ''].filter(Boolean).join(' · ');
}
function rowHtml(doc, { v, lines }, g) {
  /* R39: a row that holds only TikTok lines says only what a TikTok post carries (shell.js NOT_ON_TIKTOK: no title, no cover text):
   * the Needs you row for a TikTok post read "2 lines written by you in the title" */
  const curL = lines.filter(l => l.cur), ttOnly = curL.length > 0 && curL.every(l => l.p === 'tiktok');
  const o = ownWords(v, doc, ttOnly ? { platform: 'tiktok' } : {}), first = lines.find(l => l.st.next) || lines[0];
  const titleHref = first ? jobHref(doc, v, first.cur ? currentJob(doc, v, first.p) : first.j, first.p) : `#/publishing/${v.id}`;
  /* R37: a row that holds only earlier uploads (another take or version) shows what those went out with: that upload's cover and
   * the title it was sent with, never the approved take's (the card read as the take approved now, above lines for version 1) */
  const oj = lines.some(l => l.cur) ? null : (lines.find(l => l.p === 'youtube') || lines[0])?.j || null, ot = oj ? takeOf(v, oj) : null;
  const ytOld = oj ? lines.find(l => l.p === 'youtube' && l.j?.title)?.j : null;
  /* a row of TikTok lines only is named by the project, as the TikTok review is: a TikTok post has no title (R39) */
  const rowTitle = oj ? String(ytOld?.title || ot?.title || v.title || '').trim() : ttOnly ? String(v.title || '').trim() : outTitle(v);
  const rowNote = oj ? [ot ? `Earlier upload of take ${ot.label}, version ${oj.version}${ytOld ? ', with the title it was sent with' : ''}` : 'Earlier upload', rowTitle !== v.title ? `project “${v.title}”` : ''].filter(Boolean).join(' · ')
    : ttOnly ? 'The project’s name: a TikTok post has no title' : outTitleNote(v);
  /* the platforms and the length of what those lines sent: the take's own length only while it is still on that version */
  const sub0 = oj ? [andList([...new Set(lines.map(l => PLATFORM_NAMES[l.p]))]), ot && Number(ot.version) === Number(oj.version) ? `take ${ot.label} runs ${Math.round(takeSec(ot))} s` : ''].filter(Boolean).join(' · ') : rowSub(doc, v);
  /* Wave 8: the brand it belongs to (its stamp, set once) */
  const brandName = typeof PUB.jobAccount === 'function' ? PUB.jobAccount(doc, { videoId: v.id, platform: lines[0]?.p || 'youtube' })?.brand?.name || '' : '';
  const sub = [brandName, sub0].filter(Boolean).join(' · ');
  const cover = oj ? jobCover(v, oj) : videoCover(v);
  /* what goes out on his word belongs to the approved take: said on the row that holds its line */
  const own = lines.some(l => l.cur) && o && (o.N || o.watch?.unwatched);
  /* said in the past once every line for the approved take has gone out (R36: "goes out" on uploads already sent) */
  const OUT = ['uploading', 'processing', 'uncertain', 'scheduled', 'live', 'private_done'];
  const went = lines.filter(l => l.cur).every(l => l.j && OUT.includes(l.j.status));
  return html`<li class="pub-row" id="pub-row-${g}-${v.id}">
    <a class="pub-row-cover" href="${titleHref}" tabindex="-1" aria-hidden="true">${raw(stableIds(cover, `pubrc-${g}-${v.id}-`))}</a>
    <div class="pub-row-main">
      <h3 class="pub-row-t"><a href="${titleHref}"${raw(rowTitle !== v.title ? html` aria-label="${rowTitle} (project “${v.title}”)"` : '')}>${rowTitle}</a></h3>
      ${raw(rowNote ? html`<p class="pub-row-s">${rowNote}</p>` : '')}
      <p class="pub-row-s">${sub}</p>
      ${raw(own ? html`<p class="pub-row-own">${raw(o.label ? chip(o.label, o.tone) : '')} ${raw(o.short && cap1(o.short).replace(/\.$/, '') !== String(o.label || '').replace(/\.$/, '') ? html`<span>${cap1(o.short).replace(/\.$/, '')}.</span>` : '')} <a href="${titleHref}&amp;show=take" aria-label="${went ? 'See what went out on your word' : 'See what goes out on your word'}: ${rowTitle}${rowTitle !== v.title ? ` (project “${v.title}”)` : ''}">${went ? 'See what went out on your word' : 'See what goes out on your word'}</a></p>` : '')}
      <ul class="pub-lines" aria-label="Where it goes">${lines.map(l => raw(lineHtml(doc, v, l, rowTitle)))}</ul>
    </div></li>`;
}
function lineHtml(doc, v, { p, j, st, cur }, rowTitle = outTitle(v)) {
  const t = j ? takeOf(v, j) : approvedTake(v);
  const take = j && !j.variantId ? 'Demo record: no take in Tubeline' : t ? `Take ${t.label}, version ${j ? j.version : t.version}${cur ? '' : ' (an earlier one)'}` : '';
  /* a sent YouTube job went out with its own title (he may have edited it on the review screen): said when it is not the row's
   * title. TikTok posts have no title, so none is named for them. */
  const sentAs = j && p === 'youtube' && !open(j) && j.status !== 'cancelled' && j.title && j.title !== rowTitle ? `Sent as “${j.title}”` : '';
  /* Wave 8: the brand account the line goes to, and why nothing may go there now (paused, or on his personal list) */
  const ja = typeof PUB.jobAccount === 'function' ? PUB.jobAccount(doc, { videoId: v.id, platform: p }) : null;
  const ab = cur && (!j || open(j)) && typeof PUB.accountBlock === 'function' ? PUB.accountBlock(j || { videoId: v.id, platform: p }, doc) : '';
  const meta = [ja?.account ? (BR.isPersonalClash(doc, ja.account) ? BR.accountLabel(doc, ja.account) : BR.shownHandle(doc, ja.account)) : '', take, sentAs, j?.auto ? 'Set up by Tubeline (automation)' : '', st.at].filter(Boolean).join(' · ');
  /* a copy that is not the version he approves now: its own line says it, with Keep it private; the line for the version he
   * approves points to it when it sits in another group */
  const stale = cur ? staleCopies(doc, v, p).filter(o => o !== j && lineState(doc, v, p, o).group !== st.group) : [];
  const mineStale = !cur && staleCopies(doc, v, p).includes(j);
  const left = j && !open(j) ? leftovers(doc, v, p).filter(x => x.job === j) : [];
  return html`<li class="pub-line" data-g="${st.group}" id="pub-line-${j ? j.id : `${v.id}-${p}`}">
    <span class="pub-line-p">${PLATFORM_NAMES[p]}</span>
    <span class="pub-line-st">${raw(chip(st.words, st.kind))}</span>
    ${raw(meta ? html`<span class="pub-line-meta">${meta}</span>` : '')}
    ${raw(st.need ? html`<span class="pub-line-need">${st.need}</span>` : '')}
    ${raw(ab && ab !== st.need ? html`<span class="pub-line-need">${ab}</span>` : '')}
    ${raw(mineStale ? html`<span class="pub-line-stale">${raw(staleHtml(doc, v, j, true))}</span>` : '')}
    ${raw(stale.length ? html`<span class="pub-line-old">${raw(stale.map(o => html`<span>${staleWords(doc, v, o).lead} It is listed under ${GROUPS.find(g => g[0] === lineState(doc, v, p, o).group)?.[1] || 'another group'}.</span>`).join(''))}</span>` : '')}
    ${raw(left.length ? html`<span class="pub-line-old pub-line-left">${raw(left.map(x => html`<span>${leftFull(x)}</span>`).join(''))}</span>` : '')}
    ${raw(st.next ? html`<a class="btn ${st.group === 'needs' || /^(Sign in|Reconnect)/.test(st.next.label) ? 'btn-primary' : 'btn-ghost'} btn-sm pub-line-go" href="${st.next.href}" aria-label="${st.next.label}: ${lineName(v, rowTitle, take, p)}">${st.next.label}</a>` : '')}
  </li>`;
}
/** A line's whole spoken name (R38: practice copies share a YouTube title, so "Review and send: <title>, YouTube Shorts" was said
 *  alike for three videos): the title, the project when it differs, the take and version, and the platform. */
function lineName(v, rowTitle, take, p) {
  /* the platform and the take first: they are what tells two lines of one video apart */
  return [PLATFORM_NAMES[p], String(take || '').replace(/^Take /, 'take '), `${rowTitle}${rowTitle !== v.title ? ` (project “${v.title}”)` : ''}`].filter(Boolean).join(', ');
}
/* ---------- copies that are not the version he approves now ---------- */
const STALE_STATES = ['scheduled', 'live', 'uploading', 'processing', 'uncertain'];
/** Jobs on one platform that are scheduled, being sent or out, for another take or version than the one approved now (or for any
 *  version, when nothing is approved now). A TikTok post he made from his phone counts once it is marked as posted. */
function staleCopies(doc, v, p) {
  const t = approvedTake(v);
  return jobsFor(doc, v.id, p).filter(o => STALE_STATES.includes(o.status) && o.variantId && (!t || o.variantId !== t.id || o.version !== t.version));
}
/** One such copy in plain words: "Version 1 is scheduled to go public on Tue, Dec 8, 5:00 PM; it is not the version you approve
 *  now. Keep it private, or leave it." (with a Keep it private button for a scheduled YouTube upload). */
function staleWords(doc, v, o) {
  const t = approvedTake(v), ot = takeOf(v, o), now = (v.variants || []).find(x => x.id === o.variantId);
  /* R38: always with its take: "Version 1 is scheduled" under take B's line read as take B's version 1 */
  const name = ot ? `Take ${ot.label}, version ${o.version}` : `Version ${o.version}`;
  const not = t ? 'it is not the version you have approved now' : now && now.version !== o.version ? `take ${now.label} is on version ${now.version} now, and no take is approved` : 'no take is approved now';
  const yt = o.platform === 'youtube';
  if (o.status === 'scheduled') return { lead: `${name} is scheduled to go public on ${when(o.publishAt, doc)}; ${not}.`, tail: yt ? 'Keep it private, or leave it.' : '' };
  if (o.status === 'live') return { lead: o.action === 'phone' ? `${name} was posted from your phone${o.doneAt ? ` (you marked it as posted ${when(o.doneAt, doc)})` : ''}; ${not}.` : `${name} has been public on ${SITE[o.platform]}${o.doneAt ? ` since ${when(o.doneAt, doc)}` : ''}; ${not}.`, tail: yt ? 'To take it down, use YouTube Studio: Tubeline does not change a video once it is out.' : 'To take it down, delete it in the TikTok app.' };
  return { lead: `${name} is being sent to ${SITE[o.platform]} now${o.action === 'schedule' && o.publishAt ? `, to go public on ${when(o.publishAt, doc)}` : ''}; ${not}.`, tail: yt && o.action === 'schedule' ? 'Once it is scheduled you can keep it private.' : '' };
}
function staleHtml(doc, v, o, inList = false) {
  const w = staleWords(doc, v, o), keep = o.platform === 'youtube' && o.status === 'scheduled';
  return html`<span class="pub-stale${inList ? ' pub-stale-c' : ''}">${raw(inList ? icon('alert') : '')}<span><strong>${w.lead}</strong>${w.tail ? ` ${w.tail}` : ''}${o.demo ? ' (demo)' : ''}</span>${raw(keep ? keepBtn(doc, o, 'Keep it private', jobFullName(doc, o)) : '')}</span>`;
}
/** A "Keep it private" button for a scheduled YouTube upload. While YouTube cannot be reached for it, it says so on the button
 *  (R34: it offered a promise the engine then refused); pressing it then explains, and offers the way to sign in. */
function keepBtn(doc, o, label, sr, cls = 'btn btn-ghost btn-sm') {
  const no = !!PUB.providerBlock(o, 'cancel', doc), cn = no ? connNow(doc, o) : null;
  /* the button names what fixes it: sign in, connect YouTube, or connect the channel it was set up for (R36: "sign in first"
   * while another channel was connected); a release time that has passed is said as that */
  const say = !no ? label : cn ? `${label}: ${cn.first}` : o.publishAt && !(Date.parse(o.publishAt) > Date.now()) ? `${label}: its release time has passed` : `${label}: not possible now`;
  /* R38: the whole name is the button's name (aria-label), so every tool and screen reader says which upload it is */
  return html`<button type="button" class="${cls}" data-keep="${o.id}"${raw(sr ? html` aria-label="${say}: ${sr}"` : '')}>${say}</button>`;
}
/** The automation summary (R36): drawn by shell.js autoStatusHtml from the engine's one answer (publish-demo.js
 *  automationStatus), the same block Settings and Overview show, with "Keep it private" on each YouTube release still to come. */
/* R39: ONE Automation block on the list (R37/R38 drew a summary line at the top and the whole card further down, so it was said
 * twice, and on a phone the line wrapped into an empty half-row). It sits at the top: its state and counts on one row, from the
 * same answer (automationStatus), and the whole card under a "Show details" button, so it never pushes what needs him below the
 * fold. It opens by itself only while automation is paused or stopped with uploads it still has (scheduled, or waiting for him);
 * once he opens or closes it, it stays as he left it for this visit. */
function autoHtml(doc) {
  const st = PUB.automationStatus(doc), w = st.waiting.length, sc = st.scheduled.length, sd = (st.sending || []).length;
  const bits = [w ? `${w} waiting for you` : '', sd ? `${sd} being sent` : '', sc ? `${sc} scheduled on YouTube` : ''].filter(Boolean).join(' · ');
  const on = S.autoOpen ?? (['paused', 'stopped'].includes(st.state) && (sc + w) > 0);
  /* x.label is the row's whole name (shell.js nameOf: project, YouTube title, take and version) */
  const keep = (x) => keepBtn(doc, (doc.publishJobs || []).find(o => o.id === x.jobId) || { id: x.jobId }, 'Keep it private', x.label || x.title);
  return html`<section class="card pub-auto${on ? ' is-open' : ''}" id="pub-auto" aria-labelledby="pub-auto-h">
    <div class="pub-auto-top"><h2 id="pub-auto-h">Automation</h2>${raw(chip(st.word, st.kind))}${raw(bits ? html`<span class="small pub-auto-bits">${bits}</span>` : '')}
      <button type="button" class="pub-linkbtn pub-auto-tog" id="pub-auto-tog" data-auto-tog="1" aria-expanded="${on ? 'true' : 'false'}" aria-controls="pub-auto-b">${on ? 'Hide details' : 'Show details'}<span class="sr-only"> of Automation: its rules, what it waits for and what is scheduled</span></button></div>
    <div class="pub-auto-b" id="pub-auto-b"${raw(on ? '' : ' hidden')}>${raw(autoStatusHtml(doc, { keep, k: 'pub-auto' }))}
      <a class="btn btn-ghost btn-sm" href="#/settings/automation">Open Settings › Automation</a></div></section>`;
}

/* ---------- the review screen ---------- */
/* ---------- R47: a planned experiment from Live, before he sends ----------
 * Publishing never said a word about it: Schedule on a Monday or Publish now on a Friday quietly defeated a weekend experiment. Now
 * the review screen, the release-time step, the side panel and every send dialog say it, from LE.sendNotes with the way he chose. */
function xpNotes(doc, v, j, p = j?.platform) {
  if (!v || !p) return [];
  /* a sent job: where the experiment stands now (no "what this choice does": the choice is made) */
  const o = !!j && open(j);
  /* R49: two experiments on one Short get no result (the engine's clashWords), so such a note is never "Fine" or "carries it" */
  try { return LE.sendNotes(doc, v.id, p, { action: o ? j.action || '' : '', publishAt: o ? j.publishAt || null : null }).map(n => n.kind !== 'warn' && xpClash(doc, n) ? { ...n, kind: 'warn' } : n); } catch (e) { console.warn('Live engine: sendNotes', e); return []; }
}
/** "Set its release time on a Saturday or Sunday (US Central (Chicago) time) to make the change.": the engine's how (howToMake,
 *  through experimentView) said where he is, on Publishing's own release-time step. '' when the change needs nothing more. */
function xpHowHere(doc, n) {
  const x = (doc.experiments || []).find(e => e.id === n.id); if (!x) return '';
  let how = ''; try { const w = LE.experimentView(doc, x); how = w.made?.state === 'made' ? '' : w.how || ''; } catch { how = ''; }   // R49: nothing to do once made
  return how.replace(/ when you send it on Publishing \(choose Schedule\)/, '').replace(/ in YouTube Studio(?= to make the change)/, '');
}
/** The planned experiments a send defeats (sendNotes verdict 'defeats'): the send dialog asks what happens to each. */
const xpDefeated = (ns) => ns.filter(n => n.verdict === 'defeats');
/** R49: the experiments on this Short that share it with this one (the Live engine's clashWords: "… also carries another experiment
 *  … One Short tests one change"). Said wherever a note is shortened to its title and his choice, so a clash is never dropped. */
function xpClash(doc, n) {
  if (n.clashWords != null) return String(n.clashWords || '');
  if (!n.clash?.length) return '';
  const x = (doc.experiments || []).find(e => e.id === n.id); if (!x) return '';
  try { return LE.experimentView(doc, x).clashWords || ''; } catch { return ''; }
}
/** "Planned experiment on this Short: <idea>." with what follows (his choice), then any clash. */
const xpLead = (doc, n, after = '') => `Planned experiment on this Short: ${n.title}.${after ? ` ${after}` : ''}${xpClash(doc, n) ? ` ${xpClash(doc, n)}` : ''}`;
/** R47: the planned experiment as one of the checks ("Look at this" while the choice does not carry it; never stops sending). */
function xpItems(doc, j) {
  if (!open(j)) return [];
  const v = (doc.videos || []).find(x => x.id === j.videoId);
  return xpNotes(doc, v, j).map(n => {
    /* R49: the release-time how is added only to a posting-time experiment (the step it is about). For anything else the engine's
     * own words (sendNotes: what is made, and what to do) already say it: a hook made in the approved take was said "Made … Send the
     * version that carries it" on the card and "Open it with a question in Studio … to make the change" in this check */
    const how = !n.time || n.verdict === 'carries' || n.status === 'cannot' || j.action !== 'schedule' ? '' : xpHowHere(doc, n);
    const more = n.verdict === 'defeats' ? ' When you send, you choose whether to keep it on this Short, move it to your next Short, or drop it.' : '';
    const cw = how && /^Pick a release time/.test(n.choiceWords) ? '' : n.choiceWords;
    const base = n.status === 'cannot' ? n.words : !cw ? (how ? xpLead(doc, n) : n.words) : xpLead(doc, n, cw);
    const msg = `${base}${how && !base.includes(how.replace(/\.$/, '')) ? ` ${how}` : ''}${more}`;
    return { id: ('xp-' + n.id).slice(0, 80), kind: 'platform', severity: n.kind === 'warn' ? SEVERITY.WARN : SEVERITY.INFO, resolved: false, canMarkFine: false, pseudo: true, xp: n, go: '', fix: '', message: msg };
  });
}
/** the suggestion button: "Schedule it for Sat, 12 Dec, 6:00 pm" (it chooses Schedule and fills the time; nothing is sent), with
 *  R48: where that time comes from, said under it. The engine (live-demo.js nextTimeFor) decides the time; when it says why
 *  (suggest.basis), that is said. Otherwise only facts on screen are said: it keeps the time of day he picked, or its hour is not
 *  from his numbers (it said "6:00 PM" beside Live's "Saturdays at 7 pm" with no word of where 6 PM came from). */
const hmIn = (at, zone) => { try { return new Intl.DateTimeFormat('en-US', { timeZone: zone || undefined, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(at)); } catch { return ''; } };
function xpSuggestBasis(doc, n, j) {
  const s = n?.suggest; if (!s) return '';
  if (s.basis) return String(s.basis);
  const z = tz(doc), mine = j?.publishAt && (j.action === 'schedule' || j.action === 'phone') ? hmIn(j.publishAt, z) : '';
  if (mine && mine === hmIn(s.at, z)) return 'Why this time: the next time that carries the planned change, at the same time of day as the release time you picked.';
  return 'Why this time: the next time that carries the planned change. Its hour is not from your numbers: RICHARD\'s estimated posting windows are under When to post on Live.';
}
function xpSuggestBtn(n, j, where, doc) {
  if (!n.suggest || !j) return '';
  const lab = j.action === 'schedule' ? `Use ${n.suggest.words}` : `Schedule it for ${n.suggest.words}`, k = `xp-time-${where}-${n.id}`, why = doc ? xpSuggestBasis(doc, n, j) : '';
  return html`<button type="button" class="btn btn-ghost btn-sm" data-act="xp-time" data-at="${n.suggest.at}" data-k="${k}"${raw(why ? ` aria-describedby="${esc(k)}-why"` : '')}>${lab}</button>`;
}
/** the line under the buttons that says where the suggested time comes from (the button above points to it) */
function xpSuggestWhy(n, j, where, doc) {
  const why = n?.suggest && j ? xpSuggestBasis(doc, n, j) : ''; if (!why) return '';
  return `<span class="xs faint pub-xp-basis" id="${esc(`xp-time-${where}-${n.id}`)}-why">${esc(why).replace(/When to post on Live\.$/, '<a href="#/live">When to post on Live</a>.')}</span>`;
}
/* R49: once it is sent, where each experiment stands now, in the words of its card on Live (live-demo.js experimentsFor →
 * experimentView: the same status chip and lines), never the before-sending words. The status page said "2 experiments from Live
 * are planned on this Short" and "Send the version that carries it" for a Short already out, with one Running and one Can't run. */
function xpStandHtml(doc, v, j) {
  let l = [];
  try { l = LE.experimentsFor(doc, v.id).filter(o => (o.x.platform || 'youtube') === j.platform && (LE.XP_GOING.includes(o.view.status) || o.view.status === 'cannot')); }
  catch (e) { console.warn('Live engine: experimentsFor', e); return ''; }
  if (!l.length) return '';
  const st = [...new Set(l.map(o => o.view.status))], n = l.length, one = n === 1;
  const is = { planned: 'planned', running: 'running', waiting: 'waiting for its age', cannot: 'can\'t run' }[st.length === 1 ? st[0] : ''] || '';
  const head = is === 'can\'t run' ? (one ? 'An experiment from Live can\'t run on this Short' : `${n} experiments from Live can't run on this Short`)
    : is === 'planned' ? (one ? 'An experiment from Live is planned on this Short' : `${n} experiments from Live are planned on this Short`)
    : is ? (one ? `An experiment from Live is ${is} on this Short` : `${n} experiments from Live are ${is} on this Short`)
    : `${n} experiments from Live on this Short`;
  return html`<section class="card pub-sec pub-xp" id="pub-xp" aria-labelledby="pub-xp-h" tabindex="-1"><h2 id="pub-xp-h">${head}</h2>
    ${raw(l.map(({ x, view: w }) => { const cant = w.status === 'cannot', warn = cant || !!w.clashWords;   // two on one Short: neither gets a result
      return html`<div class="note ${warn ? 'warn' : w.chip[1] === 'ok' ? 'ok' : 'info'}">${raw(icon(warn ? 'alert' : 'check'))}<div><p class="small pub-xp-t">${raw(chip(w.chip[0], w.chip[1]))} <strong>${w.title}</strong></p>
        ${raw(!cant && w.made?.words ? html`<p class="small">${w.made.words}</p>` : '')}${raw(w.words ? html`<p class="small">${w.words}</p>` : '')}
        ${raw(cant && w.canRetry ? html`<p class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="xp-next" data-id="${x.id}" data-k="xp-next-s-${x.id}">Try it on the next Short…<span class="sr-only">: ${w.title}</span></button><button type="button" class="btn btn-quiet btn-sm" data-act="xp-drop" data-id="${x.id}" data-k="xp-drop-s-${x.id}">Drop it…<span class="sr-only">: ${w.title}</span></button></p>` : '')}</div></div>`; }).join(''))}
    <p class="xs faint">RICHARD's reading of the ${j.demo ? 'demo ' : ''}numbers: an estimate, not a fact. <a href="#/live?xp=${encodeURIComponent(l[0].x.id)}">See it on Live</a></p></section>`;
}
function xpNoteHtml(doc, v, j, p = j?.platform) {
  if (j && !open(j)) return xpStandHtml(doc, v, j);
  const ns = xpNotes(doc, v, j, p); if (!ns.length) return '';
  const o = !!j && open(j); j = j || { action: '', demo: !!v.demo };
  /* the heading says what the engine's notes say of each (R49: a running one was counted as "planned") */
  const cant = ns.filter(n => n.status === 'cannot').length, plan = ns.filter(n => n.status === 'planned').length;
  const head = cant === ns.length ? (ns.length === 1 ? 'An experiment from Live can\'t run on this Short' : `${ns.length} experiments from Live can't run on this Short`)
    : plan === ns.length ? (ns.length === 1 ? 'An experiment from Live is planned on this Short' : `${ns.length} experiments from Live are planned on this Short`)
    : ns.length === 1 ? 'An experiment from Live on this Short' : `${ns.length} experiments from Live on this Short`;
  /* R49: once his choice decides a posting-time experiment (verdict), the card says that choice only, as the checks and the send
   * dialog do: it said "no time to go out is set yet … Set its release time" right above "This release time is on Saturday …" */
  return html`<section class="card pub-sec pub-xp" id="pub-xp" aria-labelledby="pub-xp-h" tabindex="-1"><h2 id="pub-xp-h">${head}</h2>
    ${raw(ns.map(n => html`<div class="note ${n.kind === 'ok' ? 'ok' : 'warn'}">${raw(icon(n.kind === 'ok' ? 'check' : 'alert'))}<div><p class="small">${n.verdict && n.status !== 'cannot' ? xpLead(doc, n) : n.words}</p>${raw(n.choiceWords ?html`<p class="small"><strong>${n.choiceWords}</strong></p>` : '')}
      ${raw(o && n.suggest && j.action !== 'schedule' ? html`<p class="row-flex">${raw(xpSuggestBtn(n, j, 'r', doc))}${raw(xpSuggestWhy(n, j, 'r', doc))}</p><p class="xs faint">A suggestion: it chooses Schedule and fills in the release time. Nothing is sent until you press the button to send it.</p>` : '')}
      ${raw(o && n.suggest && j.action === 'schedule' ? html`<p class="xs faint">A time that carries it is suggested under Release time.</p>` : '')}
      ${raw(!o && n.status === 'cannot' ? html`<p class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="xp-next" data-id="${n.id}" data-k="xp-next-s-${n.id}">Try it on the next Short…</button><button type="button" class="btn btn-quiet btn-sm" data-act="xp-drop" data-id="${n.id}" data-k="xp-drop-s-${n.id}">Drop it…</button></p>` : '')}</div></div>`).join(''))}
    <p class="xs faint">RICHARD's reading of the ${j.demo ? 'demo ' : ''}numbers: an estimate, not a fact. <a href="#/live?xp=${encodeURIComponent(ns[0].id)}">See it on Live</a></p></section>`;
}
/** The buttons under a planned experiment in the checks: the suggested time, its card on Live, and Drop it (asked first). */
function xpItemButtons(n, j, canFix, doc) {
  const sug = canFix && n.suggest ? xpSuggestBtn(n, j, 'c', doc) : '';
  const drop = canFix && n.status !== 'cannot' ? html`<button type="button" class="btn btn-quiet btn-sm" data-act="xp-drop" data-id="${n.id}" data-k="xp-drop-c-${n.id}">Drop the experiment…<span class="sr-only">: ${n.title}</span></button>` : '';
  return html`${raw(sug)}<a class="btn btn-ghost btn-sm" href="#/live?xp=${encodeURIComponent(n.id)}">See it on Live<span class="sr-only">: ${n.title}</span></a>${raw(drop)}${raw(sug ? xpSuggestWhy(n, j, 'c', doc) : '')}`;
}
/** the same, said inside a send dialog (no buttons: the dialog's own choice is the only one) */
function xpDialogHtml(doc, v, j) {
  const ns = xpNotes(doc, v, j); if (!ns.length) return '';
  return ns.map(n => html`<div class="note ${n.kind === 'ok' ? 'ok' : 'warn'} pub-dlg-xp">${raw(icon(n.kind === 'ok' ? 'check' : 'alert'))}<div><p>${n.choiceWords && n.status !== 'cannot' ? xpLead(doc, n) : n.words}</p>${raw(n.choiceWords ? html`<p><strong>${n.choiceWords}</strong></p>` : '')}${raw(n.verdict === 'defeats' && j.action === 'schedule' ? html`<p class="small">Until it goes public you could still change its release time in YouTube Studio.</p>` : '')}${raw(n.verdict === 'defeats' && n.suggest ? html`<p class="small">To keep the experiment on this Short, press Go back and ${j.action === 'schedule' ? 'pick a release time' : 'choose Schedule for a time'} like ${n.suggest.words}.</p>` : '')}
    ${raw(n.verdict === 'defeats' ? xpChoiceHtml(n, j) : '')}</div></div>`).join('');
}
/** R47: what happens to a planned experiment that this send defeats, chosen in the dialog before he sends (nothing changes until
 *  he presses the send button; Go back changes nothing): keep it on this Short, move it to his next Short, or drop it. */
const XP_CHOICES = ['keep', 'next', 'drop'];
function xpChoiceHtml(n, j) {
  const nm = `pub-xpc-${n.id}`, keepW = j.action === 'schedule' ? 'Live keeps it on this Short and says what to change in YouTube Studio.' : 'Live will show it as “Can\'t run”, with no result.';
  return html`<fieldset class="pub-dlg-xpc"><legend>If you send it like this, the experiment:</legend>
    <label><input type="radio" name="${nm}" value="keep" checked> <span><strong>Keep it on this Short.</strong> ${keepW}</span></label>
    <label><input type="radio" name="${nm}" value="next"> <span><strong>Move it to my next Short.</strong> The same idea, for the next Short you choose on Live; this one is dropped.</span></label>
    <label><input type="radio" name="${nm}" value="drop"> <span><strong>Drop it.</strong> It stays on Live as dropped, with no result.</span></label></fieldset>`;
}
/** The choices made in a send dialog (read when he presses send): [{id, choice}]. */
function xpChoicesOf(dlg, ns) {
  return xpDefeated(ns).map(n => { const r = dlg?.querySelector(`input[name="pub-xpc-${CSS.escape(n.id)}"]:checked`); return { id: n.id, choice: XP_CHOICES.includes(r?.value) ? r.value : 'keep' }; });
}
/** After the send went through: each experiment as he chose. Move uses the Live engine's own "Try it on the next Short" (tryOnNext)
 *  once the send has made the change impossible; a release time that YouTube Studio could still change is not "can't run" there,
 *  so it is moved here with the same fields tryOnNext copies. Returns the words for the toast ('' when nothing changed). */
function applyXpChoices(choices) {
  const store = S.ctx.store, A = store.ACTIONS, said = [];
  for (const { id, choice } of choices) {
    if (choice === 'keep') continue;
    const x = (store.get().experiments || []).find(e => e.id === id); if (!x || x.status === 'dropped' || x.status === 'done') continue;
    if (choice === 'drop') { const w = A.updateExperiment(id, { status: 'dropped' }, 'owner'); said.push(w ? `The experiment was not dropped: ${w}` : 'The experiment is dropped.'); continue; }
    let r = null; try { r = LE.tryOnNext(store, id); } catch (e) { console.warn('Live engine: tryOnNext', e); r = null; }
    if (!r || (!r.id && /can't run/.test(r.why || ''))) {
      const nid = A.createExperiment({ hypothesis: LE.ideaWords(x.hypothesis), change: { field: x.change?.field, from: '', to: x.change?.to || '' }, metric: x.metric, age: x.age, platform: x.platform,
        videoId: null, createdFrom: { videoId: x.createdFrom?.videoId || '', driverId: x.createdFrom?.driverId || '' }, baseline: { ...(x.baseline || {}) }, demo: x.demo }, 'owner');
      if (nid) A.updateExperiment(id, { status: 'dropped' }, 'owner');
      r = { id: nid || '', why: nid ? '' : 'The experiment was not created.' };
    }
    said.push(r.id ? 'The experiment is moved to your next Short (pick it on Live); the one for this Short is dropped.' : `The experiment was not moved: ${r.why}`);
  }
  return said.join(' ');
}
function detailRegions(doc, v, p) {
  /* R37: the job the address names ("&job=", an earlier upload opened from the list or the history), else the current one */
  const out = new Map(), t = approvedTake(v), j = shownJob(doc, v, p), plats = platformsFor(doc, v), info = p === 'tiktok' ? creatorInfo(doc) : null;
  const jt = j ? takeOf(v, j) || t : t;
  out.set('head', headHtml(doc, v, p, plats));
  out.set('take', takeHtml(doc, v, jt, j));
  if (!plats.includes(p)) {
    out.set('main-note', html`<section class="card"><p><strong>${PLATFORM_NAMES[p]} is not one of the places this video goes.</strong> Your answer to “Where you post and how long” is “${answerWords(doc)}”.</p><div class="row-flex"><a class="btn btn-ghost btn-sm" href="#/settings/answers">Change your answer in Settings</a>${raw(plats[0] ? html`<a class="btn btn-ghost btn-sm" href="#/publishing/${v.id}?p=${plats[0]}">Open ${PLATFORM_NAMES[plats[0]]}</a>` : '')}</div></section>`);
    return out;
  }
  out.set('account', accountHtml(doc, v, p, j, info));
  out.set('conn', connBannerHtml(doc, v, p, j));
  if (!j) {
    const takes = (v.variants || []).length;
    out.set('main-note', !t ? html`<section class="card"><p><strong>${v.stage === 'published' && !takes ? (v.demo ? `No ${SITE[p]} record in the demo.` : 'No record of a post.') : takes ? 'No take is approved now.' : 'No take is approved yet.'}</strong> ${v.stage === 'published' && !takes ? 'This demo video has no takes in Tubeline, so there is nothing to review or send here.' : takes ? `${unapprovedWords(doc, v)}Nothing is sent to ${SITE[p]} until you approve a take again in Studio.` : 'Approve a take in Studio first; then it can be reviewed and sent here.'}</p><a class="btn btn-ghost btn-sm" href="#/studio/${v.id}">Open in Studio</a></section>`
      : startHtml(doc, v, p, t));
    if (t) out.set('xp', xpNoteHtml(doc, v, null, p));
  } else if (open(j)) {
    const autoNote = autoNoteHtml(doc, v, j);
    const cn = copiesNoteHtml(doc, v, p, j), pb = phoneBackHtml(doc, v, j);
    if (cn || autoNote || pb) out.set('main-note', pb + autoNote + cn);
    out.set('xp', xpNoteHtml(doc, v, j));
    for (const [k, h] of formRegions(doc, v, jt, j, info)) out.set(k, h);
    out.set('checks', checksHtml(doc, v, j));
    out.set('flowpre', html`<div class="pub-flow-only"><p class="pub-preflight">${PREFLIGHT}</p><button type="button" class="btn btn-quiet btn-sm" data-act="remove">Remove this job</button></div>`);
  } else {
    const nw = newerHtml(doc, v, j); if (nw) out.set('main-note', nw);
    /* R47: where a planned experiment stands once it is sent (the status page said nothing) */
    out.set('xp', xpNoteHtml(doc, v, j));
    out.set('status', statusHtml(doc, v, j));
    if (j.status === 'phone' || (j.action === 'phone' && j.status === 'live')) out.set('phone', phoneHtml(doc, v, jt, j, info));
    out.set('sent', sentHtml(doc, v, jt, j, info));
  }
  out.set('try', tryHtml(doc, j));
  out.set('hist', histHtml(doc, v, p, j));
  out.set('act', actHtml(doc, v, jt, j, info));
  return out;
}
/** R40: an approved take with no review on this platform yet: nothing is set up until he presses Start the review (opening the
 *  screen changes nothing). On YouTube, automation's plan for it is said first, in its own words (automationPlanFor). */
function startHtml(doc, v, p, t) {
  let plan = null; if (p === 'youtube') { try { plan = PUB.automationPlanFor(doc, v.id); } catch { plan = null; } }
  const planW = plan && plan.code !== 'none' && plan.code !== 'off' && plan.words ? plan.words : '';
  return html`<section class="card pub-start" aria-labelledby="pub-start-h"><h2 class="h3" id="pub-start-h">Not set up yet</h2>
    <p>Take ${t.label}, version ${t.version} is approved. Its ${PLATFORM_NAMES[p]} review is not set up yet, and nothing is sent until you review it and confirm.</p>
    ${raw(planW ? html`<p class="small">${zoneFix(planW, doc)}</p>` : '')}
    <p class="row-flex"><button type="button" class="btn btn-primary" data-act="stage">Start the ${PLATFORM_NAMES[p]} review<span class="sr-only"> of take ${t.label}, version ${t.version}</span></button></p></section>`;
}
/** A persistent banner while YouTube (or TikTok) cannot be reached for this job (R34: a sign-in that expired showed only in the
 *  top bar and a passing toast, and "Keep it private" promised what the engine then refused). It says what it stops, in the
 *  engine's own words, and goes to Settings › Connections. '' when nothing is wrong. */
function connBannerHtml(doc, v, p, j) {
  const c = doc.connections?.[p] || {}, P = SITE[p], cn = connNow(doc, j || { platform: p });
  /* connected, but the channel is not confirmed: the same banner as the list and Overview, while anything is still to send */
  if (!cn) return p === 'youtube' && (!j || open(j)) ? confirmBannerHtml(doc) : '';
  let body = '';
  if (!j || open(j)) {
    if (p === 'tiktok') return html`<div class="note pub-conn">${raw(icon('info'))}<div class="pub-conn-b"><p><strong>${cn.head}</strong> Posting from your phone still works${cn.other && j?.account ? `: post it to ${j.account}` : ''}. Posting privately through TikTok needs you to ${c.status === CONN.OK ? 'connect the right account' : 'sign in again'}.${simNote(doc, p)}</p><p class="row-flex"><a class="btn btn-ghost btn-sm" href="#/settings/connections">${cn.label}</a>${raw(simBtn(doc, p, j?.id))}</p></div></div>`;
    body = `${cn.head} Nothing can be sent to YouTube until you ${cn.fix}${cn.other && ytConfirmed(doc) ? `, or set this one up for ${c.account} (under “Where it goes”)` : ''}. Your answers here are kept.`;
  } else if (j.action === 'phone') return '';
  else body = connStops(doc, j) || `${cn.head} Nothing on this screen needs ${P} now; ${cn.fix} before your next upload.`;
  return html`<div class="note warn pub-conn" role="status">${raw(icon('alert'))}<div class="pub-conn-b"><p><strong>${P} needs you.</strong> ${body}${simNote(doc, p)}</p><p class="row-flex"><a class="btn btn-primary btn-sm" href="#/settings/connections">${cn.label}<span class="sr-only"> in Settings, Connections</span></a>${raw(simBtn(doc, p, j?.id))}</p></div></div>`;
}
/* R37: a connection problem tried from "Try a problem (demo)" says so where the problem shows, with its Put it back beside it.
 * R44: only the problems on this platform's connection now (the engine's connProblems: a real reconnect ends them), each named,
 * each with its own Put it back that undoes only that one. */
const simOn = (doc, p) => PUB.connProblems(doc, p);
const simNote = (doc, p) => { const on = simOn(doc, p); return on.length ? ` ${on.length === 1 ? 'This is the simulated problem' : 'These are the simulated problems'} you tried (demo): ${andList(on.map(x => `“${PUB.problemName(x.key, p)}”`))}.` : ''; };
const simBtn = (doc, p, jobId = '') => simOn(doc, p).map(x => html`<button type="button" class="btn btn-ghost btn-sm" data-act="put-back" data-job="${x.jobId || jobId}" data-p="${p}" data-which="${x.key}">Put it back: ${PUB.problemName(x.key, p)} (demo)</button>`).join('');
/** Why no take is approved now, from the activity list (store.js writes it when a change takes an approval back), or ''. */
function unapprovedWords(doc, v) {
  const e = [...(doc.audit || [])].reverse().find(x => x.target === v.id && /^studio\.(unapprove|approve)/.test(x.action || ''));
  return e && e.action === 'studio.unapprove' && e.detail ? `${String(e.detail).replace(/[.\s]+$/, '')}. ` : '';
}
/** Before sending again: every earlier copy already on this platform (or on its way), and for each one that is not the version
 *  approved now, the plain sentence with what he can do. "See the earlier one" opens the history below. */
function copiesNoteHtml(doc, v, p, j) {
  const went = olderJobs(doc, v, p, j).filter(o => ['live', 'private_done', 'scheduled', 'phone', 'uploading', 'processing', 'uncertain'].includes(o.status));
  /* copies YouTube could not process are on the channel too (R34: they were never listed), this job's earlier versions included */
  const left = leftovers(doc, v, p);
  if (!went.length && !left.length) return '';
  const stale = staleCopies(doc, v, p).filter(o => o !== j), hist = olderJobs(doc, v, p, j).length;
  /* R38: each earlier copy said once (a copy that is not the version approved now, in its own words), then once what sending
   * again does */
  const plain = went.filter(o => !stale.includes(o));
  return html`<div class="note warn pub-copies">${raw(icon('info'))}<div class="pub-copies-b">${raw(plain.length ? html`<p><strong>${andList(plain.map(o => `${verOf(v, o, j)}: ${lineState(doc, v, p, o).words}`))}.</strong></p>` : '')}
    ${raw(stale.map(o => html`<p>${raw(staleHtml(doc, v, o))}</p>`).join(''))}
    ${raw(left.map(x => html`<p>${leftFull(x)}</p>`).join(''))}
    ${raw(went.length ? html`<p>Sending this one too puts another copy on ${SITE[p]}. ${p === 'youtube' ? 'To replace an earlier one, remove it in YouTube Studio.' : 'To replace an earlier one, delete it in the TikTok app.'}</p>` : '')}
    ${raw(hist ? html`<p><button type="button" class="pub-linkbtn" data-hist="1">See the earlier ${hist === 1 ? 'one' : 'ones'}</button></p>` : '')}</div></div>`;
}
/** On the status of a sent job: the take has moved on since (a newer version, or another take approved). That version is in
 *  Studio, not on the platform; this screen keeps showing what was sent. */
function newerHtml(doc, v, j) {
  const ot = takeOf(v, j), ap = approvedTake(v); if (!ot || j.status === 'cancelled') return '';
  const moved = ot.version !== j.version, other = ap && ap.id !== j.variantId;
  if (!moved && !other) return '';
  const nt = other ? ap : ot, cv = String(nt.thumbnail?.text || '').trim();
  const state = ap && ap.id === nt.id ? 'approved' : 'not approved';
  const stale = staleCopies(doc, v, j.platform).includes(j) ? staleHtml(doc, v, j) : '';
  /* R37: opened from an earlier line, the screen for the version approved now is one link away (its own address) */
  const cur = currentJob(doc, v, j.platform), ct = cur && cur !== j ? takeOf(v, cur) : null, sentNow = !!ct && ct.id === nt.id && Number(cur.version) === Number(nt.version) && !open(cur) && cur.status !== 'cancelled';
  const curA = ct ? html`<a href="${jobHref(doc, v, cur)}">${open(cur) ? `Open the ${PLATFORM_NAMES[j.platform]} review of take ${ct.label}, version ${cur.version}` : `See the status of take ${ct.label}, version ${cur.version}`}</a>` : '';
  return html`<div class="note warn pub-copies">${raw(icon('info'))}<div class="pub-copies-b"><p><strong>${sentNow ? `Take ${nt.label}, version ${nt.version} (it runs ${Math.round(takeSec(nt))} s${cv ? `, cover “${cv}”` : ''}), is in Studio now (${state}), and has its own ${PLATFORM_NAMES[j.platform]} upload.` : `Not sent: take ${nt.label}, version ${nt.version} (it runs ${Math.round(takeSec(nt))} s${cv ? `, cover “${cv}”` : ''}), is in Studio now (${state}).`}</strong> ${sentNow ? '' : `It is not on ${SITE[j.platform]}. `}This screen shows take ${ot.label}, version ${j.version}, the one ${j.action === 'phone' ? 'you made ready to post from your phone' : 'that was sent'}.</p>
    ${raw(stale)}<p class="row-flex">${raw(curA)}<a href="#/studio/${v.id}?take=${nt.id}">Open take ${nt.label} in Studio</a></p></div></div>`;
}
/** R40: a post that was ready for his phone went back to its review when its take changed (the engine's line "No longer ready for
 *  your phone: Do not post version N from your phone …"). If he had already posted it from the TikTok app, nothing here can record
 *  that now: Mark as posted is only there while a post is ready for his phone (store.markPhonePosted). Said, with what he can do.
 *  Lead request: a store action to record a phone post for a review the engine sent back. */
function phoneBackHtml(doc, v, j) {
  if (!j || !open(j) || j.platform !== 'tiktok') return '';
  const log = j.log || [], at = log.findLastIndex(x => /^No longer ready for your phone: /.test(String(x?.text || ''))); if (at < 0) return '';
  if (log.slice(at + 1).some(x => /^Ready for you to post from your phone\./.test(String(x?.text || '')))) return '';
  const ver = (/Do not post version (\d+) from your phone/.exec(String(log[at].text)) || [])[1] || '';
  const re = log.slice(at + 1).map(x => /^Set up again for take .+?, version \d+ \(was (take .+?, version \d+)\)/.exec(String(x?.text || ''))).find(Boolean);
  const name = re ? re[1] : (() => { const t = takeOf(v, j); return t ? `take ${t.label}, version ${ver || j.version}` : `version ${ver || j.version}`; })();
  return html`<div class="note warn pub-phone-back" id="pub-phone-back">${raw(icon('alert'))}<div><p><strong>Already posted ${name} from your phone, before the take changed?</strong> Tubeline cannot mark it as posted now: Mark as posted is only there while a post is ready for your phone, and this one went back to its review. If it is on TikTok and you do not want it there, delete it in the TikTok app. Tubeline sent nothing to TikTok.</p></div></div>`;
}
/** An open YouTube job and automation (R36): the plan's own words (publish-demo.js automationPlanFor), the same sentence the side
 *  panel, Studio, Overview and Settings show. Never a reason of its own. */
function autoNoteHtml(doc, v, j) {
  if (!j || !open(j) || j.platform !== 'youtube') return '';
  /* R38: the bold lead is the plan's own (only when automation does not send it): never above words that say it picks it up */
  if (!j.auto) { const w = autoLeavesWords(doc, v, j), lead = w ? PUB.automationPlanFor(doc, v.id).lead : ''; return w ? html`<div class="note" id="pub-auto-note" tabindex="-1">${raw(icon('info'))}<span>${raw(lead ? html`<strong>${lead}</strong> ` : '')}${w}</span></div>` : ''; }
  const w = autoNextWords(doc, v, j); if (!w) return '';
  const p = PUB.automationPlanFor(doc, v.id);
  /* R37: what happens once he answers is the plan's own (confirmNote is '' unless automation itself would then send it; with the
   * "Ask me first" rule on it never is), so this note never promises a send the rule will not make */
  const hold = p.jobId === j.id && p.confirmNote ? ` ${p.confirmNote}` : '';
  return html`<div class="note" id="pub-auto-note" tabindex="-1">${raw(icon('info'))}<span><strong>Set up by Tubeline (automation), after you approved the take.</strong> ${w}${hold}${/yourself/.test(w) ? '' : ' You can also send it yourself.'}</span></div>`;
}
function headHtml(doc, v, p, plats) {
  const tabs = plats.map(q => { const j = currentJob(doc, v, q), st = lineState(doc, v, q, j);
    /* R34: "Not sent yet" while version 1 was still scheduled: an earlier version out or on its way is said on the tab too */
    const ol = olderJobs(doc, v, q, j).filter(o => ['scheduled', 'uploading', 'processing', 'uncertain', 'live', 'private_done', 'phone'].includes(o.status));
    /* R39: the link's whole name said once (the accessibility tree gave these links no name) */
    const olW = ol.map(o => `${verOf(v, o, j)}: ${lineState(doc, v, q, o).words}`).join(' · ');
    return html`<a class="pub-tab" href="#/publishing/${v.id}?p=${q}"${raw(q === p ? ' aria-current="page"' : '')} aria-label="${[`${PLATFORM_NAMES[q]}: ${st.words}`, olW].filter(Boolean).join('. ')}"><span class="pub-tab-n">${PLATFORM_NAMES[q]}</span>${raw(chip(st.words, st.kind))}${raw(olW ? html`<span class="pub-tab-o">${olW}</span>` : '')}</a>`; });
  return html`<div class="pub-head">
    <a class="pub-back" href="#/publishing"><span aria-hidden="true">‹</span> All of Publishing</a>
    ${raw(headMain(doc, v, p))}
    ${raw(plats.length > 1 ? html`<nav class="pub-tabs" aria-label="Platform">${tabs.map(raw)}</nav>` : '')}</div>`;
}
/** The page heading: the title that went out for a sent job (he may have edited it here), else the approved take's title; and the
 *  platform with the take's length (the video's own line names every platform it is booked on, which read wrongly on a tab). */
function headMain(doc, v, p) {
  const j = shownJob(doc, v, p), sent = j && !open(j) && !(j.status === 'cancelled' && approvedTake(v));
  const jt = j ? takeOf(v, j) : approvedTake(v);
  /* YouTube: the title that went out, or the one on this screen now (R34: the header kept the take's title after he edited it).
   * TikTok has no title, so the header is the take's title and no "title" is named for it. */
  const yt = p === 'youtube', jtitle = yt && j && j.status !== 'cancelled' && String(j.title || '').trim() ? j.title : '';
  /* R40: the length of the version this screen is about, by the take card's rule (lengthOf): "take A runs 49 s" stood in the header
   * while the card's Length row said "Not known for version 1" */
  const len = jt ? lengthOf(jt, j) : '';
  /* R39: TikTok posts carry a caption, not a title: its screen is headed by the project's name, never "Title of take A" (the
   * YouTube title) */
  if (!yt) {
    return html`<div class="page-head"><div><div class="eyebrow">${sent ? 'Status' : 'Review and send'} · ${PLATFORM_NAMES[p]}</div><h1 id="pub-h1" tabindex="-1">${v.title}</h1>
      <p class="muted">The project's name. A TikTok post has no title: viewers read its caption.</p><p class="muted">${[`${PLATFORM_NAMES[p]}, vertical 9:16`, len, `times in ${zoneWords(doc)}`].filter(Boolean).join(' · ')}</p></div>${raw(v.demo || doc.mode === 'demo' ? demoBadge() : '')}</div>`;
  }
  const h1 = jtitle && (sent || open(j)) ? jtitle : outTitle(v);
  /* R38: an open review names the title of the take it was set up for, never the video's own (with no take approved, outTitle is
   * the project's name, so the header said take B's own title was the project's). Approved or not is said as it is. */
  const own = String(jt?.title || '').trim(), apr = !!jt && approvedTake(v)?.id === jt.id;
  const note = jtitle && sent ? (j.title !== v.title ? `The title sent with take ${jt?.label || ''}, version ${j.version} · project “${v.title}”` : '')
    : jtitle && open(j) && jt ? (own && j.title !== own ? `The title on this screen · take ${jt.label}'s own title${Number(jt.version) !== Number(j.version) ? ` (at version ${jt.version}, in Studio now)` : ''} is “${own}” · project “${v.title}”`
      : j.title !== v.title ? `Title of take ${jt.label}${apr ? ', the approved take' : `, version ${j.version} (not approved now)`} · project “${v.title}”` : '')
    : outTitleNote(v);
  return html`<div class="page-head"><div><div class="eyebrow">${sent ? 'Status' : 'Review and send'} · ${PLATFORM_NAMES[p]}</div><h1 id="pub-h1" tabindex="-1">${h1}</h1>
      ${raw(note ? html`<p class="muted">${note}</p>` : '')}<p class="muted">${[`${PLATFORM_NAMES[p]}, vertical 9:16`, len, `times in ${zoneWords(doc)}`].filter(Boolean).join(' · ')}</p></div>${raw(v.demo || doc.mode === 'demo' ? demoBadge() : '')}</div>`;
}
/** The header's length words for take t as job j has it: "take A runs 49 s" while the version is the take's own or kept the same
 *  cut since (Studio's rule, keptSince); otherwise "take A, version 1: length not known (the cut has changed since)". */
function lengthOf(t, j) {
  const ver = j ? Number(j.version) : Number(t.version);
  if (ver === Number(t.version) || keptSince(t, ver)) return `take ${t.label} runs ${Math.round(takeSec(t))} s`;
  return `take ${t.label}, version ${ver}: length not known (the cut has changed since)`;
}
/* ---------- the cover a take had at an earlier version ----------
 * A job keeps the title and description it sent, but not the cover text (contracts.js publishJob has no field for it). The take's
 * version history says which versions changed the cover text ("Changed cover text", or "thumbnail" in older records), so: if no
 * later version changed it, the cover then is the cover now; if no version up to that one changed it, it is the example script's
 * own cover (production-demo.js buildTakes copies it); otherwise Tubeline cannot know, and says so. */
const COVER_FIELDS = ['cover text', 'thumbnail', 'cover'];
function coverChangedIn(t, k) {
  const hs = (t?.history || []).filter(h => h.version === k);
  if (!hs.length) return true;     // no record of what version k changed: assume it could have changed the cover
  return hs.some(h => String(h.what || '').split(/;\s*/).some(part => { const m = /^Changed (.+)$/.exec(part.trim()); return !!m && m[1].split(/,\s*/).some(x => COVER_FIELDS.includes(x)); }));
}
/** {thumbnail, now (the same as the take has now)} for take t at version `ver`, or null when Tubeline cannot know it. */
function coverAt(v, t, ver) {
  const n = Number(ver) || 0; if (!t) return null;
  if (!n || n >= t.version) return { thumbnail: t.thumbnail, now: true };
  let later = false; for (let k = n + 1; k <= t.version; k++) if (coverChangedIn(t, k)) { later = true; break; }
  if (!later) return { thumbnail: t.thumbnail, now: true };
  let earlier = false; for (let k = 2; k <= n; k++) if (coverChangedIn(t, k)) { earlier = true; break; }
  const sd = earlier ? null : PD.seedFor(v), st = sd ? (sd.takes || []).slice(0, 3).find((x, i) => (x.label || 'ABC'[i]) === t.label) : null;
  return st?.thumbnail ? { thumbnail: { ...t.thumbnail, ...st.thumbnail }, now: false } : null;
}
/** What a SENT job went out with: the take and version, its title, the cover at that version, and the newer version kept apart. */
function sentTakeHtml(doc, v, t, j) {
  const phone = j.action === 'phone', yt = j.platform === 'youtube', moved = t && t.version !== j.version;
  const cv = yt ? coverAt(v, t, j.version) : null, cText = cv ? String(cv.thumbnail?.text || '').trim() : '';
  const head = phone ? (j.status === 'live' ? 'What you posted from your phone' : 'What you post from your phone') : 'What was sent';
  let cover;
  if (yt) cover = cv ? html`<figure class="pub-cover"><span class="thumb cover">${raw(stableIds(quietSvg(thumbnailSvg({ ...t, thumbnail: cv.thumbnail })), `pubst-${t.id}-${j.version}-`))}</span><figcaption class="xs faint">Cover of take ${t.label}, version ${j.version}${cText ? `: “${cText}”` : ''}, drawn by Tubeline for the demo${j.coverSet ? '' : '. Not applied yet: YouTube takes it after processing'}</figcaption></figure>`
    : html`<figure class="pub-cover"><span class="thumb thumb-empty cover"><span>Not kept</span></span><figcaption class="xs faint">Tubeline did not keep a copy of version ${j.version}'s cover text, and take ${t?.label || ''} has changed it since, so it cannot show it here.</figcaption></figure>`;
  else { const ms = Number(j.tiktok?.coverMs) || 0, fr = t ? frameSvg(t, ms) : { svg: '' };
    cover = html`<figure class="pub-cover">${raw(fr.svg ? html`<span class="thumb cover">${raw(stableIds(quietSvg(fr.svg), `pubsf-${j.id}-`))}</span>` : html`<span class="thumb thumb-empty cover"><span>No picture</span></span>`)}<figcaption class="xs faint">The frame at ${formatTime(ms / 1000)}${moved ? `, drawn from version ${t.version} (the take now); version ${j.version}'s picture there may differ` : ''}, drawn by Tubeline</figcaption></figure>`; }
  const verW = `Take ${t?.label || ''}, version ${j.version}${moved ? ` (take ${t.label} is on version ${t.version} in Studio now, and that version was not ${phone ? 'made ready for your phone' : 'sent'})` : ''}`;
  /* the length of what was sent: the take's own only while every later version kept the same cut (Studio's rule, keptSince);
   * otherwise Tubeline did not keep it, and the newer version's length is said in the note about it, not here (R36) */
  const lenW = !moved || keptSince(t, j.version) ? lengthWords(t) : '';
  return html`<section class="card pub-sec pub-take" id="pub-take" aria-labelledby="pub-take-h"><h2 id="pub-take-h" tabindex="-1">${head}</h2>
    <div class="pub-take-b">${raw(cover)}
      <div class="stack">
        <dl class="kv"><dt>Take</dt><dd>${verW}</dd>${raw(yt ? html`<dt>Title</dt><dd>${j.title || '—'}</dd>` : '')}${raw(lenW ? html`<dt>Length</dt><dd>${lenW}</dd>` : '')}<dt>Shape</dt><dd>Vertical, 9:16</dd></dl>
        <div class="row-flex"><a class="btn btn-ghost btn-sm" href="#/studio/${v.id}?take=${t.id}">${moved ? `Open take ${t.label} in Studio (version ${t.version})` : 'Watch it in Studio'}</a></div>
      </div></div></section>`;
}
function takeHtml(doc, v, t, j) {
  if (j && t && !open(j) && j.status !== 'cancelled' && j.variantId === t.id) return sentTakeHtml(doc, v, t, j);
  if (!t) { const takes = (v.variants || []).length;
    return html`<section class="card pub-sec pub-take" id="pub-take" aria-labelledby="pub-take-h"><h2 id="pub-take-h">The video</h2>
    <div class="pub-take-b"><figure class="pub-cover">${raw(stableIds(videoCover(v), `pubtc-${v.id}-`))}<figcaption class="xs faint">${coverWords(v)}</figcaption></figure>
    <div class="stack"><p>${takes ? `It has ${plural(takes, 'take', 'takes')} in Studio, and none is approved now. ${unapprovedWords(doc, v)}` : v.demo ? 'A demo record: this video has no takes in Tubeline, so there is no cut to watch here.' : 'No take is approved yet.'}</p>${raw(takes ? html`<div class="row-flex"><a class="btn btn-ghost btn-sm" href="#/studio/${v.id}">Open in Studio</a></div>` : '')}</div></div></section>`; }
  const isAp = approvedTake(v)?.id === t.id, ver = j ? j.version : t.version, old = !!j && Number(j.version) !== Number(t.version);
  /* R38: "approved" only for the take AND version approved now: an open review for take B, version 1 after take B moved to version
   * 2 (approval taken back) is not "the approved take", and what goes out on his word belongs to the version approved now */
  const tt = j?.platform === 'tiktok' || (!j && S.p === 'tiktok');
  const approved = isAp && !old, needs = approved ? approvedNeeds(v, tt ? 'tiktok' : 'youtube') : [];
  const own = approved ? (tt ? ownHtmlTikTok(doc, v) : titleOwnHtml(v, 'small', doc, { links: true, level: 3 })) : '', watch = approved ? watchLines(doc, v, t) : [];
  /* TikTok's cover is a frame of the video (R34: this card showed the YouTube cover beside "TikTok uses a frame") */
  const ms = tt ? Math.min(Math.round(takeSec(t) * 1000), Number(S.drafts.coverMs ?? j?.tiktok?.coverMs) || 0) : 0, fr = tt ? frameSvg(t, ms) : null;
  /* the cover of the version this review is for (R38: version 2's cover sat beside "Take B, version 1", labelled "Placeholder") */
  const cv = !tt ? coverAt(v, t, ver) : null, cText = cv ? String(cv.thumbnail?.text || '').trim() : '';
  const coverFig = tt ? html`<figure class="pub-cover">${raw(fr.svg ? html`<span class="thumb cover">${raw(stableIds(quietSvg(fr.svg), `pubtf-${t.id}-`))}</span>` : html`<span class="thumb thumb-empty cover"><span>No picture</span></span>`)}<figcaption class="xs faint">TikTok's cover: the frame at ${formatTime(ms / 1000)}${old ? `, drawn from version ${t.version} (the take now); version ${ver}'s picture there may differ` : ''}, drawn by Tubeline. The cover Tubeline drew for YouTube is not used on TikTok.</figcaption></figure>`
    : approved ? html`<figure class="pub-cover"><span class="thumb cover">${raw(stableIds(quietSvg(thumbnailSvg(t)), `pubtk-${t.id}-`))}</span><figcaption class="xs faint">${coverWords(v)}</figcaption></figure>`
    : cv ? html`<figure class="pub-cover"><span class="thumb cover">${raw(stableIds(quietSvg(thumbnailSvg({ ...t, thumbnail: cv.thumbnail })), `pubtk-${t.id}-${ver}-`))}</span><figcaption class="xs faint">Cover of take ${t.label}, version ${ver}${cText ? `: “${cText}”` : ''}, drawn by Tubeline for the demo${isAp ? '' : '. Not approved now'}</figcaption></figure>`
    : html`<figure class="pub-cover"><span class="thumb thumb-empty cover"><span>Not kept</span></span><figcaption class="xs faint">Tubeline did not keep a copy of version ${ver}'s cover text, and take ${t.label} has changed it since, so it cannot show it here.</figcaption></figure>`;
  /* the length of the version this review is for: the take's own only while the cut is the same (Studio's rule, keptSince) */
  const lenW = !old || keptSince(t, ver) ? lengthWords(t) : `Not known for version ${ver}: take ${t.label}'s cut has changed since (it is on version ${t.version} now)`;
  const state = approved ? `, approved by you${v.approvedAt ? ` ${relTime(v.approvedAt, doc)}` : ''}` : isAp ? ` (take ${t.label} is approved at version ${t.version} now, not version ${ver})` : old ? ` (take ${t.label} is on version ${t.version} now, and no version of it is approved)` : ', not approved now';
  const head = approved ? 'The approved take' : j && open(j) ? 'The take this review was set up for' : `Take ${t.label}`;
  return html`<section class="card pub-sec pub-take" id="pub-take" aria-labelledby="pub-take-h"><h2 id="pub-take-h" tabindex="-1">${head}</h2>
    <div class="pub-take-b">
      ${raw(coverFig)}
      <div class="stack">
        <dl class="kv"><dt>Take</dt><dd>Take ${t.label}, version ${ver}${state}</dd>
          <dt>Length</dt><dd>${lenW}</dd><dt>Shape</dt><dd>Vertical, 9:16</dd></dl>
        <div class="row-flex"><a class="btn btn-ghost btn-sm" href="#/studio/${v.id}?take=${t.id}">${old ? `Open take ${t.label} in Studio (version ${t.version})` : 'Watch it in Studio'}</a></div>
        ${raw(watch.length ? html`<p class="pub-watch small">${watch.join(' ')}</p>` : '')}
        ${raw(own ? html`<div class="pub-own"><h3 class="pub-own-h">What goes out on your word</h3>${raw(own)}</div>` : '')}
        ${raw(needs.length ? html`<div class="note warn">${raw(icon('alert'))}<div><strong>Take ${t.label} is approved, but ${needs.length === 1 ? 'a final check needs' : needs.length + ' final checks need'} you in Studio.</strong> Until you decide, nothing is sent.
          <ul class="pub-needs-l">${needs.map(x => raw(html`<li>${cap1(x.name)}${raw(x.f.check === 'approved_before' || !x.said ? '' : html`<span class="xs faint" style="display:block">The check said: ${x.said}</span>`)} <a href="${x.href}">Look at it in Studio<span class="sr-only">: ${x.name}</span></a></li>`))}</ul></div></div>` : '')}
      </div></div></section>`;
}
/** "What goes out on your word" for TikTok: shell.js's list without the cover text, which TikTok does not use (its cover is a frame
 *  of the video), in the same markup as titleOwnHtml (R34: it listed cover text TikTok never shows). */
function ownHtmlTikTok(doc, v) {
  const o = ownWords(v, doc); if (!o) return '';
  /* R37: TikTok has no title, and its cover is a frame of the video: the title and cover text he wrote, and the final checks about
   * them (the title, the cover, and originality, which compares the title), are not posted on TikTok, so they are not listed as
   * going out on his word here. What is left out is said in one line. */
  const offF = (o.fields || []).filter(f => f.k === 'title' || f.k === 'cover');
  const offField = (x) => offF.find(f => x.main === cap1(f.the) || String(x.main).endsWith(` in ${f.the}`)) || null;
  const offCheck = (x) => NOT_ON_TIKTOK.checks.includes(x.f?.check);
  const gone = { title: 0, cover: 0, checks: 0, looks: 0 };
  const groups = o.groups.map(g => {
    if (g.k === 'lines') {
      const items = g.items.filter(x => { const f = offField(x); if (f) gone[f.k]++; return !f; });
      return items.length ? { ...g, items, head: `${items.length} ${items.length === 1 ? 'line' : 'lines'} written by you`, sub: `Tubeline does not check facts you write, so ${items.length === 1 ? 'it goes' : 'they go'} out on your word.` } : null;
    }
    if (g.k === 'checks') {
      const items = g.items.filter(x => !offCheck(x)), n = items.length; gone.checks += g.items.length - n;
      return n ? { ...g, items, head: g.head.replace(/^\d+ final checks?/, `${n} final ${n === 1 ? 'check' : 'checks'}`), sub: `${n === 1 ? 'It' : 'They'} did not stop approval because of what you decided.` } : null;
    }
    if (g.k === 'looks') {
      const items = g.items.filter(x => !offCheck(x)), n = items.length; gone.looks += g.items.length - n;
      return n ? { ...g, items, head: `${n} ${n === 1 ? 'thing' : 'things'} to look at, still open`, sub: `${n === 1 ? 'It does' : 'They do'} not stop approval, and ${n === 1 ? 'it goes' : 'they go'} out as ${n === 1 ? 'it is' : 'they are'}. ${n === 1 ? 'It is' : 'They are'} in Studio's final checks.` } : null;
    }
    return g;
  }).filter(Boolean);
  const N = o.N - gone.title - gone.cover - gone.checks, L = (o.looksN || 0) - gone.looks;
  const label = N ? `${N} ${N === 1 ? 'thing' : 'things'} on your word` : o.watch?.unwatched ? 'Approved without watching' : L ? '' : 'About your approval';
  const t = approvedTake(v);
  const go = (x, k) => x.f && k === 'looks' ? ` <a class="own-go" href="#/studio/${esc(v.id)}?take=${esc(t.id)}&amp;finding=${esc(x.f.id)}">Look at it in Studio<span class="sr-only">: ${esc(x.main)}</span></a>` : '';
  const row = (x, k) => `<span class="own-line" role="listitem"><span class="own-main">${esc(x.main)}</span>${x.who ? `<span class="own-who"> · ${esc(x.who)}</span>` : ''}${go(x, k)}${(x.notes || (x.note ? [x.note] : [])).map(n => `<span class="own-note">${esc(n)}</span>`).join('')}</span>`;
  const head = (g) => `<span class="own-h" role="heading" aria-level="3">${esc(g.head)}</span>${g.sub ? `<span class="own-sub">${esc(g.sub)}</span>` : ''}`;
  const tone = groups.some(g => g.k === 'lines' && g.items.some(x => x.who === 'No source yet')) ? 'bad' : 'warn';
  const chips = [label ? chip(label, tone) : '', L ? chip(`${L} to look at`, 'warn') : ''].filter(Boolean).join(' ');
  const left = [gone.title ? (gone.title === 1 ? 'the title line you wrote' : `${gone.title} title lines you wrote`) : '', gone.cover ? 'the cover text you wrote' : '',
    gone.checks + gone.looks ? `${gone.checks + gone.looks} final ${gone.checks + gone.looks === 1 ? 'check' : 'checks'} about the title or the cover` : ''].filter(Boolean);
  /* R39: "it" for one, and "on YouTube only" only where this project goes to YouTube (the same words as ttOffNote) */
  const one = gone.title + gone.cover + gone.checks + gone.looks === 1, toYt = platformsFor(doc, v).includes('youtube');
  const note = left.length ? `<span class="own-group"><span class="own-sub">Not posted on TikTok, so not listed here: ${esc(andList(left))}. TikTok has no title, and its cover is a frame of the video.${toYt ? ` ${one ? 'It goes' : 'They go'} out on YouTube only.` : ''}</span></span>` : '';
  if (!groups.length && !chips) return note ? `<span class="small own-title" style="display:block">${note}</span>` : '';
  return `<span class="small own-title" style="display:block"><span class="own-chips">${chips}</span>${groups.map(g => `<span class="own-group own-${g.k}">${head(g)}<span class="own-items" role="list">${g.items.map(x => row(x, g.k)).join('')}</span></span>`).join('')}${note}</span>`;
}
/** R48: who confirmed the YouTube channel, from shell.js ytConfirmedBy (the one rule Settings, setup, RICHARD and Overview use):
 *  {chip: [label, tone], words}. The badge says by whom too, so the demo's example-data mark never reads as his own confirmation. */
function confirmedSay(doc) {
  const c = doc.connections?.youtube || {}, w = ytConfirmedBy(doc), acc = c.account || 'The connected channel';
  if (w.by === 'owner') return { chip: ['Confirmed by you', 'ok'], words: `You confirmed ${acc} as the right channel${w.at ? ` ${relTime(w.at, doc)}` : ''}.` };
  if (w.by === 'example') return { chip: ['Marked in the demo\'s example data', 'demo'], words: `${acc} is marked as the right channel in the demo's example data, not by you.` };
  return { chip: ['Confirmed as the right channel', 'ok'], words: `${acc} is marked as the right channel.` };
}
/** Where a SENT job went: the channel or account it was sent to (the job's own), never the one connected now. */
function sentAccountHtml(doc, p, j, info) {
  const c = doc.connections?.[p] || {}, yt = p === 'youtube', phone = j.action === 'phone';
  const moved = j.channelId && c.channelId && j.channelId !== c.channelId;
  const name = yt ? j.account : (j.tiktok?.nickname || info?.nickname || j.account);
  /* R38: what is there, from the engine's one record (platformRecord): "Sent here" only once a copy arrived; an upload the check
   * found missing says the video is not there (it said "Sent here (demo)" beside "did not arrive") */
  const rec = phone ? null : PUB.platformRecord(doc, j.videoId).entries.find(x => x.jobId === j.id), D = j.demo ? ' (demo)' : '';
  const here = phone ? null : rec?.copies ? [`Sent here${D}`, 'ok'] : MOVING.includes(j.status) ? [j.status === 'uncertain' ? `Sent; checking whether it arrived${D}` : `Being sent here${D}`, 'info']
    : rec?.lost ? [`Not there: the upload did not arrive${D}`, 'warn'] : j.status === 'missed' ? ['Not sent: its time passed', 'warn']
    : !rec?.sends ? [`Not there: the file was not sent${D}`, 'warn'] : [`Not there${D}`, 'warn'];
  const sentTo = phone ? 'Where you post it: TikTok account' : rec?.copies || MOVING.includes(j.status) ? (yt ? 'Where it went: YouTube channel' : 'Where it went: TikTok account') : (yt ? 'Where it was sent: YouTube channel' : 'Where it was sent: TikTok account');
  return html`<section class="card pub-sec" id="pub-sec-account" aria-labelledby="pub-acc-h" tabindex="-1"><h2 id="pub-acc-h">${sentTo}</h2>
    <p class="pub-acc"><strong>${name || '—'}</strong>${raw(here ? ` ${chip(here[0], here[1])}` : '')}</p>
    ${raw(!yt && j.account && j.account !== name ? html`<p class="small muted">Account ${j.account}.</p>` : '')}
    ${raw(moved ? html`<div class="note">${raw(icon('info'))}<span><strong>${SITE[p]} is now connected to ${c.account || 'another account'}.</strong> ${phone ? 'You made this ready to post' : 'This was sent'} to ${j.account || 'the one above'}, and it stays there.</span></div>` : '')}</section>`;
}
/** Wave 8: the brand account line on a review screen ("Brand account: Pocket Physics (demo) > YouTube > @pocketphysics-demo") and,
 *  while the job is open, why nothing may go there now. Inserted after the section's heading. */
function brandLineHtml(doc, v, p, j) {
  const ja = typeof PUB.jobAccount === 'function' ? PUB.jobAccount(doc, j || { videoId: v.id, platform: p }) : null; if (!ja) return '';
  const ab = (!j || open(j)) && typeof PUB.accountBlock === 'function' ? PUB.accountBlock(j || { videoId: v.id, platform: p }, doc) : '';
  return html`<p class="small muted">Brand account: <a href="#/b/${ja.brand.slug}/${p}">${ja.words}</a></p>${raw(ab ? html`<div class="note warn">${raw(icon('alert'))}<span><strong>Nothing goes to this account now.</strong> ${ab}</span></div>` : '')}`;
}
function accountHtml(doc, v, p, j, info) {
  const h0 = accountHtml0(doc, v, p, j, info), bl = brandLineHtml(doc, v, p, j);
  return bl ? h0.replace(/<\/h2>/, (m) => m + bl) : h0;
}
function accountHtml0(doc, v, p, j, info) {
  if (j && !open(j) && j.status !== 'cancelled') return sentAccountHtml(doc, p, j, info);
  const c = doc.connections?.[p] || {}, cw = CONN_WORDS[c.status] || ['Not connected', 'idle'];
  const wrong = j && j.channelId && c.channelId && j.channelId !== c.channelId;
  /* on hold: said once (the wrong-channel note below already says it when that is the reason) */
  const hold = j?.status === 'held' && !wrong ? html`<div class="note warn">${raw(icon('alert'))}<span><strong>On hold:</strong> ${String(j.holdReason || 'something blocks it').replace(/[.\s]+$/, '')}. ${raw(holdFixHtml(j))}</span></div>` : '';
  if (p === 'youtube') {
    const ok = ytConfirmed(doc), say = confirmedSay(doc), mine = ytConfirmedBy(doc).by === 'owner';
    return html`<section class="card pub-sec" id="pub-sec-account" aria-labelledby="pub-acc-h" tabindex="-1"><h2 id="pub-acc-h">Where it goes: YouTube channel</h2>
      ${raw(whyHtml('YouTube asks apps to show which channel an upload is for.', 'policies'))}
      <p class="pub-acc"><strong>${c.account || 'No channel connected'}</strong> ${raw(c.status === CONN.OK ? (ok ? chip(...say.chip) : chip('Not confirmed yet', 'warn')) : chip(cw[0], cw[1]))}</p>
      ${raw(wrong ? '' : c.status === CONN.OK && ok ? html`<p class="small muted">${say.words}${raw(ytConfirmedBy(doc).by === 'example' ? ' <a href="#/settings/connections">Confirm it yourself in Settings › Connections</a>.' : '')}</p>` : html`<p class="small"><a href="#/settings/connections">${c.status === CONN.OK ? 'Confirm the channel in Settings › Connections' : c.status === CONN.EXPIRED ? 'Sign in again in Settings › Connections' : 'Connect YouTube in Settings › Connections'}</a></p>`)}
      ${raw(wrong ? html`<div class="note warn">${raw(icon('alert'))}<div class="pub-conn-b"><p><strong>${j.status === 'held' ? 'On hold: this' : 'This'} was set up for ${j.account || 'another channel'}. YouTube is now connected to ${c.account || 'another channel'}.</strong> Nothing is sent to a channel you did not set it up for. ${ok
        ? `To keep ${j.account || 'the first channel'}, connect it again. To upload this one to ${c.account}, ${mine ? 'which you confirmed' : 'which is marked as the right channel'}, set it up for that channel.`
        : `To keep ${j.account || 'the first channel'}, connect it again. If ${c.account || 'the channel connected now'} is the channel to upload to, confirm it first; then you can set this one up for it.`}</p>
        <p class="row-flex">${raw(ok && c.status === CONN.OK ? html`<button type="button" class="btn btn-primary btn-sm" data-act="move-channel">Set it up for ${c.account}…</button>` : '')}<a class="btn btn-ghost btn-sm" href="#/settings/connections">Open Settings › Connections</a></p></div></div>` : '')}
      ${raw(hold)}</section>`;
  }
  const nick = ttName(doc, j, info);
  /* R37: with another account connected, the review names the account it was set up for, as the phone screen and the confirm
   * do (it said "Posting as" the connected one while the confirm said his); the connected one is said in the note below */
  const phoneW = j?.action === 'phone' ? `From your phone, post it to ${j?.account || 'the account it was set up for'}: that is the account the confirm and the phone screen name. Tubeline posts nothing to ${c.account || 'the other account'}.`
    : `Tubeline does not post it to an account you did not set it up for. Connect ${j?.account || 'that account'} again in Settings › Connections, or choose “Post from your phone” and post it to ${j?.account || 'that account'} yourself.`;
  return html`<section class="card pub-sec" id="pub-sec-account" aria-labelledby="pub-acc-h" tabindex="-1"><h2 id="pub-acc-h">Where it goes: TikTok account</h2>
    ${raw(whyHtml('TikTok asks apps to show the account\'s nickname before posting, read fresh from TikTok each time.', 'ttGuide'))}
    ${raw(wrong ? html`<p class="pub-acc">Set up for <strong>${nick || 'another account'}</strong> ${raw(chip('Not the account connected now', 'warn'))}</p>`
      : html`<p class="pub-acc">Posting as <strong>${nick || 'no account'}</strong> ${raw(chip(cw[0], cw[1]))}</p>
    <p class="small muted">${c.account ? `Account ${c.account}. ` : ''}${info ? `It is a ${info.accountPrivate ? 'private' : 'public'} account${info.demo ? ' (demo: made up, TikTok was not asked)' : ''}.` : ''}${c.status !== CONN.OK ? ' ' : ''}${raw(c.status !== CONN.OK ? '<a href="#/settings/connections">Connect TikTok in Settings › Connections</a>' : '')}</p>`)}
    ${raw(wrong ? html`<div class="note warn">${raw(icon('alert'))}<span><strong>This was set up for ${j.account || 'another account'}. TikTok is now connected to ${c.account || 'another account'}.</strong> ${phoneW} <a href="#/settings/connections">Open Settings › Connections</a></span></div>` : '')}
    ${raw(hold)}</section>`;
}
/** The TikTok name a review screen shows: the account the job was set up for while another account is connected (R37), else the
 *  nickname TikTok gives for the connected account. */
function ttName(doc, j, info) {
  const c = doc.connections?.tiktok || {}, wrong = !!(j && j.channelId && c.channelId && j.channelId !== c.channelId);
  return wrong ? String(j.account || '') : String(info?.nickname || j?.tiktok?.nickname || c.account || '');
}
function holdFixHtml(j) {
  const n = itemsOf(j).needs, h = n.find(r => r.kind === 'account' || r.kind === 'automation') || n[0];
  if (!h) return '';
  if (h.go && h.go.startsWith('#/')) return html`<a href="${h.go}">${goLabel(h)}</a>`;
  return '';
}

/* the fields, in the brief's order, one region each */
function formRegions(doc, v, t, j, info) {
  const out = new Map(), yt = j.platform === 'youtube', zone = tz(doc);
  const count = (id, n, max) => `<span class="pub-count-c" id="${id}-n" data-max="${max}" aria-live="off"></span>`;
  if (yt) {
    out.set('f-title', html`<section class="card pub-sec" aria-labelledby="pub-lb-title"><div class="pub-field">
      <div class="pub-lab"><label id="pub-lb-title" for="pub-f-title">Title</label>${raw(count('pub-f-title', (S.drafts.title ?? j.title).length, 100))}</div>
      ${raw(whyHtml(`What viewers see with the Short. Copied from take ${t?.label || ''}, version ${j.version}; a line you write here is not fact-checked, so it needs you before sending.`, ''))}
      <input class="pub-in" id="pub-f-title" data-f="title" type="text" maxlength="100" autocomplete="off" aria-describedby="pub-f-title-n">${raw(restoreHtml(t, j, 'title'))}${raw(suggestHtml(doc, v, j, 'title'))}${raw(fieldItemsHtml(j, 'title', doc))}</div></section>`);
  }
  const capMax = yt ? 5000 : 2200;
  out.set('f-desc', html`<section class="card pub-sec" aria-labelledby="pub-lb-desc"><div class="pub-field">
    <div class="pub-lab"><label id="pub-lb-desc" for="pub-f-desc">${yt ? 'Description' : 'Caption'}</label>${raw(count('pub-f-desc', (S.drafts.description ?? j.description).length, capMax))}</div>
    ${raw(yt ? whyHtml('Shown under the Short. Tubeline adds nothing to it: no “made with Tubeline”, and no #Shorts, which no YouTube page Tubeline found says a Short needs.', 'policies')
      : whyHtml('TikTok has no separate title: the caption is what viewers read. Up to 2,200 characters; hashtags and mentions work. You can edit it here.', 'ttDirect'))}
    ${raw(linkHelpHtml(yt))}
    <textarea class="pub-in" id="pub-f-desc" data-f="description" rows="${yt ? 7 : 5}" maxlength="${capMax}" aria-describedby="pub-f-desc-n pub-f-desc-links"></textarea>${raw(moneyLineHtml(doc, v, j))}${raw(restoreHtml(t, j, 'description'))}${raw(suggestHtml(doc, v, j, 'description'))}${raw(yt ? '' : suggestHtml(doc, v, j, 'title'))}${raw(fieldItemsHtml(j, 'description', doc))}</div></section>`);
  out.set('f-cover', coverHtml(doc, v, t, j));
  out.set('f-file', fileBlockHtml(doc, v, t, j));
  out.set('f-captions', html`<section class="card pub-sec" id="pub-sec-captions" aria-labelledby="pub-cap-h" tabindex="-1"><h2 id="pub-cap-h">Captions</h2>
    <p class="pub-fixed">${raw(chip('Always on', 'ok'))} Drawn into the video, so they show on every phone, in the safe area clear of the app's buttons.</p>
    ${raw(yt ? html`<label class="pub-check" for="pub-f-capfile"><input type="checkbox" id="pub-f-capfile" data-f="captionFile"${raw(j.captionFile ? ' checked' : '')} aria-labelledby="pub-f-capfile-t" aria-describedby="pub-f-capfile-s"><span><strong id="pub-f-capfile-t">Also send a caption file</strong><span class="pub-choice-s" id="pub-f-capfile-s">Off by default. ${PUB.CAPTION_FILE_WORDS}</span></span></label>${raw(whyHtml('A caption file is optional: the words are already in the picture.', 'quota'))}${raw(j.captionFile ? '' : clearedNoteHtml(doc, j, 'Caption file', 'pub-f-capfile-was'))}`
      : html`<p class="small muted">TikTok gets the same video, with the captions in the picture.</p>`)}</section>`);
  if (yt) {
    out.set('f-audience', html`<section class="card pub-sec" aria-labelledby="pub-g-kids-l"><h2 class="sr-only">Audience</h2>${raw(triHtml('pub-g-kids', 'madeForKids', 'Audience: is it made for kids?', j.madeForKids,
      'Sent with the upload as your answer. There is no default: Tubeline does not pick one for you.', 'videos', [['yes', 'Yes, it is made for kids'], ['no', 'No, it is not made for kids']], fromStanding(j).has('madeForKids')))}</section>`);
    out.set('f-disclose', html`<section class="card pub-sec" aria-labelledby="pub-disc-h"><h2 id="pub-disc-h">Disclosures</h2>
      ${raw(moneyFieldHtml(doc, v, j))}
      ${raw(triHtml('pub-g-syn', 'synthetic', 'Altered or synthetic content', j.synthetic,
        'YouTube asks for this when a realistic scene that never happened is generated, or a real person seems to say or do something they did not. It is not needed for clearly animated content or AI help with a script. YouTube\'s page does not say whether a generic AI voice needs it.', 'synthetic',
        [['yes', 'Yes, it has realistic altered or generated content'], ['no', 'No']], fromStanding(j).has('synthetic')))}
      ${raw(triHtml('pub-g-paid', 'paidPlacement', 'Paid product placement', j.paidPlacement,
        /* R40: never a reason he did not give (it said "your plan earns from affiliate links" to an owner whose goal says nothing of
         * them): YouTube's own change is the reason it is asked on every upload, and the choices use YouTube's term only */
        'Asked on every upload. Since 16 Nov 2026 YouTube no longer assumes “no”, so Tubeline always sends your answer. There is no default: Tubeline does not pick one for you.', 'revisions',
        [['yes', 'Yes, it has paid product placement'], ['no', 'No']], fromStanding(j).has('paidPlacement')))}${raw(paidHintHtml(v, j))}</section>`);
  } else {
    out.set('f-disclose', ttDiscloseHtml(doc, v, j, info));
    out.set('f-privacy', ttPrivacyHtml(doc, j, info));
  }
  out.set('f-action', actionFieldHtml(doc, j, info));
  /* R39: YouTube's release time only once Schedule is chosen (it stood there with "Only used when you choose Schedule" beside
   * Upload privately and Publish); a time saved earlier is kept and comes back with Schedule */
  out.set('f-time', !yt || j.action === 'schedule' ? timeHtml(doc, j) : '');
  if (!yt) out.set('f-preview', ttPreviewHtml(doc, v, t, j, info));
  return out;
}
/* ---------- Wave 7: the video file (docs/WAVE7-BRIEF.md section 4) ----------
 * Words only: the demo flow is unchanged. Whether the take's file still matches is export.js fileState's answer (through
 * publish-demo.js fileJudge), and its out-of-date words are export.js fileWords' (fileWordsOf), the same as Studio's Video file card,
 * the 'file-old' review item, Overview and RICHARD. Tubeline keeps only a note that the file was made; the file is wherever he saved
 * it, and nothing here uploads anything. */
const clockOf = (sec) => { const n = Math.round(Number(sec) || 0); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const fileStudioBtn = (v, t, label = 'Open in Studio') => html`<a class="btn btn-ghost btn-sm" href="${PUB.fileLink(v, t)}">${label}<span class="sr-only">: the Video file of take ${t?.label || ''}</span></a>`;
/** The file block's state words, from publish-demo.js fileHandoff (export.js fileState and fileWords: the same judge and words as
 *  Studio's card, the review items and Overview): { ho, fs, kind ('ok'|'idle'|'warn'|'unsaved'), text, still }. R61: Tubeline can't
 *  see whether a file he pressed Save for reached his computer, so it says he pressed Save, never that the file is saved. */
function fileSay(doc, v, t) {
  const ho = PUB.fileHandoff(t, doc), fs = ho.fs, rec = ho.rec;
  if (ho.state === 'none') return { ho, fs, kind: 'idle', text: 'No video file made yet. Make it in Studio (Video file) to post it yourself.' };
  if (ho.state === 'old') return { ho, fs, kind: 'warn', text: ho.w.line };
  const still = PUB.fileStillMatches(t, doc, fs);
  /* R63: the file's Sound and Made from facts in the same words as Studio's card and ready dialog (export.js fileSoundWords and
   * madeFromWords): "approved" only when the approved version is the file's version */
  const facts = `Sound: ${PUB.fileSoundWords(rec)}. Made from ${PUB.fileMadeFrom(v, t, rec)}.`;
  if (ho.state === 'unsaved') return { ho, fs, kind: 'unsaved', text: `Video file made ${when(rec.at, doc)}: ${rec.name}, ${clockOf(rec.sec)}. ${facts} ${ho.keep}`, still };
  /* R64 (the owner's rule): in the demo the file is for watching only (export.js canSaveFile, through fileHandoff): no "save it" */
  if (ho.state === 'demo') return { ho, fs, kind: 'demo', text: `Video file made ${when(rec.at, doc)}: ${rec.name}, ${clockOf(rec.sec)}. ${facts} ${ho.keep}`, still };
  return { ho, fs, kind: 'ok', text: `Video file made ${when(rec.at, doc)}: ${rec.name}, ${clockOf(rec.sec)}. ${facts} ${ho.pressed ? ho.pressed + ' ' : ''}${ho.keep} Upload it yourself.`, still };
}
/** The button to Studio's Video file card: R62: a file still in this page that is not saved yet only needs Save there. */
const fileBtnLabel = (say) => say.kind === 'idle' ? 'Open in Studio' : say.kind === 'demo' ? (say.ho?.held ? 'Watch it in Studio' : 'Make it again in Studio') : say.kind === 'unsaved' && say.ho?.held ? 'Save it in Studio' : 'Make it again in Studio';
/** R63: which file to pick in "Upload it yourself instead": the current file by name whenever one exists. */
function upFileWords(say, rec) {
  /* R64: the demo's file is for watching only, so the steps never tell him to save it */
  if (say.ho?.demo && (!rec || say.kind === 'idle')) return ' you make in Studio (Video file). This is the demo, so the file is for watching only and is not saved to your computer; in your own workspace you save it there first';
  if (say.kind === 'demo') return ` you save from Studio's Video file card in your own workspace. This is the demo, so ${rec.name} is for watching only and is not saved to your computer`;
  if (!rec || say.kind === 'idle') return ' you make and save in Studio (Video file)';
  if (say.kind === 'ok') return ` you pressed Save for in Studio: ${rec.name}`;
  if (say.kind === 'unsaved') return say.ho?.held ? ` ${rec.name}, once you save it from Studio's Video file card` : ` ${rec.name}, once you make it again in Studio and save it`;
  return ` you make again in Studio (the one you have, ${rec.name}, is out of date)`;
}
/** "The video file" on each review screen (YouTube and TikTok), with "Upload it yourself instead" on YouTube (closed at first). */
function fileBlockHtml(doc, v, t, j) {
  if (!t) return '';
  const yt = j.platform === 'youtube', say = fileSay(doc, v, t), rec = say.fs.rec;
  const chipW = chip(say.ho.short, say.kind === 'unsaved' || say.kind === 'demo' ? 'idle' : say.kind);   // fileHandoff's short words, as Overview's queue
  const btn = say.kind === 'ok' ? '' : fileStudioBtn(v, t, fileBtnLabel(say));
  const ans = (b) => b === true ? 'Yes' : b === false ? 'No' : 'not answered yet';
  const upself = yt ? html`<details class="pub-upself" id="pub-upself"${raw(S.upOpen ? ' open' : '')}><summary id="pub-upself-s">Upload it yourself instead</summary>
    <ol class="pub-upself-l">
      <li>In YouTube Studio (or the YouTube app) choose Create, Upload videos, and pick the file${upFileWords(say, rec)}.</li>
      <li><span>Copy the title and description from this screen.</span>
        <span class="row-flex pub-upself-copy"><button type="button" class="btn btn-ghost btn-sm" data-copy="pub-f-title" data-say="pub-up-say" data-what="the title">Copy the title</button><button type="button" class="btn btn-ghost btn-sm" data-copy="pub-f-desc" data-say="pub-up-say" data-what="the description">Copy the description</button><span class="small muted" id="pub-up-say" aria-live="polite"></span></span></li>
      <li>Answer the questions as on this screen (made for kids, altered or synthetic content, paid product placement). Your answers here: made for kids, ${ans(j.madeForKids)}; altered or synthetic content, ${ans(j.synthetic)}; paid product placement, ${ans(j.paidPlacement)}.</li>
      <li>Pick the visibility yourself; private is the safe start.</li>
    </ol>
    <p class="small muted">Tubeline doesn't know about an upload you make yourself, so don't also send this one from here.</p></details>` : '';
  return html`<section class="card pub-sec pub-file" id="pub-sec-file" aria-labelledby="pub-file-h" tabindex="-1"><h2 id="pub-file-h">The video file</h2>
    ${raw(say.kind === 'warn' ? html`<div class="note warn">${raw(icon('alert'))}<span>${say.text}</span></div>` : html`<p class="pub-fixed">${raw(chipW)} ${say.text}</p>`)}
    ${raw(say.still ? html`<p class="small muted">${say.still}</p>` : '')}
    ${raw(btn ? html`<p class="row-flex">${raw(btn)}</p>` : '')}
    ${raw(upself)}</section>`;
}
/** TikTok "Post it from your phone", step 2: the file, from the same hand-off judge (publish-demo.js fileHandoff). */
function phoneFileHtml(doc, v, t) {
  const say = t ? fileSay(doc, v, t) : { kind: 'idle', fs: { rec: null }, ho: { keep: '' } }, rec = say.fs.rec, rule = 'Always the file made in Studio, never one downloaded from YouTube.';
  if (say.kind === 'demo') return html`<p class="small">The video file ${rec.name} was made ${when(rec.at, doc)}. ${say.ho.keep} After saving it in your own workspace, you move it to your phone (AirDrop works) and pick it in the TikTok app. ${rule}</p>${raw(say.still ? html`<p class="xs faint">${say.still}</p>` : '')}<p class="row-flex">${raw(fileStudioBtn(v, t, fileBtnLabel(say)))}</p>`;
  if (say.kind === 'ok') return html`<p class="small">Use the file you pressed Save for in Studio: ${rec.name} (made ${when(rec.at, doc)}). ${say.ho.keep} Move it to your phone (AirDrop works), then pick it in the TikTok app. ${rule}</p>${raw(say.still ? html`<p class="xs faint">${say.still}</p>` : '')}`;
  const text = say.kind === 'warn' ? `${say.text} Then move it to your phone (AirDrop works) and pick it in the TikTok app.`
    : say.kind === 'unsaved' ? `The video file ${rec.name} was made ${when(rec.at, doc)}. ${say.ho.keep} Then move it to your phone (AirDrop works) and pick it in the TikTok app.`
    : 'Make the video file in Studio first. Then move it to your phone (AirDrop works) and pick it in the TikTok app.';
  return html`${raw(say.kind === 'warn' || say.kind === 'unsaved' ? html`<div class="note warn">${raw(icon('alert'))}<span>${text}</span></div>` : html`<p class="small">${text}</p>`)}<p class="xs faint">${rule}</p><p class="row-flex">${raw(t ? fileStudioBtn(v, t, fileBtnLabel(say)) : '')}</p>`;
}
/** R61: the phone send dialog says, before he confirms, when there is no video file to post (none, out of date, or made but not
 *  saved), in the same words as step 2. '' when he pressed Save for a file that matches, or for any other action. */
function phoneFileNote(doc, v, t, j) {
  if (j?.platform !== 'tiktok' || j.action !== 'phone' || !t) return '';
  const say = fileSay(doc, v, t); if (say.kind === 'ok') return '';
  /* R64: the demo's file is for watching only: said plainly, never "save it" */
  if (say.kind === 'demo') return html`<div class="note pub-dlg-file"><span>${say.ho.keep}</span></div>`;
  const text = say.kind === 'idle' ? 'No video file made yet. Make it in Studio (Video file) first: you need it to post from your phone.' : `You need the video file to post from your phone. ${say.text}`;
  return html`<div class="note warn pub-dlg-file">${raw(icon('alert'))}<span>${text}</span></div>`;
}
/* ---------- Wave 6: links, the money line and what this Short earns from (docs/WAVE6-BRIEF.md section 3) ----------
 * The answer is the video's (video.money, store.ACTIONS.setVideoMoney): the same field as Studio's, both platforms read it, never
 * filled in for him. money.js (through publish-demo.js) judges the link words, the money line and whether his bio link is on. */
/** "Checked on YouTube's own help page, 11 Dec 2026" with its link, or "Not confirmed: …" (the reason in plain words): words, never
 *  colour only. money.js ruleLabel (statusFor on the Money route's own rule, by id) is the one judge of the words, the day read
 *  and the 3-months line, so this hint and the Money route never say different things about the same rule. */
function ruleLabel(id) {
  let r = null; try { r = MONEY.ruleLabel(id); } catch (e) { console.warn('money.js ruleLabel', e); }
  if (!r) return '';
  const s = r.source, ok = r.label === 'Checked';
  const link = s?.url ? ` <a class="pub-src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${ok ? 'Open the page' : 'Source'}<span class="sr-only">: ${esc(s.publisher || '')}, ${esc(s.title || s.kind || 'page')} (opens in a new tab)</span></a>` : '';
  const old = r.staleWords ? ` ${esc(r.staleWords)}` : '', rest = esc(r.words.slice(r.label.length).replace(/^:\s*/, ' '));
  const read = ok ? '' : ` ${esc(r.readWords.replace(/^r/, 'R'))}.`;
  return `<span class="pub-rule ${ok ? 'pub-rule-ok' : 'pub-rule-nc'}"><strong>${esc(r.label)}${ok ? '' : ':'}</strong>${rest}${/[.]$/.test(r.words) ? '' : '.'}${read}${old}${link}</span>`;
}
/** The help line under the description (YouTube) or caption (TikTok): can viewers tap a link typed here? */
function linkHelpHtml(yt) {
  return yt ? `<p class="pub-why pub-links" id="pub-f-desc-links">Links here can't be tapped on a Short. Your money link goes on your channel page (<a href="#/plan?tab=money&amp;sec=places">Plan › Money route</a>). ${ruleLabel('yt-desc')}</p>`
    : `<p class="pub-why pub-links" id="pub-f-desc-links">Links typed here can't be relied on. Use your bio link once it is on (<a href="#/plan?tab=money&amp;sec=places">Plan › Money route</a>). ${ruleLabel('tt-caption')}</p>`;
}
/** "Add the money line" under the description or caption: only when the Short earns from something. TikTok's needs the bio link
 *  on; without it the button is not offered and the line says why. It changes the box only when pressed, with Undo. */
function moneyLineHtml(doc, v, j) {
  if (!open(j)) return '';
  const ml = PUB.moneyLineFor(j, doc), w = j.platform === 'tiktok' ? 'caption' : 'description';
  const now = String(S.drafts.description ?? j.description ?? '');
  /* R51: once it is in, a button that stays as long as the line is in the box takes it out (the message's Undo goes after a few
   * seconds, and Ctrl+Z / ⌘Z in the box has no visible control). R52: "in the box" is judged by PUB.moneyLineIn, which finds
   * Tubeline's line whether or not it could be added now: when the TikTok bio link goes off after it was added (account type
   * changed, a step unticked), the line stays in the caption and so does this button, with the reason it would not be offered now */
  const inBox = PUB.moneyLineIn ? PUB.moneyLineIn(j, doc, now) : (ml.line && now.includes(ml.line) ? ml.line : '');
  if (inBox) return html`<div class="pub-ml" id="pub-ml-in"><p class="pub-hint">${raw(icon('info'))}<span>The money line is in the ${w}: “${inBox}”</span></p>
    ${raw(!ml.line && ml.why ? html`<p class="pub-hint" id="pub-ml-why">${raw(icon('alert'))}<span>${j.platform === 'tiktok' && !PUB.bioOn(doc) ? `${PUB.BIO_NOT_ON} This line says your link is in your bio, so it is not true yet: the review below asks you to take it out or mark it as fine.` : ml.why}</span></p>` : '')}
    <p class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="money-line-out" aria-describedby="pub-ml-out-s">Take the money line out</button></p>
    <p class="xs faint" id="pub-ml-out-s">Takes only that line out of the ${w}; the rest stays as it is.</p></div>`;
  if (!ml.line && !ml.why) return '';
  if (!ml.line) return html`<p class="pub-hint pub-ml" id="pub-ml-why">${raw(icon('info'))}<span>${ml.why}</span></p>`;
  const where = j.platform === 'tiktok' ? 'your bio link is on' : 'your link page is on your channel page (your plan\'s step)';
  return html`<div class="pub-ml"><p class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-act="money-line" aria-describedby="pub-ml-s">Add the money line</button></p>
    <p class="xs faint" id="pub-ml-s">Adds “${ml.line}” at the end of the ${w}, before the hashtags. It has no web address. Once it is in, “Take the money line out” stays here to take it out again (so does Undo in the box: Ctrl+Z or ⌘Z). It is Tubeline's line, so it is not listed as a line you wrote; it says where your link is, so the checks look at whether ${where}.</p></div>`;
}
/** The press: the line typed into the box (so the browser's own undo takes it out), saved like anything he types, and a message
 *  with Undo that puts his words back while the box still holds the line. */
function addMoneyLine(v, j) {
  const doc = S.ctx.store.get(), ml = PUB.moneyLineFor(j, doc), box = document.getElementById('pub-f-desc');
  if (!ml.line || !box || !open(j)) { S.ctx.toast(ml.why || 'There is no money line to add now.', { kind: 'warn' }); return; }
  const before = box.value, next = PUB.withMoneyLine(before, ml.line);
  if (!next) { S.ctx.toast('The money line is already there.', { kind: 'info' }); return; }
  box.focus({ preventScroll: true }); box.select();
  let typed = false; try { typed = document.execCommand('insertText', false, next); } catch { typed = false; }
  if (!typed || box.value !== next) box.value = next;
  S.drafts.description = box.value; flushText('description');
  const w = j.platform === 'tiktok' ? 'caption' : 'description', jid = j.id;
  S.ctx.toast(`Added the money line to the ${w}. Nothing is sent until you send it. “Take the money line out” under the ${w} takes it out again.`, { kind: 'ok', action: { label: 'Undo', run: () => {
    const jj = (S.ctx.store.get().publishJobs || []).find(x => x.id === jid); if (!jj || !open(jj)) return;
    /* R51: changed since: only the line comes out (the same as "Take the money line out"), his other words stay */
    if (String(jj.description) !== next) { const vv = (S.ctx.store.get().videos || []).find(x => x.id === jj.videoId); if (vv) moneyLineOut(vv, jj); return; }
    S.ctx.store.ACTIONS.setPublishFields(jid, { description: before }); delete S.drafts.description;
    const b2 = document.getElementById('pub-f-desc'); if (b2) b2.value = before;
    paint(); S.ctx.toast(`The money line is out. The ${w} is as it was.`, { kind: 'info' }); } } });
}
/** R51: "Take the money line out": only that line comes out of the box (typed in, so the browser's own undo puts it back), saved
 *  like anything he types. The button stays as long as the line is in the box; focus moves to "Add the money line". */
function moneyLineOut(v, j) {
  const doc = S.ctx.store.get(), box = document.getElementById('pub-f-desc'), w = j.platform === 'tiktok' ? 'caption' : 'description';
  const before = box ? box.value : String(S.drafts.description ?? j.description ?? '');
  /* R52: the line in the box (PUB.moneyLineIn), not only the one that could be added now */
  const line = PUB.moneyLineIn ? PUB.moneyLineIn(j, doc, before) : PUB.moneyLineFor(j, doc).line, next = line ? PUB.withoutMoneyLine(before, line) : '';
  if (!line || !before.includes(line) || !open(j)) { S.ctx.toast(`The money line is not in the ${w}.`, { kind: 'info' }); return; }
  if (box) {
    box.focus({ preventScroll: true }); box.select();
    let typed = false; try { typed = document.execCommand('insertText', false, next); } catch { typed = false; }
    if (!typed || box.value !== next) box.value = next;
    S.drafts.description = box.value; flushText('description');
  } else { S.ctx.store.ACTIONS.setPublishFields(j.id, { description: next }); paint(); }
  /* R52: focus goes to "Add the money line"; when it is not offered now (the TikTok bio link went off), to the box itself */
  const refocus = () => (document.querySelector('[data-act="money-line"]') || document.getElementById('pub-f-desc'))?.focus({ preventScroll: true });
  refocus(); setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) refocus(); }, 0);
  S.ctx.toast(`Took the money line out of the ${w}. Nothing else changed.`, { kind: 'info' });
}
const EARN_OPTS = [['none', 'Nothing'], ['affiliate', 'An affiliate link (paid link)'], ['own', 'My own offer']];
/** What this Short earns from: the same question and answer as Studio's. */
function moneyFieldHtml(doc, v, j) {
  const m = v.money || { kind: '', product: '' }, k = m.kind || '', earns = k === 'affiliate' || k === 'own';
  return html`<fieldset class="pub-field pub-tri" id="pub-g-money" aria-describedby="pub-g-money-s"><legend id="pub-g-money-l">What this Short earns from${raw(k ? '' : ` ${chip('Not answered yet', 'warn')}`)}</legend>
    <p class="pub-why" id="pub-g-money-s">Your answer for this Short, the same one Studio asks, for YouTube and TikTok alike. It decides the disclosures below. Tubeline never fills it in for you.</p>
    <div class="pub-choices">${EARN_OPTS.map(([x, w]) => raw(html`<label class="pub-choice" for="pub-g-money-${x}"><input type="radio" name="pub-g-money" id="pub-g-money-${x}" value="${x}" data-money-kind${raw(k === x ? ' checked' : '')} aria-labelledby="pub-g-money-${x}-t"><span><strong id="pub-g-money-${x}-t">${w}</strong></span></label>`))}</div>
    ${raw(earns ? html`<div class="pub-money-p"><label class="pub-lab-p" for="pub-f-money-prod">${k === 'own' ? 'Name of your offer' : 'Name of the product'}</label>
      <input class="pub-in" id="pub-f-money-prod" type="text" maxlength="80" autocomplete="off" data-money-product aria-describedby="pub-f-money-prod-s"><span class="xs faint" id="pub-f-money-prod-s">80 characters at most. The money line names it. The checks look for it in the script, the cover text and the ${j.platform === 'tiktok' ? 'caption' : 'description'}.</span></div>` : '')}
    ${raw(fieldItemsHtml(j, 'money', doc))}</fieldset>`;
}
/** YouTube: a hint beside "Paid product placement" from his own answer above (nothing is ticked for him). */
function paidHintHtml(v, j) {
  const k = v.money?.kind || '';
  if (k === 'affiliate') return html`<p class="pub-hint" id="pub-g-paid-m">${raw(icon('info'))}<span>You said this Short earns from an affiliate link (paid link). Tubeline suggests Yes, and saying it in the Short, but never answers it for you. ${raw(ruleLabel('aff-yt-paid'))}</span></p>`;
  if (k === 'own') return html`<p class="pub-hint" id="pub-g-paid-m">${raw(icon('info'))}<span>You said this Short is about your own offer. Tubeline suggests nothing: it is your answer. ${raw(ruleLabel('own-yt-paid'))}</span></p>`;
  return '';
}
/** TikTok: what the commercial content setting needs for his answer above (nothing is turned on for him). */
function commercialHintHtml(v, j) {
  const k = v.money?.kind || ''; if (k !== 'affiliate' && k !== 'own') return '';
  const box = k === 'affiliate' ? 'Branded content' : 'Your brand', label = k === 'affiliate' ? '“Paid partnership”' : '“Promotional content”';
  return html`<p class="pub-hint" id="pub-f-comm-m">${raw(icon('info'))}<span>You said this Short earns from ${k === 'affiliate' ? 'an affiliate link (paid link)' : 'your own offer'}: TikTok requires commercial content on, with ${box} ticked (TikTok labels it ${label}). ${PUB.LABEL_FIXED} ${raw(ruleLabel(k === 'affiliate' ? 'aff-tt-commercial' : 'own-tt'))}</span></p>`;
}
/** Review items about one field, shown under it (the full list is in "Before you send"). */
/** R37: once the title or the description (TikTok: the caption) differs from the take's own, one button puts the take's words back.
 *  It types them into the box (so the browser's own undo brings his words back), and they are saved like anything he types. */
function restoreHtml(t, j, k) {
  /* R38: only the take's words for the version this review is for (a review left on version 1 of a take now on version 2 is set up
   * again from version 2, which copies its words again) */
  if (!t || !open(j) || t.id !== j.variantId || Number(t.version) !== Number(j.version)) return '';
  const orig = String((k === 'title' ? t.title : t.description) || ''), now = String(S.drafts[k] ?? j[k] ?? '');
  if (!orig || now === orig) return '';
  const w = k === 'title' ? 'title' : j.platform === 'tiktok' ? 'caption' : 'description';
  return html`<p class="pub-restore"><button type="button" class="btn btn-quiet btn-sm" data-act="restore-${k === 'title' ? 'title' : 'desc'}">Put back take ${t.label}'s ${w}</button> <span class="xs faint">${k === 'title' ? `“${clipW(orig, 80)}”` : `${orig.length.toLocaleString()} characters, as written in Studio`}. Afterwards, undo in the box (Ctrl+Z or ⌘Z) brings your words back.</span></p>`;
}
/* ---------- Wave 5: a change RICHARD suggested on Live, for a video not sent yet ----------
 * Live stages it (store.metaEdits, status 'staged', for this video and platform). It shows here as a suggestion beside the field
 * it is for, with Apply and Drop. Nothing is applied until he presses Apply: opening this screen changes nothing. Apply puts the
 * words in the box (undo in the box brings his back) and marks the suggestion as taken (store.ACTIONS.confirmMetaEdit); Drop
 * (dropMetaEdit) leaves the field as it is. Once applied, the words are not the take's own, so the review treats them as his line
 * (never fact-checked), as for anything typed here. */
const META_NAMES = { title: 'title', description: 'description', cover: 'cover' };
/** The staged suggestions for this video, platform and field (newest first). */
function suggestionsFor(doc, v, j, field) {
  if (!j || !open(j)) return [];
  return (doc.metaEdits || []).filter(m => m.status === 'staged' && m.videoId === v.id && m.platform === j.platform && m.field === field)
    .sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
}
function suggestHtml(doc, v, j, field) {
  const ms = suggestionsFor(doc, v, j, field); if (!ms.length) return '';
  const tt = j.platform === 'tiktok', fieldW = field === 'description' && tt ? 'caption' : META_NAMES[field];
  return ms.map(m => {
    const xp = m.experimentId ? (doc.experiments || []).find(x => x.id === m.experimentId) : null;
    const now = field === 'cover' ? '' : String(field === 'title' ? (S.drafts.title ?? j.title ?? '') : (S.drafts.description ?? j.description ?? ''));
    const can = field === 'description' || (field === 'title' && !tt);
    const same = can && now === m.to;
    const why = tt && field === 'title' ? 'A TikTok post has no title, so this cannot go in here. Put the words in the caption yourself if you want them, or drop it.'
      : field === 'cover' ? (tt ? 'TikTok\'s cover is a frame of the video, so cover text cannot be set here: it is drawn into the video in Studio (a new version of the take).' : 'The cover text is part of the take: change it in Studio (a new version of the take), then set this review up again.')
      : same ? `The ${fieldW} here already reads this.` : m.from && now !== m.from ? `It was suggested for the ${fieldW} “${clipW(m.from, 90)}”; the ${fieldW} here now reads “${clipW(now, 90) || 'nothing'}”.` : '';
    const hid = `pub-sg-${m.id}`;
    return html`<div class="pub-suggest" role="group" aria-labelledby="${hid}-h" id="${hid}">
      <p class="pub-suggest-h" id="${hid}-h"><strong>Suggested ${fieldW}, from Live${m.demo ? ' (demo)' : ''}:</strong> <span class="pub-suggest-to">“${field === 'description' ? clipW(m.to, 400) : m.to}”</span></p>
      ${raw(xp ? html`<p class="xs">From the experiment “${clipW(xp.hypothesis, 160)}”. RICHARD's reading of the numbers is an estimate, not a fact.</p>` : html`<p class="xs">RICHARD's reading of the numbers is an estimate, not a fact.</p>`)}
      ${raw(why ? html`<p class="xs faint">${why}</p>` : '')}
      <p class="xs faint">Nothing changes until you press ${can && !same ? 'Apply' : 'a button'}.${can && !same ? ` Apply puts it in the ${fieldW} box; undo in the box brings your words back. Words that are not the take's own are treated as yours: Tubeline does not fact-check them.` : ''}</p>
      <p class="row-flex">${raw(can && !same ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="sg-apply" data-me="${m.id}">Apply<span class="sr-only"> the suggested ${fieldW}</span></button>` : '')}${raw(field === 'cover' && !tt ? html`<a class="btn btn-ghost btn-sm" href="#/studio/${v.id}">Open Studio<span class="sr-only"> to change the cover text</span></a>` : '')}<button type="button" class="btn btn-quiet btn-sm" data-act="sg-drop" data-me="${m.id}">${same ? 'Clear it' : 'Drop it'}<span class="sr-only">: the suggested ${fieldW}</span></button></p></div>`;
  }).join('');
}
/** Apply: the suggestion's words in the box, then marked as taken. Returns nothing; says what happened. */
function applySuggestion(v, j, id) {
  const d = S.ctx.store.get(), m = (d.metaEdits || []).find(x => x.id === id && x.status === 'staged');
  if (!m || !open(j)) { S.ctx.toast('That suggestion is no longer waiting.', { kind: 'warn' }); paint(); return; }
  const k = m.field === 'title' ? 'title' : 'description', box = document.getElementById(k === 'title' ? 'pub-f-title' : 'pub-f-desc');
  if (!box || (j.platform === 'tiktok' && m.field === 'title') || m.field === 'cover') return;
  box.focus({ preventScroll: false }); box.select();
  let typed = false; try { typed = document.execCommand('insertText', false, m.to); } catch { typed = false; }
  if (!typed || box.value !== m.to) box.value = m.to;
  S.drafts[k] = box.value; flushText(k);
  const why = S.ctx.store.ACTIONS.confirmMetaEdit(id);
  const w = k === 'title' ? 'title' : j.platform === 'tiktok' ? 'caption' : 'description';
  S.ctx.toast(why ? why : `The suggested ${w} is in the box. Nothing is sent until you send it; undo in the box brings your words back.`, { kind: why ? 'warn' : 'ok' });
}
function dropSuggestion(id) {
  const why = S.ctx.store.ACTIONS.dropMetaEdit(id);
  S.ctx.toast(why || 'Dropped. The field is as it was.', { kind: why ? 'warn' : 'info' });
  if (!why) setTimeout(focusFallback, 30);
}
function fieldItemsHtml(j, key, doc) {
  const id = FIELD_IDS[key], its = itemsOf(j, doc).all.filter(r => !r.resolved && r.severity !== SEVERITY.INFO && fieldOf(r.go) === id);
  if (!its.length) return '';
  /* a line he wrote: Add a source or Mark as fine right here (changing it is this box) */
  const acts = (r) => ownLineItem(r) && r.canMarkFine ? html`<span class="pub-item-a"><button type="button" class="btn btn-ghost btn-sm" data-source="${r.id}">Add a source<span class="sr-only">: ${r.message}</span></button><button type="button" class="btn btn-quiet btn-sm" data-fine="${r.id}">Mark as fine with a reason<span class="sr-only">: ${r.message}</span></button></span>` : '';
  return html`<ul class="pub-field-items">${its.map(r => raw(html`<li><span>${raw(chip(r.severity === SEVERITY.BLOCK ? 'Needs you' : 'Look at this', r.severity === SEVERITY.BLOCK ? 'warn' : 'info'))} ${zoneFix(r.message, doc)}</span>${raw(acts(r))}</li>`))}</ul>`;
}
/* ---------- R40: an answer that was not carried over, said beside its question ----------
 * Setting a review up again for another take or version clears his answers, and the engine writes what it cleared once in the
 * job's log ("Your answers for take A, version 1 are not carried over: … Cleared: Who can see it: Everyone; AI-generated label: Yes;
 * Commercial content: on"). The engine's own review items say it for the questions that need an answer again (who can see it, the
 * AI label, YouTube's three); a choice that may stay off (commercial content, Comment/Duet/Stitch, the cover frame, the caption
 * file) has no item, so it is said here, under that choice, from the same log line, while it is still off. */
function clearedOf(j) {
  const log = j?.log || [], at = log.findLastIndex(x => /^Set up again for /.test(String(x?.text || '')));
  const l = at >= 0 && log.slice(at + 1).find(x => /^Your answers for .+? are not carried over: /.test(String(x?.text || '')));
  const m = l && /^Your answers for (.+?) are not carried over: .*?Cleared: (.+?)\.(?= TikTok's|$)/.exec(String(l.text));
  if (!m) return null;
  const said = new Map();
  for (const p of m[2].split('; ')) { const i = p.indexOf(': '); if (i > 0) said.set(p.slice(0, i), p.slice(i + 2)); }
  return { from: m[1], said };
}
/** "Your answer for take A, version 1 was “on”; it is not carried over to take A, version 2." under one choice ('' when that
 *  choice was not cleared). Commercial content says which boxes were ticked when the log names them, and that it does not when
 *  it only says "on". */
function clearedNoteHtml(doc, j, label, id) {
  if (!open(j)) return '';
  const c = clearedOf(j), a = c?.said.get(label); if (!a) return '';
  const t = takeOf((doc?.videos || []).find(x => x.id === j.videoId), j), to = `${t ? `take ${t.label}, ` : ''}version ${j.version}`;
  const type = label === 'Commercial content' && /^on$/i.test(a.trim()) ? ' Tubeline did not keep whether Your brand or Branded content was ticked then.' : '';
  return html`<p class="pub-hint" id="${id}">${raw(icon('info'))}<span>Your answer for ${c.from} was “${a}”; it is not carried over to ${to}.${type} Choose again here if it still applies.</span></p>`;
}
function triHtml(id, f, legend, val, why, src, opts, stand = false) {
  const on = val === true ? 'yes' : val === false ? 'no' : '';
  /* R37: an answer automation filled from his standing answer says so beside the choice (it read as one he gave here) */
  const st = stand && on ? html`<p class="pub-hint" id="${id}-st">${raw(icon('info'))}<span>Your standing answer, from Settings › Automation: Tubeline (automation) used it for this upload. A choice here changes this upload only.</span></p>` : '';
  return html`<fieldset class="pub-field pub-tri" id="${id}"${raw(st ? ` aria-describedby="${id}-st"` : '')}><legend id="${id}-l">${legend}${raw(on ? '' : ` ${chip('Not answered yet', 'warn')}`)}</legend>${raw(Array.isArray(why) ? whyParts(why) : whyHtml(why, src))}${raw(st)}
    <div class="pub-choices">${opts.map(([k, w]) => raw(html`<label class="pub-choice" for="${id}-${k}"><input type="radio" name="${id}" id="${id}-${k}" value="${k}" data-f="${f}"${raw(on === k ? ' checked' : '')} aria-labelledby="${id}-${k}-t"><span><strong id="${id}-${k}-t">${w}</strong></span></label>`))}</div></fieldset>`;
}
function coverHtml(doc, v, t, j) {
  if (j.platform === 'youtube') {
    /* R38: the cover of the take and version this review is for (version 2's cover stood here, labelled "Placeholder", beside
     * "Take B, version 1"); the approved take's words only when this review is for the version approved now */
    const ap = approvedTake(v), cur = !t || (!!ap && ap.id === t.id && Number(ap.version) === Number(j.version));
    const cv = cur ? null : coverAt(v, t, j.version), cText = cv ? String(cv.thumbnail?.text || '').trim() : '';
    const pic = !t ? '' : cur ? html`<span class="thumb cover pub-cover-big">${raw(stableIds(quietSvg(thumbnailSvg(t)), `pubcv-${t.id}-`))}</span>`
      : cv ? html`<span class="thumb cover pub-cover-big">${raw(stableIds(quietSvg(thumbnailSvg({ ...t, thumbnail: cv.thumbnail })), `pubcv-${t.id}-${j.version}-`))}</span>`
      : html`<span class="thumb thumb-empty cover pub-cover-big"><span>Not kept</span></span>`;
    const words = cur ? `${coverWords(v)}.` : cv ? `Cover of take ${t.label}, version ${j.version}${cText ? `: “${cText}”` : ''}, drawn by Tubeline for the demo. Not approved now.`
      : `Tubeline did not keep a copy of version ${j.version}'s cover text, and take ${t.label} has changed it since, so it cannot show it here.`;
    return html`<section class="card pub-sec" id="pub-sec-cover" aria-labelledby="pub-cov-h" tabindex="-1"><h2 id="pub-cov-h">Cover</h2>
    ${raw(whyHtml('YouTube takes a custom cover for a Short only after processing finishes, so Tubeline applies it then.', 'thumbs'))}
    <div class="pub-cover-row">${raw(pic)}<p class="small">${words} To change its words, change the cover text in Studio (a new version of the take).</p></div>${raw(suggestHtml(doc, v, j, 'cover'))}</section>`;
  }
  const total = Math.max(1, Math.round(takeSec(t) * 1000)), ms = Math.min(total, Number(S.drafts.coverMs ?? j.tiktok.coverMs) || 0), fr = t ? frameSvg(t, ms) : { svg: '', at: null };
  return html`<section class="card pub-sec" id="pub-sec-cover" aria-labelledby="pub-cov-h" tabindex="-1"><h2 id="pub-cov-h">Cover</h2>
    ${raw(whyHtml('TikTok\'s cover is a frame of the video, chosen by its time; with none chosen it is the first frame. The cover Tubeline drew for YouTube is not used.', 'ttDirect'))}
    <div class="pub-cover-row">
      <figure class="pub-frame">${raw(fr.svg ? html`<span class="thumb cover pub-cover-big">${raw(stableIds(quietSvg(fr.svg), 'pubfr-'))}</span>` : html`<span class="thumb thumb-empty pub-cover-big"><span>No picture</span></span>`)}
        <figcaption class="xs faint" id="pub-frame-cap">${fr.at ? `The frame at ${formatTime(ms / 1000)}: scene ${fr.at.i + 1}${fr.cue ? `, with the caption “${fr.cue.text}”` : ''} and the words burned into the video, drawn by Tubeline the way the player shows it paused there. The real frame may sit slightly differently while the picture moves.` : 'No scene to show.'}</figcaption></figure>
      <div class="pub-field"><label for="pub-f-frame" id="pub-f-frame-l">Frame time: <span id="pub-f-frame-v">${frameWords(ms, total)}</span></label>
        <input type="range" id="pub-f-frame" data-tt="coverMs" min="0" max="${total}" step="500" value="${ms}" aria-label="${frameName(ms, total)}" aria-describedby="pub-frame-cap" aria-valuetext="${frameWords(ms, total)}">
        <p class="xs faint">0:00 to ${formatTime(total / 1000)}. Use the arrow keys for half a second at a time.</p>${raw(j.tiktok.coverMs ? '' : clearedNoteHtml(doc, j, 'Cover frame', 'pub-f-frame-was'))}</div></div>${raw(suggestHtml(doc, v, j, 'cover'))}</section>`;
}
function ttDiscloseHtml(doc, v, j, info) {
  const c = j.tiktok.commercial, none = c.on && !c.yourBrand && !c.branded;
  /* his own answer for this video on YouTube, said beside the toggle (R36: no hint); never set for him */
  /* R44: the YouTube answer for the SAME take and version (the engine's otherPlatformJob, as its paid-match check reads it); a hint
   * only: nothing is turned on for him */
  const yj = c.on ? null : PUB.otherPlatformJob(doc, j), paidYes = yj?.paidPlacement === true, yt0 = yj ? takeOf(v, yj) : null;
  return html`<section class="card pub-sec" aria-labelledby="pub-disc-h"><h2 id="pub-disc-h">Disclosures</h2>
    ${raw(moneyFieldHtml(doc, v, j))}
    ${raw(triHtml('pub-g-aigc', 'aigc', 'AI-generated content label', j.tiktok.aigc,
      [['TikTok requires creators to label AI-generated or significantly edited content that shows realistic-looking scenes or people.', 'ttAi'], ['With Yes, the post shows “Creator labeled as AI-generated”.', 'ttDirect']], '',
      [['yes', 'Yes, label it as AI-generated'], ['no', 'No label']]))}
    <fieldset class="pub-field" id="pub-g-comm"><legend>Commercial content</legend>
      ${raw(whyHtml('Off by default. Turn it on if the video promotes a brand, a product or a service, your own included.', 'ttGuide'))}
      ${raw(commercialHintHtml(v, j))}
      ${raw(c.on ? '' : clearedNoteHtml(doc, j, 'Commercial content', 'pub-f-comm-was'))}
      <label class="pub-check" for="pub-f-comm"><input type="checkbox" id="pub-f-comm" data-tt="commercial.on"${raw(c.on ? ' checked' : '')}${raw(paidYes ? ' aria-describedby="pub-f-comm-h"' : '')} aria-labelledby="pub-f-comm-t"><span><strong id="pub-f-comm-t">This video is commercial content</strong></span></label>
      ${raw(paidYes ? html`<p class="pub-hint" id="pub-f-comm-h">${raw(icon('info'))}<span>${fromStanding(yj).has('paidPlacement') ? 'For YouTube, your standing answer (Settings › Automation) to paid product placement is Yes, and automation used it.' : `For YouTube you answered Yes to paid product placement for ${yt0 ? `take ${yt0.label}, version ${yj.version}` : `version ${yj.version}`}, the same take as this post.`} If this post promotes a brand or product, turn this on: Tubeline does not do it for you.</span></p>` : '')}
      <div class="pub-sub"${raw(c.on ? '' : ' hidden')}>
        <label class="pub-check" for="pub-f-brand"><input type="checkbox" id="pub-f-brand" data-tt="commercial.yourBrand"${raw(c.yourBrand ? ' checked' : '')}${raw(c.on ? '' : ' disabled')} aria-labelledby="pub-f-brand-t" aria-describedby="pub-f-brand-s"><span><strong id="pub-f-brand-t">Your brand</strong><span class="pub-choice-s" id="pub-f-brand-s">You promote yourself or your own business. The post is labelled “Promotional content”.</span></span></label>
        <label class="pub-check" for="pub-f-branded"><input type="checkbox" id="pub-f-branded" data-tt="commercial.branded"${raw(c.branded ? ' checked' : '')}${raw(c.on ? '' : ' disabled')} aria-labelledby="pub-f-branded-t" aria-describedby="pub-f-branded-s"><span><strong id="pub-f-branded-t">Branded content</strong><span class="pub-choice-s" id="pub-f-branded-s">You promote another brand or a third party. The post is labelled “Paid partnership”, and it cannot be Only you.</span></span></label>
        ${raw(none ? html`<p class="pub-unanswered">${raw(chip('Tick one or both', 'warn'))} With commercial content on, TikTok needs Your brand, Branded content or both before posting.</p>` : '')}
      </div></fieldset></section>`;
}
/** With "Post privately" and Branded content both on, no privacy choice is left: Tubeline may only post as "Only you", and
 *  Branded content cannot be "Only you". Said with the two ways out, never as "pick it on this screen". */
function ttDeadEnd(doc, j, info) {
  if (j?.platform !== 'tiktok' || j.action !== 'private_post' || !(j.tiktok.commercial.on && j.tiktok.commercial.branded)) return false;
  const opts = (info || creatorInfo(doc))?.privacyOptions || [];
  return opts.length > 0 && !(info || creatorInfo(doc))?.appApproved;
}
const DEAD_END = 'No choice is left: with “Post privately (only you)”, Tubeline may only post as “Only you”, and Branded content cannot be “Only you”. Untick Branded content, or choose “Post from your phone”.';
/* each button does what it says (R34: both only moved the focus) */
const deadEndButtons = () => html`<span class="pub-item-a"><button type="button" class="btn btn-ghost btn-sm" data-act="unbrand">Untick Branded content</button><button type="button" class="btn btn-ghost btn-sm" data-act="choose-phone">Choose “Post from your phone”</button></span>`;
function ttPrivacyHtml(doc, j, info) {
  const opts = (info?.privacyOptions || []).filter(x => PRIVACY_WORDS[x]), branded = j.tiktok.commercial.on && j.tiktok.commercial.branded;
  /* when Tubeline posts it, only "Only you" (TikTok has not approved it); from his phone, any choice TikTok gives the account */
  const appPosts = j.action === 'private_post';
  const why = (o) => appPosts && o !== 'SELF_ONLY' && !info?.appApproved ? ' (not allowed when Tubeline posts it: TikTok has not approved Tubeline)' : o === 'SELF_ONLY' && branded ? ' (not allowed with Branded content)' : '';
  const dis = (o) => !!why(o), cur = j.tiktok.privacy, dead = ttDeadEnd(doc, j, info), badCur = !!cur && dis(cur) && !dead;
  const tick = (k, id, w, off) => html`<label class="pub-check" for="${id}"><input type="checkbox" id="${id}" data-tt="${k}"${raw(j.tiktok[k] && !off ? ' checked' : '')}${raw(off ? ` disabled aria-describedby="${id}-s"` : '')} aria-labelledby="${id}-t"><span><strong id="${id}-t">${w}</strong>${raw(off ? `<span class="pub-choice-s" id="${id}-s">Turned off in your TikTok settings.</span>` : '')}</span></label>`;
  return html`<section class="card pub-sec" aria-labelledby="pub-priv-h"><h2 id="pub-priv-h">Who can see it, and what viewers can do</h2>
    <div class="pub-field"><div class="pub-lab"><label id="pub-f-privacy-l" for="pub-f-privacy">Who can see it on TikTok</label>${raw(cur ? '' : chip('Not chosen yet', 'warn'))}</div>
      ${raw(whyParts([['TikTok lists the choices for your account, with no default.', 'ttCreator'], [`Apps TikTok has not approved may post only as “Only you”, so ${appPosts ? 'with Tubeline posting it' : 'if Tubeline posts it'} the others are not allowed. From your phone you can pick any of them.`, 'ttGuide']]))}
      <select class="pub-in" id="pub-f-privacy" data-tt="privacy" aria-label="Who can see it on TikTok"${raw(dead || badCur ? ' aria-describedby="pub-priv-n"' : '')}><option value=""${raw(cur ? '' : ' selected')}>Choose who can see it</option>${opts.map(o => raw(html`<option value="${o}"${raw(cur === o ? ' selected' : '')}${raw(dis(o) && cur !== o ? ' disabled' : '')}>${PRIVACY_WORDS[o]}${why(o)}</option>`))}</select>
      ${raw(dead ? html`<div class="pub-unanswered" id="pub-priv-n">${raw(chip('No choice left', 'warn'))} <span>${DEAD_END}</span>${raw(deadEndButtons())}</div>`
        : badCur ? html`<p class="pub-unanswered" id="pub-priv-n">${raw(chip('Needs you', 'warn'))} “${PRIVACY_WORDS[cur]}” is ${why(cur).replace(/^ \(|\)$/g, '')}. ${cur === 'SELF_ONLY' && branded ? 'Pick another, or untick Branded content.' : 'Pick another, or choose “Post from your phone”.'}</p>` : '')}
</div>
    <fieldset class="pub-field"><legend>Let viewers</legend>${raw(whyHtml('Each is off unless you turn it on (TikTok\'s rule for apps).', 'ttGuide'))}${raw(j.tiktok.allowComment || j.tiktok.allowDuet || j.tiktok.allowStitch ? '' : clearedNoteHtml(doc, j, 'Allowed', 'pub-f-allow-was'))}
      ${raw(tick('allowComment', 'pub-f-comment', 'Comment', info?.commentDisabled))}${raw(tick('allowDuet', 'pub-f-duet', 'Duet', info?.duetDisabled))}${raw(tick('allowStitch', 'pub-f-stitch', 'Stitch', info?.stitchDisabled))}</fieldset></section>`;
}
/** Why TikTok refuses a private post through Tubeline whatever else he answers here (the engine's actionBlock, asked with "Only
 *  you" chosen and Branded content off), or ''. */
const privatePostWhy = (doc, j) => j?.platform !== 'tiktok' ? '' : PUB.actionBlock({ ...j, status: 'ready', tiktok: { ...j.tiktok, privacy: 'SELF_ONLY', commercial: { ...j.tiktok.commercial, branded: false } } }, 'private_post', doc);
function actionFieldHtml(doc, j, info) {
  const yt = j.platform === 'youtube', a = j.action;
  const opt = (k, w, sub, { off = false, note = '' } = {}) => html`<label class="pub-choice pub-choice-wide${raw(off ? ' is-off' : '')}" for="pub-g-action-${k}"><input type="radio" name="pub-g-action" id="pub-g-action-${k}" value="${k}" data-f="action"${raw(a === k ? ' checked' : '')}${raw(off ? ' disabled' : '')} aria-labelledby="pub-g-action-${k}-t" aria-describedby="pub-g-action-${k}-s${note ? ` pub-g-action-${k}-n` : ''}"><span><strong id="pub-g-action-${k}-t">${w}</strong><span class="pub-choice-s" id="pub-g-action-${k}-s">${sub}</span>${raw(note ? html`<span class="pub-choice-n" id="pub-g-action-${k}-n">${note}</span>` : '')}</span></label>`;
  if (yt) return html`<section class="card pub-sec" aria-labelledby="pub-g-action-l"><fieldset class="pub-field" id="pub-g-action"><legend id="pub-g-action-l">Who can see it, and when${raw(a ? '' : ` ${chip('Not chosen yet', 'warn')}`)}</legend>
    ${raw(whyHtml('If an upload does not say who can see it, YouTube makes it public, so Tubeline always says. Nothing is chosen until you choose.', 'insert'))}
    <div class="pub-choices pub-choices-col">
      ${raw(opt('upload_private', 'Upload privately', `${VIS_WORDS.private}, in YouTube Studio. Nothing is public.`))}
      ${raw(opt('schedule', 'Schedule', 'Private now; YouTube makes it public at the time you set below, by itself.'))}
      ${raw(opt('publish', 'Publish', 'Public right away: anyone can watch it.'))}
    </div></fieldset></section>`;
  /* the engine's own refusal of a private post, asked as if everything on this screen were answered for it: while TikTok refuses
   * it, it cannot be picked at all, with the reason beside it, as the inbox (R36: it could be picked for the public account) */
  const ppWhy = privatePostWhy(doc, j);
  const ppNote = ppWhy ? `Not possible now: ${ppWhy}` : '';
  return html`<section class="card pub-sec" aria-labelledby="pub-g-action-l"><fieldset class="pub-field" id="pub-g-action"><legend id="pub-g-action-l">How it goes to TikTok${raw(a ? '' : ` ${chip('Not chosen yet', 'warn')}`)}</legend>
    ${raw(whyParts([['TikTok lets apps it has not approved post only as “Only you”, and only to private accounts.', 'ttGuide'], ['Its App Review rules say apps must not be for private or personal use, so posting from your phone is the main way.', 'ttReview']]))}
    <div class="pub-choices pub-choices-col">
      ${raw(opt('phone', 'Post from your phone', 'Nothing is sent to TikTok. Tubeline gets the caption, the cover time and the settings ready; you post in the TikTok app, then mark it as posted.'))}
      ${raw(opt('inbox', 'Send to your TikTok inbox as a draft', 'You would finish it in the TikTok app.', { off: true, note: `Not available yet. ${PUB.INBOX_LATER}` }))}
      ${raw(opt('private_post', 'Post privately (only you)', 'Tubeline posts it as Only you; nobody else can see it.', { off: !!ppWhy, note: ppNote }))}
    </div></fieldset></section>`;
}
/* The time box never changes with the time in it: what the saved time says is drawn into #pub-time-said by fillValues. Replacing
 * the box on every change put the keyboard back on its first part, so a date typed in parts came out wrong. */
function timeHtml(doc, j) {
  const yt = j.platform === 'youtube', need = yt && j.action === 'schedule', off = yt && !need;
  return html`<section class="card pub-sec" aria-labelledby="pub-time-h"><h2 id="pub-time-h">${yt ? 'Release time' : 'Reminder time'}</h2>
    ${raw(yt ? whyHtml('YouTube releases a scheduled Private video at this time by itself; your PC can be off. A time in the past would publish it at once, so Tubeline asks for a future time.', 'videos')
      : whyHtml(`${TIKTOK_NOT_SCHEDULED}. This time is a reminder for you. If it passes with nothing sent, the job is Missed and Tubeline asks you: it never posts late on its own.`, 'ttDirect'))}
    <div class="pub-field"><label for="pub-f-time">${yt ? 'Goes public at' : 'Remind me at'} (${zoneWords(doc)} time)</label>
      <input class="pub-in pub-in-time" type="datetime-local" id="pub-f-time" data-f="publishAt" max="9999-12-31T23:59" aria-describedby="pub-time-said${off ? ' pub-time-off' : ''}"${raw(off ? ' disabled' : '')}>
      ${raw(off ? html`<p class="xs faint" id="pub-time-off">Only used when you choose Schedule.</p>` : '')}
      <div class="pub-time-said" id="pub-time-said"></div>
      <p class="xs faint">Your time zone is ${zoneWords(doc)}, from your setup answer. <a href="#/settings/answers">Change it in Settings</a></p></div></section>`;
}
/** What the saved time says, under the box (redrawn on its own, never the box). */
function timeSaidHtml(doc, j) {
  const yt = j.platform === 'youtube', need = yt && j.action === 'schedule';
  const past = j.publishAt && new Date(j.publishAt) <= new Date();
  if (!j.publishAt) return need ? html`<p class="pub-unanswered">${raw(chip('Not set yet', 'warn'))} Schedule needs the time YouTube makes it public.</p>${raw(xpTimeHtml(doc, j))}` : '';
  return html`<p class="small">${need || !yt ? '' : 'Saved, but not used unless you choose Schedule: '}${when(j.publishAt, doc)}, ${zoneWords(doc)} time (${relTime(j.publishAt, doc)}).${past && (need || !yt) ? '' : past ? ' That time has passed.' : ''}</p>${raw(past && (need || !yt) ? html`<p class="pub-unanswered">${raw(chip('Needs you', 'warn'))} That time has passed, so ${yt ? 'it cannot be scheduled' : 'it cannot be a reminder'}: pick a later one${yt ? '' : ', or clear it'}.</p>` : '')}
    ${raw(!yt ? html`<p><button type="button" class="btn btn-quiet btn-sm" data-act="cleartime">Clear the reminder</button></p>` : '')}${raw(xpTimeHtml(doc, j))}`;
}
/** R47: on the release-time step, what the chosen time does to a planned posting-time experiment, and a time that carries it */
function xpTimeHtml(doc, j) {
  if (j.action !== 'schedule') return '';
  const v = (doc.videos || []).find(x => x.id === j.videoId), ns = xpNotes(doc, v, j).filter(n => n.time && n.status !== 'cannot'); if (!ns.length) return '';
  /* the change, said here ("Set its release time on a Saturday or Sunday (US Central (Chicago) time) to make the change."), then
   * what the time he picked does to it (the engine's choiceWords) */
  return ns.map(n => { const how = n.verdict === 'carries' ? '' : xpHowHere(doc, n), cw = n.choiceWords && !/^Pick a release time/.test(n.choiceWords) ? n.choiceWords : (how ? '' : n.choiceWords);
    return html`<div class="note ${n.verdict === 'carries' ? 'ok' : 'warn'} pub-time-xp">${raw(icon(n.verdict === 'carries' ? 'check' : 'alert'))}<div><p class="small"><strong>Planned experiment on this Short: ${n.title}.</strong>${how ? ` ${how}` : ''}${xpClash(doc, n) ? ` ${xpClash(doc, n)}` : ''}</p>${raw(cw ? html`<p class="small">${n.verdict === 'defeats' ? raw(html`<strong>${cw}</strong>`) : cw}</p>` : '')}${raw(n.verdict === 'defeats' ? html`<p class="xs faint">You can still send it like this: the Schedule dialog asks whether to keep the experiment on this Short, move it to your next Short, or drop it.</p>` : '')}${raw(n.suggest ? html`<p class="row-flex">${raw(xpSuggestBtn(n, j, 't', doc))}${raw(xpSuggestWhy(n, j, 't', doc))}</p>` : '')}</div></div>`; }).join('');
}
function ttPreviewHtml(doc, v, t, j, info) {
  const ms = Number(S.drafts.coverMs ?? j.tiktok.coverMs) || 0, fr = t ? frameSvg(t, ms) : { svg: '' }, capText = String(S.drafts.description ?? j.description).trim();
  return html`<section class="card pub-sec" aria-labelledby="pub-prev-h"><h2 id="pub-prev-h">Preview</h2>
    ${raw(whyHtml('TikTok asks apps to show a preview before posting. Drawn by Tubeline, not TikTok\'s own screen.', 'ttGuide'))}
    <div class="pub-prev"><figure class="pub-prev-fig">
      <div class="pub-prev-phone" role="img" aria-label="${`The cover frame, at ${formatTime(ms / 1000)}, as the take shows it`}">${raw(fr.svg ? stableIds(quietSvg(fr.svg), 'pubpv-') : '')}</div>
      <figcaption class="pub-prev-text"><strong>${ttName(doc, j, info)}</strong><span>${capText.slice(0, 120)}${capText.length > 120 ? '…' : ''}</span>
        <span class="pub-prev-note">Below the frame here so nothing covers the take's own words. Not to scale.</span></figcaption></figure>
      <ul class="pub-prev-l small"><li>Who can see it: ${PRIVACY_WORDS[j.tiktok.privacy] || 'not chosen yet'}</li><li>Comment ${j.tiktok.allowComment ? 'on' : 'off'} · Duet ${j.tiktok.allowDuet ? 'on' : 'off'} · Stitch ${j.tiktok.allowStitch ? 'on' : 'off'}</li>
        <li>AI-generated label: ${j.tiktok.aigc === true ? 'yes' : j.tiktok.aigc === false ? 'no' : 'not answered yet'}</li><li>Commercial content: ${j.tiktok.commercial.on ? andList([j.tiktok.commercial.yourBrand && 'Your brand', j.tiktok.commercial.branded && 'Branded content'].filter(Boolean)) || 'on, nothing ticked yet' : 'off'}</li>
        <li>Cover: the frame at ${formatTime(ms / 1000)}</li></ul></div></section>`;
}

/* ---------- Before you send ---------- */
function checksHtml(doc, v, j) {
  const c = itemsOf(j, doc), canFix = open(j), t = approvedTake(v), dead = ttDeadEnd(doc, j);
  const item = (r, i) => {
    const sev = r.resolved ? 'fine' : r.severity === SEVERITY.BLOCK ? 'needs' : r.severity === SEVERITY.WARN ? 'look' : unchecked(r) ? 'unchecked' : 'fine';
    const ch = sev === 'needs' ? chip('Needs you', 'warn') : sev === 'look' ? chip('Look at this', 'info') : sev === 'unchecked' ? chip('Not checked', 'idle') : r.resolved ? chip('Marked as fine', 'ok') : chip('Fine', 'ok');
    const fld = fieldOf(r.go), lab = goLabel(r), deadHere = dead && !r.resolved && (r.id === 'tt-privacy' || r.id === 'tt-commercial');
    const fix = deadHere ? DEAD_END : r.fix, fixShown = fix && fix !== lab;
    const restage = canFix && !r.resolved && r.id === 'take-changed' && !r.go && t && (t.id !== j.variantId || t.version !== j.version);
    const srcB = canFix && !r.resolved && ownLineItem(r) && r.canMarkFine ? html`<button type="button" class="btn btn-ghost btn-sm" data-source="${r.id}">Add a source<span class="sr-only">: ${r.message}</span></button>` : '';
    const goB = deadHere ? deadEndButtons()
      /* R47: a planned experiment: a time that carries it (fills it in; nothing is sent), Live's own card, or drop it */
      : r.xp ? xpItemButtons(r.xp, j, canFix, doc)
      /* a button that names a choice makes it (R36: "Choose “Post from your phone”" only moved the focus); the others go to the field */
      : r.pseudo && r.act ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="${r.act}">${r.button}</button>`
      : r.pseudo && r.focus ? html`<button type="button" class="btn btn-ghost btn-sm" data-focus="${r.focus}">${r.button}</button>`
      : restage ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="restage">Set it up for take ${t.label}, version ${t.version}</button>`
      : !canFix || r.resolved || !r.go ? '' : fld ? html`<button type="button" class="btn btn-ghost btn-sm" data-focus="${fld}">${lab}<span class="sr-only">: ${r.message}</span></button>`
      : r.go.startsWith('#/') ? html`<a class="btn btn-ghost btn-sm" href="${r.go}">${lab}<span class="sr-only">: ${r.message}</span></a>` : '';
    const fineB = canFix && r.canMarkFine && !r.resolved ? html`<button type="button" class="btn btn-quiet btn-sm" data-fine="${r.id}">Mark as fine with a reason<span class="sr-only">: ${r.message}</span></button>` : '';
    const res = String(r.resolution || ''), srcd = res.startsWith(SOURCE_MARK);
    return html`<li class="pub-item" data-sev="${sev}" data-id="${r.id}" id="pub-it-${i}" tabindex="-1">
      <div class="pub-item-h">${raw(ch)}<span class="pub-item-k">${r.xp ? 'Planned experiment' : itemLabel(r, j) || KIND_WORDS[r.kind] || 'Check'}</span>${raw(r.source ? srcLinkUrl(r.source) : '')}</div>
      <p class="pub-item-m">${zoneFix(r.message, doc)}</p>
      ${raw(r.id === 'title-same' ? sameNamesHtml(doc, j, r.message) : '')}
      ${raw(ttTitleItem(j, r) ? html`<p class="pub-item-f">TikTok has no title, so this line is not posted on TikTok. Tubeline's review still reads the take's title for every platform, so it is listed here; it goes out with the YouTube upload only.</p>` : '')}
      ${raw(fixShown && !r.resolved && !/^Nothing to do/i.test(fix) ? html`<p class="pub-item-f">${zoneFix(fix, doc)}</p>` : '')}
      ${raw(r.resolved ? html`<p class="pub-item-r">${srcd ? `You added a source: “${res.slice(SOURCE_MARK.length)}”. Tubeline does not open it; it goes out on your word.` : `Marked as fine by you. ${res ? `Your reason: “${res}”` : 'No reason kept.'}`}</p>` : '')}
      ${raw(goB || srcB || fineB ? html`<div class="pub-item-a">${raw(srcB)}${raw(goB)}${raw(fineB)}</div>` : '')}</li>`;
  };
  let i = 0;
  const grp = (k, w, list, sub) => list.length ? html`<div class="pub-igroup" data-k="${k}"><h3>${w} <span class="pub-count">${list.length}</span></h3>${raw(sub ? html`<p class="pub-why">${sub}</p>` : '')}<ul class="pub-items">${list.map(r => raw(item(r, i++)))}</ul></div>` : '';
  const none = !c.all.length;
  return html`<section class="card pub-sec pub-checks" id="pub-checks" aria-labelledby="pub-checks-h" tabindex="-1">
    <div class="pub-checks-h"><h2 id="pub-checks-h">Before you send</h2><p class="pub-checks-n">${none ? (j.status === 'review' ? 'Checking…' : 'Nothing to look at') : countWords(c)}</p></div>
    ${raw(none ? html`<p class="small muted">${j.status === 'review' ? 'Tubeline is checking this take, its settings and the account.' : 'Tubeline found nothing to look at.'}</p>` : '')}
    ${raw(grp('needs', 'Needs you', c.needs, 'Sending waits until each one is dealt with.'))}${raw(grp('look', 'Look at this', c.looks, 'These do not stop sending.'))}${raw(grp('unchecked', 'Not checked', c.unchecked, 'Tubeline could not check these. They do not stop sending.'))}${raw(grp('fine', 'Fine', c.fine, ''))}</section>`;
}
/* ---------- R40: every upload with the same title, named in full ----------
 * The title judge (titles.js titleWords) names as many uploads as fit in a check's sentence and counts the rest ("; and 2 more"),
 * and a line kept short elsewhere can cut a project's name ("What if the Moon disappeared…"), which then fits the example and its
 * practice copies alike. The judge says "the caller names them elsewhere on the screen": here, under the item, with the judge's own
 * list and the shared naming (titles.js uploadsWords: projects in full, takes and versions grouped). Only when a name is left out. */
const quoted = (s) => `“${String(s ?? '').replace(/“/g, '‘').replace(/”/g, '’')}”`;
function sameUploads(doc, j) {
  if (j?.platform !== 'youtube') return [];
  try { return PUB.titleItemOf(j, doc)?.check?.same || []; } catch { return []; }
}
function namesLeftOut(msg, list) {
  const m = String(msg || '');
  return list.length > 0 && (/\band \d+ more\b/.test(m) || /…/.test(m) || !list.every(x => m.includes(quoted(x.video))));
}
function sameNamesWords(doc, j, msg) {
  const list = sameUploads(doc, j); if (!namesLeftOut(msg, list)) return '';
  return `${list.length === 1 ? 'The upload' : `All ${list.length} uploads`} on ${j.account || 'your channel'} with this title: ${TITLES.uploadsWords(list)}.`;
}
const sameNamesHtml = (doc, j, msg) => { const w = sameNamesWords(doc, j, msg); return w ? html`<p class="pub-item-f pub-item-names">${zoneFix(w, doc)}</p>` : ''; };
/** R37: an item about the title on a TikTok job (the engine reads the take's title for both platforms; TikTok posts none). */
const ttTitleItem = (j, r) => j?.platform === 'tiktok' && /^(own-|title-)/.test(String(r?.id || '')) && /^The title\b/.test(String(r?.message || ''));
/* a review item's own source (a first-party page) */
function srcLinkUrl(u) { const s = String(u || ''); return /^https:\/\//.test(s) ? `<a class="pub-src" href="${esc(s)}" target="_blank" rel="noopener noreferrer">Source<span class="sr-only"> (opens in a new tab)</span></a>` : ''; }

/* ---------- after sending: status ---------- */
function stepsOf(doc, j) {
  const st = j.status, yt = j.platform === 'youtube', pr = j.processing, fs = st === 'failed' ? (j.failedStep || 'uploading') : '';
  /* nothing is sent on the phone route: the second step is his, and it says so ("Your turn", never "Now", which read as "posted now") */
  if (j.action === 'phone') return [{ k: 'ready', name: 'Made ready for your phone (nothing sent to TikTok)', state: 'done' },
    st === 'live' ? { k: 'posted', name: 'Marked as posted by you, from the TikTok app', state: 'done' }
      : { k: 'posted', name: 'You post it in the TikTok app, then mark it as posted here', state: st === 'cancelled' ? 'skip' : st === 'missed' ? 'missed' : 'yours' }];
  const end = ['scheduled', 'live', 'private_done'].includes(st);
  const upDone = end || st === 'processing' || pr === 'processing' || pr === 'succeeded' || fs === 'processing' || fs === 'cover';
  const procDone = end || pr === 'succeeded' || fs === 'cover';
  /* R44: a failed upload whose file WAS sent (it then did not arrive) says so on its step, with the bar full: "Failed 0%" stood
   * beside text saying the file was sent. One that stopped before the file was sent keeps "Failed" and how far it got. */
  const lastTry = fs === 'uploading' ? uploadsOf(j).tries.slice(-1)[0] : null, lost = !!lastTry?.sent && lastTry.arrived === false;
  const steps = [
    { k: 'uploading', name: yt ? 'Uploading' : 'Sending to TikTok', state: lost ? 'lost' : fs === 'uploading' ? 'failed' : st === 'uncertain' ? 'checking' : st === 'uploading' ? 'now' : upDone ? 'done' : 'wait', bar: true,
      pct: st === 'uploading' || st === 'uncertain' ? j.progress : upDone || lost ? 100 : fs === 'uploading' ? (j.progress || 0) : 0,
      note: lost ? `The file was sent, then ${yt ? 'YouTube' : 'TikTok'} did not have it when Tubeline checked.` : fs === 'uploading' ? 'It stopped before the whole file was sent.' : '' },
    { k: 'processing', name: 'Processing', state: fs === 'processing' ? 'failed' : procDone ? 'done' : st === 'processing' ? 'now' : 'wait', note: yt ? '' : procDone ? 'TikTok finished processing it.' : 'Processing may take a few minutes.' }
  ];
  /* R39: a step's note says what is true at that step, before and after (R38 hid a done step's note but kept its line, so the row
   * stayed tall and empty) */
  if (yt) { const cs = j.coverSet ? 'done' : fs === 'cover' ? 'failed' : pr === 'succeeded' && !end ? 'now' : end ? 'skip' : 'wait';
    steps.push({ k: 'cover', name: 'Cover applied', state: cs, note: cs === 'done' ? 'Applied after YouTube finished processing it.' : cs === 'skip' ? 'Tubeline has no record of the cover being applied.' : 'YouTube takes the cover only after processing.' }); }
  const endName = !yt ? 'Private: Only you' : j.action === 'schedule' ? (j.cancelledAt ? 'Kept private (release cancelled)' : `Scheduled: public at ${when(j.publishAt, doc)}`) : j.action === 'publish' ? 'Live: public' : 'Private: only you can see it';
  /* R44: a scheduled release is set, not done, until its time: "Set: waiting for its time" (it read "Done" before the release) */
  const waitingRelease = yt && st === 'scheduled' && j.action === 'schedule' && !j.cancelledAt;
  steps.push({ k: 'end', name: st === 'live' && j.action === 'schedule' ? 'Live: public (released at its time)' : endName, state: waitingRelease ? 'set' : end ? 'done' : st === 'processing' && (yt ? j.coverSet : pr === 'succeeded') ? 'now' : 'wait',
    note: waitingRelease ? `Private until then. YouTube makes it public at ${when(j.publishAt, doc)} by itself.` : '' });
  return steps;
}
const STEP_WORDS = { missed: ['Missed', 'alert'], done: ['Done', 'check'], set: ['Set: waiting for its time', 'clock'], lost: ['Sent, did not arrive', 'alert'], now: ['Now', 'clock'], yours: ['Your turn', 'clock'], wait: ['Waiting', 'clock'], failed: ['Failed', 'alert'], checking: ['Checking', 'info'], skip: ['Not needed', 'info'] };
function statusHtml(doc, v, j) {
  const st = lineState(doc, v, j.platform, j), steps = stepsOf(doc, j), name = PLATFORM_NAMES[j.platform];
  const moving = MOVING.includes(j.status);
  /* R39: a step's note is always shown, in words true for its state (stepsOf), so its row keeps its height with nothing blank */
  const stepHtml = (s) => { const [w, ic] = STEP_WORDS[s.state] || ['', 'info'];
    return html`<li class="pub-step" data-s="${s.state}" id="pub-step-${s.k}"><span class="pub-step-ic" aria-hidden="true">${raw(icon(ic))}</span><span class="pub-step-t">${s.name}</span><span class="pub-step-w">${w}</span>
      ${raw(s.bar ? html`<span class="pub-step-bar"><span class="prog" role="progressbar" aria-label="Upload progress" aria-valuemin="0" aria-valuemax="100" data-bar="step"><i></i></span><span class="pub-step-pct" aria-hidden="true"></span></span>` : '')}
      ${raw(s.note ? html`<span class="pub-step-n">${s.note}</span>` : '')}</li>`; };
  const tail = [];
  /* every attempt, in order, from the job's own log (R34: after a drop and a failed processing the summary said attempt 3
   * replaced a lost one, and "sent once" stood beside two uploads) */
  const story = attemptsHtml(doc, j); if (story) tail.push(story);
  /* the attempts note above already names a leftover copy of this job: said once, not twice */
  const mine = story ? [] : leftovers(doc, v, j.platform).filter(x => x.job === j), leftW = mine.map(x => leftFor(x, j)).join(' ');
  if (j.status === 'uncertain') tail.push(html`<div class="note warn" id="pub-st-unsure">${raw(icon('info'))}<span><strong>${j.error || 'The answer from YouTube was lost after the file was sent.'}</strong> Tubeline is checking whether the upload arrived before trying again, so it is never uploaded twice. Trying again is not possible until that check is done.</span></div>`);
  /* R38: after a failed processing the attempts note above already says where that copy is; the engine's first sentence (what
   * failed) is enough here, so the Studio copy is not said a third time */
  const failW = j.failedStep === 'processing' && story && j.error ? (String(j.error).match(/^.*?\.(?=\s|$)/) || [j.error])[0] : j.error;
  if (j.status === 'failed') tail.push(html`<div class="note warn" id="pub-st-failed">${raw(icon('alert'))}<span><strong>${failW || 'The last step did not work.'}</strong> ${j.failedStep === 'processing' ? 'Trying again uploads a new copy of the same take and version.' : 'Trying again re-runs only the step that failed.'} Attempts so far: ${j.attempts}.</span></div>`);
  if (j.status === 'missed' && j.action === 'phone') tail.push(html`<div class="note warn" id="pub-st-missed">${raw(icon('alert'))}<span><strong>Missed${/simulated/i.test(j.error || '') ? ' (simulated)' : ''}: nothing was marked as posted${j.publishAt && /simulated/i.test(j.error || '') ? '' : j.publishAt ? ` by ${when(j.publishAt, doc)}` : ''}.</strong> Nothing is ever posted for you. Get it ready again and post it from your phone, or cancel it.</span></div>`);
  else if (j.status === 'missed') tail.push(html`<div class="note warn" id="pub-st-missed">${raw(icon('alert'))}<span><strong>The time passed with nothing sent${j.publishAt ? ` (${when(j.publishAt, doc)})` : ''}.</strong> ${j.error ? j.error + ' ' : ''}Tubeline never posts late on its own: try it now, post it from your phone instead, or cancel it.</span></div>`);
  if (j.status === 'phone') tail.push(html`<p class="small" id="pub-st-phone">${j.publishAt ? `Your reminder: ${when(j.publishAt, doc)}, ${zoneWords(doc)} time (${relTime(j.publishAt, doc)}). ${TIKTOK_NOT_SCHEDULED}: if the time passes with nothing marked as posted, Tubeline marks it Missed and asks you.` : 'No reminder time: it waits until you mark it as posted.'} Nothing is ever posted for you.</p>`);
  if (j.status === 'scheduled') tail.push(html`<p class="small" id="pub-st-sched">YouTube makes it public at ${when(j.publishAt, doc)}, ${zoneWords(doc)} time, by itself; your PC can be off. ${connNow(doc, j) ? `Tubeline cannot keep it private until you ${connNow(doc, j).fix} (see above).` : 'You can keep it private before then.'}${leftW ? ` ${leftW}` : ''}</p>`);
  if (j.status === 'live' && j.platform === 'youtube') tail.push(html`<p class="small" id="pub-st-live">It is public. To change or remove it, use YouTube Studio: Tubeline does not change a video once it is live.${leftW ? ` ${leftW}` : ''}</p>`);
  if (j.status === 'private_done' && j.platform === 'youtube') tail.push(html`<p class="small" id="pub-st-priv">${j.cancelledAt ? 'The release was cancelled: it stays Private.' : 'It is Private: only you can see it, in YouTube Studio.'} To make it public, use YouTube Studio.${leftW ? ` ${leftW}` : ''}</p>`);
  const link = j.action === 'phone' ? '' : j.demo ? html`<p class="pub-nolink">${raw(icon('info'))}<span>${PUB.NO_LINK}.</span></p>`
    : j.url && /^https:\/\//.test(j.url) ? html`<p><a href="${j.url}" target="_blank" rel="noopener noreferrer">Open it on ${SITE[j.platform]}<span class="sr-only"> (opens in a new tab)</span></a></p>` : '';
  const lm = j.action === 'phone' && j.url ? linkMismatch(doc, j, j.url) : '';
  const posted = j.action === 'phone' && j.url ? html`<p class="small">The link you added: <span class="pub-mono">${j.url}</span> (shown as you typed it; the demo cannot open it).</p>${raw(lm ? html`<div class="note warn">${raw(icon('alert'))}<span>${lm}</span></div>` : '')}` : '';
  /* R38: the line is always there (a failed or missed upload keeps its last check), so the page does not move when it changes */
  const checked = moving || !j.doneAt ? html`<p class="pub-checked" id="pub-checked" aria-live="off"><span data-checked-at="${j.lastCheckedAt || ''}">${checkedWords(j)}</span></p>`
    : html`<p class="pub-checked" id="pub-checked">${j.status === 'scheduled' ? 'Uploaded and scheduled' : j.action === 'phone' ? 'Marked as posted' : 'Finished'} ${atWords(j.doneAt, doc)}.</p>`;
  return html`<section class="card pub-sec pub-status" id="pub-status" aria-labelledby="pub-status-h">
    <div class="pub-status-top"><h2 id="pub-status-h" tabindex="-1">Status on ${name}</h2>${raw(chip(st.words, st.kind))}</div>
    ${raw(j.auto ? html`<p class="small muted">${autoSentWords(j)}</p>` : '')}
    <ol class="pub-steps">${steps.map(s => raw(stepHtml(s)))}</ol>
    ${raw(checked)}${raw(tail.join(''))}${raw(link)}${raw(posted)}
    ${raw(j.demo && j.action !== 'phone' ? html`<p class="xs faint">In the live workspace your PC does the upload, and nothing moves while it is off. In this demo nothing moves while this page is closed.</p>` : '')}
    ${raw(logHtml(doc, j))}</section>`;
}
/** The attempt of his last "Try again" on this job, or 0. Only he tries again (automation never does, publish-demo.js
 *  automationPlanFor: "it does not try again by itself"); store.js retryJob logs "Trying again (attempt N)". */
function retriedBy(j) {
  let n = 0; for (const l of j?.log || []) { const m = /^Trying again \(attempt (\d+)\)/.exec(String(l?.text || '')); if (m) n = Number(m[1]); }
  return n;
}
/** Who sent a job automation sent, and what happened since, in its true words (R37: a Failed job, and one he had tried again
 *  himself, still read "Scheduled by Tubeline (automation)"). */
function autoSentWords(j) {
  const n = retriedBy(j);
  const head = j.status === 'scheduled' && !n ? 'Scheduled by Tubeline (automation) under your rules, after you approved the take.'
    : 'Sent by Tubeline (automation) under your rules, after you approved the take.';
  const again = n ? ` You tried it again yourself (attempt ${n}).` : '';
  const stop = j.status === 'failed' ? ' It failed, and Tubeline (automation) does not try again by itself: press Try again if you want to.' : '';
  return head + again + stop;
}
/** Every attempt of this take and version, one line each, then how many copies reached the platform and which are still in
 *  YouTube Studio although YouTube could not process them. '' for one clean upload (nothing to explain) or a phone job. */
function attemptsHtml(doc, j) {
  if (j.action === 'phone') return '';
  const u = uploadsOf(j), P = SITE[j.platform];
  if (!(u.tries.length > 1 || u.tries.some(x => x.dropped || x.stopped || x.procFailed))) return '';
  const last = u.tries[u.tries.length - 1], sim = (x) => x.sim ? ' (simulated)' : '';
  const line = (x) => {
    const n = `Attempt ${x.n}`, now = x === last && MOVING.includes(j.status);
    if (x.stopped) return `${n}: stopped before the file was sent, so nothing arrived.`;
    if (!x.sent) return now ? `${n}: uploading now.` : `${n}: the file was not sent.`;
    if (x.dropped && x.arrived === false) return `${n}: the connection dropped after the file was sent${sim(x)}. Tubeline checked your channel: the video was not there.`;
    if (x.dropped && x.arrived == null) return `${n}: the connection dropped after the file was sent${sim(x)}. Tubeline is checking whether it arrived.`;
    const got = x.dropped ? `the connection dropped after the file was sent${sim(x)}; Tubeline checked your channel and the video had arrived, so it was not sent again` : 'the file arrived';
    /* where that copy is now is the one sentence above the list (R38: it was said three times on one screen) */
    if (x.procFailed) return `${n}: ${got}, but YouTube could not process it${sim(x)}.`;
    if (now) return `${n}: ${got}; ${P} is processing it now.`;
    return `${n}: ${got}${x.processed || ['scheduled', 'live', 'private_done'].includes(j.status) ? `, and ${P} processed it` : ''}.`;
  };
  const lost = u.tries.filter(x => x.sent && x.arrived === false).length, unsure = u.tries.filter(x => x.sent && x.arrived == null).length;
  const t = takeOf((doc.videos || []).find(x => x.id === j.videoId), j), L = u.part.label || t?.label || '';
  const what = L ? `Take ${L}, version ${u.part.version || j.version}` : `Version ${j.version}`;
  /* R37: how many copies, in the engine's own words (platformRecord's copiesWords), with the take and version named once; and
   * the copies YouTube could not process, the engine's sentence for this version, never cut at its first colon */
  const rec = PUB.platformRecord(doc, j.videoId).entries.find(x => x.jobId === j.id);
  const sum = rec?.copiesWords ? `${what}: ${low1(rec.copiesWords)}`
    : `${what} ${u.copies === 1 ? `reached ${P} once` : u.copies ? `was uploaded to ${P} ${u.copies} times` : unsure ? `may have reached ${P}: Tubeline is checking` : `has not reached ${P}`}${u.sends > 1 ? ` (the file was sent ${u.sends} times${lost ? `; ${lost} did not arrive` : ''})` : ''}.`;
  const v = (doc.videos || []).find(x => x.id === j.videoId);
  const left = v ? leftovers(doc, v, j.platform).filter(x => x.job === j && Number(x.version) === Number(u.part.version || j.version)).map(leftBare).join(' ') : '';
  const bad = !!left;
  return html`<div class="note${bad ? ' warn' : ''} pub-tries" id="pub-tries">${raw(icon(bad ? 'alert' : 'info'))}<div class="pub-copies-b"><p><strong>${sum}</strong>${left ? ` ${left}` : ''}</p>
    <ol class="pub-tries-l small">${u.tries.map(x => raw(html`<li>${line(x)}</li>`))}</ol></div></div>`;
}
/** "Last checked 3 s ago · checks every 5 s while this page is open (demo)": the engine's words ('' before the first check). */
const checkedWords = (j) => PUB.checkWords(j, Date.now());
/* store.setPublishFields logs field keys ("You changed madeForKids"): shown in words */
const LOG_FIELDS = { title: 'the title', description: 'the description', captionFile: 'the caption file', madeForKids: 'made for kids', synthetic: 'altered or synthetic content',
  paidPlacement: 'paid product placement', visibility: 'who can see it', publishAt: 'the time', tz: 'the time zone', action: 'how it goes out' };
/* R40: the store's line for a confirmed send ("Uploading as Private, to be released at the time you set") never said who confirmed
 * it or which button: said here as "You confirmed “Schedule”: …" (job.auto says automation confirmed it; the demo's own made-up
 * records were confirmed by nobody, so they keep the plain line). */
/* (the engine writes the release time into the Schedule line: "Uploading as Private, to be released at Fri, Dec 11, 5:00 PM, …") */
const CONFIRM_LINES = [[/^Uploading as Private(?: \(demo\b|$)/, 'upload_private'], [/^Uploading as Private, to be released at /, 'schedule'], [/^Uploading to publish right away/, 'publish'],
  [/^Posting as Only you/, 'private_post'], [/^Ready for you to post from your phone\. Nothing was sent to TikTok\.$/, 'phone']];
const ANSWER_KEYS = ['madeForKids', 'synthetic', 'paidPlacement'];
/** R40: the value a "You changed" line set, where the screen can know it: the newest change of that answer is the job's value now,
 *  when nothing later changed it (no later change of it by him, no set-up-again that cleared answers, no standing answers,
 *  automation choosing how it goes out). Else '' (an older change: "changed again later" is said instead). */
function changedTo(j, k, idx) {
  const later = (j.log || []).slice(idx + 1).map(x => String(x?.text || ''));
  if (later.some(t => { const m = /^You changed (.+)$/.exec(t); return m && m[1].split(', ').includes(k); })) return { again: true };
  if (ANSWER_KEYS.includes(k)) {
    if (later.some(t => /^Your answers for .+? are not carried over: |^Answered from your standing answers/.test(t))) return {};
    return j[k] === true || j[k] === false ? { to: j[k] ? 'Yes' : 'No' } : {};
  }
  if (k === 'action') {
    if (later.some(t => /^Tubeline \(automation\) (chose how it goes out|picked your next free posting window)/.test(t))) return {};
    return ACTION_NAMES[j.action] ? { to: `“${ACTION_NAMES[j.action]}”` } : {};
  }
  return {};
}
const logText = (j, t, entry) => {
  t = String(t || '');
  /* the engine writes a simulated problem's name in lower case ("youtube cannot process the file"): its own name is shown */
  const pm = /^(Simulated problem(?: set for its step)?: )(.+?)( \(demo\)\..*)$/.exec(t);
  if (pm) { const P = (PUB.PROBLEMS || []).find(x => x.label.toLowerCase() === pm[2]); if (P) return pm[1] + probLabel(P, j.platform) + pm[3]; }
  const cf = CONFIRM_LINES.find(([re]) => re.test(t));
  if (cf && j.variantId && cf[1] === j.action) return `${j.auto ? 'Tubeline (automation) confirmed' : 'You confirmed'} “${ACTION_NAMES[j.action]}”${j.auto ? ' under your rules' : ''}: ${low1(t)}`;
  const m = /^You changed (.+)$/.exec(t); if (!m) return t;
  const log = j.log || [], idx = entry ? log.indexOf(entry) : log.map(x => x?.text).lastIndexOf(t);
  return 'You changed ' + andList(m[1].split(', ').map(k => {
    const name = k === 'description' && j.platform === 'tiktok' ? 'the caption' : LOG_FIELDS[k] || k;
    const c = idx >= 0 ? changedTo(j, k, idx) : {};
    return c.to ? `${name} to ${c.to}` : c.again ? `${name} (changed again later)` : name;
  })); };
function logHtml(doc, j) {
  const list = (j.log || []).slice().reverse();
  if (!list.length) return '';
  const KW = { ok: ['Done', 'ok'], warn: ['Note', 'warn'], bad: ['Problem', 'bad'], info: ['', 'idle'] };
  return html`<details class="pub-log" id="pub-log"${raw(S.logOpen ? ' open' : '')}><summary id="pub-log-s">What happened (${list.length} ${list.length === 1 ? 'entry' : 'entries'})</summary>
    <ol class="pub-log-l">${list.map(l => raw(html`<li><span class="pub-log-t">${when(l.at, doc)}</span><span class="pub-log-x">${raw(KW[l.kind]?.[0] ? chip(KW[l.kind][0], KW[l.kind][1]) + ' ' : '')}${zoneFix(logText(j, l.text, l), doc)}</span></li>`))}</ol></details>`;
}
function phoneHtml(doc, v, t, j, info) {
  const tk = j.tiktok, cap = j.description || '', done = j.status === 'live';
  const settings = [
    ['Who can see it', tk.privacy ? PRIVACY_WORDS[tk.privacy] : 'your choice in the app (you did not pick one here)'],
    ['Comment, Duet, Stitch', `Comment ${tk.allowComment ? 'on' : 'off'}, Duet ${tk.allowDuet ? 'on' : 'off'}, Stitch ${tk.allowStitch ? 'on' : 'off'}`],
    ['AI-generated label', tk.aigc === true ? 'turn it on' : tk.aigc === false ? 'leave it off' : 'you did not answer'],
    ['Commercial content', tk.commercial.on ? `on: ${andList([tk.commercial.yourBrand && 'Your brand', tk.commercial.branded && 'Branded content'].filter(Boolean)) || 'tick one'}` : 'off'],
    ['Cover', `the frame at ${formatTime((tk.coverMs || 0) / 1000)}`]
  ];
  /* step 4: the hint and the link's error share one place (publishing.css .pub-ttlink-msg), as tall as the taller of the two, so
   * the error coming and going never moves "Mark as posted" (R36: on a phone the first tap missed it when the error cleared) */
  return html`<section class="card pub-sec pub-phone" id="pub-phone" aria-labelledby="pub-phone-h"><h2 id="pub-phone-h" tabindex="-1">${done ? 'Posted from your phone' : 'Post it from your phone'}</h2>
    ${raw(done ? html`<p>You marked it as posted ${j.doneAt ? atWords(j.doneAt, doc) : ''}. Nothing was sent to TikTok by Tubeline.</p>` : html`<p>Nothing was sent to TikTok. Do these in the TikTok app, then mark it as posted here.</p>`)}
    <div class="pub-field"><div class="pub-lab"><label for="pub-f-copy">1. The caption</label><span class="pub-count-c">${cap.length.toLocaleString()} of 2,200</span></div>
      <textarea class="pub-in" id="pub-f-copy" rows="4" readonly>${cap}</textarea>
      <div class="row-flex"><button type="button" class="btn btn-ghost btn-sm" data-copy="pub-f-copy">Copy the caption</button><span class="small muted" id="pub-copy-say" aria-live="polite"></span></div></div>
    <div class="pub-field"><p class="pub-lab-p">2. The video file</p>${raw(phoneFileHtml(doc, v, t))}</div>
    <div class="pub-field"><p class="pub-lab-p">3. Pick these in the app</p><dl class="kv">${settings.map(([k, w]) => raw(html`<dt>${k}</dt><dd>${w}</dd>`))}</dl></div>
    ${raw(done ? '' : html`<div class="pub-field" role="group" aria-labelledby="pub-ttpost-h"><p class="pub-lab-p" id="pub-ttpost-h">4. Mark it as posted</p>
      <label class="pub-ttlink-lab" for="pub-f-ttlink">TikTok link (optional)</label>
      <input class="pub-in" id="pub-f-ttlink" type="url" inputmode="url" autocomplete="off" placeholder="https://…" aria-describedby="pub-ttlink-n${S.posted ? ' pub-ttlink-e' : ''}"${raw(S.posted ? ' aria-invalid="true"' : '')}>
      <div class="pub-ttlink-msg${S.posted ? ' has-err' : ''}">
        <p class="xs faint" id="pub-ttlink-n">Paste the link from the TikTok app's Share button, or leave it empty.${j.demo ? ' The demo keeps it as text and cannot check it.' : ''}</p>
        <p class="pub-err" id="pub-ttlink-e"${raw(S.posted ? ' role="alert"' : ' aria-hidden="true"')}>${S.posted || 'That does not look like a TikTok link. Leave it empty or paste the link from the TikTok app.'}</p></div>
      <div class="row-flex"><button type="button" class="btn btn-primary" data-act="posted">Mark as posted</button><button type="button" class="btn btn-quiet btn-sm" data-act="cancel">Cancel this post</button></div></div>`)}</section>`;
}
/** The release time a scheduled upload was sent with, in words: the job's own, else the engine's log line (cancelling the release
 *  clears job.publishAt), or ''. */
function releaseSent(doc, j) {
  if (j.publishAt) return `${when(j.publishAt, doc)}, ${zoneWords(doc)} time`;
  const l = (j.log || []).find(x => /^Scheduled: Private until /.test(x.text || ''));
  const m = l ? /^Scheduled: Private until (.+?), then YouTube/.exec(l.text) : null;
  return m ? zoneFix(m[1], doc).replace(/ \((.+) time\)$/, ', $1 time') : '';
}
/** What the upload was SENT with (never rewritten afterwards: R34, a release that went public changed this to "Public"), and
 *  where it stands now, on its own line. */
function sentAsRow(doc, j) {
  if (j.action === 'schedule') { const r = releaseSent(doc, j); return `Private, with a release time: YouTube makes it public at ${r || 'the time set'}`; }
  return j.action === 'publish' ? `${VIS_WORDS.public}, right away` : VIS_WORDS.private;
}
function nowRow(doc, j) {
  const d = j.demo ? ' (demo)' : '';
  if (j.status === 'scheduled') return `Private until ${when(j.publishAt, doc)}, ${zoneWords(doc)} time${d}`;
  /* a scheduled one went public at its release time (doneAt stays the time it was uploaded and scheduled) */
  const since = j.action === 'schedule' && j.publishAt ? j.publishAt : j.doneAt;
  if (j.status === 'live') return `${VIS_WORDS.public}${since ? ` since ${when(since, doc)}` : ''}${j.action === 'schedule' ? ': YouTube released it at its time' : ''}${d}`;
  if (j.status === 'private_done') return j.cancelledAt ? `${VIS_WORDS.private}: you cancelled the release ${atWords(j.cancelledAt, doc)}${d}` : `${VIS_WORDS.private}${d}`;
  /* R38: after a failed processing the Uploads row below says where that copy is: here only what failed (said once) */
  const err = j.failedStep === 'processing' && j.error ? (String(j.error).match(/^.*?\.(?=\s|$)/) || [j.error])[0] : j.error;
  if (j.status === 'failed') return `Not finished: ${inSentence(err || 'the last step did not work')}`.replace(/\.?$/, '.');
  return lineState(doc, (doc.videos || []).find(x => x.id === j.videoId) || {}, j.platform, j).words;
}
function sentHtml(doc, v, t, j, info) {
  if (j.status === 'cancelled') return '';
  const yt = j.platform === 'youtube', phone = j.action === 'phone', rows = [];
  /* who sent it: the owner confirmed it, or automation sent it under his rules (he never confirmed that one) */
  if (j.auto) rows.push(['Who sent it', `Sent by Tubeline (automation) under your rules${j.confirmedAt ? `, ${atWords(j.confirmedAt, doc)}` : ''}${retriedBy(j) ? `. You tried it again yourself (attempt ${retriedBy(j)})` : ''}`]);
  /* R36: the demo's own records were never confirmed by him (platformRecord's "demo record") */
  else if (!j.variantId) rows.push(['Who sent it', 'Demo record: made up for the demo, not sent by you or by Tubeline']);
  else rows.push([phone ? 'Made ready by you' : 'Confirmed by you', j.confirmedAt ? atWords(j.confirmedAt, doc) : '—']);
  rows.push([phone ? 'Account to post to' : 'Account', j.account || '—']);
  if (yt) { rows.push(['Title', j.title || '—']); rows.push(['Sent as', sentAsRow(doc, j)]); rows.push(['Now', nowRow(doc, j)]); }
  else rows.push(['How', ACTION_NAMES[j.action] || '—']);
  if (yt) { rows.push(['Made for kids', answerFrom(j, 'madeForKids')]); rows.push(['Altered or synthetic', answerFrom(j, 'synthetic')]); rows.push(['Paid product placement', answerFrom(j, 'paidPlacement')]); rows.push(['Caption file', j.captionFile ? 'Yes' : 'No']); }
  else {
    /* R40: which kind of commercial content, as the confirm said it (ttSettingsDl), never a bare "On" */
    const cm = j.tiktok.commercial || {}, kinds = andList([cm.yourBrand && 'Your brand (“Promotional content”)', cm.branded && 'Branded content (“Paid partnership”)'].filter(Boolean));
    const inApp = phone ? ' (you set it in the TikTok app)' : '';
    rows.push(['Who can see it', j.tiktok.privacy ? `${PRIVACY_WORDS[j.tiktok.privacy] || j.tiktok.privacy}${inApp}` : phone ? 'Not chosen here: your choice in the TikTok app' : 'Not chosen']);
    rows.push(['AI-generated label', `${tri(j.tiktok.aigc)}${j.tiktok.aigc == null ? '' : inApp}`]); rows.push(['Commercial content', `${cm.on ? `On: ${kinds || 'nothing ticked'}` : 'Off'}${inApp}`]);
  }
  /* how many times this take and version reached the platform, and any copy YouTube could not process that is still there */
  const u = phone ? null : uploadsOf(j), mine = phone ? [] : leftovers(doc, v, j.platform).filter(x => x.job === j);
  const clean = u && u.sends <= 1 && u.copies <= 1 && !u.failed.length;
  /* R37: the engine's count (platformRecord's copiesWords) and its own sentence for each copy left behind, whole: this version's
   * without its name (the record names it), an earlier version's with it (R36 cut each at its first colon: "Nothing is really
   * there), sent as Private") */
  const rec = PUB.platformRecord(doc, v.id).entries.find(x => x.jobId === j.id), P = yt ? 'YouTube' : 'TikTok';
  /* R38: one upload that the check found missing is said as that (it read "Not known yet" after "the video is not there"); one
   * still being checked says so. The counts are the engine's record (platformRecord: copies, lost, unsure). */
  const none = (rec?.lost || u?.tries.some(x => x.sent && x.arrived === false)) && !(rec?.copies || u?.copies) ? `Did not reach ${P}: Tubeline checked your channel's latest uploads${j.demo ? ' (demo)' : ''}, and the video is not there.`
    : (rec?.unsure || u?.tries.some(x => x.sent && x.arrived == null)) && !(rec?.copies || u?.copies) ? `Not known yet: Tubeline is checking your channel's latest uploads to see whether it arrived.` : '';
  if (u && u.sends) rows.push(['Uploads', clean ? (u.copies ? 'Once' : none || 'Not known yet') : [rec?.copiesWords || none, ...mine.map(x => leftFor(x, j))].filter(Boolean).join(' ') || none || 'Not known yet']);
  /* two separate allowances, never one total (R34: "used: 51" added the upload's 1 to the cover's 50) */
  const units = yt ? unitsLine(j) : '';
  if (units) rows.push(['YouTube daily allowance used', units]);
  const { list: fine, off } = sentOnWord(doc, v, t, j);
  const head = phone ? 'What Tubeline made ready for your phone' : yt ? 'What was sent to YouTube' : 'What was sent to TikTok';
  const what = j.variantId ? `take ${t?.label || ''}, version ${j.version}` : 'it';
  const done = ['scheduled', 'live', 'private_done'].includes(j.status);
  /* R36: how many copies reached the platform, from the engine's one record (platformRecord): never "can never be sent twice", and
   * never "it will not make a second copy" while a failed copy is still there. R37: the Uploads row above says the count and the
   * copies left behind; this line does not say them again. */
  const once = phone ? 'Nothing was sent to TikTok by Tubeline: you post it yourself, in the TikTok app.'
    : done && clean ? `${cap1(what)} reached ${P} once. Tubeline sends it again only if you send it again yourself.`
    : done ? 'Tubeline sends it again only if you send it again yourself.'
    /* the copy YouTube could not process is said once in this record (the Uploads row) and once under Status, not again here (R38) */
    : j.status === 'failed' ? `Not finished. ${j.failedStep === 'processing' ? 'Try again uploads a new copy of the same take and version.' : 'Try again re-runs only the step that failed.'}`
    : 'Not finished yet.';
  return html`<section class="card pub-sec" aria-labelledby="pub-sent-h"><h2 id="pub-sent-h">${head}</h2>
    <dl class="kv">${rows.map(([k, w]) => raw(html`<dt>${k}</dt><dd>${w}</dd>`))}</dl>
    ${raw(j.description ? html`<details class="pub-desc-d"><summary>${yt ? 'Description' : 'Caption'} (${j.description.length.toLocaleString()} characters)</summary><p class="pub-pre small">${j.description}</p></details>` : '')}
    ${raw(fine.length ? html`<p class="small"><strong>${phone ? 'On your word when you made it ready' : j.auto ? 'On your word when Tubeline (automation) sent it' : 'On your word when you sent it'}:</strong></p><ul class="pub-fine-l small">${fine.map(x => raw(html`<li>${zoneFix(x.main, doc)}${raw(x.why ? html` <span class="faint">${x.why}</span>` : '')}</li>`))}</ul>` : '')}
    ${raw(off.length ? html`<p class="xs faint">${ttOffNote(doc, v, off)}</p>` : '')}
    <p class="xs faint">${once}</p></section>`;
}
/** R39: what went out on his word with a sent job, as the confirm he accepted listed it (publish-demo.js effectWords, onWord: the
 *  status block listed only what he marked as fine, one item where the confirm had two). Read from the review items the job was
 *  sent with (a sent job keeps them as they were), in the engine's kinds: lines he wrote, with his reason or source; his Studio
 *  decisions carried; Studio's checks still open (they went out as they were) or decided in Studio; anything he marked as fine
 *  here. Then Studio's record of his watching, said as it is now: Tubeline keeps no copy of it from the moment it was sent.
 *  On TikTok, what TikTok does not carry (the title, the cover) is left out, as on the review. {list: [{main, why}], off}. */
function sentOnWord(doc, v, t, j) {
  const why = (r) => { const s = String(r.resolution || ''); return s.startsWith(SOURCE_MARK) ? `You added a source: “${s.slice(SOURCE_MARK.length)}”. Tubeline does not open it.` : `Marked as fine by you. ${s ? `Your reason: “${s}”` : 'No reason kept.'}`; };
  /* made ready for his phone is not sent: what was still open is said as it was when he made it ready */
  const openW = j.action === 'phone' ? 'Still open when you made it ready: ' : 'Still open, went out as it is: ';
  const out = [];
  for (const r of j.reviewItems || []) {
    const id = String(r.id || ''), sev = r.severity, m = String(r.message || '');
    if (id.startsWith('own-') && sev === SEVERITY.BLOCK) { if (r.resolved) out.push({ main: m, why: why(r) }); }
    else if ((id.startsWith('own-') || id === 'title-same') && sev === SEVERITY.INFO) out.push({ main: m, why: id === 'title-same' && r.resolved ? why(r) : '' });
    else if (id.startsWith('claims-') && sev !== SEVERITY.BLOCK) out.push({ main: sev === SEVERITY.WARN ? m.replace(/^To look at in Studio: /, openW) : m, why: '' });
    else if (r.canMarkFine && r.resolved) out.push({ main: m, why: why(r) });
  }
  /* watching: the engine's own sentence, only while the take still has the cut that was sent */
  if (t && j.variantId === t.id && (Number(t.version) === Number(j.version) || keptSince(t, j.version))) {
    let w = ''; try { w = (PUB.effectWords(j, j.action || 'upload_private', doc).onWord || []).find(x => /^Watching: /.test(x)) || ''; } catch { w = ''; }
    if (w) out.push({ main: w.replace(/^Watching: /, 'Watching, as Studio records it now: '), why: '' });
  }
  const keys = ttOffKeys(doc, j), hit = (x) => keys.find(k => wordKey(x).startsWith(k.key));
  return { list: keys.length ? out.filter(x => !hit(x.main)) : out, off: out.map(x => hit(x.main)).filter(Boolean) };
}
/** R39: the engine's daily-allowance sentence (publish-demo.js unitsUsed), with each check of the channel's latest uploads after a
 *  dropped connection counted in the shared 10,000 (1 unit each, as reading a video list costs: docs/PROVIDERS.md 4a). The engine
 *  counts the upload and the cover only, so after a check it said "none yet" of the 10,000. Lead request: count it there. */
const CHECK_LINE = /^Checked your channel's latest uploads: /;
function unitsLine(j) {
  const u = PUB.unitsUsed(j), w = String(u.words || ''); if (!w) return '';
  const n = (j.log || []).filter(l => CHECK_LINE.test(String(l?.text || ''))).length;
  if (!n || /your channel/i.test(w)) return w;   // the engine counts it itself
  const part = n === 1 ? 'the check of your channel 1' : `the checks of your channel ${n}`;   // one list of the channel's uploads, 1 unit each
  if (/none yet of the 10,000 units a day everything else shares/.test(w)) return w.replace('none yet of the 10,000 units a day everything else shares', `${n} of the 10,000 units a day everything else shares (${part})`);
  return w.replace(/([\d,]+) of the 10,000 units a day everything else shares \(([^)]*)\)/, (m, k, parts) => `${(Number(String(k).replace(/,/g, '')) + n).toLocaleString('en-US')} of the 10,000 units a day everything else shares (${parts}, ${part})`);
}
/** A TikTok link that names another account than the one this was made ready for: the words to say, or ''. */
function linkMismatch(doc, j, url) {
  const m = /tiktok\.com\/@([\w.]+)/i.exec(String(url || '')); if (!m) return '';
  const acct = String(j.account || doc.connections?.tiktok?.account || ''), a = /@([\w.]+)/.exec(acct);
  if (!a || a[1].toLowerCase() === m[1].toLowerCase()) return '';
  return `This link is for @${m[1]}, not ${acct}, the account you made this ready for. The demo cannot check what is at the link.`;
}
const tri = (b) => b === true ? 'Yes' : b === false ? 'No' : 'Not answered';
/** A simulated problem's name for this platform: TikTok has accounts, not channels (R39: the engine names one problem "Another
 *  channel is connected" for both). Lead request: the engine's own TikTok name. */
const probLabel = (x, p) => x?.key === 'wrong_channel' && p === 'tiktok' ? 'Another account is connected' : String(x?.label || '');
/** The engine's "Try a problem (demo)" menu for this job: [{key, label, what, ok, why}], Put it back last when something can be undone. */
const problemList = (doc, j) => PUB.problemOptions(j, doc);
function tryHtml(doc, j) {
  if (!j || !j.demo || doc.mode !== 'demo') return '';
  const list = problemList(doc, j); if (!list.length) return '';
  /* R37: which simulated problem is on, said outside the box with its Put it back (it was inside the closed box, unnamed).
   * R44: each problem on now has its own Put it back, which undoes only that one and says so; a connection problem shows only on
   * this platform's jobs, and the note is kept on the job he tried it on (another job of the platform shows the banner above). */
  const ons = problemsOn(doc, j), on = ons.map(x => x.text);
  const fit = list.filter(x => (!x.platform || x.platform === j.platform) && !x.key.startsWith('put_back'));
  /* R40: say who set it. The demo sets one by itself on the example project's first YouTube upload (the engine's log says so);
   *  "you set" was wrong for that one. */
  const row = (x) => html`<li><span>${x.text}${x.by === 'demo' ? ' (set by the demo itself: this is the example project\'s first YouTube upload, so it shows how Tubeline checks before trying again)' : ''}</span> <button type="button" class="btn btn-ghost btn-sm" data-problem="${x.back}">Put it back<span class="sr-only">: ${x.name}</span></button></li>`;
  const mine = ons.filter(x => x.by === 'you'), demos = ons.filter(x => x.by === 'demo');
  const head = mine.length && demos.length ? 'Simulated problems on now (demo)' : demos.length ? 'Simulated problem the demo set by itself (demo)' : mine.length === 1 ? 'Simulated problem you set (demo)' : 'Simulated problems you set (demo)';
  const note = ons.length ? html`<div class="card pub-try-on" id="pub-try-on"><p class="small"><strong>${head}:</strong> each Put it back undoes only the one beside it.</p><ul class="pub-try-onl small">${ons.map(x => raw(row(x)))}</ul></div>` : '';
  return note + html`<details class="card pub-try" id="pub-try"${raw(S.tryOpen ? ' open' : '')}><summary id="pub-try-s"><strong>Try a problem (demo)</strong> <span class="faint">${on.length ? `Set now: ${on.join('; ')}.` : 'Simulated: nothing real happens.'}</span></summary>
    <p class="small">Each one shows how Tubeline handles a problem, so you can see it before it happens for real. A problem about the upload waits for its step. Nothing real happens.</p>
    <ul class="pub-try-l">${fit.map((x, i) => raw(html`<li><button type="button" class="btn btn-ghost btn-sm" data-problem="${x.key}"${raw(x.ok ? '' : ` disabled aria-describedby="pub-try-w${i}"`)}>${probLabel(x, j.platform)} (simulated)</button>${raw(x.what ? html`<span class="small muted">${x.what}</span>` : '')}${raw(!x.ok && x.why ? html`<span class="xs pub-try-w" id="pub-try-w${i}">Not now: ${inSentence(x.why)}</span>` : '')}</li>`))}</ul></details>`;
}
/** The simulated problems on now, by name (the engine's problemsOnJob). */
function activeProblems(doc, j) {
  return problemsOn(doc, j).map(x => x.text);
}
/** The simulated problems on this job now: [{text, name, by: 'you' | 'demo', back}], from the engine (problemsOnJob): a
 *  connection problem on this job's platform only, while the connection still shows it; a problem set for this upload's step;
 *  a rights or policy problem on this review. */
function problemsOn(doc, j) {
  const c = doc.connections?.[j.platform] || {}, P = SITE[j.platform], was = doc.ui?.pubProblem?.[j.platform] || {};
  return PUB.problemsOnJob(doc, j).map(x => ({ ...x,
    text: x.key === 'signin_expired' ? `${x.name}: your ${P} sign-in shows as expired`
      : x.key === 'wrong_channel' ? `${x.name}: ${P} is connected to ${c.account || 'another one'} instead of ${was.account || 'yours'}`
      : x.scope === 'step' ? `${x.name}: it happens when the upload reaches that step`
      : `${x.name}: nothing is sent while it is open` }));
}
function histHtml(doc, v, p, j) {
  const old = olderJobs(doc, v, p, j); if (!old.length) return '';
  /* R37: each one's count in the engine's own words (platformRecord), never a sentence of this screen's */
  const recs = PUB.platformRecord(doc, v.id).entries, recOf = (o) => recs.find(x => x.jobId === o.id), cur = currentJob(doc, v, p);
  return html`<details class="card pub-hist" id="pub-hist"${raw(S.histOpen ? ' open' : '')}><summary id="pub-hist-s"><strong>${j === cur ? 'Earlier' : 'Other jobs'} on ${PLATFORM_NAMES[p]}</strong> <span class="faint">${plural(old.length, 'job', 'jobs')} for other takes or versions, or removed</span></summary>
    <ol class="pub-hist-l">${old.map(o => { const s = lineState(doc, v, p, o), t = takeOf(v, o), last = (o.log || [])[o.log.length - 1];
      return raw(html`<li><div class="pub-hist-h"><strong>${t ? `Take ${t.label}, version ${o.version}` : `Version ${o.version}`}</strong>${raw(chip(s.words, s.kind))}</div>
        ${raw(o.status !== 'cancelled' && !PUB_OPEN.includes(o.status) && o.confirmedAt ? html`<p class="small">${o.action === 'phone' ? 'Made ready for your phone by you' : `Sent${p === 'youtube' && o.title ? ` as “${o.title}”` : ''}, ${o.auto ? 'by Tubeline (automation) under your rules' : 'confirmed by you'}`} ${atWords(o.confirmedAt, doc)}</p>` : '')}
        ${raw(s.at ? html`<p class="small muted">${s.at}</p>` : '')}${raw(last ? html`<p class="small">${when(last.at, doc)}: ${zoneFix(logText(o, last.text, last), doc)}</p>` : '')}
        ${raw(recOf(o)?.copiesWords ? html`<p class="small">${recOf(o).copiesWords}</p>` : '')}
        ${raw(leftovers(doc, v, p).filter(x => x.job === o).map(x => html`<p class="small pub-left">${leftFor(x, o)}</p>`).join(''))}
        ${raw(OLDER_SHOWN.includes(o.status) || o === cur ? html`<p><a class="pub-linkbtn" href="${jobHref(doc, v, o, p)}">${open(o) ? 'Open its review' : 'See its status'}<span class="sr-only">: ${t ? `take ${t.label}, version ${o.version}` : `version ${o.version}`}</span></a></p>` : '')}
        ${raw(staleCopies(doc, v, p).includes(o) ? staleHtml(doc, v, o) : '')}
        ${raw(o.status === 'scheduled' && p === 'youtube' && !staleCopies(doc, v, p).includes(o) ? keepBtn(doc, o, 'Keep it private (cancel the release)', jobFullName(doc, o)) : '')}</li>`); })}</ol></details>`;
}

/* ---------- the action panel (desktop: beside the form; phone: a bar above the tab bar) ---------- */
/** The send panel's one button: what to do next, or the action itself. Everything about whether an action can go out now comes
 *  from the engine (actionBlock); a refusal that a field on this screen fixes takes him to that field. */
function sendGuard(doc, j) {
  /* R36: "Fix N items first" counts what the chip and the list count (needsYou), the chosen way out's refusal included */
  const c = itemsOf(j, doc), act = j.action, own = c.stop && c.needs.length === 1 && c.needs[0] === c.stop ? [] : c.needs;
  if (j.status === 'held') {
    /* a sign-in or channel problem: the button goes where it is fixed */
    const h = c.needs.find(r => r.kind === 'account' && String(r.go || '').startsWith('#/settings')), cn = h ? connNow(doc, j) : null;
    if (h) return { label: cn && h.id === 'conn' ? cn.label : goLabel(h), href: h.go, why: zoneFix(j.holdReason, doc) };
    return { label: 'See why it is on hold', focus: c.needs.length ? 'pub-it-0' : 'pub-sec-account', why: zoneFix(j.holdReason, doc) };
  }
  if (ttDeadEnd(doc, j)) return { label: 'Untick Branded content', act: 'unbrand', focus: 'pub-f-branded', why: DEAD_END };
  if (own.length) return { label: `Fix ${plural(own.length, 'item', 'items')} first`, focus: 'pub-it-0', why: '' };
  const v = (doc.videos || []).find(x => x.id === j.videoId) || {};
  const aw = j.platform === 'youtube' ? (j.auto ? autoNextWords(doc, v, j) : autoLeavesWords(doc, v, j)) : '';
  /* R40: automation's words are not a refusal: they go in the panel's automation line (actHtml), never amber under the button */
  if (!act) return { label: 'Choose how it goes out', focus: 'pub-g-action', why: '', auto: aw };
  if (j.status !== 'ready') return { label: 'Checking…', disabled: true, why: 'Tubeline is checking it. This takes a moment.' };
  /* the engine refuses the chosen action: the same item "Before you send" lists, with the button that fixes it */
  if (c.stop) return { label: c.stop.button, act: c.stop.act || '', focus: c.stop.focus, why: c.stop.why };
  return { label: ACTION_BUTTON[act] || 'Send…', send: true, why: '', auto: aw };
}
/* TikTok's declaration, with links to the two policies it names (TikTok's Content Sharing Guidelines ask for these links) */
const MUC_URL = 'https://www.tiktok.com/legal/page/global/music-usage-confirmation/en';
const BCP_URL = 'https://www.tiktok.com/legal/page/global/bc-policy/en';
const extLink = (u, w) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(w)}<span class="sr-only"> (opens in a new tab)</span></a>`;
const declareHtml = (branded) => branded ? `By posting, you agree to TikTok's ${extLink(BCP_URL, 'Branded Content Policy')} and ${extLink(MUC_URL, 'Music Usage Confirmation')}` : `By posting, you agree to TikTok's ${extLink(MUC_URL, 'Music Usage Confirmation')}`;
function actHtml(doc, v, t, j, info) {
  if (!j) return '';
  const name = PLATFORM_NAMES[j.platform], st = lineState(doc, v, j.platform, j);
  if (open(j)) {
    const c = itemsOf(j, doc), g = sendGuard(doc, j), tt = j.platform === 'tiktok', branded = tt && j.tiktok.commercial.on && j.tiktok.commercial.branded;
    const btn = g.disabled ? html`<button type="button" class="btn btn-primary btn-lg pub-go" disabled aria-describedby="pub-act-why">${g.label}</button>`
      : g.send ? html`<button type="button" class="btn btn-primary btn-lg pub-go" data-act="send">${g.label}</button>`
      : g.href ? html`<a class="btn btn-primary btn-lg pub-go" href="${g.href}">${g.label}</a>`
      : g.act ? html`<button type="button" class="btn btn-primary btn-lg pub-go" data-act="${g.act}">${g.label}</button>`
      : html`<button type="button" class="btn btn-primary btn-lg pub-go" data-focus="${g.focus}">${g.label}</button>`;
    /* the time he chose, flagged when it has passed (R38: "You chose: Schedule, Mon, Dec 7" for a time already gone) */
    const timed = (j.action === 'schedule' || j.action === 'phone') && j.publishAt, gone = timed && !(Date.parse(j.publishAt) > Date.now());
    const chose = j.action ? `You chose: ${ACTION_NAMES[j.action]}${timed ? `, ${j.action === 'phone' ? 'reminder ' : ''}${when(j.publishAt, doc)}` : ''}` : 'Nothing chosen yet';
    /* automation's one reason for this upload (the plan's words), said here too unless the button's own note already says it
     * (R38: the side panel was the one surface that never said it) */
    /* R40 (review: long paragraphs stacked under the button, automation's in amber): one short line, the plan's own short words
     * (automationPlanFor .short), with a link to the whole sentence in the note on the page (autoNoteHtml, #pub-auto-note) */
    const ar = autoReason(doc, v, j), plan = ar.words ? PUB.automationPlanFor(doc, v.id) : null, arShort = plan?.short ? `${plan.short.replace(/[.\s]+$/, '')}.` : '';
    const arShown = !!ar.words;
    /* R40: on a phone the bar carries TikTok's declaration only beside the button that posts (Post privately); the side panel
     * always shows it */
    return html`<div class="pub-act-in">
      <div class="pub-act-st" id="pub-act-st" tabindex="-1"><span class="pub-act-p">${name}</span>${raw(chip(st.words, st.kind))}</div>
      <p class="pub-act-n"><a href="#pub-checks" data-focus="pub-checks">${c.all.length ? countWords(c) : j.status === 'review' ? 'Checking…' : 'Nothing to look at'}</a></p>
      <p class="pub-act-c">${chose}${raw(gone ? html` <span class="pub-act-gone">${j.action === 'phone' ? '(that reminder time has passed: pick a new one, or clear it)' : '(that time has passed: pick a later one)'}</span>` : '')}</p>
      ${raw((() => { const ns = xpNotes(doc, v, j); if (!ns.length) return ''; const bad = ns.some(n => n.kind === 'warn');
        return html`<p class="pub-act-xp${bad ? ' is-warn' : ''}"><strong>Planned experiment:</strong> ${bad ? (ns.some(n => n.verdict === 'defeats') ? 'sent as you chose, it can\'t run.' : ns.some(n => n.status === 'cannot') ? 'it can\'t run.' : 'see what it needs before you send.') : 'this choice carries it.'} <a href="#pub-xp" data-focus="pub-xp">Read it</a></p>`; })())}
      ${raw(arShown ? html`<p class="pub-act-auto pub-side-only"><strong>Automation:</strong> ${arShort || ar.words} ${raw(arShort ? html`<a href="#pub-auto-note" data-focus="pub-auto-note">Read why<span class="sr-only">: what automation does with this upload</span></a>` : '')}</p>` : '')}
      <p class="pub-preflight pub-side-only">${PREFLIGHT}</p>
      ${raw(tt && j.action !== 'phone' ? `<p class="pub-declare${j.action === 'private_post' ? '' : ' pub-side-only'}">${declareHtml(branded)}</p>` : '')}
      ${raw(btn)}
      ${raw(g.why ? html`<p class="pub-act-why" id="pub-act-why">${g.why}</p>` : '')}
      ${raw(S.refusal ? html`<p class="pub-err" role="alert">${j.action === 'phone' ? 'Not made ready' : 'Not sent'}: ${S.refusal}</p>` : '')}
      ${raw(tt && j.action === 'private_post' ? html`<p class="xs faint">Processing may take a few minutes after posting.</p>` : '')}
      <button type="button" class="btn btn-quiet btn-sm pub-remove pub-side-only" data-act="remove">Remove this job</button></div>`;
  }
  /* sent: the status and the one next step */
  let next = '', why = '';
  /* while YouTube cannot be reached for it, Try again and Keep it private are refused by the engine: said and disabled here, with
   * the way to sign in, before he presses anything (R34) */
  const cn = connNow(doc, j), signIn = cn ? html`<a class="btn btn-primary btn-lg pub-go" href="#/settings/connections">${cn.label}</a>` : '';
  const rb = ['failed', 'missed'].includes(j.status) ? PUB.providerBlock(j, 'retry', doc) : '';
  if (j.status === 'failed' || j.status === 'missed') {
    const label = j.status === 'failed' ? `Try again (attempt ${nextAttempt(j)})` : j.action === 'phone' ? 'Get it ready again' : 'Try it now';
    if (rb) why = zoneFix(rb, doc);
    next = html`${raw(rb && cn ? signIn : '')}<button type="button" class="btn ${rb ? 'btn-ghost' : 'btn-primary btn-lg'} pub-go" data-act="retry"${raw(rb ? ' disabled aria-describedby="pub-act-why"' : '')}>${label}</button><button type="button" class="btn btn-quiet btn-sm" data-act="cancel">Cancel it</button>`;
  }
  /* the phone screen has its own "Mark as posted" (step 4): the panel, and the bar on one column, point to it (R38: on a phone the
   * bar showed only "See the status" and covered that next step) */
  else if (j.status === 'phone') next = html`<button type="button" class="btn btn-primary btn-lg pub-go" data-focus="pub-f-ttlink">Go to step 4: mark as posted</button>`;
  else if (j.status === 'scheduled' && j.platform === 'youtube') {
    const kb = PUB.providerBlock(j, 'cancel', doc); if (kb) why = zoneFix(kb, doc);
    next = html`${raw(kb && cn ? signIn : '')}${raw(keepBtn(doc, j, 'Keep it private (cancel the release)', jobFullName(doc, j), 'btn btn-ghost pub-go'))}`;
  }
  const say = { uploading: j.action === 'phone' ? 'Getting it ready again. Nothing is sent to TikTok.' : 'Uploading. You can leave this screen; it carries on while the page is open.', processing: j.platform === 'tiktok' ? 'Processing may take a few minutes.' : j.processing === 'succeeded' && j.coverSet ? `Cover applied. ${j.action === 'schedule' ? 'Scheduling it now.' : j.action === 'publish' ? 'Making it public now.' : 'Finishing it as Private now.'}` : j.processing === 'succeeded' ? 'YouTube finished processing it. The cover goes on now.' : 'YouTube is processing it. The cover goes on after.',
    uncertain: 'Tubeline is checking whether the upload arrived before trying again.', live: j.action === 'phone' ? 'Posted from your phone.' : 'It is live.', private_done: j.cancelledAt ? 'The release was cancelled; it stays Private.' : 'Done: it is private.',
    scheduled: `Goes public ${when(j.publishAt, doc)}.`, phone: j.publishAt ? `Your reminder: ${when(j.publishAt, doc)}.` : 'Post it in the TikTok app, then mark it as posted.', missed: j.action === 'phone' ? 'Nothing was marked as posted in time. Nothing is ever posted for you.' : '', failed: '', cancelled: j.sentAt ? 'Cancelled after it failed.' : 'Removed before sending. Nothing was published.' }[j.status] || '';
  const nLeft = leftovers(doc, v, j.platform).filter(x => x.job === j).reduce((n, x) => n + x.attempts.length, 0);
  const leftSay = nLeft && ['scheduled', 'live', 'private_done'].includes(j.status) ? ` ${nLeft === 1 ? 'One more copy, which' : `${nLeft} more copies, which`} YouTube could not process, ${nLeft === 1 ? 'is' : 'are'} still in YouTube Studio.` : '';
  const bar = j.status === 'uploading' && j.action !== 'phone' ? html`<span class="prog pub-act-bar" aria-hidden="true" data-bar="act"><i></i></span>` : '';
  /* with nothing to press, the bar only repeats the status this screen shows: on one column it is not stuck over the page
   * (publishing.css .pub-act-quiet; R36: on a phone "See the status" covered the status it pointed to) */
  return html`<div class="pub-act-in${next ? '' : ' pub-act-quiet'}">
    <div class="pub-act-st" id="pub-act-st" tabindex="-1"><span class="pub-act-p">${name}</span>${raw(chip(st.words, st.kind))}</div>
    ${raw(bar)}${raw(say || leftSay ? html`<p class="pub-act-c">${say}${leftSay}</p>` : '')}
    ${raw(next ? html`<div class="pub-act-btns">${raw(next)}</div>` : '')}
    ${raw(why ? html`<p class="pub-act-why" id="pub-act-why">${why}</p>` : '')}
    <p class="pub-act-n"><a href="#pub-status" data-focus="pub-status-h">See the status</a></p></div>`;
}

/* ---------- the confirm dialog: the exact effect (the engine's effectWords) ---------- */
/** Put the take's own title or description back into its box, as typing would (one step the browser can undo). */
function restoreField(v, j, k) {
  const t = takeOf(v, j) || approvedTake(v), orig = String((k === 'title' ? t?.title : t?.description) || ''), box = document.getElementById(k === 'title' ? 'pub-f-title' : 'pub-f-desc');
  if (!t || !box) return;
  box.focus({ preventScroll: false }); box.select();
  let typed = false; try { typed = document.execCommand('insertText', false, orig); } catch { typed = false; }
  if (!typed || box.value !== orig) { box.value = orig; S.drafts[k] = orig; }
  flushText(k);
  S.ctx.toast(`Take ${t.label}'s ${k === 'title' ? 'title' : j.platform === 'tiktok' ? 'caption' : 'description'} is back. Undo in the box brings your words back.`, { kind: 'ok' });
}
/** R37: an open YouTube review set up for another channel, set up again for the channel connected now, which he confirmed: this
 *  review is removed (kept under Earlier) and a new one is set up by store.ACTIONS.stagePublish for the connected channel, with the
 *  title, the description, the caption file and the answers he gave himself copied over. His standing answers (Settings ›
 *  Automation) and what automation chose are not copied: they were for the other channel. Nothing is sent. */
function canMove(doc, j) {
  const c = doc.connections?.youtube || {};
  return !!j && j.platform === 'youtube' && open(j) && c.status === CONN.OK && !!c.channelId && !!j.channelId && j.channelId !== c.channelId && ytConfirmed(doc);
}
function moveChannel(doc, v, j) {
  if (!canMove(doc, j)) { S.ctx.toast('Confirm the channel connected now in Settings › Connections first.', { kind: 'warn' }); return; }
  const c = doc.connections.youtube, t = takeOf(v, j), stand = fromStanding(j), A = S.ctx.store.ACTIONS;
  const keep = { title: j.title, description: j.description };
  const kept = ['the title', 'the description'], dropped = [];
  if (j.captionFile) { keep.captionFile = j.captionFile; kept.push('the caption file'); }
  for (const [k, w] of STAND) { if (j[k] == null) continue; if (stand.has(k)) dropped.push(`${w} (your standing answer)`); else { keep[k] = j[k]; kept.push(`${w}: ${j[k] ? 'Yes' : 'No'}`); } }
  const chose = autoChoseAction(j);
  if (j.action && !j.auto && !chose) { keep.action = j.action; if (j.publishAt) keep.publishAt = j.publishAt; kept.push(`your choice “${ACTION_NAMES[j.action]}”${j.publishAt && j.action === 'schedule' ? ` at ${when(j.publishAt, doc)}` : ''}`); }
  else if (j.action) dropped.push(`“${ACTION_NAMES[j.action]}”, chosen by Tubeline (automation)`);
  const fine = (j.reviewItems || []).filter(r => r.resolved).length;
  const before = document.activeElement, back = () => { before?.isConnected && before.focus({ preventScroll: true }); };
  return pubDialog({ title: `Set it up for ${c.account}?`, body: html`<p><strong>${v.title}${t ? `, take ${t.label}, version ${j.version}` : ''}</strong> was set up for ${j.account || 'another channel'}. YouTube is connected to ${c.account} now, ${ytConfirmedBy(doc).by === 'owner' ? 'and you confirmed it as the channel to upload to' : ytConfirmedBy(doc).by === 'example' ? 'which is marked as the right channel in the demo\'s example data, not by you' : 'which is marked as the right channel'}.</p>
    <ul class="small"><li>This review is removed (it stays listed under “Earlier on ${PLATFORM_NAMES.youtube}”) and a new one is set up for ${c.account}.</li>
      <li>Copied to it: ${andList(kept)}.</li>
      ${raw(dropped.length ? html`<li>Not copied, so they need you again: ${andList(dropped)}.</li>` : '')}
      ${raw(fine ? html`<li>${plural(fine, 'item you marked as fine is', 'items you marked as fine are')} checked again for the new channel.</li>` : '')}
      <li>Nothing is sent now: the new review waits for you to send it.</li></ul>`,
    actions: [{ label: 'Go back', run: back }, { label: `Set it up for ${c.account}`, primary: true, run: () => {
      S.rendering = true; let id = '', why = '';
      try {
        why = A.cancelJob(j.id) || '';
        if (!why) { id = A.stagePublish(v.id, 'youtube') || ''; if (id) why = A.setPublishFields(id, keep) || ''; }
      } catch (err) { console.warn('move', err); why = why || 'It could not be set up again.'; } finally { S.rendering = false; }
      paint();
      if (!id) { S.ctx.toast(`Not set up again: ${why || 'nothing is approved now.'}`, { kind: 'warn' }); return; }
      S.ctx.toast(why ? `Set up for ${c.account}, but not everything was copied: ${why}` : `Set up for ${c.account}. Nothing was sent.`, { kind: why ? 'warn' : 'ok' });
      setTimeout(() => focusId('pub-acc-h'), 30);
    } }] });
}
/** TikTok's disclosures as he answered them on this screen, for the confirm (R37: the phone confirm left out commercial content). */
function ttSettingsDl(j) {
  const c = j.tiktok?.commercial || {}, ai = j.tiktok?.aigc;
  const cw = c.on ? `On: ${andList([c.yourBrand && 'Your brand (“Promotional content”)', c.branded && 'Branded content (“Paid partnership”)'].filter(Boolean)) || 'nothing ticked yet'}` : 'Off';
  const phone = j.action === 'phone' ? ', set by you in the TikTok app' : '';
  return html`<dt>Commercial content</dt><dd>${cw}${phone}</dd><dt>AI-generated label</dt><dd>${ai === true ? 'Yes' : ai === false ? 'No' : 'Not answered'}${phone}</dd>`;
}
/* ---------- the confirm dialogs' shared parts (R38: they read as one wall of text) ----------
 * The effect first, in full sentences; then what goes with it as a short list; then what goes out on his word, in its own box;
 * then the small print (daily allowance, preflight). Every sentence is the engine's or this screen's, unchanged. */
/** The effect: the first two sentences (what it does, who can see it) as they are, the rest (answers, cover, captions, demo) as a
 *  list; a simulated problem set for this upload stands out. */
function effectHtml(lines, armed = '') {
  const ls = (lines || []).filter(Boolean), lead = ls.slice(0, 2), rest = ls.slice(2);
  return html`${raw(lead.map(l => html`<p class="pub-dlg-l">${l}</p>`).join(''))}${raw(rest.length ? html`<ul class="pub-dlg-more">${raw(rest.map(l => html`<li>${l}</li>`).join(''))}</ul>` : '')}${raw(armed ? html`<p class="pub-dlg-l pub-dlg-armed">${armed}</p>` : '')}`;
}
/** What goes out on his word with this upload (the engine's onWord list: his lines and reasons, checks he marked as fine, checks
 *  still open, what he watched), in its own box. */
const onWordHtml = (word, yt, note = '') => word.length || note ? html`<div class="pub-dlg-own">${raw(word.length ? html`<p><strong>On your word with this ${yt ? 'upload' : 'post'}:</strong></p><ul>${raw(word.map(x => html`<li>${x}</li>`).join(''))}</ul>` : '')}${raw(note ? html`<p class="pub-dlg-off">${note}</p>` : '')}</div>` : '';
/** The small print at the end. */
const dlgSmall = (...ps) => ps.filter(Boolean).map(p => html`<p class="small muted pub-dlg-fine">${p}</p>`).join('');
/** What goes out on his word with job j (the engine's list from e, plus Studio's words for a cut he watched in an earlier
 *  version), each in the owner's time zone. On TikTok, what is not posted there (the title and Studio's checks of the title or the
 *  cover) is left out, as the TikTok review leaves it out (R39: the confirm listed the title line the review says is not posted):
 *  {word, off (the lines left out, as ttOffKeys names them)}. */
function onWordOf(doc, v, t, e, j) {
  const all = [...new Set([...(e?.onWord || []), ...watchLines(doc, v, t || {}).filter(x => x.startsWith('You watched this same cut'))].filter(Boolean))];
  const keys = ttOffKeys(doc, j), hit = (x) => keys.find(k => wordKey(x).startsWith(k.key));
  const word = all.filter(x => !hit(x)).map(x => zoneFix(x, doc));
  /* R40: the title line kept short in this list can leave uploads out or cut a project's name: they are named in full under it */
  const same = j?.platform === 'youtube' ? word.find(x => /word for word the title of/.test(x)) : '';
  return { word, off: all.map(hit).filter(Boolean), names: same ? sameNamesWords(doc, j, same) : '' };
}
/* ---------- R39: what a TikTok post does not carry ----------
 * TikTok has no title, and its cover is a frame of the video (docs/PROVIDERS.md 4b). The engine's review reads the take's title for
 * both platforms, so its "on your word" list (publish-demo.js effectWords) names the title line he wrote and Studio's checks of the
 * title, the cover and originality (which compares the title) for a TikTok post too. ownHtmlTikTok leaves the same ones out. */
const TT_OFF_CHECKS = NOT_ON_TIKTOK.checks;
/** A line's start, for telling which review item an "on your word" line was made from: without the own-line sentence and the
 *  "to look at" prefix the engine swaps. */
const wordKey = (s) => String(s || '').replace(PUB.OWN_LINE, '').replace(/^(To look at in Studio|Still open, goes out as it is|Still open, went out as it is|Still open when you made it ready): /, '').trim();
/** For a TikTok job: the review items about the title or the cover, as [{key (the item's first 100 characters), kind: 'title' (a
 *  title line he wrote), 'cover' (cover text he wrote), 'same' (the title another upload has) or 'check' (Studio's final check of
 *  the title or the cover)}], or [] for YouTube. */
function ttOffKeys(doc, j) {
  if (j?.platform !== 'tiktok') return [];
  const v = (doc.videos || []).find(x => x.id === j.videoId), t = takeOf(v, j);
  const checks = new Set((t?.findings || []).filter(f => TT_OFF_CHECKS.includes(f.check)).map(f => ('claims-' + f.id).slice(0, 80)));
  /* a sent job keeps the items it was sent with; an open one is asked of the engine as it is now */
  let its = j.reviewItems || []; if (open(j)) { try { its = PUB.reviewItems(j, doc); } catch { its = j.reviewItems || []; } }
  return its.map(r => {
    const id = String(r.id || ''), m = /^The (title|cover text)\b/.exec(String(r.message || ''));
    const kind = id.startsWith('own-') && m ? (m[1] === 'title' ? 'title' : 'cover') : id === 'title-same' ? 'same' : checks.has(id) ? 'check' : '';
    return kind ? { key: wordKey(r.message).slice(0, 100), kind } : null;
  }).filter(x => x && x.key);
}
/** The line that says what was left out of a TikTok list (off: ttOffKeys entries), in the words the TikTok review's "What goes out
 *  on your word" block uses (ownHtmlTikTok), or ''. */
function ttOffNote(doc, v, off) {
  const n = (k) => (off || []).filter(x => x.kind === k).length, title = n('title'), cover = n('cover'), same = n('same'), checks = n('check');
  const left = [title ? (title === 1 ? 'the title line you wrote' : `${title} title lines you wrote`) : '', cover ? 'the cover text you wrote' : '',
    same ? 'the title another upload already has' : '', checks ? `${checks} final ${checks === 1 ? 'check' : 'checks'} about the title or the cover` : ''].filter(Boolean);
  if (!left.length) return '';
  const one = (off || []).length === 1, yt = platformsFor(doc, v).includes('youtube');
  return `Not posted on TikTok, so not listed here: ${andList(left)}. TikTok has no title, and its cover is a frame of the video.${yt ? ` ${one ? 'It goes' : 'They go'} out on YouTube only.` : ''}`;
}
/* ---------- R39: a take named with its project ----------
 * The engine's effect sentences name a take as "take B, version 4 of “<the job's title>”" (publish-demo.js effectWords), so the
 * YouTube title stood where the project's name belongs, and on TikTok, which has no title, the take was named by it. Every other
 * place names it "“<project>” (YouTube title “…”)": so does this screen. */
const normT = (s) => String(s || '').replace(/…$/, '').replace(/\s+/g, ' ').trim().toLowerCase();
/** “Project”, with (YouTube title “…”) on YouTube when the title differs from the project's name. */
function projectWords(v, j) {
  const proj = String(v?.title || '').trim(), title = String(j?.title || '').trim();
  return `“${clipW(proj, 100)}”${j?.platform === 'youtube' && title && normT(title) !== normT(proj) ? ` (YouTube title “${clipW(title, 100)}”)` : ''}`;
}
/** One of the engine's sentences with its take named by the project (only where it named it by the job's title or the project). */
function projectNamed(line, v, j) {
  const known = [j?.title, v?.title].map(normT).filter(Boolean);
  return String(line || '').replace(/\b((?:take \w+, )?version \d+) of “([^“”]*)”(?! \(YouTube title)/g, (m, tv, ti) => {
    const n = normT(ti); return n && known.some(k => k.startsWith(n)) ? `${tv} of ${projectWords(v, j)}` : m;
  });
}
/** R40: every copy already on this platform (or on its way), what is left in YouTube Studio, and what sending (or trying again)
 *  does: one warning, the same in the first confirm and in every Try again (attempt 2 dropped it). '' when there is none.
 *  R38 (review: a wall of text, the same copy named twice): each earlier copy is said once, the one that is not the version
 *  approved now in its own words; then once what sending again does. */
function copiesWarnHtml(doc, v, j, again = false) {
  const went = olderJobs(doc, v, j.platform, j).filter(o => ['live', 'private_done', 'scheduled', 'phone', 'uploading', 'processing', 'uncertain'].includes(o.status));
  const stale = staleCopies(doc, v, j.platform).filter(o => o !== j), left = leftovers(doc, v, j.platform);
  if (!went.length && !left.length && !stale.length) return '';
  const plain = went.filter(o => !stale.includes(o));
  const verb = again ? 'Trying again also puts' : j.action === 'phone' ? 'Posting this one too puts' : 'Sending this one too puts';
  return html`<div class="note warn pub-dlg-copies">${raw(icon('alert'))}<div>${raw(plain.length ? html`<p><strong>${andList(plain.map(o => `${verOf(v, o, j)}: ${lineState(doc, v, j.platform, o).words}`))}.</strong></p>` : '')}${raw(stale.map(o => { const w = staleWords(doc, v, o); return html`<p><strong>${w.lead}</strong>${o.status === 'scheduled' && o.platform === 'youtube' ? ` To keep it private, ${again ? 'go back' : 'cancel'} here and press “Keep it private” on this screen.` : ''}</p>`; }).join(''))}${raw(left.map(x => html`<p>${leftFull(x)}</p>`).join(''))}${raw(went.length ? html`<p>${again ? '' : `${verb} another copy on ${j.action === 'phone' ? 'TikTok' : SITE[j.platform]}. `}${j.platform === 'youtube' ? `${again ? 'Trying again' : 'This'} does not replace ${went.length === 1 ? 'it' : 'them'}: to remove an earlier one, use YouTube Studio.` : `${again ? 'Trying again' : 'This'} does not replace ${went.length === 1 ? 'it' : 'them'}: to remove an earlier one, delete it in the TikTok app.`}</p>` : '')}</div></div>`;
}
function openConfirm(doc, v, j) {
  const t = takeOf(v, j) || approvedTake(v), e = PUB.effectWords(j, j.action, doc), yt = j.platform === 'youtube';
  /* the engine refuses this action now: say why on the screen, never offer a confirm button */
  if (e.blocked || !e.confirm) { S.refusal = zoneFix(e.blocked || 'This cannot be sent now.', doc); S.ctx.toast('Not sent: ' + S.refusal, { kind: 'warn' }); paint(); return; }
  const vis = yt ? (j.action === 'publish' ? VIS_WORDS.public : j.action === 'schedule' ? 'Private until the release time, then public' : VIS_WORDS.private)
    : j.action === 'phone' ? (j.tiktok?.privacy ? `${PRIVACY_WORDS[j.tiktok.privacy] || j.tiktok.privacy}, set by you in the TikTok app` : 'Your choice in the TikTok app') : PRIVACY_WORDS.SELF_ONLY;
  const whenW = j.action === 'schedule' ? `${when(j.publishAt, doc)}, ${zoneWords(doc)} time` : j.action === 'phone' ? (j.publishAt ? `Your reminder: ${when(j.publishAt, doc)}, ${zoneWords(doc)} time` : 'When you post it') : 'Now';
  /* what goes out on his word: the engine's list (his lines and reasons, checks he marked as fine, checks still open, what he
   * watched), plus Studio's words for a cut he watched in an earlier version */
  const { word, off, names } = onWordOf(doc, v, t, e, j);
  /* every copy already on this platform (or on its way): the same warning the review screen gives, in every confirm dialog */
  const copies = copiesWarnHtml(doc, v, j);
  /* a simulated problem he set for this upload happens at its step: said before he confirms (R36: Publish did not say it) */
  const armed = armedWords(j);
  /* R47: a planned experiment from Live: what this choice does to it, and (when it defeats it) what happens to it, chosen here */
  const xns = xpNotes(doc, v, j);
  const body = html`${raw(xpDialogHtml(doc, v, j))}${raw(copies)}${raw(phoneFileNote(doc, v, t, j))}<dl class="kv pub-dlg-kv"><dt>Account</dt><dd>${j.account || '—'}</dd><dt>Project</dt><dd>${v.title}</dd><dt>Take</dt><dd>Take ${t?.label || ''}, version ${j.version}</dd>${raw(yt ? html`<dt>Title</dt><dd>${j.title || '—'}</dd>` : html`<dt>Caption</dt><dd>${clipW(j.description, 90) || '—'}</dd>`)}<dt>Who can see it</dt><dd>${vis}</dd>${raw(yt ? '' : ttSettingsDl(j))}<dt>When</dt><dd>${whenW}</dd></dl>
    ${raw(effectHtml(e.lines.map(l => projectNamed(zoneFix(l, doc), v, j)), armed))}
    ${raw(onWordHtml(word, yt, ttOffNote(doc, v, off)))}${raw(names ? html`<p class="pub-dlg-off">${zoneFix(names, doc)}</p>` : '')}
    ${raw(dlgSmall(e.unitsWords, PREFLIGHT))}`;
  const before = document.activeElement;
  /* a release (or reminder) time that passes while this is open: said in the dialog at once, and the send is not tried (R36: it
   * stayed open, and pressing it gave a refusal that did not say why) */
  const tw = timeWatch(doc, j);
  /* ui.dialog runs a choice as soon as it is pressed, and Escape runs the first: Cancel is first */
  /* R44: sent meanwhile from another window (or by automation in this one): said in the dialog at once, and never sent again */
  const sw = sentWatch(j);
  const d = pubDialog({ title: e.title, body, actions: [
    { label: xpDefeated(xns).length ? 'Go back' : 'Cancel', run: () => { tw.stop(); sw.stop(); before?.isConnected && before.focus({ preventScroll: true }); } },
    { label: e.confirm, primary: true, run: () => {
      tw.stop(); sw.stop();
      const gone = sentElsewhere(j);
      if (gone) { S.refusal = ''; S.ctx.toast(SENT_ELSEWHERE[gone], { kind: 'warn' }); paint(); setTimeout(() => focusId('pub-status-h'), 30); return; }
      if (tw.passed()) return timePassed(j, tw);
      const A = S.ctx.store.ACTIONS, why0 = A.confirmSend(j.id, j.action);
      if (why0) {
        /* the engine's own words for what stops it now, where it has them (they name the thing), else the store's */
        const d1 = S.ctx.store.get(), fresh = (d1.publishJobs || []).find(x => x.id === j.id), blk = fresh ? PUB.actionBlock(fresh, j.action, d1) : '';
        const why = zoneFix(blk && blk !== 'Something still needs you in the review.' ? blk : why0, d1);
        S.refusal = why; S.ctx.toast('Not sent: ' + why, { kind: 'warn' }); paint(); return;
      }
      const xpSaid = xpDefeated(xns).length ? applyXpChoices(xpChoicesOf(d, xns)) : '';
      S.refusal = ''; S.ctx.toast(`${j.action === 'phone' ? 'Ready to post from your phone. Nothing was sent to TikTok.' : j.demo ? `${ACTION_NAMES[j.action]}: started (demo, simulated).` : `${ACTION_NAMES[j.action]}: started.`}${xpSaid ? ` ${xpSaid}` : ''}`, { kind: 'ok' });
      setTimeout(() => focusId(j.action === 'phone' ? 'pub-phone-h' : 'pub-status-h'), 30);
    } }] });
  tw.start(d, (dlg) => {
    const b = dlg.querySelector('.dlg-actions button[value="1"]'); if (b) b.textContent = tw.kind === 'release' ? 'Pick a new release time' : 'Pick a new reminder time';
  });
  sw.start(d);
}
/* ---------- sent meanwhile somewhere else (R44) ----------
 * The demo keeps the workspace in this browser's storage, and two windows of it each hold their own copy while open. A Send dialog
 * left open in one window after the same upload was sent from another must say so, not send it a second time. */
const STORE_KEY = 'tl-workspace-v1';
const SENT_ELSEWHERE = {
  window: 'Already sent from another window. Nothing was sent again. Reload this page to see where it is now.',
  here: 'Already sent: it went out while this was open. Nothing was sent again. Its status is on this screen.'
};
/** '' while job j can still be sent; 'here' when this window's copy shows it sent (automation, or another dialog); 'window' when
 *  the copy saved by another window of this browser shows it sent (demo: read from this browser's storage, nothing changed). */
function sentElsewhere(j) {
  const d = S.ctx?.store?.get(), mine = (d?.publishJobs || []).find(x => x.id === j.id);
  if (mine && !PUB_OPEN.includes(mine.status)) return 'here';
  if (d?.mode !== 'demo') return '';
  let saved = null; try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch { saved = null; }
  const there = (saved?.publishJobs || []).find(x => x.id === j.id);
  /* a send this window has not made: confirmed there, at a time this window's copy does not have */
  return there && !PUB_OPEN.includes(there.status) && there.confirmedAt && there.confirmedAt !== mine?.confirmedAt ? 'window' : '';
}
/** Watches a Send dialog while it is open (once a second): when the upload is sent elsewhere, the dialog says so at the top and its
 *  send button becomes "Close" (pressing it sends nothing). */
function sentWatch(j) {
  let timer = 0, said = false;
  const w = {
    stop: () => { clearInterval(timer); timer = 0; },
    start(dlg) {
      if (!dlg) return;
      timer = setInterval(() => {
        if (!dlg.isConnected) return w.stop();
        const gone = sentElsewhere(j); if (!gone || said) return;
        said = true; w.stop();
        const bodyEl = dlg.querySelector('.dlg-body');
        if (bodyEl) { const n = document.createElement('div'); n.className = 'note warn pub-dlg-copies'; n.setAttribute('role', 'alert'); n.innerHTML = `${icon('alert')}<div><p><strong>${esc(SENT_ELSEWHERE[gone])}</strong></p></div>`; bodyEl.prepend(n); bodyEl.scrollTop = 0; }
        const b = dlg.querySelector('.dlg-actions button[value="1"]'); if (b) b.textContent = 'Close';
      }, 1000);
    }
  };
  return w;
}
/* ---------- a time that passes while a dialog is open ---------- */
/** For a job whose action has a time (Schedule's release time, or the reminder for the phone): watches it while a dialog is open.
 *  When it passes, the dialog says so at once (a plain alert at the top) and calls onPass(dialog) to change its button.
 *  {kind ('release'|'reminder'|''), passed(), start(dialog, onPass), stop(), words}. */
function timeWatch(doc, j) {
  const kind = j.action === 'schedule' ? 'release' : j.action === 'phone' && j.publishAt ? 'reminder' : '';
  const at = kind ? Date.parse(j.publishAt) : NaN, wasFuture = Number.isFinite(at) && at > Date.now();
  let timer = 0, said = false;
  const words = kind ? (kind === 'release'
    ? `The release time you picked, ${when(j.publishAt, doc)}, ${zoneWords(doc)} time, has passed while this was open. YouTube makes a video with a past release time Public at once, so Tubeline does not send it. Nothing was sent: pick a new release time.`
    : `Your reminder time, ${when(j.publishAt, doc)}, ${zoneWords(doc)} time, has passed while this was open. Nothing was made ready: pick a new reminder time, or clear it.`) : '';
  const w = {
    kind, words,
    passed: () => !!kind && wasFuture && !(at > Date.now()),
    stop: () => { clearInterval(timer); timer = 0; },
    start(dlg, onPass) {
      if (!kind || !wasFuture || !dlg) return;
      timer = setInterval(() => {
        if (!dlg.isConnected) return w.stop();
        if (!w.passed() || said) return;
        said = true; w.stop();
        const bodyEl = dlg.querySelector('.dlg-body');
        if (bodyEl) { const n = document.createElement('div'); n.className = 'note warn pub-dlg-copies'; n.setAttribute('role', 'alert'); n.innerHTML = `${icon('alert')}<div><p><strong>${esc(words)}</strong></p></div>`; bodyEl.prepend(n); bodyEl.scrollTop = 0; }
        onPass?.(dlg);
      }, 1000);
    }
  };
  return w;
}
/** The time passed before he pressed: nothing is sent, the screen says why, and the time box has the focus. */
function timePassed(j, tw) {
  const d1 = S.ctx.store.get(), fresh = (d1.publishJobs || []).find(x => x.id === j.id) || j;
  S.refusal = zoneFix(PUB.actionBlock(fresh, j.action, d1) || tw.words, d1); S.ctx.toast(tw.kind === 'release' ? 'Not sent: the release time you picked has passed. Pick a new one.' : 'Not made ready: your reminder time has passed. Pick a new one, or clear it.', { kind: 'warn' });
  paint(); setTimeout(() => focusId('pub-f-time'), 30);
}
/** A simulated problem set for this job's next upload (demo only), in one sentence, or ''. The engine's own name and words. */
function armedWords(j) {
  if (!j?.demo || !['drop_found', 'drop_lost', 'processing_failed'].includes(j.problem)) return '';
  const P = (PUB.PROBLEMS || []).find(x => x.key === j.problem); if (!P) return '';
  return `Demo: a simulated problem is set for this upload, “${P.label}”. ${P.what} To skip it, press its own Put it back on this screen (it undoes only this one).`;
}
/** The attempt the next Try again makes. The store counts a job's attempts (retryJob adds one, and logs "Trying again (attempt
 *  N)"), so the button, the dialog and the toast all read the number from there (R36: the toast said 3 while the log said 2). */
const nextAttempt = (j) => (Number(j?.attempts) || 0) + 1;
/** Try again, asked first like every other send (R36: it re-uploaded at once, even a Public upload): what it sends, where, as
 *  what, the attempt, what stays on the channel from earlier attempts, and the daily allowance. Go back is first. A phone job
 *  sends nothing, so it is made ready again at once. */
function retryConfirm(doc, v, j) {
  const A = S.ctx.store.ACTIONS, n = nextAttempt(j), yt = j.platform === 'youtube', P = SITE[j.platform], t = takeOf(v, j);
  const done = () => {
    const why = A.retryJob(j.id), d1 = S.ctx.store.get(), now = (d1.publishJobs || []).find(x => x.id === j.id);
    if (why) { S.ctx.toast(zoneFix(why, d1), { kind: 'warn' }); return; }
    S.ctx.toast(j.action === 'phone' ? 'Ready again to post from your phone. Nothing was sent to TikTok.' : `Trying again (attempt ${now?.attempts ?? n})${j.demo ? ' (demo, simulated)' : ''}.`, { kind: 'info' });
    setTimeout(() => focusId(j.action === 'phone' ? 'pub-phone-h' : 'pub-status-h'), 30);
  };
  if (j.action === 'phone') return done();
  const acct = j.account || doc.connections?.[j.platform]?.account || `your ${P} account`;
  /* R39: named by its project, with the YouTube title beside it (TikTok has no title) */
  const what = `${t ? `take ${t.label}, version ${j.version}` : `version ${j.version}`} of ${projectWords(v, j)}`;
  const u = uploadsOf(j), last = u.tries[u.tries.length - 1];
  const past = j.action === 'schedule' && !(Date.parse(j.publishAt) > Date.now());
  /* R44: what it does to the copies on the platform is ONE sentence, the engine's (retryCopyWords, from platformRecord): never
   * "puts another copy" beside "does not make a second copy" */
  const copyW = PUB.retryCopyWords ? PUB.retryCopyWords(doc, j.id, { studio: false }) : '';   // the warning above names Studio's copies
  const step = `${j.failedStep === 'processing' ? `Uploads a new copy of ${what} to ${acct}` : yt ? `Uploads ${what} to ${acct} again` : `Posts ${what} to ${j.tiktok?.nickname || acct} again, as Only you`}: attempt ${n}.${copyW ? ` ${copyW}` : ''}`;
  void last;
  const effect = !yt ? 'Only you can see it on TikTok.'
    : j.action === 'publish' ? 'Public right away: anyone can watch it.'
    : j.action === 'schedule' ? (past ? `Its release time, ${when(j.publishAt, doc)}, ${zoneWords(doc)} time, has passed, so YouTube makes it Public as soon as it is processed. If you do not want it public now, go back and cancel it instead, then set it up again with a new time.`
      : `Private now; YouTube makes it Public at ${when(j.publishAt, doc)}, ${zoneWords(doc)} time, by itself. You can keep it private before then.`)
    : 'It goes up as Private: only you can see it, in YouTube Studio. Nothing is public.';
  const vis = !yt ? PRIVACY_WORDS.SELF_ONLY : j.action === 'publish' ? VIS_WORDS.public : j.action === 'schedule' ? (past ? `${VIS_WORDS.public} as soon as it is processed` : 'Private until the release time, then public') : VIS_WORDS.private;
  /* the engine's own sentences for the answers that go with it, the cover, the captions, the demo and the daily allowance (asked
   * as if it were ready, so they are the same words the first send's dialog used) */
  let e = null; try { e = PUB.effectWords({ ...j, status: 'ready', problem: j.problem || 'retry' }, j.action, doc); } catch { e = null; }
  const keep = (re) => (e?.lines || []).filter(l => re.test(l)).map(l => projectNamed(zoneFix(l, doc), v, j));
  const lines = [step, effect, ...keep(/^(Your answers go with it|The cover is|Captions are|Demo: nothing is sent)/)].filter(Boolean);
  /* R38: what goes out on his word, as the first send's dialog says it (his lines and reasons, checks he marked as fine, what he
   * watched): trying again sends the same take and version on the same word */
  const { word, off, names } = onWordOf(doc, v, t, e, j);
  const body = html`${raw(copiesWarnHtml(doc, v, j, true))}<dl class="kv pub-dlg-kv"><dt>Account</dt><dd>${acct}</dd><dt>Project</dt><dd>${v.title}</dd><dt>Take</dt><dd>${t ? `Take ${t.label}, version ${j.version}` : `Version ${j.version}`}</dd>${raw(yt ? html`<dt>Title</dt><dd>${j.title || '—'}</dd>` : '')}<dt>Who can see it</dt><dd>${vis}</dd><dt>Attempt</dt><dd>${n}</dd></dl>
    ${raw(effectHtml(lines, armedWords(j)))}
    ${raw(onWordHtml(word, yt, ttOffNote(doc, v, off)))}${raw(names ? html`<p class="pub-dlg-off">${zoneFix(names, doc)}</p>` : '')}
    ${raw(dlgSmall(e?.unitsWords, PREFLIGHT))}`;
  const before = document.activeElement;
  const tw = j.action === 'schedule' && !past ? timeWatch(doc, j) : timeWatch(doc, { ...j, action: '' });
  const d = pubDialog({ title: yt && (j.action === 'publish' || past) ? `Try again, and make it public on ${P}?` : `Try again on ${P}?`, body, actions: [
    { label: 'Go back', run: () => { tw.stop(); before?.isConnected && before.focus({ preventScroll: true }); } },
    { label: `Try again (attempt ${n})`, primary: true, run: () => {
      tw.stop();
      /* the release time passed while this was open: trying again now would make it public at once, which this dialog did not say */
      if (tw.passed()) { S.ctx.toast('Not tried again: the release time passed while this was open, so it would go public at once. Press Try again to see what it does now.', { kind: 'warn' }); paint(); return; }
      done();
    } }] });
  tw.start(d, (dlg) => {
    const b = dlg.querySelector('.dlg-actions button[value="1"]'); if (b) b.textContent = 'Go back and look again';
    const al = dlg.querySelector('[role="alert"] strong'); if (al) al.textContent = `The release time, ${when(j.publishAt, doc)}, ${zoneWords(doc)} time, has passed while this was open: trying again now would make it Public as soon as it is processed. Nothing was sent.`;
  });
}
/** A dialog that asks for a reason (required): Cancel first, so Escape and the safe choice do nothing. */
function reasonDialog({ title, lead, label, confirm, run, placeholder = '' }) {
  const d = document.createElement('dialog'), id = 'pubr-' + Math.random().toString(36).slice(2, 8); d.className = 'dlg pub-dlg'; d.setAttribute('aria-labelledby', id + '-h');
  d.innerHTML = `<form method="dialog" novalidate><h2 id="${id}-h">${esc(title)}</h2><div class="dlg-body"><p>${esc(lead)}</p><label class="pub-dlg-lab" for="${id}-t">${esc(label)}</label>
    <textarea class="pub-in" id="${id}-t" rows="3" maxlength="200" required aria-describedby="${id}-e"${placeholder ? ` placeholder="${esc(placeholder)}"` : ''}></textarea><p class="pub-err" id="${id}-e" hidden>Write a reason first: it is kept with this decision.</p></div>
    <div class="dlg-actions"><button class="btn btn-ghost" value="cancel">Cancel</button><button class="btn btn-primary" value="ok">${esc(confirm)}</button></div></form>`;
  const ta = d.querySelector('textarea'), err = d.querySelector('.pub-err'), before = document.activeElement;
  let done = false;
  const finish = (ok) => { if (done) return; done = true; const r = ta.value.trim(); if (d.open) d.close(); d.remove(); if (ok) run(r); else if (before?.isConnected) before.focus({ preventScroll: true }); };
  d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (e.submitter?.value !== 'ok') return finish(false); if (!ta.value.trim()) { err.hidden = false; ta.setAttribute('aria-invalid', 'true'); ta.focus(); return; } finish(true); });
  d.addEventListener('cancel', (e) => { e.preventDefault(); finish(false); });
  document.body.append(d); d.showModal(); ta.focus(); return d;
}

/* ---------- painting ---------- */
function focusId(id) {
  const el = document.getElementById(id); if (!el) return;
  let target = el;
  if (el.tagName === 'FIELDSET' || el.classList.contains('pub-tri')) target = el.querySelector('input:checked:not([disabled])') || el.querySelector('input:not([disabled])') || el;
  if (!target.matches('a,button,input,select,textarea,summary,[tabindex]')) target.setAttribute('tabindex', '-1');
  /* one column (the send panel is a bar over the bottom of the screen): the box goes to the top, so the bar never covers it */
  const narrow = matchMedia('(max-width: 1179px)').matches, behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (narrow) topOf(el, behavior); else target.scrollIntoView({ block: 'center', behavior });
  target.focus({ preventScroll: true });
}
/** R39: on one column, the field (or item) goes to the top of the screen BELOW the top bar, with its section's heading when it is
 *  the first thing in it ("Who can see it, and what viewers can do" was cut off under the bar on a phone, where the bar wraps
 *  to two rows and is taller than the page's scroll padding). The bar is measured, not assumed. */
function topOf(el, behavior) {
  const fld = el.closest('.pub-field, .pub-item, fieldset') || el;
  const sec = fld.closest('.pub-sec'), grp = fld.closest('.pub-igroup');
  const firstIn = (box, sel) => !!box && box.querySelector(sel) === fld;
  const n = grp && firstIn(grp, '.pub-item') ? grp : sec && !sec.classList.contains('pub-checks') && firstIn(sec, '.pub-field, fieldset') ? sec : fld;
  const bar = document.getElementById('topbar'), barH = bar && getComputedStyle(bar).position !== 'static' ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
  let top = n.getBoundingClientRect().top + scrollY - barH - 12;
  /* R44: on a phone the send panel is a bar stuck over the bottom of the screen. An item's own buttons (Change it, Mark as fine)
   * must end up above it: when the item and its heading do not fit between the two bars, the page goes further down, so the
   * focused item's button is never under the bar. */
  const act = S.root?.querySelector('.pub-act'), cs = act ? getComputedStyle(act) : null;
  if (act && cs.position === 'sticky' && cs.bottom !== 'auto') {
    const limit = innerHeight - (parseFloat(cs.bottom) || 0) - act.getBoundingClientRect().height - 12;
    const btns = [...fld.querySelectorAll('button, a.btn, a.pub-linkbtn')].filter(b => b.getClientRects().length);
    const lastB = btns[btns.length - 1];
    if (lastB) {
      const bBottom = lastB.getBoundingClientRect().bottom + scrollY, fldTop = fld.getBoundingClientRect().top + scrollY - barH - 12;
      /* first only as far as the item's own top; if its button is still under the bar, as far as the button needs */
      if (bBottom - top > limit) top = Math.max(Math.min(fldTop, bBottom - limit), bBottom - limit);
    }
  }
  window.scrollTo({ top: Math.max(0, top), behavior });
}
/** Replace a region only when its HTML changed; keep focus (by id) and the caret in a text box. */
/* R37: the title and description boxes are never replaced while their region is drawn again (a new item under the box, the
 * "Put back" button): everything around the box is, so the box keeps what he typed, his place in it, and the browser's undo. */
const KEEP_BOXES = ['pub-f-title', 'pub-f-desc'];
function keepBox(el, h) {
  const o = KEEP_BOXES.map(id => el.querySelector('#' + id)).find(Boolean); if (!o) return false;
  const tpl = document.createElement('template'); tpl.innerHTML = h;
  const n = tpl.content.querySelector('#' + o.id); if (!n) return false;
  const up = (x, root) => { const out = []; for (let y = x; y && y !== root; y = y.parentNode) out.push(y); return out; };
  const oc = up(o, el), nc = up(n, tpl.content);
  if (oc.length !== nc.length || oc.some((x, i) => x.tagName !== nc[i].tagName) || oc[oc.length - 1].parentNode !== el) return false;
  const sync = (a, b) => { for (const at of [...a.attributes]) if (!b.hasAttribute(at.name) && at.name !== 'data-filled') a.removeAttribute(at.name);
    for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value); };
  oc.forEach((x, i) => sync(x, nc[i]));
  for (let i = 0; i < oc.length; i++) {
    const ox = oc[i], nx = nc[i], op = ox.parentNode, np = nx.parentNode, before = [], after = []; let past = false;
    for (const c of [...np.childNodes]) { if (c === nx) { past = true; continue; } (past ? after : before).push(c); }
    for (const c of [...op.childNodes]) if (c !== ox) op.removeChild(c);
    for (const c of before) op.insertBefore(c, ox);
    for (const c of after) op.appendChild(c);
  }
  return true;
}
function swap(name, h) {
  const el = S.root.querySelector(`[data-r="${name}"]`); if (!el) return false;
  if (S.regions.get(name) === h) return false;
  const a = document.activeElement, inside = a && a !== el && el.contains(a), aid = inside ? a.id : '';
  const typed = inside && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['radio', 'checkbox', 'range'].includes(a.type))) ? a.value : null;
  let sel = null; try { sel = typed != null && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null; } catch { sel = null; }
  /* a control with no id (a link or button): found again by its place and its words */
  const FOC = 'a[href],button,input,select,textarea,summary,[tabindex]';
  const at = inside && !aid ? [...el.querySelectorAll(FOC)].indexOf(a) : -1, words = at >= 0 ? a.textContent : '';
  S.regions.set(name, h); S.swapping = true;
  try { if (!keepBox(el, h)) el.innerHTML = h; } finally { S.swapping = false; }
  el.hidden = !h;
  if (aid) { const n = document.getElementById(aid); if (n) { if (typed != null && 'value' in n) { if (n.value !== typed) n.value = typed; n.dataset.filled = '1'; } n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) try { n.setSelectionRange(sel[0], sel[1]); } catch { /* not a text box */ } } }
  else if (at >= 0) { const n = el.querySelectorAll(FOC)[at]; if (n && n.textContent === words) n.focus({ preventScroll: true }); }
  /* the control he was on is gone (a step moved on, a button became another): the region's next action, never the page top */
  if (inside && !el.contains(document.activeElement)) {
    const vis = [...el.querySelectorAll(FOC)].filter(n => !n.disabled && n.getClientRects().length), box = (n) => n.matches('input:not([type=radio]):not([type=checkbox]):not([type=range]),textarea');
    const next = el.querySelector('.pub-go:not([disabled])') || vis.find(n => !box(n)) || vis[0];
    (next || (el.matches('[tabindex]') ? el : null))?.focus({ preventScroll: true });
  }
  return true;
}
function fillValues(doc, j) {
  if (!j) return;
  const zone = tz(doc);
  /* a box drawn afresh (its region was replaced) is filled even when it has the focus: swap() may have put the focus on it, and
   * an empty title then read "0 of 100" while the job was ready to send (R34). A box he is typing in keeps what he typed. */
  const set = (id, val) => { const n = document.getElementById(id); if (!n) return; if ((!n.dataset.filled || document.activeElement !== n) && n.value !== val) n.value = val; n.dataset.filled = '1'; };
  set('pub-f-title', S.drafts.title ?? j.title);
  set('pub-f-desc', S.drafts.description ?? j.description);
  { const vv = (doc.videos || []).find(x => x.id === j.videoId); set('pub-f-money-prod', S.drafts.moneyProduct ?? vv?.money?.product ?? ''); }
  if (!('publishAt' in S.drafts)) set('pub-f-time', toLocalInput(j.publishAt, zone));
  const said = document.getElementById('pub-time-said'), sh = said ? timeSaidHtml(doc, j) : '';
  if (said && said.dataset.h !== sh) { said.dataset.h = sh; said.innerHTML = sh; }
  /* the earliest time (a minute from now) is set on the field, not drawn into it: a redraw every minute would lose a half-typed time */
  const tn = document.getElementById('pub-f-time'), tmin = toLocalInput(new Date(Date.now() + 60e3).toISOString(), zone); if (tn && tn.min !== tmin) tn.min = tmin;
  set('pub-f-frame', String(S.drafts.coverMs ?? j.tiktok.coverMs ?? 0));
  { const fr = document.getElementById('pub-f-frame'); if (fr) { const v = Number(fr.value) || 0, mx = Number(fr.max) || 0, nm = frameName(v, mx), o = document.getElementById('pub-f-frame-v');
    if (fr.getAttribute('aria-label') !== nm) { fr.setAttribute('aria-label', nm); fr.setAttribute('aria-valuetext', frameWords(v, mx)); }
    if (o && o.textContent !== frameWords(v, mx)) o.textContent = frameWords(v, mx); } }
  if (S.drafts.ttlink != null) set('pub-f-ttlink', S.drafts.ttlink);
  for (const c of S.root.querySelectorAll('.pub-count-c[data-max]')) { const n = document.getElementById(c.id.replace(/-n$/, '')); const w = `${(n?.value || '').length.toLocaleString()} of ${Number(c.dataset.max).toLocaleString()}`; if (c.textContent !== w) c.textContent = w; }
  const st = SENT_STATES.includes(j.status) || j.status === 'cancelled' ? stepsOf(doc, j).find(x => x.bar) : null, pct = Math.round(Math.max(0, Math.min(100, st ? st.pct : j.progress || 0)));
  for (const b of S.root.querySelectorAll('[data-bar]')) {
    const i = b.querySelector('i'), w = `scaleX(${pct / 100})`;
    if (i && i.style.transform !== w) { if (!b.dataset.drawn) { i.style.transition = 'none'; i.style.transform = w; void i.offsetWidth; i.style.transition = ''; b.dataset.drawn = '1'; } else i.style.transform = w; }
    if (b.getAttribute('role') === 'progressbar') b.setAttribute('aria-valuenow', String(pct));
    const t = b.nextElementSibling; if (t?.classList.contains('pub-step-pct')) t.textContent = pct + '%';
  }
}
/* never two paints at once: a change made while painting (a store change from a handler a swap set off) paints again after */
function paint() {
  if (!S.root?.isConnected) return;
  if (S.painting) { S.again = true; return; }
  S.painting = true;
  try {
    let n = 0;
    do { S.again = false; paintOnce(); } while (S.again && ++n < 4);
  } finally { S.painting = false; S.again = false; }
}
/* the boxes he opened or closed, read from the page itself before every paint: the toggle event comes a moment after the click,
 * so a status that moved in between redrew the box closed (R36: an open "Try a problem" collapsed while the upload moved) */
const OPEN_BOXES = [['pub-try', 'tryOpen'], ['pub-hist', 'histOpen'], ['pub-log', 'logOpen'], ['pub-upself', 'upOpen']];
function syncOpen() { for (const [id, k] of OPEN_BOXES) { const n = S.root?.querySelector('#' + id); if (n) S[k] = n.open; } }
/* the "Try a problem" box's open state per screen, for this browser tab only (sessionStorage; nothing about his channel is in it) */
const TRY_KEY = 'tl-pub-try-open';
function tryRemembered(key) { try { return !!JSON.parse(sessionStorage.getItem(TRY_KEY) || '{}')[key]; } catch { return false; } }
function tryRemember(key, on) {
  try { const m = JSON.parse(sessionStorage.getItem(TRY_KEY) || '{}'); if (on) m[key] = 1; else delete m[key]; sessionStorage.setItem(TRY_KEY, JSON.stringify(m)); } catch { /* private mode: only this visit remembers it */ }
}
/* ---------- his place on the page while statuses move (R38) ----------
 * A region is replaced as a whole, so the browser's own scroll anchoring loses the element it held on to, and the page jumped
 * (about 150 px from Uploading to Processing to Live) every time a status moved above where he was reading. Before a paint, the
 * element at the top of the screen is noted (it, and each ancestor with an id or a region name); after it, the first of those
 * still there is put back where it was. publishing.css turns the browser's own anchoring off here, so the two never add up. */
function placeOf() {
  if (S.fresh || !S.root?.isConnected || scrollY < 2 || document.querySelector('dialog[open]')) return null;
  const bar = document.getElementById('topbar'), top = bar && getComputedStyle(bar).position !== 'static' ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
  const col = S.root.querySelector('.pub-main') || S.root.querySelector('.pub-page') || S.root, r = col.getBoundingClientRect();
  const y = Math.max(top + 8, r.top + 1); if (y >= innerHeight - 8 || r.bottom <= y) return null;
  const el = document.elementFromPoint(Math.max(1, Math.min(innerWidth - 1, r.left + 24)), y);
  if (!el || !S.root.contains(el)) return null;
  const chain = [];
  for (let n = el; n && n !== S.root; n = n.parentElement) {
    if (n.id) chain.push(['id', n.id, n.getBoundingClientRect().top]);
    else if (n.dataset?.r) chain.push(['r', n.dataset.r, n.getBoundingClientRect().top]);
  }
  return chain.length ? chain : null;
}
function keepPlace(chain) {
  if (!chain || !S.root?.isConnected) return;
  for (const [k, key, top] of chain) {
    const n = k === 'id' ? document.getElementById(key) : S.root.querySelector(`[data-r="${CSS.escape(key)}"]`);
    if (!n || !S.root.contains(n) || !n.getClientRects().length) continue;
    const d = Math.round(n.getBoundingClientRect().top - top);
    if (Math.abs(d) >= 1) window.scrollTo({ top: scrollY + d, behavior: 'instant' });
    return;
  }
}
/** R39: where the focus goes when the control he was on went away with everything around it (Put it back takes away the banner
 *  or note it sat in; a region emptied): the send panel's status, which is in view beside the form (and in the bar on one column),
 *  else the heading of what he works on next ("Before you send", or the status), on the list "Needs you". Never the page itself. */
function focusFallback() {
  if (!S.root?.isConnected || document.querySelector('dialog[open]')) return;
  const st = S.root.querySelector('#pub-act-st');
  if (st && st.getClientRects().length && getComputedStyle(st).visibility !== 'hidden') { st.focus({ preventScroll: true }); return; }
  const h = ['pub-checks-h', 'pub-status-h', 'pub-phone-h', 'pub-h1', 'pub-g-needs'].map(id => document.getElementById(id)).find(n => n && S.root.contains(n) && n.getClientRects().length);
  if (h) focusId(h.id);
}
function paintOnce() {
  syncOpen();
  const doc = S.ctx.store.get(), place = placeOf(), a0 = document.activeElement, had = !!a0 && a0 !== S.root && S.root.contains(a0);
  /* the control he was on, gone with its whole region: never left on the page itself (R39) */
  const lost = () => { if (had && !S.root.contains(document.activeElement)) focusFallback(); };
  if (!S.vid) { for (const [k, h] of listRegions(doc)) swap(k, h); keepPlace(place); lost(); return; }
  const v = (doc.videos || []).find(x => x.id === S.vid);
  if (!v) return;
  const regs = detailRegions(doc, v, S.p);
  for (const k of S.order) swap(k, regs.get(k) || '');
  const j = shownJob(doc, v, S.p);
  fillValues(doc, j);
  keepPlace(place);
  lost();
  watchHere();
  announce(v, j);
}
/* ---------- R39: the bar at the bottom of a phone screen, never over the step it points to ----------
 * On one column the send panel is a bar stuck to the bottom of the screen. Once a post is ready for his phone, its one button is
 * "Go to step 4: mark as posted", and step 4 (the link box and Mark as posted) is on this same screen: while that step is wholly on
 * screen, clear of the top bar and of where the bar sits, the bar is not stuck over the page (publishing.css .pub-act.is-here), so
 * it never repeats the step right above it. Measured against where the bar would be, so it does not flicker as the bar goes. */
function watchHere() {
  const act = S.root?.querySelector('.pub-act'), go = act?.querySelector('.pub-go[data-focus]');
  const target = go ? document.getElementById(go.dataset.focus)?.closest('.pub-field') || null : null;
  if (S.here && S.here.target === target) return;
  S.here?.io.disconnect(); S.here = null; act?.classList.remove('is-here');
  if (!act || !target || typeof IntersectionObserver !== 'function') return;
  const io = new IntersectionObserver((es) => { if (S.here?.hold) return; const e = es[es.length - 1]; act.classList.toggle('is-here', e.isIntersecting && e.intersectionRatio > 0.97); },
    { rootMargin: '-72px 0px -200px 0px', threshold: [0, 0.5, 0.97, 1] });
  io.observe(target); S.here = { io, target, hold: 0 };
}
/** R40: "Go to step 4" pressed in the bar: the bar lets go of the screen at once, before the page scrolls (it stayed stuck over
 *  step 4 until the scroll settled), and the watcher waits until the scroll has ended, then measures once. The bar sits after the
 *  steps in the page, so letting go moves nothing above it. */
function hereNow(act) {
  const h = S.here; if (!act || !h) return;
  clearTimeout(h.hold); act.classList.add('is-here');
  const done = () => { if (S.here !== h) return; window.removeEventListener('scrollend', done); clearTimeout(h.hold); h.hold = 0;
    const r = h.target.getBoundingClientRect(); act.classList.toggle('is-here', r.top >= 0 && r.bottom <= innerHeight - 200); };
  h.hold = setTimeout(done, 1200); window.addEventListener('scrollend', done, { once: true });
}
function announce(v, j) {
  if (!j) return;
  /* keyed on the words, not the status: a choice can change what is said with the status unchanged, and the old words stayed */
  const st = lineState(S.ctx.store.get(), v, j.platform, j), key = j.id, prev = S.said.get(key);
  S.said.set(key, st.words);
  if (prev && prev !== st.words) { const n = document.getElementById('pub-say'); if (n) n.textContent = `${PLATFORM_NAMES[j.platform]}: ${st.words}.`; }
}
const DETAIL_ORDER = ['head', 'conn', 'take', 'account', 'main-note', 'xp', 'f-title', 'f-desc', 'f-cover', 'f-captions', 'f-file', 'f-audience', 'f-disclose', 'f-privacy', 'f-action', 'f-time', 'f-preview', 'checks', 'flowpre', 'status', 'phone', 'sent', 'try', 'hist'];
/* R38, R39: what needs him comes first on every width; automation is ONE block at the top, one row until he opens its details
 * (at 1440x900 the whole card filled the first screen and pushed the TikTok reviews below the fold) */
const LIST_ORDER = ['head', 'conn', 'auto', 'brands', 'summary', 'g-needs', 'g-progress', 'g-scheduled', 'g-done'];

/* ---------- changes ---------- */
function job() { const doc = S.ctx.store.get(), v = doc.videos.find(x => x.id === S.vid); return v ? shownJob(doc, v, S.p) : null; }
function setFields(patch) {
  const j = job(); if (!j || !open(j)) return;
  const why = S.ctx.store.ACTIONS.setPublishFields(j.id, patch);
  if (why) S.ctx.toast(why, { kind: 'warn' });
  S.refusal = '';
  /* the engine works out the review items again after every change (publish-demo.js startPublishEngine) */
}
function flushText(k) {
  clearTimeout(S.timers[k]); S.timers[k] = 0;
  if (!(k in S.drafts)) return;
  const val = S.drafts[k]; const j = job();
  if (j && open(j) && j[k] !== val) setFields({ [k]: val });
  delete S.drafts[k];
  paint();
}
function flushCover() {
  clearTimeout(S.timers.coverMs); S.timers.coverMs = 0;
  if (!('coverMs' in S.drafts)) return;
  const ms = S.drafts.coverMs; delete S.drafts.coverMs;
  const j = job(); if (j && open(j) && j.tiktok.coverMs !== ms) setFields({ tiktok: { coverMs: ms } });
  paint();
}
/* the time box: kept as typed while he types (each part he fills fires a change), saved 0.7 s after the last change or when he
 * leaves the box, so a half-typed date is never written back into the box */
function flushTime(leaving = false) {
  clearTimeout(S.timers.publishAt); S.timers.publishAt = 0;
  if (!('publishAt' in S.drafts)) return;
  const val = S.drafts.publishAt, box = document.getElementById('pub-f-time');
  /* an empty value while he is still in the box is a date being typed (a part not filled yet): wait for him */
  if (!val && !leaving && box && document.activeElement === box) return;
  delete S.drafts.publishAt;
  const doc = S.ctx.store.get(), j = job(); if (!j || !open(j)) return;
  const iso = val ? fromLocalInput(val, tz(doc)) : null;
  if (val && !iso) return;   // not a whole date and time yet
  if ((iso || null) !== (j.publishAt || null)) setFields({ publishAt: iso, tz: tz(doc) });
  paint();
}
/* Wave 6: what this Short earns from (the video's answer, store.ACTIONS.setVideoMoney); the name a moment after typing stops */
function saveMoney(patch) {
  const why = S.ctx.store.ACTIONS.setVideoMoney(S.vid, patch);
  if (why) S.ctx.toast(why, { kind: 'warn' });
}
function flushMoney() {
  clearTimeout(S.timers.moneyProduct); S.timers.moneyProduct = 0;
  if (!('moneyProduct' in S.drafts)) return;
  const val = S.drafts.moneyProduct; delete S.drafts.moneyProduct; saveMoney({ product: val }); paint();
}
function onInput(e) {
  const n = e.target;
  if (n.matches?.('[data-money-product]')) { S.drafts.moneyProduct = n.value; clearTimeout(S.timers.moneyProduct); S.timers.moneyProduct = setTimeout(flushMoney, 700); return; }
  if (n.id === 'pub-f-ttlink') { S.drafts.ttlink = n.value; if (S.posted) { S.posted = ''; paint(); } return; }
  if (n.dataset.f === 'publishAt') { S.drafts.publishAt = n.value; clearTimeout(S.timers.publishAt); S.timers.publishAt = setTimeout(flushTime, 700); return; }
  if (n.dataset.f === 'title' || n.dataset.f === 'description') {
    const k = n.dataset.f; S.drafts[k] = n.value;
    const c = document.getElementById(n.id + '-n'); if (c) c.textContent = `${n.value.length.toLocaleString()} of ${Number(n.maxLength).toLocaleString()}`;
    clearTimeout(S.timers[k]); S.timers[k] = setTimeout(() => flushText(k), 600);
    return;
  }
  if (n.dataset.tt === 'coverMs') {
    S.drafts.coverMs = Number(n.value) || 0;
    const o = document.getElementById('pub-f-frame-v'), mx = Number(n.max) || 0; if (o) o.textContent = frameWords(S.drafts.coverMs, mx);
    /* R44: the slider's spoken name says the time it is on now, not only its value */
    n.setAttribute('aria-label', frameName(S.drafts.coverMs, mx)); n.setAttribute('aria-valuetext', frameWords(S.drafts.coverMs, mx));
    clearTimeout(S.timers.coverMs); S.timers.coverMs = setTimeout(flushCover, 350);
  }
}
function onChange(e) {
  const n = e.target, f = n.dataset.f, tt = n.dataset.tt, doc = S.ctx.store.get();
  if (n.matches?.('[data-money-kind]')) { saveMoney({ kind: n.value }); return; }
  if (n.matches?.('[data-money-product]')) return flushMoney();
  if (f === 'title' || f === 'description') return flushText(f);
  if (tt === 'coverMs') return flushCover();
  if (f === 'madeForKids' || f === 'synthetic' || f === 'paidPlacement') {
    const patch = { [f]: n.value === 'yes' }, j = job(); if (!j) return;
    return guardAuto(doc, j, { ...j, ...patch }, () => setFields(patch), () => document.getElementById(n.id)?.focus({ preventScroll: true }));
  }
  if (f === 'action') {
    /* a way out TikTok refuses is never chosen, however the choice was made (the radio is disabled): said, and put back */
    const j = job(), no = n.value === 'private_post' ? privatePostWhy(doc, j) : n.value === 'inbox' ? PUB.INBOX_LATER : '';
    if (no) { S.ctx.toast(`Not possible now: ${no}`, { kind: 'warn' }); S.regions.delete('f-action'); paint(); return; }
    return setFields({ action: n.value });
  }
  if (f === 'captionFile') return setFields({ captionFile: n.checked });
  if (f === 'publishAt') { S.drafts.publishAt = n.value; clearTimeout(S.timers.publishAt); S.timers.publishAt = setTimeout(flushTime, 700); return; }
  if (tt === 'privacy') return setFields({ tiktok: { privacy: n.value } });
  if (tt === 'aigc' || f === 'aigc') return setFields({ tiktok: { aigc: n.value === 'yes' } });
  if (tt === 'allowComment' || tt === 'allowDuet' || tt === 'allowStitch') return setFields({ tiktok: { [tt]: n.checked } });
  if (tt === 'commercial.on') return setFields({ tiktok: { commercial: n.checked ? { on: true } : { on: false, yourBrand: false, branded: false } } });
  /* Branded content cannot be "Only you" (TikTok's rule). His choice is never cleared behind his back: the privacy box and the
   * review say "Only you" is not allowed with Branded content, and he picks again or unticks it */
  if (tt === 'commercial.yourBrand' || tt === 'commercial.branded') { const k = tt.split('.')[1]; return setFields({ tiktok: { commercial: { [k]: n.checked } } }); }
}
async function copyFrom(id, sayId = 'pub-copy-say', what = 'the caption') {
  const n = document.getElementById(id), say = document.getElementById(sayId); if (!n) return;
  let ok = false;
  try { await navigator.clipboard.writeText(n.value); ok = true; } catch { try { n.select(); ok = document.execCommand('copy'); } catch { ok = false; } }
  if (say) say.textContent = ok ? (sayId === 'pub-copy-say' ? 'Copied.' : `Copied ${what}.`) : `Could not copy here: select ${what} and copy it yourself.`;
}
function onClick(e) {
  const b = e.target.closest('[data-act],[data-focus],[data-fine],[data-source],[data-problem],[data-keep],[data-copy],[data-hist],[data-auto-tog]'); if (!b || !S.root.contains(b) || b.disabled) return;
  /* the Automation block's details, opened or closed: kept as he left it for this visit (the button keeps the focus: its id) */
  if (b.dataset.autoTog) { S.autoOpen = b.getAttribute('aria-expanded') !== 'true'; paint(); return; }
  const A = S.ctx.store.ACTIONS, doc = S.ctx.store.get(), v = doc.videos.find(x => x.id === S.vid), j = v ? shownJob(doc, v, S.p) : null;
  if (b.dataset.focus) { e.preventDefault(); if (b.matches('.pub-act .pub-go') && S.here?.target?.contains(document.getElementById(b.dataset.focus))) hereNow(b.closest('.pub-act')); return focusId(b.dataset.focus); }
  if (b.dataset.copy) return copyFrom(b.dataset.copy, b.dataset.say || 'pub-copy-say', b.dataset.what || 'the caption');
  /* "See the earlier one": the history box below, opened (an in-page #link would be read as a route) */
  if (b.dataset.hist) { e.preventDefault(); S.histOpen = true; const d = document.getElementById('pub-hist'); if (d) d.open = true; return focusId('pub-hist-s'); }
  if (b.dataset.fine || b.dataset.source) {
    const src = !!b.dataset.source, it = j?.reviewItems.find(r => r.id === (b.dataset.fine || b.dataset.source)); if (!it) return;
    const back = afterResolve(b);
    return reasonDialog(src ? { title: 'Add a source?', lead: `${zoneFix(it.message, doc)} Say where it comes from: a link, or the name of the book or page. Tubeline keeps it with this ${PLATFORM_NAMES[j.platform]} job and does not open it, so the line still goes out on your word.`,
      label: 'Where it comes from', confirm: 'Add the source',
      run: (r) => resolveGuarded(j, it, SOURCE_MARK + r, 'Source added. It goes out on your word.', 'The source could not be added.', back) }
      : it.id === 'title-same' ? titleFineAsk(doc, v, j, it, back)
      : { title: 'Mark as fine?', lead: `${zoneFix(it.message, doc)} Say why it is fine. Your reason is kept with this ${PLATFORM_NAMES[j.platform]} job and shown when you send.`, label: 'Your reason', confirm: 'Mark as fine',
      run: (r) => resolveGuarded(j, it, r, 'Marked as fine, with your reason.', 'It could not be marked as fine.', back) });
  }
  if (b.dataset.problem) {
    if (!j) return; let why = 'The demo engine is not ready yet.';
    try { why = PUB.tryProblem(S.ctx.store, j.id, b.dataset.problem) || ''; } catch (err) { console.warn('tryProblem', err); why = 'That problem could not be tried.'; }
    const k = b.dataset.problem, back = k.startsWith('put_back'), p = back ? null : PUB.PROBLEMS.find(x => x.key === k);
    const wait = ['drop_found', 'drop_lost', 'processing_failed'].includes(k);
    S.ctx.toast(why ? why : back ? `Put back (demo): “${PUB.problemName(k.slice('put_back:'.length), j.platform)}” is undone. Nothing else changed.` : `${p ? probLabel(p, j.platform) : 'Problem'} (simulated): ${wait ? 'it happens at its step.' : 'happening now.'}`, { kind: why ? 'warn' : 'info' });
    /* R39: Put it back takes away the note or banner its button sat in: the focus goes on to what he works on (never the page) */
    if (back && !why) setTimeout(focusFallback, 30);
    return;
  }
  if (b.dataset.keep) {
    const k = doc.publishJobs.find(x => x.id === b.dataset.keep), kv = k && doc.videos.find(x => x.id === k.videoId); if (!k) return;
    const before = document.activeElement, back = () => { before?.isConnected && before.focus({ preventScroll: true }); };
    const kp = PUB.keepPrivateWords(k, doc), name = k.title || (kv ? outTitle(kv) : ''), kt = kv ? takeOf(kv, k) : null;
    /* R38: which upload, in full: the YouTube title alone is the same for three practice copies, so the project, the take and
     * version, the channel and the release time are named too */
    const which = html`<dl class="kv pub-dlg-kv"><dt>Project</dt><dd>${kv?.title || '—'}</dd><dt>Take</dt><dd>${kt ? `Take ${kt.label}, version ${k.version}` : `Version ${k.version}`}</dd><dt>Title on YouTube</dt><dd>${name || '—'}</dd><dt>Channel</dt><dd>${k.account || '—'}</dd><dt>Goes public</dt><dd>${k.publishAt ? `${when(k.publishAt, doc)}, ${zoneWords(doc)} time` : '—'}</dd></dl>`;
    /* YouTube cannot be reached for it: say so, and what still happens, with no button that promises otherwise */
    if (kp.blocked) return pubDialog({ title: 'Cannot keep it private now', body: html`${raw(which)}<p>${zoneFix(kp.blocked, doc)}</p>`,
      actions: [{ label: 'Close', run: back }, ...(connNow(doc, k) ? [{ label: connNow(doc, k).label, primary: true, run: () => S.ctx.go('#/settings/connections') }] : [])] });
    return pubDialog({ title: kp.title || 'Keep it private?', body: html`${raw(which)}${raw(kp.lines.map(l => html`<p>${zoneFix(l, doc)}</p>`).join(''))}`,
      actions: [{ label: 'Leave it scheduled', run: back }, { label: kp.confirm || 'Keep it private', primary: true, run: () => { const why = A.cancelJob(k.id); S.ctx.toast(why ? zoneFix(why, S.ctx.store.get()) : 'The release is cancelled: it stays private.', { kind: why ? 'warn' : 'ok' }); } }] });
  }
  const act = b.dataset.act;
  if (act === 'send' && j) return openConfirm(doc, v, j);
  if (act === 'move-channel' && v && j) return moveChannel(doc, v, j);
  if ((act === 'restore-title' || act === 'restore-desc') && v && j && open(j)) return restoreField(v, j, act === 'restore-title' ? 'title' : 'description');
  /* Wave 5: a suggestion from Live, applied or dropped only by his press */
  if (act === 'sg-apply' && v && j && b.dataset.me) return applySuggestion(v, j, b.dataset.me);
  if (act === 'money-line' && v && j && open(j)) return addMoneyLine(v, j);
  if (act === 'money-line-out' && v && j && open(j)) return moneyLineOut(v, j);
  if (act === 'sg-drop' && b.dataset.me) return dropSuggestion(b.dataset.me);
  /* the list's own Put it back (demo), for the job its banner names */
  if (act === 'put-back' && (b.dataset.job || b.dataset.p)) {
    /* a note kept before R44 does not say which job it was tried on: any demo job on that platform puts it back */
    const jid = (doc.publishJobs || []).some(x => x.id === b.dataset.job) ? b.dataset.job : (doc.publishJobs || []).find(x => x.demo && x.platform === b.dataset.p)?.id || '';
    const w = b.dataset.which || '', jp = (doc.publishJobs || []).find(x => x.id === jid)?.platform || b.dataset.p || 'youtube';
    let why = ''; try { why = PUB.tryProblem(S.ctx.store, jid, w ? `put_back:${w}` : 'put_back') || ''; } catch (err) { console.warn('tryProblem', err); why = 'It could not be put back.'; }
    S.ctx.toast(why || `Put back (demo): “${PUB.problemName(w, jp)}” is undone. Nothing else changed.`, { kind: why ? 'warn' : 'info' });
    if (!why) setTimeout(focusFallback, 30);
    return;
  }
  /* buttons that do what they say (R34: "Untick Branded content" only moved the focus) */
  if (act === 'unbrand' && j) { setFields({ tiktok: { commercial: { branded: false } } }); S.ctx.toast('Branded content is unticked.', { kind: 'ok' }); setTimeout(() => focusId('pub-f-branded'), 30); return; }
  if (act === 'choose-phone' && j) { setFields({ action: 'phone' }); S.ctx.toast('You chose “Post from your phone”.', { kind: 'ok' }); setTimeout(() => focusId('pub-g-action-phone'), 30); return; }
  if (act === 'choose-selfonly' && j) { setFields({ tiktok: { privacy: 'SELF_ONLY' } }); S.ctx.toast('You chose “Only you”.', { kind: 'ok' }); setTimeout(() => focusId('pub-f-privacy'), 30); return; }
  /* R40: setting a review up is always his press (Start the review, or Set this up again): never a side effect of drawing */
  if ((act === 'restage' || act === 'stage') && v) {
    /* the job as it was before (the store changes it in place), so an automation review this ends is said as ended */
    const before = j ? { ...j } : null, wasOpen = !!before && open(before), t = approvedTake(v), id = A.stagePublish(v.id, S.p), d1 = S.ctx.store.get(), now = (d1.publishJobs || []).find(x => x.id === id);
    if (!id || !t) { S.ctx.toast('Nothing is approved now, so there is nothing to set up.', { kind: 'warn' }); return; }
    const ended = wasOpen && before.auto && before.id !== id && (d1.publishJobs || []).find(x => x.id === before.id)?.status === 'cancelled';
    const bt = ended ? takeOf(v, before) : null;
    S.ctx.toast(ended ? `Set up for take ${t.label}, version ${t.version}. Automation's review of ${bt ? `take ${bt.label}, ` : ''}version ${before.version} ended. Nothing was sent.`
      : now && before && now.id === before.id ? `Set up again for take ${t.label}, version ${t.version}. Nothing was sent.` : `Review set up for take ${t.label}, version ${t.version}. Nothing was sent.`, { kind: 'ok' });
    setTimeout(() => focusId('pub-checks-h'), 30); return;
  }
  /* asked first, with what it does, like every other send (R36) */
  if (act === 'retry' && j) return retryConfirm(doc, v, j);
  /* R47: drop a planned experiment, or try one that can't run on the next Short: asked first, as on Live; only his press changes it */
  if (act === 'xp-drop' && b.dataset.id) {
    const id = b.dataset.id, before = document.activeElement, back = () => { before?.isConnected ? before.focus({ preventScroll: true }) : focusFallback(); };
    return pubDialog({ title: 'Drop this experiment?', body: html`<p>It stays on Live as dropped, with no result. Nothing on any video changes, and nothing is sent.</p>`,
      actions: [{ label: 'Keep it', run: back }, { label: 'Drop it', primary: true, run: () => { const w = A.updateExperiment(id, { status: 'dropped' }, 'owner'); S.ctx.toast(w || 'The experiment is dropped. It stays on Live as dropped.', { kind: w ? 'warn' : 'ok' }); setTimeout(focusFallback, 30); } }] });
  }
  if (act === 'xp-next' && b.dataset.id) {
    const id = b.dataset.id, before = document.activeElement, back = () => { before?.isConnected && before.focus({ preventScroll: true }); };
    return pubDialog({ title: 'Try it on the next Short?', body: html`<p>The same idea is made again for your next Short; you choose which Short on Live. This one is dropped, with no result. Nothing is sent.</p>`,
      actions: [{ label: 'Keep it as it is', run: back }, { label: 'Try it on the next Short', primary: true, run: () => { let r = null; try { r = LE.tryOnNext(S.ctx.store, id); } catch (e) { console.warn('Live engine: tryOnNext', e); r = { id: '', why: 'It could not be moved.' }; }
        S.ctx.toast(r.why || 'Created for your next Short (pick it on Live). The one that could not run is dropped.', { kind: r.why ? 'warn' : 'ok' }); setTimeout(focusFallback, 30); } }] });
  }
  /* R47: the suggested time for a planned experiment, only on his press: Schedule is chosen and the time filled in; nothing is sent */
  if (act === 'xp-time' && j && open(j) && b.dataset.at) {
    const at = b.dataset.at; if (!(Date.parse(at) > Date.now())) { S.ctx.toast('That time has passed. Pick a later one.', { kind: 'warn' }); return; }
    delete S.drafts.publishAt; clearTimeout(S.timers.publishAt); setFields({ action: 'schedule', publishAt: at, tz: tz(doc) });
    const n = document.getElementById('pub-f-time'); if (n) n.value = toLocalInput(at, tz(doc));
    S.ctx.toast(`Schedule chosen, to go public ${when(at, doc)}, ${zoneWords(doc)} time. Nothing is sent until you press Schedule.`, { kind: 'ok' });
    paint(); setTimeout(() => focusId('pub-f-time'), 30); return;
  }
  if (act === 'cleartime' && j) { delete S.drafts.publishAt; clearTimeout(S.timers.publishAt); const n = document.getElementById('pub-f-time'); if (n) n.value = ''; setFields({ publishAt: null }); paint(); n?.focus({ preventScroll: true }); return; }
  if (act === 'posted' && j) {
    const url = (document.getElementById('pub-f-ttlink')?.value || '').trim();
    const mark = () => {
      const why = A.markPhonePosted(j.id, url); S.posted = why;
      if (why) { paint(); document.getElementById('pub-f-ttlink')?.focus(); return; }
      delete S.drafts.ttlink; S.ctx.toast('Marked as posted from your phone.', { kind: 'ok' }); setTimeout(() => focusId('pub-status-h'), 30);
    };
    /* asked first, always (R34: one press marked it with no confirm and no way back); a link to another account says so.
     * Go back is first, so Escape changes nothing. A link that is not a TikTok link is refused by the store before this. */
    if (url && !/^https:\/\/(www\.|vm\.|m\.)?tiktok\.com\//.test(url)) return mark();
    const lm = url ? linkMismatch(doc, j, url) : '', before = document.activeElement;
    return pubDialog({ title: lm ? 'A link to another account?' : 'Mark it as posted?', body: html`${raw(lm ? html`<p>${lm}</p>` : '')}<p>Mark it as posted only if you have posted it in the TikTok app to ${j.account || 'your account'}. Tubeline cannot check this${j.demo ? ' (demo)' : ''}.</p>
      <p>${url ? 'The link is kept as you typed it.' : 'No link: you can leave it empty.'} Once marked, Publishing shows it as posted from your phone, and it cannot be taken back here.</p>`,
      actions: [{ label: 'Go back', run: () => { before?.isConnected && before.focus({ preventScroll: true }); } }, { label: lm ? 'Mark as posted anyway' : 'Mark as posted', primary: true, run: mark }] });
  }
  if ((act === 'remove' || act === 'cancel') && j) {
    const sent = !open(j);
    return pubDialog({ title: sent ? 'Cancel it?' : 'Remove this job?', body: html`<p>${sent ? `Nothing more happens on ${PLATFORM_NAMES[j.platform]} for this take. ${j.status === 'phone' ? 'If you already posted it, mark it as posted instead.' : ''}` : `The review for ${PLATFORM_NAMES[j.platform]} is removed. Nothing was sent, and nothing is published. The take stays approved: you can review it again any time.`}</p>`,
      actions: [{ label: sent ? 'Keep it' : 'Keep the job' }, { label: sent ? 'Cancel it' : 'Remove it', primary: true, run: () => { const why = A.cancelJob(j.id); if (why) { S.ctx.toast(why, { kind: 'warn' }); return; } S.ctx.toast(sent ? 'Cancelled. Nothing was published.' : 'Removed. Nothing was sent.', { kind: 'ok' }); if (!sent) S.ctx.go('#/publishing'); } }] });
  }
}
/** R40: Mark as fine on the title item: the same example as Studio's title check (titles.js), and the reason is kept ONCE, with
 *  the take's final checks in Studio when the title going out is the take's own (publish-demo.js resolveTitleSame), so a reason
 *  given here settles it in Studio too and neither screen asks again. */
function titleFineAsk(doc, v, j, it, back) {
  const t = v ? takeOf(v, j) : null, asTake = !!t && TITLES.titleKey(j.title) === TITLES.titleKey(t.title), same = /\bword for word\b/.test(it.message || '');
  return { title: 'Mark the title as fine?', lead: `${zoneFix(it.message, doc)} Say why it is fine. ${asTake ? `Your reason is kept with take ${t.label}'s final checks in Studio, so Studio and Publishing both show it and neither asks again.` : `Your reason is kept with this ${PLATFORM_NAMES[j.platform]} job (the title here is not take ${t?.label || ''}'s own) and shown when you send.`}`,
    label: 'Your reason', confirm: 'Mark as fine', placeholder: same ? TITLES.SAME_PLACEHOLDER : TITLES.NEAR_PLACEHOLDER,
    run: (r) => { const d0 = S.ctx.store.get(), j1 = (d0.publishJobs || []).find(x => x.id === j.id) || j;
      const next = { ...j1, reviewItems: (j1.reviewItems || []).map(x => x.id === it.id ? { ...x, resolved: true, resolution: r } : x) };
      guardAuto(d0, j1, next, () => { if (PUB.resolveTitleSame(S.ctx.store, j1.id, r)) { S.ctx.toast(asTake ? `Marked as fine, with your reason. Kept with take ${t.label} in Studio too.` : 'Marked as fine, with your reason.', { kind: 'ok' }); back(); } else S.ctx.toast('It could not be marked as fine.', { kind: 'warn' }); }, back); } };
}
/** Mark as fine or Add a source, after asking whether it lets automation send it (guardAuto). */
function resolveGuarded(j0, it, resolution, ok, bad, back) {
  const A = S.ctx.store.ACTIONS, doc = S.ctx.store.get(), j = (doc.publishJobs || []).find(x => x.id === j0.id) || j0;
  const next = { ...j, reviewItems: (j.reviewItems || []).map(r => r.id === it.id ? { ...r, resolved: true, resolution } : r) };
  guardAuto(doc, j, next, () => { if (A.resolveReviewItem(j.id, it.id, resolution)) { S.ctx.toast(ok, { kind: 'ok' }); back(); } else S.ctx.toast(bad, { kind: 'warn' }); }, back);
}
/* a details box opened or closed: remembered, so a repaint draws it the same (its summary has an id, so focus stays on it) */
function onToggle(e) {
  const n = e.target; if (!(n instanceof HTMLDetailsElement)) return;
  if (n.id === 'pub-try') { S.tryOpen = n.open; tryRemember(S.openKey, n.open); } else if (n.id === 'pub-hist') S.histOpen = n.open; else if (n.id === 'pub-log') S.logOpen = n.open; else if (n.id === 'pub-upself') S.upOpen = n.open;
}
/** After "Mark as fine" or "Add a source": focus stays where he was working. Under a field, the next item there that still
 *  needs him, else the field itself (filled with exactly what will be sent: fillValues); in "Before you send", the item that
 *  took its place (the next one that needs him), else the send button. Nothing scrolls unless it is out of sight. */
function afterResolve(btn) {
  const fieldBox = btn.closest('.pub-field-items') ? btn.closest('.pub-field')?.querySelector('input.pub-in, textarea.pub-in') : null, fid = fieldBox?.id || '';
  const list = () => [...(S.root?.querySelectorAll('.pub-igroup[data-k="needs"] .pub-item') || [])];
  const at = Math.max(0, list().indexOf(btn.closest('.pub-item')));
  return () => setTimeout(() => {
    if (!S.root?.isConnected) return;
    if (fid) {
      const box = document.getElementById(fid), more = box?.closest('.pub-field')?.querySelector('.pub-field-items .btn');
      (more || box)?.focus({ preventScroll: true });
      return;
    }
    const l = list(), n = l[Math.min(at, l.length - 1)];
    const go = S.root.querySelector('.pub-act .pub-go:not([disabled])') || S.root.querySelector('.pub-act .pub-go');
    const t = n ? n.querySelector('.pub-item-a .btn') || n : go || document.getElementById('pub-checks');
    if (t && !t.matches('a,button,input,select,textarea,summary,[tabindex]')) t.setAttribute('tabindex', '-1');
    t?.focus({ preventScroll: true });
    /* only if it is out of sight: the nearest edge, never the top of the section */
    const r = t?.getBoundingClientRect(); if (r && (r.bottom < 0 || r.top > innerHeight)) t.scrollIntoView({ block: 'nearest' });
  }, 30);
}
/* Enter in the posted-link field presses Mark as posted (it is one field, not a form). Tab out of the title or description saves
 * it first, so the buttons its review adds ("Add a source", "Mark as fine") exist before the next Tab stop is chosen. */
function onKeyDown(e) {
  const f = e.target?.dataset?.f;
  if (e.key === 'Tab' && !e.shiftKey && (f === 'title' || f === 'description') && f in S.drafts) { flushText(f); return; }
  if (e.key === 'Enter' && f === 'publishAt') { flushTime(); return; }
  if (e.key !== 'Enter' || e.target?.id !== 'pub-f-ttlink' || e.isComposing) return;
  const b = S.root?.querySelector('[data-act="posted"]'); if (!b || b.disabled) return;
  e.preventDefault(); b.click();
}
function onFocusOut(e) { if (S.swapping) return; const n = e.target; if (n?.dataset?.f === 'title' || n?.dataset?.f === 'description') flushText(n.dataset.f); else if (n?.dataset?.f === 'publishAt') flushTime(true); }
/* every second: the "Last checked N s ago" words only (no announcement) */
function tick() {
  if (!S.root?.isConnected) return;
  const j = S.vid ? job() : null;
  if (j) for (const n of S.root.querySelectorAll('[data-checked-at]')) { const w = checkedWords(j); if (n.textContent !== w) n.textContent = w; }
  /* a release time that passes while the screen is open: the guard and its words follow */
  if (++S.tick % 15 === 0) paint();
}

export default {
  title: 'Publishing',
  render(el, ctx) {
    this.destroy?.();
    /* the boxes he opened stay open when the same screen is drawn again (a reload of the data); a new screen starts closed */
    const okey = `${ctx.params[0] || ''}?${ctx.query.p || ''}`, same = S.openKey === okey;
    S.ctx = ctx; S.regions = new Map(); S.drafts = {}; S.refusal = ''; S.posted = ''; S.said = new Map();
    /* a new step in history opens at the top (the router restores the place it reads here, right after this) */
    if (arrivedNew()) { try { sessionStorage.removeItem('scroll:' + location.hash); } catch { /* storage off */ } }
    /* R37: the job the address names (an earlier upload opened from the list or the history), else the current one */
    S.jobId = String(ctx.query.job || '');
    /* "Try a problem" stays as he left it on this screen, also after he goes to another screen and comes back (R37: it closed) */
    if (!same) { S.tryOpen = tryRemembered(okey); S.histOpen = false; S.logOpen = false; S.upOpen = false; }
    S.openKey = okey;
    const doc0 = ctx.store.get(), vid = ctx.params[0] || '', v = vid ? (doc0.videos || []).find(x => x.id === vid) : null;
    S.vid = v ? v.id : '';
    if (vid && !v) {
      el.innerHTML = html`<div class="page"><div class="page-head"><div><div class="eyebrow">Publishing</div><h1>This video is not here</h1><p class="muted">It may have been removed, or the address is not right.</p></div></div><a class="btn btn-ghost" href="#/publishing">All of Publishing</a></div>`;
      S.root = null; return;
    }
    if (v) {
      const plats = platformsFor(doc0, v);
      let p = PLATFORMS.includes(ctx.query.p) ? ctx.query.p : '';
      if (!p) p = plats.find(q => lineState(doc0, v, q, currentJob(doc0, v, q)).group === 'needs') || plats[0] || 'youtube';
      S.p = p;
      /* R40: opening this screen never changes anything. An approved take with no review here yet shows "Start the review", which
       * he presses (data-act="stage"); drawing the screen used to set the review up itself, and that handed a job automation had
       * picked up, while it was paused, over to a take he approved during the pause */
    }
    S.order = S.vid ? [...DETAIL_ORDER, 'act'] : LIST_ORDER;
    const root = document.createElement('div'); root.className = 'pub' + (S.vid ? ' pub-detail' : ' pub-list');
    root.innerHTML = S.vid
      ? `<div class="page pub-page"><div data-r="head"></div><div class="pub-grid"><div class="pub-main">${DETAIL_ORDER.slice(1).map(k => `<div data-r="${k}" class="pub-r" hidden></div>`).join('')}</div><aside class="pub-act" data-r="act" aria-label="Send"></aside></div><p class="sr-only" id="pub-say" aria-live="polite"></p></div>`
      : `<div class="page pub-page">${LIST_ORDER.map(k => `<div data-r="${k}" class="pub-r"></div>`).join('')}</div>`;
    el.append(root); S.root = root;
    root.addEventListener('input', onInput); root.addEventListener('change', onChange); root.addEventListener('click', onClick);
    root.addEventListener('toggle', onToggle, true); root.addEventListener('focusout', onFocusOut); root.addEventListener('keydown', onKeyDown);
    /* the first paint of a new screen is not a status moving: the router puts the page where it belongs */
    S.fresh = true; try { paint(); } finally { S.fresh = false; }
    const j = job(); if (j) S.said.set(j.id, j.status);
    S.timers.tick = setInterval(tick, 1000);
    /* the example project's script (shell.js ownWords waits for it): draw again once it is in */
    afterSeeds(doc0, () => { if (S.root === root) { S.regions = new Map(); paint(); } });
    /* a link to one field (a review item's "&field=" link from another screen) focuses that field */
    const fld = fieldOf('?field=' + (ctx.query.field || ''));
    if (S.vid) setTimeout(() => { if (S.root !== root) return; if (fld && document.getElementById(fld)) focusId(fld); else if (ctx.query.show === 'take') focusId('pub-take-h'); else if (scrollY < 4) document.getElementById('pub-h1')?.focus({ preventScroll: true }); }, 60);
  },
  update(el, ctx, why) {
    if (S.rendering || !S.root?.isConnected) return;
    S.ctx = ctx;
    if (why === 'load') { this.render((el.innerHTML = '', el), ctx); return; }
    if (why === 'status') return;
    paint();
  },
  destroy() {
    if (S.root) { for (const k of ['title', 'description']) if (k in S.drafts) { try { flushText(k); } catch { /* leaving */ } } if ('coverMs' in S.drafts) { try { flushCover(); } catch { /* leaving */ } } if ('publishAt' in S.drafts) { try { flushTime(true); } catch { /* leaving */ } } if ('moneyProduct' in S.drafts) { try { clearTimeout(S.timers.moneyProduct); const val = S.drafts.moneyProduct; delete S.drafts.moneyProduct; saveMoney({ product: val }); } catch { /* leaving */ } } }
    for (const k of Object.keys(S.timers)) { clearTimeout(S.timers[k]); clearInterval(S.timers[k]); }
    S.timers = {}; S.root = null;
    S.here?.io.disconnect(); S.here = null;
  }
};
