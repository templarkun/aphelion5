// The high-detail Omega kills (designer 2026-12-24; src/web/celebrate/hd): a film for every kill, the
// lengths the designer asked for, and the first versions kept for the gallery only.
import { describe, expect, it } from "vitest";
import { GALLERY_ITEMS, shotsOf } from "../../src/web/briefing/gallery.js";
import { KILL_FILMS } from "../../src/web/celebrate/hd/films.js";
import { FilmSet } from "../../src/web/celebrate/hd/film.js";
import { FIRST, KILL_PIECES, pickPiece } from "../../src/web/celebrate/pieces.js";
import { KILL_TIMES } from "../../src/web/celebrate/timeline.js";

const LENGTH = { Alpha: [4.5, 5], Beta: [6, 7], Gamma: [8, 9] } as const;
const omegaOf = (p: { for: readonly string[] }) => p.for[0] as keyof typeof LENGTH;
const sectors = [[0, 0], [1.6, 0], [-1.6, 0], [0.8, 1.4], [-0.8, 1.4], [0.8, -1.4], [-0.8, -1.4]].map(([x, z], i) => ({ key: `${i}`, x: x!, z: z! }));

describe("high-detail Omega kills", () => {
  it("has a film for every kill, as long as the designer asked, its moments in order", () => {
    for (const p of KILL_PIECES) {
      const f = KILL_FILMS[p.id];
      expect(f, p.id).toBeDefined();
      const [least, most] = LENGTH[omegaOf(p)];
      const T = f!.times;
      expect(f!.omega, p.id).toBe(omegaOf(p));
      expect(T.total, p.id).toBeGreaterThanOrEqual(least);
      expect(T.total, p.id).toBeLessThanOrEqual(most);
      expect(T.strike, p.id).toBeGreaterThan(0.8);
      expect(T.count, p.id).toBeGreaterThanOrEqual(T.strike);
      expect(T.back[0], p.id).toBeGreaterThan(T.count);
      expect(T.back[1], p.id).toBeCloseTo(T.total, 5);
    }
  });

  it("builds every film's pieces from the seven sectors", () => {
    for (const p of KILL_PIECES) {
      const f = KILL_FILMS[p.id]!;
      const set = new FilmSet(f.omega, sectors, 1, f.slices);
      expect(typeof f.make(set), p.id).toBe("function");
    }
  });

  it("plays each sound moment once, in a picture-by-picture run", () => {
    for (const p of KILL_PIECES) {
      const f = KILL_FILMS[p.id]!;
      const asked: number[] = [];
      f.sounds((at) => (asked.push(at), false));
      expect(asked.length, p.id).toBeGreaterThan(1);
      for (const at of asked) expect(at > 0 && at < f.times.total, `${p.id} at ${at}`).toBe(true);
    }
  });

  it("never picks a first version in a game; a preview may ask for one", () => {
    for (const omega of ["Alpha", "Beta", "Gamma"])
      for (let seed = 0; seed < 300; seed++) expect(pickPiece(KILL_PIECES, omega, seed, "C1_M01", "kill")!.id.endsWith(FIRST)).toBe(false);
    expect(pickPiece(KILL_PIECES, "Beta", 1, "C1_M03", "kill", `betaCryo${FIRST}`)!.id).toBe(`betaCryo${FIRST}`);
    expect(pickPiece(KILL_PIECES, "Beta", 1, "C1_M03", "kill", "betaCryo")!.id).toBe("betaCryo");
  });

  it("lists both versions in the gallery, each with its own length", () => {
    for (const p of KILL_PIECES) {
      const now = GALLERY_ITEMS.find((i) => i.id === `kill-${p.id}`)!;
      const was = GALLERY_ITEMS.find((i) => i.id === `kill-${p.id}${FIRST}`)!;
      expect(now.seconds).toBeCloseTo(KILL_FILMS[p.id]!.times.total, 1);
      expect(was.seconds).toBeCloseTo(KILL_TIMES[p.id]!.total, 1);
      expect(was.tag).toBe("Comparison only");
      expect(shotsOf(now).every((t) => t < now.seconds)).toBe(true);
    }
  });
});
