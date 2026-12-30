// Packs the Animations gallery's pictures (art/gallery/<id>-<n>.webp) into a few sheets, the only ones
// that go into the page: hundreds of separate pictures in one file cannot be reviewed when it is
// published, and then nobody outside the designer's organization can open the game (2026-12-25).
//
//   npm run build:sheets      (npm run build:gallery does it by itself when its pictures are made)
//
// art/gallery/sheets/sheet-<n>.webp: a card a row, its three pictures side by side. sheets.json says
// which row is whose and which pictures it was made from; a card keeps its row, so that a new card
// changes one sheet only. tests/unit/gallery.test.ts fails when sheets and pictures are out of step.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = "art/gallery";
const OUT = join(DIR, "sheets");
const LIST = join(OUT, "sheets.json");
export const ROWS = 20;

/** What a card's three pictures are, in short. */
export const printOf = (id, dir = DIR) => {
  const h = createHash("sha1");
  for (const n of [1, 2, 3]) h.update(readFileSync(join(dir, `${id}-${n}.webp`)));
  return h.digest("hex").slice(0, 12);
};

export function makeSheets() {
  mkdirSync(OUT, { recursive: true });
  const old = existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")).cards : {};
  const ids = readdirSync(DIR).filter((f) => f.endsWith("-1.webp")).map((f) => f.slice(0, -7)).filter((id) => [2, 3].every((n) => existsSync(join(DIR, `${id}-${n}.webp`)))).sort();
  const cards = {};
  const taken = new Set();
  for (const id of ids) if (old[id]) taken.add((cards[id] = { row: old[id].row, print: printOf(id) }).row);
  let next = 0;
  for (const id of ids) {
    if (cards[id]) continue;
    while (taken.has(next)) next++;
    taken.add(next);
    cards[id] = { row: next, print: printOf(id) };
  }
  const byRow = new Map(Object.entries(cards).map(([id, c]) => [c.row, id]));
  const wasIn = new Map(Object.entries(old).map(([id, c]) => [c.row, `${id} ${c.print}`]));
  const sheets = Math.ceil((Math.max(-1, ...taken) + 1) / ROWS);
  let made = 0;
  for (let s = 0; s < sheets; s++) {
    const file = join(OUT, `sheet-${s}.webp`);
    const rows = Array.from({ length: ROWS }, (_, i) => byRow.get(s * ROWS + i));
    const same = rows.every((id, i) => (id ? `${id} ${cards[id].print}` : undefined) === wasIn.get(s * ROWS + i));
    if (same && existsSync(file)) continue;
    const inputs = rows.flatMap((id) => [1, 2, 3].flatMap((n) => (id ? ["-i", join(DIR, `${id}-${n}.webp`)] : ["-f", "lavfi", "-t", "0.04", "-i", "color=c=0x03050b:s=320x200:r=25"])));
    const n = ROWS * 3;
    const graph = `${Array.from({ length: n }, (_, i) => `[${i}:v]scale=320:200,setsar=1,format=yuv420p,trim=end_frame=1,setpts=PTS-STARTPTS[p${i}]`).join(";")};${Array.from({ length: n }, (_, i) => `[p${i}]`).join("")}concat=n=${n}:v=1:a=0,tile=3x${ROWS}`;
    const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", graph, "-frames:v", "1", "-quality", "70", file]);
    if (r.status !== 0) throw new Error(`ffmpeg failed for sheet ${s}: ${r.stderr}`);
    made++;
  }
  for (const f of readdirSync(OUT)) {
    const m = /^sheet-(\d+)\.webp$/.exec(f);
    if (m && Number(m[1]) >= sheets) rmSync(join(OUT, f));
  }
  writeFileSync(LIST, `${JSON.stringify({ rows: ROWS, cards }, null, 1)}\n`);
  console.log(`Gallery: ${ids.length} cards on ${sheets} sheets, ${made} made anew.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) makeSheets();
