/**
 * The Animations gallery's preview pictures, made from the real films by `npm run build:gallery`
 * (scripts/build-gallery.mjs: art/gallery/<item id>-<n>.webp). The page carries them on a few sheets
 * (scripts/gallery-sheets.mjs): a card a row, its three pictures side by side.
 */

import list from "../../../art/gallery/sheets/sheets.json";

const files = import.meta.glob("../../../art/gallery/sheets/sheet-*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;

const sheets = new Map<number, string>();
for (const [path, src] of Object.entries(files)) {
  const m = /sheet-(\d+)\.webp$/.exec(path);
  if (m) sheets.set(Number(m[1]), src);
}

/** Where a picture lies: its sheet, and the CSS place on it. */
export interface Thumb {
  sheet: number;
  position: string;
}

/** The pictures of one gallery item, in order (none yet: an empty list). */
export function thumbsOf(id: string): Thumb[] {
  const row = (list.cards as Record<string, { row: number }>)[id]?.row;
  if (row === undefined) return [];
  const sheet = Math.floor(row / list.rows);
  if (!sheets.has(sheet)) return [];
  const y = ((row % list.rows) / (list.rows - 1)) * 100;
  return [0, 1, 2].map((x) => ({ sheet, position: `${x * 50}% ${y.toFixed(4)}%` }));
}

/** One rule a sheet, so that its picture stands in the page once, not on every card. */
export function sheetRules(): string {
  return [...sheets].map(([n, src]) => `.ag-s${n}{background-image:url("${src}");background-size:300% ${list.rows * 100}%}`).join("\n");
}
