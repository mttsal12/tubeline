/* Today (Wave 9, #/today): what needs him, and the day brand by brand. docs/WAVE9-BRIEF.md B2 decides every word; the layout is
 * designs/accounts/index.html's Today, built in the workspace's own white and red Bento Glass look (css/schedule.css, Today section).
 *
 * Every fact comes from one function in ../schedule.js (todayGroups, todayDay, reminderSample, postView, quietHours, todayState,
 * macCopyOffers) or ../brands.js; this file only lays them out. Rendering never writes data. The only changes are his own presses,
 * through store.ACTIONS (skipPost, forgetMacCopy), and a refusal is shown in the action's own words.
 * Nothing posts, uploads, connects or downloads here: "Post now" opens the phone hand-off card (#/handoff/<postId>).
 */
import { esc, dialog } from '../ui.js';
import { brandTile, pfTag, paintShell } from '../shell.js';
import * as B from '../brands.js';
import * as S from '../schedule.js';

const HAND_SENTENCE = 'Today you post each one by hand when it is due. Once YouTube, TikTok or Instagram approves Tubeline, your approved videos can post there by themselves (your brand accounts only, never your personal ones).';
const ONE_AT_A_TIME = 'You approve one video at a time. There is no “approve everything” button.';
const hexOk = (c) => /^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : '#4A4A52';

/* ---------- left: Needs you ---------- */
function needsHtml(doc, now) {
  const tg = S.todayGroups(doc, now);
  /* Needs you is grouped by kind, not by brand, so each item names its brand above its words (with 5+ brands a tile alone, or "The
   * TikTok account", can't say which brand it means). Screen readers hear "Untold Games: ...". */
  const said = (i) => `${i.brand ? `<span class="td-ni-b">${esc(i.brand.name)}<span class="sr-only">: </span></span>` : ''}${esc(i.text)}`;
  /* a post item's button says the item's own `button` words when needsYou gives them (e.g. a post in his quiet hours), else "Open the steps" */
  /* R77: a post that can't go up now (needsYou's `blocked`: today's number or the 2-hour gap, the same nowClash as its hand-off card)
   * never gets a primary "Open the steps": its words say why, "See why" opens the card's explanation, and "Skip" does what the words
   * advise right here (the same Skip dialog as the brand rows, Keep it first) */
  const postBtns = (i) => {
    /* R85 (reviewers R85: each button's name repeated the whole item, 60 to 80 words): the post and its account only, “Walking breaks at
     * your desk” on Instagram @home.fit.basics.ex; the item's words are read just before the buttons */
    const p = (doc.posts || []).find(x => x.id === i.id), pa = p && B.accountById(doc, p.accountId);
    const name = p ? `“${esc(p.title)}” on ${esc(pa ? B.accountLabel(doc, pa) : 'its account')}` : `${esc(i.short || i.text)}${i.brand ? ` (${esc(i.brand.name)})` : ''}`;
    /* R80 (owner, 13 Dec 2026): a missed post, a post over its day's number and a post in his quiet hours get the one time Tubeline
     * offers it (schedule.rescueMoves) as the main action, Move it, and Skip as the other choice; Move says what it did */
    if (i.move) return moveBtns(i.id, i.move, name, 'ny');
    if (i.blocked === 'missed' || i.blocked === 'quiet') return `<span class="td-ni-btns"><button class="btn btn-sm btn-ghost" type="button" data-act="skip" data-id="${esc(i.id)}" data-k="nyskip-${esc(i.id)}" aria-label="Skip ${name}">Skip</button></span>`;
    if (!i.blocked) return `<a class="btn btn-sm btn-primary" href="${esc(i.link)}" data-k="ny-${esc(i.id)}" aria-label="${esc(i.button || 'Open the steps')}: ${name}">${esc(i.button || 'Open the steps')}</a>`;
    return `<span class="td-ni-btns"><a class="btn btn-sm btn-ghost" href="${esc(i.link)}" data-k="ny-${esc(i.id)}" aria-label="${esc(i.button || 'See why')}: ${name}">${esc(i.button || 'See why')}</a><button class="btn btn-sm btn-ghost" type="button" data-act="skip" data-id="${esc(i.id)}" data-k="nyskip-${esc(i.id)}" aria-label="Skip ${name}">Skip</button></span>`;
  };
  /* R78: an item is laid out as a post by its own kind (needsYou's `kind: 'post'`), not by the group it is filed in, so a post that
   * brands.needGroup files under another heading (e.g. one its hand-off card refuses now) keeps its See why and Skip buttons */
  const items = (g) => g.items.map(i => i.kind === 'post'
    ? `<li class="td-ni td-ni-post${i.blocked ? ' td-ni-blocked' : ''}">${i.brand ? brandTile(i.brand, 'xs') : ''}<span class="td-ni-t">${said(i)}</span>${postBtns(i)}</li>`
    : `<li class="td-ni">${i.brand ? brandTile(i.brand, 'xs') : '<span class="td-ni-dot" aria-hidden="true"></span>'}<a class="td-ni-t" href="${esc(i.link)}" data-k="ny-${esc(i.id)}">${said(i)}</a></li>`).join('');
  return `<section class="br-cell td-rv" data-rv="t-needs" aria-labelledby="td-needs-h"><h2 class="br-h3" id="td-needs-h" tabindex="-1" data-k="needs-h">Needs you (${tg.count})</h2>
    ${tg.count ? `<p class="xs muted">${esc(tg.words)}.</p>${tg.groups.map(g => `<div class="td-group td-g-${esc(g.key)}"><h3 class="td-gh">${esc(g.title)} <span class="td-gn num">${g.items.length}</span></h3><ul class="td-nlist">${items(g)}</ul></div>`).join('')}`
      : '<p class="small muted">Nothing needs you right now.</p>'}
    <p class="xs muted td-foot">${esc(ONE_AT_A_TIME)}</p></section>`;
}
/** R80: Move it (primary: to the time Tubeline offers, store.ACTIONS.moveToOffered) and Skip. The visible label is short; its name says
 *  where to. k: 'ny' (Needs you) or '' (a post's row). */
