/* RICHARD's guided setup (#/setup, #/setup/<field>). Builder B.
 * One question at a time. Steps: 0 welcome, 1..10 SETUP_FIELDS, 11 YouTube and TikTok (where you post), 12 ElevenLabs, 13 summary.
 * Progress is saved after every step (ACTIONS.setupAdvance), so a reload resumes where it stopped.
 * Also exports the field inputs and the demo connection simulator that Settings reuses.
 */
import { html, raw, esc, $, $$ } from '../ui.js';
import { SETUP_FIELDS, CONN, MODE, ALL_PLACES } from '../contracts.js';
import { DEMO_CHANNEL, DEMO_TIKTOK } from '../fixtures.js';
import { fieldValue, answerHtml, whyFor, missingFields, connWords, profileDetail, BUDGET_VIDEO, BUDGET_MONTH, CADENCE, finishedBefore, SHORT_SECS, SHORT_MIN_SEC, SHORT_MAX_SEC, isOfferedLength, secondsLabel, targetParts, notUsedWords, PLATFORM_WORDS, ZONE_NAMES } from '../richard.js';
/* Studio's own length rule (production-demo.js lengthRange), for the figures under the length question (R30) */
import { lengthRange } from '../production-demo.js';
/* R35: who confirmed the YouTube channel, by the rule Settings and Publishing use (shell.js reads it from the activity list).
 * R36: TikTok's rule for apps it has not approved, the one sentence Settings and Publishing show (shell.js TIKTOK_APP_RULE,
 * docs/PROVIDERS.md 4b): the old setup line said such posts stay private but left out that they can go only to private accounts. */
/* R49: when a connection last worked and was tested, in the one sentence Settings shows (shell.js connWhen). Setup said "Last
 * working 3 hours ago · last tested 3 hours ago" (the example data's made-up history) while Settings said of the same connection
 * "Not tested yet: Test connection tries it (demo)". */
import { ytConfirmedBy, confirmedChannelWords, relTime, TIKTOK_APP_RULE, connWhen, onlyHereWords, scopeNote } from '../shell.js';
const PRODUCTION_RULE = { lengthRange };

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
const PLATFORM_OPTS = [['youtube', PLATFORM_WORDS.youtube], ['tiktok', PLATFORM_WORDS.tiktok]];
/** Connections in setup: YouTube and TikTok share one step (where you post), ElevenLabs has its own. */
const PROVIDER_NAME = { youtube: 'YouTube', tiktok: 'TikTok', elevenlabs: 'ElevenLabs' };
const STEP_PROVIDERS = (step) => step === YT ? ['youtube', 'tiktok'] : step === EL ? ['elevenlabs'] : [];
const TONES = ['Calm and clear', 'Friendly and upbeat', 'Dramatic storyteller', 'Witty', 'Serious documentary', 'Fast and punchy', 'Warm and personal', 'Curious explorer', 'Teacher-like', 'Mysterious'];
const GOALS = ['First profitable month', 'Publish my first 10 videos', 'Reach 1,000 subscribers', 'Get paid by YouTube (monetised)', 'Earn $500 a month', 'Build a brand people know', 'Learn the craft', 'Post every week without fail'];
/* the uploads-a-week options (CADENCE) live in richard.js, beside the words every screen shows for the answer */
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
/* R25: the connection step is named as its page title says it, "Connect where you post": "Connect YouTube and TikTok" read as if
 * both were needed when the owner's answer is one of them (the step itself then says the other is not needed). */
const STEP_NAMES = ['Welcome', ...SETUP_FIELDS.map(f => f.label), 'Connect where you post', 'Connect ElevenLabs', 'Check and finish'];
/** The welcome's line about the connection step, from the answer to "Where you post and how long" (R25: it always said "(YouTube
 *  and TikTok)", even after the owner had answered "YouTube Shorts" only). Before the owner has been through setup the answer is
 *  the made-up channel's, so the line says what the question will ask instead of quoting it. */
function whereWords(d) {
  const p = d.profile, on = ['youtube', 'tiktok'].filter(k => (p.platforms || []).includes(k));
  const known = (d.setup.startedAt && !d.setup.done) || finishedBefore(d) || on.length === 1;
  if (!known || !on.length) return `where you post (YouTube, TikTok or both, as you answer in question ${FIELD.format.i + 1})`;
  const ans = `your answer to “${FIELD.format.label}” is “${fieldValue(p, 'format')}”`;
  if (on.length === 2) return `where you post (YouTube and TikTok: ${ans})`;
  const other = on[0] === 'youtube' ? 'tiktok' : 'youtube';
  return `where you post (${PROVIDER_NAME[on[0]]}: ${ans}, so you can skip ${PROVIDER_NAME[other]})`;
}
/** Where the owner is, counted the way the welcome describes it: 10 questions, then 2 connection steps, then one check. */
function stepWords(step) {
  if (step === 0) return `Welcome · ${N} questions, then 2 connection steps, then a quick check`;
  if (step <= N) return `Question ${step} of ${N} · ${STEP_NAMES[step]}`;
  if (step === YT || step === EL) return `Connection step ${step - N} of 2 · ${STEP_NAMES[step]}`;
  return 'Last step · Check and finish';
}

/* ---------- choice groups: native radios/checkboxes in a fieldset (arrow keys, labels and states come free) ----------
 * R24: each box also carries its words as aria-label. Some tools name a box by its value, so the Other box read "__other"
 * and the length boxes read "15" instead of "15 seconds"; the name is now always the words on screen. */
