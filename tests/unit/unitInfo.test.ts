/**
 * How the mouse opens a unit's card (designer 2026-12-26, screen only): right-click, a slower hover,
 * or Shift + hover. Batch 14 T14_INFO_01-04.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { features, UNIT_INFOS, type UnitInfoMode } from "../../src/web/features.js";
import { isRightPress, MouseInfo, REST_MS } from "../../src/web/unitInfo.js";

function setup(mode: UnitInfoMode) {
  const seen: [string | undefined, boolean][] = [];
  const rested: string[] = [];
  const m = new MouseInfo({ mode: () => mode, show: (k, asked) => seen.push([k, asked]), rest: (k) => rested.push(k) });
  return { m, rested, seen, now: () => seen.at(-1)?.[0] };
}

describe("unit info with the mouse", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("offers three ways, right-click the default", () => {
    expect(UNIT_INFOS.map((x) => x.id)).toEqual(["right", "slow", "shift"]);
    expect(features().unitInfo).toBe("right");
    expect(isRightPress({ button: 2, ctrlKey: false })).toBe(true);
    expect(isRightPress({ button: 0, ctrlKey: false })).toBe(false);
  });

  it("right-click: hovering never opens a card; a click opens it, it stays, and it closes again", () => {
    const { m, seen, now, rested } = setup("right");
    m.over("a", 0, 0, true);
    vi.advanceTimersByTime(5000);
    expect(seen).toEqual([]);
    expect(rested).toEqual(["a"]); // the first-time hint
    m.right("a");
    expect(seen).toEqual([["a", true]]);
    m.over("b", 90, 0, false);
    expect(now()).toBe("a");
    m.right("b");
    expect(now()).toBe("b");
    m.right("b");
    expect(now()).toBeUndefined();
    m.right("a");
    m.changed();
    expect(now()).toBeUndefined();
    m.right("a");
    m.right(undefined);
    expect(now()).toBeUndefined();
  });

  it("slower hover: only once the mouse has rested; the next unit waits again", () => {
    const { m, seen, now } = setup("slow");
    for (let i = 0; i < 20; i++) {
      m.over("a", i * 10, 0, false); // still moving
      vi.advanceTimersByTime(REST_MS / 2);
    }
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(REST_MS);
    expect(now()).toBe("a");
    m.changed();
    expect(now()).toBe("a");
    m.over("b", 300, 0, false);
    expect(now()).toBeUndefined();
    vi.advanceTimersByTime(REST_MS - 1);
    expect(now()).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(now()).toBe("b");
    m.over("c", 400, 0, false);
    m.close(); // a press before the time is up
    vi.advanceTimersByTime(5000);
    expect(now()).toBeUndefined();
  });

  it("Shift + hover: only while Shift is held, following the mouse", () => {
    const { m, seen, now } = setup("shift");
    m.over("a", 0, 0, false);
    vi.advanceTimersByTime(5000);
    m.right("a");
    expect(seen).toEqual([]);
    m.shift(true);
    expect(now()).toBe("a");
    m.over("b", 90, 0, true);
    expect(now()).toBe("b");
    m.shift(false);
    expect(now()).toBeUndefined();
  });
});
