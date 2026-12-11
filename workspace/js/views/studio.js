/* Studio (Wave 3, builder D3; reworked for short vertical videos in round 15): every video from idea to approved take, and
 * one video's three takes.
 *
 * Tubeline makes only short vertical videos (9:16) for YouTube Shorts and TikTok (docs/SHORTS-BRIEF.md).
 *
 * List: videos grouped by their real state, each take's status in the same words as the take page ("ready, 2 checks need you").
 * Detail (#/studio/<vid>?take=<id>&finding=<id>):
 *   - a page 700px wide or more (a computer, and a 1024 x 768 window too): the phone-sized vertical player on the left, sized so
 *     the whole frame and its play buttons fit in the window, and kept in view while you scroll; on the right the title, the
 *     take switcher (with "Compare side by side": the three vertical covers and their facts), the next action and the review
 *     panel, then steps, title/description/cover, final checks and the inspectors. The switch follows the page's own width
 *     (.st-two, set here), not the window's, so a sidebar never squeezes the player under the fold.
 *   - narrower pages and phones: the breadcrumb and title, then the picture (the player, its frame and play buttons fitting
 *     between the top bar and the tab bar), then where the project stands (status and facts, as on a computer, before the
 *     takes), the A/B/C switcher (picking a take brings its player into view), the one next action, then the rest.
 *   Live per-step status (Retry on a failed step), "Watch first", feedback, Request changes with real edits, final checks with
 *   jump-to-moment and resolve, approval, and inspectors (costs, log, provenance, versions, script and sources).
 *
 * Live updates: the demo engine saves a step every half second or so. update() repaints only the regions whose content
 * changed, never the player (it gets player.update when its cut changes), and keeps focus, typed text and scroll. Covers are
 * drawn into empty slots after a region is painted, so a region's HTML (and so its "did it change?" test) never depends on the
 * cover's random SVG ids. All changes go through store.ACTIONS. Nothing here calls the network.
 */
import { html, raw, esc, chip, demoBadge, when, money, dialog } from '../ui.js';
import { scopeNote, ICONS, decorThumb, ago, uploadHold, STAGE_WORDS, VSTAGE_WORDS, isQueued, isOpenDraft, videoBucket, draftLink } from '../shell.js';
import { STAGES, JOB, SEVERITY, PLATFORMS, PLATFORM_NAMES } from '../contracts.js';
import { takeReady } from '../store.js';
import { mountPlayer, thumbnailSvg, formatTime, pictureSafety, pictureKey, sameDrawing, outOfDate } from '../player.js';
import { ready as seedsReady, seedFor, estimateSummary, demoInstead, takeSeconds, suggestFirst, costText, hashFor, FAIL_PREFIX, goodVoices,
  versionSteps, remakesFor, requestState, requestParts, takeStatusWords, humanWhat } from '../production-demo.js';
/* a namespace import: a missing name in richard.js must never stop Studio loading */
import * as RICHARD from '../richard.js';
/* the engine's wording helpers added in rounds 17 to 19 (the script note, claim badges, provenance, what the checks look at): by
 * namespace too, each with a fallback here, so a renamed helper never stops Studio loading */
import * as PD from '../production-demo.js';
const pd = (name) => (typeof PD[name] === 'function' ? PD[name] : null);
/* R30: what goes out on the owner's word, read by the very function Publishing and Overview read it with (shell.js ownWords), so
 * the approve dialog lists the same items, in the same words and the same count */
import * as SH from '../shell.js';
/* R45: experiments made on Live, said in the Live engine's own words (experimentsFor, experimentView), so Studio and Live agree */
import * as LE from '../live-demo.js';
/* R36: what is on YouTube and TikTok (platformRecord) and what automation does (automationPlanFor): the engine's one answer */
import * as PUB from '../publish-demo.js';
import * as TITLES from '../titles.js';
import * as MONEY from '../money.js';
/* Wave 7: the video file. export.js is the one judge of every file fact (fileState, fileWords, framePlan, fileName, sizeEstimate,
 * audioFit) and makes the file (makeFile); by namespace, each with a guard, so a renamed helper never stops Studio loading. The
 * voice recorder and audio-file dialogs (builder C) are loaded on their own, later: a broken recorder never stops Studio either. */
import * as EX from '../export.js';
let VO = {}, VOUI = {};
const voReady = Promise.all([import('../voiceover.js').then(m => { VO = m; }, (e) => console.warn('Studio: voice recordings could not be loaded', e)),
  import('../voiceover-ui.js').then(m => { VOUI = m; }, (e) => console.warn('Studio: the voice recorder could not be loaded', e))]);

/* ---------- css: index.html links css/studio.css; add it once if a page forgot ---------- */
(function ensureCss() {
  if (document.querySelector('link[href$="css/studio.css"]')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../css/studio.css', import.meta.url).href; document.head.append(l);
})();

/* Review tags in two groups: the parts of the take your thumbs are about, and how it felt. The words are the ones
 * "What RICHARD learned" counts, so they never change. */
const TAG_GROUPS = [['Which parts', 'What your thumbs up or down is about', ['Hook', 'Pace', 'Visuals', 'Voice', 'Facts', 'Length']],
  ['How it felt', 'Say what it was like', ['Too slow', 'Too fast', 'Clear', 'Confusing']]];
/* Narration speeds: the same five choices as Settings > Voice (the player's own speed is only for watching). */
const RATES = [[0.8, 'Slower (0.8×)'], [0.9, 'A little slower (0.9×)'], [1, 'Normal (1×)'], [1.1, 'A little faster (1.1×)'], [1.25, 'Faster (1.25×)']];

/* ---------- small helpers ---------- */
const R = raw;
const chev = () => raw(ICONS.chev.replace('<svg', '<svg class="chev"'));
const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const stageList = (ss) => list(ss.map(s => STAGE_WORDS[s]));
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const clock = (iso, doc) => when(iso, doc, { weekday: undefined, day: undefined, month: undefined, second: '2-digit' });
const wordCount = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const stepN = (s) => STAGES.indexOf(s) + 1;
const firstSentence = (s) => { const m = String(s || '').match(/^.*?[.!?](?=\s|$)/); return (m ? m[0] : String(s || '')).trim(); };
const hashtags = (s) => [...new Set(String(s || '').match(/#[\p{L}\p{N}_]+/gu) || [])];
/* Sentences from the demo engine, shown as written with two tidy-ups: a take's name always reads "Take A", and a quote that
 * ends its own sentence is not followed by a second full stop ("the seasons stay.”." reads "the seasons stay.”"). */
/* R22: two more. A quote with no full stop of its own that a new sentence follows gets one after it ("“Days of 8 Hours” No claim
 * says 8 Hours." read as one run-on sentence), and a message the engine had to cut short ("... Tubeline compares words, not…")
 * ends at its last whole sentence, never in the middle of one. */
const tidy = (s) => wholeSentences(String(s || '').replace(/\btake ([A-C])\b/g, 'Take $1').replace(/([.!?])”\./g, '$1”').replace(/([^.!?…\s])” (?=[A-Z“])/g, '$1”. '));
function wholeSentences(s) {
  if (!/[^”"]…$/.test(s)) return s;
  let end = -1; for (const m of s.matchAll(/[.!?][”"]?(?=\s)/g)) end = m.index + m[0].length;
  return end > s.length * 0.3 ? s.slice(0, end) : s;
}
/* review tags always in the order the panel shows them, whatever order they were picked in */
const TAG_ORDER = TAG_GROUPS.flatMap(g => g[2]);
const inOrder = (tags) => [...(tags || [])].sort((a, b) => ((TAG_ORDER.indexOf(a) + 1) || 99) - ((TAG_ORDER.indexOf(b) + 1) || 99));
/** A form field whose label points at its control (for=), so the control's name is the label alone: a label wrapped round a
 *  text box or a list would add the text typed in it, or the option chosen, to its name. */
const field = (id, label, control) => html`<div class="field"><label class="st-lab" for="${id}">${R(label)}</label>${R(control)}</div>`;
/* Cover text: 40 characters at most (contracts.js). Nothing is cut while you type: a live count says how many are left, and a
 * longer text is refused on Make, so a word is never saved cut in half. */
const COVER_MAX = 40;
const countWords = (n) => n > COVER_MAX ? `${n} of ${COVER_MAX} characters: ${plural(n - COVER_MAX, 'character', 'characters')} too many` : `${n} of ${COVER_MAX} characters`;
const coverInput = (id, bindTo, k, value, describedBy = '') => html`<input class="input" id="${id}" maxlength="200" data-bind="${bindTo}" data-k="${k}" data-count="${id}-n" value="${value}" aria-describedby="${(describedBy + ' ' + id + '-n').trim()}">
  <span class="xs st-count${[...String(value || '')].length > COVER_MAX ? ' is-over' : ''}" id="${id}-n">${countWords([...String(value || '')].length)}</span>`;
const coverTooLong = (text) => [...String(text || '').trim()].length > COVER_MAX;

/* The owner's answers, word for word as setup and Settings show them (richard.js). Platform names are plain text. */
function platformWords(doc) {
  if (typeof RICHARD.platformsLabel === 'function') return RICHARD.platformsLabel(doc?.profile || {});
  const l = (doc?.profile?.platforms || []).filter(p => PLATFORMS.includes(p));
  return (l.length ? l : PLATFORMS).map(p => PLATFORM_NAMES[p]).join(' and ');
}
function lengthWords(doc) {
  const n = Number(doc?.profile?.lengthSec) || 45;
  return typeof RICHARD.secondsLabel === 'function' ? RICHARD.secondsLabel(n) : `${n} seconds`;
}
const postsTo = (doc, p) => (doc?.profile?.platforms?.length ? doc.profile.platforms : PLATFORMS).includes(p);

/** A cover slot: filled with the take's 9:16 cover after the region is painted (see the note at the top). The slot's own
 *  attributes carry what the cover is drawn from, so a changed cover text repaints its region. Decorative where the words
 *  are shown next to it. */
const coverSlot = (t, cls = '') => html`<span class="st-cover ${cls}" data-cover="${t.id}" data-ck="${JSON.stringify([t.thumbnail?.text || '', t.thumbnail?.motif || '', t.thumbnail?.hue ?? '', t.title ? 1 : 0])}" aria-hidden="true"></span>`;
function fillCovers(box) {
  const doc = CTX?.store.get(); if (!doc || !box) return;
  box.querySelectorAll('[data-cover]').forEach(n => { if (n.firstChild) return; const t = doc.videos.flatMap(v => v.variants).find(x => x.id === n.dataset.cover); if (t) n.innerHTML = thumbnailSvg(t); });
}

/** Seconds store.editScene gives a scene for its words (about 2.5 a second, 3 to 120 seconds). */
const retime = (n) => Math.max(3, Math.min(120, Math.round(n / 2.5)));
/** How long a take runs: the length the final checks' length check uses (production-demo.js effSeconds: the longer of the planned
 *  cut and the narration estimate). R26: the side-by-side view said "Length 0:49" while the length check, Overview and Needs your
 *  attention said about 1:01 for a take narrated at 0.8×. Pass scenes and rate to ask about a change not made yet (Request
 *  changes). {planned, eff (whole seconds), rate, est (the estimate is longer than the cut), cut ("0:49"), short ("about 1:01"),
 *  long ("about 1:01 with the narration at 0.8× (Tubeline estimate); the planned cut is 0:49")}. */
function runLen(t, { scenes = null, rate = null } = {}) {
  const sc = scenes || t?.scenes || [], planned = sc.reduce((n, s) => n + (Number(s.dur) || 0), 0);
  const r = Number(rate) > 0 ? Number(rate) : (Number(pd('narrationRate')?.(t)) || (Number(t?.voice?.rate) > 0 ? Number(t.voice.rate) : 1));
  let eff = Math.max(planned, planned / r);
  if (!scenes && rate == null) { try { const e = Number(pd('effSeconds')?.(t)); if (Number.isFinite(e) && e > 0) eff = e; } catch { /* the rule above */ } }
  const secs = Math.round(eff), est = secs > planned, cut = formatTime(planned), now = formatTime(secs);
  return { planned, eff: secs, rate: r, est, cut, short: est ? `about ${now}` : cut,
    long: est ? `about ${now} with the narration at ${r}× (Tubeline estimate); the planned cut is ${cut}` : cut };
}
/** The take as it would run with new words for `sc` (and, in Request changes, the other scenes you changed and the speed chosen
 *  there): {L (runLen), others (other scenes changed)}. */
function pendingLen(t, sc, text, key) {
  const drafts = key === 'rc' && S?.rc ? S.rc.drafts || {} : {}; let others = 0;
  const scenes = (t?.scenes || []).map(x => {
    const w = x.id === sc?.id ? text : drafts[x.id];
    if (w == null || !String(w).trim() || String(w).trim() === x.text) return x;
    if (x.id !== sc?.id) others++;
    return { ...x, text: String(w).trim(), dur: retime(wordCount(w)) };
  });
  return { L: runLen(t, { scenes, rate: key === 'rc' && S?.rc ? Number(S.rc.rate) || 1 : null }), others, scenes };
}
/** Scene 1 is the hook: what the final checks' hook check (production-demo.js hookCheck, the one rule) would say with these
 *  words. R26: the hint said "3 seconds or shorter, or open with a question" while the check also wants the question short
 *  (8 words or fewer) and scene 1 at most 6 seconds, so a 54-word scene 1 that opened with a question was told it fit and then
 *  failed the hook check. {look, words}. */
const HOOK_RULE_WORDS = () => (typeof PD.HOOK_RULE === 'string' && PD.HOOK_RULE) || 'the first caption by half a second, and scene 1 at most 3 seconds, or 6 if it opens with a question of 8 words or fewer';
function hookWords(t, scenes) {
  let h = null; try { h = pd('hookCheck')?.({ ...t, scenes }) || null; } catch { h = null; }
  const rule = `Studio's hook rule: ${HOOK_RULE_WORDS()}.`;
  if (!h) return { look: false, words: `Scene 1 is the hook. ${rule}` };
  return { look: !h.pass, words: h.pass ? `Scene 1 is the hook: with these words the hook check passes. ${rule}` : `Scene 1 is the hook: with these words the hook check ${h.short}. ${rule}` };
}
/** Scene words as you type: store.editScene re-times an edited scene to its words. key: 'rc' (Request changes) or 'fix' (a
 *  final check's "Change scene N's words"). [level, sentence] */
function fitWords(text, t, sc, key) {
  const n = wordCount(text), d = Number(sc?.dur) || 0, nd = retime(n), wps = nd ? n / nd : 0;
  if (!n) return ['bad', 'A scene needs some words.'];
  if (wps > 4) return ['bad', `Too long for one scene: ${n} words would go by at ${wps.toFixed(1)} words a second even at the longest scene length (2 minutes). The final checks warn above 4 a second.`];
  const { L, others, scenes } = pendingLen(t, sc, text, key);
  const total = nd !== d || others ? ` The take would run ${L.short}${L.est ? ` (narration at ${L.rate}×, a Tubeline estimate; planned cut ${L.cut})` : ''}${others ? `, with your new words for ${plural(others, 'other scene', 'other scenes')} too` : ''}.` : '';
  const hook = t?.scenes?.[0]?.id === sc?.id ? hookWords(t, scenes) : null;
  const base = nd > d ? `${n} words: this scene will be re-timed from ${d} to ${nd} seconds so the captions stay readable (about 2.5 words a second).`
    : nd < d ? `${n} words: this scene will be re-timed from ${d} to ${nd} seconds (about 2.5 words a second).` : `${n} words: fits its ${d} seconds.`;
  /* a slower voice: the captions keep the scene's length, the voice likely runs past it (the length check's own estimate, d / rate) */
  const slow = !total && L.rate < 1 && Math.round(nd / L.rate) > nd ? ` At ${L.rate}× the voice would likely run about ${Math.round(nd / L.rate)} seconds here (Tubeline estimate; the captions keep ${nd}).` : '';
  const head = slow && nd === d ? `${n} words: right for its ${d} seconds of captions.` : base;
  return [nd > d || hook?.look ? 'warn' : 'ok', `${head}${total}${slow}${hook ? ' ' + hook.words : ''}`];
}
/** The line under Narration speed in Request changes, from the form as it is now (your new scene words and the speed chosen):
 *  R26, it said "(0:49 in all)" while the change you were making ran about 1:08. */
function rateNote(t) {
  const r = S?.rc; if (!r) return '';
  const scenes = t.scenes.map(sc => { const w = r.drafts?.[sc.id] ?? (sc.id === r.scene ? r.sceneText : sc.text); return String(w).trim() && String(w).trim() !== sc.text ? { ...sc, dur: retime(wordCount(w)) } : sc; });
  const mine = scenes.some((x, i) => x !== t.scenes[i]), L = runLen(t, { scenes, rate: Number(r.rate) || 1 });
  return `The scene lengths stay as they are whatever the speed: the planned cut is ${L.cut} in all${mine ? ' with your new scene words' : ''}. A faster voice would finish each scene early, a slower one would run past its end${L.est ? `: at ${L.rate}× the take runs about ${formatTime(L.eff)}, the Tubeline estimate the length check uses` : ''}. The voice itself is not measured.`;
}
/** The word counts that keep a scene at its length, as fitWords() rounds them ("9 to 11 words" for 4 seconds), so the label
 *  and the note under the box never disagree (R22: "fits about 10 words" over "11 words: fits its 4 seconds"). */
function fitRange(dur) {
  const d = Number(dur) || 0, eng = pd('sceneWordRange')?.(d);   // the engine's own rule when it has it (production-demo.js)
  const [lo, hi] = Array.isArray(eng) ? eng : [d <= 3 ? 1 : Math.ceil(2.5 * d - 1.25), Math.ceil(2.5 * d + 1.25) - 1];
  return lo <= 1 ? `up to ${hi} words` : `${lo} to ${hi} words`;
}
const fitHtml = (key, text, t, sc) => { const [k, m] = fitWords(text, t, sc, key);
  return html`<span class="st-fit st-fit-${k}" id="st-fit-${key}" data-fit="${key}" data-scene="${sc?.id || ''}" data-level="${k}">${m}</span>`; };

/** A description as text, exactly as he wrote it. R52: a web address he typed stays plain text, never a link that opens another
 *  site (the same as the link page address on the Money route): Tubeline does not open, preview or vouch for addresses he types.
 *  A long address may break anywhere (st-addr), so it never pushes the card wider than the screen. */
function descHtml(text) {
  const s = String(text || ''), re = /\bhttps?:\/\/[^\s<>"]+|\bwww\.[^\s<>"]+/gi; let out = '', i = 0, m;
  while ((m = re.exec(s))) { out += html`${s.slice(i, m.index)}<span class="st-addr">${m[0]}</span>`; i = m.index + m[0].length; }
  return out + html`${s.slice(i)}`;
}

/* ---------- facts about a take ---------- */
/** The take version a cost line or log entry belongs to: the newest version that existed when it was written. */
const verAt = (t, at) => t.history.reduce((n, h) => (h.at <= at && h.version > n ? h.version : n), 1);
/** Estimated cost of steps made again after a change (every line after the first for the same step and service). */
/* R31: a cost line's exact amount (production-demo.js exactAmount): totals add exact amounts and round once, so Take A's three
 * narrations (698, 701 and 698 characters × $0.08 per 1,000) are $0.17, not three rounded $0.06 */
const exactAmt = (c) => { try { const x = pd('exactAmount')?.(c); if (Number.isFinite(x)) return x; } catch { /* the stored amount */ } return Number(c?.amount) || 0; };
function remakeCost(t) {
  const seen = new Set(); let n = 0;
  for (const c of t.costs) { if (!c.estimate) continue; const k = c.stage + '|' + c.provider; if (seen.has(k)) n += exactAmt(c); else seen.add(k); }
  return n;
}
/** What changes since the estimate would add if made for real, take by take: the engine's changeCosts when it has it, else the
 *  same rule here (every estimate line after the first for the same step and service). {total, byTake: [{label, amount}], words}:
 *  words names each take it counts ("changes since: $0.30 more: Take A $0.12, Take B $0.18"). */
function changesSince(v) {
  try { const c = pd('changeCosts')?.(v); if (c && Array.isArray(c.byTake)) return { total: Number(c.total) || 0, byTake: c.byTake, words: c.words || '' }; } catch (e) { console.warn('changeCosts', e); }
  const exact = v.variants.map(t => ({ label: t.label, n: remakeCost(t) })).filter(x => Math.round(x.n * 100) > 0);
  const byTake = exact.map(x => ({ label: x.label, amount: Math.round(x.n * 100) / 100, exact: x.n })), total = Math.round(exact.reduce((n, x) => n + x.n, 0) * 100) / 100;
  const off = Math.round(byTake.reduce((n, x) => n + x.amount, 0) * 100) / 100 !== total;   // R31: as changeCosts says it
  const words = !total ? '' : byTake.length === 1 ? `changes since: ${money(total)} more, all for Take ${byTake[0].label}` : `changes since: ${money(total)} more: ${byTake.map((x, i) => `Take ${x.label} ${off ? `$${(Math.round(exact[i].n * 1000) / 1000).toFixed(3)}` : money(x.amount)}`).join(', ')}${off ? ', added before rounding to the cent' : ''}`;
  return { total, byTake, words };
}
const openBlocks = (t) => t.findings.filter(f => f.severity === SEVERITY.BLOCK && !f.resolved && f.version === t.version);
/** A step finished for an older version whose inputs did not change: still right for the new version. */
const kept = (t, s) => t.stages[s].status === JOB.DONE && t.stages[s].version < t.version && t.stages[s].inputHash === hashFor(t, s);
/** Steps that still have to be made for the take's current version. */
const pending = (t) => STAGES.filter(s => t.stages[s].status !== JOB.DONE || (t.stages[s].version < t.version && !kept(t, s)));
/** The cut of an earlier version that still holds for this one (a change to the cover, title or description only): the player
 *  plays it, and it can be rated. */
const cutKept = (t) => kept(t, 'assembly');
/** A take whose cut can be played now (the player's own rule, with a kept cut counted). */
const playable = (t) => !!t && !outOfDate(t, cutKept);
const everMade = (t) => STAGES.some(s => t.stages[s].version > 0);
const made = (t, s) => (t.stages[s]?.version || 0) > 0;
/** Where one take stands. words: the full sentence; short + detail: a short chip and the line under it (phones, the switcher). */
function takeState(t, v) {
  const failed = STAGES.find(s => t.stages[s].status === JOB.FAILED), needs = STAGES.find(s => t.stages[s].status === JOB.NEEDS_YOU);
  const running = STAGES.find(s => t.stages[s].status === JOB.RUNNING), ready = takeReady(t) && !pending(t).length;
  const remake = !ready && t.version > 1 && everMade(t);
  const doneN = STAGES.length - pending(t).length, blocks = openBlocks(t).length, approved = v.approvedVariantId === t.id;
  /* R29: the "Look at this" checks still open, counted as the final checks card counts them (checkCounts): Take B's card said
   * "Needs you · 1 check" while the Studio list said "1 check needs you and 2 to look at" */
  const looks = looksOf(v, t);
  const len = runLen(t).short, steps = `${doneN} of ${STAGES.length} steps`, need = plural(blocks, 'check needs', 'checks need') + ' you';
  let words, kind, short, detail;
  /* R22: a take that needs you keeps its length and version on its card like the others; its chip says only "Needs you", so it
   * fits a narrow card on one line, and the line under it says how many checks. R29: in the final checks' own words, both counts
   * ("1 needs you · 2 to look at · 0:55 · version 2"), so the card never leaves out what there is to look at */
  const nb = (x) => x.replace(/ /g, '\u00a0');   // "2 to / look at" and "version / 4" never split
  const needN = blocks ? nb(plural(blocks, 'needs you', 'need you')) : '', lookN = looks ? nb(`${looks} to look at`) : '', ver = `version\u00a0${t.version}`;
  const counted = (...xs) => [...xs, len, ver].filter(Boolean).join(' · '), lookTail = looks ? ` and ${looks} to look at` : '';
  if (approved && blocks) [words, kind, short, detail] = [`Approved, but ${plural(blocks, 'final check needs', 'final checks need')} you${lookTail}`, 'warn', 'Needs you', counted('Approved', needN, lookN)];
  else if (approved) [words, kind, short, detail] = [looks ? `Approved, ${looks} to look at` : 'Approved', 'ok', 'Approved', counted(lookN)];
  else if (failed) [words, kind, short, detail] = [`Stopped at ${STAGE_WORDS[failed]}`, 'bad', 'Stopped', `at ${STAGE_WORDS[failed]}`];
  else if (needs) [words, kind, short, detail] = [`${STAGE_WORDS[needs]} needs you`, 'warn', 'Needs you', STAGE_WORDS[needs]];
  else if (ready && blocks) [words, kind, short, detail] = [`Ready, ${need}${lookTail}`, 'warn', 'Needs you', counted(needN, lookN)];
  else if (ready) [words, kind, short, detail] = [looks ? `Ready, ${looks} to look at` : 'Ready to watch', 'ok', 'Ready', counted(lookN)];
  else if (remake) [words, kind, short, detail] = [`Making version ${t.version}`, 'info', `Making v${t.version}`, steps];
  else if (running || doneN > 0) [words, kind, short, detail] = ['Being made', 'info', 'Being made', steps];   // between two steps it is still being made
  else [words, kind, short, detail] = ['Waiting to start', 'idle', 'Waiting', 'Not started yet'];
  const waiting = words === 'Waiting to start';   // no step has started yet: never counted as "being made"
  return { failed, needs, running, ready, remake, doneN, blocks, looks, approved, waiting, words, kind, short, detail, next: STAGES.find(s => pending(t).includes(s)) };
}
/* ---- what you have watched (R24) ----
 * The player reports which seconds of a take's cut really played (player.js watched()); Studio keeps them with the workspace
 * (ui.studioWatched, through store.ACTIONS.setUi), per take and per cut, so a reload or another visit still knows. Approve and
 * the feedback panel say "You have not watched this take yet" from it. A cut is the assembly step's version: a cut kept for a
 * new version (only the cover, title or description changed) is the same cut, so watching it still counts. */
const WATCHED = 'studioWatched';
const cutNow = (t) => Number(t?.stages?.assembly?.version) || 0;
const ones = (b) => (String(b || '').match(/1/g) || []).length;
/* R30: which cut is "this cut". A cut is what the assembly step made: the scenes' words, lengths and pictures and the voice (its
 * stamp, production-demo.js hashFor(take, 'assembly')). A change to the title, description, cover or a source keeps the cut, and
 * the engine then stamps the kept cut with the new version number: version 2 after a description-only change "had not been
 * watched" and the owner was told the cut "was made again since", which was untrue. Now a kept cut is the same cut: by its stamp
 * (records kept since R30 carry it), or, for a record kept before R30 (no stamp), when every version since the one it was
 * watched in kept the cut (none changed scene words, the voice or a pronunciation). */
const cutStamp = (t) => String(t?.stages?.assembly?.inputHash || '');
/** Changes that make the cut again (contracts DEPENDS: their steps include Assembly). */
const CUT_KINDS = ['scene', 'voice', 'pronunciation', 'visual'];
/** Whether every version of the take after `from` up to the one shown kept the cut made for `from`: each has its entry in the
 *  version history and none of its changes makes the cut again. Unknown (no entry left) counts as made again. */
function keptSince(t, from) {
  const n = Number(from) || 0, ck = pd('changeKinds'); if (!n || !ck || !(t?.version > n)) return false;
  for (let k = n + 1; k <= t.version; k++) {
    if (!(t.history || []).some(h => h.version === k)) return false;
    let kinds; try { kinds = ck(t, k); } catch { return false; }
    if ([...kinds].some(x => CUT_KINDS.includes(x))) return false;
  }
  return true;
}
/** Whether a kept watch record is about the cut the take has now. */
function sameCut(r, t) {
  if (!r || !t || typeof r.bits !== 'string' || !r.bits.length) return false;
  const a = t.stages?.assembly; if (!a || a.status !== JOB.DONE || !(cutNow(t) > 0)) return false;
  if (!(a.version === t.version || cutKept(t))) return false;   // a cut out of date (being made again) is nobody's "this cut"
  if (r.hash) return r.hash === cutStamp(t);
  return r.cut === cutNow(t) || keptSince(t, r.cut);
}
/** What changed since the version a kept cut was watched in, in words for the owner ("the description", "the title and a
 *  source"), from the version history; '' when nothing says. */
function changedSince(t, from) {
  const ck = pd('changeKinds'), kinds = new Set(), fields = new Set();
  for (let k = (Number(from) || 0) + 1; k <= (t?.version || 0); k++) {
    try { for (const x of ck?.(t, k) || []) kinds.add(x); } catch { /* nothing said */ }
    for (const h of (t.history || []).filter(y => y.version === k)) for (const part of String(h.what || '').split(/;\s*/)) {
      const m = /^Changed (.+)$/.exec(part.trim()); if (m) for (const f of m[1].split(/,\s*/)) fields.add(f === 'thumbnail' || /cover/.test(f) ? 'the cover text' : 'the ' + f);
    }
  }
  const parts = [...(kinds.has('metadata') ? (fields.size ? [...fields] : ['the title, description or cover text']) : []), kinds.has('claim') && 'a source'].filter(Boolean);
  return list(parts);
}
/** {sec, total, all, from, earlier, seenIn, since}: seconds of this take's cut you played, of how many; all: the whole cut (a
 *  second's slack at the end); from: the first second not played yet (where "Watch the rest" starts); earlier: the version of an
 *  older cut you played, when this cut has not been played yet (0 if none); seenIn: the version you watched this same cut in when
 *  that was an earlier version (0 otherwise); since: what changed since then in words (the cut did not). */
function watchedOf(doc, t) {
  const r = doc?.ui?.[WATCHED]?.[t?.id], total = Math.max(1, Math.ceil(takeSeconds(t) - 1e-6));
  if (sameCut(r, t)) {
    const n = r.bits.length, sec = ones(r.bits), from = r.bits.indexOf('0');
    const v0 = Number(r.ver) || (Number(r.cut) || 0), seenIn = sec && v0 > 0 && v0 < t.version ? v0 : 0;
    return { sec, total: n, all: sec >= n - 1, from: from < 0 || sec >= n - 1 ? 0 : from, earlier: 0, seenIn, since: seenIn ? changedSince(t, seenIn) : '' };
  }
  const was = r && ones(r.bits) ? Number(r.ver) || Number(r.cut) || 0 : 0, early = was > 0 && was < (t?.version || 0);
  /* R31: how much of that older cut was played: "watched" only when it was played to its end */
  return { sec: 0, total, all: false, from: 0, earlier: early ? was : 0, earlierSec: early ? ones(r.bits) : 0, earlierAll: early && ones(r.bits) >= r.bits.length - 1, seenIn: 0, since: '' };
}
/* R31: feedback given before watching says so on the saved entry ("given before watching", or "given after playing 0:09 of
 * 0:49"). The feedback record has no field for it, so Studio keeps it with the workspace beside the watch record (ui.studioFbWatch,
 * through store.ACTIONS.setUi): {feedbackId: {sec, total}}, set when the feedback is saved. Editing it after watching the whole cut
 * of that version clears it: the feedback then speaks for a take you watched. */
const FB_WATCH = 'studioFbWatch';
function noteFbWatch(fid, old, t, w) {
  if (!fid || !CTX?.store) return;
  const all = CTX.store.get().ui?.[FB_WATCH] || {}, had = all[fid];
  if (old) { if (had && w.all && old.version === t.version) { const { [fid]: _, ...rest } = all; CTX.store.ACTIONS.setUi({ [FB_WATCH]: rest }); } return; }
  if (w.all) return;
  const keep = Object.entries(all).filter(([k]) => k !== fid).slice(-80);
  CTX.store.ACTIONS.setUi({ [FB_WATCH]: { ...Object.fromEntries(keep), [fid]: { sec: w.sec || 0, total: Math.round(takeSeconds(t)) } } });
}
/** The words for a saved entry given before its cut was watched to the end, or ''. */
function fbWatchWords(doc, f) {
  const r = doc?.ui?.[FB_WATCH]?.[f.id]; if (!r) return '';
  return Number(r.sec) > 0 ? `given after playing ${formatTime(Number(r.sec))} of ${formatTime(Number(r.total) || 0)}` : 'given before watching';
}
/** Keep what the player says was played (merged with what was kept before for the same cut). Only when something new played. */
function noteWatch(w) {
  if (!w?.takeId || !w.cut || !/1/.test(w.bits || '') || !CTX?.store) return;
  const doc = CTX.store.get(), all = doc.ui?.[WATCHED] || {}, old = all[w.takeId];
  /* the same cut: the same stamp, or (a record kept before R30, with no stamp) the same assembly version or a cut kept since */
  const t = doc.videos.flatMap(v => v.variants || []).find(x => x.id === w.takeId);
  const sameStamp = old && (old.hash && w.hash ? old.hash === w.hash : old.cut === w.cut || (!old.hash && t && keptSince(t, old.cut)));
  const same = sameStamp && typeof old.bits === 'string' && old.bits.length === w.bits.length;
  const bits = same ? [...w.bits].map((b, i) => (b === '1' || old.bits[i] === '1' ? '1' : '0')).join('') : w.bits;
  if (same && bits === old.bits && old.cut === w.cut && old.hash === w.hash) return;
  /* ver: the first version this cut was watched in (kept across versions that kept the cut) */
  const ver = same ? Math.min(Number(old.ver) || Number(old.cut) || w.ver || 0, w.ver || Infinity) : (w.ver || w.cut);
  const keep = Object.entries(all).filter(([k]) => k !== w.takeId).slice(-40);
  const at = same && bits === old.bits ? old.at : new Date().toISOString();
  CTX.store.ACTIONS.setUi({ [WATCHED]: { ...Object.fromEntries(keep), [w.takeId]: { cut: w.cut, hash: w.hash || '', ver, bits, at } } });
}
/** R30: a watch record of a cut that was kept for a newer version is carried to that version, so every screen that reads it
 *  (shell.js on Publishing and Overview compares it with the assembly step's version) knows the owner watched this cut. Only the
 *  cut number and its stamp change; the seconds played, when they were played and the version first watched in stay. */
function carryWatched(v) {
  if (!CTX?.store || !v) return;
  const doc = CTX.store.get(), all = doc.ui?.[WATCHED] || {}, up = {};
  for (const t of v.variants || []) {
    const r = all[t.id]; if (!r || !sameCut(r, t) || !playable(t)) continue;
    if (r.cut === cutNow(t) && r.hash === cutStamp(t)) continue;
    up[t.id] = { ...r, cut: cutNow(t), hash: cutStamp(t), ver: Number(r.ver) || Number(r.cut) || t.version };
  }
  if (Object.keys(up).length) CTX.store.ACTIONS.setUi({ [WATCHED]: { ...all, ...up } });
}
let carryQueued = false;
function carryLater(v) { if (carryQueued) return; carryQueued = true; queueMicrotask(() => { carryQueued = false; try { carryWatched(CTX?.store.get().videos.find(x => x.id === v.id)); } catch (e) { console.warn('the watch record could not be carried to the new version', e); } }); }
/** What changed since the version a kept cut was first played in, after a colon: "version 2 changed only the description, not
 *  the video's pictures or sound", or, when nothing on record says (changes put back), that the cut is the same as then. */
function keptSinceWords(w, t) {
  const vs = t.version - w.seenIn === 1 ? `version ${t.version}` : `versions ${w.seenIn + 1} to ${t.version}`;
  /* the same stamp after changes that were put back (new scene words, then the old ones again): the cut is the same, but "changed
   * only the description" would not be true */
  if (!keptSince(t, w.seenIn) || !w.since) return 'the scenes\' words, pictures and voice are the same now as then';
  return `${vs} changed only ${w.since}, not the video's pictures or sound`;
}
/** The sentence for a cut watched to its end in an earlier version and kept since: "You watched this same cut in version 1:
 *  version 2 changed only the description, not the video's pictures or sound." '' otherwise (R31: "watched" only for a cut played
 *  to its end; a cut played in part is said by playedLine). */
function keptCutWords(w, t) {
  if (!w.seenIn || !w.all) return '';
  return `You watched this same cut in version ${w.seenIn}: ${keptSinceWords(w, t)}.`;
}
/** R31: a cut played in part, never called "watched": "You played 0:09 of version 3, which runs 0:49." When the same cut was
 *  first played in an earlier version: "You played 0:09 of this cut, which runs 0:49, starting in version 2: version 3 changed
 *  only the description, not the video's pictures or sound." len: false leaves out how long it runs (said after it). */
function playedLine(w, t, { len = true } = {}) {
  const runs = len ? `, which runs ${runLen(t).cut}` : '';
  if (!w.seenIn) return `You played ${formatTime(w.sec)} of version ${t.version}${runs}.`;
  return `You played ${formatTime(w.sec)} of this cut${runs}, starting in version ${w.seenIn}: ${keptSinceWords(w, t)}.`;
}
/** The watch state in words, for the Approve area and the dialog. "Watched" only for a cut played to its end (R31). */
function watchWords(w, t) {
  /* the player's clock runs the planned cut; when the narration estimate is longer (a slower voice), both are said (R26) */
  const L = runLen(t), est = L.est ? ` With the narration at ${L.rate}× it runs about ${formatTime(L.eff)} (Tubeline estimate).` : '';
  const kc = keptCutWords(w, t), kept = kc ? ` ${kc}` : '';
  if (w.all) return (L.est ? `You have watched all of the ${L.cut} cut.${est}` : `You have watched all of it (${L.cut}).`) + kept;
  if (w.sec) return `${playedLine(w, t)}${est}`;
  return `You have not watched this take yet.${w.earlier ? ` ${earlierWords(w, t)}` : ''}`;
}
/** A cut watched before that is not this one: the cut was made again since (new scene words, voice or pronunciation). */
const earlierWords = (w, t) => `${w.earlierAll ? `You watched an earlier cut (version ${w.earlier}) to its end` : `You played ${formatTime(w.earlierSec || 0)} of an earlier cut (version ${w.earlier})`}; Take ${t.label}'s cut was made again since, so this one has not been played.`;
/** Whether the narration was heard on this device, in one sentence for Approve, worded as the final checks' "This device" note
 *  words it (the same VOICE state). R26: after watching with narration muted, the dialog said "You have watched all of it" and
 *  nothing about the voice, while the device note said the voice had not been checked. '' when the voice played here. */
function voiceHeard(t, w) {
  if (t.voice?.provider === 'elevenlabs') return '';
  const k = VOICE.muted && !['none', 'silent'].includes(VOICE.state) ? 'muted' : VOICE.state;
  /* R31: "watched" only for a cut played to its end; part of it was "played" */
  const watched = w.sec > 0, verb = w.all ? 'watched' : 'played';
  if (k === 'ok') return '';
  if (k === 'muted') return VOICE.state === 'ok'
    ? 'Narration is muted in the player now, so it plays with captions only; the voice did play on this device before.'
    : `Narration is muted in the player, so this device's voice has not been checked${watched ? `: you ${verb} Take ${t.label} without hearing its narration` : ''}. Turn the sound on to hear it before approving.`;
  if (k === 'none') return `This device has no browser voice, so ${watched ? `you ${verb} Take ${t.label} with captions only` : `Take ${t.label} plays here with captions only`}: its narration has not been heard. Real takes use an ElevenLabs voice file.`;
  if (k === 'silent') return `The browser voice could not play on this device, so ${watched ? `you ${verb} Take ${t.label} with captions only` : `Take ${t.label} plays here with captions only`}: its narration has not been heard. Real takes use an ElevenLabs voice file.`;
  if (k === 'blocked') return 'The browser held back its voice, so the narration has not been heard on this device yet. Press Test the voice above the player, or Play.';
  return `Take ${t.label}'s narration (${VOICE.name ? `the voice “${VOICE.name}”` : 'this device\'s voice'}) has not been heard on this device yet. Press Test the voice above the player, or play the take with the sound on.`;
}

/** The first final check that needs you (the note on an approved take first, as Overview lists it). */
const firstBlock = (t) => openBlocks(t).sort((a, b) => (b.check === 'approved_before') - (a.check === 'approved_before'))[0] || null;
/** "See the check": jumps to a take's first check that needs you (shows that take first). */
const seeCheck = (t, k, label = 'See the check') => { const f = firstBlock(t); return f ? html`<button type="button" class="btn btn-ghost btn-sm" data-gofinding="${f.id}" data-gotake="${t.id}" data-k="${k}" aria-label="${label + ': Take ' + t.label}">${label}</button>` : ''; };
const pipe = (t) => R(`<span class="pipe" aria-hidden="true">${STAGES.map(s => { const st = t.stages[s]; return `<i class="${st.status === JOB.DONE && st.version < t.version && !kept(t, s) ? 'queued' : st.status}"></i>`; }).join('')}</span>`);

/** The video's chip: where the whole project stands (all its takes), never only the take on screen. */
function vChip(v) {
  if (isQueued(v)) return ['Queued: needs RICHARD\'s AI', 'info'];
  if (!v.variants.length) return VSTAGE_WORDS[videoBucket(v)] || VSTAGE_WORDS[v.stage] || ['—', 'idle'];
  const ap = v.variants.find(t => t.id === v.approvedVariantId);
  if (ap) { const n = openBlocks(ap).length; return n ? [`Approved: Take ${ap.label}, but ${plural(n, 'check needs', 'checks need')} you`, 'warn'] : [`Approved: Take ${ap.label}`, 'ok']; }
  const st = v.variants.map(t => takeState(t, v)), failed = st.filter(x => x.failed).length;
  const clean = st.filter(x => !x.failed && x.ready && !x.blocks).length, needy = st.filter(x => !x.failed && x.ready && x.blocks).length, waiting = st.filter(x => x.waiting).length;
  const making = st.length - failed - clean - needy - waiting;
  if (clean === st.length) return [`All ${st.length} takes ready to review`, 'ok'];
  /* in the same words as the take cards: a take no step has started on is "waiting to start", not "being made" (R20) */
  const parts = [clean && `${clean} ready`, needy && `${needy} ready but ${needy === 1 ? 'needs' : 'need'} you`, making && `${making} being made`, waiting && `${waiting} waiting to start`, failed && `${failed} stopped`].filter(Boolean);
  return [`${st.length} takes: ${parts.join(', ')}`, failed ? 'bad' : needy ? 'warn' : 'info'];
}
const exampleVideo = (doc) => doc.videos.find(x => x.seed && seedFor(x));
/** The cover that stands for a video in lists: the approved take's, else the first take whose cover is made. */
const coverTake = (v) => v.variants.find(t => t.id === v.approvedVariantId && made(t, 'metadata')) || v.variants.find(t => made(t, 'metadata')) || null;

/* ---------- Make three takes: the ONE estimate dialog every way into production opens (R27) ----------
 * Studio's "Make three takes" (on its list and on the project's page) opens the very dialog Research's "Proceed to production"
 * opens (views/research.js productionDialog, reached through richard.js so Studio never depends on Research loading): the
 * estimate at a glance (takes, demo time, real cost against the budget answer, charged now), the takes, the length against the
 * owner's answer with its warning when the takes run outside it, the estimate line by line and what the demo charges, with the
 * same headings and words. Before R27 Studio kept its own copy, which had neither the glance nor the length warning. Studio has
 * no second version of it: if the shared dialog cannot open, nothing starts and the owner is told so. */
function costLines(lines, withDemo = false) {
  return html`<ul class="st-costs">${lines.map(l => R(html`<li><span class="st-cost-top"><strong>${l.provider}</strong><span class="num">${costText(l)}</span></span><span class="xs faint">${l.basis}</span>${R(withDemo && demoInstead(l) ? html`<span class="xs"><strong>${demoInstead(l)}</strong></span>` : '')}</li>`))}</ul>`;
}
const STARTED_WORDS = 'Making three takes side by side, each starting a step after the one before. Watch each one as soon as it is ready.';
/* the shared dialog lives with Research: loaded quietly once Studio is on screen, so the first press opens it at once instead of
 * after a pause while Research's code loads (the same file the router loads, so both pages share one dialog) */
let warmed = false;
function warmEstimate() {
  if (warmed) return; warmed = true;
  const go = () => import('./research.js').catch(() => { warmed = false; });
  if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 300);
}
async function makeTakes(ctx, videoId) {
  const { go, toast } = ctx;
  /* after the takes start: no floating message over the page's title (the take cards and the next box say it); a screen reader
   * hears it on the project's page, and here at once when that page is already open */
  const started = (vid, words) => {
    pendingSay = words || STARTED_WORDS;
    go('#/studio/' + vid);
    setTimeout(() => { if (pendingSay && root?.isConnected && S?.vid === vid) { say(pendingSay); pendingSay = ''; } }, 450);
  };
  /* a closed estimate dialog can still be in the page until its close event runs: after Escape over Research's idea panel the
   * event waits for the next press, so that press found the old dialog "open" and did nothing. ui.dialog removes every closed
   * dialog anyway, so clear any left over first and the press always opens the estimate. */
  document.querySelectorAll('dialog.dlg:not([open])').forEach(d => d.remove());
  let opened = false;
  try { opened = typeof RICHARD.productionDialog === 'function' && await RICHARD.productionDialog(ctx, { videoId }, { started, leave: (href) => go(href) }); }
  catch (e) { console.warn('The estimate dialog could not be opened', e); opened = false; }
  if (opened) return;
  const v = ctx.store.get().videos.find(x => x.id === videoId);
  if (v?.variants?.length) { go('#/studio/' + v.id); return; }
  toast('The estimate could not be shown just now, so nothing was started. Reload the page and press Make three takes again.', { kind: 'warn' });
}

/* =====================================================================================================================
 * LIST
 * ===================================================================================================================== */
const GROUPS = [
  ['review', 'Ready to review', 'At least one take is finished. Watch, give feedback and approve one.'],
  ['producing', 'Producing', 'Takes are made one step at a time while this page is open. Nothing runs while it is closed.'],
  ['queued', 'Queued for production', 'Writing their scripts needs RICHARD\'s AI, which is not switched on. Nothing is made or spent.'],
  ['draft', 'Drafts', 'Ideas you saved. Continue them in Research, or make three takes of the example project.'],
  ['idea', 'Ideas', 'Saved ideas not yet drafted.'],
  ['approved', 'Approved', 'A take is approved. Each place you post has its own review and send on Publishing.'],
  ['scheduled', 'Scheduled', 'With a planned release time, soonest first.'],
  ['published', 'Published', 'Newest first.']
];
/* R34: what a scheduled or published row really is, said on the row itself: one of the made-up example records (no takes in
 * Tubeline), or a video you made here and sent through the demo, where nothing is really uploaded. The group line used to call
 * them all "demo records", so your own Moon upload read as made up. '' outside the demo. */
const demoRowWords = (v) => !v.demo ? '' : (v.variants || []).length ? 'demo: nothing really uploaded' : 'demo record, made up for the demo (not a real upload)';
/* R21: the same order as Publishing: scheduled soonest first, published newest first (it listed Nov 25 before Dec 2) */
const ORDER_IN = { scheduled: (a, b) => new Date(a.scheduledFor || 8e15) - new Date(b.scheduledFor || 8e15), published: (a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0) };
/** Each take in the same words as its own page: "Take A: ready, 2 checks need you · Take B: being made, 4 of 9 steps". */
const takesLine = (v) => v.variants.map(t => `Take ${t.label}: ${statusWords(t, v)}`).join(' · ');
/** One take's status for the list, in the engine's words (production-demo.js takeStatusWords), with "to look at" counted as the
 *  take's card and its final checks count it (R29: the problems this page measures on the pictures are "to look at" there too). */
function statusWords(t, v) {
  const s = takeState(t, v), base = takeStatusWords(t, v);
  if (s.waiting) return 'waiting to start';
  if (s.failed || !(s.ready || s.approved)) return base;
  const need = s.blocks ? plural(s.blocks, 'check needs', 'checks need') + ' you' : '', look = s.looks ? `${s.looks} to look at` : '';
  const tail = need && look ? `${need} and ${look}` : need || look;
  return s.approved ? (need ? `approved, but ${tail}` : look ? `approved, ${look}` : 'approved') : tail ? `ready, ${tail}` : 'ready';
}
function rowThumb(v) {
  const t = coverTake(v);
  return t ? coverSlot(t, 'st-rowcover') : decorThumb(v.thumb, v.title, 'st-rowthumb');
}
function listHtml(doc) {
  const vids = doc.videos;
  /* R45: an experiment from Live that this video carries, in the row (the Live engine's own list). R49: what it changes is the
   * engine's own name for it (experimentView changeName: "posting day", "opening line"), the words Live, Publishing and Overview
   * use; a field list of its own here called a weekend experiment "the posting time" */
  const xpw = (v) => { let l = []; try { l = LE.experimentsFor(doc, v.id).filter(o => !['done', 'dropped'].includes(o.view.status)); } catch { l = []; }
    const o = l[0];
    return o ? ` · experiment from Live on the ${o.view.changeName}: ${o.x.change.to || LE.ideaWords(o.x.hypothesis)}${l.length > 1 ? ` (and ${l.length - 1} more)` : ''}` : ''; };
  /* R45: a change he drafted on Live for a video already out waits on the video's page; the list says so, so it is not missed.
   * R46: his own words, so never "suggested" (that read as RICHARD's) */
  const mew = (v) => { const m = (doc.metaEdits || []).filter(x => x.videoId === v.id && x.status === 'staged');
    return m.length ? ` · ${m.length === 1 ? `a ${(SUG_FIELD[m[0].field] || m[0].field).toLowerCase()} change you drafted on Live waits for you (not made)` : `${m.length} changes you drafted on Live wait for you (not made)`}` : ''; };
  const sub = (v) => sub0(v) + xpw(v) + mew(v);
  const sub0 = (v) => {
    const dw = demoRowWords(v) ? ` · ${demoRowWords(v)}` : '';
    if (v.stage === 'scheduled') return uploadHold(doc) ? `Planned for ${when(v.scheduledFor, doc)}${dw} · on hold: ${uploadHold(doc).toLowerCase()}` : `Planned for ${when(v.scheduledFor, doc)}${dw}`;
    /* R49: a place its approved version is still to go to is said, in the one answer Overview's queue and next step read (shell.js
     * approvedPlaceStates): "Published" alone hid that its TikTok post was still to review */
    if (v.stage === 'published') { let left = []; try { left = SH.approvedPlaceStates(doc, v).filter(x => x.state !== 'done'); } catch { left = []; }
      return `Published ${when(v.publishedAt, doc)}${dw}${left.map(x => ` · ${x.name}: ${x.words}`).join('')}`; }
    if (isQueued(v)) return `Asked for three takes ${ago(v.productionRequestedAt)} · waits for RICHARD's AI`;
    if (isOpenDraft(v)) return `Draft${seedFor(v) ? ' · example project: you can make its three takes now' : ', not sent to production yet'}`;
    if (!v.variants.length) return 'No takes yet';
    /* Wave 7: an approved video's row says where its file stands, in export.js fileWords' short words (text, not colour alone) */
    const at = videoBucket(v) === 'approved' && v.variants.find(x => x.id === v.approvedVariantId);
    if (at) { let fsw = ''; try { fsw = fileWordsOf(exf('fileState')?.(at) || { state: at.file ? 'current' : 'none', rec: at.file }, at, doc).short; } catch { fsw = ''; } if (fsw) return `${takesLine(v)} · ${fsw}`; }
    return takesLine(v);
  };
  const groups = GROUPS.map(([k, l, d]) => ({ k, l, d, items: vids.filter(v => videoBucket(v) === k).sort(ORDER_IN[k] || (() => 0)) })).filter(g => g.items.length);
  /* R34: only while a step is really still to run: a take stopped at a step (it waits for Retry) or waiting on you is not "being
   * made", so an approved video with Take C stopped no longer says takes are being made */
  const producing = vids.some(v => v.seed && v.variants.length && v.variants.some(t => pending(t).length && !STAGES.some(s => [JOB.FAILED, JOB.NEEDS_YOU].includes(t.stages[s].status))));
  const row = (v) => {
    const [w, k] = vChip(v);
    if (isOpenDraft(v) && seedFor(v)) return html`<div class="row st-row" data-k="row-${v.id}">${R(rowThumb(v))}
      <span class="st-row-main"><a class="row-t st-row-a" href="${draftLink(doc, v)}" data-k="rowa-${v.id}">${v.title}</a><span class="row-s" style="display:block">${sub(v)}</span></span>
      <span class="row-end">${R(chip(w, k))}<button type="button" class="btn btn-primary btn-sm" data-make="${v.id}" data-k="make-${v.id}">Make three takes</button></span></div>`;
    const href = isOpenDraft(v) ? draftLink(doc, v) : `#/studio/${v.id}`, cta = isOpenDraft(v) ? 'Continue this draft' : isQueued(v) ? 'See why it waits' : '';
    return html`<a class="row st-row" href="${href}" data-k="row-${v.id}">${R(rowThumb(v))}<span class="st-row-main"><span class="row-t">${titleNowOf(doc, v)}</span><span class="row-s" style="display:block">${sub(v)}</span></span><span class="row-end">${R(cta ? html`<span class="small row-cta">${cta}</span>` : '')}${R(chip(w, k))}${chev()}</span></a>`;
  };
  return html`<div class="page">
    <div class="page-head"><div><div class="eyebrow">Studio</div><h1>Production</h1><p class="muted">Short vertical videos (9:16) for ${platformWords(doc)}, from chosen idea to finished take. Each video gets three different takes; you approve one.</p><p class="small muted" data-scope>${scopeNote(doc)}</p></div>${R(vids.some(v => v.demo) ? demoBadge() : '')}</div>
    ${R(producing ? html`<p class="note">${R(ICONS.info)}<span><strong>Takes are being made while this page is open.</strong> The example project runs a sped-up demo, one step at a time, and saves after every step. Nothing runs while the page is closed; it carries on when you come back. Nothing is charged.</span></p>` : '')}
    ${R(groups.length ? html`<div class="rows">${groups.map(g => R(html`<div class="group-h" role="heading" aria-level="2"><span>${g.l} <span class="count">· ${g.items.length}</span></span><span class="faint small st-gd">${g.d}</span></div>${g.items.map(v => R(row(v)))}`))}</div>`
      : html`<div class="card empty"><span class="em-ic">${R(ICONS.studio)}</span><h2>No videos yet</h2><p>Pick an idea in Research and press Proceed to production. Its three takes appear here.</p><a class="btn btn-primary" href="#/research">Go to Research</a></div>`)}
  </div>`;
}

/* =====================================================================================================================
 * DETAIL
 * ===================================================================================================================== */
let pendingSay = '';   // said (to screen readers) once the next Studio page is open
let S = null;          // this page's state: selected take, open panels, typed drafts. Kept per video while the page lives.
let player = null, playerSig = '', last = {}, root = null, CTX = null, voices = [];
/* R34: Studio's own dialogs (approve, take back approval, keep private, delete feedback, the big cover). Their buttons act on
 * this page, so leaving Studio or the video with one open closes it with its first, safe choice (ui.dialog runs that on close,
 * as on Escape): it used to stay over the next page, and its button then reached for a page that was gone (a console error). */
const openDlgs = new Set();
function stDialog(opts) { const d = dialog(opts); openDlgs.add(d); d.addEventListener('close', () => openDlgs.delete(d)); return d; }
function closeDlgs() { for (const d of [...openDlgs]) { openDlgs.delete(d); if (d.open) d.close(); else d.remove(); } }
/** Whether the page a dialog was opened on is still the one on screen (r0: the page's root then; a new visit has a new root). */
const samePage = (r0) => !!r0 && r0 === root && r0.isConnected && !!S;
/** Focus a control of this page a moment later (after a dialog closes), only if this same page is still there. */
const focusLater = (sel) => { const r0 = root; setTimeout(() => { if (samePage(r0)) r0.querySelector(sel)?.focus({ preventScroll: true }); }, 0); };

/** Which take a video opens on: the one the link names, else the approved take (the one its card in the list shows), else the
 *  "watch first" pick when it can be played, else the first take ready to watch, else Take A. */
/** Wave 6: save what this Short earns from (store.ACTIONS.setVideoMoney); says what changed, or why it was refused. */
function saveMoney(patch, { paint = true } = {}) {
  const v = CTX?.store.get().videos.find(x => x.id === S?.vid); if (!v) return;
  const why = CTX.store.ACTIONS.setVideoMoney(v.id, patch);
  if (why) { CTX.toast(why, { kind: 'warn' }); return; }
  if ('kind' in patch && paint) { const w = (EARN_OPTS.find(o => o[0] === patch.kind) || [, 'not answered'])[1]; say(`Saved: this Short earns from ${w.charAt(0).toLowerCase() + w.slice(1)}. The final checks run again for it.`); }
  if (paint) paintDetail();
}
function flushMoney(opts) {
  if (!S) return; clearTimeout(S.moneyTimer); S.moneyTimer = 0;
  if (S.moneyDraft == null) return;
  const val = S.moneyDraft; S.moneyDraft = null;
  saveMoney({ product: val }, opts);
}
function freshState(vid, v, q) {
  const sug = v.variants.find(x => x.id === suggestFirst(v, CTX.doc).takeId);
  const t = v.variants.find(x => x.id === q.take) || v.variants.find(x => x.id === v.approvedVariantId) || (playable(sug) ? sug : null) || v.variants.find(x => takeReady(x)) || v.variants[0];
  return { vid, takeId: t?.id || '', open: new Set(), compare: false, fb: blankFb(), rcOpen: false, rc: null, fix: null, approveTry: '', flash: null, fbErr: '', moneyDraft: null, moneyTimer: 0 };
}
const blankFb = () => ({ editing: '', thumb: '', tags: [], note: '' });
/** A short message in the review panel. It belongs to one take and version; a "being made again" message goes away once that
 *  version is made (the steps then say what was made again and what was kept). */
function setFlash(t, text, { remake = false } = {}) {
  S.flash = text ? { takeId: t.id, version: t.version, text, remake } : null;
  /* a plain confirmation ("Feedback updated.") goes after a few seconds; it is also said to screen readers when it appears */
  /* R39: when it goes, its words stay where they were, quietened (no green band), until the next message or another take: removing
   * them moved Approve and everything under it up by a line while the owner was reaching for it */
  if (text && !remake) { const f = S.flash; setTimeout(() => { if (S?.flash !== f) return; S.flash = { ...f, past: true };
    const n = root?.isConnected && root.querySelector('[data-k="st-flash"]'); if (n) n.classList.add('is-past'); else if (root?.isConnected) paintDetail(); }, FLASH_MS); }
  return text;
}
const FLASH_MS = 8000;
function flashFor(t) { const f = S.flash; if (!f || f.takeId !== t.id || f.version !== t.version || (f.remake && !pending(t).length)) return ''; return f.text; }
/** Everything that belongs to the take on screen is reset when another take is shown. */
function resetTakeState() { S.fb = blankFb(); S.rcOpen = false; S.rc = null; S.fix = null; S.approveTry = ''; S.flash = null; S.fbErr = ''; }
const curTake = (v) => v.variants.find(x => x.id === S.takeId) || v.variants[0];

/* ---- regions ---- */
/** The breadcrumb and the title: all that comes before the picture on a phone. */
function headHtml(doc, v) {
  /* R46: a Short whose YouTube title he changed (and marked as made) is named by the title it carries now, as Live names it; the
   * project's own name and the change are said under it, so the old title is never shown as the current one */
  const T = titleNowOf(doc, v), c = T !== v.title ? titleChangeOf(doc, v) : null;
  return html`<nav aria-label="Breadcrumb" class="small st-crumb"><a href="#/studio">Studio</a><span class="st-crumb-here"> <span class="faint">/</span> <span class="muted" aria-current="page">${T}</span></span></nav>
    <h1 class="st-title">${T}</h1>${R(c ? html`<p class="small muted st-title-was">Its title on YouTube Shorts since you marked your change as made (${when(c.at, doc)}). Before: “${c.from || v.title}”${(c.from || v.title) === v.title ? ', also the project\'s name' : ` · project “${v.title}”`}.</p>` : '')}`;
}
/** Where the whole video stands, what it is for and what was charged: under the title on a computer, under the player on a
 *  phone; before the take cards on both. */
function factsHtml(doc, v) {
  const [w, k] = vChip(v), ex = !!seedFor(v);
  const charged = v.variants.reduce((n, t) => n + t.costs.filter(c => !c.estimate).reduce((a, c) => a + c.amount, 0), 0);
  const bits = [`Short vertical video (9:16) for ${platformWords(doc)}`, `your length answer: “${lengthWords(doc)}”`,
    v.variants.length ? `${v.variants.length} takes` : isQueued(v) ? `queued ${ago(v.productionRequestedAt)}` : 'no takes yet',
    v.variants.length ? `charged so far ${money(charged)}` : '', v.approvedAt ? `approved ${ago(v.approvedAt)}` : ''].filter(Boolean);
  return html`<div class="st-facts"><div class="chips">${R(chip(w, k))}${R(v.demo ? demoBadge() : '')}${R(ex ? chip('Example project', 'demo') : '')}</div>
    <p class="muted small">${bits.join(' · ')}</p>${R(sugHtml(doc, v))}${R(xpHtml(doc, v))}</div>`;
}
/* ---- Wave 5: a change drafted on Live, shown here until he makes it or drops it ----
 * Two kinds, both typed by the OWNER in a Live dialog ("Your new version"), so both are his words, never RICHARD's suggestion
 * (R46: they were headed "Suggested change from Live · RICHARD's reading of the numbers", which made his own line look like
 * RICHARD's). Like every line he writes, they are flagged "You wrote this line…" (production-demo.js OWN_LINE) and not checked:
 *  - a drafted change to a video already out (store metaEdits, status staged): nothing was sent and nothing on the video changed.
 *    He changes it himself in YouTube Studio or the TikTok app and marks it as made (store.confirmMetaEdit), or drops it.
 *  - for a video not sent yet, Live opens #/studio/<video>?suggest=title|description|cover&text=<words>: the words are shown here and
 *    go into Request changes only when he presses "Put it in Request changes"; nothing is saved until "Make these changes".
 * What the field says NOW comes from the one rule for it (fieldNow: the Live engine's titleNow for a YouTube title), never from the
 * value copied when the change was drafted, which a change he confirmed since has replaced. Opening the page changes nothing. */
const SUG_FIELD = { hook: 'Opening line', title: 'Title', description: 'Description', cover: 'Cover text' };
/* R45: the opening line is scene 1's words (Request changes, Scene words) */
const SUG_RC = { hook: ['sceneText', 'rc-text'], title: ['title', 'rc-title'], description: ['description', 'rc-desc'], cover: ['thumb', 'rc-thumb'] };
const takeField = (t, f) => !t ? '' : f === 'hook' ? t.scenes?.[0]?.text || '' : f === 'title' ? t.title : f === 'description' ? t.description : f === 'cover' ? t.thumbnail?.text || '' : '';
/** R46: the title a Short carries on YouTube now: the Live engine's one answer (titleNow: the newest title change he confirmed
 *  there, else the title it went out with). Live, Studio and RICHARD all name an out Short by it. */
export function titleNowOf(doc, v) { if (!v) return ''; return SH.titleOnYouTube(doc, v) || v.title; }   // R47: shell.js, the one wrapper every screen uses
/** R46: the newest change he confirmed to a Short's YouTube title ({at, from, to} from the Live engine's editsFor), or null. */
function titleChangeOf(doc, v) { try { return LE.editsFor(doc, v.id).find(e => e.platform === 'youtube' && e.field === 'title') || null; } catch { return null; } }
/** R46: what a field of a Short already out says now on a platform: the title by titleNowOf; another field by the newest change he
 *  confirmed there, else the words it had when this change was drafted. */
function fieldNow(doc, v, platform, field, drafted) {
  if (field === 'title' && platform === 'youtube') return titleNowOf(doc, v);
  const m = (doc.metaEdits || []).filter(x => x.videoId === v.id && x.platform === platform && x.field === field && x.status === 'confirmed').sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  return m ? String(m.to || '') : String(drafted || '');
}
/** R45: put words into Request changes for one field (the opening line goes into scene 1). */
function rcPut(t, field, text) {
  if (field === 'hook') { const sc = t.scenes?.[0]; if (!sc) return; S.rc.scene = sc.id; S.rc.sceneText = text; S.rc.drafts[sc.id] = text; return; }
  S.rc[SUG_RC[field][0]] = text;
}
/* R48: the take your words go to, and what its field says now: shell.js draftTarget, the one answer Live's "Draft it in Studio" dialog
 * names too (the approved take, else the first take that has made the field, else the first take). It never follows the take open
 * on screen, so Live and Studio can never name two different takes. */
const sugTake = (v, field = 'title', tr = null) => sugTarget(v, field, tr).take;
/* R49: draftTarget with the experiment's own take that carries the change (live-demo.js carrierOf), when there is one */
function sugTarget(v, field, tr, doc = CTX?.store?.get?.()) {
  let car = null; try { const x = tr?.xp && (doc?.experiments || []).find(e => e.id === tr.xp); car = x ? LE.carrierOf(x, v, tr) : null; } catch { car = null; }
  return SH.draftTarget(v, field, tr, car);
}
/* R49: the thing the words from Live are for (the experiment's trait, or the reading's when there is no experiment), so draftTarget
 * picks the same take Live's dialog named: the one that does not have it yet */
function sugTrait(doc, g) {
  try { const x = g?.xp && (doc.experiments || []).find(e => e.id === g.xp), tr = x ? LE.xpTrait(x) : g?.drv ? LE.xpTrait({ createdFrom: { driverId: g.drv } }) : null; return tr ? { ...tr, xp: x?.id || '' } : null; } catch { return null; }
}
function suggestionsOf(doc, v) {
  const out = (doc.metaEdits || []).filter(m => m.videoId === v.id && m.status === 'staged')
    .map(m => ({ key: 'me:' + m.id, id: m.id, field: m.field, platform: m.platform, from: fieldNow(doc, v, m.platform, m.field, m.from), to: m.to, out: true, demo: m.demo, at: m.at, xp: m.experimentId || '' }));
  if (S?.sug && S.sug.vid === v.id && SUG_FIELD[S.sug.field]) { const g0 = { xp: S.sug.xp || '', drv: S.sug.drv || '' };
    out.push({ key: 'q', field: S.sug.field, platform: '', from: sugTarget(v, S.sug.field, sugTrait(doc, g0), doc).now, to: S.sug.text, out: false, demo: !!v.demo, ...g0 }); }
  return out;
}
/** The experiment a drafted change is for, in the Live engine's words, or ''. */
function sugXpWords(doc, id) {
  const x = id && (doc.experiments || []).find(e => e.id === id); if (!x) return '';
  return ` It is for the experiment “${clipWords(String(LE.ideaWords(x.hypothesis) || '').replace(/[.\s]+$/, ''), 160)}” (RICHARD's reading of the ${x.demo ? 'demo ' : ''}numbers: an estimate, not a fact).`;
}
function sugHtml(doc, v) {
  const list = suggestionsOf(doc, v); if (!list.length) return '';
  return list.map((g, i) => {
    const T = sugTarget(v, g.field, g.out ? null : sugTrait(doc, g), doc), t = T.take, can = !!t && !!SUG_RC[g.field], inTake = !!t && T.made && T.now === String(g.to).trim(), where = g.platform ? ` on ${PLATFORM_NAMES[g.platform] || g.platform}` : '';
    /* a Short not sent yet: the take the words go to is named, and a field that take has not made yet says so (R48) */
    const fromDt = g.out ? `${SUG_FIELD[g.field] || g.field}${where} now` : t ? `${SUG_FIELD[g.field] || g.field} of take ${t.label} now` : `${SUG_FIELD[g.field] || g.field} now`;
    const fromDd = g.out || !t || T.made ? (g.from ? `“${clipWords(g.from, 160)}”` : 'Nothing yet') : `Not made yet: take ${t.label} has not reached the ${STAGE_WORDS[T.step]} step (step ${T.stepN} of ${T.of})`;
    const app = g.platform === 'tiktok' ? 'the TikTok app' : 'YouTube Studio', same = g.out && String(g.from).trim() === String(g.to).trim();
    const how = g.out ? (same ? `It already says these words${where}: you marked a change with the same words as made.` : `This video is already out${where}. Nothing was sent and nothing on it changed: if you want it, change it yourself in ${app}, then mark it as made here.`) + (g.demo ? ' Demo: there is nothing on YouTube or TikTok to change.' : '')
      : can ? `${T.note ? T.note + ' ' : ''}Nothing is saved until you put it in Request changes and press Make these changes there.` : 'This video has no takes yet, so there is nothing to put it in. Once its takes are made, put it in Request changes from here; nothing is saved until you press Make these changes.';
    const takeLine = inTake ? `Take ${t.label}, version ${t.version} already has these words.${g.out ? ' What is already out keeps the old words until you change it there.' : ''}` : '';
    return html`<section class="st-lsug" aria-labelledby="st-lsug-h${i}" data-k="sug-${g.key}" id="st-lsug-${g.id || 'q'}">
      <p class="st-lsug-k" id="st-lsug-h${i}"><span><strong>${g.out ? 'A change you drafted on Live' : 'Your words from Live'}</strong>${g.out ? ', not made yet' : ', not saved yet'}</span>${R(g.demo ? demoBadge() : '')}</p>
      <dl class="st-lsug-dl small"><dt>${fromDt}</dt><dd class="st-lsug-from">${fromDd}</dd>
        <dt>Your new version${g.out ? ', not made' : ''}</dt><dd class="st-lsug-to">“${clipWords(g.to, 400)}”</dd></dl>
      <p class="xs st-lsug-own">${OWN_LINE_WORDS()}</p>
      <p class="xs faint">${how}${takeLine ? ' ' + takeLine : ''}${sugXpWords(doc, g.xp)}</p>
      <div class="row-flex">${R(can && !inTake ? html`<button type="button" class="btn btn-ghost btn-sm" data-sugput="${g.key}" data-k="sugput-${g.key}">Put it in Request changes</button>` : '')}${R(g.out ? html`<button type="button" class="btn btn-ghost btn-sm" data-sugmade="${g.id}" data-k="sugmade-${g.id}">I made this change</button>` : '')}<button type="button" class="btn btn-quiet btn-sm" data-sugdrop="${g.key}" data-k="sugdrop-${g.key}">Drop it</button></div>
    </section>`;
  }).join('');
}
/* ---- R45: experiments from Live that apply to this video ----
 * Live's experiment says which upcoming Short carries its change; this panel shows it on that Short, in the Live engine's own words
 * (what is measured, whether the change is made yet, the result), and "Draft the change here" opens Request changes on the field the
 * change is about (the opening line is scene 1). Nothing is saved until he presses Make these changes. Opening the page changes nothing. */
const XP_FIELD = { hook: 'hook', title: 'title', description: 'description', cover: 'cover' };
/* R49: whether a change can still be drafted for this experiment here, from the engine's own view of it (experimentView): only while
 * it is still going (planned, running, waiting) and its change is not made yet. "Made in its approved take: ... opens with a
 * question" sat right above a "Draft the change here" button. view is passed in when the caller already has it. */
const xpOpen = (view) => !!view && (LE.XP_GOING || ['planned', 'running', 'waiting']).includes(view.status) && view.made?.state !== 'made';
function xpDraftable(doc, v, x, view = null) {
  const f = XP_FIELD[x.change.field], p = x.platform || 'youtube';
  if (!f || (p === 'tiktok' && f === 'title') || !v.variants.length) return '';
  try { if (LE.fixedOn(doc, v, p)) return ''; if (!xpOpen(view || LE.experimentView(doc, x))) return ''; } catch { return ''; }
  return f;
}
function xpHtml(doc, v) {
  let list = []; try { list = LE.experimentsFor(doc, v.id); } catch (e) { console.warn('Live engine: experiments', e); return ''; }
  if (!list.length) return '';
  return list.map(({ x, view }, i) => {
    /* R45: "once its takes are made" only where that can still happen: not for a Short already out or scheduled, nor a finished one */
    let fixed = false; try { fixed = !!LE.fixedOn(doc, v, x.platform || 'youtube'); } catch { fixed = false; }
    const f = xpDraftable(doc, v, x, view), noTakes = !v.variants.length && XP_FIELD[x.change.field] && !fixed && xpOpen(view) && !(x.platform === 'tiktok' && x.change.field === 'title');
    return html`<section class="st-lsug st-xp" aria-labelledby="st-xp-h${i}" data-k="xp-${x.id}" id="st-xp-${x.id}">
      <p class="st-lsug-k" id="st-xp-h${i}"><span><strong>Experiment from Live</strong> · ${view.platformWords}</span>${R(chip(view.chip[0], view.chip[1]))}${R(x.demo ? demoBadge() : '')}</p>
      <p class="small"><strong>${LE.ideaWords(x.hypothesis)}.</strong> The change: the ${view.changeName}${x.change.to ? `, to “${x.change.to}”` : ''}.</p>
      ${R(view.made?.words ? html`<p class="small">${view.made.words}</p>` : '')}
      <p class="xs faint">Measured: ${view.measureWords.charAt(0).toLowerCase() + view.measureWords.slice(1)}, against ${view.baselineWords}. ${view.words} RICHARD's reading of the ${x.demo ? 'demo ' : ''}numbers: an estimate, not a fact.${noTakes ? ' Once its takes are made, you can draft the change from here.' : ''}</p>
      <div class="row-flex">${R(f ? html`<button type="button" class="btn btn-ghost btn-sm" data-xpdraft="${x.id}" data-k="xpdraft-${x.id}">Draft the change here</button>` : '')}<a class="btn btn-quiet btn-sm" href="#/live?xp=${encodeURIComponent(x.id)}" data-k="xplive-${x.id}">See it on Live</a></div>
    </section>`;
  }).join('');
}
/** The address keeps no ?suggest= once the suggestion is used or dropped, so a reload does not show it again. */
function dropSugParam() {
  const [h, q] = location.hash.split('?'); if (!q) return;
  const sp = new URLSearchParams(q); if (!sp.has('suggest') && !sp.has('text')) return;
  ['suggest', 'text', 'xp', 'drv'].forEach(k => sp.delete(k)); const rest = sp.toString();
  history.replaceState(history.state, '', h + (rest ? '?' + rest : ''));
}
function noticeHtml(doc, v) {
  if (!v.variants.length) return '';
  const est = v.estimate, ex = !!seedFor(v) || !!v.seed, sum = est ? estimateSummary(est, doc) : null;
  /* R23: this estimate is for the whole video (all its takes), and it sits on the page of one take: it says so, and the cost of
   * steps made again is split by take, in the same amounts each take's own Costs shows ("Take A $0.12 · Take B $0.18"), so
   * "$0.30 more" is never read as Take A's. R24: the split is the engine's own (production-demo.js changeCosts, the same numbers
   * estimateSummary gives), and it names exactly the takes it counts: "across all three takes (Take A, Take B)" listed two. */
  const all = v.variants.length === 3 ? 'all three takes' : `all ${v.variants.length} takes`;
  /* R31: when the takes' rounded parts do not add up to the total (rounded once), each part is shown to a tenth of a cent */
  const cc = changesSince(v), extra = cc.total, off = Math.round(cc.byTake.reduce((n, x) => n + x.amount, 0) * 100) / 100 !== extra;
  const perWords = cc.byTake.map(x => `Take ${x.label} ${off && Number.isFinite(x.exact) ? `$${(Math.round(x.exact * 1000) / 1000).toFixed(3)}` : money(x.amount)}`);
  const extraShort = extra ? ` · ${cc.words}` : '';
  return html`<div class="st-notice">
    ${R(ex ? html`<p class="note">${R(ICONS.info)}<span><strong>Example project.</strong> Example scripts written for the demo, checked against the sources listed. Narration is this device's own voice (not ElevenLabs), pictures are drawn by Tubeline, and there is no music. Takes are made only while this page is open; nothing runs while it is closed. Nothing is charged.</span></p>` : '')}
    ${R(est ? html`<details class="st-det" data-open="estimate" ${R(S.open.has('estimate') ? 'open' : '')}><summary><span>Estimate shown before starting, for ${all}</span><span class="faint small">${est.minutesDemo ? `about ${est.minutesDemo} minutes of demo time · ` : ''}up to ${money(sum.total)} if made for real (Tubeline estimate)${extraShort} · charged $0.00</span></summary>
      <div class="st-det-in"><p class="small">This is the estimate for the whole video, ${all} together, not only the take on screen.</p><p class="small"><strong>Time:</strong> ${sum.timeWords}</p>${R(costLines(est.lines, ex))}
        <p class="small"><strong>Total for real takes:</strong> ${sum.totalWords}</p><p class="small"><strong>Against your budget:</strong> ${sum.budgetWords} <a href="#/settings/answer/budget">Your budget answers</a></p>
        <p class="xs faint">${est.note}</p>${R(extra ? html`<p class="small">Since then, your changes to ${list(cc.byTake.map(x => 'Take ' + x.label))} made some steps again. Made for real, that would add about <strong>${money(extra)}</strong>${perWords.length > 1 ? `: ${list(perWords)}${off ? ', added before rounding to the cent' : ''}` : ''} (Tubeline estimate; ${perWords.length > 1 ? "each take's Costs shows its own share" : `see Costs under Take ${cc.byTake[0].label}`}). Charged: $0.00.</p>` : '')}</div></details>` : '')}
  </div>`;
}
/** Where the takes stand, in one or two plain sentences (approved, ready, ready but with checks that need you). */
function takesSummary(v) {
  const st = v.variants.map(t => [t, takeState(t, v)]), out = [];
  const ap = st.find(([, x]) => x.approved), clean = st.filter(([, x]) => !x.approved && x.ready && !x.blocks).map(([t]) => t.label);
  if (ap) out.push(ap[1].blocks ? `Take ${ap[0].label} is approved, but ${ap[1].blocks === 1 ? 'a final check needs' : ap[1].blocks + ' final checks need'} you.` : `Take ${ap[0].label} is approved.`);
  if (clean.length) out.push(`${clean.length > 1 ? 'Takes' : 'Take'} ${list(clean)} ${clean.length > 1 ? 'are' : 'is'} ready to watch.`);
  st.filter(([, x]) => !x.approved && x.ready && x.blocks).forEach(([t, x]) => out.push(`Take ${t.label} is ready, but ${plural(x.blocks, 'final check needs', 'final checks need')} you${x.looks ? ` (and ${x.looks} to look at)` : ''}.`));
  return out.join(' ');
}
function takesHtml(doc, v) {
  const ap = v.variants.find(t => t.id === v.approvedVariantId), sug = ap ? { takeId: null, reason: '' } : suggestFirst(v, doc), summary = takesSummary(v);
  const pick = sug.takeId && v.variants.find(t => t.id === sug.takeId), sugT = playable(pick) ? pick : null;
  /* the pick is only offered while it can be watched: a take being made (again) has nothing to watch yet */
  const waitWords = pick && !sugT ? (takeState(pick, v).remake ? `is being made again for version ${pick.version}` : 'is still being made') : '';
  /* once a take is approved there is nothing to watch first: only where the takes stand */
  const apBlocks = ap ? takeState(ap, v).blocks : 0;
  const line = ap ? html`<span class="${apBlocks ? 'st-sug-warn' : 'muted'}">${summary}</span>${R(apBlocks ? ' ' + seeCheck(ap, 'sug-check') : '')}`
    : pick && !sugT ? html`<span class="muted">No “watch first” pick for now. ${tidy(sug.reason)} But Take ${pick.label} ${waitWords}, so there is nothing of it to watch yet; it is suggested again once it can be played.${summary ? ' ' + summary : ''}</span>`
    : sugT ? html`<span class="chip chip-info"><i aria-hidden="true"></i>Watch first: Take ${sugT.label}</span> <span class="muted">${tidy(sug.reason)}</span>${R(sugT.id !== S.takeId ? html` <button type="button" class="btn btn-quiet btn-sm" data-take="${sugT.id}" data-k="sug-go">Watch Take ${sugT.label}</button>` : '')}`
    : html`<span class="muted">No “watch first” pick: ${lc(tidy(sug.reason))}.${summary ? ' ' + summary : ''}</span>`;
  return html`<div class="st-takes-h">
      <h2 class="st-h2" id="st-takes-h">Three takes</h2>
      <button type="button" class="btn btn-ghost btn-sm" data-compare data-k="compare" aria-expanded="${S.compare ? 'true' : 'false'}" aria-controls="st-compare">${S.compare ? 'Hide side by side' : 'Compare side by side'}</button>
    </div>
    <p class="small st-sug" data-k="sug">${R(line)}</p>
    <div class="st-tabs" role="group" aria-labelledby="st-takes-h">${v.variants.map(t => { const s = takeState(t, v), sel = t.id === S.takeId;
      /* R25: its name said in full on the button itself (its words sit in several parts inside it) */
      const name = `Take ${t.label}: ${String(t.angle || '').replace(/[.\s]+$/, '')}. ${s.short}${sugT?.id === t.id ? ', watch first' : ''}. ${s.detail.replace(/\u00a0/g, ' ')}`;
      return R(html`<button type="button" class="st-tab${sel ? ' sel' : ''}" data-take="${t.id}" data-k="tab-${t.id}" aria-pressed="${sel ? 'true' : 'false'}" aria-label="${name}">
        <span class="st-tab-top"><span class="take-l" aria-hidden="true">${t.label}</span><span class="st-tab-t"><strong>Take ${t.label}</strong><span class="st-tab-a">${t.angle}</span></span></span>
        <span class="st-tab-mid">${R(chip(s.short, s.kind))}${R(sugT?.id === t.id ? '<span class="st-star">Watch first</span>' : '')}</span>
        <span class="xs st-tab-n">${s.detail}</span>
        ${pipe(t)}</button>`); })}</div>
    <div class="st-compare" id="st-compare" role="group" aria-label="The three takes side by side"${R(S.compare ? '' : ' hidden')}>${R(S.compare ? v.variants.map(t => cmpCard(doc, v, t)).join('') : '')}</div>`;
}
/** The final checks of a take in a few words, counted exactly as its final checks card counts them (checkCounts): what needs you
 *  and what to look at, both always said ("0 need you · 1 to look at"). */
function checksFact(v, t) {
  const pf = t.stages.preflight; if (!made(t, 'preflight')) return 'Not run yet';
  if (!(pf.status === JOB.DONE && pf.version === t.version)) return `Running again for version ${t.version}`;
  const c = checkCounts(v, t);
  return `${plural(c.block, 'needs you', 'need you')} · ${c.warn} to look at`;
}
/** One take in the side-by-side view: its vertical cover and the facts that are already made (nothing before its step ran). */
function cmpCard(doc, v, t) {
  const s = takeState(t, v), sel = t.id === S.takeId;
  const fb = doc.feedback.filter(f => f.videoId === v.id && f.variantId === t.id && !f.requestChanges).sort((a, b) => (b.editedAt || b.createdAt).localeCompare(a.editedAt || a.createdAt))[0];
  const cover = made(t, 'metadata') ? coverSlot(t, 'st-cmp-cover') : html`<span class="st-cover-empty st-cmp-cover"><span>Cover not made yet</span><span class="xs">step ${stepN('metadata')} of ${STAGES.length}</span></span>`;
  const facts = [
    /* R26: the length the length check uses, with the planned cut beside it when the narration estimate is longer */
    ['Length', made(t, 'storyboard') ? runLen(t).long : `Set at step ${stepN('storyboard')}`],
    ['Opens with', made(t, 'script') && t.scenes[0] ? `“${firstSentence(t.scenes[0].text)}”` : 'Script not written yet'],
    ['Scenes', made(t, 'storyboard') ? String(t.scenes.length) : '—'],
    ['Final checks', checksFact(v, t)],
    /* feedback belongs to the version it was given on: say which, and when the take has changed since */
    ['Your feedback', fb ? `${[fb.thumb === 'up' ? 'Thumbs up' : fb.thumb === 'down' ? 'Thumbs down' : '', ...inOrder(fb.tags)].filter(Boolean).join(' · ') || 'A note'}, given on version ${fb.version}${fb.version < t.version ? ` (Take ${t.label} is now version ${t.version})` : ''}` : 'None yet']
  ];
  return html`<div class="st-cmp${sel ? ' sel' : ''}" data-k="cmp-${t.id}">
    ${R(cover)}
    <div class="st-cmp-h"><strong>Take ${t.label}</strong>${R(chip(s.short, s.kind))}</div>
    <dl class="st-cmp-facts">${facts.map(([k, val], i) => R(html`<div class="${i > 0 && k !== 'Final checks' ? 'st-cmp-more' : ''}"><dt>${k}</dt><dd>${val}</dd></div>`))}</dl>
    ${R(sel ? html`<p class="xs faint st-cmp-on">In the player now</p>` : html`<button type="button" class="btn btn-ghost btn-sm" data-take="${t.id}" data-k="cmp-go-${t.id}" data-toplayer>Watch Take ${t.label}</button>`)}
  </div>`;
}
const cap = (x) => String(x || '').charAt(0).toUpperCase() + String(x || '').slice(1);
/** R39: where the approved take t stands on each place, in parts placeLines is made of (shell.js jobsOut short words, from the
 *  engine's one record, and jobStateWords), said with the take and version named and one colon at most: placeLines' own
 *  "version 2: uploaded as Private (demo); take A, version 1: uploaded as Private, release cancelled by you" stacked them.
 *  {outs, tv ("take B, version 2"), now(p) (the approved version there), olds(p) (["take A, version 1, uploaded as Private, …"])} */
function placeWords(doc, v, t) {
  const outs = shf('jobsOut')?.(doc, v) || [], tv = `take ${t.label}, version ${t.version}`;
  const now = (x) => outs.find(o => o.p === x && o.cur)?.short || shf('jobStateWords')?.(doc, v, x) || '';
  const oldName = (o) => lc(shf('jobVersionWords')?.(v, o.j) || '');
  const olds = (x) => outs.filter(o => o.p === x && !o.cur && oldName(o)).map(o => `${oldName(o)}, ${o.short}`);
  return { outs, tv, now, olds };
}
/* R38: what needs him on Publishing for the approved take, said in the final checks at a glance beside it (set by nextHtml).
 * R39: and what is still his to review and send there with nothing counted yet ("YouTube Shorts, not reviewed yet"): the glance
 * said "All clear" beside "Review and send on YouTube Shorts · not reviewed yet", though that review was still to answer */
let nextPubNeed = '', nextPubTodo = '';
function nextHtml(doc, v, t) {
  nextPubNeed = ''; nextPubTodo = '';
  const s = takeState(t, v), others = v.variants.filter(x => x.id !== t.id && takeState(x, v).ready);
  const ap = v.variants.find(x => x.id === v.approvedVariantId);
  let h, p, btn = '';
  if (s.approved && s.blocks) { h = `Take ${t.label} is approved, but ${s.blocks === 1 ? 'a final check needs' : s.blocks + ' final checks need'} you`; p = `Its final checks ran again after you approved it, and ${s.blocks === 1 ? 'one now needs' : s.blocks + ' now need'} you. Keep the approval only if the take still fits: mark ${s.blocks === 1 ? 'the check' : 'each check'} as fine with a reason, or take back the approval.`; btn = seeCheck(t, 'next-check'); }
  else if (s.approved) { h = `Take ${t.label} is approved (version ${t.version})`;
    /* R37: where each place stands and what automation does with YouTube are the engine's one answer (publish-demo.js
     * approvedPlaces: platformRecord and automationPlanFor), the decision the approve area, Overview and the Automation cards show.
     * Being sent is "Still to do", never "Already done"; while automation takes the YouTube upload, nothing here says "nothing is
     * sent until you do"; the places he sends himself are named once. Place words: shell.js placeLines (Publishing's words). */
    const tg = shf('sendTargets')?.(doc, v) || shf('videoTarget')?.(doc, v)?.platforms || PLATFORMS, pl = PUB.approvedPlaces(doc, v.id, tg);
    /* R39: each place said with the take and version named, one colon at most ("Already done: take B, version 2 on YouTube Shorts,
     * uploaded as Private (demo)"), and any earlier upload there in a sentence of its own ("Also for YouTube Shorts: take A,
     * version 1, uploaded as Private, release cancelled by you"; "for", as one made ready for his phone is not on TikTok). The
     * words are placeLines' own parts (shell.js jobsOut short
     * words, from the engine's one record, and jobStateWords): it read "YouTube Shorts: version 2: uploaded as Private (demo);
     * take A, version 1: …", colon on colon. */
    const { outs, tv, now: nowW, olds } = placeWords(doc, v, t);
    const said = (ps, at = 'on') => ps.map((x, i) => `${i ? '' : `${tv} `}${at} ${PLATFORM_NAMES[x]}${nowW(x) ? `, ${nowW(x)}` : ''}`).join('; '), names = (ps) => list(ps.map(x => PLATFORM_NAMES[x]));
    const alsoThere = (ps) => [...new Set(ps)].map(x => olds(x).length ? `Also for ${PLATFORM_NAMES[x]}: ${olds(x).join('; ')}.` : '').filter(Boolean).join(' ');
    const alsoBit = (ps) => { const a = alsoThere(ps); return a ? ` ${a}` : ''; };
    /* made ready for his phone: nothing was sent, so it is said as waiting for him, never under "Already done" (R39) */
    const phoneSaid = (ps) => ps.map(x => { const o = outs.find(y => y.p === x && y.cur);
      return o?.j?.status === 'phone' ? `${cap(tv)} for ${PLATFORM_NAMES[x]} is ${o.short}.` : `${cap(tv)} for ${PLATFORM_NAMES[x]}: ${nowW(x)}.`; }).join(' ');
    /* R38: a place where this version was sent and failed (or where its time passed) is neither "done" nor "not sent": it is said as
     * what happened, with its own button, never "it is not sent anywhere until you do" (shell.js approvedPlaceStates, from the
     * engine's one record). Automation's own failed upload keeps the plan's sentence (auto_failed). */
    const st = shf('approvedPlaceStates')?.(doc, v) || [], stOf = (x) => st.find(y => y.p === x);
    const failed = pl.todo.filter(x => ['failed', 'missed'].includes(stOf(x)?.state)), todo = pl.todo.filter(x => !failed.includes(x));
    const plan = pl.plan, autoW = pl.autoYT && !failed.includes('youtube') ? plan.next : '', mineTodo = todo.filter(x => !(x === 'youtube' && pl.autoYT));
    const failW = failed.map(x => x === 'youtube' && plan?.code === 'auto_failed' ? plan.words : shf('placeProblemWords')?.(stOf(x)) || '').filter(Boolean).join(' ');
    /* R39: why automation leaves the YouTube Shorts upload to him (shell.js autoSkipWords: the plan's own words, the reason Publishing,
     * Overview and the Automation cards give), said wherever this summary says it waits for him */
    const skipW = mineTodo.includes('youtube') ? shf('autoSkipWords')?.(doc, v) || '' : '';
    const waitW = mineTodo.length ? ` ${names(mineTodo)} ${mineTodo.length === 1 ? 'waits' : 'wait'} for you: nothing is sent there until you confirm it on Publishing.` : '';
    /* R38: whenever automation waits for him in its YouTube Shorts review (the plan's own "waiting for you"), the FIRST button opens
     * that review, with what needs him counted (the one count, needsYou); the places he sends himself come after it */
    const ytWaits = !!autoW && PUB.PLAN_WAITS.includes(plan.code) && todo.includes('youtube');
    const ytN = ytWaits ? (plan.items?.length || stOf('youtube')?.needs || 0) : 0;
    const ytLabel = !ytWaits ? '' : ytN ? `Review and send on YouTube Shorts · ${PUB.needWords(ytN, 'item')}` : plan.code === 'no_window' ? 'See it on YouTube Shorts' : 'Review and send on YouTube Shorts';
    let nb = 0;
    const sendBtn = (x, label) => html`<a class="btn btn-ghost" href="#/publishing/${v.id}?p=${x}" data-k="${nb++ ? `next-pub-${x}` : 'next-pub'}">${label}</a>`;
    const btnsFor = (generic = '') => {
      const out = failed.map(x => sendBtn(x, `See what ${stOf(x).state === 'missed' ? 'was missed' : 'failed'} on ${PLATFORM_NAMES[x]}`));
      if (ytWaits) out.push(sendBtn('youtube', ytLabel));
      if (generic && !out.length && mineTodo.length) out.push(sendBtn(mineTodo[0], generic));
      else for (const x of mineTodo) out.push(sendBtn(x, `Review and send on ${PLATFORM_NAMES[x]}`));
      return out.length > 1 ? html`<div class="st-next-btns">${R(out.join(''))}</div>` : out[0] || '';
    };
    /* R38: what Studio's final checks say beside this is about the take; what needs him on Publishing is said there too */
    const needOf = (x) => x.p === 'youtube' && ytN ? ytN : x.needs, pubNeed = st.filter(x => needOf(x) > 0 || ['failed', 'missed'].includes(x.state));
    const needW = list(pubNeed.map(x => needOf(x) > 0 ? `the ${x.name} review has ${needOf(x) === 1 ? '1 item that needs' : `${needOf(x)} items that need`} you` : `the ${x.name} upload ${x.state === 'missed' ? 'was missed' : 'failed'}`));
    nextPubNeed = pubNeed.length ? `${needW.charAt(0).toUpperCase()}${needW.slice(1)}.` : '';
    /* ...and one made ready for his phone: nothing was sent, it waits for him to post it (and mark it as posted on Publishing) */
    const pubTodo = st.filter(x => !pubNeed.includes(x) && (x.state === 'todo' || (x.p === 'youtube' && ytWaits) || x.entry?.status === 'phone') && x.words);
    nextPubTodo = pubTodo.length ? `${pubTodo.map(x => `${x.name}, ${x.words}`).join('; ')}.` : '';
    const early = earlierOf(doc, v);
    if (!pl.done.length && !pl.going.length && !failed.length) {
      /* R32: an earlier version (or another take) already out is named: "nothing is sent" was said while version 2 was scheduled */
      p = autoW ? `Next: ${autoW}${waitW}`
        : early.length ? `Next: review version ${t.version} for each place you post and confirm it on Publishing; it is not sent anywhere until you do.${skipW ? ` ${skipW}` : ''} ${PUB.outHead(early)}: ${early.map(x => `${x.name} ${x.words}`).join('; ')}. ${early.length === 1 ? 'That one stays' : 'Those stay'} as ${early.length === 1 ? 'it is' : 'they are'}${early.some(x => x.j.status === 'scheduled') ? ' unless you keep it private' : ''} (see Approve below).`
        : `Next: review it for each place you post and confirm the upload on Publishing. Nothing is sent until you do.${skipW ? ` ${skipW}` : ''}`;
      btn = btnsFor(autoW ? '' : 'Review and send') || sendBtn(tg[0] || 'youtube', 'See it on Publishing');
    } else if (!pl.todo.length && !pl.going.length) {
      /* R39: a place made ready for his phone is not posted: nothing was sent there, and it waits for him (approvedPlaces.phone) */
      const posted = pl.done.filter(x => !(pl.phone || []).includes(x));
      if ((pl.phone || []).length) { h = `Take ${t.label} is approved (version ${t.version}): ready for you to post from your phone`; p = `${phoneSaid(pl.phone)} ${PUB.PHONE_NEXT}${posted.length ? ` Already done: ${said(posted)}.` : ''}${alsoBit(pl.done)}`; btn = sendBtn(pl.phone[0], 'See it on Publishing'); }
      else { h = `Take ${t.label} is approved (version ${t.version}): nothing left to send`; p = `${cap(said(pl.done))}. Nothing more to send for this version: Publishing lists each place with its status.${alsoBit(pl.done)}`; btn = sendBtn(pl.done[0], 'See it on Publishing'); }
    } else {
      /* R34: once this version went out somewhere, say where it stands and what is left. R38: one that was sent and failed is said
       * as that, and the uploads of an earlier version on a place not named above are listed once */
      const rest = [...pl.going, ...todo], earlyRest = pl.done.length ? [] : early.filter(x => !rest.includes(x.p));
      /* the places he sends himself are named in "Still to do" already: the reminder after it does not name them again */
      const waitShort = mineTodo.length ? `Nothing is sent to ${names(mineTodo)} until you confirm it on Publishing.` : '';
      const phoneP = pl.phone || [], postedP = pl.done.filter(x => !phoneP.includes(x));
      p = [failW, rest.length ? `Still to do: ${said(rest, 'for')}.` : '', autoW, skipW, waitShort, postedP.length ? `Already done: ${said(postedP)}.` : '', phoneP.length ? `${phoneSaid(phoneP)} ${PUB.PHONE_NEXT}` : '',
        alsoThere([...rest, ...postedP, ...phoneP]), earlyRest.length ? `${PUB.outHead(earlyRest)}: ${earlyRest.map(x => `${x.name} ${x.words}`).join('; ')} (see Approve below).` : ''].filter(Boolean).join(' ');
      btn = btnsFor() || sendBtn((pl.going[0] || pl.todo[0]), 'See it on Publishing');
    } }
  else if (s.failed) { h = `Take ${t.label} stopped at ${STAGE_WORDS[s.failed]}`; p = 'Retry runs only that step again. The other takes carry on.'; btn = html`<button type="button" class="btn btn-primary" data-retry="${s.failed}" data-k="next-retry">Retry ${STAGE_WORDS[s.failed].toLowerCase()}</button>`; }
  else if (s.needs) { h = `${STAGE_WORDS[s.needs]} needs you`; p = 'This step is waiting for you. See the steps below.'; btn = html`<button type="button" class="btn btn-primary" data-goto="stages" data-k="next-steps">See the steps</button>`; }
  else if (s.ready && s.blocks) { h = `Ready to watch, but ${plural(s.blocks, 'final check needs', 'final checks need')} you before you can approve`; p = 'Watch it, then fix the check or mark it as fine with a reason.'; btn = html`<button type="button" class="btn btn-primary" data-goto="checks" data-k="next-checks">See final checks</button>`; }
  else if (s.ready) { h = `Ready to watch · ${runLen(t).short}`; const out = outFor(doc, v, t);
    p = ap ? `Take ${ap.label} is approved. Approving this take instead replaces it as the one to send next${out.length ? '; what is already out stays as it is (see Approve below)' : ''}.` : out.length ? `Watch it, then approve it or ask for changes. ${PUB.outHead(out)}: ${out.map(x => `${x.name} ${x.words}`).join('; ')}.` : 'Watch it, then give it thumbs up or down, ask for changes, or approve it.'; btn = html`<button type="button" class="btn btn-primary" data-goto="review" data-k="next-review">Review and approve</button>`; }
  else if (s.waiting) {
    /* R30: the same words as the video's chip ("3 takes: 3 waiting to start"): it said "Being made: Script" before any step ran */
    const i = v.variants.findIndex(x => x.id === t.id), prev = i > 0 ? v.variants[i - 1] : null;
    h = 'Waiting to start';
    p = prev ? `It starts once Take ${prev.label} has finished its script step, while this page is open. Nothing runs while it is closed.` : 'It starts in a moment, while this page is open. Nothing runs while it is closed.';
  }
  else if (s.remake || s.running || s.next) {
    const cur = s.running || s.next;
    h = s.remake ? `Making version ${t.version}: ${STAGE_WORDS[cur]} (step ${stepN(cur)} of ${STAGES.length})` : `Being made: ${STAGE_WORDS[cur]} (step ${stepN(cur)} of ${STAGES.length})`;
    p = others.length ? `You can watch ${others.length > 1 ? 'Takes' : 'Take'} ${list(others.map(x => x.label))} while this one is made.` :'The three takes are made side by side, each starting a step after the one before. You can watch each one as soon as it is ready.';
    if (others.length) btn = html`<button type="button" class="btn btn-primary" data-take="${others[0].id}" data-toplayer data-k="next-watch">Watch Take ${others[0].label}</button>`;
  }
  else { h = 'Waiting to start'; p = 'It starts a step after the take before it, while this page is open.'; }
  /* Wave 7: an approved take with nothing else needing him (no final check, nothing on Publishing) whose video file is not current
   * (export.js fileState, the one judge): the next action is to make the file. Its button goes to the card and focuses Make; it
   * never starts making by itself. The places to send stay beside it. */
  if (s.approved && !s.blocks && !nextPubNeed && playable(t)) {
    let fs = null; try { fs = fileStateOf(v, t); } catch { fs = null; }
    /* R62: a file that matches but is neither saved nor in this page any more is no file for him either: make it again */
    const fw0 = fs && fs.state === 'current' ? fileWordsOf(fs, t, doc) : null, gone = !!fw0 && !fw0.held && !fw0.saved;
    if (fs && (fs.state !== 'current' || gone)) {
      const mk = html`<button type="button" class="btn btn-primary" data-exnext data-k="next-file">${fs.state === 'none' ? 'Make the video file' : 'Make it again'}</button>`;
      p = `${fs.state === 'none' ? 'No video file made yet: make it under Video file below to post it yourself.' : gone ? `${fw0.line} ${fw0.keep}` : fileWordsOf(fs, t, doc).line} ${p || ''}`.trim();
      const open = '<div class="st-next-btns">';
      btn = String(btn || '').startsWith(open) ? open + mk + String(btn).slice(open.length) : html`<div class="st-next-btns">${R(mk)}${R(btn || '')}</div>`;
    }
  }
  const glance = s.ready || s.approved ? glanceHtml(doc, v, t, /data-goto="checks"/.test(btn), s.approved ? nextPubNeed : '', s.approved ? nextPubTodo : '') : '';
  return html`<div class="st-next st-next-${s.kind}" data-focus tabindex="-1"><div><strong class="st-next-h">${h}</strong><p class="small muted">${p}</p></div>${R(btn)}</div>${R(glance)}`;
}
/** R25: the final checks at a glance, under the next action (beside the take cards on a computer): what needs you and what to
 *  look at, each one press from the check itself, counted and named as the final checks card names them. On a computer that card
 *  starts far down the page (about 3,000 to 4,400 px), so this saves the scroll. Only for a take whose checks ran for the version
 *  shown; '' otherwise (the next action then says what is being made). */
const GLANCE_MAX = 4;
function glanceHtml(doc, v, t, nextHasChecks, pubNeed = '', pubTodo = '') {
  const pf = t.stages.preflight; if (!(pf.status === JOB.DONE && pf.version === t.version) || !t.findings.length) return '';
  const all = t.findings.slice().sort((a, b) => (a.resolved - b.resolved) || ['block', 'warn', 'info'].indexOf(a.severity) - ['block', 'warn', 'info'].indexOf(b.severity));
  const lines = new Map(all.map(f => [f.id, lineOf(v, t, f)]).filter(([, x]) => x)), names = findingNames(t, all, lines, ownClaims(v, t));
  const open = all.filter(f => !f.resolved && f.severity !== SEVERITY.INFO), c = checkCounts(v, t), m = measure(v, t);
  const seeAll = nextHasChecks ? '' : html`<button type="button" class="btn btn-quiet btn-sm" data-goto="checks" data-k="gl-all">See all final checks</button>`;
  const head = html`<div class="st-glance-h"><h3 class="small" id="st-glance-h">Final checks for Take ${t.label} <span class="xs faint">· version ${t.version}</span></h3>${R(seeAll)}</div>`;
  /* R30: what you marked as fine, kept or vouched for is said here too: "All clear" alone hid 7 checks let through on your word */
  const onWord = c.done ? html`<p class="small" data-k="gl-done">${R(chip(`${c.done} dealt with on your word`, 'warn'))} ${c.done === 1 ? 'A check was' : `${c.done} checks were`} marked as fine, kept or vouched for by you, each with your reason. <button type="button" class="btn btn-quiet btn-sm" data-goto="checks" data-openpassed data-k="gl-done-go">See ${c.done === 1 ? 'it' : 'them'}</button></p>` : '';
  /* R38: while a Publishing review of the approved take needs him (or its upload failed), this card never says "All clear" beside
   * it: what needs him there is said first, and the take's own checks are named as such */
  /* R39: what is still his to review and send on Publishing, with nothing counted there yet, is said too, and then the take's
   * own checks are named as such, never "All clear" */
  const pub = (pubNeed ? html`<p class="small" data-k="gl-pub">${R(chip('Needs you on Publishing', 'warn'))} ${pubNeed}</p>` : '')
    + (pubTodo ? html`<p class="small" data-k="gl-pubtodo">${R(chip('Still to do on Publishing', 'warn'))} ${pubTodo}</p>` : '');
  if (!open.length && !c.measured) return html`<section class="st-glance" aria-labelledby="st-glance-h" data-k="glance">${R(head)}${R(pub)}${R(pub
    ? html`<p class="small muted">The take's own final checks: nothing needs you and nothing asks you to look.</p>`
    : html`<p class="small muted">${R(chip('All clear', 'ok'))} Nothing needs you and nothing asks you to look.</p>`)}${R(onWord)}</section>`;
  const shown = open.slice(0, GLANCE_MAX), more = open.length - shown.length;
  const item = (f) => { const [w, k] = SEV[f.severity], nm = names.get(f.id)?.full || checkNameOf(f);
    return html`<li>${R(chip(w, k))}<button type="button" class="st-glance-go" data-gofinding="${f.id}" data-gotake="${t.id}" data-k="gl-${f.id}" aria-label="${`${w}: ${nm}. Go to the check`}">${nm}</button></li>`; };
  return html`<section class="st-glance" aria-labelledby="st-glance-h" data-k="glance">${R(head)}${R(pub)}
    <div class="chips">${R(pub ? html`<span class="xs faint">The take's own final checks:</span>` : '')}${R(chip(plural(c.block, 'needs you', 'need you'), c.block ? 'bad' : 'ok'))}${R(chip(`${c.warn} to look at`, c.warn ? 'warn' : 'idle'))}${R(c.done ? chip(`${c.done} dealt with on your word`, 'warn') : '')}</div>
    <ul class="st-glance-list">${R(shown.map(item).join(''))}${R(m?.count ? html`<li>${R(chip('Look at this', 'warn'))}<button type="button" class="st-glance-go" data-goto="pics" data-k="gl-pics" aria-label="${`Look at this: ${plural(m.count, 'problem', 'problems')} measured on the pictures. Go to them`}">${plural(m.count, 'problem', 'problems')} measured on the pictures</button></li>` : '')}</ul>
    ${R(more ? html`<p class="xs faint">And ${more} more in the final checks.</p>` : '')}</section>`;
}
function stagesHtml(doc, v, t) {
  const vs = versionSteps(t), busy = pending(t).length > 0;
  /* version 2 and later: what this version made again for the change, and what it kept (with why it still holds) */
  const banner = t.version > 1 ? html`<p class="st-remake small"><strong>Version ${t.version} ${busy ? 'is being made' : 'is made'}.</strong> Made again for your change: ${stageList(vs.remade) || 'nothing'}.${vs.kept.length ? ` Kept: ${stageList(vs.kept)}.` : ''}</p>` : '';
  return html`<section class="st-card" aria-labelledby="st-steps-h" data-anchor="stages"><div class="st-card-h"><h3 id="st-steps-h" tabindex="-1" data-focus>Steps for Take ${t.label}</h3><span class="xs faint">version ${t.version}</span></div>
    ${R(banner)}
    <ol class="st-steps">${STAGES.map((s, i) => { const st = t.stages[s], old = st.status === JOB.DONE && st.version < t.version && !kept(t, s);
      const [w, k] = old ? ['Waiting to be made again', 'idle'] : ({ queued: [st.reason ? 'Waiting to be made again' : 'Waiting', 'idle'], running: ['Working', 'info'], needs_you: ['Needs you', 'warn'], failed: ['Failed', 'bad'], done: ['Done', 'ok'], cancelled: ['Cancelled', 'idle'] }[st.status]);
      const spoke = s !== 'narration' || st.status !== JOB.DONE || t.voice?.provider === 'elevenlabs' ? '' : ['silent', 'none'].includes(VOICE.state) ? 'Browser voice: could not play on this device, so the take plays with captions only (see Final checks)'
        : VOICE.state === 'ok' ? 'Browser voice: heard on this device' : 'Browser voice: not heard on this device yet (Test the voice above the player)';
      const why0 = st.status === JOB.FAILED ? '' : (st.status === JOB.QUEUED || st.status === JOB.RUNNING) && st.reason ? (st.reason === 'Retry asked for' ? 'You asked for a retry' : `Because: ${st.reason}`)
        : t.version > 1 && vs.kept.includes(s) && st.status === JOB.DONE ? `Kept: ${vs.keptWhy[s]}`
        : t.version > 1 && vs.remade.includes(s) && st.status === JOB.DONE && vs.because[s] ? `Made again for version ${t.version}: ${vs.because[s]}` : '';
      const why = [why0, spoke].filter(Boolean).join(' · ');
      return R(html`<li class="st-step st-${old ? 'queued' : st.status}${spoke && /could not/.test(spoke) ? ' st-step-warn' : ''}" data-k="step-${s}" tabindex="-1"><span class="st-step-n" aria-hidden="true">${i + 1}</span>
        <span class="st-step-t"><span>${STAGE_WORDS[s]}${R(st.attempts > 1 ? html` <span class="xs faint">· ${st.attempts} tries</span>` : '')}</span>${R(why ? html`<span class="xs faint">${why}</span>` : '')}
          ${R(st.error ? html`<span class="st-err">${st.error.startsWith(FAIL_PREFIX) ? R(html`<strong>Simulated failure for the demo:</strong>${st.error.slice(FAIL_PREFIX.length)}`) : st.error}</span>` : '')}</span>
        <span class="st-step-e">${R(chip(w, k))}${R(st.status === JOB.FAILED ? html`<button type="button" class="btn btn-ghost btn-sm" data-retry="${s}" data-k="retry-${s}">Retry</button>` : '')}</span></li>`); })}</ol>
    <p class="xs faint">Steps run in order within each take. The three takes are made side by side, each starting a step after the one before; a failed step stops only its own take.</p></section>`;
}
function packageHtml(doc, v, t) {
  const st = t.stages.metadata, n = stepN('metadata');
  const current = st.status === JOB.DONE && (st.version === t.version || kept(t, 'metadata'));
  const head = (sub) => html`<div class="st-card-h"><h3 id="st-pkg-h">Title, description and cover</h3><span class="xs faint">${sub}</span></div>`;
  if (!made(t, 'metadata')) return html`<section class="st-card" aria-labelledby="st-pkg-h" data-anchor="pkg">${R(head('not made yet'))}
    <p class="small muted">${st.status === JOB.RUNNING ? `Being made now (step ${n} of ${STAGES.length}).` : `Made at step ${n} of ${STAGES.length}, after the cut is put together. ${st.status === JOB.FAILED ? 'That step failed: retry it above.' : 'Not made yet.'}`}</p>${R(moneyHtml(v, t, doc))}</section>`;
  const tags = hashtags(t.description), cw = wordCount(t.thumbnail.text);
  /* R25: which version the words were written for, said in the header and on each field: the step being done for version 2 does
   * not make words written for version 1 "version 2" (the demo never rewrites them). */
  const wf = writtenFor(t), vs = [...new Set(Object.values(wf))].sort((a, b) => a - b), allNow = vs.length === 1 && vs[0] === t.version;
  const keptNow = t.findings.some(f => f.check === 'meta_stale' && f.resolved && f.version === t.version);
  const sub = !current ? `being made again for version ${t.version}` : allNow ? `version ${t.version}` : `written for ${vs.length === 1 ? 'version' : 'versions'} ${list(vs.map(String))} · ${keptNow ? `you kept them for version ${t.version}` : `Take ${t.label} is now version ${t.version}`}`;
  const forV = (k) => current && !allNow ? ` · written for version ${wf[k]}` : '';
  const stale = current ? openStale(t) : null;
  return html`<section class="st-card" aria-labelledby="st-pkg-h" data-anchor="pkg">${R(head(sub))}
    ${R(current ? '' : html`<p class="st-remake small"><strong>Being made again for version ${t.version}.</strong> Below is the new text you asked for; the step finishes it.</p>`)}
    ${R(stale ? html`<p class="small st-apwarn" data-k="pkg-stale"><strong>Written for an earlier version.</strong> Take ${t.label} changed since, so the final checks ask you to read ${staleActions(stale, t, v).words} again: keep them or change them there. <button type="button" class="btn btn-quiet btn-sm" data-gofinding="${stale.id}" data-gotake="${t.id}" data-k="pkg-stale-go" aria-label="${'See the check: ' + staleName(stale)}">See the check</button></p>` : '')}
    <div class="st-pkg">
      <button type="button" class="st-thumb" data-bigthumb data-k="bigthumb" aria-label="${'Open the cover for Take ' + t.label + ' larger: ' + (t.thumbnail.text || 'no text')}">${R(coverSlot(t))}<span class="st-thumb-zoom" aria-hidden="true">Open larger</span></button>
      <div class="st-pkg-top">
        <div><p class="xs faint">Title · ${t.title.length} of 100 characters${forV('title')}</p><p class="st-pkg-t">${t.title || 'No title yet'}</p></div>
        <p class="xs faint">Cover drawn by Tubeline for the demo, vertical (9:16). Cover text: “${t.thumbnail.text}” (${plural(cw, 'word', 'words')})${forV('cover')}</p>
      </div>
      <div class="st-pkg-body">
        <div><p class="xs faint">Description · ${t.description.length.toLocaleString()} of 5,000 characters${forV('description')}</p><p class="small st-pre st-desc-text">${R(descHtml(t.description))}</p></div>
        <p class="xs st-hashes">${R(tags.length ? html`<span class="faint">Hashtags in the description:</span> ${R(tags.map(h => html`<span class="st-hash">${h}</span>`).join(' '))}` : html`<span class="faint">No hashtags in the description.</span>`)}</p>
        <div><button type="button" class="btn btn-quiet btn-sm st-wrapbtn" data-editmeta data-k="editmeta">Change the title, description or cover</button></div>
      </div></div>${R(moneyHtml(v, t, doc))}</section>`;
}
/* ---- Wave 6: what this Short earns from (video.money). His answer, asked beside the title and description and in Publishing's
 * Disclosures (the same field, store.ACTIONS.setVideoMoney; both platforms read it). Not answered by default, never filled in from
 * his goal or anything else. It decides the disclosure checks (production-demo.js money-said, money-product). ---- */
const EARN_OPTS = [['none', 'Nothing'], ['affiliate', 'An affiliate link (paid link)'], ['own', 'My own offer']];
/* the help line: money.js earnsHelp (built from the Money route's DISCLOSE words and the places' own "what to say"), never words of its own */
const EARN_HELP = (k, v) => MONEY.earnsHelp(k, v?.platforms?.length ? v.platforms : PLATFORMS, v);
/* R51: one video goes to both platforms: words in this take about a link play on TikTok too, where his bio link may not be on yet.
 * production-demo.js tiktokLinkTalk is the one judge (Publishing's TikTok review says the same); reading it changes nothing */
function ttLinkHtml(v, t, doc) {
  let r = null; try { r = t && doc ? pd('tiktokLinkTalk')?.(t, v, doc) : null; } catch (e) { console.warn('tiktokLinkTalk', e); }
  if (!r) return '';
  return html`<div class="note warn st-money-tt" id="st-money-tt" role="note">${R(SH.ICONS?.alert || '')}<div><p class="small"><strong>${R(chip('Look at this', 'warn'))} Take ${t.label}, for TikTok.</strong> ${r.message}</p>
    <p class="xs faint">${r.fix} Publishing's TikTok review asks the same, and there you can mark it as fine with a reason.</p>
    ${R(r.at != null ? html`<p class="row-flex"><button type="button" class="btn btn-quiet btn-sm" data-seek="${r.at}" data-k="seek-money-tt" aria-describedby="st-money-tt">Play from ${formatTime(r.at)}</button></p>` : '')}</div></div>`;
}
function moneyHtml(v, t = null, doc = null) {
  const m = v.money || { kind: '', product: '' }, k = m.kind || '', earns = k === 'affiliate' || k === 'own';
  const prod = S?.moneyDraft != null ? S.moneyDraft : m.product, n = [...String(prod || '')].length;
  return html`<fieldset class="st-money" id="st-money" aria-describedby="st-money-s"><legend class="st-lab" id="st-money-l">What this Short earns from ${R(k ? '' : chip('Not answered yet', 'warn'))}</legend>
    <p class="xs faint" id="st-money-s">Your answer for this Short; Publishing asks the same question. It decides the disclosure checks. Tubeline never fills it in for you.</p>
    <div class="st-money-opts" role="radiogroup" aria-labelledby="st-money-l">${EARN_OPTS.map(([x, w]) => R(html`<label class="st-money-o" for="st-money-${x}"><input type="radio" name="st-money-${v.id}" id="st-money-${x}" value="${x}" data-money-kind data-k="money-${x}"${R(k === x ? ' checked' : '')}><span>${w}</span></label>`))}</div>
    ${R(earns ? html`<div class="field st-money-p"><label class="st-lab" for="st-money-prod">${k === 'own' ? 'Name of your offer' : 'Name of the product'} <span class="faint">(80 characters at most)</span></label>
      <input class="input" id="st-money-prod" maxlength="80" autocomplete="off" data-money-product data-k="money-prod" value="${prod || ''}" aria-describedby="st-money-pn st-money-h"><span class="xs faint" id="st-money-pn">${n} of 80 characters${n ? '' : ': the final checks look for it in the script, the cover text and the description'}</span></div>` : '')}
    ${R(k ? html`<p class="xs" id="st-money-h">${EARN_HELP(k, v)}${earns ? R(html` <a href="#/plan?tab=money&amp;sec=say">What to say, on Plan › Money route</a>`) : ''}</p>` : '')}
    ${R(earns ? ttLinkHtml(v, t, doc) : '')}</fieldset>`;
}
function bigThumb(t) {
  stDialog({ title: `Cover for Take ${t.label}`, body: html`<div class="st-bigthumb">${R(thumbnailSvg(t))}</div><p class="xs faint">Drawn by Tubeline for the demo, vertical (9:16). Cover text: “${t.thumbnail.text}”</p>`, actions: [{ label: 'Close', primary: true }] });
}

/* ---- review: feedback, request changes, approve ---- */
/** At most n characters, cut at the last whole word when one ends near the cut ("(10% ei…)" read as a typo), with "…". */
const clipWords = (x, n) => { x = String(x || ''); if (x.length <= n) return x; const c = x.slice(0, n - 1), sp = c.lastIndexOf(' ');
  return (sp > n - 25 ? c.slice(0, sp) : c).replace(/[\s,;:(]+$/, '') + '…'; };
/** A line's first words, for its name in lists: the whole line up to 6 words (or 48 characters), else its first 5 words and "…". */
function firstWords(s, max = 6) {
  const ws = String(s || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (ws.length <= max && ws.join(' ').length <= 48) return ws.join(' ');
  let out = ws.slice(0, max - 1).join(' ').replace(/[,;:.!?…]+$/, '');
  if (out.length > 44) out = out.slice(0, 43).trimEnd();
  return out + '…';
}
/* What each "Look at this" check is about, for the line beside Approve: [one, many(n)]. */
const LOOK_ABOUT = { length: ['the length against your answer'], length_limit: ['the YouTube Shorts length limit'], tiktok_length: ['the TikTok length'],
  originality: ['the title against other titles'], pronunciation: ['a word the voice may say wrongly', (n) => `${n} words the voice may say wrongly`],
  title: ['the title'], description: ['the description', (n) => `${n} points in the description`], thumbnail: ['the cover text'],
  narration_speed: ['the narration speed', (n) => `the narration speed in ${n} scenes`], hook: ['the hook'],
  caption_speed: ['caption speed in one scene', (n) => `caption speed in ${n} scenes`], caption_safe: ['the caption safe area in one scene', (n) => `the caption safe area in ${n} scenes`],
  visual_repeat: ['a repeated picture', (n) => `${n} repeated pictures`], source_owner: ['a source you added', (n) => `${n} sources you added`],
  claim_not_said: ['a claim the words no longer say', (n) => `${n} claims the words no longer say`], missing_claim: ['a claim missing from the list', (n) => `${n} claims missing from the list`],
  unsourced_claim: ['a claim without a source', (n) => `${n} claims without a source`], picture_mismatch: ['a picture and its words', (n) => `${n} pictures and their words`],
  'money-said': ['saying what the Short earns from'], 'money-product': ['the product\'s name'], 'money-link': ['a link viewers can\'t tap', (n) => `${n} links viewers can't tap`],
  'money-unset': ['your answer to what this Short earns from'] };
/** One line for the Approve area, with each kind of check counted and the grammar to match (R21: "2 things to look at are still
 *  open: a word the voice may say wrongly" listed one item for a count of two, and "1 thing ... They do not stop approval"):
 *  "2 things to look at are still open: 2 words the voice may say wrongly. They do not stop approval: look at them in the final
 *  checks first." '' when none is open. The same checks production-demo.js openLooks counts. */
function approveNote(t) {
  const fs = (pd('openLooks')?.(t)) || (t?.findings || []).filter(f => f.severity === SEVERITY.WARN && !f.resolved && f.version === t.version && f.check !== 'approved_before');
  if (!fs.length) return '';
  /* R29: a check on one part of the description is named by that part ("the Sources list in the description"), as in the lists */
  const by = new Map(), about = new Map();
  for (const f of fs) { const p = fieldPart(f), k = p ? p.key : f.check; by.set(k, (by.get(k) || 0) + 1); if (p) about.set(k, [p.one, p.many]); }
  const parts = [...by].map(([k, n]) => { const [one, many] = about.get(k) || LOOK_ABOUT[k] || ['a final check', (m) => `${m} final checks`]; return n === 1 ? one : typeof many === 'function' ? many(n) : one; });
  const N = fs.length, shown = parts.length > 4 ? [...parts.slice(0, 4), 'more'] : parts;
  return `${N} ${N === 1 ? 'thing to look at is' : 'things to look at are'} still open: ${list(shown)}. ${N === 1 ? 'It does' : 'They do'} not stop approval: look at ${N === 1 ? 'it' : 'them'} in the final checks first.`;
}
function reviewSig(doc, v, t) {
  const fb = doc.feedback.filter(f => f.videoId === v.id && f.variantId === t.id), w = watchedOf(doc, t);
  return JSON.stringify([w.sec, w.total, w.all, w.from, w.earlier, w.seenIn, w.since, fb.map(f => doc.ui?.[FB_WATCH]?.[f.id] || 0), S.rcOpen && 1, t.id, t.version, takeReady(t), playable(t), v.approvedVariantId, v.approvedAt, openBlocks(t).length, t.findings.filter(f => !f.resolved).map(f => f.id + f.severity), fb, fb.map(f => requestState(f, t)?.state), S.fb.editing, S.fb.thumb, S.fb.tags, S.rcOpen, S.rc?.scene, S.approveTry === t.id, flashFor(t), S.fbErr, voices.length, t.voice, pending(t).join(), STAGES.map(x => t.stages[x].status).join(),
    /* Wave 4: the approved area's send links and automation line follow Publishing and Settings */
    v.approvedVariantId ? sendLinksHtml(doc, v) : '', shf('afterApprovalWords')?.(doc, v, t.id) || '',
    /* R32: uploads already out (they change by themselves: a release, a send, his phone) */
    v.approvedVariantId === t.id ? '' : earlierHtml(doc, v, t, 'approving'),
    /* R62: the Approve block's words about the video file (made, saved, still in this page) follow the card */
    approveFileWords(v, t, 'below')]);
}
/* ---- Wave 4, approved-take area: "Review and send" for each place the video goes, and what automation will do ----
 * Read through shell.js (the same words Overview and Publishing use), by namespace with a guard, so an older shell.js never
 * stops Studio loading. */
const shf = (name) => (typeof SH[name] === 'function' ? SH[name] : null);
/* R32: uploads of an earlier version (or another take) already out or waiting (shell.js earlierOut, the words Overview uses) */
const earlierOf = (doc, v) => shf('earlierOut')?.(doc, v) || [];
/** Before approving take t: every upload of this video already out or waiting (the approved take's too: once t is approved they
 *  are all earlier ones), named from t's side: "Version 2" (t's own), "Take A, version 1" (another take). */
const outFor = (doc, v, t) => (shf('jobsOut')?.(doc, v) || []).filter(x => x.j.variantId).map(x => {
  const o = (v.variants || []).find(y => y.id === x.j.variantId); return { ...x, name: x.j.variantId === t.id ? `Version ${x.j.version}` : `Take ${o?.label || '?'}, version ${x.j.version}` }; });
/** The earlier uploads under the approve area: each named, with what approving (or the approval here) does not change, and
 *  "Keep it private" on a YouTube release still to come. '' when there are none. */
/** R37: an "Already out" row (publish-demo.js alreadyOutWords) with its place in front: two rows both read "Version 1 (“…”): …",
 *  one on YouTube Shorts and one on TikTok, with nothing saying which was which. "On YouTube Shorts, version 1 …" once it is
 *  there; "For TikTok, …" while it is still being sent or waits for his phone (nothing is there yet). */
const onPlace = (e, words) => `${e.onPlatform ? 'On' : 'For'} ${e.place || PLATFORM_NAMES[e.platform] || e.platform}, ${lc(noTikTokTitle(e, words))}`;
/** R37: the name of the "Keep … private" button under Approve for one earlier upload (a platformRecord entry): "Keep take A,
 *  version 1 private". R38: always with the take's letter, the take's own versions too (it said "Keep version 1 private", while
 *  Approve, its dialog and the feedback all say "Take A, version 1"). The approve dialog, the change warnings and the Keep it
 *  private dialog it opens name it the same way. */
const keepLabel = (e) => `Keep ${lc(e.name)} private`;
const quoteList = (xs) => list(xs.map(x => `“${x}”`)).replace(/ and “/, ' or “');
/** R37: in the approve dialog, where to keep a scheduled YouTube release private: the button by its name under Approve (behind the
 *  dialog), or Publishing. It used to say "(in Approve, or on Publishing)", which did not say what to press. '' when none. */
function keepWhere(rows) {
  const sch = rows.map(r => r.entry).filter(e => e.platform === 'youtube' && e.status === 'scheduled'); if (!sch.length) return '';
  return ` To stop ${sch.length === 1 ? 'the scheduled one' : 'a scheduled one'} going public, press Not now, then ${quoteList(sch.map(keepLabel))} under Approve on this page; or keep it private on Publishing.`;
}
/** R37: approving takes nothing down, on any platform it is on: each platform's own place to remove one is named (YouTube Studio for
 *  a YouTube upload, scheduled, private or public; the TikTok app for a TikTok post). It used to name only the TikTok app when only
 *  the TikTok post was public, though a YouTube upload was out too. '' when nothing is on a platform. */
function takeDownWhere(rows) {
  const es = rows.map(r => r.entry).filter(e => e.onPlatform || e.going); if (!es.length) return '';
  const ps = PLATFORMS.filter(p => es.some(e => e.platform === p)), one = es.length === 1;
  const where = ps.length > 1 ? 'in YouTube Studio for YouTube Shorts, or in the TikTok app for TikTok' : ps[0] === 'tiktok' ? 'in the TikTok app' : 'in YouTube Studio';
  return ` Approving does not take ${one ? 'it' : 'any of them'} down: Tubeline does not delete uploads. To remove ${one ? 'it' : 'one'}, delete it yourself ${where}.`;
}
/** R39: a YouTube upload's title in brackets after its name; '' for TikTok, where a post has a caption and no title (it read
 *  "On TikTok, version 2 (“What If the Moon Disappeared Tonight?”)"). */
const ytTitle = (j) => (j?.platform || 'youtube') === 'youtube' && j?.title ? ` (“${j.title}”)` : '';
/** R39: an "Already out" row of a TikTok post without the title the engine's words put after its name (publish-demo.js
 *  alreadyOutWords quotes the job's title for every platform): just the take and version, then where it stands. */
function noTikTokTitle(e, words) {
  const t = e?.job?.title; if (e?.platform !== 'tiktok' || !t) return words;
  const at = words.indexOf(' (“'), end = at < 0 ? -1 : words.indexOf('”): ', at);
  return at > 0 && end > at && !words.slice(0, at).includes(':') ? words.slice(0, at) + words.slice(end + 2) : words;
}
function earlierHtml(doc, v, t, how) {
  /* R36: every version already out, the approved one included, from the engine's one record (publish-demo.js alreadyOutWords):
   * a version already there is said to be there (with how many copies), never "sending it puts another copy there" */
  const ao = PUB.alreadyOutWords(doc, v.id, t.id, t.version, how); if (!ao.rows.length) return '';
  const rows = ao.rows.map(({ entry: e, words }) => html`<li data-k="appr-early-${e.jobId}"><span>${onPlace(e, words)}</span>${R(e.platform === 'youtube' && e.status === 'scheduled' ? html` <button type="button" class="btn btn-quiet btn-sm" data-keepjob="${e.jobId}" data-k="appr-keep-${e.jobId}">${keepLabel(e)}<span class="sr-only">: ${e.job.title || v.title}</span></button>` : '')}</li>`);
  return html`<div class="st-early small" data-k="appr-early"><p><strong>${ao.head}:</strong></p><ul class="st-early-list">${rows.map(R)}</ul>${R(ao.tail ? html`<p class="xs faint">${ao.tail}</p>` : '')}</div>`;
}
/* R37: automation's own YouTube upload, from the engine's one decision (automationPlanFor: auto_sending, auto_failed, auto_sent), so
 * a failed one is never "sent" here while Publishing and the Automation cards say it did not arrive */
function autoSentW(doc, v, j) {
  const pl = PUB.automationPlanFor(doc, v.id);
  if (pl.code === 'auto_failed' && pl.jobId === j.id) return `${pl.words} `;
  return ['uploading', 'processing', 'uncertain'].includes(j.status) ? 'Tubeline (automation) is sending the YouTube Shorts upload now, as you allowed in Settings. '
    : ['failed', 'missed'].includes(j.status) ? '' : 'Tubeline (automation) sent the YouTube Shorts upload, as you allowed in Settings. ';
}
/** R37, demo: where to try automation again after this example went out, as Settings, Automation offers it (store.copyExample
 *  makes at most 3 practice copies): a copy not made yet (no takes) is opened, never a fourth one suggested; with all 3 made and
 *  each one already made, nothing is suggested (Settings says how to start over). '' outside the demo or the example. */
function practiceLink(doc, v) {
  /* R38: never on a practice copy itself (it said "make a practice copy to watch automation" on the copy, beside the paused
   * pickup promise), and only while automation runs and leaves the example to him for a reason a fresh copy does not have */
  if (doc.mode !== 'demo' || !v.seed || v.copyOf) return '';
  const code = PUB.automationPlanFor(doc, v.id).code, run = PUB.automationStatus(doc).state;
  if (run !== 'on' || !['has_job', 'you_sent', 'owner_chose', 'before_on'].includes(code)) return '';
  const src = (doc.videos || []).find(x => x.seed && !x.copyOf); if (!src) return '';
  const copies = (doc.videos || []).filter(x => x.copyOf === src.id), open = copies.find(x => x.id !== v.id && !(x.variants || []).length);
  if (open) return html` <a href="#/studio/${open.id}" data-k="appr-practice">To watch automation pick a video up, open “${open.title}”, a practice copy with no takes yet (demo)</a>`;
  return copies.length < 3 ? ' <a href="#/settings/automation" data-k="appr-practice">To watch automation pick a video up, make a practice copy of the example in Settings, Automation (demo)</a>' : '';
}
function sendLinksHtml(doc, v) {
  const tg = shf('sendTargets')?.(doc, v) || shf('videoTarget')?.(doc, v)?.platforms || PLATFORMS, words = shf('jobStateWords'), jf = shf('jobFor'), cur = shf('jobIsCurrent');
  const sentNow = (p) => { const j = jf?.(doc, v, p); return !!j && !!cur?.(v, j) && ['uploading', 'processing', 'scheduled', 'live', 'private_done', 'phone', 'uncertain', 'failed', 'missed'].includes(j.status); };
  /* R32: each place says where the approved version stands and, after it, any earlier version there (R39: placeWords, the parts of
   * shell.js placeLines, with the take and version named: "Take B, version 2: not reviewed yet. Also here: take A, version 1, …") */
  const early = earlierOf(doc, v), t0 = (v.variants || []).find(x => x.id === v.approvedVariantId), pw = t0 ? placeWords(doc, v, t0) : null;
  const rowWords = (p) => { const o = pw.olds(p); return `${cap(pw.tv)}: ${pw.now(p)}.${o.length ? ` Also here: ${o.join('; ')}.` : ''}`; };
  const rows = tg.map(p => { const name = PLATFORM_NAMES[p], sent = sentNow(p), pl = pw && early.some(x => x.p === p);
    return html`<li><a class="btn btn-ghost btn-sm" href="#/publishing/${v.id}?p=${p}" data-k="appr-send-${p}">${sent ? `See ${name} on Publishing` : `Review and send on ${name}`}</a><span class="xs faint">${pl ? rowWords(p) : words ? words(doc, v, p) : ''}</span></li>`; });
  const anySent = tg.some(sentNow);
  /* what automation does next with the YouTube upload (shell.js autoNext: the same sentence Overview and Settings say) */
  const auto = tg.includes('youtube') && !sentNow('youtube') ? shf('autoNext')?.(doc, v) : null;
  /* R37: TikTok is not added here: the "Next" card above says once that it waits for him (and only while it is still to send),
   * and its own row in this list says where it stands. It said "TikTok waits for you." twice, and also once TikTok was done. */
  const autoLine = auto ? html`<p class="xs st-apauto${auto.waits ? ' is-wait' : ''}" data-k="appr-auto">${auto.words}</p>` : '';
  /* R32: why automation leaves it to him (approved before it was turned on, or a YouTube upload of it was set up before) */
  const skip = !auto && tg.includes('youtube') && !sentNow('youtube') ? shf('autoSkipWords')?.(doc, v) || '' : '';
  /* R34: in the demo, a practice copy is how to see automation pick a video up after this one went out (Settings, Automation) */
  const skipLine = skip ? html`<p class="xs st-apauto" data-k="appr-auto">${skip}${R(practiceLink(doc, v))}</p>` : '';
  const what = early.length && t0 ? `Version ${t0.version} is not sent anywhere yet` : 'Nothing is sent yet';
  const none = auto ? `${what}: each place you post has its own review. Apart from what automation (which you turned on) does with the YouTube Shorts upload, every upload asks you to confirm it first.` : `${what}: each place you post has its own review, and every upload asks you to confirm it first.`;
  return html`<ul class="st-send" aria-label="Review and send">${rows.map(R)}</ul>${R(autoLine)}${R(skipLine)}${R(t0 ? earlierHtml(doc, v, t0, 'approved') : '')}
    <p class="xs faint">${anySent ? `${sentNow('youtube') && jf?.(doc, v, 'youtube')?.auto ? autoSentW(doc, v, jf(doc, v, 'youtube')) : ''}What was sent is listed on Publishing with its status.` : none} Any change to this take takes the approval back, so the version you approved is the one that goes out.${t0 && stillScheduledWords(doc, v, t0) ? ' A change does not stop an upload already scheduled: it goes public at its time unless you keep it private (above).' : ''}</p>`;
}
function reviewHtml(doc, v, t) {
  const s = takeState(t, v), fbs = doc.feedback.filter(f => f.videoId === v.id && f.variantId === t.id).sort((a, b) => (b.editedAt || b.createdAt).localeCompare(a.editedAt || a.createdAt));
  const F = S.fb, editing = F.editing && fbs.find(f => f.id === F.editing);
  /* new thumbs, tags and notes are about a cut you watched: they open once this version can be played. Feedback you already gave
   * is about the version you watched then, so it can always be edited (R20: its Edit button used to go while a new version was
   * being made) */
  const canRate = playable(t) || !!editing, noRate = s.failed ? `Step ${stepN(s.failed)} (${STAGE_WORDS[s.failed].toLowerCase()}) stopped, so there is no cut to watch yet.`
    : s.remake ? `Version ${t.version} is being made, so there is no cut of it to watch yet.` : 'This take is still being made, so there is no cut to watch yet.';
  const approvedOther = v.approvedVariantId && v.approvedVariantId !== t.id ? v.variants.find(x => x.id === v.approvedVariantId) : null;
  /* the "Look at this" checks still open: they never stop approval, but are said here, next to the button */
  const looks = s.ready && !s.failed ? approveNote(t) : '';
  /* R21: a written change request still open on this take is said here too, before you approve (approving does not close it) */
  const openReqs = fbs.filter(f => ['open', 'newer'].includes(requestState(f, t)?.state));
  const reqNote = openReqs.length ? html`<p class="small st-apnote" data-k="appr-req">${openReqs.length === 1
      ? `Your written change request${requestParts(openReqs[0]).note ? ` “${clipWords(requestParts(openReqs[0]).note, 60)}”` : ''} (asked on version ${openReqs[0].version}) is still open: it shows “${requestState(openReqs[0], t).state === 'newer' ? `Version ${requestState(openReqs[0], t).version} is made since` : 'Asked for, not made'}” in Your feedback above.`
      : `${openReqs.length} written change requests are still open: see Your feedback above.`} ${(() => { const one = openReqs.length === 1, it = one ? 'it' : 'them';
        return `${s.approved ? `Approval did not close ${it}` : `Approving does not close ${it}`}: close ${it} there once ${one ? 'it no longer applies' : 'they no longer apply'}.`; })()}</p>` : '';
  const refuse = refusal(s, t), w = watchedOf(doc, t);
  const thumbBtn = (k, label) => html`<button type="button" class="st-thumbbtn" data-thumb="${k}" data-k="thumb-${k}" aria-pressed="${F.thumb === k ? 'true' : 'false'}" aria-label="${label}">${R(k === 'up' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2.6 2.2L13 9h5.5a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.1 20H7"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 13V4h3v9zM17 13l-4 8a2 2 0 0 1-2.6-2.2L11 15H5.5a2 2 0 0 1-2-2.4l1.4-7A2 2 0 0 1 6.9 4H17"/></svg>')}<span>${label}</span></button>`;
  const fbItem = (f) => {
    const rs = requestState(f, t), parts = f.requestChanges ? requestParts(f) : null;
    const rchip = !rs ? '' : rs.state === 'closed' ? chip(f.madeVersion ? `Made in version ${f.madeVersion}` : 'Request closed', 'ok')
      : rs.state === 'made' ? chip(`Made in version ${rs.version}`, 'ok') : rs.state === 'making' ? chip(`Being made: version ${rs.version}`, 'info')
      : rs.state === 'newer' ? chip(`Version ${rs.version} is made since`, 'ok') : chip('Asked for, not made', 'warn');
    const canClose = rs && ['open', 'newer', 'made'].includes(rs.state);
    /* each button says which item it acts on (a screen reader hears more than "Edit, Edit, Delete") */
    const clip = (x, n) => x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x;
    const named = f.requestChanges ? `change request${parts?.note ? ` “${clip(parts.note, 50)}”` : ''}` : [f.thumb === 'up' ? 'thumbs up' : f.thumb === 'down' ? 'thumbs down' : '', inOrder(f.tags).join(', '), f.note && !f.tags.length ? `“${clip(f.note, 50)}”` : ''].filter(Boolean).join(', ') || 'feedback';
    const on = `on version ${f.version}, ${ago(f.createdAt)}`;
    /* R21: what a request changed is history: "the cover text (changed to “Tides vanish!”)", never "(now ...)", which stayed after
     * the cover was changed again (requests saved before R21 are read the same way) */
    const changed = parts?.changed ? parts.changed.replace(/\(now “/g, '(changed to “') : '';
    const body = parts ? [parts.note && html`<p class="small st-pre">${parts.note}</p>`, changed && html`<p class="xs st-fb-tags">Changed: ${changed}</p>`,
      rs.state === 'open' && html`<p class="xs faint">RICHARD's AI is not switched on, so a written request is not acted on in the demo. Close it when it no longer applies.</p>`].filter(Boolean).join('')
      : [f.tags.length && html`<p class="xs st-fb-tags">${inOrder(f.tags).join(' · ')}</p>`, f.note && html`<p class="small st-pre">${f.note}</p>`].filter(Boolean).join('');
    return html`<li class="st-fb" data-k="fb-${f.id}"><div class="st-fb-top"><span class="chips">${R(f.thumb ? chip(f.thumb === 'up' ? 'Thumbs up' : 'Thumbs down', f.thumb === 'up' ? 'ok' : 'bad') : '')}${R(f.requestChanges && !f.thumb ? chip('Change request', 'idle') : '')}${R(rchip)}<span class="xs faint">on version ${f.version} · ${ago(f.createdAt)}${!f.requestChanges && fbWatchWords(doc, f) ? ` · ${fbWatchWords(doc, f)}` : ''}${f.editedAt ? ` · edited ${ago(f.editedAt)}` : ''}</span></span>
      <span class="st-fb-act">${R(canClose ? html`<button type="button" class="btn btn-quiet btn-sm" data-fbclose="${f.id}" data-k="fbclose-${f.id}" aria-label="${'Close ' + named + ', ' + on}">Close request</button>` : '')}${R(!f.requestChanges ? html`<button type="button" class="btn btn-quiet btn-sm" data-fbedit="${f.id}" data-k="fbedit-${f.id}" aria-label="${'Edit feedback: ' + named + ', ' + on}">Edit</button>` : '')}<button type="button" class="btn btn-quiet btn-sm" data-fbdel="${f.id}" data-k="fbdel-${f.id}" aria-label="${'Delete ' + (f.requestChanges ? '' : 'feedback: ') + named + ', ' + on}">Delete</button></span></div>
      ${R(body)}</li>`;
  };
  return html`<section class="st-card st-review" aria-labelledby="st-review-h" data-anchor="review"><div class="st-card-h"><h3 id="st-review-h" tabindex="-1" data-focus>Review Take ${t.label}</h3><span class="xs faint">version ${t.version}</span></div>
    ${R(flashFor(t) ? html`<p class="st-flash small${S.flash?.past ? ' is-past' : ''}" data-k="st-flash">${flashFor(t)}</p>` : '')}
    <div class="st-block">
      <h4>Your feedback ${R(editing ? html`<span class="xs faint">· editing feedback from ${ago(editing.createdAt)} (version ${editing.version})</span>` : '')}</h4>
      <p class="xs faint">Feedback teaches RICHARD what you like and steers the “watch first” pick. It is not approval. <a href="#/settings/learning">What RICHARD learned</a></p>
      ${R(canRate && !editing && !w.sec ? html`<p class="small st-watchhint" data-k="fb-unwatched"><span><strong>You have not watched this take yet.</strong> Your thumbs, tags and note teach RICHARD what you like, so they are best given after watching it.${w.earlier ? ` ${earlierWords(w, t)}` : ''}</span> <button type="button" class="btn btn-quiet btn-sm" data-seek="0" data-k="fb-watch">Watch Take ${t.label}</button></p>` : '')}
      ${R(canRate && !editing && w.sec && !w.all ? html`<p class="small st-watchhint" data-k="fb-part"><span><strong>${playedLine(w, t)}</strong> Your thumbs, tags and note teach RICHARD what you like, so they are best given after watching all of it.</span> <button type="button" class="btn btn-quiet btn-sm" data-seek="${w.from}" data-k="fb-watchrest">Watch the rest</button></p>` : '')}
      ${R(canRate ? html`<div class="row-flex st-thumbs">${R(thumbBtn('up', 'Thumbs up'))}${R(thumbBtn('down', 'Thumbs down'))}</div>
      ${TAG_GROUPS.map(([name, hint, tags], gi) => R(html`<div class="st-tagrow"><span class="st-tagrow-h" id="st-tg-${gi}"><strong class="small">${name}</strong> <span class="xs faint">${hint}</span></span>
        <div class="st-tags" role="group" aria-labelledby="st-tg-${gi}">${tags.map(g => R(html`<button type="button" class="st-tag" data-tag="${g}" data-k="tag-${g}" aria-pressed="${F.tags.includes(g) ? 'true' : 'false'}">${g}</button>`))}</div></div>`))}
      ${R(field('st-fb-note', 'Note <span class="faint">(optional)</span>', html`<textarea class="input st-ta" id="st-fb-note" rows="2" maxlength="1000" data-bind="fb.note" data-k="fb-note" placeholder="What worked, what did not">${F.note}</textarea>`))}
      <div class="row-flex"><button type="button" class="btn btn-ghost" data-fbsave data-k="fb-save"${R(S.fbErr ? ' aria-describedby="st-fb-err"' : '')}>${editing ? 'Save changes' : 'Save feedback'}</button>${R(editing ? html`<button type="button" class="btn btn-quiet" data-fbcancel data-k="fb-cancel">Cancel editing</button>` : '')}</div>
      ${R(S.fbErr ? html`<p class="small st-refused" id="st-fb-err">${S.fbErr}</p>` : '')}`
        : html`<p class="small st-norate" data-k="fb-wait"><strong>Rating opens once you can watch this take.</strong> ${noRate} Thumbs, tags and notes are about the cut you watched, so they wait for it.</p>`)}
      ${R(fbs.length ? html`<ul class="st-fbs" aria-label="Feedback on Take ${t.label}">${fbs.map(f => R(fbItem(f)))}</ul>` : html`<p class="xs faint">No feedback on this take yet.</p>`)}
    </div>
    <div class="st-block">
      <h4>Request changes</h4>
      ${R(S.rcOpen ? rcHtml(doc, v, t) : html`<p class="xs faint">Change the scene words, voice, pronunciation, title, description or cover text. Only the steps that use what you changed are made again.</p>
        <div><button type="button" class="btn btn-ghost" data-rcopen data-k="rc-open">Request changes</button></div>`)}
    </div>
    <div class="st-block st-approve">
      <h4>Approve</h4>
      ${R(s.approved ? html`<p class="small"><span class="chip chip-ok"><i aria-hidden="true"></i>Approved</span> Version ${t.version}, ${when(v.approvedAt, doc)}.</p>
          ${R(s.blocks ? html`<p class="small st-apwarn"><strong>Approved, but ${plural(s.blocks, 'final check needs', 'final checks need')} you.</strong> The checks ran again after you approved it. ${R(seeCheck(t, 'appr-check'))}</p>` : '')}
          ${R(reqNote)}
          ${R(sendLinksHtml(doc, v))}
          <div><button type="button" class="btn btn-ghost" data-unapprove data-k="unapprove">Take back approval</button></div>`
        : html`${R(approvedOther ? html`<p class="small">Take ${approvedOther.label} is approved now. Approving this take replaces it as the one to send next.</p>` : '')}
          ${R(earlierHtml(doc, v, t, 'approving'))}
          ${R(!refuse ? reqNote : '')}
          ${R(!refuse ? html`<p class="small ${w.all ? 'faint' : 'st-apnote'}" data-k="appr-watch" id="st-appr-watch">${watchWords(w, t)}${R(!w.all ? html` <button type="button" class="btn btn-quiet btn-sm" data-seek="${w.from}" data-k="appr-watchbtn">${w.sec ? 'Watch the rest' : 'Watch it'}</button>` : '')}</p>` : '')}
          <div class="row-flex"><button type="button" class="btn btn-primary${refuse ? ' is-off' : ''}" data-approve data-k="approve" aria-describedby="st-appr-why${R(refuse ? '' : ' st-appr-watch')}"${R(refuse ? ' aria-disabled="true"' : '')}>Approve this take</button></div>
          <p class="small ${refuse && S.approveTry === t.id ? 'st-refused' : 'faint'}" id="st-appr-why">${refuse ? 'Not yet: ' + lc(refuse) : `Approving is separate from thumbs up, and asks you to confirm. ${approveFileWords(v, t, 'below')}`}${R(refuse && s.blocks && !s.failed && s.ready ? html` <button type="button" class="btn btn-quiet btn-sm" data-goto="checks" data-k="appr-checks">See final checks</button>` : '')}</p>
          ${R(!refuse && looks ? html`<p class="small st-apnote">${looks} <button type="button" class="btn btn-quiet btn-sm" data-goto="checks" data-k="appr-looks">See final checks</button></p>` : '')}
          ${R(shf('afterApprovalWords')?.(doc, v, t.id) ? html`<p class="small st-apauto" data-k="appr-auto">${shf('afterApprovalWords')(doc, v, t.id)}</p>` : '')}`)}
    </div></section>`;
}
/** What deleting one piece of feedback does, said before it is done (R25). A change request is never counted in What RICHARD
 *  learned (production-demo.js learnedPreferences keeps requests apart), and the version made from it stays: deleting the
 *  request changes nothing in the take. Thumbs, tags and a note are counted there unless they came before a reset; only thumbs
 *  steer the "watch first" pick. {title, body, go, done}. */
function deleteAsk(doc, f, t) {
  if (f.requestChanges) {
    const changed = !!requestParts(f).changed, made = Number(f.madeVersion) || 0;
    const keeps = made ? `Version ${made}, made from it, stays as it is: deleting the request changes nothing in Take ${t.label}.`
      : changed ? `The changes made from it stay in Take ${t.label}: deleting the request changes nothing in the take.` : `Nothing in Take ${t.label} changes.`;
    return { title: 'Delete this change request?', go: 'Delete the request', done: 'Change request deleted. The take did not change.',
      body: html`<p>It is removed from Take ${t.label}'s feedback list. ${keeps}</p><p class="small muted">Change requests are not counted in What RICHARD learned, so what it learned stays the same. This cannot be undone.</p>` };
  }
  const since = doc?.learning?.resetAt || null, counted = !since || f.createdAt > since || (f.editedAt && f.editedAt > since);
  const steers = counted && f.thumb ? ', and it no longer steers the “watch first” pick' : '';
  return { title: 'Delete this feedback?', go: 'Delete', done: 'Feedback deleted.',
    body: html`<p>It is removed from Take ${t.label}${counted ? `. What RICHARD learned stops counting it${steers}.` : `. It was given before you reset What RICHARD learned, so it is not counted there now.`}</p><p class="small muted">Approval and the take itself do not change. This cannot be undone.</p>` };
}
/** Why a take cannot be approved yet, or ''. */
function refusal(s, t) {
  return s.failed ? `Step ${stepN(s.failed)} (${STAGE_WORDS[s.failed].toLowerCase()}) failed. Retry it first.` : !s.ready ? (s.remake ? `Version ${t.version} is still being made.` : 'This take is not finished yet.') : s.blocks ? `${plural(s.blocks, 'final check needs', 'final checks need')} you first.` : '';
}
/* Scene words are kept per scene while the form is open (drafts: scene id -> words), so switching scenes in the list never
 * loses what you typed, and every scene you changed is made in the same press. R21: the form opens on the scene you are
 * watching (where the player is, paused or playing), not always on scene 1. */
/* R26: which scene the form starts on, and why, said beside the scene list: the scene the player is at ("where you paused at
 * 0:10"), once it has moved off the start; else the scene the first open check about a scene's words points at; else scene 1. A
 * critic nearly rewrote scene 3 because the form opened on it without saying why. {i, why: 'paused' | 'playing' | 'check' | '',
 * at (seconds), name (the check's name)} */
function rcPick(t) {
  const n = t.scenes.length, p = player?.state?.();
  const total = t.scenes.reduce((x, y) => x + (Number(y.dur) || 0), 0);
  if (n && p && p.takeId === t.id && ((Number(p.t) || 0) >= 0.5 || (Number(p.idx) || 0) > 0)) return { i: clamp(Number(p.idx) || 0, 0, n - 1), why: p.playing ? 'playing' : (Number(p.t) || 0) >= total - 0.5 ? 'ended' : 'paused', at: Number(p.t) || 0 };
  const sev = ['block', 'warn'], f = t.findings.filter(x => !x.resolved && x.version === t.version && sev.includes(x.severity) && x.sceneId && SCENE_FIX.includes(x.check))
    .sort((a, b) => sev.indexOf(a.severity) - sev.indexOf(b.severity))[0];
  const i = f ? t.scenes.findIndex(s => s.id === f.sceneId) : -1;
  return i >= 0 ? { i, why: 'check', name: checkNameOf(f), sev: f.severity } : { i: 0, why: '' };
}
/* R31: the form opens on "Choose a scene", never on a scene by itself: a critic nearly changed the scene the player had stopped
 * on. The scene the player is at (or the one a check points at) is still marked in the list ("where you paused"), and named in
 * the line under it, so it is one choice away. */
function rcInit(t) {
  const pk = rcPick(t), sc = t.scenes[pk.i] || t.scenes[0];
  return { note: '', scene: '', sceneText: '', drafts: {}, pick: { ...pk, scene: sc?.id || '' }, voice: t.voice.name, rate: t.voice.rate, pWord: '', pSay: '', title: t.title, description: t.description, thumb: t.thumbnail.text };
}
/** Where the marked scene is, in a few words: "where you paused at 0:10", "the hook check needs you there". */
function rcWhere(pk) {
  return pk.why === 'check' ? `the ${pk.name} check ${pk.sev === 'block' ? 'that needs you' : 'to look at'} is about it`
    : pk.why === 'ended' ? `the take played to its end (${formatTime(pk.at)}) there`
    : `the player is ${pk.why === 'playing' ? 'playing it now' : 'paused there'}, at ${formatTime(pk.at)}`;
}
/** The line under the scene list: which scene is shown and why. */
function rcPickWords(t, r) {
  const i = t.scenes.findIndex(s => s.id === r.scene), n = i + 1, pk = r.pick || {};
  if (i < 0) { const j = t.scenes.findIndex(s => s.id === pk.scene);
    return `Choose the scene whose words you want to change.${j >= 0 && pk.why ? ` Scene ${j + 1} is marked in the list: ${rcWhere(pk)}.` : ''}`; }
  return `Scene ${n} is shown${pk.scene === r.scene && pk.why ? ` (${rcWhere(pk)})` : ''}. To change another scene's words, pick it above; words you typed for a scene are kept.`;
}
/** R31: a scene's words in the scene list: as version N of the take has them now, or the new words you typed for it in this form
 *  ("your new words: ..."); its first words, cut between words. */
const rcLabelWords = (text) => { const ws = String(text || '').trim().split(/\s+/).filter(Boolean); return ws.length > 7 ? ws.slice(0, 6).join(' ') + '…' : ws.join(' '); };
/** The scenes whose words were changed in the open form, in scene order: [{sc, n, text}] */
function rcScenes(t) {
  const r = S.rc; if (!r) return [];
  return t.scenes.map((sc, i) => ({ sc, n: i + 1, text: r.drafts?.[sc.id] ?? (sc.id === r.scene ? r.sceneText : sc.text) })).filter(x => x.text.trim() !== x.sc.text);
}
/** R37: this video's uploads still scheduled to go public on YouTube (the engine's one record, publish-demo.js platformRecord),
 *  named from take t's side, in one sentence: a change to the approved take, or taking its approval back, does not stop them.
 *  "Version 1 stays scheduled on YouTube Shorts and still goes public at Tue 9 Dec, 5:00 pm unless you keep it private: “Keep
 *  take A, version 1 private” under Approve, or on Publishing." (Already out and Publishing say the same.) '' when there are none. */
function stillScheduledWords(doc, v, t) {
  let es = [];
  try { es = PUB.platformRecord(doc, v.id).entries.filter(e => e.takeId && e.platform === 'youtube' && e.status === 'scheduled' && Date.parse(e.publishAt) > Date.now()); }
  catch (e) { console.warn('the scheduled uploads could not be read', e); return ''; }
  if (!es.length) return '';
  const nm = (e) => e.takeId === t.id ? `version ${e.version}` : lc(e.name), one = es.length === 1, names = list(es.map(nm));
  const at = one ? `at ${when(es[0].publishAt, doc)}` : `at their times (${es.map(e => `${nm(e)}: ${when(e.publishAt, doc)}`).join('; ')})`;
  return `${names.charAt(0).toUpperCase() + names.slice(1)} ${one ? 'stays' : 'stay'} scheduled on YouTube Shorts and still ${one ? 'goes' : 'go'} public ${at} unless you keep ${one ? 'it' : 'them'} private: ${quoteList(es.map(keepLabel))} under Approve, or on Publishing.`;
}
/** R37: after a change took the approval back (t2: the take as changed): said with what it did not stop, as the warning before it
 *  said ("Version 1 stays scheduled on YouTube Shorts …"). */
function backWords(videoId, t2) {
  const doc = CTX.store.get(), v = doc.videos.find(x => x.id === videoId), sch = v ? stillScheduledWords(doc, v, t2) : '';
  return ` Its approval was taken back: approve the new version once it is made.${sch ? ` ${sch}` : ''}`;
}
/** Said before a change is made to the approved take: changing it takes the approval back. R37: an upload of it already scheduled
 *  on YouTube is not stopped by that, and the warning says so (it only said the approval was taken back). */
const approvalLine = (v, t, id, what = 'Making these changes') => {
  if (v.approvedVariantId !== t.id) return '';
  const sch = stillScheduledWords(CTX.store.get(), v, t);
  return html`<p class="small st-apwarn" id="${id}"><strong>Take ${t.label} is approved.</strong> ${sch ? `${what} takes the approval back (you approve the new version once it is made), but it does not stop an upload already scheduled. ${sch}` : `${what} takes the approval back, so the version that goes out is one you approved: you approve the new version once it is made.`}</p>`;
};
/** R28: "Put scene N's old words back": the example script's words for that scene, the ones checked against its sources, back in
 *  the box (nothing is made until you press the form's button). One name wherever it is offered (a final check's "Change scene
 *  N's words" box, and Request changes), the same words the final checks and RICHARD use ("put scene 7's old words back"). */
const oldWordsHtml = (key, n, was) => html`<div class="row-flex st-f-old"><button type="button" class="btn btn-quiet btn-sm" data-oldwords="${key}" data-k="${key}-old" aria-describedby="st-${key}-oldw">Put scene ${n}'s old words back</button><span class="xs faint" id="st-${key}-oldw">The example script's words, checked against its sources: “${clipWords(was, 140)}”</span></div>`;
function rcHtml(doc, v, t) {
  const r = S.rc, sc = t.scenes.find(x => x.id === r.scene), edited = rcScenes(t), editedIds = new Set(edited.map(x => x.sc.id));
  const others = edited.filter(x => x.sc.id !== r.scene);
  const remakes = (k) => html`<span class="xs faint st-remakes">Makes again: ${stageList(remakesFor(k))}</span>`;
  /* the same natural English voices Settings > Voice offers (no novelty or effect voices) */
  const vlist = goodVoices(voices, 'en'), rates = RATES.some(([x]) => x === Number(r.rate)) ? RATES : [...RATES, [Number(r.rate), `${Number(r.rate)}× (set earlier)`]].sort((a, b) => a[0] - b[0]);
  const starts = []; t.scenes.reduce((n, y, i) => (starts[i] = n, n + y.dur), 0);
  /* R21: the pronunciation example is a word from this take's own script (Take A never shows a name only Take B says) */
  let ex = { word: '', sayAs: '' }; try { ex = pd('sayExample')?.(t, v) || ex; } catch { /* no example: neutral words */ }
  return html`<form class="st-rc" data-rcform novalidate>
    ${R(field('st-rc-note', 'What should change? <span class="faint">(saved with your feedback)</span>', html`<textarea class="input st-ta" id="st-rc-note" rows="2" maxlength="1000" data-bind="rc.note" data-k="rc-note" placeholder="For example: the opening is slow">${r.note}</textarea>`))}
    <p class="xs faint">RICHARD's AI is not switched on, so a written request does not change the take by itself in the demo. Make the change below and it is made again now.</p>
    ${R(r.fromXp ? html`<p class="small st-lsug-in" role="status" data-k="rc-fromxp">For the experiment from Live: the ${SUG_FIELD[r.fromXp.field].toLowerCase()} should ${r.fromXp.to}. ${r.fromXp.field === 'hook' ? 'Scene 1 is open below with its words: write the new opening line there.' : `The ${SUG_FIELD[r.fromXp.field].toLowerCase()} is below: write your new version there.`} ${r.fromXp.has ? r.fromXp.has + ' ' : ''}Nothing is saved until you press Make these changes.</p>` : '')}
    <fieldset class="st-fs"><legend>Scene words</legend>
      ${R(field('st-rc-scene', 'Scene to change', html`<select class="input" id="st-rc-scene" data-bind="rc.scene" data-k="rc-scene" aria-describedby="st-rc-pick"><option value="" ${R(!sc ? 'selected' : '')}>Choose a scene</option>${t.scenes.map((x, i) => R(html`<option value="${x.id}" ${R(x.id === r.scene ? 'selected' : '')}>Scene ${i + 1} · ${formatTime(starts[i])}${x.id === r.pick?.scene && r.pick?.why ? (r.pick.why === 'check' ? ` · the ${r.pick.name} check` : r.pick.why === 'playing' ? ' · playing now' : r.pick.why === 'ended' ? ' · where the take ended' : ' · where you paused') : ''}${editedIds.has(x.id) ? ` · your new words: ${rcLabelWords(edited.find(y => y.sc.id === x.id).text)}` : ` · ${rcLabelWords(x.text)}`}</option>`))}</select>`))}
      <p class="xs st-rc-pick" id="st-rc-pick" data-k="rc-pick">${rcPickWords(t, r)}</p>
      ${R(others.length ? html`<p class="xs st-drafts" data-k="rc-drafts">Your new words for ${others.length === 1 ? 'scene' : 'scenes'} ${list(others.map(x => String(x.n)))} are kept while you look at another scene, and are made with the rest when you press Make these changes.</p>` : '')}
      ${R(sc ? html`${R(field('st-rc-text', html`Words for this scene <span class="faint">(now ${sc.dur || 0} seconds, which fits ${fitRange(sc.dur)}; it is re-timed to your words)</span>`, html`<textarea class="input st-ta" id="st-rc-text" rows="3" maxlength="900" data-bind="rc.sceneText" data-k="rc-text" aria-describedby="st-fit-rc">${r.sceneText}</textarea>`))}${R(fitHtml('rc', r.sceneText, t, sc))}${R((() => { const was = seedTakeOf(v, t)?.scenes?.find(x => x.id === sc.id)?.text; return was && was !== sc.text ? oldWordsHtml('rc', t.scenes.indexOf(sc) + 1, was) : ''; })())}` : '')}${R(remakes('scene'))}</fieldset>
    <fieldset class="st-fs"><legend>Voice and speed</legend>
      <div class="st-2">${R(field('st-rc-voice', 'Browser voice for the demo', html`<select class="input" id="st-rc-voice" data-bind="rc.voice" data-k="rc-voice"><option value="">This device's default</option>${R(vlist.length ? '<optgroup label="Natural English voices">' : '')}${vlist.map(x => R(html`<option value="${x.name}" ${R(x.name === r.voice ? 'selected' : '')}>${x.name} (${x.lang})</option>`))}${R(vlist.length ? '</optgroup>' : '')}${R(r.voice && !vlist.some(x => x.name === r.voice) ? html`<option value="${r.voice}" selected>${r.voice} (not on this device)</option>` : '')}</select>`))}
      ${R(field('st-rc-rate', 'Narration speed', html`<select class="input" id="st-rc-rate" data-bind="rc.rate" data-k="rc-rate" aria-describedby="st-rate-note">${rates.map(([x, l]) => R(html`<option value="${x}" ${R(Number(r.rate) === x ? 'selected' : '')}>${l}</option>`))}</select>`))}</div>
      <span class="xs st-rate-note" id="st-rate-note" data-ratenote>${rateNote(t)}</span>
      <span class="xs faint">${voices.length ? `${plural(vlist.length, 'natural English voice', 'natural English voices')} on this device, the same list as Settings > Voice. Not ElevenLabs: real takes use an ElevenLabs voice you are allowed to use. The player's own speed button is only for watching and does not change the take.` : 'No browser voices found on this device: the take plays with captions only.'}</span>${R(remakes('voice'))}</fieldset>
    <fieldset class="st-fs"><legend>Pronunciation</legend>
      <div class="st-2">${R(field('st-rc-pword', 'Word', html`<input class="input" id="st-rc-pword" maxlength="40" data-bind="rc.pWord" data-k="rc-pword" value="${r.pWord}" placeholder="${ex.word ? 'For example: ' + ex.word : 'A name or a hard word'}">`))}
      ${R(field('st-rc-psay', 'Say it as', html`<input class="input" id="st-rc-psay" maxlength="60" data-bind="rc.pSay" data-k="rc-psay" value="${r.pSay}" placeholder="${ex.sayAs ? 'For example: ' + ex.sayAs : 'How it sounds'}">`))}</div>
      ${R(t.pronunciations.length ? html`<p class="xs faint">Already set: ${t.pronunciations.map(p => `${p.word} → ${p.sayAs}`).join(', ')}</p>` : '')}${R(remakes('pronunciation'))}</fieldset>
    <fieldset class="st-fs"><legend>Title, description and cover</legend>
      ${R(r.fromSug ? html`<p class="small st-lsug-in" role="status">${SUG_FIELD[r.fromSug.field]} filled in with your words from Live. ${OWN_LINE_WORDS()} Nothing is saved until you press Make these changes.</p>` : '')}
      ${R(field('st-rc-title', 'Title <span class="faint">(100 characters at most)</span>', html`<input class="input" id="st-rc-title" maxlength="100" data-bind="rc.title" data-k="rc-title" value="${r.title}">`))}
      ${R(field('st-rc-thumb', 'Cover text <span class="faint">(4 words or fewer reads best on a phone)</span>', coverInput('st-rc-thumb', 'rc.thumb', 'rc-thumb', r.thumb)))}
      ${R(field('st-rc-desc', 'Description <span class="faint">(hashtags go at the end)</span>', html`<textarea class="input st-ta st-ta-grow" id="st-rc-desc" rows="8" maxlength="5000" data-grow data-bind="rc.description" data-k="rc-desc">${r.description}</textarea>`))}${R(remakes('metadata'))}</fieldset>
    <p class="small st-refused" id="st-rcerr" data-err></p>
    ${R(approvalLine(v, t, 'st-rc-apw'))}
    <div class="row-flex"><button type="submit" class="btn btn-primary" data-k="rc-go"${R(v.approvedVariantId === t.id ? ' aria-describedby="st-rc-apw"' : '')}>Make these changes</button><button type="button" class="btn btn-quiet" data-rccancel data-k="rc-cancel">Cancel</button></div>
  </form>`;
}

/** R27: what approving puts its name to, inside the approve dialog: the title, the cover text and the description of this
 *  version (the description's start, with its full length), then every line of them that you wrote, each with what you decided
 *  on it (production-demo.js ownLines). Tubeline does not check facts you write, so the reminder sits where the decision is made,
 *  not only under Inspect. */
const OWN_STATE = { checked: 'Checked by you', fine: 'Marked as fine by you', source: 'You added a source. Tubeline does not open it', open: 'Not dealt with yet' };
/** The lines you wrote (production-demo.js ownLines: every line of the title, description or cover that is not word for word what
 *  Tubeline wrote), or [] when they cannot be read. */
function ownLinesOf(v, t) { try { return pd('ownLines')?.(t, v) || []; } catch (e) { console.warn('the lines you wrote could not be read', e); return []; } }
const escRe = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A field's text, escaped, with each line you wrote marked (a screen reader hears "Your words:" before each). R31: quote: the
 *  text goes in quotation marks; when all of it is yours the label comes before the opening quote (Your words: “…”), never inside
 *  it (“Your words: …”). */
const allMine = (text, lines) => { const s = String(text || ''); return !!s.trim() && (lines.some(l => normLine(l) === normLine(s)) || (lines.length > 1 && normLine(lines.join(' ')) === normLine(s))); };
/* the label for words that are all yours, said and shown before the opening quote */
const MINE_LABEL = '<span class="xs st-mine-k st-mine-lead">Your words:</span> ';
function markLines(text, lines, { quote = false } = {}) {
  const s = String(text || ''), hits = [];
  if (quote) return allMine(s, lines) ? `${MINE_LABEL}<mark class="st-mine">“${esc(s)}”</mark>` : `“${markLines(s, lines)}”`;
  for (const sen of lines) {
    const ws = String(sen || '').trim().split(/\s+/).filter(Boolean); if (!ws.length) continue;
    const re = new RegExp(ws.map(escRe).join('\\s+'), 'g'); let m;
    while ((m = re.exec(s))) { const a = m.index, b = a + m[0].length; if (!hits.some(([x, y]) => a < y && b > x)) hits.push([a, b]); if (!m[0].length) re.lastIndex++; }
  }
  hits.sort((x, y) => x[0] - y[0]);
  let out = '', i = 0;
  for (const [a, b] of hits) { out += esc(s.slice(i, a)) + `<mark class="st-mine"><span class="sr-only">Your words: </span>${esc(s.slice(a, b))}</mark>`; i = b; }
  return out + esc(s.slice(i));
}
/** How a decision on a check reads: [who decided ("Marked as fine by you"), the reason], from the words kept with it. */
function decisionOf(resolution) {
  const r = String(resolution || '').trim(), m = /^(Marked as fine|Checked by you|Kept)\s*:\s*([\s\S]*)$/i.exec(r);
  if (!m) return ['Dealt with by you', r];
  const who = /^kept/i.test(m[1]) ? 'Kept by you' : /^checked/i.test(m[1]) ? 'Checked by you' : 'Marked as fine by you';
  return [who, /^kept/i.test(m[1]) ? r : m[2].trim()];
}
/** R28: every check of this version that you marked as fine, kept, or vouched for, other than the lines you wrote (listed with
 *  them): [{f, name, said (the check's words, short), who, why}], in the order the final checks list them. */
function waivedChecks(v, t, own) {
  const ownIds = new Set(own.map(o => o.findingId).filter(Boolean));
  const fs = t.findings.filter(f => f.resolved && f.version === t.version && !ownIds.has(f.id));
  if (!fs.length) return [];
  const lines = new Map(fs.map(f => [f.id, lineOf(v, t, f)]).filter(([, x]) => x)), names = findingNames(t, fs, lines, ownClaims(v, t));
  return fs.map(f => { const [who, why0] = decisionOf(f.resolution); const nm = names.get(f.id)?.about || checkNameOf(f);
    /* R31: every decision says the version it was given on, carried or not */
    const given = Number(/\(kept from version (\d+)/.exec(f.resolution || '')?.[1]) || f.version, why = why0 ? `${why0.replace(/\s*\(kept from version \d+[^)]*\)\s*$/, '')} (given on version ${given})` : '';
    const name = nm.charAt(0).toUpperCase() + nm.slice(1), msg = tidy(f.message), lead = msg.indexOf(':');
    // "Length (Length: 49 seconds...)" said the name twice: drop the message's own "Name:" lead when it repeats the name.
    const said = lead > 0 && lead < 40 && msg.slice(0, lead).toLowerCase() === name.toLowerCase() ? msg.slice(lead + 1).trim() : msg;
    return { f, name, said: clipWords(said.charAt(0).toUpperCase() + said.slice(1), 160), who, why }; });
}
/** R27, R28: what approving puts its name to, inside the approve dialog: the title, the cover text and the whole description of
 *  this version, with every line you wrote marked; then each of those lines, counted and quoted, with what you decided on it; then
 *  every other check you marked as fine (a length, a hook, a cover text...), each with your reason. Tubeline does not check facts
 *  you write, so the reminder sits where the decision is made, not only under Inspect. Before R28 the description was cut to its
 *  first 200 characters and a length you marked as fine was not listed. */
function approveWords(v, t) {
  const own = ownLinesOf(v, t), cover = String(t.thumbnail?.text || '').trim(), n = String(t.description || '').length;
  const mine = (k) => own.filter(o => o.field === k).map(o => o.sentence);
  const state = (o) => { const r = ['checked', 'fine'].includes(o.state) ? decisionOf(o.resolution)[1].replace(/\s*\(kept from version \d+[^)]*\)\s*$/, '') : '';
    const n = Number(/\(kept from version (\d+)/.exec(o.resolution || '')?.[1]) || t.version;
    return `${OWN_STATE[o.state] || OWN_STATE.open}${r ? `: ${r} (given on version ${n})` : '.'}`; };
  const vouched = own.filter(o => o.state !== 'open').length, N = own.length;
  const ownH = N ? html`<p class="st-dlg-warn" data-k="dlg-own"><strong>${N === 1 ? '1 line here was written by you' : `${N} lines here were written by you`}, and Tubeline did not check ${N === 1 ? 'it' : 'them'}.</strong> Tubeline does not check facts you write, so ${N === 1 ? 'it rests' : 'they rest'} on your word. ${N === 1 ? 'What you decided on it' : vouched === N ? 'What you decided on each' : 'Where each stands'}:</p>
    <ol class="st-appr-own">${own.map(o => R(html`<li><span class="small">${R(MINE_LABEL)}“${o.sentence}”</span> <span class="xs faint">(${o.the})</span><span class="xs st-appr-st">${state(o)}</span></li>`))}</ol>` : '';
  const waived = waivedChecks(v, t, own), W = waived.length;
  const waivedH = W ? html`<p class="st-dlg-warn" data-k="dlg-waived"><strong>${W === 1 ? '1 final check was marked as fine by you' : `${W} final checks were marked as fine by you`}.</strong> ${W === 1 ? 'It no longer stops' : 'They no longer stop'} approval because you gave a reason. Here ${W === 1 ? 'it is' : 'they are'}, with ${W === 1 ? 'your reason' : 'each reason'}:</p>
    <ol class="st-appr-own">${waived.map(x => R(html`<li data-k="dlg-waived-${x.f.id}"><span class="small"><strong>${x.name}</strong></span> <span class="xs faint">(${x.said})</span><span class="xs st-appr-st">${x.who}${x.why ? `: ${x.why}` : '.'}</span></li>`))}</ol>` : '';
  /* R31: a field that is all yours reads "Your words: “…”" (markLines); one with some of your lines says how many are marked */
  const whole = { title: t.title, cover };
  const yours = (k) => !mine(k).length || (k in whole && allMine(whole[k], mine(k))) ? '' : R(html` <span class="xs st-mine-k">(${plural(mine(k).length, 'line', 'lines')} of it yours, marked)</span>`);
  /* R30: everything that goes out on your word, read by the same function Publishing and Overview use once the take is approved
   * (shell.js ownWords): every line you wrote, every scene whose spoken words you changed (whether or not its words needed a
   * re-check), and every other check you marked as fine or kept, each with your reason, in the same words and the same count. The
   * dialog listed 4 checks while Publishing then listed 5 (it left out "You wrote the words spoken in scene 1"), and it cut a
   * re-checked scene's new words short. Only if that cannot be read (the example script still loading) does it fall back to its
   * own two lists. */
  const ow = onWordOf(v, t), scenes = ow?.scenes || [];
  const onWordH = !ow ? html`${R(ownH)}${R(waivedH)}` : ow.N ? html`<p class="st-dlg-warn" data-k="dlg-onword"><strong>${plural(ow.N, 'thing', 'things')} on your word.</strong> ${ow.lead} Publishing lists the same ${ow.N === 1 ? 'item' : `${ow.N} items`} once you approve.</p>
    <ol class="st-appr-own" data-k="dlg-onword-list">${ow.lines.map((l, i) => R(html`<li data-k="dlg-ow-${i}"><span class="small">${l.main}</span>${R(l.note ? html`<span class="xs st-appr-st">${l.note}</span>` : '')}</li>`))}</ol>` : '';
  /* the words spoken in the scenes you changed go out too: in full, with the title, cover and description */
  const spoken = scenes.map(x => R(html`<div data-k="dlg-scene-${x.n}"><dt>Spoken in scene ${x.n}</dt><dd>${R(MINE_LABEL)}<mark class="st-mine">“${x.sen}”</mark></dd></div>`));
  return html`<section class="st-appr" aria-labelledby="st-appr-h" data-k="dlg-words"><h3 class="st-dlg-h" id="st-appr-h">The words you are approving, version ${t.version}</h3>
    <dl class="st-appr-dl"><div><dt>Title</dt><dd>${t.title ? R(markLines(t.title, mine('title'), { quote: true })) : 'No title yet'}${yours('title')}</dd></div><div><dt>Cover text</dt><dd>${cover ? R(markLines(cover, mine('cover'), { quote: true })) : 'No cover text'}${yours('cover')}</dd></div>
      <div><dt>Description</dt><dd><span class="xs faint">All of it, ${n.toLocaleString()} characters with its Sources list and hashtags${mine('description').length ? '. Your words are marked' : ''}.</span>${yours('description')}
        <div class="st-appr-desc st-pre small" data-k="dlg-desc">${t.description ? R(markLines(t.description, mine('description'))) : 'No description yet'}</div></dd></div>${spoken}</dl>
    ${R(onWordH)}</section>`;
}
/** R30: what goes out on your word if you approve this take now, exactly as Publishing and Overview will list it (shell.js
 *  ownWords on this take as approved this moment): {N (items, the "N things on your word" count), lead (its sentence), lines
 *  [{main, note}], scenes [{n, sen, state}]}. The line about watching is left out (the dialog says that at its top, before you
 *  approve). null when it cannot be read (the example script still loading, or an older shell.js). */
function onWordOf(v, t) {
  if (typeof SH.ownWords !== 'function' || (typeof SH.seedPending === 'function' && SH.seedPending(v))) return null;
  let o = null;
  try { o = SH.ownWords({ ...v, approvedVariantId: t.id, approvedAt: new Date().toISOString() }, CTX.store.get()); }
  catch (e) { console.warn('what goes out on your word could not be read', e); return null; }
  if (!o) return { N: 0, lead: '', lines: [], scenes: [] };
  if (!Array.isArray(o.lines)) return null;   // an older shell.js without the item list: the dialog keeps its own two lists
  /* R31: every decision says the version it was given on. A decision carried from an earlier version already says "(given on
   * version 2)"; one given on this version said nothing, so the list read as if only some had a version. */
  const given = (n) => String(n || '').replace(/(Your reason: “[^”]*”)\.(?=\s|$)/g, `$1 (given on version ${t.version}).`);
  const watch = o.watch?.words || '', lines = (o.lines || []).filter(l => !(watch && l.main === watch)).map(l => ({ ...l, note: given(l.note) }));
  return { N: lines.length, lead: lines.length ? o.lead || '' : '', lines, scenes: o.scenes || [] };
}
/** R49: what approving this take would do to an experiment on this Short, in the Live engine's own words (experimentView on the
 *  workspace as it would be once approved: nothing is saved): "Not made: take A ... already opened with a question before this
 *  experiment ..., so approving it does not test a change", or "Made in its approved take: ...". The same words Live, Publishing and
 *  this page's experiment box show after approving. '' when no experiment that is still going applies here. */
function xpApproveHtml(doc, v, t) {
  let rows = [];
  try {
    const d2 = { ...doc, videos: doc.videos.map(x => x.id === v.id ? { ...x, approvedVariantId: t.id } : x) };
    rows = (doc.experiments || []).filter(x => x.videoId === v.id && !['done', 'dropped'].includes(x.status)).map(x => ({ x, view: LE.experimentView(d2, x) })).filter(o => o.view.made?.words);
  } catch (e) { console.warn('Live engine: experiment on approve', e); return ''; }
  return rows.map(({ x, view }) => html`<p class="${view.made.state === 'made' ? 'small' : 'st-dlg-warn'}" data-k="dlg-xp-${x.id}"><strong>Experiment on this Short (${LE.ideaWords(x.hypothesis).replace(/[.\s]+$/, '')}):</strong> once approved, ${view.made.words.charAt(0).toLowerCase() + view.made.words.slice(1)}</p>`).join('');
}
/** Approve, asked first (R24): the take and version by name, whether you have watched it, what is still open, and what approving
 *  does. Not watched (or only part of it): "Watch it first" is the main button and "Approve anyway" the second. Escape, or Not
 *  now, approves nothing (ui.dialog runs the first action on Escape, so the first action never approves). R27: the words that go
 *  out (title, cover text, description) and the lines you wrote, with what you decided on each. */
function approveAsk(v, t) {
  const doc = CTX.store.get(), w = watchedOf(doc, t), ver = t.version, L = runLen(t);
  const other = v.approvedVariantId && v.approvedVariantId !== t.id ? v.variants.find(x => x.id === v.approvedVariantId) : null;
  const looks = approveNote(t), reqs = doc.feedback.filter(f => f.videoId === v.id && f.variantId === t.id && ['open', 'newer'].includes(requestState(f, t)?.state)).length;
  const fixing = S.fix && S.fix.kind !== 'fine';
  const readNew = w.seenIn ? ` Read ${w.since ? 'the changed words' : 'the words'} below before you approve.` : '';
  const watchP = w.all ? html`<p data-k="dlg-watch">${watchWords(w, t)}${readNew}</p>`
    : html`<p class="st-dlg-warn"><strong>${w.sec ? playedLine(w, t, { len: false }) : 'You have not watched this take yet.'}</strong> ${w.earlier && !w.sec ? `${earlierWords(w, t)} ` : ''}Approving says this is the version to publish, so ${w.sec ? 'watch the rest' : 'watch it'} first if you can. It runs ${L.long}.</p>`;
  /* R26: whether its narration was heard here, as the final checks' device note says it */
  const heard = voiceHeard(t, w);
  /* Wave 4: what automation does once this take is approved (shell.js afterApprovalWords), '' when it does nothing */
  /* R37: automation's words never mention TikTok (it always waits for him): said once here, after them */
  const autoA = shf('afterApproval')?.(doc, v, t.id) || null, autoW = autoA?.words ? `${autoA.words}${(v.platforms || []).includes('tiktok') ? ' TikTok waits for you.' : ''}` : '', ao = PUB.alreadyOutWords(doc, v.id, t.id, ver, 'approving');
  /* R35: what happens to the upload after approving is said in ONE sentence. With automation on, that is automation's own
   * sentence (shell.js afterApproval: it covers YouTube Shorts and says TikTok waits for him); the dialog used to add "Approving
   * itself uploads nothing" before it, which read as the opposite of "Tubeline uploads it to YouTube Shorts as Private". With
   * automation off (no sentence from it), the dialog's own: nothing goes out until he confirms it on Publishing. */
  const sendW = autoW ? '' : ' Nothing is uploaded: after approving, you review it for each place you post and confirm the upload on Publishing.';
  const backW = autoA?.acts ? ' Taking the approval back later does not undo an upload automation has already made.' : '';
  const body = html`<div class="stack">${R(watchP)}${R(heard ? html`<p class="${w.all ? 'st-dlg-warn' : 'small'}" data-k="dlg-voice">${heard}</p>` : '')}
    ${R(other ? html`<p>Take ${other.label} is approved now. Approving Take ${t.label} instead replaces it as the one to send next.</p>` : '')}
    ${R(ao.rows.length ? html`<p class="st-dlg-warn" data-k="dlg-early"><strong>${ao.head}:</strong> ${ao.rows.map(r => onPlace(r.entry, r.words)).join(' ')} ${ao.tail}${keepWhere(ao.rows)}${takeDownWhere(ao.rows)}</p>` : '')}
    ${R(approveWords(v, t))}
    ${R(xpApproveHtml(doc, v, t))}
    ${R(looks ? html`<p class="small">${looks}</p>` : '')}
    ${R(reqs ? html`<p class="small">${reqs === 1 ? 'Your written change request on this take is' : `${reqs} written change requests on this take are`} still open. Approving does not close ${reqs === 1 ? 'it' : 'them'}.</p>` : '')}
    ${R(S.rcOpen || fixing ? html`<p class="small">${S.rcOpen ? 'The Request changes form is open.' : 'A change in the final checks is open.'} Nothing typed there is made unless you press ${S.rcOpen ? 'Make these changes' : 'Make this change'}: approving approves version ${ver} as it is now.</p>` : '')}
    <p class="small muted">Approving marks version ${ver} of Take ${t.label} as the one to publish. It is separate from thumbs up.${sendW} ${approveFileWords(v, t, 'on this page')} You can take the approval back.</p>
    ${R(autoW ? html`<p class="small" data-k="dlg-auto"><strong>${autoW}</strong>${backW}</p>` : '')}</div>`;
  const go = () => doApprove(v.id, t.id, ver), watch = () => { seekTo(w.sec ? w.from : 0); };
  const actions = w.all ? [{ label: 'Not now' }, { label: `Approve Take ${t.label}`, primary: true, run: go }]
    : [{ label: 'Not now' }, { label: 'Approve anyway', run: go }, { label: w.sec ? 'Watch the rest first' : 'Watch it first', primary: true, run: watch }];
  const d = stDialog({ title: `Approve Take ${t.label}, version ${ver}?`, body, actions });
  d.classList.add('st-dlg', 'st-dlg-approve');
  /* R27: with the words listed it can run past the window: the text scrolls between the title and the pinned buttons, and the
   * keyboard can scroll it too (a labelled region in the Tab order) */
  const bd = d.querySelector('.dlg-body'); if (bd) { bd.tabIndex = 0; bd.setAttribute('role', 'region'); bd.setAttribute('aria-label', `What approving Take ${t.label}, version ${ver} means`);
    /* R31: it opens at its first line, and a line under the heading shows once the text has moved up beneath it */
    bd.scrollTop = 0; const edge = () => d.classList.toggle('is-scrolled', bd.scrollTop > 1); bd.addEventListener('scroll', edge, { passive: true }); edge(); }
  /* start at the title, so the dialog is read from the top and a second Enter never approves by itself */
  const h = d.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus(); }
}
/** R37: what he had watched of the cut at the moment he approved it, written once in the activity list, right after the store's
 *  own approval line ("Take A (version 1): approved without watching it (…)"). Overview's activity adds it to that line. It used
 *  to be worked out again from what Studio keeps of the playing each time the list was drawn, so the line changed after it was
 *  shown (it lost "without watching it" once he played the cut or approved again). Read with shell.js approvalWatch, the rule
 *  Publishing uses; the approval is the one that stands now, so nothing played after it counts. */
function logApprovalWatch(videoId, t0) {
  try {
    const d = CTX.store.get(), v = d.videos.find(x => x.id === videoId), t = v?.variants.find(x => x.id === v.approvedVariantId);
    if (!t || t.id !== t0.id) return;
    const w = shf('approvalWatch')?.(v, d); if (!w) return;
    const said = w.unwatched ? 'without watching it (Tubeline has no record of this cut being played)'
      : w.sec < w.n - 1 ? `after watching ${w.sec} s of its ${w.n} s cut` : `after watching all of its ${w.n} s cut`;
    CTX.store.ACTIONS.logAudit('owner', 'studio.approval_watch', v.id, `Take ${t.label} (version ${t.version}): approved ${said}`, `#/studio/${v.id}?take=${t.id}`);
  } catch (e) { console.warn('what you watched before approving could not be written down', e); }
}
/** R39: approving take B while take A was approved ends take A's approval. The store writes only "Approved take B (version 1)",
 *  so the activity list had no entry saying take A, version 1 stopped being the approved take. Written once, right after the
 *  approval, with its own action ('studio.approval_replaced', which the engine's approval reading, publish-demo.js
 *  approvalEvents, does not count as an approval or a take-back: the approval itself already says what happened). */
function logApprovalReplaced(videoId, was, wasVer, t) {
  try {
    const v = CTX.store.get().videos.find(x => x.id === videoId); if (!v || v.approvedVariantId !== t.id) return;
    CTX.store.ACTIONS.logAudit('owner', 'studio.approval_replaced', v.id, `Replaced the approval of take ${was.label} (version ${wasVer}) of “${v.title}”: take ${t.label} (version ${t.version}) is the approved take now`, `#/studio/${v.id}?take=${was.id}`);
  } catch (e) { console.warn('the approval replaced could not be written down', e); }
}
function doApprove(videoId, takeId, ver) {
  const doc = CTX.store.get(), v = doc.videos.find(x => x.id === videoId), t = v?.variants.find(x => x.id === takeId), A = CTX.store.ACTIONS;
  if (!v || !t || !root?.isConnected) return;
  /* the dialog named a version: if the take changed while it was open, nothing is approved */
  if (t.version !== ver) { say(`Not approved: Take ${t.label} is now version ${t.version}. Look at it again before approving.`); paintDetail(); return; }
  /* R30: a cut watched in an earlier version and kept since is carried to this version first, so Publishing knows it was watched */
  try { carryWatched(v); } catch (e) { console.warn('the watch record could not be carried to the new version', e); }
  /* R39: the take approved until now (another take): approving this one ends its approval, and the activity list says so */
  const was = v.approvedVariantId && v.approvedVariantId !== t.id ? v.variants.find(x => x.id === v.approvedVariantId) : null, wasVer = was?.version;
  const why = A.approveTake(v.id, t.id); S.approveTry = why ? t.id : ''; if (!why) S.flash = null;
  if (!why) logApprovalWatch(v.id, t);
  if (!why && was) logApprovalReplaced(v.id, was, wasVer, t);
  paintDetail(); focusClear(root.querySelector(why ? '[data-k="approve"]' : '[data-k="unapprove"]'));
  const reqs = why ? 0 : doc.feedback.filter(f => f.videoId === v.id && f.variantId === t.id && ['open', 'newer'].includes(requestState(f, t)?.state)).length;
  say(why ? 'Not approved: ' + why : `Take ${t.label}, version ${t.version}, approved.${reqs ? ` ${reqs === 1 ? 'Your written change request is' : reqs + ' written change requests are'} still open.` : ''}`);
}

/* ---- final checks ---- */
/* "Mark as fine" examples that fit each check */
const FINE_EXAMPLE = { hook: 'For example: the opening grabs without a question', length: 'For example: this idea needs a little longer', visual_repeat: 'For example: the repeat is on purpose',
  pronunciation: 'For example: the voice already says it right', caption_speed: 'For example: this line is meant to feel quick', caption_safe: 'For example: the caption still reads well',
  thumbnail: 'For example: the longer cover text is on purpose', title: 'For example: I want this title', originality: 'For example: my title is different enough',
  description: 'For example: I will finish the description later', unsourced_claim: 'For example: this is a joke, not a claim', missing_claim: 'For example: this is common knowledge',
  number_no_claim: 'For example: that number is not a fact claim', claim_not_said: 'For example: the claim still fits the words', picture_mismatch: 'For example: the picture shows a different, correct figure',
  empty_scene: 'For example: a silent pause is on purpose', opinion: 'For example: it is clearly my opinion', narration_speed: 'For example: I watched it and the pace works' };
/* R40: the title check's example fits what it found (titles.js, the one judge shared with Publishing): a title used word for word
 * is reused on purpose; only a near match can be "different enough" */
const fineExample = (f) => f.check === 'originality' ? (/\bword for word\b/.test(f.message || '') ? TITLES.SAME_PLACEHOLDER : TITLES.NEAR_PLACEHOLDER) : FINE_EXAMPLE[f.check] || 'For example: I checked it and it is right';
const SEV = { block: ['Needs you', 'bad'], warn: ['Look at this', 'warn'], info: ['Note', 'idle'] };
/* checks fixed by changing a scene's words (the finding names the scene) */
const SCENE_FIX = ['hook', 'caption_speed', 'caption_safe', 'empty_scene', 'number_no_claim', 'missing_claim', 'claim_not_said', 'picture_mismatch', 'money-said', 'money-product'];
const quoteIn = (s) => (String(s).match(/“([^”]+)”/) || [])[1] || '';
/* What each check is about, in a few words: every button of a check carries it in its name ("Mark as fine: scene 6 picture"),
 * so a screen reader's list of buttons never reads "Mark as fine" seven times. */
const CHECK_NAMES = { hook: 'hook', length: 'length', length_limit: 'YouTube Shorts length limit', tiktok_length: 'TikTok length', loop: 'end that leads back to the start', audio: 'audio',
  voice: 'voice', narration_speed: 'narration speed', visual_repeat: 'repeated picture', pronunciation: 'pronunciation', caption_speed: 'caption speed', caption_safe: 'caption safe area',
  thumbnail: 'cover text', title: 'title', originality: 'title overlap', description: 'description', unsourced_claim: 'claim without a source', missing_claim: 'claim missing from the list',
  number_no_claim: 'number without a claim', claim_not_said: 'claim the words no longer say', picture_mismatch: 'picture', empty_scene: 'empty scene', opinion: 'opinion',
  source_owner: 'source you added', sources: 'sources', approved_before: 'approval note', meta_stale: 'title, description and cover text to read again',
  'money-said': 'saying what the Short earns from', 'money-product': 'product\'s name', 'money-link': 'link viewers can\'t tap', 'money-unset': 'answer to what this Short earns from' };
/** A check's name (CHECK_NAMES), R51: Studio's link check on a TikTok-only Short reads the description as a caption, where no TikTok
 *  page confirms a link can't be tapped: production-demo.js moneyCheckName names it "link viewers may not be able to tap". */
const checkNameOf = (f) => (f?.check === 'money-link' && pd('moneyCheckName')?.(f)) || CHECK_NAMES[f?.check] || 'final check';
/** R29: which part of the title, description or cover a check on that field is about, when it is not one line (a line is named
 *  by its words, lineOf): read from the words the check itself shows, so the name never says more than the check does.
 *  {key (for the Approve note), name (in lists), one, many(n) (in the Approve note)}, or null. */
function fieldPart(f) {
  const m = String(f?.message || ''), q = quoteIn(m);
  if (f?.check === 'description') {
    if (/\bSources list\b/.test(m)) return { key: 'desc_sources', name: 'Sources list in the description', one: 'the Sources list in the description' };
    if (/\bhashtag “[^”]+”/.test(m) && q) return { key: 'desc_tag', name: `hashtag “${q}” in the description`, one: `the hashtag “${q}” in the description`, many: (n) => `${n} hashtags in the description` };
    if (/\bcharacters\b.*\ballows\b/.test(m)) return { key: 'desc_long', name: 'description length', one: 'the description length' };
  }
  if (f?.check === 'title' && /\bcharacters\b.*\ballows\b/.test(m)) return { key: 'title_long', name: 'title length', one: 'the title length' };
  if (f?.check === 'thumbnail') {
    if (/\bno words\b/.test(m)) return { key: 'cover_none', name: 'cover text', one: 'the cover text' };
    if (/\bhas \d+ words\b/.test(m)) return { key: 'cover_words', name: 'cover text word count', one: 'the cover text word count' };
    if (/\bdrawn smaller\b/.test(m)) return { key: 'cover_size', name: 'cover text size', one: 'the cover text size' };
  }
  return null;
}
/** Each finding's short name, unique in the list and built the same way for every check: what it is about ("description",
 *  "scene 6 picture", "claim 3: claim without a source", "pronunciation of “Jacques”"), then its moment in the cut whenever it
 *  has one ("description at 0:13"). R21: the moment used to be added only to the first of two alike (the count was taken after
 *  the first was renamed), so one description check said "at 0:30" and the other, with its own Play from 0:13, said nothing.
 *  Two still alike (no moment to tell them apart) get a number. {full, about}: about is the name without the moment, for the
 *  Play button, which says the moment itself. */
function findingNames(t, fs, lines = new Map(), own = new Map()) {
  const base = (f) => {
    const what = f.check === 'meta_stale' ? staleName(f) : checkNameOf(f), n = f.sceneId ? t.scenes.findIndex(s => s.id === f.sceneId) + 1 : 0, c = f.claimId ? t.claims.findIndex(x => x.id === f.claimId) + 1 : 0, q = quoteIn(f.message);
    if (f.check === 'pronunciation' && q) return `pronunciation of “${q}”`;
    /* R22: a check on a line you wrote is named by that line's place, not by a claim number the page shows nowhere near it. R27:
     * and by its first words ("your line “No Moon, no eclipses.” in the description"): two lines in one field were "your line in
     * the description 1" and "… 2", so on a phone the list at a glance never said which line each was */
    /* R29: a length or count the line says that the take does not have is a second check on the same line: it says which ("your
     * line “Explained in 30 Seconds” in the title: length"), so the two are not "… title 1" and "… title 2" */
    const ln = lines.get(f.id); if (ln) {
      const m = String(f.message || ''), lenSaid = /\bruns (?:about )?\d/.test(m), cntSaid = /\bhas \d/.test(m);
      const what2 = ln.kind === 'meta_length' ? `: ${lenSaid && cntSaid ? 'length and count' : cntSaid ? 'count' : 'length'}` : '';
      return `${ln.own === false ? 'the line' : 'your line'} “${firstWords(ln.sentence)}” in ${ln.the}${what2}`;
    }
    /* R27: a check on the claim kept for a line you wrote (the source you added to it) says which line, not "claim 14" */
    const o = f.claimId && own.get(f.claimId); if (o) return `your line “${firstWords(o.sentence)}” in ${o.the}: ${what}`;
    /* R29: a check on a part of the title, description or cover that is not one line names that part ("Sources list in the
     * description", "hashtag “#scienceathomeWhat” in the description"): two of them were "description 1" and "description 2" */
    const part = fieldPart(f); if (part) return part.name;
    return n > 0 ? `scene ${n} ${what}` : c > 0 ? `claim ${c}: ${what}` : what;
  };
  const tally = (xs) => { const m = new Map(); for (const [, x] of xs) m.set(x, (m.get(x) || 0) + 1); return m; };
  const named0 = fs.map(f => [f, base(f) + (f.at != null ? ` at ${formatTime(f.at)}` : '')]), c0 = tally(named0);
  /* R23: a check that passed, a note, or one you dealt with is told apart from one that needs you by what it is, not by a number:
   * Take B's title check and its "title and cover" note were "title 1" and "title 2", so its Fix it read "Fix it: title 1".
   * The check you act on keeps its plain name ("Fix it: title"), as on every other take. */
  const named = named0.map(([f, x]) => [f, c0.get(x) > 1 && (f.resolved || f.severity === SEVERITY.INFO) ? `${x}${f.resolved ? ', dealt with' : ' note'}` : x]);
  const counts = tally(named);
  const seen = new Map(), names = new Map();
  for (const [f, x] of named) { let full = x; if (counts.get(x) > 1) { const k = (seen.get(x) || 0) + 1; seen.set(x, k); full = `${x} ${k}`; } names.set(f.id, { full, about: base(f) }); }
  return names;
}
function checksSig(doc, v, t) { return JSON.stringify([VOICE.state, VOICE.muted, VOICE.name, VOICE.captions, t.id, t.version, t.findings, t.stages.preflight, S.fix && { id: S.fix.id, mode: S.fix.mode }, S.open.has('passed'), S.open.has('staleread'),t.title, t.description, t.thumbnail.text, t.voice, t.claims.map(c => c.id + (c.source?.url ? '+' : '')), doc.profile.lengthSec, doc.profile.platforms, CTX.query.finding, v.variants.map(x => [x.id, x.version, made(x, 'storyboard')])]); }

/* ---- a line you wrote in the title, description or cover (R22) ----
 * Since R26 Tubeline does not judge lines you write: every line of the title, description or cover that you typed or changed is
 * one "Needs you" check with the same words in the three fields (production-demo.js OWN_LINE), and a line Tubeline wrote keeps its
 * own checks (a length or count the take does not have). Each offers the same ways out: Add a source (the check keeps a claim
 * for the line), Change it (only that line, with Save or Save, I checked it; the title and description step and the final checks
 * are made again) and Mark as fine (with your reason). production-demo.js says which line a check is about
 * (metaLine) and how the field reads with new words for it (withLine). */
const seedTakeOf = (v, t) => { const s = seedFor(v); return s ? s.takes.slice(0, 3).find((x, i) => (x.label || 'ABC'[i]) === t?.label) || null : null; };
const LINES = new Map();
function lineOf(v, t, f) {
  if (!f || !['title', 'description', 'thumbnail', 'unsourced_claim'].includes(f.check)) return null;
  const key = JSON.stringify([t.id, t.version, f.id, f.message, t.title, t.description, t.thumbnail?.text || '', t.claims.length]);
  if (LINES.has(key)) return LINES.get(key);
  let ln = null;
  /* the engine finds the line, a "could not match" look line included, by the finding's id (production-demo.js metaLine, R23) */
  try { ln = pd('metaLine')?.(f, t, v) || null; } catch (e) { console.warn('the line of a check could not be read', e); ln = null; }
  LINES.set(key, ln); if (LINES.size > 80) LINES.delete(LINES.keys().next().value);
  return ln;
}
/** The lines you wrote, by the claim the final checks keep for each: Map(claim id -> {sentence, the}) (production-demo.js ownLines). */
function ownClaims(v, t) {
  let own = []; try { own = pd('ownLines')?.(t, v) || []; } catch (e) { own = []; }
  return new Map(own.filter(o => o.claimId).map(o => [o.claimId, o]));
}
/* ---- lines you wrote that you vouch for (R26) ----
 * Tubeline does not check facts you write (the lead's rule from R26): every line of the title, description or cover that you
 * typed or changed is one "Needs you" check (production-demo.js makes it), until you add a source, change it, or vouch for it.
 * "Save, I checked it" in a line's Change it box is the engine's saveCheckedLine: it changes the line (a new version) and keeps
 * your reason in the activity; when the final checks run for that version, the check on that line is marked "Checked by you:
 * <your reason>". The same words vouched for are marked at once. The take's Version history reads them back from the activity
 * (checkedLineEvents), and the claims list from the checks (claimBadge, ownLines). */
const normLine = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, '\'').replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const OWN_LINE_WORDS = () => (typeof PD.OWN_LINE === 'string' && PD.OWN_LINE) || 'You wrote this line.';

/* ---- the title, description and cover text written for another version (R25) ----
 * The 'meta_stale' check: the demo never rewrites them when scene words or the length change, so they may no longer fit. Its
 * two ways out sit on the check itself, one press each: Keep them (you read them again and they still fit: the words kept with
 * the check are production-demo.js findingActions' own) and Change it (a form with only the fields it names; the title and
 * description step and the final checks are made again). "Read them here" shows the words to read, beside the buttons. */
const STALE_FIELDS = { title: ['title', 'Title'], description: ['description', 'Description'], cover: ['cover text', 'Cover text'] };
function staleNamed(f) {
  const heads = [...String(f.message || '').matchAll(/Written for (?:version \d+|an earlier version): ([^.]+)\./g)].map(m => m[1]).join(' ');
  return Object.keys(STALE_FIELDS).filter(k => new RegExp(`\\b${STALE_FIELDS[k][0]}\\b`).test(heads));
}
/** The check's name says which of them it asks about ("description and cover text to read again"), as its message does. */
const staleName = (f) => { const n = staleNamed(f); return n.length ? `${list(n.map(k => STALE_FIELDS[k][0]))} to read again` : CHECK_NAMES.meta_stale; };
function staleActions(f, t, v) {
  let acts = []; try { acts = pd('findingActions')?.(f, t, v) || []; } catch (e) { console.warn('findingActions', e); acts = []; }
  const keep = acts.find(a => a.kind === 'keep'), meta = acts.find(a => a.kind === 'meta');
  /* the fields the check names ("Written for version 1: the title and cover text."), when the engine gives none */
  const named = staleNamed(f);
  const fields = (meta?.fields?.length ? meta.fields : named.length ? named : Object.keys(STALE_FIELDS)).filter(k => STALE_FIELDS[k]);
  const words = 'the ' + list(fields.map(k => STALE_FIELDS[k][0]));
  return { fields, words, keep: { label: keep?.label || 'Keep them', resolution: keep?.resolution || `Kept: you read ${words} again for version ${t.version}, and they still fit.` }, change: meta?.label || 'Change it' };
}
/** The description as it reads, without its Sources list (the list is not what the check asks you to read again). */
const descBody = (d) => String(d || '').split(/\n\s*Sources:/i)[0].trim();
function staleRead(t, sa) {
  const row = (k) => k === 'title' ? html`<dt>Title</dt><dd>“${t.title}”</dd>` : k === 'cover' ? html`<dt>Cover text</dt><dd>“${t.thumbnail?.text || ''}”</dd>`
    : html`<dt>Description <span class="faint">(without its Sources list)</span></dt><dd class="st-pre">${descBody(t.description)}</dd>`;
  return html`<details class="st-stale-read" data-open="staleread" ${R(S.open.has('staleread') ? 'open' : '')}><summary>Read them here</summary><dl class="st-stale-dl">${R(sa.fields.map(row).join(''))}</dl></details>`;
}
/** Which version each of the title, description and cover text was written for: the last version you changed it in (store.js
 *  history: "Changed title, cover text"), else version 1 (the example script's own words; the demo never rewrites them). */
function writtenFor(t) {
  const out = { title: 1, description: 1, cover: 1 };
  for (const h of t.history || []) for (const part of String(h.what || '').split(/;\s*/)) {
    const m = /^Changed (.+)$/.exec(part.trim()); if (!m) continue;
    for (const k of m[1].split(/,\s*/)) { const key = k === 'title' ? 'title' : k === 'description' ? 'description' : /cover|thumbnail/.test(k) ? 'cover' : ''; if (key) out[key] = Math.max(out[key], Number(h.version) || 1); }
  }
  return out;
}
/** The open "written for another version" check of the version shown, or null. */
const openStale = (t) => t.findings.find(f => f.check === 'meta_stale' && !f.resolved && f.version === t.version && t.stages.preflight.status === JOB.DONE && t.stages.preflight.version === t.version) || null;
/** How the field reads with new words for the line: the sentence under the Change it box. */
function linePreview(t, ln, text) {
  const nw = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (nw === String(ln.sentence).replace(/\s+/g, ' ').trim()) return 'Same words as now: change them to make a new version.';
  let p = null; try { p = pd('withLine')?.(t, ln, text) || null; } catch { p = null; }
  if (!p) return `This line is no longer in ${ln.the}.`;
  if (p.title != null) return p.title ? `The title will read: “${p.title}” (${p.title.length} of 100 characters).` : 'The title would be empty: a take needs a title.';
  if (p.thumbnail) { const c = p.thumbnail.text, n = [...c].length; return c ? `The cover will read: “${c}” (${n} of ${COVER_MAX} characters).` : 'The cover would have no words.'; }
  /* the description: the part your line is in, as it will read: its paragraph, or the Sources list, the hashtag line or the lines
   * after it when it sits there. R29: only the text before "Sources:" was searched, so a line after the hashtags (Take C's "Without
   * the Moon, Earth would spin faster.") showed the description's first paragraph, which leaves the line out. */
  const d = String(p.description || ''), a0 = Number.isFinite(ln.at) ? Math.min(Math.max(0, ln.at), d.length) : -1;
  /* where the new words sit: at the line's own place (the text before it does not change), else wherever they are */
  let at = nw ? (a0 >= 0 && d.startsWith(nw, a0) ? a0 : d.indexOf(nw, Math.max(0, a0 - 40))) : a0;
  if (nw && at < 0) at = d.indexOf(nw);
  if (at < 0) at = nw ? -1 : Math.max(0, Math.min(d.length, String(t.description || '').indexOf(ln.sentence)));
  if (at < 0) return `The description will read with your new words in place of this line${ln.place ? ` (${ln.place})` : ''}.`;
  const end = at + nw.length, s = d.lastIndexOf('\n\n', Math.max(0, at - 1)), e = d.indexOf('\n\n', end);
  const from = s < 0 ? 0 : s + 2, to = e < 0 ? d.length : e, block = d.slice(from, to);
  const lead = block.length - block.trimStart().length, part = block.trim(), i = at - from - lead, MAX = 360;
  /* a long part is cut around the new words, at whole words, with "…" where it is cut */
  let shown = part;
  if (part.length > MAX) {
    let x = Math.max(0, Math.min(i - 140, part.length - MAX)), y = Math.min(part.length, x + MAX);
    if (x > 0) { const sp = part.indexOf(' ', x); x = sp > 0 && sp < i ? sp + 1 : x; }
    if (y < part.length) { const sp = part.lastIndexOf(' ', y); y = sp > Math.max(x, i + nw.length) ? sp : y; }
    shown = (x > 0 ? '…' : '') + part.slice(x, y).trim() + (y < part.length ? '…' : '');
  }
  const where = ln.place ? `, ${ln.place}` : '', whole = from === 0 && to === d.length;
  return nw ? `The description will read${whole ? '' : ` like this where your new words go${where}`}: “${shown}”${whole ? '' : ' The rest stays as it is.'}`
    : `The description will read${whole ? '' : ` like this where your line was${where}`}: “${shown}” (your line taken out${whole ? '' : '; the rest stays as it is'}).`;
}
/** What the final checks say about the version shown, counted once for the card's header and the side-by-side view, so the two
 *  always agree with the list (R20): {block, warn, info, done, measured}. "To look at" (warn) includes the problems this page
 *  measured on the pictures (measured), which are listed with the checks. This device's voice is about the device, not the take:
 *  it is shown apart and never counted. */
function checkCounts(v, t) {
  const fs = t.findings, n = (k) => fs.filter(f => f.severity === k && !f.resolved).length, measured = measure(v, t)?.count || 0;
  return { block: n('block'), warn: n('warn') + measured, info: n('info'), done: fs.filter(f => f.resolved).length, measured };
}
/** R29: "to look at" for the version shown, the same number the final checks card, the side-by-side view, the take card and the
 *  Studio list give: 0 while the final checks have not run for this version (the card then says what is being made). */
function looksOf(v, t) {
  const pf = t?.stages?.preflight;
  if (!pf || !(pf.status === JOB.DONE && pf.version === t.version) || !(t.findings || []).length) return 0;
  return checkCounts(v, t).warn;
}
/* what the line under the checks says was checked and was not: the engine's one wording (production-demo.js checkedWords) */
function checkedParts(doc) {
  const cw = pd('checkedWords')?.(doc);
  const yes = cw?.checked?.length ? cw.checked : ['the hook', `length against your answer${postsTo(doc, 'youtube') ? ' and the 3-minute limit for YouTube Shorts' : ''}`, 'caption speed and the caption safe area',
    'repeated pictures', 'pictures that disagree with the words', 'claims and numbers without a source', 'title and cover', 'title overlap with uploads in Research', 'hard words to say', 'whether the end leads back to the start'];
  const no = cw?.notChecked?.length ? cw.notChecked : ['voice quality', 'how the voice fits each scene (Tubeline cannot hear it)', 'audio balance', postsTo(doc, 'tiktok') && 'TikTok\'s length limit for your account'].filter(Boolean);
  return { yes: `Checked by Tubeline in your browser: ${list(yes)}. Also measured in this page: the words and drawn things on each picture against the safe area and the caption band, and pictures drawn the same way.`, no: `Not checked in the demo: ${list(no)}.` };
}
function checksHtml(doc, v, t) {
  const pf = t.stages.preflight, cur = pf.status === JOB.DONE && pf.version === t.version;
  const fs = t.findings.slice().sort((a, b) => (a.resolved - b.resolved) || ['block', 'warn', 'info'].indexOf(a.severity) - ['block', 'warn', 'info'].indexOf(b.severity));
  const head = html`<div class="st-card-h"><h3 id="st-checks-h" tabindex="-1" data-focus>Final checks for Take ${t.label}</h3><span class="xs faint">${cur ? 'version ' + t.version : ''}</span></div>`;
  if (!fs.length) return html`<section class="st-card" aria-labelledby="st-checks-h" data-anchor="checks">${R(head)}<p class="small muted">${pf.status === JOB.RUNNING ? 'Running now.' : `They run as the last step (step ${STAGES.length} of ${STAGES.length}), once the cut is put together.`}</p></section>`;
  const old = !cur, lines = new Map(fs.map(f => [f.id, lineOf(v, t, f)]).filter(([, x]) => x)), names = findingNames(t, fs, lines, ownClaims(v, t));
  /* R22: while the checks run again for a new version, the header says the results are for the version before. What this page
   * measures on the pictures is about the version's own scenes, so it waits for that version's checks too: it never says
   * "for version 2" under results for version 1 */
  const m = old ? null : measure(v, t), c = checkCounts(v, t);
  /* what needs you or asks you to look stays in view, next to Approve; checks that passed, notes and what you dealt with fold
   * away under one heading (R20: on a phone they made the page about 11 screens long) */
  const open = fs.filter(f => !f.resolved && f.severity !== SEVERITY.INFO), rest = fs.filter(f => f.resolved || f.severity === SEVERITY.INFO);
  const restOpen = S.open.has('passed') || rest.some(f => f.id === CTX.query.finding);
  const li = (f) => findingHtml(doc, v, t, f, old, names.get(f.id)?.full, names.get(f.id)?.about, lines.get(f.id));
  const fine = m ? measuredFine(t, m) : '';
  const restSub = [rest.some(f => !f.resolved) && plural(rest.filter(f => !f.resolved).length, 'note', 'notes'), c.done && `${c.done} dealt with`, fine && 'pictures measured: all fine', (rest.length || fine) && 'what was checked'].filter(Boolean).join(' · ');
  /* what was checked is a long list: it folds with the checks that passed; what was not checked stays in view */
  const cl = checkedParts(doc);
  return html`<section class="st-card" aria-labelledby="st-checks-h" data-anchor="checks">${R(head)}
    ${R(old ? html`<p class="st-remake small"><strong>Running again for version ${t.version}.</strong> These results are for version ${fs[0].version}; they update when the final checks step finishes, and the pictures of version ${t.version} are measured then.</p>`
      : html`<div class="chips">${R(chip(plural(c.block, 'needs you', 'need you'), c.block ? 'bad' : 'ok'))}${R(chip(`${c.warn} to look at`, c.warn ? 'warn' : 'idle'))}${R(chip(plural(c.info, 'note', 'notes'), 'idle'))}${R(c.done ? chip(`${c.done} dealt with`, 'ok') : '')}</div>
        ${R(c.measured ? html`<p class="xs faint">“To look at” counts ${c.measured} measured in this page, listed under the checks.</p>` : '')}`)}
    ${R(open.length ? html`<ul class="st-findings${old ? ' is-old' : ''}">${R(open.map(li).join(''))}</ul>` : old ? '' : html`<p class="small muted st-none">Nothing needs you and nothing asks you to look.${c.done ? ` ${c.done === 1 ? '1 check was' : `${c.done} checks were`} dealt with on your word (marked as fine, kept or vouched for, each with your reason): ${c.done === 1 ? 'it is' : 'they are'} under “Checks that passed, and notes”.` : ''}</p>`)}
    ${R(m?.count ? measuredProblems(t, m) : '')}
    <details class="st-det st-passed" data-open="passed" ${R(restOpen ? 'open' : '')}><summary><span>${rest.length || fine ? 'Checks that passed, and notes' : 'What was checked'}</span><span class="faint small">${restSub}</span></summary>
      <div class="st-det-in">${R(rest.length ? html`<ul class="st-findings${old ? ' is-old' : ''}">${R(rest.map(li).join(''))}</ul>` : '')}${R(fine)}<p class="xs faint">${cl.yes}</p></div></details>
    <p class="xs faint">${cl.no}</p>
    ${R(voiceCheckHtml(t))}</section>`;
}
/** Measured in this page, with the final checks: the words drawn on this take's pictures and the key things drawn on them, the
 *  Earth, the Moon, the ball, the lamp... (player.js pictureSafety: frame and safe area through each scene's camera move, word
 *  size, and words that only repeat the captions), two scenes of this take drawn the same way (player.js sameDrawing), and a
 *  picture another take draws the same way (player.js pictureKey). The narration speed is a final check of its own (R19), so it
 *  is not measured again here. Kept per take version, so a repaint every half second does not measure again. */
const MEASURED = new Map();
function measure(v, t) {
  if (!made(t, 'storyboard') || !t.scenes.length) return null;
  const key = JSON.stringify([t.id, t.version, t.scenes.length, v.variants.map(x => [x.id, x.version, made(x, 'storyboard')])]);
  if (MEASURED.has(key)) return MEASURED.get(key);
  let res = null, twins = []; try { res = pictureSafety(t); twins = sameDrawing(t); } catch (e) { console.warn('pictures could not be measured', e); }
  if (!res) return null;
  const at = []; let acc = 0; for (const sc of t.scenes) { at.push(acc); acc += Math.max(0.5, Number(sc.dur) || 0); }
  const bad = res.flatMap(r => r.problems.map(p => ({ i: r.index, ...p })));
  const others = new Map();
  for (const x of v.variants) if (x.id !== t.id && made(x, 'storyboard')) { let a = 0; x.scenes.forEach((sc, i) => { const k = pictureKey(x, sc); if (!others.has(k)) others.set(k, `Take ${x.label}'s scene ${i + 1} (at ${formatTime(a)})`); a += Math.max(0.5, Number(sc.dur) || 0); }); }
  const same = t.scenes.map((sc, i) => [i, others.get(pictureKey(t, sc))]).filter(([, w]) => w);
  const out = { res, twins, same, bad, at, count: bad.length + twins.length + same.length };
  MEASURED.set(key, out); if (MEASURED.size > 24) MEASURED.delete(MEASURED.keys().next().value);
  return out;
}
/** The measured problems, as "Look at this" items (counted in the header's "to look at"). */
function measuredProblems(t, m) {
  const { twins, same, bad, at } = m;
  /* each Play button says what it is about ("Play scene 6 from 0:25: the drawn ball"), so two on one scene are told apart */
  const play = (i, key, about = '') => html`<button type="button" class="btn btn-quiet btn-sm st-at" data-seek="${at[i]}" data-k="pseek-${key}-${i}" aria-label="${'Play scene ' + (i + 1) + ' from ' + formatTime(at[i]) + (about ? ': ' + about : '')}" aria-describedby="pm-${key}">Play from ${formatTime(at[i])}</button>`;
  const item = (key, plays, msg) => html`<li class="st-f st-f-warn"><div class="st-f-top">${R(chip('Look at this', 'warn'))}${R(plays)}</div><p class="small st-f-m" id="pm-${key}">${msg}</p></li>`;
  return html`<div class="st-pics" data-k="pics" data-anchor="pics" tabindex="-1"><h4 class="small" data-focus tabindex="-1">Measured in this page, for version ${t.version}</h4><ul class="st-findings">
    ${R(bad.map((b, n) => item('w' + n, play(b.i, 'w' + n, (b.object ? 'the drawn ' : 'the words ') + (b.object ? b.text : '“' + b.text + '”')), `Scene ${b.i + 1}: ${b.message}.`)).join(''))}
    ${R(twins.map((d, n) => item('d' + n, play(d.i, 'd' + n, `same drawing as scene ${d.j + 1}`) + play(d.j, 'e' + n, `same drawing as scene ${d.i + 1}`), `Scenes ${d.i + 1} (at ${formatTime(at[d.i])}) and ${d.j + 1} (at ${formatTime(at[d.j])}) show the same ${d.what}. The demo draws each scene from its storyboard plan and has no other way to draw this one.`)).join(''))}
    ${R(same.map(([i, w], n) => item('x' + n, play(i, 'x' + n, 'same picture as ' + w.replace(/ \(at [^)]*\)/, '')), `Scene ${i + 1} shows the same picture as ${w}.`)).join(''))}</ul></div>`;
}
/** What was measured and found fine, for the folded "Checks that passed" list. '' when nothing measured was fine. */
function measuredFine(t, m) {
  const { res, twins, same, bad } = m;
  const names = [...new Set(res.flatMap(r => r.objects || []))], nObj = res.reduce((n, r) => n + (r.objects || []).length, 0);
  const shown = names.slice(0, 6).map(x => /^[A-Z]/.test(x) ? 'the ' + x : x.startsWith('your ') ? x : 'the ' + x);
  const objWords = nObj ? `${plural(nObj, 'key thing', 'key things')} drawn on them (${list(names.length > 6 ? [...shown, 'more'] : shown)})` : '';
  const parts = [
    !bad.length && html`<p class="small">${R(chip('All fine', 'ok'))} Every word on the ${t.scenes.length} pictures sits inside the frame and the safe area (not in the top 10%, the bottom 20% or the right 15%)${objWords ? ', and so do the ' + objWords : ''}, all through each scene as its slow camera move and its own movement carry them. No word sits in the outer 5% on the left. The words${objWords ? ' and those drawn things' : ''} stay out of the caption band (62% to 80% down the frame), so the captions never cover them, and no word is smaller than Tubeline's minimum (about 48 pixels tall on a full-size 1080 × 1920 video). Each scene label fits in 2 lines, and no words on a picture repeat the captions word for word.</p>
      <p class="xs faint">Not measured as things: backgrounds, glows, stars, and the lines and bars of charts and timelines (the words on them are measured).</p>`,
    !twins.length && html`<p class="small">${R(chip('All fine', 'ok'))} Each of the ${t.scenes.length} scenes in Take ${t.label} has its own drawing.</p>`,
    !same.length && html`<p class="small">${R(chip('All fine', 'ok'))} No picture in Take ${t.label} is drawn the same way in another take.</p>`].filter(Boolean);
  return parts.length ? html`<div class="st-pics" data-k="pics-fine"><h4 class="small">Measured in this page, for version ${t.version}</h4>${R(parts.join(''))}</div>` : '';
}
/** Whether this device spoke the take's browser voice, as the player found it (player.js: "Test the voice" above the frame, or
 *  Play). About the device and the voice, not the take: shown apart from the checks and never counted with them (R20). Since
 *  R21 the player keeps what it found per voice, so every take using that voice says the same (Take A no longer said "not
 *  heard yet" after Take B, in the same voice, found it silent). The Narration step being done means the narration was set up
 *  for the browser voice; it does not mean this device spoke it. */
function voiceCheckHtml(t) {
  const vn = VOICE.name ? `the voice “${VOICE.name}”` : 'this device\'s voice';
  const k = VOICE.muted && !['none', 'silent'].includes(VOICE.state) ? 'muted' : VOICE.state;
  /* R23: with no voice (or the voice muted) the captions are the only words: if they are off in the player, say so here too, with
   * one press to turn them back on (the player warns on the frame as well) */
  const noWords = VOICE.captions === false && ['silent', 'none', 'blocked', 'muted'].includes(k);
  const capOn = noWords ? html`<button type="button" class="btn btn-primary btn-sm" data-captionson data-k="captions-on" aria-describedby="pm-voice">Turn captions on</button>` : '';
  const only = noWords ? 'with no words: there is no voice here and captions are off in the player. Turn them on with Captions under the frame, or press C' : 'with captions only';
  const box = (chipH, msg, act = '') => html`<div class="st-device" data-k="device"><h4 class="small">This device <span class="xs faint">· how the demo voice plays here. About this device, not the take, so it is not counted in the checks above.</span></h4>
    <p class="small" id="pm-voice">${R(chipH)} ${msg}</p>${R(act)}</div>`;
  if (k === 'silent' || k === 'none' || k === 'blocked') return box(chip(noWords ? 'No voice, captions off' : k === 'blocked' ? 'Voice held back' : 'No voice here', 'warn'), k === 'blocked'
    ? `The browser held back its voice until you press something on the page. Press Test the voice above the player, or Play.${noWords ? ' Until then Take ' + t.label + ' plays ' + only + '.' : ''}`
    : k === 'none' ? `This device has no browser voice, so Take ${t.label} plays here ${only}. The Narration step is done: it set up the narration for the browser voice, but this device has no voice to speak it. Real takes use an ElevenLabs voice file, which does not depend on this device.`
    : `Narration in ${vn} could not play on this device, so Take ${t.label}, which uses it, plays here ${only}. The Narration step is done: it set up the narration for the browser voice, but this device did not speak it. Real takes use an ElevenLabs voice file, which does not depend on this device.`,
    html`<div class="row-flex st-f-act">${R(capOn)}${R(k === 'none' ? '' : html`<button type="button" class="btn btn-ghost btn-sm" data-voicetest data-k="voice-test" aria-describedby="pm-voice">Try the voice again</button>`)}<button type="button" class="btn btn-quiet btn-sm" data-rcvoice data-k="voice-change" aria-describedby="pm-voice">Choose another voice</button></div>`);
  if (k === 'ok') return box(chip('Voice plays', 'ok'), `Narration in ${vn} played on this device, and Take ${t.label} uses it (browser voice for the demo, not ElevenLabs). How well it fits each scene is not measured: watch the take to judge it.`);
  if (k === 'muted') return box(chip(noWords ? 'Muted, captions off' : 'Muted', noWords ? 'warn' : 'idle'), noWords ? 'Narration is muted and captions are off in the player, so the take plays with no words. Turn captions on with Captions under the frame, or press C; or turn the sound back on.' : VOICE.state === 'ok' ? 'Narration is muted in the player now, so it plays with captions only (they show every word); the voice did play on this device before.' : 'Narration is muted in the player, so this device\'s voice has not been checked. Captions show every word.', capOn ? html`<div class="row-flex st-f-act">${R(capOn)}</div>` : '');
  return box(chip('Not heard yet', 'idle'), `${vn.charAt(0).toUpperCase() + vn.slice(1)}, which Take ${t.label} uses, has not been heard on this device yet${k === 'testing' ? ' (being tested now)' : ''}. Press Test the voice above the player, or play the take. If it cannot play, the take plays with captions only and this says so.`);
}
const VOICE = { state: '', muted: false, name: '', captions: true };
function findingHtml(doc, v, t, f, old, name = checkNameOf(f), about = name, line = null) {
  const [w, k] = f.resolved ? ['Dealt with', 'ok'] : SEV[f.severity], open = S.fix?.id === f.id ? S.fix.mode : '';
  const sel = CTX.query.finding === f.id;
  const actionable = !old && !f.resolved && f.severity !== SEVERITY.INFO;
  /* R22: the ways out, in the same order for every check:
   *  - Add a source: a claim without a source (a claim the final checks keep for a line you wrote, too);
   *  - Change it: only the line you wrote, for every check on a line of the title, the description or the cover;
   *    Change scene N's words: a check on a scene's words, a claim that needs a re-check included ("or change the words back");
   *    Fix it / Add how to say it: the whole title, description or cover, or a pronunciation;
   *  - Mark as fine, with your reason. */
  const scN = f.sceneId ? t.scenes.findIndex(s => s.id === f.sceneId) + 1 : 0;
  /* R26: the engine says which ways out a check has (production-demo.js findingActions): a line you wrote offers Add a source on
   * whatever field check it comes as, as long as the final checks keep a claim for it */
  let acts = []; try { acts = actionable ? pd('findingActions')?.(f, t, v) || [] : []; } catch (e) { console.warn('findingActions', e); acts = []; }
  const source = (f.check === 'unsourced_claim' || acts.some(a => a.kind === 'source')) && !!f.claimId && t.claims.some(c => c.id === f.claimId);
  /* R52: a link said in the video (money-link on a scene) is changed in that scene's words */
  const sceneWords = !line && scN > 0 && (SCENE_FIX.includes(f.check) || f.check === 'unsourced_claim' || f.check === 'money-link');
  const whole = !line && !sceneWords && ['pronunciation', 'title', 'originality', 'thumbnail', 'description'].includes(f.check);
  const fixWord = f.check === 'pronunciation' ? 'Add how to say it' : 'Fix it';
  /* R25: the title, description and cover text written for an earlier version: Keep them or Change it, right here */
  const sa = f.check === 'meta_stale' && actionable ? staleActions(f, t, v) : null;
  /* YouTube's Shorts limit is not a matter of taste: no "Mark as fine" for it; and "Keep them" is the stale check's own */
  /* Wave 6: a Short that earns from something and never says so is not a matter of taste either: add the line, or change the answer */
  /* R51: the open question (money-unset) is answered, never marked as fine: answering it is what the check asks */
  const canFine = f.check !== 'length_limit' && !sa && !(f.check === 'money-said' && f.severity === SEVERITY.BLOCK) && f.check !== 'money-unset';
  const earnsBtn = f.check === 'money-said' || f.check === 'money-product' || f.check === 'money-unset';
  const settings = f.check === 'length' ? 'Change your length answer' : f.check === 'length_limit' ? 'Change where you post' : '';
  /* the narration speed is changed under Request changes (Voice and speed) */
  const speed = f.check === 'narration_speed';
  /* every button of a check is described by that check's own words, so "Fix it" and "Mark as fine" say which check they act on */
  const mid = `fm-${f.id}`, nm = (verb) => `${verb}: ${name}`;
  /* the note on an approved take whose checks found something new: taking the approval back is offered right here */
  const takeBack = actionable && f.check === 'approved_before' && v.approvedVariantId === t.id;
  /* the advice names the button right here, not a form further down the page ("change this line … with Change it") */
  const via = line ? 'Change it' : sceneWords ? `Change scene ${scN}'s words` : whole ? fixWord : '';
  /* a line the checks found when they ran again on their own (after a change outside the take) is not listed as a claim yet, so
   * there is nothing to add a source to: the advice does not offer it, and a note says when it can be added */
  const noClaimYet = actionable && !!line && !source && f.check !== 'unsourced_claim' && /^Add a source that says this,\s*/i.test(String(f.fix || ''));
  const fix0 = noClaimYet ? String(f.fix).replace(/^Add a source that says this,\s*(or\s+)?/i, '').replace(/^./, (c) => c.toUpperCase()) : String(f.fix || '');
  const how = sa ? `If they still fit Take ${t.label} as it is now, press ${sa.keep.label}. If not, press ${sa.change} and write them again: only ${list(remakesFor('metadata').map(s => s === 'preflight' ? 'the final checks' : `the ${STAGE_WORDS[s].toLowerCase()} step`))} are made again. Tubeline compares words and numbers, not meaning.`
    /* while the checks run again there are no buttons: the stored advice names "mark this as fine", which this check no longer offers */
    : f.check === 'meta_stale' ? 'When the final checks finish, press Keep them if they still fit, or Change it to write them again. Tubeline compares words and numbers, not meaning.'
    /* R28: "put scene 7's old words back under Request changes" names the buttons that do it: Change scene 7's words, then Put
     * scene 7's old words back (the same button is in Request changes, so RICHARD's wording holds there too) */
    : actionable && via ? fix0.replace(/\bput scene (\d+)'s old words back under Request changes/g, sceneWords ? `press ${via}, then Put scene $1's old words back` : "put scene $1's old words back under Request changes").replace(/ under Request changes/g, ` with ${via}`) : fix0;
  return html`<li class="st-f st-f-${f.resolved ? 'ok' : f.severity}${sel ? ' sel' : ''}" id="f-${f.id}" data-k="f-${f.id}" tabindex="-1">
    <div class="st-f-top">${R(chip(w, k))}${R(f.at != null ? html`<button type="button" class="btn btn-quiet btn-sm st-at" data-seek="${f.at}" data-k="seek-${f.id}" aria-label="${'Play from ' + formatTime(f.at) + ': ' + about}" aria-describedby="${mid}">Play from ${formatTime(f.at)}</button>` : '')}${R(f.claimId ? html`<button type="button" class="btn btn-quiet btn-sm" data-claim="${f.claimId}" data-k="claim-${f.id}" aria-label="${nm('Show the claim')}" aria-describedby="${mid}">Show the claim</button>` : '')}</div>
    ${R(line && !normLine(f.message).includes(normLine(line.sentence)) ? html`<p class="small st-f-line"><span class="faint">${line.label}:</span> “${line.sentence}”</p>` : '')}
    <p class="small st-f-m" id="${mid}">${tidy(f.check === 'sources' ? (pd('sourcesNow')?.(f, t) ?? f.message) : f.message)}</p>
    ${R(f.resolved ? html`<p class="xs ${/^Checked by you:/.test(f.resolution || '') ? 'st-f-vouched' : 'faint'}">${f.resolution || 'Marked as dealt with'} · ${ago(f.resolvedAt)}</p>` : html`<p class="faint st-f-how">${tidy(how)}</p>`)}
    ${R(noClaimYet && !open ? html`<p class="xs faint">No source can be added here yet: the checks last ran on their own, after a change outside this take, so this line is not listed as a claim. It is listed the next time the take is made again, and then you can add its source.</p>` : '')}
    ${R(sa && !open ? staleRead(t, sa) : '')}
    ${R(sa && !open ? html`<div class="row-flex st-f-act"><button type="button" class="btn btn-ghost btn-sm" data-keep="${f.id}" data-k="keep-${f.id}" aria-label="${`${sa.keep.label}: ${sa.words} still fit version ${t.version}`}" aria-describedby="${mid}">${sa.keep.label}</button><button type="button" class="btn btn-ghost btn-sm" data-fix="${f.id}" data-mode="stale" data-k="stale-${f.id}" aria-label="${`${sa.change}: write ${sa.words} again`}" aria-describedby="${mid}">${sa.change}</button></div>` : '')}
    ${R(actionable && !open && !sa ? html`<div class="row-flex st-f-act">${R(takeBack ?html`<button type="button" class="btn btn-ghost btn-sm" data-unapprove data-k="unapprove-${f.id}" aria-label="${'Take back approval of Take ' + t.label}" aria-describedby="${mid}">Take back approval</button>` : '')}${R(source ? html`<button type="button" class="btn btn-ghost btn-sm" data-fix="${f.id}" data-mode="source" data-k="fix-${f.id}" aria-label="${nm('Add a source')}" aria-describedby="${mid}">Add a source</button>` : '')}${R(line ? html`<button type="button" class="btn btn-ghost btn-sm" data-fix="${f.id}" data-mode="line" data-k="line-${f.id}" aria-label="${nm('Change it')}" aria-describedby="${mid}">Change it</button>` : '')}${R(sceneWords ? html`<button type="button" class="btn btn-ghost btn-sm" data-fix="${f.id}" data-mode="scene" data-k="scene-${f.id}" aria-label="${nm(`Change scene ${scN}'s words`)}" aria-describedby="${mid}">Change scene ${scN}'s words</button>` : '')}${R(whole ? html`<button type="button" class="btn btn-ghost btn-sm" data-fix="${f.id}" data-mode="fix" data-k="fix-${f.id}" aria-label="${nm(fixWord)}" aria-describedby="${mid}">${fixWord}</button>` : '')}${R(speed ? html`<button type="button" class="btn btn-ghost btn-sm" data-rcvoice data-k="rate-fix-${f.id}" aria-label="${nm('Change the narration speed')}" aria-describedby="${mid}">Change the narration speed</button>` : '')}${R(settings ? html`<a class="btn btn-ghost btn-sm" href="#/settings/answer/format" aria-label="${nm(settings)}" aria-describedby="${mid}">${settings}</a>` : '')}${R(earnsBtn ? html`<button type="button" class="btn btn-ghost btn-sm" data-gomoney data-k="gomoney-${f.id}" aria-describedby="${mid}">${f.check === 'money-unset' ? 'Answer what it earns from' : 'Change what it earns from'}</button>` : '')}${R(canFine ? html`<button type="button" class="btn btn-quiet btn-sm" data-fix="${f.id}" data-mode="fine" data-k="fine-${f.id}" aria-label="${nm(takeBack ? 'Keep the approval, mark as fine' : 'Mark as fine')}" aria-describedby="${mid}">${takeBack ? 'Keep it: mark as fine' : 'Mark as fine'}</button>` : '')}</div>` : '')}
    ${R(actionable && open ? fixForm(doc, v, t, f, open, name, line) : '')}</li>`;
}
/** Which form a press opens: fine (your reason), line (new words for one line you wrote), scene (a scene's words), say (how to say
 *  a word), source (a link), title, cover or desc (the whole title, cover text or description). */
function fixKind(f, mode) {
  if (mode === 'fine' || mode === 'line' || mode === 'scene' || mode === 'stale' || mode === 'source') return mode;
  return f.check === 'pronunciation' ? 'say' : f.check === 'unsourced_claim' ? 'source' : ['title', 'originality'].includes(f.check) ? 'title'
    : f.check === 'thumbnail' ? 'cover' : f.check === 'description' ? 'desc' : f.sceneId ? 'scene' : '';
}
function fixForm(doc, v, t, f, mode, name = '', line = null) {
  const x = S.fix, kind = x.kind || fixKind(f, mode), sc = t.scenes.find(s => s.id === f.sceneId), cl = t.claims.find(c => c.id === f.claimId);
  const again = (k) => html`<span class="xs faint">Makes again: ${stageList(remakesFor(k))}</span>`;
  let body = '';
  const mid = `fm-${f.id}`;   // the check's own words describe the first field, so its name is short and its purpose is heard
  if (kind === 'fine') body = field('st-fx-reason', 'Why is it fine? <span class="faint">(kept with the check)</span>', html`<input class="input" id="st-fx-reason" maxlength="200" data-bind="fix.reason" data-k="fx-reason" value="${x.reason}" placeholder="${fineExample(f)}" aria-describedby="${mid}">`);
  else if (kind === 'say') body = html`<div class="st-2">${R(field('st-fx-word', 'Word', html`<input class="input" id="st-fx-word" maxlength="40" data-bind="fix.word" data-k="fx-word" value="${x.word}" aria-describedby="${mid}">`))}${R(field('st-fx-say', 'Say it as', html`<input class="input" id="st-fx-say" maxlength="60" data-bind="fix.sayAs" data-k="fx-say" value="${x.sayAs}" placeholder="How it sounds">`))}</div>${R(again('pronunciation'))}`;
  else if (kind === 'source') body = html`<p class="xs">${line ? `${line.label}` : 'Claim'}: “${cl?.text || ''}”</p>${R(field('st-fx-url', 'Link to the source', html`<input class="input" id="st-fx-url" type="url" maxlength="300" data-bind="fix.url" data-k="fx-url" value="${x.url}" placeholder="https://" aria-describedby="${mid}">`))}<div class="st-2">${R(field('st-fx-title', 'Title of the page', html`<input class="input" id="st-fx-title" maxlength="200" data-bind="fix.title" data-k="fx-title" value="${x.title}">`))}${R(field('st-fx-pub', 'Published by', html`<input class="input" id="st-fx-pub" maxlength="120" data-bind="fix.publisher" data-k="fx-pub" value="${x.publisher}">`))}</div>
    ${R(x.prefilled ? html`<p class="xs faint">Filled in with the source the old words used. Keep it only if you have read it and it also says the new words; otherwise replace it.</p>` : '')}
    <p class="xs st-vouch"><strong>You are vouching for this source.</strong> Tubeline does not open the link or check that it backs the claim; the claim stays marked “Source added by you”.</p>${R(again('claim'))}`;
  else if (kind === 'line' && x.line) {
    /* only the line: the rest of the field stays as it is, and the sentence under the box shows how the field will read */
    const L = x.line, big = L.field === 'description';
    const ctl = big ? html`<textarea class="input st-ta st-ta-grow" id="st-fx-text" rows="3" maxlength="1000" data-grow data-bind="fix.text" data-k="fx-text" aria-describedby="${mid} st-fx-prev">${x.text}</textarea>`
      : html`<input class="input" id="st-fx-text" maxlength="${L.field === 'title' ? 100 : 200}" data-bind="fix.text" data-k="fx-text" value="${x.text}" aria-describedby="${mid} st-fx-prev">`;
    /* R26: "Save" changes the line (the final checks then ask about it again); "Save, I checked it" changes it and vouches for it
     * in one step, with a short reason, which is kept with the check ("Checked by you: ...") once the new version's checks ran */
    body = html`<p class="xs">${L.label} now: “${L.sentence}”</p>${R(field('st-fx-text', `New words for this line <span class="faint">(only this line changes; leave it empty to take it out)</span>`, ctl))}
      <p class="xs st-line-prev" id="st-fx-prev" data-prev>${linePreview(t, L, x.text)}</p>
      ${R(field('st-fx-why', 'How you checked it <span class="faint">(needed only for Save, I checked it)</span>', html`<input class="input" id="st-fx-why" maxlength="160" data-bind="fix.reason" data-k="fx-why" value="${x.reason}" placeholder="For example: I checked it against NASA" aria-describedby="st-fx-whyn">`))}
      <p class="xs faint" id="st-fx-whyn">Tubeline does not check facts you write. Save changes the line, and the final checks ask about it again. Save, I checked it changes it too, and marks it “Checked by you” with your reason once the final checks have run; with the same words it marks it now.</p>${R(again('metadata'))}`;
  }
  else if (kind === 'stale') {
    /* only the fields the check names; each starts with its words now. One press makes them one new version. */
    const fs = x.fields || [], parts = [];
    if (fs.includes('title')) parts.push(field('st-fx-mtitle', 'Title <span class="faint">(100 characters at most)</span>', html`<input class="input" id="st-fx-mtitle" maxlength="100" data-bind="fix.mTitle" data-k="fx-mtitle" value="${x.mTitle}" aria-describedby="${mid}">`));
    if (fs.includes('cover')) parts.push(field('st-fx-mcover', 'Cover text <span class="faint">(4 words or fewer reads best on a phone)</span>', coverInput('st-fx-mcover', 'fix.mCover', 'fx-mcover', x.mCover, mid)));
    if (fs.includes('description')) parts.push(field('st-fx-mdesc', 'Description <span class="faint">(hashtags go at the end)</span>', html`<textarea class="input st-ta st-ta-grow" id="st-fx-mdesc" rows="8" maxlength="5000" data-grow data-bind="fix.mDesc" data-k="fx-mdesc" aria-describedby="${mid}">${x.mDesc}</textarea>`));
    body = parts.join('') + (fs.length > 1 ? html`<p class="xs faint">Any you leave as they are stay on this check: once the new version is made, press Keep them for those if they still fit.</p>` : '') + again('metadata');
  }
  else if (kind === 'title') body = html`${R(field('st-fx-text', 'Title',html`<input class="input" id="st-fx-text" maxlength="100" data-bind="fix.text" data-k="fx-text" value="${x.text}" aria-describedby="${mid}">`))}${R(again('metadata'))}`;
  else if (kind === 'cover') body = html`${R(field('st-fx-text', 'Cover text', coverInput('st-fx-text', 'fix.text', 'fx-text', x.text, mid)))}${R(again('metadata'))}`;
  else if (kind === 'desc') body = html`${R(field('st-fx-text', 'Description', html`<textarea class="input st-ta st-ta-grow" id="st-fx-text" rows="8" maxlength="5000" data-grow data-bind="fix.text" data-k="fx-text" aria-describedby="${mid}">${x.text}</textarea>`))}${R(again('metadata'))}`;
  else if (sc) {
    /* the words the example script's sources were checked against, when yours differ: one press puts them back ("or change the
     * words back") */
    const was = seedTakeOf(v, t)?.scenes?.find(s => s.id === sc.id)?.text || '';
    body = html`${R(field('st-fx-text', html`Words for scene ${t.scenes.indexOf(sc) + 1} <span class="faint">(now ${sc.dur} seconds, which fits ${fitRange(sc.dur)}; it is re-timed to your words)</span>`, html`<textarea class="input st-ta" id="st-fx-text" rows="4" maxlength="900" data-bind="fix.text" data-k="fx-text" aria-describedby="${mid} st-fit-fix">${x.text}</textarea>`))}${R(fitHtml('fix', x.text, t, sc))}
      ${R(was && was !== sc.text ? oldWordsHtml('fx', t.scenes.indexOf(sc) + 1, was) : '')}${R(again('scene'))}`;
  }
  const apw = kind !== 'fine' ? approvalLine(v, t, 'st-fx-apw', 'Making this change') : '';
  const go = kind === 'fine' ? 'Mark as fine' : kind === 'line' ? 'Save' : 'Make this change';
  const vouch = kind === 'line' ? html`<button type="submit" class="btn btn-ghost btn-sm" data-act="vouch" data-k="fx-vouch" aria-label="${'Save, I checked it' + (name ? ': ' + name : '')}" aria-describedby="st-fx-whyn${apw ? ' st-fx-apw' : ''}">Save, I checked it</button>` : '';
  return html`<form class="st-fix" data-fixform="${f.id}" novalidate>${R(body)}<p class="small st-refused" id="st-fixerr" data-err></p>${R(apw)}
    <div class="row-flex"><button type="submit" class="btn btn-primary btn-sm" data-act="go" data-k="fx-go" aria-label="${go + (name ? ': ' + name : '')}" aria-describedby="${mid}${apw ? ' st-fx-apw' : ''}">${go}</button>${R(vouch)}<button type="button" class="btn btn-quiet btn-sm" data-fixcancel data-k="fx-cancel" aria-label="${'Cancel' + (name ? ': ' + name : '')}" aria-describedby="${mid}">Cancel</button></div></form>`;
}

/* ---- inspectors ---- */
function det(key, title, sub, body) { return html`<details class="st-det" data-open="${key}" ${R(S.open.has(key) ? 'open' : '')}><summary><span>${title}</span><span class="faint small">${sub}</span></summary><div class="st-det-in">${R(body)}</div></details>`; }
/** R30: the claims counted by their badges as the final checks now stand, in the engine's words (production-demo.js
 *  claimSummary), with the re-checks and missing sources you marked as fine counted as yours. */
function claimCount(labels) {
  const by = (l) => labels.filter(x => x === l).length, n = labels.length;
  const re = by('Needs a re-check'), reFine = labels.filter(x => /^Re-check (marked as fine|checked) by you$/.test(x)).length;
  const fineNone = labels.filter(x => x === 'Marked as fine by you' || x === 'Checked by you').length;
  const parts = [`${by('Sourced')} of ${n} claims with a source the example script was checked against`, by('Source added by you') && `${by('Source added by you')} with a source you added (not checked)`,
    by('Does not match its source') && `${by('Does not match its source')} that ${by('Does not match its source') === 1 ? 'does' : 'do'} not match ${by('Does not match its source') === 1 ? 'its source' : 'their sources'}`,
    re && `${re} to re-check`, reFine && `${plural(reFine, 're-check', 're-checks')} marked as fine by you (not checked by Tubeline)`, by('No source') && `${by('No source')} without a source`,
    fineNone && `${fineNone} without a source Tubeline checked, marked as fine or vouched for by you`, by('Written by you, no source') && `${by('Written by you, no source')} written by you with no source`];
  return parts.filter(Boolean).join(', ');
}
/** A re-check's note once you marked it as fine: what happened, without "Needs a re-check:" in front (the line under it says what
 *  you decided). */
const noteDone = (note) => { const s = String(note || '').replace(/^Needs a re-check:\s*/, ''); return s.charAt(0).toUpperCase() + s.slice(1); };
function inspectHtml(doc, v, t) {
  const starts = []; t.scenes.reduce((n, s, i) => (starts[i] = n, n + s.dur), 0);
  const cIdx = new Map(t.claims.map((c, i) => [c.id, i + 1]));
  const sourced = t.claims.filter(c => c.status === 'sourced' && c.source.url).length;
  /* Show only what the steps have really made: the script after step 1, claim results after the fact check, scene times
   * after the storyboard. Before that it says what is still to come, so nothing reads as checked before the check ran. */
  const cur = (s) => t.stages[s].status === JOB.DONE && (t.stages[s].version === t.version || kept(t, s));
  const timed = made(t, 'storyboard'), checked = made(t, 'facts'), checkedNow = cur('facts');
  /* each claim's badge and the count in the engine's words (a source you added is "Source added by you", never "Sourced") */
  /* R26: the lines you wrote (production-demo.js ownLines): each claim kept for one ("Written by you, no source") says what you
   * decided on it, your reason included ("Checked by you: <reason>"); a line with no claim kept for it gets a row of its own */
  let own = []; try { own = cur('preflight') ? pd('ownLines')?.(t, v) || [] : []; } catch (e) { console.warn('the lines you wrote could not be read', e); }
  /* R30: a claim in the scenes whose check you marked as fine in this version's final checks (a re-check after you changed the
   * scene's words, or a claim with no source): its badge, the count above the list, the line about the script and "Where everything
   * came from" say so, with your reason, as the final checks and Publishing do. It said "Needs a re-check" and "1 to re-check"
   * after the final checks said "Dealt with". */
  const ownCl = new Set(own.map(o => o.claimId).filter(Boolean)), waived = new Map();
  if (cur('preflight')) for (const f of t.findings) if (f.resolved && f.version === t.version && f.check === 'unsourced_claim' && f.claimId && !ownCl.has(f.claimId)) waived.set(f.claimId, f);
  const badge = pd('claimBadge'), base = (c) => { const b = badge?.(c, t, v); return b?.label ? b : { label: c.status === 'opinion' ? 'Opinion' : c.source.url ? 'Sourced' : 'No source', tone: c.status === 'opinion' ? 'idle' : c.source.url ? 'ok' : 'bad' }; };
  /* the badge as the final checks now stand: a re-check or a missing source you marked as fine reads as your decision */
  const effBadge = (c) => { const b = base(c), f = waived.get(c.id); if (!f || !['Needs a re-check', 'No source'].includes(b.label)) return { ...b, waived: null };
    const who = decisionOf(f.resolution)[0]; return { label: b.label === 'Needs a re-check' ? `Re-check ${lc(who)}` : who, tone: 'warn', waived: f, was: b.label }; };
  const claimChip = (c) => { if (!checked) return chip('Not checked yet', 'idle'); const b = effBadge(c); return chip(b.label, b.tone); };
  const decided = (res) => { try { if (typeof SH.decisionWords === 'function' && typeof SH.decisionParts === 'function') return SH.decisionWords(SH.decisionParts(res)); } catch { /* the words below */ }
    const [who, why] = decisionOf(res); return `${lc(who)}${why ? ` (your reason: “${why}”)` : ''}`; };
  const sceneOf = (id) => t.scenes.findIndex(s => (s.claimIds || []).includes(id)) + 1;
  /* re-checks dealt with, and any still open, for the lines about the script */
  const reDone = t.claims.map(c => [c, effBadge(c)]).filter(([, b]) => b.waived && b.was === 'Needs a re-check').map(([c, b]) => ({ c, n: sceneOf(c.id), d: decided(b.waived.resolution) }));
  const reOpen = t.claims.some(c => effBadge(c).label === 'Needs a re-check');
  const reWords = reDone.length ? `${reDone.map(x => `The re-check of ${x.n > 0 ? `scene ${x.n}'s words` : 'a claim'} was ${x.d}`).join('. ')}. Tubeline did not check ${reDone.length === 1 ? 'those words' : 'them'}: they rest on your word.` : '';
  const reTidy = (s) => reOpen ? s : String(s || '').replace(/so the final checks ask you to re-check (them|it)/g, 'so the final checks asked you to re-check $1').replace(/so the final checks flag (them|it) for a re-check/g, 'so the final checks flagged $1 for a re-check');
  /* the engine's note on the claim says it already ("Checked by you: <reason>"): shown once */
  const vouchFor = (c) => { const r = own.find(o => o.claimId === c.id && o.resolution)?.resolution || ''; return r && !normLine(c.note).includes(normLine(r.replace(/\s*\(kept from version \d+\)$/, ''))) ? r : ''; };
  const looseOwn = own.filter(o => !t.claims.some(c => c.id === o.claimId));
  const ownChip = (o) => o.state === 'checked' ? chip('Checked by you', 'warn') : o.state === 'fine' ? chip('Marked as fine by you', 'warn') : o.state === 'source' ? chip('Source added by you', 'warn') : chip('Written by you, no source', 'bad');
  const claimsWords = waived.size ? claimCount(t.claims.map(c => effBadge(c).label)) : pd('claimSummary')?.(t, v) || `${sourced} of ${t.claims.length} claims sourced`;
  /* the hook, the plan and the line about the script for the version shown: words you changed are said to be yours */
  const tr = pd('treatmentNow')?.(t, v) || t.treatment, note0 = pd('scriptNote')?.(t, v) || 'Example script written for the demo, checked against the sources listed.';
  const note = reWords ? `${reTidy(note0)} ${reWords}` : note0;
  const script = !made(t, 'script') ? html`<p class="small muted">${t.stages.script.status === JOB.RUNNING ? `The script step is working now (step 1 of ${STAGES.length}).` : `The script step (1 of ${STAGES.length}) has not run yet.`} The scenes, claims and sources appear here when it finishes. The fact check (step ${stepN('facts')}) and storyboard (step ${stepN('storyboard')}) come after it.</p>`
    : html`<dl class="kv st-treat"><dt>Hook</dt><dd>${tr.hook}</dd><dt>Structure</dt><dd>${tr.structure}</dd><dt>Pictures</dt><dd>${tr.visualApproach}</dd></dl>
    <p class="xs faint">${checked ? note : 'Example script written for the demo.'}${!checked ? ` Its claims are checked at step ${stepN('facts')} (fact check), which has not finished yet.` : !checkedNow ? ` The fact check is running again for version ${t.version}; the results below are from version ${t.stages.facts.version}.` : ''}${!timed ? ` Scene lengths are set at step ${stepN('storyboard')} (storyboard).` : ''}</p>
    <ol class="st-scenes">${t.scenes.map((s, i) => R(html`<li><div class="st-sc-top">${R(timed ? html`<button type="button" class="btn btn-quiet btn-sm st-at" data-seek="${starts[i]}" aria-label="${'Play scene ' + (i + 1) + ' from ' + formatTime(starts[i])}">${formatTime(starts[i])}</button>` : '')}<span class="xs faint">Scene ${i + 1}${timed ? ` · ${s.dur} s` : ''} · picture: ${s.visual.caption || s.visual.kind}</span></div>
      <p class="small">${s.text}${R(s.claimIds.map(id => cIdx.has(id) ? html` <a class="st-cref" href="#cl-${id}" data-claim="${id}" aria-label="${'Claim ' + cIdx.get(id)}">[${cIdx.get(id)}]</a>` : '').join(''))}</p></li>`))}</ol>
    <h4 class="st-h4">Claims and sources</h4>
    <ol class="st-claims">${t.claims.map((c, i) => R(html`<li id="cl-${c.id}" tabindex="-1" data-k="cl-${c.id}"><span class="st-cl-n">${i + 1}</span><div class="stack" style="gap:4px"><p class="small">${c.text} ${R(claimChip(c))}</p>
      ${R(checked && c.source.url ? html`<a class="small st-src" href="${c.source.url}" target="_blank" rel="noopener noreferrer">${c.source.title || c.source.url}${R(c.source.publisher ? html` <span class="faint">· ${c.source.publisher}</span>` : '')}<span class="sr-only"> (opens in a new tab)</span></a>` : '')}
      ${R(checked && c.note ? html`<p class="xs faint">${effBadge(c).waived ? noteDone(c.note) : c.note}</p>` : '')}${R(checked && vouchFor(c) ? html`<p class="xs st-f-vouched">${vouchFor(c)}</p>` : '')}${R(checked && effBadge(c).waived ? html`<p class="xs st-f-vouched" data-k="cl-fine-${c.id}">${(() => { const x = effBadge(c), d = decided(x.waived.resolution); return `${x.was === 'Needs a re-check' ? 'Re-check ' + d : d.charAt(0).toUpperCase() + d.slice(1)}, in the final checks of version ${t.version}. Tubeline did not check these words.`; })()}</p>` : '')}</div></li>`))}</ol>
    ${R(looseOwn.length ? html`<h4 class="st-h4">Lines you wrote</h4><p class="xs faint">Tubeline does not check facts you write: each line below needs a source, new words, or your word that you checked it (see Final checks).</p>
      <ul class="st-claims st-own">${looseOwn.map(o => R(html`<li data-k="own-${o.findingId || o.claimId}"><span class="st-cl-n" aria-hidden="true">·</span><div class="stack" style="gap:4px"><p class="small">“${o.sentence}” <span class="xs faint">(${o.the})</span> ${R(ownChip(o))}</p>
        ${R(o.resolution ? html`<p class="xs st-f-vouched">${o.resolution}</p>` : o.findingId ? html`<button type="button" class="btn btn-quiet btn-sm" data-gofinding="${o.findingId}" data-gotake="${t.id}" data-k="own-go-${o.findingId}" aria-label="${'See the check for your line in ' + o.the}">See the check</button>` : '')}</div></li>`))}</ul>` : '')}`;
  const est = t.costs.filter(c => c.estimate), chg = t.costs.filter(c => !c.estimate), again = remakeCost(t), estAll = est.reduce((n, c) => n + exactAmt(c), 0);
  /* R31: the total adds exact amounts and rounds once, so two parts rounded on their own can miss it by a cent ($0.05 and $0.05
   * under $0.11): then the parts are shown to a tenth of a cent, and said to be added before rounding */
  const r2 = (n) => Math.round(n * 100) / 100, split = !!again && r2(r2(estAll - again) + r2(again)) !== r2(estAll);
  const part = (n) => split ? `$${(Math.round(n * 1000) / 1000).toFixed(3)}` : money(n);
  const costs = html`<p class="small"><strong>${money(estAll)}</strong> Tubeline estimate if made for real, from list prices${again ? R(html`: ${part(estAll - again)} for the first making and ${part(again)} for steps made again after your changes${split ? ', added before rounding to the cent' : ''}`) : ''} · <strong>${money(chg.reduce((n, c) => n + c.amount, 0))}</strong> charged</p>
    ${R(again ? html`<p class="xs faint">Each version is listed separately. Made for real, a step made again (such as narration) would be paid for again.</p>` : '')}
    ${R(t.costs.length ? html`<ul class="st-lines">${t.costs.slice().reverse().map(c => { const n = verAt(t, c.at); return R(html`<li><span class="st-line-top"><span><strong>${STAGE_WORDS[c.stage] || c.stage}</strong> · ${c.provider} <span class="chip chip-idle st-vchip">version ${n}</span></span><span class="num">${costText(c)}</span></span><span class="xs faint">${c.basis.replace("this take's script", `version ${n}'s script`)}</span></li>`); })}</ul>` : html`<p class="xs faint">No cost lines yet: they appear as steps finish.</p>`)}`;
  const errs = t.log.filter(l => l.kind === 'error').length;
  const log = html`<ol class="st-log">${t.log.slice().reverse().map(l => R(html`<li class="st-log-${l.kind}"><span class="xs faint num">${clock(l.at, doc)}</span><span class="small"><strong>${STAGE_WORDS[l.stage] || l.stage}</strong>${R(l.provider ? html` <span class="faint">· ${l.provider}</span>` : '')}${R(l.kind !== 'info' ? ' ' + chip(l.kind === 'error' ? 'Error' : 'Retry', l.kind === 'error' ? 'bad' : 'warn') : '')}<br>${l.message}</span></li>`))}</ol>`;
  const voiceSrc = t.voice?.provider === 'elevenlabs' ? `ElevenLabs voice ${t.voice.name || ''}`.trim() : `Browser voice for the demo, not ElevenLabs: ${t.voice?.name || "this device's default voice"}, ${Number(t.voice?.rate || 1) === 1 ? 'normal speed' : (t.voice?.rate || 1) + '× speed'}`;
  const music = postsTo(doc, 'youtube')
    ? `Real takes for YouTube Shorts would use YouTube Audio Library tracks.${postsTo(doc, 'tiktok') ? ' Whether a track may also be used on TikTok is not checked yet.' : ''}`
    : 'Real takes: no music source for TikTok is chosen or checked yet. (YouTube Audio Library tracks are for YouTube.)';
  /* the script line for the version shown (production-demo.js provenanceNow), with exactly what is checked again after you
   * change words and what is not (R20: "Tubeline does not check them" was wrong, the final checks run again on your words) */
  /* R28: the words of the title, description and cover text are a row of their own, saying which are yours (the script row speaks
   * only of the scenes: "Version 5 has none of your own words" was read as true of all of it after the cover read "No Moon?") */
  const mineAll = made(t, 'metadata') ? ownLinesOf(v, t) : [], ownOf = (k) => mineAll.filter(o => o.field === k);
  const provList = (pd('provenanceNow')?.(t, v) || t.provenance).map(p => p.kind === 'voice' ? { ...p, source: voiceSrc }
    : p.kind === 'script' ? { ...p, licence: (reWords ? `${reTidy(p.licence)} ${reWords}` : String(p.licence || '')).replace(/\s*Words you change later are yours, and Tubeline does not check them\.?/, ' Words you change later are yours.').replace(/were not checked by Tubeline/, 'were not fact-checked by Tubeline')
      .replace(/has none of your own words\./, 'has none of your own words in its scenes.') + (mineAll.length ? ' Your words in the title, description or cover text are in the next row.' : ''), recheck: RECHECK } : p);
  const metaRow = (() => {
    if (!made(t, 'metadata')) return { source: `Not made yet: the title, description and cover text are written at step ${stepN('metadata')} of ${STAGES.length}.`, licence: '' };
    if (!mineAll.length) return { source: 'From the example script written for the demo: none of them is yours.', licence: 'Tubeline wrote them for this take; the final checks look at their lengths and counts against the take.' };
    const q = (o) => `“${clipWords(o.sentence, 70)}”`, parts = [];
    if (ownOf('title').length) parts.push(`the title (${ownOf('title').map(q).join(', ')})`);
    if (ownOf('cover').length) parts.push(`the cover text (${ownOf('cover').map(q).join(', ')})`);
    if (ownOf('description').length) parts.push(`${plural(ownOf('description').length, 'line', 'lines')} of the description (${ownOf('description').map(q).join(', ')})`);
    const left = ['title', 'description', 'cover'].filter(k => !ownOf(k).length).map(k => ({ title: 'the title', description: 'the description', cover: 'the cover text' })[k]);
    const dealt = mineAll.filter(o => o.state !== 'open').length;
    const L = list(left);
    return { source: `Your words: ${list(parts)}.${left.length ? ` ${L.charAt(0).toUpperCase() + L.slice(1)} ${left.length === 1 ? 'is' : 'are'} from the example script, as is anything else in the fields you changed.` : ' Anything else in them is from the example script.'}`,
      licence: `Tubeline does not check facts you write, so ${mineAll.length === 1 ? 'this line rests' : 'these lines rest'} on your word. Dealt with: ${dealt} of ${mineAll.length} (a source, new words, or your reason; see Final checks).` };
  })();
  /* the row goes right after the script's (after the last row when there is none) */
  const metaAt = provList.find(p => p.kind === 'script') || provList[provList.length - 1];
  const coverMine = ownOf('cover').length > 0, coverText = String(t.thumbnail?.text || '').trim();
  const prov = html`<ul class="st-lines">${provList.map(p => R(html`<li><span class="st-line-top"><strong>${({ voice: 'Voice', music: 'Music', image: 'Pictures', footage: 'Footage', font: 'Font', caption: 'Captions', script: 'Script' })[p.kind] || p.kind}</strong>${R(p.synthetic ? chip('Made by a computer', 'info') : '')}</span><span class="small">${p.source}</span><span class="xs faint">${p.licence}${R(p.url ? html` · <a href="${p.url}" target="_blank" rel="noopener noreferrer">source<span class="sr-only"> (opens in a new tab)</span></a>` : '')}</span>${R(p.recheck ? html`<span class="xs">${p.recheck}</span>` : '')}</li>
      ${R(p === metaAt ? html`<li data-k="prov-meta"><span class="st-line-top"><strong>Title, description and cover text</strong>${R(mineAll.length ? chip('Your words', 'warn') : '')}</span><span class="small">${metaRow.source}</span>${R(metaRow.licence ? html`<span class="xs faint">${metaRow.licence}</span>` : '')}</li>` : '')}`))}
      <li data-k="prov-cover"><span class="st-line-top"><strong>Cover</strong></span><span class="small">Picture drawn by Tubeline for the demo, vertical (9:16).</span><span class="xs faint">Tubeline's own drawing, made in your browser. ${made(t, 'metadata') && coverText ? (coverMine ? `The words on it, “${coverText}”, are yours.` : `The words on it, “${coverText}”, are from the example script.`) : 'Its words are written at the title and description step.'}</span></li><li><span class="st-line-top"><strong>Music</strong></span><span class="small">None in the demo.</span><span class="xs faint">${music}</span></li></ul>`;
  const who = (a) => ({ owner: 'you', richard: 'RICHARD', system: 'Tubeline' })[a] || a;
  const rows = historyRows(doc, v, t), nVer = rows.filter(x => x.g).length;
  /* R26: approvals, approvals taken back, and lines you vouched for are rows of their own, at their time (the activity has them;
   * this list used to leave out that version 7 was approved and the approval taken back when version 8 was made) */
  const hist = html`<ol class="st-log">${rows.map(x => { if (x.e) return R(eventRow(x.e, doc, who));
    const g = x.g, h = g[g.length - 1], a = g[0];
    return R(g.length === 1 ? html`<li><span class="xs faint num">v${h.version} · ${when(h.at, doc)}</span><span class="small">${humanWhat(h.what)} <span class="faint">· ${who(h.actor)}</span></span></li>`
      : html`<li data-k="hist-${a.version}"><span class="xs faint num">v${a.version} to v${h.version} · ${timeSpan(a.at, h.at, doc)}</span><span class="small"><strong>${g.length} changes in a row</strong> <span class="faint">· ${who(h.actor)} · each made its own version, with no approval in between</span>
        <ol class="st-hist-sub">${g.slice().reverse().map(y => R(html`<li><span class="xs faint num">v${y.version} · ${hourMin(y.at, doc)}</span> ${humanWhat(y.what)}</li>`))}</ol></span></li>`); })}</ol>`;
  /* R31: the events counted by what they are ("1 approval · 1 approval taken back · 2 checks you dealt with"), never "2 approvals
   * and checks" for one approval and its taking back */
  const evN = (k) => rows.filter(x => x.e?.kind === k).length;
  const histSub = [`version ${t.version}`, nVer < t.history.length && plural(nVer, 'row of changes', 'rows of changes'), evN('approve') && plural(evN('approve'), 'approval', 'approvals'),
    evN('back') && plural(evN('back'), 'approval taken back', 'approvals taken back'), evN('moved') && plural(evN('moved'), 'approval moved', 'approvals moved'),
    evN('vouch') && plural(evN('vouch'), 'check you dealt with', 'checks you dealt with')].filter(Boolean).join(' · ');
  return html`<h3 class="st-h3">Inspect Take ${t.label}</h3>
    ${R(det('script', 'Full script, claims and sources', !made(t, 'script') ? 'not written yet' : !checked ? `${t.scenes.length} scenes · ${t.claims.length} claims, not fact-checked yet` : `${t.scenes.length} scenes · ${claimsWords}${checkedNow ? '' : ` (version ${t.stages.facts.version}; checking again)`}`, script))}
    ${R(det('costs', 'Costs', 'estimates and $0.00 charged', costs))}
    ${R(det('log', 'Log and errors', `${plural(t.log.length, 'entry', 'entries')}${errs ? ` · ${plural(errs, 'error', 'errors')}` : ''}`, log))}
    ${R(det('prov', 'Where everything came from', `${provList.length + 3} items`, prov))}
    ${R(det('hist', 'Version history', histSub, hist))}`;
}

/** Version history rows, newest first, each an array of history entries in version order. R21: changes you make one after
 *  another (a title, then the cover, then a word: each makes its own version in the store) are one row, "v3 to v5 · 3 changes
 *  in a row", listing each version inside it, when each came within 15 minutes of the one before and no approval came between
 *  them. Every version is still listed, each with its own time (R22: one time for the row, and the word "quick", misdated a
 *  version made 10 minutes later); the row says when the first and the last were made. */
const hourMin = (iso, doc) => when(iso, doc, { weekday: undefined, day: undefined, month: undefined });
function timeSpan(a, b, doc) {
  const A = when(a, doc), B = hourMin(b, doc), same = when(a, doc, { weekday: undefined }) === when(b, doc, { weekday: undefined });
  if (same) return A;
  return dayOf(a, doc) === dayOf(b, doc) ? `${A} to ${B}` : `${A} to ${when(b, doc)}`;
}
const dayOf = (iso, doc) => when(iso, doc, { hour: undefined, minute: undefined });
/** What happened to the take's approval, and the lines you wrote that you vouched for, at their times (R26): from the activity,
 *  where store.js writes each approval and each approval taken back, and the engine's line for each line you vouched for or
 *  marked as fine. Oldest first: [{at, version, kind: 'approve' | 'back' | 'moved' | 'vouch', text, who}]. */
function takeEvents(doc, v, t) {
  const out = [], mine = (e) => String(e.link || '').includes('take=' + t.id), named = (e) => new RegExp(`\\btake ${t.label}\\b`, 'i').test(String(e.detail || ''));
  let approved = false;
  for (const e of (doc.audit || []).filter(x => x.target === v.id).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))) {
    if (e.action === 'studio.approve') {
      const n = Number(/\(version (\d+)\)/.exec(e.detail || '')?.[1]) || verAt(t, e.at);
      if (mine(e)) { out.push({ at: e.at, version: n, kind: 'approve', text: `Approved version ${n}`, who: e.actor }); approved = true; }
      else if (approved) { const o = /take ([A-Z])\b/i.exec(e.detail || '')?.[1]; out.push({ at: e.at, version: verAt(t, e.at), kind: 'moved', text: `to Take ${o || 'another take'}: approving it took Take ${t.label}'s approval away`, who: e.actor }); approved = false; }
    } else if (e.action === 'studio.unapprove' && (mine(e) || named(e))) {
      const m = /\(version (\d+)\) taken back: you changed it, so version (\d+)/.exec(e.detail || '');
      /* R31: the chip already says "Approval taken back": the words after it say which version and how, never the same three
       * words again ("Approval taken back Approval taken back") */
      const n0 = verAt(t, e.at);
      out.push({ at: e.at, version: m ? Number(m[2]) : n0, kind: 'back', who: e.actor,
        text: m ? `of version ${m[1]}, when version ${m[2]} was made: a change to an approved take takes its approval back` : `of version ${n0}, with Take back approval` });
      approved = false;
    }
  }
  /* lines you wrote and vouched for ("Save, I checked it"), as the engine reads them from the activity */
  try { for (const x of pd('checkedLineEvents')?.(doc, v, t) || []) out.push({ at: x.at, version: x.version, kind: 'vouch', who: x.who, text: x.text }); }
  catch (e) { console.warn('the lines you vouched for could not be read', e); }
  /* R28: EVERY check you marked as fine, kept, or vouched for, at its time, from the store's own line for it ("Take C: <the
   * check's words> (Marked as fine: <reason>)"): a length you marked as fine was missing here while the activity had it (only
   * lines you wrote were listed). A line the engine already gave above (the same moment) is not listed twice. */
  const pre = `Take ${t.label}: `, own = OWN_LINE_WORDS(), given = new Set(out.filter(x => x.kind === 'vouch').map(x => x.at));
  for (const e of doc.audit || []) {
    if (e?.action !== 'studio.finding_resolved' || e.target !== v.id || !mine(e) || given.has(e.at)) continue;
    const d = String(e.detail || ''); if (!d.startsWith(pre) || !d.endsWith(')')) continue;
    let cut = -1, kind = '';
    for (const k of ['Marked as fine', 'Checked by you', 'Kept']) { const i = d.lastIndexOf(` (${k}: `); if (i > cut) { cut = i; kind = k; } }
    if (cut < 0) continue;
    const msg = d.slice(pre.length, cut).trim(), why = d.slice(cut + kind.length + 4, -1).trim();
    const q = /^(The title|The description|The cover text): (“[^”]*”)/.exec(msg);
    let what;
    if (q && msg.includes(own)) what = `your line in ${q[1].toLowerCase()} ${q[2]}`;
    else {
      const fid = /[?&]finding=([^&#]+)/.exec(e.link || '')?.[1], f = fid ? t.findings.find(x => x.id === fid) : null;
      const nm = f ? (findingNames(t, [f], new Map([[f.id, lineOf(v, t, f)]].filter(([, x]) => x)), ownClaims(v, t)).get(f.id)?.about || checkNameOf(f)) : (/^([^:“]{2,40}):/.exec(msg)?.[1] || '').toLowerCase();
      const said = tidy(msg), lead = said.indexOf(':'), bare = nm && lead > 0 && lead < 40 && said.slice(0, lead).toLowerCase() === nm.toLowerCase() ? said.slice(lead + 1).trim() : said;
      what = `${nm ? `the ${nm} check` : 'a final check'}: “${clipWords(bare, 110)}”`;
    }
    // One stop between the quote and "Your reason", the same as the engine's rows ("“Not total ones.” Your reason: ...").
    out.push({ at: e.at, version: verAt(t, e.at), kind: 'vouch', who: e.actor, text: kind === 'Kept' ? `Kept: ${why.charAt(0).toUpperCase() + why.slice(1)}` : `${kind}: ${what}${/[.?!…]”$/.test(what) ? '' : '.'} Your reason: ${why}` });
  }
  /* R36: what went to YouTube and TikTok for this take, per version, from the engine's one record (platformRecord): how many
   * copies reached YouTube, any copy left behind, a release still to come, a post made from his phone */
  try {
    for (const r of PUB.platformRecord(doc, v.id).entries) {
      if (r.takeId !== t.id || !(r.sends || r.onPlatform || r.going || r.phonePosted || r.status === 'phone')) continue;
      const at = r.job.confirmedAt || r.job.sentAt || r.job.createdAt; if (!at) continue;
      out.push({ at, version: r.version, kind: 'out', place: r.place, who: r.who === 'automation' ? 'Tubeline (automation)' : 'owner',
        text: [`${r.statusWords}.`, r.copiesWords, ...r.leftovers.filter(x => x.words).map(x => x.words)].filter(Boolean).join(' ') });
    }
  } catch (e) { console.warn('what went out could not be read', e); }
  return out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}
function eventRow(e, doc, who) {
  const [w, k] = { approve: ['Approved', 'ok'], back: ['Approval taken back', 'warn'], moved: ['Approval moved', 'idle'], out: [e.place || 'Sent', 'info'], vouch: [e.text.startsWith('Marked') ? 'Marked as fine by you' : e.text.startsWith('Kept') ? 'Kept by you' : 'Checked by you', 'warn'] }[e.kind] || ['', 'idle'];
  /* the chip says what happened; the words after it do not say it again (R27: "Approved Approved version 4") */
  const text = e.kind === 'vouch' ? e.text.replace(/^(Marked as fine|Checked by you|Kept): /, '') : e.kind === 'approve' ? e.text.replace(/^Approved /, '') : e.text;
  return html`<li class="st-hist-ev" data-k="ev-${e.kind}-${e.at}"><span class="xs faint num">v${e.version} · ${when(e.at, doc)}</span><span class="small">${R(chip(w, k))} ${text} <span class="faint">· ${who(e.who)}</span></span></li>`;
}
function historyRows(doc, v, t) {
  const evs = takeEvents(doc, v, t), cuts = evs.map(e => e.at);
  const rows = [];
  for (const h of t.history) {
    const g = rows[rows.length - 1]?.g, prev = g?.[g.length - 1];
    const join = prev && prev.actor === 'owner' && h.actor === 'owner' && h.version === prev.version + 1 && new Date(h.at) - new Date(prev.at) <= 15 * 60000 && !cuts.some(x => x > prev.at && x < h.at);
    if (join) g.push(h); else rows.push({ g: [h], at: h.at });
  }
  for (const r of rows) r.at = r.g[r.g.length - 1].at;
  /* newest first; an approval made the moment after a version sits above that version */
  return [...rows, ...evs.map(e => ({ e, at: e.at }))].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.e ? -1 : 1));
}

/* What happens to words you change, in the provenance's Script line: what the final checks look at again and what Tubeline
 * cannot do (it opens no sources). Each part is a check production-demo.js runChecks runs on every version. */
const RECHECK = 'What is checked when you change words: the final checks run again on the new version. For scene words that includes the hook, caption speed and the safe area, numbers with no source, claims the words no longer say, and whether the picture still fits; a claim whose words you changed needs a re-check, which you clear by adding a source you have read, by putting the old words back, or by marking it as fine with your reason (it then rests on your word). A changed title, description or cover text gets the final checks again too. Tubeline opens no sources, so it cannot confirm that new words are true.';

/* ---- empty and waiting states ---- */
function waitingHtml(doc, v) {
  const ex = exampleVideo(doc);
  if (isOpenDraft(v) && seedFor(v)) return html`<section class="card empty" aria-labelledby="st-d"><span class="em-ic">${R(ICONS.studio)}</span><h2 id="st-d">Ready to make three takes</h2>
    <p>This is the example project: three short vertical takes (9:16) for ${platformWords(doc)}. Its scripts were written for the demo and checked against the sources listed. You see the estimate before anything starts, and nothing is charged.</p>
    <div class="row-flex" style="justify-content:center"><button type="button" class="btn btn-primary" data-make="${v.id}" data-k="make-${v.id}">Make three takes</button><a class="btn btn-ghost" href="${draftLink(doc, v)}">See the idea in Research</a></div></section>`;
  if (isQueued(v)) return html`<section class="card empty" aria-labelledby="st-q"><span class="em-ic">${R(ICONS.clock)}</span><div class="chips" style="justify-content:center">${R(chip('Queued for production', 'info'))}<span class="small faint">asked ${ago(v.productionRequestedAt)}</span></div>
    <h2 id="st-q">Waiting for RICHARD's AI</h2>
    <p>You asked for three takes of this idea. Writing their scripts needs RICHARD's AI, which is not switched on yet, so nothing is being made or spent. It stays queued here${canUnqueue() ? ' until you take it back out' : ''}.</p>
    ${R(ex ? html`<p class="small">To try the whole flow now, open the example project “${ex.title}”: three short takes made while you watch, feedback, changes, final checks and approval.</p>` : '')}
    <div class="row-flex" style="justify-content:center">${R(ex ? html`<a class="btn btn-primary" href="#/studio/${ex.id}">Open the example project</a>` : '')}${R(v.ideaId ? html`<a class="btn btn-ghost" href="${draftLink(doc, v)}">See the idea in Research</a>` : '')}${R(canUnqueue() ? html`<button type="button" class="btn btn-ghost" data-unqueue="${v.id}" data-k="unqueue-${v.id}">Take it out of the queue</button>` : '')}</div>
    ${R(canUnqueue() ? html`<p class="xs faint">${wasDraft(doc, v) ? 'Taking it out puts it back in your drafts, as it was before you pressed Proceed to production.' : 'Taking it out keeps it as a draft in Research, where you can change it or send it again. Before you pressed Proceed to production it was one of your ideas, not a draft.'} Nothing was made or charged.</p>` : html`<p class="xs faint">It cannot be taken back out of the queue in this version of the workspace. While it waits, nothing is made or charged.</p>`)}</section>`;
  if (isOpenDraft(v)) return html`<section class="card empty" aria-labelledby="st-d"><span class="em-ic">${R(ICONS.studio)}</span><h2 id="st-d">This is still a draft</h2>
    <p>It has not been sent to production. Open it in Research to finish the idea and press Proceed to production when you are ready.</p><a class="btn btn-primary" href="${draftLink(doc, v)}">Continue this draft</a></section>`;
  return html`<div class="card empty"><span class="em-ic">${R(ICONS.studio)}</span><h2>No takes yet</h2><p>${v.stage === 'published' || v.stage === 'scheduled' ? 'This demo record was made before takes were tracked in Tubeline.' : 'This video has no takes yet.'}</p></div>`;
}

/** Taking a queued idea back out of the queue needs a store action (store.ACTIONS.unqueueVideo); until there is one, the
 *  page says so instead of offering a button that cannot work. */
const canUnqueue = () => typeof CTX?.store?.ACTIONS?.unqueueVideo === 'function';
/** Whether a queued video was a saved draft before you pressed Proceed to production (R22: an idea sent straight from a batch
 *  was not, and taking it out of the queue makes it a new draft). Proceed creates the video record at that moment; a draft you
 *  saved earlier was created before it, and its saving is in the activity log. */
function wasDraft(doc, v) {
  if ((doc.audit || []).some(e => e.action === 'idea.save_draft' && e.target === v.id)) return true;
  const a = Date.parse(v.createdAt || ''), b = Date.parse(v.productionRequestedAt || '');
  return Number.isFinite(a) && Number.isFinite(b) && b - a > 2000;
}

/* ---- a description box as tall as its text (R29) ----
 * A description runs 570 to 840 characters with its Sources list and hashtags: in a 4-line box, checking where your own lines sit
 * (after the hashtags, inside the Sources list) meant scrolling inside it. A box marked data-grow is as tall as its text, from
 * its rows up to 70% of the window (then it scrolls), and grows as you type. The page keeps its place while it is measured. */
const growMax = () => Math.max(260, Math.round((window.innerHeight || 800) * 0.7));
function grow(el) {
  if (!el?.isConnected || !el.matches?.('textarea[data-grow]') || !el.getClientRects().length) return;   // not shown: measured when it is
  const y = window.scrollY, cs = getComputedStyle(el), max = growMax();
  const extra = cs.boxSizing === 'border-box' ? (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0) : -((parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0));
  el.style.height = 'auto';
  const want = el.scrollHeight + extra, h = Math.min(want, max);
  el.style.height = Math.ceil(h) + 'px'; el.style.overflowY = want > max + 1 ? 'auto' : 'hidden';
  if (window.scrollY !== y) window.scrollTo(window.scrollX, y);
}
const growIn = (box) => box?.querySelectorAll?.('textarea[data-grow]').forEach(grow);

/* ---- painting: replace a region only when its content changed; keep focus and caret ---- */
function patch(name, htmlStr, sig = htmlStr) {
  const box = root?.querySelector(`[data-region="${name}"]`); if (!box || last[name] === sig) return;
  const a = document.activeElement, inside = a && box.contains(a), fk = inside ? a.dataset?.k : '';
  let sel = null; if (inside && typeof a.selectionStart === 'number') { try { sel = [a.selectionStart, a.selectionEnd]; } catch { sel = null; } }
  box.innerHTML = htmlStr; last[name] = sig; fillCovers(box); growIn(box);
  if (inside) {
    const n = fk && box.querySelector(`[data-k="${CSS.escape(fk)}"]`);
    if (n) { n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) try { n.setSelectionRange(sel[0], sel[1]); } catch { /* not a text field */ } }
    else (box.querySelector('[data-focus]') || box).focus({ preventScroll: true });
  }
}
function paintDetail() {
  const doc = CTX.store.get(), v = doc.videos.find(x => x.id === S.vid);
  if (!v) { root.innerHTML = html`<div class="page"><div class="card empty"><h1>Video not found</h1><p>It may have been removed, or the link is old.</p><a class="btn btn-primary" href="#/studio">Back to Studio</a></div></div>`; root.dataset.shape = ''; return; }
  const hasTakes = v.variants.length > 0;
  if (root.dataset.shape !== (hasTakes ? 'takes' : 'wait')) { buildShell(hasTakes); orderMain(); }
  /* keep what has focus where it is on screen while regions above it change size (a step finishing, a panel growing) */
  const fa = document.activeElement, fk = fa && root.contains(fa) ? fa.dataset?.k : '', top0 = fk ? fa.getBoundingClientRect().top : null;
  patch('head', headHtml(doc, v));
  patch('facts', factsHtml(doc, v));
  if (!hasTakes) { patch('wait', waitingHtml(doc, v)); return; }
  if (!v.variants.some(x => x.id === S.takeId)) S.takeId = v.variants[0].id;
  const t = curTake(v);
  carryLater(v);
  /* R24: each region is painted on its own: a helper that fails (seen while the demo engine was being changed) leaves a plain
   * note in that one region, and the player, the takes and Approve still work */
  const region = (name, make, sig) => { let h, g; try { h = make(); g = sig ? sig() : h; } catch (e) { if (last[name + ':err'] !== String(e)) { last[name + ':err'] = String(e); console.error(`Studio: the ${name} part could not be shown`, e); } h = g = html`<p class="small muted st-regerr">This part of the page could not be shown just now. The rest of the page still works.</p>`; } patch(name, h, g); };
  region('notice', () => noticeHtml(doc, v));
  region('takes', () => takesHtml(doc, v));
  region('next', () => nextHtml(doc, v, t));
  region('stages', () => stagesHtml(doc, v, t));
  region('pkg', () => packageHtml(doc, v, t));
  region('review', () => reviewHtml(doc, v, t), () => reviewSig(doc, v, t));
  region('file', () => fileHtml(doc, v, t));
  region('checks', () => checksHtml(doc, v, t), () => checksSig(doc, v, t));
  region('inspect', () => inspectHtml(doc, v, t));
  if (fk && top0 != null) { const n = root.querySelector(`[data-k="${CSS.escape(fk)}"]`); if (n && n === document.activeElement) { const dy = n.getBoundingClientRect().top - top0; if (Math.abs(dy) > 2) window.scrollBy(0, dy); } }
  /* the player: mounted once; told about new data only when its cuts change */
  /* R28: a step that stopped (or waits for you) is part of it, so the frame says "Take C stopped at Visuals" with its Retry */
  const sig = JSON.stringify(v.variants.map(x => [x.id, x.version, x.stages.assembly, x.stages.storyboard.version, x.voice, x.pronunciations, x.stages.assembly.status === JOB.DONE ? 0 : STAGES.filter(s => x.stages[s].status === JOB.DONE).length,
    STAGES.filter(s => [JOB.FAILED, JOB.NEEDS_YOU].includes(x.stages[s].status)).map(s => s + ':' + x.stages[s].status + ':' + (x.stages[s].error || '')).join()]));
  if (!player) { const pr = root.querySelector('[data-region="player"]'); player = mountPlayer(pr, { video: v, takes: v.variants, takeId: S.takeId, doc, fit: playerFit, onLayout: playerLaid, cutKept, onState: playerState, onRetry: retryFromFrame, stepName: (s) => STAGE_WORDS[s] || '' }); playerSig = sig; ro?.observe(pr); }
  else if (sig !== playerSig) { playerSig = sig; player.update({ takes: v.variants, video: v, doc }); }
  stickCheck();
}
/** R28: Retry on the frame of a take that stopped at a step (the same as Retry on that step): only that step runs again. Focus
 *  stays on the frame, which then says the cut is being made. */
function retryFromFrame(takeId, stage) {
  const v = CTX?.store.get().videos.find(x => x.id === S?.vid), t = v?.variants.find(x => x.id === takeId);
  if (!v || !t || t.stages[stage]?.status !== JOB.FAILED) return;
  CTX.store.ACTIONS.retryStage(v.id, t.id, stage); paintDetail();
  root?.querySelector('[data-region="player"] .pl-stage')?.focus({ preventScroll: true });
  say(`Retrying ${(STAGE_WORDS[stage] || stage).toLowerCase()} for Take ${t.label}. Only this step runs again; the rest of the take is kept.`);
}
/** Where the player's frame and play buttons must fit. A computer: the whole player, from where it starts under the top bar to
 *  the bottom of the window (it then stays there while the page scrolls); the scene list goes beside the frame only when the
 *  column on the right keeps room for the review. Narrower screens and phones: its label to its play buttons, between the top
 *  bar and the tab bar, as it sits after "Watch Take B" or picking a take brings it into view. */
function playerFit() {
  const vh = window.innerHeight || 800, tb = document.querySelector('.topbar'), bar = document.querySelector('.tabbar');
  const topH = tb?.offsetHeight || 60, barTop = bar && bar.offsetHeight > 0 && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : vh;
  const pg = root?.querySelector('.st-detail'), p = root?.querySelector('[data-region="player"]');
  if (isNarrow()) {
    /* where a jump to the player puts it (under the top bar by the page's scroll padding and the region's own margin), or where
     * it sits when the page opens at its top, under the title, if that is lower: so its play buttons are above the tab bar both
     * when the page opens and after a jump. A very long title may push them a little below; the frame never gets tiny. */
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || topH + 16, m = p ? parseFloat(getComputedStyle(p).scrollMarginTop) || 0 : 0;
    const jump = Math.max(pad, topH + 8) + m, open = p ? p.getBoundingClientRect().top + window.scrollY : jump;
    /* R25: tools: the Safe area, speed and Scenes row fits above the tab bar too (it sat under it until you scrolled) */
    return { top: clamp(open, jump, jump + 160), bottom: Math.min(vh, barTop) - 12, all: false, tools: true };
  }
  /* where the player starts when the page is at its top: the top of the two-column grid (measured from the grid, not the player,
   * which may be stuck under the top bar right now; measuring it there made the check flip and let the player scroll away) */
  const cs = pg ? getComputedStyle(pg) : null, y0 = pg ? pg.getBoundingClientRect().top + window.scrollY + (parseFloat(cs.paddingTop) || 0) : topH + 32;
  /* R25: the stuck player can never reach lower than the bottom of its grid, and at the end of the page that is the page's own
   * bottom padding above the window's bottom edge. Sized only to the window, the grid's end pushed it up under the top bar at the
   * bottom of the page (seen after Retry on Take C, whose page is short): the room below the grid counts too. */
  const gridEnd = pg ? pg.getBoundingClientRect().bottom + window.scrollY - (parseFloat(cs.paddingBottom) || 0) : 0;
  const docH = document.documentElement.scrollHeight, below = pg && docH > vh + 1 ? clamp(docH - gridEnd, 16, 160) : 16;
  return { top: clamp(y0, topH + 16, topH + 48), bottom: vh - below, all: true, maxWidth: Math.max(240, (pg?.clientWidth || 1000) - 32 - 400) };
}
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
/** From the player: when what it knows about this device's voice changes, the steps and final checks are painted again (later,
 *  never while the player is still being mounted). */
function playerState(p) {
  /* what was played is kept a moment later, never in the middle of the player's own painting */
  if (p?.watched && /1/.test(p.watched.bits || '')) { const w = p.watched; queueMicrotask(() => noteWatch(w)); }
  const state = String(p?.narration || ''), muted = !!p?.muted, name = String(p?.voiceName || ''), captions = p?.captions !== false;
  if (state === VOICE.state && muted === VOICE.muted && name === VOICE.name && captions === VOICE.captions) return;
  VOICE.state = state; VOICE.muted = muted; VOICE.name = name; VOICE.captions = captions;
  setTimeout(() => { if (root?.isConnected && S && player) paintDetail(); }, 0);
}
/** The player says how wide it is: the left column takes exactly that width. */
/*  R25: checked right after the layout (a microtask), not on the next animation frame: a page in a background tab gets no frames,
 *  and the player could stay stuck (or not) by an old measure until something else repainted. */
function playerLaid({ width }) { root?.querySelector('.st-detail')?.style.setProperty('--st-pw', Math.round(width) + 'px'); queueMicrotask(stickCheck); }
/** In two columns the player stays in view while the page scrolls (beside the review and the final checks, so "Play from"
 *  never moves the page). It stays as long as its label, frame, play buttons and tools fit in the window; the note under them
 *  may go below the fold (it is read at the end of the page). Only a window too short for the frame and its buttons lets the
 *  player scroll with the page. */
/*  R27: judged against where it is stuck (under the top bar), not where it starts on the page: at 1280 x 800 the smallest frame
 *  with its buttons and tools runs 695px, 35px over the room measured from its starting place, so it let go and the left half of
 *  the screen went blank while you read the final checks. When it is taller than the room under the top bar it is pinned by its
 *  bottom instead (--st-stick-top): the frame, its play buttons and tools stay in view and only its label row slides under the
 *  top bar. Only a window too short for the frame and its buttons lets it scroll with the page. */
function stickCheck() {
  const p = root?.querySelector('.st-two [data-region="player"]'), pg = root?.querySelector('.st-detail');
  if (!p) { root?.classList.remove('st-unstick'); pg?.style.removeProperty('--st-stick-top'); return; }
  const vh = window.innerHeight || 800, topH = document.querySelector('.topbar')?.offsetHeight || 60;
  const sp4 = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sp-4')) || 16;
  const col = p.querySelector('.pl-col'), stage = p.querySelector('.pl-stage'), top0 = p.getBoundingClientRect().top;
  const need = col ? col.getBoundingClientRect().bottom - top0 : p.offsetHeight, frameAt = stage ? stage.getBoundingClientRect().top - top0 : 44;
  const stuck = topH + sp4, room = vh - 8;
  let pin = null, off = false;
  if (stuck + need > room) { pin = Math.floor(room - need); off = pin + frameAt < topH + 4; }
  root.classList.toggle('st-unstick', off);
  if (pin != null && !off) pg?.style.setProperty('--st-stick-top', pin + 'px'); else pg?.style.removeProperty('--st-stick-top');
}
function buildShell(hasTakes) {
  player?.destroy(); player = null; playerSig = ''; last = {};
  root.dataset.shape = hasTakes ? 'takes' : 'wait';
  root.innerHTML = hasTakes ? `<div class="page st-page st-detail">
      <div class="st-r-head" data-region="head" tabindex="-1"></div>
      <div class="st-r-facts" data-region="facts" tabindex="-1"></div>
      <div class="st-r-notice" data-region="notice" tabindex="-1"></div>
      <div class="st-r-takes st-takes" data-region="takes" tabindex="-1"></div>
      <div class="st-r-player st-player" data-region="player"></div>
      <div class="st-r-side st-side" data-slot="side"><div data-region="next" tabindex="-1"></div><div data-region="review" tabindex="-1"></div><div data-region="file" tabindex="-1"></div></div>
      <div class="st-r-lower st-lower" data-slot="lower"><div class="st-lower-l"><div data-region="stages" tabindex="-1"></div><div data-region="pkg" tabindex="-1"></div></div><div data-region="checks" tabindex="-1"></div></div>
      <div class="st-r-inspect st-inspect" data-region="inspect" tabindex="-1"></div>
      <p class="sr-only" role="status" aria-live="polite" data-live></p>
    </div>` : `<div class="page st-page"><div data-region="head" tabindex="-1"></div><div data-region="facts" tabindex="-1"></div><div data-region="wait" tabindex="-1"></div></div>`;
}
/* Keyboard order follows what you see. Two columns: the title, then the player on the left, then the column on the right
 * (the video's facts, takes, next action and review, the rest). Narrower pages and phones: the title, the player (it fills the
 * window, so it comes first), then, as on a computer, where the project stands (its status and facts) before the A/B/C take
 * cards (R21: on phones the status used to come after the take cards), then the next action and the rest. */
const ORDER = { wide: ['head', 'player', 'facts', 'takes', 'side', 'notice', 'lower', 'inspect'], narrow: ['head', 'player', 'facts', 'takes', 'side', 'notice', 'lower', 'inspect'] };
/* Two columns once the page itself is this wide (css/studio.css .st-two). The page's width, not the window's: at 1024 x 768
 * the sidebar leaves the page about 720px, and two columns keep the player, its Play button and the take cards in view. */
const TWO_COLUMNS = 700;
let narrowNow = null, ro = null;
const isNarrow = () => (root?.clientWidth || window.innerWidth || 0) < TWO_COLUMNS;
function orderMain() {
  const pg = root?.querySelector('.st-detail'); narrowNow = isNarrow(); root?.classList.toggle('st-two', !narrowNow); if (!pg) return;
  const key = narrowNow ? 'narrow' : 'wide'; if (pg.dataset.order === key) return; pg.dataset.order = key;
  const end = pg.querySelector(':scope > [data-live]');   // the page's own status line (never one inside the player)
  for (const k of ORDER[key]) { const n = pg.querySelector(`:scope > [data-region="${k}"], :scope > [data-slot="${k}"]`); if (n) pg.insertBefore(n, end); }
}
/** Say something to screen readers (the page's own status line). It is emptied after a few seconds, as the visible message is,
 *  so an old message ("Feedback saved...") never stays beside a newer one ("Feedback deleted.") (R20). */
let sayTimer = 0;
function say(msg) {
  const n = root?.querySelector('.st-detail > [data-live]') || root?.querySelector('[data-live]'); if (!n) return;
  n.textContent = ''; clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { n.textContent = msg; sayTimer = setTimeout(() => { if (n.textContent === msg) n.textContent = ''; }, FLASH_MS); }, 30);
}

/* ---- actions ---- */
/** Show a part of the page at once and put focus on its heading. An instant jump: a smooth scroll can be cut short when the
 *  page repaints during it (that left "See final checks" far from the checks on phones). */
function jumpTo(n, focusEl, block = 'start') {
  if (!n) return;
  n.scrollIntoView({ block, behavior: 'auto' });
  focusEl?.focus({ preventScroll: true });
  requestAnimationFrame(() => { if (!n.isConnected) return; const r = n.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight * 0.5) n.scrollIntoView({ block, behavior: 'auto' }); });
}
/** Focus a heading and bring it on screen. Repainting may already have focused it without scrolling (the form that had focus
 *  was replaced), and focusing it again would then not scroll: on phones that left the page far below the review. */
function focusSeen(n) {
  if (!n) return;
  n.focus({ preventScroll: true });
  const r = n.getBoundingClientRect();
  if (r.top < 56 || r.top > window.innerHeight - 140) jumpTo(n, n);
}
/** Focus a field or button and keep it clear of the top bar and, on phones, of the tab bar along the bottom (a plain focus
 *  or "nearest" scroll can leave it hidden under that bar). */
function focusClear(n) {
  if (!n) return;
  n.focus({ preventScroll: true });
  const bar = document.querySelector('.tabbar')?.getBoundingClientRect(), r = n.getBoundingClientRect();
  const bottom = bar && bar.height > 0 && bar.top < window.innerHeight ? bar.top - 12 : window.innerHeight - 12;
  if (r.top < 72 || r.bottom > bottom) n.scrollIntoView({ block: 'center', behavior: 'auto' });
}
function scrollToRegion(name) {
  const n = root.querySelector(`[data-anchor="${name}"]`) || root.querySelector(`[data-region="${name}"]`); if (!n) return;
  jumpTo(n, n.querySelector('[data-focus]') || n);
}
/** On narrower screens and phones the switcher is under the player: after picking a take, bring the frame and its play
 *  buttons into view if they are not (the focus stays on the take you picked). */
/* R23: the same test and the same instant jump as "Play from" (seekTo), which brings the player in on a phone. The take cards used
 * a smooth scroll measured against playerFit(), whose top is a page position, not a window one: on a 375px phone with the cards
 * under the player, tapping Take A switched the take and left the player off screen above. Checked again a frame later, as
 * jumpTo does, because the page repaints for the new take right after the jump. */
function playerOffScreen(p) {
  /* the tools row (Safe area, speed, Scenes) counts too on narrow pages, where the player is sized to fit it (R25) */
  const stage = p?.querySelector('.pl-stage'), tools = isNarrow() ? p?.querySelector('.pl-tools') : null, ctrls = tools && tools.offsetHeight ? tools : p?.querySelector('.pl-ctrls'); if (!stage || !ctrls) return false;
  const tb = document.querySelector('.topbar'), bar = document.querySelector('.tabbar');
  const top = (tb?.getBoundingClientRect().bottom || 0) + 4, barOn = bar && bar.offsetHeight > 0 && getComputedStyle(bar).display !== 'none';
  const bottom = (barOn ? bar.getBoundingClientRect().top : window.innerHeight) - 4;
  return stage.getBoundingClientRect().top < top || ctrls.getBoundingClientRect().bottom > bottom;
}
function playerInView() {
  const p = root.querySelector('[data-region="player"]'); if (!playerOffScreen(p)) return;
  p.scrollIntoView({ block: 'start', behavior: 'auto' });
  requestAnimationFrame(() => { if (p.isConnected && playerOffScreen(p)) p.scrollIntoView({ block: 'start', behavior: 'auto' }); });
}
function toPlayer() {
  const p = root.querySelector('[data-region="player"]'); if (!p) return;
  jumpTo(p, p.querySelector('.pl-stage'));
}
function selectTake(id, { focusTab = true, scroll = false } = {}) {
  const v = CTX.store.get().videos.find(x => x.id === S.vid); if (!v || !v.variants.some(x => x.id === id)) return;
  if (S.takeId !== id) { S.takeId = id; resetTakeState(); player?.setTake(id); }
  history.replaceState(null, '', `#/studio/${S.vid}?take=${id}`);
  paintDetail();
  if (scroll) toPlayer();
  else if (focusTab) { root.querySelector(`[data-k="tab-${id}"]`)?.focus({ preventScroll: true }); if (isNarrow()) playerInView(); }
  say(`Take ${v.variants.find(x => x.id === id).label} selected.`);
}
/** "Play from 0:12": move the player there and start playing (a press is what lets the browser speak). */
/*  The page moves only when the frame or its play buttons are not in view: beside the checks on a computer the player stays
 *  where it is (sticky), so you keep your place; on a phone it is brought in, whole, between the top bar and the tab bar. */
function seekTo(sec) {
  if (!player) return;
  const p = root.querySelector('[data-region="player"]'), off = player.state().outOfDate;
  player.seek(Number(sec) || 0);
  const playing = !off && player.play() !== false;
  const stage = p.querySelector('.pl-stage') || p;
  if (playerOffScreen(p)) p.scrollIntoView({ block: 'start', behavior: 'auto' });
  stage.focus({ preventScroll: true });
  say(playing ? `Playing from ${formatTime(sec)}. Press Space to pause.` : off ? `Player at ${formatTime(sec)}. This cut is being made again; it plays from there once it is made.` : `Player at ${formatTime(sec)}.`);
}
/** Show a take's check: that take first, then the check itself, focused and marked for a moment. */
function goFinding(takeId, fid) {
  if (takeId && S.takeId !== takeId) selectTake(takeId, { focusTab: false });
  history.replaceState(null, '', `#/studio/${S.vid}?take=${S.takeId}&finding=${fid}`);
  /* a check that passed, a note or one you dealt with is in the folded list: open it first */
  const t = curTake(CTX.store.get().videos.find(x => x.id === S.vid)), f = t?.findings.find(x => x.id === fid);
  if (f && (f.resolved || f.severity === SEVERITY.INFO) && !S.open.has('passed')) { S.open.add('passed'); paintDetail(); }
  const n = root.querySelector(`#f-${CSS.escape(fid)}`); if (!n) return;
  jumpTo(n, n, 'center'); n.classList.add('sel'); setTimeout(() => { if (CTX.query.finding !== fid) n.classList.remove('sel'); }, 2400);
}
function showClaim(id) {
  S.open.add('script'); paintDetail();
  const n = root.querySelector(`#cl-${CSS.escape(id)}`); if (!n) return;
  jumpTo(n, n, 'center'); n.classList.add('sel'); setTimeout(() => n.classList.remove('sel'), 2400);
}
function bind(path, value) {
  const [a, b] = path.split('.');
  if (a === 'fb') S.fb[b] = value;
  else if (a === 'rc' && S.rc) {
    if (b === 'scene') { const t = curTake(CTX.store.get().videos.find(x => x.id === S.vid)), sc = t?.scenes.find(x => x.id === value); S.rc.scene = value; S.rc.sceneText = S.rc.drafts[value] ?? sc?.text ?? ''; return; }
    if (b === 'sceneText' && !S.rc.scene) return;   // no scene chosen yet: there is no box to type in
    S.rc[b] = value; if (b === 'sceneText') S.rc.drafts[S.rc.scene] = value;
  } else if (a === 'fix' && S.fix) S.fix[b] = value;
}
/** A form error tied to its field: the message goes right under the field it is about, the field is marked invalid, described
 *  by the message, and gets focus (so a screen reader reads both, and the message is on screen with the field). R21: in the
 *  long Request changes form the message stayed by the button at the bottom while focus went to "What should change?" at the
 *  top, about 1,000 px away, out of view. With no field, the message stays by the button and is announced. */
function formError(form, msg, field) {
  const err = form.querySelector('[data-err]'); if (!err) return;
  err.textContent = msg;
  form.querySelectorAll('[aria-invalid="true"]').forEach(n => n.removeAttribute('aria-invalid'));
  const n = field && form.querySelector(field);
  if (n) {
    const at = n.closest('.field') || n; if (at.nextElementSibling !== err) at.after(err);
    const ids = (n.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (!ids.includes(err.id)) n.setAttribute('aria-describedby', [...ids, err.id].join(' '));
    n.setAttribute('aria-invalid', 'true'); focusClear(n);
    /* the message under the field must be in view too, not only the field */
    const r = err.getBoundingClientRect(), bar = document.querySelector('.tabbar')?.getBoundingClientRect(), bottom = bar && bar.height > 0 && bar.top < window.innerHeight ? bar.top - 8 : window.innerHeight - 8;
    if (r.bottom > bottom) window.scrollBy(0, r.bottom - bottom);
  } else say(msg);
}

/** The note under a scene-words box, as you type (the same words fitWords gives when the form is drawn). */
function liveFit(key, text) {
  const box = root?.querySelector(`[data-fit="${key}"]`); if (!box) return;
  const t = curTake(CTX.store.get().videos.find(x => x.id === S.vid)), sc = t?.scenes.find(x => x.id === box.dataset.scene); if (!t || !sc) return;
  const [k, m] = fitWords(text, t, sc, key);
  if (box.textContent !== m) box.textContent = m;
  if (box.dataset.level !== k) { box.className = `st-fit st-fit-${k}`; box.dataset.level = k; if (k !== 'ok') say(m); }
}
/** The note under Narration speed, as you type new scene words or pick a speed. */
function liveRate() {
  const n = root?.querySelector('[data-ratenote]'); if (!n || !S?.rc) return;
  const t = curTake(CTX.store.get().videos.find(x => x.id === S.vid)), m = t ? rateNote(t) : ''; if (m && n.textContent !== m) n.textContent = m;
}

/** Make the owner's changes. Returns the kinds changed and, in words, exactly what changed (kept with the request). */
function applyRequest(v, t) {
  const A = CTX.store.ACTIONS, r = S.rc, kinds = [], what = [];
  const old = { voice: t.voice.name, rate: t.voice.rate };
  /* every scene whose words you changed, in one press (store.js makes them one new version) */
  const done = rcScenes(t).filter(x => x.text.trim() && x.text.trim() !== x.sc.text && A.editScene(v.id, t.id, x.sc.id, x.text.trim())).map(x => String(x.n));
  if (done.length) { kinds.push('scene'); what.push(`the words of ${done.length === 1 ? 'scene' : 'scenes'} ${list(done)}`); }
  if (r.voice !== old.voice || Number(r.rate) !== old.rate) { if (A.setTakeVoice(v.id, t.id, { provider: 'browser', name: r.voice, rate: Number(r.rate) })) { kinds.push('voice'); what.push(`the voice (${r.voice || 'this device\'s default'}, ${Number(r.rate)}× speed)`); } }
  if (r.pWord.trim() && r.pSay.trim()) { if (A.addPronunciation(v.id, t.id, r.pWord.trim(), r.pSay.trim())) { kinds.push('pronunciation'); what.push(`how to say “${r.pWord.trim()}” (as “${r.pSay.trim()}”)`); } }
  const meta = {}; if (r.title.trim() && r.title.trim() !== t.title) meta.title = r.title.trim(); if (r.description !== t.description) meta.description = r.description;
  if (r.thumb.trim() !== t.thumbnail.text) meta.thumbnail = { text: r.thumb.trim() };
  if (Object.keys(meta).length && A.setTakeMeta(v.id, t.id, meta)) { kinds.push('metadata'); what.push(...[meta.title != null && 'the title', meta.description != null && 'the description', meta.thumbnail && `the cover text (changed to “${meta.thumbnail.text}”)`].filter(Boolean)); }
  return { kinds, what };
}

/* =====================================================================================================================
 * WAVE 7: THE VIDEO FILE (docs/WAVE7-BRIEF.md section 1; builder B)
 * The "Video file" card sits right after the Review card (on narrow pages too: after Review, before Steps). Any take whose cut
 * plays can be made into a file; approval is not needed (an unapproved take's file is a draft). Every file fact is export.js's:
 * fileState (is the take's file up to date), fileWords (its words), framePlan (frames and length), fileName, sizeEstimate,
 * audioFit; Studio only arranges them. The file itself is made on this device (export.js makeFile), shown in a dialog that plays
 * the FILE (never the live player), and saved with a real <a download>. Tubeline keeps only the note store.ACTIONS.markFileMade
 * writes. R62: the file stays in this page's memory for the whole page session (export.js holdFile / heldFile, the one judge of
 * whether it is still here): leaving Studio and coming back still offers Watch and Save. It goes when he makes a new file of that
 * take, or the page is closed or reloaded; the card and the ready dialog say so.
 * The practice voice (this device's own voice) can never go into a file, and the card always says so. Nothing is uploaded.
 * Opening the page changes nothing: only Make, Save, Stop and the sound choice (R61: kept with the take, store.ACTIONS
 * setTakeSound, when he picks it or records or chooses an audio file) do anything.
 * ===================================================================================================================== */
const exf = (name) => (typeof EX[name] === 'function' ? EX[name] : null);
const EXS = () => EX.EXPORT || { width: 1080, height: 1920, fps: 30, maxSec: 180 };
const exClock = (sec) => exf('clock')?.(sec) ?? (() => { const s = Math.round(Number(sec) || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; })();
const exMB = (bytes) => exf('megabytes')?.(bytes) ?? `${((Number(bytes) || 0) / 1e6).toFixed(1)} MB`;
const SOUND_OPTS = [['none', 'No voice: pictures and captions only'], ['voice', 'My own voice, recorded here'], ['file', 'An audio file I made']];
const SOUND_FACT = { none: 'None: pictures and captions only', voice: 'Your voice', file: 'Your audio file' };
/* R61: Tubeline sees only that Save was pressed: a download can be blocked or cancelled, and the page is not told */
/** R62: how long making takes, said honestly before it starts: it depends on the device (a busy computer took 1.5 to 2 minutes for
 *  a 0:49 Short, where an idle one took about 30 seconds). Once the pictures are being drawn, the live "About N seconds left
 *  (estimate)" is measured from this device's own speed. */
const MAKE_TIME = 'How long it takes depends on this device: from about half a minute to a few minutes (estimate)';
/* R63: names the button actually on screen ("Save the older file" for an out-of-date file still in this page) */
const saveSeen = (btn = 'Save to this computer') => `Your browser decides where it goes (usually your Downloads folder). Tubeline sees only that you pressed Save, not whether the file was saved: if you can't find it, press ${btn} again.`;
const PRACTICE_VOICE = 'The practice voice you hear in the player is this device\'s own voice. Browsers don\'t let any page record it, so it can\'t go into the file.';
/** R62: the take's made file while this page holds it (export.js heldFile: the one judge, the same for every screen), or null.
 *  { vid, takeId, label, version, url, name, bytes, sec, frames, sound, soundLabel, noTrack, noted, at }. */
const heldOf = (t) => { try { return exf('heldFile')?.(t) || null; } catch { return null; } };
/** R64 (the owner's rule, 11 Dec 2026): export.js canSaveFile, THE judge of whether Save to this computer exists: never in the demo
 *  (and never for a file made from demo data). When export.js is not there, no Save is offered in the demo either. */
const canSaveNow = (doc, t) => { const f = exf('canSaveFile'); try { return f ? !!f(doc, t) : !(doc?.mode === 'demo' || t?.file?.demo === true); } catch { return false; } };
const DEMO_WORDS = () => EX.DEMO_FILE_WORDS || { watch: 'This is the demo, so the file is for watching only and is not saved to your computer.', card: 'In your own workspace, Save to this computer is here.', elsewhere: 'In your own workspace, Save to this computer is on Studio\'s Video file card.' };
/** A file made on this page whose note could not be written (store.ACTIONS.markFileMade refused): offered in its ready dialog only,
 *  since no screen can say which note it belongs to. */
let LOOSE = null;
function dropLoose() { if (LOOSE?.url) { try { URL.revokeObjectURL(LOOSE.url); } catch { /* already gone */ } } LOOSE = null; }
/** The file being made now (one at a time): { ac, d, vid, takeId, ... } */
let MK = null;
/** Can this browser make video files (export.js canExport, asked once per page load)? null while it is being asked. */
let CAN = null, canAsked = false;
function canNow() {
  if (!canAsked) {
    canAsked = true;
    Promise.resolve().then(() => exf('canExport')?.() ?? { ok: false, why: 'The video file maker could not be loaded. Reload the page.' })
      .catch(() => ({ ok: false, why: "This browser can't make video files. Use Chrome on your Mac." }))
      .then((r) => { CAN = r || { ok: false, why: "This browser can't make video files. Use Chrome on your Mac." }; if (root?.isConnected && S) paintDetail(); });
  }
  return CAN;
}
/** His recordings and chosen audio file for a take, as voiceover.js voiceSummary says them (read from this browser only; reading
 *  changes nothing). null while being read. { clips, way, hasVoice, file, fit, defaultSound, ai, counts, choice(kind), key(kind),
 *  notes(kind), label(kind) } */
const SUMS = new Map();
const AI_WORDS = { yes: 'Yes', no: 'No', unsure: 'Not sure' };
function sumOf(v, t) {
  const k = v.id + ':' + t.id + ':' + t.version;
  if (!SUMS.has(k)) {
    SUMS.set(k, null);
    voReady.then(() => (typeof VO.voiceSummary === 'function' ? VO.voiceSummary(v, t) : null))
      .then((x) => x || noSum(), (e) => { console.warn('Studio: the recordings could not be read', e); return noSum(); })
      .then((x) => { SUMS.set(k, x); if (root?.isConnected && S?.vid === v.id) paintDetail(); });
  }
  return SUMS.get(k);
}
/** When voiceover.js is missing: nothing recorded, "No voice" works. */
const noSum = () => ({ clips: [], way: '', hasVoice: false, file: null, fit: null, defaultSound: 'none', ai: null, counts: { scene: 0, whole: 0, file: 0 },
  choice: (kind) => ({ kind }), key: (kind) => (kind === 'none' ? '' : undefined), notes: () => [], label: (kind) => SOUND_FACT[kind] || SOUND_FACT.none });
const forgetSums = (v, t) => { for (const k of [...SUMS.keys()]) if (k.startsWith(v.id + ':' + t.id + ':')) SUMS.delete(k); };
/** The sound choice on the card: the one he picked, kept with the take (take.sound, store.ACTIONS setTakeSound; R61: a reload keeps
 *  it, and every screen judges the file against it); while his pick is being saved, that pick; else voiceSummary's default ("My own
 *  voice" when this take has a recording chosen, else "No voice"), shown only and never saved by showing it. Never a choice that
 *  needs the microphone by itself. */
function soundChoice(v, t, sum) {
  const picked = S?.sound?.[t.id];
  if (picked && SOUND_OPTS.some(o => o[0] === picked)) return picked;
  if (t.sound && SOUND_OPTS.some(o => o[0] === t.sound.kind)) return t.sound.kind;
  /* join: while his recordings are read again (after the recorder closes, or a new version) keep the choice shown last, so the
   * group does not flick to "No voice" and back (that also dropped focus from Record my voice) */
  if (!sum && SHOWN.has(t.id)) return SHOWN.get(t.id);
  const k = sum?.defaultSound === 'voice' ? 'voice' : 'none';
  if (sum) SHOWN.set(t.id, k);
  return k;
}
const SHOWN = new Map();
/** R61: keep his sound choice with the take (store.ACTIONS setTakeSound), with the fingerprint of that sound as his recordings are
 *  now (voiceover.js voiceSummary key, read fresh from this browser). Called only from what he pressed: a sound choice, or the
 *  recorder or audio-file chooser closing. Painting never calls it. Returns '' or the plain reason. */
const KEEP_SEQ = new Map();
async function keepSound(vid, takeId, kind, tries = 0) {
  const seq = tries ? KEEP_SEQ.get(takeId) : (KEEP_SEQ.get(takeId) || 0) + 1; KEEP_SEQ.set(takeId, seq);
  const v0 = CTX.store.get().videos.find(x => x.id === vid), t0 = v0?.variants.find(x => x.id === takeId); if (!t0) return 'That take was not found.';
  let key = '';
  if (kind !== 'none') {
    await voReady;
    let sum = null; try { sum = typeof VO.voiceSummary === 'function' ? await VO.voiceSummary(v0, t0) : null; } catch { sum = null; }
    if (!sum) return 'Your recordings on this device could not be read.';
    const ready = kind === 'file' ? !!sum.file : !!sum.hasVoice;
    if (ready) {
      try { key = sum.key(kind) || ''; } catch { key = ''; }
      if (!key) return 'Your recordings on this device could not be read.';
    } else {
      /* Nothing of this sound is kept any more (he deleted it in the recorder or chooser) and it was already his choice, the very
       * sound his file was made with: the choice stays as it was, as Settings > Delete all recordings leaves it. The file did not
       * change, so it still matches. */
      const t1 = CTX.store.get().videos.find(x => x.id === vid)?.variants.find(x => x.id === takeId);
      if (t1?.sound?.kind === kind && t1.file && t1.file.sound === kind && t1.sound.key === (t1.file.soundKey || '')) return '';
      /* R62: picked, but nothing recorded or chosen yet: kept with an empty key, so export.js fileState does not judge the file on
       * it (Make could not make a different file yet); the card says to record or choose first */
      key = '';
    }
  }
  if (KEEP_SEQ.get(takeId) !== seq) return '';   // he picked again meanwhile: that pick is the one kept
  const v = CTX.store.get().videos.find(x => x.id === vid), t = v?.variants.find(x => x.id === takeId); if (!t) return 'That take was not found.';
  if (t.version !== t0.version && kind !== 'none' && tries < 3) return keepSound(vid, takeId, kind, tries + 1);   // a new version came while reading: read again for its length
  return CTX.store.ACTIONS.setTakeSound(vid, takeId, kind, key);
}
/** THE judge of the take's file (export.js fileState) with the take alone, exactly as Publishing, Overview, RICHARD and the engine
 *  ask it (R61: the sound he chose is kept with the take, so no screen has a sound key of its own). */
function fileStateOf(v, t) {
  const f = exf('fileState'); if (!f) return { state: t?.file ? 'current' : 'none', why: '', rec: t?.file || null, sameVersion: true };
  return f(t);
}
const fileWordsOf = (fs, t, doc) => exf('fileWords')?.(fs, t, doc) || { line: fs.state === 'none' ? 'No video file made yet.' : '', short: fs.state === 'none' ? 'No file yet' : fs.state === 'old' ? 'File out of date' : 'File made', kind: fs.state === 'old' ? 'warn' : fs.state === 'none' ? 'idle' : 'ok' };
/** Why Make cannot go now ('' when it can). Each reason is said under the button, which stays focusable (aria-disabled). */
function makeRefusal(v, t, s, plan, kind, sum) {
  if (!playable(t) || !plan) {
    if (s.failed) return `This take's cut stopped at ${STAGE_WORDS[s.failed]}. Retry that step first.`;
    return `This take's cut is being made${t.version > 1 && everMade(t) ? ' again' : ''}. The file can be made once it plays.`;
  }
  if (plan.sec > (EXS().maxSec || 180)) return 'Over 3 minutes: YouTube would not count it as a Short. Shorten the take first.';
  const can = canNow();
  if (!can) return 'Checking whether this browser can make video files.';
  if (!can.ok) return can.why || "This browser can't make video files. Use Chrome on your Mac.";
  if (MK) return 'A video file is being made.';
  if (kind !== 'none' && !sum) return 'Reading your recordings on this device.';
  if (kind === 'voice' && !sum.hasVoice) return 'Record your voice first (Record my voice), or pick another sound.';
  if (kind === 'file' && !sum.file) return 'Choose an audio file first, or pick another sound.';
  return '';
}
const noteP = (n) => html`<p class="small${n.kind === 'warn' ? ' st-apnote' : ''}">${n.text}</p>`;
/** Under "My own voice": what is recorded and how it fits the scenes (voiceover.js voiceNotes, from export.js placeSound), said
 *  before he makes the file. */
function voiceUnder(t, sum) {
  if (!sum) return html`<p class="xs faint">Reading your recordings on this device…</p>`;
  if (!sum.hasVoice) return html`<p class="small">${sum.counts.scene || sum.counts.whole ? 'None of your recordings of this take is chosen.' : 'No recording of this take yet.'} The recorder asks for the microphone only when you press Record in it.</p>`;
  const n = sum.way === 'scene' ? new Set(sum.clips.filter(c => c.mode === 'scene' && c.chosen && t.scenes.some(x => x.id === c.sceneId)).map(c => c.sceneId)).size : 0;
  const head = sum.way === 'whole' ? `${sum.label('voice')}.` : `${sum.label('voice')}: ${n} of ${plural(t.scenes.length, 'scene', 'scenes')}.`;
  return html`<div class="ex-sum"><p class="small">${head}</p>${R((sum.notes('voice') || []).map(noteP).join(''))}<p class="xs faint">Captions follow the planned timing. Use them as your prompt to stay in time.</p></div>`;
}
/** Under "An audio file I made": the file he chose, how its length fits (export.js audioFit) and his own answer about it.
 *  R63: the question "Is this an AI voice?" is answered right here too (Yes / No / Not sure, none picked until he picks), kept
 *  with the audio file as the chooser keeps it (voiceover.js setFileAi) and, when the video file was made with this audio file,
 *  on the file's note (store.ACTIONS.setFileSoundAi), so Publishing's notes follow. Tubeline never answers it for him. */
function audioUnder(sum, t) {
  if (!sum) return html`<p class="xs faint">Reading your audio file on this device…</p>`;
  const f = sum.file; if (!f) return '';
  const ai = AI_WORDS[f.ai] ? f.ai : '', id = t?.id || 'x';
  const opt = ([k, w]) => html`<label class="vo-radio" for="ex-ai-${k}"><input type="radio" name="ex-ai-${id}" id="ex-ai-${k}" value="${k}" data-exai data-k="ex-ai-${k}"${R(ai === k ? ' checked' : '')}><span>${w}</span></label>`;
  return html`<div class="ex-sum"><p class="small">Chosen: <strong>${f.name || 'your audio file'}</strong>, ${exClock(f.sec)}.</p>${R((sum.notes('file') || []).map(noteP).join(''))}
    <fieldset class="ex-ai" data-k="ex-ai" aria-describedby="ex-ai-n"><legend class="small">Is this an AI voice?</legend>
      <div class="ex-ai-opts">${R([['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(opt).join(''))}</div>
      <p class="xs faint" id="ex-ai-n">${ai ? 'Your answer is kept with this audio file. It changes only which notes Publishing shows.' : 'Not answered yet. Your answer changes only which notes Publishing shows; Tubeline never answers it for you.'}</p></fieldset></div>`;
}
/** The card: the state line, what the file will be, the sound (one choice), then Make. One primary action per state: Make until a
 *  file of this take is on hand (R61: on a draft too: it is the card's one decision), Save to this computer while this visit's file
 *  matches the take. A take whose cut does not play shows only why, with the step to retry (R61: no sound choice it can't use). */
function fileHtml(doc, v, t) {
  const s = takeState(t, v), plan = exf('framePlan')?.(t) || null, sum = sumOf(v, t), kind = soundChoice(v, t, sum);
  const fs = fileStateOf(v, t), fw = fileWordsOf(fs, t, doc), approved = v.approvedVariantId === t.id;
  const mine = heldOf(t);   // R62: still in this page (export.js heldFile), current or older
  const why = makeRefusal(v, t, s, plan, kind, sum), again = !!fs.rec || !!mine;
  const plays = playable(t) && !!plan, off = !!why, label = again ? 'Make it again' : 'Make the video file';
  /* R64 (the owner's rule): no Save anywhere in the demo (export.js canSaveFile, through fileWords' canSave): Watch takes its place */
  const canSave = fw.canSave !== false && canSaveNow(doc, t);
  const primaryMake = mine ? fs.state === 'old' : fs.state !== 'current' || !fs.rec?.savedAt;
  const savePrimary = !!mine && !primaryMake;
  /* the state line: export.js fileWords (one sentence for every screen). R61: no "File made" chip beside "File made ..." (it said it
   * twice, in the success colour, also for a file that was never saved); a file made but not saved and no longer in this page reads
   * as not on this computer (a plain "Not saved" mark, from fileWords' `saved`), not as success. */
  const unsaved = canSave && fs.state === 'current' && !mine && !fw.saved;
  const keep = !mine && fs.rec && fs.state === 'current' && fw.keep ? ' ' + fw.keep : '';
  const stateLine = html`<p class="small ex-state ex-${unsaved ? 'idle' : fw.kind}" data-k="ex-state">${R(unsaved ? chip('Not saved', 'idle') : '')}<span>${fw.line}${keep}</span></p>`;
  const head = html`<div class="st-card-h"><h3 id="ex-h" tabindex="-1" data-focus>Video file</h3><span class="xs faint">Take ${t.label} · version ${t.version}</span></div>`;
  const makeBtn = (primary) => html`<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}${off ? ' is-off' : ''}" data-exmake data-k="ex-make" aria-describedby="ex-make-why"${R(off ? ' aria-disabled="true"' : '')}>${label}</button>`;
  /* R61: after Save, say what Tubeline can and can't know (it sees the press, not where the browser put the file, or whether it did) */
  /* R62: the file is still in this page: Save and Watch, with how long Tubeline keeps it. An out-of-date file still held is offered
   * as the older file (export.js fileWords `older`), never as the take's file. */
  const older = mine && fs.state === 'old';
  const pressed = canSave && mine && fs.rec?.savedAt ? html`<p class="xs faint" data-k="ex-saved">${saveSeen(older ? 'Save the older file' : 'Save to this computer')}</p>` : '';
  const holdP = mine ? html`<p class="small${older ? '' : ' ex-hold'}" data-k="ex-hold">${older ? fw.older : fw.hold}</p>` : '';
  const facts = mine ? html`<div class="ex-file${older ? ' ex-older' : ''}" data-k="ex-file">${R(older ? html`<p class="st-lab" data-k="ex-older-h">The older file</p>` : '')}${R(factsDl(v, mine, 'ex-c'))}${R(holdP)}
    <div class="ex-btns">${R(canSave ? html`<a class="btn ${savePrimary ? 'btn-primary' : 'btn-ghost'}" href="${mine.url}" download="${mine.name}" data-exsave data-k="ex-save">${older ? 'Save the older file' : 'Save to this computer'}</a>` : '')}<button type="button" class="btn ${!canSave && savePrimary ? 'btn-primary' : 'btn-ghost'}" data-exwatch data-k="ex-watch">${older ? 'Watch the older file' : 'Watch the file'}</button></div>${R(pressed)}</div>` : '';
  /* R61: the cut does not play (being made, or stopped at a step): the reason and the step to retry, nothing he can't use yet */
  if (!plays) {
    const retry = s.failed ? html`<button type="button" class="btn btn-ghost" data-retry="${s.failed}" data-k="ex-retry">Retry ${lc(STAGE_WORDS[s.failed] || 'that step')}</button>` : '';
    return html`<section class="st-card ex-card ex-card-wait" aria-labelledby="ex-h" data-anchor="file" data-k="ex-card">${R(head)}
      ${R(fs.state === 'none' ? '' : stateLine)}
      ${R(facts)}
      <p class="small ex-wait" id="ex-make-why" data-k="ex-wait">${why}</p>
      <div class="ex-btns">${R(retry)}${R(makeBtn(false))}</div>
    </section>`;
  }
  /* R61: the file's sound is no longer kept in this browser (deleted in Settings or in the recorder): the file still matches what he
   * chose, but making it again needs that sound again. Said from what is read on this device; nothing changes by showing it. */
  const goneSound = fs.state === 'current' && fs.rec && sum && kind === fs.rec.sound && (fs.rec.sound === 'file' ? !sum.file : fs.rec.sound === 'voice' ? !sum.hasVoice : false);
  const notes = [goneSound ? (fs.rec.sound === 'file' ? 'This file was made with your audio file. That audio file is no longer kept in this browser, so to make the file again, choose it again.' : 'This file was made with your own voice. Those recordings are no longer kept in this browser, so to make the file again, record your voice again.') : '',
    !approved ? 'This take is not approved yet. You can make a file to watch; Publishing uses only the approved take.' : ''].filter(Boolean);
  /* R62: a sound he picked that is not complete yet: the file he has still matches (export.js fileWords' own sentence) */
  const pendingP = fw.pending ? html`<p class="small" data-k="ex-pending">${fw.pending}</p>` : '';
  /* R62: open final checks are said beside Make, about a file he makes now (never beside an out-of-date line, which it would
   * contradict) */
  const blocksP = s.blocks ? html`<p class="small" data-k="ex-blocks">${plural(s.blocks, 'final check needs', 'final checks need')} you. A file you make now shows the take as it is now, before you deal with ${s.blocks === 1 ? 'it' : 'them'}.</p>` : '';
  /* the size estimate only while no file of this take tells the real size (R61: "About 50 MB (estimate)" beside "31.4 MB" confused) */
  const known = fs.state === 'current' || (mine && fs.state === 'none');
  const est = known ? '' : exf('sizeEstimate')?.(plan.sec)?.words || '';
  const willBe = html`<p class="small" data-k="ex-will">A vertical MP4 video file, 1080 x 1920, 30 frames a second, ${exClock(plan.sec)} long (the planned length of its ${plural(plan.scenes.length, 'scene', 'scenes')}), with the captions drawn into the picture.${est ? ' ' + cap(est) + '.' : ''}</p>`;
  const opt = ([k, w]) => html`<label class="ex-opt" for="ex-sound-${k}"><input type="radio" name="ex-sound-${t.id}" id="ex-sound-${k}" value="${k}" data-exsound data-k="ex-sound-${k}"${R(kind === k ? ' checked' : '')}><span>${w}</span></label>`;
  const under = kind === 'voice' ? html`<div class="ex-under" data-k="ex-under-voice">${R(voiceUnder(t, sum))}<div><button type="button" class="btn btn-ghost btn-sm" data-exrecord data-k="ex-record">Record my voice</button></div></div>`
    : kind === 'file' ? html`<div class="ex-under" data-k="ex-under-file"><p class="xs faint">For example a voice you made yourself with ElevenLabs: download it there and choose it here. Tubeline doesn't contact ElevenLabs.</p>${R(audioUnder(sum, t))}<div><button type="button" class="btn btn-ghost btn-sm" data-exchoose data-k="ex-choose">${sum?.file ? 'Choose another audio file' : 'Choose an audio file'}</button></div></div>` : '';
  /* Before you post (section 5), on the card too once a file of this take exists: every Checked / Not confirmed fact, closed */
  const before = fs.rec || mine ? html`<details class="ex-more" data-k="ex-before" data-open="exbefore" ${R(S.open?.has('exbefore') ? 'open' : '')}><summary data-k="ex-before-sum">Before you post: what YouTube and TikTok say (Checked or Not confirmed)</summary>${R(beforePostHtml({ id: 'ex-bpc', heading: false }))}</details>` : '';
  return html`<section class="st-card ex-card" aria-labelledby="ex-h" data-anchor="file" data-k="ex-card">${R(head)}
    ${R(stateLine)}
    ${R(pendingP)}
    ${R(notes.map(n => html`<p class="small st-apnote">${n}</p>`).join(''))}
    ${R(facts)}
    ${R(willBe)}
    <fieldset class="ex-sound" aria-describedby="ex-practice"><legend class="st-lab">Sound in the file</legend>
      <div class="ex-opts">${R(SOUND_OPTS.map(opt).join(''))}</div>
      ${R(under)}
    </fieldset>
    <p class="small ex-practice" id="ex-practice">${PRACTICE_VOICE}</p>
    <div class="ex-make">${R(makeBtn(primaryMake))}
      <p class="small ${off ? (S.exTry === t.id ? 'st-refused' : 'faint') : 'faint'}" id="ex-make-why">${why || `Made on this device; nothing is uploaded. ${MAKE_TIME}.`}</p>${R(blocksP)}</div>
    <ul class="ex-aside xs faint"><li>The file keeps each scene's planned length. The practice voice can run longer than that in the player.</li>
      <li>Your device's Reduce motion setting changes Tubeline's screens, not the file: viewers see the camera moves.</li></ul>
    ${R(before)}
  </section>`;
}
/** R61: what the Approve block and the approval dialog say about the take's video file, from the one judge (export.js fileState):
 *  a file that already matches this version is not asked for again. */
function approveFileWords(v, t, where) {
  let fs = null; try { fs = fileStateOf(v, t); } catch { fs = null; }
  /* R62: from the same export.js fileState and fileWords as the card: a file that matches but is neither in this page nor saved is
   * not "already made" for him (he has no file), so it says so */
  if (fs?.state === 'current') {
    const fw = fileWordsOf(fs, t, CTX.store.get());
    /* R64: in the demo the file is for watching only (export.js canSaveFile): nothing here asks him to save it */
    if (fw.canSave === false || !canSaveNow(CTX.store.get(), t)) return fw.held
      ? `This take's video file is made and matches this version: watch it under Video file ${where}. ${DEMO_WORDS().watch}`
      : `This take's video file was made and matches this version, and this page no longer has it: make it again under Video file ${where} to watch it. ${DEMO_WORDS().watch}`;
    if (fw.held) return `This take's video file is made and matches this version. ${fw.saved ? 'You pressed Save to this computer for it' : 'It is not saved yet: press Save to this computer'} under Video file ${where}. ${EX.HOLD_WORDS || 'Tubeline keeps it only until this page is closed or reloaded'}.`;
    if (fw.saved) return `This take's video file was made and matches this version; you pressed Save to this computer for it (Video file ${where}).`;
    return `This take's video file was made and matches this version, but it was not saved and this page no longer has it: once approved, make it again under Video file ${where}.`;
  }
  if (fs?.state === 'old') return `This take's video file is out of date: once approved, make it again under Video file ${where}.`;
  return `Once approved, make the video file under Video file ${where}.`;
}
/** The facts of a file made on this visit, read from the file and its plan. */
function factsDl(v, f, id) {
  /* R63: the Sound and Made from facts come from export.js fileSoundWords and madeFromWords, the same functions Publishing uses:
   * "approved" only when the approved version is this file's version (approval belongs to a version) */
  const t = v.variants.find(x => x.id === f.takeId) || null;
  const sound = exf('fileSoundWords')?.(f) || (f.noTrack ? 'No sound track at all' : f.soundLabel || SOUND_FACT[f.sound] || SOUND_FACT.none);
  const from = exf('madeFromWords')?.(v, t, f) || `Take ${f.label}, version ${f.version}`;
  const rows = [['File name', f.name], ['Size', exMB(f.bytes)], ['Length', exClock(f.sec)], ['Picture', '1080 x 1920, vertical, 30 frames a second'],
    ['Sound', sound], ['Made from', from]];
  return html`<dl class="ex-facts" data-k="${id}-facts">${rows.map(([k, x]) => R(html`<div><dt>${k}</dt><dd${R(k === 'File name' ? ' class="ex-name"' : '')}>${x}</dd></div>`))}</dl>`;
}
/* ---- Before you post (section 5): each sentence with its Checked / Not confirmed label (money.js statusFor, as on Plan) ----
 * R61: every NOT CONFIRMED item of the brief's section 5 is listed (not only the AI voice one), and every label carries the day the
 * pages were read ("Checked on YouTube's and TikTok's own pages, read 11 Dec 2026"; "Not confirmed: ... Read 11 Dec 2026."), as
 * Plan > Money route and Publishing say it. An item with no first-party page to point at (nothing says it) has no source link. */
const BEFORE_POST = [
  { text: 'This file is a vertical video for YouTube Shorts and TikTok, well inside both sites\' limits.', status: 'checked', sources: ['yt-shorts-length', 'yt-upload-size', 'tt-studio-web', 'tt-api-media'] },
  { text: 'Whether YouTube wants exactly 1080 x 1920 (9:16) for a Short.', status: 'unconfirmed', why: 'YouTube\'s page says only “square or vertical”. Tubeline uses 1080 x 1920, the usual size.', sources: ['yt-shorts-length'] },
  { text: 'Whether TikTok recommends 1080 x 1920.', status: 'unconfirmed', why: 'Only other sites\' guides say so; Tubeline found no TikTok page that does.', sources: [] },
  { text: 'Whether TikTok\'s own upload limits differ from the ones checked above.', status: 'unconfirmed', why: 'TikTok\'s help page on upload limits could not be read (the page is drawn by JavaScript), and limits for the phone app quoted by other sites are not confirmed either.', sources: ['tt-upload-help'] },
  { text: 'Whether YouTube and TikTok accept a file with no sound track.', status: 'unconfirmed', why: 'Neither site says. Tubeline adds a sound track to every file when this browser can (silent with No voice).', sources: [] },
  { text: 'Drawn pictures like these need no AI label on either site.', status: 'checked', sources: ['yt-ai', 'tt-integrity'] },
  { text: 'If you add a realistic AI voice, or one that sounds like a real person, answer Yes to YouTube\'s altered or synthetic content question and turn on TikTok\'s AI-generated label.', status: 'checked', sources: ['yt-ai', 'tt-integrity'] },
  { text: 'Whether a voice that is clearly not a real person needs either.', status: 'unconfirmed', why: 'YouTube\'s page asks only about content that seems realistic, and TikTok\'s help page on AI labels could not be read.', sources: ['yt-ai', 'tt-ai-label'] }
];
const OWN_SITE = { YouTube: 'YouTube\'s', TikTok: 'TikTok\'s' };
function labelOf(item) {
  try { const r = MONEY.statusFor?.(item); if (r) return r; } catch { /* the plain label below */ }
  return { label: item.status === 'checked' ? 'Checked' : 'Not confirmed', readWords: 'read 11 Dec 2026', stale: false, staleWords: '', sources: [] };
}
/** "YouTube's own help page" | "YouTube's and TikTok's own pages": whose pages a Checked label rests on. */
function ownPagesOf(srcs) {
  const pubs = [...new Set(srcs.map(x => x.publisher).filter(Boolean))];
  if (pubs.length === 1) return `${OWN_SITE[pubs[0]] || pubs[0] + '\'s'} own ${new Set(srcs.map(x => x.kind)).size === 1 ? srcs[0].kind || 'page' : 'pages'}`;
  return pubs.length ? `${pubs.map(p => OWN_SITE[p] || p + '\'s').join(' and ')} own pages` : 'the sites\' own pages';
}
function beforePostHtml({ id = 'ex-bp', heading = true } = {}) {
  const srcs = (st) => (st.sources || []).length ? html` <span class="xs faint ex-src">${st.sources.length > 1 ? 'Sources' : 'Source'}: ${R(st.sources.map(s => html`<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title || s.publisher}<span class="sr-only"> (opens in a new tab)</span></a>`).join('; '))}</span>` : '';
  const one = (it) => { const st = labelOf(it), ok = st.label === 'Checked', stale = st.stale ? html` <span class="ex-stale">${st.staleWords}</span>` : '';
    const read = st.readWords || 'read 11 Dec 2026';
    return html`<li class="ex-bp ${ok ? 'ex-bp-ok' : 'ex-bp-nc'}"><span class="ex-lab" aria-hidden="true">${R(ok ? ICONS.check : '?')}</span><span>${R(ok
      ? html`${it.text.replace(/\.$/, '')} <span class="ex-chk">(<strong>Checked</strong> on ${ownPagesOf(st.sources || [])}, ${read})</span>.`
      : html`<strong>Not confirmed:</strong> ${lc(it.text)} <span class="faint">${it.why} ${cap(read)}.</span>`)}${R(stale)}${R(srcs(st))}</span></li>`; };
  return html`<section class="ex-before" aria-labelledby="${id}-h">${R(heading ? html`<h3 class="small" id="${id}-h">Before you post</h3>` : html`<h3 class="sr-only" id="${id}-h">Before you post</h3>`)}<ul class="ex-bps">${R(BEFORE_POST.map(one).join(''))}</ul>
    <p class="xs faint">Tubeline adds no Content Credentials data to the file, so neither site labels it automatically from the file.</p></section>`;
}
/* ---- making it: a dialog with Stop, then "Your video file is ready" ---- */
const PHASE_SHARE = { start: [0, 0], fonts: [0, 0.02], frames: [0.02, 0.92], sound: [0.92, 0.97], mux: [0.97, 1], done: [1, 1] };
const nfmt = (n) => Number(n || 0).toLocaleString('en-US');
const looksTechnical = (m) => /codec|encoder|decoder|mux|bitrate|webcodecs|\bapi\b|blob|h\.?264|aac|undefined|null|typeerror|referenceerror|placeholder|wave 7/i.test(String(m || ''));
function plainFailure(e) {
  const m = String(e?.message || '').trim();
  if (/memory/i.test(m) || e?.name === 'QuotaExceededError') return 'this device ran out of memory. Close other tabs and try again';
  if (/not built yet/i.test(m)) return 'the video file maker is not ready on this page yet';
  if (!m || looksTechnical(m)) return 'something went wrong while drawing the pictures or putting the file together';
  return m.replace(/[.\s]+$/, '').replace(/^\w/, c => c.toLowerCase());
}
/** Start making Take t's file (the Make button). One at a time; the dialog is the only way to stop it. */
function startMaking(vid, takeId) {
  if (MK) { MK.d?.querySelector('h2')?.focus(); return; }
  const doc = CTX.store.get(), v = doc.videos.find(x => x.id === vid), t = v?.variants.find(x => x.id === takeId); if (!v || !t) return;
  const sum = sumOf(v, t), kind = soundChoice(v, t, sum), plan = exf('framePlan')?.(t) || null;
  const why = makeRefusal(v, t, takeState(t, v), plan, kind, sum);
  if (why) { S.exTry = t.id; last.file = ''; paintDetail(); root.querySelector('[data-k="ex-make"]')?.focus({ preventScroll: true }); say(why); return; }
  S.exTry = '';
  const ac = new AbortController(), r0 = root;
  const st = MK = { ac, vid, takeId, label: t.label, version: t.version, kind, plan, soundAi: kind === 'file' ? (sum?.ai ?? null) : null, phase: 'start', frac: 0, frame: 0, frames: plan.frames, scene: 0, scenes: plan.scenes.length,
    left: '', leftAt: 0, rate: null, t0: 0, f0: 0, paused: false, wasPaused: false, said: 0, paintAt: 0, state: 'making', error: '' };
  const d = stDialog({ title: 'Making the video file', body: '<div class="ex-dbody" data-exd></div>', actions: [] });
  st.d = d; d.classList.add('st-dlg', 'ex-dlg'); d.setAttribute('closedby', 'none');
  const h2 = d.querySelector('h2'); h2.tabIndex = -1;
  /* Esc does nothing while it is being made (Stop is the one way); afterwards it closes the dialog */
  d.addEventListener('cancel', (e) => { if (st.state === 'making') { e.preventDefault(); const n = d.querySelector('[data-exesc]'); if (n) { n.classList.add('is-said'); n.textContent = 'Press Stop making it to stop.'; } } });
  /* R61: closing tidies up at once (Close, Try again, Escape), focus back on the card's Save or Make. It used to wait for the
   * dialog's close event, which the browser may send late (seen: not at all while the window was not being drawn), so focus fell
   * to the page itself: the Make button it came from had been drawn again while the file was made. */
  let tidied = false;
  const tidy = () => {
    if (tidied) return; tidied = true;
    clearInterval(st.tick);
    if (st.state === 'making') ac.abort();
    document.removeEventListener('visibilitychange', st.onVis);
    if (MK === st) MK = null;
    openDlgs.delete(d);
    if (samePage(r0)) { last.file = ''; paintDetail(); const sel = st.state === 'done' && st.file && !st.file.loose ? '[data-k="ex-save"]' : '[data-k="ex-make"]'; r0.querySelector(sel)?.focus({ preventScroll: true }); focusLater(sel); }
  };
  d.addEventListener('close', tidy);
  st.closeNow = () => { if (d.open) d.close(); tidy(); if (!d.open) d.remove(); };
  st.onVis = () => { if (st.state !== 'making') return; if (document.hidden) { st.paused = true; st.wasPaused = true; } else { st.paused = false; st.t0 = 0; st.left = ''; } paintMaking(st, true); };
  /* R63: twice a second, the time left is worked out again even when no frame came (a stall makes it rise, never fall) */
  st.tick = setInterval(() => { if (st.state !== 'making') { clearInterval(st.tick); return; } const was = st.left; leftNow(st); if (st.left !== was) paintMaking(st, true); }, 500);
  document.addEventListener('visibilitychange', st.onVis);
  if (document.hidden) { st.paused = true; st.wasPaused = true; }
  paintMaking(st, true); h2.focus();
  const onProgress = (p) => { if (st.state !== 'making' || !p) return; progressed(st, p); paintMaking(st); };
  const snap = (() => { try { return structuredClone(t); } catch { return JSON.parse(JSON.stringify(t)); } })();
  Promise.resolve().then(() => { const mk = exf('makeFile'); if (!mk) throw new Error('The video file maker could not be loaded. Reload the page.'); return mk(v, snap, { sound: kind === 'none' ? 'none' : sum.choice(kind), onProgress, signal: ac.signal }); })
    .then((res) => {
      if (st.state !== 'making') return;
      if (ac.signal.aborted) { st.state = 'stopped'; paintMaking(st, true); return; }
      if (!res?.blob) throw new Error('');
      finished(st, res);
    })
    .catch((e) => {
      if (st.state !== 'making') return;
      if (ac.signal.aborted || e?.name === 'AbortError') st.state = 'stopped';
      else { st.state = 'failed'; st.error = plainFailure(e); console.warn('Studio: the video file could not be made', e); }
      paintMaking(st, true); d.querySelector('h2')?.focus();
    });
}
/** A progress report from export.js makeFile: { phase, frame, frames, scene, scenes, paused, fraction } (any of them). */
function progressed(st, p) {
  if (p.phase && PHASE_SHARE[p.phase]) st.phase = p.phase;
  if (p.frames) st.frames = p.frames;
  if (Number.isFinite(p.frame)) { st.frame = p.frame; if (st.phase === 'start' || st.phase === 'fonts') st.phase = 'frames'; }
  if (Number.isFinite(p.scene)) st.scene = p.scene; else if (st.plan && Number.isFinite(p.frame)) { const i = st.plan.scenes.findIndex(x => p.frame <= x.last); st.scene = i < 0 ? st.plan.scenes.length - 1 : i; }
  if (p.scenes) st.scenes = p.scenes;
  if (typeof p.paused === 'boolean') { st.paused = p.paused; if (p.paused) st.wasPaused = true; }
  const [a, b] = PHASE_SHARE[st.phase] || [0, 0];
  const inPhase = st.phase === 'frames' && st.frames ? Math.min(1, (st.frame + 1) / st.frames) : Number.isFinite(p.fraction) ? p.fraction : st.phase === 'done' ? 1 : 0;
  st.frac = Math.max(st.frac, Math.min(1, a + (b - a) * inPhase));
  /* time left (an estimate). R63: from the RECENT drawing speed (export.js timeLeft: the last ~3 s of frames, smoothed), so it
   * follows the computer when it slows; the marks start again after a pause in the background */
  if (st.phase === 'frames' && !st.paused) {
    const now = performance.now();
    if (!st.marks || !st.t0 || st.frame < (st.marks[st.marks.length - 1]?.frame ?? 0)) { st.marks = []; st.t0 = now; st.f0 = st.frame; st.rate = null; }
    const lastM = st.marks[st.marks.length - 1];
    if (!lastM || st.frame > lastM.frame) st.marks.push({ t: now, frame: st.frame });
    while (st.marks.length > 2 && now - st.marks[1].t > (EX.LEFT_WINDOW || 3000)) st.marks.shift();
    leftNow(st, now);
  } else if (st.phase === 'sound' || st.phase === 'mux') st.left = 'Almost done';
}
/** R63: the time-left words, at most twice a second; also called by the dialog's half-second tick, so while no frame comes the
 *  figure is worked out again from the slower speed (it rises; it never keeps falling while nothing moves). */
function leftNow(st, now = performance.now()) {
  if (st.state !== 'making' || st.phase !== 'frames' || st.paused || !st.marks?.length || now - st.leftAt < 500) return;
  const r = exf('timeLeft')?.({ marks: st.marks, now, frame: st.frame + 1, frames: st.frames, prevRate: st.rate, startFrame: st.f0 });
  if (!r) return;
  st.rate = r.rate; st.left = r.words; st.leftAt = now;
}
const phaseWords = (st) => st.phase === 'frames' ? `Drawing the pictures: frame ${nfmt(Math.min(st.frames, st.frame + 1))} of ${nfmt(st.frames)} (scene ${Math.min(st.scenes, st.scene + 1)} of ${st.scenes})`
  : st.phase === 'sound' ? (st.kind === 'none' ? 'Adding a silent sound track' : 'Adding the sound') : st.phase === 'mux' || st.phase === 'done' ? 'Putting the file together' : 'Getting the fonts ready';
/** Paint the dialog for where the making stands (at most every 250 ms, unless `now`). */
function paintMaking(st, now = false) {
  const d = st.d; if (!d?.isConnected) return;
  const t = performance.now(); if (!now && t - st.paintAt < 250) return; st.paintAt = t;
  const body = d.querySelector('[data-exd]'), acts = d.querySelector('.dlg-actions'), h2 = d.querySelector('h2');
  d.classList.toggle('ex-dlg-done', st.state === 'done');
  if (st.state === 'making') {
    const pct = Math.round(st.frac * 100), words = phaseWords(st);
    const bar = body.querySelector('progress');
    /* a polite announcement only at 25, 50 and 75 percent (and when done) */
    /* R61: said with the count shown at that moment, and cleared a few seconds later, so the live text never sits on an old number
     * ("25 percent made." while the line showed frame 752 of 1,470); the bar's own value text always has the current one */
    const step = [75, 50, 25].find(x => pct >= x) || 0, sayNow = step > st.said ? `${pct} percent made${st.phase === 'frames' ? `: frame ${nfmt(Math.min(st.frames, st.frame + 1))} of ${nfmt(st.frames)}` : ''}.` : '';
    if (sayNow) st.said = step;
    if (!bar) {
      h2.textContent = 'Making the video file';
      body.innerHTML = html`<p>Keep this page open and in front until it finishes. ${MAKE_TIME}. Once it is under way, the time left shows below.</p>
        <progress class="ex-prog" max="100" value="0" aria-labelledby="ex-pw"></progress>
        <p class="small ex-pw" id="ex-pw" data-expw></p><p class="small faint ex-left" data-exleft></p><p class="small ex-paused" data-expaused hidden></p>
        <p class="xs faint ex-esc" data-exesc>Press Stop making it to stop.</p><p class="sr-only" aria-live="polite" data-exlive></p>`;
      acts.innerHTML = html`<button type="button" class="btn btn-ghost" data-exstop>Stop making it</button>`;
      acts.querySelector('[data-exstop]').addEventListener('click', () => { if (st.state !== 'making') return; st.state = 'stopped'; st.ac.abort(); paintMaking(st, true); d.querySelector('h2')?.focus(); });
    }
    const b2 = body.querySelector('progress'); b2.value = pct; b2.setAttribute('aria-valuetext', `${pct} percent: ${words}`);
    body.querySelector('[data-expw]').textContent = words;
    body.querySelector('[data-exleft]').textContent = st.paused ? '' : st.left;
    const pz = body.querySelector('[data-expaused]');
    pz.hidden = !(st.paused || st.wasPaused);
    pz.textContent = st.paused ? 'Paused: this page is in the background. Come back to it to carry on.' : st.wasPaused ? 'It paused while this page was in the background and carried on when you came back.' : '';
    if (sayNow) {
      const live = body.querySelector('[data-exlive]'); live.textContent = sayNow;
      clearTimeout(st.liveT); st.liveT = setTimeout(() => { if (live.isConnected && live.textContent === sayNow) live.textContent = ''; }, 4000);
    }
    return;
  }
  if (st.state === 'stopped' || st.state === 'failed') {
    h2.textContent = st.state === 'stopped' ? 'Stopped' : 'The file could not be made';
    body.innerHTML = st.state === 'stopped' ? html`<p>Stopped. Nothing was saved.</p>` : html`<p>The file could not be made: ${st.error}. Nothing was saved.</p>`;
    acts.innerHTML = st.state === 'failed' ? html`<button type="button" class="btn btn-ghost" data-exclose>Close</button><button type="button" class="btn btn-primary" data-exagain>Try again</button>` : html`<button type="button" class="btn btn-primary" data-exclose>Close</button>`;
    const shut = () => (st.closeNow ? st.closeNow() : d.close());
    acts.querySelector('[data-exclose]').addEventListener('click', shut);
    acts.querySelector('[data-exagain]')?.addEventListener('click', () => { const { vid, takeId } = st; shut(); setTimeout(() => { if (root?.isConnected && S?.vid === vid) startMaking(vid, takeId); }, 0); });
    d.setAttribute('closedby', 'any');
    return;
  }
  if (st.state === 'done') paintFinished(st);
}
/** The file is made: note it (store.ACTIONS.markFileMade), keep it in this page for the session (R62: export.js holdFile, matched
 *  to that note by its time), and show "Your video file is ready". */
function finished(st, res) {
  const rec = res.rec || {};
  const sound = rec.sound || st.kind;
  const f = { vid: st.vid, videoId: st.vid, takeId: st.takeId, label: st.label, version: Number(rec.version) || st.version, blob: res.blob, name: res.name || rec.name, bytes: res.bytes ?? res.blob.size,
    sec: res.sec ?? rec.sec, frames: res.frames, sound, soundLabel: rec.soundLabel || '', noTrack: res.audio === false || res.noTrack === true || rec.noTrack === true, noted: false, noteWhy: '', at: null };
  const why = CTX.store.ACTIONS.markFileMade(st.vid, st.takeId, { ...rec, version: f.version, name: f.name, bytes: f.bytes, sec: f.sec, sound, soundAi: rec.soundAi ?? res.soundAi ?? (sound === 'file' ? st.soundAi : null) });
  f.noted = why === ''; f.noteWhy = why || '';
  const note = CTX.store.get().videos.find(x => x.id === st.vid)?.variants.find(x => x.id === st.takeId)?.file || null;
  let kept = null;
  if (f.noted && note) { f.at = note.at; try { kept = exf('holdFile')?.(st.takeId, f) || null; } catch { kept = null; } }
  if (!kept) { dropLoose(); LOOSE = { ...f, loose: true, url: URL.createObjectURL(res.blob) }; kept = LOOSE; }
  st.state = 'done'; st.file = kept;
  paintMaking(st, true);
  st.d.querySelector('h2')?.focus();
}
function paintFinished(st) {
  const d = st.d, f = st.file, body = d.querySelector('[data-exd]'), acts = d.querySelector('.dlg-actions'), h2 = d.querySelector('h2');
  const doc = CTX.store.get(), v = doc.videos.find(x => x.id === f.vid), t = v?.variants.find(x => x.id === f.takeId);
  /* R62: an out-of-date file still in this page is shown as the older file, never as the take's file */
  const olderF = !!t && !f.loose && heldOf(t) === f && fileStateOf(null, t).state === 'old';
  h2.textContent = olderF ? 'The older video file' : 'Your video file is ready';
  /* R64: no Save in the demo (export.js canSaveFile): the file is for watching only, and no a[download] is drawn */
  const canSave = canSaveNow(doc, t);
  d.setAttribute('closedby', 'any');
  const moved = t && t.version !== f.version ? html`<p class="small st-apnote" data-k="ex-moved">The take changed while the file was being made. This file shows version ${f.version}; the take is now version ${t.version}. Make it again to match.</p>` : '';
  const plan = { w: EXS().width || 1080, h: EXS().height || 1920, sec: Number(f.sec) || 0 };
  body.innerHTML = html`<div class="ex-done">
    <div class="ex-prev"><video controls playsinline preload="metadata"${R(canSave ? '' : ' controlslist="nodownload"')} src="${f.url}" aria-label="${`Your video file: Take ${f.label}, version ${f.version}`}" data-exvideo></video></div>
    <div class="ex-info">
      <p class="small ex-checked" data-exchecked>Checking the file in this browser…</p>
      ${R(moved)}
      ${R(f.noted ? '' : html`<p class="small st-apnote">Tubeline could not note that this file was made: ${lc(f.noteWhy || 'the take was not found')}. The file is still here to ${canSave ? 'save' : 'watch'} until you close this window.</p>`)}
      ${R(f.loose ? (canSave ? '' : html`<p class="small ex-hold" data-k="ex-d-hold">${DEMO_WORDS().watch} ${DEMO_WORDS().card}</p>`) : html`<p class="small ex-hold" data-k="ex-d-hold">${heldWords(f)}</p>`)}
      ${R(v ? factsDl(v, f, 'ex-d') : '')}
      ${R(f.noTrack ? html`<p class="small st-apnote">This file has no sound track at all (this browser can't add one).</p>` : f.sound === 'none' ? html`<p class="small">The file has captions and pictures but no spoken voice. You can add sound in the TikTok or YouTube app before you post.</p>` : '')}
      <p class="small">${canSave ? 'Nothing has been uploaded. Upload it yourself: in YouTube Studio or the YouTube app as a Short, and in the TikTok app or TikTok Studio on the web.' : 'Nothing has been uploaded. In your own workspace you save the file, then upload it yourself: in YouTube Studio or the YouTube app as a Short, and in the TikTok app or TikTok Studio on the web.'}</p>
      ${R(beforePostHtml())}
      ${R(canSave ? html`<p class="xs faint" data-exsaved${R(f.savedSeen ? '' : ' hidden')}>${saveSeen(olderF ? 'Save the older file' : 'Save to this computer')}</p>` : '')}
      <p class="sr-only" aria-live="polite" data-exlive>Your video file is ready.</p>
    </div></div>`;
  acts.innerHTML = canSave ? html`<button type="button" class="btn btn-ghost" data-exclose>Close</button><a class="btn btn-primary" href="${f.url}" download="${f.name}" data-exsave>${olderF ? 'Save the older file' : 'Save to this computer'}</a>`
    : html`<button type="button" class="btn btn-primary" data-exclose>Close</button>`;
  acts.querySelector('[data-exclose]').addEventListener('click', () => (st.closeNow ? st.closeNow() : d.close()));
  acts.querySelector('[data-exsave]')?.addEventListener('click', () => noteSaved(f));
  /* checked by playing it: the element's own size and length, compared with the plan */
  const vEl = body.querySelector('[data-exvideo]'), out = body.querySelector('[data-exchecked]');
  /* R64: in the demo the player offers no Download either (its own menu, or right-click "Save video as") */
  if (!canSave) vEl.addEventListener('contextmenu', (e) => e.preventDefault());
  vEl.addEventListener('loadedmetadata', () => {
    const w = vEl.videoWidth, h = vEl.videoHeight, dur = vEl.duration;
    /* show the file's first picture (with only its size and length read, some browsers leave the preview black) */
    try { if (vEl.paused && vEl.currentTime === 0) vEl.currentTime = 0; } catch { /* shown when played */ }
    const off = Math.abs(w - plan.w) > 1 || Math.abs(h - plan.h) > 1 || !Number.isFinite(dur) || Math.abs(dur - plan.sec) > 0.1;
    out.textContent = `Checked in this browser: ${w} x ${h}, ${exClock(dur)}.`;
    if (off) { out.classList.add('st-apnote'); out.textContent += ` That differs from the plan (${plan.w} x ${plan.h}, ${exClock(plan.sec)}${Number.isFinite(dur) ? `; this browser reads ${(Math.round(dur * 100) / 100).toFixed(2)} s` : ''}). The file is still offered.`; }
  }, { once: true });
  vEl.addEventListener('error', () => { out.classList.add('st-apnote'); out.textContent = 'This browser could not play the file back. The file is still offered.'; }, { once: true });
}
/** R62: beside the ready dialog's Save: how long Tubeline keeps the file (export.js fileWords' own sentence for the take now). */
function heldWords(f) {
  const t = CTX.store.get().videos.find(x => x.id === f.vid)?.variants.find(x => x.id === f.takeId);
  const fs = t ? fileStateOf(null, t) : null, fw = fs ? fileWordsOf(fs, t, CTX.store.get()) : null;
  if (fw?.held && fs.state === 'old') return fw.older;
  if (fw?.hold) return fw.hold;
  /* R64: no "save it" in the demo */
  return canSaveNow(CTX.store.get(), t) ? `${EX.HOLD_WORDS || 'Tubeline keeps it only until this page is closed or reloaded'}, so save it to this computer.` : `${DEMO_WORDS().watch} ${DEMO_WORDS().card}`;
}
/** He pressed Save to this computer: the browser saves it (a real link to the file); Tubeline notes only that he pressed it. */
function noteSaved(f) {
  if (!f?.noted) return;
  { const t0 = CTX.store.get().videos.find(x => x.id === f.vid)?.variants.find(x => x.id === f.takeId); if (!canSaveNow(CTX.store.get(), t0)) return; }   // R64: never in the demo
  const why = CTX.store.ACTIONS.noteFileSaved(f.vid, f.takeId);
  if (why) { CTX.toast(why, { kind: 'warn' }); return; }
  const t1 = CTX.store.get().videos.find(x => x.id === f.vid)?.variants.find(x => x.id === f.takeId);
  const olderF = !!t1 && heldOf(t1) === f && fileStateOf(null, t1).state === 'old';
  const msg = `Saving ${f.name}. ${saveSeen(olderF ? 'Save the older file' : 'Save to this computer')}`;
  f.savedSeen = true;
  const seen = document.querySelector('dialog.ex-dlg[open] [data-exsaved]'); if (seen) seen.hidden = false;
  const hw = document.querySelector('dialog.ex-dlg[open] [data-k="ex-d-hold"]'); if (hw) hw.textContent = heldWords(f);
  /* said inside the dialog when it is open (the page behind a dialog is not read out) */
  const live = document.querySelector('dialog.ex-dlg[open] [data-exlive]');
  if (live) { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 30); } else say(msg);
}
/** "Watch the file": the finished dialog again, for the take's file while this page holds it (R62: export.js heldFile). */
function watchFile() {
  const v = CTX.store.get().videos.find(x => x.id === S?.vid), t = v && curTake(v), f = t ? heldOf(t) : null;
  if (!f || MK) return;
  const st = { vid: f.vid, takeId: f.takeId, state: 'done', file: f, paintAt: 0 };
  const d = stDialog({ title: 'Your video file is ready', body: '<div class="ex-dbody" data-exd></div>', actions: [] });
  st.d = d; d.classList.add('st-dlg', 'ex-dlg', 'ex-dlg-done'); d.querySelector('h2').tabIndex = -1;
  const r0 = root;
  let tidied = false;
  const tidy = () => { if (tidied) return; tidied = true; openDlgs.delete(d); if (samePage(r0)) { r0.querySelector('[data-k="ex-watch"]')?.focus({ preventScroll: true }); focusLater('[data-k="ex-watch"]'); } };
  d.addEventListener('close', tidy);
  st.closeNow = () => { if (d.open) d.close(); tidy(); if (!d.open) d.remove(); };
  paintFinished(st); d.querySelector('h2').focus();
}
/** The recorder (builder C, voiceover-ui.js openRecorder) and the audio-file chooser: they read and keep his recordings in this
 *  browser only. Afterwards the card reads them again. */
async function openVoice(which) {
  const doc = CTX.store.get(), v = doc.videos.find(x => x.id === S?.vid), t = v && curTake(v); if (!t) return;
  await voReady;
  const fn = which === 'record' ? VOUI.openRecorder : VOUI.chooseAudioFile;
  if (typeof fn !== 'function') { CTX.toast(which === 'record' ? 'The voice recorder could not be loaded. Reload the page.' : 'Choosing an audio file could not be loaded. Reload the page.', { kind: 'warn' }); return; }
  const r0 = root;
  try { await (which === 'record' ? fn({ store: CTX.store, video: v, take: t, mode: undefined, sceneId: undefined }) : fn({ video: v, take: t, store: CTX.store })); }
  catch (e) { console.warn('Studio: the voice dialog stopped', e); }
  forgetSums(v, t);
  /* R61: what he recorded or chose is now this take's sound (kept with the take, so Publishing and Overview judge the file by it) */
  const kind = which === 'file' ? 'file' : 'voice';
  if (samePage(r0) && S) S.sound = { ...(S.sound || {}), [t.id]: kind };
  const why = await keepSound(v.id, t.id, kind);
  if (S?.sound?.[t.id] === kind) { const nx = { ...S.sound }; delete nx[t.id]; S.sound = nx; }
  if (why) CTX.toast(why, { kind: 'warn' });
  if (kind === 'file') await syncFileAi(v.id, t.id);   // R63: an answer given in the chooser reaches the file's note too
  if (samePage(r0)) { last.file = ''; paintDetail(); focusLater(which === 'record' ? '[data-k="ex-record"]' : '[data-k="ex-choose"]'); }
}
/** R63: his answer to "Is this an AI voice?" from the card: kept with the audio file (voiceover.js setFileAi, the chooser's own
 *  way), then on the file's note when the file was made with this audio file. Only from what he pressed; painting never calls it. */
async function answerAi(v, t, ai) {
  await voReady;
  const sum = sumOf(v, t), f = sum?.file; if (!f || typeof VO.setFileAi !== 'function') return;
  const vid = v.id, tid = t.id;
  let kept = null;
  try { kept = await VO.setFileAi(f.id, ai); } catch (e) { console.warn('Studio: the answer could not be kept', e); }
  if (!kept) { CTX.toast('Your answer could not be kept in this browser.', { kind: 'warn' }); return; }
  /* the summary read from this browser, brought up to date in place (reading it again would redraw the question while he is on it) */
  sum.file = { ...f, ai: kept.ai }; sum.ai = kept.ai === 'yes' ? true : kept.ai === 'no' ? false : null;
  await syncFileAi(vid, tid);
  if (root?.isConnected && S?.vid === vid) { last.file = ''; paintDetail(); focusLater(`[data-k="ex-ai-${ai}"]`); say('Your answer is kept with this audio file.'); }
}
/** R63: when the take's video file was made with the audio file chosen now (the same sound key), its note carries his answer about
 *  that audio file (store.ACTIONS.setFileSoundAi). Reads this browser; changes the note only when the answers differ. */
async function syncFileAi(vid, tid) {
  const v = CTX.store.get().videos.find(x => x.id === vid), t = v?.variants.find(x => x.id === tid), rec = t?.file;
  if (!rec || rec.sound !== 'file' || !rec.soundKey || typeof VO.voiceSummary !== 'function') return;
  let sum = null; try { sum = await VO.voiceSummary(v, t); } catch { sum = null; }
  if (!sum?.file || sum.key('file') !== rec.soundKey) return;
  const want = sum.file.ai === 'yes' ? true : sum.file.ai === 'no' ? false : null;
  if (rec.soundAi !== want) { const why = CTX.store.ACTIONS.setFileSoundAi?.(vid, tid, want); if (why) console.warn('Studio: setFileSoundAi', why); }
}
/** The next action's "Make the video file": the card, with focus on its Make button (it never starts making by itself). */
function toFileCard() {
  const n = root.querySelector('[data-anchor="file"]'); if (!n) return;
  const b = n.querySelector('[data-k="ex-make"]');
  jumpTo(n, b || n.querySelector('[data-focus]'));
}

function wire() {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button, a[data-claim]'); if (!b || !root.contains(b) || b.closest('.pl')) return;
    const d = b.dataset, doc = CTX.store.get(), v = doc.videos.find(x => x.id === S?.vid), t = v && curTake(v), A = CTX.store.ACTIONS;
    if (d.make) { makeTakes(CTX, d.make); return; }
    if (d.unqueue) {
      if (!canUnqueue()) return;
      const qv = doc.videos.find(x => x.id === d.unqueue), back = qv && wasDraft(doc, qv);
      const ok = A.unqueueVideo(d.unqueue);
      if (ok) { last.wait = ''; paintDetail(); say(`Taken out of the queue: it is ${back ? 'back in your drafts' : 'now a draft in Research'}. Nothing was made or charged.`); }
      else CTX.toast('It could not be taken out of the queue.', { kind: 'warn' });
      return;
    }
    if (!S || !v) return;
    if (d.take) { selectTake(d.take, { focusTab: !!b.closest('.st-tabs'), scroll: 'toplayer' in d || !b.closest('.st-tabs') }); return; }
    if ('compare' in d) { S.compare = !S.compare; paintDetail(); root.querySelector('[data-k="compare"]')?.focus({ preventScroll: true }); say(S.compare ? 'The three takes are shown side by side.' : 'Side-by-side view closed.'); return; }
    if (d.retry) { A.retryStage(v.id, t.id, d.retry); paintDetail(); root.querySelector(`[data-k="step-${d.retry}"]`)?.focus({ preventScroll: true }); say(`Retrying ${STAGE_WORDS[d.retry].toLowerCase()} for Take ${t.label}. Only this step runs again.`); return; }
    if (d.gofinding) { goFinding(d.gotake, d.gofinding); return; }
    if ('gomoney' in d) { const r = root.querySelector('#st-money input:checked') || root.querySelector('#st-money input'); r?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); r?.focus({ preventScroll: true }); return; }
    if ('voicetest' in d) { const b2 = root.querySelector('[data-region="player"] .pl-voice'); if (b2 && !b2.disabled) { b2.click(); say('Testing this device\'s voice.'); } return; }
    if ('captionson' in d) { const cc = root.querySelector('[data-region="player"] [data-a="cc"]'); if (cc && cc.getAttribute('aria-pressed') !== 'true') cc.click();   // the player says "Captions on." itself
      /* the button goes once captions are on (the box is painted again): focus stays in the box, on its next control */
      setTimeout(() => (root?.querySelector('[data-k="voice-test"]') || root?.querySelector('[data-k="voice-change"]') || root?.querySelector('#st-checks-h'))?.focus({ preventScroll: true }), 60); return; }
    /* Wave 7: the Video file card */
    if ('exmake' in d) { startMaking(v.id, t.id); return; }
    if ('exwatch' in d) { watchFile(); return; }
    if ('exnext' in d) { toFileCard(); return; }
    if ('exrecord' in d) { openVoice('record'); return; }
    if ('exchoose' in d) { openVoice('file'); return; }
    if (d.goto) { if ('openpassed' in d && !S.open.has('passed')) { S.open.add('passed'); paintDetail(); } scrollToRegion(d.goto); return; }
    if (d.seek != null) { seekTo(d.seek); return; }
    if ('bigthumb' in d) { bigThumb(t); return; }
    if (d.claim) { e.preventDefault(); showClaim(d.claim); return; }
    if ((d.thumb || d.tag || 'fbsave' in d) && !playable(t) && !S.fb.editing) { last.review = ''; paintDetail(); return; }   // new feedback waits for a cut to watch
    if (d.thumb) { S.fb.thumb = S.fb.thumb === d.thumb ? '' : d.thumb; S.fbErr = ''; paintDetail(); return; }
    if (d.tag) { S.fb.tags = S.fb.tags.includes(d.tag) ? S.fb.tags.filter(x => x !== d.tag) : [...S.fb.tags, d.tag]; S.fbErr = ''; paintDetail(); return; }
    if ('fbsave' in d) {
      const F = S.fb; if (!F.thumb && !F.tags.length && !F.note.trim()) { S.fbErr = 'Choose thumbs up or down, a tag, or write a note first.'; paintDetail(); root.querySelector('[data-k="fb-save"]')?.focus({ preventScroll: true }); say(S.fbErr); return; }
      S.fbErr = '';
      const old = F.editing && doc.feedback.find(f => f.id === F.editing);
      const fid = A.saveFeedback({ ...(old ? { id: old.id } : { videoId: v.id, variantId: t.id, version: t.version }), thumb: F.thumb, tags: inOrder(F.tags), note: F.note.trim() });
      const w0 = watchedOf(doc, t), unseen = !old && !w0.sec, part = !old && w0.sec && !w0.all;
      noteFbWatch(fid, old, t, w0);
      S.fb = blankFb(); say(setFlash(t, old ? 'Feedback updated.' : `Feedback saved for Take ${t.label}, version ${t.version}${unseen ? ', before you watched it' : part ? `, after playing ${formatTime(w0.sec)} of it` : ''}.`)); paintDetail();
      root.querySelector('[data-k="fb-save"]')?.focus(); return;
    }
    if ('fbcancel' in d) { S.fb = blankFb(); paintDetail(); root.querySelector('[data-k="fb-save"]')?.focus(); return; }
    if (d.fbedit) { const f = doc.feedback.find(x => x.id === d.fbedit); if (!f) return; S.fb = { editing: f.id, thumb: f.thumb, tags: [...f.tags], note: f.note }; S.flash = null; last.review = ''; paintDetail(); const n = root.querySelector('[data-k="fb-note"]'); focusClear(n); n?.setSelectionRange(n.value.length, n.value.length); return; }
    if (d.fbclose) { A.saveFeedback({ id: d.fbclose, requestStatus: 'done' }); say(setFlash(t, 'Request closed.')); paintDetail(); root.querySelector('[data-region="review"] [data-focus]')?.focus({ preventScroll: true }); return; }
    if (d.fbdel) {
      const id = d.fbdel, tid = t.id, fd = doc.feedback.find(x => x.id === id); if (!fd) return;
      const ask = deleteAsk(doc, fd, t), r0 = root;
      stDialog({ title: ask.title, body: ask.body, actions: [{ label: 'Keep it' }, { label: ask.go, primary: true, run: () => { A.deleteFeedback(id); if (!samePage(r0) || S.takeId !== tid) return; if (S.fb.editing === id) S.fb = blankFb(); const t1 = curTake(CTX.store.get().videos.find(x => x.id === S.vid)); say(setFlash(t1, ask.done)); paintDetail(); (root.querySelector('[data-k="fb-save"]') || root.querySelector('[data-region="review"] [data-focus]'))?.focus(); } }] });
      return;
    }
    if (d.xpdraft) {
      const x = (doc.experiments || []).find(e => e.id === d.xpdraft), f = x && v && xpDraftable(doc, v, x), tk = f && sugTake(v, f, sugTrait(doc, { xp: x.id })); if (!f || !tk) return;
      if (tk.id !== S.takeId) { S.takeId = tk.id; resetTakeState(); player?.setTake(tk.id); }   // R49: the player shows the take too
      if (!S.rcOpen) { S.rcOpen = true; S.rc = rcInit(tk); }
      rcPut(tk, f, takeField(tk, f));
      /* whether this take already has the change (the Live engine's own reading of an opening line) */
      let has = false; try { const tr = LE.xpTrait(x); has = !!tr && tr.feature === 'hook' && LE.lineKind(takeField(tk, 'hook')) === tr.key; } catch { has = false; }
      S.rc.fromXp = { id: x.id, field: f, to: x.change.to, has: has ? `Take ${tk.label} already ${LE.xpTrait(x).f.is(LE.xpTrait(x).key, false)}.` : '' };
      last.review = ''; paintDetail();
      const n = root.querySelector(`[data-k="${SUG_RC[f][1]}"]`); if (n) jumpTo(n.closest('fieldset') || n, n, 'center');
      say(`Request changes is open on the ${SUG_FIELD[f].toLowerCase()} of Take ${tk.label}, for the experiment: ${x.change.to}. Nothing is saved until you press Make these changes.`);
      return;
    }
    if (d.sugput || d.sugdrop || d.sugmade) {
      const g = v && suggestionsOf(doc, v).find(x => x.key === (d.sugput || d.sugdrop) || (d.sugmade && x.id === d.sugmade)); if (!g) return;
      if (d.sugput) {
        const tk = sugTake(v, g.field, sugTrait(doc, g)); if (!tk || !SUG_RC[g.field]) return;
        if (tk.id !== S.takeId) { S.takeId = tk.id; resetTakeState(); player?.setTake(tk.id); }   // R49: the player shows the take the words go to
        if (!S.rcOpen) { S.rcOpen = true; S.rc = rcInit(tk); }
        const key = SUG_RC[g.field][1]; rcPut(tk, g.field, g.to); S.rc.fromSug = { key: g.key, field: g.field };
        last.review = ''; paintDetail();
        const n = root.querySelector(`[data-k="${key}"]`); if (n) { jumpTo(n.closest('fieldset') || n, n, 'center'); }
        say(`${SUG_FIELD[g.field]} filled in with your words from Live, in Request changes for Take ${tk.label}. Nothing is saved until you press Make these changes.`);
        return;
      }
      if (d.sugdrop) {
        const done = () => {
          if (S.rc?.fromSug?.key === g.key) S.rc.fromSug = null;
          last.facts = ''; paintDetail(); say(`Dropped your new ${SUG_FIELD[g.field].toLowerCase()} from Live. Nothing was changed${g.out ? ' or sent' : ''}.`);
          (root.querySelector('[data-sugdrop], [data-sugput], [data-sugmade]') || root.querySelector('.st-title'))?.focus?.({ preventScroll: true }); };
        if (!g.out) { S.sug = null; dropSugParam(); done(); return; }   // only shown from the link: nothing was saved, nothing to lose
        /* R45: a drafted change saved from Live is dropped only after he says so (it cannot be brought back); the safe choice first */
        const r1 = root;
        stDialog({ title: `Drop the ${SUG_FIELD[g.field].toLowerCase()} change you drafted?`, body: html`<p>${SUG_FIELD[g.field]} of “${titleNowOf(doc, v)}”${g.platform ? ` on ${PLATFORM_NAMES[g.platform]}` : ''}, the new version you drafted on Live: “${clipWords(g.to, 300)}”.</p>
            <p>Dropping it removes it here and from this video's page on Live. It cannot be brought back, but you can draft it again on Live. Nothing on the video changes and nothing is sent.</p>`,
          actions: [{ label: 'Keep it' }, { label: 'Drop it', run: () => { const why = A.dropMetaEdit(g.id, 'owner'); if (!samePage(r1)) return; if (why) { CTX.toast(why, { kind: 'warn' }); return; } done(); } }] });
        return;
      }
      const app = g.platform === 'tiktok' ? 'the TikTok app' : 'YouTube Studio', r0 = root;
      stDialog({ title: `Mark the new ${SUG_FIELD[g.field].toLowerCase()} as made?`, body: html`<p>${SUG_FIELD[g.field]} of “${titleNowOf(doc, v)}”${g.platform ? ` on ${PLATFORM_NAMES[g.platform]}` : ''}: “${clipWords(g.to, 300)}”.</p>
          <p>Only if you changed it yourself in ${app}. Tubeline does not send it: it records that you made it, in your activity list.${g.demo ? ' Demo: there is nothing on YouTube or TikTok to change.' : ''}</p>`,
        actions: [{ label: 'Not yet' }, { label: 'Yes, I made it', primary: true, run: () => { const why = A.confirmMetaEdit(g.id, 'owner'); if (!samePage(r0)) return; if (why) { CTX.toast(why, { kind: 'warn' }); return; } last.facts = ''; paintDetail(); say(`Marked as made: the new ${SUG_FIELD[g.field].toLowerCase()}. It is in your activity list.`); } }] });
      return;
    }
    if ('rcopen' in d || 'editmeta' in d || 'rcvoice' in d) {
      if (!S.rcOpen) { S.rcOpen = true; S.rc = rcInit(t); }
      paintDetail();
      const n = root.querySelector('editmeta' in d ? '[data-k="rc-title"]' : 'rcvoice' in d ? '[data-k="rc-rate"]' : '[data-k="rc-note"]');
      if (n) { if ('editmeta' in d || 'rcvoice' in d) jumpTo(n.closest('fieldset') || n, n, 'center'); else focusClear(n); }
      return;
    }
    if ('rccancel' in d) { S.rcOpen = false; S.rc = null; paintDetail(); focusClear(root.querySelector('[data-k="rc-open"]')); return; }
    if ('approve' in d) {
      /* R24: never approved by one press. Refused at once while it cannot be approved (the reason is said next to the button);
       * otherwise a short dialog names the take and version first, and says when you have not watched it yet */
      const why = refusal(takeState(t, v), t);
      if (why) { S.approveTry = t.id; paintDetail(); focusClear(root.querySelector('[data-k="approve"]')); say('Not approved: ' + why); return; }
      approveAsk(v, t); return;
    }
    if ('unapprove' in d) {
      /* R32: asked first, with what it changes and what it does not: uploads already out stay as they are. Escape (the dialog's
       * first action) keeps the approval. */
      const ap = (v.variants || []).find(x => x.id === v.approvedVariantId) || t, out0 = shf('jobsOut')?.(doc, v)?.filter(x => x.j.variantId) || [];
      /* R39: one readied for his phone goes back to review when the approval goes (the engine's own rule, unreadiedByChange):
       * it is said as changed, never under "Not changed by taking it back" */
      const early = out0.filter(x => !PUB.unreadiedByChange(x.j)), undone = out0.filter(x => PUB.unreadiedByChange(x.j));
      const r0 = root, back = () => { const v1 = CTX.store.get().videos.find(x => x.id === v.id); if (!v1?.approvedVariantId) return; A.unapproveTake(v.id); if (!samePage(r0)) return; S.approveTry = ''; paintDetail(); focusClear(root.querySelector('[data-k="approve"]')); say(`Approval of Take ${ap.label} taken back.`); };
      const outWords = early.length ? html`<p class="st-dlg-warn"><strong>Not changed by taking it back:</strong> ${early.map(x => `${x.cur ? `Version ${x.j.version}` : x.name}${ytTitle(x.j)} ${x.words}.${x.story ? ` ${x.story}` : ''}`).join(' ')}${early.filter(x => x.j.status === 'scheduled').map(x => ` So the YouTube Shorts upload of ${x.cur ? `version ${x.j.version}` : x.name.replace(/^\w/, c => c.toLowerCase())} still goes public at ${when(x.j.publishAt, doc)} unless you keep that upload private on Publishing.`).join('')}</p>` : '';
      const undoneWords = undone.length ? html`<p class="st-dlg-warn" data-k="dlg-unready"><strong>Changed by taking it back:</strong> ${undone.map(x => `${x.cur ? `Version ${x.j.version}` : x.name}${ytTitle(x.j)} for ${PLATFORM_NAMES[x.p] || x.p} ${PUB.unreadyAhead(x.j)}`).join(' ')}</p>` : '';
      const d0 = stDialog({ title: `Take back approval of Take ${ap.label}?`, body: html`<div class="stack"><p>Version ${ap.version} of Take ${ap.label} is then no longer the one to send. Nothing new is sent for this video until you approve a take again${shf('automationState')?.(doc)?.on ? ', and automation does not pick it up' : ''}.</p>
        ${R(outWords)}${R(undoneWords)}<p class="small muted">A review on Publishing that is not sent yet waits for the take you approve next. You can approve this take again at any time.</p></div>`,
        actions: [{ label: 'Keep the approval', run: () => focusLater('[data-k="unapprove"]') }, { label: 'Take back approval', primary: true, run: back }] });
      d0.classList.add('st-dlg'); return;
    }
    if (d.keepjob) {
      /* R32: keep an earlier version's YouTube release private from here, with the same dialog and the same guard as Publishing */
      const j = doc.publishJobs.find(x => x.id === d.keepjob); if (!j) return;
      /* R38: named as the button he pressed ("Keep take A, version 1 private"), with the take's letter, never just "Version 1" */
      const PE = shf('publishEngine')?.(), kw = PE?.keepPrivateWords?.(j, doc), nm = shf('jobVersionWords')?.(v, j) || shf('earlierName')?.(v, j) || `Version ${j.version}`;
      const when0 = j.publishAt ? when(j.publishAt, doc) : 'its release time';
      const lines = kw?.lines?.length ? kw.lines : [`YouTube will not make it public at ${when0}. It stays Private: only you can see it, in YouTube Studio.${j.demo ? ' (Demo: nothing was uploaded.)' : ''}`];
      const blocked = kw?.blocked || '';
      const r0 = root, focusBack = () => focusLater(`[data-k="appr-keep-${CSS.escape(j.id)}"]`);
      const d1 = stDialog({ title: `Keep ${lc(nm)} private?`, body: html`<div class="stack"><p>${nm}${j.title ? ` (“${j.title}”)` : ''} of “${v.title}” on YouTube Shorts.</p>${lines.map(l => R(html`<p>${l}</p>`))}</div>`,
        actions: blocked ? [{ label: 'Close', run: focusBack }] : [{ label: 'Leave it scheduled', run: focusBack }, { label: kw?.confirm || 'Keep it private', primary: true, run: () => {
          const why = A.cancelJob(j.id); CTX.toast(why || `${nm} stays private: its release is cancelled.`, { kind: why ? 'warn' : 'ok' }); if (!samePage(r0)) return; paintDetail(); say(why || `${nm} stays private.`);
          focusClear(root.querySelector('[data-k="appr-early"]') ? root.querySelector('[data-k="appr-early"] button') || root.querySelector('[data-k="unapprove"]') || root.querySelector('[data-k="approve"]') : root.querySelector('[data-k="unapprove"]') || root.querySelector('[data-k="approve"]')); } }] });
      d1.classList.add('st-dlg'); return;
    }
    if (d.fix) {
      const f = t.findings.find(x => x.id === d.fix); if (!f) return; const sc = t.scenes.find(s => s.id === f.sceneId), cl = t.claims.find(c => c.id === f.claimId);
      const kind = fixKind(f, d.mode), line = kind === 'line' ? lineOf(v, t, f) : null; if (kind === 'line' && !line) return;
      /* a claim that needs a re-check starts with the source its old words used (the check names it), to keep or replace */
      const pre = kind === 'source' && !cl?.source?.url ? pd('findingActions')?.(f, t, v)?.find(a => a.kind === 'source')?.prefill : null, src = pre?.url ? pre : cl?.source || {};
      S.fix = { id: f.id, mode: d.mode, kind, line, reason: '', word: quoteIn(f.message), sayAs: '', url: src.url || '', title: src.title || '', publisher: src.publisher || '', prefilled: !!pre?.url,
        text: kind === 'line' ? line.sentence : kind === 'cover' ? t.thumbnail.text : kind === 'desc' ? t.description : kind === 'title' ? t.title : sc?.text || '',
        ...(kind === 'stale' ? { fields: staleActions(f, t, v).fields, mTitle: t.title, mCover: t.thumbnail.text, mDesc: t.description } : {}) };
      paintDetail();
      /* focus the first field that still needs typing (the pronunciation form already has its word filled in) */
      const ins = [...root.querySelectorAll(`[data-fixform="${CSS.escape(f.id)}"] .input`)], inp = kind === 'line' ? ins[0] : ins.find(n => !n.value.trim()) || ins[0];
      focusClear(inp); return;
    }
    if (d.keep) {
      /* R25: one press: you read them again and they still fit. The words kept with the check say so, for this version. */
      const f = t.findings.find(x => x.id === d.keep); if (!f || f.resolved) return;
      const sa = staleActions(f, t, v); A.resolveFinding(v.id, t.id, f.id, sa.keep.resolution);
      S.fix = null; paintDetail(); focusSeen(root.querySelector('[data-region="checks"] [data-focus]'));
      say(`Kept: ${sa.words} still fit version ${t.version} of Take ${t.label}.`); return;
    }
    if ('fixcancel' in d) { const id = S.fix?.id; S.fix = null; paintDetail(); focusClear(root.querySelector(`[data-k="f-${CSS.escape(id)}"]`)); return; }
    if (d.oldwords) {
      /* the box of a final check's "Change scene N's words", or the scene words of Request changes */
      const rc = d.oldwords === 'rc', f = !rc && S.fix && t.findings.find(x => x.id === S.fix.id), sid = rc ? S.rc?.scene : f?.sceneId;
      const was = sid && seedTakeOf(v, t)?.scenes?.find(s => s.id === sid)?.text, n = root.querySelector(rc ? '[data-k="rc-text"]' : '[data-k="fx-text"]');
      if (!was || !n) return;
      n.value = was; n.dispatchEvent(new Event('input', { bubbles: true })); focusClear(n); n.setSelectionRange?.(0, 0);
      say(`Scene ${t.scenes.findIndex(s => s.id === sid) + 1}'s old words are back in the box. Press ${rc ? 'Make these changes' : 'Make this change'} to use them.`); return;
    }
  });
  /* R27: Enter in "How you checked it" means Save, I checked it (the form's first button is Save, which the browser would press) */
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || !e.target.matches?.('[data-k="fx-why"]')) return;
    const b = e.target.form?.querySelector('[data-act="vouch"]'); if (!b) return;
    e.preventDefault(); e.target.form.requestSubmit ? e.target.form.requestSubmit(b) : b.click();
  });
  root.addEventListener('input', (e) => {
    const n = e.target.closest('[data-bind]'); if (!n) return;
    if (n.dataset.bind === 'rc.scene') return;   // a new scene is loaded on change (below), once
    bind(n.dataset.bind, n.value); grow(n);
    if (n.getAttribute('aria-invalid') === 'true') n.removeAttribute('aria-invalid');
    /* cover text: how many characters, live; nothing is cut */
    const cn = n.dataset.count && root.querySelector(`#${CSS.escape(n.dataset.count)}`);
    if (cn) { const c = [...n.value].length, m = countWords(c), over = c > COVER_MAX; if (cn.textContent !== m) cn.textContent = m; if (cn.classList.contains('is-over') !== over) { cn.classList.toggle('is-over', over); if (over) say(m); } }
    /* live word count for scene words: warns as you type, with the same limits the final checks use */
    const key = n.dataset.bind === 'rc.sceneText' ? 'rc' : n.dataset.bind === 'fix.text' ? 'fix' : '';
    if (key) liveFit(key, n.value);
    if (n.dataset.bind === 'rc.sceneText' || n.dataset.bind === 'rc.rate') liveRate();
    /* Change it: how the title, description or cover will read with the new words, live */
    const pv = n.dataset.bind === 'fix.text' && S.fix?.kind === 'line' && S.fix.line && root.querySelector('[data-prev]');
    if (pv) { const t = curTake(CTX.store.get().videos.find(x => x.id === S.vid)), m = t ? linePreview(t, S.fix.line, n.value) : ''; if (pv.textContent !== m) pv.textContent = m; }
  });
  /* Wave 6: what this Short earns from. A choice is saved when pressed; the name a moment after typing stops, or on leaving the box */
  /* Wave 7: the sound choice. R61: it is kept with the take when he picks it (store.ACTIONS setTakeSound, through keepSound), so a
   * reload keeps it and every screen judges the file against it. Save to this computer notes only that he pressed it */
  /* R63: "Is this an AI voice?" answered on the card: kept with the audio file (voiceover.js setFileAi, as the chooser does) and on
   * the video file's note when it was made with this audio file (store.ACTIONS.setFileSoundAi) */
  root.addEventListener('change', (e) => {
    const n = e.target; if (!S || !n.matches?.('[data-exai]')) return;
    const v = CTX.store.get().videos.find(x => x.id === S.vid), t = v && curTake(v); if (!t) return;
    answerAi(v, t, n.value);
  });
  root.addEventListener('change', (e) => {
    const n = e.target; if (!S || !n.matches?.('[data-exsound]')) return;
    const v = CTX.store.get().videos.find(x => x.id === S.vid), t = v && curTake(v); if (!t) return;
    const kind = n.value, vid = v.id, tid = t.id;
    S.sound = { ...(S.sound || {}), [tid]: kind }; S.exTry = ''; paintDetail();
    keepSound(vid, tid, kind).then((why) => {
      if (S?.sound?.[tid] === kind) { const nx = { ...S.sound }; delete nx[tid]; S.sound = nx; }
      if (why) CTX.toast(why, { kind: 'warn' });
      if (root?.isConnected && S?.vid === vid) { last.file = ''; paintDetail(); }
    });
  });
  root.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-exsave]'); if (!a || !root.contains(a)) return;
    const v = CTX.store.get().videos.find(x => x.id === S?.vid), t = v && curTake(v), f = t ? heldOf(t) : null;
    if (f) noteSaved(f);
  });
  root.addEventListener('change', (e) => {
    const n = e.target; if (!S || !(n.matches?.('[data-money-kind]') || n.matches?.('[data-money-product]'))) return;
    if (n.matches('[data-money-kind]')) return saveMoney({ kind: n.value });
    flushMoney();
  });
  root.addEventListener('input', (e) => {
    const n = e.target; if (!S || !n.matches?.('[data-money-product]')) return;
    S.moneyDraft = n.value; const c = root.querySelector('#st-money-pn'); if (c) c.textContent = `${[...n.value].length} of 80 characters`;
    clearTimeout(S.moneyTimer); S.moneyTimer = setTimeout(flushMoney, 700);
  });
  root.addEventListener('change', (e) => {
    const n = e.target.closest('[data-bind]'); if (!n) return; bind(n.dataset.bind, n.value);
    if (n.dataset.bind === 'rc.scene') { last.review = ''; paintDetail(); }
    if (n.dataset.bind === 'rc.rate') { liveRate(); const box = root.querySelector('[data-fit="rc"]'); if (box && S.rc) liveFit('rc', S.rc.sceneText); }
  });
  /* Open panels are remembered from the press itself (the toggle event comes later, possibly after a repaint replaced the panel,
   * which used to leave a closed panel marked open so it reopened by itself). */
  root.addEventListener('click', (e) => { const sm = e.target.closest('summary'), dt = sm?.parentElement; if (!S || !dt?.matches('details[data-open]') || sm !== dt.querySelector(':scope>summary')) return; if (dt.open) S.open.delete(dt.dataset.open); else S.open.add(dt.dataset.open); }, true);
  root.addEventListener('toggle', (e) => { const dt = e.target; if (S && dt.isConnected && dt.matches?.('details[data-open]') && dt.open !== S.open.has(dt.dataset.open)) { if (dt.open) S.open.add(dt.dataset.open); else S.open.delete(dt.dataset.open); } }, true);
  root.addEventListener('submit', (e) => {
    e.preventDefault(); const doc = CTX.store.get(), v = doc.videos.find(x => x.id === S.vid), t = curTake(v), A = CTX.store.ACTIONS, form = e.target;
    if (form.matches('[data-rcform]')) {
      const r = S.rc;
      if (r.pWord.trim() && !r.pSay.trim()) { formError(form, 'For a pronunciation, fill in both the word and how to say it.', '[data-k="rc-psay"]'); return; }
      if (!r.pWord.trim() && r.pSay.trim()) { formError(form, 'For a pronunciation, fill in both the word and how to say it.', '[data-k="rc-pword"]'); return; }
      const empty = rcScenes(t).find(x => !x.text.trim());
      if (empty) {
        if (empty.sc.id !== r.scene) { bind('rc.scene', empty.sc.id); last.review = ''; paintDetail(); }
        formError(root.querySelector('[data-rcform]'), `Scene ${empty.n} needs some words.`, '[data-k="rc-text"]'); return;
      }
      if (coverTooLong(r.thumb)) { formError(form, `The cover text is ${[...r.thumb.trim()].length} characters; ${COVER_MAX} is the most. Shorten it so no word is cut.`, '[data-k="rc-thumb"]'); return; }
      const wasApproved = v.approvedVariantId === t.id;
      const label = t.label, { kinds, what } = applyRequest(v, t);
      if (!kinds.length && !r.note.trim()) { formError(form, 'Nothing changed yet. Change something above, or write what should change.', '[data-k="rc-note"]'); return; }
      const t2 = curTake(CTX.store.get().videos.find(x => x.id === S.vid));
      A.saveFeedback({ videoId: v.id, variantId: t.id, version: t2.version, requestChanges: true, note: [r.note.trim(), what.length ? `Changed: ${list(what)}.` : ''].filter(Boolean).join('\n') });
      if (r.fromSug?.key === 'q' && S.sug) { S.sug = null; dropSugParam(); last.facts = ''; }
      S.rcOpen = false; S.rc = null;
      const apBack = wasApproved && kinds.length && CTX.store.get().videos.find(x => x.id === S.vid)?.approvedVariantId !== t2.id ? backWords(v.id, t2) : '';
      say(setFlash(t2, kinds.length ? `Take ${label} is now version ${t2.version}. Being made again: ${stageList(remakesFor(kinds))}. Everything else is kept.${apBack}` : 'Request saved. Nothing in the take changed: RICHARD\'s AI is not switched on to act on a written request.', { remake: !!kinds.length }));
      paintDetail(); focusSeen(root.querySelector('[data-region="review"] [data-focus]'));
      return;
    }
    const fid = form.dataset.fixform; if (!fid) return;
    const f = t.findings.find(x => x.id === fid), x = S.fix; if (!f || !x) return;
    const wasApproved = v.approvedVariantId === t.id, kind = x.kind || fixKind(f, x.mode), cn = (s) => [...String(s || '').trim()].length;
    /* R26: which button sent the line form: Save, or Save, I checked it (with its reason) */
    const vouch = kind === 'line' && e.submitter?.dataset?.act === 'vouch', why = String(x.reason || '').replace(/\s+/g, ' ').trim();
    let ok = false, what = '', vouchNow = false;
    if (kind === 'fine') {
      if (!x.reason.trim()) { formError(form, 'Say in a few words why it is fine.', '[data-k="fx-reason"]'); return; }
      A.resolveFinding(v.id, t.id, f.id, 'Marked as fine: ' + x.reason.trim()); ok = true;
    }
    else if (kind === 'say') { if (!x.word.trim() || !x.sayAs.trim()) { formError(form, 'Fill in the word and how to say it.', x.word.trim() ? '[data-k="fx-say"]' : '[data-k="fx-word"]'); return; } ok = A.addPronunciation(v.id, t.id, x.word.trim(), x.sayAs.trim()); what = `how to say “${x.word.trim()}” (as “${x.sayAs.trim()}”)`; }
    else if (kind === 'source') { if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(x.url.trim())) { formError(form, 'Paste the full link to the source, starting with https://', '[data-k="fx-url"]'); return; } ok = A.setClaimSource(v.id, t.id, f.claimId, { url: x.url.trim(), title: x.title.trim() || x.url.trim(), publisher: x.publisher.trim() }); const cl = t.claims.find(c => c.id === f.claimId); what = `a source for “${clipWords(cl?.text || '', 60)}” (${clipWords(x.title.trim() || x.url.trim(), 60)})`; }
    else if (kind === 'line') {
      /* only the line you wrote: the rest of the title, description or cover stays as it is */
      const L = x.line, p = L && pd('withLine')?.(t, L, x.text), nw = String(x.text || '').replace(/\s+/g, ' ').trim();
      if (vouch && !why) { formError(form, 'Say in a few words how you checked it, for example: I checked it against NASA. Or press Save to change the line without vouching for it.', '[data-k="fx-why"]'); return; }
      if (vouch && !nw) { formError(form, 'An empty line has nothing to vouch for. Write the line, or press Save to take it out.', '[data-k="fx-text"]'); return; }
      if (!p && !(vouch && L && nw === String(L.sentence).replace(/\s+/g, ' ').trim())) { formError(form, L && nw === String(L.sentence).replace(/\s+/g, ' ').trim() ? `These are the same words as now. ${why ? 'To vouch for them as they are, press Save, I checked it. Or change' : 'Change'} them, leave the box empty to take the line out, or press Cancel.` : `This line is no longer in ${L?.the || 'the text'}. Press Cancel.`, '[data-k="fx-text"]'); return; }
      if (p?.title != null && !p.title.trim()) { formError(form, 'A take needs a title. Write new words for this line.', '[data-k="fx-text"]'); return; }
      if (p?.title != null && p.title.length > 100) { formError(form, `The title would be ${p.title.length} characters; 100 is the most. Use fewer words.`, '[data-k="fx-text"]'); return; }
      if (p?.thumbnail && coverTooLong(p.thumbnail.text)) { formError(form, `The cover text would be ${cn(p.thumbnail.text)} characters; ${COVER_MAX} is the most. Use fewer words so none is cut.`, '[data-k="fx-text"]'); return; }
      if (p?.description != null && p.description.length > 5000) { formError(form, `The description would be ${p.description.length.toLocaleString()} characters; 5,000 is the most.`, '[data-k="fx-text"]'); return; }
      if (vouch) {
        /* "Save, I checked it": the engine changes the line and keeps your reason (production-demo.js saveCheckedLine); the same
         * words are marked "Checked by you" at once, new words once the final checks of the new version have run */
        const save = pd('saveCheckedLine');
        if (!save) { formError(form, 'Vouching is not available on this page yet. Press Save, then Mark as fine on the check with your reason.', '[data-k="fx-why"]'); return; }
        const r = save(A, v, t, L, x.text, why);
        if (!r?.ok) { formError(form, r?.error || 'Nothing changed. Edit the words, or press Cancel.', /how you checked/i.test(r?.error || '') ? '[data-k="fx-why"]' : '[data-k="fx-text"]'); return; }
        if (!r.patch) {
          S.fix = null; paintDetail(); focusSeen(root.querySelector('[data-region="checks"] [data-focus]'));
          say(`Checked by you: your line in ${L.the}. Your reason is kept with the check, in the claims list and in the take's history.`); return;
        }
        ok = true; what = r.what || `${L.the}: your line, checked by you`; vouchNow = true;
      } else {
        ok = A.setTakeMeta(v.id, t.id, p);
        what = nw ? `${L.the}: your line “${clipWords(L.sentence, 60)}” changed to “${clipWords(nw, 60)}”` : `${L.the}: your line “${clipWords(L.sentence, 60)}” taken out`;
      }
    }
    else if (kind === 'stale') {
      /* only the fields the check names, and only those you changed: one new version */
      const fs = x.fields || [], meta = {}, first = fs.includes('title') ? '[data-k="fx-mtitle"]' : fs.includes('cover') ? '[data-k="fx-mcover"]' : '[data-k="fx-mdesc"]';
      if (fs.includes('title')) { const tt = String(x.mTitle || '').trim(); if (!tt) { formError(form, 'A take needs a title.', '[data-k="fx-mtitle"]'); return; } if (tt !== t.title) meta.title = tt; }
      if (fs.includes('cover')) { if (coverTooLong(x.mCover)) { formError(form, `The cover text is ${cn(x.mCover)} characters; ${COVER_MAX} is the most. Shorten it so no word is cut.`, '[data-k="fx-mcover"]'); return; } if (String(x.mCover || '').trim() !== t.thumbnail.text) meta.thumbnail = { text: String(x.mCover || '').trim() }; }
      if (fs.includes('description') && String(x.mDesc ?? '') !== t.description) meta.description = String(x.mDesc ?? '');
      if (!Object.keys(meta).length) { formError(form, 'Nothing changed yet. Write new words, or press Cancel and then Keep them if they still fit.', first); return; }
      ok = A.setTakeMeta(v.id, t.id, meta);
      what = list([meta.title != null && 'the title', meta.description != null && 'the description', meta.thumbnail && `the cover text (changed to “${meta.thumbnail.text}”)`].filter(Boolean));
    }
    else if (kind === 'title') { if (!x.text.trim()) { formError(form, 'Write a title.', '[data-k="fx-text"]'); return; } ok = A.setTakeMeta(v.id, t.id, { title: x.text.trim() }); what = 'the title'; }
    else if (kind === 'cover') { if (coverTooLong(x.text)) { formError(form, `The cover text is ${cn(x.text)} characters; ${COVER_MAX} is the most. Shorten it so no word is cut.`, '[data-k="fx-text"]'); return; } ok = A.setTakeMeta(v.id, t.id, { thumbnail: { text: x.text.trim() } }); what = `the cover text (changed to “${x.text.trim()}”)`; }
    else if (kind === 'desc') { ok = A.setTakeMeta(v.id, t.id, { description: x.text }); what = 'the description'; }
    else if (kind === 'scene' && f.sceneId) { if (!x.text.trim()) { formError(form, 'A scene needs some words.', '[data-k="fx-text"]'); return; } ok = A.editScene(v.id, t.id, f.sceneId, x.text.trim()); what = `the words of scene ${t.scenes.findIndex(s => s.id === f.sceneId) + 1}`; }
    if (!ok) { formError(form, 'Nothing changed. Edit the text, or press Cancel.', kind === 'source' ? '[data-k="fx-url"]' : kind === 'stale' ? '.input' : '[data-k="fx-text"]'); return; }
    const t2 = curTake(CTX.store.get().videos.find(y => y.id === S.vid));
    /* R22: a change made from the final checks is kept with the take's feedback like one made under Request changes, so its
     * history lists every version you made (version 3's title fix used to show only in the activity log) */
    if (kind !== 'fine' && what) A.saveFeedback({ videoId: v.id, variantId: t.id, version: t2.version, requestChanges: true, note: `Changed: ${what}, from the final checks.` });
    S.fix = null; const msg = kind === 'fine' ? '' : `Changed. Take ${t2.label} is now version ${t2.version}; the final checks run again when the steps that use it are made.${vouchNow ? ' Your new line is then marked “Checked by you” with your reason.' : kind === 'line' ? ' They ask about your new line too: add a source, or say you checked it.' : ''}${wasApproved && CTX.store.get().videos.find(y => y.id === S.vid)?.approvedVariantId !== t2.id ? backWords(v.id, t2) : ''}`; setFlash(t2, msg, { remake: true });
    paintDetail(); focusSeen(root.querySelector('[data-region="checks"] [data-focus]'));
    say(x.mode === 'fine' ? 'Marked as fine. Your reason is kept with the check.' : msg);
  });
}
function onVoices() { const n = speechSynthesis.getVoices(); if (n.length !== voices.length) { voices = n; if (S && root?.isConnected) paintDetail(); } }
function onNarrow() { if (root?.isConnected && S) { orderMain(); player?.layout?.(); } }
let grownAt = 0;   // the page width the description boxes were last measured at: a new width wraps their text again
function onResize() {
  if (!root?.isConnected) return; if (isNarrow() !== narrowNow) onNarrow(); stickCheck();
  const w = root.clientWidth; if (w !== grownAt) { grownAt = w; growIn(root); }
}
const onWinResize = onResize;

/** R64 self check (the owner's rule: nothing from the demo is downloaded). Renders the Video file card from a fresh copy of the demo
 *  data (no storage read or written, nothing drawn on screen), with this take's file kept in this page under a self-check id:
 *  in the demo there is no a[download], no Save, and no sentence that asks him to save; in his own workspace Save is there.
 *  Returns { ok, pass, fail }. */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  const wasS = S, ID = 'var_r64_selfcheck';
  try {
    if (!S) S = { open: new Set(), sound: {} };
    await seedsReady;
    const F = await import('../fixtures.js'), C = await import('../contracts.js'), d0 = F.demoWorkspace();
    if (PD.ready?.then) await PD.ready;
    /* the example project's takes, made and finished on this copy (as publish-demo.js's self check does) */
    { const vx = d0.videos.find(x => x.id === 'vid_d6') || d0.videos.find(x => x.seed) || d0.videos[0];
      if (vx && !vx.variants.some(x => playable(x)) && typeof PD.buildTakes === 'function') {
        vx.variants = PD.buildTakes(vx, d0);
        for (const t of vx.variants) for (const st of STAGES) t.stages[st] = C.stageState({ status: JOB.DONE, version: t.version, updatedAt: new Date().toISOString() });
      } }
    const v0 = d0.videos.find(v => v.variants.some(x => playable(x))); if (!v0) { fail.push('R64 Studio: no demo take that plays'); return { ok: false, pass, fail }; }
    const t0 = v0.variants.find(x => playable(x));
    const mk = (mode, demoFile) => {
      const doc = JSON.parse(JSON.stringify(d0)); doc.mode = mode;
      const v = doc.videos.find(x => x.id === v0.id), t = v.variants.find(x => x.id === t0.id); t.id = ID; v.id = 'vid_r64_selfcheck';
      t.sound = { kind: 'none', key: '', at: '2026-12-11T15:40:00.000Z' };
      t.file = { at: '2026-12-11T15:40:00.000Z', version: t.version, picture: exf('filePicture')?.(t) || '', engine: EX.EXPORT?.engine || '', name: 'self-check-take-a-novoice-demo.mp4', bytes: 31.2e6, sec: 49,
        width: 1080, height: 1920, fps: 30, codec: '', sound: 'none', soundLabel: 'None: pictures and captions only', soundKey: '', soundAi: null, savedAt: null, demo: demoFile };
      return { doc, v, t };
    };
    const parse = (h) => { const tp = document.createElement('template'); tp.innerHTML = h; return tp.content; };
    const SAVE_ASK = /save it|press Save|not saved yet|\bNot saved\b(?! to your computer)|Save the older|Make it again to save/i;
    const strip = (x) => x.replace(DEMO_WORDS().card, '').replace(DEMO_WORDS().elsewhere, '');
    const seen = (c) => { const m = SAVE_ASK.exec(strip(c.textContent)); return m ? ` (found “${strip(c.textContent).slice(Math.max(0, m.index - 60), m.index + 40)}”)` : c.textContent.includes(DEMO_WORDS().watch) ? '' : ` (no demo sentence: ${c.querySelector('[data-k="ex-state"]')?.textContent || ''})`; };
    if (exf('keepsFileFor')?.(ID)) { pass.push('R64 Studio (note): skipped: this page keeps a file under the self-check id'); return { ok: !fail.length, pass, fail }; }
    /* not kept in this page */
    { const { doc, v, t } = mk('demo', true), c = parse(fileHtml(doc, v, t));
      ok(!c.querySelector('a[download], [data-exsave]') && !SAVE_ASK.test(strip(c.textContent)) && c.textContent.includes(DEMO_WORDS().watch), `R64 Studio card (demo, file no longer in this page): no Save, no a[download], says it is for watching only${seen(c)}`); }
    /* kept in this page: Watch only in the demo; Save in his own workspace */
    try {
      const { doc, v, t } = mk('demo', true);
      exf('holdFile')?.(ID, { blob: new Blob(['x'], { type: 'video/mp4' }), name: t.file.name, at: t.file.at, version: t.version, videoId: v.id, label: t.label, sec: 49, sound: 'none' });
      const c = parse(fileHtml(doc, v, t));
      ok(!!c.querySelector('[data-exwatch]') && !c.querySelector('a[download], [data-exsave]') && !SAVE_ASK.test(strip(c.textContent)) && c.textContent.includes(DEMO_WORDS().watch),
        `R64 Studio card (demo, file in this page): Watch the file, and no a[download] anywhere in the card${seen(c)}`);
      const L = mk('live', false), cl = parse(fileHtml(L.doc, L.v, L.t));
      ok(!!cl.querySelector('a[download][data-exsave]') && /Save to this computer/.test(cl.textContent), 'R64 Studio card (his own workspace): Save to this computer stays');
      const P = mk('live', true), cp = parse(fileHtml(P.doc, P.v, P.t));
      ok(!cp.querySelector('a[download]'), 'R64 Studio card: a file made from demo data has no Save even outside the demo');
    } finally { exf('releaseFile')?.(ID); }
  } catch (e) { fail.push('R64 Studio self check stopped: ' + (e?.message || e)); }
  finally { S = wasS; }
  return { ok: !fail.length, pass, fail };
}

export default {
  title: 'Studio',
  render(el, ctx) {
    CTX = ctx; root = document.createElement('div'); root.className = 'st-root'; el.append(root);
    player = null; playerSig = ''; last = {};
    const id = ctx.params[0];
    wire(); warmEstimate();
    if (!id) {
      S = null; const paintList = () => { const h = listHtml(CTX.store.get()); root.innerHTML = h; last.list = h; fillCovers(root); };
      paintList(); seedsReady.then(() => { if (root?.isConnected && !S && listHtml(CTX.store.get()) !== last.list) paintList(); }); return;
    }
    const v = ctx.doc.videos.find(x => x.id === id);
    /* a video opens at its top, with the player in view: the router would put back where this address was last scrolled to,
     * which was deep in the steps (and on a phone, a place measured at a computer's width). A link to a check still jumps there. */
    if (!ctx.query.finding) try { sessionStorage.removeItem('scroll:' + location.hash); } catch { /* storage off */ }
    if (!S || S.vid !== id) S = v ? freshState(id, v, ctx.query) : { vid: id, takeId: '', open: new Set(), compare: false, fb: blankFb(), rcOpen: false, rc: null, fix: null, approveTry: '', flash: null };
    S.flash = null; S.fbErr = '';   // "Feedback updated." belongs to the moment it was done, not to a later visit
    /* Wave 5: Live's suggestion for a video not sent yet (?suggest=<field>&text=<words>): shown only, never applied by opening */
    if (v && SUG_FIELD[ctx.query.suggest] && String(ctx.query.text || '').trim()) S.sug = { vid: id, field: ctx.query.suggest, text: String(ctx.query.text).trim().slice(0, 5000), xp: String(ctx.query.xp || '').slice(0, 40), drv: String(ctx.query.drv || '').slice(0, 60) };
    const pickTake = (tid) => { if (S.takeId !== tid) { S.takeId = tid; resetTakeState(); } };
    if (v && ctx.query.take && v.variants.some(x => x.id === ctx.query.take)) pickTake(ctx.query.take);
    const fq = ctx.query.finding && v?.variants.find(t => t.findings.some(f => f.id === ctx.query.finding));
    if (fq) pickTake(fq.id);
    if ('speechSynthesis' in window) { voices = speechSynthesis.getVoices(); speechSynthesis.addEventListener?.('voiceschanged', onVoices); }
    ro?.disconnect(); ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
    ro?.observe(root); window.removeEventListener('resize', onWinResize); window.addEventListener('resize', onWinResize);
    seedsReady.then(() => { if (root?.isConnected && S?.vid === id) { last.wait = ''; paintDetail(); } });
    paintDetail();
    if (pendingSay) { const m = pendingSay; pendingSay = ''; setTimeout(() => say(m), 400); }
    /* a link to a check jumps there. Otherwise the page opens with focus at its top, as every page does (the router focuses the
     * page): R22, it used to focus the selected take's card, so the first Tab skipped the skip link, the player and the scenes */
    if (fq) setTimeout(() => { const n = root?.querySelector(`#f-${CSS.escape(ctx.query.finding)}`); if (n) jumpTo(n, n, 'center'); }, 80);
    /* Wave 7: &panel=file goes to the Video file card and focuses its heading */
    else if (v && ctx.query.panel === 'file') setTimeout(() => { if (!root?.isConnected || !S) return; const n = root.querySelector('[data-anchor="file"]'); if (n) jumpTo(n, n.querySelector('[data-focus]')); }, 80);
    /* R28: a link to a take that stopped at a step (Overview's "Retry it in Studio") lands on the frame's Retry button, in view,
     * with focus on it: on a phone that button used to sit about 1.6 screens down, and focus went to the page */
    else if (v && ctx.query.take && ctx.query.take === S.takeId) setTimeout(() => {
      if (!root?.isConnected || S?.takeId !== ctx.query.take) return;
      const p = root.querySelector('[data-region="player"]'), b = p?.querySelector('[data-a="retry"]');
      if (!b || b.hidden) return;
      if (playerOffScreen(p)) p.scrollIntoView({ block: 'start', behavior: 'auto' });
      if (player?.focusRetry?.()) { const t = curTake(CTX.store.get().videos.find(x => x.id === S.vid)), s = player.state().stopped; say(`Take ${t?.label || ''} stopped at ${STAGE_WORDS[s] || s}. Retry runs only that step again.`); }
    }, 80);
  },
  update(el, ctx, why) {
    CTX = ctx; if (!root?.isConnected) return;
    if (why === 'audit' || why === 'status') return;
    if (!S) {   // the list: repaint only when it changed, keep focus on the same row
      const h = listHtml(ctx.doc); if (h === last.list) return;
      const fk = root.contains(document.activeElement) ? document.activeElement.dataset?.k : '';
      root.innerHTML = h; last.list = h; fillCovers(root); if (fk) root.querySelector(`[data-k="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true });
      return;
    }
    paintDetail();
  },
  destroy() {
    try { flushMoney({ paint: false }); } catch (e) { console.warn('what this Short earns from could not be saved', e); }   // a name typed just before leaving is kept
    closeDlgs();   // R34: a dialog of this page never stays over the next one (it closes with its first, safe choice)
    try { MK?.ac?.abort(); } catch { /* already stopped */ } MK = null; SUMS.clear(); SHOWN.clear();   // Wave 7: leaving the page stops a file being made. R62: a made file stays in this page (export.js holdFile) until the page is closed or reloaded
    const w = player?.state?.()?.watched; if (w) queueMicrotask(() => noteWatch(w));
    player?.destroy(); player = null; root = null; ro?.disconnect(); ro = null; window.removeEventListener('resize', onWinResize);
    if ('speechSynthesis' in window) speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
  }
};
