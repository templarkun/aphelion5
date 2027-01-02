/**
 * Unit art, test batch (designer 2026-12-26): a picture of the unit on its tile, in one of three
 * styles from the Unit art style guide, chosen in Features ("unitArt"). Screen only, no rule.
 *
 * Files: `art/units/<style>/<ID>.webp` (style = insignia, painted; miniature until 2026-12-27), the unit cut out on a
 * transparent background, square. Made with ChatGPT on the designer's PC (the first ElevenLabs batch
 * was rejected the same day) from the prompts in `art/units/prompts.md`, then trimmed and centred by
 * `scripts/build-unit-art.py`. A unit with no picture in the chosen style keeps today's tile.
 *
 * Insignia 2 and Painted 2 (designer 2026-12-26, later: made after the designer's own example pictures) keep
 * the picture's flat muted background, square; on the Field they are clipped to the tile's hexagon, so the
 * background becomes the tile (`unitArtBox().clip`). The build lays the picture smaller on its own
 * background (designer 2026-12-27: the units looked too big), so the unit is about as big as Painted's.
 *
 * Six styles since 2026-12-30 (designer), kept apart by where they were made: Insignia and Painted (ElevenLabs
 * gpt-image-2.6-sunburst only), Insignia GPT / Painted GPT (ChatGPT on the designer's PC, once Insignia 2 /
 * Painted 2), Insignia Labs / Painted Labs (ElevenLabs). The ChatGPT pictures taken out of Insignia and Painted
 * are kept in `art/units-old/<style>/<ID>-chatgpt.webp` (not packed). Painted GPT and Painted Labs were removed
 * 2027-01-02 (designer; Painted the default since then); their pictures are kept in the project files
 * `art/unit-art-removed-styles/`.
 *
 * Pictures are drawn upright whatever the unit's facing (Miniatures, which turned with the arrows, were
 * removed 2026-12-27).
 */

import { features, type UnitArt } from "./features.js";

const files = import.meta.glob("../../art/units/*/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;

// P_07 in Painted (designer 2027-01-02): A is Painted's own picture, B (from the Painted GPT pose) is kept beside it
// and shown instead while Features says so, until the designer picks one.
const picks = import.meta.glob("../../art/p07/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;
const PICK_URLS = new Map<string, string>();
for (const [path, url] of Object.entries(picks)) {
  const m = /\/art\/p07\/(B)\.webp$/.exec(path);
  if (m) PICK_URLS.set(`p07/${m[1]}`, url);
}
/** The key of P_07's chosen picture, or undefined (the style's own, or not P_07, or None). */
function pickKey(style: UnitArt, unitId: string | undefined): string | undefined {
  return style === "painted" && unitId === "P_07" && features().p07 === "b" ? "p07/B" : undefined;
}
/** The key a unit's picture is kept under (changes when P_07's pick does). */
export function artKey(style: UnitArt, unitId: string | undefined): string {
  return pickKey(style, unitId) ?? `${style}/${unitId}`;
}

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(files)) {
  const m = /\/art\/units\/([a-z0-9-]+)\/([A-Z]_\d\d)\.webp$/.exec(path);
  if (m) URLS.set(`${m[1]}/${m[2]}`, url);
}

/** The picture of a unit in a style, as a data URL, or undefined (no picture: today's tile). */
export function unitArtUrl(style: UnitArt, unitId: string | undefined): string | undefined {
  if (style === "none" || !unitId) return undefined;
  const pick = pickKey(style, unitId);
  return pick ? PICK_URLS.get(pick) : URLS.get(`${style}/${unitId}`);
}

/**
 * The style of the illustrations on the briefing screens (Unit roster, unit card; designer 2026-12-27): the
 * one chosen in Features, or Painted while Features says None (None is about the tiles on the Field).
 */
export function briefingArt(): Exclude<UnitArt, "none"> {
  const style = features().unitArt;
  return style === "none" ? "painted" : style;
}

const images = new Map<string, HTMLImageElement>();
let ready: Promise<void> | undefined;
/** Loads every picture once (they are inside the page); main.tsx waits for it with the glyphs. */
export function loadUnitArt(): Promise<void> {
  return (ready ??= Promise.all(
    [...URLS.entries(), ...PICK_URLS.entries()].map(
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
  const img = images.get(artKey(style, unitId));
  return img?.complete && img.naturalWidth ? img : undefined;
}

/**
 * The same picture already unpacked, off the page's own thread where the browser can: handing it to the graphics
 * card then costs next to nothing (from the picture itself, the unpacking would hold up the Reveal). Undefined:
 * no picture, or this browser cannot do it.
 */
export async function unitArtBitmap(style: UnitArt, unitId: string): Promise<ImageBitmap | undefined> {
  const url = unitArtUrl(style, unitId);
  if (!url || typeof createImageBitmap === "undefined") return undefined;
  const m = /^data:([^;,]+);base64,/.exec(url);
  if (!m) {
    const img = unitArtImage(style, unitId); // the development server gives an address instead
    return img && createImageBitmap(img, { premultiplyAlpha: "premultiply" });
  }
  const text = atob(url.slice(m[0].length));
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return createImageBitmap(new Blob([bytes], { type: m[1]! }), { premultiplyAlpha: "premultiply" });
}

/** The units that have a picture in a style (for the Features page and the tests). */
export function unitArtIds(style: UnitArt): string[] {
  return [...URLS.keys()].filter((k) => k.startsWith(`${style}/`)).map((k) => k.slice(style.length + 1)).sort();
}

/** The styles whose pictures fill the whole tile and are cut to it (once Insignia 2 / Painted 2). */
export function fillsTile(style: UnitArt): boolean {
  return style.endsWith("-gpt") || style.endsWith("-labs");
}

/**
 * Where the picture sits on a tile of hexagon size `size` (the plate's radius is 0.9 size): centred a
 * little low, so the Level badge (top) and glyph badge (upper right) stay clear; a square of `side`.
 * Flares have no Level badge, so every Flare picture sits in the middle of the tile (designer 2026-12-27).
 */
export function unitArtBox(size: number, style: UnitArt = "painted", unitId?: string): { dx: number; dy: number; side: number; turns: boolean; clip: boolean } {
  // (Miniatures, which turned with the unit's arrows, were removed 2026-12-27; `turns` is kept for a style that may.)
  // A picture with its own background covers the whole plate (radius 0.9 size) and is cut to it.
  if (fillsTile(style) && !pickKey(style, unitId)) return { dx: 0, dy: 0, side: size * 1.9, turns: false, clip: true };
  const flare = unitId?.startsWith("F_") ?? false;
  return { dx: 0, dy: flare ? 0 : size * 0.08, side: size * 1.32, turns: false, clip: false };
}

/**
 * A Bot's tile while a picture style is chosen: a lighter grey than today's near-white Bot tile, for every Bot,
 * with or without a picture (designer 2026-12-27: "leave lighter gray for all Bots in all versions"). Other types
 * keep their own colour; None keeps every tile as it was.
 */
export const BOT_ART_TILE = 0xb0aeac;
export function artTileColour(type: string, style: UnitArt, colour: number): number {
  return style !== "none" && type === "Bot" ? BOT_ART_TILE : colour;
}
