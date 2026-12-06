/* RICHARD's guided setup (#/setup, #/setup/<field>). Builder B.
 * One question at a time. Steps: 0 welcome, 1..10 SETUP_FIELDS, 11 YouTube, 12 ElevenLabs, 13 summary.
 * Progress is saved after every step (ACTIONS.setupAdvance), so a reload resumes where it stopped.
 * Also exports the field inputs and the demo connection simulator that Settings reuses.
 */
import { html, raw, esc, rel, $, $$ } from '../ui.js';
import { SETUP_FIELDS, CONN, MODE } from '../contracts.js';
import { DEMO_CHANNEL } from '../fixtures.js';
import { fieldValue, connWords, profileDetail } from '../richard.js';

const N = SETUP_FIELDS.length, YT = N + 1, EL = N + 2, SUM = N + 3, TOTAL = SUM + 1;
const FIELD = Object.fromEntries(SETUP_FIELDS.map((f, i) => [f.k, { ...f, i }]));
const SUBTOPICS = ['physics', 'biology', 'space', 'chemistry', 'technology', 'history', 'health', 'psychology', 'nature', 'engineering', 'maths', 'money'];
const TONES = ['Warm and curious', 'Calm and clear', 'Energetic', 'Dry humour', 'Serious documentary'];
const LANGS = ['English', 'Spanish', 'Portuguese', 'French', 'German', 'Italian', 'Hindi', 'Japanese', 'Korean', 'Arabic', 'Other'];
const AVAIL = ['Weekday evenings', 'Weekend mornings', 'Lunch breaks', 'Any time'];
export const USED_IN = {
  name: ['Overview greeting'], niche: ['Research filters', 'Channel plan'], audience: ['Research filters', 'Studio scripts'],
  format: ['Studio defaults'], voice: ['Studio defaults'], goals: ['Overview priorities', 'Channel plan'],
  budget: ['Studio spending limits', 'Overview'], timezone: ['Publishing schedule', 'Overview'], boundaries: ['Studio script checks'],
  availability: ['Overview priorities']
};
const STEP_NAMES = ['Welcome', ...SETUP_FIELDS.map(f => f.label), 'Connect YouTube', 'Connect ElevenLabs', 'Check and finish'];

