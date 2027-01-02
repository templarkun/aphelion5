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
 * Since 2027-01-02 each picture is a file of its own beside the page (units/<style>-<ID>-<hash>.webp), like the
 * sounds: with every Sleeper drawn in four styles they no longer fit into it. Only the chosen style is fetched, in
 * the background from the start; until a unit's picture is there its tile looks as with None.
 *
 * Pictures are drawn upright whatever the unit's facing (Miniatures, which turned with the arrows, were
 * removed 2026-12-27).
 */

import { features, onFeatures, redrawFeatures, type UnitArt } from "./features.js";

const files = import.meta.glob("../../art/units/*/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

// P_07 in Painted (designer 2027-01-02): A is Painted's own picture, B (from the Painted GPT pose) is kept beside it
// and shown instead while Features says so, until the designer picks one.
const picks = import.meta.glob("../../art/p07/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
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

/** The picture of a unit in a style, as an address, or undefined (no picture: today's tile). */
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

// What has been fetched: the file itself (to unpack it beside the page's own work) and the picture made of it.
// Fetched, not simply pointed at: only then may the published page hand it to the graphics card.
const blobs = new Map<string, Blob>();
const images = new Map<string, HTMLImageElement>();
const coming = new Map<string, Promise<void>>();
const urlOf = (key: string): string | undefined => URLS.get(key) ?? PICK_URLS.get(key);

/** Waits before the second and third try of a picture that did not come (milliseconds). */
export const ART_PAUSES = [500, 2500];
async function bytes(url: string): Promise<Blob | undefined> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status}`);
      return await r.blob();
    } catch {
      const pause = ART_PAUSES[i];
      if (pause === undefined) return undefined;
      await new Promise((f) => setTimeout(f, pause));
    }
  }
}
/** Fetches one picture (once; one that failed is tried anew when it is next asked for). */
function bring(key: string): Promise<void> {
  const url = urlOf(key);
  if (!url || images.has(key)) return Promise.resolve();
  let p = coming.get(key);
  if (!p) {
    p = (async () => {
      const blob = await bytes(url);
      if (!blob) return;
      const img = new Image();
      img.src = URL.createObjectURL(blob);
      try {
        await img.decode();
      } catch {
        return;
      }
      blobs.set(key, blob);
      images.set(key, img);
      if (missed.delete(key)) redrawSoon();
    })().finally(() => coming.delete(key));
    coming.set(key, p);
  }
  return p;
}

// Pictures the board wanted before they were there: it is drawn again once they are, several together.
const missed = new Set<string>();
let arrived = 0;
/** Grows each time a picture the board had missed is here (part of what the Field redraws itself for). */
export const unitArtArrived = (): number => arrived;
const lastAsked = new Map<string, number>();
let redraw: ReturnType<typeof setTimeout> | undefined;
function redrawSoon(): void {
  redraw ??= setTimeout(() => {
    redraw = undefined;
    arrived++;
    redrawFeatures();
  }, 120);
}

let started = false;
/** From the start, and whenever another style is chosen: its pictures, three at a time (what the board shows now goes beside them). */
export function startUnitArt(): void {
  if (started) return;
  started = true;
  let style: UnitArt | undefined;
  const go = () => {
    const now = features().unitArt;
    if (now === style) return;
    style = now;
    const left = [...URLS.keys()].filter((k) => k.startsWith(`${now}/`));
    const next = async (): Promise<void> => {
      const key = style === now ? left.shift() : undefined;
      if (!key) return;
      await bring(key);
      return next();
    };
    for (let i = 0; i < 3; i++) void next();
  };
  go();
  onFeatures(go);
}

/** The loaded picture of a unit in a style, or undefined (none, or not here yet: the board is drawn again then). */
export function unitArtImage(style: UnitArt, unitId: string | undefined): HTMLImageElement | undefined {
  if (style === "none" || !unitId) return undefined;
  const key = artKey(style, unitId);
  const img = images.get(key);
  if (!img && urlOf(key)) {
    missed.add(key);
    const now = performance.now();
    if (now - (lastAsked.get(key) ?? -Infinity) > 5000) {
      lastAsked.set(key, now);
      void bring(key);
    }
  }
  return img;
}

/**
 * The same picture already unpacked, off the page's own thread where the browser can: handing it to the graphics
 * card then costs next to nothing (from the picture itself, the unpacking would hold up the Reveal). Undefined:
 * no picture, or this browser cannot do it.
 */
export async function unitArtBitmap(style: UnitArt, unitId: string): Promise<ImageBitmap | undefined> {
  if (style === "none" || typeof createImageBitmap === "undefined") return undefined;
  const key = artKey(style, unitId);
  await bring(key);
  const blob = blobs.get(key);
  return blob && createImageBitmap(blob, { premultiplyAlpha: "premultiply" });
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
