/* Calendar (Wave 9, builder "calendar"): #/calendar?day=0..3. docs/WAVE9-BRIEF.md B3 decides every word.
 * Every fact comes from workspace/js/schedule.js: calendarRows (days, hours, quiet hours, rows by brand and account, posts with their
 * allowed moves, free times, blocked rows), planNextDays (the preview before he confirms), postView (via calendarRows), timeWords and
 * inkOn. Every change goes through store.ACTIONS (movePost, planNextDays, skipPost); a refusal shows the action's own sentence.
 * Rendering never writes data. The day is in the address (?day=), not in data. Nothing is sent, posted or downloaded here.
 * Screen state that is not data: the last move or plan sentence (role="status"), and a drag in progress (the pill's position only).
 * A row with posts over its day's number (calendarRows' `over`, from schedule.dayCount) is marked in amber with its own words.
 */
import { html, raw, esc, dialog } from '../ui.js';
import { brandTile, pfTag } from '../shell.js';
import * as B from '../brands.js';
import * as S from '../schedule.js';
import { ymdIn } from '../contracts.js';

const W = Object.freeze({
  title: 'Calendar',
  /* R87 (reviewers R87: the dashed suggested-time blocks, in the brand's colour or amber, had no entry in the key or the notes) */
  how: 'Rows are accounts, grouped by brand. The striped part is your quiet hours: nothing is planned there and nothing buzzes. The grey band after each post is the 2-hour gap. A grey dashed “Free” block is a free time with no video yet. A dashed block in the brand’s colour is a suggested time, kept for a video waiting for your approval; a dashed amber one is suggested too, but approving the video uses another time or none (press it to see why). An amber “Kept” block is a free time held for a missed or moved post (press Move it on the Today page to use it), or for a waiting video whose own suggested time can’t be used. A post moves only along its own row, to a time that is allowed.',
  keys: 'Use the left and right arrow keys to pick a time, then Enter to move it.',   /* R86: its own sentence after the block's words */
  /* R78: on a phone the reading notes sit under the grid, so a short key sits right above it (the same words as `how`) */
  legQuiet: 'Striped: your quiet hours (nothing is planned, nothing buzzes)',
  legGap: 'Grey band: the 2-hour gap after a post',
  legFree: 'Free: a free time, no video yet',
  legSug: 'Dashed, in the brand’s colour: a suggested time, kept for a video waiting for your approval',
  legSugOff: 'Dashed amber: suggested, but approving the video uses another time or none (press it to see why)',
  legKept: 'Kept: a free time held for a missed or moved post (press Move it on the Today page to use it), or for a waiting video whose suggested time can’t be used',
  plan: 'Plan the next 3 days',
  planBeside: 'Suggests times up to each account’s number for that weekday. Each video still needs your approval.',
  planAsk: 'Plan the next 3 days?',
  planAdd: 'Add these suggested times',
  free: 'Free',
  kept: 'Kept',
  open: 'Open the steps',
  skip: 'Skip',
  close: 'Close',
  keep: 'Keep it',
  skipIt: 'Skip it',
  dayNav: 'Day'
});
const DAY_MIN = 24 * 60;
const pos = (m) => `${(Math.max(0, Math.min(DAY_MIN, m)) / DAY_MIN * 100).toFixed(3)}%`;
/** R80 (reviewers R79: a late block ran past the grid's right edge): a block keeps its place at its time, but never further right than
 *  the lane's end minus its own width. CSS min() keeps it right when the grid is resized. Drawing only. */
function fitEnd(el) {
  const lane = el?.parentElement; if (!lane) return;
  const m = Number(el.dataset.min), w = el.offsetWidth; if (!w || Number.isNaN(m)) return;
  el.style.left = `min(${pos(m)}, calc(100% - ${w}px))`;
}
const fitEnds = (root) => { for (const el of root.querySelectorAll('.cal-pill, .cal-free')) fitEnd(el); };
/** A long handle is shortened in the middle, never at its end (the end tells two accounts apart). The full label stays in aria/title. */
const midCut = (s, n = 24) => { s = String(s || ''); if (s.length <= n) return s; const k = Math.floor((n - 1) / 2); return `${s.slice(0, k)}…${s.slice(-(n - 1 - k))}`; };
const brandTag = (b) => b?.example ? '<span class="chip chip-demo cal-tag"><i aria-hidden="true"></i>Example</span>' : b?.demo ? '<span class="chip chip-demo cal-tag"><i aria-hidden="true"></i>Demo</span>' : '';
const STATE_CLS = { planned: 'is-planned', pencil: 'is-pencil', posted: 'is-posted', 'by-hand': 'is-posted', due: 'is-due', missed: 'is-missed', skipped: 'is-skipped', held: 'is-held', failed: 'is-missed' };

/* screen state (not data) */
const said = { move: '', moveBad: false, plan: '', planBad: false };
let drag = null, suppressClick = '', rowsNow = null;
/* R78: the arrow keys only PICK a time (shown on the block, with the action's own refusal for a time that is not allowed); Enter asks
 * in a dialog (R79) and Move it moves it there with one movePost, Escape puts it back. kb = {id, min, at, ok}. Screen state, never data. */
let kb = null;
/* R78: a move that takes the post to another day on his phone opens that day with the post focused; its sentence is carried over */
let carry = null;

/* R76: #/calendar?post=<id> (Today's Move link) opens the day tab where that post's block is drawn, on his phone's clock: the day is
 * the one whose calendarRows holds the post (the same function that draws it), never worked out again here. Not data. */
let pinned = null;   /* {id, offset} */
function findDay(doc, id, now = Date.now()) {
  for (let o = S.CAL_DAYS.from; o <= S.CAL_DAYS.to; o++) if (S.calendarRows(doc, o, now).brands.some(g => g.rows.some(r => r.posts.some(v => v.post.id === id)))) return o;
  return null;
}
function dayOf(ctx) {
  if (pinned && ctx.query?.post === pinned.id && pinned.offset != null) return pinned.offset;
  const n = Math.round(Number(ctx.query?.day) || 0); return Math.max(S.CAL_DAYS.from, Math.min(S.CAL_DAYS.to, n));
}

/* ---------- drawing ---------- */
/** R83 (reviewers R82: a quiet-hours post offered Wed was told to use the arrow keys): the arrows can't reach the time a block's words
 *  offer when it is not on the day on screen (the allowed time on its day, quietFix, or the time Tubeline offers it on another day,
 *  rescueMoves), or when no time on the day on screen is allowed at all: then the block says Enter opens its choices. */
