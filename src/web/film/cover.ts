/**
 * The menu rests while a film covers it (2026-12-24, for the iPad): its background, its sparks and the
 * turning ship used to go on drawing, unseen, under every intro, outro and preview. A film's page calls
 * `useFilmCover(true)` while it hides everything beneath; the menu goes on where it was as soon as it
 * says false or leaves the page. `html.film-over` stops the menu's CSS animations too (briefing.css).
 */

import { useLayoutEffect } from "react";

let films = 0;
const heard = new Set<() => void>();

/** Is a film covering the menu now? */
export const filmOver = (): boolean => films > 0;

/** Called when the menu shows again. Returns how to stop listening. */
export function onUncovered(f: () => void): () => void {
  heard.add(f);
  return () => void heard.delete(f);
}

/** A film covers the menu from now until the returned function is called (calling it twice is fine). */
export function coverMenu(): () => void {
  let on = true;
  films++;
  mark();
  return () => {
    if (!on) return;
    on = false;
    films--;
    mark();
    if (!films) for (const f of [...heard]) f();
  };
}

function mark(): void {
  if (typeof document !== "undefined") document.documentElement.classList.toggle("film-over", films > 0);
}

/** Before a film's page starts to fade out it says false, so the menu is moving again as it comes into view. */
export function useFilmCover(covers: boolean): void {
  useLayoutEffect(() => (covers ? coverMenu() : undefined), [covers]);
}
