/* Approve (Wave 8, builder "approve"): #/approve (the videos waiting for him) and #/approve/<finishedId> (one video: preview,
 * three captions, the brand's safety check, where and when, then Approve with a confirmation that names every account).
 * docs/WAVE8-BRIEF.md B6 decides every word. Every fact comes from workspace/js/brands.js (captionCounts, safetyCheck,
 * approveTargets, approvalLines, approvalWords); every change goes through store.ACTIONS (setCaptions, tickCheck, assignBrand, approveForBrand,
 * rejectFinished) and a refusal shows the action's own sentence. Rendering never writes data. Nothing is sent or downloaded: the
 * preview is a designed-cover placeholder (example videos have no file), and there is no Save anywhere on this screen.
 * The only screen state that is not data: which ready rows he switched off under Where and when (kept for this page visit).
 */
import { html, raw, esc, dialog, rel } from '../ui.js';
import * as B from '../brands.js';
import { PLATFORM_SHORT } from '../contracts.js';

const W = Object.freeze({
  listTitle: 'Waiting for your approval',
  listSub: 'Finished videos, each planned 1 to 3 days ahead on its own brand’s accounts.',
  empty: 'Nothing is waiting for your approval.',
  gone: 'That video is no longer waiting.',
  pickFirst: 'Pick its brand first. A brand is set once and never changed.',
  drafts: 'Example drafts, free. Real drafts use AI and will ask you first.',
  auto: 'Today you post each one by hand when it is due. Once YouTube, TikTok or Instagram approves Tubeline, your approved videos can post there by themselves (your brand accounts only, never your personal ones).',
  approved: 'Approved. Its posts are planned; you post each one by hand when it is due.',
  notApproved: 'Edit the captions above, or reject the video. A rejected video is removed, not sent back.',
  noFile: 'Example video: there is no file to play.',
  demo: 'Demo: example videos and made-up drafts. Approving only plans posts in this browser; nothing is sent anywhere.',
  tickOnly: 'Only you can check this',
  remind: 'Reminder',
  remindOnly: 'Only you can do this, when you post it. It is not checked here.',
  chooseBrand: 'Choose a brand first.'
});
const SOURCE_WORDS = { folder: 'From the watched folder', studio: 'From Studio' };
const CAP_FIELDS = [
  { k: 'yt-title', p: 'youtube', label: 'Title', count: 'youtubeTitle', rows: 2 },
  { k: 'yt-desc', p: 'youtube', label: 'Description', count: 'youtubeDescription', rows: 7 },
  { k: 'tiktok', p: 'tiktok', label: 'TikTok caption', count: 'tiktok', rows: 9 },
  { k: 'instagram', p: 'instagram', label: 'Instagram caption', count: 'instagram', rows: 9 }
];

/** Rows he switched off under Where and when, per video, for this page visit only (not data). */
const sendOff = new Map();
const offOf = (id) => { if (!sendOff.has(id)) sendOff.set(id, new Set()); return sendOff.get(id); };

const n0 = (n) => Number(n || 0).toLocaleString('en-US');
const clock = (s) => `${Math.floor((s || 0) / 60)}:${String((s || 0) % 60).padStart(2, '0')}`;
/* R71: one way to say a time on every screen (brands.whenWords, as Overview and Publishing), in the brand's time zone */
const timeIn = (iso, tz) => `${B.whenWords(iso, tz)} (${B.tzWords(tz)})`;
const seriesWords = (s) => s ? `Part ${s.part}${s.of ? ` of ${s.of}` : ''}, ${s.name}` : 'Not part of a series';
const yesNo = (v) => v === true ? 'Yes' : v === false ? 'No' : 'Not said';

function logoTile(b, cls = '') {
  return html`<span class="ap-logo ap-logo-${b.logo.shape} ${cls}" style="--bc:${b.logo.colour}" aria-hidden="true">${b.logo.initials}</span>`;
}
function coverTile(f, cls = '') {
  const t = f.cover?.text || '';
  return html`<div class="ap-cover ${t ? '' : 'ap-cover-none'} ${cls}" style="--h:${f.cover?.hue || 0}" role="img" aria-label="${t ? `Cover: ${t}` : 'No cover yet'}"><span>${t || 'No cover yet'}</span></div>`;
}

