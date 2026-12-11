/* Tubeline workspace: ONE judge of "is this title already used?" (R40).
 *
 * Studio's final check ("originality", production-demo.js runChecks) and Publishing's title item (publish-demo.js reviewItems,
 * 'title-same') both ask this module, and nothing else decides it. Earlier rounds had two checks with two scopes and two
 * wordings, so Studio said "no close match" while Publishing said "word for word", and the owner was asked twice.
 *
 * The rule (TITLE_SAME_RULE): two titles are the same when they match word for word, case and punctuation aside (titleKey).
 * "Shares most of its words" is said only of a near match that is not the same title.
 *
 * What a title is compared with: every upload on the connected YouTube channel in any state (being sent, private, scheduled,
 * public, a copy YouTube could not process, the demo's own records), other takes and versions of the same project and practice
 * copies included (channelUploads), and the uploads of the channels in Research. Only this take and version's own uploads are
 * left out. Uploads sent AFTER this take and version's own upload are not held against it: each later one was checked against it
 * before it was sent (they are listed as such, never as "no close match").
 *
 * The decision: the owner's "Mark as fine" with a reason is kept ONCE, on Studio's originality finding of the take (store.js
 * resolveFinding, the way Studio keeps every reason). Publishing's "Mark as fine" on the same title writes there too, so a reason
 * given in either place settles it in both. It stays settled when the checks run again (another upload going public, a reload):
 * only an upload with this title sent after the decision reopens it, and then the words name that upload ("New since you marked
 * it as fine: …").
 *
 * No network, no store writes: pure functions over the workspace document.
 */
import { when } from './ui.js';

