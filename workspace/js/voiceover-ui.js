/* Wave 7 (docs/WAVE7-BRIEF.md sections 2b and 2c): the voice recorder and the audio-file dialog. Builder C.
 * Studio's Video file card imports this module by namespace with a fallback (a missing name never stops Studio loading):
 *   openRecorder({ store, video, take, mode, sceneId }) -> resolves { clips, way } when the dialog closes
 *   chooseAudioFile({ video, take })                    -> resolves the kept audio-file record, or null, when it closes
 * After either resolves, the card reads voiceover.js voiceSummary(video, take) again for its notes, and keeps the take's chosen sound
 * with its new soundKey (studio.js keepSound -> store.ACTIONS.setTakeSound), so every screen judges the file by it (R61).
 *
 * Honest rules kept here: the microphone is asked for only when he presses a Record button (voiceover.js recordClip is the only
 * caller of getUserMedia) and is switched off the moment recording stops; the practice voice never plays while recording (it would be
 * picked up) and can never go into a recording or a file; recordings stay in this browser on this device (IndexedDB tl-voice-v1);
 * nothing is uploaded or fetched from another site. Opening a dialog changes nothing; only the buttons he presses do.
 * The pictures are drawn by the file's own frame renderer (export.js renderFrame, 540 x 960) so what he sees is what the file shows.
 */
import { esc } from './ui.js';
import * as VO from './voiceover.js';
import * as EX from './export.js';
import * as PL from './player.js';

const PW = 540, PH = 960;
const CAPTIONS_NOTE = 'Captions follow the planned timing. Use them as your prompt to stay in time.';
const KEPT_NOTE = 'Kept in this browser on this device only. Never uploaded or sent anywhere.';
const secs = (x) => `${(Math.round((Number(x) || 0) * 10) / 10).toFixed(1)} s`;
const durWords = (d) => { const v = Math.max(0.5, Number(d) || 0); return `${Number.isInteger(v) ? v : v.toFixed(1)} s`; };
const timeOf = (iso) => { try { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso)); } catch { return ''; } };
const chip = (label, kind) => `<span class="chip chip-${kind}"><i aria-hidden="true"></i>${esc(label)}</span>`;
const lessMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/* ---------------- the pictures: the file's frame renderer, or the page's own drawing while it is not available ---------------- */
function makePicture(frame) {
  const canvas = frame.querySelector('canvas'), dom = frame.querySelector('.vo-svg'), ctx = canvas.getContext('2d');
  let style = null, mode = '', busy = false, want = null, ready = null;
  const init = () => ready || (ready = (async () => {
    try { style = await EX.frameStyle(); mode = 'canvas'; } catch { mode = 'dom'; }
  })());
  async function paint(take, t) {
    if (mode === 'canvas') {
      try { await EX.renderFrame(take, t, { ctx, style, width: PW, height: PH }); canvas.hidden = false; dom.hidden = true; return; } catch { mode = 'dom'; }
    }
    let s = null; try { s = PL.stillAt(take, t, { playing: true, motion: true }); } catch { s = null; }
    dom.innerHTML = s?.svg || ''; dom.hidden = false; canvas.hidden = true;
  }
  /** Draw the take at t seconds. Frames are skipped when drawing falls behind (only the newest wish is kept). */
  async function draw(take, t) {
    want = [take, t]; if (busy) return; busy = true;
    try { await init(); while (want) { const [tk, tt] = want; want = null; await paint(tk, tt); } } finally { busy = false; }
  }
  return { draw, init };
}

/* ---------------- shared dialog shell ---------------- */
function shell(cls, title, sub) {
  const d = document.createElement('dialog'), hid = 'vo-h-' + Math.random().toString(36).slice(2, 8);
  d.className = `dlg vo-dlg ${cls}`; d.setAttribute('aria-labelledby', hid);
  d.innerHTML = `<div class="vo-in"><header class="vo-head"><div><h2 id="${hid}" tabindex="-1">${esc(title)}</h2>${sub ? `<p class="vo-sub">${esc(sub)}</p>` : ''}</div>
    <button type="button" class="btn btn-ghost btn-sm vo-x" data-k="close">Close</button></header><div class="vo-body"></div></div>`;
  document.body.append(d); d.showModal(); d.querySelector('h2').focus();
  return d;
}
function keepFocus(root, fn) {
  const a = document.activeElement, k = a && root.contains(a) ? a.getAttribute('data-k') : '';
  fn();
  if (k) { const n = root.querySelector(`[data-k="${CSS.escape(k)}"]`); if (n && !n.disabled) n.focus(); else root.querySelector('h2')?.focus(); }
}
const currentTake = (store, video, take) => { try { const v = store?.get?.()?.videos?.find(x => x.id === video.id); return v?.variants?.find(x => x.id === take.id) || take; } catch { return take; } };

/* ======================================================================================================================
 * (b) My own voice, recorded here
 * ==================================================================================================================== */