/* ---------- field inputs (shared with Settings) ---------- */
let idn = 0;
export function fieldInputs(k, p) {
  const id = 'rs-f-' + k + '-' + (++idn);
  const chips = (name, list, picked, multi) => `<div class="rs-chips" role="group" aria-label="${esc(name)}">${list.map(v => `<button type="button" class="rs-chip" data-chip="${esc(name)}" data-multi="${multi ? 1 : 0}" data-v="${esc(v)}" aria-pressed="${picked.includes(v)}">${esc(v)}</button>`).join('')}</div>`;
  switch (k) {
    case 'name': return `<label for="${id}">What should RICHARD call you?</label><input id="${id}" name="name" autocomplete="given-name" maxlength="40" value="${esc(p.name)}" placeholder="First name or nickname">`;
    case 'niche': {
      const list = [...new Set([...p.subtopics, ...SUBTOPICS])];
      return `<label for="${id}">Your niche, in a few words</label><input id="${id}" name="niche" maxlength="80" value="${esc(p.niche)}" placeholder="For example: everyday science explained">
        <p class="rs-label" id="${id}-s">Subtopics (pick any)</p>${chips('subtopics', list, p.subtopics, true)}
        <div class="rs-inline"><label class="rs-vh" for="${id}-add">Add your own subtopic</label><input id="${id}-add" data-add="subtopics" maxlength="40" placeholder="Add your own"><button type="button" class="btn btn-ghost rs-sm" data-addbtn="subtopics">Add</button></div>`;
    }
    case 'audience': return `<label for="${id}">Language</label><select id="${id}" name="language">${LANGS.map(l => `<option ${l === p.language ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        <label for="${id}-a">Who is it for?</label><input id="${id}-a" name="audience" maxlength="120" value="${esc(p.audience)}" placeholder="For example: curious adults, 18 to 45">`;
    case 'format': return `<label for="${id}">What do you make?</label><select id="${id}" name="format">
        ${[['long', 'Long videos'], ['short', 'Shorts'], ['both', 'Both']].map(([v, l]) => `<option value="${v}" ${p.format === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <label for="${id}-l">Target length, in minutes</label><input id="${id}-l" name="lengthMin" type="number" min="1" max="60" step="1" inputmode="numeric" value="${esc(p.lengthMin)}">`;
    case 'voice': return `<label for="${id}">Tone of voice</label><input id="${id}" name="tone" maxlength="60" value="${esc(p.tone)}" placeholder="Pick one below or write your own">
        ${chips('tone', TONES, [p.tone], false)}<p class="rs-small">The actual voice is picked once ElevenLabs is connected.</p>`;
    case 'goals': return `<label for="${id}">Your main goal for the next 10 weeks</label><input id="${id}" name="goal" maxlength="160" value="${esc(p.goal)}" placeholder="For example: first $100 month from affiliate links">
        <label for="${id}-c">Uploads per week</label><input id="${id}-c" name="cadencePerWeek" type="number" min="0" max="14" step="1" inputmode="numeric" value="${esc(p.cadencePerWeek)}">`;
    case 'budget': return `<p class="rs-small">Amounts are in US dollars. Nothing paid runs past these limits.</p>
        <label for="${id}">Most to spend on one video</label><div class="rs-money"><span aria-hidden="true">$</span><input id="${id}" name="budgetPerVideo" type="number" min="0" max="500" step="0.5" inputmode="decimal" value="${esc(p.budgetPerVideo)}"><span>USD</span></div>
        <label for="${id}-m">Most to spend in a month</label><div class="rs-money"><span aria-hidden="true">$</span><input id="${id}-m" name="budgetPerMonth" type="number" min="0" max="5000" step="1" inputmode="decimal" value="${esc(p.budgetPerMonth)}"><span>USD</span></div>`;
    case 'timezone': {
      let zones = []; try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = []; }
      let here = 'UTC'; try { here = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
      const cur = p.timezone || here; if (!zones.includes(cur)) zones.unshift(cur);
      return `<label for="${id}">Your time zone</label><select id="${id}" name="timezone">${zones.map(z => `<option value="${esc(z)}" ${z === cur ? 'selected' : ''}>${esc(z.replace(/_/g, ' '))}${z === here ? ' (this device)' : ''}</option>`).join('')}</select>`;
    }
    case 'boundaries': return `<label for="${id}">Anything RICHARD must never do? One per line.</label><textarea id="${id}" name="boundaries" rows="5" maxlength="1700" placeholder="No health advice&#10;No faces of real people&#10;No clickbait claims">${esc(p.boundaries.join('\n'))}</textarea>`;
    case 'availability': return `<label for="${id}">When are you free to review?</label><input id="${id}" name="availability" maxlength="120" value="${esc(p.availability)}" placeholder="For example: weekday evenings after 7">${chips('availability', AVAIL, [p.availability], false)}`;
  }
  return '';
}
/** Wire chip toggles and "add your own" inside a field form. */
export function wireField(form) {
  selectOnFocus(form);
  form.addEventListener('click', (e) => {
    const c = e.target.closest('[data-chip]');
    if (c) {
      if (c.dataset.multi === '1') c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'));
      else { const input = form.querySelector(`[name="${c.dataset.chip}"]`); $$(`[data-chip="${c.dataset.chip}"]`, form).forEach(b => b.setAttribute('aria-pressed', String(b === c))); if (input) input.value = c.dataset.v; }
      return;
    }
    const a = e.target.closest('[data-addbtn]'); if (a) addChip(form, a.dataset.addbtn);
  });
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.add) { e.preventDefault(); addChip(form, e.target.dataset.add); } });
  form.addEventListener('input', (e) => { const n = e.target.name; if (n === 'tone' || n === 'availability') $$(`[data-chip="${n}"]`, form).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === e.target.value))); });
}
function addChip(form, group) {
  const input = form.querySelector(`[data-add="${group}"]`), v = input.value.trim().slice(0, 40); if (!v) return;
  const box = form.querySelector('.rs-chips'), have = $$(`[data-chip="${group}"]`, form).find(b => b.dataset.v.toLowerCase() === v.toLowerCase());
  if (have) have.setAttribute('aria-pressed', 'true');
  else box.insertAdjacentHTML('afterbegin', `<button type="button" class="rs-chip" data-chip="${esc(group)}" data-multi="1" data-v="${esc(v)}" aria-pressed="true">${esc(v)}</button>`);
  input.value = ''; input.focus();
}
/** Read a field form into a profile patch. Returns { patch, empty }. */
export function readField(k, form) {
  const v = (n) => form.querySelector(`[name="${n}"]`)?.value?.trim() ?? '';
  const pressed = (g) => $$(`[data-chip="${g}"][aria-pressed="true"]`, form).map(b => b.dataset.v);
  switch (k) {
    case 'name': return { patch: { name: v('name') }, empty: !v('name') };
    case 'niche': return { patch: { niche: v('niche'), subtopics: pressed('subtopics') }, empty: !v('niche') };
    case 'audience': return { patch: { language: v('language'), audience: v('audience') }, empty: !v('audience') };
    case 'format': return { patch: { format: v('format'), lengthMin: Number(v('lengthMin')) || 8 }, empty: false };
    case 'voice': return { patch: { tone: v('tone') }, empty: !v('tone') };
    case 'goals': return { patch: { goal: v('goal'), cadencePerWeek: Number(v('cadencePerWeek')) || 0 }, empty: !v('goal') && !Number(v('cadencePerWeek')) };
    case 'budget': return { patch: { budgetPerVideo: Number(v('budgetPerVideo')) || 0, budgetPerMonth: Number(v('budgetPerMonth')) || 0 }, empty: false };
    case 'timezone': return { patch: { timezone: v('timezone') }, empty: !v('timezone') };
    case 'boundaries': return { patch: { boundaries: v('boundaries').split('\n').map(s => s.trim()).filter(Boolean) }, empty: !v('boundaries') };
    case 'availability': return { patch: { availability: v('availability') }, empty: !v('availability') };
  }
  return { patch: {}, empty: true };
}