export function moveBtns(id, move, name, k = '') {
  const i = esc(id), pre = k ? `${k}` : '';
  return `<span class="td-ni-btns"><button class="btn btn-sm btn-primary" type="button" data-act="move" data-id="${i}" data-k="${pre}move-${i}" aria-label="Move ${name} to ${esc(move.words)}">Move it</button><button class="btn btn-sm btn-ghost" type="button" data-act="skip" data-id="${i}" data-k="${pre}skip-${i}" aria-label="Skip ${name}">Skip</button></span>`;
}
function macHtml(doc, now) {
  const st = S.todayState(doc, now), offers = st.macDemo ? [] : S.macCopyOffers(doc);
  return `<section class="br-cell td-rv" data-rv="t-mac" aria-labelledby="td-mac-h"><h2 class="br-h3" id="td-mac-h" tabindex="-1" data-k="mac-h">Files you can delete from this Mac</h2>
    ${st.macDemo ? `<p class="small muted">${esc(st.macDemo)}</p>`
      : offers.length ? `<ul class="td-mac">${offers.map(o => `<li><p class="small">${esc(o.words)}</p><p class="xs muted">${esc(o.how)}</p><p><button class="btn btn-sm" type="button" data-act="mac" data-id="${esc(o.finished.id)}" data-k="mac-${esc(o.finished.id)}">${esc(o.button)}</button>${o.state === 'auto' ? ` <button class="btn btn-sm btn-quiet" type="button" data-act="mac-own" data-id="${esc(o.finished.id)}">I deleted it</button>` : ''}</p></li>`).join('')}</ul>`
        : '<p class="small muted">None right now. A video’s file can go once it is posted on all its accounts.</p>'}
    <p class="small td-said" role="status" data-k="said-mac">${UI.said.mac ? esc(UI.said.mac) : ''}</p></section>`;
}

