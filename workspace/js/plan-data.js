/* Tubeline workspace: the Shorts plan's content (Plan > Your 10 weeks). Words only, no logic (logic: js/money.js).
 * docs/WAVE6-BRIEF.md section 2. Owner: builder A. Step ids start with `sp-` and are KEPT FOREVER (saved ticks match them;
 * contracts.js SHORTS_STEP_ID); week numbers run 1..10 with no gaps; the page reads the count from here.
 *
 * Step: { id, t, why, how: [2 to 4 lines], time, cost, go, platforms?, route?, onlyIf?, seen?, src?, waits?, only? }
 *   go: a workspace link ('#/...') or 'Outside Tubeline: YouTube Studio' / 'Outside Tubeline: the TikTok app'
 *   platforms: omitted = all; route: true = on the Money route checklist; onlyIf: 'amazon'; seen: a hint key ('uploads')
 *   src: the source keys (money-data.js SOURCES) of the rules its why and how state; the sentence names the source in words too.
 *   waits: a milestone the step waits for ('tt-1000': 1,000 TikTok followers). Before it is reached the step is "waiting", never
 *          "catch up" (money.js stepState decides; the step says "Not yet: 286 of 1,000 ..." with the number's source).
 *   only: { youtube?: { t?, why?, how? }, tiktok?: {...} }: the words for an owner who posts on that platform only (R51). The base
 *          words are for both. money.js stepText(doc, step) applies them; every screen shows a step through it.
 * intro / sub and introOnly / subOnly: the same for the page's intro and subtitle (money.js planWords).
 * Money route sections (deep links #/plan?tab=money&sec=...): link, places, say, hub, offer, checks.
 * Nothing here promises an amount: the plan earns from paid links and one small offer, and a month's result is his own numbers.
 */
const MONEY = '#/plan?tab=money', OUT_YT = 'Outside Tubeline: YouTube Studio', OUT_TT = 'Outside Tubeline: the TikTok app';
const s = (id, t, time, cost, go, why, how, more = {}) => ({ id, t, why, how, time, cost, go, ...more });
const POST_WHY = 'Posting at the pace you chose is what gives the rest of the plan something to measure.';
const post = (n, how, more = {}) => s(`sp-post-w${n}`, "Post this week's Shorts", 'included', '$0', '#/publishing', POST_WHY, how, { seen: 'uploads', ...more });

