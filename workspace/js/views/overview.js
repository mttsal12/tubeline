/* Overview (builder A): next action first, then what needs the owner, the next upload, this week's uploads, the queue,
 * numbers, beta measurement and recent activity. Every number is computed from the workspace document;
 * where data is missing the card says what is missing instead of guessing.
 * R16: no Channel plan here any more. That plan is the free public guide's 10 weeks for long videos, and Tubeline makes short
 * vertical videos only (owner, 2026-12-07), so Overview never loads ../source/data.js. Times count calendar days in the
 * owner's time zone (shell.js relTime), and where a video goes and how long it runs comes from shell.js videoTarget.
 */
import { html, raw, esc, chip, demoBadge, thumb, when, num, money, pct, delta } from '../ui.js';
import { ICONS, videoCover, coverWords, videoFormat, videoTarget, answerWords, platformWords, outTitle, outTitleNote, titleOwn, titleOwnHtml, approvalWatch, afterSeeds, inSentence, cadenceOwn, cadenceFilledWords, channelSnapshot, numbersHold, holdSentence, videoBucket, ago, relTime, zoneWords, dayNumber, dayStart, isQueued, isOpenDraft, draftLink, queueCounts, videoChip, videoRowLink, attention, firstSetupOpen, approvedChecks, approvedWaiting, makingNow, seedDraft, blockingProviders, nextUpload, latestRefresh, uploadHold, waitingUploads, STAGE_WORDS, VSTAGE_WORDS, VIS_WORDS } from '../shell.js';
import { STAGES, VIDEO_STAGE, SETUP_FIELDS, CONN } from '../contracts.js';
import { demoWorkspace } from '../fixtures.js';
import { seedFor, estimate as productionEstimate, requestState, requestParts, takeStatusWords } from '../production-demo.js';

const DAY = 864e5;
const REVIEW_MIN_ASSUMED = 30;   // owner minutes per video in Tubeline, until the app measures it

/** By the hour on this device's clock, where the owner is now: morning 5 to 12, afternoon 12 to 18, evening 18 to 22,
 *  and a plain "Hello" late at night (no "Good evening" at 1 AM). */
