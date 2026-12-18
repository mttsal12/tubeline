/* Settings (#/settings, #/settings/answers, #/settings/answer/<question>, #/settings/connections, #/settings/accounts, #/settings/voice,
 * #/settings/learning (also /learned), #/settings/workspace). Builder B, Wave 3 parts builder E.
 * Edit every setup answer with the same inputs as setup, manage connections, choose the demo narration voice, see and reset
 * what RICHARD learned from feedback, reset the demo, sign out.
 */
import { html, raw, esc, dialog, $, when, demoBadge, chip } from '../ui.js';
import { SETUP_FIELDS, MODE, normHandle, andList, aAn } from '../contracts.js';
import { learnedPreferences, suggestFirst, goodVoices } from '../production-demo.js';
import { fieldValue, profileDetail, missingFields, whyFor, finishedBefore, answerHtml, paceToday } from '../richard.js';
import { onlyHereWords, connWhen, unconfirmedWhy, ytConfirmed, automationState, AUTO_STOPPED, autoWaiting, pausedLeft, windowWords, hourWords, DAY_NAMES, zoneWords, relTime, cadenceOwn, TIKTOK_APP_RULE, ytConfirmedBy, autoConnFix, autoStatusHtml, jobTakeWords, capWeekWords, clockPlaces, placeName, pausedSince } from '../shell.js';
import * as PUB from '../publish-demo.js';
/* R64 (the owner's rule): in the demo no video file is saved to his computer (publish-demo.js canSaveFileOf: export.js canSaveFile) */
const VF_UNTOUCHED = (doc) => (typeof PUB.canSaveFileOf === 'function' ? PUB.canSaveFileOf(doc, null) : doc?.mode !== MODE.DEMO) ? 'Video files you saved are not touched.' : 'Video files are not touched (in the demo they are for watching only and are never saved to your computer).';
import * as LE from '../live-demo.js';
/* Wave 8: brands and accounts (brands.js decides every fact; changes only through store.ACTIONS, whose sentence is shown as is) */
import * as BR from '../brands.js';
import * as SCH from '../schedule.js';   // Wave 9: his phone's clock and quiet hours (docs/WAVE9-BRIEF.md B6)
import { fieldInputs, wireField, readField, focusIn, connectionBlock, wireConnections, usedInHtml, hasRealDraft, liveDraft, putDraft, wireDraft, snapVals, restoreForm, isDraftWrite, changedPart, disconnect } from './setup.js';

let editing = '';            // the field being edited inline, kept across store repaints
/* R29: a deep link's scroll waits for the router's own frame (an animation frame). In a tab that is not being drawn that frame
 * only comes much later, so a press of Edit (or any click or key) in between was followed by the late scroll to the linked
 * section ("Connections showed instead" of the opened form). Any press or key in the page cancels a scroll still waiting. */
let deepSeq = 0;
/* Deep links: #/settings/<section> lands on that section's heading. #/settings/answer/<question key> opens that answer's
 * editor at once (R27: Studio's "Change your length answer" opened Settings with the row in view but closed, so the owner had
 * to press Edit as well), with the answer's first choice focused; #/settings/answer/<question key>/<part> focuses one part of
 * a two-part answer instead (format/length or format/where, budget/month, goals/uploads; or a part's own key). */
const SECTION = { answers: 'answers', answer: 'answers', connections: 'connections', accounts: 'accounts', automation: 'automation', voice: 'voice', learning: 'learning', learned: 'learning', workspace: 'workspace' };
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
/* TikTok wording: docs/PROVIDERS.md section 4b (TikTok's own developer pages): apps TikTok has not approved can post only as
 * "Only you", and only to private accounts. */
const notPosting = (d, p) => d.profile.platforms.includes(p) ? '' : ` Your answer to “Where you post and how long” is “${esc(fieldValue(d.profile, 'format'))}”, so it is not needed.`;
const CONN_FOR = {
  youtube: (d) => `<p class="rs-small rs-conn-use"><strong>What Tubeline would do with it:</strong> upload only the Shorts you approve, private unless you choose otherwise, and read your channel's numbers for Live.${notPosting(d, 'youtube')}</p>`,
  /* R32: the whole rule, as Publishing says it (shell.js TIKTOK_APP_RULE): only as "Only you", and only to private accounts; so
   * posting from his phone is the main way. The old line left out the private-account part. */
  tiktok: (d) => `<p class="rs-small rs-conn-use"><strong>What Tubeline would do with it:</strong> post only the videos you approve, and read your public numbers for Live. ${TIKTOK_APP_RULE} So for a public account, posting from your phone is how others see it, and that works without connecting.${notPosting(d, 'tiktok')}${d.mode === MODE.DEMO ? ' In the demo nothing is posted and no numbers are read.' : ''}</p>`,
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
/* R34: setup.js says "Checked: this is the channel Tubeline will upload to" for any confirmed channel. In the demo it starts
 * confirmed by the example data, not by him, and Publishing sent him here to confirm it himself, where there was no button. So
 * Settings says who confirmed it, and offers "Yes, this is my channel" (setup.js wireConnections handles it, as in setup) until
 * he has. */
const CHECKED = /<p class="rs-msg rs-ok"><strong>Checked:<\/strong>[^<]*<\/p>/;
function confirmedBox(d) {
  const c = ytConfirmedBy(d);
  if (c.by === 'owner') return `<p class="rs-msg rs-ok"><strong>Confirmed by you</strong> ${esc(relTime(c.at, d))}: this is the channel. ${esc(onlyHereWords(d))} Every upload checks it again.</p>`;
  if (c.by !== 'example') return `<p class="rs-msg rs-ok"><strong>Confirmed:</strong> this is the channel. ${esc(onlyHereWords(d))} Every upload checks it again.</p>`;
  return `<div class="rs-msg rs-warn" role="group" aria-label="Confirm the channel"><p><strong>Marked as the right channel in the demo's example data, not by you.</strong> ${esc(onlyHereWords(d))} Is it your channel?</p><div class="rs-row"><button type="button" class="btn btn-primary rs-sm" data-verify="yes" data-k="verify-yes">Yes, this is my channel</button><button type="button" class="btn btn-ghost rs-sm" data-verify="no" data-k="verify-no">No, use another</button></div></div>`;
}
/* R48: after a reconnect the channel must be confirmed again (setup.js clears it on purpose): the box says why, in shell.js
 * unconfirmedWhy's words, the same reason the top bar and Overview give */
const ASK_CHANNEL = /(<p><strong>Is this the right channel\?<\/strong> [^<]*)(<\/p>)/;   // R71: the sentence is shell.js onlyHereWords
function connCard(d, provider) {
  const un = provider === 'youtube' ? unconfirmedWhy(d) : null;
  const card = nameConnButtons(connectionBlock(d, provider)).replace(WHEN_LINE, (m, a, b) => a + connWhen({ provider, ...d.connections[provider] }, d) + b).replace(provider === 'youtube' ? CHECKED : /$^/, () => confirmedBox(d))
    .replace(un ? ASK_CHANNEL : /$^/, (m, a, b) => `${a} ${un.html}${b}`), use = CONN_FOR[provider]?.(d) || '';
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
      <ul class="rs-takevoices">${takes.map(({ v, t }) => `<li><a href="#/studio/${esc(v.id)}?take=${esc(t.id)}">Take ${esc(t.label)} of “${esc(v.title)}”</a>: ${esc(t.voice?.provider === 'elevenlabs' ? 'ElevenLabs voice ' + (t.voice.name || '') : takeVoiceWords(t))}</li>`).join('')}</ul>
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
      <ul class="rs-learn-ex">${lp.examples.map(e => raw(html`<li><a href="#/studio/${e.videoId}?take=${e.variantId}">Take ${e.label}, version ${e.version}${e.videoTitle ? ` of “${e.videoTitle}”` : ''}</a>: ${THUMB[e.thumb] || 'no thumbs'}${e.tags.length ? ' · ' + e.tags.join(', ') : ''}${e.note ? ` · “${e.note.slice(0, 140)}${e.note.length > 140 ? '…' : ''}”` : ''}</li>`))}</ul>
      <h4 class="rs-h4">How it is used</h4>
      <p class="rs-small">Studio suggests which take to watch first: one you have not rated yet that shares a trait with takes you liked more often than not. It says why, and never suggests a take because of its own rating. It never approves a take and never changes one on its own: thumbs are a preference, and approving is a separate button.</p>
      ${raw(sg ? html`<p class="rs-small"><strong>Right now${ex ? ` for “${ex.title}”` : ''}:</strong> ${sgTake ? sg.reason : sg.reason + '.'}</p>` : '')}
      ${raw(resetLine)}
      <div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-reset-learning data-k="reset-learning">Reset what RICHARD learned</button></div>
    </div>`;
}

/* ---------- Automation (Wave 4, #/settings/automation) ----------
 * Hands-off publishing for YouTube Shorts (docs/WAVE4-BRIEF.md "Hands-off path"). Off by default; turning it on asks first and
 * lists exactly what it will and will never do; the store records the opt-in. Every change saves as soon as it is picked and is
 * one line in the activity list (store.setAutomation / pauseAutomation / resumeAutomation / cancelJob). The engine
 * (publish-demo.js) does the work; this section only sets the rules and says what they mean. */
let auErr = '';                       // why "Turn automation on" was refused, kept across repaints until it can start
let auPainted = '';                   // the Automation section as last painted: a publishing step that changes nothing here repaints nothing
const auNew = { day: 2, hour: 17 };   // the window being added (Tuesday, 5 pm), kept across repaints
/* Wave 5: Live's "Use this window" opens #/settings/automation?window=<day>-<hour> (day 0 = Sunday … 6 = Saturday, hour 0-23, in
 * his time zone). It only fills in the window being added (auNew) and says so; nothing is saved until he presses Add this window.
 * Opening the page changes no data. auPrefill = {day, hour, from} while the filled-in window is still the one in the boxes. */
let auPrefill = null;
const DAY_KEYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
/** "2-17", "tue-17" or "tuesday-17" -> {day, hour}, or null. */
export function parseWindowParam(x) {
  const m = /^\s*([a-z]+|\d)\s*[-:]\s*(\d{1,2})\s*$/i.exec(String(x || '')); if (!m) return null;
  const day = /^\d$/.test(m[1]) ? Number(m[1]) : DAY_KEYS[m[1].slice(0, 3).toLowerCase()], hour = Number(m[2]);
  return Number.isInteger(day) && day >= 0 && day <= 6 && Number.isInteger(hour) && hour >= 0 && hour <= 23 ? { day, hour } : null;
}
/** R46: a saved window that is one of Live's estimated windows NOW says so, with what it rests on, worked out again on every paint
 *  by the Live engine's own rule (windowFromLive; the same words as the note that filled it in). Nothing about where a window came
 *  from is saved, so a window he picked himself that happens to match is said as matching, never as "from Live". '' otherwise. */
function liveWin(d, w) {
  let fl = null; try { fl = LE.windowFromLive(d, { day: w.day, hour: w.hour, platform: 'youtube' }); } catch (e) { console.warn('Live engine: window', e); return ''; }
  if (fl?.ok) return `Matches Live now. ${fl.words}.`;
  return noLongerLive(d, w);
}
/* R48: after a change of time zone a saved window that matched Live's estimate in the zone before silently lost its "Matches Live now"
 * note, though the save preview had said so. It now says it no longer matches, and what Live suggests now, in the engine's own words
 * (postingWindows and windowFromLive, worked out again on every paint; nothing is saved by showing it). The zone before is the one he
 * saved over (ui.zoneWas, written when he pressed Save), else the engine's own record of the change (publish-demo.js "automation.zone"). */
function zoneBefore(d) {
  const z = d.profile?.timezone, w = d.ui?.zoneWas;
  if (w && typeof w === 'object' && w.to === z && w.from && w.from !== z) return w.from;
  const e = [...(d.audit || [])].reverse().find(x => x.action === 'automation.zone');
  const m = e && /^zone:(.+)>(.+)$/.exec(e.target || '');
  return m && m[2] === z && m[1] !== z ? m[1] : '';
}
function noLongerLive(d, w) {
  const from = zoneBefore(d); if (!from) return '';
  let before = null, now = null;
  try { before = LE.postingWindows(d, { platform: 'youtube', zone: from }).windows.find(x => x.oneClick && x.day === w.day && x.hour === w.hour) || null; now = LE.postingWindows(d, { platform: 'youtube' }).windows.filter(x => x.oneClick); } catch (e) { console.warn('Live engine: posting windows', e); return ''; }
  if (!before) return '';
  const same = now.filter(x => x.videoId && x.videoId === before.videoId), list = same.length ? same : now;
  const say = (x) => `${x.words}, from ${x.n === 1 ? '1 YouTube Shorts upload' : `${x.n} YouTube Shorts uploads`} on ${DAY_NAMES[x.night ?? x.day]}s`;
  return `No longer matches Live's estimate: it matched in ${zoneLabel(from)} time, before you changed your time zone. ${list.length ? `In ${zoneWords(d)} time Live now suggests ${list.map(say).join('; ')} (RICHARD's estimate).` : `Live suggests no window in ${zoneWords(d)} time now.`}`;
}
/** The note under the boxes while a window from Live is filled in: what it is, and that it is not saved. */
function prefillHtml(d) {
  const w = auPrefill; if (!w) return '';
  /* R45: a TikTok time is never turned into an automation window (automation posts to YouTube Shorts only): said, nothing filled in */
  if (w.refused) return html`<p class="rs-msg rs-warn au-prefill" id="au-prefill" role="status" data-k="au-prefill"><strong>${w.refused}</strong> Pick a day and time yourself if you want one.</p>`;
  if (w.day !== auNew.day || w.hour !== auNew.hour) return '';
  const a = d.automation, z = zoneWords(d), have = a.windows.some(x => x.day === w.day && x.hour === w.hour);
  /* the window is looked up again with Live's own rule (live-demo.js windowFromLive): its platform and n come from there, not the link */
  let fl = null; try { fl = w.from === 'live' ? LE.windowFromLive(d, { day: w.day, hour: w.hour, platform: 'youtube' }) : null; } catch (e) { console.warn('Live engine: window', e); }
  const src = fl?.ok ? `Filled in from Live: ${fl.words}` : w.from === 'live' ? `Filled in from a link from Live (${fl?.why || 'not one of RICHARD\'s estimated windows now'})` : 'Filled in from the link you followed';
  return html`<p class="rs-msg ${have ? 'rs-ok' : ''} au-prefill" id="au-prefill" role="status" data-k="au-prefill"><strong>${have ? `${windowWords(w)} is already one of your posting windows.` : fl?.ok ? `${src}. Times are ${z} time.` : `${src}: ${windowWords(w)}, ${z} time.`}</strong>
    ${have ? ' Nothing to add.' : ` It is not saved: press Add this window to add it${a.windows.length ? ' to your windows' : ''}, or pick another day and time.${a.enabled ? '' : ' Posting windows are used only by automation, which is off.'}`}</p>`;
}
/* ---- a change of time zone (Wave 5, Wave 4 leftover): how the posting windows move ----
 * Windows are clock times in his time zone (publish-demo.js nextWindow). Saving another zone keeps the clock times, so each window
 * moves to a different moment. While he picks a zone in "Time zone", Settings says how, before he saves; Live's recommended windows
 * are worked out in his time zone too. */
const zfmt = new Map();
function zoneParts(t, zone) {
  let f = zfmt.get(zone);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }); zfmt.set(zone, f); }
  const o = {}; for (const x of f.formatToParts(new Date(t))) o[x.type] = x.value;
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday), hour: Number(o.hour) % 24, minute: Number(o.minute) };
}
/** The next moment a window happens in a zone (ms), or null. */
function nextIn(w, zone, now = Date.now()) {
  const t0 = Math.floor(now / 9e5) * 9e5;
  for (let i = 0; i < 4 * 24 * 8; i++) { const t = t0 + i * 9e5, p = zoneParts(t, zone); if (p.day === w.day && p.hour === w.hour && p.minute === 0) return t; }
  return null;
}
const clockWords = (p) => p.minute ? `${((p.hour + 11) % 12) + 1}:${String(p.minute).padStart(2, '0')} ${p.hour < 12 ? 'am' : 'pm'}` : hourWords(p.hour);
const zoneLabel = (z) => { try { return zoneWords({ profile: { timezone: z } }); } catch { return String(z || '').replace(/_/g, ' '); } };
/** What saving zone `to` does to the posting windows (null when it is the same zone or not a real zone):
 *  {head, saved: [lines], savedLead, live: {lead, was, now, note}, tail}. R45: the saved windows keep their clock times, so each
 *  one is said as the moment it becomes in the zone he has now ("Saturdays at 5 pm London time is Saturday 11 am Chicago time"), and
 *  one that is one of Live's estimated windows now says it stops being one. Live's estimated windows are NOT the same windows moved:
 *  the engine (live-demo.js postingWindows) works them out again from when each upload went out, read in the new zone, so uploads can
 *  fall on another day and the days regroup; both lists are given with how many uploads each rests on. */
