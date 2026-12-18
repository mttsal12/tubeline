/* Brands (Wave 8): the Brands home (#/brands), a brand's page (#/b/<slug>) and an account's page (#/b/<slug>/<platform>).
 * docs/WAVE8-BRIEF.md B3, B4 and B5 decide every word; designs/accounts/index.html is the approved layout, built here in the
 * workspace's own white and red look.
 *
 * Every fact comes from one function in ../brands.js (growth order, Needs you, today, caps, ramps, slots, health, numbers, What
 * works); this file only lays them out. Rendering never writes data. The only changes are the owner's own presses, through
 * store.ACTIONS (addBrand, addAccount, pauseAccount, resumeAccount, lockSlots, removeAccount; Wave 9: setWeekdayPattern, acceptSlots), and
 * a refusal is shown in the action's own words.
 * Demo: every brand, handle and number is made up and labelled. Nothing connects, posts or downloads.
 */
import { html, raw, esc, when } from '../ui.js';
import { relTime, brandTile, pfTag, pausedSince } from '../shell.js';
import { ACCOUNT_PLATFORMS, PLATFORM_NAMES, CONN, MODE, andList, ymdIn, zonedIso } from '../contracts.js';
import * as B from '../brands.js';
/* Wave 9 (docs/WAVE9-BRIEF.md B5): the weekday pattern, Change times, quiet hours and the Today list's words come from schedule.js */
import * as S from '../schedule.js';
/* R77: an account's day today, the one answer the account page, Brands home and RICHARD give (richard.js paceToday) */
import { paceToday, lostToday } from '../richard.js';

