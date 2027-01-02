/**
 * The panels' pictograms (designer 2027-01-02, "Bridge glass"): one set for the Bays, Orders, Modules,
 * the top bar and the panel headings. An action's picture shows a tile (a hexagon) and what happens to
 * it. Each is drawn on 32 x 32 in the colour of its text: `f` a soft fill, `l` a line, `s` a solid mark
 * (panels.css). Energy and unit glyphs are the designer's own pictures, not these.
 */

const hex = (x: number, y: number, r: number): string =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 90);
    return `${i ? "L" : "M"}${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`;
  }).join("") + "z";

const SHAPES = {
  damage: `<path class="f" d="${hex(16, 16, 10)}"/><path class="l" d="${hex(16, 16, 10)}"/><path class="l" d="M16 2v4.5M16 25.5V30M2 16h5.3M24.7 16H30"/><path class="s" d="M16 9.5L17.82 14.18L22.5 16L17.82 17.82L16 22.5L14.18 17.82L9.5 16L14.18 14.18z"/>`,
  move: `<path class="l dash" d="${hex(8.5, 20, 7.5)}"/><path class="f" d="${hex(23.5, 20, 7.5)}"/><path class="l" d="${hex(23.5, 20, 7.5)}"/><path class="l" d="M8 8.5C11 3.5 18 2.5 22.5 7.5M23.2 2.8v5.2h-5.2"/>`,
  look: `<path class="l" d="M5 23.5l11 5.5 11-5.5M5 19.2l11 5.5 11-5.5"/><path class="f" d="M3.5 10.5S8 4 16 4s12.5 6.5 12.5 6.5S24 17 16 17 3.5 10.5 3.5 10.5z"/><path class="l" d="M3.5 10.5S8 4 16 4s12.5 6.5 12.5 6.5S24 17 16 17 3.5 10.5 3.5 10.5z"/><circle class="s" cx="16" cy="10.5" r="2.9"/>`,
  swap: `<path class="f" d="${hex(8.5, 16, 7)}"/><path class="f" d="${hex(23.5, 16, 7)}"/><path class="l" d="${hex(8.5, 16, 7)}"/><path class="l" d="${hex(23.5, 16, 7)}"/><path class="l" d="M9 5.5c4-3.5 10-3.5 14 0M23.3 1.5v4.3H19M23 26.5c-4 3.5-10 3.5-14 0M8.7 30.5v-4.3H13"/>`,
  all: `<path class="f" d="${hex(16, 10.5, 5.2)}"/><path class="f" d="${hex(10.8, 20.2, 5.2)}"/><path class="f" d="${hex(21.2, 20.2, 5.2)}"/><path class="l" d="${hex(16, 10.5, 5.2)}"/><path class="l" d="${hex(10.8, 20.2, 5.2)}"/><path class="l" d="${hex(21.2, 20.2, 5.2)}"/><path class="l" d="M2.5 8.5v-6h6M23.5 2.5h6v6M29.5 23.5v6h-6M8.5 29.5h-6v-6"/>`,
  tick: `<circle class="f" cx="14.5" cy="18.5" r="9.5" /><circle class="l" cx="14.5" cy="18.5" r="9.5" /><path class="l" d="M14.5 13v5.7l3.8 2.3M21.5 11.5l3-3"/><path class="s" d="M26.5 2.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/>`,
  reveal: `<path class="f" d="${hex(16, 18, 10)}"/><path class="l" d="M7.34 13v10L16 28l8.66-5V13"/><path class="l" d="M7.34 13L16 18l8.66-5M16 18v10"/><path class="l" d="M16 3v6.5M8 4.5l2.5 4M24 4.5l-2.5 4"/>`,
  repair: `<path class="f" d="M20.8 4.3a7 7 0 0 0-7 9.1L4.7 22.5a3.4 3.4 0 0 0 4.8 4.8l9.1-9.1a7 7 0 0 0 9.1-7l-4.2 3.4-4.7-1.4-1.4-4.7z"/><path class="l" d="M20.8 4.3a7 7 0 0 0-7 9.1L4.7 22.5a3.4 3.4 0 0 0 4.8 4.8l9.1-9.1a7 7 0 0 0 9.1-7l-4.2 3.4-4.7-1.4-1.4-4.7z"/>`,
  row: `<path class="f" d="${hex(6.5, 16, 5)}"/><path class="f" d="${hex(16, 16, 5)}"/><path class="f" d="${hex(25.5, 16, 5)}"/><path class="l" d="${hex(6.5, 16, 5)}"/><path class="l" d="${hex(16, 16, 5)}"/><path class="l" d="${hex(25.5, 16, 5)}"/><path class="l" d="M3 6.5h26M3 25.5h26"/>`,
  flagship: `<path class="f" d="M16 2.5l5 9v8l6.5 6v3l-8-2h-7l-8 2v-3l6.5-6v-8z"/><path class="l" d="M16 2.5l5 9v8l6.5 6v3l-8-2h-7l-8 2v-3l6.5-6v-8z"/><path class="l" d="M16 10v9"/>`,
  orders: `<path class="f" d="M16 3l11 13-11 13L5 16z"/><path class="l" d="M16 3l11 13-11 13L5 16z"/><path class="l" d="M11.5 17.5L16 13l4.5 4.5M11.5 22L16 17.5l4.5 4.5"/>`,
  modules: `<path class="f" d="M8 8h16v16H8z"/><path class="l" d="M8 8h16v16H8zM12 3.5V8M20 3.5V8M12 24v4.5M20 24v4.5M3.5 12H8M3.5 20H8M24 12h4.5M24 20h4.5"/><path class="s" d="${hex(16, 16, 4)}"/>`,
  mission: `<path class="f" d="M8 4.5h16v9a8 8 0 0 1-16 0z"/><path class="l" d="M8 4.5h16v9a8 8 0 0 1-16 0zM8 7.5H3.5c0 5 1.5 7.5 5.2 8M24 7.5h4.5c0 5-1.5 7.5-5.2 8M16 21.5V27M10.5 27.5h11"/>`,
  heat: `<path class="f" d="M16.5 2.5c1 5.5 8 8.5 8 16a8.5 8.5 0 0 1-17 0c0-4 2.5-5.5 3-9.5 2 1 3 2.8 3.2 5 1.8-2.5 3.2-6.5 2.8-11.5z"/><path class="l" d="M16.5 2.5c1 5.5 8 8.5 8 16a8.5 8.5 0 0 1-17 0c0-4 2.5-5.5 3-9.5 2 1 3 2.8 3.2 5 1.8-2.5 3.2-6.5 2.8-11.5z"/><path class="s" d="M16 18c.5 2 3 2.8 3 5.2a3 3 0 0 1-6 0c0-2.2 2.3-2.7 3-5.2z"/>`,
  energy: `<path class="f" d="${hex(16, 16, 12)}"/><path class="l" d="${hex(16, 16, 12)}"/><path class="l" d="M16 21.5v-11M11.5 14.5L16 10l4.5 4.5"/>`,
  anomaly: `<path class="f" d="M16 3l7 9-7 17-7-17z"/><path class="l" d="M16 3l7 9-7 17-7-17zM9 12h14M6.5 19.5C2.5 21 2 23.5 6 25M25.5 19.5c4 1.5 4.5 4 .5 5.5"/>`,
  other: `<path class="f" d="${hex(16, 16, 12)}"/><path class="l" d="${hex(16, 16, 12)}"/><path class="s" d="M16 9.5L17.82 14.18L22.5 16L17.82 17.82L16 22.5L14.18 17.82L9.5 16L14.18 14.18z"/>`,
  undo: `<path class="l" d="M11.5 5.5L5 12l6.5 6.5M5.5 12H19a7.5 7.5 0 0 1 0 15h-7"/>`,
  full: `<path class="l" d="M5 11.5V5h6.5M20.5 5H27v6.5M27 20.5V27h-6.5M11.5 27H5v-6.5"/>`,
  menu: `<path class="l" d="M5 9h22M5 16h22M5 23h13"/>`,
};

export type PictoName = keyof typeof SHAPES;

export function Pictogram({ name, className = "" }: { name: PictoName; className?: string }) {
  return <svg className={`nx nx-${name} ${className}`} viewBox="0 0 32 32" aria-hidden dangerouslySetInnerHTML={{ __html: SHAPES[name] }} />;
}

/** The picture of an ability, an Order or a Module, found from the words on its card. */
export function pictoFor(text: string): PictoName {
  const hurts = /damage|destroy/i.test(text);
  if (/anomaly/i.test(text)) return "anomaly";
  if (/tick|mortar|feedback/i.test(text)) return "tick";
  if (/horizontal row/i.test(text)) return "row";
  if (/all units|every /i.test(text) && hurts) return "all";
  if (/^(\[\w+\] )?reveal/i.test(text)) return "reveal";
  if (/look/i.test(text)) return "look";
  if (/swap/i.test(text)) return "swap";
  if (/remove .*damage|repair/i.test(text)) return "repair";
  if (hurts) return "damage";
  if (/move|teleport/i.test(text)) return "move";
  if (/reveal/i.test(text)) return "reveal";
  if (/energy/i.test(text)) return "energy";
  return "other";
}
