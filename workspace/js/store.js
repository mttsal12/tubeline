/* Tubeline workspace: the one store.
 * - Holds the workspace document (contracts.workspace), saves it, and tells views when it changes.
 * - Demo mode saves to this browser only (key tl-workspace-v1, separate from the public guide's autopilot-v1).
 * - Live mode hands saving to an adapter (js/live.js) that talks to Supabase under row-level security.
 * - All changes go through ACTIONS. RICHARD may only call actions, and consequential ones need a confirmed proposal.
 */
import { migrate, workspace, auditEvent, channelProfile, providerConnection, CONN, MODE, SETUP_FIELDS, research as researchRec, idea as ideaRec, ideaBatch, video as videoRec, variant as variantRec, stageState, scene as sceneRec, claim as claimRec, costLine, preflightFinding, feedback as feedbackRec, STAGES, DEPENDS, JOB, SEVERITY, publishJob as publishJobRec, reviewItem as reviewItemRec, automation as automationRec, analyticsSnapshot as snapRec, experiment as experimentRec, liveState as liveRec, metaEdit as metaEditRec, LIVE_PROBLEMS, PUB_OPEN, PUB_MOVING, PUB_ACTIONS, PLATFORMS, PLATFORM_NAMES, shortsPlan as shortsPlanRec, money as moneyRec, moneyCheck as moneyCheckRec, videoMoney, MONEY_KINDS, SHORTS_STEP_ID, setDemoExperimentRule, applyDemoExperimentRule, fileMade, FILE_SOUND, takeSound, soundOfFile, canSaveFile, DEMO_FILE_WORDS } from './contracts.js';
import { demoWorkspace } from './fixtures.js';

const KEY = 'tl-workspace-v1', LEGACY = 'autopilot-v1';
let doc = null, adapter = null, saving = 0;
const subs = new Set();
export const status = { saved: true, lastSavedAt: null, offline: !navigator.onLine, error: '' };
addEventListener('online', () => { status.offline = false; emit('status'); flush(); });
addEventListener('offline', () => { status.offline = true; emit('status'); });
/* never lose the last change to the save delay: write immediately when the tab hides or closes */
addEventListener('pagehide', () => { clearTimeout(t); flush(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(t); flush(); } });

function readJSON(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }
function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }

/* L2 (Wave 6): the demo's sample experiment gets its baseline and result words from the Live engine's one rule (live-demo.js:
 * baselineFor, the rule Create experiment uses, read at the moment it was created; then experimentResult). contracts.js cannot import
 * the engine (the engine imports it), so the rule is registered here, before the first load. live-demo.js may export its own
 * demoExperimentRule(doc, x), which then wins. Nothing else in the document changes. */
async function registerDemoRule() {
  let L = null; try { L = await import('./live-demo.js'); } catch (e) { console.warn('Live engine not loaded: the demo experiment keeps its numbers', e); return; }
  if (typeof L.demoExperimentRule === 'function') { setDemoExperimentRule(L.demoExperimentRule); return; }
  setDemoExperimentRule((d, x) => {
    if (!x.videoId || typeof L.baselineFor !== 'function') return;
    const made = Date.parse(x.createdAt) || Date.now(), tr = typeof L.xpTrait === 'function' ? L.xpTrait(x) : null;
    /* read as the workspace stood when it was created: only the numbers taken by then (a Short that went out later is never in it) */
    const then = { ...d, analytics: d.analytics.filter(a => Date.parse(a.fetchedAt) <= made), videos: d.videos.filter(v => v.id === x.videoId || !v.publishedAt || Date.parse(v.publishedAt) <= made) };
    const b = L.baselineFor(then, { trait: tr, platform: x.platform, age: x.age, metric: x.metric || 'views', videoId: x.videoId, now: made });
    x.baseline = { middle: b.middle, low: b.low, high: b.high, n: b.n, videoIds: [...b.videoIds] };
    if (x.status !== 'done' || typeof L.experimentResult !== 'function') return;
    const r = L.experimentResult(d, x, { now: Date.now() }), was = x.result?.words || '';
    if (!r?.result) return;
    x.result = { ...r.result };
    /* the sample's own activity line says the same words (it is the demo's sample, labelled so; the owner's lines are never touched) */
    for (const e of d.audit) if (e.actor === 'system' && e.action === 'experiment.update' && e.link === '#/live?xp=' + x.id && was && e.detail.includes(was))
      e.detail = e.detail.replace(was, x.result.words);
  });
}
/** Fresh demo data: the sample, through the migrations, with the sample experiment worked out by the engine's rule. */
function freshDemo(legacy) { return applyDemoExperimentRule(migrate(demoWorkspace(), legacy)); }

/** Load the workspace. Demo: browser storage, seeded with clearly-labelled demo records. Live: the adapter. */
export async function load({ mode = MODE.DEMO, liveAdapter = null } = {}) {
  adapter = mode === MODE.LIVE ? liveAdapter : null;
  await registerDemoRule();
  const legacy = readJSON(LEGACY);
  if (adapter) {
    const remote = await adapter.load();                 // throws on auth failure; caller shows sign-in
    doc = migrate(remote, legacy); doc.mode = MODE.LIVE;
  } else {
    const local = readJSON(KEY);
    doc = local ? migrate(local, legacy) : freshDemo(legacy);
    doc.mode = MODE.DEMO;
  }
  emit('load'); return doc;
}
export const get = () => doc;
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
function emit(why) { for (const fn of subs) { try { fn(doc, why); } catch (e) { console.error(e); } } }

let t = 0;
function commit(why) { doc.updatedAt = new Date().toISOString(); status.saved = false; emit(why); clearTimeout(t); t = setTimeout(flush, 400); }
export async function flush() {
  if (!doc) return;
  if (!adapter) { status.saved = writeJSON(KEY, doc); status.lastSavedAt = new Date().toISOString(); status.error = status.saved ? '' : 'This browser would not save. Your changes stay until you close the tab.'; emit('status'); return; }
  if (status.offline) { emit('status'); return; }
  const mine = ++saving;
  try { await adapter.save(doc); if (mine === saving) { status.saved = true; status.lastSavedAt = new Date().toISOString(); status.error = ''; } }
  catch (e) { status.error = e?.message || 'Could not save. Retrying when you are back online.'; }
  emit('status');
}

function audit(actor, action, target, detail, link) { doc.audit.push(auditEvent({ actor, action, target, detail, link })); if (doc.audit.length > 500) doc.audit.shift(); }

