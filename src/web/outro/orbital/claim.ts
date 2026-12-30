/**
 * Orbital Claim, the longer telling (designer 2026-12-24: victory outros of 16 to 25 seconds, with new
 * scenes, "not just stretch the time"): what happens after the grid has swept the region. Until then every
 * moment is the first film's (timeline.ts), so its sound still fits. In seconds of film at Normal speed.
 *
 *   Act 4   9.8 - 15.2  the Company builds: towers rise hexagon by hexagon, the camera flies low between them
 *   Act 5  15.2 -       a beacon for every mission won lights along the horizon, the grid runs round the
 *                       world, the sun comes up over it; the Debrief slides in
 */

export const CLAIM = {
  FILM_SECONDS: 20.8,
  ACT_AT: [0, 3.0, 6.5, 9.8, 15.2] as const,
  ACT_NAMES: ["Extraction beacon", "Geostationary lock", "Territory annexation", "Foundations", "World claimed"] as const,
  /** The towers rise in a wave that leaves the tether at BUILD_AT and has passed the last of them at BUILD_FULL (sound hook). */
  BUILD_AT: 10.0,
  BUILD_FULL: 13.8,
  /** How far out towers stand, and how far behind the wave's front one is finished (ship units). */
  BUILD_REACH: 62,
  BUILD_DEPTH: 13,
  /** The beacons: the first and the last, one per mission won (sound hook each). */
  BEACON_AT: 15.7,
  BEACON_END: 17.6,
  /** The grid runs on from the region round the curve of the world. */
  WORLD_AT: 15.6,
  WORLD_FULL: 18.6,
  /** The sun comes up (sound hook) and stands clear of the edge. */
  DAWN_AT: 16.8,
  DAWN_FULL: 20.2,
  /** The last chord (sound hook), then the Debrief card. */
  RESOLVE_AT: 17.8,
  DEBRIEF_AT: 18.8,
  /** The moment shown as one still picture with reduced motion or the Instant speed. */
  STILL_AT: 20.6,
} as const;

const unit = (u: number) => Math.min(1, Math.max(0, u));
const soft = (u: number) => u * u * (3 - 2 * u);

export function claimAct(t: number): number {
  let n = 0;
  for (const a of CLAIM.ACT_AT) if (t >= a) n++;
  return Math.max(1, n);
}
/** How far the wave of building has come (ship units from the tether; its last towers need BUILD_DEPTH more). */
export function buildFront(t: number): number {
  const u = unit((t - CLAIM.BUILD_AT) / (CLAIM.BUILD_FULL - CLAIM.BUILD_AT));
  return u * (CLAIM.BUILD_REACH + CLAIM.BUILD_DEPTH);
}
export const built = (t: number): number => unit((t - CLAIM.BUILD_AT) / (CLAIM.BUILD_FULL - CLAIM.BUILD_AT));
export function beaconTimes(missions: number): number[] {
  const n = Math.max(1, missions);
  return Array.from({ length: n }, (_, i) => (n === 1 ? CLAIM.BEACON_AT + 0.6 : CLAIM.BEACON_AT + ((CLAIM.BEACON_END - CLAIM.BEACON_AT) * i) / (n - 1)));
}
export const beaconsLit = (t: number, missions: number): number => beaconTimes(missions).filter((b) => t >= b).length;
export const worldReach = (t: number): number => soft(unit((t - CLAIM.WORLD_AT) / (CLAIM.WORLD_FULL - CLAIM.WORLD_AT)));
export const dawn = (t: number): number => soft(unit((t - CLAIM.DAWN_AT) / (CLAIM.DAWN_FULL - CLAIM.DAWN_AT)));

/** The first film's time at this film's time t: the same until the grid is full, then its slow drift, longer. */
export function firstClaimTime(t: number): number {
  if (t <= 9.4) return t;
  if (t <= CLAIM.DEBRIEF_AT) return 9.4 + ((t - 9.4) / (CLAIM.DEBRIEF_AT - 9.4)) * 0.7;
  return 10.1 + (t - CLAIM.DEBRIEF_AT);
}
