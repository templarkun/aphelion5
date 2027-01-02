/**
 * The picture on Dark sectors (Features "Dark sectors", designer 2027-01-02; samples to choose from, Plain is
 * the default). One faint picture is painted for the whole Field and every Dark sector shows its own piece of
 * it, so neighbouring sectors join up. The picture depends on where a sector lies only, never on the tiles in
 * it: face-down tiles must look identical (T8_SCR_03).
 */
import { Texture } from "pixi.js";
import { noise3 } from "./noise.js";
import type { DarkLook } from "./features.js";

type At = readonly [number, number];
const LIGHT = [205, 220, 238] as const;
const SHADE = [10, 18, 32] as const;

function fbm(x: number, y: number, z: number, octaves: number): number {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < octaves; i++) {
    s += a * noise3(x, y, z + i * 7.3);
    x = x * 2.03 + 3.1;
    y = y * 2.03 + 1.7;
    a *= 0.5;
  }
  return s;
}
/** The same numbers every time (looks only, nothing from the game's own chance). */
function dice(seed: number): () => number {
  let s = (seed % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const grey = (c: readonly number[], a: number) => `rgba(${c.join()},${a.toFixed(3)})`;

/** Soft clouds, lighter and darker than the plate, and a few small stars. */
function nebula(g: CanvasRenderingContext2D, w: number, h: number, k: number): void {
  const q = 24; // clouds are soft: a small picture, drawn larger
  const cw = Math.ceil(w * q);
  const ch = Math.ceil(h * q);
  const small = document.createElement("canvas");
  small.width = cw;
  small.height = ch;
  const sg = small.getContext("2d")!;
  const im = sg.createImageData(cw, ch);
  for (let j = 0, o = 0; j < ch; j++)
    for (let i = 0; i < cw; i++, o += 4) {
      const x = (i / q) * 0.42;
      const y = (j / q) * 0.42;
      const wx = fbm(x, y, 2.5, 3);
      const wy = fbm(x + 5.2, y + 1.3, 8.5, 3);
      const body = fbm(x + wx * 1.9, y + wy * 1.9, 4.5, 5);
      const vein = Math.max(0, 1 - Math.abs(fbm(x * 1.5 + wy * 1.6, y * 1.5 + wx * 1.6, 11.5, 4)) * 7);
      const v = body * 1.5 + vein * vein * 0.2 - 0.1;
      const c = v > 0 ? LIGHT : SHADE;
      im.data[o] = c[0];
      im.data[o + 1] = c[1];
      im.data[o + 2] = c[2];
      im.data[o + 3] = 255 * Math.min(v > 0 ? 0.2 : 0.4, Math.abs(v) * (v > 0 ? 0.5 : 0.85));
    }
  sg.putImageData(im, 0, 0);
  g.imageSmoothingQuality = "high";
  g.drawImage(small, 0, 0, w * k, h * k);
  const r = dice(4217);
  for (let n = Math.round(w * h * 2.2); n > 0; n--) {
    const big = r() < 0.12;
    g.fillStyle = grey(LIGHT, (big ? 0.5 : 0.18) + r() * 0.2);
    g.beginPath();
    g.arc(r() * w * k, r() * h * k, k * (big ? 0.013 : 0.007), 0, 7);
    g.fill();
  }
}

/** Fine scan lines that break up and brighten in drifting bands, as on a sensor with no signal. */
function staticNoise(g: CanvasRenderingContext2D, w: number, h: number, k: number): void {
  const r = dice(911);
  const rows = Math.floor(h * 26);
  for (let j = 0; j < rows; j++) {
    const y = (j + 0.5) / 26;
    for (let x = r() * 0.1; x < w; ) {
      const len = 0.03 + r() * r() * 0.5;
      const band = Math.max(0, 0.5 + 1.5 * fbm(x * 0.5, y * 1.3, 3.5, 3));
      const a = (0.03 + 0.2 * band * r()) * (r() < 0.2 ? 1.5 : 1);
      g.fillStyle = r() < 0.3 ? grey(SHADE, a * 1.4) : grey(LIGHT, a);
      g.fillRect(x * k, y * k, len * k, Math.max(1, k * 0.016));
      x += len + r() * 0.07;
    }
  }
}

/** Every sector the same: thin orbits round a small sun, as on the back of a card; only the planets stand differently. */
function orbits(g: CanvasRenderingContext2D, at: readonly At[], k: number): void {
  g.lineCap = "round";
  at.forEach(([x, y], n) => {
    const r = dice(n * 7919 + 31);
    g.save();
    g.translate(x * k, y * k);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, k * 0.5);
    glow.addColorStop(0, grey(LIGHT, 0.2));
    glow.addColorStop(1, grey(LIGHT, 0));
    g.fillStyle = glow;
    g.fillRect(-k, -k, 2 * k, 2 * k);
    g.fillStyle = grey(LIGHT, 0.34);
    g.beginPath();
    g.arc(0, 0, k * 0.055, 0, 7);
    g.fill();
    [0.2, 0.34, 0.49, 0.65].forEach((d, i) => {
      const a = r() * 7;
      g.strokeStyle = grey(LIGHT, 0.25 - i * 0.035);
      g.lineWidth = k * 0.011;
      g.beginPath();
      g.arc(0, 0, d * k, a + 0.22, a + 6.06); // a gap round the planet
      g.stroke();
      g.fillStyle = grey(LIGHT, 0.38);
      g.beginPath();
      g.arc(Math.cos(a) * d * k, Math.sin(a) * d * k, k * [0.018, 0.026, 0.036, 0.024][i]!, 0, 7);
      g.fill();
    });
    g.restore();
  });
}

/** The picture for a Field `w` x `h` tile sizes large, its sectors' middles at `at`; `k` pixels to a tile size. */
export function paintDark(look: Exclude<DarkLook, "plain">, w: number, h: number, at: readonly At[], k: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * k);
  c.height = Math.ceil(h * k);
  const g = c.getContext("2d")!;
  if (look === "nebula") nebula(g, w, h, k);
  else if (look === "static") staticNoise(g, w, h, k);
  else orbits(g, at, k);
  return c;
}

const made = new Map<string, { texture: Texture; k: number }>();
/** The Field's picture, kept until the board or the look changes. `px`: a tile's size in real pixels. */
export function darkTexture(look: DarkLook, w: number, h: number, at: readonly At[], px: number): { texture: Texture; k: number } | undefined {
  if (look === "plain") return undefined;
  const k = Math.min(px > 90 ? 160 : px > 45 ? 90 : 48, 2048 / Math.max(w, h));
  const key = [look, k.toFixed(2), ...at.map((p) => p.map((v) => v.toFixed(2)).join())].join(";");
  let have = made.get(key);
  if (!have) {
    // The one before may still be on a tile in flight; the one before that is not.
    if (made.size > 1) {
      const [old, t] = made.entries().next().value!;
      t.texture.destroy(true);
      made.delete(old);
    }
    have = { texture: Texture.from(paintDark(look, w, h, at, k)), k };
    made.set(key, have);
  }
  return have;
}