/* ---------- actions: the only way to change the workspace ---------- */
export const ACTIONS = {
  /** Save one setup answer. field is a SETUP_FIELDS key or a profile key. */
  setProfile(patch, actor = 'owner', detail = '') {
    doc.profile = channelProfile({ ...doc.profile, ...patch, updatedAt: new Date().toISOString() });
    /* where you post and how long: videos not yet scheduled or published follow the new answer, so every screen agrees */
    if ('platforms' in patch || 'lengthSec' in patch) for (const v of doc.videos) if (!['scheduled', 'published'].includes(v.stage)) { v.platforms = [...doc.profile.platforms]; v.lengthSec = doc.profile.lengthSec; }
    audit(actor, 'profile.update', Object.keys(patch).join(', '), detail, '#/settings'); commit('profile');
  },
  setupAdvance(step, { skipped } = {}) {
    doc.setup.step = step; doc.setup.startedAt ||= new Date().toISOString();
    if (skipped && !doc.setup.skipped.includes(skipped)) doc.setup.skipped.push(skipped);
    commit('setup');
  },
  /** R49: the owner answered a setup question (Continue or Save on it): it is no longer marked skipped. No activity line (the answer
   *  itself is logged by setProfile when it changed). */
  setupAnswered(k) { const i = (doc.setup.skipped || []).indexOf(k); if (i < 0) return; doc.setup.skipped.splice(i, 1); commit('setup'); },
  setupFinish(detail = '') { doc.setup.done = true; audit('owner', 'setup.finish', 'workspace', detail || 'Setup finished', '#/settings'); commit('setup'); },
  setupRestart(actor = 'owner') { const miss = new Set(missingSetupFields().map(f => f.k)); const keep = (doc.setup.skipped || []).filter(k => SETUP_FIELDS.some(f => f.k === k) ? miss.has(k) || k === 'boundaries' && !doc.profile.boundaries.length || k === 'availability' && !doc.profile.availability : doc.connections[k]?.status !== 'connected');
    doc.setup = { step: 0, done: false, skipped: keep, startedAt: new Date().toISOString() }; audit(actor, 'setup.restart', 'workspace', 'Setup restarted', '#/setup'); commit('setup'); },
  /** The owner confirmed the connected YouTube channel is the right one. Cleared whenever the channel changes. */
  verifyChannel(ok, actor = 'owner') { const c = doc.connections.youtube; c.verifiedChannelId = ok ? c.channelId : ''; audit(actor, ok ? 'connection.verify' : 'connection.unverify', 'youtube', c.account, '#/settings/connections'); commit('connection'); },
  /** Connection status only. Real tokens live server-side (see backend/). */
  setConnection(provider, patch, actor = 'owner') {
    doc.connections[provider] = providerConnection(provider, { ...doc.connections[provider], ...patch });
    audit(actor, 'connection.' + (patch.status || 'update'), provider, patch.account || '', '#/settings/connections'); commit('connection');
  },
  tickPlan(stepId, on) { if (on) doc.plan.ticks[stepId] = 1; else delete doc.plan.ticks[stepId]; if (!doc.plan.start) doc.plan.start = new Date().toISOString().slice(0, 10); commit('plan'); },
  setUi(patch) { doc.ui = { ...doc.ui, ...patch }; commit('ui'); },
  setBaseline(min) { doc.beta.baselineMinutesPerVideo = min == null || min === '' ? null : Math.max(0, Math.min(6000, Number(min) || 0)); commit('beta'); },
  /** Demo only: start over with fresh demo data. */
  resetDemo() { if (doc.mode !== MODE.DEMO) return; doc = freshDemo(null); commit('load'); },
  logAudit(actor, action, target, detail, link) { audit(actor, action, target, detail, link); commit('audit'); },

  /* ---- Wave 2: research and ideas ---- */
  /** Replace the research snapshot (after a refresh). Pass status 'loading' first so views show progress. */
  /** detail: optional plain sentence for the activity log (the view knows ranked vs not-enough-evidence counts). */
  setResearch(patch, actor = 'system', detail = '') {
    doc.research = researchRec({ ...doc.research, ...patch });
    if (patch.status === 'ready' || patch.status === 'partial') audit(actor, 'research.refresh', 'research', detail || `Refreshed ${doc.research.channels.length} channels for "${doc.research.niche}"`, '#/research');
    commit('research');
  },
  /** Add a batch of exactly five new ideas. Earlier batches and favourites are kept. */
  addIdeaBatch(ideas, meta = {}, actor = 'system') {
    const b = ideaBatch({ ...meta, ideaIds: [] });
    for (const x of ideas.slice(0, 5)) { const i = ideaRec({ ...x, batchId: b.id }); doc.ideas.push(i); b.ideaIds.push(i.id); }
    doc.ideaBatches.push(b);
    audit(actor, 'idea.batch', b.id, `${b.ideaIds.length} new ideas`, '#/research?tab=ideas&batch=' + b.id); commit('ideas'); return b;
  },
  failIdeaBatch(error) { const b = ideaBatch({ status: 'failed', error }); doc.ideaBatches.push(b); commit('ideas'); return b; },
  updateIdea(id, patch) { const i = doc.ideas.find(x => x.id === id); if (!i) return; Object.assign(i, ideaRec({ ...i, ...patch })); commit('ideas'); },
  /** Save an idea as a resumable draft: creates its video record once (stage 'draft'). Returns the video id. */
  saveIdeaDraft(id, actor = 'owner', { quiet = false } = {}) {
    const i = doc.ideas.find(x => x.id === id); if (!i) return '';
    let v = i.videoId && doc.videos.find(x => x.id === i.videoId);
    if (!v) { v = videoRec({ ideaId: i.id, title: i.title, stage: 'draft', format: 'short', platforms: [...doc.profile.platforms], lengthSec: doc.profile.lengthSec, demo: i.demo }); doc.videos.push(v); i.videoId = v.id; }
    if (quiet) return v.id;                 // used by ideaToProduction: no 'saved as draft' entry for an idea that was never a draft
    if (i.status === 'new') i.status = 'draft';
    audit(actor, 'idea.save_draft', v.id, `Saved "${i.title}" as a draft`, '#/research?tab=ideas&idea=' + i.id); commit('ideas'); return v.id;
  },
  /** Owner pressed Proceed to production: the draft is queued for Studio (production itself is not built yet). */
  ideaToProduction(id, actor = 'owner') {
    const vid = ACTIONS.saveIdeaDraft(id, actor, { quiet: true }); const i = doc.ideas.find(x => x.id === id), v = doc.videos.find(x => x.id === vid);
    if (!v) return ''; v.productionRequestedAt = new Date().toISOString(); v.updatedAt = v.productionRequestedAt; i.status = 'producing';
    audit(actor, 'idea.to_production', v.id, `Asked for three takes of "${i.title}"`, '#/studio/' + v.id); commit('ideas'); return vid;
  },

  /** Take a queued idea back out of the queue before anything was made: it goes back to the drafts. Nothing made, nothing charged. */
  unqueueVideo(videoId, actor = 'owner') {
    const v = vid(videoId); if (!v || v.variants.length || !v.productionRequestedAt) return false;
    v.productionRequestedAt = null; v.stage = 'draft'; v.updatedAt = new Date().toISOString();
    const i = v.ideaId && doc.ideas.find(x => x.id === v.ideaId); if (i && i.status === 'producing') i.status = 'draft';
    audit(actor, 'idea.unqueue', v.id, `Took "${v.title}" back out of the queue`, '#/research?tab=ideas' + (i ? '&idea=' + i.id : '')); commit('ideas'); return true;
  },
  /** R34, demo only: a practice copy of the example project (a new draft with the same example scripts and no takes), so the
   *  whole flow (three takes, approval, review, automation) can be tried again without starting the demo over. At most 3.
   *  Returns the new video id, or '' when there is no example project or 3 copies exist. Nothing is charged. */
  copyExample(actor = 'owner') {
    if (doc.mode !== MODE.DEMO) return '';
    const src = doc.videos.find(v => v.seed && !v.copyOf); if (!src) return '';
    const n = doc.videos.filter(v => v.copyOf === src.id).length; if (n >= 3) return '';
    const v = videoRec({ title: `${src.title} (practice copy ${n + 1})`, stage: 'draft', format: 'short', seed: src.seed, copyOf: src.id, thumb: src.thumb,
      platforms: [...doc.profile.platforms], lengthSec: doc.profile.lengthSec, demo: true });
    doc.videos.push(v);
    audit(actor, 'studio.copy', v.id, `Made practice copy ${n + 1} of the example project "${src.title}" (demo: nothing charged)`, '#/studio/' + v.id); commit('studio'); return v.id;
  },

  /* ---- Wave 4: Publishing. Jobs change only through these; publish-demo.js moves sent jobs on while the page is open. ---- */
  /** Start (or refresh) the review for the approved take on one platform. Returns the job id ('' if nothing is approved).
   *  The same take and version never gets a second job (its idempotency key). An unsent job for an older version is set up again
   *  for the new one, keeping the owner's answers; a sent job stays as history. */
  stagePublish(videoId, platform, actor = 'owner') {
    const v = vid(videoId), t = v && take(v, v.approvedVariantId); if (!t || !PLATFORMS.includes(platform)) return '';
    const key = `${v.id}:${platform}:${t.id}:v${t.version}`, c = doc.connections[platform] || {};
    const same = doc.publishJobs.find(j => j.idempotencyKey === key && j.status !== 'cancelled'); if (same) return same.id;
    const base = { videoId: v.id, platform, variantId: t.id, version: t.version, idempotencyKey: key, channelId: c.channelId || '', account: c.account || '',
      title: t.title, description: t.description, tz: doc.profile.timezone, demo: v.demo, status: 'review', reviewItems: [], action: '', confirmedAt: null };
    let open = doc.publishJobs.find(j => j.videoId === v.id && j.platform === platform && PUB_OPEN.includes(j.status));
    /* R40: an upload automation set up is never handed to another take or version by the owner's own set-up (a take approved while
     * automation was paused stays his, also after Resume): automation's review ends here, saying so, and his own review starts */
    if (open && open.auto && actor !== 'system') {
      const old = take(v, open.variantId), oldName = `take ${old?.label || '?'}, version ${open.version}`;
      open.status = 'cancelled'; open.cancelledAt = new Date().toISOString();
      jlog(open, `Ended: you set up the review of take ${t.label}, version ${t.version} yourself, so automation's review of ${oldName} ends here. Nothing was sent.`, 'info', actor);
      audit(actor, 'publish.cancel', v.id, `${PLATFORM_NAMES[platform]}: automation's review of ${oldName} of "${v.title}" ended when you set up take ${t.label}, version ${t.version} yourself. Nothing was sent.`, `#/publishing/${v.id}?p=${platform}`);
      open = null;
    }
    if (open) { const wasT = take(v, open.variantId), was = `${wasT ? `take ${wasT.label}, ` : ''}version ${open.version}`; Object.assign(open, publishJobRec({ ...open, ...base, id: open.id, log: open.log }));
      jlog(open, `Set up again for take ${t.label}, version ${t.version} (was ${was}). Title and description were copied from it again.`, 'info');
      audit(actor, 'publish.stage', v.id, `${PLATFORM_NAMES[platform]} review now uses take ${t.label}, version ${t.version} of "${v.title}"`, `#/publishing/${v.id}?p=${platform}`); commit('publish'); return open.id; }
    const j = publishJobRec({ ...base, tiktok: platform === 'tiktok' ? { nickname: c.account || '' } : {} });
    jlog(j, `Set up for take ${t.label}, version ${t.version}`, 'info'); doc.publishJobs.push(j);
    audit(actor, 'publish.stage', v.id, `Started the ${PLATFORM_NAMES[platform]} review for "${v.title}" (take ${t.label}, version ${t.version})`, `#/publishing/${v.id}?p=${platform}`);
    /* R34: automation setting up a YouTube upload uses the standing answers he chose (only automation's uploads, never his own) */
    if (actor === 'system' && platform === 'youtube' && doc.automation?.enabled) { const w = standingFill(j); if (w) audit('system', 'automation.answers', v.id, `Tubeline (automation) used your standing answers for "${v.title}": ${w}`, `#/publishing/${v.id}?p=youtube`); }
    commit('publish'); return j.id;
  },
  /** Change what the owner sets on the review screen (only while the job is not sent). Returns '' or why not. */
  setPublishFields(jobId, patch = {}, actor = 'owner') {
    const j = job(jobId); if (!j) return 'No such job.'; if (!PUB_OPEN.includes(j.status)) return 'This one was already sent, so it cannot be changed here.';
    const keys = ['title', 'description', 'captionFile', 'madeForKids', 'synthetic', 'paidPlacement', 'visibility', 'publishAt', 'tz', 'action'], ch = [];
    const next = { ...j }; for (const k of keys) if (k in patch && patch[k] !== j[k]) { next[k] = patch[k]; ch.push(k); }
    if (patch.tiktok && typeof patch.tiktok === 'object') { next.tiktok = { ...j.tiktok, ...patch.tiktok, commercial: { ...j.tiktok.commercial, ...(patch.tiktok.commercial || {}) } }; ch.push('TikTok settings'); }
    if (!ch.length) return '';
    Object.assign(j, publishJobRec({ ...next, id: j.id, log: j.log, updatedAt: new Date().toISOString() })); jlog(j, `You changed ${ch.join(', ')}`, 'info', actor); commit('publish'); return '';
  },
  /** The engine wrote the review items for this job. Decisions the owner made are kept by id while the message is the same.
   *  R40: an item the engine itself sends as decided (his decision kept elsewhere, e.g. on Studio's title check) is taken as sent.
   *  Status follows: an unresolved 'account' block holds the job; any other unresolved block keeps it in review; else ready. Quiet. */
  setReviewItems(jobId, items = []) {
    const j = job(jobId); if (!j || !PUB_OPEN.includes(j.status)) return false;
    const prev = new Map(j.reviewItems.map(r => [r.id, r])), next = items.map(r => { const p = prev.get(r.id); return reviewItemRec(p && p.message === r.message && !r.resolved ? { ...r, resolved: p.resolved, resolution: p.resolution, at: p.at } : r); });
    const open = next.filter(r => r.severity === SEVERITY.BLOCK && !r.resolved), hold = open.find(r => r.kind === 'account' || r.kind === 'automation');
    const status = hold ? 'held' : open.length ? 'review' : 'ready', holdReason = hold ? hold.message : '';
    if (JSON.stringify(next) === JSON.stringify(j.reviewItems) && status === j.status && holdReason === j.holdReason) return false;
    j.reviewItems = next; if (status !== j.status) jlog(j, ({ held: 'On hold: ' + holdReason, review: `${open.length} ${open.length === 1 ? 'item needs' : 'items need'} you before sending`, ready: 'Review complete: ready to send' })[status], status === 'ready' ? 'ok' : 'warn', 'system');
    j.status = status; j.holdReason = holdReason; j.updatedAt = new Date().toISOString(); commit('publish'); return true;
  },
  /** The owner dealt with a review item (only items that allow it): resolution is their reason. */
  resolveReviewItem(jobId, itemId, resolution = '', actor = 'owner') {
    const j = job(jobId), r = j?.reviewItems.find(x => x.id === itemId); if (!r || !PUB_OPEN.includes(j.status)) return false;
    if (r.severity === SEVERITY.BLOCK && !r.canMarkFine) return false;
    r.resolved = true; r.resolution = String(resolution).slice(0, 200); r.at = new Date().toISOString();
    jlog(j, `Marked as fine: ${r.message.slice(0, 120)}${resolution ? ` (your reason: ${String(resolution).slice(0, 100)})` : ''}`, 'info', actor);
    audit(actor, 'publish.resolve', j.videoId, `Marked a review item as fine for ${PLATFORM_NAMES[j.platform]}: ${r.message.slice(0, 160)}`, `#/publishing/${j.videoId}?p=${j.platform}`);
    const open = j.reviewItems.filter(x => x.severity === SEVERITY.BLOCK && !x.resolved);
    if (j.status === 'review' && !open.length) { j.status = 'ready'; jlog(j, 'Review complete: ready to send', 'ok', 'system'); }
    commit('publish'); return true;
  },
  /** The owner pressed Upload privately / Schedule / Publish (YouTube) or Post from phone / Post privately (TikTok) and confirmed
   *  the effect. Refused (returns the reason) unless the job is ready, the action fits the platform, and the key was never sent. */
  confirmSend(jobId, action, actor = 'owner', { auto = false } = {}) {
    const j = job(jobId); if (!j) return 'No such job.';
    if (j.status !== 'ready') return j.status === 'held' ? j.holdReason || 'This job is on hold.' : PUB_OPEN.includes(j.status) ? 'Something still needs you in the review.' : 'This one was already sent.';
    if (!PUB_ACTIONS[j.platform].includes(action)) return 'That action does not fit this platform.';
    if (action === 'inbox') return 'Sending to your TikTok inbox is not available yet.';
    if (doc.publishJobs.some(x => x !== j && x.idempotencyKey === j.idempotencyKey && !PUB_OPEN.includes(x.status) && x.status !== 'cancelled')) return 'This take and version was already sent once. It cannot be sent twice.';
    if (action === 'schedule' && !(j.publishAt && new Date(j.publishAt) > new Date())) return 'Pick a release time in the future first.';
    if (action === 'publish' && auto) return 'Automation never makes anything public right away.';
    const at = new Date().toISOString(), v = vid(j.videoId);
    j.action = action; j.confirmedAt = at; j.auto = !!auto; j.attempts = 0; j.error = ''; j.failedStep = '';
    if (j.platform === 'youtube') { j.visibility = action === 'publish' ? 'public' : 'private'; if (action !== 'schedule') j.publishAt = null; }
    if (action === 'phone') { j.status = 'phone'; jlog(j, 'Ready for you to post from your phone. Nothing was sent to TikTok.', 'ok', actor); }
    else { j.status = 'uploading'; j.processing = 'uploading'; j.progress = 0; j.sentAt = at; j.attempts = 1; jlog(j, ({ upload_private: 'Uploading as Private', schedule: 'Uploading as Private, to be released at the time you set', publish: 'Uploading to publish right away', private_post: 'Posting as Only you' })[action] + (j.demo ? ' (demo: simulated, nothing leaves this browser)' : ''), 'info', actor); }
    audit(auto ? 'system' : actor, 'publish.confirm', j.videoId, `${auto ? 'Automation: ' : ''}${({ upload_private: 'Upload privately', schedule: 'Schedule', publish: 'Publish', phone: 'Post from your phone', private_post: 'Post privately' })[action]} on ${PLATFORM_NAMES[j.platform]}: "${v?.title || ''}" (version ${j.version})${j.demo ? ' (demo)' : ''}`, `#/publishing/${j.videoId}?p=${j.platform}`);
    commit('publish'); return '';
  },
  /** Engine only: move a sent job on. A finished, failed, uncertain or missed job is also written to the activity list, and the
   *  video's stage follows (scheduled / published). */
  patchJob(jobId, patch = {}, line = '', kind = 'info') {
    const j = job(jobId); if (!j) return false; const was = j.status;
    Object.assign(j, publishJobRec({ ...j, ...patch, id: j.id, log: j.log, updatedAt: new Date().toISOString() })); if (line) jlog(j, line, kind, 'system');
    if (j.status !== was) {
      const v = vid(j.videoId), name = PLATFORM_NAMES[j.platform], link = `#/publishing/${j.videoId}?p=${j.platform}`;
      if (j.status === 'scheduled') { j.doneAt = new Date().toISOString(); if (v && v.stage !== 'published') { v.stage = 'scheduled'; v.scheduledFor = j.publishAt; } }
      if (j.status === 'live' || j.status === 'private_done') { j.doneAt = new Date().toISOString(); if (v && j.status === 'live') { v.stage = 'published'; v.publishedAt ||= j.doneAt; if (j.platform === 'youtube') v.youtubeId = j.providerId.slice(0, 20); } }
      if (['scheduled', 'live', 'private_done', 'failed', 'uncertain', 'missed'].includes(j.status)) audit('system', 'publish.' + j.status, j.videoId, `${name}: ${line || j.status}`.slice(0, 400), link);
    }
    commit('publish'); return true;
  },
  /** Retry a failed job from the step that failed. Refused while the provider's answer is uncertain (reconcile first). */
  retryJob(jobId, actor = 'owner') {
    const j = job(jobId); if (!j) return 'No such job.'; if (j.status === 'uncertain') return 'Tubeline must first check whether the upload arrived.';
    if (j.status !== 'failed' && j.status !== 'missed') return 'Only a failed or missed job can be retried.';
    const step = j.failedStep === 'processing' ? 'uploading' : j.failedStep || 'uploading';   // a file YouTube could not process is uploaded again
    j.status = step; j.processing = step === 'uploading' ? 'uploading' : 'processing'; j.progress = 0; j.error = ''; j.attempts += 1; j.sentAt = new Date().toISOString();
    jlog(j, `Trying again (attempt ${j.attempts})`, 'info', actor); audit(actor, 'publish.retry', j.videoId, `Retried ${PLATFORM_NAMES[j.platform]} (attempt ${j.attempts})`, `#/publishing/${j.videoId}?p=${j.platform}`);
    commit('publish'); return '';
  },
  /** After an uncertain answer, Tubeline checked the channel: found (the upload arrived, carry on with that video) or not. */
  reconcileJob(jobId, found, providerId = '') {
    const j = job(jobId); if (!j || j.status !== 'uncertain') return false; j.reconciledAt = new Date().toISOString();
    if (found) { j.status = 'processing'; j.processing = 'processing'; j.providerId = String(providerId).slice(0, 60); if (j.platform === 'youtube') j.youtubeId = j.providerId.slice(0, 20); jlog(j, `Checked your channel's latest uploads: the video had arrived${j.demo ? ' (demo)' : ''}. It was not uploaded twice.`, 'ok', 'system'); }
    else { j.status = 'failed'; j.failedStep = 'uploading'; j.error = 'The upload did not arrive. You can try again: it will not make a second copy.'; jlog(j, `Checked your channel's latest uploads: the video is not there${j.demo ? ' (demo)' : ''}. Safe to try again.`, 'warn', 'system'); }
    audit('system', 'publish.reconcile', j.videoId, found ? `Checked ${PLATFORM_NAMES[j.platform]}: the upload had arrived, not sent twice` : `Checked ${PLATFORM_NAMES[j.platform]}: the upload had not arrived`, `#/publishing/${j.videoId}?p=${j.platform}`);
    commit('publish'); return true;
  },
  /** Before sending: cancel the job. A scheduled YouTube release: keep the video private (the release is cancelled). */
  cancelJob(jobId, actor = 'owner') {
    const j = job(jobId); if (!j) return 'No such job.'; const v = vid(j.videoId), link = `#/publishing/${j.videoId}?p=${j.platform}`;
    if (PUB_OPEN.includes(j.status) || j.status === 'phone' || j.status === 'missed' || j.status === 'failed') { j.status = 'cancelled'; j.cancelledAt = new Date().toISOString(); jlog(j, 'Cancelled by you. Nothing was published.', 'info', actor); audit(actor, 'publish.cancel', j.videoId, `Cancelled the ${PLATFORM_NAMES[j.platform]} job for "${v?.title || ''}"`, link); commit('publish'); return ''; }
    if (j.status === 'scheduled' && j.platform === 'youtube') { j.status = 'private_done'; j.publishAt = null; j.cancelledAt = new Date().toISOString(); if (v && v.stage === 'scheduled') { v.stage = 'approved'; v.scheduledFor = null; }
      jlog(j, `Release cancelled: the video stays Private${j.demo ? ' (demo)' : ''}.`, 'info', actor); audit(actor, 'publish.cancel', j.videoId, `Cancelled the release of "${v?.title || ''}": it stays private on YouTube`, link); commit('publish'); return ''; }
    return 'This one is already out. Change it in YouTube Studio or the TikTok app.';
  },
  /** The owner posted it from the TikTok app themself (phone route). url is optional (checked to be a tiktok.com link). */
  markPhonePosted(jobId, url = '', actor = 'owner') {
    const j = job(jobId); if (!j || j.status !== 'phone') return 'Nothing is waiting to be posted from your phone.';
    const u = String(url).trim(); if (u && !/^https:\/\/(www\.|vm\.|m\.)?tiktok\.com\//.test(u)) return 'That does not look like a TikTok link. Leave it empty or paste the link from the TikTok app.';
    return ACTIONS.patchJob(jobId, { status: 'live', url: u }, `You posted it from your phone${u ? '' : ' (no link added)'}`, 'ok') ? '' : 'It could not be saved.';
  },
  /** Hands-off rules. Turning it on needs the owner (actor 'owner') and records when. */
  setAutomation(patch = {}, actor = 'owner') {
    /* R34: standing answers are his explicit choice only, and are merged (a patch may change one of the three) */
    if (patch.standing && actor !== 'owner') return 'Only you can set the standing answers.';
    const was = doc.automation;
    const stand = patch.standing ? { ...(was.standing || {}), ...patch.standing, at: new Date().toISOString() } : was.standing;
    const was0 = was.standing || {}, next = automationRec({ ...was, ...patch, standing: stand, askBefore: { ...was.askBefore, ...(patch.askBefore || {}) } });
    if (next.enabled && !was.enabled) { if (actor !== 'owner') return 'Only you can turn automation on.'; next.optedInAt = new Date().toISOString(); next.paused = false; next.channelId ||= doc.connections.youtube.channelId; }
    doc.automation = next;
    const yn = (x) => x === true ? 'Yes' : x === false ? 'No' : 'Ask me each time';
    const sWords = patch.standing ? STANDING.filter(([k]) => next.standing[k] !== (was0[k] ?? null)).map(([k, w]) => `${w}: ${yn(next.standing[k])}`).join('; ') : '';
    const detail = next.enabled !== was.enabled ? (next.enabled ? 'Turned automation on' : 'Turned automation off')
      : sWords ? `Set your standing answers for automation's YouTube uploads: ${sWords}` : `Changed automation: ${Object.keys(patch).join(', ')}`;
    audit(actor, next.enabled !== was.enabled ? (next.enabled ? 'automation.on' : 'automation.off') : 'automation.update', 'workspace', detail, '#/settings/automation');
    /* an upload automation already set up, not sent, with a question still unanswered: his new standing answer fills it */
    if (patch.standing && next.enabled) for (const j of doc.publishJobs.filter(x => x.auto && x.platform === 'youtube' && PUB_OPEN.includes(x.status))) standingFill(j);
    commit('automation'); return '';
  },
  pauseAutomation(reason = '', actor = 'owner') { const a = doc.automation; if (!a.enabled || a.paused) return false; a.paused = true; a.pausedAt = new Date().toISOString(); a.pausedReason = String(reason).slice(0, 200);
    audit(actor, 'automation.pause', 'workspace', 'Paused automation' + (reason ? ': ' + reason : ''), '#/settings/automation'); commit('automation'); return true; },
  resumeAutomation(actor = 'owner') { const a = doc.automation; if (!a.enabled || !a.paused) return false; a.paused = false; a.pausedAt = null; a.pausedReason = '';
    audit(actor, 'automation.resume', 'workspace', 'Resumed automation', '#/settings/automation'); commit('automation'); return true; },
  /* ---- Wave 5: Live. Numbers, experiments and drafted changes change only through these. ---- */
  /** A refresh of the Live numbers was tried. {ok, error, at, status, snapshots}: ok = it worked; error = the plain reason it did
   *  not; status 'held' = not refreshing because a connection is missing, expired or on another channel (nothing was tried);
   *  snapshots = what was read (live mode: upserted by id). In the demo a successful refresh re-reads the demo data: the numbers
   *  that come from day rows and account totals move their refresh time; snapshots taken at an age keep theirs.
   *  The activity list gets a line when the owner pressed Refresh now, and whenever the state changes (it worked again, it failed,
   *  it stopped); the every-5-minutes refreshes that change nothing add no line, so the list is not flooded. Returns the state. */
  refreshLive({ ok = false, error = '', at = new Date().toISOString(), status, snapshots } = {}, actor = 'system') {
    const was = doc.live, st = status === 'held' ? 'held' : ok ? 'ok' : 'failed';
    const why = st === 'ok' ? '' : String(error || (st === 'held' ? 'A connection is missing' : 'No reason was given')).slice(0, 240);
    doc.live = liveRec({ ...was, lastTryAt: at, lastOkAt: st === 'ok' ? at : was.lastOkAt, status: st, error: why });
    if (st === 'ok') {
      if (Array.isArray(snapshots)) for (const x of snapshots) { const r = snapRec(x), i = doc.analytics.findIndex(a => a.id === r.id); if (i >= 0) doc.analytics[i] = r; else doc.analytics.push(r); }
      else if (doc.mode === MODE.DEMO) for (const a of doc.analytics) if (a.source === 'demo' && (a.kind === 'days' || a.kind === 'account' || a.kind === 'audience')) a.fetchedAt = at;
    }
    const demo = doc.mode === MODE.DEMO ? ' (demo: the demo numbers were read again; nothing was fetched from YouTube or TikTok)' : '';
    if (actor !== 'system' || st !== was.status || why !== was.error) {
      const detail = st === 'ok' ? `${actor === 'system' ? 'Refreshed' : 'You refreshed'} the Live numbers${was.status && was.status !== 'ok' ? ': working again' : ''}${demo}`
        : st === 'held' ? `Live numbers are not refreshing: ${why}` : `Refreshing the Live numbers failed: ${why}${doc.mode === MODE.DEMO && !/\(demo\)$/.test(why) ? ' (demo)' : ''}`;
      audit(actor, st === 'ok' ? 'analytics.refresh' : st === 'held' ? 'analytics.held' : 'analytics.refresh_failed', 'channel', detail, '#/live');
    }
    commit('live'); return doc.live;
  },
  /** "Try a problem (demo)" on Live, or "Put it back" (null). Only records which problem is being tried; the Live engine acts on
   *  it (R45: for "sign-in expired" the engine also marks the YouTube connection expired through setConnection, so Settings,
   *  Overview, the top bar and Publishing all show it, and a reconnect in Settings ends it). Demo only. Returns '' or why not. */
  setLiveProblem(name = null, actor = 'owner') {
    if (doc.mode !== MODE.DEMO) return 'Problems can only be tried in the demo.';
    const was = doc.live.problem, next = name && LIVE_PROBLEMS.includes(name) ? name : '';
    if (name && !next) return 'There is no such problem to try.';
    if (next === was) return '';
    const W = { refresh_failed: 'a refresh that fails', signin_expired: 'a sign-in that expired', allowance_used: 'the daily allowance used up' };
    doc.live = liveRec({ ...doc.live, problem: next });
    /* R45: the sign-in problem ends by itself when he reconnects YouTube in Settings (the Live engine then clears it, actor 'system') */
    const off = actor === 'system' && was === 'signin_expired' ? 'The sign-in problem tried on Live is over: YouTube is connected again (demo)' : `Put it back on Live (demo): ${W[was] || 'the problem'} is gone`;
    audit(actor, next ? 'analytics.problem' : 'analytics.problem_off', 'channel', next ? `Tried a problem on Live (demo): ${W[next]}` : off, '#/live');
    commit('live'); return '';
  },
  /** The owner created an experiment from one of RICHARD's drivers. Returns its id. */
  createExperiment(x = {}, actor = 'owner') {
    const e = experimentRec({ ...x, id: undefined, atStart: takesAtStart(x.videoId), demo: x.demo ?? doc.mode === MODE.DEMO, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), result: null });
    if (!e.hypothesis) return '';
    doc.experiments.push(e); const v = e.videoId && vid(e.videoId), hyp = /[.!?]$/.test(e.hypothesis) ? e.hypothesis : e.hypothesis + '.';
    audit(actor, 'experiment.create', e.videoId || 'workspace', `Created an experiment: ${hyp} It changes the ${XP_FIELD[e.change.field]}${v ? ` of "${v.title}"` : ' of your next video'} and measures ${e.metric || 'the result'} ${AGE_WORDS[e.age]} after it goes out.`, '#/live?xp=' + e.id);
    commit('experiments'); return e.id;
  },
  /** Change an experiment: its upcoming video, status (planned, running, waiting, done, dropped) or result (written by the engine
   *  when the video reaches the measured age; actor 'system'). Its id, origin and creation time never change. Returns '' or why not. */
  updateExperiment(id, patch = {}, actor = 'owner') {
    const e = doc.experiments.find(x => x.id === id); if (!e) return 'No such experiment.';
    /* join (docs/LIVE.md section 10): once it has left "planned", its plan, baseline and video stay as they were when it started */
    if (e.status !== 'planned' && ['videoId', 'change', 'baseline', 'hypothesis', 'metric', 'age', 'platform'].some(k => k in patch && JSON.stringify(k === 'change' || k === 'baseline' ? { ...e[k], ...patch[k] } : patch[k] ?? null) !== JSON.stringify(e[k] ?? null)))
      return 'This experiment has started, so its plan, baseline and video stay as they are. Drop it and create a new one to test something else.';
    const keep = { id: e.id, createdFrom: e.createdFrom, createdAt: e.createdAt, demo: e.demo };
    /* R49: when its Short is set or changed, what that Short's takes are at this moment is recorded (takesAtStart); never from the patch */
    const atStart = 'videoId' in patch && (patch.videoId || null) !== (e.videoId || null) ? takesAtStart(patch.videoId) : e.atStart;
    const next = experimentRec({ ...e, ...patch, ...keep, atStart, change: patch.change ? { ...e.change, ...patch.change } : e.change, baseline: patch.baseline ? { ...e.baseline, ...patch.baseline } : e.baseline, updatedAt: new Date().toISOString() });
    const ch = [];
    if (next.status !== e.status) ch.push(next.status === 'done' && next.result ? `finished: ${next.result.words}` : `now ${XP_STATUS[next.status]}`);
    else if (next.result && JSON.stringify(next.result) !== JSON.stringify(e.result)) ch.push(`result: ${next.result.words}`);
    if (next.videoId !== e.videoId) { const v = next.videoId && vid(next.videoId); ch.push(v ? `applies to "${v.title}"` : 'no longer tied to a video'); }
    if (JSON.stringify(next.change) !== JSON.stringify(e.change) || next.hypothesis !== e.hypothesis || next.metric !== e.metric || next.age !== e.age) ch.push('its plan was changed');
    if (!ch.length) return '';
    Object.assign(e, next);
    audit(actor, 'experiment.update', e.videoId || 'workspace', `Experiment "${e.hypothesis.slice(0, 120)}": ${ch.join('; ')}`, '#/live?xp=' + e.id);
    commit('experiments'); return '';
  },
  /** Draft a change to a video that is already out (title, description or cover). Nothing is sent and nothing on the video changes:
   *  the owner confirms or drops it. Returns its id ('' if the video is not out on that platform). */
  stageMetaEdit(x = {}, actor = 'owner') {
    /* out = live or sent privately; a scheduled one only once its time has come. Wider than live-demo.js outOn (public only), which
     Live uses to offer this button, so anything Live offers is accepted here. */
    const v = vid(x.videoId), out = v && doc.publishJobs.some(j => j.videoId === v.id && j.platform === x.platform && (['live', 'private_done'].includes(j.status) || (j.status === 'scheduled' && j.publishAt && Date.parse(j.publishAt) <= Date.now())));
    if (!out) return '';
    if (x.platform === 'tiktok' && x.field === 'title') return '';   // a TikTok post has no title (docs/LIVE.md section 10)
    const m = metaEditRec({ ...x, id: undefined, status: 'staged', demo: v.demo, at: new Date().toISOString() });
    if (m.from === m.to) return '';
    doc.metaEdits.push(m);
    audit(actor, 'meta.stage', v.id, `Drafted a change to the ${META_WORDS[m.field]} of "${v.title}" on ${PLATFORM_NAMES[m.platform]}: "${m.to.slice(0, 120)}". Nothing was sent.`, `#/live?video=${v.id}`);
    commit('meta'); return m.id;
  },
  /** The owner confirmed a drafted change (he makes it himself in YouTube Studio or the TikTok app; the demo never sends it). */
  confirmMetaEdit(id, actor = 'owner') {
    const m = doc.metaEdits.find(x => x.id === id); if (!m || m.status !== 'staged') return 'Nothing to confirm.';
    if (actor !== 'owner') return 'Only you can confirm a change.';
    const v = vid(m.videoId); m.status = 'confirmed'; m.at = new Date().toISOString();
    audit(actor, 'meta.confirm', m.videoId, `Confirmed the change to the ${META_WORDS[m.field]} of "${v?.title || ''}" on ${PLATFORM_NAMES[m.platform]}: "${m.to.slice(0, 120)}"${m.demo ? ' (demo: nothing was sent to YouTube or TikTok)' : ''}`, `#/live?video=${m.videoId}`);
    commit('meta'); return '';
  },
  dropMetaEdit(id, actor = 'owner') {
    const m = doc.metaEdits.find(x => x.id === id); if (!m || m.status !== 'staged') return 'Nothing to drop.';
    const v = vid(m.videoId); m.status = 'dropped'; m.at = new Date().toISOString();
    audit(actor, 'meta.drop', m.videoId, `Dropped the drafted change to the ${META_WORDS[m.field]} of "${v?.title || ''}" on ${PLATFORM_NAMES[m.platform]}. Nothing was sent.`, `#/live?video=${m.videoId}`);
    commit('meta'); return '';
  },

  /* ---- Wave 6: the Shorts plan (Plan > Your 10 weeks) and the Money route. Days are calendar days in his time zone. ----
   * Each returns '' when done, or the reason it was refused (the screen shows it). Ticks add no activity line; everything else does. */
  /** Start the 10 weeks: on `date` (YYYY-MM-DD, today or earlier) or today. Refused once started (change the start date instead). */
  startShortsPlan(date = '', actor = 'owner') {
    const sp = doc.shortsPlan; if (sp.start) return 'Your 10 weeks have already started. Change the start date under Plan settings.';
    const d = date || todayYmd(), why = startWhy(d); if (why) return why;
    sp.start = d; sp.startedAt = new Date().toISOString();
    audit(actor, 'plan.start', 'shortsPlan', `Started your 10 weeks of Shorts${d === todayYmd() ? ' today' : ` on ${d}`}`, '#/plan'); commit('plan'); return '';
  },
  /** Tick or untick one step. Only plan step ids (sp-...). The first tick starts the 10 weeks today (that start is logged). */
  tickShortsPlan(id, on, actor = 'owner') {
    if (typeof id !== 'string' || !/^sp-/.test(id) || !SHORTS_STEP_ID.test(id)) return 'That is not a step of your 10 weeks.';
    const sp = doc.shortsPlan;
    if (on && !sp.start) { sp.start = todayYmd(); sp.startedAt = new Date().toISOString(); audit(actor, 'plan.start', 'shortsPlan', 'Started your 10 weeks of Shorts today (with your first tick)', '#/plan'); }
    if (on) { if (sp.ticks[id]) return ''; sp.ticks[id] = new Date().toISOString(); } else { if (!sp.ticks[id]) return ''; delete sp.ticks[id]; }
    commit('plan'); return '';
  },
  /** Change the day week 1 began (today or earlier). Ticks are kept. */
  setShortsPlanStart(date, actor = 'owner') {
    const sp = doc.shortsPlan, why = startWhy(date); if (why) return why;
    if (sp.start === date) return '';
    const was = sp.start; sp.start = date; sp.startedAt ||= new Date().toISOString();
    audit(actor, 'plan.start_change', 'shortsPlan', was ? `Changed the start of your 10 weeks from ${was} to ${date}` : `Started your 10 weeks of Shorts on ${date}`, '#/plan'); commit('plan'); return '';
  },
  /** Start over: clears the ticks of the 10 weeks (and only those) and the start; date (optional) starts them again on that day.
   *  The old guide's ticks (doc.plan) are not touched. */
  restartShortsPlan(date = '', actor = 'owner') {
    if (date) { const why = startWhy(date); if (why) return why; }
    const sp = doc.shortsPlan, n = Object.keys(sp.ticks).length;
    doc.shortsPlan = shortsPlanRec({ start: date || '', ticks: {}, startedAt: date ? new Date().toISOString() : null, restartedAt: new Date().toISOString() });
    audit(actor, 'plan.restart', 'shortsPlan', `Started your 10 weeks over: ${n} ${n === 1 ? 'tick' : 'ticks'} cleared${date ? `, week 1 starts ${date}` : ''}`, '#/plan'); commit('plan'); return '';
  },
  /** Change the Money route: {link, tiktokAccount, tiktokVerified, offer} (each merged into what is there). A change to the money
   *  link, the TikTok account type, the "TikTok has verified my business" answer or the offer adds an activity line (typing in a
   *  field again within a minute updates that same line). R52: tiktokVerified is kept only with a business account; a change of
   *  account type clears it (TikTok does not keep a business verification across a switch), and the activity line says so. */
  setMoney(patch = {}, actor = 'owner') {
    const was = doc.money, p = patch || {};
    const acct = 'tiktokAccount' in p ? p.tiktokAccount : was.tiktokAccount;
    const verified = acct !== was.tiktokAccount ? false : 'tiktokVerified' in p ? p.tiktokVerified === true : was.tiktokVerified;
    const next = moneyRec({ ...was, ...('link' in p ? { link: { ...was.link, ...(p.link || {}) } } : {}), tiktokAccount: acct, tiktokVerified: verified,
      ...('offer' in p ? { offer: { ...was.offer, ...(p.offer || {}) } } : {}), hub: was.hub, checks: was.checks, demo: was.demo });
    const lines = [];
    if (JSON.stringify(next.link) !== JSON.stringify(was.link)) lines.push(['money.link', 'Your money link: ' + linkWords(next.link)]);
    if (next.tiktokAccount !== was.tiktokAccount) lines.push(['money.tiktok_account', (next.tiktokAccount ? `Your TikTok account type: ${next.tiktokAccount === 'business' ? 'business' : 'personal'}` : 'Your TikTok account type: not chosen')
      + (was.tiktokVerified && !next.tiktokVerified ? '. Your answer that TikTok verified your business was cleared' : '')]);
    else if (next.tiktokVerified !== was.tiktokVerified) lines.push(['money.tiktok_verified', next.tiktokVerified ? 'Your answer: TikTok has verified your business' : 'Your answer: TikTok has not verified your business yet']);
    if (JSON.stringify(next.offer) !== JSON.stringify(was.offer)) lines.push(['money.offer', `Your own small offer: ${next.offer.name ? `"${next.offer.name}"` : 'no name yet'}${next.offer.price ? `, ${next.offer.price}` : ''}`]);
    if (!lines.length) return '';
    doc.money = next;
    for (const [a, d] of lines) auditSoon(actor, a, 'money', d + (next.demo && !/\(demo\)\W*$/.test(d) ? ' (demo)' : ''), '#/plan?tab=money');
    commit('money'); return '';
  },
  /** What one Short earns from (Studio and Publishing, the same field): kind '' (not answered), 'none', 'affiliate' or 'own'. */
  setVideoMoney(videoId, { kind, product } = {}, actor = 'owner') {
    const v = vid(videoId); if (!v) return 'That Short is no longer in the workspace.';
    if (kind !== undefined && kind !== '' && !MONEY_KINDS.includes(kind)) return 'That is not one of the answers.';
    const next = videoMoney({ kind: kind === undefined ? v.money.kind : kind, product: product === undefined ? v.money.product : product });
    if (next.kind === v.money.kind && next.product === v.money.product) return '';
    v.money = next; v.updatedAt = new Date().toISOString();
    const W = { '': 'not answered', none: 'nothing', affiliate: 'an affiliate link (paid link)', own: 'your own offer' };
    const words = `"${v.title}" earns from: ${W[next.kind]}${next.product && next.kind !== 'none' ? ` (${next.product})` : ''}`;
    auditSoon(actor, 'video.money', v.id, words + (v.demo && !/\(demo\)\W*$/.test(words) ? ' (demo)' : ''), `#/studio/${v.id}`);
    commit('money'); return '';
  },
  /** Add a money check (his numbers: source 'owner'). Returns '' or why not. */
  addMoneyCheck(x = {}, actor = 'owner') {
    const c = moneyCheckRec({ ...x, id: undefined, source: 'owner', at: new Date().toISOString() }), why = checkWhy(c); if (why) return why;
    doc.money.checks.push(c); if (doc.money.checks.length > 60) doc.money.checks.shift();
    audit(actor, 'money.check_add', 'money', `Added a money check for ${c.from} to ${c.to}: ${checkWords(c)}`, '#/plan?tab=money&sec=checks'); commit('money'); return '';
  },
  /** Change a money check. A demo row whose numbers he changes becomes his (source 'owner'). Returns '' or why not. */
  updateMoneyCheck(id, patch = {}, actor = 'owner') {
    const i = doc.money.checks.findIndex(c => c.id === id); if (i < 0) return 'That money check is no longer there.';
    const o = doc.money.checks[i], keys = ['from', 'to', 'earned', 'spent', 'clicks', 'sales', 'note'];
    const c = moneyCheckRec({ ...o, ...Object.fromEntries(keys.filter(k => k in patch).map(k => [k, patch[k]])), id: o.id, at: o.at });
    if (['earned', 'spent', 'clicks', 'sales'].some(k => c[k] !== o[k])) c.source = 'owner';
    const why = checkWhy(c); if (why) return why;
    if (JSON.stringify(c) === JSON.stringify(o)) return '';
    doc.money.checks[i] = c;
    audit(actor, 'money.check_update', 'money', `Changed the money check for ${c.from} to ${c.to}: ${checkWords(c)}`, '#/plan?tab=money&sec=checks'); commit('money'); return '';
  },
  /** Delete a money check (the screen asks first). */
  deleteMoneyCheck(id, actor = 'owner') {
    const c = doc.money.checks.find(x => x.id === id); if (!c) return 'That money check is no longer there.';
    doc.money.checks = doc.money.checks.filter(x => x !== c);
    audit(actor, 'money.check_delete', 'money', `Deleted the money check for ${c.from} to ${c.to} (${checkWords(c)})`, '#/plan?tab=money&sec=checks'); commit('money'); return '';
  },
  /** Replace the link page draft's list (at most 12). Addresses are text only: never fetched or checked. */
  setHubItems(items = [], actor = 'owner') {
    const next = moneyRec({ ...doc.money, hub: { items: Array.isArray(items) ? items : [] } }).hub;
    if (JSON.stringify(next) === JSON.stringify(doc.money.hub)) return '';
    doc.money.hub = next;
    const own = next.items.filter(i => i.kind === 'own').length, paid = next.items.length - own;
    auditSoon(actor, 'money.hub', 'money', `Changed your link page draft: ${own} of your own, ${paid} paid ${paid === 1 ? 'link' : 'links'}${doc.money.demo ? ' (demo)' : ''}`, '#/plan?tab=money&sec=hub');
    commit('money'); return '';
  },

  /** Engine only: automation ran (when, for the "last run" line). */
  automationRan() { doc.automation.lastRunAt = new Date().toISOString(); commit('automation'); },

  /* ---- Wave 3: Studio. Takes are changed only through these. ---- */
  /** Start making three takes. variants come from the production engine (demo: a seed project); estimate was shown first. */
  startProduction(videoId, { variants = [], estimate = null } = {}, actor = 'owner') {
    const v = vid(videoId); if (!v || !variants.length) return false;
    v.variants = variants.slice(0, 3).map(t => variantRec(t)); v.estimate = estimate; v.stage = 'producing';
    v.productionRequestedAt ||= new Date().toISOString(); v.updatedAt = new Date().toISOString();
    const i = v.ideaId && doc.ideas.find(x => x.id === v.ideaId); if (i) i.status = 'producing';
    audit(actor, 'studio.start', v.id, `Started three takes of "${v.title}"`, '#/studio/' + v.id); commit('studio'); return true;
  },
  /** The engine moves a stage on. Quiet except for failures and a take becoming ready. log/cost are optional entries for the take. */
  patchStage(videoId, varId, stage, patch = {}, { log, cost } = {}) {
    const v = vid(videoId), t = take(v, varId); if (!t || !STAGES.includes(stage)) return;
    const wasReady = takeReady(t);
    t.stages[stage] = stageState({ ...t.stages[stage], ...patch, updatedAt: new Date().toISOString() });
    if (log) t.log = [...t.log, { at: new Date().toISOString(), stage, kind: 'info', provider: '', message: '', ...log }].slice(-60);
    if (cost) t.costs = [...t.costs, costLine({ stage, ...cost })].slice(-60);
    if (patch.status === JOB.FAILED) audit('system', 'studio.stage_failed', v.id, `Take ${t.label}: ${stage} failed (${patch.error || 'no reason given'})`, `#/studio/${v.id}?take=${t.id}`);
    if (!wasReady && takeReady(t)) { audit('system', 'studio.take_ready', v.id, `Take ${t.label} of "${v.title}" is ready to review (version ${t.version})`, `#/studio/${v.id}?take=${t.id}`); if (v.stage === 'producing') v.stage = 'review'; }
    v.updatedAt = new Date().toISOString(); commit('studio');
  },
  /** Owner pressed Retry on a failed stage: only that stage (and nothing else) goes back in the queue. */
  retryStage(videoId, varId, stage, actor = 'owner') {
    const v = vid(videoId), t = take(v, varId); if (!t || t.stages[stage]?.status !== JOB.FAILED) return;
    t.stages[stage] = stageState({ ...t.stages[stage], status: JOB.QUEUED, error: '', reason: 'Retry asked for' });
    t.log = [...t.log, { at: new Date().toISOString(), stage, kind: 'retry', provider: '', message: 'Retry asked for by you' }].slice(-60);
    audit(actor, 'studio.retry', v.id, `Retried take ${t.label}: ${stage}`, `#/studio/${v.id}?take=${t.id}`); commit('studio');
  },
  /** Edit one scene's words. The take's version goes up and only the stages that depend on the words are made again. */
  editScene(videoId, varId, sceneId, text, actor = 'owner') {
    /* the scene is re-timed to its new words (about 2.5 words a second, like the example scripts), so captions never race */
    return change(videoId, varId, 'scene', (t) => { const sc = t.scenes.find(x => x.id === sceneId); if (!sc || sc.text === text) return ''; sc.text = String(text).slice(0, 900);
      const n = sc.text.trim().split(/\s+/).filter(Boolean).length, was = sc.dur; sc.dur = Math.max(3, Math.min(120, Math.round(n / 2.5)));
      return `Edited scene ${t.scenes.indexOf(sc) + 1} (${n} words, ${sc.dur === was ? `still ${sc.dur}` : `${was} → ${sc.dur}`} seconds)`; }, actor);
  },
  /** Add or change the source of a claim. */
  setClaimSource(videoId, varId, claimId, source, actor = 'owner') {
    return change(videoId, varId, 'claim', (t) => { const i = t.claims.findIndex(x => x.id === claimId); if (i < 0) return ''; t.claims[i] = claimRec({ ...t.claims[i], source, status: source?.url ? 'sourced' : 'unsupported' }); return `Source for a claim: ${source?.title || source?.url || 'removed'}`; }, actor);
  },
  setTakeVoice(videoId, varId, voice, actor = 'owner') {
    return change(videoId, varId, 'voice', (t) => { t.voice = { ...t.voice, ...voice }; const pv = t.provenance.find(x => x.kind === 'voice'); if (pv && t.voice.provider !== 'elevenlabs') pv.source = ('Browser voice for the demo, not ElevenLabs' + (t.voice.name ? ': ' + t.voice.name : ' (this device\'s default)')).slice(0, 120); return `Voice: ${t.voice.name || 'default'} at ${t.voice.rate}x`; }, actor);
  },
  addPronunciation(videoId, varId, word, sayAs, actor = 'owner') {
    return change(videoId, varId, 'pronunciation', (t) => { if (!word || !sayAs) return ''; t.pronunciations = [...t.pronunciations.filter(p => p.word.toLowerCase() !== String(word).toLowerCase()), { word: String(word).slice(0, 40), sayAs: String(sayAs).slice(0, 60) }]; return `Say "${word}" as "${sayAs}"`; }, actor);
  },
  setTakeMeta(videoId, varId, patch = {}, actor = 'owner') {
    return change(videoId, varId, 'metadata', (t) => { const ks = []; for (const k of ['title', 'description']) if (typeof patch[k] === 'string' && patch[k] !== t[k]) { t[k] = patch[k]; ks.push(k); }
      if (patch.thumbnail) { t.thumbnail = { ...t.thumbnail, ...patch.thumbnail }; ks.push('cover text'); } return ks.length ? `Changed ${ks.join(', ')}` : ''; }, actor);
  },
  /** Final checks wrote their findings for the take's current version (resolved ones it still finds stay resolved). */
  setFindings(videoId, varId, findings = []) {
    const t = take(vid(videoId), varId); if (!t) return;
    const old = new Map(t.findings.map(f => [f.check + '|' + (f.sceneId || f.claimId || f.message), f]));
    t.findings = findings.map(f => { const o = old.get(f.check + '|' + (f.sceneId || f.claimId || f.message)); return preflightFinding({ ...f, variantId: t.id, version: t.version, ...(o?.resolved ? { resolved: true, resolvedAt: o.resolvedAt, resolution: o.resolution } : {}) }); });
    commit('studio');
  },
  /** The fact check step wrote what it found for the take's current version: claims it added (numbers said with no source
   *  behind them, saved as claims without a source) and which claims each scene makes. No new version: it is part of making this one. */
  setFactCheck(videoId, varId, { claims, links } = {}) {
    const t = take(vid(videoId), varId); if (!t) return;
    if (Array.isArray(claims)) t.claims = claims.slice(0, 60).map(c => claimRec(c));
    if (links && typeof links === 'object') for (const sc of t.scenes) if (Array.isArray(links[sc.id])) sc.claimIds = links[sc.id].filter(x => typeof x === 'string').slice(0, 6);
    commit('studio');
  },
  /** Owner marked a finding as dealt with (with a short note of how). */
  resolveFinding(videoId, varId, findingId, resolution = '', actor = 'owner') {
    const v = vid(videoId), t = take(v, varId), f = t?.findings.find(x => x.id === findingId); if (!f) return;
    f.resolved = true; f.resolvedAt = new Date().toISOString(); f.resolution = String(resolution).slice(0, 300);
    audit(actor, 'studio.finding_resolved', v.id, `Take ${t.label}: ${f.message}${resolution ? ' (' + resolution + ')' : ''}`, `#/studio/${v.id}?take=${t.id}&finding=${f.id}`); commit('studio');
  },
  /** Thumbs, tags, note or a change request on one take version. Pass id to edit an existing one. A preference, never an approval. */
  /*  A change request saved together with the changes it made (one press of "Make these changes") is stored on the version
   *  that was reviewed, with madeVersion = the version the changes made, and is one line in the activity (not two).
   *  Closing a request only changes its status: it is not an edit of the feedback. */
  saveFeedback(x, actor = 'owner') {
    const at = new Date().toISOString(); let f = x.id && doc.feedback.find(y => y.id === x.id);
    const b = !f && x.requestChanges && batch && batch.takeId === x.variantId ? batch : null;
    if (b) x = { ...x, version: b.from, madeVersion: b.version };
    if (f) {
      const content = ['thumb', 'tags', 'note', 'requestChanges'].some(k => k in x && JSON.stringify(x[k]) !== JSON.stringify(f[k]));
      const closing = !content && x.requestStatus === 'done' && f.requestStatus !== 'done';
      Object.assign(f, feedbackRec({ ...f, ...x, editedAt: content ? at : f.editedAt }));
      const t = take(vid(f.videoId), f.variantId), link = `#/studio/${f.videoId}?take=${f.variantId}`;
      if (closing) audit(actor, 'studio.request_closed', f.videoId, actor === 'system'
        ? `The changes you asked for on take ${t?.label || '?'} (version ${f.version}) are made${f.madeVersion ? ` in version ${f.madeVersion}` : ''}. Request closed`
        : `Closed your change request on take ${t?.label || '?'} (asked on version ${f.version})`, link);
      else if (content) audit(actor, f.requestChanges ? 'studio.request_changes' : 'studio.feedback', f.videoId, `Edited feedback on take ${t?.label || '?'} v${f.version}${f.thumb ? ' · thumbs ' + f.thumb : ''}${f.tags.length ? ' · ' + f.tags.join(', ') : ''}`, link);
      commit('feedback'); return f.id;
    }
    f = feedbackRec(x); doc.feedback.push(f);
    const v = vid(f.videoId), t = take(v, f.variantId);
    if (b?.auditId) doc.audit = doc.audit.filter(e => e.id !== b.auditId);       // the change line is folded into this one
    audit(actor, f.requestChanges ? 'studio.request_changes' : 'studio.feedback', f.videoId, `${f.requestChanges ? 'Asked for changes' : 'Feedback'} on take ${t?.label || '?'} v${f.version}${b ? ` · made version ${b.version}: ${b.whats.join('; ')}` : ''}${f.thumb ? ' · thumbs ' + f.thumb : ''}${f.tags.length ? ' · ' + f.tags.join(', ') : ''}`, `#/studio/${f.videoId}?take=${f.variantId}`);
    commit('feedback'); return f.id;
  },
  deleteFeedback(id, actor = 'owner') { const f = doc.feedback.find(y => y.id === id); if (!f) return; doc.feedback = doc.feedback.filter(y => y !== f); audit(actor, 'studio.feedback_delete', f.videoId, 'Deleted a piece of feedback', `#/studio/${f.videoId}?take=${f.variantId}`); commit('feedback'); },
  /** Forget learned preferences: feedback stays on its takes, but no longer steers suggestions. */
  resetLearning(actor = 'owner') { doc.learning = { resetAt: new Date().toISOString() }; audit(actor, 'learning.reset', 'profile', 'Reset what RICHARD learned from your feedback', '#/settings'); commit('feedback'); },
  /** Approve one take. Refused (returns the reason) while it is not finished or has unresolved blocking findings. */
  approveTake(videoId, varId, actor = 'owner') {
    const v = vid(videoId), t = take(v, varId); if (!t) return 'That take was not found.';
    if (!takeReady(t)) return 'This take is not finished yet.';
    const open = t.findings.filter(f => f.severity === SEVERITY.BLOCK && !f.resolved && f.version === t.version);
    if (open.length) return `${open.length} final ${open.length === 1 ? 'check needs' : 'checks need'} you first.`;
    v.approvedVariantId = t.id; v.approvedAt = new Date().toISOString(); v.stage = 'approved';
    audit(actor, 'studio.approve', v.id, `Approved take ${t.label} (version ${t.version}) of "${v.title}"`, `#/studio/${v.id}?take=${t.id}`); commit('studio'); return '';
  },
  unapproveTake(videoId, actor = 'owner') { const v = vid(videoId); if (!v?.approvedVariantId) return; const t = take(v, v.approvedVariantId); v.approvedVariantId = ''; v.approvedAt = null; v.stage = 'review';
    audit(actor, 'studio.unapprove', v.id, `Took back approval of take ${t?.label || ''}`, `#/studio/${v.id}`); commit('studio'); },

  /* ---- Wave 7: the video file (docs/WAVE7-BRIEF.md section 4). Tubeline keeps only a note that a file was made, never the file. ---- */
  /** A video file of a take was made on this device (Studio's Video file card, export.js makeFile). rec: {version, picture, engine,
   *  name, bytes, sec, width, height, fps, codec, sound, soundLabel, soundKey, soundAi, demo}. Replaces the take's earlier note.
   *  Not a change of the take: no new version, no stage made again, approval kept. Returns '' when done or the plain reason. */
  markFileMade(videoId, varId, rec = {}, actor = 'owner') {
    const v = vid(videoId), t = take(v, varId); if (!t) return 'That take was not found.';
    const r = rec && typeof rec === 'object' ? rec : {}, ver = Number(r.version);
    if (!Number.isInteger(ver) || ver < 1) return 'The file does not say which version of the take it shows.';
    if (ver > t.version) return `The file says it shows version ${ver}, but the take is only at version ${t.version}.`;
    if (typeof r.name !== 'string' || !r.name.trim()) return 'The file has no name.';
    if (!(Number(r.sec) > 0)) return 'The file has no length.';
    if (r.sound !== undefined && !FILE_SOUND.includes(r.sound)) return 'That is not one of the sound choices.';
    const f = fileMade({ ...r, version: ver, at: new Date().toISOString(), savedAt: null, demo: r.demo ?? v.demo });
    if (!f) return 'The file could not be noted.';
    t.file = f;
    t.sound = soundOfFile(f);   // R61: making the file with a sound is choosing that sound (so the file matches the choice)
    audit(actor, 'studio.file_made', v.id, `Made a video file of Take ${t.label}, version ${f.version} of “${v.title}”: ${clock(f.sec)}, ${f.width} x ${f.height}, ${FILE_SOUND_WORDS[f.sound]}, ${mb(f.bytes)}. Made on this device; nothing was uploaded.${f.demo ? ' (demo)' : ''}`,
      `#/studio/${v.id}?take=${t.id}&panel=file`);
    commit('studio'); return '';
  },
  /** R61: the sound he chose for the take's video file (Studio's Video file card: he picked a sound, or his recordings or chosen audio
   *  file changed in the recorder or chooser). key: voiceover.js soundKey of that choice now ('' for none). Kept with the take so a
   *  reload keeps it; export.js fileState judges the take's file against it on every screen. Not a change of the take (no new version,
   *  no activity line: it is a setting of the card). Returns '' when done (or nothing changed) or the plain reason. */
  setTakeSound(videoId, varId, kind, key = '') {
    const v = vid(videoId), t = take(v, varId); if (!t) return 'That take was not found.';
    if (!FILE_SOUND.includes(kind)) return 'That is not one of the sound choices.';
    /* R62: an empty key for his own voice or an audio file = picked, but nothing recorded or chosen yet (export.js fileState then
     * does not judge the file on sound: Make could not make a different file yet) */
    if (kind !== 'none' && (typeof key !== 'string' || !/^([0-9a-f]{16})?$/.test(key))) return 'The sound could not be read.';
    const next = takeSound({ kind, key, at: new Date().toISOString() });
    if (t.sound && t.sound.kind === next.kind && t.sound.key === next.key) return '';
    t.sound = next; commit('studio'); return '';
  },
  /** He pressed Save to this computer on the take's file. Tubeline cannot see where it went: it knows only that he pressed Save.
   *  Pressing it again within a minute updates the same activity line. Returns '' when done or the plain reason. */
  noteFileSaved(videoId, varId, actor = 'owner') {
    const v = vid(videoId), t = take(v, varId); if (!t) return 'That take was not found.';
    if (!t.file) return 'No video file of this take was made.';
    /* R64: never in the demo (contracts.js canSaveFile, the one judge every screen uses): a demo file is for watching only */
    if (!canSaveFile(doc, t)) return DEMO_FILE_WORDS.watch;
    t.file.savedAt = new Date().toISOString();
    /* R63: no "You" in the line itself: every place that shows a line already says who did it ("You: Pressed Save ...") */
    auditSoon(actor, 'studio.file_saved', v.id, `Pressed Save to this computer for the video file of Take ${t.label}, version ${t.file.version}.${t.file.demo ? ' (demo)' : ''}`, `#/studio/${v.id}?take=${t.id}&panel=file`);
    commit('studio'); return '';
  },
  /** R63: his answer to "Is this an AI voice?" for the audio file the take's video file was made with (Studio's Video file card,
   *  or the audio-file chooser, both through voiceover.js setFileAi first; Studio calls this only when the chosen audio file is the
   *  one the file was made with). ai: 'yes' | 'no' | 'unsure' (or true | false | null). It changes only which notes Publishing
   *  shows (the file-ai item); never filled in by Tubeline. No activity line, no new version, approval kept. Returns '' or the reason. */
  setFileSoundAi(videoId, varId, ai) {
    const v = vid(videoId), t = take(v, varId); if (!t) return 'That take was not found.';
    if (!t.file || t.file.sound !== 'file') return 'This take has no video file made with an audio file.';
    const val = ai === 'yes' || ai === true ? true : ai === 'no' || ai === false ? false : ai === 'unsure' || ai === null || ai === '' ? null : undefined;
    if (val === undefined) return 'That is not one of the answers.';
    if (t.file.soundAi === val) return '';
    t.file.soundAi = val; commit('studio'); return '';
  }
};

