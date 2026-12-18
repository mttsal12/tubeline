/* The phone hand-off card (Wave 9, builder "handoff"): #/handoff/<postId>. docs/WAVE9-BRIEF.md B4 decides every word.
 * Every fact comes from workspace/js/schedule.js (handoffSteps, checkPostLink, macCopyState, inkOn) and brands.js (accountLabel);
 * every change goes through store.ACTIONS (answerHandoff, markPosted, skipPost, forgetMacCopy) and a refusal shows the action's own
 * sentence, unchanged. Rendering never writes data. Nothing is fetched, uploaded or downloaded: there is no Save and no a[download]
 * here, and in the demo there is no link to a platform at all. Reached from Today, an account page and Brands home ("Post now").
 * The only screen state that is not data (kept for this page visit, per post): the link he is typing, the status lines, a link that
 * waits for his "Yes, it is on @..." and which Copy button said "Copied".
 */
import { html, raw, esc, dialog, demoBadge } from '../ui.js';
import * as B from '../brands.js';
import * as S from '../schedule.js';
import { MODE } from '../contracts.js';

const W = Object.freeze({
  posted: 'Marked as posted.',
  link: 'The post’s link',
  copied: 'Copied',
  /* R79: the status line under the boxes says it too, so he can see the copy worked (the button's label alone was missed) */
  copiedMsg: (what, app) => `Copied the ${what}. Paste it in the ${app} app.`,
  copyFailed: 'Copy did not work in this browser. The text is selected: copy it by hand.',
  noCaption: 'No caption was saved for this post.',
  title: 'Title', description: 'Description', caption: 'Caption',
  cancel: 'Cancel', keep: 'Keep it', skipIt: 'Skip it', notYet: 'Not yet', deleted: 'Yes, I deleted it',
  skipped: 'Skipped. It was not moved to another account.'
});

/** Per post, for this page visit only (not data). */
const visit = new Map();
const vs = (id) => { if (!visit.has(id)) visit.set(id, { link: '', ans: null, res: null, confirm: null, justPosted: false, copied: '', early: null }); return visit.get(id); };

const logoTile = (b) => html`<span class="ap-logo ap-logo-${b.logo?.shape || 'square'} ap-logo-sm" style="--bc:${b.logo?.colour || '#4A4A52'}" aria-hidden="true">${b.logo?.initials || ''}</span>`;
const line = (m, id) => html`<p class="small ho-status ${m?.bad ? 'is-bad' : ''}" id="${id}" role="status">${m?.text || ''}</p>`;
/* The handle, very large: --hn (its length) lets the CSS shrink it to fit on one line (R76: "@homefitbasics." / "example" read as
 * two names); a break chance after a dot or underscore is only used when even the smallest size does not fit. */
const handleHtml = (handle) => html`<p class="ho-handle" style="--hn:${String(handle || '').length}">${raw(esc(handle).replace(/([._])/g, '$1<wbr>'))}</p>`;

/* ---------- the Mac's copy of the video (after it is posted) ---------- */
function macHtml(doc, post) {
  /* the demo's example posts have no video at all: macCopyState's demo words (asked of any demo video) say there is no file */
  const demo = doc.mode === MODE.DEMO, fid = post?.finishedId || (demo ? (doc.finished || [])[0]?.id : '');
  const m = fid ? S.macCopyState(doc, fid) : null;
  if (!m || m.state === 'none' || (demo && m.state !== 'demo')) return '';
  return html`<div class="ho-mac" aria-labelledby="ho-mac-h"><h2 class="ho-h2" id="ho-mac-h">Files you can delete from this Mac</h2>
    <p class="small">${m.words}</p>
    ${raw(m.state === 'offer' || m.state === 'auto' ? html`<p class="xs muted">${m.how}</p><div class="chips"><button class="btn btn-ghost" type="button" data-act="mac">${m.button}</button>${raw(m.state === 'auto' ? html`<button class="btn btn-quiet" type="button" data-act="mac-own">I deleted it</button>` : '')}</div>` : '')}
    ${raw(line(vs(post.id).mac, 'ho-mac-msg'))}</div>`;
}

