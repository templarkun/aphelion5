import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadGameData } from "../../src/data/nodeLoad.js";
import { readSave, replayGame } from "../../src/engine/save.js";
import { ARROW_LOOKS, features } from "../../src/web/features.js";
import { ARROW_AT, ARROW_LIGHTS, isArrowLight } from "../../src/web/tokenLights.js";

// The attack arrows on a unit's sides (designer 2027-01-02: "upgrade the looks").
describe("attack arrows", () => {
  it("offers every drawn look and the first one, Blade the default", () => {
    expect(ARROW_LOOKS.map((x) => x.id)).toEqual([...ARROW_LIGHTS, "original"]);
    expect(features().arrowLook).toBe("blade");
    expect(isArrowLight("original")).toBe(false);
  });

  it("keeps the tip near the tile's edge and its foot clear of the Strength row", () => {
    const tip = ARROW_AT.d + 0.79 * ARROW_AT.r;
    const foot = ARROW_AT.d - 0.69 * ARROW_AT.r;
    expect(tip).toBeGreaterThan(0.78); // past the plate's own edge (0.9 of the size, times cos 30)
    expect(tip).toBeLessThan(0.953); // never onto the next plate
    // The lowest point of a piece in the row nearest a lower arrow (unitMarks.ts, two to four pieces), along the arrow's line.
    const low = 0.46 + 0.092 * 1.17 * 1.42 * 0.94;
    expect(foot).toBeGreaterThan(0.146 * Math.cos(Math.PI / 3) + low * Math.sin(Math.PI / 3) - 0.01);
  });

  it("the save for the browser check still loads", () => {
    const data = loadGameData();
    const f = readSave(readFileSync("tests/fixtures/save-2027-01-02-arrows.json", "utf8"));
    expect(replayGame(data, f.game!.start, f.game!.answers).view.status).toBe("question");
  });
});
