/**
 * Star Chart, the third telling (designer 2026-12-24: a real ship flying "one star to another ... with this pace and
 * with these maneuvers, it looks silly"; option A): the Flagship is seen close, charges and jumps; only the light
 * she has become races from star to star; then she drops out of the jump, calm, beside the finished constellation.
 *
 * LEAD seconds of ship come first; from then on every moment is the first film's (CHART in ../timeline.ts), LEAD
 * later. In seconds of film at Normal speed.
 */

import { CHART } from "../timeline.js";

export const LEAD = 2.4;
const late = (t: number): number => Math.round((t + LEAD) * 100) / 100;
export const LEAP = {
  FILM_SECONDS: late(CHART.FILM_SECONDS),
  ACT_AT: [0, 2.9, late(CHART.ACT_AT[1]), late(CHART.ACT_AT[2]), late(CHART.ACT_AT[3])] as const,
  ACT_NAMES: ["Final jump", ...CHART.ACT_NAMES] as readonly string[],
  /** Her drive begins to charge (sound hook); she jumps (sound hook); she drops out of it (sound hook). */
  CHARGE_AT: 0.5,
  JUMP_AT: 2.3,
  BACK_AT: 7.75,
  RESOLVE_AT: late(CHART.RESOLVE_AT),
  DEBRIEF_AT: late(CHART.DEBRIEF_AT),
  STILL_AT: late(CHART.STILL_AT),
} as const;

/** The first film's time at this film's time t (it takes over where this one cannot be drawn). */
export function firstLeapTime(t: number): number {
  const meet = LEAD + CHART.IGNITE_AT;
  return t < meet ? (t / meet) * CHART.IGNITE_AT : t - LEAD;
}
