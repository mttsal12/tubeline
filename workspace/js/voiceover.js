/* Wave 7 (docs/WAVE7-BRIEF.md sections 2b, 2c and 3): his own voice and his own audio file, for the video file. No screen here
 * (voiceover-ui.js draws the dialogs; Studio's Video file card reads voiceSummary).
 *
 * Where things live: recordings and chosen audio files stay in THIS browser on THIS device, in IndexedDB database VOICE_DB
 * ('tl-voice-v1', one object store `clips`). Never in the workspace document, never sent anywhere, never copied to Tubeline's
 * database in the private beta. Reading the list never creates the database (a screen that only looks changes nothing).
 *
 * The microphone: recordClip() is the ONLY place getUserMedia is called, and only because he pressed Record. Every track is
 * stopped in a `finally` the moment recording stops (the browser's microphone light goes off).
 *
 * The practice voice (speechSynthesis) can never reach a recording or a file: no browser lets a page record it.
 *
 * A clip record: { id, videoId, takeId, mode: 'scene' | 'whole' | 'file', sceneId, sceneHash, hashes, takeVersion, sec, lead, peak,
 *   mime, name, bytes, at, chosen, pickedAt, ai, demo, data: Blob }
 *   sec: the usable length in seconds (after the lead-in is cut off); lead: seconds from the recorder's start to the pictures' start
 *   (cut off exactly, so his first word lands where he said it); hashes: for 'whole', each scene's words hash at recording time;
 *   pickedAt: when it became the one used (the newest recording is used unless he picks another); ai: his answer to "Is this an AI
 *   voice?" for a 'file' ('yes' | 'no' | 'unsure' | '' = not answered; Tubeline never answers it for him).
 *
 * Interface for Studio (builder B):
 *   voiceSummary(video, take) -> { clips, way, hasVoice, file, defaultSound, choice(kind), key(kind), notes(kind), label(kind), ai }
 *   soundFor(take, choice) -> { kind, pcm, sec, label, key, notes, soundAi }   (choice from voiceSummary(...).choice(kind))
 * Interface for Settings: usage() -> { count, bytes, recordings, files }; usageWords(usage) -> { line, ask, done, any } (R61: the
 *   one place that words what is kept here; a chosen audio file is never called a voice recording).
 * Names in this file follow the brief; placement itself is export.js placeSound (builder A).
 */
import { framePlan, placeSound, audioFit, clock, sceneHash as exSceneHash, audioFileLabel, CUT_FADE_WORDS } from './export.js';

export const VOICE_DB = 'tl-voice-v1';
export const RATE = 48000;
/** at most this many recordings of one scene (and of "all in one go") */
export const MAX_TAKES = 3;
/** an audio file he chooses: at most 50 MB and 10 minutes */
export const FILE_MAX_BYTES = 50e6, FILE_MAX_SEC = 600;
const FULL = "This browser's storage is full: the recording was not kept. Delete some recordings in Settings.";
const SAMPLES_PER_FRAME = RATE / 30;   // 1600

/* ---------------- the browser database (this device only) ---------------- */
let dbP = null;
function openDb() {
  if (!dbP) dbP = new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') { rej(new Error("This browser can't keep recordings.")); return; }
    const r = indexedDB.open(VOICE_DB, 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('clips')) db.createObjectStore('clips', { keyPath: 'id' }).createIndex('take', ['videoId', 'takeId']); };
    r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); dbP = null; }; res(db); };
    r.onerror = () => { dbP = null; rej(r.error || new Error("This browser can't keep recordings.")); };
    r.onblocked = () => { /* another tab holds an older version open; it closes on versionchange */ };
  });
  return dbP;
}
/** Does the database exist yet? Asking never creates it. */
async function exists() {
  if (dbP) return true;
  try { if (typeof indexedDB !== 'undefined' && indexedDB.databases) return (await indexedDB.databases()).some(d => d.name === VOICE_DB); } catch { /* fall through */ }
  return typeof indexedDB !== 'undefined';
}
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const fullErr = (e) => (e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || e)))) ? new Error(FULL) : e;
/** One transaction on `clips`; resolves with fn's value once the transaction has completed (so nothing is reported kept that was not). */
async function inTx(mode, fn) {
  const db = await openDb();
  return new Promise((res, rej) => {
    let out, t;
    try { t = db.transaction('clips', mode); } catch (e) { rej(fullErr(e)); return; }
    t.oncomplete = () => res(out);
    t.onerror = () => rej(fullErr(t.error));
    t.onabort = () => rej(fullErr(t.error) || new Error('The change was not kept.'));
    Promise.resolve().then(() => fn(t.objectStore('clips'))).then(v => { out = v; }, e => { try { t.abort(); } catch { /* already over */ } rej(fullErr(e)); });
  });
}
const slotOf = (c) => c.mode === 'scene' ? `scene:${c.sceneId}` : c.mode;
const byAt = (a, b) => String(a.at).localeCompare(String(b.at));
const rid = () => 'vc_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Every recording and audio file of one take, oldest first. Never creates the database. */
export async function listClips(videoId, takeId) {
  if (!videoId || !takeId || !(await exists())) return [];
  return inTx('readonly', async (s) => (await req(s.index('take').getAll([videoId, takeId]))).sort(byAt));
}
/** Keep a recording or audio file. It becomes the one used (the others in its slot stop being used). A file replaces the take's
 *  earlier file (one per take). replaceId: the recording a fourth one replaces. Throws the plain reason when not kept. */