export function zoneMove(d, to) {
  const from = d.profile.timezone; if (!to || !from || to === from) return null;
  try { new Intl.DateTimeFormat('en-US', { timeZone: to }); } catch { return null; }
  const F = zoneLabel(from), T = zoneLabel(to), ws = sortWins(d.automation?.windows || []);
  const head = `If you save ${T} time:`;
  /* Live's estimated windows, from the engine's one rule, worked out in each zone */
  let live = { lead: 'Live\'s recommended posting windows (RICHARD\'s estimate) are worked out in your time zone, so they would be worked out again.', was: [], now: [], note: '' };
  let liveNow = [];
  try {
    const W0 = LE.postingWindows(d), W1 = LE.postingWindows(d, { zone: to }); liveNow = W0.windows;
    /* R47: the uploads a window rests on are counted by the day the engine gives them (w.night; R48: their calendar day, dayOfWeek,
     * so w.night is always w.day). Said in Live's own words ("from 4 YouTube Shorts uploads on Saturdays",
     * as windowFromLive and Live's card say it), so Settings and Live can never give the same uploads two different days. */
    const say = (w) => `${w.words}${w.n ? `, from ${w.n === 1 ? '1 YouTube Shorts upload' : `${w.n} YouTube Shorts uploads`} on ${DAY_NAMES[w.night ?? w.day]}s` : `, a guess: no YouTube Shorts uploads on ${DAY_NAMES[w.night ?? w.day]}s`}`;
    const was = W0.windows.map(say), now = W1.windows.map(say);
    if (was.length && now.length) {
      const same = was.join('|') === now.join('|');
      live = same ? { lead: 'Live\'s recommended posting windows (RICHARD\'s estimate) stay the same:', was, now: [], note: '' }
        : { lead: `Live's recommended posting windows (RICHARD's estimate) are worked out again from when each upload went out, read in ${T} time. They are not your windows moved: an upload can fall on another day there, so the days and how many uploads each rests on change.`,
          was, now, note: '' };
    }
  } catch (e) { console.warn('Live engine: posting windows', e); }
  const saved = ws.map(w => { const t = nextIn(w, from); if (t == null) return '';
    const back = nextIn(w, to), p = back == null ? null : zoneParts(back, from), same = p && p.day === w.day && p.hour === w.hour && !p.minute;
    const wasLive = liveNow.some(x => x.oneClick && x.day === w.day && x.hour === w.hour);
    return same ? `${windowWords(w)} is the same moment in both zones.`
      : `${windowWords(w)} stays ${windowWords(w)}, now ${T} time: that is ${DAY_NAMES[p.day]} ${clockWords(p)} ${F} time, not ${hourWords(w.hour)}.${wasLive ? ` It is one of Live's estimated windows in ${F} time, so the time Live estimated is no longer the one used.` : ''}`; }).filter(Boolean);
  return { head, from: F, to: T, saved, savedLead: ws.length ? `Your posting windows keep their clock times, so each one goes out at a different moment:` : 'You have no posting windows yet, so none move.',
    live, tail: `Every time in the workspace is shown in ${T} time. Uploads already scheduled keep their moment.` };
}
/** zoneMove in one paragraph of plain words ('' when nothing moves). */
export function zoneMoveWords(d, to) {
  const z = zoneMove(d, to); if (!z) return '';
  const L = z.live, lw = L.now.length ? ` In ${z.from} time: ${L.was.join('; ')}. In ${z.to} time: ${L.now.join('; ')}.` : L.was.length ? ` ${L.was.join('; ')}.` : '';
  return [z.head, z.savedLead, ...z.saved, L.lead + lw, z.tail].join(' ');
}
/** zoneMove as markup for the note under Time zone (every word escaped). */
function zoneMoveHtml(d, to) {
  const z = zoneMove(d, to); if (!z) return '';
  const ul = (a) => a.length ? `<ul class="rs-tz-list">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const L = z.live;
  return `<strong>${esc(z.head)}</strong> ${esc(z.savedLead)}${ul(z.saved)}<span class="rs-tz-p">${esc(L.lead)}</span>`
    + (L.now.length ? `<span class="rs-tz-p">Now, in ${esc(z.from)} time:</span>${ul(L.was)}<span class="rs-tz-p">In ${esc(z.to)} time:</span>${ul(L.now)}` : ul(L.was))
    + `<span class="rs-tz-p">${esc(z.tail)}</span>`;
}
const PER_WEEK = [1, 2, 3, 4, 5, 6, 7, 10, 14];
const SPEND_RUN = [0, 1, 2, 5, 10, 20, 50], SPEND_MONTH = [0, 10, 20, 40, 50, 100, 200];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];   // Monday first, as the week is counted
const dollars = (n) => n ? `$${Number(n).toLocaleString()}` : 'Nothing';
const sortWins = (ws) => ws.slice().sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || a.hour - b.hour);
/** What is missing before automation can start: [{text, href?, k?}]. */
function auMissing(d) {
  const a = d.automation, y = d.connections.youtube, out = [];
  /* R32: an expired sign-in or a connection problem is not "not connected": say which, and what to do */
  if (y?.status === 'expired') out.push({ text: `Sign in to YouTube again: your sign-in${y.account ? ` for ${y.account}` : ''} expired.`, href: '#/settings/connections' });
  else if (y?.status === 'error') out.push({ text: 'Sort out the YouTube connection: it has a problem.', href: '#/settings/connections' });
  else if (!y || y.status !== 'connected') out.push({ text: 'Connect your YouTube channel.', href: '#/settings/connections' });
  else if (!ytConfirmed(d)) out.push({ text: `Confirm that ${y.account || 'the connected channel'} is the right channel.`, href: '#/settings/connections' });
  if (!(a.perWeek >= 1)) out.push({ text: 'Pick how many Shorts may go public a week.', k: 'au-perweek' });
  if (!a.windows.length) out.push({ text: 'Add at least one posting window.', k: 'au-day' });
  return out;
}
/* R38: the weekly cap has ONE name everywhere, the engine's ("Shorts going public a week", publish-demo.js automationStatus rules
 * and capWords): it counts every Short going public that week, scheduled or published by him or by automation. "Uploads a week"
 * here read as a second, different limit. */
const capShorts = (n) => `${n} ${n === 1 ? 'Short' : 'Shorts'} going public a week`;
/** The lists the confirm dialog and the section show: what it will do (with his settings) and what it will never do.
 *  R38: in the "Turn automation on?" dialog the engine's own rules follow this list and already say the standing answers and the
 *  weekly cap, so { dialog: true } leaves those two out (the dialog said each of them twice). */
function auDoes(d, { dialog = false } = {}) {
  const a = d.automation, y = d.connections.youtube, z = zoneWords(d), ws = sortWins(a.windows);
  return [
    'After you approve a take in Studio, it starts that take’s YouTube Shorts review: the same review you see on Publishing.',
    `If nothing in the review needs you and no “Ask me first” rule applies, it uploads the take to ${a.enabled && a.channelId && y?.channelId !== a.channelId ? 'the channel you turned it on for' : y?.account || 'the confirmed channel'} as Private and sets it to go public at your next free posting window${ws.length ? ` (${ws.map(windowWords).join(', ')}, ${z} time)` : ''}. You can keep it private until then.`,
    /* R34: up front, every time: YouTube's three questions are answered by him, never by Tubeline */
    dialog ? '' : standingDoes(d),
    dialog ? '' : `${a.perWeek >= 1 ? `At most ${capShorts(a.perWeek)} (Monday to Sunday, ${z} time), counting every one you or automation scheduled` : 'At most the number of Shorts going public a week you pick (not picked yet)'}, and at most ${a.maxPerRun} each time it runs.`,
    'Anything that needs you stops it, and Overview and Publishing say why.',
    'Every step it takes is in your activity list, as “Tubeline (automation)”.'
  ].filter(Boolean);
}
/** R38: the spend limits and his budget answer, in one sentence, for the section and the "Turn automation on?" dialog. They apply
 *  only to takes RICHARD would make on his own, which is not switched on, so nothing is spent now. */
function spendWords(d) {
  const a = d.automation, b = fieldValue(d.profile, 'budget');
  return `Spend limits (under Its rules): per run “${dollars(a.spendPerRunMax)}”, per month “${dollars(a.spendPerMonthMax)}”. They are used only when RICHARD makes takes on his own, which is not switched on yet, so nothing is spent now.${b ? ` Your budget answer: “${b}”.` : ''}`;
}
/** R34: what happens to YouTube's three questions (made for kids, altered or synthetic content, paid product placement). */
const STAND = [['madeForKids', 'Made for kids'], ['synthetic', 'Altered or synthetic content'], ['paidPlacement', 'Paid product placement']];
const standWord = (x) => x === true ? 'Yes' : x === false ? 'No' : 'Ask me each time';
function standingShort(d) {
  const st = d.automation.standing || {}, set = STAND.filter(([k]) => st[k] === true || st[k] === false);
  if (!set.length) return 'every upload needs your answers to made for kids, altered or synthetic content, and paid product placement. You have set no standing answers, so each automated upload waits for you to answer them on Publishing.';
  return `${STAND.map(([k, w]) => `${w.toLowerCase()}: ${standWord(st[k]).toLowerCase()}`).join('; ')} (your standing answers${st.at ? `, set ${relTime(st.at, d)}` : ''}). ${set.length < 3 ? 'The rest waits for you on Publishing.' : 'They go only with uploads automation sets up.'}`;
}
function standingDoes(d) {
  const st = d.automation.standing || {}, set = STAND.filter(([k]) => st[k] === true || st[k] === false);
  if (!set.length) return `Every YouTube upload needs your answers to three questions: made for kids, altered or synthetic content, and paid product placement. Tubeline never answers them for you, so until you set standing answers (below, under “YouTube's three questions”), each automated upload waits for you to answer them on Publishing.`;
  return `Every YouTube upload needs your answers to three questions. Your standing answers (you set them below, under “YouTube's three questions”): ${STAND.map(([k, w]) => `${w.toLowerCase()}: ${standWord(st[k]).toLowerCase()}`).join('; ')}. ${set.length < 3 ? 'A question set to “Ask me each time” waits for you on Publishing. ' : ''}They go only with uploads automation sets up, and each upload's record says so.`;
}
function auNever(d) {
  const c = ytConfirmedBy(d);
  return ['Approve a take: every take needs your approval in Studio.', 'Make anything public right away.',
    `Change the channel: it sends only to ${c.by === 'owner' ? 'the channel you confirmed' : c.by === 'example' ? 'the channel marked as right in Connections (in the demo, by the example data, not by you)' : 'the confirmed channel'}.`,
    'Answer YouTube’s questions for you: only your own standing answers, if you set them.',
    'Post to TikTok: TikTok always waits for you.', d.mode === MODE.DEMO ? 'Run while this page is closed.' : 'Run while your PC is off.'];
}
/** R36: "Keep it private" for one YouTube release still to come, in the status block (shell.js autoStatusHtml). */
/* R37: its name is the row's whole name (project, YouTube title when it differs, take and version: shell.js gives it as x.label),
 * so two releases of practice copies that share a title are never two buttons announced alike */
const auKeepBtn = (x) => `<button type="button" class="btn btn-ghost rs-sm" data-au-keep="${esc(x.jobId)}" data-k="au-keep-${esc(x.jobId)}" aria-label="Keep it private: ${esc(x.label || `“${x.title}”`)}">Keep it private</button>`;
/* R37: on this page, a paused automation's way out is the Resume automation button in the same card, not "Resume it in Settings,
 * Automation" (he is there): the status line says what to press, and its button takes him to it. Other ways out (Connections)
 * keep their link. */
const auFixHere = (f) => f.href === '#/settings/automation'
  ? 'To resume it, press Resume automation below. <button type="button" class="btn btn-quiet rs-sm" data-au-goto="au-resume" data-k="au-goto-resume" aria-label="Go to the Resume automation button">Go to it</button>' : null;
/* R40: the engine's sentences send him to "Settings, Automation" (right for Publishing, Overview and Studio). Shown here, on that
 * page, they said "You can set standing answers in Settings, Automation" with no way to the part meant. Here each such phrase says
 * where on this page instead, and a "Go to it" button goes there; the rest of the sentence is the engine's, word for word. */
const AU_HERE = [
  [/\bset standing answers in Settings, Automation\b/, 'set standing answers below, under “YouTube\'s three questions”', 'au-st-madeForKids', 'YouTube\'s three questions'],
  [/\b(switch that rule off|change that) in Settings, Automation\b/, '$1 below, under “Ask me first”', 'au-ask-first', 'Ask me first'],
  [/\bchange the windows in Settings, Automation\b/, 'change the windows below, under “Posting windows”', 'au-day', 'Posting windows'],
  [/\bChange that in Settings, Automation\b/, 'Change that below, under “Its rules”', 'au-perweek', 'Its rules'],
  [/\b([Rr])esume (automation|it) in Settings, Automation\b/, '$1esume $2 with the Resume automation button above', 'au-resume', 'the Resume automation button']
];
let auHereN = 0;   // numbers the "Go to it" buttons of one paint, so each keeps its own place for focus after a repaint
const auHere = (t) => {
  let s = String(t ?? ''), hit = null;
  for (const [re, to, k, name] of AU_HERE) if (re.test(s)) { s = s.replace(re, to); hit ||= [k, name]; }
  if (!hit) return null;
  return `${esc(s)} <button type="button" class="btn btn-quiet rs-sm au-here" data-au-goto="${hit[0]}" data-k="au-goto-${hit[0]}-${++auHereN}" aria-label="Go to ${esc(hit[1])}">Go to it</button>`;
};
/* R40: the turn-on and Resume dialogs repeat the engine's "Next free posting window … It skipped …" sentence; right under it they
 * now say how full this week already is by the limit's own count (the same line the Automation card shows), so a skipped window
 * whose week is also full is never explained by the one reason alone. */
const weekLine = (doc) => { const cw = capWeekWords(doc); return cw ? html`<p class="small">${cw.short}</p>` : ''; };
function automationHtml(d) {
  auHereN = 0;   // the same paint gives the same markup (Settings repaints only when this section changes)
  const s = automationState(d), a = s.a, y = d.connections.youtube, demo = d.mode === MODE.DEMO, z = zoneWords(d), miss = auMissing(d);
  const confirmed = ytConfirmed(d), other = a.enabled && a.channelId && y?.channelId && a.channelId !== y.channelId;
  const head = !s.on ? 'Automation is off' : s.paused ? 'Automation is paused' : s.stopped ? 'Automation is stopped' : 'Automation is on';
  const showErr = !!auErr && !s.on && miss.length > 0;
  const btns = !s.on ? `<button type="button" class="btn btn-primary rs-sm" data-au-on data-k="au-on"${showErr ? ' aria-describedby="au-err"' : ''}>Turn automation on</button>`
    : `${s.paused ? '<button type="button" class="btn btn-primary rs-sm" data-au-resume data-k="au-resume">Resume automation</button>' : '<button type="button" class="btn btn-ghost rs-sm" data-au-pause data-k="au-pause">Pause automation</button>'}<button type="button" class="btn btn-ghost rs-sm" data-au-off data-k="au-off">Turn automation off</button>`;
  const err = showErr ? html`<div class="rs-msg rs-warn au-err" id="au-err" role="alert"><p><strong>Not yet.</strong> Before automation can start:</p><ul class="au-miss">${miss.map(m => raw(html`<li>${m.text}${raw(m.href ? html` <a href="${m.href}">Open Connections</a>` : m.k ? html` <button type="button" class="btn btn-quiet rs-sm" data-au-goto="${m.k}" data-k="au-goto-${m.k}">Go to it</button>` : '')}</li>`))}</ul></div>` : '';
  /* turned on for one channel, now connected to another: automation does nothing (engine), whatever this one's confirmation */
  const was = other ? (d.publishJobs.find(j => j.platform === 'youtube' && j.channelId === a.channelId && j.account)?.account || 'the channel you turned it on for') : '';
  const chan = other ? html`<p class="au-val">Turned on for ${was}</p><p class="rs-small">YouTube is now connected to ${y.account || 'another channel'}${confirmed ? '' : ', not confirmed'}. Automation never follows a change of channel, so it sends nothing. Connect ${was} again, or turn automation off and on again to use this one. <a href="#/settings/connections">Open Connections</a></p>`
    : y?.status === 'expired' ? html`<p class="au-val">${y.account || 'Your channel'}: YouTube sign-in expired</p><p class="rs-small">Tubeline cannot reach your channel until you sign in again${demo ? ' (in the demo this is simulated)' : ''}. ${a.enabled ? 'Automation sends nothing until then. Anything already scheduled on YouTube still goes public at its time: YouTube does that by itself.' : 'Automation can start only once you have signed in again.'} <a href="#/settings/connections">Sign in again in Connections</a></p>`
    : y?.status === 'error' ? html`<p class="au-val">${y.account || 'Your channel'}: the YouTube connection has a problem</p><p class="rs-small">${a.enabled ? 'Automation sends nothing until it is sorted out.' : 'Automation can start only once it is sorted out.'} <a href="#/settings/connections">Open Connections</a></p>`
    : !y || y.status !== 'connected' ? html`<p class="au-val">YouTube is not connected.</p><p class="rs-small">${a.enabled ? 'Automation sends nothing until' : 'Automation can start only once'} your channel is connected and confirmed. <a href="#/settings/connections">Open Connections</a></p>`
    : confirmed ? html`<p class="au-val">${y.account}${raw(demo ? ' <span class="chip chip-demo"><i aria-hidden="true"></i>Demo channel</span>' : '')}</p><p class="rs-small">${ytConfirmedBy(d).by === 'owner' ? 'Confirmed by you as the right channel.' : ytConfirmedBy(d).by === 'example' ? 'Marked as the right channel in the demo\'s example data, not by you.' : 'Confirmed as the right channel.'} It is the only place automation sends to.${raw(ytConfirmedBy(d).by === 'example' ? ' <a href="#/settings/connections">Confirm it yourself in Connections</a>' : '')}</p>`
    : html`<p class="au-val">${y.account || 'The connected channel'}, not confirmed yet</p><p class="rs-small">${unconfirmedWhy(d) ? `${unconfirmedWhy(d).words} ` : ''}${a.enabled ? 'Automation sends nothing' : 'Automation cannot start'} until you confirm it is the right channel. <a href="#/settings/connections">Confirm it in Connections</a></p>`;
  const otherHtml = other && !s.stopped ? html`<p class="rs-msg rs-warn">YouTube is now connected to a different channel from the one automation was turned on for. Automation never sends to a different channel on its own: turn it off and on again to use this one.</p>` : '';
  const wins = sortWins(a.windows);
  const opt = (v, label, sel) => `<option value="${esc(String(v))}"${sel ? ' selected' : ''}>${esc(label)}</option>`;
  const perOpts = (a.perWeek >= 1 ? [] : [opt(0, 'Not picked yet', true)]).concat([...new Set([...PER_WEEK, a.perWeek].filter(n => n >= 1))].sort((x, y2) => x - y2).map(n => opt(n, `${n} ${n === 1 ? 'Short' : 'Shorts'} a week`, n === a.perWeek))).join('');
  const target = Number(d.profile.cadencePerWeek) || 0;
  const spendSel = (k, list, cur) => [...new Set([...list, cur])].sort((x, y2) => x - y2).map(n => opt(n, n ? dollars(n) : 'Nothing', n === cur)).join('');
  return html`
    <div class="rs-conn au-state" data-k="au-state-card">
      <div class="rs-conn-head"><h3>${head}</h3>${raw(`<span class="chip chip-${s.kind}"><i aria-hidden="true"></i>${s.word}</span>`)}${raw(demo ? '<span class="chip chip-demo"><i aria-hidden="true"></i>Demo: simulated</span>' : '')}</div>
      ${raw(autoStatusHtml(d, { keep: auKeepBtn, k: 'au', fix: auFixHere, inPage: auHere }))}
      ${raw(a.optedInAt && s.on ? html`<p class="rs-small">You turned it on ${when(a.optedInAt, d)}.</p>` : '')}
      ${raw(otherHtml)}
      <div class="rs-row">${raw(btns)}</div>
      ${raw(err)}
    </div>
    <div class="rs-conns au-grid">
      <div class="rs-conn">
        <h3>What it does when it is on</h3>
        <ul class="rs-facts">${auDoes(d).map(x => raw(html`<li>${x}${raw(x === standingDoes(d) ? ' <button type="button" class="btn btn-quiet rs-sm au-here" data-au-goto="au-st-madeForKids" data-k="au-goto-stand-does" aria-label="Go to YouTube\'s three questions">Go to it</button>' : '')}</li>`))}</ul>
        <h3>What it never does</h3>
        <ul class="rs-facts au-never">${auNever(d).map(x => raw(html`<li>${x}</li>`))}</ul>
      </div>
      <form class="rs-conn rs-form au-form" data-au-form novalidate aria-labelledby="au-rules-h">
        <h3 id="au-rules-h">Its rules</h3>
        <p class="rs-small" style="margin-top:0">Changes save as soon as you pick, and each one is in your activity list.</p>
        <div class="au-field"><span class="rs-label">Channel</span>${raw(chan)}</div>
        <label for="au-perweek">Shorts going public a week, at most</label>
        <select id="au-perweek" name="perWeek" data-k="au-perweek" aria-describedby="au-perweek-h">${raw(perOpts)}</select>
        <p class="rs-small" id="au-perweek-h">Counted Monday to Sunday, ${z} time: every Short going public that week counts, whether you or automation scheduled it.${target ? ` Your weekly upload target is ${target} a week${cadenceOwn(d) ? ' (your answer)' : ' (filled in, not picked by you yet)'}.` : ''}</p>
        <fieldset class="au-wins" aria-describedby="au-wins-h"><legend class="rs-label">Posting windows</legend>
          <p class="rs-small" id="au-wins-h">When automation may set a Short to go public, in your time zone (${z}). It uses the next free one.</p>
          ${raw(wins.length ? html`<ul class="au-list au-winlist">${wins.map(w => { const i = a.windows.findIndex(x => x.day === w.day && x.hour === w.hour);
            const lw = liveWin(d, w);
            return raw(html`<li><span>${windowWords(w)}${raw(lw ? html`<span class="rs-small au-winfrom" style="display:block">${lw}</span>` : '')}</span><button type="button" class="btn btn-quiet rs-sm" data-au-delwin="${i}" data-k="au-delwin-${w.day}-${w.hour}" aria-label="Remove the window ${windowWords(w)}">Remove</button></li>`); })}</ul>`
            : html`<p class="rs-small au-none">No windows yet.</p>`)}
          <div class="au-add">
            <label for="au-day" class="sr-only">Day</label><select id="au-day" name="day" data-k="au-day">${raw(DAY_ORDER.map(n => opt(n, DAY_NAMES[n] + 's', n === auNew.day)).join(''))}</select>
            <label for="au-hour" class="sr-only">Time</label><select id="au-hour" name="hour" data-k="au-hour">${raw(Array.from({ length: 24 }, (_, h) => opt(h, 'at ' + hourWords(h), h === auNew.hour)).join(''))}</select>
            <button type="button" class="btn btn-ghost rs-sm" data-au-addwin data-k="au-addwin"${a.windows.length >= 21 ? ' disabled' : ''}${raw(auPrefill ? ' aria-describedby="au-prefill"' : '')}>Add this window</button>
          </div>
          ${raw(prefillHtml(d))}
        </fieldset>
        <label for="au-maxrun">At most each time it runs</label>
        <select id="au-maxrun" name="maxPerRun" data-k="au-maxrun">${raw([1, 2, 3].map(n => opt(n, `${n} ${n === 1 ? 'upload' : 'uploads'}`, n === a.maxPerRun)).join(''))}</select>
        <fieldset class="au-spend" aria-describedby="au-spend-h"><legend class="rs-label">Spend limits</legend>
          <p class="rs-small" id="au-spend-h">Used when RICHARD makes takes on his own (not switched on yet). Nothing is spent now.${fieldValue(d.profile, 'budget') ? ` Your budget answer: “${fieldValue(d.profile, 'budget')}”.` : ''}</p>
          <div class="au-two"><div><label for="au-spendrun">Per run</label><select id="au-spendrun" name="spendPerRunMax" data-k="au-spendrun">${raw(spendSel('run', SPEND_RUN, a.spendPerRunMax))}</select></div>
            <div><label for="au-spendmonth">Per month</label><select id="au-spendmonth" name="spendPerMonthMax" data-k="au-spendmonth">${raw(spendSel('month', SPEND_MONTH, a.spendPerMonthMax))}</select></div></div>
        </fieldset>
      </form>
      <div class="rs-conn au-ask">
        <h3>Ask me first</h3>
        <p class="rs-small" style="margin-top:0">When one of these applies, automation stops and waits for you. Two you can switch:</p>
        <label class="au-check"><input type="checkbox" name="firstOnPlatform" data-au-ask="firstOnPlatform" data-k="au-ask-first"${a.askBefore.firstOnPlatform ? ' checked' : ''}><span><strong>The first upload to a platform</strong><span class="rs-small">The first time automation would send to YouTube Shorts, it asks you instead.</span></span></label>
        <label class="au-check"><input type="checkbox" name="anyLookAt" data-au-ask="anyLookAt" data-k="au-ask-look"${a.askBefore.anyLookAt ? ' checked' : ''}><span><strong>Any take with a “Look at this” check</strong><span class="rs-small">A take whose final checks or review have a “Look at this” note waits for you.</span></span></label>
        <p class="rs-small">Always asks you first, and locked (these cannot be switched off):</p>
        <ul class="au-locked">${['Every take needs your approval', 'Anything public right away', 'A change of channel', 'Policy or rights items, and sign-in problems', 'TikTok: every post'].map(x => raw(html`<li><span>${x}</span><span class="chip chip-idle"><i aria-hidden="true"></i>Locked</span></li>`))}</ul>
      </div>
      ${raw(standingHtml(d))}
      ${raw(practiceHtml(d))}
    </div>`;
}
/** R34: standing answers to YouTube's three questions, for uploads automation sets up. His explicit choice; "Ask me each time"
 *  (the default) leaves the question open, so the upload waits for him on Publishing. */
function standingHtml(d) {
  const st = d.automation.standing || {}, opt = (v, label, sel) => `<option value="${v}"${sel ? ' selected' : ''}>${esc(label)}</option>`;
  const val = (x) => x === true ? 'yes' : x === false ? 'no' : 'ask';
  return html`<form class="rs-conn rs-form au-stand" data-au-stand novalidate aria-labelledby="au-stand-h">
    <h3 id="au-stand-h">YouTube's three questions</h3>
    <p class="rs-small" style="margin:0">YouTube asks these for every upload, and Tubeline sends your answer each time. It never answers them for you. Standing answers you pick here go only with uploads automation sets up, fill only a question that upload has no answer to yet, and are written in that upload's record. An upload you set up yourself is answered on Publishing.</p>
    ${STAND.map(([k, w]) => raw(html`<div class="au-field"><label for="au-st-${k}">${w}</label>
      <select id="au-st-${k}" name="${k}" data-k="au-st-${k}">${raw(opt('ask', 'Ask me each time', val(st[k]) === 'ask') + opt('no', 'No', val(st[k]) === 'no') + opt('yes', 'Yes', val(st[k]) === 'yes'))}</select></div>`))}
    <p class="rs-small" style="margin:0">${st.at ? `You last changed these ${when(st.at, d)}.` : 'Not set: every automated upload waits for your three answers on Publishing.'} Altered or synthetic content: YouTube asks you to say so when a realistic scene was made or changed, for example with AI.</p>
  </form>`;
}
/** R34, demo: a practice copy of the example project, so the flow can be tried again (automation included) without a reset. */
function practiceHtml(d) {
  if (d.mode !== MODE.DEMO) return '';
  const src = d.videos.find(v => v.seed && !v.copyOf); if (!src) return '';
  const copies = d.videos.filter(v => v.copyOf === src.id), open = copies.find(v => !(v.variants || []).length), left = 3 - copies.length;
  /* R38: what the example project's YouTube Shorts upload really is now, from the engine's one record (publish-demo.js
   * platformRecord): "once the example project went out" was said before anything of it had been sent */
  const yt = PUB.platformRecord(d, src.id).entries.filter(e => e.platform === 'youtube' && e.status !== 'cancelled');
  const out = yt.filter(e => e.onPlatform || e.going), last = yt[yt.length - 1], now = !yt.length
    ? 'The example project has no YouTube Shorts upload yet, so automation can still pick it up once you approve one of its takes (with automation on). A practice copy lets you try the whole flow again afterwards.'
    : `The example project already has a YouTube Shorts upload ${out.length ? (out.some(e => e.onPlatform) ? 'on YouTube' : 'being sent now')
      : last.status === 'failed' ? 'that was sent and failed (see Publishing)' : last.status === 'missed' ? 'whose time passed with nothing sent (see Publishing)' : 'set up (its review on Publishing)'}, so automation has nothing new to take there.`;
  /* "again" only once something of the example was really sent (confirmed), never for a review that is only open */
  const tried = yt.some(e => e.job?.confirmedAt);
  return html`<div class="rs-conn au-practice" data-k="au-practice-card">
    <h3>${tried ? 'Try it again with a practice copy (demo)' : 'Practice copies of the example (demo)'}</h3>
    <p class="rs-small" style="margin:0">Automation only picks up a video that has no YouTube Shorts upload set up yet. ${now} A practice copy is a new draft of “${src.title}” with the same example scripts: make its three takes in Studio, approve one, and automation takes it from there by your rules${({ paused: ' (resume automation first: a take you approve while it is paused stays yours to send)', off: ' (once you turn automation on)' })[PUB.automationStatus(d).state] || ''}. Nothing is charged, and nothing leaves this browser.</p>
    <div class="rs-row">${raw(open ? html`<a class="btn btn-ghost rs-sm" href="#/studio/${open.id}" data-k="au-practice-open">Open ${open.title}</a>`
      : left > 0 ? html`<button type="button" class="btn btn-ghost rs-sm" data-au-copy data-k="au-copy">Make a practice copy</button>` : '')}</div>
    <p class="rs-small" style="margin:0">${copies.length ? `${copies.length} of 3 practice copies made.` : 'Up to 3 practice copies.'}${left <= 0 && !open ? ' To try again after that, reset the demo data below.' : ''}</p>
  </div>`;
}
/** The address keeps no ?window= once the filled-in window is added or changed, so a reload does not fill it in again. */
function dropWindowParam() {
  const [h, q] = location.hash.split('?'); if (!q) return;
  const sp = new URLSearchParams(q); if (!sp.has('window')) return;
  /* R46: everything Live's "Use this window" link put in the address goes with it (it kept "?platform=youtube&n=4") */
  ['window', 'from', 'platform', 'n'].forEach(k => sp.delete(k)); const rest = sp.toString();
  history.replaceState(history.state, '', h + (rest ? '?' + rest : ''));
}
/** Wire the section (called once per paint). */
function wireAutomation(sec, { store, toast }) {
  const A = store.ACTIONS, f = $('[data-au-form]', sec);
  if (!f) return;
  f.addEventListener('change', (e) => {
    const t = e.target, a = store.get().automation;
    if (t.name === 'day' || t.name === 'hour') {   // the window being added: saved with Add this window
      auNew[t.name] = Number(t.value);
      const n = sec.querySelector('#au-prefill'); if (n && auPrefill && (auPrefill.day !== auNew.day || auPrefill.hour !== auNew.hour)) { auPrefill = null; dropWindowParam(); n.remove(); sec.querySelector('[data-k="au-addwin"]')?.removeAttribute('aria-describedby'); }
      return; }
    if (['perWeek', 'maxPerRun', 'spendPerRunMax', 'spendPerMonthMax'].includes(t.name)) {
      const n = Number(t.value); if (n === a[t.name]) return;
      const why = A.setAutomation({ [t.name]: n }, 'owner');
      /* R47: the store's line says only which setting changed ("Changed automation: perWeek"); this one says what it is now (Overview
       * shows the two as this one row, as for "Ask me first") */
      const z = zoneWords(store.get()), LIMIT_LINE = { perWeek: `Set automation's weekly limit: at most ${capShorts(n)} (Monday to Sunday, ${z} time)`,
        maxPerRun: `Set automation's limit per run: at most ${n} each time it runs`, spendPerRunMax: `Set automation's spend limit per run: ${dollars(n).toLowerCase()}`,
        spendPerMonthMax: `Set automation's spend limit per month: ${dollars(n).toLowerCase()}` };
      if (!why) A.logAudit('owner', 'automation.named', t.name, LIMIT_LINE[t.name], '#/settings/automation');
      toast(why || `Saved: ${({ perWeek: `at most ${capShorts(n)}`, maxPerRun: `at most ${n} each time it runs`, spendPerRunMax: `spend limit per run ${dollars(n).toLowerCase()}`, spendPerMonthMax: `spend limit per month ${dollars(n).toLowerCase()}` })[t.name]}.`, { kind: why ? 'warn' : 'ok' });
    }
  });
  $('[data-au-stand]', sec)?.addEventListener('change', (e) => {
    const t = e.target, k = t.name; if (!STAND.some(([x]) => x === k)) return;
    const v = t.value === 'yes' ? true : t.value === 'no' ? false : null, was = store.get().automation.standing?.[k] ?? null; if (v === was) return;
    A.setAutomation({ standing: { [k]: v } }, 'owner');
    toast(`Saved: ${STAND.find(([x]) => x === k)[1].toLowerCase()}: ${standWord(v).toLowerCase()}, for uploads automation sets up.`, { kind: 'ok' });
  });
  $('[data-au-stand]', sec)?.addEventListener('submit', (e) => e.preventDefault());
  sec.querySelectorAll('[data-au-ask]').forEach(c => c.addEventListener('change', () => {
    const k = c.dataset.auAsk, what = k === 'firstOnPlatform' ? 'the first upload to a platform' : 'a take with a “Look at this” check';
    /* R40: the activity list named only "“Ask me first” rules": the store's line cannot say which rule changed, so this one does,
     * right after it, with what the rule now does (Overview shows the two as this one row) */
    const ASK_LINE = { firstOnPlatform: { on: 'Switched on “Ask me first” for the first upload to a platform: automation\'s first YouTube Shorts upload waits for you to send it',
        off: 'Switched off “Ask me first” for the first upload to a platform: automation may send its first YouTube Shorts upload without asking you' },
      anyLookAt: { on: 'Switched on “Ask me first” for any take with a “Look at this” check: such a take waits for you to send it',
        off: 'Switched off “Ask me first” for any take with a “Look at this” check: automation may send such a take without asking you' } };
    const save = (on) => { const why = A.setAutomation({ askBefore: { [k]: on } }, 'owner');
      if (!why) A.logAudit('owner', 'automation.ask', k, ASK_LINE[k][on ? 'on' : 'off'], '#/settings/automation');
      toast(why || `Saved: ${what} ${on ? 'asks you first' : 'no longer asks you first'}.`, { kind: why ? 'warn' : 'ok' }); };
    if (c.checked) { save(true); return; }
    /* R32: switching an "Ask me first" rule off lets automation send more by itself, so it is asked first, with what changes.
     * The box stays ticked until he says so; Escape (the dialog's first action) keeps asking. */
    c.checked = true;
    /* R39: what the change releases is the engine's own decision on the uploads really waiting, read as automation runs (paused:
     * as Resume leaves it), each take named with when it goes public (publish-demo.js ruleChangeSends); never written here */
    const d0 = store.get(), s0 = PUB.automationStatus(d0), on = s0.state === 'on', ch = PUB.ruleChangeSends(d0, { askBefore: { [k]: false } });
    const lines = (rows) => html`<ul class="au-dlg-list">${rows.map(r => raw(html`<li>${r.words}</li>`))}</ul>`;
    const goHtml = (ch.sends.length ? html`<p><strong>Then automation sends ${ch.sends.length === 1 ? 'this upload' : `these ${ch.sends.length} uploads`} without asking you:</strong></p>${raw(lines(ch.sends))}` : '')
      + (ch.later.length ? html`<p><strong>${ch.later.length === 1 ? 'This upload no longer waits' : `These ${ch.later.length} uploads no longer wait`} for you to send ${ch.later.length === 1 ? 'it' : 'them'}:</strong></p>${raw(lines(ch.later))}` : '')
      || html`<p>${ch.none}</p>`;
    const does = k === 'firstOnPlatform'
      ? 'Automation may then send its first YouTube Shorts upload by itself, without asking you: when nothing in its review needs you, it uploads the take as Private and sets it to go public at your next free posting window.'
      : 'Automation may then upload a take whose “Look at this” notes are still open, without asking you: as Private, set to go public at your next free posting window. The notes go out as they are.';
    confirmDialog({ title: 'Stop asking you first?', body: html`<p>${does}</p>${raw(goHtml)}<p class="small muted">${on ? 'Automation is on now, so this applies from its next run.' : s0.state === 'paused' ? 'Automation is paused now, so this applies once you resume it.' : `Automation is ${s0.word.toLowerCase()} now, so this applies once it is on and running.`} It never makes anything public right away, and never posts to TikTok. You can tick this again at any time.</p>`,
      actions: [{ label: 'Keep asking me', run: () => setTimeout(() => c.focus?.(), 0) }, { label: 'Stop asking', primary: true, run: () => save(false) }] });
  }));
}
/* ---- R36: the dialogs say what the engine's one answer says (publish-demo.js automationStatus / automationPlanFor), worked out
 * for the workspace as it would be after the change, never written by hand ---- */
/** The workspace as it would be after an automation change (a resume is written in the activity list, as the store writes it). */
function auAfter(d, patch, event = '') {
  const a = d.automation, now = new Date().toISOString();
  const aut = { ...a, ...patch, askBefore: { ...a.askBefore, ...(patch.askBefore || {}) } };
  return { ...d, automation: aut, audit: event ? [...(d.audit || []), { action: event, at: now, actor: 'owner', target: 'workspace', detail: '' }] : d.audit };
}
/* R37: a row is named as the Automation cards name it (project, with the YouTube title beside it when it differs: practice
 * copies share a title) */
/* R38: a row whose reason is a whole sentence ("Automation is paused, …") is set off from its name with a full stop, so the two
 * never read as one run-on line ("take B, version 1 Automation is paused"); "goes public …" still follows its name */
const auItems = (rows) => html`<ul class="au-dlg-list">${rows.map(r => raw(html`<li><strong>${r.name || `“${r.title}”`}</strong>${/^[A-Z]/.test(String(r.words || '')) ? '. ' : ' '}${r.words}</li>`))}</ul>`;
/* R38: a row of automationStatus (waiting, skipped, resumes), named as the Automation cards name it (project, YouTube title when
 * it differs, and the take and version), with the plan's own sentence */
const auRow = (d, x) => { const j = x.jobId ? (d.publishJobs || []).find(o => o.id === x.jobId) : null, v = (d.videos || []).find(o => o.id === x.videoId);
  const t = !j && v ? (v.variants || []).find(o => o.id === v.approvedVariantId) : null, tk = j ? jobTakeWords(d, j) : t ? `take ${t.label}, version ${t.version}` : '';
  return { title: x.title, name: `${x.name || `“${x.title}”`}${tk ? `, ${tk}` : ''}`, words: x.reason }; };
/* R39: a take he approved while automation was paused (publish-demo.js approvalsWhilePaused gives its project, take and version),
 * named as the paused card and "Left to you" name a row: the project, the YouTube title beside it when it differs (rowName), then
 * the take and version. It named only the project ("… (practice copy 3)"), so two copies read alike. The title is the one its
 * YouTube upload was set up with, else the take's own while it is still that version. */
const auPausedRow = (d, x) => { const v = (d.videos || []).find(o => o.id === x.videoId), t = (v?.variants || []).find(o => o.label === x.label);
  const j = t ? (d.publishJobs || []).filter(o => o.videoId === x.videoId && o.platform === 'youtube' && o.variantId === t.id && o.version === x.version).pop() : null;
  const title = j?.title || (t && t.version === x.version ? t.title : '') || x.project;
  return { title, name: `${PUB.rowName(x.project, title)}, take ${x.label}, version ${x.version}`, words: x.words }; };
const auSched = (st, d) => st.scheduled.map(x => { const j = (d?.publishJobs || []).find(o => o.id === x.jobId), tk = j ? jobTakeWords(d, j) : '';
  return { title: x.title, name: `${x.name || `“${x.title}”`}${tk ? `, ${tk}` : ''}`, words: `goes public ${x.at} · ${x.whoLine}.` }; });
/* R40: each upload automation already set up itself and still holds (its own open YouTube Shorts review, not sent yet), named
 * as the other rows (project, title, take and version), with what it waits for now: the engine's own sentence (automationPlanFor)
 * when that upload is the one it acts on, else that it waits for him. The Pause dialog says what pausing does to each. */
/* R40 (Pause): with `paused` (the workspace as pausing leaves it), each row says what pausing does to that take, in the engine's own
 * words for a paused automation (automationPlanFor's resume: "When you resume it, automation carries on with take B, version 1 but
 * does not upload it yet. Automation is waiting for you: …"), so he can tell from the dialog what happens to the take it holds. */
const auHeld = (d, paused = null) => (d.publishJobs || []).filter(j => j.auto && j.platform === 'youtube' && ['review', 'ready', 'held'].includes(j.status) && !j.confirmedAt).map(j => {
  const v = (d.videos || []).find(o => o.id === j.videoId), p = PUB.automationPlanFor(d, j.videoId), ti = j.title || v?.title || '';
  const mine = p.jobId === j.id && p.words, pp = mine && paused ? PUB.automationPlanFor(paused, j.videoId) : null;
  const words = !mine ? 'It waits for you on Publishing: it is not the take you approved last, so automation does not send it.'
    : pp && pp.jobId === j.id && pp.resume ? pp.resume : p.words;
  return { title: ti, name: `${PUB.rowName(v?.title || '', ti)}, ${jobTakeWords(d, j)}`, words }; });
/** Buttons of the Automation section (from the page's one click handler). Returns true when it handled the click. */
function automationClick(b, el, ctx) {
  const { store, toast } = ctx, A = store.ACTIONS, d = store.get(), a = d.automation, z = zoneWords(d), demo = d.mode === MODE.DEMO;
  const back = (k) => setTimeout(() => (el.querySelector(`[data-k="${k}"]`) || el.querySelector('#rs-automation'))?.focus({ preventScroll: false }), 0);
  if (b.dataset.auGoto) { const t = el.querySelector(`[data-k="${b.dataset.auGoto}"]`); if (t) { t.scrollIntoView({ block: 'center' }); t.focus({ preventScroll: true }); } return true; }
  if (b.matches('[data-au-addwin]')) {
    const w = { day: auNew.day, hour: auNew.hour };
    if (a.windows.some(x => x.day === w.day && x.hour === w.hour)) { toast(`${windowWords(w)} is already a window.`); return true; }
    const fromLive = auPrefill && auPrefill.day === w.day && auPrefill.hour === w.hour, src = fromLive ? auPrefill.from : ''; auPrefill = null; dropWindowParam();
    /* R47: the activity names the window and where it came from. The store's line says only "Changed automation: windows"; this one,
     * right after it, says which window, in his time zone, and, when Live filled it in, Live's own words for the estimate it rests on
     * (windowFromLive, worked out again now: the same words as the note that filled it in). Overview shows the two as this one row. */
    let fl = null; try { fl = src === 'live' ? LE.windowFromLive(d, { day: w.day, hour: w.hour, platform: 'youtube' }) : null; } catch (e) { console.warn('Live engine: window', e); }
    const line = fl?.ok ? `Added a posting window from Live's estimate (“Use this window”): ${fl.words.replace(/^RICHARD's estimated posting window: /, '')}. Times are ${z} time`
      : `Added a posting window: ${windowWords(w)}, ${z} time${fromLive ? src === 'live' ? `. It was filled in from a link from Live, but it is not one of RICHARD's estimated windows now` : '. It was filled in from the link you followed' : ''}`;
    const why = A.setAutomation({ windows: [...a.windows, w] }, 'owner');
    if (!why) A.logAudit('owner', 'automation.named', 'windows', line, '#/settings/automation');
    toast(why || `Added: ${windowWords(w)}${fromLive ? ', the window filled in from Live' : ''}.`, { kind: why ? 'warn' : 'ok' }); back('au-addwin'); return true;
  }
  if (b.dataset.auDelwin != null) {
    const i = Number(b.dataset.auDelwin), w = a.windows[i]; if (!w) return true;
    const why = A.setAutomation({ windows: a.windows.filter((_, j) => j !== i) }, 'owner');
    if (!why) A.logAudit('owner', 'automation.named', 'windows', `Removed a posting window: ${windowWords(w)}, ${z} time`, '#/settings/automation');
    toast(why || `Removed: ${windowWords(w)}.`, { kind: why ? 'warn' : 'ok' }); back('au-day'); return true;
  }
  if (b.matches('[data-au-on]')) {
    const miss = auMissing(d);
    if (miss.length) { auErr = 'missing'; const y0 = scrollY; render(el, { ...ctx, _painted: true }); scrollTo(0, y0); el.querySelector('#au-err')?.scrollIntoView({ block: 'nearest' }); back('au-on'); return true; }
    auErr = '';
    const y = d.connections.youtube, onDoc = auAfter(d, { enabled: true, paused: false, optedInAt: new Date().toISOString(), channelId: y.channelId }, 'automation.on'), onSt = PUB.automationStatus(onDoc);
    /* R39: the takes already approved that it will not pick up (approved before it is turned on, or with an upload already set up),
     * and the uploads of its own it would wait on, with the engine's own decision for each (automationStatus on the workspace as
     * turning it on leaves it), named and worded as the Automation card names them once it is on. The card said so only after. */
    const onLists = (onSt.waiting.length ? html`<p><strong>Waiting for you (${onSt.waiting.length}):</strong></p>${raw(auItems(onSt.waiting.map(x => auRow(onDoc, x))))}` : '')
      + (onSt.skipped.length ? html`<p><strong>Approved, and left to you (${onSt.skipped.length}):</strong></p>${raw(auItems(onSt.skipped.map(x => auRow(onDoc, x))))}` : '');
    confirmDialog({ title: 'Turn automation on?', body: html`<p>For <strong>${y.account}</strong>, YouTube Shorts only. You can pause it or turn it off at any time in Settings.</p>
        <h3 class="au-dlg-h">What it will do</h3><ul class="au-dlg-list">${auDoes(d, { dialog: true }).map(x => raw(html`<li>${x}</li>`))}</ul>
        <h3 class="au-dlg-h">Rules that apply from the start</h3><ul class="au-dlg-list">${onSt.rules.map(x => raw(html`<li>${x}</li>`))}<li>${spendWords(d)}</li></ul>
        ${raw(onSt.nextWords ? html`<p class="small">${onSt.nextWords}</p>${raw(weekLine(onDoc))}` : onSt.state === 'stopped' ? html`<p class="small"><strong>${onSt.headline}</strong></p>` : '')}
        ${raw(onLists ? html`<h3 class="au-dlg-h">Takes you already approved</h3>${raw(onLists)}` : '')}
        <h3 class="au-dlg-h">What it will never do</h3><ul class="au-dlg-list">${auNever(d).map(x => raw(html`<li>${x}</li>`))}</ul>
        <p class="small">You can change the “Ask me first” rules, your standing answers and the spend limits at any time, here in Settings, Automation.</p>
        <p class="small muted">${demo ? 'Demo: it is simulated, nothing leaves this browser, and it runs only while this page is open.' : 'It runs only while your PC is on.'}</p>`,
      actions: [{ label: 'Keep it off' }, { label: 'Turn automation on', primary: true, run: () => {
        const why = A.setAutomation({ enabled: true, channelId: store.get().connections.youtube.channelId }, 'owner');
        toast(why || 'Automation is on. It is in your activity list.', { kind: why ? 'warn' : 'ok' }); back(why ? 'au-on' : 'au-pause'); } }] });
    return true;
  }
  if (b.matches('[data-au-off]')) {
    const st = PUB.automationStatus(d), n = st.scheduled.length;
    confirmDialog({ title: 'Turn automation off?', body: html`<p>Tubeline stops starting reviews and scheduling uploads on its own. Every upload waits for you to confirm it on Publishing.</p>
        ${raw(n ? html`<p><strong>${PUB.scheduledWords(d).replace(/:.*$/, '.')}</strong></p>${raw(auItems(auSched(st, d)))}` : '')}`,
      actions: [{ label: 'Keep it on' }, { label: 'Turn automation off', primary: true, run: () => { A.setAutomation({ enabled: false }, 'owner'); toast('Automation is off.', { kind: 'ok' }); back('au-on'); } }] });
    return true;
  }
  if (b.matches('[data-au-pause]')) {
    const st = PUB.automationStatus(d), n = st.scheduled.length, pw = PUB.pauseWords(d);
    /* R40: the upload automation already set up and holds (its own review, not sent) is named first, with what pausing does to it;
     * the Resume and "Stop asking you first?" dialogs name it, and this one did not */
    const held = auHeld(d, auAfter(d, { paused: true, pausedAt: new Date().toISOString(), pausedReason: '' }, 'automation.pause'));
    /* an upload still being sent is not stopped by pausing: said, in the engine's words (pauseWords), never left out */
    const going = pw.sending?.length ? (n ? pw.line.slice(pw.line.indexOf('.') + 1).trim() : pw.line) : '';
    const dl = confirmDialog({ title: 'Pause automation?', body: html`<p>It stops all new automated work at once: nothing new is staged or scheduled until you resume it. A take you approve while it is paused stays yours to send, also after you resume it.</p>
        ${raw(held.length ? html`<p><strong>${held.length === 1 ? 'The upload automation already set up and is holding (not sent)' : `${held.length} uploads automation already set up and is holding (not sent)`}:</strong></p>${raw(auItems(held))}<p>Pausing keeps ${held.length === 1 ? 'it' : 'each one'} as it is: automation sends nothing until you resume it, and you can still review and send ${held.length === 1 ? 'it' : 'them'} yourself on Publishing.</p>` : '')}
        ${raw(n ? html`<p><strong>${PUB.scheduledWords(d).replace(/:.*$/, ':')}</strong></p>${raw(auItems(auSched(st, d)))}<p class="small">After you pause, ${n === 1 ? 'it is listed here with' : 'they are listed here, each with'} a Keep it private button.</p>` : going ? '' : '<p>Nothing is scheduled on YouTube right now.</p>')}
        ${raw(going ? html`<p>${going}</p>` : '')}
        <label class="au-dlg-label" for="au-reason">Why (optional, for your activity list)</label><input class="input" id="au-reason" maxlength="200" autocomplete="off">`,
      actions: [{ label: 'Not now' }, { label: 'Pause automation', primary: true, run: () => { const r = dl?.querySelector('#au-reason')?.value.trim() || '';
        A.pauseAutomation(r, 'owner'); toast('Automation is paused.', { kind: 'ok' }); back('au-resume'); } }] });
    return true;
  }
  if (b.matches('[data-au-resume]')) {
    /* R36: worked out for the workspace as it would be after resuming: what it then does, and every take approved while it was
     * paused, which stays his to send (automationPlanFor's own reason) */
    const after = auAfter(d, { paused: false }, 'automation.resume'), st = PUB.automationStatus(after), st0 = PUB.automationStatus(d);
    /* R37: every take he approved during this pause, from the activity list (publish-demo.js approvalsWhilePaused): one he already
     * sent by hand is said as sent, never left out, so the dialog never says he approved none when he did */
    const wp = PUB.approvalsWhilePaused(d);
    /* R38: exactly the takes Resume hands to automation, and the ones it leaves to him, from the engine's one decision while paused
     * (automationStatus: resumes, skipped), each with the sentence the paused card, Overview, the review screen and Studio show.
     * Never a promise the rule will not keep: a take approved before automation was turned on is left to him, and said so. */
    const inWp = new Set(wp.rows.map(x => x.videoId)), left = st0.skipped.filter(x => !inWp.has(x.videoId));
    confirmDialog({ title: 'Resume automation?', body: html`<p>${st.headline}</p>${raw(st.nextWords ? html`<p>${st.nextWords}</p>${raw(weekLine(after))}` : '')}
        ${raw(st0.resumes.length ? html`<p><strong>When you resume it, automation picks up ${st0.resumes.length === 1 ? 'this take' : `these ${st0.resumes.length} takes`}:</strong></p>${raw(auItems(st0.resumes.map(x => ({ ...auRow(d, x), words: x.resume || x.reason }))))}` : html`<p>Nothing is picked up when you resume it: no approved take is waiting for automation.</p>`)}
        ${raw(wp.rows.length ? html`<p><strong>${wp.head}</strong></p>${raw(auItems(wp.rows.map(x => auPausedRow(d, x))))}` : html`<p>${wp.none || 'You have approved no take since you paused automation.'}</p>`)}
        ${raw(left.length ? html`<p><strong>Left to you, also after you resume it (${left.length}):</strong></p>${raw(auItems(left.map(x => auRow(d, x))))}` : '')}
        ${raw(st.scheduled.length ? html`<p class="small">${PUB.scheduledWords(after)}</p>` : '')}
        <p>It still never makes anything public right away and never posts to TikTok.</p>`,
      actions: [{ label: 'Stay paused' }, { label: 'Resume automation', primary: true, run: () => { A.resumeAutomation('owner'); toast('Automation is on again.', { kind: 'ok' }); back('au-pause'); } }] });
    return true;
  }
  if (b.matches('[data-au-copy]')) {
    const id = A.copyExample?.('owner');
    if (!id) { toast('A practice copy could not be made: there is no example project, or 3 copies exist already.', { kind: 'warn' }); return true; }
    const v = store.get().videos.find(x => x.id === id);
    toast(`Made “${v?.title || 'a practice copy'}”. Make its three takes in Studio.`, { kind: 'ok' }); ctx.go('#/studio/' + id); return true;
  }
  if (b.dataset.auKeep) {
    const j = d.publishJobs.find(x => x.id === b.dataset.auKeep); if (!j) return true;
    const v = d.videos.find(x => x.id === j.videoId), T = j.title || v?.title || '';
    /* R36: "Demo record" only for the demo's own made-up records (platformRecord's who); his own upload in the demo is simulated */
    const who = PUB.platformRecord(d, j.videoId).entries.find(e => e.jobId === j.id)?.who || '';
    const demoLine = who === 'demo' ? 'Demo record, made up for the demo: nothing is really on YouTube, and nothing leaves this browser.'
      : j.demo || demo ? 'Demo: simulated. Nothing is really on YouTube, and nothing leaves this browser.' : '';
    /* R37: named as its row is (project, the YouTube title when it differs, and the take and version): practice copies share a title */
    const tk = jobTakeWords(d, j), named = `${v ? PUB.rowName(v.title, T) : `“${T}”`}${tk ? `, ${tk}` : ''}`;
    confirmDialog({ title: `Keep “${T}” private?`, body: html`<p><strong>${named}</strong></p><p>YouTube will not make it public at ${when(j.publishAt, d)} (${z} time). It stays Private on ${j.account || d.connections.youtube.account}: only you can see it, in YouTube Studio.</p>${raw(demoLine ? html`<p class="small muted">${demoLine}</p>` : '')}`,
      actions: [{ label: 'Leave it scheduled' }, { label: 'Keep it private', primary: true, run: () => { const why = A.cancelJob(j.id, 'owner'); toast(why || `“${T}” stays private. It is in your activity list.`, { kind: why ? 'warn' : 'ok' }); back('au-resume'); } }] });
    return true;
  }
  return false;
}

/** R34: "Disconnect …?" with what it changes. Escape (the first action) keeps it connected. */
function disconnectDialog(b, ctx) {
  const { store, toast } = ctx, d = store.get(), p = b.dataset.verify === 'no' ? 'youtube' : b.dataset.p, name = ({ youtube: 'YouTube', tiktok: 'TikTok', elevenlabs: 'ElevenLabs' })[p] || p;
  const c = d.connections[p] || {}, demo = d.mode === MODE.DEMO, not = b.dataset.verify === 'no';
  const vid = (j) => d.videos.find(x => x.id === j.videoId);
  /* R36: the releases already booked on YouTube, from the engine's one answer (automationStatus), with who set each up in its
   * words: "scheduled by you", "scheduled by Tubeline (automation)", or "demo record" only for the demo's own made-up records.
   * (Every job in the demo carries demo: true, so that flag called his own Moon upload a demo record.) Only ones YouTube has:
   * an upload still being sent is not "already scheduled on YouTube". */
  const sched = p === 'youtube' ? PUB.automationStatus(d).scheduled.filter(x => x.status === 'scheduled') : [];
  const open = d.publishJobs.filter(j => (j.platform || 'youtube') === p && ['review', 'ready', 'held'].includes(j.status) && vid(j)).length;
  const a = d.automation, autoOn = p === 'youtube' && a.enabled && !a.paused;
  const lines = [];
  if (sched.length) lines.push(html`<p><strong>${sched.length === 1 ? '1 upload is' : `${sched.length} uploads are`} already scheduled on YouTube and will still go public:</strong> YouTube does that by itself. While YouTube is disconnected, Tubeline cannot keep ${sched.length === 1 ? 'it' : 'them'} private for you.</p>
    ${raw(auItems(auSched({ scheduled: sched }, d)))}
    <p class="small">To stop one, keep it private on Publishing first, then disconnect.</p>`);
  if (open) lines.push(html`<p>${open === 1 ? '1 upload' : `${open} uploads`} not sent yet ${open === 1 ? 'waits' : 'wait'} until you connect ${name} again.</p>`);
  if (autoOn) lines.push(html`<p>Automation stays on but cannot send anything until YouTube is connected again.</p>`);
  if (p === 'youtube') lines.push(html`<p>Your channel numbers on Live and Overview stop refreshing.${c.verifiedChannelId ? ' When you connect again, you confirm the channel again.' : ''}</p>`);
  if (p === 'tiktok') lines.push(html`<p>Posting from your phone still works without it.</p>`);
  if (!lines.length) lines.push(html`<p>Nothing in your workspace waits on ${name} right now.</p>`);
  confirmDialog({ title: not ? `Is ${c.account || 'this'} not your channel? Disconnect YouTube?` : `Disconnect ${name}?`,
    body: html`${raw(lines.join(''))}<p class="small muted">${demo ? 'Demo: nothing leaves this browser, and no account is touched.' : 'You can connect it again at any time in Settings, Connections.'}</p>`,
    actions: [{ label: 'Keep it connected', run: () => setTimeout(() => b.isConnected && b.focus(), 0) },
      { label: `Disconnect ${name}`, primary: true, run: () => { disconnect(store, p);
        toast(not ? 'Disconnected YouTube. Connect again and pick the right channel on Google\'s screen.' : `Disconnected ${name}${demo ? ' (demo)' : ''}.${sched.length ? ` ${sched.length === 1 ? 'Its scheduled upload still goes' : 'Scheduled uploads still go'} public at ${sched.length === 1 ? 'its time' : 'their times'}.` : ''}`, { kind: 'ok' });
        setTimeout(() => document.querySelector(`[data-provider="${p}"] [data-conn="connect"]`)?.focus(), 0); } }] });
}

/* ---------- confirmations ----------
 * R24: ui.dialog now runs the chosen action the moment its button is pressed (on submit), exactly once, after the dialog is
 * closed and gone, so the R23 workaround here (its own submit handler) is gone. Cancel / Keep it only close it; Escape too. */
/* R40: "Turn automation on?" opened scrolled to the bottom, its heading out of view: the browser puts the focus on the first button
 * (the safe one, at the foot) and scrolled the whole dialog down to it. Now the heading and the buttons stay in view and only the
 * body scrolls (app.css .au-dlg); it opens at its first line. A body taller than its box takes the focus instead of the button (a
 * named region, so the arrow keys read on and Tab goes to the buttons); one that fits keeps the browser's own first focus. Escape
 * still runs the first action, the safe one. */
const confirmDialog = ({ title, body, actions = [] }) => {
  const d = dialog({ title, body, actions }); if (!d) return d;
  d.classList.add('au-dlg');
  const b = d.querySelector('.dlg-body'); if (!b) return d;
  const fit = () => {
    if (!b.isConnected) return;
    const over = b.scrollHeight > b.clientHeight + 4;
    b.classList.toggle('is-over', over); b.classList.toggle('is-end', !over || b.scrollTop + b.clientHeight >= b.scrollHeight - 4);
    if (over && !b.hasAttribute('tabindex')) {
      b.tabIndex = 0; b.setAttribute('role', 'region');
      b.setAttribute('aria-label', `${title}: details. Use the arrow keys to read on; Tab goes to the buttons.`);
      if (d.contains(document.activeElement) && document.activeElement !== b) b.focus({ preventScroll: true });
    }
    b.scrollTop = 0;
  };
  b.addEventListener('scroll', () => b.classList.toggle('is-end', b.scrollTop + b.clientHeight >= b.scrollHeight - 4), { passive: true });
  fit(); requestAnimationFrame(fit);
  return d;
};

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
  /* Wave 7: the voice recordings and chosen audio files on this device go too (its dialog says so); a failure never stops the reset */
  try { await (await voiceover())?.deleteAll?.(); } catch (e) { console.warn('The voice recordings could not be deleted', e); }
  const clear = () => { try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) { const k = sessionStorage.key(i); if (k && k !== ENTRY_KEY) sessionStorage.removeItem(k); }
    sessionStorage.setItem(NOTE_KEY, 'Demo data reset: fresh made-up data, and setup starts again.');
  } catch { /* storage blocked: the reload still starts every page fresh */ } };
  clear(); addEventListener('pagehide', clear);   // again after pages that save their place as the page unloads (Research)
  history.replaceState(null, '', location.pathname + location.search + '#/setup');
  location.reload();
}

