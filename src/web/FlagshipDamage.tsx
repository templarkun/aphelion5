/**
 * Damage to your Flagship (5.2), assigned on the screen (designer 2026-11-09): no question card.
 * The bar at the foot of the Field says how much damage comes, with a socket per point (press a
 * filled one to take it back); beside each Bay that can take it, a bubble points at that Bay. Each press on
 * a Bay's bubble puts 1 damage there; the last one answers (Undo takes it back).
 */

import { useLayoutEffect, useState } from "react";
import { AskBubble, Sockets } from "./FieldAsk.js";

interface Spot {
  n: number;
  x: number;
  y: number;
  side: "right" | "above";
}

export function FlagshipDamage(p: {
  total: number;
  from: string;
  buckets: { id: string; max: number }[];
  split: Record<string, number>;
  onAdd: (bucket: string) => void;
  /** Take one back from a Bay. */
  onSub: (bucket: string) => void;
  /** Removing damage (5.2 repair, designer 2026-11-09): the same bubbles in green, "+1". */
  repair?: boolean;
}) {
  const [spots, setSpots] = useState<Spot[]>([]);
  useLayoutEffect(() => {
    const place = () => {
      const next: Spot[] = [];
      // Bays side by side in a row (phones, layout C): every bubble sits above its Bay.
      const tops = [...document.querySelectorAll<HTMLElement>("[data-bay]")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => Math.round(r.top));
      const inRow = tops.length > 1 && new Set(tops).size < tops.length;
      for (const b of p.buckets) {
        const n = Number(b.id.slice(3));
        const el = [...document.querySelectorAll<HTMLElement>(`[data-bay="${n}"]`)].find((e) => e.getBoundingClientRect().width > 0);
        const r = el?.getBoundingClientRect();
        if (!r) continue;
        // Bays down the left (wide screens): the bubble sits to their right. In a row (phones): above.
        const side = !inRow && r.right < window.innerWidth / 3 ? "right" : "above";
        next.push(side === "right" ? { n, x: r.right + 10, y: r.top + r.height / 2, side } : { n, x: r.left + r.width / 2, y: r.top - 10, side });
      }
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    place();
    const timer = window.setInterval(place, 250);
    window.addEventListener("scroll", place, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("scroll", place, true);
    };
  }, [p.buckets]);
  const placed = Object.values(p.split).reduce((a, b) => a + b, 0);
  return (
    <>
      <AskBubble
        className="damage-bubble"
        tone={p.repair ? "repair" : "alert"}
        icon={p.repair ? "repair" : "damage"}
        title={p.repair ? `Repair ${p.total} damage on your Flagship` : `Your Flagship takes ${p.total} damage`}
        text={p.repair ? "Tap a tag by a Bay to repair it." : "Tap a tag by a Bay to put it there."}
        from={p.from}
        status={
          <Sockets
            total={p.total}
            filled={p.buckets.flatMap((b) => Array.from({ length: p.split[b.id] ?? 0 }, () => ({ key: b.id, name: `Bay ${b.id.slice(3)}`, art: b.id.slice(3) })))}
            onBack={p.onSub}
          />
        }
      />
      {spots.map((s) => {
        const b = p.buckets.find((x) => x.id === `bay${s.n}`)!;
        const n = p.split[b.id] ?? 0;
        const full = n >= b.max || placed >= p.total;
        return (
          <button
            key={s.n}
            className={`bay-hit-bubble ${s.side} ${n > 0 ? "has" : ""} ${p.repair ? "repair" : ""}`}
            data-hit-bay={s.n}
            style={{ left: s.x, top: s.y }}
            disabled={full}
            onClick={() => p.onAdd(b.id)}
            aria-label={p.repair ? `Remove 1 damage from Bay ${s.n}` : `Put 1 damage on Bay ${s.n}`}
          >
            <span className="hit">{p.repair ? "+1" : "−1"}</span>
            <span className="small">Bay {s.n}</span>
            {n > 0 && <span className="taken">{n}</span>}
          </button>
        );
      })}
    </>
  );
}
