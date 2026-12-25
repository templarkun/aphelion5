/**
 * The light on sectors that can be chosen, are aimed at or would be touched (FieldView.tsx `drawGlow`):
 * a soft halo that follows the tile's own outline, and motes of light. The halo is painted once into a
 * picture for the corners chosen (features.ts); after that every tile costs a few small sprites, so a board
 * full of lit sectors stays as cheap as before. Looks only.
 */

import { Container, Sprite, Texture } from "pixi.js";
import { features, hexOutline } from "./features.js";

type Kind = "halo" | "well" | "dot";
/** The tile's corner radius inside a picture 2 wide. */
const IN = 0.62;
const PX = 256;

function paint(kind: Kind): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = kind === "dot" ? 64 : PX;
  const g = c.getContext("2d")!;
  const m = c.width / 2;
  if (kind === "dot") {
    const r = g.createRadialGradient(m, m, 0, m, m, m);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.22, "rgba(255,255,255,0.75)");
    r.addColorStop(0.5, "rgba(255,255,255,0.2)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, c.width, c.width);
    return c;
  }
  const at = hexOutline(m, m, m * IN);
  const way = () => {
    g.beginPath();
    for (let i = 0; i < at.length; i += 2) g[i ? "lineTo" : "moveTo"](at[i]!, at[i + 1]!);
    g.closePath();
  };
  g.lineJoin = "round";
  if (kind === "halo") {
    // Light that is strongest on the edge and dies away on both sides, further outside than in.
    for (let i = 16; i >= 1; i--) {
      way();
      g.strokeStyle = `rgba(255,255,255,${0.018 + 0.05 * (1 - i / 17) ** 2})`;
      g.lineWidth = m * 0.036 * i;
      g.stroke();
    }
    // Inside it is held back, so that the unit's own picture stays clear.
    g.globalCompositeOperation = "destination-out";
    way();
    g.clip();
    const r = g.createRadialGradient(m, m, 0, m, m, m * IN);
    r.addColorStop(0, "rgba(0,0,0,1)");
    r.addColorStop(0.7, "rgba(0,0,0,0.8)");
    r.addColorStop(1, "rgba(0,0,0,0.1)");
    g.fillStyle = r;
    g.fillRect(0, 0, c.width, c.width);
    return c;
  }
  // The well: the face of the tile, lit from its edge inwards.
  way();
  g.clip();
  const r = g.createRadialGradient(m, m, m * 0.05, m, m, m * IN);
  r.addColorStop(0, "rgba(255,255,255,0.12)");
  r.addColorStop(0.6, "rgba(255,255,255,0.3)");
  r.addColorStop(1, "rgba(255,255,255,0.95)");
  g.fillStyle = r;
  g.fillRect(0, 0, c.width, c.width);
  return c;
}

export class Glows {
  readonly view = new Container();
  private pool: Sprite[] = [];
  private n = 0;
  private tex = new Map<string, Texture>();

  constructor() {
    this.view.eventMode = "none";
  }
  begin(): void {
    this.n = 0;
  }
  end(): void {
    for (let i = this.n; i < this.pool.length && this.pool[i]!.visible; i++) this.pool[i]!.visible = false;
  }
  private put(kind: Kind, x: number, y: number, w: number, colour: number, alpha: number): void {
    if (alpha < 0.01) return;
    const key = kind === "dot" ? kind : `${kind}:${features().corners}`;
    let t = this.tex.get(key);
    if (!t) this.tex.set(key, (t = Texture.from(paint(kind), true)));
    let s = this.pool[this.n];
    if (!s) {
      s = new Sprite(t);
      s.anchor.set(0.5);
      s.blendMode = "add";
      this.pool.push(s);
      this.view.addChild(s);
    }
    this.n++;
    if (s.texture !== t) s.texture = t;
    s.visible = true;
    s.position.set(x, y);
    s.width = s.height = w;
    s.tint = colour;
    s.alpha = Math.min(1, alpha);
  }
  /** Light round the edge of a tile whose corners are `r` from its middle. */
  halo(x: number, y: number, r: number, colour: number, alpha: number): void {
    this.put("halo", x, y, (r * 2) / IN, colour, alpha);
  }
  /** Light on its face. */
  well(x: number, y: number, r: number, colour: number, alpha: number): void {
    this.put("well", x, y, (r * 2) / IN, colour, alpha);
  }
  mote(x: number, y: number, r: number, colour: number, alpha: number): void {
    this.put("dot", x, y, r * 2, colour, alpha);
  }
  destroy(): void {
    this.view.destroy({ children: true });
    for (const t of this.tex.values()) t.destroy(true);
  }
}
