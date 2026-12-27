/** Play-test fixes 2026-12-26: the looks drawn by auras.ts, the Barrier, the End the Overload splashes. */
import { describe, expect, it } from "vitest";
import { ALERTS, isAlertLight } from "../../src/web/alertLights.js";
import { AURAS, barrierCalm, isAura } from "../../src/web/auras.js";
import { END, END_LIGHT } from "../../src/web/battle/endBurst.js";
import { BUTTON_LOOKS } from "../../src/web/endButtonGl.js";
import { FEATURE_ROWS, features } from "../../src/web/features.js";

const ids = (k: string) => FEATURE_ROWS.find((r) => r.key === k)!.list.map((x) => x.id as string);

describe("play-test fixes 2026-12-26", () => {
  it("no longer offers the ready looks the designer named, and draws every new one with its shader", () => {
    for (const gone of ["aura", "ripple", "gyroscope", "helix", "radar", "fieldlines", "constellation"]) expect(ids("readyUnit")).not.toContain(gone);
    for (const gone of ["tide", "haze", "beacon", "sparkle"]) expect(ids("readySector")).not.toContain(gone);
    const units = ["thrusters", "plasma", "cells", "charge", "phase", "mist", "cutter", "shutters", "coil", "stardust", "liquid", "lift"];
    const sectors = ["well", "circuit", "pools", "landing", "caustics", "iris"];
    expect(ids("readyUnit")).toEqual(expect.arrayContaining(units));
    expect(ids("readySector")).toEqual(expect.arrayContaining(sectors));
    for (const x of [...units, ...sectors, "barrier"]) expect(isAura(x), x).toBe(true);
    expect(AURAS.length).toBe(19);
    // Designer 2026-12-27: seven older ones replaced; Lock-on and Core are the defaults.
    for (const gone of ["original", "embers", "gather", "current", "scan"]) expect(ids("readyUnit")).not.toContain(gone);
    for (const gone of ["fill", "warp"]) expect(ids("readySector")).not.toContain(gone);
    expect([features().readyUnit, features().readySector]).toEqual(["brackets", "core"]);
  });

  it("shows the Light shell as the Barrier unless another is chosen (designer 2026-12-27)", () => {
    expect(ids("barrier")).toEqual(["shield", "light", "original"]);
    expect(features().barrier).toBe("light");
  });

  it("lets the Light shell calm down after it has formed (designer 2026-12-27)", () => {
    expect(barrierCalm(0)).toBe(0);
    expect(barrierCalm(1)).toBe(0);
    expect(barrierCalm(2.6)).toBeGreaterThan(0.3);
    expect(barrierCalm(4)).toBe(1);
    expect(barrierCalm(60)).toBe(1);
  });

  it("offers Original and six animated Alerts, each drawn by the shader; Original stays the default", () => {
    expect(ALERTS).toEqual(["core", "fuse", "overcharge", "eclipse", "detonator", "breach"]);
    expect(ids("alertLook")).toEqual(["original", ...ALERTS]);
    for (const x of ALERTS) expect(isAlertLight(x)).toBe(true);
    expect(isAlertLight("original")).toBe(false);
    expect(features().alertLook).toBe("original");
  });

  it("has a look and a splash for every End the Overload button, and ends the Overload while it runs out", () => {
    expect([...BUTTON_LOOKS].sort()).toEqual([...ids("endButton")].sort());
    expect(Object.keys(END_LIGHT).sort()).toEqual([...ids("endButton")].sort());
    expect(END.hand).toBeGreaterThan(END.go);
    expect(END.hand).toBeLessThan(0.6);
    expect(END.gone).toBeLessThan(1.6);
  });
});