/* ---------- Wave 7: voice recordings on this device (docs/WAVE7-BRIEF.md section 6) ----------
 * Recordings and chosen audio files live in this browser only (voiceover.js, IndexedDB tl-voice-v1), never in the workspace document,
 * so nothing here goes through the store or writes an activity line. Counted when the page is drawn (reading only); deleted only
 * when he confirms. voiceover.js is loaded on the side: a missing module never stops Settings drawing. */
const voiceover = () => import('../voiceover.js').catch((e) => { console.warn('voiceover.js', e); return null; });
let voUsage = null;   // { count, bytes, recordings, files } last read, or { error: true }
let VOM = null;       // voiceover.js once loaded (R63: its usageWords counts recordings and audio files apart)
/** R63: the words for what is kept on this device, from voiceover.js usageWords (the one function): line, ask (the confirm
 *  question, each kind counted: "Delete the 2 audio files you chose on this device?"), done. */
const voSay = (u) => { try { if (typeof VOM?.usageWords === 'function') return VOM.usageWords(u); } catch { /* the plain words below */ }
  return { line: !u ? 'Voice recordings and audio files on this device: counting them…' : u.error ? 'Voice recordings and audio files on this device: Tubeline could not read them in this browser.' : !u.count ? 'Voice recordings and audio files on this device: none.' : `Voice recordings and audio files on this device: ${u.count}, ${((Number(u.bytes) || 0) / 1e6).toFixed(1)} MB.`,
    ask: u?.count === 1 ? 'Delete the one voice recording or audio file on this device?' : `Delete all ${u?.count || 0} recordings or audio files on this device?`, done: `Deleted ${u?.count || 0} ${u?.count === 1 ? 'item' : 'items'} from this device.` }; };