export async function openRecorder({ store, video, take, mode, sceneId } = {}) {
  if (!video || !take) return null;
  let T = currentTake(store, video, take);
  const plan = () => EX.framePlan(T);
  if (!plan()) return null;
  const d = shell('vo-rec', 'Record your voice', `Take ${T.label}, version ${T.version} of “${video.title || 'this Short'}”`);
  const body = d.querySelector('.vo-body');
  body.innerHTML = `<div class="vo-grid">
    <section class="vo-pic" aria-label="Pictures">
      <div class="vo-frame"><canvas width="${PW}" height="${PH}" aria-hidden="true"></canvas><div class="vo-svg" aria-hidden="true" hidden></div>
        <div class="vo-count" aria-hidden="true"></div><div class="vo-tag" hidden></div></div>
      <div class="vo-meter" aria-hidden="true" hidden><i></i></div>
      <p class="vo-now small" role="status" aria-live="polite"></p>
      <div class="vo-picbar"><button type="button" class="btn btn-primary vo-stop" data-k="stop" hidden>Stop</button></div>
    </section>
    <section class="vo-script" aria-label="Your script"></section></div>`;
  const pic = makePicture(body.querySelector('.vo-frame')), script = body.querySelector('.vo-script'), now = body.querySelector('.vo-now'),
    stopBtn = body.querySelector('.vo-stop'), meter = body.querySelector('.vo-meter'), meterBar = meter.querySelector('i'), count = body.querySelector('.vo-count'), tag = body.querySelector('.vo-tag');
  /* mic: the plain words when the microphone could not be used. R62: kept apart from msg so it stays while the dialog is open (a
   * switch between the two ways clears msg, not this); it goes only once a recording really starts (the microphone works then) */
  const S = { clips: [], view: mode === 'whole' ? 'whole' : mode === 'scene' ? 'scene' : '', msg: null, mic: '', confirm: null, busy: null, ctrl: null, audio: null, closed: false };

  const sceneAt = (i) => plan().scenes[i];
  const slotClips = (m, sid) => S.clips.filter(c => c.mode === m && (m !== 'scene' || c.sceneId === sid)).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  async function reload() { T = currentTake(store, video, take); try { S.clips = await VO.listClips(video.id, T.id); } catch (e) { S.clips = []; S.msg = { kind: 'warn', text: e?.message || 'Your recordings could not be read.' }; } }

  function usesLine() {
    const way = VO.voiceWay(S.clips);
    if (!way) return 'Nothing recorded yet. Until you record, the file can have no voice or an audio file.';
    if (way === 'whole') return 'The file uses: your recording of all in one go.';
    const n = new Set(S.clips.filter(c => c.mode === 'scene' && c.chosen).map(c => c.sceneId)).size;
    return `The file uses: your scene-by-scene recordings (${n} of ${T.scenes.length} ${T.scenes.length === 1 ? 'scene' : 'scenes'} recorded).`;
  }
  function takeRow(c, k, slotLabel) {
    const used = c.chosen, conf = S.confirm?.type === 'delete' && S.confirm.id === c.id;
    return `<li class="vo-take${used ? ' is-used' : ''}">
      <div class="vo-take-t"><strong>Recording ${k}</strong><span class="small faint">${esc(secs(c.sec))} · made ${esc(timeOf(c.at))}</span>${used ? chip('Used in the file', 'ok') : ''}</div>
      ${conf ? `<div class="vo-confirm" role="group" aria-label="Delete recording ${k}"><p class="small">Delete recording ${k} of ${esc(slotLabel)}? This can't be undone.</p>
        <div class="vo-acts"><button type="button" class="btn btn-ghost btn-sm" data-k="keep-${c.id}" data-act="keep">Keep it</button><button type="button" class="btn btn-sm vo-danger" data-k="del-yes-${c.id}" data-act="del-yes" data-id="${c.id}">Delete</button></div></div>`
      : `<div class="vo-acts"><button type="button" class="btn btn-ghost btn-sm" data-k="play-${c.id}" data-act="play" data-id="${c.id}">Play with pictures</button>
        ${used ? '' : `<button type="button" class="btn btn-ghost btn-sm" data-k="use-${c.id}" data-act="use" data-id="${c.id}">Use this one</button>`}
        <button type="button" class="btn btn-quiet btn-sm" data-k="del-${c.id}" data-act="del" data-id="${c.id}">Delete</button></div>`}</li>`;
  }
  function replaceHtml(m, sid, label) {
    if (!(S.confirm?.type === 'replace' && S.confirm.mode === m && S.confirm.sceneId === sid)) return '';
    const list = slotClips(m, sid);
    return `<div class="vo-confirm" role="group" aria-label="Replace a recording"><p class="small">You have ${list.length} recordings of ${esc(label)}. Which one should the new recording replace?</p>
      <div class="vo-acts"><button type="button" class="btn btn-ghost btn-sm" data-k="rep-no" data-act="keep">Cancel</button>${list.map((c, i) => `<button type="button" class="btn btn-ghost btn-sm" data-k="rep-${c.id}" data-act="rep" data-id="${c.id}">Replace recording ${i + 1}</button>`).join('')}</div></div>`;
  }
  function render() {
    const P = plan(), way = S.view, use = VO.placedClips(T, S.clips, 'scene'), placed = EX.placeSound(P, use, 'scene');
    const cut = new Map((placed.cuts || []).map(c => [c.scene, c.over])), stale = new Set(placed.stale || []);
    /* the notes speak of a way only once it has a recording (nine "no recording" lines before the first one say nothing new) */
    const notes = S.clips.some(c => c.mode === way && c.chosen) ? VO.voiceNotes(T, S.clips, way) : [];
    /* one primary action: Record on the first scene with no recording yet */
    const firstOpen = way === 'scene' ? T.scenes.findIndex(sc => !slotClips('scene', sc.id).length) : -1;
    let rows = '';
    if (way === 'scene') {
      rows = `<ol class="vo-scenes">${T.scenes.map((sc, i) => {
        const list = slotClips('scene', sc.id), chosen = list.find(c => c.chosen), label = `scene ${i + 1}`;
        const st = !chosen ? chip('No recording', 'idle') : stale.has(i) ? chip('Words changed', 'warn') : cut.has(i) ? chip(`${secs(cut.get(i))} too long`, 'warn') : chip('Recorded', 'ok');
        const rec = S.busy?.kind === 'rec' && S.busy.sceneId === sc.id;
        return `<li class="vo-row${rec ? ' is-rec' : ''}" id="vo-scene-${esc(sc.id)}"><div class="vo-row-h"><h3>Scene ${i + 1}</h3><span class="small faint">${esc(durWords(sc.dur))}</span>${st}</div>
          <p class="vo-words">${esc(sc.text)}</p>
          <div class="vo-acts"><button type="button" class="btn btn-sm ${i === firstOpen ? 'btn-primary' : 'btn-ghost'}" data-k="rec-${esc(sc.id)}" data-act="rec" data-mode="scene" data-scene="${esc(sc.id)}">${list.length ? `Record scene ${i + 1} again` : `Record scene ${i + 1}`}</button></div>
          ${replaceHtml('scene', sc.id, label)}
          ${list.length ? `<ul class="vo-takes" aria-label="Recordings of scene ${i + 1}">${list.map((c, k) => takeRow(c, k + 1, label)).join('')}</ul>` : ''}</li>`;
      }).join('')}</ol>`;
    } else {
      const list = slotClips('whole', ''), chosen = list.find(c => c.chosen);
      /* R61: Record and his recordings come first, the script after them: on a desktop window the button is in view without
       * scrolling past the whole script (the captions in the pictures are his prompt while recording) */
      rows = `<div class="vo-row vo-whole${S.busy?.kind === 'rec' && S.busy.mode === 'whole' ? ' is-rec' : ''}"><div class="vo-row-h"><h3>All in one go</h3><span class="small faint">${esc(EX.clock(P.sec))} in all</span>${chosen ? chip('Recorded', 'ok') : chip('No recording', 'idle')}</div>
        <div class="vo-acts"><button type="button" class="btn btn-sm ${list.length ? 'btn-ghost' : 'btn-primary'}" data-k="rec-whole" data-act="rec" data-mode="whole">${list.length ? 'Record all in one go again' : 'Record all in one go'}</button></div>
        ${replaceHtml('whole', '', 'all in one go')}
        ${list.length ? `<ul class="vo-takes" aria-label="Recordings of all in one go">${list.map((c, k) => takeRow(c, k + 1, 'all in one go')).join('')}</ul>` : ''}
        <h4 class="vo-lines-h small faint">The script</h4>
        <ol class="vo-lines" aria-label="The script, scene by scene">${T.scenes.map((sc, i) => `<li><span class="small faint">${esc(EX.clock(P.scenes[i].start))} · Scene ${i + 1}</span><p class="vo-words">${esc(sc.text)}</p></li>`).join('')}</ol></div>`;
    }
    const delAll = S.confirm?.type === 'take';
    keepFocus(d, () => {
      script.innerHTML = `
        ${S.mic ? `<div class="note warn vo-msg vo-mic" tabindex="-1" data-k="mic"><span>${esc(S.mic)}</span></div>` : ''}
        ${S.msg ? `<div class="note${S.msg.kind === 'warn' ? ' warn' : ''} vo-msg" role="alert"><span>${esc(S.msg.text)}</span></div>` : ''}
        <fieldset class="vo-way"><legend>How you record</legend>
          <label class="vo-radio"><input type="radio" name="vo-way" value="scene" data-k="way-scene"${way === 'scene' ? ' checked' : ''}><span>Scene by scene</span></label>
          <label class="vo-radio"><input type="radio" name="vo-way" value="whole" data-k="way-whole"${way === 'whole' ? ' checked' : ''}><span>All in one go</span></label></fieldset>
        <p class="vo-uses"><strong>${esc(usesLine())}</strong></p>
        <p class="small muted">${esc(way === 'scene' ? 'Each recording starts at its scene\'s start. Press Record, wait for 3, 2, 1, then read as the pictures play.' : 'One recording from 0:00 to the end. Press Record, wait for 3, 2, 1, then read as the pictures play.')} ${esc(CAPTIONS_NOTE)}</p>
        ${notes.length ? `<ul class="vo-notes">${notes.map(n => `<li class="${n.kind === 'warn' ? 'is-warn' : ''}">${esc(n.text)}</li>`).join('')}</ul>` : ''}
        ${rows}
        <div class="vo-foot">
          ${VO.voiceWay(S.clips) ? `<button type="button" class="btn btn-ghost btn-sm" data-k="play-all" data-act="play-all">Play the file's sound with pictures</button>` : ''}
          ${S.clips.some(c => c.mode !== 'file') ? (delAll ? `<div class="vo-confirm" role="group" aria-label="Delete this take's recordings"><p class="small">Delete all ${S.clips.filter(c => c.mode !== 'file').length} recordings of Take ${esc(T.label)}? This can't be undone.</p>
            <div class="vo-acts"><button type="button" class="btn btn-ghost btn-sm" data-k="take-no" data-act="keep">Keep them</button><button type="button" class="btn btn-sm vo-danger" data-k="take-yes" data-act="take-yes">Delete them</button></div></div>`
            : `<button type="button" class="btn btn-quiet btn-sm" data-k="take-del" data-act="take-del">Delete this take's recordings</button>`) : ''}
        </div>
        <p class="xs faint">${esc(KEPT_NOTE)} The practice voice you hear in the player is this device's own voice: it never plays here and can't go into a recording or a file.</p>`;
    });
    script.inert = !!S.busy && S.busy.kind === 'rec';
  }

  function setBusy(b) { S.busy = b; stopBtn.hidden = !b; stopBtn.textContent = b?.kind === 'play' ? 'Stop playing' : 'Stop'; d.classList.toggle('is-busy', !!b); }
  const startOf = (m, sid) => m === 'scene' ? plan().scenes.find(s => s.id === sid) : { start: 0, end: plan().sec, i: 0 };
  /** Draw the take's pictures from `t0` while `clock()` (seconds since the pictures started) runs, until `end` or stopped. */
  function runPictures(t0, end, clock, onEnd) {
    let alive = true;
    const step = () => { if (!alive) return; const t = Math.min(end - 0.001, t0 + clock()); pic.draw(T, Math.max(0, t)); if (t0 + clock() >= end) { alive = false; onEnd?.(); return; } requestAnimationFrame(step); };
    requestAnimationFrame(step);
    return () => { alive = false; };
  }

  async function record(m, sid, replaceId = '') {
    const P = plan(), sc = startOf(m, sid); if (!sc) return;
    const label = m === 'scene' ? `scene ${sc.i + 1}` : 'all in one go';
    S.msg = null; S.confirm = null;
    try { window.speechSynthesis?.cancel(); } catch { /* no practice voice here */ }
    const ac = new AbortController(); S.ctrl = ac; setBusy({ kind: 'rec', mode: m, sceneId: sid }); render(); stopBtn.focus();
    (m === 'whole' ? d.querySelector('.vo-row.is-rec .vo-row-h') : d.querySelector('.vo-row.is-rec'))?.scrollIntoView({ block: 'nearest' });   // one go: its heading and Record, not the end of the script
    let picStart = 0, stopPics = null, autoStop = 0;
    now.textContent = 'Asking for the microphone…';
    await pic.draw(T, sc.start);
    const p = VO.recordClip({
      signal: ac.signal,
      onLevel: (v) => { meterBar.style.transform = `scaleX(${Math.min(1, v * 1.4).toFixed(3)})`; },
      onStart: async () => {
        if (S.mic) { S.mic = ''; render(); }   // the microphone works now: the blocked words would be untrue
        meter.hidden = false; now.textContent = `Recording ${label}. Get ready.`;
        for (const n of [3, 2, 1]) { if (ac.signal.aborted) return; count.textContent = String(n); count.classList.remove('is-on'); void count.offsetWidth; count.classList.add('is-on'); await sleep(1000); }
        count.textContent = ''; count.classList.remove('is-on');
        if (ac.signal.aborted) return;
        picStart = performance.now(); tag.hidden = false; tag.textContent = 'Recording';
        now.textContent = `Recording ${label}. Read along with the captions; press Stop when you finish.`;
        /* it stops by itself 1.5 s after the scene's end (one go: the cut's end), on the clock, not on drawn frames */
        autoStop = setTimeout(() => ac.abort(), (sc.end - sc.start + 1.5) * 1000);
        stopPics = runPictures(sc.start, sc.end, () => (performance.now() - picStart) / 1000, () => { now.textContent = 'The pictures have ended. Stopping in a moment.'; });
      }
    });
    let res = null, err = null;
    try { res = await p; } catch (e) { err = e; }
    clearTimeout(autoStop); stopPics?.(); meter.hidden = true; tag.hidden = true; count.textContent = ''; S.ctrl = null; setBusy(null);
    if (err) {
      if (err.mic) S.mic = err.message;
      S.msg = err.mic ? null : err.name === 'AbortError' ? { kind: 'info', text: 'Stopped before recording started: nothing was kept.' } : { kind: 'warn', text: `The recording could not be made: ${err.message || 'unknown problem'}. Nothing was kept.` };
      now.textContent = err.mic ? 'The microphone was not used.' : 'Nothing was kept.';
    } else if (!picStart) {
      S.msg = { kind: 'info', text: 'Stopped before the pictures started: nothing was kept. The microphone is off.' }; now.textContent = 'The microphone is off. Nothing was kept.';
    } else {
      const lead = Math.max(0, (picStart - res.startedAt) / 1000);
      now.textContent = 'The microphone is off. Keeping your recording on this device…';
      try {
        const dec = await VO.decode48k(res.blob), cut = VO.trimLead(dec, lead);
        if (cut.sec < 0.3) { S.msg = { kind: 'info', text: 'That recording was too short: nothing was kept. The microphone is off.' }; now.textContent = 'The microphone is off. Nothing was kept.'; }
        else {
          const sceneObj = T.scenes.find(s => s.id === sid);
          const rec = await VO.saveClip({ videoId: video.id, takeId: T.id, mode: m, sceneId: sid, sceneHash: m === 'scene' ? VO.sceneHash(sceneObj) : '', hashes: m === 'whole' ? VO.sceneHashes(T) : {},
            takeVersion: T.version, sec: cut.sec, lead, peak: VO.peakOf(cut.L, cut.R), voiced: typeof VO.voicedEnd === 'function' ? VO.voicedEnd(cut.L, cut.R) : undefined, mime: res.mime, data: res.blob, demo: !!video.demo }, { replaceId });
          S.view = m; S.focusNew = rec.id;
          now.textContent = `Recorded ${secs(cut.sec)} of ${label}. The microphone is off. This recording is used in the file.`;
        }
      } catch (e) { S.msg = { kind: 'warn', text: e?.message || 'The recording could not be kept.' }; now.textContent = 'The microphone is off. Nothing was kept.'; }
    }
    if (S.closed) return;
    await reload(); render();
    /* R62: the blocked words get the focus, so they are read out once and scrolled into view (on a phone they sit above the
     * scene he pressed); a way switch re-renders them without reading them again */
    if (err?.mic && d.querySelector('.vo-mic')) d.querySelector('.vo-mic').focus();
    else if (S.focusNew) { d.querySelector(`[data-k="play-${CSS.escape(S.focusNew)}"]`)?.focus(); S.focusNew = ''; }
    else d.querySelector(`[data-k="${CSS.escape(m === 'whole' ? 'rec-whole' : `rec-${sid}`)}"]`)?.focus();
  }

  async function play({ clip = null, all = false } = {}) {
    S.msg = null; const P = plan();
    let ctx;
    try { ctx = new AudioContext({ sampleRate: VO.RATE }); } catch { ctx = new AudioContext(); }
    let t0 = 0, end = P.sec, L, R, len;
    try {
      if (all) {
        now.textContent = 'Getting the file\'s sound ready…';
        const snd = await VO.soundFor(T, { kind: 'voice', videoId: video.id, clips: S.clips });
        [L, R] = snd.pcm; len = L.length;
      } else {
        const dec = await VO.decodedClip(clip);   // placeSound cuts the lead-in off (from), as in the file
        if (clip.mode === 'scene') { const sc = P.scenes.find(s => s.id === clip.sceneId); if (!sc) throw new Error('That scene is no longer in the take.'); t0 = sc.start; end = sc.end; }
        const placed = EX.placeSound(P, VO.placedClips(T, [{ ...clip, chosen: true }], clip.mode === 'whole' ? 'whole' : 'scene'), clip.mode === 'whole' ? 'whole' : 'scene');
        const seg = placed.segments.find(g => g.clipId === clip.id) || { at: t0, from: clip.lead || 0, len: Math.min(dec.sec - (clip.lead || 0), end - t0), fadeOut: 0 };
        [L, R] = VO.mixSound(Math.round((end - t0) * VO.RATE), [{ ...seg, at: seg.at - t0 }], { [clip.id]: dec }); len = L.length;
      }
    } catch (e) { ctx.close().catch(() => {}); S.msg = { kind: 'warn', text: e?.message || 'That recording could not be played.' }; now.textContent = ''; render(); return; }
    const buf = ctx.createBuffer(2, Math.max(1, len), VO.RATE); buf.copyToChannel(L, 0); buf.copyToChannel(R, 1);
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
    await ctx.resume().catch(() => {});
    const at = ctx.currentTime + 0.08; src.start(at);
    S.audio = { ctx, src }; setBusy({ kind: 'play', id: clip?.id || 'all' }); render(); stopBtn.focus();
    now.textContent = all ? 'Playing the file\'s sound with the pictures.' : 'Playing your recording with the pictures, as the file will have it.';
    await new Promise((res) => { S.audio.done = res; S.audio.stopPics = runPictures(t0, end, () => Math.max(0, ctx.currentTime - at), res); });
    const early = S.audio?.early; stopPlay(); now.textContent = early ? 'Stopped playing.' : 'Finished playing.';
  }
  function stopPlay() {
    const a = S.audio; if (!a) return; S.audio = null;
    a.stopPics?.(); try { a.src.stop(); } catch { /* ended */ } a.ctx.close().catch(() => {}); a.done?.();
    if (S.busy?.kind === 'play') {
      const lost = !d.contains(document.activeElement) || document.activeElement === stopBtn;
      setBusy(null); if (S.closed) return; render();
      if (lost && S.back) (d.querySelector(`[data-k="${CSS.escape(S.back)}"]`) || d.querySelector('h2'))?.focus();
    }
  }
  const stop = () => { if (S.busy?.kind === 'rec') S.ctrl?.abort(); else if (S.busy?.kind === 'play') { if (S.audio) S.audio.early = true; S.audio?.done?.(); } };

  script.addEventListener('change', async (e) => {
    const r = e.target.closest('input[name="vo-way"]'); if (!r) return;
    S.view = r.value; S.confirm = null; S.msg = null;
    if (S.clips.some(c => c.mode === S.view && c.chosen)) { await VO.useWay(video.id, T.id, S.view); await reload(); }
    render();
  });
  script.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]'); if (!b || S.busy) return;
    const act = b.dataset.act, id = b.dataset.id, clip = S.clips.find(c => c.id === id);
    try {
      if (act === 'rec') {
        const m = b.dataset.mode, sid = b.dataset.scene || '';
        if (slotClips(m, sid).length >= VO.MAX_TAKES) { S.confirm = { type: 'replace', mode: m, sceneId: sid }; render(); d.querySelector('[data-k="rep-no"]')?.focus(); return; }
        await record(m, sid); return;
      }
      if (act === 'rep') { const c = S.confirm; S.confirm = null; await record(c.mode, c.sceneId, id); return; }
      if (act === 'keep') { const back = S.confirm?.type === 'delete' ? `del-${S.confirm.id}` : S.confirm?.type === 'take' ? 'take-del' : S.confirm?.type === 'replace' ? (S.confirm.mode === 'whole' ? 'rec-whole' : `rec-${S.confirm.sceneId}`) : ''; S.confirm = null; render(); if (back) d.querySelector(`[data-k="${CSS.escape(back)}"]`)?.focus(); return; }
      if (act === 'play' && clip) { S.back = b.dataset.k; await play({ clip }); return; }
      if (act === 'play-all') { S.back = b.dataset.k; await play({ all: true }); return; }
      if (act === 'use' && clip) { await VO.chooseClip(id); await reload(); render(); d.querySelector(`[data-k="play-${CSS.escape(id)}"]`)?.focus(); now.textContent = 'That recording is now used in the file.'; return; }
      if (act === 'del') { S.confirm = { type: 'delete', id }; render(); d.querySelector(`[data-k="keep-${CSS.escape(id)}"]`)?.focus(); return; }
      if (act === 'del-yes') { const slot = clip ? (clip.mode === 'whole' ? 'rec-whole' : `rec-${clip.sceneId}`) : ''; S.confirm = null; await VO.deleteClip(id); await reload(); render(); d.querySelector(`[data-k="${CSS.escape(slot)}"]`)?.focus(); now.textContent = 'Recording deleted from this device.'; return; }
      if (act === 'take-del') { S.confirm = { type: 'take' }; render(); d.querySelector('[data-k="take-no"]')?.focus(); return; }
      if (act === 'take-yes') {
        S.confirm = null; let n = 0;
        for (const c of S.clips.filter(x => x.mode !== 'file')) { await VO.deleteClip(c.id); n++; }
        await reload(); render(); d.querySelector('h2')?.focus(); now.textContent = `${n} ${n === 1 ? 'recording' : 'recordings'} deleted from this device.`; return;
      }
    } catch (err) { S.msg = { kind: 'warn', text: err?.message || 'That did not work.' }; render(); }
  });
  stopBtn.addEventListener('click', stop);

  return new Promise((resolve) => {
    const finish = () => {
      if (S.closed) return; S.closed = true;
      if (S.busy?.kind === 'rec') S.ctrl?.abort();
      stopPlay(); if (d.open) d.close(); d.remove();
      resolve({ clips: S.clips, way: VO.voiceWay(S.clips) });
    };
    /* Esc: stops a recording (it is kept) or playback first; otherwise it closes. Closing is never possible mid-recording. */
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (S.busy) { stop(); S.keptAt = Date.now(); } else finish(); });
    /* Chrome may close a dialog on Escape even when its cancel is prevented (no click or key press since the last one): then a
     * recording or playback is stopped and the dialog stays open; otherwise it is a close like any other. */
    d.addEventListener('close', () => { if (S.closed) return; if (S.busy || Date.now() - (S.keptAt || 0) < 1000) { stop(); try { d.showModal(); d.querySelector('h2')?.focus(); } catch { finish(); } } else finish(); });
    d.querySelector('.vo-x').addEventListener('click', () => { if (S.busy) stop(); else finish(); });
    (async () => {
      await reload();
      if (!S.view) S.view = VO.voiceWay(S.clips) || 'scene';
      render(); pic.draw(T, sceneId ? (plan().scenes.find(s => s.id === sceneId)?.start || 0) : 0);
      if (sceneId) { const row = d.querySelector(`#vo-scene-${CSS.escape(sceneId)}`); row?.scrollIntoView({ block: 'nearest' }); d.querySelector(`[data-k="rec-${CSS.escape(sceneId)}"]`)?.focus(); }
    })();
  });
}

