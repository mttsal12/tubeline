/* export.js (Wave 7, builder A; docs/WAVE7-BRIEF.md sections 2 to 4, docs/WAVE7-SPIKE.md, docs/EXPORT.md): the video file engine.
 * A take's cut becomes a vertical MP4 video file (1080 x 1920, 30 frames a second) made on this device, in this browser: every
 * frame is drawn by time from player.js stillAt(take, t, {playing: true, motion: true}) ("the frame number is the clock"), encoded
 * by the browser's own H.264 encoder (VideoEncoder) and a sound track by its AAC-LC encoder (AudioEncoder), and written by
 * mp4mux.js. No libraries; the only reads are the workspace's own css/ and fonts/ files from the same site; nothing is uploaded.
 * The practice voice (speechSynthesis) can never go into a file: no browser lets a page record it.
 * On screen never "codec", "H.264", "AAC", "mux", "bitrate" (those words stay in code comments and docs/EXPORT.md).
 *
 * One function decides each fact; every screen renders from it:
 *   EXPORT                         the one file setting (engine: bumped only when the drawing of a file changes)
 *   framePlan(take, fps)           -> { fps, frames, sec, scenes: [{ i, id, start, end, first, last, hash }] } | null
 *   fileName(video, take, sound)   -> '<slug>-take-<label>-v<version>-<novoice|voice|audio>[-demo].mp4' (R62: the sound in the name)
 *   sizeEstimate(sec)              -> { bytes, words: 'about 50 MB (estimate)' }
 *   audioFit(audioSec, videoSec, { peak }) -> { fit: 'fits'|'long'|'short'|'silent', cutAt, silentSec, words }
 *   placeSound(plan, clips, mode)  -> { segments: [{ clipId, at, from, len, fadeOut }], gaps, cuts: [{ scene, over }], stale }
 *   sceneHash(scene)               -> 16 hex: the words of a scene (a recording made before they changed is "stale")
 *   filePicture(take)              -> 16 hex: everything the frames depend on, nothing they do not
 *   fileState(take)  -> { state: 'none'|'current'|'old', why: ''|'picture'|'sound'|'engine', rec, sameVersion, pending }
 *   fileWords(fs, take, doc)       -> { line, short, kind, quiet, because, keep, saved, held, hold, older, pending, canSave, demo }
 *   canSaveFile(doc, take)         R64: THE judge of whether Save to this computer exists (never in the demo); DEMO_FILE_WORDS
 *   holdFile(takeId, file)         R62: keeps a made file in this page's memory (until he makes a new one of that take, or the page
 *                                  is closed or reloaded); heldFile(take) -> that file or null: THE judge of whether it is still here
 *   canExport()                    -> Promise<{ ok, codec, audio, why }>
 *   exportCss({ tokens, player, fonts, fontData }) -> the <style> body of every frame (pure)
 *   frameStyle()                   -> Promise<string>: reads this site's css and fonts once per page, then exportCss
 *   renderFrame(take, t, { ctx, style, width, height }) -> Promise<stillAt result>: draws one frame on ctx
 *   soundFact(kind, { track, label }) -> the words of the file's Sound fact, true to what is in the file (rec.soundLabel)
 *   audioFileLabel(name, audioSec, videoSec, { peak }) R63: his audio file's Sound words, from audioFit (short, long, silent)
 *   fileSoundWords(rec)            R63: THE Sound fact of a made file on every screen (the note's soundLabel)
 *   madeFromWords(video, take, rec) R63: THE "Made from" words ("approved" only when the approved version is the file's)
 *   timeLeft({ marks, now, frame, frames, prevRate }) R63: "About N seconds left (estimate)" from the recent drawing speed
 *   makeFile(video, take, { sound, onProgress, signal }) -> Promise<{ blob, name, bytes, sec, frames, codec, audio, sound,
 *                                    soundLabel, soundKey, rec }>  (rec: ready for store.ACTIONS.markFileMade)
 *   selfCheck()                    -> { ok, pass, fail } (pure; acceptance check 1)
 *   browserCheck({ seconds = 2 })  -> Promise<{ ok, pass, fail, blob, name }> (in Chrome; acceptance check 2)
 *   clock(sec) '0:49', megabytes(bytes) '31.2 MB'
 *
 * makeFile's contract (for Studio):
 *   sound: the result of voiceover.js soundFor ({ kind, pcm: [L, R] Float32Array at 48 kHz, label, key }), or a choice
 *     ({ kind: 'none'|'voice'|'file', ... } or the string 'none'): a choice other than none is handed to voiceover.js soundFor with
 *     the take as it was when Make was pressed. None: digital silence of exactly frames x 1600 samples.
 *   onProgress({ phase: 'fonts'|'frames'|'sound'|'mux'|'done', frame, frames, scene, scenes, paused, fraction }), at most every
 *     250 ms (phase changes and pausing are always told).
 *   signal: an AbortSignal. Stop closes both encoders at once, drops every encoded byte and rejects with a DOMException named
 *     'AbortError' ("Stopped. Nothing was saved."). Any failure rejects with an Error whose message is the plain reason; never a
 *     half file.
 */
import { lookOf, stillAt, stillChecks, LOOP_CLASSES, FILE_FRAME } from './player.js';
import { when } from './ui.js';
import { buildMp4 } from './mp4mux.js';
import { canSaveFile, DEMO_FILE_WORDS } from './contracts.js';
/* R64 (the owner's rule: nothing from the demo is downloaded): THE judge of whether a made file may be saved to this computer, and
 * the demo's words for it. Defined in contracts.js (store.ACTIONS.noteFileSaved asks the same function); fileWords reads it. */
export { canSaveFile, DEMO_FILE_WORDS };

/** The one file setting. `engine` is bumped only when the drawing of a file changes (it is part of the picture fingerprint). */
export const EXPORT = Object.freeze({
  width: 1080, height: 1920, fps: 30, videoBitrate: 8_000_000, keyEvery: 30,
  codecs: Object.freeze(['avc1.640028', 'avc1.4d0028', 'avc1.42E028']),
  audioRate: 48000, audioChannels: 2, audioBitrate: 128000, audioCodec: 'mp4a.40.2', maxSec: 180, engine: 'w7-2'
});
/* engine history: w7-1 (R60, the first files); w7-2 (R61: each arrival drawn at the end of its frame's time on screen, so a cut's
 * frame is never dim; a range such as "0 to 1" kept on one line of a picture's words). A file of an older engine is "out of date". */
const TIMESCALE = 90000;                       // the video track's clock (ticks a second): 3000 ticks a frame at 30 fps
const SAMPLES_PER_FRAME = EXPORT.audioRate / EXPORT.fps;   // 1600 sound samples a frame
const FADE = 0.06;                             // seconds: the de-click fade where a recording is cut at its scene's end
/** R63: seconds of the fade-out where his audio file (or his one-go recording) still sounds at the video's end and is cut there: long
 *  enough to hear as a fade (a 60 ms de-click cut a voice off mid-word), short enough to keep his last words. Its words: CUT_FADE_WORDS. */
export const CUT_FADE = 0.75;
export const CUT_FADE_WORDS = 'fading it out over the last three quarters of a second';

/* The example project (seed 'moon'), for selfCheck only. production-demo.js loads the same module at start, so this costs nothing;
 * a missing seed never stops this module loading. */
let SEED = null;
export const seedReady = import('./seed/moon.js').then(m => { SEED = m?.SEED || null; }).catch(() => { SEED = null; });

/* the same "has a storyboard" rule as player.js stillAt (planned) */
const planned = (take) => !!take && (take.scenes || []).length > 0 && (take.stages?.storyboard?.status === 'done' || (take.stages?.storyboard?.version || 0) > 0);

/* FNV-1a 64-bit, as 16 hex characters */
function fnv64(text) {
  let h = 0xcbf29ce484222325n; const P = 0x100000001b3n, M = 0xffffffffffffffffn;
  for (const b of new TextEncoder().encode(String(text))) { h ^= BigInt(b); h = (h * P) & M; }
  return h.toString(16).padStart(16, '0');
}
/** The words of a scene as 16 hex characters: a recording whose sceneHash differs was made before the scene's words changed. */
export const sceneHash = (scene) => fnv64(String(scene?.text || ''));

/** The take's planned clock as frames: each scene lasts max(0.5, dur) s, in order (stillAt's clock); N = round(total x fps); the file
 *  lasts N / fps s. { fps, frames, sec, scenes: [{ i, id, start, end, first, last, hash }] } (first/last: frame numbers, inclusive;
 *  hash: sceneHash) or null (no storyboard). */
export function framePlan(take, fps = EXPORT.fps) {
  if (!planned(take)) return null;
  let total = 0;
  const raw = take.scenes.map((s, i) => { const start = total; total += Math.max(0.5, Number(s.dur) || 0); return { i, id: s.id, start, end: total, hash: sceneHash(s) }; });
  const frames = Math.round(total * fps);
  const scenes = raw.map((s) => ({ i: s.i, id: s.id, start: s.start, end: s.end, first: Math.min(frames - 1, Math.round(s.start * fps)), last: Math.min(frames - 1, Math.round(s.end * fps) - 1), hash: s.hash }));
  return { fps, frames, sec: frames / fps, scenes };
}
/* which scene frame n belongs to (index into plan.scenes) */
const sceneOfFrame = (plan, n) => { const i = plan.scenes.findIndex(s => n <= s.last); return i < 0 ? plan.scenes.length - 1 : i; };

/** <slug>-take-<label>-v<version>-<sound>[-demo].mp4: slug from the video's title (lower case, accents removed, only a-z, 0-9 and
 *  single hyphens, at most 50 characters cut at a hyphen, 'short' when empty); sound (R62): novoice | voice | audio, so two files of
 *  the same version with different sounds can be told apart. The same take, version and sound always give the same name. */
export const SOUND_IN_NAME = Object.freeze({ none: 'novoice', voice: 'voice', file: 'audio' });
export function fileName(video, take, sound = 'none') {
  let slug = String(video?.title || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug.length > 50) { const cut = slug.slice(0, 51), at = cut.lastIndexOf('-'); slug = (at > 0 ? cut.slice(0, at) : slug.slice(0, 50)).replace(/-+$/g, ''); }
  if (!slug) slug = 'short';
  const label = String(take?.label || 'a').toLowerCase().replace(/[^a-z0-9]/g, '') || 'a';
  const version = Math.max(1, Math.round(Number(take?.version) || 1));
  return `${slug}-take-${label}-v${version}-${SOUND_IN_NAME[sound] || SOUND_IN_NAME.none}${video?.demo ? '-demo' : ''}.mp4`;
}

/** sec x (video + sound rate) / 8 + 64 KB. Words in whole decimal MB, always labelled an estimate. */
export function sizeEstimate(sec) {
  const bytes = Math.round((Number(sec) || 0) * (EXPORT.videoBitrate + EXPORT.audioBitrate) / 8 + 64 * 1024);
  return { bytes, words: `about ${Math.max(1, Math.round(bytes / 1e6))} MB (estimate)` };
}

