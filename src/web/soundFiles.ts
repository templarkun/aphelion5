/**
 * The sound files (2026-12-24): each one is a file of its own beside the page (audio/<name>-<hash>.mp3),
 * not packed into it, so the page stays small and there is room for more. The page's own list below
 * names them; the hash in a name changes with the sound, so a page never plays another version's file.
 *
 * The gameplay's sounds travel in packs, one for each group of soundList.ts (2026-12-25; scripts/build-packs.mjs):
 * many small sounds in one file, cut out of it here by their first and last byte.
 *
 * A file is fetched once and kept (packed, small). A fetch that fails is tried again twice; if it still
 * fails the sound is simply not heard, and it is tried anew when it is next asked for, but not at once.
 */

import packs from "./generated/soundPacks.json" with { type: "json" };

/** The sounds that travel in a pack: which one, first byte, end. */
export const PARTS = packs as unknown as Record<string, [pack: string, from: number, to: number]>;

/** Every sound's address, by name ("sfx-hit-2"): its own file or its pack. */
export const FILES: Record<string, string> = (() => {
  try {
    const g = import.meta.glob("../../art/audio/*.mp3", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
    const packed = import.meta.glob("../../art/audio/packs/*.mp3", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
    return {
      ...Object.fromEntries(Object.entries(g).map(([path, url]) => [path.replace(/^.*\//, "").replace(/\.mp3$/, ""), url])),
      ...Object.fromEntries(Object.entries(PARTS).map(([name, [pack]]) => [name, packed[`../../art/audio/packs/pack-${pack}.mp3`]!])),
    };
  } catch {
    return {};
  }
})();

/** Waits before the second and third try, and the longest one try may take (milliseconds). */
export const FETCHING = { pauses: [400, 1600], timeout: 30000, restAfterFailure: 10000 };

const kept = new Map<string, Promise<ArrayBuffer | undefined>>();
const failedAt = new Map<string, number>();
let urgent = 0;
let idle: (() => void)[] = [];

async function once(url: string, ahead: boolean): Promise<ArrayBuffer> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), FETCHING.timeout);
  try {
    const r = await fetch(url, { signal: stop.signal, priority: ahead ? "low" : "high" } as RequestInit);
    if (!r.ok) throw new Error(`${r.status}`);
    return await r.arrayBuffer();
  } finally {
    clearTimeout(timer);
  }
}

async function get(url: string, ahead: boolean): Promise<ArrayBuffer | undefined> {
  for (let i = 0; ; i++) {
    try {
      return await once(url, ahead);
    } catch {
      const pause = FETCHING.pauses[i];
      if (pause === undefined) return undefined;
      await new Promise((r) => setTimeout(r, pause));
    }
  }
}

/**
 * One file's bytes (a copy: unpacking uses them up), or undefined when it cannot be had.
 * `ahead`: fetched before it is needed, so anything needed now goes first.
 */
export async function soundBytes(name: string, ahead = false): Promise<ArrayBuffer | undefined> {
  const url = FILES[name];
  if (!url) return undefined;
  if (!kept.has(url) && performance.now() - (failedAt.get(url) ?? -Infinity) < FETCHING.restAfterFailure) return undefined;
  let p = kept.get(url);
  if (!p) {
    p = get(url, ahead).then((b) => {
      if (!b) {
        kept.delete(url);
        failedAt.set(url, performance.now());
      }
      return b;
    });
    kept.set(url, p);
  }
  if (!ahead) urgent++;
  const b = await p;
  if (!ahead && --urgent === 0) {
    for (const f of idle) f();
    idle = [];
  }
  const part = PARTS[name];
  return part ? b?.slice(part[1], part[2]) : b?.slice(0);
}

/** Resolves once nothing that is needed now is still being fetched. */
export function urgentIdle(): Promise<void> {
  return urgent ? new Promise((r) => idle.push(r)) : Promise.resolve();
}

/** Fetches files ahead of their use, three at a time, giving way to anything needed now. */
export function fetchAll(names: string[]): void {
  const left = [...names];
  const next = async (): Promise<void> => {
    await urgentIdle();
    const n = left.shift();
    if (!n) return;
    await soundBytes(n, true);
    return next();
  };
  for (let i = 0; i < 3; i++) void next();
}