export async function saveClip(x, { replaceId = '' } = {}) {
  if (!x || !x.videoId || !x.takeId || !['scene', 'whole', 'file'].includes(x.mode) || !(x.data instanceof Blob)) throw new Error('That recording is incomplete, so it was not kept.');
  const now = new Date().toISOString();
  const rec = { id: x.id || rid(), videoId: String(x.videoId), takeId: String(x.takeId), mode: x.mode, sceneId: x.mode === 'scene' ? String(x.sceneId || '') : '',
    sceneHash: String(x.sceneHash || ''), hashes: x.hashes && typeof x.hashes === 'object' ? { ...x.hashes } : {}, takeVersion: Number(x.takeVersion) || 1,
    sec: Math.max(0, Number(x.sec) || 0), lead: Math.max(0, Number(x.lead) || 0), peak: Math.max(0, Number(x.peak) || 0), mime: String(x.mime || x.data.type || ''),
    voiced: Number(x.voiced) > 0 ? Math.min(Number(x.voiced), Math.max(0, Number(x.sec) || 0)) : null,
    name: String(x.name || '').slice(0, 200), bytes: x.data.size, at: now, chosen: true, pickedAt: now, ai: ['yes', 'no', 'unsure'].includes(x.ai) ? x.ai : '', demo: !!x.demo, data: x.data };
  return inTx('readwrite', async (s) => {
    const all = await req(s.index('take').getAll([rec.videoId, rec.takeId])), slot = slotOf(rec);
    const same = all.filter(c => slotOf(c) === slot && c.id !== replaceId);
    if (rec.mode === 'file') { for (const c of same) s.delete(c.id); }
    else {
      if (replaceId) s.delete(replaceId);
      if (same.length >= MAX_TAKES) throw new Error(`You already have ${MAX_TAKES} recordings here. Choose one to replace.`);
      for (const c of same) if (c.chosen) s.put({ ...c, chosen: false });
    }
    s.put(rec); return rec;
  });
}
/** "Use this one": this recording is the one used for its scene (or for all in one go). */
export async function chooseClip(id) {
  return inTx('readwrite', async (s) => {
    const c = await req(s.get(id)); if (!c) return null;
    const all = await req(s.index('take').getAll([c.videoId, c.takeId])), now = new Date().toISOString();
    for (const o of all) if (o.id !== c.id && slotOf(o) === slotOf(c) && o.chosen) s.put({ ...o, chosen: false });
    const out = { ...c, chosen: true, pickedAt: now }; s.put(out); return out;
  });
}
/** Use his scene-by-scene recordings, or his all-in-one-go recording, for the file (whichever he picked last is used). */
export async function useWay(videoId, takeId, way) {
  if (!['scene', 'whole'].includes(way) || !(await exists())) return 0;
  return inTx('readwrite', async (s) => {
    const now = new Date().toISOString(); let n = 0;
    for (const c of await req(s.index('take').getAll([videoId, takeId]))) if (c.mode === way && c.chosen) { s.put({ ...c, pickedAt: now }); n++; }
    return n;
  });
}
/** Store his answer to "Is this an AI voice?" on his audio file ('yes' | 'no' | 'unsure'). */
export async function setFileAi(id, ai) {
  return inTx('readwrite', async (s) => { const c = await req(s.get(id)); if (!c || c.mode !== 'file') return null; const out = { ...c, ai: ['yes', 'no', 'unsure'].includes(ai) ? ai : '' }; s.put(out); return out; });
}
/** Delete one recording or file. When it was the one used, the newest one left in its slot is used instead. */
export async function deleteClip(id) {
  if (!(await exists())) return false;
  const gone = await inTx('readwrite', async (s) => {
    const c = await req(s.get(id)); if (!c) return false;
    s.delete(id);
    if (c.chosen) {
      const left = (await req(s.index('take').getAll([c.videoId, c.takeId]))).filter(o => o.id !== id && slotOf(o) === slotOf(c)).sort(byAt);
      const next = left[left.length - 1]; if (next) s.put({ ...next, chosen: true, pickedAt: c.pickedAt || next.at });
    }
    return true;
  });
  DECODED.delete(id); return gone;
}
/** Delete this take's recordings and file. Returns how many were deleted. */
export async function deleteForTake(videoId, takeId) {
  if (!(await exists())) return 0;
  return inTx('readwrite', async (s) => { const all = await req(s.index('take').getAll([videoId, takeId])); for (const c of all) { s.delete(c.id); DECODED.delete(c.id); } return all.length; });
}
/** Delete every recording and chosen audio file on this device (Settings, Reset demo data). Returns how many were deleted. */
export async function deleteAll() {
  if (!(await exists())) return 0;
  const n = await inTx('readwrite', async (s) => { const c = await req(s.count()); s.clear(); return c; });
  DECODED.clear(); return n;
}
/** How many recordings and audio files are kept on this device, and how many bytes: { count, bytes, recordings, files }
 *  (count = recordings + files). Never creates the database. Its words are usageWords. */
export async function usage() {
  if (!(await exists())) return { count: 0, bytes: 0, recordings: 0, files: 0 };
  return inTx('readonly', async (s) => usageOf(await req(s.getAll())));
}
/** usage of a list of clip records. Pure. */
export function usageOf(all = []) {
  const files = all.filter(c => c && c.mode === 'file').length;
  return { count: all.length, bytes: all.reduce((a, c) => a + (Number(c?.bytes) || c?.data?.size || 0), 0), recordings: all.length - files, files };
}
const nWords = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** THE words for what is kept on this device (R61: Settings says them; a chosen audio file is never called a voice recording).
 *  u: usage(), or { error: true }, or null while counting. -> { line, ask, done, any }
 *    line: "On this device: 2 voice recordings and 1 audio file you chose, 7.4 MB."
 *    ask:  the confirm question, "Delete all 2 voice recordings and the audio file you chose on this device?"
 *    done: after deleting them, "Deleted 2 voice recordings and 1 audio file from this device."
 *  An old { count, bytes } with no split counts every item as a recording or file without naming which. Pure. */
