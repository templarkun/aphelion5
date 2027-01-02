import { describe, expect, it } from "vitest";
import { barPlace, usesTurnBar } from "../../src/web/TurnUnit.js";
import { features, FEATURE_ROWS } from "../../src/web/features.js";

describe("turning a unit (TurnUnit.tsx, designer 2027-01-02)", () => {
  it("uses the turn bar only as chosen", () => {
    expect([usesTurnBar("unit", true), usesTurnBar("touch", false), usesTurnBar("touch", true), usesTurnBar("bar", false)]).toEqual([false, false, true, true]);
    expect(features().turnUnit).toBe("unit");
    expect(FEATURE_ROWS.find((r) => r.key === "turnUnit")!.list.map((x) => x.id)).toEqual(["unit", "touch", "bar"]);
  });
  it("puts the bar at the foot of the Field, or where it covers the fewest tiles", () => {
    const f = { w: 360, h: 300 };
    const bar = { w: 172, h: 60 };
    expect(barPlace(f, bar, [], 40)).toEqual({ x: 94, y: 230 });
    // Tiles along the foot: the top.
    expect(barPlace(f, bar, [[60, 250], [180, 250], [300, 250]], 40).y).toBe(10);
    // The End the Overload button in the lower right corner is never covered.
    expect(barPlace(f, bar, [], 40, [{ x: 250, y: 232, w: 64, h: 64 }])).toEqual({ x: 10, y: 230 });
  });
});
