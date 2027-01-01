// The high-detail mission wins (designer 2026-12-25; src/web/celebrate/hd/win.ts): a film for every win,
// its moments in order, its sounds all there and without a voice, and the first versions kept.
import { readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { GALLERY_ITEMS, shotsOf } from "../../src/web/briefing/gallery.js";
import { WIN_FILMS } from "../../src/web/celebrate/hd/winFilms.js";
import { WinSet } from "../../src/web/celebrate/hd/win.js";
import { MOST } from "../../src/web/celebrate/hd/stage.js";
import { FIRST, WIN_PIECES, pickPiece } from "../../src/web/celebrate/pieces.js";

/** Every sound of the game; a sound may have lost its first version (the one without a number). */
const SOUND_FILES = [...readdirSync("art/audio"), ...readdirSync("art/audio/game")];

const asked = vi.hoisted(() => [] as string[]);
vi.mock("../../src/web/briefing/soundHooks.js", async (real) => ({ ...(await real<object>()), playCelebrationSound: (name: string) => void asked.push(name) }));

const size = 60;
/** A board of `rings` rings, as the Field gives it. */
const board = (rings: number) => {
  const centres: [string, number, number][] = [];
  for (let q = -rings; q <= rings; q++)
    for (let r = Math.max(-rings, -q - rings); r <= Math.min(rings, -q + rings); r++) centres.push([`${q},${r}`, size * Math.sqrt(3) * (r + q / 2), -size * 1.5 * q]);
  return { centres, size, cx: 0, cy: 0 };
};

describe("high-detail mission wins", () => {
  it("has a film for every win, 7 to 8 s, its moments in order", () => {
    for (const p of WIN_PIECES) {
      const f = WIN_FILMS[p.id]!;
      expect(f, p.id).toBeDefined();
      expect(f.total, p.id).toBeGreaterThanOrEqual(7);
      expect(f.total, p.id).toBeLessThanOrEqual(8);
      const [a, b, c] = f.acts;
      expect(0 < a && a < b && b < c && c < f.total, p.id).toBe(true);
      expect(f.slam, p.id).toBeGreaterThan(f.gold);
      // The banner stays long enough to read.
      expect(f.total - f.slam, p.id).toBeGreaterThan(2);
    }
  });

  it("builds every film on a small board and on the biggest, within what the stage can move", () => {
    for (const rings of [0, 1, 4])
      for (const p of WIN_PIECES) {
        const set = new WinSet(board(rings), "0,0");
        const f = WIN_FILMS[p.id]!;
        expect(typeof f.make(set), `${p.id}, ${rings} rings`).toBe("function");
        expect(set.b.pieces.length, `${p.id}, ${rings} rings`).toBeLessThanOrEqual(MOST);
        const cam = f.cam(set);
        expect(cam.every((k, i) => i === 0 || k.t > cam[i - 1]!.t), p.id).toBe(true);
        expect(cam[cam.length - 1]!.t, p.id).toBeCloseTo(f.total, 5);
      }
  }, 60000);

  it("uses only sounds that are there, and no voice; the voice is gone from the kills too", () => {
    for (const p of WIN_PIECES) {
      asked.length = 0;
      WIN_FILMS[p.id]!.sounds(() => true, new WinSet(board(2), "0,0"));
      const names = [...asked];
      expect(names.length, p.id).toBeGreaterThan(1);
      for (const n of names) {
        expect(SOUND_FILES.some((f) => f.replace(/(-\d+)?\.mp3$/, "") === `sfx-${n}`), `${p.id}: ${n}`).toBe(true);
        expect(n, p.id).not.toBe("asset-secured");
      }
    }
  });

  it("never picks a first version in a game, and lists both versions in the gallery", () => {
    for (let seed = 0; seed < 300; seed++) expect(pickPiece(WIN_PIECES, "Alpha", seed, "C1_M01", "win")!.id.endsWith(FIRST)).toBe(false);
    for (const p of WIN_PIECES) {
      const now = GALLERY_ITEMS.find((i) => i.id === `win-${p.id}`)!;
      const was = GALLERY_ITEMS.find((i) => i.id === `win-${p.id}${FIRST}`)!;
      expect(now.seconds).toBeCloseTo(WIN_FILMS[p.id]!.total, 1);
      expect(was.tag).toBe("Comparison only");
      expect(shotsOf(now).every((t) => t < now.seconds)).toBe(true);
    }
  });
});
