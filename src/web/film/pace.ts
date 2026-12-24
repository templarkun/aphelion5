/**
 * Keeping a high-detail film smooth without letting its picture go soft (designer 2026-12-24: the
 * capital ship intro "has a compressed look on my iPad"). The first way of doing it drew fewer and
 * fewer points whenever pictures came late, down to a sixth of the full number, and stretched them.
 *
 * Now a film has a few levels, each still sharp enough to be laid out at the screen's own resolution
 * by SHARP_FS (sharp.ts); it goes down one level when most pictures come late. A display that only
 * shows 30 pictures a second (a tablet saving its battery) gains nothing from fewer points: then
 * the film goes back to full detail and stays there. Looks only; no game data.
 */

/** Pictures looked at together before anything is decided. */
export const WINDOW = 10;
/** Later than this (ms) and a film counts as slow: under about 37 pictures a second. */
const LATE = 27;
/** A display held at 30 pictures a second shows one every 33 ms. */
const HELD = 37;
/** Slower than this at the lowest level: next time the lighter film plays. */
const STRUGGLES = 50;
/** Slower than this at the lowest level: the lighter film takes over now. */
const HOPELESS = 120;

export interface Pace {
  readonly level: number;
  /** The lowest level is still not smooth: "next" = use the lighter film next time, "now" = at once. */
  readonly slow: "" | "next" | "now";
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
  return {
    get level() {
      return level;
    },
    get slow() {
      return slow;
    },
    note(ms) {
      // A gap: the page was hidden, or the device was busy with something else.
      if (!(ms > 0) || ms > 1000) return;
      if (skip > 0) return void skip--;
      seen.push(ms);
      if (seen.length < WINDOW) return;
      const mid = seen.sort((a, b) => a - b)[WINDOW >> 1]!;
      seen = [];
      if (settled || mid <= LATE) return;
      if (level < levels - 1) {
        before ||= mid;
        level++;
        skip = 3;
      } else if (before && before < HELD && mid > before * 0.93) {
        // Fewer points changed nothing: it is the display that waits, not the graphics card.
        level = 0;
        settled = true;
        skip = 3;
      } else if (mid > HOPELESS) slow = "now";
      else if (mid > STRUGGLES && !slow) slow = "next";
    },
  };
}
