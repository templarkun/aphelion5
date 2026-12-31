/**
 * The Soundbooth (designer 2026-12-25 / 2026-12-29; Developer mode; docs/next-sessions.md item 14):
 * every sound heard while playing, with every version to listen to and every place it is used. On each card:
 * louder or quieter, versions off, another sound in its place, a note. The game on this device follows at once
 * (soundChoices.ts); "Copy my changes" gives the text for Claude, who makes them permanent.
 * Opened beside Animations on the Command Deck, and from the game's Menu.
 *
 * Step 2: the picture area of a card plays the real effects that use the sound, live on a small Field (BoothStage.tsx);
 * a version pressed meanwhile is heard in the animation. A kill, win, milestone or the gate fills the screen as in a game
 * (`onFilm`) and comes back here. Cards with nothing to show (music, ambience, buttons) play the sound with a wave of light.
 */

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeftRight, AudioLines, Copy, Crosshair, Flag, Flame, Gem, Layers, MousePointerClick, Move, Music, Play, Radar, Rocket, RotateCcw, Search, Square, Volume2, VolumeX, Waves, Zap } from "lucide-react";
import type { GameData } from "../../data/index.js";
import { type Demo, DEMOS } from "../battle/demos.js";
import { warmBattle } from "../battle/stage.js";
import { SoundSettings } from "../SoundSettings.js";
import { BOOTH, BOOTH_CARDS, type BoothCard, type BoothGroup, type BoothKind } from "../soundBooth.js";
import { cardChanged, chosen, choicesText, DB_MAX, DB_MIN, isOn, loudness, onSoundChoices, resetChoices, setLoudness, setNote, setOn, setSwap, type SoundChoices, soundChoices } from "../soundChoices.js";
import { onPlayed, playFile, setAudition, SOUNDS } from "../sound.js";
import { BoothStage } from "./BoothStage.js";
import { GALLERY_ITEMS, type GalleryItem } from "./gallery.js";
import { PageShell } from "./PageShell.js";
import { playSelect } from "./soundHooks.js";

const ICON: Record<BoothKind, typeof Play> = {
  flagship: Rocket, shots: Crosshair, moves: Move, units: Zap, tiles: Layers, energy: Flame, overload: Radar, setup: Flag, buttons: MousePointerClick, bass: Waves, celebrations: Gem, music: Music, ambience: AudioLines,
};
const HUE: Record<BoothKind, string> = {
  flagship: "56 189 248", shots: "251 113 133", moves: "94 234 212", units: "250 204 21", tiles: "129 140 248", energy: "251 146 60", overload: "248 113 113", setup: "125 211 252", buttons: "186 230 253", bass: "167 139 250", celebrations: "252 211 77", music: "192 132 252", ambience: "110 231 183",
};
/** Short names, so that all the chips fit. */
const CHIP: Record<BoothKind, string> = {
  flagship: "Flagship", shots: "Units firing", moves: "Movement", units: "Units", tiles: "Tiles", energy: "Energy", overload: "Overload", setup: "Setup", buttons: "Buttons", bass: "Bass", celebrations: "Celebrations", music: "Music", ambience: "Ambience",
};
const EFFECTS = BOOTH.map((g) => ({ title: g.title, cards: g.cards.filter((c) => !c.pieces) })).filter((g) => g.cards.length);
const TITLE = new Map(BOOTH_CARDS.map((c) => [c.id, c.title]));

/** One sound at a time: which card and which file is heard now. */
interface Heard {
  card: string;
  file: string;
}
/** The card whose animation plays: which of its effects, how often it was started, and the version asked for. */
interface Live {
  card: string;
  at: number;
  turn: number;
  file?: string | undefined;
}
/** The gameplay effects of a card, played on its small Field. */
const demosOf = (x: BoothCard): Demo[] => {
  const ids = [...new Set(x.places.flatMap((p) => p.fx ?? []))].filter((id) => id.startsWith("fx-"));
  return ids.flatMap((id) => DEMOS.find((d) => `fx-${d.id}` === id) ?? []);
};
/** What fills the screen: a celebration by its piece, or the gate. */
const filmOf = (fx: string): GalleryItem | undefined => GALLERY_ITEMS.find((it) => it.id === fx || (it.play.kind === "kill" && it.play.piece === fx) || (it.play.kind === "win" && it.play.win === fx));