/* ---------- a post with no steps (unknown, skipped, already posted, personal list, paused, only suggested) ---------- */
/* Which post this is (R75): the same band as the card (brand, platform, its day and time, the account) and its title, so a posted or skipped
 * card reached from the Calendar still says what it was. Never for a personal-list account (its handle is never shown outside
 * Settings), nor for an unknown post. The state words are postView's, the same as Today, the Calendar and the account page. */
function contextOf(doc, h) {
  const p = h.post, a = h.account, b = h.brand;
  if (!p || !a || !b || B.isPersonalClash(doc, a)) return null;
  const v = S.postView(doc, p, Date.now()), colour = b.logo?.colour || '#4A4A52';
  return { v, colour, ink: S.inkOn(colour), head: `${b.name} · ${B.ACCOUNT_NAME[a.platform]} · ${S.dateTimeWords(doc, b, p.at)}`, handle: a.handle, title: p.title, brand: b };
}
const band = (c) => html`<header class="ho-band" style="--bc:${c.colour};--bi:${c.ink}">
    <p class="ho-head small">${raw(logoTile(c.brand))}<span>${c.head}</span></p>
    ${raw(handleHtml(c.handle))}</header>`;
function refuseHtml(doc, h, st) {
  const posted = h.done && h.post, c = contextOf(doc, h), demo = doc.mode === MODE.DEMO;
  const said = posted && st?.justPosted ? W.posted : h.refuse;
  const chip = c ? html`<span class="chip chip-${{ ok: 'ok', due: 'bad', warn: 'warn' }[c.v.tone] || 'idle'}"><i aria-hidden="true"></i>${c.v.words}</span>` : '';
  /* the posted link as plain text: nothing on this card opens a platform, and in the demo the link is made up */
  const link = posted && h.post.link ? html`<div class="ho-posted"><p class="small ho-lab">${W.link}</p><p class="small ho-link">${h.post.link}</p></div>` : '';
  if (!c) return html`<section class="page ho-page" aria-labelledby="ho-h">
    <div class="card ho-card ho-refuse">
      <h1 class="ho-title" id="ho-h" tabindex="-1">${said}</h1>${raw(link)}
      ${raw(posted ? macHtml(doc, h.post) : '')}
      <div class="chips"><a class="btn btn-ghost" href="${h.back}">${h.backWords}</a></div>
    </div></section>`;
  return html`<section class="page ho-page" aria-labelledby="ho-h">
    <article class="card ho-card ho-done">${raw(band(c))}
      <div class="ho-main">
        <div class="ho-top">${raw(demo ? demoBadge() : '')}${raw(chip)}</div>
        <h1 class="ho-title" id="ho-h" tabindex="-1">${said}</h1>
        <p class="ho-what">${c.title}</p>
        ${raw(link)}
        ${raw(posted ? macHtml(doc, h.post) : '')}
        <div class="chips"><a class="btn btn-ghost" href="${h.back}">${h.backWords}</a></div>
      </div>
    </article></section>`;
}

