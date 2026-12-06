/* Research (builder A): a finished empty state. Explains what Research will do once switched on, shows the setup
 * answers it will use, and sends the owner to RICHARD if the niche is missing. Saved ideas are listed if any exist.
 */
import { html, raw, chip, demoBadge, esc } from '../ui.js';
import { ICONS } from '../shell.js';

export default {
  title: 'Research',
  render(el, ctx) {
    const doc = ctx.doc, p = doc.profile, root = document.createElement('div'); el.append(root);
    const hasNiche = !!p.niche;
    const uses = [
      ['Niche', p.niche, 'Decides which channels are ranked.'],
      ['Subtopics', p.subtopics.join(', '), 'Narrows the search and groups ideas.'],
      ['Audience', p.audience, 'Judges whether a channel speaks to your viewers.'],
      ['Format', p.format === 'both' ? 'Long videos and Shorts' : p.format === 'short' ? 'Shorts' : 'Long videos', 'Compares like with like.']
    ];
    const ideas = doc.ideas.filter(i => i.status !== 'dismissed');
    root.innerHTML = html`<div class="page">
      <div class="page-head"><div><div class="eyebrow">Research</div><h1>Find what works in your niche</h1><p class="muted">Ranked channels, the evidence behind them, and original ideas made for your channel.</p></div></div>
      <div class="hero" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)">
        <section class="card empty" style="justify-items:start;text-align:left;padding:var(--sp-8)" aria-labelledby="rs-h">
          <span class="em-ic">${raw(ICONS.research)}</span>
          <h2 id="rs-h">Channel research is not switched on yet</h2>
          <p>${hasNiche ? `When it is, Tubeline will rank up to 20 channels in “${p.niche}” and show you exactly why each one ranks where it does.` : 'Research needs your niche first. RICHARD asks for it during setup; it takes about a minute.'}</p>
          <ul class="assume" style="text-align:left">
            <li>Up to 20 ranked channels, scored on how well they fit your niche and how their recent videos performed.</li>
            <li>The ranking method, date window and refresh time on screen, with public numbers labelled as public.</li>
            <li>Fewer channels when the evidence is thin, instead of padding the list.</li>
            <li>A <strong>Generate 5 new ideas</strong> button: five original ideas, each with a hook, payoff, audience and why it fits.</li>
          </ul>
          ${raw(hasNiche ? '' : html`<a class="btn btn-primary" href="#/setup">Add your niche with RICHARD</a>`)}
        </section>
        <section class="card stack" aria-labelledby="rs-uses" style="align-content:start">
          <div class="sec-h"><h2 id="rs-uses" style="font-size:var(--fs-lg)">Answers Research will use</h2><a class="small" href="${hasNiche ? '#/settings' : '#/setup'}">${hasNiche ? 'Edit' : 'Add'}</a></div>
          <dl class="kv" style="grid-template-columns:1fr;gap:var(--sp-3)">${uses.map(([k, v, why]) => raw(html`<div><dt>${k}</dt><dd>${raw(v ? esc(v) : chip('Missing', 'warn'))}<span class="xs faint" style="display:block;font-weight:400">${why}</span></dd></div>`))}</dl>
        </section>
      </div>
      ${raw(ideas.length ? html`<section class="sec" aria-labelledby="rs-ideas"><div class="sec-h"><div><h2 id="rs-ideas">Saved ideas</h2><div class="sub">${ideas.length} kept from earlier</div></div>${raw(ideas.some(i => i.demo) ? demoBadge() : '')}</div>
        <div class="grid grid-2">${ideas.map(i => raw(html`<article class="card stack"><div class="row-flex">${raw(chip(i.format === 'short' ? 'Short' : 'Long video', 'idle'))}${raw(chip(i.status === 'draft' ? 'In drafts' : i.status === 'producing' ? 'In production' : 'New', i.status === 'new' ? 'info' : 'ok'))}</div>
          <h3>${i.title}</h3>${raw(i.hook ? html`<p class="small"><strong>Hook:</strong> ${i.hook}</p>` : '')}${raw(i.payoff ? html`<p class="small muted"><strong style="color:var(--ink)">Viewer gets:</strong> ${i.payoff}</p>` : '')}${raw(i.why ? html`<p class="small muted"><strong style="color:var(--ink)">Why it fits:</strong> ${i.why}</p>` : '')}</article>`))}</div></section>` : '')}
    </div>`;
  }
};
