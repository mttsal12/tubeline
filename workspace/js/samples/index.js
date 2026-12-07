/* Hand-written sample video ideas for the demo, one list per niche the setup offers.
 * Each idea: { id, title, payoff, hook, format: 'long' | 'short', subtopics: [tags written by hand], angle, subject }.
 * These are examples written for the demo, not made for anyone's channel. Real ideas come from RICHARD's AI later,
 * once the owner approves the cost.
 */
import { SAMPLES as science } from './science.js';
import { SAMPLES as world } from './world.js';
import { SAMPLES as moneyTech } from './money-tech.js';
import { SAMPLES as stories } from './stories.js';

export const SAMPLES = Object.freeze({ ...science, ...world, ...moneyTech, ...stories });
/** The niches that have samples, in a fixed order (the order the setup lists them in, where it has them). */
const SETUP_ORDER = ['Everyday science explained', 'Space and astronomy', 'History', 'Personal finance basics', 'Tech explained', 'True crime and mysteries', 'Psychology',
  'Geography and travel facts', 'Health and fitness facts', 'Cooking and food science', 'Gaming lore', 'Nature and animals', 'Business stories', 'Motivation and self-improvement'];
export const SAMPLE_NICHES = Object.freeze([...SETUP_ORDER.filter(n => SAMPLES[n]), ...Object.keys(SAMPLES).filter(n => !SETUP_ORDER.includes(n))]);
/** The sample list's own name for a niche answer, matched without regard to capitals or spaces; '' when there is none. */
export function sampleNicheFor(niche) {
  const k = String(niche || '').trim().toLowerCase();
  return SAMPLE_NICHES.find(n => n.toLowerCase() === k) || '';
}
/** One sample by id (with its niche), or null. */
export function sampleById(id) {
  for (const n of SAMPLE_NICHES) { const s = SAMPLES[n].find(x => x.id === id); if (s) return { ...s, niche: n }; }
  return null;
}
