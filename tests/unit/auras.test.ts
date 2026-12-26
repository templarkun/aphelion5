/** Play-test fixes 2026-12-26: the looks drawn by auras.ts, the Barrier, the End the Overload splashes. */
import { describe, expect, it } from "vitest";
import { AURAS, isAura } from "../../src/web/auras.js";
import { END, END_LIGHT } from "../../src/web/battle/endBurst.js";
import { BUTTON_LOOKS } from "../../src/web/endButtonGl.js";
import { FEATURE_ROWS, features } from "../../src/web/features.js";

const ids = (k: string) => FEATURE_ROWS.find((r) => r.key === k)!.list.map((x) => x.id as string);

describe("play-test fixes 2026-12-26", () => {
  it("no longer offers the ready looks the designer named, and draws every new one with its shader", () => {
    for (const gone of ["aura", "ripple", "gyroscope", "helix", "radar", "fieldlines", "constellation"]) expect(ids("readyUnit")).not.toContain(gone);
    for (const gone of ["tide", "haze", "beacon", "sparkle"]) expect(ids("readySector")).not.toContain(gone);
    const units = ["thrusters", "plasma", "cells", "charge", "phase", "mist", "cutter"];
    const sectors = ["well", "circuit", "pools", "landing"];
    expect(ids("readyUnit")).toEqual(expect.arrayContaining(units));
    expect(ids("readySector")).toEqual(expect.arrayContaining(sectors));
    for (const x of [...units, ...sectors, "barrier"]) expect(isAura(x), x).toBe(true);
    expect(AURAS.length).toBe(12);
  });

  it("shows the energy shell as the Barrier unless Original is chosen", () => {
    expect(ids("barrier")).toEqual(["shield", "original"]);
    expect(features().barrier).toBe("shield");
  });

  it("has a look and a splash for every End the Overload button, and ends the Overload while it runs out", () => {
    expect([...BUTTON_LOOKS].sort()).toEqual([...ids("endButton")].sort());
    expect(Object.keys(END_LIGHT).sort()).toEqual([...ids("endButton")].sort());
    expect(END.hand).toBeGreaterThan(END.go);
    expect(END.hand).toBeLessThan(0.6);
    expect(END.gone).toBeLessThan(1.6);
  });
});
