/* Privacy: plain words that match what the workspace actually does. Builder B.
 * Works inside the workspace (#/privacy) and before sign-in (auth.js renders it into the gate).
 * Keep this true: if behaviour changes, change this page in the same commit.
 */
import { html, raw } from '../ui.js';

const isLive = (ctx) => (ctx?.doc?.mode || (window.TL_LIVE ? 'live' : 'demo')) === 'live';

export function privacyHtml(ctx = {}) {
  const live = isLive(ctx), mode = ctx?.doc?.mode;
  return html`<section class="page rs-page rs-privacy">
    <p class="rs-eyebrow">Privacy</p>
    <h1>What Tubeline keeps, and where</h1>
    <p class="rs-lede">Written in plain words. If something here is marked <strong>when switched on</strong>, it is not built or not turned on yet.</p>
    ${raw(mode ? `<p class="rs-note">You are in the <strong>${mode === 'live' ? 'private beta' : 'demo'}</strong> workspace right now.</p>` : '')}

    <h2>In the demo workspace</h2>
    <ul>
      <li>Everything stays in this browser, under the storage name <code>tl-workspace-v1</code>. Nothing you type is sent anywhere.</li>
      <li>This browser also remembers that you chose the demo (<code>tl-ws-entry</code>), so a reload keeps you in it. Settings &gt; Leave the demo forgets that choice.</li>
      <li>The channel "Pocket Physics (demo)" and its numbers are made up. Connections to YouTube and ElevenLabs are pretend: no account is touched.</li>
      <li>If you used the free public Tubeline guide in this browser, the workspace reads its saved name, start date and ticks to fill in your plan. It never changes that saved progress.</li>
      <li>To delete it all: Settings &gt; Reset demo data, or clear this site's data in your browser.</li>
    </ul>

    <h2>In the private beta ${raw(live ? '' : '<span class="rs-when">when switched on</span>')}</h2>
    <ul>
      <li>Only invited email addresses can sign in. Sign-in uses a one-time link sent to your email; there is no password.</li>
      <li>Your answers from setup and your workspace (ideas, videos, plan ticks, activity history) are stored in Tubeline's database (Supabase), under your account only. The database itself blocks anyone else's account from reading them.</li>
      <li>Your workspace is kept while your beta access lasts. Ask the person who runs Tubeline to delete your account and everything tied to it; it is removed, not hidden.</li>
      <li>Signing out removes the sign-in from this browser.</li>
    </ul>

    <h2>YouTube and ElevenLabs <span class="rs-when">when switched on</span></h2>
    <ul>
      <li><strong>YouTube</strong>: you connect through Google's own sign-in screen, which lists exactly what Tubeline may do (read your channel's numbers, and upload only when you approve). Your Google password never reaches Tubeline.</li>
      <li><strong>ElevenLabs</strong>: your voice key is kept only on Tubeline's server, never in this browser. Only the script text of a video you send to narration goes to ElevenLabs.</li>
      <li>Disconnect any time in Settings &gt; Connections. You can also remove Tubeline's access from your Google account settings.</li>
      <li>Today, in this build, neither connection is real: the demo only pretends, and the private beta says plainly that these connections still need a server step.</li>
    </ul>

    <h2>Tracking</h2>
    <ul>
      <li>The workspace sends no analytics and no visit logs. There is nothing to switch off.</li>
      <li>Fonts load from Google Fonts, so Google sees that a page asked for them (your address and browser, as with any web page). Nothing else loads from other sites${raw(live ? ', apart from the sign-in code from cdn.jsdelivr.net' : '')}.</li>
      <li>The free public guide has its own, separate visit log; it is described on that site's Privacy page.</li>
    </ul>
    ${raw(ctx?.go ? '<p><a class="btn btn-ghost" href="#/settings">Back to Settings</a></p>' : '')}
  </section>`;
}

export default {
  title: 'Privacy',
  render(el, ctx) { el.innerHTML = privacyHtml(ctx); }
};