export function greeting(d = new Date()) {
  const h = d.getHours();
  return h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 18 ? 'Good afternoon' : h >= 18 && h < 22 ? 'Good evening' : 'Hello';
}
const shortDate = (ymd) => ymd ? new Date(ymd + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '—';
/** "Mon 7 Dec" in the owner's time zone. */
const dayWords = (t, doc) => when(new Date(t).toISOString(), doc, { hour: undefined, minute: undefined });

/* ---------- the one next action ----------
 * R25: the next step is one of "Needs your attention"'s items (shell.js attention()), shown with the item's own title,
 * sentence and button words. Before, it wrote its own words for the same things, so an approved take's open checks, or the
 * other takes' leftovers, read one way in the red box and another way in the list, depending on what else was going on (a
 * setup started again took the red box and pushed them into the list). Only the steps that are not "needs you" items
 * (takes being made, the example project, a queued video, picking an idea) have their own words here. */
const asNext = (i) => i && { key: i.key, about: i.about, title: i.title, why: i.detail, href: i.link, cta: i.label };
export function nextAction(doc) {
  const items = attention(doc), item = (test) => items.find(test);
  /* the FIRST setup leads; a setup started again after it was finished does not hide what needs him (nothing is locked) */
  const su = item(i => i.key === 'setup');
  if (su && firstSetupOpen(doc)) return asNext(su);
  const studio = item(i => ['failed', 'check', 'request', 'review', 'approved'].includes(i.key));
  if (studio) return asNext(studio);
  const mk = makingNow(doc)[0];
  if (mk) return { key: 'making', title: `Three takes of “${mk.video.title}” are being made`, href: `#/studio/${mk.video.id}`, cta: 'Watch progress in Studio',
    why: `${mk.done} of ${mk.total} steps done.${doc.mode === 'demo' ? ' Steps move only while this page is open; nothing runs while it is closed. Nothing is charged.' : ''}` };
  const sd = seedDraft(doc);
  if (sd) {
    const est = seedFor(sd) ? productionEstimate(sd, doc) : null, mins = est?.minutesDemo ? (est.minutesDemo < 1.5 ? `about ${est.minutesDemo} minutes` : `about ${Math.round(est.minutesDemo)} minutes`) : '';
    return { key: 'seed', title: 'Make three takes of the example project', href: draftLink(doc, sd), cta: 'Open the example draft',
      why: `“${sd.title}” is an example draft that comes with the demo. Press Proceed to production to see the estimate, then watch three different takes being made${mins ? ` (${mins}, sped up)` : ''}. Nothing is charged.` };
  }
  const b = blockingProviders(doc)[0], conn = b && item(i => i.about === `connect:${b.provider}`);
  if (conn) return asNext(conn);
  const conf = waitingUploads(doc).length && uploadHold(doc) === 'Channel not confirmed' && item(i => i.about === 'confirm:youtube');
  if (conf) return asNext(conf);
  if (su) return asNext(su);   // setup started again: after everything above, before the calm steps below
  const qv = doc.videos.filter(isQueued).sort((a, b) => (a.productionRequestedAt < b.productionRequestedAt ? 1 : -1))[0];
  if (qv) return { key: 'queued', title: `“${qv.title}” is queued for production`, href: `#/studio/${qv.id}`, cta: 'See what happens next',
    why: `You asked for three takes ${ago(qv.productionRequestedAt)}. Writing its scripts needs RICHARD's AI, which is not switched on yet, so it waits. Nothing is being spent.` };
  return { key: 'idea', title: 'Pick your next idea', href: '#/research?tab=ideas', cta: 'Open ideas in Research',
    why: `Nothing in Studio needs you right now. Save an idea as a draft, then press Proceed to production. Your answer to “Where you post and how long”: “${answerWords(doc)}”.` };
}

/* ---------- beta measurement ---------- */
const DONE_ACTIONS = ['studio.approve', 'publish.schedule', 'publish.upload_private', 'publish.live'];
/** When the video got to where it is now (approved, scheduled or published): the first of those steps AFTER its approval was
 *  last taken back. A take-back (the owner pressed it, or he changed the approved take) sends the video back to review, so an
 *  approval from before it no longer counts (R19). */
function completedAt(doc, v) {
  const evs = doc.audit.filter(e => e.target === v.id);
  const back = evs.filter(e => e.action === 'studio.unapprove').map(e => e.at).sort().pop() || '';
  const ev = evs.filter(e => DONE_ACTIONS.includes(e.action) && e.at > back).map(e => e.at).sort()[0];
  return ev || v.publishedAt || null;
}
/** The last 7 calendar days in the owner's time zone, today included: from the start of the day 6 days ago until now. */
export function betaWeek(doc) {
  const to = Date.now(), from = dayStart(dayNumber(to, doc) - 6, doc).getTime(), inWin = (t) => t && new Date(t) >= from && new Date(t) <= to;
  const approvedish = doc.videos.filter(v => ['approved', 'scheduled', 'published'].includes(v.stage));
  const completed = approvedish.filter(v => inWin(completedAt(doc, v)));
  const published = doc.videos.filter(v => inWin(v.publishedAt));
  const spend = completed.reduce((a, v) => a + (v.cost || 0), 0);
  const i2p = published.map(v => { const i = doc.ideas.find(x => x.id === v.ideaId); return i ? (new Date(v.publishedAt) - new Date(i.createdAt)) / DAY : null; }).filter(x => x != null);
  const withApproval = completed.filter(v => v.approvedVariantId);
  /* first pass: the approved take is still version 1 and no change was asked for on any take of that video */
  const firstPass = withApproval.filter(v => { const t = v.variants.find(x => x.id === v.approvedVariantId); return t && t.version === 1 && !doc.feedback.some(f => f.videoId === v.id && f.requestChanges); });
  /* approvals reached in these 7 days that do not stand now (taken back, and the video is back in review): the tiles count
   * what is approved now, and say plainly that these were reached and not counted, instead of "no take has been approved" */
  const standing = new Set(completed.map(v => v.id)), takenBack = [];
  for (const e of doc.audit.filter(x => x.action === 'studio.approve' && inWin(x.at) && !standing.has(x.target)).sort((a, b) => (a.at < b.at ? 1 : -1))) {
    const v = doc.videos.find(x => x.id === e.target);
    if (!v || v.approvedVariantId || takenBack.some(x => x.v === v)) continue;
    const back = doc.audit.filter(x => x.target === v.id && x.action === 'studio.unapprove' && x.at >= e.at).sort((a, b) => (a.at < b.at ? -1 : 1))[0] || null;
    takenBack.push({ v, approve: e, back });
  }
  const help = [];
  for (const v of doc.videos) for (const t of v.variants) for (const s of STAGES) { const st = t.stages[s]; if (st.status === 'failed' || st.status === 'needs_you' || st.attempts > 1) help.push({ v, t, s, st }); }
  return { from, to, completed, published, spend, perVideo: completed.length ? spend / completed.length : null, i2p, withApproval, firstPass, takenBack, help };
}
/** "Take B of “…” was approved, then its approval was taken back when you changed it", from the activity log's own events. */
function takenBackWords(b) {
  const n = b.takenBack.length; if (!n) return '';
  if (n > 1) return `Takes of ${n} videos were approved in the last 7 days, then their approvals were taken back`;
  const { v, approve, back } = b.takenBack[0], label = /\btake (\w+)/i.exec(approve.detail || '')?.[1];
  return `${label ? `Take ${label}` : 'A take'} of “${v.title}” was approved, then its approval was taken back${/you changed it/.test(back?.detail || '') ? ' when you changed it' : ''}`;
}

/* ---------- sections ---------- */
/** Greeting subline: channel, the owner's own goal (his setup answer, word for word) and the upload rhythm, each labelled. */
function bandLine(doc) {
  const p = doc.profile, n = Number(p.cadencePerWeek) || 0, parts = [doc.connections.youtube.account || 'No channel connected'];
  if (p.goal) parts.push(`Goal: ${p.goal}`);
  /* R28: only HIS target is "your target"; a number that came filled in is shown, labelled, in Uploads this week only */
  if (n && cadenceOwn(doc)) parts.push(n >= 7 ? 'Your target: uploads every day' : `Your target: ${n} ${n === 1 ? 'upload' : 'uploads'} a week`);
  return parts;
}
function bandHtml(doc, na) {
  const name = doc.profile.name;
  return html`<section class="band" aria-labelledby="ov-greet">
    <div class="band-top"><div><h1 id="ov-greet">${greeting()}${name ? ', ' + name : ''}</h1>
      <p class="lede">${raw(bandLine(doc).map(x => esc(x)).join(' · '))}</p></div></div>
    <div data-slot="next"><div class="next-k">Your next step</div><div class="next-t">${na.title}</div><p class="why">${na.why}</p></div>
    <div class="actions"><a class="btn btn-lg btn-onred" href="${na.href}" data-focus="next">${na.cta}${raw(ICONS.chev)}</a></div>
  </section>`;
}
/** R24: the thing "Your next step" shows is not listed here again (it repeated the red box word for word): matched by what
 *  it is about (shell.js attention() `about`, nextAction `about`), and the count says how many OTHER things need him. */
function attentionHtml(doc, na) {
  const all = attention(doc).filter(i => !firstSetupOpen(doc) || i.icon !== 'plug');   // connections are part of the first setup until it is finished
  const items = na?.about ? all.filter(i => i.about !== na.about) : all, shown = items.length < all.length;
  const n = items.length, sub = n ? `${n}${shown ? ' more' : ''} ${n === 1 ? 'thing' : 'things'}${shown ? ' after your next step above' : ''}${n > 1 ? ', most urgent first' : ''}`
    : shown ? 'Nothing else besides your next step above' : 'All clear';
  return html`<section class="sec" aria-labelledby="ov-att">
    <div class="sec-h"><div><h2 id="ov-att">Needs your attention</h2><div class="sub">${sub}</div></div>${raw(doc.mode === 'demo' && items.length ? demoBadge() : '')}</div>
    ${raw(items.length ? html`<div class="rows">${items.map(i => raw(html`<a class="row noimg" href="${i.link}"><span class="ic ${i.kind}">${raw(ICONS[i.icon] || ICONS.alert)}</span>
      <span><span class="row-t">${i.title}</span><span class="row-s" style="display:block">${i.detail}</span></span>
      <span class="row-end"><span class="small" style="color:var(--red);font-weight:600">${i.label}</span>${raw(ICONS.chev.replace('<svg', '<svg class="chev"'))}</span></a>`))}</div>`
      : html`<div class="card row-flex"><span class="ic ok" style="width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:var(--green-soft);color:var(--green)">${raw(ICONS.check)}</span><p class="muted">${shown ? 'Nothing else needs you right now.' : 'Nothing needs you right now.'} Tubeline lists stopped steps, takes to review, final checks, your change requests and connection problems here.</p></div>`)}
  </section>`;
}
function uploadHtml(doc) {
  const u = nextUpload(doc);
  if (!u) return html`<section class="card up" aria-labelledby="ov-up"><h2 id="ov-up" style="font-size:var(--fs-lg)">Next upload</h2>
    <p class="muted small">Nothing is scheduled. When you approve a take and schedule it, the time and visibility show here.</p><a class="btn btn-ghost" href="#/studio">Open Studio</a></section>`;
  const v = u.video, vis = u.visibility, sched = u.job?.action === 'schedule', hold = uploadHold(doc);
  const visWords = hold ? `Planned: ${sched && vis === 'private' ? 'private until the time above, then public' : VIS_WORDS[vis].toLowerCase()}` : sched && vis === 'private' ? 'Private now. YouTube makes it public at the time above.' : VIS_WORDS[vis];
  const status = hold ? html`${raw(chip(`On hold: ${inSentence(hold)}`, 'warn'))}<span class="small muted" style="display:block;margin-top:4px">Nothing goes to YouTube until ${hold === 'Channel not confirmed' ? 'you confirm your channel' : 'you connect your channel'}. <a href="#/settings/connections">${hold === 'Channel not confirmed' ? 'Confirm it in Settings' : 'Connect it in Settings'}</a></span>`
    : chip(u.job ? (u.job.status === 'scheduled' ? `Scheduled on YouTube${v.demo ? ' (demo)' : ''}` : u.job.status) : 'Not sent to YouTube yet', u.job?.status === 'scheduled' ? 'ok' : 'warn');
  return html`<section class="card up" aria-labelledby="ov-up">
    <div class="sec-h"><h2 id="ov-up" style="font-size:var(--fs-lg)">Next upload</h2>${raw(v.demo ? demoBadge() : '')}</div>
    <div class="up-body"><div class="up-cover" aria-hidden="true">${raw(videoCover(v))}</div>
      <div class="up-main"><a class="up-t" href="#/publishing/${v.id}">${outTitle(v)}</a>${raw(outTitleNote(v) ? html`<span class="xs faint">${outTitleNote(v)}</span>` : '')}${raw(titleOwnHtml(v, 'xs', doc))}<span class="xs faint">${coverWords(v)}</span></div></div>
    <dl class="kv"><dt>Where</dt><dd>${videoFormat(v, doc)}</dd>
      <dt>${hold ? 'Planned for' : 'When'}</dt><dd>${when(u.at, doc)} <span class="faint">(${relTime(u.at, doc)})</span></dd>
      <dt>Time zone</dt><dd>${zoneWords(doc)}</dd>
      <dt>Visibility</dt><dd>${visWords}</dd>
      <dt>Status</dt><dd>${raw(status)}</dd></dl>
  </section>`;
}
function upCompactHtml(doc) {
  const u = nextUpload(doc);
  if (!u) return html`<a class="card up-mini" href="#/publishing"><span class="k">Next upload</span><span class="t">Nothing scheduled yet</span></a>`;
  const hold = uploadHold(doc), vis = hold ? `On hold: ${inSentence(hold)}` : u.job?.action === 'schedule' && u.visibility === 'private' ? 'Private until release, then public' : VIS_WORDS[u.visibility];
  const tg = videoTarget(doc, u.video), where = platformWords(tg.platforms) + (tg.older ? ', an older setting (not your current answer)' : '');
  const own = titleOwn(u.video, doc)?.short || '';   // R27: a title the owner wrote says so here too
  return html`<a class="card up-mini" href="#/publishing/${u.video.id}" aria-label="Next upload: ${outTitle(u.video)}${own ? ' (' + own + ')' : ''}, ${where}, ${when(u.at, doc)} ${zoneWords(doc)} time, ${vis}">
    <span class="k">Next upload${raw(u.video.demo ? ' · <span class="chip chip-demo"><i aria-hidden="true"></i>Demo data</span>' : '')}</span>
    <span class="t">${outTitle(u.video)}</span><span class="s">${own ? own + ' · ' : ''}${where} · ${when(u.at, doc)} (${relTime(u.at, doc)}) · ${vis}</span></a>`;
}
/** This calendar week (Monday to Sunday in the owner's time zone): videos published or scheduled in it, against the owner's
 *  weekly upload target (his setup answer). Replaces the public guide's long-video "milestone" (R16). Facts only. */
export function uploadWeek(doc, now = Date.now()) {
  const today = dayNumber(now, doc), mon = today - (((today + 3) % 7) + 7) % 7;   // day 0 (1 Jan 1970) was a Thursday
  const from = dayStart(mon, doc).getTime(), to = dayStart(mon + 7, doc).getTime(), inW = (t) => t && new Date(t) >= from && new Date(t) < to;
  const published = doc.videos.filter(v => v.stage === 'published' && inW(v.publishedAt));
  const scheduled = doc.videos.filter(v => v.stage === 'scheduled' && inW(v.scheduledFor));
  return { from, to, published, scheduled, target: Number(doc.profile.cadencePerWeek) || 0 };
}
function weekHtml(doc) {
  const w = uploadWeek(doc), got = [...w.published, ...w.scheduled], n = w.target, appr = approvedWaiting(doc), own = cadenceOwn(doc);
  const range = `${dayWords(w.from, doc)} – ${dayWords(w.to - DAY / 2, doc)}`;
  const item = (v) => { const pub = v.stage === 'published', tg = videoTarget(doc, v);
    const own = titleOwn(v, doc)?.short || '';
    return raw(html`<li><a href="#/publishing/${v.id}">${outTitle(v)}</a><span class="xs faint" style="display:block">${own ? own[0].toUpperCase() + own.slice(1) + ' · ' + (pub ? 'published' : 'scheduled for') : pub ? 'Published' : 'Scheduled for'} ${when(pub ? v.publishedAt : v.scheduledFor, doc)} · ${platformWords(tg.platforms)}${tg.older ? ', an older setting (not your current answer)' : ''}${v.demo ? ' · demo record' : ''}</span></li>`); };
  return html`<section class="card stack ov-week" aria-labelledby="ov-wk" data-slot="week">
    <div class="sec-h"><h2 id="ov-wk" style="font-size:var(--fs-lg)">Uploads this week</h2>${raw(got.some(v => v.demo) ? demoBadge() : '')}</div>
    <p class="xs faint">${range} · ${zoneWords(doc)}</p>
    ${raw(n ? html`<p class="small"><strong>${Math.min(got.length, 99)} of ${n}</strong> published or scheduled · ${own ? raw(html`your target: ${n} a week <span class="faint">(your answer)</span>`) : raw(html`target: ${n} a week <span class="faint">(${cadenceFilledWords(doc)}, not picked by you yet)</span>`)}</p>${raw(own ? '' : html`<p class="xs faint">“Goals and upload cadence” is not answered yet. <a href="#/settings/answer/goals/uploads">Pick your own number in Settings</a></p>`)}
      <div class="prog" role="progressbar" aria-label="Uploads this week against your target" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${Math.min(got.length, n)}"><i style="transform:scaleX(${Math.min(1, got.length / n)})"></i></div>`
      : html`<p class="small muted">Your weekly upload target is not answered yet. <a href="#/settings/answer/goals/uploads">Add it in Settings</a></p>`)}
    ${raw(got.length ? html`<ul class="ov-wk-list">${got.map(item)}</ul>` : html`<p class="small muted">Nothing published or scheduled this week yet.</p>`)}
    ${raw(appr.length ? html`<p class="small muted">${appr.length === 1 ? 'Approved, not scheduled' : `${appr.length} approved, not scheduled`}: ${appr.map(a => `“${outTitle(a.video)}” (take ${a.take.label}${outTitle(a.video) !== a.video.title ? ` of “${a.video.title}”` : ''}${approvedChecks(a.video).length ? `, ${approvedChecks(a.video).length === 1 ? 'a final check needs' : approvedChecks(a.video).length + ' final checks need'} you in Studio` : ''})`).join(', ')}. Scheduling from Tubeline is not built yet.</p>` : '')}
    <a class="small" href="#/publishing">Open Publishing</a>
  </section>`;
}
function queueHtml(doc) {
  const order = (v) => VIDEO_STAGE.indexOf(v.stage);
  const { open, drafts, inProgress } = queueCounts(doc);
  const list = open.slice().sort((a, b) => (isOpenDraft(a) - isOpenDraft(b)) || order(b) - order(a));   // unsent drafts last
  /* say exactly what is counted: one count per kind, with the same buckets Studio uses */
  const QW = { queued: 'queued', producing: 'producing', review: 'to review', approved: 'approved', scheduled: 'scheduled', draft: 'draft', idea: 'idea' };
  const tally = new Map();
  for (const v of open) { const k = QW[videoBucket(v)] || videoBucket(v); tally.set(k, (tally.get(k) || 0) + 1); }
  const ordered = ['queued', 'producing', 'to review', 'approved', 'scheduled', 'draft', 'idea'];
  const subline = open.length ? [...tally].sort((a, b) => ordered.indexOf(a[0]) - ordered.indexOf(b[0])).map(([k, n]) => `${n} ${k === 'draft' && n > 1 ? 'drafts' : k === 'idea' && n > 1 ? 'ideas' : k}`).join(' · ') : 'Nothing in the queue';
  /* where it goes and how long (seconds), then where it stands: each take in the same words as Studio's take page */
  const sub = (v) => {
    const f = videoFormat(v, doc);
    if (v.stage === 'scheduled') return `${f} · ${uploadHold(doc) ? `planned for ${when(v.scheduledFor, doc)} · on hold: ${inSentence(uploadHold(doc))}` : `scheduled for ${when(v.scheduledFor, doc)}`}`;
    /* the same words as Studio's queued group and Research: it waits for RICHARD's AI, and nothing is made or spent (R18) */
    if (isQueued(v)) return `${f} · asked for three takes ${ago(v.productionRequestedAt)} · waits for RICHARD's AI, which is not switched on, so nothing is made or spent`;
    if (isOpenDraft(v)) return `${f} · ${v.seed && seedFor(v) ? 'example draft: three takes can be made now' : 'draft, not sent to production yet'}`;
    if (!v.variants.length) return `${f} · no takes started yet`;
    if (v.stage === 'approved') { const t = v.variants.find(x => x.id === v.approvedVariantId), n = approvedChecks(v).length;
      /* R29: what goes out on his word (the lines and scene words he wrote, the checks he let through), as Publishing lists it */
      const own = titleOwn(v, doc)?.short || '';
      return `${f} · take ${t?.label || '?'} approved${own ? ` (on your word: ${own}; listed in Publishing)` : ''} · ${n ? `${n} final ${n === 1 ? 'check needs' : 'checks need'} you in Studio` : 'waiting: publishing is not built yet'}`; }
    return `${f} · ${v.variants.map(t => `Take ${t.label}: ${takeStatusWords(t, v)}`).join(' · ')}`;
  };
  return html`<section class="sec" aria-labelledby="ov-q">
    <div class="sec-h"><div><h2 id="ov-q">Production queue</h2><div class="sub">${subline}</div>${raw(open.some(v => !['scheduled', 'published'].includes(v.stage)) ? html`<div class="sub">Videos not sent anywhere yet follow your answer to “Where you post and how long”: “${answerWords(doc)}”.</div>` : '')}</div><div class="right">${raw(list.some(v => v.demo) ? demoBadge() : '')}<a class="btn btn-ghost btn-sm" href="#/studio">Open Studio</a></div></div>
    ${raw(list.length ? html`<div class="rows">${list.map(v => { const [w, k] = videoChip(v), lk = videoRowLink(doc, v); return raw(html`<a class="row" href="${lk.href}">${raw(videoCover(v))}
      <span><span class="row-t">${outTitle(v)}</span>${raw(outTitleNote(v) ? html`<span class="row-s" style="display:block">${outTitleNote(v)}</span>` : '')}<span class="row-s" style="display:block">${sub(v)}</span></span>
      <span class="row-end">${raw(lk.label ? html`<span class="small row-cta">${lk.label}</span>` : '')}${raw(chip(w, k))}${raw(ICONS.chev.replace('<svg', '<svg class="chev"'))}</span></a>`); })}</div>`
      : html`<div class="card empty"><p>No videos in production. Ideas from Research become videos here.</p></div>`)}
  </section>`;
}
/* Short videos: views, how much of each video people watched, subscribers and watch time. No click-through rate:
 * Shorts are mostly swiped to in a feed, not clicked from a thumbnail. */
