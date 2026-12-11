/* Tubeline workspace: the entry gate. Builder B.
 * gate() -> Promise<{ mode, liveAdapter }>
 *  - No live config (workspace/config.js missing): entry screen with the demo as the one primary action.
 *  - Live config present: Supabase email sign-in (invite only, one-time link), demo kept as a labelled second path.
 * Privacy (#/privacy) renders inside the gate so it can be read before signing in.
 * Words on screen are plain English: no "OAuth", "token", "RLS".
 */
import { html, raw, esc } from './ui.js';
/* R71: the entry page describes the product in the same words as every other page (contracts ALL_PLACES), and the demo as what it
 * holds: the two example brands and the made-up channel (fixtures, the demo's own data) */
import { ALL_PLACES } from './contracts.js';
import { DEMO_CHANNEL } from './fixtures.js';
const DEMO_HOLDS = `Demo: two example brands, Untold Games and Home Fit Basics, and a made-up channel, "${DEMO_CHANNEL.title}". Every name and number is made up. Nothing leaves this browser.`;
import { privacyHtml } from './views/privacy.js';
import { createLiveAdapter } from './live.js';

const SUPABASE_ESM = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
const ENTRY_KEY = 'tl-ws-entry';                 // remembers "demo" in this browser until Leave the demo / sign out
/* Kept in localStorage (and sessionStorage, for tabs opened before this change), so a reload, a restored tab or a new
 * tab on any route, #/privacy included, goes straight back into the demo instead of the signed-out entry screen. */
function remembered() { try { return localStorage.getItem(ENTRY_KEY) || sessionStorage.getItem(ENTRY_KEY) || ''; } catch { return ''; } }
function remember(v) { try { localStorage.setItem(ENTRY_KEY, v); sessionStorage.setItem(ENTRY_KEY, v); } catch {} }
function forget() { try { localStorage.removeItem(ENTRY_KEY); sessionStorage.removeItem(ENTRY_KEY); } catch {} }
const $ = (s, r = document) => r.querySelector(s);
let activeAdapter = null;
/** The signed-in live adapter, or null in the demo. Settings uses it to sign out. */
export const getAdapter = () => activeAdapter;

/** Load workspace/config.js (git-ignored) if it exists. A 404 simply means demo only. */
function loadConfig() {
  if (window.TL_LIVE) return Promise.resolve(window.TL_LIVE);
  return new Promise((res) => {
    const s = document.createElement('script');
    s.src = 'config.js?v=' + Date.now().toString(36);
    s.onload = () => res(validConfig(window.TL_LIVE));
    s.onerror = () => res(null);
    document.head.append(s);
    setTimeout(() => res(validConfig(window.TL_LIVE)), 4000);
  });
}
function validConfig(c) {
  if (!c || typeof c !== 'object') return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(c.supabaseUrl || '')) return null;
  if (typeof c.publishableKey !== 'string' || c.publishableKey.length < 20) return null;
  return c;
}

/** Read and clear any error the email link brought back (expired or already-used links). */
function linkError() {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#\/?/, '').split('?').pop());
  const code = q.get('error_code') || h.get('error_code') || q.get('error') || h.get('error');
  if (!code) return '';
  history.replaceState(null, '', location.pathname + '#/');
  return /expired|otp|access_denied/i.test(code) ? 'expired' : 'failed';
}
function cleanUrl() {
  if (location.search) history.replaceState(null, '', location.pathname + (location.hash.includes('access_token') ? '' : location.hash));
}

const brand = () => `<div class="rs-brand"><span class="rs-mark" aria-hidden="true"></span><span>Tubeline <b>Workspace</b></span></div>`;

const DATA_WORDS = `<ul class="rs-facts">
  <li><strong>What it uses:</strong> your answers to the setup questions, your video ideas and drafts, and your channel's numbers once you connect YouTube.</li>
  <li><strong>What it never asks for here:</strong> your Google password or your ElevenLabs key. Those connections happen on the provider's own screen or on the server.</li>
  <li><strong>No tracking:</strong> the workspace sends no analytics or visit logs.</li>
</ul>`;

