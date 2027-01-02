/**
 * The Features page on the Command Deck (designer 2026-11-22, option A; screen only, no rule): a
 * card per Feature (features.ts `FEATURE_ROWS`) with a small moving preview of each choice, the one
 * in use pressed. Opened by the sparkles button in the briefing's top bar, beside Statistics. The
 * game's Menu keeps a short list (FeaturesMenu.tsx). Later each Feature is hidden until the player
 * earns its achievement (`unlock` on the row: the card shows a lock and the achievement's name); for
 * now every Feature is open. The previews are small sketches of each look, or the look itself where its own shader can paint it (`LivePreview`).
 */

import { titleFont } from "../fonts.js";
import { MarkShape } from "../SectorMarks.js";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Lock, Play } from "lucide-react";
import { FEATURE_ROWS, features, hexOutline, onFeatures, setFeatures, tiltOf, type Corner, type Features, type FontPick, type Tilt } from "../features.js";
import { paintDark } from "../darkArt.js";
import { PLATE_HALF, platePicture } from "../plates.js";
import { textStack, titleStack } from "../fonts.js";
import FONT_LICENSES from "../../../art/fonts/LICENSES.txt?raw";
import { PageShell } from "./PageShell.js";
import { warmBattle } from "../battle/stage.js";
import { DemoField } from "../battle/DemoField.js";
import { DEMOS } from "../battle/demos.js";
import type { GameData } from "../../data/index.js";
import { useCut } from "./BoothStage.js";
import { ALERT_REACH, isAlertLight, paintAlert } from "../alertLights.js";
import { AURA_REACH, BARRIER_LIGHT, SECTOR_LIGHT, VEIL, barrierCalm, isAura, paintAura } from "../auras.js";
import { buttonGl } from "../endButtonGl.js";
import { isStill } from "../motion.js";
import type { DarkLook, EndButton } from "../features.js";
import { playSelect } from "./soundHooks.js";
import { fillsTile, unitArtUrl } from "../unitArt.js";
import { ARROW_AT, LEVEL_AT, familyPiece, isArrowLight, isFamily, isLevelLight, isTokenLight, paintToken, TOKEN_REACH } from "../tokenLights.js";
import { tokenArtUrl, type TokenKind } from "../tokenArt.js";
import type { UnitArt } from "../features.js";

const S = 100; // preview box
const C = 50;
const R = 34;

function hexPath(cx: number, cy: number, r: number, corners: Corner): string {
  const p = hexOutline(cx, cy, r, corners);
  let d = "";
  for (let i = 0; i < p.length; i += 2) d += `${i ? "L" : "M"}${p[i]!.toFixed(1)},${p[i + 1]!.toFixed(1)}`;
  return d + "Z";
}

/** Which moving pattern sketches each ready-to-tap look. */
type Kind = // (the looks of auras.ts are painted by their own shader, LivePreview; these stand in without a graphics card)
  "breath" | "rise" | "orbit" | "beat" | "inward" | "glow" | "core" | "arcs" | "brackets" | "outward" | "chase" | "pond" | "lattice" | "vortex" | "aurora" | "nebula";
const READY_KIND: Record<string, Kind> = {
  heartbeat: "beat", arcs: "arcs", inner: "glow", converge: "inward", drift: "rise", core: "core",
  brackets: "brackets",
  pond: "pond", lattice: "lattice", vortex: "vortex", aurora: "aurora", nebula: "nebula",
  thrusters: "rise", plasma: "arcs", cells: "chase", charge: "beat", phase: "outward", mist: "rise", cutter: "orbit",
  well: "inward", circuit: "lattice", pools: "glow", landing: "chase", shutters: "beat", coil: "orbit", stardust: "rise", liquid: "orbit", lift: "outward", caustics: "nebula", iris: "core",
};
/** The six corners of the preview hexagon (pointy top), radius r. */
const corners6 = (r: number) => [...Array(6).keys()].map((i) => ({ x: C + r * Math.cos((Math.PI / 3) * i - Math.PI / 2), y: C + r * Math.sin((Math.PI / 3) * i - Math.PI / 2) }));

function Dots({ kind, hex }: { kind: string; hex: string }) {
  const n = 7;
  const dots = [...Array(n).keys()];
  if (kind === "rise")
    return (
      <g>
        {dots.map((i) => (
          <circle key={i} className="fp-rise" cx={C - R * 0.8 + (i * R * 1.6) / (n - 1)} cy={C + R * 0.5} r={1.8} style={{ animationDelay: `${(i * 0.37) % 1.6}s` }} />
        ))}
      </g>
    );
  if (kind === "orbit")
    return (
      <g className="fp-spin" style={{ transformOrigin: `${C}px ${C}px` }}>
        {[0, 2, 4].map((i) => (
          <circle key={i} cx={C + Math.cos(i * 1.4) * (R + 3)} cy={C + Math.sin(i * 1.4) * (R + 3)} r={2} />
        ))}
      </g>
    );
  if (kind === "inward")
    return (
      <g>
        {[0, 1, 2].map((i) => (
          <path key={i} d={hex} className="fp-inward" style={{ animationDelay: `${i * 0.6}s`, transformOrigin: `${C}px ${C}px` }} />
        ))}
      </g>
    );
  if (kind === "arcs") return <path d={hex} className="fp-arcs" />;
  if (kind === "brackets")
    return (
      <g className="fp-ready fp-breath">
        {corners6(R + 3).map((p, i) => {
          const q = corners6(R + 3);
          const a = q[(i + 5) % 6]!;
          const b = q[(i + 1) % 6]!;
          const m = (o: { x: number; y: number }) => `${p.x + (o.x - p.x) * 0.22},${p.y + (o.y - p.y) * 0.22}`;
          return <polyline key={i} points={`${m(a)} ${p.x},${p.y} ${m(b)}`} fill="none" strokeWidth={2} />;
        })}
      </g>
    );
  if (kind === "outward" || kind === "pond")
    return (
      <g>
        {[0, 1].map((i) => (
          <path key={i} d={hex} className={kind === "pond" ? "fp-pond" : "fp-outward"} style={{ animationDelay: `${i * 1.1}s`, transformOrigin: `${C}px ${C}px` }} />
        ))}
      </g>
    );
  if (kind === "chase")
    return (
      <g>
        {corners6(R).map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={3} className="fp-chase" style={{ animationDelay: `${(i * 0.26).toFixed(2)}s` }} />
        ))}
      </g>
    );
  if (kind === "lattice")
    return (
      <g>
        {[-2, -1, 0, 1, 2].flatMap((iy) =>
          [-2, -1, 0, 1, 2].map((ix) => {
            const x = C + (ix + (iy % 2 ? 0.5 : 0)) * 10;
            const y = C + iy * 8.7;
            if (Math.abs(x - C) * 0.866 + Math.abs(y - C) * 0.5 > R * 0.76) return null;
            return <circle key={`${ix},${iy}`} cx={x} cy={y} r={1.5} className="fp-twinkle" style={{ animationDelay: `${((ix + 2) * 0.22).toFixed(2)}s` }} />;
          }),
        )}
      </g>
    );
  if (kind === "vortex")
    return (
      <g className="fp-spin" style={{ transformOrigin: `${C}px ${C}px`, animationDuration: "5s" }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle key={i} cx={C + Math.cos(i * 1.05) * (R * (0.25 + 0.1 * i))} cy={C + Math.sin(i * 1.05) * (R * (0.25 + 0.1 * i))} r={2.2 - i * 0.2} className="fp-twinkle" style={{ animationDelay: `${i * 0.2}s` }} />
        ))}
      </g>
    );
  // Round 30: Warp, Nebula.
  if (kind === "nebula")
    return (
      <g>
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={C - 8 + i * 8} cy={C - 4 + (i % 2) * 8} r={10} className={i === 2 ? "fp-neb fp-neb-v" : "fp-neb"} style={{ animationDelay: `${i * 0.9}s` }} />
        ))}
        {[0, 1, 2, 3].map((i) => <circle key={`s${i}`} cx={C - 14 + i * 9} cy={C + 10 - (i % 2) * 18} r={1.2} className="fp-twinkle" style={{ animationDelay: `${i * 0.35}s` }} />)}
      </g>
    );
  if (kind === "aurora")
    return <path d={`M${C - R * 0.75},${C} q${R * 0.37},-12 ${R * 0.75},0 t${R * 0.75},0`} className="fp-aurora" />;
  return null;
}