function farOf(v) {
  if (!v.can.move) return false;
  const at = v.fix?.at || (v.offer && v.offer.kind !== 'quiet' ? v.offer.at : '');
  return at ? !v.moves.some(mv => Date.parse(mv.at) === Date.parse(at)) : !v.moves.length;
}
function pillHtml(doc, v, b) {
  const st = v.state, colour = b.logo?.colour || '#E0002D', solid = st === 'planned' && !v.quiet && !v.over;
  /* R82 (reviewers R81): when the time its words name is not on the day on screen, the arrows can't reach it: say Enter opens the Move to */
  const far = farOf(v);
  /* R86 (reviewers R86: "…(reminders come in Wave 10)., use the left and right arrow keys", and a quiet sentence with no full stop):
   * the block's words end with one full stop, and the keys are a sentence of their own */
  const tail = far ? 'Press Enter for its choices (Move to that time is there).' : v.can.move ? W.keys : '';
  const name = tail ? `${v.label.replace(/[.\s]*$/, '')}. ${tail}` : v.label;
  return html`<span class="cal-gapb" data-gap="${v.post.id}" style="left:${pos(v.min)};width:${pos(v.gapEnd - v.min)}" aria-hidden="true"></span><button type="button"
    class="cal-pill ${STATE_CLS[st] || 'is-planned'}${v.quiet || v.over || v.pencilMoved ? ' is-quiet' : ''}${v.can.move ? ' can-move' : ''}" data-k="post-${v.post.id}" data-post="${v.post.id}" data-min="${v.min}" style="left:${pos(v.min)};--bc:${colour};${raw(solid ? `--bi:${S.inkOn(colour)}` : '')}"
    aria-label="${name}" title="${v.post.title} · ${v.chip.text} · ${v.words}"><span class="cal-pt">${v.chip.phone}</span>${raw(v.chip.brand ? html`<span class="cal-pb">${v.chip.brand}</span>` : '')}</button>`;
}
/** A row with more posts than its day allows (calendarRows' own count and words) needs him: it is marked, not just grey text. */
const isOver = (r) => !r.blocked && r.over;
function rowHtml(doc, r, b) {
  const over = isOver(r);
  const short = r.blocked === 'personal' ? r.label : `${midCut(B.shownHandle(doc, r.account))}`;
  const lab = html`<div class="cal-lab" style="--bc:${b.logo?.colour || '#E0002D'}">
    <span class="cal-lab-t">${raw(pfTag(r.platform))}<span class="cal-lab-h" title="${r.label}">${r.blocked === 'personal' ? 'On your personal list' : short}</span></span>
    <span class="xs muted">${r.blocked ? (r.blocked === 'personal' ? 'Not posting' : r.words) : r.words}</span>${raw(over ? html`<span class="xs cal-over" title="${r.overWords}"><i aria-hidden="true">!</i>${r.overShort}</span>` : '')}</div>`;
  if (r.blocked) return html`<div class="cal-row is-blocked" role="group" aria-label="${r.label}: ${r.blockedWords}">${raw(lab)}<div class="cal-lane"><span class="cal-quiet" aria-hidden="true"></span><span class="cal-blocked">${r.blockedWords}</span></div></div>`;
  const open = r.open.map(o => html`<span class="cal-free${o.kept ? ' is-kept' : ''}" data-min="${o.min}" style="left:${pos(o.min)}" title="${o.kept ? o.words : `${o.words} · ${o.time}`}"><span aria-hidden="true">${o.kept ? W.kept : W.free} ${o.chip.phone}</span><span class="sr-only">${o.kept ? o.words : `${o.words}, ${o.time}`}</span></span>`).join('');
  return html`<div class="cal-row${over ? ' is-over' : ''}" role="group" aria-label="${r.label}, ${r.words}${over ? `. ${r.overWords}` : ''}">${raw(lab)}<div class="cal-lane" data-lane="${r.account.id}"><span class="cal-quiet" aria-hidden="true"></span>
    ${raw(open)}${raw(r.posts.map(v => pillHtml(doc, v, b)).join(''))}${raw(rowsNow?.nowMin != null ? `<span class="cal-now" style="left:${pos(rowsNow.nowMin)}" aria-hidden="true"></span>` : '')}</div></div>`;
}
function pageHtml(doc, cal) {
  const days = cal.days.map(d => html`<a class="cal-seg-o" href="#/calendar?day=${d.offset}" ${raw(d.offset === cal.offset ? 'aria-current="true"' : '')}>${d.words}</a>`).join('');
  const hours = cal.hours.map(h => html`<span class="${h.h % 2 ? 'h-odd' : ''}${h.h % 3 ? ' h-n3' : ''}">${h.words}</span>`).join('');
  const groups = cal.brands.map(g => html`<div class="cal-brand" role="group" aria-label="${g.brand.name}">
      <div class="cal-bh">${raw(brandTile(g.brand, 'sm'))}<a href="#/b/${g.brand.slug}">${g.brand.name}</a>${raw(brandTag(g.brand))}</div>
      ${raw(g.rows.map(r => rowHtml(doc, r, g.brand)).join(''))}</div>`).join('');
  return html`<section class="page cal-page" aria-labelledby="cal-h">
    <div class="page-head"><h1 id="cal-h">${W.title}</h1></div>
    <div class="cal-intro"><p class="muted">${cal.tzWords}</p><p class="muted">${W.how}</p><p class="small muted">${cal.quiet.words}</p></div>
    <nav class="cal-seg" aria-label="${W.dayNav}">${raw(days)}</nav>
    <div class="card cal-card">
      <ul class="cal-leg small" aria-label="Key"><li><i class="cal-leg-q" aria-hidden="true"></i>${W.legQuiet}</li><li><i class="cal-leg-g" aria-hidden="true"></i>${W.legGap}</li><li><i class="cal-leg-f" aria-hidden="true"></i>${W.legFree}</li><li><i class="cal-leg-s" aria-hidden="true"></i>${W.legSug}</li><li><i class="cal-leg-so" aria-hidden="true"></i>${W.legSugOff}</li><li><i class="cal-leg-k" aria-hidden="true"></i>${W.legKept}</li></ul>
      <div class="cal-wrap" tabindex="-1">
        <div class="cal-grid" style="--quiet:${pos(cal.quiet.toMin)}">
          <div class="cal-hrs" aria-hidden="true"><span class="cal-hrs-pad"></span><div class="cal-hrs-l">${raw(hours)}</div></div>
          ${raw(groups || html`<p class="muted">No brands yet.</p>`)}
        </div>
      </div>
      <p class="small cal-said${said.moveBad ? ' is-bad' : ''}" role="status" data-k="said-move">${said.move}</p>
      <div class="cal-plan"><button class="btn btn-primary" type="button" data-act="plan" data-k="plan">${W.plan}</button><span class="small muted">${W.planBeside}</span></div>
      <p class="small cal-said${said.planBad ? ' is-bad' : ''}" role="status" data-k="said-plan">${said.plan}</p>
    </div>
  </section>`;
}
let paintedDay = '';   // R85: the day the grid was last drawn for
function paint(root, ctx) {
  const doc = ctx.store.get();
  kb = null;   /* every block is drawn again at its saved time: a picked time not yet moved to is gone */
  rowsNow = S.calendarRows(doc, dayOf(ctx), Date.now());
  /* R85 (reviewers R84): the scroll is kept only on the same day; another day opens at its own start (scrollToWork) */
  const wrap = root.querySelector('.cal-wrap'), same = paintedDay === rowsNow.ymd, sx = same ? wrap?.scrollLeft : null;
  paintedDay = rowsNow.ymd;
  root.innerHTML = pageHtml(doc, rowsNow);
  fitEnds(root);
  const w2 = root.querySelector('.cal-wrap');
  if (w2) { if (sx != null) w2.scrollLeft = sx; else { scrollToWork(w2); requestAnimationFrame(() => { if (!w2.scrollLeft) scrollToWork(w2); }); } }
}
/** First paint: the narrow grid starts at the end of quiet hours (or near now on today), so the useful part is in view. Not data.
 *  R77: on today a post more than 90 minutes before now (posted, skipped or missed: Today lists what is missed) does not pull the
 *  start back to midnight: it scrolls off whole, so the grid opens near now. On the other days no post or free time is scrolled past.
 *  No block is ever left half under the row labels (the start steps back one shown hour until none is). */
