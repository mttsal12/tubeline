/* mp4mux.js (Wave 7, builder A; docs/WAVE7-BRIEF.md section 3, docs/WAVE7-SPIKE.md): a small fast-start MP4 writer for the
 * browser's own encoder output (H.264 in "avc" format + AAC-LC), and a reader of the box tree to check our own files.
 * No libraries, no network. Output: a Blob laid out as ftyp | moov | mdat (moov first, so players can start at once).
 *
 * video: { width, height, timescale, avcC: Uint8Array (decoderConfig.description),
 *          samples: [{ data: Uint8Array, dur: ticks, key: bool, ts?: microseconds }] }   in DECODE order
 * audio: { sampleRate, channels, asc: Uint8Array (decoderConfig.description, AudioSpecificConfig),
 *          samples: [{ data: Uint8Array, dur: ticks }] }  (optional; ticks = sample frames, usually 1024)
 * Each track's samples go in ONE chunk (video chunk, then audio chunk), so stsc/stco have one entry each.
 * No B-frames (pts == dts, so no ctts): the writer refuses video samples whose timestamps (ts) do not strictly rise.
 * No edts/elst (YouTube's recommended settings ask for no edit lists). Offsets are 32-bit (stco): it refuses a file over 4 GB.
 *
 * Exports: buildMp4({video, audio}) -> Blob; readBoxes(bytes) -> [{type, start, size, children}]; selfCheck() -> {ok, pass, fail}
 */
const enc = new TextEncoder();
function cat(parts) {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const u8 = (n) => Uint8Array.of(n & 255);
const u16 = (n) => Uint8Array.of((n >>> 8) & 255, n & 255);
const u24 = (n) => Uint8Array.of((n >>> 16) & 255, (n >>> 8) & 255, n & 255);
const u32 = (n) => Uint8Array.of((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
const zeros = (n) => new Uint8Array(n);
const str = (s) => enc.encode(s);
function box(type, ...parts) {
  const body = cat(parts);
  return cat([u32(body.length + 8), str(type), body]);
}
const full = (type, version, flags, ...parts) => box(type, u8(version), u24(flags), ...parts);
const MATRIX = cat([u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000)]);

// run-length (count, delta) pairs for stts
function sttsBox(samples) {
  const runs = [];
  for (const s of samples) {
    const last = runs[runs.length - 1];
    if (last && last[1] === s.dur) last[0]++;
    else runs.push([1, s.dur]);
  }
  return full('stts', 0, 0, u32(runs.length), ...runs.flatMap(([c, d]) => [u32(c), u32(d)]));
}

function stblBox(sampleEntry, samples, chunkOffset, withSync) {
  const parts = [
    full('stsd', 0, 0, u32(1), sampleEntry),
    sttsBox(samples),
  ];
  if (withSync) {
    const keys = [];
    samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });
    if (keys.length < samples.length) parts.push(full('stss', 0, 0, u32(keys.length), ...keys.map(u32)));
  }
  parts.push(
    full('stsc', 0, 0, u32(1), u32(1), u32(samples.length), u32(1)),      // chunk 1 holds every sample
    full('stsz', 0, 0, u32(0), u32(samples.length), ...samples.map((s) => u32(s.data.length))),
    full('stco', 0, 0, u32(1), u32(chunkOffset)),
  );
  return box('stbl', ...parts);
}

function avc1Entry(v) {
  return box('avc1',
    zeros(6), u16(1),                       // reserved, data_reference_index
    zeros(16),                              // pre_defined, reserved, pre_defined[3]
    u16(v.width), u16(v.height),
    u32(0x00480000), u32(0x00480000),       // 72 dpi
    u32(0), u16(1),                         // reserved, frame_count
    zeros(32),                              // compressorname
    u16(0x0018), u16(0xffff),               // depth, pre_defined = -1
    box('avcC', v.avcC),
  );
}

function desc(tag, ...parts) {                // MPEG-4 descriptor, 1-byte length (all ours are < 128)
  const body = cat(parts);
  return cat([u8(tag), u8(body.length), body]);
}
function mp4aEntry(a) {
  const esds = full('esds', 0, 0,
    desc(0x03, u16(0), u8(0),                                 // ES_ID, flags
      desc(0x04, u8(0x40), u8(0x15), u24(0), u32(0), u32(0),  // AAC, audio stream, buffer/bitrates unknown
        desc(0x05, a.asc)),
      desc(0x06, u8(0x02))));
  return box('mp4a',
    zeros(6), u16(1),
    zeros(8),
    u16(a.channels), u16(16), u16(0), u16(0),
    u32(a.sampleRate * 65536 >>> 0),       // 16.16 (OK up to 65535 Hz)
    esds);
}