/* ---------- right: the day, brand by brand ---------- */
/** R77: Today's header is HIS phone's day, but each brand's list is the brand's own calendar day (todayDay). When the two dates differ
 *  (his phone is past midnight and the brand's clock is not, or the other way round) the brand's line says both, so the page never
 *  seems to show two different "todays". '' when they are the same date. */
function phoneDayNote(doc, b, now) {
  const iso = new Date(now).toISOString(), ptz = S.phoneTz(doc);
  const bd = B.dayWords(iso, b.timeZone), pd = B.dayWords(iso, ptz);
  return bd === pd ? '' : `your phone: ${pd}`;
}
/** R77: when the sample's post is not on today's list below (it is on the brand's next day, or a later one), the label says where
 *  it is, in the brand's own day and time, so the sample never points at a post he can't find. */
function sampleWhere(doc, r, days, now) {
  if (!r.link) return '';
  if (days.some(d => d.rows.some(v => v.handoff === r.link))) return '';
  if (S.laterOnPhone(doc, now).some(v => v.handoff === r.link)) return 'That post is under “Later today on your phone” below.';   /* R85 */
  const p = (doc.posts || []).find(x => `#/handoff/${x.id}` === r.link), v = p && S.postView(doc, p, now);
  if (!v?.brand) return '';
  return `That post is at ${B.clockWords(p.at, v.brand.timeZone)} ${B.tzWords(v.brand.timeZone)} on ${B.dayWords(p.at, v.brand.timeZone)} for ${v.brand.name}, so it is not in today’s list below.`;
}
function sampleHtml(doc, now, days = S.todayDay(doc, now)) {
  const r = S.reminderSample(doc, now), where = sampleWhere(doc, r, days, now);
  const inner = `<span class="td-notif-ic" aria-hidden="true">T</span><span class="td-notif-tx"><span class="xs td-notif-app">${esc(r.app)}</span><b class="small">${esc(r.title)}</b><span class="small">${esc(r.body)}</span></span>`;
  return `<div class="td-sample">${r.link ? `<a class="td-notif" href="${esc(r.link)}" data-k="sample">${inner}</a>` : `<div class="td-notif">${inner}</div>`}<p class="xs muted">${esc(r.label)}</p>${where ? `<p class="xs muted td-sample-where">${esc(where)}</p>` : ''}</div>`;
}
/** A post row's state: the words (under the title) and the buttons (on the right). */
function stateParts(v) {
  const id = esc(v.post.id), t = esc(v.post.title), lbl = esc(v.label);
  const postBtn = `<a class="btn btn-sm btn-primary" href="${esc(v.handoff)}" data-k="post-${id}" aria-label="Post now: ${t} on ${lbl}">Post now</a>`;
  /* R80: a missed post, an over post and a quiet-hours post: Move it to the time Tubeline offers (postView.offer), or Skip */
  if (v.offer) return { words: `<span class="xs br-amber">${esc(v.words)}</span>`, btns: moveBtns(v.post.id, v.offer, `“${t}” on ${lbl}`).replace(/^<span class="td-ni-btns">|<\/span>$/g, '') };
  if (v.state === 'missed') return { words: `<span class="xs br-amber">${esc(v.words)}</span>`, btns: `<button class="btn btn-sm btn-ghost" type="button" data-act="skip" data-id="${id}" data-k="skip-${id}" aria-label="Skip ${t} on ${lbl}">Skip</button>` };
  /* R77: posting it now would break today's number or the gap (postView.clash, the hand-off card's own check): no "Post now" */
  if (v.clash) return { words: `<span class="xs br-amber">${esc(v.words)}</span>`, btns: `<a class="btn btn-sm btn-ghost" href="${esc(v.handoff)}" data-k="post-${id}" aria-label="See why: ${t} on ${lbl}">See why</a><button class="btn btn-sm btn-ghost" type="button" data-act="skip" data-id="${id}" data-k="skip-${id}" aria-label="Skip ${t} on ${lbl}">Skip</button>` };
  if (v.state === 'due') return { words: '', btns: postBtn };
  /* R77: a suggested time in his quiet hours says so (postView's words), still linking to the video's approval */
  /* R86: a suggested time approving would not use (postView.pencilMoved: its day is now full, the gap) says what approving does instead */
  if (v.state === 'pencil') { const say = v.quiet || v.pencilMoved; return { words: `<a class="xs${say ? ' br-amber' : ''}" href="#/approve/${esc(v.post.finishedId)}" data-k="pencil-${id}">${say ? esc(v.words) : 'Suggested: approve the video first'}</a>`, btns: '' }; }
  /* R79: "Move" only when there is a time to move it to (postView.fix.at, quietFix's answer: the same one the Calendar dialog's
   * "Move to … your time" button reads); when its day is full the words say "skip it" and only Skip is offered */
  if (v.quiet) return { words: `<span class="xs br-amber">${esc(v.words)}</span>`, btns: `${v.fix?.at && v.can.move ? `<a class="btn btn-sm btn-ghost" href="${esc(v.calendar)}" data-k="move-${id}" aria-label="Move ${t} on ${lbl} in the Calendar">Move</a>` : ''}<button class="btn btn-sm btn-ghost" type="button" data-act="skip" data-id="${id}" data-k="skip-${id}" aria-label="Skip ${t} on ${lbl}">Skip</button>` };
  const cls = v.tone === 'ok' ? 'td-st-ok' : v.tone === 'warn' ? 'br-amber' : 'muted';
  return { words: `<span class="xs ${cls}">${v.tone === 'ok' ? '<i class="td-tick" aria-hidden="true"></i>' : ''}${esc(v.words)}</span>`, btns: '' };
}
/** R85 (reviewers R84): the posts of HIS phone's today whose brand's date is another day (a post moved to "today, 7:30 PM your time" on
 *  the brand's Monday while the brand's clock is still on Sunday): listed here with his phone's time, each one linked to the Calendar. */