function scrollToWork(w) {
  const lane = w.querySelector('.cal-lane'); if (!lane || w.scrollWidth <= w.clientWidth + 2) return;
  const now = rowsNow.nowMin, items = rowsNow.brands.flatMap(g => g.rows.flatMap(r => [...r.posts, ...r.open]));
  /* the posts that must be in view: on today the ones from 90 minutes before now on; on other days all of them */
  const keep = items.filter(x => now == null || x.min >= now - 90);
  const first = Math.min(DAY_MIN, ...keep.map(x => x.min));
  /* a post opened from Today's Move link is in view (with an hour before it) */
  const pin = pinned && findView(pinned.id)?.v.min;
  /* R85 (reviewers R84: on another day, or while now is in his quiet hours, the grid opened on nine striped quiet hours with the evening
   * off-screen): there it starts at the end of quiet hours (or the first block after them); quiet-hours blocks are to its left */
  const qEnd = rowsNow.quiet.toMin, inQ = now == null || now < qEnd;
  const firstOut = Math.min(DAY_MIN, ...items.filter(x => x.min >= qEnd).map(x => x.min));
  /* R85 (reviewers R85: Math.min(qEnd, …) could never reach "the first block after them", so a phone opened on empty lanes; and on
   * today, in his quiet hours, the now line and a post missed half an hour ago were scrolled off to the left): on today a post from the
   * last 90 minutes (R77) is kept in view first; else it starts at the end of quiet hours, or at the first block after them when that
   * is later */
  const recent = now == null ? [] : items.filter(x => x.min >= now - 90 && x.min <= now).map(x => x.min);
  const afterQ = firstOut < DAY_MIN ? Math.max(qEnd, firstOut - 20) : qEnd;
  /* R86 (reviewers R86: on Tomorrow, three posts in his quiet hours that need Move or Skip were scrolled off to the left, with nothing on
   * the row saying so; brief B3): posts he must act on inside his quiet hours (to move or skip there, over the day's number, missed or
   * due) are kept in view: the grid starts at the earliest of them */
  const acts = rowsNow.brands.flatMap(g => g.rows.flatMap(r => r.posts)).filter(v => v.min < qEnd && (now == null || v.min >= now - 90)
    && (v.quiet || v.over || v.pencilMoved || v.state === 'missed' || v.state === 'due')).map(v => v.min);
  const actFirst = acts.length ? Math.min(...acts) - 20 : null;
  const m1 = pin != null ? pin - 60 : inQ ? (recent.length ? Math.min(...recent) - 20 : afterQ) : Math.min(Math.max(qEnd - 30, now - 90), first - 20);
  const m0 = pin == null && actFirst != null ? Math.min(m1, actFirst) : m1;
  /* R76: start on an hour whose label is shown (every second hour; every third on phones, schedule.css), so the first label sits just
   * after the row labels and never half under them (a hidden hour's column holds the tail of the label before it) */
  const every = matchMedia('(max-width:760px)').matches ? 180 : 120;
  const lw = lane.getBoundingClientRect().width, maxM = (w.scrollWidth - w.clientWidth) / lw * DAY_MIN;
  /* the widest block, in minutes of the lane: a block that starts less than this before the start would sit half under the labels */
  const span = Math.max(0, ...[...w.querySelectorAll('.cal-pill, .cal-free')].map(e => e.getBoundingClientRect().width)) / lw * DAY_MIN;
  /* the grid can't scroll past its end: then the shown hour just before that end, not a place between two labels */
  /* R85 (reviewers R84: a clipped "Fr…" chip at the right edge): when the start wanted is past the grid's end, scroll to the very end,
   * so the evening's blocks are all in view (stepping back to a shown hour would push up to 2 hours of them off the right) */
  if (pin == null && m0 >= maxM) { w.scrollLeft = w.scrollWidth - w.clientWidth; return; }
  let m = Math.max(0, Math.floor(Math.min(m0, maxM) / every) * every);
  while (m > 0 && items.some(x => x.min < m && x.min + span > m) && !(inQ && pin == null && !recent.length && actFirst == null && m <= qEnd)) m -= every;
  w.scrollLeft = Math.max(0, Math.round(lw * (m / DAY_MIN)));
}
/** Today's Move link: the post's block is focused and in view inside the grid (focus only; nothing is written). */
function showPinned(root) {
  const id = pinned?.id; if (!id) return;
  const f = () => { if (!root.isConnected) return; const w = root.querySelector('.cal-wrap'), p = root.querySelector(`[data-k="post-${CSS.escape(id)}"]`); if (!w || !p) return;
    const wr = w.getBoundingClientRect(), pr = p.getBoundingClientRect(), hd = root.querySelector('.cal-hrs')?.getBoundingClientRect().height || 0;
    if (pr.top < wr.top + hd || pr.bottom > wr.bottom) w.scrollTop += pr.top - wr.top - hd - 40;
    p.focus({ preventScroll: true }); };
  f(); requestAnimationFrame(f);
}
const findView = (id) => { for (const g of rowsNow?.brands || []) for (const r of g.rows) for (const v of r.posts) if (v.post.id === id) return { v, b: g.brand }; return null; };
/* focus at once (a held arrow key sends the next press straight away), and once more after the dialog that called it has closed */
function focusKey(root, k) { const f = () => root.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); f(); requestAnimationFrame(f); }