export function usageWords(u) {
  if (!u) return { line: 'Voice recordings and audio files on this device: counting them…', ask: '', done: '', any: false };
  if (u.error) return { line: 'Voice recordings and audio files on this device: Tubeline could not read them in this browser.', ask: '', done: '', any: false };
  const count = Math.max(0, Number(u.count) || 0), split = Number.isFinite(Number(u.recordings)) && Number.isFinite(Number(u.files)) && u.recordings !== undefined && u.files !== undefined;
  const rec = split ? Math.max(0, Number(u.recordings) || 0) : count, fil = split ? Math.max(0, Number(u.files) || 0) : 0;
  if (!count) return { line: 'Voice recordings and audio files on this device: none.', ask: '', done: '', any: false };
  const mb = `${((Number(u.bytes) || 0) / 1e6).toFixed(1)} MB`;
  if (!split) return { line: `Voice recordings and audio files on this device: ${count}, ${mb}.`, ask: count === 1 ? 'Delete the one voice recording or chosen audio file on this device?' : `Delete all ${count} voice recordings and chosen audio files on this device?`,
    done: `Deleted ${nWords(count, 'item', 'items')} from this device.`, any: true };
  const parts = [rec ? nWords(rec, 'voice recording', 'voice recordings') : '', fil ? `${nWords(fil, 'audio file', 'audio files')} you chose` : ''].filter(Boolean);
  const askParts = [rec ? (rec === 1 ? 'the one voice recording' : `all ${rec} voice recordings`) : '', fil ? (fil === 1 ? 'the audio file you chose' : `the ${fil} audio files you chose`) : ''].filter(Boolean);
  const doneParts = [rec ? nWords(rec, 'voice recording', 'voice recordings') : '', fil ? nWords(fil, 'audio file', 'audio files') : ''].filter(Boolean);
  return { line: `On this device: ${parts.join(' and ')}, ${mb}.`, ask: `Delete ${askParts.join(' and ')} on this device?`, done: `Deleted ${doneParts.join(' and ')} from this device.`, any: true };
}

/* ---------------- sound on this device ---------------- */
/** Mono becomes both channels; more than two keeps the first two. Pure. */
export function stereoOf(channels) {
  const L = channels?.[0] || new Float32Array(0);
  return [L, channels?.[1] || L];
}
/** Largest absolute sample of both channels. Pure. */
/** Where his voice last sounds, in seconds from the start of `pcm` (after the lead-in): the last sample louder than a tenth of the
 *  clip's peak (at least 0.01). A recording runs on in silence until it stops (by itself 1.5 s after the scene), and that silent tail
 *  is not "too long". Pure. (join lead, Wave 7) */
export function voicedEnd(L, R = L, rate = RATE) {
  const thr = Math.max(0.01, peakOf(L, R) * 0.1);
  for (let i = L.length - 1; i >= 0; i--) if (Math.abs(L[i]) > thr || Math.abs(R[i]) > thr) return (i + 1) / rate;
  return 0;
}
export function peakOf(L, R = L) { let p = 0; for (let i = 0; i < L.length; i++) { const a = Math.abs(L[i]); if (a > p) p = a; } if (R !== L) for (let i = 0; i < R.length; i++) { const a = Math.abs(R[i]); if (a > p) p = a; } return p; }
/** Cut the lead-in off exactly: the first `leadSec` seconds go. Pure (views, no copy). */
export function trimLead(pcm, leadSec = 0, rate = RATE) {
  const n = Math.max(0, Math.min(pcm.L.length, Math.round((Number(leadSec) || 0) * rate)));
  const L = pcm.L.subarray(n), R = (pcm.R || pcm.L) === pcm.L ? L : pcm.R.subarray(n);
  return { L, R, sec: L.length / rate, peak: pcm.peak };
}
/** Decode a recording or audio file on this device to 48 kHz stereo. Mono becomes both channels. */
export async function decode48k(blobOrBuffer) {
  const buf = blobOrBuffer instanceof Blob ? await blobOrBuffer.arrayBuffer() : blobOrBuffer instanceof ArrayBuffer ? blobOrBuffer.slice(0) : ArrayBuffer.isView(blobOrBuffer) ? blobOrBuffer.buffer.slice(blobOrBuffer.byteOffset, blobOrBuffer.byteOffset + blobOrBuffer.byteLength) : null;
  if (!buf || !buf.byteLength) throw new Error("This browser can't open that file. MP3, M4A or WAV usually work.");
  let ab;
  try { ab = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(buf); } catch { throw new Error("This browser can't open that file. MP3, M4A or WAV usually work."); }
  const chans = []; for (let c = 0; c < Math.min(2, ab.numberOfChannels); c++) chans.push(ab.getChannelData(c));
  const [L, R] = stereoOf(chans);
  return { L, R, sec: ab.length / RATE, peak: peakOf(L, R) };
}
const DECODED = new Map();
/** A clip decoded (kept in memory for a few clips, so Play and Make do not decode twice). */
export async function decodedClip(clip) {
  if (DECODED.has(clip.id)) return DECODED.get(clip.id);
  const d = await decode48k(clip.data);
  DECODED.set(clip.id, d); if (DECODED.size > 8) DECODED.delete(DECODED.keys().next().value);
  return d;
}

/* ---------------- the microphone (only when he presses Record) ---------------- */
/** Console-only test hook (nothing in the UI reaches it): set `testHook.stream = () => MediaStream` to record from a generated
 *  stream (e.g. an OscillatorNode through a MediaStreamDestination) instead of the microphone, through the same code path. */
export const testHook = { stream: null };
/* R63: right for any browser (the owner may open the workspace in Safari or Chrome) */
export const MIC_HELP = 'To allow it, open this site\'s settings in your browser and allow the microphone (in Chrome: the icon left of the address bar, then Site settings; in Safari: Safari > Settings for This Website). You can still make a file with no voice or with an audio file.';
/* R62: browser-neutral (the workspace may be opened in any browser); the help after it is unchanged */
const MIC_WHY = { denied: 'this browser blocked it for this site', missing: 'no microphone was found', busy: 'the microphone could not be started' };
/** The plain words when the microphone can't be used. */
export const micWords = (kind) => `Tubeline can't use the microphone: ${MIC_WHY[kind] || MIC_WHY.busy}. ${MIC_HELP}`;
class MicError extends Error { constructor(kind) { super(micWords(kind)); this.kind = kind; this.mic = true; } }
async function micStream() {
  if (typeof testHook.stream === 'function') return testHook.stream();
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError('missing');
  try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false } }); }
  catch (e) {
    const n = e?.name || '';
    throw new MicError(n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError' ? 'missing' : 'busy');
  }
}
/** The recording format this browser offers (probed with full strings). */
export function recordMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  return ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm', 'audio/mp4'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch { return false; } }) || '';
}
/** Record from the microphone until `signal` aborts (Stop), the scene's end, or the microphone goes away. The ONLY place the
 *  microphone is asked for. onStart(startedAt) runs once recording has really started (performance.now() clock); onLevel(0..1) runs
 *  while it records. Returns { blob, startedAt, mime, tracks } (tracks: the stopped tracks, for checks). Every track is stopped in
 *  `finally`, so the microphone is off the moment recording stops, whatever happened. */
