/* Tubeline workspace: the shell (builder A).
 * paintShell(doc, route, why) is called on every route change and store change. It builds the frame once and then
 * patches only the parts whose markup changed, so calling it often is cheap and never steals focus.
 * Also exports small shared pieces the views use: icons, derived facts (week, attention, next upload, refresh).
 */
import * as store from './store.js';
import { esc, rel, chip } from './ui.js';
import { CONN, STAGES } from './contracts.js';

/* ---------- icons (stroke, 24 grid, currentColor) ---------- */
const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  overview: P('<rect x="3" y="3" width="7.5" height="9" rx="2"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="2"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2"/><rect x="3" y="15" width="7.5" height="6" rx="2"/>'),
  research: P('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.5-4.5"/>'),
  studio: P('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.5 4.5 2.5-4.5 2.5z" fill="currentColor"/>'),
  publishing: P('<path d="M12 15V4"/><path d="m7.5 8.5 4.5-4.5 4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  live: P('<path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/>'),
  plan: P('<path d="M8 6h12M8 12h12M8 18h12"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>'),
  settings: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  privacy: P('<path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>'),
  more: P('<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>'),
  sun: P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: P('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),
  chev: P('<path d="m9 6 6 6-6 6"/>'),
  down: P('<path d="m6 9 6 6 6-6"/>'),
  arrowUp: P('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  arrowDown: P('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  alert: P('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.01"/>'),
  plug: P('<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>'),
  clock: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  info: P('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>'),
  check: P('<path d="m5 12 5 5 9-10"/>'),
  sparkle: P('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  calendar: P('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  play: '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M0 0l12 7-12 7z" fill="#fff"/></svg>',
  dice: P('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2" fill="currentColor"/><circle cx="16" cy="16" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="16" cy="8" r="1.2" fill="currentColor"/><circle cx="8" cy="16" r="1.2" fill="currentColor"/>'),
  chart: P('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>')
};
export const markSvg = () => `<span class="mark" aria-hidden="true">${ICONS.play}</span>`;

/* ---------- derived facts shared by shell and views ---------- */
const DAY = 864e5;
export const STALE_MS = DAY;
export const STAGE_WORDS = { script: 'Script', facts: 'Fact check', storyboard: 'Storyboard', visuals: 'Visuals', narration: 'Narration', captions: 'Captions', assembly: 'Assembly', metadata: 'Title and description', preflight: 'Final checks' };
export const JOB_WORDS = { queued: ['Waiting', 'idle'], running: ['Working', 'info'], needs_you: ['Needs you', 'warn'], failed: ['Failed', 'bad'], done: ['Done', 'ok'], cancelled: ['Cancelled', 'idle'] };
export const VSTAGE_WORDS = { idea: ['Idea', 'idle'], draft: ['Draft', 'idle'], producing: ['Producing', 'info'], review: ['Ready to review', 'warn'], approved: ['Approved', 'ok'], scheduled: ['Scheduled', 'ok'], published: ['Published', 'ok'] };
export const VIS_WORDS = { private: 'Private (only you can see it)', unlisted: 'Unlisted (anyone with the link)', public: 'Public (everyone)' };
export const PROVIDER_WORDS = { youtube: 'YouTube', elevenlabs: 'ElevenLabs' };
export const CONN_WORDS = { connected: ['Connected', 'ok'], not_connected: ['Not connected', 'idle'], skipped: ['Skipped for now', 'warn'], expired: ['Access expired', 'bad'], error: ['Problem', 'bad'], testing: ['Checking…', 'info'] };

export function weekNow(doc) {
  const s = doc.plan?.start;
  if (!/^\d{4}-\d\d-\d\d$/.test(s || '')) return { n: 1, started: false, of: 10 };
  const start = new Date(s + 'T00:00:00'), n = Math.floor((Date.now() - start) / (7 * DAY)) + 1;
  return { n: Math.max(1, Math.min(10, n)), started: true, of: 10, over: n > 10, start };
}
export function latestRefresh(doc) {
  const all = doc.analytics || [], ch = all.filter(a => a.scope === 'channel');   // the channel pull is the refresh that matters
  const t = (ch.length ? ch : all).map(a => a.fetchedAt).filter(Boolean).sort().pop() || null;
  return { at: t, stale: !t || Date.now() - new Date(t) > STALE_MS };
}
export function nextUpload(doc) {
  const now = Date.now();
  const list = (doc.videos || []).filter(v => v.scheduledFor && new Date(v.scheduledFor) > now).sort((a, b) => new Date(a.scheduledFor) - new Date(b.scheduledFor));
  const v = list[0]; if (!v) return null;
  const job = (doc.publishJobs || []).find(j => j.videoId === v.id) || null;
  return { video: v, job, at: v.scheduledFor, visibility: job?.visibility || 'private' };
}
export function failedStages(doc) {
  const out = [];
  for (const v of doc.videos || []) for (const t of v.variants || []) for (const s of STAGES) {
    const st = t.stages?.[s]; if (st && (st.status === 'failed' || st.status === 'needs_you')) out.push({ video: v, take: t, stage: s, state: st });
  }
  return out;
}
/** Takes whose every stage is done, on videos waiting for review. */
export function readyTakes(doc) {
  const out = [];
  for (const v of doc.videos || []) if (v.stage === 'review') { const ready = (v.variants || []).filter(t => STAGES.every(s => t.stages?.[s]?.status === 'done')); if (ready.length) out.push({ video: v, takes: ready }); }
  return out;
}
/** Providers that are not connected AND that some current work depends on. */
export function blockingProviders(doc) {
  const out = [], c = doc.connections || {};
  const voiceWork = (doc.videos || []).some(v => ['producing', 'review'].includes(v.stage));
  const publishWork = (doc.videos || []).some(v => ['approved', 'scheduled'].includes(v.stage));
  if (c.elevenlabs && c.elevenlabs.status !== CONN.OK && voiceWork) out.push({ provider: 'elevenlabs', status: c.elevenlabs.status, why: 'Narration for takes in Studio needs a voice connection.' });
  if (c.youtube && c.youtube.status !== CONN.OK && publishWork) out.push({ provider: 'youtube', status: c.youtube.status, why: 'Scheduled and approved videos need your channel connected to publish.' });
  return out;
}
/** Everything that needs the owner, most urgent first. Each item links to the exact place. */
export function attention(doc) {
  const items = [];
  for (const f of failedStages(doc)) items.push({ kind: f.state.status === 'failed' ? 'bad' : 'warn', icon: 'alert',
    title: `Take ${f.take.label} · ${STAGE_WORDS[f.stage]} ${f.state.status === 'failed' ? 'failed' : 'needs you'}`,
    detail: `${f.video.title}${f.state.error ? ' — ' + f.state.error : ''}${f.state.attempts ? ` (${f.state.attempts} ${f.state.attempts === 1 ? 'try' : 'tries'})` : ''}`,
    link: `#/studio/${f.video.id}?take=${f.take.id}`, label: 'Open in Studio' });
  for (const r of readyTakes(doc)) items.push({ kind: 'warn', icon: 'studio', title: `${r.takes.length} ${r.takes.length === 1 ? 'take is' : 'takes are'} ready to review`, detail: r.video.title, link: `#/studio/${r.video.id}`, label: 'Review' });
  for (const [p, c] of Object.entries(doc.connections || {})) {
    if (c.status === CONN.OK) continue;
    const [w] = CONN_WORDS[c.status] || ['Not connected'];
    const blocking = blockingProviders(doc).find(b => b.provider === p);
    items.push({ kind: c.status === CONN.EXPIRED || c.status === CONN.ERROR ? 'bad' : 'warn', icon: 'plug', title: `${PROVIDER_WORDS[p]}: ${w.toLowerCase()}`,
      detail: blocking ? blocking.why : (p === 'youtube' ? 'Needed to read your numbers and to publish.' : 'Needed for narration.'), link: '#/settings/connections', label: 'Connect' });
  }
  const r = latestRefresh(doc);
  if (r.stale) items.push({ kind: 'warn', icon: 'clock', title: r.at ? 'Channel numbers are out of date' : 'No channel numbers yet', detail: r.at ? `Last refreshed ${rel(r.at)}. Numbers older than a day may have changed.` : 'Connect YouTube to see real numbers.', link: '#/live', label: 'Open Live' });
  return items;
}
/** Connection chips. Before setup is finished they would claim connections the owner has not made, so show one neutral chip. */
export function healthHtml(doc) {
  if (!doc.setup?.done) return `<a href="#/setup" class="chip-link" title="Connections are set up during setup">${chip('Setup in progress', 'idle')}</a>`;
  return Object.values(doc.connections || {}).map(c => {
    const [w, k] = CONN_WORDS[c.status] || ['Unknown', 'idle'];
    return `<a href="#/settings/connections" class="chip-link" title="${esc(PROVIDER_WORDS[c.provider] + ': ' + w)}">${chip(PROVIDER_WORDS[c.provider] + ' ' + w.toLowerCase(), k)}</a>`;
  }).join('');
}
let lastDoc = null;
export function saveState() {
  const s = store.status;
  if (s.offline) return ['offline', 'Offline, changes kept on this device'];
  if (s.error) return ['error', s.error];
  if (!s.saved) return ['saving', 'Saving…'];
  return ['saved', 'Saved'];
}

/* ---------- painting ---------- */
const MAIN = ['overview', 'research', 'studio', 'publishing', 'live'];
const SECOND = [['plan', 'Channel plan'], ['settings', 'Settings'], ['privacy', 'Privacy']];
const LABEL = { overview: 'Overview', research: 'Research', studio: 'Studio', publishing: 'Publishing', live: 'Live' };
const last = new Map();
let built = false;

function patch(el, key, markup) { if (!el) return; if (last.get(key) === markup) return; last.set(key, markup); el.innerHTML = markup; }
function cur(id, routeId) { return id === routeId ? ' aria-current="page"' : ''; }
const navRoute = (id) => id === 'setup' ? '' : id;

function build() {
  const top = document.getElementById('topbar');
  top.innerHTML = `<div class="tb-brand" data-p="brand"></div><div class="tb-channel" data-p="channel"></div><div class="tb-health" data-p="health" aria-label="Connections"></div>
    <div class="tb-meta" data-p="meta"></div>
    <div class="tb-actions"><button type="button" class="btn btn-quiet btn-icon tb-theme" data-act="theme"></button>
    <button type="button" class="btn btn-ghost btn-richard" data-act="richard" aria-controls="richard" aria-expanded="false"><span class="r-orb" aria-hidden="true">R</span><span class="r-label">Ask RICHARD</span><span class="sr-only">Open RICHARD, your assistant</span></button></div>`;
  top.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'theme') { window.TL_WS_THEME?.toggle(); paintTheme(); }
    if (a.dataset.act === 'richard') document.dispatchEvent(new CustomEvent('richard:open'));
  });
  document.getElementById('tabbar').addEventListener('click', (e) => { if (e.target.closest('[data-act=more]')) openMore(); });
  built = true;
}
function paintTheme() {
  const b = document.querySelector('[data-act=theme]'); if (!b) return;
  const dark = document.documentElement.dataset.theme !== 'light';
  const m = dark ? ICONS.sun + '<span class="sr-only">Switch to light look</span>' : ICONS.moon + '<span class="sr-only">Switch to dark look</span>';
  patch(b, 'theme', m); b.title = dark ? 'Light look' : 'Dark look';
}
let moreRoute = '';
function openMore() {
  const d = document.createElement('dialog'); d.className = 'dlg sheet'; d.setAttribute('aria-label', 'More');
  d.innerHTML = `<div class="dlg-in"><h2>More</h2><nav class="sheet-list" aria-label="More pages">${SECOND.map(([id, l]) => `<a href="#/${id}"${cur(id, moreRoute)}>${ICONS[id]}${l}</a>`).join('')}
    </nav><div class="sheet-sec"><h3 class="small">Connections</h3><div class="chips">${lastDoc ? healthHtml(lastDoc) : ''}</div></div><nav class="sheet-list" aria-label="Look">
    <a href="#" data-act="theme">${document.documentElement.dataset.theme === 'light' ? ICONS.moon + 'Dark look' : ICONS.sun + 'Light look'}</a></nav>
    <div class="dlg-actions"><button type="button" class="btn btn-ghost" data-close>Close</button></div></div>`;
  d.addEventListener('click', (e) => {
    if (e.target === d || e.target.closest('[data-close]')) return d.close();
    const t = e.target.closest('[data-act=theme]'); if (t) { e.preventDefault(); window.TL_WS_THEME?.toggle(); paintTheme(); d.close(); return; }
    if (e.target.closest('a')) d.close();
  });
  d.addEventListener('close', () => { d.remove(); document.querySelector('[data-act=more]')?.focus(); });
  document.body.append(d); d.showModal();
}