/** "0:49" (whole seconds) */
export const clock = (sec) => { const s = Math.round(Number(sec) || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Decimal megabytes as Finder shows them: "31.2 MB" */
export const megabytes = (bytes) => `${((Number(bytes) || 0) / 1e6).toFixed(1)} MB`;

/** How an audio file he chose fits the video (section 2c). Within 0.5 s: fits; longer: cut at the video's end fading out over CUT_FADE (0.75 s, R63);
 *  shorter by more than 1 s: the rest is silent; a peak under -60 dB (passed by the caller): silent. Nothing is ever stretched.
 *  (Shorter by 0.5 to 1 s counts as fitting: the brief names no note for it.) */
export function audioFit(audioSec, videoSec, { peak } = {}) {
  const a = Math.max(0, Number(audioSec) || 0), v = Math.max(0, Number(videoSec) || 0);
  if (peak != null && Number(peak) < 0.001) return { fit: 'silent', cutAt: null, silentSec: 0, words: 'This file seems to be silent.' };
  if (a > v + 0.5) return { fit: 'long', cutAt: v, silentSec: 0, words: `Your file is ${clock(a)} and the video is ${clock(v)}. The file will cut it off at ${clock(v)}, ${CUT_FADE_WORDS}.` };
  if (a < v - 1) { const gap = Math.round(v - a); return { fit: 'short', cutAt: null, silentSec: v - a, words: `Your file is ${clock(a)} and the video is ${clock(v)}. The last ${gap} ${gap === 1 ? 'second' : 'seconds'} will be silent.` }; }
  return { fit: 'fits', cutAt: null, silentSec: 0, words: `Fits: ${clock(a)} for a ${clock(v)} video.` };
}
/** R63: THE words for his audio file as the file's Sound fact, from audioFit (the same thresholds as the note under the choice):
 *  long: "Your file: long2min.wav, cut to 0:49"; short: "Your file: short20.wav (0:20; the last 29 seconds are silent)"; fits:
 *  "Your file: narration.mp3"; silent: "Your file: x.wav (it seems to be silent)". At most 120 characters (the note's soundLabel):
 *  a long name is shortened, never the clause. voiceover.js soundFor writes it into the file's note (soundLabel) when the file is
 *  made, and every screen shows it through fileSoundWords(rec). */
export function audioFileLabel(name, audioSec, videoSec, { peak } = {}) {
  const fit = audioFit(audioSec, videoSec, { peak }), a = Math.max(0, Number(audioSec) || 0);
  const gap = fit.fit === 'short' ? Math.round(fit.silentSec) : 0;
  const tail = fit.fit === 'long' ? `, cut to ${clock(videoSec)}` : fit.fit === 'short' ? ` (${clock(a)}; the last ${gap} ${gap === 1 ? 'second is' : 'seconds are'} silent)` : fit.fit === 'silent' ? ' (it seems to be silent)' : '';
  let n = String(name || '').trim() || 'audio file';
  const room = 120 - 'Your file: '.length - tail.length;
  if (n.length > room) n = n.slice(0, Math.max(1, room - 1)) + '…';
  return `Your file: ${n}${tail}`;
}

/** Where his recordings go on the video's timeline (section 2b). Never stretches or speeds up his voice; never moves the pictures.
 *  mode 'scene': each scene's recording (the one he chose with `chosen`, else the newest by `at`) starts at its scene's start and is
 *  cut at the scene's end with a 60 ms fade; a scene with none is silent (gaps); a recording longer than its scene is listed in cuts
 *  ({ scene: index, over: seconds }); one whose sceneHash differs from the scene's words now is listed in stale.
 *  mode 'whole' (all in one go) or 'file' (his audio file): one clip at 0:00, cut at the video's end (R63: fading out over CUT_FADE when sound still plays there, else the 60 ms de-click)
 *  (cuts: [{ scene: null, over }]). clip: { id, mode, sceneId, sceneHash, sec, lead (seconds of lead-in to drop), chosen, at,
 *  voiced (optional, on the same clock as sec: where his voice last sounds; a recording runs on in silence until it stops) }.
 *  A cut is reported only when sound runs past the end (the voiced part, when known): a recording that stops by itself 1.5 s after
 *  its scene is cut there with the fade, but says nothing is lost when that tail is silent (join lead, Wave 7).
 *  Segments: { clipId, at (s on the video), from (s into the clip), len (s), fadeOut (s, 0 when not cut) }. */
const SAID_GRACE = 0.05;   // seconds of sound past the end that still count as fitting (the 60 ms fade covers them)
/* how long the clip sounds after its lead-in: up to its voiced end when known, else all of it */
const said = (c, from, have) => { const v = Number(c.voiced); return Number.isFinite(v) && v > 0 ? Math.min(have, Math.max(0, v - from)) : have; };
export function placeSound(plan, clips = [], mode = 'scene') {
  const out = { segments: [], gaps: [], cuts: [], stale: [] };
  if (!plan?.scenes?.length) return out;
  const list = (Array.isArray(clips) ? clips : []).filter(c => c && c.id != null && Number(c.sec) > 0);
  const pick = (cs) => cs.find(c => c.chosen) || cs.slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))[0] || null;
  const r3 = (n) => Math.round(n * 1000) / 1000;
  if (mode === 'whole' || mode === 'file') {
    const c = pick(list.filter(x => (x.mode || mode) === mode));
    if (!c) { out.gaps = plan.scenes.map(s => s.i); return out; }
    const from = Math.max(0, Number(c.lead) || 0), have = Math.max(0, Number(c.sec) - from), len = Math.min(have, plan.sec), over = said(c, from, have) - plan.sec;
    /* R63: sound still playing at the video's end fades out over CUT_FADE (audible); a silent tail past the end only gets the de-click */
    out.segments.push({ clipId: c.id, at: 0, from: r3(from), len: r3(len), fadeOut: have - plan.sec > 1e-3 ? (over > SAID_GRACE ? Math.min(CUT_FADE, r3(len)) : FADE) : 0 });
    if (over > SAID_GRACE) out.cuts.push({ scene: null, over: r3(over) });
    return out;
  }
  for (const s of plan.scenes) {
    const c = pick(list.filter(x => (x.mode || 'scene') === 'scene' && x.sceneId === s.id));
    if (!c) { out.gaps.push(s.i); continue; }
    const room = s.end - s.start, from = Math.max(0, Number(c.lead) || 0), have = Math.max(0, Number(c.sec) - from), len = Math.min(have, room), over = said(c, from, have) - room;
    out.segments.push({ clipId: c.id, at: r3(s.start), from: r3(from), len: r3(len), fadeOut: have - room > 1e-3 ? FADE : 0 });
    if (over > SAID_GRACE) out.cuts.push({ scene: s.i, over: r3(over) });
    if (c.sceneHash && s.hash && c.sceneHash !== s.hash) out.stale.push(s.i);
  }
  return out;
}

/** Everything the frames depend on, nothing they do not (title, description, cover, voice, sources and pronunciations are left out). */
export function filePicture(take) {
  return fnv64(JSON.stringify([EXPORT.engine, take?.label || '', lookOf(take), (take?.scenes || []).map(s => [s.id, s.text, s.dur, s.visual])]));
}

/** THE one judge of whether the take's file is up to date (Studio, Publishing, Overview, RICHARD and the engine all call it, with
 *  the take alone). Sound (R61): the file is judged against the sound he chose for the take, take.sound (kept with the take:
 *  store.ACTIONS setTakeSound when he picks a sound or his recordings or audio file change in the recorder or chooser, and
 *  markFileMade). So every screen reads the same sound key from the same place. Deleting recordings in Settings does not change
 *  take.sound: the file on disk did not change, so it still matches. A take with no chosen sound (null) is not judged on sound.
 *  R62: a sound he picked that is not complete yet (his own voice with nothing recorded, or an audio file not chosen yet: kept with
 *  an empty key) is not judged either: Make could not make a different file yet, so the file he has still matches. `pending` names
 *  that sound ('voice' | 'file', '' otherwise). "No voice" is always complete.
 *  { soundKey } overrides take.sound (self checks only). Approval is not part of it. */
export function fileState(take, { soundKey } = {}) {
  const ch = take?.sound && typeof take.sound === 'object' ? take.sound : null;
  const pending = ch && ch.kind !== 'none' && !String(ch.key || '') ? ch.kind : '';
  const rec = take?.file || null;
  if (!rec) return { state: 'none', why: '', rec: null, sameVersion: false, pending };
  const sameVersion = rec.version === take.version;
  const want = soundKey != null ? soundKey : !ch || pending ? null : ch.kind === 'none' ? '' : String(ch.key || '');
  const why = rec.engine !== EXPORT.engine ? 'engine' : rec.picture !== filePicture(take) ? 'picture' : want != null && (rec.soundKey || '') !== want ? 'sound' : '';
  return { state: why ? 'old' : 'current', why, rec, sameVersion, pending };
}

/* ---------- R62: the made file, kept in this page's memory ----------
 * A made file stays here for the whole page session: leaving Studio, opening Publishing or another take and coming back still
 * offers Watch and Save to this computer. It goes only when he makes a new file of that take (its address is then let go), or when
 * the page is closed or reloaded (the browser lets go of it). Tubeline never stores the file anywhere: the workspace keeps only the
 * note (take.file). One file per take. */
const HELD = new Map();
/** Keep a made file for this page session. file: { blob, name, bytes, sec, frames, sound, soundLabel, noTrack, version, label,
 *  videoId, at } where `at` is the made-file note's time (take.file.at, store.ACTIONS.markFileMade): heldFile matches the note by it.
 *  Making a new file of the take replaces (and lets go of) the one before. Returns the kept file (with its `url`). */
export function holdFile(takeId, file) {
  if (!takeId || !file?.blob) return null;
  const was = HELD.get(takeId);
  if (was?.url && was.blob !== file.blob) { try { URL.revokeObjectURL(was.url); } catch { /* already gone */ } }
  const kept = { ...file, takeId, url: was?.blob === file.blob && was.url ? was.url : URL.createObjectURL(file.blob) };
  HELD.set(takeId, kept);
  return kept;
}
/** THE judge of whether the take's made file is still in this page (R62): the kept file whose note is the take's note now (same time
 *  and name), or null (never made on this page, the page was reloaded, or the note was replaced or removed). Reading changes nothing. */
export function heldFile(take) {
  const rec = take?.file, f = take?.id ? HELD.get(take.id) : null;
  if (!rec || !f || !f.at || f.at !== rec.at || f.name !== rec.name) return null;
  return f;
}
/** Whether this page keeps a file under this take id at all, whatever its note says (self checks: never replace a real one). */
export const keepsFileFor = (takeId) => HELD.has(takeId);
/** Let go of a take's kept file (self checks; never called by rendering). Returns whether one was kept. */
export function releaseFile(takeId) {
  const f = HELD.get(takeId); if (!f) return false;
  try { URL.revokeObjectURL(f.url); } catch { /* already gone */ }
  HELD.delete(takeId); return true;
}
/** R62: the same few words every screen uses for "kept only until the page is closed or reloaded" */
export const HOLD_WORDS = 'Tubeline keeps it only until this page is closed or reloaded';

