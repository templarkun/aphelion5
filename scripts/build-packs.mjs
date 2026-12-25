// Joins the gameplay's sounds into a few files (2026-12-25): the list in src/web/soundList.ts has about
// 60 sounds with some six versions each, and hundreds of small fetches would be slow on a phone. One pack
// for each group of that list: art/audio/packs/pack-<group>.mp3 (the small copies from art/audio/game/,
// one after the other) and src/web/generated/soundPacks.json (name -> group, first byte, last byte).
// `npm run build:audio` runs it at its end; alone: `npm run build:packs`, after a small copy was added or taken away.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const GAME = "art/audio/game";
const OUT = "art/audio/packs";

/** The list's groups: [pack name, [sound names]]. */
export function groups() {
  const src = readFileSync("src/web/soundList.ts", "utf8");
  return [...src.matchAll(/^ {4}pack: "([a-z-]+)",$([\s\S]*?)^ {4}\],$/gm)].map((g) => [g[1], [...g[2].matchAll(/\{ name: "([a-z0-9-]+)"/g)].map((m) => m[1])]);
}
export const baseOf = (file) => file.replace(/^sfx-/, "").replace(/\.mp3$/, "").replace(/-\d+$/, "");

export function buildPacks() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const have = readdirSync(GAME).filter((f) => f.endsWith(".mp3")).sort();
  const parts = {};
  for (const [pack, names] of groups()) {
    const bytes = [];
    let at = 0;
    for (const n of names)
      for (const f of have.filter((x) => baseOf(x) === n)) {
        const b = readFileSync(`${GAME}/${f}`);
        parts[f.replace(/\.mp3$/, "")] = [pack, at, at + b.length];
        at += b.length;
        bytes.push(b);
      }
    if (at) writeFileSync(`${OUT}/pack-${pack}.mp3`, Buffer.concat(bytes));
    console.log(`pack-${pack}: ${bytes.length} files, ${(at / 1024).toFixed(0)} kB`);
  }
  const lost = have.filter((f) => !parts[f.replace(/\.mp3$/, "")]);
  if (lost.length) throw new Error(`not in src/web/soundList.ts: ${lost.join(", ")}`);
  mkdirSync("src/web/generated", { recursive: true });
  writeFileSync("src/web/generated/soundPacks.json", `${JSON.stringify(parts, null, 1).replace(/\[\s+("[a-z-]+"),\s+(\d+),\s+(\d+)\s+\]/g, "[$1, $2, $3]")}\n`);
}
if (process.argv[1]?.endsWith("build-packs.mjs")) buildPacks();