/* ---------- the list (#/approve) ---------- */
function listRow(f, b) {
  const meta = [clock(f.lengthSec), SOURCE_WORDS[f.source] || '', `made ${rel(f.madeAt)}`].filter(Boolean).join(' · ');
  return html`<li><a class="ap-row" href="#/approve/${f.id}">${raw(coverTile(f, 'ap-cover-sm'))}
    <span class="ap-row-t"><b>${f.title || f.fileName}</b><span class="xs muted">${meta}</span></span>
    <span class="btn btn-sm ${b ? 'btn-primary' : 'btn-ghost'}" aria-hidden="true">${b ? 'Review' : 'Pick its brand'}</span></a></li>`;
}
function listHtml(doc) {
  const waiting = (doc.finished || []).filter(f => f.state === 'waiting');
  const groups = B.growthOrder(doc).map(b => ({ b, items: B.waitingOf(doc, b.id) })).filter(g => g.items.length);
  const none = waiting.filter(f => !B.brandById(doc, f.brandId));
  const demo = doc.mode !== 'live', ac = B.approvalCounts(doc);
  return html`<section class="page ap-page" aria-labelledby="ap-h">
    <div class="page-head"><div><div class="eyebrow">Approve</div><h1 id="ap-h">${W.listTitle}</h1><p class="muted">${W.listSub}</p>
      ${raw(waiting.length ? html`<p class="small"><strong>${ac.words}</strong>${ac.assignWords ? `. ${ac.assignWords}: pick one before it can be approved.` : '.'}</p>` : '')}</div></div>
    ${raw(demo ? html`<p class="note">${W.demo}</p>` : '')}
    ${raw(!waiting.length ? html`<div class="card empty"><p>${W.empty}</p><a class="btn btn-ghost" href="#/brands">Back to Brands</a></div>` : '')}
    ${raw(none.length ? html`<section class="card ap-group" aria-labelledby="ap-g-none"><h2 id="ap-g-none" class="ap-group-h">Not assigned</h2>
      <p class="small muted">These finished videos have no brand yet. Nothing can happen to them until you pick one.</p>
      <ul class="ap-rows">${raw(none.map(f => listRow(f, null)).join(''))}</ul></section>` : '')}
    ${raw(groups.map(({ b, items }) => html`<section class="card ap-group" aria-labelledby="ap-g-${b.id}">
      <h2 id="ap-g-${b.id}" class="ap-group-h">${raw(logoTile(b))}<a href="#/b/${b.slug}">${b.name}</a><span class="xs muted">${items.length} waiting</span></h2>
      <ul class="ap-rows">${raw(items.map(f => listRow(f, b)).join(''))}</ul></section>`).join(''))}
  </section>`;
}