const OTHER = '__other';
const eq = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const toNum = (s) => { const t = String(s).replace(/[^\d.]/g, ''); const n = Number(t); return /\d/.test(t) && Number.isFinite(n) ? n : NaN; };
let idn = 0;
/** o = { g, legend, hint, multi, opts: [value | [value, label]], value, noOther, otherPrompt, placeholder, numeric, list, wide,
 *  describedBy (the id of a help line under the group) } */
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
  /* R49: what is already ticked from the saved answer is said in words above the boxes, so a press on a ticked box is not mistaken
   * for ticking it (a reviewer pressed Physics, already ticked, and unticked it) */
  const savedL = [...opts.filter(([v]) => sel.has(String(v))).map(([, l]) => String(l)), ...(otherOn ? [other] : [])];
  const saved = savedL.length ? `<p class="rs-saved xs">${o.multi ? 'Already ticked' : 'Already picked'} from the saved answer: <strong>${esc(savedL.join(', '))}</strong>.${o.multi ? ' Press a ticked box to untick it.' : ''}</p>` : '';
  return `<fieldset class="rs-choice" data-g="${esc(o.g)}" data-multi="${o.multi ? 1 : 0}"${o.numeric ? ' data-numeric="1"' : ''}${o.list ? ` data-zone="1"` : ''}${o.describedBy ? ` aria-describedby="${esc(o.describedBy)}"` : ''}>
    <legend><span class="rs-legend">${esc(o.legend)}</span><span class="rs-hint">${esc(o.hint || (o.multi ? 'Pick any' : 'Pick one'))}</span></legend>${saved}
    <div class="rs-opts${o.wide ? ' rs-opts-wide' : ''}">
      ${opts.map(([v, l]) => `<label class="rs-opt"><input type="${type}" name="${id}" value="${esc(v)}" aria-label="${esc(l)}"${sel.has(String(v)) ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}
      ${o.noOther ? '' : `<label class="rs-opt rs-opt-other"><input type="${type}" name="${id}" value="${OTHER}" aria-label="Other"${otherOn ? ' checked' : ''}><span>Other</span></label>`}
    </div>
    ${o.noOther ? '' : `<div class="rs-other"${otherOn ? '' : ' hidden'}><label for="${id}-o">${esc(o.otherPrompt || 'Type your answer')}</label>
      <input id="${id}-o" data-other="${esc(o.g)}" autocomplete="off" maxlength="${o.max || 80}" value="${esc(other)}" placeholder="${esc(o.placeholder || '')}"${o.numeric ? ' inputmode="decimal"' : ''}${o.list ? ` list="${o.list}"` : ''}></div>`}
  </fieldset>`;
}
/** R44: a tick-box answer is drawn ticked from its very first paint when it is saved as ticked (a reviewer found subtopics that
 *  started ticked without looking ticked, so a click unticked them). The boxes' tick colour normally fades in; on the first paint
 *  it is drawn at once, and each box's look is set from its own state (data-on on the option, kept in step on every change). */
function firstPaint(form) {
  const opts = [...form.querySelectorAll('.rs-opt')]; if (!opts.length) return;
  for (const l of opts) l.style.transition = 'none';
  syncTicks(form);
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const l of opts) if (l.isConnected) l.style.transition = ''; }));
  form.addEventListener('change', () => syncTicks(form));
}
/** Each option's data-on follows its box (checked), so its look and its state never disagree. */
export function syncTicks(root) {
  for (const i of root?.querySelectorAll?.('.rs-opt input') || []) { const l = i.closest('.rs-opt'); if (!l) continue; if (i.checked) l.dataset.on = '1'; else delete l.dataset.on; }
}
/** R44 test: the options whose look (tick colour) does not match their state, as [value]. Empty when every box looks as it is. */
export function ticksMismatch(root) {
  const out = [];
  for (const fs of root?.querySelectorAll?.('fieldset.rs-choice') || []) {
    const ins = [...fs.querySelectorAll('.rs-opt input')], off = ins.find(i => !i.checked), on = ins.find(i => i.checked);
    if (!off || !on) continue;
    const look = (i) => { const l = i.closest('.rs-opt'), b = i.nextElementSibling ? getComputedStyle(i.nextElementSibling, '::before').backgroundColor : ''; return getComputedStyle(l).backgroundColor + '|' + b; };
    const onLook = look(on), offLook = look(off);
    for (const i of ins) { const lk = look(i); if (i.checked ? lk !== onLook || lk === offLook : lk !== offLook) out.push(`${fs.dataset.g}:${i.value}`); }
  }
  return out;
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

/* ---------- field inputs (shared with Settings) ----------
 * inSetup: the setup question, where Continue needs at least one tick (Skip leaves it for later), so a tick-box question says
 * "Pick one or more". In Settings an answer can be cleared, so the same boxes say "Pick any". */
export function fieldInputs(k, p, { inSetup = false } = {}) {
  const atLeastOne = inSetup ? 'Pick one or more' : '';
  switch (k) {
    /* autocomplete off: the browser's saved-names list would swallow the first Enter press. */
    case 'name': { const id = 'rs-f-name-' + (++idn); return `<label for="${id}">What should RICHARD call you?</label><input id="${id}" name="name" autocomplete="off" enterkeyhint="next" spellcheck="false" maxlength="40" value="${esc(p.name)}" placeholder="First name or nickname">`; }
    case 'niche': return choiceGroup({ g: 'niche', legend: 'What is your channel about?', opts: NICHES, value: p.niche, otherPrompt: 'Your niche, in a few words', placeholder: 'For example: woodworking for beginners', wide: true })
      + `<div data-subs>${subtopicGroup(p.niche, p.subtopics)}</div><p class="rs-msg rs-warn rs-subs-note" data-subs-note role="status" hidden></p>`;
    case 'audience': return choiceGroup({ g: 'language', legend: 'Which language?', opts: LANGS, value: p.language, otherPrompt: 'Your language', placeholder: 'For example: Dutch' })
      + choiceGroup({ g: 'audience', legend: 'Who is it mainly for?', opts: AUDIENCES, value: stripLang(p.audience, p.language), otherPrompt: 'Describe your audience', placeholder: 'For example: nurses on night shifts', max: 120 });
    case 'format': {   // short vertical videos only (owner, 2026-12-07): where they go, and one length answer of 15 to 90 seconds
      const offered = isOfferedLength(p.lengthSec);
      /* a length saved before round 16 ("Up to 3 minutes") is no longer offered: say so, and pick nothing, so it is chosen again */
      const old = !offered && Number(p.lengthSec) ? `<p class="rs-msg rs-warn">Your saved answer is “${esc(secondsLabel(p.lengthSec))}”. The lengths to pick from now run from ${SHORT_MIN_SEC} to ${SHORT_MAX_SEC} seconds, so pick one of these.</p>` : '';
      /* R29: 15 to 90 seconds are the answers offered, not a ceiling on a take: Studio's final checks call a take within 10% of a
       * 90-second answer fine (81 to 99 seconds), so this line no longer says Tubeline makes only videos of 15 to 90 seconds.
       * R30: the figures are for the length picked (30 seconds: 27 to 33 seconds, within 10%, as Research says), and follow the
       * pick before it is saved (lengthNote); with nothing picked the line gives the rule without figures. */
      const tp = targetParts(offered ? Number(p.lengthSec) : 0, PRODUCTION_RULE), lid = 'rs-len-note-' + (++idn);
      return choiceGroup({ g: 'platforms', legend: 'Where do you post?', multi: true, hint: 'Pick one or both for this channel', opts: PLATFORM_OPTS, value: p.platforms || [], noOther: true })
        + `<div data-plat-note id="rs-plat-note-${++idn}" role="status"></div>`
        + old + choiceGroup({ g: 'lengthSec', legend: 'How long are your videos, usually?', opts: SHORT_SECS, value: offered ? Number(p.lengthSec) : '', numeric: true, noOther: true, describedBy: lid })
        + `<p class="rs-small" id="${lid}" data-len-note>Tubeline makes short vertical videos (9:16) for ${esc(ALL_PLACES)}, so there is no long-video option and no Other. Instagram Reels is set for each brand on Brands. ${esc(tp.rule)} <span data-len-figures aria-live="polite">${esc(tp.figures)}</span></p>`;
    }
    case 'voice': return choiceGroup({ g: 'tone', legend: 'How should your videos sound?', opts: TONES, value: p.tone, otherPrompt: 'Describe the tone', placeholder: 'For example: cosy and slow', max: 60 })
      + '<p class="rs-small">Real narration would use an ElevenLabs voice you pick, once ElevenLabs is connected and you approve a paid test.</p>';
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
    case 'boundaries': return choiceGroup({ g: 'boundaries', legend: 'What must RICHARD never do?', multi: true, hint: atLeastOne, opts: BOUNDARIES, value: p.boundaries, otherPrompt: 'Your own rules, separated by commas', placeholder: 'For example: no horror, no product reviews', max: 400, wide: true });
    case 'availability': return choiceGroup({ g: 'availability', legend: 'When are you free to review?', multi: true, hint: atLeastOne, opts: AVAIL, value: p.availability ? p.availability.split(/\s*,\s*/) : [], otherPrompt: 'Other times, separated by commas', placeholder: 'For example: Sunday nights', max: 120 });
  }
  return '';
}
/* "Where do you post?" needs at least one place. R20: unticking the last one said nothing until Continue or Save; now the
 * same sentence those give appears under the boxes at once (setup and Settings share this form), and goes when one is ticked. */
export const PLATFORM_NEEDED = 'Pick where you post: YouTube Shorts, TikTok, or both. At least one is needed.';
function platformNote(form, { again = false } = {}) {
  const fs = form.querySelector('fieldset[data-g="platforms"]'), slot = form.querySelector('[data-plat-note]'); if (!fs || !slot) return false;
  const none = !fs.querySelector('input:checked');
  /* Settings' own message after a refused Save says the same sentence: while it is up it is the one message; once a place is
   * ticked again it is no longer true, so it goes too */
  const saved = [...form.querySelectorAll('[data-field-err]')].find(m => !m.hidden && m.textContent.trim() === PLATFORM_NEEDED);
  if (saved && !none) { saved.hidden = true; saved.textContent = ''; }
  const said = none && saved ? saved : slot;
  if (none) fs.setAttribute('aria-invalid', 'true'); else fs.removeAttribute('aria-invalid');
  if (none) fs.setAttribute('aria-describedby', said.id); else if ([slot.id, saved?.id].includes(fs.getAttribute('aria-describedby'))) fs.removeAttribute('aria-describedby');
  const shown = !!slot.firstChild;
  if (none && !saved && (!shown || again)) { holdHeight(slot); slot.textContent = ''; setTimeout(() => { if (!fs.querySelector('input:checked')) slot.innerHTML = `<p class="rs-msg rs-warn">${esc(PLATFORM_NEEDED)}</p>`; }, again ? 60 : 0); }
  else if ((!none || saved) && shown) { holdHeight(slot); slot.textContent = ''; }
  return none;
}
/** R39: a message that goes away keeps its height until the step is drawn again, so whatever sits below it (the length
 *  question, Back, Skip and Continue) never moves up under the pointer as the owner reaches for it. */
function holdHeight(el) {
  if (!el || !el.textContent.trim()) return;
  const h = el.getBoundingClientRect().height; if (h > 0) el.style.minHeight = `${h}px`;
}
/* R30: the figures under the length question follow the length picked, before it is saved (setup and Settings share this
 * form). They change only when the pick does, so a screen reader hears the new window once, not the whole line again. */
function lengthNote(form) {
  const slot = form.querySelector('[data-len-figures]'); if (!slot) return;
  const fs = form.querySelector('fieldset[data-g="lengthSec"]'), v = Number(fs?.querySelector('input:checked')?.value) || 0;
  const words = targetParts(v, PRODUCTION_RULE).figures;
  if (slot.textContent !== words) slot.textContent = words;
}
/** Wire Other boxes, adaptive subtopics and select-on-focus inside a field form. */
export function wireField(form) {
  selectOnFocus(form);
  firstPaint(form);
  if (form.querySelector('[data-len-note]')) queueMicrotask(() => lengthNote(form));   // after a kept draft has put the pick back
  if (form.querySelector('[data-plat-note]')) {
    queueMicrotask(() => platformNote(form));   // after a kept draft or a repaint has put the ticks back
    /* Settings' Save shows the same sentence as its own error message: one message, not two */
    form.addEventListener('submit', () => { const slot = form.querySelector('[data-plat-note]'); if (slot) { holdHeight(slot); slot.textContent = ''; } });
  }
  let arrow = false;
  form.addEventListener('keydown', (e) => { arrow = e.key.startsWith('Arrow'); }, true);
  form.addEventListener('pointerdown', () => { arrow = false; }, true);
  form.addEventListener('change', (e) => {
    const t = e.target, fs = t.closest('fieldset.rs-choice'); if (!fs || t.dataset.other != null) return;
    const box = fs.querySelector('.rs-other'), on = !!fs.querySelector(`input[value="${OTHER}"]:checked`);
    if (box) { box.hidden = !on; if (on && t.value === OTHER && t.checked && !arrow) { const i = box.querySelector('input'); i.focus(); try { i.select(); } catch {} } }
    if (fs.dataset.g === 'niche') {               // subtopics follow the niche; ticked ones that still fit are kept, the rest are named with Undo
      const slot = form.querySelector('[data-subs]'), n = single(form, 'niche').value || '';
      const list = SUBS[NICHES.find(x => eq(x, n))] || SUBS_ANY, r = readChoice(form, 'subtopics');
      const keep = [...r.values.filter(v => list.some(o => eq(o, v))), ...(r.other ? [r.other] : [])];   // own typed subtopics stay
      const gone = r.values.filter(v => !list.some(o => eq(o, v)));
      const prev = last;
      if (slot) { slot.innerHTML = subtopicGroup(n, keep); syncTicks(slot); }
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
    else if (fs.dataset.g === 'platforms') platformNote(form);
    else if (fs.dataset.g === 'lengthSec') lengthNote(form);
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
    const slot = form.querySelector('[data-subs]'); if (slot) { slot.innerHTML = subtopicGroup(u.niche === OTHER ? u.nicheOther : u.niche, u.subs); syncTicks(slot); }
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
/** Read a field form into a profile patch. Returns { patch, empty, error?, focus?, need? }.
 *  error: the answer cannot be saved as typed (Settings and setup both stop on it).
 *  empty: nothing is picked at all. need: {msg, focus} when a question of two parts has a part left unpicked; setup's
 *  Continue stops on empty and on need alike, with the same "or press Skip" prompt, so no question lets an answer through
 *  that the summary then shows as "not picked yet" or "Not answered" (R19: the main goal could be left out silently). */
export function readField(k, form) {
  const text = (n) => form.querySelector(`[name="${n}"]`)?.value?.trim() ?? '';
  const parts = {}; let error = '', focus = null, need = null;
  const one = (g) => { const r = single(form, g); if (r.error && !error) { error = r.error; focus = r.fs; } return r.value ?? ''; };
  const all = (g) => { const r = many(form, g); if (r.error && !error) { error = r.error; focus = r.fs; } return r.value ?? []; };
  const fsOf = (g) => form.querySelector(`fieldset[data-g="${g}"]`);
  /* a typed number outside what the workspace can keep would be saved as a different number without a word: say so instead */
  const inRange = (n, lo, hi, g, msg) => { if (!error && n !== '' && !(n >= lo && n <= hi)) { error = msg; focus = fsOf(g); } };
  let patch = {}, empty = false;
  switch (k) {
    case 'name': patch = { name: text('name') }; empty = !patch.name; break;
    case 'niche': patch = { niche: one('niche'), subtopics: all('subtopics') }; empty = !patch.niche; break;
    case 'audience': patch = { language: one('language'), audience: one('audience') }; empty = !patch.audience && !patch.language; if (!patch.language) delete patch.language;
      /* the language is always filled in (English unless changed), so without this a missing audience went through unnoticed */
      if (!empty && !patch.audience) need = { msg: 'Pick who your videos are mainly for, or press Skip to come back to it later.', focus: fsOf('audience') };
      break;
    case 'format': {   // at least one place to post, and one length; both are needed, so neither can be left empty
      const where = all('platforms').filter(x => PLATFORM_OPTS.some(([v]) => v === x)), secs = one('lengthSec');
      if (!error && !where.length) { error = PLATFORM_NEEDED; focus = form.querySelector('fieldset[data-g="platforms"]'); }
      else if (!error && secs === '') { error = 'Pick how long your videos usually are.'; focus = form.querySelector('fieldset[data-g="lengthSec"]'); }
      patch = { platforms: where, lengthSec: secs === '' ? 45 : secs }; break;
    }
    case 'voice': patch = { tone: one('tone') }; empty = !patch.tone; break;
    case 'goals': {
      const g = one('goal'), c = one('cadencePerWeek');
      inRange(c, 1, 14, 'cadencePerWeek', c !== '' && c < 1 ? 'Under Other, type 1 or more uploads a week, or pick one of the options.' : 'Under Other, type 14 uploads a week or fewer (two a day), or pick one of the options.');
      patch = { goal: g }; if (c !== '') patch.cadencePerWeek = c; empty = !g && c === '';
      /* both parts are needed to continue: the uploads a week come filled in, so the main goal was the part left out unnoticed */
      if (!empty && !g) need = { msg: 'Pick your main goal, or press Skip to come back to it later.', focus: fsOf('goal') };
      else if (!empty && c === '') need = { msg: 'Pick how many uploads a week, or press Skip to come back to it later.', focus: fsOf('cadencePerWeek') };
      break;
    }
    case 'budget': {
      const v = one('budgetPerVideo'), m = one('budgetPerMonth');
      inRange(v, 0, 500, 'budgetPerVideo', 'Under Other, type an amount from $0 to $500 for one video, or pick one of the options.');
      inRange(m, 0, 5000, 'budgetPerMonth', 'Under Other, type an amount from $0 to $5,000 for a month, or pick one of the options.');
      if (v !== '') patch.budgetPerVideo = v; if (m !== '') patch.budgetPerMonth = m; empty = v === '' && m === '';
      if (!empty && (v === '' || m === '')) need = { msg: `Pick the most to spend ${v === '' ? 'on one video' : 'in a month'}, or press Skip to come back to it later.`, focus: fsOf(v === '' ? 'budgetPerVideo' : 'budgetPerMonth') };
      break;
    }
    case 'timezone': {
      patch = { timezone: one('timezone') }; empty = !patch.timezone;
      const zones = allZones(); if (!error && patch.timezone && zones.length && !zones.includes(patch.timezone) && patch.timezone !== 'UTC') { error = 'Pick a time zone from the list that appears as you type, for example Europe/Madrid.'; focus = form.querySelector('fieldset[data-g="timezone"]'); }
      break;
    }
    case 'boundaries': patch = { boundaries: all('boundaries') }; empty = !patch.boundaries.length; break;
    case 'availability': patch = { availability: all('availability').join(', ').slice(0, 120) }; empty = !patch.availability; break;
  }
  return { patch, empty, error, focus, need };
}

/** The part of a patch that really changes the saved answer, or null when nothing does. Picked items compare without letter
 *  case or order (the demo's saved "physics" and the option "Physics" are the same pick); typed words compare exactly, so
 *  fixing the case of a name is a change. When the answer reads exactly the same as before (Settings shows the same words),
 *  nothing changed for the owner either: "Curious adults, English" and "Curious adults" with English are one answer. */
const sameValue = (a, b) => {
  const n = (v) => Array.isArray(v) ? v.map(x => String(x).trim().toLowerCase()).sort().join('\u0001') : String(v ?? '').trim();
  return n(a) === n(b);
};
export function changedPart(patch, profile = {}, k = '') {
  const out = Object.fromEntries(Object.entries(patch || {}).filter(([key, v]) => !sameValue(v, profile[key])));
  if (!Object.keys(out).length) return null;
  if (k && FIELD[k] && fieldValue(profile, k) === fieldValue({ ...profile, ...out }, k)) return null;
  return out;
}

/* ---------- demo connection simulator (shared with Settings). Live mode never calls these. ---------- */
const timers = {};
/* R24: what is running on each connection ('connect', 'reconnect' or 'test'), so its busy button says that ("Testing…"),
 * not "Connecting…" after Test connection was pressed. Only this page's memory: a reload shows the plain "Connecting…". */
const busyVerb = {};
export function simulateConnect(store, provider, { verb = 'connect' } = {}) {
  const A = store.ACTIONS, d = store.get(); if (d.mode !== MODE.DEMO) return;
  clearTimeout(timers[provider]);
  busyVerb[provider] = verb;
  A.setConnection(provider, { status: CONN.TESTING, error: '' });
  timers[provider] = setTimeout(() => {
    delete busyVerb[provider];
    const t = new Date().toISOString();
    const base = provider === 'youtube'
      ? { account: DEMO_CHANNEL.title, channelId: DEMO_CHANNEL.id, scopes: ['Read channel numbers (demo)', 'Upload approved Shorts (demo)'] }
      : provider === 'tiktok'
      ? { account: DEMO_TIKTOK.account, channelId: DEMO_TIKTOK.openId, scopes: ['Read public numbers (demo)', 'Post approved videos (demo)'] }
      : { account: 'Demo voice account', channelId: '', scopes: ['Narrate scripts (demo)'] };
    A.setConnection(provider, { ...base, status: CONN.OK, lastOkAt: t, lastTestAt: t, demo: true, error: '' });
    if (verb !== 'test' && provider === 'youtube' && store.get().connections.youtube.verifiedChannelId) A.verifyChannel(false);   // a new connection (or a reconnect) must be checked again
  }, 1100);
}
export function simulateTest(store, provider) { simulateConnect(store, provider, { verb: 'test' }); }
export function disconnect(store, provider) {
  clearTimeout(timers[provider]); delete busyVerb[provider];
  store.ACTIONS.setConnection(provider, { status: CONN.NONE, account: '', channelId: '', scopes: [], error: '' });
}
export const ytVerified = (d) => d.connections.youtube.status === CONN.OK && !!d.connections.youtube.channelId && d.connections.youtube.verifiedChannelId === d.connections.youtube.channelId;

/** While a connection is busy: [words on the button, its name for a screen reader, the line under the card's title]. */
const BUSY = {
  connect: ['Connecting…', (n) => `Connecting to ${n}…`, 'Connecting…'],
  reconnect: ['Reconnecting…', (n) => `Reconnecting ${n}…`, 'Reconnecting…'],
  test: ['Testing…', (n) => `Testing the connection to ${n}…`, 'Testing the connection…']
};
/* R30: a place the owner connected but did not pick in question 4 says so beside its status, "Connected (not used: you chose
 * YouTube Shorts only)": Settings > Connections showed TikTok as plainly "Connected" with the answer "YouTube Shorts". Only for a
 * working connection: one that is not connected already says it is not needed (the step's own line, Settings' card text).
 * Plain text after the chips, not inside one: a chip never wraps, and this must fit a phone (in a narrow card it takes a line
 * of its own under the chips). */
function unusedHtml(d, provider, c) {
  const w = c?.status === CONN.OK ? notUsedWords(d.profile, provider) : '';
  return w ? `<span class="small muted rs-conn-unused">(${esc(w)})</span>` : '';
}
/* R35: a confirmed channel says WHO confirmed it, in setup as in Settings. Setup said "Checked: this is the channel Tubeline will
 * upload to" for any confirmed channel, while Settings said of the same demo channel "Marked as the right channel in the demo's
 * example data, not by you": in the demo it starts confirmed by the example data, not by him. Now setup and Settings show the
 * same box (the same words and buttons Settings showed): confirmed by you (and when), or marked in the example data with "Yes,
 * this is my channel" (wireConnections records it as his), or confirmed with no record of who. Confirming it himself stays
 * optional in setup: the channel is already confirmed, so Continue stays. */
function confirmedBox(d) {
  const c = ytConfirmedBy(d);
  if (c.by === 'owner') return `<p class="rs-msg rs-ok"><strong>Confirmed by you</strong> ${esc(relTime(c.at, d))}: this is the channel. ${esc(onlyHereWords(d))} Every upload checks it again.</p>`;
  if (c.by !== 'example') return `<p class="rs-msg rs-ok"><strong>Confirmed:</strong> this is the channel. ${esc(onlyHereWords(d))} Every upload checks it again.</p>`;
  return `<div class="rs-msg rs-warn" role="group" aria-label="Confirm the channel"><p><strong>Marked as the right channel in the demo's example data, not by you.</strong> ${esc(onlyHereWords(d))} Is it your channel?</p><div class="rs-row"><button type="button" class="btn btn-primary rs-sm" data-verify="yes" data-k="verify-yes">Yes, this is my channel</button><button type="button" class="btn btn-ghost rs-sm" data-verify="no" data-k="verify-no">No, use another</button></div></div>`;
}
/** Connection block used in setup and in Settings > Connections. */
export function connectionBlock(d, provider, { inSetup = false } = {}) {
  const c = d.connections[provider] || { status: CONN.NONE }, [w, kind] = connWords(c.status), live = d.mode === MODE.LIVE;
  const name = PROVIDER_NAME[provider] || provider;
  const testing = c.status === CONN.TESTING, ok = c.status === CONN.OK;
  let body = '';
  if (live) {
    body = `<p class="rs-msg rs-warn">Connecting ${name} is not switched on yet for your account. You can skip it now: anything that needs ${name} will say so and link back here.</p>`;
  } else if (ok && provider === 'youtube') {
    const verified = ytVerified(d);
    body = `<div class="rs-account"><span class="rs-ch" aria-hidden="true">P</span><div><strong>${esc(c.account)}</strong><br><span class="rs-small">${esc(DEMO_CHANNEL.handle)} · ${esc(c.channelId)}</span></div></div>
      ${verified ? confirmedBox(d)
        : `<div class="rs-msg rs-warn" role="group" aria-label="Check the channel"><p><strong>Is this the right channel?</strong> ${esc(onlyHereWords(d))}</p><div class="rs-row"><button type="button" class="btn btn-primary rs-sm" data-verify="yes">Yes, this is my channel</button><button type="button" class="btn btn-ghost rs-sm" data-verify="no">No, use another</button></div></div>`}`;
  } else if (ok && provider === 'tiktok') {
    body = `<div class="rs-account"><span class="rs-ch" aria-hidden="true">P</span><div><strong>${esc(c.account)}</strong><br><span class="rs-small">Demo connection: no TikTok account is touched.</span></div></div>`;
  } else if (ok) {
    body = `<div class="rs-account"><span class="rs-ch" aria-hidden="true">E</span><div><strong>${esc(c.account)}</strong><br><span class="rs-small">Demo connection: there is no key. A real key would be kept on your own computer (or Tubeline's private server), never in this page.</span></div></div>`;
  }
  /* R24: every button names its service ("Test connection to YouTube", "Reconnect TikTok"), so the YouTube and TikTok cards,
   * side by side with the same buttons, never give a screen reader three bare "Test connection" buttons. The names start with
   * the words on the button. While something runs, the busy button says what (connecting, reconnecting or testing) and where. */
  const busy = BUSY[testing ? busyVerb[provider] || 'connect' : ''];
  const btn = (act, words, label, primary = false) => `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'} rs-sm" data-conn="${act}" data-p="${provider}"${label ? ` aria-label="${esc(label)}"` : ''}>${words}</button>`;
  const btns = live ? '' : ok
    ? btn('test', 'Test connection', `Test connection to ${name}`) + btn('reconnect', 'Reconnect', `Reconnect ${name}`) + (inSetup ? '' : btn('disconnect', 'Disconnect', `Disconnect ${name}`))
    : busy ? `<button type="button" class="btn ${inSetup ? 'btn-primary' : 'btn-ghost'} rs-sm" data-conn="connect" data-p="${provider}" aria-disabled="true" aria-busy="true" aria-label="${esc(busy[1](name))}">${busy[0]}</button>`
    : btn('connect', (c.status === CONN.EXPIRED || c.status === CONN.ERROR ? 'Reconnect ' : 'Connect ') + name + (d.mode === MODE.DEMO ? ' (demo)' : ''), '', inSetup);   // its words already name the service
  return `<div class="rs-conn" data-provider="${provider}">
    <div class="rs-conn-head"><h3>${name}</h3><span class="chip chip-${kind}"><i aria-hidden="true"></i>${esc(w)}</span>${c.demo || d.mode === MODE.DEMO ? '<span class="chip chip-demo"><i aria-hidden="true"></i>Demo</span>' : ''}${unusedHtml(d, provider, c)}</div>
    <p class="rs-small" aria-live="polite">${busy ? busy[2] : ok ? connWhen({ provider, ...c }, d) : c.error ? esc(c.error) : ''}</p>
    ${body}
    <div class="rs-row">${btns}</div>
  </div>`;
}
/** Wire the buttons from connectionBlock. */
export function wireConnections(root, { store, toast }) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-conn], [data-verify]'); if (!b || b.getAttribute('aria-disabled') === 'true') return;   // still connecting: focus stays on the button
    const d = store.get();
    if (b.dataset.verify === 'yes') { store.ACTIONS.verifyChannel(true); toast('Channel confirmed.', { kind: 'ok' }); return; }
    if (b.dataset.verify === 'no') { disconnect(store, 'youtube'); toast('Disconnected YouTube. Connect again and pick the right channel on Google\'s screen.'); return; }
    const p = b.dataset.p, act = b.dataset.conn, name = PROVIDER_NAME[p] || p;
    /* the toasts name the service too: with two cards on one step, "Testing the connection" alone did not say which */
    if (act === 'connect') { simulateConnect(store, p); toast(`Connecting to ${name} (demo: nothing leaves this browser)…`); }
    if (act === 'reconnect') { simulateConnect(store, p, { verb: 'reconnect' }); toast(`Reconnecting ${name} (demo)…`); }
    if (act === 'test') { simulateTest(store, p); toast(`Testing the ${name} connection (demo)…`); }
    if (act === 'disconnect') { disconnect(store, p); toast(`Disconnected ${name} (demo).`); }
  });
}

