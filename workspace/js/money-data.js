/* Tubeline workspace: the Money route's words and sources (Plan > Money route). Words and sources only, no logic (logic: js/money.js).
 * docs/WAVE6-BRIEF.md section 1 and "Sources"; the same rules, links, page dates and quotes are in docs/MONEY.md. Owner: builder A.
 *
 * Every place and rule carries its source keys (`sources`), and a status: 'checked' or 'unconfirmed' (never 'checked' for anything
 * the brief marks UNCONFIRMED). An 'unconfirmed' item has `why`: the reason in plain words, shown after "Not confirmed: ".
 * The pages were read on READ (2026-12-11); money.js statusFor() adds "Read more than 3 months ago..." after 90 days.
 * Nothing here is fetched: the addresses are shown as links he can press, nothing more.
 *
 * Shapes
 *   SOURCES[key]  { key, title, publisher: 'YouTube'|'TikTok'|'Amazon'|'FTC', kind ('help page', 'blog', ...), url, pageDate ('' = the
 *                   page shows none), quote (the page's own words, under 15 words; '' = background only, no rule rests on it), read }
 *   PLACES[]      { id, platform, name, where, tap (the answer's words), tapKind: 'yes'|'no'|'later'|'unconfirmed', who, todo, say,
 *                   status, why?, sources, notes: [{ id, text, status, why?, sources }], mark: ''|'later'|'brand'|'why-not',
 *                   markWords, secondary (a place he can't use yet: drawn quieter), step (the plan step it belongs to, or ''),
 *                   needs: '' | 'tt-followers' (Tubeline has the number) | 'yt-studio' (Tubeline does not read it: "Check this in
 *                   YouTube Studio", no number), goal? (true: while he cannot use it yet it is his next goal on that platform;
 *                   money.js placesFor then sets `secondary` and `nextGoal`) }
 *   DISCLOSE      { affiliate|own|none|hub|never: { title, lines: [{ id, head, text, say?, platforms?, status, why?, sources,
 *                   only?: { youtube|tiktok: { text?, head?, status?, why?, sources? } } }] } }
 *                   `only.<platform>`: the words for an owner who posts on that platform only (money.js discloseFor applies it)
 *   HUB_RULES[]   { id, text, status, why?, sources, only? }; HUB: the link page's plain words (money.js hubRulesFor applies `only`)
 *   ACCOUNT_TYPES { personal, business: { name, points: [...] }, lines: [{ id, text, status, why?, sources }] }
 *   PROGRAM_RULES[] Amazon Associates' rules for the plan's sp-amazon-when step; CHANNEL_RULES[]: YouTube rules about affiliate content
 */
/** The day the first-party pages were read. */
export const READ = '2026-12-11';
/** Statuses (the screen says "Checked" or "Not confirmed", never colour alone). */
export const CHECKED = 'checked', UNCONFIRMED = 'unconfirmed';