function trakBox(id, kind, t, entry, chunkOffset, movieDur) {
  const dur = t.samples.reduce((s, x) => s + x.dur, 0);
  const isV = kind === 'vide';
  const tkhd = full('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(movieDur),
    zeros(8), u16(0), u16(0), u16(isV ? 0 : 0x0100), u16(0), MATRIX,
    u32(isV ? t.width * 65536 : 0), u32(isV ? t.height * 65536 : 0));
  const mdhd = full('mdhd', 0, 0, u32(0), u32(0), u32(t.timescale), u32(dur), u16(0x55c4), u16(0)); // 'und'
  const hdlr = full('hdlr', 0, 0, u32(0), str(kind), zeros(12), str(isV ? 'VideoHandler\0' : 'SoundHandler\0'));
  const xmhd = isV ? full('vmhd', 0, 1, zeros(8)) : full('smhd', 0, 0, zeros(4));
  const dinf = box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1)));
  return box('trak', tkhd,
    box('mdia', mdhd, hdlr, box('minf', xmhd, dinf, stblBox(entry, t.samples, chunkOffset, isV))));
}

/* The file's parts in order (the Blob is made from these without copying the sample data again). */
function mp4Parts({ video, audio }) {
  if (!video || !Array.isArray(video.samples) || !video.samples.length) throw new Error('The video has no frames: nothing to write.');
  if (!(video.width > 0 && video.height > 0 && video.timescale > 0) || !video.avcC?.length) throw new Error('The video track is missing its size, clock or decoder settings.');
  for (let i = 1; i < video.samples.length; i++) {
    const a = video.samples[i - 1].ts, b = video.samples[i].ts;
    if (a != null && b != null && !(b > a)) throw new Error(`Video frame ${i + 1}'s timestamp does not rise (${a} then ${b}): B-frames or a repeated frame are not supported.`);
  }
  if (video.samples.some(x => !(x.dur > 0) || !x.data?.length)) throw new Error('A video frame has no length or no bytes.');
  const tracks = [{ kind: 'vide', t: video, entry: avc1Entry(video) }];
  if (audio && audio.samples?.length) {
    const a = { ...audio, timescale: audio.sampleRate };
    tracks.push({ kind: 'soun', t: a, entry: mp4aEntry(a) });
  }
  const msDur = (t) => Math.round(t.samples.reduce((s, x) => s + x.dur, 0) * 1000 / t.timescale);
  const movieDur = Math.max(...tracks.map((k) => msDur(k.t)));
  const ftyp = box('ftyp', str('isom'), u32(0x200), str('isom'), str('iso2'), str('avc1'), str('mp41'));
  const moovFor = (base) => {
    let off = base;
    const traks = tracks.map((k, i) => {
      const b = trakBox(i + 1, k.kind, k.t, k.entry, off, msDur(k.t));
      off += k.t.samples.reduce((s, x) => s + x.data.length, 0);
      return b;
    });
    const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(movieDur),
      u32(0x00010000), u16(0x0100), zeros(10), MATRIX, zeros(24), u32(tracks.length + 1));
    return box('moov', mvhd, ...traks);
  };
  // moov size does not depend on the offsets it holds, so build once to measure, then for real
  const moovSize = moovFor(0).length;
  const mdatStart = ftyp.length + moovSize + 8;
  const moov = moovFor(mdatStart);
  const payload = tracks.flatMap((k) => k.t.samples.map((s) => s.data));
  const mdatSize = 8 + payload.reduce((s, d) => s + d.length, 0);
  if (mdatStart + mdatSize > 0xffffffff) throw new Error('File over 4 GB: needs co64 and a 64-bit mdat');
  return [ftyp, moov, u32(mdatSize), str('mdat'), ...payload];
}

/** The MP4 file as a Blob (video/mp4). Throws (with a plain reason) on a video with no frames, a timestamp that does not rise, or
 *  a file over 4 GB: never writes a half file. */
export function buildMp4({ video, audio }) {
  // Blob joins the parts without one more big copy of the sample data
  return new Blob(mp4Parts({ video, audio }), { type: 'video/mp4' });
}