/* ---------- words ---------- */
const AUTO_SENTENCE = 'Today you post each one by hand when it is due. Once YouTube, TikTok or Instagram approves Tubeline, your approved videos can post there by themselves (your brand accounts only, never your personal ones).';
const ID_LABEL = { youtube: 'Channel id', tiktok: 'Open id', instagram: 'Instagram user id' };

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const nWord = (n) => NUMBER_WORDS[n] || String(n);
const len = (s) => { s = Math.max(0, Math.round(Number(s) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const isDemo = (doc) => doc?.mode === MODE.DEMO;
/** The tag after a brand's name: Example for the made-up brands, Demo for the sample channel's brand. */
const brandTag = (b) => b?.example ? '<span class="chip chip-demo br-tag"><i aria-hidden="true"></i>Example</span>' : b?.demo ? '<span class="chip chip-demo br-tag"><i aria-hidden="true"></i>Demo</span>' : '';
function connWords(doc, a) {
  const st = B.accountConnection(doc, a);
  if (st === CONN.OK) return a.demo || isDemo(doc) ? 'Connected (demo)' : 'Connected';
  return st === CONN.EXPIRED ? 'Sign-in expired' : st === CONN.ERROR ? 'Problem' : 'Not connected';
}
const routeWords = (a) => a.route === 'api' ? 'By Tubeline at its time, after you approve it' : 'By you, when it is due';

/* ---------- small pieces ---------- */
/* The logo tile and the platform tag are the shell's (one drawing everywhere: chip, switcher, these pages). */
const logoTile = (b, size = '') => brandTile(b, size);
function healthHtml(a) { const h = B.healthOf(a); return `<span class="br-health"><span class="hdot hdot-${h.kind}" aria-hidden="true"></span><span class="hword hword-${h.kind}">${esc(h.word)}</span></span>`; }
/** One pip per post the account may make today (or has planned): filled = posted, amber = due now, outline = planned or free. */
function pips(t) {
  const n = Math.max(t.cap, t.list.length); if (!n) return '';
  const cls = (p) => !p ? 'is-free' : p.now === 'posted' || p.now === 'by-hand' ? 'is-posted' : p.now === 'due' ? 'is-due' : p.now === 'failed' ? 'is-failed' : p.now === 'held' ? 'is-held' : 'is-planned';
  return `<span class="br-pips" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${cls(t.list[i])}"></i>`).join('')}</span>`;
}
/** 14 days of views as a small line (decoration: the numbers beside it carry the meaning). */
function spark(values, label = '') {
  const v = (Array.isArray(values) ? values : []).map(x => Math.max(0, Number(x) || 0)); if (v.length < 2) return '';
  const max = Math.max(...v, 1), pts = v.map((x, i) => `${(i / (v.length - 1) * 100).toFixed(1)},${(22 - x / max * 20).toFixed(1)}`).join(' ');
  return `<svg class="br-spark" viewBox="0 0 100 24" preserveAspectRatio="none" role="img" aria-label="${esc(label || `Views per day, last ${v.length} days: from ${B.fmtCount(v[0])} to ${B.fmtCount(v[v.length - 1])}`)}"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
/** "What works": the sentence, a small two-bar chart with its numbers, and the weak-signal warning. */
function whatWorksHtml(b) {
  const w = B.whatWorks(b);
  if (!w) return '<p class="small muted">Nothing yet. What works appears once this brand has posted videos.</p>';
  const max = Math.max(...(w.chart || []).map(c => Number(c.value) || 0), 1);
  return html`<p class="small br-ww-line">${w.line}</p>
    ${raw((w.chart || []).length ? `<ul class="br-bars">${w.chart.map(c => `<li><span class="br-bar-l">${esc(c.label)}</span><span class="br-bar"><i style="width:${Math.max(3, Math.round((Number(c.value) || 0) / max * 100))}%"></i></span><span class="br-bar-v num">${esc(B.fmtCount(Number(c.value) || 0))}</span></li>`).join('')}</ul>` : '')}
    ${raw(w.weak ? `<p class="br-weak small">${esc(w.warning)}</p>` : '')}`;
}
function cover(f, cls = '') {
  const c = f?.cover || {}, t = String(c.text || '').trim();
  return `<span class="br-cover ${cls}${t ? '' : ' is-none'}" style="--h:${Number(c.hue) || 0}" role="img" aria-label="${esc(t ? `Cover: ${t}` : 'No cover yet')}"><span>${esc(t || 'No cover yet')}</span></span>`;
}

/** One account in a brand card or on the brand page: a link to its page, or "Not added" with Add an account. */
function acctCell(doc, b, p, now, { ramp = false } = {}) {
  const a = B.accountOn(doc, b.id, p);
  if (!a) return `<div class="br-acct is-none" data-k="acct-${esc(b.id)}-${p}">
      <span class="br-acct-top">${pfTag(p)}${ramp ? '' : `<span class="br-pfn">${esc(B.ACCOUNT_NAME[p])}</span>`}</span>
      <span class="br-handle muted">Not added</span>
      <button class="btn btn-sm" type="button" data-act="add-acct" data-brand="${esc(b.id)}" data-platform="${p}" data-k="add-${esc(b.id)}-${p}">Add an account</button></div>`;
  const t = B.todayOf(doc, a, now), n = B.shownNumbers(doc, a);
  return `<a class="br-acct" href="#/b/${esc(b.slug)}/${p}" data-k="acct-${esc(b.id)}-${p}">
      <span class="br-acct-top">${pfTag(p)}${ramp ? '' : `<span class="br-pfn">${esc(B.ACCOUNT_NAME[p])}</span>`}${healthHtml(a)}</span>
      <span class="br-handle">${esc(B.isPersonalClash(doc, a) ? 'On your personal list' : a.handle)}</span>
      <span class="br-today small">${a.paused ? `<span class="muted">${B.isPersonalClash(doc, a) ? 'Paused: Tubeline plans and posts nothing for it now.' : `${t.posted ? `${t.words}. ` : ''}No posts while paused.`}</span>` : `${esc(t.words)}${pips(t)}`}</span>
      ${t.overShort && !a.paused ? `<span class="xs br-amber" title="${esc(t.overWords)}">${esc(t.overShort)}</span>` : ''}
      ${(() => { const c = a.paused ? null : paceToday(doc, a, now); return c?.short ? `<span class="xs muted" data-k="lost-${esc(a.id)}">${esc(c.short)}</span>` : ''; })()}
      ${ramp ? `<span class="xs muted">${esc(B.rampToday(a, now).words)}</span>` : ''}
      ${n ? `<span class="br-acct-nums xs"><span><b class="num">${esc(B.fmtCount(n.viewsStart))}</b> views since start</span><span><b class="num">${esc(B.fmtCount(n.followers))}</b> followers</span></span>` : B.isPersonalClash(doc, a) ? '<span class="br-acct-nums xs muted">No numbers shown for an account on your personal list</span>' : '<span class="br-acct-nums xs"><span><b class="num">–</b> views since start</span><span><b class="num">–</b> followers</span></span>'}</a>`;
}

/* ---------- Brands home ---------- */
/* R79: the "of N" is todayAll().of, the accounts' cards added up ("1 of 2 today" on each), so the total always matches the cards. */
/* R79: and how many of them can no longer go up today (richard.lostToday, the same paceToday answer as each card and account page). */
const homeOfWords = (n, lost, ref = 'today') => n ? `The ${n} is each account’s number ${ref === 'today' ? 'for today' : 'for that day'}, added up (the same as on its card below).${lost.words ? ` ${lost.words}` : ''}` : '';
function homeHtml(doc, now) {
  const order = B.growthOrder(doc), ny = B.needsYou(doc, now), all = B.todayAll(doc, now), dayRef = S.brandsDayRef(doc, now).words;   /* R85 */
  const ac = B.approvalCounts(doc);
  const nums = order.map(b => B.brandNumbers(doc, b.id)), sum = (k) => { const v = nums.map(x => x[k]).filter(x => x != null); return v.length ? v.reduce((a, c) => a + c, 0) : null; };
  const srcs0 = [...new Set(nums.flatMap(x => String(x.source || '').split('; ')).filter(Boolean))], srcs = srcs0.length > 1 ? srcs0.filter(x => x !== 'No numbers yet') : srcs0;
  const ex = doc.brands.filter(b => b.example).length, home = B.homeBrand(doc), own = doc.brands.length - ex - (home && !home.example ? 1 : 0);
  const demoLine = isDemo(doc) ? `${andList([ex ? `${nWord(ex)} example ${ex === 1 ? 'brand' : 'brands'}` : '', home ? 'your demo channel' : '', own > 0 ? `${own === 1 ? 'one brand' : nWord(own).toLowerCase() + ' brands'} you added` : ''].filter(Boolean)).replace(/^./, c => c.toUpperCase()) || 'No brands yet'}. Every number is made up; nothing is sent anywhere.` : '';
  const head = `<header class="page-head"><div><h1>All brands</h1><p class="muted">${esc(B.GROWTH_WORDS)}</p>${demoLine ? `<p class="small muted">${esc(demoLine)}</p>` : ''}</div>
    <div class="row-flex"><button class="btn btn-primary" type="button" data-act="add-brand" data-k="add-brand">Add a brand</button></div></header>`;
  if (!order.length) return `${head}<section class="br-cell br-empty"><h2>No brands yet</h2><p class="muted">A brand is one niche with one YouTube channel, one TikTok account and one Instagram account. A video only ever goes to its own brand’s three. Start with 1 or 2.</p><button class="btn btn-primary" type="button" data-act="add-brand">Add a brand</button></section>`;

  const top = `<div class="br-bento br-sum">
    <section class="br-cell br-c4 br-rv" data-rv="h-today"><h2 class="br-h3">${dayRef === 'today' ? 'Today, all brands' : 'The brands’ day, all brands'}</h2>
      <p class="br-big num">${all.posted} <span class="br-big-of">of ${all.of}</span></p><p class="small muted">posted so far ${esc(dayRef)}. ${esc(homeOfWords(all.of, lostToday(doc, now), dayRef))}</p>
      <ul class="br-facts small"><li><b class="num">${all.due}</b> due now <span class="muted">(you post them by hand)</span></li><li><b class="num">${ac.approve}</b> waiting for approval</li>${ac.assign ? `<li><b class="num">${ac.assign}</b> with no brand yet <span class="muted">(pick its brand first)</span></li>` : ''}</ul></section>
    <section class="br-cell br-c4 br-rv" data-rv="h-nums"><h2 class="br-h3">Views and followers since start</h2>
      <p class="br-big num">${esc(B.fmtCount(sum('viewsStart')))}</p><p class="small muted">views since start, all brands.</p>
      <ul class="br-facts small"><li><b class="num">${esc(B.fmtCount(sum('followers')))}</b> followers</li></ul>
      <p class="xs muted br-src">${esc(srcs.join('. ') || 'No numbers yet')}.</p></section>
    <section class="br-cell br-c4 br-rv" data-rv="h-needs"><h2 class="br-h3">Needs you</h2>
      <p class="br-big num">${ny.count}</p><p class="small muted">${esc(ny.words)}.</p>
      ${ny.count ? '<button class="btn btn-sm" type="button" data-act="to-needs">See the list</button>' : '<p class="small">Nothing needs you right now.</p>'}</section>
  </div>`;

  const tray = ny.unassigned.length ? `<section class="br-cell br-tray br-rv" data-rv="h-tray" aria-labelledby="br-tray-h"><h2 class="br-h3" id="br-tray-h">Not assigned</h2>
      <p class="small muted">These finished videos have no brand yet. Nothing can happen to them until you pick one.</p>
      <ul class="br-list">${ny.unassigned.map(i => { const f = doc.finished.find(x => x.id === i.id) || {}; return `<li class="br-li">${cover(f, 'br-cover-sm')}<span class="br-li-main"><b class="br-li-t">${esc(f.fileName || f.title)}</b><span class="xs muted">${esc(len(f.lengthSec))} · ${f.source === 'studio' ? 'From Studio' : 'From the watched folder'} · ${esc(relTime(f.madeAt, doc))}</span></span><a class="btn btn-sm" href="#/approve/${esc(f.id)}">Pick its brand</a></li>`; }).join('')}</ul></section>` : '';

  const groups = order.map(b => [b, ny.byBrand.get(b.id) || []]).filter(([, l]) => l.length);
  const needs = `<section class="br-cell br-rv" data-rv="h-list" aria-labelledby="br-needs-h"><h2 class="br-h3" id="br-needs-h" tabindex="-1">Needs you</h2>
    ${groups.length ? groups.map(([b, l]) => `<div class="br-ngroup"><p class="br-ngroup-h">${logoTile(b, 'xs')}<a href="#/b/${esc(b.slug)}">${esc(b.name)}</a></p>
      <ul class="br-needs">${l.map(i => `<li><span class="br-kind xs">${esc(B.NEED_TITLE[i.group] || '')}</span><a href="${esc(i.link)}">${esc(i.short || i.text)}</a></li>`).join('')}</ul></div>`).join('')
      : `<p class="small muted">${ny.unassigned.length ? 'Only the videos above, which need a brand.' : 'Nothing needs you right now.'}</p>`}</section>`;

  const groupsInfo = new Map(B.googleGroups(doc).map(g => [g.name, g]));
  const cards = order.map(b => {
    const g = groupsInfo.get(b.googleGroup), bn = B.brandNumbers(doc, b.id);
    return `<section class="br-cell br-card br-rv" data-rv="card-${esc(b.id)}" aria-labelledby="br-card-${esc(b.id)}">
      <div class="br-card-head">${logoTile(b)}<div class="br-card-id"><h2 class="br-h3" id="br-card-${esc(b.id)}"><a href="#/b/${esc(b.slug)}">${esc(b.name)}</a> ${brandTag(b)}</h2>
        <p class="small muted">${esc(b.niche)}</p>
        <p class="xs muted">${esc(b.language)} · ${esc(B.tzWords(b.timeZone))} · Google login: ${esc(b.googleGroup)}</p>
        ${g?.over ? `<p class="xs br-amber">${esc(g.words)}</p>` : ''}</div></div>
      <div class="br-accts">${ACCOUNT_PLATFORMS.map(p => acctCell(doc, b, p, now)).join('')}</div>
      <p class="xs muted br-src">${esc(bn.source || 'No numbers yet')}.</p>
      <div class="br-ww"><h3 class="br-h4">What works</h3>${whatWorksHtml(b)}</div>
      <p class="br-card-foot"><a class="btn btn-sm btn-ghost" href="#/b/${esc(b.slug)}">Open ${esc(b.name)}</a></p></section>`;
  }).join('');

  return `${head}${top}${tray}${needs}<div class="br-cards">${cards}</div>`;
}

/* ---------- brand page ---------- */
const notFound = (words, back = '#/brands', label = 'Back to Brands') => `<section class="br-cell br-empty"><h1 class="br-h2">${esc(words)}</h1><a class="btn" href="${esc(back)}">${esc(label)}</a></section>`;

function brandHtml(doc, b, now, approved = '') {
  /* R73: after Yes, approve he lands here; the note says what was approved, from the saved approval (never from screen state) */
  const notice = approved ? B.approvedNotice(doc, approved) : '';
  const fp = b.fingerprint || {}, ny = B.needsYou(doc, now).byBrand.get(b.id) || [], wait = B.waitingOf(doc, b.id), up = B.upcomingOf(doc, b.id, now), g = B.googleGroups(doc).find(x => x.name === b.googleGroup);
  const kv = [['Audience', b.audience], ['Language', b.language], ['Time zone', B.tzWords(b.timeZone)], ['Voice', fp.voice], ['Music', fp.music], ['Look', fp.look], ['Script shape', fp.scriptShape], ['Rules', B.RULE_NAMES[b.rules] || b.rules], ['Google login', b.googleGroup]].filter(([, v]) => v);
  return `<p class="br-back"><a href="#/brands">All brands</a></p>
  ${notice ? `<p class="br-banner is-ok" role="status" data-k="approved-note">${esc(notice)}</p>` : ''}
  <div class="br-bento">
    <section class="br-cell br-ident br-rv" data-rv="b-id">
      <div class="br-card-head">${logoTile(b, 'lg')}<div class="br-card-id"><h1 class="br-h1">${esc(b.name)} ${brandTag(b)}</h1><p class="muted">${esc(b.niche)}</p></div></div>
      <dl class="kv br-kv">${kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${g?.over ? `<p class="small br-amber">${esc(g.words)}</p>` : ''}
      ${b.rules === 'fan-lore' && b.notAffiliated ? `<p class="small br-notaff">${esc(b.notAffiliated)}</p>` : ''}
    </section>
    ${ACCOUNT_PLATFORMS.map(p => `<section class="br-cell br-c4 br-rv" data-rv="b-${p}"><h2 class="br-h3">${esc(PLATFORM_NAMES[p])}</h2>${acctCell(doc, b, p, now, { ramp: true })}</section>`).join('')}
    <section class="br-cell br-c8 br-rv" data-rv="b-wait" aria-labelledby="br-wait-h"><h2 class="br-h3" id="br-wait-h">Waiting for approval</h2>
      ${wait.length ? `<ul class="br-list">${wait.map(f => `<li class="br-li">${cover(f, 'br-cover-sm')}<span class="br-li-main"><b class="br-li-t">${esc(f.title)}</b><span class="xs muted">${esc(len(f.lengthSec))} · ${f.source === 'studio' ? 'From Studio' : 'From the watched folder'} · ${esc(relTime(f.madeAt, doc))}</span></span><a class="btn btn-sm" href="#/approve/${esc(f.id)}">Review</a></li>`).join('')}</ul>` : '<p class="small muted">Nothing is waiting for your approval.</p>'}
      <p class="xs muted">A finished video gets its brand once, and then goes only to this brand’s accounts.</p></section>
    <section class="br-cell br-c4 br-rv" data-rv="b-ww"><h2 class="br-h3">What works</h2>${whatWorksHtml(b)}</section>
    <section class="br-cell br-c8 br-rv" data-rv="b-up" aria-labelledby="br-up-h"><h2 class="br-h3" id="br-up-h">Planned posts</h2>
      ${up.length ? `<ul class="br-list">${up.map(p => { const v = S.postView(doc, p, now), warn = v.tone === 'warn' || v.tone === 'due', go = !!v.over || v.quiet || !!v.clash;
        return `<li class="br-li br-li-post"><span class="br-when num">${esc(B.whenWords(p.at, b.timeZone))}</span><span class="br-li-main"><span class="br-acct-top">${pfTag(p.account.platform)}<span class="small">${esc(B.shownHandle(doc, p.account))}</span></span><span class="small">${esc(p.title)}</span><span class="xs ${warn ? 'br-amber' : 'muted'}" data-k="up-words-${esc(p.id)}">${esc(v.words)}</span></span>${go && v.handoff ? `<a class="btn btn-sm" href="${esc(v.handoff)}" data-k="up-why-${esc(p.id)}" aria-label="See why: ${esc(p.title)}">See why</a>` : ''}</li>`; }).join('')}</ul><p class="xs muted">Times are ${esc(B.tzWords(b.timeZone))}. ${up.some(p => { const v = S.postView(doc, p, now); return v.state === 'planned' && !v.over && !v.quiet; }) ? 'You post each planned one by hand when it is due.' : ''}${esc(B.heldWords(up, doc) ? ' ' + B.heldWords(up, doc) : '')}</p>` : '<p class="small muted">No posts planned yet. Approving a video plans its posts.</p>'}</section>
    <section class="br-cell br-c4 br-rv" data-rv="b-needs"><h2 class="br-h3">Needs you</h2>
      ${ny.length ? `<ul class="br-needs">${ny.map(i => `<li><span class="br-kind xs">${esc(B.NEED_TITLE[i.group] || '')}</span><a href="${esc(i.link)}">${esc(i.text)}</a></li>`).join('')}</ul>` : '<p class="small muted">Nothing needs you for this brand.</p>'}</section>
  </div>`;
}

/* ---------- account page ---------- */
/** The suggested times as fields he can change before accepting (a draft on this screen only: nothing is saved until Accept these
 *  times, which asks lockSlots, so every refusal is the action's own sentence). */
function slotsEditor(a, times) {
  const max = a.capPerDay, can = times.length < max;
  return `<ul class="br-slots" aria-label="Post times">${times.map((x, i) => `<li><label class="sr-only" for="br-slot-${esc(a.id)}-${i}">Post time ${i + 1}</label><input class="input br-slot-in num" type="time" id="br-slot-${esc(a.id)}-${i}" data-slot-i="${i}" data-id="${esc(a.id)}" data-k="slot-${i}" value="${esc(x)}" step="60">${times.length > 1 ? `<button class="btn btn-sm btn-ghost" type="button" data-act="slot-rm" data-id="${esc(a.id)}" data-i="${i}" data-k="slot-rm-${i}" aria-label="Remove ${esc(x || `time ${i + 1}`)}">Remove</button>` : ''}</li>`).join('')}</ul>
    ${can ? `<p><button class="btn btn-sm btn-ghost" type="button" data-act="slot-add" data-id="${esc(a.id)}" data-k="slot-add">Add a time</button></p>` : `<p class="xs muted">${times.length >= max ? `Your number is ${max} a day, so ${max === 1 ? 'one time' : `${max} times`} at most.` : ''}</p>`}`;
}
/** Wave 9: the weekday pattern editor. A draft on this screen only ({same, days}); nothing is saved until Save pattern, which asks
 *  setWeekdayPattern, so every refusal is the action's own sentence. "The same every day" = null (his number every day). */
/** R76: the pattern line above the editor. The saved pattern (schedule.weekdayPattern), and, while the editor holds a change not saved
 *  yet, that change in the same words (weekdayPattern of the draft), so the line never says "The same every day" with the switch off. */
/** R77: the pattern in words, with the number each day really uses: no more than dayMax (his number, and no more than the account's
 *  post times), the same limit the weekday boxes offer. schedule.weekdayPattern gives the days; "The same every day" with fewer post
 *  times than his number says the smaller number and why. The saved line, the not-saved line and the toast all say this. */
/* R86: a sentence ends with a full stop; a reason read on its own starts with a capital */
const stop = (w) => { const t = String(w || '').trim(); return !t || /[.!?]$/.test(t) ? t : `${t}.`; };
const cap1 = (w) => w ? w[0].toUpperCase() + w.slice(1) : w;
function patternWords(a) {
  const wp = S.weekdayPattern(a), max = S.dayMax(a), times = B.slotsOf(a).times.length;
  if (wp.custom) return `Your pattern: ${wp.days.map(d => `${d.short} ${Math.min(d.n, max)}`).join(', ')}`;
  return max < (a?.capPerDay || 0) ? `The same every day: ${max} a day, as this account has ${times} post ${times === 1 ? 'time' : 'times'} (your number is ${a.capPerDay} a day)` : wp.words;
}
/* R86 (reviewers R86: every account page said "Saved." when it opened, with nothing pressed): the line names the saved pattern;
 * "Pattern saved." is said only after Save pattern (its toast) */
const savedLine = (w) => /^Your pattern: /.test(w) ? w.replace(/^Your pattern: /, 'Your saved pattern: ') : `Your saved pattern: ${w.replace(/^The same every day: /, 'the same every day, ')}`;
function patternSummary(a, d) {
  const saved = patternWords(a), next = d ? patternWords({ ...a, pattern: d.same ? null : d.days.map(Number) }) : saved;
  return { saved: `${savedLine(saved)}.`, pending: next === saved ? '' : `Not saved yet. ${next}. Press Save pattern to keep it.` };
}
function patternEditor(a, d, slotDraft = null) {
  const wp = S.weekdayPattern(a), max = S.dayMax(a), same = d ? d.same : !wp.custom, days = d ? d.days : wp.days.map(x => Math.min(x.n, max));
  const id = esc(a.id), lim = patternLimit(a, slotDraft);
  /* R75: each weekday offers only the numbers dayMax allows (the one limit the hint names), plus a saved number if it is above it */
  const opts = (i) => [...new Set([...S.patternChoices(a).filter(n => n <= max), Number(days[i]) || 0])].sort((x, y) => x - y);
  return `<div class="br-pat" data-pat="${id}">
    <label class="ap-switch br-pat-same"><input type="checkbox" role="switch" aria-label="The same every day" aria-labelledby="br-pat-same-l-${id}" data-pat-same="${id}" data-k="pat-same"${same ? ' checked' : ''}><span class="small" id="br-pat-same-l-${id}">The same every day</span></label>
    <fieldset class="br-pat-days"${same ? ' disabled' : ''} aria-describedby="br-pat-lim-${id}"><legend class="sr-only">Posts on each weekday, Monday first</legend>
      ${S.WEEKDAYS.map((w, i) => `<label class="br-pat-day"><span class="xs muted" aria-hidden="true">${esc(S.WEEKDAYS_SHORT[i])}</span><span class="sr-only">${esc(w)}</span>
        <select class="input num" aria-label="${esc(w)}" data-pat-day="${i}" data-id="${id}" data-k="pat-${i}">${opts(i).map(n => `<option value="${n}"${n === (same ? max : Number(days[i])) ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}
    </fieldset>
    <p class="xs muted" id="br-pat-lim-${id}">${esc(lim.words)}</p>${lim.ramp ? `<p class="xs muted">${esc(lim.ramp)}</p>` : ''}
    <p><button class="btn btn-sm" type="button" data-act="pat-save" data-id="${id}" data-k="pat-save" aria-describedby="br-pat-said-${id}">Save pattern</button></p></div>`;
}
/** R75: the pattern editor's one limit, in words, from the deciding functions: dayMax (his number, and no more than the account's
 *  post times) and the ramp (which lowers each day until it ends, whatever the pattern says). The day boxes offer 0 to max. */
function patternLimit(a, slotDraft = null) {
  const max = S.dayMax(a), sl = B.slotsOf(a), times = sl.times.length, r = B.rampToday(a);
  /* R76: a time he added under Post times counts only once the times are accepted (or saved): the pattern is checked against the
   * account's own times (patternProblem), so the hint says so instead of looking stale */
  const added = Array.isArray(slotDraft) ? new Set(slotDraft.filter(Boolean)).size - times : 0;
  const pressWords = sl.locked ? 'Save these times' : 'Accept these times';
  const words = added > 0
    ? `Each day can be 0 to ${max} for now: this account has ${times} post ${times === 1 ? 'time' : 'times'}. The ${added === 1 ? 'time' : `${added} times`} you added under Post times ${added === 1 ? 'counts' : 'count'} once you press ${pressWords}.`
    : times < a.capPerDay
    ? `Each day can be 0 to ${max}: this account has ${times} post ${times === 1 ? 'time' : 'times'}. To post up to your number (${a.capPerDay} a day), add a time under Post times.`
    : `Each day can be 0 to ${max}: your number is ${a.capPerDay} a day.`;
  const ramp = r.limit != null && r.limit < a.capPerDay ? `${r.words} until the ramp ends, so no day posts more than ${r.limit} until then, whatever the pattern says.` : '';
  return { max, words, ramp };
}
/** R77: the account's post times that are not used on a day because they fall in his quiet hours (schedule.quietClash), for the
 *  times on screen: the saved ones, or, while he edits them, none at all: a time he typed is checked by Accept's own rule
 *  (slotsProblem) in the line under the editor, so two quiet-hours sentences never show at once. */
function quietNotes(doc, a, draft, now = Date.now(), refusal = '') {
  const saved = B.slotsOf(a, now).times;
  if (refusal) return [];   // the refusal under the editor already says it, in Accept's own words
  if (Array.isArray(draft) && (draft.length !== saved.length || draft.some((x, i) => x !== saved[i]))) return [];
  return S.quietClash(doc, a, now);
}
/** R82 (reviewers R81): a fixed post time with his phone's time when the clocks differ (schedule.timeWords on the brand's today; the
 *  zone is said once in the line above): "7:00 PM (6:00 PM your time)". */
function fixedTime(doc, b, hm, now = Date.now()) {
  const bd = ymdIn(b.timeZone, now), at = zonedIso(bd, hm, b.timeZone), ptz = S.phoneTz(doc), pd = ymdIn(ptz, Date.parse(at)), pt = B.clockWords(at, ptz);
  const side = pd === bd ? '' : pd > bd ? ', the next day' : ', the day before';
  return pt === B.hmWords(hm) && !side ? B.hmWords(hm) : `${B.hmWords(hm)} (${pt} your time${side})`;
}
const quietNotesHtml = (qc) => qc.map(q => `<p class="xs br-amber">${esc(q.why)}</p>`).join('');
function accountHtml(doc, b, p, now, said, draft, canRemove = false, { changing = false, pdraft = null } = {}) {
  const removeHtml = (a) => canRemove && !B.removeWords(doc, a).refuse ? `<h3 class="br-h4">Added by mistake?</h3><p class="small muted">Remove it from ${esc(b.name)}, then add the right account. Nothing on ${esc(B.ACCOUNT_NAME[p])} is touched.</p><p><button class="btn btn-sm btn-ghost" type="button" data-act="remove" data-id="${esc(a.id)}" data-k="remove">Remove this account</button></p>` : '';
  const a = B.accountOn(doc, b.id, p);
  const crumb = `<p class="br-back"><a href="#/brands">All brands</a> <span aria-hidden="true">›</span> <a href="#/b/${esc(b.slug)}">${esc(b.name)}</a></p>`;
  if (!a) return `${crumb}<section class="br-cell br-empty"><span class="br-acct-top">${pfTag(p)}<span class="br-pfn">${esc(PLATFORM_NAMES[p])}</span></span>
    <h1 class="br-h2">${esc(b.name)} has no ${esc(B.ACCOUNT_NAME[p])} account yet</h1>
    <p class="muted">Each brand has one YouTube channel, one TikTok account and one Instagram account. Adding one connects nothing: it starts a 2-week ramp with suggested post times.</p>
    <button class="btn btn-primary" type="button" data-act="add-acct" data-brand="${esc(b.id)}" data-platform="${p}" data-k="add-${esc(b.id)}-${p}">Add an account</button></section>`;
  /* R72: a brand account whose handle is on his personal list shows no handle, connection, posts, numbers or Start again: only
   * that it is paused and never posted to, who put it there, and to take the handle off the list first (brands.personalAccountWords) */
  if (B.isPersonalClash(doc, a)) { const pw = B.personalAccountWords(doc, a);
    return `${crumb}<div class="br-bento"><section class="br-cell br-ident br-rv" data-rv="a-id">
      <div class="br-card-head">${logoTile(b, 'lg')}<div class="br-card-id"><p class="xs muted">${esc(b.name)} › ${esc(B.ACCOUNT_NAME[p])}</p><h1 class="br-h1 br-handle-h" tabindex="-1" data-k="acct-${esc(b.id)}-${p}">${esc(pw.title)} ${brandTag(b)}</h1></div></div>
      <p class="br-banner is-bad" role="note"><b>Paused.</b> ${esc(pw.why)}</p>
      <p class="small">${esc(pw.todo)}</p><p><a class="btn btn-sm" href="#/settings/accounts" data-k="to-personal">Open your personal list</a></p>
      ${removeHtml(a)}
      <p class="small br-said" role="status" data-k="said-pause">${said?.pause ? esc(said.pause) : ''}</p></section></div>`; }
  const t = B.todayOf(doc, a, now), r = B.rampToday(a, now), c = B.capToday(a, now, b.timeZone), sl = B.slotsOf(a, now), n = a.numbers || {}, h = B.healthOf(a), cw = B.capWarning(a.capPerDay);
  const nums = [['Followers', n.followers], ['Views today', n.viewsToday], ['Views, 7 days', n.views7], ['Views, 28 days', n.views28], ['Views since start', n.viewsStart]];
  const pace = paceToday(doc, a, now), qc = quietNotes(doc, a, draft, now, said?.lock || '');
  /* R79: a post of an EARLIER day still to post or skip (schedule.dueNow: the same posts as Today's Post now and Needs you) is listed
   * first, with its day, so this card never leaves out a post that Today asks him about */
  const earlier = a.paused ? [] : S.dueNow(doc, now).filter(v => v.account?.id === a.id && !t.list.some(x => x.id === v.post.id)).map(v => ({ ...v.post, now: v.state }));
  return `${crumb}
  <div class="br-bento">
    <section class="br-cell br-ident br-rv" data-rv="a-id">
      <div class="br-card-head">${logoTile(b, 'lg')}<div class="br-card-id"><p class="xs muted">${esc(b.name)} › ${esc(B.ACCOUNT_NAME[p])}</p><h1 class="br-h1 br-handle-h" tabindex="-1" data-k="acct-${esc(b.id)}-${p}">${esc(a.handle)} ${brandTag(b)}</h1></div></div>
      <dl class="kv br-kv"><dt>Platform</dt><dd>${esc(PLATFORM_NAMES[p])}</dd><dt>${esc(ID_LABEL[p])}</dt><dd>${esc(a.platformId || 'Not given')}</dd>
        <dt>How it is posted</dt><dd>${esc(routeWords(a))}</dd><dt>Connection</dt><dd>${esc(connWords(doc, a))}</dd></dl>
      <p class="xs muted">${esc(AUTO_SENTENCE)}</p>
      ${a.paused ? `<p class="br-banner is-bad" role="note"><b>Paused</b> since ${esc(pausedSince(doc, a))}: ${esc(stop(B.pausedWhy(doc, a)))}</p>` : ''}
    </section>
    <section class="br-cell br-c6 br-rv" data-rv="a-today" aria-labelledby="br-today-h"><h2 class="br-h3" id="br-today-h">Today</h2>
      <p class="small">${esc(a.paused ? stop(t.words) : t.words)}${pips(t)}</p>
      ${pace?.over ? `<p class="small br-amber" data-k="today-over">${esc(pace.over)} <a href="#/calendar">Open the Calendar</a></p>` : ''}
      ${t.list.length || earlier.length ? `<ul class="br-list">${[...earlier, ...t.list].map(x => { const v = S.postView(doc, x, now), go = v.state === 'due' || v.state === 'missed' || !!v.over, past = !t.list.includes(x);
        return `<li class="br-li br-li-post"><span class="br-when num">${esc(past ? B.whenWords(x.at, b.timeZone) : B.clockWords(x.at, b.timeZone))}</span><span class="br-li-main"><span class="small">${esc(x.title)}</span><span class="xs ${v.tone === 'due' || v.tone === 'warn' ? 'br-amber' : 'muted'}">${esc(v.words)}</span></span>${go ? `<a class="btn btn-sm${v.state === 'due' && !v.clash ? ' btn-primary' : ''}" href="${esc(v.handoff)}" data-k="steps-${esc(x.id)}" aria-label="${v.clash ? 'See why' : 'Open the steps'}: ${esc(x.title)}">${v.clash ? 'See why' : 'Open the steps'}</a>` : ''}</li>`; }).join('')}</ul>${B.heldWords(t.list, doc) ? `<p class="xs br-amber">${esc(B.heldWords(t.list, doc))}</p>` : ''}` : '<p class="small muted">Nothing planned today.</p>'}
      <p class="xs muted">Times are ${esc(B.tzWords(b.timeZone))}.</p></section>
    <section class="br-cell br-c6 br-rv" data-rv="a-pace"><h2 class="br-h3">Pace</h2>
      <ul class="br-facts small"><li>Your number: <b>${a.capPerDay} a day</b></li><li>${esc(r.words)}</li>${pace ? `<li>Today it may post: <b>${pace.cap}</b> <span class="muted">· ${esc(pace.why)}</span></li>` : ''}</ul>
      ${pace?.note ? `<p class="xs muted" data-k="pace-note">${esc(pace.note)}</p>` : ''}
      ${pace?.none ? `<p class="small br-amber">${esc(pace.none)}</p>` : ''}
      ${cw ? `<p class="small br-amber">${esc(cw)}</p>` : ''}
      <h3 class="br-h4" tabindex="-1" data-k="pattern-h">Your pattern</h3>
      <p class="small" data-k="pat-words">${esc(patternSummary(a, pdraft).saved)}</p>
      <p class="small br-amber" data-k="pat-pending"${patternSummary(a, pdraft).pending ? '' : ' hidden'}>${esc(patternSummary(a, pdraft).pending)}</p>
      ${patternEditor(a, pdraft, draft)}
      <p class="small br-said" role="alert" id="br-pat-said-${esc(a.id)}" data-k="said-pattern">${said?.pattern ? esc(said.pattern) : ''}</p>
      <h3 class="br-h4" tabindex="-1" data-k="slots-h">Post times</h3>
      <p class="small">${esc(sl.locked ? 'Your fixed times' : sl.words)} <span class="muted">(${esc(B.tzWords(b.timeZone))})</span></p>
      <p class="xs muted">${esc(S.quietHours(doc).words)} Posts on one account stay at least ${esc(S.GAP_WORDS)} apart.</p>
      ${sl.locked && !changing ? `<p class="chips">${sl.times.map(x => `<span class="chip chip-idle num">${esc(fixedTime(doc, b, x, now))}</span>`).join('')}</p>` : slotsEditor(a, draft || sl.times)}
      <div data-k="quiet-notes">${quietNotesHtml(qc)}</div>
      ${sl.rampNote ? `<p class="xs muted">${esc(sl.rampNote)}</p>` : ''}
      ${!sl.locked ? `<p class="xs muted">Change any time first if you like. Once you accept them, they stay fixed.</p><p><button class="btn btn-sm" type="button" data-act="lock" data-id="${esc(a.id)}" data-k="lock">Accept these times</button></p>`
        : changing ? `<p class="xs muted">They stay fixed until you change them again. Posts already planned keep their times.</p><p class="row-flex"><button class="btn btn-sm btn-ghost" type="button" data-act="times-cancel" data-id="${esc(a.id)}" data-k="times-cancel">Cancel</button><button class="btn btn-sm btn-primary" type="button" data-act="times-save" data-id="${esc(a.id)}" data-k="times-save">Save these times</button></p>`
        : `<p><button class="btn btn-sm" type="button" data-act="times-change" data-id="${esc(a.id)}" data-k="times-change">Change times</button></p>`}
      <p class="small br-said" role="status" data-k="said-lock">${said?.lock ? esc(said.lock) : ''}</p></section>
    <section class="br-cell br-c6 br-rv" data-rv="a-nums"><h2 class="br-h3">Numbers</h2>
      <div class="br-nums">${nums.map(([k, v]) => `<div class="stat"><span class="k">${esc(k)}</span><span class="v num">${esc(B.fmtCount(v))}</span></div>`).join('')}</div>
      ${spark(n.spark)}
      <p class="xs muted br-src">${esc(B.numbersNote(a))}</p></section>
    <section class="br-cell br-c6 br-rv" data-rv="a-health"><h2 class="br-h3">Health</h2>
      <p class="small">${healthHtml(a)} ${esc(a.paused ? cap1(stop(B.pausedWhy(doc, a))) : a.health?.why || (h.state === 'ok' ? 'No problems noted.' : ''))}</p>
      <h3 class="br-h4" tabindex="-1" data-k="pause-h">Pause</h3>
      ${a.paused ? `<p class="small">Paused since ${esc(pausedSince(doc, a))}: ${esc(stop(B.pausedWhy(doc, a)))}</p><p><button class="btn btn-sm btn-primary" type="button" data-act="resume" data-id="${esc(a.id)}" data-k="resume">Start again</button></p>`
        : `<p class="small muted">Only this account stops. ${esc(b.name)}’s other accounts keep going.</p><p><button class="btn btn-sm" type="button" data-act="pause" data-id="${esc(a.id)}" data-k="pause">Pause this account</button></p>`}
      <p class="small br-said" role="status" data-k="said-pause">${said?.pause ? esc(said.pause) : ''}</p>
      ${removeHtml(a)}</section>
  </div>`;
}

/* ---------- dialogs: Cancel is always first, so Escape is always the safe choice ---------- */
/** A form dialog that stays open when the action refuses, showing its sentence. onOk(form) -> '' or a sentence. */
function formDialog({ title, body, ok, onOk, onDone, cancel = 'Cancel' }) {
  const d = document.createElement('dialog'), id = 'br-dlg-' + Math.random().toString(36).slice(2, 8);
  d.className = 'dlg'; d.setAttribute('aria-labelledby', id);
  d.innerHTML = `<form method="dialog" novalidate><h2 id="${id}">${esc(title)}</h2><div class="dlg-body">${body}<p class="small br-err" role="alert"></p></div>
    <div class="dlg-actions"><button class="btn btn-ghost" type="submit" value="cancel">${esc(cancel)}</button><button class="btn btn-primary" type="submit" value="ok">${esc(ok)}</button></div></form>`;
  const form = d.querySelector('form'), err = d.querySelector('.br-err');
  /* R76: closing is done here and now, never left to the dialog's 'close' event: in a page the browser is not drawing that event can
   * come a minute late, so the dialog stayed in the page (holding the handle) and its "Paused …" message showed up after he had
   * started the account again */
  let ran = false;
  const finish = (ok) => { if (ran) return; ran = true; if (d.open) d.close(ok ? 'ok' : 'cancel'); d.remove(); onDone?.(ok); };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.submitter?.value !== 'ok') { finish(false); return; }   // Cancel
    const why = onOk(form);
    if (why) { err.textContent = why; return; }
    finish(true);
  });
  d.addEventListener('cancel', (e) => { e.preventDefault(); finish(false); });   // Escape: the safe choice
  /* Enter in a text field means the main button (the form's first button is Cancel, which a browser would otherwise pick) */
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input') && !e.isComposing) { e.preventDefault(); form.requestSubmit(form.querySelector('button[value=ok]')); } });
  d.addEventListener('close', () => finish(d.returnValue === 'ok'));
  document.body.append(d); d.showModal(); return d;
}
function zoneOptions(sel) {
  let all = []; try { all = Intl.supportedValuesOf('timeZone'); } catch { all = []; }
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone, list = [...new Set([here, ...all])].filter(Boolean);
  return list.map(z => `<option value="${esc(z)}"${z === sel ? ' selected' : ''}>${esc(z.replace(/_/g, ' '))}</option>`).join('');
}
const localTime = (z) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()); } catch { return ''; } };