export function SoundboothPage({ data, onBack, backLabel, onCopy, onFilm, busy }: { data: GameData; onBack: () => void; backLabel?: string; onCopy: (text: string) => void; onFilm: (it: GalleryItem) => void; /** A film plays over the page. */ busy: boolean }) {
  const [c, setC] = useState<SoundChoices>(soundChoices());
  useEffect(() => onSoundChoices(() => setC(soundChoices())), []);
  const [here, setHere] = useState<string>(BOOTH[0]!.id);
  const [find, setFind] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [sure, setSure] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const [heard, setHeard] = useState<Heard | undefined>();
  const playing = useRef<ReturnType<typeof playFile> | undefined>(undefined);
  const stop = useCallback(() => {
    playing.current?.stop();
    playing.current = undefined;
    setHeard(undefined);
  }, []);
  useEffect(() => () => playing.current?.stop(), []);
  // The effects' shaders are made ready while the page is read, not at the first press.
  useEffect(() => warmBattle(), []);
  const [live, setLive] = useState<Live | undefined>();
  const [only, setOnly] = useState(false);
  /** The card whose film plays over the page. */
  const [film, setFilm] = useState<string | undefined>();
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) setFilm(undefined);
    wasBusy.current = busy;
  }, [busy]);
  const judged = live?.card ?? film;
  useLayoutEffect(() => {
    setAudition(judged ? { id: judged, file: live?.file, only } : undefined);
    return () => setAudition(undefined);
  }, [judged, live?.file, only]);
  // The card lights up the moment its sound starts in the animation, and shows which version it was.
  useEffect(() => {
    if (!live) return;
    let t = 0;
    const x = BOOTH_CARDS.find((b) => b.id === live.card)!;
    const off = onPlayed((file, s) => {
      if (!x.files.some((f) => f.file === file) && !chosen(x.id, SOUNDS).files.includes(file)) return;
      setHeard({ card: x.id, file });
      window.clearTimeout(t);
      t = window.setTimeout(() => setHeard(undefined), s * 1000);
    });
    return () => (off(), window.clearTimeout(t), setHeard(undefined));
  }, [live?.card]);
  const show = useCallback((x: BoothCard, change?: Partial<Live>) => {
    playing.current?.stop();
    playing.current = undefined;
    setLive((v) => ({ card: x.id, at: 0, turn: 0, ...(v?.card === x.id ? { ...v, turn: v.turn + 1 } : {}), ...change }));
  }, []);
  const hide = useCallback(() => setLive(undefined), []);
  const play = useRef(onFilm);
  play.current = onFilm;
  const toFilm = useCallback((x: BoothCard, fx: string) => {
    const it = filmOf(fx);
    if (!it) return;
    playing.current?.stop();
    setLive(undefined);
    setFilm(x.id);
    // (The gate says nothing when it is over.)
    if (it.play.kind === "gate") window.setTimeout(() => setFilm((f) => (f === x.id ? undefined : f)), 4000);
    play.current(it);
  }, []);
  const flipOnly = useCallback(() => setOnly((v) => !v), []);
  // The loudness turned while a sound plays is heard in it.
  useEffect(() => playing.current?.turn(), [c]);

  /** Plays one file, or (no file) what the game would play here: one of the versions left on, at random. */
  const lastOne = useRef("");
  const listen = useCallback((card: BoothCard, file?: string) => {
    setLive(undefined);
    playing.current?.stop();
    let f = file;
    if (!f) {
      const all = card.pieces ? card.files.map((x) => x.file).filter(isOn) : chosen(card.id, SOUNDS).files;
      const from = all.length > 1 ? all.filter((x) => x !== lastOne.current) : all;
      f = from[Math.floor(Math.random() * from.length)];
    }
    if (!f) return setHeard(undefined);
    lastOne.current = f;
    const mine = f;
    const own = card.files.some((x) => x.file === mine);
    const volume = () => card.level * (card.pieces ? loudness(mine) : own ? loudness(card.id) : chosen(card.id, SOUNDS).volume);
    const p = playFile(mine, volume, () => {
      if (playing.current === p) {
        playing.current = undefined;
        setHeard(undefined);
      }
    });
    playing.current = p;
    setHeard({ card: card.id, file: mine });
  }, []);

  const changed = useMemo(() => BOOTH_CARDS.filter((x) => cardChanged(x, c)), [c]);
  useEffect(() => {
    if (!changed.length) setOnlyChanged(false);
  }, [changed.length]);
  const words = find.trim().toLowerCase();
  const shown = useMemo(
    () =>
      BOOTH.map((g) => ({
        ...g,
        cards: g.cards.filter((x) => (!onlyChanged || changed.includes(x)) && (!words || [x.title, x.id, ...x.places.flatMap((p) => [p.text, ...(p.names ?? [])]), ...x.files.map((f) => f.name)].join(" ").toLowerCase().includes(words))),
      })).filter((g) => g.cards.length),
    [onlyChanged, words, changed],
  );

  // The chip of the group in view lights up as the page scrolls.
  const groupIds = shown.map((g) => g.id).join(",");
  useEffect(() => {
    const root = scroller.current?.closest(".bf-scroll");
    if (!root || typeof IntersectionObserver === "undefined") return;
    // What still peeks out behind the chips (one row or two) is not in view.
    const chips = root.querySelector<HTMLElement>(".ag-nav")?.offsetHeight ?? 54;
    const io = new IntersectionObserver(
      (es) => {
        const top = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setHere((top.target as HTMLElement).dataset.boothGroup!);
      },
      { root, rootMargin: `-${chips + 6}px 0px -60% 0px` },
    );
    root.querySelectorAll("[data-booth-group]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [groupIds]);
  // On a narrow screen the row of chips slides along with it.
  useEffect(() => {
    const chip = scroller.current?.querySelector<HTMLElement>(`[data-booth-jump="${here}"]`);
    const nav = chip?.parentElement;
    if (chip && nav) nav.scrollTo({ left: chip.offsetLeft - nav.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, [here]);
  const jump = (id: string) => {
    setHere(id);
    scroller.current?.querySelector(`[data-booth-group="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <PageShell id="soundbooth" title="Soundbooth" sub={`${BOOTH_CARDS.length} sounds of the game and where each is used · developer tool`} onBack={onBack} {...(backLabel ? { backLabel } : {})}>
      <div ref={scroller} className="sb mx-auto max-w-6xl">
        <nav className="ag-nav" aria-label="Sound groups">
          {shown.map((g) => {
            const Icon = ICON[g.id];
            return (
              <button key={g.id} type="button" className="ag-chip" aria-current={here === g.id ? "true" : undefined} data-booth-jump={g.id} onClick={() => (playSelect(), jump(g.id))}>
                <Icon size={15} /> <span>{CHIP[g.id]}</span> <b>{g.cards.length}</b>
              </button>
            );
          })}
        </nav>
        <section className="sb-top bf-panel">
          <div>
            <p className="sb-how">Press a picture to see the sound in its animation, live as in the game; a celebration's name plays it full screen. Your changes are heard in the game at once, on this device only. When you are happy, press “Copy my changes” and send Claude the text to make them permanent.</p>
            <label className="sb-find">
              <Search size={16} aria-hidden="true" />
              <input type="search" value={find} placeholder="Find a sound or a place" aria-label="Find a sound or a place" data-booth-find onChange={(e) => setFind(e.target.value)} />
            </label>
          </div>
          <div>
            <SoundSettings className="bf-sound" />
            <label className="sb-only">
              <input type="checkbox" checked={only} onChange={flipOnly} data-booth-only-sound /> In an animation, play only its card's sound
            </label>
          </div>
        </section>
        {shown.map((g) => (
          <Group key={g.id} g={g}>
            {g.cards.map((x) => (
              <Card key={x.id} x={x} kind={g.id} c={c} heard={heard?.card === x.id ? heard.file : undefined} listen={listen} stop={stop} data={data} live={live?.card === x.id ? live : undefined} only={only} show={show} hide={hide} toFilm={toFilm} flipOnly={flipOnly} />
            ))}
          </Group>
        ))}
        {!shown.length && <p className="ag-foot">No sound found.</p>}
        {changed.length > 0 && (
          <div className="sb-bar" role="region" aria-label="Your changes" data-booth-changed={changed.length}>
            <b>{changed.length === 1 ? "1 sound changed" : `${changed.length} sounds changed`}</b>
            <span className="flex-1" />
            <button type="button" className="sb-btn" aria-pressed={onlyChanged} onClick={() => setOnlyChanged((v) => !v)} data-action="booth-only">
              {onlyChanged ? "Show all" : "Show them"}
            </button>
            <button type="button" className="sb-btn" onClick={() => (sure ? (resetChoices(), setSure(false)) : setSure(true))} onBlur={() => setSure(false)} data-action="booth-reset">
              <RotateCcw size={15} /> {sure ? "Press again to reset all" : "Reset"}
            </button>
            <button type="button" className="sb-btn sb-main" onClick={() => onCopy(choicesText(BOOTH_CARDS, c))} data-action="booth-copy">
              <Copy size={15} /> Copy my changes
            </button>
          </div>
        )}
      </div>
    </PageShell>
  );
}

function Group({ g, children }: { g: BoothGroup; children: React.ReactNode }) {
  const Icon = ICON[g.id];
  return (
    <section className="ag-section bf-panel" data-booth-group={g.id} style={{ "--sb": HUE[g.id] } as CSSProperties}>
      <header className="ag-head">
        <span className="ag-icon" aria-hidden="true">
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="ag-title">
            {g.title} <span className="ag-count">{g.cards.length}</span>
          </h2>
          {g.sub && <p className="ag-sub">{g.sub}</p>}
        </div>
      </header>
      <div className="sb-grid">{children}</div>
    </section>
  );
}

const saidDb = (db: number) => (db === 0 ? "As made" : `${db > 0 ? "+" : "−"}${Math.abs(db)} dB`);

function Loudness({ id, db, label }: { id: string; db: number; label: string }) {
  return (
    <span className="sb-loud">
      <Volume2 size={15} aria-hidden="true" />
      <input type="range" min={DB_MIN} max={DB_MAX} step={1} value={db} aria-label={`Loudness: ${label}`} aria-valuetext={saidDb(db)} data-booth-loud={id} onChange={(e) => setLoudness(id, Number(e.target.value))} />
      <button type="button" className="sb-db" disabled={db === 0} title="Back to as made" onClick={() => setLoudness(id, 0)}>
        {saidDb(db)}
      </button>
    </span>
  );
}

const Card = memo(
  function Card({ x, kind, c, heard, listen, stop, data, live, only, show, hide, toFilm, flipOnly }: {
    x: BoothCard;
    kind: BoothKind;
    c: SoundChoices;
    heard: string | undefined;
    listen: (card: BoothCard, file?: string) => void;
    stop: () => void;
    data: GameData;
    live: Live | undefined;
    only: boolean;
    show: (x: BoothCard, change?: Partial<Live>) => void;
    hide: () => void;
    toFilm: (x: BoothCard, fx: string) => void;
    flipOnly: () => void;
  }) {
    const demos = useMemo(() => demosOf(x), [x]);
    const Icon = ICON[kind];
    const on = x.files.filter((f) => !c.off.includes(f.file)).length;
    const swap = c.swap[x.id];
    const changed = cardChanged(x, c);
    const [writing, setWriting] = useState(false);
    const note = c.note[x.id] ?? "";
    const silent = !swap && on === 0;
    // While the animation plays a version pressed is heard in it; else by itself.
    const version = (file: string) => (live ? show(x, { file }) : heard === file ? stop() : listen(x, file));
    return (
      <article className="sb-card" data-booth-card={x.id} data-changed={changed ? "1" : undefined} data-live={live ? "1" : undefined}>
        {live ? (
          <BoothStage data={data} demos={demos} at={live.at} turn={live.turn} version={x.files.find((f) => f.file === live.file)?.name} only={only} heard={!!heard} onAt={(at) => show(x, { at })} onAgain={() => show(x)} onAnyVersion={() => show(x, { file: undefined })} onOnly={flipOnly} onClose={hide} />
        ) : (
        <button type="button" className="sb-stage" data-stage={x.places.flatMap((p) => p.fx ?? []).join(" ")} data-on={heard ? "1" : undefined} data-shows={demos.length || undefined} disabled={silent && !heard && !demos.length} onClick={() => (demos.length ? show(x) : heard ? stop() : listen(x))} aria-label={demos.length ? `Show ${x.title} in the game` : heard ? `Stop ${x.title}` : `Play ${x.title} as in the game`}>
          <span className="sb-glow" aria-hidden="true" />
          <Icon className="sb-mark" size={44} strokeWidth={1.4} aria-hidden="true" />
          <span className="sb-wave" aria-hidden="true">
            {WAVE.map((h, i) => (
              <i key={i} style={{ "--h": h, animationDelay: `${-((i * 0.37) % 1.1).toFixed(2)}s` } as CSSProperties} />
            ))}
          </span>
          <span className="sb-go" aria-hidden="true">
            {demos.length ? <Play size={18} fill="currentColor" /> : silent ? <VolumeX size={18} /> : heard ? <Square size={15} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </span>
        </button>
        )}
        <div className="sb-body">
          <h3 className="sb-name">
            {x.title}
            {silent && <em>silent in the game</em>}
            {changed && (
              <button type="button" className="sb-undo" onClick={() => resetChoices([x.id, ...x.files.map((f) => f.file)])} data-action="booth-reset-card" aria-label={`Reset ${x.title}`} title="Reset this sound">
                <RotateCcw size={14} />
              </button>
            )}
          </h3>
          <ul className="sb-places">
            {x.places.map((p) => (
              <li key={p.text}>
                {p.text}
                {p.names && (
                  <span className="sb-films">
                    {p.names.map((n, i) => (
                      <button key={n} type="button" onClick={() => toFilm(x, p.fx![i]!)} data-booth-film={p.fx![i]} title="Play it full screen, with your changes">
                        <Play size={10} fill="currentColor" aria-hidden="true" /> {n}
                      </button>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {x.pieces ? (
            <ul className="sb-pieces">
              {x.files.map((f) => (
                <li key={f.file} data-off={c.off.includes(f.file) ? "1" : undefined}>
                  <Version f={f} c={c} heard={heard === f.file} onPlay={() => (heard === f.file ? stop() : listen(x, f.file))} wide />
                  <Loudness id={f.file} db={c.db[f.file] ?? 0} label={f.name} />
                </li>
              ))}
            </ul>
          ) : (
            <>
              <div className="sb-versions" data-swapped={swap ? "1" : undefined}>
                {x.files.map((f) => (
                  <Version key={f.file} f={f} c={c} heard={heard === f.file} onPlay={() => version(f.file)} />
                ))}
              </div>
              <Loudness id={x.id} db={c.db[x.id] ?? 0} label={x.title} />
              <label className="sb-swap">
                <ArrowLeftRight size={15} aria-hidden="true" />
                <select value={swap ?? ""} aria-label={`Another sound in place of ${x.title}`} data-booth-swap={x.id} onChange={(e) => setSwap(x.id, e.target.value || undefined)}>
                  <option value="">Plays its own sound</option>
                  {swap && !TITLE.has(swap) && <option value={swap}>{swap}</option>}
                  {EFFECTS.map((g) => (
                    <optgroup key={g.title} label={g.title}>
                      {g.cards.filter((o) => o.id !== x.id).map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.title}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </>
          )}
          {note || writing ? (
            <textarea className="sb-note" rows={2} value={note} autoFocus={writing} placeholder="What should be different?" aria-label={`Note on ${x.title}`} data-booth-note={x.id} onChange={(e) => setNote(x.id, e.target.value)} onBlur={() => setWriting(false)} />
          ) : (
            <button type="button" className="sb-add" onClick={() => setWriting(true)} data-action="booth-note">
              Add a note
            </button>
          )}
        </div>
      </article>
    );
  },
  // Only the cards that changed are drawn again.
  (a, b) => a.x === b.x && a.heard === b.heard && a.live === b.live && (a.only === b.only || !b.live) && (a.c === b.c || same(a.x, a.c, b.c)),
);
function same(x: BoothCard, a: SoundChoices, b: SoundChoices): boolean {
  return a.swap[x.id] === b.swap[x.id] && a.note[x.id] === b.note[x.id] && a.db[x.id] === b.db[x.id] && x.files.every((f) => a.db[f.file] === b.db[f.file] && a.off.includes(f.file) === b.off.includes(f.file));
}
const WAVE = [...Array(21).keys()].map((i) => +(0.25 + 0.75 * Math.exp(-(((i - 10) / 5.5) ** 2)) * (0.6 + 0.4 * Math.abs(Math.sin(i * 2.3)))).toFixed(2));

/** One version: play it, switch it on or off. */
function Version({ f, c, heard, onPlay, wide }: { f: { file: string; name: string }; c: SoundChoices; heard: boolean; onPlay: () => void; wide?: boolean }) {
  const on = !c.off.includes(f.file);
  return (
    <span className="sb-ver" data-booth-file={f.file} data-off={on ? undefined : "1"} data-heard={heard ? "1" : undefined}>
      <button type="button" className="sb-ver-play" onClick={onPlay} aria-label={`${heard ? "Stop" : "Play"} ${f.name}`}>
        {heard ? <Square size={11} fill="currentColor" /> : <Play size={12} fill="currentColor" />} {wide ? f.name : f.name.replace("Version ", "")}
      </button>
      <button type="button" className="sb-ver-on" role="switch" aria-checked={on} aria-label={`${f.name} in the game`} title={on ? "In the game: press to switch it off" : "Off: press to bring it back"} onClick={() => setOn(f.file, !on)}>
        {on ? <Volume2 size={14} /> : <VolumeX size={14} />}
      </button>
    </span>
  );
}