const METRICS = [
  { k: 'views', label: 'Views', v: m => m.views, p: m => m.viewsPrev, f: num },
  { k: 'avgViewPct', label: 'Average viewed', v: m => m.avgViewPct, p: m => m.avgViewPctPrev, f: pct, points: true },
  { k: 'subscribers', label: 'Subscribers gained', v: m => m.subscribersGained, p: m => m.subscribersPrev, f: num },
  { k: 'watchHours', label: 'Watch hours', v: m => m.watchHours, p: m => m.watchHoursPrev, f: num }
];
export function deltaWords(cur, prev, points) {
  if (cur == null || prev == null) return { cls: 'flat', text: 'No earlier period to compare', icon: '' };
  if (points) { const d = Math.round((cur - prev) * 10) / 10; return d === 0 ? { cls: 'flat', text: 'Same as previous 28 days', icon: '' } : { cls: d > 0 ? 'up' : 'down', text: `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} points vs previous 28 days`, icon: d > 0 ? ICONS.arrowUp : ICONS.arrowDown }; }
  const d = delta(cur, prev); if (d == null) return { cls: 'flat', text: 'No earlier period to compare', icon: '' };
  const r = Math.round(d); return r === 0 ? { cls: 'flat', text: 'Same as previous 28 days', icon: '' } : { cls: r > 0 ? 'up' : 'down', text: `${r > 0 ? 'Up' : 'Down'} ${Math.abs(r)}% vs previous 28 days`, icon: r > 0 ? ICONS.arrowUp : ICONS.arrowDown };
}
export const channelSnap = channelSnapshot;   // shell.js owns it now: the top bar and numbersHold read the same snapshot
export const SOURCE_WORDS = { demo: 'Demo data', youtube_data: 'YouTube (public numbers)', youtube_analytics: 'YouTube Analytics', tiktok: 'TikTok (public numbers)', manual: 'Entered by you' };
/** Which platform a snapshot covers, in words. */
export const SNAP_PLATFORM = { youtube: 'YouTube Shorts only', tiktok: 'TikTok only', all: 'YouTube Shorts and TikTok added together' };
function perfHtml(doc) {
  const s = channelSnap(doc), r = latestRefresh(doc);
  if (!s) return html`<section class="sec" aria-labelledby="ov-perf"><div class="sec-h"><h2 id="ov-perf">Performance</h2></div><div class="card empty"><p>No numbers yet. Connect YouTube or TikTok in Settings and Tubeline will show the last 28 days.</p><a class="btn btn-ghost" href="#/settings/connections">Open connections</a></div></section>`;
  const m = s.metrics, tk = (doc.profile.platforms || []).includes('tiktok') && s.platform === 'youtube', h = numbersHold(doc, s);
  /* R20: while the connection these numbers come from is off they cannot refresh, and may be from before it was disconnected */
  return html`<section class="sec" aria-labelledby="ov-perf">
    <div class="sec-h"><div><h2 id="ov-perf">Performance</h2><div class="sub">Last 28 days (${shortDate(s.from)} – ${shortDate(s.to)}) · ${SNAP_PLATFORM[s.platform] || 'YouTube Shorts only'} · ${SOURCE_WORDS[s.source]} · refreshed ${relTime(s.fetchedAt, doc)}${h ? ' · not refreshing' : r.stale ? ' · out of date' : ''}${tk ? ` · no TikTok numbers ${s.source === 'demo' ? 'in the demo' : 'yet'}` : ''}</div></div>
      <div class="right">${raw(s.source === 'demo' ? demoBadge() : '')}${raw(h ? chip('Not refreshing', 'warn') : r.stale ? chip('Stale', 'warn') : '')}</div></div>
    ${raw(h ? html`<p class="note warn">${raw(ICONS.alert)}<span>${holdSentence(doc, h, s)} <a href="#/settings/connections">Connect ${h.name}</a></span></p>` : '')}
    <div class="grid grid-4">${METRICS.map(x => { const c = x.v(m), p = x.p(m), d = deltaWords(c, p, x.points); return raw(html`<a class="card metric" href="#/live?metric=${x.k}&range=28d">
      <span class="k">${x.label}</span><span class="v">${x.f(c)}</span><span class="line" aria-hidden="true"></span><span class="d ${d.cls}">${raw(d.icon)}${d.text}</span></a>`); })}</div>
  </section>`;
}
function betaHtml(doc) {
  const b = betaWeek(doc), base = doc.beta.baselineMinutesPerVideo;
  const range = `${dayWords(b.from, doc)} – ${dayWords(b.to, doc)} (today)`;
  const helpWords = b.help.length ? b.help.slice(0, 2).map(h => `${STAGE_WORDS[h.s]} (take ${h.t.label})`).join(', ') + (b.help.length > 2 ? '…' : '') : 'None';
  /* Spend always means the same thing: money actually charged for videos with a take approved inside Tubeline in the last 7 days,
   * traceable to each take's cost list in Studio. Demo records' made-up costs are never counted (they have no cost list). */
  const pubDemo = b.published.length && b.published.every(v => v.demo);
  const charged = (v) => v.variants.reduce((a, t) => a + t.costs.filter(c => !c.estimate).reduce((n, c) => n + c.amount, 0), 0);
  const appSpend = b.withApproval.reduce((a, v) => a + charged(v), 0);
  /* R19: these tiles count what is approved NOW. An approval reached this week and then taken back is not "missing": the
   * activity log shows it, so say it was reached and taken back (and so is not counted), never "no take has been approved". */
  const nb = b.takenBack.length, backShort = nb === 1 ? 'the approval from the last 7 days was taken back (see below)' : `${nb} approvals from the last 7 days were taken back (see below)`;
  const noneNow = nb ? `No take is approved now: ${backShort}` : 'Missing: no take has been approved inside Tubeline in the last 7 days';
  const spendStat = ['Charged per approved video', b.withApproval.length ? money(appSpend / b.withApproval.length) : '—',
    b.withApproval.length ? `${money(appSpend)} actually charged across ${b.withApproval.length} with a take approved in Tubeline in the last 7 days and still approved${doc.mode === 'demo' ? '. The demo charges nothing; estimates are in each take\'s costs in Studio' : ''}` : noneNow];
  const finDemo = b.completed.length && b.completed.every(v => v.demo);
  const stats = [
    [`Videos approved, scheduled or published${finDemo ? ' (demo)' : ''}`, String(b.completed.length), `Approved, scheduled or published now, and got there in the last 7 days${nb ? `. Not counted: ${nb === 1 ? 'one' : nb} whose approval was taken back (see below)` : ''}`],
    [`Videos published${pubDemo ? ' (demo)' : ''}`, String(b.published.length), pubDemo ? 'Demo records marked as published in the last 7 days, not real uploads' : 'Went live in the last 7 days'],
    spendStat,
    ['Days from idea to publish', b.i2p.length ? `${Math.round(b.i2p.reduce((a, x) => a + x, 0) / b.i2p.length)} days` : '—', b.i2p.length ? `Average of ${b.i2p.length} published in the last 7 days` : 'Missing: published videos are not linked to their idea yet'],
    ['First-pass approvals', b.withApproval.length ? `${b.firstPass.length} of ${b.withApproval.length}` : '—', b.withApproval.length ? 'Approved at version 1, with no change asked for on any take of that video' : noneNow],
    ['Take stages that failed or were retried', String(b.help.length), b.help.length ? `All current takes, not only the last 7 days: ${helpWords}` : 'None in any current take']
  ];
  let saved = '';
  if (base == null) saved = html`<form class="inline-form" data-form="baseline" style="margin-top:4px">
      <div class="field" style="flex:1 1 320px"><label for="ov-base">How many minutes does one video take you by hand today?</label>
        <span class="xs faint" id="ov-base-h">From idea to upload, without Tubeline. Used only to estimate time saved.</span></div>
      <div class="field"><input class="input" id="ov-base" name="min" type="number" min="1" max="6000" step="1" aria-describedby="ov-base-h" inputmode="numeric" placeholder="e.g. 360" required></div>
      <button class="btn btn-primary" type="submit">Save baseline</button></form>`;
  else {
    const per = Math.max(0, base - REVIEW_MIN_ASSUMED), est = per * b.completed.length;
    saved = html`<div class="card card-2 stack" data-focus-target="saved" tabindex="-1">
      <div class="row-flex" style="justify-content:space-between"><strong>Estimated time saved in the last 7 days: ${est >= 60 ? `${Math.floor(est / 60)} h ${est % 60 ? (est % 60) + ' min' : ''}` : `${est} min`}</strong><button class="btn btn-quiet btn-sm" type="button" data-act="rebase">Change baseline</button></div>
      <p class="small muted">This is an estimate, not a measurement. How it is worked out:</p>
      <ul class="assume"><li>Your baseline: ${base} minutes per video by hand (you entered this).</li>
        <li>Your time in Tubeline: assumed ${REVIEW_MIN_ASSUMED} minutes per video for review and approval. Tubeline does not time you yet.</li>
        <li>Saved per video: ${base} − ${REVIEW_MIN_ASSUMED} = ${per} minutes, times ${b.completed.length} ${b.completed.length === 1 ? 'video' : 'videos'} approved, scheduled or published now that got there in the last 7 days${b.takenBack.length ? ` (${b.takenBack.length === 1 ? 'a video whose approval was' : 'videos whose approvals were'} taken back ${b.takenBack.length === 1 ? 'is' : 'are'} not counted)` : ''}.</li>
        ${raw(doc.mode === 'demo' ? '<li>Those videos are demo records, so this figure is illustrative.</li>' : '')}</ul></div>`;
  }
  return html`<section class="sec" aria-labelledby="ov-beta">
    <div class="sec-h"><div><h2 id="ov-beta">Beta measurement</h2><div class="sub">Last 7 days, ${range} · is Tubeline saving you time?</div></div>${raw(doc.mode === 'demo' ? demoBadge() : '')}</div>
    <div class="beta" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">${stats.map(([k, v, s]) => raw(html`<div class="stat"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span></div>`))}</div>
    ${raw(nb ? html`<p class="note">${raw(ICONS.info)}<span>${takenBackWords(b)}. These figures count only what is approved now; once you approve ${nb === 1 ? 'it' : 'them'} again in Studio, ${nb === 1 ? 'it counts' : 'they count'}.${raw(nb === 1 ? html` <a href="#/studio/${b.takenBack[0].v.id}">Open it in Studio</a>` : '')}</span></p>` : '')}
    ${raw(saved)}
  </section>`;
}
const PROVIDER = { youtube: 'YouTube', tiktok: 'TikTok', elevenlabs: 'ElevenLabs' };
const FIELD_WORDS = { name: 'name', niche: 'niche', subtopics: 'subtopics', language: 'language', audience: 'audience', format: 'places you post', platforms: 'places you post', lengthSec: 'video length', lengthMin: 'video length', tone: 'tone', voiceId: 'voice',
  goal: 'goal', cadencePerWeek: 'uploads a week', budgetPerVideo: 'budget per video', budgetPerMonth: 'monthly budget', timezone: 'time zone', boundaries: 'creative boundaries', availability: 'review times' };