export async function recordClip({ onLevel, onStart, signal } = {}) {
  if (!signal) throw new Error('recordClip needs a signal to stop it.');
  if (signal.aborted) throw new DOMException('Stopped before recording started.', 'AbortError');
  if (typeof MediaRecorder === 'undefined') throw new MicError('busy');
  let stream = null, ctx = null, raf = 0, tracks = [];
  try {
    stream = await micStream();
    tracks = stream.getAudioTracks();
    if (!tracks.length) throw new MicError('missing');
    if (signal.aborted) throw new DOMException('Stopped before recording started.', 'AbortError');
    const mime = recordMime(), rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 128000 } : undefined), parts = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    /* the level meter: an analyser on the same stream (nothing is recorded from it) */
    if (onLevel && typeof AudioContext !== 'undefined') {
      try {
        ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an); ctx.resume?.().catch(() => {});
        const buf = new Float32Array(an.fftSize);
        const tick = () => { an.getFloatTimeDomainData(buf); let p = 0; for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > p) p = a; } try { onLevel(p); } catch { /* a meter never stops recording */ } raf = requestAnimationFrame(tick); };
        raf = requestAnimationFrame(tick);
      } catch { ctx = null; }
    }
    const startedAt = await new Promise((res, rej) => {
      rec.onstart = (e) => res(e && e.timeStamp > 0 && Math.abs(e.timeStamp - performance.now()) < 5000 ? e.timeStamp : performance.now());
      rec.onerror = (e) => rej(e?.error || new Error('The recording stopped with an error.'));
      rec.start();
    });
    try { onStart?.(startedAt); } catch { /* the caller's problem, not the recording's */ }
    await new Promise((res) => {
      if (signal.aborted) { res(); return; }
      signal.addEventListener('abort', res, { once: true });
      for (const t of tracks) t.addEventListener('ended', res, { once: true });   // unplugged or switched off mid-way
    });
    const stopped = new Promise((res) => { rec.onstop = res; });
    if (rec.state !== 'inactive') rec.stop();
    await stopped;
    return { blob: new Blob(parts, { type: rec.mimeType || mime || 'audio/webm' }), startedAt, mime: rec.mimeType || mime, tracks };
  } finally {
    cancelAnimationFrame(raf);
    for (const t of (stream?.getTracks() || [])) { try { t.stop(); } catch { /* already stopped */ } }
    if (ctx) ctx.close().catch(() => {});
  }
}

/* ---------------- placing the sound on the take's planned clock ---------------- */
/* FNV-1a 64-bit, as 16 hex characters */
function fnv64(text) {
  let h = 0xcbf29ce484222325n; const P = 0x100000001b3n, M = 0xffffffffffffffffn;
  for (const b of new TextEncoder().encode(String(text))) { h ^= BigInt(b); h = (h * P) & M; }
  return h.toString(16).padStart(16, '0');
}
/** A scene's words, as a fingerprint (export.js decides it; placeSound compares it): a recording made before the words changed is
 *  said to be out of date. */
export const sceneHash = exSceneHash;
/** Each scene's words fingerprint, by scene id (stored with an "all in one go" recording). */
export const sceneHashes = (take) => Object.fromEntries((take?.scenes || []).map(s => [s.id, sceneHash(s)]));

/** Which recordings the file uses: 'scene', 'whole' or '' (none). The way he picked (or recorded) last wins. Pure. */
export function voiceWay(clips = []) {
  const last = (mode) => Math.max(0, ...clips.filter(c => c.mode === mode && c.chosen).map(c => Date.parse(c.pickedAt || c.at) || 0));
  const s = last('scene'), w = last('whole');
  return !s && !w ? '' : w > s ? 'whole' : 'scene';
}
/** The clips placeSound gets for one way, in its shape: [{ id, mode, sceneId, sceneHash, sec (the whole recording), lead (cut off
 *  by placeSound as `from`), chosen, at, peak, staleScenes, clip }]. Only the chosen recording of each slot. A scene recording whose
 *  scene is gone is left out. staleScenes ('whole' only): scenes whose words changed since it was recorded. Pure. */
export function placedClips(take, clips = [], way = 'scene') {
  const scenes = take?.scenes || [];
  /* voiced: where his voice last sounds, on the same clock as sec (only for his recordings; an audio file is judged by its length) */
  const shape = (c, mode, extra = {}) => ({ id: c.id, mode, sceneId: c.sceneId || '', sceneHash: c.sceneHash || '', sec: (Number(c.sec) || 0) + (Number(c.lead) || 0), lead: Number(c.lead) || 0, chosen: true, at: c.at, peak: Number(c.peak) || 0,
    voiced: mode !== 'file' && Number(c.voiced) > 0 ? Number(c.voiced) + (Number(c.lead) || 0) : undefined, staleScenes: [], clip: c, ...extra });
  if (way === 'whole') {
    const c = clips.find(x => x.mode === 'whole' && x.chosen); if (!c) return [];
    const staleScenes = scenes.map((s, i) => (c.hashes && c.hashes[s.id] !== undefined ? c.hashes[s.id] !== sceneHash(s) : true) ? i : -1).filter(i => i >= 0);
    return [shape(c, 'whole', { staleScenes })];
  }
  if (way === 'file') { const c = clips.find(x => x.mode === 'file'); return c ? [shape(c, 'file')] : []; }
  return clips.filter(x => x.mode === 'scene' && x.chosen && scenes.some(s => s.id === x.sceneId)).map(c => shape(c, 'scene'));
}
/** Lay the placed segments into one stereo track of exactly `total` samples. Each segment: { clipId, at, from, len, fadeOut }
 *  (seconds). A cut segment fades out over fadeOut. Nothing is stretched or sped up. Pure. */
