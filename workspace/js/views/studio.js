/* Studio (builder A): the production queue grouped by stage, and a video's three takes with per-stage status.
 * Playable cuts, retries and approval are not built yet; this screen says so plainly instead of faking them.
 */
import { html, raw, chip, demoBadge, thumb, when, money } from '../ui.js';
import { ICONS, STAGE_WORDS, JOB_WORDS, VSTAGE_WORDS } from '../shell.js';
import { STAGES } from '../contracts.js';

const GROUPS = [
  ['review', 'Ready to review', 'Takes are finished or close. Pick one to approve.'],
  ['producing', 'Producing', 'Takes are being made, stage by stage.'],
  ['draft', 'Drafts', 'Ideas you chose, waiting to start production.'],
  ['idea', 'Ideas', 'Saved ideas not yet drafted.'],
  ['approved', 'Approved', 'A take is approved and waiting for a publish time.'],
  ['scheduled', 'Scheduled', 'Set to go out on YouTube.'],
  ['published', 'Published', 'Live on YouTube.']
];
const chev = () => raw(ICONS.chev.replace('<svg', '<svg class="chev"'));
export function takeStatus(t) {
  const st = STAGES.map(s => t.stages[s].status);
  if (st.some(s => s === 'failed')) return ['Stopped: needs you', 'bad'];
  if (st.some(s => s === 'needs_you')) return ['Needs you', 'warn'];
  if (st.every(s => s === 'done')) return ['Ready to review', 'ok'];
  if (st.some(s => s === 'running')) return ['Working', 'info'];
  if (st.some(s => s === 'done')) return ['Paused between stages', 'idle'];
  return ['Not started', 'idle'];
}
const pipe = (t) => raw(`<span class="pipe" aria-hidden="true">${STAGES.map(s => `<i class="${t.stages[s].status}"></i>`).join('')}</span>`);
const dur = (s) => s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '';

function listHtml(doc) {
  const vids = doc.videos;
  const sub = (v) => {
    if (v.stage === 'scheduled') return `Goes out ${when(v.scheduledFor, doc)}`;
    if (v.stage === 'published') return `Published ${when(v.publishedAt, doc)}`;
    if (!v.variants.length) return `${v.format === 'short' ? 'Short' : 'Long video'} · no takes yet`;
    const ready = v.variants.filter(t => takeStatus(t)[1] === 'ok').length;
    return `${v.format === 'short' ? 'Short' : 'Long video'} · ${ready} of ${v.variants.length} takes ready`;
  };
  const groups = GROUPS.map(([k, l, d]) => ({ k, l, d, items: vids.filter(v => v.stage === k) })).filter(g => g.items.length);
  return html`<div class="page">
    <div class="page-head"><div><div class="eyebrow">Studio</div><h1>Production</h1><p class="muted">Every video from chosen idea to finished take. Each video gets three different takes; you approve one.</p></div>${raw(vids.some(v => v.demo) ? demoBadge() : '')}</div>
    ${raw(groups.length ? html`<div class="rows">${groups.map(g => raw(html`<div class="group-h" role="heading" aria-level="2">${g.l} <span class="count">· ${g.items.length}</span><span class="faint small" style="font-weight:400;margin-left:auto">${g.d}</span></div>
      ${g.items.map(v => { const [w, k] = VSTAGE_WORDS[v.stage]; return raw(html`<a class="row" href="#/studio/${v.id}">${raw(thumb(v.thumb, v.title))}<span><span class="row-t">${v.title}</span><span class="row-s" style="display:block">${sub(v)}</span></span><span class="row-end">${raw(chip(w, k))}${chev()}</span></a>`); })}`))}</div>`
      : html`<div class="card empty"><span class="em-ic">${raw(ICONS.studio)}</span><h2>No videos yet</h2><p>Pick an idea in Research and press Proceed to production. Its three takes will appear here.</p><a class="btn btn-primary" href="#/research">Go to Research</a></div>`)}
    <p class="note">${raw(ICONS.info)}<span><strong>Not available yet:</strong> watching the takes, retrying a single failed stage, feedback on each take and Approve this take. This screen already shows the real status of every stage.</span></p>
  </div>`;
}

