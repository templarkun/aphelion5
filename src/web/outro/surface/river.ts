/**
 * Surface Terraform, the longer telling (designer 2026-12-24: victory outros of 16 to 25 seconds, with new
 * scenes, "not just stretch the time"). Until the river beds are full every moment is the first film's
 * (timeline.ts), so its sound still fits. Then, in seconds of film at Normal speed:
 *
 *   Act 4  10.0 - 14.8  first river: the camera flies low down the new river, between the spires, out of the canyon
 *   Act 5  14.8 -       living world: beyond the canyon's mouth a whole basin has become a sea; the camera climbs
 *                       over it, the other pylons standing far out, the ship coming down through the clear air
 */

export const RIVER = {
  FILM_SECONDS: 20.5,
  ACT_AT: [0, 3.0, 6.5, 10.0, 14.8] as const,
  ACT_NAMES: ["Spire ignition", "Atmospheric cleansing", "Hydrological shift", "First river", "Living world"] as const,
  /** The camera sets off down the river (sound hook). */
  FLIGHT_AT: 10.2,
  /** The cargo lifters pass over the camera (sound hook, a little before). */
  LIFTERS_AT: 10.9,
  /** The canyon opens on the sea (sound hook). */
  SEA_AT: 14.8,
  /** The capital ship is heard coming down (sound hook). */
  SHIP_AT: 15.6,
  /** The last chord (sound hook), then the Debrief card. */
  RESOLVE_AT: 16.6,
  DEBRIEF_AT: 18.0,
  /** The moment shown as one still picture with reduced motion or the Instant speed. */
  STILL_AT: 20.2,
} as const;

export function riverAct(t: number): number {
  let n = 0;
  for (const a of RIVER.ACT_AT) if (t >= a) n++;
  return Math.max(1, n);
}
/** How far the water has run from the spires' feet (ship units): the river first, then out over the basin. */
export function waterRun(t: number): number {
  const u = Math.min(1, Math.max(0, (t - 6.6) / 2.8));
  const v = Math.max(0, t - 9.0);
  return 165 * Math.pow(u, 0.85) + 420 * v * v;
}
/** How far the wet front has run over the rock. */
export function wetRun(t: number): number {
  const u = Math.min(1, Math.max(0, (t - 6.75) / 3.15));
  const v = Math.max(0, t - 9.2);
  return 190 * Math.pow(u, 0.9) + 420 * v * v;
}

/** The first film's time at this film's time t: the same until its last act, then its slow pan, longer. */
export function firstRiverTime(t: number): number {
  if (t <= 10) return t;
  if (t <= RIVER.DEBRIEF_AT) return 10 + ((t - 10) / (RIVER.DEBRIEF_AT - 10)) * 0.6;
  return 10.6 + (t - RIVER.DEBRIEF_AT);
}