function laterHtml(doc, now) {
  const list = S.laterOnPhone(doc, now); if (!list.length) return '';
  const ptz = S.phoneTz(doc);
  return `<div class="td-brand td-later" data-k="later"><p class="td-bh"><b class="td-bn">Later today on your phone</b><span class="xs muted">${esc(B.tzWords(ptz))} · these are on their brand’s next day, so they are not in the lists above</span></p>
    <ul class="td-rows">${list.map(v => `<li class="td-row td-s-${esc(v.state)}" data-k="later-${esc(v.post.id)}" tabindex="-1">
      <span class="td-time num">${esc(B.clockWords(v.post.at, ptz))}</span>
      <span class="td-main"><span class="td-acct">${pfTag(v.platform)}<span class="xs td-lbl">${esc(v.brand.name)} · ${esc(v.label)}</span></span><span class="small td-title">${esc(v.post.title)}</span><span class="xs muted">${esc(`${B.dayWords(v.post.at, v.brand.timeZone)}, ${B.clockWords(v.post.at, v.brand.timeZone)} ${B.tzWords(v.brand.timeZone)}`)}</span>${stateParts(v).words}</span>
      <span class="td-btns">${stateParts(v).btns || ''}<a class="btn btn-sm btn-ghost" href="${esc(v.calendar)}" data-k="later-cal-${esc(v.post.id)}" aria-label="See ${esc(v.post.title)} on the Calendar">Calendar</a></span></li>`).join('')}</ul></div>`;
}
function dayHtml(doc, now) {
  const st = S.todayState(doc, now), days = S.todayDay(doc, now);
  const brands = days.map(d => `<div class="td-brand" style="--bc:${esc(hexOk(d.brand.logo?.colour))}">
      <p class="td-bh">${brandTile(d.brand, 'sm')}<a class="td-bn" href="#/b/${esc(d.brand.slug)}">${esc(d.brand.name)}</a><span class="xs muted">${esc(d.zone)} · ${esc(d.day)}${phoneDayNote(doc, d.brand, now) ? `<span class="td-bday"> (${esc(phoneDayNote(doc, d.brand, now))})</span>` : ''}</span></p>
      ${d.rows.length ? `<ul class="td-rows">${d.rows.map(v => `<li class="td-row td-s-${esc(v.state)}" data-k="row-${esc(v.post.id)}" tabindex="-1">
          <span class="td-time num">${esc(B.clockWords(v.post.at, d.brand.timeZone))}</span>
          <span class="td-main"><span class="td-acct">${pfTag(v.platform)}<span class="xs td-lbl">${esc(v.label)}</span></span><span class="small td-title">${esc(v.post.title)}</span>${stateParts(v).words}</span>
          ${stateParts(v).btns ? `<span class="td-btns">${stateParts(v).btns}</span>` : ''}</li>`).join('')}</ul>` : `<p class="small muted">${esc(d.empty)}</p>`}
      ${d.notes.length ? `<ul class="td-notes">${d.notes.map(n => `<li class="xs muted">${esc(n)}</li>`).join('')}</ul>` : ''}</div>`).join('');
  return `<section class="br-cell td-rv" data-rv="t-day" aria-labelledby="td-day-h"><h2 class="br-h3" id="td-day-h">The day, brand by brand</h2>
    ${sampleHtml(doc, now, days)}
    ${st.quietWords ? `<p class="td-note td-quiet small">${esc(st.quietWords)}</p>` : ''}
    ${st.words ? `<p class="td-note small${st.kind === 'done' ? ' td-done' : ''}">${esc(st.words)}</p>` : ''}
    ${days.length ? brands : '<p class="small muted">No brands yet. <a href="#/brands">Add a brand</a> to plan its posts.</p>'}
    ${laterHtml(doc, now)}
    <p class="small td-said" role="status" data-k="said-skip">${UI.said.skip ? esc(UI.said.skip) : ''}</p></section>`;
}