/* ---- Wave 7 words (the activity lines above) ---- */
const FILE_SOUND_WORDS = { none: 'no voice', voice: 'your own voice', file: 'your audio file' };
/** 49 -> "0:49", 72.4 -> "1:12" (whole seconds, as the file's length is shown everywhere) */
function clock(sec) { const s = Math.round(Number(sec) || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
/** Decimal megabytes, one decimal, as Finder shows sizes: 31200000 -> "31.2 MB" */
function mb(bytes) { return `${((Number(bytes) || 0) / 1e6).toFixed(1)} MB`; }

/* ---- Wave 6 helpers ---- */
/** Today's calendar date in his time zone, YYYY-MM-DD. */
function todayYmd(t = Date.now()) {
  const zone = doc?.profile?.timezone || undefined;
  try { const f = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t)), g = (k) => f.find(x => x.type === k)?.value;
    return `${g('year')}-${g('month')}-${g('day')}`; } catch { return new Date(t).toISOString().slice(0, 10); }
}
function startWhy(d) {
  if (typeof d !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(Date.parse(d + 'T00:00:00Z'))) return 'Pick a date.';
  return d > todayYmd() ? 'Pick today or an earlier day.' : '';
}
function checkWhy(c) {
  if (!c.from || !c.to) return 'Pick the first and last day of the period.';
  if (c.from > c.to) return 'The first day must come before the last day.';
  if (c.earned == null && c.spent == null) return 'Type what was earned or what was spent (or both).';
  return '';
}
const usd = (n) => n == null ? 'not given' : '$' + n.toFixed(2);
function checkWords(c) { return `earned ${usd(c.earned)}, spent ${usd(c.spent)}${c.source === 'demo' ? ' (demo numbers, made up)' : ''}`; }
function linkWords(l) {
  if (!l.kind) return 'not decided yet';
  if (l.kind === 'own') return `your own small offer${l.name ? ` "${l.name}"` : ''}`;
  return `an affiliate program (paid links)${l.program === 'amazon' ? ': Amazon Associates' : l.program === 'other' ? `: ${l.programName || 'another program'}` : ''}${l.name ? `, "${l.name}"` : ''}`;
}
/** An activity line that typing would repeat: the same action on the same thing within a minute updates the last line instead. */
function auditSoon(actor, action, target, detail, link) {
  const e = doc.audit[doc.audit.length - 1];
  if (e && e.action === action && e.target === target && e.actor === actor && Date.now() - Date.parse(e.at) < 60e3) { e.detail = String(detail).slice(0, 400); e.at = new Date().toISOString(); return; }
  audit(actor, action, target, detail, link);
}