const voWords = (u) => voSay(u).line;
function voFill(root) {
  const n = root?.querySelector('[data-vo-usage]'), b = root?.querySelector('[data-vo-delete]'), w = voWords(voUsage);
  if (n && n.textContent !== w) n.textContent = w;
  if (b) { const off = !voUsage || voUsage.error || !voUsage.count; if (off) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }
}
async function voRefresh(root) {
  const m = await voiceover();
  if (m) VOM = m;
  try { const u = m?.usage ? await m.usage() : null; voUsage = u ? { count: Math.max(0, Number(u.count) || 0), bytes: Math.max(0, Number(u.bytes) || 0), recordings: Math.max(0, Number(u.recordings) || 0), files: Math.max(0, Number(u.files) || 0) } : { error: true }; }
  catch (e) { console.warn('voiceover.usage', e); voUsage = { error: true }; }
  voFill(root);
}

/* ---------- Wave 8: Brands and accounts, and the personal-account guard (docs/WAVE8-BRIEF.md B7) ----------
 * His personal TikTok and Instagram (and any handle he marks) are never connected, posted to or shown in the switcher. The list
 * keeps handles only, never a password. Brand accounts are added, paused and started again here; every refusal is the action's own
 * sentence. In the demo nothing connects: adding an account only writes its handle in this browser. */
