/**
 * Token pictures, test batch (designer 2026-12-26): four ChatGPT looks for each of Shield, Boost
 * (Strength), Damage and Alert, chosen in Features (shieldLook, boostLook, damageLook, alertLook;
 * "original" = today's drawing in unitMarks.ts / alertFx.ts). Screen only, no rule.
 *
 * Files: `art/tokens/<kind>_<n>.webp`, 128 px, transparent, trimmed and centred (prompts in
 * `art/units/prompts.md`, "Tokens"). A Bio-shield uses the Shield picture tinted green.
 */

import { Container, Sprite, Texture } from "pixi.js";
import type { TokenLook } from "./features.js";

export type TokenKind = "shield" | "boost" | "damage" | "alert";

const files = import.meta.glob("../../art/tokens/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(files)) {
  const m = /\/art\/tokens\/([a-z]+_\d)\.webp$/.exec(path);
  if (m) URLS.set(m[1]!, url);
}

/** The picture of a token look as a data URL, or undefined ("original": today's drawing). */
export function tokenArtUrl(kind: TokenKind, look: TokenLook): string | undefined {
  return look === "original" ? undefined : URLS.get(`${kind}_${look}`);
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
/** The texture of a token look for the Field, or undefined (original look, or not loaded). */
export function tokenTexture(kind: TokenKind, look: TokenLook): Texture | undefined {
  if (look === "original") return undefined;
  const key = `${kind}_${look}`;
  let t = textures.get(key);
  if (t) return t;
  const img = images.get(key);
  if (!img?.complete || !img.naturalWidth) return undefined;
  t = Texture.from(img);
  textures.set(key, t);
  return t;
}

/** Pictures drawn afresh every frame (the Alert): `begin()`, `put(...)` for each, `end()`. */
export class TokenSprites {
  readonly layer = new Container();
  private pool: Sprite[] = [];
  private n = 0;
  constructor() {
    this.layer.eventMode = "none";
  }
  begin(): void {
    this.n = 0;
  }
  /** A picture of `side` pixels centred on (x, y). */
  put(tex: Texture, x: number, y: number, side: number, alpha: number, tint = 0xffffff): void {
    let s = this.pool[this.n];
    if (!s) {
      s = new Sprite({ texture: tex, anchor: 0.5 });
      s.eventMode = "none";
      this.pool.push(s);
      this.layer.addChild(s);
    }
    this.n++;
    s.texture = tex;
    s.position.set(x, y);
    s.width = side;
    s.height = side;
    s.alpha = alpha;
    s.tint = tint;
    s.visible = true;
  }
  end(): void {
    for (let i = this.n; i < this.pool.length; i++) this.pool[i]!.visible = false;
  }
  /** How many are shown this picture (for the browser check). */
  get shown(): number {
    return this.n;
  }
}