/* ---------- one video (#/approve/<id>) ---------- */
function goneHtml() {
  return html`<section class="page ap-page"><div class="card empty"><h1 class="ap-gone">${W.gone}</h1>
    <div class="chips"><a class="btn btn-ghost" href="#/brands">Back to Brands</a><a class="btn btn-ghost" href="#/approve">Waiting for your approval</a></div></div></section>`;
}
function pickHtml(doc, f) {
  const brands = B.growthOrder(doc);
  return html`<section class="page ap-page" aria-labelledby="ap-h">
    <div class="page-head"><div><div class="eyebrow"><a href="#/approve">Approve</a> · Not assigned</div><h1 id="ap-h">${f.fileName || f.title}</h1>
      <p class="muted">${clock(f.lengthSec)} · ${SOURCE_WORDS[f.source] || ''} · made ${rel(f.madeAt)}</p></div></div>
    <div class="card ap-pick">${raw(coverTile(f, 'ap-cover-sm'))}
      <div class="stack"><p><strong>${W.pickFirst}</strong></p>
        <label class="field"><span class="small">Brand</span>
          <select class="input" id="ap-brand" aria-describedby="ap-pick-msg"><option value="" selected>Choose a brand</option>${raw(brands.map(b => html`<option value="${b.id}">${b.name}</option>`).join(''))}</select></label>
        <div class="chips"><button class="btn btn-primary" type="button" data-act="assign">Give it this brand</button></div>
        <p class="small ap-err" id="ap-pick-msg" role="alert"></p></div></div>
  </section>`;
}
function factsHtml(b, f) {
  if (!f.facts.length) return html`<p class="small muted">${b.rules === 'health' ? 'No health claims listed.' : 'No facts listed.'}</p>`;
  if (b.rules === 'health') return html`<h3 class="ap-h3">Claims and sources</h3><ul class="ap-facts">${raw(f.facts.map(x => html`<li>${x.text}<br>${raw(x.kind !== 'claim' ? html`<span class="xs muted">${x.kind === 'official' ? 'Official' : 'Fan-made'}</span>`
    : x.source.trim() ? html`<span class="xs muted">Source: ${x.source}</span>` : html`<span class="xs ap-bad">No source: add one or cut this claim</span>`)}</li>`).join(''))}</ul>`;
  return html`<h3 class="ap-h3">Facts in this video</h3><ul class="ap-facts">${raw(f.facts.map(x => html`<li><span class="ap-kind ap-kind-${x.kind}">${x.kind === 'official' ? 'Official' : x.kind === 'fan-made' ? 'Fan-made' : 'Claim'}</span> ${x.text}${raw(x.source ? html`<br><span class="xs muted">Source: ${x.source}</span>` : '')}</li>`).join(''))}</ul>`;
}
function capValue(c, k) { return k === 'yt-title' ? c.youtube.title : k === 'yt-desc' ? c.youtube.description : c[k]; }
function detailHtml(doc, f, b) {
  const tz = b.timeZone, demo = doc.mode !== 'live';
  const cols = [['youtube', CAP_FIELDS.slice(0, 2)], ['tiktok', [CAP_FIELDS[2]]], ['instagram', [CAP_FIELDS[3]]]];
  /* R73: a platform it cannot go to says so under its name, and its caption is not checked (brands.excludedPlatforms) */
  const ex = new Set(B.excludedPlatforms(doc, b)), exNote = (p) => ex.has(p) ? html`<p class="xs muted ap-ex">Not sent to ${B.ACCOUNT_NAME[p]}: ${B.excludedWhy(doc, b, p)}. This caption is not checked.</p>` : '';
  return html`<section class="page ap-page" aria-labelledby="ap-h">
    <div class="page-head"><div><div class="eyebrow"><a href="#/approve">Approve</a> · <a href="#/b/${b.slug}">${b.name}</a></div><h1 id="ap-h">${f.title}</h1>
      <p class="ap-for small">${raw(logoTile(b, 'ap-logo-sm'))}<span>Approving for <strong>${b.name}</strong> only. A video’s brand is set once and never changed, so there is no brand picker.</span></p></div></div>
    ${raw(demo ? html`<p class="note">${W.demo}</p>` : '')}
    <div class="ap-grid">
      <aside class="card ap-side" aria-label="Preview">
        <div class="ap-prev"><div class="ap-frame" style="--h:${f.cover?.hue || 0}" role="img" aria-label="${`Preview placeholder: the designed cover, ${f.cover?.text || f.title}`}">
          <span class="ap-frame-tag">${B.coverTag(b, f)}</span>
          <span class="ap-frame-t">${f.cover?.text || f.title}</span><span class="ap-frame-len">${clock(f.lengthSec)}</span></div>
        <p class="xs muted ap-center">${f.example || !f.videoId ? W.noFile : ''}${raw(f.source === 'studio' && f.videoId ? html` <a href="#/studio/${f.videoId}">Open it in Studio</a>` : '')}</p></div>
        <div class="ap-about"><dl class="kv">
          <dt>Length</dt><dd>${clock(f.lengthSec)}</dd>
          <dt>From</dt><dd>${SOURCE_WORDS[f.source] || '—'}${f.fileName ? `: ${f.fileName}` : ''}</dd>
          <dt>Made</dt><dd>${timeIn(f.madeAt, tz)}</dd>
          <dt>Series</dt><dd>${seriesWords(f.series)}</dd>
          <dt>AI voice</dt><dd>${yesNo(f.aiVoice)}</dd>
          <dt>AI pictures</dt><dd>${yesNo(f.aiVisuals)}</dd>
          ${raw(f.year != null ? html`<dt>Games year</dt><dd>${f.year}</dd>` : '')}
          ${raw(f.paid ? html`<dt>Paid link</dt><dd>Yes</dd>` : '')}
        </dl>
        ${raw(factsHtml(b, f))}</div>
      </aside>
      <div class="ap-work">
        <section class="card sec" aria-labelledby="ap-cap-h">
          <div class="sec-h"><div><h2 id="ap-cap-h">Captions, one per platform</h2><p class="sub">${f.demo || f.draftedBy === 'demo' ? W.drafts : 'Edit freely. Each change is saved in this browser.'}</p></div></div>
          <div class="ap-caps">${raw(cols.map(([p, fields]) => html`<div class="ap-cap-col"><h3 class="ap-h3"><span class="ap-pf">${PLATFORM_SHORT[p]}</span>${B.ACCOUNT_NAME[p]}</h3>${raw(exNote(p))}
            ${raw(fields.map(x => html`<label class="ap-lab small" for="ap-c-${x.k}">${x.label}</label>
              <textarea class="input ap-ta" id="ap-c-${x.k}" data-cap="${x.k}" rows="${x.rows}" aria-describedby="ap-n-${x.k} ap-p-${x.k}" spellcheck="true">${capValue(f.captions, x.k)}</textarea>
              <p class="xs ap-count" id="ap-n-${x.k}" data-count="${x.k}"></p><p class="xs ap-bad ap-fieldfix" id="ap-p-${x.k}" data-fix="${x.k}" hidden></p>`).join(''))}</div>`).join(''))}</div>
        </section>
        <section class="card sec" aria-labelledby="ap-chk-h">
          <div class="sec-h"><div><h2 id="ap-chk-h">Safety check</h2><p class="sub">${B.RULE_NAMES[b.rules] || b.rules}. It runs again as you edit.</p></div><div class="right" data-slot="chk-state"></div></div>
          <ul class="ap-checks" data-slot="checks"></ul><p class="xs faint" data-slot="note"></p>
        </section>
        <section class="card sec" aria-labelledby="ap-where-h">
          <div class="sec-h"><div><h2 id="ap-where-h">Where and when</h2><p class="sub">In ${b.name}’s time zone: ${B.tzWords(tz)}. Only this brand’s accounts.</p></div></div>
          <div class="ap-where" data-slot="where"></div>
          <p class="small muted">${W.auto}</p>
        </section>
        <section class="card sec ap-go" aria-label="Approve or reject">
          <div class="ap-go-row"><button class="btn btn-primary btn-lg" type="button" data-act="approve" aria-describedby="ap-go-why">Approve</button>
            <p class="small" id="ap-go-why" data-slot="why"></p></div>
          <div class="ap-go-row ap-reject"><p class="small muted">${W.notApproved}</p><button class="btn btn-ghost" type="button" data-act="reject">Reject</button></div>
        </section>
      </div>
    </div>
  </section>`;
}

