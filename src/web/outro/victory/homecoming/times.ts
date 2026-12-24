/**
 * The moments of Homecoming, second telling (designer 2026-12-24: longer victory outros, 16 to 25
 * seconds, "add more interesting scenes ... not just stretch the time"; "I don't want stereotypical
 * fireworks ... something sci-fi, futuristic, unusual"). In seconds. The first film keeps its own
 * shorter times (HOME in ../timeline.ts); `firstTime` leads it through these moments when it has to
 * take over in the middle of this one. Everything on the page that waits for a moment reads them here.
 */

export const HOMEWARD = {
  FILM_SECONDS: 21.5,
  ACT_AT: [0, 3.0, 7.2, 11.8, 15.0] as const,
  ACT_NAMES: ["Jump return", "Honour guard", "The world answers", "Home berth", "Homelight"] as const,
  /** The jump flash: the Flagship drops out of its jump (sound hook). */
  ARRIVE_AT: 0.6,
  /** The escort craft: how many, when the first peels in (sound hook), how far apart, how long each flies to its place. */
  ESCORTS: 14,
  ESCORT_AT: 3.0,
  ESCORT_STEP: 0.12,
  ESCORT_FLY: 1.3,
  /** Then they spiral once round the Flagship, pair after pair (sound hook). */
  SPIRAL_AT: 5.7,
  SPIRAL_STEP: 0.07,
  SPIRAL_FLY: 1.8,
  /** A stream of light leaves the world for each mission won and climbs this long; then its crystal hardens. */
  RISE: 1.5,
  CRYSTAL_AT: 8.7,
  CRYSTAL_END: 11.3,
  /** The pieces of its length touch the ring this long after (sound hook). */
  LOCK: 0.4,
  /** The station's ring lights segment by segment between these. */
  RING_AT: 7.4,
  RING_FULL: 11.4,
  RING_SEGMENTS: 24,
  /** The Flagship's clamps lock on the docking arm (sound hook). */
  DOCK_AT: 14.0,
  /** The escorts peel away after the dock, one every PEEL_STEP. */
  PEEL_AT: 14.3,
  PEEL_STEP: 0.06,
  /** The crystals race round the station and a shell of energy cells closes about it (sound hook). */
  WEAVE_AT: 15.1,
  WEAVE_FULL: 17.2,
  /** The shell beats once and a wave of light runs over the world, waking its cities (sound hook). */
  WAVE_AT: 17.4,
  WAVE_END: 20.4,
  /** The last chord (sound hook: playVictoryResolve), then the Debrief card. */
  RESOLVE_AT: 17.8,
  DEBRIEF_AT: 19.2,
  /** The moment shown as one still picture with reduced motion or the Instant speed. */
  STILL_AT: 21.0,
} as const;

const T = HOMEWARD;
const unit = (u: number) => Math.min(1, Math.max(0, u));

/** When escort k starts to fly in, and when it is in its place. */
export const guardIn = (k: number): number => T.ESCORT_AT + k * T.ESCORT_STEP;
export const guardSet = (k: number): number => guardIn(k) + T.ESCORT_FLY;
export function guardFormed(t: number): number {
  let n = 0;
  for (let k = 0; k < T.ESCORTS; k++) if (t >= guardSet(k)) n++;
  return n;
}
/** How far escort k is round its spiral, 0..1. */
export function spiral(k: number, t: number): number {
  const u = unit((t - T.SPIRAL_AT - Math.floor(k / 2) * T.SPIRAL_STEP) / T.SPIRAL_FLY);
  return u * u * u * (u * (u * 6 - 15) + 10);
}
/** When the crystal of each mission won hardens (at least one). */
export function crystalTimes(missions: number): number[] {
  const n = Math.max(1, missions);
  return Array.from({ length: n }, (_, i) => (n === 1 ? (T.CRYSTAL_AT + T.CRYSTAL_END) / 2 : T.CRYSTAL_AT + ((T.CRYSTAL_END - T.CRYSTAL_AT) * i) / (n - 1)));
}
export const crystalsBy = (t: number, missions: number): number => crystalTimes(missions).filter((c) => t >= c).length;
/** How many of the station's ring segments are lit. */
export function wheelLit(t: number): number {
  const u = (t - T.RING_AT) / (T.RING_FULL - T.RING_AT);
  return u < 0 ? 0 : Math.min(T.RING_SEGMENTS, Math.floor(u * T.RING_SEGMENTS) + 1);
}
/** How far the shell has closed, 0..1, and how far the wave has run over the world, 0..1. */
export const shellClosed = (t: number): number => unit((t - T.WEAVE_AT) / (T.WEAVE_FULL - T.WEAVE_AT));
export const waveRun = (t: number): number => unit((t - T.WAVE_AT) / (T.WAVE_END - T.WAVE_AT));
/** How far round the station the crystals have turned (radians): a slow drift, then the race, then slow again. */
export function crystalTurn(t: number): number {
  const u = unit((t - T.WEAVE_AT) / 3.2);
  return 0.1 * t + 7.5 * u * u * (3 - 2 * u);
}

/** The first film's time at this film's time t: its own moments fall on the same captions and sounds. */
const LEAD: readonly (readonly [number, number])[] = [
  [0, 0], [0.6, 0.6], [3.0, 2.9], [5.9, 5.76], [7.2, 6.0], [8.7, 6.4], [11.3, 8.2], [14.0, 8.9], [15.0, 9.5], [21.5, 11.6],
];
export function firstTime(t: number): number {
  for (let i = 1; i < LEAD.length; i++) {
    const [a, b] = [LEAD[i - 1]!, LEAD[i]!];
    if (t <= b[0]) return a[1] + ((b[1] - a[1]) * Math.max(0, t - a[0])) / (b[0] - a[0]);
  }
  return t - 21.5 + 11.6;
}