/* ---------- demo connection simulator (shared with Settings). Live mode never calls these. ---------- */
const timers = {};
export function simulateConnect(store, provider, { verb = 'connect' } = {}) {
  const A = store.ACTIONS, d = store.get(); if (d.mode !== MODE.DEMO) return;
  clearTimeout(timers[provider]);
  A.setConnection(provider, { status: CONN.TESTING, error: '' });
  timers[provider] = setTimeout(() => {
    const t = new Date().toISOString();
    const base = provider === 'youtube'
      ? { account: DEMO_CHANNEL.title, channelId: DEMO_CHANNEL.id, scopes: ['Read channel numbers (demo)', 'Upload approved videos (demo)'] }
      : { account: 'Demo voice account', channelId: '', scopes: ['Narrate scripts (demo)'] };
    A.setConnection(provider, { ...base, status: CONN.OK, lastOkAt: t, lastTestAt: t, demo: true, error: '' });
    if (verb === 'connect' && provider === 'youtube' && store.get().connections.youtube.verifiedChannelId) A.verifyChannel(false);   // a new connection must be checked again
  }, 1100);
}
export function simulateTest(store, provider) { simulateConnect(store, provider, { verb: 'test' }); }
export function disconnect(store, provider) {
  clearTimeout(timers[provider]);
  store.ACTIONS.setConnection(provider, { status: CONN.NONE, account: '', channelId: '', scopes: [], error: '' });
}
export const ytVerified = (d) => d.connections.youtube.status === CONN.OK && !!d.connections.youtube.channelId && d.connections.youtube.verifiedChannelId === d.connections.youtube.channelId;