/** R77: a time with its day on his phone (schedule.phoneDay, the words his reminders use) next to it, as the block shows it
 *  (schedule.chipWords): "Today, 3:00 PM", "Tomorrow (Mon), 11:00 AM", "Wed, 11:00 AM" ("today, 3:00 PM" inside a sentence). The dialog of a post on another day says
 *  that day beside the time, not only in the reminder line. */
function dayTime(doc, b, iso, inLine = false) {
  const d = S.phoneDay(doc, iso), c = S.chipWords(doc, b, iso).phone;
  return `${inLine ? d : `${d.charAt(0).toUpperCase()}${d.slice(1)}`}, ${c}`;
}

/* ---------- changes (always store.ACTIONS) ---------- */
function moveTo(root, ctx, id, at) {
  const found = findView(id); if (!found) return;
  const r = ctx.store.ACTIONS.movePost(id, at);
  const doc = ctx.store.get(), p = (doc.posts || []).find(x => x.id === id);
  said.plan = ''; said.planBad = false;   /* one sentence at a time: the newest answer only */
  /* R76: said as the block shows it (schedule.chipWords): his phone's time first, the brand's after it when that differs */
  const c = S.chipWords(doc, found.b, p?.at || at);
  /* R77: a post moved out of quiet hours back across his midnight leaves the day on screen: say which day it is on now */
  const pd = p ? S.phoneDay(doc, p.at) : '', gone = !r && !!p && ymdIn(S.phoneTz(doc), Date.parse(p.at)) !== rowsNow?.ymd;
  said.moveBad = !!r; said.move = r || `Moved “${found.v.post.title}” to ${gone ? `${pd === 'today' ? 'today' : pd}, ` : ''}${c.phone} your time${c.brand ? ` (${c.brand})` : ''}.`;
  /* R87: a suggested time that approving still won't use at its new time says so (its block's own words) */
  if (!r && p?.state === 'pencil') { const v2 = S.postView(doc, p, Date.now()); if (v2.pencilMoved || v2.quiet) said.move += ` ${endStop(v2.words)}`; }
  /* R78: it left the day on screen: open the day it is on now (the address names the post, findDay finds its day), focused there,
   * so focus never falls to the page */
  if (gone && findDay(doc, id) != null) { carry = { move: said.move, moveBad: said.moveBad }; ctx.go(`#/calendar?post=${encodeURIComponent(id)}`); return; }
  paint(root, ctx); focusKey(root, `post-${id}`);
}
/** R78: a move that would stop a post that is due now (or missed) from going up now, because of the 2-hour gap or the day's number:
 *  each due post on the same account is asked schedule.latePost (the hand-off card's own check) with the post at its new time. The
 *  first such sentence, or ''. Nothing is written: the what-if copy of the posts is thrown away. */
function blocksDue(doc, id, at, now = Date.now()) {
  const p = (doc.posts || []).find(x => x.id === id); if (!p) return null;
  const what = { ...doc, posts: doc.posts.map(x => x.id === id ? { ...x, at: new Date(at).toISOString() } : x) };
  for (const d of S.dueNow(doc, now)) {
    if (d.post.id === id || d.post.accountId !== p.accountId || S.latePost(doc, d.post, now)?.problem) continue;
    const after = S.latePost(what, what.posts.find(x => x.id === d.post.id), now)?.problem;
    if (after) return { due: d, words: after };
  }
  return null;
}
/** Every move (Enter after the arrow keys, letting go of a drag, the dialog's Move button) comes here: when the new time would stop a
 *  post that is due now from going up, he is asked first (Keep it first: Escape keeps it). */
function tryMove(root, ctx, id, at, ask = false) {
  const found = findView(id); if (!found) return;
  const doc = ctx.store.get(), bad = S.moveProblem(doc, found.v.post, at, Date.now()), bl = bad ? null : blocksDue(doc, id, at);
  if (!bl && (!ask || bad)) { moveTo(root, ctx, id, at); return; }
  const was = found.v.chip.phone, c = S.chipWords(doc, found.b, at), to = c.phone, t = found.v.post.title;
  const keep = { label: `Keep it at ${was}`, run: () => { said.plan = ''; said.planBad = false; said.moveBad = false; said.move = `“${t}” stayed at ${was} your time.`; paint(root, ctx); focusKey(root, `post-${id}`); } };
  if (bl) {
    dialog({ title: `Move “${t}” to ${to}? “${bl.due.post.title}” is due now and could not go up then.`,
      body: html`<p class="small">If you move it, the steps for “${bl.due.post.title}” would say:</p><p class="small"><strong>${bl.words}</strong></p>`, actions: [keep, { label: 'Move it anyway', run: () => moveTo(root, ctx, id, at) }] });
    return;
  }
  /* R79: Enter after the arrow keys asks first (the brief: "Enter opens its dialog"), so one stray key never moves a post. Keep it is
   * first, so Escape keeps it. */
  const acc = B.accountLabel(doc, found.v.account), from = found.v.chip.brand ? `${was} your time (${found.v.chip.brand})` : `${was} your time`;
  /* R87 (reviewers R87: a suggested time that approving won't use, its day full, was moved within that day under "Nothing else
   * changes"): for a suggested time, what approving the video would do once it is at the new time (schedule.postView on a what-if copy,
   * thrown away), so the dialog never promises the move helps when it does not */
  const after = found.v.state === 'pencil' ? pencilAfter(doc, id, at) : '';
  dialog({ title: `Move “${t}” to ${dayTime(doc, found.b, at, true)} your time?`,
    body: html`<p class="small muted">${acc}</p><p class="small">From ${from} to ${to} your time${c.brand ? ` (${c.brand})` : ''}.${after ? '' : ' Nothing else changes.'}</p>${raw(after ? html`<p class="small"><strong>Approving the video would still not use it:</strong> ${after}</p>` : '')}`,
    actions: [keep, { label: after ? 'Move it anyway' : 'Move it', primary: !after, run: () => moveTo(root, ctx, id, at) }] });
}
/** R87: for a suggested time, the words of its block if it moved to `at`, when approving the video would still not use it there (the
 *  day full, the gap, his quiet hours), else ''. Reads schedule.postView on a copy; nothing is written. */
