/**
 * Keeping a high-detail film smooth without letting its picture go soft (designer 2026-12-24: the
 * capital ship intro "has a compressed look on my iPad"). The first way of doing it drew fewer and
 * fewer points whenever pictures came late, down to a sixth of the full number, and stretched them.
 *
 * Now a film has a few levels, each still sharp enough to be laid out at the screen's own resolution
 * by SHARP_FS (sharp.ts); it goes down one level when most pictures come late. A display that only
 * shows 30 pictures a second (a tablet saving its battery) gains nothing from fewer points: then
 * the film goes back to full detail and stays there.
 *
 * A slow film is still better than the lighter one (designer 2026-12-24: "Even with just 15fps, I would
 * choose new animations over old"), so a device counts as too slow only when the lowest level stays
 * under 10 pictures a second for 5 seconds on end; a slow start or a busy moment never counts.
 * Looks only; no game data.
 */

/** Pictures looked at together before anything is decided. */
export const WINDOW = 10;
/** Later than this (ms) and a film counts as slow: under about 37 pictures a second. */
const LATE = 27;
/** A display held at 30 pictures a second shows one every 33 ms. */
const HELD = 37;
/** Slower than this (ms a picture; under 10 a second) at the lowest level, for this long (ms): too slow for the film. */
const TOO_SLOW = 100;
const TOO_SLOW_FOR = 5000;
/** Under 4 pictures a second, for this long: the lighter film takes over now. */
const HOPELESS = 250;
const HOPELESS_FOR = 4000;
/** Very late pictures are looked at after this many ms, without waiting for a full WINDOW of them. */
const LONG = 1200;
/** One gap is a hidden page or a busy device; this many without a picture in between is a device that cannot do it. */
const GAPS = 6;

export interface Pace {
  readonly level: number;
  /** Far too slow even at the lowest level, and for long: "next" = this film counts against the device, "now" = the lighter film takes over at once as well. */
  readonly slow: "" | "next" | "now";
  /** Looked at for long enough, and not too slow at the end. */
  readonly fine: boolean;
  /** One picture shown, `ms` after the one before. */
  note(ms: number): void;
}

/** `levels`: how many there are, 0 being full detail; `start`: where to begin (what was right last time). */
export function createPace(levels: number, start = 0): Pace {
  let level = Math.min(levels - 1, Math.max(0, start));
  let slow: Pace["slow"] = "";
  let seen: number[] = [];
  // The first pictures are always late (everything is being used for the first time).
  let skip = 6;
  let before = 0;
  let settled = false;
  let fine = false;
  /** How long it has been too slow, and hopeless, without a better moment in between, ms. */
  let slowFor = 0;
  let hopelessFor = 0;
  let gaps = 0;
  return {
    get level() {
      return level;
    },
    get slow() {
      return slow;
    },
    get fine() {
      return fine;
    },
    note(ms) {
      // A gap: the page was hidden, or the device was busy with something else.
      if (!(ms > 0)) return;
      if (ms > 1000) {
        if (++gaps >= GAPS) slow = "now";
        return;
      }
      gaps = 0;
      if (skip > 0) return void skip--;
      seen.push(ms);
      const long = seen.reduce((a, b) => a + b, 0);
      if (seen.length < WINDOW && !(long >= LONG && seen.length >= 4)) return;
      const mid = seen.sort((a, b) => a - b)[seen.length >> 1]!;
      seen = [];
      const lowest = level === levels - 1;
      fine = mid <= TOO_SLOW;
      slowFor = lowest && !fine ? slowFor + long : 0;
      hopelessFor = lowest && mid > HOPELESS ? hopelessFor + long : 0;
      if (slow !== "now") slow = hopelessFor >= HOPELESS_FOR ? "now" : slowFor >= TOO_SLOW_FOR ? "next" : "";
      if (settled || mid <= LATE) return;
      if (!lowest) {
        before ||= mid;
        // Far too late: no use trying the steps between.
        level = fine ? level + 1 : levels - 1;
        skip = 3;
      } else if (before && before < HELD && mid > before * 0.93) {
        // Fewer points changed nothing: it is the display that waits, not the graphics card.
        level = 0;
        settled = true;
        skip = 3;
      }
    },
  };
}
