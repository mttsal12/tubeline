/* RICHARD's guided setup (#/setup, #/setup/<field>). Builder B.
 * One question at a time. Steps: 0 welcome, 1..10 SETUP_FIELDS, 11 YouTube, 12 ElevenLabs, 13 summary.
 * Progress is saved after every step (ACTIONS.setupAdvance), so a reload resumes where it stopped.
 * Also exports the field inputs and the demo connection simulator that Settings reuses.
 */
import { html, raw, esc, rel, $, $$ } from '../ui.js';
import { SETUP_FIELDS, CONN, MODE } from '../contracts.js';
import { DEMO_CHANNEL } from '../fixtures.js';
import { fieldValue, whyFor, missingFields, connWords, profileDetail, BUDGET_VIDEO, BUDGET_MONTH, LENGTHS, SHORT_LENGTHS, LONG_MIN, ZONE_NAMES } from '../richard.js';

const N = SETUP_FIELDS.length, YT = N + 1, EL = N + 2, SUM = N + 3, TOTAL = SUM + 1;
const FIELD = Object.fromEntries(SETUP_FIELDS.map((f, i) => [f.k, { ...f, i }]));
/* ---------- the answer options (plain English; the last option of every group is always "Other") ---------- */
const NICHES = ['Everyday science explained', 'Space and astronomy', 'History', 'Personal finance basics', 'Tech explained', 'True crime and mysteries', 'Psychology',
  'Geography and travel facts', 'Health and fitness facts', 'Cooking and food science', 'Gaming lore', 'Nature and animals', 'Business stories', 'Motivation and self-improvement'];
const SUBS = {
  'Everyday science explained': ['Physics', 'Biology', 'Chemistry', 'Space', 'The human body', 'Weather', 'Inventions', 'Myths busted'],
  'Space and astronomy': ['Planets', 'Black holes', 'Space missions', 'Stars', 'Life beyond Earth', 'Space history', 'Telescopes', 'Future of space'],
  'History': ['Ancient world', 'Medieval times', 'Wars and battles', 'Empires', 'Inventions', 'Forgotten people', 'Mysteries of history', 'Daily life in the past'],
  'Personal finance basics': ['Budgeting', 'Saving', 'Debt', 'Investing basics', 'Side hustles', 'Taxes made simple', 'Money mistakes', 'Frugal living'],
  'Tech explained': ['Gadgets', 'AI', 'How the internet works', 'Phones', 'Online safety', 'Software', 'Future tech', 'Tech history'],
  'True crime and mysteries': ['Unsolved cases', 'Heists', 'Scams', 'Disappearances', 'Cold cases solved', 'Famous trials', 'Strange events', 'Myths busted'],
  'Psychology': ['Habits', 'Thinking traps', 'Relationships', 'Emotions', 'Sleep', 'Motivation', 'Famous experiments', 'Body language'],
  'Geography and travel facts': ['Countries', 'Borders', 'Cities', 'Strange places', 'Maps', 'Cultures', 'Islands', 'Flags'],
  'Health and fitness facts': ['Exercise', 'Nutrition', 'Sleep', 'Myths busted', 'The human body', 'Mental health', 'Living longer', 'Strength training'],
  'Cooking and food science': ['Food chemistry', 'Recipes', 'Kitchen myths', 'Food history', 'Baking', 'World cuisines', 'Nutrition', 'Fermentation'],
  'Gaming lore': ['Game stories', 'Characters', 'Hidden secrets', 'Game history', 'Speedruns', 'Retro games', 'Fan theories', 'Game makers'],
  'Nature and animals': ['Ocean life', 'Insects', 'Birds', 'Predators', 'Plants', 'Extinct animals', 'Animal intelligence', 'Survival'],
  'Business stories': ['Startups', 'Rise and fall of brands', 'Founders', 'Marketing tricks', 'Big failures', 'Small businesses', 'Economics', 'Company history'],
  'Motivation and self-improvement': ['Habits', 'Productivity', 'Discipline', 'Mindset', 'Study tips', 'Career', 'Focus', 'Morning routines']
};
const SUBS_ANY = ['How things work', 'History', 'Science', 'Stories', 'Explainers', 'Top lists', 'Myths busted', 'Beginner guides'];
const LANGS = ['English', 'Spanish', 'Portuguese', 'French', 'German', 'Italian', 'Hindi', 'Arabic', 'Japanese', 'Korean', 'Indonesian', 'Turkish'];
const AUDIENCES = ['Teens (13–17)', 'Students', 'Young adults (18–24)', 'Adults (25–44)', 'Adults (45+)', 'Curious adults', 'Parents', 'Beginners', 'Hobbyists', 'Professionals', 'Everyone'];
const FORMATS = [['long', 'Long videos'], ['short', 'Shorts'], ['both', 'Both']];
const TONES = ['Calm and clear', 'Friendly and upbeat', 'Dramatic storyteller', 'Witty', 'Serious documentary', 'Fast and punchy', 'Warm and personal', 'Curious explorer', 'Teacher-like', 'Mysterious'];
const GOALS = ['First profitable month', 'Publish my first 10 videos', 'Reach 1,000 subscribers', 'Get paid by YouTube (monetised)', 'Earn $500 a month', 'Build a brand people know', 'Learn the craft', 'Post every week without fail'];
const CADENCE = [[1, '1 a week'], [2, '2 a week'], [3, '3 a week'], [4, '4–5 a week'], [7, 'Every day']];
const ZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Sao_Paulo', 'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'Africa/Lagos', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'UTC'];
const BOUNDARIES = ['No politics', 'No medical advice', 'No financial advice', 'No real people’s faces', 'No violence or gore', 'No swearing', 'No content aimed at kids', 'No clickbait', 'No AI-generated people', 'No copyrighted music'];
const AVAIL = ['Weekday mornings', 'Weekday lunch', 'Weekday evenings', 'Weekend mornings', 'Weekend afternoons', 'Weekend evenings', 'Any time', 'Once a week'];
/** The line under each answer in the setup summary and Settings: exactly the "why" from contracts.js (one source of
 *  truth, via whyFor), so it says what the answer does today or plainly that it is saved for later. */
