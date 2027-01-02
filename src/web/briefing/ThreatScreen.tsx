/**
 * The Threat screen: shown at every Mission Preparation when the game asks which Threat columns
 * to play (Core Rules 7.2 step 3; 1 Patrol, 2 Assault, 3 Siege, 4 Annihilation). The four columns
 * stand side by side with their units as tiles; a tap on a unit opens its card, the button under
 * a column adds or removes it. Every column added answers with a particle effect that grows more
 * menacing with the Threat Level. It only answers the engine's question; no rule lives here.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, Flame, Minus, Plus, Shield, Skull, Swords } from "lucide-react";
import type { ThreatColumn } from "../../data/campaign.js";
import type { GameData } from "../../data/index.js";
import type { Question } from "../../engine/questions.js";
import type { GameState } from "../../engine/state.js";
import { ambientKick } from "./fx.js";
import { runGate } from "./Gate.js";
import { missionLabel, objectiveText } from "./missionText.js";
import { confirmWave, menace, menaceGone, openTile, setEmitter } from "./particles.js";
import { playConfirm, playOpenInfo, playThreatDown, playThreatUp } from "./soundHooks.js";
import { briefStyle } from "./styles/index.js";
import { THREAT_NAMES, THREAT_RGB } from "./types.js";
import { UnitCard } from "./UnitCard.js";
import { levelOf } from "./unitFacts.js";
import { UnitTile } from "./UnitTile.js";

const ICON = [Shield, Shield, Swords, Flame, Skull];

export function ThreatScreen({ data, state, q, onAnswer, setAcc, steps }: { data: GameData; state: GameState; q: Question & { kind: "several" }; onAnswer: (cols: string[]) => void; setAcc: (rgb: string) => void; steps: React.ReactNode }) {
  const camp = data.campaigns.find((c) => c.prefix === state.campaign);
  const m = camp?.missionById.get(state.mission ?? "");
  const m0 = m;
  const [cols, setCols] = useState<string[]>([]);
  const [open, setOpen] = useState<{ id: string; list: string[] } | undefined>();
  const [pulse, setPulse] = useState(0);
  const [sent, setSent] = useState(false);
  const panels = useRef(new Map<string, HTMLElement>());
  const body = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [gridW, setGridW] = useState(0);
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setGridW(el.clientWidth));
    ro.observe(el);
    setGridW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const most = Math.max(4, ...q.options.map((o) => (m0?.threat[o.id as ThreatColumn] ?? []).length));
  const colW = (gridW - 3 * (gridW >= 768 ? 12 : 6)) / 4;
  // Wide: the column holds its units in one row with tiles of at least 44 px.
  const wide = gridW >= 600 && (colW - 22) / most - 6 >= 44;
  const tile = Math.max(30, Math.floor(wide ? Math.min(80, (colW - 22) / most - 6) : Math.min(72, colW - 14)));
  const level = cols.length;
  // No column yet: the style's own accent; then the colour of the Threat Level.
  const acc = level === 0 ? briefStyle().acc : THREAT_RGB[level]!;
  const ok = level >= q.min && level <= q.max && !sent;
  const Icon = ICON[level]!;

  useEffect(() => setAcc(acc), [acc]); // eslint-disable-line react-hooks/exhaustive-deps
  // Embers keep rising from every column in play, thicker as the Level rises.
  useEffect(() => {
    for (const o of q.options) setEmitter(`threat-${o.id}`, cols.includes(o.id) ? panels.current.get(o.id) : null, "menace", acc, level <= 1 ? 3 : level * level * 1.6);
    return () => q.options.forEach((o) => setEmitter(`threat-${o.id}`, null));
  }, [cols.join(), acc]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggle(id: string): void {
    if (sent) return;
    const on = cols.includes(id);
    if (!on && cols.length >= q.max) return;
    const next = on ? cols.filter((c) => c !== id) : [...cols, id].sort();
    setCols(next);
    const el = panels.current.get(id);
    if (on) {
      playThreatDown(next.length);
      if (el) menaceGone(el);
    } else {
      playThreatUp(next.length);
      if (el) menace(el, next.length, THREAT_RGB[next.length]!);
      setPulse((n) => n + 1);
      // Levels 3 and 4 shake the screen: the class is put on again by hand so the shake restarts.
      const b = body.current;
      if (b) {
        b.classList.remove("bf-shake-3", "bf-shake-4");
        void b.offsetWidth;
        if (next.length >= 3) b.classList.add(`bf-shake-${next.length}`);
      }
    }
  }
  function confirm(): void {
    if (!ok) return;
    playConfirm();
    setSent(true);
    ambientKick(1);
    confirmWave(acc);
    runGate({ title: "THREAT LOCKED", sub: `${THREAT_NAMES[cols.length] ?? ""} · Threat ${[...cols].sort().join(" + ")}`, acc, onMid: () => onAnswer(cols) });
  }

  if (!camp || !m) return null;
  const unitOf = (id: string) => data.units.byId.get(id);
  // What the mission deck holds whatever the Threat (Core Rules 7.1 step 5, 7.2): all Bots, the deployment list.
  const always = m.deploymentShuffled.filter((x) => unitOf(x.id));
  const energy = m.deploymentShuffled.find((x) => x.id === data.units.energyDeckPlaceholder)?.count ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col" style={{ "--acc": acc } as React.CSSProperties} data-threat-screen={m.id} data-level={level}>
      {pulse > 0 && level > 0 && <div key={pulse} className="bf-menace" style={{ "--lv": level } as React.CSSProperties} />}

      <div ref={body} className="bf-scroll relative z-10 flex-1 px-3 py-3 sm:px-6 sm:py-4">
        <div className="bf-step-in mx-auto max-w-[1320px]">
          {steps}
          <header className="mb-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <div className="bf-label">{missionLabel(m)} · preparation</div>
              <h2 className="bf-glow text-xl font-extrabold uppercase tracking-[0.08em] text-white sm:text-3xl">Choose the Threat</h2>
              <p className="mt-0.5 hidden max-w-2xl text-[15px] text-sky-100 sm:block">Each Threat column adds its units to this mission's deck, and each one you complete scores 1 point. Play 1 to 4 of them.</p>
              <p className="mt-1 text-[14px] text-white">
                <b className="text-acc">Objective</b> {objectiveText(camp, m)} · {m.mapSectorCount} sectors
              </p>
            </div>
            <div className="bf-panel bf-sel w-full px-3 py-2 sm:w-auto sm:min-w-[230px] sm:px-4 sm:py-2.5" aria-live="polite" data-threat-level={level}>
              <div className="flex items-center gap-3">
                <Icon size={30} className="text-acc" />
                <div>
                  <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-sky-100">Threat Level</div>
                  <div className="text-xl font-extrabold leading-tight text-white sm:text-2xl">{level ? `${level} · ${THREAT_NAMES[level]}` : "Not chosen"}</div>
                </div>
              </div>
              <div className="bf-gauge mt-2 flex h-3 gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <i key={n} className={n <= level ? "on" : ""} style={{ "--c": THREAT_RGB[n] } as React.CSSProperties} />
                ))}
              </div>
              <div className="mt-1 text-[13px] text-sky-50">{level ? `Up to +${level} point${level === 1 ? "" : "s"}` : "Add at least one column"}</div>
            </div>
          </header>

          {/* Designer 2026-11-16: the four Threats always side by side. Wide: each Threat's units in one
              row, sized to fit. Narrow (phones): its units stacked one under another, "+ Add" at the foot. */}
          <div ref={grid} className="grid grid-cols-4 gap-1.5 md:gap-3" data-threat-layout={wide ? "row" : "stack"}>
            {q.options.map((o) => {
              const on = cols.includes(o.id);
              const ids = m.threat[o.id as ThreatColumn] ?? [];
              // Every copy shown one by one, never combined (designer 2026-11-14, round 4).
              const list = ids;
              return (
                <section
                  key={o.id}
                  ref={(el) => void (el ? panels.current.set(o.id, el) : panels.current.delete(o.id))}
                  className={`bf-panel flex min-w-0 flex-col ${wide ? "p-2 md:p-2.5 xl:p-3" : "!px-1 py-1.5"} ${on ? "bf-sel bf-col-on" : ""}`}
                  data-col={o.id}
                  data-on={on ? "1" : "0"}
                  aria-label={`Threat column ${o.id}`}
                >
                  <div className={`flex items-center ${wide ? "justify-between" : "justify-center"}`}>
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`grid h-9 w-8 place-items-center text-lg font-extrabold xl:h-11 xl:w-10 xl:text-xl ${on ? "bg-acc text-indigo-950" : "bg-white/25 text-white"}`} style={{ clipPath: "polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)" }}>
                        {o.id}
                      </span>
                      <span className="hidden text-lg font-extrabold uppercase tracking-wider text-white xl:inline">Threat {o.id}</span>
                    </div>
                    {wide && <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-extrabold uppercase tracking-wider ${on ? "bg-acc text-indigo-950" : "bg-white/15 text-sky-100"}`}>{on ? "In play" : `${ids.length} units`}</span>}
                  </div>
                  <div className={`my-1.5 flex flex-1 items-center justify-center gap-0.5 ${wide ? "flex-nowrap content-start items-start xl:gap-1" : "flex-col"}`}>
                    {list.map((id, k) => {
                      const u = unitOf(id);
                      if (!u) return null;
                      return (
                        <button key={k} type="button" className="bf-unit shrink !p-0.5" data-unit={id} onClick={(e) => (playOpenInfo(), openTile(e.currentTarget), setOpen({ id, list: [...new Set(list)] }))} aria-label={`${u.type}: open its card`}>
                          <span className="bf-tw">
                            <UnitTile unit={u} level={levelOf(u, camp)} size={tile} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" className={`bf-btn w-full !min-h-[40px] ${wide ? "!px-2" : "!gap-0.5 !px-0.5 !text-[13px]"} ${on ? "" : "bf-primary"}`} aria-pressed={on} data-col-btn={o.id} disabled={sent || (!on && level >= q.max)} onClick={() => toggle(o.id)}>
                    {on ? wide && <Minus size={18} /> : <Plus size={wide ? 18 : 15} />} {on ? "Remove" : <>Add<span className="hidden xl:inline"> this Threat</span></>}
                  </button>
                </section>
              );
            })}
          </div>

          <section className="bf-panel mt-3 p-3" aria-label="Already in this mission's deck">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <div className="bf-label">ALREADY IN THIS MISSION'S DECK</div>
              <span className="text-[13px] text-sky-100">Whatever the Threat. Also all 30 Bots{energy ? ` and ${energy} tiles from the Energy deck` : ""}.</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {[...m.omegaPlaced.map((id) => ({ id, count: m.omegaSectors.length })), ...always].map((x) => {
                const u = unitOf(x.id)!;
                return (
                  <button key={x.id} type="button" className="bf-unit" data-unit={x.id} onClick={(e) => (playOpenInfo(), openTile(e.currentTarget), setOpen({ id: x.id, list: [...m.omegaPlaced, ...always.map((a) => a.id)] }))} aria-label={`${u.type} ${x.id}, ${x.count}: open its card`}>
                    <UnitTile unit={u} level={levelOf(u, camp)} size={58} />
                    {x.count > 1 && <b>×{x.count}</b>}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <footer className="relative z-10 flex items-center gap-3 border-t border-white/20 bg-indigo-950/40 px-3 py-2.5 sm:px-5">
        <div className="min-w-0 flex-1 text-[14px] text-sky-100">
          {level ? (
            <span>
              Columns <b className="text-white">{cols.join(", ")}</b> <span className="hidden sm:inline">· {THREAT_NAMES[level]}</span>
            </span>
          ) : (
            <span className="font-semibold text-amber-200">Add 1 to 4 Threat columns</span>
          )}
        </div>
        <button type="button" className="bf-btn bf-primary" disabled={!ok} onClick={confirm} data-action="threat">
          <Check size={18} /> Confirm Threat
        </button>
      </footer>

      {open && <UnitCard data={data} id={open.id} campaign={camp} list={open.list} onPick={(id) => setOpen({ ...open, id })} onClose={() => setOpen(undefined)} />}
    </div>
  );
}
