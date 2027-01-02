import { describe, expect, it } from "vitest";
import { features, FEATURE_ROWS } from "../../src/web/features.js";
import { answersFor, stepMs } from "../../src/web/StackPicker.js";

// Batch 14 T14_BAY3_03 - 06 (designer 2027-01-02).
describe("tiles in the hand put back on a sector", () => {
  it("is slower on Slow and faster on Fast", () => {
    expect([0.5, 1, 2, 0].map((f) => stepMs(520, f, false))).toEqual([1040, 520, 260, 0]);
    expect(stepMs(520, 1, true)).toBe(0);
  });

  it("gives the engine the same stack whichever end is picked first", () => {
    // Wanted from the top down: a, b, c.
    expect(answersFor("bay3", ["c", "b", "a"], "bottom")).toEqual(["a>b>c"]);
    expect(answersFor("bay3", ["a", "b", "c"], "top")).toEqual(["a>b>c"]);
    // Gravity Well is asked from the bottom up; the engine places the last one by itself.
    expect(answersFor("gravity", ["c", "b", "a"], "bottom")).toEqual(["c", "b"]);
    expect(answersFor("gravity", ["a", "b", "c"], "top")).toEqual(["c", "b"]);
  });

  it("starts with the bottom first, as at the table", () => {
    expect(features().stackOrder).toBe("bottom");
    expect(FEATURE_ROWS.find((r) => r.key === "stackOrder")!.list.map((x) => x.id)).toEqual(["bottom", "top"]);
  });
});