/* ---------- reader: enough of the box tree to check our own files (and simple ones like them) ---------- */
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf', 'edts', 'udta', 'mvex', 'moof', 'traf']);
const typeAt = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
const r32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const r16 = (b, o) => (b[o] << 8) | b[o + 1];
/** The boxes in `bytes` (Uint8Array or ArrayBuffer) as [{type, start, size, children}]: start is the box's first byte in the file,
 *  size its whole length (header included). moov, trak, mdia, minf, stbl, dinf (and edts, udta) are opened; other boxes have
 *  children []. Throws on a box that runs past the end. */
export function readBoxes(bytes, from = 0, to = null) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const end = to == null ? b.length : to, out = [];
  let o = from;
  while (o + 8 <= end) {
    let size = r32(b, o), head = 8;
    const type = typeAt(b, o + 4);
    if (size === 1) { size = r32(b, o + 8) * 2 ** 32 + r32(b, o + 12); head = 16; }
    else if (size === 0) size = end - o;
    if (size < head || o + size > end) throw new Error(`Box ${type} at byte ${o} runs past the end (${size} bytes).`);
    out.push({ type, start: o, size, header: head, children: CONTAINERS.has(type) ? readBoxes(b, o + head, o + size) : [] });
    o += size;
  }
  return out;
}
/* the first box of a type under a list, by path ('moov/trak/mdia') */
const find = (list, path) => { let cur = { children: list }; for (const t of path.split('/')) { cur = (cur.children || []).find(x => x.type === t); if (!cur) return null; } return cur; };
/* a full box's body (after version and flags) */
const bodyOf = (bx) => bx.start + bx.header + 4;

/** Builds a file from synthetic samples (made-up bytes, no encoder needed) and re-reads it: ftyp first, moov before mdat, no edts,
 *  two tracks, sample counts and sizes, chunk offsets pointing at each track's first sample, keyframes, durations, the picture size
 *  in tkhd and the total size. Also: the writer refuses a video with no frames and a timestamp that does not rise. */