export const PLAN = {
  intro: 'Ten weeks of Shorts and TikToks, aimed at one thing: a month where your videos earn more than they cost. View pay is out of reach for short videos this soon (YouTube\'s Shorts ad share needs 1,000 subscribers and 10 million Shorts views in 90 days, and TikTok\'s Creator Rewards needs 10,000 followers and 100,000 video views in the last 30 days), so this plan earns from paid links and one small offer of your own. It is Tubeline\'s suggestion, not a promise: nobody can tell you what a month will earn.',
  /* R51: an owner who posts on one platform reads only that platform's rule (the sources are the same pages) */
  introOnly: {
    youtube: 'Ten weeks of YouTube Shorts, aimed at one thing: a month where your videos earn more than they cost. View pay is out of reach for Shorts this soon (YouTube\'s Shorts ad share needs 1,000 subscribers and 10 million Shorts views in 90 days), so this plan earns from paid links and one small offer of your own. It is Tubeline\'s suggestion, not a promise: nobody can tell you what a month will earn.',
    tiktok: 'Ten weeks of short TikToks, aimed at one thing: a month where your videos earn more than they cost. View pay is out of reach for short videos this soon (TikTok\'s Creator Rewards needs 10,000 followers and 100,000 video views in the last 30 days), so this plan earns from paid links and one small offer of your own. It is Tubeline\'s suggestion, not a promise: nobody can tell you what a month will earn.'
  },
  /** The intro for a list of platforms (views/plan.js asks for it; money.js planWords uses the same): one platform: its own words. */
  introFor(platforms) { const p = Array.isArray(platforms) && platforms.length === 1 ? platforms[0] : ''; return (p && this.introOnly[p]) || this.intro; },
  introSrc: ['yt-ypp', 'tt-rewards'],
  sub: 'Short vertical videos for YouTube Shorts and TikTok, earning from paid links and one small offer of your own.',
  subOnly: {
    youtube: 'Short vertical videos for YouTube Shorts, earning from paid links and one small offer of your own.',
    tiktok: 'Short vertical videos for TikTok, earning from paid links and one small offer of your own.'
  },
  phases: [
    { name: 'Link ready, first Shorts', sub: 'Your link can be tapped before the first Short that mentions it.', weeks: [
      { n: 1, title: 'Your money route', goal: 'One money link chosen, a page for it, and a place viewers can tap it.', steps: [
        s('sp-pick-link', 'Pick your one money link: your own small offer or one affiliate program', '30 min', '$0', MONEY + '&sec=link',
          'One link is easy to say in every Short, and easy to check when you add up a month.',
          ['Choose "My own small offer", "One affiliate program" or "Not decided yet" under Your money link.',
            'Pick something your Shorts already talk about, so mentioning it is natural.',
            'An affiliate program: read its own terms. Tubeline has checked only Amazon Associates\' rules.'],
          { route: true }),
        s('sp-hub', 'Make your link page: one page you control, with your offer and paid links', '1 hour', '$0 to make; hosting depends on where you put it', MONEY + '&sec=hub',
          'Links in Shorts descriptions can\'t be tapped (YouTube\'s help page), so your Shorts send people to one page that holds your links.',
          ['Draft it under Link page: your own offer first, then at most 5 paid links, each labelled "Paid link".',
            'Put it on any page you own or control, and type its address under Your money link.',
            'Every link goes straight to the product page: no automatic redirects, no shortener that hides where it goes (Amazon\'s policies).'],
          { route: true, src: ['yt-links', 'amz-policies'],
            only: { tiktok: { why: 'Tubeline found no TikTok page saying links in captions can be tapped, so your TikToks send people to one page that holds your links: your bio link, once it is on.' } } }),
        s('sp-advanced', "Turn on YouTube's advanced features", '15 min', '$0', OUT_YT,
          'YouTube\'s related video link needs advanced features (YouTube\'s help page), and the plan uses it in week 3.',
          ['In YouTube Studio on a computer: Settings > Channel > Feature eligibility.',
            'Verify your phone number first, then the ID or video check if YouTube offers it (it is not offered to every creator).',
            'Otherwise YouTube decides from your channel\'s history; its help page says most active channels already qualify.'],
          { platforms: ['youtube'], route: true, src: ['yt-related', 'yt-features-get', 'yt-features'] }),
        s('sp-yt-link', 'Put your link page as link 1 on your channel page, then tap it on a phone', '15 min', '$0', OUT_YT,
          'Your channel page\'s links can be tapped, and the first one shows next to Subscribe (YouTube\'s help page).',
          ['In YouTube Studio: Customization > Profile > Links > Add link. Put your link page first.',
            'Open your channel in the YouTube app on a phone and tap the link.',
            'If it can\'t be tapped, check advanced features: YouTube\'s pages disagree on whether channels without them get tappable links.'],
          { platforms: ['youtube'], route: true, src: ['yt-profile-links', 'yt-links', 'yt-features'] }),
        s('sp-tt-account', 'Choose your TikTok account type: personal or business', '15 min', '$0', MONEY + '&sec=places',
          'The account type decides when your bio link turns on and which music you can use (TikTok\'s help pages).',
          ['Read the two side by side under Where your link can be tapped: the choice is yours.',
            'Personal: bio link at 1,000 followers. Business: bio link once TikTok verifies the business, but only the Commercial Music Library.',
            'Whether TikTok Shop affiliate works on a business account is not confirmed: check in the TikTok app before you switch.'],
          { platforms: ['tiktok'], route: true, src: ['tt-bio', 'tt-accounts'] }),
        s('sp-ideas', 'Save 10 ideas in Research that fit your money link', '45 min', '$0', '#/research?tab=ideas',
          'Shorts about your link\'s topic let you mention it naturally, without turning every Short into an advert.',
          ['Open Research > Ideas and save 10 that sit near your product or offer.',
            'Keep a few that earn from nothing: not every Short needs to sell.',
            'Each idea needs a hook that works in the first 2 seconds.'])] },
      { n: 2, title: 'First Shorts, said honestly', goal: 'Your first Shorts out, each one answering what it earns from.', steps: [
        s('sp-first-short', 'Make your first Short in Studio: three takes, approve one', '1 to 2 hours', '$0 in the demo', '#/studio',
          'Three takes of the same idea show you which opening holds people before you spend more time on it.',
          ['Start a project from one of your saved ideas.',
            'Answer "What this Short earns from" beside the title and description.',
            'Read the final checks, then approve the take you like.']),
        post(2, ['Send your approved takes from Publishing, at your own pace.',
          'Answer every question on the review screen; nothing goes out without your approval.']),
        s('sp-money-line', 'On one Short that mentions your product, say the money line and name the product', '20 min', '$0', MONEY + '&sec=say',
          'The FTC says a disclosure both spoken and on screen is better, and TikTok needs viewers to know the product without opening a link.',
          ['Say it early, before or as the product comes up: "I earn a commission if you buy it." (no link words, so it works on TikTok too)',
            'Name the product out loud or on screen.',
            'Say where the link is: "The link is on my channel page." (TikTok: "in my bio", only once your bio link is on.)'],
          { route: true, src: ['ftc-faq', 'tt-bc-policy'],
            only: {
              youtube: { why: 'The FTC says a disclosure both spoken and on screen is better than one in the description alone.',
                how: ['Say it early, before or as the product comes up: "I earn a commission if you buy it." (no link words in it)',
                  'Name the product out loud or on screen, so viewers know what the link is for.',
                  'Say where the link is: "The link is on my channel page."'] },
              tiktok: { how: ['Say it early, before or as the product comes up: "I earn a commission if you buy it." (no link words in it)',
                'Name the product out loud or on screen.',
                'Say "The link is in my bio." only once your bio link is on; before that, say nothing about a link.'] } } }),
        s('sp-labels', 'Answer the disclosure questions on every upload', '5 min a Short', '$0', '#/publishing',
          'TikTok requires its commercial content setting on a post that earns you money, and its label can\'t be changed after posting (TikTok\'s help page).',
          ['YouTube: answer "Paid product placement". Tubeline suggests Yes for affiliate Shorts (not confirmed whether YouTube requires it) and never answers for you.',
            'TikTok: commercial content on; tick Branded content for an affiliate link, Your brand for your own offer.',
            'The FTC says not to rely on a platform\'s label alone: say it in the Short too.'],
          { route: true, src: ['tt-commercial', 'yt-paid', 'ftc-101'],
            only: {
              youtube: { why: 'YouTube asks about paid product placement on every upload, and the FTC says not to rely on a platform\'s label alone.',
                how: ['Answer "Paid product placement" on every upload. Tubeline suggests Yes for affiliate Shorts (not confirmed whether YouTube requires it) and never answers for you.',
                  'The FTC says not to rely on a platform\'s label alone: say it in the Short too.'] },
              tiktok: { how: ['Turn commercial content on; tick Branded content for an affiliate link, Your brand for your own offer.',
                'The label can\'t be changed after posting.',
                'The FTC says not to rely on a platform\'s label alone: say it in the Short too.'] } } })] },
      { n: 3, title: 'A hub Short and a rhythm', goal: 'One Short that explains your offer, linked from your other Shorts.', steps: [
        s('sp-hub-short', 'Make one hub Short: what your offer or product is, and where the link is', '1 to 2 hours', '$0', '#/research?tab=ideas',
          'One Short that explains your offer gives every other Short a place to point to.',
          ['Pick or write an idea that shows the product in use in the first 2 seconds.',
            'Say what it is, who it is for, and where the link is.',
            'Answer "What this Short earns from" and say the money line.']),
        s('sp-related', "Point your other Shorts at the hub Short with YouTube's related video link (needs advanced features)", '15 min', '$0', OUT_YT,
          'The related video link can be tapped and shows under your name, but it can only open your own Shorts or videos (YouTube\'s help page).',
          ['In YouTube Studio, open each Short\'s details and choose your hub Short as its related video.',
            'Say in the Short: "Tap the link under my name for my full list."',
            'No advanced features yet? This waits until YouTube turns them on.'],
          { platforms: ['youtube'], route: true, src: ['yt-related'] }),
        post(3, ['Keep to your pace; one more Short beats a late perfect one.',
          'Answer what each Short earns from before you send it.']),
        s('sp-clean-file', "Post to TikTok from Tubeline's own file, never from a download that shows another app's mark", '5 min', '$0', '#/studio',
          'Tubeline\'s own file is your original, with nothing from another app drawn on it.',
          ['Make the file in Studio, then post that file: open the approved take, find Video file, and press Make the video file.',
            'Press Save to this computer, find the file where your browser saves files, move it to your phone (AirDrop works), and pick it in the TikTok app. Never upload a copy saved from another app with its mark on it.'],
          /* R64: the demo's how-to (money.js stepText shows it in the demo): the demo's file is for watching only */
          { platforms: ['tiktok'], howDemo: ['Make the file in Studio: open the approved take, find Video file, and press Make the video file. Then press Watch the file to see it.',
            'This is the demo, so the file is for watching only and is not saved to your computer. In your own workspace, you save it there, move it to your phone (AirDrop works), and pick it in the TikTok app. Never upload a copy saved from another app with its mark on it.'] })] }
    ] },
    { name: 'Rhythm, an offer of your own, the first money check', sub: 'Enough Shorts out to compare, then something of your own to sell.', weeks: [
      { n: 4, title: 'Your baseline', goal: 'Enough Shorts out to compare, and one experiment running.', steps: [
        post(4, ['A baseline needs Shorts at the same age: keep posting at your pace.',
          'Live compares them at 1 hour, 24 hours and 7 days.']),
        s('sp-baseline', "Open Live's 24-hour comparison and note the middle value", '20 min', '$0', '#/live',
          'Your own middle value is the fair yardstick for every later Short; another channel\'s numbers are not.',
          ['Open Live, choose the 24-hour comparison, and write down the middle value.',
            'Live says "Too few to compare" under 3 Shorts: come back after the next one.']),
        s('sp-first-xp', "Create one experiment from RICHARD's readings", '15 min', '$0', '#/live',
          'Changing one thing at a time is the only way to tell what made a difference.',
          ['Open RICHARD\'s readings on Live and pick one to try.',
            'Create the experiment and give it your next Short.',
            'RICHARD\'s readings are estimates, not facts.']),
        s('sp-clicks', "Write down your link page's clicks so far, if the place it lives counts them", '10 min', '$0', MONEY + '&sec=checks',
          'Tubeline does not read your link page or your affiliate account, so the only clicks it can show are the ones you type.',
          ['Look in the place your link page lives, if it counts clicks.',
            'Add the number to a money check (it is optional).',
            'No count there? Leave it empty: an empty box is honest, a guess is not.'],
          { route: true })] },
      { n: 5, title: 'A small offer of your own', goal: 'One small product or service of yours, first on your link page.', steps: [
        s('sp-own-offer', 'Make one small offer of your own (a printable, a template or a short guide)', '3 to 4 hours', '$0 to make; payment services have their own fees', MONEY + '&sec=offer',
          'An offer of your own is priced by you, where a paid link pays a commission that someone else sets.',
          ['Something small you can make in an afternoon, on your Shorts\' topic.',
            'Fill in Your own small offer: name, a one-sentence promise, the price, where people buy it.',
            'Payment and shop services have their own fees and rules: read them before you choose one.'],
          { route: true }),
        s('sp-offer-short', "Make one Short about the offer's topic that names the offer", '1 to 2 hours', '$0', '#/studio',
          'A Short on the offer\'s own topic lets you name it without a sales pitch.',
          ['Answer "My own offer" under What this Short earns from.',
            'Say it is yours ("This is my own guide.") and where it is.']),
        post(5, ['Include the offer Short in this week\'s uploads.',
          'TikTok: commercial content on, Your brand ticked, for the offer Short.'],
          { only: { youtube: { how: ['Include the offer Short in this week\'s uploads.', 'Answer every question on the review screen, as for your other Shorts.'] },
            tiktok: { how: ['Include the offer Short in this week\'s uploads.', 'Commercial content on, Your brand ticked, for the offer Short.'] } } }),
        s('sp-amazon-when', 'Apply to Amazon Associates only when you have about 500 followers and expect 3 real sales within 180 days', '20 min', '$0', MONEY + '&sec=link',
          'Amazon reviews an application after 3 qualifying sales in the first 180 days and cannot look at a rejected one again (Amazon\'s Associates pages).',
          ['Wait until your page has a real following: Amazon says in most cases at least 500 followers or likes.',
            'Name your link page as your Site in the application.',
            'Put Amazon\'s exact sentence on your link page: "As an Amazon Associate I earn from qualifying purchases."'],
          { onlyIf: 'amazon', route: true, src: ['amz-review', 'amz-policies', 'amz-agreement'] })] },
      { n: 6, title: 'First money check', goal: 'Earned and spent for the last 30 days, written down.', steps: [
        post(6, ['Keep to your pace.', 'Look at which Shorts people finished, on Live.']),
        s('sp-money-check-1', 'Money check: the last 30 days', '15 min', '$0', MONEY + '&sec=checks',
          'Earned minus spent, written down, is the only honest answer to "is this working?"; Tubeline shows no forecast.',
          ['Add a money check for the last 30 days.',
            'Earned: from your affiliate dashboard and your own sales. Spent: Tubeline fills in what it charged; add the rest.',
            'It shows earned minus spent for that period, nothing else.'],
          { route: true }),
        s('sp-xp-read', "Read your first experiment's result on Live", '10 min', '$0', '#/live',
          'An experiment only helps once you read its result and decide what to keep.',
          ['Open the experiment on Live and read its result.',
            'Small samples are labelled so: treat them as a hint, not proof.']),
        s('sp-tt-1000', "At 1,000 TikTok followers: add your link page to your bio, and read TikTok Shop's affiliate rules", '15 min', '$0', OUT_TT,
          'A personal TikTok account can add a bio link at 1,000 followers, and TikTok Shop affiliate also starts at 1,000 (TikTok\'s pages).',
          ['Check your follower count in the TikTok app.',
            'Add your link page to your bio and tap it on a phone.',
            'Read TikTok Shop\'s affiliate rules: under 5,000 followers there is a pilot of at least 30 days.'],
          { platforms: ['tiktok'], route: true, src: ['tt-bio', 'tt-shop-eligibility'], waits: 'tt-1000' })] },
      { n: 7, title: 'Faster, and keep or change', goal: 'Three Shorts made in one sitting, and a keep-or-change decision.', steps: [
        s('sp-batch', "Make three Shorts' takes in one sitting", '3 hours', '$0', '#/studio',
          'Making Shorts in a batch keeps your pace on busy weeks.',
          ['Start three projects from saved ideas.',
            'Approve one take of each; send them on the days you choose.']),
        post(7, ['Send the batch at your pace.', 'Answer what each Short earns from.']),
        s('sp-best', 'Study your best Short on Live and plan two more like it', '30 min', '$0', '#/live',
          'Your best Short is the clearest hint of what your viewers want more of.',
          ['Open Live\'s 24-hour comparison and find your best Short.',
            'Note its hook, length and kind, and save two ideas shaped like it.']),
        s('sp-keep-change', 'Keep or change: your topic and your money link', '30 min', '$0', MONEY,
          'Six weeks of your own numbers are enough to decide whether the link fits your viewers.',
          ['Read your money check and your link page\'s clicks, if you have them.',
            'Keep both, or change one of them (not both at once).'])] }
    ] },
    { name: 'Double down and add it up', sub: 'More of what worked, then the month added up.', weeks: [
      { n: 8, title: 'Double down', goal: "This week's Shorts in your best kind, and a second experiment.", steps: [
        post(8, ['Make this week\'s Shorts in your best kind.', 'Keep to your pace.']),
        s('sp-second-xp', 'Create a second experiment (the hook or the cover)', '15 min', '$0', '#/live',
          'The hook and the cover decide whether people stop scrolling, so they are worth testing first.',
          ['Create one experiment on Live: the hook or the cover, not both.',
            'Give it your next Short.']),
        s('sp-window', "Try RICHARD's posting window (an estimate)", '10 min', '$0', '#/live',
          'A posting time is a small change that is easy to try; RICHARD\'s window is an estimate, not a rule.',
          ['Open Posting times on Live.', 'Schedule one Short in the window and compare it at 24 hours.'])
        , s('sp-hub-tidy', 'Tidy your link page: your own offer first, drop links nobody taps', '20 min', '$0', MONEY + '&sec=hub',
          'Fewer, clearer links are easier to choose from, and your own offer is the one you price yourself.',
          ['Put your own offer first.',
            'Remove paid links nobody taps, if the place your page lives counts taps.',
            'Keep "Paid link" beside every affiliate link (the FTC says "affiliate link" alone may not be understood).'],
          { route: true, src: ['ftc-faq'] })] },
      { n: 9, title: 'Hold attention', goal: 'Shorts that hook in 2 seconds and loop back.', steps: [
        post(9, ['Keep to your pace.', 'Make the first 2 seconds count.']),
        s('sp-hook-loop', "Make this week's Shorts pass the hook and loop checks without marking anything fine", 'included', '$0', '#/studio',
          'Studio\'s hook and loop checks look at the first 2 seconds and the last line, where Shorts win or lose people.',
          ['Read the hook check: the first caption by 0.5 s, a short first scene or a question.',
            'Read the loop note: does the last line lead back to the first?']),
        s('sp-offer-short-2', 'Make a second offer Short, shaped like your best Short', '1 to 2 hours', '$0', '#/studio',
          'Your best Short\'s shape, with your offer in it, is the fairest test of the offer.',
          ['Copy the hook style and length of your best Short.',
            'Say it is yours and where it is.']),
        s('sp-later-links', 'See which in-app shopping links you could qualify for next', '15 min', '$0', MONEY + '&sec=places',
          'Shopping links inside the apps can be tapped once you qualify, but their entry rules are far off for a new channel (YouTube\'s and TikTok\'s pages).',
          ['Read the YouTube Shopping and TikTok Shop cards under Where your link can be tapped.',
            'Note what is missing for you; none of it is expected in these 10 weeks.'],
          { route: true, src: ['yt-shop-affiliate', 'yt-ypp-early', 'tt-shop-eligibility'],
            only: {
              youtube: { why: 'Product tags inside YouTube can be tapped once you qualify, but YouTube Shopping\'s entry rules are far off for a new channel (YouTube\'s pages).',
                how: ['Read the YouTube Shopping card under Where your link can be tapped.', 'Note what is missing for you; none of it is expected in these 10 weeks.'] },
              tiktok: { why: 'Product links inside TikTok can be tapped once you qualify, but TikTok Shop\'s entry rules are far off for a new account (TikTok\'s pages).',
                how: ['Read the TikTok Shop card under Where your link can be tapped.', 'Note what is missing for you; none of it is expected in these 10 weeks.'] } } })] },
      { n: 10, title: 'Your first profitable month?', goal: 'The last 30 days added up, and a decision for the next 10 weeks.', steps: [
        post(10, ['Keep to your pace.', 'Answer what each Short earns from.']),
        s('sp-month', 'Add up the last 30 days: earned minus spent', '20 min', '$0', MONEY + '&sec=checks',
          'Your own numbers are the answer to the plan\'s question; Tubeline adds them up and predicts nothing.',
          ['Add a money check for the last 30 days, with earned and spent.',
            'It shows "Profitable: yes" or "Profitable: not yet" for that period.'],
          { route: true }),
        s('sp-decide', 'Decide: keep going, change the offer, or change the niche once', '30 min', '$0', '#/plan',
          'One change at a time tells you what made the difference.',
          ['Read your money checks and your best Shorts on Live.',
            'Choose one: keep going, change the offer, or change the niche once.']),
        s('sp-next-10', 'Plan your next 10 weeks', '30 min', '$0', '#/plan',
          'A new 10 weeks starts from what you learned, not from zero.',
          ['Write down what you keep and what you change.',
            'Start over under Plan settings when you are ready (your money checks stay).'])] }
    ] }
  ]
};