function detailHtml(doc, v, q) {
  const [w, k] = VSTAGE_WORDS[v.stage], el = doc.connections.elevenlabs;
  const takeCard = (t) => {
    const [tw, tk] = takeStatus(t), hl = q.take === t.id;
    return html`<article class="card take${hl ? ' sel' : ''}" id="take-${t.id}" tabindex="-1" aria-labelledby="th-${t.id}" ${raw(hl ? 'aria-current="true"' : '')}>
      <div class="take-h"><span class="take-l" aria-hidden="true">${t.label}</span><div style="min-width:0"><h3 id="th-${t.id}">Take ${t.label}${raw(hl ? ' <span class="chip chip-info" style="margin-left:6px"><i aria-hidden="true"></i>Selected</span>' : '')}</h3><div class="small muted">${t.angle || 'Angle not written yet'}</div></div></div>
      <div class="row-flex" style="justify-content:space-between">${raw(chip(tw, tk))}<span class="small faint">${t.media.durationSec ? `Cut length ${dur(t.media.durationSec)}` : 'No cut yet'}</span></div>
      ${pipe(t)}
      <ul class="stages" aria-label="Stages for take ${t.label}">${STAGES.map(s => { const st = t.stages[s], [sw, sk] = JOB_WORDS[st.status];
        return raw(html`<li><span>${STAGE_WORDS[s]}${raw(st.error ? html`<span class="err">${st.error}${st.attempts ? ` · ${st.attempts} ${st.attempts === 1 ? 'try' : 'tries'}` : ''}</span>` : '')}</span>${raw(chip(sw, sk))}</li>`); })}</ul>
      ${raw(STAGES.filter(s => t.stages[s].status === 'failed').map(s => { const needVoice = s === 'narration' && el.status !== 'connected', rid = `why-${t.id}-${s}`;
        return html`<div class="retry"><button type="button" class="btn btn-ghost btn-sm" aria-disabled="true" aria-describedby="${rid}" data-noop>Retry ${STAGE_WORDS[s].toLowerCase()}</button>
          <p class="small muted" id="${rid}">${raw(needVoice ? html`Connect ElevenLabs first: narration needs a voice. <a href="#/settings/connections">Connect ElevenLabs</a>` : 'Retrying a single stage is not available yet.')}</p></div>`; }).join(''))}
    </article>`;
  };
  return html`<div class="page">
    <nav aria-label="Breadcrumb" class="small"><a href="#/studio">Studio</a> <span class="faint">/</span> <span class="muted">${v.title}</span></nav>
    <div class="hero" style="grid-template-columns:minmax(0,1fr) minmax(0,320px);align-items:start">
      <div class="stack"><div class="row-flex">${raw(chip(w, k))}${raw(v.demo ? demoBadge() : '')}</div><h1>${v.title}</h1>
        <p class="muted">${v.format === 'short' ? 'Short' : 'Long video'} · ${v.variants.length ? `${v.variants.length} takes` : 'no takes yet'} · spend so far ${money(v.cost)}</p></div>
      ${raw(thumb(v.thumb, v.title, 'lg'))}
    </div>
    ${raw(v.variants.length ? html`<section class="sec" aria-labelledby="st-takes"><div class="sec-h"><div><h2 id="st-takes">Three takes</h2><div class="sub">Each take has its own hook, structure and look. A failed stage stops only its own take.</div></div></div>
      <div class="takes">${v.variants.map(t => raw(takeCard(t)))}</div></section>`
      : html`<div class="card empty"><span class="em-ic">${raw(ICONS.studio)}</span><h2>No takes yet</h2><p>${v.stage === 'published' || v.stage === 'scheduled' ? 'This video was made before takes were tracked in Tubeline.' : 'Takes start when you send an idea to production, which is not available yet.'}</p></div>`)}
    <p class="note">${raw(ICONS.info)}<span><strong>Watching takes is not available yet.</strong> When it is, you will watch all three takes here, compare them side by side, leave thumbs up or down, and approve one. Nothing is published without your approval.</span></p>
  </div>`;
}

export default {
  title: 'Studio',
  render(el, ctx) {
    const root = document.createElement('div'); el.append(root);
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-noop]'); if (b) { e.preventDefault(); ctx.toast(document.getElementById(b.getAttribute('aria-describedby'))?.textContent || 'Not available yet.', { kind: 'warn' }); } });
    const id = ctx.params[0];
    if (!id) { root.innerHTML = listHtml(ctx.doc); return; }
    const v = ctx.doc.videos.find(x => x.id === id);
    root.innerHTML = v ? detailHtml(ctx.doc, v, ctx.query)
      : html`<div class="page"><div class="card empty"><h1>Video not found</h1><p>It may have been removed, or the link is old.</p><a class="btn btn-primary" href="#/studio">Back to Studio</a></div></div>`;
    if (v && ctx.query.take) setTimeout(() => { const t = document.getElementById('take-' + ctx.query.take); if (t) { t.scrollIntoView({ block: 'center' }); t.focus({ preventScroll: true }); } }, 60);
  }
};
