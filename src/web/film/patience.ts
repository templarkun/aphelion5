/**
 * Waiting for a high-detail film to get ready. The first time on a device (and always in a private
 * window) nothing is kept from before: the graphics card's programs are made from scratch while the
 * sounds are unpacked too, which can take several seconds. The limit used to be 4 seconds, counted from
 * the opening of the page, so such a load could end in the lighter film on a device that plays the new
 * one well (designer 2026-12-24: "one time iPad showed me the old intro").
 *
 * Only the time the player really waits counts, picture by picture: not the time at "Tap to begin", not
 * a hidden page, not a page that stands still while a program is made. After a moment the page says
 * that it is getting ready (`html.film-waiting`, briefing.css). Looks only; no game data.
 */

/** How long the player may be kept waiting, ms. */
export const PATIENCE = 15000;
/** The most that one picture counts for, ms. */
const STEP = 250;
/** From here on the page says that it is getting ready, ms. */
const SAY = 1300;

export interface Patience {
  /** Once for each picture not ready yet; `early`: nobody is waiting yet. True when it has taken too long. */
  over(early?: boolean, now?: number): boolean;
  /** Ready, or given up. */
  done(): void;
}
export function createPatience(): Patience {
  let waited = 0;
  let last = 0;
  const say = (on: boolean): void => {
    if (typeof document !== "undefined") document.documentElement.classList.toggle("film-waiting", on);
  };
  return {
    over(early = false, now = performance.now()) {
      if (last && !early) waited += Math.min(STEP, now - last);
      last = now;
      if (waited > SAY) say(true);
      return waited > PATIENCE;
    },
    done: () => say(false),
  };
}
