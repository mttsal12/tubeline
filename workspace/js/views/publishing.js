/* Publishing (builder A; Shorts and TikTok since 2026-12-07): what is approved, scheduled and live, in the owner's time zone,
 * with one line per platform (YouTube Shorts, TikTok). Upload, schedule and publish are not built yet (the next part of the
 * build): until then nothing here can post, and a video nobody chose a visibility for says so ("Private (default), not chosen
 * yet"), never "Public". Where a video goes comes from shell.js videoTarget, the same source Overview and Live use: the owner's
 * current answer for a video not sent anywhere yet, the real booking or post (labelled when it is older) once it is.
 */
import { html, raw, esc, chip, demoBadge, when } from '../ui.js';
import { PLATFORM_NAMES, CONN } from '../contracts.js';
import { ICONS, VIS_WORDS, uploadHold, videoCover, coverWords, videoFormat, videoTarget, answerWords, approvedTake, approvedNeeds, relTime, zoneWords, outTitle, outTitleNote, ownWords, titleOwnHtml, afterSeeds, inSentence } from '../shell.js';

const JOB_STATUS = { staged: ['Ready to send', 'idle'], uploading: ['Uploading', 'info'], processing: ['Processing', 'info'], scheduled: ['Scheduled', 'ok'],
  live: ['Live', 'ok'], failed: ['Failed', 'bad'], uncertain: ['Checking', 'warn'] };
const ACTION_WORDS = { draft: 'Saved as a draft', upload_private: 'Uploaded privately', schedule: 'Scheduled release', publish: 'Published right away' };
const SITE = { youtube: 'YouTube', tiktok: 'TikTok' };
const chev = () => raw(ICONS.chev.replace('<svg', '<svg class="chev"'));
const NOT_CHOSEN = 'Private (default), not chosen yet';
/* R30: TikTok's own rule, beside the same visibility words YouTube's line uses (docs/PROVIDERS.md 4b: TikTok's developer pages) */
const TIKTOK_RULE = 'TikTok keeps posts made by apps it has not reviewed private, visible only to you.';

/** Why nothing can go to this platform right now ('' when nothing holds it). YouTube also needs the channel confirmed. */
function holdFor(doc, p) {
  if (p === 'youtube') return uploadHold(doc);
  const c = doc.connections?.[p];
  return !c || c.status !== CONN.OK ? `${SITE[p]} is not connected` : '';
}
/** One line per platform the video is meant for: {p, name, state: [words, chip kind], vis, rule (a platform's own rule on who
 *  can see it, or ''), job, hold}. */
function platformLines(doc, v) {
  const list = videoTarget(doc, v).platforms;
  return list.map(p => {
    const job = (doc.publishJobs || []).find(j => j.videoId === v.id && (j.platform || 'youtube') === p) || null;
    const hold = v.stage !== 'published' && holdFor(doc, p);
    let state, vis, rule = '';
    if (v.stage === 'published') {
      /* the demo's published records carry a YouTube video id only: nothing says they went to TikTok */
      const onYt = p === 'youtube' && (v.youtubeId || job?.status === 'live');
      state = onYt ? [v.demo ? 'Live (demo record)' : 'Live', 'ok'] : [v.demo ? 'No TikTok record in the demo' : 'No record of a post', 'idle'];
      vis = onYt ? 'Public (everyone)' : '—';
    } else if (job) {
      const [w, k] = JOB_STATUS[job.status] || [job.status, 'idle'];
      state = hold ? [`On hold (${inSentence(hold)})`, 'warn'] : [`${w} on ${SITE[p]}${v.demo ? ' (demo)' : ''}`, k];
      vis = job.action === 'schedule' && job.visibility === 'private' ? 'Private until the release time, then public' : VIS_WORDS[job.visibility];
    } else {
      state = hold ? [`Not sent yet (${inSentence(hold)})`, 'warn'] : ['Not sent yet', 'idle'];
      vis = NOT_CHOSEN; rule = p === 'tiktok' ? TIKTOK_RULE : '';
    }
    return { p, name: PLATFORM_NAMES[p], state, vis, rule, job, hold };
  });
}
/** R30: what needs him on an approved take, named, with the link to the first one in Studio (the card and the detail say the
 *  same; the card used to show only an "Approved · needs you" chip). */
