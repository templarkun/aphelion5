/**
 * Questions that choose units, answered on the units themselves (designer 2026-11-09): no banner
 * ("P_15: deal 1 damage to which Gyro?"). A bubble sits on each unit that can be chosen and says
 * what happens to it ("1 damage", "Boost", "Swap" ...) and where it comes from; pressing it chooses
 * that unit. Tags of dark glass with an icon (designer 2026-12-27: no dashed outline, no source id on
 * the tile: "F_08" there read as the tile's own name; the source is in the line at the foot). They
 * spring in one after another and shrink away before the answer is sent. When several units
 * are chosen, a press selects (green, ✓) and a Confirm bubble at the foot of the Field sends them;
 * a choice that may be left out has a Skip bubble there.
 *
 * Feature `choiceLook` "symbols" (designer 2027-01-02, the default): an item with a `mark` shows an animated symbol
 * instead of the tag (SectorMarks.tsx); the unit or sector under it takes the press.
 */

import { type CSSProperties, useEffect, useLayoutEffect, useState } from "react";
import type { PickTone } from "./askWords.js";
import { HudIcon } from "./HudIcon.js";
import type { Mark } from "./markOf.js";
import { MarkArt } from "./SectorMarks.js";
import { UnitText } from "./UnitGlyph.js";

export interface PickItem {
  id: string;
  /** What happens to it, short ("1 damage"). */
  label: string;
  /** Where it comes from ("P_15"), small. */
  sub?: string | undefined;
  tone: PickTone;
  selected?: boolean;
  /** Damage split among units: how much is on it already. */
  count?: number;
  disabled?: boolean;
  /** Pressing it opens the unit's pop-up (several answers on it): no shrinking away. */
  menu?: boolean;
  /** Its animated symbol, instead of the tag. */
  mark?: Mark;
}

export interface PickFoot {
  id: string;
  label: string;
  primary?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

interface Spot {
  id: string;
  x: number;
  y: number;
  w: number;
  /** Small tiles (phones): one line, smaller. */
  compact: boolean;
  /** The middle of its tile, and the tile's height (the symbols). */
  cx: number;
  cy: number;
  tile: number;
  /** A moving unit's way here, degrees clockwise from straight up. */
  turn?: number | undefined;
}

/** The symbols play in a wave from left to right, not all at once: when this one starts, in seconds. */
const waveAt = (x: number, tile: number) => ((x / Math.max(1, tile)) * 0.32) % 2.6;

/** The symbol under the mouse or the finger, and whether it is pressed. */
function useAim(spots: Spot[], on: boolean): { id: string; down: boolean } | undefined {
  const [aim, setAim] = useState<{ id: string; down: boolean } | undefined>();
  useEffect(() => {
    if (!on) return;
    const at = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(".field")) return undefined;
      return spots.find((s) => Math.hypot(s.cx - e.clientX, s.cy - e.clientY) < s.tile * 0.44)?.id;
    };
    const set = (id: string | undefined, down: boolean) => setAim((a) => (a?.id === id && (a?.down ?? false) === down ? a : id === undefined ? undefined : { id, down }));
    const move = (e: PointerEvent) => set(at(e), e.buttons > 0);
    const down = (e: PointerEvent) => set(at(e), true);
    const up = (e: PointerEvent) => set(e.pointerType === "mouse" ? at(e) : undefined, false);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, [spots, on]);
  return aim;
}