const SOUND_SHORT = { none: 'no voice', voice: 'your own voice', file: 'your audio file' };
/* R61: the sound chosen now, in the words of Studio's choice (quoted), when it differs from the file's */
const SOUND_NOW = { none: '“No voice: pictures and captions only”', voice: '“My own voice, recorded here”', file: '“An audio file I made”' };
/** The words for a fileState result: { line, short, kind, quiet, because, keep, saved, held, hold, older, pending }. Times in his
 *  time zone (ui.when).
 *  line: the state line every screen shows; short: "File made" | "No file yet" | "File out of date"; kind: 'ok' | 'idle' | 'warn';
 *  quiet: the "Still matches" note when only things outside the picture changed ('' otherwise; also at the end of line);
 *  because: why it is out of date, for "The video file is out of date: [because]." ('' when not);
 *  keep (current only): where the file is now, for screens that don't show the file's Save button (Publishing, Overview, RICHARD);
 *  saved: whether he pressed Save to this computer; held (R62): heldFile(take) says the file is still in this page;
 *  hold (held only): the sentence beside the file's Save button (Studio's card and the ready dialog);
 *  older (old and held): the label for the older file still in this page; pending (current only): the sound he picked that is not
 *  complete yet, and why the file still matches. opts.held overrides heldFile (self checks only). */
export function fileWords(fs, take, doc, opts = {}) {
  const r = fs?.rec;
  const held = opts.held != null ? !!opts.held : !!(r && heldFile(take));
  /* R64: in the demo there is no Save at all (canSaveFile): every sentence below has a demo version that never asks him to save */
  const canSave = opts.canSave != null ? !!opts.canSave : canSaveFile(doc, take), demo = !canSave;
  if (!fs || fs.state === 'none' || !r) return { line: 'No video file made yet.', short: 'No file yet', kind: 'idle', quiet: '', because: '', keep: '', saved: false, held: false, hold: '', older: '', pending: '', canSave, demo };
  const saved = !demo && !!r.savedAt;
  const D = DEMO_FILE_WORDS;
  const hold = !held ? '' : demo ? `${D.watch} ${HOLD_WORDS}. ${D.card}` : saved ? `${HOLD_WORDS}.` : `${HOLD_WORDS}, so save it to this computer.`;
  if (fs.state === 'current') {
    const quiet = fs.sameVersion ? '' : `Still matches: since the file was made only the title, description or cover changed (version ${r.version} to ${take?.version}); none of them is in the picture.`;
    /* keep: where the file is now, for a screen that does not show its Save button; one sentence for all (R62: held in this page) */
    const keep = demo
      ? (held ? `${D.watch} You can watch it on Studio's Video file card until this page is closed or reloaded. ${D.elsewhere}`
        : `${D.watch} This page no longer has it (Tubeline keeps a file only until the page is closed or reloaded): make it again in Studio to watch it. ${D.elsewhere}`)
      : held
      ? (saved ? 'It is also still in this page until the page is closed or reloaded: you can save it again from Studio\'s Video file card.' : `It is not saved yet: press Save to this computer on Studio's Video file card. ${HOLD_WORDS}.`)
      : saved ? 'Tubeline doesn\'t keep the file: it is wherever you saved it.' : 'It was made but not saved, and this page no longer has it (Tubeline keeps a file only until the page is closed or reloaded). Make it again to save it.';
    /* R62: a sound he picked but can't use yet (nothing recorded, no audio file chosen) does not make the file out of date */
    const PEND = { voice: 'Record your voice first', file: 'Choose an audio file first' };
    const pending = fs.pending && fs.pending !== r.sound && PEND[fs.pending] ? `${PEND[fs.pending]}; the file you made (${SOUND_SHORT[r.sound] || 'no voice'}) still matches until you make it again.` : '';
    return { line: `File made ${when(r.at, doc)}: ${r.name}, ${megabytes(r.bytes)}, ${clock(r.sec)}, ${SOUND_SHORT[r.sound] || 'no voice'}.${quiet ? ' ' + quiet : ''}`, short: 'File made', kind: 'ok', quiet, because: '', keep, saved, held, hold, older: '', pending, canSave, demo };
  }
  const moved = Number(take?.version) !== Number(r.version);
  /* R62: the version clause only when the version changed (a sound-only change shows the same version) */
  const shows = moved ? ` (it shows version ${r.version})` : '';
  let line, because;
  if (fs.why === 'engine') { because = 'Tubeline has changed how video files are drawn since it was made'; line = `Out of date: Tubeline has changed how video files are drawn since this file was made (it shows version ${r.version}). Make it again.`; }
  else if (fs.why === 'sound') {
    /* R61: say plainly what changed: another kind of sound is chosen now, another audio file, or other recordings */
    const now = take?.sound && typeof take.sound === 'object' ? take.sound.kind : '';
    if (now && now !== r.sound) { because = `it was made with ${SOUND_SHORT[r.sound] || 'no voice'}, but you have now chosen ${SOUND_NOW[now]}`; line = `Out of date: this file was made with ${SOUND_SHORT[r.sound] || 'no voice'}, but you have now chosen ${SOUND_NOW[now]}${shows}. Make it again.`; }
    else if (now === 'file') { because = 'it was made with an audio file you have since replaced'; line = `Out of date: this file was made with an audio file you have since replaced${shows}. Make it again.`; }
    else if (now === 'voice') { because = 'your chosen recordings have changed since it was made'; line = `Out of date: your chosen recordings have changed since this file was made${shows}. Make it again.`; }
    else { because = 'the sound you chose has changed since it was made'; line = `Out of date: the sound you chose has changed since this file was made${shows}. Make it again.`; }
  }
  else if (moved) { because = `it shows version ${r.version}; the take is now version ${take?.version} and its scenes changed`; line = `Out of date: the file shows version ${r.version}; the take is now version ${take?.version} and its scenes changed. Make it again.`; }
  else { because = 'the take\'s scenes changed since it was made'; line = `Out of date: the take's scenes changed since this file was made (version ${r.version}). Make it again.`; }
  /* R62: the older file is still in this page: he may still watch or save it, clearly as the older file */
  const older = !held ? '' : demo
    ? `The older file (version ${r.version}, ${SOUND_SHORT[r.sound] || 'no voice'}) is still here: you can watch it, but it doesn't match the take now. ${D.watch} ${HOLD_WORDS}.`
    : `The older file (version ${r.version}, ${SOUND_SHORT[r.sound] || 'no voice'}) is still here: you can watch or save it, but it doesn't match the take now. ${HOLD_WORDS}.`;
  return { line, short: 'File out of date', kind: 'warn', quiet: '', because, keep: '', saved, held, hold, older, pending: '', canSave, demo };
}

/* the encoder settings, probed and used alike */
const videoConfig = (codec) => ({ codec, width: EXPORT.width, height: EXPORT.height, bitrate: EXPORT.videoBitrate, framerate: EXPORT.fps, latencyMode: 'quality', avc: { format: 'avc' } });
const audioConfig = () => ({ codec: EXPORT.audioCodec, sampleRate: EXPORT.audioRate, numberOfChannels: EXPORT.audioChannels, bitrate: EXPORT.audioBitrate });
const CANT = "This browser can't make video files. Use Chrome on your Mac.";
const FONT_FAIL = "The captions' font did not load. Reload the page and try again.";
/** Can this browser make the file? Probes the full setting strings in order (the spike found the short form reported wrongly). */
export async function canExport() {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return { ok: false, codec: '', audio: false, why: CANT };
  let codec = '';
  for (const c of EXPORT.codecs) {
    try { const r = await VideoEncoder.isConfigSupported(videoConfig(c)); if (r?.supported) { codec = c; break; } } catch { /* try the next one */ }
  }
  if (!codec) return { ok: false, codec: '', audio: false, why: CANT };
  let audio = false;
  try { audio = typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined' && !!(await AudioEncoder.isConfigSupported(audioConfig()))?.supported; } catch { audio = false; }
  return { ok: true, codec, audio, why: '' };
}

/* ---------- the frames' style ---------- */
/* Top-level CSS statements: [{ head, body, rule }] (body: the text inside the braces; rule: the whole statement). Comments removed. */
function cssItems(css) {
  const s = String(css || '').replace(/\/\*[\s\S]*?\*\//g, ''), out = [];
  let i = 0;
  while (i < s.length) {
    const open = s.indexOf('{', i); if (open < 0) break;
    const semi = s.indexOf(';', i);
    if (semi >= 0 && semi < open && /^\s*@/.test(s.slice(i, semi))) { out.push({ head: s.slice(i, semi).trim(), body: null, rule: s.slice(i, semi + 1).trim() }); i = semi + 1; continue; }
    let depth = 0, j = open;
    for (; j < s.length; j++) { if (s[j] === '{') depth++; else if (s[j] === '}' && --depth === 0) break; }
    out.push({ head: s.slice(i, open).trim(), body: s.slice(open + 1, j), rule: s.slice(i, j + 1).trim() });
    i = j + 1;
  }
  return out;
}
const isPausedRule = (head) => /\.pl\.is-paused\b/.test(head) && !/\.pl-hint/.test(head);
/** The <style> body of every frame (pure): the three type and easing tokens from tokens.css; all of player.css with the
 *  prefers-reduced-motion:no-preference wrapper unwrapped (its rules kept, the ".pl.is-paused ..." rule dropped), every
 *  prefers-reduced-motion:reduce and prefers-reduced-transparency:reduce block removed and the ".pv.pv-still *" rule removed; and
 *  fonts.css with each url(../fonts/x.woff2) replaced by a data: address of that font (fontData: { 'x.woff2': base64 }).
 *  So a file never depends on his device's Reduce motion or Reduce transparency settings. Throws if a font is missing. */
export function exportCss({ tokens = '', player = '', fonts = '', fontData = {} } = {}) {
  const root = /:root\s*\{([^}]*)\}/.exec(String(tokens).replace(/\/\*[\s\S]*?\*\//g, ''));
  const vars = ['--display', '--body', '--ease'].map(k => { const m = root && new RegExp(`${k}\\s*:\\s*([^;]+);`).exec(root[1]); return m ? `${k}:${m[1].trim()}` : ''; }).filter(Boolean);
  const keep = [];
  for (const it of cssItems(player)) {
    const h = it.head.replace(/\s+/g, '');
    if (it.body != null && /^@media\(prefers-reduced-motion:no-preference\)$/.test(h)) { for (const x of cssItems(it.body)) if (!isPausedRule(x.head)) keep.push(x.rule); continue; }
    if (/^@media.*prefers-reduced-(motion:reduce|transparency:reduce)/.test(h)) continue;
    if (/^\.pv\.pv-still\*$/.test(h)) continue;
    if (it.body != null && !it.head.startsWith('@') && isPausedRule(it.head)) continue;
    keep.push(it.rule);
  }
  const missing = [];
  const fontCss = String(fonts).replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\(\s*['"]?(?:\.\.\/fonts\/|fonts\/)?([\w.-]+\.woff2)['"]?\s*\)/g, (m, name) => {
    if (!fontData[name]) { missing.push(name); return m; }
    return `url(data:font/woff2;base64,${fontData[name]})`;
  });
  if (missing.length) throw new Error(`The captions' font did not load (${missing.join(', ')}). Reload the page and try again.`);
  return `:root{${vars.join(';')}}\n${fontCss.trim()}\n${keep.join('\n')}`;
}
/* the four font files fonts.css names */
const FONT_FILES = ['bricolage-latin.woff2', 'bricolage-latin-ext.woff2', 'instrument-sans-latin.woff2', 'instrument-sans-latin-ext.woff2'];
async function base64Of(buf) {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}
let STYLE = null, STYLE_TEXT = '';
/** The frames' style for this page (read once): css/tokens.css, css/player.css, css/fonts.css and the four fonts, from this site
 *  only (same-origin fetch, relative to this file), then exportCss. About 200 KB; no cost per frame. */
export function frameStyle() {
  if (!STYLE) {
    const at = (p) => new URL(p, import.meta.url).href;
    const text = (p) => fetch(at(p), { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error(`${p} could not be read (${r.status})`); return r.text(); });
    const bin = (p) => fetch(at(p), { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error(`${p} could not be read (${r.status})`); return r.arrayBuffer(); });
    STYLE = Promise.all([text('../css/tokens.css'), text('../css/player.css'), text('../css/fonts.css'), ...FONT_FILES.map(f => bin('../fonts/' + f).then(base64Of))])
      .then(([tokens, player, fonts, ...b64]) => { const fontData = {}; FONT_FILES.forEach((f, i) => { fontData[f] = b64[i]; }); STYLE_TEXT = exportCss({ tokens, player, fonts, fontData }); return STYLE_TEXT; })
      .catch((e) => { STYLE = null; console.warn('export.js: the frame style could not be read', e); throw new Error(FONT_FAIL); });
  }
  return STYLE;
}

/* ---------- one frame ---------- */
/** Draws the take's frame at t seconds on ctx (a 2D context), width x height (1080 x 1920 for the file). The frame is stillAt's
 *  playing frame with the frames' style inside it, drawn as an image (an SVG drawn as an image cannot see the page's CSS; it is
 *  decoded on the page: createImageBitmap cannot decode an SVG Blob and a worker cannot decode SVG). Returns the stillAt result. */
export async function renderFrame(take, t, { ctx, style, width = EXPORT.width, height = EXPORT.height } = {}) {
  const f = stillAt(take, t, { playing: true, motion: true, frame: 1 / EXPORT.fps });
  if (!f) throw new Error('This take has no cut to draw yet.');
  const css = String(style || '').replace(/\]\]>/g, '');
  const svg = f.svg.replace(/^<svg /, `<svg width="${width}" height="${height}" `).replace(/^(<svg [^>]*>)/, `$1<style><![CDATA[${css}]]></style>`);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image(width, height);
    img.decoding = 'sync';
    img.src = url;
    await img.decode();
    ctx.drawImage(img, 0, 0, width, height);
  } finally { URL.revokeObjectURL(url); }
  return f;
}

