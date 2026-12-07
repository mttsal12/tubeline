/* Studio (builder A): the production queue grouped by stage, and a video's three takes with per-stage status.
 * Playable cuts, retries and approval are not built yet; this screen says so plainly instead of faking them.
 */
import { html, raw, chip, demoBadge, thumb, when, money, rel } from '../ui.js';
import { ICONS, decorThumb, isDemoSample, ago, uploadHold, STAGE_WORDS, JOB_WORDS, VSTAGE_WORDS, isQueued, isOpenDraft, videoBucket, draftLink, videoChip, videoRowLink } from '../shell.js';
import { STAGES } from '../contracts.js';

const GROUPS = [
  ['review', 'Ready to review', 'Takes are finished or close. Pick one to approve.'],
  ['producing', 'Producing', 'Takes are being made, stage by stage.'],
  ['queued', 'Queued for production', 'You asked for three takes. Video making is not switched on yet, so nothing is being made or spent.'],
  ['draft', 'Drafts', 'Ideas you saved. Continue them in Research when you are ready.'],
  ['idea', 'Ideas', 'Saved ideas not yet drafted.'],
  ['approved', 'Approved', 'A take is approved and waiting for a publish time.'],
  ['scheduled', 'Scheduled', 'Has a planned release time.'],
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
    if (v.stage === 'scheduled') return uploadHold(doc) ? `Planned for ${when(v.scheduledFor, doc)} · on hold: ${uploadHold(doc).toLowerCase()}` : `Goes out ${when(v.scheduledFor, doc)}`;
    if (v.stage === 'published') return `Published ${when(v.publishedAt, doc)}`;
    if (isQueued(v)) return `${v.format === 'short' ? 'Short' : 'Long video'} · asked for three takes ${ago(v.productionRequestedAt)}`;
    if (isOpenDraft(v)) return `${v.format === 'short' ? 'Short' : 'Long video'} · draft, not sent to production yet`;
    if (!v.variants.length) return `${v.format === 'short' ? 'Short' : 'Long video'} · no takes yet`;
    const ready = v.variants.filter(t => takeStatus(t)[1] === 'ok').length;
    return `${v.format === 'short' ? 'Short' : 'Long video'} · ${ready} of ${v.variants.length} takes ready`;
  };
  /* Pre-made demo samples sit in Producing and Ready to review. Say what they are, so they do not contradict the
   * queued videos, which say video making is not switched on. */
  const SAMPLE_D = { producing: (n) => `${n === 1 ? 'A pre-made demo sample that shows' : 'Pre-made demo samples that show'} how takes move through the stages. Nothing moves on; Tubeline is not making anything.`,
    review: (n) => `${n === 1 ? 'A pre-made demo sample that shows' : 'Pre-made demo samples that show'} what finished takes will look like. Tubeline did not make ${n === 1 ? 'it' : 'them'}.`,
    scheduled: (n) => `${n === 1 ? 'A demo record' : 'Demo records'} with a planned release time.`,
    published: (n) => `${n === 1 ? 'A demo record' : 'Demo records'} shown as published, not real uploads.` };
  const groups = GROUPS.map(([k, l, d]) => { const items = vids.filter(v => videoBucket(v) === k), allDemo = items.length && items.every(v => v.demo && !isQueued(v));
    return { k, l, d: allDemo && SAMPLE_D[k] ? SAMPLE_D[k](items.length) : d, items }; }).filter(g => g.items.length);
  const samples = vids.filter(isDemoSample).length, queued = vids.filter(isQueued).length;
  return html`<div class="page">
    <div class="page-head"><div><div class="eyebrow">Studio</div><h1>Production</h1><p class="muted">Every video from chosen idea to finished take. Each video gets three different takes; you approve one.</p></div>${raw(vids.some(v => v.demo) ? demoBadge() : '')}</div>
    ${raw(samples && queued ? html`<p class="note">${raw(ICONS.info)}<span><strong>Why some videos show progress and yours do not:</strong> ${samples === 1 ? 'the video marked “demo sample” is a pre-made example' : `the ${samples} videos marked “demo sample” are pre-made examples`} that came with the demo. Video making is not switched on yet, so the ${queued === 1 ? 'video you queued waits' : `${queued} videos you queued wait`} until it is.</span></p>` : '')}
    ${raw(groups.length ? html`<div class="rows">${groups.map(g => raw(html`<div class="group-h" role="heading" aria-level="2"><span>${g.l} <span class="count">· ${g.items.length}</span></span><span class="faint small" style="font-weight:400;margin-left:auto">${g.d}</span></div>
      ${g.items.map(v => { const [w, k] = videoChip(v), lk = videoRowLink(doc, v); return raw(html`<a class="row" href="${lk.href}">${raw(decorThumb(v.thumb, v.title))}<span><span class="row-t">${v.title}</span><span class="row-s" style="display:block">${sub(v)}</span></span><span class="row-end">${raw(lk.label ? html`<span class="small row-cta">${lk.label}</span>` : '')}${raw(chip(w, k))}${chev()}</span></a>`); })}`))}</div>`
      : html`<div class="card empty"><span class="em-ic">${raw(ICONS.studio)}</span><h2>No videos yet</h2><p>Pick an idea in Research and press Proceed to production. Its three takes will appear here.</p><a class="btn btn-primary" href="#/research">Go to Research</a></div>`)}
    <p class="note">${raw(ICONS.info)}<span><strong>Not available yet:</strong> watching the takes, retrying a single failed stage, feedback on each take and Approve this take. This screen already shows the real status of every stage.</span></p>
  </div>`;
}