/** Energy Gyro reward looks (round 28; round 29 set): a green Gyro tile with "4 Yellow" shown each way. */
function GyroPreview({ id, hex, corners }: { id: string; hex: string; corners: Corner }) {
  const tok = (x: number, y: number, r = 4.2) => <circle cx={x} cy={y} r={r} className="fp-energy" />;
  const bx = C + 18;
  const by = C - 12;
  // Four places curving round the left edges (as the Field: centred on the left side).
  const left = (inset: number, gap: number, n = 4) =>
    [...Array(n).keys()].map((i) => {
      const a = Math.PI + ((i - (n - 1) / 2) * gap) / (R - inset);
      const r = (R - inset) / Math.max(Math.abs(Math.cos(a - Math.PI)), 0.87);
      return { x: C + Math.cos(a) * r * 0.87, y: C + Math.sin(a) * r * 0.9 };
    });
  const hexAt = (x: number, y: number, r: number) => [...Array(6).keys()].map((k) => `${(x + r * Math.cos((Math.PI / 3) * k - Math.PI / 2)).toFixed(1)},${(y + r * Math.sin((Math.PI / 3) * k - Math.PI / 2)).toFixed(1)}`).join(" ");
  return (
    <g>
      <path d={hex} className="fp-tile fp-gyro" />
      <path d={hexPath(bx, by, 8, corners)} className="fp-badge fp-gyrobadge" />
      {id === "tokens" && left(6, 9.2).map((q, i) => <g key={i}>{tok(q.x, q.y)}</g>)}
      {id === "corner" && (
        <g>
          <text x={C - 23} y={C - 6} className="fp-gyrotext">
            4
          </text>
          {tok(C - 10, C - 10, 5)}
        </g>
      )}
      {id === "ring" &&
        [0, 1, 2, 3].map((i) => {
          const a0 = -Math.PI / 2 + (i / 4) * Math.PI * 2 + 0.2;
          const a1 = a0 + Math.PI / 2 - 0.4;
          const r = 11.5;
          return <path key={i} d={`M${bx + Math.cos(a0) * r},${by + Math.sin(a0) * r} A${r},${r} 0 0 1 ${bx + Math.cos(a1) * r},${by + Math.sin(a1) * r}`} className="fp-energyarc" />;
        })}
      {id === "orbit" &&
        [0, 1, 2, 3].map((i) => {
          const a = -Math.PI * 0.62 + (i - 1.5) * 0.62;
          return <g key={i}>{tok(bx + Math.cos(a) * 13, by + Math.sin(a) * 13, 3.2)}</g>;
        })}
      {id === "pips" &&
        [0, 1, 2, 3, 4, 5].map((i) => {
          const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
          return <circle key={i} cx={bx + Math.cos(a) * 12} cy={by + Math.sin(a) * 12} r={i < 4 ? 2.4 : 1.6} className={i < 4 ? "fp-energy" : "fp-pipoff"} />;
        })}
      {id === "honeycomb" &&
        [
          [0, 0],
          [6.6, 0],
          [3.3, -5.7],
          [3.3, 5.7],
        ].map(([dx, dy], i) => <polygon key={i} points={hexAt(C - 21 + dx!, C + 1 + dy!, 3.7)} className="fp-energyhex" />)}
      {id === "chain" && (
        <g>
          <polyline points={left(7, 9.2).map((q) => `${q.x},${q.y}`).join(" ")} className="fp-chainlink" />
          {left(7, 9.2).map((q, i) => (
            <polygon key={i} points={hexAt(q.x, q.y, 3.8)} className="fp-energyhex" />
          ))}
        </g>
      )}
      {id === "string" && (
        <g>
          <polyline points={left(5, 8, 6).map((q) => `${q.x},${q.y}`).join(" ")} className="fp-chainlink" />
          {left(5, 8, 6)
            .slice(1, -1)
            .map((q, i) => (
              <circle key={i} cx={q.x} cy={q.y} r={2.6} className="fp-energy fp-bead" />
            ))}
        </g>
      )}
    </g>
  );
}