const src = (key, publisher, kind, title, url, pageDate, quote) => ({ key, title, publisher, kind, url, pageDate, quote, read: READ });
/** Sources by key. Hosts are first-party only (money.js selfCheck checks the list). */
export const SOURCES = Object.freeze({
  /* YouTube */
  'yt-links': src('yt-links', 'YouTube', 'help page', 'Links on YouTube', 'https://support.google.com/youtube/answer/13748639', '',
    'URLs placed in YouTube Shorts comments and Shorts descriptions are non-clickable.'),
  'yt-links-change': src('yt-links-change', 'YouTube', 'help forum post by the YouTube Team', 'Changes to links in Shorts', 'https://support.google.com/youtube/thread/229722002', '2023',
    'Starting on August 31st, 2023, links in Shorts comments, Shorts descriptions'),
  'yt-profile-links': src('yt-profile-links', 'YouTube', 'help page', 'Add links to your channel', 'https://support.google.com/youtube/answer/2657964', '',
    'Your first link will be prominently displayed in the profile section'),
  'yt-features': src('yt-features', 'YouTube', 'help page', 'Feature access (advanced features)', 'https://support.google.com/youtube/answer/9890437', '',
    'Add clickable links to your channel details on watch page or posts'),
  'yt-features-get': src('yt-features-get', 'YouTube', 'help page', 'Get access to advanced features', 'https://support.google.com/youtube/answer/9891124', '',
    'ID and video verification isn\'t available to all creators.'),
  'yt-related': src('yt-related', 'YouTube', 'help page', 'Add a related video to your Short', 'https://support.google.com/youtube/answer/14075157', '',
    'Adding a related video is only available with advanced feature access.'),
  'yt-posts': src('yt-posts', 'YouTube', 'help page', 'Create posts', 'https://support.google.com/youtube/answer/9409631', '',
    'Posts are not currently available in Germany.'),
  'yt-brand-link': src('yt-brand-link', 'YouTube', 'help page', 'Add a brand link to a Short', 'https://support.google.com/youtube/answer/16722303', '',
    'must directly lead to the website of the brand you are partnered with'),
  'yt-shop-affiliate': src('yt-shop-affiliate', 'YouTube', 'help page', 'YouTube Shopping affiliate program', 'https://support.google.com/youtube/answer/13376398', '',
    'Commissions earned will be paid through AdSense for YouTube.'),
  'yt-shop-features': src('yt-shop-features', 'YouTube', 'help page', 'YouTube Shopping features', 'https://support.google.com/youtube/answer/12257682', '',
    'Tagged products in your videos, Shorts, and live streams'),
  'yt-shop-earn': src('yt-shop-earn', 'YouTube', 'help page', 'YouTube Shopping affiliate earnings', 'https://support.google.com/youtube/answer/10191533', '',
    'All global earnings are consolidated and paid out in your local currency.'),
  'yt-shop-500': src('yt-shop-500', 'YouTube', 'blog', 'YouTube Shopping expands to creators with 500 subscribers', 'https://blog.youtube/creator-and-artist-stories/youtube-shopping-expansion-500-subscribers/', 'March 25, 2026',
    'all creators in the YouTube Partner Program with at least 500 subscribers'),
  'yt-ypp': src('yt-ypp', 'YouTube', 'help page', 'YouTube Partner Program overview and eligibility', 'https://support.google.com/youtube/answer/72851', '',
    '1,000 subscribers with 10 million qualified Shorts views in the last 90 days'),
  'yt-ypp-early': src('yt-ypp-early', 'YouTube', 'help page', 'Expanded YouTube Partner Program', 'https://support.google.com/youtube/answer/13429240', '',
    '3 million qualified Shorts views in the last 90 days'),
  'yt-ypp-apply': src('yt-ypp-apply', 'YouTube', 'help page', 'YouTube Partner Program: apply', 'https://support.google.com/youtube/answer/72857', '', ''),
  'yt-ypp-2027': src('yt-ypp-2027', 'YouTube', 'blog', 'YouTube Partner Program updates for 2027', 'https://blog.youtube/news-and-events/youtube-partner-program-updates-2027-new-opportunities-earn/', 'August 10, 2026', ''),
  'yt-shop-clicks': src('yt-shop-clicks', 'YouTube', 'blog', 'Made on YouTube: creator monetization and shopping', 'https://blog.youtube/news-and-events/made-on-youtube-creator-monetization-shopping/', 'September 23, 2026',
    'YouTube Shopping tags drive more than twice as many clicks'),
  'yt-external-links': src('yt-external-links', 'YouTube', 'help page', 'External links policy', 'https://support.google.com/youtube/answer/9054257', '',
    'Excessively posting affiliate content in dedicated accounts may violate our policies around spam.'),
  'yt-spam': src('yt-spam', 'YouTube', 'help page', 'Spam, deceptive practices and scams policies', 'https://support.google.com/youtube/answer/2801973', '', ''),
  'yt-branded': src('yt-branded', 'YouTube', 'help page', 'Branded content on YouTube', 'https://support.google.com/youtube/answer/17596007', '', ''),
  'yt-paid': src('yt-paid', 'YouTube', 'help page', 'Add paid product placements, sponsorships and endorsements', 'https://support.google.com/youtube/answer/154235', '',
    'Yes, my video includes branded content.'),
  'yt-ai': src('yt-ai', 'YouTube', 'help page', 'Disclosing altered or synthetic content', 'https://support.google.com/youtube/answer/14328491', '', ''),
  /* Wave 7 (docs/EXPORT.md): the video file's upload facts, read 2026-12-11 */
  'yt-shorts-length': src('yt-shorts-length', 'YouTube', 'help page', 'Understand three-minute YouTube Shorts', 'https://support.google.com/youtube/answer/15424877', '',
    'with a square or vertical aspect ratio up to three minutes in length'),
  'yt-shorts-upload': src('yt-shorts-upload', 'YouTube', 'help page', 'Upload YouTube Shorts', 'https://support.google.com/youtube/answer/12779649', '',
    'To upload a Short from a computer:'),
  'yt-encoding': src('yt-encoding', 'YouTube', 'help page', 'YouTube recommended upload encoding settings', 'https://support.google.com/youtube/answer/1722171', '',
    'No Edit Lists (or the video might not get processed correctly)'),
  'yt-upload-size': src('yt-upload-size', 'YouTube', 'help page', 'Upload videos longer than 15 minutes', 'https://support.google.com/youtube/answer/71673', '',
    'The maximum file size you can upload is 256 GB or 12 hours'),
  'yt-aspect': src('yt-aspect', 'YouTube', 'help page', 'Video resolution & aspect ratios', 'https://support.google.com/youtube/answer/6375112', '', ''),
  /* TikTok */
  'tt-bio': src('tt-bio', 'TikTok', 'help page', 'Adding a website link to your profile', 'https://www.tiktok.com/support/faq_detail?id=7581821550328896012', '',
    'at least 1,000 followers, or if you have a Verified Business Account'),
  'tt-accounts': src('tt-accounts', 'TikTok', 'help page', 'Account types on TikTok', 'https://www.tiktok.com/support/faq_detail?id=7598614283081030165', '',
    'should use a Verified Business Account'),
  'tt-bc-policy': src('tt-bc-policy', 'TikTok', 'policy page', 'Branded Content Policy', 'https://www.tiktok.com/legal/page/global/bc-policy/en', '30 October 2026 (effective date)',
    'without requiring viewers to access your profile page or any links'),
  'tt-commercial': src('tt-commercial', 'TikTok', 'help page', 'Content disclosure setting (commercial content)', 'https://www.tiktok.com/support/faq_detail?id=7636670088170904085', '',
    'will be labeled as Paid partnership or Promotional content and can\'t be changed'),
  'tt-guidelines-commercial': src('tt-guidelines-commercial', 'TikTok', 'Community Guidelines page', 'Regulated commercial activities', 'https://www.tiktok.com/safety/en/policies-and-engagement/regulated-commercial-activities', 'September 24, 2026 (effective date)', ''),
  'tt-integrity': src('tt-integrity', 'TikTok', 'Community Guidelines page', 'Integrity and authenticity (unoriginal content, AI labels)', 'https://www.tiktok.com/safety/en/policies-and-engagement/integrity-authenticity', 'September 24, 2026 (effective date)', ''),
  /* Wave 7 (docs/EXPORT.md): the video file's upload facts, read 2026-12-11. tt-upload-help could not be read (drawn by JavaScript):
   * everything resting on it alone is Not confirmed. */
  'tt-studio-web': src('tt-studio-web', 'TikTok', 'Creator Academy article', 'The power of TikTok Studio on the web (upload limits)', 'https://www.tiktok.com/creator-academy/article/power-of-tiktok-studio-web', 'January 14, 2026', ''),
  'tt-api-media': src('tt-api-media', 'TikTok', 'developer page', 'TikTok for Developers: media transfer guide (limits for apps)', 'https://developers.tiktok.com/doc/content-posting-api-media-transfer-guide', 'November 26, 2026 (last updated)',
    'Maximum of 4096 pixels for both height and width'),
  'tt-upload-help': src('tt-upload-help', 'TikTok', 'help page', 'Creator tools: upload limits (could not be read)', 'https://www.tiktok.com/support/faq_detail?id=7581820704895703564', '', ''),
  'tt-ai-label': src('tt-ai-label', 'TikTok', 'help page', 'AI-generated content label', 'https://www.tiktok.com/support/faq_detail?id=7636670084747893268', '', ''),
  'tt-rewards': src('tt-rewards', 'TikTok', 'help page', 'Creator Rewards Program', 'https://www.tiktok.com/support/faq_detail?id=7581821550694013452', '',
    'Have at least 100,000 video views in the last 30 days.'),
  'tt-direct-post': src('tt-direct-post', 'TikTok', 'developer page', 'Content Posting API: Direct Post', 'https://developers.tiktok.com/doc/content-posting-api-reference-direct-post', 'November 25, 2026', ''),
  'tt-sharing-guidelines': src('tt-sharing-guidelines', 'TikTok', 'developer page', 'Content sharing guidelines', 'https://developers.tiktok.com/doc/content-sharing-guidelines', 'November 30, 2026', ''),
  'tt-shop-eligibility': src('tt-shop-eligibility', 'TikTok', 'Seller University page', 'Creator Eligibility Policy (TikTok Shop, US)', 'https://seller-us.tiktok.com/university/essay?knowledge_id=6939143037667118&lang=en', '09/25/2026',
    'Affiliate Creators with fewer than 5,000 followers are automatically enrolled'),
  'tt-shop-affiliate': src('tt-shop-affiliate', 'TikTok', 'Seller University page', 'TikTok Shop affiliate creators (US)', 'https://seller-us.tiktok.com/university/essay?knowledge_id=7608640301074219&lang=en', '10/09/2026', ''),
  /* Amazon */
  'amz-agreement': src('amz-agreement', 'Amazon', 'Associates Program page', 'Associates Program Operating Agreement', 'https://affiliate-program.amazon.com/help/operating/agreement', 'October 15, 2025',
    'As an Amazon Associate I earn from qualifying purchases.'),
  'amz-policies': src('amz-policies', 'Amazon', 'Associates Program page', 'Associates Program Policies', 'https://affiliate-program.amazon.com/help/operating/policies', 'April 14, 2026',
    'All Special Links must be accessed directly from your Site.'),
  'amz-review': src('amz-review', 'Amazon', 'Associates Program page', 'Application review', 'https://affiliate-program.amazon.com/help/node/topic/G8TW5AE9XL2VX9VM', '',
    'we require at least three within the first 180 days'),
  'amz-influencer': src('amz-influencer', 'Amazon', 'news page', 'How the Amazon Influencer Program works', 'https://www.aboutamazon.com/news/retail/how-amazon-influencer-program-works', 'September 16, 2026', ''),
  /* FTC */
  'ftc-101': src('ftc-101', 'FTC', 'guidance page', 'Disclosures 101 for Social Media Influencers', 'https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers', 'November 2019',
    'Don\'t assume that a platform\'s disclosure tool is good enough'),
  'ftc-faq': src('ftc-faq', 'FTC', 'guidance page', 'FTC\'s Endorsement Guides: What People Are Asking', 'https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking', '',
    'presented simultaneously in both the visual and audible portions')
});

