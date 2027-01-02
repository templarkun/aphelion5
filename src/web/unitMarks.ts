/**
 * A unit's Strength, drawn as pieces that are simply counted (designer 2027-01-02: "players just count the icons
 * to know what the strength is"). Strength = Level + Shields + Bio-shields - Damage (3.3), so:
 * - a plain piece: one point of the unit's own Strength that is left;
 * - a boosted piece (the same piece in a shell of light): one Shield token (6.2), green for a Bio-shield (6.3).
 *   It IS a point of Strength: the plain pieces do not count it again (until 2027-01-02 they did);
 * - a broken piece: one Damage token (6.1), a point of Strength that is gone.
 * Plain + boosted = Strength now. Shields and Damage never sit on a unit together (3.3).
 * The three are one family (Feature tokenSet, tokenLights.ts FAMILIES); "mixed": each kind by its own Feature.
 * The pieces sit in one row along the tile's bottom (Feature tokenPlace, designer 2026-12-26) or across its middle.
 * Level (3.3, designer 2026-11-09): a small badge with the number in the tile's top corner (`addLevel`).
 */

import { titleFont } from "./fonts.js";
import { type Container, Graphics, Sprite, Text, type Texture } from "pixi.js";
import { features } from "./features.js";
import { type TokenKind, tokenTexture } from "./tokenArt.js";
import { ARROW_AT, LEVEL_AT, type Piece as LightPiece, familyPiece, isArrowLight, isLevelLight, isTokenLight, tokenMesh } from "./tokenLights.js";
import type { Tokens } from "../engine/state.js";

const number = (node: Container, n: number, x: number, y: number, px: number, fill = 0x1d1d1f, outline = 0) => {
  const t = new Text({ text: String(n), style: { fontFamily: titleFont(), fontSize: Math.max(9, px), fill, fontWeight: "900", ...(outline ? { stroke: { color: 0x101216, width: outline } } : {}) } });
  t.anchor.set(0.5);
  t.position.set(x, y);
  t.eventMode = "none";
  node.addChild(t);
};

/** A pointy-top hexagon's corners round (x, y). */
const hexPts = (x: number, y: number, r: number) => {
  const pts: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 90);
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  return pts;
};

type Kind = "boost" | "shield" | "bio" | "damage";
interface Piece {
  kind: Kind;
  n: number;
  big: boolean;
}

/** The look of a kind chosen in Features: an animated piece, or a picture (Mixed, Damage only). */
function chosen(kind: Kind): { own: LightPiece } | { pic: Texture } {
  const f = features();
  const k: TokenKind = kind === "bio" ? "shield" : kind;
  if (f.tokenSet !== "mixed") return { own: familyPiece(f.tokenSet, k) };
  const look = k === "boost" ? f.boostLook : k === "damage" ? f.damageLook : f.shieldLook;
  if (isTokenLight(look)) return { own: look };
  const pic = tokenTexture(k, look);
  return pic ? { pic } : { own: "shard" }; // the picture could not be loaded
}

/**
 * One piece at (x, y). `r` is the piece's inner size: an animated piece is a little bigger, a picture fills a
 * circle of about 1.3 r.
 */
function drawPiece(node: Container, g: Graphics, p: Piece, x: number, y: number, r: number, at = 0): void {
  const look = chosen(p.kind);
  if ("own" in look) {
    const m = tokenMesh(look.own, x, y, r * (p.big ? 1.55 : 1.42), { bio: p.kind === "bio", big: p.big, at });
    m.label = `token-${p.kind}`;
    node.addChild(m);
    if (p.big) number(node, p.n, x, y, r * (p.n > 9 ? 1.25 : 1.6), 0xffffff, Math.max(1.5, r * 0.3));
    return;
  }
  const sp = new Sprite({ texture: look.pic, anchor: 0.5 });
  const side = r * (p.big ? 3.0 : 2.7);
  sp.width = side;
  sp.height = side;
  sp.position.set(x, y);
  sp.eventMode = "none";
  sp.label = `token-${p.kind}`;
  node.addChild(sp);
  if (p.big) {
    // The number on a small dark plate at the picture's lower right, so the picture still shows.
    const nx = x + r * 0.95;
    const ny = y + r * 0.8;
    g.circle(nx, ny, r * 0.62).fill({ color: 0x101216, alpha: 0.92 }).stroke({ width: 1, color: 0xffffff, alpha: 0.7 });
    number(node, p.n, nx, ny, r * 0.82, 0xffffff);
  }
}

/** What to draw for a unit of this Strength (3.3) and tokens: its own points left, boosted ones, lost ones. */
export function strengthGroups(strength: number | undefined, t: Pick<Tokens, "shield" | "bioShield" | "damage">): { kind: Kind; n: number }[] {
  const own = Math.max(0, (strength ?? 0) - t.shield - t.bioShield);
  const all: { kind: Kind; n: number }[] = [
    { kind: "boost", n: own },
    { kind: "shield", n: t.shield },
    { kind: "bio", n: t.bioShield },
    { kind: "damage", n: t.damage },
  ];
  return all.filter((x) => x.n > 0);
}