function needsHtml(v, cls) {
  const ns = approvedNeeds(v); if (!ns.length) return '';
  const n = ns.length, at = approvedTake(v);
  return html`<span class="${cls} pb-needs"><strong>Take ${at?.label || ''} is approved, but ${n === 1 ? 'a final check needs' : `${n} final checks need`} you in Studio:</strong> ${ns.map(x => x.name).join('; ')}. <a class="pb-go" href="${ns[0].href}">Look at ${n === 1 ? 'it' : 'them'} in Studio<span class="sr-only">: ${outTitle(v)}</span></a></span>`;
}
function rowHtml(doc, v, sel) {
  const t = v.stage === 'published' ? v.publishedAt : v.scheduledFor, lines = platformLines(doc, v);
  const when1 = v.stage === 'published' ? `Went live ${when(t, doc)} (${relTime(t, doc)})` : t ? `${lines.some(l => l.hold) ? 'Planned for' : 'Release time'} ${when(t, doc)} (${relTime(t, doc)})` : 'No release time set yet';
  const nNeed = approvedNeeds(v).length;
  const top = v.stage === 'published' ? lines.find(l => l.state[1] === 'ok')?.state || ['Live', 'ok'] : nNeed ? [`Approved · ${nNeed} ${nNeed === 1 ? 'needs' : 'need'} you`, 'warn'] : v.stage === 'approved' && !lines.some(l => l.job) ? ['Approved, not sent yet', 'warn'] : lines[0]?.state || ['Not sent yet', 'idle'];
  /* R30: the card is not one big link any more, so the checks that need him can link to Studio from it: the title is the link to
   * the detail, and it covers the whole card (css .pb-row); what goes out on his word runs the card's full width below its cover */
  const own = titleOwnHtml(v, 'row-s', doc);
  return html`<div class="row pb-row${raw(sel ? ' sel' : '')}">${raw(videoCover(v))}
    <span class="pb-main"><a class="pb-link" href="#/publishing/${v.id}"${raw(sel ? ' aria-current="true"' : '')}><span class="row-t">${outTitle(v)}</span></a>${raw(outTitleNote(v) ? html`<span class="row-s" style="display:block">${outTitleNote(v)}</span>` : '')}<span class="row-s" style="display:block">${videoFormat(v, doc)} · ${when1}</span>
      <span class="row-s pb-plats" style="display:block">${lines.map(l => `${l.name}: ${inSentence(l.state[0])}`).join(' · ')}</span>${raw(needsHtml(v, 'row-s'))}</span>
    <span class="row-end">${raw(chip(top[0], top[1]))}${chev()}</span>${raw(own ? `<div class="pb-own-row">${own}</div>` : '')}</div>`;
}
function detailHtml(doc, v) {
  const t = v.stage === 'published' ? v.publishedAt : v.scheduledFor, lines = platformLines(doc, v), at = approvedTake(v), tg = videoTarget(doc, v);
  const yt = lines.find(l => l.p === 'youtube'), ytHold = yt?.hold, own = ownWords(v, doc), needs = approvedNeeds(v);
  return html`<section class="card stack" aria-labelledby="pb-d" id="pb-detail" tabindex="-1">
    <div class="sec-h"><div><h2 id="pb-d">${outTitle(v)}</h2>${raw(outTitleNote(v) ? html`<div class="sub">${outTitleNote(v)}</div>` : '')}</div><div class="right">${raw(v.demo ? demoBadge() : '')}<a class="btn btn-quiet btn-sm" href="#/publishing">Close</a></div></div>
    <div class="pb-d-body">
      <figure class="pb-cover">${raw(videoCover(v))}<figcaption class="xs faint">${coverWords(v)}</figcaption></figure>
      <div class="stack">
        <dl class="kv">
          <dt>Video</dt><dd>Short vertical video (9:16)${at ? ` · take ${at.label}, version ${at.version}, approved` : ''}</dd>
          <dt>Where and how long</dt><dd>${tg.fromAnswer ? `${videoFormat(v, doc)} · from your answer to “Where you post and how long”` : `Where it was ${v.stage === 'published' ? 'posted' : 'booked'}: ${videoFormat(v, doc)}`}</dd>
          <dt>${v.stage === 'published' ? 'Went live' : 'Release time'}</dt><dd>${t ? raw(html`${when(t, doc)} <span class="faint">(${zoneWords(doc)} time, ${relTime(t, doc)})</span>`) : 'No release time set yet'}</dd>
          ${raw(v.stage !== 'published' && v.stage !== 'approved' && v.youtubeId && !ytHold ? html`<dt>YouTube video</dt><dd>${v.demo ? `${v.youtubeId} (demo, no real video)` : v.youtubeId}</dd>` : '')}
          ${raw(v.stage === 'published' && v.youtubeId ? html`<dt>YouTube video</dt><dd>${v.demo ? `${v.youtubeId} (demo, no real video)` : v.youtubeId}</dd>` : '')}
        </dl>
        ${raw(own ? html`<section class="pb-own" aria-labelledby="pb-own-h"><h3 id="pb-own-h">What goes out on your word</h3>${raw(titleOwnHtml(v, 'small', doc, { links: true, level: 4 }))}</section>` : '')}
        <ul class="pb-lines" aria-label="Where it goes">
          ${lines.map(l => raw(html`<li><div class="pb-line-h"><strong>${l.name}</strong>${raw(chip(l.state[0], l.state[1]))}</div>
            <dl class="kv"><dt>Who can see it</dt><dd>${l.vis}${raw(l.rule ? html`<span class="xs faint" style="display:block">${l.rule}</span>` : '')}</dd>
              <dt>Account</dt><dd>${raw(doc.connections[l.p]?.status === CONN.OK ? esc(doc.connections[l.p].account) : `Not connected · <a href="#/settings/connections">Connect ${SITE[l.p]}</a>`)}</dd>
              ${raw(l.job ? html`<dt>What happened</dt><dd>${l.hold ? `Nothing sent: ${l.hold === 'Channel not confirmed' ? 'your channel is not confirmed yet' : inSentence(l.hold)}` : ACTION_WORDS[l.job.action]}${raw(l.hold === 'Channel not confirmed' ? ' · <a href="#/settings/connections">Confirm your channel</a>' : '')}</dd>` : '')}
              ${raw(l.job?.attempts && !l.hold ? html`<dt>Attempts</dt><dd>${l.job.attempts}</dd>` : '')}
              ${raw(l.job?.error ? html`<dt>Problem</dt><dd style="color:var(--red)">${l.job.error}</dd>` : '')}</dl></li>`))}
        </ul>
        ${raw(needs.length ? html`<div class="note warn pb-needs-d">${raw(ICONS.alert)}<div><strong>Take ${at?.label || ''} is approved, but ${needs.length === 1 ? 'a final check needs' : needs.length + ' final checks need'} you.</strong> Until you decide, it stays approved; nothing is uploaded or posted.
          <ul class="pb-needs-l">${needs.map(x => raw(html`<li><span>${x.name.charAt(0).toUpperCase() + x.name.slice(1)}</span>${raw(x.f.check === 'approved_before' || !x.said ? '' : html`<span class="xs faint" style="display:block">The check said: ${x.said}</span>`)} <a href="${x.href}">Look at it in Studio<span class="sr-only">: ${x.name}</span></a></li>`))}</ul></div></div>` : '')}
        ${raw(v.stage === 'approved' ? html`<p class="note">${raw(ICONS.info)}<span><strong>Not sent anywhere yet.</strong> Publishing is not built into Tubeline yet. When it is, for each place you will choose who can see it and when, check the details, then confirm. Until then nothing here can post.</span></p>` : '')}
        <div class="row-flex"><a class="btn btn-ghost btn-sm" href="#/studio/${v.id}${at ? '?take=' + at.id : ''}">Open in Studio</a>${raw(v.stage === 'published' ? html`<a class="btn btn-ghost btn-sm" href="#/live?video=${v.id}">See its numbers</a>` : '')}</div>
      </div>
    </div>
  </section>`;
}

