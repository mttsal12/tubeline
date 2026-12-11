/* Tubeline demo: the example project "What if the Moon disappeared tonight?" (video vid_d6, seed 'moon').
 * Three SHORT vertical takes (9:16, for YouTube Shorts and TikTok) of the same idea, each under a minute: an example
 * script written for the demo and checked against the sources listed in each take's claims. Every source was opened
 * again and checked against the short scripts on 2026-12-07 by an independent fact-check (one paywalled paper excepted:
 * see claim b-c7's note). Not written by RICHARD's AI. Generated file: plain ES module, no imports. dur = max(3, round(words / 2.5)) (about 150 words a minute): the same rule Studio
 * uses when you change a scene's words, so opening a scene without changing it never re-times it.
 * `thumbnail` is the vertical cover.
 * 2026-12-07 (R17): Take A scene a03 shortened by one word ("The Sun holds it, not the Moon", the wording Take B's b03 already
 * uses for the same source, claim a-c2) so Take A runs 49 seconds, inside Studio's length rule for the default 45-second answer
 * (within 10%). All three takes now run 48 or 49 seconds.
 * 2026-12-07 (R18): each take has `sayExample` {word, sayAs}: a word from that take's OWN script, used as the example in
 * Studio's pronunciation box (production-demo.js sayExample), so Take A never shows a name only its sources use.
 * 2026-12-07 (R19): each take's treatment hook and structure start "In the example script:", so the words stored on a take stay
 * true after the owner changes scene words (production-demo.js treatmentNow says how the version shown differs). The hook quotes
 * scene 1 exactly as written; the structures say the same plan as before in other words (no fact changed).
 * 2026-12-07 (R20): claims a-c10 and b-c5 (NASA NTRS 20140011208, Lissauer, Barnes and Chambers) re-read against the abstract:
 * the narrow range (22.1 to 24.5 degrees) is the earlier work the abstract sums up, and the "significantly more over 100,000
 * year timescales" result is the abstract's own, so the claim now says which is which. The scenes did not change. Style tags
 * (Settings > What RICHARD learned, and "Watch first") now describe only what the takes really do: Take B is a myth check
 * with verdicts, not a story; "Fast hook" and "Calm pace" are gone because all three openings run 3 seconds and every scene
 * is timed at the same 2.5 words a second. Take A opens with a question, Take B puts its sources on screen (scenes b06, b07),
 * and Take C shows the night sky (scenes c02, c06, c09).
 * 2026-12-07 (R24): Take B scene b05 and Take B's description said the tilt changes "only over millions of years". Its source,
 * claim b-c5 (NASA NTRS 20140011208, Lissauer, Barnes and Chambers), says a moonless Earth's tilt "varies significantly more
 * than that of the actual Earth over 100,000 year timescales", so both now say "over about a hundred thousand years, not
 * overnight", no more than the source. b05 is 15 words, so it is re-timed by the rule above from 5 to 6 seconds: Take B runs
 * 49 seconds. Take A's countdown ("Millions of years later, that tilt could wander far more") is unchanged.
 * 2026-12-11 (R48): each take has `kind` (contracts.js VIDEO_KINDS), the kind of Short its script is: A a countdown, B a myth check,
 * C a demonstration (the ball-and-lamp model). Live's "Kind of video" groups Shorts by it. No words on screen changed. */