const ACCT_NAME = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };
let acctMsg = null;   // {kind: 'err'|'ok', text}: the answer to the last Mark as personal, kept across repaints
let acctDraft = { platform: 'tiktok', handle: '' };
let clockMsg = null;   // Wave 9: the answer to the last Save of "Your phone's clock" ({kind, text}), kept across repaints
/** Wave 9: "Your phone's clock": a place list, the current one first, saved with setPhoneClock (its refusal shown as is). R75: places in
 *  plain words (shell.placeName), the common ones first, and a search through every place (shell.clockPlaces). */
let clockQuery = '';   // R75: what he typed in "Find a place", kept across repaints
const clockOptions = (cur, list) => list.map(p => `<option value="${esc(p.tz)}"${p.tz === cur ? ' selected' : ''}>${esc(p.words)}</option>`).join('');
const clockFound = (q, n) => q.trim() ? (n ? `${n} ${n === 1 ? 'place matches' : 'places match'} “${q.trim()}”.` : `No place matches “${q.trim()}”. Try a city or a country, for example London or Japan.`) : 'Common places. Type a city or a country to find any other.';
function phoneClockHtml(d) {
  const cur = SCH.phoneTz(d), list = clockPlaces(cur, clockQuery), shown = list.length ? list : clockPlaces(cur, '');
  const msg = clockMsg ? `<p class="rs-msg ${clockMsg.kind === 'err' ? 'rs-warn' : 'rs-ok'}" id="rs-clock-msg" role="${clockMsg.kind === 'err' ? 'alert' : 'status'}">${esc(clockMsg.text)}</p>` : '<p class="rs-msg" id="rs-clock-msg" role="status" hidden></p>';
  return `<div class="rs-conns rs-conns-1"><div class="rs-conn" id="rs-clock"><div class="rs-conn-head"><h3>Your phone’s clock</h3></div>
      <p class="rs-small">${esc(SCH.quietHours(d).words)}${d.schedule?.phoneTz ? '' : ` Until you pick one, Tubeline uses ${esc(placeName(SCH.PHONE_TZ_DEFAULT))}, your phone’s usual clock.`}</p>
      <form class="rs-form" data-clock-form novalidate aria-label="Your phone’s clock">
        <div><label for="rs-clock-find">Find a place</label><input type="search" class="input" id="rs-clock-find" data-k="clock-find" autocomplete="off" placeholder="A city or a country" value="${esc(clockQuery)}" aria-describedby="rs-clock-found"></div>
        <p class="rs-small" id="rs-clock-found" role="status">${esc(clockFound(clockQuery, list.length))}</p>
        <div><label for="rs-clock-tz">Where your phone is</label><select id="rs-clock-tz" name="tz" data-k="clock-tz" aria-describedby="rs-clock-msg">${clockOptions(cur, shown)}</select></div>
        <p class="rs-small">Now: ${esc(placeName(cur))}.</p>
        ${msg}
        <div class="rs-row"><button type="submit" class="btn btn-primary rs-sm" data-k="clock-save">Save</button></div>
      </form></div></div>${phoneFolderHtml(d)}`;
}   // what he typed in the Mark as personal form, kept across repaints
/** R85 (reviewers R84: the Time zone answer said every time used it while Today and the Calendar used his phone's clock): when the two
 *  differ, the answer's row says which clock his phone is on now, and links to it. */