const C = CHECKED, U = UNCONFIRMED;
const DISAGREE = 'YouTube\'s pages disagree. Test it on your own channel.';

/** Where a link can be tapped, one entry per place, grouped by platform in the brief's order. */
export const PLACES = Object.freeze([
  /* ---- YouTube Shorts ---- */
  { id: 'yt-profile', platform: 'youtube', name: 'Links on your channel page',
    where: 'YouTube Studio > Customization > Profile > Links. Up to 14 links; link 1 shows next to Subscribe.',
    /* R51: the Checked label covers only what YouTube's pages agree on (any channel can add the links; with advanced features they
     * can be tapped). Whether they can be tapped WITHOUT advanced features is the Not confirmed note below, never under Checked. */
    tap: 'Yes, with advanced features', tapKind: 'yes',
    who: 'Any channel can add them. Whether they can be tapped without advanced features is not confirmed: see the note below.',
    todo: 'Put your link page as link 1, then open your channel on a phone and tap it.',
    say: 'The link is on my channel page.', status: C, sources: ['yt-profile-links', 'yt-links'],
    notes: [{ id: 'yt-profile-advanced', text: 'Without advanced features: whether viewers can tap your channel page\'s links. One YouTube page lists clickable channel links as an advanced feature; another lists profile links as clickable with no condition.',
      status: U, why: DISAGREE, sources: ['yt-features', 'yt-links'] }],
    mark: '', markWords: '', secondary: false, step: 'sp-yt-link', needs: 'yt-studio' },
  { id: 'yt-desc', platform: 'youtube', name: 'Your Short\'s description', where: 'The description box when you upload.',
    tap: 'No', tapKind: 'no', who: 'Nobody: YouTube stopped links in Shorts descriptions from working on 31 Aug 2023.',
    todo: 'Put hashtags and the Sources list there, and if you like the words "Link on my channel page" (words only, no web address).',
    say: 'Nothing about a link in the description.', status: C, sources: ['yt-links', 'yt-links-change'], notes: [],
    mark: '', markWords: '', secondary: true, step: '', needs: '' },
  /* R51: the Checked card names only what YouTube's links page names (Shorts comments); pinned comments are the Not confirmed note */
  { id: 'yt-comments', platform: 'youtube', name: 'Comments on your Short', where: 'Under the Short.',
    tap: 'No', tapKind: 'no', who: 'Nobody.', todo: 'Do not post the link there.', say: 'Never "link in the comments".',
    status: C, sources: ['yt-links', 'yt-links-change'],
    notes: [{ id: 'yt-comments-pinned', text: 'Pinned comments: treat them as No too, and do not put the link there.',
      status: U, why: 'YouTube\'s links page does not name pinned comments.', sources: ['yt-links'] }],
    mark: '', markWords: '', secondary: true, step: '', needs: '' },
  { id: 'yt-related', platform: 'youtube', name: 'Related video link (shows under your name on the Short)', where: 'YouTube Studio, on each Short\'s details.',
    tap: 'Yes, to your own Shorts or videos only, never another website', tapKind: 'yes', who: 'Channels with advanced features.',
    todo: 'Point your Shorts at your hub Short, the one that explains your offer and where the link is.',
    say: 'Tap the link under my name for my full list.', status: C, sources: ['yt-related', 'yt-links'], notes: [],
    mark: '', markWords: '', secondary: false, step: 'sp-related', needs: 'yt-studio' },
  { id: 'yt-posts', platform: 'youtube', name: 'Posts on your channel', where: 'Your channel\'s Posts.',
    tap: 'Not confirmed', tapKind: 'unconfirmed', who: 'Posts are not available in Germany, on channels set as made for kids, or on supervised accounts.',
    todo: 'Do not rely on it until you have tested it.', say: 'Nothing until you have tested it.',
    status: U, why: DISAGREE, sources: ['yt-posts', 'yt-links', 'yt-features'], notes: [],
    mark: '', markWords: '', secondary: true, step: '', needs: '' },
  { id: 'yt-shopping', platform: 'youtube', name: 'Product tags (YouTube Shopping affiliate program)', where: 'YouTube Studio, once YouTube lets you in.',
    tap: 'Yes, once you qualify', tapKind: 'later',
    who: 'Channels in the YouTube Partner Program with at least 500 subscribers, in a listed country, and not a music or made-for-kids channel. For a Shorts-only channel, joining at 500 subscribers also needs 3 public uploads in 90 days and 3 million Shorts views in 90 days. Brands set the commission; YouTube pays it through AdSense 60 to 120 days after the purchase.',
    todo: 'Nothing yet. Look again when your channel is in the Partner Program.', say: 'Tap the product on screen.',
    status: C, sources: ['yt-shop-affiliate', 'yt-shop-500', 'yt-ypp-early', 'yt-shop-features'],
    notes: [{ id: 'yt-shopping-clicks', text: 'YouTube\'s own figure (clicks, not sales): product tags get more than twice the clicks of description links.', status: C, sources: ['yt-shop-clicks'] }],
    mark: 'later', markWords: 'Later: not expected in the 10 weeks.', secondary: true, step: 'sp-later-links', needs: 'yt-studio' },
  { id: 'yt-brand', platform: 'youtube', name: 'Link to a brand\'s site (on-screen sticker)', where: 'When you upload or edit a Short in a brand deal.',
    tap: 'Yes', tapKind: 'yes',
    who: 'Only a Short in a reported brand-deal campaign, linking straight to that brand. Not for your own affiliate links (Tubeline\'s reading: the page requires a direct link to the partner brand and does not mention affiliate links).',
    todo: 'Nothing, unless a brand pays you for a Short.', say: 'Brand deals only.', status: C, sources: ['yt-brand-link', 'yt-links'], notes: [],
    mark: 'brand', markWords: 'Only with a brand deal.', secondary: true, step: '', needs: '' },
  /* ---- TikTok ---- */
  { id: 'tt-bio', platform: 'tiktok', name: 'Website link in your bio', where: 'The TikTok app: Edit profile.',
    tap: 'Yes, once you qualify', tapKind: 'later',
    who: 'TikTok’s Personal type: at least 1,000 followers. A verified Business type: no follower minimum, but business accounts get only TikTok\'s Commercial Music Library, not the general music library. The link opens in TikTok\'s own browser; TikTok recommends a direct link.',
    todo: 'Once you qualify, add your link page to your bio and tap it on a phone.',
    say: 'The link is in my bio. (Only once the bio link is on.)', status: C, sources: ['tt-bio', 'tt-accounts'], notes: [],
    short: 'TikTok turns it on at 1,000 followers, or for a verified business account.',
    /* R51: `secondary` here is only the fallback: money.js placesFor decides it from his account type, followers and ticks (a place
     * he cannot use yet is drawn quieter, as YouTube's are), and adds `nextGoal` words while it is his next goal on TikTok. */
    mark: '', markWords: '', secondary: false, step: 'sp-tt-1000', needs: 'tt-followers', goal: true },
  { id: 'tt-caption', platform: 'tiktok', name: 'Caption and comments', where: 'Your post\'s caption, and the comments under it.',
    tap: 'Treat as No', tapKind: 'unconfirmed', who: 'Nobody.', todo: 'Do not put a web address there.', say: 'Never "link in the caption".',
    status: U, why: 'Tubeline found no TikTok page that says links there work, or that they don\'t.', sources: ['tt-bio'], notes: [],
    mark: '', markWords: '', secondary: true, step: '', needs: '' },
  { id: 'tt-shop', platform: 'tiktok', name: 'TikTok Shop affiliate (a product link on the video, US)', where: 'The TikTok app, once TikTok lets you in.',
    tap: 'Yes, once you qualify', tapKind: 'later',
    who: '18 or over, based in the US, at least 1,000 followers, and an identity check (it may come after your first commission). Under 5,000 followers: a pilot of at least 30 days, at most 3 shoppable videos a day, and only products with a Shop score of 95% or more.',
    todo: 'At 1,000 followers, read TikTok Shop\'s affiliate rules in the app.', say: 'Tap the product link on this video.',
    status: C, sources: ['tt-shop-eligibility', 'tt-shop-affiliate'],
    notes: [{ id: 'tt-shop-business', text: 'Whether a business account can join TikTok Shop affiliate.', status: U,
      why: 'Tubeline found no TikTok page that says it either way. Check in the TikTok app before you switch.', sources: ['tt-shop-eligibility', 'tt-accounts'] }],
    mark: 'later', markWords: 'Later: not before 1,000 followers.', secondary: true, step: 'sp-tt-1000', needs: 'tt-followers' },
  { id: 'tt-rewards', platform: 'tiktok', name: 'Creator Rewards (TikTok\'s view pay)', where: 'The TikTok app.',
    /* R51: Creator Rewards pays for views; it is not a place for a link. The answer to "Can viewers tap a link here?" says so. */
    tap: 'No: it pays for views, it holds no link', tapKind: 'no',
    /* TikTok's own rules only (the Checked label covers these words). His gaps are worked out from his answers by money.js
     * rewardsFor(doc), never written here: his length is a setup answer (15 s to 3 minutes), not a fixed range. */
    who: 'An account of TikTok’s Personal type (TikTok says Business accounts are not eligible), 18 or over, at least 10,000 followers, at least 100,000 video views in the last 30 days, and videos at least one minute long.',
    todo: 'Nothing: this plan earns from your link, not from views.', say: '', status: C, sources: ['tt-rewards'], notes: [],
    mark: 'why-not', markWords: 'View pay, not yet: it needs 10,000 followers and 100,000 video views in the last 30 days.', secondary: true, step: '', needs: 'tt-followers' }
]);

