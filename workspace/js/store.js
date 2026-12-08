/* Tubeline workspace: the one store.
 * - Holds the workspace document (contracts.workspace), saves it, and tells views when it changes.
 * - Demo mode saves to this browser only (key tl-workspace-v1, separate from the public guide's autopilot-v1).
 * - Live mode hands saving to an adapter (js/live.js) that talks to Supabase under row-level security.
 * - All changes go through ACTIONS. RICHARD may only call actions, and consequential ones need a confirmed proposal.
 */
import { migrate, workspace, auditEvent, channelProfile, providerConnection, CONN, MODE, SETUP_FIELDS, research as researchRec, idea as ideaRec, ideaBatch, video as videoRec, variant as variantRec, stageState, scene as sceneRec, claim as claimRec, costLine, preflightFinding, feedback as feedbackRec, STAGES, DEPENDS, JOB, SEVERITY } from './contracts.js';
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

/** Load the workspace. Demo: browser storage, seeded with clearly-labelled demo records. Live: the adapter. */
export async function load({ mode = MODE.DEMO, liveAdapter = null } = {}) {
  adapter = mode === MODE.LIVE ? liveAdapter : null;
  const legacy = readJSON(LEGACY);
  if (adapter) {
    const remote = await adapter.load();                 // throws on auth failure; caller shows sign-in
    doc = migrate(remote, legacy); doc.mode = MODE.LIVE;
  } else {
    const local = readJSON(KEY);
    doc = local ? migrate(local, legacy) : migrate(demoWorkspace(), legacy);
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
  resetDemo() { if (doc.mode !== MODE.DEMO) return; doc = migrate(demoWorkspace(), null); commit('load'); },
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
    audit(actor, 'studio.unapprove', v.id, `Took back approval of take ${t?.label || ''}`, `#/studio/${v.id}`); commit('studio'); }
};

/* ---- Studio helpers ---- */
const vid = (id) => doc.videos.find(x => x.id === id);
const take = (v, id) => v?.variants.find(x => x.id === id);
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