/** One piece per token while `most` allows; else a kind with more than one becomes one numbered piece, biggest first. */
export function piecesOf(groups: { kind: Kind; n: number }[], most: number): Piece[] {
  const big = new Set<Kind>();
  const count = () => groups.reduce((a, g) => a + (big.has(g.kind) ? 1 : g.n), 0);
  for (const g of [...groups].sort((a, b) => b.n - a.n)) {
    if (count() <= most) break;
    if (g.n > 1) big.add(g.kind);
  }
  return groups.flatMap((g): Piece[] => (big.has(g.kind) ? [{ kind: g.kind, n: g.n, big: true }] : Array.from({ length: g.n }, () => ({ kind: g.kind, n: 1, big: false }))));
}

/**
 * The marks of one unit on its tile at (cx, cy): one row of pieces, placed by the Feature tokenPlace (designer 2026-12-26):
 * - "bottom" (default): along the bottom of the tile, inside the lower arrows and above the Alert's corner, so the
 *   middle of the unit's picture stays clear.
 * - "middle": across the middle.
 * At most five pieces fit on a phone-size tile; more: a kind with several becomes one piece with its number
 * (biggest first). `strength` undefined (Flares, Wrecks): no Strength.
 */
export function addUnitMarks(node: Container, strength: number | undefined, t: Tokens, cx: number, cy: number, size: number, turn = 0): void {
  const g = new Graphics();
  g.eventMode = "none";
  g.label = "unit-marks";
  node.addChild(g);
  const pieces = piecesOf(strengthGroups(strength, t), 5);
  // Drawn a little bigger while there is room.
  const k = pieces.length <= 4 ? 1.17 : 1;
  const r = size * 0.092 * k;
  const step = size * 0.25 * k;
  const y = cy + size * (features().tokenPlace === "bottom" ? 0.46 : 0.02);
  // The shine runs over the row piece by piece, a quarter of a second apart; each unit has its own moment (`turn`, 0..1).
  pieces.forEach((p, i) => drawPiece(node, g, p, cx + (i - (pieces.length - 1) / 2) * step, y, r, (turn + i * 0.025) % 1));
}

/**
 * Level (3.3): a badge in the tile's top corner (Feature levelLook, designer 2026-12-27): a gold-edged Seal, a Pebble
 * with the tile's own corners, or a Crest cut into the tile's corner. "Original", designer 2026-11-09: a small dark hexagon badge with the number in the tile's top corner (no notches).
 */
export function addLevel(node: Container, level: number | undefined, cx: number, cy: number, size: number, turn = 0): void {
  if (level === undefined) return;
  const look = features().levelLook;
  if (isLevelLight(look)) {
    const r = Math.max(LEVEL_AT.least, size * LEVEL_AT.r);
    // On a small tile the badge is bigger for its tile: its top stays where it is.
    const y = cy + size * (LEVEL_AT.y - LEVEL_AT.r) + r;
    const m = tokenMesh(look, cx, y, r, { at: turn, share: r / size });
    m.label = "unit-level";
    node.addChild(m);
    number(node, level, cx, y + r * (look === "crest" ? -0.02 : 0.03), r * (level > 9 ? 1.0 : 1.28), 0xfff6e0, Math.max(1.5, r * 0.16));
    return;
  }
  const g = new Graphics();
  g.eventMode = "none";
  g.label = "unit-level";
  node.addChild(g);
  // In the tile's top corner (designer 2026-11-09); bigger, and never under 9 px across on phones
  // (designer 2026-11-10: too small on big screens, almost invisible on phones).
  const r = Math.max(9, size * 0.16);
  const bx = cx;
  const by = cy - size * 0.9 + r * 1.15;
  g.poly(hexPts(bx, by, r * 1.18)).fill({ color: 0x000000, alpha: 0.45 });
  g.poly(hexPts(bx, by, r)).fill({ color: 0x15161a }).stroke({ width: Math.max(1.5, r * 0.16), color: 0xffd36b, alpha: 1 });
  number(node, level, bx, by + r * 0.04, r * (level > 9 ? 1.05 : 1.35), 0xfff1c2);
}

/**
 * One attack arrow on the tile's side at screen angle `ang` (radians, anticlockwise from the right; Feature arrowLook,
 * designer 2027-01-02: "upgrade the looks"). It lies across the tile's edge, its tip in the gap to the next sector,
 * clear of the Strength row. `turn`: the unit's own moment for the shine, as for its other marks.
 */
export function addArrow(node: Container, ang: number, cx: number, cy: number, size: number, turn = 0): void {
  const look = features().arrowLook;
  const at = (d: number, off = 0): [number, number] => [cx + (Math.cos(ang) * d - Math.sin(ang) * off) * size, cy - (Math.sin(ang) * d + Math.cos(ang) * off) * size];
  if (isArrowLight(look)) {
    const [x, y] = at(ARROW_AT.d);
    const rot = Math.PI / 2 - ang;
    const m = tokenMesh(look, x, y, size * ARROW_AT.r, { at: turn, turn: rot });
    m.rotation = rot;
    m.label = "unit-arrow";
    node.addChild(m);
    return;
  }
  const g = new Graphics();
  g.poly([...at(0.82), ...at(0.6, 0.08), ...at(0.6, -0.08)]).fill({ color: 0x1d1d1f });
  g.eventMode = "none";
  g.label = "unit-arrow";
  node.addChild(g);
}