/** TikTok account type: his choice, set out side by side (no recommendation). */
export const ACCOUNT_TYPES = Object.freeze({
  personal: { name: 'Personal', points: ['Bio link at 1,000 followers.', 'Links on posts: only with TikTok\'s "Advanced Access" (see the note below).', 'The general music library and the Commercial Music Library.', 'Creator Rewards possible later (TikTok\'s rules: 10,000 followers, 100,000 video views in the last 30 days, videos at least one minute long).'] },
  business: { name: 'Business', points: ['Bio link once TikTok verifies your business (no follower minimum).', 'Links on posts: TikTok\'s page names verified business accounts (see the note below).', 'The Commercial Music Library only.', 'No Creator Rewards: TikTok says business accounts are not eligible.'] },
  lines: [
    { id: 'tt-account-advice', text: 'TikTok says anyone whose main goal is promoting a business should use a business account.', status: C, sources: ['tt-accounts'] },
    { id: 'tt-account-switch', text: 'TikTok advises against switching back and forth: business verification is not kept, and you would verify again.', status: C, sources: ['tt-accounts'] },
    /* R51: TikTok's account-types page (tt-accounts) also names links on posts ("organic conversion anchors") for accounts with
     * Advanced Access or a Verified Business Account. What they are and who gets Advanced Access: no page Tubeline read says. */
    { id: 'tt-account-anchors', text: 'Links on posts ("organic conversion anchors"): TikTok\'s account-types page says accounts with "Advanced Access" or a verified business account can add them. Tubeline does not use them in this plan.',
      status: U, why: 'Tubeline found no TikTok page that says who gets Advanced Access, or whether these links can point at your own link page. Check in the TikTok app.', sources: ['tt-accounts'] },
    { id: 'tt-account-shop', text: 'Whether TikTok Shop affiliate works on a business account.', status: U, why: 'Tubeline found no TikTok page that says it either way. Check in the TikTok app before you switch.', sources: ['tt-shop-eligibility', 'tt-accounts'] }
  ]
});

