// The sound files beside the page (2026-12-24): fetched once, tried again when a fetch fails, silent when
// it cannot be had, and what is needed now goes before what is fetched ahead.
import { readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FETCHING, FILES, fetchAll, soundBytes, urgentIdle } from "../../src/web/soundFiles.js";

const names = Object.keys(FILES);
const ok = () => ({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer });
const bad = { ok: false, status: 500 };
let was: typeof FETCHING.pauses;
beforeEach(() => {
  was = FETCHING.pauses;
  FETCHING.pauses = [1, 1];
});
afterEach(() => {
  FETCHING.pauses = was;
  vi.unstubAllGlobals();
});

describe("sound files", () => {
  it("knows every file in art/audio, by an address", () => {
    expect(names.sort()).toEqual(["art/audio", "art/audio/game"].flatMap((d) => readdirSync(d)).filter((f) => f.endsWith(".mp3")).map((f) => f.replace(/\.mp3$/, "")).sort());
    expect(Object.values(FILES).filter((u) => u.startsWith("data:"))).toEqual([]);
  });
  it("fetches a file once and gives a fresh copy each time", async () => {
    const f = vi.fn(async () => ok());
    vi.stubGlobal("fetch", f);
    const a = await soundBytes(names[0]!);
    const b = await soundBytes(names[0]!);
    expect(f).toHaveBeenCalledTimes(1);
    expect(a!.byteLength).toBe(3);
    expect(a).not.toBe(b);
  });
  it("tries again after a failure", async () => {
    const f = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(bad).mockResolvedValue(ok());
    vi.stubGlobal("fetch", f);
    expect((await soundBytes(names[1]!))!.byteLength).toBe(3);
    expect(f).toHaveBeenCalledTimes(3);
  });
  it("gives nothing, and never an error, when a file cannot be had; it rests a while, then may be tried again", async () => {
    const f = vi.fn(async () => bad);
    vi.stubGlobal("fetch", f);
    expect(await soundBytes(names[2]!)).toBeUndefined();
    expect(await soundBytes(names[2]!)).toBeUndefined();
    expect(f).toHaveBeenCalledTimes(3);
    expect(await soundBytes("no-such-sound")).toBeUndefined();
    const rest = FETCHING.restAfterFailure;
    FETCHING.restAfterFailure = 0;
    vi.stubGlobal("fetch", vi.fn(async () => ok()));
    expect((await soundBytes(names[2]!))!.byteLength).toBe(3);
    FETCHING.restAfterFailure = rest;
  });
  it("what is needed now goes before what is fetched ahead", async () => {
    const order: string[] = [];
    let let1!: () => void;
    const held = new Promise<void>((r) => (let1 = r));
    vi.stubGlobal("fetch", async (u: string) => {
      order.push(u);
      if (order.length === 1) await held;
      return ok();
    });
    const now = soundBytes(names[3]!);
    fetchAll([names[4]!, names[5]!]);
    await new Promise((r) => setTimeout(r, 5));
    expect(order).toEqual([FILES[names[3]!]]);
    let1();
    await now;
    await urgentIdle();
    await vi.waitFor(() => expect(order.length).toBe(3));
  });
});
