/**
 * Which films this device plays: the high-detail ones, or the lighter first versions (designer
 * 2026-12-24: "we may have to have both animations, with the older one ready for weaker devices").
 * Automatic: high detail (even 15 pictures a second are better than the lighter films, designer
 * 2026-12-24), unless two films in a row were far too slow here even at their lowest level (pace.ts);
 * from then on this device plays the lighter ones. System options > "Intro and outro films" can fix either.
 * Kept in this browser; not in saves.
 */

import { readPref, writePref } from "../briefing/prefs.js";

export type FilmChoice = "auto" | "high" | "light";
const CHOICE = "aphelion5.films";
/** How many films in a row were far too slow. */
const SLOW = "aphelion5.films.tooslow";
const ENOUGH = 2;
/** Until 2026-12-24 one film under 20 pictures a second was enough; what that found is forgotten. */
const OLD_SLOW = "aphelion5.films.slow";
if (typeof localStorage !== "undefined") writePref(OLD_SLOW, null);
const LEVEL = "aphelion5.films.level";
const FPS = "aphelion5.films.fps";

export function filmChoice(): FilmChoice {
  const v = readPref(CHOICE);
  return v === "high" || v === "light" ? v : "auto";
}
/** Choosing again forgets what was learnt about this device. */
export function setFilmChoice(c: FilmChoice): void {
  writePref(CHOICE, c === "auto" ? null : c);
  writePref(SLOW, null);
  writePref(LEVEL, null);
}

let named = false;
/** The Animations gallery names the film on its card: it shows that one, whatever is chosen. */
export function filmsByName(on: boolean): void {
  named = on;
}
export function wantsHighDetail(): boolean {
  if (named) return true;
  const c = filmChoice();
  return c === "high" || (c === "auto" && slowFilms() < ENOUGH);
}
const slowFilms = (): number => Number(readPref(SLOW)) || 0;
/** A high-detail film is over: what it says about this device. */
export function filmRan(pace: { readonly slow: string; readonly fine: boolean; readonly level: number }): void {
  // One step down at most is remembered from one film: a busy moment must not cost the next ones their detail.
  keepLevel(Math.min(pace.level, knownLevel() + 1));
  if (filmChoice() === "high") return;
  if (pace.slow) writePref(SLOW, String(slowFilms() + 1));
  else if (pace.fine) writePref(SLOW, null);
}
/** The detail level that was right for this device last time. */
export const knownLevel = (): number => Number(readPref(LEVEL)) || 0;
function keepLevel(n: number): void {
  writePref(LEVEL, n > 0 ? String(n) : null);
}

/** The frame counter over the films (System options, Developer mode). */
export const filmFps = (): boolean => readPref(FPS) === "1";
export function setFilmFps(on: boolean): void {
  writePref(FPS, on ? "1" : null);
}
