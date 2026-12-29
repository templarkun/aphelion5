/** The full-screen button (designer 2026-12-29): on the Command Deck, in the game's top bar, and in the Menu on narrow phones. */

import { Maximize, Minimize } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ownWindow, toggleFull, useFull } from "./fullscreen.js";

export function FullscreenButton(p: { className: string; size?: number; words?: boolean }) {
  const full = useFull();
  const [said, setSaid] = useState<string>();
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(undefined), 7000);
    return () => clearTimeout(t);
  }, [said]);
  if (ownWindow()) return null;
  const label = full ? "Leave full screen" : "Full screen";
  const Icon = full ? Minimize : Maximize;
  return (
    <>
      <button
        type="button"
        className={p.className}
        aria-label={label}
        title={label}
        data-action="fullscreen"
        data-full={full ? "1" : "0"}
        onClick={(e) => {
          // In the Menu: it stays open, so a refusal can be read.
          e.stopPropagation();
          void toggleFull().then(setSaid);
        }}
      >
        <Icon size={p.size ?? 22} aria-hidden />
        {p.words && <span>{label}</span>}
      </button>
      {said && createPortal(<div className="full-note" role="status">{said}</div>, document.body)}
    </>
  );
}