export const SEED = {
  key: 'moon',
  title: 'What if the Moon disappeared tonight?',
  /* shown on the idea in Research in place of its old fixture note */
  ideaNote: 'The demo\'s example project: three short vertical takes, each under a minute, with example scripts written for the demo and checked against the sources listed.',
  takes: [
    {
      label: 'A',
      kind: 'Countdown',   // R48: its kind of Short (contracts.js VIDEO_KINDS), for Live's "Kind of video"
      angle: 'Countdown: what changes in the first second, hour, night and year, then over millions of years, if the Moon vanishes.',
      treatment: {
        hook: 'In the example script: “What if the Moon disappeared tonight?”',
        structure: 'In the example script: a fast countdown (first second, hour one, night one, year one, millions of years), one change per cut, ending on the real Moon and looping back to the opening question.',
        visualApproach: 'Diagrams: the night sky, a running timeline, Earth alone in its orbit, tides, the tilt, and the Moon drifting away.',
        tags: ['Countdown', 'Question hook', 'Diagrams', 'Numbers']
      },
      title: 'What If the Moon Disappeared Tonight?',
      description: 'A thought experiment in under a minute: the Moon vanishes tonight. No bang, Earth keeps its orbit and the seasons stay. Tides shrink, nights get darker, eclipses end, and over millions of years Earth\'s tilt gets less steady.\n\nSources:\n- NASA Science: How Does Webb See Back in Time?; Tides; Moonlight; Eclipses and the Moon; Milankovitch (Orbital) Cycles and Their Role in Earth\'s Climate\n- NASA Space Place: What Is Gravity?; What Causes the Seasons?\n- NOAA National Ocean Service: Are tides higher when the moon is directly overhead?\n- NASA Watch the Skies blog (2025): Bright Moonlight Could Interfere with View of Perseids’ Peak\n- NASA Technical Reports Server: Rotation of a Moonless Earth (Lissauer, Barnes and Chambers)\n- NASA Goddard Space Flight Center: Measuring the Moon\'s Distance (Apollo laser ranging)\n\n#moon #space #science',
      thumbnail: { text: 'Moon gone. Now what?', motif: 'earth_moon', hue: 222 },
      /* scene a05 says "meteors" */
      sayExample: { word: 'meteors', sayAs: 'MEE-tee-urz' },
      scenes: [
        {
          id: 'a01',
          text: 'What if the Moon disappeared tonight?',
          dur: 3,
          visual: { kind: 'night_sky', caption: 'What if the Moon disappeared?', params: { light: 'full' } },
          claimIds: []
        },
        {
          id: 'a02',
          text: 'First second: no bang. Its last light keeps arriving for one point three seconds.',
          dur: 6,
          visual: {
            kind: 'timeline',
            caption: 'First second: no bang',
            params: {
              marks: [
                { label: 'First second' },
                { label: 'Hour one' },
                { label: 'Night one' },
                { label: 'Year one' },
                { label: 'Millions of years' }
              ],
              at: 0
            }
          },
          claimIds: ['a-c1']
        },
        {
          id: 'a03',
          text: 'Earth stays in orbit. The Sun holds it, not the Moon.',
          dur: 4,
          visual: {
            kind: 'earth_moon',
            caption: 'Earth keeps its orbit',
            params: { moon: 'gone', label: 'Still circling the Sun' }
          },
          claimIds: ['a-c2']
        },
        {
          id: 'a04',
          text: 'Hour one: no giant wave. Tides start shrinking, but the Sun keeps a smaller tide.',
          dur: 6,
          visual: { kind: 'tides', caption: 'Hour one: smaller tides', params: { moon: 'gone' } },
          claimIds: ['a-c3', 'a-c4']
        },
        {
          id: 'a05',
          text: 'Night one: new-moon dark, and every night after. Away from street lights, you\'d spot more meteors.',
          dur: 6,
          visual: { kind: 'night_sky', caption: 'Night one: darker skies', params: { light: 'none' } },
          claimIds: ['a-c5', 'a-c6']
        },
        {
          id: 'a06',
          text: 'Year one: no eclipses. Today there are four to seven a year.',
          dur: 5,
          visual: {
            kind: 'timeline',
            caption: 'Year one: no eclipses',
            params: {
              marks: [
                { label: 'First second' },
                { label: 'Hour one' },
                { label: 'Night one' },
                { label: 'Year one' },
                { label: 'Millions of years' }
              ],
              at: 3
            }
          },
          claimIds: ['a-c7']
        },
        {
          id: 'a07',
          text: 'The seasons stay. They come from Earth\'s twenty-three point four degree tilt, not the Moon.',
          dur: 6,
          visual: { kind: 'tilt', caption: 'Seasons stay: a 23.4° tilt', params: { degrees: 23.4, wobble: false } },
          claimIds: ['a-c8', 'a-c9']
        },
        {
          id: 'a08',
          text: 'Millions of years later, that tilt could wander far more. The Moon helps hold it steady.',
          dur: 6,
          visual: { kind: 'tilt', caption: 'Ages later: a wobblier tilt', params: { degrees: 23.4, wobble: true } },
          claimIds: ['a-c10']
        },
        {
          id: 'a09',
          text: 'The real Moon drifts away about three point eight centimetres a year. It won\'t vanish tonight, but...',
          dur: 7,
          visual: {
            kind: 'earth_moon',
            caption: 'Drifting away, slowly',
            params: { moon: 'present', label: 'About 3.8 cm farther a year' }
          },
          claimIds: ['a-c11']
        }
      ],
      claims: [
        {
          id: 'a-c1',
          text: 'Light from the Moon is about 1.3 seconds old when it reaches Earth.',
          source: {
            title: 'How Does Webb See Back in Time?',
            publisher: 'NASA Science',
            url: 'https://science.nasa.gov/mission/webb/science-overview/science-explainers/how-does-webb-see-back-in-time/'
          },
          status: 'sourced',
          note: 'So the Moon stays in view for about 1.3 seconds after it vanishes. "No bang" is the premise of the thought experiment: the Moon simply stops being there, so nothing collides.'
        },
        {
          id: 'a-c2',
          text: 'The Sun\'s gravity keeps Earth in orbit around it; gravity also keeps the Moon in orbit around Earth.',
          source: {
            title: 'What Is Gravity?',
            publisher: 'NASA Space Place',
            url: 'https://spaceplace.nasa.gov/what-is-gravity/en/'
          },
          status: 'sourced',
          note: 'Source: "The sun\'s gravity keeps Earth in orbit around it." That Earth keeps its orbit if the Moon vanishes is reasoning from this.'
        },
        {
          id: 'a-c3',
          text: 'Tides are very long-period waves that move through the ocean.',
          source: {
            title: 'Are tides higher when the moon is directly overhead?',
            publisher: 'NOAA National Ocean Service',
            url: 'https://oceanservice.noaa.gov/facts/moon-tide.html'
          },
          status: 'sourced',
          note: 'Source: tides are "very long-period waves". That there is no giant wave, and that the Moon\'s share of the tide would die away over hours and days, is reasoning from this.'
        },
        {
          id: 'a-c4',
          text: 'The Sun provides a little less than half of the Moon\'s tide-generating force.',
          source: { title: 'Tides', publisher: 'NASA Science', url: 'https://science.nasa.gov/moon/tides/' },
          status: 'sourced',
          note: 'So a smaller tide, raised by the Sun, would remain.'
        },
        {
          id: 'a-c5',
          text: 'Moonlight is reflected sunlight, and a full Moon reflects enough to cast sharp shadows.',
          source: { title: 'Moonlight', publisher: 'NASA Science', url: 'https://science.nasa.gov/moon/moonlight/' },
          status: 'sourced',
          note: 'That every night would be as dark as a new-moon night is reasoning from this.'
        },
        {
          id: 'a-c6',
          text: 'Under dark skies about 40 to 50 Perseid meteors an hour can be seen; with a bright Moon, 10 to 20 an hour or fewer.',
          source: {
            title: 'Bright Moonlight Could Interfere with View of Perseids’ Peak',
            publisher: 'NASA Watch the Skies blog (2025)',
            url: 'https://www.nasa.gov/blogs/watch-the-skies/2025/08/08/bright-moonlight-could-interfere-with-view-of-perseids-peak/'
          },
          status: 'sourced',
          note: 'Supports "you\'d spot more meteors" without moonlight. The script says "away from street lights" because the source\'s counts are for dark skies.'
        },
        {
          id: 'a-c7',
          text: 'Earth, Moon and Sun line up for four to seven eclipses a year; in a lunar eclipse Earth\'s shadow falls on the Moon, in a solar eclipse the Moon blocks the Sun.',
          source: {
            title: 'Eclipses and the Moon',
            publisher: 'NASA Science',
            url: 'https://science.nasa.gov/moon/eclipses/'
          },
          status: 'sourced',
          note: 'With no Moon there are no eclipses of either kind: reasoning from this.'
        },
        {
          id: 'a-c8',
          text: 'Earth\'s tilted axis causes the seasons.',
          source: {
            title: 'What Causes the Seasons?',
            publisher: 'NASA Space Place',
            url: 'https://spaceplace.nasa.gov/seasons/en/'
          },
          status: 'sourced'
        },
        {
          id: 'a-c9',
          text: 'Earth\'s axis is currently tilted about 23.4 degrees.',
          source: {
            title: 'Milankovitch (Orbital) Cycles and Their Role in Earth\'s Climate',
            publisher: 'NASA Science',
            url: 'https://science.nasa.gov/science-research/earth-science/climate-science/milankovitch-orbital-cycles-and-their-role-in-earths-climate/'
          },
          status: 'sourced'
        },
        {
          id: 'a-c10',
          text: 'Earlier work, summed up in this abstract, found the Moon keeps Earth\'s tilt within a narrow range, 22.1 to 24.5 degrees. This study found that without the Moon the tilt varies significantly more over 100,000-year timescales.',
          source: {
            title: 'Rotation of a Moonless Earth (abstract)',
            publisher: 'NASA Technical Reports Server (Lissauer, Barnes and Chambers)',
            url: 'https://ntrs.nasa.gov/citations/20140011208'
          },
          status: 'sourced',
          note: 'How far it could wander is debated: a 1993 study (Laskar and others, Nature) found a chaotic zone from nearly 0 to about 85 degrees; later simulations (this abstract) found a band typically 20 to 25 degrees wide for hundreds of millions of years. Either way, over ages, not overnight.'
        },
        {
          id: 'a-c11',
          text: 'Laser pulses timed off a reflector left by Apollo show the Moon receding from Earth by about 3.8 cm a year.',
          source: {
            title: 'Measuring the Moon\'s Distance (Apollo laser ranging)',
            publisher: 'NASA Goddard Space Flight Center',
            url: 'https://eclipse.gsfc.nasa.gov/help/ApolloLaser.html'
          },
          status: 'sourced',
          note: '"It won\'t vanish tonight" follows from this: the real Moon moves away only about 3.8 cm a year.'
        }
      ]
    },
    {
      label: 'B',
      kind: 'Myth check',   // R48: its kind of Short (contracts.js VIDEO_KINDS), for Live's "Kind of video"
      angle: 'Myth check: three claims about a vanished Moon, each given a verdict.',
      treatment: {
        hook: 'In the example script: “Myth: no Moon means a giant wave. False.”',
        structure: 'In the example script: three myths, each stated, given a verdict and backed by one fact; ends on the score and loops back to the first myth.',
        visualApproach: 'Verdict cards, fact cards that name their source, a side-by-side comparison and one big number.',
        tags: ['Myth check', 'Verdicts', 'Numbers', 'Sources on screen']
      },
      title: 'Moon Gone, Giant Wave? Three Myths Checked',
      description: 'Three claims about a vanished Moon, each given a verdict. No giant wave, no lost orbit. Earth\'s tilt would wobble more, over about a hundred thousand years, not overnight, and scientists still debate how much.\n\nSources:\n- NOAA National Ocean Service: Are tides higher when the moon is directly overhead?\n- NASA Science: Tides\n- NASA Space Place: What Is Gravity?\n- NASA Goddard Space Flight Center: Moon Fact Sheet\n- NASA Technical Reports Server: Rotation of a Moonless Earth (Lissauer, Barnes and Chambers)\n- Nature (Laskar, Joutel and Robutel, 1993): Stabilization of the Earth\'s obliquity by the Moon\n\n#moon #science #mythbusting',
      thumbnail: { text: 'Moon myths, checked', motif: 'myth', hue: 8 },
      /* scene b06 says "Jacques Laskar's team" (French: Jacques sounds like "zhahk") */
      sayExample: { word: 'Jacques', sayAs: 'zhahk' },
      scenes: [
        {
          id: 'b01',
          text: 'Myth: no Moon means a giant wave. False.',
          dur: 3,
          visual: {
            kind: 'myth',
            caption: 'Myth 1 of 3',
            params: { myth: 'No Moon means a giant wave', verdict: 'false' }
          },
          claimIds: ['b-c1']
        },
        {
          id: 'b02',
          text: 'Tides are slow-rising waves. They\'d settle over days to the Sun\'s tide, a little under half the Moon\'s.',
          dur: 7,
          visual: {
            kind: 'compare',
            caption: 'Who raises the tides',
            params: { left: { label: 'Moon', value: '1' }, right: { label: 'Sun', value: 'Just under 1/2' } }
          },
          claimIds: ['b-c1', 'b-c2']
        },
        {
          id: 'b03',
          text: 'Myth: Earth gets flung out of orbit. False. The Sun holds Earth, not the Moon.',
          dur: 6,
          visual: {
            kind: 'myth',
            caption: 'Myth 2 of 3',
            params: { myth: 'Earth gets flung out of orbit', verdict: 'false' }
          },
          claimIds: ['b-c3']
        },
        {
          id: 'b04',
          text: 'The Moon has about one point two percent of Earth\'s mass.',
          dur: 4,
          visual: {
            kind: 'number',
            caption: 'Small next to Earth',
            params: { value: '1.2', unit: '%', label: 'The Moon\'s mass, compared with Earth\'s' }
          },
          claimIds: ['b-c4']
        },
        {
          id: 'b05',
          text: 'Myth: Earth\'s tilt goes wild. Partly true, over about a hundred thousand years, not overnight.',
          dur: 6,
          visual: {
            kind: 'myth',
            caption: 'Myth 3 of 3',
            params: { myth: 'Earth\'s tilt goes wild', verdict: 'partly' }
          },
          claimIds: ['b-c5']
        },
        {
          id: 'b06',
          text: 'In nineteen ninety-three, Jacques Laskar\'s team found that, with no Moon, it could swing from almost zero to about eighty-five degrees.',
          dur: 8,
          visual: {
            kind: 'claim_card',
            caption: 'The 1993 result',
            params: {
              text: 'Without the Moon, the tilt could swing from nearly 0 to about 85 degrees',
              source: 'Nature, 1993 (Laskar, Joutel and Robutel)'
            }
          },
          claimIds: ['b-c6']
        },
        {
          id: 'b07',
          text: 'Later simulations found it typically stays in a band twenty to twenty-five degrees wide, for hundreds of millions of years.',
          dur: 8,
          visual: {
            kind: 'claim_card',
            caption: 'The later result',
            params: {
              text: 'Typically a band 20 to 25 degrees wide, for hundreds of millions of years',
              source: 'Lissauer, Barnes and Chambers (NASA abstract)'
            }
          },
          claimIds: ['b-c7']
        },
        {
          id: 'b08',
          text: 'Score: two false, one partly true. So next time someone says no Moon means a giant wave...',
          dur: 7,
          visual: {
            kind: 'compare',
            caption: 'The score',
            params: { left: { label: 'False', value: '2' }, right: { label: 'Partly true', value: '1' } }
          },
          claimIds: []
        }
      ],
      claims: [
        {
          id: 'b-c1',
          text: 'Tides are very long-period waves that move through the ocean.',
          source: {
            title: 'Are tides higher when the moon is directly overhead?',
            publisher: 'NOAA National Ocean Service',
            url: 'https://oceanservice.noaa.gov/facts/moon-tide.html'
          },
          status: 'sourced',
          note: 'Source: tides are "very long-period waves". That a vanished Moon sends no giant wave, and the water settles over hours and days, is reasoning from this.'
        },
        {
          id: 'b-c2',
          text: 'The Sun provides a little less than half of the Moon\'s tide-generating force.',
          source: { title: 'Tides', publisher: 'NASA Science', url: 'https://science.nasa.gov/moon/tides/' },
          status: 'sourced',
          note: 'So tides would shrink to the Sun\'s share, not vanish.'
        },
        {
          id: 'b-c3',
          text: 'The Sun\'s gravity keeps Earth in orbit around it; gravity also keeps the Moon in orbit around Earth.',
          source: {
            title: 'What Is Gravity?',
            publisher: 'NASA Space Place',
            url: 'https://spaceplace.nasa.gov/what-is-gravity/en/'
          },
          status: 'sourced',
          note: 'Source: "The sun\'s gravity keeps Earth in orbit around it." That Earth keeps its orbit if the Moon vanishes is reasoning from this.'
        },
        {
          id: 'b-c4',
          text: 'The Moon has about 1.2 percent of Earth\'s mass (ratio 0.0123).',
          source: {
            title: 'Moon Fact Sheet',
            publisher: 'NASA Goddard Space Flight Center',
            url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html'
          },
          status: 'sourced'
        },
        {
          id: 'b-c5',
          text: 'Earlier work, summed up in this abstract, found the Moon keeps Earth\'s tilt within a narrow range, 22.1 to 24.5 degrees. This study found that without the Moon the tilt varies significantly more over 100,000-year timescales.',
          source: {
            title: 'Rotation of a Moonless Earth (abstract)',
            publisher: 'NASA Technical Reports Server (Lissauer, Barnes and Chambers)',
            url: 'https://ntrs.nasa.gov/citations/20140011208'
          },
          status: 'sourced',
          note: 'Hence "partly true": the change builds up over very long times, not overnight.'
        },
        {
          id: 'b-c6',
          text: 'A 1993 analysis by Laskar, Joutel and Robutel found that without the Moon, the chaotic zone of Earth\'s tilt would extend from nearly 0 to about 85 degrees.',
          source: {
            title: 'Stabilization of the Earth\'s obliquity by the Moon',
            publisher: 'Nature (Laskar, Joutel and Robutel, 1993)',
            url: 'https://doi.org/10.1038/361615a0'
          },
          status: 'sourced',
          note: 'Abstract on nature.com (read 2026-12-07): "the chaotic zone would then extend from nearly 0° up to about 85°". "Could swing from almost zero to about eighty-five" means the tilt could wander across that zone. Also restated in the NASA abstract by Lissauer, Barnes and Chambers.'
        },
        {
          id: 'b-c7',
          text: 'Simulations of a moonless Earth found the tilt typically stays within a range 20 to 25 degrees wide for hundreds of millions of years.',
          source: {
            title: 'Rotation of a Moonless Earth (abstract)',
            publisher: 'NASA Technical Reports Server (Lissauer, Barnes and Chambers)',
            url: 'https://ntrs.nasa.gov/citations/20140011208'
          },
          status: 'sourced',
          note: 'Source: the tilt "remains within a constrained range, typically 20-25 deg. in extent, for timescales of hundreds of millions of years". Full paper: Icarus 217, 77-87 (2012), paywalled and not opened. A 2014 follow-up (Li and Batygin) suggests it may leave that band over billions of years.'
        }
      ]
    },
    {
      label: 'C',
      kind: 'Demonstration',   // R48: its kind of Short (contracts.js VIDEO_KINDS), for Live's "Kind of video"
      angle: 'See it tonight: look at the Moon, then model a Moonless Earth at home with a ball and a lamp.',
      treatment: {
        hook: 'In the example script: “Make the Moon vanish with one ball.”',
        structure: 'In the example script: look up, then a ball-and-lamp model (phases, an eclipse, hide the ball and see what changes); ends on how slowly the real Moon drifts, then hands you the ball again, which loops back to the opening line.',
        visualApproach: 'A ball and a lamp on a table, the night sky, a lunar eclipse, red crabs and the yearly drift on a ruler.',
        tags: ['Hands-on', 'Diagrams', 'Night sky']
      },
      title: 'What If the Moon Disappeared? Model It With a Ball and a Lamp',
      description: 'What if the Moon disappeared? Model it at home with a ball and a lamp: phases, a lunar eclipse, then hide the ball and see what changes. Then look up tonight.\n\nSources:\n- NASA Science: Moonlight; Eclipses and the Moon\n- NASA Space Place: What Are the Moon\'s Phases?; What Is Gravity?\n- NASA Watch the Skies blog (2025): Bright Moonlight Could Interfere with View of Perseids’ Peak\n- Christmas Island National Park (Parks Australia): Red crab migration\n- NASA Goddard Space Flight Center: Measuring the Moon\'s Distance (Apollo laser ranging)\n\n#moon #astronomy #scienceathome',
      thumbnail: { text: 'Ball, lamp, no Moon', motif: 'at_home', hue: 38 },
      /* scene c08 says "centimetres" */
      sayExample: { word: 'centimetres', sayAs: 'SEN-tih-mee-turz' },
      scenes: [
        {
          id: 'c01',
          text: 'Make the Moon vanish with one ball.',
          dur: 3,
          visual: {
            kind: 'at_home',
            caption: 'Make the Moon vanish at home',
            params: { items: ['ball', 'lamp'], step: 0 }
          },
          claimIds: []
        },
        {
          id: 'c02',
          text: 'Find the Moon when it\'s up. Its light is just sunlight, bounced back.',
          dur: 5,
          visual: { kind: 'night_sky', caption: 'Find the Moon when it\'s up', params: { light: 'full' } },
          claimIds: ['c-c1']
        },
        {
          id: 'c03',
          text: 'Lamp is the Sun, ball is the Moon, your head is Earth. Turn, and watch the phases.',
          dur: 7,
          visual: {
            kind: 'at_home',
            caption: 'Step 1: turn with the ball',
            params: { items: ['ball', 'lamp'], step: 1 }
          },
          claimIds: ['c-c2']
        },
        {
          id: 'c04',
          text: 'Lamp behind you, lift the ball into your head\'s shadow: a lunar eclipse.',
          dur: 5,
          visual: { kind: 'eclipse', caption: 'Your head\'s shadow: an eclipse', params: { type: 'lunar' } },
          claimIds: ['c-c3']
        },
        {
          id: 'c05',
          text: 'Now hide the ball. No Moon, no eclipses, but Earth still circles the Sun.',
          dur: 6,
          visual: { kind: 'at_home', caption: 'Step 2: hide the Moon', params: { items: ['lamp'], step: 2 } },
          claimIds: ['c-c3', 'c-c4']
        },
        {
          id: 'c06',
          text: 'Every night becomes a new-moon night: darker, and better for spotting meteors.',
          dur: 5,
          visual: { kind: 'night_sky', caption: 'Every night new-moon dark', params: { light: 'none' } },
          claimIds: ['c-c1', 'c-c5']
        },
        {
          id: 'c07',
          text: 'Red crabs on Christmas Island spawn in the Moon\'s last quarter. Without it? An open question.',
          dur: 6,
          visual: { kind: 'life', caption: 'Red crabs keep a Moon date', params: { kind: 'crab' } },
          claimIds: ['c-c6']
        },
        {
          id: 'c08',
          text: 'Find three point eight centimetres on a ruler. The real Moon drifts about that much farther away each year.',
          dur: 8,
          visual: { kind: 'orbit_drift', caption: 'About 3.8 cm farther a year', params: { cmPerYear: 3.8 } },
          claimIds: ['c-c7']
        },
        {
          id: 'c09',
          text: 'Too slow to see. To lose the Moon, grab a ball...',
          dur: 4,
          visual: { kind: 'night_sky', caption: 'Too slow to see', params: { light: 'half' } },
          claimIds: ['c-c7']
        }
      ],
      claims: [
        {
          id: 'c-c1',
          text: 'The Moon makes no light of its own: moonlight is reflected sunlight, and a full Moon reflects enough to cast sharp shadows.',
          source: { title: 'Moonlight', publisher: 'NASA Science', url: 'https://science.nasa.gov/moon/moonlight/' },
          status: 'sourced',
          note: 'That every night would be as dark as a new-moon night is reasoning from this.'
        },
        {
          id: 'c-c2',
          text: 'The Sun always lights one half of the Moon; as the Moon goes around Earth, our view of the lit part changes, which gives the phases.',
          source: {
            title: 'What Are the Moon\'s Phases?',
            publisher: 'NASA Space Place',
            url: 'https://spaceplace.nasa.gov/moon-phases/en/'
          },
          status: 'sourced',
          note: 'The lamp does the same to the ball: it lights the half facing it, so turning shows phases.'
        },
        {
          id: 'c-c3',
          text: 'Earth, Moon and Sun line up for four to seven eclipses a year; in a lunar eclipse Earth\'s shadow falls on the Moon, in a solar eclipse the Moon blocks the Sun.',
          source: {
            title: 'Eclipses and the Moon',
            publisher: 'NASA Science',
            url: 'https://science.nasa.gov/moon/eclipses/'
          },
          status: 'sourced',
          note: 'With no Moon there are no eclipses of either kind: reasoning from this.'
        },
        {
          id: 'c-c4',
          text: 'The Sun\'s gravity keeps Earth in orbit around it; gravity also keeps the Moon in orbit around Earth.',
          source: {
            title: 'What Is Gravity?',
            publisher: 'NASA Space Place',
            url: 'https://spaceplace.nasa.gov/what-is-gravity/en/'
          },
          status: 'sourced',
          note: 'Source: "The sun\'s gravity keeps Earth in orbit around it." That Earth keeps circling the Sun without the Moon is reasoning from this.'
        },
        {
          id: 'c-c5',
          text: 'Under dark skies about 40 to 50 Perseid meteors an hour can be seen; with a bright Moon, 10 to 20 an hour or fewer.',
          source: {
            title: 'Bright Moonlight Could Interfere with View of Perseids’ Peak',
            publisher: 'NASA Watch the Skies blog (2025)',
            url: 'https://www.nasa.gov/blogs/watch-the-skies/2025/08/08/bright-moonlight-could-interfere-with-view-of-perseids-peak/'
          },
          status: 'sourced',
          note: 'Supports "better for spotting meteors" without moonlight. The counts are for dark skies, away from street lights.'
        },
        {
          id: 'c-c6',
          text: 'Christmas Island red crabs spawn before dawn on a receding high tide during the last quarter of the Moon.',
          source: {
            title: 'Red crab migration',
            publisher: 'Christmas Island National Park (Parks Australia)',
            url: 'https://christmasislandnationalpark.gov.au/discover/highlights/red-crab-migration/'
          },
          status: 'sourced',
          note: 'What the crabs would do without the Moon is not covered by this source; the script calls it an open question.'
        },
        {
          id: 'c-c7',
          text: 'Laser pulses timed off a reflector left by Apollo show the Moon receding from Earth by about 3.8 cm a year.',
          source: {
            title: 'Measuring the Moon\'s Distance (Apollo laser ranging)',
            publisher: 'NASA Goddard Space Flight Center',
            url: 'https://eclipse.gsfc.nasa.gov/help/ApolloLaser.html'
          },
          status: 'sourced',
          note: '"Too slow to see" follows from this: about 3.8 cm a year is far too little to notice from one night to the next.'
        }
      ]
    }
  ]
};
