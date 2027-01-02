/**
 * Animated symbols in place of the buttons on units and sectors (Feature `choiceLook` "symbols", the default;
 * designer 2027-01-02: "those kinds of classic buttons don't look right ... the whole sector registers the
 * choice ... we should show players animations"). Each place that can be chosen shows what will happen there:
 * a target closing in with the amount, the unit settling, chevrons from the unit that moves. Nothing here takes
 * the press: the unit or sector under it does (so its card, a long tap and a drag work as everywhere). Under the
 * mouse or a finger the symbol locks on and the others step back. The one line of words is at the foot.
 * Only `transform` and `opacity` move (prompts.css, `.mk-*`); reduced motion shows each symbol still.
 * Units: the tile is 100 high, its middle is 0,0.
 */

import type { CSSProperties, ReactNode } from "react";
import { features } from "./features.js";
import { glyphBadgeUrl } from "./glyphs.js";
import type { Mark } from "./markOf.js";
import { briefingArt, unitArtUrl } from "./unitArt.js";

const hex = (r: number, x = 0, y = 0) =>
  `M${[0, 1, 2, 3, 4, 5].map((i) => `${(x + r * Math.sin((i * Math.PI) / 3)).toFixed(1)},${(y - r * Math.cos((i * Math.PI) / 3)).toFixed(1)}`).join("L")}Z`;
const arc = (r: number, from: number, to: number) => {
  const p = (d: number) => `${(r * Math.cos((d * Math.PI) / 180)).toFixed(1)},${(r * Math.sin((d * Math.PI) / 180)).toFixed(1)}`;
  return `M${p(from)}A${r},${r} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}`;
};

/** A line of light with a dark line under it, so it reads on any picture. */
function Line({ d, w = 3.4, fill }: { d: string; w?: number; fill?: boolean }) {
  return (
    <>
      <path d={d} className="mk-under" strokeWidth={w + 4} />
      <path d={d} className={fill ? "mk-line mk-fill" : "mk-line"} strokeWidth={w} />
    </>
  );
}
const A = ({ c, children, style }: { c: string; children: ReactNode; style?: CSSProperties }) => <g className={`mk-a ${c}`} style={style}>{children}</g>;
const UP = "M-13,6L0,-6L13,6";

function Target({ children }: { children?: ReactNode }) {
  return (
    <>
      <A c="mk-close">
        <Line d={[20, 110, 200, 290].map((a) => arc(29, a, a + 50)).join("")} />
      </A>
      <A c="mk-ticks"><Line d="M0,-31V-24M0,31V24M-37,0H-24M37,0H24" /></A>
      {children}
    </>
  );
}