function pencilAfter(doc, id, at) {
  const what = { ...doc, posts: (doc.posts || []).map(x => x.id === id ? { ...x, at: new Date(at).toISOString() } : x) }, p = what.posts.find(x => x.id === id);
  const v = p ? S.postView(what, p, Date.now()) : null;
  /* R88: after "Approving the video would still not use it:" the reason starts the sentence part, without the block's own "Suggested, but" */
  return v && (v.pencilMoved || v.quiet) ? endStop(v.words).replace(/^Suggested, but ([^:.]+): approving/, '$1, so approving').replace(/^Suggested, but /, '') : '';
}

/* ---------- picking a time with the arrow keys (screen state only, until Enter) ---------- */
const sayMove = (root, words, bad) => { said.plan = ''; said.planBad = false; said.move = words; said.moveBad = bad; const s = root.querySelector('[data-k="said-move"]'); if (s) { s.textContent = words; s.classList.toggle('is-bad', bad); } const sp = root.querySelector('[data-k="said-plan"]'); if (sp) sp.textContent = ''; };
/** Draw a block at minute m of the day on screen (its saved time when m is its own), marked when the time is not allowed. */
function placePill(root, ctx, v, b, m, at, refused) {
  const pill = root.querySelector(`[data-k="post-${CSS.escape(v.post.id)}"]`), gap = root.querySelector(`[data-gap="${CSS.escape(v.post.id)}"]`); if (!pill) return;
  pill.style.left = pos(m); if (gap) gap.style.left = pos(m);
  pill.classList.toggle('is-pick', m !== v.min); pill.classList.toggle('is-refuse', refused);
  const c = S.chipWords(ctx.store.get(), b, at), pt = pill.querySelector('.cal-pt'), pb = pill.querySelector('.cal-pb');
  if (pt) pt.textContent = c.phone; if (pb) pb.textContent = c.brand;
  pill.dataset.min = String(m); fitEnd(pill);
  /* the picked block stays in view inside the grid (it scrolls sideways), never half under the row labels on wide screens */
  const w = root.querySelector('.cal-wrap'), lab = pill.closest('.cal-row')?.querySelector('.cal-lab'); if (!w) return;
  const wr = w.getBoundingClientRect(), pr = pill.getBoundingClientRect(), lr = lab?.getBoundingClientRect();
  const left = lr && lr.top < pr.bottom && lr.bottom > pr.top ? Math.max(wr.left, lr.right) : wr.left;
  if (pr.left < left + 8) w.scrollLeft -= left + 8 - pr.left; else if (pr.right > wr.right - 8) w.scrollLeft += pr.right - wr.right + 8;
}
/** One arrow press: the block shows the next 15-minute step of the day on screen, allowed or not. An allowed one says how to move it
 *  there; one that is not says movePost's own sentence (quiet hours, the gap, a passed time), so no blocked time is jumped over
 *  silently. Nothing is saved until Enter. The arrows stop at the ends of the day on screen. */
function pick(root, ctx, id, dir) {
  const found = findView(id); if (!found || !found.v.can.move) return;
  const { v, b } = found, t = v.post.title, cur = kb?.id === id ? kb.min : v.min, m = cur + dir * S.STEP_MIN;
  if (m < 0 || m > DAY_MIN - S.STEP_MIN) {
    sayMove(root, `The arrow keys move “${t}” only within the day on screen, and it is already at the ${dir < 0 ? 'start of that day (midnight' : 'end of that day (just before midnight'} on your phone). Press Enter for its other choices.`, true); return;
  }
  const dayStart = Date.parse(v.post.at) - v.min * 60e3, ok = v.moves.find(mv => mv.min === m), at = ok ? ok.at : new Date(dayStart + m * 60e3).toISOString();
  if (m === v.min) { kb = null; placePill(root, ctx, v, b, v.min, v.post.at, false); sayMove(root, `“${t}” is back at ${v.chip.phone} your time.`, false); return; }
  const why = ok ? '' : (S.moveProblem(ctx.store.get(), v.post, at, Date.now()) || 'That time is not allowed.');
  kb = { id, min: m, at, ok: !!ok };
  placePill(root, ctx, v, b, m, at, !ok);
  const c = S.chipWords(ctx.store.get(), b, at), when = `${c.phone} your time${c.brand ? ` (${c.brand})` : ''}`;
  /* R82: a time named in the refusal that is on another day can't be reached with the arrows: say how to get its Move to button */
  /* R83: and a post whose offered time is on another day (quiet-next, missed, over): name the time and the button that moves it there */
  const far = !ok && farOf(v), offerAt = v.offer && v.offer.kind !== 'quiet' && !v.fix?.at ? v.offer : null;
  const how = offerAt ? `To move it there, press Escape, then Enter, then “Move it to ${offerAt.words}”.` : v.fix?.at ? 'That time is not on the day on screen: press Escape, then Enter, and use Move to.' : 'No time on the day on screen is allowed: press Escape, then Enter for its choices.';
  sayMove(root, ok ? `${when}: press Enter to move “${t}” here, or Escape to leave it at ${v.chip.phone}.`
    : `Not at ${when}. ${why} ${far ? how : `Keep pressing the arrow keys, or Escape to leave it at ${v.chip.phone}.`}`, !ok);
}
/** Escape, or focus leaving the block: the block goes back to its saved time (nothing was saved). */
function unpick(root, ctx, say = true) {
  const k = kb; kb = null; if (!k) return;
  const found = findView(k.id); if (!found) return;
  placePill(root, ctx, found.v, found.b, found.v.min, found.v.post.at, false);
  if (say) sayMove(root, `“${found.v.post.title}” stayed at ${found.v.chip.phone} your time.`, false);
}
/** Enter on a picked time: an allowed one opens a dialog that asks first (Keep it first, Escape keeps it; Move it calls movePost once);
 *  one that is not allowed says why again and stays picked. */