/* ---------- the card ---------- */
function capBox(k, label, text, btn, copied) {
  return html`<div class="ho-cap"><label class="small ho-lab" for="ho-c-${k}">${label}</label>
    <textarea class="input ho-ta" id="ho-c-${k}" data-cap="${k}" rows="${k === 'title' ? 2 : 6}" readonly>${text}</textarea>
    <div class="chips"><button class="btn btn-sm btn-ghost" type="button" data-copy="${k}" aria-describedby="ho-copy-msg">${copied === k ? W.copied : btn}</button></div></div>`;
}
function step3Html(h, st) {
  const s = h.step3, c = s.caption;
  const boxes = !c ? raw(html`<p class="small muted">${W.noCaption}</p>`)
    : h.platform === 'youtube' ? raw(capBox('title', W.title, c.title, s.copy || 'Copy title', st.copied) + capBox('text', W.description, c.text, s.copyText, st.copied))
      : raw(capBox('text', W.caption, c.text, s.copyText, st.copied));
  return html`<li class="ho-step" id="ho-step3"><span class="ho-n" aria-hidden="true">3</span><div class="ho-body">
    <h2 class="ho-h2">The caption</h2>
    ${raw(s.ai ? html`<p class="small ho-ai"><strong>AI label:</strong> ${s.ai}</p>` : '')}${boxes}
    <p class="small ho-status ho-copy-msg ${st.copyMsg?.bad ? 'is-bad' : st.copyMsg ? 'is-ok' : ''}" id="ho-copy-msg" role="status">${st.copyMsg?.text || ''}</p>
    <p class="xs muted">${s.file}</p>
    <p class="small">${s.open.words}${raw(s.open.href ? html` <a href="${s.open.href}" target="_blank" rel="noopener noreferrer">${s.open.linkWords}</a>` : '')}</p>
    ${raw(s.remind?.length ? html`<ul class="small ho-remind">${raw(s.remind.map(r => html`<li>${r}</li>`).join(''))}</ul>` : '')}
  </div></li>`;
}
function step4Html(h, st) {
  const s = h.step4, c = st.confirm;
  return html`<li class="ho-step" id="ho-step4"><span class="ho-n" aria-hidden="true">4</span><div class="ho-body">
    <p>${s.words}</p>
    <div class="field"><label class="small ho-lab" for="ho-link">${s.field}</label>
      <input class="input" id="ho-link" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" value="${st.link}" aria-describedby="ho-link-msg"></div>
    <div class="chips"><button class="btn btn-primary" type="button" data-act="mark">${s.button}</button></div>
    ${raw(c ? html`<div class="ho-confirm" role="group" aria-labelledby="ho-link-msg"><p class="small" id="ho-link-msg" role="status">${c.words}</p>
      <div class="chips"><button class="btn btn-ghost" type="button" data-act="cancel">${W.cancel}</button><button class="btn btn-primary" type="button" data-act="confirm">${c.confirm}</button></div></div>`
      : line(st.res, 'ho-link-msg'))}
  </div></li>`;
}
function cardHtml(doc, h, st) {
  const b = h.brand, demo = doc.mode === MODE.DEMO;
  return html`<section class="page ho-page" aria-labelledby="ho-h">
    <article class="card ho-card">
      <header class="ho-band" style="--bc:${h.colour};--bi:${h.ink}">
        <p class="ho-head small">${raw(logoTile(b))}<span>${h.head}</span></p>
        ${raw(handleHtml(h.handle))}
      </header>
      <div class="ho-main">
        <div class="ho-top">${raw(demo ? demoBadge() : '')}${raw(h.stateWords ? html`<span class="chip chip-${{ due: 'bad', missed: 'warn' }[h.state] || (h.hold ? 'warn' : 'idle')}"><i aria-hidden="true"></i>${h.stateWords}</span>` : '')}</div>
        <h1 class="ho-title" id="ho-h" tabindex="-1">${h.title}</h1>
        ${raw(h.hold ? (h.early ? earlyHtml(h, st) : lateHtml(h, st)) : stepsHtml(h, st))}
        <div class="ho-skip"><button class="btn btn-quiet" type="button" data-act="skip">${h.skip}</button></div>
      </div>
    </article></section>`;
}
/* R76: a post opened before its time: the question first ("This is planned for Sun 6:00 PM. Post it now anyway?"), Wait until then
 * first (the safe choice); the steps show only after "Post it now anyway", and never while it would break today's number or the gap.
 * R77: when posting it now would break today's number or the gap, the answer can only be no, so the question is not asked: the card
 * says only why (the same sentence the store refuses with, h.holdWords) and offers Wait until then. */
