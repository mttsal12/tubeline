/* RICHARD: the workspace assistant panel. Builder B.
 * For now it is rule-based: it reads the workspace through the store and offers fixed "product actions".
 * It never edits anything directly. Every change is a proposal card (Before -> After, Confirm / Cancel),
 * and only Confirm calls store.ACTIONS, always with actor 'richard' so the activity log says who did it.
 *
 * mountRichard(el, { store, go, toast }) -> { open(topic), close(), propose(change), toggle() }
 *  - open(topic): topic = undefined | a SETUP_FIELDS key | 'connections' | { title, why, link, linkLabel }
 *  - propose(change): change = { title, why?, rows: [{ label, before, after }], confirmLabel?, run(), audit? }
 *      or a built-in shape: { kind: 'profile', patch, title? } | { kind: 'connection', provider, patch } | { kind: 'setupRestart' }
 *  - also opens on document event 'richard:open' (detail = topic). Escape closes.
 */
import { html, raw, esc, rel } from './ui.js';
import { SETUP_FIELDS, CONN, MODE, ymdIn } from './contracts.js';
/* Wave 8: brands and accounts (brands.js decides every fact: RICHARD says it in the same words and points to the Brands home) */
import * as BR from './brands.js';
import * as SCH from './schedule.js';   // Wave 9: quiet hours and the day's posts, in the words Today and the Calendar use
/* The production engine's estimate, loaded on the side: setup, Settings and this panel must keep working even if that module
 * fails to load, so budgetFit falls back to the same rule written out below until it is there. */
let PRODUCTION = null;
import('./production-demo.js').then(m => { PRODUCTION = m; }).catch(() => {});
/* R35: the shell's rules for who confirmed the YouTube channel (ytConfirmedBy), loaded on the side as above: shell.js imports this
 * module, so a static import would make a loop. Until it is there the card says only what the connection itself shows. */
let SHELL = null;
import('./shell.js').then(m => { SHELL = m; }).catch(() => {});
/* Wave 5: the Live engine (live-demo.js drivers), loaded on the side as above. "Ask about this video" on Live answers from the same
 * drivers, in the same words Live shows them; until it is loaded the card says only what the page shows. */
let LIVE = null;
import('./live-demo.js').then(m => { LIVE = m; }).catch(() => {});
/* Wave 6: the Money route's engine and words (money.js placesFor, money-data.js PLACES and SOURCES), loaded on the side as above, for
 * the help topic "Where can my link go?" (topic 'money-link'). Until they are there the card says so and links to the Money route. */
let MONEY = null, MDATA = null;
import('./money.js').then(m => { MONEY = m; }).catch(() => {});
import('./money-data.js').then(m => { MDATA = m; }).catch(() => {});
/* Wave 7: the video file's engine and words (export.js framePlan, sizeEstimate, fileState, fileWords), loaded on the side as above,
 * for the help topic "How do I get the video file?" (topic 'video-file'). Until it is there the answer gives the plain steps only. */
let EXPORTER = null;
import('./export.js').then(m => { EXPORTER = m; }).catch(() => {});
/** The help topics anyone can ask from the panel ("Questions you can ask"), by key: open(key) or the 'richard:open' event with it. */
export const HELP_TOPICS = Object.freeze({ 'money-link': 'Where can my link go?', 'video-file': 'How do I get the video file?' });
const PN = { youtube: 'YouTube Shorts', tiktok: 'TikTok' };
/* R51: what one platform's uploads are called in RICHARD's Live answers, the same nouns as Live's own lists (a TikTok post is never
 * called a Short) */
const LV_NOUN = { youtube: 'Shorts', tiktok: 'TikTok posts' }, LV_NOUN1 = { youtube: 'Short', tiktok: 'TikTok post' };
const LV_AGE_WORDS = { '1h': 'first hour', '24h': 'first 24 hours', '7d': 'first 7 days' };
const LV_AGE_AT = { '1h': 'at 1 hour', '24h': 'at 24 hours', '7d': 'at 7 days' };
/* R49: no field-word list of its own here: what an experiment changes is the Live engine's experimentView changeName */
const LV_LIVE_KEYS = ['platform', 'age', 'band', 'kind', 'metric', 'sort', 'dir', 'video'];
/** R46: a Short is named by the title it carries now: the Live engine's titleNow (a title change he marked as made wins), the same
 *  answer Live and Studio show; shell.js outTitle until the engine has loaded. */
const nowTitle = (doc, v) => { try { if (typeof SHELL?.titleOnYouTube === 'function') return SHELL.titleOnYouTube(doc, v) || v.title; if (typeof LIVE?.titleNow === 'function') return LIVE.titleNow(doc, v) || v.title; } catch (e) { console.warn('Live engine: titleNow', e); } return SHELL?.outTitle?.(v) || v.title; };
const liveDrivers = (doc, o) => { try { const d = typeof LIVE?.drivers === 'function' ? LIVE.drivers(doc, o) : null; return Array.isArray(d) ? d : Array.isArray(d?.drivers) ? d.drivers : null; } catch (e) { console.warn('Live engine: drivers', e); return []; } };
/** One driver in the Live engine's own words (live-demo.js drivers): what did better, for this video, how strong the evidence is,
 *  the numbers it rests on, what it could also be, and the one change to test. */
function driverCard(doc, d, i, est, link) {
  const sup = d.supports || d.evidence || d.numbers || [], best = sup.filter(x => x.side === 'best'), alts = (d.alternatives || d.alts || []).map(a => typeof a === 'string' ? a : a.words || a.label).filter(Boolean);
  const ch = d.change || d.test || null, fmt = (x) => { try { return typeof LIVE?.fmtValue === 'function' ? LIVE.fmtValue(x.value, x.metric || d.metric, x.platform || d.platform) : Number(x.value).toLocaleString('en-US'); } catch { return String(x.value); } };
  const named = (x) => { const v = (doc.videos || []).find(y => y.id === x.videoId); return `${v ? `“${nowTitle(doc, v)}” ` : ''}${fmt(x)}`; };
  const evW = best.slice(0, 4).map(named);
  const parts = [d.forVideo || '', d.strengthWords ? `Evidence: ${d.strengthWords}.` : d.strength ? `Evidence: ${d.strength}.` : '',
    evW.length ? `Videos in this group: ${evW.join('; ')}${best.length > evW.length ? `; and ${best.length - evW.length} more on Live` : ''}.` : '',
    alts.length ? alts.join(' ') : '', ch?.words ? `One change to test: ${ch.words}` : '', est];
  return { title: `${i + 1}. ${d.words || d.title || d.label || 'A possible driver'}`, why: parts.filter(Boolean).join(' '), link, linkLabel: ch ? 'See it on Live, to test it' : 'See the numbers on Live', kind: 'info' };
}

/** L7: the length band and kind picked on Live, in Live's own words ("30 to 60 seconds, of the kind “Countdown”"), or ''. */
function viewNarrowing(fo) {
  const band = fo?.band ? (LIVE?.BANDS || []).find(b => b.id === fo.band)?.words || '' : '';
  let kind = ''; try { kind = fo?.kind ? (typeof LIVE?.kindWords === 'function' ? LIVE.kindWords(fo.kind) : fo.kind) : ''; } catch { kind = ''; }
  const kw = !kind ? '' : fo.kind === LIVE?.KIND_UNKNOWN ? 'whose kind is not known' : `of the kind “${kind}”`;
  return [band, kw].filter(Boolean).join(', ');
}
/** L7: what Live is showing, as one key (to notice a change) and in words (to say it to a screen reader once it changed). */
function liveView(doc, q) {
  try {
    if (typeof LIVE?.liveFocus !== 'function') return null;
    const fo = LIVE.liveFocus(doc, q), p = fo.video ? fo.videoPlatform : fo.platform;
    const key = [fo.pf, fo.age, fo.band, fo.kind, fo.metric, fo.videoId].join('|');
    const words = [fo.video ? `“${nowTitle(doc, fo.video)}”` : '', PN[p], LV_AGE_WORDS[fo.age], String(LIVE.metricAbout(p, fo.metric).label || '').toLowerCase(), viewNarrowing(fo) ? `${LV_NOUN[p] || LV_NOUN.youtube} ${viewNarrowing(fo)}` : ''].filter(Boolean).join(', ');
    return { key, words };
  } catch (e) { console.warn('Live engine: liveFocus', e); return null; }
}

/* ---------- Wave 6 help topic: "Where can my link go?" ----------
 * Answers only from the Money route's data: money.js placesFor(doc) (the one judge of which places he sees, for his platforms),
 * else money-data.js PLACES for his platforms. Each place keeps its Checked or Not confirmed label, the day it was read and its
 * first-party source link(s), as the Money route shows them. Nothing is fetched; the source links are plain links he can press. */
const DAY_MS = 864e5;
const pick = (o, ...ks) => { for (const k of ks) { const v = o?.[k]; if (v != null && v !== '') return v; } return ''; };
const READ_WORDS = (ymd) => { const t = Date.parse(String(ymd || '') + 'T12:00:00Z'); return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; };
const PUBLISHER = { youtube: 'YouTube', tiktok: 'TikTok', amazon: 'Amazon', ftc: 'the FTC', FTC: 'the FTC' };
function placePlatform(x) {
  const p = pick(x, 'platform'); if (p === 'youtube' || p === 'tiktok') return p;
  return /^tt-/.test(x?.id || '') ? 'tiktok' : /^yt-/.test(x?.id || '') ? 'youtube' : '';
}
function placeSources(x) {
  const S = MDATA?.SOURCES || {}, raw0 = x?.sources || x?.source || x?.src || [];
  return (Array.isArray(raw0) ? raw0 : [raw0]).map(s => typeof s === 'string' ? (S[s] ? { key: s, ...S[s] } : null) : s).filter(s => s && /^https:\/\//.test(s.url || ''));
}
/** The Checked or Not confirmed words for a place, with the day read (money.js's own words when it gives them). */
function placeStatus(x, srcs) {
  const st = String(pick(x, 'status', 'check', 'state')).toLowerCase().replace(/\s+/g, '_');
  const read = pick(x, 'read') || srcs.map(s => s.read).filter(Boolean).sort()[0] || MDATA?.READ || '';
  const conf = /not|unconfirmed/.test(st) ? false : /checked|confirmed/.test(st) ? true : null;
  /* money.js statusFor is the one judge of these words (Checked / Not confirmed, the day read, the 3-months line) when it is there */
  let viaEngine = '';
  try {
    if (typeof MONEY?.statusFor === 'function') { const r = MONEY.statusFor(x);
      if (typeof r === 'string') viaEngine = r;
      else if (r?.words) { const ok = r.status === (MDATA?.CHECKED || 'checked');
        /* Checked words carry the day read; Not confirmed adds it; the 3-months line when the page was read long ago */
        viaEngine = [r.words + (ok || !r.readWords ? '' : ` · ${r.readWords}`), r.staleWords || ''].filter(Boolean).join('. ');
        return { words: viaEngine, kind: ok ? 'ok' : 'warn' }; } }
  } catch (e) { console.warn('Money route: statusFor', e); }
  if (viaEngine) return { words: viaEngine, kind: conf === true ? 'ok' : conf === false ? 'warn' : 'idle' };
  const own = pick(x, 'statusWords', 'statusLabel');
  const s0 = srcs[0] || {}, p0 = pick(s0, 'publisher'), pub = PUBLISHER[p0] || p0 || PUBLISHER[placePlatform(x)] || '', kind = pick(s0, 'kind') || 'help page';
  let words = typeof own === 'string' && own ? own
    : conf === true ? `Checked on ${pub ? `${pub}'s` : 'the platform\'s'} own ${kind}${read ? `, ${READ_WORDS(read)}` : ''}`
    : conf === false ? `Not confirmed${pick(x, 'statusWhy', 'why', 'reason') ? `: ${pick(x, 'statusWhy', 'why', 'reason')}` : ''}` : '';
  if (read && !/\bread\b/i.test(words) && conf !== true) words += `${words ? ' · ' : ''}read ${READ_WORDS(read)}`;
  const t = Date.parse(read + 'T12:00:00Z'), stale = Number.isFinite(t) && Date.now() - t > 90 * DAY_MS;
  if (stale) words += `${words ? '. ' : ''}Read more than 3 months ago: check the page again before you rely on it.`;
  return { words, kind: conf === true ? 'ok' : conf === false ? 'warn' : 'idle' };
}
/** The line for one platform answered (money.js hiddenPlatformLine, the Money route's own words), with a leading space, or ''. */
function hidden(doc, mine) {
  try { if (typeof MONEY?.hiddenPlatformLine === 'function') { const w = MONEY.hiddenPlatformLine(doc); return w ? ` ${w}` : ''; } } catch (e) { console.warn('Money route: hiddenPlatformLine', e); }
  return mine.length === 1 ? ` You post on ${PN[mine[0]]} only, so ${mine[0] === 'youtube' ? 'TikTok' : 'YouTube'}'s places are hidden. Change this in Settings.` : '';
}
function moneyLinkCards(doc) {
  const mine = doc?.profile?.platforms?.length ? doc.profile.platforms : ['youtube', 'tiktok'];
  let list = null;
  try { const r = typeof MONEY?.placesFor === 'function' ? MONEY.placesFor(doc) : null; if (Array.isArray(r) && r.length) list = r; } catch (e) { console.warn('Money route: placesFor', e); }
  if (!list && Array.isArray(MDATA?.PLACES) && MDATA.PLACES.length) list = MDATA.PLACES.filter(x => mine.includes(placePlatform(x)));
  const link = '#/plan?tab=money&sec=places';
  const intro = { title: HELP_TOPICS['money-link'], kind: 'idle', focus: true, link, linkLabel: 'Open the Money route',
    why: `Each place your money link could go, for where you post (${platformsLabel(mine)}), from the Money route's list. Every answer says whether Tubeline checked it on the platform's own page, and the day it was read.${hidden(doc, mine)}` };
  if (!list || !list.length) return [{ ...intro, why: 'The Money route\'s list of places is not loaded yet. Open the Money route to read it there, or ask again in a moment.' }];
  const out = [intro];
  for (const p of ['youtube', 'tiktok']) {
    const xs = list.filter(x => placePlatform(x) === p); if (!xs.length || !mine.includes(p)) continue;
    /* R52: each group reads as the Money route's does: when no place there can be tapped for him yet, money.js placesSummary's
     * line comes first ("No place on TikTok can be tapped for you yet. Your next goal on TikTok: ..."), with the number it rests
     * on, its source and date; then the places he can use; then, apart, the places he cannot use yet or that are not for him
     * (`secondary`, the same split as the Money route's "Not now, or not for you") */
    let sum = null; try { sum = typeof MONEY?.placesSummary === 'function' ? MONEY.placesSummary(doc, p) : null; } catch (e) { console.warn('Money route: placesSummary', e); }
    const later = (x) => (typeof x.secondary === 'boolean' ? x.secondary : !!x.mark);
    const now = xs.filter(x => !later(x)), notNow = xs.filter(later), n = sum?.goal?.you?.number;
    /* no summary from money.js (not loaded yet) and nothing he can use: the Money route's own fallback words */
    const why = sum?.line ? [sum.line, n?.words && !sum.line.includes(n.words) ? n.words : ''].filter(Boolean).join(' ')
      : !now.length ? `No place on ${PN[p]} can be tapped for you yet: the reasons are below.` : '';
    const toItem = (x) => {
      const srcs = placeSources(x), st = placeStatus(x, srcs);
      const tap = pick(x, 'tapWords', 'tap', 'canTap'), say = pick(x, 'sayWords', 'say'), who = pick(x, 'whoWords', 'who'), note = pick(x, 'note', 'mark', 'later');
      /* a caveat with its own status (e.g. links without advanced features: Not confirmed) keeps its own label */
      const notes = (Array.isArray(x.notes) ? x.notes : []).filter(n => n && n.text).map(n => ({ text: n.text, status: placeStatus({ ...n, id: x.id, platform: x.platform }, placeSources(n)) }));
      return { name: pick(x, 'name', 'place', 'title', 'label') || x.id, tap: typeof tap === 'string' ? tap : tap === true ? 'Yes' : tap === false ? 'No' : '',
        who: typeof who === 'string' ? who : '', say: typeof say === 'string' ? say : '', todo: pick(x, 'todo', 'what') || '', note: pick(x, 'markWords') || (typeof note === 'string' && note.length > 12 ? note : ''),
        /* where he stands there, in money.js's words (youAt): a number Tubeline has comes with its source and date; one it does not
         * read says "Check this in YouTube Studio" */
        count: [x.you?.words || '', x.you?.number?.words && !String(x.you.words || '').includes(x.you.number.words) ? x.you.number.words : ''].filter(Boolean).join(' '), notes, status: st,
        sources: srcs.slice(0, 2).map(s => ({ title: pick(s, 'title', 'publisher') || 'Source', url: s.url })) };
    };
    out.push({ title: PN[p], kind: 'idle', why, link, linkLabel: `What to do, on the Money route`, items: now.map(toItem),
      itemsLater: notNow.map(toItem), laterLabel: `Not now, or not for you: ${notNow.length} ${notNow.length === 1 ? 'place' : 'places'} on ${PN[p]}` });
  }
  return out;
}