export function mixSound(total, segments = [], pcmById = {}, rate = RATE) {
  const L = new Float32Array(total), R = new Float32Array(total);
  for (const g of segments) {
    const src = pcmById[g.clipId]; if (!src) continue;
    const at = Math.max(0, Math.round((Number(g.at) || 0) * rate)), from = Math.max(0, Math.round((Number(g.from) || 0) * rate));
    const len = Math.max(0, Math.min(Math.round((Number(g.len) || 0) * rate), src.L.length - from, total - at)), fade = Math.min(len, Math.round((Number(g.fadeOut) || 0) * rate));
    const sL = src.L, sR = src.R || src.L;
    for (let i = 0; i < len; i++) {
      const k = fade && i >= len - fade ? (len - i - 1) / fade : 1;
      L[at + i] = Math.max(-1, Math.min(1, L[at + i] + sL[from + i] * k));
      R[at + i] = Math.max(-1, Math.min(1, R[at + i] + sR[from + i] * k));
    }
  }
  return [L, R];
}
/** "3", "3 and 7", "2, 3 and 7" */
const listWords = (ns) => ns.length < 2 ? String(ns[0] ?? '') : `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`;
const oneDp = (x) => (Math.round(x * 10) / 10).toFixed(1);
/** What he should know before making the file with his voice: [{ text, kind: 'warn' | 'info' }]. Pure. Never blocks. */
export function voiceNotes(take, clips = [], way = voiceWay(clips), placed = null) {
  const plan = framePlan(take); if (!plan || !way) return [];
  const use = placedClips(take, clips, way), p = placed || placeSound(plan, use, way), out = [];
  for (const c of p.cuts || []) {
    if (way === 'whole') out.push({ kind: 'warn', text: `Your recording is ${oneDp(c.over)} s longer than the video: the end will be cut off at ${clock(plan.sec)}, ${CUT_FADE_WORDS}.` });
    else out.push({ kind: 'warn', text: `Scene ${c.scene + 1}'s recording is ${oneDp(c.over)} s longer than the scene: the end will be cut off. Say it a little faster, or make the scene longer with Request changes.` });
  }
  if (way === 'scene') {
    const gaps = (p.gaps || []).map(i => i + 1);
    if (gaps.length === 1) out.push({ kind: 'info', text: `Scene ${gaps[0]} has no recording: it will be silent.` });
    else if (gaps.length) out.push({ kind: 'info', text: `Scenes ${listWords(gaps)} have no recording: they will be silent.` });
  } else {
    const w = use[0], have = w ? w.sec - w.lead : 0; if (w && have < plan.sec - 1) { const gap = Math.round(plan.sec - have); out.push({ kind: 'info', text: `Your recording is ${clock(have)} and the video is ${clock(plan.sec)}. The last ${gap} ${gap === 1 ? 'second' : 'seconds'} will be silent.` }); }
  }
  const stale = way === 'whole' ? (use[0]?.staleScenes || []).map(i => i + 1) : (p.stale || []).map(i => i + 1);
  if (stale.length === 1) out.push({ kind: 'warn', text: `The words of scene ${stale[0]} changed since you recorded it.` });
  else if (stale.length) out.push({ kind: 'warn', text: `The words of scenes ${listWords(stale)} changed since you recorded them.` });
  if (use.some(c => c.peak >= 0.999)) out.push({ kind: 'warn', text: 'Too loud in places: move back from the microphone and record again.' });
  return out;
}
/** The words for his audio file in the file's facts (R63: export.js audioFileLabel, the one function, built on audioFit):
 *  "Your file: narration.mp3, cut to 0:49" / "Your file: short20.wav (0:20; the last 29 seconds are silent)". Pure. */
export function fileLabel(name, audioSec, videoSec, opts = {}) { return audioFileLabel(name, audioSec, videoSec, opts); }
const VOICE_LABEL = { scene: 'Your voice, recorded scene by scene', whole: 'Your voice, recorded in one go' };
const NONE_LABEL = 'None: pictures and captions only';
const aiOf = (c) => c?.ai === 'yes' ? true : c?.ai === 'no' ? false : null;

/** A sound choice: 'none' | 'voice' | 'file', or { kind, videoId, way, frames, clips }. */
function normChoice(choice) { return typeof choice === 'string' ? { kind: choice } : { kind: 'none', ...(choice || {}) }; }
/** The sound's fingerprint: '' for no voice; else FNV-1a of the kind, the way, the chosen clip ids and modes, and the plan's length
 *  in frames. Studio passes it to export.js fileState; makeFile stores it on the file note. Pure. */
export function soundKey(choice, clips = []) {
  const c = normChoice(choice); if (c.kind === 'none' || !['voice', 'file'].includes(c.kind)) return '';
  const list = clips || [], way = c.kind === 'file' ? 'file' : (c.way || voiceWay(list));
  const ids = (way === 'file' ? list.filter(x => x.mode === 'file') : list.filter(x => x.mode === way && x.chosen)).map(x => `${x.id}|${x.mode}|${x.sceneId || ''}`).sort();
  return fnv64(JSON.stringify([c.kind, way, ids, Number(c.frames) || 0]));
}

/** The sound for the file, exactly frames x 1600 samples long (48 kHz stereo), or kind 'none' (export.js makes digital silence).
 *  choice: from voiceSummary(...).choice(kind), or { kind, videoId[, way, clips] }. Decodes the chosen clips, cuts each lead-in
 *  off, places them with export.js placeSound and fades the cuts. Throws the plain reason when the chosen sound is missing. */
