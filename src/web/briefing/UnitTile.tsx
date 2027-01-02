/**
 * A unit as its tile, drawn as on the Field: a pointy-top hexagon in the unit type's colour, the
 * designer's glyph, the Level badge at the top corner and the printed arrows on its sides. With `art`
 * (designer 2026-12-27: Unit roster, unit card) the unit's illustration fills the tile and the glyph is a
 * badge in the upper right corner, as on the Field; a unit with no picture yet keeps its glyph in the middle.
 */

import type { UnitDef } from "../../data/units.js";
import { hexOutline } from "../features.js";
import { BADGE_ASPECT, glyphBadgeUrl, TYPE_COLOUR } from "../glyphs.js";
import { artTileColour, briefingArt, unitArtBox, unitArtUrl } from "../unitArt.js";

/** Screen angle of each side (1 left, then clockwise), as on the Field. */
const SIDE_ANGLE: Record<number, number> = { 1: Math.PI, 2: (2 * Math.PI) / 3, 3: Math.PI / 3, 4: 0, 5: -Math.PI / 3, 6: (-2 * Math.PI) / 3 };
const R = 50;
/** The Field's hexagon size for this tile (the plate's radius is 0.9 of it). */
const SIZE = R / 0.9;
const HEX = [0, 1, 2, 3, 4, 5].map((i) => `${(Math.sin((i * Math.PI) / 3) * R).toFixed(2)},${(-Math.cos((i * Math.PI) / 3) * R).toFixed(2)}`).join(" ");

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
export const typeHex = (type: string) => hex(TYPE_COLOUR[type] ?? 0xcccccc);

/** The Level badge: rounded corners, as on the Field (designer 2026-12-27). */
const BADGE = hexOutline(0, 0, 13.6, "pebble").join(" ");

export function UnitTile({ unit, level, size = 88, count, dim, art }: { unit: UnitDef; level?: number | undefined; size?: number; count?: number | undefined; dim?: boolean; art?: boolean }) {
  const url = glyphBadgeUrl(unit.id);
  const style = briefingArt();
  const picture = art ? unitArtUrl(style, unit.id) : undefined;
  const col = picture ? hex(artTileColour(unit.type, style, TYPE_COLOUR[unit.type] ?? 0xcccccc)) : typeHex(unit.type);
  const box = unitArtBox(SIZE, style, unit.id);
  // The glyph badge in the corner where the Field has it; on a small tile bigger, on a dark rim, so it can be read.
  const badge = size < 120 ? { x: 37, y: -25, h: 36 } : { x: 35, y: -21, h: 28 };
  const gid = `ut-${unit.type}`;
  return (
    <svg width={size} height={size * 1.12} viewBox="-56 -60 112 124" className={`bf-tile ${dim ? "opacity-40" : ""}`} role="img" aria-label={`${unit.type} ${unit.id}`} data-art={picture ? style : undefined}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        {picture && box.clip && (
          <clipPath id="ut-plate">
            <polygon points={HEX} />
          </clipPath>
        )}
      </defs>
      <polygon points={HEX} fill="rgb(0 0 0 / 0.35)" transform="translate(3 6)" />
      <polygon points={HEX} fill={col} stroke="#0b1020" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points={HEX} fill={`url(#${gid})`} />
      {picture ? (
        <image href={picture} x={box.dx - box.side / 2} y={box.dy - box.side / 2} width={box.side} height={box.side} clipPath={box.clip ? "url(#ut-plate)" : undefined} />
      ) : url ? (
        <image href={url} x={-27} y={-29} width={54} height={62} />
      ) : null}
      {picture && url ? (
        <g data-badge="glyph" transform={`translate(${badge.x} ${badge.y})`}>
          <polygon points={HEX} transform={`scale(${(badge.h / 2 + 2) / R})`} fill="#0b1020" fillOpacity="0.85" />
          <image href={url} x={(-badge.h * BADGE_ASPECT) / 2} y={-badge.h / 2} width={badge.h * BADGE_ASPECT} height={badge.h} />
        </g>
      ) : null}
      {unit.arrows.map((s) => {
        const a = SIDE_ANGLE[s]!;
        const p = (r: number, off: number) => `${(Math.cos(a) * r - Math.sin(a) * off).toFixed(1)},${(-Math.sin(a) * r - Math.cos(a) * off).toFixed(1)}`;
        // As on the Field (Feature arrowLook's Blade, designer 2027-01-02): dark metal in a steel edge, the tip red-hot.
        const head = `${p(50, 0)} ${p(36.5, 6.8)} ${p(39.5, 0)} ${p(36.5, -6.8)}`;
        return (
          <g key={s} data-arrow={s} strokeLinejoin="round">
            <polygon points={head} fill="#0b1020" stroke="#0b1020" strokeWidth="4.5" />
            <polygon points={head} fill="#1b1e28" stroke="#eef1f7" strokeWidth="1.8" />
            <polygon points={`${p(48, 0)} ${p(42.5, 2.6)} ${p(42.5, -2.6)}`} fill="#ff4a22" />
          </g>
        );
      })}
      {level !== undefined && (
        <g transform="translate(0 -45)">
          <polygon points={BADGE} fill="#14161c" stroke="#f5c451" strokeWidth="1.6" />
          <text y="5" textAnchor="middle" fontSize={level > 9 ? 12 : 14} fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
            {level}
          </text>
        </g>
      )}
      {count !== undefined && count > 1 && (
        <g transform="translate(34 44)">
          <rect x="-15" y="-10" width="30" height="20" rx="10" fill="#0b1020" stroke="#fff" strokeWidth="1.2" />
          <text y="5" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">
            ×{count}
          </text>
        </g>
      )}
    </svg>
  );
}