/** What to say in a Short, by what it earns from, and on the link page. These words are also what Studio's checks look for. */
export const DISCLOSE = Object.freeze({
  affiliate: { title: 'A Short that earns from an affiliate link (paid link)', lines: [
    { id: 'aff-say', head: 'Say it, early', say: 'I earn a commission if you buy it.',
      text: 'Before or as the product is first mentioned. No words about a link in this line, so it works wherever you post; say where the link is in its own line, below. Tubeline\'s captions are drawn from the narration, so the spoken line is on screen at the same moment. The FTC says a disclosure both on screen and spoken is better; the description alone is easily missed.',
      status: C, sources: ['ftc-faq', 'ftc-101'] },
    /* `only.youtube`: the words a YouTube-only owner sees (money.js discloseFor). TikTok's rule is not his rule there. */
    { id: 'aff-name', head: 'Name the product', text: 'Say it out loud or show it on screen: TikTok requires that viewers know the product without opening your profile or a link.',
      status: C, sources: ['tt-bc-policy'],
      only: { youtube: { text: 'Say it out loud or show it on screen, so viewers know what your paid link is for. This is Tubeline\'s suggestion.',
        status: U, why: 'No YouTube page Tubeline read says whether a Short must name the product.', sources: ['yt-paid', 'yt-branded'] } } },
    /* one line per platform, so a one-platform owner sees only his, and each carries its own platform's label */
    { id: 'aff-where', head: 'Say where the link is', platforms: ['youtube'], say: 'The link is on my channel page.',
      text: 'On YouTube the link goes on your channel page, the place viewers can tap it.', status: C, sources: ['yt-profile-links'] },
    { id: 'aff-where-tt', head: 'Say where the link is (TikTok)', platforms: ['tiktok'], say: 'The link is in my bio.',
      text: 'Only once your bio link is on: before that, say nothing about a link on TikTok.', status: C, sources: ['tt-bio'] },
    { id: 'aff-yt-paid', head: 'YouTube upload: "Paid product placement"', platforms: ['youtube'],
      text: 'Tubeline suggests Yes for affiliate Shorts. Yes, plus saying it in the Short, is the safe choice. Tubeline never answers for you.',
      status: U, why: 'YouTube\'s pages do not say whether an affiliate link alone counts.', sources: ['yt-paid', 'yt-branded'] },
    { id: 'aff-tt-commercial', head: 'TikTok post: commercial content', platforms: ['tiktok'],
      text: 'Turn commercial content on and tick Branded content (TikTok labels it "Paid partnership"). The label can\'t be changed after posting: the post would have to be deleted and posted again.',
      status: C, sources: ['tt-commercial', 'tt-bc-policy'] }] },
  own: { title: 'A Short about your own offer', lines: [
    { id: 'own-say', head: 'Say it is yours', say: 'This is my own guide.', text: 'Use your words for your product, and say where it is, as above. The FTC says not to rely on a platform\'s disclosure tool alone; saying it in the Short is Tubeline\'s suggestion.', status: C, sources: ['ftc-101'] },
    { id: 'own-tt', head: 'TikTok post: commercial content', platforms: ['tiktok'], text: 'Turn commercial content on and tick Your brand (TikTok labels it "Promotional content").', status: C, sources: ['tt-commercial'] },
    { id: 'own-yt-paid', head: 'YouTube upload: "Paid product placement"', platforms: ['youtube'], text: 'Whether your own product needs it: Tubeline asks and suggests nothing.',
      status: U, why: 'YouTube\'s pages do not say whether your own product counts.', sources: ['yt-paid', 'yt-branded'] },
    { id: 'yt-ppp-wording', head: 'The words YouTube Studio shows', platforms: ['youtube'],
      text: 'YouTube\'s help pages show this question in two wordings (one is "Yes, my video includes branded content."). Tubeline keeps "Paid product placement". Check the words in YouTube Studio.',
      status: U, why: 'YouTube\'s help pages show two wordings for the same question.', sources: ['yt-paid', 'yt-branded'] }] },
  none: { title: 'A Short that earns from nothing', lines: [
    { id: 'none', head: 'Nothing to say', text: 'No disclosure is needed, and no link words.', status: C, sources: ['ftc-101'] }] },
  hub: { title: 'On your link page', lines: [
    { id: 'hub-paid-label', head: '"Paid link" beside every affiliate link', text: 'The FTC says "affiliate link" alone may not be understood, so say "paid link" too.', status: C, sources: ['ftc-faq', 'ftc-101'] },
    { id: 'hub-amazon-line', head: 'With Amazon links, this exact sentence, clearly shown', say: 'As an Amazon Associate I earn from qualifying purchases.', text: 'Amazon\'s agreement asks for these words.', status: C, sources: ['amz-agreement'] }] },
  never: { title: 'Never', lines: [
    /* R52: the FTC does not rule out "#ad" (Disclosures 101 calls it fine; the FAQ says it would likely be effective). What it asks is
     * that a disclosure in a video that talks is made both on screen and out loud (the Endorsement Guides FAQ, cited first). */
    { id: 'never', head: 'Never', text: 'A disclosure only on your profile page, or "link below". In a Short that talks, do not rely on "#ad" on screen alone: the FTC says on screen and out loud together is more likely to be noticed.', status: C, sources: ['ftc-faq', 'ftc-101', 'tt-bc-policy', 'yt-links'],
      only: { youtube: { sources: ['ftc-faq', 'ftc-101', 'yt-links'] }, tiktok: { sources: ['ftc-faq', 'ftc-101', 'tt-bc-policy'] } } }] }
});