export default {
  title: 'Publishing',
  render(el, ctx) {
    const doc = ctx.doc, root = document.createElement('div'); el.append(root);
    const upcoming = doc.videos.filter(v => ['scheduled', 'approved'].includes(v.stage)).sort((a, b) => new Date(a.scheduledFor || 8e15) - new Date(b.scheduledFor || 8e15));
    const done = doc.videos.filter(v => v.stage === 'published').sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
    const sel = doc.videos.find(v => v.id === ctx.params[0]);
    const demo = [...upcoming, ...done].some(v => v.demo);
    const nApproved = upcoming.filter(v => v.stage === 'approved').length, nSched = upcoming.length - nApproved;
    root.innerHTML = html`<div class="page">
      <div class="page-head"><div><div class="eyebrow">Publishing</div><h1>Schedule and history</h1><p class="muted">Short vertical videos (9:16). Your answer to “Where you post and how long”: “${answerWords(doc)}”. Times are in your time zone, ${zoneWords(doc)}. Nothing is uploaded or posted from here yet: uploading is not built. When it is, every upload starts private unless you choose otherwise.</p></div>${raw(demo ? demoBadge() : '')}</div>
      ${raw(sel && ['published', 'scheduled', 'approved'].includes(sel.stage) ? detailHtml(doc, sel) : '')}
      <section class="sec" aria-labelledby="pb-up"><div class="sec-h"><div><h2 id="pb-up">Coming up</h2><div class="sub">${upcoming.length ? [nApproved ? `${nApproved} approved, not sent yet` : '', nSched ? `${nSched} scheduled` : ''].filter(Boolean).join(' · ') : 'Nothing approved or scheduled'}</div></div></div>
        ${raw(upcoming.length ? html`<div class="rows">${upcoming.map(v => raw(rowHtml(doc, v, sel === v)))}</div>` : html`<div class="card empty"><span class="em-ic">${raw(ICONS.calendar)}</span><p>Nothing is approved or scheduled. Approve a take in Studio and it shows here.</p><a class="btn btn-ghost" href="#/studio">Open Studio</a></div>`)}</section>
      <section class="sec" aria-labelledby="pb-done"><div class="sec-h"><div><h2 id="pb-done">Published</h2><div class="sub">${done.length} ${done.length === 1 ? 'video' : 'videos'}, newest first${done.some(v => v.demo) ? ' · demo records, not real uploads' : ''}</div></div></div>
        ${raw(done.length ? html`<div class="rows">${done.map(v => raw(rowHtml(doc, v, sel === v)))}</div>` : html`<div class="card"><p class="muted">No videos published from Tubeline yet.</p></div>`)}</section>
      <p class="note">${raw(ICONS.info)}<span><strong>Publishing from here is not built yet.</strong> When it is, each video gets its own job for each place you post (YouTube Shorts, TikTok), each with its own settings and status, and a review screen that shows exactly what will happen before you confirm. Until then nothing here can post.</span></p>
    </div>`;
    if (sel) setTimeout(() => { const d = document.getElementById('pb-detail'); if (d) { d.scrollIntoView({ block: 'start' }); d.focus({ preventScroll: true }); } }, 60);
    /* R27: drawn before the example project's script loaded: draw again once it is in, so a title the owner wrote is marked */
    const self = this; afterSeeds(doc, () => { if (!root.isConnected) return; const y = scrollY; root.remove(); self.render(el, { ...ctx, doc: ctx.store.get() }); scrollTo(0, y); });
  }
};
