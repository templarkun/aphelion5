/** Getting pictures and effects ready before a Reveal needs them (designer 2026-12-28; batch 14 T14_LAG_01-02). */
import { describe, expect, it } from "vitest";
import { warmUp } from "../../src/web/warmUp.js";

const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

describe("warmUp", () => {
  const setup = () => {
    const waiting: (() => void)[] = [];
    let free = true;
    const w = warmUp(() => free, (f) => waiting.push(f));
    const step = async () => {
      waiting.shift()?.();
      await settle();
    };
    return { w, step, waiting, busy: (b: boolean) => (free = !b) };
  };
  it("does one job at a time, each once, the pressing one first", async () => {
    const { w, step, waiting } = setup();
    const done: string[] = [];
    w.add("a", () => void done.push("a"));
    w.add("b", () => void done.push("b"));
    w.add("a", () => void done.push("a again"));
    w.add("stage", () => void done.push("stage"), true);
    expect(done).toEqual([]);
    await step();
    expect(done).toEqual(["stage"]);
    await step();
    await step();
    await step();
    expect(done).toEqual(["stage", "a", "b"]);
    expect(waiting).toHaveLength(0);
    // More may come later.
    w.add("c", () => void done.push("c"));
    await step();
    expect(done.at(-1)).toBe("c");
  });
  it("waits while something plays, goes on after a job that fails, and stops", async () => {
    const { w, step, busy } = setup();
    const done: string[] = [];
    w.add("bad", () => Promise.reject(new Error("no")));
    w.add("good", () => void done.push("good"));
    w.add("late", () => void done.push("late"));
    busy(true);
    await step();
    await step();
    expect(done).toEqual([]);
    busy(false);
    await step();
    await step();
    expect(done).toEqual(["good"]);
    w.stop();
    await step();
    expect(done).toEqual(["good"]);
  });
});