/* ---------- live parts (counters, check, where and when, the Approve button) ---------- */
function screenCaptions(root, f) {
  const v = (k) => root.querySelector(`[data-cap="${k}"]`)?.value ?? capValue(f.captions, k);
  return { youtube: { title: v('yt-title'), description: v('yt-desc') }, tiktok: v('tiktok'), instagram: v('instagram') };
}
/** Everything the live parts show, from the deciding functions only. */
function stateOf(doc, f, b, caps, now = Date.now()) {
  const targets = B.approveTargets(doc, f, now), off = offOf(f.id);
  const on = targets.filter(t => t.state === 'ready' && !off.has(t.platform));
  const accountIds = on.map(t => t.account.id);
  return { targets, on, accountIds, counts: B.captionCounts(caps), check: B.safetyCheck(b, f, caps, { doc, accountIds, now }) };
}
/** Replace a slot's markup only when it changed, and keep keyboard focus on the same control. */
function put(node, markup) {
  if (!node || node.innerHTML === markup) return;
  const a = document.activeElement, key = node.contains(a) ? (a.dataset.tick && `[data-tick="${a.dataset.tick}"]`) || (a.dataset.send && `[data-send="${a.dataset.send}"]`) : '';
  node.innerHTML = markup;
  if (key) node.querySelector(key)?.focus({ preventScroll: true });
}
/** Why Approve is still off: the first open line's own fix, or the tick it waits for (never a line's passing words). */
function notYet(check) {
  const l = check.lines.find(x => !x.ok); if (!l) return '';
  return `The safety check has not passed yet. ${l.tick ? `Tick: “${l.words}”.` : `Fix: ${l.fix}`}`;
}
function checksMarkup(check) {
  return check.lines.map(l => l.remind
    ? html`<li class="ap-line is-remind"><span class="ap-word ap-remind">${W.remind}</span><span>${l.words}<span class="xs faint ap-only"> ${W.remindOnly}</span></span></li>`
    : l.tick
    ? html`<li class="ap-line ${l.ok ? 'is-ok' : 'is-todo'}"><label class="ap-tick"><input type="checkbox" data-tick="${l.id}" ${raw(l.ok ? 'checked' : '')}>
        <span>${l.words}<span class="xs faint ap-only"> ${W.tickOnly}</span></span></label></li>`
    : html`<li class="ap-line ${l.ok ? 'is-ok' : 'is-stop'}"><span class="ap-word ${l.ok ? 'ap-ok' : 'ap-bad'}">${l.ok ? 'OK' : 'Stop'}</span>
        <span>${l.words}${raw(l.ok ? '' : html`<span class="ap-fix"><strong>Fix:</strong> ${l.fix}</span>`)}</span></li>`).join('');
}
function whereMarkup(st, f) {
  const off = offOf(f.id);
  return st.targets.map(t => {
    const ready = t.state === 'ready', on = ready && !off.has(t.platform), name = B.ACCOUNT_NAME[t.platform];
    return html`<div class="ap-where-row ${on ? '' : 'is-off'}" data-p="${t.platform}">
      <span class="ap-pf">${PLATFORM_SHORT[t.platform]}</span>
      <div class="ap-where-t">${raw(t.state === 'personal' ? html`<b>${t.label}</b>` : html`<b>${name}</b> <span class="ap-handle">${t.shown || 'Not added'}</span>`)}
        <p class="small ${ready && !t.moved ? '' : 'ap-warn'}">${t.words}</p>
        ${raw(ready ? html`<p class="xs muted">Visibility: you choose when you post it${t.platform === 'youtube' ? '. Made for kids: set it to No when you post it' : ''}.</p>` : '')}</div>
      <label class="ap-switch"><input type="checkbox" role="switch" data-send="${t.platform}" ${raw(on ? 'checked' : '')} ${raw(ready ? '' : 'disabled')}
        aria-label="${`Send to ${t.state === 'personal' ? t.label : `${name} ${t.shown || ''}`.trim()}`}"><span class="small">Send</span></label></div>`;
  }).join('');
}
function refresh(root, doc) {
  const id = root.dataset.fid, f = (doc.finished || []).find(x => x.id === id), b = f && B.brandById(doc, f.brandId);
  if (!f || !b) return;
  /* a caption changed elsewhere (another tab, a reload) shows here, unless he is typing in it or it is over its limit on screen */
  for (const x of CAP_FIELDS) {
    const ta = root.querySelector(`[data-cap="${x.k}"]`), saved = capValue(f.captions, x.k);
    if (ta && ta !== document.activeElement && ta.value !== saved && !B.captionCounts(screenCaptions(root, f))[x.count].over) ta.value = saved;
  }
  const st = stateOf(doc, f, b, screenCaptions(root, f));
  for (const x of CAP_FIELDS) {
    const c = st.counts[x.count], node = root.querySelector(`[data-count="${x.k}"]`);
    if (!node) continue;
    node.textContent = `${n0(c.len)} of ${n0(c.max)}${c.over ? ` · Too long by ${n0(c.len - c.max)}` : ''}`;
    node.classList.toggle('ap-bad', c.over);
    /* R71: a box is marked wrong when any failing safety line names it (brands.safetyCheck fields), not only when it is too long */
    const needs = [...new Set(st.check.lines.filter(l => !l.ok && l.id !== 'lengths' && l.needs?.[x.count]).map(l => l.needs[x.count]))], bad = c.over || needs.length > 0;
    root.querySelector(`[data-cap="${x.k}"]`)?.setAttribute('aria-invalid', String(bad));
    const fx = root.querySelector(`[data-fix="${x.k}"]`);
    if (fx) { const t = needs.length ? `Safety check: ${needs.join('; ')}.` : ''; if (fx.textContent !== t) fx.textContent = t; fx.hidden = !t; }
  }
  put(root.querySelector('[data-slot="checks"]'), checksMarkup(st.check));
  put(root.querySelector('[data-slot="note"]'), esc(st.check.note));
  const todo = st.check.lines.filter(l => !l.ok).length;
  put(root.querySelector('[data-slot="chk-state"]'), st.check.ok ? '<span class="chip chip-ok"><i aria-hidden="true"></i>Passed</span>' : `<span class="chip chip-bad"><i aria-hidden="true"></i>${todo} to fix or tick</span>`);
  put(root.querySelector('[data-slot="where"]'), whereMarkup(st, f));
  const btn = root.querySelector('[data-act="approve"]'), n = st.on.length;
  btn.textContent = `Approve for ${n} ${n === 1 ? 'account' : 'accounts'}`;
  btn.disabled = !st.check.ok || !n;
  const why = !n ? 'Choose at least one account.' : !st.check.ok ? notYet(st.check) : 'Next you see every account and time before anything is approved.';
  put(root.querySelector('[data-slot="why"]'), esc(why));
}

