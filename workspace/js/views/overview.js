/* Overview (builder A): next action first, then what needs the owner, the next upload, this week's uploads, the queue,
 * numbers, beta measurement and recent activity. Every number is computed from the workspace document;
 * where data is missing the card says what is missing instead of guessing.
 * R16: no Channel plan here any more. That plan is the free public guide's 10 weeks for long videos, and Tubeline makes short
 * vertical videos only (owner, 2026-12-07), so Overview never loads ../source/data.js. Times count calendar days in the
 * owner's time zone (shell.js relTime), and where a video goes and how long it runs comes from shell.js videoTarget.
 */
import { html, raw, esc, chip, demoBadge, thumb, when, num, money, pct, delta, tz, dialog } from '../ui.js';
import { ICONS, videoCover, coverWords, videoFormat, videoTarget, answerWords, platformWords, outTitle, outTitleNote, titleOnYouTube, titleWas, titleOwn, titleOwnHtml, approvalWatch, afterSeeds, inSentence, cadenceOwn, cadenceFilledWords, channelSnapshot, numbersHold, holdSentence, videoBucket, ago, relTime, zoneWords, dayNumber, dayStart, isQueued, isOpenDraft, draftLink, queueCounts, videoChip, videoRowLink, attention, firstSetupOpen, approvedChecks, approvedWaiting, makingNow, seedDraft, blockingProviders, nextUpload, latestRefresh, relSpan, uploadHold, waitingUploads, STAGE_WORDS, VSTAGE_WORDS, VIS_WORDS,
  nextUploads, automationState, AUTO_STOPPED, autoWaiting, pausedLeft, jobFor, jobStateWords, windowWords, PUB_WORDS, PROVIDER_WORDS,
  jobIsCurrent, prevPeriod, jobTake, jobVersionWords, jobCover, jobCoverWords, jobOnWord, jobOnWordHtml, jobsOut, earlierOut, placeLines, stillGoing, approvedTake,
  plainZones, snapChannel, liveFreshness, sendTargets, autoConnFix, isAutoJob, autoStatusHtml, titleShared, uploadName, approvalGoneWords, approvedPlaceStates, placeProblemNext, autoNext, jobTakeWords, capWeekWords } from '../shell.js';
import { PLATFORM_NAMES, TIKTOK_NOT_SCHEDULED } from '../contracts.js';
import { STAGES, VIDEO_STAGE, SETUP_FIELDS, CONN } from '../contracts.js';
import { demoWorkspace } from '../fixtures.js';
import { seedFor, estimate as productionEstimate, requestState, requestParts, takeStatusWords } from '../production-demo.js';
import * as LE from '../live-demo.js';
/* Wave 6: the Shorts plan. Where his 10 weeks stand and which step is next are money.js's answers (planWeek, nextPlanStep,
 * visibleSteps), the same ones Plan shows; the week titles are plan-data.js's words. */
import * as MONEY from '../money.js';
import { PLAN } from '../plan-data.js';
/* Wave 7: whether an approved take's video file is up to date is export.js fileState's answer, and its words export.js fileWords',
 * through publish-demo.js (fileJudge, fileWordsOf): the same as Studio's Video file card and Publishing. */
import * as PUB from '../publish-demo.js';
/* Wave 8: brands and accounts (brands.js decides every fact; this card only points to the Brands home) */
import * as BR from '../brands.js';
import * as SCH from '../schedule.js';   // Wave 9: due and missed posts (schedule.dueNow, the posts Today's "Post now" lists)

const DAY = 864e5;
/** Two titles that read the same (case, quotes and spaces aside). */
const normWords = (s) => String(s || '').replace(/[’‘]/g, '\'').replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
const REVIEW_MIN_ASSUMED = 30;   // owner minutes per video in Tubeline, until the app measures it

/** By the hour in the owner's own time zone (his setup answer, the zone every time on this page is in; R32: this device's
 *  clock said "Good evening" at 2:30 AM London time): morning 5 to 12, afternoon 12 to 18, evening 18 to 22, and a plain
 *  "Hello" late at night (no "Good evening" at 1 AM). Without a workspace, this device's clock. */
