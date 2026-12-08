/* Settings (#/settings, #/settings/answers, #/settings/answer/<question>, #/settings/connections, #/settings/voice,
 * #/settings/learning (also /learned), #/settings/workspace). Builder B, Wave 3 parts builder E.
 * Edit every setup answer with the same inputs as setup, manage connections, choose the demo narration voice, see and reset
 * what RICHARD learned from feedback, reset the demo, sign out.
 */
import { html, raw, esc, dialog, $, when, demoBadge } from '../ui.js';
import { SETUP_FIELDS, MODE } from '../contracts.js';
import { learnedPreferences, suggestFirst, goodVoices } from '../production-demo.js';
import { fieldValue, profileDetail, missingFields, whyFor, finishedBefore } from '../richard.js';
import { connWhen } from '../shell.js';
import { fieldInputs, wireField, readField, focusIn, connectionBlock, wireConnections, usedInHtml, hasRealDraft, liveDraft, putDraft, wireDraft, snapVals, restoreForm, isDraftWrite, changedPart } from './setup.js';

let editing = '';            // the field being edited inline, kept across store repaints
/* R29: a deep link's scroll waits for the router's own frame (an animation frame). In a tab that is not being drawn that frame
 * only comes much later, so a press of Edit (or any click or key) in between was followed by the late scroll to the linked
 * section ("Connections showed instead" of the opened form). Any press or key in the page cancels a scroll still waiting. */
let deepSeq = 0;
/* Deep links: #/settings/<section> lands on that section's heading. #/settings/answer/<question key> opens that answer's
 * editor at once (R27: Studio's "Change your length answer" opened Settings with the row in view but closed, so the owner had
 * to press Edit as well), with the answer's first choice focused; #/settings/answer/<question key>/<part> focuses one part of
 * a two-part answer instead (format/length or format/where, budget/month, goals/uploads; or a part's own key). */
const SECTION = { answers: 'answers', answer: 'answers', connections: 'connections', voice: 'voice', learning: 'learning', learned: 'learning', workspace: 'workspace' };
const PART = { length: 'lengthSec', where: 'platforms', platforms: 'platforms', lengthSec: 'lengthSec', month: 'budgetPerMonth', video: 'budgetPerVideo',
  budgetPerMonth: 'budgetPerMonth', budgetPerVideo: 'budgetPerVideo', uploads: 'cadencePerWeek', cadencePerWeek: 'cadencePerWeek', goal: 'goal', language: 'language', audience: 'audience', tone: 'tone' };
/** The answer a deep link opens ('' for none): #/settings/answer/<question key>. */
const deepAnswer = (params) => params?.[0] === 'answer' && SETUP_FIELDS.some(f => f.k === params[1]) ? params[1] : '';
/** Once the answer a deep link opened is saved or closed, the address goes back to "Your answers" (no new history entry), so
 *  a reload does not open the editor again. */