/* ---- Wave 5 words ---- */
const XP_FIELD = { hook: 'hook', cover: 'cover', title: 'title', description: 'description', timing: 'posting time', cadence: 'posting rhythm', setup: 'channel setup' };
const XP_STATUS = { planned: 'planned', running: 'running', waiting: 'waiting for its age', done: 'done', dropped: 'dropped' };
const AGE_WORDS = { '1h': '1 hour', '24h': '24 hours', '7d': '7 days' };
const META_WORDS = { title: 'title', description: 'description', cover: 'cover' };

/* ---- Studio helpers ---- */
const vid = (id) => doc.videos.find(x => x.id === id);
/* R49: an experiment's atStart (contracts.js experiment): the Short's takes as they are when the experiment is given it. Facts only:
 * scene 1's words, the cover text and the length; the Live engine reads them. null when no Short is given. */
function takesAtStart(id) {
  const v = id && vid(id); if (!v) return null;
  return { at: new Date().toISOString(), takes: (v.variants || []).map(t => ({ variantId: t.id, label: t.label, version: t.version, hook: String(t.scenes?.[0]?.text || ''),
    cover: String(t.thumbnail?.text || ''), sec: Math.round(t.media?.durationSec || (t.scenes || []).reduce((a, sc) => a + (Number(sc.dur) || 0), 0) || 0) })) };
}
const take = (v, id) => v?.variants.find(x => x.id === id);
const job = (id) => doc.publishJobs.find(j => j.id === id);
/** One line in a publish job's own log (newest last, 60 kept). */
function jlog(j, text, kind = 'info', actor = 'system') { j.log.push({ at: new Date().toISOString(), text: String(text).slice(0, 300), kind }); if (j.log.length > 60) j.log.shift(); j.updatedAt = new Date().toISOString(); }
/* R34: the owner's standing answers to YouTube's three questions (Settings > Automation, his explicit choice; null = ask me each
 * time). They fill only a YouTube upload automation set up, only a question that upload has no answer to yet, and the upload's
 * own log says so in his words. Returns the words ('' when nothing was filled). */