const isItem = (e) => /^(studio|publish|idea)\./.test(e.action);
/** Which setup question a stored profile field belongs to ("platforms" and "lengthSec" are one answer). */
const QUESTION_OF = { name: 'name', niche: 'niche', subtopics: 'niche', language: 'audience', audience: 'audience', format: 'format', platforms: 'format', lengthSec: 'format', lengthMin: 'format',
  tone: 'voice', voiceId: 'voice', goal: 'goals', cadencePerWeek: 'goals', budgetPerVideo: 'budget', budgetPerMonth: 'budget', timezone: 'timezone', boundaries: 'boundaries', availability: 'availability' };
const QUESTION_LABEL = Object.fromEntries(SETUP_FIELDS.map(f => [f.k, f.label]));
/** A saved setup answer (setup or Settings). Starting setup again and finishing it are their own rows. */
const isAnswer = (e) => e.action === 'profile.update';
/** One plain sentence per event. Uses the event's own words when it has them. */
/** True when a batch holds sample ideas (hand-written examples), not ideas made for this channel by RICHARD. */
function sampleBatch(doc, id) {
  const b = (doc?.ideaBatches || []).find(x => x.id === id), ideas = (doc?.ideas || []).filter(i => i.batchId === id);
  if (ideas.length) return !ideas.some(i => i.source === 'richard_ai');
  return b ? b.demo : doc?.mode !== 'live';
}
export function eventWords(e, doc) {
  const [ns, verb] = e.action.split('.'), who = PROVIDER[e.target] || e.target;
  if (ns === 'connection') {
    const acc = e.detail ? ` (${e.detail})` : '';
    return ({ connected: `Connected ${who}${acc}`, skipped: `Skipped connecting ${who} for now`, not_connected: `Disconnected ${who}`, expired: `${who} access expired`, error: `${who} connection had a problem`,
      testing: `Checked the ${who} connection`, verify: `Confirmed ${e.detail || 'the channel'} is the right channel`, unverify: `Marked ${e.detail || 'the channel'} as not confirmed`, update: `Updated the ${who} connection` })[verb] || `Changed the ${who} connection`;
  }
  if (e.action === 'idea.batch') { const n = parseInt(e.detail, 10) || 5; return `${n} ${sampleBatch(doc, e.target) ? 'sample' : 'new'} ${n === 1 ? 'idea' : 'ideas'} added`; }
  /* R28: with how many questions were answered, so a list of the answers that CHANGED ("Updated 8 setup answers") above it never
   * reads as if the other answers were lost */
  if (e.action === 'setup.finish') { const m = /^Setup finished( again)?: (\d+) of (\d+) answers(.*)$/.exec(e.detail || '');
    return m ? `Finished setup${m[1] || ''}: ${m[2]} of ${m[3]} questions answered${m[4]}` : 'Finished setup'; }
  if (e.action === 'setup.restart') return 'Started setup again';
  if (e.action === 'studio.request_changes') { const w = requestWords(e, doc); if (w) return w; }
  if (e.action === 'studio.change') { const w = changeWords(e, doc); if (w) return w; }
  if (e.action === 'studio.approve') { const w = approveWords(e, doc); if (w) return w; }
  if ((e.action === 'studio.stage_failed' || e.action === 'studio.retry') && e.detail) return e.detail.replace(/^((?:Take|Retried take) \w+: )(\w+)/, (m, a, k) => a + (STAGE_WORDS[k] ? STAGE_WORDS[k].toLowerCase() : k));
  if (e.detail) return e.detail;
  if (e.action === 'profile.update') return `Updated your ${e.target.split(', ').map(f => FIELD_WORDS[f] || f).join(', ')}`;
  return ({ analytics: 'Refreshed channel numbers', studio: 'Studio updated a video', publish: 'Publishing updated a video', idea: 'Updated an idea' })[ns] || 'Workspace updated';
}
/* ---------- what a title was changed to (R24) ----------
 * Studio saves a title change as "the title" (from Request changes, and "the title, from the final checks" from Fix it), and
 * the store's line says only "Changed title", so the log could not show what the title became. The take keeps its title and,
 * per version, which fields each change touched ("Changed title, cover text"). So the title a version made is the take's title
 * now, unless a later version changed the title again: then the row says which version did, and quotes nothing it cannot know. */
