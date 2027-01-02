/** Round 28 (designer 2026-11-22): new Features, the Energy Gyro reward, Exposure's look. */
import { describe, expect, it } from "vitest";
import { gyroReward } from "../../src/web/gyroEnergy.js";
import { chainOrder, exposureMs } from "../../src/web/exposureFx.js";
import { FEATURE_ROWS, features } from "../../src/web/features.js";
import { data } from "./helpers.js";

describe("round 28", () => {
  it("reads the energy each Energy Gyro gives when destroyed, and nothing for other units", () => {
    const want: Record<string, string> = { G_01: "2 Yellow", G_02: "4 Yellow", G_03: "5 Yellow", G_04: "6 Yellow", G_05: "2 Red", G_06: "4 Red", G_07: "1 Blue", G_08: "2 Blue", G_09: "3 Blue" };
    for (const [id, w] of Object.entries(want)) {
      const r = gyroReward(data().units.byId.get(id));
      expect(`${r?.n} ${r?.colour}`).toBe(w);
    }
    expect(gyroReward(data().units.byId.get("G_10"))).toBeUndefined();
    expect(gyroReward(data().units.byId.get("B_01"))).toBeUndefined();
  });

  it("chain lightning visits every unit once, nearest first", () => {
    expect(chainOrder({ x: 0, y: 0 }, [{ x: 50, y: 0 }, { x: 10, y: 0 }, { x: 30, y: 0 }])).toEqual([1, 2, 0]);
    expect(exposureMs("orb", 1)).toBeLessThan(exposureMs("orb", 4));
    expect(exposureMs("orb", 20)).toBeLessThanOrEqual(1900);
  });

  it("offers the new Features with unique choices and sensible defaults", () => {
    const keys = FEATURE_ROWS.map((r) => r.key);
    // CHANGED 2026-12-26: "Barrier on a unit" added.
    // Round 29: "Overload End button" added; Overload edge 8 looks, Energy Gyro reward 8.
    // CHANGED 2026-12-26 (later): token place and four token looks after unitArt. CHANGED later: unitArt 6 (Insignia 2, Painted 2). CHANGED 2026-12-27: unitArt 5 (Miniatures removed), levelLook.
    // CHANGED 2027-01-02: "Fonts" first.
    expect(keys).toEqual(["fonts", "unitArt", "p07", "levelLook", "arrowLook", "tokenPlace", "tokenSet", "boostLook", "shieldLook", "damageLook", "alertLook", "corners", "plateTexture", "plateBorder", "plateHeight", "tilt", "depth", "darkLook", "readyUnit", "readySector", "barrier", "names", "ground", "overload", "next", "gyroEnergy", "endButton", "unitInfo", "turnUnit", "choiceLook", "stackOrder"]);
    const n = Object.fromEntries(FEATURE_ROWS.map((r) => [r.key, r.list.length]));
    expect(n).toEqual({ fonts: 8, unitArt: 5, p07: 2, ground: 6, // Painted GPT and Painted Labs removed 2027-01-02; P_07 A / B to choose
      levelLook: 4, arrowLook: 4, tokenPlace: 2, tokenSet: 6, boostLook: 3, shieldLook: 4, damageLook: 5, // CHANGED 2027-01-02: families; the looks the designer listed removed
      alertLook: 7, corners: 5, plateTexture: 5, plateBorder: 5, plateHeight: 4, tilt: 4, depth: 5, darkLook: 3, readyUnit: 15, readySector: 15, barrier: 3, names: 2, overload: 10, next: 4, gyroEnergy: 8, endButton: 7, unitInfo: 3, turnUnit: 3, choiceLook: 2, stackOrder: 2 }); // CHANGED round 30: overload 10
    for (const r of FEATURE_ROWS) expect(new Set(r.list.map((x) => x.id)).size).toBe(r.list.length);
    expect(features().darkLook).toBe("plain"); // the designer kept Plain, Nebula, Orbits (2027-01-02)
    expect(features().gyroEnergy).toBe("tokens");
    expect(features()).not.toHaveProperty("exposure"); // CHANGED 2027-01-02: part of endButton
  });
});
