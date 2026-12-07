/* Publishing (builder A): what is scheduled and what is live, in the owner's time zone, visibility in words.
 * Upload, schedule and publish actions are not built yet.
 */
import { html, raw, chip, demoBadge, thumb, when, rel, tz } from '../ui.js';
import { ICONS, VIS_WORDS, uploadHold, decorThumb } from '../shell.js';

const JOB_STATUS = { staged: ['Ready to send', 'idle'], uploading: ['Uploading', 'info'], processing: ['YouTube is processing', 'info'], scheduled: ['Scheduled on YouTube', 'ok'],
  live: ['Live', 'ok'], failed: ['Failed', 'bad'], uncertain: ['Checking with YouTube', 'warn'] };
const ACTION_WORDS = { draft: 'Saved as a draft', upload_private: 'Uploaded privately', schedule: 'Scheduled release', publish: 'Published right away' };
const chev = () => raw(ICONS.chev.replace('<svg', '<svg class="chev"'));
function visText(job) {
  if (!job) return 'Public';
  if (job.action === 'schedule' && job.visibility === 'private') return 'Private until the release time, then public';
  return VIS_WORDS[job.visibility];
}

/* Setup and Settings promise nothing uploads until the channel is confirmed, so an upcoming video is never shown
 * as sent to YouTube while that is not done, whatever its saved job says. */
function holdChip(hold) { return [`On hold: ${hold.toLowerCase()}`, 'warn']; }
function rowHtml(doc, v, job, sel) {
  const t = v.stage === 'published' ? v.publishedAt : v.scheduledFor, hold = v.stage !== 'published' && uploadHold(doc);
  const [sw, sk] = v.stage === 'published' ? ['Live', 'ok'] : hold ? holdChip(hold) : JOB_STATUS[job?.status] || ['Not sent to YouTube yet', 'warn'];
  return html`<a class="row" href="#/publishing/${v.id}" ${raw(sel ? 'aria-current="true" style="background:var(--s2)"' : '')}>${raw(decorThumb(v.thumb, v.title))}
    <span><span class="row-t">${v.title}</span><span class="row-s" style="display:block">${v.stage === 'published' ? 'Went live' : hold ? 'Planned for' : 'Goes out'} ${t ? `${when(t, doc)} (${rel(t)})` : 'no time set yet'} · ${v.stage === 'published' ? 'Public' : visText(job)}</span></span>
    <span class="row-end">${raw(chip(sw, sk))}${chev()}</span></a>`;
}
function detailHtml(doc, v, job) {
  const t = v.stage === 'published' ? v.publishedAt : v.scheduledFor, hold = v.stage !== 'published' && uploadHold(doc);
  const happened = hold ? `Nothing sent to YouTube: ${hold === 'Channel not confirmed' ? 'your channel is not confirmed yet' : 'YouTube is not connected'}`
    : job ? ACTION_WORDS[job.action] : (v.stage === 'published' ? 'Published' : 'Not sent to YouTube yet');
  return html`<section class="card stack" aria-labelledby="pb-d" id="pb-detail" tabindex="-1">
    <div class="sec-h"><h2 id="pb-d">${v.title}</h2><div class="right">${raw(v.demo ? demoBadge() : '')}<a class="btn btn-quiet btn-sm" href="#/publishing">Close</a></div></div>
    <dl class="kv">
      <dt>${v.stage === 'published' ? 'Went live' : hold ? 'Planned release time' : 'Release time'}</dt><dd>${t ? when(t, doc) : 'Not set yet'} <span class="faint">(${tz(doc)})</span></dd>
      <dt>${hold ? 'Planned visibility' : 'Visibility'}</dt><dd>${v.stage === 'published' ? 'Public (everyone)' : visText(job)}</dd>
      <dt>What happened</dt><dd>${happened}${raw(hold ? html` · <a href="#/settings/connections">${hold === 'Channel not confirmed' ? 'Confirm your channel' : 'Connect YouTube'}</a>` : '')}</dd>
      <dt>Channel</dt><dd>${doc.connections.youtube.account || 'No channel connected'}</dd>
      ${raw(v.youtubeId && !hold ? html`<dt>YouTube video</dt><dd>${v.demo ? `${v.youtubeId} (demo, no real video)` : v.youtubeId}</dd>` : '')}
      ${raw(job?.attempts && !hold ? html`<dt>Attempts</dt><dd>${job.attempts}</dd>` : '')}
      ${raw(job?.error ? html`<dt>Problem</dt><dd style="color:var(--red)">${job.error}</dd>` : '')}
    </dl>
    <div class="row-flex"><a class="btn btn-ghost btn-sm" href="#/studio/${v.id}">Open in Studio</a>${raw(v.stage === 'published' ? html`<a class="btn btn-ghost btn-sm" href="#/live?video=${v.id}">See its numbers</a>` : '')}</div>
  </section>`;
}

export default {
  title: 'Publishing',
  render(el, ctx) {
    const doc = ctx.doc, root = document.createElement('div'); el.append(root);
    const jobOf = (v) => doc.publishJobs.find(j => j.videoId === v.id) || null;
    const upcoming = doc.videos.filter(v => ['scheduled', 'approved'].includes(v.stage)).sort((a, b) => new Date(a.scheduledFor || 8e15) - new Date(b.scheduledFor || 8e15));
    const done = doc.videos.filter(v => v.stage === 'published').sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
    const sel = doc.videos.find(v => v.id === ctx.params[0]);
    const demo = [...upcoming, ...done].some(v => v.demo);
    root.innerHTML = html`<div class="page">
      <div class="page-head"><div><div class="eyebrow">Publishing</div><h1>Schedule and history</h1><p class="muted">Times are in your time zone, ${tz(doc)}. Every upload starts private unless you choose otherwise.</p></div>${raw(demo ? demoBadge() : '')}</div>
      ${raw(sel && (sel.stage === 'published' || sel.stage === 'scheduled' || sel.stage === 'approved') ? detailHtml(doc, sel, jobOf(sel)) : '')}
      <section class="sec" aria-labelledby="pb-up"><div class="sec-h"><div><h2 id="pb-up">Coming up</h2><div class="sub">${upcoming.length ? `${upcoming.length} scheduled or approved` : 'Nothing scheduled'}</div></div></div>
        ${raw(upcoming.length ? html`<div class="rows">${upcoming.map(v => raw(rowHtml(doc, v, jobOf(v), sel === v)))}</div>` : html`<div class="card empty"><span class="em-ic">${raw(ICONS.calendar)}</span><p>Nothing is scheduled. Approve a take in Studio and it can be scheduled here.</p><a class="btn btn-ghost" href="#/studio">Open Studio</a></div>`)}</section>
      <section class="sec" aria-labelledby="pb-done"><div class="sec-h"><div><h2 id="pb-done">Published</h2><div class="sub">${done.length} ${done.length === 1 ? 'video' : 'videos'}, newest first</div></div></div>
        ${raw(done.length ? html`<div class="rows">${done.map(v => raw(rowHtml(doc, v, jobOf(v), sel === v)))}</div>` : html`<div class="card"><p class="muted">No videos published from Tubeline yet.</p></div>`)}</section>
      <p class="note">${raw(ICONS.info)}<span><strong>Publishing from here is not available yet.</strong> When it is, each video gets one review screen, then Upload privately, Schedule or Publish, each showing exactly what it will do before you confirm. Until then nothing here can post.</span></p>
    </div>`;
    if (sel) setTimeout(() => { const d = document.getElementById('pb-detail'); if (d) { d.scrollIntoView({ block: 'start' }); d.focus({ preventScroll: true }); } }, 60);
  }
};