const META_CHANGE = /^Changed ((?:title|description|cover text)(?:, (?:title|description|cover text))*)$/;
const changesTitle = (h) => String(h?.what || '').split('; ').some(w => { const m = META_CHANGE.exec(w.trim()); return !!m && m[1].split(', ').includes('title'); });
export function titleMadeIn(t, version) {
  if (!t || !(version > 0)) return null;
  const later = (t.history || []).filter(h => h.version > version && changesTitle(h)).sort((a, b) => a.version - b.version)[0];
  return later ? { later: later.version } : { title: t.title || '' };
}
/** "the title" in a change list gets what it was changed to. Lines that already quote it are left alone. */
export function quoteTitle(words, t, version) {
  const s = String(words || ''); if (!/\bthe title(?=$|,| and )/.test(s)) return s;
  const m = titleMadeIn(t, version); if (!m || (!m.later && !m.title)) return s;
  return s.replace(/\bthe title(?=$|,| and )/, m.later ? `the title (changed again in version ${m.later})` : `the title (changed to “${m.title}”)`);
}
/** The store's own change line ("Take A v3: Changed title, cover text"), with the new title quoted the same way. */
function changeWords(e, doc) {
  const m = /^Take (\w+) v(\d+): (.*)$/.exec(e.detail || ''); if (!m) return '';
  const v = (doc?.videos || []).find(x => x.id === e.target), t = v?.variants.find(x => x.label === m[1]);
  if (!t) return '';
  const parts = m[3].split('; ').map(w => { const k = META_CHANGE.exec(w.trim()); if (!k || !k[1].split(', ').includes('title')) return w;
    const q = titleMadeIn(t, Number(m[2])); if (!q || (!q.later && !q.title)) return w;
    return w.replace(/\btitle\b/, q.later ? 'title (changed again in version ' + q.later + ')' : `title to “${q.title}”`); });
  return `Take ${m[1]} v${m[2]}: ${parts.join('; ')}`;
}
/** R30: the approval line says whether he watched what he approved, as Publishing and Overview do ("Approved take C (version 2)"
 *  read as a plain approval). Only the approval that stands now is read: the take and its cut are still the ones approved, so
 *  what Studio kept of the playing (shell.js approvalWatch) is about that cut. Played only after approving, or an approval taken
 *  back since: Tubeline cannot tell what was watched before, so the line says nothing more. */
