// The high-detail Salvage milestones (designer 2026-12-25; src/web/celebrate/hd/salvageA.ts, salvageB.ts):
// a film for every milestone, wherever the three Cleared sectors lie, its sounds all there and without a
// voice, and the first versions kept.
import { readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { GALLERY_ITEMS, shotsOf } from "../../src/web/briefing/gallery.js";
import { KILL_FILMS } from "../../src/web/celebrate/hd/films.js";
import { FilmSet } from "../../src/web/celebrate/hd/film.js";
import { MOST } from "../../src/web/celebrate/hd/stage.js";
import { FIRST, SALVAGE_PIECES, pickPiece } from "../../src/web/celebrate/pieces.js";
import { KILL_TIMES } from "../../src/web/celebrate/timeline.js";

/** Every sound of the game; a sound may have lost its first version (the one without a number). */
const SOUND_FILES = [...readdirSync("art/audio"), ...readdirSync("art/audio/game")];

const asked = vi.hoisted(() => [] as string[]);
vi.mock("../../src/web/briefing/soundHooks.js", async (real) => ({ ...(await real<object>()), playCelebrationSound: (name: string) => void asked.push(name) }));

/** A board of `rings` rings round the sector the milestone is about, in the stage's own measure. */
const board = (rings: number) => {
  const out: { key: string; x: number; z: number }[] = [];
  for (let q = -rings; q <= rings; q++)
    for (let r = Math.max(-rings, -q - rings); r <= Math.min(rings, -q + rings); r++) out.push({ key: `${q},${r}`, x: Math.sqrt(3) * (r + q / 2), z: -1.5 * q });
  return out;
};
const setOf = (id: string, rings: number, others: string[]) => {
  const f = KILL_FILMS[id]!;
  const set = new FilmSet(f.omega, board(rings), 1, f.slices);
  set.others = set.tiles.filter((t) => others.includes(t.key));
  return set;
};
const PLACES: [number, string[]][] = [[1, ["0,1", "1,0"]], [2, ["0,2", "0,-2"]], [4, ["4,0", "-4,4"]], [1, []]];

describe("high-detail Salvage milestones", () => {
  it("has a film for every milestone, 5.5 to 6.5 s, its moments in order", () => {
    expect(SALVAGE_PIECES.length).toBe(8);
    for (const p of SALVAGE_PIECES) {
      const f = KILL_FILMS[p.id]!;
      expect(f, p.id).toBeDefined();
      const T = f.times;
      expect(T.total, p.id).toBeGreaterThanOrEqual(5.5);
      expect(T.total, p.id).toBeLessThanOrEqual(6.5);
      expect(T.count, p.id).toBeGreaterThan(T.label);
      expect(T.back[0] - T.count, p.id).toBeGreaterThan(0.9);
      expect(T.back[1], p.id).toBeCloseTo(T.total, 5);
    }
  });

  it("builds wherever the three Cleared sectors lie, within what the stage can move", () => {
    for (const [rings, others] of PLACES)
      for (const p of SALVAGE_PIECES) {
        const f = KILL_FILMS[p.id]!;
        const set = setOf(p.id, rings, others);
        expect(typeof f.make(set), p.id).toBe("function");
        expect(set.b.pieces.length, `${p.id}, ${rings} rings`).toBeLessThanOrEqual(MOST);
        const cam = typeof f.cam === "function" ? f.cam(set) : f.cam;
        expect(cam.every((k, i) => Number.isFinite(k.far) && k.look.every(Number.isFinite) && (i === 0 || k.t > cam[i - 1]!.t)), p.id).toBe(true);
      }
  }, 60000);

  it("uses only sounds that are there, and no voice", () => {
    for (const p of SALVAGE_PIECES) {
      asked.length = 0;
      KILL_FILMS[p.id]!.sounds((at) => at > 0 && at < KILL_FILMS[p.id]!.times.total);
      expect(asked.length, p.id).toBeGreaterThan(2);
      for (const n of asked) {
        expect(SOUND_FILES.some((f) => f.replace(/(-\d+)?\.mp3$/, "") === `sfx-${n}`), `${p.id}: ${n}`).toBe(true);
        expect(n, p.id).not.toBe("asset-secured");
      }
    }
  });

  it("never picks a first version in a game, and lists both versions in the gallery", () => {
    for (const kind of ["Power Nodes", "Cleared"])
      for (let seed = 0; seed < 300; seed++) expect(pickPiece(SALVAGE_PIECES, kind, seed, "C1_M02", "kill")!.id.endsWith(FIRST)).toBe(false);
    for (const p of SALVAGE_PIECES) {
      const now = GALLERY_ITEMS.find((i) => i.id === `salvage-${p.id}`)!;
      const was = GALLERY_ITEMS.find((i) => i.id === `salvage-${p.id}${FIRST}`)!;
      expect(now.seconds).toBeCloseTo(KILL_FILMS[p.id]!.times.total, 1);
      expect(was.seconds).toBeCloseTo(KILL_TIMES[p.id]!.total, 1);
      expect(was.tag).toBe("Comparison only");
      expect(shotsOf(now).every((t) => t < now.seconds)).toBe(true);
    }
  });
});
