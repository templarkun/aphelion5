/**
 * The Animations gallery > Gameplay effects: one effect on a made-up Field, drawn by the same code as in a
 * game. They are short, so it stays open: play it again, compare it with its first version, or go on to
 * the next one, and Back returns to the gallery where it was left.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GameData } from "../../data/index.js";
import type { GameState } from "../../engine/state.js";
import { EndOverload } from "../EndOverload.js";
import { FieldView } from "../FieldView.js";
import { useFilmCover } from "../film/cover.js";
import { isStill } from "../motion.js";
import { endOverloadAt, shownExposure } from "../exposureFx.js";
import { DEMOS, type Panel as DemoPanel, demoBoards } from "./demos.js";
import { battle, firstVersions } from "./stage.js";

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

export function EffectPreview({ data, company, id, onClose }: { data: GameData; company: string; id: string; onClose: () => void }) {
  const [at, setAt] = useState(() => Math.max(0, DEMOS.findIndex((d) => d.id === id)));
  const [first, setFirst] = useState(false);
  const [turn, setTurn] = useState(0);
  const d = DEMOS[at]!;
  const boards = useMemo(() => demoBoards(data, company, d), [data, company, d]);
  const [state, setState] = useState<GameState | undefined>(boards?.start);
  const can3d = useRef(battle() !== undefined);
  useFilmCover(true);

  // Before anything is drawn: which version plays.
  useMemo(() => firstVersions(first), [first]);
  useEffect(() => () => firstVersions(false), []);
  useEffect(() => {
    // Exposure starts from End the Overload, in the look this card is about.
    shownExposure.look = d.exposure;
    const r = d.panel?.what === "end" ? document.querySelector(".fx-pv-source")?.getBoundingClientRect() : undefined;
    if (r) Object.assign(endOverloadAt, { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 });
    return () => void (shownExposure.look = undefined);
  }, [d, turn, first]);
  useEffect(() => {
    if (!boards) return;
    setState(boards.start);
    // Once the Field shows the board before it.
    let t = 0;
    const wait = () => {
      const up = document.querySelector(".fx-preview .field[data-sectors] canvas");
      // The button is pressed as a player presses it; the board changes when it lets go (`onEnd`).
      const press = () => document.querySelector<HTMLButtonElement>(".fx-preview .end-overload")?.click();
      t = window.setTimeout(up ? (d.button ? press : () => setState(boards.end)) : wait, up ? 600 : 60);
    };
    t = window.setTimeout(wait, 60);
    return () => window.clearTimeout(t);
  }, [boards, turn, first, d]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setAt((n) => (n + 1) % DEMOS.length);
      else if (e.key === "ArrowLeft") setAt((n) => (n + DEMOS.length - 1) % DEMOS.length);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  if (!boards || !state || typeof document === "undefined") return null;
  return createPortal(
    <div className="cb-preview fx-preview" data-effect-preview={d.id} data-version={first ? "first" : "new"}>
      <div className="top-strip">
        <span className="cb-pv-label">
          {d.group} · <b>{d.name}</b>
        </span>
        <span className="cb-pv-right">
          <button type="button" className="bf-btn" data-action="effect-close" onClick={onClose}>
            Back
          </button>
        </span>
      </div>
      <div className="cb-pv-field">
        <FieldView data={data} state={state} choosable={{ sectors: [], units: [] }} selected={[]} onPick={() => {}} onHover={() => {}} showHidden={false} dark />
        {d.button && state === boards.start && <EndOverload key={`${turn}-${first}`} shown={d.button} first={first} onEnd={() => setState(boards.end)} />}
        {d.panel && <Panel p={d.panel} />}
      </div>
      <div className="fx-pv-foot">
        <p>{can3d.current || first ? d.note : "This device plays the first versions (no graphics card, or the Light films are chosen in System options)."}{isStill() ? " Reduced motion is on: only a short fade is shown." : ""}</p>
        <div className="fx-pv-buttons">
          <button type="button" className="bf-btn" data-action="effect-prev" onClick={() => setAt((n) => (n + DEMOS.length - 1) % DEMOS.length)}>
            Previous
          </button>
          <button type="button" className="bf-btn bf-primary" data-action="effect-again" onClick={() => setTurn((n) => n + 1)}>
            Play again
          </button>
          {can3d.current && (
            <button type="button" className="bf-btn" data-action="effect-version" aria-pressed={first} onClick={() => setFirst((x) => !x)}>
              {first ? "Show the new one" : "Show the first version"}
            </button>
          )}
          <button type="button" className="bf-btn" data-action="effect-next" onClick={() => setAt((n) => (n + 1) % DEMOS.length)}>
            Next
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