function approveWords(e, doc) {
  const m = /^Approved take (\w+) \(version (\d+)\)/.exec(e.detail || ''); if (!m) return '';
  const v = (doc?.videos || []).find(x => x.id === e.target), t = v?.variants.find(x => x.id === v.approvedVariantId);
  if (!t || t.label !== m[1] || t.version !== Number(m[2])) return '';
  const latest = (doc.audit || []).filter(x => x.action === 'studio.approve' && x.target === v.id).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  if (latest !== e) return '';
  const w = approvalWatch(v, doc); if (!w) return '';
  if (w.unwatched) return `${e.detail}, without watching it (Tubeline has no record of this cut being played)`;
  if (!w.after && w.sec < w.n - 1) return `${e.detail}, after watching ${w.sec} s of its ${w.n} s cut`;
  return '';
}
/** A change request in words. Studio saves a request with the version its changes made, so "on take B v2" would read as if
 *  it was asked on version 2: say which version it was asked on and which one it made. The engine closing a request once
 *  that version is finished is saved as an edit by Tubeline: say that the changes are made. */
function requestWords(e, doc) {
  const m = /take (\w+) v(\d+)/.exec(e.detail || ''); if (!m) return '';
  const [, label, ver] = m, n = Number(ver), v = (doc?.videos || []).find(x => x.id === e.target), t = v?.variants.find(x => x.label === label);
  /* saved since R14: the request carries the version reviewed and the version its changes made (madeVersion) */
  const near = t && (doc.feedback || []).filter(x => x.requestChanges && x.variantId === t.id && x.madeVersion && Math.abs(new Date(x.createdAt) - new Date(e.at)) < 5000)[0];
  if (near && !/^Edited feedback/.test(e.detail || '')) { const p = requestParts(near), note = p.note ? ` “${p.note.slice(0, 80)}${p.note.length > 80 ? '…' : ''}”` : '';
    return `Asked for changes on take ${label}, version ${near.version}${p.changed ? `: ${quoteTitle(p.changed, t, near.madeVersion)}` : ''}${note}. Made into version ${near.madeVersion}`; }
  if (/^Edited feedback/.test(e.detail || '')) return e.actor === 'system' ? `The changes you asked for on take ${label} are made (version ${n}). Request closed` : `Closed your change request on take ${label}`;
  const f = t && (doc.feedback || []).filter(x => x.requestChanges && x.variantId === t.id && x.version === n).sort((a, b) => Math.abs(new Date(a.createdAt) - new Date(e.at)) - Math.abs(new Date(b.createdAt) - new Date(e.at)))[0];
  if (!f) return `Asked for changes on take ${label}`;
  const p = requestParts(f), st = requestState(f, t), made = !!p.changed || ['made', 'making', 'closed'].includes(st?.state) && n > 1;
  /* the version it was asked on: just before the first change saved with this request */
  const hs = (t.history || []).filter(h => h.actor === 'owner' && h.version <= n && new Date(f.createdAt) - new Date(h.at) >= -1000 && new Date(f.createdAt) - new Date(h.at) < 15000);
  const from = made ? (hs.length ? Math.min(...hs.map(h => h.version)) - 1 : n - 1) : n;
  const note = p.note ? ` “${p.note.slice(0, 80)}${p.note.length > 80 ? '…' : ''}”` : '';
  return made ? `Asked for changes on take ${label}, version ${from}${p.changed ? `: ${quoteTitle(p.changed, t, n)}` : ''}${note}. Made into version ${n}` : `Asked for changes on take ${label}, version ${n}${note}`;
}
/** Where an activity row should open. Idea rows open the Ideas tab in Research: older saved entries
 * (no tab=ideas, or a draft saved before links pointed at the idea) are sent there too. */
export function activityLink(doc, e) {
  let link = e.link || '';
  if (e.action === 'idea.save_draft') {
    const v = doc.videos.find(x => x.id === e.target), i = (doc.ideas || []).find(x => x.id === e.target);
    if (v && isOpenDraft(v)) link = draftLink(doc, v);
    else if (i) link = '#/research?tab=ideas&idea=' + encodeURIComponent(i.id);
  }
  if (e.action === 'research.refresh') link = '#/research?tab=channels';
  if (/^#\/research\?/.test(link)) {
    const q = new URLSearchParams(link.split('?')[1]);
    if ((q.has('idea') || q.has('batch')) && q.get('tab') !== 'ideas') { q.set('tab', 'ideas'); link = '#/research?' + q.toString(); }
  }
  return link;
}
/** Who a row is credited to. Idea batches and channel-list refreshes are Tubeline's work, whatever actor the event
 * was saved with: a refresh can start on its own when Research opens, and sample ideas are hand-written examples,
 * so crediting them to the owner ("You") or to RICHARD would claim something that did not happen. */
