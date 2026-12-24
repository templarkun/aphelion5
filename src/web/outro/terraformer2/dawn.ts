/**
 * Terraformer 2.0, the longer telling (designer 2026-12-24: victory outros of 16 to 25 seconds, with new
 * scenes, "not just stretch the time"). Until the last pylon has anchored every moment is the first film's
 * (timeline.ts), so its sound still fits. Then, in seconds of film at Normal speed:
 *
 *   Act 4  12.4 - 16.2  first light: the sun comes over the edge, the fronts have met and the living land and
 *                       sea run outwards from the sector; the camera goes down and skims the new coast
 *   Act 5  16.2 -       living world: it rises until the whole curve of the world lies blue and green below
 */

export const DAWN = {
  FILM_SECONDS: 21.0,
  ACT_AT: [0, 4.2, 9.0, 12.4, 16.2] as const,
  ACT_NAMES: ["Orbital deployment", "Controlled descent", "Anchor lock", "First light", "Living world"] as const,
  /** The sun comes over the edge (sound hook) and stands clear in the morning. */
  SUN_AT: 12.4,
  SUN_FULL: 19.5,
  /** The wave of life leaves the sector (sound hook) and has passed the horizon. */
  WAVE_AT: 13.0,
  WAVE_FULL: 18.4,
  /** The last chord (sound hook), then the Debrief card. */
  RESOLVE_AT: 17.2,
  DEBRIEF_AT: 18.8,
  /** The moment shown as one still picture with reduced motion or the Instant speed. */
  STILL_AT: 20.8,
} as const;

const unit = (u: number) => Math.min(1, Math.max(0, u));

export function dawnAct(t: number): number {
  let n = 0;
  for (const a of DAWN.ACT_AT) if (t >= a) n++;
  return Math.max(1, n);
}
/** How far the sun has risen, 0..1 (quick at first, while it breaks over the edge). */
export const sunUp = (t: number): number => 1 - Math.pow(1 - unit((t - DAWN.SUN_AT) / (DAWN.SUN_FULL - DAWN.SUN_AT)), 1.8);
/** How far the living land reaches from the middle of the sector (ship units; 0 until the wave leaves). */
export function lifeReach(t: number): number {
  const u = unit((t - DAWN.WAVE_AT) / (DAWN.WAVE_FULL - DAWN.WAVE_AT));
  return u <= 0 ? 0 : 34 + 820 * Math.pow(u, 1.9);
}
/** How much of the world the caption counts as living, 0..100. */
export const lifePercent = (t: number): number => Math.round(100 * unit((t - DAWN.WAVE_AT) / (DAWN.WAVE_FULL - DAWN.WAVE_AT)));

/** The first film's time at this film's time t: the same until the pylons stand, then its sunrise, slower. */
export function firstDawnTime(t: number): number {
  if (t <= 11.9) return t;
  if (t <= DAWN.DEBRIEF_AT) return 11.9 + ((t - 11.9) / (DAWN.DEBRIEF_AT - 11.9)) * 1.3;
  return 13.2 + (t - DAWN.DEBRIEF_AT);
}