function tzPhoneNote(d) {
  const ph = SCH.phoneTz(d), tz = d.profile?.timezone;
  return tz && ph !== tz ? `<p class="rs-small">Your phone’s clock is set to ${esc(placeName(ph))} now, so Today and the Calendar show that time. <a href="#/settings/accounts">Change your phone’s clock</a></p>` : '';
}
let folderMsg = null;   // R80: the answer to the last Pick the folder ({kind, text}), kept across repaints
/** R80 (owner, 13 Dec 2026): "iCloud Drive folder": where finished videos for his phone go (Tubeline › <brand> › <date>) and how the Mac's
 *  copy is deleted, by itself (R83), once it is posted on every account he did not skip. The words are schedule.phoneFolder's. In the demo: words only, no button (there
 *  are no files; nothing is ever saved or deleted). In his own workspace: Pick the folder (Chrome or Edge), js/icloud.js. */
function phoneFolderHtml(d) {
  const pf = SCH.phoneFolder(d), msg = folderMsg ? `<p class="rs-msg ${folderMsg.kind === 'err' ? 'rs-warn' : 'rs-ok'}" id="rs-folder-msg" role="status">${esc(folderMsg.text)}</p>` : '<p class="rs-msg" id="rs-folder-msg" role="status" hidden></p>';
  return `<div class="rs-conns rs-conns-1"><div class="rs-conn" id="rs-folder"><div class="rs-conn-head"><h3>iCloud Drive folder</h3>${pf.state === 'demo' ? chip('Demo: no files', 'demo') : pf.state === 'picked' ? chip('Picked', 'ok') : chip('Not picked', 'warn')}</div>
      ${pf.groups ? pf.groups.map(g => `<p class="rs-small" style="margin:var(--sp-2, 8px) 0 0"><strong>${esc(g.title)}</strong></p><ul class="rs-small" style="margin:0;padding-left:1.2em">${g.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`).join('') : pf.lines ? `<ul class="rs-small" style="margin:0;padding-left:1.2em">${pf.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : `<p class="rs-small">${esc(pf.words)}</p>`}${pf.how ? `<p class="rs-small">${esc(pf.how)}</p>` : ''}
      ${msg}
      ${pf.button ? `<div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-folder-pick data-k="folder-pick">${esc(pf.button)}</button>${pf.state === 'picked' ? '<button type="button" class="btn btn-ghost rs-sm" data-folder-forget data-k="folder-forget">Forget this folder</button>' : ''}</div>` : ''}</div></div>`;
}
/** The brand's logo tile: its initials on its colour (until Wave 13 designs real logos). Colour only here, never as text colour. */
export const logoTile = (b, px = 30) => `<span aria-hidden="true" style="display:inline-grid;place-items:center;flex:none;width:${px}px;height:${px}px;border-radius:${b?.logo?.shape === 'round' ? '50%' : '8px'};background:${esc(b?.logo?.colour || '#4A4A52')};color:#fff;font:700 ${Math.round(px * 0.4)}px/1 var(--display)">${esc(b?.logo?.initials || '?')}</span>`;
/** The guard's line (brands.guardState, the one judge), for Connections and the Accounts section: red while a brand account clashes. */
export function guardLineHtml(d, { link = true } = {}) {
  const g = BR.guardState(d);
  return `<p class="rs-msg ${g.clash.length ? 'rs-bad' : g.on ? 'rs-ok' : 'rs-warn'}" data-guard-line><strong>Personal-account guard:</strong> ${esc(g.words)}${link ? ' <a href="#/settings/accounts">Your personal accounts</a>' : ''}</p>`;
}
const tagOf = (x) => x?.example ? chip('Example', 'demo') : x?.demo ? chip('Demo', 'demo') : '';
/* R71: an account's words are brands.js's: its health chip (healthOf, the one judge), its label (accountLabel: an account on his
 * personal list is never named by its handle, as in the switcher and Publishing) and whether it is on that list (isPersonalClash).
 * Such an account shows no connection words: nothing is planned or posted for it, so "Connected (demo)" beside "never connected" is gone. */
function accountRow(d, b, p, canRemove = false) {
  const a = BR.accountOn(d, b.id, p);
  if (!a) return `<li><div><strong>${ACCT_NAME[p]}</strong><span class="au-by rs-small">Not added</span></div><button type="button" class="btn btn-ghost rs-sm" data-acct-add data-brand="${esc(b.id)}" data-p="${p}" data-k="acct-add-${esc(b.id)}-${p}" aria-label="Add ${aAn(ACCT_NAME[p])} account to ${esc(b.name)}">Add an account</button></li>`;
  const pers = BR.isPersonalClash(d, a), t = BR.todayOf(d, a), h = BR.healthOf(a, d), label = BR.accountLabel(d, a);
  const word = pers ? 'On your personal list' : h.word, kind = pers ? 'bad' : h.kind;
  const conn = pers ? 'Nothing is planned or posted for it' : BR.accountConnection(d, a) === 'connected' ? `Connected${a.demo ? ' (demo)' : ''}` : 'Not connected';
  /* R79: and, when some of today's number can no longer go up, that too (richard.paceToday: the account page's and Brands home's answer) */
  const pace = pers || a.paused ? null : paceToday(d, a);
  const bits = [t.words, pace?.short || '', BR.rampToday(a).words, conn].filter(Boolean);
  const why = pers ? 'Paused: nothing is planned or posted for it. Its handle is on your personal list; take it off that list to start it again.' : a.paused ? `Paused since ${pausedSince(d, a)}: ${BR.pausedWhy(d, a).replace(/([^.!?])$/, '$1.')}` : a.health?.state !== 'ok' && a.health?.why ? a.health.why : '';
  const held = BR.heldWords(t.list, d);
  const btn = pers ? '' : a.paused ? `<button type="button" class="btn btn-ghost rs-sm" data-acct-resume="${esc(a.id)}" data-k="acct-resume-${esc(a.id)}" aria-label="Start ${esc(label)} of ${esc(b.name)} again">Start again</button>`
    : `<button type="button" class="btn btn-ghost rs-sm" data-acct-pause="${esc(a.id)}" data-k="acct-pause-${esc(a.id)}" aria-label="Pause ${esc(label)} of ${esc(b.name)}">Pause</button>`;
  /* R73: an account made from a Wave 1-7 connection changes only in Settings > Connections, so it has no Remove (brands.removeWords) */
  const rm = canRemove && !BR.removeWords(d, a).refuse ? `<button type="button" class="btn btn-ghost rs-sm" data-acct-remove="${esc(a.id)}" data-k="acct-remove-${esc(a.id)}" aria-label="${pers ? `Remove the ${esc(ACCT_NAME[p])} account of ${esc(b.name)}` : `Remove ${esc(label)} from ${esc(b.name)}`}">Remove</button>` : '';   /* R86: never "Remove TikTok: on your personal list from …" */
  return `<li><div><a href="#/b/${esc(b.slug)}/${p}" style="color:inherit"><strong>${esc(label)}</strong></a> ${chip(word, kind)}<span class="au-by rs-small">${esc(bits.join(' · '))}</span>${why ? `<span class="au-by rs-small">${esc(why)}</span>` : ''}${held ? `<span class="au-by rs-small">${esc(held)}</span>` : ''}</div><span class="rs-row" style="margin:0">${btn}${rm}</span></li>`;
}
/** R71: what his personal list says about one handle, true of the brand accounts too: "never connected" only while no brand
 *  account has that handle; otherwise which brand account it is, and that it is paused (nothing is planned or posted for it). R72: it may
 *  have posted before he marked it, so it never says "never posted to". */
function personalRowWords(d, x) {
  const hit = (d.accounts || []).filter(a => a.handle === x.handle);
  if (!hit.length) return 'Never connected to or posted to.';
  return `${andList(hit.map(a => `${BR.brandById(d, a.brandId)?.name || 'A brand'}’s ${ACCT_NAME[a.platform]} account`))} ${hit.length === 1 ? 'has' : 'have'} this handle: paused, nothing is planned or posted for ${hit.length === 1 ? 'it' : 'them'}, and ${hit.length === 1 ? 'it is' : 'they are'} listed only as “on your personal list”.`;
}
function accountsHtml(d, canRemove = false) {
  const demo = d.mode === MODE.DEMO, list = d.personalAccounts || [], groups = BR.googleGroups(d);
  const pers = list.map(x => `<li><div><strong>${ACCT_NAME[x.platform] || x.platform} ${esc(x.handle)}</strong> ${x.demo ? chip('Demo', 'demo') : ''}<span class="au-by rs-small">${esc(personalRowWords(d, x))}</span></div><button type="button" class="btn btn-ghost rs-sm" data-unmark="${esc(x.id)}" data-k="unmark-${esc(x.id)}" aria-label="Remove ${esc(x.handle)} from your personal list">Remove</button></li>`).join('');
  const msg = acctMsg ? `<p class="rs-msg ${acctMsg.kind === 'err' ? 'rs-warn' : 'rs-ok'}" id="rs-pers-msg" role="${acctMsg.kind === 'err' ? 'alert' : 'status'}">${esc(acctMsg.text)}</p>` : '<p class="rs-msg" id="rs-pers-msg" role="status" hidden></p>';
  const opt = (v, l, cur) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`;
  const brands = BR.growthOrder(d).map(b => {
    const g = groups.find(x => x.name === b.googleGroup);
    return `<div class="rs-conn" data-brand-card="${esc(b.id)}"><div class="rs-conn-head">${logoTile(b)}<h3><a href="#/b/${esc(b.slug)}" style="color:inherit">${esc(b.name)}</a></h3>${tagOf(b)}</div>
      <p class="rs-small">${esc([b.niche, b.language, BR.tzWords(b.timeZone), `Google login: ${b.googleGroup}`].filter(Boolean).join(' · '))}${g?.over ? '' : ''}</p>
      ${g?.over ? `<p class="rs-msg rs-warn">${esc(g.words)}</p>` : ''}
      <ul class="au-list">${['youtube', 'tiktok', 'instagram'].map(p => accountRow(d, b, p, canRemove)).join('')}</ul></div>`;
  }).join('');
  return `${demo ? '<p class="rs-small">Demo: brands, handles and numbers are made up. Adding a brand or an account only writes it in this browser; nothing is connected and nothing is posted.</p>' : ''}
    <div class="rs-conns rs-conns-1"><div class="rs-conn" id="rs-personal"><div class="rs-conn-head"><h3>Your personal accounts (never used)</h3>${chip(BR.guardState(d).chip, BR.guardState(d).clash.length ? 'bad' : BR.guardState(d).on ? 'ok' : 'warn')}</div>
      <p class="rs-small">Tubeline never connects to or posts to these, and shows them only here. Adding one as a brand account is refused. Handles only: never a password.</p>
      ${guardLineHtml(d, { link: false })}
      ${list.length ? `<ul class="au-list">${pers}</ul>` : '<p class="rs-small">None yet. Add your personal TikTok and Instagram handles so Tubeline can refuse them.</p>'}
      <form class="rs-form" data-personal-form novalidate aria-label="Mark a handle as personal">
        <div class="au-two"><div><label for="rs-pers-p">Platform</label><select id="rs-pers-p" name="platform">${opt('tiktok', 'TikTok', acctDraft.platform)}${opt('instagram', 'Instagram', acctDraft.platform)}${opt('youtube', 'YouTube', acctDraft.platform)}</select></div>
        <div><label for="rs-pers-h">Handle</label><input id="rs-pers-h" name="handle" autocomplete="off" spellcheck="false" placeholder="@yourname" value="${esc(acctDraft.handle)}" aria-describedby="rs-pers-msg"></div></div>
        ${msg}
        <div class="rs-row"><button type="submit" class="btn btn-primary rs-sm" data-k="mark-personal">Mark as personal</button></div>
      </form></div></div>
    ${phoneClockHtml(d)}
    <h3 class="rs-h4" id="rs-brand-accts">Brand accounts</h3>
    <p class="rs-small">Each brand has one YouTube channel, one TikTok account and one Instagram account. A video goes only to its own brand's accounts. Pausing stops only that one account; the brand's other accounts keep going.</p>
    <div class="rs-conns">${brands || '<p class="rs-small">No brands yet.</p>'}</div>
    <div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-brand-add data-k="brand-add">Add a brand</button><button type="button" class="btn btn-ghost rs-sm" data-acct-add data-k="acct-add">Add an account</button><a class="btn btn-ghost rs-sm" href="#/brands">Open Brands</a></div>`;
}
/** A dialog with a form whose main button runs `act` first: on a refusal the dialog stays open and shows the action's sentence;
 *  on '' it closes and `done` runs. Enter in a text field presses the main button (the form's first button is Cancel, the safe
 *  choice Escape runs). Cancel comes first. */
function formDialog({ title, body, okLabel, act, done }) {
  const d = confirmDialog({ title, body, actions: [{ label: 'Cancel' }, { label: okLabel, primary: true, run: () => done?.() }] });
  if (!d) return d;
  const err = d.querySelector('[data-dlg-err]'), okBtn = d.querySelector('.dlg-actions button[value="1"]');
  d.addEventListener('submit', (e) => {
    if (e.submitter !== okBtn) return;
    const why = act(d);
    if (!why) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (err) { err.textContent = why; err.hidden = false; }
    (d.querySelector('[aria-invalid="true"]') || d.querySelector('input, select'))?.focus();
  }, true);
  d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input:not([type=checkbox]):not([type=radio])')) { e.preventDefault(); okBtn?.click(); } });
  return d;
}
const zonesList = () => { try { return Intl.supportedValuesOf('timeZone'); } catch { return ['UTC', 'Europe/London', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles']; } };
const nowIn = (z) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: z, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()); } catch { return ''; } };
function addBrandDialog(ctx) {
  const d0 = ctx.store.get(), groups = BR.googleGroups(d0), z0 = d0.profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  /* R75: places in plain words, the common ones first (shell.clockPlaces), then every other place by name */
  const common = clockPlaces(z0, '').map(p => p.tz), zones = [...common, ...zonesList().filter(z => !common.includes(z) && !/^Etc\//.test(z)).sort((x, y) => placeName(x).localeCompare(placeName(y)))];
  const newG = `Google login ${groups.length + 1}`;
  const body = `<div class="rs-form" style="margin:0">
    <label for="ab-name">Name</label><input id="ab-name" name="name" maxlength="60" autocomplete="off">
    <label for="ab-niche">Niche</label><input id="ab-niche" name="niche" maxlength="120" autocomplete="off" placeholder="For example: beginner home workouts">
    <label for="ab-lang">Language</label><input id="ab-lang" name="language" maxlength="30" value="English" autocomplete="off">
    <label for="ab-tz">Time zone</label><select id="ab-tz" name="timeZone" aria-describedby="ab-tz-now">${zones.map(z => `<option value="${esc(z)}"${z === z0 ? ' selected' : ''}>${esc(placeName(z))}</option>`).join('')}</select>
    <p class="rs-small" id="ab-tz-now" aria-live="polite" style="margin:0">Local time there now: ${esc(nowIn(z0))}</p>
    <label for="ab-rules">Rules</label><select id="ab-rules" name="rules">${Object.entries(BR.RULE_NAMES).map(([k, v]) => `<option value="${k}"${k === 'general' ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
    <label for="ab-g">Google login</label><select id="ab-g" name="googleGroup" aria-describedby="ab-g-words">${groups.map(g => `<option value="${esc(g.name)}">${esc(g.name)} (${esc(g.words)})</option>`).join('')}<option value="${esc(newG)}">A new Google login</option></select>
    <p class="rs-small" id="ab-g-words" style="margin:0">One Google login holds 3 or 4 brands' YouTube channels, so one lost login can't take every channel.</p>
    <p class="rs-msg rs-warn" data-dlg-err role="alert" hidden></p></div>`;
  let made = '';
  const dlg = formDialog({ title: 'Add a brand', body, okLabel: 'Add brand',
    act: (d) => { const v = (n) => d.querySelector(`[name="${n}"]`)?.value || ''; const name = v('name').trim();
      const why = ctx.store.ACTIONS.addBrand({ name, niche: v('niche'), language: v('language'), timeZone: v('timeZone'), rules: v('rules'), googleGroup: v('googleGroup') });
      if (why) d.querySelector('#ab-name')?.setAttribute('aria-invalid', String(/name/i.test(why))); else made = name; return why; },
    done: () => { ctx.toast(`Added the brand ${made}${ctx.store.get().mode === MODE.DEMO ? ' (demo)' : ''}. Add its accounts below.`, { kind: 'ok' }); } });
  const tzS = dlg?.querySelector('#ab-tz'), tzP = dlg?.querySelector('#ab-tz-now');
  tzS?.addEventListener('change', () => { tzP.textContent = `Local time there now: ${nowIn(tzS.value)}`; });
  dlg?.querySelector('#ab-name')?.focus();
}
function addAccountDialog(ctx, { brandId = '', platform = '' } = {}) {
  const d0 = ctx.store.get(), brands = BR.growthOrder(d0);
  if (!brands.length) { ctx.toast('Add a brand first.', { kind: 'warn' }); return; }
  /* R72: opened from a "Not added" row it starts on that brand and platform; opened from the general button it starts on the first
   * brand that still lacks an account, on that platform, never on a full brand (where any add is refused) */
  const PFS = ['youtube', 'tiktok', 'instagram'], open = brands.find(b => PFS.some(p => !BR.accountOn(d0, b.id, p)));
  const b0 = (brandId && brands.some(b => b.id === brandId)) ? brandId : (open || brands[0]).id, p0 = PFS.includes(platform) ? platform :(['youtube', 'tiktok', 'instagram'].find(p => !BR.accountOn(d0, b0, p)) || 'youtube');
  const body = `<div class="rs-form" style="margin:0">
    <p class="rs-small" style="margin:0">Each brand gets one YouTube channel, one TikTok account and one Instagram account. Your personal accounts are refused.${d0.mode === MODE.DEMO ? ' Demo: only the handle is written in this browser; nothing is connected.' : ' Nothing is connected yet: connecting comes once the platform approves Tubeline.'}</p>
    <label for="aa-b">Brand</label><select id="aa-b" name="brandId">${brands.map(b => `<option value="${esc(b.id)}"${b.id === b0 ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select>
    <label for="aa-p">Platform</label><select id="aa-p" name="platform">${['youtube', 'tiktok', 'instagram'].map(p => `<option value="${p}"${p === p0 ? ' selected' : ''}>${ACCT_NAME[p]}</option>`).join('')}</select>
    <label for="aa-h">Handle</label><input id="aa-h" name="handle" autocomplete="off" spellcheck="false" placeholder="@yourbrand" aria-describedby="aa-err">
    <p class="rs-msg rs-warn" id="aa-err" data-dlg-err role="alert" hidden></p></div>`;
  let made = '';
  const dlg = formDialog({ title: 'Add an account', body, okLabel: 'Add account',
    act: (d) => { const v = (n) => d.querySelector(`[name="${n}"]`)?.value || '';
      const why = ctx.store.ACTIONS.addAccount({ brandId: v('brandId'), platform: v('platform'), handle: v('handle') });
      d.querySelector('#aa-h')?.setAttribute('aria-invalid', String(!!why));
      if (!why) { const b = BR.brandById(ctx.store.get(), v('brandId')); made = `${ACCT_NAME[v('platform')]} ${BR.accountOn(ctx.store.get(), b?.id, v('platform'))?.handle || ''} to ${b?.name || 'the brand'}`; }
      return why; },
    done: () => ctx.toast(`Added ${made}. Nothing was connected.`, { kind: 'ok' }) });
  dlg?.querySelector('#aa-h')?.focus();
}
function pauseDialog(ctx, id) {
  const d0 = ctx.store.get(), a = BR.accountById(d0, id); if (!a) return;
  const b = BR.brandById(d0, a.brandId);
  const body = `<p>Only this account stops. ${esc(b?.name || 'The brand')}'s other accounts keep going.</p>
    <div class="rs-form" style="margin:0"><label for="pa-why">Why? For example: a warning from TikTok</label><input id="pa-why" name="why" maxlength="240" autocomplete="off"></div>
    <p class="rs-msg rs-warn" data-dlg-err role="alert" hidden></p>`;
  const dlg = formDialog({ title: `Pause ${BR.handleWords(a)}?`, body, okLabel: 'Pause',
    act: (d) => ctx.store.ACTIONS.pauseAccount(id, (d.querySelector('#pa-why')?.value || '').trim() || 'Paused by you'),
    done: () => { ctx.toast(`Paused ${BR.handleWords(a)}. ${b?.name || 'The brand'}'s other accounts keep going.`, { kind: 'ok' }); setTimeout(() => document.querySelector(`[data-k="acct-resume-${CSS.escape(id)}"]`)?.focus({ preventScroll: true }), 0); } });
  dlg?.querySelector('#pa-why')?.focus();
}
/** Wave 8 presses in the Accounts section. true when handled. */
function accountsClick(b, el, ctx) {
  const A = ctx.store.ACTIONS;
  if (b.matches('[data-brand-add]')) { addBrandDialog(ctx); return true; }
  if (b.matches('[data-acct-add]')) { addAccountDialog(ctx, { brandId: b.dataset.brand || '', platform: b.dataset.p || '' }); return true; }
  if (b.dataset.acctPause) { pauseDialog(ctx, b.dataset.acctPause); return true; }
  if (b.dataset.acctRemove && typeof A.removeAccount === 'function') { const id = b.dataset.acctRemove, d0 = ctx.store.get(), a = BR.accountById(d0, id); if (!a) return true;
    /* R73: the same words as the Account page (brands.removeWords); planned posts are cancelled in the same press, as it says */
    const w = BR.removeWords(d0, a); if (w.refuse) { ctx.toast(w.refuse, { kind: 'warn' }); return true; }
    confirmDialog({ title: w.title, body: html`<p>${w.body}</p>`,
      actions: [{ label: w.keep }, { label: w.ok, primary: true, run: () => { const why = A.removeAccount(id, { cancelPlanned: w.planned > 0 });
        ctx.toast(why || w.done, { kind: why ? 'warn' : 'ok' });
        if (!why) setTimeout(() => el.querySelector(`[data-brand-card="${CSS.escape(a.brandId)}"] [data-acct-add]`)?.focus({ preventScroll: true }), 0); } }] });
    return true; }
  if (b.dataset.acctResume) { const id = b.dataset.acctResume, a = BR.accountById(ctx.store.get(), id), why = A.resumeAccount(id);
    ctx.toast(why || `Started ${BR.handleWords(a)} again.`, { kind: why ? 'warn' : 'ok' });
    if (!why) setTimeout(() => el.querySelector(`[data-k="acct-pause-${CSS.escape(id)}"]`)?.focus({ preventScroll: true }), 0);
    return true; }
  if (b.dataset.unmark) { const id = b.dataset.unmark, x = (ctx.store.get().personalAccounts || []).find(p => p.id === id); if (!x) return true;
    const clash = (ctx.store.get().accounts || []).filter(a => a.handle === x.handle && a.paused);
    confirmDialog({ title: `Take ${x.handle} off your personal list?`, body: html`<p>Tubeline would no longer refuse ${x.handle}. Only do this if it is not your personal account.</p>${raw(clash.length ? html`<p>${andList(clash.map(a => `The ${BR.ACCOUNT_NAME[a.platform]} account of ${BR.brandById(ctx.store.get(), a.brandId)?.name || 'a brand'}`))} ${clash.length === 1 ? 'stays' : 'stay'} paused until you start ${clash.length === 1 ? 'it' : 'them'} again.</p>` : '')}`,
      actions: [{ label: 'Keep it' }, { label: 'Remove it', primary: true, run: () => { const why = A.unmarkPersonal(id); acctMsg = null;
        ctx.toast(why || `Took ${x.handle} off your personal list.`, { kind: why ? 'warn' : 'ok' }); setTimeout(() => el.querySelector('#rs-pers-h')?.focus({ preventScroll: true }), 0); } }] });
    return true; }
  return false;
}
function wireAccounts(sec, ctx) {
  /* R80: the iCloud Drive folder (Live only: the demo shows no button). Picking needs his press; the action's sentence is shown as is. */
  const done = (why, ok) => { folderMsg = why ? { kind: 'err', text: why } : { kind: 'ok', text: ok }; ctx.view?.update?.(ctx.el, { ...ctx, doc: ctx.store.get() }, 'accounts'); sec.ownerDocument.querySelector('[data-k="folder-pick"]')?.focus({ preventScroll: true }); };
  sec.querySelector('[data-folder-pick]')?.addEventListener('click', () => { import('../icloud.js').then(m => m.pickFolder(ctx.store)).then((why) => done(why, `Picked: ${ctx.store.get().schedule?.folder?.name || 'the folder'}.`)); });
  sec.querySelector('[data-folder-forget]')?.addEventListener('click', () => done(ctx.store.ACTIONS.setPhoneFolder(''), 'Forgotten. Today tells you which file to delete again.'));
  const cf = sec.querySelector('[data-clock-form]');
  /* R75: the search filters the place list in place (no repaint, so typing keeps its focus); the current place stays picked when it matches */
  /* R87: once he changes the place again, the last Saved line no longer describes the form: it goes (the "Now:" line names the saved clock) */
  const clearClockMsg = () => { if (!clockMsg) return; clockMsg = null; const m = cf.querySelector('#rs-clock-msg'); if (m) { m.textContent = ''; m.hidden = true; m.className = 'rs-msg'; m.setAttribute('role', 'status'); } };
  cf?.querySelector('#rs-clock-tz')?.addEventListener('change', clearClockMsg);
  cf?.querySelector('#rs-clock-find')?.addEventListener('input', (e) => {
    clearClockMsg(); clockQuery = e.target.value; const sel = cf.elements.tz, cur = sel.value, list = clockPlaces(SCH.phoneTz(ctx.store.get()), clockQuery);
    const shown = list.length ? list : clockPlaces(SCH.phoneTz(ctx.store.get()), '');
    sel.innerHTML = clockOptions(shown.some(p => p.tz === cur) ? cur : shown[0]?.tz, shown);
    const f = cf.querySelector('#rs-clock-found'); if (f) f.textContent = clockFound(clockQuery, list.length);
  });
  cf?.addEventListener('submit', (e) => {
    e.preventDefault();
    const tz = cf.elements.tz.value, why = ctx.store.ACTIONS.setPhoneClock(tz);
    clockMsg = why ? { kind: 'err', text: why } : { kind: 'ok', text: `Saved: ${placeName(tz)}.` };   /* R86: the card above already says the quiet hours */ if (!why) clockQuery = '';
    ctx.view?.update?.(ctx.el, { ...ctx, doc: ctx.store.get() }, 'accounts');
    sec.ownerDocument.getElementById('rs-clock-tz')?.focus({ preventScroll: true });
  });
  const f = sec.querySelector('[data-personal-form]'); if (!f) return;
  f.addEventListener('input', () => { acctDraft = { platform: f.elements.platform.value, handle: f.elements.handle.value }; });
  f.addEventListener('change', () => { acctDraft = { platform: f.elements.platform.value, handle: f.elements.handle.value }; });
  /* R78: putting a handle on his personal list pauses every brand account with that handle (store.markPersonal). Like taking a
   * handle off the list, that asks first: "Not now" comes first, so Escape changes nothing. A handle no brand account uses is only
   * added to the never-use list, which pauses nothing, so it is added at once. Which accounts it pauses: markWouldPause. */
  const markNow = (platform, handle, hit) => {
    const why = ctx.store.ACTIONS.markPersonal({ platform, handle });
    if (why) { acctMsg = { kind: 'err', text: why }; acctDraft = { platform, handle }; }
    else { const h = (ctx.store.get().personalAccounts || []).at(-1)?.handle || handle; acctDraft = { platform, handle: '' };
            /* R72: the brand account is named by brand and platform, never by its handle (it is on his personal list now) */
      acctMsg = { kind: 'ok', text: `${h} is on your personal list: never used.${hit.length ? ` ${pausedNames(ctx.store.get(), hit)} ${hit.length === 1 ? 'is' : 'are'} paused now: nothing is planned or posted for ${hit.length === 1 ? 'it' : 'them'}.` : ''}` }; }
    ctx.view?.update?.(ctx.el, { ...ctx, doc: ctx.store.get() }, 'accounts');
    /* the answer is read out (role alert or status); focus stays in the handle field, ready for the next one */
    sec.ownerDocument.getElementById('rs-pers-h')?.focus({ preventScroll: true });
  };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const platform = f.elements.platform.value, handle = f.elements.handle.value, d0 = ctx.store.get();
    const hit = markWouldPause(d0, handle);
    if (!hit.length) { markNow(platform, handle, hit); return; }
    acctDraft = { platform, handle };
    const h = normHandle(handle), one = hit.length === 1;
    confirmDialog({ title: `Put ${h} on your personal list?`,
      body: html`<p>${pausedNames(d0, hit)} ${one ? 'uses' : 'use'} this handle. ${one ? 'It is' : 'They are'} paused at once: nothing is planned or posted for ${one ? 'it' : 'them'} until you take the handle off your personal list and start ${one ? 'it' : 'them'} again.</p>`,
      actions: [{ label: 'Not now', run: () => setTimeout(() => sec.ownerDocument.getElementById('rs-pers-h')?.focus({ preventScroll: true }), 0) },
        { label: one ? 'Put it on the list and pause it' : 'Put it on the list and pause them', primary: true, run: () => markNow(platform, handle, markWouldPause(ctx.store.get(), handle)) }] });
  });
}
/** R78: the brand accounts that putting `handle` on his personal list would pause: the ones brands.isPersonalClash would match
 *  once it is on the list and that are not paused yet (store.markPersonal pauses exactly those). Read by the question and the answer. */
function markWouldPause(doc, handle) {
  const h = normHandle(handle); if (!h) return [];
  const after = { ...doc, personalAccounts: [...(doc.personalAccounts || []), { handle: h }] };
  return (doc.accounts || []).filter(a => !a.paused && BR.isPersonalClash(after, a) && !BR.isPersonalClash(doc, a));
}
/** Brand accounts named by brand and platform, never by handle ("Home Fit Basics’s TikTok account and ..."). */
const pausedNames = (doc, list) => andList(list.map(a => `${BR.brandById(doc, a.brandId)?.name || 'A brand'}’s ${ACCT_NAME[a.platform]} account`));

function render(el, ctx) {
  const { store, params, toast, go } = ctx, d = store.get(), A = store.ACTIONS, p = d.profile, demo = d.mode === MODE.DEMO;
  const missing = new Set(missingFields(store, d).map(f => f.k));
  const rows = SETUP_FIELDS.map(f => {
    const val = fieldValue(p, f.k);
    if (editing === f.k) return `<li class="rs-sum-row rs-editing"><form class="rs-form rs-field" data-field="${f.k}" aria-label="Edit ${esc(f.label)}" novalidate>
        <h3>${esc(f.label)}</h3><p class="rs-small">${esc(whyFor(f.k))}</p><p class="rs-msg rs-draft" data-draft-note role="status" hidden></p>${fieldInputs(f.k, p)}${f.k === 'timezone' ? '<p class="rs-msg rs-tz-note" data-tz-note role="status" aria-live="polite" hidden></p>' : ''}
        <p class="rs-msg rs-warn" id="rs-err-${f.k}" data-field-err role="alert"${fieldErr?.k === f.k ? '' : ' hidden'}>${fieldErr?.k === f.k ? esc(fieldErr.text) : ''}</p>
        <div class="rs-row"><button class="btn btn-primary rs-sm" type="submit" data-k="save">Save</button><button class="btn btn-ghost rs-sm" type="button" data-cancel data-k="cancel">Cancel</button></div></form></li>`;
    return `<li class="rs-sum-row"><div><h3>${esc(f.label)}</h3><p class="rs-val">${answerHtml(d, f.k, missing)}</p>${usedInHtml(f.k)}${f.k === 'timezone' ? tzPhoneNote(d) : ''}${hasRealDraft(d, f.k) ? '<p class="rs-small rs-draft-hint"><strong>Not saved yet:</strong> you started changing this answer. Press Edit to finish or discard it.</p>' : ''}</div>
      <button type="button" class="btn btn-ghost rs-sm" data-edit="${f.k}" data-k="edit-${f.k}" aria-label="Edit ${esc(f.label)}">Edit</button></li>`;
  }).join('');

  /* R17: the same page header as Research, Studio, Publishing and Live (grey eyebrow, h1 at the same place), so moving
   * between pages never jumps. css/richard.css gives Settings and Privacy the shared page frame inside the workspace. */
  const markup = html`<section class="page rs-page rs-settings" aria-labelledby="rs-settings-h">
    <div class="page-head"><div><div class="eyebrow">Settings</div><h1 id="rs-settings-h">Your workspace settings</h1>
      <p class="muted">${demo ? 'Demo workspace: everything here stays in this browser.' : 'Private beta: saved to your account.'} <a href="#/privacy">Privacy</a></p></div>${raw(demo ? demoBadge() : '')}</div>

    <nav class="rs-toc" aria-label="On this page"><a href="#/settings/answers">Your answers</a><a href="#/settings/connections">Connections</a><a href="#/settings/accounts">Brands and accounts</a><a href="#/settings/automation">Automation</a><a href="#/settings/voice">Voice</a><a href="#/settings/learning">What RICHARD learned</a><a href="#/settings/workspace">Workspace</a></nav>

    <h2 id="rs-answers" tabindex="-1">Your answers</h2>
    <p class="rs-small">${d.setup.done ? 'Setup is finished.' : finishedBefore(d) ? 'You started setup again and have not finished it. Your answers below are kept and still used.' : 'Setup is not finished yet.'} <a href="#/setup">${d.setup.done ? 'See the setup summary' : 'Continue setup'}</a></p>
    <ul class="rs-sum">${raw(rows)}</ul>

    <h2 id="rs-connections" tabindex="-1">Connections</h2>
    ${raw(demo ? '<p class="rs-small">Demo: connecting only pretends. No account is touched and nothing leaves this browser.</p>' : '')}
    ${raw(guardLineHtml(d))}
    <div class="rs-conns">${raw(connCard(d, 'youtube'))}${raw(connCard(d, 'tiktok'))}${raw(connCard(d, 'elevenlabs'))}</div>

    <h2 id="rs-accounts" tabindex="-1">Brands and accounts</h2>
    ${raw(accountsHtml(d, typeof A.removeAccount === 'function'))}

    <h2 id="rs-automation" tabindex="-1">Automation</h2>
    <p class="rs-small">Hands-off publishing for YouTube Shorts. It is off unless you turn it on, it asks before it starts, and you can pause it at any time.</p>
    ${raw(auPainted = automationHtml(d))}

    <h2 id="rs-voice" tabindex="-1">Voice</h2>
    <div class="rs-conns rs-conns-1" data-voice-slot>${raw(voiceHtml(d))}</div>

    <h2 id="rs-learning" tabindex="-1">What RICHARD learned</h2>
    <p class="rs-small">What your feedback on takes has taught RICHARD so far, and how it is used.</p>
    ${raw(learnedHtml(d))}

    <h2 id="rs-workspace" tabindex="-1">Workspace</h2>
    <div class="rs-conns">
      ${raw(demo ? `<div class="rs-conn"><h3>Demo data</h3><p class="rs-small">Start over with the made-up channel. Your answers and changes in this browser are replaced.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-reset data-k="reset">Reset demo data</button><button type="button" class="btn btn-ghost rs-sm" data-leave data-k="leave">Leave the demo</button></div></div>`
        : `<div class="rs-conn"><h3>Account</h3><p class="rs-small" id="rs-acct">Signed in.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-signout data-k="signout">Sign out</button></div></div>`)}
      <div class="rs-conn" id="rs-vo"><h3>Voice recordings</h3><p class="rs-small" data-vo-usage>${voWords(null)}</p><p class="rs-small">Your own recordings and any audio file you chose for a video file. They stay in this browser on this device and are never sent anywhere.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-vo-delete data-k="vo-delete" aria-describedby="rs-vo-n">Delete all recordings</button></div><p class="rs-small" id="rs-vo-n">${VF_UNTOUCHED(d)}</p></div>
      <div class="rs-conn"><h3>Setup</h3><p class="rs-small">Go through the questions again. Your answers are kept.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-restart data-k="restart">Restart setup</button></div></div>
      <div class="rs-conn"><h3>Privacy</h3><p class="rs-small">What Tubeline keeps, where, and how to delete it.</p><div class="rs-row"><a class="btn btn-ghost rs-sm" href="#/privacy">Read the privacy page</a></div></div>
    </div>
  </section>`;
  /* the production engine saves every few seconds while takes are made: leave the page alone when nothing on it changed,
   * so an open list or a half-typed answer is never rebuilt under the owner */
  if (ctx._painted && el._html === markup && el.firstElementChild) return;
  el._html = markup; el.innerHTML = markup;
  voFill(el); voRefresh(el);

  const sec = el.firstElementChild;
  const form = $('form[data-field]', sec);
  if (form) {
    wireField(form);
    /* Unsaved typing is kept as a draft (same store as setup), so a reload or a repaint never loses it. */
    const k0 = form.dataset.field, base = snapVals(form), draft = liveDraft(store, k0, base);
    if (draft) { restoreForm(form, { vals: draft.vals }); const n = $('[data-draft-note]', form); n.hidden = false;
      n.innerHTML = '<span>This shows the change you started earlier. It is not saved as your answer until you press Save.</span> <button type="button" class="btn btn-ghost rs-sm" data-discard data-k="discard">Discard it</button>'; }
    wireDraft(form, store, k0, base);
    /* Wave 5: picking another time zone says, before Save, how the posting windows move (and that Live's windows follow it) */
    const tzNote = $('[data-tz-note]', form);
    if (tzNote) { const show = () => { let z = ''; try { const rf = readField('timezone', form); z = rf.error ? '' : rf.patch?.timezone || ''; } catch { z = ''; }   // one Save would refuse says nothing here
        const w = zoneMoveHtml(store.get(), z); if (tzNote._w !== w) { tzNote._w = w; tzNote.innerHTML = w; } tzNote.hidden = !w; };
      form.addEventListener('change', show); form.addEventListener('input', show); show(); }
    form.addEventListener('submit', (e) => { e.preventDefault(); const k = form.dataset.field, { patch, error, focus } = readField(k, form);
      if (error) { fieldErr = { k, text: error }; const m = $('[data-field-err]', form); if (m) { m.textContent = error; m.hidden = false; } else toast(error, { kind: 'warn' });
        const g = focus && focus.matches?.('fieldset') ? focus : null; if (g) { g.setAttribute('aria-describedby', m?.id || ''); g.setAttribute('aria-invalid', 'true'); }
        focusIn(focus || form); return; }
      const before = form.closest('li')?.getBoundingClientRect().top;
      /* R19: one action, one verb. Saving an answer here logs it exactly as setup's summary does ('Set “Question” to “…”'), and,
       * as there, pressing Save on an answer as it was records nothing and says so */
      const p0 = store.get().profile, changed = changedPart(patch, p0, k);
      editing = ''; fieldErr = null; form.dataset.done = '1'; putDraft(store, k, null); leaveDeep(k);
      if (changed) { const zw = changed.timezone ? zoneMoveWords(store.get(), changed.timezone) : '';
        A.setProfile(changed, 'owner', profileDetail(changed, p0, 'Set'));
        /* R48: the zone he saved over, so a posting window that matched Live there can say it no longer does (noLongerLive) */
        if (changed.timezone && p0.timezone && changed.timezone !== p0.timezone) A.setUi({ zoneWas: { from: p0.timezone, to: changed.timezone, at: new Date().toISOString() } });
        toast(zw && (store.get().automation.windows || []).length ? `Saved. Your posting windows keep their clock times, now in ${zoneLabel(changed.timezone)} time. See Settings, Automation.` : 'Saved.', { kind: 'ok' }); }
      else { render(el, { ...ctx, _painted: true }); toast('No change to save.'); }
      const back = () => { const b = $(`[data-k="edit-${k}"]`, el); if (b && document.activeElement !== b) keepPlace(el, k, before, b); };
      back(); requestAnimationFrame(back); });
  }
  /* R34: Disconnect (and "No, use another", which disconnects YouTube too) asks first, with what it changes: an upload already
   * scheduled on YouTube still goes public at its time, and Tubeline cannot keep it private while YouTube is disconnected.
   * Caught before setup.js's own click handler (capture), which runs it only once he says so. */
  sec.addEventListener('click', (e) => {
    const b = e.target.closest('[data-conn="disconnect"], [data-verify="no"]'); if (!b || !sec.contains(b)) return;
    e.stopPropagation(); e.preventDefault();
    disconnectDialog(b, ctx);
  }, true);
  wireConnections(sec, { store, toast });
  wireAutomation(sec, { store, toast });
  wireAccounts(sec, { ...ctx, el, view });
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
    if (automationClick(b, el, ctx)) return;
    if (accountsClick(b, el, ctx)) return;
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
      confirmDialog({ title: 'Reset the demo data?', body: '<p>This replaces everything in the demo workspace in this browser with fresh made-up data. Your setup answers here are cleared too. It cannot be undone.</p><p>Your voice recordings on this device are deleted too.</p>',
        actions: [{ label: 'Keep my demo' }, { label: 'Reset demo data', primary: true, run: () => freshDemo(store) }] });
      return;
    }
    if (b.matches('[data-vo-delete]')) {
      await voRefresh(el);
      const n = voUsage?.count || 0;
      if (!n) { toast(voUsage?.error ? 'Tubeline could not read the voice recordings in this browser.' : 'There are no voice recordings on this device.'); return; }
      const said = voSay(voUsage);   // R63: each kind counted ("2 audio files you chose" is never "2 voice recordings")
      confirmDialog({ title: voUsage?.files && !voUsage?.recordings ? (voUsage.files === 1 ? 'Delete the audio file you chose?' : 'Delete the audio files you chose?') : 'Delete all voice recordings?', body: html`<p>${said.ask} This can't be undone. ${VF_UNTOUCHED(store.get())}</p>`,
        actions: [{ label: n === 1 ? 'Keep it' : 'Keep them' }, { label: voUsage?.files && !voUsage?.recordings ? (n === 1 ? 'Delete it' : 'Delete them') : 'Delete all recordings', primary: true, run: async () => {
          let gone = 0, bad = false; try { const m = await voiceover(); gone = Number(await m?.deleteAll?.()) || 0; if (!m?.deleteAll) bad = true; } catch (e) { console.warn('voiceover.deleteAll', e); bad = true; }
          await voRefresh(el);
          toast(bad ? 'The recordings could not be deleted. Try again, or clear this site\'s data in your browser.' : said.done || `Deleted ${gone || n} ${(gone || n) === 1 ? 'item' : 'items'} from this device.`, { kind: bad ? 'warn' : 'ok' });
          el.querySelector('#rs-vo h3')?.setAttribute('tabindex', '-1'); el.querySelector('#rs-vo h3')?.focus(); } }] });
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
      /* Wave 5: a window filled in from Live: show it with its Add button focused, so one press adds it */
      const add = auPrefill && sk === 'automation' ? el.querySelector('[data-k="au-addwin"]') : null;
      if (add) { (el.querySelector('.au-wins') || add).scrollIntoView({ block: 'center' }); add.focus({ preventScroll: true }); return; }
      const btn = q ? el.querySelector(`[data-k="edit-${q}"]`) : null, row = btn?.closest('li'), t = row || el.querySelector('#rs-' + sk); if (!t) return;
      t.scrollIntoView({ block: row ? 'center' : 'start' }); (btn || t).focus({ preventScroll: true });
    }, 0);
  }
}

/* R36: a link to the part of Settings already in the address (the “On this page” links, “Open Connections” in Automation's
 * “Not yet” box, the top bar's Connect) changes no address, so the router never ran and the page stayed where it was: pressing
 * Automation again after scrolling away from it did nothing. Such a press now does what following the link does: the page is
 * drawn for that address again and goes to the part it names (its heading focused, as a deep link does). */
let mounted = null;   // {el, ctx} while Settings is the page
const partOf = (h) => String(h || '').replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
if (typeof document !== 'undefined') document.addEventListener('click', (e) => {
  if (!mounted?.el.isConnected || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href^="#/settings/"]'); if (!a || (a.target && a.target !== '_self') || a.getAttribute('href') !== location.hash) return;
  const [id, ...params] = partOf(location.hash); if (id !== 'settings' || !SECTION[params[0]]) return;
  e.preventDefault(); deepSeq++;
  view.render(mounted.el, { ...mounted.ctx, doc: mounted.ctx.store.get(), params });
});

let onVoices = null, auTick = 0;
const view = {
  title: 'Settings',
  render(el, ctx) {
    mounted = { el, ctx };
    /* a new visit: no answer open, except the one a deep link (#/settings/answer/<question>) asks to change (R27) */
    /* R87 (reviewers R87: "Saved: UK (London)." was still shown on a later visit): the clock's Saved line is only for right after Save */
    editing = deepAnswer(ctx.params); fieldErr = null; auErr = ''; acctMsg = null; clockMsg = null;
    /* Wave 5: ?window=<day>-<hour> (Live's "Use this window") fills in the window being added; nothing is saved */
    const pw = ctx.params?.[0] === 'automation' ? parseWindowParam(ctx.query?.window) : null;
    const pf = String(ctx.query?.platform || 'youtube'), ref = pw && pf !== 'youtube' ? LE.windowFromLive(ctx.store.get(), { ...pw, platform: pf }) : null;
    auPrefill = !pw ? null : ref && !ref.ok ? { ...pw, from: 'live', refused: ref.why } : { ...pw, from: ctx.query.from || 'live' };
    if (pw && !auPrefill.refused) { auNew.day = pw.day; auNew.hour = pw.hour; }
    el._html = ''; render(el, ctx);
    /* R40: what the Automation section says also changes with time alone (a release time passing, the next window, "Last ran …"):
     * every few seconds while this page is open it is worked out again, and the page repainted only if that section changed */
    clearInterval(auTick); auTick = setInterval(() => { const m = mounted; if (!m?.el.isConnected) return;
      const d = m.ctx.store.get(); if (auPainted && auPainted !== automationHtml(d)) view.update(m.el, { ...m.ctx, doc: d }, 'tick'); }, 5000);
    /* voices often arrive a moment after the page opens: repaint the page when they do, keeping scroll and focus (an answer
     * being edited keeps its place) */
    if (synth && !onVoices) { onVoices = () => { if (el.isConnected) view.update(el, { ...ctx, doc: ctx.store.get() }, 'voices'); }; synth.addEventListener?.('voiceschanged', onVoices); }
  },
  destroy() { mounted = null; clearInterval(auTick); auTick = 0; stopSample(); if (synth && onVoices) synth.removeEventListener?.('voiceschanged', onVoices); onVoices = null; },
  update(el, ctx, why) {
    if (why === 'ui' && isDraftWrite()) return;
    /* the publishing engine moves jobs on every second while one is being sent: only the Automation section reads jobs, so the
     * page (and an open menu or a half-typed answer) is left alone unless that section would change. R40: the same for a new
     * activity-list entry (the engine's "stopped" and "runs again" lines, a pause, an approval are read by that section): it was
     * never repainted for one, so the card could keep saying what was no longer so until he left the page and came back */
    if (['publish', 'audit', 'tick'].includes(why) && auPainted && auPainted === automationHtml(ctx.store.get())) return;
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