/* ======================================================================================================================
 * (c) An audio file I made
 * ==================================================================================================================== */
export async function chooseAudioFile({ video, take, store } = {}) {
  if (!video || !take) return null;
  let T = currentTake(store, video, take);
  const P = EX.framePlan(T); if (!P) return null;
  const d = shell('vo-file', 'Your audio file', `Take ${T.label}, version ${T.version} of “${video.title || 'this Short'}”`);
  const body = d.querySelector('.vo-body');
  body.innerHTML = `<div class="vo-file-grid">
    <section class="vo-pic vo-pic-sm" aria-label="Pictures" hidden><div class="vo-frame"><canvas width="${PW}" height="${PH}" aria-hidden="true"></canvas><div class="vo-svg" aria-hidden="true" hidden></div><div class="vo-count" aria-hidden="true"></div><div class="vo-tag" hidden></div></div></section>
    <section class="vo-fmain"></section></div>
    <input type="file" accept="audio/*" class="sr-only" tabindex="-1" aria-hidden="true">
    <p class="vo-now small" role="status" aria-live="polite"></p>`;
  const main = body.querySelector('.vo-fmain'), input = body.querySelector('input[type=file]'), now = body.querySelector('.vo-now'), picSec = body.querySelector('.vo-pic'), pic = makePicture(body.querySelector('.vo-frame'));
  const S = { file: null, msg: null, reading: false, confirm: false, audio: null, closed: false };
  async function reload() { try { S.file = (await VO.listClips(video.id, T.id)).find(c => c.mode === 'file') || null; } catch (e) { S.file = null; S.msg = e?.message || 'Your audio file could not be read.'; } }
  function render() {
    const f = S.file, fit = f ? EX.audioFit(f.sec, P.sec, { peak: f.peak }) : null;
    keepFocus(d, () => {
      main.innerHTML = `<p class="muted">For example a voice you made yourself with ElevenLabs: download it there and choose it here. Tubeline doesn't contact ElevenLabs.</p>
        ${S.msg ? `<div class="note warn vo-msg" role="alert"><span>${esc(S.msg)}</span></div>` : ''}
        ${S.reading ? '<p class="small"><strong>Reading the file on this device…</strong></p>' : ''}
        ${f ? `<dl class="vo-facts"><div><dt>File</dt><dd>${esc(f.name)}</dd></div><div><dt>Length</dt><dd>${esc(EX.clock(f.sec))}</dd></div><div><dt>Video</dt><dd>${esc(EX.clock(P.sec))}</dd></div></dl>
          <p class="vo-fit ${fit.fit === 'fits' ? '' : 'is-warn'}">${esc(fit.words)}</p>
          <p class="xs faint">It starts at 0:00. Nothing is stretched or sped up.</p>
          <fieldset class="vo-way vo-ai"><legend>Is this an AI voice?</legend>
            ${[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(([v, l]) => `<label class="vo-radio"><input type="radio" name="vo-ai" value="${v}" data-k="ai-${v}"${f.ai === v ? ' checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>
          <p class="xs faint">Only you can answer this. It decides which notes Publishing shows you about AI labels.</p>
          ${S.confirm ? `<div class="vo-confirm" role="group" aria-label="Delete the audio file"><p class="small">Delete ${esc(f.name)} from this device? This can't be undone. The file on your computer is not touched.</p>
            <div class="vo-acts"><button type="button" class="btn btn-ghost btn-sm" data-k="keep" data-act="keep">Keep it</button><button type="button" class="btn btn-sm vo-danger" data-k="del-yes" data-act="del-yes">Delete</button></div></div>`
          : `<div class="vo-acts"><button type="button" class="btn btn-ghost btn-sm" data-k="play" data-act="play">${S.audio ? 'Stop playing' : 'Play with pictures'}</button><button type="button" class="btn btn-ghost btn-sm" data-k="pick" data-act="pick">Choose another file</button><button type="button" class="btn btn-quiet btn-sm" data-k="del" data-act="del">Delete</button></div>`}`
        : `<div class="vo-acts"><button type="button" class="btn btn-primary" data-k="pick" data-act="pick"${S.reading ? ' aria-disabled="true"' : ''}>Choose an audio file</button></div>
          <p class="xs faint">At most 50 MB and 10 minutes. The file is read on this device.</p>`}
        <p class="xs faint">${esc(KEPT_NOTE)} One audio file per take: choosing another replaces it here.</p>`;
    });
  }
  async function take1(file) {
    S.msg = null; S.confirm = false;
    if (!file) return;
    const refuse = (why) => { S.msg = why + (S.file ? ` Your earlier file, ${S.file.name}, is still the one kept.` : ''); now.textContent = 'The file was not kept.'; render(); };
    if (file.size > VO.FILE_MAX_BYTES) { refuse('This file is over 50 MB. Choose a file under 50 MB.'); return; }
    if (file.type && !/^(audio|video)\//.test(file.type)) { refuse("That is not an audio file. This browser can't open it. MP3, M4A or WAV usually work."); return; }
    S.reading = true; render(); now.textContent = 'Reading the file on this device…';
    try {
      const dec = await VO.decode48k(file);
      if (dec.sec > VO.FILE_MAX_SEC) throw new Error('This file is longer than 10 minutes. Choose a shorter one.');
      if (dec.sec < 0.1) throw new Error("This browser can't open that file. MP3, M4A or WAV usually work.");
      S.file = await VO.saveClip({ videoId: video.id, takeId: T.id, mode: 'file', name: file.name, sec: dec.sec, peak: dec.peak, mime: file.type, data: file, takeVersion: T.version, demo: !!video.demo });
      now.textContent = `${file.name} is kept on this device for Take ${T.label}.`;
    } catch (e) { S.reading = false; if (!S.closed) refuse(e?.message || "This browser can't open that file. MP3, M4A or WAV usually work."); return; }
    S.reading = false; if (!S.closed) render();
  }
  function stopPlay() {
    const a = S.audio; if (!a) return; S.audio = null; a.stopPics(); try { a.src.stop(); } catch { /* ended */ } a.ctx.close().catch(() => {});
    picSec.hidden = true; if (!S.closed) render();
  }
  async function play() {
    if (S.audio) { stopPlay(); return; }
    const f = S.file; if (!f) return;
    try {
      const snd = await VO.soundFor(T, { kind: 'file', videoId: video.id, clips: [f] });
      let ctx; try { ctx = new AudioContext({ sampleRate: VO.RATE }); } catch { ctx = new AudioContext(); }
      const buf = ctx.createBuffer(2, snd.pcm[0].length, VO.RATE); buf.copyToChannel(snd.pcm[0], 0); buf.copyToChannel(snd.pcm[1], 1);
      const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); await ctx.resume().catch(() => {});
      const at = ctx.currentTime + 0.08; src.start(at); picSec.hidden = false;
      let alive = true;
      const step = () => { if (!alive) return; const t = ctx.currentTime - at; pic.draw(T, Math.max(0, Math.min(P.sec - 0.001, t))); if (t >= P.sec) { stopPlay(); now.textContent = 'Finished playing.'; return; } requestAnimationFrame(step); };
      S.audio = { ctx, src, stopPics: () => { alive = false; } }; requestAnimationFrame(step);
      now.textContent = 'Playing your file with the pictures, as the video file will have it.'; render();
    } catch (e) { S.msg = e?.message || 'That file could not be played.'; render(); }
  }
  input.addEventListener('change', () => { const f = input.files?.[0]; input.value = ''; take1(f).then(() => d.querySelector('[data-k="play"],[data-k="pick"]')?.focus()); });
  main.addEventListener('change', async (e) => {
    const r = e.target.closest('input[name="vo-ai"]'); if (!r || !S.file) return;
    S.file = await VO.setFileAi(S.file.id, r.value) || S.file; render(); now.textContent = 'Your answer is kept with the file.';
  });
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]'); if (!b || S.reading) return;
    const act = b.dataset.act;
    if (act === 'pick') { stopPlay(); input.click(); return; }
    if (act === 'play') { await play(); return; }
    if (act === 'del') { S.confirm = true; render(); d.querySelector('[data-k="keep"]')?.focus(); return; }
    if (act === 'keep') { S.confirm = false; render(); d.querySelector('[data-k="del"]')?.focus(); return; }
    if (act === 'del-yes') { stopPlay(); await VO.deleteClip(S.file.id); S.confirm = false; await reload(); render(); d.querySelector('[data-k="pick"]')?.focus(); now.textContent = 'The audio file was deleted from this device.'; }
  });
  return new Promise((resolve) => {
    const finish = () => { if (S.closed) return; S.closed = true; stopPlay(); if (d.open) d.close(); d.remove(); resolve(S.file); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (S.audio) { stopPlay(); S.keptAt = Date.now(); } else finish(); });
    d.addEventListener('close', () => { if (S.closed) return; if (S.audio || Date.now() - (S.keptAt || 0) < 1000) { stopPlay(); try { d.showModal(); d.querySelector('h2')?.focus(); } catch { finish(); } } else finish(); });
    d.querySelector('.vo-x').addEventListener('click', finish);
    (async () => { await reload(); render(); })();
  });
}
