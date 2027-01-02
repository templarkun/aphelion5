/**
 * The picture area of a Soundbooth card, playing (step 2; designer 2026-12-29, "Add the animations now"): the effect
 * that uses the sound, on a small Field with the game's own code, timing and sounds, so the moment the sound
 * starts can be judged. One card at a time. What the effects draw over the page (battle/stage.ts, one canvas for
 * the whole page) is cut to this area. It closes when it is scrolled away.
 */

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, Volume1, Volume2, X } from "lucide-react";
import type { GameData } from "../../data/index.js";
import { DemoField } from "../battle/DemoField.js";
import type { Demo } from "../battle/demos.js";

/** The page-wide canvases of the effects, new and first versions. */
const OVER = ".battle-fx, .exposure-fx, .end-burst-fx";

/** What the effects draw over the whole page is cut to `box`, as far as it is in view, while it is there. */
export function useCut(box: RefObject<HTMLDivElement | null>): void {
  useLayoutEffect(() => {
    const el = box.current!;
    const page = el.closest(".bf-scroll");
    let raf = 0;
    const cut = () => {
      const r = el.getBoundingClientRect();
      const p = page?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight);
      const nav = page?.querySelector(".ag-nav")?.getBoundingClientRect().bottom ?? 0;
      const bar = page?.querySelector(".sb-bar")?.getBoundingClientRect().top ?? innerHeight;
      const top = Math.max(r.top, p.top, nav);
      const foot = innerHeight - Math.min(r.bottom, p.bottom, bar);
      const clip = `inset(${top.toFixed(1)}px ${(innerWidth - r.right).toFixed(1)}px ${Math.min(innerHeight - top, foot).toFixed(1)}px ${r.left.toFixed(1)}px)`;
      for (const c of document.querySelectorAll<HTMLElement>(OVER)) if (c.style.clipPath !== clip) c.style.clipPath = clip;
      raf = requestAnimationFrame(cut);
    };
    cut();
    return () => {
      cancelAnimationFrame(raf);
      for (const c of document.querySelectorAll<HTMLElement>(OVER)) c.style.clipPath = "";
    };
  }, [box]);
}

export function BoothStage({ data, demos, at, turn, version, only, heard, onAt, onAgain, onAnyVersion, onOnly, onClose }: {
  data: GameData;
  demos: Demo[];
  at: number;
  turn: number;
  /** "Version 2", when one version was asked for. */
  version: string | undefined;
  only: boolean;
  heard: boolean;
  onAt: (at: number) => void;
  onAgain: () => void;
  onAnyVersion: () => void;
  onOnly: () => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const d = demos[at]!;
  const many = demos.length > 1;

  useCut(box);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    let seen = false;
    const io = new IntersectionObserver((es) => {
      const e = es.at(-1)!;
      if (e.isIntersecting) seen = true;
      else if (seen) close.current();
    });
    io.observe(box.current!);
    // The whole card in view: the picture and its versions under it.
    box.current!.closest(".sb-card")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const key = (e: KeyboardEvent) => void (e.key === "Escape" && close.current());
    window.addEventListener("keydown", key);
    return () => (io.disconnect(), window.removeEventListener("keydown", key));
  }, []);

  return (
    <div className="sb-live" data-scope data-booth-live={d.id} data-on={heard ? "1" : undefined}>
      <div className="sb-field" ref={box}>
        <DemoField className="sb-demo" data={data} company={data.companies.companies[0]!.id} d={d} turn={turn} />
        <button type="button" className="sb-round sb-close" onClick={onClose} aria-label="Close the animation" data-action="booth-close">
          <X size={17} />
        </button>
        <span className="sb-pulse" aria-hidden="true" />
      </div>
      <div className="sb-ctl">
        <p>
          <b>{d.name}</b>
          {many && <span> {at + 1} of {demos.length}</span>}
        </p>
        {many && (
          <>
            <button type="button" className="sb-round" onClick={() => onAt((at + demos.length - 1) % demos.length)} aria-label="The animation before" data-action="booth-prev">
              <ChevronLeft size={18} />
            </button>
            <button type="button" className="sb-round" onClick={() => onAt((at + 1) % demos.length)} aria-label="The next animation" data-action="booth-next">
              <ChevronRight size={18} />
            </button>
          </>
        )}
        <button type="button" className="sb-btn sb-again" onClick={onAgain} data-action="booth-again">
          <RotateCcw size={15} /> Play again
        </button>
        <span className="sb-ctl-more">
          <button type="button" className="sb-btn" aria-pressed={only} onClick={onOnly} data-action="booth-solo" title={only ? "Hear everything the animation plays" : "Mute the animation's other sounds"}>
            {only ? <Volume1 size={15} /> : <Volume2 size={15} />} {only ? "Only this sound" : "All its sounds"}
          </button>
          {version && (
            <button type="button" className="sb-btn" onClick={onAnyVersion} data-action="booth-any" title="Back to any version, as in the game">
              {version} <X size={14} />
            </button>
          )}
        </span>
      </div>
    </div>
  );
}