function earlyHtml(h, st) {
  const e = h.early;
  /* R79: a planned time in his quiet hours: why, Back to Today first (the safe choice), then Move to the nearest allowed time when there
   * is one (schedule.quietFix, the same time as the badge and the Calendar's Move to); Skip is below */
  if (e.problem) return heldHtml(e.problem, e.waitHref, e.wait, e.moveAt ? e.moveWords : '', st);
  return html`<div class="ho-early" role="group" aria-labelledby="ho-early-q">
    <p class="ho-early-q" id="ho-early-q">${e.words}</p>
    <div class="chips"><a class="btn btn-ghost" href="${e.waitHref}" data-act="wait">${e.wait}</a><button class="btn btn-primary" type="button" data-act="early">${e.go}</button></div>
    ${raw(line(st.early, 'ho-early-msg'))}
  </div>`;
}
/* R77: a post opened after its time (due or missed) that cannot go up now: today's number or the gap, checked against now. Only its
 * sentence (not "If you post it now…": he cannot), Back to Today first (the safe choice), and Skip below; no steps. */
function lateHtml(h, st) { return heldHtml(h.late.problem, h.late.back, h.late.backWords, h.late.moveAt ? h.late.moveWords : '', st); }
/* A card that cannot go up now: why (schedule.js's sentence, unchanged) and one way out. No question, no steps. */
const heldHtml = (problem, href, words, move = '', st = null) => html`<div class="ho-early ho-held" role="group" aria-labelledby="ho-held-q">
    <p class="ho-early-q ho-held-q" id="ho-held-q">${problem}</p>
    <div class="chips"><a class="btn btn-ghost" href="${href}" data-act="wait">${words}</a>${raw(move ? html`<button class="btn btn-primary" type="button" data-act="move">${move}</button>` : '')}</div>
    ${raw(move ? line(st?.move, 'ho-move-msg') : '')}
  </div>`;
function stepsHtml(h, st) {
  return html`${raw(h.early ? html`<p class="small ho-early-ok">${h.early.chosen}</p>` : h.late ? html`<p class="small ho-early-ok">${h.late.words}</p>` : '')}
        <ol class="ho-steps">
          <li class="ho-step"><span class="ho-n" aria-hidden="true">1</span><div class="ho-body"><p>${h.step1.words}</p><p class="xs muted">${h.step1.how}</p></div></li>
          <li class="ho-step"><span class="ho-n" aria-hidden="true">2</span><div class="ho-body">
            <p>${h.step2.question}</p>
            <div class="ho-answers" role="group" aria-label="${h.step2.question}">${raw(h.step2.answers.map(a => html`<button class="btn btn-ghost ho-ans ${a.id === 'brand' && h.step2.answered ? 'is-on' : ''}" type="button" data-answer="${a.id}" ${raw(a.id === 'brand' && h.step2.answered ? 'aria-pressed="true"' : '')}>${a.label}</button>`).join(''))}</div>
            ${raw(line(st.ans, 'ho-ans-msg'))}
          </div></li>
          ${raw(h.step3 ? step3Html(h, st) : '')}
          ${raw(h.step4 ? step4Html(h, st) : '')}
        </ol>`;
}

function markup(doc, postId) {
  const h = S.handoffSteps(doc, postId, Date.now()), st = vs(postId || '');
  return { key: `${postId}|${h.ok ? 'ok' : 'no'}|${h.ok ? (h.hold ? `e${h.holdWords}` : h.step2.answered ? 'a' : 'q') : h.refuse}`, html: h.ok ? cardHtml(doc, h, st) : refuseHtml(doc, h, st), h };
}

/* ---------- paint: redraw only when the words changed; keep focus and the link he is typing ---------- */
function paint(root, ctx, force = false) {
  const id = ctx.params[0] || '', m = markup(ctx.doc, id);
  if (!force && root.innerHTML === m.html) return;
  const a = document.activeElement, inside = root.contains(a);
  const sel = !inside ? '' : a.id ? '#' + a.id : a.dataset.answer ? `[data-answer="${a.dataset.answer}"]` : a.dataset.copy ? `[data-copy="${a.dataset.copy}"]` : a.dataset.act ? `[data-act="${a.dataset.act}"]` : '';
  const caret = a?.id === 'ho-link' ? [a.selectionStart, a.selectionEnd] : null;
  root.dataset.key = m.key; root.dataset.pid = id; root.innerHTML = m.html;
  const back = sel && root.querySelector(sel);
  if (back) { back.focus({ preventScroll: true }); if (caret) try { back.setSelectionRange(...caret); } catch { /* not a text field */ } }
}

