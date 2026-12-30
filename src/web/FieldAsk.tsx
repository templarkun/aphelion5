/**
 * Questions asked inside the Field (designer 2026-11-10; new look 2026-12-27): no question cards.
 *   - one slim bar of dark glass at the foot of the Field (`AskBubble`) says what is asked and holds
 *     the answers that are not things on the screen, as cards with an icon. It lies under the board,
 *     not over it; while you press elsewhere it turns almost transparent;
 *   - an answer that IS a thing on the screen (a Reserve colour, an Anomaly card, a Module, the
 *     Overhaul button) gets a tag that points at it (`PointBubbles`); pressing the tag answers.
 */

import { UnitText } from "./UnitGlyph.js";
import { HudIcon } from "./HudIcon.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

export type AskTone = "ask" | "alert" | "repair";

export function AskBubble(p: { tone?: AskTone; title: string; text?: string | undefined; from?: string | undefined; className?: string; icon?: string; status?: React.ReactNode; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) setPeek(true);
    };
    const up = () => setPeek(false);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);
  return (
    <div ref={ref} className={`hud ${p.className ?? "ask-bubble"} ${p.tone ?? "ask"} ${peek ? "peek" : ""}`} role="status" aria-live="polite" data-ask={p.title}>
      <div className="hud-head">
        <span className="hud-badge">
          <HudIcon text={p.icon ?? p.title} />
        </span>
        <div className="hud-words">
          <b>
            <UnitText text={p.title} />
          </b>
          {p.text && <span>{p.text}</span>}
          {p.from && (
            <small>
              <UnitText text={p.from} />
            </small>
          )}
        </div>
      </div>
      {p.status}
      {p.children}
    </div>
  );
}

export interface AskOption {
  id: string;
  label: string;
  /** A second, quiet line (what you have now). */
  sub?: React.ReactNode;
  /** Words the icon is found from (the label when not given), or a picture of its own. */
  icon?: string;
  art?: React.ReactNode;
  tone?: "primary" | "danger" | "on" | undefined;
}

