// The Animations gallery (designer 2026-12-01): every intro, outro and mission celebration is on it,
// each with its preview pictures. A new animation not added to src/web/briefing/gallery.ts (and
// pictured with `npm run build:gallery`) fails here.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sheets from "../../art/gallery/sheets/sheets.json";
import { GALLERY, GALLERY_ITEMS, shotsOf } from "../../src/web/briefing/gallery.js";
import { thumbsOf } from "../../src/web/briefing/galleryThumbs.js";
import { STYLES } from "../../src/web/briefing/styles/index.js";
import { KILL_PIECES, SALVAGE_PIECES, WIN_PIECES } from "../../src/web/celebrate/pieces.js";
import { FIRST_OUTROS, LOSS_OUTROS, OUTROS } from "../../src/web/outro/index.js";

const plays = GALLERY_ITEMS.map((i) => i.play);

describe("Animations gallery", () => {
  it("lists every intro style, outro and celebration piece", () => {
    for (const s of STYLES) expect(plays, `intro style ${s.id}`).toContainEqual({ kind: "intro", style: s.id });
    for (const s of STYLES.filter((x) => x.firstIntro)) expect(plays, `first film of ${s.id}`).toContainEqual({ kind: "intro", style: s.id, first: true });
    for (const o of [...OUTROS, ...FIRST_OUTROS, ...LOSS_OUTROS]) expect(plays, `outro ${o.id}`).toContainEqual({ kind: "outro", outro: o.id });
    for (const p of [...KILL_PIECES, ...SALVAGE_PIECES]) expect(plays.some((x) => x.kind === "kill" && x.piece === p.id), `kill / Salvage piece ${p.id}`).toBe(true);
    for (const p of WIN_PIECES) expect(plays, `win ${p.id}`).toContainEqual({ kind: "win", win: p.id });
    expect(plays).toContainEqual({ kind: "missionIntro" });
    expect(plays).toContainEqual({ kind: "gate" });
  });

  it("has unique ids, a name, a note, a length and three picture moments inside it", () => {
    const ids = GALLERY_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of GALLERY_ITEMS) {
      expect(i.name.length, i.id).toBeGreaterThan(0);
      expect(i.note.length, i.id).toBeGreaterThan(20);
      expect(i.seconds, i.id).toBeGreaterThan(1);
      const s = shotsOf(i);
      expect(s.length, i.id).toBe(3);
      for (const t of s) expect(t > 0 && t <= i.seconds, `${i.id} at ${t} s`).toBe(true);
    }
    expect(GALLERY.map((s) => s.id)).toEqual(["intros", "victory", "loss", "wins", "kills", "salvage", "effects"]);
  });

  it("has three preview pictures for every card (npm run build:gallery)", () => {
    const missing = GALLERY_ITEMS.filter((i) => thumbsOf(i.id).length !== 3).map((i) => i.id);
    expect(missing, "run npm run build:gallery").toEqual([]);
  });
  it("carries the pictures as they are now on its sheets (npm run build:sheets)", () => {
    const cards = sheets.cards as Record<string, { row: number; print: string }>;
    for (const i of GALLERY_ITEMS) {
      const h = createHash("sha1");
      for (const n of [1, 2, 3]) h.update(readFileSync(`art/gallery/${i.id}-${n}.webp`));
      expect(cards[i.id]?.print, i.id).toBe(h.digest("hex").slice(0, 12));
    }
    const rows = Object.values(cards).map((c) => c.row);
    expect(new Set(rows).size).toBe(rows.length);
  });
});
