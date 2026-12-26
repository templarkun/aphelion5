/**
 * Unit art, test batch (designer 2026-12-26): a picture of the unit on its tile, in one of three
 * styles from the Unit art style guide, chosen in Features ("unitArt"). Screen only, no rule.
 *
 * Files: `art/units/<style>/<ID>.webp` (style = miniature, insignia, painted), the unit cut out on a
 * transparent background, square. Made with ElevenLabs (gpt-image-2.5) from the prompts in
 * `art/units/prompts.md`, then trimmed and centred by `scripts/build-unit-art.py`.
 * A unit with no picture in the chosen style keeps today's tile.
 *
 * The picture is drawn upright whatever the unit's facing: the arrows turn, the picture does not
 * (the board never turns on screen, so a piece can always face the player, as on the table).
 */

import type { UnitArt } from "./features.js";

const files = import.meta.glob("../../art/units/*/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(files)) {
  const m = /\/art\/units\/([a-z]+)\/([A-Z]_\d\d)\.webp$/.exec(path);
  if (m) URLS.set(`${m[1]}/${m[2]}`, url);
}

/** The picture of a unit in a style, as a data URL, or undefined (no picture: today's tile). */
export function unitArtUrl(style: UnitArt, unitId: string | undefined): string | undefined {
  if (style === "none" || !unitId) return undefined;
  return URLS.get(`${style}/${unitId}`);
}

const images = new Map<string, HTMLImageElement>();
let ready: Promise<void> | undefined;
/** Loads every picture once (they are inside the page); main.tsx waits for it with the glyphs. */
export function loadUnitArt(): Promise<void> {
  return (ready ??= Promise.all(
    [...URLS.entries()].map(
      ([key, url]) =>
        new Promise<void>((done) => {
          const img = new Image();
          img.onload = img.onerror = () => done();
          img.src = url;
          images.set(key, img);
        }),
    ),
  ).then(() => undefined));
}

/** The loaded picture of a unit in a style, or undefined (none, or not loaded). */
export function unitArtImage(style: UnitArt, unitId: string | undefined): HTMLImageElement | undefined {
  if (style === "none" || !unitId) return undefined;
  const img = images.get(`${style}/${unitId}`);
  return img?.complete && img.naturalWidth ? img : undefined;
}

/** The units that have a picture in a style (for the Features page and the tests). */
export function unitArtIds(style: UnitArt): string[] {
  return [...URLS.keys()].filter((k) => k.startsWith(`${style}/`)).map((k) => k.slice(style.length + 1)).sort();
}

/**
 * Where the picture sits on a tile of hexagon size `size` (the plate's radius is 0.9 size): centred a
 * little low, so the Level badge (top) and glyph badge (upper right) stay clear; a square of `side`.
 */
export function unitArtBox(size: number): { dx: number; dy: number; side: number } {
  return { dx: 0, dy: size * 0.08, side: size * 1.32 };
}