/** One plain line for the activity list when setup finishes ("finished again" after a restart). */
function finishSummary(store) {
  const d = store.get(), missing = new Set(missingFields(store, d).map(f => f.k));
  const answered = SETUP_FIELDS.filter(f => !missing.has(f.k) && fieldValue(d.profile, f.k)).length;   // a skipped question is not an answer
  const c = (k) => PROVIDER_NAME[k] + ' ' + connWords(d.connections[k]?.status)[0].toLowerCase();
  return `Setup finished${finishedBefore(d) ? ' again' : ''}: ${answered} of ${SETUP_FIELDS.length} answers, ${c('youtube')}, ${c('tiktok')}, ${c('elevenlabs')}`;
}
/* R22: a restarted setup is not the first one. After Restart setup the welcome said the answers were "filled in for the made-up
 * channel" (they are the owner's own by then) and Finish said "Welcome to your workspace" as if for the first time
 * (finishedBefore, richard.js, tells the two apart). */
/* the owner's own changes to the answers: the answers RICHARD changed for them count too, as each was confirmed */
const ownChanges = (d) => d.audit.some(e => e.action === 'profile.update' && e.actor !== 'system');
/** The demo line on the welcome, after its Demo chip (so it no longer reads "Demo Demo workspace"), true for where this workspace is: the made-up channel's answers as they came, some of them
 *  changed by the owner, or (setup finished before) the owner's own answers. */
