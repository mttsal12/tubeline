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
      <li>The look follows your device's light or dark setting until you pick one with the look button; your pick is remembered in this browser (<code>tl-ws-theme</code>).</li>
      <li>For this tab only (the browser's session storage, which is cleared when you close the tab): where each page was scrolled to, the player's viewing choices (<code>tl-player-v1</code>: speed, sound on or off, captions, where you stopped in each take, and whether this device's voice played), a copy of your demo choice, and a one-time note after a reset. Nothing in it is sent anywhere. The private beta keeps these the same way.</li>
      <li>The channel "Pocket Physics (demo)", its TikTok account "@pocketphysics.demo (demo)" and their numbers are made up. Connections to YouTube, TikTok and ElevenLabs are pretend: no account is touched.</li>
      <li>The example brands "Untold Games (example)" and "Home Fit Basics (example)", their YouTube, TikTok and Instagram accounts, handles, posts, finished videos and numbers are made up. "Pocket Physics (demo)" is the demo channel shown as a brand. Brands and accounts you add in the demo are only written in this browser; nothing is connected.</li>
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

    <h2>Brands, accounts and your personal accounts</h2>
    <p class="muted">True in the demo and in the private beta.</p>
    <ul>
      <li>Your brands, their accounts (platform, handle, the platform's id for it, post times, pauses), the videos waiting for your approval with their captions and ticks, your approvals (with the exact words you confirmed) and the posts planned from them are kept with the rest of your workspace: in this browser in the demo, under your account in the private beta.</li>
      <li><strong>Your personal accounts (never used):</strong> the list keeps only the platform and the handle, never a password. Tubeline uses it only to refuse those handles: they are never connected, never posted to and never shown in the account switcher. Every handle is checked in its plain form, so a pasted profile link, capitals, spaces around it or an extra @ are the same handle, and a handle that starts or ends with a full stop is refused. A brand account with one of those handles is paused at once, nothing is sent through its connection, its planned posts are held, and it is listed only as “on your personal list”, never by its handle.</li>
      <li>The last 3 brand or account pages you opened are kept in your workspace for the switcher's Recent row.</li>
      <li>Today you post each video by hand when it is due. Once YouTube, TikTok or Instagram approves Tubeline, your approved videos can post there by themselves (your brand accounts only, never your personal ones).</li>
      <li>In the demo nothing is downloaded to your computer: there is no Save button, and example videos have no file.</li>
    </ul>

    <h2>Video files and your voice</h2>
    <p class="muted">True in the demo and in the private beta.</p>
    <ul>
      <li>Video files are made in this browser, on this device. Nothing is uploaded. Tubeline keeps a note that it was made (its name, size, length, time and take version) in your workspace, not the file. The file itself stays only in this page's memory, until the page is closed or reloaded.</li>
      <li>In the demo a video file is for watching only: nothing is saved to your computer, and there is no Save button.</li>
      <li>In your own workspace (the private beta), Save to this computer on Studio's Video file card saves it; the file goes only where you save it.</li>
      <li>The microphone is used <strong>only when you press Record</strong>, and switched off when the recording stops (your browser's microphone light goes off). Tubeline never listens at any other time.</li>
      <li>Your recordings and any audio file you choose stay in this browser on this device (storage name <code>tl-voice-v1</code>). They are never sent anywhere, and in the private beta they are not copied to Tubeline's database.</li>
      <li>Delete them one by one in Studio, or all at once in Settings. Reset demo data deletes them too.</li>
      <li>Tubeline never contacts ElevenLabs or any other voice service when making a file.</li>
    </ul>

    <h2>YouTube, TikTok, Instagram and ElevenLabs <span class="rs-when">when switched on</span></h2>
    <ul>
      <li><strong>YouTube</strong>: you connect through Google's own sign-in screen, which lists exactly what Tubeline may do (read your channel's numbers, and upload only the Shorts you approve). Your Google password never reaches Tubeline.</li>
      <li><strong>TikTok</strong>: you connect through TikTok's own sign-in screen. Tubeline would post only the videos you approve and read your public numbers. TikTok keeps posts made by apps it has not reviewed private, visible only to you. Your TikTok password never reaches Tubeline.</li>
      <li><strong>Instagram</strong>: a brand's Instagram account (a Creator account) would be connected through Meta's own sign-in screen. Tubeline would post only the videos you approve, to brand accounts only, and read their numbers. Your personal Instagram is never connected. Your Instagram password never reaches Tubeline.</li>
      <li>Each brand's TikTok and Instagram accounts are separate from your personal ones. Once these connections are switched on, Tubeline would connect and post to brand accounts only. Today nothing is connected or posted.</li>
      <li><strong>ElevenLabs</strong>: your key is kept on your own computer (or Tubeline's private server), never in this page. Only the script text of a video you send to narration goes to ElevenLabs.</li>
      <li>Disconnect any time in Settings &gt; Connections. Brand accounts and your personal list are in Settings &gt; Brands and accounts. You can also remove Tubeline's access from your Google account settings.</li>
      <li>Today, in this build, no connection is real: the demo only pretends, and the private beta says plainly that these connections still need a server step.</li>
    </ul>

    <h2>Tracking</h2>
    <ul>
      <li>The workspace sends no analytics and no visit logs. There is nothing to switch off.</li>
      <li>The two fonts are stored with the workspace's own files, so opening it asks no other site for anything${raw(live ? ', apart from the sign-in code from cdn.jsdelivr.net' : '')}.</li>
      <li>The free public guide has its own, separate visit log; it is described on that site's Privacy page.</li>
    </ul>
    ${raw(ctx?.go ? '<p><a class="btn btn-ghost" href="#/settings">Back to Settings</a></p>' : '')}
  </section>`;
}

export default {
  title: 'Privacy',
  render(el, ctx) { el.innerHTML = privacyHtml(ctx); }
};
