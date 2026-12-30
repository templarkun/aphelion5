/**
 * The Animations gallery on the Command Deck (designer 2026-12-01; screen only, no rule): every intro,
 * outro and mission celebration (gallery.ts `GALLERY`) as a card with a small moving preview (three
 * pictures of the real film, art/gallery/, made by `npm run build:gallery`). Pressing a card plays it
 * full screen (App.tsx); when it ends, or is skipped, the player is back here where they left off.
 * Opened by the clapperboard button in the briefing's top bar, beside Features.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Clapperboard, Clock, Crosshair, Film, Flag, Gem, Play, Trophy, Zap } from "lucide-react";
import type { GameData } from "../../data/index.js";
import type { PreviewOmega } from "../celebrate/previewBoards.js";
import { GALLERY, shotsOf, type GalleryItem, type GallerySection } from "./gallery.js";
import { sheetRules, thumbsOf } from "./galleryThumbs.js";
import { PageShell } from "./PageShell.js";
import { playSelect } from "./soundHooks.js";

/** What the player picked to see an item with: the Company (outros' colours) and the mission a win is played on. */
export interface GalleryChoice {
  company: string;
  winOn: PreviewOmega;
}

const ICON: Record<string, typeof Film> = { intros: Clapperboard, victory: Trophy, loss: Flag, wins: Gem, kills: Crosshair, salvage: Gem, effects: Zap };
const WIN_ON: PreviewOmega[] = ["Alpha", "Beta", "Gamma", "Salvage"];

export function AnimationsPage({
  data,
  onBack,
  onPlay,
  busy,
}: {
  data: GameData;
  onBack: () => void;
  onPlay: (item: GalleryItem, choice: GalleryChoice) => void;
  /** An animation is playing over the page: the previews stop meanwhile. */
  busy?: boolean;
}) {
  const companies = data.companies.companies;
  const [company, setCompany] = useState(companies[0]!.id);
  const [winOn, setWinOn] = useState<PreviewOmega>("Alpha");
  const [here, setHere] = useState(GALLERY[0]!.id);
  const total = GALLERY.reduce((n, s) => n + s.items.length, 0);
  const scroller = useRef<HTMLDivElement>(null);

  // The chip of the section in view lights up as the page scrolls.
  useEffect(() => {
    const root = scroller.current?.closest(".bf-scroll");
    if (!root || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (es) => {
        const top = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setHere((top.target as HTMLElement).dataset.gallerySection!);
      },
      { root, rootMargin: "0px 0px -60% 0px" },
    );
    root.querySelectorAll("[data-gallery-section]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const jump = (id: string) => {
    playSelect();
    setHere(id);
    scroller.current?.querySelector(`[data-gallery-section="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const play = (it: GalleryItem) => {
    playSelect();
    onPlay(it, { company, winOn });
  };

  // The pictures' sheets: in the page only while the gallery is.
  const rules = useMemo(sheetRules, []);
  return (
    <PageShell id="animations" title="Animations" sub={`${total} intros, outros, celebrations and gameplay effects · press one to play it`} onBack={onBack}>
      <div ref={scroller} className={`ag mx-auto max-w-6xl ${busy ? "ag-busy" : ""}`} data-busy={busy ? "1" : undefined}>
        <style>{rules}</style>
        <nav className="ag-nav" aria-label="Animation groups">
          {GALLERY.map((s) => {
            const Icon = ICON[s.id] ?? Film;
            return (
              <button key={s.id} type="button" className="ag-chip" aria-current={here === s.id ? "true" : undefined} data-gallery-jump={s.id} onClick={() => jump(s.id)}>
                <Icon size={15} /> <span>{s.title}</span> <b>{s.items.length}</b>
              </button>
            );
          })}
        </nav>
        {GALLERY.map((s) => (
          <Section key={s.id} s={s}>
            {(s.id === "victory" || s.id === "loss") && companies.length > 1 && (
              <Segmented label="Company colours" value={company} options={companies.map((c) => ({ id: c.id, label: c.name }))} onPick={setCompany} attr="company" />
            )}
            {s.id === "wins" && <Segmented label="Played on" value={winOn} options={WIN_ON.map((o) => ({ id: o, label: o === "Salvage" ? "Salvage" : `Eliminate ${o}` }))} onPick={(v) => setWinOn(v as PreviewOmega)} attr="win-on" />}
            <Cards items={s.items} onPlay={play} />
          </Section>
        ))}
        <p className="ag-foot">Every new animation is added here the round it is made.</p>
      </div>
    </PageShell>
  );
}

function Section({ s, children }: { s: GallerySection; children: React.ReactNode }) {
  const Icon = ICON[s.id] ?? Film;
  return (
    <section className="ag-section bf-panel" data-gallery-section={s.id}>
      <header className="ag-head">
        <span className="ag-icon" aria-hidden="true">
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="ag-title">
            {s.title} <span className="ag-count">{s.items.length}</span>
          </h2>
          <p className="ag-sub">{s.sub}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

function Segmented({ label, value, options, onPick, attr }: { label: string; value: string; options: { id: string; label: string }[]; onPick: (id: string) => void; attr: string }) {
  return (
    <div className="ag-seg" role="radiogroup" aria-label={label}>
      <span className="ag-seg-label">{label}</span>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} {...{ [`data-${attr}`]: o.id }} onClick={() => (playSelect(), onPick(o.id))}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The cards of a section, a small heading wherever the group changes. */
function Cards({ items, onPlay }: { items: GalleryItem[]; onPlay: (it: GalleryItem) => void }) {
  const groups: { group: string | undefined; items: GalleryItem[] }[] = [];
  for (const it of items) {
    const last = groups[groups.length - 1];
    if (last && last.group === it.group) last.items.push(it);
    else groups.push({ group: it.group, items: [it] });
  }
  return (
    <>
      {groups.map((g, i) => (
        <div key={i}>
          {g.group && <h3 className="ag-group">{g.group}</h3>}
          <div className="ag-grid">
            {g.items.map((it) => (
              <Card key={it.id} it={it} onPlay={onPlay} />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function Card({ it, onPlay }: { it: GalleryItem; onPlay: (it: GalleryItem) => void }) {
  const pics = thumbsOf(it.id);
  // Each card's flipbook starts at its own moment, so the page does not blink all at once.
  const phase = (hash(it.id) % 1000) / 1000;
  return (
    <button type="button" className="ag-card" data-anim-play={it.id} data-shots={shotsOf(it).join(",")} data-kind={it.play.kind} onClick={() => onPlay(it)} title={it.note} aria-label={`Play ${it.name}`}>
      <span className="ag-thumb" data-frames={pics.length} style={{ "--ag-delay": `${(-phase * 4.8).toFixed(2)}s` } as CSSProperties}>
        {pics.length ? pics.map((p, i) => <span key={i} aria-hidden="true" className={`ag-frame ag-f${i + 1} ag-s${p.sheet}`} style={{ backgroundPosition: p.position }} />) : <span className="ag-empty" aria-hidden="true" />}
        <span className="ag-play" aria-hidden="true">
          <Play size={22} fill="currentColor" />
        </span>
        {it.tag && <span className="ag-tag">{it.tag}</span>}
        <span className="ag-time">
          <Clock size={11} /> {it.seconds < 10 ? it.seconds.toFixed(1) : Math.round(it.seconds)} s
        </span>
      </span>
      <span className="ag-name">{it.name}</span>
      <span className="ag-note">{it.note}</span>
    </button>
  );
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