/** End the Overload button looks (round 29): a sketch of each shape, its colours and its effects. */
function EndButtonPreview({ id }: { id: string }) {
  const c = 50;
  const shape = (cls: string) => {
    if (id === "reactor") return <polygon points={[...Array(6).keys()].map((k) => `${c + 22 * Math.cos((Math.PI / 3) * k - Math.PI / 2)},${c + 22 * Math.sin((Math.PI / 3) * k - Math.PI / 2)}`).join(" ")} className={cls} />;
    if (id === "hazard") return <polygon points={`${c},${c - 25} ${c + 25},${c} ${c},${c + 25} ${c - 25},${c}`} className={cls} />;
    if (id === "forge") return <rect x={c - 20} y={c - 20} width={40} height={40} rx={10} className={cls} />;
    if (id === "gate") return <circle cx={c} cy={c} r={20} className={cls} />;
    return <circle cx={c} cy={c} r={id === "singularity" ? 12 : 21} className={cls} />;
  };
  const dots = (n: number, r: number, cls: string, delay = 0.13) =>
    [...Array(n).keys()].map((i) => {
      const a = (i / n) * Math.PI * 2;
      return <circle key={i} cx={c + Math.cos(a) * r} cy={c + Math.sin(a) * r} r={1.7} className={cls} style={{ animationDelay: `${(i * delay).toFixed(2)}s` }} />;
    });
  return (
    <g className={`fp-eob fp-eob-${id}`}>
      <rect x={4} y={4} width={92} height={92} rx={6} className="fp-field" />
      {id === "singularity" && (
        <g className="fp-spin" style={{ transformOrigin: `${c}px ${c}px`, animationDuration: "2.6s" }}>
          <ellipse cx={c} cy={c} rx={30} ry={9} className="fp-disc" />
          {dots(10, 22, "fp-twinkle")}
        </g>
      )}
      {shape("fp-eob-body")}
      {id === "sun" && <circle cx={c} cy={c} r={30} className="fp-eob-corona" />}
      {id === "reactor" && (
        <g>
          <g className="fp-spin" style={{ transformOrigin: `${c}px ${c}px`, animationDuration: "2s" }}>
            <ellipse cx={c} cy={c} rx={13} ry={5} className="fp-eob-ring" />
          </g>
          <g className="fp-spin" style={{ transformOrigin: `${c}px ${c}px`, animationDuration: "3s", animationDirection: "reverse" }}>
            <ellipse cx={c} cy={c} rx={5} ry={13} className="fp-eob-ring" />
          </g>
          <circle cx={c} cy={c} r={4.5} className="fp-eob-core" />
        </g>
      )}
      {id === "orb" && (
        <g>
          <polyline points={`${c},${c} ${c + 7},${c - 6} ${c + 12},${c - 3} ${c + 17},${c - 10}`} className="fp-chain" />
          <polyline points={`${c},${c} ${c - 8},${c + 4} ${c - 11},${c + 12}`} className="fp-chain" />
          <circle cx={c} cy={c} r={4} className="fp-eob-core" />
        </g>
      )}
      {id === "hazard" &&
        [0, 1, 2].map((k) => <polyline key={k} points={`${c - 9},${c + 8} ${c},${c + 2} ${c + 9},${c + 8}`} className="fp-chevron" style={{ animationDelay: `${k * 0.45}s` }} />)}
      {id === "hazard" && (
        <g className="fp-spin" style={{ transformOrigin: `${c}px ${c}px`, animationDuration: "2.8s" }}>
          <path d={`M${c},${c} L${c + 40},${c - 10} A41,41 0 0 1 ${c + 40},${c + 10} Z`} className="fp-sweep" />
        </g>
      )}
      {id === "forge" && [0, 1, 2, 3, 4].map((i) => <circle key={i} className="fp-rise" cx={c - 14 + i * 7} cy={c - 18} r={1.6} style={{ animationDelay: `${((i * 0.37) % 1.6).toFixed(2)}s` }} />)}
      {id === "gate" && (
        <g>
          <g className="fp-spin" style={{ transformOrigin: `${c}px ${c}px`, animationDuration: "1.6s", animationDirection: "reverse" }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <circle key={i} cx={c + Math.cos(i * 1.26) * (4 + i * 2.6)} cy={c + Math.sin(i * 1.26) * (4 + i * 2.6)} r={1.6} />
            ))}
          </g>
          {dots(9, 20, "fp-chase", 0.17)}
        </g>
      )}
      {id === "sun" && <circle cx={c} cy={c} r={10} className="fp-eob-core" />}
    </g>
  );
}

/**
 * End the Overload on a small Field (designer 2027-01-02: the button and its damage animation are one choice): the
 * button chosen is pressed and its damage follows, by the game's own code, as on a Soundbooth card.
 */
function EndStage({ data, look, turn }: { data: GameData; look: EndButton; turn: number }) {
  const box = useRef<HTMLDivElement>(null);
  useCut(box);
  return (
    <div className="sb-field mt-3 rounded-lg" ref={box} data-scope data-end-stage={look}>
      <DemoField className="sb-demo" data={data} company={data.companies.companies[0]!.id} d={DEMOS.find((d) => d.button === look)!} turn={turn} />
    </div>
  );
}

/** A plate drawn as on the Field (plates.ts), with only the part this row chooses. */
function PlatePreview({ k, id, corners }: { k: "plateTexture" | "plateBorder" | "plateHeight"; id: string; corners: Corner }) {
  const [pic, setPic] = useState<string>();
  useEffect(() => {
    const f = { plateTexture: "flat", plateBorder: "none", plateHeight: "flat", corners, [k]: id } as Parameters<typeof platePicture>[4];
    setPic(platePicture(0x9d6ae0, "unit", 6, 240, f)?.toDataURL());
  }, [k, id, corners]);
  const half = 38 * PLATE_HALF;
  return pic ? <image href={pic} x={C - half} y={C - 3 - half} width={2 * half} height={2 * half} /> : <path d={hexPath(C, C - 3, 34, corners)} fill="#9d6ae0" />;
}

/** One Dark sector with the faint picture drawn as on the Field (darkArt.ts). */
function DarkPreview({ id, corners }: { id: string; corners: Corner }) {
  const [pic, setPic] = useState<string>();
  useEffect(() => setPic(id === "plain" ? undefined : paintDark(id as Exclude<DarkLook, "plain">, 2, 2, [[1, 1]], 150).toDataURL()), [id]);
  const hex = hexPath(C, C, 42 * 0.9, corners);
  return (
    <g>
      <path d={hex} fill="#4a6280" />
      {pic && <image href={pic} x={C - 42} y={C - 42} width={84} height={84} style={{ clipPath: `path("${hex}")` }} />}
    </g>
  );
}