/* ---------- making the file ---------- */
const FONT_FACES = ['700 40px "Bricolage Grotesque"', '800 40px "Bricolage Grotesque"', '500 20px "Instrument Sans"', '600 20px "Instrument Sans"'];
const stopped = () => new DOMException('Stopped. Nothing was saved.', 'AbortError');
/* one turn of the page between frames: scheduler.yield where it exists, else a MessageChannel turn (never a timer) */
const yieldPage = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }));
const snapshot = (x) => { try { return structuredClone(x); } catch { return JSON.parse(JSON.stringify(x)); } };
/* an encoder's decoder settings (an ArrayBuffer or a view of one) as our own copy of the bytes */
const bytesOf = (d) => d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));
const SOUND_LABEL = { voice: 'Your voice', file: 'Your audio file' };
/** The words of the file's Sound fact (R61: a file fact, so it says what is IN the file). Every file of "No voice" carries a sound
 *  track of digital silence (the brief's decision: a silent track is the usual, safe shape), so it is not "no sound": it is "a silent
 *  sound track". A file this browser could not give a sound track has none at all, whatever was chosen. His voice or audio file:
 *  voiceover.js soundFor's label ("Your voice, recorded scene by scene", "Your file: narration.mp3, cut to 0:49"). makeFile stores
 *  it as rec.soundLabel; the finished state and the card render that. */
export function soundFact(kind, { track = true, label = '' } = {}) {
  if (!track) return 'No sound track at all (this browser can\'t add one)';
  if (kind !== 'voice' && kind !== 'file') return 'No voice: a silent sound track, with the pictures and captions';
  return String(label || SOUND_LABEL[kind]).slice(0, 120);
}
/** R63: THE Sound fact of a made file, for every screen that shows it (Studio's card and older-file block, the ready dialog,
 *  Publishing's "Sound in the video file"): the note's soundLabel (written by makeFile from soundFact and, for his audio file,
 *  audioFileLabel), without its end stop; a note with no label gets soundFact of its kind. rec: take.file, or a held file. */
export function fileSoundWords(rec) {
  if (rec?.noTrack === true) return soundFact(rec?.sound, { track: false });
  const lab = String(rec?.soundLabel || '').trim().replace(/[.\s]+$/, '');
  return lab || soundFact(rec?.sound || 'none');
}
/** R63: THE "Made from" words of a made file: which take and version it shows, and whether THAT version is the approved one now.
 *  Approval belongs to a version (any change of the take takes it back, store.js change), so the file's version is approved only
 *  when its take is the approved take and the take is still at the file's version. rec: { version } (take.file or a held file);
 *  take: the take now; video: its video (approvedVariantId).
 *    "Take A, version 3, approved" | "Take A, version 1 (not the approved version: version 3 is)" | "Take A, version 1, not approved yet" */
export function madeFromWords(video, take, rec) {
  const ver = Math.max(1, Math.round(Number(rec?.version) || 1)), label = take?.label || rec?.label || '?', head = `Take ${label}, version ${ver}`;
  const approvedTake = !!take && !!video && video.approvedVariantId === take.id;
  if (approvedTake && Number(take.version) === ver) return `${head}, approved`;
  if (approvedTake) return `${head} (not the approved version: version ${take.version} is)`;
  return `${head}, not approved yet`;
}
/** R63: the live "About N seconds left (estimate)" while the pictures are drawn, from the RECENT drawing speed (the last ~3 s of
 *  frames, smoothed), so it follows the computer when it slows down. marks: [{ t (ms), frame }] newest last, kept by the caller;
 *  now: ms; the rate is measured up to now, so while no frame comes the figure rises instead of falling. prevRate: the last smoothed
 *  rate (or null); startFrame: the first frame drawn since it started or carried on (the marks may be trimmed). Needs 30 frames
 *  since then and 1 s of marks. -> { rate, secs, words } | null. Pure. */
export const LEFT_WINDOW = 3000;
export function timeLeft({ marks = [], now, frame, frames, prevRate = null, startFrame = null } = {}) {
  const ms = (Array.isArray(marks) ? marks : []).filter(m => m && Number.isFinite(m.t) && Number.isFinite(m.frame));
  if (ms.length < 2) return null;
  const end = Number.isFinite(now) ? now : ms[ms.length - 1].t, last = ms[ms.length - 1];
  const inWin = ms.filter(m => end - m.t <= LEFT_WINDOW), first = inWin.length >= 2 ? inWin[0] : ms[ms.length - 2];
  const span = (end - first.t) / 1000, done = last.frame - first.frame;
  if (span < 1 || last.frame - (Number.isFinite(startFrame) ? startFrame : ms[0].frame) < 30) return null;
  const raw = Math.max(0, done) / span;
  const rate = prevRate > 0 ? 0.6 * prevRate + 0.4 * raw : raw;
  const secs = Math.max(1, Math.round((Math.max(0, frames - frame)) / Math.max(0.2, rate) + 1));
  const mins = Math.round(secs / 60);
  const words = secs > 1800 ? 'Drawing is very slow just now (this device is busy). The time left shows again once it speeds up (estimate).'
    : secs > 90 ? `About ${mins} minutes left (estimate)` : `About ${secs} ${secs === 1 ? 'second' : 'seconds'} left (estimate)`;
  return { rate, secs, words };
}

/** Makes the video file of the take (see the contract at the top). The take is copied first, so a change made while the file is
 *  being made does not reach it (rec.version says which version the file shows). */
export async function makeFile(video, take, { sound = null, onProgress = null, signal = null } = {}) {
  return encodeTake(video, take, { sound, onProgress, signal });
}