function detailHtml(doc, v, q) {
  const [w, k] = videoChip(v), el = doc.connections.elevenlabs;
  const sample = isDemoSample(v);   // pre-made demo sample: its stages never move, so say so on every moving word
  const takeCard = (t) => {
    const [tw0, tk] = takeStatus(t), tw = sample ? `${tw0} (demo sample)` : tw0, hl = q.take === t.id;
    return html`<article class="card take${hl ? ' sel' : ''}" id="take-${t.id}" tabindex="-1" aria-labelledby="th-${t.id}" ${raw(hl ? 'aria-current="true"' : '')}>
      <div class="take-h"><span class="take-l" aria-hidden="true">${t.label}</span><div style="min-width:0"><h3 id="th-${t.id}">Take ${t.label}${raw(hl ? ' <span class="chip chip-info" style="margin-left:6px"><i aria-hidden="true"></i>Selected</span>' : '')}</h3><div class="small muted">${t.angle || 'Angle not written yet'}</div></div></div>
      <div class="row-flex" style="justify-content:space-between">${raw(chip(tw, tk))}<span class="small faint">${t.media.durationSec ? `Cut length ${dur(t.media.durationSec)}` : 'No cut yet'}</span></div>
      ${pipe(t)}
      <ul class="stages" aria-label="Stages for take ${t.label}">${STAGES.map(s => { const st = t.stages[s], [sw0, sk] = JOB_WORDS[st.status], sw = sample && st.status === 'running' ? 'Shown as working (demo)' : sw0;
        return raw(html`<li><span>${STAGE_WORDS[s]}${raw(st.error ? html`<span class="err">${st.error}${st.attempts ? ` · ${st.attempts} ${st.attempts === 1 ? 'try' : 'tries'}` : ''}</span>` : '')}</span>${raw(chip(sw, sk))}</li>`); })}</ul>
      ${raw(STAGES.filter(s => t.stages[s].status === 'failed').map(s => { const needVoice = s === 'narration' && el.status !== 'connected', rid = `why-${t.id}-${s}`;
        return html`<div class="retry"><button type="button" class="btn btn-ghost btn-sm" aria-disabled="true" aria-describedby="${rid}" data-noop>Retry ${STAGE_WORDS[s].toLowerCase()}</button>
          <p class="small muted" id="${rid}">${raw(needVoice ? html`Connect ElevenLabs first: narration needs a voice. <a href="#/settings/connections">Connect ElevenLabs</a>` : 'Retrying a single stage is not available yet.')}</p></div>`; }).join(''))}
    </article>`;
  };
  return html`<div class="page">
    <nav aria-label="Breadcrumb" class="small"><a href="#/studio">Studio</a> <span class="faint">/</span> <span class="muted">${v.title}</span></nav>
    <div class="vid-hero">
      <div class="stack vid-head"><div class="row-flex">${raw(chip(w, k))}${raw(v.demo ? demoBadge() : '')}</div><h1>${v.title}</h1>
        <p class="muted">${v.format === 'short' ? 'Short' : 'Long video'} · ${v.variants.length ? `${v.variants.length} takes` : isQueued(v) ? `queued ${ago(v.productionRequestedAt)}` : 'no takes yet'} · spend so far ${money(v.cost)}</p></div>
      <div class="vid-thumb">${raw(decorThumb(v.thumb, v.title, 'lg'))}</div>
    </div>
    ${raw(isDemoSample(v) ? html`<p class="note">${raw(ICONS.info)}<span><strong>This is a demo sample.</strong> It came with the demo, already part-made, to show how takes look. Its stages do not move and Tubeline is not making or spending anything on it.</span></p>` : '')}
    ${raw(v.variants.length ? html`<section class="sec" aria-labelledby="st-takes"><div class="sec-h"><div><h2 id="st-takes">Three takes</h2><div class="sub">Each take has its own hook, structure and look. A failed stage stops only its own take.</div></div></div>
      <div class="takes">${v.variants.map(t => raw(takeCard(t)))}</div></section>`
      : isQueued(v) ? html`<section class="card empty" aria-labelledby="st-q"><span class="em-ic">${raw(ICONS.clock)}</span><div class="chips" style="justify-content:center">${raw(chip('Queued for production', 'info'))}<span class="small faint">asked ${ago(v.productionRequestedAt)}</span></div>
          <h2 id="st-q">Waiting for video making to be switched on</h2>
          <p>You asked for three takes of this idea. RICHARD will make three different takes, each with its own hook, structure and look, once video making is switched on. Nothing is being made and nothing is being spent until then.</p>
          ${raw(doc.videos.some(isDemoSample) ? html`<p class="small muted">Videos marked “demo sample” in Studio show progress because they are pre-made examples that came with the demo, not because video making is on.</p>` : '')}
          ${raw(v.ideaId ? html`<a class="btn btn-ghost" href="${draftLink(doc, v)}">See the idea in Research</a>` : '')}</section>`
      : isOpenDraft(v) ? html`<section class="card empty" aria-labelledby="st-d"><span class="em-ic">${raw(ICONS.studio)}</span><h2 id="st-d">This is still a draft</h2>
          <p>It has not been sent to production. Open it in Research to finish the idea and ask for three takes when you are ready.</p><a class="btn btn-primary" href="${draftLink(doc, v)}">Continue this draft</a></section>`
      : html`<div class="card empty"><span class="em-ic">${raw(ICONS.studio)}</span><h2>No takes yet</h2><p>${v.stage === 'published' || v.stage === 'scheduled' ? 'This video was made before takes were tracked in Tubeline.' : 'This video has no takes yet.'}</p></div>`)}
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