/** Seven sectors leaning back at the row's angle, in perspective. */
function TiltPreview({ id, corners }: { id: string; corners: Corner }) {
  const a = tiltOf(id as Tilt);
  const lay = (x: number, y: number) => {
    const s = 190 / (190 - y * Math.sin(a) * 1.6);
    return [C + x * s, C + y * Math.cos(a) * s] as const;
  };
  const r = 15;
  const w = r * Math.sqrt(3);
  const cells = [[-w / 2, -r * 1.5], [w / 2, -r * 1.5], [-w, 0], [0, 0], [w, 0], [-w / 2, r * 1.5], [w / 2, r * 1.5]] as const;
  return (
    <g>
      {cells.map(([x, y], i) => {
        const p = hexOutline(x, y, r * 0.9, corners);
        let d = "";
        for (let j = 0; j < p.length; j += 2) d += `${j ? "L" : "M"}${lay(p[j]!, p[j + 1]!).map((v) => v.toFixed(1)).join()}`;
        return <path key={i} d={`${d}Z`} className="fp-tile" />;
      })}
    </g>
  );
}

/** Unit info on PC: a unit, its card, and what opens it (right mouse button, a moment's rest, Shift). */
function TurnPreview({ id, corners }: { id: string; corners: Corner }) {
  const disc = (x: number, y: number, r: number) => (
    <g key={x}>
      <circle cx={x} cy={y} r={r} fill="#0c1524" stroke="#5ad1ff" strokeWidth={1.5} />
      <path d={`M${x - r * 0.45},${y + r * 0.3} A${r * 0.52},${r * 0.52} 0 1 1 ${x + r * 0.45},${y + r * 0.3}`} fill="none" stroke="#e9f8ff" strokeWidth={r * 0.2} strokeLinecap="round" />
    </g>
  );
  if (id === "unit")
    return (
      <g>
        <path d={hexPath(C, C, 34, corners)} className="fp-tile" />
        {[C - 15, C + 15].map((x) => disc(x, C, 8))}
      </g>
    );
  return (
    <g>
      <path d={hexPath(C, C - 16, 26, corners)} className="fp-tile" style={{ stroke: "#5ad1ff", strokeWidth: 2 }} />
      <rect x={C - 32} y={C + 18} width={64} height={24} rx={12} fill="#14233c" stroke="#5ad1ff" strokeWidth={1} />
      {[C - 20, C + 20].map((x) => disc(x, C + 30, 9))}
      {id === "touch" && <circle cx={C} cy={C - 16} r={6} className="fp-key" />}
    </g>
  );
}

/** Three plates over a sector, numbered in the order you pick them; the newest one on its way in. */
function StackOrderPreview({ id, corners }: { id: string; corners: Corner }) {
  const top = id === "top";
  // From the bottom up.
  return (
    <g>
      <path d={hexPath(C, C + 20, 30, corners)} className="fp-tile" />
      {[0, 1, 2].map((i) => {
        const pick = top ? 3 - i : i + 1;
        return (
          <g key={i} transform={`translate(0 ${4 - i * 15})`}>
            <g className={pick === 3 ? (top ? "fp-slide" : "fp-drop") : undefined}>
              <path d={hexPath(C, C + 4, 24, corners)} className="fp-tile" style={{ stroke: "#5ad1ff", strokeWidth: 1.5 }} />
              <text x={C} y={C + 23} textAnchor="middle" fontSize={10} fontWeight={700} fill="#e9f8ff">{pick}</text>
            </g>
          </g>
        );
      })}
    </g>
  );
}

function ChoicePreview({ id, corners }: { id: string; corners: Corner }) {
  const spots = [{ x: 27, y: 34, mark: { kind: "damage", amount: "2" }, words: "2 damage" }, { x: 73, y: 34, mark: { kind: "put" }, words: "Put here" }, { x: 50, y: 74, mark: { kind: "move" }, words: "Move" }] as const;
  return (
    <g>
      {spots.map((s) => (
        <g key={s.words}>
          <path d={hexPath(s.x, s.y, 24, corners)} className="fp-tile" />
          {id === "symbols" ? (
            <g transform={`translate(${s.x} ${s.y}) scale(0.48)`}><MarkShape mark={s.mark} /></g>
          ) : (
            <g>
              <rect x={s.x - 20} y={s.y - 6} width={40} height={12} rx={3.5} fill="#14233c" stroke="#ffc34d" strokeWidth={0.8} />
              <text x={s.x} y={s.y + 2.8} textAnchor="middle" fill="#eaf3ff" fontSize={7.5} fontWeight={700}>{s.words}</text>
            </g>
          )}
        </g>
      ))}
    </g>
  );
}

function InfoPreview({ id, corners }: { id: string; corners: Corner }) {
  return (
    <g>
      <path d={hexPath(30, 34, 20, corners)} className="fp-tile" />
      <g className="fp-infocard">
        <rect x={54} y={16} width={38} height={32} rx={4} />
        {[24, 31, 38].map((y, i) => (
          <line key={y} x1={59} x2={i === 2 ? 78 : 87} y1={y} y2={y} />
        ))}
      </g>
      {id === "right" && (
        <g>
          <rect x={20} y={60} width={22} height={32} rx={11} className="fp-key" />
          <path d="M31,60 A11,11 0 0 1 42,71 L42,74 L31,74 Z" className="fp-keylit" />
        </g>
      )}
      {id === "slow" && (
        <g>
          <circle cx={31} cy={76} r={14} className="fp-key" />
          <line x1={31} y1={76} x2={31} y2={66} className="fp-hand fp-spin" style={{ transformOrigin: "31px 76px" }} />
        </g>
      )}
      {id === "shift" && (
        <g>
          <rect x={10} y={64} width={42} height={24} rx={5} className="fp-key fp-keyon" />
          <text x={31} y={80} textAnchor="middle" className="fp-keytext">
            Shift
          </text>
        </g>
      )}
    </g>
  );
}

/** Unit art (test batch): M_03 (or M_04 where it has none) on its orange tile in the chosen style; None = today's tile with its glyph badge. */
function ArtPreview({ id, corners }: { id: string; corners: Corner }) {
  const url = unitArtUrl(id as UnitArt, "M_03") ?? unitArtUrl(id as UnitArt, "M_04");
  return (
    <g>
      <path d={hexPath(C, C, R + 8, corners)} className="fp-tile fp-art-tile" />
      {url && fillsTile(id as UnitArt) ? (
        <>
          <clipPath id={`fp-art-${id}`}><path d={hexPath(C, C, R + 8, corners)} /></clipPath>
          <image href={url} x={C - R - 14} y={C - R - 14} width={2 * R + 28} height={2 * R + 28} clipPath={`url(#fp-art-${id})`} />
        </>
      ) : url ? <image href={url} x={C - 30} y={C - 26} width={60} height={60} /> : <text x={C - 14} y={C + 4} className="fp-name">M_04</text>}
      <path d={hexPath(C + 22, C - 24, 8, corners)} className="fp-badge" />
    </g>
  );
}

