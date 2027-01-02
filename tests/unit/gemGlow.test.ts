// The energy inside an Energy Gyro's picture glows (designer 2027-01-02, src/web/gemGlow.ts).
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { glowKeys, glowKind } from "../../src/web/gemGlow.js";
import { unitArtIds } from "../../src/web/unitArt.js";
import { loadGameData } from "../../src/data/nodeLoad.js";

const STYLES = ["insignia", "painted", "insignia-gpt", "insignia-labs"] as const;

describe("the glow of the Energy Gyros", () => {
  it("has a map for every picture of an Energy Gyro, and for no other unit", () => {
    const want = STYLES.flatMap((s) => unitArtIds(s).filter((u) => /^G_0[1-9]$/.test(u)).map((u) => `${s}/${u}`)).sort();
    expect(want.length).toBeGreaterThan(0);
    expect(glowKeys()).toEqual(want); // out of step: python3 scripts/build-unit-art.py --glow
    for (const k of want) expect(existsSync(`art/glow/${k}.webp`)).toBe(true);
  });
  it("glows in the colour of the energy the Gyro gives", () => {
    const data = loadGameData();
    for (let n = 1; n <= 9; n++) {
      const id = `G_0${n}`;
      const colour = /Gain \d+ (Yellow|Red|Blue)/.exec(data.units.byId.get(id)!.text.destroyed ?? "")![1];
      expect(["Yellow", "Red", "Blue"][glowKind(id)!]).toBe(colour);
    }
    expect(glowKind("G_20")).toBeUndefined();
    expect(glowKind("F_01")).toBeUndefined();
  });
});