/** "What If the Moon Disappeared Tonight?" and "what if the moon disappeared tonight" have the same key. '' for no title. */
export const titleKey = (s) => String(s ?? '').toLowerCase().replace(/[’‘`']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const TITLE_SAME_RULE = 'Two titles are the same when they match word for word, case and punctuation aside.';
/** What to do, and what to write when marking it as fine, for each kind of match (Studio and Publishing say the same). */
export const SAME_FIX = 'Change the title, or mark it as fine if you mean to reuse it.';
export const SAME_PLACEHOLDER = 'For example: I am reusing this title on purpose';
export const NEAR_FIX = 'Change the title so it is clearly your own, or mark it as fine and say why.';
export const NEAR_PLACEHOLDER = 'For example: my title is different enough';
/* docs/PROVIDERS.md section 4: https://support.google.com/youtube/answer/1311392 */
export const INAUTH = 'YouTube\'s inauthentic content policy covers repetitive videos.';

const ms = (s) => { const t = Date.parse(s || ''); return Number.isFinite(t) ? t : NaN; };
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n - 1), sp = c.lastIndexOf(' '); return (sp > n * 0.6 ? c.slice(0, sp) : c).replace(/[\s,;:]+$/, '') + '…'; };
const inner = (s) => String(s ?? '').replace(/“/g, '‘').replace(/”/g, '’');
const videoOf = (doc, id) => (doc?.videos || []).find(v => v.id === id) || null;
const takeOf = (v, id) => (v?.variants || []).find(t => t.id === id) || null;
const SENT = ['uploading', 'processing', 'uncertain', 'scheduled', 'live', 'private_done'];
const isSent = (o) => SENT.includes(o.status) || (o.status === 'failed' && !!o.providerId);

/* near matches: share of the main words two titles have in common (the words, not their order) */
const STOP = new Set('a an the of to in on at for and or but if is are was were be been it its it\'s this that these those what why how when who you your we our i my me with without from by as into than then so do does did can could would will not no yes up out about over after before just more most very all any'.split(' '));
const mainWords = (s) => new Set(String(s || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)));
export function overlap(a, b) { const A = mainWords(a), B = mainWords(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / (A.size + B.size - n); }

/** Where an upload sent to YouTube stands, in a few words ("on YouTube as Private"); short: without its time. */
export function sentState(doc, o, short = false) {
  const at = (x) => short || !x ? '' : ` at ${when(x, doc)}`;
  if (o.status === 'scheduled') return `scheduled to go public${at(o.publishAt)}`;
  if (o.status === 'live') return 'public';
  if (o.status === 'private_done') return short ? 'Private' : 'on YouTube as Private';
  if (o.status === 'uncertain') return short ? 'sent, being checked' : 'sent; Tubeline is checking whether it arrived';
  if (o.status === 'failed') return short ? 'a copy YouTube could not process' : 'a copy YouTube could not process, still in YouTube Studio';
  return o.action === 'publish' ? 'being sent now, to go public' : o.action === 'schedule' ? `being sent now, to go public${at(o.publishAt)}` : 'being sent now, as Private';
}

/** THE uploads on the YouTube channel other than one take and version's own (`of`: {videoId, variantId, version, jobId,
 *  channelId, idempotencyKey}, a job or a take in Studio), each with the title it went out with, first sent first: [{title, video
 *  (its project's full name), jobId, label, version, record (a demo record, no take), own (another take or version of the same
 *  project), state, short, at, sentAt ('' for a demo record: it was there before anything Tubeline sent)}].
 *  Always the title as it went out (the job's own title), never a project's name in Tubeline; only the demo's own records (no
 *  takes, no job) are compared by name, the title they stand for. */
export function channelUploads(doc, of = {}) {
  const ch = of.channelId || doc?.connections?.youtube?.channelId || '', jobs = doc?.publishJobs || [], out = [];
  const self = (o) => (!!of.jobId && o.id === of.jobId) || (!!of.idempotencyKey && o.idempotencyKey === of.idempotencyKey)
    || (!!of.variantId && o.videoId === of.videoId && o.variantId === of.variantId && o.version === of.version);
  for (const o of jobs) {
    if (o.platform !== 'youtube' || !String(o.title || '').trim() || self(o) || (ch && o.channelId && o.channelId !== ch) || !isSent(o)) continue;
    const ov = videoOf(doc, o.videoId), ot = takeOf(ov, o.variantId);
    out.push({ title: o.title, video: ov?.title || o.title, jobId: o.id, label: ot?.label || '', version: o.version, record: !o.variantId, own: !!of.videoId && o.videoId === of.videoId,
      state: sentState(doc, o), short: sentState(doc, o, true), at: o.confirmedAt || o.sentAt || o.doneAt || '', sentAt: o.variantId ? (o.confirmedAt || o.sentAt || '') : '' });
  }
  for (const v of doc?.videos || []) {
    if (v.id === of.videoId || (v.variants || []).length || jobs.some(o => o.videoId === v.id && o.platform === 'youtube')) continue;
    if (jobs.some(o => o.videoId === v.id) && !v.youtubeId) continue;   // a record with only a TikTok post: nothing of it on YouTube
    if (['published', 'scheduled'].includes(v.stage) && String(v.title || '').trim())
      out.push({ title: v.title, video: v.title, jobId: '', label: '', version: 0, record: true, own: false, state: v.stage === 'scheduled' ? `scheduled to go public${v.scheduledFor ? ` at ${when(v.scheduledFor, doc)}` : ''}` : 'public',
        short: v.stage === 'scheduled' ? 'scheduled to go public' : 'public', at: v.publishedAt || v.scheduledFor || '', sentAt: '' });
  }
  return out.sort((x, y) => (ms(x.at) || 0) - (ms(y.at) || 0));
}
/** When this take and version's own YouTube upload was first sent ('' while it has none). */
export function ownSentAt(doc, of = {}) {
  const mine = (doc?.publishJobs || []).filter(o => o.platform === 'youtube' && isSent(o) && ((!!of.jobId && o.id === of.jobId)
    || (!!of.variantId && o.videoId === of.videoId && o.variantId === of.variantId && o.version === of.version)));
  const ts = mine.map(o => o.confirmedAt || o.sentAt).filter(x => Number.isFinite(ms(x))).sort((a, b) => ms(a) - ms(b));
  return ts[0] || '';
}

/** THE judge. `of`: {videoId, variantId, version, title, channelId?, jobId?, idempotencyKey?}. Returns {title, key, kind, severity,
 *  same (uploads on the channel with this title, word for word), elsewhere (a video in Research with it, when none on the channel),
 *  near ({o, title, upload | who, demo}: a close title, when none is the same), later (uploads with this title sent after this
 *  one's own), compared (how many titles), ownAt, acct}. kind: 'same' | 'near' | 'later' | 'ok' | 'none' | 'notitle'. */
export function titleCheck(doc, of = {}) {
  const title = String(of.title ?? '').trim(), key = titleKey(title), acct = doc?.connections?.youtube?.account || 'your channel';
  const res = { title, key, kind: 'notitle', severity: 'info', same: [], elsewhere: null, near: null, later: [], compared: 0, ownAt: '', acct };
  if (!key) return res;
  const ownAt = ownSentAt(doc, of), ups = channelUploads(doc, of);
  const before = (x) => !ownAt || !x.sentAt || ms(x.sentAt) <= ms(ownAt);
  const cmp = ups.filter(before), research = [];
  for (const ch of doc?.research?.channels || []) for (const u of ch.uploads || []) if (String(u.title || '').trim()) research.push({ title: u.title, who: ch.title || 'another channel', demo: !!ch.demo });
  res.ownAt = ownAt; res.compared = cmp.length + research.length;
  res.same = cmp.filter(x => titleKey(x.title) === key);
  res.later = ups.filter(x => !before(x) && titleKey(x.title) === key);
  if (!res.same.length) res.elsewhere = research.find(u => titleKey(u.title) === key) || null;
  if (!res.same.length && !res.elsewhere) {
    let best = null;
    for (const x of cmp) { const o = overlap(title, x.title); if (o >= 0.4 && (!best || o > best.o)) best = { o, title: x.title, upload: x }; }
    for (const u of research) { const o = overlap(title, u.title); if (o >= 0.4 && (!best || o > best.o)) best = { o, title: u.title, who: u.who, demo: u.demo }; }
    res.near = best;
  }
  res.kind = res.same.length || res.elsewhere ? 'same' : res.near ? 'near' : res.later.length ? 'later' : res.compared ? 'ok' : 'none';
  res.severity = res.kind === 'same' ? 'block' : res.kind === 'near' ? (res.near.o >= 0.6 ? 'block' : 'warn') : 'info';
  return res;
}
/** A stable name for what was found, for the finding's id: the same kind of match for the same title keeps its id (and the
 *  decision on it) whatever the matching uploads' states are. */
export const checkKey = (c) => c.kind === 'near' ? `near|${c.key}|${titleKey(c.near.title)}` : `${c.kind}|${c.key}`;

/* ---------- naming the uploads, the same way on every screen ---------- */
/** One upload: "take A, version 1 of “Project (practice copy 1)” (scheduled to go public at Tue 8 Dec, 9:00 pm)", or "the demo
 *  record “Can you hear a black hole?” (public)". The project's name is never shortened: three projects can share a title. */
export const uploadName = (x, short = false) => `${x.record ? 'the demo record' : `take ${x.label || '?'}, version ${x.version} of`} “${inner(x.video)}” (${short ? x.short : x.state})`;
/* uploads of one project said together: "take A, version 1 (public) and take A, version 2 (scheduled …) of “Project”" */
function groupNames(xs, short) {
  const groups = [];
  for (const x of xs) { const g = !x.record && groups.find(y => !y.record && y.video === x.video); if (g) g.items.push(x); else groups.push({ video: x.video, record: x.record, items: [x] }); }
  return groups.map(g => g.record || g.items.length === 1 ? uploadName(g.items[0], short)
    : `${listAnd(g.items.map(x => `take ${x.label || '?'}, version ${x.version} (${short ? x.short : x.state})`))} of “${inner(g.video)}”`);
}
/** Uploads named together, the way every screen names them (projects in full, takes and versions grouped by project). */
export const uploadsWords = (xs, short = false) => listSemi(groupNames(xs, short));
const listAnd = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
const listSemi = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join('; ')}; and ${a[a.length - 1]}`;
/** Every upload named, as many words as fit: the full list (with times, then without), never "and N more" while the names fit.
 *  Returns the list of names; `more` counts the ones left out (the caller names them elsewhere on the screen). */
function namesFit(xs, room) {
  for (const short of [false, true]) { const s = listSemi(groupNames(xs, short)); if (s.length <= room) return { text: s, more: 0 }; }
  for (let k = xs.length - 1; k >= 1; k--) { const s = `${listSemi(groupNames(xs.slice(0, k), true))}; and ${xs.length - k} more`; if (s.length <= room) return { text: s, more: xs.length - k }; }
  return { text: `${xs.length} ${xs.length === 1 ? 'upload' : 'uploads'}`, more: xs.length };
}

/** The finding's words for a check: {message (at most n characters), fix, placeholder, more (uploads not named in it)}.
 *  ctx: {decidedAt (his decision on it, kept), fresh (uploads sent since that decision), approvedAt (approved, no decision)}. */
export function titleWords(c, ctx = {}, n = 300) {
  const T = inner(clip(c.title, 100)), acct = c.acct || 'your channel', N = c.same.length;
  if (c.kind === 'same' && N) {
    /* the uploads sent since his decision (or his approval) are named on their own, once: "New since you marked it as fine: …" */
    const fresh = (ctx.fresh || []).filter(x => c.same.includes(x)), old = c.same.filter(x => !fresh.includes(x));
    const since = fresh.length ? (ctx.decided ? 'New since you marked it as fine' : 'New since you approved it') : '';
    const what = N === 1 ? 'another upload' : `${N} other uploads`, tries = [];
    for (const head of [`The title “${T}” is word for word the title of ${what} sent to ${acct}`, `The title is word for word the title of ${what} sent to ${acct}`]) for (const tail of [` ${INAUTH}`, '']) tries.push([head, tail]);
    /* first pass: every upload named; second pass: the wording that names the most of them (the title and the policy line
       give way first, then the times). The ones that do not fit are counted, and said plainly when none fit. */
    let best = null;
    for (const anyMore of [false, true]) for (const [head, tail] of tries) {
      for (const short of [false, true]) {
        const newW = since ? `${since}: ${listSemi(groupNames(fresh, short))}.` : '';
        if (!old.length) { const m = `${head}. ${newW}${tail}`; if (m.length <= n) return { message: m, fix: tail ? SAME_FIX : `${SAME_FIX} ${INAUTH}`, placeholder: SAME_PLACEHOLDER, more: 0 }; continue; }
        const room = n - head.length - 3 - tail.length - (newW ? newW.length + 1 : 0); if (room < 12) continue;
        const nm = namesFit(old, room); if (nm.more && !anyMore) continue;
        const k = old.length, before = ctx.decided ? 'marked it as fine' : 'approved it';
        const message = nm.more < k ? `${head}: ${nm.text}.${newW ? ` ${newW}` : ''}${tail}`
          : newW ? `${head}. ${newW} The other ${k === 1 ? 'one was' : `${k} were`} there when you ${before}.${tail}` : `${head}.${tail}`;
        const w = { message, fix: tail ? SAME_FIX : `${SAME_FIX} ${INAUTH}`, placeholder: SAME_PLACEHOLDER, more: nm.more };
        if (!nm.more) return w;
        if (message.length <= n && (!best || nm.more < best.more)) best = w;
      }
    }
    if (best) return best;
    const nm = namesFit(c.same, n - 90);
    return { message: clip(`The title is word for word the title of ${what} sent to ${acct}: ${nm.text}.`, n), fix: `${SAME_FIX} ${INAUTH}`, placeholder: SAME_PLACEHOLDER, more: nm.more };
  }
  if (c.kind === 'same' && c.elsewhere) {
    const e = c.elsewhere, who = `${e.who}${e.demo ? ', demo data' : ''}`;
    return { message: clip(`The title “${T}” is word for word the title of a video on another channel in Research: “${inner(e.title)}” (${who}).`, n), fix: SAME_FIX, placeholder: SAME_PLACEHOLDER, more: 0 };
  }
  if (c.kind === 'near') {
    const x = c.near, where = x.upload ? `, the title of ${uploadName(x.upload)} on ${acct}` : `, a video on ${x.who}${x.demo ? ' (Research, demo data)' : ' (Research)'}`;
    const short = x.upload ? `, the title of ${uploadName(x.upload, true)}` : where;
    const m = [`The title shares most of its words with “${inner(clip(x.title, 120))}”${where}. It is not the same title.`, `The title shares most of its words with “${inner(clip(x.title, 120))}”${short}.`].find(s => s.length <= n) || clip(`The title shares most of its words with “${inner(clip(x.title, 80))}”${short}.`, n);
    return { message: m, fix: NEAR_FIX, placeholder: NEAR_PLACEHOLDER, more: 0 };
  }
  if (c.kind === 'later') {
    const L = c.later.length, head = `The title is word for word the title of ${L === 1 ? 'an upload' : `${L} uploads`} sent to ${acct} after this one: `;
    const tail = ` This one went out first; ${L === 1 ? 'that upload was' : 'each of those was'} checked against it before ${L === 1 ? 'it was' : 'they were'} sent.`;
    const nm = namesFit(c.later, n - head.length - tail.length - 1);
    return { message: `${head}${nm.text}.${tail}`, fix: 'Nothing to do.', placeholder: SAME_PLACEHOLDER, more: nm.more };
  }
  if (c.kind === 'none') return { message: 'Title: not compared yet. There is nothing to compare it with: nothing is on your channel yet and Research has no channel uploads.', fix: 'Load channels in Research. The final checks then run again by themselves.', placeholder: '', more: 0 };
  return { message: `Title compared with ${c.compared} ${c.compared === 1 ? 'title' : 'titles'} (every upload on ${acct}, sent, private or scheduled, and the uploads in Research): no close match. Scripts and pictures are not compared with other videos in the demo.`, fix: 'Nothing to do.', placeholder: '', more: 0 };
}

/** Uploads with this title the decision did not know: sent after it (demo records and Research were there before). */
export const freshSince = (c, at) => { const t = ms(at); return Number.isFinite(t) ? c.same.filter(x => x.sentAt && ms(x.sentAt) > t) : c.same.filter(x => !!x.sentAt); };

/** The decision on a take and version's title, wherever he gave it: his "Mark as fine" on Studio's originality finding (the one
 *  store), or, from before R40, on a Publishing review of this take and version with this title. {resolution, at, version, where}
 *  or null. `prev`: the take's findings as they stand. */
export function decisionOn(doc, of, id, prev = []) {
  /* his decision, also on a finding a newer upload reopened (open again, with the decision's time and reason kept on it) */
  const f = (prev || []).find(x => x.check === 'originality' && x.id === id && x.severity !== 'info' && (x.resolved || (x.resolvedAt && x.resolution)));
  if (f) return { resolution: f.resolution || '', at: f.resolvedAt || '', version: f.version, where: 'studio' };
  const key = titleKey(of.title);
  for (const j of doc?.publishJobs || []) {
    if (j.platform !== 'youtube' || j.videoId !== of.videoId || j.variantId !== of.variantId || j.version !== of.version || titleKey(j.title) !== key) continue;
    const r = jobTitleDecision(j);
    if (r) return { ...r, resolution: `Marked as fine: ${r.resolution}`, version: j.version };
  }
  return null;
}
/** His "Mark as fine" on a review's own title item (store.js resolveReviewItem on 'title-same'), while the review's title is still
 *  the one he decided on: nothing in its log says he changed the title after it. A decision is about one title, never carried onto
 *  another. {resolution, at, where: 'publishing'} or null. */
export function jobTitleDecision(job) {
  const r = (job?.reviewItems || []).find(x => x.id === 'title-same' && x.resolved); if (!r) return null;
  const at = ms(r.at), changed = (job.log || []).some(l => /^You changed (.*, )?title\b/.test(String(l?.text || '')) && (!Number.isFinite(at) || ms(l.at) > at));
  return changed ? null : { resolution: r.resolution || '', at: r.at || '', where: 'publishing' };
}
