/**
 * Which films this device plays: the high-detail ones, or the lighter first versions (designer
 * 2026-12-24: "we may have to have both animations, with the older one ready for weaker devices").
 * Automatic: high detail, until a film was not smooth even at its lowest level; from the next time
 * on this device plays the lighter ones. System options > "Intro and outro films" can fix either.
 * Kept in this browser; not in saves.
 */

import { readPref, writePref } from "../briefing/prefs.js";

export type FilmChoice = "auto" | "high" | "light";
const CHOICE = "aphelion5.films";
const SLOW = "aphelion5.films.slow";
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
  return c === "high" || (c === "auto" && readPref(SLOW) !== "1");
}
export function tooSlowHere(): void {
  writePref(SLOW, "1");
}
/** The detail level that was right for this device last time. */
export const knownLevel = (): number => Number(readPref(LEVEL)) || 0;
export function keepLevel(n: number): void {
  writePref(LEVEL, n > 0 ? String(n) : null);
}

/** The frame counter over the films (System options, Developer mode). */
export const filmFps = (): boolean => readPref(FPS) === "1";
export function setFilmFps(on: boolean): void {
  writePref(FPS, on ? "1" : null);
}