/* ---------- wiring ---------- */
function wire(root, ctx) {
  const { store, go, toast } = ctx, A = store.ACTIONS, doc = () => store.get();
  const cur = () => { const f = (doc().finished || []).find(x => x.id === root.dataset.fid); return { f, b: f && B.brandById(doc(), f.brandId) }; };
  root.addEventListener('input', (e) => {
    const k = e.target.dataset?.cap; if (!k) return;
    const { f } = cur(); if (!f) return;
    const x = CAP_FIELDS.find(y => y.k === k), caps = screenCaptions(root, f);
    /* over its limit it is not saved (the saved caption would be cut short); the counter and the check say so */
    if (!B.captionCounts(caps)[x.count].over) {
      const patch = k === 'yt-title' ? { youtube: { title: e.target.value } } : k === 'yt-desc' ? { youtube: { description: e.target.value } } : { [k]: e.target.value };
      const r = A.setCaptions(f.id, patch); if (r) toast(r, { kind: 'bad' });
    }
    refresh(root, doc());
  });
  root.addEventListener('change', (e) => {
    const t = e.target, { f } = cur(); if (!f) return;
    if (t.dataset?.tick) { const r = A.tickCheck(f.id, t.dataset.tick, t.checked); if (r) toast(r, { kind: 'bad' }); refresh(root, doc()); }
    else if (t.dataset?.send) { const off = offOf(f.id); if (t.checked) off.delete(t.dataset.send); else off.add(t.dataset.send); refresh(root, doc()); }
  });
  root.addEventListener('click', (e) => {
    const act = e.target.closest?.('[data-act]')?.dataset.act; if (!act) return;
    const { f, b } = cur();
    if (act === 'assign') {
      /* R71: no brand is picked at first, and the brand (set for good) is confirmed by name; Go back is first (Escape) */
      const msg = root.querySelector('#ap-pick-msg'), say = (t) => { if (msg) msg.textContent = t; };
      if (!f) { say(W.gone); return; }
      const pick = B.brandById(doc(), root.querySelector('#ap-brand')?.value || '');
      if (!pick) { say(W.chooseBrand); root.querySelector('#ap-brand')?.focus(); return; }
      say('');
      dialog({ title: `Give it to ${pick.name}?`, body: html`<p>“${f.fileName || f.title}” goes to <strong>${pick.name}</strong> for good. A brand is set once and never changed: this video can only ever go to ${pick.name}’s accounts.</p>`,
        actions: [{ label: 'Go back' }, { label: `Yes, give it to ${pick.name}`, primary: true, run: () => {
          const r = A.assignBrand(f.id, pick.id);
          if (r) { say(r); toast(r, { kind: 'bad' }); }
        } }] });
      return;
    }
    if (!f || !b) return;
    if (act === 'approve') {
      const st = stateOf(doc(), f, b, screenCaptions(root, f)), text = B.approvalWords(doc(), f, st.on), ids = st.accountIds;
      if (!st.check.ok || !ids.length) { toast(!ids.length ? 'Choose at least one account.' : notYet(st.check), { kind: 'bad' }); return; }
      /* R72: the same words, laid out as one decision: who and what, one line per account, then the time zone once */
      const al = B.approvalLines(doc(), f, st.on);
      dialog({ title: 'Approve this video?', body: html`<div class="ap-confirm"><p>${al.head}</p><ul class="ap-confirm-list">${raw(al.rows.map(r => html`<li>${r}</li>`).join(''))}</ul>${raw(al.skipped.length ? html`<ul class="ap-confirm-skip small">${raw(al.skipped.map(r => html`<li>${r}</li>`).join(''))}</ul>` : '')}<p>${al.foot}</p></div><p class="small muted">Tubeline saves these exact words, the captions and the check with your approval.</p>`,
        actions: [{ label: 'Go back' }, { label: 'Yes, approve', primary: true, run: () => {
          const r = A.approveForBrand(f.id, { accountIds: ids, text });
          if (r) { toast(r, { kind: 'bad' }); return; }
          /* R73: the brand page he lands on says what was approved, from the saved approval (brands.approvedNotice) */
          sendOff.delete(f.id); toast(W.approved, { kind: 'ok' }); go(`#/b/${b.slug}?approved=${encodeURIComponent(f.id)}`);
        } }] });
    }
    if (act === 'reject') {
      dialog({ title: 'Reject this video?', body: html`<p>“${f.title}” is removed from ${b.name}’s queue. It is not sent back.</p>`,
        actions: [{ label: 'Keep it' }, { label: 'Reject and remove', primary: true, run: () => {
          const r = A.rejectFinished(f.id);
          if (r) { toast(r, { kind: 'bad' }); return; }
          sendOff.delete(f.id); toast('Rejected and removed.', { kind: 'ok' }); go('#/approve');
        } }] });
    }
  });
}