function commitPick(root, ctx) {
  const k = kb; if (!k) return;
  if (!k.ok) { const found = findView(k.id); const why = found ? S.moveProblem(ctx.store.get(), found.v.post, k.at, Date.now()) : ''; sayMove(root, `${why || 'That time is not allowed.'} Use the arrow keys to pick another time, or Escape to leave it where it was.`, true); return; }
  kb = null; tryMove(root, ctx, k.id, k.at, true);
}
function skipDialog(root, ctx, v) {
  dialog({ title: `Skip “${v.post.title}” on ${v.label}? It is not moved to another account.`, body: '', actions: [
    { label: W.keep, run: () => focusKey(root, `post-${v.post.id}`) },
    { label: W.skipIt, primary: true, run: () => { const r = ctx.store.ACTIONS.skipPost(v.post.id); said.plan = ''; said.planBad = false; said.moveBad = !!r; said.move = r || `Skipped “${v.post.title}”. It was not moved to another account.`; paint(root, ctx); focusKey(root, `post-${v.post.id}`); } }
  ] });
}
function postDialog(root, ctx, id) {
  const found = findView(id); if (!found) return;
  const { v } = found, acc = B.accountLabel(ctx.store.get(), v.account), back = () => focusKey(root, `post-${id}`);
  const actions = [{ label: W.close, run: back }];
  if (v.can.post) actions.push({ label: v.clash ? 'See why' : W.open, primary: !v.clash && !(v.quiet && v.fix?.at), run: () => ctx.go(v.handoff) });
  /* R77: a post in his quiet hours gets one button to the allowed time its words name (schedule.quietFix), through movePost */
  if (v.quiet && v.fix?.at) actions.push({ label: `Move to ${dayTime(ctx.store.get(), found.b, v.fix.at, true)} your time`, primary: true, run: () => tryMove(root, ctx, id, v.fix.at) });
  /* R80: a missed post (or one over its day's number) gets the one time Tubeline offers it (schedule.rescueMoves), moved there by
   * store.ACTIONS.moveToOffered; the sentence under the grid says where from and where to */
  if (v.offer && v.offer.kind !== 'quiet') actions.push({ label: `Move it to ${v.offer.words}`, primary: true, run: () => {
    const d0 = ctx.store.get(), was = v.post.at, r = ctx.store.ACTIONS.moveToOffered(id), p = ctx.store.get().posts.find(x => x.id === id);
    said.plan = ''; said.planBad = false; said.moveBad = !!r; said.move = r || `Moved “${v.post.title}” from ${S.dateTimeWords(d0, found.b, was)} to ${S.dateTimeWords(d0, found.b, p.at)}.`;
    paint(root, ctx); focusKey(root, root.querySelector(`[data-k="post-${CSS.escape(id)}"]`) ? `post-${id}` : 'plan'); } });
  if (v.can.skip) actions.push({ label: W.skip, run: () => skipDialog(root, ctx, { ...v, label: acc }) });
  /* R76: the time as its block shows it (schedule.chipWords): his phone's time first, then the brand's when that differs */
  dialog({ title: v.post.title, body: html`<p class="small muted">${acc}</p><p><strong>${dayTime(ctx.store.get(), found.b, v.post.at)} your time</strong>${raw(v.chip.brand ? html`<span class="muted"> · ${v.chip.brand}</span>` : '')}</p><p class="small">${endStop(v.words)}</p>`, actions });
}
/** R87: a block's words in a dialog end with one full stop (the sentences come from schedule.postView). */
const endStop = (w) => { const t = String(w || '').trim(); return !t || /[.!?)”]$/.test(t) ? t : `${t}.`; };
/** R76: the preview names every account of each waiting video, not only the ones that get a time: an account planNextDays found no
 *  time for says Approve's own words ("No free time in the next 3 days"), a paused, personal-list or missing one says Approve's row
 *  words (brands.approveTargets; a personal handle is never shown), and a suggested time the press would change or drop is named
 *  with its old time ("This moves it from 11:00 AM, the time you picked, to 1:30 PM"), so pressing again never quietly undoes his move. */
function planItems(doc, plan, now = Date.now()) {
  const old = new Map((doc.posts || []).filter(p => p.state === 'pencil' && Date.parse(p.at) > now).map(p => [p.id, p]));
  /* R81 (reviewers R80: the preview gave only the brand's clock while the grid it fills shows his phone's): every time reads like the
   * rest of Wave 9 (schedule.dateTimeWords / timeWords): "Mon, Dec 14, 3:00 PM New York time (2:00 PM your time)" */
  const when = (at, b, other) => ymdIn(b.timeZone, Date.parse(at)) !== ymdIn(b.timeZone, Date.parse(other)) ? S.dateTimeWords(doc, b, at) : S.timeWords(doc, b, at);
  const was = (q, b, at) => q.byOwnerAt ? `${when(q.at, b, at)}, the time you picked,` : when(q.at, b, at);
  /* R85 (reviewers R85): an account Plan finds no time for says why from the workspace as it will be AFTER "Add these suggested times"
   * (its suggested times are replaced by plan.pencils), day by day (schedule.noFreeWhy), never Approve's advice about a suggested time
   * that Add deletes. Plan uses only an account's post times, so the words say "post time". */
  const after = { ...doc, posts: [...(doc.posts || []).filter(p => p.state !== 'pencil'), ...plan.pencils] };
  const noPostTime = (a) => { const w = S.noFreeWhy(after, a, now).replace(/\.$/, ''); return `No post time is free in the next 3 days.${w ? ` ${w}.` : ''}`; };
  const vids = new Map();
  for (const p of plan.pencils) { if (!vids.has(p.finishedId)) vids.set(p.finishedId, { id: p.finishedId, title: p.title, brandId: p.brandId }); }
  for (const f of doc.finished || []) if (f.state === 'waiting' && B.brandById(doc, f.brandId) && !vids.has(f.id)) vids.set(f.id, { id: f.id, title: f.title, brandId: f.brandId });
  return [...vids.values()].map(f => {
    const b = B.brandById(doc, f.brandId), fin = (doc.finished || []).find(x => x.id === f.id) || f;
    const rows = B.approveTargets(doc, fin, now).map(t => {
      const a = t.account, p = a && plan.pencils.find(x => x.finishedId === f.id && x.accountId === a.id);
      const q = a && [...old.values()].find(x => x.finishedId === f.id && x.accountId === a.id);
      if (p) {
        const ch = q && Date.parse(q.at) !== Date.parse(p.at) ? html` <span class="cal-pv-ch">This moves it from ${was(q, b, p.at)} to ${when(p.at, b, q.at)}.</span>` : '';
        return html`<li>${B.accountLabel(doc, a)}: ${S.dateTimeWords(doc, b, p.at)}${raw(ch)}</li>`;
      }
      const why = t.state === 'full' || t.state === 'ready' ? noPostTime(a) : `${t.words.replace(/\.$/, '')}.`;   /* R83: Approve's own words for a paused, personal or missing account */
      /* R85: his own pick is taken away because Plan uses only post times: say so */
      const gone = q ? html` <span class="cal-pv-ch">Its suggested time ${was(q, b, q.at)} is taken away${q.byOwnerAt ? ', because Plan the next 3 days uses only the account’s post times' : ''}.</span>` : '';
      return html`<li class="cal-pv-no">${t.label}: ${why}${raw(gone)}</li>`;
    }).join('');
    return html`<li><strong>${f.title}</strong><ul class="cal-pv-l">${raw(rows)}</ul></li>`;
  }).join('');
}
function planDialog(root, ctx) {
  const doc = ctx.store.get(), plan = S.planNextDays(doc, Date.now());
  said.move = ''; said.moveBad = false;
  if (plan.refuse) { const r = ctx.store.ACTIONS.planNextDays(); said.planBad = true; said.plan = r || plan.refuse; paint(root, ctx); focusKey(root, 'plan'); return; }
  dialog({ title: W.planAsk, body: html`<p class="small">${plan.words}</p><ul class="cal-pv">${raw(planItems(doc, plan))}</ul>`, actions: [
    { label: 'Cancel', run: () => focusKey(root, 'plan') },
    { label: W.planAdd, primary: true, run: () => {
      const words = S.planNextDays(ctx.store.get(), Date.now()).words, r = ctx.store.ACTIONS.planNextDays();
      said.planBad = !!r; said.plan = r || words; paint(root, ctx); focusKey(root, 'plan'); } }
  ] });
}

