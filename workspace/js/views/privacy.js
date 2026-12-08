/* Privacy: plain words that match what the workspace actually does. Builder B.
 * Works inside the workspace (#/privacy) and before sign-in (auth.js renders it into the gate).
 * Keep this true: if behaviour changes, change this page in the same commit.
 */
import { html, raw } from '../ui.js';

const isLive = (ctx) => (ctx?.doc?.mode || (window.TL_LIVE ? 'live' : 'demo')) === 'live';

export function privacyHtml(ctx = {}) {
  const live = isLive(ctx), mode = ctx?.doc?.mode;
  /* R17: the same page header as the other workspace pages (grey eyebrow, h1 in the same place) */
  return html`<section class="page rs-page rs-privacy" aria-labelledby="rs-privacy-h">
    <div class="page-head"><div><div class="eyebrow">Privacy</div><h1 id="rs-privacy-h">What Tubeline keeps, and where</h1>
      <p class="muted">Written in plain words. If something here is marked <strong>when switched on</strong>, it is not built or not turned on yet.</p></div></div>
    ${raw(mode ? `<p class="rs-note">You are in the <strong>${mode === 'live' ? 'private beta' : 'demo'}</strong> workspace right now.</p>` : '')}

    <h2>In the demo workspace</h2>
    <ul>
      <li>Everything stays in this browser, under the storage name <code>tl-workspace-v1</code>. Nothing you type is sent anywhere.</li>
      <li>This browser also remembers that you chose the demo (<code>tl-ws-entry</code>), so a reload keeps you in it. Settings &gt; Leave the demo forgets that choice.</li>
      <li>Your light or dark look is remembered in this browser (<code>tl-ws-theme</code>).</li>
      <li>For this tab only (the browser's session storage, which is cleared when you close the tab): where each page was scrolled to, the player's viewing choices (<code>tl-player-v1</code>: speed, sound on or off, captions, where you stopped in each take, and whether this device's voice played), a copy of your demo choice, and a one-time note after a reset. Nothing in it is sent anywhere. The private beta keeps these the same way.</li>
      <li>The channel "Pocket Physics (demo)", its TikTok account "@pocketphysics.demo (demo)" and their numbers are made up. Connections to YouTube, TikTok and ElevenLabs are pretend: no account is touched.</li>
      <li>The demo does not read the free public Tubeline guide's saved progress in this browser, and never changes it.</li>
      <li>To delete it all: Settings &gt; Reset demo data, or clear this site's data in your browser.</li>
    </ul>

    <h2>In the private beta ${raw(live ? '' : '<span class="rs-when">when switched on</span>')}</h2>
    <ul>
      <li>Only invited email addresses can sign in. Sign-in uses a one-time link sent to your email; there is no password.</li>
      <li>Your answers from setup and your workspace (ideas, videos, takes, feedback, activity history) are stored in Tubeline's database (Supabase), under your account only. The database itself blocks anyone else's account from reading them.</li>
      <li>When your private workspace is first made, if you used the free public Tubeline guide in this browser, it copies that guide's saved first name, niche, start date and ticked steps into it once. It never changes the guide's saved progress.</li>
      <li>Your workspace is kept while your beta access lasts. Ask the person who runs Tubeline to delete your account and everything tied to it; it is removed, not hidden.</li>
      <li>Signing out removes the sign-in from this browser.</li>
    </ul>

    <h2>YouTube, TikTok and ElevenLabs <span class="rs-when">when switched on</span></h2>
    <ul>
      <li><strong>YouTube</strong>: you connect through Google's own sign-in screen, which lists exactly what Tubeline may do (read your channel's numbers, and upload only the Shorts you approve). Your Google password never reaches Tubeline.</li>
      <li><strong>TikTok</strong>: you connect through TikTok's own sign-in screen. Tubeline would post only the videos you approve and read your public numbers. TikTok keeps posts made by apps it has not reviewed private, visible only to you. Your TikTok password never reaches Tubeline.</li>
      <li><strong>ElevenLabs</strong>: your key is kept on your own computer (or Tubeline's private server), never in this page. Only the script text of a video you send to narration goes to ElevenLabs.</li>
      <li>Disconnect any time in Settings &gt; Connections. You can also remove Tubeline's access from your Google account settings.</li>
      <li>Today, in this build, no connection is real: the demo only pretends, and the private beta says plainly that these connections still need a server step.</li>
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