const STANDING = [['madeForKids', 'Made for kids'], ['synthetic', 'Altered or synthetic content'], ['paidPlacement', 'Paid product placement']];
function standingFill(j) {
  const s = doc.automation?.standing || {}, set = STANDING.filter(([k]) => j[k] == null && (s[k] === true || s[k] === false));
  if (!set.length) return '';
  for (const [k] of set) j[k] = s[k];
  const words = set.map(([k, w]) => `${w}: ${s[k] ? 'Yes' : 'No'}`).join('; ');
  jlog(j, `Answered from your standing answers in Settings, Automation (you chose them there): ${words}.`, 'info', 'system');
  return words;
}
export const takeReady = (t) => STAGES.every(s => t.stages[s].status === JOB.DONE);
/** Apply one owner change to a take: version + 1, history entry, and re-queue only what depends on it (DEPENDS[kind]).
 *  An approved take that changes loses its approval (the approved version must be the one that gets published). */
/*  Changes made in one go (one press of "Make these changes": scene words, voice and thumbnail together) are ONE new version:
 *  the first change opens a batch, the others in the same moment join it. The batch ends once the current script turn is over. */
let batch = null;
function change(videoId, varId, kind, mutate, actor) {
  const v = vid(videoId), t = take(v, varId); if (!t) return false;
  const join = batch && batch.takeId === t.id && batch.version === t.version && batch.actor === actor;
  const what = mutate(t); if (!what) return false;
  const link = `#/studio/${v.id}?take=${t.id}`;
  if (join) {
    batch.whats.push(what);
    const h = t.history[t.history.length - 1]; if (h && h.version === t.version) h.what = batch.whats.join('; ').slice(0, 200);
  } else {
    const b = batch = { takeId: t.id, from: t.version, version: t.version + 1, actor, whats: [what], auditId: '', reasons: {} };
    queueMicrotask(() => { if (batch === b) batch = null; });
    t.version += 1; t.history = [...t.history, { version: t.version, at: new Date().toISOString(), what, actor }].slice(-50);
  }
  for (const s of DEPENDS[kind] || []) { const r = batch.reasons[s] = [...(batch.reasons[s] || []), what]; t.stages[s] = stageState({ ...t.stages[s], status: JOB.QUEUED, error: '', reason: r.join('; ') }); }
  if (v.approvedVariantId === t.id) {                  // never silent: the approval goes, and the activity says so
    v.approvedVariantId = ''; v.approvedAt = null; v.stage = 'review';
    audit(actor, 'studio.unapprove', v.id, `Approval of take ${t.label} (version ${batch.from}) taken back: you changed it, so version ${t.version} needs approving again`, link);
  }
  if (v.stage === 'review' && !v.variants.some(takeReady)) v.stage = 'producing';
  const detail = `Take ${t.label} v${t.version}: ${batch.whats.join('; ')}`;
  const ev = batch.auditId && doc.audit.find(e => e.id === batch.auditId);
  if (ev) ev.detail = detail.slice(0, 400); else { audit(actor, 'studio.change', v.id, detail, link); batch.auditId = doc.audit[doc.audit.length - 1]?.id || ''; }
  commit('studio'); return true;
}