function addBrandDialog(ctx, done) {
  const doc = ctx.store.get(), groups = B.googleGroups(doc), here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const nextGroup = `Google login ${groups.length + 1}`;
  const body = `<p class="small muted">One niche, its own language and time zone, and later one account on each platform. Nothing is connected.</p>
    <div class="br-form">
      <div class="field"><label for="br-f-name">Name</label><input class="input" id="br-f-name" name="name" maxlength="60" autocomplete="off" required></div>
      <div class="field"><label for="br-f-niche">Niche</label><input class="input" id="br-f-niche" name="niche" maxlength="120" autocomplete="off"></div>
      <div class="field"><label for="br-f-lang">Language</label><input class="input" id="br-f-lang" name="language" value="English" maxlength="40" autocomplete="off"></div>
      <div class="field"><label for="br-f-tz">Time zone</label><select class="input" id="br-f-tz" name="timeZone">${zoneOptions(here)}</select><span class="xs muted" id="br-f-tzw" aria-live="polite">Local time there: ${esc(localTime(here))}</span></div>
      <div class="field"><label for="br-f-rules">Rules</label><select class="input" id="br-f-rules" name="rules">${Object.entries(B.RULE_NAMES).map(([k, v]) => `<option value="${esc(k)}"${k === 'general' ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
      <div class="field"><label for="br-f-g">Google login</label><select class="input" id="br-f-g" name="googleGroup">${groups.map(g => `<option value="${esc(g.name)}">${esc(g.name)} (${esc(g.words)})</option>`).join('')}<option value="${esc(nextGroup)}">A new Google login</option></select>
        <span class="xs muted">One Google login holds the YouTube channels of 3 or 4 brands, so one lost login can’t take every channel.</span></div>
    </div>`;
  const d = formDialog({ title: 'Add a brand', body, ok: 'Add brand',
    onOk: (f) => { const v = Object.fromEntries(new FormData(f)); return ctx.store.ACTIONS.addBrand({ name: v.name, niche: v.niche, audience: '', language: v.language, timeZone: v.timeZone, rules: v.rules, googleGroup: v.googleGroup }); },
    onDone: (ok) => { if (ok) ctx.toast('Brand added. Nothing was connected.', { kind: 'ok' }); done(ok); } });
  const tzSel = d.querySelector('#br-f-tz'), tzw = d.querySelector('#br-f-tzw');
  tzSel.addEventListener('change', () => { tzw.textContent = `Local time there: ${localTime(tzSel.value)}`; });
}
function addAccountDialog(ctx, brandId, platform, done) {
  const doc = ctx.store.get();
  const body = `<p class="small muted">Handles only: Tubeline never asks for a password, and adding an account connects nothing. Your personal accounts are refused.</p>
    <div class="br-form">
      <div class="field"><label for="br-a-brand">Brand</label><select class="input" id="br-a-brand" name="brandId">${B.growthOrder(doc).map(b => `<option value="${esc(b.id)}"${b.id === brandId ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="br-a-pf">Platform</label><select class="input" id="br-a-pf" name="platform">${ACCOUNT_PLATFORMS.map(p => `<option value="${p}"${p === platform ? ' selected' : ''}>${esc(B.ACCOUNT_NAME[p])}</option>`).join('')}</select></div>
      <div class="field"><label for="br-a-h">Handle</label><input class="input" id="br-a-h" name="handle" placeholder="@yourbrand" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="60"></div>
    </div>`;
  const d = formDialog({ title: 'Add an account', body, ok: 'Add account',
    onOk: (f) => { const v = Object.fromEntries(new FormData(f)); return ctx.store.ACTIONS.addAccount({ brandId: v.brandId, platform: v.platform, handle: v.handle }); },
    onDone: (ok) => { if (ok) ctx.toast('Account added. Nothing was connected; it starts with suggested post times.', { kind: 'ok' }); done(ok); } });
  d.querySelector('#br-a-h').focus();
}
function pauseDialog(ctx, a, b, done) {
  formDialog({ title: `Pause ${B.handleWords(a)}?`, ok: 'Pause',
    body: `<p>Only this account stops. ${esc(b.name)}’s other accounts keep going.</p>
      <div class="field"><label for="br-p-why">Why? For example: a warning from ${esc(B.ACCOUNT_NAME[a.platform] || 'the platform')}</label><input class="input" id="br-p-why" name="why" maxlength="240" autocomplete="off"></div>`,
    onOk: (f) => ctx.store.ACTIONS.pauseAccount(a.id, String(new FormData(f).get('why') || '').trim() || 'Paused by you'),
    onDone: done });
}

/** Remove a brand account added by mistake: Keep it first (Escape keeps it); the words are brands.removeWords, as in Settings. */
function removeDialog(ctx, a, done) {
  const w = B.removeWords(ctx.store.get(), a);
  formDialog({ title: w.title, body: `<p>${esc(w.body)}</p>`, ok: w.ok, cancel: w.keep, onOk: () => ctx.store.ACTIONS.removeAccount(a.id, { cancelPlanned: w.planned > 0 }), onDone: (ok) => { if (ok) ctx.toast(w.done, { kind: 'ok' }); done(ok); } });
}


/* ---------- the view ---------- */
const UI = { revealed: new Set(), said: {}, slots: {}, focus: '', changing: {}, pattern: {} };
function where() {
  const [path] = location.hash.replace(/^#\/?/, '').split('?'), [id, slug, platform] = path.split('/').filter(Boolean);
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  return id === 'b' ? { page: platform ? 'account' : 'brand', slug: slug ? decodeURIComponent(slug) : '', platform: platform || '', approved: q.get('approved') || '' } : { page: 'home' };
}
function paint(root, ctx) {
  const doc = ctx.store.get(), now = Date.now(), w = where();
  let out;
  if (w.page === 'home') out = homeHtml(doc, now);
  else {
    const b = B.brandBySlug(doc, w.slug);
    if (!b) out = notFound('That brand is not in your workspace.');
    else if (w.page === 'brand') out = brandHtml(doc, b, now, w.approved);
    else if (!ACCOUNT_PLATFORMS.includes(w.platform)) out = notFound('A brand has a YouTube, a TikTok and an Instagram account; there is no other kind.', `#/b/${b.slug}`, `Back to ${b.name}`);
    else { const a = B.accountOn(doc, b.id, w.platform), ch = !!(a && UI.changing[a.id] && B.slotsOf(a, now).locked);
      out = accountHtml(doc, b, w.platform, now, UI.said[`${b.id}:${w.platform}`], a && (!B.slotsOf(a, now).locked || ch) ? UI.slots[a.id] : null, typeof ctx.store.ACTIONS.removeAccount === 'function', { changing: ch, pdraft: a ? UI.pattern[a.id] : null }); }
  }
  root.innerHTML = out;
  for (const s of root.querySelectorAll('.br-rv')) if (UI.revealed.has(s.dataset.rv)) s.classList.add('is-in');
  reveal(root);
  const titleB = w.page !== 'home' && B.brandBySlug(doc, w.slug);
  document.title = (titleB ? (w.page === 'account' ? `${B.ACCOUNT_NAME[w.platform] || ''} · ${titleB.name}` : titleB.name) : 'All brands') + ' · Tubeline Workspace';
}
/** each cell fades in once, the first time it is seen; a repaint never hides it again; none under reduced motion */
function reveal(root) {
  root._io?.disconnect(); root._io = null;
  const items = [...root.querySelectorAll('.br-rv:not(.is-in)')]; if (!items.length) return;
  if (typeof IntersectionObserver !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) { for (const s of items) { s.classList.add('is-in'); UI.revealed.add(s.dataset.rv); } return; }
  root.classList.add('br-js');
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-in'); UI.revealed.add(e.target.dataset.rv); io.unobserve(e.target); } }, { rootMargin: '0px 0px -4% 0px' });
  for (const s of items) io.observe(s);
  root._io = io;
}
/** after a dialog closes or a repaint, focus the control that took the place of the one used */
function focusSoon(root, k) { setTimeout(() => { const n = root.querySelector(`[data-k="${CSS.escape(k)}"]`); if (n) n.focus({ preventScroll: false }); }, 0); }

export default {
  title: 'Brands',
  render(el, ctx) {
    if (!document.querySelector('link[href$="css/brands.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/brands.css'; document.head.append(l); }
    const root = document.createElement('div'); root.className = 'page br-root'; el.append(root);
    UI.said = {}; UI.slots = {}; UI.changing = {}; UI.pattern = {};
    if (!document.querySelector('link[href$="css/approve.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/approve.css'; document.head.append(l); }   // .ap-switch, the workspace's one switch
    
    paint(root, ctx);
    /* a changed time is kept on this screen (a draft, never saved) and checked at once with the same rule Accept uses */
    const draftOf = (a) => (UI.slots[a.id] ||= [...B.slotsOf(a).times]);
    /* R77: the quiet-hours notes follow the times on screen as he types (quietNotes), with no repaint, so focus stays in the field */
    const syncQuiet = (a) => { const q = root.querySelector('[data-k="quiet-notes"]'); if (q) q.innerHTML = quietNotesHtml(quietNotes(ctx.store.get(), a, UI.slots[a.id], Date.now(), UI.said[`${a.brandId}:${a.platform}`]?.lock || '')); };
    root.addEventListener('input', (e) => { const i = e.target.closest?.('[data-slot-i]'); if (!i) return; const a = B.accountById(ctx.store.get(), i.dataset.id); if (a) { draftOf(a)[+i.dataset.slotI] = i.value; syncQuiet(a); } });
    /* the pattern draft: kept on this screen only, never saved until Save pattern */
    const patOf = (a) => (UI.pattern[a.id] ||= (() => { const wp = S.weekdayPattern(a); return { same: !wp.custom, days: wp.days.map(x => Math.min(x.n, S.dayMax(a))) }; })());
    /* a select or switch may report its new value as 'input' or 'change' (both read the control, so twice is harmless) */
    const onPat = (e) => {
      const ps = e.target.closest?.('[data-pat-same]'), pd = e.target.closest?.('[data-pat-day]');
      if (!ps && !pd) return false;
      { const a = B.accountById(ctx.store.get(), ps ? ps.dataset.patSame : pd.dataset.id); if (!a) return; const d = patOf(a);
        if (ps) { d.same = ps.checked; const fs = root.querySelector('.br-pat-days'); if (fs) fs.disabled = d.same;
          for (const sel of root.querySelectorAll('[data-pat-day]')) sel.value = String(d.same ? S.dayMax(a) : d.days[+sel.dataset.patDay]); }
        else d.days[+pd.dataset.patDay] = Number(pd.value);
        const said = (UI.said[`${a.brandId}:${a.platform}`] ||= {}); said.pattern = ''; const st = root.querySelector('[data-k="said-pattern"]'); if (st) st.textContent = '';
        /* R76: the line above says the change is not saved yet, in the deciding function's words (no repaint: focus stays put) */
        const ps2 = patternSummary(a, d), pp = root.querySelector('[data-k="pat-pending"]'); if (pp) { pp.textContent = ps2.pending; pp.hidden = !ps2.pending; }
        return true; }
    };
    root.addEventListener('input', onPat);
    root.addEventListener('change', (e) => {
      if (onPat(e)) return;
      const i = e.target.closest?.('[data-slot-i]'); if (!i) return; const a = B.accountById(ctx.store.get(), i.dataset.id); if (!a) return;
      draftOf(a)[+i.dataset.slotI] = i.value;
      const said = (UI.said[`${a.brandId}:${a.platform}`] ||= {}); said.lock = B.slotsProblem(a, UI.slots[a.id], ctx.store.get());
      const st = root.querySelector('[data-k="said-lock"]'); if (st) st.textContent = said.lock; syncQuiet(a);
    });
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act]'); if (!t || !root.contains(t)) return;
      const act = t.dataset.act, doc = ctx.store.get(), A = ctx.store.ACTIONS;
      if (act === 'to-needs') { const h = root.querySelector('#br-needs-h'); h?.focus({ preventScroll: true }); h?.scrollIntoView({ block: 'start' }); return; }
      if (act === 'add-brand') { addBrandDialog(ctx, () => focusSoon(root, 'add-brand')); return; }
      if (act === 'add-acct') { const k = t.dataset.k; addAccountDialog(ctx, t.dataset.brand, t.dataset.platform, (ok) => focusSoon(root, ok ? `acct-${t.dataset.brand}-${t.dataset.platform}` : k)); return; }
      const a = B.accountById(doc, t.dataset.id); if (!a) return;
      const b = B.brandById(doc, a.brandId), key = `${a.brandId}:${a.platform}`, said = (UI.said[key] ||= {});
      if (act === 'slot-add' || act === 'slot-rm') {
        const d = draftOf(a);
        const nt = act === 'slot-add' ? B.nextFreeTime(a, d, doc) : '';
        if (act === 'slot-add' && !nt) { said.lock = B.NO_FREE_TIME; const st = root.querySelector('[data-k="said-lock"]'); if (st) st.textContent = said.lock; return; }
        if (nt && d.length < a.capPerDay) { d.push(nt); d.sort((x, y) => (x || '99').localeCompare(y || '99')); } else if (act === 'slot-rm' && d.length > 1) d.splice(+t.dataset.i, 1);
        said.lock = ''; said.pattern = ''; paint(root, ctx); focusSoon(root, act === 'slot-add' ? `slot-${Math.max(0, d.indexOf(nt))}` : (root.querySelector('[data-k="slot-add"]') ? 'slot-add' : 'slot-0')); return;
      }
      if (act === 'pat-save') { const d = patOf(a), why = A.setWeekdayPattern(a.id, d.same ? null : [...d.days]); said.pattern = why;
        if (why) { const st = root.querySelector('[data-k="said-pattern"]'); if (st) st.textContent = why; return; }
        delete UI.pattern[a.id]; paint(root, ctx); ctx.toast(`Pattern saved. ${patternWords(B.accountById(ctx.store.get(), a.id))}.`, { kind: 'ok' }); focusSoon(root, 'pattern-h'); return; }
      if (act === 'times-change') { UI.changing[a.id] = true; UI.slots[a.id] = [...B.slotsOf(a).times]; said.lock = ''; paint(root, ctx); focusSoon(root, 'slot-0'); return; }
      if (act === 'times-cancel') { delete UI.changing[a.id]; delete UI.slots[a.id]; said.lock = ''; paint(root, ctx); focusSoon(root, 'times-change'); return; }
      if (act === 'times-save') { const why = A.acceptSlots(a.id, UI.slots[a.id] || null); said.lock = why;
        if (why) { paint(root, ctx); focusSoon(root, 'times-save'); return; }
        /* R76: the pattern draft stays (switch, day numbers): accepting times never throws away a pattern he is building */
        delete UI.changing[a.id]; delete UI.slots[a.id]; said.pattern = ''; paint(root, ctx); ctx.toast('Post times saved. They stay fixed until you change them again.', { kind: 'ok' }); focusSoon(root, 'slots-h'); return; }
      if (act === 'lock') { const why = A.acceptSlots(a.id, UI.slots[a.id] || null); said.lock = why; if (!why) { delete UI.slots[a.id]; said.pattern = ''; } if (why) paint(root, ctx); else ctx.toast('Post times accepted. They stay fixed.', { kind: 'ok' }); focusSoon(root, why ? 'lock' : 'slots-h'); return; }
      if (act === 'pause') { said.pause = ''; pauseDialog(ctx, a, b, (ok) => { if (ok) ctx.toast(`Paused ${B.handleWords(a)}. ${b.name}’s other accounts keep going.`, { kind: 'ok' }); focusSoon(root, ok ? 'resume' : 'pause'); }); return; }
      if (act === 'remove') { if (typeof A.removeAccount !== 'function') return; removeDialog(ctx, a, (ok) => focusSoon(root, ok ? `add-${a.brandId}-${a.platform}` : 'remove')); return; }
      if (act === 'resume') { const why = A.resumeAccount(a.id); said.pause = why; if (why) paint(root, ctx); else ctx.toast(`Started ${B.handleWords(a)} again.`, { kind: 'ok' }); focusSoon(root, why ? 'resume' : 'pause'); return; }
    });
    this._root = root;
  },
  update(el, ctx, why) {
    const root = el.querySelector('.br-root'); if (!root || why === 'ui' || why === 'status' || why === 'audit') return;
    const k = document.activeElement?.closest?.('[data-k]')?.dataset.k || '';
    paint(root, ctx);
    if (k && root.contains(document.activeElement) === false) { const n = root.querySelector(`[data-k="${CSS.escape(k)}"]`); n?.focus({ preventScroll: true }); }
  },
  destroy() { this._root?._io?.disconnect?.(); this._root = null; }
};