/* ---------- wiring ---------- */
function wire(root, ctx) {
  const { store, toast } = ctx, A = store.ACTIONS, doc = () => store.get();
  const pid = () => root.dataset.pid || '';
  const again = (focusSel) => { paint(root, { ...ctx, doc: doc() }, true); if (focusSel) root.querySelector(focusSel)?.focus({ preventScroll: true }); };
  root.addEventListener('input', (e) => {
    if (e.target.id !== 'ho-link') return;
    const st = vs(pid()); st.link = e.target.value;
    if (st.confirm && st.confirm.link !== e.target.value) { st.confirm = null; st.res = null; again('#ho-link'); }
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'ho-link') { e.preventDefault(); root.querySelector('[data-act="mark"]')?.click(); } });
  root.addEventListener('click', (e) => {
    const t = e.target.closest?.('button'); if (!t || !root.contains(t)) return;
    const id = pid(), st = vs(id), d = doc(), post = (d.posts || []).find(p => p.id === id);
    if (t.dataset.answer) {
      const r = A.answerHandoff(id, t.dataset.answer);
      st.ans = r ? { text: r, bad: t.dataset.answer === 'personal' } : null;
      again(r ? `[data-answer="${t.dataset.answer}"]` : '#ho-step3 .btn, #ho-link');
      return;
    }
    if (t.dataset.copy) {
      const k = t.dataset.copy, box = root.querySelector(`[data-cap="${k}"]`), text = box?.value || '';
      const h = S.handoffSteps(d, id, Date.now()), what = k === 'title' ? 'title' : h.platform === 'youtube' ? 'description' : 'caption';
      const done = () => { st.copied = k; st.copyMsg = { text: W.copiedMsg(what, h.app || 'platform’s') }; again(`[data-copy="${k}"]`); };
      const fail = () => { st.copied = ''; st.copyMsg = { text: W.copyFailed, bad: true }; again(); const b2 = root.querySelector(`[data-cap="${k}"]`); b2?.focus(); b2?.select(); };
      /* R79: when the browser refuses (or never answers) the clipboard request, copy the selected text the older way before saying it
       * did not work; only the caption's own words are copied, nothing is saved or downloaded */
      const byHand = () => { try { box?.focus(); box?.select(); if (document.execCommand('copy')) { done(); return; } } catch { /* older way refused too */ } fail(); };
      let settled = false; const once = (f) => () => { if (!settled) { settled = true; f(); } };
      try { navigator.clipboard.writeText(text).then(once(done), once(byHand)); setTimeout(once(byHand), 1500); } catch { once(byHand)(); }
      return;
    }
    const act = t.dataset.act;
    /* R79: Move a post whose time is in his quiet hours to the allowed time its card names (store.ACTIONS.movePost asks moveProblem) */
    if (act === 'move') {
      /* R79: the card's own answer (handoffSteps: its early or late part) names the time, so the button moves to the time it shows */
      const hh = post ? S.handoffSteps(d, id, Date.now()) : null, e = hh?.early?.moveAt ? hh.early : hh?.late?.moveAt ? hh.late : null; if (!e) return;
      /* R80: the time on the button is rescueMoves' offer; moveToOffered moves it there and nowhere else */
      const was = post.at, r = A.moveToOffered(id); st.move = r ? { text: r, bad: true } : null;
      /* R82 (reviewers R81): said in full, with both days (dateTimeWords), as Today's Move it says it, so a move to another day never
       * reads as a time later today */
      if (!r) { const d1 = store.get(), p1 = (d1.posts || []).find(x => x.id === id), b1 = B.brandById(d1, B.accountById(d1, p1?.accountId)?.brandId);
        toast(b1 && p1 ? `Moved “${p1.title}” from ${S.dateTimeWords(d1, b1, was)} to ${S.dateTimeWords(d1, b1, p1.at)}.` : `${e.moveWords.replace(/^Move it/, 'Moved')}.`, { kind: 'ok' }); }
      again(r ? '[data-act="move"]' : '.ho-title'); return;
    }
    if (act === 'early') { const r = A.postEarly(id); st.early = r ? { text: r, bad: true } : null; again(r ? '[data-act="early"], [data-act="wait"]' : '[data-answer="brand"]'); return; }
    if (act === 'mark' || act === 'confirm') {
      const link = act === 'confirm' ? st.confirm?.link ?? st.link : (root.querySelector('#ho-link')?.value ?? st.link);
      st.link = link;
      const r = A.markPosted(id, link, act === 'confirm' ? { confirm: true } : {});
      if (!r) { st.confirm = null; st.res = null; st.justPosted = true; toast(W.posted, { kind: 'ok' }); again('.ho-title');
        /* R80: posted on every account and his iCloud Drive folder picked (Live only): Tubeline deletes the Mac's copy now, from this
         * press, and says so (js/icloud.js; the demo has no files and never gets here) */
        const fid = post?.finishedId; if (fid && doc().mode === MODE.LIVE && S.macCopyState(doc(), fid).state === 'auto')
          import('../icloud.js').then(m => m.deletePostedCopy(store, fid)).then((why) => { st.mac = { text: why || S.macCopyState(doc(), fid).words, bad: !!why }; again(); });
        return; }
      const c = post ? S.checkPostLink(d, post, link) : null;
      if (act === 'mark' && c?.needsConfirm) { st.confirm = { link, words: c.words, confirm: c.confirm }; st.res = null; again('[data-act="cancel"]'); return; }
      /* a personal-list link is not kept on screen either: the field is emptied (the words never repeat it) */
      if (c?.kind === 'personal') st.link = '';
      st.confirm = null; st.res = { text: r, bad: true }; again('#ho-link');
      return;
    }
    if (act === 'cancel') { st.confirm = null; st.res = null; again('#ho-link'); return; }
    if (act === 'skip') {
      const a = post && B.accountById(d, post.accountId); if (!post) return;
      dialog({ title: `Skip “${post.title}” on ${a ? B.accountLabel(d, a) : 'its account'}?`, body: html`<p>It is not moved to another account.</p>`,
        actions: [{ label: W.keep }, { label: W.skipIt, primary: true, run: () => {
          const r = A.skipPost(id); if (r) { toast(r, { kind: 'bad' }); return; }
          toast(W.skipped, { kind: 'ok' }); again('.ho-title');
        } }] });
      return;
    }
    if (act === 'mac' || act === 'mac-own') {
      const m = post?.finishedId ? S.macCopyState(d, post.finishedId) : null; if (!m) return;
      /* R80: 'mac-own': he deleted (or moved) the file himself, so Tubeline did not find it to delete: he says so, recorded as his */
      if (m.state === 'auto' && act === 'mac') { import('../icloud.js').then(x => x.deletePostedCopy(store, post.finishedId)).then((why) => { st.mac = { text: why || S.macCopyState(doc(), post.finishedId).words, bad: !!why }; again(); }); return; }
      if (m.state !== 'offer' && m.state !== 'auto') { st.mac = { text: m.words }; again(); return; }
      dialog({ title: `Did you delete ${m.file} from this Mac?`, body: '',
        actions: [{ label: W.notYet }, { label: W.deleted, primary: true, run: () => {
          const r = A.forgetMacCopy(post.finishedId); st.mac = r ? { text: r, bad: true } : null; again();
        } }] });
    }
  });
}