/** The phrases Studio's money-said check looks for (brief section 3). */
export const DISCLOSE_WORDS = Object.freeze({
  affiliate: Object.freeze(['I earn', 'commission', 'paid link', 'I get paid']),
  own: Object.freeze(['my own', 'I made', 'I sell'])
});
/** "affiliate link" alone: may not be understood (FTC). */
export const AFFILIATE_ALONE = 'affiliate link';

/** Your link page (the hub): what it is. A plan plus a draft, not a website builder. */
export const HUB = Object.freeze({
  what: 'One page you own or control, listing your own offer first, then at most 5 paid links, each labelled "Paid link", with the disclosure sentence or sentences at the top.',
  where: 'Any page you control. Keep it separate from the Tubeline guide.',
  draft: 'A list you edit, drawn here as a preview. Copy as text puts it on your clipboard. Nothing is published, downloaded or fetched.',
  maxPaid: 5
});
/** The link page's rules, each with its source keys. */
export const HUB_RULES = Object.freeze([
  { id: 'hub-direct', text: 'Every link goes straight to the product page: no page that redirects automatically, no hidden or disguised addresses, no link shortener that hides that a link goes to Amazon. TikTok also recommends direct links.',
    status: C, sources: ['amz-policies', 'tt-bio'],
    only: { youtube: { text: 'Every link goes straight to the product page: no page that redirects automatically, no hidden or disguised addresses, no link shortener that hides that a link goes to Amazon.', sources: ['amz-policies'] } } },
  { id: 'hub-site', text: 'For Amazon, the page must be named as a "Site" in your Associates application or account, and the click must come straight from it.', status: C, sources: ['amz-policies'] },
  { id: 'hub-third-party', text: 'Whether a third-party "link in bio" service counts as your Amazon Site. A page you own is the safe choice.', status: U, why: 'Amazon\'s terms are silent on it.', sources: ['amz-policies', 'amz-agreement'] },
  { id: 'hub-amzn-to', text: 'Whether Amazon\'s own short links (amzn.to) are fine on your link page. Amazon\'s policy only rules out a shortener that hides that a link goes to Amazon.', status: U, why: 'Amazon\'s pages Tubeline read do not name them.', sources: ['amz-policies'] },
  { id: 'hub-messages', text: 'No paid links by email, text or direct message unless the person asked for them.', status: C, sources: ['amz-policies'] }
]);

