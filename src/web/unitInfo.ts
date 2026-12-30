/**
 * How the mouse opens a unit's card text (designer 2026-12-26: "constant bombardment with pop-ups is
 * very annoying"; "Build in 1, 2, 3 for shift"). A Feature (`unitInfo` in features.ts) with three ways:
 *
 * - right (the default): a right-click opens the card; it stays until the next press, Escape or answer.
 * - slow: the card opens once the mouse has rested on a unit for REST_MS.
 * - shift: the card shows under the mouse only while Shift is held.
 *
 * Touch is not handled here: holding a unit 0.5 s opens its card, as always. Used by the Field
 * (FieldView.tsx) and the Allied Drop's Mecha (AllyDrop.tsx).
 */

import type { UnitInfoMode } from "./features.js";

/** How long the mouse rests before the card opens ("slow"), or the first-time hint shows ("right"). */
export const REST_MS = 700;
/** The mouse still rests while it moves no further than this many pixels. */
const REST_PX = 6;

const isMac = typeof navigator !== "undefined" && /Mac/.test(navigator.platform ?? "");
/** A right-click (on a Mac also Ctrl + click). */
export const isRightPress = (e: { button: number; ctrlKey: boolean }): boolean => e.button === 2 || (isMac && e.button === 0 && e.ctrlKey);

export interface MouseInfoOptions {
  mode: () => UnitInfoMode;
  /** Show the card of `k` (undefined: none). `asked`: opened by a right-click, so shown even where hovering shows nothing. */
  show: (k: string | undefined, asked: boolean) => void;
  /** The mouse has rested on `k` in "right" mode (the first-time hint). */
  rest?: (k: string) => void;
}

export class MouseInfo {
  private at: string | undefined;
  private shown: string | undefined;
  private pinned = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private from = { x: 0, y: 0 };

  constructor(private readonly o: MouseInfoOptions) {}

  private set(k: string | undefined, pinned = false): void {
    if (k === this.shown && pinned === this.pinned) return;
    this.shown = k;
    this.pinned = pinned;
    this.o.show(k, pinned);
  }

  /** The mouse is over `k` (undefined: over nothing with a card). */
  over(k: string | undefined, x: number, y: number, shift: boolean): void {
    const mode = this.o.mode();
    const moved = k !== this.at || Math.hypot(x - this.from.x, y - this.from.y) > REST_PX;
    this.at = k;
    if (mode === "shift") return this.set(shift ? k : undefined);
    if (mode === "slow" && this.shown !== undefined) {
      if (this.shown === k) return;
      this.set(undefined);
    }
    if (!moved) return;
    clearTimeout(this.timer);
    this.from = { x, y };
    if (k === undefined) return;
    this.timer = setTimeout(() => (this.o.mode() === "slow" ? this.set(k) : this.o.rest?.(k)), REST_MS);
  }

  /** A right-click on `k`: opens its card, or closes it when it is the one open. */
  right(k: string | undefined): void {
    clearTimeout(this.timer);
    if (this.o.mode() !== "right") return;
    if (k === undefined || (this.pinned && this.shown === k)) this.set(undefined);
    else this.set(k, true);
  }

  /** Shift went down or up. */
  shift(down: boolean): void {
    if (this.o.mode() === "shift") this.set(down ? this.at : undefined);
  }

  /** Any other press, Escape, a drag: the card goes. */
  close(): void {
    clearTimeout(this.timer);
    this.set(undefined);
  }

  /** The board changed: a card opened by a right-click goes, one under the mouse stays. */
  changed(): void {
    if (this.pinned) this.close();
  }

  /**
   * Listen to the page. `hit` says what a press is on: undefined when it is not this board's
   * business, else the thing under it (`k` undefined: nothing with a card there).
   */
  listen(hit: (e: MouseEvent) => { k: string | undefined } | undefined): () => void {
    const down = (e: PointerEvent) => {
      const h = e.pointerType === "mouse" && isRightPress(e) ? hit(e) : undefined;
      if (h) this.right(h.k);
      else this.close();
    };
    const menu = (e: MouseEvent) => {
      if (hit(e)) e.preventDefault(); // the browser's own menu
    };
    const keyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") this.close();
      else if (e.key === "Shift" && !e.repeat) this.shift(true);
    };
    const keyUp = (e: KeyboardEvent) => e.key === "Shift" && this.shift(false);
    const blur = () => this.shift(false);
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("contextmenu", menu);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => {
      clearTimeout(this.timer);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("contextmenu", menu);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
    };
  }
}

const HINT_KEY = "aphelion5.infoHint";
export const INFO_HINT = "Right-click a unit to read its card.";
/** True once per browser: the hint has not been shown, and no card was ever opened by a right-click. */
export function takeInfoHint(): boolean {
  try {
    if (localStorage.getItem(HINT_KEY)) return false;
    localStorage.setItem(HINT_KEY, "1");
    return true;
  } catch {
    return false; // storage blocked: better never than every time
  }
}