export default {
  title: 'Post by hand',
  render(el, ctx) {
    const root = document.createElement('div'); root.className = 'ho-root'; el.append(root);
    wire(root, ctx); paint(root, ctx, true);
  },
  update(el, ctx) {
    const root = el.querySelector('.ho-root'); if (!root) return;
    /* the engines commit often: redraw only when the words changed, and never while he is typing the link */
    if (document.activeElement?.id === 'ho-link' && markup(ctx.doc, ctx.params[0] || '').key === root.dataset.key) return;
    paint(root, ctx);
  }
};

/** Self check: words from schedule.js, the caption hidden until the brand handle, no Save, no download, no platform link in the demo. */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const C = await import('../contracts.js'), F = await import('../fixtures.js'), d = C.migrate(F.demoWorkspace()), now = Date.now();
    /* R77: a late post that would break today's number or the gap is held (no steps): take one whose steps show */
    /* R78: at some hours no due post may go up now and every planned one is early: then one he said "Post it now anyway" to (dp) */
    const withEarly = (doc, id) => ({ ...doc, posts: doc.posts.map(x => x.id === id ? { ...x, earlyAt: new Date(now).toISOString() } : x) });
    const p0 = S.dueNow(d, now).map(v => v.post).find(x => !S.handoffSteps(d, x.id, now).hold) || d.posts.find(x => x.state === 'planned' && !S.handoffSteps(d, x.id, now).hold);
    const pe = p0 ? null : d.posts.find(x => x.state === 'planned' && Date.parse(x.at) > now && !S.handoffSteps(withEarly(d, x.id), x.id, now).hold);
    /* R80: late at night no example post may go up now (a missed one is only moved or skipped): then one made due now, alone on its account */
    const mkDue = () => { const x = d.posts.find(y => y.state === 'planned' && B.canPost(d, B.accountById(d, y.accountId))), q = { ...x, at: new Date(now - 10 * 60e3).toISOString() }; return { q, doc: { ...d, posts: [...d.posts.filter(y => y.accountId !== x.accountId), q] } }; };
    const md = p0 || pe ? null : mkDue();
    const p = p0 || pe || md.q, dp = pe ? withEarly(d, pe.id) : md ? md.doc : d;
    const h = S.handoffSteps(dp, p.id, now), m1 = cardHtml(dp, h, { link: '', copied: '' });
    ok(!/download|Save to|<textarea/i.test(m1) && m1.includes(h.step2.question) && m1.includes('My personal account') && m1.includes('Another account'), 'before the answer: the question, three answers, no caption, no Save, no download');
    ok(m1.indexOf(`data-answer="brand"`) < m1.indexOf(`data-answer="personal"`) && m1.indexOf(`data-answer="personal"`) < m1.indexOf(`data-answer="other"`), 'the answers in the brief’s order: brand handle, personal, another');
    const d2 = { ...dp, posts: dp.posts.map(x => x.id === p.id ? { ...x, handoffAt: new Date(now).toISOString() } : x) }, h2 = S.handoffSteps(d2, p.id, now), m2 = cardHtml(d2, h2, { link: '', copied: '' });
    ok(/<textarea/.test(m2) && m2.includes(h2.step4.button) && !/href="https?:/.test(m2) && !/download/i.test(m2), 'after the brand answer: caption and link check; the demo links to no platform');
    { /* an unknown post: schedule.js's own sentence (handoffSteps.refuse decides it), shown unchanged, with Back to Today */
      const hu = S.handoffSteps(d, 'nope', now), mu = refuseHtml(d, hu, {});
      ok(!hu.ok && !!hu.refuse && mu.includes(esc(hu.refuse)) && mu.includes('Back to Today') && !mu.includes('ho-band'), 'an unknown post says schedule.js’s sentence, with Back to Today and no band'); }
    const pers = { ...d, personalAccounts: [...(d.personalAccounts || []), C.personalAccount({ platform: h.account.platform, handle: h.account.handle })] }, hp = S.handoffSteps(pers, p.id, now);
    ok(!hp.ok && !refuseHtml(pers, hp, {}).includes(h.account.handle.slice(1)), 'a personal-list account: refused, and its handle is never shown');
    const done = d.posts.find(x => x.state === 'posted' && x.link) || d.posts.find(x => x.state === 'posted');
    if (done) { const hd = S.handoffSteps(d, done.id, now), md = refuseHtml(d, hd, { justPosted: true }), a = B.accountById(d, done.accountId);
      ok(md.includes(W.posted) && md.includes(esc(done.title)) && md.includes(esc(B.brandById(d, a.brandId).name)) && md.includes(esc(S.postView(d, done, now).words)) && (!done.link || md.includes(esc(done.link))) && !/<a [^>]*href="https?:/.test(md),
        'a posted card names its brand, platform, account and title, uses postView’s words, shows the link as text only'); }
    const ap = d.posts.find(x => x.state === 'planned' && S.handoffSteps({ ...d, posts: d.posts.map(y => y.id === x.id ? { ...y, handoffAt: new Date(now).toISOString(), at: new Date(now - 600e3).toISOString() } : y) }, x.id, now).step3?.ai);
    if (ap) { const d3 = { ...d, posts: d.posts.map(y => y.id === ap.id ? { ...y, handoffAt: new Date(now).toISOString(), at: new Date(now - 600e3).toISOString() } : y) }, m3 = cardHtml(d3, S.handoffSteps(d3, ap.id, now), { link: '', copied: '' });
      ok(m3.indexOf('ho-ai') > 0 && m3.indexOf('ho-ai') < m3.indexOf('<textarea'), 'the AI label reminder comes first in step 3, before the caption'); }
    { /* R79: "Copied" shows on screen (the status line, not only the button), and a held card offers the move its answer names */
      const mc = cardHtml(d2, h2, { link: '', copied: 'text', copyMsg: { text: W.copiedMsg('caption', h2.app) } });
      ok(mc.includes('Copied the caption.') && /ho-copy-msg is-ok/.test(mc), 'R79: after Copy the card says “Copied the caption.” on screen');
      const fake = { ...h2, hold: true, early: null, late: { problem: 'Why.', back: '#/today', backWords: 'Back to Today', moveAt: new Date(now + 864e5).toISOString(), moveWords: 'Move it to Mon 7:00 PM' } }, mm = cardHtml(d2, fake, { link: '' });
      ok(mm.indexOf('data-act="wait"') < mm.indexOf('data-act="move"') && mm.includes('Move it to Mon 7:00 PM') && !/<textarea/.test(mm), 'R79: a held card shows the move its answer names, after Back to Today'); }
    const fut = d.posts.find(x => x.state === 'planned' && Date.parse(x.at) > now + 36e5 && B.canPost(d, B.accountById(d, x.accountId)));
    { /* R77: a held late post shows its sentence and Back to Today, never the steps */
      const lb = S.dueNow(d, now).map(v => v.post).find(x => S.handoffSteps(d, x.id, now).hold);
      if (lb) { const hl = S.handoffSteps(d, lb.id, now), ml = cardHtml(d, hl, { link: '', copied: '' });
        ok(ml.includes(esc(hl.late.problem)) && ml.includes('Back to Today') && !ml.includes('data-answer="brand"') && !/<textarea/.test(ml), 'R77: a late post that cannot go up now says why and shows no steps'); } }
    if (fut) { const he = S.handoffSteps(d, fut.id, now), me = cardHtml(d, he, { link: '', copied: '' });
      ok(he.early.problem ? true : me.includes('Post it now anyway?') && me.indexOf('data-act="wait"') < me.indexOf('data-act="early"') && !me.includes('data-answer="brand"') && !/<textarea/.test(me), 'R76: a post opened before its time asks first (Wait until then first) and shows no steps'); }
    { /* R77: an early or late post that cannot go up now never asks "Post it now anyway?" nor says "If you post it now": only why, and the way back */
      const held = d.posts.filter(x => x.state === 'planned').map(x => S.handoffSteps(d, x.id, now)).filter(x => x.ok && x.hold && (x.early?.problem || x.late?.problem));
      for (const hh of held) { const mh = cardHtml(d, hh, { link: '', copied: '' }), why = hh.early?.problem || hh.late.problem;
        ok(mh.includes(esc(why)) && why === hh.holdWords && !mh.includes('Post it now anyway') && !mh.includes('If you post it now') && !mh.includes('data-act="early"') && !mh.includes('data-answer="brand"') && mh.includes('data-act="wait"'),
          `R77: “${hh.title}” cannot go up now: no question, only why and ${hh.early ? hh.early.wait : hh.late.backWords}`); } }
  } catch (e) { fail.push('handoff self check stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
