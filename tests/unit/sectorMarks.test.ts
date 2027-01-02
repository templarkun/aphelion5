import { describe, expect, it, vi } from "vitest";
import { verbOf } from "../../src/web/askWords.js";
import { features, FEATURE_ROWS, loadFeatures } from "../../src/web/features.js";
import { markOf } from "../../src/web/markOf.js";

const mark = (prompt: string, onUnit: boolean) => markOf(prompt, verbOf(prompt).label, onUnit);

describe("animated symbols on units and sectors (SectorMarks.tsx, designer 2027-01-02)", () => {
  it("is the default; the buttons stay a Feature", () => {
    expect(features().choiceLook).toBe("symbols");
    expect(FEATURE_ROWS.find((r) => r.key === "choiceLook")!.list.map((x) => x.id)).toEqual(["symbols", "buttons"]);
  });
  it("comes to those who had the old default stored, and keeps a choice made since", () => {
    const stored = (v: number) => {
      vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ choiceLook: "buttons", v }) });
      const c = loadFeatures().choiceLook;
      vi.unstubAllGlobals();
      return c;
    };
    expect([stored(4), stored(5)]).toEqual(["symbols", "buttons"]);
  });
  it("shows what will happen: the amount, the unit put there, a move", () => {
    expect(mark("Heavy Plasma Cannon: 4 damage to which unit?", true)).toEqual({ kind: "damage", amount: "4" });
    expect(markOf("Splitter Missiles: divide 3 damage among units.", "+1 damage", true)).toEqual({ kind: "damage", amount: "1" });
    expect(mark("Allied Drop: place M_05 on which Dark sector?", false)).toEqual({ kind: "put", unitId: "M_05" });
    expect(mark("Gravity Well: put them on top of which Dark or Cleared sector?", false)).toEqual({ kind: "put" });
    expect(mark("V1_BAY2: move which unit to an adjacent Dark sector?", true).kind).toBe("lift");
    expect(mark("V1_BAY2: move it where?", false).kind).toBe("move");
    expect(mark("V2_BAY2: swap it with which unit?", true).kind).toBe("swap");
  });
  it("knows what a plain \"choose a sector\" is for", () => {
    for (const p of ["V1_BAY3: choose a sector with no tokens.", "V2_BAY3: choose a Dark sector.", "C1_ORDER_3: choose a sector.", "Core Drill: choose a Dark sector."]) expect(mark(p, false).kind).toBe("look");
    expect(mark("Arc Cannon: which unit?", true)).toEqual({ kind: "damage", amount: "1" });
    // Was called "To the bottom": nothing is put there.
    expect(verbOf("Seismic Sonar: look at the bottom tile of which sector (1 of 2)?").label).toBe("Look");
    expect(verbOf("Overhaul: choose up to 2 units to put at the bottom of their sectors.").label).toBe("To the bottom");
  });
  it("keeps the words of an answer no symbol says", () => {
    expect(markOf("F_01: choose one", "Gain 2 energy", true)).toEqual({ kind: "choose", words: "Gain 2 energy" });
    expect(markOf("x", "Choose…", true)).toEqual({ kind: "choose" });
  });
});
