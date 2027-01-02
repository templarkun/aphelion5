/** The ground round the sectors (ground.ts; designer 2027-01-02): samples to choose from, the black Field until then. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { GROUND_LOOKS, PAINTED_GROUND, STILL_GROUNDS } from "../../src/web/ground.js";
import { FEATURE_ROWS, GROUNDS, features, loadFeatures } from "../../src/web/features.js";

const stored = (v: unknown) => vi.stubGlobal("localStorage", { getItem: (k: string) => (k === "aphelion5.features" ? JSON.stringify(v) : null) });
afterEach(() => vi.unstubAllGlobals());

describe("Field background", () => {
  it("is a Feature; the black Field is the default", () => {
    expect(FEATURE_ROWS.find((r) => r.key === "ground")!.list).toBe(GROUNDS);
    expect(features().ground).toBe("none");
  });
  it("draws every choice but None, and has the painted picture", () => {
    expect([...GROUND_LOOKS].sort()).toEqual(GROUNDS.map((x) => x.id).filter((x) => x !== "none").sort());
    expect(STILL_GROUNDS.every((x) => GROUND_LOOKS.includes(x))).toBe(true);
    expect(PAINTED_GROUND).toBeTruthy();
  });
  it("keeps a choice; an unknown one reads as None", () => {
    stored({ v: 3, ground: "faults" });
    expect(loadFeatures().ground).toBe("faults");
    stored({ v: 3, ground: "lava" });
    expect(loadFeatures().ground).toBe("none");
  });
});