export function selfCheck() {
  const pass = [], fail = [], ok = (cond, what) => (cond ? pass : fail).push(what);
  try {
    const fill = (n, seed) => { const d = new Uint8Array(n); for (let i = 0; i < n; i++) d[i] = (seed * 31 + i * 7) & 255; return d; };
    const vs = Array.from({ length: 45 }, (_, i) => ({ data: fill(200 + ((i * 37) % 300) + (i % 15 === 0 ? 900 : 0), i + 1), dur: 3000, key: i % 15 === 0, ts: Math.round(i * 1e6 / 30) }));
    const as = Array.from({ length: 70 }, (_, i) => ({ data: fill(150 + ((i * 13) % 90), 100 + i), dur: 1024 }));
    const video = { width: 1080, height: 1920, timescale: 90000, avcC: Uint8Array.of(1, 0x64, 0, 0x28, 0xff, 0xe1, 0, 4, 0x67, 0x64, 0, 0x28, 1, 0, 4, 0x68, 0xee, 0x3c, 0x80), samples: vs };
    const audio = { sampleRate: 48000, channels: 2, asc: Uint8Array.of(0x11, 0x90), samples: as };
    const parts = mp4Parts({ video, audio }), file = cat(parts), blob = buildMp4({ video, audio });
    ok(blob instanceof Blob && blob.type === 'video/mp4' && blob.size === file.length, `buildMp4 gives a video/mp4 Blob of ${file.length} bytes`);
    const top = readBoxes(file), types = top.map(x => x.type);
    ok(types.join(',') === 'ftyp,moov,mdat', `top-level boxes are ftyp, moov, mdat in that order (${types.join(', ')})`);
    const all = []; const walk = (l) => l.forEach(x => { all.push(x.type); walk(x.children); }); walk(top);
    ok(!all.includes('edts') && !all.includes('elst'), 'no edts or elst anywhere');
    ok(!all.includes('ctts'), 'no ctts (no B-frames)');
    const moov = top[1], traks = moov.children.filter(x => x.type === 'trak');
    ok(traks.length === 2, `two tracks (${traks.length})`);
    const mdat = top[2];
    ok(top[0].size + moov.size + mdat.size === file.length, 'total size = ftyp + moov + mdat');
    const want = [vs, as], timescales = [90000, 48000];
    let longestMs = 0;
    traks.forEach((tk, n) => {
      const name = n ? 'sound' : 'video', S = want[n];
      const stsz = find([tk], 'trak/mdia/minf/stbl/stsz'), stco = find([tk], 'trak/mdia/minf/stbl/stco'), mdhd = find([tk], 'trak/mdia/mdhd'), hdlr = find([tk], 'trak/mdia/hdlr');
      ok(typeAt(file, bodyOf(hdlr) + 4) === (n ? 'soun' : 'vide'), `${name} track handler is ${n ? 'soun' : 'vide'}`);
      const so = bodyOf(stsz), count = r32(file, so + 4), sizes = Array.from({ length: count }, (_, i) => r32(file, so + 8 + i * 4));
      ok(r32(file, so) === 0 && count === S.length, `${name}: stsz counts ${count} samples (want ${S.length})`);
      ok(sizes.every((z, i) => z === S[i].data.length), `${name}: every sample size matches`);
      const co = bodyOf(stco), first = r32(file, co + 4);
      ok(r32(file, co) === 1 && first >= mdat.start + 8 && first < mdat.start + mdat.size, `${name}: stco has one chunk inside mdat`);
      ok(S[0].data.every((x, i) => file[first + i] === x) && S[S.length - 1].data.every((x, i) => file[first + sizes.slice(0, -1).reduce((a, z) => a + z, 0) + i] === x), `${name}: stco points at its first sample's bytes, and the samples follow in order`);
      const mo = bodyOf(mdhd), ts = r32(file, mo + 8), dur = r32(file, mo + 12);
      ok(ts === timescales[n] && dur === S.reduce((a, x) => a + x.dur, 0), `${name}: mdhd timescale ${ts}, duration ${dur} = sum of sample durations`);
      longestMs = Math.max(longestMs, Math.round(dur * 1000 / ts));
      if (!n) {
        const stss = find([tk], 'trak/mdia/minf/stbl/stss'), ko = bodyOf(stss), kc = r32(file, ko), keys = Array.from({ length: kc }, (_, i) => r32(file, ko + 4 + i * 4));
        ok(keys.join(',') === '1,16,31', `video: stss lists keyframes ${keys.join(', ')} (want 1, 16, 31)`);
        const tkhd = find([tk], 'trak/tkhd'), w = r32(file, tkhd.start + tkhd.size - 8), h = r32(file, tkhd.start + tkhd.size - 4);
        ok(w === 1080 * 65536 && h === 1920 * 65536, `video: tkhd width/height ${w / 65536} x ${h / 65536} in 16.16`);
        const stts = find([tk], 'trak/mdia/minf/stbl/stts'), to = bodyOf(stts);
        ok(r32(file, to) === 1 && r32(file, to + 4) === 45 && r32(file, to + 8) === 3000, 'video: stts is one run of 45 x 3000 ticks');
        const avc1 = find([tk], 'trak/mdia/minf/stbl/stsd'), eo = bodyOf(avc1) + 4;
        ok(typeAt(file, eo + 4) === 'avc1' && r16(file, eo + 8 + 24) === 1080 && r16(file, eo + 8 + 26) === 1920, 'video: avc1 entry is 1080 x 1920');
      } else {
        const stsd = find([tk], 'trak/mdia/minf/stbl/stsd'), eo = bodyOf(stsd) + 4;
        ok(typeAt(file, eo + 4) === 'mp4a' && r16(file, eo + 8 + 16) === 2 && r32(file, eo + 8 + 24) === 48000 * 65536, 'sound: mp4a entry is 2 channels at 48,000 Hz');
      }
    });
    const mvhd = find(top, 'moov/mvhd'), mv = bodyOf(mvhd);
    ok(r32(file, mv + 8) === 1000 && r32(file, mv + 12) === longestMs, `mvhd duration ${r32(file, mv + 12)} ms = the longer track (${longestMs} ms)`);
    let refused = '';
    try { buildMp4({ video: { ...video, samples: [] }, audio }); } catch (e) { refused = e.message; }
    ok(!!refused, `refuses a video with no frames (“${refused}”)`);
    refused = '';
    try { buildMp4({ video: { ...video, samples: vs.map((x, i) => i === 10 ? { ...x, ts: vs[9].ts } : x) } }); } catch (e) { refused = e.message; }
    ok(!!refused, `refuses a timestamp that does not rise (“${refused}”)`);
    const vOnly = readBoxes(cat(mp4Parts({ video })));
    ok(vOnly[1].children.filter(x => x.type === 'trak').length === 1, 'a file with no sound samples has one track');
  } catch (e) {
    fail.push(`selfCheck stopped: ${e.message}`);
  }
  return { ok: !fail.length, pass, fail };
}
