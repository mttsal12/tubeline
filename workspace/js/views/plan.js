/* Channel plan: the public guide's 10-week plan, tickable, in the workspace (builder A).
 * Content comes from ../source/data.js (window.DATA), loaded once as a classic script. Step ids are stable forever,
 * so ticks saved by the public guide (migrated in contracts.js) line up.
 */
import { html, raw, esc, chip } from '../ui.js';
import { ICONS, weekNow } from '../shell.js';

let guideP = null;
/** Load the guide once. Resolves to window.DATA, or null if it cannot be loaded. */
export function loadGuide() {
  if (window.DATA) return Promise.resolve(window.DATA);
  if (guideP) return guideP;
  guideP = new Promise((res) => {
    const s = document.createElement('script'); s.src = '../data.js'; s.async = true;
    s.onload = () => res(window.DATA || null);
    s.onerror = () => { guideP = null; res(null); };
    document.head.append(s);
  });
  return guideP;
}
export function allWeeks(D) { return (D?.phases || []).flatMap(p => p.weeks.map(w => ({ ...w, phase: p }))); }
export function weekStats(w, ticks) { const done = w.tasks.filter(t => ticks[t.id]).length; return { done, total: w.tasks.length, pct: w.tasks.length ? done / w.tasks.length : 0 }; }
/** First unticked step: in the current week first, then the earliest week with one left. */
export function nextStep(D, doc) {
  const weeks = allWeeks(D), ticks = doc.plan.ticks || {}, n = weekNow(doc).n;
  const cw = weeks.find(w => w.n === n);
  const pick = (w) => w && w.tasks.find(t => !ticks[t.id]) ? { week: w, task: w.tasks.find(t => !ticks[t.id]) } : null;
  return pick(cw) || weeks.map(pick).find(Boolean) || null;
}

/** The plan's own pace: most weeks ask for 2 uploads (week 9 asks for 3). */
export const PLAN_PACE = 2;
const ups = (n) => `${n} ${n === 1 ? 'upload' : 'uploads'} a week`;
/** The owner's weekly upload target, from their setup answer (0 = not answered). */
export const ownerPace = (doc) => Number(doc.profile.cadencePerWeek) || 0;
/** An upload step is one whose title starts with "Publish". */
const isUploadStep = (t) => /^Publish\b/.test(t.t);
/** One true sentence comparing the owner's pace with the plan's. */
export function paceWords(doc) {
  const n = ownerPace(doc);
  if (!n) return `Upload pace not answered yet. This plan assumes ${PLAN_PACE} uploads a week in most weeks.`;
  if (n === PLAN_PACE) return `Your pace: ${ups(n)}, the same as this plan assumes in most weeks.`;
  return `Your pace: ${ups(n)}; this plan assumes ${PLAN_PACE} in most weeks. The weekly steps stay the same; your upload target is ${n} a week.`;
}

function taskHtml(t, ticks, target = 0) {
  const on = !!ticks[t.id], cid = 'tk-' + t.id;
  return html`<li class="task${on ? ' ticked' : ''}" id="step-${t.id}">
    <input type="checkbox" class="check" id="${cid}" data-tick="${t.id}" ${raw(on ? 'checked' : '')} aria-describedby="${cid}-m">
    <div>
      <label class="task-t" for="${cid}">${t.t}</label>
      <div class="task-meta" id="${cid}-m">${raw(chip('Time: ' + (t.time || '—'), 'idle'))}${raw(chip('Cost: ' + (t.cost || '—'), 'idle'))}${raw(on ? chip('Done', 'ok') : '')}${raw(target ? chip(`Your upload target: ${ups(target)}`, 'info') : '')}</div>
      ${raw(t.steps?.length ? html`<details><summary>How to do it (${t.steps.length} steps)</summary><ol>${t.steps.map(s => raw(html`<li>${s}</li>`))}</ol>${raw(t.tip ? html`<p class="tip"><strong>Tip:</strong> ${t.tip}</p>` : '')}</details>` : '')}
    </div></li>`;
}
function weekHtml(w, doc, now, open, target) {
  const ticks = doc.plan.ticks || {}, s = weekStats(w, ticks);
  const state = s.done === s.total ? 'done' : w.n === now ? 'now' : '';
  const label = w.n === now ? 'This week' : s.done === s.total ? 'Complete' : w.n < now ? 'Catch up' : 'Coming up';
  const kind = w.n === now ? 'info' : s.done === s.total ? 'ok' : w.n < now ? 'warn' : 'idle';
  return html`<details class="week card${raw(state ? ' ' + state : '')}" data-week="${w.n}" ${raw(open ? 'open' : '')} style="padding:0">
    <summary>
      <span class="wk-n" aria-hidden="true">${w.n}</span>
      <span><span class="wk-t">Week ${w.n}: ${w.title}</span><span class="wk-g" style="display:block">${w.goal}</span></span>
      <span class="wk-end">${raw(chip(label, kind))}<span class="small faint num">${s.done}/${s.total}</span><span class="prog" role="progressbar" aria-label="Week ${w.n} progress" aria-valuemin="0" aria-valuemax="${s.total}" aria-valuenow="${s.done}"><i style="transform:scaleX(${s.pct})"></i></span>${raw(ICONS.down.replace('<svg', '<svg class="chev"'))}</span>
    </summary>
    <ul class="tasks" style="list-style:none;margin:0">${w.tasks.map(t => raw(taskHtml(t, ticks, t.id === target ? ownerPace(doc) : 0)))}</ul>
  </details>`;
}