const leaveDeep = (k) => { if (/^#\/settings\/answer\/([^/?#]+)/.exec(location.hash)?.[1] === k) history.replaceState(history.state, '', '#/settings/answers'); };
/** Keep the row being opened or closed at the same height on screen, so the page never jumps, then show the field's first
 *  choice (scrolled only as far as needed, clear of the phone tab bar) and put focus on it without another scroll. */
function keepPlace(el, k, before, focusEl) {
  const row = el.querySelector(`form[data-field="${k}"]`)?.closest('li') || el.querySelector(`[data-k="edit-${k}"]`)?.closest('li');
  if (row && before != null) { const d = row.getBoundingClientRect().top - before; if (Math.abs(d) > 1) scrollBy(0, d); }
  if (!focusEl) return;
  focusEl.focus({ preventScroll: true });
  const bar = document.getElementById('tabbar'), barH = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().height : 0;
  const top = (document.getElementById('topbar')?.getBoundingClientRect().bottom || 0) + 8, bottom = innerHeight - barH - 8;
  /* closing (Save, Cancel): show the whole answer row with its Edit button when it fits, not just the button */
  const whole = focusEl.matches('[data-edit]') && row && row.getBoundingClientRect().height <= bottom - top;
  const box = (whole ? row : focusEl.closest('.rs-opt, .rs-other, label') || focusEl).getBoundingClientRect();
  if (box.bottom > bottom) scrollBy(0, Math.min(box.bottom - bottom, box.top - top));
  else if (box.top < top) scrollBy(0, box.top - top);
}
const firstChoice = (el) => $('form[data-field] .rs-other:not([hidden]) input', el) || $('form[data-field] input:checked', el) || $('form[data-field] input', el);
let fieldErr = null;         // {k, text}: why the last Save was refused, kept across repaints until the answer is saved or closed

/* ---------- Connections: what each one is for, in plain words, inside its card ---------- */
/* TikTok wording: docs/PROVIDERS.md section 4b (TikTok's own developer pages): apps TikTok has not reviewed can only post privately. */
const notPosting = (d, p) => d.profile.platforms.includes(p) ? '' : ` Your answer to “Where you post and how long” is “${esc(fieldValue(d.profile, 'format'))}”, so it is not needed.`;
const CONN_FOR = {
  youtube: (d) => `<p class="rs-small rs-conn-use"><strong>What Tubeline would do with it:</strong> upload only the Shorts you approve, private unless you choose otherwise, and read your channel's numbers for Live.${notPosting(d, 'youtube')}</p>`,
  tiktok: (d) => `<p class="rs-small rs-conn-use"><strong>What Tubeline would do with it:</strong> post only the videos you approve, and read your public numbers for Live. TikTok keeps posts made by apps it has not reviewed private, visible only to you.${notPosting(d, 'tiktok')}${d.mode === MODE.DEMO ? ' In the demo nothing is posted and no numbers are read.' : ''}</p>`,
  elevenlabs: (d) => `<p class="rs-small rs-conn-use"><strong>What Tubeline would do with it:</strong> read your scripts aloud in a voice you pick, after you approve a paid test.${d.connections.elevenlabs?.status === 'connected' ? '' : ' Your key would be kept on your own computer (or Tubeline\'s private server), never in this page.'}${d.mode === MODE.DEMO ? ' In the demo, takes use this browser\'s own voice instead (see Voice below).' : ''}</p>`
};
/* R23: the YouTube and TikTok cards sit side by side with the same three buttons. Their names say which account each acts on
 * ("Test connection to YouTube", "Reconnect TikTok", "Disconnect YouTube"), so a screen reader never hears three bare "Test
 * connection" buttons. Each name starts with the words on the button. A button setup.js already names is left as it is. */
const CONN_NAMES = { youtube: 'YouTube', tiktok: 'TikTok', elevenlabs: 'ElevenLabs' };
const CONN_ACT = { test: (n) => `Test connection to ${n}`, reconnect: (n) => `Reconnect ${n}`, disconnect: (n) => `Disconnect ${n}` };
const nameConnButtons = (card) => card.replace(/<button\b([^>]*)>/g, (m, attrs) => {
  const act = (/\bdata-conn="(\w+)"/.exec(attrs) || [])[1], p = (/\bdata-p="(\w+)"/.exec(attrs) || [])[1];
  /* while a test or a connect runs, the card's button reads "Connecting…" with no name in it */
  const say = act === 'connect' && /\baria-busy="true"/.test(attrs) ? (n) => `Connecting to ${n}…` : CONN_ACT[act];
  return !say || !CONN_NAMES[p] || /\baria-label=/.test(attrs) ? m : `<button${attrs} aria-label="${esc(say(CONN_NAMES[p]))}">`;
});
/* R26: right after Test connection setup.js's status line read "Last working in under a minute · last tested in under a
 * minute": the same moment twice. Settings says it once (shell.js connWhen: "Last tested just now: it worked.") and keeps the
 * time current while the page stays open. Only the "Last working …" line of a connected card is swapped; a busy line
 * ("Testing the connection…") or a problem stays as setup.js wrote it. */
const WHEN_LINE = /(<p class="rs-small" aria-live="polite">)Last working [^<]*(<\/p>)/;
/** setup.js's connection card with the "what it is for" line put inside the card, above its buttons. */
function connCard(d, provider) {
  const card = nameConnButtons(connectionBlock(d, provider)).replace(WHEN_LINE, (m, a, b) => a + connWhen(d.connections[provider], d) + b), use = CONN_FOR[provider]?.(d) || '';
  const at = card.lastIndexOf('<div class="rs-row">');
  return at > 0 ? card.slice(0, at) + use + card.slice(at) : card + use;
}

/* ---------- Voice (Wave 3): the browser voice the demo reads takes with ---------- */
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
const SAMPLE = 'Hello. This is the voice Tubeline uses to read your demo takes aloud.';
const RATES = [[0.8, 'Slower (0.8×)'], [0.9, 'A little slower (0.9×)'], [1, 'Normal (1×)'], [1.1, 'A little faster (1.1×)'], [1.25, 'Faster (1.25×)']];
let speaking = false, sampleUtt = null;
const uiVoice = (d) => { const v = d.ui?.voice; return typeof v === 'string' ? { name: v, rate: 1 } : { name: typeof v?.name === 'string' ? v.name : '', rate: Number(v?.rate) > 0 ? Number(v.rate) : 1 }; };
const voicesNow = () => { try { return synth ? synth.getVoices() : []; } catch { return []; } };
const rateLabel = (r) => (RATES.find(([v]) => v === Number(r)) || [r, r + '×'])[1];
const voiceLabel = (v) => `${v.name} (${v.lang || 'language not given'})${v.default ? ' · this device\'s default' : ''}`;
const takeVoiceWords = (t) => `${t.voice?.name || 'this device\'s default voice'} at ${rateLabel(t.voice?.rate || 1).toLowerCase()}`;
/** Takes whose voice differs from the one chosen here (browser voice only; an ElevenLabs take is left alone). */
function takesToMatch(d, want) {
  const out = [];
  for (const v of d.videos) for (const t of v.variants || []) if ((t.voice?.provider || 'browser') === 'browser' && ((t.voice?.name || '') !== want.name || Number(t.voice?.rate || 1) !== Number(want.rate))) out.push({ v, t });
  return out;
}
function voiceHtml(d) {
  const want = uiVoice(d), list = voicesNow();
  /* the example scripts are in English: offer natural English voices only (no novelty or effect voices). A voice saved
   * earlier that is not in this list stays selectable, labelled. */
  const en = goodVoices(list, 'en');
  const missing = want.name && list.length && !list.some(v => v.name === want.name);
  const hiddenSaved = want.name && !missing && !en.some(v => v.name === want.name) ? list.find(v => v.name === want.name) : null;
  const opt = (v) => `<option value="${esc(v.name)}"${v.name === want.name ? ' selected' : ''}>${esc(voiceLabel(v))}</option>`;
  const picker = !synth ? `<p class="rs-msg rs-warn">This browser cannot speak, so demo takes play with captions only. Everything else in Studio still works.</p>`
    : !list.length ? `<p class="rs-msg rs-warn" data-novoice>No built-in voice has loaded in this browser yet, so demo takes play with captions only. Some browsers load their voices a few seconds after the page opens; this list fills in by itself if they arrive.</p>`
    : `<form class="rs-form rs-voice-form" data-voice-form novalidate>
        <label for="rs-voice-name">Voice for demo narration</label>
        <select id="rs-voice-name" name="vname" data-k="voice-name">
          <option value=""${!want.name ? ' selected' : ''}>This device's default voice</option>
          ${missing ? `<option value="${esc(want.name)}" selected>${esc(want.name)} (saved, not on this device)</option>` : ''}
          ${hiddenSaved ? `<option value="${esc(hiddenSaved.name)}" selected>${esc(voiceLabel(hiddenSaved))} (saved earlier)</option>` : ''}
          ${en.length ? `<optgroup label="English voices">${en.map(opt).join('')}</optgroup>` : ''}
        </select>
        <p class="rs-small">${en.length} natural English ${en.length === 1 ? 'voice' : 'voices'} on this device. The example scripts are in English, so voices for other languages and novelty voices are left out.${missing ? ' The voice you saved is not on this device, so takes here use the default voice.' : ''}</p>
        <label for="rs-voice-rate">Speed</label>
        <select id="rs-voice-rate" name="vrate" data-k="voice-rate">${RATES.map(([v, l]) => `<option value="${v}"${Number(want.rate) === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
        <div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-sample data-k="sample" aria-describedby="rs-sample-line">${speaking ? 'Stop the sample' : 'Hear a sample'}</button>
          <span class="rs-small" id="rs-sample-line" style="margin:0">Says one sentence: “${esc(SAMPLE)}”</span></div>
        <p class="rs-small" data-sample-msg role="status"></p>
      </form>`;
  const match = takesToMatch(d, want);
  const takes = d.videos.flatMap(v => (v.variants || []).map(t => ({ v, t })));
  const takesNote = !takes.length ? '<p class="rs-small">New takes start with this voice and speed. Changes save as soon as you pick.</p>'
    : `<p class="rs-small">Changes save as soon as you pick. New takes start with this voice and speed. Takes already made keep the voice they were made with:</p>
      <ul class="rs-takevoices">${takes.map(({ v, t }) => `<li><a href="#/studio/${esc(v.id)}?take=${esc(t.id)}">Take ${esc(t.label)}</a> of “${esc(v.title)}”: ${esc(t.voice?.provider === 'elevenlabs' ? 'ElevenLabs voice ' + (t.voice.name || '') : takeVoiceWords(t))}</li>`).join('')}</ul>
      ${match.length ? `<div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-apply-voice data-k="apply-voice">Use this voice for ${match.length === 1 ? 'that take' : 'those ' + match.length + ' takes'} too</button></div>` : '<p class="rs-small">They all use this voice and speed.</p>'}`;
  const el11 = d.connections.elevenlabs, demo = d.mode === MODE.DEMO;
  return html`<div class="rs-conn rs-voice">
      <h3>Demo narration: a voice built into this browser</h3>
      <p class="rs-small">Free, made on this device, and nothing is recorded or sent anywhere. It is <strong>not ElevenLabs</strong>, and it is only for trying the demo: its quality does not show how real narration will sound.</p>
      ${raw(picker)}
      ${raw(takesNote)}
      <p class="rs-small">This is separate from your “Voice and tone” answer, which describes how scripts should sound and is saved for when RICHARD writes them.</p>
    </div>
    <div class="rs-conn rs-eleven">
      <h3>ElevenLabs, for real narration</h3>
      <p class="rs-small"><strong>${demo ? (el11.status === 'connected' ? 'Demo connection only: no real ElevenLabs account is used.' : 'Not connected in the demo.') : el11.status === 'connected' ? 'Connected.' : 'Not connected.'}</strong> ${demo ? 'Nothing is sent to ElevenLabs and nothing is charged.' : ''} Before the first paid test, Tubeline shows its cost and waits for your OK.</p>
      <ul class="rs-facts">
        <li>Use only voices you are allowed to use: ElevenLabs' own voices, or library voices whose terms allow your kind of video.</li>
        <li>Clone a voice only if it is your own voice, with your consent. ElevenLabs asks you to confirm this, and cloning needs a paid plan.</li>
        <li>The free plan is for non-commercial use and asks you to credit ElevenLabs. Pick a paid plan (Starter or higher) before any video that earns money.</li>
        <li>Your ElevenLabs key is kept on your own computer (or Tubeline's private server), never in this page.</li>
      </ul>
      <div class="rs-row"><a class="btn btn-ghost rs-sm" href="#/settings/connections">See the ElevenLabs connection</a></div>
    </div>`;
}
function speakSample(sec, d) {
  const msg = $('[data-sample-msg]', sec), btn = $('[data-sample]', sec);
  if (!synth) return;
  if (speaking) { synth.cancel(); speaking = false; if (btn) btn.textContent = 'Hear a sample'; return; }
  const form = $('[data-voice-form]', sec), name = form ? form.elements.vname.value : uiVoice(d).name, rate = Number(form?.elements.vrate.value) || uiVoice(d).rate;
  const v = voicesNow().find(x => x.name === name) || null;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(SAMPLE); sampleUtt = u;
  if (v) { try { u.voice = v; u.lang = v.lang; } catch { /* the browser would not take that voice: it uses its default */ } }
  u.rate = rate;
  const done = (text) => { if (sampleUtt !== u) return; speaking = false; const b = $('[data-sample]', document); if (b) b.textContent = 'Hear a sample'; const m = $('[data-sample-msg]', document); if (m) m.textContent = text || ''; };
  u.onend = () => done('');
  u.onerror = (e) => done(e.error === 'not-allowed' ? 'The browser held the voice back. Press Hear a sample again.' : e.error === 'interrupted' || e.error === 'canceled' ? '' : 'This voice could not speak on this device. Try another one.');
  speaking = true; if (btn) btn.textContent = 'Stop the sample'; if (msg) msg.textContent = `Playing: ${v ? v.name : 'this device\'s default voice'}, ${rateLabel(rate).toLowerCase()}.`;
  synth.speak(u);
}
function stopSample() { if (speaking && synth) synth.cancel(); speaking = false; sampleUtt = null; }

/* ---------- What RICHARD learned (Wave 3) ---------- */
const THUMB = { up: 'thumbs up', down: 'thumbs down', '': 'no thumbs' };
function learnedHtml(d) {
  const lp = learnedPreferences(d), since = lp.since;
  const resetLine = since ? `<p class="rs-small">You reset this on ${esc(when(since, d))}. Feedback from before then is still on its takes, but no longer counts here.</p>` : '';
  if (!lp.count) return html`<div class="rs-conn rs-learned">
      <h3>${since ? 'Nothing learned since your reset' : 'Nothing learned yet'}</h3>
      <p class="rs-small">When you give a take thumbs up or down, tags (Hook, Pace, Visuals…) or a note in Studio, RICHARD counts it here, with the examples it came from.</p>
      ${raw(resetLine)}
      <div class="rs-row"><a class="btn btn-ghost rs-sm" href="#/studio">Open Studio</a></div>
    </div>`;
  const styleWord = (s) => s.score > 0 ? ['Liked', 'ok'] : s.score < 0 ? ['Not liked', 'bad'] : ['Mixed', 'idle'];
  const ex = d.videos.find(v => (v.variants || []).length && !['approved', 'scheduled', 'published'].includes(v.stage)) || d.videos.find(v => (v.variants || []).length);
  const sg = ex ? suggestFirst(ex, d) : null, sgTake = sg?.takeId && ex.variants.find(t => t.id === sg.takeId);
  return html`<div class="rs-conn rs-learned">
      <h3>From ${lp.count} ${lp.count === 1 ? 'piece' : 'pieces'} of feedback${since ? ' since your reset' : ''}</h3>
      <p class="rs-small">${lp.up} thumbs up, ${lp.down} thumbs down${lp.count - lp.up - lp.down ? `, ${lp.count - lp.up - lp.down} with only tags or a note` : ''}.${lp.requests ? ` Not counted: ${lp.requests} change ${lp.requests === 1 ? 'request' : 'requests'}. They ask for an edit to a take, so they are not a like or a dislike.` : ''}</p>
      ${raw(lp.styles.length ? html`<h4 class="rs-h4">Traits of the takes you rated</h4>
        <ul class="rs-learn-list">${lp.styles.map(s => { const [w, k] = styleWord(s); return raw(html`<li><span class="rs-learn-k">${s.tag}</span><span class="chip chip-${k}"><i aria-hidden="true"></i>${w}</span><span class="rs-small" style="margin:0">${s.up} up, ${s.down} down</span></li>`); })}</ul>
        <p class="rs-small">A trait is part of how a take was made, for example its structure. A take with thumbs up counts for each of its traits.</p>` : '<p class="rs-small">None of your feedback has thumbs yet, so no trait is liked or disliked.</p>')}
      ${raw(lp.tags.length ? html`<h4 class="rs-h4">Tags you used</h4><ul class="rs-learn-list">${lp.tags.map(t => raw(html`<li><span class="rs-learn-k">${t.tag}</span><span class="rs-small" style="margin:0">${t.n} ${t.n === 1 ? 'time' : 'times'} (${t.up} with thumbs up, ${t.down} with thumbs down)</span></li>`))}</ul>` : '')}
      <h4 class="rs-h4">Where it came from</h4>
      <ul class="rs-learn-ex">${lp.examples.map(e => raw(html`<li><a href="#/studio/${e.videoId}?take=${e.variantId}">Take ${e.label}, version ${e.version}</a>${e.videoTitle ? ` of “${e.videoTitle}”` : ''}: ${THUMB[e.thumb] || 'no thumbs'}${e.tags.length ? ' · ' + e.tags.join(', ') : ''}${e.note ? ` · “${e.note.slice(0, 140)}${e.note.length > 140 ? '…' : ''}”` : ''}</li>`))}</ul>
      <h4 class="rs-h4">How it is used</h4>
      <p class="rs-small">Studio suggests which take to watch first: one you have not rated yet that shares a trait with takes you liked more often than not. It says why, and never suggests a take because of its own rating. It never approves a take and never changes one on its own: thumbs are a preference, and approving is a separate button.</p>
      ${raw(sg ? html`<p class="rs-small"><strong>Right now${ex ? ` for “${ex.title}”` : ''}:</strong> ${sgTake ? sg.reason : sg.reason + '.'}</p>` : '')}
      ${raw(resetLine)}
      <div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-reset-learning data-k="reset-learning">Reset what RICHARD learned</button></div>
    </div>`;
}

/* ---------- confirmations ----------
 * R24: ui.dialog now runs the chosen action the moment its button is pressed (on submit), exactly once, after the dialog is
 * closed and gone, so the R23 workaround here (its own submit handler) is gone. Cancel / Keep it only close it; Escape too. */
const confirmDialog = ({ title, body, actions = [] }) => dialog({ title, body, actions });

/* ---------- Reset demo data: a fresh start for the data AND for this tab ----------
 * Pages keep viewing state for this tab outside the workspace data: Studio's selected take, the player's "Picked up at 0:43"
 * places (sessionStorage tl-player-v1), scroll positions, and the production engine's timers. The fresh demo makes takes with
 * the same ids, so that state would wrongly carry over to them. So after the reset is saved, this tab's own session storage is
 * cleared (except the "you chose the demo" entry, so it stays in the demo) and the page loads again, like Leave the demo does.
 * The top bar then says the reset is done (shell.js, key tl-ws-note). */
const ENTRY_KEY = 'tl-ws-entry', NOTE_KEY = 'tl-ws-note';
async function freshDemo(store) {
  store.ACTIONS.resetDemo();
  await store.flush?.();
  const clear = () => { try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (k && k !== ENTRY_KEY) sessionStorage.removeItem(k); }
    sessionStorage.setItem(NOTE_KEY, 'Demo data reset: fresh made-up data, and setup starts again.');
  } catch { /* storage blocked: the reload still starts every page fresh */ } };
  clear(); addEventListener('pagehide', clear);   // again after pages that save their place as the page unloads (Research)
  history.replaceState(null, '', location.pathname + location.search + '#/setup');
  location.reload();
}

function render(el, ctx) {
  const { store, params, toast, go } = ctx, d = store.get(), A = store.ACTIONS, p = d.profile, demo = d.mode === MODE.DEMO;
  const missing = new Set(missingFields(store, d).map(f => f.k));
  const rows = SETUP_FIELDS.map(f => {
    const val = fieldValue(p, f.k);
    if (editing === f.k) return `<li class="rs-sum-row rs-editing"><form class="rs-form rs-field" data-field="${f.k}" aria-label="Edit ${esc(f.label)}" novalidate>
        <h3>${esc(f.label)}</h3><p class="rs-small">${esc(whyFor(f.k))}</p><p class="rs-msg rs-draft" data-draft-note role="status" hidden></p>${fieldInputs(f.k, p)}
        <p class="rs-msg rs-warn" id="rs-err-${f.k}" data-field-err role="alert"${fieldErr?.k === f.k ? '' : ' hidden'}>${fieldErr?.k === f.k ? esc(fieldErr.text) : ''}</p>
        <div class="rs-row"><button class="btn btn-primary rs-sm" type="submit" data-k="save">Save</button><button class="btn btn-ghost rs-sm" type="button" data-cancel data-k="cancel">Cancel</button></div></form></li>`;
    return `<li class="rs-sum-row"><div><h3>${esc(f.label)}</h3><p class="rs-val">${missing.has(f.k) || !val ? `<em>${d.setup.skipped.includes(f.k) ? 'Skipped' : 'Not answered'}</em>` : esc(val)}</p>${usedInHtml(f.k)}${hasRealDraft(d, f.k) ? '<p class="rs-small rs-draft-hint"><strong>Not saved yet:</strong> you started changing this answer. Press Edit to finish or discard it.</p>' : ''}</div>
      <button type="button" class="btn btn-ghost rs-sm" data-edit="${f.k}" data-k="edit-${f.k}" aria-label="Edit ${esc(f.label)}">Edit</button></li>`;
  }).join('');

  /* R17: the same page header as Research, Studio, Publishing and Live (grey eyebrow, h1 at the same place), so moving
   * between pages never jumps. css/richard.css gives Settings and Privacy the shared page frame inside the workspace. */
  const markup = html`<section class="page rs-page rs-settings" aria-labelledby="rs-settings-h">
    <div class="page-head"><div><div class="eyebrow">Settings</div><h1 id="rs-settings-h">Your workspace settings</h1>
      <p class="muted">${demo ? 'Demo workspace: everything here stays in this browser.' : 'Private beta: saved to your account.'} <a href="#/privacy">Privacy</a></p></div>${raw(demo ? demoBadge() : '')}</div>

    <nav class="rs-toc" aria-label="On this page"><a href="#/settings/answers">Your answers</a><a href="#/settings/connections">Connections</a><a href="#/settings/voice">Voice</a><a href="#/settings/learning">What RICHARD learned</a><a href="#/settings/workspace">Workspace</a></nav>

    <h2 id="rs-answers" tabindex="-1">Your answers</h2>
    <p class="rs-small">${d.setup.done ? 'Setup is finished.' : finishedBefore(d) ? 'You started setup again and have not finished it. Your answers below are kept and still used.' : 'Setup is not finished yet.'} <a href="#/setup">${d.setup.done ? 'See the setup summary' : 'Continue setup'}</a></p>
    <ul class="rs-sum">${raw(rows)}</ul>

    <h2 id="rs-connections" tabindex="-1">Connections</h2>
    ${raw(demo ? '<p class="rs-small">Demo: connecting only pretends. No account is touched and nothing leaves this browser.</p>' : '')}
    <div class="rs-conns">${raw(connCard(d, 'youtube'))}${raw(connCard(d, 'tiktok'))}${raw(connCard(d, 'elevenlabs'))}</div>

    <h2 id="rs-voice" tabindex="-1">Voice</h2>
    <div class="rs-conns rs-conns-1" data-voice-slot>${raw(voiceHtml(d))}</div>

    <h2 id="rs-learning" tabindex="-1">What RICHARD learned</h2>
    <p class="rs-small">What your feedback on takes has taught RICHARD so far, and how it is used.</p>
    ${raw(learnedHtml(d))}

    <h2 id="rs-workspace" tabindex="-1">Workspace</h2>
    <div class="rs-conns">
      ${raw(demo ? `<div class="rs-conn"><h3>Demo data</h3><p class="rs-small">Start over with the made-up channel. Your answers and changes in this browser are replaced.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-reset data-k="reset">Reset demo data</button><button type="button" class="btn btn-ghost rs-sm" data-leave data-k="leave">Leave the demo</button></div></div>`
        : `<div class="rs-conn"><h3>Account</h3><p class="rs-small" id="rs-acct">Signed in.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-signout data-k="signout">Sign out</button></div></div>`)}
      <div class="rs-conn"><h3>Setup</h3><p class="rs-small">Go through the questions again. Your answers are kept.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-restart data-k="restart">Restart setup</button></div></div>
      <div class="rs-conn"><h3>Privacy</h3><p class="rs-small">What Tubeline keeps, where, and how to delete it.</p><div class="rs-row"><a class="btn btn-ghost rs-sm" href="#/privacy">Read the privacy page</a></div></div>
    </div>
  </section>`;
  /* the production engine saves every few seconds while takes are made: leave the page alone when nothing on it changed,
   * so an open list or a half-typed answer is never rebuilt under the owner */
  if (ctx._painted && el._html === markup && el.firstElementChild) return;
  el._html = markup; el.innerHTML = markup;

  const sec = el.firstElementChild;
  const form = $('form[data-field]', sec);
  if (form) {
    wireField(form);
    /* Unsaved typing is kept as a draft (same store as setup), so a reload or a repaint never loses it. */
    const k0 = form.dataset.field, base = snapVals(form), draft = liveDraft(store, k0, base);
    if (draft) { restoreForm(form, { vals: draft.vals }); const n = $('[data-draft-note]', form); n.hidden = false;
      n.innerHTML = '<span>This shows the change you started earlier. It is not saved as your answer until you press Save.</span> <button type="button" class="btn btn-ghost rs-sm" data-discard data-k="discard">Discard it</button>'; }
    wireDraft(form, store, k0, base);
    form.addEventListener('submit', (e) => { e.preventDefault(); const k = form.dataset.field, { patch, error, focus } = readField(k, form);
      if (error) { fieldErr = { k, text: error }; const m = $('[data-field-err]', form); if (m) { m.textContent = error; m.hidden = false; } else toast(error, { kind: 'warn' });
        const g = focus && focus.matches?.('fieldset') ? focus : null; if (g) { g.setAttribute('aria-describedby', m?.id || ''); g.setAttribute('aria-invalid', 'true'); }
        focusIn(focus || form); return; }
      const before = form.closest('li')?.getBoundingClientRect().top;
      /* R19: one action, one verb. Saving an answer here logs it exactly as setup's summary does ('Set “Question” to “…”'), and,
       * as there, pressing Save on an answer as it was records nothing and says so */
      const p0 = store.get().profile, changed = changedPart(patch, p0, k);
      editing = ''; fieldErr = null; form.dataset.done = '1'; putDraft(store, k, null); leaveDeep(k);
      if (changed) { A.setProfile(changed, 'owner', profileDetail(changed, p0, 'Set')); toast('Saved.', { kind: 'ok' }); }
      else { render(el, { ...ctx, _painted: true }); toast('No change to save.'); }
      const back = () => { const b = $(`[data-k="edit-${k}"]`, el); if (b && document.activeElement !== b) keepPlace(el, k, before, b); };
      back(); requestAnimationFrame(back); });
  }
  wireConnections(sec, { store, toast });
  if (!demo) import('../auth.js').then(m => m.getAdapter()?.email()).then(e => { const n = $('#rs-acct', sec); if (e && n) n.textContent = 'Signed in as ' + e + '.'; }).catch(() => {});

  sec.addEventListener('keydown', () => { deepSeq++; });
  sec.addEventListener('click', async (e) => {
    deepSeq++;   // the owner acts: a deep-link scroll still waiting must not move the page after this
    const b = e.target.closest('button'); if (!b) return;
    /* repaints from here are not a new visit: _painted stops a deep link (#/settings/learning…) from scrolling the page away */
    const before = b.closest('li')?.getBoundingClientRect().top;
    if (b.dataset.edit) { const k = b.dataset.edit; editing = k; fieldErr = null; render(el, { ...ctx, _painted: true }); keepPlace(el, k, before, firstChoice(el)); return; }
    if (b.matches('[data-discard]')) { const k = editing; if (form) form.dataset.done = '1'; putDraft(store, k, null); render(el, { ...ctx, _painted: true }); keepPlace(el, k, before, firstChoice(el)); toast('Discarded. The saved answer is back.'); return; }
    if (b.matches('[data-cancel]')) { const k = editing; editing = ''; fieldErr = null; if (form) form.dataset.done = '1'; putDraft(store, k, null); leaveDeep(k); render(el, { ...ctx, _painted: true }); keepPlace(el, k, before, $(`[data-k="edit-${k}"]`, el)); return; }
    if (b.matches('[data-sample]')) { speakSample(sec, store.get()); return; }
    if (b.matches('[data-apply-voice]')) {
      const d0 = store.get(), want = uiVoice(d0), list = takesToMatch(d0, want), appr = list.filter(({ v, t }) => v.approvedVariantId === t.id);
      confirmDialog({ title: `Use this voice for ${list.length === 1 ? 'that take' : list.length + ' takes'}?`, body: html`<p>${want.name || "This device's default voice"}, ${rateLabel(want.rate).toLowerCase()}, for ${list.map(({ t }) => 'take ' + t.label).join(', ')}.</p>
          <p>Each take gets a new version. Only what depends on the voice is made again: narration, captions, the cut and the final checks. The script, pictures and title stay as they are.</p>
          ${raw(appr.length ? `<p><strong>Take ${esc(appr[0].t.label)} is approved.</strong> Changing it takes the approval back, so you can check the new version first.</p>` : '')}`,
        actions: [{ label: 'Cancel' }, { label: 'Use this voice', primary: true, run: () => { const d1 = store.get(), w = uiVoice(d1); let n = 0;
          for (const { v, t } of takesToMatch(d1, w)) if (A.setTakeVoice(v.id, t.id, { provider: 'browser', name: w.name, rate: w.rate })) n++;
          toast(n ? `${n === 1 ? 'Take' : n + ' takes'} updated. Narration and what depends on it are being made again in Studio.` : 'Nothing to change.', { kind: n ? 'ok' : 'info' });
          setTimeout(() => $('#rs-voice-name', el)?.focus({ preventScroll: true }), 0); } }] });   // the button is gone now: keep focus in the Voice section
      return;
    }
    if (b.matches('[data-reset-learning]')) {
      confirmDialog({ title: 'Reset what RICHARD learned?', body: '<p>RICHARD forgets the preferences it learned. Your feedback stays on each take, where you can still read and edit it; it just stops steering the “Watch first” suggestion.</p><p>Feedback you give or edit after this counts again. This does not change any take or any approval.</p>',
        actions: [{ label: 'Keep it' }, { label: 'Reset what RICHARD learned', primary: true, run: () => { A.resetLearning('owner'); toast('Reset. Earlier feedback no longer steers suggestions.', { kind: 'ok' }); $('#rs-learning', el)?.focus(); } }] });   // the panel is already repainted: focus its heading
      return;
    }
    if (b.matches('[data-reset]')) {
      confirmDialog({ title: 'Reset the demo data?', body: '<p>This replaces everything in the demo workspace in this browser with fresh made-up data. Your setup answers here are cleared too. It cannot be undone.</p>',
        actions: [{ label: 'Keep my demo' }, { label: 'Reset demo data', primary: true, run: () => freshDemo(store) }] });
      return;
    }
    if (b.matches('[data-leave]')) { (await import('../auth.js')).leaveDemo(); return; }
    if (b.matches('[data-signout]')) { b.disabled = true; b.textContent = 'Signing out…'; await store.flush?.(); (await import('../auth.js')).signOut(); return; }
    if (b.matches('[data-restart]')) {
      confirmDialog({ title: 'Restart setup?', body: '<p>Setup starts again from the first question. Your answers and connections are kept, so you can just press Continue on the ones you like.</p>',
        actions: [{ label: 'Cancel' }, { label: 'Restart setup', primary: true, run: () => { A.setupRestart('owner'); go('#/setup'); } }] });
    }
  });

  const vf = $('[data-voice-form]', sec);
  if (vf) vf.addEventListener('change', () => {
    const name = vf.elements.vname.value, rate = Number(vf.elements.vrate.value) || 1, cur0 = uiVoice(store.get());
    if (cur0.name === name && cur0.rate === rate) return;
    stopSample(); A.setUi({ voice: { name, rate } });
    toast(`Saved: ${name || "this device's default voice"}, ${rateLabel(rate).toLowerCase()}.`, { kind: 'ok' });
  });

  const sk = SECTION[params[0]];
  if (sk && !ctx._painted) {
    /* run just after the router has drawn the page and put it at its remembered place (shell.js does that in the same task);
     * looked up again then, because a repaint (voices arriving) may have replaced the elements. R29: a timer, not an animation
     * frame: in a tab that is not being drawn the frame came only with the next screenshot, so the scroll ran in the middle of
     * it (half the picture blank) or after the owner had pressed Edit. The router's own later restore leaves a page that was
     * scrolled since alone (app.js). */
    const q = deepAnswer(params), seq = ++deepSeq;
    setTimeout(() => {
      if (seq !== deepSeq || !el.isConnected) return;   // the owner pressed or typed something first: leave the page where it is
      /* R27: the answer's editor is open (view.render opened it): show the form from its heading and focus its first choice, or
       * the part the link names; only as far as needed to keep that choice clear of the top bar and the phone tab bar */
      const form = q && editing === q ? el.querySelector(`form[data-field="${q}"]`) : null;
      if (form) {
        const g = Object.hasOwn(PART, params[2] || '') ? form.querySelector(`fieldset[data-g="${PART[params[2]]}"]`) : null;
        const pick = (g && (g.querySelector('.rs-other:not([hidden]) input') || g.querySelector('input:checked') || g.querySelector('input'))) || firstChoice(el);
        form.closest('li')?.scrollIntoView({ block: 'start' }); keepPlace(el, q, null, pick || form);
        return;
      }
      const btn = q ? el.querySelector(`[data-k="edit-${q}"]`) : null, row = btn?.closest('li'), t = row || el.querySelector('#rs-' + sk); if (!t) return;
      t.scrollIntoView({ block: row ? 'center' : 'start' }); (btn || t).focus({ preventScroll: true });
    }, 0);
  }
}

let onVoices = null;
const view = {
  title: 'Settings',
  render(el, ctx) {
    /* a new visit: no answer open, except the one a deep link (#/settings/answer/<question>) asks to change (R27) */
    editing = deepAnswer(ctx.params); fieldErr = null; el._html = ''; render(el, ctx);
    /* voices often arrive a moment after the page opens: repaint the page when they do, keeping scroll and focus (an answer
     * being edited keeps its place) */
    if (synth && !onVoices) { onVoices = () => { if (el.isConnected) view.update(el, { ...ctx, doc: ctx.store.get() }, 'voices'); }; synth.addEventListener?.('voiceschanged', onVoices); }
  },
  destroy() { stopSample(); if (synth && onVoices) synth.removeEventListener?.('voiceschanged', onVoices); onVoices = null; },
  update(el, ctx, why) {
    if (why === 'audit' || (why === 'ui' && isDraftWrite())) return;
    const a = document.activeElement, g = a?.closest?.('fieldset[data-g]')?.dataset.g;
    const inForm = a && a.closest?.('form[data-field]') && a.tagName === 'INPUT' ? [a.dataset.other != null ? '[data-other="' + a.dataset.other + '"]' : g ? `fieldset[data-g="${g}"] input[value="${CSS.escape(a.value)}"]` : a.name && !/^rs-c-/.test(a.name) ? `[name="${CSS.escape(a.name)}"]` : '', a.value] : null;
    const k = el.contains(document.activeElement) ? document.activeElement.dataset?.k || (document.activeElement.dataset?.conn ? 'conn:' + document.activeElement.dataset.conn + ':' + document.activeElement.dataset.p : '') : '';
    const y = scrollY; render(el, { ...ctx, _painted: true }); scrollTo(0, y);
    if (inForm && inForm[0]) { const t = el.querySelector('form[data-field] ' + inForm[0]); if (t) { t.focus({ preventScroll: true }); return; } }
    if (!k) return;
    if (k.startsWith('conn:')) { const [, c, p] = k.split(':'); (el.querySelector(`[data-conn="${c}"][data-p="${p}"]`) || el.querySelector(`[data-provider="${p}"] button`))?.focus(); }
    else el.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
  }
};
export default view;
