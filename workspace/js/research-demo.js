/* Research demo data (builder C). Everything here is made up for the demo: the channels do not exist and no network is used.
 * Every sentence the Research page shows is one of three kinds, and the builders below return it with what it rests on:
 *   answer     the owner's own answer, quoted exactly as Settings shows it (fieldValue / formatLabel in richard.js);
 *   fact       something anyone can check on the same screen (a title, a date, a count of words in the listed titles);
 *   sample     a hand-written sample idea from js/samples/, labelled as one.
 * - nicheModel(profile)   -> the demo's own subject lists for one of the sample niches (used only for the made-up channels).
 * - demoResearch(profile) -> a research() patch: 14 made-up channels, ranked by a formula worked out from numbers on screen.
 *                            Only for the niches the demo has samples for; a typed niche gets no made-up channels.
 * - channelInsights()     -> what the channel drawer says: counts of words in the listed titles, nothing more.
 * - generateIdeas()       -> five hand-written sample ideas picked for the answers; ideaLines() says only what is literally true.
 * - selfCheck()           -> a verification helper (not UI): runs many setups and returns every claim that is not checkable.
 * Rules kept from docs/PROVIDERS.md: other channels' public data is kept at most 30 days; retention, impressions and
 * demographics are never shown.
 */
import { fieldValue, formatLabel } from './richard.js';
import { SAMPLES, SAMPLE_NICHES, sampleNicheFor, sampleById } from './samples/index.js';
export { SAMPLES, SAMPLE_NICHES, sampleNicheFor, sampleById };

const DAY = 864e5;
export const WINDOW_DAYS = 90;
export const KEEP_DAYS = 30;
export const MIN_UPLOADS = 4;          // fewer public uploads than this in the window: not enough evidence to rank

