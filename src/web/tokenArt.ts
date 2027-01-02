/**
 * Token pictures (designer 2026-12-26; ten of the twelve removed by him 2027-01-02): two ChatGPT looks for Damage,
 * chosen in Features (damageLook "1", "2", in a Mixed set). Screen only, no rule.
 *
 * Files: `art/tokens/<kind>_<n>.webp`, 128 px, transparent, trimmed and centred (prompts in
 * `art/units/prompts.md`, "Tokens").
 */

import { Texture } from "pixi.js";
import type { TokenLook } from "./features.js";

export type TokenKind = "shield" | "boost" | "damage";

const files = import.meta.glob("../../art/tokens/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(files)) {
  const m = /\/art\/tokens\/([a-z]+_\d)\.webp$/.exec(path);
  if (m) URLS.set(m[1]!, url);
}

/** The picture of a token look as a data URL, or undefined (an animated look). */
export function tokenArtUrl(kind: TokenKind, look: TokenLook): string | undefined {
  return URLS.get(`${kind}_${look}`);
}

/** Every token picture's key (`shield_1` ...), for the tests. */
export function tokenArtKeys(): string[] {
  return [...URLS.keys()].sort();
}

const images = new Map<string, HTMLImageElement>();
let ready: Promise<void> | undefined;
/** Loads every picture once (they are inside the page); main.tsx waits for it with the glyphs. */
export function loadTokenArt(): Promise<void> {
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

const textures = new Map<string, Texture>();
/** The texture of a token look for the Field, or undefined (an animated look, or not loaded). */
export function tokenTexture(kind: TokenKind, look: TokenLook): Texture | undefined {
  const key = `${kind}_${look}`;
  let t = textures.get(key);
  if (t) return t;
  const img = images.get(key);
  if (!img?.complete || !img.naturalWidth) return undefined;
  t = Texture.from(img);
  textures.set(key, t);
  return t;
}