/* ---------- dragging along the row (pointer) ---------- */
/* The pill follows the pointer where he grabbed it (not its left edge), in 15-minute steps of his day. A time that is not allowed is
 * shown as refused while he drags, and letting go there asks movePost anyway, so the refusal is the action's own sentence
 * (quiet hours, the gap, a passed time): the same answer the arrow keys give. Nothing snaps silently to another time. */
function laneMin(lane, x) { const r = lane.getBoundingClientRect(); return (x - r.left) / r.width * DAY_MIN; }
function onDown(root, ctx, e) {
  const pill = e.target.closest?.('.cal-pill.can-move'); if (!pill || e.button) return;
  if (kb) unpick(root, ctx, false);   /* a picked time not moved to goes back before a drag starts */
  const found = findView(pill.dataset.post); if (!found) return;
  const lane = pill.closest('.cal-lane'), v = found.v;
  drag = { id: pill.dataset.post, pill, gap: lane.querySelector(`[data-gap="${CSS.escape(pill.dataset.post)}"]`), lane, row: pill.closest('.cal-row') || lane, x0: e.clientX, y0: e.clientY, moved: false,
    moves: v.moves, grab: laneMin(lane, e.clientX) - v.min, dayStart: Date.parse(v.post.at) - v.min * 60e3, min: v.min, brand: found.b, target: null, pid: e.pointerId };
  try { pill.setPointerCapture(e.pointerId); } catch { /* fine without */ }
}
function onMove(root, ctx, e) {
  if (!drag || e.pointerId !== drag.pid) return;
  if (!drag.moved && Math.abs(e.clientX - drag.x0) < 5 && Math.abs(e.clientY - drag.y0) < 5) return;
  drag.moved = true; drag.pill.classList.add('is-drag');
  aim(ctx, e.clientX, e.clientY);
  e.preventDefault();
}
/** Is pointer y off the post's own row (another account's row, the hour axis, outside the grid)? A post never changes account. */
function offRow(y) { const r = drag.row.getBoundingClientRect(); return y < r.top - 4 || y > r.bottom + 4; }
/** Where the pill is for pointer x: the 15-minute step under the point he grabbed, an allowed time or not (shown as refused).
 *  R76: off its own row the pill stays at its time, marked refused: letting go there changes nothing and says why. */
function aim(ctx, x, y) {
  if (y != null && offRow(y)) {
    if (!drag.target?.off) {
      const at = new Date(drag.dayStart + drag.min * 60e3).toISOString();
      drag.target = { off: true, at };
      drag.pill.style.left = pos(drag.min); if (drag.gap) drag.gap.style.left = pos(drag.min);
      drag.pill.classList.add('is-refuse');
      const c = S.chipWords(ctx.store.get(), drag.brand, at), pt = drag.pill.querySelector('.cal-pt'), pb = drag.pill.querySelector('.cal-pb');
      if (pt) pt.textContent = c.phone; if (pb) pb.textContent = c.brand;
    }
    return;
  }
  const raw0 = laneMin(drag.lane, x) - drag.grab;
  const m = Math.max(0, Math.min(DAY_MIN - S.STEP_MIN, Math.round(raw0 / S.STEP_MIN) * S.STEP_MIN));
  const ok = drag.moves.find(mv => mv.min === m);
  const at = ok ? ok.at : new Date(drag.dayStart + m * 60e3).toISOString();
  if (drag.target?.at !== at || drag.target?.off) {
    drag.target = { at, min: m, ok: !!ok };
    drag.pill.style.left = pos(m); if (drag.gap) drag.gap.style.left = pos(m);
    drag.pill.classList.toggle('is-refuse', !ok && m !== drag.min);
    const c = S.chipWords(ctx.store.get(), drag.brand, at), pt = drag.pill.querySelector('.cal-pt'), pb = drag.pill.querySelector('.cal-pb');
    if (pt) pt.textContent = c.phone; if (pb) pb.textContent = c.brand;
  }
}
function onUp(root, ctx, e) {
  if (!drag || e.pointerId !== drag.pid) return;
  if (drag.moved) aim(ctx, e.clientX, e.clientY);   /* the point where he let go decides, not the last move the browser reported */
  const d = drag; drag = null; d.pill.classList.remove('is-drag', 'is-refuse');
  if (!d.moved) return;
  /* the click a drag's release sends comes in this same task; a keyboard Enter later must still open the dialog */
  suppressClick = d.id; setTimeout(() => { if (suppressClick === d.id) suppressClick = ''; }, 0);
  const found = findView(d.id);
  if (d.target?.off && found) {
    said.plan = ''; said.planBad = false; said.moveBad = true;
    said.move = `A post moves only along its own row, to another time on the same account. “${found.v.post.title}” stayed at ${found.v.chip.phone} your time.`;
    paint(root, ctx); focusKey(root, `post-${d.id}`); return;
  }
  if (d.target && !d.target.off && found && Date.parse(d.target.at) !== Date.parse(found.v.post.at)) tryMove(root, ctx, d.id, d.target.at);
  else paint(root, ctx);
}

