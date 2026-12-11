/* Tubeline workspace: the demo production engine (builder D1; reworked for short vertical videos in round 15).
 *
 * Tubeline makes short vertical videos (9:16) for YouTube Shorts and TikTok only (owner, 2026-12-07; docs/SHORTS-BRIEF.md).
 *
 * What it is: a simulation that really runs. Takes of a seed project (js/seed/<key>.js) move through the stages one at a
 * time while this page is open, sped up (about a minute for all three short takes), and every step is saved through
 * store.ACTIONS.patchStage, so a reload resumes it. Nothing runs while the page is closed. Nothing is charged: every cost is
 * a Tubeline estimate from list prices, with its basis and arithmetic written out, next to an actual charge of $0.00.
 *
 * Exports (see docs/WAVE3-BRIEF.md and docs/SHORTS-BRIEF.md):
 *   startEngine(store), stopEngine(), ready, seedFor(video), buildTakes(video, doc), estimate(video, doc),
 *   estimateSummary(est, doc), runChecks(take, doc), hashFor(take, stage), takeSeconds(take), learnedPreferences(doc),
 *   suggestFirst(video, doc), costText(line), versionSteps(take), remakesFor(kinds), requestState(f, take),
 *   lengthRange(profile, video), lengthCheck(take, doc), answerWords(profile), cuesFor(take), takeStatusWords(take, video),
 *   demoRun(seed), selfCheck(seed?)
 *   R17, for Studio: claimBadge(claim, take, video), claimSummary(take, video), scriptNote(take, video), humanWhat(what)
 *   (say a claim, the claim count, the script line and a version's change the same way as the final checks do).
 *   R22, for Studio: findingActions(f, take, video) (the buttons a claim without a source or a line you wrote should offer).
 *   R18: HOOK_RULE and checkedWords(doc) (the one wording of the hook rule and of what the final checks look at, for the line
 *   under them) and sayExample(take, video) (an example word for the pronunciation box, from the take's own script).
 *   A "Mark as fine" reason stays with a finding that goes away and comes back word for word (read back from the activity).
 *   R19: treatmentNow(take, video) and provenanceNow(take, video) (the hook, the plan and "Where everything came from" for the
 *   version shown: words you changed are marked as yours, with their version, and never as checked); scriptNote now says
 *   "Version N has words edited by you (scene X) that Tubeline did not check"; a narration speed other than 1x is a final check
 *   ("Look at this"), so every count includes it; openLooks(take) and approveNote(take) (the "Look at this" checks still open, in
 *   one line for the Approve area); takeStatusWords counts them too ("ready, 2 to look at").
 *   R20: what you write in the title, description and cover text is read like scene words (metaReview): a sentence the example
 *   did not have is set against this take's sources and checked scenes. A number no claim says, or a statement whose words no
 *   claim or checked scene says, becomes a claim without a source ("Add a source"); a sentence that seems to say the opposite
 *   of a checked scene ("the seasons stay") needs you on the field itself ("Fix it"). The description's Sources list is set
 *   against the sources the claims use. After new scene words, the description is flagged only for what it says from THAT
 *   scene's old words (never a word other scenes also use). The note on an approved take needs you only when something new
 *   needs you; a new "Look at this" stays a look. The length finding gives the real ratio ("about 3.3 times as long").
 *   styleTags(take, video) gives a take's style tags from its seed (what "Watch first" and What RICHARD learned use).
 *   R21: words are compared as whole words and numbers as whole numbers ("ninety-three" is 93, never "three"), and filler verbs and
 *   adjectives ("Means", "Extra") are never main words. The title is asked about after new scene words only when it says a word or
 *   number you took out; otherwise a note says nothing in it matched. A duration is the video's length only when the line says so
 *   ("in 60 seconds", "a 45-second video"); "people would notice within 5 minutes" is a number to source. The sources note says its
 *   numbers rule is about the scene words and names a number you wrote that no source backs. A "Mark as fine" on the length stays
 *   when new words leave the take no further from your answer; otherwise the check says why it asks again. metaLine(f, take,
 *   video) and withLine(take, line, text) let Studio offer "Change it" (one line of the title, description or cover) on every
 *   finding about a line you wrote; sceneWordRange(dur) gives the words that keep a scene at its length.
 *   R22: the title, the description and the picture read what you took out of a scene the same way (staleHits): whole words and
 *   numbers, quoted as written, measured against the whole take after the edit. A word gone from the take is quoted (a look); one
 *   another scene still says is said to be still said there ("scene 8 still says them"); words only put in read as added. A small
 *   count in a line you wrote ("7 Big Changes", "Seven") is backed only by a checked line about the same thing, so the title, the
 *   cover and the description give one verdict. A re-check names the old words' source with its link, and the description's Sources
 *   list does not call that source unused while the re-check can add it back. "Where everything came from" and the script line say
 *   whether your words wait for a re-check or have a source you added. findingActions(f, take, video) lists the ways out of a claim
 *   without a source or a line you wrote (Add a source, Change it or Change scene N's words, Mark as fine) for Studio's buttons.
 *   R23: the title and the description get the same level for the same situation after new scene words: a word you took out that
 *   another scene still says is a look for both, named with that scene's own words ("scene 8 still says them (“…means a giant
 *   wave...”)"), the text's own line quoted apart; nothing taken out is a note for both. A changed scene's picture needs you only when
 *   it shows something you took out, otherwise it is a look. A title or cover line that is not a question or an instruction is read
 *   as a statement (headlines leave out "is"), so it gets the same Needs you and three ways out as a description line. A word that
 *   does not match is said as Tubeline's word match ("Tubeline could not match “x”"), never as what a source says; every word on a
 *   picture counts as a picture label; a number with a unit ("50 times") needs a checked line with that unit, and a number said
 *   only about something else names where ("claim 6 says 10, in “…”"). The cover fit check splits "8-hour" like the other checks.
 *   changeCosts(video) (also estimateSummary(...).changes) says which take's changes would cost more for real.
 *   R24: ONE rule for the title, the description and the cover text (checkMetaLine, called for every line of all three). A line
 *   is classed once (lineKind): a question, or an instruction ("Make the Moon vanish with a ball") claims nothing; everything
 *   else is a statement (a phrase with no verb, any tense), and so is what an instruction says after "and" or "then" ("…, and
 *   volcanoes erupt"). A statement with a number or a main word no claim, checked scene or picture label backs is one claim
 *   without a source, worded the same in every field, with the same three ways out; a question or instruction with words
 *   Tubeline could not match is the same look everywhere, with one sentence (CLAIMS_NOTHING). The title's separate "does not
 *   match the video" check and the cover's "does not match the script" check are gone (the claim says it). Length and count
 *   words ("under a minute", "in 30 seconds", "Three Myths") in any line, the example's own included, are set against the take
 *   as it runs (effSeconds: the longer of the planned cut and the narration estimate) and its scenes: a mismatch needs you, with
 *   Change it and Mark as fine. The safety net (metaStale): when scene words or the length change after the title, description
 *   and cover text were written, ONE check ('meta_stale') needs you: "Written for version N … The video changed since: …
 *   Read … again", until you keep them (Mark as fine: findingActions offers "Keep them" with its reason) or change them; it
 *   replaces the per-field "written before" checks. lengthCheck and limitCheck measure effSeconds too, so a slow voice that runs
 *   long is never called fine. A changed scene's picture quotes only words a viewer can see on it (visibleWords, from the
 *   player's drawing), and says what it was drawn for when the frame does not show those words. findingKind(f, take, video)
 *   says which of these a finding is ('meta_claim', 'meta_length', 'meta_contra', 'meta_look', 'meta_stale'): contracts keeps
 *   no extra field on a finding. Also exported: narrationRate(take), effSeconds(take).
 *   R25: a line you write that uses the take's own words but turns one round ("Earth Does Not Circle the Sun" where scene 5 says
 *   "Earth still circles the Sun"; "No Moon, Still Eclipses" where it says "no eclipses") is a line no claim backs (turnedRound):
 *   the same claim without a source, Needs you and three ways out as any other, in all three fields. So is one that seems to say the
 *   opposite of a checked scene (it was a field check with no "Add a source"; 'meta_contra' is no longer made). "No", "without"
 *   and "none" turn only the thing after them ("…without the Moon" is about the Moon). A line ends at a line break as well as at a
 *   full stop (sentences, descBody, withLine), so "Exploded Moon" on its own line is quoted and changed as that line only. A word
 *   or number you took out of a scene that its picture still shows needs you, judged on that scene alone, in one sentence ("Scene
 *   1's picture still shows “FALSE”, but its words now say “True.”"). The hook is measured by hookCheck, one reading for the final
 *   checks and the take's plan (treatmentNow): where scene 1's question really is, in words and seconds, and a long opener is a
 *   look even when it starts with a question. Length needs you beyond a third either way of the answer (lengthRange needLo,
 *   needHi; blockLo and blockHi stay the half lines richard.js words). The "Written for version N" check is not pinned to a moment.
 *   R26 (replaces the word matching of R20 to R25 for lines YOU write): Tubeline cannot reliably understand sentences, so it no
 *   longer judges them. Every line of the title, description or cover text that is not word for word the example script's own
 *   line is ONE "Needs you", worded the same in all three fields (OWN_LINE: "You wrote this line. Tubeline does not check facts you
 *   write, so it cannot tell whether it is true."), with Add a source, Change it and Mark as fine, and a claim "Written by you, no
 *   source" in the claims list. The one exception is a question whose words are all said in the example script's scenes
 *   (QUESTION_LINE, a note; removed in R27). saveCheckedLine(A, video, take, line, text, reason) is "Save, I checked it": new words make one new
 *   version and its final checks mark the line "Checked by you: <reason>"; the same words are marked at once (store.resolveFinding).
 *   The reason is kept in the activity, on the check and on the line's claim; checkedLineEvents(doc, video, take) gives the rows
 *   for the take's history, ownLines(take, video) your lines and what was decided on each. Every line, yours or the example's,
 *   keeps the length and count checks, and the "written for version N" check. Final checks written by older rules run again at
 *   once (CHECK_RULES in the preflight hash). A changed scene's picture names every word and number drawn on it that the new words
 *   no longer say, numbers with their unit ("85°", "0°"), and what took their place ("its words now say “forty-five”"). A verdict, a "no …" or a number you
 *   take out of one scene that another scene still says (scene 8's "two false" after scene 1's "False" became "True") is a look
 *   on that other scene ('scene_agree').
 *   R27: the question exception is gone. A question you write ("Why Is the Moon Not Drifting Away From Earth?", "No Moon?") can
 *   say the opposite of a sourced scene as easily as a statement can, so EVERY line of the title, description or cover text that
 *   is not word for word the example script's own line for that field needs you, with Add a source, Change it and Mark as fine,
 *   and a claim "Written by you, no source". The only line let through is Tubeline's own checked line. The title and cover note
 *   still says their lengths were checked when a line is yours (only the length, and it says so). A description with no Sources
 *   list (or one that names none of the sources the claims use) needs you. A "no …" or "not …" you take out is quoted to its first
 *   main word ("not the Moon", never "not the"), and the check on another scene that still says it quotes that scene's sentence.
 *   The checks that read your answers, Research and the TikTok connection run again inside the very change that made them out of
 *   date (startEngine listens to the store), so a length check never quotes an answer Settings no longer has.
 *   R28: which lines are yours is a plain line diff, never parsing (fieldUnits). Each field is cut into lines, and each line into
 *   sentences, wherever it sits: the description's paragraphs, its Sources list, its hashtag line and anything after it. Every
 *   sentence that is not word for word in Tubeline's own text for that field (as many times as Tubeline wrote it) is yours: one
 *   Needs you, the claims row, approval held back. On a hashtag line, Tubeline's own hashtags are left alone and every other run of
 *   words on it is yours (a changed hashtag, "#scienceathomeWhat", a sentence after the hashtags); a hashtag that is Tubeline's
 *   with letters joined onto it is also a look that names the join. A Sources entry you add is yours (Needs you), never only a
 *   look that "no claim uses" it. Change it (withLine) and "Save, I checked it" find the line by where it sits, so a line in the
 *   Sources list or after the hashtags is changed in place. metaLine and ownLines also give `place` ("in the Sources list", "on
 *   the hashtag line", "after the hashtags"). writtenForFields(take, video) gives the version each field was written for by the
 *   rule of the "Written for version N" check (the example's own words: version 1; yours: the version you last changed them in),
 *   so Studio's card and the check can name the same number. lengthRange gives withinWords and spreadWords: at 15 seconds the range cannot go
 *   lower ("up to 3 seconds over, and never under 15 seconds, the shortest length setup offers"), never "3 seconds either way".
 *   With YouTube Shorts and TikTok both, the estimate has a "Music for TikTok: Not priced yet" line, so the total names it.
 *   R29: ElevenLabs' $0.08 per 1,000 characters and $6 Starter plan are never called "the listed price" as if read today: the cost
 *   lines, the total, the budget line and the note each say they are from its billing page as Tubeline noted it on 6 Dec 2026, not
 *   checked since (RATE_SRC, PRICES_NOTE). A length you marked as fine keeps your reason word for word after "Marked as fine: "
 *   (only a "(kept …)" tail of KEPT_RE after it), which shell.js reads to show it on Publishing, Overview and Live.
 *   R30: no cut leaves a bracket or a quote open. clip cuts between words and closes what it cut into ("(Parks…)"); a publisher's
 *   name is said whole or without its brackets (clipName: the re-check said "from Christmas Island National Park (Parks…, at
 *   https://…"); a claim's note names its old sources like pageName ("“Red crab migration” from Christmas Island National Park
 *   (Parks Australia)", never brackets in brackets) and fits in 300 characters without a hard cut; a quoted change keeps its
 *   brackets in pairs (pairUp: "“(and many other animals) march to…”", never "“and many other animals) march…”").
 */
import { sentencesOf, endsWithQuestion, openingKind, STAGES, JOB, SEVERITY, DEPENDS, PLATFORMS, PLATFORM_NAMES, SHORT_LIMIT_SEC, workspace as workspaceRec, video as videoRec, variant as variantRec, stageState, preflightFinding, costLine, claim as claimRec, feedback as feedbackRec } from './contracts.js';
/* a namespace import: richard.js is being reworded in parallel, and a missing name must never stop this module loading */
import * as RICHARD from './richard.js';
/* R40: the ONE judge of a title already used, shared with Publishing (publish-demo.js) */
import * as TITLES from './titles.js';
/* Wave 6: the ONE judge of what a Short earns from, the disclosure it needs and the link words viewers can't tap (money.js), shared
 * with Publishing (publish-demo.js). A namespace import: money.js is written in parallel, and a missing name never stops this loading */
import * as MONEY from './money.js';
/* R51: the Money route's own suggested words (money-data.js: words and sources only, no imports), for tubelineMoneyLines */
import * as MDATA from './money-data.js';

/* ---------- seeds and the player: loaded once; a missing seed only means the example project cannot start ---------- */
const SEEDS = {};
let PLAYER = null;                                   // player.js: the final checks read captions exactly as the player draws them
export const ready = Promise.all([
  import('./seed/moon.js').then(m => { if (m?.SEED?.key) SEEDS[m.SEED.key] = m.SEED; }).catch(e => console.warn('The example project could not be loaded', e)),
  import('./player.js').then(m => { PLAYER = m; }).catch(e => console.warn('The player could not be loaded; captions are timed by the same rule here', e))
]).then(() => undefined);
/** For a future seed (or a test in the console): make it available to seedFor. */
export function registerSeed(seed) { if (seed?.key && Array.isArray(seed.takes)) { SEEDS[seed.key] = seed; } }
/** The hand-made seed project for a video, or null (then its scripts need RICHARD's AI). */
export const seedFor = (video) => (video && video.seed && SEEDS[video.seed]) || null;

/* ---------- the owner's answers ---------- */
const MIN_SEC = 15;                                   // the shortest length setup offers
const YT_LIMIT = SHORT_LIMIT_SEC?.youtube || 180;      // YouTube Shorts: up to 3 minutes (contracts.js)
const platformsOf = (p, video) => { const l = Array.isArray(p?.platforms) && p.platforms.length ? p.platforms : Array.isArray(video?.platforms) && video.platforms.length ? video.platforms : PLATFORMS; return PLATFORMS.filter(x => l.includes(x)); };
/** The owner's "where and how long" answer word for word, as Settings shows it (richard.js formatLabel). */
export function answerWords(p = {}) {
  const f = typeof RICHARD.formatLabel === 'function' ? RICHARD.formatLabel(p) : '';
  return f || `${platformsOf(p).map(x => PLATFORM_NAMES[x]).join(' and ')}, ${Number(p.lengthSec) || 45} seconds`;
}
const BUDGET_VIDEO = () => (Array.isArray(RICHARD.BUDGET_VIDEO) ? RICHARD.BUDGET_VIDEO : []);
const BUDGET_MONTH = () => (Array.isArray(RICHARD.BUDGET_MONTH) ? RICHARD.BUDGET_MONTH : []);

/* ---------- timing: about a minute for all three short takes ---------- */
const TICK_MS = 500;
const BASE = { script: 2.5, facts: 3, storyboard: 2, visuals: 4, narration: 4.5, captions: 1.5, assembly: 3.5, metadata: 1.5, preflight: 1.5 };   // seconds at Take A's pace
const PACE = { A: 1, B: 1.35, C: 1.9 };          // staggered so Take A is ready first and can be watched while B and C run
const RERUN = 0.5;                               // a stage made again after a change is quicker
/** Seconds the demo spends on one stage of one take. */
export function stageSeconds(take, stage) {
  const st = take.stages?.[stage] || {};
  return Math.round(BASE[stage] * (PACE[take.label] || 1.6) * (st.version > 0 ? RERUN : 1) * 10) / 10;
}

/* ---------- prices (docs/PROVIDERS.md) ---------- */
const WPS = 2.5, CHARS_PER_WORD = 6;              // the example scripts are timed at about 2.5 words a second
const ELEVEN_PER_1K = 0.08, STARTER_PRICE = 6;
/* the prices above are as written in Tubeline's provider notes (docs/PROVIDERS.md, the ElevenLabs row, from its billing page
 * https://elevenlabs.io/docs/overview/administration/billing, checked 6 Dec 2026); nothing here looks them up live.
 * A plan's monthly character allowance is NOT used in any figure: the provider notes and the guide's Channel plan give
 * different sizes for Starter, so the estimate says only what is sure (the overage arithmetic and the $6 price both agree on).
 * R29: a reviewer could not check either figure, and nobody has looked again since 6 Dec 2026, so no screen calls $0.08 "the
 * listed price" as if read today: every place a figure is used says where it came from and when (RATE_SRC, PRICES_NOTE,
 * estimateSummary), in the same words. */
const PRICE_DATE = '6 Dec 2026';
const RATE_SRC = `Rate: ElevenLabs' billing page, noted ${PRICE_DATE}, not checked since.`;
const ALLOWANCE_WORDS = 'Nothing extra while it covers them.';
const BASIS_MAX = 240;                              // contracts.costLine keeps at most 240 characters of a basis
const NOTE_MAX = 300;                               // contracts.video keeps at most 300 characters of an estimate's note
export const PRICES_NOTE = `ElevenLabs' $${STARTER_PRICE} Starter plan and $${ELEVEN_PER_1K.toFixed(2)} per 1,000 characters beyond a plan's allowance are from its billing page, as Tubeline noted it on ${PRICE_DATE} and has not checked since. Some plans may sell no extra characters: check before paying.`;
export const FAIL_PREFIX = 'Simulated failure for the demo:';
const FAIL_TEXT = `${FAIL_PREFIX} the picture step stopped part-way. No real service was called. Press Retry to run only this step again.`;
const CHARGED = (basis) => ({ amount: 0, estimate: false, basis });
const NOT_PRICED = 'Not priced yet: priced when RICHARD\'s AI is switched on.';

const PROVIDER = { script: 'Tubeline (demo)', facts: 'Tubeline (demo)', storyboard: 'Tubeline (demo)', visuals: 'Drawn in your browser',
  narration: 'Browser voice (not ElevenLabs)', captions: 'Tubeline (demo)', assembly: 'Your browser (player)', metadata: 'Tubeline (demo)', preflight: 'Tubeline final checks' };

/* step names in words (the same words as shell.js STAGE_WORDS; kept here so this module imports no view code) */
const STEP_WORDS = { script: 'Script', facts: 'Fact check', storyboard: 'Storyboard', visuals: 'Visuals', narration: 'Narration', captions: 'Captions', assembly: 'Assembly', metadata: 'Title and description', preflight: 'Final checks' };

/* ---------- what a change makes again: ONE answer for the Request changes form, the notice, Steps and Costs ---------- */
/** The steps a change of these kinds makes again (contracts DEPENDS), in step order. kinds: 'scene', 'voice', ... */
export const remakesFor = (kinds) => STAGES.filter(s => [].concat(kinds).some(k => (DEPENDS[k] || []).includes(s)));

/* What kind of change made a version, read from the words store.js writes for it into the version history and into the reason
 * of every step it queues again: "Edited scene 6 (...)", "Changed thumbnail", "Source for a claim: ...", "Voice: ...",
 * "Say "x" as "y"". Changes made in one go are joined with "; ". */
const KIND_RE = [[/^Edited scene \d+/, 'scene'], [/^Source for a claim/, 'claim'], [/^Voice: /, 'voice'], [/^Say "/, 'pronunciation'], [/^Changed /, 'metadata']];
const whatParts = (s) => String(s || '').split(/;\s*/).map(x => x.trim()).filter(Boolean);
/** The kinds of change ('scene', 'claim', 'voice', 'pronunciation', 'metadata') that made version v of a take (default: its
 *  current version). Empty when nothing says. */
export function changeKinds(t, v = t?.version) {
  const from = [...(t?.history || []).filter(h => h.version === v).map(h => h.what),
    ...STAGES.map(s => t?.stages?.[s]).filter(st => st?.reason && (st.version === v || st.status !== JOB.DONE)).map(st => st.reason)];
  const out = new Set(); for (const w of from) for (const p of whatParts(w)) for (const [re, k] of KIND_RE) if (re.test(p)) out.add(k);
  return out;
}
/* the cover is the word everywhere on screen; store.js records the field name ("Changed thumbnail") */
const META_WORDS = { title: 'the title', description: 'the description', thumbnail: 'the cover text', 'cover text': 'the cover text', cover: 'the cover text' };
/** A change's own words, said the way the screens say them: "Changed thumbnail" becomes "Changed the cover text" (also if
 *  store.js one day writes "cover text" itself). Use it wherever a version's "what" is shown, the version history included. */
export const humanWhat = (s) => whatParts(s).map(p => { const m = /^Changed ((?:title|description|thumbnail|cover text|cover)(?:, (?:title|description|thumbnail|cover text|cover))*)$/.exec(p);
  return m ? 'Changed ' + listWords([...new Set(m[1].split(', ').map(k => META_WORDS[k]))]) : p; }).join('; ');
/** Why a step that was not made again still holds for the new version. It depends on what the change was: new scene words go
 *  straight into the script, but the demo cannot redraw pictures or rewrite the title and description for them, so those are
 *  kept AND the final checks flag them; a change to the cover text touches nothing but the title and description step. */
function keptWhyFor(s, kinds) {
  const words = kinds.has('scene');
  if (s === 'script') return words ? 'Your new words went straight into the script, so the script step does not run again.' : 'Your change did not touch the script.';
  if (s === 'visuals') return words ? 'Not redrawn. Pictures are drawn from each scene\'s picture plan, and the demo cannot redraw them for new words, so the final checks ask you to look at the picture of each scene whose words changed.' : 'Your change did not touch the pictures.';
  if (s === 'metadata') return words ? 'Not rewritten. The demo cannot rewrite the title, description and cover text for new words (that needs RICHARD\'s AI), so the final checks ask you to read them again before you approve, and name any word or number you took out that they still say.' : 'Your change did not touch the title, description or cover text.';
  return kinds.size ? 'Your change did not touch what this step uses.' : 'What this step uses did not change.';
}
/* the same, in a few words for the log line */
function keptShort(s, kinds) {
  if (!kinds.has('scene')) return '';
  return { script: 'it already has your new words', visuals: 'the demo cannot redraw pictures for new words', metadata: 'the demo cannot rewrite them for new words' }[s] || '';
}
/** What the take's current version made again and what it kept, read from the steps themselves:
 *  {version, remade: [step], kept: [step], waiting: [step], because: {step: why}, keptWhy: {step: why}}. remade = steps queued
 *  for this version's change (still to run, running, or already made for it); kept = steps not made again, each with why it
 *  still holds. Version 1: everything is made, nothing kept. */
export function versionSteps(t) {
  const v = t?.version || 1, out = { version: v, remade: [], kept: [], waiting: [], because: {}, keptWhy: {} }, kinds = changeKinds(t, v);
  for (const s of STAGES) {
    const st = t.stages[s], again = st.reason && st.reason !== 'Retry asked for' && (st.status !== JOB.DONE || st.version === v);
    if (v > 1 && again) { out.remade.push(s); out.because[s] = humanWhat(st.reason); } else if (v > 1) { out.kept.push(s); out.keptWhy[s] = keptWhyFor(s, kinds); }
    if (st.status !== JOB.DONE || st.version < v) out.waiting.push(s);
  }
  return out;
}

/* ---------- small helpers ---------- */
const iso = (ms = Date.now()) => new Date(ms).toISOString();
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
const takeChars = (t) => (t.scenes || []).map(s => s.text || '').join(' ').length;
const fmClaim = (c) => String(c?.id || '').startsWith('fm_');   // a claim the final checks added for what you wrote in the title, description or cover
const money2 = (n) => Math.round(n * 100) / 100;
const usd = (n) => '$' + n.toFixed(2);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
/** A length in plain words: "45 seconds", or "1:12 (72 seconds)" from a minute up. */
const secWords = (n) => { n = Math.round(n); return n < 60 ? `${n} ${n === 1 ? 'second' : 'seconds'}` : `${mmss(n)} (${n} seconds)`; };
const fmtInt = (n) => Math.round(n).toLocaleString('en-US');
const clone = (x) => JSON.parse(JSON.stringify(x));
/* R30: a cut is made between words (a word that ends right at the cut is kept), and it never leaves a bracket or a quote open:
 * one opened with no whole word inside is cut off with what follows it, any other is closed after the "…" ("Park (Parks…)"),
 * all within n characters. The re-check named "Christmas Island National Park (Parks…" with its bracket left open */
const PAIRS = { '(': ')', '[': ']', '“': '”' };
const openBrackets = (s) => { const st = []; for (let i = 0; i < s.length; i++) { const ch = s[i]; if (PAIRS[ch]) st.push(i); else if (st.length && ch === PAIRS[s[st[st.length - 1]]]) st.pop(); } return st; };
const cutEnd = (s) => s.replace(/[\s,;:–—-]+$/, '');
const clip = (s, n) => {
  s = String(s || ''); if (s.length <= n) return s;
  for (let k = n - 1; k > 0; k--) {
    let c = s.slice(0, k); if (!/\s/.test(s[k])) c = c.replace(/\s+\S*$/, '');
    c = cutEnd(c);
    const st = openBrackets(c);
    while (st.length && !/[\p{L}\p{N}]{2}/u.test(c.slice(st[st.length - 1] + 1))) c = cutEnd(c.slice(0, st.pop()));
    const out = c + '…' + st.map(i => PAIRS[c[i]]).reverse().join('');
    if (out.length <= n) return out;
  }
  return '…';
};
/* R30: a name (a publisher) is never cut inside its brackets: whole when it fits, else without what is in brackets ("Christmas
 * Island National Park" for "Christmas Island National Park (Parks Australia)"), else cut between words */
const clipName = (p, n) => { p = String(p || ''); if (p.length <= n) return p; const bare = p.replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/\s+/g, ' ').trim(); return clip(bare || p, n); };
function fnv(str, seed = 0x811c9dc5) { let h = seed >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }
const hash16 = (s) => fnv(s) + fnv(s, 0x9747b28c);
const listWords = (xs) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
const videoOf = (take, doc) => (doc?.videos || []).find(v => (v.variants || []).some(x => x.id === take?.id)) || null;
/** The seed's version of a take (same label), or null: what the take was made from before any owner change. */
const seedTakeOf = (video, take) => { const s = seedFor(video); return s ? s.takes.slice(0, 3).find((x, i) => (x.label || 'ABC'[i]) === take?.label) || null : null; };

/** Planned length of a take in seconds (sum of its scenes). */
export const takeSeconds = (take) => (take?.scenes || []).reduce((n, s) => n + (Number(s.dur) || 0), 0);
/** How fast the narration plays: the voice's speed, 1 when none is set. */
export const narrationRate = (take) => { const r = Number(take?.voice?.rate); return r > 0 ? r : 1; };
/** R24: how long a take runs, for every length check: the longer of the planned cut and the narration estimate (the planned
 *  scenes read at the voice's speed: at 0.8× the words take 1.25 times as long, and the player waits for them). A faster voice
 *  never makes the take count as shorter: muted, it runs the planned cut. */
export const effSeconds = (take) => { const p = takeSeconds(take); return Math.max(p, p / narrationRate(take)); };

/** One cost line as words: "$0.42 (Tubeline estimate)", "Not priced yet", "$0.00 charged". */
export function costText(line) {
  if (line.estimate && line.basis.startsWith('Not priced yet')) return 'Not priced yet';
  return line.estimate ? `${usd(line.amount)} (Tubeline estimate)` : `${usd(line.amount)} charged`;
}

/* R26: the rules the final checks run by. When they change, final checks written by older rules are run again at once (stepTake),
 * so a take saved before never keeps a result the checks would no longer give ("Nothing needs you" on a line you wrote) */
const CHECK_RULES = 'final-checks-r52';   // R52: link-only lines are not facts to check; links said in the video
/** What each stage reads from the take. A stage is up to date when its stamped hash matches; the lists match DEPENDS. */
export function hashFor(take, stage) {
  const sc = take.scenes || [];
  const texts = sc.map(s => [s.id, s.text]), durs = sc.map(s => [s.id, s.dur]), vis = sc.map(s => [s.id, s.visual]);
  const voice = [take.voice, take.pronunciations];
  const claims = (take.claims || []).map(c => [c.id, c.text, c.source?.url || '', c.source?.title || '', c.status]);
  /* the fact check reads the scenes and their claims; the claims the final checks add for the title, description and cover
   * (fm_) are made by the final checks step, so they never make the fact check out of date */
  const sceneClaims = (take.claims || []).filter(c => !fmClaim(c)).map(c => [c.id, c.text, c.source?.url || '', c.source?.title || '', c.status]);
  const meta = [take.title, take.description, take.thumbnail];
  const inputs = {
    script: [take.label, take.angle, take.treatment],
    facts: [texts, sc.map(s => s.claimIds), sceneClaims],
    storyboard: [durs],
    visuals: [vis],
    narration: [texts, voice],
    captions: [texts, durs, voice],
    assembly: [texts, durs, vis, voice],
    metadata: [meta],
    preflight: [CHECK_RULES, take.label, take.treatment, texts, durs, vis, sc.map(s => s.claimIds), claims, voice, meta]
  }[stage];
  return 'h' + hash16(stage + ':' + JSON.stringify(inputs ?? null));
}

/* ---------- captions, as the player draws them ---------- */
const SAFE_LINE = 32, SAFE_LINES = 2;            // the caption safe area: 2 lines of 32 characters (docs/SHORTS-BRIEF.md)
function wrapAt(text, max) {
  const out = []; let cur = '';
  for (let w of String(text ?? '').split(/\s+/).filter(Boolean)) {
    while (w.length > max) { if (cur) { out.push(cur); cur = ''; } out.push(w.slice(0, max - 1) + '-'); w = w.slice(max - 1); }
    if (!cur) cur = w; else if (cur.length + 1 + w.length <= max) cur += ' ' + w; else { out.push(cur); cur = w; }
  }
  if (cur) out.push(cur); return out;
}
/** Caption cues for a take: [{start, end, scene (index), lines: [text]}]. From the player's own captionCues when it is loaded
 *  (so the checks see what the viewer sees); otherwise by the brief's rule: 2 lines of 32 characters, timed in proportion. */
export function cuesFor(take) {
  if (typeof PLAYER?.captionCues === 'function') {
    try { return PLAYER.captionCues(take).map(c => ({ start: Number(c.start) || 0, end: Number(c.end) || 0, scene: Number(c.scene) || 0, lines: Array.isArray(c.lines) ? c.lines.map(String) : String(c.text ?? '').split('\n') })); }
    catch (e) { console.warn('The player could not time the captions; using the same rule here', e); }
  }
  const out = []; let t0 = 0;
  (take?.scenes || []).forEach((sc, si) => {
    const dur = Math.max(0.5, Number(sc.dur) || 0), lines = sentences(sc.text).flatMap(s => wrapAt(s, SAFE_LINE));
    const cues = []; for (let i = 0; i < lines.length; i += SAFE_LINES) cues.push(lines.slice(i, i + SAFE_LINES));
    const total = cues.reduce((n, c) => n + c.join(' ').length + 2, 0) || 1; let t = t0;
    for (const c of cues) { const d = dur * (c.join(' ').length + 2) / total; out.push({ start: Math.round(t * 1000) / 1000, end: Math.round((t + d) * 1000) / 1000, scene: si, lines: c }); t += d; }
    t0 += dur;
  });
  return out;
}

/* ---------- building the three takes ---------- */
function voiceFrom(doc) {
  const v = doc?.ui?.voice;
  if (typeof v === 'string') return { provider: 'browser', name: v, rate: 1 };
  return { provider: 'browser', name: typeof v?.name === 'string' ? v.name : '', rate: Number(v?.rate) > 0 ? Number(v.rate) : 1 };
}
function provenanceFor(voice) {
  return [
    /* true in every version (the take keeps this line as made): the version shown is said by provenanceNow */
    { assetId: 'script', kind: 'script', source: SCRIPT_SOURCE_1, licence: SCRIPT_LICENCE_1, url: '', synthetic: false },
    { assetId: 'voice', kind: 'voice', source: 'Browser voice for the demo, not ElevenLabs' + (voice.name ? ': ' + voice.name : ' (this device\'s default)'), licence: 'Built into your browser. Plays on this device only; nothing is recorded', url: '', synthetic: true },
    { assetId: 'images', kind: 'image', source: 'Drawn by Tubeline for the demo', licence: 'Tubeline\'s own drawings, made in your browser', url: '', synthetic: false },
    { assetId: 'captions', kind: 'caption', source: 'From the script, timed in proportion to each scene', licence: 'Part of this take', url: '', synthetic: false },
    { assetId: 'font-bricolage', kind: 'font', source: 'Bricolage Grotesque, from Google Fonts', licence: 'SIL Open Font License 1.1', url: 'https://fonts.google.com/specimen/Bricolage+Grotesque', synthetic: false },
    { assetId: 'font-instrument', kind: 'font', source: 'Instrument Sans, from Google Fonts', licence: 'SIL Open Font License 1.1', url: 'https://fonts.google.com/specimen/Instrument+Sans', synthetic: false }
  ];
}
/** The three takes for a seed video: every stage queued, version 1, with provenance, history and a first log line. [] if no seed. */
export function buildTakes(video, doc) {
  const seed = seedFor(video); if (!seed) return [];
  const voice = voiceFrom(doc), at = iso();
  return seed.takes.slice(0, 3).map((x, i) => {
    const label = x.label || 'ABC'[i];
    const claims = (x.claims || []).map(c => { const k = clone(c); if (!k.source?.url && k.status !== 'opinion') k.status = 'unsupported'; return k; });
    const scenes = clone(x.scenes || []);
    return variantRec({
      id: `var_${video.id}_${label.toLowerCase()}`.slice(0, 40), label, angle: x.angle, version: 1, stages: {}, kind: x.kind || '',
      treatment: clone(x.treatment || {}), scenes, claims, title: x.title, description: x.description, thumbnail: clone(x.thumbnail || {}),
      script: scenes.map(s => s.text).join('\n\n'), media: { durationSec: takeSeconds({ scenes }) },
      voice, pronunciations: clone(x.pronunciations || []), provenance: provenanceFor(voice), cost: 0,
      history: [{ version: 1, at, what: 'Take made from the example script written for the demo', actor: 'system' }],
      log: [{ at, stage: 'script', kind: 'info', provider: PROVIDER.script, message: 'Queued. Made one stage at a time while this page is open; nothing runs while it is closed.' }]
    });
  });
}

/* ---------- estimate (shown before anything starts) ---------- */
/* How long the demo takes for a seed: the engine itself run on a fake clock, with Retry pressed as soon as Take C's
 * simulated failure shows. So the estimate and the real run are the same numbers. Worked out once per seed. */
const runCache = new WeakMap();
/** {seconds, readyAt: {A, B, C}} for the whole simulated run of a seed's three takes, or null. */
export function demoRun(seed) {
  if (!seed?.takes?.length) return null;
  if (runCache.has(seed)) return runCache.get(seed);
  const prev = SEEDS[seed.key]; SEEDS[seed.key] = seed;
  try {
    const doc = workspaceRec({ mode: 'demo', videos: [videoRec({ id: 'vid_sim', seed: seed.key, title: seed.title, stage: 'draft', demo: true })] });
    const api = fakeStore(() => doc), v = () => doc.videos[0];
    api.ACTIONS.startProduction('vid_sim', buildTakes(v(), doc));
    const m = { start: new Map() }, readyAt = {}; let now = 0;
    const done = (t) => STAGES.every(s => t.stages[s].status === JOB.DONE);
    for (let i = 0; i < 4000 && !v().variants.every(done); i++) {
      now += TICK_MS; tickWith(api, now, m);
      for (const t of v().variants) { if (readyAt[t.label] == null && done(t)) readyAt[t.label] = now / 1000; if (t.stages.visuals.status === JOB.FAILED) api.ACTIONS.retryStage('vid_sim', t.id, 'visuals'); }
    }
    const out = { seconds: now / 1000, readyAt }; runCache.set(seed, out); return out;
  } finally { if (prev) SEEDS[seed.key] = prev; else delete SEEDS[seed.key]; }
}
/** The owner's length answer as a range in seconds. The answer is a target: a take within 10% of it either way (at least 3
 *  seconds, never under 15 seconds) is fine; further out is worth a look; R25: more than a third longer or shorter than the
 *  answer, or under 15 seconds, needs the owner (a take 38% or 49% over could be approved with no reason given when the line was
 *  at half). "Up to 3 minutes" is a ceiling: anything from 15 seconds to 3 minutes fits.
 *  profile.lengthSec first; the video's own lengthSec only for old data without one. Returns
 *  {target, lo, hi (fine from lo to hi), needLo, needHi (needs you below needLo or above needHi), needUnderWords, needOverWords
 *  ("more than a third shorter than your answer", for a screen that gives the reason), blockLo, blockHi (half and one and a half
 *  times the answer: the words "less than half" and "more than half as long again" are true only past these, and richard.js
 *  names only these), label (the answer word for word), upTo, fineWords ("from 41 to 49 seconds"), tolWords ("10%" or "3
 *  seconds"), withinWords ("within 10%"), spreadWords ("10% either way"; R28: at 15 seconds the range cannot go lower, so both say
 *  "up to 3 seconds over, and never under 15 seconds, the shortest length setup offers", never "3 seconds either way"), floored
 *  (true when the low end is the 15-second minimum, not the answer less the margin), overWords, underWords} or null. The words are
 *  for any screen that judges length by this rule, so all of them say it the same way. */
export function lengthRange(p = {}, video = null) {
  const target = Number(p.lengthSec) || Number(video?.lengthSec) || 0; if (!target) return null;
  const label = answerWords(p.lengthSec ? p : { ...p, lengthSec: target });
  if (target >= YT_LIMIT) return { target, lo: MIN_SEC, hi: target, needLo: MIN_SEC, needHi: target, blockLo: MIN_SEC, blockHi: target, label, upTo: true, tolWords: '', withinWords: '', spreadWords: '', floored: true,
    fineWords: `from ${MIN_SEC} seconds up to ${mmss(target)}`, overWords: 'over your length answer', underWords: `under ${MIN_SEC} seconds`,
    needOverWords: 'over your length answer', needUnderWords: `under ${MIN_SEC} seconds, the shortest length setup offers` };
  const tol = Math.max(3, target * 0.1), tolWords = tol > target * 0.1 ? `${tol} seconds` : '10%';
  const lo = Math.max(MIN_SEC, target - tol), hi = target + tol, floored = target - tol < MIN_SEC;
  /* R28: "3 seconds either way" of a 15-second answer would be 12 to 18; the range stops at 15, the shortest length setup offers */
  const floorWords = `up to ${tolWords} over, and never under ${MIN_SEC} seconds, the shortest length setup offers`;
  return { target, lo, hi, needLo: Math.max(MIN_SEC, target * 2 / 3), needHi: target * 4 / 3, blockLo: Math.max(MIN_SEC, target * 0.5), blockHi: target * 1.5, label, upTo: false, tolWords, floored,
    withinWords: floored ? floorWords : `within ${tolWords}`, spreadWords: floored ? floorWords : `${tolWords} either way`,
    fineWords: `from ${Math.ceil(lo)} to ${Math.floor(hi)} seconds`, overWords: `more than ${tolWords} over your length answer`, underWords: `more than ${tolWords} under your length answer`,
    needOverWords: 'more than a third longer than your answer', needUnderWords: 'more than a third shorter than your answer' };
}
/** The demo time in words: the total for all three takes AND when each take is ready, so the time you see one take take is
 *  never set against the total. From demoRun (the engine itself on a fake clock), so the words and the real run agree. */
function demoTimeWords(run) {
  const m = Math.round(run.seconds / 6) / 10, at = (k) => Math.round(run.readyAt?.[k] || 0);
  return `About ${m} minutes of demo time for all three takes, sped up. Each take is ready about this long after you start: Take A ${at('A')} seconds, Take B ${at('B')} seconds, Take C ${at('C')} seconds, if you press Retry as soon as Take C stops at its simulated failure. A page reload starts the running step again. Real production time: not measured yet.`;
}
/* What the demo does instead of each paid or real step (shown next to the estimate before anything starts). */
const DEMO_INSTEAD = {
  'ElevenLabs narration': 'In the demo: this browser\'s own voice, $0.00. Not ElevenLabs.',
  'RICHARD\'s AI writing': 'In the demo: example scripts written by hand.',
  'Pexels footage': 'In the demo: pictures drawn by Tubeline, $0.00.',
  'YouTube Audio Library music': 'In the demo: no music.',
  'Music for TikTok': 'In the demo: no music.',
  'Render on your PC': 'In the demo: your browser plays the scenes in order, $0.00.'
};
/** One sentence saying what the demo uses instead of the real provider on this cost line ('' if nothing to say). */
export const demoInstead = (line) => DEMO_INSTEAD[line?.provider] || '';
const budgetLabel = (list, n) => (list.find(([v]) => v === Number(n)) || [n, '$' + n])[1];
/** {minutesDemo, lines[costLine], note, timeWords, chars}. Every line is a Tubeline estimate from list prices with its
 *  arithmetic written out; nothing is charged in the demo. minutesDemo is rounded once, here, to one decimal. */
export function estimate(video, doc) {
  const seed = seedFor(video), p = doc?.profile || {}, secs = Number(p.lengthSec) || Number(video?.lengthSec) || 45;
  const chars = seed ? seed.takes.slice(0, 3).reduce((n, t) => n + takeChars(t), 0) : Math.round(secs * WPS * CHARS_PER_WORD) * 3;
  const amount = money2(chars * ELEVEN_PER_1K / 1000);
  /* R29: the rate is said with where it came from and when, never as "the listed price" */
  const math = `× $${ELEVEN_PER_1K.toFixed(2)} per 1,000 = ${usd(amount)} if all are billed beyond your plan's monthly allowance. ${RATE_SRC}`;
  const el = seed
    ? `${fmtInt(chars)} characters in the three scripts ${math}`
    : `About ${fmtInt(chars)} characters (three ${secs}-second takes at about ${WPS} words a second) ${math}`;
  /* music follows where the owner posts: YouTube Audio Library tracks are for YouTube; nothing is chosen or checked for TikTok.
   * R28: posting to both, TikTok's music is a line of its own, "Not priced yet", so the total names it as not counted (it named
   * only RICHARD's AI writing, as if the $0.00 YouTube line covered TikTok too) */
  const plats = platformsOf(p, video), yt = plats.includes('youtube'), tt = plats.includes('tiktok');
  const music = [
    yt && costLine({ stage: 'assembly', provider: 'YouTube Audio Library music', amount: 0, estimate: true, basis: 'Free tracks from YouTube Studio for your YouTube Shorts; some ask for a credit line in the description.' }),
    tt && costLine({ stage: 'assembly', provider: 'Music for TikTok', amount: 0, estimate: true, basis: yt
      ? 'Not priced yet: no music source for TikTok is chosen or checked yet. Whether a YouTube Audio Library track may also be used on TikTok is not checked.'
      : 'Not priced yet: no music source for TikTok is chosen or checked yet. (YouTube Audio Library tracks are for YouTube.)' })
  ].filter(Boolean);
  const lines = [
    costLine({ stage: 'narration', provider: 'ElevenLabs narration', amount, estimate: true, basis: el }),
    costLine({ stage: 'script', provider: 'RICHARD\'s AI writing', amount: 0, estimate: true, basis: NOT_PRICED + (seed ? ' The example scripts were written by hand for the demo.' : '') }),
    costLine({ stage: 'visuals', provider: 'Pexels footage', amount: 0, estimate: true, basis: 'Free to use, including on monetised videos.' }),
    ...music,
    costLine({ stage: 'assembly', provider: 'Render on your PC', amount: 0, estimate: true, basis: 'Free tools (ffmpeg) on your own computer.' })
  ];
  const run = seed ? demoRun(seed) : null, minutesDemo = run ? Math.round(run.seconds / 6) / 10 : 0;
  const timeWords = run ? demoTimeWords(run)
    : 'No demo time: writing this idea\'s scripts needs RICHARD\'s AI, which is not switched on, so it waits in Studio. Real production time: not measured yet.';
  /* R29: the note names where the ElevenLabs figures came from, and still fits the 300 characters a saved estimate keeps (what the
   * demo uses instead is on each line, demoInstead; that the demo time is sped up and why another idea waits is in timeWords) */
  const note = (seed ? 'Tubeline estimates for real takes; the demo charges nothing. ' : 'Tubeline estimates; nothing is charged. ') + PRICES_NOTE;
  return { minutesDemo, lines, note: note.length <= NOTE_MAX ? note : PRICES_NOTE, timeWords, chars };
}
/** The estimate in sentences, the same way for the example project and for every other idea: the total and which case it
 *  assumes, how it compares with the owner's budget answers, and the time. Works on a stored video.estimate too. */
export function estimateSummary(est, doc) {
  const p = doc?.profile || {}, lines = est?.lines || [];
  const total = money2(lines.reduce((n, l) => n + (l.estimate ? l.amount : 0), 0));
  const unpriced = lines.filter(l => l.estimate && (l.basis || '').startsWith('Not priced yet')).map(l => l.provider);
  /* R29: the rate by name, with where it came from and when (not "the listed price", which nobody has read again since) */
  const totalWords = `Up to ${usd(total)} for the three takes if every narration character is billed at $${ELEVEN_PER_1K.toFixed(2)} per 1,000, ElevenLabs' price beyond a plan's monthly allowance as Tubeline noted it on ${PRICE_DATE} (not checked since); nothing extra while your plan's allowance covers them.${unpriced.length ? ` Not in this total: ${unpriced.join(', ')} (not priced yet).` : ''}`;
  const vb = Number(p.budgetPerVideo), mb = Number(p.budgetPerMonth);
  const vLab = budgetLabel(BUDGET_VIDEO(), vb), vTop = /\+$/.test(vLab) ? `$${vb}, inside your answer “${vLab}” a video` : `$${vb}, the top of your answer “${vLab}” a video`;
  const vWord = vb ? (total <= vb ? `no more than ${vTop}` : `more than ${vTop}`) : `your answer is “${budgetLabel(BUDGET_VIDEO(), 0)}” a video, so real narration would wait for your OK`;
  const plan = `ElevenLabs' Starter plan ($${STARTER_PRICE} a month as Tubeline noted it on ${PRICE_DATE})`;
  const mWord = mb ? (STARTER_PRICE <= mb ? `${plan} fits your “${budgetLabel(BUDGET_MONTH(), mb)}” a month.` : `${plan} is more than your “${budgetLabel(BUDGET_MONTH(), mb)}” a month.`) : '';
  /* a stored estimate (video.estimate) keeps no time words: for the example project they are worked out again from its seed */
  const owner = !est?.timeWords && est?.minutesDemo ? (doc?.videos || []).find(v => v.estimate === est) : null, run = owner && seedFor(owner) ? demoRun(seedFor(owner)) : null;
  const timeWords = est?.timeWords || (run ? demoTimeWords(run) : est?.minutesDemo ? `About ${est.minutesDemo} minutes of demo time for all three takes, sped up. Real production time: not measured yet.` : 'Real production time: not measured yet.');
  const ofVideo = (doc?.videos || []).find(v => v.estimate === est) || null;
  /* R31: with a $0-a-video answer the sentence is not "Up to $0.22 is your answer is ...", and the plan is not said to fit without the "if" */
  const zeroWords = `Up to ${usd(total)}, but your answer is “${budgetLabel(BUDGET_VIDEO(), 0)}” a video, so real narration would wait for your OK.`
    + (mb ? (STARTER_PRICE <= mb ? ` ${plan} would fit your “${budgetLabel(BUDGET_MONTH(), mb)}” a month, if you allow paid narration.` : ` ${plan} is more than your “${budgetLabel(BUDGET_MONTH(), mb)}” a month.`) : '');
  return { total, totalWords, budgetWords: vb ? `Up to ${usd(total)} is ${vWord}. ${mWord}`.trim() : zeroWords, timeWords, changes: changeCosts(ofVideo) };
}
/** R23: what the owner's changes since the estimate would add if made for real, take by take, so the estimate (which is for the
 *  whole video) never shows one take's re-made narration as if it were another's. A step made again after a change is billed
 *  again for real (costsFor): every estimate line after the first for the same step and service counts.
 *  {total, byTake: [{label, amount}] (only takes that add something), words ("changes since: $0.18 more, all for Take B" |
 *  "changes since: $0.23 more: Take B $0.18, Take C $0.05"), long (a sentence for the open panel)}; words and long are '' at $0. */
/** R31: a cost line's amount before rounding. A narration line is worked out from its own characters ("2,097 characters × $0.08
 *  per 1,000"), so a line saved rounded to the cent before R31 adds up the same as one saved since. Totals add these exact amounts
 *  and round once: Take A's three narrations (698, 701 and 698 characters) are $0.17, never three rounded $0.06 ($0.18). */
export function exactAmount(line) {
  const a = Number(line?.amount) || 0;
  if (line?.provider !== 'ElevenLabs narration') return a;
  const m = /(?:^|\. )([\d,]+) characters × \$(\d+(?:\.\d+)?) per 1,000\b/.exec(String(line.basis || ''));
  if (!m) return a;
  const x = Number(m[1].replace(/,/g, '')) * Number(m[2]) / 1000;
  return Number.isFinite(x) && Math.abs(x - a) < 0.006 ? x : a;
}
/** What changes since the estimate add for one take, exact (not rounded): every estimate line after the first for the same step
 *  and service. */
export function remakeExact(t) {
  const seen = new Set(); let n = 0;
  for (const c of t?.costs || []) { if (!c.estimate) continue; const k = c.stage + '|' + c.provider; if (seen.has(k)) n += exactAmount(c); else seen.add(k); }
  return n;
}
export function changeCosts(video) {
  const exact = (video?.variants || []).map(t => ({ label: t.label, n: remakeExact(t) })).filter(x => money2(x.n) > 0);
  const byTake = exact.map(x => ({ label: x.label, amount: money2(x.n), exact: x.n }));
  const total = money2(exact.reduce((n, x) => n + x.n, 0));
  if (!total) return { total: 0, byTake: [], words: '', long: '' };
  /* R31: parts rounded on their own can miss the total (rounded once) by a cent: then each take's part is shown to a tenth of a
   * cent, and said to be added before rounding */
  const off = money2(byTake.reduce((n, x) => n + x.amount, 0)) !== total;
  const one = byTake.length === 1, split = byTake.map((x, i) => `Take ${x.label} ${off ? `$${(Math.round(exact[i].n * 1000) / 1000).toFixed(3)}` : usd(x.amount)}`).join(', ') + (off ? ', added before rounding to the cent' : '');
  return { total, byTake,
    words: one ? `changes since: ${usd(total)} more, all for Take ${byTake[0].label}` : `changes since: ${usd(total)} more: ${split}`,
    long: `Since then, your changes to ${listWords(byTake.map(x => 'Take ' + x.label))} made some steps again. Made for real, that would add about ${usd(total)}${one ? '' : ` (${split})`} (Tubeline estimate; see Costs under ${one ? 'that take' : 'each take'}). Charged: $0.00.` };
}

/* ---------- final checks: only what can really be checked; says what cannot ---------- */
const STOP = new Set('a an the of to in on at for and or but if is are was were be been it its it\'s this that these those what why how when who you your we our i my me with without from by as into than then so do does did can could would will not no yes up out about over after before just more most very all any'.split(' '));
/* capitalised words a browser voice says well; anything else capitalised mid-sentence is worth a listen (names first) */
const COMMON_CAPS = new Set(('I Moon Earth Sun English Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December OK TV BC AD ' +
  'NASA Mars Venus Mercury Jupiter Saturn Uranus Neptune Pluto Apollo Great Barrier Reef Christmas Island Nature Science Pacific Atlantic Indian Arctic Ocean Sea North South East West America Europe Africa Asia Australia University YouTube TikTok Shorts ' +
  /* R22: everyday words for peoples, languages and places a browser voice says well ("French" was listed as a hard word) */
  'French German Spanish Italian Portuguese Dutch Greek Latin Russian Chinese Japanese Korean Arabic Hindi Irish Scottish Welsh British American Canadian Mexican ' +
  'Brazilian Australian African European Asian Indian Egyptian Roman Norse France Germany Spain Italy Greece Russia China Japan India Egypt Canada Mexico Brazil ' +
  'England Britain Ireland Scotland Wales London Paris Rome Antarctica Antarctic Southern Milky Way Solar System God').split(' '));
const contentWords = (s) => new Set(words(String(s).toLowerCase().replace(/[^a-z0-9' ]+/g, ' ')).filter(w => w.length > 2 && !STOP.has(w)));
/* R40: how close two titles are is titles.js overlap (the one title judge), not decided here */
/* sentences: a full stop between two digits ("4.5") is a decimal point, not the end of a sentence. R25: a line break ends a line
 * too, so a description line with no full stop ("Exploded Moon", then a blank line) is never run into the next paragraph */
const sentences = sentencesOf;   // R51: contracts.js sentencesOf, the same splitter openingKind (Live's opening-line judge) uses

/* ---------- numbers, written in figures or in words ("four point five", "six hundred million", "nineteen ninety-three") ---------- */
const SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALE = { hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const isNumWord = (w) => w in SMALL || w in TENS;
/** Every number said in a text: [{n, text}] (text = the words as written). Figures always count. Numbers in words count when
 *  they are 13 or more, have a decimal point or a hundred/thousand/million, or are a year ("twenty seventeen"); with
 *  {small: true} also "two" or "seven" (used to see whether words still say a number, never to ask for a source). */
export function spokenNumbers(text, { small = false } = {}) {
  const src = String(text || ''), toks = [...src.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1 ').matchAll(/\d+(?:\.\d+)?|[a-z]+/g)];
  /* the comma trick above keeps character positions: "384,400" becomes "384 400", joined back below */
  const out = [], W = toks.map(m => m[0]), at = (i) => toks[i].index, end = (i) => toks[i].index + toks[i][0].length;
  const push = (n, i, j, force) => { if (force || small || n >= 13) out.push({ n, text: src.slice(at(i), end(j - 1)).trim() }); };
  /* a two-word number from 10 to 99 starting at i ("ninety-three", "seventeen", "twenty"): [value, next index] or null */
  const two = (i) => { const w = W[i]; if (w in TENS) return W[i + 1] in SMALL && SMALL[W[i + 1]] < 10 && SMALL[W[i + 1]] > 0 ? [TENS[w] + SMALL[W[i + 1]], i + 2] : [TENS[w], i + 1]; if (w in SMALL && SMALL[w] >= 10) return [SMALL[w], i + 1]; return null; };
  for (let i = 0; i < W.length;) {
    const w = W[i];
    if (/^\d/.test(w)) {                                       // figures, joined back over a thousands comma, then "130 million"
      let j = i + 1, d = w; while (j < W.length && /^\d{3}$/.test(W[j]) && src[end(j - 1)] === ',') { d += W[j]; j++; }
      let n = parseFloat(d); if (W[j] in SCALE && W[j] !== 'hundred') { n *= SCALE[W[j]]; j++; }
      push(n, i, j, true); i = j; continue;
    }
    const a = two(i), b = a && a[1] < W.length ? two(a[1]) : null;
    if (a && b && W[b[1]] !== 'hundred' && !(W[b[1]] in SCALE)) { push(a[0] * 100 + b[0], i, b[1], true); i = b[1]; continue; }   // a year
    if (!isNumWord(w) && !(w === 'a' && W[i + 1] in SCALE)) { i++; continue; }
    let total = 0, cur = 0, j = i, scaled = false, last = '';
    for (; j < W.length; j++) {
      const x = W[j];
      if (x === 'a' && j === i) { cur = 1; last = 'unit'; continue; }
      if (x in SMALL) { if (last === 'unit' || last === 'teen' || (last === 'tens' && SMALL[x] >= 10)) break; cur += SMALL[x]; last = SMALL[x] >= 10 ? 'teen' : 'unit'; continue; }
      if (x in TENS) { if (last === 'tens' || last === 'unit' || last === 'teen') break; cur += TENS[x]; last = 'tens'; continue; }
      if (x === 'hundred') { cur = (cur || 1) * 100; scaled = true; last = 'scale'; continue; }
      if (x in SCALE) { total += (cur || 1) * SCALE[x]; cur = 0; scaled = true; last = 'scale'; continue; }
      if (x === 'and' && scaled && isNumWord(W[j + 1] || '')) { last = 'and'; continue; }
      break;
    }
    let n = total + cur, dec = false;
    if (W[j] === 'point' && W[j + 1] in SMALL && SMALL[W[j + 1]] < 10) {   // "four point five", "one point four billion"
      let k = j + 1, digits = ''; while (k < W.length && W[k] in SMALL && SMALL[W[k]] < 10) { digits += SMALL[W[k]]; k++; }
      n = parseFloat((total + cur) + '.' + digits); dec = true; j = k;
      if (W[j] in SCALE && W[j] !== 'hundred') { n *= SCALE[W[j]]; j++; scaled = true; }
    }
    if (j > i) push(n, i, j, dec || scaled); i = Math.max(j, i + 1);
  }
  return out;
}
/** Two numbers are the same when they differ by 2% or less ("three hundred and eighty-four thousand" is 384,400 rounded). */
const same = (a, b) => a === b || Math.abs(a - b) <= 0.02 * Math.max(Math.abs(a), Math.abs(b));
const numbersIn = (s, o) => spokenNumbers(s, o).map(x => x.n);
function hardWords(text) { return capitalWords(text).hard; }
/** Capitalised words said mid-sentence: {hard: [word] (worth a listen: names first), common: [name]} where common holds the
 *  ones the check counts as everyday words (COMMON_CAPS), joined into names as said ("Christmas Island"). */
function capitalWords(text) {
  const hard = [], common = [];
  for (const sen of sentences(text)) {
    const ws = sen.split(/\s+/); let run = [];
    const close = () => { if (run.length) common.push(run.join(' ')); run = []; };
    ws.forEach((w, i) => {
      if (i === 0) return;                                            // first word of a sentence is capitalised anyway
      const clean = w.replace(/^[^A-Za-z]+|[^A-Za-z'’]+$/g, '').replace(/['’]s$/, '');
      if (!/^[A-Z]/.test(clean)) { close(); return; }
      if (COMMON_CAPS.has(clean)) { if (clean.length > 2) run.push(clean); else close(); if (/[^A-Za-z'’]$/.test(w)) close(); return; }   // "Christmas Island" is one name; "I", "OK" are not names
      close();
      if (clean.length < 4) return;
      if (/^[“"'(]/.test(w) && /[:]$/.test(ws[i - 1])) return;
      hard.push(clean);
    });
    close();
  }
  return { hard, common };
}

/** The length check against the owner's answer, quoted word for word as Settings shows it, always with the measured length and
 *  how far out it is in real numbers (seconds, percent, and "about N times as long" from twice the answer up).
 *  Within the fine range: a note saying by how much (INFO). Further out: worth a look (WARN). R25: more than a third longer or
 *  shorter than the answer, over a "Up to 3 minutes" ceiling or under 15 seconds: needs you (BLOCK; "Mark as fine" with a reason
 *  still lets you approve). null only without an answer or a length. The platform limit is limitCheck. */
export function lengthCheck(take, doc) {
  /* R24: the longer of the planned cut and the narration estimate: a slow voice that runs past the cut is never called fine */
  const planned = takeSeconds(take), secs = Math.round(effSeconds(take)), r = lengthRange(doc?.profile || {}, videoOf(take, doc));
  if (!r || !planned) return null;
  const yt = platformsOf(doc?.profile, videoOf(take, doc)).includes('youtube') && secs <= YT_LIMIT ? ` It is under ${mmss(YT_LIMIT)}, the most a YouTube Short can be.` : '';
  const cut = planned < 60 ? planned + ' seconds' : mmss(planned);
  const estLong = secs > planned ? ` That is the narration estimate, a Tubeline estimate: at ${narrationRate(take)}× the voice runs past the planned cut of ${cut}.` : '';
  const estShort = secs > planned ? ` Narration estimate at ${narrationRate(take)}× (Tubeline estimate); the planned cut is ${cut}.` : '';
  const gap = Math.round(Math.abs(secs - r.target)), side = secs > r.target ? 'over' : 'under';
  const fine = r.upTo ? `Fine ${r.fineWords}.` : `Fine ${r.fineWords} (${r.withinWords}).`;
  /* outside the range the rule is given as the range, never as "Fine". R28: at 15 seconds the range stops at the minimum, and says so */
  const range = r.upTo ? `Your answer allows ${r.fineWords}.` : `Your answer allows ${r.fineWords} (${r.spreadWords}).`;
  if (secs >= r.lo && secs <= r.hi) return { severity: SEVERITY.INFO, at: null,
    message: [estLong, estShort, ''].map(e => `Length: ${secWords(secs)}, ${r.upTo ? 'inside' : gap ? `${gap} ${gap === 1 ? 'second' : 'seconds'} ${side}` : 'exactly'} your length answer, “${r.label}”.${e} ${fine}${yt}`).find(m => m.length <= 300) || '',
    fix: 'Nothing to do.' };
  const block = secs < MIN_SEC || secs < r.needLo || secs > r.needHi;
  /* how far out, from the real numbers (the same percentage RICHARD's panel gives): "34 seconds over ...: about 3.3 times as
   * long (227% over)", never a rounder phrase that understates it */
  const pct = Math.round(Math.abs(secs - r.target) / r.target * 100), ratio = secs / r.target;
  const howFar = side === 'over'
    ? (ratio >= 2 ? `: about ${(Math.round(ratio * 10) / 10).toString()} times as long (${pct}% over)` : ratio > 1.5 ? `: more than half as long again (${pct}% over)` : block ? `: more than a third longer (${pct}% over)` : ` (${pct}% over)`)
    : (ratio < 0.5 ? `: less than half of it (${pct}% under)` : block ? `: more than a third shorter (${pct}% under)` : ` (${pct}% under)`);
  /* within 300 characters, whole sentences: the shorter estimate sentence first, then without the allowed range */
  const msgOf = (e, rg) => secs < MIN_SEC
    ? `Length: ${secWords(secs)}, under ${MIN_SEC} seconds, the shortest length setup offers. Your length answer: “${r.label}”.${e}`
    : r.upTo ? `Length: ${secWords(secs)}, over your length answer, “${r.label}”.${e}${rg ? ' ' + range : ''}`
    : `Length: ${secWords(secs)}, ${gap} seconds ${side} your length answer, “${r.label}”${howFar}.${e}${rg ? ' ' + range : ''}`;
  const message = [[estLong, 1], [estShort, 1], [estShort, 0], ['', 0]].map(([e, rg]) => msgOf(e, rg)).find(m => m.length <= 300) || clip(msgOf('', 0), 300);
  return { severity: block ? SEVERITY.BLOCK : SEVERITY.WARN, at: null, message,
    fix: `${side === 'over' ? (estLong ? 'Shorten some scenes, or set the voice back to normal speed. ' : 'Shorten some scenes. ') : ''}If this length suits the idea, mark it as fine and say why. Or change your length answer in Settings: the final checks then run again.` };
}
/** YouTube's Shorts limit, when YouTube is one of the places the owner posts: longer needs the owner (BLOCK). */
export function limitCheck(take, doc) {
  const planned = takeSeconds(take), secs = Math.round(effSeconds(take));
  if (!platformsOf(doc?.profile, videoOf(take, doc)).includes('youtube') || secs <= YT_LIMIT) return null;
  return { severity: SEVERITY.BLOCK, at: null,
    message: `This take runs ${secs > planned ? 'about ' : ''}${secWords(secs)}${secs > planned ? ` with the narration at ${narrationRate(take)}×, a Tubeline estimate` : ''}, longer than ${mmss(YT_LIMIT)}, the most a YouTube Short can be.`,
    fix: `Shorten scenes until it runs ${mmss(YT_LIMIT)} or less. If this video is only for TikTok, change where you post in Settings.` };
}
function tiktokLimitWords(doc) {
  const c = doc?.connections?.tiktok;
  if (!c || c.status !== 'connected') return 'TikTok length: not checked. TikTok\'s limit for your account is read from TikTok once it is really connected (TikTok is not connected).';
  if (c.demo) return 'TikTok length: not checked. TikTok\'s limit for your account is read from TikTok once it is really connected (demo connection).';
  return 'TikTok length: not checked. Reading the limit for your account from TikTok is not built yet.';
}
const GENERIC = new Set('fact thing minute min second hour video way really actually happen happened everything nothing something need know new top best ever explained explain guide look see watch real truth'.split(' '));
/* words of a text for comparing a title with the script: lower case, no stop words, plural s dropped */
const stemmed = (s) => words(String(s).toLowerCase().replace(/[’']s\b/g, '').replace(/[^a-z0-9 ]+/g, ' ')).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.length > 4 ? w.replace(/ies$/, 'y').replace(/(ing|ed)$/, '').replace(/s$/, '') : w);
/* R21: common verbs and adjectives that say nothing about what a video covers ("No Moon Means 3 Extra Hours of Night": "Means" and
 * "Extra" are not topics). Words of size and amount ("smaller tides", "longer days") are kept: in a science short they ARE what is
 * said. Never counted as a main word, as a word the script does not say, or as a word you took out. Kept as
 * written and as stemmed() leaves them ("means" -> "mean", "happened" -> "happen") */
const FILLER = new Set(('mean means meant meaning extra lot lots great real really actually even also still only here there now then thing things ' +
  'way ways stuff happen happens happened happening say says said tell tells told show shows showed shown give gives gave given call calls called ' +
  'need needs needed want wants wanted know knows knew known think thinks thought try tries tried use uses used whole entire every each other ' +
  'another same different get gets got getting go goes went going come comes came become becomes became make makes made let lets put puts seem seems ' +
  'turn turns take takes took taken mak tak becom com giv lett putt tri ' +
  'within across around through between among during until since per via onto upon toward towards beyond along').split(' '));
/** The main words of a text, compared as WHOLE words: stemmed, without numbers (in figures or words, also joined by a hyphen:
 *  "ninety-three" is the number 93, never the word "three"), without filler words and words that fit any video. Numbers are
 *  compared as whole numbers by spokenNumbers, never word by word. */
const mainStems = (s) => stemmed(s).filter(w => !/^\d/.test(w) && !NUM_WORDS.has(w) && !FILLER.has(w) && !GENERIC.has(w));
/* a word as written is a number word ("Three", "ninety-three", "eighty-five") */
const isNumberWord = (raw) => { const p = bare(raw).split('-').filter(Boolean); return p.length > 0 && p.every(x => NUM_WORDS.has(x) || /^\d/.test(x)); };
/** Numbers said in a scene (in figures or in words) that none of the scene's OWN linked claims contain. A claim elsewhere in the
 *  take with the same digits does not count: it may be about something else. Returns [{n, text}], one per number. */
export function unlinkedNumbers(scene, claims) {
  const linked = claims.filter(c => (scene.claimIds || []).includes(c.id)).flatMap(c => numbersIn(c.text, { small: true }));
  const seen = []; return spokenNumbers(scene.text).filter(x => !linked.some(n => same(n, x.n)) && !seen.some(n => same(n, x.n)) && seen.push(x.n));
}
/** Linked claims whose numbers the scene's words no longer say (the words were changed): [{claim, nums}]. */
export function droppedClaims(scene, claims) {
  const said = numbersIn(scene.text, { small: true });
  return claims.filter(c => (scene.claimIds || []).includes(c.id) && c.status !== 'opinion').map(c => ({ claim: c, nums: numbersIn(c.text) }))
    .filter(x => x.nums.length && !x.nums.some(n => said.some(m => same(n, m))));
}
/** Numbers written on a scene's picture (its label, or the figure it draws) that its words do not say: [text]. */
export function pictureMismatch(scene) {
  const p = scene.visual?.params || {}, said = numbersIn(scene.text, { small: true });
  const shown = [scene.visual?.caption, p.label, p.value != null ? String(p.value) + (p.unit ? ' ' + p.unit : '') : '', p.cmPerYear != null ? p.cmPerYear + ' cm a year' : ''].filter(x => typeof x === 'string' && x);
  /* counts and step numbers under 10 ("Step 2", "0 eclipses") are labels, not measurements: only figures like 3.8 or 384,400 are compared */
  const miss = []; for (const t of shown) for (const x of spokenNumbers(t)) if (!(Number.isInteger(x.n) && x.n < 10) && !said.some(m => same(m, x.n)) && !miss.includes(x.text)) miss.push(x.text);
  return miss;
}
/* A source the owner added (a claim the fact check added, or one whose link is not the example script's) is the owner's word:
 * Tubeline never opens it. It stays marked so, on the claim and in the final checks. */
const OWNER_NOTE = 'Source added by you. Tubeline did not open it or check that it backs this claim.';
function ownerSourced(c, seedTake) {
  if (!c?.source?.url || c.status === 'opinion') return false;
  if (String(c.id).startsWith(FC) || fmClaim(c)) return true;
  if (!seedTake) return false;
  return (seedTake.claims || []).find(x => x.id === c.id)?.source?.url !== c.source.url;
}
/* A link as a key: no scheme, no "www.", no query or #part, no trailing slash, lower case. */
const urlKey = (u) => String(u || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
/** What the example script's fact check found on this page: [{text, title, publisher}], the claims of any take of the seed that
 *  cite the same link. Tubeline opens no page: this is all it knows about a link. */
function checkedOnPage(url, seed) {
  const k = urlKey(url), out = []; if (!k || !seed) return out;
  for (const t of seed.takes || []) for (const c of t.claims || []) if (c.source?.url && urlKey(c.source.url) === k && !out.some(x => x.text === c.text)) out.push({ text: c.text, title: c.source.title, publisher: c.source.publisher });
  return out;
}
/** A source you added, set against what Tubeline knows about that link (checkedOnPage):
 *  'unknown'   the example script never cited it: Tubeline knows nothing about it;
 *  'mismatch'  your words say a number that what was checked on that page does not (the page was checked for something else);
 *  'match'     every number your words add is in what was checked on that page;
 *  'nonumbers' your words add no number to compare.
 *  Numbers your words share with the example script's own words for the same scene ("Year one") are not counted as added.
 *  Returns {kind, page, miss: [{n, text}]}. */
function ownerSourceCheck(c, take, seed, seedTake) {
  const page = checkedOnPage(c?.source?.url, seed);
  if (!page.length) return { kind: 'unknown', page, miss: [] };
  const scenes = take?.scenes || [], i = scenes.findIndex(s => (s.claimIds || []).includes(c.id));
  const old = i >= 0 && String(c.id).startsWith(FC) ? (seedTake?.scenes || []).find(s => s.id === scenes[i].id)?.text || '' : '';
  const before = numbersIn(old, { small: true }), back = page.flatMap(p => numbersIn(p.text, { small: true }));
  const said = []; for (const x of spokenNumbers(c.text, { small: true })) if (!before.some(n => same(n, x.n)) && !said.some(y => same(y.n, x.n))) said.push(x);
  const miss = said.filter(x => !back.some(n => same(n, x.n)));
  return { kind: !said.length ? 'nonumbers' : miss.length ? 'mismatch' : 'match', page, miss };
}
/* "“Title” (Publisher)", or "“Title” from Publisher (…)" when the publisher's name has brackets of its own (never brackets in brackets) */
const pageName = (c) => { const p = c.source.publisher || ''; return `“${clip(c.source.title || c.source.url, 70)}”${!p ? '' : /[()]/.test(p) ? ` from ${clipName(p, 50)}` : ` (${clipName(p, 40)})`}`; };
/** What the fact check step finds in a take's words. Returns {claims, links, found, rechecked}.
 *  - A scene whose words are still the ones the example script checked keeps that script's claims (restored if an earlier
 *    edit had taken them off).
 *  - A scene whose words you changed, where the script had sources, is no longer backed by them: Tubeline cannot tell whether
 *    a source still says what the new words say. Its old claims come off the scene (a claim no scene makes any more leaves the
 *    list), and the new words become ONE claim without a source that "needs a re-check", naming the old sources (rechecked).
 *  - Any other sentence that says a number no source of its scene backs becomes a claim without a source (found).
 *  Claims it added are kept only while their words are still said; one you have since given a source stays sourced, with a
 *  note that you added it. seedTake (optional): the example script's version of this take; without it every claim that is not
 *  the fact check's own is kept as it is, and only the number rule applies. */
const FC = 'fc_';
const FM = 'fm_';                                    // a claim the final checks added for what you wrote in the title, description or cover
const RECHECK = 'Needs a re-check:';
const NO_SRC = () => ({ title: '', publisher: '', url: '' });
/** “Title” (Publisher) for the sources of these claims, in words ("no source" when none has a link), the way pageName says a page
 *  (R30: “Title” from Publisher (…) when the publisher's name has brackets of its own, never brackets in brackets). k: clip the
 *  titles and names to about k characters (for a note that would not fit in 300 otherwise). */
const sourceWords = (cs, k = 0) => { const ts = [...new Set(cs.filter(c => c?.source?.url).map(c => { const t = c.source.title || c.source.url, p = c.source.publisher || '';
    return `“${k ? clip(t, k) : t}”${!p ? '' : /[()]/.test(p) ? ` from ${k ? clipName(p, k) : p}` : ` (${k ? clipName(p, k) : p})`}`; }))];
  return ts.length ? listWords(ts.slice(0, 2)) + (ts.length > 2 ? ` and ${ts.length - 2} more` : '') : 'no source'; };
export function factCheck(take, seedTake = null, seed = null, video = null) {
  const scenes = take.scenes || [], have = new Map((take.claims || []).map(c => [c.id, c]));
  const seedSc = new Map((seedTake?.scenes || []).map(s => [s.id, s])), seedCl = new Map((seedTake?.claims || []).map(c => [c.id, c]));
  const out = new Map(), links = {}, found = [], rechecked = [];
  const put = (c) => { if (!out.has(c.id)) out.set(c.id, c); return c.id; };
  if (!seedTake) for (const c of take.claims || []) if (!c.id.startsWith(FC)) put(c);
  scenes.forEach((s, i) => {
    const s0 = seedSc.get(s.id), checked = s0 ? (s0.claimIds || []) : [], ids = [];
    /* R53: a scene whose only new words are money lines (the spoken disclosure Studio asks for) still says what was checked */
    const core = (t) => sentences(String(t || '')).filter(x => !MONEY.isMoneyLine(x)).join(' ').replace(/\s+/g, ' ').trim();
    if (s0 && s.text !== s0.text && checked.length && core(s.text) !== core(s0.text)) {
      const text = String(s.text).trim().slice(0, 400), id = (FC + hash16(s.id + '|' + text)).slice(0, 40), prev = have.get(id);
      const olds = checked.map(x => have.get(x) || seedCl.get(x)), mine = !!prev?.source?.url;
      /* R30: within 300 characters with every name whole and every bracket closed (with the "Source added by you" note in front
       * when the source is yours): the sources named in full, else with shorter titles and names, never a hard cut */
      const say = (was) => mine ? `You added this source after changing scene ${i + 1}'s words. Before that, the old words were backed by ${was}.`
        : `${RECHECK} you changed scene ${i + 1}'s words after they were checked. The old words were backed by ${was}. Tubeline cannot tell whether that backs the new words.`;
      const room = 300 - (mine ? OWNER_NOTE.length + 1 : 0), was = [0, 60, 44, 30].map(k => sourceWords(olds, k)).find(w => say(w).length <= room) || sourceWords(olds, 24);
      ids.push(put({ id, text, source: mine ? { ...prev.source } : NO_SRC(), status: mine ? (prev.status === 'opinion' ? 'opinion' : 'sourced') : 'unsupported',
        note: clip(say(was), room) }));
      rechecked.push({ i, was, mine });
    } else {
      const base = s0 ? [...checked, ...(s.claimIds || []).filter(x => !x.startsWith(FC) && !seedCl.has(x) && have.has(x))] : (s.claimIds || []).filter(x => !x.startsWith(FC));
      for (const x of base) { const c = have.get(x) || (seedCl.has(x) ? clone(seedCl.get(x)) : null); if (c) ids.push(put(c)); }
      /* numbers you gave a source to (on a claim the fact check added) stay backed while their sentence is still said */
      for (const x of s.claimIds || []) { const c = have.get(x); if (x.startsWith(FC) && c?.source?.url && sentences(s.text).includes(c.text)) ids.push(put(c)); }
      const miss = unlinkedNumbers({ ...s, claimIds: ids }, [...out.values()]);
      if (miss.length) {
        found.push({ i, nums: miss.map(m => m.text) });
        for (const sen of sentences(s.text)) {
          const ns = numbersIn(sen); if (!miss.some(m => ns.some(n => same(n, m.n)))) continue;
          const id = (FC + hash16(s.id + '|' + sen)).slice(0, 40);
          ids.push(put(have.get(id) || { id, text: sen.slice(0, 400), source: NO_SRC(), status: 'unsupported', note: `Added by the fact check: scene ${i + 1} says a number that no source of this scene backs.` }));
        }
      }
    }
    links[s.id] = [...new Set(ids)].slice(0, 6);
  });
  /* the claims the final checks added for what you wrote in the title, description or cover (fm_): kept while that sentence is
   * still there and still needs one (metaClaims), with any source you gave them */
  const sceneMade = [...out.values()];
  const metaMade = metaClaims({ ...take, scenes: scenes.map(s => ({ ...s, claimIds: links[s.id] || [] })), claims: [...sceneMade, ...(take.claims || []).filter(fmClaim)] }, seedTake, video);
  const marked = [...sceneMade, ...metaMade].slice(0, 60).map(c => {
    const base = String(c.note || '').split(OWNER_NOTE).join('').replace(/\s+/g, ' ').trim();
    const note = ownerSourced(c, seedTake) ? clip(OWNER_NOTE + (base ? ' ' + base : ''), 300) : base;
    return note === (c.note || '') ? c : { ...c, note };
  });
  /* sources you added whose page Tubeline checked for the example script for other numbers (the final checks say more) */
  const after = { ...take, scenes: scenes.map(s => ({ ...s, claimIds: links[s.id] || [] })) };
  const mismatched = marked.filter(c => ownerSourced(c, seedTake)).map(c => ({ c, r: ownerSourceCheck(c, after, seed, seedTake) })).filter(x => x.r.kind === 'mismatch')
    .map(x => ({ i: after.scenes.findIndex(s => s.claimIds.includes(x.c.id)), nums: x.r.miss.map(m => m.text) }));
  return { claims: marked, links, found, rechecked, mismatched };
}
/** Is this claim one the fact check added because a scene's words changed after their sources were checked (and not given a
 *  source since)? */
const needsRecheck = (c) => !!c && c.id.startsWith(FC) && !c.source?.url && String(c.note || '').startsWith(RECHECK);

/* ---------- what was made from a scene's words before you changed them ---------- */
/** Scenes whose words differ from the example script's (the words the pictures, title and description were made for):
 *  [{i, scene, was (the script's words)}]. [] without a seed. */
function changedScenes(take, seedTake) {
  if (!seedTake) return [];
  const seedSc = new Map((seedTake.scenes || []).map(s => [s.id, s]));
  return (take.scenes || []).map((s, i) => ({ i, scene: s, s0: seedSc.get(s.id) })).filter(x => x.s0 && x.s0.text !== x.scene.text).map(x => ({ i: x.i, scene: x.scene, was: x.s0.text, visual: x.s0.visual }));
}
const sceneList = (xs) => (xs.length === 1 ? 'scene ' : 'scenes ') + listWords(xs.map(x => String(x.i + 1)));
/* ---------- what you changed in a scene's words, in the words themselves ---------- */
const NEG = new Set(['no', 'not', 'never', 'without', 'nothing', 'none', 'nor', 'cannot', 'can\'t', 'won\'t', 'don\'t', 'doesn\'t', 'isn\'t', 'aren\'t']);
const bare = (w) => String(w).toLowerCase().replace(/’/g, '\'').replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
const NUM_WORDS = new Set([...Object.keys(SMALL), ...Object.keys(TENS), ...Object.keys(SCALE), 'point', 'and', 'a']);
/** R27: the "no …" or "not …" at A[k], to its first main word ("not the Moon", "no bang", "won't vanish"), at most 4 words, and
 *  never past a comma or a full stop ("Without it?" is "without it"). Lower case, as bare() gives words. */
function negPhrase(A, k) {
  const out = [bare(A[k])];
  for (let j = k + 1; j < A.length && out.length < 4; j++) {
    const b = bare(A[j]); if (!b) break;
    out.push(b);
    if (/[,.;:!?…]["”')\]]*$/.test(A[j]) || !STOP.has(b)) break;
  }
  return out.length > 1 ? out.join(' ') : bare(A[k]) + ' ' + bare(A[k + 1] || '');
}
/** Where the words of a phrase ("not the moon") come in a row in toks (a text's words as written), or -1. The last word may have
 *  "'s" on it ("not the Moon's pull"). */
function phraseAt(toks, g) {
  const want = String(g || '').split(' ').filter(Boolean); if (!want.length) return -1;
  return toks.findIndex((_, i) => i + want.length <= toks.length && want.every((w, j) => { const t = bare(toks[i + j]); return t === w || (j === want.length - 1 && t.replace(/'s$/, '') === w); }));
}
/** R30: a quoted part of a text keeps its brackets in pairs. A bracket the trim took off the start or the end is put back when
 *  the part has its other half ("(and many other animals) keep", never "and many other animals) keep"); one whose other half
 *  is outside the part gets a "…" beside it ("(…degrees) stays", "Red crabs (and many…)"). raw: the words before the trim. */
function pairUp(t, raw) {
  const at = String(raw || '').indexOf(t), lead = at > 0 ? raw.slice(0, at) : '', trail = at >= 0 ? raw.slice(at + t.length) : '';
  const OPENER = { ')': '(', ']': '[' }, CLOSER = { '(': ')', '[': ']' }, open = [], lone = [];
  for (const ch of t) { if (CLOSER[ch]) open.push(ch); else if (OPENER[ch]) { if (open.length && open[open.length - 1] === OPENER[ch]) open.pop(); else lone.push(ch); } }
  if (!open.length && !lone.length) return t;
  const front = lone.slice().reverse().map(c => OPENER[c] + (lead.includes(OPENER[c]) ? '' : '…')).join('');
  const back = open.slice().reverse().map(o => (trail.includes(CLOSER[o]) ? '' : '…') + CLOSER[o]).join('');
  return front + t + back;
}
/** The part of the words that changed: the same words at the start and at the end are left out, and a short change keeps one
 *  word either side so it reads ("one point three seconds" became "two seconds"). Returns {was, now, removed: {words, negs,
 *  nums}} where removed holds what the old words said and the new ones no longer do: main words (stemmed), a "no"/"not" with
 *  the word after it ("no bang"), and numbers. null when nothing changed. */
function wordsChange(oldText, newText) {
  const A = String(oldText || '').trim().split(/\s+/).filter(Boolean), B = String(newText || '').trim().split(/\s+/).filter(Boolean);
  if (A.join(' ') === B.join(' ')) return null;
  /* R22: the same word with another capital or full stop is the same word ("it won't" and "wide. It won't"), so words put in
   * the middle read as added ("you added “the Moon is 3,474 km wide”"), never as "“it won't” became “… It won't”" */
  const eq = (a, b) => a === b || (bare(a) !== '' && bare(a) === bare(b));
  let p = 0; while (p < A.length && p < B.length && eq(A[p], B[p])) p++;
  let s = 0; while (s < A.length - p && s < B.length - p && eq(A[A.length - 1 - s], B[B.length - 1 - s])) s++;
  const ra = A.slice(p, A.length - s), rb = B.slice(p, B.length - s);
  let i0 = p, ea = A.length - s, eb = B.length - s;
  if (ra.length && rb.length && (ra.length < 3 || rb.length < 3)) { if (s > 0) { ea++; eb++; } else if (p > 0) i0--; }   // a word either side, so it reads
  const edge = (ws) => { const raw = ws.join(' '); return pairUp(raw.replace(/^[^\p{L}\p{N}“"']+|[^\p{L}\p{N}%°”"']+$/gu, '').replace(/^["“]|["”]$/g, ''), raw); };
  const now = new Set(B.map(bare)), nowStem = new Set(stemmed(B.join(' '))), nowNums = numbersIn(B.join(' '), { small: true });
  const removedText = ra.join(' ');
  /* whole words only: a number said in words ("nineteen ninety-three") is a number, never the words "ninety" and "three" */
  const wordsOut = [...new Set(mainStems(ra.join(' ')))].filter(w => !nowStem.has(w));
  /* R27: a "no …" or "not …" runs to its first main word ("not the Moon"), so it is never quoted as a cut-off "not the"; it stops
   * at a comma or a full stop ("Without it?" is "without it") */
  const negs = []; A.forEach((w, k) => { if (k >= p && k < A.length - s && NEG.has(bare(w)) && !now.has(bare(w)) && A[k + 1]) negs.push(negPhrase(A, k)); });
  const nums = spokenNumbers(removedText, { small: true }).filter(x => !nowNums.some(n => same(n, x.n)));
  /* core: only the words that changed, without the word either side ("False" became "True", not "wave. False" became "wave. True") */
  return { was: edge(A.slice(i0, ea)), now: edge(B.slice(i0, eb)), core: { was: edge(ra), now: edge(rb) }, removed: { words: wordsOut, negs, nums } };
}
/* R26: verdict words a myth check gives ("False", "Partly true"), and the ones a scene counts ("two false, one partly true") */
const VERDICT = new Set(mainStems('true false partly wrong busted'));
const TALLY_RE = /\b(?:\d+|zero|no|none|all|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(partly\s+true|partly|true|false|wrong|busted)\b/gi;
/** The verdict words a text counts ("Score: two false, one partly true" counts false, partly and true), as stems. */
function tallied(text) { const out = new Set(); for (const m of String(text || '').matchAll(TALLY_RE)) for (const w of mainStems(m[1])) out.add(w); return out; }
/** A change in a few words: “one point three seconds” became “two seconds”, or you added “…”, or you took out “…”. */
function changeWords(ch, n = 60) {
  if (!ch) return 'you changed the words';
  if (!ch.was && !ch.now) return 'you changed only capital letters or punctuation';
  if (ch.was && ch.now) return `“${clip(ch.was, n)}” became “${clip(ch.now, n)}”`;
  return ch.now ? `you added “${clip(ch.now, n)}”` : `you took out “${clip(ch.was, n)}”`;
}
/** Does a text say something these changes took out? The phrases it repeats ("no bang", "1.3", "eclipses"), or []. Whole words
 *  and whole numbers only (R21: "Three" in a title is never "ninety-three" taken out). {asWritten: true} quotes each word and number
 *  as the text writes it ("Myths", "3"), so a quote is always one the text really has. */
function repeatsRemoved(text, changes, { asWritten = false } = {}) {
  const st = new Set(mainStems(text)), sn = spokenNumbers(text, { small: true });
  const written = (w) => { if (!asWritten) return w; for (const raw of words(text)) { const c = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/['’]s$/i, ''); if (!isNumberWord(c) && mainStems(c)[0] === w) return c; } return w; };
  const out = [];
  for (const ch of changes) {
    for (const g of ch?.removed?.negs || []) if (phraseAt(words(text), g) >= 0) out.push(g);
    for (const w of ch?.removed?.words || []) if (st.has(w)) out.push(written(w));
    for (const x of ch?.removed?.nums || []) { const y = sn.find(n => same(n.n, x.n)); if (y) out.push(asWritten ? y.text : x.text); }
  }
  return [...new Set(out)];
}
/* ---------- R22: one way to say what a text repeats of what you took out, for the title, the description and the picture ----------
 * Whole words and whole numbers (as repeatsRemoved), each quoted as the text writes it, and each measured against the whole take
 * AFTER the edit: a word you took out of one scene that another scene still says is said to be still said there ("“Wave” is still
 * said in scene 2"), never left out and never called gone. */
/* a number that is a measurement or a date, not a small count said in words ("one", "two"): "1993", "85", "3.8", "eighty-five" */
const bigNum = (x) => /\d/.test(String(x.shown ?? x.text ?? '')) || !Number.isInteger(x.key ?? x.n) || Math.abs(x.key ?? x.n) >= 13;
/** What `text` says that change `ch` took out: [{kind: 'num' | 'neg' | 'word', key (number, "no bang", or stem), shown (as the
 *  text writes it: "1993", "No bang", "Giant")}], numbers first (measurements before small counts), then "no …" phrases, then
 *  words. */
function removedHits(text, ch) {
  const r = ch?.removed; if (!r || !String(text || '').trim()) return [];
  const toks = words(text), st = new Set(mainStems(text)), sn = spokenNumbers(text, { small: true }), out = [];
  const strip = (raw) => raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  for (const x of r.nums || []) { const y = sn.find(n => same(n.n, x.n)); if (y && !out.some(o => o.kind === 'num' && same(o.key, x.n))) out.push({ kind: 'num', key: x.n, shown: y.text }); }
  out.sort((a, b) => bigNum(b) - bigNum(a));
  /* R27: the whole phrase, as this text writes it ("not the Moon") */
  for (const g of r.negs || []) { const k = phraseAt(toks, g); if (k < 0) continue;
    out.push({ kind: 'neg', key: g, shown: toks.slice(k, k + g.split(' ').length).map(strip).join(' ') }); }
  for (const w of r.words || []) if (st.has(w)) {
    const raw = toks.map(x => strip(x).replace(/['’]s$/i, '')).find(c => !isNumberWord(c) && mainStems(c)[0] === w);
    out.push({ kind: 'word', key: w, shown: raw || w });
  }
  return out;
}
/** Where the take, as it is now, still says a hit: {scenes: [index] (scenes whose words say it), src: [index] (no scene says it,
 *  but a claim with a source linked to that scene does)}. Both empty: the take no longer says it anywhere. */
/* the word or number of a hit as `text` writes it, so "scene 2 still says “waves”" quotes scene 2, not the title */
const shownIn = (text, hit) => removedHits(text, { removed: hit.kind === 'num' ? { nums: [{ n: hit.key }] } : hit.kind === 'neg' ? { negs: [hit.key] } : { words: [hit.key] } })[0]?.shown || hit.shown;
function saidWhere(take, hit) {
  const says = (text) => hit.kind === 'num' ? numbersIn(text, { small: true }).some(n => same(n, hit.key)) : hit.kind === 'neg' ? phraseAt(words(text), hit.key) >= 0 : new Set(stemmed(text)).has(hit.key);
  const scenes = take?.scenes || [], idx = scenes.map((s, i) => i), inScene = idx.filter(i => says(scenes[i].text));
  if (inScene.length) return { scenes: inScene, src: [], said: shownIn(scenes[inScene[0]].text, hit), text: scenes[inScene[0]].text };
  const byId = new Map((take?.claims || []).map(c => [c.id, c])), backs = (id) => { const c = byId.get(id); return c?.source?.url && c.status !== 'opinion' && says(c.text) ? c : null; };
  const src = idx.filter(i => (scenes[i].claimIds || []).some(backs)), c0 = src.length ? (scenes[src[0]].claimIds || []).map(backs).find(Boolean) : null;
  return { scenes: [], src, said: c0 ? shownIn(c0.text, hit) : hit.shown, text: c0 ? c0.text : '' };
}
/** R23: a few words of `text` around where it says `shown` (one or more of them, as that text writes them): “…means a giant
 *  wave...”, with "…" where words were left out. So a finding that names another scene quotes that scene's OWN words, never the
 *  title's or the description's. '' when none of them is found. */
function around(text, shown, n = 2, m = n) {
  const toks = words(text), at = [];
  for (const s of [].concat(shown)) {
    const want = words(String(s || '')).map(bare).filter(Boolean); if (!want.length) continue;
    const k = toks.findIndex((_, i) => want.every((w, j) => { const t = bare(toks[i + j] || ''); return t === w || (j === want.length - 1 && t.replace(/'s$/, '') === w); }));
    if (k >= 0) at.push(k, k + want.length - 1);
  }
  if (!at.length) return '';
  let lo = Math.min(...at), hi = Math.max(...at); if (hi - lo > 6) hi = lo + words(String([].concat(shown)[0] || '')).length - 1;   // far apart: around the first only
  /* words the start (or the end) of the text leaves unused on one side are given to the other, so "Lamp is the Sun, ball…" */
  let a = lo - n, b = hi + 1 + m; if (a < 0) { b -= a; a = 0; } if (b > toks.length) { a = Math.max(0, a - (b - toks.length)); b = toks.length; }
  const body = toks.slice(a, b).join(' ').replace(/[,;:]$/, '');
  return (a > 0 ? '…' : '') + body + (b < toks.length && !/[.!?…]["”')\]]*$/.test(body) ? '…' : '');
}
/** A text (the title, or one sentence of the description) against the scenes you changed after it was written: [{...hit, from:
 *  [scene index] (taken out of), where (saidWhere), gone (no scene and no source says it now)}], one per word or number. */
function staleHits(take, text, changes) {
  const out = [];
  for (const c of changes) for (const h of removedHits(text, c.ch)) {
    const o = out.find(x => x.kind === h.kind && (h.kind === 'num' ? same(x.key, h.key) : x.key === h.key));
    if (o) { if (!o.from.includes(c.i)) o.from.push(c.i); continue; }
    out.push({ ...h, from: [c.i] });
  }
  for (const h of out) { h.where = saidWhere(take, h); h.gone = !h.where.scenes.length && !h.where.src.length; }
  return out;
}
const qList = (hs, n = 2) => listWords(hs.slice(0, n).map(h => '“' + h.shown + '”')) + (hs.length > n ? ` and ${hs.length - n} more` : '');
const fromWords = (hs) => sceneList([...new Set(hs.flatMap(h => h.from))].sort((a, b) => a - b).map(i => ({ i })));
/** A quote that a sentence follows: “…”, with a full stop after it when the quoted words do not end a sentence themselves. */
const qSen = (s, n) => { const c = clip(s, n); return `“${c}”${/[.!?…]["”')\]]*$/.test(c) ? '' : '.'}`; };
/** The words written on a scene's picture, from its plan: the label, any text, myth, figures, names on a timeline or table. */
function pictureText(visual) {
  const p = visual?.params || {}, out = [visual?.caption, p.label, p.text, p.myth, p.source,
    p.value != null ? String(p.value) + (p.unit ? ' ' + p.unit : '') : '', p.left && `${p.left.label || ''} ${p.left.value || ''}`, p.right && `${p.right.label || ''} ${p.right.value || ''}`,
    ...(Array.isArray(p.marks) ? p.marks.map(m => m?.label) : []), ...(Array.isArray(p.items) ? p.items : [])];
  return out.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim());
}
/* ---------- R24: the title, description and cover text against the video they were written for ----------
 * The demo never rewrites them for new scene words or another length. Each was written for a version: the example script's
 * (version 1) while it is the example's own text, else the version you last changed it in (writtenIn). The video changed since
 * when a scene's words were edited after that version, or the take runs another length (effSeconds: scenes re-timed to new
 * words, or another narration speed). Read from the version history store.js keeps ("Edited scene 1 (46 words, 12 → 18
 * seconds)", "Voice: Samantha at 0.8x", "Changed title, cover text"); a change made in the same go as the text counts as written
 * for it. A history older than the 50 entries kept is not guessed at: a scene changed with no entry left counts as changed. */
/* "the title, description and cover text": the fields named once, with one "the" */
const metaNames = (fds) => 'the ' + listWords(fds.map(fd => fd.the.replace(/^the /, '')));
const STALE_FIX = 'If they still fit the video as it is now, keep them: mark this as fine and say you read them. If not, change them under Request changes. Tubeline compares words and numbers, not meaning.';
const RATE_RE = /^Voice: .* at (\d+(?:\.\d+)?)x$/, EDIT_RE = /^Edited scene (\d+) \(\d+ words?, (?:still (\d+)|(\d+) → \d+) seconds\)/;
/** {fields: [{fd, v (the version it was written for), seedBase, ch: [{i, v}], effAt, lenCh}], message, at} or null when the
 *  title, the description and the cover text were all written for the video as it is. */
function metaStale(take, seedTake) {
  if (!take) return null;
  const hist = []; for (const h of take.history || []) for (const p of whatParts(h.what)) hist.push({ v: h.version, p });
  const scenes = take.scenes || [], s0 = new Map((seedTake?.scenes || []).map(s => [s.id, s])), effNow = effSeconds(take), planNow = takeSeconds(take);
  const edits = (i) => hist.filter(x => { const m = /^Edited scene (\d+)\b/.exec(x.p); return m && Number(m[1]) === i + 1; }).sort((a, b) => a.v - b.v);
  const rates = hist.map(x => ({ v: x.v, r: Number((RATE_RE.exec(x.p) || [])[1]) })).filter(x => x.r > 0).sort((a, b) => a.v - b.v);
  const fields = [];
  for (const fd of META) {
    const now = fieldText(take, fd.k); if (!now.trim()) continue;
    /* the example script's own words (never changed, or changed back to them word for word) were written for version 1 and are set
     * against its scenes; words of yours, for the version you last changed them in. R28: writtenForFields gives Studio's card the
     * same number for each field */
    const W = writtenIn(take, fd.k), seedBase = !!seedTake && (!W || now === fieldText(seedTake, fd.k));
    if (!seedBase && !W) continue;            // no example script and no change of yours on record: nothing to compare with
    const base = seedBase ? 1 : W, ch = []; let planned = 0;
    scenes.forEach((s, i) => {
      const es = edits(i), was = s0.get(s.id), after = es.filter(e => e.v > base);
      let dur = Number(s.dur) || 0;
      if (seedBase) {
        if (was && was.text !== s.text) ch.push({ i, v: es.length ? es[es.length - 1].v : take.version });
        if (was) dur = Number(was.dur) || 0;
      } else {
        if (after.length && (es.some(e => e.v <= base) || !was || was.text !== s.text)) ch.push({ i, v: after[after.length - 1].v });
        const m = after[0] && EDIT_RE.exec(after[0].p); if (m) dur = Number(m[2] || m[3]) || dur;
      }
      planned += dur;
    });
    const r0 = rates.filter(x => x.v <= base).pop(), rate = r0 ? r0.r : seedTake ? narrationRate(seedTake) : rates.length ? 1 : narrationRate(take);
    const effAt = Math.max(planned, planned / rate), lenCh = Math.round(effAt) !== Math.round(effNow);
    if (ch.length || lenCh) fields.push({ fd, v: base, seedBase, ch, effAt, lenCh });
  }
  if (!fields.length) return null;
  /* written for which version, oldest first: "Written for version 1: the description and the cover text. Written for version 3:
   * the title." */
  const groups = []; for (const x of [...fields].sort((a, b) => a.v - b.v)) { const g = groups.find(y => y.v === x.v); if (g) g.fds.push(x.fd); else groups.push({ v: x.v, fds: [x.fd] }); }
  const head = groups.map(g => `Written for version ${g.v}: ${metaNames(g.fds)}.`).join(' ');
  const sc = new Map(); for (const x of fields) for (const c of x.ch) sc.set(c.i, Math.max(sc.get(c.i) || 0, c.v));
  const scs = [...sc].sort((a, b) => a[0] - b[0]).map(([i, v]) => ({ i, v })), vs = [...new Set(scs.map(x => x.v))].sort((a, b) => a - b);
  const scWords = !scs.length ? '' : `${scs.length === 1 ? `scene ${scs[0].i + 1}'s words` : `the words of ${sceneList(scs)}`} (${vs.length === 1 ? 'version' : 'versions'} ${listWords(vs.map(String))})`;
  /* texts written for different versions: the changes are counted from the oldest of them, and say so ("The video changed since
   * version 2: …"), the length from the oldest text it changed for, with its version when that is a later one */
  const v0 = groups[0].v, since = groups.length > 1 ? ` version ${v0}` : '';
  const lf = fields.filter(x => x.lenCh).sort((a, b) => a.v - b.v)[0], est = effNow > planNow + 0.5;
  const lenWords = (long) => lf ? `length ${mmss(Math.round(lf.effAt))}${since && lf.v !== v0 ? ` (version ${lf.v})` : ''} to ${est ? 'about ' : ''}${mmss(Math.round(effNow))}${est && long ? (long === 2 ? ' (Tubeline estimate)' : ` with the narration at ${narrationRate(take)}×, a Tubeline estimate`) : ''}` : '';
  const changes = (long) => [lenWords(long), scWords].filter(Boolean).join('; ');
  /* the strongest thing a text written for the example script still says that you took out and no scene says now: a number or a
   * "no …" first ("The description still says “No bang”, which you took out of scene 2; no scene says it now.") */
  const cand = [];
  for (const x of fields.filter(y => y.seedBase && y.ch.length)) {
    const cs = x.ch.map(c => ({ i: c.i, ch: wordsChange(s0.get(scenes[c.i].id)?.text || '', scenes[c.i].text) }));
    for (const t of x.fd.k === 'description' ? sentences(descBody(fieldText(take, 'description'))) : [fieldText(take, x.fd.k)]) {
      const hs = staleHits(take, t, cs).filter(h => h.gone); if (!hs.length) continue;
      const strong = hs.filter(h => h.kind === 'neg' || (h.kind === 'num' && bigNum(h))), pick = strong.length ? strong : hs;
      cand.push({ strong: !!strong.length, text: `${cap1(x.fd.the)} still says ${qList(pick)}, which you took out of ${fromWords(pick)}; no scene says ${pick.length === 1 ? 'it' : 'them'} now.` });
    }
  }
  const detail = (cand.find(c => c.strong) || cand[0])?.text || '';
  const all = META.filter(fd => fields.some(x => x.fd === fd)), tail = `Read ${metaNames(all)} again.`;
  /* within 300 characters, whole sentences: the detail and the estimate's words go first, then the versions in one sentence */
  const tries = [[head, detail, 1], [head, detail, 2], [head, detail, 0], [head, '', 1], [head, '', 2], [head, '', 0], [`Written for an earlier version: ${metaNames(all)}.`, '', 2]];
  const message = tries.map(([h, d, long]) => `${h} The video changed since${since}: ${changes(long)}.${d ? ' ' + d : ''} ${tail}`).find(m => m.length <= 300) || clip(`Written for an earlier version: ${metaNames(all)}. ${tail}`, 300);
  const starts = []; scenes.reduce((n, s, i) => (starts[i] = n, n + (Number(s.dur) || 0)), 0);
  return { fields, message, at: scs.length ? starts[scs[0].i] ?? null : null };
}
/** R28: which version each of the title, description and cover text was written for, by the rule of the "Written for version N"
 *  check (metaStale), so Studio's card and the check name the same number for each field: {title, description, cover}. The
 *  example script's own words, word for word (never changed, or changed back to them), were written for version 1; words of yours,
 *  for the version you last changed that field in (store.js history: "Changed title, cover text"). Pass the take's video (its
 *  example script is found from it); without one, the take's own history decides. */
export function writtenForFields(take, video = null) {
  const st = video ? seedTakeOf(video, take) : seedTakeGuess(take), out = {};
  for (const fd of META) { const W = writtenIn(take, fd.k); out[fd.k] = !W || (st && fieldText(take, fd.k) === fieldText(st, fd.k)) ? 1 : W; }
  return out;
}
/** R24: the words a viewer can see on scene i's picture, as the player draws it for the take as it is now: the label shown with
 *  it (sceneLabel: none when the scene's words already say it) and every word written on the frame, each as drawn ("MYTH 1 OF
 *  3"). Never the picture's description for screen readers, which can name what the frame shows only as a drawing. null when the
 *  player is not loaded (pictureText is read then). Kept for the last few takes asked about. */
const unEsc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, '\'').replace(/&amp;/g, '&');
const visMemo = new Map();
function visibleWords(take, i) {
  const sc = take?.scenes?.[i]; if (!PLAYER?.drawLayers || !sc) return null;
  const key = JSON.stringify([take.id, take.label, i, (take.scenes || []).map(s => [s.text, s.visual])]);
  if (visMemo.has(key)) return visMemo.get(key);
  let out = null;
  try {
    const L = PLAYER.drawLayers(sc.visual?.kind, sc.visual?.params, sc.visual?.caption, { look: PLAYER.lookOf(take), way: PLAYER.shotsOf(take)[i]?.way, hook: PLAYER.hookOf(take, i) });
    const drawn = [];
    for (const svg of [L.bg, L.fg]) for (const m of String(svg || '').matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)) { const t = unEsc(m[1].replace(/<tspan\b[^>]*>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(); if (t) drawn.push(t); }
    const lab = PLAYER.sceneLabel(take, i);
    out = [...new Set([lab, ...drawn].filter(Boolean))];
  } catch { out = null; }
  visMemo.set(key, out); if (visMemo.size > 60) visMemo.delete(visMemo.keys().next().value);
  return out;
}
/** A description without its Sources list, hashtags and links: the sentences that say something. R25: its line breaks are kept
 *  (one per line, blank lines dropped), so each line is read on its own, as the owner wrote it. */
const descBody = (d) => String(d || '').split(/\n\s*Sources:/i)[0].replace(/https?:\/\/\S+/g, ' ').replace(/(^|[ \t])#[\p{L}\p{N}_]+/gmu, '$1')
  .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
/** The description's Sources list set against the sources this take's claims use. Titles are compared without brackets,
 *  punctuation or case, so "Rotation of a Moonless Earth (abstract)" on a claim is the listed "Rotation of a Moonless Earth
 *  (Lissauer, Barnes and Chambers)". Returns {listed, unused: [{title, pub}] (named, but no claim uses it), missing: [{title,
 *  publisher, n}] (a claim's source the list does not name), waiting: [{title, pub, scenes}] (named, used by no claim now, but
 *  it is the source of a scene whose new words wait for a re-check: R22, never called unused while the re-check offers it back),
 *  extra: [{title, pub}] (R28: named by you, not by the example script, and used by no claim: its line needs you on its own)},
 *  or null when the description has no Sources list. pending: [{i, sources: [{title}]}] (oldSources of the scenes to re-check).
 *  seedTake: the example script's take, whose own Sources list says which entries Tubeline wrote. */
const srcKey = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, '\'').replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function listedIn(d) {
  const m = /\n\s*Sources:\s*\n([\s\S]*)$/i.exec(String(d || '')); if (!m) return null;
  const listed = [];
  for (const line of m[1].split('\n')) {
    const l = line.trim(); if (!/^[-•*]\s*/.test(l)) continue;
    const body = l.replace(/^[-•*]\s*/, ''), c = body.indexOf(': '), pub = c > 0 ? body.slice(0, c) : '';
    for (const t of (c > 0 ? body.slice(c + 2) : body).split(/;\s*/)) if (t.trim()) listed.push({ title: t.trim(), pub, k: srcKey(t) });
  }
  return listed;
}
function sourcesList(take, pending = [], seedTake = null) {
  const listed = listedIn(take?.description); if (!listed) return null;
  const key = srcKey;
  /* R28: a page the example script's own Sources list does not name was put there by you: that entry is a line you wrote (one
   * Needs you, from the line diff), never also a "Look at this" saying no claim uses it. Kept apart as `extra`, so the note never
   * says the list names "no other" source */
  const tube = new Set((listedIn(seedTake?.description) || []).map(x => x.k));
  const used = (take.claims || []).filter(c => c.source?.url && c.status !== 'opinion');
  const extra = listed.filter(x => x.k && !tube.has(x.k) && !used.some(c => key(c.source.title) === x.k));
  const notUsed = listed.filter(x => x.k && tube.has(x.k) && !used.some(c => key(c.source.title) === x.k));
  const waitFor = (x) => pending.filter(p => p.sources.some(s => key(s.title) === x.k)).map(p => p.i);
  const waiting = notUsed.filter(x => waitFor(x).length).map(x => ({ ...x, scenes: waitFor(x) })), unused = notUsed.filter(x => !waitFor(x).length);
  const missing = [];
  used.forEach(c => { const k = key(c.source.title || c.source.url); if (k && !listed.some(x => x.k === k) && !missing.some(y => y.k === k)) missing.push({ k, title: c.source.title || c.source.url, publisher: c.source.publisher || '', n: take.claims.indexOf(c) + 1 }); });
  return { listed, unused, missing, waiting, extra };
}
/** The sources the example script's words for a scene used (before you changed them): [{title, publisher, url}], one per link.
 *  [] without a seed, or for a scene the example gave no source. What "Add a source" can offer back for a re-check (R22). */
function oldSourcesOf(seedTake, sceneId) {
  const s0 = (seedTake?.scenes || []).find(s => s.id === sceneId), out = [];
  for (const id of s0?.claimIds || []) { const c = (seedTake.claims || []).find(x => x.id === id); if (c?.source?.url && !out.some(o => o.url === c.source.url)) out.push({ title: c.source.title || '', publisher: c.source.publisher || '', url: c.source.url }); }
  return out;
}
/** The scenes of a take whose new words wait for a re-check, with the sources their old words used: [{i, sources}]. */
function pendingRechecks(take, seedTake) {
  const byId = new Map((take?.claims || []).map(c => [c.id, c]));
  return (take?.scenes || []).map((s, i) => ({ i, s })).filter(x => (x.s.claimIds || []).some(id => needsRecheck(byId.get(id)))).map(x => ({ i: x.i, sources: oldSourcesOf(seedTake, x.s.id) }));
}

/* ---------- what you write in the title, description and cover text (R26) ----------
 * The example script's title, description and cover text were written with it and checked against the same sources. Four rounds
 * in a row (R22 to R25) word matching let a line the owner wrote slip past (a negation, a contraction, a tense, a verbless phrase),
 * because Tubeline cannot reliably understand sentences. So it no longer judges lines you write:
 *  - a line that is not word for word the example script's own line for that field is YOURS. Each is ONE "Needs you", worded the
 *    same in the title, the description and the cover: "You wrote this line. Tubeline does not check facts you write, so it
 *    cannot tell whether it is true." It is ONE claim without a source (id fm_…), listed with the take's claims as "Written by you,
 *    no source", so Add a source works on it, with Change it and Mark as fine beside it. Approval waits until each is dealt with;
 *  - R27: there is no exception for a question. "Why Is the Moon Not Drifting Away From Earth?" uses only words the scenes say
 *    and still says the opposite of scene 8; "No Moon?" says as much as "No Moon.". A question you write needs you like any line;
 *    the only line let through is the example script's own line for that field, word for word;
 *  - "Save, I checked it" (saveCheckedLine) changes a line and vouches for it in one step: the activity keeps your reason, and the
 *    final checks mark that line "Checked by you: <reason>";
 *  - every line, yours or the example's, is still read for the length and count it says ("under a minute", "Three Myths")
 *    against the take as it runs: that is a measurement, not a judgement of your words. */
const META = [
  { k: 'title', check: 'title', the: 'the title' },
  { k: 'description', check: 'description', the: 'the description' },
  { k: 'cover', check: 'thumbnail', the: 'the cover text' }
];
/** A field's text as it is stored, whole: the description with its Sources list, hashtags and anything after them. */
const fieldText = (t, k) => k === 'title' ? String(t?.title || '') : k === 'cover' ? String(t?.thumbnail?.text || '') : String(t?.description || '');
/* ---------- R28: which lines are yours, as a plain line diff ----------
 * Four rounds of word matching let lines slip, and R27's reviewers found the description read only up to "Sources:": a sentence
 * after the hashtags, an entry added to the Sources list and text joined onto a hashtag were never seen. So the field is not
 * parsed for meaning at all: it is cut into lines, and each line into sentences, the same way for Tubeline's own text and for the
 * text as it is now, and the two are compared word for word (case, curly quotes and spacing aside). Where a line sits does not
 * matter. On a hashtag line (one that starts with "#"), Tubeline's own hashtags are left alone, and every other run of words on it
 * is compared as text (so "#physics", "#scienceathomeWhat" and a sentence typed after the hashtags are yours). */
const TAG_RE = /^#[\p{L}\p{N}_]+$/u;
/** Tubeline's own hashtags in a description, in lower case. */
const tagsIn = (d) => new Set(String(d || '').split(/\s+/).filter(w => TAG_RE.test(w)).map(w => w.toLowerCase()));
/* a sentence ends at . ! or ? (with any closing quote or bracket) before a space or the end of the line, so "3.8 cm", "nasa.gov"
 * and a source title such as "How Does Webb See Back in Time?; Tides" stay whole */
const SEN_END = /[.!?]+["”’')\]]*(?=\s|$)/g;
function sentenceSpans(text, base) {
  const out = [], s = String(text || ''); let from = 0, m;
  const push = (a, b) => { const seg = s.slice(a, b), lead = seg.length - seg.trimStart().length, t = seg.trim(); if (t) out.push({ sen: t, start: base + a + lead, end: base + a + lead + t.length }); };
  SEN_END.lastIndex = 0;
  while ((m = SEN_END.exec(s))) { push(from, m.index + m[0].length); from = m.index + m[0].length; }
  push(from, s.length);
  return out;
}
/* where a line of the description sits, in words for Studio (the finding's words are the same wherever it sits) */
const PLACE_WORDS = { sources: 'in the Sources list', tags: 'on the hashtag line', after: 'after the hashtags' };
/** A field cut into the pieces the line diff compares: [{sen, start, end (where it sits in the field's text), place ('' |
 *  'sources' | 'tags' | 'after'), tag (true: only Tubeline's own hashtags, never yours)}]. tags: Tubeline's own hashtags (tagsIn). */
function fieldUnits(k, raw, tags = new Set()) {
  const s = String(raw || ''), out = [], desc = k === 'description'; let pos = 0, place = '';
  const onlyTags = (x) => { const ws = x.split(/\s+/).filter(Boolean); return ws.length > 0 && ws.every(w => tags.has(w.toLowerCase())); };
  for (const line of s.split('\n')) {
    const ls = pos; pos += line.length + 1;
    const t = line.trim(); if (!t) continue;
    if (desc && /^sources:/i.test(t)) place = 'sources';
    if (desc && t.startsWith('#')) {
      /* runs of tokens: Tubeline's own hashtags, or anything else (cut into sentences like any text) */
      const toks = [...line.matchAll(/\S+/g)].map(m => ({ a: ls + m.index, b: ls + m.index + m[0].length, mine: !tags.has(m[0].toLowerCase()) }));
      for (let i = 0; i < toks.length;) {
        let j = i; while (j + 1 < toks.length && toks[j + 1].mine === toks[i].mine) j++;
        const a = toks[i].a, b = toks[j].b;
        if (!toks[i].mine) out.push({ sen: s.slice(a, b), start: a, end: b, place: 'tags', tag: true });
        else for (const u of sentenceSpans(s.slice(a, b), a)) out.push({ ...u, place: 'tags', tag: false });
        i = j + 1;
      }
      place = 'after';
      continue;
    }
    for (const u of sentenceSpans(line, ls)) out.push({ ...u, place: desc ? place : '', tag: desc && onlyTags(u.sen) });
  }
  return out;
}
/** The example script's take that a take was made from, found without its video (by label and first scene), for withLine. */
function seedTakeGuess(take) {
  for (const sd of Object.values(SEEDS)) { const st = (sd.takes || []).slice(0, 3).find((x, i) => (x.label || 'ABC'[i]) === take?.label && (x.scenes || [])[0]?.id === take?.scenes?.[0]?.id); if (st) return st; }
  return null;
}
const cap1 = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
const normSen = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, '\'').replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
/* words that say something goes or stays: only used to tell a part of a line with a verb (hasVerb) */
const POL = Object.create(null);
for (const [k, ws] of Object.entries({
  gone: 'lose loses lost losing vanish vanishes vanished vanishing disappear disappears disappeared disappearing end ends ended stop stops stopped gone cease ceases ceased die dies died destroyed collapse collapses collapsed',
  stay: 'stay stays stayed staying keep keeps kept keeping remain remains remained continue continues continued survive survives survived'
})) for (const w of ws.split(' ')) POL[w] = k;
const STATE = new Set(('is are was were be been being am has have had will would could can may might must should shall does do did isn\'t aren\'t wasn\'t weren\'t won\'t wouldn\'t ' +
  'can\'t cannot doesn\'t don\'t didn\'t it\'s that\'s there\'s causes caused means meant makes made becomes became gets got goes went comes came happens happened turns drifts moves pulls holds raises spins ' +
  'grow grows grew rise rises rose shrink shrinks shrank drop drops dropped fall falls fell increase increases increased decrease decreases decreased').split(' '));
/* verbs that often carry a claim in a short line ("volcanoes erupt", "the Moon exploded"): with STATE and POL, they tell a part of a
 * line that says something happens from one that only names a length ("A thought experiment in under a minute"), for videoLengths */
const EVENT = new Set(('erupt erupts erupted explode explodes exploded crash crashes crashed freeze freezes froze frozen melt melts melted flood floods ' +
  'flooded sink sinks sank shake shakes shook burn burns burned boil boils boiled spin spins spun wobble wobbles wobbled appear appears appeared ' +
  'change changes changed fly flies flew hit hits split splits break breaks broke cool cools cooled heat heats heated glow glows glowed').split(' '));
/** Whether a part of a line has a verb that says something happens or is so ("is", "would", "drops", "erupt"). */
const hasVerb = (s) => words(s).some(w => { const b = bare(w); return STATE.has(b) || !!POL[b] || EVENT.has(b); });
/** The version in which you last wrote a field, read from the version history store.js keeps ("Changed title, cover text"),
 *  or 0 when no entry says (the example's own, or a history older than the 50 entries kept). */
function writtenIn(take, k) {
  const names = k === 'cover' ? ['cover text', 'thumbnail', 'cover'] : [k]; let v = 0;
  for (const h of take?.history || []) for (const p of whatParts(h.what)) { const m = /^Changed (.+)$/.exec(p); if (m && m[1].split(/,\s*/).some(x => names.includes(x))) v = Math.max(v, h.version); }
  return v;
}
/** R26: a number as a picture writes it, with the unit right after it ("85°", "0°", "3.8 cm"), found as a whole number (the "0"
 *  of "20" is never it), or the number alone. */
function numUnit(text, num) {
  const s = String(text || ''), m = new RegExp(`(^|[^\\d.,])(${escRe(num)})(?![\\d])`, 'i').exec(s); if (!m) return num;
  const at = m.index + m[1].length + m[2].length, u = /^[ \t-]*(%|°|per ?cent\b|percent\b|(?:degrees?|cm|mm|km|metres?|meters?|centimetres?|centimeters?|kilometres?|kilometers?|hours?|days?|years?|times)\b)/i.exec(s.slice(at));
  return u ? s.slice(m.index + m[1].length, at + u[0].length).trim() : num;
}
/* ---------- R24: length and count words in the title, description and cover text ----------
 * "under a minute", "in 30 seconds", "a 45-second video", "Three Myths Checked": set against what the version shown really runs
 * (effSeconds: the longer of the planned cut and the narration estimate) and how many scenes, myths or steps it has. The SAME
 * test for every line of the three fields, the example script's own lines included, so a kept line that no longer fits the take
 * is caught after any change. */
/* words that say a duration is the video's own length */
const VIDEO_WORD = /\b(?:videos?|shorts|clips?|explained|explainer|watch)\b/i;
const DUR_WORD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, fifty: 50, sixty: 60, ninety: 90 };
const DUR_RE = /\b(half[\s-]+an?|\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty-five|forty|fifty|sixty|ninety)[\s-]+(seconds?|secs?|minutes?|mins?)\b/gi;
const BOUND_MAX = /(?:^|\s)(under|less than|within|no more than|up to|at most)$/, BOUND_MIN = /(?:^|\s)(over|more than|at least)$/, NEAR = /(?:^|\s)(about|around|roughly|nearly|almost|just|only)$/;
/** The lengths a line says the VIDEO runs: [{said ("under a minute"), secs, n (the number as written: 60, or 1 for "a minute"),
 *  bound: 'max' | 'min' | 'about'}]. A duration counts as the video's length only when the line says so: "a 45-second video",
 *  "explained in 60 seconds", "in under a minute", or a part of the line with no verb in it ("A thought experiment in under a
 *  minute: …"). A duration in a part that says something else happens ("Over 2 billion people would notice within 5 minutes",
 *  "tides would drop in 5 minutes") is not the video's length: it is a number like any other, and needs a source (R21). */
function videoLengths(sen) {
  const s = String(sen || ''), out = [], vid = VIDEO_WORD.test(s);
  for (const m of s.matchAll(DUR_RE)) {
    const raw = m[1].toLowerCase().replace(/\s+/g, ' '), n = /^half/.test(raw) ? 0.5 : /^\d/.test(raw) ? Number(raw) : DUR_WORD[raw];
    if (n == null || !(n > 0)) continue;
    const secs = n * (/^m/i.test(m[2]) ? 60 : 1), end = m.index + m[0].length;
    const pre = s.slice(Math.max(0, m.index - 30), m.index).toLowerCase().replace(/\s+$/, ''), after = s.slice(end, end + 24).toLowerCase();
    /* the part of the line the duration is in: between commas, colons, semicolons or the line's ends */
    const a = Math.max(s.lastIndexOf(',', m.index), s.lastIndexOf(';', m.index), s.lastIndexOf(':', m.index)) + 1, rel = s.slice(end).search(/[,;:.!?]/);
    const part = s.slice(a, rel < 0 ? s.length : end + rel).trim().replace(/^["“(]+|["”)]+$/g, '');
    const adj = /^[\s-]*(?:long\s+)?(?:videos?|shorts?|clips?|explainers?|watch)\b/.test(after);
    const lead = /(?:^|[\s(])(?:in|under|within)(?:\s+(?:just|only|about|around|under|less than|over))?$/.test(pre) || /(?:^|\s)(?:less than|no more than|up to|at most)$/.test(pre);
    const alone = new RegExp(`^(?:in\\s+)?${m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i').test(part);
    if (!(adj || alone || (lead && (!hasVerb(part) || vid)))) continue;
    const mx = BOUND_MAX.exec(pre), mn = BOUND_MIN.exec(pre), nr = NEAR.exec(pre), bound = mx ? 'max' : mn ? 'min' : 'about';
    /* quoted as the line writes it, with the word before it that says how near ("about a minute", "under a minute") */
    const lw = (mx || mn || nr)?.[1] || '', gapL = m.index - s.slice(0, m.index).trimEnd().length, said = lw ? s.slice(m.index - gapL - lw.length, end) : m[0];
    out.push({ said: said.replace(/\s+/g, ' '), secs, n: /^half/.test(raw) ? 0 : n, bound });
  }
  return out;
}
/** Does a length a line says miss what the take runs (eff seconds)? "under a minute": over 60; "over a minute": under 60; "in 30
 *  seconds": more than 5 seconds or a quarter away. */
const lenMiss = (L, eff) => !!eff && (L.bound === 'max' ? eff > L.secs + 0.5 : L.bound === 'min' ? eff < L.secs - 0.5 : Math.abs(eff - L.secs) > Math.max(5, L.secs * 0.25));
const COUNT_N = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const COUNT_RE = /\b(\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:[\p{L}’'-]+\s+)?(myths?|facts?|steps?|things?)\b/giu;
/** The counts a line says the video has: "Three Myths Checked", "in 5 facts", "3 easy steps": [{said, n, noun}]. */
function countWords(sen) {
  const out = []; for (const m of String(sen || '').matchAll(COUNT_RE)) { const w = m[1].toLowerCase(), n = /^\d/.test(w) ? Number(w) : COUNT_N[w]; if (n) out.push({ said: m[0], n, noun: m[2].toLowerCase().replace(/s$/, '') }); }
  return out;
}
/** What the version shown has to count: scenes, scenes drawn as a myth, at-home steps, scenes that make a claim. */
function takeCounts(take) {
  const sc = take?.scenes || [], k = (x) => sc.filter(s => s.visual?.kind === x).length;
  return { scenes: sc.length, myths: k('myth'), steps: k('at_home'), claimScenes: sc.filter(s => (s.claimIds || []).length).length };
}
const countMiss = (c, k) => c.noun === 'myth' ? c.n !== k.myths : c.noun === 'step' ? c.n !== (k.steps || k.scenes) : c.n !== k.scenes && c.n !== k.claimScenes;
const countHas = (c, k) => c.noun === 'myth' ? `${k.myths} ${k.myths === 1 ? 'scene' : 'scenes'} drawn as a myth`
  : c.noun === 'step' && k.steps ? `${k.steps} at-home ${k.steps === 1 ? 'step' : 'steps'}`
  : `${k.scenes} scenes${c.noun !== 'step' && k.claimScenes !== k.scenes ? `, ${k.claimScenes} of them with a claim` : ''}`;
/** What the version shown runs and counts, for these checks: {planned, rate, eff, counts}. */
const metaContext = (take) => ({ planned: takeSeconds(take), rate: narrationRate(take), eff: effSeconds(take), counts: takeCounts(take) });
/* a length inside brackets, never with brackets of its own: "49 seconds" or "1:04" */
const lenShort = (n) => { n = Math.round(n); return n < 60 ? `${n} ${n === 1 ? 'second' : 'seconds'}` : mmss(n); };
/** How the take runs, in words: "49 seconds", or "about 1:05 (65 seconds) with the narration at 0.75×, a Tubeline estimate; the
 *  planned cut is 49 seconds" when a slower voice runs past the cut. */
function runsWords(cx) {
  return cx.eff > cx.planned + 0.5 ? `about ${secWords(cx.eff)} with the narration at ${cx.rate}×, a Tubeline estimate; the planned cut is ${lenShort(cx.planned)}` : secWords(cx.planned);
}
/* the one sentence every field uses for a line you wrote (R26). R27: a question you write gets it too: there is no exception */
/* ---------- R40: the title check, one judge (titles.js) for Studio and Publishing ---------- */
/** What a take's title is checked as: the take and version, on the channel connected now. */
export const titleOf = (take, video, doc) => ({ videoId: video?.id || videoOf(take, doc)?.id || '', variantId: take?.id || '', version: take?.version || 0, title: take?.title || '', channelId: doc?.connections?.youtube?.channelId || '' });
/** The id Studio's originality finding has for a check's result (titles.js checkKey): Publishing finds his decision by it. */
export const titleIdFor = (take, c) => 'pf_' + hash16(take.id + '|originality|' + TITLES.checkKey(c));
/** Studio's title finding of the take's version shown, or null. */
export const titleFindingOf = (take) => (take?.findings || []).find(f => f.check === 'originality' && f.version === take.version) || null;
/* ---------- R47: what a field of a Short that is not out yet says now: ONE answer for Live and Studio ----------
 * Live's "Draft it in Studio" dialog and Studio's card for words from Live used to work this out each on their own, and for a Short
 * with no takes they said "no words to change" and "Nothing yet" for the title, while the same screens named the Short by its
 * title. draftNow decides it once: with a take, that take's words for the field; with no takes, the title is the Short's own title
 * (the one every screen names it by: shell.js outTitle, which has no approved take to read then) and the opening line,
 * description and cover text have no words yet. Both screens show its words and compare "the same words" against its text.
 * Reading it changes nothing. */
export const NOW_FIELD_NAMES = Object.freeze({ hook: 'opening line', title: 'title', description: 'description', cover: 'cover text' });
/** A take's words for one field: the opening line is scene 1's words; the others are stored whole (fieldText). '' for no take. */
export const takeFieldWords = (t, f) => !t || !NOW_FIELD_NAMES[f] ? '' : f === 'hook' ? String(t.scenes?.[0]?.text || '') : fieldText(t, f);
/** The take a Short's words are read from when no take is named: the approved take, else the newest take, else null. */
export const nowTakeOf = (video) => { const vs = video?.variants || []; return vs.find(x => x.id === video?.approvedVariantId) || vs[vs.length - 1] || null; };
/** {text, take, label, from: 'take'|'short'|'none', quote, line}: `text` is what "now" is (the words to prefill and to compare
 *  against), `quote` the short form for a list ("Take A: “…”"), `line` the whole sentence ("Now (take A): “…”"). Pass the take a
 *  screen puts the words into (Studio: the take it shows); without one, nowTakeOf decides. */
export function draftNow(video, field, take = nowTakeOf(video)) {
  const name = NOW_FIELD_NAMES[field] || 'words', t = take || null;
  if (t) {
    const text = takeFieldWords(t, field), lab = String(t.label || '').trim(), who = lab ? `take ${lab}` : 'this take';
    const quote = text ? `${lab ? `Take ${lab}` : 'This take'}: “${text}”` : `${lab ? `Take ${lab}` : 'This take'} has no ${name}`;
    return { text, take: t, label: lab, from: 'take', quote, line: text ? `Now (${who}): “${text}”` : `Now (${who}): it has no ${name}.` };
  }
  const own = field === 'title' ? String(video?.title || '').trim() : '';
  if (own) return { text: own, take: null, label: '', from: 'short', quote: `“${own}”, the Short's own title (it has no takes yet)`,
    line: `Now: “${own}”, the Short's own title. It has no takes yet; once they are made, each take has its own title.` };
  return { text: '', take: null, label: '', from: 'none', quote: `None yet: it has no takes yet`, line: `Now: it has no takes yet, so it has no ${name} yet.` };
}
/* ---------- R49: where a Short stands on takes: ONE answer for Studio's facts line, its empty card and its list ----------
 * Studio's facts line said "no takes yet" under a demo record that went out days ago (the sample channel's history was made up
 * before takes were tracked in Tubeline), while its list row and its empty card each worked the same fact out on their own.
 * takesState decides it once. A Short that is scheduled or published with no takes is a record, never "not made yet".
 * {key: 'takes' | 'record' | 'none', n, short (for a line of facts), head (a card's heading), line (a whole sentence)}.
 * Queued for RICHARD's AI and open drafts are told apart by the screen first (shell.js isQueued, isOpenDraft); this is what is
 * left. Reading it changes nothing. */
export const SENT_STAGES = Object.freeze(['scheduled', 'published']);
export function takesState(video) {
  const n = (video?.variants || []).length;
  if (n) return { key: 'takes', n, short: `${n} ${n === 1 ? 'take' : 'takes'}`, head: `${n} ${n === 1 ? 'take' : 'takes'}`, line: '' };
  if (SENT_STAGES.includes(video?.stage)) {
    const out = video.stage === 'scheduled' ? 'was booked' : 'went out';
    return video.demo
      ? { key: 'record', n: 0, short: 'demo record: made up for the sample channel, with no takes in Tubeline', head: 'No takes in Tubeline',
        line: `This demo record was made up for the sample channel before takes were tracked in Tubeline, so it has no takes here. Nothing was really uploaded.` }
      : { key: 'record', n: 0, short: 'no takes in Tubeline', head: 'No takes in Tubeline', line: `This video ${out} before takes were tracked in Tubeline, so it has no takes here.` };
  }
  return { key: 'none', n: 0, short: 'no takes yet', head: 'No takes yet', line: 'This video has no takes yet.' };
}
const SENT_ALREADY = ' This take and version already went out, so there is nothing to decide here now.';
const TT_NO_TITLE = ' This video is only for TikTok, which posts no title, so nothing waits on this.';
export const OWN_LINE = 'You wrote this line. Tubeline does not check facts you write, so it cannot tell whether it is true.';
/** Every line of the title, description and cover text that the final checks have something to say about, by ONE rule for the
 *  three fields (R26): every line you wrote (one the example script did not have for that field, word for word, or every line of
 *  a take with no example) is yours, and needs you, a question included (R27); every line, yours or the example's, is read for its
 *  length and count words against the version shown (R24). Returns [{field, sen, own, id (fm_ claim id), v (version you wrote it
 *  in, or 0), len {said, secs, bound, eff, planned, rate} (a length the take does not run), count {said, n, noun, has} (a count it
 *  does not have), cx, needsClaim (yours: one claim without a source), fieldBlock (a length or count to change)}].
 *  R51: pass the take's video, and Tubeline's own money words for it in the description (tubelineMoneyLines: its money line and the
 *  Money route's "what to say" lines for the Short's answer, word for word) are Tubeline's, not yours, like the example script's own
 *  lines: "Add the money line" no longer asks him to fact-check Tubeline's sentence. Any other wording he types stays his. */
export function metaReview(take, seedTake = null, video = null) {
  if (!take) return [];
  const out = [], cx = metaContext(take), tubeline = new Set(tubelineMoneyLines(video));
  for (const field of META) {
    const raw = fieldText(take, field.k); if (!raw.trim()) continue;
    /* R28: Tubeline's own text for this field, cut the same way, each sentence as many times as Tubeline wrote it: a second copy
     * of one of its sentences is a line you added */
    const seedRaw = seedTake ? fieldText(seedTake, field.k) : '', tags = field.k === 'description' ? tagsIn(seedRaw) : new Set();
    const left = new Map(); for (const u of fieldUnits(field.k, seedRaw, tags)) if (!u.tag) { const k = normSen(u.sen); left.set(k, (left.get(k) || 0) + 1); }
    const twice = new Set(left.keys()), v = writtenIn(take, field.k), seen = new Map();
    for (const u of fieldUnits(field.k, raw, tags)) {
      if (u.tag) continue;                                   // only Tubeline's own hashtags
      /* R52: a line of the description (TikTok's caption) that only points at a link (linkOnlyLine) is not a fact to check: the
       * link looks say what is wrong with it, and there is no source for where a link is */
      const key = normSen(u.sen), n = left.get(key) || 0, own = !n && !(field.k === 'description' && (tubeline.has(key) || linkOnlyLine(u.sen, video))); if (n) left.set(key, n - 1);
      /* a Sources entry names a page: its words say nothing about this video's length or how many myths it has */
      const lens = u.place === 'sources' ? [] : videoLengths(u.sen), counts = u.place === 'sources' ? [] : countWords(u.sen);
      const L = lens.find(x => lenMiss(x, cx.eff)) || null, C = counts.find(c => countMiss(c, cx.counts)) || null;
      if (!own && !L && !C) continue;
      const id = (FM + hash16(field.k + '|' + key + (own && twice.has(key) ? '|copy' : ''))).slice(0, 40);
      /* the same line twice is one line (one check, one claim); every place it sits is kept, so "Save, I checked it" finds it */
      if (seen.has(id)) { seen.get(id).spans.push([u.start, u.end]); continue; }
      const len = L ? { ...L, eff: cx.eff, planned: cx.planned, rate: cx.rate } : null, count = C ? { ...C, has: countHas(C, cx.counts) } : null;
      /* R27: a line you wrote needs you whatever its form: a statement, a phrase, an instruction or a question */
      const m = { field, sen: u.sen, own, id, v, len, count, cx, fieldBlock: !!len || !!count, needsClaim: own, start: u.start, end: u.end, spans: [[u.start, u.end]], place: u.place, tags: [...tags] };
      seen.set(id, m); out.push(m);
    }
  }
  return out;
}
/* ---------- "Change it" for one line you wrote (R21, R26) ----------
 * A final check about a line you wrote in the title, description or cover (R26: every such line, since Tubeline does not check
 * facts you write; or a length the take does not run) can be dealt with three ways: add a source, change that one line (Save, or
 * Save, I checked it: saveCheckedLine), or mark it as fine with a reason. These say which line a finding is about and how the
 * field reads with new words for it, so Studio can offer "Change it" on every such finding. Changing a line is a change of the
 * title, description or cover text: only the title and description step and the final checks are made again (DEPENDS.metadata). */
const findingIdFor = (take, check, key) => ('pf_' + hash16(take.id + '|' + check + '|' + key)).slice(0, 40);
const metaMemo = new Map();
function metaReviewOf(take, video) {
  /* R24: the scenes' words and lengths, their pictures and the narration speed are part of the key: length and count words are
   * read against them */
  const st = seedTakeOf(video, take), key = JSON.stringify([take.id, take.version, take.title, take.description, take.thumbnail?.text || '', (take.claims || []).length, st ? 1 : 0,
    narrationRate(take), (take.scenes || []).map(s => [s.text, s.dur, s.visual?.kind || '', (s.claimIds || []).length]), tubelineMoneyLines(video), productKey(video?.money?.product)]);
  if (metaMemo.has(key)) return metaMemo.get(key);
  const r = metaReview(take, st, video); metaMemo.set(key, r); if (metaMemo.size > 24) metaMemo.delete(metaMemo.keys().next().value);
  return r;
}
/** The line a finding is about, when it is about one line of the title, description or cover (one rule for the three fields):
 *  {field: 'title' | 'description' | 'cover', check (the finding check that field uses: 'title' | 'description' | 'thumbnail'),
 *  the ("the description"), sentence (the line as written), label ("Your line in the description", or "The line in the
 *  description" for the example script's own line), own (you wrote it), kind ('meta_claim': a line you wrote, which Tubeline does
 *  not check; 'meta_length': a length or count the take does not have)}, or null for any other finding (or once the line is gone).
 *  Pass the take's video: without it every line counts as yours (the example script's own lines are known from its seed). */
export function metaLine(f, take, video = null) {
  if (!f || !take) return null;
  const fm = fmClaim({ id: f.claimId }), mine = ['title', 'description', 'thumbnail', 'unsourced_claim'].includes(f.check);
  if (!mine || (f.check === 'unsourced_claim' && !fm)) return null;
  /* found by the finding's id, never by its wording (R23) */
  const idFor = (x, k) => f.id === findingIdFor(take, x.field.check, k + x.id);
  let kind = '';
  const m = metaReviewOf(take, video).find(x => {
    if (fm && x.id === f.claimId) return (kind = 'meta_claim');
    for (const [k, kd] of [['claim|', 'meta_claim'], ['len|', 'meta_length']]) if (idFor(x, k)) return (kind = kd);
    return false;
  });
  /* R28: where the line sits (at: where it starts in the field; place: "in the Sources list", …) and Tubeline's own hashtags, so
   * withLine changes that very line, wherever it is */
  return m ? { field: m.field.k, check: m.field.check, the: m.field.the, sentence: m.sen, label: `${m.own ? 'Your line' : 'The line'} in ${m.field.the}`, own: m.own, kind,
    place: PLACE_WORDS[m.place] || '', at: m.start, tags: m.tags } : null;
}
/** R24: what a final check is about, for Studio: 'meta_claim' | 'meta_length' (one line of the title, description or cover,
 *  metaLine), 'meta_stale' (the title, description and cover text were written for another version of the video), or '' for any
 *  other check. A finding keeps its shape (contracts preflightFinding keeps no extra field), so ask here. */
export function findingKind(f, take, video = null) {
  if (!f) return '';
  if (f.check === 'meta_stale') return 'meta_stale';
  return metaLine(f, take, video)?.kind || '';
}
const escRe = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The setTakeMeta patch that puts `text` in place of that line, everything else as it was ({title} | {description} | {thumbnail:
 *  {text}}). R28: the line is found where it sits, anywhere in the field (a paragraph, the Sources list, the hashtag line or after
 *  it), by the same cut as the line diff (fieldUnits), so only that line changes. An empty text takes the line out (a line left
 *  empty goes with its line break). null when the line is no longer there, or nothing would change. */
export function withLine(take, line, text) { return lineEdit(take, line, text)?.patch || null; }
/** withLine, with where the new words sit in the field: {patch, at, len}, or null. */
function lineEdit(take, line, text) {
  if (!take || !line?.sentence) return null;
  const k = ['title', 'description', 'cover'].includes(line.field) ? line.field : 'description', raw = fieldText(take, k), key = normSen(line.sentence);
  const st = seedTakeGuess(take), seedRaw = st ? fieldText(st, k) : '';
  const tags = k !== 'description' ? new Set() : Array.isArray(line.tags) ? new Set(line.tags) : tagsIn(seedRaw);
  const us = fieldUnits(k, raw, tags).filter(u => !u.tag && normSen(u.sen) === key); if (!us.length) return null;
  /* the place metaLine gave, while the line is still there; else the first copy that is yours (Tubeline's own copies come first) */
  const mine = fieldUnits(k, seedRaw, tags).filter(u => !u.tag && normSen(u.sen) === key).length;
  const u = us.find(x => x.start === line.at) || (line.own === false ? us[0] : us[mine] || us[us.length - 1]);
  const nw = String(text ?? '').replace(/\s+/g, ' ').trim();
  let out, at = u.start;
  if (nw) out = raw.slice(0, u.start) + nw + raw.slice(u.end);
  else {
    /* taken out: a line left empty goes with its line break; the paragraphs around it stay apart */
    const ls = raw.lastIndexOf('\n', u.start - 1) + 1, le0 = raw.indexOf('\n', u.end), le = le0 < 0 ? raw.length : le0;
    const rest = (raw.slice(ls, u.start) + raw.slice(u.end, le)).replace(/[ \t]{2,}/g, ' ').trim();
    out = rest ? raw.slice(0, ls) + rest + raw.slice(le) : raw.slice(0, ls) + raw.slice(le0 < 0 ? le : le + 1);
    out = out.replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '');
    if (!/\s$/.test(raw)) out = out.replace(/\s+$/, '');
  }
  if (k !== 'description') { at -= out.length - out.trimStart().length; out = out.trim(); }
  if (out === raw) return null;
  return { patch: k === 'title' ? { title: out } : k === 'cover' ? { thumbnail: { text: out } } : { description: out }, at: Math.max(0, at), len: nw.length };
}
/** R22: the ways out of a finding about a claim without a source or a line you wrote, for Studio's buttons, in order. Every such
 *  finding offers the same three: a source (for a re-check, filled in with the source the old words used, which you can keep or
 *  replace), new words for that one line or that scene, and "Mark as fine" with a reason. R24: the check that the title,
 *  description and cover text were written for another version offers [{kind: 'keep', label: 'Keep them', resolution (the words
 *  to keep with it: store.resolveFinding)}, {kind: 'meta', label: 'Change it', fields: ['title' | 'description' | 'cover']}].
 *  Returns
 *  [{kind: 'source', label: 'Add a source', prefill: {url, title, publisher}, olds: [the old words' sources]}
 *   | {kind: 'line', label: 'Change it', line (metaLine: apply with withLine, then store.setTakeMeta; remakes DEPENDS.metadata)}
 *   | {kind: 'scene', label: "Change scene N's words", sceneId (store.editScene; remakes DEPENDS.scene)}
 *   | {kind: 'fine', label: 'Mark as fine'}], or [] for any other finding (a note, one dealt with, or another check). */
export function findingActions(f, take, video = null) {
  if (!f || !take || f.resolved || f.severity === SEVERITY.INFO) return [];
  /* R24: the title, description and cover text written for another version: keep them (you read them again: this is the
   * reason kept with the check), or change them (the title, description and cover text fields of Request changes) */
  if (f.check === 'meta_stale') {
    const heads = [...String(f.message).matchAll(/Written for (?:version \d+|an earlier version): ([^.]+)\./g)].map(m => m[1]).join(' ');
    const ths = META.filter(fd => new RegExp(`\\b${fd.the.replace(/^the /, '')}\\b`).test(heads)), use = ths.length ? ths : META;
    return [{ kind: 'keep', label: 'Keep them', resolution: `Kept: you read ${metaNames(use)} again for version ${take.version}, and they still fit.` },
      { kind: 'meta', label: 'Change it', fields: use.map(fd => fd.k) }];
  }
  const line = metaLine(f, take, video), i = (take.scenes || []).findIndex(s => s.id === f.sceneId);
  if (f.check !== 'unsourced_claim' && !line) return [];
  const out = [];
  if (f.check === 'unsourced_claim') {
    const c = (take.claims || []).find(x => x.id === f.claimId), olds = i >= 0 && needsRecheck(c) ? oldSourcesOf(seedTakeOf(video, take), take.scenes[i].id) : [];
    out.push({ kind: 'source', label: 'Add a source', prefill: olds[0] ? { ...olds[0] } : { url: '', title: '', publisher: '' }, olds });
  }
  if (line) out.push({ kind: 'line', label: 'Change it', line });
  else if (i >= 0) out.push({ kind: 'scene', label: `Change scene ${i + 1}'s words`, sceneId: f.sceneId });
  out.push({ kind: 'fine', label: 'Mark as fine' });
  return out;
}
/** How many words keep a scene at `dur` seconds, by the rule store.editScene re-times edited words with (about 2.5 a second,
 *  rounded, 3 to 120 seconds): [lo, hi]. 8 seconds: 19 to 21 words (so "fits about 20 words" and "21 words: fits its 8
 *  seconds" never disagree). */
export function sceneWordRange(dur) {
  const d = Math.max(3, Math.min(120, Math.round(Number(dur) || 0))), fits = (n) => Math.max(3, Math.min(120, Math.round(n / 2.5))) === d;
  let lo = 0, hi = 0; for (let n = 1; n <= 400; n++) if (fits(n)) { if (!lo) lo = n; hi = n; }
  return [lo || 1, hi || 1];
}
/** The claims the final checks keep for what you wrote (R26: one per line of yours; R27: a question included), each with the
 *  source you gave it, if any. The take's own claims are not touched. Its note says whose words they are;
 *  once a decision is made on its check (a reason, or "Save, I checked it"), lineNotes adds it. */
function metaClaims(take, seedTake, video = null) {
  const have = new Map((take.claims || []).filter(fmClaim).map(c => [c.id, c]));
  return metaReview(take, seedTake, video).filter(m => m.needsClaim).map(m => {
    const prev = have.get(m.id), mine = !!prev?.source?.url;
    const c = { id: m.id, text: m.sen.slice(0, 400), source: mine ? { ...prev.source } : NO_SRC(), status: mine ? (prev.status === 'opinion' ? 'opinion' : 'sourced') : 'unsupported', note: '' };
    /* a decision already in the note (lineNotes) stays while the line is the same line */
    const kept = !mine && prev && /^Written by you in /.test(prev.note || '') && !/cannot tell whether this is true\.$/.test(prev.note || '') ? prev.note : '';
    return claimRec({ ...c, note: kept || lineNote(c, m.field, null) });
  });
}
/* R26: a claim's note for a line you wrote: whose words they are, and what was decided on it (your source, your reason) */
const WRITTEN_BY = (the) => `Written by you in ${the}.`;
function lineNote(c, field, f) {
  if (c?.source?.url) return clip(`${OWNER_NOTE} ${WRITTEN_BY(field.the)}`, 300);
  if (f?.resolved) {
    const r = clip(String(f.resolution || 'Marked as fine').replace(KEPT_RE, ''), 200);
    return clip(`${WRITTEN_BY(field.the)} ${r}${/[.!?…]["”')\]]*$/.test(r) ? '' : '.'} Tubeline does not check facts you write.`, 300);
  }
  return `${WRITTEN_BY(field.the)} Tubeline does not check facts you write, so it cannot tell whether this is true.`;
}
/** The check on a line you wrote (the claim the final checks keep for it), or undefined. */
const lineFinding = (t, c) => (t?.findings || []).find(f => f.claimId === c?.id && (f.check === 'unsourced_claim' || f.check === 'source_owner'));
/** R26: the notes of the claims kept for lines you wrote, brought in line with what was decided on their checks (a reason you
 *  gave, "Checked by you: …"), so the claims list says it too. Returns the take's claims with new notes, or null when every note
 *  already says it. Notes are not part of any step's input (hashFor), so nothing is made again. */
function lineNotes(t, video) {
  const fms = (t?.claims || []).filter(fmClaim); if (!fms.length) return null;
  const byId = new Map(metaReviewOf(t, video).map(m => [m.id, m]));
  let changed = false;
  const claims = (t.claims || []).map(c => { const m = fmClaim(c) ? byId.get(c.id) : null; if (!m) return c;
    const note = lineNote(c, m.field, lineFinding(t, c)); if (note === (c.note || '')) return c; changed = true; return { ...c, note }; });
  return changed ? claims : null;
}

/* ---------- R26: "Save, I checked it": change a line you wrote and vouch for it in one step ----------
 * Studio's "Change it" box offers Save and, with a short reason, "Save, I checked it". The second saves the new words
 * (store.setTakeMeta: a new version; only the title and description step and the final checks are made again) and writes one
 * line per new line of yours into the activity (store.logAudit, action LINE_CHECKED), naming the take, the check it will be and
 * your reason. When the final checks run for that version, the check on that line is marked dealt with: "Checked by you:
 * <reason>". The same words as now (nothing to change) are vouched for at once with store.resolveFinding, no new version. The
 * reason stays in the activity, on the check and on the line's claim. Tubeline still does not check the line. */
export const LINE_CHECKED = 'studio.line_checked';
export const CHECKED_BY_YOU = 'Checked by you: ';
const lineFindingId = (take, m) => findingIdFor(take, 'unsourced_claim', m.id);
const lineCheckedHead = (take, m) => `Take ${take.label}: checked by you, your line in ${m.field.the} ${qSen(m.sen, 150)} Your reason: `;
/** Change one line you wrote and vouch for it. A = store.ACTIONS (setTakeMeta, logAudit; resolveFinding for the same words), video and take as on the page, line
 *  (metaLine), text (the new words), reason (how you checked it: required). Returns {ok, error, patch, lines (your new lines it
 *  vouches for), resolution ("Checked by you: …"), what (a few words for the take's feedback)}. Nothing is saved when it fails. */
export function saveCheckedLine(A, video, take, line, text, reason) {
  const r = clip(String(reason || '').replace(/\s+/g, ' ').trim(), 160);
  if (!r) return { ok: false, error: 'Say in a few words how you checked it.' };
  const ed = lineEdit(take, line, text), patch = ed?.patch || null;
  if (!patch) {
    /* the same words: vouch for the line as it stands, with no new version. The check on it is marked dealt with now
     * (store.resolveFinding writes your reason into the activity) */
    const same = line?.sentence && normSen(String(text ?? '').replace(/\s+/g, ' ')) === normSen(line.sentence);
    const m = same && metaReview(take, seedTakeOf(video, take), video).find(x => x.field.k === line.field && x.needsClaim && normSen(x.sen) === normSen(line.sentence));
    const f = m && ((take.findings || []).find(x => x.id === lineFindingId(take, m)) || (take.findings || []).find(x => x.id === findingIdFor(take, m.field.check, 'claim|' + m.id)));
    if (!same) return { ok: false, error: `This line is no longer in ${line?.the || 'the text'}.` };
    if (!f || f.resolved || f.version !== take.version) return { ok: false, error: 'This line has nothing open on it. Change the words, or press Cancel.' };
    if (!A?.resolveFinding) return { ok: false, error: 'Nothing changed.' };
    A.resolveFinding(video.id, take.id, f.id, CHECKED_BY_YOU + r);
    return { ok: true, error: '', patch: null, lines: [m.sen], resolution: CHECKED_BY_YOU + r, what: `${line.the}: your line “${clip(line.sentence, 60)}” checked by you (${clip(r, 80)})` };
  }
  const after = { ...take, ...patch, thumbnail: patch.thumbnail ? { ...(take.thumbnail || {}), ...patch.thumbnail } : take.thumbnail, version: (take.version || 1) + 1 };
  /* R28: the lines of yours that the new words make, by where they sit (on a hashtag line, "#scienceathome What if…?" makes the
   * line "What if…?"; Tubeline's own hashtag is not yours) */
  const lines = !ed.len ? [] : metaReview(after, seedTakeOf(video, take), video).filter(m => m.field.k === line.field && m.needsClaim && m.spans.some(([a, b]) => a < ed.at + ed.len && b > ed.at));
  if (!A?.setTakeMeta || !A.setTakeMeta(video.id, take.id, patch)) return { ok: false, error: 'Nothing changed. Edit the words, or press Cancel.' };
  for (const m of lines) A.logAudit?.('owner', LINE_CHECKED, video.id, lineCheckedHead(take, m) + r, `#/studio/${video.id}?take=${take.id}&finding=${lineFindingId(take, m)}`);
  const nwq = String(text || '').replace(/\s+/g, ' ').trim();
  return { ok: true, error: '', patch, lines: lines.map(m => m.sen), resolution: CHECKED_BY_YOU + r,
    what: nwq ? `${line.the}: your line “${clip(line.sentence, 60)}” changed to “${clip(nwq, 60)}”, checked by you (${clip(r, 80)})` : `${line.the}: your line “${clip(line.sentence, 60)}” taken out` };
}
/** The lines you vouched for with "Save, I checked it", read back from the activity: Map(finding id -> {text: "Checked by you:
 *  …", at}). Only a line of this take that is still there, by the finding's id and the line's own words; the latest wins. */
function lineVouches(doc, v, t) {
  const out = new Map(); if (!doc || !v || !t) return out;
  const es = (doc.audit || []).filter(e => e?.action === LINE_CHECKED && e.target === v.id && /[?&]take=([^&#]+)/.exec(e.link || '')?.[1] === t.id); if (!es.length) return out;
  const mine = new Map(metaReviewOf(t, v).filter(m => m.needsClaim).map(m => [lineFindingId(t, m), m]));
  for (const e of es) {
    const fid = /[?&]finding=([^&#]+)/.exec(e.link || '')?.[1], m = fid && mine.get(fid); if (!m) continue;
    const head = lineCheckedHead(t, m), d = String(e.detail || ''); if (!d.startsWith(head)) continue;
    const reason = d.slice(head.length).trim(); if (reason) out.set(fid, { text: clip(CHECKED_BY_YOU + reason, 300), at: e.at });
  }
  return out;
}
/** R26: the lines you vouched for ("Save, I checked it"), for the take's version history, oldest first: [{at, version, kind:
 *  'checked', who, text: "Checked by you: your line in the cover text “…”. Your reason: …"}]. Read from the activity (a
 *  changed line: LINE_CHECKED; the same words vouched for: the store's finding_resolved line with "(Checked by you: …)"), so a
 *  line changed again later keeps its row. version: the take's version at that moment. */
export function checkedLineEvents(doc, video, take) {
  if (!doc || !video || !take) return [];
  const pre = `Take ${take.label}: `, verAt = (at) => (take.history || []).filter(h => h.at <= at).reduce((n, h) => Math.max(n, h.version || 0), 1);
  const out = [];
  for (const e of doc.audit || []) {
    if (e?.target !== video.id || /[?&]take=([^&#]+)/.exec(e.link || '')?.[1] !== take.id) continue;
    const d = String(e.detail || ''); if (!d.startsWith(pre)) continue;
    let text = '';
    if (e.action === LINE_CHECKED && d.startsWith(pre + 'checked by you, ')) text = CHECKED_BY_YOU + d.slice((pre + 'checked by you, ').length);
    else if (e.action === 'studio.finding_resolved') {
      const q = /^(The title|The description|The cover text): (“[^”]*”)/.exec(d.slice(pre.length)), r = /\(Checked by you: (.+)\)$/.exec(d);
      if (q && r) text = `${CHECKED_BY_YOU}your line in ${q[1].toLowerCase()} ${q[2]}${/[.!?…]["”')\]]*$/.test(q[2].slice(0, -1)) ? '' : '.'} Your reason: ${r[1]}`;
    }
    if (text) out.push({ at: e.at, version: verAt(e.at), kind: 'checked', who: e.actor || 'owner', text: clip(text, 400) });
  }
  return out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}
/** R26: the lines you wrote and what was decided on each, for Studio's lists and history: [{field, the, sentence, place (R28: ''
 *  in a paragraph, "in the Sources list", "on the hashtag line" or "after the hashtags"), findingId, claimId, state: 'open' |
 *  'checked' | 'fine' | 'source', resolution, at}]. Every line of yours, wherever it sits in the field. */
export function ownLines(take, video = null) {
  if (!take) return [];
  return metaReviewOf(take, video).filter(m => m.own && m.needsClaim).map(m => {
    const c = (take.claims || []).find(x => x.id === m.id), f = lineFinding(take, { id: m.id }) || (take.findings || []).find(x => x.id === findingIdFor(take, m.field.check, 'claim|' + m.id));
    const state = c?.source?.url ? 'source' : !f?.resolved ? 'open' : String(f.resolution || '').startsWith(CHECKED_BY_YOU) ? 'checked' : 'fine';
    return { field: m.field.k, the: m.field.the, sentence: m.sen, place: PLACE_WORDS[m.place] || '', findingId: f?.id || '', claimId: m.id, state, resolution: f?.resolved ? f.resolution : '', at: f?.resolvedAt || null };
  });
}
/** The title against the script's words: {main, miss (main words the script never says, as written), off (half or more of
 *  them)}. A word said once counts ("Moon" in the hook). Numbers (in figures or words), words that fit any video ("facts",
 *  "minutes") and filler verbs and adjectives ("Make", "Means", "Extra") do not count (R21). */
function titleFit(take, alsoSaid = null) {
  const said = new Set([...stemmed((take?.scenes || []).map(s => s.text).join(' ')), ...(alsoSaid || [])]);
  const main = [], miss = [], seenW = new Set();
  for (const w of words(take?.title || '')) { const raw = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/['’]s$/i, ''), st = mainStems(raw)[0];
    if (!st || isNumberWord(raw) || seenW.has(st)) continue; seenW.add(st); main.push(raw); if (!said.has(st)) miss.push(raw); }
  return { main, miss, off: main.length > 0 && miss.length * 2 >= main.length };
}
/* ---------- how a claim and the script stand, in words for Studio (the same rules as the final checks) ---------- */
/** A claim's badge: {label, tone (ok|warn|bad|idle)}. 'Sourced' only for a source the example script was checked against; a
 *  source you added says so ('Source added by you'), or 'Does not match its source' when what Tubeline checked on that page
 *  says other numbers. */
export function claimBadge(c, take, video) {
  if (!c) return { label: '', tone: 'idle' };
  if (c.status === 'opinion') return { label: 'Opinion', tone: 'idle' };
  if (needsRecheck(c)) return { label: 'Needs a re-check', tone: 'bad' };
  /* R26: a line you wrote in the title, description or cover: Tubeline does not check it, whatever was decided on it */
  if (fmClaim(c) && !c.source?.url) { const f = lineFinding(take, c);
    return !f?.resolved ? { label: 'Written by you, no source', tone: 'bad' } : String(f.resolution || '').startsWith(CHECKED_BY_YOU) ? { label: 'Checked by you', tone: 'warn' } : { label: 'Marked as fine by you', tone: 'warn' }; }
  if (!c.source?.url) return { label: 'No source', tone: 'bad' };
  const st = seedTakeOf(video, take);
  if (ownerSourced(c, st) || String(c.note || '').startsWith(OWNER_NOTE)) return !fmClaim(c) && ownerSourceCheck(c, take, seedFor(video), st).kind === 'mismatch' ? { label: 'Does not match its source', tone: 'bad' } : { label: 'Source added by you', tone: 'warn' };
  return { label: 'Sourced', tone: 'ok' };
}
/** R31: the final checks' Sources note as it stands now. It is written when the checks run, so a re-check you marked as fine
 *  afterwards was still counted as "needs a re-check" beside "dealt with" in the same list. A re-check you dealt with in this
 *  version's final checks is counted once, as dealt with by you. Any other finding: its own words. */
export function sourcesNow(f, take) {
  const msg = String(f?.message || '');
  if (f?.check !== 'sources' || !take) return msg;
  const done = (take.findings || []).filter(x => x.check === 'unsourced_claim' && x.resolved && x.version === take.version && x.sceneId && String(x.message || '').startsWith(RECHECK)).length;
  const m = /(\d+) needs? a re-check/.exec(msg); if (!done || !m) return msg;
  const k = Math.min(done, Number(m[1])), left = Number(m[1]) - k;
  const dealt = `${k} ${k === 1 ? 're-check was' : 're-checks were'} dealt with by you (not checked by Tubeline)`;
  return msg.replace(m[0], left ? `${left} ${left === 1 ? 'needs' : 'need'} a re-check; ${dealt}` : dealt);
}
/** The claims of a take counted by badge, in words: "9 of 11 claims with a source the example script was checked against, 1 with a source you added (not checked), 1 without a source". */
export function claimSummary(take, video) {
  const cs = take?.claims || [], by = (l) => cs.filter(c => claimBadge(c, take, video).label === l).length;
  const mine = by('Source added by you'), off = by('Does not match its source'), re = by('Needs a re-check'), none = by('No source');
  const wrote = by('Written by you, no source'), vouched = by('Checked by you') + by('Marked as fine by you');
  /* a source you added is never counted as sourced: Tubeline did not open it (R20); a line you wrote is never counted as checked (R26) */
  return [`${by('Sourced')} of ${cs.length} claims with a source the example script was checked against`, mine && `${mine} with a source you added (not checked)`, off && `${off} that ${off === 1 ? 'does' : 'do'} not match ${off === 1 ? 'its source' : 'their sources'}`,
    re && `${re} to re-check`, none && `${none} without a source`, wrote && `${wrote} written by you with no source`, vouched && `${vouched} written by you and vouched for by you (not checked by Tubeline)`].filter(Boolean).join(', ');
}
/* ---------- the script as the version shown: whose words, and what was checked (R19) ----------
 * The example script was written for the demo and checked against its sources. A scene whose words you changed holds YOUR words:
 * Tubeline did not check them. Every line that says where the script came from (the hook, the plan, the line under them, "Where
 * everything came from") is worked out here from the version shown, never from what was stored when the take was first made. */
/** The version in which each scene's words were last changed by you, read from the version history store.js keeps ("Edited scene
 *  6 (...)"): {sceneIndex: version}. A scene with no entry left (the history keeps 50) is not in the map. */
function sceneEditVersions(take) {
  const out = {};
  for (const h of take?.history || []) for (const p of whatParts(h.what)) { const e = /^Edited scene (\d+)\b/.exec(p); if (e) out[Number(e[1]) - 1] = Math.max(out[Number(e[1]) - 1] || 0, h.version); }
  return out;
}
/** The scenes whose words are yours in the version shown: {v (the version shown), ch: [{i, scene, was, edited (version)}], mine
 *  (sources you added), where ("scene 1" / "scenes 1 and 7"), ww (where and when: "scene 1" when changed in the version shown,
 *  "scene 6 in version 2" when changed earlier, "scene 1 in version 2 and scene 7 in version 3" when they differ)}. */
function ownWords(take, video) {
  const st = seedTakeOf(video, take), ev = sceneEditVersions(take), v = take?.version || 1;
  const ch = changedScenes(take || {}, st).map(x => ({ ...x, edited: ev[x.i] || v }));
  const mine = (take?.claims || []).filter(c => ownerSourced(c, st)).length, vs = [...new Set(ch.map(x => x.edited))], where = ch.length ? sceneList(ch) : '';
  const ww = !ch.length ? '' : vs.length === 1 ? where + (vs[0] === v ? '' : ` in version ${vs[0]}`)
    : listWords([...ch.slice(0, 3).map(x => `scene ${x.i + 1} in version ${x.edited}`), ...(ch.length > 3 ? [`${ch.length - 3} more`] : [])]);
  /* R22: where each scene of yours stands now, from its claims: 'mine' (you added a source for its new words), 'recheck' (its old
   * words had sources, and no source backs the new ones yet) or 'free' (the example script gave this scene no source; only numbers
   * in it are checked). "Where everything came from" said "flag them for a re-check" after you had added a source */
  const byId = new Map((take?.claims || []).map(c => [c.id, c])), s0 = new Map((st?.scenes || []).map(s => [s.id, s]));
  for (const x of ch) x.state = (x.scene.claimIds || []).some(id => { const c = byId.get(id); return c && String(c.id).startsWith(FC) && c.source?.url; }) ? 'mine'
    : (s0.get(x.scene.id)?.claimIds || []).length ? 'recheck' : 'free';
  /* R31: a scene whose re-check you marked as fine in this version's final checks is dealt with ('done'): it is never also said to
   * need a re-check. Studio says what you decided on it, with your reason, after these lines. */
  const waived = new Set((take?.findings || []).filter(f => f.check === 'unsourced_claim' && f.resolved && f.version === v && f.sceneId && String(f.message || '').startsWith(RECHECK)).map(f => f.sceneId));
  for (const x of ch) if (x.state === 'recheck' && waived.has(x.scene.id)) x.state = 'done';
  const onCh = new Set(ch.flatMap(x => x.scene.claimIds || [])), mineOther = (take?.claims || []).filter(c => ownerSourced(c, st) && !onCh.has(c.id)).length;
  return { v, st, ch, mine, mineOther, where, ww };
}
/** The scenes of yours, by where they stand, in words: ["no source Tubeline checked backs scene 1, so the final checks ask you to
 *  re-check it", "you added a source for scene 6, which Tubeline did not open", ...]. */
function ownWordsParts(o, recheckTail) {
  const by = (k) => o.ch.filter(x => x.state === k), it = (xs) => xs.length === 1 ? 'it' : 'them', re = by('recheck'), mi = by('mine'), fr = by('free');
  return [re.length && `no source Tubeline checked backs ${sceneList(re)}, so ${recheckTail(it(re))}`, mi.length && `you added a source for ${sceneList(mi)}, which Tubeline did not open`,
    fr.length && `the example script had no source for ${sceneList(fr)}, so the final checks look there only for numbers that no source backs`].filter(Boolean);
}
const SCRIPT_CHECKED = 'Example script written for the demo, checked against the sources listed.';
/** The line about where the script of the version shown comes from. Only an unchanged example script says "checked against the
 *  sources listed" on its own; a version with your words says plainly which scenes are yours and that Tubeline did not check
 *  them, and a source you added says Tubeline did not open it. */
export function scriptNote(take, video) {
  const o = ownWords(take, video);
  if (!o.ch.length && !o.mine) return SCRIPT_CHECKED;
  const all = o.ch.length && o.ch.length === (take?.scenes || []).length;
  const reOnly = o.ch.every(x => x.state === 'recheck'), parts = ownWordsParts(o, (it) => `the final checks ask you to re-check ${it}`);
  const how = reOnly ? 'No source Tubeline checked backs them, so the final checks ask you to re-check them; Tubeline does not judge what they mean.'
    : parts.length ? `${cap1(parts.join('; '))}. Tubeline does not judge what your words mean.` : 'Tubeline does not judge what your words mean.';
  const words = o.ch.length ? `Version ${o.v} has words edited by you (${o.ww}). ${how} ${all ? 'No scene is the example script\'s words any more.' : `The other scenes are the example script written for the demo, checked against the sources listed.`}` : '';
  /* sources you added for other claims (a source for a changed scene's words is said above) */
  const n = o.ch.length ? o.mineOther : o.mine;
  const srcs = n ? `${n} ${n === 1 ? 'source was' : 'sources were'} added by you${o.ch.some(x => x.state === 'mine') ? ' for other claims' : ''}; Tubeline did not open ${n === 1 ? 'it' : 'them'}.` : '';
  return o.ch.length ? `${words}${srcs ? ' ' + srcs : ''}` : `${SCRIPT_CHECKED} ${srcs}`;
}
/* The hook and the plan, as the example script wrote them (seed treatment). The seed says "In the example script: ..." itself, so
 * the words stored on a take are true in every version; the prefix is taken off when this module adds its own words. */
const PLAN_PREFIX = /^In the example script:\s*/i;
const firstLine = (s) => sentences(s)[0] || String(s || '').trim();
/** The take's hook, plan and picture approach for the version shown: {hook, structure, visualApproach, tags, changed (true when
 *  your words make the example script's hook or plan out of date)}. Unchanged: the example script's own (as stored). Once you
 *  change scene 1, the hook quotes your words, marked with the version you changed them in; once you change any scene, the plan
 *  is marked out of date (the demo cannot re-plan a take), naming the scenes. The pictures are never redrawn, so their approach
 *  stays as it was (the final checks flag a picture that no longer fits its words). */
export function treatmentNow(take, video = null) {
  const o = ownWords(take, video), base = { ...(take?.treatment || {}), ...(o.st?.treatment || {}) };
  const out = { hook: base.hook || '', structure: base.structure || '', visualApproach: base.visualApproach || '', tags: base.tags || [], changed: false };
  if (!o.ch.length) return out;
  const s1 = o.ch.find(x => x.i === 0), plan = String(base.structure || '').replace(PLAN_PREFIX, '');
  /* R25: the hook of the version shown is timed by the same rule as the final checks (hookCheck), so this line and "Hook" in the
   * final checks always agree; only its words are unchecked (they are yours) */
  const hk = s1 ? hookCheck(take) : null;
  if (s1) {
    const now = firstLine(s1.scene.text), rest = sentences(s1.scene.text).slice(1).join(' ');
    const sameStart = !!rest && normSen(now) === normSen(firstLine(s1.was));
    const opens = sameStart ? `Scene 1 still opens “${clip(now, 140)}”, as the example script did, and now goes on “${clip(rest, 90)}”.`
      : `Scene 1 now opens “${clip(now, 140)}” (the example script opened “${clip(s1.was, 100)}”).`;
    out.hook = `Changed by you in version ${s1.edited}: your words, not checked against a source. ${opens}${hk ? ` By Studio's hook rule (the same as the final checks) it ${hk.short}.` : ''}`;
  }
  out.structure = `Out of date: you changed the words of ${o.ww}, and the demo cannot re-plan a take, so version ${o.v} may no longer follow this plan. The example script's plan: ${plan}`;
  out.changed = true;
  return out;
}
const SCRIPT_SOURCE_1 = 'Example script written for the demo; version 1 checked against the sources listed';
/* what happens to words you change, in one line of at most 120 characters (contracts provenance): scene words lose their
 * sources and need a re-check, and what you write in the title, description or cover is set against the sources; neither is
 * judged for meaning */
const SCRIPT_LICENCE_1 = 'Written for Tubeline. Words you change are yours: the final checks flag what no source backs; they never judge meaning.';
/** "Where everything came from" for the version shown: the take's provenance with the script line saying whose words it holds.
 *  Never "Written for Tubeline, checked against the sources" alone for a version with words of yours. */
export function provenanceNow(take, video = null) {
  const o = ownWords(take, video), list = (take?.provenance || []).map(p => ({ ...p }));
  const sc = !o.ch.length && !o.mine ? { source: SCRIPT_CHECKED.slice(0, -1), licence: `Written for Tubeline. Version ${o.v} has none of your own words.` }
    : !o.ch.length ? { source: SCRIPT_CHECKED.slice(0, -1), licence: `Written for Tubeline. ${o.mine} ${o.mine === 1 ? 'source' : 'sources'} added by you, not opened by Tubeline.` }
    : { source: `Version ${o.v}: the example script written for the demo, with your words in ${o.where}`, licence: `Your words (${o.ww})${o.ch.every(x => x.state === 'recheck') ? ': no source Tubeline checked backs them, so the final checks flag them for a re-check' : ownWordsParts(o, (it) => `the final checks flag ${it} for a re-check`).map((p, i) => (i ? '; ' : ': ') + p).join('')}. ${o.ch.length === (take?.scenes || []).length ? 'No scene keeps the example script\'s checked words.' : 'The rest was checked against the sources listed.'}${o.mineOther ? ` ${o.mineOther} ${o.mineOther === 1 ? 'source' : 'sources'} added by you${o.ch.some(x => x.state === 'mine') ? ' for other claims' : ''}, not opened.` : ''}` };
  const i = list.findIndex(p => p.kind === 'script');
  if (i >= 0) list[i] = { ...list[i], ...sc }; else list.unshift({ assetId: 'script', kind: 'script', url: '', synthetic: false, ...sc });
  return list;
}

/** The hook rule in words, the one wording for every screen that names it (the finding on each take, and any list of what the
 *  final checks look at): docs/SHORTS-BRIEF.md "Hook in the first 2 seconds", as Studio measures it. It measures timing only,
 *  so no screen should call it "the hook in the first 2 seconds" without the rule: whether the opening grabs a viewer in those
 *  2 seconds is not measured, and the finding says so. */
export const HOOK_RULE = 'the first caption by half a second, and scene 1 at most 3 seconds, or 6 if it opens with a question of 8 words or fewer';
/** R25: the hook rule measured on a take, ONE reading for the final checks and for "Hook" in the take's plan (treatmentNow), so
 *  the two never disagree. Only facts it measured: when the first caption shows, how long scene 1 runs, and where its first
 *  question is, as words and seconds into the scene (timed in proportion to the words, as the captions are). A question opens
 *  the scene only when it is its first sentence; a long opener passes on its question only while scene 1 moves on by 6
 *  seconds, so a 20-second opener that starts with a question is a look, never a pass. Returns {pass, severity, message, fix,
 *  short (a few words for the plan: "passes", "look at this: scene 1 runs 20 seconds")}, or null without scenes. */
export function hookCheck(take) {
  const scenes = take?.scenes || []; if (!scenes.length) return null;
  const s0 = scenes[0], first = cuesFor(take)[0], d0 = Number(s0.dur) || 0, n0 = words(s0.text).length;
  const secs = (n) => `${n} ${n === 1 ? 'second' : 'seconds'}`, wds = (n) => `${n} ${n === 1 ? 'word' : 'words'}`;
  const at = (k) => n0 ? Math.round(d0 * k / n0 * 10) / 10 : 0;
  let before = 0, q = null;
  for (const s of sentences(s0.text)) { const n = words(s).length; if (endsWithQuestion(s)) { q = { text: s, n, before }; break; } before += n; }
  /* R51: scene 1 opens with a question exactly when contracts.js openingKind says so (Live's lineKind is the same judge) */
  const qOpen = openingKind(s0.text) === 'question' && !!q && q.before === 0, late = !first || first.start > 0.5;
  const short = d0 <= 3, quick = qOpen && q.n <= 8 && d0 <= 6, pass = !late && (short || quick);
  const cap = first ? `the first caption shows at ${first.start.toFixed(1)} seconds${first.start > 0.5 ? ', not by half a second' : ''}` : 'no caption shows';
  /* scene 1 in facts: its length and words, and its question as it really comes ("opens with a question of 6 words (“…”), said by
   * about 2.4 seconds, then 40 more words"; "has 40 words before its question (“…”), which starts about 16 seconds in") */
  const said = (k) => k ? ` (“${clip(q.text, k)}”)` : '';
  const open = (k) => qOpen
    ? (n0 > q.n && d0 > 3
      ? `scene 1 runs ${secs(d0)}: a ${q.n}-word question${said(k)}, said by about ${at(q.n)} seconds, then ${n0 - q.n} more ${n0 - q.n === 1 ? 'word' : 'words'} before the first cut`
      : `scene 1 runs ${secs(d0)} and opens with a ${q.n}-word question${said(k)}${n0 > q.n ? `, then ${n0 - q.n} more ${n0 - q.n === 1 ? 'word' : 'words'}` : ''}`)
    : q ? `scene 1 runs ${secs(d0)} and has ${wds(q.before)} before its question${said(k)}, which starts about ${at(q.before)} seconds in`
    : `scene 1 runs ${secs(d0)} and has ${wds(n0)}${pass ? '' : ', with no question'}`;
  const rule = `Studio's hook rule: ${HOOK_RULE}.`;
  /* the rule measures timing only: whether the opening grabs a viewer in the first 2 seconds is not something it can tell */
  const judge = 'Whether it grabs a viewer is yours to judge: watch the start.';
  /* a pass says what was measured and leaves the judging to you; the rule it passed is written out under it (the fix line) */
  if (pass) return { pass: true, severity: SEVERITY.INFO, short: 'passes',
    message: [70, 40, 0].map(k => `Hook: passes. ${cap1(cap)}, and ${open(k)}. ${judge}`).find(x => x.length <= 300) || clip(`Hook: passes. ${cap1(cap)}. ${judge}`, 300), fix: `Nothing to do. ${rule}` };
  const bad = !short && !quick, msg = (k) => `Hook: ${[late && cap, bad && open(k)].filter(Boolean).join('; ')}. ${rule}`;
  return { pass: false, severity: SEVERITY.WARN,
    short: `is “Look at this”: ${!bad ? 'the first caption comes after half a second' : `scene 1 runs ${secs(d0)}${qOpen ? (q.n > 8 ? ' and its question has more than 8 words' : ' before the first cut') : q ? ' and its question comes later' : ' with no question'}`}`,
    message: [70, 40, 20, 0].map(msg).find(x => x.length <= 300) || clip(msg(0), 300),
    fix: !bad ? 'Put words in scene 1, so the first caption shows straight away.'
      : qOpen ? 'Keep scene 1 to its question (8 words or fewer) and move the rest into scene 2, or cut scene 1 to about 8 words: it is then re-timed to 3 seconds.'
      : q ? 'Put the question first and keep scene 1 short, or cut scene 1 to about 8 words: it is then re-timed to 3 seconds.'
      : 'Open with a short question, or cut scene 1 to about 8 words: it is then re-timed to 3 seconds.' };
}
/** What the final checks look at, in words, for the line under them (the same names as the findings use). */
export function checkedWords(doc) {
  const plats = platformsOf(doc?.profile);
  return { checked: [`the hook (${HOOK_RULE})`, `length against your answer${plats.includes('youtube') ? ` and the ${mmss(YT_LIMIT)} limit for YouTube Shorts` : ''}`, 'caption speed and the caption safe area', 'the narration speed against the scene lengths (an estimate)', 'repeated pictures', 'pictures that disagree with the words',
    'claims and numbers without a source in the scene words',
    'every line you write in the title, description and cover text, a question included, wherever it sits (the description\'s Sources list and hashtag line too), listed as yours to add a source for, change or vouch for (Tubeline does not check facts you write); a description line that only says where a link is (“Link in my bio.”) is left to the link check instead',
    'every length and count the title, description and cover text say (“under a minute”, “Three Myths”) against the take', 'whether the title, description and cover text were written for the video as it is now',
    'a verdict, a “no …” or a number you take out of one scene that another scene still says', 'the description\'s Sources list against the sources the claims use', 'once you answer what this Short earns from: a spoken line that says so, early, and the product\'s name', 'web addresses and “link below” in the description, which viewers can\'t tap', 'title and cover length', 'title overlap with uploads in Research', 'hard words to say', 'whether the end leads back to the start'],
  notChecked: ['whether the hook grabs a viewer', 'what the words mean (Tubeline compares words and numbers, and does not open a source you add)', 'whether a line you write in the title, description or cover text is true', 'voice quality', 'how the voice fits each scene (Tubeline cannot hear it)', 'audio balance', plats.includes('tiktok') && 'TikTok\'s length limit for your account'].filter(Boolean) };
}
/** An example for the pronunciation box, from this take's own script: {word, sayAs}. The example script's takes name one each
 *  (seed take `sayExample`); otherwise the first hard word the final checks would list, with no respelling ('' sayAs). */
export function sayExample(take, video = null) {
  const st = seedTakeOf(video || null, take), ex = st?.sayExample, text = (take?.scenes || []).map(s => s.text).join(' ');
  if (ex?.word && new RegExp(`\\b${ex.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(text)) return { word: ex.word, sayAs: ex.sayAs || '' };
  const hard = hardWords(text)[0]; if (hard) return { word: hard, sayAs: '' };
  const long = words(text).map(w => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')).filter(w => /^\p{L}+$/u.test(w)).sort((a, b) => b.length - a.length)[0] || '';
  return { word: long, sayAs: '' };
}
/** Findings for one take: [{id, check, severity, message, fix, at, sceneId?, claimId?}]. at = seconds into the cut, or null. */
export function runChecks(take, doc) {
  const out = [], scenes = take.scenes || [], claims = take.claims || [];
  const add = (check, key, f) => out.push({ id: 'pf_' + hash16(take.id + '|' + check + '|' + key), check, sceneId: '', claimId: '', at: null, ...f });
  const starts = []; scenes.reduce((n, s, i) => (starts[i] = n, n + (Number(s.dur) || 0)), 0);
  const sceneN = (i) => `Scene ${i + 1}`;
  const vid = videoOf(take, doc), plats = platformsOf(doc?.profile, vid), cues = cuesFor(take);
  const seedTake = seedTakeOf(vid, take), changed = changedScenes(take, seedTake);   // scenes whose words you changed

  // the hook, one finding with what was measured: words on screen by half a second, and a first scene of 3 seconds or less, or
  // one that opens with a question (docs/SHORTS-BRIEF.md "Hook in the first 2 seconds"). The rule is written out every time.
  /* R25: hookCheck says what was measured as it is ("opens with a question of 6 words …, then 40 more words"), never "a question
   * of 46 words", and a long opener is a look even when it starts with a question */
  const hk = hookCheck(take);
  if (hk) add('hook', 'check', { severity: hk.severity, sceneId: scenes[0].id, at: 0, message: hk.message, fix: hk.fix });

  // caption speed: words per second in each scene's planned time (Shorts can run faster: warn above 4 a second)
  scenes.forEach((s, i) => {
    const n = words(s.text).length, wps = n / Math.max(1, s.dur);
    if (!n) add('empty_scene', s.id, { severity: SEVERITY.BLOCK, sceneId: s.id, at: starts[i], message: `${sceneN(i)} has no words.`, fix: 'Write what this scene says, or it plays in silence.' });
    else if (wps > 4) add('caption_speed', s.id, { severity: SEVERITY.WARN, sceneId: s.id, at: starts[i], message: `${sceneN(i)}: captions go by at ${wps.toFixed(1)} words a second (${n} words in ${s.dur} seconds), faster than 4 a second.`, fix: 'Cut some words from this scene. About 2.5 words a second reads comfortably.' });
  });

  // caption safe area: every caption, as the player draws it, fits 2 lines of 32 characters, and no word has to be split
  scenes.forEach((s, i) => {
    const mine = cues.filter(c => c.scene === i), bad = mine.find(c => c.lines.length > SAFE_LINES || c.lines.some(l => l.length > SAFE_LINE));
    const most = Math.max(0, ...mine.map(c => c.lines.length)), widest = mine.flatMap(c => c.lines).reduce((a, l) => l.length > a.length ? l : a, '');
    const split = words(s.text).map(w => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).find(w => w.length > SAFE_LINE);
    const parts = [most > SAFE_LINES && `a caption runs to ${most} lines`, widest.length > SAFE_LINE && `a caption line has ${widest.length} characters (“${clip(widest, 48)}”)`,
      split && `the word “${clip(split, 48)}” is longer than a caption line, so it is split`].filter(Boolean);
    if (!parts.length) return;
    add('caption_safe', s.id, { severity: SEVERITY.WARN, sceneId: s.id, at: bad ? bad.start : starts[i],
      message: `${sceneN(i)}: ${listWords(parts)}. The safe area above the apps' buttons fits ${SAFE_LINES} lines of ${SAFE_LINE} characters.`,
      fix: 'Use shorter words or sentences in this scene, or mark it as fine if the caption still reads well.' });
  });
  // what passed, with what was measured (only the parts with nothing to look at)
  if (scenes.some(s => words(s.text).length)) {
    const speedOk = !out.some(f => f.check === 'caption_speed' || f.check === 'empty_scene'), safeOk = !out.some(f => f.check === 'caption_safe');
    const rate = scenes.map((s, i) => ({ i, w: words(s.text).length / Math.max(1, s.dur) })).reduce((a, b) => b.w > a.w ? b : a);
    const lines = cues.flatMap(c => c.lines), widest = lines.reduce((a, l) => Math.max(a, l.length), 0), most = Math.max(0, ...cues.map(c => c.lines.length));
    const parts = [speedOk && `every scene is at or under 4 words a second (the fastest is scene ${rate.i + 1}, at ${rate.w.toFixed(1)} words a second)`,
      safeOk && `all ${cues.length} captions fit the safe area of ${SAFE_LINES} lines of ${SAFE_LINE} characters (at most ${most} ${most === 1 ? 'line' : 'lines'}; the longest line has ${widest} characters)`].filter(Boolean);
    if (parts.length) add('caption_speed', 'pass', { severity: SEVERITY.INFO, message: `Captions: ${parts.join(', and ')}.`, fix: 'Nothing to do.' });
  }

  // narration speed: the scenes are timed for a voice at normal speed (about 2.5 words a second). At another speed the voice and
  // the scenes part. A Tubeline estimate: the voice is not heard or measured. Counted with the other checks (R19), so the
  // counts on the take, in Studio's lists and on Overview include it. R24: the length check uses the longer of the planned
  // cut and this estimate, so a slow voice that runs long is never called fine
  const vRate = Number(take.voice?.rate) || 1;
  if (vRate !== 1 && scenes.length) {
    const len = takeSeconds(take), spoken = len / vRate, gap = Math.round(Math.abs(len - spoken)), fast = vRate > 1;
    add('narration_speed', 'rate', { severity: SEVERITY.WARN, at: 0,
      message: `Narration speed: ${vRate}×, but the scenes keep the lengths planned for normal speed (${mmss(len)} in all). A ${vRate}× voice would likely ${fast
        ? `finish each scene early: about ${mmss(spoken)} of speech in the ${mmss(len)} cut, so about ${gap} ${gap === 1 ? 'second' : 'seconds'} of quiet in all`
        : `run past each scene's end: about ${mmss(spoken)} of speech for the ${mmss(len)} cut, about ${gap} ${gap === 1 ? 'second' : 'seconds'} too long in all`} (Tubeline estimate; it cannot hear the voice).`,
      fix: `In this player a scene moves on when the voice ${fast ? 'finishes, so with sound on the take can end sooner' : 'finishes and waits for it, so with sound on the take can run longer'}; muted, or where no voice plays, it runs the planned ${mmss(len)}. The length check uses ${fast ? `the planned ${mmss(len)}` : `the longer one, about ${mmss(spoken)}`}. Change the speed under Request changes, or watch it and mark it as fine.` });
  }

  // visual repetition: the same picture with the same settings twice
  const seen = new Map();
  scenes.forEach((s, i) => {
    const p = s.visual?.params || {}, key = (s.visual?.kind || '') + JSON.stringify(Object.keys(p).sort().map(k => [k, p[k]]));
    if (seen.has(key)) add('visual_repeat', s.id, { severity: SEVERITY.WARN, sceneId: s.id, at: starts[i], message: `${sceneN(i)} shows the same picture as scene ${seen.get(key) + 1} (${s.visual?.kind || 'picture'}).`, fix: 'Fine if the repeat is on purpose: mark it as checked. Real takes pick different footage here.' });
    else seen.set(key, i);
  });

  // claims: every factual claim needs a source. A source the owner added is the owner's word: Tubeline opens no page, so it
  // is set against what the example script's fact check found on the same link, and it never counts as checked
  const firstUse = (id) => scenes.findIndex(s => (s.claimIds || []).includes(id));
  const seed = seedFor(vid), tally = { checked: 0, mine: 0, none: 0, opinion: 0, recheck: 0, yours: 0 };
  /* what you wrote in the title, description and cover (R20), and the claims the final checks keep for it */
  const meta = metaReview(take, seedTake, vid), metaById = new Map(meta.map(m => [m.id, m])), fmIds = new Set(claims.filter(fmClaim).map(c => c.id));
  /* R26: ONE finding for every line you wrote, the same words in the title, the description and the cover: the field, the line,
   * and that Tubeline does not check facts you write. Within 300 characters, the line's words kept whole (shorter quotes first) */
  const ownMsg = (m) => [200, 140, 100, 70, 40].map(k => `${cap1(m.field.the)}: ${qSen(m.sen, k)} ${OWN_LINE}`).find(x => x.length <= 300) || clip(`${cap1(m.field.the)}: ${qSen(m.sen, 30)} ${OWN_LINE}`, 300);
  /* the three ways out, the same for the title, the description and the cover (R21): a source, new words for this one line (Save,
   * or Save, I checked it), or your reason. R22: Studio puts the button it shows in place of " under Request changes" ("… with
   * Change it"), so keep that phrase as it is */
  const ownFix = (m) => `Add a source that says this, or change this line of ${m.field.the} under Request changes, or mark it as fine and say how you checked it.`;
  /* R22: a re-check names the source the old words used, with its link, so it can be added back if it says the new words too */
  const pending = pendingRechecks(take, seedTake), slist = sourcesList(take, pending, seedTake);
  const recheckFix = (i) => { const olds = i >= 0 ? oldSourcesOf(seedTake, scenes[i].id) : [], o = olds[0], n = i + 1;
    const listed = o && slist?.waiting.some(x => srcKey(x.title) === srcKey(o.title)) ? ' The description\'s Sources list still names it.' : '';
    const back = (long) => n > 0 ? ` Or put scene ${n}'s old words back${long ? ' under Request changes' : ''}.` : ' Or change the words back.';
    /* R30: the publisher's name whole (pk 64) in every way of saying it first, else without what is in its brackets (clipName),
     * never cut inside them: the fix read "from Christmas Island National Park (Parks…, at https://…" with its bracket left open */
    const from = (x, k, pk) => `“${clip(x.title, k)}”${x.publisher ? ` from ${clipName(x.publisher, pk)}` : ''}`;
    const more = (k, named, pk) => olds.length < 2 ? '' : named ? `, and ${from(olds[1], k, pk)}${olds.length > 2 ? ` and ${olds.length - 2} more` : ''}` : `, and ${olds.length - 1} more ${olds.length === 2 ? 'source' : 'sources'}`;
    const say = (k, url, named, pk) => o ? `Add a source you have read. The old words used ${from(o, k, pk)}${url ? `, at ${o.url}` : ''}${more(k, named, pk)}. Add it back if it also says this.` : 'Add a source you have read that says this.';
    const tries = [];
    for (const pk of [64, 34]) for (const [k, url, named, lst, long] of [[70, 1, 1, 1, 1], [70, 1, 0, 1, 1], [70, 1, 0, 0, 1], [40, 1, 0, 1, 1], [40, 1, 0, 0, 1], [40, 1, 0, 0, 0], [40, 0, 1, 1, 1], [40, 0, 0, 0, 1]])
      tries.push(say(k, url, named, pk) + (lst ? listed : '') + back(long));
    return tries.find(x => x.length <= 300) || clip(say(30, false, false, 30) + back(false), 300); };
  for (const c of claims) {
    const i = firstUse(c.id), at = i >= 0 ? starts[i] : null, sceneId = i >= 0 ? scenes[i].id : '';
    const m = fmClaim(c) ? metaById.get(c.id) : null;
    if (fmClaim(c) && !m) continue;                     // its sentence is gone: the next final checks step drops the claim
    /* R26: a line you wrote: Tubeline does not check it. It needs you until you add a source, change it or say why it is fine */
    if (m && !c.source?.url) { tally.yours++; add('unsourced_claim', c.id, { severity: SEVERITY.BLOCK, claimId: c.id, at: null, message: ownMsg(m), fix: ownFix(m) }); continue; }
    /* a source you added for a line you wrote: the line is still yours, and Tubeline did not open the page (it never compares
     * your line with what it once checked on that page: that would be judging your words) */
    if (m) { tally.mine++;
      const say = (a) => `You added ${pageName(c)} as the source for your line in ${m.field.the}: ${qSen(c.text, a)} Tubeline did not open it or check that it backs your line.`;
      add('source_owner', c.id, { severity: SEVERITY.WARN, claimId: c.id, at: null, message: [140, 100, 70, 40].map(say).find(x => x.length <= 300) || clip(say(30), 300),
        fix: 'Open the link and make sure it says this: you are vouching for it. Then mark this as fine and say so.' }); continue; }
    if (c.status === 'opinion') { tally.opinion++; add('opinion', c.id, { severity: SEVERITY.INFO, claimId: c.id, sceneId, at, message: `Said as an opinion: “${clip(c.text, 200)}”`, fix: 'Check the words make clear it is a view, not a fact.' }); }
    else if (needsRecheck(c)) { tally.recheck++; add('unsourced_claim', c.id, { severity: SEVERITY.BLOCK, claimId: c.id, sceneId, at,
      message: `Needs a re-check: you changed ${i >= 0 ? sceneN(i).toLowerCase() : 'a scene'}'s words after their sources were checked, so no source backs them now: “${clip(c.text, 170)}”`,
      fix: recheckFix(i) }); }
    else if (!c.source?.url) { tally.none++; add('unsourced_claim', c.id, { severity: i >= 0 ? SEVERITY.BLOCK : SEVERITY.WARN, claimId: c.id, sceneId, at, message: `No source for: “${clip(c.text, 200)}”${i < 0 ? ' (not used in any scene)' : ''}`, fix: 'Add a source for this claim, or change the words so the video does not say it.' }); }
    else if (ownerSourced(c, seedTake)) {
      tally.mine++;
      const r = ownerSourceCheck(c, take, seed, seedTake), where = i >= 0 ? sceneN(i) : 'This claim';
      /* R22: within 300 characters with every quote closed and the sentence whole: shorter quotes first, never a cut mid-quote */
      const fitQ = (mk) => [[120, 110], [90, 80], [70, 60], [56, 48], [44, 36], [32, 28]].map(([a, b]) => mk(a, b)).find(x => x.length <= 300) || mk(24, 20);
      if (r.kind === 'mismatch') add('claim_not_said', 'src_' + c.id, { severity: SEVERITY.BLOCK, claimId: c.id, sceneId, at,
        message: fitQ((a, b) => `${where} says ${listWords(r.miss.slice(0, 3).map(m => m.text))}, which is not in what Tubeline checked on the page you added, ${pageName(c)}. For the example script that page backs: “${clip(r.page[0].text, b)}”`),
        fix: 'Put the number that page gives back in the words, or add a source that says this. Mark it as fine only if you have read the page and it says this.' });
      else add('source_owner', c.id, { severity: r.kind === 'match' ? SEVERITY.INFO : SEVERITY.WARN, claimId: c.id, sceneId, at,
        message: fitQ((a, b) => `You added ${pageName(c)} as the source for: “${clip(c.text, a)}” ` + (r.kind === 'match'
          ? 'Tubeline checked that page for the example script, and the numbers you added are in what it backs there. The rest of your words were not checked.'
          : r.kind === 'nonumbers' ? `Tubeline checked that page for the example script only for: “${clip(r.page[0].text, Math.min(70, b))}”, so it cannot tell whether it backs these words.`
          : 'Tubeline did not open it or check that it backs the claim.')),
        fix: r.kind === 'match' ? 'Nothing to do.' : 'Open the link and make sure it says this: you are vouching for it. Then mark this as fine and say so.' });
    } else tally.checked++;
  }
  const ids = new Set(claims.map(c => c.id));
  scenes.forEach((s, i) => { for (const id of s.claimIds || []) if (!ids.has(id)) add('missing_claim', s.id + id, { severity: SEVERITY.WARN, sceneId: s.id, at: starts[i], message: `${sceneN(i)} points to a claim that is not in the list.`, fix: 'Check the words of this scene against the sources.' }); });

  // numbers said in a scene (figures or words) that none of the scene's own claims back (an edit can add them to any scene).
  // After the fact check step these are claims without a source (above); this catches any the step has not read yet.
  scenes.forEach((s, i) => {
    const miss = unlinkedNumbers(s, claims); if (!miss.length) return;
    const hit = sentences(s.text).find(x => numbersIn(x).some(n => miss.some(m => same(m.n, n)))) || s.text;
    add('number_no_claim', s.id, { severity: SEVERITY.BLOCK, sceneId: s.id, at: starts[i],
      message: `${sceneN(i)} says ${miss.length === 1 ? 'a number' : 'numbers'} (${miss.map(m => m.text).join(', ')}) that no source of this scene backs: “${clip(hit, 160)}”`,
      fix: 'Change the words to drop the number, or mark it as checked and say where it comes from.' });
  });
  // a scene that says a new number (not in its own sources, the fact check's additions aside) and no longer says what its
  // linked source says: the [n] marker would point to a different number
  const own = claims.filter(c => !c.id.startsWith(FC));
  scenes.forEach((s, i) => { if (!unlinkedNumbers(s, own).length) return; for (const { claim: c } of droppedClaims(s, claims)) {
    const n = claims.indexOf(c) + 1;
    add('claim_not_said', s.id + c.id, { severity: SEVERITY.WARN, sceneId: s.id, claimId: c.id, at: starts[i],
      message: `${sceneN(i)} is linked to claim ${n} (“${clip(c.text, 140)}”), but its words no longer say ${listWords(spokenNumbers(c.text).map(x => x.text).slice(0, 3))}.`,
      fix: 'Put the sourced number back, or keep the new words and give them their own source.' });
  } });
  // the picture and the words must agree. A scene whose words you changed still shows the picture drawn for its old words:
  // the demo cannot redraw it. R23: it needs you when something you took out is written on it; when none of what you changed is
  // written on it, it is a look ("check that what it shows still fits"), so a one-word edit never blocks approval on its own
  const redrawn = new Set();
  for (const x of changed) {
    if (JSON.stringify(x.scene.visual || {}) !== JSON.stringify(x.visual || {})) continue;   // a different picture plan: checked below
    redrawn.add(x.scene.id);
    /* name what changed, and whether any of it is written on the picture; the picture itself (what it shows) is never redrawn,
     * so you are asked to look at it either way, and it needs you when it shows words or numbers you took out */
    /* R22: what is written on the picture is quoted from the very text that says it, as written ("Laskar", "1993"), numbers
     * first; the same comparison as the title and description use (removedHits). R24: only words a viewer can SEE are quoted as
     * shown (visibleWords: the words drawn on the frame and its label, as the player draws them for the words now), never the
     * picture's description for screen readers. Words of its plan that the frame does not show in writing ("No Moon means a giant
     * wave" on a myth drawn as a wave) are said to be what the picture was drawn for */
    const ch = wordsChange(x.was, x.scene.text), vis = visibleWords(take, x.i), plan = pictureText(x.scene.visual), shown = vis || plan;
    /* a small count written on it ("4 of 5", "Step 2") is set aside, as for any picture: it numbers the picture, it measures
     * nothing. R26: a small number with a unit drawn after it ("0°") is a measurement, and is quoted with its unit ("85°") */
    const hitsIn = (texts) => texts.map(s => removedHits(s, ch).map(h => h.kind === 'num' ? { ...h, shown: numUnit(s, h.shown) } : h)
      .filter(h => h.kind !== 'num' || !Number.isInteger(h.key) || Math.abs(h.key) >= 13 || h.shown !== String(h.shown).replace(/[^\d.,\s-]+$/, '').trim()));
    const pick = (byText) => { const top = byText.flat().sort((a, b) => (a.kind !== 'num') - (b.kind !== 'num') || bigNum(b) - bigNum(a))[0];
      const li = top ? byText.findIndex(hs => hs.some(h => h.kind === top.kind && h.key === top.key)) : -1; return { li, hits: li >= 0 ? byText[li] : [] }; };
    /* R26: EVERY word and number drawn on the frame that the new words no longer say, from all of its texts ("1993", "85°", "0°"),
     * not only those of the text with the first one: numbers first, then a "no …", then words */
    const rank = (h) => h.kind === 'num' ? (bigNum(h) ? 0 : 1) : h.kind === 'neg' ? 2 : 3;
    const union = (byText) => { const all = []; for (const hs of byText) for (const h of hs) if (!all.some(o => o.kind === h.kind && (h.kind === 'num' ? same(o.key, h.key) : o.key === h.key))) all.push(h);
      return all.sort((a, b) => rank(a) - rank(b)); };
    const byShown = hitsIn(shown), onIt = { ...pick(byShown), hits: union(byShown) }, inPlan = vis && !onIt.hits.length ? pick(hitsIn(plan)) : { li: -1, hits: [] };
    const label = onIt.li >= 0 ? shown[onIt.li] : shown[0] || '', hits = onIt.hits.length ? onIt.hits : inPlan.hits, was = inPlan.li >= 0 ? plan[inPlan.li] : '';
    /* needs you for a number or a "no …" you took out, or a word no scene says now; a word another scene still says is a look.
     * R25: a word or number you took out of THIS scene that is written on its picture (as the viewer sees it) needs you, judged
     * on this scene alone: another scene saying "False" does not make a picture that stamps FALSE over "True" fine */
    const where = hits.map(h => ({ ...h, where: saidWhere(take, h) })), gone = where.filter(h => !h.where.scenes.length && !h.where.src.length);
    const visible = onIt.hits.length > 0, block = visible || where.some(h => h.kind === 'num' || h.kind === 'neg') || gone.length > 0;
    const still = !block && where.length ? (() => { const i = where[0].where.scenes.find(k => k !== x.i) ?? where[0].where.scenes[0]; return i != null && i !== x.i ? `; scene ${i + 1} still says ${hits.length === 1 ? 'it' : 'them'}` : ''; })() : '';
    const stillSaid = label && contentWords(label).size && [...contentWords(label)].every(w => contentWords(x.scene.text).has(w));
    const onList = (k) => listWords(shown.slice(0, 3).map(s => `“${clip(s, k)}”`)) + (shown.length > 3 ? ` and ${shown.length - 3} more` : '');
    /* R25: one clear sentence first: "Scene 1's picture still shows “FALSE”, but its words now say “True”." R26: what its words
     * say now is what took the place of what the picture shows: "forty-five" where it shows “85°” (not the start of the sentence);
     * a "no …" with the word after it ("a loud bang" for "no bang"); nothing put in its place: "no longer say it" */
    const crosses = (t) => /[.!?]["”')\]]*\s/.test(String(t || ''));
    const phrase = !ch ? '' : (hits[0]?.kind === 'neg' && !crosses(ch.now) ? ch.now : ch.core.now) || '';
    const nowSay = (k) => { if (!phrase) return `no longer say ${hits.length === 1 ? 'it' : 'them'}.`; const q = clip(phrase, k); return `now say “${q}”${/[.!?…]["”')\]]*$/.test(q) ? '' : '.'}`; };
    const tail = (k) => hits.length && !visible
      ? ` The picture was drawn for the earlier words “${clip(was, k)}”, with ${qList(hits)} that you took out${still}; the words on it are ${shown.length ? onList(Math.min(k, 24)) : 'none'}. The demo cannot redraw it.`
      : ` The picture was drawn for the old words, and the demo cannot redraw it. None of what you changed is written on it${label ? ` (it says “${clip(label, k)}”${stillSaid ? ', which your words still say' : ''})` : ''}: check that what it shows still fits.`;
    const pmOf = (n, k, q = 5) => visible
      ? `${sceneN(x.i)}'s picture still shows ${qList(hits, q)}, but its words ${nowSay(n)} It was drawn for the old words, and the demo cannot redraw it.`
      : `${sceneN(x.i)}: ${changeWords(ch, n)}.${tail(k)}`;
    /* within 300 characters without cutting off what to do: shorter quotes first (R21: a long change was cut mid-sentence) */
    const pmMsg = [[50, 50, 5], [36, 50, 5], [28, 40, 4], [20, 30, 3], [14, 24, 3]].map(([n, k, q]) => pmOf(n, k, q)).find(m => m.length <= 300) || clip(pmOf(14, 24, 2), 300);
    add('picture_mismatch', x.scene.id, { severity: block ? SEVERITY.BLOCK : SEVERITY.WARN, sceneId: x.scene.id, at: starts[x.i],
      message: pmMsg,
      fix: visible ? `Change scene ${x.i + 1}'s words so they match the picture, or put the old words back. If the picture still fits, mark it as fine and say why.`
        : block ? 'If the picture still fits, mark it as fine and say why. If not, change the words so they match the picture, or put the old words back.'
        : 'Play the scene. If the picture still fits, mark it as fine. If not, change the words so they match the picture, or put the old words back.' });
  }
  // R26: scenes that may no longer agree. A verdict counted in another scene ("Score: two false, one partly true" after scene 1's
  // "False" became "True"), a "no …", or a number (a measurement or a date) that you took out of one scene and another scene still
  // says is a look on that other scene. Tubeline compares words and numbers, not meaning, and says so
  const agree = new Map();
  for (const x of changed) {
    const ch = wordsChange(x.was, x.scene.text); if (!ch) continue;
    const strong = { words: (ch.removed.words || []).filter(w => VERDICT.has(w)), negs: ch.removed.negs || [], nums: (ch.removed.nums || []).filter(n => bigNum(n)) };
    if (!strong.words.length && !strong.negs.length && !strong.nums.length) continue;
    scenes.forEach((s, j) => {
      if (j === x.i) return;
      /* a verdict word counts only where that scene counts verdicts ("two false", "one partly true"), never another myth's own */
      const counted = tallied(s.text);
      for (const h of removedHits(s.text, { removed: strong })) {
        if (h.kind === 'word' && !counted.has(h.key)) continue;
        const list = agree.get(j) || []; if (!list.some(o => o.h.kind === h.kind && (h.kind === 'num' ? same(o.h.key, h.key) : o.h.key === h.key))) list.push({ h, from: x.i, ch }); agree.set(j, list);
      }
    });
  }
  for (const [j, list] of [...agree].sort((a, b) => a[0] - b[0])) {
    const s = scenes[j], hs = list.map(x => x.h), from = [...new Set(list.map(x => x.from))].sort((a, b) => a - b), c0 = list[0].ch.core;
    const how = from.length !== 1 ? '' : c0.was && c0.now ? ` (“${clip(c0.was, 30)}” became “${clip(c0.now, 30)}”)` : c0.was ? ` (you took out “${clip(c0.was, 30)}”)` : '';
    /* R27: that scene's own sentence, whole, so the words it still says read in place ("They come from Earth's twenty-three point
     * four degree tilt, not the Moon."); a few words around them only when the sentence is too long to quote */
    const has = (x, h) => removedHits(x, { removed: h.kind === 'num' ? { nums: [{ n: h.key }] } : h.kind === 'neg' ? { negs: [h.key] } : { words: [h.key] } }).length > 0;
    const sen = sentences(s.text).find(x => has(x, hs[0])) || '';
    const msg = (k, withHow) => { const snip = k === 'sen' ? sen : k ? around(s.text, hs.map(h => h.shown), 3, 4) : '';
      return `${sceneN(j)} still says ${qList(hs, 3)}${snip ? ` (“${k === 'sen' ? snip : clip(snip, k)}”)` : ''}, which you took out of ${sceneList(from.map(i => ({ i })))}${withHow ? how : ''}. Tubeline compares words and numbers, not meaning: check that ${from.length === 1 ? 'the two scenes' : 'these scenes'} still agree.`; };
    add('scene_agree', s.id, { severity: SEVERITY.WARN, sceneId: s.id, at: starts[j],
      message: [...(sen && sen.length <= 160 ? [['sen', 1], ['sen', 0]] : []), [90, 1], [60, 1], [60, 0], [40, 0], [0, 1], [0, 0]].map(([k, w]) => msg(k, w)).find(x => x.length <= 300) || clip(msg(0, 0), 300),
      fix: `Play scene ${j + 1}. If it no longer fits, change its words under Request changes; if it still fits, mark it as fine.` });
  }
  // a label drawn on the picture with a number the scene does not say
  scenes.forEach((s, i) => { if (redrawn.has(s.id)) return; const miss = pictureMismatch(s); if (!miss.length) return;
    add('picture_mismatch', s.id, { severity: SEVERITY.BLOCK, sceneId: s.id, at: starts[i],
      message: `${sceneN(i)}: the picture says “${clip(s.visual.caption || miss.join(', '), 100)}”, but the words do not say ${listWords(miss)}. The picture and the words disagree.`,
      fix: 'Change the words so they match the picture, or mark it as fine and say why. The demo draws its pictures from the example script, so it cannot redraw them with new numbers.' });
  });
  if (scenes.length && !out.some(f => f.check === 'visual_repeat' || f.check === 'picture_mismatch'))
    add('visual_repeat', 'pass', { severity: SEVERITY.INFO, message: `Pictures: no two of the ${scenes.length} scenes in this take show the same picture, and every number drawn on a picture (counts under 10, like “Step 2”, aside) is said in its scene's words.`, fix: 'Nothing to do.' });
  // the sources, counted the way the claims are marked: a source you added is never counted as checked
  if (claims.length) {
    const n = (k, one, many) => `${tally[k]} ${tally[k] === 1 ? one : many}`;
    const parts = [tally.checked && n('checked', 'has a source the example script was checked against', 'have a source the example script was checked against'),
      tally.mine && n('mine', 'has a source you added, which Tubeline did not open', 'have a source you added, which Tubeline did not open'),
      tally.recheck && n('recheck', 'needs a re-check', 'need a re-check'), tally.none && n('none', 'has no source', 'have no source'), tally.yours && n('yours', 'is a line you wrote, not checked by Tubeline', 'are lines you wrote, not checked by Tubeline'),
      tally.opinion && n('opinion', 'is said as an opinion', 'are said as opinions')].filter(Boolean);
    /* R21: what this note says about numbers is about the scene words, and says so. R26: a line you wrote in the title, description
     * or cover is counted on its own ("1 is a line you wrote, not checked by Tubeline"), so the note never reads as all-clear */
    const noSrcNum = (c) => !c.source?.url && c.status !== 'opinion' && numbersIn(c.text).length > 0;
    const sceneOpen = claims.filter(c => !fmClaim(c) && firstUse(c.id) >= 0 && noSrcNum(c)).length;
    const nums = out.some(f => f.check === 'number_no_claim') ? ''
      : ` In the scene words, every figure, and every number in words from 13 up, is in a claim of its scene${sceneOpen ? `; ${sceneOpen} of those ${sceneOpen === 1 ? 'claims has' : 'claims have'} no source yet, listed on ${sceneOpen === 1 ? 'its' : 'their'} own` : ''}.`;
    const sl = slist, list = sl && !sl.unused.length && !sl.missing.length && !sl.waiting.length && !sl.extra.length ? ' The description\'s Sources list names every source the claims use, and no other.' : '';
    const w0 = sl && !sl.unused.length && !sl.missing.length ? sl.waiting[0] : null;
    const wl = w0 ? sl.waiting.filter(x => x.scenes.join() === w0.scenes.join()) : [];
    const waitNote = w0 ? ` The description's Sources list also names ${listWords(wl.slice(0, 2).map(x => `“${clip(x.title, 50)}”`))}${wl.length > 2 ? ` and ${wl.length - 2} more` : ''}, which ${sceneList(w0.scenes.map(i => ({ i })))} used before your change: keep ${wl.length === 1 ? 'it' : 'them'} if the re-check adds ${wl.length === 1 ? 'it' : 'them'} back.` : '';
    /* the most important parts first; a part that does not fit in 300 characters is left out whole, never cut half-way */
    let srcMsg = `Sources: ${claims.length} ${claims.length === 1 ? 'claim' : 'claims'}. ${parts.join('; ')}.`; if (srcMsg.length > 300) srcMsg = clip(srcMsg, 300);
    for (const p of [waitNote, nums, list]) if (p && (srcMsg + p).length <= 300) srcMsg += p;
    add('sources', 'count', { severity: SEVERITY.INFO, message: srcMsg, fix: 'Nothing to do here: anything that needs you is listed on its own.' });
  }

  // length: against the owner's answer (always, with the measured length), and the platform limits
  const len = lengthCheck(take, doc); if (len) add('length', 'take', len);
  const lim = limitCheck(take, doc); if (lim) add('length_limit', 'youtube', lim);
  if (plats.includes('tiktok')) add('tiktok_length', 'tiktok', { severity: SEVERITY.INFO, message: tiktokLimitWords(doc), fix: 'Nothing to do now.' });

  // title, description, cover (the cover's words are stored in take.thumbnail)
  if (!take.title) add('title', 'empty', { severity: SEVERITY.BLOCK, message: 'This take has no title.', fix: 'Write a title (100 characters at most).' });
  else if (take.title.length > 100) add('title', 'long', { severity: SEVERITY.BLOCK, message: `The title is ${take.title.length} characters. YouTube allows 100.`, fix: 'Shorten the title.' });
  if ((take.description || '').length > 5000) add('description', 'long', { severity: SEVERITY.BLOCK, message: `The description is ${take.description.length} characters. YouTube allows 5,000.`, fix: 'Shorten the description.' });
  const cover = String(take.thumbnail?.text || '').trim(), cw = words(cover).length; let coverSizeOk = false;
  if (!cw) add('thumbnail', 'empty', { severity: SEVERITY.WARN, message: 'The cover has no words on it.', fix: 'Add up to 4 words of cover text.' });
  else {
    if (cw > 4) add('thumbnail', 'long', { severity: SEVERITY.WARN, message: `The cover has ${cw} words: “${cover}”. Short text reads better on a phone.`, fix: 'Cut it to 4 words or fewer.' });
    const longest = cover.split(/[\s\-–—/]+/).map(w => w.replace(/[^\p{L}\p{N}'’]/gu, '')).reduce((a, w) => w.length > a.length ? w : a, '');
    if (longest.length > 12) add('thumbnail', 'readable', { severity: SEVERITY.WARN, message: `The cover word “${longest}” has ${longest.length} letters. Long words have to be drawn smaller to fit the narrow 9:16 cover.`, fix: 'Use shorter words on the cover.' });
    else if (cover.length > 28) add('thumbnail', 'readable', { severity: SEVERITY.WARN, message: `The cover text has ${cover.length} characters. Long text has to be drawn smaller to fit the narrow 9:16 cover.`, fix: 'Use fewer or shorter words on the cover.' });
    coverSizeOk = cw <= 4 && longest.length <= 12 && cover.length <= 28;
  }

  // the description's Sources list against the sources the claims use (a source no claim uses, or one a claim uses that it
  // does not name). The example's lists match their claims, so this comes up only after a change
  /* R22: a source the list names that a scene used before you changed its words, while that scene waits for its re-check, is not
   * called unused: the re-check offers it back (the two findings never give opposite advice). It is named only beside a real problem */
  const sl = slist;
  /* R27: no Sources list at all (or one that names none of the sources the claims use) needs you: taking it out of the description
   * is never a quiet change to the notes. The claims' sources are named, so the list can be written back */
  const usedSrc = []; for (const c of claims) { if (!c.source?.url || c.status === 'opinion') continue; const k = srcKey(c.source.title || c.source.url); if (k && !usedSrc.some(x => x.k === k)) usedSrc.push({ k, title: c.source.title || c.source.url, publisher: c.source.publisher || '' }); }
  const listGone = usedSrc.length > 0 && (!sl || !sl.listed.length);
  if (listGone) {
    const n = usedSrc.length, srcs = n === 1 ? 'source' : 'sources', nm = (x, k) => `“${clip(x.title, k)}”${x.publisher ? ` (${clipName(x.publisher.replace(/\s*\([^)]*\)/g, ''), 30)})` : ''}`;
    const head = sl ? `The description's Sources list names none of the ${n} ${srcs} the claims of this take use` : `The description has no Sources list, but the claims of this take use ${n} ${srcs}`;
    const msg = (k, two) => `${head}, ${n === 1 ? 'which is' : 'such as'} ${listWords(usedSrc.slice(0, two ? 2 : 1).map(x => nm(x, k)))}${n > (two ? 2 : 1) ? ` and ${n - (two ? 2 : 1)} more` : ''}.`;
    add('description', 'sources_gone', { severity: SEVERITY.BLOCK, at: null,
      message: [[60, 1], [40, 1], [60, 0], [30, 0]].map(([k, two]) => msg(k, two)).find(x => x.length <= 300) || clip(msg(24, 0), 300),
      fix: 'Put the Sources list back at the end of the description under Request changes: a line “Sources:”, then one line per source, each starting with “- ”. Or mark it as fine and say why.' });
  }
  if (sl && !listGone && (sl.unused.length || sl.missing.length)) {
    const pubWords = (p) => !p ? '' : /[()]/.test(p) ? `, from ${clipName(p, 40)},` : ` (${clipName(p, 30)})`;
    const un = sl.unused.map(x => `“${clip((x.pub ? x.pub + ': ' : '') + x.title, 70)}”`), mi = sl.missing.map(x => { const p = pubWords(x.publisher); return `“${clip(x.title, 50)}”${p}${p.endsWith(',') ? '' : ','} which claim ${x.n} uses`; });
    const base = `The description's Sources list ${[un.length && `still names ${listWords(un.slice(0, 2))}${un.length > 2 ? ` and ${un.length - 2} more` : ''}, which no claim of this take uses`, mi.length && `does not name ${listWords(mi.slice(0, 2))}${mi.length > 2 ? ` and ${mi.length - 2} more` : ''}`].filter(Boolean).join('; and it ')}.`;
    const w = sl.waiting[0], wait = w ? ` Keep “${clip(w.title, 50)}”: ${sceneList(w.scenes.map(i => ({ i })))} used it before your change, and ${w.scenes.length === 1 ? 'its' : 'their'} re-check can add it back.` : '';
    add('description', 'sources', { severity: SEVERITY.WARN,
      message: (base + wait).length <= 300 ? base + wait : clip(base, 300),
      fix: 'Change the Sources list in the description to match the claims, or mark it as fine and say why.' });
  }
  // what is written in the title, description and cover text (R20, R24, R26: ONE rule for all three fields, metaReview). A line
  // you wrote is a claim without a source (above); here, on the field itself: a length or count the take does not have (needs
  // you, whoever wrote the line: a measurement, not a judgement of your words) and a line of yours not listed as a claim yet.
  // R27: a question you write is a line like any other: there is no note that it "claims nothing"
  const verOf = (m) => m.v ? ` (version ${m.v})` : '';
  const whoOf = (m) => m.own ? ` you wrote${verOf(m)}` : '';
  for (const m of meta) {
    /* R24: a length or a count the line says, against what the version shown runs and has: the same words for every field */
    if (m.len || m.count) {
      const said = listWords([m.len, m.count].filter(Boolean).map(x => `“${x.said}”`));
      const has = listWords([m.len && `runs ${runsWords(m.cx)}`, m.count && `has ${m.count.has}`].filter(Boolean));
      const msg = (k) => `${cap1(m.field.the)}${whoOf(m)} says ${said}, but this take ${has}: ${qSen(m.sen, k)}`;
      add(m.field.check, 'len|' + m.id, { severity: SEVERITY.BLOCK,
        message: [140, 100, 70, 40].map(msg).find(x => x.length <= 300) || clip(msg(30), 300),
        fix: `Change this line of ${m.field.the} under Request changes so it matches the video, or mark it as fine and say why.` });
    }
    /* not listed as a claim yet (the final checks step adds it before it runs; this only shows when the checks run on their own):
     * the same words as the claim's check */
    if (m.needsClaim && !fmIds.has(m.id)) add(m.field.check, 'claim|' + m.id, { severity: SEVERITY.BLOCK, message: ownMsg(m), fix: ownFix(m) });
  }
  // R28: a hashtag of Tubeline's with letters joined onto it ("#scienceathomeWhat"): its line is yours (above); this look names the
  // join, which reads as one hashtag on the page. Only what is on screen: the hashtag as written and Tubeline's own
  const joins = new Map();
  for (const m of meta) {
    if (!m.own || m.field.k !== 'description' || !m.tags?.length) continue;
    for (const tok of m.sen.split(/\s+/)) {
      if (!tok.startsWith('#') || joins.has(tok)) continue;
      const low = tok.toLowerCase(), t = m.tags.filter(x => low.startsWith(x) && low.length > x.length).sort((a, b) => b.length - a.length)[0];
      const rest = t ? tok.slice(t.length).replace(/[^\p{L}\p{N}_]+$/u, '') : '';
      if (t && rest && /^\p{Lu}/u.test(rest) && /\p{Ll}$/u.test(tok.slice(0, t.length))) joins.set(tok, { tag: tok.slice(0, t.length), rest, all: tok.slice(0, t.length) + rest });
    }
  }
  for (const [tok, j] of joins) add('description', 'tag_join|' + tok, { severity: SEVERITY.WARN, at: null,
    message: clip(`The description's hashtag “${j.all}” is Tubeline's “${j.tag}” with “${j.rest}” joined onto it, no space between.`, 300),
    fix: clip(`If “${j.rest}” starts new words, put a space or a line break before it under Request changes. If “${j.all}” is meant as one hashtag, mark this as fine.`, 300) });
  // R24, the safety net: the title, description and cover text are never rewritten for new scene words or another length
  // (the demo cannot). When the video changed after they were written, ONE check needs you until you read them again (keep them)
  // or change them, so a take is never approved with words written for another version and not read since
  const stale = metaStale(take, seedTake);
  /* R25: not pinned to a moment of the cut: it is about the title, description and cover text, not about a scene's time */
  if (stale) add('meta_stale', stale.message, { severity: SEVERITY.BLOCK, at: null, message: stale.message, fix: STALE_FIX });
  // what passed, with what was measured (a note about the words you wrote does not stop it)
  /* R22: a line of the title or cover that needs a source (a claim the final checks keep for it) is not "what passed" either */
  /* R26: a field with a line of yours in it is never "what passed": Tubeline does not check facts you write */
  const metaOpenIn = (k) => meta.some(m => m.field.k === k && m.needsClaim) || !!stale?.fields.some(x => x.fd.k === k);
  /* R27: the lengths are measured whoever wrote the words, so the note says they passed for your lines too, and says that only the
   * length of your lines was checked (what a line of yours says needs you on its own). The words-in-the-script part is said only
   * for the example script's own title with nothing open on it */
  const titleLenOk = !!take.title && take.title.length <= 100;
  const titleClean = titleLenOk && !out.some(f => f.check === 'title' && f.severity !== SEVERITY.INFO) && !metaOpenIn('title');
  const mineIn = (k) => meta.some(m => m.field.k === k && m.own);
  const tw = titleClean ? titleFit(take) : { main: [], miss: [] };
  const titleWords = !tw.miss.length ? 'its main words all come up in the script' : `${tw.main.length - tw.miss.length} of its ${tw.main.length} main words come up in the script (not ${listWords(tw.miss.map(w => '“' + w + '”'))})`;
  const mineNames = [titleLenOk && mineIn('title') && 'the title', coverSizeOk && mineIn('cover') && 'the cover text'].filter(Boolean);
  const mineTail = mineNames.length ? ` Only the length of ${listWords(mineNames)} is checked here: ${mineNames.length === 1 ? 'it has words' : 'they have words'} you wrote, and Tubeline does not check facts you write.` : '';
  /* the cover text is quoted whole (it passes only at 28 characters or fewer); to fit 300 characters the reason in brackets goes
   * first, then the script-words part, never the sentence that says only the length of your lines was checked */
  const tcOf = (why, ws) => [titleLenOk && `the title has ${take.title.length} of 100 characters${titleClean && ws ? ` and ${titleWords}` : ''}`,
    coverSizeOk && `the cover text “${cover}” has ${cw} ${cw === 1 ? 'word' : 'words'} and ${cover.length} characters${why ? ' (4 words or fewer and 28 characters or fewer read well on a phone)' : ''}`].filter(Boolean);
  const tc = tcOf(true, true), tcHead = `${tc.length > 1 ? 'Title and cover' : titleLenOk ? 'Title' : 'Cover'}: `;
  if (tc.length) add('title', 'pass', { severity: SEVERITY.INFO,
    message: [[true, true], [false, true], [true, false], [false, false]].map(([why, ws]) => `${tcHead}${tcOf(why, ws).join('; ')}.${mineTail}`).find(x => x.length <= 300)
      || clip(`${tcHead}${tcOf(false, false).join('; ')}.${mineTail}`, 300),
    fix: 'Nothing to do.' });

  // originality (R40): ONE judge, titles.js titleCheck, shared with Publishing's title item (publish-demo.js reviewItems): every
  // upload on the channel in any state (other takes, versions and practice copies too) and the uploads in Research. The finding's
  // id is the kind of match and the title (checkKey), never the matching uploads' states, so his decision on it stays while an
  // upload goes from scheduled to public; only an upload with this title sent after his decision reopens it, named.
  if (take.title) {
    const of = titleOf(take, vid, doc), c = TITLES.titleCheck(doc, of), key = TITLES.checkKey(c), id = titleIdFor(take, c);
    let sev = c.severity === 'block' ? SEVERITY.BLOCK : c.severity === 'warn' ? SEVERITY.WARN : SEVERITY.INFO, done = null, ctx = {};
    /* TikTok posts no title: a video meant only for TikTok is never held by the title check (a note, said so) */
    if (sev !== SEVERITY.INFO && vid && (vid.platforms || []).length && !vid.platforms.includes('youtube')) {
      const w0 = TITLES.titleWords(c, {}, 300 - TT_NO_TITLE.length);
      add('originality', key, { severity: SEVERITY.INFO, message: w0.message + TT_NO_TITLE, fix: 'Nothing to do.' });
      sev = null;
    }
    if (sev && sev !== SEVERITY.INFO) {
      const d = TITLES.decisionOn(doc, of, id, take.findings);
      const fresh = d ? TITLES.freshSince(c, d.at) : vid?.approvedVariantId === take.id && vid.approvedAt ? TITLES.freshSince(c, vid.approvedAt) : [];
      ctx = { fresh, decided: !!d };
      if (d && !fresh.length) done = { resolved: true, resolvedAt: d.at || null, resolution: d.version !== take.version && !KEPT_RE.test(d.resolution) ? clip(d.resolution, 270) + ` (kept from version ${d.version})` : d.resolution };
      /* reopened by a new upload: open again, and his earlier decision is kept with it (when and why), so what is new is still
       * counted from it, on both screens, until he decides again */
      else if (d && fresh.length && !c.ownAt) done = { resolved: false, resolvedAt: d.at || null, resolution: d.resolution };
      else if (c.ownAt) {
        /* this take and version already went out: nothing to decide now (a later upload is asked about it, not this one) */
        const w0 = TITLES.titleWords(c, {}, 300 - SENT_ALREADY.length);
        add('originality', key, { severity: SEVERITY.INFO, message: w0.message + SENT_ALREADY, fix: 'Nothing to do.' });
        sev = null;
      }
    }
    if (sev) { const w = TITLES.titleWords(c, ctx); add('originality', key, { severity: sev, message: w.message, fix: w.fix, ...(done || {}) }); }
  }

  // pronunciation: names and other hard words the voice may say wrongly. Fixes are kept per take; one made on another
  // take of the same video is named so it can be copied
  const known = new Set((take.pronunciations || []).map(p => p.word.toLowerCase()));
  const elsewhere = new Map(); for (const o of vid?.variants || []) if (o.id !== take.id) for (const p of o.pronunciations || []) if (!elsewhere.has(p.word.toLowerCase())) elsewhere.set(p.word.toLowerCase(), { ...p, label: o.label });
  const hard = new Map();                                            // word -> {i: first scene, n: times said}
  scenes.forEach((s, i) => { for (const w of hardWords(s.text)) if (!known.has(w.toLowerCase())) { const h = hard.get(w); if (h) h.n++; else hard.set(w, { i, n: 1 }); } });
  [...hard].sort((a, b) => a[1].n - b[1].n || a[1].i - b[1].i).slice(0, 4).forEach(([w, { i }]) => { const o = elsewhere.get(w.toLowerCase());
    add('pronunciation', w, { severity: SEVERITY.WARN, sceneId: scenes[i].id, at: starts[i],
      message: `Check how the voice says “${w}” (${sceneN(i).toLowerCase()}).${o ? ` Take ${o.label} already says it as “${o.sayAs}”; fixes are kept per take, so add the same here.` : ''}`,
      fix: o ? `Add “${w}” said as “${o.sayAs}”, the same as Take ${o.label}.` : `Play the scene. If it sounds wrong, add how to say “${w}”.` }); });
  if (!hard.size) {
    /* say which capitalised words were passed over, as said in this take, so the note never claims there are no names */
    const common = [...new Set(scenes.flatMap(s => capitalWords(s.text).common))];
    const set = known.size ? ` Besides the ${known.size === 1 ? 'one' : known.size} you set: ${listWords((take.pronunciations || []).slice(0, 3).map(p => `${p.word} as “${p.sayAs}”`))}.` : '';
    add('pronunciation', 'pass', { severity: SEVERITY.INFO,
      message: clip(`Hard words: none listed.${set} ${common.length
        ? `Capitalised words said mid-sentence that the check counts as everyday words, so it does not list them: ${listWords(common.slice(0, 5).map(w => '“' + w + '”'))}${common.length > 5 ? ` and ${common.length - 5} more` : ''}. Play the take if you are unsure how the voice says them.`
        : 'No name or other capitalised word is said mid-sentence.'}`, 300), fix: 'Nothing to do.' });
  }

  // loop: does the last line lead back into the first? Info only, never a block
  if (scenes.length > 1) {
    const li = scenes.length - 1, firstLine = sentences(scenes[0].text)[0] || '', lastLine = sentences(scenes[li].text).slice(-1)[0] || '';
    const a = new Set(stemmed(firstLine).filter(w => !GENERIC.has(w) && !/^\d+$/.test(w)));
    const shared = [...new Set(words(lastLine).map(w => w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9’']+$/g, '')).filter(w => a.has(stemmed(w)[0])).map(w => w.replace(/['’]s$/, '')))];   // as written in the last line
    add('loop', 'end', { severity: SEVERITY.INFO, sceneId: scenes[li].id, at: starts[li],
      message: shared.length ? `Loop: the last line picks up words from the first line (${listWords(shared.slice(0, 3).map(w => '“' + w + '”'))}). Play the end and the start together to hear whether a replay flows on.`
        : 'Loop: the last line does not pick up any words from the first line, so a replay starts fresh.',
      fix: shared.length ? 'Info only: never needed for approval.' : 'Optional: end on a line that leads back into the opening. Info only: never needed for approval.' });
  }

  // Wave 6 (docs/WAVE6-BRIEF.md section 3): what this Short earns from (video.money, his answer, never filled in for him) and the
  // links in the description viewers can't tap. money.js is the only judge (disclosureFindings, linkWords); these lines only file
  // what it found as final checks. Nothing here when the Short is not answered: Publishing asks that (money-unset).
  moneyChecks(take, vid, plats).forEach(m => add(m.check, m.key, m.f));

  // what the demo cannot check
  add('voice', 'browser', { severity: SEVERITY.INFO, at: 0, message: 'Voice: the demo uses a browser voice, not ElevenLabs, so its quality is not representative.', fix: 'Real takes use ElevenLabs after you approve a paid test.' });
  add('audio', 'balance', { severity: SEVERITY.INFO, message: 'Audio balance: not checked in the demo (no music track).', fix: 'Checked on your PC once real production adds music.' });
  return out.map(f => ({ ...f, id: f.id.slice(0, 40) }));
}

/* ---------- Wave 6: what this Short earns from, and links viewers can't tap (docs/WAVE6-BRIEF.md section 3) ---------- */
export const MONEY_CHECKS = Object.freeze(['money-said', 'money-product', 'money-link']);
const MONEY_SEV = { block: SEVERITY.BLOCK, warn: SEVERITY.WARN, info: SEVERITY.INFO };
const callMoney = (name, ...a) => { try { return typeof MONEY[name] === 'function' ? MONEY[name](...a) : null; } catch (e) { console.warn(`money.js ${name}`, e); return null; } };
/** What a Short earns from, as Studio and Publishing say it ('' when not answered). */
export const EARNS_WORDS = Object.freeze({ affiliate: 'your affiliate link (paid link)', own: 'your own offer', none: 'nothing' });
/** The link words money.js found in a description or caption, as a quoted list ("“https://…” and “link below”"). */
export const linkWordsList = (found) => listWords([...new Set((found || []).map(x => String(x?.words || x?.text || '').trim()).filter(Boolean))].slice(0, 3).map(w => '“' + clip(w, 60) + '”'));
export const CHANNEL_PAGE_ADVICE = 'Links in a Short\'s description and comments can\'t be tapped. Put your link on your channel page and say “The link is on my channel page.”';
export const TIKTOK_CAPTION_ADVICE = 'Tubeline found no TikTok page saying links in captions can be tapped: assume they can\'t.';
const sceneStart = (take, id) => { let n = 0; for (const s of take.scenes || []) { if (s.id === id) return n; n += Number(s.dur) || 0; } return null; };
/* what to do about each money finding money.js gives (its `words` are the message: money.js is the one judge of what was found).
 * "under Request changes" is put in place of the button Studio shows for it (a scene's words), as for the other checks */
const SAY_LIKE = { affiliate: '“I earn a commission if you buy through my link.”', own: '“This is my own guide.”' };
const MONEY_FIX = {
  'said-missing': 'Add the line to a scene, before or as the product is first mentioned, under Request changes. Or change your answer to what this Short earns from.',
  'affiliate-alone': 'Change the words under Request changes to say “paid link” or “I earn from it”, or mark this as fine and say why.',
  'said-late': 'Move the line to an earlier scene under Request changes, or mark this as fine and say why.',
  'captions-info': 'Nothing to do.',
  'product-unnamed': 'Type the name under “What this Short earns from”. Or mark this as fine and say why.',
  /* R51: TikTok's Branded Content Policy accepts the name said out loud or written in the caption, so the description (the caption
   * on TikTok) counts too (productNamedIn) */
  'product-missing': 'Say its name in a scene, put it in the cover text, or write it in the description (on TikTok, the caption), under Request changes. Or mark this as fine and say why.' };
function moneyWords(d, kind) {
  const k = String(d.kind || d.key || ''), message = String(d.message || d.words || '');
  if (message) return { message, fix: String(d.fix || MONEY_FIX[k] || (d.severity === 'info' ? 'Nothing to do.' : 'Change it under Request changes, or mark this as fine and say why.')) };
  /* never reached with money.js as written: its findings carry their words. Kept so a finding without words still says the brief's */
  if (d.check === 'money-said' && d.severity === 'block') return { message: `This Short earns from ${kind === 'own' ? 'your own offer' : 'your affiliate link'}, but it never says so. Add a line like ${SAY_LIKE[kind] || SAY_LIKE.affiliate}`, fix: MONEY_FIX['said-missing'] };
  return { message: '', fix: '' };
}
/* ---------- R52: a line he wrote that only points at a link is not a fact to check ----------
 * "Link in my bio.", "Get the kit: https://shop.example/kit (link below)": the money-link, money-bio or money-where look already
 * says what is wrong with it (viewers can't tap it there, or his bio link is not on). Asking for a source for it too ("You wrote
 * this line ... cannot tell whether it is true") was a second, false Needs you: there is no source for where a link is. The ONE
 * judge for Studio's final checks and claims list (metaReview) and Publishing's review (which reads metaReview). Narrow on
 * purpose: the line must have link words money.js finds (linkWords: a web address, "link below", "link in the description",
 * "in the comments", "pinned comment", "link in my bio"), and once those are taken out, nothing may be left but words that point
 * (get, see, tap, here, my, the ...) and the product's own name (his answer under "What this Short earns from"). A number, or any
 * other word ("cures", "best", "50%"), keeps the whole line his, needing him as before. */
const POINT_WORDS = new Set(('a an the my your our this that these those it its it\'s them here there now today get grab buy shop see tap click press check find '
  + 'order pick out more info information details full list kit product products thing things stuff gear item items one ones deal offer guide go to visit '
  + 'at on in for from via below above under down link links linked bio description caption comments comment pinned channel page profile website site '
  + 'store and or is are you can yours everything i use all of with if want also just what where').split(' '));
/** Is this sentence (one he wrote in the description or caption) only words that point at a link? See above. */
export function linkOnlyLine(sen, video = null) {
  const s = String(sen || '').replace(/[’‘]/g, '\'');
  const found = callMoney('linkWords', s, 'tiktok', { bioOn: false });
  if (!Array.isArray(found) || !found.some(x => x && x.words)) return false;
  let rest = s;
  for (const f of [...found].sort((a, b) => b.index - a.index)) rest = rest.slice(0, f.index) + ' ' + rest.slice(f.index + String(f.words).length);
  if (/\d/.test(rest)) return false;
  const prod = new Set(productKey(video?.money?.product).split(/[^a-z']+/).filter(Boolean));
  const ws = rest.toLowerCase().split(/[^a-z']+/).map(w => w.replace(/^'+|'+$/g, '')).filter(Boolean);
  return ws.every(w => POINT_WORDS.has(w) || prod.has(w));
}
/** R52: words said in the video that send viewers to a link they can't tap: a web address said (the captions show it too) or "link
 *  below", "link in the description", "in the comments", "pinned comment" (money.js linkWords, the same test as the description's).
 *  A Short's narration has no link to tap anywhere, and "below" is its description or comments, where YouTube says links can't be
 *  tapped. "Link in my bio" is left to tiktokLinkTalk (TikTok, judged with his bio link). The ONE judge of this for Studio's final
 *  checks (money-link with a scene) and Publishing (which carries that finding on both platforms).
 *  {scenes: [{n, sceneId, at, words: [..]}], words: [all, in order], message, fix} or null. */
export function spokenLinkWords(take, plats = PLATFORMS) {
  const scenes = take?.scenes || [], hits = []; let at = 0;
  for (const [i, s] of scenes.entries()) {
    const f = callMoney('linkWords', String(s.text || ''), 'youtube', { bioOn: true });
    const w = Array.isArray(f) ? [...new Set(f.filter(x => x && x.words && x.kind !== 'bio').map(x => String(x.words)))] : [];
    if (w.length) hits.push({ n: i + 1, sceneId: s.id || '', at, words: w });
    at += Number(s.dur) || 0;
  }
  if (!hits.length) return null;
  const yt = plats.includes('youtube'), tt = plats.includes('tiktok'), words = [...new Set(hits.flatMap(h => h.words))];
  const where = hits.length === 1 ? `Scene ${hits[0].n} says` : `Scenes ${listWords(hits.map(h => String(h.n)))} say`;
  const why = yt ? 'A web address said or shown in a Short can\'t be tapped, nor can links in its description and comments.'
    : 'A web address said or shown in a video can\'t be tapped, and Tubeline found no TikTok page saying links in captions can be.';
  const advice = yt && !tt ? 'Put your link on your channel page and say “The link is on my channel page.”'
    : yt ? 'Take them out, and say where your link is in the description or caption instead (your channel page; on TikTok, your bio once it is on).'
    : 'Take them out: on TikTok your link goes in your bio, once it is on.';
  const msg = (k) => `${where} ${listWords(words.slice(0, 3).map(w => '“' + clip(w, k) + '”'))}. ${why} ${advice}`;
  const message = [60, 40, 24].map(msg).find(x => x.length <= 300) || clip(msg(20), 300);
  return { scenes: hits, words, message,
    fix: 'Take those words out under Request changes, or mark this as fine and say why.',
    reviewFix: 'Change those words in Studio (the same video goes to every platform), or mark this as fine there and say why.' };
}
/** The money final checks of one take: [{check, key, f}] (f: severity, message, fix, sceneId, at). money.js judges; this only files. */
function moneyChecks(take, vid, plats) {
  const out = [], kind = vid?.money?.kind || '';
  /* R51: not answered: one "Look at this" in Studio too (Studio said "All clear" while the question was open). Answering it is
   * the only way out (no "Mark as fine"); Publishing asks the same question (moneyUnset is the one judge of "not answered") */
  if (moneyUnset(vid)) out.push({ check: 'money-unset', key: 'unset', f: { severity: SEVERITY.WARN, at: null, message: MONEY_UNSET_STUDIO, fix: MONEY_UNSET_FIX } });
  if (kind === 'affiliate' || kind === 'own') {
    const found = callMoney('disclosureFindings', take, vid);
    const list = Array.isArray(found) ? found.filter(d => d && MONEY_CHECKS.includes(d.check) && d.check !== 'money-link') : [];
    /* the answer's product is part of each finding's subject: a new name is a new question, never an old decision carried over */
    const pk = productKey(vid?.money?.product);
    for (const d of list) {
      /* R51: named in the description (the caption on TikTok) is named: TikTok's policy accepts the text caption */
      if (d.check === 'money-product' && String(d.kind || d.key) === 'product-missing' && productNamedIn(take.description, vid)) continue;
      const sev = MONEY_SEV[d.severity] || SEVERITY.INFO, sc = d.sceneId && (take.scenes || []).some(x => x.id === d.sceneId) ? d.sceneId : '';
      const w = moneyWords(d, kind), at = Number.isFinite(d.at) ? d.at : sc ? sceneStart(take, sc) : null;
      if (!w.message) continue;
      out.push({ check: d.check, key: String(d.key || d.kind || d.severity + '|' + w.message) + (pk ? '|' + pk : ''), f: { severity: sev, sceneId: sc, at, message: clip(w.message, 300), fix: clip(w.fix || (sev === SEVERITY.INFO ? 'Nothing to do.' : ''), 300) } });
    }
  }
  /* money-link, any Short: the description's web addresses and words that send viewers where a link can't be tapped */
  /* Studio's test is the brief's list (addresses, "link below", "link in the description", "in the comments", "pinned comment"):
   * "link in my bio" is Publishing's, which knows whether his bio link is on, so it is left out here ({bioOn: true}) */
  /* R52: a Short for YouTube only has no bio: "link in my bio" there sends viewers nowhere, so it is listed with the rest */
  const yt = plats.includes('youtube'), ytOnly = yt && !plats.includes('tiktok');
  const found = callMoney('linkWords', String(take.description || ''), yt ? (ytOnly ? 'tiktok' : 'youtube') : 'tiktok', { bioOn: !ytOnly });
  const lw = Array.isArray(found) ? found.filter(x => x && (x.words || x.text) && (ytOnly || x.kind !== 'bio')) : [];
  if (lw.length) {
    const what = linkWordsList(lw), advice = yt ? CHANNEL_PAGE_ADVICE : `${TIKTOK_CAPTION_ADVICE} Use your bio link once it is on.`;
    out.push({ check: 'money-link', key: 'desc|' + lw.map(x => String(x.words || x.text)).join('|'), f: { severity: SEVERITY.WARN, at: null,
      message: clip(`The description has ${what}. ${advice}`, 300),
      fix: 'Take it out of the description under Request changes, or mark this as fine and say why. A Sources list with publisher names and no addresses is fine.' } });
  }
  /* R52: money-link said in the video (spokenLinkWords, the one judge): a web address or "link below" in the narration. Its own
   * finding, on the first scene that says it (a scene finding: Change scene N's words), carried by Publishing on every platform */
  const sp = spokenLinkWords(take, plats);
  if (sp) out.push({ check: 'money-link', key: 'say|' + sp.scenes.map(h => h.n + ':' + h.words.join('|')).join('/'), f: { severity: SEVERITY.WARN,
    sceneId: sp.scenes[0].sceneId, at: sp.scenes[0].at, message: clip(sp.message, 300), fix: clip(sp.fix, 300) } });
  return out;
}

/* ---------- R51: Tubeline's own money words, the product's name in the caption, link words on TikTok, the open question ----------
 * One judge each, read by Studio (final checks, the money field) and Publishing (publish-demo.js review items). Reading changes nothing. */
/** "What this Short earns from" is not answered (video.money.kind ''): the ONE judge for Studio's money-unset check and Publishing's. */
export const moneyUnset = (video) => !!video && !(video.money?.kind);
export const MONEY_UNSET_STUDIO = 'What this Short earns from: not answered yet. Answer it under the title and description: it decides the disclosure checks (a spoken line that says so, and the product\'s name).';
export const MONEY_UNSET_FIX = 'Answer it under “What this Short earns from”. Publishing asks the same question, and your answer counts for both.';
/** The product's name as the checks compare it (money.js reads it the same way): brackets aside, curly quotes straight, lower case. */
const productKey = (p) => String(p || '').replace(/\([^)]*\)/g, '').replace(/[’‘]/g, '\'').replace(/\s+/g, ' ').trim().toLowerCase();
const textKey = (s) => String(s || '').replace(/[’‘]/g, '\'').replace(/\s+/g, ' ').toLowerCase();
/** Is the product's name (his answer under "What this Short earns from") written in this text (a description or caption)? */
export const productNamedIn = (text, video) => { const p = productKey(video?.money?.product); return !!p && textKey(text).includes(p); };
/** The product's-name look for what goes out with one take (Studio: the take's description; Publishing: the description or caption
 *  as it goes out): money.js's money-product finding for the scenes and the cover text, unless `text` names the product.
 *  {severity, kind, message, fix} or null. moneyChecks files it in Studio; Publishing adds it when Studio had nothing to say. */
export function productLook(take, video, text) {
  const kind = video?.money?.kind || ''; if (!take || (kind !== 'affiliate' && kind !== 'own')) return null;
  const found = callMoney('disclosureFindings', take, video), d = Array.isArray(found) ? found.find(x => x?.check === 'money-product' && x.severity !== 'info') : null;
  if (!d || (String(d.kind || d.key) === 'product-missing' && productNamedIn(text, video))) return null;
  const w = moneyWords(d, kind); return w.message ? { severity: MONEY_SEV[d.severity] || SEVERITY.WARN, kind: String(d.kind || d.key), message: clip(w.message, 300), fix: clip(w.fix, 300) } : null;
}
/** A stand-in workspace where the TikTok bio link is on, so money.js moneyLine words the TikTok line as it reads once it is on.
 *  Whether his bio link IS on is judged separately (Publishing's money-bio and money-where items, money.js bioLinkOn). */
const BIO_ON = Object.freeze({ money: Object.freeze({ tiktokAccount: 'business', tiktokVerified: true }), shortsPlan: Object.freeze({ ticks: Object.freeze({ 'sp-tt-1000': 'stand-in' }) }) });
/** The Money route's suggested words for a Short that earns from something (money-data DISCLOSE): where the link is, on each
 *  platform, and for an affiliate Short the line that says so. Words about him and his link, never a claim about the product. */
function sayLines(kind) {
  const L = (b, id) => String(MDATA.DISCLOSE?.[b]?.lines?.find(l => l.id === id)?.say || '');
  return [...(kind === 'affiliate' ? [L('affiliate', 'aff-say')] : []), L('affiliate', 'aff-where'), L('affiliate', 'aff-where-tt')].filter(Boolean);
}
/** R52: Tubeline's money line for a Short, whole, as "Add the money line" puts it in: the YouTube line and the TikTok line as it
 *  reads once the bio link is on (money.js moneyLine). Whether the bio link IS on does not change which line is Tubeline's: a line
 *  added while it was on is still Tubeline's line after it goes off, and "Take the money line out" must still find it. [] when the
 *  Short earns from nothing or is not answered. */
export function moneyLineTexts(video) {
  const kind = video?.money?.kind || ''; if (kind !== 'affiliate' && kind !== 'own') return [];
  return [...new Set([callMoney('moneyLine', null, video, 'youtube'), callMoney('moneyLine', BIO_ON, video, 'tiktok')].map(l => String(l || '').trim()).filter(Boolean))];
}
/** Tubeline's own money words for a Short, one normalized sentence each (normSen): its money line (money.js moneyLine, for YouTube
 *  and for TikTok as it reads once the bio link is on) and the Money route's suggested lines for its answer. [] when it earns from
 *  nothing or is not answered. metaReview reads these, word for word, as Tubeline's lines in the description, not his. */
export function tubelineMoneyLines(video) {
  const kind = video?.money?.kind || ''; if (kind !== 'affiliate' && kind !== 'own') return [];
  const lines = [...moneyLineTexts(video), ...sayLines(kind)];
  return [...new Set(lines.flatMap(l => sentenceSpans(String(l || ''), 0).map(u => normSen(u.sen))).filter(Boolean))];
}
/** Tubeline's money words found in a description or caption, word for word: [{sen (as written), place: 'channel' | 'bio' | ''}]
 *  (where the sentence says the link is). Publishing's money-where item reads it. */
export function moneyLinesIn(text, video) {
  const mine = new Set(tubelineMoneyLines(video)); if (!mine.size) return [];
  const out = [];
  for (const line of String(text || '').split('\n')) for (const u of sentenceSpans(line, 0)) {
    const k = normSen(u.sen); if (!mine.has(k)) continue;
    out.push({ sen: u.sen, place: /\bon my channel page\b/.test(k) ? 'channel' : /\bin my bio\b/.test(k) ? 'bio' : '' });
  }
  return out;
}
/* words that point viewers at a link to tap ("through my link", "paid link", "the link is on my channel page", "is linked in my
 * bio"), not "link" as in a connection ("the link between tides and the Moon") */
export const LINK_TALK = /\b(?:my|paid|affiliate)\s+links?\b|\bthe\s+links?\s+(?:is|are|in|on|below|under)\b|\blinked\s+(?:on|in|below|under)\b|\blinks?\s+in\s+(?:my\s+|the\s+)?bio\b/i;
const BIO_RULE_FALLBACK = 'Only once your bio link is on: before that, say nothing about a link on TikTok.';
/** One video goes to both platforms: words in it about a link (a disclosure "through my link", "the link is on my channel page")
 *  also play on TikTok, where his bio link may not be on yet. The ONE judge for Studio (beside "What this Short earns from") and
 *  Publishing's TikTok review (money-tt-link). {n (scene number; 0 = the cover text), sceneId, at, sen, rule, message, fix}, or
 *  null: when the Short earns from nothing or is not answered, does not go to TikTok, his bio link is on (money.js bioLinkOn), or
 *  no scene and no cover text talks about a link. `tiktok: true` when the caller already knows it goes to TikTok (a TikTok review). */
export function tiktokLinkTalk(take, video, doc, { tiktok = false } = {}) {
  const kind = video?.money?.kind || ''; if (!take || (kind !== 'affiliate' && kind !== 'own')) return null;
  if (!tiktok && !platformsOf(doc?.profile, video).includes('tiktok')) return null;
  if (callMoney('bioLinkOn', doc)) return null;
  let at = 0, hit = null;
  for (const [i, s] of (take.scenes || []).entries()) {
    const sen = sentences(s.text).find(x => LINK_TALK.test(x));
    if (sen) { hit = { n: i + 1, sceneId: s.id || '', at, sen }; break; }
    at += Number(s.dur) || 0;
  }
  if (!hit) { const c = String(take.thumbnail?.text || '').trim(); if (LINK_TALK.test(c)) hit = { n: 0, sceneId: '', at: null, sen: c }; }
  if (!hit) return null;
  let rule = ''; try { rule = String(MONEY.ruleById?.('aff-where-tt')?.text || ''); } catch { rule = ''; }
  rule = rule || BIO_RULE_FALLBACK;
  const where = hit.n ? `scene ${hit.n} says` : 'the cover text says';
  /* R52: when the line is his disclosure ("I earn a commission if you buy through my link"), the disclosure must stay: only its
   * link words go. money.js disclosureWithoutLink gives the same disclosure with no link words, which Studio's money-said check
   * accepts, so following this advice never leaves a Short that "never says so" */
  const alt = String(callMoney('disclosureWithoutLink', hit.sen, video) || '');
  if (alt) {
    const head = (k) => `On TikTok, ${where} ${qSen(hit.sen, k)} Your bio link is not on yet: there is no link to tap. Keep the disclosure, without the link words: “${alt}”`;
    /* the quote is shortened first; the line saying Studio's check accepts the new words goes only when nothing else fits */
    const ks = [120, 80, 50, 30], tries = [...ks.map(k => head(k) + ' It still says you earn from it, so Studio\'s check is met.'), ...ks.map(head)];
    const message = tries.find(x => x.length <= 300) || clip(head(30), 300);
    return { ...hit, rule, alt, disclosure: true, message,
      fix: 'Change those words under Request changes as above (the same words go to YouTube), or post this Short to YouTube only for now.',
      reviewFix: 'Change those words in Studio as above (the same words go to YouTube), or post this Short to YouTube only for now (cancel this TikTok post), or mark this as fine and say why.' };
  }
  const say = (k) => `On TikTok, ${where} ${qSen(hit.sen, k)} Your bio link is not on yet, so TikTok viewers have no link to tap. The Money route says: “${rule}”`;
  const message = [120, 80, 50].map(say).find(x => x.length <= 300) || clip(say(30), 300);
  return { ...hit, rule, alt: '', disclosure: false, message, fix: 'Post this Short to YouTube only for now, or change those words under Request changes: the same words go to YouTube. Your TikTok account type and followers are on Plan, Money route.',
    reviewFix: 'Post this Short to YouTube only for now (cancel this TikTok post), or change those words in Studio (the same words go to YouTube), or mark this as fine and say why.' };
}
/** Names of the money checks, the way the lists name a check ("the link viewers can't tap"). Studio, shell.js and Publishing read
 *  them here. TikTok's link words are "may not be able to tap": no TikTok page confirms either way. */
export const MONEY_CHECK_NAMES = Object.freeze({ 'money-said': 'line that says what the Short earns from', 'money-product': 'product\'s name',
  'money-link': 'link viewers can\'t tap', 'money-unset': 'answer to what this Short earns from' });
/** A money check's name for one finding: Studio's description check reads a TikTok-only Short's description as a caption, where a
 *  link may not be tappable (TIKTOK_CAPTION_ADVICE). '' for any other check. */
export function moneyCheckName(f) {
  if (f?.check === 'money-link' && String(f.message || '').includes(TIKTOK_CAPTION_ADVICE)) return 'link viewers may not be able to tap';
  return MONEY_CHECK_NAMES[f?.check] || '';
}

/* ---------- what happens when a stage finishes ---------- */
function doneMessage(t, s, doc) {
  const sc = t.scenes, nw = sc.reduce((n, x) => n + words(x.text).length, 0);
  switch (s) {
    case 'script': return `Loaded the example script written for the demo: ${sc.length} scenes, ${fmtInt(nw)} words, checked against the sources listed.`;
    case 'facts': {
      /* counted the way the claims are marked: a source you added is never counted with the checked ones */
      const mineC = (c) => String(c.note || '').startsWith(OWNER_NOTE), op = t.claims.filter(c => c.status === 'opinion').length;
      const mine = t.claims.filter(c => c.status !== 'opinion' && c.source?.url && mineC(c)).length, checked = t.claims.filter(c => c.status !== 'opinion' && c.source?.url && !mineC(c)).length;
      const none = t.claims.filter(c => c.status !== 'opinion' && !c.source?.url).length;
      const found = t._found || [], rc = (t._recheck || []).filter(x => !x.mine), mm = (t._mismatch || []).filter(x => x.i >= 0), meta = t._meta || 0;
      const head = `Checked ${t.claims.length} claims: ${checked} with a source the example script was checked against, ${mine ? `${mine} with a source you added (not opened by Tubeline), ` : ''}${none} without a source${op ? `, ${op} said as opinion` : ''}.`;
      const re = rc.length ? ` You changed the words of ${sceneList(rc)} after their sources were checked: ${rc.length === 1 ? 'they need' : 'each needs'} a re-check (no source now).` : '';
      const bad = mm.length ? ` ${mm.slice(0, 2).map(x => `Scene ${x.i + 1} says ${listWords(x.nums.slice(0, 2))}, not in what was checked on the page you added`).join('; ')} (see the final checks).` : '';
      const scan = found.length
        ? ` Numbers no source backs: ${found.slice(0, 2).map(x => `scene ${x.i + 1} (${x.nums.slice(0, 3).join(', ')})`).join('; ')}${found.length > 2 ? ` and ${found.length - 2} more` : ''}. Added as ${found.length === 1 && found[0].nums.length === 1 ? 'a claim' : 'claims'} without a source.`
        : rc.length || mm.length ? '' : ' In the scene words, every figure, and every number in words from 13 up, is in a claim of its scene.';
      const tail = ' Not caught: small numbers said in words (like “nine”) and claims with no number.';
      const mt = meta ? ` ${meta === 1 ? 'A line' : `${meta} lines`} you wrote in the title, description or cover: listed as ${meta === 1 ? 'a claim' : 'claims'} without a source (Tubeline does not check facts you write).` : '';
      /* the most important parts first; a part that does not fit is left out whole, never cut half-way */
      let s = head; for (const p of [re, bad, mt, scan, tail]) if (p && (s + p).length <= 300) s += p;
      return s; }
    case 'storyboard': return `Planned ${sc.length} scenes for a vertical 9:16 video, ${secWords(takeSeconds(t))} in all.`;
    case 'visuals': return `Drew ${sc.length} vertical scene pictures in your browser (drawn by Tubeline for the demo).`;
    case 'narration': return `Narration plays in the browser voice${t.voice.name ? ' “' + t.voice.name + '”' : ''} at ${t.voice.rate}x when you press play. Not ElevenLabs; nothing is recorded.`;
    case 'captions': { const cues = cuesFor(t); return `Timed ${cues.length} captions from the script, up to ${Math.max(0, ...cues.map(c => c.lines.length))} lines each.`; }
    case 'assembly': return `Put ${sc.length} scenes in order with narration and captions for version ${t.version}. The full-quality vertical file is made on your PC once real production is switched on.`;
    case 'metadata': return `Title (${t.title.length} characters), description (${fmtInt(t.description.length)} characters) and cover text are ready.`;
    case 'preflight': { const f = t.findings || [], open = (k) => f.filter(x => x.severity === k && !x.resolved).length, dealt = f.filter(x => x.resolved && x.severity !== SEVERITY.INFO).length;
      return `Final checks for version ${t.version}: ${needYou(open('block'))}, ${open('warn')} to look at, ${f.filter(x => x.severity === SEVERITY.INFO).length} notes${dealt ? `, ${dealt} you already dealt with (kept from before)` : ''}.`; }
  }
  return 'Done.';
}
/** Cost lines for a stage that just finished. A stage made again after a change says so: for real, a re-made narration is
 *  billed again, so it is counted again on purpose, labelled with the version it was made for. */
function costsFor(t, s) {
  const st = t.stages?.[s] || {}, again = (st.version || 0) > 0, why = st.reason && st.reason !== 'Retry asked for' ? humanWhat(st.reason) : 'a change';
  const long = again ? `Version ${t.version}, made again after ${clip(why, 60)}. ` : '', short = again ? `Version ${t.version}, made again. ` : '';
  /* never let the 240-character limit cut a sentence in half: drop the reason first, then shorten at a word */
  const fit = (b) => (long + b).length <= BASIS_MAX ? long + b : (short + b).length <= BASIS_MAX ? short + b : clip(short + b, BASIS_MAX);
  const out = (est, charged) => [{ ...est, basis: fit(est.basis) }, { ...charged, basis: fit(charged.basis) }];
  if (s === 'script') return out({ provider: 'RICHARD\'s AI writing', amount: 0, estimate: true, basis: NOT_PRICED + ' This example script was written by hand for the demo.' }, { provider: 'Tubeline (demo)', ...CHARGED('Demo: no service was called.') });
  if (s === 'visuals') return out({ provider: 'Pexels footage', amount: 0, estimate: true, basis: 'Free to use (real takes). The demo draws its own pictures.' }, { provider: 'Tubeline (demo)', ...CHARGED('Demo: pictures drawn in your browser.') });
  /* R31: the exact amount is kept (the line shows it to the cent); totals add exact amounts and round once (exactAmount) */
  if (s === 'narration') { const c = takeChars(t), a = c * ELEVEN_PER_1K / 1000;
    return out({ provider: 'ElevenLabs narration', amount: a, estimate: true, basis: `${fmtInt(c)} characters × $${ELEVEN_PER_1K.toFixed(2)} per 1,000 = ${usd(a)} if all are billed beyond your plan's monthly allowance. ${RATE_SRC} ${ALLOWANCE_WORDS}` }, { provider: 'Browser voice', ...CHARGED('Demo: browser voice. ElevenLabs was not called.') }); }
  if (s === 'assembly') return out({ provider: 'Render on your PC', amount: 0, estimate: true, basis: 'Free tools (ffmpeg) on your own computer, once real production is switched on.' }, { provider: 'Your browser (player)', ...CHARGED('Demo: the player plays the scenes in order.') });
  return [];
}

/* ---------- the engine: one tick moves each take on by at most one step ---------- */
/** api = { get(), ACTIONS } (the store). mem.start = Map of when each running stage started on this page. */
function tickWith(api, now, mem) {
  const doc = api.get(); if (!doc || doc.mode !== 'demo') return 0;
  let moved = 0;
  for (const v of doc.videos) {
    if (!v.seed || !v.variants.length) continue;
    v.variants.forEach((t, i) => { moved += stepTake(api, doc, v, t, i, now, mem); });
  }
  return moved + closeMadeRequests(api, api.get());
}
function stepTake(api, doc, v, t, idx, now, mem) {
  const A = api.ACTIONS;
  // 0. the reason a step waits is shown on screen: say it the way the screens do ("the cover text", not "thumbnail")
  const raw = STAGES.filter(s => t.stages[s].reason && humanWhat(t.stages[s].reason) !== t.stages[s].reason);
  if (raw.length) { raw.forEach(s => A.patchStage(v.id, t.id, s, { reason: humanWhat(t.stages[s].reason).slice(0, 160) })); return 1; }
  // 1. a finished stage whose inputs did not change is still right for the new version (assembly catches up this way);
  //    one whose inputs did change goes back in the queue
  const stale = STAGES.filter(s => t.stages[s].status === JOB.DONE && t.stages[s].version < t.version);
  if (stale.length) {
    const same = stale.filter(s => t.stages[s].inputHash === hashFor(t, s)), changed = stale.filter(s => !same.includes(s));
    same.forEach((s, k) => A.patchStage(v.id, t.id, s, { version: t.version, reason: '' }, k ? {} : { log: { kind: 'info', provider: 'Tubeline (demo)', message: keptLog(t, same) } }));
    changed.forEach(s => A.patchStage(v.id, t.id, s, { status: JOB.QUEUED, reason: 'What it uses changed since it was made' }, { log: { kind: 'info', provider: PROVIDER[s], message: 'Queued again: what it uses changed since it was made.' } }));
    return 1;
  }
  // something the final checks compare with changed outside this take (your answers in Settings, Research, another take's
  // pronunciation fixes): they run again at once, in place, so a stale result never stands. That includes the approved take:
  // its approval stays, and the checks say it was given before the change. Running in place (not queued) keeps the take
  // finished, so the activity does not say it became "ready" again.
  const pf = t.stages.preflight;
  if (pf.status === JOB.DONE && pf.version === t.version && STAGES.every(s => t.stages[s].status === JOB.DONE)) {
    const o = outsideState(t, doc);
    if (o.why) { recheckNow(api, v, t, o.why); return 1; }
    if (o.title?.why) { recheckNow(api, v, t, o.title.why, { title: true }); return 1; }
    if (o.title?.quiet) { quietTitle(api, v, t, o.title.quiet); return 1; }
    /* R26: checks written by older rules (or before the rules were stamped) run again at once, with the claims for your lines */
    if (pf.inputHash !== hashFor(t, 'preflight')) { rulesRerun(api, v, t); return 1; }
    if (v.approvedVariantId !== t.id && (t.findings || []).some(f => f.check === APPROVAL_CHECK)) { recheckNow(api, v, t, 'This take is no longer approved'); return 1; }
  }
  // 2. the first stage not done is the one to work on; stages run in order within a take
  const s = STAGES.find(x => t.stages[x].status !== JOB.DONE);
  if (!s) {
    /* R26: the claims kept for lines you wrote say what was decided on them (your reason, "Checked by you: …") */
    const cs = A.setFactCheck && t.stages.preflight.version === t.version ? lineNotes(t, v) : null;
    if (cs) { A.setFactCheck(v.id, t.id, { claims: cs }); return 1; }
    return 0;
  }
  const st = t.stages[s], key = `${v.id}|${t.id}|${s}`;
  if (st.status === JOB.QUEUED) {
    if (s === 'script' && idx > 0 && v.variants[idx - 1].stages.script.status !== JOB.DONE) return 0;   // stagger the start
    mem.start.set(key, now);
    const attempts = st.reason === 'Retry asked for' ? st.attempts + 1 : 1;    // tries since the last change: only a Retry counts up
    A.patchStage(v.id, t.id, s, { status: JOB.RUNNING, startedAt: iso(now), attempts, error: '' },
      { log: { kind: 'info', provider: PROVIDER[s], message: st.reason ? `Started again: ${st.reason}` : 'Started.' } });
    return 1;
  }
  if (st.status !== JOB.RUNNING) return 0;                                  // failed / needs you / cancelled: waits for the owner
  if (!mem.start.has(key)) {                                                // left running when the page closed: start its timer again
    mem.start.set(key, now);
    A.patchStage(v.id, t.id, s, { startedAt: iso(now) }, { log: { kind: 'info', provider: PROVIDER[s], message: 'Started again after the page was reloaded. Nothing runs while the page is closed.' } });
    return 1;
  }
  if (now - mem.start.get(key) < stageSeconds(t, s) * 1000) return 0;
  mem.start.delete(key);
  if (s === 'visuals' && t.label === 'C' && st.attempts === 1 && st.version === 0) {   // first try ever of Take C's pictures
    A.patchStage(v.id, t.id, s, { status: JOB.FAILED, error: FAIL_TEXT }, { log: { kind: 'error', provider: PROVIDER[s], message: FAIL_TEXT } });
    return 1;
  }
  let found = null;
  if (s === 'facts' && A.setFactCheck) { const fc = factCheck(t, seedTakeOf(v, t), seedFor(v), v); found = { _found: fc.found, _recheck: fc.rechecked, _mismatch: fc.mismatched, _meta: fc.claims.filter(c => fmClaim(c) && !c.source?.url).length }; A.setFactCheck(v.id, t.id, { claims: fc.claims, links: fc.links }); }
  const now2 = () => api.get().videos.find(x => x.id === v.id)?.variants.find(x => x.id === t.id);
  let fresh = now2() || t;   // with the claims just written
  if (s === 'preflight') {
    /* the claims for what you wrote in the title, description and cover (R20) are brought in line with those words first: a
     * change to them makes only the title step and this step again, never the fact check */
    if (A.setFactCheck) {
      const want = [...(fresh.claims || []).filter(c => !fmClaim(c)), ...metaClaims(fresh, seedTakeOf(v, fresh), v)].slice(0, 60);
      if (JSON.stringify(want) !== JSON.stringify(fresh.claims || [])) { A.setFactCheck(v.id, t.id, { claims: want }); fresh = now2() || fresh; }
    }
    writeFindings(api, v, fresh, runChecks(fresh, api.get()));
  }
  const [est, charged] = costsFor(t, s);
  if (est) A.patchStage(v.id, t.id, s, {}, { cost: est });
  const after = api.get().videos.find(x => x.id === v.id)?.variants.find(x => x.id === t.id) || fresh;   // with the findings just written
  /* reason stays on a stage made again after a change: it says why this version made it (Steps, notices and costs read it) */
  A.patchStage(v.id, t.id, s, { status: JOB.DONE, version: t.version, inputHash: hashFor(after, s), error: '', reason: st.reason === 'Retry asked for' ? '' : st.reason },
    { log: { kind: 'info', provider: PROVIDER[s], message: doneMessage(found ? { ...after, ...found } : after, s, doc) }, ...(charged ? { cost: charged } : {}) });
  return 1;
}
/** The log line for steps kept for a new version: which, and why each still holds (the same reasons as Steps). */
function keptLog(t, same) {
  const kinds = changeKinds(t, t.version), special = same.filter(s => keptShort(s, kinds)), rest = same.filter(s => !special.includes(s));
  const parts = [...special.map(s => `${STEP_WORDS[s]} (${keptShort(s, kinds)})`), ...(rest.length ? [`${listWords(rest.map(s => STEP_WORDS[s]))} (${kinds.size ? 'your change did not touch what they use' : 'what they use did not change'})`] : [])];
  const flag = special.some(s => s === 'visuals' || s === 'metadata') ? ' The final checks read the pictures, title, description and cover text made for the old words against your new words.' : '';
  return clip(`Kept for version ${t.version}, not made again: ${parts.join('; ')}.${flag}`, 300);
}
/* The checks that read things outside the take. When their result changed since the last run, say why (else ''). The whole
 * message is compared, so a quoted answer on screen is never older than the answer in Settings. */
/* R24: Settings asks one question for both, “Where you post and how long”, so its words are quoted as Settings shows them */
/* R40: the title check (originality) is not in this list: titleState says what changed about it, naming the upload, and a change
 * only in how a matching upload stands (scheduled, then public) rewrites its words quietly, keeping his decision and the approval */
const OUTSIDE = { length: 'Your answer to “Where you post and how long” changed', length_limit: 'Your answer to where you post changed', tiktok_length: 'Where you post or the TikTok connection changed',
  pronunciation: 'Another take of this video got a pronunciation fix',
  /* Wave 6: his answer to what this Short earns from (Studio or Publishing, store.ACTIONS.setVideoMoney) */
  'money-said': 'Your answer to “What this Short earns from” changed', 'money-product': 'Your answer to “What this Short earns from” changed',
  /* the description's links: only a take checked before these checks existed, or another platform answer, reaches here */
  'money-link': 'What the final checks say about links in the description changed',
  /* R51: the open question; a take checked before this check existed is said as such in outsideState */
  'money-unset': 'Your answer to “What this Short earns from” changed' };
const lowFirst = (s) => s ? s[0].toLowerCase() + s.slice(1) : s;
const needYou = (n) => `${n} ${n === 1 ? 'needs' : 'need'} you`;
/* the note on an approved take whose checks ran again after it was approved */
const APPROVAL_CHECK = 'approved_before';
const findingKey = (f) => f.check + '|' + (f.sceneId || f.claimId || f.message);
/* what a check is about, in a few words (for the note on an approved take) */
const LOOK_WORDS = { length: 'the length against your answer', length_limit: 'the YouTube Shorts length limit', originality: 'the title against other titles', pronunciation: 'a word the voice may say wrongly',
  title: 'the title', description: 'the description', thumbnail: 'the cover text', narration_speed: 'the narration speed', hook: 'the hook', caption_speed: 'caption speed',
  caption_safe: 'the caption safe area', visual_repeat: 'a repeated picture', source_owner: 'a source you added', claim_not_said: 'a claim the words no longer say',
  missing_claim: 'a claim missing from the list', unsourced_claim: 'a claim without a source', picture_mismatch: 'a picture and its words',
  meta_stale: 'the title, description and cover text', scene_agree: 'scenes that may no longer agree',
  'money-said': 'saying what the Short earns from', 'money-product': 'the product\'s name', 'money-link': 'a link viewers can\'t tap',
  'money-unset': 'your answer to what this Short earns from' };
/** The "Look at this" checks still open on a take's version shown (never the note on an approved take). */
export const openLooks = (t) => (t?.findings || []).filter(f => f.severity === SEVERITY.WARN && !f.resolved && f.version === t.version && f.check !== APPROVAL_CHECK);
/** One line for the Approve area: "4 things to look at are still open: the length against your answer, a source you added, the
 *  title and the description. They do not stop approval: look at them in the final checks first." '' when none is open. */
export function approveNote(t) {
  const fs = openLooks(t); if (!fs.length) return '';
  const what = [...new Set(fs.map(f => LOOK_WORDS[f.check] || 'a final check'))];
  return `${fs.length} ${fs.length === 1 ? 'thing to look at is' : 'things to look at are'} still open: ${listWords(what.length > 4 ? [...what.slice(0, 4), 'more'] : what)}. They do not stop approval: look at ${fs.length === 1 ? 'it' : 'them'} in the final checks first.`;
}
/* ---------- your decisions on the final checks, kept from one version to the next ----------
 * A decision you made on a finding ("Mark as fine" with your reason) is kept for the next version while the finding is the same
 * finding saying the same thing: same check, same subject (scene, claim, word), same severity and the same words, so it is about
 * the same thing measured the same way. A finding about words you changed says something different, so it asks you again.
 * store.setFindings also keeps decisions, by check and scene only. That mixes up two findings in one scene (two names to say,
 * two claims), and keeps a decision after the words it was about changed. So the findings are written twice in one go: first
 * under stand-in check names, which nothing old matches, then as they are, with the decisions carried here. Both writes happen
 * before the page paints. */
const KEPT_RE = / \(kept from version \d+\)$| \(kept: this check says the same as when you gave it\)$| \(kept from version \d+, at \d+ seconds; now \d+ seconds, no further from your answer\)$/;
const KEPT_EARLIER = ' (kept: this check says the same as when you gave it)';
/* The length check, read back from its words: {secs (what the take ran), label (your answer, word for word), side ('over' |
 * 'under' | '')}, or null. lengthCheck writes "Length: 49 seconds, 19 seconds over your length answer, “…”" (or "1:12 (72
 * seconds)" from a minute up). */
function lengthFacts(msg) {
  const m = /^Length: (?:\d+:\d\d \()?(\d+) seconds?\)?, (.*)$/.exec(String(msg || '')); if (!m) return null;
  const label = (/“([^”]+)”/.exec(m[2]) || [])[1] || '', side = (/^(?:\d+ seconds? )?(over|under)\b/.exec(m[2]) || [])[1] || '';
  return label ? { secs: Number(m[1]), label, side } : null;
}
/* R21: a "Mark as fine" on the length stays when new scene words leave the take no further from your answer, on the same side
 * of it, against the same answer ("49 seconds" marked fine, then 48). Further out, or against another answer, it asks you again
 * and says why. Returns {keep: resolution} or {why: words for the fix}, or null when the rule does not apply. */
function lengthCarry(o, f, msg) {
  if (f.check !== 'length' || o?.check !== 'length' || f.severity === SEVERITY.INFO) return null;
  const a = lengthFacts(o.message), b = lengthFacts(msg); if (!a || !b) return null;
  const rank = (x) => ({ block: 2, warn: 1 })[x] || 0;
  if (a.label !== b.label) return { why: `Your earlier “Mark as fine” was given for another length answer, so this asks you again.` };
  const nearer = a.side === b.side && a.side && (a.side === 'over' ? b.secs <= a.secs : b.secs >= a.secs) && rank(f.severity) <= rank(o.severity);
  if (!nearer) return { why: `Your earlier “Mark as fine” was for ${a.secs} seconds; the take now runs ${b.secs} seconds, ${a.side && a.side !== b.side ? `now ${b.side || 'off'} your answer` : 'further from your answer'}, so this asks you again.` };
  const base = String(o.resolution || 'Marked as dealt with').replace(KEPT_RE, '');
  const tail = a.secs === b.secs ? ` (kept from version ${o.version})` : ` (kept from version ${o.version}, at ${a.secs} seconds; now ${b.secs} seconds, no further from your answer)`;
  return { keep: clip(base, 300 - tail.length) + tail };
}
/* A "Mark as fine" stays with a finding that goes away and later comes back word for word (your length answer went from 60 to
 * 45 and back to 60): it is the same finding about the same thing. store.resolveFinding writes each decision into the activity
 * (doc.audit, action studio.finding_resolved) with the finding's id in the link and "Take <label>: <its words> (<your reason>)"
 * as the detail, so the reason is read back from there, only when those words are the finding's own words exactly. A decision
 * the activity no longer holds whole (it keeps 500 lines and 400 characters a line) is not guessed at. */
function pastDecisions(doc, v, t) {
  const out = new Map(); if (!doc || !v || !t) return out;
  for (const e of doc.audit || []) {
    if (e?.action !== 'studio.finding_resolved' || e.target !== v.id) continue;
    const take = /[?&]take=([^&#]+)/.exec(e.link || '')?.[1], fid = /[?&]finding=([^&#]+)/.exec(e.link || '')?.[1], pre = `Take ${t.label}: `;
    if (take !== t.id || !fid || !String(e.detail || '').startsWith(pre) || String(e.detail).length >= 400) continue;   // 400: cut short, not read
    out.set(fid, { text: String(e.detail).slice(pre.length), at: e.at });   // the latest decision on a finding wins
  }
  return out;
}
/* R31: "Keep them" on the "Written for version N" check (meta_stale) holds for the next version when that version left the video
 * as it was: only the cover text, the title or the description changed. The check then asks about some of the fields you kept
 * (one you changed is written for the new version, so it drops out), each written for the same version as before, and the video
 * changed since in the same ways (the same scenes' words, the same length). Its words differ (fewer fields named), so its id
 * differs too; it was asked again ("Written for version 1: the title and description") after only the cover text changed. */
const STALE_HEAD_RE = /Written for (version \d+|an earlier version): the ([^.]+?)\./g;
function staleFields(msg) {
  const out = new Map();
  for (const m of String(msg || '').matchAll(STALE_HEAD_RE)) for (const k of m[2].split(/, | and /)) if (k.trim()) out.set(k.trim(), m[1]);
  return out;
}
/* what the video changed in since, as the check says it: the same changes whatever the number of fields named (the version of a
 * length is said only when texts were written for several versions; the estimate's wording depends on the room left) */
function staleSince(msg) {
  const s = String(msg || ''), i = s.indexOf('The video changed since'); if (i < 0) return '';
  let rest = s.slice(i); const cut = rest.search(/ (?:The (?:title|description|cover text) still says|Read the )/); if (cut > 0) rest = rest.slice(0, cut);
  return rest.replace(/^The video changed since(?: version \d+)?: /, '').replace(/ with the narration at [\d.]+×, a Tubeline estimate/g, '').replace(/ \(Tubeline estimate\)/g, '')
    .replace(/ \(version \d+\)(?= to )/g, '').trim();
}
function staleKeep(o, f, msg, version) {
  if (f.check !== 'meta_stale' || o?.check !== 'meta_stale' || !o.resolved || f.severity !== o.severity) return '';
  const res = String(o.resolution || ''), base = res.replace(KEPT_RE, ''), m = /^Kept: you read (.+?) again for version (\d+), and (?:they still fit|it still fits)\.$/.exec(base);
  if (!m) return '';
  const a = staleFields(o.message), b = staleFields(msg);
  if (!b.size || [...b].some(([k, v]) => a.get(k) !== v) || staleSince(o.message) !== staleSince(msg)) return '';
  const fds = META.filter(fd => b.has(fd.the.replace(/^the /, ''))), use = fds.length ? fds : META;
  const tail = (KEPT_RE.exec(res) || [''])[0] || (o.version !== version ? ` (kept from version ${o.version})` : '');
  return clip(`Kept: you read ${metaNames(use)} again for version ${m[2]}, and they still fit.`, 300 - tail.length) + tail;
}
function carryDecisions(prev, next, version, past = null, vouch = null) {
  const old = new Map((prev || []).filter(f => f.resolved).map(f => [f.id, f]));
  const oldStale = (prev || []).find(f => f.resolved && f.check === 'meta_stale') || null;
  return next.map(f => {
    const id = String(f.id).slice(0, 40), o = old.get(id), msg = String(f.message).slice(0, 300);
    if (f.resolved) return f;
    if (f.check === 'meta_stale' && oldStale && (!o || o.message !== msg)) { const sk = staleKeep(oldStale, f, msg, version); if (sk) return { ...f, resolved: true, resolvedAt: oldStale.resolvedAt, resolution: sk }; }
    /* R26: a line you changed with "Save, I checked it": its check is dealt with, with your reason, unless a decision on that
     * same check still stands (kept below) */
    const vc = vouch?.get(id);
    if (vc && f.severity !== SEVERITY.INFO && !(o && o.severity === f.severity && o.check === f.check && o.message === msg)) return { ...f, resolved: true, resolvedAt: vc.at, resolution: vc.text };
    const lc = o && o.message !== msg ? lengthCarry(o, f, msg) : null;
    if (lc?.keep) return { ...f, resolved: true, resolvedAt: o.resolvedAt, resolution: lc.keep };
    if (lc?.why) { const fix = `${lc.why} ${f.fix}`; f = { ...f, fix: fix.length <= 300 ? fix : f.fix }; }
    if (!o || o.severity !== f.severity || o.check !== f.check || o.message !== msg) {
      /* not in the last run: a reason you gave when this finding said exactly the same before */
      const p = past?.get(id), head = msg + ' (Marked as fine: ';
      if (!p || !p.text.startsWith(head) || !p.text.endsWith(')') || f.severity === SEVERITY.INFO) return f;
      const res = 'Marked as fine: ' + p.text.slice(head.length, -1).replace(KEPT_RE, '');
      return { ...f, resolved: true, resolvedAt: p.at, resolution: clip(res, 300 - KEPT_EARLIER.length) + KEPT_EARLIER, _restored: true };
    }
    const res = String(o.resolution || 'Marked as dealt with');
    return { ...f, resolved: true, resolvedAt: o.resolvedAt, resolution: o.version !== version && !KEPT_RE.test(res) ? clip(res, 270) + ` (kept from version ${o.version})` : res };
  });
}
function writeFindings(api, v, t, list) {
  const A = api.ACTIONS, now = api.get().videos.find(x => x.id === v.id)?.variants.find(x => x.id === t.id);
  const next = carryDecisions(now?.findings, list, now?.version ?? t.version, pastDecisions(api.get(), v, now || t), lineVouches(api.get(), v, now || t)).map(({ _restored, ...f }) => f);
  A.setFindings(v.id, t.id, next.map(f => ({ ...f, check: ('~' + f.check).slice(0, 40) })));
  A.setFindings(v.id, t.id, next);
}
/** Run a finished take's final checks again at once (no queue, so it stays finished), after something outside it changed.
 *  An approved take keeps its approval, with a note: it needs you when the new run found something to look at that was not
 *  there when you approved it, and is only a note when nothing new came up. */
function recheckNow(api, v, t, why, { title = false } = {}) {
  const doc = api.get(), A = api.ACTIONS, approved = v.approvedVariantId === t.id;
  /* your decisions first (kept from the last run, or given before to a finding that now says the same again), so a finding you
   * already marked as fine is never counted as new */
  const fs = carryDecisions(t.findings, runChecks(t, doc), t.version, pastDecisions(doc, v, t), lineVouches(doc, v, t));
  const restored = fs.filter(f => f._restored);
  const prev = (t.findings || []).find(f => f.check === APPROVAL_CHECK);
  /* R40: a change only to what the title check found adds no note to an approved take: the title check says itself what is new
   * ("New since you marked it as fine: …"), so he is never asked twice, and an earlier note stays as it was */
  if (approved && title) { if (prev) fs.push(prev); }
  else if (approved) {
    /* new = something to look at that was not in the checks you approved with. While an earlier note of this kind is still
     * waiting for you, everything still open counts. The note names what to look at; it never quotes an answer, so it can
     * never show an older answer than the checks below it. */
    const before = new Set((t.findings || []).filter(f => f.check !== APPROVAL_CHECK).map(findingKey));
    const waiting = prev && prev.severity === SEVERITY.BLOCK && !prev.resolved;
    const look = fs.filter(f => f.severity !== SEVERITY.INFO && !f.resolved && (waiting || !before.has(findingKey(f))));
    /* One level for the same finding (R20): the note needs you only when something new needs you. A new "Look at this" (a length
     * a little off your answer) stays a look, before and after approval, and the note only says it is there. */
    const needs = look.filter(f => f.severity === SEVERITY.BLOCK), looks = look.filter(f => f.severity === SEVERITY.WARN);
    const nameOf = (xs) => [...new Set(xs.map(f => LOOK_WORDS[f.check] || 'a final check'))];
    const what = nameOf(needs), seen = nameOf(looks);
    /* said under "what to do", so the note itself stays short enough to show in full */
    const kept = restored.length ? ` Your earlier “Mark as fine” is kept for ${listWords([...new Set(restored.map(f => LOOK_WORDS[f.check] || 'a final check'))].slice(0, 2))}: that check says the same, word for word, as when you gave your reason.` : '';
    const alsoLook = seen.length ? ` Also new, to look at, which does not stop the approval: ${listWords(seen.slice(0, 2))}.` : '';
    /* with an earlier note still waiting, what is listed may come from an earlier change, so the words say "since you approved" */
    /* R23: never "below" or "above": Studio may list the check before this note (on a phone too), so the words say where it is
     * without a direction ("listed on its own in the final checks"), true wherever the note is shown */
    const say = (w, also) => !what.length ? `You approved this take before this change: ${lowFirst(w)}. The checks ran again and found nothing new that needs you.${seen.length ? ` New to look at, listed on its own in the final checks: ${listWords(seen.slice(0, 2))}. A look does not stop the approval, before or after you approve.` : ''}`
      : waiting ? `You approved this take before later changes (the latest: ${lowFirst(w)}). Since you approved it, the checks have found something that needs you: ${listWords(what.slice(0, 3))}, listed on its own in the final checks. Keep the approval only if the take still fits.${also ? alsoLook : ''}`
      : `You approved this take before this change: ${lowFirst(w)}. The checks ran again and found something new that needs you: ${listWords(what.slice(0, 3))}, listed on its own in the final checks. Keep the approval only if the take still fits.${also ? alsoLook : ''}`;
    /* within 300 characters without cutting off what to do: a shorter quote of the change first, then the looks (listed anyway) */
    const note = [say(why, true), say(clip(why, 70), true), say(clip(why, 70), false), say(clip(why, 40), false)].find(x => x.length <= 300) || clip(say(clip(why, 40), false), 300);
    fs.push({ id: ('pf_' + hash16(t.id + '|approval|' + (v.approvedAt || ''))).slice(0, 40), check: APPROVAL_CHECK, sceneId: '', claimId: '', at: null,
      severity: what.length ? SEVERITY.BLOCK : SEVERITY.INFO,
      message: note,
      fix: what.length ? 'If the take still fits, mark this as fine and say why. Otherwise take back the approval and ask for changes.' : clip('Nothing to do.' + kept, 300) });
  }
  writeFindings(api, v, t, fs);
  const f = api.get().videos.find(x => x.id === v.id)?.variants.find(x => x.id === t.id)?.findings || fs;
  const open = (k) => f.filter(x => x.severity === k && !x.resolved).length;
  A.patchStage(v.id, t.id, 'preflight', {}, { log: { kind: 'info', provider: PROVIDER.preflight,
    message: `Ran again at once for version ${t.version}: ${lowFirst(why)}.${approved ? ' This take stays approved.' : ''} ${needYou(open('block'))}, ${open('warn')} to look at, ${f.filter(x => x.severity === SEVERITY.INFO).length} notes.` } });
}
/** R26: final checks written by older rules run again at once, in place (the take stays finished): the claims for lines you
 *  wrote are brought in line first, then the checks run with your decisions kept, and the step is stamped with today's rules. */
function rulesRerun(api, v, t) {
  const A = api.ACTIONS, cur = () => api.get().videos.find(x => x.id === v.id)?.variants.find(x => x.id === t.id) || t;
  if (A.setFactCheck) {
    const want = [...(t.claims || []).filter(c => !fmClaim(c)), ...metaClaims(t, seedTakeOf(v, t), v)].slice(0, 60);
    if (JSON.stringify(want) !== JSON.stringify(t.claims || [])) A.setFactCheck(v.id, t.id, { claims: want });
  }
  recheckNow(api, v, cur(), 'Tubeline\'s final checks were updated');
  A.patchStage(v.id, t.id, 'preflight', { inputHash: hashFor(cur(), 'preflight') });
}
/** What changed outside a finished take since its checks last ran: {why ('' or the reason, for the checks in OUTSIDE), title (the
 *  title check: null when nothing changed; {quiet: finding} when only its words changed, a matching upload's state say, so its
 *  words are brought up to date and nothing else; {why} when what it found changed: a new match, a decision reopened, none now)}. */
function outsideState(t, doc) {
  const sig = (f) => f.id + '|' + f.severity + '|' + String(f.message).slice(0, 300);
  const fs = runChecks(t, doc), now = fs.filter(f => OUTSIDE[f.check]), had = (t.findings || []).filter(f => OUTSIDE[f.check]);
  let why = '';
  for (const k of Object.keys(OUTSIDE)) {
    const a = now.filter(f => f.check === k).map(sig).sort().join('\n'), b = had.filter(f => f.check === k).map(sig).sort().join('\n');
    /* R51: the question still not answered, on a take checked before Studio asked it, is a new check, not a changed answer */
    if (a !== b) { why = k === 'money-unset' && a && !b && !(t.findings || []).some(f => MONEY_CHECKS.includes(f.check)) ? 'Tubeline\'s final checks now ask what this Short earns from' : OUTSIDE[k]; break; }
  }
  const tn = fs.find(f => f.check === 'originality') || null, th = (t.findings || []).find(f => f.check === 'originality') || null;
  let title = null;
  if (tn || th) {
    const same = tn && th && String(tn.id).slice(0, 40) === th.id && tn.severity === th.severity && !!tn.resolved === !!th.resolved;
    if (!same) title = { why: titleWhy(t, doc, th) };
    else if (String(tn.message).slice(0, 300) !== th.message || String(tn.fix).slice(0, 300) !== th.fix) title = { quiet: tn };
  }
  return { why, title };
}
/** R40: what changed about the title check, naming the upload (never "what the title is compared with changed"). */
function titleWhy(t, doc, had) {
  const v = videoOf(t, doc), c = TITLES.titleCheck(doc, titleOf(t, v, doc)), name = (x) => TITLES.uploadName(x, true);
  if (c.kind === 'same' && c.same.length) {
    const fresh = had?.resolved && had.severity !== SEVERITY.INFO ? TITLES.freshSince(c, had.resolvedAt) : [];
    if (fresh.length) return `Another upload with this title was sent since you marked it as fine: ${name(fresh[fresh.length - 1])}`;
    const last = c.same[c.same.length - 1];
    return c.same.length === 1 ? `An upload on your channel has this title word for word: ${name(last)}` : `${c.same.length} uploads on your channel have this title word for word, the latest ${name(last)}`;
  }
  if (c.kind === 'same') return `A video in Research has this title word for word: “${clip(c.elsewhere.title, 80)}” (${c.elsewhere.who})`;
  if (c.kind === 'near') return c.near.upload ? `A title close to this one is on your channel: ${name(c.near.upload)}` : `A title close to this one is in Research: “${clip(c.near.title, 80)}” (${c.near.who})`;
  if (c.kind === 'later') return 'Uploads with this title were sent after this one';
  if (c.kind === 'notitle') return 'The title is empty';
  return 'No upload on your channel and no video in Research has this title, or one close to it, now';
}
/** R40: only the title check's words changed (how a matching upload stands): they are brought up to date, his decision on it and
 *  everything else kept as it is. No new run, no note on an approved take, no log line: nothing he decided changed. */
function quietTitle(api, v, t, f) {
  const list = (t.findings || []).map(x => x.check === 'originality' ? { ...x, message: String(f.message).slice(0, 300), fix: String(f.fix).slice(0, 300) } : x);
  api.ACTIONS.setFindings(v.id, t.id, list);
}

/* ---------- change requests ---------- */
/** Where a change request stands, from the take itself:
 *  'open'    a written request; nothing in the take changed yet (RICHARD's AI is not switched on to act on words)
 *  'making'  the version made from it (or a later one) is still being made
 *  'made'    the version made from it is finished (the engine then marks it done)
 *  'newer'   a written request, and a later version has been finished since (the owner closes it in Studio)
 *  'closed'  marked done
 *  Returns {state, version} or null when the feedback is not a request. */
export function requestState(f, t) {
  if (!f?.requestChanges) return null;
  if (f.requestStatus === 'done') return { state: 'closed', version: f.version };
  if (!t) return { state: 'open', version: f.version };
  const fin = (ver) => STAGES.every(s => t.stages?.[s]?.status === JOB.DONE && (t.stages[s].version || 0) >= ver);
  if (f.madeVersion) return { state: fin(f.madeVersion) ? 'made' : 'making', version: f.madeVersion };   // saved with the changes it made
  const madeFrom = /(^|\n)Changed: /.test(f.note || '') || (t.history || []).some(h => h.version === f.version && h.actor !== 'system' && Math.abs(new Date(f.createdAt) - new Date(h.at)) < 15000);
  if (madeFrom) return { state: fin(f.version) ? 'made' : 'making', version: f.version };
  if (t.version > f.version) return { state: fin(t.version) ? 'newer' : 'making', version: t.version };
  return { state: 'open', version: f.version };
}
/** The note of a request without the "Changed: ..." line Studio adds, and the parts it changed. */
export function requestParts(f) {
  const lines = String(f?.note || '').split('\n'), ch = lines.find(l => /^Changed: /.test(l));
  return { note: lines.filter(l => !/^Changed: /.test(l)).join(' ').trim(), changed: ch ? ch.replace(/^Changed: /, '').replace(/\.$/, '') : '' };
}
function closeMadeRequests(api, doc) {
  const A = api.ACTIONS; if (!A.saveFeedback) return 0;
  let n = 0;
  for (const f of doc.feedback || []) {
    if (!f.requestChanges || f.requestStatus === 'done') continue;
    const v = doc.videos.find(x => x.id === f.videoId), t = v?.variants.find(x => x.id === f.variantId);
    if (requestState(f, t)?.state === 'made') { A.saveFeedback({ id: f.id, requestStatus: 'done' }, 'system'); n++; }
  }
  return n;
}

/** Where one take stands, in a few words for lists ("ready", "ready, 2 checks need you", "being made, 4 of 9 steps",
 *  "stopped at Visuals", "approved"). The same facts as the take page. */
export function takeStatusWords(t, video = null) {
  if (!t) return '';
  /* checks that need you, counted the same way for an approved take (its checks run again when your answers change) */
  const n = (t.findings || []).filter(f => f.severity === SEVERITY.BLOCK && !f.resolved && f.version === t.version).length, need = `${n} ${n === 1 ? 'check needs' : 'checks need'} you`;
  /* and the "Look at this" checks still open, counted as the final checks card counts them (R19: they never stop approval, but
   * a take approved or ready with some open says so wherever its status is shown) */
  const w = openLooks(t).length, look = w ? `${w} to look at` : '';
  const tail = n && w ? `${need} and ${look}` : n ? need : look;
  if (video?.approvedVariantId === t.id) return n ? `approved, but ${tail}` : w ? `approved, ${look}` : 'approved';
  const failed = STAGES.find(s => t.stages[s].status === JOB.FAILED);
  if (failed) return `stopped at ${STEP_WORDS[failed]}`;
  const done = STAGES.filter(s => t.stages[s].status === JOB.DONE && t.stages[s].version >= t.version).length;
  if (done < STAGES.length) return `being made, ${done} of ${STAGES.length} steps`;
  return tail ? `ready, ${tail}` : 'ready';
}

/* R27: the store changes that can make a finished take's final checks out of date from outside it: your answers (the length and
 * where you post: Settings and setup), Research (what the title is compared with), the TikTok connection, ideas and drafts (your
 * published videos), and a page load. The checks that read them run again inside that very change, before the page paints, so a
 * header that already says "45 seconds" is never shown over a length check that still quotes "30 seconds" (it used to wait for
 * the next tick of the engine). A take still being made reads them when its final checks step runs. */
/* R40: 'publish' too: an upload sent, scheduled or gone public changes what the title check finds (titles.js channelUploads) */
/* Wave 6: 'money' too: his answer to what a Short earns from (setVideoMoney) changes the disclosure checks */
const OUTSIDE_WHY = new Set(['profile', 'setup', 'research', 'connection', 'ideas', 'load', 'publish', 'money']);
let inOutside = false;
/** Run the final checks of every finished take again at once, in place, where something outside it changed what they say (the
 *  same run as the engine's tick: outsideState, then recheckNow or quietTitle). Returns how many takes ran again. */
export function outsideNow(api) {
  if (inOutside || !api?.get) return 0;
  inOutside = true; let n = 0;
  try {
    const doc0 = api.get(); if (!doc0 || doc0.mode !== 'demo') return 0;
    for (const v0 of doc0.videos || []) {
      if (!v0.seed || !(v0.variants || []).length) continue;
      for (const t0 of v0.variants) {
        const doc = api.get(), v = doc.videos.find(x => x.id === v0.id), t = v?.variants.find(x => x.id === t0.id); if (!t) continue;
        const pf = t.stages.preflight;
        if (!(pf.status === JOB.DONE && pf.version === t.version && STAGES.every(s => t.stages[s].status === JOB.DONE))) continue;
        const o = outsideState(t, doc);
        if (o.why) { recheckNow(api, v, t, o.why); n++; }
        else if (o.title?.why) { recheckNow(api, v, t, o.title.why, { title: true }); n++; }
        else if (o.title?.quiet) { quietTitle(api, v, t, o.title.quiet); n++; }
      }
    }
  } finally { inOutside = false; }
  return n;
}
let timer = 0, live = null, unlisten = null;
const mem = { start: new Map() };
/** One ticker while the page is open, and a listener for outside changes (OUTSIDE_WHY). Safe to call twice. */
export function startEngine(store) {
  if (live) return; live = store;
  ready.then(() => {
    if (live !== store || timer) return;
    try { outsideNow(store); } catch (e) { console.error(e); }
    if (typeof store.subscribe === 'function') unlisten = store.subscribe((doc, why) => { if (live === store && OUTSIDE_WHY.has(why)) { try { outsideNow(store); } catch (e) { console.error(e); } } });
    timer = setInterval(() => { try { tickWith(store, Date.now(), mem); } catch (e) { console.error(e); } }, TICK_MS);
  });
}
export function stopEngine() { clearInterval(timer); timer = 0; live = null; mem.start.clear(); if (typeof unlisten === 'function') unlisten(); unlisten = null; }

/* ---------- browser voices worth offering for narration ---------- */
/* novelty and effect voices some systems ship (macOS): never offered for narration */
const NOVELTY = new Set(['albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'deranged', 'good news', 'hysterical', 'jester', 'organ', 'pipe organ', 'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox', 'junior', 'ralph', 'fred', 'kathy', 'princess']);
/* robotic "Eloquence" voices: understandable, but not natural */
const ROBOTIC = new Set(['eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley']);
/** Natural voices in the given language (default English), best first. Falls back to every voice in that language, then to
 *  all voices, so a device with only unusual voices still gets a list. */
export function goodVoices(list, lang = 'en') {
  const base = (n) => String(n || '').toLowerCase().replace(/\s*\(.*\)\s*$/, '').trim();
  const inLang = (list || []).filter(v => String(v.lang || '').toLowerCase().startsWith(lang));
  const nice = inLang.filter(v => !NOVELTY.has(base(v.name)) && !ROBOTIC.has(base(v.name)));
  const pick = nice.length ? nice : inLang.length ? inLang : (list || []);
  const rank = (v) => (/(premium|enhanced|natural|neural)/i.test(v.name) ? 0 : 1) + (v.localService === false ? 1 : 0);
  return pick.slice().sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/* ---------- learning from feedback ---------- */
/** A take's style tags (Countdown, Myth check, Hands-on, ...), from the example script it was made from when there is one, so a
 *  take stored before a tag was corrected never names a style it does not have (R20: Take B was tagged "Story"). */
export function styleTags(t, video = null) {
  const st = video ? seedTakeOf(video, t) : null;
  return Array.isArray(st?.treatment?.tags) ? st.treatment.tags.slice() : Array.isArray(t?.treatment?.tags) ? t.treatment.tags.slice() : [];
}
/** What the owner's feedback since the last reset says: thumbs, review tags and the take styles liked or not, with examples. */
export function learnedPreferences(doc) {
  const since = doc?.learning?.resetAt || null;
  /* change requests are kept apart: they ask for an edit, they are not a like or dislike */
  const requests = (doc?.feedback || []).filter(f => f.requestChanges && (!since || f.createdAt > since)).length;
  const fb = (doc?.feedback || []).filter(f => !f.requestChanges && (!since || f.createdAt > since || (f.editedAt && f.editedAt > since)));
  const tags = new Map(), styles = new Map(), examples = [];
  for (const f of fb) {
    const v = doc.videos.find(x => x.id === f.videoId), t = v?.variants.find(x => x.id === f.variantId);
    const ex = { videoId: f.videoId, variantId: f.variantId, label: t?.label || '?', version: f.version, videoTitle: v?.title || '', thumb: f.thumb, tags: f.tags, note: f.note, at: f.editedAt || f.createdAt };
    examples.push(ex);
    for (const g of f.tags) { const r = tags.get(g) || { tag: g, n: 0, up: 0, down: 0 }; r.n++; if (f.thumb === 'up') r.up++; if (f.thumb === 'down') r.down++; tags.set(g, r); }
    if (t && f.thumb) for (const g of styleTags(t, v)) {
      const r = styles.get(g) || { tag: g, score: 0, up: 0, down: 0, examples: [] };
      if (f.thumb === 'up') { r.up++; r.score++; } else { r.down++; r.score--; }
      r.examples.push(ex); styles.set(g, r);
    }
  }
  return { since, count: fb.length, requests, up: fb.filter(f => f.thumb === 'up').length, down: fb.filter(f => f.thumb === 'down').length,
    tags: [...tags.values()].sort((a, b) => b.n - a.n), styles: [...styles.values()].sort((a, b) => b.score - a.score), examples: examples.slice(-8).reverse() };
}
/** R31: whether the owner played the cut a take has now to its end, from what Studio keeps (ui.studioWatched: per take, the cut's
 *  stamp and which seconds played; studio.js noteWatch). The cut is the assembly step's: made for this version, or kept for it
 *  (its inputs did not change). A second's slack at the end, as Studio counts it. A take never played, or whose cut was made again
 *  since it was played, is not watched in full. */
export function watchedInFull(take, doc) {
  const r = doc?.ui?.studioWatched?.[take?.id], a = take?.stages?.assembly;
  if (!r || typeof r.bits !== 'string' || !r.bits.length || !a || a.status !== JOB.DONE || !(a.version > 0)) return false;
  if (!(a.version === take.version || (a.version < take.version && a.inputHash === hashFor(take, 'assembly')))) return false;
  if (r.hash ? r.hash !== String(a.inputHash || '') : r.cut !== a.version) return false;
  return (r.bits.match(/1/g) || []).length >= r.bits.length - 1;
}
/** Which take to watch first. Only takes the owner has not rated yet can be suggested (a take already watched and rated is
 *  never recommended because of its own rating), matched against the traits of takes liked before. R31: never a take whose cut
 *  he has already watched in full (only one never played, played in part, or whose cut was made again since). Once a take of the
 *  video is approved there is nothing to suggest. {takeId, reason}; takeId null with the reason when there is nothing to go on. */
export function suggestFirst(video, doc) {
  const takes = video?.variants || [];
  const ap = video?.approvedVariantId && takes.find(t => t.id === video.approvedVariantId);
  if (ap) return { takeId: null, reason: `Take ${ap.label} is approved, so there is no take to suggest watching first` };
  const p = learnedPreferences(doc);
  if (!p.count) {
    const old = p.since && (doc?.feedback || []).some(f => !f.requestChanges && (f.thumb || f.tags.length || f.note));
    return { takeId: null, reason: old ? `You reset what RICHARD learned${p.since ? ' on ' + new Date(p.since).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''}. Your earlier feedback is still on the takes but no longer counts, and there is none since` : 'No feedback yet' };
  }
  const liked = new Map(p.styles.filter(s => s.score > 0).map(s => [s.tag, s]));
  if (!liked.size) return { takeId: null, reason: 'Your thumbs so far do not point to a kind of take you like more' };
  const rated = new Set((doc?.feedback || []).filter(f => !f.requestChanges && f.thumb && f.videoId === video?.id).map(f => f.variantId));
  const seen = new Set(takes.filter(t => watchedInFull(t, doc)).map(t => t.id));
  const pool = takes.filter(t => !rated.has(t.id) && !seen.has(t.id));
  if (!pool.length) return { takeId: null, reason: seen.size ? (rated.size ? 'You have already rated or watched all of every take of this video' : 'You have already watched all of every take of this video') : 'You have already rated every take of this video' };
  const scored = pool.map(t => { const hit = styleTags(t, video).filter(g => liked.has(g)); return { t, hit, score: hit.reduce((n, g) => n + liked.get(g).score, 0) }; }).sort((a, b) => b.score - a.score || a.t.label.localeCompare(b.t.label));
  const best = scored[0], ex = best && best.hit.length ? liked.get(best.hit[0]).examples.find(e => e.thumb === 'up') : null;
  const src = (e) => `Take ${e.label}${e.videoId !== video?.id && e.videoTitle ? ' of “' + e.videoTitle + '”' : ''}`;
  const left = listWords(pool.map(t => t.label));
  if (!best || best.score <= 0) return { takeId: null, reason: `What you liked (${listWords([...liked.keys()].slice(0, 3).map(s => s.toLowerCase()))}) is not in Take${pool.length > 1 ? 's' : ''} ${left}, the one${pool.length > 1 ? 's' : ''} you have not rated${seen.size ? ' or watched all of' : ''}, so there is no first pick` };
  if (scored[1] && scored[1].score === best.score) return { takeId: null, reason: `Takes ${best.t.label} and ${scored[1].t.label} match what you liked equally, so there is no single first pick` };
  const traits = listWords(best.hit.slice(0, 3).map(s => s.toLowerCase()));
  return { takeId: best.t.id, reason: `You gave ${ex ? src(ex) : 'a take'} a thumbs up. Take ${best.t.label}, which you have not rated${seen.size ? ' or watched all of' : ''} yet, shares ${best.hit.length === 1 ? 'one of its traits' : 'its traits'}: ${traits}.` };
}

/* ---------- self check: builds the takes, runs the checks and the whole engine on a fake clock (no timers, no page state) ---------- */
export function selfCheck(seed = SEEDS.moon) {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  if (!seed) return { ok: false, pass, fail: ['No seed loaded'] };
  const prev = SEEDS[seed.key]; SEEDS[seed.key] = seed;
  try {
    const conn = { tiktok: { status: 'connected', account: '@pocketphysics.demo (demo)', demo: true } };
    let doc = workspaceRec({ mode: 'demo', profile: { platforms: ['youtube', 'tiktok'], lengthSec: 45, budgetPerVideo: 5, budgetPerMonth: 40 }, connections: conn,
      videos: [videoRec({ id: 'vid_chk', seed: seed.key, title: seed.title, stage: 'draft', demo: true, platforms: ['youtube', 'tiktok'], lengthSec: 45 })] });
    const api = fakeStore(() => doc);
    const v = () => doc.videos[0];
    const takes = buildTakes(v(), doc);
    doc.videos[0].variants = takes;   // the checks read a take as part of its video (its example script), as on the page
    ok(!!PLAYER?.captionCues, 'captions are read from the player (player.js loaded)');
    ok(takes.length === 3 && takes.map(t => t.label).join('') === 'ABC', 'three takes A, B, C');
    {   /* R47: what a field says now, before and after the takes are made (Live's dialog and Studio's card read it) */
      const bare = { id: 'vid_bare', title: seed.title, variants: [], approvedVariantId: '' };
      const nT = draftNow(bare, 'title'), nH = draftNow(bare, 'hook'), nD = draftNow(bare, 'description'), nC = draftNow(bare, 'cover');
      ok(nT.from === 'short' && nT.text === seed.title && nT.line.includes(`“${seed.title}”`) && !/no words|Nothing yet/i.test(nT.line + nT.quote),
        `with no takes the title now is the Short's own title (${nT.line})`);
      ok([nH, nD, nC].every(n => n.from === 'none' && n.text === '' && /no takes yet/.test(n.line)), 'with no takes the opening line, description and cover text have no words yet');
      /* R49: a demo record that went out is never "no takes yet" */
      const rec = takesState({ ...bare, stage: 'published', demo: true }), bk = takesState({ ...bare, stage: 'scheduled' }), none = takesState({ ...bare, stage: 'draft' });
      ok(rec.key === 'record' && !/yet/.test(rec.short + rec.head + rec.line) && /demo record/.test(rec.short) && /Nothing was really uploaded/.test(rec.line)
        && bk.key === 'record' && /was booked/.test(bk.line) && none.key === 'none' && none.short === 'no takes yet' && takesState(v()).short === '3 takes',
        `a published or scheduled record with no takes says so; only a Short not out yet has "no takes yet" (${rec.short})`);
      const lastT = takes[2], nL = draftNow(v(), 'title'), nA = draftNow(v(), 'hook', takes[0]);
      ok(nL.take === lastT && nL.text === lastT.title && nL.line === `Now (take C): “${lastT.title}”` && nA.text === takes[0].scenes[0].text && nA.label === 'A'
        && draftNow(v(), 'cover', takes[1]).text === String(takes[1].thumbnail?.text || '') && draftNow(v(), 'description', takes[1]).text === takes[1].description,
        'with takes, a field now is the named take\'s words (no take named: the approved take, else the newest)');
    }
    ok(takes.every(t => t.version === 1 && STAGES.every(s => t.stages[s].status === JOB.QUEUED)), 'all stages queued at version 1');
    ok(takes.every(t => ['script', 'voice', 'image', 'caption', 'font'].every(k => t.provenance.some(p => p.kind === k))), 'provenance for script, voice, images, captions, fonts');
    ok(new Set(takes.map(t => t.treatment.hook)).size === 3 && new Set(takes.map(t => t.treatment.structure)).size === 3 && new Set(takes.map(t => t.treatment.visualApproach)).size === 3, 'hooks, structures and visual approaches all differ');
    const KINDS = PLAYER?.KINDS || ['title', 'question', 'end_card', 'earth_moon', 'tides', 'night_sky', 'tilt', 'day_length', 'orbit_drift', 'eclipse', 'timeline', 'number', 'compare', 'claim_card', 'myth', 'at_home', 'life'];
    const badKinds = takes.flatMap(t => t.scenes.filter(s => !KINDS.includes(s.visual.kind)).map(s => `${t.label}:${s.id}:${s.visual.kind}`));
    ok(!badKinds.length, 'scene pictures use only the kinds the player draws' + (badKinds.length ? ' (bad: ' + badKinds.slice(0, 5).join(', ') + ')' : ''));
    const badRefs = takes.flatMap(t => t.scenes.flatMap(s => s.claimIds.filter(id => !t.claims.some(c => c.id === id)).map(id => `${t.label}:${s.id}:${id}`)));
    ok(!badRefs.length, 'every claim a scene points to exists' + (badRefs.length ? ' (missing: ' + badRefs.slice(0, 5).join(', ') + ')' : ''));
    ok(takes.every(t => t.title && t.title.length <= 100 && words(t.thumbnail.text).length <= 4 && t.description.length <= 5000), 'titles ≤ 100, cover text ≤ 4 words, descriptions ≤ 5,000');
    const lens = takes.map(t => takeSeconds(t)); ok(lens.every(s => s >= 20 && s <= 60), `each take 20 to 60 seconds (${lens.join(', ')} s)`);

    // the estimate: real arithmetic, small numbers, one rounding of the demo time, budget compared the same way for every idea
    const est = estimate(v(), doc), run = demoRun(seed), el = est.lines.find(l => l.provider === 'ElevenLabs narration');
    const chars = takes.reduce((n, t) => n + takeChars(t), 0);
    ok(est.lines.length >= 5 && est.lines.every(l => l.estimate && l.basis && l.basis.length <= 240), 'estimate lines are labelled estimates with a basis that fits');
    ok(el.amount === money2(chars * 0.08 / 1000) && el.basis.includes(`${fmtInt(chars)} characters`) && el.basis.includes(`× $0.08 per 1,000 = ${usd(el.amount)}`), `ElevenLabs line shows its arithmetic (${el.basis.slice(0, 90)})`);
    ok(el.amount < 1, `short scripts make a small narration estimate (${usd(el.amount)} for ${fmtInt(chars)} characters)`);
    ok(est.minutesDemo === Math.round(run.seconds / 6) / 10 && est.minutesDemo >= 1 && est.minutesDemo <= 1.3 && est.timeWords.includes(`About ${est.minutesDemo} minutes`), `demo time rounded once: ${est.minutesDemo} minutes (${run.seconds} s simulated)`);
    ok(['A', 'B', 'C'].every(k => est.timeWords.includes(`Take ${k} ${Math.round(run.readyAt[k])} seconds`)) && /for all three takes/.test(est.timeWords), `the time says when each take is ready, not only the total (${est.timeWords.slice(0, 160)})`);
    const stored = { minutesDemo: est.minutesDemo, lines: est.lines, note: est.note }, withStored = { ...doc, videos: [{ ...v(), estimate: stored }] };
    ok(estimateSummary(stored, withStored).timeWords === est.timeWords, 'a stored estimate of the example project gives the same per-take time words');
    ok(/Not priced yet/.test(est.lines.find(l => l.provider === 'RICHARD\'s AI writing').basis) && est.lines.filter(l => l.amount === 0).length === 5, 'AI writing not priced yet; Pexels, music and PC render $0');
    /* R28: posting to YouTube Shorts and TikTok, TikTok's music is its own "Not priced yet" line, so the total names it as not counted */
    const both = estimate(v(), doc), bothSum = estimateSummary(both, doc), ytEst = estimate(v(), { ...doc, profile: { ...doc.profile, platforms: ['youtube'] } });
    ok(both.lines.some(l => l.provider === 'YouTube Audio Library music' && l.amount === 0 && !/TikTok/.test(l.basis)) && both.lines.some(l => l.provider === 'Music for TikTok' && /^Not priced yet/.test(l.basis))
      && /Not in this total: RICHARD's AI writing, Music for TikTok \(not priced yet\)\./.test(bothSum.totalWords) && !ytEst.lines.some(l => l.provider === 'Music for TikTok') && !/Music for TikTok/.test(estimateSummary(ytEst, doc).totalWords),
      `R28: with YouTube Shorts and TikTok, the total names TikTok's music as not counted (${bothSum.totalWords})`);
    const other = estimate({ id: 'vid_x', seed: '' }, doc), oel = other.lines.find(l => l.provider === 'ElevenLabs narration');
    ok(other.minutesDemo === 0 && oel.amount === money2(Math.round(45 * 2.5 * 6) * 3 * 0.08 / 1000) && /three 45-second takes/.test(oel.basis), `another idea is estimated from your length answer (${oel.basis.slice(0, 80)})`);
    const s1 = estimateSummary(est, doc), s2 = estimateSummary(other, doc), shape = /^Up to \$\d+\.\d\d is (no more than|more than) \$5, the top of your answer “.+” a video\. ElevenLabs' Starter plan \(\$6 a month as Tubeline noted it on 6 Dec 2026\) (fits|is more than) your “.+” a month\.$/;
    ok(shape.test(s1.budgetWords) && shape.test(s2.budgetWords) && s1.timeWords && s2.timeWords, `budget compared the same way for the example and other ideas (${s1.budgetWords.slice(0, 70)} | ${s2.budgetWords.slice(0, 70)})`);
    /* R29: nobody could check ElevenLabs' $0.08 and $6 since Tubeline noted them, so every place that uses them says where they
     * came from and when, and none calls $0.08 "the listed price" as if read today; the note still fits what a saved estimate keeps */
    const narr = costsFor({ ...takes[1], version: 4, stages: { narration: { version: 2, reason: 'Voice: Samantha at 0.9x' } } }, 'narration')[0];
    const fromSrc = (s) => /Rate: ElevenLabs' billing page, noted 6 Dec 2026, not checked since\./.test(s);
    const priceSaid = [el.basis, oel.basis, narr.basis, s1.totalWords, s2.totalWords, s1.budgetWords, est.note, other.note];
    ok(fromSrc(el.basis) && fromSrc(oel.basis) && fromSrc(narr.basis) && /if all are billed beyond your plan's monthly allowance\./.test(el.basis) && /Nothing extra while it covers them\.$/.test(narr.basis)
      && [s1, s2].every(s => /billed at \$0\.08 per 1,000, ElevenLabs' price beyond a plan's monthly allowance as Tubeline noted it on 6 Dec 2026 \(not checked since\);/.test(s.totalWords))
      && [est.note, other.note].every(n => n.endsWith(PRICES_NOTE) && n.length <= 300 && /\$6 Starter plan and \$0\.08 per 1,000 characters beyond a plan's allowance are from its billing page, as Tubeline noted it on 6 Dec 2026 and has not checked since\./.test(n))
      && !priceSaid.some(s => /listed price|checked live/.test(s)) && narr.basis.length <= 240,
      `R29: the ElevenLabs rate and the Starter price say where they came from and when, everywhere they are used (${el.basis} | ${narr.basis} | ${est.note.length}/${other.note.length} characters of note)`);
    ok(estimateSummary({ minutesDemo: est.minutesDemo, lines: est.lines, note: est.note }, doc).timeWords.includes(`About ${est.minutesDemo} minutes`), 'a stored estimate gives the same time words');
    ok(!/75,000|Starter plan \(|% of a month/.test(el.basis) && !/Starter plan's monthly/.test(s1.totalWords) && est.lines.every(l => l.basis.length < 240), `the estimate leans on no plan-allowance figure, and every basis fits (${el.basis.length} characters)`);
    const tik = estimate(v(), { ...doc, profile: { ...doc.profile, platforms: ['tiktok'] } });
    ok(!tik.lines.some(l => l.provider === 'YouTube Audio Library music') && tik.lines.some(l => l.provider === 'Music for TikTok' && /^Not priced yet/.test(l.basis)), 'TikTok only: the estimate does not offer YouTube Audio Library music');
    const longWhy = 'Edited scene 6 (14 words, 3 → 6 seconds); Source for a claim: a long article title that goes on and on';
    const costLines = ['script', 'visuals', 'narration', 'assembly'].flatMap(st => costsFor({ ...takes[0], version: 12, stages: { [st]: { version: 3, reason: longWhy } } }, st));
    const allLines = [...est.lines, ...other.lines, ...tik.lines, ...estimate({ id: 'vid_y', seed: '' }, { ...doc, profile: { ...doc.profile, lengthSec: 180 } }).lines, ...costLines];
    ok(allLines.every(l => l.basis.length <= 240 && /[.)]$/.test(l.basis)), `no cost line is cut off by the 240-character limit (${allLines.filter(l => !/[.)]$/.test(l.basis)).map(l => l.basis.slice(-30)).join(' | ') || 'all end in a full stop'})`);
    ok(seed.takes.every(t => !/#shorts/i.test(t.description)), 'no #shorts in the descriptions (the same text goes to TikTok)');
    ok(seed.takes.every(t => t.scenes.every(s => s.dur === Math.max(3, Math.min(120, Math.round(words(s.text).length / 2.5))))), 'every scene is timed by the rule Studio uses to re-time edited words, so an unchanged scene is never re-timed');

    // the checks
    const chk = takes.map(t => runChecks(t, doc));
    /* R27: the title and cover note says only the lengths passed for a line you wrote, and that only the length was checked: it
     * never says "its main words all come up in the script" for your words */
    const covNote = (fs) => fs.filter(f => f.check === 'title' && f.severity === SEVERITY.INFO && /^(Title|Cover|Title and cover):/.test(f.message));
    const lenOnly = (fs, names) => { const n = covNote(fs); return n.length === 1 && n[0].message.includes(`Only the length of ${names} is checked here: `) && n[0].message.endsWith('you wrote, and Tubeline does not check facts you write.')
      && (!names.includes('the title') || !/main words/.test(n[0].message)) && n[0].message.length <= 300; };
    ok(chk.every(f => f.every(x => x.severity && x.message && x.fix && x.check && 'at' in x && x.message.length <= 300)), 'every finding has severity, message (≤ 300 characters), fix and time');
    ok(chk.every(f => new Set(f.map(x => x.id)).size === f.length), 'finding ids are unique within a take');
    ok(chk.every(f => f.some(x => x.check === 'audio' && x.message === 'Audio balance: not checked in the demo (no music track).') && f.some(x => x.check === 'voice' && /browser voice, not ElevenLabs, so its quality is not representative/.test(x.message))), 'checks say what the demo cannot check (audio, voice)');
    ok(chk.every(f => f.some(x => x.check === 'tiktok_length' && x.severity === SEVERITY.INFO && x.message === 'TikTok length: not checked. TikTok\'s limit for your account is read from TikTok once it is really connected (demo connection).')), 'TikTok length is said to be not checked (demo connection)');
    ok(chk.every(f => f.filter(x => x.check === 'loop').length === 1 && f.find(x => x.check === 'loop').severity === SEVERITY.INFO), 'loop-friendliness is info only');
    const seedBlocks = chk.flatMap((f, i) => f.filter(x => x.severity === SEVERITY.BLOCK).map(x => takes[i].label + ': ' + x.message.slice(0, 80)));
    ok(!seedBlocks.length, 'the example takes as written have nothing that needs the owner' + (seedBlocks.length ? ' (' + seedBlocks.slice(0, 3).join(' | ') + ')' : ''));
    const seedWarn = chk.flatMap((f, i) => f.filter(x => x.severity !== SEVERITY.INFO && ['caption_safe', 'caption_speed', 'hook', 'thumbnail', 'title', 'length'].includes(x.check)).map(x => takes[i].label + ': ' + x.message.slice(0, 90)));
    ok(!seedWarn.length, 'example takes: hook, caption speed, caption safe area, cover and title all fine' + (seedWarn.length ? ' (' + seedWarn.slice(0, 3).join(' | ') + ')' : ''));
    const label = answerWords(doc.profile), lenF = chk.map(f => f.find(x => x.check === 'length'));
    ok(takes.every((t, i) => lenF[i]?.severity === SEVERITY.INFO && lenF[i].message.includes(`“${label}”`) && lenF[i].message.startsWith(`Length: ${takeSeconds(t)} seconds, ${takeSeconds(t) - 45} seconds over`) && /Fine from 41 to 49 seconds \(within 10%\)/.test(lenF[i].message) && /under 3:00, the most a YouTube Short can be/.test(lenF[i].message)),
      `every example take fits your answer “${label}” within 10%, and the note says by how much (${takes.map((t, i) => t.label + ' ' + takeSeconds(t) + 's:' + (lenF[i]?.severity || '-')).join(', ')})`);
    const atLen = (sec, prof = doc.profile) => { const t = { ...takes[0], scenes: [{ ...takes[0].scenes[0], dur: sec - 3 }, ...takes[0].scenes.slice(0, 1).map(s => ({ ...s, id: 'x', dur: 3 }))] }; return lengthCheck(t, { ...doc, profile: prof }); };
    /* R25: more than a third over or under needs you (1:02 and 1:07 against 45 seconds were only a look) */
    const rr = lengthRange(doc.profile);
    ok(atLen(49).severity === SEVERITY.INFO && atLen(50).severity === SEVERITY.WARN && /5 seconds over your length answer/.test(atLen(50).message) && atLen(60).severity === SEVERITY.WARN
      && atLen(61).severity === SEVERITY.BLOCK && /16 seconds over your length answer, “.+”: more than a third longer \(36% over\)\./.test(atLen(61).message)
      && atLen(62).severity === SEVERITY.BLOCK && atLen(67).severity === SEVERITY.BLOCK && atLen(68).severity === SEVERITY.BLOCK && /more than half as long again/.test(atLen(68).message)
      && atLen(40).severity === SEVERITY.WARN && atLen(30).severity === SEVERITY.WARN && atLen(29).severity === SEVERITY.BLOCK && /more than a third shorter \(36% under\)/.test(atLen(29).message)
      && atLen(22).severity === SEVERITY.BLOCK && /less than half of it/.test(atLen(22).message) && atLen(14).severity === SEVERITY.BLOCK && atLen(48, { ...doc.profile, lengthSec: 30 }).severity === SEVERITY.BLOCK
      && rr.needHi === 60 && rr.needLo === 30 && rr.blockHi === 67.5 && rr.blockLo === 22.5 && rr.needOverWords === 'more than a third longer than your answer',
      `length: within 10% a note, further a look, more than a third longer or shorter (or under 15 seconds) needs you (${atLen(61).message})`);
    const stretch = (t, to) => ({ ...t, scenes: t.scenes.map(s => ({ ...s, dur: Math.ceil(s.dur * to / takeSeconds(t)) })) });
    const long = stretch(takes[0], 200), lf = runChecks(long, doc);
    ok(lf.some(x => x.check === 'length_limit' && x.severity === SEVERITY.BLOCK && /longer than 3:00, the most a YouTube Short can be/.test(x.message)) && lf.some(x => x.check === 'length' && x.severity === SEVERITY.BLOCK), 'over 3 minutes with YouTube: blocked by the Shorts limit, and against your answer');
    const tikOnly = { ...doc, profile: { ...doc.profile, platforms: ['tiktok'] } }, tf = runChecks(long, tikOnly);
    ok(!tf.some(x => x.check === 'length_limit') && tf.some(x => x.check === 'tiktok_length' && x.severity === SEVERITY.INFO), 'TikTok only: no YouTube limit, and TikTok\'s limit is not checked (said so)');
    const ytOnly = { ...doc, profile: { ...doc.profile, platforms: ['youtube'] } };
    ok(!runChecks(takes[0], ytOnly).some(x => x.check === 'tiktok_length'), 'YouTube only: no TikTok note');
    const upTo = { ...doc, profile: { ...doc.profile, lengthSec: 180 } };
    const tiny = { ...takes[0], scenes: takes[0].scenes.slice(0, 2).map(s => ({ ...s, dur: 5 })) };
    ok(runChecks(takes[0], upTo).some(x => x.check === 'length' && x.severity === SEVERITY.INFO && /inside your length answer/.test(x.message)) && runChecks(tiny, upTo).some(x => x.check === 'length' && x.severity === SEVERITY.BLOCK && /under 15 seconds/.test(x.message)), '"Up to 3 minutes" is a ceiling: any length from 15 seconds fits');
    const s0 = takes[0].scenes[0];
    const slow = runChecks({ ...takes[0], scenes: [{ ...s0, dur: 6, text: 'The Moon is a big rock that goes around us.' }, ...takes[0].scenes.slice(1)] }, doc);
    const asks = runChecks({ ...takes[0], scenes: [{ ...s0, dur: 6, text: 'What if the Moon was gone by morning?' }, ...takes[0].scenes.slice(1)] }, doc);
    ok(slow.some(x => x.check === 'hook' && x.severity === SEVERITY.WARN && x.at === 0 && /^Hook: scene 1 runs 6 seconds and has 10 words, with no question\. Studio's hook rule/.test(x.message)) && asks.filter(x => x.check === 'hook').length === 1 && asks.find(x => x.check === 'hook').severity === SEVERITY.INFO, 'hook: a 6-second opening without a question is flagged; one that opens with a question passes, with a note');
    /* R25: the hook says what scene 1 really does in its first seconds: a 6-word question then 45 more words is not "a question of
     * 51 words", and a 20-second opener is a look even when it starts with a question; a question at the end is named as such */
    const q51 = 'What if the Moon disappeared tonight? ' + Array.from({ length: 45 }, (_, i) => ['the', 'tides', 'would', 'shrink', 'and', 'nights', 'turn', 'dark'][i % 8]).join(' ') + '.';
    const hq = hookCheck({ ...takes[0], scenes: [{ ...s0, dur: 20, text: q51 }, ...takes[0].scenes.slice(1)] });
    const hEnd = hookCheck({ ...takes[0], scenes: [{ ...s0, dur: 18, text: q51.replace('What if the Moon disappeared tonight? ', '').replace(/\.$/, '. What if the Moon disappeared tonight?') }, ...takes[0].scenes.slice(1)] });
    ok(hq?.severity === SEVERITY.WARN && /^Hook: scene 1 runs 20 seconds: a 6-word question \(“What if the Moon disappeared tonight\?”\), said by about 2\.4 seconds, then 45 more words before the first cut\. Studio's hook rule: /.test(hq.message) && !/question of 51/.test(hq.message)
      && hq.short === 'is “Look at this”: scene 1 runs 20 seconds before the first cut' && hEnd?.severity === SEVERITY.WARN && /has 45 words before its question \(“What if the Moon disappeared tonight\?”\), which starts about 15\.9 seconds in/.test(hEnd.message) && !/no question/.test(hEnd.message)
      && [hq, hEnd].every(h => h.message.length <= 300),
      `the hook says what scene 1 really does: a long opener is a look, and the question is measured as said (${hq?.message} | ${hEnd?.message})`);
    /* R51: a question first, then the disclosure in the same scene: it opens with a question, by the same judge Live uses */
    const qDisc = 'What if the Moon disappeared tonight? Try it with a plasma ball. I earn a commission if you buy through my link.';
    const hDisc = hookCheck({ ...takes[0], scenes: [{ ...s0, dur: 8, text: qDisc }, ...takes[0].scenes.slice(1)] }), hStat = hookCheck({ ...takes[0], scenes: [{ ...s0, dur: 8, text: 'The Moon is leaving us. Why?' }, ...takes[0].scenes.slice(1)] });
    ok(/a 6-word question/.test(hDisc?.message || '') && openingKind(qDisc) === 'question' && /has 5 words before its question/.test(hStat?.message || '') && openingKind('The Moon is leaving us. Why?') === 'statement',
      `R51 the hook check and Live's opening-line judge (contracts.js openingKind) agree (${hDisc?.message.slice(0, 80)} | ${hStat?.message.slice(0, 80)})`);
    const hooks = chk.map(f => f.filter(x => x.check === 'hook'));
    ok(hooks.every(h => h.length === 1 && h[0].severity === SEVERITY.INFO && /^Hook: passes\. The first caption shows at 0\.0 seconds, and scene 1 runs 3 seconds and (opens with a \d+-word question \(“[^”]+”\)|has \d+ words)\. Whether it grabs a viewer is yours to judge: watch the start\.$/.test(h[0].message) && h[0].message.length <= 300
      && h[0].fix === `Nothing to do. Studio's hook rule: ${HOOK_RULE}.` && HOOK_RULE === 'the first caption by half a second, and scene 1 at most 3 seconds, or 6 if it opens with a question of 8 words or fewer'),
      `each hook passes with what was measured and the rule (${hooks.map(h => h[0]?.message.slice(0, 90)).join(' | ')})`);
    const passNotes = ['caption_speed', 'visual_repeat', 'sources', 'title', 'pronunciation'].map(k => chk.every(f => f.some(x => x.check === k && x.severity === SEVERITY.INFO) || (k === 'pronunciation' && f.some(x => x.check === k && x.severity === SEVERITY.WARN))));
    ok(passNotes.every(Boolean) && chk.every(f => /^Captions: every scene is at or under 4 words a second \(the fastest is scene \d+, at \d\.\d words a second\), and all \d+ captions fit the safe area/.test(f.find(x => x.check === 'caption_speed').message)),
      `what passed says what was measured: captions, pictures, sources, title and cover, hard words (${passNotes.join(',')})`);
    const fast = runChecks({ ...takes[0], scenes: takes[0].scenes.map((s, i) => i !== 1 ? s : { ...s, dur: 5, text: 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five words in a rush.' }) }, doc).find(x => x.check === 'caption_speed');
    ok(fast && fast.severity === SEVERITY.WARN, 'captions faster than 4 words a second: a look, not a block');
    const wide = runChecks({ ...takes[0], scenes: takes[0].scenes.map((s, i) => i !== 1 ? s : { ...s, text: s.text + ' Pneumonoultramicroscopicsilicovolcanoconiosis-like.' }) }, doc).find(x => x.check === 'caption_safe');
    ok(wide && wide.severity === SEVERITY.WARN && /safe area/.test(wide.message), 'a caption line wider than the safe area is found, as the player draws it');
    const cov5 = runChecks({ ...takes[0], thumbnail: { ...takes[0].thumbnail, text: 'This cover has five words' } }, doc), covL = runChecks({ ...takes[0], thumbnail: { ...takes[0].thumbnail, text: 'Moon: extraordinarily gone' } }, doc);
    ok(cov5.some(x => x.check === 'thumbnail' && /5 words/.test(x.message)) && covL.some(x => x.check === 'thumbnail' && /letters/.test(x.message)), 'cover text: more than 4 words, or a very long word, is flagged');
    ok(chk.every(f => !f.some(x => (x.check === 'title' || x.check === 'thumbnail') && x.severity !== SEVERITY.INFO)), 'every seed title and cover fits its script');
    const loose = chk.flatMap((f, i) => f.filter(x => ['number_no_claim', 'claim_not_said', 'picture_mismatch'].includes(x.check)).map(x => takes[i].label + ': ' + x.message.slice(0, 90)));
    ok(!loose.length, 'every number in the seed scenes, in figures or words, is in a linked claim, and every picture label matches its words' + (loose.length ? ' (' + loose.slice(0, 4).join(' | ') + ')' : ''));
    const sn = (t) => spokenNumbers(t).map(x => x.n);
    ok(sn('about four point five centimetres a year')[0] === 4.5 && sn('in six hundred million years')[0] === 6e8 && sn('in nineteen ninety-three')[0] === 1993 && sn('three hundred and eighty-four thousand km')[0] === 384000
      && sn('a hundred and thirty million')[0] === 1.3e8 && sn('one point four billion years')[0] === 1.4e9 && sn('384,400 km and 90%').join() === '384400,90' && sn('forty or fifty').join() === '40,50' && !sn('two bulges, one great wave').length,
      'numbers are read in figures and in words (4.5, 600 million, 1993, 384,000, 130 million, 1.4 billion)');
    ok(sentences('It drifts about 4.5 cm a year. Then it stops.')[0] === 'It drifts about 4.5 cm a year.', 'a decimal point does not end a sentence');
    const edited = { ...takes[0], scenes: takes[0].scenes.map((s, i) => i ? s : { ...s, text: s.text + ' It weighs 99 trillion tonnes.' }) };
    ok(runChecks(edited, doc).some(x => x.check === 'number_no_claim' && x.severity === SEVERITY.BLOCK && x.message.includes('99')), 'an edit that adds an unsourced number is a blocking final check (reachable through an edit)');
    const fc1 = factCheck(edited, seed.takes[0]);
    ok(fc1.found.length === 1 && fc1.claims.filter(c => c.id.startsWith(FC)).length === 1 && fc1.links[edited.scenes[0].id].some(id => id.startsWith(FC)), 'the fact check adds the unbacked sentence as a claim without a source, linked to its scene');
    /* R53: adding only the spoken disclosure (a money line) to a checked scene is not a change to what was checked; a fact added
     * with it still is */
    { const ci = seed.takes[0].scenes.findIndex(s => (s.claimIds || []).length), sc0 = seed.takes[0].scenes[ci];
      const withLine = (extra) => ({ ...seed.takes[0], scenes: seed.takes[0].scenes.map((s, i) => i === ci ? { ...s, text: extra + ' ' + s.text } : s) });
      const fd = factCheck(withLine('I earn a commission if you buy the moon lamp.'), seed.takes[0]), ff = factCheck(withLine('The Moon weighs a lot more than you think.'), seed.takes[0]);
      ok(ci >= 0 && !fd.rechecked.length && (sc0.claimIds || []).every(id => fd.links[sc0.id].includes(id)) && ff.rechecked.length === 1,
        `R53: a disclosure line added to a checked scene keeps its sources and needs no re-check; other new words still do (${fd.rechecked.length}, ${ff.rechecked.length})`); }
    const off = runChecks({ ...takes[1], title: '10 facts about the space station in 13 minutes' }, doc);
    const offB = off.filter(x => x.check === 'title' && x.severity === SEVERITY.BLOCK);
    /* R24: the length and the count a line says are measured against the take (one finding). R26: and the line is yours, which
     * Tubeline does not check (one Needs you); no separate "does not match" verdict */
    ok(offB.some(x => /^The title you wrote says “13 minutes” and “10 facts”, but this take runs \d+ seconds and has \d+ scenes/.test(x.message)) && offB.some(x => x.message === `The title: “10 facts about the space station in 13 minutes”. ${OWN_LINE}`)
      && offB.length === 2 && !off.some(x => /does not match/.test(x.message)),
      `a title about something else, with a wrong length and count, needs the owner: one length finding and one line of yours (${offB.map(x => x.message.slice(0, 90)).join(' | ')})`);
    ok(chk.every(f => f.some(x => x.check === 'originality' && /^Title: not compared yet\./.test(x.message))), 'originality with nothing to compare says "not compared yet"');
    /* R39: a title word for word the same as one already used is said as that (Publishing says "word for word" about it), and is
     * still read back as Studio's own finding on that title (“…” then who, in brackets); a near one still "shares most" */
    { const T0 = takes[0].title, others = [{ title: 'Some other channel', demo: true, uploads: [{ title: T0.split(' ').reverse().join(' ') }, { title: T0.toUpperCase() }] }];
      const twin = runChecks(takes[0], { ...doc, research: { ...doc.research, channels: others } }).find(x => x.check === 'originality');
      const near = runChecks(takes[0], { ...doc, research: { ...doc.research, channels: [{ ...others[0], uploads: [others[0].uploads[0]] }] } }).find(x => x.check === 'originality');
      ok(twin?.severity === SEVERITY.BLOCK && twin.message === `The title “${T0}” is word for word the title of a video on another channel in Research: “${T0.toUpperCase()}” (Some other channel, demo data).` && !/shares most/.test(twin.message)
        && (!near || near.severity === SEVERITY.INFO || /^The title shares most of its words with “/.test(near.message)) && twin.fix === TITLES.SAME_FIX,
        `R39: an identical title is "word for word" in Studio's own check, a near one "shares most of its words" (${twin?.message} | ${near?.message})`); }

    // run the whole engine on a fake clock, with a reload half-way
    api.ACTIONS.startProduction('vid_chk', takes);
    const m = { start: new Map() }; let now = 0, failedSeen = false, reloaded = false;
    const allDone = () => v().variants.every(t => STAGES.every(s => t.stages[s].status === JOB.DONE));
    for (let i = 0; i < 2000 && !allDone(); i++) {
      now += TICK_MS; tickWith(api, now, m);
      const c = v().variants.find(t => t.label === 'C');
      if (c?.stages.visuals.status === JOB.FAILED) { failedSeen = c.stages.visuals.error.startsWith(FAIL_PREFIX); api.ACTIONS.retryStage('vid_chk', c.id, 'visuals'); }
      if (!reloaded && now === 12000) { m.start = new Map(); reloaded = true; }   // a reload half-way: running stages start their timers again
    }
    ok(allDone(), 'all three takes finish');
    ok(run.readyAt.A < run.readyAt.B && run.readyAt.B < run.readyAt.C, `Take A ready first, then B, then C (${run.readyAt.A}s, ${run.readyAt.B}s, ${run.readyAt.C}s)`);
    ok(run.seconds >= 60 && run.seconds <= 75, `whole run 60 to 75 seconds (${run.seconds}s)`);
    ok(failedSeen, 'Take C pictures fail once with the labelled simulated failure, and Retry finishes them');
    ok(v().variants.filter(t => t.label !== 'C').every(t => !t.log.some(l => l.kind === 'error')), 'no other stage fails');
    ok(v().variants.every(t => STAGES.every(s => t.stages[s].attempts === (t.label === 'C' && s === 'visuals' ? 2 : 1))), 'attempts: 1 everywhere, 2 only for the retried stage');
    ok(reloaded && v().variants.some(t => t.log.some(l => l.message.startsWith('Started again after the page was reloaded'))), 'a reload mid-way resumes the running stage');
    const upToDate = () => v().variants.every(t => STAGES.every(s => t.stages[s].version === t.version && t.stages[s].inputHash === hashFor(t, s)));
    ok(upToDate(), 'every stage is stamped with its take version and input hash');
    ok(v().variants.every(t => t.costs.filter(c => !c.estimate).reduce((n, c) => n + c.amount, 0) === 0 && t.costs.some(c => c.estimate && c.amount > 0)), 'actual charges $0.00; estimates shown');
    ok(v().variants.every(t => t.findings.length && t.findings.every(f => f.version === t.version)), 'final checks written for each take');
    ok(v().variants.every(t => takeStatusWords(t, v()) === (openLooks(t).length ? `ready, ${openLooks(t).length} to look at` : 'ready')), `status words: every take ready, with what is still to look at (${v().variants.map(t => t.label + ': ' + takeStatusWords(t, v())).join(' | ')})`);

    // R18: findings name what actually changed in the words (the picture, the description, the title)
    const s2w = seed.takes[0].scenes[1].text, at2 = iso();
    const edit2 = (text) => ({ ...takes[0], version: 2, history: [...takes[0].history, { version: 2, at: at2, what: 'Edited scene 2', actor: 'owner' }], scenes: takes[0].scenes.map((x, i) => i === 1 ? { ...x, text } : x) });
    const e2 = edit2(s2w.replace('for one point three seconds', 'for two seconds')), two = runChecks(e2, doc), pmT = two.find(f => f.check === 'picture_mismatch'), stT = two.find(f => f.check === 'meta_stale');
    ok(pmT?.severity === SEVERITY.WARN && /^Scene 2: “one point three seconds” became “two seconds”\. /.test(pmT.message) && /None of what you changed is written on it \(it says “First second”, which your words still say\)/.test(pmT.message) && !/still shows/.test(pmT.message),
      `1.3 s made two seconds: the picture finding names that change, does not say the picture shows it, and is a look, not a block (R23) (${pmT?.message})`);
    /* R24: the title, description and cover text were written for version 1: ONE check needs you to read them again, the
     * same for all three, with "Keep them" and "Change it", and no per-field verdict beside it */
    ok(stT?.severity === SEVERITY.BLOCK && stT.message === "Written for version 1: the title, description and cover text. The video changed since: scene 2's words (version 2). Read the title, description and cover text again."
      && stT.fix === STALE_FIX && stT.at === null && !two.some(f => ['title', 'description', 'thumbnail'].includes(f.check) && f.severity !== SEVERITY.INFO) && !two.some(f => /written before/.test(f.message))
      && findingKind(stT, e2, v()) === 'meta_stale' && findingActions(stT, e2, v()).map(x => x.label).join() === 'Keep them,Change it' && /^Kept: you read the title, description and cover text again for version 2, and they still fit\.$/.test(findingActions(stT, e2, v())[0].resolution),
      `R24: new words in scene 2 after the title, description and cover text were written: one check needs you to read them again (${stT?.message})`);
    const bang = runChecks(edit2(s2w.replace('no bang', 'a loud bang')), doc), stB = bang.find(f => f.check === 'meta_stale'), pmB = bang.find(f => f.check === 'picture_mismatch');
    ok(stB?.severity === SEVERITY.BLOCK && / The description still says “No bang”, which you took out of scene 2; no scene says it now\. Read the title, description and cover text again\.$/.test(stB.message) && pmB?.message === 'Scene 2\'s picture still shows “no bang”, but its words now say “a loud bang”. It was drawn for the old words, and the demo cannot redraw it.' && pmB?.severity === SEVERITY.BLOCK,
      `"no bang" made "a loud bang": the check on the title, description and cover text names the line that still says it, and the label shown on the picture needs you (${stB?.message.slice(0, 260)} | ${pmB?.message})`);
    // R26: a title you write is not judged by matching its words with the script: it is yours, and no note calls it fine
    const mk = runChecks({ ...takes[2], title: 'Make the Moon Vanish at Home' }, doc), mkF = mk.filter(f => f.check === 'title' && f.severity !== SEVERITY.INFO);
    ok(mkF.length === 1 && mkF[0].message === `The title: “Make the Moon Vanish at Home”. ${OWN_LINE}` && lenOnly(mk, 'the title') && covNote(mk)[0].message.startsWith('Title and cover: the title has 28 of 100 characters; the cover text “Ball, lamp, no Moon” has 4 words'),
      `“Make the Moon Vanish at Home” on Take C is a line you wrote: one Needs you, and the title and cover note says only that its length passed (${mkF.map(f => f.message).join(' | ')} | ${covNote(mk)[0]?.message})`);
    const ss = runChecks({ ...takes[2], title: 'Space Station at Home with a Ball' }, doc).find(f => f.check === 'title' && f.severity === SEVERITY.BLOCK);
    ok(ss?.message === `The title: “Space Station at Home with a Ball”. ${OWN_LINE}`, `an off-topic title is a line you wrote, which needs you like any other (${ss?.message})`);
    // R18: the hard-words note never says there are no names when the script says one
    const hwC = chk[2].find(x => x.check === 'pronunciation' && x.severity === SEVERITY.INFO), hwA = chk[0].find(x => x.check === 'pronunciation' && x.severity === SEVERITY.INFO);
    ok(/“Christmas Island”/.test(hwC?.message || '') && !/No name/.test(hwC?.message || '') && /“Moon”/.test(hwA?.message || '') && !/Christmas/.test(hwA?.message || ''), `the hard-words note lists the capitalised words it passed over (${hwC?.message})`);
    ok(chk.every(f => f.every(x => x.message.length <= 300)), 'every R18 finding fits 300 characters');
    // R18: the pronunciation example comes from the take's own script; the hook rule has one wording
    const exs = takes.map(t => sayExample(t, v()));
    ok(exs.every((e, i) => e.word && takes[i].scenes.some(x => x.text.includes(e.word))) && exs[0].word !== 'Laskar', `each take's pronunciation example is said in its own script (${exs.map(e => e.word).join(', ')})`);
    ok(checkedWords(doc).checked[0] === `the hook (${HOOK_RULE})` && hooks.every(h => (h[0].message + ' ' + h[0].fix).includes(HOOK_RULE)), 'the hook rule is worded the same in the finding and in the list of what was checked');
    // R19: a narration speed other than normal is a final check ("Look at this"), so the counts include it
    const atRate = (r) => runChecks({ ...takes[1], voice: { ...takes[1].voice, rate: r } }, doc).filter(x => x.check === 'narration_speed');
    const r125 = atRate(1.25), r75 = atRate(0.75), lenB = takeSeconds(takes[1]);
    ok(!chk.some(f => f.some(x => x.check === 'narration_speed')) && r125.length === 1 && r125[0].severity === SEVERITY.WARN && r125[0].at === 0
      && r125[0].message.includes(`about ${mmss(lenB / 1.25)} of speech in the ${mmss(lenB)} cut`) && /cannot hear the voice/.test(r125[0].message) && !/plays shorter/.test(r125[0].message + r125[0].fix)
      && r125[0].fix.includes(`runs the planned ${mmss(lenB)}. The length check uses the planned ${mmss(lenB)}.`) && r75[0]?.severity === SEVERITY.WARN && /too long in all/.test(r75[0].message)
      && r75[0].fix.includes(`The length check uses the longer one, about ${mmss(lenB / 0.75)}.`)
      && [...r125, ...r75].every(x => x.message.length <= 300 && x.fix.length <= 300),
      `narration at 1.25x and 0.75x: one "Look at this" each, with the estimate, and the planned length kept (${r125[0]?.message} | ${r125[0]?.fix})`);
    ok(checkedWords(doc).checked.some(x => /narration speed/.test(x)), 'the list of what the final checks look at names the narration speed');
    // R24: the length check measures the longer of the planned cut and the narration estimate, and never calls a slow voice fine
    const e8 = Math.round(lenB / 0.8), slowL = lengthCheck({ ...takes[1], voice: { ...takes[1].voice, rate: 0.8 } }, doc), fastL = lengthCheck({ ...takes[1], voice: { ...takes[1].voice, rate: 1.25 } }, doc);
    /* R25: 61 seconds is more than a third over 45: needs you (it was a look while the line was at half) */
    ok(slowL?.severity === SEVERITY.BLOCK && slowL.message.startsWith(`Length: ${secWords(e8)}, ${e8 - 45} seconds over your length answer`) && /: more than a third longer \(36% over\)\./.test(slowL.message)
      && (slowL.message.includes(`That is the narration estimate, a Tubeline estimate: at 0.8× the voice runs past the planned cut of ${lenB} seconds.`) || slowL.message.includes(`Narration estimate at 0.8× (Tubeline estimate); the planned cut is ${lenB} seconds.`))
      && !/Fine/.test(slowL.message) && /Your answer allows from 41 to 49 seconds \(10% either way\)\./.test(slowL.message) && slowL.message.length <= 300 && lengthFacts(slowL.message)?.secs === e8
      && fastL?.severity === SEVERITY.INFO && fastL.message.startsWith(`Length: ${lenB} seconds`) && effSeconds({ ...takes[1], voice: { rate: 0.8 } }) === lenB / 0.8,
      `the length is the longer of the cut and the narration estimate: at 0.8× ${e8} seconds is not called fine (${slowL?.message})`);
    const long64 = { ...takes[0], voice: { ...takes[0].voice, rate: 0.8 }, scenes: takes[0].scenes.map((x, i) => i ? x : { ...x, dur: x.dur + 15 }) }, l80 = lengthCheck(long64, doc);
    ok(l80?.severity === SEVERITY.BLOCK && l80.message.length <= 300 && !/…$/.test(l80.message) && /Narration estimate at 0\.8×|That is the narration estimate/.test(l80.message) && lengthFacts(l80.message)?.secs === Math.round(takeSeconds(long64) / 0.8)
      && videoLengths('A thought experiment in about a minute: the Moon vanishes tonight.')[0]?.said === 'about a minute' && videoLengths('Explained in under 60 seconds')[0]?.said === 'under 60 seconds',
      `a long length message with the narration estimate fits whole, and length words are quoted with the word before them (${l80?.message})`);

    // R20: what you write in the title, description and cover is read like scene words
    const srcOf = (t) => t.description.slice(t.description.search(/\n\s*Sources:/));
    const badLine = 'What if the Moon disappeared? Without it, a day on Earth would shrink to 8 hours and tides would vanish completely.';
    const dA = runChecks({ ...takes[0], description: badLine + srcOf(seed.takes[0]) }, doc), dC = runChecks({ ...takes[2], description: badLine + srcOf(seed.takes[2]) }, doc);
    /* R26: the line is yours, so it needs you on any take, in one finding, whatever it says. R27: the question before it is yours on
     * Take A too (Take A's description never had it), so it needs you the same way; on Take C it is the example's own line */
    const line8a = 'Without it, a day on Earth would shrink to 8 hours and tides would vanish completely.', own8 = (fs) => fs.filter(x => x.check === 'description' && x.severity === SEVERITY.BLOCK);
    ok([dA, dC].every(fs => own8(fs).some(x => x.message === `The description: ${qSen(line8a, 200)} ${OWN_LINE}`) && fs.every(x => x.message.length <= 300 && x.fix.length <= 300))
      && own8(dA).length === 2 && own8(dA).some(x => x.message === `The description: “What if the Moon disappeared?” ${OWN_LINE}`) && own8(dC).length === 1 && !dA.some(x => /claims nothing/.test(x.message)),
      `a description line you write (an 8-hour day, tides that vanish) needs you on Take A and Take C; the question before it needs you on Take A, where you wrote it, and is Take C's own line (${own8(dA).map(x => x.message).join(' | ')})`);
    const tA = runChecks({ ...takes[0], title: 'Without the Moon, Earth Loses Its Seasons' }, doc), seas = tA.filter(x => x.check === 'title' && x.severity === SEVERITY.BLOCK);
    ok(seas.length === 1 && seas[0].message === `The title: “Without the Moon, Earth Loses Its Seasons”. ${OWN_LINE}` && lenOnly(tA, 'the title'),
      `a title you write needs you, and no note calls it fine: the note says only its length passed (${seas.map(x => x.message).join(' | ')} | ${covNote(tA)[0]?.message})`);
    /* R27: no exception for a question: a question title in the take's own words ("vanish" and "tonight" are said in scene 9) needs
     * you like any line you write */
    const qTitle = runChecks({ ...takes[0], title: 'What If the Moon Vanished Tonight?' }, doc), qTF = qTitle.filter(x => x.check === 'title' && x.severity === SEVERITY.BLOCK);
    ok(qTF.length === 1 && qTF[0].message === `The title: “What If the Moon Vanished Tonight?” ${OWN_LINE}` && !qTitle.some(x => /claims nothing/.test(x.message)) && lenOnly(qTitle, 'the title'),
      `R27: a question title in the take's own words needs you, as every line you write (${qTF.map(x => x.message).join(' | ')})`);
    const r15 = lengthCheck(takes[0], { ...doc, profile: { ...doc.profile, lengthSec: 15 } });
    ok(r15?.severity === SEVERITY.BLOCK && /34 seconds over your length answer, “.+”: about 3\.3 times as long \(227% over\)\./.test(r15.message), `the length finding gives the real ratio (${r15?.message})`);
    /* R28: at 15 seconds the range cannot go below the minimum, so it never says "3 seconds either way" (that would be 12 to 18) */
    const p15 = { ...doc, profile: { ...doc.profile, lengthSec: 15 } }, at16 = lengthCheck({ ...takes[0], scenes: [{ ...takes[0].scenes[0], dur: 16 }] }, p15);
    const r30 = lengthRange({ lengthSec: 30 }), r45 = lengthRange({ lengthSec: 45 });
    ok(r15.message.includes('Your answer allows from 15 to 18 seconds (up to 3 seconds over, and never under 15 seconds, the shortest length setup offers).') && !/either way/.test(r15.message) && r15.message.length <= 300
      && at16?.severity === SEVERITY.INFO && at16.message.endsWith('Fine from 15 to 18 seconds (up to 3 seconds over, and never under 15 seconds, the shortest length setup offers). It is under 3:00, the most a YouTube Short can be.') && at16.message.length <= 300
      && r30.spreadWords === '10% either way' && r30.withinWords === 'within 10%' && r45.spreadWords === '10% either way' && !r45.floored && lengthRange({ lengthSec: 15 }).floored,
      `R28: a 15-second answer: the range stops at 15 and says why (${r15.message.slice(r15.message.indexOf('Your answer'))} | ${at16?.message})`);
    ok(chk.every(f => !f.some(x => x.check === 'description' && x.severity !== SEVERITY.INFO)) && chk.every(f => /The description's Sources list names every source the claims use, and no other\./.test(f.find(x => x.check === 'sources')?.message || ''))
      && takes.every(t => !metaReview(t, seed.takes.find(x => x.label === t.label)).length),
      'the example takes: each description lists exactly the sources its claims use, and nothing in a title, description or cover counts as written by you');
    ok(checkedWords(doc).checked.some(x => /title, description and cover text/.test(x)) && checkedWords(doc).notChecked.some(x => /^what the words mean/.test(x)) && checkedWords(doc).notChecked.includes('whether the hook grabs a viewer')
      && !styleTags(takes[1], v()).includes('Story') && styleTags(takes[1], v()).includes('Myth check'), 'what the checks look at names the title, description and cover; Take B is not tagged a story');
    ok(/^Earlier work, summed up in this abstract, found the Moon keeps Earth's tilt within a narrow range, 22\.1 to 24\.5 degrees\. This study found/.test(seed.takes[0].claims.find(c => c.id === 'a-c10')?.text || '')
      && seed.takes[1].claims.find(c => c.id === 'b-c5')?.text === seed.takes[0].claims.find(c => c.id === 'a-c10')?.text, "claims a-c10 and b-c5 say which finding is the earlier work and which is the abstract's own");

    // owner change 1: a claim's source. Only facts and final checks run again; assembly catches up without re-making
    const a = () => v().variants[0], runs = (t, s) => t.log.filter(l => l.stage === s && /^Started/.test(l.message)).length;
    const settle = () => { for (let i = 0; i < 400 && (i < 2 || !STAGES.every(s => a().stages[s].status === JOB.DONE && a().stages[s].version === a().version)); i++) { now += TICK_MS; tickWith(api, now, m); } };
    const b4 = Object.fromEntries(STAGES.map(s => [s, runs(a(), s)]));
    api.ACTIONS.change('vid_chk', a().id, 'claim', (t) => { t.claims[0] = claimRec({ ...t.claims[0], source: { ...t.claims[0].source, title: (t.claims[0].source.title || 'Source') + ' (checked)' } }); return 'Source for a claim'; }); settle();
    const reran2 = STAGES.filter(s => runs(a(), s) > b4[s]);
    ok(reran2.join() === DEPENDS.claim.join() && a().stages.assembly.version === a().version && a().version === 2 && upToDate(), `a source change re-makes only ${DEPENDS.claim.join(', ')} (re-made: ${reran2.join(', ')}); assembly catches up without re-making`);
    // owner change 2: new words for scene 2. Only DEPENDS.scene runs again; everything made from the old words is flagged
    const before = Object.fromEntries(STAGES.map(s => [s, runs(a(), s)]));
    api.ACTIONS.change('vid_chk', a().id, 'scene', (t) => { t.scenes[1].text += ' Here is one more short line.'; return `Edited scene 2 (20 words, still ${t.scenes[1].dur} seconds)`; }); settle();
    const reran = STAGES.filter(s => runs(a(), s) > before[s]), vA = a().version;
    ok(reran.join() === DEPENDS.scene.join(), `a scene edit re-makes only ${DEPENDS.scene.join(', ')} (re-made: ${reran.join(', ')})`);
    ok(vA === 3 && a().stages.assembly.version === 3 && upToDate(), 'assembly catches up to version 3, other stages too');
    ok(STAGES.every(s => a().stages[s].attempts === 1), 're-making after a change is not counted as a retry');
    const vs2 = versionSteps(a());
    ok(vs2.remade.join() === remakesFor('scene').join() && /picture plan/.test(vs2.keptWhy.visuals) && /^Not rewritten/.test(vs2.keptWhy.metadata) && /new words went straight into the script/.test(vs2.keptWhy.script),
      `Steps after new words: what was made again, and honest reasons for what was kept (${vs2.remade.join(', ')})`);
    const keptLine = a().log.filter(l => l.message.startsWith(`Kept for version ${vA}`)).pop()?.message || '';
    ok(/Title and description \(the demo cannot rewrite them for new words\)/.test(keptLine) && !/did not change/.test(keptLine.split(';')[0]), `the log says why the title and description were kept (${keptLine.slice(0, 120)})`);
    const sc2 = a().scenes[1], rc = a().claims.find(c => needsRecheck(c)), f2 = a().findings;
    ok(!!rc && sc2.claimIds.join() === rc.id && !a().claims.some(c => c.id === 'a-c1') && /How Does Webb See Back in Time/.test(rc.note) && /NASA Science/.test(rc.note), 'the edited scene loses its old source: its words are one claim that needs a re-check, naming the old source');
    ok(f2.some(f => f.check === 'unsourced_claim' && f.claimId === rc?.id && f.severity === SEVERITY.BLOCK && /re-check/.test(f.message)), 'the re-check needs the owner (final checks)');
    const pm2 = f2.find(f => f.check === 'picture_mismatch' && f.sceneId === sc2.id);
    ok(pm2?.severity === SEVERITY.WARN && /^Scene 2: you added “Here is one more short line”\./.test(pm2.message) && /it says “First second”, which your words still say/.test(pm2.message),
      `the picture drawn for the old words, with nothing you took out written on it, is a look, and the finding names what changed (${pm2?.message.slice(0, 160)})`);
    const st2 = f2.find(f => f.check === 'meta_stale');
    ok(st2?.severity === SEVERITY.BLOCK && st2.message === "Written for version 1: the title, description and cover text. The video changed since: scene 2's words (version 3). Read the title, description and cover text again."
      && !f2.some(f => ['title', 'description', 'thumbnail'].includes(f.check) && f.severity !== SEVERITY.INFO),
      `R24: words only added to scene 2 still change the video the title, description and cover text were written for: one check asks you to read them again (${st2?.message})`);
    ok(takeStatusWords(a(), v()) === `ready, 2 checks need you and ${openLooks(a()).length} to look at` && openLooks(a()).length >= 1, `status words (${takeStatusWords(a(), v())})`);
    // the description written again: its check goes, the title's stays
    api.ACTIONS.change('vid_chk', a().id, 'metadata', (t) => { t.description = t.description.replace('No bang', 'Not a bang'); return 'Changed description'; }); settle();
    const dsAgain = a().findings.filter(f => f.check === 'description' && f.severity !== SEVERITY.INFO);
    /* R22: the Sources list still names the page scene 2's old words used; while scene 2 waits for its re-check (which offers that page
     * back), it is not called unused: the sources note says so instead, and the re-check finding names the page with its link */
    const srcNote2 = a().findings.find(f => f.check === 'sources')?.message || '', rc2 = a().findings.find(f => f.check === 'unsourced_claim' && f.sceneId === a().scenes[1].id);
    ok(!dsAgain.length && /The description's Sources list also names “How Does Webb See Back in Time\?”, which scene 2 used before your change: keep it if the re-check adds it back\./.test(srcNote2) && srcNote2.length <= 300
      && /The old words used “How Does Webb See Back in Time\?” \(NASA Science\)|The old words used “How Does Webb See Back in Time\?” from NASA Science, at https:\/\/science\.nasa\.gov\//.test(rc2?.fix || '') && (rc2?.fix || '').length <= 300 && /Or put scene 2's old words back/.test(rc2?.fix || '')
      && a().findings.some(f => f.check === 'unsourced_claim' && fmClaim({ id: f.claimId }) && f.severity === SEVERITY.BLOCK && f.message === `The description: “Not a bang, Earth keeps its orbit and the seasons stay.” ${OWN_LINE}`)
      && /^Written for version 1: the title and cover text\. The video changed since: scene 2's words \(version 3\)\. Read the title and cover text again\.$/.test(a().findings.find(f => f.check === 'meta_stale')?.message || ''),
      `writing the description again takes it out of the check that asks you to read again (R26: your new line needs you, as every line you write); the page scene 2 used waits for its re-check, named with its link, and is not called unused (${srcNote2.slice(0, 200)} | ${rc2?.fix} | ${a().findings.filter(f => ['description', 'title'].includes(f.check)).map(f => f.severity + ' ' + f.check + ': ' + f.message.slice(0, 130)).join(' | ')})`);
    // a change to the cover text only: kept steps say it did not touch them, and the reason says "cover text"
    api.ACTIONS.change('vid_chk', a().id, 'metadata', (t) => { t.thumbnail = { ...t.thumbnail, text: 'No Moon tonight' }; return 'Changed thumbnail'; }); settle();
    const vs3 = versionSteps(a());
    ok(vs3.keptWhy.script === 'Your change did not touch the script.' && !/words/.test(vs3.keptWhy.visuals) && vs3.because.metadata === 'Changed the cover text' && a().stages.metadata.reason === 'Changed the cover text',
      `a cover-only change: no "your change was made to the script", and the reason says cover text (${vs3.keptWhy.script} | ${vs3.because.metadata})`);
    ok(/^Written for version 1: the title\. The video changed since: scene 2's words \(version 3\)\. Read the title again\.$/.test(a().findings.find(f => f.check === 'meta_stale')?.message || ''),
      `R24: with the description and the cover text written again, only the title is left to read again (${a().findings.find(f => f.check === 'meta_stale')?.message})`);
    // R24: the description and the cover text written again as the example script wrote them
    api.ACTIONS.change('vid_chk', a().id, 'metadata', (t) => { t.description = seed.takes[0].description; t.thumbnail = { ...t.thumbnail, text: seed.takes[0].thumbnail.text }; return 'Changed description, cover text'; }); settle();
    // the words of scene 2 put back: its source comes back and nothing made from the old words is flagged
    api.ACTIONS.change('vid_chk', a().id, 'scene', (t) => { t.scenes[1].text = seed.takes[0].scenes[1].text; return `Edited scene 2 (14 words, still ${t.scenes[1].dur} seconds)`; }); settle();
    ok(a().scenes[1].claimIds.join() === seed.takes[0].scenes[1].claimIds.join() && a().claims.some(c => c.id === 'a-c1') && !a().claims.some(c => c.id.startsWith(FC))
      && !a().findings.some(f => f.severity === SEVERITY.BLOCK || f.check === 'picture_mismatch' || (f.check === 'description' && f.severity !== SEVERITY.INFO) || (f.check === 'title' && /scene/.test(f.message))), 'putting the words back restores the source and clears every flag');

    // the honest block: an edit adds an unsourced number; fact check reports it, the final checks block, real fixes clear it
    const w0 = a().scenes[0].text;
    api.ACTIONS.change('vid_chk', a().id, 'scene', (x) => { x.scenes[0].text = w0 + ' It weighs 99 trillion tonnes.'; return 'Edited scene 1'; }); settle();
    const factsLog = a().log.filter(l => l.stage === 'facts').pop()?.message || '';
    ok(/scene 1 \(99 trillion\)/.test(factsLog), `fact check re-reads the edited scene and names the number (${factsLog.slice(0, 140)})`);
    const nb = a().findings.find(f => f.check === 'unsourced_claim' && f.claimId.startsWith(FC) && f.severity === SEVERITY.BLOCK);
    ok(!!nb && a().claims.some(c => c.id.startsWith(FC) && !c.source.url), 'the unsourced number becomes a claim without a source, and the final checks need the owner');
    ok(takeStatusWords(a(), v()) === `ready, 2 checks need you and ${openLooks(a()).length} to look at` && a().findings.some(f => f.check === 'picture_mismatch' && f.sceneId === a().scenes[0].id && f.severity === SEVERITY.WARN) && /scene 1's words/.test(a().findings.find(f => f.check === 'meta_stale')?.message || ''),
      `status words: the number and the title, description and cover text need you; the picture gets a look (${takeStatusWords(a(), v())})`);
    const vs = versionSteps(a());
    ok(vs.remade.join() === remakesFor('scene').join() && vs.kept.join() === STAGES.filter(x => !remakesFor('scene').includes(x)).join(), `Steps after a second edit (${vs.remade.join(', ')})`);
    // fix 1: the owner adds a source. That block clears; the claim and the checks say the owner vouched for it
    api.ACTIONS.change('vid_chk', a().id, 'claim', (x) => { const k = x.claims.findIndex(c => c.id === nb.claimId); x.claims[k] = claimRec({ ...x.claims[k], source: { title: 'A page I found', publisher: 'Someone', url: 'https://example.org/moon' }, status: 'sourced' }); return 'Source for a claim'; }); settle();
    const mine = a().claims.find(c => c.id === nb.claimId);
    ok(!a().findings.some(f => f.check === 'unsourced_claim' && f.severity === SEVERITY.BLOCK) && mine?.note.startsWith(OWNER_NOTE) && a().findings.some(f => f.check === 'source_owner' && f.claimId === nb.claimId && f.severity === SEVERITY.WARN && /did not open it/.test(f.message)), 'adding a source clears the block; the claim keeps "Source added by you", and the checks ask you to look (not a note)');
    ok(claimBadge(mine, a(), v()).label === 'Source added by you' && claimSummary(a(), v()).includes('1 with a source you added (not checked)') && !/^\d+ of \d+ claims sourced/.test(claimSummary(a(), v())) && a().findings.some(f => f.check === 'sources' && /1 has a source you added, which Tubeline did not open/.test(f.message))
      && /^Checked \d+ claims: \d+ with a source the example script was checked against, 1 with a source you added/.test(a().log.filter(l => l.stage === 'facts').pop()?.message || ''), 'a source you added is never counted with the checked ones (badge, count, sources note, fact-check log)');
    // fix 2: the words go back. The added claim and its note go too, and so do the picture and description flags
    api.ACTIONS.change('vid_chk', a().id, 'scene', (x) => { x.scenes[0].text = w0; return 'Edited scene 1'; }); settle();
    ok(!a().findings.some(f => f.check === 'number_no_claim' || f.claimId.startsWith(FC) || f.severity === SEVERITY.BLOCK) && !a().claims.some(c => c.id.startsWith(FC)), 'removing the number clears it after the re-run');
    // the length answer changes: the final checks run again at once, in place (no step queued, so the take stays finished)
    const c2 = () => v().variants[2], b5 = Object.fromEntries(STAGES.map(s => [s, runs(c2(), s)]));
    doc.profile.lengthSec = 15; for (let i = 0; i < 60; i++) { now += TICK_MS; tickWith(api, now, m); }
    const reran3 = STAGES.filter(s => runs(c2(), s) > b5[s]);
    ok(!reran3.length && STAGES.every(s => c2().stages[s].status === JOB.DONE) && c2().log.some(l => /^Ran again at once/.test(l.message)) && c2().findings.some(f => f.check === 'length' && f.message.includes(`“${answerWords(doc.profile)}”`)),
      `a new length answer re-runs only the final checks, in place (queued again: ${reran3.join(', ') || 'none'})`);
    doc.profile.lengthSec = 45; for (let i = 0; i < 60; i++) { now += TICK_MS; tickWith(api, now, m); }
    // an approved take is checked again too: it stays approved, with a note that needs you when something new came up
    const b = () => v().variants[1]; v().approvedVariantId = b().id; v().approvedAt = iso(now);
    doc.profile.lengthSec = 15; for (let i = 0; i < 60; i++) { now += TICK_MS; tickWith(api, now, m); }
    const note = b().findings.find(f => f.check === APPROVAL_CHECK);
    ok(v().approvedVariantId === b().id && b().findings.some(f => f.check === 'length') && note?.severity === SEVERITY.BLOCK && /before this change: your answer to “Where you post and how long” changed\./.test(note.message),
      `the approved take's checks run again with the new answer, and say the approval came first (${note?.message.slice(0, 110)})`);
    doc.profile.lengthSec = 30; for (let i = 0; i < 60; i++) { now += TICK_MS; tickWith(api, now, m); }
    const note2 = b().findings.find(f => f.check === APPROVAL_CHECK);
    ok(note2?.severity === SEVERITY.BLOCK && /before later changes \(the latest: .+\)\. Since you approved it, the checks have found/.test(note2.message) && !/found something new/.test(note2.message),
      `a second change while the first note waits does not claim it caused what is listed (${note2?.message.slice(0, 100)})`);
    v().approvedVariantId = ''; v().approvedAt = null; for (let i = 0; i < 20; i++) { now += TICK_MS; tickWith(api, now, m); }
    ok(!b().findings.some(f => f.check === APPROVAL_CHECK), 'once the approval is taken back, its note goes');
    doc.profile.lengthSec = 45; for (let i = 0; i < 60; i++) { now += TICK_MS; tickWith(api, now, m); }

    // R18: a "Mark as fine" stays when the same finding comes back word for word (length answer 60, then 45, then 60 again)
    const cT = () => v().variants[2]; v().approvedVariantId = cT().id; v().approvedAt = iso(now);
    const tickN = (n) => { for (let i = 0; i < n; i++) { now += TICK_MS; tickWith(api, now, m); } };
    doc.profile.lengthSec = 60; tickN(60);
    const l60 = cT().findings.find(f => f.check === 'length'), n60 = cT().findings.find(f => f.check === APPROVAL_CHECK);
    ok(l60?.severity === SEVERITY.WARN && n60?.severity === SEVERITY.INFO && /found nothing new that needs you\. New to look at, listed on its own in the final checks: the length against your answer\. A look does not stop the approval, before or after you approve\./.test(n60.message) && !/below|above/.test(n60.message)
      && openLooks(cT()).length >= 1 && takeStatusWords(cT(), v()) === `approved, ${openLooks(cT()).length} to look at`,
      `one level for the same length finding: a new "Look at this" on an approved take stays a look, and the note does not need you (${takeStatusWords(cT(), v())} | ${n60?.message.slice(0, 160)})`);
    api.ACTIONS.resolveFinding('vid_chk', cT().id, l60.id, 'Marked as fine: A tight 49 s suits this hands-on demo');
    api.ACTIONS.resolveFinding('vid_chk', cT().id, n60.id, 'Marked as fine: still the take I want');
    doc.profile.lengthSec = 45; tickN(60); doc.profile.lengthSec = 60; tickN(60);
    const l60b = cT().findings.find(f => f.check === 'length'), n60b = cT().findings.find(f => f.check === APPROVAL_CHECK);
    ok(l60b?.id === l60.id && l60b.resolved && l60b.resolution === 'Marked as fine: A tight 49 s suits this hands-on demo' + KEPT_EARLIER && n60b?.severity === SEVERITY.INFO && /^Nothing to do\. Your earlier “Mark as fine” is kept for the length against your answer: that check says the same, word for word, as when you gave your reason\.$/.test(n60b.fix) && !/…$/.test(n60b.message) && n60b.message.length <= 300 && takeStatusWords(cT(), v()) === (openLooks(cT()).length ? `approved, ${openLooks(cT()).length} to look at` : 'approved'),
      `60 → 45 → 60: the reason is kept, nothing new needs you, and the note is not cut short (${n60b?.fix} | ${l60b?.resolution})`);
    /* R29: Publishing, Overview and Live give the reason for a length you marked as fine, read from this finding by shell.js
     * (decisionParts): the reason stays word for word after "Marked as fine: " on the approved version's check, and Tubeline adds
     * nothing after it but one of its "(kept …)" tails (KEPT_RE; shell.js CARRIED reads the same three) */
    const lres = String(l60b?.resolution || ''), lwhy = /^Marked as fine: ([\s\S]*)$/.exec(lres.replace(KEPT_RE, ''))?.[1];
    ok(lwhy === 'A tight 49 s suits this hands-on demo' && KEPT_RE.test(lres) && l60b.version === cT().version && v().approvedVariantId === cT().id,
      `R29: the length you marked as fine keeps your reason word for word on the approved version, for every screen that shows the length (${lres})`);
    v().approvedVariantId = ''; v().approvedAt = null; doc.profile.lengthSec = 45; tickN(60);

    // R17: a source you added for new words is set against what Tubeline checked on that page
    const settleT = (get) => { for (let i = 0; i < 400 && (i < 2 || !STAGES.every(s => get().stages[s].status === JOB.DONE && get().stages[s].version === get().version)); i++) { now += TICK_MS; tickWith(api, now, m); } };
    const sc6 = a().scenes.findIndex(s => s.id === 'a06'), w6 = a().scenes[sc6].text, nasa = { title: 'Eclipses and the Moon', publisher: 'NASA Science', url: 'https://science.nasa.gov/moon/eclipses' };
    const words6 = (x, text) => { x.scenes[sc6].text = text; x.scenes[sc6].dur = Math.max(3, Math.round(words(text).length / 2.5)); return `Edited scene ${sc6 + 1}`; };
    const giveSource = (id) => api.ACTIONS.change('vid_chk', a().id, 'claim', (x) => { const k = x.claims.findIndex(c => c.id === id); x.claims[k] = claimRec({ ...x.claims[k], source: nasa, status: 'sourced' }); return 'Source for a claim: ' + nasa.title; });
    api.ACTIONS.change('vid_chk', a().id, 'scene', (x) => words6(x, 'Year one: no eclipses. Today there are 12 eclipses a year.')); settle();
    const rc6 = a().claims.find(c => needsRecheck(c) && a().scenes[sc6].claimIds.includes(c.id));
    ok(!!rc6 && a().findings.some(f => f.check === 'unsourced_claim' && f.claimId === rc6.id && f.severity === SEVERITY.BLOCK), 'new words for scene 6 need a re-check');
    giveSource(rc6.id); settle();
    const mm6 = a().findings.find(f => f.check === 'claim_not_said' && f.claimId === rc6.id), log6 = a().log.filter(l => l.stage === 'facts').pop()?.message || '';
    ok(mm6?.severity === SEVERITY.BLOCK && /^Scene 6 says 12, which is not in what Tubeline checked on the page you added/.test(mm6.message) && /four to seven/.test(mm6.message) && mm6.sceneId === 'a06' && !a().findings.some(f => f.check === 'source_owner' && f.claimId === rc6.id),
      `a source you added whose checked page gives other numbers needs you, linked to the scene (${mm6?.message.slice(0, 140)})`);
    ok(!/no source now/.test(log6) && /, 1 with a source you added \(not opened by Tubeline\), 0 without a source/.test(log6) && /Scene 6 says 12, not in what was checked on the page you added/.test(log6), `the fact-check log does not contradict itself (${log6})`);
    const tn6 = treatmentNow(a(), v()), pv6 = provenanceNow(a(), v()).find(p => p.kind === 'script');
    ok(tn6.changed && tn6.hook === seed.takes[0].treatment.hook && /^Out of date: you changed the words of scene 6( in version \d+)?, and the demo cannot re-plan a take/.test(tn6.structure) && tn6.structure.includes("The example script's plan: a fast countdown")
      && /^Version \d+: the example script written for the demo, with your words in scene 6$/.test(pv6.source) && /^Your words \(scene 6( in version \d+)?\): you added a source for scene 6, which Tubeline did not open\./.test(pv6.licence) && !/re-check/.test(pv6.licence) && !/^Written for Tubeline/.test(pv6.licence),
      `scene 6 changed: the hook (scene 1) stays the example script's, the plan is marked out of date, and the script's source says whose words (${tn6.structure.slice(0, 90)} | ${pv6.source} | ${pv6.licence})`);
    ok(claimBadge(a().claims.find(c => c.id === rc6.id), a(), v()).label === 'Does not match its source' && /^Version \d+ has words edited by you \(scene 6( in version \d+)?\)\. You added a source for scene 6, which Tubeline did not open\. Tubeline does not judge what your words mean\. The other scenes are the example script written for the demo, checked against the sources listed\.$/.test(scriptNote(a(), v())),
      `the claim's badge and the script line say what Tubeline did not check (${scriptNote(a(), v())})`);
    api.ACTIONS.change('vid_chk', a().id, 'scene', (x) => words6(x, 'Year one: no eclipses. Today there are four to seven a year, give or take.')); settle();
    const rc7 = a().claims.find(c => needsRecheck(c) && a().scenes[sc6].claimIds.includes(c.id)); giveSource(rc7.id); settle();
    ok(a().findings.some(f => f.check === 'source_owner' && f.claimId === rc7.id && f.severity === SEVERITY.WARN && /only for: “Earth, Moon and Sun line up for four to seven/.test(f.message)) && !a().findings.some(f => f.check === 'claim_not_said' && f.claimId === rc7.id),
      'the same page for new words that keep its numbers: a look (Tubeline cannot tell), not a block');
    api.ACTIONS.change('vid_chk', a().id, 'scene', (x) => words6(x, w6)); settle();
    ok(!a().findings.some(f => f.severity === SEVERITY.BLOCK) && !a().claims.some(c => c.id.startsWith(FC)) && scriptNote(a(), v()) === 'Example script written for the demo, checked against the sources listed.'
      && !treatmentNow(a(), v()).changed && treatmentNow(a(), v()).structure === seed.takes[0].treatment.structure && /^Written for Tubeline\. Version \d+ has none of your own words\.$/.test(provenanceNow(a(), v()).find(p => p.kind === 'script').licence),
      'scene 6 put back: nothing needs you, and the script line, the plan and where the script came from are the plain ones again');

    // R20 (journey): new words for scene 4 do not make the description "out of date" for a word another scene says ("keeps");
    // what is really out of date, the Sources list naming a page no claim uses any more, is named, and it does not stop approval
    const sc4 = a().scenes.findIndex(s => s.id === 'a04'), w4 = a().scenes[sc4].text;
    api.ACTIONS.change('vid_chk', a().id, 'scene', (x) => { x.scenes[sc4].text = 'Hour one: no giant wave. Tides drop to about 32 percent, from the Sun alone.'; x.scenes[sc4].dur = 6; return `Edited scene ${sc4 + 1}`; }); settle();
    /* R22: the description is read against the whole take: "shrink" is said nowhere now (quoted, a look); "keeps" is still said in
     * scene 2, so the unchanged "Earth keeps its orbit" line is not quoted. The two tide pages wait for scene 4's re-check, so the
     * Sources list is not asked about them yet (the re-check offers the first one back) */
    const ds4 = a().findings.filter(f => f.check === 'description'), dw4 = a().findings.find(f => f.check === 'meta_stale');
    ok(!ds4.some(f => f.severity !== SEVERITY.INFO) && !/Earth keeps its orbit/.test(dw4?.message || '') && dw4?.severity === SEVERITY.BLOCK && / The description still says “shrink”, which you took out of scene 4; no scene says it now\./.test(dw4.message)
      && !ds4.some(f => /Sources list/.test(f.message)) && /from NOAA National Ocean Service, at https:\/\/oceanservice\.noaa\.gov/.test(a().findings.find(f => f.check === 'unsourced_claim' && f.sceneId === 'a04')?.fix || ''),
      `scene 4's new words: the check that asks you to read the title, description and cover text again quotes the word said nowhere now, not the unchanged "Earth keeps its orbit" line, and the tide pages wait for the re-check (${dw4?.message} | ${ds4.map(f => f.severity + ': ' + f.message.slice(0, 120)).join(' | ')})`);
    const rc4 = a().claims.find(c => needsRecheck(c) && a().scenes[sc4].claimIds.includes(c.id));
    api.ACTIONS.change('vid_chk', a().id, 'claim', (x) => { const k = x.claims.findIndex(c => c.id === rc4.id); x.claims[k] = claimRec({ ...x.claims[k], source: { title: 'Tides', publisher: 'NASA Science', url: 'https://science.nasa.gov/moon/tides/' }, status: 'sourced' }); return 'Source for a claim: Tides'; }); settle();
    const nm4 = a().findings.find(f => f.check === 'claim_not_said' && f.claimId === rc4.id), cs4 = claimSummary(a(), v());
    const srcs4b = a().findings.find(f => f.check === 'description' && /Sources list/.test(f.message));
    ok(nm4?.severity === SEVERITY.BLOCK && /says 32/.test(nm4.message) && /1 that does not match its source/.test(cs4) && !/claims sourced/.test(cs4), `a source you add for "32 percent" is never counted as checked (${cs4} | ${nm4?.message.slice(0, 120)})`);
    ok(srcs4b?.severity === SEVERITY.WARN && /still names “NOAA National Ocean Service: Are tides higher/.test(srcs4b.message) && !/NASA Science: Tides/.test(srcs4b.message),
      `with the NASA tides page added back, the Sources list is still asked about the NOAA page no claim uses (${srcs4b?.message.slice(0, 160)})`);
    api.ACTIONS.change('vid_chk', a().id, 'scene', (x) => { x.scenes[sc4].text = w4; x.scenes[sc4].dur = 6; return `Edited scene ${sc4 + 1}`; }); settle();
    ok(!a().findings.some(f => f.severity === SEVERITY.BLOCK) && !a().findings.some(f => f.check === 'description' && f.severity !== SEVERITY.INFO), 'scene 4 put back: nothing needs you, and the Sources list matches again');
    // R20: a description line you write that no claim backs is listed as a claim without a source ("Add a source" works on it),
    // kept with the source you give it; taking the line out drops the claim
    const tC = () => v().variants[2], dC0 = tC().description, line8 = 'Without it, a day on Earth would shrink to 8 hours.';
    api.ACTIONS.change('vid_chk', tC().id, 'metadata', (x) => { x.description = line8 + ' ' + dC0; return 'Changed description'; }); settleT(tC);
    const fm = tC().claims.find(fmClaim), fmF = tC().findings.find(f => f.check === 'unsourced_claim' && f.claimId === fm?.id);
    ok(!!fm && fm.text === line8 && !fm.source.url && fmF?.severity === SEVERITY.BLOCK && fmF.message === `The description: ${qSen(line8, 200)} ${OWN_LINE}`
      && / need you| needs you/.test(takeStatusWords(tC(), v())) && !remakesFor('metadata').includes('facts'),
      `a line you write with a number no claim says is a claim without a source, made by the final checks step (the fact check is not re-run), and the take is not "0 need you" (${fmF?.message} | ${takeStatusWords(tC(), v())})`);
    api.ACTIONS.change('vid_chk', tC().id, 'claim', (x) => { const k = x.claims.findIndex(c => c.id === fm.id); x.claims[k] = claimRec({ ...x.claims[k], source: { title: 'A page I found', publisher: 'Someone', url: 'https://example.org/day' }, status: 'sourced' }); return 'Source for a claim: A page I found'; }); settleT(tC);
    const fm2 = tC().claims.find(c => c.id === fm.id);
    ok(fm2?.source.url === 'https://example.org/day' && fm2.note.startsWith(OWNER_NOTE) && tC().findings.some(f => f.check === 'source_owner' && f.claimId === fm.id && f.severity === SEVERITY.WARN)
      && !tC().findings.some(f => f.claimId === fm.id && f.severity === SEVERITY.BLOCK) && tC().findings.some(f => f.check === 'description' && /does not name “A page I found” \(Someone\), which claim \d+ uses/.test(f.message)),
      'the source you add stays on that claim, marked as yours; the Sources list is asked to name it');
    api.ACTIONS.change('vid_chk', tC().id, 'metadata', (x) => { x.description = dC0; return 'Changed description'; }); settleT(tC);
    ok(!tC().claims.some(fmClaim) && !tC().findings.some(f => f.severity === SEVERITY.BLOCK) && !tC().findings.some(f => f.check === 'description' && f.severity !== SEVERITY.INFO), 'taking the line out drops its claim, and nothing needs you');
    // R26 (journey): each of the five lines, written in the take, needs you and holds approval back; "Save, I checked it" (here with
    // the same words, so no new version) deals with it at once: "Checked by you: <reason>", in the take's history, the activity and
    // the claims list. Changing a line to new words with "Save, I checked it" makes one new version, and its check comes back dealt with
    const openBlocks = (t) => t.findings.filter(f => f.severity === SEVERITY.BLOCK && !f.resolved && f.version === t.version);
    const metaOf = (k, text) => k === 'title' ? { title: text } : k === 'cover' ? { thumbnail: { text } } : { description: text + '\n\n' + dC0 };
    const lineF = (k, text) => tC().findings.find(f => { const l = metaLine(f, tC(), v()); return l?.field === k && normSen(l.sentence) === normSen(text); });
    const orig = { title: tC().title, description: tC().description, thumbnail: { text: tC().thumbnail.text } };
    const FIVE = [['title', 'Earth does not circle the Sun'], ['description', 'No Moon, still eclipses'], ['cover', 'Tides will not stop'], ['title', 'Exploded Moon'], ['description', 'The Moon exploded tonight.']];
    const fiveOff = [];
    FIVE.forEach(([k, text], n) => {
      api.ACTIONS.setTakeMeta('vid_chk', tC().id, metaOf(k, text)); settleT(tC);
      const f1 = lineF(k, text), c1 = tC().claims.find(c => c.id === f1?.claimId), line = f1 && findingActions(f1, tC(), v()).find(x => x.kind === 'line')?.line;
      const why = `Read it against NASA's Moon pages, test ${n + 1}`, ver = tC().version;
      const res = line ? saveCheckedLine(api.ACTIONS, v(), tC(), line, text, why) : { ok: false, error: 'no line' }; settleT(tC); tickN(3);
      const f2 = tC().findings.find(f => f.id === f1?.id), c2 = tC().claims.find(c => c.id === f1?.claimId), own = ownLines(tC(), v()).find(x => normSen(x.sentence) === normSen(text));
      const hist = checkedLineEvents(doc, v(), tC()).pop(), act = (doc.audit || []).filter(e => e.target === 'vid_chk' && String(e.detail).includes(why));
      const good = f1?.severity === SEVERITY.BLOCK && f1.message.endsWith(OWN_LINE) && openBlocks(tC()).length === 0 && f2?.resolved && f2.resolution === CHECKED_BY_YOU + why
        && claimBadge(c1, tC(), v()).label === 'Checked by you' && /Written by you in /.test(c2?.note || '') && (c2?.note || '').includes(why) && own?.state === 'checked'
        && hist?.text === `${CHECKED_BY_YOU}your line in ${META.find(x => x.k === k).the} ${qSen(text, 150)} Your reason: ${why}` && act.length === 1 && tC().version === ver && res.ok;
      if (!good) fiveOff.push(`${text}: ${f1?.severity}/${f2?.resolution}/${claimBadge(c2, tC(), v()).label}/${c2?.note}/${own?.state}/${hist?.text}/${act.length}/${res.error}`);
      api.ACTIONS.setTakeMeta('vid_chk', tC().id, orig); settleT(tC);
    });
    ok(!fiveOff.length && !openBlocks(tC()).length, `R26: each of the five lines needs you, then “Save, I checked it” deals with it, with the reason on the check, the claim, the take's history and the activity${fiveOff.length ? ' (' + fiveOff.slice(0, 2).join(' || ') + ')' : ''}`);
    // before it is dealt with, the line holds approval back (the store's rule: a Needs you at this version)
    api.ACTIONS.setTakeMeta('vid_chk', tC().id, { title: 'Earth circles the Moon' }); settleT(tC);
    const ec = lineF('title', 'Earth circles the Moon'), ecLine = ec && metaLine(ec, tC(), v());
    const ecHeld = openBlocks(tC()).map(f => f.id).join() === ec?.id && claimBadge(tC().claims.find(c => c.id === ec?.claimId), tC(), v()).label === 'Written by you, no source'
      && claimSummary(tC(), v()).includes('1 written by you with no source') && ownLines(tC(), v()).map(x => x.state).join() === 'open';
    const vB = tC().version, bad = saveCheckedLine(api.ACTIONS, v(), tC(), ecLine, 'Earth circles the Sun', '  '), badKept = tC().version === vB && tC().title === 'Earth circles the Moon';
    const sv = saveCheckedLine(api.ACTIONS, v(), tC(), ecLine, 'Earth circles the Sun', 'NASA: What Is Gravity?'); settleT(tC);
    const es = lineF('title', 'Earth circles the Sun');
    ok(ecHeld && !bad.ok && /how you checked it/.test(bad.error) && badKept && sv.ok && tC().version === vB + 1 && tC().title === 'Earth circles the Sun' && sv.lines.join() === 'Earth circles the Sun'
      && es?.resolved && es.resolution === CHECKED_BY_YOU + 'NASA: What Is Gravity?' && !openBlocks(tC()).length && !lineF('title', 'Earth circles the Moon')
      && claimBadge(tC().claims.find(c => c.id === es.claimId), tC(), v()).label === 'Checked by you' && claimSummary(tC(), v()).includes('1 written by you and vouched for by you (not checked by Tubeline)')
      && checkedLineEvents(doc, v(), tC()).pop()?.text === `${CHECKED_BY_YOU}your line in the title “Earth circles the Sun”. Your reason: NASA: What Is Gravity?` && checkedLineEvents(doc, v(), tC()).pop()?.version === vB + 1,
      `R26: “Earth circles the Moon” holds approval back; “Save, I checked it” without a reason saves nothing; with one it saves the new words as one version and their check comes back dealt with (${ec?.message} | ${bad.error} | ${es?.resolution} | ${claimSummary(tC(), v())})`);
    // another change keeps the decision while the line stays; new words for the line need you again
    api.ACTIONS.setTakeMeta('vid_chk', tC().id, { thumbnail: { text: orig.thumbnail.text + ' ' } }); api.ACTIONS.setTakeMeta('vid_chk', tC().id, { description: orig.description.replace(/\s*$/, '') + ' ' }); settleT(tC);
    const es2 = lineF('title', 'Earth circles the Sun');
    api.ACTIONS.setTakeMeta('vid_chk', tC().id, { title: 'Earth circles the Sun, always' }); settleT(tC);
    const es3 = lineF('title', 'Earth circles the Sun, always');
    ok(es2?.resolved && es2.resolution.startsWith(CHECKED_BY_YOU + 'NASA: What Is Gravity?') && es3?.severity === SEVERITY.BLOCK && !es3.resolved && es3.message.endsWith(OWN_LINE),
      `R26: a vouched line stays dealt with through other changes; changing its words needs you again (${es2?.resolution} | ${es3?.message})`);
    api.ACTIONS.setTakeMeta('vid_chk', tC().id, orig); settleT(tC);
    ok(!tC().claims.some(fmClaim) && !openBlocks(tC()).length, 'R26: with the example\'s own title, description and cover text back, no line of yours is left and nothing needs you');
    // R26: final checks written by older rules (a stamp other than CHECK_RULES) run again once, at once and in place: no step is made
    // again, nothing is queued, and what an older rule said is gone
    const rr0 = Object.fromEntries(STAGES.map(st => [st, runs(tC(), st)])), oldRule = { id: 'pf_oldrule', check: 'description', sceneId: '', claimId: '', at: null, severity: SEVERITY.WARN, message: 'An older rule said this.', fix: 'Nothing.' };
    api.ACTIONS.setFindings('vid_chk', tC().id, [...tC().findings, oldRule]); api.ACTIONS.patchStage('vid_chk', tC().id, 'preflight', { inputHash: 'h-older-rules' }); tickN(8);
    const rrLog = tC().log.filter(l => /final checks were updated/i.test(l.message || '')).length;
    ok(!tC().findings.some(f => f.id === 'pf_oldrule') && tC().stages.preflight.inputHash === hashFor(tC(), 'preflight') && STAGES.every(st => runs(tC(), st) === rr0[st] && tC().stages[st].status === JOB.DONE) && rrLog <= 1,
      `R26: checks from older rules run again once, in place, and do not loop (${tC().stages.preflight.inputHash} vs ${hashFor(tC(), 'preflight')}; ${rrLog} log lines)`);
    // R27 (the reviewer's steps on Take C): the owner's question title says the opposite of scene 8 ("…drifts about that much farther
    // away each year", claim 7). It needs you, is a row in the claims list, and holds approval back on its own
    const notTitle = 'Why Is the Moon Not Drifting Away From Earth?';
    api.ACTIONS.setTakeMeta('vid_chk', tC().id, { title: notTitle }); settleT(tC);
    const nt = lineF('title', notTitle), ntC = tC().claims.find(c => c.id === nt?.claimId);
    ok(nt?.severity === SEVERITY.BLOCK && !nt.resolved && nt.message === `The title: “${notTitle}” ${OWN_LINE}` && claimBadge(ntC, tC(), v()).label === 'Written by you, no source'
      && openBlocks(tC()).map(f => f.id).join() === nt.id && /1 check needs you/.test(takeStatusWords(tC(), v())) && claimSummary(tC(), v()).includes('1 written by you with no source')
      && findingActions(nt, tC(), v()).map(x => x.label).join() === 'Add a source,Change it,Mark as fine' && lenOnly(tC().findings, 'the title') && !tC().findings.some(f => /claims nothing/.test(f.message)),
      `R27: the owner's question title “${notTitle}” needs you, is listed as written by you, and holds approval back (${nt?.message} | ${takeStatusWords(tC(), v())} | ${claimSummary(tC(), v())})`);
    // R27: the cover "No Moon? Try this" saved with "Save, I checked it" over a cover line of yours: both of its lines are yours, both
    // are rows in the claims list, and both are vouched for with the reason
    api.ACTIONS.setTakeMeta('vid_chk', tC().id, { title: orig.title, thumbnail: { text: 'Ball, lamp, Moon' } }); settleT(tC);
    const blm = lineF('cover', 'Ball, lamp, Moon'), blmLine = blm && metaLine(blm, tC(), v());
    const nmS = blmLine ? saveCheckedLine(api.ACTIONS, v(), tC(), blmLine, 'No Moon? Try this', 'My own cover idea') : { ok: false, lines: [], error: 'no line' }; settleT(tC); tickN(3);
    const nmRows = tC().claims.filter(fmClaim).map(c => `${c.text} = ${claimBadge(c, tC(), v()).label}`).join(' | ');
    ok(blm?.severity === SEVERITY.BLOCK && nmS.ok && nmS.lines.join() === 'No Moon?,Try this' && nmRows === 'No Moon? = Checked by you | Try this = Checked by you' && !openBlocks(tC()).length
      && ownLines(tC(), v()).map(x => x.state).join() === 'checked,checked',
      `R27: the cover “No Moon? Try this”, saved with “Save, I checked it”: “No Moon?” is not left out; both lines are listed and vouched for (${nmRows || nmS.error})`);
    // R27: the description's Sources list taken out needs you (it was a quiet change to the notes), and goes when the list is back
    const noList = dC0.replace(/\n\s*Sources:[\s\S]*?(?=\n\s*#)/, '');
    api.ACTIONS.setTakeMeta('vid_chk', tC().id, { thumbnail: { text: orig.thumbnail.text }, description: noList }); settleT(tC);
    const sgone = tC().findings.find(f => f.check === 'description' && f.severity === SEVERITY.BLOCK && !f.resolved);
    const sgOk = !!sgone && noList !== dC0 && !/Sources:/.test(noList) && /#moon/.test(noList) && /^The description has no Sources list, but the claims of this take use \d+ sources, such as “[^”]+”/.test(sgone.message) && sgone.message.length <= 300
      && openBlocks(tC()).map(f => f.id).join() === sgone.id && !tC().claims.some(fmClaim) && /^Put the Sources list back at the end of the description under Request changes/.test(sgone.fix)
      && !/names every source/.test(tC().findings.find(f => f.check === 'sources')?.message || '');
    if (sgone) api.ACTIONS.resolveFinding('vid_chk', tC().id, sgone.id, 'Marked as fine: I put the sources in a pinned comment');
    const sgFine = !openBlocks(tC()).length;
    api.ACTIONS.setTakeMeta('vid_chk', tC().id, { description: dC0 }); settleT(tC);
    const hdrOnly = runChecks({ ...tC(), description: dC0.replace(/(\n\s*Sources:\s*\n)[\s\S]*?(?=\n\s*#)/, '$1') }, doc).find(f => f.check === 'description' && f.severity === SEVERITY.BLOCK);
    ok(sgOk && sgFine && !tC().findings.some(f => f.check === 'description' && f.severity !== SEVERITY.INFO) && !openBlocks(tC()).length && /^The description's Sources list names none of the \d+ sources the claims of this take use/.test(hdrOnly?.message || ''),
      `R27: a description with its Sources list taken out (or emptied) needs you; Mark as fine deals with it; the list put back clears it (${sgone?.message} | ${hdrOnly?.message})`);
    // R27: an answer changed outside the take (the length, in Settings) is read inside that change: outsideNow runs the final checks
    // of every finished take again at once, without waiting for a tick, so the length check never quotes the old answer
    const lenMsgs = () => v().variants.map(t => t.findings.find(f => f.check === 'length')?.message || '');
    const w30 = answerWords({ ...doc.profile, lengthSec: 30 }), w45 = answerWords(doc.profile);
    doc.profile = { ...doc.profile, lengthSec: 30 }; const ran30 = outsideNow(api), at30 = lenMsgs();
    doc.profile = { ...doc.profile, lengthSec: 45 }; const ran45 = outsideNow(api), at45 = lenMsgs();
    ok(ran30 === 3 && at30.every(x => x.includes(`“${w30}”`)) && ran45 === 3 && at45.every(x => x.includes(`“${w45}”`)) && outsideNow(api) === 0 && w30 !== w45,
      `R27: a new length answer is read by every finished take's final checks at once, and again when it goes back (${ran30}, ${ran45}: ${at30[0]?.slice(0, 90)} | ${at45[0]?.slice(0, 90)})`);
    // R28 (the reviewers' steps on Take C): which lines are yours is a plain line diff of the whole description. A sentence after the
    // hashtags, an entry added inside the Sources list, text joined onto a hashtag and a changed hashtag are each ONE Needs you, a
    // claims row, and approval held back; "Save, I checked it" changes that very line where it sits and deals with it
    const P28 = [
      ['after the hashtags', dC0 + '\nWithout the Moon, Earth would fly out of orbit.', 'Without the Moon, Earth would fly out of orbit.', 'Without the Moon, Earth would still circle the Sun.',
        dC0 + '\nWithout the Moon, Earth would still circle the Sun.', 'Without the Moon, Earth would still circle the Sun.', dC0],
      ['in the Sources list', dC0.replace('\n- NASA Science: Moonlight; Eclipses and the Moon\n', '\n- NASA Science: Moonlight; Eclipses and the Moon\n- NASA: the Moon keeps Earth in orbit around the Sun\n'), '- NASA: the Moon keeps Earth in orbit around the Sun',
        '- NASA Space Place: my notes on gravity', dC0.replace('\n- NASA Science: Moonlight; Eclipses and the Moon\n', '\n- NASA Science: Moonlight; Eclipses and the Moon\n- NASA Space Place: my notes on gravity\n'), '- NASA Space Place: my notes on gravity', dC0],
      ['on the hashtag line', dC0.replace('#scienceathome', '#scienceathomeWhat if the Moon stopped Earth spinning?'), '#scienceathomeWhat if the Moon stopped Earth spinning?', '#scienceathome What if the Moon stopped Earth spinning?',
        dC0.replace('#scienceathome', '#scienceathome What if the Moon stopped Earth spinning?'), 'What if the Moon stopped Earth spinning?', dC0.replace(' #scienceathome', '')],
      ['on the hashtag line', dC0.replace('#astronomy', '#physics'), '#physics', '#space', dC0.replace('#astronomy', '#space'), '#space', dC0.replace(' #astronomy', '')]];
    const off28 = [];
    P28.forEach(([place, desc, line, nwText, want, nwLine, gone], n) => {
      api.ACTIONS.setTakeMeta('vid_chk', tC().id, { description: desc }); settleT(tC);
      const f1 = lineF('description', line), c1 = tC().claims.find(c => c.id === f1?.claimId), own1 = ownLines(tC(), v());
      const acts = f1 ? findingActions(f1, tC(), v()) : [], L1 = acts.find(x => x.kind === 'line')?.line;
      const look = tC().findings.filter(f => f.check === 'description' && f.severity !== SEVERITY.INFO && !f.resolved && f.id !== f1?.id);
      const join = n === 2 ? look.find(f => f.message === 'The description\'s hashtag “#scienceathomeWhat” is Tubeline\'s “#scienceathome” with “What” joined onto it, no space between.') : null;
      const held = f1?.severity === SEVERITY.BLOCK && !f1.resolved && f1.message === `The description: ${qSen(line, 200)} ${OWN_LINE}` && openBlocks(tC()).map(f => f.id).join() === f1.id
        && claimBadge(c1, tC(), v()).label === 'Written by you, no source' && own1.length === 1 && own1[0].place === place && own1[0].state === 'open' && L1?.place === place
        && acts.map(x => x.label).join() === 'Add a source,Change it,Mark as fine' && withLine(tC(), L1, '')?.description === gone
        && (n === 2 ? !!join && look.length === 1 : !look.length) && (n !== 1 || !/names every source the claims use, and no other/.test(tC().findings.find(f => f.check === 'sources')?.message || ''));
      const why = `Checked it on NASA's page, R28 test ${n + 1}`, ver = tC().version;
      const res = L1 ? saveCheckedLine(api.ACTIONS, v(), tC(), L1, nwText, why) : { ok: false, lines: [], error: 'no line' }; settleT(tC); tickN(3);
      const f2 = lineF('description', nwLine), c2 = tC().claims.find(c => c.id === f2?.claimId);
      const saved = res.ok && res.lines.join() === nwLine && tC().description === want && tC().version === ver + 1 && f2?.resolved && f2.resolution === CHECKED_BY_YOU + why && !openBlocks(tC()).length
        && claimBadge(c2, tC(), v()).label === 'Checked by you' && ownLines(tC(), v()).map(x => x.state + ':' + x.place).join() === 'checked:' + place
        && checkedLineEvents(doc, v(), tC()).pop()?.text === `${CHECKED_BY_YOU}your line in the description ${qSen(nwLine, 150)} Your reason: ${why}`;
      if (!held || !saved) off28.push(`${line} [${held ? 'held' : 'NOT held'}/${saved ? 'saved' : 'NOT saved'}]: ${f1?.severity}/${f1?.message?.slice(0, 80)}/${own1.map(x => x.place + '=' + x.sentence).join(';')}/${look.map(f => f.message.slice(0, 70)).join(';')}/${res.error || res.lines.join(';')}/${f2?.resolution}/${JSON.stringify(tC().description.slice(-80))}`);
      api.ACTIONS.setTakeMeta('vid_chk', tC().id, { description: dC0 }); settleT(tC);
    });
    ok(!off28.length && !openBlocks(tC()).length && !tC().claims.some(fmClaim),
      `R28: a sentence after the hashtags, an entry added inside the Sources list, text joined onto a hashtag and a changed hashtag each need you (one finding, a claims row, approval held back), and “Save, I checked it” changes that line in place${off28.length ? ' (' + off28.slice(0, 2).join(' || ') + ')' : ''}`);

    // R17: "Mark as fine" is kept for the next version while the finding says the same thing, and only for that finding
    const tb = () => v().variants[1], jq = tb().findings.find(f => f.check === 'pronunciation' && /“Jacques”/.test(f.message)), lk = tb().findings.find(f => f.check === 'pronunciation' && /“Laskar”/.test(f.message));
    ok(!!jq && !!lk && jq.sceneId === lk.sceneId, 'Take B has two names to check in one scene (Jacques and Laskar)');
    api.ACTIONS.resolveFinding('vid_chk', tb().id, jq.id, 'Marked as fine: the voice says it right'); const vb = tb().version;
    api.ACTIONS.change('vid_chk', tb().id, 'metadata', (x) => { x.thumbnail = { ...x.thumbnail, text: 'Moon myths: checked' }; return 'Changed thumbnail'; }); settleT(tb);
    const jq2 = tb().findings.find(f => f.id === jq.id), lk2 = tb().findings.find(f => f.id === lk.id);
    ok(tb().version === vb + 1 && jq2?.resolved && jq2.resolution === `Marked as fine: the voice says it right (kept from version ${vb})` && lk2 && !lk2.resolved,
      `a decision on one name is kept after an unrelated change, and does not spill onto the other name in the same scene (${jq2?.resolution})`);
    const s1b = tb().scenes[0].text, words1 = (x, text) => { x.scenes[0].text = text; x.scenes[0].dur = Math.max(3, Math.round(words(text).length / 2.5)); return 'Edited scene 1'; };
    api.ACTIONS.change('vid_chk', tb().id, 'scene', (x) => words1(x, 'Myth: losing the Moon would send a giant wave over every coast. False.')); settleT(tb);
    const hk = tb().findings.find(f => f.check === 'hook'); ok(hk?.severity === SEVERITY.WARN, 'a long opening without a question gets a look');
    const tnB = treatmentNow(tb(), v()), snB = scriptNote(tb(), v()), pvB = provenanceNow(tb(), v()).find(p => p.kind === 'script');
    ok(tnB.hook === `Changed by you in version ${tb().version}: your words, not checked against a source. Scene 1 now opens “Myth: losing the Moon would send a giant wave over every coast.” (the example script opened “Myth: no Moon means a giant wave. False.”). By Studio's hook rule (the same as the final checks) it is “Look at this”: scene 1 runs 5 seconds with no question.`
      && hk?.message === hookCheck(tb()).message
      && /^Out of date: you changed the words of scene 1, and the demo cannot re-plan a take, so version \d+ may no longer follow this plan\. The example script's plan: three myths/.test(tnB.structure)
      && snB === `Version ${tb().version} has words edited by you (scene 1). No source Tubeline checked backs them, so the final checks ask you to re-check them; Tubeline does not judge what they mean. The other scenes are the example script written for the demo, checked against the sources listed.`
      && pvB.source === `Version ${tb().version}: the example script written for the demo, with your words in scene 1` && !/checked against the sources listed$/.test(pvB.source),
      `Take B scene 1 changed: the hook quotes the new words with their version, the plan is out of date, and no line calls the version checked (${tnB.hook} | ${snB})`);
    const apN = approveNote(tb());
    ok(openLooks(tb()).length >= 1 && apN.startsWith(`${openLooks(tb()).length} ${openLooks(tb()).length === 1 ? 'thing to look at is' : 'things to look at are'} still open: `) && /the hook/.test(apN) && /They do not stop approval/.test(apN), `the Approve area can say what is still open (${apN})`);
    api.ACTIONS.resolveFinding('vid_chk', tb().id, hk.id, 'Marked as fine: the myth is the hook');
    api.ACTIONS.change('vid_chk', tb().id, 'metadata', (x) => { x.thumbnail = { ...x.thumbnail, text: 'Moon myths, checked' }; return 'Changed thumbnail'; }); settleT(tb);
    const hk2 = tb().findings.find(f => f.check === 'hook');
    api.ACTIONS.change('vid_chk', tb().id, 'scene', (x) => words1(x, 'Myth: losing the Moon would send one giant wave over all the coasts. False.')); settleT(tb);
    const hk3 = tb().findings.find(f => f.check === 'hook');
    ok(hk2?.resolved && hk3?.severity === SEVERITY.WARN && !hk3.resolved, 'the hook decision is kept after an unrelated change, and asked again once the opening words change');
    api.ACTIONS.change('vid_chk', tb().id, 'scene', (x) => words1(x, s1b)); settleT(tb);
    ok(tb().findings.find(f => f.check === 'hook')?.severity === SEVERITY.INFO && !tb().findings.some(f => f.severity === SEVERITY.BLOCK && !f.resolved), 'Take B put back: the hook passes and nothing needs you');
    ok(humanWhat('Changed thumbnail') === 'Changed the cover text' && humanWhat('Changed title, cover text') === 'Changed the title and the cover text', 'a change of the cover is always said as "the cover text"');

    // R21: whole words and whole numbers. New words for Take B scene 6 take out "nineteen ninety-three"; the title's "Three" counts
    // the myths and is not quoted as taken out, and with nothing in the title from what changed there is no title prompt
    const s6b = tb().scenes[5].text, put6 = (text) => api.ACTIONS.change('vid_chk', tb().id, 'scene', (x) => { x.scenes[5].text = text; x.scenes[5].dur = Math.max(3, Math.round(words(text).length / 2.5)); return 'Edited scene 6'; });
    put6('Early studies warned that, with no Moon, the tilt could swing wildly, almost all the way over.'); settleT(tb);
    const tB6 = tb().findings.filter(f => f.check === 'meta_stale');
    ok(tB6.length === 1 && /scene 6's words \(version \d+\)\. Read the title, description and cover text again\.$/.test(tB6[0].message) && !/“three”|“Three”|which you took out/.test(tB6[0].message)
      && !tb().findings.some(f => ['title', 'description', 'thumbnail'].includes(f.check) && /“three”|“ninety”/.test(f.message)),
      `"nineteen ninety-three" taken out is never the title's "Three": the check names only the scene (${tB6[0]?.severity}: ${tB6[0]?.message.slice(0, 200)})`);
    put6(s6b); settleT(tb);
    const tc8 = () => v().variants[2], s8c = tc8().scenes[7].text;
    api.ACTIONS.change('vid_chk', tc8().id, 'scene', (x) => { x.scenes[7].text = 'Find a ruler and mark three point eight centimetres. The real Moon drifts about that much farther away each year.'; x.scenes[7].dur = 8; return 'Edited scene 8'; }); settleT(tc8);
    ok(!tc8().findings.some(f => f.check === 'title' && f.severity !== SEVERITY.INFO), `an unrelated ruler edit in Take C scene 8 raises no title prompt (${tc8().findings.filter(f => f.check === 'title').map(f => f.severity + ': ' + f.message.slice(0, 90)).join(' | ')})`);
    api.ACTIONS.change('vid_chk', tc8().id, 'scene', (x) => { x.scenes[7].text = s8c; x.scenes[7].dur = 8; return 'Edited scene 8'; }); settleT(tc8);
    const nb3 = wordsChange('In nineteen ninety-three, the team found it.', 'Early studies found it.');
    ok(!nb3.removed.words.some(w => ['three', 'ninety', 'nineteen'].includes(w)) && nb3.removed.nums.some(x => x.n === 1993) && !repeatsRemoved('Three Myths Checked', [nb3]).length && repeatsRemoved('Moon Myths of 1993', [nb3]).length === 1,
      `a number said in words is compared as a whole number (${nb3.removed.words.join(', ')} | ${nb3.removed.nums.map(x => x.n).join(', ')})`);
    // R21: a duration is the video's length only when the line says so
    const d2b = runChecks({ ...takes[0], description: 'Over 2 billion people would notice within 5 minutes.' + srcOf(seed.takes[0]) }, doc);
    ok(!d2b.some(f => /says 5 minutes, but this take runs/.test(f.message)) && d2b.filter(f => f.severity === SEVERITY.BLOCK).map(f => f.message).join() === `The description: “Over 2 billion people would notice within 5 minutes.” ${OWN_LINE}` && videoLengths('The Moon explained in 60 seconds').length === 1 && videoLengths('A 45-second video about tides').length === 1 && !videoLengths('Tides would drop in 5 minutes.').length,
      `"within 5 minutes" in a statement is part of a line you wrote (one Needs you), not the video's length (${d2b.filter(f => f.severity === SEVERITY.BLOCK).map(f => f.message.slice(0, 120)).join(' | ')})`);
    // R21: filler verbs and adjectives are not main words
    const fl = runChecks({ ...takes[0], title: 'No Moon Means 3 Extra Hours of Night' }, doc);
    ok(!fl.some(f => /does not match the video/.test(f.message)) && !fl.some(f => /“Means”|“Extra”/.test(f.message)), `"Means" and "Extra" are not counted as main words the script does not say (${fl.filter(f => f.check === 'title' || f.claimId.startsWith(FM)).map(f => f.severity + ': ' + f.message.slice(0, 110)).join(' | ')})`);
    // R21: the sources note says its numbers rule is about the scene words, and names a number you wrote that no source backs;
    // every finding about a line you wrote can be changed line by line
    const tiA = a().title; api.ACTIONS.change('vid_chk', a().id, 'metadata', (x) => { x.title = 'Earth Freezes in 30 Days'; return 'Changed title'; }); settle();
    const srcA = a().findings.find(f => f.check === 'sources')?.message || '', f30 = a().findings.find(f => f.check === 'unsourced_claim' && f.claimId.startsWith(FM));
    ok(/; 1 is a line you wrote, not checked by Tubeline\./.test(srcA) && /In the scene words, every figure/.test(srcA) && !/ Every figure/.test(srcA) && srcA.length <= 300,
      `the sources note does not read as all-clear while the title's 30 needs you (${srcA})`);
    const ln30 = metaLine(f30, a(), v()), p30 = ln30 && withLine(a(), ln30, 'Earth Without the Moon');
    ok(f30?.severity === SEVERITY.BLOCK && /change this line of the title/.test(f30.fix) && ln30?.field === 'title' && ln30.sentence === 'Earth Freezes in 30 Days' && p30?.title === 'Earth Without the Moon',
      `the unsourced title line can be changed on its own (${f30?.fix} | ${JSON.stringify(p30)})`);
    api.ACTIONS.change('vid_chk', a().id, 'metadata', (x) => { x.title = tiA; x.description = 'Tides would drop by 75% overnight. ' + x.description; return 'Changed title, description'; }); settle();
    const f75 = a().findings.find(f => f.check === 'unsourced_claim' && f.claimId.startsWith(FM)), ln75 = metaLine(f75, a(), v()), p75 = ln75 && withLine(a(), ln75, 'Tides would shrink overnight.');
    ok(ln75?.field === 'description' && ln75.check === 'description' && p75?.description.startsWith('Tides would shrink overnight. A thought experiment') && p75.description.endsWith(a().description.slice(a().description.search(/\n\s*Sources:/)))
      && withLine(a(), ln75, '')?.description === a().description.replace('Tides would drop by 75% overnight. ', '') && !metaLine(a().findings.find(f => f.check === 'length'), a(), v()),
      `the unsourced description line is changed in place, the Sources list kept (${JSON.stringify(p75)?.slice(0, 120)})`);
    api.ACTIONS.change('vid_chk', a().id, 'metadata', (x) => { x.description = x.description.replace('Tides would drop by 75% overnight. ', ''); return 'Changed description'; }); settle();
    ok(!a().claims.some(fmClaim) && !a().findings.some(f => f.severity === SEVERITY.BLOCK && !f.resolved), 'the title and description put back: nothing needs you');
    // R21: a "Mark as fine" on the length is kept when new words leave the take no further from your answer, and says why when not
    const s3a = a().scenes[2].text, put3 = (text) => api.ACTIONS.change('vid_chk', a().id, 'scene', (x) => { x.scenes[2].text = text; x.scenes[2].dur = Math.max(3, Math.round(words(text).length / 2.5)); return 'Edited scene 3'; });
    doc.profile.lengthSec = 30; tickN(60);
    const L1 = a().findings.find(f => f.check === 'length');
    api.ACTIONS.resolveFinding('vid_chk', a().id, L1.id, 'Marked as fine: The countdown needs the extra time'); const vL = a().version;
    put3('Earth stays in orbit. The Sun holds it.'); settle();
    const L2 = a().findings.find(f => f.check === 'length');
    ok(L1?.severity === SEVERITY.BLOCK && /^Length: 49 seconds/.test(L1.message) && /^Length: 48 seconds/.test(L2?.message || '') && L2.resolved && L2.resolution === `Marked as fine: The countdown needs the extra time (kept from version ${vL}, at 49 seconds; now 48 seconds, no further from your answer)`,
      `49 seconds marked fine, then 48: the reason is kept and says why (${L2?.resolution})`);
    put3('Earth stays in orbit, just as it always has. The Sun holds it there, not the Moon at all.'); settle();
    const L3 = a().findings.find(f => f.check === 'length');
    ok(!L3?.resolved && /^Your earlier “Mark as fine” was for 48 seconds; the take now runs 5\d seconds, further from your answer, so this asks you again\. /.test(L3?.fix || '') && L3.fix.length <= 300,
      `further from the answer: asked again, and the check says why (${L3?.fix})`);
    put3(s3a); settle(); doc.profile.lengthSec = 45; tickN(60);
    ok(sceneWordRange(8).join() === '19,21' && sceneWordRange(3).join() === '1,8' && sceneWordRange(6).join() === '14,16', `the words that keep a scene at its length (${sceneWordRange(8).join(' to ')} for 8 seconds)`);

    // R22: the title, the description and the picture read what you took out the same way: whole words and numbers, quoted as
    // written, against the whole take after the edit
    const r22 = (L, edits, meta = null) => { const k = 'ABC'.indexOf(L), t = buildTakes(v(), doc)[k]; let ver = 1;
      for (const [i, text] of edits) { t.scenes[i].text = text; t.scenes[i].dur = Math.max(3, Math.min(120, Math.round(words(text).length / 2.5))); ver++; t.history.push({ version: ver, at: iso(), what: `Edited scene ${i + 1}`, actor: 'owner' }); }
      if (meta) { Object.assign(t, meta); ver++; t.history.push({ version: ver, at: iso(), what: 'Changed ' + Object.keys(meta).join(', '), actor: 'owner' }); }
      t.version = ver; const fc = factCheck(t, seed.takes[k], seed); t.claims = fc.claims; for (const sc of t.scenes) sc.claimIds = fc.links[sc.id] || [];
      return { t, f: runChecks(t, doc) }; };
    const flood1 = [0, 'Myth: no Moon means a huge flood. False.'], flood8 = [7, 'Score: three false, none true. So next time someone says no Moon means a huge flood...'];
    const g1 = r22('B', [flood1]).f, g2 = r22('B', [flood1, flood8]).f;
    const st1 = g1.find(f => f.check === 'meta_stale'), pi1 = g1.find(f => f.check === 'picture_mismatch');
    /* R24: one check for the title, description and cover text; the picture quotes only what the frame shows in words
     * (“MYTH 1 OF 3”, “FALSE”), and says the myth it was drawn for is the earlier words, never that it shows them written */
    ok(st1?.severity === SEVERITY.BLOCK && /^Written for version 1: the title, description and cover text\. The video changed since: (length [^;]+; )?scene 1's words \(version 2\)\. Read the title, description and cover text again\.$/.test(st1.message)
      && !g1.some(f => ['title', 'description', 'thumbnail'].includes(f.check) && f.severity !== SEVERITY.INFO)
      && pi1?.severity === SEVERITY.WARN && /The picture was drawn for the earlier words “No Moon means a giant wave”, with “giant” and “wave” that you took out; scene 8 still says them; the words on it are “FALSE” and “MYTH 1 OF 3”\. The demo cannot redraw it\./.test(pi1.message)
      && !/still shows/.test(pi1.message) && pi1.message.length <= 300,
      `Take B scene 1 "huge flood": one check for the title, description and cover text; the picture names what it was drawn for and the words a viewer sees on it (${st1?.message} | ${pi1?.message})`);
    const st2b = g2.find(f => f.check === 'meta_stale'), pi2b = g2.find(f => f.check === 'picture_mismatch' && f.sceneId === 'b01');
    ok(st2b?.severity === SEVERITY.BLOCK && /The video changed since: (length [^;]+; )?the words of scenes 1 and 8 \(versions 2 and 3\)\. The title still says “Giant”, which you took out of scenes 1 and 8; no scene says it now\. Read the title, description and cover text again\.$/.test(st2b.message)
      && st2b.message.length <= 300 && pi2b?.severity === SEVERITY.BLOCK && !g2.some(f => ['title', 'description', 'thumbnail'].includes(f.check) && f.severity !== SEVERITY.INFO),
      `then scene 8 too: "giant" is said nowhere, and the one check quotes the title that still says it; the picture drawn as a giant wave now needs you (${st2b?.message} | ${pi2b?.message})`);
    const c9 = r22('C', [[8, 'Too slow to see. The Moon is 3,474 km wide. To lose the Moon, grab a ball...']]), c9d = c9.f.find(f => f.check === 'meta_stale'), c9r = c9.f.find(f => f.check === 'unsourced_claim');
    const c9a = findingActions(c9r, c9.t, v());
    ok(changeWords(wordsChange(seed.takes[2].scenes[8].text, c9.t.scenes[8].text)) === 'you added “The Moon is 3,474 km wide”' && /scene 9's words \(version 2\)/.test(c9d?.message || '') && c9a.map(x => x.kind).join() === 'source,scene,fine' && c9a[0].prefill.url === 'https://eclipse.gsfc.nasa.gov/help/ApolloLaser.html' && c9a[1].label === 'Change scene 9\'s words'
      && /from NASA Goddard Space Flight Center, at https:\/\/eclipse\.gsfc\.nasa\.gov\/help\/ApolloLaser\.html/.test(c9r?.fix || ''),
      `words put in the middle read as added; the re-check offers the old source back, new words for the scene, and a reason (${changeWords(wordsChange(seed.takes[2].scenes[8].text, c9.t.scenes[8].text))} | ${c9d?.message.slice(0, 160)} | ${c9a.map(x => x.label).join(', ')} | ${(c9r?.fix || '').slice(0, 160)})`);
    const dA0 = seed.takes[0].description, cut0 = dA0.search(/\n\s*Sources:/);
    const s7 = r22('A', [], { title: 'What If the Moon Disappeared Tonight? 7 Big Changes', description: dA0.slice(0, cut0) + ' The Moon is about 27% as wide as Earth.' + dA0.slice(cut0), thumbnail: { ...seed.takes[0].thumbnail, text: 'Moon gone: 7 changes' } });
    const fmOf = (k) => s7.f.find(f => f.check === 'unsourced_claim' && metaLine(f, s7.t, v())?.field === k);
    const t7 = fmOf('title'), d27 = fmOf('description'), c7 = fmOf('cover'), w7 = r22('A', [], { title: 'What If the Moon Disappeared Tonight? Seven Big Changes' }).f.find(f => f.check === 'unsourced_claim');
    /* R26: a number in a line you wrote is not matched against the claims either: the line is yours, one Needs you, the same words */
    ok([t7, d27, c7, w7].every(f => f?.severity === SEVERITY.BLOCK) && t7.message === `The title: “7 Big Changes”. ${OWN_LINE}` && c7.message === `The cover text: “Moon gone: 7 changes”. ${OWN_LINE}`
      && d27.message === `The description: “The Moon is about 27% as wide as Earth.” ${OWN_LINE}` && w7?.message === `The title: “Seven Big Changes”. ${OWN_LINE}` && lenOnly(s7.f, 'the title and the cover text'),
      `a 7 in the title or cover (or "Seven") needs you like the 27% in the description: one line, one Needs you, and no note calls the title fine (${t7?.message} | ${c7?.message} | ${covNote(s7.f)[0]?.message})`);
    const acts = [t7, d27, c7].map(f => findingActions(f, s7.t, v())), dl = acts[1].find(x => x.kind === 'line')?.line;
    ok(acts.every(a => a.map(x => x.label).join() === 'Add a source,Change it,Mark as fine') && withLine(s7.t, dl, 'The Moon is a little over a quarter as wide as Earth.')?.description.includes('a little over a quarter as wide as Earth.\n\nSources:'),
      `every unsourced line you wrote offers a source, new words for that line, and a reason (${acts.map(a => a.map(x => x.label).join('/')).join(' | ')})`);
    // R23: the same situation, the same level for the title and the description; only what was compared is said, as such
    const a6 = r22('A', [[5, 'Year one: no eclipses. Today there are 12 a year.']]).f;
    const st6 = a6.find(f => f.check === 'meta_stale'), pi6 = a6.find(f => f.check === 'picture_mismatch');
    ok(st6?.severity === SEVERITY.BLOCK && /scene 6's words \(version 2\)\. Read the title, description and cover text again\.$/.test(st6.message) && !/still says/.test(st6.message) && pi6?.severity === SEVERITY.WARN,
      `Take A scene 6 "12": neither the title nor the description says what was taken out, so the one check names only the scene; the picture is a look (${st6?.message} | ${pi6?.severity})`);
    const c4 = r22('C', [[3, 'Light behind you, lift the ball into your head\'s shadow: a lunar eclipse.']]).f, b8 = r22('B', [[7, 'Score: two false, one partly true. So next time someone says no Moon means a huge flood...']]).f;
    const sC4 = c4.find(f => f.check === 'meta_stale'), pC4 = c4.find(f => f.check === 'picture_mismatch'), pB8 = b8.find(f => f.check === 'picture_mismatch');
    /* R24: the eclipse drawing of C4 writes “Lamp” on the frame. R25: a word you took out of scene 4 that its picture shows needs
     * you, judged on scene 4 alone (scene 3 saying “Lamp” does not put it in scene 4's words) */
    ok(sC4?.severity === SEVERITY.BLOCK && /scene 4's words/.test(sC4.message) && !/still says/.test(sC4.message)
      && pC4?.severity === SEVERITY.BLOCK && pC4.message === 'Scene 4\'s picture still shows “Lamp”, but its words now say “Light”. It was drawn for the old words, and the demo cannot redraw it.' && !/scene 3/.test(pC4.message) && /^Change scene 4's words so they match the picture/.test(pC4.fix)
      && pB8?.severity === SEVERITY.WARN && /None of what you changed is written on it/.test(pB8.message) && !/say why/.test(pB8.fix),
      `Take C scene 4 "Light": one check for the title, description and cover text; the picture that shows “Lamp” needs you, and the untouched picture of B8 is a look (${sC4?.message} | ${pC4?.message} | ${pB8?.message.slice(-120)})`);
    const h8 = r22('A', [], { thumbnail: { ...seed.takes[0].thumbnail, text: '8-hour days?' } }), h8c = h8.f.find(f => f.check === 'unsourced_claim' && metaLine(f, h8.t, v())?.field === 'cover');
    const zz = runChecks({ ...takes[0], thumbnail: { ...takes[0].thumbnail, text: 'Zebra jazz quiz' } }, doc).find(f => f.check === 'thumbnail' && f.severity === SEVERITY.BLOCK);
    ok(!h8.f.some(f => f.check === 'thumbnail' && /does not match/.test(f.message)) && h8c?.severity === SEVERITY.BLOCK && h8c.message === `The cover text: “8-hour days?” ${OWN_LINE}`
      && zz?.message === `The cover text: “Zebra jazz quiz”. ${OWN_LINE}`,
      `the cover "8-hour days?" is a question with a number no scene of Take A says, so it needs you; an off-topic cover needs you the same way (R26) (${h8c?.message} | ${zz?.message})`);
    /* R26: every line you write in the title, the description or the cover text is ONE "Needs you", worded the same in all three
     * fields ("You wrote this line. Tubeline does not check facts you write…"), with the same three ways out and one row in the
     * claims list ("Written by you, no source"). Nothing judges your words by matching them any more (R22 to R25 let lines slip) */
    const inField = (k, text, L = 'A') => { const st = seed.takes['ABC'.indexOf(L)]; return k === 'title' ? { title: text } : k === 'cover' ? { thumbnail: { ...st.thumbnail, text } } : { description: text + srcOf(st) }; };
    const norm = (x) => String(x || '').replace(/\b[Tt]he (title|description|cover text)\b/g, 'FIELD');
    const aboutLine = (r, k, text) => r.f.filter(f => { const l = metaLine(f, r.t, v()); return l?.field === k && normSen(l.sentence) === normSen(text); });
    const lineView = (k, text, L = 'A') => { const r = r22(L, [], inField(k, text, L)), fs = aboutLine(r, k, text);
      return { sev: fs.map(f => f.severity).join(), kind: fs.map(f => findingKind(f, r.t, v())).join(), msg: fs.map(f => norm(f.message) + ' / ' + norm(f.fix)).join(' | '),
        acts: fs.map(f => findingActions(f, r.t, v()).map(x => x.label).join('/')).join(), rows: r.t.claims.filter(fmClaim).map(c => `${c.text} = ${claimBadge(c, r.t, v()).label}`).join(' | ') }; };
    const OWN_FIX = 'Add a source that says this, or change this line of FIELD under Request changes, or mark it as fine and say how you checked it.';
    const want1 = (text) => ({ sev: SEVERITY.BLOCK, kind: 'meta_claim', msg: `FIELD: ${qSen(text, 200)} ${OWN_LINE} / ${OWN_FIX}`, acts: 'Add a source/Change it/Mark as fine', rows: `${text} = Written by you, no source` });
    const ONE = ['Earth does not circle the Sun', 'No Moon, still eclipses', 'Tides will not stop', 'Exploded Moon', 'The Moon exploded tonight.'];
    const off1 = ONE.flatMap(text => ['title', 'description', 'cover'].map(k => [text, k, lineView(k, text)])).filter(([text, , x]) => JSON.stringify(x) !== JSON.stringify(want1(text)));
    ok(!off1.length, `R26: each of the five lines, in the title, the description or the cover text, is ONE Needs you, “${OWN_LINE}”, with Add a source, Change it and Mark as fine, and one claims row “Written by you, no source”${off1.length ? ' (' + off1.slice(0, 3).map(([t, k, x]) => `${t} in ${k}: ${x.sev}/${x.kind}/${x.msg.slice(0, 140)}/${x.acts}/${x.rows}`).join(' || ') + ')' : ''}`);
    // the cases the reviewers found slipping through in R25: each is a line you wrote, so each needs you, in its own field
    const rv = [['C', { ...inField('cover', 'No Moon, no tides', 'C'), ...inField('description', 'Moonlight cannot cast shadows.', 'C') }, [['cover', 'No Moon, no tides'], ['description', 'Moonlight cannot cast shadows.']]],
      ['C', { ...inField('cover', 'It will vanish tonight', 'C'), ...inField('description', 'Look up: the Moon will vanish tonight.', 'C') }, [['cover', 'It will vanish tonight'], ['description', 'Look up: the Moon will vanish tonight.']]],
      ['C', inField('title', 'Lamp Is the Moon, Ball Is the Sun', 'C'), [['title', 'Lamp Is the Moon, Ball Is the Sun']]],
      ['A', inField('title', 'Earth circles the Moon'), [['title', 'Earth circles the Moon']]], ['B', inField('title', 'Earth circles the Moon', 'B'), [['title', 'Earth circles the Moon']]]];
    const rvOff = rv.flatMap(([L, meta, lines]) => { const r = r22(L, [], meta);
      return lines.filter(([k, text]) => { const fs = aboutLine(r, k, text), c = r.t.claims.find(x => fmClaim(x) && x.text === text);
        return !(fs.length === 1 && fs[0].severity === SEVERITY.BLOCK && fs[0].message.endsWith(OWN_LINE) && norm(fs[0].fix) === OWN_FIX && !!c && claimBadge(c, r.t, v()).label === 'Written by you, no source'); }).map(([k, text]) => `Take ${L}, ${k}: ${text}`); });
    ok(!rvOff.length, `R26: the lines that slipped through before (cover “No Moon, no tides” with “Moonlight cannot cast shadows.”, cover “It will vanish tonight” with “Look up: the Moon will vanish tonight.”, “Lamp Is the Moon, Ball Is the Sun”, “Earth circles the Moon”) each need you${rvOff.length ? ' (not: ' + rvOff.join('; ') + ')' : ''}`);
    // R27: no exception for a question. A question in the scenes' own words, the owner's question that says the opposite of scene 8
    // ("…Not Drifting Away…"), a question fragment ("No Moon?") and a question with a word the scenes do not say each need you, in the
    // same words in all three fields, with the same three ways out and a row in the claims list
    const QS = ['Would Earth stay in orbit?', 'Why Is the Moon Not Drifting Away From Earth?', 'No Moon?', 'What if the Moon exploded?'];
    const qOff = QS.flatMap(text => ['title', 'description', 'cover'].map(k => [text, k, lineView(k, text, 'C')])).filter(([text, , x]) => JSON.stringify(x) !== JSON.stringify(want1(text)));
    const anyQNote = QS.some(text => ['title', 'description', 'cover'].some(k => r22('C', [], inField(k, text, 'C')).f.some(f => /claims nothing/.test(f.message))));
    ok(!qOff.length && !anyQNote && !/question/.test(checkedWords(doc).checked.find(x => /line you write/.test(x)).replace('a question included', '')),
      `R27: a question you write needs you like any line, in all three fields (${qOff.length ? qOff.slice(0, 3).map(([t, k, x]) => `${t} in ${k}: ${x.sev}/${x.kind}/${x.msg.slice(0, 120)}/${x.acts}/${x.rows}`).join(' || ') : QS.join(' | ')})`);
    // R24: length words against the take as it runs now, the example's own line included, and the check that asks you to read again
    const long1 = 'What if the Moon disappeared tonight? Not slowly over years but all at once, gone from the sky while you stand outside on a clear night, looking up and wondering what would change first, what would stay the same, and how soon you would notice it.';
    const L64 = r22('A', [[0, long1]]), lenD = L64.f.find(f => f.check === 'description' && f.severity === SEVERITY.BLOCK && /under a minute/.test(f.message)), stL = L64.f.find(f => f.check === 'meta_stale'), lnD = lenD && metaLine(lenD, L64.t, v());
    ok(words(long1).length === 46 && takeSeconds(L64.t) === 64 && /^The description says “under a minute”, but this take runs 1:04 \(64 seconds\): “A thought experiment in under a minute: the Moon vanishes tonight\.”$/.test(lenD?.message || '')
      && lnD?.kind === 'meta_length' && lnD.label === 'The line in the description' && !lnD.own && findingActions(lenD, L64.t, v()).map(x => x.label).join() === 'Change it,Mark as fine'
      && /^Written for version 1: the title, description and cover text\. The video changed since: length 0:49 to 1:04; scene 1's words \(version 2\)\./.test(stL?.message || '') && stL.severity === SEVERITY.BLOCK
      && videoLengths('A thought experiment in under a minute: the Moon vanishes tonight.').map(x => x.said + '=' + x.secs + x.bound).join() === 'under a minute=60max',
      `Take A at 1:04 after a 46-word scene 1: "under a minute" in the example's description needs you, with Change it and Mark as fine, and the title, description and cover text are asked to be read again (${lenD?.message} | ${stL?.message})`);
    const lenAll = ['title', 'cover'].map(k => r22('A', [[0, long1]], inField(k, 'The Moon in under a minute')).f.find(f => f.check === META.find(x => x.k === k).check && /says “under a minute”, but this take runs 1:04/.test(f.message)));
    ok(lenAll.every(f => f?.severity === SEVERITY.BLOCK) && norm(lenAll[0].message) === norm(lenAll[1].message) && /^FIELD you wrote \(version 3\) says “under a minute”, but this take runs 1:04 \(64 seconds\): “The Moon in under a minute”\.$/.test(norm(lenAll[0].message)),
      `the same length words in the title or the cover: the same check, in the same words (${lenAll.map(f => f?.message).join(' | ')})`);
    /* R24: texts written for different versions: the changes are counted from the oldest, and the message says from which */
    const mix = r22('A', [[0, long1]], inField('cover', 'Moon gone')); mix.t.voice = { ...mix.t.voice, rate: 0.8 }; mix.t.version = 4;
    mix.t.history.push({ version: 4, at: iso(), what: `Voice: ${mix.t.voice.name || 'default'} at 0.8x`, actor: 'owner' });
    const mixS = runChecks(mix.t, doc).find(f => f.check === 'meta_stale');
    ok(/^Written for version 1: the title and description\. Written for version 3: the cover text\. The video changed since version 1: length 0:49 to about 1:20( with the narration at 0\.8×, a Tubeline estimate| \(Tubeline estimate\))?; scene 1's words \(version 2\)\. Read the title, description and cover text again\.$/.test(mixS?.message || ''),
      `texts written for different versions: the changes are counted from the oldest, and the message names it (${mixS?.message})`);
    // R24: after "Keep them", the take can be approved; a new change asks again
    const kept = L64.f.find(f => f.check === 'meta_stale'), keepRes = findingActions(kept, L64.t, v())[0].resolution;
    ok(/^Kept: you read the title, description and cover text again for version 2, and they still fit\.$/.test(keepRes) && keepRes.length <= 300, `"Keep them" records the re-read (${keepRes})`);
    const far = r22('A', [], { description: dA0.slice(0, cut0) + ' The real Moon drifts about 3.8 cm farther every year.' + dA0.slice(cut0) });
    const close = r22('A', [], { description: dA0.slice(0, cut0) + ' The real Moon drifts about 3.8 cm closer every year.' + dA0.slice(cut0) }), closeF = close.f.find(f => f.check === 'unsourced_claim');
    /* R26: true or not, a line you write is not judged by matching it with the claims: "farther" (true) and "closer" (false) get the
     * same Needs you, and a number a claim happens to say (3.8, 10, 50) backs nothing */
    const farF = far.f.find(f => f.check === 'unsourced_claim' && fmClaim({ id: f.claimId }));
    ok(farF?.severity === SEVERITY.BLOCK && closeF?.severity === SEVERITY.BLOCK && farF.message === `The description: “The real Moon drifts about 3.8 cm farther every year.” ${OWN_LINE}`
      && norm(closeF.message).replace('closer', 'farther') === norm(farF.message) && far.t.claims.filter(fmClaim).length === 1 && close.t.claims.filter(fmClaim).length === 1,
      `"3.8 cm farther every year" and "3.8 cm closer every year" are both lines you wrote: the same Needs you, worded the same (${farF?.message} | ${closeF?.message})`);
    const y10 = r22('A', [], { title: 'What If the Moon Vanished for 10 Years?' }), y10f = y10.f.find(f => f.check === 'unsourced_claim' && metaLine(f, y10.t, v())?.field === 'title');
    ok(y10f?.severity === SEVERITY.BLOCK && y10f.message === `The title: “What If the Moon Vanished for 10 Years?” ${OWN_LINE}`,
      `a question with a number no scene says (10) is not the exception: it needs you (${y10f?.message})`);
    const n50 = r22('C', [], { title: 'What If the Moon Disappeared? Nights 50 Times Darker', description: seed.takes[2].description.replace('Then look up tonight.', 'Then look up tonight. Nights would be 50 times darker.') });
    const n50f = ['title', 'description'].map(k => n50.f.find(f => f.check === 'unsourced_claim' && metaLine(f, n50.t, v())?.field === k && /50/.test(metaLine(f, n50.t, v()).sentence)));
    ok(n50f.every(f => f?.severity === SEVERITY.BLOCK && findingActions(f, n50.t, v()).map(x => x.label).join() === 'Add a source,Change it,Mark as fine' && f.message.endsWith(OWN_LINE)) && norm(n50f[0].fix) === norm(n50f[1].fix),
      `"Nights 50 Times Darker" in the title and "Nights would be 50 times darker." in the description: the same Needs you and the same three ways out (${n50f.map(f => f?.message).join(' | ')})`);
    const lkR = r22('A', [], { description: seed.takes[0].description.replace(/^/, 'Ever heard zebra jazz? ') }), lkRf = aboutLine(lkR, 'description', 'Ever heard zebra jazz?');
    ok(lkRf.length === 1 && lkRf[0].severity === SEVERITY.BLOCK && lkRf[0].message === `The description: “Ever heard zebra jazz?” ${OWN_LINE}` && findingKind(lkRf[0], lkR.t, v()) === 'meta_claim',
      `a question with words no scene says needs you like any line you write; there is no softer "look" for your lines any more (${lkRf.map(f => f.message).join(' | ')})`);
    const cc = changeCosts({ variants: [{ label: 'A', costs: [costLine({ stage: 'narration', provider: 'ElevenLabs narration', amount: 0.1, estimate: true, basis: 'x.' }), costLine({ stage: 'metadata', provider: 'Tubeline (demo)', amount: 0, estimate: false, basis: 'x.' })] },
      { label: 'B', costs: [costLine({ stage: 'narration', provider: 'ElevenLabs narration', amount: 0.1, estimate: true, basis: 'x.' }), costLine({ stage: 'narration', provider: 'ElevenLabs narration', amount: 0.09, estimate: true, basis: 'x.' })] }] });
    ok(cc.total === 0.09 && cc.byTake.map(x => x.label).join() === 'B' && cc.words === 'changes since: $0.09 more, all for Take B' && /^Since then, your changes to Take B made some steps again\./.test(cc.long),
      `what changes since the estimate would add is said per take (${cc.words})`);
    const b6 = r22('B', [[5, 'Early studies warned that, with no Moon, the tilt could swing wildly, almost all the way over.']]).f, pm6 = b6.find(f => f.check === 'picture_mismatch'), rc6b = b6.find(f => f.check === 'unsourced_claim');
    ok(/^Scene 6's picture still shows “1993”, “0°”, “85°” and “Laskar”, but its words now say “Early studies warned that, with no Moon, the/.test(pm6?.message || '') && pm6?.severity === SEVERITY.BLOCK && !/“laskar”|“degree”/.test(pm6?.message || '') && !b6.some(f => f.check === 'description' && /Sources list/.test(f.message))
      && /The old words used “Stabilization of the Earth's obliquity by the Moon” from Nature \(Laskar, Joutel and Robutel, 1993\), at https:\/\/doi\.org\/10\.1038\/361615a0\./.test(rc6b?.fix || ''),
      `Take B scene 6: the picture quotes every word and number on it that the words no longer say, as drawn ("1993", "0°", "85°", "Laskar"), and the Sources list is not called out of date while the re-check offers its 1993 paper back (${pm6?.message.slice(0, 150)} | ${rc6b?.fix})`);
    /* R30: Take C scene 7's re-check names the crab page's publisher whole, “… from Christmas Island National Park (Parks Australia),
     * at https://…”, never cut inside its brackets ("(Parks…, at"), and no quote or bracket of any finding or claim note is left open */
    const crab = r22('C', [[6, 'Red crabs on Christmas Island march to the sea in their millions. Without the Moon? Nobody knows.']]), crabRc = crab.f.find(f => f.check === 'unsourced_claim' && f.sceneId === 'c07');
    const shutAll = (s) => { s = String(s || ''); const n = (re) => (s.match(re) || []).length; return n(/\(/g) === n(/\)/g) && n(/“/g) === n(/”/g) && n(/\[/g) === n(/\]/g); };
    const crabNote = crab.t.claims.find(c => needsRecheck(c))?.note || '';
    ok(/The old words used “Red crab migration” from Christmas Island National Park \(Parks Australia\), at https:\/\/christmasislandnationalpark\.gov\.au\/discover\/highlights\/red-crab-migration\/\. Add it back if it also says this\./.test(crabRc?.fix || '')
      && (crabRc?.fix || '').length <= 300 && /Or put scene 7's old words back/.test(crabRc?.fix || '') && crab.f.every(f => shutAll(f.message) && shutAll(f.fix)) && crab.t.claims.every(c => shutAll(c.note))
      && /backed by “Red crab migration” from Christmas Island National Park \(Parks Australia\)\. Tubeline cannot tell/.test(crabNote) && !/\(Christmas Island/.test(crabNote),
      `R30: the re-check names the crab page's publisher whole, with every bracket closed (${crabRc?.fix} | ${crabNote})`);
    /* R30: a change quoted from words with brackets keeps them in pairs ("(and many other animals) keep…", never "and many other
     * animals) keep"), in every finding */
    const crab2 = r22('C', [[6, 'Red crabs (and many other animals) keep a Moon date every single year on the island.']]), crabPm = crab2.f.find(f => f.check === 'picture_mismatch' && f.sceneId === 'c07');
    ok(/became “\(and many other animals\) keep/.test(crabPm?.message || '') && crab2.f.every(f => shutAll(f.message) && shutAll(f.fix)) && crab2.t.claims.every(c => shutAll(c.note))
      && pairUp('degrees) stays', 'about 23 degrees) stays') === '(…degrees) stays' && pairUp('Red crabs (and many', 'Red crabs (and many') === 'Red crabs (and many…)',
      `R30: a quoted change keeps its brackets in pairs (${crabPm?.message.slice(0, 160)})`);
    ok(clip('Christmas Island National Park (Parks Australia)', 44) === 'Christmas Island National Park (Parks…)' && clipName('Christmas Island National Park (Parks Australia)', 44) === 'Christmas Island National Park'
      && clip('Lamp is the Sun (ball', 19) === 'Lamp is the Sun…' && clip('one two three', 8) === 'one two…' && clip('one, two three', 6) === 'one…',
      `R30: a cut is made between words and never leaves a bracket open (${clip('Christmas Island National Park (Parks Australia)', 44)} | ${clipName('Christmas Island National Park (Parks Australia)', 44)})`);
    const fr = r22('B', [[5, 'In nineteen ninety-three, the French astronomer Jacques Laskar\'s team found that, with no Moon, it could swing from almost zero to about eighty-five degrees.']]).f;
    ok(!fr.some(f => f.check === 'pronunciation' && /“French”/.test(f.message)), 'an everyday word like "French" is not listed as a hard word');
    /* the 1993 paper added back for scene 6's new words: the note about it fits in 300 characters, every quote closed */
    const n6 = r22('B', [[5, 'In the early nineties, Jacques Laskar\'s team found that, with no Moon, it could swing from almost zero to about eighty-five degrees.']]);
    const c6 = n6.t.claims.find(c => needsRecheck(c)); if (c6) { c6.source = { url: 'https://doi.org/10.1038/361615a0', title: 'Stabilization of the Earth\'s obliquity by the Moon', publisher: 'Nature' }; c6.note = OWNER_NOTE; }
    const so6 = runChecks(n6.t, doc).find(f => f.check === 'source_owner' && f.claimId === c6?.id);
    ok(!!c6 && so6?.message.length <= 300 && /so it cannot tell whether it backs these words\.$/.test(so6.message) && (so6.message.match(/“/g) || []).length === (so6.message.match(/”/g) || []).length,
      `a source you add is named, and the note about it fits whole, no quote cut off (${so6?.message})`);

    /* R25 found lines that turn the take's own words round ("not" added, "no" taken out). R26: they need you because you wrote
     * them, as every line you write does: the same Needs you, the same three ways out and a claim in the list, in all three fields */
    const inC = (k, text) => k === 'title' ? { title: text } : k === 'cover' ? { thumbnail: { ...seed.takes[2].thumbnail, text } } : { description: text + '\n\n' + seed.takes[2].description };
    const negs = ['Earth Does Not Circle the Sun', 'No Moon, Still Eclipses', 'Earth Circles the Sun Without the Moon'].flatMap(text => ['title', 'description', 'cover'].map(k => { const r = r22('C', [], inC(k, text));
      return { text, k, r, fs: aboutLine(r, k, text), f: r.f.find(f => f.check === 'unsourced_claim' && String(f.claimId).startsWith(FM) && metaLine(f, r.t, v())?.sentence === text) }; }));
    /* R27: the title and cover note may say a line of yours passed its length check, but never that it fits the script */
    const fineNote = (x) => { if (x.k === 'description') return false; const n = covNote(x.r.f)[0]?.message || '', the = META.find(fd => fd.k === x.k).the;
      if (!(x.k === 'title' ? /the title has/ : /the cover text “/).test(n)) return false;
      return !new RegExp(`Only the length of (the title and )?${the}`).test(n) || (x.k === 'title' && /main words/.test(n)); };
    ok(negs.every(x => x.fs.length === 1 && x.f === x.fs[0] && x.f.severity === SEVERITY.BLOCK && x.f.message === `${cap1(META.find(fd => fd.k === x.k).the)}: ${qSen(x.text, 200)} ${OWN_LINE}`
      && findingActions(x.f, x.r.t, v()).map(a => a.label).join() === 'Add a source,Change it,Mark as fine' && x.r.t.claims.some(c => c.id === x.f.claimId && c.text === x.text && c.status === 'unsupported')
      && !fineNote(x) && x.f.message.length <= 300),
      `a line that turns a scene round, and a true one, each need you in all three fields, worded the same, with a claim and the same three ways out (${negs.filter(x => !x.f).map(x => x.k + ': ' + x.text).join(' | ') || negs.slice(0, 2).map(x => x.f.message).join(' | ')})`);
    const cw = checkedWords(doc);
    ok(cw.checked.some(x => /^every line you write in the title, description and cover text/.test(x) && /Tubeline does not check facts you write/.test(x)) && cw.notChecked.includes('whether a line you write in the title, description or cover text is true')
      && !cw.checked.some(x => /turns one of them round|seems to say the opposite/.test(x)),
      `what the checks look at says every line you write is yours to source, change or vouch for, and that Tubeline does not check whether it is true (${cw.checked.find(x => /line you write/.test(x))})`);
    // R25: a line ends at a line break: "Exploded Moon" on its own line is one line, and Change it changes only that line
    const exD = seed.takes[0].description.replace(/^A thought experiment in under a minute: the Moon vanishes tonight\. /, 'Exploded Moon\n\n'), ex = r22('A', [], { description: exD });
    const exF = ex.f.find(f => f.check === 'unsourced_claim' && String(f.claimId).startsWith(FM)), exL = exF && metaLine(exF, ex.t, v());
    const exOut = exL && withLine(ex.t, exL, '')?.description, exNew = exL && withLine(ex.t, exL, 'The Moon is gone')?.description;
    ok(exF?.severity === SEVERITY.BLOCK && exF.message === `The description: “Exploded Moon”. ${OWN_LINE}` && ex.t.claims.find(c => c.id === exF.claimId)?.text === 'Exploded Moon' && exL?.sentence === 'Exploded Moon'
      && exOut?.startsWith('No bang, Earth keeps its orbit and the seasons stay. Tides shrink,') && exNew?.startsWith('The Moon is gone\n\nNo bang, Earth keeps its orbit and the seasons stay. Tides shrink,')
      && exOut.includes('\n\nSources:\n') && !ex.f.some(f => /Exploded Moon No bang/.test(f.message)),
      `a description line with no full stop ends at its line break, and Change it keeps the next paragraph (${exF?.message} | ${JSON.stringify(exNew?.slice(0, 60))})`);
    /* R25: a word drawn on a scene's picture that you took out of that scene's words needs you, judged on that scene alone. R26: it
     * quotes what the words say now, not the start of the sentence; and another scene that still says the verdict you took out
     * ("Score: two false…") is a look. Scene 3 says "False" about its own myth, so it is left alone */
    const tru = r22('B', [[0, 'Myth: no Moon means a giant wave. True.']]), pmTru = tru.f.find(f => f.check === 'picture_mismatch' && f.sceneId === 'b01'), agree = tru.f.filter(f => f.check === 'scene_agree');
    ok(pmTru?.severity === SEVERITY.BLOCK && pmTru.message === 'Scene 1\'s picture still shows “FALSE”, but its words now say “True”. It was drawn for the old words, and the demo cannot redraw it.'
      && /^Change scene 1's words so they match the picture/.test(pmTru.fix) && tru.f.find(f => f.check === 'hook')?.severity === SEVERITY.INFO
      && agree.length === 1 && agree[0].sceneId === 'b08' && agree[0].severity === SEVERITY.WARN && agree[0].message === 'Scene 8 still says “false” (“Score: two false, one partly true.”), which you took out of scene 1 (“False” became “True”). Tubeline compares words and numbers, not meaning: check that the two scenes still agree.'
      && agree[0].fix === 'Play scene 8. If it no longer fits, change its words under Request changes; if it still fits, mark it as fine.' && findingActions(agree[0], tru.t, v()).length === 0,
      `"False" made "True": the picture that stamps FALSE needs you, quoting “True”; scene 8's score is a look, scene 3 is left alone (${pmTru?.message} | ${agree.map(f => f.sceneId + ': ' + f.message).join(' | ')})`);
    // R27: a "not …" taken out is quoted to its first main word ("not the Moon", never "not the"), and the scene that still says it is
    // quoted with its whole sentence
    const nm3 = r22('A', [[2, 'Earth stays in orbit. The Sun holds it.']]), ag7 = nm3.f.filter(f => f.check === 'scene_agree');
    ok(ag7.length === 1 && ag7[0].sceneId === 'a07' && ag7[0].message === 'Scene 7 still says “not the Moon” (“They come from Earth\'s twenty-three point four degree tilt, not the Moon.”), which you took out of scene 3 (you took out “not the Moon”). Tubeline compares words and numbers, not meaning: check that the two scenes still agree.'
      && wordsChange('Without it? An open question.', 'An open question.')?.removed.negs.join() === 'without it' && wordsChange('No Moon, no eclipses.', 'Eclipses.')?.removed.negs.join() === 'no moon,no eclipses',
      `R27: a "not …" you take out is quoted whole, with the other scene's sentence (${ag7.map(f => f.message).join(' | ')})`);
    // R27: the title and cover note says both lengths passed when both are yours, and that only the length was checked
    const tcv = runChecks({ ...takes[2], title: 'What If the Moon Vanished? Try It With a Ball and a Lamp', thumbnail: { ...takes[2].thumbnail, text: 'Ball, lamp, Moon' } }, doc);
    ok(lenOnly(tcv, 'the title and the cover text') && /^Title and cover: the title has 56 of 100 characters; the cover text “Ball, lamp, Moon” has 3 words and 16 characters/.test(covNote(tcv)[0]?.message || ''),
      `R27: with a title and a cover of yours, the note still says their lengths passed (${covNote(tcv)[0]?.message})`);
    const b45 = r22('B', [[5, 'In nineteen ninety-three, Jacques Laskar\'s team found that, with no Moon, it could swing from almost zero to about forty-five degrees.']]).f.filter(f => f.check === 'picture_mismatch');
    const bFar = r22('B', [[5, 'In the nineties, a team found that, with no Moon, it could swing a very long way.']]).f.filter(f => f.check === 'picture_mismatch');
    ok(b45.length === 1 && b45[0].message === 'Scene 6\'s picture still shows “85°”, but its words now say “forty-five”. It was drawn for the old words, and the demo cannot redraw it.'
      && bFar.length === 1 && /^Scene 6's picture still shows “1993”, “0°”, “85°” and “Laskar”, but its words now say “/.test(bFar[0].message) && bFar[0].message.length <= 300,
      `Take B scene 6: "eighty-five" made "forty-five" says the words now say “forty-five”; new words that drop the year and both angles list every one, as drawn (${b45[0]?.message} | ${bFar[0]?.message})`);
    // R25: the plan's hook line and the final checks' hook give one answer
    const op51 = r22('A', [[0, q51]]), tn51 = treatmentNow(op51.t, v()), hk51 = op51.f.find(f => f.check === 'hook');
    ok(hk51?.severity === SEVERITY.WARN && hk51.message === hookCheck(op51.t).message && /By Studio's hook rule \(the same as the final checks\) it is “Look at this”: scene 1 runs 20 seconds before the first cut\.$/.test(tn51.hook) && !/not checked\. Scene/.test(tn51.hook)
      && /Scene 1 still opens “What if the Moon disappeared tonight\?”, as the example script did, and now goes on “/.test(tn51.hook),
      `a 51-word opener: the take's hook line and the final checks agree (${tn51.hook.slice(-110)} | ${hk51?.message.slice(0, 120)})`);

    // R28: the reviewer's Take C description: a second copy of the first paragraph typed after the hashtags, with one sentence changed
    // and its first word run onto the last hashtag. Every line of it that is not Tubeline's (the extra copy included) needs you, worded
    // as every line you write; the joined hashtag is also a look that names it
    const dCs = seed.takes[2].description, cP = dCs.split('\n')[0];
    const dup = r22('C', [], { description: dCs.replace('#scienceathome', '#scienceathome' + cP.replace('Model it at home with a ball and a lamp: phases, a lunar eclipse, then hide the ball and see what changes.', 'Model it at home with a ball and a lamp: phases, a Without the Moon, would Earth stop spinning?')) });
    const dupOwn = ownLines(dup.t, v()), dupF = dup.f.filter(f => f.check === 'unsourced_claim' && fmClaim({ id: f.claimId }));
    const dupWant = ['#scienceathomeWhat if the Moon disappeared?', 'Model it at home with a ball and a lamp: phases, a Without the Moon, would Earth stop spinning?', 'Then look up tonight.'];
    ok(dupOwn.map(x => x.sentence).join(' | ') === dupWant.join(' | ') && dupOwn.every(x => x.place === 'on the hashtag line' && x.state === 'open') && dupF.length === 3
      && dupF.every(f => f.severity === SEVERITY.BLOCK && f.message.endsWith(OWN_LINE)) && dup.f.some(f => f.check === 'description' && f.severity === SEVERITY.WARN && /“#scienceathomeWhat” is Tubeline's “#scienceathome” with “What” joined onto it/.test(f.message))
      && dup.t.claims.filter(fmClaim).length === 3,
      `R28: the reviewer's Take C description (a copy of the paragraph after the hashtags, one sentence changed, run onto “#scienceathome”): each line of it that is not Tubeline's needs you (${dupOwn.map(x => x.sentence).join(' | ')})`);
    /* R28: the five lines, put after the hashtags or inside the Sources list, are the same Needs you as in the first paragraph */
    const at5 = ONE.flatMap(text => [['after', dCs + '\n' + text], ['sources', dCs.replace('\n\n#', '\n- ' + text + '\n\n#')]].map(([w, d]) => {
      const r = r22('C', [], { description: d }), sen = w === 'after' ? text : '- ' + text, fs = aboutLine(r, 'description', sen);
      return { w, text, ok: fs.length === 1 && fs[0].severity === SEVERITY.BLOCK && fs[0].message === `The description: ${qSen(sen, 200)} ${OWN_LINE}` && findingActions(fs[0], r.t, v()).map(x => x.label).join() === 'Add a source,Change it,Mark as fine'
        && r.t.claims.some(c => c.id === fs[0].claimId && claimBadge(c, r.t, v()).label === 'Written by you, no source') && !r.f.some(f => f.check === 'description' && f.severity !== SEVERITY.INFO) }; }));
    ok(at5.every(x => x.ok), `R28: each of the five lines after the hashtags or inside the Sources list is ONE Needs you, worded the same, with a claims row and no "Look at this" instead${at5.some(x => !x.ok) ? ' (not: ' + at5.filter(x => !x.ok).map(x => x.w + ': ' + x.text).join('; ') + ')' : ''}`);
    /* R28: "Written for version N" and Studio's card name the same version for each field (writtenForFields). Take B's description
     * changed in version 2 and back to the example's words in version 3 is the example's, written for version 1; a description of
     * yours is written for the version you last changed it in */
    const wvOf = (ownDesc) => { const t = buildTakes(v(), doc)[1]; let n = 1;
      if (ownDesc) { t.description = 'Moon myths, my way.\n\n' + t.description; t.history.push({ version: ++n, at: iso(), what: 'Changed description', actor: 'owner' }); }
      else t.history.push({ version: ++n, at: iso(), what: 'Changed description', actor: 'owner' }, { version: ++n, at: iso(), what: 'Changed description', actor: 'owner' });
      t.scenes[3].text += ' Really.'; t.history.push({ version: ++n, at: iso(), what: 'Edited scene 4', actor: 'owner' }); t.version = n;
      const fc = factCheck(t, seed.takes[1], seed); t.claims = fc.claims; for (const sc of t.scenes) sc.claimIds = fc.links[sc.id] || [];
      return { t, s: runChecks(t, doc).find(f => f.check === 'meta_stale'), w: writtenForFields(t, v()) }; };
    const wvA = wvOf(false), wvB = wvOf(true);
    ok(/^Written for version 1: the title, description and cover text\. The video changed since: scene 4's words \(version 4\)\./.test(wvA.s?.message || '') && JSON.stringify(wvA.w) === '{"title":1,"description":1,"cover":1}'
      && /^Written for version 1: the title and cover text\. Written for version 2: the description\. The video changed since version 1: scene 4's words \(version 3\)\./.test(wvB.s?.message || '') && JSON.stringify(wvB.w) === '{"title":1,"description":2,"cover":1}',
      `R28: the check and writtenForFields (Studio's card) name the same version for each field (${wvA.s?.message.slice(0, 110)} ${JSON.stringify(wvA.w)} | ${wvB.s?.message.slice(0, 130)} ${JSON.stringify(wvB.w)})`);

    // learning
    ok(suggestFirst(v(), doc).takeId === null && /No feedback yet/.test(suggestFirst(v(), doc).reason), 'no feedback: no suggestion, says so');
    const bt = v().variants[1];
    doc.feedback.push(feedbackRec({ videoId: 'vid_chk', variantId: bt.id, version: bt.version, thumb: 'up', tags: ['Hook'] }));
    const sg = suggestFirst(v(), doc), lp = learnedPreferences(doc);
    ok(lp.count === 1 && lp.up === 1 && lp.tags[0]?.tag === 'Hook', 'learned preferences count thumbs and tags');
    ok(sg.takeId !== bt.id && (!sg.takeId || /You gave Take B a thumbs up/.test(sg.reason)), `a thumbs up on Take B never suggests B itself; the reason names Take B (${sg.reason})`);
    doc.feedback.push(feedbackRec({ videoId: 'vid_chk', variantId: bt.id, version: bt.version, requestChanges: true, note: 'Shorter opening line' }));
    ok(learnedPreferences(doc).count === 1 && learnedPreferences(doc).requests === 1, 'a change request is not counted as liked or disliked');
    v().approvedVariantId = a().id;
    const sa = suggestFirst(v(), doc);
    ok(sa.takeId === null && /Take A is approved/.test(sa.reason) && takeStatusWords(a(), v()) === (openLooks(a()).length ? `approved, ${openLooks(a()).length} to look at` : 'approved'), `once a take is approved there is no first pick (${sa.reason})`);
    v().approvedVariantId = '';
    doc.learning.resetAt = new Date(Date.now() + 1000).toISOString();
    ok(learnedPreferences(doc).count === 0, 'reset forgets earlier feedback');
    ok(/reset/.test(suggestFirst(v(), doc).reason), `after a reset the suggestion says the learning was reset (${suggestFirst(v(), doc).reason})`);
    /* R31: cost totals add exact amounts and round once; parts that would not add up to the total are shown to a tenth of a cent */
    { const nl = (c, again) => ({ estimate: true, stage: 'narration', provider: 'ElevenLabs narration', amount: money2(c * ELEVEN_PER_1K / 1000),
        basis: `${again ? 'Version 2, made again. ' : ''}${c.toLocaleString('en-US')} characters × $${ELEVEN_PER_1K} per 1,000 = $${money2(c * ELEVEN_PER_1K / 1000).toFixed(2)} if all are billed beyond your plan's monthly allowance.` });
      const three = [nl(698), nl(701, 1), nl(698, 1)], exactSum = money2(three.reduce((n, l) => n + exactAmount(l), 0)), roundedSum = money2(three.reduce((n, l) => n + l.amount, 0));
      const cc2 = changeCosts({ variants: [{ label: 'A', costs: [nl(666), nl(666, 1)] }, { label: 'C', costs: [nl(671), nl(671, 1)] }] });
      ok(exactSum === 0.17 && roundedSum === 0.18 && cc2.total === 0.11 && /^changes since: \$0\.11 more: Take A \$0\.053, Take C \$0\.054, added before rounding to the cent$/.test(cc2.words),
        `R31: Take A's three narrations (698, 701, 698 characters) add to $${exactSum.toFixed(2)}, not $${roundedSum.toFixed(2)}; two remakes of about 5.3 cents read “${cc2.words}”`); }
    /* Wave 6 (R50): what this Short earns from (video.money, his answer) and links viewers can't tap. money.js is the one judge
     * (disclosureFindings, linkWords); the final checks file what it found. Run on copies of the example take, never the store. */
    { const base = takes[0], P = 'Plasma ball (demo)', mdoc = (money) => ({ ...doc, videos: [{ ...v(), money }] });
      const sc = (edit) => ({ ...base, scenes: base.scenes.map((x, i) => edit[i] != null ? { ...x, text: edit[i] } : x) });
      const mf = (t, money, k) => runChecks(t, mdoc(money)).filter(f => f.check === k);
      const aff = { kind: 'affiliate', product: P }, own = { kind: 'own', product: 'Moon cards (demo)' };
      const prod = 'This plasma ball lights up when you touch it.', disc = 'I earn a commission if you buy through my link.';
      const noSay = sc({ 1: prod }), late = sc({ 1: prod, 2: disc }), early = sc({ 0: base.scenes[0].text + ' ' + disc, 1: prod }), alone = sc({ 0: base.scenes[0].text + ' This is my affiliate link.', 1: prod });
      ok(!runChecks(noSay, mdoc({ kind: '', product: '' })).some(f => MONEY_CHECKS.includes(f.check) && f.check !== 'money-link') && !runChecks(noSay, mdoc({ kind: 'none', product: '' })).some(f => f.check === 'money-said' || f.check === 'money-product'),
        'R50: a Short not answered, or earning from nothing, has no disclosure check (never filled in for him)');
      const b0 = mf(noSay, aff, 'money-said').find(f => f.severity === SEVERITY.BLOCK), b1 = mf(sc({ 1: 'This box of cards is mine.' }), own, 'money-said').find(f => f.severity === SEVERITY.BLOCK);
      /* R52: the line it suggests is the Money route's for a YouTube-only Short, and the link-free one for a Short that also goes to
       * TikTok (money.js disclosureSay): following it never trips the TikTok link-words look */
      const ytV = { ...v(), platforms: ['youtube'], money: aff }, ttV = { ...v(), platforms: ['youtube', 'tiktok'], money: aff };
      const bY = runChecks(noSay, { ...doc, videos: [ytV] }).find(f => f.check === 'money-said' && f.severity === SEVERITY.BLOCK), bT = runChecks(noSay, { ...doc, videos: [ttV] }).find(f => f.check === 'money-said' && f.severity === SEVERITY.BLOCK);
      ok(!!b0 && /^This Short earns from your affiliate link, but it never says so\. Add a line like “/.test(b0.message) && /^This Short earns from your own offer, but it never says so\./.test(b1?.message || '')
        && /Add a line like “I earn a commission if you buy it\.”/.test(bY?.message || '') && /Add a line like “I earn a commission if you buy the plasma ball\.”/.test(bT?.message || '') && !LINK_TALK.test(MONEY.disclosureSay(ttV)),
        `R50/R52: an affiliate (or own offer) Short whose script never says so is blocked; the line it suggests has no link words when the Short also goes to TikTok (${bY?.message} | ${bT?.message} | ${b1?.message})`);
      const lw = mf(late, aff, 'money-said'), ew = mf(early, aff, 'money-said'), aw = mf(alone, aff, 'money-said');
      ok(!lw.some(f => f.severity === SEVERITY.BLOCK) && lw.some(f => f.severity === SEVERITY.WARN) && !ew.some(f => f.severity !== SEVERITY.INFO),
        `R50: the line after the product's first mention is a look (say it earlier); moved earlier it clears (${lw.map(f => f.severity + ': ' + f.message).join(' | ')} || ${ew.map(f => f.severity).join()})`);
      ok(aw.some(f => f.severity === SEVERITY.WARN && /“affiliate link” alone may not be understood \(FTC\)/.test(f.message)), `R50: “affiliate link” alone is a look (${aw.map(f => f.message).join(' | ')})`);
      ok(ew.some(f => f.severity === SEVERITY.INFO && /Your captions show the spoken line on screen at the same time/.test(f.message)), `R50: a Short that says it gets the note that captions show the spoken line (${ew.map(f => f.message).join(' | ')})`);
      const pw = mf(sc({ 0: base.scenes[0].text + ' ' + disc }), { kind: 'affiliate', product: 'Telescope kit (demo)' }, 'money-product'), pOk = mf(early, aff, 'money-product');
      ok(pw.some(f => f.severity === SEVERITY.WARN && /^Say or show the product's name: TikTok needs viewers to know it without opening your profile\./.test(f.message)) && !pOk.some(f => f.severity !== SEVERITY.INFO),
        `R50: a product named nowhere in the script or cover is a look; named, it passes (${pw.map(f => f.message).join(' | ')})`);
      const dl = { ...base, description: 'Moon myths.\nGet the kit: https://shop.example/kit (link below)\n\nSources:\n- NASA Science\n\n#moon' }, ml = runChecks(dl, doc).filter(f => f.check === 'money-link');
      ok(ml.length === 1 && ml[0].severity === SEVERITY.WARN && ml[0].message.includes(CHANNEL_PAGE_ADVICE) && /https:\/\/shop\.example\/kit/.test(ml[0].message) && /link below/.test(ml[0].message),
        `R50: a web address and “link below” in the description are a look, with the channel-page advice (${ml[0]?.message})`);
      ok(chk.every(f => !f.some(x => x.check === 'money-link')) && seed.takes.every(t => !(MONEY.linkWords?.(t.description, 'youtube') || []).length), 'R50: the example takes\' descriptions (Sources lists with publisher names, no addresses) have no link words');
      const tkOnly = { ...doc, profile: { ...doc.profile, platforms: ['tiktok'] } }, mlT = runChecks(dl, tkOnly).find(f => f.check === 'money-link');
      ok(mlT?.message.includes(TIKTOK_CAPTION_ADVICE) && !mlT.message.includes('channel page'), `R50: TikTok only: the caption advice, not YouTube's channel page (${mlT?.message})`);
      /* R52: a web address or "link below" said in the video is a look too (spokenLinkWords), on its scene, on every platform */
      const ytOnlyD = { ...mdoc(aff), profile: { ...doc.profile, platforms: ['youtube'] } }, vY = ytOnlyD.videos[0];
      const spk = sc({ 0: base.scenes[0].text + ' I earn a commission if you buy through my link, see https://shop.example/plasma, link below.', 1: prod });
      const sl = runChecks(spk, ytOnlyD).filter(f => f.check === 'money-link');
      ok(sl.length === 1 && sl[0].severity === SEVERITY.WARN && sl[0].sceneId === base.scenes[0].id && sl[0].at === 0 && /^Scene 1 says “https:\/\/shop\.example\/plasma” and “link below”\./.test(sl[0].message)
        && sl[0].message.includes('The link is on my channel page') && sl[0].message.length <= 300 && !runChecks(base, ytOnlyD).some(f => f.check === 'money-link'),
        `R52: a web address and “link below” said in scene 1 are a look on that scene, with the channel-page advice (${sl[0]?.message})`);
      const slB = spokenLinkWords(spk, ['youtube', 'tiktok']), slT = spokenLinkWords(spk, ['tiktok']);
      ok(slB && slT && !slB.message.includes('“The link is on my channel page.”') && /bio/.test(slT.message) && !/channel page/.test(slT.message) && [slB, slT].every(x => x.message.length <= 300 && !/…/.test(x.message))
        && !spokenLinkWords(sc({ 1: 'The link between tides and the Moon is gravity.' })), 'R52: the spoken-link advice fits each platform mix, whole; “the link between” is not a link');
      /* R52: a line he wrote that only points at a link is not a fact to check (linkOnlyLine): the link look says it, once */
      const LO = [['Link in my bio.', true], ['Get the kit: https://shop.example/kit (link below)', true], ['Grab the plasma ball here: shop.example/plasma', true],
        ['The plasma ball cures headaches, link below.', false], ['Get 50% off at shop.example/plasma', false], ['Moon facts in under a minute.', false], ['Tides follow the Moon.', false]];
      const loBad = LO.filter(([x, want]) => linkOnlyLine(x, vY) !== want);
      const ownOf = (d) => metaReview({ ...base, description: d }, seed.takes[0], vY).filter(m => m.own && m.field.k === 'description').map(m => m.sen);
      const o1 = ownOf(dl.description), o2 = ownOf(base.description + '\nLink in my bio.\nThe plasma ball cures headaches, link below.');
      ok(!loBad.length && !o1.some(x => /shop\.example/.test(x)) && o2.length === 1 && o2[0] === 'The plasma ball cures headaches, link below.',
        `R52: link-only lines are not his facts to check; a line with a claim in it still is (${loBad.map(x => x[0]).join(' | ')} / ${o1.join(' | ')} / ${o2.join(' | ')})`);
      const ybio = runChecks({ ...base, description: base.description + '\nLink in my bio.' }, ytOnlyD).find(f => f.check === 'money-link');
      ok(!!ybio && /Link in my bio/.test(ybio.message) && !runChecks({ ...base, description: base.description + '\nLink in my bio.' }, mdoc(aff)).some(f => f.check === 'money-link'),
        'R52: “link in my bio” in a YouTube-only Short\'s description is a look (YouTube has no bio); for both platforms Publishing judges it with the bio link');
      ok(moneyLineTexts(vY).length === 2 && moneyLineTexts(vY).every(l => !/https?:|www\./.test(l)) && /in my bio/.test(moneyLineTexts(vY)[1]) && !moneyLineTexts({ money: { kind: 'none' } }).length,
        'R52: moneyLineTexts gives the YouTube line and the TikTok line as it reads once the bio link is on, whatever the bio link is now');
      /* his answer changes the disclosure checks of a finished take at once (an outside change), named */
      const fin = { ...noSay, findings: runChecks(noSay, mdoc({ kind: '', product: '' })).map(f => preflightFinding({ ...f, variantId: noSay.id, version: noSay.version })) };
      ok(outsideState(fin, mdoc(aff)).why === 'Your answer to “What this Short earns from” changed' && outsideState(fin, mdoc({ kind: '', product: '' })).why === '',
        'R50: answering what the Short earns from runs its final checks again, and says why');
      /* R51: the open question is a look in Studio too; the product named in the caption counts; Tubeline's own money line is not
       * a line he wrote; link words in a both-platform Short are pointed out for TikTok while the bio link is not on */
      const un = runChecks(noSay, mdoc({ kind: '', product: '' })).filter(f => f.check === 'money-unset');
      ok(un.length === 1 && un[0].severity === SEVERITY.WARN && un[0].message === MONEY_UNSET_STUDIO && !runChecks(noSay, mdoc({ kind: 'none', product: '' })).some(f => f.check === 'money-unset') && moneyUnset({ money: { kind: '' } }) && !moneyUnset({ money: { kind: 'none' } }),
        `R51: not answered is one “Look at this” in Studio's final checks (never “All clear”); answered, it is gone (${un.map(f => f.message).join(' | ')})`);
      const inCap = { ...sc({ 0: base.scenes[0].text + ' ' + disc }), description: 'Telescope kit (demo) for the Moon at home.\n\n#moon' };
      ok(!mf(inCap, { kind: 'affiliate', product: 'Telescope kit (demo)' }, 'money-product').some(f => f.severity !== SEVERITY.INFO) && productNamedIn('A telescope KIT for you', { money: { product: 'Telescope kit (demo)' } }) && !productNamedIn('A telescope', { money: { product: 'Telescope kit (demo)' } }),
        'R51: the product named in the description (the caption on TikTok) is named: TikTok\'s policy accepts the text caption');
      const vm = { ...v(), money: aff }, line = MONEY.moneyLine?.(null, vm, 'youtube') || '';
      const withLine = { ...base, description: base.description.replace(/\n\n#/, `\n\n${line}\n\n#`) }, mine = (t, vv) => metaReview(t, seed.takes[0], vv).filter(m => m.own).map(m => m.sen);
      const reword = { ...base, description: base.description.replace(/\n\n#/, '\n\nThe plasma ball cures headaches. Paid link: I earn if you buy.\n\n#') };
      ok(!!line && tubelineMoneyLines(vm).length >= 3 && !mine(withLine, vm).length && mine(withLine, null).length === 2 && mine(reword, vm).length === 1 && mine(reword, vm)[0] === 'The plasma ball cures headaches.'
        && moneyLinesIn(withLine.description, vm).map(x => x.place).join() === 'channel,',
        `R51: “Add the money line” puts Tubeline's sentence in, which is not listed as a line he wrote; anything else he types stays his (${mine(withLine, null).join(' | ')} || ${mine(reword, vm).join(' | ')})`);
      const both = { ...mdoc(aff), profile: { ...doc.profile, platforms: ['youtube', 'tiktok'] }, money: { tiktokAccount: 'personal' }, shortsPlan: { ticks: {} } };
      const ytOnly = { ...both, profile: { ...both.profile, platforms: ['youtube'] } }, on = { ...both, money: { tiktokAccount: 'business', tiktokVerified: true }, shortsPlan: { ticks: { 'sp-tt-1000': 'x' } } };
      /* R52: choosing a business account (with the account-type step ticked) does not turn the bio link on: the look stays */
      const bizOnly = { ...both, money: { tiktokAccount: 'business' }, shortsPlan: { ticks: { 'sp-tt-account': 'x' } } }, bizNoStep = { ...both, money: { tiktokAccount: 'business', tiktokVerified: true }, shortsPlan: { ticks: { 'sp-tt-account': 'x' } } };
      const where = sc({ 0: base.scenes[0].text + ' The link is on my channel page.', 1: prod }), tlW = tiktokLinkTalk(where, vm, both);
      const tl = tiktokLinkTalk(early, vm, both), conn = sc({ 1: 'The link between tides and the Moon is gravity.' });
      ok(tlW?.n === 1 && /^On TikTok, scene 1 says “/.test(tlW.message) && /Your bio link is not on yet/.test(tlW.message) && /say nothing about a link on TikTok/.test(tlW.message) && tlW.message.length <= 300 && !tlW.disclosure
        && !!tl && !tiktokLinkTalk(early, vm, ytOnly) && !tiktokLinkTalk(early, vm, on) && !tiktokLinkTalk(early, { ...vm, money: { kind: 'none', product: '' } }, both) && !tiktokLinkTalk(conn, vm, both)
        && !!tiktokLinkTalk(early, vm, ytOnly, { tiktok: true }) && !!tiktokLinkTalk(early, vm, bizOnly) && !!tiktokLinkTalk(early, vm, bizNoStep),
        `R51/R52: a Short for both platforms whose words talk about a link is pointed out for TikTok while the bio link is not on (a business account alone, or verified without the bio step, is not on), with the Money route's rule (${tlW?.message})`);
      /* R52: the line that trips it is his disclosure: the look keeps the disclosure and offers it without the link words; following
       * that advice clears the look and Studio's money-said check still finds the disclosure (never "it never says so") */
      const fixedT = sc({ 0: base.scenes[0].text + ' ' + (tl?.alt || ''), 1: prod }), fw = mf(fixedT, aff, 'money-said');
      ok(tl?.disclosure === true && tl.alt === 'I earn a commission if you buy the plasma ball.' && /through my link/.test(tl.message) && /Keep the disclosure, without the link words: “I earn a commission if you buy the plasma ball\.”/.test(tl.message) && tl.message.length <= 300
        && tl.fix.length <= 200 && tl.reviewFix.length <= 200 && /as above/.test(tl.reviewFix)
        && !tiktokLinkTalk(fixedT, vm, both) && !fw.some(f => f.severity === SEVERITY.BLOCK) && fw.some(f => f.severity === SEVERITY.INFO) && !mf(fixedT, aff, 'money-product').some(f => f.severity !== SEVERITY.INFO),
        `R52: a disclosure with link words is offered without them, and that wording clears the TikTok look while still saying so (${tl?.message} || ${fw.map(f => f.severity + ': ' + f.message).join(' | ')})`);
      { const ownV = { ...v(), money: own }, ownT = sc({ 0: base.scenes[0].text + ' My own moon cards are linked in my bio.', 1: 'Moon cards show every phase.' }), to = tiktokLinkTalk(ownT, ownV, { ...both, videos: [ownV] });
        const ownFixed = sc({ 0: base.scenes[0].text + ' ' + (to?.alt || ''), 1: 'Moon cards show every phase.' });
        ok(to?.disclosure === true && to.alt === 'I sell the moon cards myself.' && !tiktokLinkTalk(ownFixed, ownV, { ...both, videos: [ownV] })
          && !runChecks(ownFixed, { ...doc, videos: [ownV] }).some(f => f.check === 'money-said' && f.severity === SEVERITY.BLOCK),
          `R52: an own-offer disclosure that says “linked in my bio” is offered as “${to?.alt}”, which clears the look and still says so`); }
      ok(moneyCheckName(mlT) === 'link viewers may not be able to tap' && moneyCheckName(ml[0]) === 'link viewers can\'t tap' && MONEY_CHECK_NAMES['money-unset'],
        'R51: a TikTok caption\'s link words are named “may not be able to tap”, as their message says (no TikTok page confirms it)'); }
    // R20: no brackets inside brackets in anything the checks write (they read as a sum, not as words)
    const nested =[...chk.flat().flatMap(f => [f.message, f.fix]), ...api.said].filter(x => /\([^()]*\(/.test(x));
    ok(!nested.length, `no finding has brackets inside brackets (${api.said.length} written in the journeys${nested.length ? ': ' + [...new Set(nested)].slice(0, 3).map(x => x.slice(0, 140)).join(' | ') : ''})`);
    const cut = [...new Set([...chk.flat().map(f => f.message), ...api.said].filter(x => /…$/.test(x)))];
    ok(!cut.length, `no finding is cut off at 300 characters, so what to do is always read${cut.length ? ' (' + cut.slice(0, 3).map(x => x.slice(-120)).join(' | ') + ')' : ''}`);
    return { ok: !fail.length, pass, fail, simSeconds: run.seconds, readyAt: run.readyAt, minutesDemo: est.minutesDemo };
  } finally { if (prev) SEEDS[seed.key] = prev; else delete SEEDS[seed.key]; }
}
/* A tiny stand-in for the store with the same rules for the actions the engine uses (no saving; the activity only as far as the engine reads it). */
function fakeStore(getDoc) {
  const vid = (id) => getDoc().videos.find(x => x.id === id), tk = (v, id) => v?.variants.find(x => x.id === id), said = [];
  const ACTIONS = {
    startProduction(id, variants) { const v = vid(id); v.variants = variants.map(t => variantRec(t)); v.stage = 'producing'; },
    patchStage(id, varId, stage, patch = {}, { log, cost } = {}) {
      const t = tk(vid(id), varId); if (!t) return;
      t.stages[stage] = stageState({ ...t.stages[stage], ...patch, updatedAt: iso() });
      if (log) t.log = [...t.log, { at: iso(), stage, kind: 'info', provider: '', message: '', ...log }];   // uncapped here so the check can count runs
      if (cost) t.costs = [...t.costs, costLine({ stage, ...cost })];
    },
    retryStage(id, varId, stage) { const t = tk(vid(id), varId); if (t?.stages[stage].status !== JOB.FAILED) return; t.stages[stage] = stageState({ ...t.stages[stage], status: JOB.QUEUED, error: '', reason: 'Retry asked for' }); },
    /* as store.setFindings: keeps a decision by check and scene (the loose key the engine works around in writeFindings) */
    setFindings(id, varId, findings) { said.push(...findings.flatMap(f => [f.message, f.fix])); const t = tk(vid(id), varId), key = (f) => f.check + '|' + (f.sceneId || f.claimId || f.message), old = new Map(t.findings.map(f => [key(f), f]));
      t.findings = findings.map(f => { const o = old.get(key(f)); return preflightFinding({ ...f, variantId: t.id, version: t.version, ...(o?.resolved ? { resolved: true, resolvedAt: o.resolvedAt, resolution: o.resolution } : {}) }); }); },
    /* as store.resolveFinding, with its line in the activity (pastDecisions reads it back) */
    resolveFinding(id, varId, fid, resolution = '') { const t = tk(vid(id), varId), f = t?.findings.find(x => x.id === fid); if (!f) return; f.resolved = true; f.resolvedAt = iso(); f.resolution = String(resolution).slice(0, 300);
      const d = getDoc(); d.audit = [...(d.audit || []), { id: 'ev_' + (d.audit || []).length, at: iso(), actor: 'owner', action: 'studio.finding_resolved', target: id, detail: `Take ${t.label}: ${f.message}${resolution ? ' (' + resolution + ')' : ''}`.slice(0, 400), link: `#/studio/${id}?take=${t.id}&finding=${f.id}`.slice(0, 120) }]; },
    setFactCheck(id, varId, { claims, links }) { const t = tk(vid(id), varId); if (Array.isArray(claims)) t.claims = claims.slice(0, 60).map(c => claimRec(c)); for (const sc of t.scenes) if (links?.[sc.id]) sc.claimIds = links[sc.id].slice(0, 6); },
    change(id, varId, kind, mutate) { const t = tk(vid(id), varId); if (!t) return false; const what = mutate(t); if (!what) return false; t.version++; t.history = [...t.history, { version: t.version, at: iso(), what, actor: 'owner' }];
      for (const s of DEPENDS[kind]) t.stages[s] = stageState({ ...t.stages[s], status: JOB.QUEUED, error: '', reason: what }); return true; },
    /* as store.setTakeMeta: the title, description or cover text, one new version (R26: "Save, I checked it" uses it) */
    setTakeMeta(id, varId, patch = {}) { return ACTIONS.change(id, varId, 'metadata', (t) => { const ks = []; for (const k of ['title', 'description']) if (typeof patch[k] === 'string' && patch[k] !== t[k]) { t[k] = patch[k]; ks.push(k); }
      if (patch.thumbnail) { t.thumbnail = { ...t.thumbnail, ...patch.thumbnail }; ks.push('cover text'); } return ks.length ? `Changed ${ks.join(', ')}` : ''; }); },
    /* as store.logAudit: one line in the activity, cut to the lengths contracts.auditEvent keeps */
    logAudit(actor, action, target, detail, link) { const d = getDoc(); d.audit = [...(d.audit || []), { id: 'ev_' + (d.audit || []).length, at: iso(), actor, action: String(action || '').slice(0, 60), target: String(target || '').slice(0, 80), detail: String(detail || '').slice(0, 400), link: String(link || '').slice(0, 120) }]; }
  };
  /* every finding message and fix written during the check, so one test can read them all (said) */
  return { get: getDoc, ACTIONS, said };
}