export function usedInHtml(k) {
  const w = whyFor(k);
  return w ? `<p class="rs-used">${esc(w)}</p>` : '';
}
const STEP_NAMES = ['Welcome', ...SETUP_FIELDS.map(f => f.label), 'Connect YouTube', 'Connect ElevenLabs', 'Check and finish'];
/** Where the owner is, counted the way the welcome describes it: 10 questions, then 2 connections, then one check. */
function stepWords(step) {
  if (step === 0) return `Welcome · ${N} questions, then 2 connections, then a quick check`;
  if (step <= N) return `Question ${step} of ${N} · ${STEP_NAMES[step]}`;
  if (step === YT || step === EL) return `Connection ${step - N} of 2 · ${STEP_NAMES[step]}`;
  return 'Last step · Check and finish';
}

/* ---------- choice groups: native radios/checkboxes in a fieldset (arrow keys, labels and states come free) ---------- */
const OTHER = '__other';
const eq = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const toNum = (s) => { const t = String(s).replace(/[^\d.]/g, ''); const n = Number(t); return /\d/.test(t) && Number.isFinite(n) ? n : NaN; };
let idn = 0;
/** o = { g, legend, multi, opts: [value | [value, label]], value, noOther, otherPrompt, placeholder, numeric, list, wide } */
function choiceGroup(o) {
  const id = 'rs-c-' + o.g + '-' + (++idn), type = o.multi ? 'checkbox' : 'radio';
  const opts = o.opts.map(x => Array.isArray(x) ? x : [x, x]);
  const sel = new Set(); let other = '';
  if (o.multi) {
    const rest = [];
    for (const v of o.value || []) { const m = opts.find(([ov]) => eq(ov, v)); if (m) sel.add(String(m[0])); else if (String(v).trim()) rest.push(v); }
    other = rest.join(', ');
  } else if (o.value !== '' && o.value != null) {
    const m = opts.find(([ov]) => eq(ov, o.value));
    if (m) sel.add(String(m[0])); else other = String(o.value);
  }
  const otherOn = !!other && !o.noOther;
  return `<fieldset class="rs-choice" data-g="${esc(o.g)}" data-multi="${o.multi ? 1 : 0}"${o.numeric ? ' data-numeric="1"' : ''}${o.list ? ` data-zone="1"` : ''}>
    <legend><span class="rs-legend">${esc(o.legend)}</span><span class="rs-hint">${o.multi ? 'Pick any' : 'Pick one'}</span></legend>
    <div class="rs-opts${o.wide ? ' rs-opts-wide' : ''}">
      ${opts.map(([v, l]) => `<label class="rs-opt"><input type="${type}" name="${id}" value="${esc(v)}"${sel.has(String(v)) ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}
      ${o.noOther ? '' : `<label class="rs-opt rs-opt-other"><input type="${type}" name="${id}" value="${OTHER}"${otherOn ? ' checked' : ''}><span>Other</span></label>`}
    </div>
    ${o.noOther ? '' : `<div class="rs-other"${otherOn ? '' : ' hidden'}><label for="${id}-o">${esc(o.otherPrompt || 'Type your answer')}</label>
      <input id="${id}-o" data-other="${esc(o.g)}" autocomplete="off" maxlength="${o.max || 80}" value="${esc(other)}" placeholder="${esc(o.placeholder || '')}"${o.numeric ? ' inputmode="decimal"' : ''}${o.list ? ` list="${o.list}"` : ''}></div>`}
  </fieldset>`;
}
function readChoice(form, g) {
  const fs = form.querySelector(`fieldset[data-g="${g}"]`);
  if (!fs) return { values: [], other: '', otherOn: false, fs: null };
  const checked = $$('input:checked', fs).map(i => i.value), otherOn = checked.includes(OTHER);
  return { values: checked.filter(v => v !== OTHER), other: otherOn ? (fs.querySelector('[data-other]')?.value || '').trim() : '', otherOn, fs };
}
/** One answer from a single-choice group, or an error in plain words. */
function single(form, g) {
  const r = readChoice(form, g);
  if (r.otherOn) {
    if (!r.other) return { error: 'Type your answer in the box under Other, or pick one of the options.', fs: r.fs };
    if (r.fs.dataset.numeric) { const n = toNum(r.other); if (Number.isNaN(n)) return { error: 'Under Other, type a number, for example 15.', fs: r.fs }; return { value: n }; }
    return { value: r.other };
  }
  const v = r.values[0] ?? '';
  return { value: r.fs?.dataset.numeric && v !== '' ? Number(v) : v };
}
function many(form, g) {
  const r = readChoice(form, g);
  if (r.otherOn && !r.other) return { error: 'Type your answer in the box under Other (separate several with commas), or untick Other.', fs: r.fs };
  return { value: [...r.values, ...r.other.split(/[,;\n]/).map(s => s.trim()).filter(Boolean)] };
}
const subtopicGroup = (niche, value) => choiceGroup({ g: 'subtopics', legend: 'Which subtopics?', multi: true, opts: SUBS[NICHES.find(n => eq(n, niche))] || SUBS_ANY, value, otherPrompt: 'Your own subtopics, separated by commas', placeholder: 'For example: volcanoes, earthquakes', max: 200 });
function stripLang(aud, lang) { return lang ? String(aud || '').replace(new RegExp('[,;]?\\s*' + lang.replace(/[^\w ]/g, '') + '\\s*$', 'i'), '').trim() : String(aud || ''); }
function zoneOpts() {
  let here = 'UTC'; try { here = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
  const list = [here, ...ZONES.filter(z => z !== here)];
  return list.map(z => [z, (ZONE_NAMES[z] || z.replace(/_/g, ' ').replace('/', ' / ')) + (z === here ? ' · this device' : '')]);
}
function allZones() { try { return Intl.supportedValuesOf('timeZone'); } catch { return []; } }

/** Put focus where an answer is needed: an open Other box first, then the picked option, then the first option. */
export function focusIn(root) {
  const t = root && (root.querySelector('.rs-other:not([hidden]) input') || root.querySelector('input:checked') || root.querySelector('input'));
  t?.focus(); try { if (t?.dataset.other != null) t.select(); } catch {}
}

/* ---------- field inputs (shared with Settings) ---------- */
export function fieldInputs(k, p) {
  switch (k) {
    /* autocomplete off: the browser's saved-names list would swallow the first Enter press. */
    case 'name': { const id = 'rs-f-name-' + (++idn); return `<label for="${id}">What should RICHARD call you?</label><input id="${id}" name="name" autocomplete="off" enterkeyhint="next" spellcheck="false" maxlength="40" value="${esc(p.name)}" placeholder="First name or nickname">`; }
    case 'niche': return choiceGroup({ g: 'niche', legend: 'What is your channel about?', opts: NICHES, value: p.niche, otherPrompt: 'Your niche, in a few words', placeholder: 'For example: woodworking for beginners', wide: true })
      + `<div data-subs>${subtopicGroup(p.niche, p.subtopics)}</div><p class="rs-msg rs-warn rs-subs-note" data-subs-note role="status" hidden></p>`;
    case 'audience': return choiceGroup({ g: 'language', legend: 'Which language?', opts: LANGS, value: p.language, otherPrompt: 'Your language', placeholder: 'For example: Dutch' })
      + choiceGroup({ g: 'audience', legend: 'Who is it mainly for?', opts: AUDIENCES, value: stripLang(p.audience, p.language), otherPrompt: 'Describe your audience', placeholder: 'For example: nurses on night shifts', max: 120 });
    case 'format': {   // the length options follow the format: Shorts get Shorts lengths, long videos (and Both) get long ranges
      const short = p.format === 'short', longLen = !short && p.lengthMin >= LONG_MIN ? p.lengthMin : '', shortLen = short ? (p.lengthMin <= 1 ? 1 : 3) : '';
      return choiceGroup({ g: 'format', legend: 'What do you make?', opts: FORMATS, value: p.format, noOther: true })
        + `<div data-len-long${short ? ' hidden' : ''}>${choiceGroup({ g: 'lengthMin', legend: 'How long are your long videos, usually?', opts: LENGTHS, value: longLen, numeric: true, otherPrompt: `Length in minutes (${LONG_MIN} to 60)`, placeholder: 'For example: 30' })}</div>`
        + `<p class="rs-small" data-both-note${p.format === 'both' ? '' : ' hidden'}>With Both, this length is for your long videos. Shorts stay within YouTube's limit of 3 minutes.</p>`
        + `<div data-len-short${short ? '' : ' hidden'}>${choiceGroup({ g: 'shortLen', legend: 'How long are your Shorts?', opts: SHORT_LENGTHS, value: shortLen, numeric: true, noOther: true })}</div>`
        + '<p class="rs-small">Tubeline makes long videos, Shorts, or both, so the format question has no Other.</p>';
    }
    case 'voice': return choiceGroup({ g: 'tone', legend: 'How should your videos sound?', opts: TONES, value: p.tone, otherPrompt: 'Describe the tone', placeholder: 'For example: cosy and slow', max: 60 })
      + '<p class="rs-small">The actual voice is picked once ElevenLabs is connected.</p>';
    case 'goals': return choiceGroup({ g: 'goal', legend: 'Your main goal for the next 10 weeks', opts: GOALS, value: p.goal, otherPrompt: 'Your goal', placeholder: 'For example: first $100 from affiliate links', max: 160, wide: true })
      + choiceGroup({ g: 'cadencePerWeek', legend: 'How many uploads a week?', opts: CADENCE, value: p.cadencePerWeek, numeric: true, otherPrompt: 'Uploads per week', placeholder: 'For example: 6' });
    case 'budget': return '<p class="rs-small">Amounts are in US dollars. The demo makes no paid calls, so these limits are only saved for now.</p>'
      + choiceGroup({ g: 'budgetPerVideo', legend: 'Most to spend on one video', opts: BUDGET_VIDEO, value: p.budgetPerVideo, numeric: true, otherPrompt: 'Dollars per video', placeholder: 'For example: 15' })
      + choiceGroup({ g: 'budgetPerMonth', legend: 'Most to spend in a month', opts: BUDGET_MONTH, value: p.budgetPerMonth, numeric: true, otherPrompt: 'Dollars per month', placeholder: 'For example: 100' });
    case 'timezone': {
      const listId = 'rs-zones-' + (++idn);
      return choiceGroup({ g: 'timezone', legend: 'Your time zone', opts: zoneOpts(), value: p.timezone, otherPrompt: 'Start typing a city, for example Europe/Madrid', placeholder: 'Region/City', list: listId, wide: true })
        + `<datalist id="${listId}">${allZones().map(z => `<option value="${esc(z)}">`).join('')}</datalist>`;
    }
    case 'boundaries': return choiceGroup({ g: 'boundaries', legend: 'What must RICHARD never do?', multi: true, opts: BOUNDARIES, value: p.boundaries, otherPrompt: 'Your own rules, separated by commas', placeholder: 'For example: no horror, no product reviews', max: 400, wide: true });
    case 'availability': return choiceGroup({ g: 'availability', legend: 'When are you free to review?', multi: true, opts: AVAIL, value: p.availability ? p.availability.split(/\s*,\s*/) : [], otherPrompt: 'Other times, separated by commas', placeholder: 'For example: Sunday nights', max: 120 });
  }
  return '';
}
/** Wire Other boxes, adaptive subtopics and select-on-focus inside a field form. */
export function wireField(form) {
  selectOnFocus(form);
  let arrow = false;
  form.addEventListener('keydown', (e) => { arrow = e.key.startsWith('Arrow'); }, true);
  form.addEventListener('pointerdown', () => { arrow = false; }, true);
  form.addEventListener('change', (e) => {
    const t = e.target, fs = t.closest('fieldset.rs-choice'); if (!fs || t.dataset.other != null) return;
    const box = fs.querySelector('.rs-other'), on = !!fs.querySelector(`input[value="${OTHER}"]:checked`);
    if (fs.dataset.g === 'format') showLengths(form);
    if (box) { box.hidden = !on; if (on && t.value === OTHER && t.checked && !arrow) { const i = box.querySelector('input'); i.focus(); try { i.select(); } catch {} } }
    if (fs.dataset.g === 'niche') {               // subtopics follow the niche; ticked ones that still fit are kept, the rest are named with Undo
      const slot = form.querySelector('[data-subs]'), n = single(form, 'niche').value || '';
      const list = SUBS[NICHES.find(x => eq(x, n))] || SUBS_ANY, r = readChoice(form, 'subtopics');
      const keep = [...r.values.filter(v => list.some(o => eq(o, v))), ...(r.other ? [r.other] : [])];   // own typed subtopics stay
      const gone = r.values.filter(v => !list.some(o => eq(o, v)));
      const prev = last;
      if (slot) slot.innerHTML = subtopicGroup(n, keep);
      last = snapNiche(form);
      const note = form.querySelector('[data-subs-note]');
      if (note && !e.tlQuiet) {
        if (gone.length && prev) {
          undo = prev;
          note.innerHTML = `<span>Changing the niche removed ${gone.length === 1 ? 'this subtopic' : 'these ' + gone.length + ' subtopics'}, because ${gone.length === 1 ? 'it is' : 'they are'} not on the list for the new niche: <strong>${gone.map(esc).join(', ')}</strong>. Nothing changes until you save this answer.</span> <button type="button" class="btn btn-ghost rs-sm" data-undo-niche>Undo</button>`;
          note.hidden = false;
        } else { note.hidden = true; note.textContent = ''; undo = null; }
      }
    } else if (fs.dataset.g === 'subtopics') last = snapNiche(form);
  });
  /* Undo puts back the earlier niche and every subtopic that was ticked before the change. */
  let last = snapNiche(form), undo = null;
  form.addEventListener('click', (e) => {
    if (!e.target.closest('[data-undo-niche]') || !undo) return;
    const u = undo; undo = null;
    const nfs = form.querySelector('fieldset[data-g="niche"]');
    nfs.querySelectorAll('input[type=radio]').forEach(i => { i.checked = i.value === u.niche; });
    const ob = nfs.querySelector('[data-other]'); if (ob) ob.value = u.nicheOther;
    nfs.querySelector('.rs-other')?.toggleAttribute('hidden', u.niche !== OTHER);
    const slot = form.querySelector('[data-subs]'); if (slot) slot.innerHTML = subtopicGroup(u.niche === OTHER ? u.nicheOther : u.niche, u.subs);
    last = snapNiche(form);
    const note = form.querySelector('[data-subs-note]'); if (note) { note.hidden = false; note.textContent = 'Undone: the earlier niche and subtopics are back.'; }
    (nfs.querySelector('input:checked') || nfs.querySelector('input'))?.focus();
    form.dispatchEvent(new Event('input', { bubbles: true }));   // so the draft follows the undo
  });
}
function snapNiche(form) {
  const nfs = form.querySelector('fieldset[data-g="niche"]'); if (!nfs) return null;
  const r = readChoice(form, 'subtopics');
  return { niche: nfs.querySelector('input[type=radio]:checked')?.value || '', nicheOther: nfs.querySelector('[data-other]')?.value || '', subs: [...r.values, ...(r.other ? [r.other] : [])] };
}
/** Shorts show the Shorts lengths; long videos and Both show the long ranges. */
function showLengths(form) {
  const f = single(form, 'format').value;
  form.querySelector('[data-len-long]')?.toggleAttribute('hidden', f === 'short');
  form.querySelector('[data-len-short]')?.toggleAttribute('hidden', f !== 'short');
  form.querySelector('[data-both-note]')?.toggleAttribute('hidden', f !== 'both');
}
/** Read a field form into a profile patch. Returns { patch, empty, error?, focus? }. */
export function readField(k, form) {
  const text = (n) => form.querySelector(`[name="${n}"]`)?.value?.trim() ?? '';
  const parts = {}; let error = '', focus = null;
  const one = (g) => { const r = single(form, g); if (r.error && !error) { error = r.error; focus = r.fs; } return r.value ?? ''; };
  const all = (g) => { const r = many(form, g); if (r.error && !error) { error = r.error; focus = r.fs; } return r.value ?? []; };
  let patch = {}, empty = false;
  switch (k) {
    case 'name': patch = { name: text('name') }; empty = !patch.name; break;
    case 'niche': patch = { niche: one('niche'), subtopics: all('subtopics') }; empty = !patch.niche; break;
    case 'audience': patch = { language: one('language'), audience: one('audience') }; empty = !patch.audience && !patch.language; if (!patch.language) delete patch.language; break;
    case 'format': {
      const f = one('format');
      if (!f) { empty = true; break; }
      if (f === 'short') {
        const l = one('shortLen');
        if (!error && l === '') { error = 'Pick how long your Shorts are.'; focus = form.querySelector('fieldset[data-g="shortLen"]'); }
        patch = { format: 'short', lengthMin: l === '' ? 1 : l }; break;
      }
      const l = one('lengthMin'), fs = form.querySelector('fieldset[data-g="lengthMin"]');
      if (!error && l === '') { error = 'Pick how long your long videos usually are.'; focus = fs; }
      else if (!error && (l < LONG_MIN || l > 60)) { error = `Under Other, type a length from ${LONG_MIN} to 60 minutes. Anything shorter is a Short.`; focus = fs; }
      patch = { format: f, lengthMin: l }; break;
    }
    case 'voice': patch = { tone: one('tone') }; empty = !patch.tone; break;
    case 'goals': { const g = one('goal'), c = one('cadencePerWeek'); patch = { goal: g }; if (c !== '') patch.cadencePerWeek = c; empty = !g && c === ''; break; }
    case 'budget': { const v = one('budgetPerVideo'), m = one('budgetPerMonth'); if (v !== '') patch.budgetPerVideo = v; if (m !== '') patch.budgetPerMonth = m; empty = v === '' && m === ''; break; }
    case 'timezone': {
      patch = { timezone: one('timezone') }; empty = !patch.timezone;
      const zones = allZones(); if (!error && patch.timezone && zones.length && !zones.includes(patch.timezone) && patch.timezone !== 'UTC') { error = 'Pick a time zone from the list that appears as you type, for example Europe/Madrid.'; focus = form.querySelector('fieldset[data-g="timezone"]'); }
      break;
    }
    case 'boundaries': patch = { boundaries: all('boundaries') }; empty = !patch.boundaries.length; break;
    case 'availability': patch = { availability: all('availability').join(', ').slice(0, 120) }; empty = !patch.availability; break;
  }
  return { patch, empty, error, focus };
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
  const d = store.get(), missing = new Set(missingFields(store, d).map(f => f.k));
  const answered = SETUP_FIELDS.filter(f => !missing.has(f.k) && fieldValue(d.profile, f.k)).length;   // a skipped question is not an answer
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

function render(el, ctx, fresh = true) {
  const { store, params, query, go, toast } = ctx, d = store.get(), A = store.ACTIONS;
  const { step, editing } = stepFromRoute(d, params);
  const p = d.profile, f = step >= 1 && step <= N ? SETUP_FIELDS[step - 1] : null;
  let body = '', actions = '';
  const progress = html`<div class="rs-progress">
      <p class="rs-step" id="rs-step">${stepWords(step)}</p>
      <div class="rs-bar" role="progressbar" aria-labelledby="rs-step" aria-valuemin="1" aria-valuemax="${TOTAL}" aria-valuenow="${step + 1}" aria-valuetext="${stepWords(step)}"><i style="width:${Math.round((step + 1) / TOTAL * 100)}%"></i></div>
    </div>`;

  if (step === 0) {
    const resumeAt = d.setup.startedAt && !d.setup.done;
    body = html`<h1 tabindex="-1">${resumeAt ? `Welcome back${p.name ? ', ' + p.name : ''}` : 'Hi, I am RICHARD'}</h1>
      <p class="rs-lede">${resumeAt ? 'Your answers are saved. We can pick up where you stopped, or go through them again.' : 'I will set up your workspace with you: one question at a time, about five minutes. You can skip anything and change every answer later.'}</p>
      <ul class="rs-facts"><li>First, ${N} short questions about your channel</li><li>Then connect YouTube and ElevenLabs, or skip either one for now</li><li>Then a quick check of your answers and what each one does, and you are done</li></ul>
      ${raw(d.mode === MODE.DEMO ? '<p class="rs-small"><span class="chip chip-demo"><i aria-hidden="true"></i>Demo</span> Demo workspace: some answers are filled in for the made-up channel. Nothing leaves this browser.</p>' : '')}`;
    actions = `<button type="button" class="btn btn-primary" data-next>Start</button>`;
  } else if (f) {
    body = html`<h1 tabindex="-1">${f.label}</h1>
      <p class="rs-why"><span class="rs-av rs-av-sm" aria-hidden="true">R</span><span><strong>Why I ask:</strong> ${esc(whyFor(f.k))}</span></p>
      <p class="rs-msg rs-draft" data-draft-note role="status" hidden></p>
      <form class="rs-form rs-field" id="rs-field" novalidate>${raw(fieldInputs(f.k, p))}<p class="rs-err" id="rs-err" role="alert"></p></form>`;
    actions = `<button type="button" class="btn btn-ghost" data-back>${editing ? 'Cancel' : 'Back'}</button>
      ${editing ? '' : '<button type="button" class="btn btn-ghost" data-skip>Skip</button>'}
      <button type="button" class="btn btn-primary" data-next>${editing ? 'Save' : 'Continue'}</button>`;
  } else if (step === YT || step === EL) {
    const prov = step === YT ? 'youtube' : 'elevenlabs', c = d.connections[prov], ok = c.status === CONN.OK;
    const blocked = prov === 'youtube' && ok && !ytVerified(d) && d.mode === MODE.DEMO, ready = ok && !blocked;
    body = prov === 'youtube' ? html`<h1 tabindex="-1">Connect your YouTube channel</h1>
      <p class="rs-lede">Once this is switched on, Tubeline needs two permissions, and Google shows them on its own screen before you agree:</p>
      <ul class="rs-facts"><li><strong>See your channel's numbers</strong>: views, watch time and uploads, so Live can show how your videos do.</li>
      <li><strong>Upload videos</strong>: only videos you approve, private unless you choose otherwise.</li></ul>
      <p class="rs-small">Your Google password never reaches Tubeline. You can remove access any time in Settings or in your Google account.</p>
      ${raw(connectionBlock(d, 'youtube', { inSetup: true }))}`
      : html`<h1 tabindex="-1">Connect ElevenLabs for narration</h1>
      <p class="rs-lede">ElevenLabs reads your scripts aloud in the voice you pick.</p>
      <ul class="rs-facts"><li><strong>Your key is kept only on Tubeline's server</strong>, never in this browser and never shown again after you add it.</li>
      <li>Once switched on, only the script of a video you send to narration goes to ElevenLabs, and spending will stay inside your budget. In the demo nothing is sent.</li></ul>
      ${raw(connectionBlock(d, 'elevenlabs', { inSetup: true }))}`;
    /* Skip is always there: confirming the channel is only needed once the owner has connected one. Continue appears only when it works. */
    actions = `<button type="button" class="btn btn-ghost" data-back>${editing ? 'Done' : 'Back'}</button>
      ${editing || ready ? '' : '<button type="button" class="btn btn-ghost" data-skip>Skip for now</button>'}
      ${editing || !ready ? '' : '<button type="button" class="btn btn-primary" data-next>Continue</button>'}`;
    if (!editing && blocked) actions += '<p class="rs-small rs-full">Confirm the channel above to continue, or skip for now. Nothing uploads until it is confirmed.</p>';
    else if (!editing && !ok) actions += `<p class="rs-small rs-full">Skip keeps going: drafts still work, and anything that needs ${prov === 'youtube' ? 'YouTube' : 'ElevenLabs'} will tell you.</p>`;
  } else {
    const missing = new Set(missingFields(store, d).map(x => x.k)), skipped = new Set(d.setup.skipped);
    const rows = SETUP_FIELDS.map(x => {
      const val = fieldValue(p, x.k);
      const shown = missing.has(x.k) || !val ? `<em>${skipped.has(x.k) ? 'Skipped' : 'Not answered'}</em>` : esc(val);
      return `<li class="rs-sum-row"><div><h3>${esc(x.label)}</h3><p class="rs-val">${shown}</p>${usedInHtml(x.k)}</div><a class="btn btn-ghost rs-sm" href="#/setup/${x.k}?from=%23%2Fsetup" aria-label="Edit ${esc(x.label)}">Edit</a></li>`;
    }).join('');
    const conn = ['youtube', 'elevenlabs'].map(k => { const c = d.connections[k], [w, kind] = connWords(c.status); return `<li class="rs-sum-row"><div><h3>${k === 'youtube' ? 'YouTube' : 'ElevenLabs'}</h3><p class="rs-val"><span class="chip chip-${kind}"><i aria-hidden="true"></i>${esc(w)}</span> ${esc(c.account)}${k === 'youtube' && c.status === CONN.OK && !ytVerified(d) ? ' · <strong>channel not confirmed yet</strong>: nothing uploads until you confirm it' : ''}</p><p class="rs-used">${k === 'youtube' ? 'Overview and Publishing show which channel is connected. In the demo, connecting only pretends.' : 'Studio\'s narration step needs it. In the demo, connecting only pretends.'}</p></div><a class="btn btn-ghost rs-sm" href="#/setup/${k}?from=%23%2Fsetup" aria-label="Change the ${k === 'youtube' ? 'YouTube' : 'ElevenLabs'} connection">Change</a></li>`; }).join('');
    body = html`<h1 tabindex="-1">${d.setup.done ? 'Your setup' : 'Check your answers'}</h1>
      <p class="rs-lede">Under each answer: what it does in the workspace today, or that it is only saved for later. Edit anything now, or later in Settings.</p>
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
    /* Unsaved typing comes back after a reload or a trip to another step, and is kept as the owner types. */
    const base = snapVals(form), draft = liveDraft(store, f.k, base), note = $('[data-draft-note]', sec);
    if (draft) restoreForm(form, { vals: draft.vals });
    if (draft && (fresh || draftShownFor === f.k)) {
      draftShownFor = f.k; note.hidden = false;
      note.innerHTML = `<span>What you typed or picked here earlier was not saved as your answer yet, so it is back below. Press ${editing ? 'Save' : 'Continue'} to keep it.</span> <button type="button" class="btn btn-ghost rs-sm" data-discard>Discard it</button>`;
    } else if (fresh) draftShownFor = '';
    wireDraft(form, store, f.k, base);
    const clearErr = () => { const e = $('#rs-err', sec); if (e) e.textContent = ''; }; form.addEventListener('input', clearErr); form.addEventListener('change', clearErr); form.addEventListener('click', (e) => { if (e.target.closest('button')) clearErr(); }); form.addEventListener('submit', (e) => { e.preventDefault(); next(); });
    /* Enter continues from any one-line answer (forms with several fields do not submit on Enter by themselves). */
    form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('input:not([data-add])')) { e.preventDefault(); next(); } }); }
  wireConnections(sec, { store, toast });

  /* Editing one answer (from the summary, Settings or RICHARD) returns to where the owner came from. */
  const from = /^#\/[\w/?=&%.-]*$/.test(query.from || '') ? query.from : '';
  const dest = () => from || '#/setup';
  function next() {
    if (f) {
      const { patch, empty, error, focus } = readField(f.k, form);
      const say = (msg, where) => { $('#rs-err', sec).textContent = msg; focusIn(where || form); };
      if (error) return say(error, focus);
      if (empty && !editing) return say(f.k === 'name' ? 'Type a name, or press Skip to come back to it later.' : 'Pick an answer, or press Skip to come back to it later.');
      form.dataset.done = '1'; putDraft(store, f.k, null);
      A.setProfile(patch, 'owner', profileDetail(patch, d.profile, 'Set'));
    }
    if (editing) { toast(from ? 'Saved. Back where you were.' : 'Saved.', { kind: 'ok' }); return go(dest()); }
    A.setupAdvance(Math.min(SUM, step + 1));
  }
  sec.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-ask]')) { document.dispatchEvent(new CustomEvent('richard:open', { detail: f ? f.k : step === YT || step === EL ? 'connections' : undefined })); return; }
    if (b.matches('[data-next]')) return next();
    if (b.matches('[data-discard]')) { form.dataset.done = '1'; putDraft(store, f.k, null); draftShownFor = ''; render(el, ctx, false); focusIn($('#rs-field', el)); toast('Discarded. The saved answer is back.'); return; }
    if (b.matches('[data-back]')) { if (editing) { if (f) { form.dataset.done = '1'; putDraft(store, f.k, null); } return go(dest()); } return A.setupAdvance(Math.max(0, step - 1)); }
    if (b.matches('[data-skip]')) {
      const key = f ? f.k : step === YT ? 'youtube' : 'elevenlabs';
      if (f) { form.dataset.done = '1'; putDraft(store, f.k, null); }
      const unconfirmed = !f && d.connections[key].status === CONN.OK;   // connected YouTube, channel not confirmed: the connection stays, uploads wait
      if (!f && !unconfirmed) { clearTimeout(timers[key]); A.setConnection(key, { status: CONN.SKIPPED }); }
      A.setupAdvance(Math.min(SUM, step + 1), { skipped: key });
      toast(unconfirmed ? 'Skipped confirming the channel. Nothing uploads until you confirm it in Settings.' : `Skipped ${f ? f.label.toLowerCase() : key === 'youtube' ? 'YouTube' : 'ElevenLabs'}. You can come back to it any time.`);
      return;
    }
    if (b.matches('[data-finish]')) { A.setupFinish(finishSummary(store)); toast('Setup finished. Welcome to your workspace.', { kind: 'ok' }); go('#/overview'); }
  });
}

/* Enter also continues when focus sits on the page or the question heading rather than in an answer
 * (after a click on empty space, or right after the step changed). Buttons, links and dialogs keep their own Enter. */
let enterWired = false;
function wireEnter() {
  if (enterWired) return; enterWired = true;
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const sec = document.querySelector('.rs-setup'), t = e.target; if (!sec || !(t instanceof Element)) return;
    const onPage = t.contains(sec) || (sec.contains(t) && t.matches('section, .rs-q, .rs-q h1, .rs-q p, .rs-q li'));
    if (!onPage) return;
    const b = sec.querySelector('[data-next]:not([disabled])'); if (!b) return;
    e.preventDefault(); b.click();
  });
}

let lastStepKey = '', resumedAt = null;
export default {
  title: 'Setup',
  /* A full render (route change, or the router running twice on first load) builds a new page, so focus is always placed again. */
  render(el, ctx) { wireEnter(); lastStepKey = ''; render(el, ctx); focusQ(el, ctx); },
  update(el, ctx, why) {
    if (why === 'ui' && draftWrite) return;              // the owner's own typing being kept as a draft: nothing to repaint
    if (why === 'ui' || why === 'audit' || why === 'connection' || why === 'setup' || why === 'profile' || why === 'load') {
      const active = document.activeElement, key = active?.dataset?.conn || active?.dataset?.verify ? (active.dataset.conn || 'verify') : '';
      const hadFocus = el.contains(active);
      const before = location.hash + ':' + ctx.store.get().setup.step === lastStepKey ? snapForm(el) : null;
      render(el, ctx, !before); focusQ(el, ctx);
      if (before && location.hash + ':' + ctx.store.get().setup.step === lastStepKey) restoreForm(el.querySelector('#rs-field'), before);
      if (hadFocus && !key && (document.activeElement === document.body || !el.contains(document.activeElement))) (el.querySelector('.rs-field input:checked, .rs-field input') || el.querySelector('.rs-q h1'))?.focus({ preventScroll: true });
      if (key) ((key === 'verify' && el.querySelector('[data-next]:not([disabled])')) || el.querySelector(`[data-conn="${key}"]`) || el.querySelector('[data-conn], [data-verify], [data-next]:not([disabled])'))?.focus();
    }
  }
};
/* A repaint of the same question (a save elsewhere, a theme switch, the saved-status light) must not drop what the owner
 * has typed or picked but not saved yet, nor where the cursor was: otherwise focus falls to the page and Enter does nothing. */
const inKey = (i) => i.dataset.other != null ? 'o:' + i.dataset.other : (i.type === 'radio' || i.type === 'checkbox') ? 'c:' + (i.closest('fieldset')?.dataset.g || '') + ':' + i.value : 'n:' + i.name;
function snapForm(el) {
  const f = el.querySelector('#rs-field'); if (!f) return null;
  const a = document.activeElement, mine = f.contains(a) && a.tagName === 'INPUT';
  let sel = null; try { if (mine && a.selectionStart != null) sel = [a.selectionStart, a.selectionEnd]; } catch {}
  return { vals: [...f.querySelectorAll('input')].map(i => [inKey(i), i.type === 'radio' || i.type === 'checkbox' ? i.checked : i.value]), active: mine ? inKey(a) : '', sel };
}
function restoreForm(f, s) {
  if (!f || !s) return;
  const map = new Map(s.vals);
  const put = () => f.querySelectorAll('input').forEach(i => { const k = inKey(i); if (!map.has(k)) return; const v = map.get(k); if (typeof v === 'boolean') i.checked = v; else i.value = v; });
  put();
  /* let the field wiring follow the restored picks (subtopics follow the niche, the length hides for Shorts), then put the ticks back */
  f.querySelectorAll('fieldset[data-g="niche"] input:checked, fieldset[data-g="format"] input:checked').forEach(i => { const ev = new Event('change', { bubbles: true }); ev.tlQuiet = true; i.dispatchEvent(ev); });
  put();
  f.querySelectorAll('fieldset.rs-choice').forEach(fs => { const box = fs.querySelector('.rs-other'); if (box) box.hidden = !fs.querySelector(`input[value="${OTHER}"]:checked`); });
  if (!s.active) return;
  const t = [...f.querySelectorAll('input')].find(i => inKey(i) === s.active); if (!t) return;
  t.focus({ preventScroll: true }); if (s.sel) try { t.setSelectionRange(s.sel[0], s.sel[1]); } catch {}
}
function focusQ(el, ctx) {
  const d = ctx.store.get(), k = location.hash + ':' + d.setup.step;
  if (k === lastStepKey) return; lastStepKey = k;
  /* A new step opens at its top with the question heading focused (screen readers read it; Enter on it continues).
   * Two frames: the router restores its own scroll position after the first one. */
  const go = () => { if (location.hash + ':' + ctx.store.get().setup.step !== k) return; const h = el.querySelector('.rs-q h1'); scrollTo(0, 0); h?.focus({ preventScroll: true }); };
  requestAnimationFrame(() => { go(); requestAnimationFrame(go); });
}

/* ---------- drafts: answers typed or picked but not saved yet. Kept with the workspace (ui.setupDrafts, through ACTIONS.setUi)
 * on every change, so a reload never loses them and the top bar's "Saving…" / "Saved" is about them too. ---------- */
let draftWrite = false, draftShownFor = '';
export const isDraftWrite = () => draftWrite;
/* Hidden inputs (a closed Other box, the length list of the format not picked) are not part of the answer, so they are left out. */
export const snapVals = (f) => f ? [...f.querySelectorAll('input')].filter(i => !i.closest('[hidden]')).map(i => [inKey(i), i.type === 'radio' || i.type === 'checkbox' ? i.checked : i.value]) : [];
export function getDraft(d, k) { const x = d.ui?.setupDrafts?.[k]; return x && Array.isArray(x.vals) ? x : null; }
export function putDraft(store, k, vals) {
  const all = { ...(store.get().ui?.setupDrafts || {}) };
  if (vals) all[k] = { vals, at: new Date().toISOString() }; else if (all[k]) delete all[k]; else return;
  draftWrite = true; try { store.ACTIONS.setUi({ setupDrafts: all }); } finally { draftWrite = false; }
}
/** True when field k has a draft that differs from the saved answer (checked against the inputs the saved answer would show). */
export function hasRealDraft(d, k) {
  const x = getDraft(d, k); if (!x) return false;
  const tmp = document.createElement('form'); tmp.innerHTML = fieldInputs(k, d.profile);
  return JSON.stringify(snapVals(tmp)) !== JSON.stringify(x.vals);
}
/** The draft for k, or null; a draft that already matches the saved answer is dropped. */
export function liveDraft(store, k, base) {
  const x = getDraft(store.get(), k); if (!x) return null;
  if (JSON.stringify(x.vals) === JSON.stringify(base)) { putDraft(store, k, null); return null; }
  return x;
}
export function wireDraft(form, store, k, base) {
  const b = JSON.stringify(base);
  const save = (e) => { if (e?.tlQuiet || !form.isConnected || form.dataset.done) return;   // tlQuiet: a repaint putting values back, not the owner
    const v = snapVals(form);   // a saved or removed form keeps no draft (removal can fire a late change)
    putDraft(store, k, JSON.stringify(v) === b ? null : v); };
  form.addEventListener('input', save); form.addEventListener('change', save);
}
export { restoreForm };
