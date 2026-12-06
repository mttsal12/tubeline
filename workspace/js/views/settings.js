/* Settings (#/settings, #/settings/connections). Builder B.
 * Edit every setup answer with the same inputs as setup, manage connections, reset the demo, sign out.
 */
import { html, raw, esc, dialog, $ } from '../ui.js';
import { SETUP_FIELDS, MODE } from '../contracts.js';
import { fieldValue, profileDetail } from '../richard.js';
import { fieldInputs, wireField, readField, connectionBlock, wireConnections, USED_IN } from './setup.js';

let editing = '';            // the field being edited inline, kept across store repaints

function render(el, ctx) {
  const { store, params, toast, go } = ctx, d = store.get(), A = store.ACTIONS, p = d.profile, demo = d.mode === MODE.DEMO;
  const missing = new Set(store.missingSetupFields(d).map(f => f.k));
  const rows = SETUP_FIELDS.map(f => {
    const val = fieldValue(p, f.k);
    if (editing === f.k) return `<li class="rs-sum-row rs-editing"><form class="rs-form rs-field" data-field="${f.k}" aria-label="Edit ${esc(f.label)}" novalidate>
        <h3>${esc(f.label)}</h3><p class="rs-small">${esc(f.why)}</p>${fieldInputs(f.k, p)}
        <div class="rs-row"><button class="btn btn-primary rs-sm" type="submit" data-k="save">Save</button><button class="btn btn-ghost rs-sm" type="button" data-cancel data-k="cancel">Cancel</button></div></form></li>`;
    return `<li class="rs-sum-row"><div><h3>${esc(f.label)}</h3><p class="rs-val">${missing.has(f.k) || !val ? '<em>Not answered</em>' : esc(val)}</p><p class="rs-used">Used in: ${USED_IN[f.k].map(esc).join(', ')}</p></div>
      <button type="button" class="btn btn-ghost rs-sm" data-edit="${f.k}" data-k="edit-${f.k}" aria-label="Edit ${esc(f.label)}">Edit</button></li>`;
  }).join('');

  el.innerHTML = html`<section class="page rs-page rs-settings">
    <p class="rs-eyebrow">Settings</p>
    <h1>Your workspace settings</h1>
    <p class="rs-lede">${demo ? 'Demo workspace: everything here stays in this browser.' : 'Private beta: saved to your account.'} <a href="#/privacy">Privacy</a></p>

    <nav class="rs-toc" aria-label="On this page"><a href="#/settings">Your answers</a><a href="#/settings/connections">Connections</a><a href="#/settings/workspace">Workspace</a></nav>

    <h2 id="rs-answers">Your answers</h2>
    <p class="rs-small">${d.setup.done ? 'Setup is finished.' : 'Setup is not finished yet.'} <a href="#/setup">${d.setup.done ? 'See the setup summary' : 'Continue setup'}</a></p>
    <ul class="rs-sum">${raw(rows)}</ul>

    <h2 id="rs-connections" tabindex="-1">Connections</h2>
    ${raw(demo ? '<p class="rs-small">Demo: connecting only pretends. No account is touched and nothing leaves this browser.</p>' : '')}
    <div class="rs-conns">${raw(connectionBlock(d, 'youtube'))}${raw(connectionBlock(d, 'elevenlabs'))}</div>

    <h2 id="rs-workspace" tabindex="-1">Workspace</h2>
    <div class="rs-conns">
      ${raw(demo ? `<div class="rs-conn"><h3>Demo data</h3><p class="rs-small">Start over with the made-up channel. Your answers and changes in this browser are replaced.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-reset data-k="reset">Reset demo data</button><button type="button" class="btn btn-ghost rs-sm" data-leave data-k="leave">Leave the demo</button></div></div>`
        : `<div class="rs-conn"><h3>Account</h3><p class="rs-small" id="rs-acct">Signed in.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-signout data-k="signout">Sign out</button></div></div>`)}
      <div class="rs-conn"><h3>Setup</h3><p class="rs-small">Go through the questions again. Your answers are kept.</p><div class="rs-row"><button type="button" class="btn btn-ghost rs-sm" data-restart data-k="restart">Restart setup</button></div></div>
      <div class="rs-conn"><h3>Privacy</h3><p class="rs-small">What Tubeline keeps, where, and how to delete it.</p><div class="rs-row"><a class="btn btn-ghost rs-sm" href="#/privacy">Read the privacy page</a></div></div>
    </div>
  </section>`;

  const sec = el.firstElementChild;
  const form = $('form[data-field]', sec);
  if (form) {
    wireField(form);
    form.addEventListener('submit', (e) => { e.preventDefault(); const k = form.dataset.field, { patch } = readField(k, form); editing = ''; A.setProfile(patch, 'owner', profileDetail(patch, store.get().profile, 'Changed')); toast('Saved.', { kind: 'ok' }); requestAnimationFrame(() => $(`[data-k="edit-${k}"]`, el)?.focus()); });
  }
  wireConnections(sec, { store, toast });
  if (!demo) import('../auth.js').then(m => m.getAdapter()?.email()).then(e => { const n = $('#rs-acct', sec); if (e && n) n.textContent = 'Signed in as ' + e + '.'; }).catch(() => {});

  sec.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.edit) { editing = b.dataset.edit; render(el, ctx); $('form[data-field] input, form[data-field] select, form[data-field] textarea', el)?.focus(); return; }
    if (b.matches('[data-cancel]')) { const k = editing; editing = ''; render(el, ctx); $(`[data-k="edit-${k}"]`, el)?.focus(); return; }
    if (b.matches('[data-reset]')) {
      dialog({ title: 'Reset the demo data?', body: '<p>This replaces everything in the demo workspace in this browser with fresh made-up data. Your setup answers here are cleared too. It cannot be undone.</p>',
        actions: [{ label: 'Keep my demo' }, { label: 'Reset demo data', primary: true, run: () => { A.resetDemo(); toast('Demo data reset.', { kind: 'ok' }); go('#/setup'); } }] });
      return;
    }
    if (b.matches('[data-leave]')) { (await import('../auth.js')).leaveDemo(); return; }
    if (b.matches('[data-signout]')) { b.disabled = true; b.textContent = 'Signing out…'; await store.flush?.(); (await import('../auth.js')).signOut(); return; }
    if (b.matches('[data-restart]')) {
      dialog({ title: 'Restart setup?', body: '<p>Setup starts again from the first question. Your answers and connections are kept, so you can just press Continue on the ones you like.</p>',
        actions: [{ label: 'Cancel' }, { label: 'Restart setup', primary: true, run: () => { A.setupRestart('owner'); go('#/setup'); } }] });
    }
  });

  if (params[0] === 'connections' || params[0] === 'workspace') {
    const target = $('#rs-' + params[0], sec);
    if (target && !ctx._painted) requestAnimationFrame(() => { target.scrollIntoView({ block: 'start' }); target.focus({ preventScroll: true }); });
  }
}

export default {
  title: 'Settings',
  render(el, ctx) { editing = ''; render(el, ctx); },
  update(el, ctx, why) {
    if (why === 'audit') return;
    const k = el.contains(document.activeElement) ? document.activeElement.dataset?.k || (document.activeElement.dataset?.conn ? 'conn:' + document.activeElement.dataset.conn + ':' + document.activeElement.dataset.p : '') : '';
    const y = scrollY; render(el, { ...ctx, _painted: true }); scrollTo(0, y);
    if (!k) return;
    if (k.startsWith('conn:')) { const [, c, p] = k.split(':'); (el.querySelector(`[data-conn="${c}"][data-p="${p}"]`) || el.querySelector(`[data-provider="${p}"] button`))?.focus(); }
    else el.querySelector(`[data-k="${k}"]`)?.focus();
  }
};