/* ---------- the page ---------- */
function pageHtml(doc, now) {
  const q = S.quietHours(doc);
  /* R79: on a phone the header is the title and the date only, so Needs you starts near the top; the quiet-hours sentence and the
   * hand-posting sentence (the same words) then sit under the day, in .td-hand-foot. Only one of the two copies is ever displayed
   * (display:none hides the other from screen readers too). */
  const day = esc(B.dayWords(new Date(now).toISOString(), S.phoneTz(doc)));
  return `<header class="page-head td-head"><div><h1>Today</h1>
      <p class="muted"><span class="td-date">${day}</span><span class="td-head-more"> · ${esc(q.words)}</span></p>
      <p class="small muted td-head-more">${esc(HAND_SENTENCE)}</p></div></header>
    <div class="br-bento td-bento">
      <div class="td-col">${needsHtml(doc, now)}${macHtml(doc, now)}</div>
      <div class="td-col">${dayHtml(doc, now)}</div>
    </div>
    <div class="td-hand-foot"><p class="small muted">${esc(q.words)}</p><p class="small muted">${esc(HAND_SENTENCE)}</p></div>`;
}

/** The Skip dialog (B2; the hand-off card uses the same one). Keep it comes first, so Escape keeps the post. done(why) gets the
 *  action's sentence ('' = skipped), or null when he kept it. */
export function skipDialog(ctx, postId, done) {
  const doc = ctx.store.get(), p = (doc.posts || []).find(x => x.id === postId), v = p && S.postView(doc, p, Date.now());
  const label = v?.account ? B.accountLabel(doc, v.account) : 'its account';
  dialog({ title: `Skip “${p?.title || 'this post'}” on ${label}?`, body: '<p>It is not moved to another account.</p>',
    actions: [{ label: 'Keep it', run: () => done?.(null) }, { label: 'Skip it', primary: true, run: () => done?.(ctx.store.ACTIONS.skipPost(postId)) }] });
}
function macDialog(ctx, finishedId, done) {
  const m = S.macCopyState(ctx.store.get(), finishedId);
  dialog({ title: `Did you delete ${m.file || 'its file'} from this Mac?`, body: `<p>${esc(m.state === 'auto' ? 'Press Yes only if the file is no longer in that folder because you deleted or moved it yourself. It is recorded as yours.' : m.how || '')}</p>`,
    actions: [{ label: 'Not yet', run: () => done?.(null) }, { label: 'Yes, I deleted it', primary: true, run: () => done?.(ctx.store.ACTIONS.forgetMacCopy(finishedId)) }] });
}