/** Amazon Associates (shown with sp-amazon-when, and under "One affiliate program: Amazon Associates"). */
export const PROGRAM_RULES = Object.freeze([
  { id: 'amz-three-sales', text: 'Amazon reviews your application after 3 qualifying sales within the first 180 days; your own orders do not count.', status: C, sources: ['amz-review'] },
  { id: 'amz-500', text: 'For a social media page, Amazon asks for a real following: in most cases at least 500 followers or likes.', status: C, sources: ['amz-review'] },
  { id: 'amz-no-reassess', text: 'Amazon cannot look at an application again once it has been rejected.', status: C, sources: ['amz-review'] }
]);
/** YouTube's rule about channels made only for affiliate links. */
export const CHANNEL_RULES = Object.freeze([
  { id: 'yt-affiliate-spam', text: 'YouTube says posting affiliate content excessively, on a channel made just for it, may break its spam rules. Make Shorts worth watching first; the link comes second.', status: C, sources: ['yt-external-links'] }
]);

/** Words for the Money route's sections (brief 1a, 1d, 1e, 1g). */
export const MONEY_WORDS = Object.freeze({
  principle: 'One link page, linked from every place viewers can tap. Your Shorts say where it is.',
  otherProgram: 'Tubeline has checked only Amazon Associates\' rules. Read your program\'s own terms.',
  offerFees: 'Payment and shop services have their own fees and rules. Tubeline has not checked them.',
  kinds: Object.freeze({ own: 'My own small offer', affiliate: 'One affiliate program', '': 'Not decided yet' }),
  programs: Object.freeze({ amazon: 'Amazon Associates', other: 'Other' }),
  noAmazonRates: 'Tubeline shows no commission rates: read them in your own Associates account.',
  noRates: 'No first-party page gives a views-to-click or click-to-sale rate for short videos, so Tubeline shows none and predicts none.'
});
