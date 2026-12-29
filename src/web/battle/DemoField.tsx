/**
 * One gameplay effect on a made-up Field (demos.ts), drawn by the same code as in a game: full screen in the
 * Animations gallery (EffectPreview.tsx), small on a card of the Soundbooth (briefing/BoothStage.tsx).
 * It plays by itself once its Field stands, and again whenever `turn` changes.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { GameData } from "../../data/index.js";
import type { GameState } from "../../engine/state.js";
import { EndOverload } from "../EndOverload.js";
import { FieldView } from "../FieldView.js";
import { endOverloadAt, shownExposure } from "../exposureFx.js";
import { type Demo, demoBoards, type Panel as DemoPanel } from "./demos.js";
import { firstVersions } from "./stage.js";

/** What it is fired from, as it stands beside the Field in a game (the shots look for these marks). */
function Panel({ p }: { p: DemoPanel }) {
  const mark = p.what === "bay" ? { "data-bay": p.id } : p.what === "order" ? { "data-order": p.id } : p.what === "module" ? { "data-module": p.id } : p.what === "heat" ? { "data-heat": "" } : {};
  return (
    <div className={`fx-pv-panel at-${p.what} ${p.colour ? `in-${p.colour.toLowerCase()}` : ""}`}>
      <span className={p.what === "flagship" ? "fx-pv-source flagship" : "fx-pv-source"} {...mark}>
        {p.label}
      </span>
    </div>
  );
}

export function DemoField({ data, company, d, turn, first = false, className }: { data: GameData; company: string; d: Demo; turn: number; first?: boolean; className: string }) {
  const boards = useMemo(() => demoBoards(data, company, d), [data, company, d]);
  const [state, setState] = useState<GameState | undefined>(boards?.start);
  const root = useRef<HTMLDivElement>(null);

  // Before anything is drawn: which version plays.
  useMemo(() => firstVersions(first), [first]);
  useEffect(() => () => firstVersions(false), []);
  useEffect(() => {
    // Exposure starts from End the Overload, in the look this effect is about.
    shownExposure.look = d.exposure;
    const r = d.panel?.what === "end" ? root.current?.querySelector(".fx-pv-source")?.getBoundingClientRect() : undefined;
    if (r) Object.assign(endOverloadAt, { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 });
    return () => void (shownExposure.look = undefined);
  }, [d, turn, first]);
  useEffect(() => {
    if (!boards) return;
    setState(boards.start);
    // Once the Field shows the board before it.
    let t = 0;
    const wait = () => {
      const up = root.current?.querySelector(".field[data-sectors] canvas");
      // The button is pressed as a player presses it; the board changes when it lets go (`onEnd`).
      const press = () => root.current?.querySelector<HTMLButtonElement>(".end-overload")?.click();
      t = window.setTimeout(up ? (d.button ? press : () => setState(boards.end)) : wait, up ? 600 : 60);
    };
    t = window.setTimeout(wait, 60);
    return () => window.clearTimeout(t);
  }, [boards, turn, first, d]);

  if (!boards || !state) return null;
  return (
    <div className={className} ref={root}>
      <FieldView data={data} state={state} choosable={{ sectors: [], units: [] }} selected={[]} onPick={() => {}} onHover={() => {}} showHidden={false} dark />
      {d.button && state === boards.start && <EndOverload key={`${turn}-${first}`} shown={d.button} first={first} onEnd={() => setState(boards.end)} />}
      {d.panel && <Panel p={d.panel} />}
    </div>
  );
}