/** Connection block used in setup and in Settings > Connections. */
export function connectionBlock(d, provider, { inSetup = false } = {}) {
  const c = d.connections[provider], [w, kind] = connWords(c.status), live = d.mode === MODE.LIVE;
  const name = provider === 'youtube' ? 'YouTube' : 'ElevenLabs';
  const testing = c.status === CONN.TESTING, ok = c.status === CONN.OK;
  let body = '';
  if (live) {
    body = `<p class="rs-msg rs-warn">Connecting ${name} is not switched on yet for your account. You can skip it now: anything that needs ${name} will say so and link back here.</p>`;
  } else if (ok && provider === 'youtube') {
    const verified = ytVerified(d);
    body = `<div class="rs-account"><span class="rs-ch" aria-hidden="true">P</span><div><strong>${esc(c.account)}</strong><br><span class="rs-small">${esc(DEMO_CHANNEL.handle)} · ${esc(c.channelId)}</span></div></div>
      ${verified ? '<p class="rs-msg rs-ok"><strong>Checked:</strong> this is the channel Tubeline will upload to. Every upload checks it again.</p>'
        : `<div class="rs-msg rs-warn" role="group" aria-label="Check the channel"><p><strong>Is this the right channel?</strong> Tubeline will only ever upload here.</p><div class="rs-row"><button type="button" class="btn btn-primary rs-sm" data-verify="yes">Yes, this is my channel</button><button type="button" class="btn btn-ghost rs-sm" data-verify="no">No, use another</button></div></div>`}`;
  } else if (ok) {
    body = `<div class="rs-account"><span class="rs-ch" aria-hidden="true">E</span><div><strong>${esc(c.account)}</strong><br><span class="rs-small">The key is kept on the server (pretend, in the demo).</span></div></div>`;
  }
  const btns = live ? '' : ok
    ? `<button type="button" class="btn btn-ghost rs-sm" data-conn="test" data-p="${provider}">Test connection</button><button type="button" class="btn btn-ghost rs-sm" data-conn="reconnect" data-p="${provider}">Reconnect</button>${inSetup ? '' : `<button type="button" class="btn btn-ghost rs-sm" data-conn="disconnect" data-p="${provider}">Disconnect</button>`}`
    : `<button type="button" class="btn ${inSetup ? 'btn-primary' : 'btn-ghost'} rs-sm" data-conn="connect" data-p="${provider}" ${testing ? 'disabled aria-busy="true"' : ''}>${testing ? 'Connecting…' : (c.status === CONN.EXPIRED || c.status === CONN.ERROR ? 'Reconnect ' : 'Connect ') + name + (d.mode === MODE.DEMO ? ' (demo)' : '')}</button>`;
  return `<div class="rs-conn" data-provider="${provider}">
    <div class="rs-conn-head"><h3>${name}</h3><span class="chip chip-${kind}"><i aria-hidden="true"></i>${esc(w)}</span>${c.demo || d.mode === MODE.DEMO ? '<span class="chip chip-demo"><i aria-hidden="true"></i>Demo</span>' : ''}</div>
    <p class="rs-small" aria-live="polite">${testing ? 'Checking the connection…' : ok ? 'Last working ' + esc(rel(c.lastOkAt)) + (c.lastTestAt ? ' · last tested ' + esc(rel(c.lastTestAt)) : '') : c.error ? esc(c.error) : ''}</p>
    ${body}
    <div class="rs-row">${btns}</div>
  </div>`;
}
/** Wire the buttons from connectionBlock. */
export function wireConnections(root, { store, toast }) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-conn], [data-verify]'); if (!b) return;
    const d = store.get();
    if (b.dataset.verify === 'yes') { store.ACTIONS.verifyChannel(true); toast('Channel confirmed.', { kind: 'ok' }); return; }
    if (b.dataset.verify === 'no') { disconnect(store, 'youtube'); toast('Disconnected. Connect again and pick the right channel on Google\'s screen.'); return; }
    const p = b.dataset.p, act = b.dataset.conn;
    if (act === 'connect' || act === 'reconnect') { simulateConnect(store, p); toast(act === 'connect' ? 'Connecting (demo: nothing leaves this browser)…' : 'Reconnecting (demo)…'); }
    if (act === 'test') { simulateTest(store, p); toast('Testing the connection (demo)…'); }
    if (act === 'disconnect') disconnect(store, p);
  });
}

/** One plain line for the activity list when setup finishes. */
function finishSummary(store) {
  const d = store.get(), answered = SETUP_FIELDS.length - store.missingSetupFields(d).length;
  const c = (k, n) => n + ' ' + connWords(d.connections[k].status)[0].toLowerCase();
  return `Setup finished: ${answered} of ${SETUP_FIELDS.length} answers, ${c('youtube', 'YouTube')}, ${c('elevenlabs', 'ElevenLabs')}`;
}