export function UnitPicks(p: { items: PickItem[]; foot: PickFoot[]; caption?: string | undefined; onPress: (id: string) => void; multi: boolean; from?: string | undefined }) {
  const [spots, setSpots] = useState<Spot[]>([]);
  const [leaving, setLeaving] = useState<string | undefined>();
  const ids = p.items.map((i) => i.id).join(",");
  const aim = useAim(spots, p.items.some((i) => i.mark));
  useLayoutEffect(() => {
    const place = () => {
      const field = document.querySelector<HTMLElement>(".field");
      if (!field) return;
      const r = field.getBoundingClientRect();
      const tile = Number(field.dataset.tile ?? 80);
      const sectors: Record<string, [number, number]> = JSON.parse(field.dataset.sectors ?? "{}");
      const hits: { k: string; id: string; x: number; y: number }[] = JSON.parse(field.dataset.choosable ?? "[]");
      const next: Spot[] = [];
      for (const it of p.items) {
        const h = hits.find((x) => x.id === it.id);
        const at = h ? [h.x, h.y] : sectors[it.id];
        if (!at) continue;
        // On a unit just under its name, above its tokens; on a sector lower down.
        const compact = tile < 120;
        const down = it.id.includes(",") ? (compact ? 0.25 : 0.19) : compact ? 0.09 : 0.07;
        const cx = r.left + at[0]!;
        const cy = r.top + at[1]!;
        const src = p.from !== undefined ? sectors[p.from] : undefined;
        const turn = src && (src[0] !== at[0] || src[1] !== at[1]) ? Math.round((Math.atan2(at[0]! - src[0], src[1] - at[1]!) * 180) / Math.PI) : undefined;
        next.push({ cx, cy, tile, turn, id: it.id, x: r.left + at[0]!, y: r.top + at[1]! + tile * down, w: compact ? Math.max(54, tile * 0.78) : Math.max(78, tile * 0.74), compact });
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
  }, [ids, p.from]);
  const press = (id: string) => {
    if (leaving) return;
    if (p.multi || p.items.find((x) => x.id === id)?.menu) return p.onPress(id);
    // One choice: the bubbles shrink away, then the answer goes (as the unit pop-ups do).
    setLeaving(id);
    window.setTimeout(() => {
      setLeaving(undefined);
      p.onPress(id);
    }, 170);
  };
  return (
    <>
      <div className={`unit-picks ${leaving ? "leaving" : ""}`}>
        {spots.map((s, i) => {
          // The next question may ask about other units (P_15 asks once per unit type): until the
          // places are worked out again, a place whose unit is no longer asked shows nothing.
          const it = p.items.find((x) => x.id === s.id);
          if (!it) return null;
          if (it.mark)
            return (
              <button
                key={s.id}
                className={`sector-mark ${it.tone} ${aim ? (aim.id === s.id ? (aim.down ? "aim down" : "aim") : "aside") : ""}`}
                data-mark={it.mark.kind}
                data-mark-id={s.id}
                disabled={it.disabled}
                style={{ left: s.cx, top: s.cy, width: s.tile, height: s.tile, "--wave": `${waveAt(s.cx, s.tile).toFixed(2)}s` } as CSSProperties}
                onClick={() => press(s.id)}
                aria-label={`${it.label}${it.sub ? ` (${it.sub})` : ""}: ${s.id}`}
              >
                <MarkArt mark={it.mark} turn={s.turn} count={it.count ?? 0} selected={it.selected} onUnit={!it.id.includes(",")} />
                {it.mark.words && <span className="mark-words">{it.mark.words}</span>}
              </button>
            );
          return (
            <button
              key={s.id}
              className={`unit-pick ${it.tone} ${s.compact ? "compact" : ""} ${it.selected ? "selected" : ""} ${leaving === s.id ? "chosen" : ""}`}
              data-pick={s.id}
              disabled={it.disabled}
              style={{ left: s.x, top: s.y, width: s.w, animationDelay: `${i * 45}ms` }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                press(s.id);
              }}
              aria-label={`${it.label}${it.sub ? ` (${it.sub})` : ""}: ${s.id}`}
            >
              {!(s.compact && it.label.length > 8) && <HudIcon text={it.selected ? "Confirm" : it.label} />}
              <b>{it.label}</b>
              {it.count ? <span className="taken">{it.count}</span> : null}
            </button>
          );
        })}
      </div>
      {(p.foot.length > 0 || p.caption) && (
        <div className="pick-foot">
          {p.caption && (
            <span className="pick-caption">
              <UnitText text={p.caption} />
            </span>
          )}
          {p.foot.map((f) => (
            <button key={f.id} className={`bubble ${f.primary ? "primary" : ""}`} disabled={f.disabled} onClick={f.onPress}>
              <HudIcon text={f.label} />
              <UnitText text={f.label} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