/** Which page this is, so a store change repaints in place when the page is the same and redraws it when it is not. */
function keyOf(doc, params) {
  const id = params[0]; if (!id) return 'list';
  const f = (doc.finished || []).find(x => x.id === id);
  if (!f || f.state !== 'waiting') return 'gone:' + id;
  return B.brandById(doc, f.brandId) ? 'video:' + id : 'pick:' + id;
}
function paint(el, ctx) {
  const doc = ctx.doc, key = keyOf(doc, ctx.params), id = ctx.params[0];
  const f = id && (doc.finished || []).find(x => x.id === id), b = f && B.brandById(doc, f.brandId);
  const markup = key === 'list' ? listHtml(doc) : key.startsWith('gone') ? goneHtml() : key.startsWith('pick') ? pickHtml(doc, f) : detailHtml(doc, f, b);
  el.dataset.key = key; el.dataset.fid = id || '';
  el.innerHTML = markup;
  if (key.startsWith('video')) refresh(el, doc);
}

export default {
  title: 'Approve',
  render(el, ctx) {
    const root = document.createElement('div'); root.className = 'ap-root'; el.append(root);
    wire(root, ctx); paint(root, ctx);
  },
  update(el, ctx) {
    const root = el.querySelector('.ap-root'); if (!root) return;
    const key = keyOf(ctx.doc, ctx.params);
    if (key !== root.dataset.key) { paint(root, ctx); return; }
    if (key.startsWith('video')) { refresh(root, ctx.doc); return; }
    /* list, gone and pick pages: redraw only when the words changed (the engines commit often; focus stays put) */
    const tmp = document.createElement('div'); paint(tmp, ctx);
    if (tmp.innerHTML !== root.innerHTML && !(key.startsWith('pick') && root.contains(document.activeElement))) {
      const sel = root.querySelector('#ap-brand')?.value, msg = root.querySelector('#ap-pick-msg')?.textContent;   /* his pick survives a redraw */
      root.innerHTML = tmp.innerHTML;
      const s2 = root.querySelector('#ap-brand'); if (s2 && sel) s2.value = sel;
      const m2 = root.querySelector('#ap-pick-msg'); if (m2 && msg) m2.textContent = msg;
    }
  }
};