export async function soundFor(take, choice) {
  const c = normChoice(choice), plan = framePlan(take);
  const none = { kind: 'none', pcm: null, sec: plan?.sec || 0, label: NONE_LABEL, key: '', notes: [], soundAi: null };
  if (c.kind === 'none' || !plan) return none;
  const clips = c.clips || await listClips(c.videoId || take.videoId, take.id), total = plan.frames * SAMPLES_PER_FRAME;
  if (c.kind === 'voice') {
    const way = c.way || voiceWay(clips);
    if (!way) throw new Error('No recording of your voice is chosen for this take. Record one, or choose another sound.');
    const use = placedClips(take, clips, way); if (!use.length) throw new Error('No recording of your voice is chosen for this take. Record one, or choose another sound.');
    const pcm = {};
    for (const u of use) { const d = await decodedClip(u.clip); pcm[u.id] = d; u.sec = d.sec; }   // the lead-in is cut off by placeSound (from)
    const placed = placeSound(plan, use, way), [L, R] = mixSound(total, placed.segments, pcm);
    return { kind: 'voice', pcm: [L, R], sec: plan.sec, label: VOICE_LABEL[way], key: soundKey({ kind: 'voice', way, frames: plan.frames }, clips), notes: voiceNotes(take, clips, way, placed).map(n => n.text), soundAi: null, way };
  }
  const f = clips.find(x => x.mode === 'file'); if (!f) throw new Error('No audio file is chosen for this take. Choose one, or choose another sound.');
  const d = await decodedClip(f), fit = audioFit(d.sec, plan.sec, { peak: d.peak });
  const placed = placeSound(plan, [{ id: f.id, mode: 'file', sec: d.sec, lead: 0, chosen: true, at: f.at }], 'file'), [L, R] = mixSound(total, placed.segments, { [f.id]: d });
  return { kind: 'file', pcm: [L, R], sec: plan.sec, label: fileLabel(f.name, d.sec, plan.sec, { peak: d.peak }), key: soundKey({ kind: 'file', frames: plan.frames }, clips), notes: [fit.words], soundAi: aiOf(f), fit };
}

/** Everything Studio's Video file card needs about his voice and file for one take (reads this device only; changes nothing).
 *  defaultSound: 'voice' when a recording is chosen, else 'none' (never a choice that needs the microphone). */
export async function voiceSummary(video, take) {
  let clips = [];
  try { clips = await listClips(video?.id, take?.id); } catch { clips = []; }
  const plan = framePlan(take), way = voiceWay(clips), file = clips.find(c => c.mode === 'file') || null, frames = plan?.frames || 0;
  const fit = file && plan ? audioFit(file.sec, plan.sec, { peak: file.peak }) : null;
  const choice = (kind) => ({ kind, videoId: video?.id || '', way: kind === 'voice' ? way : kind === 'file' ? 'file' : '', frames, clips });
  return {
    clips, way, hasVoice: !!way, file, fit, defaultSound: way ? 'voice' : 'none', ai: aiOf(file),
    counts: { scene: clips.filter(c => c.mode === 'scene').length, whole: clips.filter(c => c.mode === 'whole').length, file: file ? 1 : 0 },
    choice,
    key: (kind) => soundKey(choice(kind), clips),
    notes: (kind) => kind === 'voice' ? voiceNotes(take, clips, way) : kind === 'file' && fit ? [{ kind: fit.fit === 'fits' ? 'info' : 'warn', text: fit.words }] : [],
    label: (kind) => kind === 'voice' ? (VOICE_LABEL[way] || 'Your voice (nothing recorded yet)') : kind === 'file' ? (file ? fileLabel(file.name, file.sec, plan?.sec || 0, { peak: file.peak }) : 'No audio file chosen yet') : NONE_LABEL
  };
}

