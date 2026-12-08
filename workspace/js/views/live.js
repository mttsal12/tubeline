/* Live (builder A): the channel snapshot with its source, platform, dates and refresh time, plus honest per-video
 * early numbers for short videos. ?metric=<k> highlights a card; ?range= and ?video= are kept in the URL when you click around.
 * A later part of the build adds equal-age comparisons and TikTok numbers; until then it shows only what the demo holds.
 */
import { html, raw, chip, demoBadge, thumb, when, num, pct } from '../ui.js';
import { ICONS, latestRefresh, videoCover, videoFormat, relTime, outTitle, titleOwnHtml, afterSeeds, inSentence, numbersHold, holdParts } from '../shell.js';
import { channelSnap, deltaWords, SOURCE_WORDS, SNAP_PLATFORM } from './overview.js';

/* Short-video numbers only. No click-through rate or thumbnail impressions: Shorts are mostly swiped to in a feed. */
const CARDS = [
  { k: 'views', label: 'Views', v: m => m.views, p: m => m.viewsPrev, f: num },
  { k: 'avgViewPct', label: 'Average viewed', v: m => m.avgViewPct, p: m => m.avgViewPctPrev, f: pct, points: true, help: 'How much of each video people watched, on average.' },
  { k: 'subscribers', label: 'Subscribers gained', v: m => m.subscribersGained, p: m => m.subscribersPrev, f: num },
  { k: 'watchHours', label: 'Watch hours', v: m => m.watchHours, p: m => m.watchHoursPrev, f: num }
];
const shortDate = (ymd) => ymd ? new Date(ymd + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '—';
const qs = (q, patch) => '#/live?' + new URLSearchParams(Object.fromEntries(Object.entries({ ...q, ...patch }).filter(([, v]) => v))).toString();

export default {
  title: 'Live',
  render(el, ctx) {
    const doc = ctx.doc, q = { range: '28d', ...ctx.query }, root = document.createElement('div'); el.append(root);
    const s = channelSnap(doc), r = latestRefresh(doc);
    const vids = doc.analytics.filter(a => a.scope === 'video').map(a => ({ a, v: doc.videos.find(x => x.id === a.videoId) })).filter(x => x.v);
    const tk = (doc.profile.platforms || []).includes('tiktok'), h = s ? numbersHold(doc, s) : null;
    /* R20: "Up to date" only while the connection the numbers come from works. Disconnected (or expired, or a problem), they
     * cannot refresh, and the page says so and when they are from, as the top bar and Overview do. */
    const state = !s ? '' : h ? chip(`Not refreshing: ${inSentence(h.words)}`, 'warn') : r.stale ? chip('Out of date: older than a day', 'warn') : chip('Up to date', 'ok');
    const head = html`<div class="page-head"><div><div class="eyebrow">Live</div><h1>How your short videos are doing</h1>
      <p class="muted">${s ? `${SNAP_PLATFORM[s.platform] || 'YouTube Shorts only'} · ${SOURCE_WORDS[s.source]} · last 28 days (${shortDate(s.from)} – ${shortDate(s.to)}) · last successful refresh ${relTime(r.at, doc)}${h?.before ? `, before ${h.name} ${h.gone}` : ''}` : 'No numbers yet.'}</p></div>
      <div class="row-flex">${raw(s?.source === 'demo' ? demoBadge() : '')}${raw(state)}</div></div>`;
    if (!s) { root.innerHTML = html`<div class="page">${raw(head)}<div class="card empty"><span class="em-ic">${raw(ICONS.live)}</span><h2>No numbers yet</h2><p>Connect YouTube or TikTok and Tubeline will show your last 28 days, with the source and dates on every number.</p><a class="btn btn-primary" href="#/settings/connections">Open connections</a></div></div>`; return; }
    const m = s.metrics;
    root.innerHTML = html`<div class="page">
      ${raw(head)}
      <div class="row-flex" role="group" aria-label="Date range">
        <a class="btn btn-sm ${q.range === '28d' ? 'btn-primary' : 'btn-ghost'}" href="${qs(q, { range: '28d' })}" aria-current="${q.range === '28d' ? 'true' : 'false'}">Last 28 days</a>
        <span class="small faint">Other date ranges are not available yet.</span></div>
      ${raw(h ? html`<p class="note warn">${raw(ICONS.alert)}<span><strong>${holdParts(doc, h, s)[0]}</strong> ${holdParts(doc, h, s)[1]} <a href="#/settings/connections">Connect ${h.name}</a></span></p>` : '')}
      ${raw(q.range !== '28d' ? html`<p class="note warn">${raw(ICONS.alert)}<span>Only the last 28 days are available right now. Showing those.</span></p>` : '')}
      ${raw(tk && s.platform === 'youtube' ? html`<p class="note">${raw(ICONS.info)}<span><strong>TikTok:</strong> no numbers ${s.source === 'demo' ? 'in the demo. Nothing here is made up for TikTok' : 'yet'}. The numbers below are YouTube Shorts only.</span></p>` : '')}
      <section class="sec" aria-labelledby="lv-ch"><h2 id="lv-ch" class="sr-only">Channel totals</h2>
        <div class="grid grid-4">${CARDS.map(c => { const cur = c.v(m), d = deltaWords(cur, c.p(m), c.points), hl = q.metric === c.k;
          return raw(html`<a class="card metric${hl ? ' hl' : ''}" href="${qs(q, { metric: hl ? '' : c.k })}" ${raw(hl ? 'aria-current="true" id="lv-hl"' : '')}>
            <span class="k">${c.label}${raw(hl ? ' <span class="sr-only">(selected)</span>' : '')}</span><span class="v">${c.f(cur)}</span><span class="line" aria-hidden="true"></span>
            <span class="d ${d.cls}">${raw(d.icon)}${cur == null ? 'Not available from this source' : d.text}</span>${raw(c.help ? html`<span class="xs faint">${c.help}</span>` : '')}</a>`); })}</div>
      </section>
      <section class="sec" aria-labelledby="lv-v">
        <div class="sec-h"><div><h2 id="lv-v">Recent videos, early numbers</h2><div class="sub">Each video's first days after release, YouTube Shorts only. Videos younger than 7 days are still collecting, so they are not directly comparable.</div></div>${raw(vids.some(x => x.a.source === 'demo') ? demoBadge() : '')}</div>
        ${raw(vids.length ? html`<div class="rows">${vids.map(({ a, v }) => { const full = a.metrics.age === '7d', sel = q.video === v.id;
          /* R18: how old the video is comes from ONE rule (shell.js relTime, calendar days in the owner's time zone), the same
           * words Publishing uses ("Went live … (5 days ago)"). The numbers' own window is given as dates, never as a second age. */
          const span = full ? `numbers for its first 7 days${a.to ? ` (to ${shortDate(a.to)})` : ''}` : `numbers ${a.to ? `up to ${shortDate(a.to)}` : 'so far'}, ${h ? `not refreshing while ${inSentence(h.words)}` : 'still collecting'}`;
          return raw(html`<a class="row" href="#/publishing/${v.id}" ${raw(sel ? 'style="background:var(--s2)" aria-current="true"' : '')}>${raw(videoCover(v))}
            <span><span class="row-t">${outTitle(v)}</span>${raw(titleOwnHtml(v, 'row-s', doc))}<span class="row-s" style="display:block">${videoFormat(v, doc)} · went live ${when(v.publishedAt, doc)} (${relTime(v.publishedAt, doc)}) · ${span}</span>
              <span class="row-s num" style="display:block;color:var(--ink-2)">${num(a.metrics.views)} views · ${pct(a.metrics.avgViewPct)} viewed on average · ${num(a.metrics.subscribersGained)} subscribers gained</span></span>
            <span class="row-end">${raw(full ? chip('7-day mark reached', 'ok') : chip('Too early to compare', 'warn'))}</span></a>`); })}</div>`
          : html`<div class="card"><p class="muted">No per-video numbers yet. They appear a day after a video goes live.</p></div>`)}
      </section>
      <p class="note">${raw(ICONS.info)}<span><strong>Not built yet:</strong> TikTok numbers, refreshing on demand, comparing videos at the same age (first hour, first day, first week), and RICHARD's suggestions with the numbers behind them. Last successful refresh: ${when(r.at, doc)}.</span></p>
    </div>`;
    if (q.metric) setTimeout(() => document.getElementById('lv-hl')?.scrollIntoView({ block: 'center' }), 60);
    /* R27: drawn before the example project's script loaded: draw again once it is in, so a title the owner wrote is marked */
    const self = this; afterSeeds(doc, () => { if (!root.isConnected) return; const y = scrollY; root.remove(); self.render(el, { ...ctx, doc: ctx.store.get() }); scrollTo(0, y); });
  }
};