/* ---------- Wave 7: "How do I get the video file?" (docs/WAVE7-BRIEF.md section 4) ----------
 * Answered from export.js: the take's planned frames and length (framePlan), the size estimate (sizeEstimate, always labelled an
 * estimate) and whether its file is up to date (fileState, said in fileWords' words), with the brief's fixed sentences for the rest.
 * The practice voice is never said to be in a file; nothing is uploaded; Tubeline never contacts ElevenLabs. */
const VF_PRACTICE = 'The practice voice you hear in the player is this device\'s own voice. Browsers don\'t let any page record it, so it can\'t go into the file.';
const VF_UPLOAD = 'Nothing is uploaded. Upload it yourself: in YouTube Studio or the YouTube app as a Short, and in the TikTok app or TikTok Studio on the web.';
const vfClock = (sec) => { const s = Math.round(Number(sec) || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** The take whose page is open in Studio (#/studio/<vid>?take=<id>), or null. */
function openTake(doc, r) {
  if (r?.id !== 'studio' || !r.params?.[0] || !r.query?.take) return null;
  const v = (doc?.videos || []).find(x => x.id === r.params[0]), t = v ? (v.variants || []).find(x => x.id === r.query.take) : null;
  return t ? { v, t } : null;
}
function videoFileCards(doc, r) {
  const here = openTake(doc, r), EX = EXPORTER, call = (name, ...a) => { try { return typeof EX?.[name] === 'function' ? EX[name](...a) : null; } catch (e) { console.warn(`export.js ${name}`, e); return null; } };
  const link = here ? `#/studio/${here.v.id}?take=${here.t.id}&panel=file` : '#/studio';
  /* R64 (the owner's rule): in the demo nothing is saved to his computer (export.js canSaveFile: THE judge) */
  const canSave = EX && typeof EX.canSaveFile === 'function' ? !!call('canSaveFile', doc, here?.t || null) : doc?.mode !== 'demo';
  const DW = EX?.DEMO_FILE_WORDS || { watch: 'This is the demo, so the file is for watching only and is not saved to your computer.', elsewhere: 'In your own workspace, Save to this computer is on Studio\'s Video file card.' };
  const intro = { title: HELP_TOPICS['video-file'], kind: 'idle', focus: true, link, linkLabel: here ? `Open take ${here.t.label}'s Video file` : 'Open Studio',
    why: `In Studio, open a take whose cut plays: the card “Video file” is right after Review. Pick the sound, then press Make the video file. It is made in this browser, on this device, ${canSave ? 'and you save it where you choose.' : `and you can watch it there. ${DW.watch} ${DW.elsewhere}`}${here ? ` You are on take ${here.t.label} now.` : ''}` };
  const E = EX?.EXPORT || { width: 1080, height: 1920, fps: 30 };
  let what = `A vertical MP4 video file, ${E.width} x ${E.height}, ${E.fps} frames a second, as long as the take's planned scenes, with the captions drawn into the picture. No Tubeline mark is drawn on it.`;
  let state = '';
  if (here) {
    const plan = call('framePlan', here.t), size = plan ? call('sizeEstimate', plan.sec) : null;
    if (plan) { const n = plan.scenes.length, sz = size?.words ? ` ${size.words.charAt(0).toUpperCase()}${size.words.slice(1)}.` : '';
      what = `Take ${here.t.label}: a vertical MP4 video file, ${E.width} x ${E.height}, ${E.fps} frames a second, ${vfClock(plan.sec)} long (the planned length of its ${n} ${n === 1 ? 'scene' : 'scenes'}), with the captions drawn into the picture.${sz} No Tubeline mark is drawn on it.`; }
    const fs = call('fileState', here.t), fw = fs ? call('fileWords', fs, here.t, doc) : null;
    /* R61: where the file is now (fileWords' own sentence, as on Publishing and Studio's card on a later visit): "made but not
     * saved" says so; Tubeline never says a file reached his computer, only that he pressed Save */
    /* R62: and whether the file is still in this page (export.js heldFile, through fileWords: keep / older) */
    if (fw?.line) state = ` Take ${here.t.label} now: ${fw.line}${fs?.state === 'current' && fw.keep ? ` ${fw.keep}` : fs?.state === 'old' && fw.older ? ` ${fw.older}` : ''}`;
  }
  const sounds = 'No voice: pictures and captions only. My own voice, recorded here: with your microphone, scene by scene or all in one go; the microphone is used only when you press Record. An audio file I made: for example a voice you made yourself with ElevenLabs; download it there and choose it here. Tubeline doesn\'t contact ElevenLabs.';
  return [intro,
    { title: 'What is in the file', kind: 'idle', why: `${what}${state}` },
    { title: 'Why the practice voice can\'t be in it', kind: 'idle', why: VF_PRACTICE },
    { title: 'Three choices for its sound', kind: 'idle', why: sounds },
    { title: 'You upload it yourself', kind: 'idle', why: canSave ? `${VF_UPLOAD} Tubeline keeps only a note that the file was made. The file itself stays in this page only until it is closed or reloaded, so save it to this computer.`
      : `Nothing is uploaded. In your own workspace you save the file, then upload it yourself: in YouTube Studio or the YouTube app as a Short, and in the TikTok app or TikTok Studio on the web. ${DW.watch} Tubeline keeps only a note that it was made; the file stays in this page only until it is closed or reloaded.` }];
}

const PROVIDER = { youtube: 'YouTube', tiktok: 'TikTok', elevenlabs: 'ElevenLabs' };
const STEP_WORDS = { script: 'the script', facts: 'the fact check', storyboard: 'the storyboard', visuals: 'the pictures', narration: 'narration', captions: 'captions', assembly: 'putting the cut together', metadata: 'the title and description', preflight: 'the final checks' };
/* Why each question is asked: ONE source of truth, contracts.js SETUP_FIELDS[].why (lead-owned). Setup, the setup
 * summary, Settings and this panel all show that exact sentence, so no screen claims a use the demo does not have. */
/* Wave 3 made some of those sentences out of date (Studio now makes demo takes with the browser voice and compares
 * the estimate with the budget answers). Until the lead updates contracts.js, these say what is true today. */
const WHY_NOW = {
  format: 'Picks YouTube Shorts, TikTok or both for this channel, and how many seconds your videos run. Research uses it to count each channel\'s niche fit, ideas show it, and Studio\'s final checks compare each take\'s length with it. RICHARD will write scripts to this length once its AI is switched on. Instagram Reels is set for each brand on Brands.',
  audience: 'Shown on your ideas so you can judge them for your viewers. The example scripts in the demo are written in English; RICHARD will write in your language once its AI is switched on.',
  voice: 'Describes how scripts should sound, for when RICHARD writes them. The example scripts in the demo were written by hand, so your tone is not used yet. The voice that reads demo takes aloud is chosen in Settings, Voice.',
  budget: 'The estimate shown before making takes is compared with these answers. Once real production is switched on they will cap spending per video and per month. Nothing is spent in the demo.'
};
export const whyFor = (k) => WHY_NOW[k] || (SETUP_FIELDS.find(f => f.k === k) || {}).why || '';
/** "$0 a video and $0 a month" is a real answer (free tools only). The defaults are $5 and $40, so 0 and 0 can only
 *  come from the owner. store.missingSetupFields counts it as missing; this corrects that one case. */
export const budgetIsZero = (p) => Number(p.budgetPerVideo) === 0 && Number(p.budgetPerMonth) === 0;
export const FREE_ONLY = '$0, free tools only';
/** Setup questions still unanswered: store.missingSetupFields, except that a $0 budget counts as answered. */
export function missingFields(store, d = store.get()) {
  return store.missingSetupFields(d).filter(f => !(f.k === 'budget' && budgetIsZero(d.profile)));
}
const CONN_WORDS = {
  [CONN.OK]: ['Connected', 'ok'], [CONN.SKIPPED]: ['Skipped for now', 'warn'], [CONN.NONE]: ['Not connected', 'idle'],
  [CONN.EXPIRED]: ['Needs reconnecting', 'warn'], [CONN.ERROR]: ['Not working', 'bad'], [CONN.TESTING]: ['Testing…', 'info']
};
export const connWords = (s) => CONN_WORDS[s] || ['Unknown', 'idle'];
const FIELD = Object.fromEntries(SETUP_FIELDS.map((f, i) => [f.k, { ...f, i }]));

/** Budget answers: the number stored in the profile, and the label shown for it. */
export const BUDGET_VIDEO = [[0, FREE_ONLY], [2, 'Under $2'], [5, '$2–5'], [10, '$5–10'], [25, '$10–25'], [50, '$25+']];
export const BUDGET_MONTH = [[0, FREE_ONLY], [20, '$20'], [40, '$40'], [75, '$75'], [150, '$150'], [300, '$300+']];
/** Uploads a week: the number stored in profile.cadencePerWeek, and the label shown for it. R22: every option is ONE number,
 *  so the answer reads the same everywhere it is shown. "4–5 a week" was stored as 4, and the check page, Settings and
 *  Overview then said "4 a week", "Your target: 4 uploads a week" and "1 of 4". Every day is 7, and its label says so, as
 *  Overview does ("uploads every day", "7 a week"). A number typed under Other reads "6 a week". */
export const CADENCE = [[1, '1 a week'], [2, '2 a week'], [3, '3 a week'], [4, '4 a week'], [5, '5 a week'], [7, 'Every day (7 a week)']];
export const cadenceLabel = (n) => (CADENCE.find(([v]) => v === Number(n)) || [n, Number(n) + ' a week'])[1];
/** True when setup has been finished before (R22): a restarted setup is a second run, not the first. From the activity list,
 *  or, should that line have scrolled out of its last 500, from the note setup leaves at a finish (ui.setupFinishedAt). */
export function finishedBefore(d) {
  return !!d?.setup?.done || !!d?.ui?.setupFinishedAt || (d?.audit || []).some(e => e.action === 'setup.finish');
}
/** R71: where setup stands, ONE judge. RICHARD's card said "Setup has not started" (step 0) while the top bar said "Setup in
 *  progress" and Overview "5 of 10 answers still missing" (the demo comes with answers filled in). RICHARD's card, the top bar's
 *  chip (shell.js healthHtml) and Overview's setup item (shell.js setupItem) all read this. null once setup is finished.
 *  {again, started, miss (the questions left, missingFields), missWords, chip, title} */
export function setupStatus(store, d) {
  if (!d || d.setup?.done) return null;
  const miss = missingFields(store, d), N = SETUP_FIELDS.length, again = finishedBefore(d);
  const started = again || (d.setup?.step || 0) > 0 || miss.length < N || (d.setup?.skipped || []).length > 0;
  const missWords = miss.length ? `${miss.length} of ${N} answers still missing` : 'All answers are in';
  return { again, started, miss, missWords,
    chip: again ? 'Setup started again' : started ? 'Setup in progress' : 'Setup not started',
    title: again ? `Setup started again: ${missWords.toLowerCase()}` : started ? `Setup in progress: ${missWords.toLowerCase()}` : 'Setup has not started' };
}

/* ElevenLabs list prices as written in docs/PROVIDERS.md (noted 6 Dec 2026, not checked live), the same ones the estimate
 * before making takes uses (production-demo.js): Starter $6 a month for 75,000 characters; $0.08 per 1,000 beyond it. */
const STARTER_PRICE = 6, STARTER_CHARS = 75000, PER_1K = 0.08;
const money = (n) => '$' + (Math.round(n * 100) / 100).toFixed(2);
const int = (n) => Math.round(n).toLocaleString('en-US');
/**
 * Does the budget fit the upload goal? A Tubeline estimate on the same basis as the estimate before making takes: three takes
 * of each video narrated by ElevenLabs, a month of uploads at the owner's weekly count, inside the Starter plan's characters
 * or paying for the rest. (The old rule multiplied the per-video LIMIT by the uploads, which is a ceiling, not a cost, and
 * asked for amounts like $44 that are not a setup option.) Returns null when there is nothing to compare.
 * {perVideoChars, videosAMonth, chars, extraChars, monthNeed, monthFits, videoCost, videoFits}
 */
export function budgetFit(p = {}) {
  const perWeek = Number(p.cadencePerWeek) || 0, secs = Number(p.lengthSec) || 45;
  if (!perWeek) return null;
  let perVideoChars = 0;
  try { perVideoChars = Number(PRODUCTION?.estimate?.({ lengthSec: secs, platforms: p.platforms }, { profile: p })?.chars) || 0; } catch {}
  if (!perVideoChars) perVideoChars = Math.round(secs * 2.5 * 6) * 3;    // the estimate's own rule: about 2.5 words a second, 6 characters a word, three takes
  const videosAMonth = perWeek * 52 / 12, chars = Math.round(perVideoChars * videosAMonth), extraChars = Math.max(0, chars - STARTER_CHARS);
  const monthNeed = Math.ceil((STARTER_PRICE + extraChars * PER_1K / 1000) * 100) / 100;
  const videoCost = Math.round(perVideoChars * PER_1K / 1000 * 100) / 100;
  return { perVideoChars, videosAMonth, chars, extraChars, monthNeed, monthFits: Number(p.budgetPerMonth) >= monthNeed,
    videoCost, videoFits: Number(p.budgetPerVideo) >= videoCost };
}
/**
 * The estimate before making takes in four short facts, for the TOP of that dialog (R20: on a phone the time, the total and the
 * budget check were a scroll away while "Make three takes" was already pinned in reach). Worked out from the same estimate and
 * summary as the full lines under it (production-demo.js estimate and estimateSummary), so the two never disagree.
 * est = estimate(video, doc), sum = estimateSummary(est, doc); seed = the example project (its takes are really made now).
 * Returns [{label, value, note?}]: demo time, what real takes of this video would cost (note: its three takes, on top of the
 * plan's monthly price, and what the total leaves out), the per-video budget answer, and what is charged now.
 */
export function estimateGlance(est, sum, doc, { seed = true } = {}) {
  const p = doc?.profile || {}, total = Number(sum?.total) || 0, vb = Number(p.budgetPerVideo) || 0, mins = Number(est?.minutesDemo) || 0;
  const lab = (BUDGET_VIDEO.find(([v]) => v === vb) || [vb, '$' + vb])[1];
  /* lines with no price yet are left out of the total, as the full total says ("Not in this total: ...") */
  const unpriced = (est?.lines || []).filter(l => l.estimate && String(l.basis || '').startsWith('Not priced yet')).map(l => l.provider);
  /* R21: the total is for THIS video (its three takes) and comes on top of the ElevenLabs plan's monthly price, which the full
   * lines and the budget sentence mention further down; the headline says both, so "Up to $0.17" never reads as all it costs.
   * The plan's character allowance is not given a size here, as in the estimate itself (production-demo.js ALLOWANCE_WORDS). */
  const plan = `Its three takes, on top of ElevenLabs' $${STARTER_PRICE}-a-month Starter plan.`;
  return [
    seed ? { label: 'Demo time, sped up', value: mins ? `About ${mins} minutes` : 'Not worked out' }
      : { label: 'Made now', value: 'Nothing: it waits' },
    { label: seed ? 'Real takes, estimated' : 'Once switched on, estimated', value: `Up to ${money(total)} for this video`,
      note: plan + (unpriced.length ? ` Not counted: ${unpriced.join(', ')} (not priced yet).` : '') },
    { label: 'Your budget a video', value: vb ? budgetVerdict(total, vb, lab) : `“${lab}”: real narration waits for your OK`,
      note: vb ? `Your answer: “${lab}” a video` : '' },
    { label: 'Charged now', value: '$0.00' }
  ];
}
/* The per-video total against the budget answer, in words that are true for the number (R21: "Within “$2–5”" was shown for
 * $0.17, which is below that range). A range answer ("$2–5") is a limit of its top figure, as the full budget sentence says
 * ("no more than $5, the top of your answer"); an open answer ("$25+") has no top, so a total under its stored figure fits it. */
function budgetVerdict(total, vb, lab) {
  if (/\+$/.test(lab)) return total <= vb ? `Fits your “${lab}” answer` : `More than $${vb}`;
  return total < vb ? `Under your $${vb} limit` : total === vb ? `At your $${vb} limit` : `Over your $${vb} limit`;
}
/** The smallest setup option that covers an amount ($0 "free tools only" never counts), or null when none does. */
const optionFor = (list, need) => list.find(([v]) => v > 0 && v >= need) || null;

/* Tubeline makes short vertical videos (9:16) for YouTube Shorts and TikTok only (owner, 2026-12-07). */
/** Length answers: the number of seconds stored in profile.lengthSec, and the one label used everywhere for it.
 *  Short videos run 15 to 90 seconds (round 16: "Up to 3 minutes" was outside that range, so setup and Settings no longer
 *  offer it). A 180 saved earlier still reads as "Up to 3 minutes" (LEGACY_SECS) until the owner picks a length again. */
export const SHORT_SECS = [[15, '15 seconds'], [30, '30 seconds'], [45, '45 seconds'], [60, '60 seconds'], [90, '90 seconds']];
export const SHORT_MIN_SEC = 15, SHORT_MAX_SEC = 90;
const LEGACY_SECS = [[180, 'Up to 3 minutes']];
/** R29: the length answer is a target, not a limit, in the words setup, Settings and Research share. Studio's final checks
 *  (production-demo.js lengthRange) call a take fine within a window around the answer, and for the longest answer that window
 *  runs past it (90 seconds: 81 to 99), so no screen may call 90 seconds Tubeline's ceiling.
 *  R30: the figures are for the length the owner has picked (sec), the same window Research shows ("27 to 33 seconds (within
 *  10%)" for 30 seconds); it always gave the 90-second example, even with 30 or 45 seconds picked. Nothing picked yet (or Studio's
 *  rule not loaded): the rule without figures. P: the production module or {lengthRange} (setup.js passes its own import, so
 *  the figures do not wait for this module's side load). Returns {rule, figures}: rule the sentence that never changes,
 *  figures the one about the picked length ('' when there is none), so a form can swap only that part as the pick changes. */
export function targetParts(sec = 0, P = PRODUCTION) {
  const n = Number(sec) || 0, rule = 'The length you pick is a target, not a limit: Studio\'s final checks call a take fine when it runs close to it.';
  let r = null; if (isOfferedLength(n)) { try { r = P?.lengthRange?.({ lengthSec: n }) || null; } catch { r = null; } }
  if (!r || r.upTo) return { rule, figures: '' };
  /* at 15 seconds the window cannot go lower (r.floored): its own words say so ("up to 3 seconds over, and never under 15") */
  const past = r.hi > SHORT_MAX_SEC ? ` So a take can run a little past ${SHORT_MAX_SEC} seconds, the longest length setup offers.` : '';
  return { rule, figures: `With ${secondsLabel(n)}, that is ${r.fineWords.replace(/^from /, '')} (${r.withinWords}).${past}` };
}
/** targetParts as one sentence or two. */
export function targetWords(sec = 0, P = PRODUCTION) {
  const { rule, figures } = targetParts(sec, P);
  return figures ? `${rule} ${figures}` : rule;
}
/** True when a saved length is one the length question offers today. */
export const isOfferedLength = (n) => SHORT_SECS.some(([v]) => v === Number(n));
/** Where the owner posts, in words (profile.platforms holds the keys). */
export const PLATFORM_WORDS = { youtube: 'YouTube Shorts', tiktok: 'TikTok' };
const PLATFORM_ORDER = ['youtube', 'tiktok'];
/** 'YouTube Shorts and TikTok' | 'YouTube Shorts' | 'TikTok'. Takes a profile (or video) with .platforms, or the list itself.
 *  An empty or missing list reads as both, the same default contracts.js stores. */
export function platformsLabel(p) {
  const list = Array.isArray(p) ? p : (p && p.platforms) || [];
  const on = PLATFORM_ORDER.filter(k => list.includes(k));
  return (on.length ? on : PLATFORM_ORDER).map(k => PLATFORM_WORDS[k]).join(' and ');
}
/** R30: a place the owner can connect but did not pick in "Where you post and how long", in words for beside its status:
 *  "not used: you chose YouTube Shorts only". '' when it is used (or is not a place to post, such as ElevenLabs). Settings >
 *  Connections showed TikTok as plainly "Connected" when the answer was YouTube Shorts only. */
export function notUsedWords(p, provider) {
  const list = Array.isArray(p) ? p : (p && p.platforms) || [];
  const on = PLATFORM_ORDER.filter(k => list.includes(k));
  if (!PLATFORM_ORDER.includes(provider) || !on.length || on.includes(provider)) return '';
  return `not used: you chose ${platformsLabel(on)} only`;
}
/** A length in seconds as the setup answer words: '45 seconds', 'Up to 3 minutes'; a length not on the list: '50 seconds'. */
export const secondsLabel = (n) => ([...SHORT_SECS, ...LEGACY_SECS].find(([v]) => v === Number(n)) || [n, Number(n) + ' seconds'])[1];
/** The format answer in words: 'YouTube Shorts and TikTok, 45 seconds' | 'TikTok, up to 3 minutes'. */
export function formatLabel(p = {}) {
  const len = secondsLabel(Number(p.lengthSec) || 45);
  return platformsLabel(p) + ', ' + len[0].toLowerCase() + len.slice(1);
}

/* ---------- one length story (R18): Research's idea panel, the Proceed dialog and this panel all say it this way ----------
 * Too long or too short is judged ONLY by Studio's own rule (production-demo.js lengthRange and lengthCheck): fine within 10%
 * of the answer (at least 3 seconds); further out is "Look at this", which does not stop approval; more than a third longer
 * or shorter than the answer, or under 15 seconds, is "Needs you", which DOES stop approval (store.approveTake refuses a take
 * with an open "Needs you" finding) until the owner marks it fine with a reason or changes the answer, or, for a take that
 * runs LONG, shortens it. R29: the advice follows the direction of the gap, as Studio's own check does ("Shorten some scenes"
 * only when the take is over): shortening a take that is already too short makes it worse. A take that is already approved
 * stays approved when its check needs him later: the words then say so ("keep the approval only if it still fits"), as Studio
 * and Overview do, never "cannot be approved". The words come from the real numbers, never from a rounder rule of thumb. */
const SEV_WORDS = { block: 'Needs you', warn: 'Look at this', info: 'Note' };
const andJoin = (xs) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
const takesWord = (labels) => labels.length === 1 ? `Take ${labels[0]}` : `Takes ${andJoin(labels)}`;
/** The length finding Studio has for a take's current version, or null (the final checks have not run on it yet). */
export function lengthFindingOf(t) {
  return (t?.findings || []).find(f => f.check === 'length' && f.version === t.version) || null;
}
/**
 * How takes' real lengths compare with the owner's length answer, in words. items: [{label, secs, sev?, resolved?, reason?,
 * approved?}]; sev is the severity Studio's final checks gave the take ('block'|'warn'|'info'); when missing it is worked out
 * with Studio's own lengthCheck; approved: the take is the video's approved take (R29).
 * P = the production module (or {lengthRange, lengthCheck}); this panel loads it on the side.
 * Returns null when there is nothing to compare, else
 * {span: "48 to 49 s", gap: "11 to 12 s (about 18 to 20%) under your 60 s answer", rule: "fine from 54 to 66 seconds (within 10%)",
 *  level: 'fine'|'look'|'block', blockLabels, lookLabels, markedLabels, why (the "Needs you" reason), gate (what that means for
 *  approval, one or two sentences), short (the gate in a few words), marked (R28: "You marked the length of Take C as fine, so
 *  it no longer stops approval." or ''; gate already ends with it, and any shorter line that quotes the gap must add it too),
 *  approvedBlockLabels (R29: the approved take whose length check needs him again; it stays approved)}.
 */
export function lengthVerdict(items, doc, video = null, P = PRODUCTION, { ahead = false } = {}) {
  if (!P || typeof P.lengthRange !== 'function' || !doc) return null;
  const r = P.lengthRange(doc.profile || {}, video); if (!r) return null;
  const list = (items || []).map(x => ({ ...x, secs: Math.round(Number(x.secs) || 0) })).filter(x => x.secs > 0); if (!list.length) return null;
  for (const x of list) if (!x.sev) x.pending = true;
  for (const x of list) if (!x.sev) { try { x.sev = P.lengthCheck?.({ scenes: [{ dur: x.secs }] }, doc)?.severity || ''; } catch { x.sev = ''; } }
  for (const x of list) if (!x.sev) x.sev = x.secs >= r.lo && x.secs <= r.hi ? 'info' : 'warn';
  const secs = list.map(x => x.secs), lo = Math.min(...secs), hi = Math.max(...secs);
  const span = lo === hi ? `${lo} s` : `${lo} to ${hi} s`, t = r.target;
  const pct = (d) => Math.round(Math.abs(d) / t * 100), range = (a, b, unit = '') => a === b ? `${a}${unit}` : `${a} to ${b}${unit}`;
  let gap;
  if (r.upTo) gap = hi <= r.hi && lo >= r.lo ? `inside your answer “${secondsLabel(t)}”` : `outside your answer “${secondsLabel(t)}”`;
  else {
    const ds = secs.map(s => s - t), over = ds.filter(d => d > 0), under = ds.filter(d => d < 0);
    if (!over.length && !under.length) gap = `exactly your ${t} s answer`;
    else if (over.length && under.length) gap = `from ${Math.max(...under.map(Math.abs))} s under to ${Math.max(...over)} s over your ${t} s answer`;
    else {
      const side = over.length ? 'over' : 'under', ab = (over.length ? over : under).map(Math.abs), some = ab.length < ds.length;
      const a = Math.min(...ab), b = Math.max(...ab), pa = pct(a), pb = pct(b);
      gap = `${some ? 'up to ' + b : range(a, b)} s (about ${some ? pb : range(pa, pb)}%) ${side} your ${t} s answer`;
    }
  }
  /* R30: in Studio's own words (lengthCheck: "Fine from 15 to 18 seconds (up to 3 seconds over, and never under 15 seconds, ...)");
   * "within 3 seconds" took in 12 to 14 seconds for a 15-second answer, which Studio calls under the shortest length */
  const rule = r.upTo ? `fine ${r.fineWords}` : `fine ${r.fineWords} (${r.withinWords})`;
  const open = list.filter(x => x.sev === 'block' && !x.resolved), looks = list.filter(x => x.sev === 'warn' && !x.resolved), marked = list.filter(x => x.resolved && x.sev !== 'info');
  const labels = (xs) => xs.map(x => x.label).filter(Boolean), all = (xs) => xs.length === list.length;
  /* "each take" before the takes are made (ahead) or when it is all of them; otherwise the takes by name */
  const name = (xs) => (ahead || labels(xs).length !== xs.length) && all(xs) ? (xs.length > 1 ? 'each take' : 'the take') : labels(xs).length === xs.length ? takesWord(labels(xs)) : xs.length > 1 ? 'some takes' : 'one take';
  const mark = ahead || list.every(x => x.pending) ? 'will mark' : 'mark';   // before the final checks have run on these takes
  /* the "Needs you" reason in Studio's own words: past half or one and a half times the answer the stronger words are true;
   * R29: between those and Studio's "a third" line, the reason Studio's check gives (it was left out, so a 49 s take against a
   * 90 s answer read "Needs you" with no reason) */
  const reasonOf = (x) => x.secs < 15 ? 'under 15 seconds, the shortest length setup offers' : r.upTo ? 'over your length answer'
    : x.secs > r.blockHi ? 'more than half as long again as your answer' : x.secs < r.blockLo ? 'less than half of your answer'
    : x.secs > t ? r.needOverWords || '' : r.needUnderWords || '';
  const whyOf = (xs) => [...new Set(xs.map(reasonOf).filter(Boolean))].join('; ');
  const why = whyOf(open);
  const level = open.length ? 'block' : looks.length ? 'look' : 'fine';
  /* R29: which way the takes are off decides the advice, as in Studio's own check: only a take that runs long can be fixed by
   * shortening it. 'long' | 'short' | 'mixed' (some of each) */
  const longOf = (x) => r.upTo ? x.secs > r.hi : x.secs > t;
  const sideOf = (xs) => xs.every(longOf) ? 'long' : xs.some(longOf) ? 'mixed' : 'short';
  const alsoShorten = ' (a take that runs long can also be shortened)';
  const waitFix = (xs) => { const k = sideOf(xs);
    if (xs.length > 1) return k === 'long' ? 'a take can be approved only after you mark its length check as fine with a reason or shorten it, or after you change your length answer'
      : `a take can be approved only after you mark its length check as fine with a reason, or after you change your length answer${k === 'mixed' ? alsoShorten : ''}`;
    return k === 'long' ? 'it cannot be approved until you mark its length check as fine with a reason, shorten it, or change your length answer'
      : 'it cannot be approved until you mark its length check as fine with a reason or change your length answer'; };
  const untilOf = (xs) => sideOf(xs) === 'long' ? 'until its length check is marked fine with a reason, the take is shortened, or your length answer changes'
    : `until its length check is marked fine with a reason or your length answer changes${sideOf(xs) === 'mixed' ? alsoShorten : ''}`;
  /* R29: the approved take whose length check needs him after approval (the answer changed) stays approved: never "cannot be
   * approved" (Studio: "Approved, but … need you. Keep the approval only if the take still fits") */
  const waitOpen = open.filter(x => !x.approved), apprOpen = open.filter(x => x.approved);
  const waitLooks = looks.filter(x => !x.approved), apprLooks = looks.filter(x => x.approved);
  const apprName = (xs) => labels(xs).length ? takesWord(labels(xs)) : 'the approved take';
  /* one sentence: the rule, then what it means for these takes ("so they mark ... “Needs you”: ...") */
  const clauses = [];
  if (waitOpen.length) { const w = whyOf(waitOpen); clauses.push(`${mark} the length of ${name(waitOpen)} “${SEV_WORDS.block}”${w ? ` (${w})` : ''}: ${waitFix(waitOpen)}`); }
  if (apprOpen.length) { const w = whyOf(apprOpen), same = waitOpen.length && w === whyOf(waitOpen);   // the same reason is not said twice
    clauses.push(`${mark} the length of ${apprName(apprOpen)} “${SEV_WORDS.block}”${same ? ' too' : w ? ` (${w})` : ''}: it stays approved, but keep the approval only if the take still fits (mark its length check as fine with a reason, or take back the approval)`); }
  if (waitLooks.length) clauses.push(`${mark} the length of ${name(waitLooks)} “${SEV_WORDS.warn}”, which does not stop you approving ${waitLooks.length > 1 ? 'them' : 'it'}`);
  if (apprLooks.length) clauses.push(`${mark} the length of ${apprName(apprLooks)} “${SEV_WORDS.warn}”, which leaves it approved`);
  /* R28: with the owner's own reason, word for word, when one take is marked (Studio and the approve dialog show it too) */
  const why1 = marked.length === 1 && marked[0].reason ? ` (your reason: “${marked[0].reason}”)` : '';
  /* "no longer stops approval" only when each one marked was a "Needs you" (a "Look at this" never stopped it) */
  const freed = marked.length && marked.every(x => x.sev === 'block') ? `, so ${marked.length > 1 ? 'they no longer stop' : 'it no longer stops'} approval` : '';
  const markedWords = marked.length ? ` You marked the length of ${name(marked)} as fine${why1}${freed}.` : '';
  const gate = clauses.length ? `Studio's final checks call a take ${rule}, so they ${clauses.join('; and they ')}.${markedWords}`
    : `Close enough for Studio's final checks, which call a take ${rule}.${markedWords}`;
  /* R25: one take of several read "it can be approved until …", the opposite of what Studio does */
  let short = '';
  if (waitOpen.length) short = `Studio's final checks ${mark} ${all(waitOpen) ? 'this' : `the length of ${name(waitOpen)}`} “${SEV_WORDS.block}”: ${all(waitOpen) ? 'no take can' : waitOpen.length > 1 ? 'neither can' : 'it cannot'} be approved ${untilOf(waitOpen)}.`;
  if (apprOpen.length) short += short ? ` ${apprName(apprOpen)} is approved, but its length check needs you too: keep the approval only if the take still fits.`
    : `Studio's final checks ${mark} the length of ${apprName(apprOpen)} “${SEV_WORDS.block}”: it stays approved, but keep the approval only if the take still fits.`;
  if (level === 'look') short = `Studio's final checks ${mark} this “${SEV_WORDS.warn}”: they call a take ${r.upTo ? `fine ${r.fineWords}` : `fine ${r.fineWords}, ${r.withinWords}`}. It does not stop approval.`;
  return { span, gap, rule, level, why, gate, short, marked: markedWords.trim(), target: t, blockLabels: labels(open), lookLabels: labels(looks), markedLabels: labels(marked), approvedBlockLabels: labels(apprOpen) };
}
/** The takes of a video as lengthVerdict items: Studio's stored length finding for each take's current version, if any, and
 *  whether the take is the approved one (R29). */
export function takeItems(video, P = PRODUCTION) {
  if (!video || !P || typeof P.takeSeconds !== 'function') return [];
  return (video.variants || []).map(t => { const f = lengthFindingOf(t); return { label: t.label, secs: P.takeSeconds(t), sev: f?.severity || '', resolved: !!f?.resolved, reason: fineReason(f), approved: video.approvedVariantId === t.id }; });
}
/** The owner's own reason for marking a finding as fine, word for word ('' when there is none): Studio saves it as
 *  "Marked as fine: <reason>", with " (kept from version 4 …)" added when it carried over to a new version. */
export function fineReason(f) {
  const m = f?.resolved && /^Marked as fine\s*:\s*([\s\S]*)$/i.exec(String(f.resolution || ''));
  return m ? m[1].replace(/\s*\(kept[^()]*\)\s*$/i, '').trim() : '';
}

/** What the example project's takes really run against the length answer ('' when there is nothing to say), judged by Studio's
 *  own rule and saying plainly whether it stops approval. The example scripts were written by hand and do not change with the
 *  answer, so a short answer can leave them long. */
function exampleLengthWords(doc) {
  const P = PRODUCTION, ex = doc.videos.find(v => v.seed), seed = ex && P?.seedFor?.(ex); if (!seed || typeof P.takeSeconds !== 'function') return '';
  const items = ex.variants.length ? takeItems(ex, P) : seed.takes.slice(0, 3).map((t, i) => ({ label: t.label || 'ABC'[i], secs: P.takeSeconds(t) }));
  const v = lengthVerdict(items, doc, ex, P, { ahead: !ex.variants.length }); if (!v) return '';
  return ` The example project's takes run ${v.span}: ${v.gap}. They were written by hand for the demo and do not change with your answer. ${v.gate}`;
}

/**
 * R26: the ONE estimate dialog before production (views/research.js productionDialog), for every way in: Research's "Proceed to
 * production" and Studio's "Make three takes". It shows the estimate at a glance, the takes, the length against the owner's
 * answer (with the warning when the takes run outside Studio's "fine" window), the estimate line by line and what the demo
 * charges, so the owner reads the same facts whichever page he starts from.
 * productionDialog(ctx, { videoId } | { ideaId }, { leave?(href), started?(videoId, words) }) -> Promise<boolean>
 * Loaded on demand, so this panel never depends on Research loading. Resolves false when the dialog could not be opened
 * (no such idea or video, or Research failed to load); the caller then keeps its own way.
 */
export async function productionDialog(ctx, target, opts) {
  let m = null;
  try { m = await import('./views/research.js'); } catch (e) { console.warn('The estimate dialog could not be loaded', e); return false; }
  return typeof m?.productionDialog === 'function' ? m.productionDialog(ctx, target, opts) : false;
}

/** Time zone option labels, as the setup question shows them. */
/** R78: one account's day today (its brand's calendar day), the one answer the account page's Today and Pace and RICHARD give, read
 *  from the deciding functions: the day's number and its count (schedule.dayCount: what went up, what is still to post, and `over`,
 *  its own words naming the posts to skip when more is still to post than the day allows; posts that went up are never "over"),
 *  and whether anything can still post today (brands.todayOf's open times, and today's posts still to post that can post or move to
 *  an allowed time: schedule.postView). null for a paused account or one on his personal list.
 *  {cap, why, note, over, still, none, words} */
export function paceToday(doc, a, now = Date.now()) {
  const b = BR.brandById(doc, a?.brandId);
  if (!a || !b || a.paused || BR.isPersonalClash(doc, a)) return null;
  const ymd = ymdIn(b.timeZone, now), sd = SCH.slotsForDay(doc, a, ymd), dc = SCH.dayCount(doc, a, ymd, now), t = BR.todayOf(doc, a, now);
  const over = dc.overWords;
  /* R79: a post held back only by the 2-hour gap can still go up later today, so it counts as still to post */
  /* R83 (reviewers R82): a missed post can't go up today any more (it is moved to the next free time or skipped), so its place in
   * today's number is lost, like a time that passed */
  /* R87 (reviewers R87: after Plan the next 3 days, a suggested time on the brand's day, not passed, was counted as a place that "can no
   * longer post"): a suggested time still to come that approving the video would use (not in his quiet hours, not moved: postView) holds
   * one of today's places, so it counts as still to post too */
  const live = t.list.map(p => SCH.postView(doc, p, now)).filter(v => (['due', 'planned'].includes(v.state) && (!v.clash || v.clash.kind === 'gap') && (!v.quiet || v.fix?.at))
    || (v.state === 'pencil' && !v.quiet && !v.pencilMoved && Date.parse(v.post.at) > now));
  /* R83: "today" is the brand's day; when that is not his phone's day, its weekday and clock (schedule.brandToday) */
  const td = SCH.brandToday(doc, b, now, true), tdIts = td === 'today' ? 'its times today' : `its times ${td}`;
  /* R86 (reviewers R86: "Nothing more can post today" while the hand-off card of a post planned for a later day offered "Post it now
   * anyway? … it counts as posted today", and doing so made the card "1 of 1 today"): a planned post of a later day that
   * schedule.earlyPost lets him post now (no problem: today's number and the gap allow it) can still go up today, so it counts too */
  const ids = new Set(t.list.map(p => p.id));
  const early = (doc.posts || []).filter(p => p.accountId === a.id && p.state === 'planned' && !ids.has(p.id) && Date.parse(p.at) > now)
    .filter(p => { const e = SCH.earlyPost(doc, p, now); return !!e && !e.problem; }).length;
  const still = live.length + t.open + early, none = !over && sd.cap > dc.posted.length && !still ? `Nothing more can post ${td}: ${tdIts} have passed, were missed or are in your quiet hours.` : '';
  /* R79: how many of today's number can no longer go up (their times passed or are in his quiet hours). Brands home's "of N", the
   * account cards and Settings > Brands and accounts read this, so the total never promises a post that cannot happen. */
  const lost = over ? 0 : Math.max(0, sd.cap - dc.posted.length - still);
  /* R87: the same day words as the card next to it ("0 of 2 on Mon (New York time) · 1 of the 2 on Mon (New York time) can no longer post") */
  const short = none ? `Nothing more can post ${td}` : lost ? `${lost} of ${td === 'today' ? `today’s ${sd.cap}` : `the ${sd.cap} ${td}`} can no longer post` : '';
  const qn = quietNote(sd, b, dc);
  return { cap: sd.cap, why: sd.why, note: qn, over, still, none, lost, short, words: `Today it may post: ${sd.cap} · ${sd.why}.${qn ? ` ${qn}` : ''}${over ? ` ${over}` : ''}${none ? ` ${none}` : ''}` };
}
/** R79: the account page's sentence when post times of today fall in his quiet hours, said next to "Today it may post: N" without
 *  contradicting it: today's number stays N; only fewer of its times can be planned. '' when none is lost. */
function quietNote(sd, b, dc = null) {
  /* R80 (reviewers R79: "Only 2 of 3" stayed after the quiet post was moved into the day): the posts already on today outside his quiet
   * hours (posted, or still to post and within the number) count as planned too, so once he moves the quiet one, the line goes */
  const have = dc ? Math.min(sd.cap || 0, dc.posted.length + dc.keep.length) : 0, free = Math.max(sd.free || 0, have);
  const lost = Math.max(0, (sd.cap || 0) - free); if (!lost || !sd.dropped?.length) return '';
  const times = sd.dropped.map(d => BR.hmWords(d.time)), one = times.length === 1;
  const head = free ? `Only ${free} of today’s ${sd.cap} posts can be planned` : sd.cap === 1 ? 'Today’s post can’t be planned' : `None of today’s ${sd.cap} posts can be planned`;
  return `${head}: ${one ? 'its post time' : 'its post times'} ${andListR(times)} (${BR.tzWords(b?.timeZone)}) ${one ? 'falls' : 'fall'} in your quiet hours on your phone’s clock. A post you put up by hand outside your quiet hours still counts.`;
}
const andListR = (a) => a.length < 2 ? (a[0] || '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
/** R79: today across every brand account, from paceToday: how many of the accounts' numbers for today (brands.todayAll().of) can no
 *  longer go up. {lost, words} */
export function lostToday(doc, now = Date.now()) {
  let lost = 0; for (const a of doc?.accounts || []) { const c = paceToday(doc, a, now); if (c) lost += c.lost; }
  const ref = SCH.brandsDayRef(doc, now).words;   /* R85: the brands' day, named when it is not his phone's */
  return { lost, words: lost ? `${lost} of them can no longer post ${ref}: ${lost === 1 ? 'its time has' : 'their times have'} passed, ${lost === 1 ? 'was' : 'were'} missed or ${lost === 1 ? 'is' : 'are'} in your quiet hours.` : '' };
}
export const ZONE_NAMES = { 'America/New_York': 'US Eastern (New York)', 'America/Chicago': 'US Central (Chicago)', 'America/Denver': 'US Mountain (Denver)', 'America/Los_Angeles': 'US Pacific (Los Angeles)',
  'America/Sao_Paulo': 'Brazil (São Paulo)', 'Europe/London': 'UK (London)', 'Europe/Paris': 'France (Paris)', 'Europe/Berlin': 'Germany (Berlin)', 'Africa/Lagos': 'West Africa (Lagos)',
  'Asia/Dubai': 'Gulf (Dubai)', 'Asia/Kolkata': 'India', 'Asia/Singapore': 'Singapore', 'Asia/Tokyo': 'Japan (Tokyo)', 'Australia/Sydney': 'Australia East (Sydney)', 'UTC': 'UTC (world time)' };

/** Human value of one setup answer, for Before -> After rows and summaries. */
export function fieldValue(p, k) {
  switch (k) {
    case 'name': return p.name;
    case 'niche': return [p.niche, p.subtopics.length ? '(' + p.subtopics.join(', ') + ')' : ''].filter(Boolean).join(' ');
    case 'audience': {   // "English · Curious adults", without repeating the language if the audience already says it
      const lang = p.language || '', aud = (p.audience || '').replace(new RegExp('[,;]?\\s*' + lang.replace(/[^\w ]/g, '') + '\\s*$', 'i'), '').trim();
      return [lang, aud].filter(Boolean).join(' · ');
    }
    case 'format': return formatLabel(p);
    case 'voice': return p.tone;
    case 'goals': {   // two answers in one question: say plainly which part is not picked, instead of showing only the other
      const g = String(p.goal || '').trim(), c = Number(p.cadencePerWeek) ? cadenceLabel(p.cadencePerWeek) : '';
      if (g && c) return g + ', ' + c;
      if (c) return 'Main goal not picked yet · ' + c;
      if (g) return g + ' · uploads a week not picked yet';
      return '';
    }
    case 'budget': {
      if (budgetIsZero(p)) return FREE_ONLY;
      const lab = (list, n) => Number(n) === 0 ? '$0 (free tools only)' : (list.find(([v]) => v === n) || [n, '$' + n])[1];
      return lab(BUDGET_VIDEO, p.budgetPerVideo) + ' a video, ' + lab(BUDGET_MONTH, p.budgetPerMonth) + ' a month (US dollars)';
    }
    case 'timezone': return p.timezone ? ZONE_NAMES[p.timezone] || p.timezone : '';
    case 'boundaries': return p.boundaries.join('; ');
    case 'availability': return p.availability;
  }
  return '';
}

/** "Goals and upload cadence" with the uploads a week saved and no main goal: the part that is left, and the saved part in the
 *  words every screen shows. The uploads a week come filled in (2), so skipping the question keeps "2 a week" saved: the editor
 *  has it picked and Overview shows it as the weekly target. Null for every other question and for a whole answer.
 *  (The language of "Language and target audience" is not counted: alone it is a default, never quoted as an answer.) */
export function partAnswer(p, k) {
  if (k === 'goals' && !String(p.goal || '').trim() && Number(p.cadencePerWeek)) return { left: 'Main goal', saved: cadenceLabel(p.cadencePerWeek) };
  return null;
}
/** What a summary row shows for one setup answer, as escaped HTML: setup's "Check your answers" and Settings, Your answers.
 *  R27: a question with one part saved showed only "Skipped" while that part was saved and in use; it now reads
 *  "Main goal skipped · 2 a week" ("not picked yet" when the question was never skipped). missing: a Set of missingFields keys. */
export function answerHtml(d, k, missing = new Set()) {
  const p = d.profile, skipped = (d.setup?.skipped || []).includes(k), part = partAnswer(p, k);
  if (part) return `<em>${esc(part.left)} ${skipped ? 'skipped' : 'not picked yet'}</em> · ${esc(part.saved)}`;
  const val = fieldValue(p, k);
  /* R49: a skipped question that still has a saved answer says both (it showed "English · Curious adults" as if answered, while the
   * questions with nothing saved said "Skipped") */
  return missing.has(k) || !val ? `<em>${skipped ? 'Skipped' : 'Not answered'}</em>` : skipped ? `<em>Skipped</em> · the saved answer stays: ${esc(val)}` : esc(val);
}

/** Plain-words activity line for a changed answer: 'Set your niche to "…"'. */
export function profileDetail(patch, p, verb = 'Set') {
  const after = { ...p, ...patch };
  const keys = SETUP_FIELDS.filter(f => fieldValue(p, f.k) !== fieldValue(after, f.k) || f.k === keyFor(Object.keys(patch)[0])).map(f => f.k);
  const k = keys[0]; if (!k) return '';
  const v = fieldValue(after, k);
  return `${verb} “${FIELD[k].label}” to ${v ? '“' + v.slice(0, 200) + '”' : 'nothing'}`;   // the question's name in quotes: "Set when you can review to" read oddly
}
function keyFor(prop) { return ({ name: 'name', niche: 'niche', subtopics: 'niche', language: 'audience', audience: 'audience', format: 'format', lengthMin: 'format', platforms: 'format', lengthSec: 'format', tone: 'voice', goal: 'goals', cadencePerWeek: 'goals', budgetPerVideo: 'budget', budgetPerMonth: 'budget', timezone: 'timezone', boundaries: 'boundaries', availability: 'availability' })[prop]; }

function parseHash() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const [id, ...params] = (path || '').split('/').filter(Boolean);
  return { id: id || 'overview', params, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

/** Where a take's final checks stand for its current version, by the same rules as Studio and store.approveTake: ready = every
 *  step done; ran = the final checks ran on this version; open = unresolved checks that stop approval ("Needs you");
 *  looks = unresolved "Look at this" checks, which do not stop it. */
function takeChecks(vr) {
  const ready = Object.values(vr.stages || {}).every(st => st.status === 'done'), pf = vr.stages?.preflight;
  const cur = (vr.findings || []).filter(f => !f.resolved && f.version === vr.version);
  return { ready, ran: ready && !!pf && pf.version === vr.version, open: cur.filter(f => f.severity === 'block'), looks: cur.filter(f => f.severity === 'warn') };
}
/** The take Studio shows for video v: the one the address names (Studio keeps ?take= in step with the take switcher), else the
 *  one its switcher marks as picked, else the take a check link points to, else the approved take, else Take A. */
function selectedTakeOf(v, r) {
  const has = (id) => !!id && v.variants.some(t => t.id === id);
  if (has(r.query.take)) return r.query.take;
  const shown = document.querySelector('.st-tabs .st-tab.sel[data-take]')?.dataset.take;
  if (has(shown)) return shown;
  const byFinding = r.query.finding && v.variants.find(t => (t.findings || []).some(f => f.id === r.query.finding));
  if (byFinding) return byFinding.id;
  return has(v.approvedVariantId) ? v.approvedVariantId : v.variants[0]?.id || '';
}
/** What decides "On this screen" in Studio beyond the store: the address and the take the switcher marks as picked. */
const studioKey = () => location.hash + '|' + (document.querySelector('.st-tabs .st-tab.sel[data-take]')?.dataset.take || '');

export function mountRichard(el, { store, go, toast }) {
  let isOpen = false, topic = null, pending = null, lastFocus = null, uid = 0, lastLive = '';

  el.classList.add('rs-panel');
  el.setAttribute('role', 'complementary');
  el.hidden = true;

  /* Floating launcher, used only while the shell has no RICHARD button of its own ([data-richard]). */
  const launcher = document.createElement('button');
  launcher.type = 'button'; launcher.className = 'rs-launch'; launcher.setAttribute('aria-expanded', 'false'); launcher.setAttribute('aria-controls', el.id || 'richard');
  launcher.innerHTML = '<span class="rs-av" aria-hidden="true">R</span>Ask RICHARD';   // the words straight in the button: its name
  launcher.addEventListener('click', () => api.toggle());
  document.body.append(launcher);
  const syncLauncher = () => {
    launcher.hidden = isOpen || !!document.querySelector('[data-richard]:not(.rs-launch), [data-act="richard"]') || /^#\/setup/.test(location.hash) && innerWidth < 760;
    document.querySelectorAll('[data-richard], [data-act="richard"]').forEach(b => b.setAttribute('aria-expanded', String(isOpen)));
  };

  /* ---------- rules: what RICHARD says on each screen ---------- */
  function contextCards(doc, r) {
    const cards = [], general = [], missing = missingFields(store, doc), health = store.connectionHealth(doc);
    const yt = doc.connections.youtube, el11 = doc.connections.elevenlabs;
    const resume = () => {
      const st = setupStatus(store, doc);
      if (!st) return null;
      const f = SETUP_FIELDS[Math.max(0, doc.setup.step - 1)];
      return { title: st.title,
        why: (doc.setup.step > 0 ? `You stopped at "${stepName(doc.setup.step)}". ` : '') + 'Your niche decides which channels Research compares you with and which sample ideas you see. Each question says what its answer does.',
        link: '#/setup', linkLabel: doc.setup.step > 0 ? 'Pick up where you stopped' : st.started ? 'Continue setup' : 'Start setup', f };
    };

    if (topic && typeof topic === 'object' && !topic.live) cards.push({ title: topic.title, why: topic.why, link: topic.link, linkLabel: topic.linkLabel || 'Open it' });
    else if (topic && FIELD[topic]) { const f = FIELD[topic]; cards.push({ title: `Why "${f.label}" matters`, why: whyFor(f.k), link: '#/setup/' + f.k, linkLabel: 'Answer or change it' }); }
    else if (topic === 'connections') cards.push(...connCards(health));
    else if (topic === 'money-link') cards.push(...moneyLinkCards(doc));
    else if (topic === 'video-file') cards.push(...videoFileCards(doc, r));

    switch (r.id) {
      case 'setup': {
        /* the step the setup page shows (views/setup.js stepFromRoute): a question or connection named in the address, else the
         * summary once setup is finished, else where setup stopped */
        const k = r.params[0], N = SETUP_FIELDS.length, editing = !!FIELD[k] || ['youtube', 'tiktok', 'elevenlabs'].includes(k);
        const step = FIELD[k] ? FIELD[k].i + 1 : k === 'youtube' || k === 'tiktok' ? N + 1 : k === 'elevenlabs' ? N + 2 : doc.setup.done ? N + 3 : doc.setup.step;
        if (step >= 1 && step <= N) { const f = SETUP_FIELDS[step - 1]; cards.push({ title: `This question: ${f.label}`, why: whyFor(f.k) + (editing ? ' Save keeps your change and takes you back; Cancel leaves the answer as it was. It stays editable in Settings.' : ' You can skip it and come back; it stays editable in Settings.') }); }
        else if (step > N + 2 && doc.setup.done) cards.push({ title: 'Your setup is finished', why: 'This summary shows each answer and what it does today, or that it is only saved for later. Edit changes one answer and brings you back here; Settings has the same answers. Restarting setup keeps your answers.' });
        else if (step === SETUP_FIELDS.length + 1) {
          /* R25: what the owner's answer to "Where you post and how long" means for this step, quoted as Settings shows it */
          const on = ['youtube', 'tiktok'].filter(k => (doc.profile.platforms || []).includes(k)), PN = { youtube: 'YouTube', tiktok: 'TikTok' };
          /* R36: TikTok's rule in the one sentence Settings, Publishing and setup show (shell.js TIKTOK_APP_RULE, loaded on the
           * side as above); until shell.js is there the card leaves the rule out rather than say it in other words */
          const needs = on.length === 1 ? ` Your answer to "${FIELD.format.label}" is "${fieldValue(doc.profile, 'format')}", so you post only to ${PN[on[0]]} and can skip ${PN[on[0] === 'youtube' ? 'tiktok' : 'youtube']}.` : '';
          cards.push({ title: 'Connecting where you post', why: 'In the demo, connecting only pretends: no account is touched. Once switched on, Tubeline would read your YouTube channel\'s numbers and upload only Shorts you approve, and Google shows its own screen listing exactly that. For TikTok, Tubeline would post only the videos you approve and read your public numbers.' + (SHELL?.TIKTOK_APP_RULE ? ` ${SHELL.TIKTOK_APP_RULE} So for a public account, posting from your phone is how others see it, and that works without connecting.` : '') + needs + (editing ? ' Done takes you back.' : ' You can skip either one and still work on drafts.') });
        }
        else if (step === SETUP_FIELDS.length + 2) cards.push({ title: 'Connecting ElevenLabs', why: 'In the demo, connecting only pretends. Once switched on, ElevenLabs would read your scripts aloud, and your key would be kept on your own computer (or Tubeline\'s private server), never in this page. ' + (editing ? 'Nothing waits on it in the demo' : 'Skipping holds nothing up in the demo') + ': takes are read aloud with this browser\'s own voice, chosen in Settings, Voice.' });
        else if (step > SETUP_FIELDS.length + 2) cards.push({ title: 'Last step: check and finish', why: 'The summary shows what each answer does today, or that it is saved for later. Edit anything before you finish; you can also change it later in Settings.' });
        else if (finishedBefore(doc)) cards.push({ title: 'Setup again', why: 'Your answers are kept. Go through the questions again one at a time, or go straight to the check of all your answers. Setup saves after every step, so you can stop and come back.' });
        else cards.push({ title: 'Welcome', why: 'Setup asks one question at a time. It saves after every step, so you can stop and come back.' });
        break;
      }
      case 'studio': {
        const demo = doc.mode === MODE.DEMO, failed = [], blocks = [];
        /* On a video's page, "On this screen" is about the take shown in the player first (R19: it spoke about Take A while
         * Take B was on screen with five checks that need you), then the video's other takes. Takes of other videos are
         * listed under "Elsewhere". On the Studio list every video is on screen. */
        const here = r.params[0] ? doc.videos.find(v => v.id === r.params[0]) || null : null, selId = here ? selectedTakeOf(here, r) : '';
        const rank = (x) => !here ? 0 : x.v !== here ? 2 : x.vr.id === selId ? 0 : 1, byRank = (a, b) => rank(a) - rank(b);
        const put = (x, c) => (rank(x) < 2 ? cards : general).push(c);
        for (const v of doc.videos) for (const vr of v.variants) {
          for (const [s, st] of Object.entries(vr.stages)) if (st.status === 'failed') failed.push({ v, vr, s, st });
          const c = takeChecks(vr);
          if (c.ready && c.open.length) blocks.push({ v, vr, f: c.open[0], n: c.open.length });
        }
        failed.sort(byRank); blocks.sort(byRank);
        const onScreen = (x) => here && x.vr.id === selId ? ' (on screen)' : '', inVideo = (x) => here === x.v ? '' : ` of "${x.v.title}"`;
        const narr = failed.find(x => x.s === 'narration');
        /* a stopped step: said first when it is the take on screen, else after the take on screen */
        let stop = null;
        if (narr && !demo && el11.status !== CONN.OK) stop = [narr, { title: here ? `Take ${narr.vr.label}${onScreen(narr)}${inVideo(narr)} is stuck at narration` : `“${narr.v.title}”: Take ${narr.vr.label} is stuck at narration`, why: 'ElevenLabs is not connected, so there is no voice to read the script. Connect it, then retry just that step: the other steps are kept.', link: '#/settings/connections', linkLabel: 'Connect ElevenLabs', kind: 'warn', link2: '#/studio/' + narr.v.id, link2Label: 'Open the video' }];
        else if (failed.length) { const nf = failed.filter(x => (rank(x) < 2) === (rank(failed[0]) < 2)).length; stop = [failed[0], { title: `${nf} step${nf > 1 ? 's' : ''} stopped`, why: `Take ${failed[0].vr.label}${onScreen(failed[0])}${inVideo(failed[0])} stopped at ${STEP_WORDS[failed[0].s] || failed[0].s}. ${failed[0].st.error || ''}${/retry/i.test(failed[0].st.error || '') ? '' : ' Press Retry on that step in Studio: only that step runs again, and the rest of the take is kept.'}`, link: `#/studio/${failed[0].v.id}?take=${failed[0].vr.id}`, linkLabel: 'Open that take', kind: 'warn' }]; }
        if (stop && rank(stop[0]) === 0) put(...stop);
        /* the take on screen: its final checks, in Studio's own words ("needs you", "to look at") */
        const sel = here && here.variants.find(t => t.id === selId), selChecks = sel && takeChecks(sel);
        const needWords = (n) => n === 1 ? 'a final check needs you' : `${n} final checks need you`;
        /* R29: the approved take stays approved when its checks need him later (the length answer changed after approving):
         * Studio and Overview say "approved, but … need you" and "keep the approval only if the take still fits", so this panel
         * never says it "can be approved" or that approving waits */
        const isAppr = (x) => x.v.approvedVariantId === x.vr.id;
        const keepWords = (x) => `Keep the approval only if the take still fits: mark ${x.n > 1 ? 'each check' : 'the check'} as fine with a reason, or take back the approval. Until you decide, it stays approved; nothing is uploaded or posted.`;
        /* R31: the advice names Studio's buttons the way Studio itself says it ("press Change scene 7's words, then Put scene 7's
         * old words back"), not "put scene 7's old words back under Request changes" */
        const fixWords = (f) => String(f?.fix || '').replace(/\bput scene (\d+)'s old words back under Request changes/g, "press Change scene $1's words, then Put scene $1's old words back");
        const blockCard = (x) => ({ title: isAppr(x) ? `Take ${x.vr.label}${onScreen(x)}${inVideo(x)} is approved, but ${needWords(x.n)}` : `Take ${x.vr.label}${onScreen(x)}${inVideo(x)}: ${needWords(x.n)} before it can be approved`,
          why: `${isAppr(x) ? `Its final checks ran again after you approved it. ${x.n > 1 ? 'The first: ' : ''}` : x.n > 1 ? 'The first: ' : ''}${x.f.message} ${fixWords(x.f)} ${isAppr(x) ? keepWords(x) : `Approving waits until ${x.n > 1 ? 'each one is' : 'it is'} fixed, or marked as fine with a reason.`}`.replace(/\s+/g, ' ').trim(),
          link: `#/studio/${x.v.id}?take=${x.vr.id}&finding=${x.f.id}`, linkLabel: x.n > 1 ? 'Go to the first check' : 'Go to that check', kind: 'warn' });
        /* R24: on the Studio list no take is picked, so nothing there is "on screen" as a take: the card is about the video, whose
         * row lists its takes ("Take A: ready, 2 checks need you"), and names the take after the video */
        const listCard = (x) => ({ ...blockCard(x), title: isAppr(x) ? `“${x.v.title}”: Take ${x.vr.label} is approved, but ${needWords(x.n)}` : `“${x.v.title}”: ${needWords(x.n)} on Take ${x.vr.label} before it can be approved` });
        if (!here) { if (stop && rank(stop[0]) !== 0) put(...stop); if (blocks.length) cards.push(listCard(blocks[0])); }
        else {
          const selBlock = blocks.find(x => x.v === here && x.vr.id === selId);
          const same = blocks.filter(x => x.v === here && x.vr.id !== selId), elsewhere = blocks.filter(x => x.v !== here);
          if (selBlock) cards.push(blockCard(selBlock));
          else if (sel && here.approvedVariantId === sel.id) cards.push({ title: `Take ${sel.label} (on screen) is approved`, why: 'Approving did not publish anything. A change to this take takes the approval away.', kind: 'ok' });
          else if (sel && selChecks.ran) cards.push({ title: `Take ${sel.label} (on screen): no final check needs you`, why: `Its final checks have run on version ${sel.version}, and none of them stops approval${selChecks.looks.length ? `; ${selChecks.looks.length} ${selChecks.looks.length === 1 ? 'is' : 'are'} marked “Look at this”, which does not stop it` : ''}. Approving does not publish anything.`, kind: 'ok' });
          else if (sel && !selChecks.ready && !failed.some(x => x.vr === sel)) cards.push({ title: `Take ${sel.label} (on screen) is not finished yet`, why: 'Its final checks run after every other step is done. It can be approved only after that.' });
          if (stop && rank(stop[0]) !== 0) put(...stop);
          /* the video's other takes in one card, after the take on screen */
          /* R29: the approved one of them (if any) is "approved, but", never "before it can be approved" */
          const sameOne = (x) => isAppr(x) ? `Take ${x.vr.label} is approved, but ${needWords(x.n)}: keep the approval only if it still fits.` : `Take ${x.vr.label}: ${needWords(x.n)} before it can be approved.`;
          if (same.length) cards.push({ title: same.length === 1 ? (isAppr(same[0]) ? `Also Take ${same[0].vr.label}: approved, but ${needWords(same[0].n)}` : `Also Take ${same[0].vr.label}: ${needWords(same[0].n)}`) : `Also Takes ${andJoin(same.map(x => x.vr.label))}: final checks need you`,
            why: (same.length === 1 ? `${isAppr(same[0]) ? `It stays approved, but keep the approval only if it still fits: mark ${same[0].n === 1 ? 'that check' : 'each of them'} as fine with a reason, or take back the approval.` : `It can be approved only once ${same[0].n === 1 ? 'that check is' : 'each of them is'} fixed, or marked as fine with a reason.`} Pick Take ${same[0].vr.label} under “Three takes” to see ${same[0].n === 1 ? 'it' : 'them'}.`
              : same.map(sameOne).join(' ') + ' Pick a take under “Three takes” to see its checks.'),
            link: `#/studio/${here.id}?take=${same[0].vr.id}&finding=${same[0].f.id}`, linkLabel: `Go to Take ${same[0].vr.label}'s check`, kind: 'warn' });
          if (elsewhere.length) general.push(blockCard(elsewhere[0]));
        }
        if (demo) {
          const ex = doc.videos.find(v => v.seed);
          cards.push({ title: 'How the demo makes takes', why: `Only the example project${ex ? ` "${ex.title}"` : ''} gets takes: example scripts written for the demo, checked against the sources listed. RICHARD's AI did not write them. The steps move while this page is open and stop while it is closed; a reload carries on where it was. Other ideas you send to production wait, queued, because writing their scripts needs RICHARD's AI, which is not switched on.`, ...(ex && !ex.variants.length ? { link: '#/research?tab=ideas&idea=' + encodeURIComponent(ex.ideaId || ''), linkLabel: 'Open the example draft' } : {}) });
          cards.push({ title: 'Voice, pictures and costs in the demo', why: 'Narration is this browser\'s built-in voice, not ElevenLabs, and plays only on this device. Pictures are drawn by Tubeline; there is no music. Nothing is charged: every cost shown is a Tubeline estimate from list prices, and the actual charge is $0.00.', link: '#/settings/voice', linkLabel: 'Choose the demo voice' });
        }
        cards.push({ title: 'Feedback is not approval', why: 'Thumbs, tags and notes are your preferences: they steer which take Studio suggests you watch first. Approving a take is a separate button: it picks the take to send. Nothing goes out until you confirm it on Publishing, unless you turned automation on in Settings: then Tubeline may upload an approved take to YouTube Shorts by itself, as Private until your next free posting window.', link: '#/settings/learning', linkLabel: 'See what RICHARD learned' });
        cards.push({ title: 'Studio and your setup', why: `Every take is a short vertical video (9:16) for ${platformsLabel(doc.profile)}, from your answer to "Where you post and how long" ("${formatLabel(doc.profile)}"). The final checks compare each take's length with that answer, quoted word for word.${exampleLengthWords(doc)} The estimate before making takes is compared with your budget answers. The demo does not use your tone answer yet: its example scripts were written by hand.`, link: '#/settings', linkLabel: 'See your answers' });
        break;
      }
      case 'research':
        if (!doc.profile.niche) cards.push({ title: 'Research needs your niche', why: 'Without a niche there is nothing to rank. Missing field: "Niche and subtopics".', link: '#/setup/niche', linkLabel: 'Add your niche', kind: 'warn' });
        else { const p = doc.profile; cards.push({ title: 'What Research uses from your setup', why: `Niche "${p.niche}"${p.subtopics.length ? ' (' + p.subtopics.join(', ') + ')' : ''}: ${whyFor('niche')} Where you post and how long ("${fieldValue(p, 'format')}"): ${whyFor('format')} Boundaries: ${whyFor('boundaries')}`, link: '#/setup/niche', linkLabel: 'Change niche' }); }
        break;
      case 'privacy':
        cards.push({ title: 'This page: what Tubeline keeps, and where', why: doc.mode === MODE.DEMO
          ? 'In the demo everything stays in this browser, and the channel, its TikTok account and their numbers are made up. Anything marked "when switched on" is not built or not turned on yet. To delete the demo data: Settings, Reset demo data.'
          : 'Anything marked "when switched on" is not built or not turned on yet. The page is kept in step with what the workspace really does.', link: '#/settings', linkLabel: 'Open Settings' });
        break;
      case 'publishing':
        if (yt.status !== CONN.OK) cards.push({ title: 'YouTube is not connected', why: 'You can stage uploads, but nothing can go to YouTube until you connect and confirm the right channel.', link: '#/settings/connections', linkLabel: 'Connect YouTube', kind: 'warn' });
        /* R35: say who confirmed the channel, as setup, Settings and Publishing do. "The same channel you confirmed in setup" was
         * said of the demo channel the example data marks as confirmed, and of a channel nobody had confirmed yet */
        else if (!(yt.channelId && yt.verifiedChannelId === yt.channelId)) cards.push({ title: `${yt.account || 'Your YouTube channel'} is not confirmed yet`, why: SHELL?.unconfirmedWhy?.(doc)?.words || 'Nothing uploads to YouTube until you confirm it is the right channel.', link: '#/settings/connections', linkLabel: 'Confirm the channel', kind: 'warn' });
        else {
          const by = SHELL?.ytConfirmedBy?.(doc)?.by || '';
          cards.push({ title: `Uploads go to ${yt.account}`, why: by === 'owner' ? 'You confirmed it is the right channel. Before any upload Tubeline checks it is still that channel.'
            : by === 'example' ? 'It is marked as the right channel in the demo\'s example data, not by you. Before any upload Tubeline checks it is still that channel.'
            : 'It is confirmed as the right channel. Before any upload Tubeline checks it is still that channel.',
            ...(by === 'example' ? { link: '#/settings/connections', linkLabel: 'Confirm it yourself' } : {}) });
        }
        break;
      case 'live': cards.push(...liveCards(doc, r)); break;
      case 'brands': case 'b': case 'approve': case 'today': case 'calendar': case 'handoff': cards.push(...brandCards(doc, r)); break;
      case 'settings':
        if (r.params[0] === 'connections' && topic !== 'connections') cards.push(...connCards(health));
        if (r.params[0] === 'accounts') cards.push(...brandCards(doc, r));
        if (r.params[0] === 'voice') cards.push({ title: 'The demo voice', why: 'The demo reads takes aloud with a voice built into this browser. It is free, stays on this device and is not ElevenLabs. Real narration uses ElevenLabs once you approve a paid test; nothing is sent there in the demo.' });
        if (r.params[0] === 'learning') cards.push({ title: 'What I learn from', why: 'Only your thumbs, tags and notes on takes. I count them and match the styles you liked against new takes to suggest one to watch first. I never approve or change a take because of them.' });
        break;
    }

    /* Cards about the rest of the workspace (unfinished setup, a missing answer, a connection that needs you) are listed under
     * "Elsewhere in your workspace", never under "On this screen", unless the screen itself shows them: Overview lists unfinished
     * setup, and its connection items once setup is finished; Settings lists every answer. */
    /* Wave 8: Overview points to the Brands home (and says so when a brand account is on his personal list) */
    if (r.id === 'overview' && !topic) { try { cards.push(...brandCards(doc, r)); } catch (e) { console.warn('brands', e); } }
    const ownSetup = r.id === 'overview' || r.id === 'settings';
    const res = resume(); if (res && r.id !== 'setup') (ownSetup ? cards : general).push({ ...res, kind: 'info' });
    if (missing.length && r.id !== 'setup') {
      const f = missing[0], part = partAnswer(doc.profile, f.k);   // R27: one part saved ("2 a week"): name the part that is left
      (ownSetup ? cards : general).push({ title: `Missing: ${part ? part.left : f.label}`, why: (part ? `Your answer to "${f.label}" has "${part.saved}" saved; the ${part.left.toLowerCase()} is not picked yet. ` : '') + whyFor(f.k) + (missing.length > 1 ? ` (${missing.length - 1} more after this.)` : ''), link: '#/setup/' + f.k, linkLabel: part ? `Pick your ${part.left.toLowerCase()}` : `Fill in ${f.label.toLowerCase()}` });
    }
    if (r.id !== 'setup' && (!cards.length || (r.id === 'overview' && !topic))) {
      /* only connections that really need you, by the same rule as the top bar and Overview (shell.js connNeedsYou): a place you
       * do not post to, or ElevenLabs in the demo (takes use this browser's own voice), is not listed */
      const bad = health.filter(h => !h.ok && connMatters(doc, h));
      if (bad.length && ![...cards, ...general].some(c => /connect/i.test(c.title))) (r.id === 'overview' && doc.setup.done ? cards : general).push(...connCards(bad));
    }
    if (!cards.length && !general.length) cards.push({ title: 'All set', why: 'Setup is complete and none of your connections needs you. Ask again on any screen for what matters there.' });
    return { cards, general };
  }
  /* Wave 8: brands, accounts, the Approve list and the personal-account guard, in the words brands.js gives every screen. */
  function brandCards(doc, r) {
    const out = [], ny = BR.needsYou(doc), g = BR.guardState(doc), demo = doc.mode === MODE.DEMO, nb = (doc.brands || []).length;
    const AUTO = 'Today you post each one by hand when it is due. Once YouTube, TikTok or Instagram approves Tubeline, your approved videos can post there by themselves (your brand accounts only, never your personal ones).';
    const guard = { title: 'Your personal accounts are never used', why: `${g.words} ${g.clash.length ? `Nothing is planned or posted for ${g.clash.length === 1 ? 'it' : 'them'}, and Tubeline’s lists of brand accounts never name ${g.clash.length === 1 ? 'it' : 'them'} by handle.` : 'Tubeline never connects to or posts to them.'}`, link: '#/settings/accounts', linkLabel: 'Your personal accounts', kind: g.clash.length ? 'bad' : g.on ? 'ok' : 'warn' };
    if (r.id === 'overview') {
      if (!nb) return out;
      /* Wave 9: the day lives on Today (the same count, brands.needsYou) */
      out.push({ title: ny.count ? `Today: ${ny.words}` : 'Today: nothing needs you right now', why: `Today lists what needs you and each brand's posts for the day. ${AUTO}`, link: '#/today', linkLabel: 'Open Today', kind: ny.count ? 'warn' : 'ok' });
      out.push({ title: `Your brands: ${nb} ${nb === 1 ? 'brand' : 'brands'}; ${BR.accountCounts(doc).words}`, why: `Each brand has one YouTube, one TikTok and one Instagram account, and a video goes only to its own brand's accounts. ${ny.words}.${demo ? ' The example brands and their numbers are made up.' : ''}`, link: '#/brands', linkLabel: 'Open Brands' });
      if (g.clash.length) out.push(guard);
      return out;
    }
    /* Wave 9 (docs/WAVE9-BRIEF.md): Today, the Calendar and the hand-off card, in schedule.js's words */
    if (r.id === 'today') {
      const due = SCH.dueNow(doc).filter(v => !v.clash).length, all = SHELL?.allBrandsNote?.('#/today');   /* R78: the same sentence as Today and its chip */
      out.push({ title: ny.count ? `Needs you: ${ny.words}` : 'Nothing needs you right now.', why: `${all ? `${all} ` : ''}${due ? `${due} ${due === 1 ? 'post is' : 'posts are'} to post now: open the steps on each. ` : ''}You approve one video at a time. ${SCH.quietHours(doc).words} ${AUTO} Reminders come in Wave 10.${demo ? ' The example posts are made up; nothing is sent anywhere.' : ''}` });
      if (g.clash.length) out.push(guard);
      return out;
    }
    if (r.id === 'calendar') {
      const all = SHELL?.allBrandsNote?.('#/calendar');   /* R78: the same sentence as the Calendar and its chip */
      out.push({ title: 'The Calendar', why: `${all ? `${all} ` : ''}Rows are accounts, grouped by brand. A post moves only along its own row, to a time that is allowed: never in your quiet hours and at least ${SCH.GAP_WORDS} from the account's other posts. ${SCH.quietHours(doc).words} Plan the next 3 days suggests times; each video still needs your approval.`, link: '#/today', linkLabel: 'Open Today' });
      return out;
    }
    if (r.id === 'handoff') {
      out.push({ title: 'Posting by hand', why: `First check that your phone's app shows the brand account. The caption appears only after you say so. When you paste the link of your post, Tubeline reads only its text: it never opens the link. ${AUTO}`, link: '#/today', linkLabel: 'Back to Today' });
      out.push(guard);
      return out;
    }
    if (r.id === 'brands') {
      out.push({ title: 'All brands', why: `${BR.GROWTH_WORDS} Press ${BR.switchKeys()} to switch to any brand or account.${demo ? ' Every number is made up; nothing is sent anywhere.' : ''}` });
      if (ny.unassigned.length) out.push({ title: `${ny.unassigned.length === 1 ? 'A finished video has' : `${ny.unassigned.length} finished videos have`} no brand yet`, why: 'Nothing can happen to it until you pick its brand. A brand is set once and never changed.', link: ny.unassigned[0].link, linkLabel: 'Pick its brand', kind: 'warn' });
      out.push(guard);
      return out;
    }
    if (r.id === 'b') {
      const pl = BR.placeOf(doc, location.hash);
      if (!pl.brand) { out.push({ title: 'That brand is not in your workspace.', why: 'Pick one from the Brands home.', link: '#/brands', linkLabel: 'Back to Brands', kind: 'warn' }); return out; }
      const a = pl.account;
      if (a) {
        /* R76: today's number is the one the account page shows (schedule.slotsForDay: pattern, ramp and his quiet hours), never
         * capToday alone, which ignores a time that falls in his quiet hours */
        /* R77: the account page's own answer (paceToday), so RICHARD never gives another count than the account page and Calendar */
        const c = paceToday(doc, a, Date.now()), sl = BR.slotsOf(a);
        out.push({ title: `You are in: ${pl.words}`, why: BR.isPersonalClash(doc, a) ? `Paused, nothing is planned or posted for it: ${BR.pausedWhy(doc, a)}. ${BR.PERSONAL_RESUME}` : `${a.paused ? `Paused: ${BR.pausedWhy(doc, a)}. Only this account stops; ${pl.brand.name}'s other accounts keep going.` : `${c ? c.words : ''} ${BR.rampToday(a).words}.`} ${sl.words}. ${AUTO}` });
        if (BR.personalBlocked(doc, a.platform, a.handle)) out.push(guard);
      } else out.push({ title: `You are in: ${pl.words}`, why: `${pl.brand.name}: ${BR.accountCounts(doc, pl.brand.id).words}. A video goes only to this brand's accounts. ${AUTO}` });
      return out;
    }
    if (r.id === 'approve') {
      /* R71: the count every screen uses (brands.approvalCounts): a video with no brand cannot be approved yet, so it is said apart */
      const ac = BR.approvalCounts(doc);
      out.push({ title: ac.approve ? `${ac.approve} ${ac.approve === 1 ? 'video is' : 'videos are'} waiting for your approval` : 'Nothing is waiting for your approval.', why: `${ac.assignWords ? `${ac.assignWords}: pick one before it can be approved. ` : ''}Before you approve, check the preview, all 3 captions and the safety check. Approving asks you to confirm, naming each account, day and time. A rejected video is removed, not sent back. ${AUTO}` });
      out.push(guard);
      return out;
    }
    if (r.id === 'settings' && r.params[0] === 'accounts') { out.push(guard); out.push({ title: 'Brand accounts', why: `Pausing stops only that one account; its brand's other accounts keep going. Every refusal says why in one sentence, and nothing changes then.${demo ? ' In the demo nothing is connected: adding an account only writes its handle in this browser.' : ''}`, link: '#/brands', linkLabel: 'Open Brands' }); }
    return out;
  }
  /* Wave 5: Live. "Ask about this video" (Live calls api.askLive(q), or sends 'richard:open' with {live: q}) names the video and
   * the comparison in view; without it the address does (#/live?video=…&age=…&platform=…&band=…&kind=…&metric=…). A question
   * asked before the address changed is not answered about the old video. Same engine call and words as Live. */
  function liveCards(doc, r) {
    const out = [], L = topic && typeof topic === 'object' && topic.live && (!topic.hash || topic.hash === location.hash) ? topic.live : null;
    const q = { ...r.query, ...(L || {}) }, demo = doc.mode === MODE.DEMO;
    const est = `${typeof LIVE?.estimateLabel === 'function' ? LIVE.estimateLabel(doc) : `RICHARD's reading of the ${demo ? 'demo ' : 'your '}numbers: an estimate, not a fact`}.`;
    const F = SHELL?.liveFreshness?.(doc);
    if (F) out.push({ title: `Your numbers: ${F.label}`, kind: F.key === 'ok' ? 'ok' : F.key === 'failed' ? 'bad' : 'warn',
      why: `${demo ? 'Demo numbers, made up for the sample channel; nothing is fetched from YouTube or TikTok. ' : ''}${F.lastOkAt ? `Last successful refresh ${rel(F.lastOkAt)}.` : 'Not refreshed yet.'}${F.key !== 'ok' && F.why ? ' ' + F.why.replace(/([^.?!])$/, '$1.') : ''}` });
    /* join: the Live engine's one reading of the address (liveFocus), so this answers about the same platform, age and number as Live */
    if (typeof LIVE?.liveFocus !== 'function') { out.push({ title: 'RICHARD\'s reading is loading', why: 'Ask again in a moment.', kind: 'idle' }); return out; }
    const fo = LIVE.liveFocus(doc, q), v = fo.video, on = fo.on, age = fo.age;
    const o = v ? { videoId: v.id, platform: fo.videoPlatform, age, metric: fo.metric } : { platform: fo.platform, age, metric: fo.metric };
    const sp = new URLSearchParams(); for (const k of LV_LIVE_KEYS) if (q[k]) sp.set(k, q[k]);
    const link = '#/live' + (sp.toString() ? '?' + sp : '');
    /* L7 (Wave 6): the answer follows Live's view as it changes (the panel re-draws on every change of the address): a length or
     * kind picked on Live is named, with what it means for RICHARD's reading, so the answer always matches the view beside it */
    const narrow = viewNarrowing(fo), many = LV_NOUN[o.platform] || LV_NOUN.youtube, one = LV_NOUN1[o.platform] || LV_NOUN1.youtube;
    const cmp = [PN[o.platform], LV_AGE_WORDS[age], `measured by ${String(LIVE.metricAbout(o.platform, o.metric).label).toLowerCase()}`,
      narrow ? `Live now shows only ${many} ${narrow}; RICHARD's reading still uses all your ${many} there, every length and kind` : `all your ${many} there (the length and kind choices on Live do not narrow RICHARD's reading)`].join(' · ') + (fo.metricNote ? ` (${fo.metricNote})` : '');
    if (q.video && !v) { out.push({ title: 'That Short is not in your workspace any more', why: 'Pick another Short on Live to ask about it.', kind: 'warn' }); return out; }
    const name = v ? nowTitle(doc, v) : '';
    out.push(v ? { title: `You asked about “${name}”`, why: `Read the same way as on Live: ${cmp}. ${on.length ? '' : 'It has no numbers on that platform. '}Each reading below is RICHARD's, in the same words as Live.`, kind: 'idle' }
      : { title: 'The comparison on Live', why: `${cmp}. For one ${one}, open it on Live and press its Ask RICHARD button.`, kind: 'idle' });
    const list = liveDrivers(doc, o);
    if (list === null) { out.push({ title: 'RICHARD\'s reading is loading', why: 'Ask again in a moment.', kind: 'idle' }); return out; }
    if (!list.length) { out.push({ title: 'No reading yet', why: `RICHARD has no reading for this yet: too few comparable ${many} with numbers. ${est}`, kind: 'idle' }); return out; }
    list.slice(0, 5).forEach((d, i) => out.push(driverCard(doc, d, i, i === 0 ? est : '', link)));
    if (list.length > 5) out.push({ title: `${list.length - 5} more on Live`, why: 'Live lists every reading, with the numbers behind each.', link, linkLabel: 'Open Live', kind: 'idle' });
    return out;
  }
  function connMatters(doc, h) {
    if (h.status === CONN.EXPIRED || h.status === CONN.ERROR) return true;
    if (h.status === CONN.TESTING) return false;
    if (h.provider === 'youtube' || h.provider === 'tiktok') return (doc.profile.platforms?.length ? doc.profile.platforms : ['youtube', 'tiktok']).includes(h.provider);
    return doc.mode !== MODE.DEMO;
  }

  function connCards(list) {
    return list.map(h => {
      const [w, kind] = connWords(h.status), name = PROVIDER[h.provider];
      /* R48: the times are what happened here (shell.js connWhenWords, the words Settings shows), never the example data's made-up ones */
      const d0 = store.get(), when0 = h.ok && typeof SHELL?.connWhenWords === 'function' ? SHELL.connWhenWords({ provider: h.provider, ...(d0?.connections?.[h.provider] || {}) }, d0) : '';
      const why = h.ok ? `Connected${h.account ? ' to ' + h.account : ''}. ${when0 || `Last working ${rel(h.lastOkAt)}.`}`
        : h.provider === 'youtube' ? 'Without it Tubeline cannot read your YouTube numbers or upload Shorts. Drafts still work.'
        : h.provider === 'tiktok' ? 'Without it Tubeline cannot post to TikTok or read your TikTok numbers. Drafts still work.'
        : store.get()?.mode === MODE.DEMO ? 'Real narration needs it. The demo reads takes with this browser\'s own voice instead, so nothing waits on it.' : 'Without it narration cannot run. Scripts and drafts still work.';
      /* R48: a channel that must be confirmed again after a reconnect says so here too (shell.js unconfirmedWhy, the same words) */
      const un = h.ok && h.provider === 'youtube' && typeof SHELL?.unconfirmedWhy === 'function' ? SHELL.unconfirmedWhy(d0) : null;
      if (un) return { title: `${name}: ${w}, channel not confirmed`, why: `${why} ${un.words}`, link: '#/settings/connections', linkLabel: 'Confirm the channel', kind: 'warn' };
      return { title: `${name}: ${w}`, why, link: '#/settings/connections', linkLabel: h.ok ? 'Test or manage' : 'Connect ' + name, kind: h.ok ? 'ok' : kind };
    });
  }

  /* Proposals RICHARD can offer on its own (rules). Each one is only a suggestion until Confirm. */
  function offers(doc) {
    const p = doc.profile, out = [];
    /* Budget: only when the estimate itself says an answer is too small, and only ever to one of the setup options.
     * A $0 answer means free tools only: that is the owner's choice, so RICHARD never offers to raise it. */
    const fit = budgetFit(p), basis = 'List prices as noted 6 Dec 2026, not checked live. The demo makes no paid calls, so this only changes your saved answer.';
    if (fit && Number(p.budgetPerMonth) > 0 && !fit.monthFits) {
      const [to, lab] = optionFor(BUDGET_MONTH, fit.monthNeed) || [Math.ceil(fit.monthNeed), '$' + Math.ceil(fit.monthNeed)];
      out.push({ label: `Raise the monthly limit to ${lab} to fit ${p.cadencePerWeek} uploads a week`, change: { kind: 'profile', title: 'Make the monthly budget fit your upload goal',
        why: `Tubeline estimate: ${p.cadencePerWeek} a week is about ${int(fit.videosAMonth)} videos a month. Narrating three takes of a ${p.lengthSec || 45}-second video is about ${int(fit.perVideoChars)} characters, so about ${int(fit.chars)} a month. ElevenLabs' Starter plan is $${STARTER_PRICE} a month for ${int(STARTER_CHARS)} characters${fit.extraChars ? `; the ${int(fit.extraChars)} beyond it cost about ${money(fit.extraChars * PER_1K / 1000)} at $${PER_1K.toFixed(2)} per 1,000` : ''}. That is about ${money(fit.monthNeed)} a month, more than your limit of $${p.budgetPerMonth} a month. ${basis}`,
        patch: { budgetPerMonth: to } } });
    }
    if (fit && Number(p.budgetPerVideo) > 0 && !fit.videoFits) {
      const [to, lab] = optionFor(BUDGET_VIDEO, fit.videoCost) || [Math.ceil(fit.videoCost), '$' + Math.ceil(fit.videoCost)];
      out.push({ label: `Raise the limit per video to ${lab}`, change: { kind: 'profile', title: 'Make the budget per video fit one video',
        why: `Tubeline estimate: narrating three takes of a ${p.lengthSec || 45}-second video is about ${int(fit.perVideoChars)} characters, up to ${money(fit.videoCost)} if every character is billed beyond a plan's allowance at $${PER_1K.toFixed(2)} per 1,000. Your limit per video is $${p.budgetPerVideo}. ${basis}`,
        patch: { budgetPerVideo: to } } });
    }
    let browserTz = ''; try { browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
    if (browserTz && p.timezone && browserTz !== p.timezone)
      out.push({ label: `Use this device's time zone (${browserTz})`, change: { kind: 'profile', title: 'Switch your time zone', why: whyFor('timezone'), patch: { timezone: browserTz } } });
    if (doc.connections.elevenlabs.status === CONN.NONE)
      out.push({ label: 'Mark ElevenLabs as skipped for now', change: { kind: 'connection', provider: 'elevenlabs', patch: { status: CONN.SKIPPED } } });
    if (doc.connections.youtube.status === CONN.NONE)
      out.push({ label: 'Mark YouTube as skipped for now', change: { kind: 'connection', provider: 'youtube', patch: { status: CONN.SKIPPED } } });
    if (doc.connections.tiktok && doc.connections.tiktok.status === CONN.NONE)
      out.push({ label: 'Mark TikTok as skipped for now', change: { kind: 'connection', provider: 'tiktok', patch: { status: CONN.SKIPPED } } });
    if (doc.setup.step > 0 || doc.setup.done)
      out.push({ label: 'Restart setup from the first question', change: { kind: 'setupRestart' } });
    return out;
  }

  /** Turn any change into the full proposal shape with Before -> After rows and a run(). */
  function normalise(c) {
    const doc = store.get();
    if (c.kind === 'profile') {
      const before = doc.profile, after = { ...before, ...c.patch };
      const keys = SETUP_FIELDS.filter(f => fieldValue(before, f.k) !== fieldValue(after, f.k)).map(f => f.k);
      return { title: c.title || 'Change your setup answer', why: c.why || '',
        rows: keys.map(k => ({ label: FIELD[k].label, before: fieldValue(before, k) || '(empty)', after: fieldValue(after, k) || '(empty)' })),
        run: () => store.ACTIONS.setProfile(c.patch, 'richard', profileDetail(c.patch, before, 'RICHARD set')) };
    }
    if (c.kind === 'connection') {
      const cur = doc.connections[c.provider];
      return { title: c.title || `${PROVIDER[c.provider]}: ${connWords(c.patch.status)[0].toLowerCase()}`,
        why: c.why || (c.patch.status === CONN.SKIPPED ? 'Skipping keeps setup moving. Anything that needs it will say so and link here.' : ''),
        rows: [{ label: PROVIDER[c.provider], before: connWords(cur.status)[0], after: connWords(c.patch.status)[0] }],
        run: () => store.ACTIONS.setConnection(c.provider, c.patch, 'richard') };
    }
    if (c.kind === 'setupRestart') {
      return { title: 'Restart setup', why: 'Your answers are kept; setup just starts again from the first question so you can review each one.',
        rows: [{ label: 'Setup', before: doc.setup.done ? 'Finished' : `At "${stepName(doc.setup.step)}"`, after: 'At the welcome step' }],
        run: () => { store.ACTIONS.setupRestart('richard'); if (innerWidth < 760) api.close(); go('#/setup'); } };   // on a phone the panel covers the page: close it, as its links do
    }
    return { ...c, run: () => { c.run?.(); if (c.audit) store.ACTIONS.logAudit('richard', c.audit.action || 'richard.change', c.audit.target || '', c.audit.detail || c.title || '', c.audit.link || ''); } };
  }

  /* ---------- painting ---------- */
  function card(c) {
    const kind = c.kind || 'idle';
    return html`<li class="rs-card rs-k-${kind}">
      <h3${raw(c.focus ? ' tabindex="-1" data-k="topic-h"' : '')}>${c.title}</h3>
      ${raw(c.why ? `<p>${esc(c.why)}</p>` : '')}
      ${raw(c.items?.length ? `<ul class="rs-places">${c.items.map(placeItem).join('')}</ul>` : '')}
      ${raw(c.itemsLater?.length ? `<p class="rs-later-h">${esc(c.laterLabel || 'Not now, or not for you')}</p><ul class="rs-places rs-places-later">${c.itemsLater.map(placeItem).join('')}</ul>` : '')}
      ${raw(c.link || c.link2 ? `<p class="rs-links">${c.link ? `<a class="btn btn-ghost rs-sm" href="${esc(c.link)}" data-go data-k="l:${esc(c.link)}">${esc(c.linkLabel || 'Open')}</a>` : ''}${c.link2 ? `<a class="rs-textlink" href="${esc(c.link2)}" data-go data-k="l2:${esc(c.link2)}">${esc(c.link2Label || 'Open')}</a>` : ''}</p>` : '')}
    </li>`;
  }
  /** One place in "Where can my link go?": its name, can viewers tap a link there, who can use it, what to say, the Checked or Not
   *  confirmed words (always in words, not colour only) and its source link(s). */
  function placeItem(x) {
    return `<li class="rs-place"><p class="rs-place-n">${esc(x.name)}</p>
      ${x.tap ? `<p><span class="rs-place-k">Can viewers tap a link here?</span> ${esc(x.tap)}</p>` : ''}
      ${x.who ? `<p><span class="rs-place-k">Who can use it:</span> ${esc(x.who)}</p>` : ''}
      ${x.note ? `<p class="rs-place-mark">${esc(x.note)}</p>` : ''}
      ${x.count ? `<p><span class="rs-place-k">Where you stand:</span> ${esc(x.count)}</p>` : ''}
      ${x.todo ? `<p><span class="rs-place-k">What to do:</span> ${esc(x.todo)}</p>` : ''}
      ${x.say ? `<p><span class="rs-place-k">What to say in the Short:</span> ${esc(x.say)}</p>` : ''}
      ${x.status?.words ? `<p class="rs-place-st rs-st-${esc(x.status.kind)}">${esc(x.status.words)}</p>` : ''}
      ${(x.notes || []).map(n => `<p class="rs-place-note">${esc(n.text)}${n.status?.words ? ` <span class="rs-place-st rs-st-${esc(n.status.kind)}">${esc(n.status.words)}</span>` : ''}</p>`).join('')}
      ${x.sources?.length ? `<p class="rs-place-src">${x.sources.map(s => `<a class="rs-textlink" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}<span class="rs-vh"> (opens the source page in a new tab)</span></a>`).join(' · ')}</p>` : ''}
    </li>`;
  }
  /** "Questions you can ask": the help topics, as buttons (not on setup, and not the one already answered). */
  function asksHtml(r) {
    if (r.id === 'setup' || pending) return '';
    const qs = Object.entries(HELP_TOPICS).filter(([k]) => topic !== k); if (!qs.length) return '';
    return `<h3 class="rs-sub">Questions you can ask</h3><ul class="rs-offers">${qs.map(([k, label]) => `<li><button type="button" class="rs-offer" data-ask="${esc(k)}" data-k="ask:${esc(k)}">${esc(label)}<span aria-hidden="true">›</span></button></li>`).join('')}</ul>`;
  }
  function proposalHtml(p) {
    return html`<section class="rs-proposal" aria-labelledby="rs-prop-h" role="group">
      <p class="rs-eyebrow">RICHARD suggests a change</p>
      <h3 id="rs-prop-h">${p.title}</h3>
      ${raw(p.why ? `<p>${esc(p.why)}</p>` : '')}
      <dl class="rs-diff">${raw(p.rows.map(r => `<div><dt>${esc(r.label)}</dt><dd><span class="rs-before"><span class="rs-vh">Before: </span>${esc(r.before)}</span><span class="rs-arrow" aria-hidden="true">→</span><span class="rs-after"><span class="rs-vh">After: </span>${esc(r.after)}</span></dd></div>`).join(''))}</dl>
      <p class="rs-small">Nothing changes until you confirm. It will be logged as made by RICHARD.</p>
      <div class="rs-row"><button type="button" class="btn btn-primary" data-confirm>${p.confirmLabel || 'Confirm change'}</button><button type="button" class="btn btn-ghost" data-cancel>Cancel</button></div>
    </section>`;
  }

  let paintedKey = '';
  function paint() {
    if (!isOpen) return;
    const doc = store.get(); if (!doc) return;
    paintedKey = studioKey();
    const r = parseHash(), { cards, general } = contextCards(doc, r), offer = pending ? [] : offers(doc);
    const keep = el.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    /* L7: where focus was among the panel's controls, for when its own key changed with the view (a "See it on Live" link carries
     * Live's address): the control in the same place gets it back */
    const ctlSel = 'a[data-k], button[data-k], [data-k="topic-h"]', keepAt = keep ? [...el.querySelectorAll(ctlSel)].indexOf(document.activeElement) : -1;
    /* L7: Live's view changed while the panel answers about it: say so once to a screen reader (focus stays on Live's control) */
    const lv = r.id === 'live' ? liveView(doc, { ...r.query, ...(topic && typeof topic === 'object' && topic.live && (!topic.hash || topic.hash === location.hash) ? topic.live : {}) }) : null;
    if (lv && lastLive && lv.key !== lastLive) announce(`RICHARD's answer now follows Live: ${lv.words}.`);
    if (!lv) unsay();
    lastLive = lv ? lv.key : '';
    const m = html`<div class="rs-head">
        <span class="rs-av" aria-hidden="true">R</span>
        <div><h2 id="rs-title" tabindex="-1">RICHARD</h2><p class="rs-mode">${doc.mode === MODE.DEMO ? 'Demo workspace' : 'Your workspace'}</p></div>
        <button type="button" class="rs-x" data-close data-k="close" aria-label="Close RICHARD (Escape)">×</button>
      </div>
      <p class="rs-setupmode" role="note">RICHARD follows set rules: it does not use AI yet.</p>
      <div class="rs-body">
        ${raw(pending ? proposalHtml(pending) : '')}
        ${raw(cards.length ? `<h3 class="rs-sub">On this screen</h3><ul class="rs-cards">${cards.map(card).join('')}</ul>` : '')}
        ${raw(general.length ? `<h3 class="rs-sub">Elsewhere in your workspace</h3><ul class="rs-cards">${general.map(card).join('')}</ul>` : '')}
        ${raw(offer.length ? `<h3 class="rs-sub">I can do this for you</h3><ul class="rs-offers">${offer.map((o, i) => `<li><button type="button" class="rs-offer" data-offer="${i}" data-k="offer${i}">${esc(o.label)}<span aria-hidden="true">›</span></button></li>`).join('')}</ul>` : '')}
        ${raw(asksHtml(r))}
      </div>`;
    el._offers = offer;
    if (el._html === m) return;   // the production engine saves often: do not rebuild (and lose focus) when nothing changed
    el._html = m; el.innerHTML = m;
    el.setAttribute('aria-labelledby', 'rs-title');
    if (keep) (el.querySelector(`[data-k="${CSS.escape(keep)}"]`) || (keepAt >= 0 ? el.querySelectorAll(ctlSel)[keepAt] : null) || el.querySelector('#rs-title'))?.focus({ preventScroll: true });
  }
  /* L7: one polite announcer outside the panel (the panel's own content is rebuilt, and a rebuilt live region is not read out) */
  const said = document.createElement('p'); said.className = 'rs-vh'; said.setAttribute('aria-live', 'polite'); said.dataset.rsSaid = '';
  document.body.append(said);
  let saidT = 0;
  function announce(text) { clearTimeout(saidT); said.textContent = ''; saidT = setTimeout(() => { said.textContent = text; }, 60); }
  /* R52: the Live line belongs to Live: it is taken away as soon as the address leaves Live or the panel closes, so no other page
   * (Plan, Overview) is left carrying "RICHARD's answer now follows Live" */
  function unsay() { clearTimeout(saidT); said.textContent = ''; }

  el.addEventListener('click', (e) => {
    const t = e.target.closest('button, a'); if (!t) return;
    if (t.matches('[data-close]')) return api.close();
    if (t.matches('[data-go]')) {
      e.preventDefault(); let h = t.getAttribute('href');
      if (/^#\/setup\/\w/.test(h) && !/^#\/setup/.test(location.hash)) h += '?from=' + encodeURIComponent(location.hash || '#/overview');   // come back here after answering
      if (innerWidth < 760) api.close(); go(h); return;
    }
    /* a help topic: answered here, in this panel; focus moves to the answer's heading */
    if (t.matches('[data-ask]')) { topic = t.dataset.ask; paint(); el.querySelector('[data-k="topic-h"]')?.focus(); return; }
    if (t.matches('[data-offer]')) { api.propose(el._offers[Number(t.dataset.offer)].change); return; }
    if (t.matches('[data-confirm]') && pending) {
      const p = pending; pending = null;
      try { p.run(); toast('Done. ' + p.title + '.', { kind: 'ok' }); } catch (err) { console.error(err); toast('That change did not go through. Nothing was saved.', { kind: 'bad' }); }
      paint(); el.querySelector('#rs-title')?.focus(); return;
    }
    if (t.matches('[data-cancel]')) { pending = null; toast('Cancelled. Nothing changed.'); paint(); el.querySelector('#rs-title')?.focus(); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen || document.querySelector('dialog[open]')) return;
    if (pending && el.contains(document.activeElement)) { pending = null; paint(); el.querySelector('#rs-title')?.focus(); return; }
    e.preventDefault(); api.close();
  });
  document.addEventListener('richard:open', (e) => api.open(e.detail));
  addEventListener('hashchange', () => { if (!/^#\/live(?:[/?]|$)/.test(location.hash)) unsay(); topic = null; paint(); setTimeout(syncLauncher, 60); });
  addEventListener('resize', syncLauncher);
  /* Restart setup keeps a question skipped on purpose (still unanswered) and a connection still not made as skipped: since R20
   * store.setupRestart does that itself, so this panel no longer puts them back afterwards. */
  store.subscribe((d, why) => { if (why !== 'status') paint(); setTimeout(syncLauncher, 60); });

  const api = {
    open(t) {
      if (!isOpen) lastFocus = document.activeElement;
      if (t && typeof t === 'object' && t.live && !t.hash) t = { ...t, hash: location.hash };   // the question is about the view it was asked from
      topic = t ?? null; isOpen = true; lastLive = ''; el.hidden = false; document.documentElement.classList.add('rs-open');
      paint(); syncLauncher();
      requestAnimationFrame(() => el.querySelector(pending ? '[data-confirm]' : '#rs-title')?.focus());
    },
    close() {
      if (!isOpen) return;
      isOpen = false; pending = null; el.hidden = true; unsay(); document.documentElement.classList.remove('rs-open'); syncLauncher();
      const back = lastFocus && document.contains(lastFocus) ? lastFocus : (document.querySelector('[data-richard], [data-act="richard"]') || launcher);
      back?.focus?.();
    },
    toggle(t) { isOpen ? api.close() : api.open(t); },
    /** Wave 5: "Ask about this video" on Live. q = {video, platform, age, band, kind, metric} (the comparison in view). Opens the
     *  panel with RICHARD's reading of that video, from the Live engine's drivers, in Live's words. Changes nothing. */
    askLive(q = {}) { api.open({ live: { ...q }, hash: location.hash }); },
    /** Show a change for the owner to confirm. Returns nothing; only Confirm applies it. */
    propose(change) {
      const p = normalise(change); p.id = ++uid;
      if (!p.rows?.length) { toast('Nothing to change: it already matches.'); return; }
      pending = p; if (!isOpen) api.open(); else { paint(); el.querySelector('[data-confirm]')?.focus(); }
    }
  };
  syncLauncher();
  /* the shell paints after RICHARD mounts: re-check once it is there, and on every route change */
  requestAnimationFrame(() => requestAnimationFrame(syncLauncher));
  addEventListener('hashchange', () => requestAnimationFrame(syncLauncher));
  let mo = 0; const shellEl = document.getElementById('shell');
  /* Studio keeps the picked take out of the store (and changes the address without a hashchange), so while the panel is open
   * it looks again when the take switcher changes: "On this screen" always speaks about the take in the player. */
  const repaintIfMoved = () => { if (isOpen && studioKey() !== paintedKey) paint(); };
  if (shellEl) new MutationObserver(() => { clearTimeout(mo); mo = setTimeout(() => { syncLauncher(); repaintIfMoved(); }, 50); }).observe(shellEl, { childList: true, subtree: true });
  document.addEventListener('click', (e) => { if (isOpen && e.target.closest?.('[data-take]')) setTimeout(repaintIfMoved, 0); });
  return api;
}

function stepName(step) {
  if (step <= 0) return 'Welcome';
  if (step <= SETUP_FIELDS.length) return SETUP_FIELDS[step - 1].label;
  return ['Connect where you post', 'Connect ElevenLabs', 'Summary'][step - SETUP_FIELDS.length - 1] || 'Summary';
}
export { stepName };
