/* RICHARD: the workspace assistant panel. Builder B.
 * For now it is rule-based: it reads the workspace through the store and offers fixed "product actions".
 * It never edits anything directly. Every change is a proposal card (Before -> After, Confirm / Cancel),
 * and only Confirm calls store.ACTIONS, always with actor 'richard' so the activity log says who did it.
 *
 * mountRichard(el, { store, go, toast }) -> { open(topic), close(), propose(change), toggle() }
 *  - open(topic): topic = undefined | a SETUP_FIELDS key | 'connections' | { title, why, link, linkLabel }
 *  - propose(change): change = { title, why?, rows: [{ label, before, after }], confirmLabel?, run(), audit? }
 *      or a built-in shape: { kind: 'profile', patch, title? } | { kind: 'connection', provider, patch } | { kind: 'setupRestart' }
 *  - also opens on document event 'richard:open' (detail = topic). Escape closes.
 */
import { html, raw, esc, rel } from './ui.js';
import { SETUP_FIELDS, CONN, MODE } from './contracts.js';

const PROVIDER = { youtube: 'YouTube', elevenlabs: 'ElevenLabs' };
const CONN_WORDS = {
  [CONN.OK]: ['Connected', 'ok'], [CONN.SKIPPED]: ['Skipped for now', 'warn'], [CONN.NONE]: ['Not connected', 'idle'],
  [CONN.EXPIRED]: ['Needs reconnecting', 'warn'], [CONN.ERROR]: ['Not working', 'bad'], [CONN.TESTING]: ['Testing…', 'info']
};
export const connWords = (s) => CONN_WORDS[s] || ['Unknown', 'idle'];
const FIELD = Object.fromEntries(SETUP_FIELDS.map((f, i) => [f.k, { ...f, i }]));

/** Human value of one setup answer, for Before -> After rows and summaries. */
export function fieldValue(p, k) {
  switch (k) {
    case 'name': return p.name;
    case 'niche': return [p.niche, p.subtopics.length ? '(' + p.subtopics.join(', ') + ')' : ''].filter(Boolean).join(' ');
    case 'audience': {   // "English · Curious adults", without repeating the language if the audience already says it
      const lang = p.language || '', aud = (p.audience || '').replace(new RegExp('[,;]?\\s*' + lang.replace(/[^\w ]/g, '') + '\\s*$', 'i'), '').trim();
      return [lang, aud].filter(Boolean).join(' · ');
    }
    case 'format': return ({ long: 'Long videos', short: 'Shorts', both: 'Long videos and Shorts' })[p.format] + ', about ' + p.lengthMin + ' min';
    case 'voice': return p.tone;
    case 'goals': return [p.goal, p.cadencePerWeek ? p.cadencePerWeek + ' a week' : ''].filter(Boolean).join(', ');
    case 'budget': return `$${p.budgetPerVideo} a video, $${p.budgetPerMonth} a month (US dollars)`;
    case 'timezone': return p.timezone;
    case 'boundaries': return p.boundaries.join('; ');
    case 'availability': return p.availability;
  }
  return '';
}

/** Plain-words activity line for a changed answer: 'Set your niche to "…"'. */
export function profileDetail(patch, p, verb = 'Set') {
  const after = { ...p, ...patch };
  const keys = SETUP_FIELDS.filter(f => fieldValue(p, f.k) !== fieldValue(after, f.k) || f.k === keyFor(Object.keys(patch)[0])).map(f => f.k);
  const k = keys[0]; if (!k) return '';
  const v = fieldValue(after, k);
  return `${verb} ${FIELD[k].label.toLowerCase()} to ${v ? '"' + v.slice(0, 200) + '"' : 'nothing'}`;
}
function keyFor(prop) { return ({ name: 'name', niche: 'niche', subtopics: 'niche', language: 'audience', audience: 'audience', format: 'format', lengthMin: 'format', tone: 'voice', goal: 'goals', cadencePerWeek: 'goals', budgetPerVideo: 'budget', budgetPerMonth: 'budget', timezone: 'timezone', boundaries: 'boundaries', availability: 'availability' })[prop]; }