export function greeting(d = new Date(), doc = null) {
  let h = d.getHours();
  if (doc) try { h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz(doc), hour: '2-digit', hourCycle: 'h23' }).format(d)) % 24; } catch (e) { h = d.getHours(); }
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
  /* Wave 4: a send that went wrong or is held (key 'publish') comes first in attention(); a TikTok post waiting for his phone
   * ('phone') after the approved takes */
  /* R34: a connection that stops a failed or held upload (attention() marks it root and lists it first) comes before the retry */
  const root = item(i => i.root);
  if (root) return asNext(root);
  const studio = item(i => ['publish', 'failed', 'check', 'request', 'review', 'approved', 'phone'].includes(i.key));
  if (studio) return phoneFile(doc, asNext(studio));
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
  const conf = uploadHold(doc) === 'Channel not confirmed' && waitingUploads(doc).some(v => uploadHold(doc, v)) && item(i => i.about === 'confirm:youtube');
  if (conf) return asNext(conf);
  if (su) return asNext(su);   // setup started again: after everything above, before the calm steps below
  const qv = doc.videos.filter(isQueued).sort((a, b) => (a.productionRequestedAt < b.productionRequestedAt ? 1 : -1))[0];
  if (qv) return { key: 'queued', title: `“${qv.title}” is queued for production`, href: `#/studio/${qv.id}`, cta: 'See what happens next',
    why: `You asked for three takes ${ago(qv.productionRequestedAt)}. Writing its scripts needs RICHARD's AI, which is not switched on yet, so it waits. Nothing is being spent.` };
  /* Wave 6: last of all, this week's open step of his 10 weeks (money.js nextPlanStep, the one Plan and the card below show). Only a
   * step of the CURRENT week: a catch-up step stays on the "Your 10 weeks" card. Not started: "Pick your next idea" as before. */
  const ps = planNext(doc);
  if (ps && ps.started && !ps.over && ps.next && !ps.next.catchUp) {
    const st = ps.next.step, wk = weekOf(ps.next.week);
    return { key: 'plan', title: st.t, href: stepHref(ps.next.week, st.id), cta: 'Open the step',
      why: `${st.why ? `${String(st.why).trim().replace(/([^.?!…”"’)])$/, '$1.')} ` : ''}This week's step in your 10 weeks: week ${ps.n} of ${ps.of}${wk?.title ? `, “${wk.title}”` : ''}.${timeWords(st) ? ` Time: ${timeWords(st)}.` : ''}` };
  }
  return { key: 'idea', title: 'Pick your next idea', href: '#/research?tab=ideas', cta: 'Open ideas in Research',
    why: `Nothing in Studio needs you right now. Save an idea as a draft, then press Proceed to production. Your answer to “Where you post and how long”: “${answerWords(doc)}”.${practiceWords(doc)}` };
}

/* Wave 7 (docs/WAVE7-BRIEF.md section 4): a TikTok post waiting for his phone needs the video file. When there is no file to post
 * (none, out of date, or R61: made but never saved, and Tubeline doesn't keep it), the next step says to make it first; nothing else
 * about the step moves. The state is publish-demo.js fileHandoff's (export.js fileState and fileWords), as on Publishing's phone
 * step and its review items. */
const PHONE_FILE = 'Make the video file first (Studio), then post it from your phone.';
function phoneHandoff(doc, about) {
  const id = /^publish:(.+)$/.exec(String(about || ''))?.[1], j = id ? (doc.publishJobs || []).find(x => x.id === id) : null;
  const v = j ? (doc.videos || []).find(x => x.id === j.videoId) : null, t = v ? (v.variants || []).find(x => x.id === j.variantId) : null;
  return t ? PUB.fileHandoff(t, doc) : null;
}
/** The words a phone step starts with when there is no video file to post, or '' (the next step and the attention list alike).
 *  R62: in fileHandoff's own words, as Publishing's phone step 2 says them: out of date is export.js fileWords' line ("Out of date:
 *  ... Make it again."); made but not saved is fileWords' `keep` (still in this page: save it; gone: make it again). */
function phoneFileWords(doc, about) {
  const ho = phoneHandoff(doc, about);
  if (!ho || ho.ready) return '';
  if (ho.state === 'old') return `${ho.w.line} Then post it from your phone.`;
  if (ho.state === 'unsaved') return `${String(ho.keep || '').replace(/^It (was|is) /, 'Its video file $1 ')} Then post it from your phone.`;
  /* R64 (the owner's rule): in the demo the file is for watching only (export.js canSaveFile, through fileHandoff): never "save it" */
  if (ho.state === 'demo') return `Its video file is made. ${ho.keep}`;
  return PHONE_FILE;
}
function phoneFile(doc, na) {
  if (na?.key !== 'phone') return na;
  const w = phoneFileWords(doc, na.about);
  return w ? { ...na, why: `${w} ${na.why || ''}`.trim() } : na;
}
/** The approved take's file in a few words for a queue row ("File made", "File made, not saved", "No file yet", "File out of
 *  date"): publish-demo.js fileHandoff's short words, the same as Publishing's file block. */
function fileShort(doc, v) { const t = approvedTake(v); return t ? PUB.fileHandoff(t, doc).short : ''; }

/* R34, demo: once the example project was sent somewhere (R38: confirmed, not only a review opened), a practice copy of it is
 * how to try the flow again (automation included). */
function practiceWords(doc) {
  if (doc.mode !== 'demo') return '';
  const src = (doc.videos || []).find(v => v.seed && !v.copyOf); if (!src || !(doc.publishJobs || []).some(j => j.videoId === src.id && j.confirmedAt && j.status !== 'cancelled')) return '';
  return (doc.videos || []).filter(v => v.copyOf === src.id).length < 3 ? ' To try it all again, automation included, make a practice copy of the example in Settings, Automation (demo, nothing charged).' : '';
}
/* ---------- beta measurement ---------- */
/* Wave 4 names (publish.scheduled, publish.private_done) beside the older demo record's publish.schedule */
const DONE_ACTIONS = ['studio.approve', 'publish.schedule', 'publish.upload_private', 'publish.scheduled', 'publish.private_done', 'publish.live'];
/** When the video got to where it is now (approved, scheduled or published): the first of those steps AFTER its approval was
 *  last taken back. A take-back (the owner pressed it, or he changed the approved take) sends the video back to review, so an
 *  approval from before it no longer counts (R19). */
function completedAt(doc, v) {
  const evs = doc.audit.filter(e => e.target === v.id);
  const back = evs.filter(e => e.action === 'studio.unapprove').map(e => e.at).sort().pop() || '';
  const ev = v.approvedVariantId || ['scheduled', 'published'].includes(v.stage) ? evs.filter(e => DONE_ACTIONS.includes(e.action) && e.at > back).map(e => e.at).sort()[0] : '';
  /* R32: an upload that went out (scheduled, uploaded privately or live) stays out when the approval is taken back or a newer
   * version is approved: it got there when it went out */
  const out = standingJobs(doc, v).map(j => j.doneAt || j.confirmedAt || j.updatedAt).filter(Boolean).sort()[0] || '';
  return [ev, out].filter(Boolean).sort()[0] || v.publishedAt || null;
}
/** Uploads of a video that are out now: scheduled on YouTube, uploaded privately, or live (R32: whatever version is approved). */
const standingJobs = (doc, v) => (doc.publishJobs || []).filter(j => j.videoId === v.id && ['scheduled', 'private_done', 'live'].includes(j.status));
/** When work on a video started: the idea's own date, or the first thing the activity list has about the idea or the video
 *  (R32: the example idea has no date of its own, so it read as made today and "Days from idea to publish" said 0). */
function startedAt(doc, v) {
  const i = doc.ideas.find(x => x.id === v.ideaId) || doc.ideas.find(x => x.videoId === v.id) || null;
  const ids = new Set([v.id, i?.id].filter(Boolean));
  const evs = doc.audit.filter(e => ids.has(e.target)).map(e => e.at);
  return [i?.createdAt, v.createdAt, ...evs].filter(Boolean).sort()[0] || null;
}
/** The last 7 calendar days in the owner's time zone, today included: from the start of the day 6 days ago until now. */
export function betaWeek(doc) {
  const to = Date.now(), from = dayStart(dayNumber(to, doc) - 6, doc).getTime(), inWin = (t) => t && new Date(t) >= from && new Date(t) <= to;
  /* R32: a video counts while something of it stands: a take approved now, or an upload out (an earlier version still scheduled
   * or live counts, though a newer one is approved or its approval was taken back) */
  const approvedish = doc.videos.filter(v => ['approved', 'scheduled', 'published'].includes(v.stage) || standingJobs(doc, v).length);
  const completed = approvedish.filter(v => inWin(completedAt(doc, v)));
  const published = doc.videos.filter(v => inWin(v.publishedAt));
  const spend = completed.reduce((a, v) => a + (v.cost || 0), 0);
  /* calendar days in his time zone, from the first trace of the idea to the first place it went live */
  const i2p = published.map(v => { const st = startedAt(doc, v); return st && (v.ideaId || doc.ideas.some(x => x.videoId === v.id)) ? Math.max(0, dayNumber(new Date(v.publishedAt), doc) - dayNumber(new Date(st), doc)) : null; }).filter(x => x != null);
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
/* R34: on a phone the next step's explanation (up to five sentences) shows its first two, and the rest under "More about this
 * step"; wider screens show all of it. The same words either way: nothing is cut, only folded. */
const SENTENCES = /[^.?!…]+(?:[.?!…]+[”"’)]*|$)\s*/g;
function whyHtml(why) {
  const text = String(why || ''), parts = (text.match(SENTENCES) || [text]).map(x => x.trim()).filter(Boolean);
  if (parts.length <= 2) return html`<p class="why">${text}</p>`;
  return html`<p class="why why-full">${text}</p><p class="why why-short">${parts.slice(0, 2).join(' ')}</p>
    <details class="why-more"><summary>More about this step</summary><p>${parts.slice(2).join(' ')}</p></details>`;
}
function bandHtml(doc, na) {
  const name = doc.profile.name;
  return html`<section class="band" aria-labelledby="ov-greet">
    <div class="band-top"><div><h1 id="ov-greet">${greeting(new Date(), doc)}${name ? ', ' + name : ''}</h1>
      <p class="lede">${raw(bandLine(doc).map(x => esc(x)).join(' · '))}</p></div></div>
    <div data-slot="next"><div class="next-k">Your next step</div><div class="next-t">${na.title}</div>${raw(whyHtml(na.why))}</div>
    <div class="actions"><a class="btn btn-lg btn-onred" href="${na.href}" data-focus="next">${na.cta}${raw(ICONS.chev)}</a></div>
  </section>`;
}
/** R71: Needs your attention's rows for the brands, from brands.needsYou (the one list): one row per brand with something waiting
 *  (best growing first), naming its first items, and one row for finished videos with no brand yet. Read only. */
function brandAttention(doc) {
  let ny; try { ny = BR.needsYou(doc); } catch (e) { console.warn('brands.needsYou', e); return []; }
  const rows = [];
  if (ny.unassigned.length) { const k = ny.unassigned.length;
    rows.push({ key: 'brand-assign', title: `${k === 1 ? 'A finished video has' : `${k} finished videos have`} no brand yet`, detail: `${ny.unassigned.map(i => i.text).join(' · ')}. Nothing can happen to ${k === 1 ? 'it' : 'them'} until you pick one; a brand is set once and never changed.`, link: ny.unassigned[0].link, kind: 'warn', icon: 'alert', label: 'Pick its brand' }); }
  for (const b of BR.growthOrder(doc)) {
    const list = ny.byBrand.get(b.id) || [], n = list.length; if (!n) continue;
    const bad = list.some(i => i.kind === 'personal' || i.kind === 'post');
    rows.push({ key: 'brand', about: 'brand:' + b.id, title: `${b.name}: ${n} ${n === 1 ? 'thing needs' : 'things need'} you`, detail: list.slice(0, 3).map(i => i.short || i.text).join(' · ')   /* R85: the short state; the full why is on Today and the post */ + (n > 3 ? ` · and ${n - 3} more on its page` : ''), link: `#/b/${b.slug}`, kind: bad ? 'bad' : 'warn', icon: 'alert', label: 'Open the brand' });
  }
  return rows;
}
/** R24: the thing "Your next step" shows is not listed here again (it repeated the red box word for word): matched by what
 *  it is about (shell.js attention() `about`, nextAction `about`), and the count says how many OTHER things need him. */
function attentionHtml(doc, na) {
  /* connections still to make are part of the first setup until it is finished; R45: a sign-in that expired (or a connection with a
   * problem) is not a setup step, so it is listed even then: it stops the numbers and the uploads now */
  const all = attention(doc).filter(i => !firstSetupOpen(doc) || i.icon !== 'plug' || (i.key === 'connect' && i.kind === 'bad'));
  /* Wave 7: a TikTok post waiting for his phone whose file is not up to date says to make it first, as the next step does */
  const items0 = (na?.about ? all.filter(i => i.about !== na.about) : all).map(i => { if (i.key !== 'phone') return i; const w = phoneFileWords(doc, i.about); return w ? { ...i, detail: `${w} ${i.detail || ''}`.trim() } : i; }), shown = items0.length < all.length;
  /* R71: what the brands need (brands.needsYou, the list the Brands home, the switcher and the Approve badge read) is listed here
   * too, one row per brand: "Nothing else needs you" sat beside "Approve: 3 waiting" and brands that each needed him */
  const items = [...items0, ...brandAttention(doc)];
  /* R72: the count is of THINGS, not rows: a brand's row holds all its things, so its share is brands.needsYou's count (the number
   * the Brands home and RICHARD say), and the sub line says how many of them are in the brands */
  let ny = null; try { ny = BR.needsYou(doc); } catch { ny = null; }
  const nb = ny ? ny.count : 0, n = items0.length + nb;
  const sub = n ? `${n}${shown ? ' more' : ''} ${n === 1 ? 'thing' : 'things'}${shown ? ' after your next step above' : ''}${nb ? ` (${BR.needsShareWords(ny)}, listed by brand)` : ''}${n > 1 ? ', most urgent first' : ''}`
    : shown ? 'Nothing else besides your next step above' : 'All clear';
  return html`<section class="sec" aria-labelledby="ov-att">
    <div class="sec-h"><div><h2 id="ov-att">Needs your attention</h2><div class="sub">${sub}</div></div>${raw(doc.mode === 'demo' && items.length ? demoBadge() : '')}</div>
    ${raw(items.length ? html`<div class="rows">${items.map(i => raw(html`<a class="row noimg" href="${i.link}"><span class="ic ${i.kind}">${raw(ICONS[i.icon] || ICONS.alert)}</span>
      <span><span class="row-t">${i.title}</span><span class="row-s" style="display:block">${i.detail}</span></span>
      <span class="row-end"><span class="small" style="color:var(--red);font-weight:600">${i.label}</span>${raw(ICONS.chev.replace('<svg', '<svg class="chev"'))}</span></a>`))}</div>`
      : html`<div class="card row-flex"><span class="ic ok" style="width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:var(--green-soft);color:var(--green)">${raw(ICONS.check)}</span><p class="muted">${shown ? 'Nothing else needs you right now.' : 'Nothing needs you right now.'} Tubeline lists stopped steps, takes to review, final checks, your change requests, connection problems and what your brands need here.</p></div>`)}
  </section>`;
}
/* ---------- the next upload on each platform (Wave 4) ----------
 * From the publish jobs (shell.js nextUploads), so it says what Publishing says: a YouTube Short scheduled on YouTube (private
 * until its time; YouTube makes it public itself), one being sent now, a TikTok post waiting for him to post it from his phone,
 * or one planned but not sent. Times in the owner's time zone. Only the places he posts to (and any with a job) are listed. */
function upRows(doc) {
  const want = shownPlatforms(doc);
  return nextUploads(doc).filter(u => want.includes(u.p) || u.job);
}
/** R52: the platforms Overview lists: his answer to "Where you post and how long", read through money.js onlyPlatform (the judge
 *  the Money route, Plan and RICHARD use), so Overview never lists a platform he said he does not post to. Both when he answered
 *  both, or nothing yet. */
export function shownPlatforms(doc) {
  let o = ''; try { o = MONEY.onlyPlatform(doc) || ''; } catch (e) { console.warn('money.js onlyPlatform', e); }
  return o ? [o] : ['youtube', 'tiktok'];
}
/** R52: the platform he does not post on, by name ('' when he posts on both). */
const otherName = (doc) => { const s = shownPlatforms(doc); return s.length !== 1 ? '' : PLATFORM_NAMES[s[0] === 'youtube' ? 'tiktok' : 'youtube']; };
/** R52: what Uploads this week left out, in words: "1 TikTok post this week", "2 YouTube Shorts this week" ('' for none). */
const leftOutWords = (es) => { if (!es?.length) return ''; const tk = es[0].p === 'tiktok', n = es.length;
  return `${n} ${tk ? `TikTok ${n === 1 ? 'post' : 'posts'}` : `YouTube ${n === 1 ? 'Short' : 'Shorts'}`} this week`; };
/** R52: the line a card shows when it leaves the other platform out ('' when he posts on both). `what` names what is left out,
 *  with its verb ("TikTok's numbers are"); `extra` says what this card left out ("1 TikTok post this week"). */
function leftOutHtml(doc, what, extra = '') {
  const s = shownPlatforms(doc); if (s.length !== 1) return '';
  return html`<p class="xs faint ov-left-out">You post on ${PLATFORM_NAMES[s[0]]} only, so ${what} left out here${extra ? ` (${extra})` : ''}. <a href="#/settings/answer/format">Change this in Settings</a></p>`;
}
/** {chip: [words, kind], when, vis, note} for one platform's next upload. */
function upFacts(doc, u) {
  const j = u.job, demo = !!(j?.demo || u.video?.demo), D = demo ? ' (demo)' : '', at = u.at ? `${when(u.at, doc)} (${relTime(u.at, doc)})` : '';
  if (u.kind === 'scheduled') {
    const conn = doc.connections?.youtube?.status === 'connected';
    /* R44 (Wave 4 leftover): in the demo nothing is on YouTube: the simulated YouTube releases it only while this page is open (the
     * Schedule confirm dialog's own words, publish-demo.js), never "this page and your PC can be off" */
    return { chip: [`Scheduled on YouTube${D}`, 'ok'], when: at, vis: demo ? `Private now. ${SIM_RELEASE}.` : 'Private now. YouTube makes it public at that time by itself; this page and your PC can be off.',
      note: [j?.auto ? 'Scheduled by Tubeline (automation).' : '', demo ? 'Demo record: nothing is really on YouTube, so there is no link.' : '', !conn && !demo ? 'YouTube is not connected, so to keep it private, do that in YouTube Studio.' : ''].filter(Boolean).join(' ') };
  }
  if (u.kind === 'moving') { const [w, k] = PUB_WORDS[j.status] || [j.status, 'info'];
    return { chip: [`${w}${D}`, k], when: j.status === 'uncertain' ? 'Checking your channel before anything else' : 'Being sent now', vis: j.action === 'schedule' && j.publishAt ? `Private, then public at ${when(j.publishAt, doc)}` : VIS_WORDS[j.visibility] || '',
      note: demo ? 'Simulated: nothing leaves this browser. It moves on only while this page is open.' : 'It moves on only while your PC is on.' }; }
  if (u.kind === 'phone') return { chip: ['Waiting for you to post it from your phone', 'warn'], when: u.at ? `Your reminder: ${at}` : 'No reminder time set',
    vis: 'You pick who can see it in the TikTok app.', note: `${TIKTOK_NOT_SCHEDULED}: Tubeline prepared it, and nothing was sent to TikTok.` };
  if (u.kind === 'planned') { const [w, k] = PUB_WORDS[j.status] || [j.status, 'idle'];
    return { chip: u.hold ? [`On hold: ${inSentence(u.hold)}`.replace(/[.\s]+$/, ''), 'warn'] : [w, k], when: `Planned for ${at}`, vis: 'Not sent yet: nothing happens until you confirm it on Publishing.',
      note: u.p === 'tiktok' ? `${TIKTOK_NOT_SCHEDULED}: a TikTok time is a reminder for you.` : '' }; }
  return null;
}
/** R34: approved takes meant for this place whose upload there is not sent yet: [{video, take, state}] (state in Publishing's words,
 *  "not reviewed yet", "ready to send", …). */
/* R34: two projects can carry the same take title (a practice copy of the example): then the project is named too */
const sameTitle = (doc, v) => (doc.videos || []).some(o => o.id !== v.id && approvedTake(o) && outTitle(o) === outTitle(v));
/* R38: where the approved version stands there is the one answer Studio and Needs your attention give (shell.js
 * approvedPlaceStates): one that was sent and failed (or whose time passed) is said as that, never "approved, not sent yet" with
 * "nothing is sent there until you confirm it"; kind: 'todo' (his to review and send), 'auto' (automation has the YouTube
 * upload), 'failed' or 'missed'. */
function toDoFor(doc, p) {
  return (doc.videos || []).filter(v => approvedTake(v) && ['approved', 'scheduled', 'published'].includes(v.stage) && sendTargets(doc, v).includes(p)).map(v => {
    const x = approvedPlaceStates(doc, v).find(y => y.p === p);
    return !x || ['done', 'going'].includes(x.state) ? null : { video: v, take: approvedTake(v), state: x.words, kind: x.state, place: x };
  }).filter(Boolean);
}
function uploadHtml(doc) {
  const rows = upRows(doc), demo = rows.some(u => u.job?.demo || u.video?.demo);
  const one = (u) => {
    const f = upFacts(doc, u);
    if (!f) {
      /* R34: an approved take still to review for this place is named ("Nothing waiting for TikTok" while the next step said its
       * TikTok was not reviewed yet contradicted it) */
      const todo = toDoFor(doc, u.p);
      if (todo.length) {
        /* R38: one sent and failed is not "not sent yet": its chip and sentence say what happened, and its link what to do */
        const bad = todo.filter(x => ['failed', 'missed'].includes(x.kind)), wait = todo.filter(x => !bad.includes(x)), mine = wait.filter(x => x.kind === 'todo');
        /* R39: one line per take, as the YouTube line above names its one upload: the title it goes out with, its take and version
         * (and its project when another project shares the title), then where it stands and what to do, with its own link. Four
         * approved takes read as one dense paragraph before. */
        /* TikTok has no title (shell.js NOT_ON_TIKTOK): a TikTok line is named by its project, a YouTube line by its title */
        const head = (x) => u.p === 'tiktok' ? x.video.title : outTitle(x.video);
        const what = (x) => `Take ${x.take.label}, version ${x.take.version}${u.p !== 'tiktok' && (sameTitle(doc, x.video) || outTitle(x.video) !== x.video.title) ? ` · project “${x.video.title}”` : ''}`;
        const state = (x) => bad.includes(x) ? `Approved for ${u.name}, and ${x.state}. ${placeProblemNext(x.place)}`
          : x.kind === 'auto' ? `Approved for ${u.name}: ${x.state}. ${autoNext(doc, x.video)?.words || ''}`.trim() : `Approved for ${u.name}: ${x.state}.`;
        const go = (x) => bad.includes(x) ? (x.kind === 'missed' ? 'Decide on Publishing' : 'See what failed on Publishing') : x.kind === 'auto' ? 'See it on Publishing' : 'Review and send it on Publishing';
        const chips = [bad.length ? chip(bad.every(x => x.kind === 'missed') ? (bad.length === 1 ? 'Missed' : `${bad.length} missed`) : bad.length === 1 ? 'Sent, and it failed' : `${bad.length} sent and failed`, 'bad') : '',
          wait.length ? chip(wait.length === 1 ? 'Approved, not sent yet' : `${wait.length} approved, not sent yet`, 'warn') : ''].join('');
        const notes = [!mine.length ? '' : todo.length === mine.length ? (mine.length === 1 ? 'It is not sent there until you confirm it on Publishing.' : 'None of them is sent there until you confirm it on Publishing.')
          : `${mine.length === 1 ? 'The take to review and send is' : `The ${mine.length} takes to review and send are`} not sent there until you confirm ${mine.length === 1 ? 'it' : 'them'} on Publishing.`,
          u.p === 'tiktok' ? `${TIKTOK_NOT_SCHEDULED}: a time you set there is a reminder to post it from your phone.` : ''].filter(Boolean).join(' ');
        return html`<li class="ov-up"><div class="ov-up-p"><strong>${u.name}</strong>${raw(chips)}</div>
        <ul class="ov-up-takes" aria-label="${u.name}: approved takes">${[...bad, ...wait].map(x => raw(html`<li>
          <strong class="ov-up-t">“${head(x)}”</strong><span class="xs faint">${what(x)}</span><span class="small">${state(x)}</span>
          <a class="small" href="#/publishing/${x.video.id}?p=${u.p}">${go(x)}<span class="sr-only">: “${head(x)}”, ${what(x).replace(' · ', ', ')}</span></a></li>`))}</ul>
        ${raw(notes ? html`<p class="xs faint">${notes}</p>` : '')}</li>`;
      }
      return html`<li class="ov-up"><div class="ov-up-p"><strong>${u.name}</strong></div>
      <p class="small muted">${u.p === 'tiktok' ? `Nothing waiting for TikTok. ${TIKTOK_NOT_SCHEDULED}: a time you set there is a reminder to post it from your phone.` : 'Nothing scheduled for YouTube Shorts. Approve a take in Studio, then review and send it on Publishing.'}</p></li>`;
    }
    const v = u.video, j = u.job, link = `#/publishing/${v.id}?p=${u.p}`;
    /* R32: the card describes THIS upload: its own take and version, title, cover and the lines on his word, never the take
     * approved now (a newer version, or another take, may be approved since; that one is a separate upload) */
    const cur = !j || !jobTake(v, j) || jobIsCurrent(v, j), ap = approvedTake(v), ver = j ? jobVersionWords(v, j) : '';
    /* R37: what goes out on his word is said in a few words here, with a link to the whole list on Publishing (the full block
     * made this small card the heaviest thing on the page); and the project is named whenever another project shares its title
     * (practice copies of the example) */
    /* R39: what THIS place carries (shell.js ownWords with the platform: a TikTok post has no title and no cover text) */
    const ownShort = cur ? titleOwn(v, doc, { platform: u.p })?.short || '' : jobOnWord(doc, v, j)?.short || '';
    const own = ownShort ? html`<span class="xs up-own">On your word: ${ownShort}. <a href="${link}">See the list on Publishing<span class="sr-only">: ${u.name}</span></a></span>` : '';
    /* R40: TikTok posts no title (shell.js NOT_ON_TIKTOK): a TikTok upload is named by its project, never by a title */
    const ti = u.p === 'tiktok' ? v.title : j?.title || outTitle(v), proj = u.p !== 'tiktok' && (titleShared(doc, v, ti) || normWords(ti) !== normWords(v.title)) ? v.title : '';
    /* R38: why this upload's take and version is no longer the approved one is the engine's one account of what happened, in
     * order (shell.js approvalGoneWords: publish-demo.js approvalStory), never "its approval was taken back" when another take
     * replaced it */
    const gone = cur || !j ? '' : approvalGoneWords(doc, j);
    /* R38: where the version approved now stands on this place is the one answer (shell.js approvedPlaceStates): it said "it is
     * sent only once you confirm it" after that version was sent and failed */
    const apX = ap ? approvedPlaceStates(doc, v).find(x => x.p === u.p) : null;
    const apW = !apX ? 'it is sent only once you confirm it on Publishing.' : ['failed', 'missed'].includes(apX.state) ? `on ${u.name}, ${apX.words}. ${placeProblemNext(apX)}`
      : apX.state === 'todo' ? `on ${u.name}: ${apX.words}; it is sent only once you confirm it on Publishing.` : `on ${u.name}: ${apX.words}.`;
    const since = cur ? '' : `${gone ? `${gone} ` : ''}${ap ? `Take ${ap.label}, version ${ap.version} is approved now and is not this upload: ${apW}${u.kind === 'scheduled' ? ' This one still goes public at its time unless you keep it private.' : ''}`
      : `${/no take is approved now/i.test(gone) ? '' : 'No take is approved now. '}${u.kind === 'scheduled' ? 'This upload still goes public at its time unless you keep it private on Publishing.' : ''}`}`.trim();
    return html`<li class="ov-up"><div class="ov-up-p"><strong>${u.name}</strong>${raw(chip(f.chip[0], f.chip[1]))}</div>
      <div class="up-body"><div class="up-cover" aria-hidden="true">${raw(jobCover(v, j, '', v.demo && !(v.variants || []).length ? 'Demo record: no cover' : ''))}</div>
        <div class="up-main"><a class="up-t" href="${link}">${ti}${raw(proj ? html`<span class="sr-only">, project “${proj}”</span>` : '')}</a>${raw(own)}
          <dl class="kv">${raw(proj ? html`<dt>Project</dt><dd>${proj}</dd>` : '')}${raw(ver ? html`<dt>What</dt><dd>${ver}</dd>` : j && !j.variantId ? html`<dt>What</dt><dd>Demo record: no take in Tubeline</dd>` : '')}<dt>When</dt><dd>${f.when || '—'}</dd><dt>Visibility</dt><dd>${f.vis}</dd></dl>
          ${raw(since ? html`<span class="small up-since">${since}</span>` : '')}
          ${raw(f.note ? html`<span class="xs faint">${f.note}</span>` : '')}</div></div></li>`;
  };
  return html`<section class="card up" aria-labelledby="ov-up">
    <div class="sec-h"><h2 id="ov-up" style="font-size:var(--fs-lg)">Next upload</h2>${raw(demo ? demoBadge() : '')}</div>
    <p class="xs faint">${upHeadWords(doc)} · times in ${zoneWords(doc)} time</p>
    <ul class="ov-ups">${rows.map(u => raw(one(u)))}</ul>
    ${raw(brandUpHtml(doc))}
    <a class="small" href="#/publishing">Open Publishing</a>
  </section>`;
}
/** R71: what the Wave 4 lines above are: the Shorts of the channel from setup (its brand, brands.homeBrand), one line for each of
 *  its platforms. Every brand account's next post is listed under them (brandUpHtml), so no place he posts to is left out. */
const upHeadWords = (doc) => { const hb = BR.homeBrand(doc); return `${hb ? `${hb.name}: its` : 'Your'} Shorts from Publishing, one line for each platform you post on`; };
/** R71: the next post on a brand account: one due now (or held) today first, else the soonest still to come; with its state from
 *  brands.postStateIn (through todayOf and upcomingOf), so a paused or personal account's post reads Held, never Planned. null
 *  when none. */
function nextBrandPost(doc, a, now) {
  /* Wave 9 (docs/WAVE9-BRIEF.md B7): a missed post is treated like a due one: the oldest post to post now on this account (of any
   * day, schedule.dueNow: the same posts as Today's Post now) comes first */
  const d = SCH.dueNow(doc, now).find(v => v.account?.id === a.id); if (d) return { ...d.post, now: d.state };
  const t = BR.todayOf(doc, a, now).list.find(p => (p.now === 'due' || p.now === 'held') && Date.parse(p.at) <= now);
  return t || BR.upcomingOf(doc, a.brandId, now).find(p => p.accountId === a.id) || null;
}
/** R71: one line for EVERY brand account (YouTube, TikTok and Instagram, every brand, best growing first): its next post, in the
 *  brand's time zone, in brands.POST_WORDS. A personal-list account is named by brands.accountLabel (never its handle). */
function brandUpHtml(doc) {
  const brands = BR.growthOrder(doc); if (!brands.length) return '';
  const now = Date.now(), held = [];
  const li = brands.map(b => BR.accountsOf(doc, b.id).map(a => {
    const p = nextBrandPost(doc, a, now); if (p) held.push(p);
    /* R79: a planned post over its day's number or in his quiet hours says so here too (schedule.postView, the words of Today, the
     * Calendar, the brand and account pages), never a plain "Planned" */
    const v = p ? SCH.postView(doc, p, now) : null, warnV = v && (v.over || v.quiet || (v.clash && p.now !== 'held'));
    /* R82 (owner, 13 Dec 2026; reviewers R81): a missed post is moved to the next free time or skipped, never posted late: its words are
     * postView's (they name the time Tubeline offers) and its link says what the card offers */
    /* R85 (reviewers R84): a missed post shows only its chip (postView().stateShort) and the link; the full why is on Today and its card */
    const missV = !!v && !warnV && p.now === 'missed', linkW = warnV ? 'See why' : missV ? (v.offer ? 'Move it or skip it' : 'Skip it') : 'Open the steps';
    /* R85 (reviewers R85): a post in his quiet hours gets the short form Brands home and Needs you use ("In your quiet hours: move it or
     * skip it"); the full why is on Today and its card. Every sentence ends with a full stop before the links. */
    const stop = (w) => /[.?!]$/.test(w) ? w : `${w}.`;
    const warnW = !warnV ? '' : v.quiet && !v.over ? `In your quiet hours: ${v.offer ? 'move it or skip it' : 'skip it'}.` : stop(v.words);
    return html`<li class="ov-up"><div class="ov-up-p"><strong>${b.name} · ${BR.accountLabel(doc, a)}</strong>${raw(p ? chip(warnV ? (v.over ? (v.over.isToday ? 'Over today’s number' : 'Over that day’s number') : v.quiet ? 'In your quiet hours' : v.clash.kind === 'gap' ? 'Not yet' : 'Not today') : missV ? v.stateShort : BR.POST_WORDS[p.now] || p.now, warnV || p.now === 'due' || p.now === 'missed' ? 'warn' : p.now === 'held' ? 'bad' : 'idle') : '')}</div>
      <p class="small ${p ? '' : 'muted'}">${p ? `${SCH.dateTimeWords(doc, b, p.at)}: “${p.title}”${warnV ? `. ${warnW}` : '.'}` : a.paused ? 'Nothing planned: this account is paused, so no post is planned for it.' : 'Nothing planned. Approve a video for this brand to plan its posts.'} ${raw(p && (p.now === 'due' || p.now === 'missed' || warnV) ? html`<a href="#/handoff/${p.id}" aria-label="${linkW}: ${b.name}, ${BR.accountLabel(doc, a)}">${linkW}</a> · ` : '')}<a href="#/b/${b.slug}/${a.platform}" aria-label="Open the account: ${b.name}, ${BR.accountLabel(doc, a)}">Open the account</a></p></li>`;
  }).join('')).join('');
  const hw = BR.heldWords(held, doc);
  return html`<h3 class="small" style="margin:var(--sp-3) 0 0">Brand accounts: next post on each</h3>
    <p class="xs faint">Planned from your approvals, in each brand's time zone, with your phone’s time in brackets when its clock differs. Today you post each one by hand when it is due; nothing is sent.${doc.mode === 'demo' ? ' Example posts, made up.' : ''}</p>
    <ul class="ov-ups">${raw(li)}</ul>${raw(hw ? html`<p class="xs faint">${hw}</p>` : '')}`;
}
/* R44: a demo release scheduled on the simulated YouTube happens only while this page is open (the Schedule dialog's words) */
const SIM_RELEASE = 'Demo: the simulated YouTube makes it public only while this page is open';
const simRelease = (u) => u.kind === 'scheduled' && !!(u.job?.demo || u.video?.demo);
function upCompactHtml(doc) {
  const rows = upRows(doc), first = rows.find(u => u.kind);
  /* R39: with several approved takes for one place, the first is named and the rest counted (the card above lists each) */
  const none = (u) => { const t = toDoFor(doc, u.p); return t.length ? `take ${t[0].take.label} of “${u.p === 'tiktok' ? t[0].video.title : outTitle(t[0].video)}”${u.p !== 'tiktok' && sameTitle(doc, t[0].video) ? ` (project “${t[0].video.title}”)` : ''} approved, ${t[0].state}${t.length > 1 ? `; ${t.length - 1} more approved for ${u.name}, each listed on Publishing` : ''}` : `nothing ${u.p === 'tiktok' ? 'waiting' : 'scheduled'}`; };
  /* R37: a title another project shares is named with its project (practice copies of the example) */
  const named = (u) => { if (u.p === 'tiktok') return u.video.title; const ti = u.job?.title || outTitle(u.video); return titleShared(doc, u.video, ti) ? `${ti} (project “${u.video.title}”)` : ti; };
  const line = (u) => { const f = upFacts(doc, u); if (!f) return `${u.name}: ${none(u)}`;
    return `${u.name}: ${named(u)} · ${f.when || f.chip[0]} · ${f.chip[0]}${simRelease(u) ? `. ${SIM_RELEASE}` : ''}`; };
  const demo = rows.some(u => u.job?.demo || u.video?.demo);
  /* R71: the brand accounts' day too (brands.todayAll, the Brands home's sums): YouTube, TikTok and Instagram of every brand */
  const ta = (doc.accounts || []).length ? BR.todayAll(doc) : null, bt = ta ? `${ta.due} due now, ${ta.planned} planned, ${ta.posted} posted` : '';
  const words = [...rows.map(line), ...(bt ? [`Brand accounts today: ${bt}`] : [])];
  return html`<a class="card up-mini" href="${first ? `#/publishing/${first.video.id}?p=${first.p}` : '#/publishing'}" aria-label="Next upload. ${words.join('. ')}. Times in ${zoneWords(doc)} time.">
    <span class="k">Next upload${raw(demo ? ' · <span class="chip chip-demo"><i aria-hidden="true"></i>Demo data</span>' : '')}</span>
    ${raw(rows.map(u => { const f = upFacts(doc, u); return html`<span class="s"><strong>${u.name}:</strong> ${f ? `${named(u)} · ${f.when || ''}${f.when ? ' · ' : ''}${f.chip[0]}${simRelease(u) ? `. ${SIM_RELEASE}` : ''}` : none(u)}</span>`; }).join(''))}${raw(bt ? html`<span class="s"><strong>Brand accounts today:</strong> ${bt}</span>` : '')}</a>`;
}
/* ---------- automation at a glance (Wave 4): off, on with its next posting window, or paused ---------- */
/** Wave 8: "Your brands": each brand (best growing first, brands.growthOrder) with its accounts and what needs him there
 *  (brands.needsYou), the personal-account guard's line (brands.guardState, red while a brand account clashes), and the way to the
 *  Brands home and the Approve list. Read only. */
const BR_TILE = (b) => `<span aria-hidden="true" style="display:inline-grid;place-items:center;flex:none;width:26px;height:26px;border-radius:${b.logo?.shape === 'round' ? '50%' : '7px'};background:${esc(b.logo?.colour || '#4A4A52')};color:#fff;font:700 11px/1 var(--display)">${esc(b.logo?.initials || '?')}</span>`;
function brandsHtml(doc) {
  const list = BR.growthOrder(doc); if (!list.length) return '';
  /* R87 (reviewers R87: "Approve: 3 waiting" counted a video with no brand, which the Approve page and its tab badge do not): the
   * same words as the Approve page, "2 waiting, 1 with no brand yet" (brands.approvalCounts) */
  const ny = BR.needsYou(doc), g = BR.guardState(doc), acs = BR.approvalCounts(doc), wait = [acs.approve ? `${acs.approve} waiting` : '', acs.assign ? `${acs.assign} with no brand yet` : ''].filter(Boolean).join(', ');
  const rows = list.map(b => { const n = (ny.byBrand.get(b.id) || []).length, ac = BR.accountsOf(doc, b.id);
    return html`<li><div style="display:flex;gap:var(--sp-2);align-items:center;min-width:0">${raw(BR_TILE(b))}<div style="min-width:0"><a href="#/b/${b.slug}" style="color:inherit"><strong>${b.name}</strong></a>
      <span class="au-by small muted">${ac.map(a => BR.accountLabel(doc, a)).join(' · ') || 'No accounts yet'}</span></div></div>${raw(n ? chip(`Needs you: ${n}`, 'warn') : chip('Nothing waiting', 'ok'))}</li>`; });
  return html`<section class="card stack ov-auto" aria-labelledby="ov-brands-h" data-slot="brands">
    <div class="sec-h"><h2 id="ov-brands-h" style="font-size:var(--fs-lg)">Your brands</h2>${raw(doc.mode === 'demo' ? demoBadge() : '')}</div>
    <p class="small muted">${list.length} ${list.length === 1 ? 'brand' : 'brands'} · ${BR.accountCounts(doc).words}. ${BR.GROWTH_WORDS}${doc.mode === 'demo' ? ' Example brands and numbers are made up.' : ''}</p>
    <ul class="au-list">${rows.map(r => raw(r))}</ul>
    <p class="small" style="color:${g.clash.length ? 'var(--red)' : 'var(--ink-2)'}"><strong>Personal-account guard:</strong> ${g.words}</p>
    ${raw(ny.unassigned.length ? html`<p class="small">${ny.unassigned.length === 1 ? 'A finished video has' : `${ny.unassigned.length} finished videos have`} no brand yet. Nothing can happen to ${ny.unassigned.length === 1 ? 'it' : 'them'} until you pick one.</p>` : '')}
    <div class="row-flex"><a class="btn btn-primary btn-sm" href="#/today" aria-label="Open Today${ny.count ? `: ${ny.words}` : ''}">Open Today</a><a class="btn btn-ghost btn-sm" href="#/brands">Open Brands</a><a class="btn btn-ghost btn-sm" href="#/approve">${wait ? `Approve: ${wait}` : 'Approve'}</a></div></section>`;
}
function autoHtml(doc) {
  /* R36: the same block Publishing and Settings show (shell.js autoStatusHtml, from publish-demo.js automationStatus) */
  const s = automationState(doc);
  return html`<section class="card stack ov-auto" aria-labelledby="ov-auto-h">
    <div class="sec-h"><h2 id="ov-auto-h" style="font-size:var(--fs-lg)">Automation</h2>${raw(chip(s.word, s.kind))}</div>${raw(autoStatusHtml(doc, { compact: true, k: 'ov-auto' }))}
    <a class="small" href="#/settings/automation">${s.on ? 'See its rules, or change them, in Settings' : 'See what it would do, in Settings'}</a></section>`;
}
/** This calendar week (Monday to Sunday in the owner's time zone): videos published or scheduled in it, against the owner's
 *  weekly upload target (his setup answer). Replaces the public guide's long-video "milestone" (R16). Facts only.
 *  R32: read from the uploads themselves (publish jobs), one entry per place: a YouTube Short scheduled for this week, or live
 *  (or posted on TikTok) this week, whatever version is approved now. The video's own stage said "approved" once a newer
 *  version was approved, and "published" once TikTok was posted, so a version still scheduled on YouTube went uncounted.
 *  Older records with no jobs fall back to the video's own dates. Each video counts once towards the target. */
/** R38: a TikTok post only he can see: Tubeline posted it as Only you, or he marked a phone post whose privacy he picked as
 *  “Only you” (publish-demo.js PRIVACY_WORDS.SELF_ONLY). */
const onlyYou = (j) => (j.platform || 'youtube') === 'tiktok' && (j.action === 'private_post' || j.tiktok?.privacy === 'SELF_ONLY');
export function uploadWeek(doc, now = Date.now()) {
  const today = dayNumber(now, doc), mon = today - (((today + 3) % 7) + 7) % 7;   // day 0 (1 Jan 1970) was a Thursday
  const from = dayStart(mon, doc).getTime(), to = dayStart(mon + 7, doc).getTime(), inW = (t) => t && new Date(t) >= from && new Date(t) < to;
  const rows = [], mine = shownPlatforms(doc), leftOut = [];
  for (const v of doc.videos) {
    const js = (doc.publishJobs || []).filter(j => j.videoId === v.id);
    /* R38: a TikTok post only he can see ("Only you": posted that way by Tubeline, or picked for a post from his phone) is listed
     * but never counted as published: nobody else can see it */
    const all = js.map(j => j.status === 'live' && inW(j.doneAt || j.updatedAt) ? { j, p: j.platform || 'youtube', kind: onlyYou(j) ? 'onlyyou' : 'live', at: j.doneAt || j.updatedAt }
      : j.status === 'scheduled' && inW(j.publishAt) ? { j, p: j.platform || 'youtube', kind: 'scheduled', at: j.publishAt } : null).filter(Boolean);
    /* R52: only the platforms he posts on (shownPlatforms); what went to the other one is counted in leftOut and said in one line,
     * never listed or counted towards his target */
    const es = all.filter(e => mine.includes(e.p)); leftOut.push(...all.filter(e => !mine.includes(e.p)));
    if (!js.length) {
      if (v.stage === 'published' && inW(v.publishedAt)) es.push({ j: null, p: '', kind: 'live', at: v.publishedAt });
      else if (v.stage === 'scheduled' && inW(v.scheduledFor)) es.push({ j: null, p: '', kind: 'scheduled', at: v.scheduledFor });
    }
    if (es.length) rows.push({ v, es: es.sort((a, b) => (a.p === b.p ? 0 : a.p === 'youtube' ? -1 : 1)) });
  }
  const published = rows.filter(r => r.es.some(e => e.kind === 'live')).map(r => r.v), scheduled = rows.filter(r => !r.es.some(e => e.kind === 'live') && r.es.some(e => e.kind === 'scheduled')).map(r => r.v);
  /* counted: published or scheduled where others can see it (or will); a video with only an "Only you" post is listed, not counted */
  const counted = rows.filter(r => r.es.some(e => e.kind !== 'onlyyou')).map(r => r.v);
  return { from, to, rows, published, scheduled, counted, leftOut, target: Number(doc.profile.cadencePerWeek) || 0 };
}
/** R40: automation's weekly limit counts each Short going public on YouTube (shell.js capWeek), this card counts each video once:
 *  "3 published or scheduled" here sat beside "at most 3 Shorts going public a week" on the Automation card while 4 Shorts went
 *  public, and no screen said why both were true. Said here whenever the two counts differ or the limit is reached. */
function capHtml(doc, videos) {
  if (!automationState(doc).on) return '';
  const cw = capWeekWords(doc); if (!cw || (cw.n === videos && cw.n < cw.perWeek)) return '';
  const S = (n) => `${n} ${n === 1 ? 'Short' : 'Shorts'}`;
  return html`<p class="small" data-k="ov-wk-cap">Automation's weekly limit counts differently: each Short going public on YouTube, whoever set it up, so a video sent twice counts twice. By that count this week has ${S(cw.n)}${cw.n !== cw.videos ? ` from ${cw.videos === 1 ? '1 video' : `${cw.videos} videos`}` : ''}, and you allow ${cw.perWeek} a week${cw.n >= cw.perWeek ? ', so automation schedules no more Shorts this week' : ''}.${cw.n > cw.perWeek ? ' The limit holds back only automation: uploads you send yourself go out anyway.' : ''} <a href="#/settings/automation">See what it counts, in Settings</a></p>`;
}
function weekHtml(doc) {
  const w = uploadWeek(doc), got = w.counted, n = w.target, own = cadenceOwn(doc);
  /* approved and not sent anywhere yet; a video with an earlier version out says so (its newer version is a separate upload).
   * R38: one whose approved version was sent somewhere and failed (or whose time passed) is not "not sent yet": it is said apart,
   * from the one answer (shell.js approvedPlaceStates) */
  const stOf = (a) => approvedPlaceStates(doc, a.video);
  const appr = approvedWaiting(doc).filter(a => stOf(a).every(x => ['todo', 'auto'].includes(x.state)) && !(doc.publishJobs || []).some(j => j.videoId === a.video.id && jobIsCurrent(a.video, j) && ['uploading', 'processing', 'scheduled', 'live', 'private_done', 'phone', 'uncertain'].includes(j.status)));
  const sentBad = approvedWaiting(doc).map(a => ({ a, xs: stOf(a).filter(x => ['failed', 'missed'].includes(x.state)) })).filter(r => r.xs.length);
  const range = `${dayWords(w.from, doc)} – ${dayWords(w.to - DAY / 2, doc)}`;
  const entry = (v, e) => {
    if (!e.j) return `${e.kind === 'live' ? 'Published' : 'Scheduled for'} ${when(e.at, doc)}`;
    const P = PLATFORM_NAMES[e.p], ver = jobVersionWords(v, e.j), cur = !jobTake(v, e.j) || jobIsCurrent(v, e.j);
    const what = e.kind === 'scheduled' ? `scheduled for ${when(e.at, doc)}, private until then`
      : e.kind === 'onlyyou' ? `${e.j.action === 'phone' ? 'marked as posted from your phone' : 'posted'} ${when(e.at, doc)} as Only you: only you can see it, so it is not counted`
      : e.p === 'tiktok' && e.j.action === 'phone' ? `marked as posted from your phone ${when(e.at, doc)}` : `published ${when(e.at, doc)}`;
    /* R39: what went out on his word on THIS place: a TikTok post carries no title and no cover text (shell.js ownWords with the
     * platform); it said "on your word: 1 line written by you in the title" of a TikTok post */
    const ow = cur ? titleOwn(v, doc, { platform: e.p })?.short || '' : jobOnWord(doc, v, e.j)?.short || '';
    return `${P}: ${what}${ver ? ` · ${ver}${cur ? '' : approvedTake(v) ? ' (an earlier version)' : ''}` : ''}${ow ? ` · on your word: ${ow}` : ''}${e.j.demo && !e.j.variantId ? ' · demo record' : ''}`;
  };
  /* R40: a TikTok post has no title: the line is headed by the YouTube title when the video went to YouTube, else by its project,
   * and "posted as" is said only of a YouTube upload that went out under another title */
  const item = (r) => { const v = r.v, ytE = r.es.filter(e => e.p === 'youtube'), t0 = ytE.find(e => e.j)?.j?.title || (ytE.length ? outTitle(v) : v.title), other = ytE.filter(e => e.j && e.j.title && e.j.title !== t0);
    /* R37: a title another project shares (a practice copy) is named with its project */
    const proj = ytE.length && titleShared(doc, v, t0) ? html`<span class="xs faint" style="display:block">Project “${v.title}”</span>` : '';
    /* R47: a YouTube title he changed and marked as made is the one it carries now (shell.js titleOnYouTube, as Live, Studio and
     * Publishing name it), with the one it went out with beside it */
    const tw = ytE.some(e => e.j) ? titleWas(doc, v) : null, shown = tw ? tw.to : t0;
    const was = tw ? html`<span class="xs faint" style="display:block">Title changed on YouTube Shorts ${when(tw.at, doc)} (you marked it as made): ${tw.words}</span>` : '';
    return raw(html`<li><a href="#/publishing/${v.id}${r.es[0]?.p ? `?p=${r.es[0].p}` : ''}">${shown}</a>${raw(was)}${raw(proj)}${r.es.map(e => raw(html`<span class="xs faint" style="display:block">${entry(v, e)}${other.includes(e) ? ` · posted as “${e.j.title}”` : ''}</span>`))}${raw(!r.es.some(e => e.j) && v.demo ? html`<span class="xs faint" style="display:block">Demo record</span>` : '')}</li>`); };
  return html`<section class="card stack ov-week" aria-labelledby="ov-wk" data-slot="week">
    <div class="sec-h"><h2 id="ov-wk" style="font-size:var(--fs-lg)">Uploads this week</h2>${raw(w.rows.some(r => r.v.demo) ? demoBadge() : '')}</div>
    <p class="xs faint">${range} · ${zoneWords(doc)} · each video counts once, wherever it went</p>
    ${raw(n ? html`<p class="small">${raw(got.length > n ? html`<strong>${Math.min(got.length, 99)}</strong> published or scheduled, ${got.length - n} more than the target` : html`<strong>${got.length} of ${n}</strong> published or scheduled`)} · ${own ? raw(html`your target: ${n} a week <span class="faint">(your answer)</span>`) : raw(html`target: ${n} a week <span class="faint">(${cadenceFilledWords(doc)}, not picked by you yet)</span>`)}</p>${raw(own ? '' : html`<p class="xs faint">“Goals and upload cadence” is not answered yet. <a href="#/settings/answer/goals/uploads">Pick your own number in Settings</a></p>`)}
      <div class="prog" role="progressbar" aria-label="Uploads this week against your target" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${Math.min(got.length, n)}"><i style="transform:scaleX(${Math.min(1, got.length / n)})"></i></div>`
      : html`<p class="small muted">Your weekly upload target is not answered yet. <a href="#/settings/answer/goals/uploads">Add it in Settings</a></p>`)}
    ${raw(w.rows.length ? html`<ul class="ov-wk-list">${w.rows.map(item)}</ul>` : html`<p class="small muted">Nothing published or scheduled this week yet.</p>`)}
    ${raw(leftOutHtml(doc, `${otherName(doc)} is`, leftOutWords(w.leftOut)))}
    ${raw(capHtml(doc, got.length))}
    ${raw(sentBad.length ? html`<p class="small" data-k="ov-wk-failed">${sentBad.map(({ a, xs }) => `“${outTitle(a.video)}” (take ${a.take.label}, version ${a.take.version}${outTitle(a.video) !== a.video.title ? ` of “${a.video.title}”` : ''}): ${xs.map(x => `on ${x.name}, ${x.words}. ${placeProblemNext(x)}`).join(' ')}`).join(' ')}</p>` : '')}
    ${raw(appr.length ? html`<p class="small muted">${appr.length === 1 ? 'Approved, not sent yet' : `${appr.length} approved, not sent yet`}: ${appr.map(a => { const e = earlierOut(doc, a.video).filter(x => shownPlatforms(doc).includes(x.p)); return `“${outTitle(a.video)}” (take ${a.take.label}, version ${a.take.version}${outTitle(a.video) !== a.video.title ? ` of “${a.video.title}”` : ''}${approvedChecks(a.video).length ? `, ${approvedChecks(a.video).length === 1 ? 'a final check needs' : approvedChecks(a.video).length + ' final checks need'} you in Studio` : ''}${e.length ? `; ${e.map(x => `${x.name[0].toLowerCase() + x.name.slice(1)} is ${x.short} on ${PLATFORM_NAMES[x.p]}`).join(', ')}` : ''})`; }).join(', ')}. Review and send ${appr.length === 1 ? 'it' : 'them'} on Publishing.</p>` : '')}
    <a class="small" href="#/publishing">Open Publishing</a>
  </section>`;
}
/* ---------- Your 10 weeks (Wave 6) ----------
 * Where his Shorts plan stands, from money.js (planWeek: the week in his time zone; nextPlanStep: the current week's first open
 * step, else the earliest earlier week with one open, "Catch up"; visibleSteps: only the steps for his platforms and money link
 * count). Done ticks the step through store.ACTIONS.tickShortsPlan (toast with Undo); nothing here changes by being looked at. */
const allPlanWeeks = () => (PLAN?.phases || []).flatMap(p => p.weeks || []);
const weekOf = (n) => allPlanWeeks().find(w => w.n === n) || null;
/** A step's time, or '' when the plan says it is part of other work ("included"). */
const timeWords = (st) => /^included$/i.test(String(st?.time || '').trim()) ? '' : String(st?.time || '').trim();
const stepHref = (week, id) => `#/plan?week=${week}&step=${encodeURIComponent(id)}`;
/** {started, n, of, day, over, next: {step, week, catchUp} | null}, or null when the plan engine could not answer. */
function planNext(doc) {
  try {
    const pw = MONEY.planWeek(doc); if (!pw) return null;
    return { ...pw, next: pw.started && !pw.over ? MONEY.nextPlanStep(doc) || null : null };
  } catch (e) { console.warn('Your 10 weeks: the plan engine did not answer', e); return null; }
}
/** Ticked and shown steps of one week (or all weeks): {done, all}. Hidden steps (other platforms, another program) do not count. */
function planCount(doc, week = 0) {
  let list = []; try { list = MONEY.visibleSteps(doc) || []; } catch { list = []; }
  if (week) list = list.filter(s => s.week === week);
  const ticks = doc.shortsPlan?.ticks || {};
  return { done: list.filter(s => ticks[s.id]).length, all: list.length };
}
function planHtml(doc) {
  const ps = planNext(doc), badge = doc.mode === 'demo' ? demoBadge() : '';
  const head = html`<div class="sec-h"><h2 id="ov-plan-h" tabindex="-1" style="font-size:var(--fs-lg)">Your 10 weeks</h2>${raw(badge)}</div>`;
  const wrap = (body) => html`<section class="card stack ov-plan" aria-labelledby="ov-plan-h" data-slot="plan">${raw(head)}${raw(body)}</section>`;
  if (!ps) return wrap(html`<p class="small muted">Your plan could not be read just now. Reload the page to try again.</p><a class="small" href="#/plan">Open the plan</a>`);
  const of = ps.of || allPlanWeeks().length;
  if (!ps.started) return wrap(html`<p class="ov-plan-wk">Your ${of} weeks have not started</p>
    <p class="small muted">A step-by-step plan of Shorts and TikToks, from choosing your money link to adding up a month. It is Tubeline's suggestion, not a promise.</p>
    <div class="row-flex ov-plan-acts"><button type="button" class="btn btn-primary btn-sm" data-act="ov-plan-start">Start week 1 today</button><a class="small" href="#/plan">See the plan first</a></div>`);
  if (ps.over) { const c = planCount(doc); let last = null; try { last = (MONEY.visibleSteps(doc) || []).find(s => s.id === 'sp-next-10') || null; } catch { last = null; }
    const lastOpen = last && !(doc.shortsPlan?.ticks || {})[last.id];
    return wrap(html`<p class="ov-plan-wk">Your ${of} weeks are over</p>
    <p class="small muted">${c.done} of ${c.all} steps ticked.${lastOpen ? ` Last step: “${last.t}”.` : ''}</p>
    <div class="row-flex ov-plan-acts"><a class="btn btn-ghost btn-sm" href="#/plan">Open the plan</a></div>`); }
  const wk = weekOf(ps.n), c = planCount(doc, ps.n), nx = ps.next;
  const prog = c.all ? html`<div class="prog" role="progressbar" aria-label="Week ${ps.n}: steps ticked" aria-valuemin="0" aria-valuemax="${c.all}" aria-valuenow="${c.done}"><i style="transform:scaleX(${c.done / c.all})"></i></div>` : '';
  const meta = `This week: ${c.done} of ${c.all} ${c.all === 1 ? 'step' : 'steps'} ticked · weeks counted in ${zoneWords(doc)} time`;
  let step;
  if (nx?.step) {
    const st = nx.step, out = /^Outside Tubeline/.test(st.go || '') ? st.go : '';
    const facts = [timeWords(st) ? `Time: ${timeWords(st)}` : '', out].filter(Boolean).join(' · ');
    step = html`<div class="ov-plan-step${nx.catchUp ? ' is-catch' : ''}">
      <div class="ov-plan-k">${raw(nx.catchUp ? chip('Catch up', 'warn') + html`<span class="xs">From week ${nx.week}, still open</span>` : html`<span class="xs">Next step this week</span>`)}</div>
      <p class="ov-plan-t">${st.t}</p>${raw(facts ? html`<p class="xs faint">${facts}</p>` : '')}
      <div class="row-flex ov-plan-acts"><button type="button" class="btn btn-primary btn-sm" data-act="ov-plan-done" data-id="${st.id}" aria-label="Done: ${st.t}">Done</button>
        <a class="small" href="${stepHref(nx.week, st.id)}">Open week ${nx.week}<span class="sr-only">: ${st.t}</span></a></div></div>`;
  } else step = html`<p class="small">Every step up to week ${ps.n} is ticked.</p><div class="row-flex ov-plan-acts"><a class="small" href="#/plan?week=${ps.n}">Open week ${ps.n}</a></div>`;
  return wrap(html`<p class="ov-plan-wk">Week ${ps.n} of ${of}${wk?.title ? `: ${wk.title}` : ''}</p>${raw(prog)}<p class="xs faint">${meta}</p>${raw(step)}`);
}
function queueHtml(doc) {
  const order = (v) => VIDEO_STAGE.indexOf(v.stage);
  const { open, drafts, inProgress } = queueCounts(doc);
  const list = open.slice().sort((a, b) => (isOpenDraft(a) - isOpenDraft(b)) || order(b) - order(a));   // unsent drafts last
  /* say exactly what is counted: one count per kind, with the same buckets Studio uses */
  const QW = { queued: 'queued', producing: 'producing', review: 'to review', approved: 'approved', scheduled: 'scheduled', draft: 'draft', idea: 'idea' };
  /* R32: a video posted in one place with an upload still to come in another (YouTube scheduled after TikTok was posted) is
   * counted by what is still to come, never as "published"; one with an earlier version still scheduled or waiting is named
   * apart, so "1 approved" never hides a version that goes public on its own */
  const bucketOf = (v) => { const b = videoBucket(v); if (b !== 'published') return b;
    return jobsOut(doc, v).some(x => x.j.status === 'scheduled') ? 'scheduled' : 'going'; };
  const QW2 = { ...QW, going: 'published in one place, more still to come' };
  const tally = new Map();
  for (const v of open) { const k = QW2[bucketOf(v)] || bucketOf(v); tally.set(k, (tally.get(k) || 0) + 1); }
  const ordered = ['queued', 'producing', 'to review', 'approved', 'scheduled', QW2.going, 'draft', 'idea'];
  /* R38: a video with an earlier version still scheduled or waiting is said inside its own count ("1 approved, with an earlier
   * version still scheduled or waiting"), never as a third count beside it: the counts added up to more videos than the queue has */
  const earlyIn = new Map();
  for (const v of open) if (bucketOf(v) !== 'scheduled' && earlierOut(doc, v).some(x => x.going)) { const k = QW2[bucketOf(v)] || bucketOf(v); earlyIn.set(k, (earlyIn.get(k) || 0) + 1); }
  const subline = open.length ? [...tally].sort((a, b) => ordered.indexOf(a[0]) - ordered.indexOf(b[0])).map(([k, n]) => { const e = earlyIn.get(k) || 0;
    return `${n} ${k === 'draft' && n > 1 ? 'drafts' : k === 'idea' && n > 1 ? 'ideas' : k}${e ? ` (${e === n ? (n === 1 ? 'with' : 'each with') : `${e} of them with`} an earlier version still scheduled or waiting)` : ''}`; }).join(' · ') : 'Nothing in the queue';
  /* the chip: a video posted in one place with more still to come says so, not a plain "Published" */
  const rowChip = (v) => { const b = bucketOf(v); return b === 'scheduled' && v.stage === 'published' ? ['Published and scheduled', 'ok'] : b === 'going' ? ['Published, more to come', 'ok'] : videoChip(v); };
  /* where it goes and how long (seconds), then where it stands: each take in the same words as Studio's take page */
  const sub = (v) => {
    const f = videoFormat(v, doc);
    /* Wave 4: a scheduled job is already on YouTube (private until its time), so nothing here holds it; an older record with no
     * job is held by the connection as before (shell.js uploadHold with the video reads its job) */
    /* R32: where it stands on each place, from its uploads (shell.js placeLines): "YouTube Shorts: scheduled for …, private until
     * then · TikTok: waiting for you to post it from your phone". One sentence for both places said TikTok was scheduled and
     * private, though Tubeline does not schedule TikTok and his post there is Everyone. Earlier versions still out are listed there too. */
    const hasJobs = (doc.publishJobs || []).some(j => j.videoId === v.id);
    if (hasJobs && ['scheduled', 'published'].includes(v.stage) && !approvedTake(v)) return `${f} · ${placeLines(doc, v).map(x => x.words).join(' · ')}`;
    if (v.stage === 'scheduled' && !hasJobs) { const h = uploadHold(doc, v);
      return `${f} · ${h ? `planned for ${when(v.scheduledFor, doc)} · on hold: ${inSentence(h)}` : `scheduled for ${when(v.scheduledFor, doc)}`}`; }
    /* the same words as Studio's queued group and Research: it waits for RICHARD's AI, and nothing is made or spent (R18) */
    if (isQueued(v)) return `${f} · asked for three takes ${ago(v.productionRequestedAt)} · waits for RICHARD's AI, which is not switched on, so nothing is made or spent`;
    if (isOpenDraft(v)) return `${f} · ${v.seed && seedFor(v) ? 'example draft: three takes can be made now' : 'draft, not sent to production yet'}`;
    if (!v.variants.length) return `${f} · no takes started yet`;
    if (approvedTake(v) && ['approved', 'scheduled', 'published'].includes(v.stage)) { const t = approvedTake(v), n = approvedChecks(v).length;
      /* R29: what goes out on his word (the lines and scene words he wrote, the checks he let through), as Publishing lists it */
      const own = titleOwn(v, doc)?.short || '';
      /* Wave 4: where it stands on each place it goes, in Publishing's words; R32: with any earlier version still out there */
      const pubs = placeLines(doc, v).map(x => x.words).join(' · ');
      const early = earlierOut(doc, v);
      const fw = fileShort(doc, v);
      return `${f} · take ${t.label}, version ${t.version} approved${own ? ` (on your word: ${own}; listed in Publishing)` : ''}${fw ? ` · ${fw}` : ''} · ${n ? `${n} final ${n === 1 ? 'check needs' : 'checks need'} you in Studio${early.length ? ` · ${pubs}` : ''}` : pubs}`; }
    /* nothing approved now, but an earlier version is still out (its approval was taken back): say where it stands */
    if (earlierOut(doc, v).length) return `${f} · ${v.variants.map(t => `Take ${t.label}: ${takeStatusWords(t, v)}`).join(' · ')} · ${placeLines(doc, v).map(x => x.words).join(' · ')}`;
    return `${f} · ${v.variants.map(t => `Take ${t.label}: ${takeStatusWords(t, v)}`).join(' · ')}`;
  };
  return html`<section class="sec" aria-labelledby="ov-q">
    <div class="sec-h"><div><h2 id="ov-q">Production queue</h2><div class="sub">${subline}</div>${raw(open.some(v => !['scheduled', 'published'].includes(v.stage)) ? html`<div class="sub">Videos not sent anywhere yet follow your answer to “Where you post and how long”: “${answerWords(doc)}”.</div>` : '')}</div><div class="right">${raw(list.some(v => v.demo) ? demoBadge() : '')}<a class="btn btn-ghost btn-sm" href="#/studio">Open Studio</a></div></div>
    ${raw(list.length ? html`<div class="rows">${list.map(v => { const [w, k] = rowChip(v), lk = videoRowLink(doc, v); return raw(html`<a class="row" href="${lk.href}">${raw(videoCover(v))}
      <span><span class="row-t">${titleOnYouTube(doc, v)}</span>${raw(titleNoteHtml(doc, v))}<span class="row-s" style="display:block">${sub(v)}</span></span>
      <span class="row-end">${raw(lk.label ? html`<span class="small row-cta">${lk.label}</span>` : '')}${raw(chip(w, k))}${raw(ICONS.chev.replace('<svg', '<svg class="chev"'))}</span></a>`); })}</div>`
      : html`<div class="card empty"><p>No videos in production. Ideas from Research become videos here.</p></div>`)}
  </section>`;
}
/** R47: the line under a Short's name in a list: a YouTube title he changed (and marked as made) says so, with the title it went
 *  out with ("was …") and its project; otherwise the approved take's title note (shell.js outTitleNote). */
function titleNoteHtml(doc, v) {
  const tw = titleWas(doc, v);
  if (tw) return html`<span class="row-s" style="display:block">Its title on YouTube Shorts since you marked your change as made (${when(tw.at, doc)}) · ${tw.words}${v.title !== tw.to && v.title !== tw.from ? ` · project “${v.title}”` : ''}</span>`;
  return outTitleNote(v) ? html`<span class="row-s" style="display:block">${outTitleNote(v)}</span>` : '';
}
/* join: the old METRICS list and deltaWords are gone. The 28-day numbers and their change against the 28 days before are the Live
 * engine's (live-demo.js changeVsPrev), the same words Live shows. */
export const channelSnap = channelSnapshot;   // shell.js owns it now: the top bar and numbersHold read the same snapshot
export const SOURCE_WORDS = { demo: 'Demo data', youtube_data: 'YouTube (public numbers)', youtube_analytics: 'YouTube Analytics', tiktok: 'TikTok (public numbers)', manual: 'Entered by you' };
/** Which platform a snapshot covers, in words. */
export const SNAP_PLATFORM = { youtube: 'YouTube Shorts only', tiktok: 'TikTok only', all: 'YouTube Shorts and TikTok added together' };
/* ---------- Live (Wave 5): how fresh the numbers are, the channel side by side, and the newest experiment ----------
 * Replaces the old Performance block, which said "no TikTok numbers in the demo" and showed watch hours (PROVIDERS 4e lists no
 * watch time). Freshness is the Live engine's one answer (shell.js liveFreshness), the words Live and the top bar use. YouTube
 * and TikTok are side by side, never added together. Every demo number says it is made up, with its source, platform and dates. */
/** The newest experiment (by when it was created), or null. R52: with `on`, only experiments measured on those platforms. */
export const newestExperiment = (doc, on = null) => [...(doc.experiments || [])].filter(x => !on || on.includes(x.platform || 'youtube')).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0] || null;
const SRC_DEMO = 'Demo numbers, made up for the sample channel';
/* join: every number, change and experiment line here is the Live engine's own (live-demo.js channel28, accountTotals, changeVsPrev,
 * experimentView), so Overview and Live can never say two different things about the same fact */
const capFirst = (w) => w ? w.charAt(0).toUpperCase() + w.slice(1) : '';
function liveHtml(doc) {
  const F = liveFreshness(doc), demo = doc.mode === 'demo', src = (a) => a?.source === 'demo' ? SRC_DEMO : SOURCE_WORDS[a?.source] || '';
  const yt = LE.channel28(doc, 'youtube'), tk = LE.accountTotals(doc, 'tiktok');
  /* R52: only the platforms he posts on (shownPlatforms): with one answered, the other card is left out and a line says so */
  const posts = shownPlatforms(doc), one = posts.length === 1;
  const sc = yt ? snapChannel(yt) : null;
  /* R45: "just now" here and "1 minute ago" in the top bar: both are shell.js relSpan, which every open screen re-reads together */
  const refreshed = F.lastOkAt ? html`last successful refresh ${when(F.lastOkAt, doc)} (${raw(relSpan(F.lastOkAt, doc))})` : 'not refreshed yet';
  /* R45: the engine's own phrase ("Not refreshing: YouTube sign-in expired"), as Live and the top bar say it; "Not refreshing. your …" is gone */
  const stateNote = F.key === 'ok' ? '' : html`<p class="note${F.key === 'pending' ? '' : ' warn'}">${raw(F.key === 'pending' ? ICONS.clock : ICONS.alert)}<span><strong>${noStop(F.words)}.</strong>${F.lastOkAt ? ` The numbers below are from ${when(F.lastOkAt, doc)}.` : ''} <a href="${F.fix?.href || (F.key === 'held' ? '#/settings/connections' : '#/live')}">${F.fix?.label || (F.key === 'held' ? `Connect ${F.hold?.name || 'it'} again` : 'See it on Live')}</a></span></p>`;
  /* R49: a change against the 28 days before carries its starting number ("Up 862% on the 28 days before, from 4,690"), and the card
   * says what those days were (shell.js prevPeriod, the sentence Live's channel card says), so a big percentage is never read
   * without the small start it comes from */
  const ytCard = yt ? (() => { const m = yt.metrics, pp = prevPeriod(doc, yt), row = (k) => { const d = LE.changeVsPrev(m, k), label = LE.metricAbout('youtube', k).label, b = pp && d.cls && d.cls !== 'flat' ? pp.before(k) : '';
      return html`<div class="ov-ln"><dt>${label}</dt><dd><span class="num">${m[k] == null ? '—' : LE.fmtValue(m[k], k, 'youtube')}</span>${raw(d.words ? html` <span class="xs d ${d.cls}">${capFirst(d.words)}${b ? `, from\u00a0${b}` : ''}</span>` : '')}</dd></div>`; };
    const big = pp?.viewsPrev > 0 && Number(m.views) >= 2 * pp.viewsPrev;
    return html`<a class="card ov-lv-card" href="#/live?platform=youtube" aria-labelledby="ov-lv-yt">
      <span class="k" id="ov-lv-yt">YouTube Shorts${sc ? ` · ${sc.title}` : ''}</span>
      <span class="xs faint">${src(yt)} · last 28 days (${LE.dayWords(yt.from)} to ${LE.dayWords(yt.to)}) · YouTube Analytics day rows</span>
      <dl class="ov-lns">${raw(['views', 'engagedViews', 'avgViewPct', 'subscribersGained'].map(row).join(''))}</dl>${raw(pp?.words ? html`<span class="xs faint ov-lv-base">${pp.words}${big ? ' That start was much smaller than now, so the percentages are large.' : ''}</span>` : '')}</a>`; })()
    : html`<div class="card ov-lv-card"><span class="k">YouTube Shorts</span><p class="small muted">No numbers yet.${posts.includes('youtube') ? ' Connect YouTube in Settings and Tubeline reads them.' : ''}</p></div>`;
  const tkCard = tk ? html`<a class="card ov-lv-card" href="#/live?platform=tiktok" aria-labelledby="ov-lv-tk">
      <span class="k" id="ov-lv-tk">TikTok${tk.account ? ` · ${tk.account}` : ''}</span>
      <span class="xs faint">${src(tk)} · account totals from the account, as of ${when(tk.fetchedAt, doc)}</span>
      <dl class="ov-lns"><div class="ov-ln"><dt>${LE.metricAbout('tiktok', 'followers').label}</dt><dd class="num">${tk.metrics.followers == null ? '—' : num(tk.metrics.followers)}</dd></div><div class="ov-ln"><dt>${LE.metricAbout('tiktok', 'accountLikes').label}</dt><dd class="num">${tk.metrics.likes == null ? '—' : num(tk.metrics.likes)}</dd></div></dl>
      <span class="xs faint">TikTok shares numbers only for public posts. Per-post numbers and the comparisons are on Live.</span></a>`
    : html`<div class="card ov-lv-card"><span class="k">TikTok</span><p class="small muted">No numbers yet.${posts.includes('tiktok') ? ' TikTok shares numbers only for public posts, once TikTok is connected.' : ''}</p></div>`;
  const x = newestExperiment(doc, posts), xv = x ? LE.experimentView(doc, x) : null, nr0 = LE.newestResult?.(doc) || null;
  const nr = nr0 && posts.includes(nr0.x?.platform || 'youtube') ? nr0 : null;   // R52: on the platforms he posts on only   // R45: the newest result too
  const xpInner = x ? html`<span class="k" id="ov-lv-xp">Newest experiment ${raw(chip(xv.chip[0], xv.chip[1]))}${raw(x.demo ? demoBadge() : '')}</span>
      <span class="small ov-lv-hyp">${xv.title}</span>
      <span class="xs faint">Changes the ${xv.changeName} of ${xv.appliesWords} · measures ${xv.measureWords.charAt(0).toLowerCase() + xv.measureWords.slice(1)}</span>
      <span class="small">${xv.words}</span>${raw(xv.made?.words ? html`<span class="xs">${xv.made.words}</span>` : '')}
      <span class="xs faint">Baseline: ${xv.baselineWords}. An estimate, not a certainty.</span>${raw(nr && nr.x.id !== x.id ? html`<span class="xs ov-lv-res">Newest result, on ${nr.view.appliesWords} (${nr.view.title.charAt(0).toLowerCase() + nr.view.title.slice(1)}): ${nr.view.words.replace(/^Result: /, '')}</span>` : '')}` : '';
  /* R48: an experiment that can't run says "Drop it, or try the same idea on your next Short" (the engine's words), so its two buttons
   * are here too, as on Live (the engine's canRetry decides both; the same actions and the same dialogs). A card with buttons is not
   * one big link: it links to the experiment on Live instead. */
  const xpCard = x && xv.canRetry ? html`<div class="card ov-lv-card ov-lv-xp" role="group" aria-labelledby="ov-lv-xp">${raw(xpInner)}
      <div class="row-flex ov-lv-xp-acts"><button type="button" class="btn btn-primary btn-sm" data-act="ov-xp-next" data-id="${x.id}" aria-label="Try it on the next Short: ${xv.title}">Try it on the next Short</button><button type="button" class="btn btn-quiet btn-sm" data-act="ov-xp-drop" data-id="${x.id}" aria-label="Drop it: ${xv.title}">Drop it</button><a class="small" href="#/live?xp=${encodeURIComponent(x.id)}">See it on Live</a></div></div>`
    : x ? html`<a class="card ov-lv-card ov-lv-xp" href="#/live?xp=${encodeURIComponent(x.id)}" aria-labelledby="ov-lv-xp">${raw(xpInner)}</a>`
    : html`<div class="card ov-lv-card ov-lv-xp"><span class="k">Experiments</span><p class="small muted">None yet. On Live, RICHARD suggests one change to test for a Short, and you create the experiment.</p><a class="small" href="#/live">Open Live</a></div>`;
  return html`<section class="sec" aria-labelledby="ov-live">
    <div class="sec-h"><div><h2 id="ov-live">Live</h2><div class="sub">${demo ? `${SRC_DEMO} · ` : ''}${raw(refreshed)} · ${one ? `${PLATFORM_NAMES[posts[0]]} only, your answer` : 'YouTube Shorts and TikTok side by side, never added together'}</div></div>
      <div class="right">${raw(demo ? demoBadge() : '')}${raw(chip(F.label, F.kind))}<a class="btn btn-ghost btn-sm" href="#/live">Open Live</a></div></div>
    ${raw(stateNote)}
    <div class="grid ${one ? 'grid-2 ov-lv-one' : 'grid-3'} ov-lv">${raw(posts.includes('youtube') ? ytCard : '')}${raw(posts.includes('tiktok') ? tkCard : '')}${raw(xpCard)}</div>
    ${raw(leftOutHtml(doc, `${otherName(doc)}'s numbers are`))}
  </section>`;
}
function betaHtml(doc) {
  const b = betaWeek(doc), base = doc.beta.baselineMinutesPerVideo;
  const range = `${dayWords(b.from, doc)} – ${dayWords(b.to, doc)} (today)`;
  /* R37: each one names its project (Tubeline's name for it): practice copies of the example have the same takes, so "Visuals (take
   * C), Visuals (take C)" could not be told apart. The rest are counted, never cut off with "…". */
  const helpWords = b.help.length ? b.help.slice(0, 2).map(h => `${STAGE_WORDS[h.s]} (take ${h.t.label} of “${h.v.title}”${h.st.status === 'failed' ? ', stopped now' : h.st.status === 'needs_you' ? ', needs you now' : `, tried ${h.st.attempts} times`})`).join('; ') + (b.help.length > 2 ? `; and ${b.help.length - 2} more` : '') : 'None';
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
    return ({ connected: `Connected ${who}${acc}`, skipped: `Skipped connecting ${who} for now`, not_connected: `Disconnected ${who}`, expired: `${who} sign-in expired`, error: `${who} connection had a problem`,
      testing: `Checked the ${who} connection`, verify: `Confirmed ${e.detail || 'the channel'} is the right channel`, unverify: `Marked ${e.detail || 'the channel'} as not confirmed`, update: `Updated the ${who} connection` })[verb] || `Changed the ${who} connection`;
  }
  if (e.action === 'idea.batch') { const n = parseInt(e.detail, 10) || 5; return `${n} ${sampleBatch(doc, e.target) ? 'sample' : 'new'} ${n === 1 ? 'idea' : 'ideas'} added`; }
  /* R28: with how many questions were answered, so a list of the answers that CHANGED ("Updated 8 setup answers") above it never
   * reads as if the other answers were lost */
  if (e.action === 'setup.finish') { const m = /^Setup finished( again)?: (\d+) of (\d+) answers(.*)$/.exec(e.detail || '');
    return m ? `Finished setup${m[1] || ''}: ${m[2]} of ${m[3]} questions answered${m[4]}` : 'Finished setup'; }
  if (e.action === 'setup.restart') return 'Started setup again';
  if (ns === 'publish') { const w = publishWords(e, doc); if (w) return w; }
  if (ns === 'automation') return automationWords(e);
  if (e.action === 'studio.request_changes') { const w = requestWords(e, doc); if (w) return w; }
  if (e.action === 'studio.change') { const w = changeWords(e, doc); if (w) return w; }
  if (e.action === 'studio.approve') { const w = approveWords(e, doc); if (w) return w; }
  /* R38: with the project it is about ("Take C of “Moon”: visuals failed"): the row named no project */
  if ((e.action === 'studio.stage_failed' || e.action === 'studio.retry') && e.detail) { const v = (doc?.videos || []).find(x => x.id === e.target), of = v ? ` of “${v.title}”` : '';
    return e.detail.replace(/^((?:Take|Retried take) \w+)(: )(\w+)/, (m, a, c, k) => a + of + c + (STAGE_WORDS[k] ? STAGE_WORDS[k].toLowerCase() : k)); }
  /* R63: lines saved before R63 said "You pressed Save ...", which read "You: You pressed Save ..." beside its author */
  if (e.action === 'studio.file_saved' && e.detail) return String(e.detail).replace(/^You pressed Save\b/, 'Pressed Save');
  /* R72: a line about a brand account whose handle is now on his personal list never shows that handle (brands.auditDetail) */
  if (e.detail) return BR.auditDetail(doc, e);
  if (e.action === 'profile.update') return `Updated your ${e.target.split(', ').map(f => FIELD_WORDS[f] || f).join(', ')}`;
  return ({ analytics: 'Refreshed channel numbers', studio: 'Studio updated a video', publish: 'Publishing updated a video', idea: 'Updated an idea' })[ns] || 'Workspace updated';
}
/* ---------- publishing and automation in the activity list (Wave 4) ----------
 * The store saves one event per step (publish.stage, .confirm, .scheduled, .live, .private_done, .failed, .uncertain,
 * .reconcile, .missed, .cancel, .retry, .resolve; automation.on, .off, .update, .pause, .resume). Each reads as one plain
 * sentence: what happened, to which video (its project name, as the store saved it) and where. Demo steps say they were
 * simulated. Steps automation took are credited to "Tubeline (automation)" (creditOf). */
const PLACE = '(YouTube Shorts|TikTok)';
const CONFIRM_RE = new RegExp(`^(Automation: )?(Upload privately|Schedule|Publish|Post from your phone|Post privately) on ${PLACE}: "(.*)" \\(version (\\d+)\\)( \\(demo\\))?$`);
const STEP_RE = new RegExp(`^${PLACE}: ([\\s\\S]*)$`);
const STEP_LEAD = { scheduled: (n) => `Scheduled on ${n}`, live: (n) => n === 'TikTok' ? 'Posted on TikTok' : `Live on ${n}`, private_done: (n) => `Uploaded privately to ${n}`,
  failed: (n) => `Sending to ${n} failed`, uncertain: (n) => `Not sure the upload to ${n} arrived`, missed: (n) => `The ${n} time passed with nothing sent` };
const placeOf = (e) => /[?&]p=(youtube|tiktok)\b/.exec(e.link || '')?.[1] || '';
/** R34: the store saves "You posted it from your phone" (markPhonePosted) as a step of the job, as Tubeline's: it was the owner. */
const phonePost = (e) => e.action === 'publish.live' && /^TikTok: You posted it from your phone\b/.test(e.detail || '');
/* R38: the upload an activity row is about: the job the store wrote that moment for (its confirmation, or the line it logged),
 * so the row names the take and the title that was SENT, never only the project's name and a version. null when the record is
 * older than the job or the job is gone (the row then keeps the store's own words). */
const PLACE_KEY = { 'YouTube Shorts': 'youtube', TikTok: 'tiktok' };
function jobOfEvent(doc, e, place, { ver = 0, line = '' } = {}) {
  const t = new Date(e.at).getTime(), near = (x) => !!x && Math.abs(new Date(x).getTime() - t) < 3000;
  const js = (doc?.publishJobs || []).filter(j => j.videoId === e.target && (j.platform || 'youtube') === place && (!ver || j.version === ver));
  if (e.action === 'publish.confirm') return js.find(j => near(j.confirmedAt)) || null;
  const head = String(line || '').slice(0, 120);
  return js.find(j => (j.log || []).some(l => near(l.at) && (!head || String(l.text || '').startsWith(head)))) || js.find(j => near(j.doneAt) || near(j.updatedAt)) || null;
}
/** “Title that was sent” (take B, version 1 of “Project”), named as the Automation cards name an upload (shell.js uploadName). */
function sentName(doc, v, j) {
  /* R44 (Wave 4 leftover): a TikTok post has no title (shell.js NOT_ON_TIKTOK), so its row is named by the project, never by the
   * YouTube title the upload record keeps */
  if ((j.platform || 'youtube') === 'tiktok') { const tk = jobTakeWords(doc, j); return `“${v.title}”${tk ? ` (${tk})` : ''}`; }
  const ti = j.title || v.title, tk = jobTakeWords(doc, j), proj = !titleShared(doc, v, ti) && normWords(ti) !== normWords(v.title) ? ` of “${v.title}”` : '';
  return `${uploadName(doc, v, ti)}${tk ? ` (${tk}${proj})` : proj ? ` (project “${v.title}”)` : ''}`;
}
function publishWords(e, doc) {
  const verb = e.action.slice(8), d = String(e.detail || ''), v = (doc?.videos || []).find(x => x.id === e.target), T0 = v ? `“${v.title}”` : 'a video';
  if (verb === 'confirm') {
    const m = CONFIRM_RE.exec(d); if (!m) return '';
    const [, auto, act, where, title, ver, demo] = m, lead = auto ? 'Automation sent' : 'Confirmed sending';
    /* R44: a TikTok post is named by its project (it has no title), also when its upload record is gone */
    const j = v ? jobOfEvent(doc, e, PLACE_KEY[where], { ver: Number(ver) }) : null, Q = j ? sentName(doc, v, j) : `“${where === 'TikTok' && v ? v.title : title}” (version ${ver})`;
    const sim = demo ? ' (demo: simulated, nothing left this browser)' : '';
    return ({ 'Upload privately': `${lead} ${Q} to ${where}, to upload as Private`, Schedule: `${lead} ${Q} to ${where}: Private, then public at ${auto ? 'your next free posting window' : 'the release time you set'}`,
      Publish: `${lead} ${Q} to ${where}, to publish right away (public)`, 'Post from your phone': `Got ${Q} ready for you to post from your phone. Nothing was sent to TikTok`,
      'Post privately': `${lead} ${Q} to TikTok, to post as Only you` })[act] + sim;
  }
  if (STEP_LEAD[verb]) {
    const m = STEP_RE.exec(d);
    /* older records (the demo's own "Published …") keep their words; R38: a title they cut short is said whole, from the upload's
     * own record (the fixture's said “The 3-second rule is a lie” of “The 3-second rule is a lie: what germs actually do”) */
    if (!m) { const o = /^Published "(.+)"( \(demo\))?$/.exec(d), j = o && v ? (doc.publishJobs || []).find(x => x.videoId === v.id && x.status === 'live' && String(x.title || '').startsWith(o[1])) : null;
      return j && j.title !== o[1] ? `Published “${j.title}”${o[2] || ''}` : ''; }
    const said = m[2].trim(), plain = !said || said === verb;
    const j = v ? jobOfEvent(doc, e, PLACE_KEY[m[1]], { line: plain ? '' : said }) : null, T = j ? sentName(doc, v, j) : T0;
    /* R34: a TikTok post he made from his phone and marked as posted is his, and says so; Tubeline posted nothing */
    if (verb === 'live' && m[1] === 'TikTok' && phonePost(e)) return `Marked as posted on TikTok from your phone: ${T}${/no link added/.test(said) ? ' (no link added)' : ''}`;
    return `${STEP_LEAD[verb](m[1])}: ${T}${plain ? '' : `. ${said}`}`;
  }
  if (verb === 'retry') { const m = new RegExp(`^Retried ${PLACE} \\(attempt (\\d+)\\)$`).exec(d); if (m) { const j = v ? jobOfEvent(doc, e, PLACE_KEY[m[1]]) : null; return `Tried ${j ? sentName(doc, v, j) : T0} again on ${m[1]} (attempt ${m[2]})`; } }
  return '';
}
const AUTO_FIELDS = { perWeek: 'Shorts going public a week', windows: 'posting windows', maxPerRun: 'how many each time it runs', spendPerRunMax: 'spend limit per run', spendPerMonthMax: 'spend limit per month',
  askBefore: '“Ask me first” rules', channelId: 'channel', platforms: 'platforms', enabled: 'on or off', paused: 'paused', standing: 'standing answers' };
function automationWords(e) {
  const verb = e.action.slice(11), d = String(e.detail || '');
  if (verb === 'on') return 'Turned automation on: YouTube Shorts only, approved takes scheduled privately into your posting windows';
  if (verb === 'off') return 'Turned automation off';
  if (verb === 'pause') return d || 'Paused automation';
  if (verb === 'resume') return 'Resumed automation';
  /* R40: which "Ask me first" rule he switched, and what it now does (Settings writes it with the change) */
  if (verb === 'ask') return d || 'Changed an “Ask me first” rule';
  /* R47: which posting window he added or removed (and, from Live, the estimate it rests on), or what a limit is now */
  if (verb === 'named') return d || `Changed automation: ${AUTO_FIELDS[e.target] || e.target}`;
  /* the engine's own lines start with its name, which the row already shows under the line */
  const own = /^Tubeline \(automation\):? ?([\s\S]+)$/.exec(d);
  if (own) return own[1][0].toUpperCase() + own[1].slice(1);
  const m = /^Changed automation: (.*)$/.exec(d);
  if (m) { const ks = m[1].split(', ').map(k => AUTO_FIELDS[k] || k); return `Changed automation: ${ks.length < 2 ? ks.join('') : ks.slice(0, -1).join(', ') + ' and ' + ks[ks.length - 1]}`; }
  return d || 'Changed automation';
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
 *  read as a plain approval). R37: said as it was AT the approval, never worked out again later. Reading what Studio keeps of the
 *  playing now made the line change after it was shown ("…, without watching it" lost its ending once he played the cut, approved
 *  another version or took the approval back): an activity list never rewrites what it has shown. Studio writes what he had
 *  watched at that moment in its own entry ('studio.approval_watch', studio.js doApprove), saved right after the approval; this
 *  line adds it. An approval saved without one (before R37, or not from Studio) stays the store's own words. */
export const APPROVAL_WATCH = 'studio.approval_watch';
export function approvalWatchOf(doc, e) {
  const m = /^Approved take (\w+) \(version (\d+)\)/.exec(e?.detail || ''); if (!m) return null;
  const t0 = Date.parse(e.at || '') || 0;
  return (doc?.audit || []).find(x => x.action === APPROVAL_WATCH && x.target === e.target && String(x.detail || '').startsWith(`Take ${m[1]} (version ${m[2]}): `)
    && (Date.parse(x.at || '') || 0) >= t0 && (Date.parse(x.at || '') || 0) - t0 < 5000) || null;
}
function approveWords(e, doc) {
  const w = approvalWatchOf(doc, e); if (!w) return '';
  const said = String(w.detail).replace(/^Take \w+ \(version \d+\): approved /, '');
  return said && said !== w.detail ? `${e.detail}, ${said}` : '';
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
  if (e.action === 'idea.batch' || e.action === 'research.refresh') return 'system';
  /* R45: what a refresh of the Live numbers came to is Tubeline's doing, even when he pressed Refresh now ("You: Live numbers are
   * not refreshing" credited a failure to him); only a refresh that worked after his press is his ("You refreshed the Live numbers") */
  if (REFRESH_ACTIONS.includes(e.action)) return e.action === 'analytics.refresh' && e.actor === 'owner' && /^You refreshed/.test(e.detail || '') ? 'owner' : 'system';
  if (phonePost(e)) return /\(demo record\)/.test(e.detail || '') ? 'sample' : 'owner';
  /* the demo ships with a few made-up studio and publishing events about its sample videos: nobody in this
   * workspace did them, so they are credited to the demo, not to "You" or RICHARD */
  /* Wave 4: only the demo's own records (videos with no takes in this workspace) are; a demo send of the example project's
   * take ends with "(demo)" too, but he did it */
  const v = /^(studio|publish)\./.test(e.action) && (doc.videos || []).find(x => x.id === e.target);
  if (v && v.demo && !(v.variants || []).length && / \(demo\)$/.test(e.detail || '')) return 'sample';
  /* steps automation took: what it turned on or paused by itself, what it sent ("Automation: …"), and the steps of a job it
   * sent or started (the store saves those as Tubeline's) */
  if (e.action.startsWith('automation.') && e.actor === 'system') return 'auto';
  if (e.action === 'publish.confirm' && /^Automation: /.test(e.detail || '')) return 'auto';
  if (e.action.startsWith('publish.') && e.actor === 'system') {
    const p = placeOf(e), j = p && jobFor(doc, e.target, p);
    if (j?.auto) return 'auto';
    /* a YouTube review Tubeline started by itself while automation was on (the last on or off before it was "on") */
    if (e.action === 'publish.stage' && p === 'youtube') { const sw = (doc.audit || []).filter(x => (x.action === 'automation.on' || x.action === 'automation.off') && x.at <= e.at).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
      if (sw?.action === 'automation.on') return 'auto'; }
  }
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
    const open = g && g.p === p && g.actor === e.actor && !g.sim && !(e.actor === 'system' && doc.mode === 'demo');
    const fits = open && ((g.first === CONN.TESTING && !g.result && (verb === CONN.TESTING || RESULTS.includes(verb)))
      || (g.result === CONN.OK && verb === 'unverify' && !g.unverify && !g.verify) || (g.result === CONN.OK && verb === 'verify' && !g.verify));
    /* R32: the demo's "Try a problem" and "Put it back" (publish-demo.js) change the connection as Tubeline ('system'): each is
     * its own row that says it was simulated, never "Connected YouTube" as if the owner or Tubeline had connected it */
    if (!fits) g = { p, actor: e.actor, first: verb, before, result: verb === CONN.OK ? CONN.OK : '', unverify: false, verify: false, account: '', last: e, sim: e.actor === 'system' && doc.mode === 'demo' };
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
  if (g.sim) {
    if (g.first === CONN.EXPIRED) return `Simulated problem (demo): your ${name} sign-in expired`;
    if (g.first === 'update') return `Simulated problem (demo): another ${g.p === 'youtube' ? 'channel' : 'account'} was connected to ${name}${g.account ? `, ${g.account}` : ''}`;
    if (g.first === CONN.OK) return `Put back after the simulated problem (demo): ${name} is connected${g.account ? ` to ${g.account}` : ''} again, as before`;
    if (g.first === CONN.ERROR) return `Simulated problem (demo): the ${name} connection had a problem`;
  }
  if (g.first === CONN.TESTING || g.first === CONN.OK) {
    const had = g.before === CONN.OK;   // it was already connected: a test or a reconnect, not a new connection
    if (!g.result) return had ? `Started checking the ${name} connection` : `Started connecting ${name}`;
    if (g.result === CONN.ERROR) return `${name} connection had a problem`;
    if (g.result === CONN.EXPIRED) return `${name} sign-in expired`;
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
/** R37: the engine's warning that an upload of a take no longer approved "is still scheduled to go public at <time>, but …" is
 *  written again whenever its words change, and a change of time zone in Settings changes only how that time is written (London
 *  time, then Eastern time): the list filled with the same warning. The same warning about the same video, with nothing else
 *  happening to that video in between (no approval, change, send or other publishing step), is said once: the first row, as it
 *  was first shown. A warning after anything else happened to that video is a row of its own. The events stay in the
 *  workspace's record; only the list does not repeat them. Returns the repeated events. */
function repeatWarns(doc) {
  const asc = (doc.audit || []).map((e, i) => [e, i]).sort((a, b) => (a[0].at < b[0].at ? -1 : a[0].at > b[0].at ? 1 : a[1] - b[1])).map(x => x[0]);
  const seen = new Map(), out = new Set();
  /* the same words once every time in them is left out: the release time ("go public at <day, time>, <zone> time, but") and any
   * time in brackets ("you approved take A, version 2 (<day, time>)"), whatever the zone and the browser's way of writing dates */
  const key = (e) => String(e.detail || '').replace(/is still scheduled to go public at [\s\S]+?, but /, 'is still scheduled to go public at …, but ')
    .replace(/\([^()]*\d{1,2}[:.]\d{2}[^()]*\)/g, '(…)');
  for (const e of asc) {
    if (!e?.target) continue;
    if (e.action === 'publish.warn') {
      const k = key(e), s = seen.get(e.target) || new Set();
      if (s.has(k)) out.add(e); else { s.add(k); seen.set(e.target, s); }
    } else if (/^(studio|publish|automation)\./.test(e.action)) seen.delete(e.target);
  }
  return out;
}
const andList =(a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
/* ---------- refreshes of the Live numbers in the activity list (R45) ----------
 * The store writes a line only when a refresh changes the state (or he pressed Refresh now), so the 5-minute refreshes that change
 * nothing leave no line, and the demo's seeded "Channel numbers refreshed … 3 hours ago" stayed the newest one while the top bar said
 * "refreshed just now". The newest try is part of the workspace (doc.live.lastTryAt): when it is newer than every refresh line, the
 * list shows it as one row, worked out on each paint from the Live engine's own answer (shell.js liveFreshness): never saved. */
const REFRESH_ACTIONS = ['analytics.refresh', 'analytics.held', 'analytics.refresh_failed'];
const REFRESH_DEMO = ' (demo: the demo numbers were read again; nothing was fetched from YouTube or TikTok)';
/** The row for the newest refresh of the Live numbers when no saved line says it, or null. */
export function latestRefreshRow(doc) {
  const L = doc?.live || {}, at = L.lastTryAt; if (!at || !L.status) return null;
  const newest = (doc.audit || []).filter(e => REFRESH_ACTIONS.includes(e.action)).map(e => e.at).sort().pop() || '';
  if (newest && newest >= at) return null;
  const F = liveFreshness(doc), demo = doc.mode === 'demo';
  const text = L.status === 'ok' ? `Refreshed the Live numbers${demo ? REFRESH_DEMO : ''}`
    : L.status === 'held' ? `Live numbers are not refreshing: ${inSentence(noStop(F.why || L.error || 'a connection is missing'))}`
    : `Refreshing the Live numbers failed: ${inSentence(noStop(F.why || L.error || 'no reason was given'))}`;
  return { actor: 'system', at, text, link: '#/live', derived: true };
}
const noStop = (w) => String(w || '').replace(/[.\s]+$/, '');
/** R45: a refresh that did not work after he pressed Refresh now is Tubeline's row, and says it followed his press, so it is not
 *  read as the same line twice (the refresh after "Try a problem" says the same reason). '' for every other event. */
function refreshPressWords(e) {
  if (e.actor !== 'owner' || !['analytics.held', 'analytics.refresh_failed'].includes(e.action)) return '';
  const d = String(e.detail || ''), m = /^(?:Refreshing the Live numbers failed|Live numbers are not refreshing): ([\s\S]*)$/.exec(d);
  return m ? `${e.action === 'analytics.held' ? 'Refresh now, pressed by you, could not run' : 'Refresh now, pressed by you, failed'}: ${m[1]}` : '';
}
/** Every row of the activity list, newest first. No limit by default: the list keeps everything the workspace keeps (R21:
 *  a cap of 40 rows pushed the demo's own "Published …" out after a normal session, while Publishing and Live still list it). */
export function activityRows(doc, limit = Infinity) {
  const ev = doc.audit.map((e, i) => [e, i]).sort((a, b) => (a[0].at < b[0].at ? 1 : a[0].at > b[0].at ? -1 : b[1] - a[1])).map(x => x[0]), rows = [];
  const groups = connectionGroups(doc), seen = new Set();
  const qsOf = (e) => [...new Set(String(e.target || '').split(', ').map(f => QUESTION_OF[f]).filter(Boolean))];
  const answerRow = (e, actor) => { const qs = qsOf(e);
    return { setup: true, actor, at: e.at, link: '#/settings', e, text: e.detail ? answerDetail(e)
      : qs.length === 1 ? `${actor === 'richard' ? 'Saved' : 'Updated'} your answer to “${QUESTION_LABEL[qs[0]]}”` : eventWords(e, doc) }; };
  /* automation sets up a YouTube review in one step, logged twice (the store's "Started the review" and the engine's own line):
   * one row, the engine's */
  const autoStage = ev.filter(x => x.action === 'automation.stage');
  /* R37: what he had watched when he approved is part of that approval's row (approveWords), not a row of its own */
  const watchOf = new Set(ev.filter(x => x.action === 'studio.approve').map(x => approvalWatchOf(doc, x)).filter(Boolean));
  const repeats = repeatWarns(doc);
  /* R40: switching an "Ask me first" rule is logged twice (the store's "Changed automation: askBefore", which cannot say which rule,
   * and Settings' own line right after it, which names the rule and what it now does): one row, the one that names the rule */
  const askNamed = ev.filter(x => x.action === 'automation.ask');
  /* R47: the same for a posting window added or removed and a limit set: the store's "Changed automation: windows" and Settings'
   * own line right after it, which names the window or the new limit: one row, the named one */
  const named = ev.filter(x => x.action === 'automation.named'), namedFor = (e) => named.some(x => x.actor === e.actor && e.detail === `Changed automation: ${x.target}` && Math.abs(new Date(x.at) - new Date(e.at)) < 5000);
  for (const e of ev) {
    if (e.action === 'publish.stage' && e.actor === 'system' && autoStage.some(x => x.target === e.target && Math.abs(new Date(x.at) - new Date(e.at)) < 5000)) continue;
    if (e.action === 'automation.update' && e.detail === 'Changed automation: askBefore' && askNamed.some(x => x.actor === e.actor && Math.abs(new Date(x.at) - new Date(e.at)) < 5000)) continue;
    if (e.action === 'automation.update' && namedFor(e)) continue;
    if (watchOf.has(e) || repeats.has(e)) continue;
    const prev = rows[rows.length - 1];
    /* the engine says why it stopped once per page load: the same line again, with nothing between, is one row (from the first time) */
    if (e.action === 'automation.wait' && prev?.e?.action === 'automation.wait' && prev.e.detail === e.detail) { prev.at = e.at; continue; }
    if (isAnswer(e) && prev?.run && prev.actor === e.actor && new Date(prev.run[prev.run.length - 1].at) - new Date(e.at) <= MERGE_MS) { prev.run.push(e); continue; }
    if (e.action.startsWith('connection.')) {
      const g = groups.get(e.id); if (g && seen.has(g)) continue;   // the group's newest event already made its row
      if (g) seen.add(g);
      rows.push({ conn: e.target, actor: e.actor, at: e.at, text: g ? connectionWords(g) : eventWords(e), link: e.link || '#/settings/connections', e }); continue;
    }
    rows.push(isAnswer(e) ? { run: [e], actor: e.actor, at: e.at, e }
      : { actor: creditOf(doc, e), at: e.at, text: plainZones(refreshPressWords(e) || eventWords(e, doc)), link: activityLink(doc, e), item: isItem(e), e });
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
  const lr = latestRefreshRow(doc);
  if (lr) { const i = out.findIndex(r => String(r.at) < lr.at); out.splice(i < 0 ? out.length : i, 0, lr); }
  return foldRefreshes(doc, out).slice(0, limit);          // newest first, in order, so no step of the journey is skipped
}
/* ---------- R46: refreshes of the Live numbers do not bury his own actions ----------
 * Every "Try a problem", "Put it back" and Refresh now, and every refresh that changed the state, was its own row, and one press
 * often made two (his "Tried a problem: a refresh that fails" and Tubeline's "Refreshing the Live numbers failed: …" a second
 * later): after a few minutes on Live, 36 rows. Nothing saved is changed or dropped; the list only groups them:
 *  - what Tubeline did with the numbers (or the YouTube connection) within FOLLOW_MS after his press on Live, or after he connected
 *    YouTube again, is part of that row ("… Then: refreshing the Live numbers failed: …");
 *  - Tubeline's own refresh rows with nothing of his between them are one row, the newest, saying how many earlier ones it stands
 *    for; his own successful Refresh now presses in a row are one row too, with how many times. */
const FOLLOW_MS = 15000;
const LIVE_PRESS = /^analytics\.(problem|problem_off|refresh|held|refresh_failed)$/;
const isPress = (r) => !r.derived && r.e?.actor === 'owner' && LIVE_PRESS.test(r.e.action || '');
/* his press on Live, or his connecting YouTube again (the numbers then refresh, and a sign-in problem tried on Live ends) */
const leads = (r) => isPress(r) || (!!r.conn && r.conn === 'youtube' && r.actor === 'owner');
const isTubelineRefresh = (r) => r.derived || (r.e && r.e.actor === 'system' && (REFRESH_ACTIONS.includes(r.e.action) || r.e.action === 'analytics.problem_off'));
/* only plain refresh rows are grouped: "the sign-in problem tried on Live is over" keeps its own row */
const isFoldable = (r) => !r.then && (r.derived || (r.e && r.e.actor === 'system' && REFRESH_ACTIONS.includes(r.e.action)));
const isTubelineYoutube = (r) => !!r.conn && r.conn === 'youtube' && r.actor === 'system';
const lowFirst = (w) => { const x = noStop(w); return /^(YouTube|TikTok|ElevenLabs|RICHARD|Live)\b/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1); };
export function foldRefreshes(doc, rows) {
  /* 1. a press takes in what Tubeline did right after it (newer rows come first, so they sit just above it) */
  const out = [];
  for (let i = rows.length - 1; i >= 0; i--) {   // oldest first, so a press is seen before what followed it
    const r = rows[i], p = out[out.length - 1];
    if (p && leads(p) && (isTubelineRefresh(r) || isTubelineYoutube(r)) && Date.parse(r.at) - Date.parse(p.pressAt) <= FOLLOW_MS && Date.parse(r.at) >= Date.parse(p.pressAt)) {
      p.then = [...(p.then || []), lowFirst(r.text)]; continue;
    }
    out.push({ ...r, pressAt: r.at });
  }
  for (const r of out) if (r.then) r.text = `${noStop(r.text)}. Then: ${r.then.join('; then: ')}`;
  /* 2. runs of Tubeline's own refreshes, and runs of his own successful Refresh now presses, are one row each */
  const fin = [];
  for (const r of out.reverse()) {                // back to newest first
    const p = fin[fin.length - 1];
    const sysRun = p && isFoldable(p) && isFoldable(r);
    const ownRun = p && isPress(p) && !p.then && isPress(r) && !r.then && p.e.action === 'analytics.refresh' && r.e.action === 'analytics.refresh' && p.actor === 'owner' && r.actor === 'owner';
    if (sysRun || ownRun) { p.folded = (p.folded || 0) + 1 + (r.folded || 0); continue; }
    fin.push(r);
  }
  /* 3. the newest refresh, when no saved line says it (latestRefreshRow), that came to the same as the row under it: one row, which
   *    says it was tried again (it read as a second failure) */
  if (fin.length > 1 && fin[0].derived && !fin[0].folded) {
    const d = fin[0], u = fin[1], same = lowFirst(d.text) === (u.then ? u.then[u.then.length - 1] : lowFirst(u.text));
    if (same) { u.again = d.at; fin.shift(); }
  }
  for (const r of fin) if (r.again) r.text = `${noStop(r.text)}. Tried again ${relTime(r.again, doc)}, with the same result`;
  for (const r of fin) if (r.folded) r.text = isPress(r)
    ? `${noStop(r.text)}. You pressed Refresh now ${r.folded + 1} times in a row; this is the newest`
    : `${noStop(r.text)}. Also ${r.folded} earlier automatic ${r.folded === 1 ? 'refresh' : 'refreshes'} of the Live numbers, grouped into this row`;
  return fin;
}
const FEED_FIRST = 8;                    // rows shown before "Show … earlier"
const AUDIT_KEEP = 500;                  // store.js keeps the latest 500 events (contracts.js trims old saves to the same)
function feedRow(doc, r, first) {
  const who = { owner: '', richard: 'R', system: 'T', sample: 'D', auto: 'A' }, whoName = { owner: 'You', richard: 'RICHARD', system: 'Tubeline', sample: 'Demo example', auto: 'Tubeline (automation)' };
  const by = whoName[r.actor] || 'Tubeline';
  /* the first earlier row takes focus when the list opens: its link, or the row itself when it has no link */
  return html`<li${raw(first && !r.link ? ' tabindex="-1" data-first-older' : '')}><span class="who ${r.actor === 'richard' ? 'richard' : ''}" aria-hidden="true">${r.actor === 'owner' ? (doc.profile.name || 'You')[0] : who[r.actor] || 'T'}</span>
      <span><span class="sr-only">${by}: </span>${raw(r.link ? html`<a href="${r.link}"${raw(first ? ' data-first-older' : '')}>${plainZones(r.text)}</a>` : esc(plainZones(r.text)))}<span class="t" style="display:block">${by} · <time datetime="${r.at}" data-rel-at="${r.at}" title="${when(r.at, doc)}">${relTime(r.at, doc)}</time></span></span></li>`;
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
  const m = html`<div class="page ov-page">
    <div class="hero">
      <div class="stack" style="gap:var(--sp-6)">${raw(bandHtml(doc, na))}${raw(attentionHtml(doc, na))}${raw(upCompactHtml(doc))}</div>
      <div class="stack side" style="gap:var(--sp-4);align-content:start">${raw(brandsHtml(doc))}${raw(uploadHtml(doc))}${raw(autoHtml(doc))}${raw(weekHtml(doc))}${raw(planHtml(doc))}</div>
    </div>
    ${raw(queueHtml(doc))}
    ${raw(liveHtml(doc))}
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
      /* Wave 6: Your 10 weeks. Only these presses change the plan (store.ACTIONS); each says what it did, Done with Undo. */
      if (e.target.closest('[data-act=ov-plan-start]')) {
        root._focus = 'plan'; const w = ctx.store.ACTIONS.startShortsPlan();
        if (w) { root._focus = ''; ctx.toast(w, { kind: 'warn' }); } else ctx.toast('Your 10 weeks start today: this is week 1.', { kind: 'ok' });
        return;
      }
      const pd = e.target.closest('[data-act=ov-plan-done]');
      if (pd) {
        const id = pd.dataset.id, t = pd.closest('.ov-plan-step')?.querySelector('.ov-plan-t')?.textContent.trim() || 'that step';
        root._focus = 'plan'; const w = ctx.store.ACTIONS.tickShortsPlan(id, true);
        if (w) { root._focus = ''; ctx.toast(w, { kind: 'warn' }); return; }
        ctx.toast(`Ticked: “${t}”. It is ticked on Plan too.`, { kind: 'ok', action: { label: 'Undo', run: () => {
          if (root.isConnected) root._focus = 'plan';
          const u = ctx.store.ACTIONS.tickShortsPlan(id, false); ctx.toast(u || `Not ticked any more: “${t}”.`, { kind: u ? 'warn' : 'info' }); } } });
        return;
      }
      /* R48: the newest experiment can't run: the same two choices as on Live, with the same words; Escape keeps it as it is */
      const xb = e.target.closest('[data-act=ov-xp-next], [data-act=ov-xp-drop]');
      if (xb) { const id = xb.dataset.id, x0 = (ctx.store.get().experiments || []).find(x => x.id === id); if (!x0) return; const xv0 = LE.experimentView(ctx.store.get(), x0);
        if (xb.dataset.act === 'ov-xp-next') dialog({ title: 'Try it on the next Short?', body: html`<p>A new experiment with the same idea is created for your next Short: “${xv0.title}”. It measures ${xv0.measureWords.charAt(0).toLowerCase() + xv0.measureWords.slice(1)}, against the same baseline. You choose which Short under Experiments on Live when you know it.</p><p>This one, on ${xv0.appliesWords}, is marked as dropped: it could not run, so it keeps no result. Nothing on any video changes.</p>`,
          actions: [{ label: 'Keep it as it is' }, { label: 'Try it on the next Short', run: () => { root._focus = 'xp'; const r = LE.tryOnNext(ctx.store, id); if (r.why) { root._focus = ''; ctx.toast(r.why, { kind: 'warn' }); } else ctx.toast('Created for your next Short. The one that could not run is dropped.', { kind: 'ok' }); } }] });
        else dialog({ title: 'Drop this experiment?', body: '<p>It stays in the list on Live as dropped, with no result. Nothing on any video changes.</p>', actions: [{ label: 'Keep it' }, { label: 'Drop it', run: () => { root._focus = 'xp'; const w = ctx.store.ACTIONS.updateExperiment(id, { status: 'dropped' }, 'owner'); if (w) { root._focus = ''; ctx.toast(w, { kind: 'warn' }); } else ctx.toast('Dropped. It stays on Live with no result.', { kind: 'ok' }); } }] });
        return; }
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
    /* R51: a focused heading (tabindex -1, e.g. "Your 10 weeks" after Done) keeps focus by its id when the page repaints */
    if (key) { const all = [...root.querySelectorAll('a[href], button, li[tabindex]')]; (all.find(x => (x.getAttribute('href') || '') === key[0] && (x.dataset.act || '') === key[1] && x.textContent.trim().slice(0, 60) === key[3]) || all.find(x => key[0] && x.getAttribute('href') === key[0]) || all.find(x => key[2] && x.dataset.focus === key[2]) || (a.id ? root.querySelector('#' + CSS.escape(a.id)) : null))?.focus({ preventScroll: true }); }
    if (f === 'saved') root.querySelector('[data-focus-target=saved]')?.focus({ preventScroll: true });
    if (f === 'base-input') document.getElementById('ov-base')?.focus({ preventScroll: true });
    /* after the dialog has closed (it gives focus back to the button it came from, which this paint replaced) */
    /* Wave 6: after Start, Done or Undo the card shows the next step. R51: focus goes to the card's heading, a neutral spot, never to
     * the next step's Done button (pressing Enter twice would tick two steps); Tab from there reaches the next Done, and Undo is on
     * the toast */
    if (f === 'plan') { const b = root.querySelector('#ov-plan-h'); b?.focus({ preventScroll: true }); if (b) { const r = b.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 70) b.scrollIntoView({ block: 'center' }); } }
    if (f === 'xp') setTimeout(() => { const c = root.querySelector('.ov-lv-xp'); (c?.matches('a') ? c : c?.querySelector('button, a'))?.focus({ preventScroll: true }); }, 0);
  }
};