const UI = { revealed: new Set(), said: {} };
/** When Today next needs a repaint: the next moment a post's state changes on its own (a planned post's minute comes, so it is due;
 *  DUE_FOR_MIN later it is missed; a suggestion's minute passes), or the next whole minute at most (clock words, quiet hours, the
 *  day turning over). Only timing: what a post's state IS stays brands.postState's. ms, 1 s to 60 s. */
function msToNextChange(doc, now) {
  let next = now + 60e3 - (now % 60e3);
  for (const p of doc?.posts || []) {
    if (p.state !== 'planned' && p.state !== 'pencil') continue;
    const t = Date.parse(p.at); if (Number.isNaN(t)) continue;
    for (const at of [t + 1, t + B.DUE_FOR_MIN * 60e3 + 1]) if (at > now && at < next) next = at;
  }
  return Math.max(1000, Math.min(60e3, next - now + 250));
}
function paint(root, ctx) {
  const doc = ctx.store.get(), now = Date.now();
  root.innerHTML = pageHtml(doc, now);
  for (const s of root.querySelectorAll('.td-rv')) if (UI.revealed.has(s.dataset.rv)) s.classList.add('is-in');
  reveal(root);
}
/** each cell fades in once, the first time it is seen; a repaint never hides it again; none under reduced motion */
function reveal(root) {
  root._io?.disconnect(); root._io = null;
  const items = [...root.querySelectorAll('.td-rv:not(.is-in)')]; if (!items.length) return;
  if (typeof IntersectionObserver !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) { for (const s of items) { s.classList.add('is-in'); UI.revealed.add(s.dataset.rv); } return; }
  root.classList.add('td-js');
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('is-in'); UI.revealed.add(e.target.dataset.rv); io.unobserve(e.target); } }, { rootMargin: '0px 0px -4% 0px' });
  for (const s of items) io.observe(s);
  root._io = io;
}
function focusSoon(root, ...keys) { setTimeout(() => { for (const k of keys) { const n = k && root.querySelector(`[data-k="${CSS.escape(k)}"]`); if (n) { n.focus({ preventScroll: false }); return; } } root.querySelector('h1')?.focus?.(); }, 0); }
/** repaint keeping focus on the control that has it (by data-k) */
function repaint(root, ctx) {
  const k = document.activeElement?.closest?.('[data-k]')?.dataset.k || '';
  paint(root, ctx);
  if (k && !root.contains(document.activeElement)) root.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
}

