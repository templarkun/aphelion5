/**
 * Tiles taken in the hand and put back on a sector one by one (designer 2026-11-16, first for
 * V1 Bay 3, then for every effect like it). Screen only: the rules and the questions are unchanged.
 *
 * V1_BAY3 ("look at its top 3 tiles and put them back in any order, then reveal that sector"): the
 * three tiles rise out of the sector (the Field shows what is left there: the fourth tile, or a
 * Cleared sector), and stand in a row as units. Hover (mouse) or a long press (touch, 0.5 s) shows
 * a unit's card text. A tap puts that unit back on top of the sector (it flies there); the next tap
 * puts the next one on top of it, and so on; the last one is tapped too, and is revealed. Only then
 * is the engine's one question ("put them back in which order, top first?") answered, with the
 * order the player built. Until the last one is tapped (designer 2027-01-02) "Return the last unit",
 * or a tap on the sector, brings the unit put back last into the hand again, one after another: the
 * engine has no answer yet, and the top bar's Undo cannot go past the look. The units in the hand show
 * their illustration, with the glyph as a badge, as on the Field.
 *
 * Gravity Well (Module 71: "face down on top of one Dark or Cleared sector, in any order"): the same
 * row of the tiles taken, with the same Return. The engine asks "which tile goes next (from the bottom
 * up)?" once per tile; since 2027-01-02 it gets all those answers together, after the last tap.
 *
 * Two ways to pick (Feature `stackOrder`, designer 2027-01-02, to compare): bottom first (as with the
 * cardboard tiles: each goes on top of the one before), or top first (the first pick hovers over the
 * sector, each later one slides in under it, then the stack lands). `answersFor` turns the picks into the
 * engine's answers, so the same stacks are possible either way.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { GameData } from "../data/index.js";
import type { Question } from "../engine/questions.js";
import type { GameState } from "../engine/state.js";
import { UnitTile } from "./briefing/UnitTile.js";
import type { StackOrder } from "./features.js";
import { isStill, speedFactor } from "./motion.js";

export interface StackAsk {
  /** look: tiles only looked at (V2 Bay 3 ...): shown, then put back as they were. */
  kind: "bay3" | "gravity" | "look";
  /** The sector the tiles go back onto. */
  sector: string;
  /** The tiles in the hand, in the order shown (Bay 3: as they lay, top first). */
  tiles: string[];
  title: string;
  help: string;
}

/** The questions answered on the picker (V1_BAY3's order, Gravity Well's next tile). */
export function stackAskOf(q: Question | undefined, state: GameState, order: StackOrder = "bottom"): StackAsk | undefined {
  const how = (sector: string, what: string, down: string) =>
    order === "top"
      ? `Tap the ${what} you want on top first; each next one goes under it${down} on (${sector}).`
      : `Tap the ${what}s one by one: each goes${down} on top of the one before, on (${sector}).`;
  if (!q || q.kind !== "option") return undefined;
  if (/^V1_BAY3: put them back in which order/.test(q.prompt)) {
    const some = q.options[0]?.id.split(">") ?? [];
    const sector = Object.keys(state.field).find((k) => state.field[k]!.includes(some[0] ?? ""));
    if (!sector) return undefined;
    const st = state.field[sector]!;
    return {
      kind: "bay3",
      sector,
      tiles: st.slice(-some.length).reverse(),
      title: "Bay 3: put them back",
      help: `${how(sector, "unit", "")} The ${order === "top" ? "first" : "last"} one ${st.slice(-some.length).every((t) => !state.tiles[t]!.faceUp) ? "is revealed" : "ends up on top"}.`,
    };
  }
  const g = /^Gravity Well: which tile goes next \(from the bottom up\) on \(([^)]+)\)\?/.exec(q.prompt);
  if (g) {
    return {
      kind: "gravity",
      sector: g[1]!,
      tiles: q.options.map((o) => o.id),
      title: "Gravity Well: put them on the sector",
      help: how(g[1]!, "tile", ", face down,"),
    };
  }
  return undefined;
}

/** The engine's answers for the tiles in the order they were picked: V1_BAY3's one answer (top first),
 * Gravity Well's one answer per tile from the bottom up (the engine places the last one by itself). */