/* ---------- seeded randomness ---------- */
export function hashStr(s) { let h = 2166136261 >>> 0; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const between = (r, lo, hi) => lo + r() * (hi - lo);
function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const uniq = (a) => [...new Set(a)];
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
const bare = (s) => String(s).replace(/^(a|an|the|your)\s+/i, '');   // 'a soap bubble' -> 'soap bubble' after 'The'
/* plural or not, from the head noun: 'the rings of Saturn' -> rings (plural), 'a soap bubble' -> singular, 'baking soda and vinegar' -> plural */
const SING_S = /^(physics|mathematics|news|economics|gymnastics|politics|ethics|athletics|series|species|chess|gas|bus|glass|grass|lens|status|virus|cactus|octopus|bonus|census|campus|canvas|atlas|iris|analysis|basis|crisis|thesis|oasis|this|pass)$/;
const isPl = (s) => {
  const t = String(s).trim();
  if (/\s(and|&)\s/i.test(t)) return true;
  if (/^(a|an|one|this|that)\s/i.test(t)) return false;
  const head = bare(t).split(/\s(?:of|in|on|from|for|with|at|to|by|under|without|after|before)\s/i)[0];
  const w = (head.split(/\s+/).pop() || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!w || SING_S.test(w)) return false;
  if (/^(people|children|men|women|teeth|feet|mice|geese|data|police|cattle)$/.test(w)) return true;
  return /s$/.test(w) && !/(ss|us|is)$/.test(w);
};
const isAre = (s) => isPl(s) ? 'Are' : 'Is';
const median = (xs) => { const a = xs.slice().sort((x, y) => x - y), m = a.length >> 1; return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : 0; };
const sig3 = (n) => { if (n < 1000) return Math.round(n); const p = Math.pow(10, Math.floor(Math.log10(n)) - 2); return Math.round(n / p) * p; }; // YouTube rounds public subscriber counts
const q = (s) => `“${s}”`;

/* ---------- subject families: matched against the owner's own words (niche and each subtopic) ----------
 * k: plain label (shown only for neighbouring topics, never as the owner's answer); g: groups, used to decide whether a
 * subtopic's family belongs with the niche; m: words that select it; s: everyday subjects; n: words for made-up channel names. */
const FAM = [
  // science
  { k: 'physics', g: ['science'], m: /physic|\bforces?\b|\bmagnet/i, s: ['ice', 'a soap bubble', 'static electricity', 'a spinning top', 'echoes', 'a magnet', 'a pendulum', 'a rainbow', 'a slinky', 'a boomerang', 'a paper plane', 'a pulley', 'a siphon', 'a gyroscope', 'a yo-yo', 'a seesaw', 'a pinhole camera', 'a kaleidoscope', 'a tuning fork', 'a spinning coin', 'a magnifying glass', 'a compass needle', 'a vacuum flask', 'a rubber band', 'surface tension', 'a hot air balloon', 'a lever', 'a playground swing', 'a falling feather', 'a prism'], n: ['Pendulum', 'Prism'] },
  { k: 'biology', g: ['science'], m: /biolog|microb|germs?\b|genes?\b|\bcells?\b/i, s: ['gut bacteria', 'a yawn', 'goosebumps', 'tardigrades', 'hiccups', 'your sense of smell', 'mould'], n: ['Petri', 'Microscope'] },
  { k: 'chemistry', g: ['science', 'food'], m: /chemi|reaction|\bacids?\b|molecul/i, s: ['baking soda and vinegar', 'a red cabbage colour test', 'rust', 'soap', 'caramel', 'bread dough rising', 'fizzy drinks', 'invisible lemon ink', 'salt crystals', 'a browning apple', 'an acid-base colour change', 'acid and base test strips', 'a sugar crystal', 'elephant toothpaste', 'homemade slime', 'copper coins turning green', 'curdled milk', 'rock candy', 'bath bombs', 'tarnished silver', 'a lemon battery'], n: ['Fizz', 'Beaker', 'Litmus'] },
  { k: 'space', gen: 'space', g: ['science', 'space'], m: /\bspace\b|astro|planet|\bstars?\b|cosm|galax|universe|\bmoon/i, s: ['the Moon', 'a sunset on Mars', 'a neutron star', 'the space station', 'a comet tail', 'the rings of Saturn'], n: ['Orbit', 'Comet'] },
  { k: 'the human body', g: ['science', 'health'], m: /human body|\bbody\b(?! language)|anatom|\borgans?\b/i, s: ['your eyes in the dark', 'muscle cramps', 'a sneeze', 'your heartbeat', 'brain freeze', 'fingerprints'], n: ['Pulse'] },
  { k: 'weather', g: ['science'], m: /weather|climate|storms?\b|\bclouds?\b/i, s: ['lightning', 'a single raindrop', 'fog', 'the smell of rain', 'hailstones', 'a heatwave'], n: ['Barometer'] },
  { k: 'inventions', g: ['science', 'history', 'tech'], m: /invent|engineer|machines?\b/i, s: ['the zip', 'the light bulb', 'the bicycle', 'velcro', 'the refrigerator', 'the printing press'], n: ['Patent'] },
  { k: 'kitchen experiments', g: ['science', 'food', 'home'], m: /kitchen (experiment|science|lab)/i, s: ['a homemade lava lamp', 'an egg in a bottle', 'a cloud in a jar', 'invisible lemon ink', 'a red cabbage colour test', 'baking soda and vinegar', 'a balloon rocket', 'a sugar crystal', 'a lemon battery', 'a raisin dance', 'an ice tower', 'a walking water rainbow', 'a potato clock', 'a floating egg', 'a bag of homemade ice cream'], n: ['Kitchen', 'Bench'] },
  { k: 'bicycles', narrow: true, g: ['science', 'home', 'tech'], m: /bicycl|\bbikes?\b|cycling/i, s: ['a bicycle chain', 'bicycle gears', 'a bike pump', 'a flat tyre', 'bicycle brakes', 'a freewheel hub', 'bicycle spokes', 'a derailleur'], n: ['Spoke', 'Sprocket'] },
  { k: 'at-home experiments', mod: true, g: ['science', 'home'], m: /experiment|\bdemos?\b|at-home|at home|\bdiy\b|hands-on/i, s: ['a cloud in a jar', 'a balloon rocket', 'a homemade lava lamp', 'a paper-clip compass', 'an egg in a bottle', 'a straw oboe', 'a water-powered fountain', 'a homemade periscope', 'a marble run', 'a paper bridge', 'a homemade barometer', 'a rubber band guitar', 'a walking water rainbow', 'a raisin dance', 'a floating egg'], n: ['Tinker', 'Bench'] },
  { k: 'everyday science', gen: 'science', g: ['science'], m: /scien/i, s: ['the colour of the sky', 'a cup of tea cooling', 'a candle flame', 'a bouncing ball', 'a mirror', 'a shadow', 'a squeaky door', 'a foggy bathroom mirror', 'a creaky floorboard', 'a frozen puddle', 'a dripping tap', 'a glow stick', 'wet sand', 'a drying puddle', 'a sticky note', 'a rubber duck', 'a paper cut', 'a warm car seat', 'a fizzy tablet'], n: ['Curious', 'Question'] },
  { k: 'kitchen', mod: true, g: ['food', 'science', 'home'], m: /kitchen|cook|culinar/i, s: ['a microwave oven', 'an egg', 'a cast-iron pan', 'ice cubes', 'a kettle', 'popcorn', 'table salt', 'a pressure cooker', 'a toaster', 'whipped cream', 'a boiled egg', 'frozen peas', 'a non-stick pan', 'a salad spinner', 'a rolling pin', 'a teabag', 'a jar lid that will not open'], n: ['Kitchen', 'Stovetop'] },
  // space
  { k: 'black holes', g: ['space'], m: /black hole/i, s: ['the edge of a black hole', 'spaghettification', 'the first black hole photo', 'a coin-sized black hole'], n: ['Horizon'] },
  { k: 'space missions', g: ['space', 'history'], m: /mission|rocket|nasa|launch/i, s: ['a rocket launch', 'the Apollo computer', 'Voyager 1', 'a spacesuit'], n: ['Launchpad'] },
  { k: 'telescopes', g: ['space'], m: /telescop|observator/i, s: ['a backyard telescope', 'the James Webb telescope', 'a telescope mirror'], n: ['Lens'] },
  { k: 'life beyond Earth', g: ['space'], m: /alien|life beyond|extraterr/i, s: ['the ocean on Europa', 'a radio signal from space', 'Martian soil'], n: ['Signal'] },
  // history
  { k: 'the ancient world', g: ['history'], m: /ancient|\brom(e|an)|egypt|greek/i, s: ['a Roman breakfast', 'the pyramid builders', 'Greek fire', 'an ancient market', 'a Roman road'], n: ['Forum', 'Amphora'] },
  { k: 'medieval life', mod: true, g: ['history'], m: /mediev|middle ages|knights?\b/i, s: ['medieval toothbrushes', 'a knight\'s armour', 'a plague doctor\'s mask', 'a village feast', 'a monk\'s library', 'a blacksmith', 'a jousting tournament', 'a scriptorium', 'a pilgrim\'s badge', 'a falconer', 'a market charter', 'a medieval bakery', 'a wax seal', 'a medieval calendar', 'a herb garden', 'a stained glass window', 'medieval spoons', 'a town crier', 'a guild workshop', 'a medieval map', 'medieval shoes', 'a manor kitchen', 'a medieval inn'], n: ['Longbow', 'Manor'] },
  { k: 'castles', g: ['history'], m: /castle|fortress|\bforts?\b/i, s: ['a castle toilet', 'a moat', 'a drawbridge', 'arrow slits', 'a siege tower', 'a spiral staircase', 'a castle kitchen', 'a murder hole', 'a castle well', 'a portcullis', 'a gatehouse', 'a dungeon', 'a trebuchet', 'a great hall', 'a castle chapel', 'curtain walls', 'battlements', 'a castle garden', 'a castle bedroom', 'castle windows', 'a castle library', 'a castle bakery'], n: ['Rampart', 'Moat', 'Keep'] },
  { k: 'wars and battles', g: ['history'], m: /\bwars?\b|battle|militar|sieges?\b/i, s: ['war pigeons', 'a soldier\'s ration', 'a trench', 'a battle map', 'a ceasefire', 'a siege engine', 'a medieval siege camp', 'siege tunnels'], n: ['Banner'] },
  { k: 'empires', g: ['history'], m: /empire|kingdom|dynast/i, s: ['the Mongol postal system', 'a Silk Road inn', 'a royal court', 'a lost capital'], n: ['Crown'] },
  { k: 'daily life in the past', g: ['history'], m: /daily life|everyday life|in the past/i, s: ['Victorian street food', 'a Tudor bath', 'a 1920s kitchen', 'a candle-lit evening'], n: ['Parlour'] },
  { k: 'mysteries', g: ['history', 'crime'], m: /myster|unsolved|vanish/i, s: ['a missing ship', 'an unread script', 'a buried library', 'a vanished colony'], n: ['Riddle'] },
  { k: 'forgotten people', g: ['history'], m: /forgotten|biograph/i, s: ['a forgotten inventor', 'a lighthouse keeper\'s diary', 'a court jester', 'a code breaker'], n: ['Portrait'] },
  { k: 'history', gen: 'history', g: ['history'], m: /histor/i, s: ['the first clocks', 'paper money', 'glass windows', 'an old map', 'the first postage stamp', 'the first umbrella', 'the first library', 'the first dictionary', 'the first cookbook', 'the first street lights', 'the first eyeglasses', 'the first calendar', 'the first public clock', 'the first toothbrush', 'the first shop window'], n: ['Almanac', 'Chronicle'] },
  // money
  { k: 'budgeting', g: ['money'], m: /budgeting|\bbudgets?\b(?!\s*(travel|trip|backpack))/i, s: ['a monthly budget', 'a grocery bill', 'subscriptions', 'a spending tracker'], n: ['Ledger'] },
  { k: 'saving', g: ['money'], m: /saving|save money|frugal|thrift/i, s: ['an emergency fund', 'a no-spend week', 'cash envelopes', 'impulse buys'], n: ['Piggy'] },
  { k: 'debt', g: ['money'], m: /\bdebt|\bloans?\b|credit/i, s: ['a credit card bill', 'a student loan', 'a credit score', 'buy now pay later'], n: ['Balance'] },
  { k: 'investing', g: ['money'], m: /invest|stocks?\b|index fund|retire/i, s: ['an index fund', 'compound interest', 'a pension', 'a first share'], n: ['Compound'] },
  { k: 'side income', g: ['money'], m: /side hustle|side income|freelanc/i, s: ['a weekend side gig', 'freelance invoices', 'selling old things online'], n: ['Hustle'] },
  { k: 'taxes', g: ['money'], m: /\btax/i, s: ['a tax return', 'tax brackets', 'a receipt box'], n: ['Receipt'] },
  { k: 'personal finance', gen: 'money', g: ['money'], m: /financ|\bmoney\b/i, s: ['a payslip', 'bank fees', 'a money diary', 'price checking', 'a savings account'], n: ['Penny', 'Ledger'] },
  // tech
  { k: 'gadgets', g: ['tech'], m: /gadget|devices?\b|hardware/i, s: ['a smart speaker', 'wireless earbuds', 'a phone charger', 'a smartwatch'], n: ['Gadget'] },
  { k: 'AI', g: ['tech'], m: /\bai\b|artificial intel|machine learn/i, s: ['a chatbot', 'a self-driving car', 'face unlock', 'a spam filter'], n: ['Neuron'] },
  { k: 'the internet', g: ['tech'], m: /internet|\bweb\b|wifi|wi-fi/i, s: ['wifi', 'a web address', 'undersea cables', 'a password'], n: ['Packet'] },
  { k: 'phones', g: ['tech'], m: /phones?\b|smartphone|mobile/i, s: ['a phone battery', 'a phone camera', 'a SIM card', 'a touchscreen'], n: ['Pocket'] },
  { k: 'online safety', g: ['tech', 'crime'], m: /online safety|security|privacy|hack/i, s: ['phishing emails', 'two-step sign-in', 'a fake online shop', 'public wifi'], n: ['Shield'] },
  { k: 'tech', gen: 'tech', g: ['tech'], m: /\btech|software|computer|coding|programm/i, s: ['a computer chip', 'an app update', 'a keyboard layout', 'the cloud'], n: ['Circuit', 'Byte'] },
  // crime
  { k: 'unsolved cases', gen: 'crime', g: ['crime'], m: /crime|cold case|detective|unsolved case/i, s: ['a cold case file', 'a fingerprint', 'an alibi', 'a ransom note'], n: ['Casefile'] },
  { k: 'heists', g: ['crime'], m: /heist|robber|theft/i, s: ['a museum heist', 'a bank vault', 'a stolen painting', 'a train robbery'], n: ['Vault'] },
  { k: 'scams', g: ['crime'], m: /scam|fraud|swindl/i, s: ['a fake lottery win', 'a pyramid scheme', 'a forged painting', 'a phone scam'], n: ['Swindle'] },
  { k: 'famous trials', g: ['crime'], m: /trials?\b|court|\blaw\b/i, s: ['a courtroom sketch', 'a jury', 'a famous verdict'], n: ['Gavel'] },
  { k: 'disappearances', g: ['crime'], m: /disappear|missing/i, s: ['a missing hiker', 'a ghost ship', 'a vanished pilot'], n: ['Lantern'] },
  // psychology and self
  { k: 'habits', g: ['psychology', 'self'], m: /habit|routine|discipline/i, s: ['a morning routine', 'a habit tracker', 'the two-minute rule', 'phone checking'], n: ['Habit'] },
  { k: 'thinking traps', g: ['psychology'], m: /thinking|bias|decision/i, s: ['the first price you see', 'a lucky streak', 'a gut feeling', 'a crowd\'s opinion'], n: ['Mindful'] },
  { k: 'relationships', g: ['psychology'], m: /relationship|friend|\blove\b/i, s: ['small talk', 'a first impression', 'a group chat', 'an apology'], n: ['Kindred'] },
  { k: 'emotions', g: ['psychology'], m: /emotion|feeling|anger|anxiety|happi/i, s: ['boredom', 'nostalgia', 'stage fright', 'a bad mood'], n: ['Feeling'] },
  { k: 'sleep', g: ['psychology', 'health'], m: /sleep|dream/i, s: ['a power nap', 'dreams', 'a sleepless night', 'an alarm clock'], n: ['Pillow'] },
  { k: 'famous experiments', g: ['psychology'], m: /famous experiment/i, s: ['the marshmallow test', 'a placebo', 'the bystander effect', 'a memory test'], n: ['Mind'] },
  { k: 'psychology', gen: 'psychology', g: ['psychology'], m: /psycholog/i, s: ['first impressions', 'a waiting room', 'a to-do list you never finish', 'a crowded lift'], n: ['Mind', 'Inner'] },
  { k: 'body language', g: ['psychology'], m: /body language|gesture/i, s: ['a handshake', 'eye contact', 'crossed arms', 'a fake smile'], n: ['Gesture'] },
  { k: 'productivity', g: ['self'], m: /productiv|\bfocus|time manag/i, s: ['a to-do list', 'a focus timer', 'a cluttered desk', 'an inbox'], n: ['Focus'] },
  { k: 'study tips', g: ['self'], m: /\bstudy|exam|revision/i, s: ['flashcards', 'a study plan', 'exam nerves', 'note-taking'], n: ['Notebook'] },
  { k: 'motivation', gen: 'self', g: ['self'], m: /motivat|mindset|self-improv|career/i, s: ['a Monday morning', 'a new goal', 'a setback', 'a mentor'], n: ['Summit'] },
  { k: 'morning routines', g: ['self'], m: /morning/i, s: ['a 5 am alarm', 'a morning walk', 'a slow breakfast'], n: ['Sunrise'] },
  // geography and travel
  { k: 'countries', g: ['geography', 'travel'], m: /countr|nations?\b|cultures?\b/i, s: ['a tiny country', 'a national anthem', 'a country with no airport', 'a time zone border'], n: ['Atlas'] },
  { k: 'borders and maps', g: ['geography'], m: /border|\bmaps?\b/i, s: ['a border town', 'an enclave', 'a map projection', 'a disputed island'], n: ['Compass'] },
  { k: 'cities', g: ['geography', 'travel'], m: /\bcity|cities|urban/i, s: ['a city grid', 'a capital that moved', 'a city underground'], n: ['Metro'] },
  { k: 'islands and strange places', g: ['geography', 'travel'], m: /island|strange place|remote/i, s: ['a remote island', 'a floating village', 'a town with one road'], n: ['Island'] },
  { k: 'flags', g: ['geography'], m: /\bflags?\b/i, s: ['a flag\'s colours', 'a flag redesign', 'the oldest flag'], n: ['Pennant'] },
  { k: 'travel', mod: true, g: ['travel'], m: /travel|\btrips?\b|backpack|touris|holiday|vacation/i, s: ['a carry-on bag', 'a seven-day itinerary', 'a night train', 'airport security', 'a packing list', 'jet lag'], n: ['Passport', 'Roads'] },
  { k: 'budget travel', g: ['travel'], m: /budget travel|cheap travel|backpack|hostel|travel.{0,20}budget|budget.{0,20}(travel|trip)/i, s: ['a daily travel budget', 'hostels', 'night buses', 'free walking tours', 'cheap flights', 'street food stalls', 'a city pass', 'a rail pass', 'a bus pass', 'a luggage locker', 'a hostel kitchen', 'a coin laundry', 'an overnight ferry'], n: ['Shoestring', 'Backpack'] },
  { k: 'Japan', g: ['travel'], m: /japan|tokyo|kyoto|osaka/i, s: ['the Japan Rail Pass', 'capsule hotels', 'a konbini breakfast', 'Kyoto temples', 'a ramen ticket machine', 'an onsen', 'the Tokyo subway map', 'a 100-yen shop', 'a bullet train', 'onigiri', 'an izakaya', 'a vending machine', 'a manga café', 'a ryokan', 'a department-store food hall'], n: ['Tokyo', 'Shinkansen', 'Konbini'] },
  { k: 'geography', gen: 'geography', g: ['geography'], m: /geograph/i, s: ['a river delta', 'a mountain range', 'the equator', 'a desert'], n: ['Meridian'] },
  // health
  { k: 'exercise', g: ['health'], m: /exercise|fitness|workout|cardio|running/i, s: ['a ten-minute workout', 'a morning run', 'stretching', 'a plank'], n: ['Stride'] },
  { k: 'nutrition', g: ['health', 'food'], m: /nutrition|\bdiet|protein|vitamin/i, s: ['protein', 'breakfast cereal', 'sugar', 'fibre', 'a vitamin pill'], n: ['Plate'] },
  { k: 'strength training', g: ['health'], m: /strength|muscle|\bgym/i, s: ['a push-up', 'a squat', 'muscle soreness', 'a deadlift'], n: ['Iron'] },
  { k: 'living longer', g: ['health'], m: /living longer|longev|ageing|aging/i, s: ['daily walking', 'grip strength', 'blue zones'], n: ['Longview'] },
  { k: 'mental health', g: ['health', 'psychology'], m: /mental health|stress|mindful/i, s: ['a stress hormone', 'a walk outside', 'a screen-free hour'], n: ['Calm'] },
  { k: 'health', gen: 'health', g: ['health'], m: /health/i, s: ['drinking water', 'a check-up', 'posture'], n: ['Vital'] },
  // food
  { k: 'recipes', g: ['food'], m: /recipe|\bmeals?\b|dinner/i, s: ['a ten-minute dinner', 'one-pan pasta', 'fried rice', 'a weeknight curry'], n: ['Skillet'] },
  { k: 'baking', g: ['food', 'science'], m: /\bbak(e|ing)/i, s: ['sourdough', 'a sponge cake', 'pie crust', 'cookies'], n: ['Crumb'] },
  { k: 'fermentation', g: ['food', 'science'], m: /ferment|pickl/i, s: ['kimchi', 'yoghurt', 'a sourdough starter', 'pickles'], n: ['Crock'] },
  { k: 'world cuisines', g: ['food', 'travel'], m: /cuisine|world food/i, s: ['street tacos', 'Japanese curry', 'Ethiopian injera', 'risotto'], n: ['Spice'] },
  { k: 'food history', g: ['food', 'history'], m: /food history/i, s: ['the first sandwich', 'tomatoes in Europe', 'ketchup', 'the potato'], n: ['Pantry'] },
  { k: 'food science', gen: 'food', g: ['food', 'science'], m: /food (chem|scien)|\bfood\b/i, s: ['the Maillard reaction', 'emulsions', 'gluten', 'caramelised onions'], n: ['Simmer'] },
  // gaming
  { k: 'game stories', gen: 'gaming', g: ['gaming'], m: /\bgam(e|es|ing)\b|lore/i, s: ['a final boss', 'a hidden level', 'a cut character', 'a game\'s first villain'], n: ['Pixel', 'Save Point'] },
  { k: 'speedruns', g: ['gaming'], m: /speedrun/i, s: ['a world-record run', 'a glitch', 'a frame-perfect jump'], n: ['Split'] },
  { k: 'retro games', g: ['gaming'], m: /retro|arcade|console/i, s: ['an arcade cabinet', 'a game cartridge', 'a save battery'], n: ['Cartridge'] },
  { k: 'fan theories', g: ['gaming'], m: /fan theor/i, s: ['a fan theory', 'an unexplained ending'], n: ['Theory'] },
  // nature
  { k: 'ocean life', g: ['nature'], m: /ocean|\bseas?\b|marine|\bfish/i, s: ['an octopus', 'a deep-sea fish', 'coral', 'a whale song'], n: ['Tidepool'] },
  { k: 'insects', g: ['nature'], m: /insect|\bbugs?\b|\bbees?\b|\bants?\b|beekeep|\bhives?\b/i, s: ['a honeybee', 'an ant colony', 'a firefly', 'a dragonfly'], n: ['Hive'] },
  { k: 'birds', g: ['nature'], m: /\bbirds?\b/i, s: ['a crow', 'a hummingbird', 'bird migration', 'a parrot'], n: ['Wren'] },
  { k: 'predators', g: ['nature'], m: /predator|wolf|wolves|shark|lion/i, s: ['a wolf pack', 'a great white shark', 'a snow leopard'], n: ['Prowl'] },
  { k: 'plants', g: ['nature', 'home'], m: /plants?\b|\btrees?\b|flower|garden/i, s: ['a sunflower', 'a houseplant', 'tree roots', 'moss'], n: ['Fern'] },
  { k: 'extinct animals', g: ['nature'], m: /extinct|dinosaur|fossil/i, s: ['a dodo', 'a woolly mammoth', 'a fossil footprint'], n: ['Fossil'] },
  { k: 'animals', gen: 'nature', g: ['nature'], m: /animal|nature|wildlife/i, s: ['a hibernating bear', 'camouflage', 'a migrating herd'], n: ['Wild'] },
  // business
  { k: 'startups', g: ['business'], m: /startup|founder|entrepreneur/i, s: ['a first customer', 'a garage startup', 'a pitch deck', 'a pivot'], n: ['Launch'] },
  { k: 'brands', g: ['business'], m: /\bbrands?\b|compan(y|ies)/i, s: ['a logo change', 'a famous jingle', 'a brand that vanished'], n: ['Logo'] },
  { k: 'marketing', g: ['business'], m: /marketing|advertis|\bsales\b/i, s: ['a price ending in 99', 'a free sample', 'a loyalty card'], n: ['Pitch'] },
  { k: 'big failures', g: ['business'], m: /failure|bankrupt/i, s: ['a product recall', 'a failed launch', 'a bankrupt chain'], n: ['Postmortem'] },
  { k: 'economics', g: ['business', 'money'], m: /econom|inflation/i, s: ['inflation', 'a price war', 'supply and demand'], n: ['Market'] },
  { k: 'small businesses', g: ['business'], m: /small business|\bshops?\b/i, s: ['a corner shop', 'a market stall', 'a family bakery'], n: ['Storefront'] },
  { k: 'business', gen: 'business', g: ['business'], m: /business/i, s: ['a business plan', 'a first hire', 'profit margins'], n: ['Boardroom'] }
];
/* angles: subtopics that describe HOW to tell a story rather than WHAT about. They steer the idea format. */
const ANGLES = [
  { m: /how (things|stuff|it) works?|how .{1,30} works?|explain/i, f: ['Explainer', 'Close-up'] },
  { m: /myth/i, f: ['Myth check'] },
  { m: /top lists?|\blists?\b|ranking/i, f: ['Countdown'] },
  { m: /beginner|guide|basics|starter|mistake/i, f: ['Beginner guide'] },
  { m: /stor(y|ies)|histor/i, f: ['History'] },
  { m: /experiment|\bdemos?\b|\btests?\b|at-home|at home|hands-on/i, f: ['At-home test'] },
  { m: /what if|imagin/i, f: ['Thought experiment'] },
  { m: /\bfacts?\b|quick/i, f: ['Short answer', 'Countdown'] },
  { m: /\bvs\b|compar/i, f: ['Comparison'] },
  { m: /secret|hidden|close-up/i, f: ['Close-up'] }
];
const HANDS_ON = ['science', 'food', 'home', 'health', 'tech', 'money', 'self', 'travel'];  // groups where 'At-home test' reads naturally
const NAME_NEUTRAL_A = ['Curious', 'Quiet', 'Weekend', 'Little', 'Bright', 'Sunday', 'Field', 'Paper', 'Slow', 'Northbound'];
const NAME_B = { science: ['Lab', 'Bench', 'Notes'], space: ['Observatory', 'Notes'], history: ['Chronicle', 'Almanac', 'Hall'], money: ['Ledger', 'Notes', 'Desk'],
  tech: ['Desk', 'Signal', 'Lab'], crime: ['Files', 'Casebook'], psychology: ['Notes', 'Room'], self: ['Club', 'Journal'], geography: ['Atlas', 'Field Guide'],
  travel: ['Roads', 'Journal', 'Passport'], health: ['Club', 'Notes'], food: ['Kitchen', 'Table', 'Notes'], gaming: ['Arcade', 'Club'], nature: ['Field Guide', 'Notes'],
  business: ['Desk', 'Brief'], home: ['Workshop', 'Corner'], any: ['Notes', 'Club', 'Corner', 'Hour', 'Journal', 'Desk', 'Workshop'] };

/* ---------- words and keys (dedupe by subject, not just by exact title) ---------- */
const STOP = new Set(('a an the of to in on for and or is are you your it its at with how why what if i we my this that be do does about vs into nobody everyone ' +
  'one first new old day days week tiny little big real really way ways thing things nothing but so don t can than from who when where every almost ' +
  'like i m here no our their them they s just one-week whole whole').split(' '));
/* boxes, watches, glasses lose 'es'; holes, castles, telescopes lose only the 's' (so 'castles' and 'castle' match) */
const stem = (w) => { w = w.toLowerCase().replace(/[’']s$/, ''); if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y'; if (w.length > 4 && /(xes|zes|ches|shes|sses)$/.test(w)) return w.slice(0, -2); if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1); return w; };
const words = (t) => String(t || '').toLowerCase().replace(/[’']s\b/g, '').replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/).filter(w => w && w.length > 1 && !STOP.has(w)).map(stem);

/* ---------- what the demo understood from the owner's answers ---------- */
/* words too broad to say what a subtopic is about ("History facts" is about nothing in particular) */
const BROAD = new Set(words('history fact story stories guide basic basics beginner tip tips idea explained everyday simple quick life world thing stuff general random cool fun interesting top list lists myth myths time times era age period made living work works future mistake mistakes rise fall solved'));
/* the owner's subtopic written as a subject: 'Black holes' -> 'black holes', but 'Japan' stays 'Japan' */
const PROPER = new Set(FAM.flatMap(f => f.s).join(' ').split(/[^A-Za-z]+/).filter(w => /^[A-Z][a-z]/.test(w)));
function asSubject(label) {
  const ws = String(label).trim().split(/\s+/);
  return ws.map((w, k) => k === 0 && /^[A-Z][a-z]*$/.test(w) && !(ws.length === 1 && PROPER.has(w)) ? w.toLowerCase() : w).join(' ');
}
/**
 * What it takes for a subject (or an upload title) to NAME one of the owner's subtopics: it contains every one of the
 * subtopic's distinctive words (its words minus the niche's and minus broad words). "a siege engine" names "siege engines";
 * "siege tunnels" does not, and "a red cabbage colour test" does not name "red cabbage pH indicator".
 */
function subtopicMatcher(label, nicheWords) {
  const all = uniq(words(label)).filter(w => !BROAD.has(w));
  let dw = all.filter(w => !nicheWords.has(w));
  if (!dw.length) dw = all;                                            // "Castles" in "Medieval castles": the word itself
  const own = String(label).trim().toLowerCase();
  return { label, dw, test: (s) => { if (!dw.length) return false; if (String(s).trim().toLowerCase() === own) return true; const ws = new Set(words(s)); return dw.every(w => ws.has(w)); } };
}
/* a family covers a subtopic when its own match words account for every distinctive word of it ("Physics" -> physics,
   "Kitchen experiments" -> kitchen experiments), or when the family is narrow enough that any mention counts (bicycles) */
function covers(f, x) {
  if (f.narrow) return true;
  const rest = String(x.label).replace(new RegExp(f.m.source, 'gi'), ' ');
  return x.dw.length > 0 && !words(rest).some(w => x.dw.includes(w));
}
/* every subject's family, so a template is only used where it makes sense */
const FAM_OF = new Map(); for (const f of FAM) for (const s of f.s) if (!FAM_OF.has(s)) FAM_OF.set(s, f);
/**
 * nicheModel(profile) -> { niche, subtopics, matched, groups, own, inside, neighbours, aboutOf, nicheWords, subWords, nameWords, subjects }
 * The niche: a niche like "Medieval castles" or "Kitchen chemistry experiments" is about castles or chemistry; setting words
 *   (medieval, kitchen, at-home, travel) only narrow it, so their own subjects (a scriptorium, a straw oboe) are not used.
 * own: one entry per subtopic the owner gave, labelled with the owner's exact words.
 *   kind 'subject': named = subjects whose words name it (plus the owner's words themselves); grouped = subjects of a family
 *   that covers it ("Physics" -> a pendulum), which Tubeline says is its own grouping.
 *   kind 'angle': a way of telling ("Top lists", "Myths busted", "History"): claimed only when an idea is told that way.
 * inside: other parts of the niche, labelled with Tubeline's own names, never with the owner's words.
 * neighbours: nearby topics that are not the owner's (only for the made-up channels at the edge of the niche).
 * aboutOf(subject): the owner's subtopic that subject names, or ''.
 */
export function nicheModel(profile = {}) {
  const niche = String(profile.niche || '').trim() || 'Everyday science explained';
  const subtopics = uniq((profile.subtopics || []).map(s => String(s).trim()).filter(Boolean));
  const hits = FAM.filter(f => f.m.test(niche));
  const matched = hits.length > 0;
  const core = hits.filter(f => !f.mod && !f.gen);
  const nicheFams = core.length ? hits.filter(f => !f.mod) : hits;
  const groups = new Set(nicheFams.flatMap(f => f.g));
  // a broad niche ("History", "Everyday science explained") may use every family in its field; a specific one only its own
  const fields = nicheFams.map(f => f.gen).filter(Boolean);
  const fieldFams = uniq([...nicheFams, ...FAM.filter(f => f.g.some(g => fields.includes(g)))]);
  const nicheSubj = uniq(fieldFams.flatMap(f => f.s));   // empty for a niche the demo has no lists for: nothing is made from typed words
  const nicheWords = new Set(words(niche));
  const subs = subtopics.map(label => subtopicMatcher(label, nicheWords));
  const aboutOf = (s) => subs.find(x => x.test(s))?.label || '';
  const usedFams = new Set(fieldFams.map(f => f.k));
  const own = [], taken = new Set();
  for (const x of subs) {
    const angle = uniq(ANGLES.filter(a => a.m.test(x.label)).flatMap(a => a.f));
    const fams = FAM.filter(f => f.m.test(x.label));
    fams.forEach(f => usedFams.add(f.k));
    const named = uniq([...nicheSubj, ...fams.flatMap(f => f.s)]).filter(s => x.test(s) && !taken.has(s));
    const grouped = uniq(fams.filter(f => covers(f, x) && (!matched || f.g.some(g => groups.has(g)))).flatMap(f => f.s)).filter(s => !named.includes(s) && !taken.has(s) && !subs.some(o => o !== x && o.test(s)));
    if (angle.length && (!x.dw.length || (!named.length && !grouped.length && !fams.length))) { own.push({ label: x.label, owner: 'subtopic', kind: 'angle', angle, subjects: [], named: [], grouped: [] }); continue; }
    if (!x.dw.length) continue;                                         // nothing in it can name a subject
    const self = asSubject(x.label);
    const nm = uniq([...named.filter(s => s.toLowerCase() !== self.toLowerCase()), self]);
    [...nm, ...grouped].forEach(s => taken.add(s));
    own.push({ label: x.label, owner: 'subtopic', kind: 'subject', test: x.test, named: nm, grouped, subjects: uniq([...nm, ...grouped]), angle, fam: fams[0] || null });
  }
  // the rest of the niche, under Tubeline's own names. A family whose name is one of the owner's subtopics is called
  // 'related to ...' so it never looks like the owner's answer.
  let inside = matched
    ? fieldFams.map(f => ({ label: aboutOf(f.k) ? `related to ${f.k}` : f.k, owner: 'niche', subjects: f.s.filter(s => !taken.has(s) && !aboutOf(s)), angle: [] })).filter(t => t.subjects.length >= 2)
    : [];
  let neighbours;
  if (matched) {
    // the closest families first: same main field as the niche, then most groups in common; at most six
    const shared = (f) => f.g.filter(g => groups.has(g)).length;
    const cand = FAM.filter(f => !usedFams.has(f.k) && !aboutOf(f.k) && shared(f) > 0);
    const main = cand.filter(f => groups.has(f.g[0]));
    neighbours = (main.length >= 2 ? main : cand).map((f, k) => ({ f, k })).sort((a, b) => shared(b.f) - shared(a.f) || a.k - b.k)
      .slice(0, 6).map(({ f }) => ({ label: f.k, owner: null, subjects: f.s.filter(s => !aboutOf(s) && !taken.has(s)) })).filter(t => t.subjects.length >= 2);
  } else neighbours = [];
  if (!own.some(t => t.kind === 'subject') && !inside.length) inside = [{ label: matched ? nicheFams[0].k : niche, owner: 'niche', subjects: nicheSubj, angle: [] }];
  // channel-name words: the owner's own niche words first, then the matched families' words
  const nameNiche = String(niche).split(/[^A-Za-z]+/).filter(w => w.length >= 4 && w.length <= 10 && !STOP.has(w.toLowerCase()) && !/(ing|ed|ly)$/i.test(w)).map(cap);
  const nameWords = uniq([...nameNiche, ...hits.flatMap(f => f.n || [])]);
  return { niche, subtopics, matched, groups: [...groups], own, inside, neighbours, aboutOf, nicheWords, subWords: new Set(subs.flatMap(x => x.dw)), nameWords, nicheSubj };
}

/* ---------- formats: what channels make (observed) and what ideas use (original) ---------- */
export const FORMATS = ['Thought experiment', 'Myth check', 'At-home test', 'Close-up', 'Comparison', 'Explainer', 'History', 'Beginner guide', 'Countdown', 'Short answer'];
function formatsFor(m) {
  return FORMATS.filter(f => (f !== 'At-home test' || m.groups.some(g => HANDS_ON.includes(g)) || m.own.some(t => t.angle.includes('At-home test')))
    && ((f !== 'Thought experiment' && f !== 'Comparison') || m.matched));   // what-ifs and match-ups read badly with made-up subjects
}
/* channel upload titles (only for the made-up channels; ideas never reuse these patterns) */
const UPLOAD_T = {
  'Thought experiment': (s) => `Imagine a world without ${s}`,
  'Myth check': (s) => `${isAre(s)} ${s} really what you think?`,
  'At-home test': (s) => `We measured ${s} for a week`,
  'Close-up': (s) => `${cap(s)} up close`,
  'Comparison': (s, s2) => `${cap(s)} or ${s2}? We checked`,
  'Explainer': (s) => `${cap(s)}: the part nobody mentions`,
  'History': (s) => `The strange history of ${s}`,
  'Beginner guide': (s) => `Answering your questions about ${s}`,
  'Countdown': (s, s2, n) => `${n} facts about ${s} in ${n + 3} minutes`,
  'Short answer': (s) => `${cap(s)}, fast`
};

/** The key that says whether the research list still matches the answers (niche, subtopics, format). The last part is the demo
 * method's version: a saved list made by an older method is remade. */
export function researchKey(profile = {}) { return [String(profile.niche || '').trim(), ...(profile.subtopics || []).map(s => String(s).trim()), profile.format || 'long', profile.sampleBrowse ? 'browse' : 'own', 'm11'].join('|').toLowerCase(); }
/**
 * The answers Research works from. Your own niche when the demo has samples for it; otherwise the sample niche you picked to
 * browse, with no subtopics (yours belong to your own niche) and sampleBrowse set, so every sentence says "the sample niche".
 * Returns null when there is nothing to show: no niche yet, or a typed niche and no sample niche picked.
 */
export function researchProfile(profile = {}, browse = '') {
  if (!String(profile.niche || '').trim()) return null;
  const own = sampleNicheFor(profile.niche);
  if (own) return { ...profile, niche: own, sampleBrowse: false };
  const b = sampleNicheFor(browse);
  return b ? { ...profile, niche: b, subtopics: [], sampleBrowse: true } : null;
}
/** How the page names the niche it ranks for: "your niche “History”" or "the sample niche “History”". */
export const nicheName = (p = {}) => `${p.sampleBrowse ? 'the sample niche' : 'your niche'} ${q(String(p.niche || ''))}`;
const answersName = (p = {}) => p.sampleBrowse ? `words from ${nicheName(p)}` : 'words from your answers';
/** One plain sentence about where the demo channels come from. */
export function describeMatch(profile = {}) {
  return profile.sampleBrowse
    ? { matched: true, text: `These channels and their uploads are made up by the demo for ${nicheName(profile)}, which you picked to browse. It is not your niche. Real channels for your own niche arrive once YouTube is connected.`, quotes: [] }
    : { matched: true, text: `These channels and their uploads are made up by the demo from its own subject lists for ${nicheName(profile)}. Real channels replace them once YouTube is connected.`, quotes: [String(profile.niche || '')] };
}

/* ---------- literal word checks: every claim about words can be checked by eye ---------- */
const SMALL = new Set('a an the of and or in on for to with at by from your my our its is are be vs into about'.split(' '));
const NICHE_SKIP = new Set('everyday explained explainer explainers basics basic facts fact stories story guide guides simple made easy tips things stuff general how why what'.split(' '));
const BOUND_SKIP = new Set('no never avoid dont do not nothing any anything content stuff things advice tips topics topic talk videos video related scenes images mention mentions too much'.split(' '));
/** Lower-case words of a text: "Knight's armour" -> knight, armour. */
export const tokens = (s) => String(s || '').toLowerCase().replace(/[’']s\b/g, '').replace(/[’']/g, '').split(/[^a-z0-9]+/).filter(Boolean);
/** Same word, singular or plural: castle = castles, box = boxes. The shorter form is always inside the longer one. */
const sameWord = (a, b) => a === b || a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a;
const shorter = (a, b) => a.length <= b.length ? a : b;
const answerTokens = (s) => uniq(tokens(s).filter(w => !SMALL.has(w) && w.length > 1));
/** The words Tubeline looks for: every word of each subtopic (all of them must appear), and the niche's own words (any one). */
export function answerWords(profile = {}) {
  const niche = String(profile.niche || '');
  const subs = uniq((profile.subtopics || []).map(String).filter(s => s.trim())).map(label => ({ label, ws: answerTokens(label) })).filter(x => x.ws.length);
  const nw = answerTokens(niche).filter(w => !NICHE_SKIP.has(w) && w.length > 2);
  return { niche, nicheWords: nw.length ? nw : answerTokens(niche), subs };
}
/** What a text literally shares with the answers: subtopics whose every word is in it, and niche words in it (with the form used). */
export function wordsUsed(text, aw) {
  const T = tokens(text), find = (w) => T.find(t => sameWord(t, w));
  return { subs: aw.subs.filter(x => x.ws.every(find)).map(x => x.label), niche: aw.nicheWords.map(w => ({ w, t: find(w) })).filter(x => x.t) };
}
const usesYourWords = (title, aw) => { const x = wordsUsed(title, aw); return x.subs.length > 0 || x.niche.length > 0; };
/** The owner's boundaries as words to test: "No medical advice" -> medical, advice. */
export function boundaryWords(list = []) { return list.map(b => ({ b, ws: answerTokens(b).filter(w => !BOUND_SKIP.has(w) && w.length > 2) })).filter(x => x.ws.length); }
export function boundaryHits(text, list = []) { const T = tokens(text); const out = []; for (const x of boundaryWords(list)) for (const w of x.ws) { const t = T.find(y => sameWord(y, w)); if (t) out.push({ b: x.b, w: t }); } return out; }

/** The niche as a short phrase: 'Everyday science explained' -> 'Everyday science'. */
export function nichePhrase(niche) {
  const ws = String(niche || '').trim().split(/\s+/).filter(Boolean);
  while (ws.length > 1 && NICHE_SKIP.has(ws[ws.length - 1].toLowerCase().replace(/[^a-z]/g, ''))) ws.pop();
  return ws.join(' ');
}

/* ---------- ranking: every number can be worked out from what the page shows ---------- */
/** Tubeline's score from the two numbers the owner sees, to one decimal, so the order can be checked by hand. */
export const scoreOf = (fit, momentum) => Math.round((.6 * fit + .4 * momentum) * 10) / 10;
export const byScore = (a, b) => b.score - a.score || b.fit - a.fit || a.title.localeCompare(b.title);
/** Niche fit from the uploads listed: 70 x (titles that use your words / uploads) + 30 x (uploads in your format / uploads), rounded. */
export function fitParts(profile = {}, c = {}) {
  const aw = answerWords(profile), ups = c.uploads || [], n = ups.length;
  const used = ups.filter(u => usesYourWords(u.title, aw)).length;
  const S = ups.filter(u => u.format === 'short').length, L = n - S;
  const f = profile.format || 'long', inFormat = f === 'both' ? n : f === 'short' ? S : L;
  return { n, used, L, S, inFormat, format: f, fit: n ? Math.round((70 * used + 30 * inFormat) / n) : 0 };
}
/** Whether a channel makes the kind of video a length filter asks for (counted from its listed uploads). */
export function makesLength(c, fmt) { const S = (c.uploads || []).filter(u => u.format === 'short').length, L = (c.uploads || []).length - S; return fmt === 'long' ? L > 0 : fmt === 'short' ? S > 0 : true; }

/** Demo research snapshot for the owner's answers. Returns a research() patch (status 'ready'). */
export function demoResearch(profile = {}, now = Date.now()) {
  if (!sampleNicheFor(profile.niche)) throw new Error('The demo has made-up channels only for the niches it has samples for.');
  const m = nicheModel(profile);
  const r = rng(hashStr(researchKey({ ...profile, niche: m.niche })));
  // the demo's own subject lists, grouped so each made-up channel sticks to a few subjects
  const own = m.own.filter(t => t.kind === 'subject').map(t => ({ label: t.label, subjects: t.named }));
  const groupedB = m.own.filter(t => t.kind === 'subject' && t.grouped.length >= 2).map(t => ({ label: `related to ${t.label.toLowerCase()}`, subjects: t.grouped }));
  const inside = [...m.inside, ...groupedB], near = m.neighbours;
  const idBase = hashStr(researchKey({ ...profile, niche: m.niche })).toString(36).slice(0, 6);   // ids differ for different answers, so an old link never opens another channel
  const ownerFormat = profile.format || 'long';
  const fmts = formatsFor(m);
  // made-up channels close to the niche often name it in their titles ("… | Kitchen physics experiments"), each channel as often
  // as its own focus says, so niche fit varies from channel to channel and the ranking is not down to momentum alone
  const aw = answerWords(profile), nicheTag = nichePhrase(m.niche);
  const tagOK = !!nicheTag && aw.nicheWords.some(w => tokens(nicheTag).some(t => sameWord(t, w)));
  const A = shuffle(r, [...m.nameWords, ...m.nameWords, ...NAME_NEUTRAL_A]);
  const B = uniq([...m.groups.flatMap(g => NAME_B[g] || []), ...NAME_B.any]);
  const names = new Set(), channels = [];
  const COUNT = 14;
  for (let i = 0; i < COUNT; i++) {
    let name, guard = 0; do { name = `${pick(r, A)} ${pick(r, B)}`; } while ((names.has(name) || name.split(' ')[0] === name.split(' ')[1]) && guard++ < 50); names.add(name);
    const thin = i === 5 || i === 11;                                // two channels with too little public evidence
    const shortsShare = i % 5 === 3 ? between(r, .6, .9) : between(r, 0, .3);
    const edge = i % 4 === 2 && near.length > 0;                      // every fourth sits at the edge of the niche
    let mine = [], buckets;
    if (edge) buckets = shuffle(r, near).slice(0, 2 + Math.floor(r() * 2));
    else {
      mine = shuffle(r, own).slice(0, own.length ? 1 + Math.floor(r() * Math.min(2, own.length)) : 0);
      const ins = shuffle(r, inside).slice(0, 1 + Math.floor(r() * 2));
      buckets = [...mine, ...ins, ...(near.length && r() < .35 ? [pick(r, near)] : [])];
      if (!buckets.length) buckets = near.slice(0, 2);
    }
    const formats = shuffle(r, fmts.filter(f => f !== 'Short answer')).slice(0, 2 + Math.floor(r() * 2));
    const subs = sig3(Math.exp(between(r, Math.log(8000), Math.log(2400000))));
    const n = thin ? 2 + Math.floor(r() * 2) : 6 + Math.floor(r() * 9);
    const plan = mine.flatMap(b => [b, b]);
    for (const b of buckets) if (!plan.includes(b)) plan.push(b);
    while (plan.length < n) plan.push(pick(r, buckets));
    const order = thin ? plan.slice(0, n) : shuffle(r, plan.slice(0, n));
    const typical = subs * between(r, .03, .22);
    const trend = between(r, -.75, 1.1);
    // a channel shown to someone who makes only long videos (or only Shorts) makes at least one of those: the setup's
    // length filter then never hides a channel (made-up data, so this is a choice of the demo, not a finding)
    const forceU = Math.floor(r() * n);
    const focus = edge ? 0 : between(r, .05, .95);
    const uploads = [], used = new Set();
    for (let u = 0; u < n; u++) {
      const daysAgo = Math.round(((u + between(r, .1, .9)) / n) * (WINDOW_DAYS - 2)) + 1;
      const isShort = ownerFormat !== 'both' && u === forceU ? ownerFormat === 'short' : r() < shortsShare;
      let b = order[u], fmt, s, s2, title, tries = 0;
      do {
        if (tries === 12 || tries === 24) b = pick(r, buckets.filter(x => x !== b)) || b;
        const pool = b.subjects, pair = pool.filter(x => x.toLowerCase() !== b.label.toLowerCase());
        fmt = isShort ? 'Short answer' : pick(r, formats.filter(f => f !== 'Short answer' && (f !== 'Comparison' || pair.length > 1)));
        if (!fmt) fmt = 'Explainer';
        s = pick(r, fmt === 'Comparison' ? pair : pool); s2 = pick(r, pair.filter(x => x !== s)) || '';
        title = UPLOAD_T[fmt](s, s2, 5 + Math.floor(r() * 6));
      } while (used.has(title) && tries++ < 36);
      if (used.has(title)) continue;
      if (tagOK && !usesYourWords(title, aw) && r() < focus && title.length + nicheTag.length < 95) { used.add(title); title = `${title} | ${cap(nicheTag)}`; if (used.has(title)) continue; }
      used.add(title);
      const recency = 1 + trend * (1 - daysAgo / WINDOW_DAYS);
      const views = Math.max(120, Math.round(typical * recency * Math.exp(between(r, -.55, .55)) * (isShort ? 1.6 : 1)));
      uploads.push({ id: `dv_${i}_${u}`, title, publishedAt: new Date(now - daysAgo * DAY - Math.floor(r() * 12) * 36e5).toISOString(),
        views, format: isShort ? 'short' : 'long', kind: fmt, subject: s, subject2: fmt === 'Comparison' ? s2 : '', url: '#' });
    }
    if (ownerFormat !== 'both' && !uploads.some(u => u.format === ownerFormat) && uploads.length) {   // the forced upload was a duplicate title: switch the oldest
      const o = uploads[uploads.length - 1]; o.format = ownerFormat; if (ownerFormat === 'long' && o.kind === 'Short answer') { o.kind = 'Explainer'; o.title = UPLOAD_T.Explainer(o.subject); }
    }
    uploads.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    const fp = fitParts(profile, { uploads });
    // Tubeline's momentum: median views of the last five uploads against the channel's own median in the window.
    const enough = uploads.length >= MIN_UPLOADS;
    const ratio = enough ? median(uploads.slice(0, 5).map(x => x.views)) / Math.max(1, median(uploads.map(x => x.views))) : null;
    const momentum = enough ? Math.round(Math.max(2, Math.min(98, 50 + 60 * Math.log2(ratio)))) : 0;
    channels.push({ id: `ch_${idBase}_${String(i + 1).padStart(2, '0')}`, title: `${name} (demo)`, url: '#',
      subscribers: subs, cadencePerWeek: Math.round((uploads.length / (WINDOW_DAYS / 7)) * 10) / 10,
      topics: [], formats: [...new Set(uploads.map(x => x.kind))].slice(0, 6), uploads, fit: fp.fit, momentum,
      score: enough ? scoreOf(fp.fit, momentum) : 0,
      signals: { source: 'public', window: `Last ${WINDOW_DAYS} days of public uploads`, refreshedAt: new Date(now).toISOString(), enough, uploadsInWindow: uploads.length, shortsShare: uploads.length ? Math.round(fp.S / uploads.length * 100) / 100 : 0, ratio: ratio && Math.round(ratio * 100) / 100, matched: m.matched },
      demo: true });
  }
  const ranked = channels.filter(c => c.signals.enough).sort(byScore);
  ranked.forEach((c, k) => { c.rank = k + 1; });
  channels.filter(c => !c.signals.enough).forEach(c => { c.rank = 20; });
  return {
    channels: [...ranked, ...channels.filter(c => !c.signals.enough)].slice(0, 20), niche: m.niche,
    method: `Tubeline's own score, not YouTube's: 0.6 × niche fit + 0.4 × momentum, to one decimal; a tie goes to the better fit. Niche fit (0 to 100) = 70 × the share of a channel's listed titles that use ${answersName(profile)} + 30 × the share of its listed uploads in your format, rounded. Momentum compares the typical views of its last five uploads with its own typical upload. Channels with fewer than ${MIN_UPLOADS} uploads in the window are not ranked.`,
    window: `Last ${WINDOW_DAYS} days of public uploads`, refreshedAt: new Date(now).toISOString(), expiresAt: new Date(now + KEEP_DAYS * DAY).toISOString(),
    status: 'ready', error: '', demo: true
  };
}

const GENERIC = new Set(('people person food water world life lost kept make made makes really actually every never always time times year years most more much many work works thing things part parts real fact facts science history cooking story stories video videos ' +
  'body human humans animal animals place places country countries money game games mind kind keep keeps went goes came look looks used uses using without inside behind after before still even only same different other hour hours minute minutes light blue clock').split(' '));
const UP_FILLER = new Set(Object.values(UPLOAD_T).flatMap(f => tokens(f('', '', 5))));
const plainWord = (w) => w.length > 2 && !SMALL.has(w) && !/^\d+$/.test(w);
const nOf = (k, n, one, many) => `${k} of ${n} ${n === 1 ? one : many}`;
/**
 * channelInsights(profile, channel): counts from the listed uploads.
 * - fit: the niche-fit sum with its parts; subHits: each subtopic and how many titles have all its words; nicheHits: niche words.
 * - words: exact words in two or more titles; formats: Tubeline's grouping of the title patterns (an estimate); gaps: subtopics in no title.
 */
export function channelInsights(profile = {}, c = {}) {
  const aw = answerWords(profile), ups = c.uploads || [], n = ups.length, fp = fitParts(profile, c);
  const has = (u, w) => tokens(u.title).some(t => sameWord(t, w));
  const subHits = aw.subs.map(x => ({ label: x.label, ws: x.ws, count: ups.filter(u => x.ws.every(w => has(u, w))).length }));
  const nicheHits = aw.nicheWords.map(w => ({ w, count: ups.filter(u => has(u, w)).length })).filter(x => x.count);
  const cnt = {}; for (const u of ups) for (const t of new Set(tokens(u.title))) if (plainWord(t) && !UP_FILLER.has(t)) cnt[t] = (cnt[t] || 0) + 1;
  const words = Object.entries(cnt).filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([w, k]) => ({ w, count: k }));
  const fc = {}; for (const u of ups) if (u.kind) fc[u.kind] = (fc[u.kind] || 0) + 1;
  const formats = Object.entries(fc).sort((a, b) => b[1] - a[1]).map(([f, k]) => ({ f, count: k }));
  return { n, fp, subHits, nicheHits, words, formats, gaps: subHits.filter(x => !x.count) };
}
/** Plain sentences for the drawer, each with the answers it quotes. kind: answer | fact | suggestion. */
export function channelLines(profile = {}, c = {}, ins = channelInsights(profile, c)) {
  const n = ins.n, fp = ins.fp, lines = [];
  lines.push({ kind: 'fact', key: 'fit', text: `${nOf(fp.used, n, 'title uses', 'titles use')} ${answersName(profile)}; ${fp.format === 'both' ? `you make both lengths, so all ${n} count for format` : `${fp.inFormat} of ${n} ${fp.inFormat === 1 ? 'is' : 'are'} ${fp.format === 'short' ? (fp.inFormat === 1 ? 'a Short' : 'Shorts') : (fp.inFormat === 1 ? 'a long video' : 'long videos')}, your format`}. Fit = (70 × ${fp.used} + 30 × ${fp.inFormat}) ÷ ${n} = ${fp.fit}, rounded.`, quotes: [] });
  for (const g of ins.gaps.slice(0, 2)) lines.push({ kind: 'fact', key: 'gap', text: `None of these ${n} titles has all the words of your subtopic ${q(g.label)}.`, quotes: [g.label], gap: g.label });
  if (fp.format !== 'long' && fp.S === 0) lines.push({ kind: 'fact', key: 'len', text: `All ${n} uploads listed are long videos; none is a Short.`, quotes: [] });
  if (fp.format !== 'short' && fp.L === 0) lines.push({ kind: 'fact', key: 'len', text: `All ${n} uploads listed are Shorts; none is a long video.`, quotes: [] });
  return lines;
}


/* ---------- refresh and failures (demo) ---------- */
const demoFlags = { failNext: false };
/** Demo control: make the next batch or refresh fail once. */
export function failNextTry() { demoFlags.failNext = true; }
function maybeFail(simulateFailures) {
  if (demoFlags.failNext) { demoFlags.failNext = false; return true; }
  return simulateFailures && Math.random() < 1 / 8;
}
const wait = (ms) => new Promise(res => setTimeout(res, ms));

/** Demo refresh: same ranking as demoResearch, after a short pretend delay. profile: researchProfile(...). */
export async function refreshDemoResearch(profile, { simulateFailures = false } = {}) {
  await wait(600 + Math.random() * 500);
  if (maybeFail(simulateFailures)) throw new Error('The refresh did not finish (simulated failure).');
  return demoResearch(profile);
}

/* ---------- ideas: hand-written samples (js/samples/), five at a time ----------
 * An idea made from a sample carries a marker in its evidence: { kind: 'sample', sampleId, niche, own, label }.
 * own: false when the sample niche was only picked to browse (the owner's own niche has no samples). */
export const SAMPLE_LINE = 'Sample idea, written by hand for the demo.';
export const FAIL_LINE = 'That batch didn\'t load. Try again.';
const norm = (s) => String(s || '').trim().toLowerCase();
const wantFormats = (fmt) => fmt === 'short' ? ['short'] : fmt === 'both' ? ['long', 'short'] : ['long'];
/** The format answer as the batch header records it. */
export const formatWords = (fmt) => fmt === 'short' ? 'Shorts' : fmt === 'both' ? 'Long videos and Shorts' : 'Long videos';
/** The sample an idea was made from, or null for ideas from anywhere else. */
export function sampleOf(idea = {}) {
  const e = (idea.evidence || []).find(x => x && x.kind === 'sample');
  return e ? { ...e, sample: sampleById(e.sampleId) } : null;
}
/** The owner's subtopics (as typed in Settings) that are also hand-written tags in this niche's samples. */
export function chosenTags(profile = {}, niche = '') {
  const tags = new Set((SAMPLES[niche] || []).flatMap(s => s.subtopics).map(norm));
  return uniq((profile.subtopics || []).map(String).filter(t => tags.has(norm(t))));
}
/** Every sample in the niche that fits the format answer and has none of the boundary words. */
export function samplePool(profile = {}, niche = '') {
  const want = wantFormats(profile.format);
  return (SAMPLES[niche] || []).filter(s => want.includes(s.format) && !boundaryHits(`${s.title} ${s.hook} ${s.payoff}`, profile.boundaries || []).length);
}
/**
 * Sample ids already shown for a niche: every idea from a batch made since the samples were last started over (resetAt),
 * plus anything saved as a draft or sent to production (never offered twice, even after starting over).
 */
export function seenSampleIds(ideas = [], niche = '', resetAt = '') {
  const out = new Set();
  for (const i of ideas) {
    const m = sampleOf(i); if (!m || m.niche !== niche) continue;
    if (i.status === 'draft' || i.status === 'producing' || !resetAt || String(i.createdAt) > String(resetAt)) out.add(m.sampleId);
  }
  return out;
}
/** How many samples are left for the answers: { all, total (fit format and boundaries), fresh (not seen yet) }. */
export function sampleStock(profile = {}, niche = '', seen = new Set()) {
  const pool = samplePool(profile, niche);
  return { all: (SAMPLES[niche] || []).length, total: pool.length, fresh: pool.filter(s => !seen.has(s.id)).length };
}
/**
 * Pick five unseen samples. The owner's chosen subtopics come first, spread across them (at most two per subtopic, by the
 * samples' hand-written tags), then the rest of the niche; no two picks share a subject. Fewer than five left: returns [].
 */
export function pickSamples({ profile = {}, niche = '', own = true, seen = new Set(), counter = 0 } = {}) {
  const fresh = samplePool(profile, niche).filter(s => !seen.has(s.id));
  if (fresh.length < 5) return [];
  const r = rng(hashStr(niche + '#' + counter));
  const order = shuffle(r, fresh), tags = own ? shuffle(r, chosenTags(profile, niche)).map(norm) : [];
  const out = [], per = {}, subj = new Set();
  const mine = (s) => s.subtopics.map(norm).filter(t => tags.includes(t));
  const ok = (s, cap, sameSubject) => !out.includes(s) && (sameSubject || !subj.has(norm(s.subject))) && mine(s).every(t => (per[t] || 0) < cap);
  const take = (s) => { out.push(s); subj.add(norm(s.subject)); for (const t of mine(s)) per[t] = (per[t] || 0) + 1; };
  // 1. the owner's subtopics, least used first, so the batch spreads across them
  for (let guard = 0; out.length < 5 && guard < 10; guard++) {
    const open = tags.filter(t => (per[t] || 0) < 2 && order.some(s => ok(s, 2) && mine(s).includes(t)));
    if (!open.length) break;
    const t = open.reduce((a, b) => (per[b] || 0) < (per[a] || 0) ? b : a);
    take(order.find(s => ok(s, 2) && mine(s).includes(t)));
  }
  // 2. the rest of the niche; 3. only if five cannot be found otherwise: a repeated subject, then a third idea on a subtopic
  for (const pass of [[2, false], [2, true], [99, true]]) for (const s of order) { if (out.length >= 5) break; if (ok(s, ...pass)) take(s); }
  return out.slice(0, 5);
}
/** What a batch records when it is made, in the past tense, so it stays true after the answers change. */
export function batchSummary(profile = {}, niche = '', own = true) {
  const bw = uniq(boundaryWords(profile.boundaries || []).flatMap(x => x.ws));
  const subs = own ? (profile.subtopics || []) : [];
  return [`Sample ideas, written by hand for the demo. Made for ${q(niche)}${own ? '' : ', a sample niche you picked to browse (not your niche)'}`,
    formatWords(profile.format),
    own ? (subs.length ? `subtopics: ${subs.map(q).join(', ')}` : 'no subtopics chosen') : '',
    bw.length ? `left out ideas with the boundary words ${bw.map(q).join(', ')}` : ''].filter(Boolean).join(' · ') + '.';
}
/** The idea records for a batch (the store gives them ids and the batch id). */
export function sampleIdeas(picks = [], profile = {}, niche = '', own = true) {
  return picks.map(s => ({ title: s.title, payoff: s.payoff, hook: s.hook, audience: String(profile.audience || '').slice(0, 120), format: s.format,
    why: SAMPLE_LINE, evidence: [{ kind: 'sample', sampleId: s.id, niche, own, label: SAMPLE_LINE }], source: 'demo_generator', status: 'new', demo: true }));
}
/** Five sample ideas, after a short pretend delay. Fewer than five left: an empty list (the page shows the "seen them all" state). */
export async function generateIdeas({ profile = {}, niche = '', own = true, seen = new Set(), counter = 0, simulateFailures = false } = {}) {
  await wait(500 + Math.random() * 500);
  if (maybeFail(simulateFailures)) throw new Error(FAIL_LINE);
  return sampleIdeas(pickSamples({ profile, niche, own, seen, counter }), profile, niche, own);
}

/**
 * ideaLines({ profile, idea, channels, researchNiche, visible, date }): what a sample idea's card and panel say, worked out now
 * from the answers and the channels on screen. Each line: { kind: 'sample' | 'answer' | 'fact', key, text, quotes, ref? }.
 * Nothing claims the idea fits; only the owner's answers (quoted exactly), the sample's hand-written tags and literal checks.
 */
export function ideaLines({ profile = {}, idea = {}, channels = [], researchNiche = '', visible = () => true, date = (s) => String(s).slice(0, 10) } = {}) {
  const m = sampleOf(idea), s = m?.sample, lines = [{ kind: 'sample', key: 'sample', text: SAMPLE_LINE, quotes: [] }];
  if (!m) return lines;
  const ownNow = !!m.own && sampleNicheFor(profile.niche) === m.niche;
  if (!m.own) lines.push({ kind: 'fact', key: 'browse', text: `Made while you browsed the sample niche ${q(m.niche)}; it was not your niche then.`, quotes: [] });
  if (ownNow && s) for (const t of (profile.subtopics || []).filter(x => s.subtopics.some(y => norm(y) === norm(x))))
    lines.push({ kind: 'answer', key: 'sub', text: `Your subtopic: ${q(t)}. This sample is tagged ${q(s.subtopics.find(y => norm(y) === norm(t)))} by hand.`, quotes: [t] });
  const aud = fieldValue({ subtopics: [], ...profile }, 'audience');
  lines.push(aud ? { kind: 'answer', key: 'aud', text: `Your audience answer: ${q(aud)}.`, quotes: [aud] }
    : { kind: 'fact', key: 'aud', text: 'You have not answered the audience question yet.', quotes: [] });
  // a ranked channel on the Channels tab (same niche) with an upload title that shares a word with this title
  if (researchNiche === m.niche) {
    // the niche's own name and everyday words say nothing about the topic, so they never count as a match
    const nicheW = new Set(tokens(m.niche));
    const cand = uniq(tokens(idea.title).filter(w => w.length > 3 && !SMALL.has(w) && !STOP.has(w) && !UP_FILLER.has(w) && !GENERIC.has(w) && !nicheW.has(w) && !/^\d+$/.test(w)));
    const ranked = channels.filter(c => c.signals?.enough !== false).slice().sort((a, b) => a.rank - b.rank);
    let hit = null;
    for (const pass of [true, false]) {
      for (const c of ranked.filter(c => !!visible(c) === pass)) {
        for (const u of c.uploads || []) { const ut = tokens(String(u.title).split('|')[0]); for (const w of cand) { const x = ut.find(y => sameWord(y, w)); if (x) { hit = { c, u, w: shorter(w, x), hidden: !pass }; break; } } if (hit) break; }
        if (hit) break;
      }
      if (hit) break;
    }
    if (hit) lines.push({ kind: 'fact', key: 'channel', text: `${hit.c.title} posted ${q(hit.u.title)} on ${date(hit.u.publishedAt)}. Both titles contain ${q(hit.w)}.`, quotes: [], ref: { channelId: hit.c.id, channelTitle: hit.c.title, uploadId: hit.u.id, uploadTitle: hit.u.title, word: hit.w, hidden: hit.hidden } });
  }
  // boundaries: a plain word test, said exactly as done
  const bw = boundaryWords(profile.boundaries || []);
  if (bw.length) {
    const hits = boundaryHits(`${idea.title} ${idea.hook} ${idea.payoff}`, profile.boundaries);
    const tested = uniq(bw.flatMap(x => x.ws));
    lines.push(hits.length
      ? { kind: 'answer', key: 'bound', warn: true, text: `Has ${q(hits[0].w)}, a word from your boundary ${q(hits[0].b)}.`, quotes: [hits[0].b] }
      : { kind: 'fact', key: 'bound', text: `Word test only: none of these words from your boundaries is in the title, hook or “Viewer gets” line: ${tested.map(q).join(', ')}. A word test cannot judge meaning, so read the idea against your boundaries yourself.`, quotes: [] });
  }
  lines.push({ kind: 'answer', key: 'format', text: `Planned as ${idea.format === 'short' ? 'a Short' : 'a long video'}. Your format answer: ${q(formatLabel(profile))}.`, quotes: [formatLabel(profile)] });
  return lines;
}

/* ---------- self-check (verification only, not UI) ---------- */
const CHECK_PROFILES = [
  { niche: 'History', subtopics: ['Ancient world', 'Empires', 'Inventions'], format: 'long', lengthMin: 8 },
  { niche: 'History', subtopics: ['Wars and battles'], format: 'both', lengthMin: 10, boundaries: ['No violence or gore', 'No politics'] },
  { niche: 'Everyday science explained', subtopics: ['Physics', 'Biology', 'Space'], format: 'short', lengthMin: 1 },
  { niche: 'Personal finance basics', subtopics: ['Budgeting', 'Saving', 'Debt'], format: 'long', lengthMin: 8, boundaries: ['No financial advice'] },
  { niche: 'Bicycle repair', subtopics: ['Brakes', 'Gears'], format: 'long', lengthMin: 8, browse: 'Tech explained' },
  ...SAMPLE_NICHES.map(n => ({ niche: n, subtopics: [], format: 'both', lengthMin: 8 }))
];
const BANNED = /rarely|matches your|checked against|asks for|counts as part|tubeline counts|names your|is about your|recurring topic|richard|\bai\b|fits your|perfect for/i;
/** Run many setups through research, the drawer and every batch until the samples run out. Returns a list of problems (empty = fine). */
export function selfCheck(profiles = CHECK_PROFILES) {
  const problems = [], say = (p, msg) => problems.push(`[${p.niche}${p.subtopics?.length ? ' / ' + p.subtopics.join(', ') : ''}] ${msg}`);
  for (const n of SAMPLE_NICHES) for (const s of SAMPLES[n]) {
    const at = (msg) => problems.push(`[sample ${s.id}] ${msg}`);
    if (!['long', 'short'].includes(s.format)) at('format is not long or short');
    if (!s.subtopics?.length) at('no subtopic tags');
    if (s.title.length > 100) at(`title is ${s.title.length} characters (max 100)`);
    if (s.payoff.length > 200) at(`payoff is ${s.payoff.length} characters (max 200)`);
    if (s.hook.length > 240) at(`hook is ${s.hook.length} characters (max 240)`);
    if (SAMPLES[n].filter(x => norm(x.title) === norm(s.title)).length > 1) at('title repeated in its niche');
  }
  for (const p0 of profiles) {
    const base = { name: '', subtopics: [], boundaries: [], format: 'long', lengthMin: 8, language: 'English', audience: 'Curious adults', ...p0 };
    const p = researchProfile(base, p0.browse);
    if (!p) { say(base, 'no research profile'); continue; }
    const display = ['name', 'niche', 'audience', 'format', 'voice', 'goals', 'budget', 'timezone', 'boundaries', 'availability'].map(k => fieldValue(base, k)).join('\n');
    const quoted = (line) => { for (const x of line.quotes || []) if (!display.includes(x)) say(p, `quote not in Settings: “${x}” in: ${line.text}`); if (BANNED.test(line.text)) say(p, `banned wording: ${line.text}`); };
    quoted(describeMatch(p));
    const R = demoResearch(p), ranked = R.channels.filter(c => c.signals.enough);
    ranked.forEach((c, k) => {
      if (c.rank !== k + 1) say(p, `rank ${c.rank} at position ${k + 1}`);
      if (c.score !== scoreOf(c.fit, c.momentum)) say(p, `${c.title}: score ${c.score} is not 0.6×${c.fit}+0.4×${c.momentum}`);
      if (k && c.score > ranked[k - 1].score) say(p, `${c.title} out of order`);
      if (c.fit !== fitParts(p, c).fit) say(p, `${c.title}: stored fit ${c.fit} differs from its listed uploads`);
    });
    for (const c of R.channels) for (const l of channelLines(p, c)) quoted(l);
    const own = !p.sampleBrowse, niche = p.niche, tags = chosenTags(p, niche).map(norm);
    let ideas = [], b = 0;
    for (; b < 40; b++) {
      const seen = seenSampleIds(ideas, niche, '');
      const picks = pickSamples({ profile: p, niche, own, seen, counter: b * 31 + 1 });
      const st = sampleStock(p, niche, seen);
      if (!picks.length) { if (st.fresh >= 5) say(p, `batch ${b + 1} empty with ${st.fresh} left`); break; }
      if (picks.length !== 5) say(p, `batch ${b + 1} has ${picks.length} ideas`);
      const per = {}; for (const s of picks) for (const t of s.subtopics.map(norm).filter(t => tags.includes(t))) per[t] = (per[t] || 0) + 1;
      for (const [t, v] of Object.entries(per)) if (v > 2) say(p, `batch ${b + 1}: ${v} ideas tagged “${t}”`);
      const recs = sampleIdeas(picks, p, niche, own).map((x, k) => ({ ...x, id: `i${b}_${k}`, createdAt: new Date(Date.now() + b).toISOString() }));
      for (const i of recs) {
        if (seen.has(sampleOf(i).sampleId)) say(p, `repeated sample ${i.title}`);
        if (!wantFormats(p.format).includes(i.format)) say(p, `wrong format: ${i.title}`);
        if (boundaryHits(`${i.title} ${i.hook} ${i.payoff}`, p.boundaries).length) say(p, `boundary word in ${i.title}`);
        for (const l of ideaLines({ profile: base, idea: i, channels: R.channels, researchNiche: R.niche })) {
          quoted(l);
          if (l.key === 'sub' && !(own && tags.includes(norm(l.quotes[0])) && sampleOf(i).sample.subtopics.map(norm).includes(norm(l.quotes[0])))) say(p, `subtopic claim false: ${l.text}`);
          if (l.key === 'channel') { const c = R.channels.find(x => x.id === l.ref.channelId), u = c?.uploads.find(x => x.id === l.ref.uploadId);
            if (!u || !tokens(u.title).some(t => sameWord(t, l.ref.word) || t.startsWith(l.ref.word)) || !tokens(i.title).some(t => sameWord(t, l.ref.word) || t.startsWith(l.ref.word))) say(p, `channel claim false: ${l.text} / ${i.title}`); }
        }
      }
      quoted({ text: batchSummary(p, niche, own), quotes: [] });
      ideas = ideas.concat(recs);
    }
    if (b === 0) say(p, 'not even one batch');
  }
  return problems;
}

/* ---------- the live path: switched off until YouTube is connected and the server step exists ---------- */
export async function liveResearch() { throw new Error('not connected yet'); }
export async function liveIdeas() { throw new Error('not connected yet'); }