export default {
  title: 'Today',
  render(el, ctx) {
    if (!document.querySelector('link[href$="css/schedule.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/schedule.css'; document.head.append(l); }
    const root = document.createElement('div'); root.className = 'page td-root'; el.append(root);
    UI.said = {};
    paint(root, ctx);
    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act]'); if (!t || !root.contains(t)) return;
      const id = t.dataset.id;
      if (t.dataset.act === 'skip') {
        const from = t.dataset.k || `skip-${id}`;   /* the Skip he pressed: in Needs you (nyskip-) or on the post's row (skip-) */
        skipDialog(ctx, id, (why) => {
          if (why === null) { focusSoon(root, from); return; }
          UI.said.skip = why;
          if (why) repaint(root, ctx); else ctx.toast('Skipped. It was not moved to another account.', { kind: 'ok' });
          /* after a skip: its row when it is on today's list, else the Needs you heading (a missed post from an earlier day has no row) */
          focusSoon(root, why ? from : `row-${id}`, why ? '' : 'needs-h');
        });
        return;
      }
      if (t.dataset.act === 'move') {
        /* R80: the move he pressed, said in full (where from, where to), so nothing ever moves without him seeing what happened */
        const d0 = ctx.store.get(), p0 = (d0.posts || []).find(x => x.id === id), v0 = p0 && S.postView(d0, p0, Date.now()), from = t.dataset.k, was = p0?.at;
        const r = ctx.store.ACTIONS.moveToOffered(id);
        if (r) { UI.said.skip = r; repaint(root, ctx); focusSoon(root, from, 'needs-h'); return; }
        const d1 = ctx.store.get(), p1 = d1.posts.find(x => x.id === id), b = v0?.brand;
        UI.said.skip = `Moved “${p1.title}” on ${v0?.account ? B.accountLabel(d1, v0.account) : 'its account'} from ${b ? S.dateTimeWords(d1, b, was) : ''} to ${b ? S.dateTimeWords(d1, b, p1.at) : p1.at}.`;
        ctx.toast(UI.said.skip, { kind: 'ok' });
        repaint(root, ctx); focusSoon(root, `row-${id}`, 'needs-h');
        return;
      }
      if (t.dataset.act === 'mac' || t.dataset.act === 'mac-own') {
        /* R80: with his iCloud Drive folder picked (Live only), Tubeline deletes the copy itself from this press (js/icloud.js); the demo
         * never gets here (it has no files: macCopyState says so and offers no button) */
        /* 'mac-own' (R80): he deleted or moved the file himself (Tubeline did not find it): the dialog, recorded as his */
        if (t.dataset.act === 'mac' && S.macCopyState(ctx.store.get(), id).state === 'auto') {
          import('../icloud.js').then(m => m.deletePostedCopy(ctx.store, id)).then((why) => { UI.said.mac = why || ''; if (!why) ctx.toast('Deleted it from iCloud Drive: it is gone from this Mac and from your iPhone (in Recently Deleted for 30 days).', { kind: 'ok' }); repaint(root, ctx); focusSoon(root, why ? `mac-${id}` : 'mac-h'); });
          return;
        }
        macDialog(ctx, id, (why) => {
          if (why === null) { focusSoon(root, `mac-${id}`); return; }
          UI.said.mac = why;
          if (why) repaint(root, ctx); else ctx.toast('Noted: you deleted it from this Mac.', { kind: 'ok' });
          focusSoon(root, why ? `mac-${id}` : 'mac-h');
        });
      }
    });
    /* Time moves on: a planned post becomes due at its minute, then missed DUE_FOR_MIN later. Today repaints at that exact moment
     * (and at least once a minute, and as soon as the page is shown again, since a hidden tab's timers are slowed). A repaint only reads. */
    const tick = () => {
      clearTimeout(root._tick);
      if (!root.isConnected) { document.removeEventListener('visibilitychange', root._wake); removeEventListener('focus', root._wake); return; }
      repaint(root, ctx);
      /* the bar's Today badge is the same needsYou count: repaint it with the page so the two never disagree (only reads) */
      try { paintShell(ctx.store.get(), { id: 'today', params: ctx.params || [], query: ctx.query || {} }, 'clock'); } catch (e) { console.warn('Today: bar repaint', e); }
      root._tick = setTimeout(tick, msToNextChange(ctx.store.get(), Date.now())); };
    root._tick = setTimeout(tick, msToNextChange(ctx.store.get(), Date.now()));
    root._wake = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', root._wake); addEventListener('focus', root._wake);
    this._root = root;
  },
  update(el, ctx, why) {
    const root = el.querySelector('.td-root'); if (!root || why === 'ui' || why === 'status' || why === 'audit') return;
    repaint(root, ctx);
  },
  destroy() {
    const r = this._root; if (!r) return;
    clearTimeout(r._tick); r._io?.disconnect?.();
    if (r._wake) { document.removeEventListener('visibilitychange', r._wake); removeEventListener('focus', r._wake); }
    this._root = null;
  }
};