function paint(el, ctx, D) {
  const doc = ctx.doc, wk = weekNow(doc), weeks = allWeeks(D), ticks = doc.plan.ticks || {};
  const total = weeks.reduce((a, w) => a + w.tasks.length, 0), done = weeks.reduce((a, w) => a + weekStats(w, ticks).done, 0);
  const openSet = new Set(Object.keys(el._open || {}).length ? Object.keys(el._open).map(Number) : [wk.n]);
  // the owner's weekly target sits on the first upload step of this week (or of the next week that has one)
  const tw = weeks.find(w => w.n >= wk.n && w.tasks.some(isUploadStep)), target = ownerPace(doc) && tw ? tw.tasks.find(isUploadStep).id : '';
  const focusWeek = Number(ctx.query.week) || 0; if (focusWeek) openSet.add(focusWeek);
  el.innerHTML = html`<section class="page" aria-labelledby="plan-h">
    <div class="page-head"><div><div class="eyebrow">Your 10 weeks</div><h1 id="plan-h">Channel plan</h1><p class="muted">${D.planIntro}</p></div>
      <div class="card plan-sum" style="display:grid;gap:8px">
        <div class="row-flex" style="justify-content:space-between"><strong>${wk.started ? `Week ${wk.n} of 10` : 'Not started yet'}</strong><span class="small muted num">${done} of ${total} steps</span></div>
        <div class="prog" role="progressbar" aria-label="Whole plan progress" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="transform:scaleX(${total ? done / total : 0})"></i></div>
        <dl class="plan-you">
          <dt>Your goal <span class="faint">(your answer)</span></dt><dd>${doc.profile.goal || 'Not answered yet'}</dd>
          <dt>Uploads</dt><dd>${paceWords(doc)}</dd>
        </dl>
        <a class="xs" href="#/settings">Change these in Settings</a>
        <span class="xs faint">${wk.started ? `Started ${new Date(doc.plan.start + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Your plan starts the day you tick your first step.'}</span>
      </div></div>
    ${D.phases.map(p => raw(html`<section class="phase" aria-label="${p.name}">
      <div class="phase-h"><h2>${p.name}</h2><p class="muted small">${p.sub}</p></div>
      ${p.weeks.map(w => raw(weekHtml(w, doc, wk.n, openSet.has(w.n), target)))}
    </section>`))}
  </section>`;
  if (focusWeek) el.querySelector(`[data-week="${focusWeek}"]`)?.scrollIntoView({ block: 'start' });
}

function wire(el, ctx) {
  el.addEventListener('change', (e) => {
    const c = e.target.closest('[data-tick]'); if (!c) return;
    el._focus = c.id; ctx.store.ACTIONS.tickPlan(c.dataset.tick, c.checked);
  });
  el.addEventListener('toggle', (e) => {
    const d = e.target; if (!d.matches?.('details.week')) return;
    el._open ||= {}; const n = d.dataset.week; if (d.open) el._open[n] = 1; else delete el._open[n];
    if (!Object.keys(el._open).length) el._open['0'] = 1;   // remember "all closed"
  }, true);
}

export default {
  title: 'Channel plan',
  render(el, ctx) {
    const root = document.createElement('div'); el.append(root);   // listeners live on root and die with it
    root.innerHTML = '<section class="page"><div class="card" aria-busy="true"><p class="muted">Loading your 10-week plan…</p></div></section>';
    wire(root, ctx);
    loadGuide().then(D => {
      if (!root.isConnected) return;
      if (!D) { root.innerHTML = '<section class="page"><div class="card empty"><h1>Plan could not load</h1><p>The guide file did not arrive. Check your connection, then try again.</p><button class="btn btn-primary" type="button" data-retry>Try again</button></div></section>'; root.querySelector('[data-retry]').onclick = () => location.reload(); return; }
      paint(root, ctx, D);
    });
  },
  update(el, ctx, why) {
    const root = el.firstElementChild;
    if (!root || !window.DATA || why === 'status' || why === 'audit') return;
    const y = scrollY, f = root._focus;
    root._open = {}; root.querySelectorAll('details.week').forEach(d => { if (d.open) root._open[d.dataset.week] = 1; });
    if (!Object.keys(root._open).length) root._open['0'] = 1;
    paint(root, { ...ctx, query: {} }, window.DATA);
    scrollTo(0, y);
    if (f) document.getElementById(f)?.focus({ preventScroll: true });
  }
};
