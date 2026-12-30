/**
 * A tactical wireframe of a Flagship, drawn from lines (shown until, or instead of, the ship in 3D: ship/ShipView.tsx):
 * hull, Bays as numbered nodes, a turning scanner and a sweep line. Each Company has its own hull;
 * a Company with no drawing here gets a plain hull with its Bays along the spine.
 */

import type { CompanyDef } from "../../data/company.js";

interface Hull {
  lines: string[];
  thin: string[];
  bridge: [number, number];
  bays: [number, number][];
}

const HULLS: Record<string, Hull> = {
  // The Capital Ship from above, as she is in the films (intro2/ship.ts): drives and their two outriggers at the
  // stern, the bridge tower, hangars on both sides amidships, a long bow (designer 2026-12-24: she is V1's ship).
  V1: {
    lines: [
      "M38 92 L76 92 L88 98 L170 97 L176 86 L262 86 L270 98 L300 99 L332 105 L356 112 L372 119 L372 121 L356 128 L332 135 L300 141 L270 142 L262 154 L176 154 L170 143 L88 142 L76 148 L38 148 Z",
      "M34 56 L58 52 L104 62 L104 68 L58 74 L34 74 Z",
      "M34 184 L58 188 L104 178 L104 172 L58 166 L34 166 Z",
      "M108 106 H150 L158 112 V128 L150 134 H108 Z",
    ],
    thin: ["M50 74 L62 92", "M50 166 L62 148", "M88 98 V142", "M176 86 V154", "M262 86 V154", "M300 99 V141", "M332 105 V135", "M44 100 H72 V114 H44 Z", "M44 126 H72 V140 H44 Z", "M196 108 H236 V132 H196 Z", "M372 117 H390", "M372 123 H390", "M186 86 V92 H206 V86", "M212 86 V92 H232 V86", "M186 154 V148 H206 V154", "M212 154 V148 H232 V154"],
    bridge: [132, 120],
    bays: [[284, 120], [216, 152], [132, 120]],
  },
  // A twin-hull ship: two long hulls, struts and a central pod, five Bays.
  V2: {
    lines: ["M48 72 L110 52 L300 56 L366 76 L300 94 L110 98 Z", "M48 168 L110 188 L300 184 L366 164 L300 146 L110 142 Z", "M150 98 V142", "M250 94 V146", "M176 120 L188 100 L212 100 L224 120 L212 140 L188 140 Z", "M48 64 H30 V84 H48", "M48 176 H30 V156 H48"],
    thin: ["M70 75 H350", "M70 165 H350", "M150 120 H176", "M224 120 H250", "M110 52 V98", "M110 142 V188", "M300 56 V94", "M300 146 V184"],
    bridge: [340, 76],
    bays: [[136, 75], [228, 75], [200, 120], [136, 165], [228, 165]],
  },
};

function plainHull(n: number): Hull {
  const bays: [number, number][] = Array.from({ length: n }, (_, i) => [100 + ((i + 0.5) * 200) / n, 120]);
  return { lines: ["M40 120 L100 84 L300 84 L360 120 L300 156 L100 156 Z"], thin: ["M70 120 H340"], bridge: [330, 120], bays };
}

export function VesselSchematic({ company, bay, onBay }: { company: CompanyDef; bay: number | undefined; onBay: (n: number | undefined) => void }) {
  const h = HULLS[company.id] ?? plainHull(company.bays.length);
  return (
    <svg viewBox="0 0 400 240" className="block h-auto w-full" role="img" aria-label={`Wireframe of ${company.name} with ${company.bays.length} Bays`}>
      <defs>
        <pattern id="bf-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect width="400" height="240" fill="url(#bf-grid)" />
      <g fill="none" stroke="rgb(var(--acc) / 0.35)" strokeWidth="0.6">
        <path d="M8 20V8h12M392 20V8h-12M8 220v12h12M392 220v12h-12" />
        <path d="M200 4v8M200 228v8M4 120h8M388 120h8" />
      </g>
      <g key={company.id} className="bf-draw" fill="none" stroke="rgb(var(--acc))" strokeLinejoin="round">
        {h.lines.map((d, i) => (
          <path key={i} d={d} strokeWidth="2" stroke="#fff" pathLength={1} style={{ "--d": i * 140 } as React.CSSProperties} fill="rgb(var(--acc) / 0.22)" />
        ))}
        {h.thin.map((d, i) => (
          <path key={`t${i}`} d={d} strokeWidth="0.8" opacity="0.8" pathLength={1} style={{ "--d": 500 + i * 80 } as React.CSSProperties} />
        ))}
      </g>
      <g transform={`translate(${h.bridge[0]} ${h.bridge[1]})`} fill="none" stroke="rgb(251 191 36)">
        <circle r="4" fill="rgb(251 191 36 / 0.5)" className="bf-pulse" />
        <circle r="11" strokeWidth="0.8" strokeDasharray="5 4" className="bf-spin" />
        <circle r="17" strokeWidth="0.5" strokeDasharray="18 6" className="bf-spin rev" opacity="0.7" />
      </g>
      <line x1="16" x2="384" y1="18" y2="18" stroke="rgb(var(--acc))" strokeWidth="0.8" className="bf-sweep" style={{ "--sweep": "204px" } as React.CSSProperties} />
      {company.bays.map((b, i) => {
        const [x, y] = h.bays[i] ?? [60 + i * 40, 120];
        const on = bay === b.number;
        return (
          <g key={b.id} transform={`translate(${x} ${y})`} className="cursor-pointer" onPointerEnter={() => onBay(b.number)} onPointerLeave={() => onBay(undefined)} onClick={() => onBay(b.number)}>
            <circle r="20" fill="transparent" />
            <polygon points="0,-13 11.3,-6.5 11.3,6.5 0,13 -11.3,6.5 -11.3,-6.5" style={{ fill: on ? "#fff" : "var(--bf-node)" }} stroke="#fff" strokeWidth={on ? 2 : 1.4} />
            {on && <circle r="18" fill="none" stroke="rgb(var(--acc))" strokeWidth="0.8" strokeDasharray="4 3" className="bf-spin" />}
            <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" style={{ fill: on ? "var(--bf-dark-ink)" : "#fff" }} fontFamily="system-ui, sans-serif">
              {b.number}
            </text>
          </g>
        );
      })}
      <text x="14" y="232" fontSize="8" fill="rgb(255 255 255 / 0.75)" fontFamily="system-ui, sans-serif" letterSpacing="1.2">
        {company.id} · TOP VIEW · {company.bays.length} BAYS
      </text>
    </svg>
  );
}