/* the engine behind makeFile and browserCheck (seconds: a shorter file of the take's opening, for the check only) */
async function encodeTake(video, take0, { sound = null, onProgress = null, signal = null, seconds = null } = {}) {
  const take = snapshot(take0);
  const plan0 = framePlan(take);
  if (!plan0) throw new Error("This take's cut is not made yet, so there is nothing to draw.");
  if (plan0.sec > EXPORT.maxSec) throw new Error('Over 3 minutes: YouTube would not count it as a Short. Shorten the take first.');
  const N = seconds ? Math.min(plan0.frames, Math.max(1, Math.round(seconds * EXPORT.fps))) : plan0.frames;
  const plan = { ...plan0, frames: N, sec: N / EXPORT.fps };
  if (signal?.aborted) throw stopped();
  let lastTell = 0, phase = '';
  const tell = (p, force = false) => {
    if (typeof onProgress !== 'function') return;
    const now = performance.now();
    if (!force && p.phase === phase && now - lastTell < 250) return;
    lastTell = now; phase = p.phase;
    try { onProgress({ frames: N, scenes: plan.scenes.length, paused: false, ...p }); } catch { /* the screen's problem, not the file's */ }
  };

  /* 1. the fonts: the captions are measured in the page's font, so a file is never made in the fallback font */
  tell({ phase: 'fonts', fraction: 0 }, true);
  const can = await canExport();
  if (!can.ok) throw new Error(can.why || CANT);
  if (typeof document !== 'undefined' && document.fonts) {
    try { await Promise.all(FONT_FACES.map(f => document.fonts.load(f))); } catch { /* checked below */ }
    if (!FONT_FACES.every(f => document.fonts.check(f))) throw new Error(FONT_FAIL);
  }
  const style = await frameStyle();
  if (signal?.aborted) throw stopped();
  tell({ phase: 'fonts', fraction: 1 }, true);

  /* the sound, decided before any frame is drawn (a recording that cannot be read stops here, with nothing made) */
  let snd = null;
  const kind = typeof sound === 'string' ? sound : sound?.kind || 'none';
  if (sound && typeof sound === 'object' && Array.isArray(sound.pcm)) snd = sound;
  else if (kind !== 'none') {
    const VO = await import('./voiceover.js');
    if (typeof VO.soundFor !== 'function') throw new Error('Your recordings could not be read on this page. Reload it and try again.');
    snd = await VO.soundFor(take, typeof sound === 'object' ? { ...sound, frames: plan0.frames } : { kind, frames: plan0.frames });
  }
  const sKind = snd?.kind && snd.kind !== 'none' && snd.pcm ? snd.kind : 'none';
  if (signal?.aborted) throw stopped();

  /* 2. the encoders */
  let failure = null, broke = null;
  const broken = new Promise((r) => { broke = r; });
  const fail = (e) => { if (!failure) { failure = e instanceof Error ? e : new Error(String(e)); broke(); } };
  const vSamples = []; let avcC = null;
  const ve = new VideoEncoder({
    output: (c, meta) => {
      if (meta?.decoderConfig?.description) avcC = bytesOf(meta.decoderConfig.description);
      const d = new Uint8Array(c.byteLength); c.copyTo(d);
      vSamples.push({ data: d, key: c.type === 'key', ts: c.timestamp, cdur: c.duration || Math.round(1e6 / EXPORT.fps) });
    },
    error: (e) => { console.warn('export.js: VideoEncoder error', e); fail(new Error('The pictures could not be turned into a video file on this device.')); }
  });
  let ae = null;
  const aSamples = []; let asc = null;
  const closeAll = () => { for (const e of [ve, ae]) { try { if (e && e.state !== 'closed') e.close(); } catch { /* already closed */ } } };
  const onAbort = () => { closeAll(); broke(); };
  signal?.addEventListener('abort', onAbort, { once: true });
  const check = () => { if (signal?.aborted) throw stopped(); if (failure) throw failure; };
  try {
    ve.configure(videoConfig(can.codec));
    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(EXPORT.width, EXPORT.height) : Object.assign(document.createElement('canvas'), { width: EXPORT.width, height: EXPORT.height });
    const ctx = canvas.getContext('2d', { alpha: false });
    const dequeued = () => Promise.race([new Promise((r) => ve.addEventListener('dequeue', r, { once: true })), broken]);

    /* 3. every frame, drawn by time */
    for (let n = 0; n < N; n++) {
      check();
      if (typeof document !== 'undefined' && document.hidden) {
        tell({ phase: 'frames', frame: n, scene: sceneOfFrame(plan, n), paused: true, fraction: n / N }, true);
        await new Promise((res) => {
          const go = () => { if (!document.hidden || signal?.aborted || failure) { document.removeEventListener('visibilitychange', go); signal?.removeEventListener('abort', go); res(); } };
          document.addEventListener('visibilitychange', go); signal?.addEventListener('abort', go); broken.then(go);
        });
        check();
        tell({ phase: 'frames', frame: n, scene: sceneOfFrame(plan, n), paused: false, fraction: n / N }, true);
      }
      await renderFrame(take, n / EXPORT.fps, { ctx, style, width: EXPORT.width, height: EXPORT.height });
      check();
      const frame = new VideoFrame(canvas, { timestamp: Math.round(n * 1e6 / EXPORT.fps), duration: Math.round(1e6 / EXPORT.fps) });
      try { ve.encode(frame, { keyFrame: n % EXPORT.keyEvery === 0 }); } finally { frame.close(); }   // close at once: 8.3 MB each
      while (ve.encodeQueueSize > 8 && !failure && !signal?.aborted) await dequeued();
      tell({ phase: 'frames', frame: n, scene: sceneOfFrame(plan, n), fraction: (n + 1) / N });
      await yieldPage();
    }
    check();
    await Promise.race([ve.flush(), broken]);
    check();
    ve.close();
    if (!avcC || vSamples.length !== N) throw new Error(`Only ${vSamples.length} of ${N} frames came out of this device's video maker.`);

    /* 4. the sound: his voice or file, else digital silence, exactly N x 1600 samples, 48 kHz stereo */
    tell({ phase: 'sound', fraction: 0 }, true);
    let hasAudio = false;
    if (can.audio) {
      const total = N * SAMPLES_PER_FRAME;
      const pcm = [0, 1].map((ch) => { const out = new Float32Array(total), src = snd?.pcm?.[ch] || snd?.pcm?.[0]; if (src && sKind !== 'none') out.set(src.length > total ? src.subarray(0, total) : src); return out; });
      ae = new AudioEncoder({
        output: (c, meta) => {
          if (meta?.decoderConfig?.description) asc = bytesOf(meta.decoderConfig.description);
          const d = new Uint8Array(c.byteLength); c.copyTo(d); aSamples.push({ data: d, dur: 1024 });
        },
        error: (e) => { console.warn('export.js: AudioEncoder error', e); fail(new Error('The sound could not be added on this device.')); }
      });
      ae.configure(audioConfig());
      const BLOCK = 4800;
      for (let s = 0; s < total; s += BLOCK) {
        check();
        const n = Math.min(BLOCK, total - s), data = new Float32Array(n * 2);
        data.set(pcm[0].subarray(s, s + n), 0); data.set(pcm[1].subarray(s, s + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: EXPORT.audioRate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(s * 1e6 / EXPORT.audioRate), data });
        try { ae.encode(ad); } finally { ad.close(); }
        if (ae.encodeQueueSize > 16) await Promise.race([new Promise((r) => ae.addEventListener('dequeue', r, { once: true })), broken]);
        if ((s / BLOCK) % 50 === 0) { tell({ phase: 'sound', fraction: s / total }); await yieldPage(); }
      }
      await Promise.race([ae.flush(), broken]);
      check();
      ae.close();
      hasAudio = aSamples.length > 0 && !!asc;
    }

    /* 5. durations from the timestamps (the spike's loop), then the file */
    tell({ phase: 'mux', fraction: 0 }, true);
    vSamples.sort((a, b) => a.ts - b.ts);
    vSamples.forEach((s, i) => { const nx = vSamples[i + 1]; s.dur = Math.round(((nx ? nx.ts : s.ts + s.cdur) - s.ts) * TIMESCALE / 1e6); });
    const blob = buildMp4({
      video: { width: EXPORT.width, height: EXPORT.height, timescale: TIMESCALE, avcC, samples: vSamples },
      audio: hasAudio ? { sampleRate: EXPORT.audioRate, channels: EXPORT.audioChannels, asc, samples: aSamples } : null
    });
    check();
    /* what is IN the file: with no sound track (this browser can't add one) his voice or audio file is not in it either */
    const inFile = hasAudio ? sKind : 'none';
    const name = fileName(video, take, inFile);   // R62: the sound is in the name
    const soundLabel = soundFact(inFile, { track: hasAudio, label: snd?.label });
    const soundKey = inFile === 'none' ? '' : String(snd?.key || '').slice(0, 16);
    const rec = {
      version: Math.max(1, Math.round(Number(take.version) || 1)), picture: filePicture(take), engine: EXPORT.engine, name, bytes: blob.size, sec: plan.sec,
      width: EXPORT.width, height: EXPORT.height, fps: EXPORT.fps, codec: can.codec, sound: inFile, soundLabel, soundKey, demo: !!(video?.demo || take?.demo)
    };
    tell({ phase: 'done', fraction: 1 }, true);
    return { blob, name, bytes: blob.size, sec: plan.sec, frames: N, codec: can.codec, audio: hasAudio, sound: inFile, soundLabel, soundKey, rec };
  } catch (e) {
    closeAll();
    vSamples.length = 0; aSamples.length = 0;
    if (signal?.aborted || e?.name === 'AbortError') throw stopped();
    if (e?.name === 'QuotaExceededError' || /memory/i.test(String(e?.message))) throw new Error('This device ran out of memory. Close other tabs and try again.');
    throw e instanceof Error ? e : new Error(String(e));
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}

/* ---------- checks ---------- */
const exampleTakes = () => (SEED?.takes || []).slice(0, 3).map((x, i) => ({ ...snapshot(x), id: `check_${i}`, version: 1, stages: { storyboard: { status: 'done', version: 1 }, assembly: { status: 'done', version: 1 } } }));

/** The pure checks (acceptance check 1): framePlan, fileName, sizeEstimate, audioFit, placeSound, filePicture, fileState, fileWords,
 *  exportCss (on a small copy of player.css's shapes, and on the real frame style when frameStyle() has been read on this page),
 *  and player.js stillChecks on the example's Take A. Changes nothing anywhere. */
export function selfCheck() {
  const pass = [], fail = [], ok = (cond, what) => (cond ? pass : fail).push(what);
  try {
    const takes = exampleTakes();
    ok(takes.length === 3, `the example project's three takes are loaded (${takes.length}${takes.length ? '' : ': it loads with the page; run this again in a moment'})`);
    for (const t of takes) { const p = framePlan(t); ok(p && p.frames === 1470 && Math.abs(p.sec - 49) < 1e-9 && p.scenes[p.scenes.length - 1].last === 1469, `framePlan: Take ${t.label} is ${p?.frames} frames, ${p?.sec} s (want 1,470 and 49)`); }
    const A = takes[0];
    if (A) ok(framePlan(A).scenes.map(s => s.end - s.start).join() === '3,6,4,6,6,5,6,6,7', 'framePlan: Take A scenes are 3, 6, 4, 6, 6, 5, 6, 6, 7 s');
    const frac = { scenes: [{ id: 'x', dur: 2.35 }, { id: 'y', dur: 0.2 }, { id: 'z', dur: 1.01 }], stages: { storyboard: { status: 'done' } } };
    const fp = framePlan(frac);
    ok(fp.frames === Math.round((2.35 + 0.5 + 1.01) * 30) && fp.frames === 116 && Math.abs(fp.scenes[1].start - 2.35) < 1e-9 && Math.abs(fp.scenes[1].end - 2.85) < 1e-9, `framePlan: scene lengths with fractions (and one under 0.5 s) give N = round(sec x 30) = ${fp.frames}`);
    ok(framePlan({ scenes: [{ dur: 3 }], stages: { storyboard: { status: 'running', version: 0 } } }) === null, 'framePlan: no storyboard, no plan');
    /* fileName */
    const v = { title: 'What if the Moon disappeared tonight?', demo: true };
    ok(fileName(v, { label: 'A', version: 3 }) === 'what-if-the-moon-disappeared-tonight-take-a-v3-novoice-demo.mp4', `fileName: ${fileName(v, { label: 'A', version: 3 })}`);
    ok(fileName({ title: '' }, { label: 'B', version: 1 }) === 'short-take-b-v1-novoice.mp4', `fileName: an empty title gives ${fileName({ title: '' }, { label: 'B', version: 1 })}`);
    ok(fileName({ title: 'Ça déjà vu: Ñandú über Café' }, { label: 'C', version: 2 }, 'voice') === 'ca-deja-vu-nandu-uber-cafe-take-c-v2-voice.mp4', `fileName: accents removed (${fileName({ title: 'Ça déjà vu: Ñandú über Café' }, { label: 'C', version: 2 }, 'voice')})`);
    { const ns = ['none', 'voice', 'file'].map(k => fileName(v, { label: 'A', version: 1 }, k));
      ok(new Set(ns).size === 3 && ns[0].endsWith('-v1-novoice-demo.mp4') && ns[1].endsWith('-v1-voice-demo.mp4') && ns[2].endsWith('-v1-audio-demo.mp4'), `R62 fileName: the sound is in the name, so files of one version with different sounds differ (${ns.join(', ')})`); }
    const long = 'Why/does\\the: Moon* look? "huge" <near> the | horizon ' + 'and much more words here '.repeat(5);
    const ln = fileName({ title: long.slice(0, 120) }, { label: 'A', version: 12 }), slug = ln.replace(/-take-a-v12-novoice\.mp4$/, '');
    ok(!/[/\\:*?"<>|]/.test(ln) && slug.length <= 50 && !slug.endsWith('-') && !/--/.test(slug) && /^why-does-the-moon-look-huge-near-the-horizon-and/.test(slug), `fileName: slashes, symbols and 120 characters give ${ln}`);
    ok(fileName(v, { label: 'A', version: 3 }, 'file') === fileName({ ...v }, { label: 'A', version: 3, title: 'other' }, 'file'), 'fileName: the same take, version and sound give the same name');
    /* size, clock */
    const se = sizeEstimate(49);
    ok(Math.abs(se.bytes - 50e6) < 1e6 && se.words === 'about 50 MB (estimate)', `sizeEstimate(49): ${se.bytes} bytes, “${se.words}”`);
    ok(clock(49) === '0:49' && clock(72.4) === '1:12' && megabytes(31.2e6) === '31.2 MB', 'clock and megabytes');
    /* audioFit */
    const f1 = audioFit(47, 49), f2 = audioFit(49, 49), f3 = audioFit(49.4, 49), f4 = audioFit(72, 49), f5 = audioFit(49, 49, { peak: 0.0005 });
    ok(f1.fit === 'short' && f1.words === 'Your file is 0:47 and the video is 0:49. The last 2 seconds will be silent.', `audioFit -2 s: ${f1.fit}, “${f1.words}”`);
    ok(f2.fit === 'fits' && f2.words === 'Fits: 0:49 for a 0:49 video.', `audioFit 0: ${f2.words}`);
    ok(f3.fit === 'fits', `audioFit +0.4 s: ${f3.fit}`);
    ok(f4.fit === 'long' && f4.cutAt === 49 && f4.words === 'Your file is 1:12 and the video is 0:49. The file will cut it off at 0:49, fading it out over the last three quarters of a second.', `audioFit +23 s: “${f4.words}”`);
    ok(f5.fit === 'silent' && f5.words === 'This file seems to be silent.', 'audioFit: a silent peak (under -60 dB)');
    /* R63: the audio file's Sound fact, built on audioFit, for short, exact and long files; every screen reads it from the note */
    { const lS = audioFileLabel('short20.wav', 20, 49), lE = audioFileLabel('exact.wav', 49.2, 49), lL = audioFileLabel('long2min.wav', 120, 49), l1 = audioFileLabel('a.wav', 47.6, 49), lQ = audioFileLabel('q.wav', 49, 49, { peak: 0.0001 });
      ok(lS === 'Your file: short20.wav (0:20; the last 29 seconds are silent)' && lE === 'Your file: exact.wav' && lL === 'Your file: long2min.wav, cut to 0:49' && lQ === 'Your file: q.wav (it seems to be silent)',
        `R63 audioFileLabel: short “${lS}”, exact “${lE}”, long “${lL}”, silent “${lQ}”`);
      ok(audioFit(20, 49).silentSec > 0 && lS.includes(`the last ${Math.round(audioFit(20, 49).silentSec)} seconds`) && audioFit(20, 49).words.includes('The last 29 seconds will be silent.') && l1 === 'Your file: a.wav (0:48; the last 1 second is silent)',
        'R63 audioFileLabel: the silent seconds are audioFit\'s own (the note under the choice and the Sound fact say the same number)');
      const lN = audioFileLabel('x'.repeat(200) + '.wav', 20, 49);
      ok(lN.length <= 120 && lN.endsWith('(0:20; the last 29 seconds are silent)'), `R63 audioFileLabel: a very long name is shortened, never the clause (${lN.length} characters)`);
      const recS = { sound: 'file', soundLabel: lS }, recL = { sound: 'file', soundLabel: lL + '.' };
      ok(fileSoundWords(recS) === lS && fileSoundWords(recL) === lL && fileSoundWords({ sound: 'none' }) === soundFact('none') && fileSoundWords({ sound: 'file', soundLabel: lS, noTrack: true }) === soundFact('file', { track: false }),
        'R63 fileSoundWords: the note\'s own label (no end stop); a note with no label says its kind; no sound track says so'); }
    /* R63: Made from: "approved" only when the approved version IS the file's version */
    { const vA = { approvedVariantId: 't1' }, vN = { approvedVariantId: '' }, vB = { approvedVariantId: 't2' }, tk3 = { id: 't1', label: 'A', version: 3 };
      const m1 = madeFromWords(vA, tk3, { version: 3 }), m2 = madeFromWords(vA, tk3, { version: 1 }), m3 = madeFromWords(vN, tk3, { version: 1 }), m4 = madeFromWords(vB, tk3, { version: 3 });
      ok(m1 === 'Take A, version 3, approved' && m2 === 'Take A, version 1 (not the approved version: version 3 is)' && m3 === 'Take A, version 1, not approved yet' && m4 === 'Take A, version 3, not approved yet',
        `R63 madeFromWords: “${m1}” / “${m2}” / “${m3}” / “${m4}”`); }
    /* R63: the time left follows the recent speed, and rises (never falls) while no frame comes */
    { const marks = []; for (let i = 0; i <= 60; i++) marks.push({ t: i * 50, frame: i * 2 });   // 40 frames a second for 3 s
      const a = timeLeft({ marks, now: 3000, frame: 120, frames: 1470 });
      const slow = marks.concat([{ t: 4000, frame: 122 }, { t: 5000, frame: 124 }, { t: 6000, frame: 126 }]);   // then 2 frames a second
      /* worked out twice a second, as the dialog does: within 3 s of slowing down it follows the slower speed */
      let b = a; for (let now = 3500; now <= 6000; now += 500) { const ms = slow.filter(m => m.t <= now), fr = ms[ms.length - 1].frame; b = timeLeft({ marks: ms, now, frame: fr, frames: 1470, prevRate: b?.rate }) || b; }
      const s1 = timeLeft({ marks: slow, now: 8000, frame: 126, frames: 1470, prevRate: b?.rate }), s2 = timeLeft({ marks: slow, now: 10000, frame: 126, frames: 1470, prevRate: s1?.rate });
      ok(!!a && a.secs >= 30 && a.secs <= 40 && /^About \d+ seconds left \(estimate\)$/.test(a.words), `R63 timeLeft: steady 40 frames a second, 1,350 to go: ${a?.words}`);
      ok(!!b && b.secs > a.secs * 3, `R63 timeLeft: when the computer slows to 2 frames a second the estimate follows the recent speed (${a?.secs} s, then ${b?.secs} s), not the whole-run average`);
      ok(!!s1 && !!s2 && s1.secs >= b.secs && s2.secs >= s1.secs && /estimate/.test(s2.words), `R63 timeLeft: while no frame comes it never falls (${b?.secs}, ${s1?.secs}, ${s2?.secs} s) and says estimate`);
      ok(timeLeft({ marks: marks.slice(0, 10), now: 500, frame: 18, frames: 1470 }) === null, 'R63 timeLeft: nothing said before 30 frames and 1 s');
      const trimmed = [{ t: 0, frame: 200 }, { t: 1000, frame: 202 }, { t: 2000, frame: 204 }, { t: 3000, frame: 206 }], sl = timeLeft({ marks: trimmed, now: 3000, frame: 206, frames: 1470, startFrame: 0 });
      ok(!!sl && sl.secs > 600 && /^About \d+ minutes left \(estimate\)$/.test(sl.words), `R63 timeLeft: slow drawing (2 frames a second, marks trimmed to the last 3 s) still says a time, in minutes: ${sl?.words}`); }
    /* placeSound */
    if (A) {
      const p = framePlan(A), sc = p.scenes;
      const clips = [
        { id: 'c1', mode: 'scene', sceneId: sc[0].id, sceneHash: sc[0].hash, sec: 2.5, at: '2026-12-11T10:00:00Z' },
        { id: 'c2', mode: 'scene', sceneId: sc[1].id, sceneHash: sc[1].hash, sec: 7.6, lead: 0.3, at: '2026-12-11T10:01:00Z' },     // 7.3 s for a 6 s scene
        { id: 'c3', mode: 'scene', sceneId: sc[2].id, sceneHash: 'stale0000000000', sec: 3, at: '2026-12-11T10:02:00Z' },
        { id: 'c4a', mode: 'scene', sceneId: sc[3].id, sceneHash: sc[3].hash, sec: 4, at: '2026-12-11T10:03:00Z', chosen: true },
        { id: 'c4b', mode: 'scene', sceneId: sc[3].id, sceneHash: sc[3].hash, sec: 5, at: '2026-12-11T10:04:00Z' }];
      const ps = placeSound(p, clips, 'scene');
      const s2 = ps.segments.find(x => x.clipId === 'c2');
      ok(ps.segments.length === 4 && ps.segments[0].at === 0 && s2.at === 3 && s2.from === 0.3 && s2.len === 6 && s2.fadeOut === 0.06 && ps.segments[0].fadeOut === 0, 'placeSound: scene clips at their scene\'s start; one too long is cut at the scene\'s end with a 60 ms fade');
      ok(ps.cuts.length === 1 && ps.cuts[0].scene === 1 && Math.abs(ps.cuts[0].over - 1.3) < 1e-9, `placeSound: the cut is reported (scene 2, ${ps.cuts[0]?.over} s over)`);
      ok(ps.gaps.join() === '4,5,6,7,8', `placeSound: scenes with no recording are gaps (${ps.gaps.join(', ')})`);
      ok(ps.stale.join() === '2', 'placeSound: a recording made before the scene\'s words changed is stale');
      ok(ps.segments.some(x => x.clipId === 'c4a') && !ps.segments.some(x => x.clipId === 'c4b'), 'placeSound: the chosen recording is used, not the newest');
      const pw = placeSound(p, [{ id: 'w1', mode: 'whole', sec: 52, lead: 0.5 }], 'whole');
      ok(pw.segments.length === 1 && pw.segments[0].at === 0 && pw.segments[0].len === 49 && pw.segments[0].fadeOut === CUT_FADE && pw.cuts[0]?.over === 2.5, 'placeSound: one go is placed at 0:00 and cut at the video\'s end, fading out over 0.75 s where his voice is cut (R63)');
      { const pl = placeSound(p, [{ id: 'f2', mode: 'file', sec: 120 }], 'file'), pt = placeSound(p, [{ id: 'w2', mode: 'whole', sec: 50.5, lead: 0, voiced: 48.5 }], 'whole');
        ok(pl.segments[0].len === 49 && pl.segments[0].fadeOut === 0.75 && pl.cuts.length === 1 && pt.segments[0].fadeOut === 0.06 && !pt.cuts.length,
          `R63 placeSound: a 2-minute audio file is cut at 0:49 with an audible 0.75 s fade (${pl.segments[0].fadeOut}); a one-go recording whose voice ended in time keeps the 60 ms de-click (${pt.segments[0].fadeOut})`); }
      const pf = placeSound(p, [{ id: 'f1', mode: 'file', sec: 30 }], 'file');
      ok(pf.segments[0].len === 30 && pf.segments[0].fadeOut === 0 && !pf.cuts.length, 'placeSound: a shorter audio file is placed at 0:00, not stretched');
      /* join: a recording that ran on in silence past its scene (it stops by itself 1.5 s after the scene) is cut there with the fade,
       * but no cut is reported unless his voice itself runs past the end */
      const pq = placeSound(p, [{ id: 'q1', mode: 'scene', sceneId: sc[0].id, sceneHash: sc[0].hash, sec: 4.8, lead: 0.3, voiced: 2.9 }, { id: 'q2', mode: 'scene', sceneId: sc[1].id, sceneHash: sc[1].hash, sec: 7.8, lead: 0.3, voiced: 7.1 }], 'scene');
      const q1 = pq.segments.find(x => x.clipId === 'q1');
      ok(q1.len === 3 && q1.fadeOut === 0.06 && pq.cuts.length === 1 && pq.cuts[0].scene === 1 && Math.abs(pq.cuts[0].over - 0.8) < 1e-9, `placeSound: a silent tail past the scene is cut without a "too long" note; a voice that runs on is (${JSON.stringify(pq.cuts)})`);
    }
    /* filePicture and fileState */
    if (A) {
      const base = { ...snapshot(A), version: 3, title: 'T', description: 'D', thumbnail: { text: 'x' }, voice: { provider: 'browser', rate: 1 }, pronunciations: [] };
      const pic = filePicture(base);
      const edit = (fn) => { const t = snapshot(base); fn(t); return filePicture(t); };
      ok(edit(t => { t.scenes[1].text += ' More.'; }) !== pic, 'filePicture changes when a scene\'s words change');
      ok(edit(t => { t.scenes[1].dur += 1; }) !== pic, 'filePicture changes when a scene\'s length changes');
      ok(edit(t => { t.scenes[1].visual = { ...t.scenes[1].visual, kind: 'tides' }; }) !== pic, 'filePicture changes when a scene\'s picture changes');
      ok([(t) => { t.title = 'New title'; }, (t) => { t.description = 'New'; }, (t) => { t.thumbnail = { text: 'Other' }; }, (t) => { t.voice = { provider: 'browser', rate: 1.4 }; }, (t) => { t.pronunciations = [{ word: 'Moon', sayAs: 'moon' }]; }, (t) => { t.claims = []; }]
        .every(fn => edit(fn) === pic), 'filePicture does not change for title, description, cover, voice, pronunciation or source changes');
      const rec = { at: '2026-12-11T15:40:00Z', version: 3, picture: pic, engine: EXPORT.engine, name: 'what-if-the-moon-disappeared-tonight-take-a-v3-novoice-demo.mp4', bytes: 31.2e6, sec: 49, sound: 'none', soundKey: '' };
      ok(fileState({ ...base, file: null }).state === 'none', 'fileState: none');
      const cur = fileState({ ...base, file: rec });
      ok(cur.state === 'current' && cur.sameVersion && cur.why === '', 'fileState: current (same version)');
      const moved = fileState({ ...base, version: 4, title: 'Changed', file: rec });
      ok(moved.state === 'current' && !moved.sameVersion, 'fileState: current (version moved, only the title changed)');
      const t5 = snapshot(base); t5.version = 5; t5.scenes[1].text = 'Changed words.'; t5.file = rec;
      const oldP = fileState(t5);
      ok(oldP.state === 'old' && oldP.why === 'picture', 'fileState: old (picture)');
      ok(fileState({ ...base, file: { ...rec, engine: 'w6-0' } }).why === 'engine', 'fileState: old (engine)');
      const oldS = fileState({ ...base, file: { ...rec, sound: 'voice', soundKey: 'aaaaaaaaaaaaaaaa' } }, { soundKey: 'bbbbbbbbbbbbbbbb' });
      ok(oldS.state === 'old' && oldS.why === 'sound', 'fileState: old (sound key)');
      ok(fileState({ ...base, file: rec }, { soundKey: '' }).state === 'current', 'fileState: no voice matches an empty sound key');
      /* R61: the take's chosen sound (take.sound) is the one sound key every screen uses */
      const recF = { ...rec, sound: 'file', soundKey: 'aaaaaaaaaaaaaaaa' };
      ok(fileState({ ...base, file: recF, sound: { kind: 'file', key: 'aaaaaaaaaaaaaaaa' } }).state === 'current', 'R61 fileState: the chosen sound is the one the file was made with: current');
      const oldT = fileState({ ...base, file: recF, sound: { kind: 'file', key: 'cccccccccccccccc' } });
      ok(oldT.state === 'old' && oldT.why === 'sound', 'R61 fileState: another audio file chosen since (take.sound changed): old (sound), with the take alone');
      ok(fileState({ ...base, file: recF, sound: { kind: 'none', key: 'aaaaaaaaaaaaaaaa' } }).why === 'sound', 'R61 fileState: "No voice" chosen since a file with sound was made: old (sound)');
      ok(fileState({ ...base, file: recF, sound: null }).state === 'current' && fileState({ ...base, file: rec, sound: { kind: 'none', key: '' } }).state === 'current', 'R61 fileState: no chosen sound is not judged; no voice matches no voice');
      const tF = { ...base, file: recF, sound: { kind: 'file', key: 'cccccccccccccccc' } }, tN = { ...base, file: recF, sound: { kind: 'none', key: '' } }, tV = { ...base, file: { ...recF, sound: 'voice' }, sound: { kind: 'voice', key: 'dddddddddddddddd' } };
      const wF = fileWords(fileState(tF), tF, null), wN = fileWords(fileState(tN), tN, null), wV = fileWords(fileState(tV), tV, null);
      ok(wF.line === 'Out of date: this file was made with an audio file you have since replaced. Make it again.' && wF.because === 'it was made with an audio file you have since replaced'
        && wN.line === 'Out of date: this file was made with your audio file, but you have now chosen “No voice: pictures and captions only”. Make it again.'
        && wV.line === 'Out of date: your chosen recordings have changed since this file was made. Make it again.' && wF.short === 'File out of date' && wN.kind === 'warn',
        `R61/R62 fileWords: a sound change says plainly what changed, with no version clause when the version is the same (${wN.line})`);
      { const tM = { ...tN, version: 4, title: 'Changed' }, wM = fileWords(fileState(tM), tM, null);
        ok(wM.line === 'Out of date: this file was made with your audio file, but you have now chosen “No voice: pictures and captions only” (it shows version 3). Make it again.', `R62 fileWords: the version clause stays when the version changed too (${wM.line})`); }
      /* R62: a sound he picked that is not complete yet does not make the file out of date */
      { const tPv = { ...base, file: rec, sound: { kind: 'voice', key: '' } }, tPf = { ...base, file: rec, sound: { kind: 'file', key: '' } }, tRv = { ...base, file: rec, sound: { kind: 'voice', key: 'dddddddddddddddd' } };
        const fPv = fileState(tPv), fPf = fileState(tPf), wPv = fileWords(fPv, tPv, null), wPf = fileWords(fPf, tPf, null);
        ok(fPv.state === 'current' && fPv.pending === 'voice' && fPf.state === 'current' && fPf.pending === 'file' && fileState(tRv).why === 'sound'
          && wPv.pending === 'Record your voice first; the file you made (no voice) still matches until you make it again.' && wPf.pending === 'Choose an audio file first; the file you made (no voice) still matches until you make it again.' && wPv.short === 'File made',
          `R62 fileState: his own voice picked with nothing recorded (or an audio file not chosen yet) keeps the file current; once recorded it is out of date (${wPv.pending})`);
        const tGone = { ...base, file: { ...recF, sound: 'voice' }, sound: { kind: 'voice', key: '' } };
        ok(fileState(tGone).state === 'current' && fileWords(fileState(tGone), tGone, null).pending === '', 'R62 fileWords: no "record first" note when the file was made with that same sound'); }
      /* R62: the made file is kept in this page (heldFile is the one judge); a reload (or a new note) lets go of it */
      if (typeof Blob !== 'undefined' && typeof URL?.createObjectURL === 'function') {
        const tk = { ...base, id: 'check_hold_r62', file: rec }, was = HELD.get(tk.id);
        try {
          ok(heldFile(tk) === null && fileWords(cur, tk, null).held === false && /no longer has it/.test(fileWords(cur, tk, null).keep), 'R62 heldFile: a file never made on this page is not held, and the words say this page no longer has it');
          const k = holdFile(tk.id, { blob: new Blob(['x']), name: rec.name, at: rec.at, version: 3 });
          const tS = { ...tk, file: { ...rec, savedAt: '2026-12-11T15:41:00Z' } }, wH = fileWords(cur, tk, null), wS = fileWords(fileState(tS), tS, null);
          ok(heldFile(tk) === k && /^blob:/.test(k.url) && wH.held && wH.hold === 'Tubeline keeps it only until this page is closed or reloaded, so save it to this computer.' && /It is not saved yet: press Save to this computer/.test(wH.keep) && heldFile({ ...tk, file: { ...rec, at: '2026-12-11T16:00:00Z' } }) === null && heldFile({ ...tk, file: null }) === null,
            `R62 heldFile: a made file is held until a new note replaces it (${wH.hold})`);
          ok(wS.held && wS.hold === 'Tubeline keeps it only until this page is closed or reloaded.' && /still in this page/.test(wS.keep) && !/\bsaved the\b/i.test(wS.keep), 'R62 fileWords: Save pressed and still held: says so, never that it was saved');
          const tO = { ...t5, id: tk.id }, wO = fileWords(fileState(tO), tO, null);
          ok(wO.kind === 'warn' && wO.older.startsWith('The older file (version 3, no voice) is still here'), `R62 fileWords: an out-of-date file still held is offered as the older file (${wO.older})`);
        } finally { const f = HELD.get(tk.id); if (f && f !== was) { try { URL.revokeObjectURL(f.url); } catch { /* gone */ } } if (was) HELD.set(tk.id, was); else HELD.delete(tk.id); }
      }
      /* R64 (the owner's rule): in the demo nothing is saved to his computer. canSaveFile is the one judge (demo workspace, or a file
       * made from demo data); every demo sentence says the file is for watching only and none asks him to save it */
      { const live = { mode: 'live' }, dm = { mode: 'demo' }, recD = { ...rec, demo: true, savedAt: '2026-12-11T15:41:00Z' };
        ok(canSaveFile(live, { ...base, file: rec }) === true && canSaveFile(dm, { ...base, file: rec }) === false && canSaveFile(live, { ...base, file: recD }) === false
          && canSaveFile(null, { ...base, file: rec }) === true && canSaveFile(dm, null) === false, 'R64 canSaveFile: never in the demo, never for a demo file; his own workspace can save');
        const SAVE_ASK = /save it|press Save|not saved yet|Save to this computer on|you can save|or save it|Make it again to save/i;
        const tD = { ...base, file: recD }, wDc = fileWords(fileState(tD), tD, dm, { held: false }), wDh = fileWords(fileState(tD), tD, dm, { held: true });
        const tDo = { ...t5, file: { ...t5.file, demo: true } }, wDo = fileWords(fileState(tDo), tDo, dm, { held: true });
        ok(!wDc.canSave && wDc.demo && !wDc.saved && wDc.keep.startsWith(DEMO_FILE_WORDS.watch) && /make it again in Studio to watch it/.test(wDc.keep)
          && wDh.hold === `${DEMO_FILE_WORDS.watch} ${HOLD_WORDS}. ${DEMO_FILE_WORDS.card}` && wDh.keep.startsWith(DEMO_FILE_WORDS.watch) && wDo.older.includes('you can watch it,') && wDo.older.includes(DEMO_FILE_WORDS.watch)
          && ![wDc.keep, wDh.keep, wDh.hold, wDo.older, wDc.line, wDo.line].some(x => SAVE_ASK.test(x.replace(DEMO_FILE_WORDS.card, '').replace(DEMO_FILE_WORDS.elsewhere, ''))),
          `R64 fileWords (demo): for watching only, never "save it", even with a Save press noted before this rule (${wDh.keep})`);
        const wL = fileWords(fileState({ ...base, file: rec }), { ...base, file: rec }, live, { held: true });
        ok(wL.canSave && !wL.demo && wL.hold === `${HOLD_WORDS}, so save it to this computer.` && /press Save to this computer/.test(wL.keep), 'R64 fileWords (his own workspace): Save stays, with its words'); }
      /* fileWords */
      const w0 = fileWords(fileState({ ...base, file: null }), base, null), w1 = fileWords(cur, base, null), w2 = fileWords(moved, { ...base, version: 4 }, null), w3 = fileWords(oldP, t5, null);
      ok(w0.line === 'No video file made yet.' && w0.short === 'No file yet' && w0.kind === 'idle', 'fileWords: none');
      ok(/^File made .+: what-if-the-moon-disappeared-tonight-take-a-v3-novoice-demo\.mp4, 31\.2 MB, 0:49, no voice\.$/.test(w1.line) && w1.short === 'File made' && w1.kind === 'ok', `fileWords: current: “${w1.line}”`);
      ok(w2.quiet === 'Still matches: since the file was made only the title, description or cover changed (version 3 to 4); none of them is in the picture.' && w2.line.endsWith(w2.quiet), 'fileWords: the quiet "Still matches" note');
      ok(w3.line === 'Out of date: the file shows version 3; the take is now version 5 and its scenes changed. Make it again.' && w3.short === 'File out of date' && w3.kind === 'warn', `fileWords: out of date: “${w3.line}”`);
      ok(!/codec|H\.264|AAC|mux|bitrate|WebCodecs|\bAPI\b|blob/i.test([w0, w1, w2, w3, fileWords(oldS, base, null), fileWords(fileState({ ...base, file: { ...rec, engine: 'x' } }), base, null)].map(w => w.line).join(' ')), 'fileWords: no technical words');
    }
    /* R61 soundFact: a file fact says what is IN the file */
    { const n = soundFact('none'), x = soundFact('voice', { track: false, label: 'Your voice, recorded scene by scene' }), v = soundFact('voice', { label: 'Your voice, recorded in one go' }), f = soundFact('file');
      ok(n === 'No voice: a silent sound track, with the pictures and captions' && x === 'No sound track at all (this browser can\'t add one)' && v === 'Your voice, recorded in one go' && f === 'Your audio file'
        && !/codec|H\.264|AAC|mux|bitrate|WebCodecs|\bAPI\b|blob/i.test([n, x, v, f].join(' ')), `soundFact: "${n}"; no track: "${x}"`); }
    /* R61: the arrivals of a file frame are drawn at the end of its 1/30 s, so the cut into Take B's scene 3 (0:10.000) is not dim */
    { const B = takes[1];
      if (B) { const cap = (o) => Number((/class="pv-sc-caption" style="[^"]*opacity:([\d.]+)/.exec(stillAt(B, 10, { playing: true, motion: true, ...o }).svg) || [])[1]);
        const atCut = cap({ frame: 1 / EXPORT.fps }), instant = cap({ frame: 0 }), byDefault = cap({});
        ok(instant === 0.35 && atCut > 0.6 && atCut < 1 && byDefault === atCut, `the cut's frame of Take B scene 3 shows the caption's first step (opacity ${atCut}; at the instant ${instant})`); } }
    /* exportCss on player.css's shapes */
    const css = exportCss({
      tokens: ':root{\n  --page:#000; --display:"Bricolage Grotesque","Arial Narrow",sans-serif;\n  --body:"Instrument Sans",sans-serif; --ease:cubic-bezier(.16,1,.3,1); }',
      player: `/* c */ .pv{fill:red} .pl-chip{x:1}\n@media (prefers-reduced-transparency:reduce){.pl-chip{background:#121319}}\n.pv-flash{opacity:.9}\n@media (prefers-reduced-motion:reduce){.pv-flash{display:none}}\n@media (max-width:759px){.pl .x{a:b}}\n@media (prefers-reduced-motion:no-preference){\n  .pv-anim-twinkle{animation:pv-twinkle 3.6s ease-in-out infinite alternate}\n  .pv-spin{animation:pv-spin 26s linear infinite}\n  .pl.is-paused .pv *,.pl.is-blocked .pv *{animation-play-state:paused}\n}\n@keyframes pv-twinkle{from{opacity:.25}to{opacity:1}}\n.pv.pv-still *{animation:none}`,
      fonts: '@font-face{font-family:"Bricolage Grotesque";src:url(../fonts/bricolage-latin.woff2) format("woff2")}@font-face{font-family:"Bricolage Grotesque";src:url(../fonts/bricolage-latin-ext.woff2) format("woff2")}@font-face{font-family:"Instrument Sans";src:url(../fonts/instrument-sans-latin.woff2) format("woff2")}@font-face{font-family:"Instrument Sans";src:url(../fonts/instrument-sans-latin-ext.woff2) format("woff2")}',
      fontData: Object.fromEntries(FONT_FILES.map(f => [f, 'AAAA']))
    });
    cssChecks(css, ok, 'exportCss (shapes)', ['pv-anim-twinkle', 'pv-spin']);
    ok(/:root\{--display:"Bricolage Grotesque","Arial Narrow",sans-serif;--body:"Instrument Sans",sans-serif;--ease:cubic-bezier\(\.16,1,\.3,1\)\}/.test(css) && !/--page/.test(css), 'exportCss: only --display, --body and --ease from tokens.css');
    ok(/@media \(max-width:759px\)/.test(css) && /@keyframes pv-twinkle/.test(css) && /\.pv-flash\{opacity:\.9\}/.test(css), 'exportCss: other rules and the keyframes are kept');
    let threw = ''; try { exportCss({ fonts: 'src:url(../fonts/bricolage-latin.woff2)', fontData: {} }); } catch (e) { threw = e.message; }
    ok(/font did not load/.test(threw), 'exportCss: refuses when a font is missing');
    if (STYLE_TEXT) cssChecks(STYLE_TEXT, ok, 'the real frame style', LOOP_CLASSES);
    else pass.push('the real frame style was not read on this page yet (frameStyle() is read when a file is made or browserCheck runs)');
    /* the player's Wave 7 options on Take A */
    if (A) { const r = stillChecks(A); for (const p of r.problems) fail.push(`player: ${p}`); for (const n of r.notes) pass.push(`player (note): ${n}`); if (!r.problems.length) pass.push('player: stillAt without options gives the pre-Wave 7 frames; with {playing: true} builds are part way and loops paused at their phase'); }
  } catch (e) {
    fail.push(`selfCheck stopped: ${e?.message || e}`);
  }
  return { ok: !fail.length, pass, fail };
}
/* what every frame style must hold */
function cssChecks(css, ok, name, loops) {
  ok(!/@media\s*\(prefers-reduced-motion/.test(css), `${name}: no @media (prefers-reduced-motion ...)`);
  ok(!/prefers-reduced-transparency/.test(css), `${name}: no prefers-reduced-transparency`);
  ok(!/pv-still\s*\*/.test(css), `${name}: no ".pv.pv-still *" rule`);
  ok(!/\.pl\.is-paused \.pv/.test(css), `${name}: no ".pl.is-paused .pv *" rule`);
  ok(loops.every(c => new RegExp(`\\.${c}(?![\\w-])[^{]*\\{[^}]*animation`).test(css)), `${name}: the loop classes keep their animations (${loops.length})`);
  ok((css.match(/url\(data:font\/woff2;base64,/g) || []).length === 4 && !/url\((?!data:)/.test(css), `${name}: four data: fonts, no other address`);
}

/** In the browser (acceptance check 2): makes a short file of the example's Take A (2 s = 60 frames, silent sound track), plays
 *  it in a <video> (1080 x 1920, its length, to the end with no corrupted frames), and compares the file's frames at 0.5, 1.0 and
 *  1.5 s with renderFrame at those times (mean difference at most 8 of 255 per channel). Returns the file too ({ blob, name }) so a
 *  tester can save and check it; it saves nothing itself and changes nothing in the workspace. */
export async function browserCheck({ seconds = 2 } = {}) {
  const pass = [], fail = [], ok = (cond, what) => (cond ? pass : fail).push(what);
  let blob = null, name = '', url = '', vid = null;
  try {
    await seedReady;
    const A = exampleTakes()[0];
    if (!A) throw new Error('the example project is not loaded');
    const video = { title: SEED.title, demo: true };
    const t0 = performance.now();
    const res = await encodeTake(video, A, { sound: 'none', seconds });
    const ms = performance.now() - t0;
    blob = res.blob; name = res.name.replace(/\.mp4$/, `-check-${seconds}s.mp4`);
    const N = Math.round(seconds * EXPORT.fps);
    ok(res.frames === N, `made ${res.frames} frames (want ${N}) in ${(ms / 1000).toFixed(1)} s, ${megabytes(res.bytes)}, ${res.codec}, sound track: ${res.audio ? 'yes (silent)' : 'none'}`);
    ok(res.audio === true, 'the file has a sound track (digital silence)');
    cssChecks(await frameStyle(), ok, 'the real frame style', LOOP_CLASSES);
    /* play it */
    url = URL.createObjectURL(blob);
    vid = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', src: url });
    vid.style.cssText = 'position:fixed;left:-10000px;top:0;width:270px;height:480px';
    document.body.append(vid);
    await new Promise((res2, rej) => { vid.onloadedmetadata = res2; vid.onerror = () => rej(new Error(`the file did not open in a <video> (${vid.error?.message || vid.error?.code})`)); });
    ok(vid.videoWidth === 1080 && vid.videoHeight === 1920, `the <video> reads ${vid.videoWidth} x ${vid.videoHeight}`);
    ok(vid.duration >= seconds - 1e-3 && vid.duration <= seconds + 0.1, `its length is ${vid.duration.toFixed(3)} s (want ${seconds} s, +0.1)`);
    vid.playbackRate = 1;
    await vid.play();
    await new Promise((res2, rej) => { vid.onended = res2; vid.onerror = () => rej(new Error('the file stopped while playing')); setTimeout(() => rej(new Error('the file did not reach its end')), (seconds + 6) * 1000); });
    const q = vid.getVideoPlaybackQuality?.();
    ok(vid.ended && (q ? q.corruptedVideoFrames === 0 : true), `played to the end: ${q ? `${q.totalVideoFrames} frames shown, ${q.droppedVideoFrames} dropped, ${q.corruptedVideoFrames} corrupted` : 'ended'}`);
    /* compare frames */
    const style = await frameStyle(), W = EXPORT.width, H = EXPORT.height;
    const cA = Object.assign(document.createElement('canvas'), { width: W, height: H }), gA = cA.getContext('2d', { willReadFrequently: true });
    const cB = Object.assign(document.createElement('canvas'), { width: W, height: H }), gB = cB.getContext('2d', { willReadFrequently: true });
    for (const t of [0.5, 1.0, 1.5].filter(x => x < seconds)) {
      await new Promise((res2) => { vid.onseeked = res2; vid.currentTime = t; });
      /* the seeked frame is shown; a frame callback where the page is drawn (not fired while it is not on screen, so not waited for long) */
      await new Promise((r) => { if (vid.requestVideoFrameCallback) vid.requestVideoFrameCallback(() => r()); setTimeout(r, 300); });
      gA.drawImage(vid, 0, 0, W, H);
      await renderFrame(A, Math.round(t * EXPORT.fps) / EXPORT.fps, { ctx: gB, style, width: W, height: H });
      const a = gA.getImageData(0, 0, W, H).data, b = gB.getImageData(0, 0, W, H).data;
      let sum = 0; for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      const mean = sum / (a.length / 4 * 3);
      ok(mean <= 8, `the file's frame at ${t.toFixed(1)} s differs from renderFrame by a mean of ${mean.toFixed(2)} of 255 per channel (at most 8)`);
    }
  } catch (e) {
    fail.push(`browserCheck stopped: ${e?.message || e}`);
  } finally {
    if (vid) vid.remove();
    if (url) URL.revokeObjectURL(url);
  }
  return { ok: !fail.length, pass, fail, blob, name };
}