/** The answers in the bar. `onPeek`: the pointer rests on one (what it would touch lights up), or on none. */
export function AskOptions(p: { options: AskOption[]; onPick: (id: string) => void; onPeek?: ((id: string | undefined) => void) | undefined }) {
  return (
    <div className={`ask-choices ${p.options.length > 4 ? "many" : p.options.length > 2 ? "row" : ""}`}>
      {p.options.map((o, i) => (
        <button
          key={o.id}
          className={`ask-btn ${o.tone ?? ""}`}
          data-option={o.id}
          style={{ animationDelay: `${i * 45}ms` }}
          onPointerEnter={() => p.onPeek?.(o.id)}
          onPointerDown={() => p.onPeek?.(o.id)}
          onPointerLeave={() => p.onPeek?.(undefined)}
          onFocus={() => p.onPeek?.(o.id)}
          onBlur={() => p.onPeek?.(undefined)}
          onClick={() => {
            p.onPeek?.(undefined);
            p.onPick(o.id);
          }}
        >
          {o.art ?? <HudIcon text={o.icon ?? o.label} />}
          <span className="ask-label">
            <span>
              <UnitText text={o.label} />
            </span>
            {o.sub && <small>{o.sub}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}

/** Sockets that fill as you choose (energy gained, damage placed); a filled one can be pressed to take it back. */
export function Sockets(p: { total: number; filled: { key: string; art: React.ReactNode; name: string }[]; onBack?: (key: string) => void }) {
  return (
    <div className="hud-sockets" aria-label={`${p.filled.length} of ${p.total} chosen`}>
      {Array.from({ length: p.total }, (_, i) => {
        const f = p.filled[i];
        return f ? (
          <button key={`${i}:${f.key}`} className="hud-socket full" title="Take it back" aria-label={`Take back ${f.name}`} onClick={() => p.onBack?.(f.key)}>
            {f.art}
          </button>
        ) : (
          <span key={i} className={`hud-socket ${i === p.filled.length ? "next" : ""}`} />
        );
      })}
    </div>
  );
}

export interface PointItem {
  key: string;
  /** The element pointed at. */
  selector: string;
  label: string;
  sub?: string | undefined;
  /** A picture before the label (an energy glyph). */
  art?: React.ReactNode;
  /** Hangs under the thing and points up at it. */
  below?: boolean;
  tone?: "alert" | "plain" | "repair" | "gold" | "yellow" | "red" | "blue";
  onPeek?: (on: boolean) => void;
  /** What the tag does, read out ("Gain 1 Yellow energy"). */
  name?: string;
  className?: string;
  count?: number | undefined;
  disabled?: boolean | undefined;
  onPress: () => void;
}

interface Spot {
  key: string;
  x: number;
  y: number;
  side: "right" | "left" | "above" | "inside" | "below";
}

const W = 128;

/** Bubbles that point at things outside the Field (a button, Modules); a press answers. */
export function PointBubbles(p: { items: PointItem[] }) {
  const [spots, setSpots] = useState<Spot[]>([]);
  const keys = p.items.map((i) => `${i.key}=${i.selector}`).join(",");
  useLayoutEffect(() => {
    // An Anomaly card: its whole strip, so its own row is not pushed sideways (that would shut its open card).
    const find = (i: PointItem | undefined) => {
      const el = i && document.querySelector(i.selector);
      return el?.closest(".anomaly-strip") ?? el;
    };
    const first = find(p.items[0]);
    const last = find(p.items.at(-1));
    last?.scrollIntoView({ block: "nearest" });
    first?.scrollIntoView({ block: "nearest" });
    const place = () => {
      const next: Spot[] = [];
      for (const it of p.items) {
        const el = [...document.querySelectorAll<HTMLElement>(it.selector)].find((e) => e.getBoundingClientRect().width > 0);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const box = el.closest(".panel")?.getBoundingClientRect();
        const y = r.top + r.height / 2;
        if (box && (y < box.top || y > box.bottom)) continue; // scrolled out of view
        const vw = window.innerWidth;
        if (it.below) {
          const row = el.closest(".anomaly-row")?.getBoundingClientRect();
          if (row && (r.left + r.width / 2 < row.left + 8 || r.left + r.width / 2 > row.right - 8)) continue; // scrolled away sideways
          // The page scrolled down (phones): the tags wait at the top edge, still in reach.
          next.push({ key: it.key, x: Math.max(36, r.left + r.width / 2), y: Math.max(10, r.bottom + 9), side: "below" });
          continue;
        }
        // Along the bottom of the Field (phones): above it.
        if (el.closest(".field-dock")) next.push({ key: it.key, x: r.left + r.width / 2, y: r.top - 10, side: "above" });
        else if (r.right < vw / 3) next.push({ key: it.key, x: r.right + 10, y, side: "right" });
        else if (r.left > (vw * 2) / 3 || r.width > vw / 4) {
          // On the right (the Modules panel): to the left of it; no room there (phones): inside its right end.
          if (r.left < W + 24) next.push({ key: it.key, x: r.right - W - 10, y, side: "inside" });
          else next.push({ key: it.key, x: r.left - W - 14, y, side: "left" });
        } else next.push({ key: it.key, x: r.left + r.width / 2, y: r.top - 10, side: "above" });
      }
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    place();
    const timer = window.setInterval(place, 250);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [keys]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {spots.map((s, i) => {
        const it = p.items.find((x) => x.key === s.key)!;
        return (
          <button
            key={s.key}
            className={`point-bubble ${s.side} ${it.tone ?? "plain"} ${it.count ? "has" : ""} ${it.className ?? ""}`}
            aria-label={it.name}
            title={it.name}
            data-point={s.key}
            style={{ left: s.x, top: s.y, width: s.side === "left" || s.side === "inside" ? W : undefined, animationDelay: `${i * 50}ms` }}
            disabled={it.disabled}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerEnter={() => it.onPeek?.(true)}
            onPointerLeave={() => it.onPeek?.(false)}
            onClick={(e) => {
              e.stopPropagation();
              it.onPeek?.(false);
              it.onPress();
            }}
          >
            <b>
              {it.art ?? <HudIcon text={it.label} />}
              <UnitText text={it.label} />
            </b>
            {it.sub && (
              <span className="small">
                <UnitText text={it.sub} />
              </span>
            )}
            {it.count ? <span className="taken">{it.count}</span> : null}
          </button>
        );
      })}
    </>
  );
}
