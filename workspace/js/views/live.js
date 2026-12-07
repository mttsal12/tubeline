/* Live (builder A): the channel snapshot with its source, dates and refresh time, plus honest per-video
 * early numbers. ?metric=<k> highlights a card; ?range= and ?video= are kept in the URL when you click around.
 */
import { html, raw, chip, demoBadge, thumb, when, rel, num, pct } from '../ui.js';
import { ICONS, latestRefresh, decorThumb } from '../shell.js';
import { channelSnap, deltaWords, SOURCE_WORDS } from './overview.js';

const CARDS = [
  { k: 'views', label: 'Views', v: m => m.views, p: m => m.viewsPrev, f: num },
  { k: 'watchHours', label: 'Watch hours', v: m => m.watchHours, p: m => m.watchHoursPrev, f: num },
  { k: 'subscribers', label: 'Subscribers gained', v: m => m.subscribersGained, p: m => m.subscribersPrev, f: num },
  { k: 'ctr', label: 'Click-through rate', v: m => m.ctr, p: m => m.ctrPrev, f: pct, points: true, help: 'Share of thumbnail views that became a view.' },
  { k: 'impressions', label: 'Thumbnail impressions', v: m => m.impressions, p: m => m.impressionsPrev, f: num },
  { k: 'avgViewPct', label: 'Average viewed', v: m => m.avgViewPct, p: m => m.avgViewPctPrev, f: pct, points: true, help: 'How much of a video people watched, on average.' }
];
const shortDate = (ymd) => ymd ? new Date(ymd + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '—';
const qs = (q, patch) => '#/live?' + new URLSearchParams(Object.fromEntries(Object.entries({ ...q, ...patch }).filter(([, v]) => v))).toString();

export default {
  title: 'Live',
  render(el, ctx) {
    const doc = ctx.doc, q = { range: '28d', ...ctx.query }, root = document.createElement('div'); el.append(root);
    const s = channelSnap(doc), r = latestRefresh(doc);
    const vids = doc.analytics.filter(a => a.scope === 'video').map(a => ({ a, v: doc.videos.find(x => x.id === a.videoId) })).filter(x => x.v);
    const head = html`<div class="page-head"><div><div class="eyebrow">Live</div><h1>How the channel is doing</h1>
      <p class="muted">${s ? `${SOURCE_WORDS[s.source]} · last 28 days (${shortDate(s.from)} – ${shortDate(s.to)}) · last successful refresh ${rel(r.at)}` : 'No numbers yet.'}</p></div>
      <div class="row-flex">${raw(s?.source === 'demo' ? demoBadge() : '')}${raw(s ? (r.stale ? chip('Out of date: older than a day', 'warn') : chip('Up to date', 'ok')) : '')}</div></div>`;
    if (!s) { root.innerHTML = html`<div class="page">${raw(head)}<div class="card empty"><span class="em-ic">${raw(ICONS.live)}</span><h2>No channel numbers yet</h2><p>Connect YouTube and Tubeline will fetch your last 28 days, with the source and dates on every number.</p><a class="btn btn-primary" href="#/settings/connections">Connect YouTube</a></div></div>`; return; }
    const m = s.metrics;
    root.innerHTML = html`<div class="page">
      ${raw(head)}
      <div class="row-flex" role="group" aria-label="Date range">
        <a class="btn btn-sm ${q.range === '28d' ? 'btn-primary' : 'btn-ghost'}" href="${qs(q, { range: '28d' })}" aria-current="${q.range === '28d' ? 'true' : 'false'}">Last 28 days</a>
        <span class="small faint">Other date ranges are not available yet.</span></div>
      ${raw(q.range !== '28d' ? html`<p class="note warn">${raw(ICONS.alert)}<span>Only the last 28 days are available right now. Showing those.</span></p>` : '')}
      <section class="sec" aria-labelledby="lv-ch"><h2 id="lv-ch" class="sr-only">Channel totals</h2>
        <div class="grid grid-3">${CARDS.map(c => { const cur = c.v(m), d = deltaWords(cur, c.p(m), c.points), hl = q.metric === c.k;
          return raw(html`<a class="card metric${hl ? ' hl' : ''}" href="${qs(q, { metric: hl ? '' : c.k })}" ${raw(hl ? 'aria-current="true" id="lv-hl"' : '')}>
            <span class="k">${c.label}${raw(hl ? ' <span class="sr-only">(selected)</span>' : '')}</span><span class="v">${c.f(cur)}</span><span class="line" aria-hidden="true"></span>
            <span class="d ${d.cls}">${raw(d.icon)}${cur == null ? 'Not available from this source' : d.text}</span>${raw(c.help ? html`<span class="xs faint">${c.help}</span>` : '')}</a>`); })}</div>
      </section>
      <section class="sec" aria-labelledby="lv-v">
        <div class="sec-h"><div><h2 id="lv-v">Recent videos, early numbers</h2><div class="sub">Each video's first days after release. Videos younger than 7 days are still collecting, so they are not directly comparable.</div></div>${raw(vids.some(x => x.a.source === 'demo') ? demoBadge() : '')}</div>
        ${raw(vids.length ? html`<div class="rows">${vids.map(({ a, v }) => { const full = a.metrics.age === '7d', sel = q.video === v.id;
          return raw(html`<a class="row" href="#/publishing/${v.id}" ${raw(sel ? 'style="background:var(--s2)" aria-current="true"' : '')}>${raw(decorThumb(v.thumb, v.title))}
            <span><span class="row-t">${v.title}</span><span class="row-s" style="display:block">${full ? 'First 7 days' : `First ${String(a.metrics.age || '').replace('d', '')} days, still collecting`} · released ${when(v.publishedAt, doc)}</span>
              <span class="row-s num" style="display:block;color:var(--ink-2)">${num(a.metrics.views)} views · ${pct(a.metrics.ctr)} click-through · ${pct(a.metrics.avgViewPct)} viewed · ${num(a.metrics.subscribersGained)} subscribers</span></span>
            <span class="row-end">${raw(full ? chip('7-day mark reached', 'ok') : chip('Too early to compare', 'warn'))}</span></a>`); })}</div>`
          : html`<div class="card"><p class="muted">No per-video numbers yet. They appear a day after a video goes live.</p></div>`)}
      </section>
      <p class="note">${raw(ICONS.info)}<span><strong>Not available yet:</strong> refreshing on demand, comparing videos at the same age, and RICHARD's suggestions with the numbers behind them. Last successful refresh: ${when(r.at, doc)}.</span></p>
    </div>`;
    if (q.metric) setTimeout(() => document.getElementById('lv-hl')?.scrollIntoView({ block: 'center' }), 60);
  }
};