export function answersFor(kind: StackAsk["kind"], picks: string[], order: StackOrder): string[] {
  const topDown = order === "top" ? [...picks] : [...picks].reverse();
  return kind === "bay3" ? [topDown.join(">")] : topDown.reverse().slice(0, -1);
}

/** How long a step of `t` ms at normal speed takes (Slow is longer, Fast shorter, Instant and reduced motion none). */
export const stepMs = (t: number, speed: number, still: boolean): number => (still || speed <= 0 ? 0 : t / speed);

/**
 * Tiles just looked at from the top of one sector (V2 Bay 3, V2_P3 / V2_P3A, any effect like
 * them; designer 2026-11-16): shown the same way, lifted out of the sector, then put back as they
 * were with one button. Only when they are still the top of that sector, in that order.
 */
export function lookAskOf(look: { tile: string; unitId: string; sector?: string | undefined; rule?: string | undefined }[] | undefined, state: GameState): StackAsk | undefined {
  if (!look || look.length < 2) return undefined;
  const sector = look[0]!.sector;
  if (!sector || look.some((t) => t.sector !== sector)) return undefined;
  const st = state.field[sector] ?? [];
  const top = st.slice(-look.length).reverse();
  if (top.join() !== look.map((t) => t.tile).join()) return undefined;
  const rule = look[0]!.rule;
  const name = !rule ? "" : /ORDER/.test(rule) ? "Order: " : `${rule.replace(/^V\d_/, "").replace("BAY", "Bay ")}: `;
  return { kind: "look", sector, tiles: top, title: `${name}you looked at the top ${look.length} tiles`, help: `Of (${sector}), top first. Hover or hold one to read it.` };
}

/** held: top first, a tile already picked, hovering over the sector; land: the hovering stack comes down. */
type Phase = "in" | "wait" | "fly" | "held" | "land" | "gone";

const FLY_MS = 520;
const LIFT_MS = 560;
const LAND_MS = 380;