/* ---------- derived facts views and RICHARD share ---------- */
export function missingSetupFields(d = doc) {
  const p = d.profile, has = { name: p.name, niche: p.niche, audience: p.audience, format: p.format, voice: p.tone, goals: p.goal, budget: p.budgetPerVideo || p.budgetPerMonth, timezone: p.timezone, boundaries: p.boundaries.length || d.setup.skipped.includes('boundaries'), availability: p.availability || d.setup.skipped.includes('availability') };
  return SETUP_FIELDS.filter(f => !has[f.k]);
}
export function connectionHealth(d = doc) {
  return Object.values(d.connections).map(c => ({ provider: c.provider, ok: c.status === CONN.OK, status: c.status, account: c.account, lastOkAt: c.lastOkAt, demo: c.demo }));
}
export { workspace };

/* ---------- Wave 7 lead self check: schema 12 (R61: 13), the file actions, the chosen sound and the demo data ----------
 * Runs the real ACTIONS on a scratch copy (a second instance of this module, loaded with a fake live adapter that saves nothing), so
 * the owner's workspace and browser storage are never touched. Returns {ok, pass, fail}. */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const C = await import('./contracts.js'), F = await import('./fixtures.js');
    /* demo data: no file records anywhere (a "File made" with no file behind it would be untrue) */
    const demo = C.migrate(F.demoWorkspace());
    ok(demo.schema === C.SCHEMA && C.SCHEMA === 13 && demo.videos.every(v => v.variants.every(t => t.file === null && t.sound === null)) && !JSON.stringify(F.demoWorkspace()).includes('"file":{'), 'Wave 7 / R61: fresh demo data is schema 13 and has no file record and no chosen sound');
    /* fileMade: null when empty, kept and bounded otherwise */
    const fm = C.fileMade({ name: 'x-take-a-v2-demo.mp4', version: 2, sec: 49, bytes: 31.2e6, sound: 'voice', soundAi: 'maybe', savedAt: 'nonsense', picture: '0123456789abcdef0123', demo: true });
    ok(C.fileMade(null) === null && C.fileMade({}) === null && C.fileMade({ name: '' }) === null && fm && fm.version === 2 && fm.sound === 'voice' && fm.soundAi === null && fm.savedAt === null
      && fm.picture.length === 16 && fm.width === 1080 && fm.height === 1920 && fm.fps === 30 && C.fileMade({ name: 'a.mp4', sound: 'speech' }).sound === 'none', 'Wave 7: fileMade is null when empty and bounds every field');
    /* migration 11 -> 12 on a schema-11 document with takes: every take gains file: null, nothing else changes */
    const t11 = C.variant({ id: 'var_m1', label: 'A', version: 3, scenes: [{ id: 'sc1', text: 'One.', dur: 4 }] }), v11 = C.video({ id: 'vid_m1', title: 'Migration check', variants: [t11], demo: false });
    const d11 = JSON.parse(JSON.stringify({ ...C.workspace({ videos: [v11] }), schema: 11 })); for (const v of d11.videos) for (const t of v.variants) delete t.file;
    const d12 = C.migrate(JSON.parse(JSON.stringify(d11))), strip = (d) => { const c = JSON.parse(JSON.stringify(d)); delete c.schema; for (const v of c.videos) for (const t of v.variants) delete t.file; return JSON.stringify(c); };
    const strip13 = (d) => { const c = JSON.parse(strip(d)); for (const v of c.videos) for (const t of v.variants) delete t.sound; return JSON.stringify(c); };
    ok(d12.schema === C.SCHEMA && d12.videos[0].variants[0].file === null && d12.videos[0].variants[0].sound === null && strip13(d12) === strip13(d11), 'Wave 7: migration 11 -> 12 (-> 13) adds file: null (and sound: null) to every take and changes nothing else');
    /* R61: migration 12 -> 13: a take with a file gets the sound that file was made with (it matches as before); others get null */
    const fileRec = { at: '2026-12-10T10:00:00.000Z', version: 3, picture: 'abcdef0123456789', engine: 'w7-1', name: 'migration-check-take-a-v3.mp4', bytes: 1e6, sec: 10, sound: 'file', soundKey: '0123456789abcdef' };
    const d12b = JSON.parse(JSON.stringify({ ...C.workspace({ videos: [C.video({ id: 'vid_m2', title: 'Migration check 2', variants: [C.variant({ id: 'var_m2', label: 'A', version: 3, file: fileRec }), C.variant({ id: 'var_m3', label: 'B' })], demo: false })] }), schema: 12 }));
    for (const v of d12b.videos) for (const t of v.variants) delete t.sound;
    const d13 = C.migrate(JSON.parse(JSON.stringify(d12b))), [m2, m3] = d13.videos[0].variants;
    ok(d13.schema === 13 && m2.sound?.kind === 'file' && m2.sound.key === fileRec.soundKey && m2.sound.at === fileRec.at && m3.sound === null && JSON.stringify(m2.file) === JSON.stringify(d12b.videos[0].variants[0].file),
      'R61: migration 12 -> 13 gives a take with a file the sound it was made with, and every other take no chosen sound');
    ok(C.takeSound(null) === null && C.takeSound({ kind: 'music' }) === null && C.takeSound({ kind: 'none', key: 'ffffffffffffffff' }).key === '' && C.takeSound({ kind: 'voice', key: '0123456789abcdef0123' }).key.length === 16, 'R61: takeSound is null when empty or unknown and bounds the key');
    /* the two actions, on a scratch store */
    const S = await import('./store.js?file-selfcheck');
    const t0 = C.variant({ id: 'var_f1', label: 'A', version: 3, scenes: [{ id: 'sc1', text: 'One.', dur: 4 }], stages: Object.fromEntries(C.STAGES.map(s => [s, { status: 'done', version: 3 }])) });
    const base = C.workspace({ mode: 'demo', videos: [C.video({ id: 'vid_f1', title: 'File check', stage: 'approved', approvedVariantId: 'var_f1', approvedAt: new Date().toISOString(), variants: [t0], demo: true })] });
    await S.load({ mode: 'live', liveAdapter: { load: async () => JSON.parse(JSON.stringify(base)), save: async () => {} } }); S.get().mode = 'demo';
    const A = S.ACTIONS, V = () => S.get().videos[0], T = () => V().variants[0], n0 = S.get().audit.length, stages0 = JSON.stringify(T().stages);
    const rec = { version: 3, picture: 'abcdef0123456789', engine: 'w7-1', name: 'file-check-take-a-v3-demo.mp4', bytes: 31.2e6, sec: 49, width: 1080, height: 1920, fps: 30, codec: 'avc1.640028', sound: 'none', soundLabel: 'None: pictures and captions only' };
    ok(A.markFileMade('vid_f1', 'var_nope', rec) !== '' && A.markFileMade('vid_f1', 'var_f1', { ...rec, version: 4 }) !== '' && A.markFileMade('vid_f1', 'var_f1', { ...rec, version: 0 }) !== ''
      && A.markFileMade('vid_f1', 'var_f1', { ...rec, name: '' }) !== '' && A.markFileMade('vid_f1', 'var_f1', { ...rec, sec: 0 }) !== '' && A.noteFileSaved('vid_f1', 'var_f1') !== ''
      && T().file === null && S.get().audit.length === n0, 'Wave 7: markFileMade refuses an unknown take, a version above the take or below 1, no name, no length; noteFileSaved refuses with no file; nothing changed');
    const r1 = A.markFileMade('vid_f1', 'var_f1', rec), e1 = S.get().audit[S.get().audit.length - 1];
    ok(r1 === '' && T().file?.name === rec.name && T().file.version === 3 && T().file.savedAt === null && T().file.demo === true && T().version === 3 && V().approvedVariantId === 'var_f1' && V().stage === 'approved'
      && JSON.stringify(T().stages) === stages0 && e1.action === 'studio.file_made' && e1.link === '#/studio/vid_f1?take=var_f1&panel=file'
      && e1.detail === 'Made a video file of Take A, version 3 of “File check”: 0:49, 1080 x 1920, no voice, 31.2 MB. Made on this device; nothing was uploaded. (demo)',
      `Wave 7: markFileMade notes the file without a new version, keeps the approval and writes its activity line (${e1.detail})`);
    /* R64 (the owner's rule): in the demo, or for a file made from demo data, Save can never be noted (canSaveFile, the one judge) */
    { const nD = S.get().audit.length;
      ok(A.noteFileSaved('vid_f1', 'var_f1') === C.DEMO_FILE_WORDS.watch && T().file.savedAt === null && S.get().audit.length === nD, 'R64: noteFileSaved refuses in the demo; nothing changed');
      S.get().mode = 'live';
      ok(A.noteFileSaved('vid_f1', 'var_f1') !== '' && T().file.savedAt === null && S.get().audit.length === nD, 'R64: noteFileSaved refuses a file made from demo data, even outside the demo');
      T().file.demo = false; }
    const r2 = A.noteFileSaved('vid_f1', 'var_f1'), n2 = S.get().audit.length, e2 = S.get().audit[n2 - 1], r3 = A.noteFileSaved('vid_f1', 'var_f1');
    ok(r2 === '' && r3 === '' && !!T().file.savedAt && e2.action === 'studio.file_saved' && e2.detail === 'Pressed Save to this computer for the video file of Take A, version 3.' && S.get().audit.length === n2,
      `Wave 7: noteFileSaved (his own workspace) sets savedAt and writes one activity line (pressing Save again updates it) (${e2.detail})`);
    S.get().mode = 'demo';
    ok(A.markFileMade('vid_f1', 'var_f1', { ...rec, version: 2, sound: 'file', soundAi: true }) === '' && T().file.version === 2 && T().file.savedAt === null && T().file.soundAi === true,
      'Wave 7: making it again replaces the note (an earlier version may be noted; savedAt starts empty again)');
    /* R61: the take's chosen sound: markFileMade sets it to the file's; setTakeSound keeps a pick, writes no activity line, no version */
    const n5 = S.get().audit.length, ver5 = T().version;
    ok(A.markFileMade('vid_f1', 'var_f1', { ...rec, sound: 'file', soundKey: 'feedfacefeedface' }) === '' && T().sound?.kind === 'file' && T().sound.key === 'feedfacefeedface', 'R61: markFileMade keeps the file\'s sound as the take\'s chosen sound');
    const n6 = S.get().audit.length;
    ok(A.setTakeSound('vid_f1', 'var_f1', 'none') === '' && T().sound.kind === 'none' && T().sound.key === '' && A.setTakeSound('vid_f1', 'var_f1', 'voice', '0123456789abcdef') === '' && T().sound.kind === 'voice'
      && A.setTakeSound('vid_nope', 'var_f1', 'none') !== '' && A.setTakeSound('vid_f1', 'var_f1', 'speech') !== '' && A.setTakeSound('vid_f1', 'var_f1', 'file', 'xyz') !== '' && T().sound.kind === 'voice'
      && S.get().audit.length === n6 && n6 === n5 + 1 && T().version === ver5 && V().approvedVariantId === 'var_f1', 'R61: setTakeSound keeps his pick (no activity line, no new version, approval kept) and refuses what it does not know');
    ok(A.setTakeSound('vid_f1', 'var_f1', 'file', '') === '' && T().sound.kind === 'file' && T().sound.key === '' && S.get().audit.length === n6,
      'R62: setTakeSound keeps a pick that is not complete yet (his own voice or an audio file with nothing recorded or chosen) with an empty key');
    /* R63: his answer about the file's audio, kept on the file's note (no line, no version, approval kept); refused without an audio file */
    { const n7 = S.get().audit.length, ver7 = T().version;
      ok(A.markFileMade('vid_f1', 'var_f1', { ...rec, version: ver7, sound: 'file', soundKey: 'feedfacefeedface', soundAi: null }) === '' && T().file.soundAi === null
        && A.setFileSoundAi('vid_f1', 'var_f1', 'yes') === '' && T().file.soundAi === true && A.setFileSoundAi('vid_f1', 'var_f1', 'no') === '' && T().file.soundAi === false
        && A.setFileSoundAi('vid_f1', 'var_f1', 'unsure') === '' && T().file.soundAi === null && A.setFileSoundAi('vid_f1', 'var_f1', 'maybe') !== ''
        && S.get().audit.length === n7 + 1 && T().version === ver7 && V().approvedVariantId === 'var_f1'
        && A.markFileMade('vid_f1', 'var_f1', { ...rec, version: ver7, sound: 'none' }) === '' && A.setFileSoundAi('vid_f1', 'var_f1', 'yes') !== '' && T().file.soundAi === null,
        'R63: setFileSoundAi keeps his answer on a file made with an audio file (Yes, No, Not sure), with no activity line or new version; refused for a file with no audio file'); }
  } catch (e) { fail.push('Wave 7 lead self check stopped: ' + (e?.message || e)); }
  return { ok: !fail.length, pass, fail };
}