export default {
  title: 'Calendar',
  render(el, ctx) {
    said.move = carry?.move || ''; said.moveBad = !!carry?.moveBad; said.plan = ''; said.planBad = false; drag = null; kb = null; carry = null;
    const css = ensureStyles();
    const root = document.createElement('div'); root.className = 'cal-root'; el.append(root);
    const pid = ctx.query?.post || '';
    pinned = pid ? { id: pid, offset: findDay(ctx.store.get(), pid) } : null;
    paint(root, ctx);
    if (pinned && findView(pid)) showPinned(root);
    css?.addEventListener('load', () => { const w = root.querySelector('.cal-wrap'); if (w && !w.scrollLeft) scrollToWork(w); }, { once: true });
    root.addEventListener('click', (e) => {
      const pill = e.target.closest?.('.cal-pill');
      if (pill) { if (suppressClick === pill.dataset.post) { suppressClick = ''; return; } postDialog(root, ctx, pill.dataset.post); return; }
      const t = e.target.closest?.('[data-act]'); if (t?.dataset.act === 'plan') planDialog(root, ctx);
    });
    root.addEventListener('keydown', (e) => {
      const pill = e.target.closest?.('.cal-pill.can-move'); if (!pill) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); pick(root, ctx, pill.dataset.post, e.key === 'ArrowRight' ? 1 : -1); return; }
      /* a picked time: Enter (or Space) moves it there instead of opening the dialog; Escape puts it back */
      if (kb?.id === pill.dataset.post && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); commitPick(root, ctx); return; }
      if (kb?.id === pill.dataset.post && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); unpick(root, ctx); }
    });
    /* focus leaving a block with a picked time (Tab, a click elsewhere): the block goes back; nothing was saved */
    root.addEventListener('focusout', (e) => { if (kb && e.target.closest?.('.cal-pill')?.dataset.post === kb.id) unpick(root, ctx); });
    root.addEventListener('pointerdown', (e) => onDown(root, ctx, e));
    root.addEventListener('pointermove', (e) => onMove(root, ctx, e));
    root.addEventListener('pointerup', (e) => onUp(root, ctx, e));
    root.addEventListener('pointercancel', () => { if (drag) { drag = null; paint(root, ctx); } });
    /* due and missed are worked out from the time: the grid is drawn again each minute (drawing only, nothing is written) */
    this._t = setInterval(() => { if (!drag && !kb && !document.querySelector('dialog[open]')) { const k = document.activeElement?.closest?.('[data-k]')?.dataset.k; paint(root, ctx); if (k) root.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); } }, 60e3);
    this._root = root; this._ctx = ctx;
  },
  update(el, ctx, why) {
    const root = el.querySelector('.cal-root'); if (!root || drag || why === 'ui' || why === 'status' || why === 'audit') return;
    const k = document.activeElement?.closest?.('[data-k]')?.dataset.k || '';
    paint(root, ctx);
    if (k) root.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  },
  destroy() { clearInterval(this._t); drag = null; kb = null; pinned = null; this._root = null; }
};

/* The Calendar, Today and hand-off rules live in css/schedule.css, linked by index.html; this only adds it if a page lacks it. */
function ensureStyles() {
  if (document.querySelector('link[href$="css/schedule.css"]')) return null;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/schedule.css'; document.head.append(l); return l;
}

/** R80 (reviewers R79 item 14): the Calendar's pure helpers. Positions stay on the grid, a long handle keeps its end, the day words are
 *  schedule.phoneDay's, the plan preview names every waiting video, and a move that would stop a due post is caught. */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const C = await import('../contracts.js'), F = await import('../fixtures.js'), d = C.migrate(F.demoWorkspace()), now = Date.now();
    ok(pos(-30) === '0.000%' && pos(720) === '50.000%' && pos(5000) === '100.000%', 'pos: minutes of the day to a place on the lane, never off it');
    const h = '@a.very.long.handle.for.testing.ex'; ok(midCut(h).length === 24 && midCut(h).endsWith('testing.ex') && midCut('@short') === '@short', 'midCut: cut in the middle, the handle’s end kept');
    const ug = B.brandBySlug(d, 'untold-games'), t = new Date(now + 864e5).toISOString();
    ok(/^Tomorrow \(\w{3}\), /.test(dayTime(d, ug, t)) && /^tomorrow \(\w{3}\), /.test(dayTime(d, ug, t, true)) && dayTime(d, ug, t).endsWith(S.chipWords(d, ug, t).phone), 'dayTime: schedule.phoneDay’s day, then the block’s own time');
    { const plan = S.planNextDays(d, now), li = planItems(d, plan, now), waiting = (d.finished || []).filter(f => f.state === 'waiting' && B.brandById(d, f.brandId));
      ok(waiting.every(f => li.includes(esc(f.title))) && !/your\.personal/.test(li), `planItems: every waiting video is named (${waiting.length}), no personal handle`); }
    { /* R81: each suggested time reads like the grid: the brand's date and time, and his phone's time when the clocks differ */
      const dc = { ...d, schedule: { ...d.schedule, phoneTz: 'America/Chicago' } }, plan = S.planNextDays(dc, now), li = planItems(dc, plan, now);
      const other = plan.pencils.find(p => B.brandById(dc, p.brandId)?.timeZone !== 'America/Chicago');
      ok(!other || li.includes(esc(S.dateTimeWords(dc, B.brandById(dc, other.brandId), other.at))) && /your time\)/.test(li), `planItems (R81): a brand in another time zone also says his phone’s time (${other ? S.dateTimeWords(dc, B.brandById(dc, other.brandId), other.at) : 'none'})`); }
    { const cal = S.calendarRows(d, 1, now), rows = cal.brands.flatMap(g => g.rows);
      ok(rows.every(r => !/\b\d+ here\b|of \d+, \d+ here/.test(r.words)) && rows.filter(r => !r.blocked).every(r => /(posts?|of \d+)( \([^)]*\))? on this day(, \d+ suggested times? in your quiet hours)?$|: /.test(r.words) || r.words === 'Paused'), `calendarRows (R80): plain row words (${rows[0]?.words})`);
      const html0 = pageHtml(d, cal); ok(html0.includes(esc(cal.tzWords)) && html0.includes(W.plan) && !/download/i.test(html0) && (html0.match(/class="cal-seg-o"/g) || []).length === 4, 'pageHtml: 4 day tabs, the clock words, Plan the next 3 days, nothing to download'); }
    { const p = d.posts.find(x => x.state === 'planned' && Date.parse(x.at) > now + 3 * 36e5); if (p) ok(blocksDue(d, p.id, p.at, now) === null, 'blocksDue: leaving a post where it is never blocks a due post'); }
  } catch (e) { fail.push('calendar self check stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
