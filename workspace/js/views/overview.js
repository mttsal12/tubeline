/* Overview (builder A): next action first, then what needs the owner, the next upload, the queue, numbers,
 * the plan milestone, beta measurement and recent activity. Every number is computed from the workspace document;
 * where data is missing the card says what is missing instead of guessing.
 */
import { html, raw, esc, chip, demoBadge, thumb, when, rel, num, money, pct, delta, tz } from '../ui.js';
import { missingSetupFields } from '../store.js';
import { ICONS, decorThumb, isDemoSample, videoBucket, ago, isQueued, isOpenDraft, draftLink, queueCounts, videoChip, videoRowLink, weekNow, attention, failedStages, readyTakes, blockingProviders, nextUpload, latestRefresh, uploadHold, waitingUploads, STAGE_WORDS, VSTAGE_WORDS, VIS_WORDS, PROVIDER_WORDS } from '../shell.js';
import { loadGuide, allWeeks, weekStats, nextStep } from './plan.js';
import { STAGES, VIDEO_STAGE } from '../contracts.js';

const DAY = 864e5;
const REVIEW_MIN_ASSUMED = 30;   // owner minutes per video in Tubeline, until the app measures it

function greeting(doc) {
  let h = new Date().getHours();
  try { h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz(doc) }).format(new Date())); } catch {}
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
const shortDate = (ymd) => ymd ? new Date(ymd + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '—';
const tzShort = (doc) => { try { return new Intl.DateTimeFormat(undefined, { timeZone: tz(doc), timeZoneName: 'short' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value || tz(doc); } catch { return tz(doc); } };

/* ---------- the one next action ---------- */
export function nextAction(doc, D) {
  const miss = missingSetupFields(doc);
  if (!doc.setup.done) return { key: 'setup', title: 'Finish setup with RICHARD', href: '#/setup', cta: 'Finish setup with RICHARD',
    why: miss.length ? `${miss.length} of 10 answers still missing: ${miss.slice(0, 3).map(f => f.label.toLowerCase()).join(', ')}${miss.length > 3 ? ' and more' : ''}. They set your Research, Studio defaults and schedule.` : 'Your answers are in. Confirm them with RICHARD to unlock the full workspace.' };
  const f = failedStages(doc)[0];
  if (f) return { key: 'failed', title: `Take ${f.take.label} stopped at ${STAGE_WORDS[f.stage].toLowerCase()}${isDemoSample(f.video) ? ' (demo sample)' : ''}`, href: `#/studio/${f.video.id}?take=${f.take.id}`, cta: 'Open this take in Studio',
    why: `${f.video.title}. ${f.state.error || 'This stage needs you before the take can finish.'}` };
  const r = readyTakes(doc)[0];
  if (r) return { key: 'review', title: `Review ${r.takes.length} ${r.takes.length === 1 ? 'take' : 'takes'} of “${r.video.title}”${isDemoSample(r.video) ? ' (demo sample)' : ''}`, href: `#/studio/${r.video.id}`, cta: 'Review takes', why: 'Pick the take you like best. Nothing is published until you approve one.' };
  const b = blockingProviders(doc)[0];
  if (b) return { key: 'connect', title: `Connect ${PROVIDER_WORDS[b.provider]}`, href: '#/settings/connections', cta: `Connect ${PROVIDER_WORDS[b.provider]}`, why: b.why };
  const w = waitingUploads(doc);
  if (w.length && uploadHold(doc) === 'Channel not confirmed') return { key: 'confirm', title: 'Confirm your YouTube channel', href: '#/settings/connections', cta: 'Confirm your channel',
    why: `Nothing uploads until you confirm ${doc.connections.youtube.account || 'the connected channel'} is the right channel. ${w.length} ${w.length === 1 ? 'video is' : 'videos are'} waiting to go out.` };
  const qv = doc.videos.filter(isQueued).sort((a, b) => (a.productionRequestedAt < b.productionRequestedAt ? 1 : -1))[0];
  if (qv) return { key: 'queued', title: `“${qv.title}” is queued for production`, href: `#/studio/${qv.id}`, cta: 'See what happens next',
    why: `You asked for three takes ${ago(qv.productionRequestedAt)}. RICHARD makes them once video making is switched on. Nothing is being spent.` };
  const s = D ? nextStep(D, doc) : null;
  if (s) return { key: 'plan', title: s.task.t, href: `#/plan?week=${s.week.n}`, cta: 'Open this step', why: `Week ${s.week.n} of your plan · about ${s.task.time}, ${s.task.cost}.` };
  return { key: 'plan', title: D ? 'Every plan step is ticked' : 'Open your Channel plan', href: '#/plan', cta: 'Open Channel plan', why: D ? 'Nice work. Review your numbers in Live and plan your next ten weeks.' : 'Your weekly steps live in the Channel plan.' };
}

/* ---------- beta measurement ---------- */
const DONE_ACTIONS = ['studio.approve', 'publish.schedule', 'publish.upload_private', 'publish.live'];
function completedAt(doc, v) {
  const ev = doc.audit.filter(e => e.target === v.id && DONE_ACTIONS.includes(e.action)).map(e => e.at).sort()[0];
  return ev || v.publishedAt || null;
}
export function betaWeek(doc) {
  const to = Date.now(), from = to - 7 * DAY, inWin = (t) => t && new Date(t) >= from && new Date(t) <= to;
  const approvedish = doc.videos.filter(v => ['approved', 'scheduled', 'published'].includes(v.stage));
  const completed = approvedish.filter(v => inWin(completedAt(doc, v)));
  const published = doc.videos.filter(v => inWin(v.publishedAt));
  const spend = completed.reduce((a, v) => a + (v.cost || 0), 0);
  const i2p = published.map(v => { const i = doc.ideas.find(x => x.id === v.ideaId); return i ? (new Date(v.publishedAt) - new Date(i.createdAt)) / DAY : null; }).filter(x => x != null);
  const withApproval = completed.filter(v => v.approvedVariantId);
  const firstPass = withApproval.filter(v => { const t = v.variants.find(x => x.id === v.approvedVariantId); return t && t.version === 1 && !doc.feedback.some(f => f.variantId === t.id && f.tags.includes('changes')); });
  const help = [];
  for (const v of doc.videos) for (const t of v.variants) for (const s of STAGES) { const st = t.stages[s]; if (st.status === 'failed' || st.status === 'needs_you' || st.attempts > 1) help.push({ v, t, s, st }); }
  return { from, to, completed, published, spend, perVideo: completed.length ? spend / completed.length : null, i2p, withApproval, firstPass, help };
}

/* ---------- sections ---------- */
/** Greeting subline: channel, the owner's own goal (his setup answer, word for word) and the upload rhythm, each labelled. */
function bandLine(doc) {
  const p = doc.profile, n = Number(p.cadencePerWeek) || 0, parts = [doc.connections.youtube.account || 'No channel connected'];
  if (p.goal) parts.push(`Goal: ${p.goal}`);
  if (n) parts.push(n >= 7 ? 'Uploads every day' : `${n} ${n === 1 ? 'upload' : 'uploads'} a week`);
  return parts;
}
function bandHtml(doc, na) {
  const wk = weekNow(doc), name = doc.profile.name;
  return html`<section class="band" aria-labelledby="ov-greet">
    <div class="band-top"><div><h1 id="ov-greet">${greeting(doc)}${name ? ', ' + name : ''}</h1>
      <p class="lede">${raw(bandLine(doc).map(x => esc(x)).join(' · '))}</p></div>
      <span class="wk">${wk.started ? `Week ${wk.n} of 10` : 'Plan not started'}</span></div>
    <div data-slot="next"><div class="next-k">Your next step</div><div class="next-t">${na.title}</div><p class="why">${na.why}</p></div>
    <div class="actions"><a class="btn btn-lg btn-onred" href="${na.href}" data-focus="next">${na.cta}${raw(ICONS.chev)}</a></div>
  </section>`;
}
function attentionHtml(doc) {
  const items = attention(doc).filter(i => doc.setup.done || i.icon !== 'plug');   // connections are part of setup until it is finished
  return html`<section class="sec" aria-labelledby="ov-att">
    <div class="sec-h"><div><h2 id="ov-att">Needs your attention</h2><div class="sub">${items.length ? `${items.length} ${items.length === 1 ? 'thing' : 'things'}, most urgent first` : 'All clear'}</div></div>${raw(doc.mode === 'demo' && items.length ? demoBadge() : '')}</div>
    ${raw(items.length ? html`<div class="rows">${items.map(i => raw(html`<a class="row noimg" href="${i.link}"><span class="ic ${i.kind}">${raw(ICONS[i.icon] || ICONS.alert)}</span>
      <span><span class="row-t">${i.title}</span><span class="row-s" style="display:block">${i.detail}</span></span>
      <span class="row-end"><span class="small" style="color:var(--red);font-weight:600">${i.label}</span>${raw(ICONS.chev.replace('<svg', '<svg class="chev"'))}</span></a>`))}</div>`
      : html`<div class="card row-flex"><span class="ic ok" style="width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:var(--green-soft);color:var(--green)">${raw(ICONS.check)}</span><p class="muted">Nothing needs you right now. Tubeline will list failed steps, takes to review and connection problems here.</p></div>`)}
  </section>`;
}
function uploadHtml(doc) {
  const u = nextUpload(doc);
  if (!u) return html`<section class="card up" aria-labelledby="ov-up"><h2 id="ov-up" style="font-size:var(--fs-lg)">Next upload</h2>
    <p class="muted small">Nothing is scheduled. When you approve a take and schedule it, the time and visibility show here.</p><a class="btn btn-ghost" href="#/studio">Open Studio</a></section>`;
  const v = u.video, vis = u.visibility, sched = u.job?.action === 'schedule', hold = uploadHold(doc);
  const visWords = hold ? `Planned: ${sched && vis === 'private' ? 'private until the time above, then public' : VIS_WORDS[vis].toLowerCase()}` : sched && vis === 'private' ? 'Private now. YouTube makes it public at the time above.' : VIS_WORDS[vis];
  const status = hold ? html`${raw(chip(`On hold: ${hold.toLowerCase()}`, 'warn'))}<span class="small muted" style="display:block;margin-top:4px">Nothing goes to YouTube until ${hold === 'Channel not confirmed' ? 'you confirm your channel' : 'you connect your channel'}. <a href="#/settings/connections">${hold === 'Channel not confirmed' ? 'Confirm it in Settings' : 'Connect it in Settings'}</a></span>`
    : chip(u.job ? (u.job.status === 'scheduled' ? 'Scheduled on YouTube' : u.job.status) : 'Not sent to YouTube yet', u.job?.status === 'scheduled' ? 'ok' : 'warn');
  return html`<section class="card up" aria-labelledby="ov-up">
    <div class="sec-h"><h2 id="ov-up" style="font-size:var(--fs-lg)">Next upload</h2>${raw(v.demo ? demoBadge() : '')}</div>
    <a href="#/publishing/${v.id}" style="color:inherit;text-decoration:none;display:grid;gap:12px">${raw(decorThumb(v.thumb, v.title))}<span class="up-t">${v.title}</span></a>
    <dl class="kv"><dt>${hold ? 'Planned for' : 'When'}</dt><dd>${when(u.at, doc)} <span class="faint">(${tzShort(doc)}, ${rel(u.at)})</span></dd>
      <dt>Visibility</dt><dd>${visWords}</dd>
      <dt>Status</dt><dd>${raw(status)}</dd></dl>
  </section>`;
}
function upCompactHtml(doc) {
  const u = nextUpload(doc);
  if (!u) return html`<a class="card up-mini" href="#/publishing"><span class="k">Next upload</span><span class="t">Nothing scheduled yet</span></a>`;
  const hold = uploadHold(doc), vis = hold ? `On hold: ${hold.toLowerCase()}` : u.job?.action === 'schedule' && u.visibility === 'private' ? 'Private until release, then public' : VIS_WORDS[u.visibility];
  return html`<a class="card up-mini" href="#/publishing/${u.video.id}" aria-label="Next upload: ${u.video.title}, ${when(u.at, doc)}, ${vis}">
    <span class="k">Next upload${raw(u.video.demo ? ' · <span class="chip chip-demo"><i aria-hidden="true"></i>Demo data</span>' : '')}</span>
    <span class="t">${u.video.title}</span><span class="s">${when(u.at, doc)} (${tzShort(doc)}) · ${vis}</span></a>`;
}
function milestoneHtml(doc, D) {
  const wk = weekNow(doc);
  if (!D) return html`<section class="card stack" aria-labelledby="ov-ms" data-slot="milestone"><h2 id="ov-ms" style="font-size:var(--fs-lg)">This week's milestone</h2><p class="muted small">Loading your plan…</p></section>`;
  const w = allWeeks(D).find(x => x.n === wk.n) || allWeeks(D)[0], s = weekStats(w, doc.plan.ticks || {}), nx = w.tasks.find(t => !doc.plan.ticks[t.id]);
  return html`<section class="card stack" aria-labelledby="ov-ms" data-slot="milestone">
    <div class="sec-h"><h2 id="ov-ms" style="font-size:var(--fs-lg)">Week ${w.n}: ${w.title}</h2><span class="small faint num">${s.done}/${s.total} steps</span></div>
    <p class="small muted"><strong style="color:var(--ink)">Plan goal this week:</strong> ${w.goal}</p>
    <div class="prog" role="progressbar" aria-label="Week ${w.n} steps done" aria-valuemin="0" aria-valuemax="${s.total}" aria-valuenow="${s.done}"><i style="transform:scaleX(${s.pct})"></i></div>
    ${raw(nx ? html`<p class="small">Next: <a href="#/plan?week=${w.n}">${nx.t}</a></p>` : html`<p class="small">${raw(chip('Week done', 'ok'))} <a href="#/plan">See next week</a></p>`)}
    <a class="small" href="#/plan">Open the full Channel plan</a>
  </section>`;
}
function queueHtml(doc) {
  const order = (v) => VIDEO_STAGE.indexOf(v.stage);
  const { open, drafts, inProgress } = queueCounts(doc);
  const list = open.slice().sort((a, b) => (isOpenDraft(a) - isOpenDraft(b)) || order(b) - order(a));   // unsent drafts last
  /* say exactly what is counted: one count per kind, demo samples apart from the owner's own videos */
  const QW = { queued: 'queued', producing: 'producing', review: 'to review', approved: 'approved', scheduled: 'scheduled', draft: 'draft', idea: 'idea' };
  const tally = new Map();
  for (const v of open) { const k = QW[videoBucket(v)] || videoBucket(v), key = isDemoSample(v) ? `${k} (demo sample)` : k; tally.set(key, (tally.get(key) || 0) + 1); }
  const ordered = ['queued', 'producing', 'producing (demo sample)', 'to review', 'to review (demo sample)', 'approved', 'scheduled', 'draft', 'draft (demo sample)', 'idea'];
  const subline = open.length ? [...tally].sort((a, b) => ordered.indexOf(a[0]) - ordered.indexOf(b[0])).map(([k, n]) => `${n} ${k === 'draft' && n > 1 ? 'drafts' : k === 'idea' && n > 1 ? 'ideas' : k}`).join(' · ') : 'Nothing in the queue';
  const sub = (v) => {
    if (v.stage === 'scheduled') return uploadHold(doc) ? `Planned for ${when(v.scheduledFor, doc)} · on hold: ${uploadHold(doc).toLowerCase()}` : `Goes out ${when(v.scheduledFor, doc)}`;
    if (isQueued(v)) return `${v.format === 'short' ? 'Short' : 'Long video'} · asked for three takes ${ago(v.productionRequestedAt)}`;
    if (isOpenDraft(v)) return `${v.format === 'short' ? 'Short' : 'Long video'} · draft, not sent to production yet`;
    if (!v.variants.length) return `${v.format === 'short' ? 'Short' : 'Long video'} · no takes started yet`;
    const ready = v.variants.filter(t => STAGES.every(s => t.stages[s].status === 'done')).length, bad = v.variants.filter(t => STAGES.some(s => ['failed', 'needs_you'].includes(t.stages[s].status))).length;
    return `${v.format === 'short' ? 'Short' : 'Long video'} · ${ready} of ${v.variants.length} takes ready${bad ? ` · ${bad} needs you` : ''}`;
  };
  return html`<section class="sec" aria-labelledby="ov-q">
    <div class="sec-h"><div><h2 id="ov-q">Production queue</h2><div class="sub">${subline}</div></div><div class="right">${raw(list.some(v => v.demo) ? demoBadge() : '')}<a class="btn btn-ghost btn-sm" href="#/studio">Open Studio</a></div></div>
    ${raw(list.length ? html`<div class="rows">${list.map(v => { const [w, k] = videoChip(v), lk = videoRowLink(doc, v); return raw(html`<a class="row" href="${lk.href}">${raw(decorThumb(v.thumb, v.title))}
      <span><span class="row-t">${v.title}</span><span class="row-s" style="display:block">${sub(v)}</span></span>
      <span class="row-end">${raw(lk.label ? html`<span class="small row-cta">${lk.label}</span>` : '')}${raw(chip(w, k))}${raw(ICONS.chev.replace('<svg', '<svg class="chev"'))}</span></a>`); })}</div>`
      : html`<div class="card empty"><p>No videos in production. Ideas from Research become videos here.</p></div>`)}
  </section>`;
}
const METRICS = [
  { k: 'views', label: 'Views', v: m => m.views, p: m => m.viewsPrev, f: num },
  { k: 'watchHours', label: 'Watch hours', v: m => m.watchHours, p: m => m.watchHoursPrev, f: num },
  { k: 'subscribers', label: 'Subscribers gained', v: m => m.subscribersGained, p: m => m.subscribersPrev, f: num },
  { k: 'ctr', label: 'Click-through rate', v: m => m.ctr, p: m => m.ctrPrev, f: pct, points: true }
];
export function deltaWords(cur, prev, points) {
  if (cur == null || prev == null) return { cls: 'flat', text: 'No earlier period to compare', icon: '' };
  if (points) { const d = Math.round((cur - prev) * 10) / 10; return d === 0 ? { cls: 'flat', text: 'Same as previous 28 days', icon: '' } : { cls: d > 0 ? 'up' : 'down', text: `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} points vs previous 28 days`, icon: d > 0 ? ICONS.arrowUp : ICONS.arrowDown }; }
  const d = delta(cur, prev); if (d == null) return { cls: 'flat', text: 'No earlier period to compare', icon: '' };
  const r = Math.round(d); return r === 0 ? { cls: 'flat', text: 'Same as previous 28 days', icon: '' } : { cls: r > 0 ? 'up' : 'down', text: `${r > 0 ? 'Up' : 'Down'} ${Math.abs(r)}% vs previous 28 days`, icon: r > 0 ? ICONS.arrowUp : ICONS.arrowDown };
}
export function channelSnap(doc) { return doc.analytics.filter(a => a.scope === 'channel').sort((a, b) => (a.fetchedAt < b.fetchedAt ? 1 : -1))[0] || null; }
export const SOURCE_WORDS = { demo: 'Demo data', youtube_data: 'YouTube (public numbers)', youtube_analytics: 'YouTube Analytics', manual: 'Entered by you' };
function perfHtml(doc) {
  const s = channelSnap(doc), r = latestRefresh(doc);
  if (!s) return html`<section class="sec" aria-labelledby="ov-perf"><div class="sec-h"><h2 id="ov-perf">Performance</h2></div><div class="card empty"><p>No channel numbers yet. Connect YouTube in Settings and Tubeline will fetch the last 28 days.</p><a class="btn btn-ghost" href="#/settings/connections">Connect YouTube</a></div></section>`;
  const m = s.metrics;
  return html`<section class="sec" aria-labelledby="ov-perf">
    <div class="sec-h"><div><h2 id="ov-perf">Performance</h2><div class="sub">Last 28 days (${shortDate(s.from)} – ${shortDate(s.to)}) · ${SOURCE_WORDS[s.source]} · refreshed ${rel(s.fetchedAt)}${r.stale ? ' · out of date' : ''}</div></div>
      <div class="right">${raw(s.source === 'demo' ? demoBadge() : '')}${raw(r.stale ? chip('Stale', 'warn') : '')}</div></div>
    <div class="grid grid-4">${METRICS.map(x => { const c = x.v(m), p = x.p(m), d = deltaWords(c, p, x.points); return raw(html`<a class="card metric" href="#/live?metric=${x.k}&range=28d">
      <span class="k">${x.label}</span><span class="v">${x.f(c)}</span><span class="line" aria-hidden="true"></span><span class="d ${d.cls}">${raw(d.icon)}${d.text}</span></a>`); })}</div>
  </section>`;
}
function betaHtml(doc) {
  const b = betaWeek(doc), base = doc.beta.baselineMinutesPerVideo;
  const range = `${new Date(b.from).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${new Date(b.to).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
  const helpWords = b.help.length ? b.help.slice(0, 2).map(h => `${STAGE_WORDS[h.s]} (take ${h.t.label})`).join(', ') + (b.help.length > 2 ? '…' : '') : 'None this week';
  /* Spend: per approved video only when a take was really approved inside Tubeline; otherwise per published video,
   * labelled as such (and as demo when they are demo records), so it never contradicts "First-pass approvals: —". */
  const pubDemo = b.published.length && b.published.every(v => v.demo), pubSpend = b.published.reduce((a, v) => a + (v.cost || 0), 0);
  const appSpend = b.withApproval.reduce((a, v) => a + (v.cost || 0), 0);
  const spendStat = b.withApproval.length ? ['Spend per approved video', money(appSpend / b.withApproval.length), `${money(appSpend)} across ${b.withApproval.length} with a take approved in Tubeline`]
    : b.published.length ? [`Spend per published ${pubDemo ? 'demo ' : ''}video`, money(pubSpend / b.published.length), `${money(pubSpend)} across ${b.published.length} published this week. No take approved in Tubeline yet.`]
    : ['Spend per approved video', '—', 'Missing: no take has been approved inside Tubeline yet'];
  const finDemo = b.completed.length && b.completed.every(v => v.demo);
  const stats = [
    [`Videos approved, scheduled or published${finDemo ? ' (demo)' : ''}`, String(b.completed.length), 'Reached approved, scheduled or published this week'],
    [`Videos published${pubDemo ? ' (demo)' : ''}`, String(b.published.length), pubDemo ? 'Demo records marked as published this week, not real uploads' : 'Went live on YouTube this week'],
    spendStat,
    ['Days from idea to publish', b.i2p.length ? `${Math.round(b.i2p.reduce((a, x) => a + x, 0) / b.i2p.length)} days` : '—', b.i2p.length ? `Average of ${b.i2p.length} published this week` : 'Missing: published videos are not linked to their idea yet'],
    ['First-pass approvals', b.withApproval.length ? `${b.firstPass.length} of ${b.withApproval.length}` : '—', b.withApproval.length ? 'Approved without asking for changes' : 'Missing: no take has been approved inside Tubeline yet'],
    ['Take stages that failed or were retried', String(b.help.length), b.help.length ? `All current takes, not only this week: ${helpWords}` : 'None in any current take']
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
      <div class="row-flex" style="justify-content:space-between"><strong>Estimated time saved this week: ${est >= 60 ? `${Math.floor(est / 60)} h ${est % 60 ? (est % 60) + ' min' : ''}` : `${est} min`}</strong><button class="btn btn-quiet btn-sm" type="button" data-act="rebase">Change baseline</button></div>
      <p class="small muted">This is an estimate, not a measurement. How it is worked out:</p>
      <ul class="assume"><li>Your baseline: ${base} minutes per video by hand (you entered this).</li>
        <li>Your time in Tubeline: assumed ${REVIEW_MIN_ASSUMED} minutes per video for review and approval. Tubeline does not time you yet.</li>
        <li>Saved per video: ${base} − ${REVIEW_MIN_ASSUMED} = ${per} minutes, times ${b.completed.length} ${b.completed.length === 1 ? 'video' : 'videos'} scheduled or published this week.</li>
        ${raw(doc.mode === 'demo' ? '<li>Those videos are demo records, so this figure is illustrative.</li>' : '')}</ul></div>`;
  }
  return html`<section class="sec" aria-labelledby="ov-beta">
    <div class="sec-h"><div><h2 id="ov-beta">Beta measurement</h2><div class="sub">This week, ${range} · is Tubeline saving you time?</div></div>${raw(doc.mode === 'demo' ? demoBadge() : '')}</div>
    <div class="beta" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">${stats.map(([k, v, s]) => raw(html`<div class="stat"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span></div>`))}</div>
    ${raw(saved)}
  </section>`;
}
const PROVIDER = { youtube: 'YouTube', elevenlabs: 'ElevenLabs' };
const FIELD_WORDS = { name: 'your name', niche: 'niche', subtopics: 'subtopics', language: 'language', audience: 'audience', format: 'format', lengthMin: 'length', tone: 'tone', voiceId: 'voice',
  goal: 'goal', cadencePerWeek: 'uploads a week', budgetPerVideo: 'budget per video', budgetPerMonth: 'monthly budget', timezone: 'time zone', boundaries: 'creative boundaries', availability: 'review times' };
const isItem = (e) => /^(studio|publish|idea)\./.test(e.action);
const isSetup = (e) => e.action === 'profile.update' || /^setup\./.test(e.action) && e.action !== 'setup.finish';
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
  if (e.action === 'setup.finish') return 'Finished setup';
  if (e.action === 'setup.restart') return 'Started setup again';
  if (e.detail) return e.detail;
  if (e.action === 'profile.update') return `Updated your ${e.target.split(', ').map(f => FIELD_WORDS[f] || f).join(', ')}`;
  return ({ analytics: 'Refreshed channel numbers', studio: 'Studio updated a video', publish: 'Publishing updated a video', idea: 'Updated an idea' })[ns] || 'Workspace updated';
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
/** Merge runs of setup edits into one row, keep item events, newest first. */
export function activityRows(doc, limit = 7) {
  const ev = doc.audit.slice().sort((a, b) => (a.at < b.at ? 1 : -1)), rows = [];
  for (const e of ev) {
    const prev = rows[rows.length - 1];
    if (isSetup(e) && prev?.setup && prev.actor === e.actor) { prev.n++; e.target.split(', ').forEach(f => f && prev.fields.add(f)); continue; }
    if (e.action.startsWith('connection.') && prev?.conn === e.target && prev.actor === e.actor) { prev.verbs.add(e.action.split('.')[1]); continue; }
    if (e.action.startsWith('connection.')) { rows.push({ conn: e.target, verbs: new Set([e.action.split('.')[1]]), actor: e.actor, at: e.at, text: eventWords(e), link: e.link || '#/settings/connections', e }); continue; }
    rows.push(isSetup(e) ? { setup: true, actor: e.actor, at: e.at, n: 1, fields: new Set(e.action === 'profile.update' ? e.target.split(', ').filter(Boolean) : []), link: '#/settings', e }
      : { actor: creditOf(doc, e), at: e.at, text: eventWords(e, doc), link: activityLink(doc, e), item: isItem(e), e });
  }
  for (const r of rows) if (r.setup) {
    const k = r.fields.size;
    r.text = r.n === 1 && r.e.action !== 'profile.update' ? eventWords(r.e) : k > 1 ? `${r.actor === 'richard' ? 'Saved' : 'Updated'} ${k} setup answers` : k === 1 ? eventWords({ ...r.e, target: [...r.fields][0], detail: '' }) : 'Updated setup';
    if (r.e.action === 'setup.restart' && r.n === 1) r.link = '#/setup';
  }
  for (const r of rows) if (r.conn && r.verbs.size > 1) {
    const w = PROVIDER[r.conn] || r.conn, v = r.verbs;
    r.text = v.has('connected') && v.has('verify') ? `Connected ${w} and confirmed ${r.conn === 'youtube' ? 'the channel' : 'the account'}` : eventWords(r.e);
  }
  const items = rows.filter(r => r.item).slice(0, Math.min(5, limit)), rest = rows.filter(r => !r.item).slice(0, limit - items.length);
  return [...items, ...rest].sort((a, b) => (a.at < b.at ? 1 : -1));
}
function activityHtml(doc) {
  const rows = activityRows(doc);
  const who = { owner: '', richard: 'R', system: 'T', sample: 'D' }, whoName = { owner: 'You', richard: 'RICHARD', system: 'Tubeline', sample: 'Demo example' };
  return html`<section class="card sec" aria-labelledby="ov-act">
    <div class="sec-h"><h2 id="ov-act" style="font-size:var(--fs-lg)">Recent activity</h2>${raw(doc.mode === 'demo' ? demoBadge() : '')}</div>
    ${raw(rows.length ? html`<ul class="feed">${rows.map(r => raw(html`<li><span class="who ${r.actor === 'richard' ? 'richard' : ''}" aria-hidden="true">${r.actor === 'owner' ? (doc.profile.name || 'You')[0] : who[r.actor] || 'T'}</span>
      <span><span class="sr-only">${whoName[r.actor] || 'Tubeline'}: </span>${raw(r.link ? html`<a href="${r.link}">${r.text}</a>` : esc(r.text))}<span class="t" style="display:block">${whoName[r.actor] || 'Tubeline'} · <time datetime="${r.at}" title="${when(r.at, doc)}">${rel(r.at)}</time></span></span></li>`))}</ul>`
      : '<p class="muted small">Nothing yet. Changes you and RICHARD make are listed here.</p>')}
  </section>`;
}

function paint(root, ctx) {
  const doc = ctx.doc, D = window.DATA || null, na = nextAction(doc, D);
  root.innerHTML = html`<div class="page">
    <div class="hero">
      <div class="stack" style="gap:var(--sp-6)">${raw(bandHtml(doc, na))}${raw(upCompactHtml(doc))}${raw(attentionHtml(doc))}</div>
      <div class="stack side" style="gap:var(--sp-4);align-content:start">${raw(uploadHtml(doc))}${raw(milestoneHtml(doc, D))}</div>
    </div>
    ${raw(queueHtml(doc))}
    ${raw(perfHtml(doc))}
    ${raw(betaHtml(doc))}
    ${raw(activityHtml(doc))}
  </div>`;
}

export default {
  title: 'Overview',
  render(el, ctx) {
    const root = document.createElement('div'); el.append(root);
    paint(root, ctx);
    root.addEventListener('submit', (e) => {
      const f = e.target.closest('[data-form=baseline]'); if (!f) return; e.preventDefault();
      const v = Number(f.min.value); if (!(v > 0)) { f.min.focus(); return; }
      root._focus = 'saved'; ctx.store.ACTIONS.setBaseline(v); ctx.toast('Baseline saved. Time saved is now estimated below.', { kind: 'ok' });
    });
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-act=rebase]')) { root._focus = 'base-input'; ctx.store.ACTIONS.setBaseline(null); }
    });
    if (!window.DATA) loadGuide().then(() => { if (root.isConnected) this.update(el, { ...ctx, doc: ctx.store.get() }, 'guide'); });
  },
  update(el, ctx, why) {
    const root = el.firstElementChild; if (!root || why === 'status') return;
    const y = scrollY, f = root._focus, typed = document.getElementById('ov-base')?.value, hadFocus = document.activeElement?.id === 'ov-base'; root._focus = '';
    paint(root, ctx); scrollTo(0, y);
    const inp = document.getElementById('ov-base'); if (inp && typed) inp.value = typed; if (inp && hadFocus) inp.focus({ preventScroll: true });
    if (f === 'saved') root.querySelector('[data-focus-target=saved]')?.focus({ preventScroll: true });
    if (f === 'base-input') document.getElementById('ov-base')?.focus({ preventScroll: true });
  }
};
