/* Tubeline workspace: the review player for short vertical videos (Wave 3, builder D2; 9:16 since 2026-12-07; edited like a
 * Short since round 16).
 *
 * Tubeline makes only short vertical videos (9:16) for YouTube Shorts and TikTok (docs/SHORTS-BRIEF.md). The demo
 * "assembled cut" is this player playing a take's scenes in order, cut like a Short rather than shown like slides:
 *   - each scene's picture is drawn by Tubeline (SVG, 720 x 1280) in two layers. The picture moves (a slow push-in, pull-out,
 *     pan or rise, a different one each scene) and the words on it build on one after another and then hold still, always
 *     inside the safe area (WORDS below), never smaller than 32 units of the 720 wide frame;
 *   - big captions from the script with numbers in figures and their units (1.3 s, 23.4°, 3.8 cm), lines broken where a
 *     reader pauses, and the word being said highlighted;
 *   - narration from the browser's built-in voice (speechSynthesis), free and on this device, labelled "Browser voice for the
 *     demo, not ElevenLabs". When the voice never starts, the player says so ("Narration could not play on this device:
 *     captions only"). The voice still says the numbers in words: only the captions show figures.
 * Each take has its own look (A, B, C), so the same kind of picture is not drawn the same way in two takes.
 * Motion is transform and opacity only, and there is none under prefers-reduced-motion. No network calls.
 *
 * Exports:
 *   mountPlayer(el, {video, takes, takeId, doc, onState, fit, onLayout, cutKept, onRetry, stepName}) -> {setTake(id), play(), pause(), seek(sec), destroy(),
 *     update(opts), state(), layout(), focusRetry()}
 *     fit() -> {top, bottom}: the part of the window the frame and its play controls must fit in (default: the whole window)
 *   drawVisual(kind, params, caption, {pill, look}) -> 9:16 SVG string; drawLayers(...) -> {bg, fg, words, label} (picture, words)
 *     drawVisual is one scene's bare picture (no hook headline, no caption, nothing timed): never use it as a frame of the cut
 *   stillAt(take, sec) -> {svg, i, scene, start, sec, cue} | null: one frame of the cut as the player shows it paused at `sec`
 *     (the hook's picture, the camera, what is on screen at that moment, the scene label and the caption). TikTok's cover frame.
 *   stillAt(take, sec, {playing: true, motion: true}) -> the same, as the PLAYING player shows that moment (Wave 7, a frame of the
 *     video file, js/export.js): builds part way, loops at their phase, the punch, the label's slide-in and the caption's arrival.
 *     Without options the output is exactly as before. LOOP_CLASSES: the loop classes css/player.css animates.
 *   captionCues(take) -> [{start, end, text, lines, scene, weights}]  1 or 2 lines of at most CAPTION.maxChars, timed in proportion
 *     (label: a short label that opens the sentence, "Myth:", shown above the lines when the sentence runs past one cue; cueWords(c))
 *   captionText(text) -> the words as the captions show them (numbers in figures, with their units)
 *   pictureSafety(take) -> [{index, sceneId, problems: [{text, message}]}]: every word drawn on each picture, measured in the page
 *   pictureKey(take, scene), lookOf(take)
 *   thumbnailSvg(take) / coverSvg(take) -> the take's 9:16 cover (text + motif + hue). Never a platform logo or play button.
 *   thumbLines(text, opts), formatTime(sec), applyPronunciations(text, list), outOfDate(take), parseQty(value)
 *   KINDS, FRAME, SAFE, CAPTION, WORDS, selfCheck() -> [problems]
 */
import { esc } from './ui.js';
import { STAGES } from './contracts.js';

export const KINDS = Object.freeze(['title', 'question', 'end_card', 'earth_moon', 'tides', 'night_sky', 'tilt', 'day_length',
  'orbit_drift', 'eclipse', 'timeline', 'number', 'compare', 'claim_card', 'myth', 'at_home', 'life']);
const W = 720, H = 1280;
export const FRAME = Object.freeze({ width: W, height: H, ratio: '9:16' });
/* Tubeline's safe-area rule: no words in the top 10%, the bottom 20% or the right 15% of the frame, which are left for the
 * apps' own buttons and text. It covers captions, the scene label and every word drawn on a picture. css/player.css places the
 * captions and the scene label with the same numbers. */
export const SAFE = Object.freeze({ top: 0.10, bottom: 0.20, right: 0.15, left: 0.05 });
/* Captions: 1 or 2 lines of at most 21 characters, so the type stays big: 6.6% of the frame's width (about 26 px on a 393 px
 * frame), and a wide line is never shrunk below 6.1% (about 24 px). */
/* captions: 7.4% of the frame's width (never below 6.8%, about 27 px on a 393 px frame), at most 18 characters a line; the hook
 * (scene 1) a size bigger again, 8.8% with at most 16 characters a line, so the first second reads from across a room */
export const CAPTION = Object.freeze({ maxChars: 18, maxLines: 2, band: [0.62, 0.80], size: 0.074, minSize: 0.068, hook: 0.088, hookChars: 16 });
/* Words drawn on a picture: at least 32 units of the 720 wide frame (about 48 px at 1080), between `top` (under the scene label)
 * and `low` (above the captions), and left of `right` (the right 15%). Shapes may run to the edges; words never do. */
export const WORDS = Object.freeze({ min: 32, top: 256, low: Math.round(H * 0.62), left: 56, right: Math.round(W * (1 - 0.15)), label: 0.048 });
const TOP_Y = WORDS.top, LOW_Y = WORDS.low, XL = WORDS.left, XR = WORDS.right, CX = Math.round((XL + XR) / 2), MIN_T = WORDS.min;
/* The caption band, in frame units: captions are drawn only here, so the key things in a picture (the Earth, the Moon, the
 * ball, the cabin, a person...) are drawn above it, all through the scene's camera move. pictureSafety() measures it. */
const CAP_TOP = Math.round(H * CAPTION.band[0]), CAP_BOT = Math.round(H * CAPTION.band[1]);
/* Small print on a picture ("Not to scale", a source, an eyebrow such as SOURCE): 40 units, about 13 px on a phone-sized frame,
 * so it can still be read there (32 units was about 10 px). */
const SMALL = 40;

/* ---------- stylesheet: index.html links css/player.css; add it once if a page forgot ---------- */
function ensureCss() {
  if (typeof document === 'undefined' || document.querySelector('link[href$="css/player.css"]')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/player.css', import.meta.url).href; document.head.append(l);
}

/* ---------- small helpers ---------- */
export function formatTime(sec) {
  let s = Math.max(0, Math.floor(Number(sec) || 0)); const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
const r1 = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
let seq = 0; const nid = () => 'pv' + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const numOf = (v) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const show = (v) => typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(v ?? '');

/** Word wrap to lines of at most `max` characters (a longer single word is split). */
function wrap(text, max) {
  const out = []; let cur = '';
  for (let w of String(text ?? '').split(/\s+/).filter(Boolean)) {
    while (w.length > max) { if (cur) { out.push(cur); cur = ''; } out.push(w.slice(0, max - 1) + '-'); w = w.slice(max - 1); }
    if (!cur) cur = w; else if (cur.length + 1 + w.length <= max) cur += ' ' + w; else { out.push(cur); cur = w; }
  }
  if (cur) out.push(cur); return out;
}
/** R61: a block's last line is never one short word (3 characters or fewer, such as "1" or "to") while the line above has words
 *  to spare: the word before it comes down with it when both fit in `per` characters. */
function noOrphan(lines, per) {
  if (lines.length < 2) return lines;
  const last = lines[lines.length - 1], prev = lines[lines.length - 2].split(' ');
  if (/\s/.test(last) || last.length > 3 || prev.length < 2 || prev[prev.length - 1].length + 1 + last.length > per) return lines;
  const moved = prev.pop();
  return [...lines.slice(0, -2), prev.join(' '), `${moved} ${last}`];
}
/** Largest font size (viewBox units) at which text fits `w` wide in `maxLines` lines and `maxH` high. Never below 32 units. */
function fit(text0, opts) {
  /* a number stays on the same line as its short unit ("3.8 cm", "24 hours"); R61: a range stays whole ("0 to 1", "10 to 20"),
   * so "Both bars on one scale: 0 to 1" never leaves the 1 alone on a line */
  const glued = String(text0 ?? '').replace(/(\d[\d.,]*)\s+to\s+(?=-?\d)/gi, '$1\u0002to\u0002').replace(/(\d[\d.,]*)\s+(?=[a-z%°]{1,7}\b)/gi, '$1\u0002');
  const f = fitRaw(glued, opts);
  return { ...f, lines: f.lines.map(l => l.replace(/\u0002/g, ' ')) };
}
function fitRaw(text, { w = XR - XL, maxLines = 3, max = 96, min = 40, k = 0.56, maxH = Infinity, lh = 1.12 }) {
  min = Math.max(MIN_T, min); max = Math.max(min, max);
  const longest = Math.max(0, ...String(text ?? '').split(/\s+/).map(x => x.length));
  for (let s = max; s >= min; s -= 2) {
    const per = Math.max(4, Math.floor(w / (s * k))); if (per < longest && s > min) continue;
    const lines = noOrphan(wrap(text, per), per);
    if (lines.length <= maxLines && s * (1 + (lines.length - 1) * lh) <= maxH) return { size: s, lines, lh };
  }
  let lines = wrap(text, Math.max(4, Math.floor(w / (min * k))));
  if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
  return { size: min, lines, lh };
}
const blockH = (f) => f.lines.length ? f.size * (1 + (f.lines.length - 1) * (f.lh || 1.12)) : 0;
/** Multi-line SVG text, vertically centred on cy. `ol` adds a dark outline so words stay readable over pictures. */
function tlines(f, x, cy, cls, { anchor = 'start', ol = false } = {}) {
  const y0 = cy - blockH(f) / 2 + f.size * 0.8;
  return ttext(f, x, y0, cls, anchor, ol);
}
/** Multi-line SVG text whose top is at `top`. */
function ttop(f, x, top, cls, { anchor = 'start', ol = false } = {}) { return ttext(f, x, top + f.size * 0.8, cls, anchor, ol); }
function ttext(f, x, y0, cls, anchor, ol) {
  if (!f.lines.length) return '';
  const lh = f.size * (f.lh || 1.12);
  return `<text class="${cls}${ol ? ' pv-ol' : ''}" x="${x}" y="${r1(y0)}" font-size="${f.size}" text-anchor="${anchor}"${ol ? ` stroke-width="${r1(f.size * 0.07)}"` : ''}>${f.lines.map((l, i) => `<tspan x="${x}" dy="${i ? r1(lh) : 0}">${esc(l)}</tspan>`).join('')}</text>`;
}
/** One line of words at (x, y baseline), at least 32 units. */
function t1(text, x, y, cls, { size = MIN_T, anchor = 'start', ol = true } = {}) {
  size = Math.max(MIN_T, size);
  return `<text class="${cls}${ol ? ' pv-ol' : ''}" x="${r1(x)}" y="${r1(y)}" font-size="${size}" text-anchor="${anchor}"${ol ? ` stroke-width="${r1(size * 0.07)}"` : ''}>${esc(text)}</text>`;
}
/* Words are kept apart from the picture while a scene is drawn: the picture (the camera layer) moves, the words do not, and
 * they build on one after another. w() wraps one block of words; its kind sets how it comes on: 'h' a headline, 'pop' a number,
 * 'stamp' a verdict stamp, '' a label. Outside a drawing (covers, tests) it just returns the block. */
let WORDS_OUT = null;
/* say: a word of the narration (such as “false”); the block then lands as that word is said, a cut on the beat (a verdict only).
 * at: the share of the scene where the block settles, with the part of the picture it names. Since R21 a block with `at` is on
 * the picture from the first frame and only settles at that moment, unless `ev` says it names an event that has not happened
 * yet ("Ball goes dark"): then it comes in at that moment. */
function w(s, kind = '', say = '', at = null, ev = false) {
  if (!s) return '';
  const g = `<g class="pv-w${kind ? ' pv-w-' + kind : ''}"${say ? ` data-say="${esc(say)}"` : ''}${at != null ? ` data-at="${at}"` : ''}${ev ? ' data-ev="1"' : ''}>${s}</g>`;
  if (WORDS_OUT) { WORDS_OUT.push(g); return ''; }
  return g;
}
/** A beat in the picture: part of the drawing that moves at a moment of the scene (`at`, a share of the scene's length): it
 *  settles in, pops, streaks, drifts or turns. Transform and opacity only. Still, as drawn, under reduced motion. `extra`: more
 *  attributes (data-dx/dy for a streak, data-o="x y" for the point a turn goes round).
 *  R21: every cut opens on a complete picture, so a beat that builds part of the drawing ('in', 'pop') is there from the first
 *  frame and only settles or pops at its moment. Only an event that happens during the scene starts unseen: 'appear' (the ball
 *  going dark, a cross that gives a verdict), 'flash' and 'streak'; 'out' takes part of the picture away (the Moon vanishing). */
const beat = (s, at, fx = 'in', extra = '') => s ? `<g class="pv-b" data-at="${at}" data-fx="${fx}"${extra}>${s}</g>` : '';
/** A pill with words. Kept left of the right 15% whatever the anchor. */
function pill(text, x, y, { size = MIN_T, cls = 'pv-pill', tcls = 'pv-pill-t', anchor = 'start' } = {}) {
  size = Math.max(MIN_T, size);
  const t = String(text).slice(0, 60), wd = Math.round(t.length * size * 0.56 + size * 1.5), h = Math.round(size * 1.8);
  let x0 = anchor === 'middle' ? x - wd / 2 : anchor === 'end' ? x - wd : x; x0 = Math.min(x0, XR - wd);
  return `<g><rect class="${cls}" x="${r1(x0)}" y="${y}" width="${wd}" height="${h}" rx="${h / 2}"/><text class="${tcls}" x="${r1(x0 + wd / 2)}" y="${r1(y + h / 2 + size * 0.36)}" font-size="${size}" text-anchor="middle">${esc(t)}</text></g>`;
}
/** Small print ("Not to scale"): 40 units (SMALL), light ink with a dark outline, wrapped inside the word zone. Its top at
 *  `top`, or its bottom at `bottom` (default: just above the captions). */
function foot(t, { x = XL, top = null, bottom = LOW_Y - 6, anchor = 'start', wd = XR - XL } = {}) {
  const f = fit(t, { w: wd, maxLines: 2, max: SMALL, min: SMALL, k: 0.52 });
  return w(ttop(f, x, top != null ? top : bottom - blockH(f) - f.size * 0.2, 'pv-foot', { anchor, ol: true }));
}
const eyebrow = (t, x, y, cls = 'pv-eyebrow', anchor = 'start') => `<text class="${cls}" x="${x}" y="${y}" font-size="${SMALL - 4}" text-anchor="${anchor}">${esc(String(t).toUpperCase())}</text>`;
/* R23: the hook's headline. A Short's first frame carries one big line of its own, as a top creator's does; a critic found the
 * hook of Take A a quiet moonlit cabin with only the caption on it. The words are the scene's own (they name what the picture
 * shows, as "No Moon" and "Ball" do elsewhere), at most 2 or 3 of them so they add to the caption and never repeat it
 * (repeatsWords), in capitals, as big as fits one line: in the band under the top 10% where a scene label would sit (scene 1
 * shows no label when its words already say it, which is when the headline is drawn: hookOf). parts: [[text, red?], ...].
 * Returns {svg, size, width, base, top, bottom}: width is estimated from the font's letter width (Bricolage Grotesque 800 in
 * capitals measures 0.52 to 0.61 of the size a letter; HOOK_K = 0.6 sizes the line, so it always fits left of the right 15%). */
const HOOK_K = 0.6;
function hookHead(parts, { max = 112 } = {}) {
  const text = parts.map(p => p[0]).join('').toUpperCase(), n = Math.max(1, text.length);
  const size = Math.floor(clamp((XR - XL) / (n * HOOK_K), 64, max)), base = r1(H * SAFE.top + 6 + size * 0.93);
  const svg = `<text class="pv-h pv-ol pv-hook" x="${XL}" y="${base}" font-size="${size}" stroke-width="${r1(size * 0.08)}">${parts.map(([t, red]) => red ? `<tspan class="pv-c-red">${esc(t.toUpperCase())}</tspan>` : esc(t.toUpperCase())).join('')}</text>`;
  return { svg, size, width: n * size * 0.58, base, top: base - size * 0.93, bottom: base + size * 0.27 };
}
/** A legend line: a small sample of how something is drawn (solid or dashed), then what it means. Not a button: no pill. */
function legend(text, x, y, { dashed = false, on = false, size = 34 } = {}) {
  /* the sample grows with the words (R24: the legend reads at nearly caption size) */
  const rx = Math.round(size * 0.6), ry = Math.round(size * 0.36);
  return `<g class="pv-legend${on ? ' is-on' : ''}"><ellipse class="${dashed ? 'pv-sw-dash' : 'pv-sw'}" cx="${x + rx + 2}" cy="${r1(y - size * 0.34)}" rx="${rx}" ry="${ry}"/>${t1(text, x + 2 * rx + 18, y, on ? 'pv-t1' : 'pv-t2', { size })}</g>`;
}
/** A meteor: a streak of light with a bright head, always drawn (so a still frame shows it), that also flashes across once at
 *  `at` while the scene plays. */
function meteor(x, y, len, deg, at) {
  const a = deg * Math.PI / 180, x2 = r1(x + Math.cos(a) * len), y2 = r1(y + Math.sin(a) * len), id = nid();
  const streak = (sw, hr, cls = '') => `<line${cls} x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="url(#${id})" stroke-width="${sw}" stroke-linecap="round"/><circle class="pv-met-h" cx="${x2}" cy="${y2}" r="${hr}"/>`;
  return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${x2}" y2="${y2}"><stop offset="0" class="pv-met-a"/><stop offset="1" class="pv-met-b"/></linearGradient></defs>
<g class="pv-met-trail"${OBJ('meteor')}>${streak(4, 4)}</g>${beat(streak(6, 6), at, 'streak', ` data-dx="${r1(Math.cos(a) * 40)}" data-dy="${r1(Math.sin(a) * 40)}"`)}`;
}
/** A person seen from the side, standing, head tipped up (looking at the sky), in a red jacket so the figure reads at a glance
 *  on a dark night picture. Feet at (x, y), about 280 units tall at scale 1. point: one arm raised toward the sky. */
function person(x, y, s = 1, up = true, { point = false } = {}) {
  const arm = point ? '<path class="pv-p-arm" d="M10,-198L56,-262"/><circle class="pv-p-skin" cx="60" cy="-268" r="10"/>' : '<path class="pv-p-arm" d="M14,-196L22,-128"/>';
  return `<g class="pv-person" transform="translate(${x} ${y}) scale(${s})"${OBJ('person')}>
<path class="pv-p-legs" d="M-24,-126L-30,0L-12,0L-2,-92L8,0L26,0L20,-126Z"/>
<path class="pv-p-coat" d="M-32,-118C-38,-168 -32,-206 -8,-216L16,-216C36,-206 40,-168 32,-118Z"/>${arm}
<circle class="pv-p-skin" cx="${up ? 8 : 2}" cy="-244" r="27"/><path class="pv-p-hair" d="M${up ? -19 : -25},-246A27,27 0 0 1 ${up ? 22 : 16},-268L${up ? -6 : -12},-232Z"/></g>`;
}

/* ---------- shared drawings ---------- */
function stars(n, seed, { x0 = 0, y0 = 0, x1 = W, y1 = H, cls = 'pv-star', twinkle = true } = {}) {
  const r = rng(seed); let s = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), rad = 0.8 + r() * r() * 2.8, tw = twinkle && i % 7 === 0;
    s += `<circle class="${cls}${tw ? ' pv-anim-twinkle' : ''}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(rad)}" opacity="${r1(0.35 + r() * 0.6)}"${tw ? ` style="animation-delay:${r1(r() * 4)}s"` : ''}/>`;
  }
  return s;
}
const LAND = ['M-62,-34C-44,-64-12,-56-2,-38C8,-20-6,2-22,8C-38,14-58,2-62,-34Z', 'M14,8C36,-4,62,10,56,36C50,58,30,62,20,46C10,30,4,20,14,8Z', 'M28,-64C44,-74,66,-58,60,-42C54,-30,40,-34,30,-46Z', 'M-30,52C-18,46-4,56-10,70C-16,80-34,74-30,52Z'];
/* A key drawn object (the Earth, the Moon, the ball, the lamp...): `data-obj` names it, so pictureSafety() can measure it as the
 * page draws it (with the beat it moves in and the scene's camera move) against the safe area, as it does the words. Glows,
 * skies, ground, rooms, light cones and orbit lines are the setting, not objects. */
const OBJ = (name) => name ? ` data-obj="${esc(name)}"` : '';
/* R23: Earth turns. Its land and clouds are drawn twice, 200 units apart (the globe is 200 across), inside the globe's outline, and
 * slide one globe-width west to east and start again (css/player.css .pv-spin), the clouds a little faster than the land, so
 * every diagram with Earth in it moves. Transform only, paused with the cut, still under reduced motion. The outline (the ocean,
 * data-obj) never moves, so what pictureSafety() measures is unchanged. */
const EARTH_LAND = `<g class="pv-land">${LAND.map(d => `<path d="${d}"/>`).join('')}</g>`;
const EARTH_CLOUD = '<g class="pv-cloud"><path d="M-92,-52C-60,-66-20,-46 22,-60S70,-58 96,-48"/><path d="M-70,24C-36,12 4,34 44,20S82,24 100,30"/><path d="M-40,78C-10,70 20,84 60,74"/></g>';
/** Earth with atmosphere, clouds, light and shade. The Sun is off to the left (`light: 'left'`) or above (`'top'`). */
function earth(cx, cy, r, { night = true, light = 'left', obj = 'Earth' } = {}) {
  const id = nid(), k = r / 100, top = light === 'top';
  return `<g transform="translate(${r1(cx)} ${r1(cy)}) scale(${r1(k * 1000) / 1000})"><defs><clipPath id="${id}"><circle r="100"/></clipPath>
<radialGradient id="${id}a" r="0.5"><stop offset="0.76" class="pv-atmo-a"/><stop offset="1" class="pv-atmo-b"/></radialGradient>
<radialGradient id="${id}h" cx="${top ? 0.5 : 0.3}" cy="${top ? 0.22 : 0.32}" r="0.75"><stop offset="0" class="pv-hi-a"/><stop offset="1" class="pv-hi-b"/></radialGradient>
<linearGradient id="${id}s" x1="0" y1="0" x2="${top ? 0 : 1}" y2="${top ? 1 : 0}"><stop offset="0.38" class="pv-sh-a"/><stop offset="0.66" class="pv-sh-m"/><stop offset="1" class="pv-sh-b"/></linearGradient></defs>
<circle r="132" fill="url(#${id}a)"/><circle r="100" class="pv-ocean"${OBJ(obj)}/><g clip-path="url(#${id})"><g class="pv-spin">${EARTH_LAND}<g transform="translate(-200 0)">${EARTH_LAND}</g></g>
<g class="pv-spin pv-spin-cloud">${EARTH_CLOUD}<g transform="translate(-200 0)">${EARTH_CLOUD}</g></g>
<circle r="100" fill="url(#${id}h)"/>${night ? `<rect x="-100" y="-100" width="200" height="200" fill="url(#${id}s)"/>` : ''}</g>
<circle r="100" class="pv-rim" vector-effect="non-scaling-stroke"/></g>`;
}
/** Night side drawn over a body that is rotated (the Sun stays to the left whatever the tilt). */
function nightShade(cx, cy, r) {
  const id = nid();
  return `<defs><clipPath id="${id}c"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0.38" class="pv-sh-a"/><stop offset="0.66" class="pv-sh-m"/><stop offset="1" class="pv-sh-b"/></linearGradient></defs>
<rect x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" fill="url(#${id})" clip-path="url(#${id}c)"/>`;
}
function moon(cx, cy, r, { gone = false, red = false, night = true, light = 'left', cls = '', obj = '' } = {}) {
  if (gone) return `<circle class="pv-ghost ${cls}" cx="${r1(cx)}" cy="${r1(cy)}" r="${r}"${OBJ(obj || 'Moon\'s empty place')}/>`;
  const id = nid(), top = light === 'top';
  return `<g class="${cls}"><defs><radialGradient id="${id}g" r="0.5"><stop offset="0.6" class="${red ? 'pv-redglow-a' : 'pv-mglow-a'}"/><stop offset="1" class="pv-mglow-b"/></radialGradient>
<radialGradient id="${id}h" cx="${top ? 0.5 : 0.32}" cy="${top ? 0.22 : 0.3}" r="0.8"><stop offset="0" class="pv-hi-a"/><stop offset="1" class="pv-hi-b"/></radialGradient>
<linearGradient id="${id}s" x1="0" y1="0" x2="${top ? 0 : 1}" y2="${top ? 1 : 0}"><stop offset="0.4" class="pv-sh-a"/><stop offset="0.7" class="pv-sh-m"/><stop offset="1" class="pv-sh-b"/></linearGradient><clipPath id="${id}c"><circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r}"/></clipPath></defs>
<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r * 1.8)}" fill="url(#${id}g)"/><circle class="${red ? 'pv-moon-red' : 'pv-moon'}" cx="${r1(cx)}" cy="${r1(cy)}" r="${r}"${OBJ(obj || 'Moon')}/>
<ellipse class="pv-mare" cx="${r1(cx - r * 0.18)}" cy="${r1(cy - r * 0.2)}" rx="${r1(r * 0.36)}" ry="${r1(r * 0.24)}"/><ellipse class="pv-mare" cx="${r1(cx + r * 0.3)}" cy="${r1(cy + r * 0.15)}" rx="${r1(r * 0.22)}" ry="${r1(r * 0.3)}"/>
<circle class="pv-crater" cx="${r1(cx - r * 0.3)}" cy="${r1(cy + r * 0.42)}" r="${r1(r * 0.12)}"/><circle class="pv-crater" cx="${r1(cx + r * 0.45)}" cy="${r1(cy - r * 0.45)}" r="${r1(r * 0.09)}"/>
<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r}" fill="url(#${id}h)"/>${night ? `<rect x="${r1(cx - r)}" y="${r1(cy - r)}" width="${r * 2}" height="${r * 2}" fill="url(#${id}s)" clip-path="url(#${id}c)"/>` : ''}</g>`;
}
/** Deep space: two layers of stars, a faint nebula and the Sun's light from the left. */
function space(seed, { sun = true } = {}) {
  const id = nid();
  return `<rect class="pv-sky" width="${W}" height="${H}"/><defs><radialGradient id="${id}" cx="0.78" cy="0.22" r="0.7"><stop offset="0" class="pv-neb-a"/><stop offset="1" class="pv-neb-b"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#${id})"/>${stars(150, seed, { cls: 'pv-star-far', twinkle: false })}${stars(42, seed + 7, { cls: 'pv-star-night' })}${sun ? sunlight() : ''}`;
}
/** A studio set for words and numbers: a light from above and a floor that runs away from you (under the captions). */
function stage() {
  const id = nid(), fy = 900; let g = '';
  for (let i = -7; i <= 7; i++) g += `<line x1="${360 + i * 44}" y1="${fy}" x2="${360 + i * 230}" y2="${H}"/>`;
  for (const y of [914, 944, 992, 1066, 1176]) g += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
  /* a lit floor fills the lower third (under the captions and the apps' buttons) so the frame never looks empty there */
  return `<defs><radialGradient id="${id}" cx="0.5" cy="0" r="0.95"><stop offset="0" class="pv-spot-a"/><stop offset="1" class="pv-spot-b"/></radialGradient><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-floor-a"/><stop offset="1" class="pv-floor-b"/></linearGradient>
<radialGradient id="${id}p" cx="0.5" cy="0.5" r="0.5"><stop offset="0" class="pv-pool-a"/><stop offset="1" class="pv-pool-b"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="url(#${id})"/><rect y="${fy}" width="${W}" height="${H - fy}" fill="url(#${id}f)"/><ellipse cx="360" cy="${fy + 150}" rx="420" ry="190" fill="url(#${id}p)"/><g class="pv-grid">${g}</g><rect class="pv-horizon" x="0" y="${fy - 1}" width="${W}" height="2"/>`;
}
/** The planet's edge seen from close by: a glowing horizon low in the picture. */
function limb() {
  const id = nid();
  return `<defs><radialGradient id="${id}" cx="360" cy="1960" r="900" gradientUnits="userSpaceOnUse"><stop offset="0.86" class="pv-limb-a"/><stop offset="0.905" class="pv-limb-b"/><stop offset="1" class="pv-limb-c"/></radialGradient></defs>
<circle cx="360" cy="1960" r="900" fill="url(#${id})"/>`;
}
function sunlight() {
  const id = nid();
  return `<defs><radialGradient id="${id}" cx="0" cy="0.42" r="0.75"><stop offset="0" class="pv-sunglow-a"/><stop offset="1" class="pv-sunglow-b"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>`;
}
function rings(cx, cy, list) { return `<g class="pv-rings">${list.map(r => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('')}</g>`; }
function arrow(x1, y1, x2, y2, cls = 'pv-arrow') {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 30, w = 0.5;
  return `<g class="${cls}"><line x1="${x1}" y1="${y1}" x2="${r1(x2 - Math.cos(a) * h * 0.6)}" y2="${r1(y2 - Math.sin(a) * h * 0.6)}"/><path d="M${x2},${y2}L${r1(x2 - h * Math.cos(a - w))},${r1(y2 - h * Math.sin(a - w))}L${r1(x2 - h * Math.cos(a + w))},${r1(y2 - h * Math.sin(a + w))}Z"/></g>`;
}

/* ---------- numbers that can be compared: "22.1 to 24.5 degrees", "0 to 60 degrees", "384,400 km", "just under 1/2" ---------- */
/** Reads a value as {lo, hi, unit, unitText} (a range or one number with an optional unit), or null when it is not that simple. */
export function parseQty(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? { lo: v, hi: v, unit: '', unitText: '' } : null;
  let s = String(v ?? '').trim().toLowerCase().replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1');
  s = s.replace(/^(about|around|roughly|nearly|almost|just under|just over|under|over|~|≈)\s*/, '');
  const N = '(\\d+(?:\\.\\d+)?(?:\\s*\\/\\s*\\d+(?:\\.\\d+)?)?)', U = '\\s*([a-z%°][a-z%°\\s.\\-]*)?';
  const val = (x) => { const [a, b] = x.split('/').map(Number); return b ? a / b : a; };
  const unit = (u) => { const t = String(u || '').trim().replace(/\.$/, ''); return { unit: t.replace(/s\b/g, ''), unitText: t }; };
  let m = s.match(new RegExp(`^${N}\\s*(?:to|–|—|-)\\s*${N}${U}$`));
  if (m) { const a = val(m[1]), b = val(m[2]); return Number.isFinite(a) && Number.isFinite(b) ? { lo: Math.min(a, b), hi: Math.max(a, b), ...unit(m[3]) } : null; }
  m = s.match(new RegExp(`^${N}${U}$`));
  if (m) { const a = val(m[1]); return Number.isFinite(a) ? { lo: a, hi: a, ...unit(m[2]) } : null; }
  return null;
}
/** Bars for two values on ONE scale, or null when they cannot honestly share one (different units, words, nothing above 0). */
function compareScale(a, b) {
  const qa = parseQty(a), qb = parseQty(b);
  if (!qa || !qb || qa.unit !== qb.unit) return null;
  const lo = Math.min(0, qa.lo, qb.lo), hi = Math.max(qa.hi, qb.hi); if (!(hi > lo)) return null;
  return { qa, qb, lo, hi, unitText: qa.unitText || qb.unitText, single: qa.lo === qa.hi && qb.lo === qb.hi };
}

/** A range of degrees in a claim: "from nearly 0 to about 85 degrees" {lo:0, hi:85, wide:false}; "a band 20 to 25 degrees wide"
 *  {lo:20, hi:25, wide:true}; or null. */
export function parseClaimRange(text) {
  const s = String(text || '').toLowerCase(), N = '(\\d+(?:\\.\\d+)?)', A = '(?:nearly|almost|about|around|roughly)?\\s*';
  let m = s.match(new RegExp(`${N}\\s*(?:to|–|-)\\s*${A}${N}\\s*(?:degrees?|°)\\s+wide`));
  if (m) return { lo: Number(m[1]), hi: Number(m[2]), wide: true };
  m = s.match(new RegExp(`from\\s+${A}${N}\\s*(?:degrees?|°)?\\s+to\\s+${A}${N}\\s*(?:degrees?|°)`));
  if (m) return { lo: Number(m[1]), hi: Number(m[2]), wide: false };
  return null;
}

/* ---------- items for at_home: objects on a table, lit by a warm room light ---------- */
const TABLE = 700;   // y of the table top where things stand
function shadow(cx, w) { return `<ellipse class="pv-shadow" cx="${r1(cx)}" cy="${TABLE + 6}" rx="${r1(w)}" ry="${r1(w * 0.14)}"/>`; }
function item(name, cx) {
  const n = String(name).toLowerCase(), id = nid();
  if (/ball|orange|marble|grape/.test(n)) { const cy = TABLE - 96;
    return { d: `${shadow(cx + 16, 96)}<defs><radialGradient id="${id}" cx="0.34" cy="0.3" r="0.8"><stop offset="0" class="pv-ball-a"/><stop offset="0.55" class="pv-ball-b"/><stop offset="1" class="pv-ball-c"/></radialGradient></defs>
<circle cx="${cx}" cy="${cy}" r="96" fill="url(#${id})"${OBJ('ball')}/><path class="pv-seam" d="M${cx - 92},${cy - 18}C${cx - 30},${cy + 34} ${cx + 30},${cy + 34} ${cx + 92},${cy - 18}"/><ellipse class="pv-spec" cx="${cx - 34}" cy="${cy - 42}" rx="22" ry="12" transform="rotate(-30 ${cx - 34} ${cy - 42})"/>`, alt: 'a ball', w: 200, h: 200 }; }
  if (/lamp|bulb/.test(n)) { const by = TABLE;
    return { d: `<defs><radialGradient id="${id}" r="0.5"><stop offset="0" class="pv-warm-a"/><stop offset="1" class="pv-warm-b"/></radialGradient><linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-cone-a"/><stop offset="1" class="pv-cone-b"/></linearGradient></defs>
<circle cx="${cx}" cy="${by - 250}" r="330" fill="url(#${id})"/><path d="M${cx - 64},${by - 230}L${cx - 230},${by + 4}L${cx + 230},${by + 4}L${cx + 64},${by - 230}Z" fill="url(#${id}c)"/>
${shadow(cx, 80)}<g${OBJ('lamp')}><ellipse class="pv-metal" cx="${cx}" cy="${by - 6}" rx="74" ry="16"/><rect class="pv-metal" x="${cx - 7}" y="${by - 240}" width="14" height="236" rx="7"/>
<circle class="pv-bulb" cx="${cx}" cy="${by - 226}" r="30"/><path class="pv-shade" d="M${cx - 58},${by - 330}L${cx + 58},${by - 330}L${cx + 96},${by - 232}L${cx - 96},${by - 232}Z"/></g>`, alt: 'a lamp', w: 200, h: 330 }; }
  if (/torch|flashlight|phone light/.test(n)) { const cy = TABLE - 36;
    return { d: `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="pv-cone-a"/><stop offset="1" class="pv-cone-b"/></linearGradient></defs>
<path d="M${cx + 70},${cy - 22}L${cx + 230},${cy - 120}L${cx + 230},${cy + 60}L${cx + 70},${cy + 22}Z" fill="url(#${id})"/>${shadow(cx - 20, 110)}
<rect class="pv-metal" x="${cx - 130}" y="${cy - 24}" width="150" height="48" rx="14"${OBJ('torch')}/><rect class="pv-grip" x="${cx - 100}" y="${cy - 24}" width="60" height="48"/><path class="pv-metal" d="M${cx + 20},${cy - 24}L${cx + 70},${cy - 40}L${cx + 70},${cy + 40}L${cx + 20},${cy + 24}Z"/><rect class="pv-bulb" x="${cx + 64}" y="${cy - 34}" width="10" height="68" rx="5"/>`, alt: 'a torch', w: 260, h: 120 }; }
  if (/string|thread|yarn|rope/.test(n)) return { d: `<path class="pv-draw"${OBJ('string')} d="M${cx - 150},${TABLE - 10}C${cx - 90},${TABLE - 90} ${cx - 50},${TABLE + 20} ${cx},${TABLE - 40}S${cx + 90},${TABLE + 10} ${cx + 150},${TABLE - 20}"/><circle class="pv-fill-red" cx="${cx + 150}" cy="${TABLE - 20}" r="16"/>`, alt: 'a piece of string', w: 300, h: 100 };
  if (/globe|earth/.test(n)) return { d: `${shadow(cx, 80)}<rect class="pv-metal" x="${cx - 60}" y="${TABLE - 14}" width="120" height="14" rx="7"/><rect class="pv-metal" x="${cx - 6}" y="${TABLE - 60}" width="12" height="50"/>${earth(cx, TABLE - 160, 96, { night: true, obj: 'globe' })}`, alt: 'a globe', w: 200, h: 260 };
  const L = esc(String(name).trim().charAt(0).toUpperCase() || '?');
  return { d: `${shadow(cx, 90)}<rect class="pv-card" x="${cx - 90}" y="${TABLE - 180}" width="180" height="180" rx="36"${OBJ(String(name).slice(0, 30))}/><text class="pv-h pv-deco" x="${cx}" y="${TABLE - 56}" font-size="96" text-anchor="middle">${L}</text>`, alt: String(name), w: 180, h: 180 };
}
/** A warm room: a wall with soft light and a table seen from slightly above. */
function room() {
  const id = nid();
  return `<defs><linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-wall-a"/><stop offset="1" class="pv-wall-b"/></linearGradient><linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-table-a"/><stop offset="1" class="pv-table-b"/></linearGradient></defs>
<rect width="${W}" height="${TABLE}" fill="url(#${id}w)"/><path d="M0,${TABLE}L${W},${TABLE}L${W},${H}L0,${H}Z" fill="url(#${id}t)"/><rect class="pv-edge" x="0" y="${TABLE - 2}" width="${W}" height="4"/>`;
}

/* ---------- life: each animal in its own place, under the Moon ---------- */
function turtleShape(x, y, s, rot = 0) {
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${rot}) scale(${s})"${OBJ('turtle')}><path class="pv-flipper" d="M-40,10L-78,40L-30,26ZM34,10L76,44L42,20ZM-46,-14L-84,-40L-34,-26ZM38,-16L80,-42L44,-28Z"/>
<ellipse class="pv-shell" cx="0" cy="0" rx="58" ry="40"/><path class="pv-shell-l" d="M-30,-20L0,-32L30,-20L30,18L0,30L-30,18ZM0,-32L0,30M-30,0L30,0"/><ellipse class="pv-skin" cx="72" cy="0" rx="22" ry="16"/><circle class="pv-eye" cx="80" cy="-5" r="3.5"/></g>`;
}
function crabShape(x, y, s) {
  let legs = ''; for (const k of [-1, 1]) for (let i = 0; i < 3; i++) legs += `<path class="pv-leg" d="M${k * 70},${10 + i * 18}L${k * 130},${-10 + i * 16}L${k * 150},${40 + i * 10}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${s})"${OBJ('red crab')}>${legs}<path class="pv-leg" d="M-52,-30L-100,-78M52,-30L100,-78"/>
<path class="pv-claw" d="M-100,-78C-140,-90-146,-132-112,-140L-100,-112L-82,-136C-64,-120-70,-86-100,-78Z"/><path class="pv-claw" d="M100,-78C140,-90 146,-132 112,-140L100,-112L82,-136C64,-120 70,-86 100,-78Z"/>
<ellipse class="pv-carapace" cx="0" cy="8" rx="84" ry="54"/><ellipse class="pv-spec" cx="-24" cy="-12" rx="30" ry="10"/><path class="pv-leg" d="M-18,-40L-24,-66M18,-40L24,-66"/><circle class="pv-eye-w" cx="-24" cy="-70" r="8"/><circle class="pv-eye-w" cx="24" cy="-70" r="8"/></g>`;
}
/* half: a half-lit Moon (the red crabs spawn in the Moon's last quarter, not at full Moon). The sea starts at `top` and the beach
 * about 180 units lower, so the animals on the sand stay above the caption band. R26: the Moon sits low over the sea, below the
 * band where the scene's label goes (it ends about 242 units down with two lines): at 250 the label "Red crabs keep a Moon date"
 * covered the top of the drawn Moon. */
function nightShore(seed, { moonX = 480, moonY = 322, half = false, top = 400 } = {}) {
  const id = nid(), r = 72, d = top - 470, y = (n) => n + d;
  const mo = half ? `<circle class="pv-moon-dark" cx="${moonX}" cy="${moonY}" r="${r}"${OBJ('Moon')}/><path class="pv-moon" d="M${moonX},${moonY - r}A${r},${r} 0 0 0 ${moonX},${moonY + r}Z"/>` : moon(moonX, moonY, r, { night: false });
  return `${space(seed, { sun: false })}<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-sea-a"/><stop offset="1" class="pv-sea-b"/></linearGradient></defs>
${mo}<path d="M0,${y(470)}L${W},${y(470)}L${W},${y(640)}L0,${y(668)}Z" fill="url(#${id})"/>
<path class="pv-glint"${half ? ' opacity=".55"' : ''} d="M${moonX - 50},${y(476)}L${moonX + 50},${y(476)}L${moonX + 140},${y(640)}L${moonX - 150},${y(660)}Z"/>${[512, 572, 618].map((yy, i) => `<path class="pv-wave" d="M${moonX - 110 - i * 30},${y(yy)}h${70 + i * 20}M${moonX + 20},${y(yy) + 12}h${54 + i * 16}"/>`).join('')}
<path class="pv-sand" d="M0,${y(654)}C160,${y(630)} 400,${y(690)} 560,${y(660)}S700,${y(640)} ${W},${y(650)}L${W},${H}L0,${H}Z"/><path class="pv-foam" d="M0,${y(654)}C160,${y(630)} 400,${y(690)} 560,${y(660)}S700,${y(640)} ${W},${y(650)}"/>`;
}
function lifeScene(kind) {
  switch (kind) {
    case 'coral': {
      const id = nid(), b = (x, y, a, l, d) => { if (d === 0) return `<circle class="pv-polyp" cx="${r1(x)}" cy="${r1(y)}" r="12"/>`; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; return `<line class="pv-branch" stroke-width="${9 + d * 5}" x1="${r1(x)}" y1="${r1(y)}" x2="${r1(x2)}" y2="${r1(y2)}"/>` + b(x2, y2, a - 0.42, l * 0.72, d - 1) + b(x2, y2, a + 0.38, l * 0.7, d - 1); };
      const r = rng(7); let spawn = ''; for (let i = 0; i < 44; i++) spawn += `<circle class="pv-spawn${i % 3 ? '' : ' pv-anim-twinkle'}" cx="${r1(60 + r() * 600)}" cy="${r1(250 + r() * 470)}" r="${r1(4 + r() * 9)}"/>`;
      return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-water-a"/><stop offset="1" class="pv-water-b"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>
${moon(470, 300, 54, { night: false })}<g class="pv-rays"><path d="M400,0L540,0L330,${H}L90,${H}Z"/><path d="M500,0L560,0L520,${H}L400,${H}Z"/></g>
<path class="pv-seabed" d="M0,850C160,820 300,870 460,846S640,830 ${W},850L${W},${H}L0,${H}Z"/>
${b(360, 860, -Math.PI / 2, 170, 4)}${b(140, 870, -Math.PI / 2 - 0.25, 110, 3)}${b(590, 866, -Math.PI / 2 + 0.25, 120, 3)}${spawn}`;
    }
    case 'turtle': return `${nightShore(61)}${arrow(520, 690, 496, 610, 'pv-arrow pv-arrow-soft')}${turtleShape(170, 690, 0.85, -100)}${turtleShape(360, 660, 1.05, -86)}${turtleShape(500, 712, 0.7, -70)}`;
    case 'crab': return `${nightShore(67, { half: true })}${crabShape(520, 640, 0.42)}${crabShape(110, 622, 0.38)}${crabShape(300, 700, 1.05)}`;
    case 'moth': {
      const id = nid();
      return `${space(71, { sun: false })}${moon(490, 340, 96, { night: false })}<path class="pv-path" d="M250,600C300,520 360,560 400,470S450,380 470,360"/>
<path class="pv-hill" d="M0,880C160,830 330,880 480,850S660,820 ${W},850L${W},${H}L0,${H}Z"/>
<g transform="translate(230 620) scale(0.5)"${OBJ('moth')}><g class="pv-anim-float"><defs><radialGradient id="${id}" cx="0.5" cy="0.4" r="0.7"><stop offset="0" class="pv-wing-a"/><stop offset="1" class="pv-wing-b"/></radialGradient></defs>
<path fill="url(#${id})" class="pv-wing" d="M0,-40C-120,-220 -330,-160 -300,-40C-280,30 -120,20 0,0Z"/><path fill="url(#${id})" class="pv-wing" d="M0,-40C120,-220 330,-160 300,-40C280,30 120,20 0,0Z"/>
<path fill="url(#${id})" class="pv-wing" d="M0,10C-90,30 -210,140 -120,180C-60,200 -20,110 0,40Z"/><path fill="url(#${id})" class="pv-wing" d="M0,10C90,30 210,140 120,180C60,200 20,110 0,40Z"/>
<circle class="pv-fill-red" cx="-190" cy="-90" r="22"/><circle class="pv-fill-red" cx="190" cy="-90" r="22"/><ellipse class="pv-body" cx="0" cy="0" rx="22" ry="110"/>
<path class="pv-antenna" d="M-8,-100C-40,-170 -90,-190 -110,-180M8,-100C40,-170 90,-190 110,-180"/></g></g>`;
    }
    default: return '';
  }
}

/** The Milky Way: a soft band of light and many faint stars across the sky, clearer the darker the night. */
function milkyWay(lv) {
  const id = nid(), r = rng(91 + lv); let dots = '';
  for (let i = 0; i < 300; i++) { const u = r(), v = (r() + r() + r() - 1.5) * 80; const x = -60 + u * 840, y = 900 - u * 860 + v; if (y > 0 && y < 900) dots += `<circle class="pv-star-far" cx="${r1(x)}" cy="${r1(y)}" r="${r1(0.6 + r() * 1.5)}"/>`; }
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-mw-a"/><stop offset="0.5" class="pv-mw-b"/><stop offset="1" class="pv-mw-a"/></linearGradient></defs>
<g opacity="${lv ? 0.45 : 1}"><g transform="rotate(-48 360 470)"><rect x="-500" y="380" width="1720" height="190" fill="url(#${id})"/><rect x="-500" y="440" width="1720" height="70" fill="url(#${id})" opacity=".8"/></g>${dots}</g>`;
}

/* ---------- more places: a still lake, a window onto the night, a ruler on a table ---------- */
/** A still lake in the lower part of a night scene: the sky's stars and the Moon's glint reflected. */
function lake(seed, { y = 1000, lv = 0, mx = 470 } = {}) {
  const id = nid(), r = rng(seed); let s = '';
  for (let i = 0; i < 40; i++) { const x = r() * W, yy = y + 16 + r() * (H - y - 30); s += `<rect class="pv-star-far" x="${r1(x)}" y="${r1(yy)}" width="${r1(2 + r() * 6)}" height="1.6" opacity="${r1(0.15 + r() * 0.3)}"/>`; }
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-lake-a"/><stop offset="1" class="pv-lake-b"/></linearGradient></defs>
<rect x="0" y="${y}" width="${W}" height="${H - y}" fill="url(#${id})"/>${s}${lv ? `<path class="pv-glint" opacity="${lv === 2 ? 0.5 : 0.25}" d="M${mx - 26},${y + 6}L${mx + 26},${y + 6}L${mx + 70},${H}L${mx - 70},${H}Z"/>` : ''}<line class="pv-shore" x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
}
/** Looking out of a window at night: a warm room around the window, rooftops outside and the ball from the at-home model on the sill. */
function windowView(lv, { mx = 250, my = 400, mr = 72, meteors = false } = {}) {
  const id = nid(), X0 = 64, X1 = 656, Y0 = 170, Y1 = 728;
  const sky = `<rect class="pv-sky" width="${W}" height="${H}"/>${lv < 2 ? milkyWay(lv) : ''}${stars([230, 130, 50][lv], 37 + lv, { y1: Y1, cls: 'pv-star-night' })}`;
  const mo = lv === 2 ? `<circle cx="${mx}" cy="${my}" r="${mr * 2.6}" fill="url(#${id}g)"/>${moon(mx, my, mr, { night: false })}`
    : lv === 1 ? `<circle cx="${mx}" cy="${my}" r="${mr * 2}" fill="url(#${id}g)"/><circle class="pv-moon-dark" cx="${mx}" cy="${my}" r="${mr}"${OBJ('Moon')}/><path class="pv-moon" d="M${mx},${my - mr}A${mr},${mr} 0 0 0 ${mx},${my + mr}Z"/>`
    : `<circle class="pv-ghost" cx="${mx}" cy="${my}" r="${mr}"${OBJ('Moon\'s empty place')}/>`;
  const roofs = `<path class="pv-roof" d="M${X0},${Y1}L${X0},620L150,566L236,620L236,588L330,540L430,588L430,640L520,600L600,640L${X1},618L${X1},${Y1}Z"/><rect class="pv-roof" x="372" y="502" width="26" height="62"/>
<rect class="pv-window" x="262" y="628" width="22" height="22" rx="2"/><rect class="pv-window" x="470" y="652" width="22" height="22" rx="2"/>`;
  return `<defs><radialGradient id="${id}g"><stop offset="0" class="pv-moonglow-a"/><stop offset="1" class="pv-moonglow-b"/></radialGradient>
<linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-wall-a"/><stop offset="1" class="pv-wall-b"/></linearGradient>
<radialGradient id="${id}l" cx="0.85" cy="0.92" r="0.7"><stop offset="0" class="pv-warm-a"/><stop offset="1" class="pv-warm-b"/></radialGradient></defs>
${sky}${mo}${meteors ? [[590, 230, 170, 150, 0.15], [590, 350, 160, 152, 0.45], [596, 456, 150, 148, 0.72]].map(([x, y, l, d, at]) => meteor(x, y, l, d, at)).join('') : ''}${roofs}
<path fill="url(#${id}w)" fill-rule="evenodd" d="M0,0H${W}V${H}H0Z M${X0},${Y0}V${Y1}H${X1}V${Y0}Z"/><rect width="${W}" height="${H}" fill="url(#${id}l)"/>
<rect class="pv-frame" x="${X0 - 14}" y="${Y0 - 14}" width="${X1 - X0 + 28}" height="${Y1 - Y0 + 28}" rx="6"/><rect class="pv-frame-in" x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}"/>
<rect class="pv-mullion" x="${(X0 + X1) / 2 - 8}" y="${Y0}" width="16" height="${Y1 - Y0}"/><rect class="pv-mullion" x="${X0}" y="${(Y0 + Y1) / 2 - 8}" width="${X1 - X0}" height="16"/>
<rect class="pv-sill" x="30" y="${Y1 + 8}" width="${W - 60}" height="40" rx="8"/>${shadow(500, 60).replace(`cy="${TABLE + 6}"`, `cy="${Y1 + 10}"`)}
<g transform="translate(500 ${Y1 + 8}) scale(0.42) translate(-500 ${-TABLE})">${item('ball', 500).d}</g>`;
}
/** A ruler lying on a table, 1 cm = 56 units, with the first `cm` centimetres marked in red. Its numbers are words: 32 units. */
function rulerScene(cm) {
  const id = nid(), top = 560, x0 = 84, u = 56, n = 8, ry = 630, rh = 80, mark = x0 + clamp(Number(cm) || 0, 0, n) * u; let ticks = '', nums = '';
  for (let i = 0; i <= n * 10; i++) { const x = x0 + i * u / 10, big = i % 10 === 0, mid = i % 5 === 0; ticks += `<line class="pv-rtick" x1="${r1(x)}" y1="${ry}" x2="${r1(x)}" y2="${ry + (big ? 34 : mid ? 24 : 14)}"/>`; if (big) nums += `<text class="pv-rnum" x="${r1(x)}" y="${ry + 72}" font-size="${MIN_T}" text-anchor="middle">${i / 10}</text>`; }
  return { body: `<defs><linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-wall-a"/><stop offset="1" class="pv-wall-b"/></linearGradient><linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-table-a"/><stop offset="1" class="pv-table-b"/></linearGradient>
<radialGradient id="${id}l" cx="0.2" cy="0.1" r="0.9"><stop offset="0" class="pv-warm-a"/><stop offset="1" class="pv-warm-b"/></radialGradient></defs>
<rect width="${W}" height="${top}" fill="url(#${id}w)"/><rect width="${W}" height="${top}" fill="url(#${id}l)"/><path d="M0,${top}L${W},${top}L${W},${H}L0,${H}Z" fill="url(#${id}t)"/><rect class="pv-edge" x="0" y="${top - 2}" width="${W}" height="4"/>
<ellipse class="pv-shadow" cx="${x0 + n * u / 2}" cy="${ry + rh + 8}" rx="${n * u / 2 + 40}" ry="14"/><rect class="pv-ruler" x="${x0 - 30}" y="${ry - 6}" width="${n * u + 60}" height="${rh + 10}" rx="8"${OBJ('ruler')}/>
<rect class="pv-fill-red" opacity=".34" x="${x0}" y="${ry - 6}" width="${r1(mark - x0)}" height="${rh + 10}"/>${ticks}<line class="pv-rmark" x1="${r1(mark)}" y1="${ry - 30}" x2="${r1(mark)}" y2="${ry + rh + 12}"/>
<g transform="translate(486 ${top + 40}) scale(0.5) translate(-470 ${-TABLE})">${shadow(470, 90)}${item('ball', 470).d}</g>`, nums, mark };
}

/** A floor seen from straight above (the at-home model from overhead), lit warm. */
function topFloor() {
  const id = nid();
  return `<defs><radialGradient id="${id}" cx="0.4" cy="0.4" r="0.8"><stop offset="0" class="pv-wall-a"/><stop offset="1" class="pv-wall-b"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#${id})"/>
<g class="pv-boards">${Array.from({ length: 9 }, (_, i) => `<line x1="${i * 90}" y1="0" x2="${i * 90}" y2="${H}"/>`).join('')}</g><circle class="pv-rug" cx="380" cy="480" r="300"/>`;
}
/** An open night sky with the Milky Way, no Moon (its place dashed) and meteors flashing across one after another. */
function meteorSky(flip) {
  const gx = flip ? 250 : 500, X = (x) => flip ? W - x : x, D = (d) => flip ? 180 - d : d;
  const ms = [[560, 470, 220, 152, 0.1], [470, 600, 190, 150, 0.34], [580, 640, 190, 155, 0.56], [380, 530, 180, 148, 0.78]];
  return `<rect class="pv-sky" width="${W}" height="${H}"/>${milkyWay(0)}${stars(280, 77 + (flip ? 5 : 0), { y1: 960, cls: 'pv-star-night' })}
<circle class="pv-ghost" cx="${gx}" cy="380" r="76"/>${ms.map(([x, y, l, d, at]) => meteor(X(x), y, l, D(d), at)).join('')}
<path class="pv-hill-far" d="M0,930C140,890 300,918 440,898S620,870 720,886L720,1280L0,1280Z"/><path class="pv-ground" d="M0,980C170,948 330,972 500,956S650,940 720,950L720,1280L0,1280Z"/>
<path class="pv-tree" d="${flip ? 'M560,962L604,800L648,960ZM620,958L656,860L692,956Z' : 'M70,972L116,800L162,970ZM140,966L178,862L216,964Z'}"/>`;
}
/* where the person stands in the moonlight scene (feet), and how big: above the caption band */
const MOONLIT = { px: 236, py: 742, ps: 0.74, sx: 118, sy: 372, mx: 480, my: 330 };
/** Moonlight is sunlight: the Sun's light (from the left) reaches the Moon, and the Moon sends it on down to you. */
function moonlightScene() {
  const id = nid(), { mx, my, sx, sy, px, py, ps } = MOONLIT, mr = 70, sr = 60, head = py - 252 * ps;
  return `<rect class="pv-sky" width="${W}" height="${H}"/>${stars(140, 83, { y1: 700, cls: 'pv-star-night' })}
<defs><radialGradient id="${id}s" r="0.5"><stop offset="0.3" class="pv-sunglow-a" style="stop-opacity:.7"/><stop offset="1" class="pv-sunglow-b"/></radialGradient>
<linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="pv-ray-a"/><stop offset="1" class="pv-ray-b"/></linearGradient>
<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-ray2-a"/><stop offset="1" class="pv-ray2-b"/></linearGradient>
<radialGradient id="${id}h" cx="${px}" cy="${py - 40}" r="300" gradientUnits="userSpaceOnUse"><stop offset="0" class="pv-moonglow-a"/><stop offset="1" class="pv-moonglow-b"/></radialGradient></defs>
<circle cx="${sx}" cy="${sy}" r="190" fill="url(#${id}s)"/><circle class="pv-sun" cx="${sx}" cy="${sy}" r="${sr}"${OBJ('Sun')}/>
${beat(`<path d="M${sx + 28},${sy - 50}L${sx + 28},${sy + 50}L${mx - 30},${my + 40}L${mx - 40},${my - 30}Z" fill="url(#${id}a)"/>`, 0.08, 'in')}
${moon(mx, my, mr, { night: true })}
${beat(`<path d="M${mx - 44},${my + 48}L${mx + 26},${my + 64}L${px + 70},${r1(head - 10)}L${px - 30},${r1(head - 30)}Z" fill="url(#${id}b)"/>`, 0.42, 'in')}
<rect width="${W}" height="${py + 40}" fill="url(#${id}h)"/>
<path class="pv-hill-far" d="M0,${py - 56}C150,${py - 86} 320,${py - 66} 470,${py - 84}S640,${py - 106} 720,${py - 92}L720,1280L0,1280Z"/><path class="pv-ground" d="M0,${py + 4}C160,${py - 20} 360,${py} 520,${py - 16}S660,${py - 24} 720,${py - 18}L720,1280L0,1280Z"/>
${person(px, py + 2, ps)}`;
}
/** Outside on a hill, looking up at the Moon (half lit), with a dotted line from your eyes to it. The person stands big on the
 *  crest against a moonlit sky, above the caption band, so the last frame of a take has the weight of the others. */
function lookupScene(lv) {
  const id = nid(), mx = 486, my = 300, mr = 86, px = 190, py = 700, ps = 0.92, ex = px + 14, ey = r1(py - 262 * ps);
  const mo = lv === 2 ? moon(mx, my, mr, { night: false }) : lv === 1 ? `<circle class="pv-moon-dark" cx="${mx}" cy="${my}" r="${mr}"${OBJ('Moon')}/><path class="pv-moon" d="M${mx},${my - mr}A${mr},${mr} 0 0 0 ${mx},${my + mr}Z"/>` : `<circle class="pv-ghost" cx="${mx}" cy="${my}" r="${mr}"${OBJ('Moon\'s empty place')}/>`;
  return `<defs><radialGradient id="${id}"><stop offset="0" class="pv-moonglow-a"/><stop offset="1" class="pv-moonglow-b"/></radialGradient>
<radialGradient id="${id}h" cx="${px + 60}" cy="${py - 60}" r="360" gradientUnits="userSpaceOnUse"><stop offset="0" class="pv-moonglow-a"/><stop offset="1" class="pv-moonglow-b"/></radialGradient></defs><rect class="pv-sky" width="${W}" height="${H}"/>${milkyWay(1)}${stars(150, 59, { y1: py, cls: 'pv-star-night' })}
${lv ? `<circle cx="${mx}" cy="${my}" r="${mr * 2.6}" fill="url(#${id})"/>` : ''}<rect width="${W}" height="${py + 30}" fill="url(#${id}h)"/>${mo}
${beat(`<path class="pv-sight" d="M${ex + 22},${ey - 6}L${r1(mx - mr * 0.86)},${r1(my + mr * 0.62)}"/>`, 0.3, 'in')}
<path class="pv-hill" d="M0,${py - 6}C110,${py - 22} 210,${py - 10} 320,${py + 14}S560,${py + 66} 720,${py + 76}L720,1280L0,1280Z"/>${person(px, py - 8, ps, true, { point: true })}`;
}

/* ---------- the scene pictures (720 x 1280; words between TOP_Y and LOW_Y, left of XR, at least 32 units) ---------- */
/* look: the take's own look (0, 1, 2 for takes A, B, C). Only the kinds in LOOKS draw differently for it. */
const LOOKS = { night_sky: (l) => l, earth_moon: (l) => l === 2 ? 1 : 0, orbit_drift: (l) => l === 2 ? 1 : 0 };
/* the share of a scene at which a vanishing Moon goes out (about 0.9 s into a 3 s hook) */
const VANISH_AT = 0.3;
const DRAW = {
  title({ text = '' }) {
    const f = fit(text, { maxLines: 4, max: 96, min: 50, maxH: 330, k: 0.53 }), h = blockH(f), cy = LOW_Y - 24 - h / 2;
    const top = TOP_Y + 8, bot = cy - h / 2 - 70, mr = clamp(Math.round((bot - top) / 2 - 12), 56, 150), my = (top + bot) / 2;
    return { label: `Title: ${text}`, body: `${space(3, { sun: false })}${limb()}${moon(450, r1(my), mr, { cls: 'pv-anim-float' })}`
      + w(`<rect class="pv-fill-red" x="${XL}" y="${r1(cy - h / 2 - 40)}" width="96" height="10" rx="5"/>${tlines(f, XL, cy, 'pv-h', { ol: true })}`, 'h') };
  },
  question({ text = '' }) {
    const f = fit(text, { maxLines: 4, max: 84, min: 46, maxH: 300, k: 0.53 }), h = blockH(f), cy = LOW_Y - 24 - h / 2, id = nid();
    const qb = Math.round(cy - h / 2 - 34), qs = Math.round(clamp((qb - TOP_Y + 40) / 0.74, 220, 520));
    return { label: `Question: ${text}`, body: `${stage()}<defs><radialGradient id="${id}" r="0.5"><stop offset="0" class="pv-qglow-a"/><stop offset="1" class="pv-qglow-b"/></radialGradient>
<linearGradient id="${id}q" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-qfill-a"/><stop offset="1" class="pv-qfill-b"/></linearGradient></defs>
<circle cx="440" cy="${r1(qb - qs * 0.36)}" r="${r1(qs * 0.62)}" fill="url(#${id})"/>${moon(150, TOP_Y + 80, 44, { cls: 'pv-anim-float' })}
<text class="pv-qmark pv-deco" x="440" y="${qb}" font-size="${qs}" text-anchor="middle" fill="url(#${id}q)">?</text>` + w(tlines(f, XL, cy, 'pv-h', { ol: true }), 'h') };
  },
  end_card({ text = '' }) {
    const f = fit(text, { maxLines: 4, max: 88, min: 46, maxH: 320, k: 0.53 }), h = blockH(f), cy = 580;
    return { label: `End card: ${text}`, body: `${space(5, { sun: false })}${limb()}${moon(470, r1(Math.max(TOP_Y + 100, cy - h / 2 - 150)), 100, { cls: 'pv-anim-float' })}`
      + w(`${tlines(f, CX, cy, 'pv-h', { anchor: 'middle', ol: true })}<rect class="pv-fill-red" x="${CX - 48}" y="${r1(cy + h / 2 + 34)}" width="96" height="10" rx="5"/>`, 'h') };
  },
  earth_moon({ moon: m = 'present', label = '' }, cap, look, comp) {
    const gone = m === 'gone', lf0 = label ? fit(label, { maxLines: 2, max: 72, min: 40, k: 0.53, maxH: 160 }) : null, lh0 = lf0 ? blockH(lf0) : 0;
    const head0 = (lf0 ? w(ttop(lf0, XL, TOP_Y + 8, 'pv-h pv-c-red', { ol: true }), 'h') : '');
    if (comp === 'sunorbit') {
      /* Earth on its path round the Sun (the Sun's gravity holds it), the Moon's place beside it empty; it moves on along the path.
       * The Sun, Earth and the Moon's place are all inside the safe area; only the path runs on out of the frame. */
      const sx = 150, sy = 690, R = 330, at = (deg) => [sx + R * Math.cos(deg * Math.PI / 180), sy + R * Math.sin(deg * Math.PI / 180)], [ex, ey] = at(-20), [ax, ay] = at(10), [bx, by] = at(22);
      return { label: `Earth on its path round the Sun${gone ? ', with no Moon beside it' : ', with the Moon'}${label ? ': ' + label : ''}`,
        body: `${space(15, { sun: false })}<circle class="pv-sunhalo" cx="${sx}" cy="${sy}" r="150"/><circle class="pv-sun" cx="${sx}" cy="${sy}" r="78"${OBJ('Sun')}/>
<circle class="pv-orbit pv-orbit-sun" cx="${sx}" cy="${sy}" r="${R}"/>${arrow(r1(ax), r1(ay), r1(bx), r1(by), 'pv-arrow pv-arrow-soft')}
${beat(`${earth(r1(ex), r1(ey), 62)}${moon(r1(ex + 58), r1(ey - 92), 22, { gone })}`, 0, 'spin', ` data-o="${sx} ${sy}" data-deg="2.4"`)}`
          + head0 + w(t1('Sun', sx, sy + 13, 'pv-on-sun', { size: 38, anchor: 'middle', ol: false })) + foot('Not to scale', { top: TOP_Y + 8 + lh0 + 14 }) };
    }
    if (comp === 'drift') {
      /* the Moon now, and a little further out each year: the gap grows (the yearly step drawn far bigger) */
      const ey = 636, ex = 160, mx0 = 420;
      return { label: `Earth and the Moon, with the Moon moving slowly further away${label ? ': ' + label : ''}`,
        body: `${space(19)}${earth(ex, ey, 108)}<line class="pv-ref" x1="${ex + 118}" y1="${ey}" x2="${mx0 - 44}" y2="${ey}"/>${moon(mx0, ey, 38, { gone: true, obj: 'Moon\'s old place' })}
${beat(`${moon(mx0, ey, 38)}`, 0.05, 'drift', ' data-dx="70"')}${beat(arrow(mx0 + 40, ey - 80, mx0 + 130, ey - 80), 0.3, 'in')}`
          + head0 + foot('Not to scale: the yearly step is drawn far bigger', { top: TOP_Y + 8 + lh0 + 14 }) };
    }
    /* Earth big and low, above the apps' buttons, the Moon up on its orbit, at about 0.27 of Earth's width. Look 2: mirrored. */
    const flip = LOOKS.earth_moon(look) === 1, er = 136, ex = flip ? 420 : 210, ey = 612, mr = Math.round(er / 3.67);
    const rx = 330, ry = 140, rot = flip ? 22 : -22, ph = rot * Math.PI / 180, aim = flip ? 190 : 520;
    let best = null;
    for (let a = 0; a < 360; a += 2) { const t = a * Math.PI / 180, px = rx * Math.cos(t), py = ry * Math.sin(t), x = ex + px * Math.cos(ph) - py * Math.sin(ph), y = ey + px * Math.sin(ph) + py * Math.cos(ph), d = (y - (ey - 150)) ** 2 + (x - aim) ** 2 * 0.3; if (!best || d < best.d) best = { x, y, d }; }
    const mx = best.x, my = best.y, lf = label ? fit(label, { maxLines: 2, max: 80, min: 40, k: 0.53, maxH: 170 }) : null, lh = lf ? blockH(lf) : 0;
    const gw = 9 * 34 * 0.56, gx = clamp(mx, XL + gw / 2, XR - gw / 2);
    return { label: gone ? 'Earth alone, with an empty orbit where the Moon was' : 'Earth with the Moon in orbit', body: `${space(11 + look)}
<ellipse class="${gone ? 'pv-orbit pv-orbit-gone' : 'pv-orbit'}" cx="${ex}" cy="${ey}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${ex} ${ey})"/>
${earth(ex, ey, er)}${moon(mx, my, mr, { gone, cls: gone ? '' : 'pv-anim-float' })}`
      + (lf ? w(ttop(lf, XL, TOP_Y + 8, 'pv-h pv-c-red', { ol: true }), 'h') : '')
      + foot('Not to scale', { top: TOP_Y + 8 + lh + 14 })
      + (gone ? w(t1('Moon gone', gx, my + mr + 48, 'pv-t2', { size: 34, anchor: 'middle' })) : '') };
  },
  tides({ moon: m = 'present' }) {
    /* One Earth, both cases: the bulge that is there now is solid, the other is dashed. R24 (a critic, on a phone with the safe
     * area shown): the "Sun" label sat 10 units from the left edge, outside the word zone, "Not to scale" ran into the dashed
     * bulge, and the legend was small next to the captions. Now, top to bottom, each in its own band with room for the camera's
     * gentle push: the headline (big, bold), "Not to scale", the Earth with its bulges, then the legend at caption-like size.
     * Every word is inside the word zone (XL to XR, TOP_Y to LOW_Y), and so is the Sun's arrow: it starts at XL, with the
     * Earth moved right a little to leave it room. */
    const gone = m === 'gone', ex = 316, ey = 560, er = 96, mx = 548, brx = 160, bry = 112;
    const lf = fit(gone ? 'Only the Sun\'s smaller bulges' : 'Two bulges: toward the Moon and away', { maxLines: 2, max: 50, min: 40, k: 0.56 });
    const hTop = TOP_Y + 8, hBot = hTop + blockH(lf), legY = ey + bry + 50;
    return { label: gone ? 'Tides compared: without the Moon only the Sun raises smaller ocean bulges' : 'Tides: the Moon pulls two ocean bulges, one facing it and one on the far side',
      body: `${space(13)}${limb()}<ellipse class="${gone ? 'pv-bulge-ghost' : 'pv-bulge'}" cx="${ex}" cy="${ey}" rx="${brx}" ry="${bry}"/><ellipse class="${gone ? 'pv-bulge' : 'pv-bulge-ghost'}" cx="${ex}" cy="${ey}" rx="${brx - 30}" ry="${bry - 8}"/>
${earth(ex, ey, er)}${gone ? moon(mx, ey, 34, { gone: true }) : `<line class="pv-ref" x1="${ex + brx + 10}" y1="${ey}" x2="${mx - 44}" y2="${ey}"/>${moon(mx, ey, 34)}`}${arrow(XL, ey, ex - brx - 22, ey, 'pv-arrow pv-arrow-sun')}`
      + w(ttop(lf, XL, hTop, 'pv-h', { ol: true }), 'h')
      + foot('Not to scale', { top: hBot + 12 })
      /* the Sun is off to the left: its label under its arrow, inside the word zone and clear of the bulge */
      + w(t1('Sun', XL, ey + 54, 'pv-c-amber', { size: 38 }))
      /* a legend (how each case is drawn), not buttons: the case shown now is solid and bright, the other dashed */
      + w(legend('With the Moon', XL, legY, { dashed: gone, on: !gone, size: 40 }))
      + w(legend('Without the Moon', XL, legY + 52, { dashed: !gone, on: gone, size: 40 })) };
  },
  night_sky({ light = 'full' }, cap, look, comp, ctx = {}) {
    const lv = light === 'none' ? 0 : light === 'half' ? 1 : 2, v = LOOKS.night_sky(look);
    const sky = ['A moonless night sky full of stars', 'A night sky with a half-lit Moon', 'A night sky lit by a full Moon'][lv];
    if (comp === 'window') {   /* from indoors, as the at-home model is done; with no Moon, meteors flash past */
      const mx = 250, my = 400, mr = 72;
      return { label: sky + ', seen through a window' + (lv ? '' : ', with meteors'), body: windowView(lv, { mx, my, mr, meteors: !lv })
        + (lv ? '' : w(t1('No Moon', mx, my + mr + 52, 'pv-t1', { size: 36, anchor: 'middle' })) + w(t1('Meteors', 600, 600, 'pv-t1', { size: 36, anchor: 'end' }))) };
    }
    if (comp === 'moonlight') return { label: 'The Sun\'s light reaching the Moon, and the Moon sending it on down to a person on the ground',
      body: moonlightScene() + w(t1('Sun', MOONLIT.sx, MOONLIT.sy + 13, 'pv-on-sun', { size: 38, anchor: 'middle', ol: false })) + w(t1('Moon', MOONLIT.mx, MOONLIT.my + 120, 'pv-t1', { size: 36, anchor: 'middle' })) + w(t1('You', MOONLIT.px + 44, MOONLIT.py - 100, 'pv-t1', { size: 36 })) };
    if (comp === 'lookup') return { label: sky.replace('A night sky', 'A person on a hill looking up at a night sky'), body: lookupScene(lv) };
    if (comp === 'meteors') {
      const flip = v === 1, gx = flip ? 250 : 500;
      return { label: 'A dark, moonless sky with the Milky Way and meteors flashing across', body: meteorSky(flip)
        + w(t1('No Moon', gx, 510, 'pv-t1', { size: 36, anchor: 'middle' })) + w(t1('Meteors', flip ? 600 : XL, 580, 'pv-t1', { size: 40, anchor: flip ? 'end' : 'start' })) };
    }
    /* the landscape (hills, trees, the cabin) sits above the caption band; the lake under it is what the captions cover. The
     * vanishing Moon (a hook) is drawn big and close, and goes out early with a flash, so the opening frame reads at a glance. */
    const id = nid(), vanish = comp === 'vanish' && lv > 0, mx = vanish ? 392 : v === 1 ? 250 : 470, my = vanish ? (ctx.hook ? 404 : 372) : 380, mr = vanish ? 118 : 84, n = [260, 140, 50][lv];
    const label = sky + (vanish ? ', and the Moon disappearing' : '');
    const ground = v === 1 ? 'M0,722C110,700 260,728 420,710S620,682 720,700L720,810L0,810Z' : 'M0,750C140,710 290,740 430,722S620,698 720,712L720,810L0,810Z';
    const mo = lv === 2 ? `<circle cx="${mx}" cy="${my}" r="${mr * 2.8}" fill="url(#${id})"/>${moon(mx, my, mr, { night: false })}`
      : lv === 1 ? `<circle cx="${mx}" cy="${my}" r="${mr * 2}" fill="url(#${id})"/><circle class="pv-moon-dark" cx="${mx}" cy="${my}" r="${mr}"${OBJ('Moon')}/><path class="pv-moon" d="M${mx},${my - mr}A${mr},${mr} 0 0 0 ${mx},${my + mr}Z"/>`
      : `<circle class="pv-ghost" cx="${mx}" cy="${my}" r="${mr}"${OBJ('Moon\'s empty place')}/>`;
    const trees = v === 1 ? 'M520,740L566,570L612,738ZM600,736L640,630L680,734ZM40,730L76,610L112,728Z' : 'M40,756L90,570L140,756ZM120,750L166,610L212,748ZM196,744L224,670L252,742ZM560,730L610,550L660,728ZM636,726L672,630L708,724Z';
    const hx = v === 1 ? 250 : 330;
    /* the hook (R23): "THE MOON" big across the top, and as the Moon goes out a red line strikes it through (the line is drawn on
     * at that moment; under reduced motion it is left off, as the Moon is not seen to go) */
    const hk = vanish && ctx.hook ? hookHead([['The Moon']]) : null;
    const hookWords = hk ? w(hk.svg, 'h') + w(`<path class="pv-strike pv-strike-big" d="M${XL - 10},${r1(hk.base - hk.size * 0.36)}L${r1(XL + hk.width + 12)},${r1(hk.base - hk.size * 0.3)}"/>`, 'strike', '', VANISH_AT) : '';
    return { label: label + (hk ? ', under the words “The Moon” in big letters, struck through as it goes' : ''), body: `<defs><radialGradient id="${id}"><stop offset="0" class="pv-moonglow-a"/><stop offset="1" class="pv-moonglow-b"/></radialGradient></defs>
<rect class="pv-sky" width="${W}" height="${H}"/>${lv < 2 ? milkyWay(lv) : ''}${stars(n, 23 + lv + v * 5, { y1: 720, cls: 'pv-star-night' })}${vanish ? beat(mo, VANISH_AT, 'out') + beat(`<circle class="pv-flash" cx="${mx}" cy="${my}" r="${mr + 22}"/>`, VANISH_AT, 'flash') + beat(`<circle class="pv-ghost" cx="${mx}" cy="${my}" r="${mr}"${OBJ('Moon\'s empty place')}/>`, VANISH_AT + 0.06, 'in') : mo}
<path class="pv-hill-far" d="M0,690C120,660 260,682 380,668S600,632 720,658L720,810L0,810Z"/><path class="pv-ground" d="${ground}"/>
<path class="pv-tree" d="${trees}"/>
<g class="pv-house"${OBJ('cabin')}><path d="M${hx},740L${hx},676L${hx + 54},634L${hx + 108},676L${hx + 108},740Z"/><rect class="pv-window" x="${hx + 22}" y="688" width="24" height="24" rx="2"/><rect class="pv-window" x="${hx + 62}" y="688" width="24" height="24" rx="2"/></g>
${lv ? (vanish ? beat : (x) => x)(`<path class="pv-moonlit" opacity="${lv === 2 ? 0.32 : 0.16}" d="${ground}"/>`, VANISH_AT, 'out') : ''}${lake(29 + lv, { y: 806, lv: vanish ? 0 : lv, mx })}`
      + (lv ? '' : w(t1('No Moon', mx, my + mr + 52, 'pv-t1', { size: 36, anchor: 'middle' }))) + hookWords };
  },
  tilt({ degrees = 23.4, wobble = false }, cap, look, comp) {
    const d = clamp(numOf(degrees) ?? 0, 0, 90), rad = d * Math.PI / 180;
    if (comp === 'seasons') {
      /* the seasons come from the tilt: the axis points the same way all year, so in June the north leans toward the Sun and
       * in December away from it (seen from the side, not to scale) */
      /* both Earths, their axes and the Sun inside the safe area (left of the right 15%, with room for the camera's slow move) */
      const sx = 300, sy = 600, ox = 178, er = 52, ex = [sx - ox, sx + ox];
      const ax = (x, y, r) => `<g transform="rotate(${r1(d)} ${x} ${y})">${earth(x, y, r, { night: false })}<line class="pv-axis" x1="${x}" y1="${y - r - 34}" x2="${x}" y2="${y + r + 34}"/><circle class="pv-fill-red" cx="${x}" cy="${y - r - 34}" r="9"/></g>${nightShade(x, y, r).replace('x1="0" y1="0" x2="1" y2="0"', x < sx ? 'x1="1" y1="0" x2="0" y2="0"' : 'x1="0" y1="0" x2="1" y2="0"')}`;
      /* each label comes in with its own Earth (the same moment as that Earth's beat), never before it */
      const lab = (t, x, at) => w(ttop(fit(t, { w: 200, maxLines: 2, max: 36, min: 34, k: 0.53 }), x, sy + er + 56, 'pv-t1', { anchor: 'middle', ol: true }), '', '', at);
      return { label: `Earth on both sides of its orbit, its axis tilted ${show(degrees)} degrees the same way: northern summer when the north leans toward the Sun, northern winter when it leans away`,
        body: `${space(33, { sun: false })}<ellipse class="pv-orbit" cx="${sx}" cy="${sy}" rx="${ox}" ry="64"/><circle cx="${sx}" cy="${sy}" r="118" class="pv-sunhalo"/><circle class="pv-sun" cx="${sx}" cy="${sy}" r="50"${OBJ('Sun')}/>
${beat(ax(ex[0], sy, er), 0.08, 'in')}${beat(ax(ex[1], sy, er), 0.4, 'in')}`
          + w(t1(`${show(degrees)}°`, XL, TOP_Y + 52, 'pv-h pv-c-red', { size: 64 }), 'pop') + w(t1('tilt, all year', XL + 4, TOP_Y + 104, 'pv-t1', { size: 36 }))
          + lab('Northern summer', ex[0], 0.08) + lab('Northern winter', ex[1], 0.4)
          + foot('Not to scale', { top: TOP_Y + 128 }) };
    }
    if (comp === 'wander') {
      /* with the Moon the axis stays near its tilt; without it, the same tilt can wander much further over millions of years */
      const L = [168, 600], Rr = [430, 600], er = 72, A = 132;
      const side = (x, y, spread, anim) => `<path class="pv-fan" d="M${x},${y}L${r1(x + A * Math.sin((d - spread) * Math.PI / 180))},${r1(y - A * Math.cos((d - spread) * Math.PI / 180))}A${A},${A} 0 0 1 ${r1(x + A * Math.sin((d + spread) * Math.PI / 180))},${r1(y - A * Math.cos((d + spread) * Math.PI / 180))}Z"/>
<g transform="rotate(${r1(d)} ${x} ${y})"><g class="${anim}" style="transform-origin:${x}px ${y}px">${earth(x, y, er, { night: false })}<line class="pv-axis" x1="${x}" y1="${y - A}" x2="${x}" y2="${y + er + 30}"/><circle class="pv-fill-red" cx="${x}" cy="${y - A}" r="11"/></g></g>${nightShade(x, y, er)}`;
      return { label: 'Two Earths: with the Moon the tilt stays steady; without it the tilt can wander much further over millions of years (not to scale)',
        body: `${space(37)}${limb()}${side(...L, 3, 'pv-anim-steady')}${moon(280, 440, 22)}${side(...Rr, 28, 'pv-anim-swing')}${moon(552, 420, 20, { gone: true })}`
          + w(t1('With the Moon', L[0], 770, 'pv-t1', { size: 34, anchor: 'middle' })) + w(t1('Without', Rr[0], 770, 'pv-t1', { size: 34, anchor: 'middle' }))
          + foot('Not to scale', { top: TOP_Y + 8 }) };
    }
    const cx = 400, cy = 600, er = 136, R = 214;
    const tx = cx + R * Math.sin(rad), ty = cy - R * Math.cos(rad), pr = R * Math.sin(rad), A = R + 34;
    const vf = fit(`${show(degrees)}°`, { w: 300, maxLines: 1, max: 120, min: 60, k: 0.6 });
    /* the wobble ring sits beside the words, so they wrap short of it */
    const sw = wobble && pr > 4 ? cx - pr - XL - 20 : 400, sub = fit(wobble ? 'tilt, and wobbling' : 'tilt from upright', { w: sw, maxLines: 2, max: 36, min: 32, k: 0.52 });
    const subTop = TOP_Y + 6 + vf.size + 18;
    return { label: `Earth's spin axis tilted ${show(degrees)} degrees from upright${wobble ? ', wobbling' : ''}`, body: `${space(31)}${limb()}
<line class="pv-ref" x1="${cx}" y1="${cy - R - 50}" x2="${cx}" y2="${cy + R + 40}"/>
${wobble && pr > 4 ? `<ellipse class="pv-orbit pv-orbit-amber" cx="${cx}" cy="${r1(ty)}" rx="${r1(pr)}" ry="${r1(Math.max(10, pr * 0.24))}"/>` : ''}
<g transform="rotate(${r1(d)} ${cx} ${cy})"><g class="${wobble ? 'pv-anim-wobble' : ''}">${earth(cx, cy, er, { night: false })}
<ellipse class="pv-equator" cx="${cx}" cy="${cy}" rx="${er}" ry="28"/><line class="pv-axis" x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}"/><circle class="pv-fill-red" cx="${cx}" cy="${cy - R}" r="13"/></g></g>
${nightShade(cx, cy, er)}
${d > 0.5 ? `<path class="pv-arc" d="M${cx},${cy - A}A${A},${A} 0 0 1 ${r1(cx + A * Math.sin(rad))},${r1(cy - A * Math.cos(rad))}"/>` : ''}`
      + w(ttop(vf, XL, TOP_Y + 6, 'pv-h pv-c-red', { ol: true }), 'pop') + w(ttop(sub, XL, subTop, 'pv-t1', { ol: true }))
      + foot('Not to scale', { top: subTop + blockH(sub) + 18, wd: sw }) };
  },
  day_length({ hours = 24, label = '' }) {
    const h = numOf(hours), cx = CX, cy = 470, R = 170, max = Math.max(24, h ?? 24), id = nid();
    let ticks = ''; for (let i = 0; i < Math.round(max); i++) { const a = i / max * 2 * Math.PI, big = i % 6 === 0, r0 = R + 30, r2 = R + (big ? 56 : 44); ticks += `<line class="${big ? 'pv-tick-big' : 'pv-tick'}" x1="${r1(cx + r0 * Math.sin(a))}" y1="${r1(cy - r0 * Math.cos(a))}" x2="${r1(cx + r2 * Math.sin(a))}" y2="${r1(cy - r2 * Math.cos(a))}"/>`; }
    const fr = h == null ? 0 : clamp(h / max, 0, 1), a = fr * 2 * Math.PI, ex = cx + R * Math.sin(a), ey = cy - R * Math.cos(a);
    const arc = !fr ? '' : fr >= 0.999 ? `<circle class="pv-dial" cx="${cx}" cy="${cy}" r="${R}"/>` : `<path class="pv-dial" d="M${cx},${cy - R}A${R},${R} 0 ${fr > 0.5 ? 1 : 0} 1 ${r1(ex)},${r1(ey)}"/>`;
    const today = max > 24 ? (() => { const b = 24 / max * 2 * Math.PI; return `<line class="pv-today" x1="${r1(cx + (R - 30) * Math.sin(b))}" y1="${r1(cy - (R - 30) * Math.cos(b))}" x2="${r1(cx + (R + 30) * Math.sin(b))}" y2="${r1(cy - (R + 30) * Math.cos(b))}"/>`; })() : '';
    const vf = fit(show(hours), { w: 250, maxLines: 1, max: 150, min: 60, k: 0.6 });
    const lf = label ? fit(label, { maxLines: 1, max: 44, min: 32, k: 0.54 }) : null;
    return { label: `A day lasting ${show(hours)} hours${label ? ': ' + label : ''}`, body: `${stage()}<defs><radialGradient id="${id}" r="0.5"><stop offset="0.5" class="pv-qglow-a"/><stop offset="1" class="pv-qglow-b"/></radialGradient></defs>
<circle cx="${cx}" cy="${cy}" r="${R + 120}" fill="url(#${id})"/>${ticks}<circle class="pv-dial-track" cx="${cx}" cy="${cy}" r="${R}"/>${arc}${today}`
      + w(tlines(vf, cx, cy - 18, 'pv-h pv-c-red', { anchor: 'middle' }), 'pop') + w(t1('hours in a day', cx, cy + vf.size * 0.5 + 18, 'pv-t1', { size: 34, anchor: 'middle', ol: false }))
      + (lf ? w(ttop(lf, cx, cy + R + 62, 'pv-t1', { anchor: 'middle', ol: true })) : '')
      + w(t1(max > 24 ? 'White mark: today\'s 24 hours' : 'Full circle: today\'s 24 hours', cx, LOW_Y - 10, 'pv-t2', { anchor: 'middle' })) };
  },
  orbit_drift({ cmPerYear = 3.8 }, cap, look) {
    const vf = fit(`${show(cmPerYear)} cm`, { maxLines: 1, max: 150, min: 60, k: 0.6 }), subTop = TOP_Y + 6 + vf.size + 22;
    /* the figure, and what it means unless the scene's label already says it (then the figure alone adds to it) */
    const head = w(ttop(vf, XL, TOP_Y + 6, 'pv-h pv-c-red', { ol: true }), 'pop') + (/farther|further|away/i.test(cap) ? '' : w(t1('farther away every year', XL, subTop + 34, 'pv-t1', { size: 40 })));
    if (LOOKS.orbit_drift(look) === 1) {   /* take C: on a ruler, as the script asks you to find it */
      const R = rulerScene(cmPerYear);
      return { label: `A ruler with the first ${show(cmPerYear)} centimetres marked: how far the Moon moves away from Earth each year`,
        body: R.body + head + w(R.nums) };   /* the figure is the headline; the red mark on the ruler shows where it ends */
    }
    /* Earth, the Moon's old place and the Moon now, all inside the frame and the safe area */
    const ey = 664; let ticks = ''; for (let i = 0; i <= 10; i++) ticks += `<line class="pv-tick" x1="${350 + i * 12}" y1="${ey + 64}" x2="${350 + i * 12}" y2="${ey + (i % 5 ? 78 : 90)}"/>`;
    return { label: `The Moon moving away from Earth by about ${show(cmPerYear)} centimetres a year`, body: `${space(41)}
<line class="pv-ref" x1="230" y1="${ey}" x2="306" y2="${ey}"/>${earth(130, ey, 100)}${moon(350, ey, 44, { gone: true, obj: 'Moon\'s old place' })}${moon(470, ey, 44, { cls: 'pv-anim-drift' })}
${arrow(350, ey - 76, 560, ey - 76)}<line class="pv-tick" x1="350" y1="${ey + 64}" x2="470" y2="${ey + 64}"/>${ticks}` + head
      + foot('Not to scale: the yearly step is drawn far bigger', { top: subTop + 50 }) };
  },
  eclipse({ type = 'solar' }, cap, look, comp = 'space') {
    if (comp === 'home') {
      /* the at-home eclipse, from the side: the lamp behind you, your head's shadow thrown forward, and the ball lifted into it */
      const id = nid(), bx = 500, by = 524, sx = 330, sy = 540;
      return { label: 'At home, from the side: a lamp behind your head, your head\'s shadow thrown forward, and the ball lifted into the shadow, where it goes dark',
        body: `<defs><linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-wall-a"/><stop offset="1" class="pv-wall-b"/></linearGradient>
<radialGradient id="${id}g" cx="100" cy="${sy}" r="420" gradientUnits="userSpaceOnUse"><stop offset="0" class="pv-warm-a"/><stop offset="1" class="pv-warm-b"/></radialGradient>
<linearGradient id="${id}c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" class="pv-cone-a"/><stop offset="1" class="pv-cone-b"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#${id}w)"/><rect width="${W}" height="${H}" fill="url(#${id}g)"/>
<path d="M130,${sy - 20}L${W},260L${W},860L130,${sy + 30}Z" fill="url(#${id}c)"/><path class="pv-umbra-room" d="M${sx + 20},${sy - 60}L${W},${sy - 110}L${W},${sy + 130}L${sx + 20},${sy + 60}Z"/>
<path class="pv-sidetable" d="M28,${sy + 214}H172V${sy + 230}H28ZM44,${sy + 230}V${H}H58V${sy + 230}ZM142,${sy + 230}V${H}H156V${sy + 230}Z"/>
<g${OBJ('lamp')}><rect class="pv-metal" x="94" y="${sy}" width="12" height="204"/><ellipse class="pv-metal" cx="100" cy="${sy + 204}" rx="52" ry="12"/><path class="pv-shade" d="M50,${sy - 70}L150,${sy - 70}L170,${sy + 4}L30,${sy + 4}Z"/><circle class="pv-bulb" cx="100" cy="${sy + 14}" r="22"/></g>
<rect x="${sx - 66}" y="${sy - 66}" width="140" height="176" fill="none"${OBJ('your head')}/><path class="pv-head-side" d="M${sx - 70},${H}L${sx - 70},${sy + 230}C${sx - 70},${sy + 150} ${sx - 40},${sy + 110} ${sx - 10},${sy + 100}L${sx - 10},${sy + 60}C${sx - 60},${sy + 40} ${sx - 66},${sy - 60} ${sx},${sy - 66}C${sx + 60},${sy - 66} ${sx + 76},${sy - 10} ${sx + 60},${sy + 30}L${sx + 74},${sy + 52}L${sx + 54},${sy + 58}L${sx + 40},${sy + 90}L${sx + 40},${sy + 110}C${sx + 80},${sy + 130} ${sx + 110},${sy + 170} ${sx + 110},${sy + 230}L${sx + 110},${H}Z"/>
${beat(`<path class="pv-arm" d="M${sx + 80},${sy + 170}C${sx + 150},${sy + 150} ${bx - 60},${by + 90} ${bx - 24},${by + 34}"/><circle class="pv-ball-lit" cx="${bx}" cy="${by}" r="40"${OBJ('ball')}/>${beat(`<circle class="pv-ball-shadowed" cx="${bx}" cy="${by}" r="40"/>`, 0.4, 'appear')}`, 0.05, 'lift', ` data-o="${sx + 80} ${sy + 170}" data-deg="12"`)}`
          + w(t1('Lamp', XL, sy - 92, 'pv-t1', { size: 36 })) + w(t1('You', sx - 20, sy + 220, 'pv-t1', { size: 36, anchor: 'middle' }))
          + w(t1('Ball goes dark', XR, 452, 'pv-t1', { size: 36, anchor: 'end' }), 'pop', '', 0.45, true) };
    }
    const solar = type !== 'lunar', id = nid(), cl = nid(), sy = -20, sr = 340;
    const sun = `<defs><radialGradient id="${id}" cx="360" cy="${sy}" r="600" gradientUnits="userSpaceOnUse"><stop offset="0.55" class="pv-sunglow-a"/><stop offset="1" class="pv-sunglow-b"/></radialGradient>
<linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-sunwash-a"/><stop offset="1" class="pv-sunwash-b"/></linearGradient></defs>
<rect width="${W}" height="960" fill="url(#${id}w)"/><circle cx="360" cy="${sy}" r="600" fill="url(#${id})"/><circle class="pv-sun" cx="360" cy="${sy}" r="${sr}"/>`;
    const lab = (x, y, t) => w(t1(t, x, y, 'pv-t1', { size: 34, anchor: 'end' }));
    const body = solar
      ? `<path class="pv-penumbra" d="M318,446L402,446L500,566L220,566Z"/><path class="pv-umbra" d="M318,446L402,446L360,546Z"/>${moon(360, 446, 40, { light: 'top' })}
<clipPath id="${cl}"><circle cx="360" cy="652" r="122"/></clipPath>${earth(360, 652, 122, { light: 'top' })}<g clip-path="url(#${cl})"><ellipse class="pv-penumbra" cx="360" cy="540" rx="96" ry="26"/><ellipse class="pv-umbra" cx="360" cy="535" rx="22" ry="8"/></g>`
      : `<path class="pv-penumbra" d="M240,470L480,470L560,880L160,880Z"/><path class="pv-umbra" d="M240,470L480,470L420,880L300,880Z"/>${earth(360, 470, 120, { light: 'top' })}${moon(360, 690, 40, { red: true, night: false })}`;
    const words = solar ? lab(300, 458, 'Moon') + lab(222, 668, 'Earth') + w(t1('Shadow', 470, 556, 'pv-t2'))
      : lab(226, 484, 'Earth') + lab(304, 702, 'Moon') + w(t1('In Earth\'s shadow', CX, 776, 'pv-t2', { anchor: 'middle' }));
    return { label: solar ? 'Solar eclipse: the Moon passes between the Sun and Earth and its shadow falls on Earth' : 'Lunar eclipse: Earth passes between the Sun and the Moon, and the Moon turns red in Earth\'s shadow',
      body: `${space(53, { sun: false })}${sun}${body}` + w(t1('Sun', CX, sy + sr - 26, 'pv-on-sun', { size: 38, anchor: 'middle', ol: false })) + words + foot('Not to scale', { top: 352 }) };
  },
  timeline({ marks = [], at = 0 }, caption = '', look = 0, comp = 'rail') {
    const ms = (Array.isArray(marks) ? marks : []).slice(0, 5).map(m => typeof m === 'string' ? m : (m?.label ?? '')), n = ms.length, a = clamp(Math.round(numOf(at) ?? 0), 0, Math.max(0, n - 1));
    if (comp === 'lastlight' && n) {
      /* R22: the first moment drawn as what happens in it. The Moon goes out at once (no bang), but the light that had already
       * left it is still on its way: a beam to Earth with light running down it, which runs out from the Moon's end to Earth's.
       * The countdown strip and the moment's name stay on top, as in the 'moment' drawing. Not to scale, and no figure is drawn
       * that the scene's plan does not give. */
      const x0 = 96, x1 = 590, xs = ms.map((_, i) => n === 1 ? (x0 + x1) / 2 : x0 + i * (x1 - x0) / (n - 1)), y = TOP_Y + 24;
      let strip = `<line class="pv-track-line" x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>${a > 0 ? `<line class="pv-progress" x1="${x0}" y1="${y}" x2="${r1(xs[a])}" y2="${y}"/>` : ''}`;
      ms.forEach((_, i) => { strip += i === a ? `<circle class="pv-fill-red" cx="${r1(xs[i])}" cy="${y}" r="20"/>` : `<circle class="${i < a ? 'pv-fill-ink2' : 'pv-hollow'}" cx="${r1(xs[i])}" cy="${y}" r="11"/>`; });
      const hf = fit(ms[a], { w: 380, maxLines: 1, max: 80, min: 48, k: 0.53 }), top = y + 50;
      const mx = 500, my = 506, mr = 54, ex = 196, ey = 672, er = 96, L = Math.hypot(ex - mx, ey - my), dx = (ex - mx) / L, dy = (ey - my) / L;
      const r2 = (x) => Math.round(x * 100) / 100;   // the beats' moments to a hundredth (r1 would put two on one moment)
      const s0 = mr + 8, s1 = L - er - 6, P = (s, k) => `${r1(mx + dx * s - dy * k)},${r1(my + dy * s + dx * k)}`;
      let beam = '', run = '';
      for (let i = 0; i < 5; i++) {
        const a0 = s0 + (s1 - s0) * i / 5, a1 = s0 + (s1 - s0) * (i + 1) / 5 + (i < 4 ? 1 : 0), band = (k, cls) => `<path class="${cls}" d="M${P(a0, -k)}L${P(a1, -k)}L${P(a1, k)}L${P(a0, k)}Z"/>`;
        beam += beat(band(22, 'pv-beam') + band(6, 'pv-beam-core'), r2(0.42 + 0.08 * i), 'out');   // runs out while "keeps arriving" is said
      }
      for (let i = 0; i < 6; i++) { const sp = s0 + (s1 - s0) * (0.14 + 0.15 * i), [px, py] = P(sp, 0).split(',');
        run += beat(`<circle class="pv-packet" cx="${px}" cy="${py}" r="8"/>`, r2(0.1 + 0.08 * i), 'streak', ` data-dx="${r1(dx * 52)}" data-dy="${r1(dy * 52)}"`); }
      const mo = moon(mx, my, mr, { night: false });
      return { label: `Countdown, ${a + 1} of ${n}: ${ms[a]}. The Moon goes out, and the light already on its way keeps reaching Earth for a moment before the beam runs out. Not to scale`,
        body: `${space(61, { sun: false })}${strip}${earth(ex, ey, er)}${beat(`<circle class="pv-ghost pv-ghost-big" cx="${mx}" cy="${my}" r="${mr}"${OBJ('Moon\'s empty place')}/>`, 0.1, 'in')}${beam}${run}${beat(mo, 0.08, 'out')}${beat(`<circle class="pv-flash" cx="${mx}" cy="${my}" r="${mr + 20}"/>`, 0.08, 'flash')}`
          + w(ttop(hf, XL, top, 'pv-h', { ol: true }), 'h')
          + w(t1(`${a + 1} of ${n}`, XR, top + hf.size * 0.8, 'pv-t2', { size: 34, anchor: 'end' }))
          + w(t1('Earth', XL, ey - er - 40, 'pv-t1', { size: 36 })) + foot('Not to scale', { top: ey + 8, x: 360, wd: XR - 360 }) };
    }
    if (comp === 'moment' && n) {
      /* the countdown as a strip along the top, the moment you are at in big type, and a picture of what changes then (read from
       * the scene's label: no eclipses, smaller tides, darker nights...) */
      const x0 = 96, x1 = 590, xs = ms.map((_, i) => n === 1 ? (x0 + x1) / 2 : x0 + i * (x1 - x0) / (n - 1)), y = TOP_Y + 24;
      let strip = `<line class="pv-track-line" x1="${x0}" y1="${y}" x2="${x1}" y2="${y}"/>${a > 0 ? `<line class="pv-progress" x1="${x0}" y1="${y}" x2="${r1(xs[a])}" y2="${y}"/>` : ''}`;
      ms.forEach((_, i) => { strip += i === a ? `<circle class="pv-fill-red" cx="${r1(xs[i])}" cy="${y}" r="20"/>` : `<circle class="${i < a ? 'pv-fill-ink2' : 'pv-hollow'}" cx="${r1(xs[i])}" cy="${y}" r="11"/>`; });
      const hf = fit(ms[a], { w: 400, maxLines: 2, max: 92, min: 48, maxH: 190, k: 0.53 }), top = y + 50;
      const cap = String(caption).toLowerCase(), cx = 330, cy = Math.round(top + blockH(hf) + 190);
      const ill = /eclips/.test(cap) ? { d: `<circle class="pv-sunhalo" cx="${cx}" cy="${cy}" r="190"/><circle class="pv-sun" cx="${cx}" cy="${cy}" r="118"/><circle class="pv-eclmoon" cx="${cx + 10}" cy="${cy - 4}" r="114"/>`, what: 'an eclipse, struck out' }
        : /tide|wave|sea/.test(cap) ? { d: `<path class="pv-bulge" d="M${cx - 200},${cy + 40}C${cx - 120},${cy - 60} ${cx - 40},${cy - 60} ${cx + 20},${cy + 10}S${cx + 160},${cy + 80} ${cx + 220},${cy - 10}L${cx + 220},${cy + 140}L${cx - 200},${cy + 140}Z"/>`, what: 'a tide, struck out' }
        : /dark|night|star/.test(cap) ? { d: `${stars(60, 13, { x0: cx - 220, x1: cx + 220, y0: cy - 150, y1: cy + 150, cls: 'pv-star-night' })}<circle class="pv-ghost" cx="${cx}" cy="${cy}" r="110"/>`, what: 'an empty night sky' }
        : { d: `<circle class="pv-ghost" cx="${cx}" cy="${cy}" r="120"/>`, what: 'the Moon\'s empty place' };
      const strike = /eclips|tide|wave/.test(cap) ? beat(`<line class="pv-strike" x1="${cx - 170}" y1="${cy + 150}" x2="${cx + 170}" y2="${cy - 150}"/>`, 0.35, 'pop') : '';
      return { label: `Countdown, ${a + 1} of ${n}: ${ms[a]}, with ${ill.what}`, body: `${space(61 + a, { sun: false })}${strip}${ill.d}${strike}`
        + w(ttop(hf, XL, top, 'pv-h', { ol: true }), 'h')
        + w(t1(`${a + 1} of ${n}`, XR, top + hf.size * 0.8, 'pv-t2', { size: 34, anchor: 'end' })) };
    }
    const x = 116, tx = x + 70, y0 = TOP_Y + 50, y1 = LOW_Y - 56, ys = ms.map((_, i) => n === 1 ? (y0 + y1) / 2 : y0 + i * (y1 - y0) / (n - 1));
    let s = `<line class="pv-track-line" x1="${x}" y1="${y0 - 30}" x2="${x}" y2="${y1 + 30}"/>`, words = '';
    if (n > 1 && a > 0) s += `<line class="pv-progress" x1="${x}" y1="${r1(ys[0])}" x2="${x}" y2="${r1(ys[a])}"/>`;
    ms.forEach((m, i) => {
      const cur = i === a, f = fit(m, cur ? { w: XR - tx, maxLines: 2, max: 60, min: 36, maxH: 118, k: 0.53 } : { w: XR - tx, maxLines: 2, max: 38, min: 32, maxH: 84, k: 0.52 });
      s += cur ? `<circle class="pv-ring-red pv-anim-pulse" cx="${x}" cy="${r1(ys[i])}" r="44"/><circle class="pv-fill-red" cx="${x}" cy="${r1(ys[i])}" r="26"/>`
        : `<circle class="${i < a ? 'pv-fill-ink2' : 'pv-hollow'}" cx="${x}" cy="${r1(ys[i])}" r="15"/>`;
      words += w(tlines(f, tx, ys[i], cur ? 'pv-h' : 'pv-t2'), cur ? 'h' : '');
    });
    return { label: `Timeline: ${ms.join(', then ')}${n ? '. Now at: ' + ms[a] : ''}`, body: `${stage()}${s}` + words };
  },
  number({ value = '', unit = '', label = '' }) {
    /* a short unit (% or °) sits right after the number, as the captions write it */
    const v = show(value), u = String(unit ?? '').trim(), glued = /^(%|°)$/.test(u), big = glued ? v + u : v, cy = 480;
    /* A share of a whole ("1.2%" with the label "The Moon's mass, compared with Earth's") is drawn, not written out again: 100
     * squares are the whole and the red squares the share, so the picture adds to the caption instead of repeating it. */
    const pc = u === '%' ? numOf(value) : null, pm = String(label || '').match(/^(?:the\s+)?(.+?)['’]s\s+(.+?),?\s+compared\s+(?:with|to)\s+(?:the\s+)?(.+?)['’]s?$/i);
    if (pm && pc > 0 && pc <= 36) {
      const [, part, noun, whole] = pm, cap0 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
      const hf = fit(big, { maxLines: 1, max: 140, min: 80, k: 0.6 }), wf = fit(`100 squares: ${cap0(whole)}'s ${noun}`, { w: XR - XL, maxLines: 1, max: 36, min: 32, k: 0.53 });
      const c = 24, gap = 6, pitch = c + gap, x0 = XL, y0 = TOP_Y + 6 + hf.size + 20 + wf.size + 22, cells = [];
      for (let i = 0; i < 100; i++) cells.push(`<rect class="pv-cell" x="${x0 + (i % 10) * pitch}" y="${y0 + Math.floor(i / 10) * pitch}" width="${c}" height="${c}" rx="4"/>`);
      const px = x0 + 10 * pitch + 24, full = Math.floor(pc), rest = pc - full, red = [];
      for (let i = 0; i < full; i++) red.push(`<rect class="pv-fill-red" x="${px + (i % 6) * pitch}" y="${y0 + Math.floor(i / 6) * pitch}" width="${c}" height="${c}" rx="4"/>`);
      if (rest > 0.01) red.push(`<rect class="pv-fill-red" x="${px + (full % 6) * pitch}" y="${y0 + Math.floor(full / 6) * pitch}" width="${r1(Math.max(3, c * rest))}" height="${c}" rx="2"/>`);
      const rows = Math.ceil(pc / 6), pf = fit(`${cap0(part)}: ${v} squares`, { w: XR - px, maxLines: 2, max: 40, min: 34, k: 0.55 });
      return { label: `${v}${u}: ${label}. Drawn as 100 squares for ${whole}'s ${noun}, and ${v} red squares for ${part}'s`,
        body: `${stage()}<g${OBJ('squares')}>${cells.join('')}</g>${beat(`<g${OBJ(cap0(part) + '\'s squares')}>${red.join('')}</g>`, 0.25, 'pop')}`
          + w(ttop(hf, XL, TOP_Y + 6, 'pv-h pv-c-red', { ol: true }), 'pop') + w(ttop(wf, XL, TOP_Y + 6 + hf.size + 20, 'pv-t1', { ol: true }))
          + w(ttop(pf, px, y0 + rows * pitch + 14, 'pv-t1', { ol: true }), '', '', 0.25) };
    }
    let size = 260; while (size > 90 && big.length * 0.6 * size > XR - XL) size -= 10;
    const uf = u && !glued ? fit(u, { maxLines: 1, max: 72, min: 34, k: 0.56 }) : null, lf = label ? fit(label, { maxLines: 2, max: 44, min: 32, maxH: 100, k: 0.52 }) : null;
    const base = cy + size * 0.36;
    return { label: `${v}${glued ? u : ' ' + u}${label ? ': ' + label : ''}`, body: `${stage()}${rings(CX, cy, [236, 308])}`
      + w(`<text class="pv-h pv-c-red pv-ol" x="${CX}" y="${r1(base)}" font-size="${size}" text-anchor="middle" stroke-width="${r1(size * 0.035)}">${esc(big)}</text>`, 'pop')
      + (uf ? w(ttop(uf, CX, base + 26, 'pv-h', { anchor: 'middle' })) : '')
      + (lf ? w(ttop(lf, CX, Math.max(base + (uf ? uf.size + 60 : 40), LOW_Y - 10 - blockH(lf)), 'pv-t1', { anchor: 'middle' })) : '') };
  },
  compare({ left = {}, right = {} }, cap, look, comp = 'bars') {
    const L = left || {}, R = right || {};
    if (comp === 'score') {
      /* a score of verdicts: each row is a count in big figures, its verdict, and one stamp per myth. R21: the whole score is on the
       * picture from the first frame (the narration opens with it: "Score: two false, one partly true"), so a paused or
       * picked-up frame shows the scorecard, never a bare line; the rows only pop into place one after the other. */
      const rows = [L, R].map(x => { const lab = String(x.label ?? ''), v = verdictOf(lab), n = clamp(Math.round(numOf(x.value) ?? 0), 0, 6); return { lab, v, n, c: { true: 'green', false: 'red', partly: 'amber' }[v] || 'red' }; });
      const total = rows.reduce((a, r) => a + r.n, 0);
      let words = '';
      rows.forEach((r, i) => {
        const top = TOP_Y + 80 + i * 230, icon = (x, y) => r.v === 'false' ? `<circle class="pv-stamp pv-s-red" cx="${x}" cy="${y}" r="30"/><path class="pv-mark pv-s-red pv-mark-sm" d="M${x - 14},${y - 14}L${x + 14},${y + 14}M${x + 14},${y - 14}L${x - 14},${y + 14}"/>`
          : r.v === 'true' ? `<circle class="pv-stamp pv-s-green" cx="${x}" cy="${y}" r="30"/><path class="pv-mark pv-s-green pv-mark-sm" d="M${x - 15},${y}L${x - 4},${y + 13}L${x + 16},${y - 12}"/>`
          : `<circle class="pv-stamp pv-s-amber" cx="${x}" cy="${y}" r="30"/><path class="pv-half pv-f-amber" d="M${x},${y - 24}A24,24 0 0 0 ${x},${y + 24}Z"/>`;
        words += w(`${t1(String(r.n), XL, top + 112, `pv-h pv-c-${r.c}`, { size: 130 })}${t1(r.lab, XL + 124, top + 58, 'pv-h', { size: 52 })}${Array.from({ length: r.n }, (_, k) => icon(XL + 160 + k * 80, top + 112)).join('')}`, 'pop');
      });
      return { label: `The score: ${rows.map(r => `${r.n} ${r.lab.toLowerCase()}`).join(', ')}`, body: `${stage()}<line class="pv-ref" x1="${XL}" y1="${TOP_Y + 302}" x2="${XR}" y2="${TOP_Y + 302}"/>`
        + (total ? w(eyebrow(`${total} myths checked`, XL, TOP_Y + 26)) : '') + words };
    }
    /* two columns; when both values share a unit, bars on ONE scale grow up from 0 (a range spans its range) */
    const sc = compareScale(L.value, R.value), cw = 230, cols = [[XL + cw / 2, L, sc?.qa], [XR - cw / 2, R, sc?.qb]];
    let s = '', words = '', tall = 0;
    const blocks = cols.map(([cx, c]) => { const lf = fit(c.label ?? '', { w: cw, maxLines: 2, max: 40, min: 32, maxH: 84, k: 0.52 }), vf = fit(show(c.value), { w: cw, maxLines: 2, max: 76, min: 36, maxH: 120, k: 0.53 }); tall = Math.max(tall, blockH(lf) + 16 + blockH(vf)); return { cx, lf, vf }; });
    /* R21: the bars sit a little higher (just under the words above them), so the line saying they share one scale has room
     * under their base line: centred under both bars, in the picture's full-strength ink (it was small, grey and tight against
     * the base line) */
    const y0 = TOP_Y + 4, yb0 = Math.max(468, Math.round(y0 + tall + 44)), yb1 = yb0 + 176, BW = 120, pos = (n) => yb1 - (yb1 - yb0) * (n - sc.lo) / (sc.hi - sc.lo);
    const top = sc ? y0 : Math.round((TOP_Y + LOW_Y) / 2 - tall / 2);
    blocks.forEach(({ cx, lf, vf }) => { words += w(ttop(lf, cx, top, 'pv-t1', { anchor: 'middle' })) + w(ttop(vf, cx, top + blockH(lf) + 16, 'pv-h', { anchor: 'middle' }), 'pop'); });
    if (sc) cols.forEach(([cx, , q]) => { const a = sc.single ? pos(sc.lo) : pos(q.lo), b = Math.min(pos(q.hi), a - 8);
      s += `<rect class="pv-track" x="${cx - BW / 2}" y="${yb0}" width="${BW}" height="${yb1 - yb0}" rx="16"/><rect class="pv-fill-red pv-bar" x="${cx - BW / 2}" y="${r1(b)}" width="${BW}" height="${r1(a - b)}" rx="16"/><line class="pv-base" x1="${cx - BW / 2 - 20}" y1="${yb1}" x2="${cx + BW / 2 + 20}" y2="${yb1}"/>`; });
    const vy = top + Math.min(60, tall / 2);
    return { label: `Compared: ${L.label ?? ''} ${show(L.value)} and ${R.label ?? ''} ${show(R.value)}${sc ? '. Bars on one scale' : ''}`,
      body: `${stage()}${s}<circle class="pv-vs" cx="${CX}" cy="${r1(vy)}" r="34"/>` + w(t1('vs', CX, vy + 11, 'pv-t1', { anchor: 'middle', ol: false })) + words
        + (sc ? (() => { const nf = fit(`Both bars on one scale: ${show(sc.lo)} to ${show(sc.hi)}${sc.unitText ? ' ' + sc.unitText : ''}`, { w: XR - XL, maxLines: 2, max: 36, min: 34, k: 0.53 });
          return w(ttop(nf, CX, Math.min(yb1 + 46, LOW_Y - 8 - blockH(nf)), 'pv-t1', { anchor: 'middle', ol: true })); })() : '') };
  },
  claim_card({ text = '', source = '' }, cap, look, comp = 'card') {
    const src = typeof source === 'string' ? source : [source?.publisher, source?.title].filter(Boolean).join(': ');
    /* the source, at the foot of the words zone: an eyebrow and up to 2 lines */
    const srcBlock = () => { const sf = src ? fit(src, { w: 540, maxLines: 2, max: SMALL, min: SMALL - 4, k: 0.52 }) : null, h = sf ? blockH(sf) : SMALL, top = LOW_Y - 2 - h;
      return w(eyebrow('Source', XL, top - 14)) + w(sf ? ttop(sf, XL, top, 'pv-t1', { ol: true }) : t1('No source given', XL, top + 28, 'pv-c-amber')); };
    const range = parseClaimRange(text);
    if (comp === 'gauge' && range) {
      /* a dial of Earth's tilt, from upright (0°) round to lying on its side (90°): the range the claim gives is filled, and the
       * axis sweeps across it */
      const cx = 230, cy = 552, R = 218, pt = (deg, r = R) => [r1(cx + r * Math.sin(deg * Math.PI / 180)), r1(cy - r * Math.cos(deg * Math.PI / 180))];
      const [lo, hi] = [clamp(range.lo, 0, 90), clamp(range.hi, 0, 90)], mid = (lo + hi) / 2, [ax, ay] = pt(lo), [bx, by] = pt(hi);
      let ticks = ''; for (let a = 0; a <= 90; a += 15) { const [x1, y1] = pt(a, R + 6), [x2, y2] = pt(a, R + (a % 45 ? 22 : 34)); ticks += `<line class="pv-tick" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }
      const [lx, ly] = pt(hi, R + 30);
      /* R30: the low end's number sits at the end of its own tick, outside the dial, where the axis never sweeps (it sat beside the
       * axis's tip, under the eyebrow, and read as one crowded "POSSIBLE TILT 0°" label on the needle). The eyebrow is two short
       * lines at the right edge, where neither number is: above the dial's right side when the high end lies low (60° or more),
       * under it otherwise. On one line it is 330 wide: at the top it read as one "0° POSSIBLE TILT" row, and under the dial it
       * ran into the Earth. */
      const [l0x, l0y] = pt(lo, R + 44), loAnchor = lo < 12 ? 'middle' : 'end';
      const [e1, e2] = hi >= 60 && lo < 40 ? [330, 374] : [cy + 68, cy + 110];
      return { label: `A dial of Earth's tilt with the range from ${show(range.lo)} to ${show(range.hi)} degrees filled in${src ? '. Source: ' + src : ''}`,
        body: `${space(89, { sun: false })}<path class="pv-dial-track pv-thin-track" d="M${pt(0).join(',')}A${R},${R} 0 0 1 ${pt(90).join(',')}"/>${ticks}
${beat(`<path class="pv-wedge" d="M${cx},${cy}L${ax},${ay}A${R},${R} 0 0 1 ${bx},${by}Z"/>`, 0.12, 'in')}${earth(cx, cy, 70, { night: false })}
<g transform="rotate(${r1(mid)} ${cx} ${cy})">${beat(`<line class="pv-axis" x1="${cx}" y1="${cy - R + 20}" x2="${cx}" y2="${cy + 40}"/><circle class="pv-fill-red" cx="${cx}" cy="${cy - R + 20}" r="12"/>`, 0.2, 'sweep', ` data-o="${cx} ${cy}" data-deg="${r1((hi - lo) / 2)}"`)}</g>`
          + w(eyebrow('Possible', XR, e1, 'pv-eyebrow', 'end') + eyebrow('tilt', XR, e2, 'pv-eyebrow', 'end')) + w(t1(`${show(range.lo)}°`, loAnchor === 'end' ? l0x - 6 : l0x, l0y, 'pv-h pv-c-red', { size: 44, anchor: loAnchor }), 'pop')
          + w(t1(`${show(range.hi)}°`, Math.min(lx + 8, XR - 80), ly + 14, 'pv-h pv-c-red', { size: 44 }), 'pop') + srcBlock() };
    }
    if (comp === 'band' && range) {
      /* the tilt over a long time, wandering but staying inside a band that wide (where the band sits is not drawn: no scale) */
      const x0 = 96, x1 = 576, y0 = 300, y1 = 620, b0 = 400, b1 = 530, r = rng(43); let d = `M${x0},${(b0 + b1) / 2}`;
      for (let x = x0 + 18; x <= x1; x += 18) d += `L${x},${r1(b0 + 14 + r() * (b1 - b0 - 28))}`;
      /* R21: the whole line is drawn from the first frame (it used to be wiped on from nothing, so a paused or picked-up frame
       * showed empty axes); the band's edges are drawn so it reads as a band, and the line only settles in at the start */
      return { label: `A chart of the tilt over a long time, wandering inside a band ${show(range.lo)} to ${show(range.hi)} degrees wide${src ? '. Source: ' + src : ''}`,
        body: `${stage()}<rect class="pv-band" x="${x0}" y="${b0}" width="${x1 - x0}" height="${b1 - b0}"${OBJ('chart')}/><line class="pv-band-edge" x1="${x0}" y1="${b0}" x2="${x1}" y2="${b0}"/><line class="pv-band-edge" x1="${x0}" y1="${b1}" x2="${x1}" y2="${b1}"/>
<line class="pv-base" x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}"/><line class="pv-base" x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}"/>
${beat(`<path class="pv-tiltline" d="${d}"/>`, 0, 'in')}`
          + w(t1('Tilt', x0 + 16, y0, 'pv-t2', { size: 34 })) + w(t1(`${show(range.lo)}–${show(range.hi)}° wide`, x0 + 16, b0 - 30, 'pv-h pv-c-red', { size: 44 }), 'pop')
          + w(t1('Time', x1, y1 + 44, 'pv-t2', { size: 34, anchor: 'end' })) + srcBlock() };
    }
    const f = fit(text, { w: 520, maxLines: 7, max: 58, min: 32, maxH: LOW_Y - 170 - (TOP_Y + 110), k: 0.56, lh: 1.16 }), sf = src ? fit(src, { w: 520, maxLines: 2, max: SMALL, min: SMALL - 4, k: 0.52 }) : null;
    return { label: `Fact card: ${text}${src ? '. Source: ' + src : ''}`, body: `${stage()}<rect class="pv-card" x="36" y="${TOP_Y}" width="600" height="${LOW_Y - TOP_Y - 6}" rx="36"/>
<text class="pv-h pv-c-red pv-deco" x="72" y="${TOP_Y + 150}" font-size="180">“</text><line class="pv-ref" x1="84" y1="${LOW_Y - 150}" x2="596" y2="${LOW_Y - 150}"/>`
      + w(ttop(f, 84, TOP_Y + 110, 'pv-h'), 'h') + w(eyebrow('Source', 84, LOW_Y - 106))
      + w(sf ? ttop(sf, 84, LOW_Y - 94, 'pv-t1') : t1('No source given', 84, LOW_Y - 52, 'pv-c-amber', { ol: false })) };
  },
  myth({ myth: m = '', verdict = 'false' }, cap, look, comp = 'card') {
    const v = verdict === 'true' ? 'true' : verdict === 'partly' ? 'partly' : 'false', word = { true: 'TRUE', false: 'FALSE', partly: 'PARTLY TRUE' }[v], c = { true: 'green', false: 'red', partly: 'amber' }[v];
    /* R22: on a drawn myth the stamp is narrower and sits to the left, so it never covers a key thing drawn on the right (the
     * shore town's houses on the wave); on the plain card it keeps the full width */
    const drawn = comp !== 'card', id = nid(), cx = drawn ? 246 : 334, cy = drawn ? 676 : 662, hw = drawn ? 176 : 236, ir = drawn ? 48 : 58;
    const ix = cx - (drawn ? 108 : 150), icon = v === 'true' ? `<path class="pv-mark pv-s-${c}" d="M${ix - 30},${cy}L${ix - 8},${cy + 26}L${ix + 34},${cy - 24}"/>` : v === 'false' ? `<path class="pv-mark pv-s-${c}" d="M${ix - 26},${cy - 26}L${ix + 26},${cy + 26}M${ix + 26},${cy - 26}L${ix - 26},${cy + 26}"/>`
      : `<path class="pv-half pv-f-${c}" d="M${ix},${cy - 46}A46,46 0 0 0 ${ix},${cy + 46}Z"/><path class="pv-mark pv-s-${c}" d="M${ix - 30},${cy}L${ix + 30},${cy}"/>`;
    const wf = fit(word, { w: drawn ? 188 : 250, maxLines: 2, max: 84, min: 40, maxH: 140, k: 0.64 });
    /* the verdict stamp lands as the verdict is said (data-say), a cut on the beat */
    const stamp = w(`<g transform="rotate(-5 ${cx} ${cy})"><rect class="pv-seal pv-stamp pv-s-${c}" x="${cx - hw}" y="${cy - 96}" width="${hw * 2}" height="192" rx="28"/><rect class="pv-stamp pv-s-${c} pv-thin" x="${cx - hw + 14}" y="${cy - 82}" width="${hw * 2 - 28}" height="164" rx="20"/>
<circle class="pv-stamp pv-s-${c}" cx="${ix}" cy="${cy}" r="${ir}"/>${icon}${tlines(wf, cx + (drawn ? 60 : 70), cy, `pv-h pv-c-${c}`, { anchor: 'middle' })}</g>`, 'stamp', v === 'partly' ? 'partly' : v);
    const verdictWords = { true: 'True', false: 'False', partly: 'Partly true' }[v];
    if (drawn) {
      /* the myth drawn as a picture (the narration says it in words): a giant wave on a coast, Earth flung off its path, a tilt
       * swinging wildly; the verdict stamp lands on it. The wave is there from the first frame, still rising (a Short opens on
       * a full picture), over a moonlit-blue sea with a lit shore town and the Moon's empty place above it. */
      const ill = comp === 'wave' ? `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-sea2-a"/><stop offset="1" class="pv-sea2-b"/></linearGradient>
<radialGradient id="${id}h" cx="0.5" cy="1" r="0.75"><stop offset="0" class="pv-dusk-a"/><stop offset="1" class="pv-dusk-b"/></radialGradient></defs>
<rect width="${W}" height="${H}" class="pv-sky"/><rect width="${W}" height="560" fill="url(#${id}h)"/>${stars(90, 17, { y1: 520, cls: 'pv-star-night' })}
<circle class="pv-ghost pv-ghost-big" cx="512" cy="356" r="56"${OBJ('Moon\'s empty place')}/>
<rect y="556" width="${W}" height="${H - 556}" fill="url(#${id}s)"/><path class="pv-glint pv-glint-hi" d="M300,600H720V606H300ZM40,650H330V655H40ZM0,712H720V716H0Z"/>
<path class="pv-sand" d="M360,700C430,650 520,604 720,584L720,700Z"/>
<g class="pv-house"${OBJ('houses')}><path d="M440,628L440,588L475,562L510,588L510,628Z"/><path d="M522,620L522,590L549,570L576,590L576,620Z"/></g>
<g class="pv-window"><rect x="452" y="600" width="12" height="14"/><rect x="486" y="600" width="12" height="14"/><rect x="543" y="596" width="12" height="12"/></g>
${beat(`<g transform="translate(70 34) scale(.9)"${OBJ('wave')}><path class="pv-wavebig" d="M-20,720C40,640 70,420 210,330C300,272 400,300 430,360C400,340 340,336 316,372C296,404 330,440 372,436C330,500 250,560 200,720Z"/><path class="pv-foam pv-foam-big" d="M210,330C300,272 400,300 430,360C400,340 340,336 316,372"/><path class="pv-spray" d="M226,318C236,296 252,288 270,290M300,300C312,280 330,276 346,284M368,316C384,302 402,304 414,318"/></g>`, 0, 'surge', ' data-dy="80"')}`
        : comp === 'orbit' ? `${space(73, { sun: false })}<circle class="pv-sunhalo" cx="200" cy="470" r="170"/><circle class="pv-sun" cx="200" cy="470" r="66"${OBJ('Sun')}/><circle class="pv-orbit" cx="200" cy="470" r="250"/>
${earth(436, 384, 40)}<circle class="pv-ghost" cx="486" cy="330" r="13"/><path class="pv-flung" d="M466,360L560,290"${OBJ('path Earth is flung along')}/>${beat(`<path class="pv-strike" d="M506,262L562,318M562,262L506,318"${OBJ('cross')}/>`, 0.4, 'appear')}`
        /* R21: the axis and the fan it swings through stay at least 30 units under the "MYTH 3 OF 3" title at every point of the
         * swing (0 to 56 degrees) and of the camera's move (the red axis used to run up through the title) */
        : `${space(79)}${limb()}<path class="pv-fan" d="M330,460L${r1(330 + 180 * Math.sin(-0.09))},${r1(460 - 180 * Math.cos(-0.09))}A180,180 0 0 1 ${r1(330 + 180 * Math.sin(1.07))},${r1(460 - 180 * Math.cos(1.07))}Z"/>
<g transform="rotate(28 330 460)"><g class="pv-anim-swing" style="transform-origin:330px 460px">${earth(330, 460, 96, { night: false })}<line class="pv-axis" x1="330" y1="292" x2="330" y2="590"/><circle class="pv-fill-red" cx="330" cy="292" r="11"/></g></g>`;
      const what = { wave: 'a giant wave over a coast', orbit: 'Earth flung off its path round the Sun, crossed out', tilt: 'Earth\'s axis swinging wildly' }[comp] || '';
      /* "Myth 1 of 3" as the picture's own big title, in the label's place (sceneLabel() then shows no label), from the first frame */
      const t = mythTitle(cap);
      return { label: `${t ? t.words + ': ' : ''}Myth: ${m}. Drawn as ${what}. Verdict: ${verdictWords}`, body: `${ill}<defs><radialGradient id="${id}" r="0.5"><stop offset="0" class="pv-seal-${c}"/><stop offset="1" class="pv-mglow-b"/></radialGradient></defs><circle cx="${cx}" cy="${cy}" r="300" fill="url(#${id})"/>`
        + (t ? w(t.svg, 'h') : w(eyebrow('The myth', XL, TOP_Y + 26))) + stamp };
    }
    const f = fit('“' + m + '”', { maxLines: 3, max: 68, min: 40, maxH: 220, k: 0.53 });
    return { label: `Myth: ${m}. Verdict: ${verdictWords}`, body: `${stage()}<defs><radialGradient id="${id}" r="0.5"><stop offset="0" class="pv-seal-${c}"/><stop offset="1" class="pv-mglow-b"/></radialGradient></defs>
<text class="pv-quote pv-deco" x="20" y="${TOP_Y + 440}" font-size="620">“</text><circle cx="${cx}" cy="${cy}" r="330" fill="url(#${id})"/>`
      + w(eyebrow('The myth', XL, TOP_Y + 26)) + w(ttop(f, XL, TOP_Y + 50, 'pv-h'), 'h') + stamp };
  },
  at_home({ items = [], step }, caption = '', look = 0, comp = 'kit', ctx = {}) {
    const its = (Array.isArray(items) ? items : []).slice(0, 3).map(String), n = its.length, st0 = numOf(step), st = st0 != null && st0 >= 1 ? st0 : null;   /* step 0 = getting ready: no step badge */
    const badge = st != null && !/step/i.test(caption) ? w(pill('Step ' + show(step), XL, TOP_Y, { cls: 'pv-pill-red', tcls: 'pv-pill-red-t' })) : '';
    if (comp === 'phases') {
      /* seen from above: the lamp (the Sun) on the left, your head (Earth) in the middle, the ball (the Moon) held out as you turn.
       * The lamp always lights the ball's left half; what you see of it changes: the phases, shown one by one along the bottom. */
      const hx = 380, hy = 470, R = 166, spots = [[180, 'New'], [270, 'Half'], [0, 'Full'], [90, 'Half']].map(([a, name], i) => ({ x: r1(hx + R * Math.cos(a * Math.PI / 180)), y: r1(hy + R * Math.sin(a * Math.PI / 180)), name, i }));
      const ball = (x, y) => `<circle class="pv-ball-dark" cx="${x}" cy="${y}" r="30"${OBJ('ball')}/><path class="pv-ball-lit" d="M${x},${y - 30}A30,30 0 0 0 ${x},${y + 30}Z"/>`;
      const icon = (k, x, y, r = 26) => k === 0 ? `<circle class="pv-moon-dark pv-rimmed" cx="${x}" cy="${y}" r="${r}"/>` : k === 2 ? `<circle class="pv-moon pv-rimmed" cx="${x}" cy="${y}" r="${r}"/>`
        : `<circle class="pv-moon-dark pv-rimmed" cx="${x}" cy="${y}" r="${r}"/><path class="pv-moon" d="M${x},${y - r}A${r},${r} 0 0 ${k === 1 ? 1 : 0} ${x},${y + r}Z"/>`;
      const at = (i) => r1(0.14 + i * 0.19);
      return { label: 'Seen from above: a lamp, your head in the middle and the ball held out at four places round you, each lit on the lamp\'s side, with the phase you see from each place: new, half, full, half',
        body: `${topFloor()}<circle class="pv-lampglow" cx="92" cy="${hy}" r="330"/><g${OBJ('lamp')}><circle class="pv-shade" cx="92" cy="${hy}" r="50"/><circle class="pv-bulb" cx="92" cy="${hy}" r="22"/></g>
<circle class="pv-path-ring" cx="${hx}" cy="${hy}" r="${R}"/>${spots.map(p => ball(p.x, p.y)).join('')}${spots.map(p => beat(`<circle class="pv-ring-red" cx="${p.x}" cy="${p.y}" r="46"/>`, at(p.i), 'pop')).join('')}
<g${OBJ('your head')}><circle class="pv-headtop" cx="${hx}" cy="${hy}" r="56"/><path class="pv-headtop" d="M${hx + 50},${hy - 14}L${hx + 74},${hy}L${hx + 50},${hy + 14}Z"/></g>`
          + w(t1('Lamp', XL, hy - 80, 'pv-t1', { size: 36 })) + w(t1('You', hx, hy + 12, 'pv-t1', { size: 34, anchor: 'middle' }))
          + spots.map((p, k) => { const x = 116 + k * 136; return w(`${icon(k, x, 716)}${t1(p.name, x, 788, 'pv-t1', { size: 32, anchor: 'middle' })}`, 'pop', '', at(p.i)); }).join('') };
    }
    if (comp === 'hidden') {
      /* the ball is hidden: only the lamp (the Sun) and you (Earth), still going round it */
      const lx = 360, ly = 500, R = 220, ang = 205 * Math.PI / 180, hx = r1(lx + R * Math.cos(ang)), hy = r1(ly + R * Math.sin(ang));
      return { label: 'Seen from above: the lamp in the middle and your head going round it, with the ball hidden: no Moon',
        body: `${topFloor()}<circle class="pv-lampglow" cx="${lx}" cy="${ly}" r="380"/><circle class="pv-path-ring" cx="${lx}" cy="${ly}" r="${R}"/>
<g${OBJ('lamp')}><circle class="pv-shade" cx="${lx}" cy="${ly}" r="62"/><circle class="pv-bulb" cx="${lx}" cy="${ly}" r="26"/></g>
${beat(`<path class="pv-chev" d="M${lx + R - 16},${ly - 18}L${lx + R},${ly}L${lx + R + 16},${ly - 18}"/>`, 0, 'spin', ` data-o="${lx} ${ly}" data-deg="70"`)}
<circle class="pv-headtop" cx="${hx}" cy="${hy}" r="48"${OBJ('your head')}/><circle class="pv-ghost" cx="${r1(hx + 86)}" cy="${r1(hy - 64)}" r="28"${OBJ('ball\'s empty place')}/>`
          + w(t1('Lamp: the Sun', lx, ly + 112, 'pv-t1', { size: 34, anchor: 'middle' })) + w(t1('You: Earth', hx, hy + 92, 'pv-t1', { size: 34, anchor: 'middle' }))
          + w(t1('Ball hidden', r1(hx + 128), r1(hy - 72), 'pv-t1', { size: 34 }), 'pop') + badge };
    }
    const xs = [[], [334], [190, 470], [126, 334, 530]][n] || [], sc = [1, 1.2, 0.95, 0.74][n] || 1;
    /* the hook (R23): with a ball on the table, "BALL = MOON" big across the top (what the model is: the ball stands for the
     * Moon, as the example's scene 3 says). R25: the "You need" eyebrow is left off the hook: under the headline it read on from
     * it ("BALL = MOON / YOU NEED", backwards); the names under the ball and the lamp already say what is on the table */
    const hk = ctx.hook && st == null && its.some(x => /ball|orange|marble|grape/i.test(x)) ? hookHead([['Ball'], [' = Moon', true]], { max: 96 }) : null;
    let s = '', tags = ''; const alts = [];
    its.forEach((name, i) => {
      const cx = xs[i], it = item(name, cx); alts.push(it.alt);
      s += `<g transform="translate(${cx} ${TABLE}) scale(${sc}) translate(${-cx} ${-TABLE})">${it.d}</g>`;
      /* a name under each thing (a label, not a button) */
      const nm = String(name).trim(); tags += w(t1(nm.charAt(0).toUpperCase() + nm.slice(1, 18), cx, TABLE + 62, 'pv-t1', { size: 36, anchor: 'middle' }));
    });
    return { label: `At home: ${alts.join(', ')}${st != null ? '. Step ' + show(step) : ''}${hk ? ', under the words “Ball = Moon” in big letters' : ''}`, body: `${room()}${st != null ? `<text class="pv-bignum pv-deco" x="${XR}" y="${TABLE - 40}" font-size="520" text-anchor="end">${esc(show(step))}</text>` : ''}${s}`
      + (hk ? w(hk.svg, 'h') : '') + (st == null && n && !hk ? w(eyebrow('You need', XL, TOP_Y + 26)) : '') + tags + badge };
  },
  life({ kind = 'turtle' }, caption = '') {
    const k = ['turtle', 'coral', 'crab', 'moth'].includes(kind) ? kind : 'turtle', name = { turtle: 'Sea turtle hatchlings', coral: 'Coral', crab: 'Red crabs', moth: 'Moth' }[k];
    return { label: `Drawing: ${name}`, body: lifeScene(k) + (caption ? '' : w(pill(name, XL, TOP_Y, { cls: 'pv-pill pv-pill-glass' }))) };
  }
};

/** A myth's number as the picture's own big title ("MYTH 1 OF 3"), for a drawn myth whose label says "Myth 1 of 3": one line in
 *  the band where the scene label sits (below the top 10%, above the word zone), as large as fits left of the right 15%.
 *  {svg, words} or null. */
const MYTH_N = /^\s*myth\s*(\d+)(?:\s*(?:of|\/)\s*(\d+))?\s*$/i;
function mythTitle(cap) {
  const mm = MYTH_N.exec(String(cap || '')); if (!mm) return null;
  const a = `MYTH ${mm[1]}`, b = mm[2] ? ` OF ${mm[2]}` : '', size = Math.floor(clamp((XR - XL) / ((a.length + b.length) * 0.62), 56, 104)), y = r1(H * SAFE.top + 14 + size * 0.98);
  return { words: `Myth ${mm[1]}${mm[2] ? ' of ' + mm[2] : ''}`, svg: `<text class="pv-h pv-ol" x="${XL}" y="${y}" font-size="${size}" stroke-width="${r1(size * 0.07)}">${esc(a)}${b ? `<tspan class="pv-c-red">${esc(b)}</tspan>` : ''}</text>` };
}
/** True when a scene's picture draws its label itself (a drawn myth's "Myth 1 of 3"), so the page shows no label over it. */
function drawsOwnLabel(take, i) {
  const v = take?.scenes?.[i]?.visual; if (v?.kind !== 'myth' || !MYTH_N.test(String(v.caption || ''))) return false;
  return shotsOf(take)[i]?.way !== 'card';
}
/** A take's look: 0, 1 or 2 for takes A, B and C (other labels: from the id). */
export function lookOf(take) {
  const i = 'ABC'.indexOf(String(take?.label || '').trim().toUpperCase());
  if (i >= 0) return i;
  let h = 0; for (const ch of String(take?.id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 3;
}
/* ---------- which drawing each scene gets ----------
 * A scene's plan (kind, settings and label, fixed when the storyboard is made) can be drawn in more than one way. Within one
 * take each scene gets its own drawing: the first way that fits its plan and that no earlier scene of the take uses. The
 * choice reads only the plan and the take's look, never the scene's words, so changing the words never redraws a picture
 * (the final checks say so). A plan that only one way fits, used twice, is drawn the same way twice, and sameDrawing() says so. */
const verdictOf = (s) => /partly/i.test(s) ? 'partly' : /\bfalse\b/i.test(s) ? 'false' : /\btrue\b/i.test(s) ? 'true' : '';
function waysFor(kind, p = {}, caption = '', look = 0, ctx = {}) {
  const cap = String(caption || '').toLowerCase();
  switch (kind) {
    case 'night_sky': {
      const lv = p.light === 'none' ? 0 : p.light === 'half' ? 1 : 2, v = LOOKS.night_sky(look);
      if (v === 2) return [['moonlight', 'window', 'lookup'], ['window', 'lookup', 'moonlight'], ['lookup', 'window', 'moonlight']][[1, 2, 0][lv]];
      const vanish = lv > 0 && /disappear|vanish|gone/.test(cap) ? ['vanish'] : [];
      return [...vanish, ...(lv ? ['landscape', 'meteors'] : ['meteors', 'landscape'])];
    }
    case 'at_home': {
      const its = (Array.isArray(p.items) ? p.items : []).map(x => String(x).toLowerCase()), ball = its.some(x => /ball|orange|marble|grape/.test(x)), lamp = its.some(x => /lamp|bulb|torch|flashlight/.test(x)), st = numOf(p.step) || 0;
      if (lamp && !ball && /hide|hidden|gone|vanish|no moon/.test(cap)) return ['hidden', 'kit'];
      if (ball && lamp && (st >= 1 || /phase|turn/.test(cap))) return ['phases', 'kit'];
      return ['kit', 'phases'];
    }
    case 'eclipse': return p.type === 'lunar' && ctx.home ? ['home', 'space'] : ['space'];
    case 'tilt': return p.wobble ? ['wander', 'axis', 'seasons'] : /season/.test(cap) ? ['seasons', 'axis', 'wander'] : ['axis', 'seasons', 'wander'];
    case 'earth_moon': {
      const words = (cap + ' ' + String(p.label || '')).toLowerCase();
      if (p.moon === 'gone') return /sun|orbit|circl/.test(words) ? ['sunorbit', 'orbit', 'drift'] : ['orbit', 'sunorbit'];
      return /farther|further|drift|away|cm/.test(words) ? ['drift', 'orbit'] : ['orbit', 'drift'];
    }
    /* R22: a first moment the Moon goes in ("First second: no bang") is drawn as its last light still reaching Earth; a moment
     * the plan's label names a change of (eclipses, tides, dark nights) as that moment with its picture; the rest as a rail */
    case 'timeline': {
      const first = Math.round(numOf(p.at) ?? 0) === 0;
      if (first && /no bang|first second|last light|vanish|disappear|gone/.test(cap)) return ['lastlight', 'rail', 'moment'];
      return /eclips|tide|wave|sea|dark|night|star/.test(cap) ? ['moment', 'rail'] : ['rail', 'moment'];
    }
    case 'myth': { const m = String(p.myth || '').toLowerCase(); return [...(/wave|tide|flood/.test(m) ? ['wave'] : /orbit|flung|fly|fling/.test(m) ? ['orbit'] : /tilt|axis|wobble|season/.test(m) ? ['tilt'] : []), 'card']; }
    case 'claim_card': { const r = parseClaimRange(p.text); return [...(r ? [r.wide ? 'band' : 'gauge'] : []), 'card']; }
    case 'compare': return verdictOf(p.left?.label) && verdictOf(p.right?.label) ? ['score', 'bars'] : ['bars'];
    default: return [kind || 'none'];
  }
}
/** The drawing each scene of a take gets: [{kind, way, key}] in scene order. key: the drawing, as compared inside one take. */
export function shotsOf(take) {
  const scenes = take?.scenes || [], look = lookOf(take), ctx = { home: scenes.some(s => s?.visual?.kind === 'at_home') }, used = new Set();
  return scenes.map(sc => {
    const v = sc?.visual || {}, ways = waysFor(v.kind, v.params && typeof v.params === 'object' ? v.params : {}, v.caption, look, ctx);
    const way = ways.find(x => !used.has(v.kind + ':' + x)) || ways[0]; used.add(v.kind + ':' + way);
    return { kind: v.kind || '', way, key: v.kind + ':' + way };
  });
}
const NAMES = { night_sky: 'night-sky', at_home: 'at-home', earth_moon: 'Earth and Moon', claim_card: 'fact card', end_card: 'end card', orbit_drift: 'drifting-Moon', day_length: 'day-length' };
/** Scenes of one take drawn the same way as an earlier scene: [{i, j, what}] (j repeats i's drawing; what: "night-sky drawing"). */
export function sameDrawing(take) {
  const shots = shotsOf(take), first = new Map(), out = [];
  shots.forEach((s, j) => { if (!s.kind) return; if (first.has(s.key)) out.push({ i: first.get(s.key), j, what: `${NAMES[s.kind] || s.kind.replace(/_/g, ' ')} drawing` }); else first.set(s.key, j); });
  return out;
}
/** What a scene's picture looks like, as a key: two scenes with the same key show the same picture, in any take. */
export function pictureKey(take, scene) {
  const v = scene?.visual || {}, p = v.params && typeof v.params === 'object' ? v.params : {}, i = (take?.scenes || []).indexOf(scene);
  const way = i >= 0 ? shotsOf(take)[i].way : waysFor(v.kind, p, v.caption, lookOf(take))[0];
  return JSON.stringify([v.kind || '', way, Object.keys(p).sort().map(k => [k, p[k]]), LOOKS[v.kind] ? LOOKS[v.kind](lookOf(take)) : 0]);
}

/* ---------- words on the picture that only repeat the caption ---------- */
const toks = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').split(/[\s\-–—/]+/).map(x => x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}°%]+$/gu, '')).filter(Boolean);
/** True when words drawn on a picture (or its label) say what the caption already says: 4 or more words in a row the same, or
 *  all of a label of 3 words or more. A word or two (a name, a number, a verdict) adds to the caption and is fine. */
export function repeatsWords(onPicture, said) {
  const a = toks(onPicture), b = toks(captionText(said)); if (!a.length || !b.length) return false;
  let best = 0;
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) { let k = 0; while (i + k < a.length && j + k < b.length && a[i + k] === b[j + k]) k++; if (k > best) best = k; }
  return best >= 4 || (a.length >= 3 && best === a.length);
}
/** The label shown on a scene's picture: its plan's label, unless the scene's words already say it (then none). */
export function sceneLabel(take, i) {
  const sc = take?.scenes?.[i], cap = String(sc?.visual?.caption || '');
  return cap && !repeatsWords(cap, sc?.text) && !drawsOwnLabel(take, i) ? cap : '';
}
/** R23: whether scene i is the hook and its picture may draw its big headline (hookHead) in the label's band: scene 1, with no
 *  label of its own on it. The player and pictureSafety() both ask, so what is measured is what plays. */
export const hookOf = (take, i) => i === 0 && !!take?.scenes?.length && !sceneLabel(take, 0);

/** One scene picture in two layers: `bg` (the picture, which the camera moves) and `fg` (its words, which build on and stay
 *  inside the safe area). Both are 9:16 SVG strings drawn over each other. */
export function drawLayers(kind, params = {}, caption = '', { look = 0, way = '', hook = false } = {}) {
  const p = params && typeof params === 'object' ? params : {}; let d; WORDS_OUT = [];
  const lk = clamp(Number(look) || 0, 0, 2), wy = way || waysFor(kind, p, caption, lk)[0];
  try { d = DRAW[kind] ? DRAW[kind](p, String(caption || ''), lk, wy, { hook: !!hook }) : null; }
  catch (e) { WORDS_OUT = []; d = { label: 'Picture could not be drawn', body: '', err: String(e) }; w(t1('This picture could not be drawn', CX, 520, 'pv-t2', { size: 36, anchor: 'middle', ol: false })); }
  if (!d) { d = { label: 'No picture for this scene', body: '', unknown: true }; w(t1('No picture for this scene', CX, 500, 'pv-t1', { size: 40, anchor: 'middle', ol: false }) + t1('Unknown picture type: ' + kind, CX, 556, 'pv-t2', { anchor: 'middle', ol: false })); }
  const words = WORDS_OUT.join(''); WORDS_OUT = null;
  const gid = nid(), label = (caption ? caption + '. ' : '') + d.label;
  const bg = `<svg class="pv pv-bgl pv-k-${esc(kind)} pv-look-${lk} pv-way-${esc(wy)}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(label)}"${d.unknown ? ' data-unknown="1"' : ''} preserveAspectRatio="xMidYMid slice">
<defs><radialGradient id="${gid}" cx="50%" cy="40%" r="75%"><stop offset="0" class="pv-glow-a"/><stop offset="1" class="pv-glow-b"/></radialGradient>
<radialGradient id="${gid}v" cx="50%" cy="46%" r="72%"><stop offset="0.62" class="pv-vig-a"/><stop offset="1" class="pv-vig-b"/></radialGradient>
<linearGradient id="${gid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pv-grade-a"/><stop offset="1" class="pv-grade-b"/></linearGradient></defs>
<rect class="pv-bg" width="${W}" height="${H}"/><rect width="${W}" height="${H}" fill="url(#${gid})"/><g class="pv-cam">${d.body}</g><rect width="${W}" height="${H}" fill="url(#${gid}g)" pointer-events="none"/><rect width="${W}" height="${H}" fill="url(#${gid}v)" pointer-events="none"/></svg>`;
  const fg = `<svg class="pv pv-fgl pv-k-${esc(kind)}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice"><g class="pv-words">${words}</g></svg>`;
  return { bg, fg, words, label, unknown: !!d.unknown };
}
/** One scene picture as a single 9:16 SVG string: the picture with its words on top. */
export function drawVisual(kind, params = {}, caption = '', { pill: withPill = true, look = 0, way = '' } = {}) {
  const L = drawLayers(kind, params, caption, { look, way });
  return L.bg.replace(/<\/svg>$/, `<g class="pv-words">${L.words}</g>${caption && withPill ? pill(caption, XL, 140, { cls: 'pv-pill pv-pill-glass' }) : ''}</svg>`);
}

/* ---------- the safe area, measured: every word drawn on a picture ---------- */
let measureHost = null;
function host() {
  if (measureHost?.isConnected) return measureHost;
  measureHost = document.createElement('div'); measureHost.setAttribute('aria-hidden', 'true');
  measureHost.style.cssText = `position:fixed;left:${-W - 200}px;top:0;width:${W}px;height:${H}px;visibility:hidden;pointer-events:none;overflow:hidden;contain:strict`;
  document.body.append(measureHost); return measureHost;
}
/** Each block of words in a words layer, measured as the page draws it: [{text, top, bottom, left, right, size}] in frame units. */
function measureWords(fgSvg) {
  const box = host(); box.innerHTML = fgSvg.replace('<svg ', `<svg width="${W}" height="${H}" `);
  const svg = box.firstElementChild, out = [];
  for (const g of svg.querySelectorAll('.pv-w')) {
    if (!g.textContent.trim()) continue;            // a shape with no words (an empty number) is not words
    let bb; try { bb = g.getBBox(); } catch { continue; }
    const m = g.getCTM() || { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, pts = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const sizes = [...g.querySelectorAll('text')].map(t => { const c = t.getCTM() || m; return (Number(t.getAttribute('font-size')) || 16) * Math.sqrt(Math.abs(c.a * c.d - c.b * c.c)); });
    out.push({ text: g.textContent.replace(/\s+/g, ' ').trim(), left: Math.min(...pts.map(p => p[0])), right: Math.max(...pts.map(p => p[0])), top: Math.min(...pts.map(p => p[1])), bottom: Math.max(...pts.map(p => p[1])), size: sizes.length ? Math.min(...sizes) : 0 });
  }
  box.innerHTML = '';
  return out;
}
/* ---- key drawn objects, measured: where each one is drawn, with the beat it moves in and the scene's camera move ---- */
const apply = (m, [x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
const corners = (b) => [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]];
/** Points turned by `deg` (clockwise, as CSS turns them in a picture) round (ox, oy). */
const turn = (deg, ox, oy) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return ([x, y]) => [ox + (x - ox) * c - (y - oy) * s, oy + (x - ox) * s + (y - oy) * c]; };
/** Each key drawn object in a picture layer, measured as the page draws it: its corners where it is drawn and where the beat it
 *  moves in takes it (a drift, a spin, a lift or a sweep; a beat that only fades or pops in ends where it is drawn).
 *  [{name, pts: [[x, y]...]}] in frame units, before the camera move. */
function measureObjects(bgSvg) {
  const box = host(); box.innerHTML = bgSvg.replace('<svg ', `<svg width="${W}" height="${H}" `);
  const svg = box.firstElementChild, out = [];
  /* how each moving group can move its contents, in the group's own units: the beat it plays once, or a slow loop */
  const moves = (el) => {
    const num = (k, d) => { const x = Number(el.dataset[k]); return el.dataset[k] != null && Number.isFinite(x) ? x : d; };
    const origin = (d) => {
      let [ox, oy] = (el.dataset.o || el.style.transformOrigin || '').split(' ').map(parseFloat);
      if (!Number.isFinite(ox) || !Number.isFinite(oy)) { if (d) return d; const bx = el.getBBox(); [ox, oy] = [bx.x + bx.width / 2, bx.y + bx.height / 2]; }
      return [ox, oy];
    };
    const c = el.classList, f = [];
    if (c.contains('pv-b')) {
      const fx = el.dataset.fx;
      if (fx === 'drift') f.push(([x, y]) => [x + num('dx', 40), y]);
      else if (fx === 'surge') f.push(([x, y]) => [x, y + num('dy', 80)]);   // seen from the first frame, starting lower
      else if (fx === 'spin' || fx === 'lift') f.push(turn(num('deg', fx === 'lift' ? 12 : 10), ...origin()));
      else if (fx === 'sweep') f.push(turn(num('deg', 20), ...origin()), turn(-num('deg', 20), ...origin()));
    }
    if (c.contains('pv-anim-drift')) f.push(([x, y]) => [x + 24, y]);
    if (c.contains('pv-anim-float')) f.push(([x, y]) => [x, y - 6], ([x, y]) => [x, y + 6]);
    for (const [k, deg, d] of [['pv-anim-wobble', 5, [400, 600]], ['pv-anim-swing', 28, null], ['pv-anim-steady', 3, null]])
      if (c.contains(k)) f.push(turn(deg, ...origin(d)), turn(-deg, ...origin(d)));
    return f;
  };
  for (const n of svg.querySelectorAll('[data-obj]')) {
    let bb; try { bb = n.getBBox(); } catch { continue; } if (!bb || (!bb.width && !bb.height)) continue;
    const m = n.getCTM(); if (!m) continue;
    const pts = corners(bb).map(p => apply(m, p));
    for (let el = n; el && el !== svg; el = el.parentElement) {
      if (!(el instanceof SVGGraphicsElement)) continue;
      const f = moves(el); if (!f.length) continue;
      const em = el.getCTM(), inv = em?.inverse?.(); if (!em || !inv) continue;
      const local = corners(bb).map(p => apply(inv.multiply(m), p));
      for (const g of f) pts.push(...local.map(p => apply(em, g(p))));
    }
    out.push({ name: n.dataset.obj, pts });
  }
  box.innerHTML = '';
  return out;
}
/** How many lines the scene label needs at its size (css/player.css .pl-chip: 4.8% of the width, at most 80% wide). */
function labelLines(text) {
  if (!text || typeof document === 'undefined') return 0;
  const c = (labelLines.cv ||= document.createElement('canvas').getContext('2d')); if (!c) return 1;
  const size = W * WORDS.label; c.font = `700 ${size}px ${getComputedStyle(document.documentElement).getPropertyValue('--display') || 'sans-serif'}`;
  const room = W * 0.8 - size * 2.55; let n = 1, cur = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) { const t = cur ? cur + ' ' + word : word; if (c.measureText(t).width > room && cur) { n++; cur = word; } else cur = t; }
  return n;
}
const SAFE_CACHE = new Map();
const list2 = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
/** Every word and every key drawn object on every picture of a take, measured in this page.
 *  - Words: inside the safe area (not in the top 10%, the bottom 20% or the right 15%), clear of the captions, at least 32 units.
 *  - Key drawn objects (data-obj: the Earth, the Moon, the Sun, the ball, the lamp...): inside the frame and the same safe area,
 *    measured where they are drawn, where the beat they move in takes them, and through the scene's slow camera move.
 *  - Each scene label fits its 2 lines.
 *  [{index, sceneId, problems: [{text, message, object?}], objects: [names]}] or null where there is no page to measure in. */
export function pictureSafety(take) {
  if (!take || typeof document === 'undefined' || !document.body) return null;
  const look = lookOf(take), key = JSON.stringify([take.id, take.version, look, (take.scenes || []).map(s => [s.id, s.visual, s.text])]);
  if (SAFE_CACHE.has(key)) return SAFE_CACHE.get(key);
  const shots = shotsOf(take);
  const out = (take.scenes || []).map((sc, i) => {
    const problems = [], L = drawLayers(sc.visual?.kind, sc.visual?.params, sc.visual?.caption, { look, way: shots[i].way, hook: hookOf(take, i) }), q = (t) => `“${t.length > 40 ? t.slice(0, 38) + '…' : t}”`;
    for (const b of measureWords(L.fg)) {
      if (repeatsWords(b.text, sc.text)) problems.push({ text: b.text, message: `the words ${q(b.text)} on the picture only repeat what the caption says` });
      const where = [b.top < H * SAFE.top - 0.5 && 'the top 10%', b.bottom > H * (1 - SAFE.bottom) + 0.5 && 'the bottom 20%', b.right > W * (1 - SAFE.right) + 0.5 && 'the right 15%'].filter(Boolean);
      if (where.length) problems.push({ text: b.text, message: `the words ${q(b.text)} reach into ${where.join(' and ')}, where the apps put their buttons` });
      else if (b.bottom > LOW_Y + 8) problems.push({ text: b.text, message: `the words ${q(b.text)} sit where the captions go` });
      /* R24: words at the very left edge (the outer 5%), where a phone's rounded corner and the app's own margin can cut them
       * (the tides picture's "Sun" sat 10 units from the edge and nothing said so) */
      if (b.left < W * SAFE.left - 0.5) problems.push({ text: b.text, message: `the words ${q(b.text)} sit at the very left edge of the frame (the outer 5%), where a phone can cut them` });
      if (b.size && b.size < MIN_T - 0.5) problems.push({ text: b.text, message: `the words ${q(b.text)} are ${Math.round(b.size)} units tall, under the 32 that read on a phone` });
    }
    if (labelLines(sceneLabel(take, i)) > 2) problems.push({ text: sc.visual.caption, message: `the scene label ${q(sc.visual.caption)} needs more than 2 lines, so it is cut short` });
    /* the drawn objects, through the camera move: at its start, half way and at its end */
    const [c0, c1] = cameraOf(take, i), cams = [c0, c0.map((v, k) => (v + c1[k]) / 2), c1], byName = new Map();
    for (const o of measureObjects(L.bg)) { const all = cams.flatMap(c => o.pts.map(p => camPoint(c, p))); byName.set(o.name, [...(byName.get(o.name) || []), ...all]); }
    for (const [name, pts] of byName) {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
      const where = [t < H * SAFE.top - 0.5 && 'the top 10%', b > H * (1 - SAFE.bottom) + 0.5 && 'the bottom 20%', r > W * (1 - SAFE.right) + 0.5 && 'the right 15%'].filter(Boolean);
      const off = [l < -0.5 && 'left', r > W + 0.5 && 'right', t < -0.5 && 'top', b > H + 0.5 && 'bottom'].filter(Boolean);
      const what = `the drawn ${name}`, many = /[^s']s$/.test(name);
      if (off.length) problems.push({ text: name, object: true, message: `${what} ${many ? 'are' : 'is'} cut off by the ${list2(off)} edge of the frame` });
      if (where.length) problems.push({ text: name, object: true, message: `${what} ${many ? 'reach' : 'reaches'} into ${where.join(' and ')}, where the apps put their buttons` });
      /* the caption band (62% to 80% down): a thing drawn there is hidden behind the captions while they show */
      else if (b > CAP_TOP + 0.5 && t < CAP_BOT) problems.push({ text: name, object: true, caption: true, message: `${what} ${many ? 'reach' : 'reaches'} into the caption band (62% to 80% down the frame), so the captions would cover ${many ? 'them' : 'it'}` });
    }
    return { index: i, sceneId: sc.id, problems, objects: [...byName.keys()] };
  });
  SAFE_CACHE.set(key, out); if (SAFE_CACHE.size > 24) SAFE_CACHE.delete(SAFE_CACHE.keys().next().value);
  return out;
}

/* ---------- the cover (9:16) ---------- */
function motifSvg(motif, hue, cx, cy, id, accHue = (hue + 30) % 360) {
  const m = String(motif || 'moon').toLowerCase(), lite = `hsl(${hue} 30% 88%)`, mid = `hsl(${hue} 25% 62%)`, dk = `hsl(${hue} 45% 10%)`, acc = `hsl(${accHue} 95% 62%)`;
  const shade = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}hi)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}sh)"/>`;
  const mn = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.5}" fill="url(#${id}gl)"/><circle cx="${x}" cy="${y}" r="${r}" fill="${lite}"/><ellipse cx="${x - r * 0.2}" cy="${y - r * 0.2}" rx="${r * 0.34}" ry="${r * 0.24}" fill="${mid}" opacity=".5"/><circle cx="${x + r * 0.3}" cy="${y + r * 0.2}" r="${r * 0.16}" fill="${mid}" opacity=".55"/><circle cx="${x - r * 0.25}" cy="${y + r * 0.45}" r="${r * 0.1}" fill="${mid}" opacity=".55"/>${shade(x, y, r)}`;
  const ea = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.18}" fill="url(#${id}at)"/><circle cx="${x}" cy="${y}" r="${r}" fill="hsl(210 70% 48%)"/><g transform="translate(${x} ${y}) scale(${r / 100})" fill="hsl(130 40% 44%)">${LAND.map(d => `<path d="${d}"/>`).join('')}</g>${shade(x, y, r)}`;
  if (/gone|missing|empty|vanish/.test(m)) return `<circle cx="${cx + 60}" cy="${cy - 40}" r="200" fill="none" stroke="${lite}" stroke-width="10" stroke-dasharray="26 22" opacity=".9"/>${ea(cx - 120, cy + 150, 120)}`;
  if (/eclipse/.test(m)) return `<circle cx="${cx}" cy="${cy}" r="250" fill="${acc}" opacity=".25"/><circle cx="${cx}" cy="${cy}" r="214" fill="${acc}"/><circle cx="${cx + 14}" cy="${cy}" r="206" fill="${dk}"/>`;
  if (/tide|wave|ocean|sea/.test(m)) return `<ellipse cx="${cx - 30}" cy="${cy + 20}" rx="250" ry="180" fill="hsl(205 75% 55%)" opacity=".6"/>${ea(cx - 30, cy + 20, 160)}${mn(cx + 200, cy - 210, 60)}`;
  if (/earth|planet/.test(m)) return `${ea(cx - 30, cy + 40, 220)}${mn(cx + 200, cy - 210, 64)}`;
  if (/question|\?/.test(m)) return `${mn(cx, cy, 190)}<text x="${cx}" y="${cy + 120}" font-size="360" text-anchor="middle" fill="${acc}" style="font-family:var(--display,'Bricolage Grotesque',sans-serif);font-weight:800">?</text>`;
  if (/myth|check|false|true/.test(m)) return `${mn(cx - 20, cy - 20, 200)}<circle cx="${cx + 140}" cy="${cy + 150}" r="96" fill="${dk}" stroke="${acc}" stroke-width="14"/><path d="M${cx + 100},${cy + 110}L${cx + 180},${cy + 190}M${cx + 180},${cy + 110}L${cx + 100},${cy + 190}" stroke="${acc}" stroke-width="18" stroke-linecap="round"/>`;
  if (/time|clock|countdown/.test(m)) return `<circle cx="${cx}" cy="${cy}" r="220" fill="${dk}" stroke="${lite}" stroke-width="14"/>${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<line x1="${r1(cx + Math.sin(a) * 180)}" y1="${r1(cy - Math.cos(a) * 180)}" x2="${r1(cx + Math.sin(a) * 200)}" y2="${r1(cy - Math.cos(a) * 200)}" stroke="${lite}" stroke-width="8"/>`; }).join('')}<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - 150}" stroke="${acc}" stroke-width="16" stroke-linecap="round"/><line x1="${cx}" y1="${cy}" x2="${cx + 100}" y2="${cy + 40}" stroke="${lite}" stroke-width="14" stroke-linecap="round"/>`;
  if (/star|night|sky/.test(m)) { const r = rng(5); let s = ''; for (let i = 0; i < 46; i++) s += `<circle cx="${r1(cx - 300 + r() * 600)}" cy="${r1(cy - 300 + r() * 600)}" r="${r1(1.5 + r() * 4)}" fill="${lite}" opacity="${r1(0.4 + r() * 0.6)}"/>`; return s + mn(cx + 20, cy, 180); }
  if (/home|lamp|ball|torch|model/.test(m)) return `<circle cx="${cx - 120}" cy="${cy - 120}" r="260" fill="url(#${id}gl)"/><path d="M${cx - 170},${cy - 110}L${cx - 250},${cy + 150}L${cx + 10},${cy + 150}L${cx - 70},${cy - 110}Z" fill="${acc}" opacity=".22"/>
<rect x="${cx - 126}" y="${cy - 110}" width="12" height="270" fill="${mid}"/><path d="M${cx - 190},${cy - 200}L${cx - 50},${cy - 200}L${cx - 20},${cy - 100}L${cx - 220},${cy - 100}Z" fill="${acc}"/><ellipse cx="${cx - 120}" cy="${cy - 98}" rx="64" ry="14" fill="hsl(${hue} 100% 92%)"/><ellipse cx="${cx - 120}" cy="${cy + 160}" rx="80" ry="16" fill="${mid}"/>
<ellipse cx="${cx + 150}" cy="${cy + 172}" rx="130" ry="18" fill="#000" opacity=".35"/><circle cx="${cx + 150}" cy="${cy + 40}" r="130" fill="${lite}"/>${shade(cx + 150, cy + 40, 130)}`;
  if (/tilt|axis/.test(m)) return `<g transform="rotate(23.4 ${cx} ${cy})">${ea(cx, cy, 200)}<line x1="${cx}" y1="${cy - 290}" x2="${cx}" y2="${cy + 290}" stroke="${acc}" stroke-width="12" stroke-linecap="round"/></g>`;
  return `<circle cx="${cx}" cy="${cy}" r="270" fill="${acc}" opacity=".12"/>${mn(cx, cy, 220)}`;
}
/** Cover words, big: the words are split into up to 3 lines (a long hyphenated word may break after its hyphen) and every
 *  line gets its own size to fill the width, so the words stay readable on a phone's grid of covers. */
export function thumbLines(text, { w = 608, maxH = 470, max = 190, k = 0.54 } = {}) {
  const toks = String(text || '').split(/\s+/).filter(Boolean).flatMap(x => x.length > 8 && x.includes('-') ? x.replace(/-/g, '-\u0000').split('\u0000').map((p, i, a) => i < a.length - 1 ? p + '\u0001' : p) : [x]);
  const join = (a) => a.join(' ').replace(/\u0001 /g, '').replace(/\u0001/g, '');
  let best = null;
  const tryParts = (parts) => {
    let lines = parts.map(p => { const t = join(p); return { text: t, size: Math.min(max, w / (Math.max(1, t.length) * k)) }; });
    const h = lines.reduce((n, l) => n + l.size * 0.98, 0), sc = h > maxH ? maxH / h : 1; lines = lines.map(l => ({ ...l, size: Math.floor(l.size * sc) }));
    const score = Math.min(...lines.map(l => l.size)) - (lines.length - 1) * 4;
    if (!best || score > best.score) best = { score, lines };
  };
  const n = toks.length; if (!n) return { lines: [], h: 0 };
  tryParts([toks]);
  for (let i = 1; i < n; i++) { tryParts([toks.slice(0, i), toks.slice(i)]); for (let j = i + 1; j < n; j++) tryParts([toks.slice(0, i), toks.slice(i, j), toks.slice(j)]); }
  let y = 0; const lines = best.lines.map((l, i) => { y += l.size * (i ? 0.98 : 0.8); return { ...l, y }; });
  return { lines, h: y + best.lines[best.lines.length - 1].size * 0.2 };
}
/** The take's 9:16 cover, drawn from take.thumbnail {text, motif, hue} (the data field keeps its old name). Big words on top,
 *  the picture below. Tubeline's own style: no platform logo, nothing that looks like a play button. */
export function thumbnailSvg(take = {}) {
  const th = take.thumbnail || {}, hue = clamp(Math.round(numOf(th.hue) ?? 0), 0, 360), id = nid();
  /* a lamp-lit cover (a ball and a lamp at home): the hue is the lamp's warm light, and the room around it is that light's deep
   * opposite (a warm hue on its own made a muddy olive-brown room with a lime lamp, R20). Every other cover: the hue is the room. */
  const lamp = /home|lamp|ball|torch|model/.test(String(th.motif || '').toLowerCase());
  const bg = lamp ? (hue + 220) % 360 : hue, accH = lamp ? hue : (hue + 30) % 360;
  const text = (th.text || String(take.title || '').split(/\s+/).slice(0, 4).join(' ') || 'No cover text').trim();
  const tl = thumbLines(text), y0 = 214;
  /* R23: a critic found the covers "bold type over clip-art planets". The picture is now a close-up: drawn about a third bigger
   * and low in the frame, so it runs off the bottom edge like a photo cropped tight, under a field of stars (space covers) and a
   * strong light behind it. The words carry a soft shadow, and the last line of two or more sits on a red bar, the way a
   * creator marks the turn of a cover ("Now what?"). Still Tubeline's own look: no platform logo, nothing like a play button. */
  const mcy = Math.max(900, Math.round(y0 + tl.h + 330)), zoom = 1.3;
  /* the picture never contradicts the words: cover text that says the Moon is gone ("No Moon. Now what?") gets the Moon's empty
   * place (a dashed outline) beside the Earth, never a bright Moon */
  const motif = MOON_GONE.test(text) && /^(|moon|earth.*|planet|tides?|night.*|sky|stars?)$/i.test(String(th.motif || '').trim()) ? 'gone' : th.motif;
  const r = rng(7 + hue), starsSvg = lamp ? '' : Array.from({ length: 70 }, () => `<circle cx="${r1(r() * W)}" cy="${r1(r() * H * 0.78)}" r="${r1(0.8 + r() * r() * 3.2)}" fill="#fff" opacity="${r1(0.18 + r() * 0.5)}"/>`).join('');
  /* the red bar under the last line: as wide as the line is drawn (measured with the cover's font where the page can, else from
   * the same letter width the line was sized with) */
  const last = tl.lines.length > 1 ? tl.lines[tl.lines.length - 1] : null, lineW = (l) => coverTextWidth(l.text, l.size);
  const bar = last ? (() => { const pad = last.size * 0.16, wd = Math.min(W - XL - 24, lineW(last) + pad * 2), top = y0 + last.y - last.size * 0.86, h = last.size * 1.06;
    return `<rect x="${r1(XL - pad)}" y="${r1(top)}" width="${r1(wd)}" height="${r1(h)}" rx="${r1(last.size * 0.14)}" fill="#D9002B"/>`; })() : '';
  const line = (l) => { const onBar = l === last; return `<text x="${XL}" y="${r1(y0 + l.y)}" font-size="${l.size}" fill="#fff"${onBar ? '' : ` stroke="hsl(${bg} 60% 6%)" stroke-width="${r1(l.size * 0.1)}" paint-order="stroke" stroke-linejoin="round"`} style="font-family:var(--display,'Bricolage Grotesque',sans-serif);font-weight:800;letter-spacing:-.015em">${esc(l.text)}</text>`; };
  return `<svg class="pv-thumb pv-cover" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc('Cover drawn by Tubeline: ' + text)}" preserveAspectRatio="xMidYMid meet">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="hsl(${bg} 60% 20%)"/><stop offset="1" stop-color="hsl(${(bg + 20) % 360} 55% 5%)"/></linearGradient>
<radialGradient id="${id}r" cx="${lamp ? '.36' : '.5'}" cy="${lamp ? '.66' : '.8'}" r=".6"><stop offset="0" stop-color="hsl(${hue} 85% 58%)" stop-opacity="${lamp ? '.4' : '.5'}"/><stop offset="1" stop-color="hsl(${hue} 80% 55%)" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}v" cx=".5" cy=".5" r=".78"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
<linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".55" stop-color="#000" stop-opacity="0"/></linearGradient>
<radialGradient id="${id}hi" cx=".3" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}sh" x1="0" y1="0" x2="1" y2="0"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></linearGradient>
<radialGradient id="${id}gl" r=".5"><stop offset=".55" stop-color="hsl(${hue} 90% 85%)" stop-opacity=".35"/><stop offset="1" stop-color="hsl(${hue} 90% 85%)" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}at" r=".5"><stop offset=".8" stop-color="hsl(205 90% 70%)" stop-opacity=".5"/><stop offset="1" stop-color="hsl(205 90% 70%)" stop-opacity="0"/></radialGradient>
<filter id="${id}ds" x="-10%" y="-20%" width="130%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#000" flood-opacity=".55"/></filter></defs>
<rect width="${W}" height="${H}" fill="url(#${id})"/>${starsSvg}<rect width="${W}" height="${H}" fill="url(#${id}r)"/>
${lamp ? lampCover(tl, y0, hue, id, accH) : `<g transform="translate(360 ${mcy}) scale(${zoom}) translate(-360 ${-mcy})">${motifSvg(motif, hue, 360, mcy, id, accH)}</g>`}<rect width="${W}" height="${H}" fill="url(#${id}v)"/><rect width="${W}" height="${Math.round(H * 0.6)}" fill="url(#${id}t)"/>
<rect x="${XL}" y="${y0 - 52}" width="120" height="14" rx="7" fill="hsl(${accH} 95% 62%)"/>
<g filter="url(#${id}ds)">${bar}${tl.lines.map(line).join('')}</g></svg>`;
}
/* R31: the ball-and-lamp cover drawn whole inside the safe area. Drawn a third bigger and low like the space covers, the ball ran
 * into the right 15% (where a phone puts its buttons) and the bottom 20%. The lamp, its light and the ball span 530 by 390 of the
 * drawing's own units (lamp shade 250 left of its centre to the ball's edge 280 right; shade top 200 above to the shadow 190
 * below): they are scaled to fit between the cover's words and the bottom 20%, and between the left 5% and the right 15%, and
 * centred in that space. LAMP_BOX is that span, and selfCheck measures the drawing against it. */
const LAMP_BOX = Object.freeze({ left: 250, right: 280, top: 200, bottom: 190 });
export function lampFit(tl, y0 = 214) {
  const x0 = W * SAFE.left + 8, x1 = W * (1 - SAFE.right) - 8, top = y0 + (tl?.h || 0) + 24, bot = H * (1 - SAFE.bottom) - 8;
  const bw = LAMP_BOX.left + LAMP_BOX.right, bh = LAMP_BOX.top + LAMP_BOX.bottom;
  const s = Math.max(0.5, Math.min(1.3, (x1 - x0) / bw, (bot - top) / bh));
  /* the drawing's middle in its own units sits (right - left) / 2 right of its centre */
  const cx = (x0 + x1) / 2 - (LAMP_BOX.right - LAMP_BOX.left) / 2 * s, cy = Math.min(bot - LAMP_BOX.bottom * s, (top + bot) / 2 + (LAMP_BOX.top - LAMP_BOX.bottom) / 2 * s);
  return { s: r1(s), cx: r1(cx), cy: r1(cy), box: { left: r1(cx - LAMP_BOX.left * s), right: r1(cx + LAMP_BOX.right * s), top: r1(cy - LAMP_BOX.top * s), bottom: r1(cy + LAMP_BOX.bottom * s) } };
}
function lampCover(tl, y0, hue, id, accH) {
  const f = lampFit(tl, y0);
  return `<g transform="translate(${f.cx} ${f.cy}) scale(${f.s}) translate(-360 -900)">${motifSvg('at_home', hue, 360, 900, id, accH)}</g>`;
}
/** How wide a cover line is drawn (Bricolage Grotesque 800, letter-spacing -0.015em): measured with the page's own font when
 *  there is a page, else from the letter width thumbLines() sizes lines with (0.54 of the size). */
function coverTextWidth(text, size) {
  const t = String(text || '');
  try {
    if (typeof document !== 'undefined') {
      const c = (coverTextWidth.cv ||= document.createElement('canvas').getContext('2d'));
      if (c) { c.font = `800 ${size}px ${getComputedStyle(document.documentElement).getPropertyValue('--display') || "'Bricolage Grotesque', sans-serif"}`; const m = c.measureText(t).width; if (m > 0) return m - 0.015 * size * Math.max(0, t.length - 1); }
    }
  } catch { /* no canvas: estimate */ }
  return t.length * size * 0.54;
}
/** Words that say the Moon is not there. */
const MOON_GONE = /\b(no moon|moonless|without (?:the |a |our )?moon|moon(?:'s|’s)? (?:gone|missing|vanish\w*|disappear\w*)|(?:lost|losing) (?:the |our )?moon)\b/i;
/** The same 9:16 cover under its Shorts name. */
export const coverSvg = thumbnailSvg;

/* ---------- captions and narration text ---------- */
/* Numbers in captions: the script spells numbers out for the voice ("one point three seconds"); captions show them as a viewer
 * reads them ("1.3 s"). Small counts with no unit stay words ("two bulges", "Hour one"); everything else becomes figures. */
const N1 = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const N10 = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const UNIT_SHORT = [[/^seconds?$/i, ' s'], [/^degrees?$/i, '°'], [/^centimet(?:re|er)s?$/i, ' cm'], [/^millimet(?:re|er)s?$/i, ' mm'], [/^kilomet(?:re|er)s?$/i, ' km'], [/^met(?:re|er)s?$/i, ' m'], [/^per\s?cent$/i, '%']];
const UNIT_WORD = /^(seconds?|minutes?|hours?|days?|weeks?|months?|years?|degrees?|centimet(?:re|er)s?|millimet(?:re|er)s?|kilomet(?:re|er)s?|met(?:re|er)s?|miles?|percent|times|million|billion|trillion)$/i;
const APPROX = /^(about|around|almost|nearly|roughly|some|just|over|under)$/i;
/** One word as a number word: 7 ("seven"), 93 ("ninety-three"), or null. */
function numWord(core) {
  const c = core.toLowerCase();
  if (c in N1) return N1[c]; if (c in N10) return N10[c];
  const m = c.match(/^([a-z]+)-([a-z]+)$/); if (m && m[1] in N10 && m[2] in N1 && N1[m[2]] > 0 && N1[m[2]] < 10) return N10[m[1]] + N1[m[2]];
  return null;
}
/** Captions as they appear on screen: the same words, with numbers in figures and short units (1.3 s, 23.4°, 1993, 85°, 3.8 cm).
 *  Returns {text, spoken}: spoken maps each figure shown to how long it takes to say (in characters), for timing. */
function captionParts(text) {
  const toks = String(text ?? '').match(/\S+|\s+/g) || [], words = [];
  toks.forEach((t, i) => { if (/\S/.test(t)) { const m = t.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}°%]*)$/u); words.push({ i, pre: m[1], core: m[2], post: m[3] }); } });
  const out = [], spoken = new Map(); let k = 0;
  const conv = [];   // [{from, to, value, text}] in word indexes
  while (k < words.length) {
    const a = numWord(words[k].core);
    if (a == null) { k++; continue; }
    const ends = (x) => /[.,;:!?]/.test(words[x].post), kindOf = (n, c) => n < 10 ? 'unit' : n < 20 ? 'teen' : c.includes('-') ? 'comp' : 'tens';
    /* a year said as two numbers: "nineteen ninety-three", "twenty seventeen" */
    const b = k + 1 < words.length && !ends(k) ? numWord(words[k + 1].core) : null;
    if (a >= 10 && a <= 20 && b != null && b >= 10 && !(k + 2 < words.length && /^(hundred|thousand)$/i.test(words[k + 2].core))) { conv.push({ from: k, to: k + 2, value: String(a * 100 + b), year: true }); k += 2; continue; }
    let j = k, total = 0, cur = 0, dec = '', last = '';
    for (; j < words.length; j++) {
      if (j > k && ends(j - 1)) break;                       // a comma or full stop ends the number
      const c = words[j].core.toLowerCase(), n = numWord(c);
      if (n != null) {
        if (j === k || ['hundred', 'thousand', 'and'].includes(last)) { cur += n; last = kindOf(n, c); continue; }
        if (last === 'tens' && n > 0 && n < 10) { cur += n; last = 'comp'; continue; }
        break;
      }
      if (c === 'hundred' && ['unit', 'teen', 'tens', 'comp'].includes(last)) { cur *= 100; last = 'hundred'; continue; }
      if (c === 'thousand' && last && last !== 'thousand' && last !== 'and') { total += (cur || 1) * 1000; cur = 0; last = 'thousand'; continue; }
      if (c === 'and' && (last === 'hundred' || last === 'thousand') && j + 1 < words.length && numWord(words[j + 1].core) != null) { last = 'and'; continue; }
      break;
    }
    let value = total + cur;
    if (j < words.length && words[j].core.toLowerCase() === 'point' && !ends(j - 1) && j + 1 < words.length && numWord(words[j + 1].core) != null && numWord(words[j + 1].core) < 10) {
      let x = j + 1; while (x < words.length && numWord(words[x].core) != null && numWord(words[x].core) < 10 && (x === j + 1 || !ends(x - 1))) { dec += numWord(words[x].core); x++; } j = x;
    }
    conv.push({ from: k, to: j, value: dec ? `${value}.${dec}` : value >= 10000 ? value.toLocaleString('en-US') : String(value), num: value, dec: !!dec });
    k = j;
  }
  /* which numbers become figures: 10 or more, a decimal, a year, a number with a unit after it, or both ends of a range ("4 to 7") */
  const unitAfter = (c) => c.to < words.length && !/[.,;:!?]/.test(words[c.to - 1].post) && UNIT_WORD.test(words[c.to].core);
  const keep = conv.map(c => c.year || c.dec || c.num >= 10 || unitAfter(c));
  conv.forEach((c, n) => {
    const nx = conv[n + 1]; if (!nx) return;
    let x = c.to; if (x < words.length && words[x].core.toLowerCase() === 'to' && !/[.,;:!?]/.test(words[c.to - 1].post)) { x++; while (x < words.length && APPROX.test(words[x].core)) x++; if (x === nx.from) keep[n] = keep[n + 1] = true; }
  });
  /* rebuild the words */
  const drop = new Set(), repl = new Map();
  conv.forEach((c, n) => {
    if (!keep[n]) return;
    const said = words.slice(c.from, c.to).map(x => x.core).join(' ');
    let fig = c.value, last = c.to - 1;
    const u = c.to < words.length && !/[.,;:!?]/.test(words[last].post) ? UNIT_SHORT.find(([re]) => re.test(words[c.to].core)) : null;
    if (u) { fig += u[1]; last = c.to; }
    const first = words[c.from];
    repl.set(first.i, first.pre + fig + words[last].post);
    for (let x = c.from + 1; x <= last; x++) drop.add(words[x].i);
    const shown = fig.replace(/\s+/g, ' ').split(' ');
    shown.forEach((s, q) => spoken.set(s.replace(/[^\p{L}\p{N}.°%]/gu, ''), q === 0 ? said.length : (u ? words[c.to].core.length : s.length)));
  });
  for (let i = 0; i < toks.length; i++) {
    if (drop.has(i)) { if (out.length && /^\s+$/.test(out[out.length - 1])) out.pop(); continue; }
    out.push(repl.has(i) ? repl.get(i) : toks[i]);
  }
  return { text: out.join(''), spoken };
}
export function captionText(text) { return captionParts(text).text; }

/** A short label that opens a sentence ("Myth:", "Night one:", "Look up:"): one or two words, the last ending with a colon, with
 *  at least two words after it. {label, rest} or null. */
function leadLabel(sentence) {
  const ws = String(sentence || '').trim().split(/\s+/);
  for (const n of [1, 2]) {
    const lab = ws.slice(0, n).join(' ');
    if (/^[\p{L}\p{N}][\p{L}\p{N}'’-]*:$/u.test(ws[n - 1] || '') && lab.length <= 14 && ws.length - n >= 2) return { label: lab, rest: ws.slice(n).join(' ') };
  }
  return null;
}
/** Split one sentence into cues of 1 or 2 balanced lines, each at most `max` characters, broken where a reader pauses. R29: a
 *  label that opens the sentence ("Myth:") never stands alone in a cue: when the sentence does not fit one cue with the label in
 *  its first line, the label rides above the first cue of the rest as a small line of its own (the cue's `label`), so the first
 *  frame of Take B reads "Myth: no Moon means a giant wave." and not "Myth:" by itself. The label is not one of the cue's 1 or 2
 *  lines: it is a short kicker above them, inside the caption band. */
function cueSplit(sentence, max = CAPTION.maxChars, maxLines = CAPTION.maxLines) {
  const whole = cueSplitLines(sentence, max, maxLines), lab = whole.length > 1 ? leadLabel(sentence) : null;
  if (!lab) return whole;
  const rest = cueSplitLines(lab.rest, max, maxLines);
  if (!rest.length) return whole;
  rest[0].label = lab.label;
  return rest;
}
function cueSplitLines(sentence, max = CAPTION.maxChars, maxLines = CAPTION.maxLines) {
  /* wrap() splits any word longer than a line; a number keeps its short unit or word on the same line ("3.8 cm", "4 to"), but
   * not across a comma (R22: "In 1993, Jacques" was glued as one word) */
  const words = wrap(sentence, max).join(' ').split(' ').filter(Boolean).reduce((a, w) => { const p = a[a.length - 1]; if (p && /\d/.test(p) && !p.includes(' ') && !/[.,;:!?]$/.test(p) && /^[a-z%°]{1,7}[.,!?]*$/i.test(w) && p.length + 1 + w.length <= max) a[a.length - 1] = p + ' ' + w; else a.push(w); return a; }, []);
  /* where a break reads well: after a comma, or before "and", "but", "to"...; where it reads badly: after "the", "to", "of"
   * and other small words, after a possessive ("the Sun's / tide"), inside a number, or leaving one word alone on a line ("Turn,"
   * over "and watch the phases.") */
  /* R22: after a label ("Myth:", "First second:") is the best break of all; after a helping verb ("gets", "could", "keeps")
   * reads as badly as after "the" (it used to give "Myth: Earth gets" a cue of its own, and "the tilt could / swing"), and so
   * does splitting a name ("Christmas / Island", "Jacques / Laskar's") */
  const brk = (w, nx = '') => /:$/.test(w) ? -12 : /[,;]$/.test(w) ? -8 : WEAK.test(w) ? 12 : AUXW.test(w) ? 12 : /^\p{Lu}[\p{L}'’-]*$/u.test(w) && /^\p{Lu}/u.test(nx) ? 16 : NUMW.test(w) && NUMW.test(nx) ? 24 : NUMW.test(w) && UNITW.test(nx) ? 10 : /['’]s$/i.test(w) ? 10 : JOIN.test(nx) ? -3 : 0;
  const lines2 = (ws) => {
    const t = ws.join(' '); if (t.length <= max) { const one = [t]; one.pen = 0; return one; }
    if (maxLines < 2) return null;
    let best = null;
    for (let i = 1; i < ws.length; i++) {
      const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '); if (a.length > max || b.length > max) continue;
      const lone = (i === 1 && ws.length > 2 && !/:$/.test(ws[0])) || (i === ws.length - 1 && ws.length > 2) ? 30 : 0, pen = brk(ws[i - 1], ws[i]) + lone;
      const sc = Math.max(a.length, b.length) + pen;
      if (!best || sc < best.s) best = { s: sc, pen, l: [a, b] };
    }
    if (!best) return null;
    best.l.pen = best.pen; return best.l;
  };
  const out = []; let cur = [];
  for (const w of words) { if (lines2([...cur, w])) cur.push(w); else { if (cur.length) out.push(lines2(cur)); cur = [w]; } }
  if (cur.length) out.push(lines2(cur));
  /* the same number of cues (or one more, when that lets every cue end where a reader would pause), evenly filled */
  const K = out.length, N = words.length;
  if (K > 1 && N <= 80) {
    const total = words.join(' ').length, INF = 1e12;
    const solve = (K) => {
      const aim = total / K, dp = Array.from({ length: K + 1 }, () => new Array(N + 1).fill(INF)), from = Array.from({ length: K + 1 }, () => new Array(N + 1).fill(-1)); dp[0][0] = 0;
      for (let j = 1; j <= K; j++) for (let b = 1; b <= N; b++) for (let a = j - 1; a < b; a++) {
        if (dp[j - 1][a] >= INF) continue; const ws = words.slice(a, b), l = ws.join(' ').length, two = l > max * maxLines + 1 ? null : lines2(ws); if (!two) continue;
        /* a cue is judged by where it ends and by where its own two lines break (R22: "with no Moon, the / tilt could swing") */
        const v = dp[j - 1][a] + (l - aim) * (l - aim) / 8 + (b < N ? brk(words[b - 1], words[b]) * 4 : 0) + Math.max(0, two.pen) * 3 + (ws.length === 1 && !/:$/.test(ws[0]) ? 30 : 0);
        if (v < dp[j][b]) { dp[j][b] = v; from[j][b] = a; } }
      if (dp[K][N] >= INF) return null;
      const cuts = []; for (let j = K, b = N; j > 0; j--) { const a = from[j][b]; cuts.unshift([a, b]); b = a; }
      return { cost: dp[K][N], cuts };
    };
    const one = solve(K), more = solve(K + 1), best = more && (!one || more.cost + 25 < one.cost) ? more : one;
    if (best) { out.length = 0; for (const [a, b] of best.cuts) out.push(lines2(words.slice(a, b))); }
  }
  return out.map(c => c.map(l => l.replace(/ /g, ' ')));
}
const WEAK = /^(the|a|an|to|of|and|or|but|in|on|at|by|for|from|with|that|this|its|their|our|your|so|as|than|into|onto|no|not|very)$/i;
const JOIN = /^(and|but|or|so|because|while|when|which|that|to|with|from|for|in|on|into|than|not|then)$/i;
/* helping verbs: a line or cue that ends on one leaves its verb hanging ("Earth gets / flung", "the tilt could / swing") */
const AUXW = /^(is|are|was|were|be|been|am|gets?|got|has|have|had|does|did|will|would|could|should|can|may|might|must|keeps?)$/i;
const NUMW = /^(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|point|(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(one|two|three|four|five|six|seven|eight|nine)|[\d.,]+)$/i;
const UNITW = /^(percent|per|degrees?|centimet(re|er)s?|met(re|er)s?|kilomet(re|er)s?|miles?|seconds?|minutes?|hours?|days?|years?|times|million|billion)[.,!?]*$/i;
/** Sentences of a scene's words. A full stop inside a number (1.3) does not end a sentence. */
function sentencesOf(text) { return String(text || '').replace(/([.!?]["')\]]*)\s+(?=\S)/g, '$1\u0000').split('\u0000').map(x => x.trim()).filter(Boolean); }
/** Every word a cue shows, in the order they are said: its label (if any), then its lines. */
export function cueWords(c) { return [...(c?.label ? String(c.label).split(' ') : []), ...(c?.lines || []).join(' ').split(' ')].filter(Boolean); }
/** Caption cues for the whole cut: 1 or 2 lines per cue (each at most CAPTION.maxChars; in the hook, scene 1, at most
 *  CAPTION.hookChars, shown bigger), timed in proportion inside its scene to how long the words take to say. weights: one per
 *  word shown, for the word highlight. hook: the cue is in scene 1. */
export function captionCues(take = {}) {
  const out = []; let t0 = 0;
  for (const [si, sc] of (take.scenes || []).entries()) {
    const dur = Math.max(0.5, Number(sc.dur) || 0), { text, spoken } = captionParts(sc.text);
    const say = (word) => spoken.get(word.replace(/[^\p{L}\p{N}.°%]/gu, '')) ?? word.length;
    /* beat: the first cue of a sentence after the first (the picture gets a small push there) */
    /* a cue's label ("Myth:", R29) is said first: its words come first in the word timings */
    const cues = sentencesOf(text).flatMap((s, k) => cueSplit(s, si === 0 ? CAPTION.hookChars : CAPTION.maxChars).map((lines, j) => ({ lines, label: lines.label || '', beat: k > 0 && j === 0 }))).filter(c => c.lines && c.lines.length).map(({ lines, label, beat }) => { const ws = cueWords({ lines, label }); const weights = ws.map(x => say(x) + 1); return { lines, label, weights, beat, n: weights.reduce((a, b) => a + b, 0) + 1 }; });
    const total = cues.reduce((a, c) => a + c.n, 0) || 1;
    let t = t0;
    for (const c of cues) { const d = dur * c.n / total; out.push({ start: Math.round(t * 1000) / 1000, end: Math.round((t + d) * 1000) / 1000, text: cueWords(c).join(' '), lines: c.lines, label: c.label, weights: c.weights, scene: si, beat: c.beat, hook: si === 0 }); t += d; }
    if (out.length && out[out.length - 1].scene === si) out[out.length - 1].end = Math.round((t0 + dur) * 1000) / 1000;
    t0 += dur;
  }
  return out;
}
/** The word of a cue being said at time t (index into its words), from how long each word takes to say. */
function wordAt(c, t) {
  const p = clamp((t - c.start) / Math.max(0.05, c.end - c.start), 0, 0.9999), tot = c.weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0; for (let i = 0; i < c.weights.length; i++) { acc += c.weights[i]; if (acc / tot > p) return i; }
  return c.weights.length - 1;
}
/** Replace whole words with how to say them (case-insensitive). Captions keep the written words. */
export function applyPronunciations(text, list = []) {
  let s = String(text ?? '');
  for (const p of list || []) {
    if (!p?.word || !p?.sayAs) continue;
    s = s.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escRe(p.word)}(?=$|[^\\p{L}\\p{N}])`, 'giu'), (m, pre) => pre + p.sayAs);
  }
  return s;
}
/** Why a take's cut cannot be played right now, or '' when the cut matches the take's current version. cutKept(take): true when
 *  a cut made for an older version is still right for this one (only the title, description or cover changed since), so it
 *  plays: nothing in the video itself is being made again. */
export function outOfDate(take, cutKept = null) {
  if (!take) return 'No take chosen.';
  if (!(take.scenes || []).length) return 'This take has no scenes yet.';
  const a = take.stages?.assembly || {};
  if (a.status === 'done' && (a.version === take.version || (typeof cutKept === 'function' && cutKept(take)))) return '';
  return a.status === 'failed' ? 'failed' : a.version > 0 ? 'stale' : 'unmade';
}
/** True once the take's storyboard has been made at least once: only then are its scenes and timings real. */
const planned = (take) => !!take && (take.scenes || []).length > 0 && (take.stages?.storyboard?.status === 'done' || (take.stages?.storyboard?.version || 0) > 0);

/* ---------- the player ---------- */
const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM19 5.5v13L9.5 12z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM5 5.5v13L14.5 12z" fill="currentColor"/></svg>',
  vol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4L13 5v14l-5-4.5H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4L13 5v14l-5-4.5H4z" fill="currentColor"/><path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  cc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="3" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M10.5 10.2a2.4 2.4 0 1 0 0 3.6M17 10.2a2.4 2.4 0 1 0 0 3.6" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"/></svg>',
  safe: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M8.5 13.5h5.5M8.5 16h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M6 6h12M6 18h12" stroke="currentColor" stroke-width="1.2" stroke-dasharray="1.6 1.6"/></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h2M9 6.5h11M4 12h2M9 12h11M4 17.5h2M9 17.5h11" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  big: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
/* The viewer's own choices and where each take was left (take id -> {v: version, t: seconds}), and whether this device's voice
 * was heard ('ok') or stayed silent ('silent') for each browser voice ("voice|<voice name>", R21), so the player and Studio can
 * say so before Play is pressed again, for every take that uses that voice, and never for a voice that was not tried (R20).
 * Kept for this browser tab, so a reload keeps them; closing the tab forgets them.
 * Only viewing choices: nothing about the takes themselves. */
const PKEY = 'tl-player-v1';
const PREFS = (() => {
  const d = { speed: 1, muted: false, captions: true, safe: false, big: false, places: {}, heard: {} };
  try { const s = JSON.parse(globalThis.sessionStorage?.getItem(PKEY) || 'null');
    if (s && typeof s === 'object') { if (SPEEDS.includes(s.speed)) d.speed = s.speed; d.muted = s.muted === true; d.captions = s.captions !== false; d.safe = s.safe === true; /* big (R26) is not read back: after a reload the page opens at the top with the frame at its
       * normal size, so its play buttons are in view; Bigger lasts until the page is reloaded */ if (s.heard && typeof s.heard === 'object') for (const [k, v] of Object.entries(s.heard).slice(-30)) if (k.length <= 140 && (v === 'ok' || v === 'silent')) d.heard[k] = v;
      if (s.places && typeof s.places === 'object') for (const [k, v] of Object.entries(s.places).slice(-30)) if (/^[\w-]{1,40}$/.test(k) && v && Number.isFinite(v.t) && Number.isFinite(v.v)) d.places[k] = { v: v.v, t: v.t }; } } catch { /* storage blocked: keep defaults */ }
  return d;
})();
function savePrefs() { try { for (const m of [PREFS.places, PREFS.heard]) { const ks = Object.keys(m); if (ks.length > 30) for (const k of ks.slice(0, ks.length - 30)) delete m[k]; } globalThis.sessionStorage?.setItem(PKEY, JSON.stringify(PREFS)); } catch { /* storage blocked */ } }
const START_WAIT = 1500;   // ms: speech that has not started by then is treated as not playing
const lessMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- the edit: how a scene moves. Transform and opacity only; nothing moves under prefers-reduced-motion. ----
 * The camera: one slow move per scene over the whole scene, a different one from the scene before (and each take starts on a
 * different move). It moves the picture only: the words stay where the safe area allows them. The picture is scaled up a
 * little before it pans, so no edge ever shows. `a` is how far it moves (1 = full). */
/* Each move is its start and end as [scale, x %, y %] (x and y move the picture by that share of the frame's width or height). */
const MOVES = [
  (a) => [[1 + 0.005 * a, 0, 0], [1 + 0.085 * a, 0, 0]],                  // push in
  (a) => [[1 + 0.07 * a, 2.2 * a, 0], [1 + 0.07 * a, -2.2 * a, 0]],       // pan left
  (a) => [[1 + 0.07 * a, 0, 2 * a], [1 + 0.07 * a, 0, -2 * a]],           // rise
  (a) => [[1 + 0.09 * a, 0, 0], [1 + 0.01 * a, 0, 0]],                    // pull out
  (a) => [[1 + 0.07 * a, -2.2 * a, 0], [1 + 0.07 * a, 2.2 * a, 0]]        // pan right
];
const camCss = ([s, x, y]) => ({ transform: `scale(${s})${x ? ` translateX(${x}%)` : ''}${y ? ` translateY(${y}%)` : ''}` });
const CAM_O = [0.5 * W, 0.46 * H];   // css/player.css .pl-cam transform-origin: 50% 46%
/* Pictures whose words point at something drawn (a mark on a timeline, a label by the Moon, the words on a card) get a gentler
 * push in or pull out, so a label never drifts more than a few units from what it names. */
const STEADY = new Set(['timeline', 'tides', 'eclipse', 'at_home', 'compare', 'claim_card', 'day_length', 'orbit_drift', 'number', 'night_sky', 'earth_moon']);
/** The camera move of scene i of a take: [start, end] as [scale, x %, y %] (pictureSafety measures the drawn objects with it). */
export function cameraOf(take, i) {
  const kind = take?.scenes?.[i]?.visual?.kind, n = i + lookOf(take) * 2;
  /* the hook (scene 1): a firm push in from the first frame, so the opening moves at once */
  if (i === 0) return MOVES[0](HOOK_PUSH);
  return STEADY.has(kind) ? MOVES[n % 2 ? 3 : 0](0.5) : MOVES[n % MOVES.length](1);
}
const HOOK_PUSH = 1.5;
/** A point of the picture as the camera shows it at [scale, x %, y %]. */
const camPoint = ([s, x, y], [px, py]) => [CAM_O[0] + s * (px - CAM_O[0] + x / 100 * W), CAM_O[1] + s * (py - CAM_O[1] + y / 100 * H)];
/* The words on a picture settle in one after another in the first second or two, then hold still: a headline grows into
 * place, a number pops, a label settles. R21: every cut opens on a complete, bold picture, so all of them are there from the
 * very first frame at full strength (a paused or picked-up frame never shows empty axes or a bare timeline) and only their size
 * moves; the picture never trails the words. Scaling about each block's own centre keeps every word inside the box
 * pictureSafety() measures. Only a verdict stamp tied to its word (data-say) and a block naming an event (data-ev) come in
 * from nothing, at their moment. */
const BUILD = {
  h: [[{ opacity: 1, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 460],
  pop: [[{ opacity: 1, transform: 'scale(.86)' }, { opacity: 1, transform: 'scale(1.05)', offset: 0.7 }, { opacity: 1, transform: 'none' }], 520],
  stamp: [[{ opacity: 0, transform: 'scale(1.4)' }, { opacity: 1, transform: 'scale(.97)', offset: 0.72 }, { opacity: 1, transform: 'none' }], 480],
  /* a line drawn through words from left to right (the hook's "THE MOON" as the Moon goes out); css/player.css .pv-w-strike */
  strike: [[{ opacity: 1, transform: 'scaleX(0)' }, { opacity: 1, transform: 'none' }], 300],
  '': [[{ opacity: 1, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 380]
};
/* a word block that names an event of the scene ("Ball goes dark") comes in when it happens */
const EVENT_IN = [[{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1.04)', offset: 0.7 }, { opacity: 1, transform: 'none' }], 460];
/* the scene label is on the picture from the first frame too; it only slides the last few units into place */
const CHIP_IN = [[{ opacity: 1, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], 340];
/* the hook (scene 1) opens on a full picture: its label and words are there from the very first frame and only settle in place */
const OPEN_IN = [[{ opacity: 1, transform: 'scale(1.035)' }, { opacity: 1, transform: 'none' }], 700];
const CUE_IN = [{ opacity: 0.35, transform: 'translateY(.18em) scale(.97)' }, { opacity: 1, transform: 'none' }];
const EASE = 'cubic-bezier(.16,1,.3,1)';          // the workspace's one easing (css/tokens.css --ease)
const LIVE_AT = 0.35;                              // seconds: a cut into a scene this close to its start gets the small push
const CAM_EASE = 'cubic-bezier(.37,0,.63,1)';      // the camera's one slow move over a whole scene

/* ---- the edit's plan: how the words and the beats of a scene move on its clock. The player plays it (startFx); stillAt()
 * shows one moment of it, so a frame chosen from the cut is the frame the player shows paused there. ---- */
/** A word block's build facts, from its class and data- attributes: {kind, say, at, ev}. */
function wordInfo(cls, ds = {}) {
  return { kind: (String(cls || '').match(/pv-w-(\w+)/) || [])[1] || '', say: ds.say || '', at: ds.at, ev: !!ds.ev };
}
/** How each word block of a scene builds on: [{kf, d, delay, easing}] in the order given (delays in ms on the scene's clock).
 *  Words build on one after another; a block tied to a word of the narration (say, such as a verdict) lands as that word is
 *  said (said(word) -> seconds into the scene, or null), and a block with `at` at that share of the scene (with the part of the
 *  picture it names). In the hook the words not tied to a moment are there from the first frame, so the cut opens on a full
 *  picture. */
function wordPlan(blocks, dur, hook, said) {
  const seq = blocks.filter(b => !b.say && b.at == null);
  const gap = seq.length > 1 ? Math.min(450, Math.max(200, (Math.min(2200, dur * 0.5) - 180) / (seq.length - 1))) : 0;
  let k = 0;
  return blocks.map((b) => {
    const tied = !!b.say || b.at != null;
    if (hook && !tied) return { kf: OPEN_IN[0], d: OPEN_IN[1], delay: 0, easing: EASE };
    const s = b.say ? said(b.say) : null, [kf, d] = b.ev ? EVENT_IN : BUILD[b.kind] || BUILD[''];
    const delay = b.at != null ? clamp(Number(b.at) || 0, 0, 0.95) * dur : s != null ? Math.max(180, s * 1000 - 60) : 180 + (k++) * gap;
    return { kf, d, delay, easing: EASE };
  });
}
/** When a word of scene `si`'s narration is said, in seconds into the scene (s0: the scene's start), from the caption timing,
 *  or null. */
function saidIn(cues, si, s0, word) {
  const want = String(word).toLowerCase();
  for (const c of cues) {
    if (c.scene !== si) continue;
    const ws = cueWords(c), tot = c.weights.reduce((a, b) => a + b, 0) || 1; let acc = 0;
    for (let i = 0; i < ws.length; i++) { if (ws[i].toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').startsWith(want)) return c.start - s0 + (c.end - c.start) * acc / tot; acc += c.weights[i]; }
  }
  return null;
}
/** One beat of the picture (see beat() above) as a plan on the scene's clock: {kf, d, delay, easing, origin}. ds: the beat's
 *  data- attributes (at, fx, dx, dy, deg, o); origin: the point a turn goes round ([x, y] in frame units), or null. */
function beatPlan(ds = {}, dur) {
  const at = clamp(Number(ds.at) || 0, 0, 0.95) * dur, rest = Math.max(400, dur - at), o = (ds.o || '').split(' ').map(Number);
  const num = (k, d) => Number.isFinite(Number(ds[k])) && ds[k] !== undefined ? Number(ds[k]) : d;
  let kf, d = 480, easing = EASE;
  switch (ds.fx) {
    case 'out': kf = [{ opacity: 1 }, { opacity: 0 }]; d = 700; break;
    /* an event of the scene: not there until it happens (the ball going dark, a cross that gives a verdict) */
    case 'appear': kf = [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1.04)', offset: 0.7 }, { opacity: 1, transform: 'none' }]; d = 460; break;
    /* a ring of light that bursts out and fades, once (hidden when nothing moves: css/player.css .pv-flash) */
    case 'flash': kf = [{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'scale(1)', offset: 0.22 }, { opacity: 0, transform: 'scale(1.32)' }]; d = 900; easing = 'cubic-bezier(.2,.7,.3,1)'; break;
    /* part of the drawing: on the picture from the first frame, popping at its moment (R21) */
    case 'pop': kf = [{ opacity: 1, transform: 'scale(.86)' }, { opacity: 1, transform: 'scale(1.08)', offset: 0.7 }, { opacity: 1, transform: 'none' }]; d = 460; break;
    case 'rise': kf = [{ opacity: 1, transform: 'translateY(40px)' }, { opacity: 1, transform: 'none' }]; d = 900; break;
    /* already there on the first frame and still rising (the hook opens on a full picture): from dy units lower, up into place */
    case 'surge': kf = [{ transform: `translateY(${num('dy', 80)}px)` }, { transform: 'none' }]; d = Math.min(rest, 1800); easing = 'cubic-bezier(.22,.8,.3,1)'; break;
    case 'streak': { const dx = num('dx', 60), dy = num('dy', 30); kf = [{ opacity: 0, transform: `translate(${-dx}px,${-dy}px)` }, { opacity: 1, offset: 0.3 }, { opacity: 0, transform: `translate(${dx}px,${dy}px)` }]; d = 900; easing = 'linear'; break; }
    case 'wipe': kf = [{ transform: `translateX(${num('dx', -300)}px)` }, { transform: 'none' }]; d = Math.min(rest, dur * 0.6); easing = 'linear'; break;
    case 'drift': kf = [{ transform: 'none' }, { transform: `translateX(${num('dx', 40)}px)` }]; d = rest; easing = CAM_EASE; break;
    case 'spin': kf = [{ transform: 'none' }, { transform: `rotate(${num('deg', 10)}deg)` }]; d = rest; easing = 'linear'; break;
    case 'sweep': { const g = num('deg', 20); kf = [{ transform: `rotate(${-g}deg)` }, { transform: `rotate(${g}deg)`, offset: 0.5 }, { transform: `rotate(${-g}deg)` }]; d = rest; easing = 'ease-in-out'; break; }
    case 'lift': kf = [{ transform: `rotate(${num('deg', 12)}deg)` }, { transform: 'none' }]; d = 900; break;
    /* 'in': part of the drawing, there from the first frame, settling into place at its moment (R21) */
    default: kf = [{ opacity: 1, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }];
  }
  return { kf, d, delay: at, easing, origin: o.length === 2 && o.every(Number.isFinite) ? o : null };
}

/* ---------- one still frame of the cut ----------
 * R32: TikTok's cover is a frame of the video, chosen by its time. A critic found the frame picker drawing each scene's bare
 * picture: at 0:00 Take C's showed the kit's "YOU NEED" heading with no caption, while the cut opens on "BALL = MOON" with the
 * caption "Make the Moon vanish"; Take A's had neither "THE MOON" nor a caption. stillAt() draws the frame the review player
 * shows paused at that moment, from the same plan the player plays: the hook's own picture, the camera where it has moved, the
 * beats and words that are on screen then (a verdict or an event only once it has happened, nothing half way in), the scene
 * label, and the caption with the word being said marked. Like the player, nothing moves under prefers-reduced-motion. */
const bezier = (x1, y1, x2, y2) => {
  const B = (a, b, t) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 40; i++) { t = (lo + hi) / 2; if (B(x1, x2, t) < x) lo = t; else hi = t; } return B(y1, y2, t); };
};
const EASINGS = new Map();
function easeFn(s) {
  if (!s || s === 'linear') return (t) => t;
  if (!EASINGS.has(s)) {
    const named = { ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1] };
    const m = /cubic-bezier\(([^)]*)\)/.exec(s), p = named[s] || (m ? m[1].split(',').map(Number) : null);
    EASINGS.set(s, p && p.length === 4 && p.every(Number.isFinite) ? bezier(...p) : (t) => t);
  }
  return EASINGS.get(s);
}
const r3 = (n) => Math.round(n * 1000) / 1000;
/** A CSS transform as a list of functions with their numbers and units: [{fn, args: [[value, unit]...]}] ('none' is []). */
const tfList = (s) => !s || s === 'none' ? [] : [...String(s).matchAll(/([a-zA-Z]+)\(([^)]*)\)/g)].map(m => ({ fn: m[1], args: m[2].split(',').map(a => { const x = /^\s*(-?[\d.]+)([a-z%]*)\s*$/i.exec(a); return x ? [Number(x[1]), x[2]] : [0, '']; }) }));
/** A transform part way (p) from a to b, as the browser blends two lists of the same functions ('none' is each one at rest). */
function lerpTf(a, b, p) {
  let A = tfList(a), B = tfList(b);
  if (!A.length && !B.length) return 'none';
  const rest = (L) => L.map(x => ({ fn: x.fn, args: x.args.map(([, u]) => [/^scale/i.test(x.fn) ? 1 : 0, u]) }));
  if (!A.length) A = rest(B); else if (!B.length) B = rest(A);
  if (A.length !== B.length || A.some((x, i) => x.fn !== B[i].fn || x.args.length !== B[i].args.length)) return (p < 0.5 ? a : b) || 'none';
  return A.map((x, i) => `${x.fn}(${x.args.map(([v, u], k) => `${r3(v + (B[i].args[k][0] - v) * p)}${u || B[i].args[k][1]}`).join(',')})`).join(' ');
}
/** What a plan ({kf, d, delay, easing}) shows at `now` ms on the scene's clock, as the paused player shows it (settleFx): not yet
 *  due, its first keyframe; a short build (up to 1 s) part way in, as it lands; a slow move, where it has got to. {opacity, transform} */
function planAt(p, now, { playing = false } = {}) {
  const { kf, d, delay } = p, out = {};
  /* Wave 7: a frame of the PLAYING cut (the video file) shows a short build part way too; the paused player lands it (R22) */
  const prog = now <= delay + 1 ? 0 : now >= delay + d || (d <= 1000 && !playing) ? 1 : easeFn(p.easing)((now - delay) / d);
  const offs = kf.map((k, i) => k.offset != null ? k.offset : i === 0 ? 0 : i === kf.length - 1 ? 1 : null);
  for (let i = 1; i < offs.length - 1; i++) if (offs[i] == null) { let j = i; while (offs[j] == null) j++; for (let q = i; q < j; q++) offs[q] = offs[i - 1] + (offs[j] - offs[i - 1]) * (q - i + 1) / (j - i + 1); }
  for (const prop of ['opacity', 'transform']) {
    const at = kf.map((k, i) => i).filter(i => kf[i][prop] !== undefined); if (!at.length) continue;
    let v;
    if (prog <= offs[at[0]]) v = kf[at[0]][prop];
    else if (prog >= offs[at[at.length - 1]]) v = kf[at[at.length - 1]][prop];
    else for (let n = 0; n + 1 < at.length; n++) {
      const a = at[n], b = at[n + 1]; if (prog < offs[a] || prog > offs[b]) continue;
      const q = offs[b] > offs[a] ? (prog - offs[a]) / (offs[b] - offs[a]) : 1;
      v = prop === 'opacity' ? r3(kf[a].opacity + (kf[b].opacity - kf[a].opacity) * q) : lerpTf(kf[a].transform, kf[b].transform, q); break;
    }
    out[prop] = v;
  }
  return out;
}
const styleOf = (v) => `${v.opacity !== undefined ? `opacity:${v.opacity};` : ''}${v.transform !== undefined ? `transform:${v.transform};` : ''}`;
const unent = (s) => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const dataOf = (attrs) => { const o = {}; for (const m of String(attrs).matchAll(/\bdata-([\w-]+)="([^"]*)"/g)) o[m[1]] = unent(m[2]); return o; };
/* measuring words in the page's display font (Bricolage Grotesque), as the player's caption and label are laid out */
let textCtx = null;
function textMeasure() {
  const c = typeof document !== 'undefined' ? (textCtx ||= document.createElement('canvas').getContext('2d')) : null;
  const fam = c ? (getComputedStyle(document.documentElement).getPropertyValue('--display') || '').trim() || 'sans-serif' : '';
  const width = (s, size, weight, ls = 0) => { s = String(s); if (!c) return s.length * size * 0.56 + ls * size * s.length; c.font = `${weight} ${size}px ${fam}`; return c.measureText(s).width + ls * size * s.length; };
  const box = (size, weight) => { if (c) { c.font = `${weight} ${size}px ${fam}`; const m = c.measureText('Hg'); if (m.fontBoundingBoxAscent > 0) return { asc: m.fontBoundingBoxAscent, desc: m.fontBoundingBoxDescent }; } return { asc: size * 0.95, desc: size * 0.27 }; };
  return { width, box };
}
/** The scene label as the player draws it over the picture (css/player.css .pl-chip): a dark pill under the top 10%, the red dot
 *  first, at most 2 lines and 80% of the width. */
function stillChip(text, M, move = '') {
  const size = W * WORDS.label, ls = 0.005, bw = 1.8, pad = [0.3, 0.8, 0.34, 0.66].map(x => x * size), dot = size;   // dot: .5em and its .5em gap
  const room = W * 0.8 - pad[1] - pad[3] - 2 * bw, lines = [];
  let cur = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const t = cur ? cur + ' ' + word : word, lim = room - (lines.length ? 0 : dot);
    if (cur && M.width(t, size, 700, ls) > lim) { lines.push(cur); cur = word; } else cur = t;
  }
  if (cur) lines.push(cur);
  /* a third line is cut, as the page's line clamp cuts it: the second line ends with an ellipsis */
  if (lines.length > 2) { let l = lines[1] + '…'; while (l.length > 2 && M.width(l, size, 700, ls) > room) l = l.slice(0, -2).trimEnd() + '…'; lines.length = 2; lines[1] = l; }
  const wd = Math.max(...lines.map((l, i) => M.width(l, size, 700, ls) + (i ? 0 : dot))), x0 = W * SAFE.left, y0 = H * 0.106;
  const bxW = wd + pad[1] + pad[3] + 2 * bw, bxH = lines.length * size * 1.2 + pad[0] + pad[2] + 2 * bw, fb = M.box(size, 700), lead = (size * 1.2 - fb.asc - fb.desc) / 2;
  const base = (i) => y0 + bw + pad[0] + i * size * 1.2 + lead + fb.asc, tx = x0 + bw + pad[3];
  return `<g class="pv-sc-chip"${move ? ` style="${move}"` : ''}><rect class="pv-sc-chipbg" x="${r1(x0 + bw / 2)}" y="${r1(y0 + bw / 2)}" width="${r1(bxW - bw)}" height="${r1(bxH - bw)}" rx="${r1(size * 0.7)}" stroke-width="${bw}"/>`
    + `<circle class="pv-sc-dot" cx="${r1(tx + size * 0.25)}" cy="${r1(base(0) - size * 0.06 - size * 0.25)}" r="${r1(size * 0.25)}"/>`
    + lines.map((l, i) => `<text class="pv-sc-chipt" x="${r1(tx + (i ? 0 : dot))}" y="${r1(base(i))}" font-size="${r1(size)}">${esc(l)}</text>`).join('') + '</g>';
}
/** The caption at time t as the player draws it (css/player.css .pl-cap): big bold lines on dark boxes, centred between 5% and
 *  85% of the width with their bottom at 79.5% of the height, a label such as "Myth:" above them, figures in red, and the word
 *  being said on red. A line too wide for the band is shrunk as the player's fitCaption() does, and wraps below 6.8%. */
function stillCaption(c, t, M, arrive = null) {
  const base = (c.hook ? CAPTION.hook : CAPTION.size) * W, ls = c.hook ? -0.012 : -0.005, boxW = W * (1 - SAFE.left - SAFE.right), cx = W * SAFE.left + boxW / 2;
  const lineW = (l, s) => M.width(l, s, 800, ls) + 0.6 * s;
  let size = base, lines = c.lines.slice();
  const widest = Math.max(...lines.map(l => lineW(l, base)));
  if (widest > boxW) {
    const f = boxW / widest * 0.98, floor = CAPTION.minSize / (c.hook ? CAPTION.hook : CAPTION.size);
    size = base * Math.max(f, floor);
    if (f < floor) lines = lines.flatMap(l => { const out = []; let cur = ''; for (const wd of l.split(' ')) { const tt = cur ? cur + ' ' + wd : wd; if (cur && lineW(tt, size) > boxW) { out.push(cur); cur = wd; } else cur = tt; } if (cur) out.push(cur); return out; });
  }
  const now = wordAt(c, t), labWords = c.label ? String(c.label).split(' ').filter(Boolean) : [];
  const rows = [...(labWords.length ? [{ words: labWords, k: true, size: size * 0.5, ls: 0.02, pad: [0.06, 0.42, 0.1], lh: 1.12 }] : []),
    ...lines.map(l => ({ words: l.split(' ').filter(Boolean), k: false, size, ls, pad: [0.05, 0.3, 0.1], lh: 1.12 }))];
  /* word numbers run through the label first, then the lines, as cueWords() lists them */
  let n = 0; for (const r of rows) r.first = (n += r.words.length) - r.words.length;
  const gap = 0.06 * size;
  let y = H * (1 - SAFE.bottom) - 0.005 * H;   // the band's bottom edge: 79.5% of the height
  const out = [];
  for (let ri = rows.length - 1; ri >= 0; ri--) {
    const r = rows[ri], s = r.size, h = s * r.lh + (r.pad[0] + r.pad[2]) * s, top = y - h, text = r.words.join(' ');
    const tw = M.width(text, s, 800, r.ls), bw = tw + 2 * r.pad[1] * s, x0 = cx - bw / 2, tx = x0 + r.pad[1] * s, fb = M.box(s, 800);
    const bl = top + r.pad[0] * s + (s * r.lh - fb.asc - fb.desc) / 2 + fb.asc;
    let g = `<rect class="pv-sc-capbg" x="${r1(x0)}" y="${r1(top)}" width="${r1(bw)}" height="${r1(h)}" rx="${r1((r.k ? 0.26 : 0.2) * s)}"/>`;
    const at = now - r.first;
    if (at >= 0 && at < r.words.length) {
      const pre = r.words.slice(0, at).join(' '), wx = tx + (at ? M.width(pre + ' ', s, 800, r.ls) : 0), ww = M.width(r.words[at], s, 800, r.ls), sp = 0.08 * s;
      g += `<rect class="pv-sc-now" x="${r1(wx - sp)}" y="${r1(bl - fb.asc - sp)}" width="${r1(ww + 2 * sp)}" height="${r1(fb.asc + fb.desc + 2 * sp)}" rx="${r1(0.14 * s + sp)}"/>`;
    }
    g += `<text class="pv-sc-cap${r.k ? ' pv-sc-k' : ''}" x="${r1(tx)}" y="${r1(bl)}" font-size="${r1(s)}" letter-spacing="${r3(r.ls * s)}">${r.words.map((wd, i) => `<tspan${i === at ? ' class="pv-sc-on"' : !r.k && /\d/.test(wd) ? ' class="pv-sc-hi"' : ''}>${esc(wd)}</tspan>`).join(' ')}</text>`;
    out.unshift(g); y = top - gap;
  }
  /* Wave 7 (playing frames only): the cue's arrival as the player animates .pl-cap (CUE_IN, 200 ms, origin at its bottom centre);
   * .18em is of the caption's own size */
  if (arrive != null) {
    const v = planAt({ kf: CUE_IN, d: 200, delay: 0, easing: EASE }, arrive * 200, { playing: true });
    const tf = String(v.transform || 'none').replace(/translateY\(([\d.-]+)em\)/, (m, e) => `translateY(${r3(Number(e) * size)}px)`);
    return `<g class="pv-sc-caption" style="transform-box:fill-box;transform-origin:50% 100%;opacity:${v.opacity};transform:${tf}">${out.join('')}</g>`;
  }
  return `<g class="pv-sc-caption">${out.join('')}</g>`;
}
const STILLS = new Map();
/* ---- Wave 7: a frame of the PLAYING cut, for the video file (js/export.js renderFrame; docs/WAVE7-BRIEF.md section 2) ----
 * The loop classes css/player.css animates (twinkle, float, drift, wobble, pulse, swing, steady, Earth's turn, the glows, the tide
 * bulge). In a playing frame each element carrying one is paused at its phase: its own delay (a star's stagger) less the time
 * into the scene, so an SVG drawn as an image (where a running animation is frozen at its first frame) shows that moment. */
export const LOOP_CLASSES = Object.freeze(['pv-anim-twinkle', 'pv-anim-float', 'pv-anim-drift', 'pv-anim-wobble', 'pv-anim-pulse', 'pv-anim-swing', 'pv-anim-steady', 'pv-spin', 'pv-sunhalo', 'pv-lampglow', 'pv-bulge']);
const LOOP_RE = new RegExp(`(?:^|\\s)(?:${LOOP_CLASSES.join('|')})(?:\\s|$)`);
function loopsAt(svg, sec) {
  return svg.replace(/<([a-zA-Z]+)(\s[^>]*?)(\/?)>/g, (m, tag, attrs, close) => {
    const cm = /\sclass="([^"]*)"/.exec(attrs); if (!cm || !LOOP_RE.test(cm[1])) return m;
    const sm = /\sstyle="([^"]*)"/.exec(attrs), dm = sm ? /animation-delay:\s*(-?[\d.]+)(m?s)/.exec(sm[1]) : null;
    const own = dm ? Number(dm[1]) * (dm[2] === 'ms' ? 0.001 : 1) : 0;
    let style = (sm ? sm[1] : '').replace(/animation-(?:delay|play-state):[^;]*;?/g, '').trim();
    if (style && !style.endsWith(';')) style += ';';
    style += `animation-play-state:paused;animation-delay:${r3(own - sec)}s`;
    return `<${tag}${sm ? attrs.replace(sm[0], ` style="${style}"`) : `${attrs} style="${style}"`}${close}>`;
  });
}
/* The punch (the player's punch()): 1.06 to 1 over 280 ms at each scene's start and 1.025 to 1 over 240 ms at each new sentence's
 * first caption, on the picture only, round the camera's origin. The newest one running wins, as in the page. Like the player when
 * Play is pressed at 0:00, the cut's very first frame has none (nor a caption arrival): it opens at rest. */
function punchAt(starts, cues, t, lead = 0) {
  let best = null;
  const consider = (at, scale, ms) => { if (at > 1e-6 && at <= t + 1e-6 && t + lead < at + ms / 1000 && (!best || at > best.at + 1e-6)) best = { at, scale, ms }; };
  starts.forEach((s) => consider(s, 1.06, 280));
  for (const c of cues) if (c.beat) consider(c.start, 1.025, 240);
  if (!best) return 1;
  return r3(best.scale + (1 - best.scale) * easeFn(EASE)(clamp((t + lead - best.at) / (best.ms / 1000), 0, 1)));
}
/* R61: an arrival (the punch, the caption's arrival, the label's slide-in, the hook's settle) begins on a frame of the file, and that
 * frame stays on screen for 1/30 s. The page shows an arrival's starting state for one screen refresh (about 1/60 s) and has moved
 * on by the next; a file frame holding it would hold it twice as long, a dim flash on every cut (Take B at 0:10.000 showed its
 * caption at 35 %). So in a playing frame each arrival is drawn as it is at the END of the frame's time on screen: the cut's frame
 * is its first step, never its starting state. Only the arrivals: which scene, which caption, the camera, the words and the beats
 * stay on the frame's own time ("the frame number is the clock"). FILE_FRAME is the file's frame (export.js EXPORT.fps = 30). */
export const FILE_FRAME = 1 / 30;
/* the label's slide-in is in the page's pixels: 8 px of the player's 395 px frame (css/player.css --pl-fw) in the drawing's units */
const CHIP_PX = 8 * W / 395;
/** One still frame of a take's cut at `sec` seconds, as the review player shows the cut paused there (captions on, safe-area
 *  guide off). Returns {svg, i, scene, start, sec, cue} (i: the scene on screen, start: when it starts; cue: the caption shown,
 *  or null), or null while the take has no storyboard. The svg is one 9:16 drawing, role="img" with its own label. */
/*  Options (Wave 7, a frame of the video file; without them nothing changes): motion: true ignores the device's Reduce motion
 *  setting; playing: true draws the moment as the PLAYING player shows it (short builds part way, loops at their phase, the punch,
 *  the label's slide-in, the caption's arrival), with the root class "pv pv-play" and no cache. frame (playing only, seconds,
 *  default FILE_FRAME = 1/30): how long the frame stays on screen; the arrivals are drawn as at its end (R61, see FILE_FRAME). */
export function stillAt(take, sec = 0, opts = {}) {
  if (!planned(take)) return null;
  const playing = !!opts?.playing, lead = playing ? clamp(Number(opts?.frame ?? FILE_FRAME) || 0, 0, 0.1) : 0;
  const scenes = take.scenes, starts = []; let total = 0;
  for (const s of scenes) { starts.push(total); total += Math.max(0.5, Number(s.dur) || 0); }
  const t = clamp(Number(sec) || 0, 0, total), rm = opts?.motion ? false : lessMotion();
  let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-6) i++;
  /* the words are measured in the page's font: a frame drawn before the font arrived is drawn again once it has */
  const fonts = typeof document !== 'undefined' && document.fonts ? document.fonts.status : '';
  const key = JSON.stringify([take.id, take.version, take.label, Math.round(t * 1000), rm, fonts, scenes.map(s => [s.id, s.text, s.dur, s.visual])]);
  if (!playing && STILLS.has(key)) return STILLS.get(key);
  const sc = scenes[i], durMs = Math.max(0.5, Number(sc.dur) || 0) * 1000, now = (t - starts[i]) * 1000, look = lookOf(take), hook = hookOf(take, i), cues = captionCues(take);
  const L = drawLayers(sc.visual?.kind, sc.visual?.params, sc.visual?.caption, { look, way: shotsOf(take)[i]?.way, hook });
  let bg = L.bg, fg = L.fg, camT = '';
  if (!rm) {
    /* the beats and the words where the scene's clock has them, and the camera where it has moved the picture */
    bg = bg.replace(/<g class="pv-b"([^>]*)>/g, (m, attrs) => { const p = beatPlan(dataOf(attrs), durMs); return `<g class="pv-b"${attrs} style="${p.origin ? `transform-box:view-box;transform-origin:${p.origin[0]}px ${p.origin[1]}px;` : ''}${styleOf(planAt(p, now, { playing }))}">`; });
    const WRE = /<g class="(pv-w(?: pv-w-\w+)?)"([^>]*)>/g, blocks = [...fg.matchAll(WRE)].map(m => wordInfo(m[1], dataOf(m[2])));
    const plan = wordPlan(blocks, durMs, i === 0, (wd) => saidIn(cues, i, starts[i], wd)); let k = 0;
    fg = fg.replace(WRE, (m, cls, attrs) => `<g class="${cls}"${attrs} style="${styleOf(planAt(plan[k++], now, { playing }))}">`);
    const [c0, c1] = cameraOf(take, i), cp = easeFn(CAM_EASE)(clamp(now / durMs, 0, 1)), cam = c0.map((v, n) => v + (c1[n] - v) * cp);
    camT = `translate(${CAM_O[0]} ${r1(CAM_O[1])}) scale(${r3(cam[0])}) translate(${r1(cam[1] / 100 * W - CAM_O[0])} ${r1(cam[2] / 100 * H - CAM_O[1])})`;
  }
  /* the picture's own svg sits inside the frame's: only the frame is named for a screen reader */
  const inner = (s) => s.replace(/ role="img"/, '').replace(/ aria-label="[^"]*"/, ' aria-hidden="true"').replace('<svg ', `<svg width="${W}" height="${H}" `);
  let ci = cues.findIndex(x => x.start <= t && t < x.end);
  if (ci < 0 && cues.length && t >= total - 1e-6) ci = cues.length - 1;
  const cue = cues[ci] || null, M = textMeasure(), label = sceneLabel(take, i);
  const aria = `Frame at ${formatTime(t)} of Take ${take.label || ''}: scene ${i + 1}${label ? ', ' + label : ''}${cue ? `, caption “${cue.text}”` : ''}. Drawn by Tubeline.`;
  if (playing) {
    /* Wave 7: the moment as the playing player shows it. Loops paused at their phase (time into the scene); the punch round the
     * camera; the label's slide-in (the hook's settle); the caption's arrival. Under Reduce motion without motion: true, only the
     * paused frame's rules apply (nothing moves), as in the page. */
    let pic = `<g${camT ? ` transform="${camT}"` : ''}>${inner(rm ? bg : loopsAt(bg, now / 1000))}</g>`, chip = '', arrive = null;
    if (!rm) {
      const ps = punchAt(starts, cues, t, lead);
      if (ps !== 1) pic = `<g transform="translate(${CAM_O[0]} ${r1(CAM_O[1])}) scale(${ps}) translate(${-CAM_O[0]} ${r1(-CAM_O[1])})">${pic}</g>`;
      if (label) {
        const [kf, d] = i === 0 ? OPEN_IN : CHIP_IN, v = planAt({ kf, d, delay: 0, easing: EASE }, now + lead * 1000, { playing: true });
        const tf = String(v.transform || 'none').replace(/translateX\(([\d.-]+)px\)/, (m, x) => `translateX(${r3(Number(x) * CHIP_PX / 8)}px)`);
        chip = `transform-box:fill-box;transform-origin:center;transform:${tf}`;
      }
      if (cue && cue.start > 1e-6 && t + lead - cue.start < 0.2) arrive = clamp((t + lead - cue.start) / 0.2, 0, 1);
    }
    const svg = `<svg class="pv pv-play pv-look-${lookOf(take)}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(aria)}" preserveAspectRatio="xMidYMid slice">`
      + `<rect width="${W}" height="${H}" fill="#05060C"/>${pic}${inner(rm ? fg : loopsAt(fg, now / 1000))}${label ? stillChip(label, M, chip) : ''}${cue ? stillCaption(cue, t, M, arrive) : ''}</svg>`;
    return { svg, i, scene: sc, start: starts[i], sec: t, cue };
  }
  const svg = `<svg class="pv pv-still pv-look-${lookOf(take)}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(aria)}" preserveAspectRatio="xMidYMid slice">`
    + `<rect width="${W}" height="${H}" fill="#05060C"/><g${camT ? ` transform="${camT}"` : ''}>${inner(bg)}</g>${inner(fg)}${label ? stillChip(label, M) : ''}${cue ? stillCaption(cue, t, M) : ''}</svg>`;
  const out = { svg, i, scene: sc, start: starts[i], sec: t, cue };
  STILLS.set(key, out); if (STILLS.size > 24) STILLS.delete(STILLS.keys().next().value);
  return out;
}

/** Mount the review player in `el`. Returns controls. Never calls the network.
 *  fit() -> {top, bottom, all, maxWidth}: the part of the window the frame must fit in, with everything above and below it (all)
 *  or only its label, seek bar and play buttons; maxWidth: how wide the player may be (the scene list goes beside the frame
 *  only when it fits). onLayout({fw, wide, width}) is told the frame's width whenever it changes. */
/*  R28: onRetry(takeId, stage) and stepName(stage): a take that stopped at a step says so on the frame ("Take C stopped at
 *  Visuals"), with the step's error and one Retry button (onRetry runs it: the page owns the store). Without onRetry the frame
 *  says where to retry instead. */
export function mountPlayer(el, { video = null, takes = [], takeId = '', doc = null, onState = null, fit = null, onLayout = null, cutKept = null, onRetry = null, stepName = null } = {}) {
  ensureCss();
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
  /* voice: 'unknown' (not tried yet) | 'ok' (speech started) | 'silent' (never started) | 'blocked' (browser wants a press) | 'none' (no voice on this device) */
  const st = { takeId: takeId || takes[0]?.id || '', idx: 0, t: 0, playing: false, muted: PREFS.muted, captions: PREFS.captions, safe: PREFS.safe, big: PREFS.big, speed: PREFS.speed, dragging: false, voice: synth ? 'unknown' : 'none', retry: false, testing: false };
  let noVoice = false, shownVoiceKey = null, take = null, starts = [], total = 0, cues = [], shots = [], voices = [], gen = 0, speechDone = true, holdSince = 0, timer = 0, last = 0, lastEmit = 0, shownKey = '', shownCue = -2, shownWord = -2, capWords = [], destroyed = false, startTimer = 0, noVoiceTimer = 0, wide = null, ro = null, fw = 0, fx = null, noteHold = { key: '', h: 0 };
  const uid = nid();

  el.innerHTML = `<section class="pl" role="region" aria-label="Review player" aria-roledescription="video player">
  <div class="pl-head"><span class="pl-now"></span><button type="button" class="pl-voice" data-a="voice"><span class="pl-voice-t"></span></button></div>
  <div class="pl-main">
    <div class="pl-col">
      <div class="pl-stage" tabindex="0" role="group" aria-roledescription="video frame" aria-label="Video frame" aria-describedby="${uid}-keys">
        <div class="pl-visual"></div>
        <div class="pl-resume" hidden><span class="pl-resume-t"></span><button type="button" class="pl-link" data-a="restart" hidden>Start from 0:00</button></div>
        <span class="pl-chip" aria-hidden="true" hidden></span>
        <div class="pl-capwrap"><p class="pl-cap" aria-live="off"></p></div>
        <div class="pl-nowords" hidden><span class="pl-nowords-t"></span><button type="button" class="pl-link" data-a="cc-on">Turn captions on</button></div>
        <div class="pl-safe" aria-hidden="true" hidden><div class="pl-safe-words"></div><div class="pl-safe-cap"></div><div class="pl-safe-z pl-safe-top"><span class="pl-safe-t1">Kept clear: top 10%</span><span class="pl-safe-t2">Kept clear: top 10% and bottom 20%</span></div><div class="pl-safe-z pl-safe-right"></div><div class="pl-safe-z pl-safe-bot"><span class="pl-safe-b1">Kept clear: bottom 20%</span></div></div>
        <div class="pl-over" hidden><div class="pl-over-in"><strong class="pl-over-h"></strong><span class="pl-over-p"></span><span class="pl-over-n"></span><button type="button" class="btn btn-primary btn-sm pl-over-act" data-a="retry" hidden></button></div></div>
        <span class="pl-hint" aria-hidden="true">${ICON.play}<span>Tap to play</span></span>
        <div class="pl-dock" role="group" aria-label="Play controls, over the frame's bottom band" hidden></div>
      </div>
      <div class="pl-seek" role="slider" tabindex="0" aria-label="Position in the cut" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-describedby="${uid}-seekkeys">
        <div class="pl-track"><div class="pl-fill"></div><div class="pl-ticks"></div><div class="pl-knob"></div></div>
      </div>
      <div class="pl-ctrls">
        <button type="button" class="pl-btn" data-a="prev" aria-label="Previous scene" title="Previous scene (Left arrow)">${ICON.prev}</button>
        <button type="button" class="pl-btn pl-btn-main" data-a="play" aria-label="Play" title="Play (Space)">${ICON.play}</button>
        <button type="button" class="pl-btn" data-a="next" aria-label="Next scene" title="Next scene (Right arrow)">${ICON.next}</button>
        <span class="pl-time" aria-hidden="true">0:00 / 0:00</span>
        <span class="pl-sp"></span>
        <button type="button" class="pl-btn" data-a="mute" aria-pressed="false" aria-label="Mute narration" title="Mute narration (M)">${ICON.vol}</button>
        <button type="button" class="pl-btn" data-a="cc" aria-pressed="true" aria-label="Captions" title="Captions on or off (C)">${ICON.cc}</button>
      </div>
      <div class="pl-tools">
        <button type="button" class="pl-tool" data-a="safe" aria-pressed="false" aria-label="Safe area" title="Show where words may go">${ICON.safe}<span>Safe area</span></button>
        <label class="pl-tool pl-speed" title="Watching speed: only for watching here. The take's narration speed is set under Request changes."><span class="pl-sr">Watching speed</span><select data-a="speed" aria-label="Watching speed, only for watching (does not change the take)">${SPEEDS.map(s => `<option value="${s}"${s === PREFS.speed ? ' selected' : ''}>${s}× speed</option>`).join('')}</select></label>
        <button type="button" class="pl-tool" data-a="list" aria-expanded="false" aria-controls="${uid}-scenes" aria-label="Scenes">${ICON.list}<span>Scenes</span></button>
        <button type="button" class="pl-tool pl-big" data-a="big" aria-pressed="false" hidden title="Make the frame as wide as the screen, to judge the captions at about their real size">${ICON.big}<span>Bigger</span></button>
      </div>
    </div>
    <div class="pl-side">
      <p class="pl-note"></p>
      <div class="pl-listhead"><span class="pl-sceneof"></span></div>
      <ol class="pl-scenes" id="${uid}-scenes" aria-label="Scenes" hidden></ol>
      <p class="pl-sr" id="${uid}-keys">Keys: Space plays or pauses, Left and Right arrows change scene, M mutes, C turns captions on or off.</p>
      <p class="pl-sr pl-live" role="status" aria-live="polite"></p>
      <p class="pl-sr" id="${uid}-seekkeys">Arrow keys move 1 second, Page Up and Page Down 5 seconds, Home goes to the start and End to the end. Space plays or pauses.</p>
    </div>
  </div>
</section>`;
  const root = el.querySelector('.pl'), q = (s) => root.querySelector(s);
  const E = { chip: q('.pl-chip'), now: q('.pl-now'), head: q('.pl-head'), voice: q('.pl-voice'), voiceT: q('.pl-voice-t'), resume: q('.pl-resume'), resumeT: q('.pl-resume-t'), restart: q('[data-a=restart]'), stage: q('.pl-stage'), vis: q('.pl-visual'), cap: q('.pl-cap'), capwrap: q('.pl-capwrap'),
    over: q('.pl-over'), overIn: q('.pl-over-in'), overH: q('.pl-over-h'), overP: q('.pl-over-p'), overN: q('.pl-over-n'), retry: q('[data-a=retry]'), dock: q('.pl-dock'), safe: q('.pl-safe'), main: q('.pl-main'), col: q('.pl-col'), ctrls: q('.pl-ctrls'),
    seek: q('.pl-seek'), fill: q('.pl-fill'), ticks: q('.pl-ticks'), knob: q('.pl-knob'), time: q('.pl-time'), sceneof: q('.pl-sceneof'), note: q('.pl-note'), list: q('.pl-scenes'),
    nowords: q('.pl-nowords'), nowordsT: q('.pl-nowords-t'), live: q('.pl-live'),   /* a class, not data-live: Studio finds its own status line by [data-live] */
    play: q('[data-a=play]'), prev: q('[data-a=prev]'), next: q('[data-a=next]'), mute: q('[data-a=mute]'), cc: q('[data-a=cc]'), safeBtn: q('[data-a=safe]'), speed: q('[data-a=speed]'), listBtn: q('[data-a=list]'), bigBtn: q('[data-a=big]') };
  let listOpen = false;

  /* ---- layout: a phone-shaped frame as big as the window allows. The frame and its play buttons always fit in the part of the
   * window fit() gives (default: the whole window); on a wide area the scene list sits beside it, so choosing a scene never moves
   * the picture. ---- */
  let laying = false, phoneTools = null;
  const MIN_FW = 292;   // px: the play buttons, the time and the sound and caption buttons in one row
  /* R27: on a computer the frame itself may be narrower than that row (down to FRAME_MIN), centred in a column that keeps the row
   * whole (--pl-colw): at 1280 x 800 the 292px frame with its buttons and tools ran 35px past the window, so Studio let the
   * player scroll away and the left half of the screen went blank beside the final checks. */
  const FRAME_MIN = 216;
  /* where a jump puts the top of the player: under the top bar (the page's scroll padding) */
  const jumpTop = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 72;
  /* R26: on phones the tools row holds four: Safe area, the watching speed in short words ("1×"), Scenes and Bigger */
  function phoneRow(phone) {
    if (phone === phoneTools) return; phoneTools = phone;
    for (const o of E.speed.options) o.textContent = phone ? `${o.value}×` : `${o.value}× speed`;
    E.bigBtn.hidden = !phone; root.classList.toggle('is-phone', phone); paintButtons();
  }
  function layout() {
    if (destroyed || laying) return; laying = true;
    try {
      const vw = window.innerWidth || 1024, vh = window.innerHeight || 800, cw = root.clientWidth || el.clientWidth || vw, phone = vw < 760;
      phoneRow(phone);
      let F = null; try { F = typeof fit === 'function' ? fit() : null; } catch (e) { console.warn('player fit()', e); }
      const top = Number.isFinite(F?.top) ? F.top : 8, bottom = Number.isFinite(F?.bottom) ? F.bottom : vh - 8, all = F ? F.all !== false : !phone;
      /* R25: fit() may ask for the tools row (Safe area, speed, Scenes) to fit too, under the play buttons: on a phone they sat
       * under the tab bar until you scrolled. The end of what must fit is then the whole column, not only the play buttons. */
      const endEl = all || F?.tools === true ? E.col : E.ctrls;
      const maxW = Number.isFinite(F?.maxWidth) ? F.maxWidth : null, room = Math.max(180, maxW != null ? maxW : cw), SIDE = maxW != null ? 256 : 236;
      /* on a computer the play buttons always have their whole row (a narrower row let them spill over the page beside it): the
       * column is never narrower than MIN_FW, and the frame inside it is as big as the height allows, down to FRAME_MIN (R27); if
       * the note under the frame would then not fit too, it is the note that goes below the fold, never the frame or its buttons */
      const minW = phone ? 180 : FRAME_MIN, colMin = phone ? 0 : MIN_FW, maxF = phone ? Math.max(180, cw) : 460;
      const colOf = (f) => Math.max(f, colMin);
      /* what sits around the frame, measured as drawn now: its label row, then the seek bar and play buttons (and on a computer
       * the tools and, when asked, the note under them) */
      const around = (note) => {
        const stH = E.stage.offsetHeight, headH = (E.head.offsetHeight || 32) + 12;
        if (!stH) return phone ? 152 : 132;
        if (!all) return headH + (endEl.getBoundingClientRect().bottom - E.stage.getBoundingClientRect().bottom);
        return headH + E.col.offsetHeight - stH + (note ? (E.note.offsetHeight || 0) + 12 : 0);
      };
      const byHeight = (a) => Math.floor(Math.max(200, bottom - top - a) * 9 / 16);
      let moved = false;
      const apply = (f, w) => {
        if (Math.abs(f - fw) < 1 && w === wide) return false;
        fw = f; root.style.setProperty('--pl-fw', f + 'px');
        if (colMin) root.style.setProperty('--pl-colw', colOf(f) + 'px'); else root.style.removeProperty('--pl-colw');
        if (w !== wide) { wide = w; root.classList.toggle('is-wide', w); paintList(); }
        return (moved = true);
      };
      /* R21: decided from this window alone, never from the last layout. The scene list goes beside the frame whenever there is
       * room for the smallest frame and the list; the frame is then as big as the height allows. (It used to weigh the frame it
       * had last time, so after a phone-sized pass a 1280 x 820 window could keep the list under a frame measured at another
       * width, taller than the window: the player then scrolled away and "Play from" jumped the page to the top.) */
      const side = !phone && room >= colOf(minW) + SIDE;
      /* R26: "Bigger" on a phone: the frame as wide as the screen allows, sized to fit between the top bar and the tab bar on its
       * own (the play buttons are then under it; tapping the frame plays). A critic found the usual frame, sized so its play
       * buttons and tools fit too, about 56% of a phone's width: small for judging how the captions read. */
      /* R28: the seek bar and play buttons sit on the frame then (dockCtrls), and the tools row under it (Safe area, speed, Scenes
       * and Bigger itself, to go back) fits too, so nothing you need while watching is below the fold */
      if (phone && st.big && !all) {
        const toolsH = (q('.pl-tools')?.offsetHeight || 44) + 8;
        apply(Math.round(clamp(Math.floor(Math.max(200, bottom - jumpTop() - (E.head.offsetHeight || 32) - 12 - toolsH) * 9 / 16), minW, maxF)), false);
        if (moved) { try { onLayout?.({ fw, wide, width: fw }); } catch (e) { console.error(e); } }
        if (shownCue >= -1) fitCaption();
        return;
      }
      for (let pass = 0; pass < 3; pass++) {
        let f = byHeight(around(false));
        if (!side && all && !phone) { const withNote = byHeight(around(true)); if (withNote >= minW) f = withNote; }   // the note in view too, when it fits
        f = Math.min(clamp(f, minW, maxF), side ? room - SIDE : room);
        if (!apply(Math.round(f), side)) break;
      }
      /* then measured as drawn: if the label, frame and buttons (and on a computer the tools) still run past the space, the
       * frame is made smaller until they fit, down to its smallest size */
      for (let pass = 0; pass < 2; pass++) {
        const end = endEl.getBoundingClientRect().bottom, need = end - E.head.getBoundingClientRect().top, over = need - (bottom - top);
        if (!(over > 1) || fw <= minW || !E.stage.offsetHeight) break;
        apply(Math.max(minW, Math.floor(fw - over * 9 / 16) - 1), side);
      }
      if (moved) { try { onLayout?.({ fw, wide, width: (wide ? SIDE : 0) + colOf(fw) }); } catch (e) { console.error(e); } }
      if (shownCue >= -1) fitCaption();
    } finally { laying = false; }
  }
  function paintList() {
    const show = wide || listOpen, ok = planned(take);
    E.list.hidden = !show; E.listBtn.hidden = !!wide; E.listBtn.setAttribute('aria-expanded', String(!!show));
    q('.pl-listhead').hidden = !show;
    if (show) { E.list.querySelectorAll('.pl-scene').forEach((b, i) => { if (ok && i === st.idx) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); keepRowInView(); }
  }
  /* keep the current row in view by scrolling the list itself, never the page */
  function keepRowInView() {
    const cur = E.list.querySelector('[aria-current]');
    if (cur && !E.list.hidden && E.list.scrollHeight > E.list.clientHeight + 1) { const lr = E.list.getBoundingClientRect(), cr = cur.getBoundingClientRect(); if (cr.top < lr.top || cr.bottom > lr.bottom) E.list.scrollTop += cr.top - lr.top - 8; }
  }

  /* ---- voice ---- */
  const uiVoice = () => { const v = doc?.ui?.voice; return typeof v === 'string' ? { name: v } : (v && typeof v === 'object' ? v : {}); };
  /* A take plays with the voice and speed saved on it (what its steps and "Where everything came from" say). The voice chosen in
   * Settings is used only before any take exists. An empty name means this device's default voice. */
  const takeVoice = () => { const v = take ? (take.voice || {}) : uiVoice(); return { name: String(v.name || ''), rate: Number(v.rate) > 0 ? Number(v.rate) : 1 }; };
  const deviceDefault = () => voices.find(v => v.default && /^en/i.test(v.lang)) || voices.find(v => v.default) || voices.find(v => /^en/i.test(v.lang)) || voices[0] || null;
  const pickVoice = () => { const want = takeVoice().name; return (want && voices.find(v => v.name === want)) || deviceDefault(); };
  /* speak when the voice is untried or known to work; after a failure, only when a press asked to try again */
  const voiceOn = () => !!synth && !st.muted && (st.voice === 'unknown' || st.voice === 'ok' || st.retry);
  const rate = () => clamp(takeVoice().rate * st.speed, 0.5, 4);
  function loadVoices() {
    const was = `${st.voice}|${pickVoice()?.name || ''}`;
    voices = synth ? synth.getVoices() : [];
    if (voices.length && noVoice) { noVoice = false; shownVoiceKey = voiceKey(); st.voice = voiceFor(); }
    /* the list can arrive after the take is shown: the voice it names may only now be known, so read what was found for it */
    else if (voices.length && !st.testing && voiceKey() !== shownVoiceKey) { shownVoiceKey = voiceKey(); st.voice = voiceFor(); st.retry = false; }
    paintNote();
    if (take && `${st.voice}|${pickVoice()?.name || ''}` !== was) { paintButtons(); emit(true); }
  }
  /** What this tab learned about the voice, kept so the next player (and Studio's final checks) can say it before Play. */
  function heard(kind) { st.voice = kind; if (kind === 'ok' || kind === 'silent') { PREFS.heard[voiceKey()] = kind; savePrefs(); } }
  /* what is known about this take's voice on this device: 'none' when the device has no voice at all, else what was found for
   * that voice in this tab, else 'unknown' (not tried yet). R21: kept per voice, not per take: whether this device can speak a
   * voice is about the device and the voice, so Take A, using the same voice as Take B, says what Take B found (it used to say
   * "not heard yet" after Take B had found the voice silent). Keyed by the voice this device actually uses (a take naming no
   * voice and a take naming the device's default voice share it); takes with different voices are still told apart. */
  const voiceKey = () => `voice|${pickVoice()?.name || takeVoice().name}`;
  const voiceFor = () => !synth || noVoice ? 'none' : PREFS.heard[voiceKey()] || 'unknown';
  function voiceFailed(kind) {
    if (destroyed) return;
    heard(kind); st.retry = false; st.testing = false; gen++; speechDone = true; clearTimeout(startTimer);
    if (synth && (synth.speaking || synth.pending)) synth.cancel();
    paintNote(); paintButtons(); emit(true);
  }
  /* R24: whether the take on screen has its narration made for some version (its Narration step has run), and a cut that plays
   * now. A critic saw "No voice: captions only" and "Narration could not play on this device" beside Take C, stopped at Visuals
   * before its narration was made: about this device, it read as a fault of the take. With no cut to play, the device's voice is
   * said in plain device words, and the take's own state first. */
  const narrMade = () => !!take && (take.stages?.narration?.version || 0) > 0;
  const cutPlays = () => !!take && planned(take) && !blocked();
  function paintNote() {
    if (destroyed) return;
    const fail = st.voice === 'silent' || st.voice === 'none';
    const devWords = st.voice === 'none' ? 'this device has no browser voice' : 'the browser voice did not play on this device';
    /* "captions only" is said only while the captions are on (R23: with them off it said "captions only" over "no words") */
    const voice = fail && take && !cutPlays() ? (narrMade()
        ? `<span class="pl-note-k">This device: no voice here</span><span class="pl-note-v">About this device, not Take ${esc(take.label)}: ${devWords}. Once its cut is ready, it plays here with ${st.captions ? 'captions only' : 'no words while captions are off'}.</span>`
        : `<span class="pl-note-k">Take ${esc(take.label)}: no narration yet</span><span class="pl-note-v">Its Narration step has not finished yet. About this device, not the take: ${devWords}, so takes play here with ${st.captions ? 'captions only' : 'no words while captions are off'}.</span>`)
      : fail ? `<span class="pl-note-k pl-note-warn" role="status">Narration could not play on this device${st.captions ? ': captions only' : ''}</span>`
      : st.voice === 'blocked' ? `<span class="pl-note-k pl-note-warn" role="status">The browser held back its voice: press Play to hear it.${st.captions ? ' Captions meanwhile' : ''}</span>`
      : (() => { const v = pickVoice(), tv = takeVoice(), sp = tv.rate === 1 ? 'normal speed' : `${tv.rate}× speed`;
        const who = !tv.name ? `this device's default voice${v ? ' (' + esc(v.name) + ')' : ''}` : v && v.name === tv.name ? esc(v.name) : `${esc(tv.name)} is not on this device: ${esc(v?.name || 'the default voice')} instead`;
        const yet = st.voice === 'unknown' && !st.muted ? ' · not heard yet on this device: press Play or Test the voice' : '';
        return `<span class="pl-note-k">Browser voice for the demo, not ElevenLabs</span><span class="pl-note-v" data-voice="${esc(v?.name || '')}">${take ? 'Take ' + esc(take.label) + ': ' : ''}${who}, ${sp}${st.muted ? ' · muted' : ''}${yet}</span>`; })();
    paintVoice(); paintNoWords();
    const nw = take && !cutPlays() ? '' : noWordsWhy();   // with no cut to play, the voice line above says it (R24)
    E.note.innerHTML = `${voice}${nw ? `<span class="pl-note-k pl-note-warn">Captions are off: ${esc(nw.replace(/^[^,]*, so /, '').replace(/\.$/, ''))}</span>` : ''}<span class="pl-note-v">Pictures drawn by Tubeline for the demo · no music</span>${st.safe ? `<span class="pl-note-v pl-note-safe">Safe area (Tubeline's rule): captions, the words on each picture and the things drawn on it stay out of the shaded edges, the top 10%, the bottom 20% and the right 15%, which are left for the apps' own buttons and text. <span class="pl-key pl-key-w">Blue outline</span>: where words on the picture go (a scene's label or title sits just above it). <span class="pl-key pl-key-c">Green outline</span>: where captions go.</span>` : ''}`;
    holdNote();
  }
  /* R39: the note above the scene list keeps its height when its words get shorter on their own (the voice was heard, so "not heard
   * yet on this device: press Play or Test the voice" goes): the list under it jumped up about 60 px while the take played, under
   * a pointer reaching for a scene. It is measured afresh for another take or version, another width, and when the owner turns
   * the safe area, captions or sound on or off himself (the change is then his own, right where he pressed). */
  function holdNote() {
    const n = E.note; if (!n) return;
    const key = [take?.id || '', take?.version || 0, st.safe, st.captions, st.muted, Math.round(n.clientWidth)].join('|');
    if (key !== noteHold.key) noteHold = { key, h: 0 };
    n.style.minHeight = ''; const h = n.offsetHeight; if (!h) return;
    if (h < noteHold.h) n.style.minHeight = `${noteHold.h}px`; else noteHold.h = h;
  }
  /** Why the take now plays with no words at all, or '' (R23): captions off while there is no voice to hear (none on this device,
   *  silent, held back by the browser, or muted). */
  function noWordsWhy() {
    if (st.captions) return '';
    const k = !synth || st.voice === 'none' ? 'none' : st.voice;
    if (k === 'none') return 'This device has no voice for the narration, so the take now plays with no words.';
    if (k === 'silent') return 'Narration could not play on this device, so the take now plays with no words.';
    if (k === 'blocked') return 'The browser is holding back its voice, so the take plays with no words until it speaks.';
    if (st.muted) return 'Narration is muted, so the take now plays with no words.';
    return '';
  }
  /** The warning on the frame (in the caption band, where the words would be) and on the Captions button. Not part of the video. */
  function paintNoWords() {
    if (destroyed) return;
    const why = noWordsWhy(), k = !synth || st.voice === 'none' ? 'none' : st.voice;
    const short = !why ? '' : k === 'none' || k === 'silent' ? 'No voice and captions off: no words' : k === 'blocked' ? 'Voice held back and captions off: no words' : 'Muted and captions off: no words';
    const shown = !!why && !(take && !cutPlays());   // no warning over the "not made yet" notice (R24)
    E.nowords.hidden = !shown; if (E.nowordsT.textContent !== short) E.nowordsT.textContent = short;
    root.classList.toggle('no-words', shown);
    const soundless = st.muted || ['none', 'silent', 'blocked'].includes(k);
    E.cc.title = soundless ? 'Captions on or off (C). There is no voice to hear, so captions are the only words.' : 'Captions on or off (C)';
  }
  let liveTimer = 0;
  /** Said to screen readers once (the player's own status line). */
  function say(msg) { if (!E.live) return; E.live.textContent = ''; clearTimeout(liveTimer); liveTimer = setTimeout(() => { if (!destroyed) E.live.textContent = msg; }, 30); }
  /* Above the frame, always in view: whether this device's voice was heard. A press tests it (or tries again) before you play. */
  function paintVoice() {
    if (destroyed) return;
    const name = pickVoice()?.name || '', k = !synth || st.voice === 'none' ? 'none' : st.testing ? 'testing' : st.muted ? 'muted' : st.voice;
    let [text, full, cls] = {
      none: ['No voice: captions only', 'This device has no voice for the narration, so the take plays with captions only.', 'warn'],
      silent: ['No voice: captions only', 'Narration could not play on this device, so the take plays with captions only. Press to try the voice again.', 'warn'],
      blocked: ['Voice held back', 'The browser held back its voice. Press to let it speak.', 'warn'],
      testing: ['Listening…', 'Testing this device\'s voice.', 'info'],
      muted: ['Narration muted', 'Narration is muted. Press to turn it back on.', 'idle'],
      ok: ['Voice plays', `Narration played on this device${name ? ' (' + name + ')' : ''}. Press to hear it again.`, 'ok'],
      unknown: ['Test the voice', 'Narration has not been heard on this device yet. Press to test the voice; if it cannot play, the take plays with captions only.', 'idle']
    }[k] || ['Test the voice', 'Press to test the voice.', 'idle'];
    /* with captions off there are no words at all: the button does not say "captions only" (R23) */
    if (!st.captions && (k === 'none' || k === 'silent')) { text = 'No voice, captions off'; full = full.replace('plays with captions only', 'plays with no words, as captions are off'); }
    /* R24: a take with no cut to play yet (being made, stopped, or its narration not made): the button speaks about this device
     * only, in a quiet colour, so it never reads as a fault of the take */
    if ((k === 'none' || k === 'silent') && take && !cutPlays()) {
      text = 'This device: no voice';
      full = (k === 'none' ? 'This device has no browser voice.' : 'The browser voice did not play on this device. Press to try it again.') + ` About this device, not Take ${take.label}${narrMade() ? '' : ', whose narration is not made yet'}.`;
      cls = 'idle';
    }
    if (E.voiceT.textContent !== text) E.voiceT.textContent = text;
    /* the name starts with the words on the button (what a voice-control user says), then the full sentence */
    E.voice.className = 'pl-voice pl-voice-' + cls; E.voice.title = full; E.voice.setAttribute('aria-label', `${text.replace(/…$/, '')}. ${full}`);
    E.voice.disabled = k === 'none' || k === 'testing';
  }
  function testVoice() {
    if (destroyed || !synth) return;
    if (st.muted) { setMuted(false); if (st.playing) return; }
    if (st.playing) return;
    cancelSpeech(); st.retry = true; st.testing = true; paintNote();
    const g = gen, v = pickVoice(); let started = false;
    const u = new SpeechSynthesisUtterance(take ? `This is the voice for Take ${take.label}.` : 'This is the voice for the demo.');
    if (v) { try { u.voice = v; u.lang = v.lang; } catch { /* the browser's default */ } } u.rate = rate();
    u.onstart = () => { if (g !== gen) return; started = true; clearTimeout(startTimer); st.testing = false; st.retry = false; heard('ok'); paintNote(); emit(true); };
    u.onend = () => { if (g === gen && st.testing) { st.testing = false; paintNote(); } };
    u.onerror = (e) => { if (g !== gen || e.error === 'interrupted' || e.error === 'canceled') return; voiceFailed(e.error === 'not-allowed' ? 'blocked' : 'silent'); };
    try { if (synth.paused) synth.resume(); } catch { /* nothing to resume */ }
    synth.speak(u);
    startTimer = setTimeout(() => { if (g === gen && !started) voiceFailed('silent'); }, START_WAIT);
  }
  function cancelSpeech() { gen++; speechDone = true; clearTimeout(startTimer); st.testing = false; if (synth && (synth.speaking || synth.pending)) synth.cancel(); }
  /** Speak scene i from `offset` seconds in (drops the words already passed, in proportion). */
  function speakFrom(i, offset = 0) {
    cancelSpeech(); if (!voiceOn() || !take) return;
    const sc = take.scenes[i]; if (!sc) return;
    const words = String(sc.text || '').split(/\s+/).filter(Boolean), skip = Math.min(words.length, Math.round(words.length * clamp(offset / Math.max(0.5, sc.dur), 0, 1)));
    const text = applyPronunciations(words.slice(skip).join(' '), take.pronunciations);
    if (!text.trim()) return;
    const chunks = sentencesOf(text).reduce((a, s) => { if (a.length && (a[a.length - 1] + ' ' + s).length < 220) a[a.length - 1] += ' ' + s; else a.push(s); return a; }, []);
    const g = gen, v = pickVoice(), r = rate(); let started = false; speechDone = false; holdSince = 0;
    try { if (synth.paused) synth.resume(); } catch { /* nothing to resume */ }
    chunks.forEach((c, n) => {
      const u = new SpeechSynthesisUtterance(c.trim()); if (v) { try { u.voice = v; u.lang = v.lang; } catch { /* a voice object the browser will not take: use its default */ } } u.rate = r;
      u.onstart = () => { if (g !== gen) return; started = true; clearTimeout(startTimer); if (st.voice !== 'ok' || st.retry) { heard('ok'); st.retry = false; paintNote(); emit(true); } };
      if (n === chunks.length - 1) u.onend = () => { if (g !== gen) return; speechDone = true; if (st.playing && st.idx === i) toScene(i + 1, 0, true); };
      u.onerror = (e) => { if (g !== gen || e.error === 'interrupted' || e.error === 'canceled') return; voiceFailed(e.error === 'not-allowed' ? 'blocked' : 'silent'); };
      synth.speak(u);
    });
    /* the honest check: if the browser has not started speaking soon, say so and carry on with captions only */
    startTimer = setTimeout(() => { if (g === gen && !started && st.playing && !st.muted) voiceFailed('silent'); }, START_WAIT);
  }

  /* ---- data ---- */
  function load(id) {
    take = takes.find(x => x.id === id) || takes[0] || null; st.takeId = take?.id || '';
    /* another take, or this take with another voice: what was found for that one (never what the last take found) */
    if (voiceKey() !== shownVoiceKey) { shownVoiceKey = voiceKey(); st.voice = voiceFor(); st.retry = false; st.testing = false; }
    const ok = planned(take), sc = ok ? take.scenes : []; starts = []; total = 0; for (const s of sc) { starts.push(total); total += Math.max(0.5, Number(s.dur) || 0); }
    cues = ok ? captionCues(take) : []; shownCue = -2; shots = ok ? shotsOf(take) : [];
    root.setAttribute('aria-label', take ? `Review player: Take ${take.label}${take.angle ? ', ' + take.angle : ''}` : 'Review player');
    E.stage.setAttribute('aria-label', take ? `Take ${take.label} video frame` : 'Video frame');
    E.now.innerHTML = take ? `<span class="pl-now-l" aria-hidden="true">${esc(take.label)}</span><span class="pl-now-txt"><strong>Take ${esc(take.label)}</strong> <span class="pl-now-v">· version ${esc(String(take.version))}${take.angle ? ' · ' + esc(take.angle) : ''}</span></span>` : '';
    E.now.title = take ? `Take ${take.label}, version ${take.version}${take.angle ? ': ' + take.angle : ''}` : '';
    E.seek.setAttribute('aria-valuemax', String(Math.floor(total + 1e-6)));
    E.ticks.innerHTML = total ? starts.slice(1).map(s => `<i style="left:${(s / total * 100).toFixed(3)}%"></i>`).join('') : '';
    /* R25: each scene button carries its name itself ("Scene 3, Earth keeps its orbit, at 0:09"): its words sit in three parts
     * inside it, and an accessibility tree that reads only a button's own label listed nine unnamed buttons */
    E.list.innerHTML = ok ? sc.map((s, i) => `<li><button type="button" class="pl-scene" data-i="${i}" aria-label="${esc(`Scene ${i + 1}, ${s.visual?.caption || firstWords(s.text)}, at ${formatTime(starts[i])}`)}"><span class="pl-scene-n">${i + 1}</span><span class="pl-scene-t">${esc(s.visual?.caption || firstWords(s.text))}</span><span class="pl-scene-d">${formatTime(starts[i])}</span></button></li>`).join('')
      : `<li class="pl-scene-empty">The scene list appears once the storyboard step is done.</li>`;
    E.sceneof.textContent = ok ? `${sc.length} scenes · ${formatTime(total)}` : 'Scenes';
    paintNote(); paintOver();
  }
  const firstWords = (t) => { const w = String(t || '').split(/\s+/).slice(0, 6).join(' '); return w + (String(t || '').split(/\s+/).length > 6 ? '…' : ''); };
  const sceneAt = (t) => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + 1e-6) i++; return i; };
  const blocked = () => outOfDate(take, cutKept);

  /** The step this take stopped at (failed), or that waits for you, while its cut cannot play: {stage, kind: 'failed' | 'needs'}. */
  const stopOf = () => {
    if (!take?.stages) return null;
    const order = STAGES.filter(s => take.stages[s]).concat(Object.keys(take.stages).filter(s => !STAGES.includes(s)));
    const f = order.find(s => take.stages[s].status === 'failed'); if (f) return { stage: f, kind: 'failed' };
    const w = order.find(s => take.stages[s].status === 'needs_you'); return w ? { stage: w, kind: 'needs' } : null;
  };
  const nameOf = (s) => { let n = ''; try { n = typeof stepName === 'function' ? stepName(s) : ''; } catch { n = ''; } return n || (s.charAt(0).toUpperCase() + s.slice(1)); };
  function paintOver() {
    const why = blocked();
    const done = take ? Object.values(take.stages || {}).filter(s => s.status === 'done').length : 0, n = take ? Object.keys(take.stages || {}).length : 0;
    /* R28: a take that stopped at a step says so on the frame, with its error and one Retry button (a critic found a stopped take
     * reading "This cut is not made yet. 3 of 9 steps done. It plays when assembly finishes." with nothing saying it stopped, and
     * its Retry button about 1.6 screens down on a phone) */
    const stop = why && why !== 'failed' ? stopOf() : null, step = stop ? nameOf(stop.stage) : '';
    const err = stop?.kind === 'failed' ? String(take.stages[stop.stage].error || '').trim() : '';
    const map = {
      /* the reason is the one written when the cut was queued again for this version (never an older change's) */
      stale: ['This cut is being made again for version ' + (take?.version ?? ''), take?.stages?.assembly?.status !== 'done' && take?.stages?.assembly?.reason ? 'What changed: ' + String(take.stages.assembly.reason).replace(/\bthumbnail\b/g, 'cover') + '. It plays again when the new version is put together.' : 'It plays again when the new version is put together.'],
      failed: ['This cut could not be put together', take?.stages?.assembly?.error || 'The assembly step failed.', /retry/i.test(take?.stages?.assembly?.error || '') ? '' : 'Retry runs only that step again; the rest of the take is kept.'],
      unmade: ['This cut is not made yet', `${done} of ${n} steps done. It plays when assembly finishes.`]
    };
    const m = stop ? (stop.kind === 'failed'
        ? [`Take ${take.label} stopped at ${step}`, err || `The ${step.toLowerCase()} step failed, so the cut cannot be put together yet.`,
          /* the step's own error may already say what Retry does ("Press Retry to run only this step again"): not said twice */
          `${/retry/i.test(err) ? '' : 'Retry runs only that step again; the rest of the take is kept.'}${typeof onRetry === 'function' ? '' : ' Retry it from the take\'s steps.'}`.trim()]
        : [`Take ${take.label}: ${step} needs you`, 'This step is waiting for you before the cut can be put together. See the take\'s steps.', ''])
      : map[why] || (why ? [why, ''] : null);
    const retryStage = stop?.kind === 'failed' ? stop.stage : why === 'failed' ? 'assembly' : '';
    E.over.hidden = !m; if (m) { E.overH.textContent = m[0]; E.overP.textContent = m[1]; E.overN.textContent = m[2] || ''; E.overN.hidden = !m[2]; }
    E.overIn.classList.toggle('is-stopped', !!retryStage);
    const canRetry = !!m && !!retryStage && typeof onRetry === 'function';
    E.retry.hidden = !canRetry; E.retry.dataset.stage = canRetry ? retryStage : '';
    if (canRetry) { const lab = `Retry ${nameOf(retryStage).toLowerCase()}`; if (E.retry.textContent !== lab) E.retry.textContent = lab; E.retry.setAttribute('aria-label', `${lab} for Take ${take.label}`); }
    root.classList.toggle('is-stopped', canRetry);
    root.classList.toggle('is-blocked', !!m);
    root.classList.toggle('is-unmade', why === 'unmade' || !planned(take));   // nothing to show behind the notice: no picture yet
    for (const b of [E.play, E.prev, E.next]) b.disabled = !!m;
    E.seek.setAttribute('aria-disabled', m ? 'true' : 'false');
    if (m && st.playing) pause();
  }

  /* ---- the edit: camera, words building on, the label (WAAPI, kept on the cut's own clock) ---- */
  function stopFx() { if (!fx) return; for (const a of fx.all) { try { a.cancel(); } catch { /* already gone */ } } fx = null; }
  const endOf = (a) => { try { return a.effect.getComputedTiming().endTime || 0; } catch { return 0; } };
  /** Start a scene's motion at `offset` seconds into it. Everything runs on the scene's own clock, playing or paused: a paused
   *  frame at any moment shows exactly what plays at that moment (R20: a verdict or a label never shows before it is due). */
  function startFx(offset) {
    stopFx();
    const sc = take?.scenes?.[st.idx], cam = E.vis.querySelector('.pl-cam');
    if (!sc || !cam || lessMotion() || typeof cam.animate !== 'function') return;
    const dur = Math.max(0.5, Number(sc.dur) || 0) * 1000, hook = st.idx === 0;
    const camA = cam.animate(cameraOf(take, st.idx).map(camCss), { duration: dur, fill: 'both', easing: CAM_EASE });
    /* words build on one after another (wordPlan: the same plan stillAt() shows a frame of) */
    const groups = [...E.vis.querySelectorAll('.pv-fgl .pv-w')], words = [];
    if (!E.chip.hidden) { const [kf, d] = hook ? OPEN_IN : CHIP_IN; words.push(E.chip.animate(kf, { duration: d, fill: 'both', easing: EASE })); }
    const plan = wordPlan(groups.map(g => wordInfo(g.getAttribute('class'), g.dataset)), dur, hook, saidAt);
    groups.forEach((g, n) => { const p = plan[n]; words.push(g.animate(p.kf, { delay: p.delay, duration: p.d, fill: 'both', easing: p.easing })); });
    const beats = [...E.vis.querySelectorAll('.pv-bgl .pv-b')].map(b => beatAnim(b, dur)).filter(Boolean);
    fx = { cam: camA, words, beats, all: [camA, ...words, ...beats], key: shownKey };
    for (const a of fx.all) { a.playbackRate = st.speed; a.currentTime = offset * 1000; }
    runFx();
  }
  /** When a word of this scene's narration is said, in seconds into the scene (from the caption timing), or null. */
  function saidAt(word) { return saidIn(cues, st.idx, starts[st.idx] || 0, word); }
  /** One beat of the picture (see beat() above) as an animation on the scene's clock (beatPlan: the same plan stillAt() shows). */
  function beatAnim(b, dur) {
    if (typeof b.animate !== 'function') return null;
    const p = beatPlan(b.dataset, dur);
    if (p.origin) { b.style.transformBox = 'view-box'; b.style.transformOrigin = `${p.origin[0]}px ${p.origin[1]}px`; }
    return b.animate(p.kf, { delay: p.delay, duration: p.d, fill: 'both', easing: p.easing });
  }
  /** A quick push on the picture: on a cut into a scene and when a new sentence starts (a cut on the beat). Picture only. */
  function punch(scale, ms) {
    const p = E.vis.querySelector('.pl-punch'); if (!p || lessMotion() || typeof p.animate !== 'function' || !st.playing) return;
    p.animate([{ transform: `scale(${scale})` }, { transform: 'none' }], { duration: ms / st.speed, easing: EASE });
  }
  /** Keep the motion on the cut's clock: `tol` ms of drift is let go (the clock ticks every 100 ms). */
  function syncFx(tol = 150) {
    if (!fx) return;
    const off = Math.max(0, st.t - (starts[st.idx] || 0)) * 1000;
    const set = (a, t) => { const now = Number(a.currentTime) || 0; if (Math.abs(now - Math.min(t, endOf(a))) > tol) a.currentTime = Math.min(t, endOf(a)); };
    set(fx.cam, off); for (const a of fx.beats || []) set(a, off); for (const a of fx.words) set(a, off);
    for (const a of fx.all) a.playbackRate = st.speed;
    runFx();
  }
  function runFx() {
    if (!fx) return; const go = st.playing && !blocked();
    for (const a of fx.all) {
      if (go) { if (a.playState === 'paused' && (Number(a.currentTime) || 0) < endOf(a) - 1) a.play(); }   // play() on a finished one would rewind it
      else if (a.playState !== 'paused') a.pause();
    }
    if (!go) settleFx();
  }
  /** R22: a still frame never shows a block half way through coming in (a verdict stamp ghosted at a third of its strength).
   *  When the cut is paused or picked up, a word block or a short beat that is part way through its build is shown as it lands;
   *  one not yet due stays off and one done stays done. Slow moves (the camera, a drift, a spin) keep their place on the clock.
   *  Playing again puts every block back on the cut's clock (syncFx). */
  function settleFx() {
    for (const a of [...fx.words, ...(fx.beats || [])]) {
      try {
        const tm = a.effect.getTiming(), at = Number(tm.delay) || 0, d = Number(tm.duration) || 0, now = Number(a.currentTime) || 0;
        if (d > 0 && d <= 1000 && now > at + 1 && now < at + d) a.currentTime = at + d;
      } catch { /* gone */ }
    }
  }

  /* ---- painting ---- */
  function paintScene() {
    const sc = planned(take) ? take.scenes[st.idx] : null, key = take ? take.id + '|' + take.version + '|' + st.idx + '|' + !!sc : '';
    if (key === shownKey) return false;
    shownKey = key; stopFx();
    /* two layers: the picture (moved by the camera) and its words (built on, then still); the scene label is drawn in the
     * page, not the picture, so it stays sharp on a phone. A cut between scenes is a straight cut, as in a Short. */
    const L = sc ? drawLayers(sc.visual?.kind, sc.visual?.params, sc.visual?.caption, { look: lookOf(take), way: shots[st.idx]?.way, hook: hookOf(take, st.idx) }) : null;
    E.vis.innerHTML = L ? `<div class="pl-punch"><div class="pl-cam">${L.bg}</div></div>${L.fg}` : '';
    /* the label is left off when the scene's words already say it (words on the picture add to the caption, never repeat it) */
    const cap = sc ? sceneLabel(take, st.idx) : ''; E.chip.textContent = cap; E.chip.hidden = !cap;
    E.list.querySelectorAll('.pl-scene').forEach((b, i) => { if (sc && i === st.idx) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    keepRowInView();
    if (sc) { const off = Math.max(0, st.t - starts[st.idx]); startFx(off); if (off < LIVE_AT) punch(1.06, 280); }
    return true;
  }
  function paintTime() {
    const f = total ? st.t / total : 0, ok = planned(take);
    E.fill.style.transform = `scaleX(${f.toFixed(4)})`; E.knob.style.left = (f * 100).toFixed(3) + '%';
    /* R28: a take that stopped at a step says "Stopped" here too, never "Not made yet" (it waits for Retry) */
    const why = blocked(), stopped = why && why !== 'failed' && stopOf()?.kind === 'failed', gone = stopped ? 'Stopped' : !ok || why === 'unmade' ? 'Not made yet' : why ? 'Not ready' : '';
    E.time.textContent = gone || `${formatTime(st.t)} / ${formatTime(total)}`;
    /* "Picked up at 0:03" is true only at that moment: it goes once the cut moves on or you jump */
    if (resumeAt >= 0 && Math.abs(st.t - resumeAt) > 0.75) showResume('');
    /* the whole second shown, as the time and aria-valuetext show it (R21: 2.6 s was announced as 3 and as "0:02") */
    E.seek.setAttribute('aria-valuenow', String(Math.floor(st.t + 1e-6)));
    E.seek.setAttribute('aria-valuetext', gone ? (stopped ? `Not ready: Take ${take.label} stopped at ${nameOf(stopOf().stage)}` : why === 'stale' ? 'Not ready: this cut is being made again' : why === 'failed' ? 'Not ready: this cut could not be put together' : 'Not made yet') : `${formatTime(st.t)} of ${formatTime(total)}, scene ${st.idx + 1} of ${take.scenes.length}`);
    /* R25: at the very end of the cut its last caption stays on the frame, as the last frame of a Short shows it (Take B's last
     * frame showed the score card over an empty, lit caption band) */
    let ci = st.captions && !blocked() ? cues.findIndex(x => x.start <= st.t && st.t < x.end) : -1;
    if (ci < 0 && st.captions && !blocked() && cues.length && total > 0 && st.t >= total - 1e-6) ci = cues.length - 1;
    const c = cues[ci];
    if (ci !== shownCue) {
      shownCue = ci; shownWord = -2;
      /* one span per word, so the word being said can be marked; figures (1.3 s, 23.4°) in red */
      /* R29: a label that opens the sentence ("Myth:") is a small line above the cue's lines, so it never stands alone */
      const wordsOf = (l) => l.split(' ').map(w => `<span class="pl-cw${/\d/.test(w) ? ' pl-cap-hi' : ''}">${esc(w)}</span>`).join(' ');
      E.cap.innerHTML = c ? (c.label ? `<span class="pl-cap-k">${wordsOf(c.label)}</span>` : '') + c.lines.map(l => `<span class="pl-cap-l">${wordsOf(l)}</span>`).join('') : '';
      capWords = [...E.cap.querySelectorAll('.pl-cw')];
      E.capwrap.classList.toggle('is-empty', !c); E.cap.classList.toggle('is-hook', !!c?.hook);
      fitCaption();
      if (c && st.playing && !lessMotion() && typeof E.cap.animate === 'function') E.cap.animate(CUE_IN, { duration: 200, easing: EASE });
      if (c?.beat) punch(1.025, 240);
    }
    if (c && capWords.length) {
      const wi = wordAt(c, st.t);
      if (wi !== shownWord) { shownWord = wi; capWords.forEach((s, i) => { s.classList.toggle('is-now', i === wi); s.classList.toggle('is-said', i < wi); }); }
    }
    emit(false);
  }
  /** Captions are 7.4% of the frame's width (the hook's 8.8%); a line of wide letters is shrunk to stay inside the safe area, never
   *  below 6.8% (about 27 px on a 393 px frame): past that, the line wraps instead. */
  function fitCaption() {
    E.cap.style.removeProperty('--cap-fit'); E.cap.classList.remove('is-wrap');
    const box = E.capwrap.clientWidth; if (!box) return;
    let widest = 0; for (const l of E.cap.querySelectorAll('.pl-cap-l')) widest = Math.max(widest, l.scrollWidth);
    if (widest <= box) return;
    const f = box / widest * 0.98, floor = CAPTION.minSize / (E.cap.classList.contains('is-hook') ? CAPTION.hook : CAPTION.size);
    E.cap.style.setProperty('--cap-fit', Math.max(f, floor).toFixed(3));
    if (f < floor) E.cap.classList.add('is-wrap');
  }
  function paintButtons() {
    E.play.innerHTML = st.playing ? ICON.pause : ICON.play; E.play.setAttribute('aria-label', st.playing ? 'Pause' : 'Play'); E.play.title = (st.playing ? 'Pause' : 'Play') + ' (Space)';
    E.mute.innerHTML = st.muted ? ICON.mute : ICON.vol; E.mute.setAttribute('aria-pressed', String(st.muted));
    E.cc.setAttribute('aria-pressed', String(st.captions)); E.safeBtn.setAttribute('aria-pressed', String(st.safe)); E.safe.hidden = !st.safe; paintNoWords();
    E.bigBtn.setAttribute('aria-pressed', String(!!st.big)); root.classList.toggle('is-big', !!st.big && phoneTools === true); dockCtrls();
    root.classList.toggle('is-playing', st.playing); root.classList.toggle('is-paused', !st.playing); root.classList.toggle('no-captions', !st.captions); root.classList.toggle('is-safe', st.safe);
    /* captions are never a live region (R20): a screen reader would read every caption out over the playback. They stay on the
     * page as text, and the full script with its sources is under Inspect. */
  }
  /* R28: "Bigger" on a phone keeps the seek bar and the play buttons in view: they move onto the frame, in its bottom band (the
   * bottom 20%, where the apps put their own buttons and the captions never go), so pausing or seeking at the bigger size needs
   * no scroll. A critic found them pushed below the fold. Back under the frame at the usual size. Focus stays on the control it
   * was on. */
  let docked = false;
  function dockCtrls() {
    const want = !!st.big && phoneTools === true; if (want === docked) return; docked = want;
    const a = document.activeElement, had = a && (E.seek.contains(a) || E.ctrls.contains(a)) ? a : null;
    if (want) E.dock.append(E.seek, E.ctrls); else { E.stage.after(E.seek); E.seek.after(E.ctrls); }
    E.dock.hidden = !want; root.classList.toggle('is-docked', want);
    if (had && had.isConnected) had.focus({ preventScroll: true });
  }
  /* R24: which seconds of each cut were played here, so Studio can say "You have not watched this take yet" before you approve
   * it or rate it (a take could be approved, or given thumbs, without ever being played). Kept per take and cut (a cut kept for a
   * new version, after a change to the cover, title, description or a source only, is the same cut: cutKey below). Only time that really played counts, at any watching speed; jumping or dragging along the bar does not. Studio keeps
   * it with the workspace (ui.studioWatched, through store.ACTIONS.setUi); here it lives only while the player does. */
  const seen = new Map();
  const cutOf = (t) => Number(t?.stages?.assembly?.version) || 0;
  /* R30: which cut it is, by what the cut is made from (the assembly step's stamp: the scenes' words, lengths and pictures and the
   * voice). The engine stamps a kept cut with the new version number, so the number alone made a description-only change read as
   * "a new cut you have not watched"; the stamp stays the same for a kept cut and changes whenever the picture or sound does. */
  const cutKey = (t) => String(t?.stages?.assembly?.inputHash || '') || 'v' + cutOf(t);
  function markSeen(a, b) {
    if (!take || !(b > a) || !planned(take) || blocked()) return;
    const n = Math.max(1, Math.ceil(total - 1e-6)), k = take.id + '|' + cutKey(take);
    let bits = seen.get(k); if (!bits || bits.length !== n) { bits = new Uint8Array(n); seen.set(k, bits); }
    /* a second counts once its middle has played, so "watched 0:12" never runs ahead of the clock's 0:12 */
    for (let x = Math.max(0, Math.ceil(a - 0.5)); x < Math.min(n, Math.ceil(b - 0.5)); x++) bits[x] = 1;
  }
  /** The take on screen: {takeId, cut (the assembly step's version), hash (what the cut is made from: the same for a cut kept
   *  for a new version), ver (the take's version shown), bits} (bits: one '0' or '1' per second of the cut), or null when nothing
   *  can play. */
  function watched() {
    if (!take || !planned(take) || blocked()) return null;
    const n = Math.max(1, Math.ceil(total - 1e-6)), bits = seen.get(take.id + '|' + cutKey(take));
    return { takeId: take.id, cut: cutOf(take), hash: String(take.stages?.assembly?.inputHash || ''), ver: Number(take.version) || 0, bits: bits && bits.length === n ? Array.from(bits).join('') : '0'.repeat(n) };
  }
  function emit(force) {
    if (!onState) return; const now = performance.now(); if (!force && now - lastEmit < 250) return; lastEmit = now;
    try { onState({ takeId: st.takeId, version: take?.version ?? 0, time: st.t, duration: total, sceneIndex: st.idx, sceneId: take?.scenes?.[st.idx]?.id || '', playing: st.playing, outOfDate: !!blocked(), muted: st.muted, captions: st.captions, safeArea: st.safe, speed: st.speed, narration: st.testing ? 'testing' : st.voice, voice: voiceOn() && st.voice === 'ok' ? (pickVoice()?.name || 'default') : null, voiceName: pickVoice()?.name || '', voiceWanted: takeVoice().name, watched: watched() }); } catch (e) { console.error(e); }
  }
  const paintAll = (tol = 150) => { paintScene(); paintTime(); paintButtons(); syncFx(tol); emit(true); };

  /* ---- clock ---- */
  function toScene(i, offset = 0, speak = true) {
    if (!take || !starts.length) return;
    if (i >= starts.length) { st.t = total; st.idx = starts.length - 1; stopClock(); st.playing = false; cancelSpeech(); remember(); paintAll(); return; }
    st.idx = clamp(i, 0, starts.length - 1); st.t = starts[st.idx] + clamp(offset, 0, take.scenes[st.idx].dur);
    if (st.playing && speak && !st.dragging) speakFrom(st.idx, offset); else if (!st.playing) cancelSpeech();
    paintAll(0);
  }
  function tick() {
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
    if (!st.playing || !take) return;
    const end = starts[st.idx] + Math.max(0.5, Number(take.scenes[st.idx].dur) || 0);
    let nt = st.t + dt * st.speed;
    if (voiceOn() && !speechDone) {
      if (nt >= end - 0.05) { nt = end - 0.05; holdSince ||= now; if (now - holdSince > Math.max(6000, (end - starts[st.idx]) * 600 / st.speed)) { markSeen(st.t, end); cancelSpeech(); toScene(st.idx + 1, 0, true); return; } }
    } else if (nt >= end) { markSeen(st.t, end); toScene(st.idx + 1, 0, true); return; }
    markSeen(st.t, nt); st.t = nt; paintTime(); syncFx();
  }
  function startClock() { stopClock(); last = performance.now(); timer = setInterval(tick, 100); }
  function stopClock() { if (timer) clearInterval(timer); timer = 0; }

  /* ---- public controls ---- */
  function play() {
    if (destroyed || !take || blocked() || !planned(take)) { paintOver(); return false; }
    if (st.t >= total - 0.05) { st.idx = 0; st.t = 0; }
    st.playing = true; startClock(); speakFrom(st.idx, st.t - starts[st.idx]);
    paintAll(0); return true;
  }
  function pause() { st.playing = false; stopClock(); cancelSpeech(); if (!destroyed) { remember(); paintAll(0); } }
  function seek(sec) {
    if (!take || !starts.length) return; const t = clamp(Number(sec) || 0, 0, total), i = sceneAt(t);
    st.idx = i; st.t = t;
    if (st.playing && !st.dragging) speakFrom(i, t - starts[i]); else cancelSpeech();
    paintAll(0);
  }
  /** Each take keeps its own place (same version only), for this browser tab. */
  function remember() { if (take && planned(take)) { PREFS.places[take.id] = { v: take.version, t: Math.round(st.t * 10) / 10 }; savePrefs(); } }
  const placeOf = (t) => { const p = t && PREFS.places[t.id]; return p && p.v === t.version && p.t > 1 && p.t < total - 1 ? p.t : 0; };
  let resumeAt = -1;
  function showResume(msg, { restart = false } = {}) { E.resume.hidden = !msg; E.resumeT.textContent = msg; E.restart.hidden = !restart; resumeAt = msg ? st.t : -1; root.classList.toggle('has-resume', !!msg); }
  function setTake(id, { keepPlaying = true } = {}) {
    if (!takes.some(x => x.id === id)) return false;
    if (id === st.takeId && take) return true;
    remember();
    const was = st.playing;
    stopClock(); cancelSpeech(); st.playing = false;
    emit(true);   // what was played of the take you leave is reported before the next one loads (R24)
    load(id); paintList();
    const t = placeOf(take);
    st.t = t; st.idx = sceneAt(t);
    showResume(t ? `Picked up at ${formatTime(t)}` : '', { restart: !!t });
    paintAll(0);
    if (was && keepPlaying && !blocked()) play();
    return true;
  }
  /** New data from the store (same take keeps its place; a cut that went out of date stops). */
  function update(next = {}) {
    if (next.takes) takes = next.takes; if (next.video) video = next.video; if (next.doc) doc = next.doc;
    const keep = takes.some(x => x.id === st.takeId) ? st.takeId : takes[0]?.id;
    const sig = () => take ? take.version + '|' + JSON.stringify(take.voice) + '|' + JSON.stringify(take.pronunciations) : '';
    const before = sig(), was = st.playing, i0 = st.idx, t0 = st.t, k0 = shownKey;
    load(keep); paintList();
    st.idx = clamp(i0, 0, Math.max(0, starts.length - 1)); st.t = clamp(t0, 0, total); if (sceneAt(st.t) !== st.idx) st.t = starts[st.idx] || 0;
    if (blocked()) { if (was) pause(); }
    else if (was && before !== sig()) speakFrom(st.idx, st.t - starts[st.idx]);
    /* the same scene of the same version is not drawn again (its motion carries on) */
    const k1 = take ? take.id + '|' + take.version + '|' + st.idx + '|' + !!(planned(take) && take.scenes[st.idx]) : '';
    if (k1 !== k0) shownKey = '';
    paintAll();
  }
  /** Stop everything. The player's last frame stays on the page until the page replaces it (no blank flash between pages). */
  function destroy({ clear = false } = {}) {
    if (destroyed) return; remember(); destroyed = true; st.playing = false; stopClock(); cancelSpeech(); clearTimeout(noVoiceTimer); clearTimeout(liveTimer); stopFx();
    window.removeEventListener('hashchange', onHash); window.removeEventListener('pagehide', onHash); window.removeEventListener('resize', layout);
    synth?.removeEventListener?.('voiceschanged', loadVoices); ro?.disconnect();
    root.classList.remove('is-playing'); root.classList.add('is-paused');
    if (clear) el.innerHTML = '';
  }
  const prevScene = () => { if (!take || blocked()) return; const off = st.t - starts[st.idx]; toScene(off > 2 && st.playing ? st.idx : Math.max(0, st.idx - 1), 0); };
  const nextScene = () => { if (!take || blocked()) return; if (st.idx + 1 < starts.length) toScene(st.idx + 1, 0); };
  const toggle = () => st.playing ? pause() : play();
  /* a press lets a browser that held its voice back, or a voice that did not start, try again */
  const gesture = () => { if (st.voice === 'blocked' || st.voice === 'silent' || st.voice === 'none') st.retry = !!synth; };
  const setMuted = (m) => { st.muted = PREFS.muted = m; savePrefs(); if (m) cancelSpeech(); else if (st.playing) speakFrom(st.idx, st.t - starts[st.idx]); paintNote(); paintButtons(); emit(true); };
  /* R23: with no voice (none, silent, held back) or the voice muted, the captions are the only words. Turning them off then is
   * allowed (it is the viewer's choice) but never silent: the frame says the take now plays with no words, with one press to
   * turn them back on, the note under the frame says it, and a screen reader hears it. */
  const setCaptions = (c) => {
    st.captions = PREFS.captions = c; savePrefs(); shownCue = -2; paintTime(); paintButtons(); paintNote(); emit(true);
    const why = noWordsWhy(); say(!c && why ? `Captions off. ${why} Press C to turn captions back on.` : c ? 'Captions on.' : 'Captions off.');
  };
  const setSafe = (s) => { st.safe = PREFS.safe = s; savePrefs(); paintNote(); paintButtons(); emit(true); };
  /* R26: Bigger (phones): the frame as wide as the screen allows; the page then shows it from its label down. Off again: back to
   * the size where the frame, its play buttons and the tools fit together. */
  const setBig = (b) => {
    st.big = PREFS.big = b; savePrefs(); paintButtons(); layout();
    if (b) { const h = E.head.getBoundingClientRect(); if (Math.abs(h.top - jumpTop()) > 2) window.scrollBy({ top: h.top - jumpTop(), behavior: 'auto' }); }
    else showStage();
    say(b ? 'Bigger frame. The seek bar and play buttons are now on the frame, in its bottom band, where the apps put their own buttons. Tap the picture to play or pause.' : 'Usual frame size: the frame, its play buttons and the tools fit on the screen together.');
  };
  /* R26: on a phone the scene list opens under the tools row: it is brought into view above the tab bar at once (a critic found it
   * opened below the fold, partly behind the tab bar). It scrolls inside itself when it is long. */
  const showList = () => {
    if (wide || E.list.hidden) return;
    const go = () => {
      if (destroyed || E.list.hidden) return;
      const cs = getComputedStyle(document.documentElement), bottom = window.innerHeight - (parseFloat(cs.scrollPaddingBottom) || 8), r = E.list.getBoundingClientRect(), b = E.listBtn.getBoundingClientRect();
      /* the Scenes button stays in view too, so the list can be closed where it was opened */
      if (r.bottom > bottom + 1) window.scrollBy({ top: Math.min(r.bottom - bottom, b.top - jumpTop()), behavior: 'auto' });
    };
    go(); requestAnimationFrame(go);
  };
  /* when the list is under the picture: after choosing a scene, bring the picture back into view */
  const showStage = () => {
    if (wide) return;
    const cs = getComputedStyle(document.documentElement), top = parseFloat(cs.scrollPaddingTop) || 72, bottom = window.innerHeight - (parseFloat(cs.scrollPaddingBottom) || 8);
    /* the tools row too (R25), so Safe area, speed and Scenes are never left under the tab bar */
    const tools = q('.pl-tools'), h = E.head.getBoundingClientRect(), c = (tools && tools.offsetHeight ? tools : E.ctrls).getBoundingClientRect();
    /* an instant jump (a smooth scroll could be cut short by the page repainting under it): the take's label just under the top
     * bar, so the frame and its play buttons sit between the top bar and the tab bar */
    if (h.top < top - 2 || c.bottom > bottom + 2) window.scrollBy({ top: h.top - top, behavior: 'auto' });
  };

  /* ---- events ---- */
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    const a = b.dataset.a;
    if (a === 'restart') { showResume(''); seek(0); E.stage.focus({ preventScroll: true }); }
    else if (a === 'voice') testVoice();
    else if (a === 'play') { gesture(); toggle(); } else if (a === 'prev') prevScene(); else if (a === 'next') nextScene();
    else if (a === 'mute') setMuted(!st.muted); else if (a === 'cc') setCaptions(!st.captions); else if (a === 'safe') setSafe(!st.safe);
    else if (a === 'cc-on') { setCaptions(true); E.cc.focus({ preventScroll: true }); }
    else if (a === 'list') { listOpen = !listOpen; paintList(); if (listOpen) showList(); }
    else if (a === 'big') setBig(!st.big);
    else if (a === 'retry') { const s = b.dataset.stage; if (s && take && typeof onRetry === 'function') { try { onRetry(take.id, s); } catch (err) { console.error(err); } } }
    else if (b.classList.contains('pl-scene')) { const i = Number(b.dataset.i); if (blocked()) { st.idx = i; st.t = starts[i] || 0; shownKey = ''; paintAll(0); } else toScene(i, 0); showStage(); }
  });
  E.stage.addEventListener('click', (e) => { if (e.target.closest('.pl-resume, .pl-nowords, .pl-dock, .pl-over')) return; if (!blocked()) { gesture(); toggle(); } });
  E.speed.addEventListener('change', () => { st.speed = PREFS.speed = Number(E.speed.value) || 1; savePrefs(); if (st.playing) speakFrom(st.idx, st.t - starts[st.idx]); syncFx(0); emit(true); });
  /* The position slider moves as a slider does (R20): the arrows by a second, Page Up and Page Down by 5 seconds, Home to the
   * start and End to the very end. Scenes are changed with the Previous and Next scene buttons (or the arrows on the frame).
   * R21: its own listener on the slider (a key event sent straight to it, which does not bubble, is handled too), and the key
   * read from `code` or the old key number when a keyboard or tool reports no `key`. Steps count from the second shown
   * (0:02 plus one is 0:03), the same second aria-valuenow and aria-valuetext give. */
  const SLIDER_KEYS = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5, Home: 'home', End: 'end' };
  const KEY_NUM = { 33: 'PageUp', 34: 'PageDown', 35: 'End', 36: 'Home', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown' };
  const keyOf = (e) => (e.key && e.key !== 'Unidentified' ? e.key : '') || (SLIDER_KEYS[e.code] != null ? e.code : '') || KEY_NUM[e.keyCode] || '';
  E.seek.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = keyOf(e), step = SLIDER_KEYS[k]; if (step == null) return;
    e.preventDefault(); e.stopPropagation(); if (!take || blocked() || !total) return;
    seek(step === 'home' ? 0 : step === 'end' ? total : Math.floor(st.t + 1e-6) + step);
  });
  root.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName, k = e.key;
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (k === ' ' || k === 'k' || k === 'K') { if (tag === 'BUTTON' && (k === ' ' || e.target.closest('.pl-resume, .pl-nowords'))) return; e.preventDefault(); gesture(); toggle(); }
    else if (e.target === E.seek) return;   // the slider's own keys are handled above
    else if (k === 'ArrowLeft') { e.preventDefault(); prevScene(); }
    else if (k === 'ArrowRight') { e.preventDefault(); nextScene(); }
    else if (k === 'm' || k === 'M') { e.preventDefault(); setMuted(!st.muted); }
    else if (k === 'c' || k === 'C') { e.preventDefault(); setCaptions(!st.captions); }
  });
  const posFrom = (e) => { const r = E.seek.querySelector('.pl-track').getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * total; };
  E.seek.addEventListener('pointerdown', (e) => { if (blocked() || !take || !total) return; st.dragging = true; E.seek.setPointerCapture?.(e.pointerId); cancelSpeech(); seek(posFrom(e)); });
  E.seek.addEventListener('pointermove', (e) => { if (st.dragging) seek(posFrom(e)); });
  const endDrag = (e) => { if (!st.dragging) return; st.dragging = false; seek(posFrom(e)); };
  E.seek.addEventListener('pointerup', endDrag); E.seek.addEventListener('pointercancel', () => { st.dragging = false; });
  const onHash = () => { if (st.playing) pause(); else { cancelSpeech(); remember(); } };
  window.addEventListener('hashchange', onHash); window.addEventListener('pagehide', onHash); window.addEventListener('resize', layout);
  if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(() => layout()); ro.observe(root); }
  if (synth) {
    synth.addEventListener?.('voiceschanged', loadVoices);
    /* some browsers list their voices a moment later; none after a short wait means this device has no voice to use */
    noVoiceTimer = setTimeout(() => { if (!destroyed && synth && !synth.getVoices().length) { noVoice = true; if (st.voice === 'unknown') { st.voice = 'none'; paintNote(); paintButtons(); emit(true); } } }, START_WAIT);
  }

  voices = synth ? synth.getVoices() : [];   // before the take is loaded, so what was found for its voice is read at once
  load(st.takeId); loadVoices(); layout(); paintList();
  { const t = placeOf(take); if (t) { st.t = t; st.idx = sceneAt(t); showResume(`Picked up at ${formatTime(t)}`, { restart: true }); } }
  paintAll(0);
  /* R28: a link to a stopped take puts focus on the frame's Retry button (true when there is one to focus) */
  const focusRetry = () => { if (destroyed || E.retry.hidden || E.over.hidden) return false; E.retry.focus({ preventScroll: true }); return document.activeElement === E.retry; };
  return { setTake, play, pause, seek, destroy, update, layout, focusRetry, state: () => ({ ...st, duration: total, version: take?.version ?? 0, outOfDate: blocked(), stopped: !E.retry.hidden && !E.over.hidden ? E.retry.dataset.stage : '', docked, wide, fw, motion: !!fx, wordsLive: !!fx, watched: watched() }) };
}

/* ---------- self check ---------- */
const SAMPLE = {
  title: { text: 'What if the Moon disappeared tonight?' }, question: { text: 'Would the tides stop?' }, end_card: { text: 'Follow for part two' },
  earth_moon: { moon: 'gone', label: 'About 3.8 cm farther a year' }, tides: { moon: 'present' }, night_sky: { light: 'none' }, tilt: { degrees: 23.4, wobble: true },
  day_length: { hours: 18, label: '1.4 billion years ago' }, orbit_drift: { cmPerYear: 3.8 }, eclipse: { type: 'lunar' }, timeline: { marks: [{ label: 'First second' }, { label: 'Hour one' }, { label: 'Night one' }, { label: 'Year one' }, { label: 'Millions of years' }], at: 2 },
  number: { value: '1.2', unit: '%', label: 'The Moon\'s mass, compared with Earth\'s' }, compare: { left: { label: 'Earth, last million years', value: '22.1 to 24.5 degrees' }, right: { label: 'Mars, calculated', value: '0 to 60 degrees' } },
  claim_card: { text: 'Without the Moon, the tilt could swing from nearly 0 to about 85 degrees', source: 'Nature, 1993 (Laskar, Joutel and Robutel)' }, myth: { myth: 'No Moon means a giant wave', verdict: 'false' }, at_home: { items: ['ball', 'lamp', 'torch'], step: 2 }, life: { kind: 'crab' }
};
/* Wave 7: stillAt WITHOUT options must give exactly the frames it gave before Wave 7 (Publishing's TikTok cover picker uses it).
 * FNV-1a 64 of the SVG with the random ids taken out (/pv[0-9a-z]+/), measured on this Mac's Chrome 156 on 2026-12-11 before the
 * change, for the example project's Take A (seed 'moon'), fonts loaded, Reduce motion off. */
const STILL_REF = Object.freeze({ 0: '4aaedcea290b6eb6', 3.15: 'e13c7f3794e6ebbb', 10: '65bbeac3cfd6c410', 24.5: '075fd63c02b7913e', 48.9: '4db17a5621606f94' });
function fnvHex(text) {
  let h = 0xcbf29ce484222325n; const P = 0x100000001b3n, M = 0xffffffffffffffffn;
  for (const b of new TextEncoder().encode(String(text))) { h ^= BigInt(b); h = (h * P) & M; }
  return h.toString(16).padStart(16, '0');
}
/** The Wave 7 checks of stillAt on a take (the example's Take A, with a storyboard): {problems, notes}. Without options the frames
 *  must match STILL_REF (only judged in a page with the fonts loaded and Reduce motion off; otherwise a note says it was not
 *  judged); with {playing: true} short builds are part way, loops are paused at their phase and the root is "pv pv-play". */
export function stillChecks(take) {
  const problems = [], notes = [];
  if (!planned(take)) return { problems: ['stillChecks: the take has no storyboard'], notes };
  const page = typeof document !== 'undefined' && !!document.fonts;
  if (page && document.fonts.status === 'loaded' && !lessMotion() && take.label === 'A') {
    for (const [t, want] of Object.entries(STILL_REF)) {
      const got = fnvHex(stillAt(take, Number(t)).svg.replace(/pv[0-9a-z]+/g, ''));
      if (got !== want) problems.push(`stillAt without options changed at ${t} s on Take A (${got}, was ${want})`);
    }
  } else notes.push('stillAt without options was not compared with the pre-Wave 7 frames here (needs a page with the fonts loaded, Reduce motion off, Take A).');
  const head = (f) => (/<g class="pv-w pv-w-h"[^>]*style="([^"]*)"/.exec(f?.svg || '') || [])[1] || '';
  /* scene 2 of Take A starts at 3 s; its headline builds from 180 ms to 640 ms in (scale .94 to none); 3.4 s is 400 ms in */
  const pl = head(stillAt(take, 3.4, { playing: true, motion: true })), still = head(stillAt(take, 3.4, { motion: true }));
  if (/scale\(\.94\)|transform:none/.test(pl) || !/scale\(0\.9\d+\)/.test(pl)) problems.push(`with {playing: true} the headline at 3.4 s is not part way: “${pl}”`);
  if (!/transform:none/.test(still)) problems.push(`without playing the headline at 3.4 s is not landed, as the paused player shows it: “${still}”`);
  const f = stillAt(take, 10, { playing: true, motion: true });
  if (!/^<svg class="pv pv-play pv-look-\d"/.test(f.svg) || f.svg.includes('pv-still')) problems.push('a playing frame does not use the root class "pv pv-play"');
  const loops = [...f.svg.matchAll(/<\w+\s[^>]*class="([^"]*)"[^>]*>/g)].filter(m => m[1].split(/\s+/).some(c => LOOP_CLASSES.includes(c)));
  if (loops.some(m => !/animation-play-state:paused;animation-delay:-?[\d.]+s/.test(m[0]))) problems.push('a looping element of a playing frame is not paused at its phase');
  for (const t0 of [0, 3.15, 10, 24.5, 48.9]) { const sv = stillAt(take, t0, { playing: true, motion: true }).svg; if (/undefined|NaN|\[object Object\]/.test(sv)) problems.push(`the playing frame at ${t0} s contains undefined/NaN/object text`); }
  /* the stars' own stagger is kept: delay = own delay - time into the scene */
  { const bare = stillAt(take, 10, { motion: true }).svg, own = [...bare.matchAll(/pv-anim-twinkle"[^>]*style="animation-delay:(-?[\d.]+)s"/g)].map(m => Number(m[1]));
    const into = 10 - f.start, got = [...f.svg.matchAll(/pv-anim-twinkle"[^>]*animation-delay:(-?[\d.]+)s"/g)].map(m => Number(m[1]));
    if (own.length && (got.length !== own.length || got.some((g, n) => Math.abs(g - (own[n] - into)) > 0.002))) problems.push('the stars\' twinkle stagger is not kept in a playing frame'); }
  /* the punch: at a scene's start the picture is pushed in (1.06), gone 280 ms later; none on the cut's first frame */
  const st2 = take.scenes.slice(0, 1).reduce((a, s) => a + Math.max(0.5, Number(s.dur) || 0), 0);
  if (!/scale\(1\.06\)/.test(stillAt(take, st2, { playing: true, motion: true, frame: 0 }).svg)) problems.push('no punch at the start of scene 2 in a playing frame drawn at its instant (frame: 0)');
  /* R61: the cut's frame of the file (frame 1/30) shows the punch's first step, part way from 1.06 to 1, never its starting state;
   * a caption that arrives with the cut is past its 35 % start */
  { const fc = stillAt(take, st2, { playing: true, motion: true }).svg, k = Number((/fill="#05060C"\/><g transform="translate\([^)]*\) scale\(([\d.]+)\) translate\([^)]*\)"><g/.exec(fc) || [])[1]);
    if (!(k > 1.0001 && k < 1.06)) problems.push(`the cut's frame of scene 2 does not show the punch's first step (scale ${k}, want between 1 and 1.06)`);
    const op = Number((/class="pv-sc-caption" style="[^"]*opacity:([\d.]+)/.exec(fc) || [])[1]);
    if (/class="pv-sc-caption" style=/.test(fc) && !(op > 0.35)) problems.push(`the cut's frame of scene 2 holds the caption's starting state (opacity ${op})`); }
  if (/scale\(1\.06\) translate/.test(stillAt(take, st2 + 0.3, { playing: true, motion: true }).svg) || /scale\(1\.06\) translate/.test(stillAt(take, 0, { playing: true, motion: true }).svg)) problems.push('the punch runs past 280 ms, or on the first frame');
  if (page) {
    /* each loop class has an animation in css/player.css (read from the page's own stylesheet) */
    const anim = new Set(); let seen = false;
    const walk = (rules) => { for (const r of rules) { if (r.cssRules && !r.selectorText) walk(r.cssRules); else if (r.selectorText && (r.style?.animationName || r.style?.animation)) for (const c of LOOP_CLASSES) if (new RegExp(`\\.${c}(?![\\w-])`).test(r.selectorText)) anim.add(c); } };
    for (const sh of document.styleSheets) { try { if (/css\/player\.css/.test(sh.href || '')) { seen = true; walk(sh.cssRules); } } catch { /* not readable */ } }
    if (seen) { const miss = LOOP_CLASSES.filter(c => !anim.has(c)); if (miss.length) problems.push(`loop classes with no animation in css/player.css: ${miss.join(', ')}`); }
    else notes.push('css/player.css is not on this page: the loop classes were not checked against it.');
  }
  return { problems, notes };
}
/** Renders every visual kind in every look, covers, captions and times; returns a list of problems ([] = all fine). In a page,
 *  the words on each picture are measured as drawn (pictureSafety's rule); elsewhere their sizes are read from the drawing.
 *  Wave 7: pass {take} (the example's Take A with a storyboard) to add stillChecks(take). */
export function selfCheck({ take: takeA = null } = {}) {
  const problems = [], parse = (s) => typeof DOMParser === 'undefined' ? null : new DOMParser().parseFromString(s, 'image/svg+xml');
  const bad = (s) => /undefined|NaN|\[object Object\]/.test(s), live = typeof document !== 'undefined' && !!document.body;
  const check = (name, kind, params, look = 0, way = '', caption = 'Sample caption') => {
    const L = drawLayers(kind, params, caption, { look, way });
    if (bad(L.bg + L.fg)) problems.push(`${name}: contains undefined/NaN/object text`);
    if (!L.bg.includes(`viewBox="0 0 ${W} ${H}"`) || !L.fg.includes(`viewBox="0 0 ${W} ${H}"`)) problems.push(`${name}: not 9:16 (${W} x ${H})`);
    const d = parse(L.bg), f = parse(L.fg); if (!d || !f) return L;
    if (d.querySelector('parsererror') || f.querySelector('parsererror')) { problems.push(`${name}: SVG does not parse`); return L; }
    if (!d.documentElement.getAttribute('aria-label')) problems.push(`${name}: no accessible label`);
    if ([...d.querySelectorAll('text')].some(t => !/\bpv-deco\b/.test(t.getAttribute('class') || ''))) problems.push(`${name}: words drawn in the moving picture layer`);
    for (const t of f.querySelectorAll('text')) if ((Number(t.getAttribute('font-size')) || 0) < MIN_T) problems.push(`${name}: words “${t.textContent.slice(0, 30)}” are ${t.getAttribute('font-size')} units, under ${MIN_T}`);
    if (live) for (const b of measureWords(L.fg)) {
      if (b.top < H * SAFE.top || b.bottom > LOW_Y + 8 || b.right > W * (1 - SAFE.right) + 0.5) problems.push(`${name}: “${b.text.slice(0, 30)}” at x ${Math.round(b.left)} to ${Math.round(b.right)}, y ${Math.round(b.top)} to ${Math.round(b.bottom)} is outside the words zone (x up to ${XR}, y ${Math.round(H * SAFE.top)} to ${LOW_Y})`);
      if (b.size && b.size < MIN_T - 0.5) problems.push(`${name}: “${b.text.slice(0, 30)}” is ${Math.round(b.size)} units, under ${MIN_T}`);
    }
    /* the key drawn objects, where they are drawn and where their beats and loops take them (the camera is measured per take) */
    if (live) for (const o of measureObjects(L.bg)) {
      const xs = o.pts.map(p => p[0]), ys = o.pts.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
      if (l < -0.5 || t < H * SAFE.top - 0.5 || b > H * (1 - SAFE.bottom) + 0.5 || r > W * (1 - SAFE.right) + 0.5) problems.push(`${name}: the drawn ${o.name} at x ${Math.round(l)} to ${Math.round(r)}, y ${Math.round(t)} to ${Math.round(b)} is outside the safe area`);
      else if (b > CAP_TOP + 0.5) problems.push(`${name}: the drawn ${o.name} at y ${Math.round(t)} to ${Math.round(b)} reaches into the caption band (y ${CAP_TOP} to ${CAP_BOT})`);
    }
    return L;
  };
  for (const k of KINDS) {
    if (!SAMPLE[k]) { problems.push(`${k}: no sample`); continue; }
    for (const look of [0, 1, 2]) { const L = check(`${k} (look ${look})`, k, SAMPLE[k], look); if (L.unknown) problems.push(`${k}: drawn as unknown`); }
    check(k + ' (empty params)', k, {});
  }
  for (const [k, p] of [['earth_moon', { moon: 'present', label: 'Still circling the Sun' }], ['tides', { moon: 'gone' }], ['night_sky', { light: 'full' }], ['night_sky', { light: 'half' }], ['eclipse', { type: 'solar' }],
    ['myth', { myth: 'A giant tidal wave would hit every coast tonight and then again tomorrow', verdict: 'true' }], ['myth', { myth: 'Earth\'s tilt goes wild', verdict: 'partly' }], ['myth', { verdict: 'false' }],
    ['day_length', { hours: 24, label: 'Today' }], ['day_length', { hours: 25.5, label: 'Far future' }], ['number', { value: '0', unit: 'eclipses', label: 'Today: 4 to 7 a year' }], ['number', { value: 384400, unit: 'km', label: 'Average distance' }],
    ['compare', { left: { label: 'Moon', value: '1' }, right: { label: 'Sun', value: 'Just under 1/2' } }], ['compare', { left: { label: 'False', value: '2' }, right: { label: 'Partly true', value: '1' } }],
    ['compare', { left: { label: 'Distance', value: '384,400 km' }, right: { label: 'Light time', value: '1.3 seconds' } }], ['at_home', { items: ['ball'], step: 0 }], ['at_home', { items: ['ball', 'lamp'], step: 1 }], ['at_home', { items: ['globe', 'string'], step: 3 }],
    ['timeline', { marks: ['Now'], at: 0 }], ['claim_card', { text: 'A claim with no source' }], ['claim_card', { text: 'Typically a band 20 to 25 degrees wide, for hundreds of millions of years', source: 'Lissauer, Barnes and Chambers (NASA abstract)' }],
    ...['turtle', 'coral', 'moth'].map(x => ['life', { kind: x }])]) for (const look of [0, 2]) check(`${k} ${JSON.stringify(p)} (look ${look})`, k, p, look);
  /* every way each kind can be drawn */
  for (const [k, way, p, look, cap] of [['night_sky', 'vanish', { light: 'full' }, 0, 'What if the Moon disappeared?'], ['night_sky', 'meteors', { light: 'none' }, 0], ['night_sky', 'meteors', { light: 'none' }, 1],
    ['night_sky', 'window', { light: 'none' }, 2], ['night_sky', 'moonlight', { light: 'full' }, 2], ['night_sky', 'lookup', { light: 'half' }, 2],
    ['at_home', 'phases', { items: ['ball', 'lamp'], step: 1 }, 2, 'Step 1: turn with the ball'], ['at_home', 'hidden', { items: ['lamp'], step: 2 }, 2, 'Step 2: hide the Moon'], ['at_home', 'kit', { items: ['ball', 'lamp'], step: 0 }, 2, ''],
    ['eclipse', 'home', { type: 'lunar' }, 2], ['tilt', 'seasons', { degrees: 23.4 }, 0], ['tilt', 'wander', { degrees: 23.4, wobble: true }, 0],
    ['earth_moon', 'sunorbit', { moon: 'gone', label: 'Still circling the Sun' }, 0], ['earth_moon', 'drift', { moon: 'present', label: 'About 3.8 cm farther a year' }, 0],
    ['timeline', 'moment', SAMPLE.timeline, 0, 'Year one: no eclipses'], ['timeline', 'moment', { marks: ['First second', 'Hour one', 'Millions of years'], at: 2 }, 0, 'Ages later'],
    ['timeline', 'lastlight', { marks: ['First second', 'Hour one', 'Night one', 'Year one', 'Millions of years'], at: 0 }, 0, 'First second: no bang'], ['timeline', 'lastlight', { marks: ['First second', 'Millions of years'], at: 0 }, 2, 'First second: no bang'],
    ['myth', 'wave', { myth: 'No Moon means a giant wave', verdict: 'false' }, 1], ['myth', 'orbit', { myth: 'Earth gets flung out of orbit', verdict: 'false' }, 1], ['myth', 'tilt', { myth: 'Earth\'s tilt goes wild', verdict: 'partly' }, 1],
    ['claim_card', 'gauge', SAMPLE.claim_card, 1], ['claim_card', 'band', { text: 'Typically a band 20 to 25 degrees wide, for hundreds of millions of years', source: 'Lissauer, Barnes and Chambers (NASA abstract)' }, 1],
    ['compare', 'score', { left: { label: 'False', value: '2' }, right: { label: 'Partly true', value: '1' } }, 1]]) {
    const L = check(`${k} drawn as ${way} (look ${look})`, k, p, look, way, cap ?? 'Sample caption');
    if (!L.bg.includes(`pv-way-${way}`)) problems.push(`${k}: not drawn as ${way}`);
  }
  /* one take never draws two scenes the same way when its plans allow another way */
  { const t = { label: 'C', scenes: [['at_home', { items: ['ball', 'lamp'], step: 0 }, 'Make the Moon vanish at home'], ['night_sky', { light: 'full' }, ''], ['at_home', { items: ['ball', 'lamp'], step: 1 }, 'Step 1: turn with the ball'],
      ['eclipse', { type: 'lunar' }, ''], ['at_home', { items: ['lamp'], step: 2 }, 'Step 2: hide the Moon'], ['night_sky', { light: 'none' }, ''], ['night_sky', { light: 'half' }, '']].map(([kind, params, caption], i) => ({ id: 's' + i, text: 'Words', dur: 4, visual: { kind, params, caption } })) };
    if (sameDrawing(t).length) problems.push(`one take draws scenes the same way: ${JSON.stringify(sameDrawing(t))}`);
    if (shotsOf(t)[3].way !== 'home') problems.push('the eclipse in an at-home take is not drawn at home'); }
  { const t = { label: 'A', scenes: [0, 1].map(i => ({ id: 'x' + i, text: 'Words', dur: 4, visual: { kind: 'number', params: { value: i }, caption: '' } })) };
    if (sameDrawing(t).length !== 1) problems.push('two number pictures in one take are not reported as the same drawing'); }
  if (!repeatsWords('No Moon means a giant wave', 'Myth: no Moon means a giant wave. False.') || !repeatsWords('What if the Moon disappeared?', 'What if the Moon disappeared tonight?')) problems.push('words that repeat the caption are not caught');
  if (repeatsWords('False', 'Myth: no Moon means a giant wave. False.') || repeatsWords('Myth 1 of 3', 'Myth: no Moon means a giant wave. False.') || repeatsWords('23.4°', 'They come from Earth\'s twenty-three point four degree tilt')) problems.push('a label, a number or a verdict is taken for a repeat');
  if (!drawLayers('nope', {}, '').unknown) problems.push('unknown kind is not flagged');
  if (!/<g class="pv-words">/.test(drawVisual('number', SAMPLE.number, ''))) problems.push('drawVisual does not put the words on the picture');
  /* the same kind of picture is drawn differently in takes A and C where takes share it (night sky, Earth and Moon, the drift) */
  for (const k of Object.keys(LOOKS)) { const a = drawLayers(k, SAMPLE[k], '', { look: 0 }).bg.replace(/pv[0-9a-z]+/g, ''), c = drawLayers(k, SAMPLE[k], '', { look: 2 }).bg.replace(/pv[0-9a-z]+/g, ''); if (a === c) problems.push(`${k}: takes A and C draw the same picture`); }
  if (pictureKey({ label: 'A' }, { visual: { kind: 'night_sky', params: { light: 'none' } } }) === pictureKey({ label: 'C' }, { visual: { kind: 'night_sky', params: { light: 'none' } } })) problems.push('pictureKey does not tell the looks apart');
  /* compare: bars only on one honest scale; the R14 tilt case must show Mars's range as the wider one */
  const q1 = parseQty('22.1 to 24.5 degrees'), q2 = parseQty('0 to 60 degrees'), q3 = parseQty('just under 1/2'), q4 = parseQty('384,400 km');
  if (!q1 || q1.lo !== 22.1 || q1.hi !== 24.5 || q1.unit !== 'degree') problems.push('parseQty: range not read');
  if (!q2 || q2.hi - q2.lo !== 60) problems.push('parseQty: 0 to 60 not read');
  if (!q3 || q3.hi !== 0.5) problems.push('parseQty: fraction not read');
  if (!q4 || q4.hi !== 384400 || q4.unit !== 'km') problems.push('parseQty: thousands not read');
  if (parseQty('about a third') || parseQty('1.3 light-seconds and more 2')) problems.push('parseQty: read words as a number');
  const bars = (p) => { const d = parse(drawVisual('compare', p, '', { pill: false })); return d ? [...d.querySelectorAll('rect.pv-bar')].map(r => Number(r.getAttribute('height'))) : null; };
  { const b = bars(SAMPLE.compare); if (b && (b.length !== 2 || !(b[1] > b[0] * 10))) problems.push(`compare: bars do not show Mars's range (0 to 60) as far taller than Earth's (22.1 to 24.5): ${b.join(', ')}`); }
  { const b = bars({ left: { value: '384,400 km' }, right: { value: '1.3 seconds' } }); if (b && b.length) problems.push('compare: bars drawn for different units'); }
  { const b = bars({ left: { label: 'Moon', value: '1' }, right: { label: 'Sun', value: 'just under 1/2' } }); if (b && (b.length !== 2 || Math.abs(b[1] / b[0] - 0.5) > 0.02)) problems.push(`compare: single numbers do not grow from 0 in proportion: ${b.join(', ')}`); }
  /* covers */
  const checkCover = (name, s) => { if (bad(s)) problems.push(`${name}: contains undefined/NaN/object text`); if (!s.includes(`viewBox="0 0 ${W} ${H}"`)) problems.push(`${name}: not 9:16`); const d = parse(s); if (d && d.querySelector('parsererror')) problems.push(`${name}: SVG does not parse`); };
  for (const m of ['moon', 'moon_gone', 'eclipse', 'tides', 'earth_moon', 'question', 'myth', 'timeline', 'stars', 'at_home', 'tilt', '']) checkCover('cover ' + m, thumbnailSvg({ title: 'What if the Moon disappeared tonight', thumbnail: { text: 'Moon gone?', motif: m, hue: 220 } }));
  if (coverSvg !== thumbnailSvg) problems.push('coverSvg is not the cover');
  if (!/Cover drawn by Tubeline: What if the Moon/.test(thumbnailSvg({ title: 'What if the Moon disappeared tonight' }))) problems.push('cover without text does not use the first 4 words of the title');
  if (thumbLines('Ball, lamp, no Moon').lines.length > 3) problems.push('cover text runs to more than 3 lines');
  /* R31: the ball-and-lamp drawing stays inside the safe area (clear of the right 15% and the bottom 20%) and under the words */
  for (const tx of ['Ball, lamp, no Moon', 'Ball, lamp, Moon', 'Try it at home with a ball', 'Lamp']) {
    const tl = thumbLines(tx), b = lampFit(tl).box;
    if (b.left < W * SAFE.left || b.right > W * (1 - SAFE.right) || b.bottom > H * (1 - SAFE.bottom) || b.top < 214 + tl.h) problems.push(`the ball-and-lamp cover for “${tx}” leaves the safe area or meets the words: ${JSON.stringify(b)}`);
  }
  /* captions: figures and units, phrase breaks, size */
  for (const [said, shown] of [['for one point three seconds.', 'for 1.3 s.'], ['Earth\'s twenty-three point four degree tilt', 'Earth\'s 23.4° tilt'], ['In nineteen ninety-three, Jacques', 'In 1993, Jacques'],
    ['to about eighty-five degrees.', 'to about 85°.'], ['about three point eight centimetres a year.', 'about 3.8 cm a year.'], ['about one point two percent of', 'about 1.2% of'], ['from almost zero to about eighty-five degrees.', 'from almost 0 to about 85°.'],
    ['Today there are four to seven a year.', 'Today there are 4 to 7 a year.'], ['a band twenty to twenty-five degrees wide', 'a band 20 to 25° wide'], ['Score: two false, one partly true.', 'Score: two false, one partly true.'], ['Hour one: no giant wave.', 'Hour one: no giant wave.'],
    ['three hundred and eighty-four thousand kilometres', '384,000 km'], ['Light takes 1.3 seconds.', 'Light takes 1.3 seconds.']]) if (captionText(said) !== shown) problems.push(`captions show “${captionText(said)}” for “${said}”, not “${shown}”`);
  if (captionCues({ scenes: [{ text: 'Its light takes 1.3 seconds to reach you.', dur: 3 }] }).some(c => /\b1\.$/.test(c.text))) problems.push('captions split a number such as 1.3');
  if (captionCues({ scenes: [{ text: 'Its last light keeps arriving for one point three seconds.', dur: 3 }] }).some(c => c.lines.some(l => /^s\.?$|1\.3$/.test(l)))) problems.push('captions split 1.3 from its unit');
  /* R61: a range stays whole and a block never ends on one short word ("Both bars on one scale: 0 to" / "1" on Take B scene 2) */
  { const sl = fit('Both bars on one scale: 0 to 1', { w: XR - XL, maxLines: 2, max: 36, min: 34, k: 0.53 }).lines;
    if (sl.some(l => /^\S{1,3}$/.test(l)) || !sl.some(l => /\b0 to 1$/.test(l))) problems.push(`a picture's words split a range or leave a short word alone: ${JSON.stringify(sl)}`);
    const ol = fit('The Sun pulls on the sea a lot', { w: 300, maxLines: 3, max: 40, min: 40, k: 0.53 }).lines;
    if (ol.length > 1 && /^\S{1,3}$/.test(ol[ol.length - 1])) problems.push(`a picture's words end on one short word alone: ${JSON.stringify(ol)}`); }
  { const c = captionCues({ scenes: [{ text: 'Lamp is the Sun, ball is the Moon, your head is Earth. Turn, and watch the phases.', dur: 7 }] }); if (c.some(x => x.lines.length > 1 && x.lines.some(l => !/\s/.test(l.trim())))) problems.push(`a caption line holds one word alone: ${c.map(x => x.lines.join(' / ')).join(' | ')}`); }
  const take = { scenes: [{ text: 'One two three. This sentence is long enough that it has to be split into more than one caption line for sure.', dur: 10 }, { text: 'Short.', dur: 3 }, { text: 'Supercalifragilisticexpialidocious words happen.', dur: 4 }] };
  const cues = captionCues(take);
  if (cues.some(c => c.lines.length < 1 || c.lines.length > CAPTION.maxLines)) problems.push('a caption cue has more than 2 lines');
  if (cues.some(c => c.lines.some(l => l.length > CAPTION.maxChars))) problems.push(`a caption line is longer than ${CAPTION.maxChars} characters`);
  if (cues.some(c => c.weights.length !== cueWords(c).length)) problems.push('caption word timings do not match the words');
  /* R29: a label that opens a sentence ("Myth:") never stands alone in a cue: it rides above the first cue of the rest */
  { const c = captionCues({ scenes: [{ text: 'Myth: no Moon means a giant wave. False.', dur: 4 }, { text: 'Myth: Earth gets flung out of orbit. False.', dur: 5 }] });
    const alone = c.filter(x => !x.label && x.lines.length === 1 && /^[^\s]+(\s[^\s]+)?:$/.test(x.lines[0]));
    if (alone.length) problems.push(`a label stands alone in a caption: ${alone.map(x => x.text).join(' | ')}`);
    if (c[0]?.label !== 'Myth:' || c[0]?.text !== 'Myth: no Moon means a giant wave.' || c[0]?.weights.length !== 7) problems.push(`the hook's label is not shown with its words: ${c[0]?.text} (label “${c[0]?.label}”)`);
    if (c.some(x => x.label && x.lines.some(l => l.length > CAPTION.maxChars))) problems.push('a labelled caption has a line that is too long'); }
  { const c = captionCues({ scenes: [{ text: 'Hour one: no giant wave.', dur: 3 }, { text: 'Myth: Earth\'s tilt goes wild.', dur: 3 }] });
    if (c.some(x => x.label)) problems.push(`a label that fits its cue's first line was moved above it: ${c.map(x => x.text).join(' | ')}`); }
  /* R32: a frame of the cut (stillAt) is the frame the player shows paused there: the hook's own picture and headline, the
   * caption of that moment, the scene label where the player shows one, and an event only once it has happened */
  { const tk = { id: 'still', label: 'A', version: 1, stages: { storyboard: { status: 'done', version: 1 } }, scenes: [
      { id: 's0', text: 'What if the Moon disappeared tonight?', dur: 3, visual: { kind: 'night_sky', params: { light: 'full' }, caption: 'What if the Moon disappeared?' } },
      { id: 's1', text: 'You need a ball and a lamp.', dur: 4, visual: { kind: 'at_home', params: { items: ['ball', 'lamp'], step: 0 }, caption: 'Your kit' } },
      { id: 's2', text: 'Lift the ball into your head\'s shadow and it goes dark.', dur: 4, visual: { kind: 'eclipse', params: { type: 'lunar' }, caption: 'An eclipse at home' } }] };
    const fr = [0, 3.5, 7.2, 10.5, 99].map(s => stillAt(tk, s)), [f0, f1, early, late, end] = fr;
    if (fr.some(f => !f)) problems.push('stillAt draws no frame for a take with a storyboard');
    else {
      for (const f of fr) { const n = formatTime(f.sec); if (bad(f.svg)) problems.push(`the frame at ${n} contains undefined/NaN/object text`); if (!f.svg.includes(`viewBox="0 0 ${W} ${H}"`)) problems.push(`the frame at ${n} is not 9:16`); const d = parse(f.svg); if (d && d.querySelector('parsererror')) problems.push(`the frame at ${n} does not parse`); }
      if (fr.map(f => f.i).join() !== '0,1,2,2,2') problems.push(`stillAt shows the wrong scenes: ${fr.map(f => f.i).join()}`);
      const cs = captionCues(tk);
      if (f0.cue?.text !== cs[0].text || !f0.svg.includes('pv-sc-caption')) problems.push('the frame at 0:00 does not show the first caption');
      if (end.cue?.text !== cs[cs.length - 1].text) problems.push('the last frame does not keep the last caption on screen, as the player does');
      if (hookOf(tk, 0) && !f0.svg.includes('pv-hook')) problems.push('the frame at 0:00 has no hook headline (the player draws it)');
      if (f0.svg.includes('pv-sc-chip') || !f1.svg.includes('pv-sc-chip')) problems.push('a frame shows a scene label where the player shows none, or leaves one off');
      if (stillAt({ ...tk, stages: { storyboard: { status: 'running', version: 0 } } }, 0)) problems.push('stillAt draws a frame before the storyboard exists');
      if (!lessMotion()) {
        const ev = (f) => (/<g class="pv-w pv-w-pop"[^>]*data-ev="1"[^>]*style="([^"]*)"/.exec(f.svg) || [])[1];
        if (!/opacity:0;/.test(ev(early) || '') || !/opacity:1;/.test(ev(late) || '')) problems.push(`a frame shows an event before it happens, or not after: “${ev(early)}” then “${ev(late)}”`);
      }
    }
  }
  /* Wave 7: playing frames on the small take above (any page): short builds part way, the event block not before its moment */
  { const tk = { id: 'play', label: 'A', version: 1, stages: { storyboard: { status: 'done', version: 1 } }, scenes: [
      { id: 's0', text: 'What if the Moon disappeared tonight?', dur: 3, visual: { kind: 'night_sky', params: { light: 'full' }, caption: 'What if the Moon disappeared?' } },
      { id: 's1', text: 'You need a ball and a lamp.', dur: 4, visual: { kind: 'at_home', params: { items: ['ball', 'lamp'], step: 0 }, caption: 'Your kit' } }] };
    const a = stillAt(tk, 0.2, { playing: true, motion: true }), b = stillAt(tk, 0.2, { motion: true });
    if (!a || a.svg === b?.svg || !a.svg.startsWith('<svg class="pv pv-play')) problems.push('stillAt with {playing: true} draws the paused frame');
    if (stillAt(tk, 0.2) !== stillAt(tk, 0.2)) problems.push('stillAt without options no longer reuses its cached frame');
    if (!Array.isArray(LOOP_CLASSES) || LOOP_CLASSES.length < 8) problems.push('LOOP_CLASSES is missing'); }
  if (takeA) { const r = stillChecks(takeA); problems.push(...r.problems); }
  if (CAPTION.maxChars > 32) problems.push('caption lines may be longer than 32 characters');
  if (CAPTION.minSize * 393 < 23.5) problems.push('captions may shrink below about 24 px on a 393 px frame');
  if (cues[0].start !== 0) problems.push('first caption does not start at 0:00');
  if (cues.some((c, i) => c.end <= c.start || (i && c.start < cues[i - 1].end - 1e-6))) problems.push('caption times overlap or run backwards');
  if (Math.abs(cues[cues.length - 1].end - 17) > 1e-3) problems.push('captions do not end with the cut');
  if (cues.map(c => c.text).join(' ').replace(/[-\s]/g, '') !== take.scenes.map(s => captionText(s.text)).join(' ').replace(/[-\s]/g, '')) problems.push('captions lose or change words');
  if (wordAt({ start: 0, end: 2, weights: [4, 4] }, 0.1) !== 0 || wordAt({ start: 0, end: 2, weights: [4, 4] }, 1.9) !== 1) problems.push('the word being said is wrong');
  if (SAFE.bottom < 0.2 || SAFE.right < 0.15 || SAFE.top < 0.1 || CAPTION.band[1] > 1 - SAFE.bottom || CAPTION.band[0] < SAFE.top || WORDS.right > W * (1 - SAFE.right) || WORDS.top < H * SAFE.top) problems.push('a band is outside the safe area');
  if (formatTime(65) !== '1:05' || formatTime(3723) !== '1:02:03' || formatTime(-3) !== '0:00') problems.push('formatTime is wrong');
  if (applyPronunciations('Selene and selene, Selenes', [{ word: 'Selene', sayAs: 'seh-LEE-nee' }]) !== 'seh-LEE-nee and seh-LEE-nee, Selenes') problems.push('pronunciations not applied by whole word');
  if (outOfDate({ version: 2, scenes: [{}], stages: { assembly: { status: 'done', version: 1 } } }) !== 'stale') problems.push('out-of-date rule wrong');
  if (outOfDate({ version: 2, scenes: [{}], stages: { assembly: { status: 'done', version: 2 } } }) !== '') problems.push('up-to-date cut blocked');
  if (planned({ scenes: [{}], stages: { storyboard: { status: 'running', version: 0 } } })) problems.push('scenes shown before the storyboard exists');
  return problems;
}