export function paintShell(doc, route, why) {
  if (!doc) return;
  if (!built) build();
  lastDoc = doc;
  const id = navRoute(route?.id || 'overview');
  moreRoute = id;
  document.getElementById('shell')?.classList.toggle('is-setup', route?.id === 'setup');
  const demo = doc.mode === 'demo';
  const failed = failedStages(doc).length;

  patch(document.getElementById('nav'), 'nav', `
    <a class="brand" href="#/overview">${markSvg()}<span>Tubeline<small>Workspace</small></span></a>
    ${MAIN.map(k => `<a class="nav-link" href="#/${k}"${cur(k, id)}>${ICONS[k]}<span>${LABEL[k]}</span>${k === 'studio' && failed ? `<span class="badge" title="${failed} need you">${failed}<span class="sr-only"> need you</span></span>` : ''}</a>`).join('')}
    <div class="nav-sep" role="presentation"></div>
    ${SECOND.map(([k, l]) => `<a class="nav-link" href="#/${k}"${cur(k, id)}>${ICONS[k]}<span>${l}</span></a>`).join('')}
    <div class="nav-foot">${demo ? `<div class="nav-demo"><strong>Demo mode</strong>Sample channel and numbers. Nothing is posted and nothing is paid for.</div>` : ''}</div>`);

  patch(document.querySelector('[data-p=brand]'), 'brand', `<a class="brand" href="#/overview" aria-label="Tubeline workspace, Overview">${markSvg()}<span class="brand-text">Tubeline</span></a>`);

  const yt = doc.connections?.youtube;
  const chName = yt?.account || '';
  patch(document.querySelector('[data-p=channel]'), 'channel', chName
    ? `<span class="av" aria-hidden="true">${esc(chName.trim()[0] || 'C')}</span><span class="name" title="${demo ? 'Sample channel for the demo, not a real channel' : 'Selected channel'}">${esc(chName)}</span>${demo ? `<span class="tb-sample chip chip-demo"><i aria-hidden="true"></i>Sample<span class="wide-only" style="margin-left:-2px">channel</span></span>` : ''}`
    : `<span class="name muted">No channel connected</span> <a href="#/settings/connections" class="small">Connect</a>`);

  patch(document.querySelector('[data-p=health]'), 'health', healthHtml(doc));

  const r = latestRefresh(doc), [sk, sw] = saveState();
  patch(document.querySelector('[data-p=meta]'), 'meta',
    `<span class="opt">${r.at ? `Refreshed ${esc(rel(r.at))}` : 'Not refreshed yet'}${r.stale && r.at ? ' <span class="tb-stale">· stale</span>' : ''}</span><span class="dot" aria-hidden="true"></span>
     <span class="tb-save" data-s="${sk}" role="status">${esc(sw)}</span>`);

  paintTheme();

  patch(document.getElementById('tabbar'), 'tabbar',
    MAIN.map(k => `<a class="tab" href="#/${k}"${cur(k, id)}>${ICONS[k]}<span>${LABEL[k]}</span></a>`).join('') +
    `<button type="button" class="tab" data-act="more" aria-haspopup="dialog" aria-label="More: Channel plan, Settings, Privacy, connections"${SECOND.some(([k]) => k === id) ? ' aria-current="page"' : ''}>${ICONS.more}<span>More</span></button>`);
}