/* ---------- select-on-focus: a prefilled answer is replaced by typing, not appended to ---------- */
let selectNext = false;
export function selectOnFocus(root) {
  root.addEventListener('focusin', (e) => {
    const t = e.target;
    if (!t.matches?.('input:not([type=checkbox]):not([type=radio]):not([data-add]), textarea') || !t.value) return;
    try { t.select(); } catch {}
    selectNext = e.relatedTarget !== undefined;
  });
  root.addEventListener('keydown', () => { selectNext = false; });
  root.addEventListener('mouseup', (e) => { if (selectNext && e.target.matches?.('input, textarea')) { e.preventDefault(); } selectNext = false; });
}

/* ---------- the view ---------- */
function stepFromRoute(d, params) {
  const k = params[0];
  if (FIELD[k]) return { step: FIELD[k].i + 1, editing: true };
  if (k === 'youtube') return { step: YT, editing: true };
  if (k === 'elevenlabs') return { step: EL, editing: true };
  return { step: d.setup.done ? SUM : d.setup.step, editing: false };
}

function render(el, ctx) {
  const { store, params, query, go, toast } = ctx, d = store.get(), A = store.ACTIONS;
  const { step, editing } = stepFromRoute(d, params);
  const p = d.profile, f = step >= 1 && step <= N ? SETUP_FIELDS[step - 1] : null;
  let body = '', actions = '';
  const progress = html`<div class="rs-progress">
      <p class="rs-step" id="rs-step">Step ${step + 1} of ${TOTAL}<span aria-hidden="true"> · </span><span>${STEP_NAMES[step]}</span></p>
      <div class="rs-bar" role="progressbar" aria-labelledby="rs-step" aria-valuemin="1" aria-valuemax="${TOTAL}" aria-valuenow="${step + 1}"><i style="width:${Math.round((step + 1) / TOTAL * 100)}%"></i></div>
    </div>`;

  if (step === 0) {
    const resumeAt = d.setup.startedAt && !d.setup.done;
    body = html`<h1 tabindex="-1">${resumeAt ? `Welcome back${p.name ? ', ' + p.name : ''}` : 'Hi, I am RICHARD'}</h1>
      <p class="rs-lede">${resumeAt ? 'Your answers are saved. We can pick up where you stopped, or go through them again.' : 'I will set up your workspace with you: one question at a time, about five minutes. You can skip anything and change every answer later.'}</p>
      <ul class="rs-facts"><li>${N} short questions about your channel</li><li>Connect YouTube and ElevenLabs (or skip them for now)</li><li>Check where each answer is used, then finish</li></ul>
      ${raw(d.mode === MODE.DEMO ? '<p class="rs-small"><span class="chip chip-demo"><i aria-hidden="true"></i>Demo</span> Demo workspace: some answers are filled in for the made-up channel. Nothing leaves this browser.</p>' : '')}`;
    actions = `<button type="button" class="btn btn-primary" data-next>Start</button>`;
  } else if (f) {
    body = html`<h1 tabindex="-1">${f.label}</h1>
      <p class="rs-why"><span class="rs-av rs-av-sm" aria-hidden="true">R</span><span><strong>Why I ask:</strong> ${f.why}</span></p>
      <form class="rs-form rs-field" id="rs-field" novalidate>${raw(fieldInputs(f.k, p))}<p class="rs-err" id="rs-err" role="alert"></p></form>`;
    actions = `<button type="button" class="btn btn-ghost" data-back>${editing ? 'Cancel' : 'Back'}</button>
      ${editing ? '' : '<button type="button" class="btn btn-ghost" data-skip>Skip</button>'}
      <button type="button" class="btn btn-primary" data-next>${editing ? 'Save' : 'Continue'}</button>`;
  } else if (step === YT || step === EL) {
    const prov = step === YT ? 'youtube' : 'elevenlabs', c = d.connections[prov], ok = c.status === CONN.OK;
    const blocked = prov === 'youtube' && ok && !ytVerified(d) && d.mode === MODE.DEMO;
    body = prov === 'youtube' ? html`<h1 tabindex="-1">Connect your YouTube channel</h1>
      <p class="rs-lede">Tubeline needs two permissions, and Google shows them on its own screen before you agree:</p>
      <ul class="rs-facts"><li><strong>See your channel's numbers</strong>: views, watch time and uploads, so Research and Live can compare your videos.</li>
      <li><strong>Upload videos</strong>: only videos you approve, private unless you choose otherwise.</li></ul>
      <p class="rs-small">Your Google password never reaches Tubeline. You can remove access any time in Settings or in your Google account.</p>
      ${raw(connectionBlock(d, 'youtube', { inSetup: true }))}`
      : html`<h1 tabindex="-1">Connect ElevenLabs for narration</h1>
      <p class="rs-lede">ElevenLabs reads your scripts aloud in the voice you pick.</p>
      <ul class="rs-facts"><li><strong>Your key is kept only on Tubeline's server</strong>, never in this browser and never shown again after you add it.</li>
      <li>Only the script of a video you send to narration goes to ElevenLabs, and spending stays inside your budget.</li></ul>
      ${raw(connectionBlock(d, 'elevenlabs', { inSetup: true }))}`;
    actions = `<button type="button" class="btn btn-ghost" data-back>${editing ? 'Done' : 'Back'}</button>
      ${ok || editing ? '' : '<button type="button" class="btn btn-ghost" data-skip>Skip for now</button>'}
      ${editing ? '' : `<button type="button" class="btn btn-primary" data-next ${!ok || blocked ? 'disabled' : ''}>Continue</button>`}`;
    if (blocked) actions += '<p class="rs-small rs-full">Confirm the channel above to continue.</p>';
    else if (!ok) actions += `<p class="rs-small rs-full">Skip keeps going: drafts still work, and anything that needs ${prov === 'youtube' ? 'YouTube' : 'ElevenLabs'} will tell you.</p>`;
  } else {
    const missing = new Set(store.missingSetupFields(d).map(x => x.k)), skipped = new Set(d.setup.skipped);
    const rows = SETUP_FIELDS.map(x => {
      const val = fieldValue(p, x.k);
      const shown = missing.has(x.k) || !val ? `<em>${skipped.has(x.k) ? 'Skipped' : 'Not answered'}</em>` : esc(val);
      return `<li class="rs-sum-row"><div><h3>${esc(x.label)}</h3><p class="rs-val">${shown}</p><p class="rs-used">Used in: ${USED_IN[x.k].map(esc).join(', ')}</p></div><a class="btn btn-ghost rs-sm" href="#/setup/${x.k}?from=%23%2Fsetup" aria-label="Edit ${esc(x.label)}">Edit</a></li>`;
    }).join('');
    const conn = ['youtube', 'elevenlabs'].map(k => { const c = d.connections[k], [w, kind] = connWords(c.status); return `<li class="rs-sum-row"><div><h3>${k === 'youtube' ? 'YouTube' : 'ElevenLabs'}</h3><p class="rs-val"><span class="chip chip-${kind}"><i aria-hidden="true"></i>${esc(w)}</span> ${esc(c.account)}</p><p class="rs-used">Used in: ${k === 'youtube' ? 'Research, Publishing, Live' : 'Studio narration'}</p></div><a class="btn btn-ghost rs-sm" href="#/setup/${k}?from=%23%2Fsetup" aria-label="Change the ${k === 'youtube' ? 'YouTube' : 'ElevenLabs'} connection">Change</a></li>`; }).join('');
    body = html`<h1 tabindex="-1">${d.setup.done ? 'Your setup' : 'Check your answers'}</h1>
      <p class="rs-lede">This is where each answer is used. Edit anything now, or later in Settings.</p>
      <ul class="rs-sum">${raw(rows)}</ul><h2 class="rs-sub">Connections</h2><ul class="rs-sum">${raw(conn)}</ul>`;
    actions = d.setup.done ? `<a class="btn btn-primary" href="#/overview">Go to Overview</a>`
      : `<button type="button" class="btn btn-ghost" data-back>Back</button><button type="button" class="btn btn-primary" data-finish>Finish setup</button>`;
  }

  /* First screen after a reload or sign-in: say where we picked up. */
  if (resumedAt === null) resumedAt = !editing && !d.setup.done && step > 0 ? step : -1;
  const welcomeBack = resumedAt === step ? `<p class="rs-msg rs-resume" role="status"><span class="rs-av rs-av-sm" aria-hidden="true">R</span><span>Welcome back${p.name ? ', ' + esc(p.name) : ''}, picking up at <strong>${esc(STEP_NAMES[step])}</strong>. Your earlier answers are saved.</span></p>` : '';
  el.innerHTML = html`<section class="page rs-page rs-setup" aria-labelledby="rs-h">
    <div class="rs-setup-top">${raw(progress)}<button type="button" class="btn btn-ghost rs-sm rs-ask" data-ask>Ask RICHARD</button></div>
    ${raw(welcomeBack)}
    <div class="rs-q" id="rs-h">${raw(body)}</div>
    <div class="rs-actions">${raw(actions)}</div>
  </section>`;

  const sec = el.firstElementChild;                      // listeners live on the section, so re-renders never stack them
  const form = $('#rs-field', sec); if (form) { wireField(form);
    const clearErr = () => { const e = $('#rs-err', sec); if (e) e.textContent = ''; }; form.addEventListener('input', clearErr); form.addEventListener('change', clearErr); form.addEventListener('click', (e) => { if (e.target.closest('button')) clearErr(); }); form.addEventListener('submit', (e) => { e.preventDefault(); next(); });
    /* Enter continues from any one-line answer (forms with several fields do not submit on Enter by themselves). */
    form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('input:not([data-add])')) { e.preventDefault(); next(); } }); }
  wireConnections(sec, { store, toast });

  /* Editing one answer (from the summary, Settings or RICHARD) returns to where the owner came from. */
  const from = /^#\/[\w/?=&%.-]*$/.test(query.from || '') ? query.from : '';
  const dest = () => from || '#/setup';
  function next() {
    if (f) {
      const { patch, empty } = readField(f.k, form);
      if (empty && !editing) { const e = $('#rs-err', sec); e.textContent = 'Type an answer, or press Skip to come back to it later.'; form.querySelector('input,select,textarea')?.focus(); return; }
      A.setProfile(patch, 'owner', profileDetail(patch, d.profile, 'Set'));
    }
    if (editing) { toast(from ? 'Saved. Back where you were.' : 'Saved.', { kind: 'ok' }); return go(dest()); }
    A.setupAdvance(Math.min(SUM, step + 1));
  }
  sec.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-ask]')) { document.dispatchEvent(new CustomEvent('richard:open', { detail: f ? f.k : step === YT || step === EL ? 'connections' : undefined })); return; }
    if (b.matches('[data-next]')) return next();
    if (b.matches('[data-back]')) { if (editing) return go(dest()); return A.setupAdvance(Math.max(0, step - 1)); }
    if (b.matches('[data-skip]')) {
      const key = f ? f.k : step === YT ? 'youtube' : 'elevenlabs';
      if (!f) { const c = d.connections[key]; if (c.status !== CONN.OK) A.setConnection(key, { status: CONN.SKIPPED }); }
      A.setupAdvance(Math.min(SUM, step + 1), { skipped: key });
      toast(`Skipped ${f ? f.label.toLowerCase() : key === 'youtube' ? 'YouTube' : 'ElevenLabs'}. You can come back to it any time.`);
      return;
    }
    if (b.matches('[data-finish]')) { A.setupFinish(finishSummary(store)); toast('Setup finished. Welcome to your workspace.', { kind: 'ok' }); go('#/overview'); }
  });
}

let lastStepKey = '', resumedAt = null;
export default {
  title: 'Setup',
  render(el, ctx) { render(el, ctx); focusQ(el, ctx); },
  update(el, ctx, why) {
    if (why === 'ui' || why === 'audit' || why === 'connection' || why === 'setup' || why === 'profile' || why === 'load') {
      const active = document.activeElement, key = active?.dataset?.conn || active?.dataset?.verify ? (active.dataset.conn || 'verify') : '';
      render(el, ctx); focusQ(el, ctx);
      if (key) ((key === 'verify' && el.querySelector('[data-next]:not([disabled])')) || el.querySelector(`[data-conn="${key}"]`) || el.querySelector('[data-conn], [data-verify], [data-next]:not([disabled])'))?.focus();
    }
  }
};
function focusQ(el, ctx) {
  const d = ctx.store.get(), k = location.hash + ':' + d.setup.step;
  if (k === lastStepKey) return; lastStepKey = k;
  requestAnimationFrame(() => { const first = el.querySelector('.rs-field input, .rs-field select, .rs-field textarea'); (first || el.querySelector('.rs-q h1'))?.focus({ preventScroll: false });
    if (first && first.value && first.select && first.tagName !== 'SELECT') try { first.select(); } catch {} });
}
