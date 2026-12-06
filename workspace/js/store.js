/* Tubeline workspace: the one store.
 * - Holds the workspace document (contracts.workspace), saves it, and tells views when it changes.
 * - Demo mode saves to this browser only (key tl-workspace-v1, separate from the public guide's autopilot-v1).
 * - Live mode hands saving to an adapter (js/live.js) that talks to Supabase under row-level security.
 * - All changes go through ACTIONS. RICHARD may only call actions, and consequential ones need a confirmed proposal.
 */
import { migrate, workspace, auditEvent, channelProfile, providerConnection, CONN, MODE, SETUP_FIELDS } from './contracts.js';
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
    audit(actor, 'profile.update', Object.keys(patch).join(', '), detail, '#/settings'); commit('profile');
  },
  setupAdvance(step, { skipped } = {}) {
    doc.setup.step = step; doc.setup.startedAt ||= new Date().toISOString();
    if (skipped && !doc.setup.skipped.includes(skipped)) doc.setup.skipped.push(skipped);
    commit('setup');
  },
  setupFinish(detail = '') { doc.setup.done = true; audit('owner', 'setup.finish', 'workspace', detail || 'Setup finished', '#/settings'); commit('setup'); },
  setupRestart(actor = 'owner') { doc.setup = { step: 0, done: false, skipped: [], startedAt: new Date().toISOString() }; audit(actor, 'setup.restart', 'workspace', 'Setup restarted', '#/setup'); commit('setup'); },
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
  logAudit(actor, action, target, detail, link) { audit(actor, action, target, detail, link); commit('audit'); }
};

/* ---------- derived facts views and RICHARD share ---------- */
export function missingSetupFields(d = doc) {
  const p = d.profile, has = { name: p.name, niche: p.niche, audience: p.audience, format: p.format, voice: p.tone, goals: p.goal || p.cadencePerWeek, budget: p.budgetPerVideo || p.budgetPerMonth, timezone: p.timezone, boundaries: p.boundaries.length || d.setup.skipped.includes('boundaries'), availability: p.availability || d.setup.skipped.includes('availability') };
  return SETUP_FIELDS.filter(f => !has[f.k]);
}
export function connectionHealth(d = doc) {
  return Object.values(d.connections).map(c => ({ provider: c.provider, ok: c.status === CONN.OK, status: c.status, account: c.account, lastOkAt: c.lastOkAt, demo: c.demo }));
}
export { workspace };