/** R80 (reviewers R79 item 14): Today's pure helpers. Words from schedule.js, never written here; a missed post is Move it or Skip; the
 *  timer wakes at the next state change; the day note says both dates only when they differ. */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const C = await import('../contracts.js'), F = await import('../fixtures.js'), d = C.migrate(F.demoWorkspace()), now = Date.now();
    const ug = B.brandBySlug(d, 'untold-games'), hf = B.brandBySlug(d, 'home-fit'), hfig = B.accountOn(d, hf.id, 'instagram');
    { const same = { ...d, schedule: { ...d.schedule, phoneTz: hf.timeZone } }, lon = { ...d, schedule: { ...d.schedule, phoneTz: 'Pacific/Kiritimati' } };
      ok(phoneDayNote(same, hf, now) === '' && /^your phone: /.test(phoneDayNote(lon, hf, now)), 'phoneDayNote: both dates only when they differ'); }
    { const r = S.reminderSample(d, now), w = sampleWhere(d, r, S.todayDay(d, now), now), h = sampleHtml(d, now);
      ok(h.includes(esc(r.label)) && (r.link ? h.includes(`href="${esc(r.link)}"`) : !h.includes('<a class="td-notif"')) && typeof w === 'string', 'sampleHtml: the labelled sample, a link only when it names a post'); }
    { const v = S.dueNow(d, now).find(x => x.state === 'missed' && x.account.id === hfig.id);
      if (v) { const sp = stateParts({ ...v, label: B.accountLabel(d, v.account) });
        ok(!/Post now/.test(sp.btns) && /data-act="skip"/.test(sp.btns) && (!v.offer || (/data-act="move"/.test(sp.btns) && sp.btns.indexOf('data-act="move"') < sp.btns.indexOf('data-act="skip"'))) && sp.words.includes(esc(v.words)),
          'stateParts (R80): a missed post offers Move it first, then Skip; never Post now'); }
      const pl = d.posts.find(p => p.state === 'planned' && Date.parse(p.at) > now + 36e5 && !S.postView(d, p, now).quiet && !S.postView(d, p, now).over), vp = pl && S.postView(d, pl, now);
      if (vp) ok(stateParts({ ...vp, label: 'x' }).btns === '' && stateParts({ ...vp, label: 'x' }).words.includes(esc(vp.words)), 'stateParts: a planned post shows postView’s words and no button'); }
    { const mb = moveBtns('p1', { at: new Date(now + 864e5).toISOString(), words: 'tomorrow (Mon) at 12:00 PM Chicago time' }, 'X', 'ny');
      ok(/data-k="nymove-p1"/.test(mb) && /data-k="nyskip-p1"/.test(mb) && /aria-label="Move X to tomorrow \(Mon\) at 12:00 PM Chicago time"/.test(mb) && mb.indexOf('btn-primary') < mb.indexOf('data-act="skip"'), 'moveBtns: Move it (primary, its name says where to) then Skip'); }
    { const p = { id: 'tick', state: 'planned', at: new Date(now + 30e3).toISOString() }, ms = msToNextChange({ posts: [p] }, now);
      ok(ms >= 1000 && ms <= 31e3 && msToNextChange({ posts: [] }, now) <= 60250, `msToNextChange: wakes when a post turns due (${ms} ms), at most a minute`); }
    { const n = needsHtml(d, now), tg = S.todayGroups(d, now);
      ok(n.includes(`Needs you (${tg.count})`) && tg.groups.every(g => n.includes(esc(g.title))) && !/download/i.test(n), 'needsHtml: needsYou’s count and its groups, nothing to download'); }
    { const m = macHtml(d, now); ok(m.includes(esc(S.MAC_DEMO_WORDS)) && !/data-act="mac"/.test(m), 'macHtml: the demo says there are no files and offers no button'); }
  } catch (e) { fail.push('today self check stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