function demoAnswersWords(d) {
  if (finishedBefore(d)) return 'Your answers from when you finished setup before are kept, in this browser only. Nothing leaves it.';
  if (ownChanges(d)) return 'Some answers came filled in for the made-up channel; the ones you changed are yours. Nothing leaves this browser.';
  return 'Some answers are filled in for the made-up channel. Nothing leaves this browser.';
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

/** What each connection is for, under it in the setup summary. Plain and true for the demo. */
const CONN_USE = {
  youtube: 'Overview and Publishing show which channel your Shorts go to. In the demo, connecting only pretends.',
  tiktok: `Tubeline would post only the videos you approve to TikTok, and read your public numbers. ${TIKTOK_APP_RULE} So for a public account, posting from your phone is how others see it, and that works without connecting. In the demo, connecting only pretends.`,
  elevenlabs: 'Real narration would use it. In the demo, Studio reads takes aloud with this browser\'s own voice (Settings, Voice), so nothing waits on it. Connecting here only pretends.'
};
/** The connections on a connect step: {all, pending}. pending = not working yet; blocked = YouTube connected but its channel not confirmed (demo). */
function connState(d, step) {
  const all = STEP_PROVIDERS(step).map(k => {
    const c = d.connections[k] || { status: CONN.NONE }, ok = c.status === CONN.OK;
    return { k, ok, blocked: k === 'youtube' && ok && !ytVerified(d) && d.mode === MODE.DEMO };
  });
  return { all, pending: all.filter(x => !x.ok || x.blocked) };
}

/* ---------- the view ---------- */
function stepFromRoute(d, params) {
  const k = params[0];
  if (FIELD[k]) return { step: FIELD[k].i + 1, editing: true };
  if (k === 'youtube' || k === 'tiktok') return { step: YT, editing: true };
  if (k === 'elevenlabs') return { step: EL, editing: true };
  return { step: d.setup.done ? SUM : d.setup.step, editing: false };
}

function render(el, ctx, fresh = true) {
  const { store, params, query, go, toast } = ctx, d = store.get(), A = store.ACTIONS;
  const { step, editing } = stepFromRoute(d, params);
  const p = d.profile, f = step >= 1 && step <= N ? SETUP_FIELDS[step - 1] : null;
  let body = '', actions = '';
  /* The step counter and bar are for going through setup. Once it is finished, or while one answer is being changed (from the
   * summary, Settings or RICHARD), there is no "Question 6 of 10" or "Last step" to be at: the header says what is happening. */
  const progress = d.setup.done && !editing
    ? html`<div class="rs-progress"><p class="rs-step" id="rs-step"><span class="chip chip-ok"><i aria-hidden="true"></i>Setup finished</span> <span>Change any answer here or in Settings.</span></p></div>`
    : editing
    ? html`<div class="rs-progress"><p class="rs-step" id="rs-step">${f ? 'Changing one answer' : 'Changing a connection'} <span>· ${d.setup.done ? 'setup is finished' : 'then back where you were'}</span></p></div>`
    : html`<div class="rs-progress">
      <p class="rs-step" id="rs-step">${stepWords(step)}</p>
      <div class="rs-bar" role="progressbar" aria-labelledby="rs-step" aria-valuemin="1" aria-valuemax="${TOTAL}" aria-valuenow="${step + 1}" aria-valuetext="${stepWords(step)}"><i style="width:${Math.round((step + 1) / TOTAL * 100)}%"></i></div>
    </div>`;

  if (step === 0) {
    /* Back at the welcome after setup started (Restart setup, or Back from question 1): the answers are kept, so offer both
     * ways the words promise: go through every question again, or go straight to the check of all answers. */
    const resumeAt = d.setup.startedAt && !d.setup.done;
    const gaps = resumeAt ? new Set(missingFields(store, d).map(m => m.k)) : new Set(), firstGap = SETUP_FIELDS.findIndex(x => gaps.has(x.k));
    body = html`<h1 tabindex="-1">${resumeAt ? `Welcome back${p.name ? ', ' + p.name : ''}` : 'Hi, I am RICHARD'}</h1>
      <p class="rs-lede">${resumeAt ? `Your answers are saved. Go through the questions again one at a time, or go straight to the check of all your answers and change only what you want.${firstGap >= 0 ? ` The first question without an answer is “${SETUP_FIELDS[firstGap].label}”.` : ''}` : 'I will set up your workspace with you: one question at a time, about five minutes. You can skip anything and change every answer later.'}</p>
      <ul class="rs-facts"><li>First, ${N} short questions about your channel</li><li>Then connect ${whereWords(d)} and ElevenLabs for narration, or skip any of them for now</li><li>Then a quick check of your answers and what each one does, and you are done</li></ul>
      <p class="rs-small" data-scope>${scopeNote(d)}</p>
      ${raw(firstGap > 0 ? `<p><button type="button" class="btn btn-ghost rs-sm" data-jump="${firstGap + 1}">Go to “${esc(SETUP_FIELDS[firstGap].label)}”</button></p>` : '')}
      ${raw(d.mode === MODE.DEMO ? `<p class="rs-small"><span class="chip chip-demo"><i aria-hidden="true"></i>Demo</span> ${demoAnswersWords(d)}</p>` : '')}`;
    /* two buttons, short enough to share one row in the phone's sticky bar */
    actions = resumeAt
      ? `<button type="button" class="btn btn-ghost" data-jump="${SUM}">Check all answers</button><button type="button" class="btn btn-primary" data-next>Go through again</button>`
      : `<button type="button" class="btn btn-primary" data-next>Start</button>`;
  } else if (f) {
    body = html`<h1 tabindex="-1">${f.label}</h1>
      <p class="rs-why"><span class="rs-av rs-av-sm" aria-hidden="true">R</span><span><strong>Why I ask:</strong> ${whyFor(f.k)}</span></p>
      <p class="rs-msg rs-draft" data-draft-note role="status" hidden></p>
      <form class="rs-form rs-field" id="rs-field" novalidate>${raw(fieldInputs(f.k, p, { inSetup: !editing }))}<p class="rs-err" id="rs-err" role="alert"></p></form>`;
    actions = `<button type="button" class="btn btn-ghost" data-back>${editing ? 'Cancel' : 'Back'}</button>
      ${editing ? '' : '<button type="button" class="btn btn-ghost" data-skip>Skip</button>'}
      <button type="button" class="btn btn-primary" data-next>${editing ? 'Save' : 'Continue'}</button>`;
  } else if (step === YT || step === EL) {
    const st = connState(d, step), names = (list) => list.map(x => x.blocked ? 'confirming YouTube' : PROVIDER_NAME[x.k]).join(' and ');
    /* a place the owner did not pick in question 4 can be skipped: say so, quoting the answer as Settings shows it */
    const notPicked = (k) => d.profile.platforms.includes(k) ? '' : `<p class="rs-msg">Your answer to “${esc(FIELD.format.label)}” is “${esc(fieldValue(p, 'format'))}”, so ${PROVIDER_NAME[k]} is not needed${d.connections[k]?.status === CONN.OK ? ': you can leave it as it is' : ' and you can skip it'}.</p>`;
    body = step === YT ? html`<h1 tabindex="-1">Connect where you post</h1>
      <p class="rs-lede">One connection for each place your videos go. Connect either one, both, or skip for now.</p>
      <section class="rs-connsec" aria-labelledby="rs-yt-h"><h2 id="rs-yt-h">YouTube</h2>
      <p>Once this is switched on, Tubeline needs two permissions, and Google shows them on its own screen before you agree:</p>
      <ul class="rs-facts"><li><strong>See your channel's numbers</strong>: views, watch time and uploads, so Live can show how your Shorts do.</li>
      <li><strong>Upload videos</strong>: only Shorts you approve, private unless you choose otherwise.</li></ul>
      <p class="rs-small">Your Google password never reaches Tubeline. You can remove access any time in Settings or in your Google account.</p>
      ${raw(notPicked('youtube'))}${raw(connectionBlock(d, 'youtube', { inSetup: true }))}</section>
      <section class="rs-connsec" aria-labelledby="rs-tt-h"><h2 id="rs-tt-h" tabindex="-1">TikTok</h2>
      <p>Once this is switched on, Tubeline would post the videos you approve and read your public numbers.</p>
      <ul class="rs-facts"><li><strong>Post</strong>: only videos you approve. ${TIKTOK_APP_RULE} So for a public account, posting from your phone is how others see it, and that works without connecting.</li>
      <li><strong>Read your public numbers</strong>, so Live can show how your videos do on TikTok.</li></ul>
      <p class="rs-small">In the demo this is a demo connection: no TikTok account is touched. What TikTok allows for your account, such as the longest video, is read from TikTok once it is really connected; the demo does not check it.</p>
      ${raw(notPicked('tiktok'))}${raw(connectionBlock(d, 'tiktok', { inSetup: true }))}</section>`
      : html`<h1 tabindex="-1">Connect ElevenLabs for narration</h1>
      <p class="rs-lede">Once switched on, ElevenLabs would read your scripts aloud in a voice you pick.</p>
      <ul class="rs-facts"><li><strong>Your key is kept on your own computer (or Tubeline's private server), never in this page</strong>, and never shown again after you add it.</li>
      <li>Only the script of a video you send to narration would go to ElevenLabs, and the cost is compared with your budget answers first. In the demo nothing is sent.</li>
      <li>In the demo, takes are read aloud by this device's own voice, chosen in Settings, Voice. It is free, stays on this device and is not ElevenLabs, so nothing waits on this connection.</li></ul>
      ${raw(connectionBlock(d, 'elevenlabs', { inSetup: true }))}`;
    /* Skip is always there until everything on the step works: it marks what is not connected as skipped.
     * Confirming the channel is only needed once the owner has connected one. Continue appears only when everything works. */
    const skipLabel = !st.pending.length ? '' : st.pending.length === st.all.length ? (st.all.length > 1 ? 'Skip both for now' : 'Skip for now') : 'Continue without ' + names(st.pending);
    actions = `<button type="button" class="btn btn-ghost" data-back>${editing ? 'Done' : 'Back'}</button>
      ${editing || !skipLabel ? '' : `<button type="button" class="btn btn-ghost" data-skip>${esc(skipLabel)}</button>`}
      ${editing || skipLabel ? '' : '<button type="button" class="btn btn-primary" data-next>Continue</button>'}`;
    const off = st.pending.filter(x => !x.blocked);
    if (!editing && st.pending.some(x => x.blocked)) actions += '<p class="rs-small rs-full">Confirm the YouTube channel above, or carry on without it for now. Nothing uploads until it is confirmed.</p>';
    if (!editing && off.length) actions += `<p class="rs-small rs-full">Skipping keeps going: drafts still work, and anything that needs ${names(off)} will tell you.</p>`;
  } else {
    const missing = new Set(missingFields(store, d).map(x => x.k));
    /* R27: a question of two parts with one part saved shows that part ("Main goal skipped · 2 a week"): "Skipped" alone hid
     * the uploads a week that the editor has picked and Overview uses. answerHtml (richard.js) is the rule for Settings too. */
    const rows = SETUP_FIELDS.map(x => `<li class="rs-sum-row"><div><h3>${esc(x.label)}</h3><p class="rs-val">${answerHtml(d, x.k, missing)}</p>${usedInHtml(x.k)}</div><a class="btn btn-ghost rs-sm" href="#/setup/${x.k}?from=%23%2Fsetup" aria-label="Edit ${esc(x.label)}">Edit</a></li>`).join('');
    /* R35: a confirmed YouTube channel says by whom, as Settings and Publishing do (shell.js confirmedChannelWords) */
    const conn = ['youtube', 'tiktok', 'elevenlabs'].map(k => { const c = d.connections[k] || { status: CONN.NONE, account: '' }, [w, kind] = connWords(c.status); return `<li class="rs-sum-row"><div><h3>${PROVIDER_NAME[k]}</h3><p class="rs-val"><span class="chip chip-${kind}"><i aria-hidden="true"></i>${esc(w)}</span> ${esc(k === 'youtube' && c.status === CONN.OK && ytVerified(d) ? confirmedChannelWords(d) : c.account)}${c.status === CONN.OK && notUsedWords(p, k) ? ' · ' + esc(notUsedWords(p, k)) : ''}${k === 'youtube' && c.status === CONN.OK && !ytVerified(d) ? ' · <strong>channel not confirmed yet</strong>: nothing uploads until you confirm it' : ''}</p><p class="rs-used">${esc(CONN_USE[k])}</p></div><a class="btn btn-ghost rs-sm" href="#/setup/${k}?from=%23%2Fsetup" aria-label="Change the ${PROVIDER_NAME[k]} connection">Change</a></li>`; }).join('');
    body = html`<h1 tabindex="-1">${d.setup.done ? 'Your setup' : 'Check your answers'}</h1>
      <p class="rs-lede">${d.setup.done ? 'Under each answer: what it does in the workspace today, or that it is only saved for later. Edit changes one answer and brings you back here; Settings has the same answers.'
        : 'Under each answer: what it does in the workspace today, or that it is only saved for later. Edit anything now, or later in Settings.'}</p>
      <ul class="rs-sum">${raw(rows)}</ul><h2 class="rs-sub">Connections</h2><ul class="rs-sum">${raw(conn)}</ul>`;
    actions = d.setup.done ? `<a class="btn btn-primary" href="#/overview">Go to Overview</a>`
      : `<button type="button" class="btn btn-ghost" data-back>Back</button><button type="button" class="btn btn-primary" data-finish>Finish setup</button>`;
  }

  /* First screen after a reload or sign-in: say where we picked up. Only there: once the owner moves to another step (or
   * edits one answer), the marker is cleared, so a later visit to that question (a restart, Back) never says "welcome back". */
  if (resumedAt === null) resumedAt = !editing && !d.setup.done && step > 0 ? step : -1;
  else if (resumedAt !== -1 && (resumedAt !== step || editing || d.setup.done)) resumedAt = -1;
  const welcomeBack = resumedAt === step && !editing ? `<p class="rs-msg rs-resume" role="status"><span class="rs-av rs-av-sm" aria-hidden="true">R</span><span>Welcome back${p.name ? ', ' + esc(p.name) : ''}, picking up at <strong>${esc(STEP_NAMES[step])}</strong>. Your earlier answers are saved.</span></p>` : '';
  /* Setup hides the phone tab bar (app.css .shell.is-setup), so the space kept for it is zero here: the sticky Back / Skip /
   * Continue bar sits at the bottom edge (above the home indicator) instead of floating a tab bar's height above it. */
  el.innerHTML = html`<section class="page rs-page rs-setup" aria-labelledby="rs-h" style="--tab-h:env(safe-area-inset-bottom, 0px)">
    <div class="rs-setup-top">${raw(progress)}<button type="button" class="btn btn-ghost rs-sm rs-ask" data-ask>Ask RICHARD</button></div>
    ${raw(welcomeBack)}
    <div class="rs-q" id="rs-h">${raw(body)}</div>
    <div class="rs-actions">${raw(actions)}</div>
  </section>`;

  const sec = el.firstElementChild;                      // listeners live on the section, so re-renders never stack them
  /* R24: on phones the Back / Skip / Continue bar floats over the bottom of the page, and on the connection steps it is taller
   * than the space the page keeps clear for it. An option, answer box or Edit button that gets keyboard focus behind the bar
   * is moved up clear of it, whatever the bar's height, so nothing can be reached only by scrolling past it. */
  sec.addEventListener('focusin', (e) => {
    const bar = sec.querySelector('.rs-actions'), t = e.target;
    if (!bar || bar.contains(t) || getComputedStyle(bar).position !== 'sticky') return;
    const b = bar.getBoundingClientRect(), r = (t.closest('.rs-opt') || t).getBoundingClientRect();   // an option's whole box, not its small tick
    if (r.height && r.bottom > b.top - 8 && r.top < b.bottom) scrollBy(0, r.bottom - b.top + 16);
  });
  const form = $('#rs-field', sec); if (form) { wireField(form);
    /* Unsaved typing comes back after a reload or a trip to another step, and is kept as the owner types. */
    const base = snapVals(form), draft = liveDraft(store, f.k, base), note = $('[data-draft-note]', sec);
    if (draft) restoreForm(form, { vals: draft.vals });
    if (draft && (fresh || draftShownFor === f.k)) {
      draftShownFor = f.k; note.hidden = false;
      note.innerHTML = `<span>What you typed or picked here earlier was not saved as your answer yet, so it is back below. Press ${editing ? 'Save' : 'Continue'} to keep it.</span> <button type="button" class="btn btn-ghost rs-sm" data-discard>Discard it</button>`;
    } else if (fresh) draftShownFor = '';
    wireDraft(form, store, f.k, base);
    const clearErr = () => { const e = $('#rs-err', sec); if (e && e.textContent) { holdHeight(e); e.textContent = ''; } }; form.addEventListener('input', clearErr); form.addEventListener('change', clearErr); form.addEventListener('click', (e) => { if (e.target.closest('button')) clearErr(); }); form.addEventListener('submit', (e) => { e.preventDefault(); next(); });
    /* Enter continues from any one-line answer (forms with several fields do not submit on Enter by themselves). */
    form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('input:not([data-add])')) { e.preventDefault(); next(); } }); }
  wireConnections(sec, { store, toast });

  /* Editing one answer (from the summary, Settings or RICHARD) returns to where the owner came from. */
  const from = /^#\/[\w/?=&%.-]*$/.test(query.from || '') ? query.from : '';
  const dest = () => from || '#/setup';
  function next() {
    let changed = null;
    if (f) {
      const { patch, empty, error, focus, need } = readField(f.k, form);
      const say = (msg, where) => { $('#rs-err', sec).textContent = msg; focusIn(where || form); };
      /* no place to post ticked: the sentence is already under the boxes, so it is said again there instead of twice */
      if (error === PLATFORM_NEEDED && platformNote(form, { again: true })) { focusIn(focus || form); return; }
      if (error) return say(error, focus);
      /* Continue needs a whole answer on every question (Skip leaves it for later); Save, when changing one answer, keeps
       * whatever is picked, as Settings does */
      if (empty && !editing) return say(f.k === 'name' ? 'Type a name, or press Skip to come back to it later.'
        : f.k === 'boundaries' || f.k === 'availability' ? 'Tick at least one, or press Skip to come back to it later.' : 'Pick an answer, or press Skip to come back to it later.');
      if (need && !editing) return say(need.msg, need.focus);
      form.dataset.done = '1'; putDraft(store, f.k, null);
      /* only what really changed is saved and logged: pressing Continue on an answer as it was records nothing */
      changed = changedPart(patch, d.profile, f.k);
      if (changed) A.setProfile(changed, 'owner', profileDetail(changed, d.profile, 'Set'));
      A.setupAnswered(f.k);   // R49: answered now, so the check page no longer calls it skipped
    }
    if (editing) { toast(!f || changed ? (from ? 'Saved. Back where you were.' : 'Saved.') : (from ? 'No change to save. Back where you were.' : 'No change to save.'), { kind: changed ? 'ok' : undefined }); return go(dest()); }
    A.setupAdvance(Math.min(SUM, step + 1));
  }
  sec.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.matches('[data-ask]')) { document.dispatchEvent(new CustomEvent('richard:open', { detail: f ? f.k : step === YT || step === EL ? 'connections' : undefined })); return; }
    if (b.matches('[data-next]')) return next();
    if (b.matches('[data-jump]')) { const to = Number(b.dataset.jump); if (to >= 1 && to <= SUM) A.setupAdvance(to); return; }
    if (b.matches('[data-discard]')) { form.dataset.done = '1'; putDraft(store, f.k, null); draftShownFor = ''; render(el, ctx, false); focusIn($('#rs-field', el)); toast('Discarded. The saved answer is back.'); return; }
    if (b.matches('[data-back]')) { if (editing) { if (f) { form.dataset.done = '1'; putDraft(store, f.k, null); } return go(dest()); } return A.setupAdvance(Math.max(0, step - 1)); }
    if (b.matches('[data-skip]')) {
      if (f) {
        form.dataset.done = '1'; putDraft(store, f.k, null);
        A.setupAdvance(Math.min(SUM, step + 1), { skipped: f.k });
        toast(`Skipped “${f.label}”. You can come back to it any time.`); return;
      }
      /* a connected YouTube channel that is not confirmed yet stays connected (uploads wait); anything not connected is marked skipped */
      const pend = connState(store.get(), step).pending, off = pend.filter(x => !x.blocked), unconfirmed = pend.some(x => x.blocked);
      for (const x of off) { clearTimeout(timers[x.k]); A.setConnection(x.k, { status: CONN.SKIPPED }); }
      pend.forEach((x, i) => A.setupAdvance(i === pend.length - 1 ? Math.min(SUM, step + 1) : step, { skipped: x.k }));
      if (!pend.length) A.setupAdvance(Math.min(SUM, step + 1));
      const said = off.length ? `Skipped ${off.map(x => PROVIDER_NAME[x.k]).join(' and ')}. You can come back to ${off.length > 1 ? 'them' : 'it'} any time.` : '';
      toast([unconfirmed ? 'Skipped confirming the YouTube channel. Nothing uploads until you confirm it in Settings.' : '', said].filter(Boolean).join(' '));
      return;
    }
    if (b.matches('[data-finish]')) {
      const again = finishedBefore(store.get());   // read before this finish is recorded
      A.setupFinish(finishSummary(store)); A.setUi({ setupFinishedAt: new Date().toISOString() });
      toast(again ? 'Setup finished again. Your answers are saved, and Settings has them too.' : 'Setup finished. Welcome to your workspace.', { kind: 'ok' }); go('#/overview');
    }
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

