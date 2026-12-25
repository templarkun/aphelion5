/**
 * The tilted board (a Feature, designer 2026-12-25). The board's far edge leans away from the player.
 * Two kinds of places:
 *   board places: where a thing lies on the flat board (`cx`, `cy` and `centre()` in FieldView.tsx). All
 *     that FieldView draws in the board's own layers (root, aura, glow, fx, drag) uses these: the layers
 *     are drawn as one picture that is then laid down tilted, so it lands right by itself;
 *   screen places: where it is seen, in the Field's own CSS pixels. Everything outside those layers (page
 *     canvases, pop-ups, flying chips) uses these: `place(key)`, or `data-sectors` / `data-choosable`.
 * Flat board: both are the same. No rule, nothing saved.
 */

export interface Place {
  /** The sector's middle as seen, in the Field's own CSS pixels. */
  x: number;
  y: number;
  /** A tile's size there (centre to corner across; rows further away are smaller). */
  s: number;
  /** Height over width of something lying on the board there (1 = flat). */
  f: number;
}

interface Board {
  /** The Field's size, the board's middle and its width and height as laid out flat, a tile's size. */
  w: number;
  h: number;
  x: number;
  y: number;
  bw: number;
  bh: number;
  size: number;
  sectors: Map<string, [number, number]>;
}
let board: Board = { w: 1, h: 1, x: 0, y: 0, bw: 1, bh: 1, size: 40, sectors: new Map() };
/** The angle now, the one chosen in Features (radians), and who needs the board flat at the moment. */
let now = 0;
let rest = 0;
let holds = 0;

/** How long the board takes to lie down or lean back, ms. */
export const TILT_MS = 350;
/** The camera's distance, in board lengths: smaller = stronger perspective. */
const FAR = 2.2;

export const setBoard = (b: Board): void => void (board = b);
export const setTilt = (angle: number): void => void (rest = angle);
/** The board's angle now, in radians (0 = flat). */
export const tiltAngle = (): number => now;
/** The angle it is going to: the chosen one, or 0 while a celebration needs it flat. */
export const tiltGoal = (): number => (holds > 0 ? 0 : rest);
export const isFlat = (): boolean => now === 0;

const heard = new Set<() => void>();
/** Called when somebody needs the board flat, or no longer (the Field may be resting: it must wake). */
export function onTiltHold(f: () => void): () => void {
  heard.add(f);
  return () => void heard.delete(f);
}

/** Keeps the board flat (a celebration that starts from the flat board) until the returned function is called. */
export function holdFlat(): () => void {
  let on = true;
  holds++;
  for (const f of heard) f();
  return () => {
    if (!on) return;
    on = false;
    holds--;
    for (const f of heard) f();
  };
}

/** One step towards the goal; `dt` in ms (Infinity: at once). Answers whether it moved. */
export function stepTilt(dt: number): boolean {
  const goal = tiltGoal();
  if (now === goal) return false;
  const by = (Math.max(rest, now, 0.1) * dt) / TILT_MS;
  now = Math.abs(goal - now) <= by ? goal : now + Math.sign(goal - now) * by;
  return true;
}

/** The view at an angle: how much bigger the board is drawn so that it still fills the Field, and where its middle goes. */
function view(a: number): { sin: number; cos: number; d: number; fit: number; oy: number } {
  const b = board;
  const [sin, cos] = [Math.sin(a), Math.cos(a)];
  const d = FAR * Math.max(b.bw, b.bh);
  const half = b.bh / 2;
  const [far, near] = [d / (d + half * sin), d / (d - half * sin)];
  const [top, foot] = [-half * cos * far, half * cos * near];
  const fit = a === 0 ? 1 : Math.min(1.12, (b.w * 0.98) / Math.max(1, b.bw * near), (b.h * 0.98) / Math.max(1, foot - top), Math.max(b.w / b.bw, b.h / b.bh));
  return { sin, cos, d, fit, oy: b.y - ((top + foot) / 2) * fit };
}

/** A board place as seen on the screen. */
export function toScreen(x: number, y: number, a = now): { x: number; y: number; k: number; f: number } {
  if (a === 0) return { x, y, k: 1, f: 1 };
  const v = view(a);
  const dy = y - board.y;
  const s = v.d / Math.max(v.d * 0.2, v.d - dy * v.sin);
  return { x: board.x + (x - board.x) * s * v.fit, y: v.oy + dy * v.cos * s * v.fit, k: s * v.fit, f: v.cos * s };
}

/** The board place under a point of the screen. */
export function toBoard(x: number, y: number, a = now): { x: number; y: number } {
  if (a === 0) return { x, y };
  const v = view(a);
  const q = (y - v.oy) / v.fit;
  const dy = (q * v.d) / (v.d * v.cos + q * v.sin);
  const s = v.d / (v.d - dy * v.sin);
  return { x: board.x + (x - board.x) / (s * v.fit), y: board.y + dy };
}

/** Where a sector is seen now. */
export function place(key: string, a = now): Place | undefined {
  const c = board.sectors.get(key);
  if (!c) return undefined;
  const p = toScreen(c[0], c[1], a);
  return { x: p.x, y: p.y, s: board.size * p.k, f: p.f };
}

/** The part of the board's plane seen in the Field: what must be drawn before it is laid down tilted. */
export function seenPart(a = now): { x: number; y: number; w: number; h: number } {
  const c = [toBoard(0, 0, a), toBoard(board.w, 0, a), toBoard(0, board.h, a), toBoard(board.w, board.h, a)];
  const x = Math.floor(Math.min(...c.map((p) => p.x)));
  const y = Math.floor(Math.min(...c.map((p) => p.y)));
  return { x, y, w: Math.ceil(Math.max(...c.map((p) => p.x))) - x, h: Math.ceil(Math.max(...c.map((p) => p.y))) - y };
}
