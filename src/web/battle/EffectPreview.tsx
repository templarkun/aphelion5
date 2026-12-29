/**
 * The Animations gallery > Gameplay effects: one effect on a made-up Field, drawn by the same code as in a
 * game. They are short, so it stays open: play it again, compare it with its first version, or go on to
 * the next one, and Back returns to the gallery where it was left.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GameData } from "../../data/index.js";
import { useFilmCover } from "../film/cover.js";
import { isStill } from "../motion.js";
import { DemoField } from "./DemoField.js";
import { DEMOS } from "./demos.js";
import { battle } from "./stage.js";

export function EffectPreview({ data, company, id, onClose }: { data: GameData; company: string; id: string; onClose: () => void }) {
  const [at, setAt] = useState(() => Math.max(0, DEMOS.findIndex((d) => d.id === id)));
  const [first, setFirst] = useState(false);
  const [turn, setTurn] = useState(0);
  const d = DEMOS[at]!;
  const can3d = useRef(battle() !== undefined);
  useFilmCover(true);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setAt((n) => (n + 1) % DEMOS.length);
      else if (e.key === "ArrowLeft") setAt((n) => (n + DEMOS.length - 1) % DEMOS.length);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="cb-preview fx-preview" data-scope data-effect-preview={d.id} data-version={first ? "first" : "new"}>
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
      <DemoField className="cb-pv-field" data={data} company={company} d={d} turn={turn} first={first} />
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