let lastStepKey = '', resumedAt = null, cameFrom = '';
export default {
  title: 'Setup',
  /* A full render (route change, or the router running twice on first load) builds a new page, so focus is always placed again. */
  render(el, ctx) { wireEnter(); lastStepKey = ''; render(el, ctx); focusQ(el, ctx); },
  /* R24: the setup address being left, when the next page is setup too. Back on the summary after Save, Cancel or Done on
   * one answer (or the browser's Back), focus and scroll go to that answer's card, not to the top of a long summary. */
  destroy() { cameFrom = /^#\/setup/.test(location.hash) ? lastStepKey.slice(0, lastStepKey.lastIndexOf(':')) : ''; },
  update(el, ctx, why) {
    if (why === 'ui' && draftWrite) return;              // the owner's own typing being kept as a draft: nothing to repaint
    if (why === 'ui' || why === 'audit' || why === 'connection' || why === 'setup' || why === 'profile' || why === 'load') {
      const active = document.activeElement, key = active?.dataset?.conn || active?.dataset?.verify ? (active.dataset.conn || 'verify') : '';
      const prov = active?.dataset?.p || active?.closest?.('.rs-conn')?.dataset.provider || '';
      const hadFocus = el.contains(active);
      /* a link on the page (a summary card's Edit, or Go to Overview) keeps focus through a repaint, so a save elsewhere or the
       * saved-status light does not throw the owner back to the heading at the top */
      const link = hadFocus && active.matches?.('a[href]') ? active.getAttribute('href') : '';
      const before = location.hash + ':' + ctx.store.get().setup.step === lastStepKey ? snapForm(el) : null;
      render(el, ctx, !before); focusQ(el, ctx);
      if (before && location.hash + ':' + ctx.store.get().setup.step === lastStepKey) restoreForm(el.querySelector('#rs-field'), before);
      if (hadFocus && !key && (document.activeElement === document.body || !el.contains(document.activeElement))) ((link && [...el.querySelectorAll('a[href]')].find(a => a.getAttribute('href') === link)) || el.querySelector('.rs-field input:checked, .rs-field input') || el.querySelector('.rs-q h1'))?.focus({ preventScroll: true });
      /* keep focus in the same connection: with YouTube and TikTok on one step, the first button on the page may be the other one */
      const box = prov && el.querySelector(`.rs-conn[data-provider="${prov}"]`);
      if (key) ((key === 'verify' && el.querySelector('[data-next]:not([disabled])')) || box?.querySelector(`[data-conn="${key}"]`) || box?.querySelector('[data-conn], [data-verify]') || el.querySelector(`[data-conn="${key}"]`) || el.querySelector('[data-conn], [data-verify], [data-next]:not([disabled]), [data-skip]'))?.focus();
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
  /* let the field wiring follow the restored picks (subtopics follow the niche), then put the ticks back */
  f.querySelectorAll('fieldset[data-g="niche"] input:checked').forEach(i => { const ev = new Event('change', { bubbles: true }); ev.tlQuiet = true; i.dispatchEvent(ev); });
  put();
  f.querySelectorAll('fieldset.rs-choice').forEach(fs => { const box = fs.querySelector('.rs-other'); if (box) box.hidden = !fs.querySelector(`input[value="${OTHER}"]:checked`); });
  syncTicks(f);   // R44: every box looks as it is after the picks are put back
  lengthNote(f);   // the length figures follow the restored pick
  if (!s.active) return;
  const t = [...f.querySelectorAll('input')].find(i => inKey(i) === s.active); if (!t) return;
  t.focus({ preventScroll: true }); if (s.sel) try { t.setSelectionRange(s.sel[0], s.sel[1]); } catch {}
}
function focusQ(el, ctx) {
  const d = ctx.store.get(), k = location.hash + ':' + d.setup.step;
  if (k === lastStepKey) return; lastStepKey = k;
  /* A new step opens at its top with the question heading focused (screen readers read it; Enter on it continues).
   * Two frames: the router restores its own scroll position after the first one. */
  /* Back on the summary from changing one answer: that answer's card instead, its Edit (or Change) focused, in the middle of
   * the screen, clear of the phone's floating button bar. */
  const m = /^#\/setup\/(\w+)/.exec(cameFrom); cameFrom = '';
  const card = () => m && el.querySelector('.rs-sum') ? [...el.querySelectorAll('.rs-sum a[href]')].find(a => a.getAttribute('href').startsWith(`#/setup/${m[1]}?`)) : null;
  const go = () => {
    if (location.hash + ':' + ctx.store.get().setup.step !== k) return;
    const a = card(); if (a) { a.focus({ preventScroll: true }); a.closest('li')?.scrollIntoView({ block: 'center' }); return; }
    /* "Change the TikTok connection" opens the step both places share: it starts at TikTok's part, not at YouTube's */
    const tt = /^#\/setup\/tiktok\b/.test(location.hash) && el.querySelector('#rs-tt-h');
    if (tt) { tt.focus({ preventScroll: true }); tt.scrollIntoView({ block: 'start' }); return; }
    const h = el.querySelector('.rs-q h1'); scrollTo(0, 0); h?.focus({ preventScroll: true });
  };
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
  const base = snapVals(tmp);
  return !oldShape(x.vals, base) && JSON.stringify(base) !== JSON.stringify(x.vals);
}
/* a draft kept from an older version of the question (for example the long-video format question) shares no input with it: not a draft */
const oldShape = (vals, base) => { const keys = new Set(base.map(([key]) => key)); return !vals.some(([key]) => keys.has(key)); };
/** The draft for k, or null; a draft that already matches the saved answer is dropped. */
export function liveDraft(store, k, base) {
  const x = getDraft(store.get(), k); if (!x) return null;
  if (JSON.stringify(x.vals) === JSON.stringify(base) || oldShape(x.vals, base)) { putDraft(store, k, null); return null; }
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