function parseHash() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const [id, ...params] = (path || '').split('/').filter(Boolean);
  return { id: id || 'overview', params, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

export function mountRichard(el, { store, go, toast }) {
  let isOpen = false, topic = null, pending = null, lastFocus = null, uid = 0;

  el.classList.add('rs-panel');
  el.setAttribute('role', 'complementary');
  el.hidden = true;

  /* Floating launcher, used only while the shell has no RICHARD button of its own ([data-richard]). */
  const launcher = document.createElement('button');
  launcher.type = 'button'; launcher.className = 'rs-launch'; launcher.setAttribute('aria-expanded', 'false'); launcher.setAttribute('aria-controls', el.id || 'richard');
  launcher.innerHTML = '<span class="rs-av" aria-hidden="true">R</span><span>Ask RICHARD</span>';
  launcher.addEventListener('click', () => api.toggle());
  document.body.append(launcher);
  const syncLauncher = () => {
    launcher.hidden = isOpen || !!document.querySelector('[data-richard]:not(.rs-launch), [data-act="richard"]') || /^#\/setup/.test(location.hash) && innerWidth < 760;
    document.querySelectorAll('[data-richard], [data-act="richard"]').forEach(b => b.setAttribute('aria-expanded', String(isOpen)));
  };

  /* ---------- rules: what RICHARD says on each screen ---------- */
  function contextCards(doc, r) {
    const cards = [], missing = store.missingSetupFields(doc), health = store.connectionHealth(doc);
    const yt = doc.connections.youtube, el11 = doc.connections.elevenlabs;
    const resume = () => {
      if (doc.setup.done) return null;
      const f = SETUP_FIELDS[Math.max(0, doc.setup.step - 1)];
      return { title: doc.setup.step > 0 ? `Setup stopped at "${stepName(doc.setup.step)}"` : 'Setup has not started',
        why: 'Your answers decide what Research ranks, what Studio makes by default and what the Overview puts first.',
        link: '#/setup', linkLabel: doc.setup.step > 0 ? 'Pick up where you stopped' : 'Start setup', f };
    };

    if (topic && typeof topic === 'object') cards.push({ title: topic.title, why: topic.why, link: topic.link, linkLabel: topic.linkLabel || 'Open it' });
    else if (topic && FIELD[topic]) { const f = FIELD[topic]; cards.push({ title: `Why "${f.label}" matters`, why: f.why, link: '#/setup/' + f.k, linkLabel: 'Answer or change it' }); }
    else if (topic === 'connections') cards.push(...connCards(health));

    switch (r.id) {
      case 'setup': {
        const k = r.params[0], step = FIELD[k] ? FIELD[k].i + 1 : doc.setup.step;
        if (step >= 1 && step <= SETUP_FIELDS.length) { const f = SETUP_FIELDS[step - 1]; cards.push({ title: `This question: ${f.label}`, why: f.why + ' You can skip it and come back; it stays editable in Settings.' }); }
        else if (step === SETUP_FIELDS.length + 1) cards.push({ title: 'Connecting YouTube', why: 'Tubeline reads your channel\'s numbers to rank ideas and report results, and uploads only videos you approve. Google shows its own screen listing exactly that. You can skip and still work on drafts.' });
        else if (step === SETUP_FIELDS.length + 2) cards.push({ title: 'Connecting ElevenLabs', why: 'ElevenLabs reads your scripts aloud. Your key stays on the server, never in this browser. Skip it and Studio still writes scripts; narration waits until you connect.' });
        else if (step > SETUP_FIELDS.length + 2) cards.push({ title: 'Last step: check and finish', why: 'The summary shows where each answer is used. Edit anything before you finish; you can also change it later in Settings.' });
        else cards.push({ title: 'Welcome', why: 'Setup asks one question at a time. It saves after every step, so you can stop and come back.' });
        break;
      }
      case 'studio': {
        const failed = [];
        for (const v of doc.videos) for (const vr of v.variants) for (const [s, st] of Object.entries(vr.stages)) if (st.status === 'failed') failed.push({ v, vr, s, st });
        const narr = failed.find(x => x.s === 'narration');
        if (narr && el11.status !== CONN.OK) cards.push({ title: `Take ${narr.vr.label} of "${narr.v.title}" is stuck at narration`, why: 'ElevenLabs is not connected, so there is no voice to read the script. Connect it, then retry just that step: the other steps are kept.', link: '#/settings/connections', linkLabel: 'Connect ElevenLabs', kind: 'warn', link2: '#/studio/' + narr.v.id, link2Label: 'Open the video' });
        else if (failed.length) cards.push({ title: `${failed.length} step${failed.length > 1 ? 's' : ''} failed`, why: `First: take ${failed[0].vr.label} of "${failed[0].v.title}" at ${failed[0].s}. ${failed[0].st.error || ''}`, link: '#/studio/' + failed[0].v.id, linkLabel: 'Open the video', kind: 'warn' });
        const p = doc.profile; cards.push({ title: 'Studio uses your setup', why: `New takes default to ${fieldValue(p, 'format')}${p.tone ? ', in a ' + p.tone + ' tone' : ''}, and stop before going past $${p.budgetPerVideo} a video.`, link: '#/setup/format', linkLabel: 'Change format' });
        break;
      }
      case 'research':
        if (!doc.profile.niche) cards.push({ title: 'Research needs your niche', why: 'Without a niche there is nothing to rank. Missing field: "Niche and subtopics".', link: '#/setup/niche', linkLabel: 'Add your niche', kind: 'warn' });
        else cards.push({ title: 'Research is filtered by your niche', why: `Ranking channels about "${doc.profile.niche}"${doc.profile.subtopics.length ? ' with ' + doc.profile.subtopics.join(', ') : ''}, for ${doc.profile.audience || 'your audience'}.`, link: '#/setup/niche', linkLabel: 'Change niche' });
        break;
      case 'publishing':
        if (yt.status !== CONN.OK) cards.push({ title: 'YouTube is not connected', why: 'You can stage uploads, but nothing can go to YouTube until you connect and confirm the right channel.', link: '#/settings/connections', linkLabel: 'Connect YouTube', kind: 'warn' });
        else cards.push({ title: `Uploads go to ${yt.account}`, why: 'Before any upload Tubeline checks it is still the same channel you confirmed in setup.' });
        break;
      case 'settings':
        if (r.params[0] === 'connections' && topic !== 'connections') cards.push(...connCards(health));
        break;
    }

    const res = resume(); if (res && r.id !== 'setup') cards.push({ ...res, kind: 'info' });
    if (missing.length && r.id !== 'setup') {
      const f = missing[0];
      cards.push({ title: `Missing: ${f.label}`, why: f.why + (missing.length > 1 ? ` (${missing.length - 1} more after this.)` : ''), link: '#/setup/' + f.k, linkLabel: `Fill in ${f.label.toLowerCase()}` });
    }
    if (!cards.length || (r.id === 'overview' && !topic)) {
      const bad = health.filter(h => !h.ok);
      if (bad.length && !cards.some(c => /connect/i.test(c.title))) cards.push(...connCards(bad));
      if (!cards.length) cards.push({ title: 'All set', why: 'Setup is complete and your connections are working. Ask again on any screen for what matters there.' });
    }
    return cards;
  }

  function connCards(list) {
    return list.map(h => {
      const [w, kind] = connWords(h.status), name = PROVIDER[h.provider];
      const why = h.ok ? `Connected${h.account ? ' to ' + h.account : ''}. Last working ${rel(h.lastOkAt)}.`
        : h.provider === 'youtube' ? 'Without it Tubeline cannot read your numbers or upload. Drafts still work.'
        : 'Without it narration cannot run. Scripts and drafts still work.';
      return { title: `${name}: ${w}`, why, link: '#/settings/connections', linkLabel: h.ok ? 'Test or manage' : 'Connect ' + name, kind: h.ok ? 'ok' : kind };
    });
  }

  /* Proposals RICHARD can offer on its own (rules). Each one is only a suggestion until Confirm. */
  function offers(doc) {
    const p = doc.profile, out = [];
    const monthNeed = Math.round(p.budgetPerVideo * p.cadencePerWeek * 4.35);
    if (p.budgetPerVideo && p.cadencePerWeek && monthNeed > p.budgetPerMonth)
      out.push({ label: `Raise the monthly limit to $${monthNeed} to fit ${p.cadencePerWeek} videos a week`, change: { kind: 'profile', title: 'Make the monthly budget fit your upload goal', why: `${p.cadencePerWeek} a week at up to $${p.budgetPerVideo} each needs about $${monthNeed} a month. Otherwise Studio stops part-way through the month.`, patch: { budgetPerMonth: monthNeed } } });
    let browserTz = ''; try { browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
    if (browserTz && p.timezone && browserTz !== p.timezone)
      out.push({ label: `Use this device's time zone (${browserTz})`, change: { kind: 'profile', title: 'Switch your time zone', why: 'Schedules and posting windows are shown in this time zone.', patch: { timezone: browserTz } } });
    if (doc.connections.elevenlabs.status === CONN.NONE)
      out.push({ label: 'Mark ElevenLabs as skipped for now', change: { kind: 'connection', provider: 'elevenlabs', patch: { status: CONN.SKIPPED } } });
    if (doc.connections.youtube.status === CONN.NONE)
      out.push({ label: 'Mark YouTube as skipped for now', change: { kind: 'connection', provider: 'youtube', patch: { status: CONN.SKIPPED } } });
    if (doc.setup.step > 0 || doc.setup.done)
      out.push({ label: 'Restart setup from the first question', change: { kind: 'setupRestart' } });
    return out;
  }

  /** Turn any change into the full proposal shape with Before -> After rows and a run(). */
  function normalise(c) {
    const doc = store.get();
    if (c.kind === 'profile') {
      const before = doc.profile, after = { ...before, ...c.patch };
      const keys = SETUP_FIELDS.filter(f => fieldValue(before, f.k) !== fieldValue(after, f.k)).map(f => f.k);
      return { title: c.title || 'Change your setup answer', why: c.why || '',
        rows: keys.map(k => ({ label: FIELD[k].label, before: fieldValue(before, k) || '(empty)', after: fieldValue(after, k) || '(empty)' })),
        run: () => store.ACTIONS.setProfile(c.patch, 'richard', profileDetail(c.patch, before, 'RICHARD set')) };
    }
    if (c.kind === 'connection') {
      const cur = doc.connections[c.provider];
      return { title: c.title || `${PROVIDER[c.provider]}: ${connWords(c.patch.status)[0].toLowerCase()}`,
        why: c.why || (c.patch.status === CONN.SKIPPED ? 'Skipping keeps setup moving. Anything that needs it will say so and link here.' : ''),
        rows: [{ label: PROVIDER[c.provider], before: connWords(cur.status)[0], after: connWords(c.patch.status)[0] }],
        run: () => store.ACTIONS.setConnection(c.provider, c.patch, 'richard') };
    }
    if (c.kind === 'setupRestart') {
      return { title: 'Restart setup', why: 'Your answers are kept; setup just starts again from the first question so you can review each one.',
        rows: [{ label: 'Setup', before: doc.setup.done ? 'Finished' : `At "${stepName(doc.setup.step)}"`, after: 'At the welcome step' }],
        run: () => { store.ACTIONS.setupRestart('richard'); go('#/setup'); } };
    }
    return { ...c, run: () => { c.run?.(); if (c.audit) store.ACTIONS.logAudit('richard', c.audit.action || 'richard.change', c.audit.target || '', c.audit.detail || c.title || '', c.audit.link || ''); } };
  }

  /* ---------- painting ---------- */
  function card(c) {
    const kind = c.kind || 'idle';
    return html`<li class="rs-card rs-k-${kind}">
      <h3>${c.title}</h3>
      ${raw(c.why ? `<p>${esc(c.why)}</p>` : '')}
      ${raw(c.link || c.link2 ? `<p class="rs-links">${c.link ? `<a class="btn btn-ghost rs-sm" href="${esc(c.link)}" data-go>${esc(c.linkLabel || 'Open')}</a>` : ''}${c.link2 ? `<a class="rs-textlink" href="${esc(c.link2)}" data-go>${esc(c.link2Label || 'Open')}</a>` : ''}</p>` : '')}
    </li>`;
  }
  function proposalHtml(p) {
    return html`<section class="rs-proposal" aria-labelledby="rs-prop-h" role="group">
      <p class="rs-eyebrow">RICHARD suggests a change</p>
      <h3 id="rs-prop-h">${p.title}</h3>
      ${raw(p.why ? `<p>${esc(p.why)}</p>` : '')}
      <dl class="rs-diff">${raw(p.rows.map(r => `<div><dt>${esc(r.label)}</dt><dd><span class="rs-before"><span class="rs-vh">Before: </span>${esc(r.before)}</span><span class="rs-arrow" aria-hidden="true">→</span><span class="rs-after"><span class="rs-vh">After: </span>${esc(r.after)}</span></dd></div>`).join(''))}</dl>
      <p class="rs-small">Nothing changes until you confirm. It will be logged as made by RICHARD.</p>
      <div class="rs-row"><button type="button" class="btn btn-primary" data-confirm>${p.confirmLabel || 'Confirm change'}</button><button type="button" class="btn btn-ghost" data-cancel>Cancel</button></div>
    </section>`;
  }

  function paint() {
    if (!isOpen) return;
    const doc = store.get(); if (!doc) return;
    const r = parseHash(), cards = contextCards(doc, r), offer = pending ? [] : offers(doc);
    const keep = el.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    el.innerHTML = html`<div class="rs-head">
        <span class="rs-av" aria-hidden="true">R</span>
        <div><h2 id="rs-title" tabindex="-1">RICHARD</h2><p class="rs-mode">${doc.mode === MODE.DEMO ? 'Demo workspace' : 'Your workspace'}</p></div>
        <button type="button" class="rs-x" data-close data-k="close" aria-label="Close RICHARD (Escape)">×</button>
      </div>
      <p class="rs-setupmode" role="note">RICHARD is in setup mode: it follows set rules, it does not use AI yet.</p>
      <div class="rs-body">
        ${raw(pending ? proposalHtml(pending) : '')}
        <h3 class="rs-sub">On this screen</h3>
        <ul class="rs-cards">${raw(cards.map(card).join(''))}</ul>
        ${raw(offer.length ? `<h3 class="rs-sub">I can do this for you</h3><ul class="rs-offers">${offer.map((o, i) => `<li><button type="button" class="rs-offer" data-offer="${i}" data-k="offer${i}">${esc(o.label)}<span aria-hidden="true">›</span></button></li>`).join('')}</ul>` : '')}
      </div>`;
    el.setAttribute('aria-labelledby', 'rs-title');
    el._offers = offer;
    if (keep) el.querySelector(`[data-k="${keep}"]`)?.focus();
  }

  el.addEventListener('click', (e) => {
    const t = e.target.closest('button, a'); if (!t) return;
    if (t.matches('[data-close]')) return api.close();
    if (t.matches('[data-go]')) {
      e.preventDefault(); let h = t.getAttribute('href');
      if (/^#\/setup\/\w/.test(h) && !/^#\/setup/.test(location.hash)) h += '?from=' + encodeURIComponent(location.hash || '#/overview');   // come back here after answering
      if (innerWidth < 760) api.close(); go(h); return;
    }
    if (t.matches('[data-offer]')) { api.propose(el._offers[Number(t.dataset.offer)].change); return; }
    if (t.matches('[data-confirm]') && pending) {
      const p = pending; pending = null;
      try { p.run(); toast('Done. ' + p.title + '.', { kind: 'ok' }); } catch (err) { console.error(err); toast('That change did not go through. Nothing was saved.', { kind: 'bad' }); }
      paint(); el.querySelector('#rs-title')?.focus(); return;
    }
    if (t.matches('[data-cancel]')) { pending = null; toast('Cancelled. Nothing changed.'); paint(); el.querySelector('#rs-title')?.focus(); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen || document.querySelector('dialog[open]')) return;
    if (pending && el.contains(document.activeElement)) { pending = null; paint(); el.querySelector('#rs-title')?.focus(); return; }
    e.preventDefault(); api.close();
  });
  document.addEventListener('richard:open', (e) => api.open(e.detail));
  addEventListener('hashchange', () => { topic = null; paint(); setTimeout(syncLauncher, 60); });
  addEventListener('resize', syncLauncher);
  store.subscribe((d, why) => { if (why !== 'status') paint(); setTimeout(syncLauncher, 60); });

  const api = {
    open(t) {
      if (!isOpen) lastFocus = document.activeElement;
      topic = t ?? null; isOpen = true; el.hidden = false; document.documentElement.classList.add('rs-open');
      paint(); syncLauncher();
      requestAnimationFrame(() => el.querySelector(pending ? '[data-confirm]' : '#rs-title')?.focus());
    },
    close() {
      if (!isOpen) return;
      isOpen = false; pending = null; el.hidden = true; document.documentElement.classList.remove('rs-open'); syncLauncher();
      const back = lastFocus && document.contains(lastFocus) ? lastFocus : (document.querySelector('[data-richard], [data-act="richard"]') || launcher);
      back?.focus?.();
    },
    toggle(t) { isOpen ? api.close() : api.open(t); },
    /** Show a change for the owner to confirm. Returns nothing; only Confirm applies it. */
    propose(change) {
      const p = normalise(change); p.id = ++uid;
      if (!p.rows?.length) { toast('Nothing to change: it already matches.'); return; }
      pending = p; if (!isOpen) api.open(); else { paint(); el.querySelector('[data-confirm]')?.focus(); }
    }
  };
  syncLauncher();
  /* the shell paints after RICHARD mounts: re-check once it is there, and on every route change */
  requestAnimationFrame(() => requestAnimationFrame(syncLauncher));
  addEventListener('hashchange', () => requestAnimationFrame(syncLauncher));
  let mo = 0; const shellEl = document.getElementById('shell');
  if (shellEl) new MutationObserver(() => { clearTimeout(mo); mo = setTimeout(syncLauncher, 50); }).observe(shellEl, { childList: true, subtree: true });
  return api;
}

function stepName(step) {
  if (step <= 0) return 'Welcome';
  if (step <= SETUP_FIELDS.length) return SETUP_FIELDS[step - 1].label;
  return ['Connect YouTube', 'Connect ElevenLabs', 'Summary'][step - SETUP_FIELDS.length - 1] || 'Summary';
}
export { stepName };