const GROUND_THUMBS = import.meta.glob("../../../art/ground/thumb-*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;
/** The ground round a sector (ground.ts): a piece of the Field, a little brighter than in play. */
function GroundPreview({ id, corners }: { id: string; corners: Corner }) {
  const url = GROUND_THUMBS[`../../../art/ground/thumb-${id}.webp`];
  return (
    <g>
      <rect x={2} y={8} width={96} height={84} rx={6} fill="#000" />
      {url && <image href={url} x={2} y={8} width={96} height={84} preserveAspectRatio="xMidYMid slice" style={{ clipPath: "inset(0 round 6px)" }} />}
      <path d={hexPath(C, C + 12, R * 0.62, corners)} className="fp-tile fp-art-tile" />
    </g>
  );
}

/** P_07 in Painted (2027-01-02): A (Painted's own picture) or B. */
function P07Preview({ id, corners }: { id: string; corners: Corner }) {
  const url = P07_PICTURES[id];
  return (
    <g>
      <path d={hexPath(C, C, R + 8, corners)} className="fp-tile fp-art-tile" />
      {url ? <image href={url} x={C - 30} y={C - 26} width={60} height={60} /> : <text x={C - 14} y={C + 4} className="fp-name">P_07</text>}
    </g>
  );
}
const P07_PICTURES: Record<string, string | undefined> = {
  a: (import.meta.glob("../../../art/units/painted/P_07.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>)["../../../art/units/painted/P_07.webp"],
  b: (import.meta.glob("../../../art/p07/B.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>)["../../../art/p07/B.webp"],
};

const TOKEN_KIND: Partial<Record<keyof Features, TokenKind | "alert">> = { shieldLook: "shield", boostLook: "boost", damageLook: "damage", alertLook: "alert" };

/** A token sketched, where its shader cannot be drawn: amber diamond, one in a blue shell, a dark broken one; the Alert's warning triangle. */
function TokenSketch({ kind, x, y, r }: { kind: TokenKind | "alert"; x: number; y: number; r: number }) {
  const gem = `${x},${y - r * 1.1} ${x + r * 0.74},${y} ${x},${y + r * 1.1} ${x - r * 0.74},${y}`;
  if (kind === "boost") return <polygon points={gem} fill="#f2a630" stroke="#15161a" strokeWidth={r * 0.2} />;
  if (kind === "shield") return <g><polygon points={gem} fill="none" stroke="#15161a" strokeWidth={r * 0.7} /><polygon points={gem} fill="#ffc04a" stroke="#4db4ff" strokeWidth={r * 0.36} /></g>;
  if (kind === "damage") return <g><polygon points={gem} fill="#2a2628" stroke="#8c2a1e" strokeWidth={r * 0.18} /><polyline points={`${x - r * 0.7},${y + r * 0.35} ${x - r * 0.15},${y} ${x + r * 0.1},${y + r * 0.15} ${x + r * 0.7},${y - r * 0.35}`} fill="none" stroke="#ff5a2a" strokeWidth={r * 0.16} /></g>;
  return <g><polygon points={`${x},${y - r * 1.1} ${x + r * 1.05},${y + r * 0.8} ${x - r * 1.05},${y + r * 0.8}`} fill="#15161a" /><polygon points={`${x},${y - r * 0.8} ${x + r * 0.78},${y + r * 0.6} ${x - r * 0.78},${y + r * 0.6}`} fill="#ffd21f" /><rect x={x - r * 0.08} y={y - r * 0.4} width={r * 0.16} height={r * 0.6} fill="#15161a" /></g>;
}

/** A token look: the picture big on a tile, or a sketch. */
function TokenPreview({ kind, id, corners }: { kind: TokenKind | "alert"; id: string; corners: Corner }) {
  const url = kind === "alert" ? undefined : tokenArtUrl(kind, id as Parameters<typeof tokenArtUrl>[1]);
  const tile = kind === "damage" || kind === "alert" ? "fp-tile fp-sentinel-tile" : "fp-tile fp-art-tile";
  return (
    <g>
      <path d={hexPath(C, C, R + 8, corners)} className={tile} />
      {url ? <image href={url} x={C - 30} y={C - 30} width={60} height={60} /> : <TokenSketch kind={kind} x={C} y={kind === "alert" ? C + 40 : C} r={kind === "alert" ? 11 : 20} />}
    </g>
  );
}

/** A family: Strength, a boosted one and a broken one side by side. */
function SetPreview({ corners }: { corners: Corner }) {
  return (
    <g>
      <path d={hexPath(C, C, R + 8, corners)} className="fp-tile fp-art-tile" />
      {(["boost", "shield", "damage"] as const).map((kind, i) => <TokenSketch key={kind} kind={kind} x={C + (i - 1) * 22} y={C} r={11} />)}
    </g>
  );
}

/** Token place: the M_04 painting with three Strength pieces and a boosted one, in a row at the bottom or across the middle. */
function PlacePreview({ id, corners }: { id: string; corners: Corner }) {
  const url = unitArtUrl("painted", "M_04");
  const y = id === "bottom" ? C + 26 : C;
  return (
    <g>
      <path d={hexPath(C, C, R + 8, corners)} className="fp-tile fp-art-tile" />
      {url && <image href={url} x={C - 30} y={C - 26} width={60} height={60} />}
      {[0, 1, 2, 3].map((i) => <TokenSketch key={i} kind={i < 3 ? "boost" : "shield"} x={C + (i - 1.5) * 15} y={y} r={6} />)}
    </g>
  );
}

/** A few words in the choice's own two fonts. */
function FontPreview({ id }: { id: FontPick }) {
  return (
    <svg className="fp-svg fp-font" viewBox="0 0 100 100" aria-hidden="true">
      <text x="50" y="34" style={{ fontFamily: titleStack(id), fontSize: 27, fontWeight: 700 }}>A5 02Y</text>
      <text x="50" y="58" style={{ fontFamily: titleStack(id), fontSize: 16, fontWeight: 700 }}>Overload</text>
      <text x="50" y="80" style={{ fontFamily: textStack(id), fontSize: 14.5 }}>Deal 2 damage</text>
    </svg>
  );
}

function Preview({ k, id, corners }: { k: keyof Features; id: string; corners: Corner }) {
  const [live] = useState(() => liveOf(k, id));
  if (live) return <LivePreview {...live} />;
  return <Sketch k={k} id={id} corners={corners} />;
}

function Sketch({ k, id, corners }: { k: keyof Features; id: string; corners: Corner }) {
  const hex = hexPath(C, C, R, k === "corners" ? (id as Corner) : corners);
  const tile = <path d={hex} className="fp-tile" />;
  let body = tile;
  if (k === "corners") body = <path d={hexPath(C, C, R + 10, id as Corner)} className="fp-tile fp-edge" />;
  else if (k === "plateTexture" || k === "plateBorder" || k === "plateHeight") body = <PlatePreview k={k} id={id} corners={corners} />;
  else if (k === "darkLook") body = <DarkPreview id={id} corners={corners} />;
  else if (k === "tilt") body = <TiltPreview id={id} corners={corners} />;
  else if (k === "gyroEnergy") body = <GyroPreview id={id} hex={hex} corners={corners} />;
  else if (k === "barrier")
    body = (
      <g>
        {tile}
        <circle cx={C} cy={C} r={R + 4} className="fp-arcs" style={{ fill: "rgb(89 200 255 / 0.12)", stroke: "#59c8ff" }} />
      </g>
    );
  else if (k === "endButton") body = <EndButtonPreview id={id} />;
  else if (k === "unitInfo") body = <InfoPreview id={id} corners={corners} />;
  else if (k === "turnUnit") body = <TurnPreview id={id} corners={corners} />;
  else if (k === "choiceLook") body = <ChoicePreview id={id} corners={corners} />;
  else if (k === "stackOrder") body = <StackOrderPreview id={id} corners={corners} />;
  else if (k === "unitArt") body = <ArtPreview id={id} corners={corners} />;
  else if (k === "fonts") return <FontPreview id={id as FontPick} />;
  else if (k === "ground") body = <GroundPreview id={id} corners={corners} />;
  else if (k === "p07") body = <P07Preview id={id} corners={corners} />;
  else if (TOKEN_KIND[k]) body = <TokenPreview kind={TOKEN_KIND[k]!} id={id} corners={corners} />;
  else if (k === "arrowLook")
    body = (
      <g>
        <path d={hexPath(C, C, R + 8, corners)} className="fp-tile fp-art-tile" />
        {[1, -1].map((s) => (
          <path key={s} d={id === "original" ? `M${C + s * 38},${C}L${C + s * 28},${C - 4}L${C + s * 28},${C + 4}Z` : `M${C + s * 42},${C}L${C + s * 30},${C - 6}L${C + s * 33},${C}L${C + s * 30},${C + 6}Z`} fill="#15161a" stroke={id === "original" ? "none" : "#eef1f7"} strokeWidth={1.5} />
        ))}
      </g>
    );
  else if (k === "levelLook")
    body = (
      <g>
        <path d={hexPath(C, C, R + 8, corners)} className="fp-tile fp-art-tile" />
        <path d={hexPath(C, C - 26, 12, id === "original" ? "original" : corners)} fill="#15161a" stroke="#ffd36b" strokeWidth={2} />
        <text x={C - 4} y={C - 21} fill="#fff1c2" fontSize={14} fontWeight={900}>3</text>
      </g>
    );
  else if (k === "tokenSet") body = <SetPreview corners={corners} />;
  else if (k === "tokenPlace") body = <PlacePreview id={id} corners={corners} />;
  else if (k === "depth") {
    const n = id === "original" ? 0 : 4;
    const gap = id === "stack" ? 4 : 2.6;
    body = (
      <g>
        {[...Array(n).keys()].reverse().map((i) => (
          <path key={i} d={hexPath(C, C + gap * (i + 1), R, corners)} className={id === "stackHint" ? "fp-layer fp-faint" : id === "glass" ? "fp-layer fp-glass" : "fp-layer"} />
        ))}
        {tile}
        {[0, 1, 2, 3, 4].map((i) => (
          <line key={i} x1={C - R * 0.75 + i * 6} y1={C + R * 0.62 + i * 1.2} x2={C - R * 0.75 + i * 6} y2={C + R * 0.62 + i * 1.2 - 4} className="fp-notch" />
        ))}
      </g>
    );
  } else if (k === "readyUnit" || k === "readySector") {
    const kind = READY_KIND[id] ?? "breath";
    body = (
      <g>
        <path d={hex} className={`fp-tile ${k === "readySector" ? "fp-dark" : ""}`} />
        {(kind === "glow" || kind === "core") && <path d={kind === "core" ? hexPath(C, C, R * 0.45, corners) : hex} className="fp-glow" />}
        <path d={hex} className={kind === "breath" || kind === "glow" ? "fp-ready fp-breath" : kind === "beat" ? "fp-ready fp-beat" : "fp-ready fp-still"} />
        <Dots kind={kind} hex={hex} />
      </g>
    );
  } else if (k === "names") {
    body = (
      <g>
        {tile}
        {id === "shown" && (
          <text x={C - 15} y={C + 16} className="fp-name">
            S_12
          </text>
        )}
        <path d={hexPath(C + 18, C - 18, 8, corners)} className="fp-badge" />
      </g>
    );
  } else if (k === "overload") {
    body = (
      <g>
        <rect x={8} y={14} width={84} height={72} rx={6} className="fp-field" />
        {/* Round 30: the plasma wave is Inflow's second part only; every other look has its own (overloadPartner.ts). */}
        <rect x={8} y={14} width={84} height={72} rx={6} className={id === "inflow" ? "fp-plasma" : `fp-partner fp-partner-${id}`} />
        {id === "pulsar" ? (
          <g>
            {[[8, 30], [8, 66], [50, 14], [92, 40], [92, 74], [50, 86]].map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r={2.6} className="fp-chase" style={{ animationDelay: `${(i * 0.28).toFixed(2)}s` }} />
                <circle cx={x} cy={y} r={6} className="fp-pulsering" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${(i * 0.28).toFixed(2)}s` }} />
              </g>
            ))}
          </g>
        ) : id === "swarm" ? (
          <g className="fp-spin fp-slow" style={{ transformOrigin: "50px 50px" }}>
            {[...Array(14).keys()].map((i) => (
              <circle key={i} cx={50 + Math.cos(i * 0.18) * 38} cy={50 + Math.sin(i * 0.18) * 32} r={1.6} className="fp-twinkle" style={{ animationDelay: `${(i * 0.1).toFixed(2)}s` }} />
            ))}
          </g>
        ) : id === "original" ? (
          <rect x={8} y={14} width={84} height={72} rx={6} className="fp-beam" />
        ) : id === "loops" ? (
          [20, 58].map((x, i) => <path key={i} d={`M${x},86 Q${x + 11},${60 - i * 6} ${x + 22},86`} className="fp-loop" style={{ animationDelay: `${i * 0.8}s` }} />)
        ) : id === "tempest" ? (
          <g>
            {[18, 50, 82].map((x, i) => <circle key={i} cx={x} cy={14} r={6} className="fp-cloud" style={{ animationDelay: `${i * 0.4}s` }} />)}
            <polyline points="18,14 26,20 32,12 40,19 50,14" className="fp-chain" />
          </g>
        ) : id === "torrent" ? (
          <rect x={8} y={14} width={84} height={72} rx={6} className="fp-torrent" />
        ) : id === "breath" ? (
          <rect x={8} y={14} width={84} height={72} rx={6} className="fp-breathwall" style={{ transformOrigin: "50px 50px" }} />
        ) : id === "embers" ? (
          [...Array(10).keys()].map((i) => <circle key={i} className="fp-rise" cx={i < 5 ? 12 + i * 2 : 88 - (i - 5) * 2} cy={84} r={1.6} style={{ animationDelay: `${((i * 0.33) % 1.6).toFixed(2)}s` }} />)
        ) : id === "rift" ? (
          <g>
            <path d="M30,86 Q40,80 50,86 Q40,90 30,86 Z" className="fp-rift" />
            <path d="M92,30 Q86,40 92,50 Q96,40 92,30 Z" className="fp-rift" style={{ animationDelay: "1.1s" }} />
          </g>
        ) : (
          [0, 1, 2, 3, 4, 5].map((i) => <circle key={i} className="fp-inflow" cx={8 + (i % 3) * 42} cy={i > 2 ? 86 : 14} r={2} style={{ animationDelay: `${i * 0.3}s` }} />)
        )}
      </g>
    );
  } else if (k === "next") {
    body = (
      <g>
        {tile}
        {id === "corner" && <path d={hexPath(C - 20, C + 14, 8, corners)} className="fp-badge fp-next" />}
        {id === "ghost" && <path d={hexPath(C, C, 20, corners)} className="fp-ghost" />}
        {id === "behind" && (
          <g>
            <path d={hexPath(C + 13, C - 12, 8, corners)} className="fp-badge fp-next" />
            <path d={hexPath(C + 19, C - 18, 8, corners)} className="fp-badge" />
          </g>
        )}
        {id === "chip" && (
          <g>
            <rect x={C - 15} y={C + 14} width={30} height={10} rx={5} className="fp-chip" />
            <text x={C - 11} y={C + 22} className="fp-chiptext">
              next
            </text>
          </g>
        )}
      </g>
    );
  }
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="fp-svg" aria-hidden="true">
      {body}
    </svg>
  );
}

/** The new looks and the End the Overload buttons as they really are: painted by their own shaders (2026-12-26). */
type Live = { cv: HTMLCanvasElement; paint: (t: number, side: number) => { pic: HTMLCanvasElement; share: number } | undefined; tile?: string };
const lives = new Set<Live>();
let liveRaf = 0;
let liveAt = 0;
function liveTick(ms: number): void {
  liveRaf = lives.size && !isStill() ? requestAnimationFrame(liveTick) : 0;
  if (ms - liveAt < 45) return;
  liveAt = ms;
  for (const x of lives) paintLive(x, ms / 1000);
}
function paintLive(x: Live, t: number): void {
  const r = x.cv.getBoundingClientRect();
  if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return;
  const side = Math.round(r.width * Math.min(2, window.devicePixelRatio || 1));
  if (x.cv.width !== side) x.cv.width = x.cv.height = side;
  const g = x.cv.getContext("2d")!;
  g.clearRect(0, 0, side, side);
  if (x.tile) {
    g.fillStyle = x.tile;
    const o = hexOutline(side / 2, side / 2, (side / 2 / AURA_REACH) * 0.9);
    g.beginPath();
    for (let i = 0; i < o.length; i += 2) g.lineTo(o[i]!, o[i + 1]!);
    g.fill();
  }
  const p = x.paint(t, side);
  if (p) g.drawImage(p.pic, (side * (1 - p.share)) / 2, (side * (1 - p.share)) / 2, side * p.share, side * p.share);
}
function LivePreview({ paint, tile }: { paint: Live["paint"]; tile?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const x: Live = { cv: ref.current!, paint, ...(tile ? { tile } : {}) };
    lives.add(x);
    paintLive(x, 4);
    liveRaf ||= isStill() ? 0 : requestAnimationFrame(liveTick);
    return () => void lives.delete(x);
    // One look for as long as the tile is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={ref} className="fp-live" aria-hidden="true" />;
}
/** How a choice is painted, where its own shader can do it here. */
function liveOf(k: keyof Features, id: string): { paint: Live["paint"]; tile?: string } | undefined {
  if (k === "endButton") {
    const gl = buttonGl();
    return gl && { paint: (t) => (gl.lost ? undefined : (gl.draw({ look: id as EndButton, d: 60, t, fade: 1, go: 0, walls: { left: 0, top: 0, right: 1, bottom: 1 } }), { pic: gl.canvas, share: 1.45 })) };
  }
  if (k === "alertLook") {
    if (!isAlertLight(id) || !paintAlert(id, 64, 4)) return undefined;
    return { tile: "#d9575c", paint: (t, side) => { const pic = paintAlert(id, side, t); return pic && { pic, share: ALERT_REACH / AURA_REACH }; } };
  }
  if (k === "levelLook") {
    if (!isLevelLight(id) || !paintToken(id, 64, 4)) return undefined;
    // The badge at the top of its tile, a little bigger than on the Field, with a number.
    const cv = document.createElement("canvas");
    return {
      tile: "#5b6f94",
      paint: (t, side) => {
        const r = side * 0.105;
        const y = side / 2 - (side / 2 / AURA_REACH) * 0.9 * 1.0 + r * 0.98;
        const box = Math.round(r * 2 * TOKEN_REACH);
        const pic = paintToken(id, box, t, { share: LEVEL_AT.r * 1.15 });
        const g = cv.getContext("2d");
        if (!pic || !g) return undefined;
        cv.width = cv.height = side;
        g.drawImage(pic, side / 2 - box / 2, y - box / 2);
        g.font = `900 ${Math.round(r * 1.28)}px ${titleFont()}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#fff6e0";
        g.fillText("3", side / 2, y + r * 0.08);
        return { pic: cv, share: 1 };
      },
    };
  }
  if (k === "arrowLook") {
    if (!isArrowLight(id) || !paintToken(id, 64, 4)) return undefined;
    // Left and right on the tile's edge, as on the Field but bigger.
    const cv = document.createElement("canvas");
    return {
      tile: "#5b6f94",
      paint: (t, side) => {
        const g = cv.getContext("2d");
        if (!g) return undefined;
        cv.width = cv.height = side;
        const size = side / 2 / AURA_REACH;
        const box = Math.round(size * ARROW_AT.r * 1.5 * 2 * TOKEN_REACH);
        for (const turn of [Math.PI / 2, -Math.PI / 2]) {
          const pic = paintToken(id, box, t, { turn });
          if (!pic) return undefined;
          g.save();
          g.translate(side / 2, side / 2);
          g.rotate(turn);
          g.drawImage(pic, -box / 2, -size * (ARROW_AT.d - 0.03) - box / 2);
          g.restore();
        }
        return { pic: cv, share: 1 };
      },
    };
  }
  if (k === "tokenSet") {
    const row = (["boost", "shield", "damage"] as const).map((kind) => (isFamily(id) ? familyPiece(id, kind) : features()[`${kind}Look`]));
    if (!paintToken("diamond-boost", 64, 4)) return undefined;
    // Strength, a boosted one and a broken one (Mixed: what the three rows below say; a picture is left to its own row).
    const cv = document.createElement("canvas");
    return {
      tile: "#5b6f94",
      paint: (t, side) => {
        const g = cv.getContext("2d");
        if (!g) return undefined;
        cv.width = cv.height = side;
        const box = Math.round(side * 0.27);
        row.forEach((look, i) => {
          const pic = paintToken(isTokenLight(look) || isFamily(id) ? (look as Parameters<typeof paintToken>[0]) : "shard", box, t, { at: i * 0.025 });
          if (pic) g.drawImage(pic, side / 2 - box / 2 + (i - 1) * box * 0.76, side / 2 - box / 2);
        });
        return { pic: cv, share: 1 };
      },
    };
  }
  if (k === "boostLook" || k === "shieldLook" || k === "damageLook") {
    if (!isTokenLight(id) || !paintToken(id, 64, 4)) return undefined;
    // Big enough to see what moves; on the Field they are small.
    return { tile: k === "damageLook" ? "#d9575c" : "#5b6f94", paint: (t, side) => { const pic = paintToken(id, Math.round(side * 0.5), t); return pic && { pic, share: 0.5 }; } };
  }
  const look = k === "barrier" ? (id !== "original" ? "barrier" : undefined) : k === "readyUnit" || k === "readySector" ? id : undefined;
  if (!look || !isAura(look) || !paintAura(look, 64, 4)) return undefined;
  const [colour, veil, tile] = k === "barrier" ? [BARRIER_LIGHT, VEIL.barrier, "#d9575c"] : k === "readySector" ? [SECTOR_LIGHT, VEIL.sector, "#4a6385"] : [0xffb84a, VEIL.ready, "#5b6472"];
  return {
    tile,
    paint: (t, side) => {
      const pic = paintAura(look, side, t, { colour, veil, calm: id === "light" ? barrierCalm(t % 9) : 0 });
      return pic && { pic, share: 1 };
    },
  };
}

export function FeaturesPage({ data, onBack }: { data: GameData; onBack: () => void }) {
  useEffect(warmBattle, []);
  const [t, setT] = useState(features());
  /** How often End the Overload was played on its small Field; 0: not shown yet. */
  const [plays, setPlays] = useState(0);
  useEffect(() => onFeatures(() => setT(features())), []);
  return (
    <PageShell id="features" title="Features" sub="Looks of the game · choose one of each" onBack={onBack}>
      <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-2">
        {FEATURE_ROWS.map((r) => {
          const locked = !!r.unlock;
          const now = r.list.find((x) => x.id === t[r.key]);
          return (
            <section key={r.key} className={`bf-panel !p-4 ${locked ? "opacity-60" : ""}`} data-feature-card={r.key} data-locked={locked || undefined}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="bf-label !text-[14px]">{r.title}</h2>
                {locked ? (
                  <span className="flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.1em] text-amber-200">
                    <Lock size={14} /> {r.unlock}
                  </span>
                ) : (
                  <span className="text-[12px] font-bold uppercase tracking-[0.1em] text-sky-200">{now?.label}</span>
                )}
              </div>
              <p className="mt-1 text-[14px] text-sky-50/90">{r.about}</p>
              <div className="fp-grid mt-3" role="group" aria-label={r.title}>
                {r.list.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    disabled={locked}
                    aria-pressed={t[r.key] === x.id}
                    data-feature-pick={`${r.key}:${x.id}`}
                    title={x.note}
                    className="fp-choice"
                    style={{ "--fp": t[r.key] === x.id ? "1" : "0" } as CSSProperties}
                    onClick={() => {
                      playSelect();
                      setFeatures({ [r.key]: x.id } as Partial<Features>);
                      // Choosing a button plays it with its damage (2027-01-02; round 30 played its end over the tile).
                      if (r.key === "endButton") setPlays((n) => n + 1);
                    }}
                  >
                    <Preview k={r.key} id={x.id} corners={t.corners} />
                    <span className="fp-label">{x.label}</span>
                  </button>
                ))}
              </div>
              {now && !locked && <p className="mt-2 text-[13px] text-sky-100/80">{now.note}</p>}
              {r.key === "fonts" && (
                <details className="mt-2 text-[13px] text-sky-100/80" data-font-licenses>
                  <summary className="cursor-pointer">Font licenses</summary>
                  <div className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words">{FONT_LICENSES}</div>
                </details>
              )}
              {r.key === "endButton" && !locked && (
                <>
                  {plays > 0 && <EndStage data={data} look={t.endButton} turn={plays} />}
                  <button type="button" className="sb-btn sb-again mt-2" data-action="end-play" onClick={() => setPlays((n) => n + 1)}>
                    <Play size={15} /> {plays ? "Play again" : "Play it"}
                  </button>
                </>
              )}
            </section>
          );
        })}
      </div>
    </PageShell>
  );
}
