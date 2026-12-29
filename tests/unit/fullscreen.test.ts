/** Full screen (designer 2026-12-29, screen only): in, out, and a refusal said in words. Batch 14 T14_FULL_01-02. */

import { afterEach, describe, expect, it, vi } from "vitest";
import { isFull, REFUSED, toggleFull } from "../../src/web/fullscreen.js";

afterEach(() => vi.unstubAllGlobals());

describe("full screen", () => {
  it("goes in with one press and out with the next", async () => {
    const root = {};
    const doc: Record<string, unknown> = {
      fullscreenElement: null,
      documentElement: Object.assign(root, { requestFullscreen: async () => void (doc.fullscreenElement = root) }),
      exitFullscreen: async () => void (doc.fullscreenElement = null),
    };
    vi.stubGlobal("document", doc);
    expect(await toggleFull()).toBeUndefined();
    expect(isFull()).toBe(true);
    expect(await toggleFull()).toBeUndefined();
    expect(isFull()).toBe(false);
  });
  it("says what to do where it is refused or unknown", async () => {
    vi.stubGlobal("document", { documentElement: { requestFullscreen: async () => Promise.reject(new TypeError("no")) } });
    expect(await toggleFull()).toBe(REFUSED);
    vi.stubGlobal("document", { documentElement: {} });
    expect(await toggleFull()).toBe(REFUSED);
  });
});