function body(m: Mark, turn: number | undefined, count: number): ReactNode {
  switch (m.kind) {
    case "damage": {
      const n = count ? String(count) : m.amount;
      return <Target>{n ? <text className="mk-num" y={1}>{n}</text> : <circle r={4} className="mk-dot" />}</Target>;
    }
    case "destroy": return <Target><Line d="M-9,-9L9,9M9,-9L-9,9" w={4.5} /></Target>;
    case "fuse":
      return (
        <>
          <Line d={arc(25, -60, 240)} />
          <A c="mk-hand"><Line d="M0,0V-17" /></A>
          <circle r={4} className="mk-dot" />
          <A c="mk-beat"><Line d="M-6,-35H6" /></A>
        </>
      );
    case "boost": return <>{[0, 1, 2].map((i) => <A key={i} c="mk-rise" style={{ "--i": i } as CSSProperties}><g transform={`translate(0 ${16 - i * 14})`}><Line d={UP} w={4.5} /></g></A>)}</>;
    case "bio": return <A c="mk-beat"><Line d="M0,-26L21,-17V2C21,15 11,23 0,28C-11,23 -21,15 -21,2V-17Z" fill /><Line d="M0,-10V12M-11,1H11" /></A>;
    case "repair": return <><A c="mk-spin"><Line d={[0, 120, 240].map((a) => arc(27, a, a + 80)).join("")} /></A><A c="mk-beat"><Line d="M0,-12V12M-12,0H12" w={6} /></A></>;
    case "ready": return <A c="mk-beat"><Line d="M5,-27L-15,5H-1L-5,27L15,-6H1Z" fill /></A>;
    case "resolve": return <A c="mk-beat"><Line d="M0,-25L26,20H-26Z" fill /><Line d="M0,-9V5M0,12.5V13" w={5} /></A>;
    case "remove": return <><A c="mk-off"><Line d={hex(28)} /></A><Line d="M-9,-9L9,9M9,-9L-9,9" w={4.5} /></>;
    case "put": {
      const style = features().unitArt === "none" ? briefingArt() : features().unitArt;
      const url = m.unitId ? (unitArtUrl(style, m.unitId) ?? unitArtUrl("painted", m.unitId) ?? glyphBadgeUrl(m.unitId)) : undefined;
      return (
        <>
          <A c="mk-land"><Line d={hex(30)} w={2.6} /></A>
          <A c="mk-settle">{url ? <image href={url} x={-31} y={-31} width={62} height={62} /> : <><path d={hex(21)} className="mk-tile" /><Line d={hex(21)} /></>}</A>
        </>
      );
    }
    case "take": return <><Line d={hex(21, 0, 9)} w={2.4} /><A c="mk-leave"><path d={hex(21, 0, 4)} className="mk-tile" /><Line d={hex(21, 0, 4)} /><g transform="translate(0 4)"><Line d={UP} /></g></A></>;
    case "bottom": return <><A c="mk-sink"><path d={hex(20, 0, -8)} className="mk-tile" /><Line d={hex(20, 0, -8)} /><g transform="translate(0 -7) scale(1 -1)"><Line d={UP} /></g></A><Line d="M-23,21L0,33L23,21" /></>;
    case "lift": return <>{[0, 90, 180, 270].map((a) => <g key={a} transform={`rotate(${a})`}><A c="mk-out"><g transform="translate(0 -24)"><Line d="M-9,5L0,-4L9,5" w={4} /></g></A></g>)}</>;
    case "move": {
      // Chevrons come in over the edge the unit will cross; where it starts is not known: from above.
      const chevrons = [0, 1, 2].map((i) => <A key={i} c="mk-flow" style={{ "--i": i } as CSSProperties}><g transform={`translate(0 ${33 - i * 17})`}><Line d={UP} w={4.5} /></g></A>);
      return <g transform={`rotate(${turn ?? 180})`}>{chevrons}</g>;
    }
    case "jump": return <><Line d={hex(13, 0, 20)} w={2.4} /><A c="mk-hop"><Line d="M-10,-12L0,-1L10,-12M0,-3V-28" w={4.5} /></A></>;
    case "teleport": return <>{[0, 1].map((i) => <A key={i} c="mk-ring" style={{ "--i": i } as CSSProperties}><Line d={hex(28)} /></A>)}<circle r={5} className="mk-dot" /></>;
    case "swap": return <A c="mk-half"><Line d={arc(24, 200, 330) + arc(24, 20, 150)} w={4} /><Line d="M24,-24V-11H11M-24,24V11H-11" w={4} /></A>;
    case "reveal":
      return (
        <>
          <A c="mk-back"><path d={hex(24)} className="mk-tile" /><Line d={hex(24)} /></A>
          <A c="mk-front"><path d={hex(24)} className="mk-tile mk-lit" /><Line d={hex(24)} /><Line d="M-14,0C-8,-10 8,-10 14,0C8,10 -8,10 -14,0Z" w={2.6} /><circle r={3.6} className="mk-dot" /></A>
        </>
      );
    case "look": return <><Line d="M-29,0C-16,-20 16,-20 29,0C16,20 -16,20 -29,0Z" /><A c="mk-eye"><circle r={9.5} className="mk-iris" /><circle r={4} className="mk-dot" /></A></>;
    default: return <><A c="mk-close"><Line d={`M-24,-18V-28H-13M24,-18V-28H13M-24,18V28H-13M24,18V28H13`} /></A><circle r={4.5} className="mk-dot" /></>;
  }
}

interface ArtProps {
  mark: Mark;
  turn?: number | undefined;
  count?: number;
  selected?: boolean | undefined;
  onUnit?: boolean;
}

/** One symbol as a part of a drawing (its middle at 0,0); `turn`: degrees clockwise from straight up that a moving unit travels. */
export function MarkShape({ mark, turn, count = 0, selected, onUnit }: ArtProps) {
  return (
    <g className={`mk mk-${mark.kind} ${selected ? "mk-selected" : ""}`}>
      {/* On a unit: smaller and a little higher, clear of its Level, its glyph and its row of Strength. */}
      <g transform={onUnit ? "translate(0 -5) scale(0.74)" : undefined}>
        {selected ? <><Line d={hex(29)} fill /><Line d="M-12,1L-3,10L13,-9" w={6} /></> : body(mark, turn, count)}
      </g>
    </g>
  );
}

/** One symbol, as big as its place. */
export function MarkArt(p: ArtProps) {
  return (
    <svg className="mk-art" viewBox="-50 -50 100 100" aria-hidden>
      <MarkShape {...p} />
    </svg>
  );
}