/* ---------------- self check (pure parts: no database, no microphone, no decoding) ---------------- */
export function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const done = { status: 'done', version: 1 };
    const take = { id: 'var_vc', label: 'A', version: 2, stages: { storyboard: done }, scenes: [{ id: 's1', text: 'One two.', dur: 2 }, { id: 's2', text: 'Three four five.', dur: 3 }, { id: 's3', text: 'Six.', dur: 2.5 }] };
    const plan = framePlan(take);
    ok(plan && plan.frames === 225, `framePlan of a 7.5 s test take: 225 frames (${plan?.frames})`);
    /* mono to stereo */
    const mono = new Float32Array([0.1, -0.2, 0.3]), [mL, mR] = stereoOf([mono]), st = stereoOf([mono, new Float32Array([1, 1, 1])]);
    ok(mL === mono && mR === mono && st[1][0] === 1 && stereoOf([mono, mono, mono]).length === 2, 'Mono becomes both channels; stereo stays stereo; more than two keeps two');
    /* lead-in trim */
    const ramp = new Float32Array(RATE); for (let i = 0; i < ramp.length; i++) ramp[i] = i / RATE;
    const tr = trimLead({ L: ramp, R: ramp }, 0.25);
    ok(tr.L.length === 36000 && tr.L[0] === ramp[12000] && tr.R === tr.L && trimLead({ L: ramp, R: ramp }, 5).L.length === 0 && trimLead({ L: ramp, R: ramp }, 0).L.length === RATE, 'The lead-in is cut off exactly (0.25 s = 12,000 samples; never more than the clip)');
    /* placement (export.js placeSound): each clip's `sec` is what is kept after its lead-in; the lead-in is cut off as `from` */
    const now = Date.now(), iso = (d) => new Date(now + d).toISOString();
    const clips = [
      { id: 'c1', mode: 'scene', sceneId: 's1', sceneHash: sceneHash(take.scenes[0]), sec: 1.5, lead: 0.25, peak: 0.5, chosen: true, at: iso(0), pickedAt: iso(0) },
      { id: 'c1b', mode: 'scene', sceneId: 's1', sceneHash: sceneHash(take.scenes[0]), sec: 1.9, lead: 0.2, peak: 0.5, chosen: false, at: iso(-5) },
      { id: 'c2', mode: 'scene', sceneId: 's2', sceneHash: sceneHash({ text: 'Old words.' }), sec: 4.3, lead: 0, peak: 1, chosen: true, at: iso(1), pickedAt: iso(1) },
      { id: 'cx', mode: 'scene', sceneId: 'gone', sceneHash: '', sec: 2, lead: 0, peak: 0.2, chosen: true, at: iso(1), pickedAt: iso(1) }
    ];
    const use = placedClips(take, clips, 'scene'), P = placeSound(plan, use, 'scene');
    const s1 = P.segments.find(g => g.clipId === 'c1'), s2 = P.segments.find(g => g.clipId === 'c2');
    ok(use.length === 2 && use.every(u => u.chosen) && !use.some(u => u.id === 'cx' || u.id === 'c1b') && Math.abs(use[0].sec - 1.75) < 1e-9 && use[0].lead === 0.25, 'Only the chosen recording of each scene is used (a scene that is gone is left out); placeSound gets the whole recording and its lead-in');
    ok(!!s1 && Math.abs(s1.at) < 1e-9 && Math.abs(s1.from - 0.25) < 1e-9 && Math.abs(s1.len - 1.5) < 1e-6 && !(s1.fadeOut > 0) && !!s2 && Math.abs(s2.at - 2) < 1e-6 && Math.abs(s2.len - 3) < 1e-6 && Math.abs(s2.fadeOut - 0.06) < 1e-6,
      "placeSound: each scene recording starts at its scene's start after its lead-in; one longer than its scene is cut at its end with a 60 ms fade");
    ok(JSON.stringify(P.gaps) === '[2]' && P.cuts.length === 1 && P.cuts[0].scene === 1 && Math.abs(P.cuts[0].over - 1.3) < 1e-6 && JSON.stringify(P.stale) === '[1]', 'placeSound: scene 3 is silent, scene 2 is cut by 1.3 s and its words changed');
    /* mixing: exact length, the lead-in cut exactly, placement and the fade */
    const one = (sec) => { const a = new Float32Array(Math.round(sec * RATE)).fill(0.5); return { L: a, R: a }; };
    const c1src = new Float32Array(Math.round(1.75 * RATE)); for (let i = 0; i < c1src.length; i++) c1src[i] = i < 12000 ? 0.9 : 0.5;   // 0.25 s of countdown noise, then his voice
    const [L, R] = mixSound(plan.frames * SAMPLES_PER_FRAME, P.segments, { c1: { L: c1src, R: c1src }, c2: one(4.3) });
    const firstAfter = (from) => { for (let i = from; i < L.length; i++) if (L[i] !== 0) return i; return -1; };
    ok(L.length === 225 * 1600 && R.length === L.length, `The sound is exactly frames x 1600 samples (${L.length})`);
    ok(L[0] === 0.5 && !L.slice(0, 72000).some(x => x > 0.6), 'The lead-in is cut off exactly: the first sample of the file is the first sample after the countdown');
    ok(L[71999] === 0.5 && L[72000] === 0 && firstAfter(72000) === 96000 && L[96000 + 3 * RATE - 2880 - 1] === 0.5 && L[96000 + 3 * RATE - 1] === 0 && L[96000 + 3 * RATE - 1440] > 0.2 && L[96000 + 3 * RATE - 1440] < 0.3 && L[240000] === 0,
      'Mixing: scene 1 fills 1.5 s then silence; scene 2 starts at exactly 2.0 s and fades to nothing over its last 60 ms; scene 3 is silent');
    /* one go: at 0, cut at the video's end */
    const whole = [{ id: 'w1', mode: 'whole', sec: 9, lead: 0.4, peak: 0.4, chosen: true, at: iso(2), pickedAt: iso(2), hashes: sceneHashes(take) }];
    const PW = placeSound(plan, placedClips(take, whole, 'whole'), 'whole'), gw = PW.segments[0];
    ok(PW.segments.length === 1 && Math.abs(gw.at) < 1e-9 && Math.abs(gw.from - 0.4) < 1e-9 && Math.abs(gw.len - 7.5) < 1e-6 && Math.abs(gw.fadeOut - 0.75) < 1e-6 && PW.cuts.length === 1, "All in one go: placed at 0:00 after its lead-in and cut at the video's end, fading out over 0.75 s (R63: audible, not a 60 ms click)");
    const PF = placeSound(plan, placedClips(take, [{ id: 'f1', mode: 'file', sec: 5, lead: 0, at: iso(0) }], 'file'), 'file');
    ok(PF.segments.length === 1 && PF.segments[0].len === 5 && PF.segments[0].fadeOut === 0, 'His audio file: placed at 0:00, a shorter one is not stretched');
    /* the notes before making the file */
    const N = voiceNotes(take, clips, 'scene', P).map(n => n.text);
    ok(N.includes("Scene 2's recording is 1.3 s longer than the scene: the end will be cut off. Say it a little faster, or make the scene longer with Request changes.") && N.includes('Scene 3 has no recording: it will be silent.')
      && N.includes('The words of scene 2 changed since you recorded it.') && N.includes('Too loud in places: move back from the microphone and record again.'), `The notes say the cut, the silent scene, the changed words and the loud take (${N.join(' | ')})`);
    const changed = { ...take, scenes: take.scenes.map((s, i) => i === 2 ? { ...s, text: 'Seven.' } : s) };
    ok(placedClips(changed, whole, 'whole')[0].staleScenes.join() === '2' && voiceNotes(changed, whole, 'whole').some(n => n.text === 'The words of scene 3 changed since you recorded it.'), 'All in one go: a scene whose words changed since is named');
    /* which way, and the fingerprint */
    ok(voiceWay([]) === '' && voiceWay(clips) === 'scene' && voiceWay([...clips, ...whole]) === 'whole' && voiceWay([...clips, { ...whole[0], pickedAt: iso(-60) }]) === 'scene', 'The way picked or recorded last is the one used');
    const k1 = soundKey({ kind: 'voice', way: 'scene', frames: 225 }, clips), k2 = soundKey({ kind: 'voice', way: 'scene', frames: 225 }, clips.map(c => c.id === 'c1' ? { ...c, chosen: false } : c.id === 'c1b' ? { ...c, chosen: true } : c));
    ok(soundKey('none', clips) === '' && /^[0-9a-f]{16}$/.test(k1) && k1 === soundKey({ kind: 'voice', way: 'scene', frames: 225 }, [...clips].reverse()) && k1 !== k2 && k1 !== soundKey({ kind: 'voice', way: 'scene', frames: 226 }, clips) && k1 !== soundKey({ kind: 'voice', way: 'whole', frames: 225 }, [...clips, ...whole]),
      'soundKey: empty for no voice; the same for the same choice; changes with the recording picked, the way and the length');
    ok(fileLabel('narration.mp3', 72, 49) === 'Your file: narration.mp3, cut to 0:49' && fileLabel('narration.mp3', 49, 49) === 'Your file: narration.mp3' && fileLabel('short20.wav', 20, 49) === 'Your file: short20.wav (0:20; the last 29 seconds are silent)',
      'The audio file\'s words: "cut to 0:49" only when it is cut; R63: a short file says its silent end');
    /* R63: the blocked-microphone help is right for any browser, not Chrome's steps alone */
    ok(/this site's settings in your browser/.test(MIC_HELP) && /Chrome/.test(MIC_HELP) && /Safari/.test(MIC_HELP) && micWords('denied').endsWith(MIC_HELP), 'R63 micWords: the help says how to allow the microphone in any browser (Chrome and Safari named)');
    /* R63: a long audio file fades out audibly where it is cut (0.75 s), not a 60 ms click */
    { const plan2 = framePlan(take), PL = placeSound(plan2, [{ id: 'fl', mode: 'file', sec: 20, lead: 0, at: iso(0) }], 'file'), rate = 1000, tot = Math.round(plan2.sec * rate);
      const src = { fl: { L: new Float32Array(20 * rate).fill(0.5), R: new Float32Array(20 * rate).fill(0.5) } }, [Lm] = mixSound(tot, PL.segments, src, rate);
      const at = (s) => Lm[Math.min(tot - 1, Math.round(s * rate))];
      ok(PL.segments[0].fadeOut === 0.75 && Math.abs(at(plan2.sec - 1) - 0.5) < 1e-6 && at(plan2.sec - 0.375) > 0.2 && at(plan2.sec - 0.375) < 0.3 && Math.abs(Lm[tot - 1]) < 0.01,
        `R63 mixing: a long file plays at full level until 0.75 s before the end, is half way down 0.375 s before it (${at(plan2.sec - 0.375).toFixed(3)}) and silent at the end`); }
    /* R61: what is kept on this device, in words: a chosen audio file is never called a voice recording */
    { const W = (all) => usageWords(usageOf(all)), B = (mode, bytes) => ({ mode, bytes });
      const f1 = W([B('file', 5.3e6)]), r3 = W([B('scene', 1e6), B('scene', 1e6), B('whole', 0.1e6)]), mix = W([B('scene', 2e6), B('whole', 2e6), B('file', 3.4e6)]), one = W([B('scene', 0.5e6)]);
      ok(f1.line === 'On this device: 1 audio file you chose, 5.3 MB.' && f1.ask === 'Delete the audio file you chose on this device?' && f1.done === 'Deleted 1 audio file from this device.' && !/recording/.test(f1.line + f1.ask + f1.done)
        && r3.line === 'On this device: 3 voice recordings, 2.1 MB.' && r3.ask === 'Delete all 3 voice recordings on this device?' && one.ask === 'Delete the one voice recording on this device?'
        && mix.line === 'On this device: 2 voice recordings and 1 audio file you chose, 7.4 MB.' && mix.ask === 'Delete all 2 voice recordings and the audio file you chose on this device?' && mix.done === 'Deleted 2 voice recordings and 1 audio file from this device.'
        && W([]).line === 'Voice recordings and audio files on this device: none.' && !W([]).any && !usageWords(null).any && /could not read/.test(usageWords({ error: true }).line)
        && usageOf([B('file', 1), B('scene', 2)]).recordings === 1 && usageOf([B('file', 1), B('scene', 2)]).files === 1 && usageOf([B('file', 1), B('scene', 2)]).count === 2,
        `usageWords: an audio file is called an audio file, recordings are recordings (${f1.line} | ${mix.line})`); }
    ok(micWords('denied').startsWith("Tubeline can't use the microphone: this browser blocked it for this site. To allow it,") && !/chrome/i.test(Object.values(MIC_WHY).join(' ')) && micWords('missing').includes('no microphone was found') && micWords('missing').endsWith('You can still make a file with no voice or with an audio file.'), 'The microphone words, plain');
    /* join: a recording that runs on in silence until it stops by itself is not "too long"; one whose voice runs past the scene is */
    { const tone = new Float32Array(RATE * 4); for (let i = 0; i < RATE * 2.5; i++) tone[i] = 0.4 * Math.sin(i / 7); for (let i = RATE * 2.5; i < tone.length; i++) tone[i] = 0.002;   // 2.5 s of voice, then room noise
      const ve = voicedEnd(tone), t2 = { id: 'tv', label: 'A', version: 1, scenes: [{ id: 's1', text: 'One.', dur: 3 }, { id: 's2', text: 'Two.', dur: 2 }], stages: { storyboard: { status: 'done', version: 1 } } };
      const c = (sec, voiced) => ({ id: 'v' + sec, mode: 'scene', sceneId: 's1', sceneHash: sceneHash(t2.scenes[0]), sec, lead: 0.2, voiced, peak: 0.4, chosen: true, at: iso(0) });
      ok(Math.abs(ve - 2.5) < 0.01 && voicedEnd(new Float32Array(100)) === 0 && !voiceNotes(t2, [c(4.5, 2.5)], 'scene').some(n => /longer than the scene/.test(n.text))
        && voiceNotes(t2, [c(4.5, 3.6)], 'scene').some(n => n.text.startsWith("Scene 1's recording is 0.6 s longer than the scene")) && voiceNotes(t2, [c(4.5)], 'scene').some(n => /1\.5 s longer/.test(n.text)),
        `A silent tail is not "too long": only his voice past the scene's end is (voiced end ${ve.toFixed(2)} s)`); }
  } catch (e) { fail.push('voiceover.selfCheck stopped: ' + (e?.message || e)); }
  return { ok: !fail.length, pass, fail };
}