export function StackPicker(p: {
  data: GameData;
  state: GameState;
  ask: StackAsk;
  order?: StackOrder;
  /** The engine's answers, one after another. */
  onAnswer: (values: string[]) => void;
  /** Look: the tiles are back; the picker closes. */
  onClose?: () => void;
  /** Bay 3: the sector as the Field should show it meanwhile (the stack without the tiles in the hand, plus those put back). */
  onShow: (sector: string, stack: string[] | undefined) => void;
  /** A unit's card text (App's HoverInfo, for a tile in the hand). */
  info: (tile: string) => React.ReactNode;
}) {
  const { ask } = p;
  const topFirst = p.order === "top" && ask.kind !== "look";
  const base = useRef<string[]>([]);
  const [placed, setPlaced] = useState<string[]>([]);
  /** The same list for the timers. */
  const landed = useRef<string[]>([]);
  const [phase, setPhase] = useState<Record<string, Phase>>({});
  const [peek, setPeek] = useState<string | undefined>();
  const [field, setField] = useState<{ x: number; y: number; tile: number; sector: [number, number] } | undefined>();
  const slots = useRef(new Map<string, HTMLElement>());
  const holdTimer = useRef<number | undefined>();
  const held = useRef(false);
  const busy = useRef(false);
  const still = isStill();
  const ms = (t: number) => stepMs(t, speedFactor(), still);
  /** No more waiting one after another once the first tile was picked. */
  const begun = useRef(false);

  // The Field's place on screen and the sector's centre (followed while the picker is up).
  useLayoutEffect(() => {
    const read = () => {
      const f = document.querySelector<HTMLElement>(".field");
      if (!f) return;
      const r = f.getBoundingClientRect();
      const sec: Record<string, [number, number]> = JSON.parse(f.dataset.sectors ?? "{}");
      const at = sec[ask.sector] ?? [r.width / 2, r.height / 2];
      const next = { x: r.left, y: r.top, tile: Number(f.dataset.tile ?? 80), sector: at };
      setField((o) => (o && JSON.stringify(o) === JSON.stringify(next) ? o : next));
    };
    read();
    const t = window.setInterval(read, 300);
    window.addEventListener("resize", read);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("resize", read);
    };
  }, [ask.sector]);

  // Bay 3 and looks: on opening, the tiles leave the sector (the Field shows what is beneath them).
  // Gravity Well's tiles come from other sectors and have left them already.
  useEffect(() => {
    const st = p.state.field[ask.sector] ?? [];
    base.current = ask.kind === "gravity" ? [...st] : st.slice(0, st.length - ask.tiles.length);
    p.onShow(ask.sector, base.current);
    return () => p.onShow(ask.sector, undefined);
  }, [ask.kind, ask.sector]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every tile rises in (from the sector) once.
  useEffect(() => {
    const fresh = ask.tiles.filter((t) => !phase[t]);
    if (!fresh.length) return;
    setPhase((o) => ({ ...o, ...Object.fromEntries(fresh.map((t) => [t, "in" as Phase])) }));
    const id = window.setTimeout(() => setPhase((o) => ({ ...o, ...Object.fromEntries(fresh.map((t) => [t, o[t] === "in" ? ("wait" as Phase) : o[t]!])) })), 30);
    return () => window.clearTimeout(id);
  }, [ask.tiles.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const left = ask.tiles.filter((t) => !placed.includes(t) && phase[t] !== "fly");

  /** One tile flies onto the sector and lies on top there; top first: under the tiles hovering over it. */
  const put = (t: string, then?: () => void) => {
    setPhase((o) => ({ ...o, [t]: "fly" }));
    window.setTimeout(() => {
      setPhase((o) => ({ ...o, [t]: topFirst ? "held" : "gone" }));
      const next = [...landed.current, t];
      landed.current = next;
      setPlaced(next);
      if (!topFirst) p.onShow(ask.sector, [...base.current, ...next]);
      then?.();
    }, ms(FLY_MS));
  };

  /** Look: all of them back as they were (the bottom one first, so the top one lands last). */
  const putAllBack = () => {
    if (busy.current) return;
    busy.current = true;
    setPeek(undefined);
    const order = [...ask.tiles].reverse();
    const step = (i: number) => {
      if (i >= order.length) return void window.setTimeout(() => p.onClose?.(), ms(80));
      put(order[i]!, () => step(i + 1));
    };
    step(0);
  };

  const press = (t: string) => {
    if (ask.kind === "look") {
      setPeek((x) => (x === t ? undefined : t));
      return;
    }
    if (busy.current || phase[t] !== "wait") return;
    if (held.current) {
      held.current = false;
      return;
    }
    setPeek(undefined);
    busy.current = true;
    begun.current = true;
    put(t, () => {
      const all = landed.current;
      if (all.length < ask.tiles.length) {
        busy.current = false;
        return;
      }
      // All are back: the order is sent (and the engine reveals the top one, Bay 3).
      const done = () => p.onAnswer(answersFor(ask.kind, all, topFirst ? "top" : "bottom"));
      if (!topFirst) return void window.setTimeout(done, ms(120));
      // Top first: the whole stack is seen for a moment, then comes down on the sector.
      window.setTimeout(() => {
        setPhase(Object.fromEntries(all.map((x) => [x, "land" as Phase])));
        window.setTimeout(() => {
          setPhase(Object.fromEntries(all.map((x) => [x, "gone" as Phase])));
          p.onShow(ask.sector, [...base.current, ...[...all].reverse()]);
          done();
        }, ms(LAND_MS));
      }, ms(260));
    });
  };

  /** The unit put back last leaves the sector again and flies to its place in the hand. */
  const takeBack = () => {
    const t = placed.at(-1);
    if (ask.kind === "look" || busy.current || !t) return;
    const next = placed.slice(0, -1);
    landed.current = next;
    setPlaced(next);
    if (topFirst) {
      // It still hovers under the others: it only slides out.
      setPhase((o) => ({ ...o, [t]: "wait" }));
      return;
    }
    busy.current = true;
    p.onShow(ask.sector, [...base.current, ...next]);
    setPhase((o) => ({ ...o, [t]: "in" }));
    window.setTimeout(() => {
      setPhase((o) => ({ ...o, [t]: "wait" }));
      busy.current = false;
    }, 30);
  };

  if (!field) return null;
  const n = ask.tiles.length;
  const fieldEl = document.querySelector<HTMLElement>(".field");
  const fw = fieldEl?.clientWidth ?? 600;
  const fh = fieldEl?.clientHeight ?? 400;
  // Big enough for the illustrations; five tiles on a phone still fit side by side.
  const gap = fw < 480 ? 8 : 14;
  const widest = Math.min((fw - 16 - (n - 1) * gap) / n, Math.max(84, Math.min(136, field.tile * 1.1)));
  // The row stands on the roomier side of the sector (above or below it), its heading over it, so the sector
  // stays in sight. Where both do not fit there (a phone), the heading goes to the sector's other side.
  const HEAD = fw < 480 ? 112 : 100;
  const LABEL = 20;
  const AIR = 10;
  // Top first: the picked tiles hover over the sector, the first one highest.
  const STEP = n > 3 ? 0.1 : 0.19;
  const hover = (i: number, of: number) => field.tile * (0.2 + STEP * (of - 1 - i));
  const above = field.sector[1] - field.tile * 0.56 - (topFirst ? hover(0, n - 1) : 0);
  const below = fh - field.sector[1] - field.tile * 0.56;
  const low = below > above;
  const room = Math.max(above, below);
  const sizeFor = (h: number) => Math.min(widest, (h - LABEL - AIR) / 1.12);
  const split = sizeFor(room - HEAD - AIR) < 64;
  const size = Math.max(Math.min(64, widest), sizeFor(split ? room : room - HEAD - AIR));
  const tileH = size * 1.12 + LABEL;
  const rowW = n * size + (n - 1) * gap;
  const blockH = split ? tileH : HEAD + AIR + tileH;
  const blockTop = (low ? fh - room : 0) + Math.max(0, (room - blockH) / 2);
  const rowTop = split ? blockTop : blockTop + HEAD + AIR;
  // On the other side it never covers the sector: where the Field is too short there it runs over the
  // resting Anomalies above the Field, or the Bays and Orders under it.
  const headBottom = !split ? rowTop - AIR : low ? Math.max(HEAD + 4 - field.y, above - 4) : Math.min(window.innerHeight - field.y - 4, Math.max(fh - 4, fh - below + 20 + HEAD));
  const rowX = Math.max(8, Math.min(fw - rowW - 8, fw / 2 - rowW / 2));
  // The card text under the row, or over it where the page ends.
  const infoUnder = field.y + rowTop + tileH + 170 < window.innerHeight;
  const sx = field.x + field.sector[0];
  const sy = field.y + field.sector[1];
  const flying = ask.tiles.find((t) => phase[t] === "fly");
  const over = flying && topFirst ? [...placed, flying] : placed;
  const top = p.data.units.byId.get(p.state.tiles[placed.at(-1) ?? ""]?.unitId ?? "");

  return (
    <div className="stack-picker" role="group" aria-label={ask.title} data-stack-picker={ask.kind}>
      {/* The Field dimmed, the sector the tiles go back to left clear. */}
      <div
        className="sp-dim"
        style={{
          left: field.x,
          top: field.y,
          width: fw,
          height: fh,
          background: `radial-gradient(circle at ${field.sector[0]}px ${field.sector[1]}px, transparent ${field.tile * 0.5}px, rgb(4 6 12 / 0.62) ${field.tile * 0.62}px)`,
        }}
      />
      <div className="sp-head" style={{ left: field.x + fw / 2, top: field.y + headBottom }}>
        <b>{ask.title}</b>
        <span>{ask.help}</span>
        {ask.kind === "look" && (
          <button type="button" className="bubble primary sp-back" onClick={putAllBack} data-action="put-back">
            Put them back
          </button>
        )}
        {ask.kind !== "look" && (
          <button type="button" className="bubble sp-back" onClick={takeBack} disabled={!placed.length} data-action="take-back">
            ↩ Return the last {ask.kind === "gravity" ? "tile" : "unit"}
          </button>
        )}
      </div>
      {ask.tiles.map((t, i) => {
        const ph = phase[t] ?? "in";
        if (ph === "gone") return null;
        const unitId = p.state.tiles[t]?.unitId ?? "";
        const u = p.data.units.byId.get(unitId);
        const slotX = field.x + rowX + i * (size + gap) + size / 2;
        const slotY = field.y + rowTop + tileH / 2;
        const at = over.indexOf(t);
        const hovers = topFirst && (ph === "held" || ph === "fly");
        const atSector = ph !== "wait";
        const shrink = field.tile / size;
        const style: React.CSSProperties = {
          left: atSector ? sx : slotX,
          top: atSector ? sy - (hovers ? hover(at, over.length) : 0) : slotY,
          // A moving tile is in front of the one on the sector and of the row; top first: under those picked before it.
          zIndex: topFirst && at >= 0 ? 10 - at : ph === "wait" ? 2 : 5,
          width: size,
          transform: `translate(-50%, -50%) scale(${atSector ? shrink * 0.9 : 1})`,
          opacity: (ph === "fly" && ask.kind === "look") || (ph === "land" && ask.kind === "gravity") ? 0.15 : ph === "in" && ask.kind === "gravity" && !begun.current ? 0 : 1,
          transitionDuration: `${ms(ph === "fly" || ph === "held" ? FLY_MS : ph === "land" ? LAND_MS : LIFT_MS)}ms`,
          transitionDelay: ph === "wait" && !begun.current ? `${ms(i * 90)}ms` : "0ms",
        };
        return (
          <button
            key={t}
            ref={(el) => void (el ? slots.current.set(t, el) : slots.current.delete(t))}
            type="button"
            className={`sp-tile ${ph}${hovers ? " hover" : ""}`}
            style={style}
            data-stack-tile={t}
            data-unit={unitId}
            aria-label={ph === "held" ? "Return the last one to your hand" : `${u?.type ?? "Unit"}: put it on (${ask.sector})`}
            onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(t)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setPeek((x) => (x === t ? undefined : x))}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.pointerType === "mouse") return;
              held.current = false;
              window.clearTimeout(holdTimer.current);
              holdTimer.current = window.setTimeout(() => {
                held.current = true;
                setPeek(t);
              }, 500);
            }}
            onPointerUp={() => window.clearTimeout(holdTimer.current)}
            onPointerCancel={() => window.clearTimeout(holdTimer.current)}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              if (ph === "held") takeBack();
              else press(t);
            }}
          >
            {u ? <UnitTile unit={u} level={typeof u.level === "number" ? u.level : undefined} size={size} art /> : <span className="sp-unknown">?</span>}
            {ph === "wait" && (ask.kind !== "gravity" || left.length === 1) && <span className="sp-order">{ask.kind !== "look" && left.length === 1 ? "tap to finish" : i === 0 ? (ask.kind === "look" ? "on top" : "was on top") : `${ask.kind === "look" ? "" : "was "}${i + 1}${i === 1 ? "nd" : i === 2 ? "rd" : "th"}`}</span>}
          </button>
        );
      })}
      {peek && phase[peek] === "wait" && (
        <div className="info-bubble sp-info" style={{ left: Math.max(8, Math.min(window.innerWidth - 296, field.x + rowX + ask.tiles.indexOf(peek) * (size + gap) + size / 2 - 140)), ...(infoUnder ? { top: field.y + rowTop + tileH + 8 } : { bottom: window.innerHeight - field.y - rowTop + 8 }) }}>
          {p.info(peek)}
        </div>
      )}
      {ask.kind !== "look" && placed.length > 0 && !ask.tiles.some((t) => phase[t] === "land") && (
        // The unit put back last lies on the sector with its picture; a tap there gives it back too.
        // Top first: the units hover over the sector themselves, only the words are needed.
        <button type="button" className={`sp-sector ${topFirst ? "words" : ""}`} style={{ left: sx, top: topFirst ? sy + field.tile * 0.46 : sy }} onClick={takeBack} aria-label="Return the last one to your hand">
          {!topFirst && top && <UnitTile unit={top} level={typeof top.level === "number" ? top.level : undefined} size={field.tile * 0.9} art />}
          <span className="sp-count">↩ {placed.length} back</span>
        </button>
      )}
    </div>
  );
}