export async function gate() {
  const root = $('#gate');
  root.hidden = false;
  const cfg = await loadConfig();
  return new Promise((resolve) => {
    let state = { view: 'entry', status: '', email: '', message: '' };
    let supabase = null, adapter = null;
    const finish = (r) => {
      removeEventListener('hashchange', onHash); root.classList.remove('rs-gate-on');
      if (/^#\/?$/.test(location.hash)) history.replaceState(null, '', location.pathname);   // empty hash -> app.js picks setup or overview
      resolve(r);
    };
    const enterDemo = () => { remember('demo'); finish({ mode: 'demo', liveAdapter: null }); };

    function onHash() { paint(); }
    addEventListener('hashchange', onHash);

    function paint() {
      root.classList.add('rs-gate-on');
      if (/^#\/privacy/.test(location.hash)) {
        root.innerHTML = `<div class="rs-gate rs-gate-doc">${brand()}<p><a class="btn btn-ghost" href="#/">Back to sign-in</a></p>${privacyHtml({})}</div>`;
        const h = $('h1', root); if (h) { h.tabIndex = -1; h.focus(); }
        return;
      }
      root.innerHTML = cfg ? liveScreen() : demoScreen();
      wire();
    }

    function demoScreen() {
      return html`<div class="rs-gate">
        ${raw(brand())}
        <div class="rs-gate-card">
          <h1>Your private workspace for short videos</h1>
          <p class="rs-lede">Run your brands on ${ALL_PLACES}: each brand has its own YouTube, TikTok and Instagram account, and a video only goes to its own brand. RICHARD helps you find ideas, make three takes of each and approve the one you want before it goes out.</p>
          <button class="btn btn-primary rs-big" id="rs-demo" type="button">Enter the demo workspace</button>
          <p class="rs-small">${DEMO_HOLDS}</p>
          <div class="rs-aside" role="note">
            <h2>Private beta sign-in is not switched on yet</h2>
            <p>When it is, invited people sign in with a one-time link sent to their email and their workspace is kept in their own private account.</p>
          </div>
          ${raw(DATA_WORDS)}
          <p class="rs-small"><a href="#/privacy">Privacy: what Tubeline keeps, and where</a></p>
        </div>
      </div>`;
    }

    function liveScreen() {
      const s = state.status, busy = s === 'sending' || s === 'checking';
      const msg = {
        sent: `<div class="rs-msg rs-ok" role="status"><strong>Check your email.</strong> We sent a sign-in link to ${esc(state.email)}. Open it in this browser. It works once and expires after an hour.</div>`,
        expired: `<div class="rs-msg rs-warn" role="alert"><strong>That link has expired or was already used.</strong> Enter your email to get a fresh one.</div>`,
        not_invited: `<div class="rs-msg rs-warn" role="alert"><strong>This email is not on the beta list.</strong> Tubeline is invite-only for now. Check the spelling, or use the demo below.</div>`,
        offline: `<div class="rs-msg rs-warn" role="alert"><strong>You are offline.</strong> Connect to the internet, then try again. The demo works offline.</div>`,
        failed: `<div class="rs-msg rs-bad" role="alert"><strong>Something went wrong.</strong> ${esc(state.message || 'Please try again in a minute.')}</div>`,
        checking: `<div class="rs-msg" role="status">Checking your sign-in…</div>`
      }[s] || '';
      return html`<div class="rs-gate">
        ${raw(brand())}
        <div class="rs-gate-card">
          <h1>Sign in to your Tubeline workspace</h1>
          <p class="rs-lede">Your private place to plan, make and approve short vertical videos for your brands on ${ALL_PLACES} with RICHARD. Private beta: invited emails only.</p>
          <div aria-live="polite">${raw(msg)}</div>
          <form id="rs-signin" class="rs-form" novalidate>
            <label for="rs-email">Your email</label>
            <input id="rs-email" type="email" autocomplete="email" inputmode="email" required value="${state.email}" ${busy ? 'disabled' : ''} placeholder="you@example.com">
            <button class="btn btn-primary rs-big" type="submit" ${busy ? 'disabled aria-busy="true"' : ''}>${s === 'sending' ? 'Sending your link…' : s === 'sent' ? 'Send another link' : 'Email me a sign-in link'}</button>
            <p class="rs-small">No password. We email you a link that signs you in once.</p>
          </form>
          ${raw(DATA_WORDS)}
          <p class="rs-small"><a href="#/privacy">Privacy: what Tubeline keeps, and where</a></p>
          <div class="rs-aside">
            <h2>Just looking?</h2>
            <p>${DEMO_HOLDS}</p>
            <button class="btn btn-ghost" id="rs-demo" type="button">Use the demo workspace</button>
          </div>
        </div>
      </div>`;
    }

    function wire() {
      $('#rs-demo', root)?.addEventListener('click', enterDemo);
      const f = $('#rs-signin', root);
      if (!f) { $('#rs-demo', root)?.focus(); return; }
      const input = $('#rs-email', root);
      if (!state.status || state.status === 'expired' || state.status === 'not_invited') input?.focus();
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = input.value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { input.setCustomValidity('Enter an email like you@example.com'); input.reportValidity(); input.setCustomValidity(''); return; }
        state.email = email;
        if (!navigator.onLine) { state.status = 'offline'; paint(); return; }
        state.status = 'sending'; paint();
        try {
          const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
          if (error) throw error;
          state.status = 'sent';
        } catch (err) {
          const m = String(err?.message || '');
          if (/signups? not allowed|not found|not allowed for otp|user.*not.*exist/i.test(m)) state.status = 'not_invited';
          else if (!navigator.onLine || /fetch|network/i.test(m)) state.status = 'offline';
          else if (/security purposes|rate limit|after \d+ seconds/i.test(m)) { state.status = 'failed'; state.message = 'Too many links asked for in a short time. Wait a minute, then try again.'; }
          else { state.status = 'failed'; state.message = 'The sign-in link could not be sent. Please try again in a minute.'; }
        }
        paint();
      });
    }

    addEventListener('online', () => { if (state.status === 'offline') { state.status = ''; paint(); } });

    (async () => {
      const was = remembered();
      // a remembered demo goes straight back in on any route, #/privacy included (the workspace has its own Privacy page)
      if (!cfg) { if (was === 'demo') return enterDemo(); paint(); return; }

      const err = linkError();
      state.status = err || 'checking'; paint();
      try {
        const mod = await import(SUPABASE_ESM);
        supabase = mod.createClient(cfg.supabaseUrl.replace(/\/$/, ''), cfg.publishableKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'tl-ws-auth' }
        });
      } catch {
        state.status = navigator.onLine ? 'failed' : 'offline';
        state.message = 'The sign-in service did not load. Check your connection, or use the demo.'; paint(); return;
      }
      const { data } = await supabase.auth.getSession();
      cleanUrl();
      if (data?.session) {
        adapter = createLiveAdapter(supabase);
        try {
          const first = await adapter.load();             // check access now, so a refusal shows here and not as a blank page
          let used = false; const load = adapter.load;
          adapter.load = async () => { if (!used) { used = true; return first; } return load(); };
          forget();
          supabase.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { location.replace(location.pathname); } });
          activeAdapter = adapter;
          finish({ mode: 'live', liveAdapter: adapter });
          return;
        } catch (e) {
          if (e.code === 'not_invited') { await adapter.signOut(); state.status = 'not_invited'; }
          else if (e.code === 'expired') { await adapter.signOut(); state.status = 'expired'; }
          else if (e.code === 'offline') state.status = 'offline';
          else { state.status = 'failed'; state.message = e.message; }
          paint(); return;
        }
      }
      if (was === 'demo' && !err) return enterDemo();
      if (state.status === 'checking') state.status = '';
      paint();
    })();
  });
}

/** Leave the demo (or sign out) and show the entry screen again. Used by Settings. */
export function leaveDemo() { forget(); location.replace(location.pathname); }
/** Live: sign out, then show the sign-in screen. */
export async function signOut() { try { await activeAdapter?.signOut(); } finally { forget(); location.replace(location.pathname); } }