/** Self check: the screen's words come from brands.js, and it never offers Save or a download. */
export async function selfCheck() {
  const pass = [], fail = [], ok = (c, m) => (c ? pass : fail).push(m);
  try {
    const C = await import('../contracts.js'), F = await import('../fixtures.js'), d = C.migrate(F.demoWorkspace()), now = Date.now();
    const f = d.finished.find(x => x.id === 'fin_ug_43'), b = B.brandById(d, f.brandId);
    const m = detailHtml(d, f, b);
    ok(!/download|Save to/i.test(m) && !/download|Save to/i.test(listHtml(d)), 'no Save and no download on Approve');
    ok(m.includes(W.auto) && m.includes(W.notApproved) && m.includes(W.noFile), 'the honest sentences are on the screen');
    ok(keyOf(d, ['fin_none_1402']).startsWith('pick') && keyOf(d, ['nope']).startsWith('gone') && keyOf(d, ['fin_ug_43']).startsWith('video') && keyOf(d, []) === 'list', 'routes: list, pick its brand, gone, one video');
    const st = stateOf(d, f, b, f.captions, now);
    ok(st.on.length === 3 && B.approvalWords(d, f, st.on).split('@').length === 4, 'all three ready accounts are on by default and the confirmation names them');
    const lh = listHtml(d); ok(lh.indexOf('Not assigned') > 0 && lh.includes('export_1402.mp4') && lh.indexOf('Untold Games') < lh.indexOf('Home Fit'), 'the list: Not assigned first, then brands in growth order');
    ok(listHtml({ ...d, finished: [] }).includes(W.empty), 'empty list words');
    { const ph = pickHtml(d, d.finished.find(x => x.id === 'fin_none_1402'));
      ok(/<option value="" selected>Choose a brand<\/option>/.test(ph) && !/<option value="brand[^"]*" selected/.test(ph), 'R71: Pick its brand starts with no brand picked'); }
    ok(/FAN-MADE/.test(m) && !/FAN-MADE/.test(detailHtml(d, { ...f, facts: [] }, b)) && !/SOURCES ON SCREEN/.test(m), 'R71: the preview tag comes from brands.coverTag');
    { const cm = checksMarkup(B.safetyCheck(b, f, f.captions));
      ok(/Reminder<\/span><span>When you post it, switch on/.test(cm) && !/>OK<\/span>\s*<span>The AI label/.test(cm), 'R71: the AI label is a reminder, never a passed line'); }
    ok(listHtml(d).includes(B.approvalCounts(d).words) && /no brand yet/.test(listHtml(d)), 'R71: the list counts what can be approved apart from what has no brand');
    ok(timeIn(st.on[0].at, b.timeZone).startsWith(B.whenWords(st.on[0].at, b.timeZone)) && st.on[0].words.startsWith(B.whenWords(st.on[0].at, b.timeZone)), 'R71: times read as brands.whenWords everywhere on this screen');
  } catch (e) { fail.push('approve self check stopped: ' + (e?.stack || e)); }
  return { ok: !fail.length, pass, fail };
}
