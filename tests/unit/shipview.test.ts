// The Flagship in 3D on the Vessel screen (designer 2026-12-24): one mark on the hull for every Bay, and her build-up.
import { expect, test } from "vitest";
import { SHIP_BOUNDS } from "../../src/web/briefing/styles/intro2/ship.js";
import { BAY_SPOTS, BUILD, builtAt, eyeAt } from "../../src/web/briefing/ship/shipScene.js";
import { data } from "./helpers.js";

test("a Company with a ship of its own has every Bay marked on its hull, each seen from its own side", () => {
  expect(Object.keys(BAY_SPOTS)).toEqual(["V1"]);
  for (const [id, spots] of Object.entries(BAY_SPOTS)) {
    expect(spots.length).toBe(data().companies.byId.get(id)!.bays.length);
    for (const s of spots) {
      expect(s.p[0]).toBeGreaterThan(SHIP_BOUNDS.x0);
      expect(s.p[0]).toBeLessThan(SHIP_BOUNDS.x1);
      expect(s.p[1]).toBeLessThan(SHIP_BOUNDS.y1);
      const eye = eyeAt(s.yaw, s.pitch);
      // A Bay on her side is looked at from that side; one on deck from above.
      if (s.p[2] !== 0) expect(Math.sign(eye[2])).toBe(Math.sign(s.p[2]));
      else expect(eye[1]).toBeGreaterThan(s.p[1] + 2);
    }
  }
});

test("she is plated from nothing to whole, never backwards", () => {
  expect([builtAt(0), builtAt(BUILD.to), builtAt(99)]).toEqual([0, 1, 1]);
  for (let t = 0; t < 3; t += 0.05) expect(builtAt(t + 0.05)).toBeGreaterThanOrEqual(builtAt(t));
});