export function creditOf(doc, e) {
  if (e.action === 'idea.batch' || e.action === 'research.refresh' || e.action === 'analytics.refresh') return 'system';
  /* the demo ships with a few made-up studio and publishing events about its sample videos: nobody in this
   * workspace did them, so they are credited to the demo, not to "You" or RICHARD */
  const v = /^(studio|publish)\./.test(e.action) && (doc.videos || []).find(x => x.id === e.target);
  if (v && v.demo && / \(demo\)$/.test(e.detail || '')) return 'sample';
  return e.actor;
}
/** A saved answer reads the same wherever it was edited: setup says 'Set “Question” to “…”', and Settings saved 'Changed
 *  “Question” to “…”' before R19 (it says Set now). Old entries are shown with the same verb, so one action has one verb. */
const answerDetail = (e) => String(e.detail || '').replace(/^Changed (?=“)/, 'Set ');
/* ---------- connections in the activity list (R20) ----------
 * The store logs one event per status change ('connection.testing', 'connection.connected', 'connection.not_connected', …),
 * not which button was pressed. Connect, Test connection and Reconnect all log "testing" then "connected", so what happened
 * depends on the status BEFORE: each provider's events are replayed from the oldest, starting from the workspace's first state
 * (the demo's own connections, or nothing connected). Only events right next to each other in the log (same place, same
 * person) make one row: a press and its result, and a channel confirmed straight after. A disconnect is always its own row,
 * so it is never folded into the next connect ("Connected YouTube and confirmed the channel" hid it before). */
let demoStart = null;
const startStatus = (doc, p) => doc.mode === 'demo' ? ((demoStart ||= demoWorkspace().connections)[p]?.status || CONN.NONE) : CONN.NONE;
const RESULTS = [CONN.OK, CONN.ERROR, CONN.EXPIRED];
/** Event id -> its group {p, actor, first, before, result, unverify, verify, account}. */
export function connectionGroups(doc) {
  const asc = doc.audit.map((e, i) => [e, i]).sort((a, b) => (a[0].at < b[0].at ? -1 : a[0].at > b[0].at ? 1 : a[1] - b[1])).map(x => x[0]);
  const out = new Map(), now = {};
  let g = null;
  for (const e of asc) {
    if (!e.action.startsWith('connection.')) { g = null; continue; }
    const p = e.target, verb = e.action.slice(11), before = p in now ? now[p] : startStatus(doc, p);
    if (Object.values(CONN).includes(verb)) now[p] = verb;
    const open = g && g.p === p && g.actor === e.actor;
    const fits = open && ((g.first === CONN.TESTING && !g.result && (verb === CONN.TESTING || RESULTS.includes(verb)))
      || (g.result === CONN.OK && verb === 'unverify' && !g.unverify && !g.verify) || (g.result === CONN.OK && verb === 'verify' && !g.verify));
    if (!fits) g = { p, actor: e.actor, first: verb, before, result: verb === CONN.OK ? CONN.OK : '', unverify: false, verify: false, account: '', last: e };
    else if (RESULTS.includes(verb)) g.result = verb;
    else if (verb === 'unverify') g.unverify = true;
    else if (verb === 'verify') g.verify = true;
    if (e.detail && !g.account) g.account = e.detail;
    g.last = e; out.set(e.id, g);
  }
  return out;
}
/** One plain sentence for a group of connection events. */
export function connectionWords(g) {
  const name = PROVIDER[g.p] || g.p, acc = g.account ? ` (${g.account})` : '', what = g.p === 'youtube' ? 'the channel' : 'the account';
  if (g.first === CONN.TESTING || g.first === CONN.OK) {
    const had = g.before === CONN.OK;   // it was already connected: a test or a reconnect, not a new connection
    if (!g.result) return had ? `Started checking the ${name} connection` : `Started connecting ${name}`;
    if (g.result === CONN.ERROR) return `${name} connection had a problem`;
    if (g.result === CONN.EXPIRED) return `${name} access expired`;
    if (had && g.unverify) return g.verify ? `Reconnected ${name} and confirmed ${what} again` : `Reconnected ${name}${acc}, so ${what} had to be confirmed again`;
    if (had) return g.verify ? `Checked the ${name} connection and confirmed ${what}` : `Checked the ${name} connection: connected to ${g.account || name}`;
    return g.verify ? `Connected ${name} and confirmed ${what}` : `Connected ${name}${acc}`;
  }
  if (g.first === CONN.NONE) return [CONN.NONE, CONN.SKIPPED].includes(g.before) ? `Set ${name} to not connected` : `Disconnected ${name}`;
  return eventWords(g.last);
}
/** Saved answers made one after another (same person, each within MERGE_MS of the next) form a run. A run of DIFFERENT
 *  questions is one row that names them, as Settings does ('Updated 2 setup answers: “Preferred name” and “Voice and tone”'). A run in
 *  which any answer was changed more than once (45 s to 30 s, then back to 45 s) is listed event by event, each with the value
 *  it was set to, so two changes never read as one and an older value is never the only one shown (R21). Starting setup again
 *  is always its own row. */
const MERGE_MS = 30 * 60e3;
const andList = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
/** Every row of the activity list, newest first. No limit by default: the list keeps everything the workspace keeps (R21:
 *  a cap of 40 rows pushed the demo's own "Published …" out after a normal session, while Publishing and Live still list it). */
