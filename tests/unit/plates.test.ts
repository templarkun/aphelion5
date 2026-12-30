import { describe, expect, it } from "vitest";
import { FEATURE_ROWS, PLATE_BORDERS, PLATE_HEIGHTS, PLATE_TEXTURES, TILTS, features, tiltOf } from "../../src/web/features.js";
import { lightNotches, platePicture, plateSide, platesOn } from "../../src/web/plates.js";

const plain = { plateTexture: "flat", plateBorder: "none", plateHeight: "flat", corners: "pebble" } as const;

describe("plate and tilt Features (designer 2026-12-25)", () => {
  it("are four rows of their own, all off until the player chooses", () => {
    expect(FEATURE_ROWS.map((r) => r.key)).toEqual(expect.arrayContaining(["plateTexture", "plateBorder", "plateHeight", "tilt"]));
    expect(features()).toMatchObject({ plateTexture: "flat", plateBorder: "none", plateHeight: "flat", tilt: "flat" });
    expect([PLATE_TEXTURES, PLATE_BORDERS, PLATE_HEIGHTS, TILTS].map((l) => l.length)).toEqual([5, 5, 4, 4]);
  });
  it("any one of the three makes a solid plate; none of them leaves the flat tile", () => {
    expect(platesOn(plain)).toBe(false);
    expect(platesOn({ ...plain, plateTexture: "worn" })).toBe(true);
    expect(platesOn({ ...plain, plateBorder: "steel" })).toBe(true);
    expect(platesOn({ ...plain, plateHeight: "low" })).toBe(true);
  });
  it("falls back to the flat tile where nothing can be drawn", () => {
    expect(platePicture(0xffffff, "unit", 3, 64, { ...plain, plateTexture: "worn" })).toBeUndefined();
  });
  it("by stack: thicker with every tile up to 12, more when the board leans back, never past the picture's room", () => {
    const side = (n: number, a = 0) => plateSide("stack", "unit", n, a);
    for (let n = 1; n <= 12; n++) expect(side(n)).toBeGreaterThan(side(n - 1));
    expect(side(20)).toBe(side(12));
    expect(side(3, tiltOf("strong"))).toBeGreaterThan(side(3));
    expect(side(12, tiltOf("strong"))).toBeLessThanOrEqual(0.15);
    expect(plateSide("flat", "unit", 12, 1)).toBe(0);
    expect(plateSide("high", "cleared", 0, 0)).toBeLessThan(plateSide("low", "dark", 0, 0));
  });
  it("white tile-count dots only on the dark borders", () => {
    expect(PLATE_BORDERS.filter((b) => lightNotches({ ...plain, plateBorder: b.id })).map((b) => b.id)).toEqual(["dark", "lit"]);
  });
});