export function activityRows(doc, limit = Infinity) {
  const ev = doc.audit.map((e, i) => [e, i]).sort((a, b) => (a[0].at < b[0].at ? 1 : a[0].at > b[0].at ? -1 : b[1] - a[1])).map(x => x[0]), rows = [];
  const groups = connectionGroups(doc), seen = new Set();
  const qsOf = (e) => [...new Set(String(e.target || '').split(', ').map(f => QUESTION_OF[f]).filter(Boolean))];
  const answerRow = (e, actor) => { const qs = qsOf(e);
    return { setup: true, actor, at: e.at, link: '#/settings', e, text: e.detail ? answerDetail(e)
      : qs.length === 1 ? `${actor === 'richard' ? 'Saved' : 'Updated'} your answer to “${QUESTION_LABEL[qs[0]]}”` : eventWords(e, doc) }; };
  for (const e of ev) {
    const prev = rows[rows.length - 1];
    if (isAnswer(e) && prev?.run && prev.actor === e.actor && new Date(prev.run[prev.run.length - 1].at) - new Date(e.at) <= MERGE_MS) { prev.run.push(e); continue; }
    if (e.action.startsWith('connection.')) {
      const g = groups.get(e.id); if (g && seen.has(g)) continue;   // the group's newest event already made its row
      if (g) seen.add(g);
      rows.push({ conn: e.target, actor: e.actor, at: e.at, text: g ? connectionWords(g) : eventWords(e), link: e.link || '#/settings/connections', e }); continue;
    }
    rows.push(isAnswer(e) ? { run: [e], actor: e.actor, at: e.at, e }
      : { actor: creditOf(doc, e), at: e.at, text: eventWords(e, doc), link: activityLink(doc, e), item: isItem(e), e });
  }
  const out = rows.flatMap(r => {
    if (!r.run) return [r];
    const per = r.run.map(qsOf), all = [...new Set(per.flat())];
    /* one row only when every saved answer in the run is a different question; otherwise every change is listed */
    if (r.run.length === 1 || all.length !== per.reduce((n, q) => n + q.length, 0) || per.some(q => !q.length)) return r.run.map(e => answerRow(e, r.actor));
    const order = SETUP_FIELDS.map(f => f.k).filter(k => all.includes(k));
    /* R28: setup saves only an answer that changed (Continue on an answer as it came records nothing), so in a setup run say
     * that the others are not listed: "Updated 8 setup answers" after all 10 were answered read as if 2 were lost */
    const newest = r.run[0].at, oldest = r.run[r.run.length - 1].at;
    const inSetup = doc.audit.some(x => x.action === 'setup.finish' && x.at >= newest && new Date(x.at) - new Date(newest) <= MERGE_MS)
      || (!doc.setup?.done && !!doc.setup?.startedAt && oldest >= doc.setup.startedAt);
    return [{ setup: true, actor: r.actor, at: r.at, link: '#/settings', e: r.e,
      text: `${r.actor === 'richard' ? 'Saved' : 'Updated'} ${all.length} setup answers: ${andList(order.map(k => `“${QUESTION_LABEL[k] || k}”`))}${inSetup ? '. Answers you kept as they were are not listed' : ''}` }];
  });
  return out.slice(0, limit);          // newest first, in order, so no step of the journey is skipped
}
const FEED_FIRST = 8;                    // rows shown before "Show … earlier"
const AUDIT_KEEP = 500;                  // store.js keeps the latest 500 events (contracts.js trims old saves to the same)
function feedRow(doc, r, first) {
  const who = { owner: '', richard: 'R', system: 'T', sample: 'D' }, whoName = { owner: 'You', richard: 'RICHARD', system: 'Tubeline', sample: 'Demo example' };
  const by = whoName[r.actor] || 'Tubeline';
  /* the first earlier row takes focus when the list opens: its link, or the row itself when it has no link */
  return html`<li${raw(first && !r.link ? ' tabindex="-1" data-first-older' : '')}><span class="who ${r.actor === 'richard' ? 'richard' : ''}" aria-hidden="true">${r.actor === 'owner' ? (doc.profile.name || 'You')[0] : who[r.actor] || 'T'}</span>
      <span><span class="sr-only">${by}: </span>${raw(r.link ? html`<a href="${r.link}"${raw(first ? ' data-first-older' : '')}>${r.text}</a>` : esc(r.text))}<span class="t" style="display:block">${by} · <time datetime="${r.at}" title="${when(r.at, doc)}">${relTime(r.at, doc)}</time></span></span></li>`;
}
/** The list, newest first. Earlier rows open below the first eight, and the button that opens them stays at the END of the
 *  list, so "Show fewer" is never in the middle of it (R21). */
function activityHtml(doc, open) {
  const all = activityRows(doc), older = all.length - FEED_FIRST, show = open && older > 0;
  const full = doc.audit.length >= AUDIT_KEEP;
  return html`<section class="card sec" aria-labelledby="ov-act">
    <div class="sec-h"><h2 id="ov-act" style="font-size:var(--fs-lg)">Recent activity</h2>${raw(doc.mode === 'demo' ? demoBadge() : '')}</div>
    ${raw(all.length ? html`<ul class="feed" id="ov-feed">${all.slice(0, show ? all.length : FEED_FIRST).map((r, i) => raw(feedRow(doc, r, i === FEED_FIRST)))}</ul>`
      : '<p class="muted small">Nothing yet. Changes you and RICHARD make are listed here.</p>')}
    ${raw(full && (show || older <= 0) ? `<p class="xs faint feed-note">Tubeline keeps your latest ${AUDIT_KEEP} changes, so older ones are no longer listed here.</p>` : '')}
    ${raw(older > 0 ? html`<div class="feed-more"><button class="feed-toggle small" type="button" data-act="feed-more" aria-expanded="${show ? 'true' : 'false'}" aria-controls="ov-feed">${show ? 'Show fewer' : `Show ${older} earlier`}</button></div>` : '')}
  </section>`;
}

function paint(root, ctx) {
  const doc = ctx.doc, na = nextAction(doc);
  const m = html`<div class="page">
    <div class="hero">
      <div class="stack" style="gap:var(--sp-6)">${raw(bandHtml(doc, na))}${raw(attentionHtml(doc, na))}${raw(upCompactHtml(doc))}</div>
      <div class="stack side" style="gap:var(--sp-4);align-content:start">${raw(uploadHtml(doc))}${raw(weekHtml(doc))}</div>
    </div>
    ${raw(queueHtml(doc))}
    ${raw(perfHtml(doc))}
    ${raw(betaHtml(doc))}
    ${raw(activityHtml(doc, !!root._moreOpen))}
  </div>`;
  if (root._html === m) return false;
  root._html = m; root.innerHTML = m; return true;
}

export default {
  title: 'Overview',
  render(el, ctx) {
    const root = document.createElement('div'); el.append(root);
    paint(root, ctx);
    /* R27: drawn before the example project's script loaded: repaint once it is in, so a title the owner wrote is marked */
    afterSeeds(ctx.doc, () => { if (root.isConnected) this.update(el, { ...ctx, doc: ctx.store.get() }, 'seed'); });
    /* "5 minutes ago" keeps up with the clock even when nothing else changes */
    const self = this, tick = setInterval(() => { if (!root.isConnected) { clearInterval(tick); return; } self.update(el, { ...ctx, doc: ctx.store.get() }, 'clock'); }, 30000);
    root.addEventListener('submit', (e) => {
      const f = e.target.closest('[data-form=baseline]'); if (!f) return; e.preventDefault();
      const v = Number(f.min.value); if (!(v > 0)) { f.min.focus(); return; }
      root._focus = 'saved'; ctx.store.ACTIONS.setBaseline(v); ctx.toast('Baseline saved. Time saved is now estimated below.', { kind: 'ok' });
    });
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-act=rebase]')) { root._focus = 'base-input'; ctx.store.ACTIONS.setBaseline(null); }
      /* Recent activity: open or close the earlier rows. Opening puts focus on the first earlier row (where the button was);
       * closing keeps focus on the button, which is back under the first eight rows, and brings it into view. */
      if (e.target.closest('[data-act=feed-more]')) {
        root._moreOpen = !root._moreOpen;
        const y = scrollY; paint(root, { ...ctx, doc: ctx.store.get() }); scrollTo(0, y);
        if (root._moreOpen) root.querySelector('[data-first-older]')?.focus({ preventScroll: true });
        else { const b = root.querySelector('[data-act=feed-more]'); b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }); }
      }
    });
  },
  update(el, ctx, why) {
    const root = el.firstElementChild; if (!root || why === 'status' || why === 'ui') return;
    /* the production engine saves every few seconds while takes are made: repaint only when the page really changes,
     * and put keyboard focus back on the same link or button */
    const y = scrollY, f = root._focus, typed = document.getElementById('ov-base')?.value, hadFocus = document.activeElement?.id === 'ov-base'; root._focus = '';
    const a = root.contains(document.activeElement) ? document.activeElement : null;
    const key = a && !hadFocus ? [a.getAttribute('href') || '', a.dataset.act || '', a.dataset.focus || '', a.textContent.trim().slice(0, 60)] : null;
    if (!paint(root, ctx) && !f) return;   // paint keeps Recent activity open or closed (root._moreOpen)
    scrollTo(0, y);
    const inp = document.getElementById('ov-base'); if (inp && typed) inp.value = typed; if (inp && hadFocus) inp.focus({ preventScroll: true });
    if (key) { const all = [...root.querySelectorAll('a[href], button, li[tabindex]')]; (all.find(x => (x.getAttribute('href') || '') === key[0] && (x.dataset.act || '') === key[1] && x.textContent.trim().slice(0, 60) === key[3]) || all.find(x => key[0] && x.getAttribute('href') === key[0]) || all.find(x => key[2] && x.dataset.focus === key[2]))?.focus({ preventScroll: true }); }
    if (f === 'saved') root.querySelector('[data-focus-target=saved]')?.focus({ preventScroll: true });
    if (f === 'base-input') document.getElementById('ov-base')?.focus({ preventScroll: true });
  }
};
