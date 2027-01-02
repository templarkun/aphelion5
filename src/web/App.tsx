/**
 * The full interface (spec "Screen and controls", stage 8). The engine
 * decides everything; this file only shows the state and the current
 * question, and turns clicks and taps into answers.
 */

import { AllyDrop, allyDropUnit } from "./AllyDrop.js";
import { dropLive, retireLive, withLive } from "./briefing/stats/live.js";
import { isWide } from "./wide.js";
import { CrashGuard } from "./Crash.js";
import { lookAskOf, StackPicker, stackAskOf } from "./StackPicker.js";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { sectorLine, tokenText } from "../cli/text.js";
import type { GameData } from "../data/index.js";
import { alertedUnits } from "../engine/alerts.js";
import { bayAbilities, noUnitToTarget, orders } from "../engine/command.js";
import { describe, level, sectorState, unitType, sectorKeys, sectorOf, strength, tile, unitDef } from "../engine/field.js";
import { moduleCost, moduleDef, payable, xWouldBeZero } from "../engine/modules.js";
import { type Anchor, PopCard, anchorOf } from "./PopCard.js";
import { ENERGY_PER_COLOUR } from "../engine/rules.js";
import type { Answer, Option, Question } from "../engine/questions.js";
import { Briefing } from "./briefing/Briefing.js";
import { shadersEarly } from "./shaderAhead.js";
import { tokenProgram } from "./tokenLights.js";
import { Auras } from "./auras.js";
import { AlertLights } from "./alertLights.js";
import { expeditionLog } from "./briefing/content.js";
import { StatsPage } from "./briefing/stats/StatsPage.js";
import { FeaturesPage } from "./briefing/FeaturesPage.js";
import { SoundboothPage } from "./briefing/SoundboothPage.js";
import { AnimationsPage } from "./briefing/AnimationsPage.js";
import type { GalleryItem } from "./briefing/gallery.js";
import type { GalleryChoice } from "./briefing/AnimationsPage.js";
import { CampaignEditor } from "./briefing/editor/CampaignEditor.js";
import { FilmFps } from "./film/FilmFps.js";
import { filmsByName } from "./film/films.js";
import { IntroSequence } from "./briefing/IntroSequence.js";
import { applyLoadout } from "./briefing/launch.js";
import { type IntroMode, introMode } from "./briefing/prefs.js";
import { briefStyle, STYLES } from "./briefing/styles/index.js";
import { warmKills } from "./celebrate/hd/play.js";
import { GateHost, runGate } from "./briefing/Gate.js";
import { MissionIntro, MissionIntroPreview } from "./briefing/MissionIntro.js";
import { hasOutro, OutroPreview, VictoryOutro } from "./outro/VictoryOutro.js";
import { MissionPrep, prepKind } from "./briefing/MissionPrep.js";
import { type Game, type SaveFile, canUndo, playAnswer, readSave, replayGame, startGame, toSave, undo } from "../engine/save.js";
import { type GameState, type Profile, emptyProfile } from "../engine/state.js";
import { gameData } from "./data.js";
import { FieldView } from "./FieldView.js";
import { type DragKind, type DragPlan, type Affects, abilityTargets, actionAffects, mechaDragPlan, m03TapTargets, m01Targets } from "./drag.js";
import { newEvents } from "../engine/events.js";
import { clearReserveHeld, energyFlights, flagshipRepaired, paidShown, reserveFlights, trophyFlights, useReserveHeld } from "./flyers.js";
import { type ModPlan, normalise, planAnswer, planInfo } from "./modulePlan.js";
import { Flame, HeatBar, type ModPop, ModuleCard, ModulePops } from "./Modules.js";
import { AnomalyStrip } from "./Anomalies.js";
import { FlareEnergyChips } from "./FlareEnergy.js";
import { type PickFoot, type PickItem, UnitPicks } from "./UnitPicks.js";
import { RowBubbles } from "./RowBubbles.js";
import { UnitGlyph, UnitText } from "./UnitGlyph.js";
import { seenInSector } from "./seen.js";
import { EndOverload } from "./EndOverload.js";
import { FlagshipDamage } from "./FlagshipDamage.js";
import { Fps } from "./Fps.js";
import { MissionBar, missionName } from "./Mission.js";
import { UpgradeSheet } from "./UpgradeSheet.js";
import { AskBubble, AskOptions, type AskOption, PointBubbles, Sockets } from "./FieldAsk.js";
import { askText, plainSectors, sectorsIn, sourceName, sourceOf, verbOf } from "./askWords.js";
import { HudIcon } from "./HudIcon.js";
import { revealAsk } from "./revealAsk.js";
import { type BayView, type DragApi, type DropTarget, FlagshipDock, type Layout, OverhaulButton, type OrderView, orderWord, useAbilityPress } from "./Flagship.js";
import { download, loadSave, pickFile, writeSave } from "./idbStore.js";
import { MotionSettings } from "./MotionSettings.js";
import { SoundSettings } from "./SoundSettings.js";
import { NowPlaying } from "./NowPlaying.js";
import { isStill, speedFactor } from "./motion.js";
import { features, onFeatures } from "./features.js";
import { markOf } from "./markOf.js";
import { TurnUnit } from "./TurnUnit.js";
import { isRightPress } from "./unitInfo.js";
import { holdMusic, setMusicMode } from "./music.js";
import { sfx } from "./sound.js";
import { FeaturesMenu } from "./FeaturesMenu.js";
import { FullscreenButton } from "./FullscreenButton.js";
import { type WinShow, winOf } from "./celebrate/detect.js";
import { MissionWin, type Shake } from "./celebrate/MissionWin.js";
import { CelebrationSkip } from "./celebrate/CelebrationSkip.js";
import { EffectPreview } from "./battle/EffectPreview.js";
import { CelebrationPreview } from "./celebrate/CelebrationPreview.js";
import { previewBoards, type PreviewWhat } from "./celebrate/previewBoards.js";
import type { SessionView } from "../engine/session.js";

const today = () => new Date().toISOString().slice(0, 10);
const PHASE: Record<GameState["phase"], string> = {
  setup: "Game setup",
  preparation: "Mission Preparation",
  command: "Command phase",
  overload: "OVERLOAD",
  overloadEnd: "Overload End",
  missionEnd: "Mission End",
  gameEnd: "Game End",
};

/** Flagship layout by screen width (designer 2026-11-08): A wide, B medium, C narrow (Bays on the Field). */
function useLayout(): Layout {
  const pick = (): Layout => (typeof window === "undefined" ? "A" : window.innerWidth >= 1280 ? "A" : window.innerWidth >= 900 ? "B" : "C");
  const [l, setL] = useState<Layout>(pick);
  useEffect(() => {
    const f = () => setL(pick());
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return l;
}

function useDark(): boolean {
  const q = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : undefined;
  const [dark, setDark] = useState(q?.matches ?? false);
  useEffect(() => {
    if (!q) return;
    const f = () => setDark(q.matches);
    q.addEventListener("change", f);
    return () => q.removeEventListener("change", f);
  }, [q]);
  return dark;
}

/** True while `on`, and for a while after: a score's last chord rings out before the game's music starts. */
function useRingOut(on: boolean, after = 2000): boolean {
  const [held, setHeld] = useState(on);
  if (on && !held) setHeld(true);
  useEffect(() => {
    if (on || !held) return;
    const t = window.setTimeout(() => setHeld(false), after);
    return () => window.clearTimeout(t);
  }, [on, held, after]);
  return on || held;
}
const noFilms = () => isStill() || speedFactor() === 0;

export function App() {
  const data = useMemo(() => gameData(), []);
  const [profile, setProfile] = useState<Profile>(emptyProfile());
  const [game, setGame] = useState<Game | undefined>();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [autoAnswer, setAutoAnswer] = useState(true);
  const [inMenu, setInMenu] = useState(true);
  const [box, setBox] = useState<TextBoxProps | undefined>();
  // The intro plays over the screen when the page opens: the chosen style's long one on a first visit, then its short one.
  const [intro, setIntro] = useState<IntroMode>(() => introMode(briefStyle().id));
  // The Field's big shaders, prepared while the player is in the briefing (designer 2026-12-28: lag on a Reveal); not under the intro film.
  useEffect(() => {
    if (intro !== "off") return;
    const id = setTimeout(() => void shadersEarly(() => [tokenProgram(), new Auras().programOf(), new AlertLights().programOf()]), 400);
    return () => clearTimeout(id);
  }, [intro]);
  // An outro looked at from System options (made-up numbers; no game is touched).
  // A page over the briefing: statistics and achievements, or the Campaign editor (Developer tools).
  const [page, setPage] = useState<"stats" | "features" | "animations" | "editor" | undefined>();
  // The Soundbooth (Developer mode; designer 2026-12-29): over the Command Deck or over the game.
  const [booth, setBooth] = useState(false);
  const [outroPreview, setOutroPreview] = useState<{ campaign: string; company: string; outro: string; gallery?: boolean } | undefined>();
  // An intro or a Mission intro played from the Animations gallery (designer 2026-12-01).
  const [introPreview, setIntroPreview] = useState<{ style: string; first?: true | undefined } | undefined>();
  filmsByName(!!(outroPreview?.gallery || introPreview));
  const [missionIntroPreview, setMissionIntroPreview] = useState<{ state: GameState; first?: true | undefined } | undefined>();
  // A mission celebration played from the Animations gallery (a made-up Field; no game is touched).
  /** A gameplay effect shown from the Animations gallery (designer 2026-12-25). */
  const [effectPreview, setEffectPreview] = useState<{ company: string; id: string } | undefined>();
  const [celebPreview, setCelebPreview] = useState<{ company: string; what: PreviewWhat } | undefined>();
  // The browser check plays "a kill, then the win in one answer", which has no gallery card, through this.
  useEffect(() => {
    (window as { __previewCelebration?: (what: PreviewWhat) => void }).__previewCelebration = (what) => setCelebPreview({ company: data.companies.companies[0]!.id, what });
  }, [data]);
  // A mission playtest from the Campaign editor (designer 2026-11-27): its own data and game, never saved.
  const [playtest, setPlaytest] = useState<{ data: GameData; game: Game } | undefined>();
  const [ptNotice, setPtNotice] = useState<string | undefined>();

  useEffect(() => {
    void loadSave().then((f) => {
      if (f?.note) setError(f.note);
      if (f) {
        setProfile(f.profile);
        setAutoAnswer(f.settings.autoAnswer);
        if (f.game) {
          try {
            setGame(replayGame(data, f.game.start, f.game.answers));
            setInMenu(false);
          } catch (e) {
            setError(`The saved game could not be loaded: ${(e as Error).message}`);
          }
        }
      }
      setLoaded(true);
    });
  }, [data]);

  // The Command Deck plays the main theme (music.ts); an outro played from the gallery has its own sound.
  const onDeck = !playtest && (!game || inMenu);
  // So does an intro that has a score: the theme comes in as its last chord fades.
  // The short intro has the end of the same score; the theme waits until it has rung out (designer 2026-12-24).
  const shortScore = useRingOut(intro === "short" && !noFilms() && !!briefStyle().intro.burn);
  const introOver = !(intro !== "off" && briefStyle().intro.sound) && !shortScore;
  // The Soundbooth is silent but for the sound listened to.
  const quiet = !introOver || booth;
  useLayoutEffect(() => holdMusic(quiet), [quiet]);
  const missionPreviewScore = useRingOut(!!missionIntroPreview);
  const introScore = (intro === "full" && !!briefStyle().intro.sound) || (!!introPreview && !!STYLES.find((s) => s.id === introPreview.style)?.intro.sound);
  const deckQuiet = !!outroPreview || introScore || shortScore || missionPreviewScore;
  useEffect(() => {
    if (onDeck) setMusicMode(deckQuiet ? "off" : "menu");
  }, [onDeck, deckQuiet]);

  function persist(g: Game | undefined, p: Profile): void {
    void writeSave(toSave(g, p, autoAnswer));
  }

  function update(g: Game, base: Profile = profile): void {
    const ended = g.view.status === "stopped" && g.view.state.ending !== undefined;
    // Round 29: the statistics follow the game after every Mission End (stats/live.ts).
    const p = ended ? dropLive(g.view.state.profile) : withLive(base, g);
    if (p !== profile) setProfile(p);
    setGame(g);
    persist(g, p);
  }

  function loadFile(f: SaveFile): void {
    setError(f.note);
    setProfile(f.profile);
    if (f.game) {
      update(replayGame(data, f.game.start, f.game.answers), f.profile);
      setInMenu(false);
    } else persist(undefined, f.profile);
  }

  if (!loaded) return <div className="splash">Loading…</div>;
  return (
    <>
      {screen()}
      {box && <TextBox {...box} onClose={() => setBox(undefined)} />}
      {intro !== "off" && <IntroSequence key={intro} mode={intro} onDone={() => setIntro("off")} />}
      {page === "stats" && <StatsPage data={data} profile={profile} onBack={() => setPage(undefined)} />}
      {page === "features" && <FeaturesPage data={data} onBack={() => setPage(undefined)} />}
      {page === "animations" && <AnimationsPage data={data} onBack={() => setPage(undefined)} onPlay={playFromGallery} busy={!!(outroPreview || celebPreview || introPreview || missionIntroPreview || effectPreview)} />}
      {booth && (
        <SoundboothPage
          data={data}
          onFilm={boothFilm}
          busy={!!celebPreview}
          onBack={() => setBooth(false)}
          {...(onDeck ? {} : { backLabel: "Game" })}
          onCopy={(text) => setBox({ title: "My sound changes", hint: "Copy this text and paste it to Claude, who makes the changes permanent. When they are in the game, press Reset here, or they would count twice.", text, fileName: `aphelion5-sounds-${today()}.txt`, type: "text/plain" })}
        />
      )}
      {page === "editor" && !playtest && (
        <CampaignEditor
          data={data}
          profile={profile}
          onBack={() => setPage(undefined)}
          onPlaytest={(pt, ch) => {
            const seed = Math.floor(Math.random() * 1e9);
            const g0 = startGame(pt.data, { seed, date: today(), developerMode: true, autoAnswer, profile: structuredClone(profile), playtest: { mission: pt.mission, points: ch.points } });
            const g = applyLoadout(pt.data, g0, { campaign: pt.campaign.prefix, company: ch.company, freshness: ch.freshness, expansions: ch.expansions, developerMode: true, seed });
            setPtNotice(undefined);
            setPlaytest({ data: pt.data, game: g });
          }}
        />
      )}
      {outroPreview && <OutroPreview data={data} campaign={outroPreview.campaign} company={outroPreview.company} outro={outroPreview.outro} returnTo={outroPreview.gallery ? "Gallery" : undefined} onClose={() => setOutroPreview(undefined)} />}
      {introPreview && <IntroSequence key={`preview-${introPreview.style}`} mode="full" styleId={introPreview.style} first={introPreview.first} preview onDone={() => setIntroPreview(undefined)} />}
      {missionIntroPreview && <MissionIntroPreview data={data} state={missionIntroPreview.state} first={missionIntroPreview.first} onClose={() => setMissionIntroPreview(undefined)} />}
      {celebPreview && <CelebrationPreview key={`${celebPreview.what.kind}:${celebPreview.what.omega}:${celebPreview.what.piece}:${celebPreview.company}`} data={data} company={celebPreview.company} what={celebPreview.what} onClose={() => setCelebPreview(undefined)} />}
      {effectPreview && <EffectPreview data={data} company={effectPreview.company} id={effectPreview.id} onClose={() => setEffectPreview(undefined)} />}
      <GateHost />
      <FilmFps />
    </>
  );

  /** The Soundbooth's celebrations and the gate: over its page, and back to it. */
  function boothFilm(it: GalleryItem): void {
    playFromGallery(it, { company: data.companies.companies[0]!.id, winOn: "Alpha" });
  }

  /** The Animations gallery's cards: each plays over the gallery and gives it back when it ends. */
  function playFromGallery(it: GalleryItem, ch: GalleryChoice): void {
    const pl = it.play;
    if (pl.kind === "intro") setIntroPreview({ style: pl.style, first: pl.first });
    else if (pl.kind === "outro") setOutroPreview({ campaign: data.campaigns[0]!.prefix, company: ch.company, outro: pl.outro, gallery: true });
    else if (pl.kind === "kill") setCelebPreview({ company: ch.company, what: { kind: "kill", omega: pl.omega, piece: pl.piece, label: it.name } });
    else if (pl.kind === "win") setCelebPreview({ company: ch.company, what: { kind: "win", omega: ch.winOn, win: pl.win, label: it.name } });
    else if (pl.kind === "effect") setEffectPreview({ company: ch.company, id: pl.effect });
    else if (pl.kind === "missionIntro") {
      const b = previewBoards(data, ch.company, "Alpha");
      if (b) setMissionIntroPreview({ state: b.start, first: pl.first });
    } else if (pl.kind === "gate") runGate({ title: "APHELION 5", sub: "Command deck", first: !!pl.first, onMid: () => {} });
  }

  function screen() {
  if (playtest) {
    const pd = playtest.data;
    const pg = playtest.game;
    const set = (g: Game) => setPlaytest({ data: pd, game: g });
    return (
      <CrashGuard>
        <GameScreen
          data={pd}
          game={pg}
          notice={ptNotice}
          onAnswer={(answers) => {
            let g = pg;
            for (const a of answers) {
              const r = playAnswer(pd, g, a);
              if (r.result.status === "illegal" || r.result.status === "blocked") {
                if (g !== pg) set(g);
                return setPtNotice(`${r.result.status === "illegal" ? "Not allowed" : "Not available"}: ${r.result.reason}`);
              }
              g = r.game;
            }
            setPtNotice(undefined);
            set(g);
          }}
          onUndo={() => {
            const g = undo(pd, pg);
            if (g) set(g);
          }}
          canUndo={() => canUndo(pd, pg)}
          onExport={() => setPtNotice("A playtest is not saved.")}
          onExportLog={() =>
            setBox({
              title: "Export log",
              hint: "Everything that happened in this playtest, with rule sections.",
              text: pg.view.state.log.map((e) => `${e.text}${e.rule ? `  [${e.rule}]` : ""}`).join("\n"),
              fileName: `aphelion5-playtest-log-${today()}.txt`,
              type: "text/plain",
            })
          }
          // Back to the editor, its draft and mission as they were (designer 2026-11-27).
          onLeave={() => setPlaytest(undefined)}
          onSoundbooth={() => setBooth(true)}
        />
      </CrashGuard>
    );
  }
  const resumable = game !== undefined && game.view.state.ending === undefined;
  if (!game || inMenu)
    return (
      <Briefing
        data={data}
        profile={profile}
        onContinue={resumable ? () => setInMenu(false) : undefined}
        autoAnswer={autoAnswer}
        setAutoAnswer={setAutoAnswer}
        error={error}
        onReplayIntro={() => setIntro("full")}
        onStats={() => setPage("stats")}
        onFeatures={() => setPage("features")}
        onAnimations={() => setPage("animations")}
        onEditor={() => setPage("editor")}
        onSoundbooth={() => setBooth(true)}
        onLaunch={(l) => {
          // The compiled loadout answers the engine's setup questions (7.1); the Threat screen comes next (7.2 step 3).
          setError(undefined);
          // A game still under way is left for this one: its statistics join the history (stats/live.ts).
          const p0 = retireLive(profile);
          update(applyLoadout(data, startGame(data, { seed: l.seed, date: today(), developerMode: l.developerMode, autoAnswer, profile: p0 }), l), p0);
          setInMenu(false);
        }}
        onImport={async () => {
          try {
            const f = await pickFile();
            if (f) loadFile(f);
          } catch (e) {
            setError(`That file could not be loaded: ${(e as Error).message}`);
          }
        }}
        onPaste={() =>
          setBox({
            title: "Paste a save",
            hint: "Paste the text of a save (from Export save → Copy) and press Load.",
            onLoad: (text) => {
              try {
                loadFile(readSave(text));
                setBox(undefined);
              } catch (e) {
                return `That text could not be loaded: ${(e as Error).message}`;
              }
            },
          })
        }
      />
    );
  return (
    <CrashGuard>
    <GameScreen
      data={data}
      game={game}
      notice={notice}
      onAnswer={(answers) => {
        // Several answers in a row (a facing kept by the next click, then that click).
        let g = game;
        for (const a of answers) {
          const r = playAnswer(data, g, a);
          if (r.result.status === "illegal" || r.result.status === "blocked") {
            if (g !== game) update(g);
            return setNotice(`${r.result.status === "illegal" ? "Not allowed" : "Not available"}: ${r.result.reason}`);
          }
          g = r.game;
        }
        setNotice(undefined);
        update(g);
      }}
      onUndo={() => {
        const g = undo(data, game);
        if (!g) return setNotice("Cannot undo: new hidden information appeared since your last answer.");
        setNotice("Undone.");
        update(g);
      }}
      canUndo={() => canUndo(data, game)}
      onExport={() =>
        setBox({
          title: "Export save",
          hint: "The whole game and your Company sheets. Copy the text and keep it (or send it with a bug report); Paste a save on the start screen loads it again.",
          text: JSON.stringify(toSave(game, profile, autoAnswer)),
          fileName: `aphelion5-save-${today()}.json`,
        })
      }
      onExportLog={() =>
        setBox({
          title: "Export log",
          hint: "Everything that happened this game, with rule sections.",
          text: game.view.state.log.map((e) => `${e.text}${e.rule ? `  [${e.rule}]` : ""}`).join("\n"),
          fileName: `aphelion5-log-${today()}.txt`,
          type: "text/plain",
        })
      }
      onSoundbooth={() => setBooth(true)}
      onLeave={() => {
        // A finished game leaves nothing to continue; one in progress stays saved.
        if (game.view.state.ending) {
          setGame(undefined);
          persist(undefined, game.view.state.profile);
        }
        setInMenu(true);
      }}
    />
    </CrashGuard>
  );
  }
}

// ---------------------------------------------------------------------------

interface TextBoxProps {
  title: string;
  hint: string;
  /** Text to show and copy; absent = an empty box to paste into. */
  text?: string;
  fileName?: string;
  type?: string;
  /** Paste mode: returns an error message, or nothing when it worked. */
  onLoad?: (text: string) => string | void;
}

/** Copy or paste a save or log as text: the published page cannot start downloads. */
function TextBox(p: TextBoxProps & { onClose: () => void }) {
  const [value, setValue] = useState(p.text ?? "");
  const [msg, setMsg] = useState<string | undefined>();
  const area = useRef<HTMLTextAreaElement>(null);
  const copy = () => {
    const select = () => {
      area.current?.select();
      setMsg("Selected: press Ctrl+C (or Cmd+C) to copy.");
    };
    try {
      navigator.clipboard.writeText(value).then(() => setMsg("Copied."), select);
    } catch {
      select();
    }
  };
  return (
    <div className="textbox-back" onClick={(e) => e.target === e.currentTarget && p.onClose()}>
      <section className="textbox card" role="dialog" aria-label={p.title}>
        <h2>{p.title}</h2>
        <p className="small">{p.hint}</p>
        <textarea id="textbox-text" ref={area} value={value} readOnly={!p.onLoad} onChange={(e) => setValue(e.target.value)} spellCheck={false} />
        {msg && <p className="small">{msg}</p>}
        <div className="row">
          {p.onLoad ? (
            <button className="primary" disabled={!value.trim()} onClick={() => setMsg(p.onLoad!(value) ?? undefined)}>
              Load
            </button>
          ) : (
            <>
              <button className="primary" onClick={copy}>
                Copy
              </button>
              {p.fileName && <button onClick={() => void download(p.fileName!, value, p.type).then(setMsg)}>Download file</button>}
            </>
          )}
          <button onClick={p.onClose}>Close</button>
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------

interface GameProps {
  data: GameData;
  game: Game;
  notice?: string | undefined;
  onAnswer: (answers: Answer[]) => void;
  onUndo: () => void;
  canUndo: () => boolean;
  onExport: () => void;
  onExportLog: () => void;
  onLeave: () => void;
  onSoundbooth?: () => void;
}

/** State that starts afresh with every new question (no flash of the old value, no lost clicks). */
function usePerQuestion<T>(q: Question | undefined, initial: T): [T, (x: T | ((old: T) => T)) => void] {
  const [box, setBox] = useState<{ q: Question | undefined; v: T }>({ q, v: initial });
  const value = box.q === q ? box.v : initial;
  const set = (x: T | ((old: T) => T)) =>
    setBox((b) => {
      const old = b.q === q ? b.v : initial;
      return { q, v: typeof x === "function" ? (x as (o: T) => T)(old) : x };
    });
  return [value, set];
}

/** The things on the screen a shortcut of the action menu can belong to. */
interface Actors {
  units: Map<string, Option[]>;
  sectors: Map<string, Option[]>;
  modules: Map<number, Option>;
  bays: Map<string, Option>;
  orders: Map<string, Option>;
  game: Map<string, Option>;
}

function actorsOf(q: Question | undefined): Actors | undefined {
  if (q?.kind !== "option" || !q.shortcuts) return undefined;
  const a: Actors = { units: new Map(), sectors: new Map(), modules: new Map(), bays: new Map(), orders: new Map(), game: new Map() };
  for (const o of q.shortcuts) {
    const t = o.on;
    if (!t) continue;
    if (t.kind === "unit") a.units.set(t.id, [...(a.units.get(t.id) ?? []), o]);
    else if (t.kind === "sector") a.sectors.set(t.key, [...(a.sectors.get(t.key) ?? []), o]);
    else if (t.kind === "module") a.modules.set(t.id, o);
    else if (t.kind === "bay") a.bays.set(t.ability, o);
    else if (t.kind === "order") a.orders.set(t.id, o);
    else a.game.set(o.id, o);
  }
  return a;
}

interface Popup {
  x: number;
  y: number;
  title: string;
  options: Option[];
  note?: string | undefined;
  /** A second button that changes the pop-up instead of answering (the next row through a sector). */
  next?: { label: string; go: () => void } | undefined;
  /** Its one option commits a selection (shown as the main button). */
  commit?: boolean;
  /** The unit or sector it belongs to. */
  at?: string | undefined;
}

interface Confirm {
  title: string;
  text: string;
  yes: string;
  danger?: boolean;
  onYes: () => void;
}

function GameScreen(p: GameProps) {
  // A tap on any button of the game screen clicks (sound.ts; the sliders and menus that play their own sound are left out).
  useEffect(() => {
    const onClick = (ev: MouseEvent) => {
      const b = (ev.target as Element | null)?.closest?.("button, [role=button]");
      if (b && b.closest(".game") && !b.closest(".sound-set") && !b.matches(".claim")) sfx("tap");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  const { data, game: realGame } = p;
  const real = realGame.view;
  const realQ = real.status === "question" ? real.question : undefined;
  // The mission celebrations (designer 2026-11-20, src/web/celebrate/). The kill plays on the Field by
  // itself (FieldView); the win is found here, in the answer that won the mission (8.2): until it has
  // played, the board stays as it was when the mission was won and the next screen (the Upgrade sheet,
  // the next mission's preparation, the outro) waits.
  const [winSeen, setWinSeen] = useState(realGame);
  const [win, setWin] = useState<WinShow | undefined>();
  // The objective's Trophies the Mission bar holds back while they fly in (the win's first moment).
  const [hold, setHold] = useState(0);
  if (winSeen !== realGame) {
    setWinSeen(realGame);
    const w = winOf(data, winSeen, realGame);
    setWin(w);
    setHold(w ? w.fresh : 0);
  }
  const [killOn, setKillOn] = useState(false);
  const [skipAll, setSkipAll] = useState(0);
  const shakeRef = useRef<Shake | undefined>(undefined);
  const shake = useMemo<Shake>(() => (k, now) => shakeRef.current?.(k, now), []);
  const winView = useMemo<SessionView | undefined>(() => (win ? { status: "stopped", state: win.state, phase: "missionEnd", session: real.session } : undefined), [win]); // eslint-disable-line react-hooks/exhaustive-deps
  // A facing question (3.7) has no list: rotate buttons sit on the unit. The screen already shows
  // what comes next with the facing shown; the next click keeps that facing and then counts.
  // If keeping it would show new hidden information, a Done button keeps it instead.
  const faceQ = realQ?.kind === "option" && realQ.facing ? realQ : undefined;
  const [turn, setTurn] = usePerQuestion<number>(realQ, faceQ?.facing?.start ?? 0);
  const faceAnswer: Answer | undefined = faceQ ? { kind: "option", value: String(turn) } : undefined;
  const ahead = useMemo(() => (faceAnswer ? playAnswer(data, realGame, faceAnswer) : undefined), [data, realGame, turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const aheadOk =
    ahead !== undefined &&
    ahead.result.status !== "illegal" &&
    ahead.result.status !== "blocked" &&
    ahead.game.view.status === "question" &&
    !ahead.game.view.question.facing &&
    ahead.game.view.state.hiddenInfo === real.state.hiddenInfo;
  // Everything below works from the game as it is once the facing shown is kept (bug fix 2026-11-21:
  // drags, M_01's targets, Heat Wave and the other actions were worked out from the game before the
  // facing answer and sent without it, so they found nothing or were ignored, and the game got stuck).
  const game = aheadOk ? ahead.game : realGame;
  const onAnswer = (as: Answer[]) => p.onAnswer(aheadOk && faceAnswer ? [faceAnswer, ...as] : as);
  const v = winView ?? (aheadOk ? ahead.game.view : real);
  const send = (a: Answer) => onAnswer([a]);
  // A Module run from its selection (designer 2026-11-08): its X, Overclock and extra payment
  // were set on pop-ups before the run, so those questions are answered by the plan, never shown.
  const planRef = useRef<ModPlan | undefined>(undefined);
  if (realQ && actorsOf(realQ)) planRef.current = undefined;
  const planQ = planRef.current && realQ ? planAnswer(realQ, planRef.current) : undefined;
  useEffect(() => {
    if (planQ) p.onAnswer([planQ]);
  }, [realQ]); // eslint-disable-line react-hooks/exhaustive-deps
  const [menuOpen, setMenuOpen] = useState(false);
  // The Upgrade sheet (designer 2026-11-09, step 4): open while Mission End asks for upgrades; after
  // the last point it stays (with Continue) so its effects can finish.
  const [upOpenState, setUpOpen] = useState(false);
  // Round 25 (designer 2026-11-21): the sheet opens in the same picture as the win ends; before, the
  // Field showed the upgrade question's bubbles for a moment first.
  const upOpen = upOpenState || (!win && !!realQ?.upgrade);
  // Music (designer 2026-12-19, music.ts): the theme on the preparation screens, waves on the Field,
  // the Overload pool during an Overload, none while an outro plays (it has its own sound).
  const outroOn = !realQ && hasOutro(real.state) && !upOpen && !win;
  useLayoutEffect(() => {
    // Not while the win celebration plays: the sheet opens after it.
    if (win) return;
    if (realQ?.upgrade) setUpOpen(true);
    else if (real.state.phase === "command" || real.state.phase === "overload") setUpOpen(false);
  }, [realQ, real.state.phase, win]);
  const [barH, setBarH] = useState(48);
  // The Heat bar (designer 2026-11-08): long when the top bar has room, else a short bubble.
  const barRef = useRef<HTMLElement>(null);
  const [shortBar, setShortBar] = useState(false);
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const fit = () => {
      setBarH(el.getBoundingClientRect().height);
      setShortBar(false);
      requestAnimationFrame(() => barRef.current && setShortBar(barRef.current.scrollWidth > barRef.current.clientWidth + 1));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [real.state.settings.heatModule]);
  const layout = useLayout();
  const [feats, setFeats] = useState(features());
  useEffect(() => onFeatures(() => setFeats(features())), []);
  // A Bay or Order being dragged: its targets light up on the Field.
  const [abilityDrag, setAbilityDrag] = useState<{ list: DropTarget[]; attack: boolean } | undefined>();
  // Tiles the player just looked at (a Bay, a Module...): a card on the Field until the next answer (play-test 2026-11-08).
  const [look, setLook] = useState<LookTile[] | undefined>();
  const lastState = useRef(real.state);
  useEffect(() => {
    const before = lastState.current;
    lastState.current = real.state;
    if (before === real.state) return;
    clearReserveHeld();
    // An answer that won the mission: the board as it was then; its Trophies fly in when the win starts (MissionWin).
    energyFlights(before, win ? win.state : real.state);
    if (!win) trophyFlights(before, real.state);
    if (flagshipRepaired(before, real.state)) sfx("repair");
    if (!planRef.current) paidShown(undefined);
    const seen = newEvents(before.events, real.state.events).filter((e) => e.kind === "looked");
    setLook(seen.length ? seen.flatMap((e) => (e.kind === "looked" ? e.tiles.map((t) => ({ ...t, rule: e.rule })) : [])) : undefined);
  }, [real.state]);
  const wayAnswers = useRef(new Map<string, Answer[]>());
  const rotate = faceQ
    ? {
        tile: faceQ.facing!.tile,
        facing: turn,
        onTurn: (dir: 1 | -1) => {
          const ids = faceQ.options.map((o) => Number(o.id));
          let f = turn;
          do f = (f + dir + 6) % 6;
          while (!ids.includes(f));
          setTurn(f);
        },
        done: aheadOk ? undefined : () => faceAnswer && p.onAnswer([faceAnswer]),
      }
    : undefined;
  const s = v.state;
  const c = { data, state: s };
  const dark = useDark();
  const held = useReserveHeld();
  // The Reserve colour tapped (round 25, I33): its card, and the Modules it can pay for now lit.
  const [resCard, setResCard] = useState<{ col: "Yellow" | "Red" | "Blue"; at: Anchor } | undefined>();
  const q = v.status === "question" ? v.question : undefined;
  // Selections, a pop-up or a split in progress belong to the question they were made for.
  const [selected, setSelected] = usePerQuestion<string[]>(q, []);
  // The Threat columns of a Mission Preparation (7.2 step 3) are chosen on their own screen (designer 2026-11-14).
  const prepQ = prepKind(q) ? q : undefined;
  // The short mission intro (designer 2026-11-16): once the last Mission Preparation screen is answered, before the Field.
  const [missionIntro, setMissionIntro] = useState<string | undefined>();
  const hadPrep = useRef(false);
  // The 3D mission intro gets ready while the preparation screens are answered (deploy/play.ts).
  useEffect(() => (prepQ && !noFilms() ? warmKills() : undefined), [!prepQ]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (prepQ) hadPrep.current = true;
    else if (hadPrep.current) {
      hadPrep.current = false;
      if (s.phase !== "gameEnd") setMissionIntro(s.mission);
    }
  }, [prepQ, s.mission]); // eslint-disable-line react-hooks/exhaustive-deps
  const musicPhase = real.state.phase;
  // The mission intro has the main intro's sound; the music starts once it has rung out (designer 2026-12-24).
  const introRings = useRingOut((missionIntro === s.mission || (hadPrep.current && !prepQ && s.phase !== "gameEnd")) && !noFilms());
  useEffect(() => {
    setMusicMode(outroOn || introRings ? "off" : musicPhase === "setup" || musicPhase === "preparation" ? "menu" : musicPhase === "overload" || musicPhase === "overloadEnd" ? "overload" : "play");
  }, [outroOn, introRings, musicPhase]);
  // Tiles in the hand put back one by one (V1 Bay 3, Gravity Well; designer 2026-11-16): StackPicker.
  const stackQ = stackAskOf(q, s);
  const lookAsk = !stackQ ? lookAskOf(look, s) : undefined;
  const [stackShow, setStackShow] = useState<{ sector: string; stack: string[] } | undefined>();
  const shownState = useMemo(() => {
    const on = stackQ ?? lookAsk;
    if (!on || !stackShow || stackShow.sector !== on.sector) return s;
    const copy = { ...s, field: { ...s.field, [stackShow.sector]: stackShow.stack } };
    return copy;
  }, [s, stackQ?.sector, lookAsk?.sector, stackShow]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hover, setHover] = useState<string | undefined>();
  // A short message in the information strip (a drop that was not allowed), shown for a few seconds.
  const [note, setNote] = useState<{ text: string; warn: boolean; at: number } | undefined>();
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(undefined), 5000);
    return () => window.clearTimeout(t);
  }, [note]);
  const [showLog, setShowLog] = useState(false);
  const [popup, setPopup] = usePerQuestion<Popup | undefined>(q, undefined);
  const [confirm, setConfirm] = usePerQuestion<Confirm | undefined>(q, undefined);
  // A split answered by clicking things (energy on Modules, damage to Bays or units).
  const [split, setSplit] = usePerQuestion<Record<string, number>>(q, {});
  const pointer = useRef({ x: 0, y: 0 });

  const actors = actorsOf(q);
  // Heat Wave (H5) sits in each Bot's pop-up (designer 2026-11-08): the action and its Bot in one tap.
  const heatWaveOpt = actors?.game.get("heatWave");
  const heatWaveBots = useMemo(() => {
    const out = new Map<string, Answer[]>();
    if (!heatWaveOpt || v !== game.view) return out;
    const first: Answer = { kind: "option", value: heatWaveOpt.id };
    const r = playAnswer(data, game, first);
    if (r.result.status === "illegal" || r.result.status === "blocked") return out;
    const nv = r.game.view;
    if (nv.status === "question" && nv.question.kind === "units") for (const u of nv.question.options) out.set(u, [first, { kind: "units", value: [u] }]);
    else for (const e of newEvents(s.events, nv.state.events)) if (e.kind === "hit") out.set(e.tile, [first]);
    return out;
  }, [data, game, v, heatWaveOpt]); // eslint-disable-line react-hooks/exhaustive-deps
  const answer = (id: string) => {
    setPopup(undefined);
    setConfirm(undefined);
    if (id.startsWith("way:")) return onAnswer(wayAnswers.current.get(id) ?? []);
    if (id.startsWith("heatwave:")) return onAnswer(heatWaveBots.get(id.slice("heatwave:".length)) ?? []);
    // M_01 (designer 2026-11-08): Attack and Move light every target it can walk to (Dark sectors on the way); a tap there plays the steps.
    const m01 = /^mecha:([^:]+):(attack|ability:M_01)$/.exec(id);
    if (m01 && s.tiles[m01[1]!]?.unitId === "M_01" && v === game.view && s.phase === "command") {
      const tile = m01[1]!;
      const targets = m01Targets(data, game, tile, m01[2] === "attack" ? "attack" : "move");
      if (targets.length) {
        setMechaSel({ tile, plan: { tile, unitId: "M_01", from: sectorOf(s, tile)!, hit: strength(c, tile), targets } });
        setNote({ text: m01[2] === "attack" ? "M_01: tap a red unit to Attack it; it walks there through Dark sectors first (rule 4.2)." : "M_01: tap a blue-green sector; it walks there one sector at a time (rule 4.2).", warn: false, at: Date.now() });
        return;
      }
    }
    send({ kind: "option", value: id });
  };
  const inOverload = s.phase === "overload";

  // What the Field offers: action menu targets, or the units / sectors a question asks for.
  const pickIds = q && (q.kind === "option" || q.kind === "order") && q.pick === "units" ? q.options.map((o) => o.id) : [];
  // Options that name a unit or a sector (e.g. M_03: Attack this unit, or Move to this sector first).
  const onField = new Map<string, Option[]>();
  if (!actors && q && (q.kind === "option" || q.kind === "order"))
    for (const o of q.options) {
      const k = o.on?.kind === "unit" ? o.on.id : o.on?.kind === "sector" ? o.on.key : undefined;
      if (k !== undefined) onField.set(k, [...(onField.get(k) ?? []), o]);
    }
  // M_03's Attack (designer 2026-11-08): every reachable target is red; one with several ways in asks where to move.
  const m03 = useMemo(() => (q?.kind === "option" && /Attacks/.test(q.prompt) && v === game.view ? m03TapTargets(data, game) : []), [data, game, v, q]); // eslint-disable-line react-hooks/exhaustive-deps
  if (m03.length) onField.clear();
  // "Reveal a unit?" (designer 2026-12-27): no Yes / No first: the sectors to Reveal are tapped at once.
  const revealQ = useMemo(() => (!actors && v === game.view ? revealAsk(data, game, q) : undefined), [data, game, v, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const revealAt = (sector: string) => onAnswer([{ kind: "yesno", value: true }, { kind: "sectors", value: [sector] }]);
  // An answer in the bar the pointer rests on: what it would touch lights up.
  const [peekId, setPeekId] = usePerQuestion<string | undefined>(q, undefined);
  // A row question: click a sector of a row, then confirm the row in a pop-up.
  const rowQ = !actors && q?.kind === "option" && q.rows ? q : undefined;
  const [rowSel, setRowSel] = usePerQuestion<number | undefined>(q, undefined);
  const rowSectors = rowQ ? [...new Set(rowQ.rows!.flat())] : [];
  const onFieldUnits = [...onField.keys()].filter((k) => s.tiles[k] !== undefined);
  for (const t of m03) {
    const u = s.field[t.sector]?.[s.field[t.sector]!.length - 1];
    if (u) onFieldUnits.push(u);
  }
  const onFieldSectors = [...onField.keys()].filter((k) => s.field[k] !== undefined);
  const splitOn = q?.kind === "split" ? q.pick : undefined;
  const [modSel, setModSelRaw] = usePerQuestion<ModPlan | undefined>(q, undefined);
  const [mechaSel, setMechaSel] = usePerQuestion<{ tile: string; plan: DragPlan } | undefined>(q, undefined);
  const choosable = actors
    ? { sectors: [...actors.sectors.keys()], units: [...new Set([...actors.units.keys(), ...heatWaveBots.keys()])] }
    : {
        sectors: q?.kind === "sectors" ? q.options : [],
        units: q?.kind === "units" ? q.options : q?.kind === "split" && splitOn === "units" ? q.buckets.map((b) => b.id) : [...pickIds, ...onFieldUnits],
      };
  if (!actors && onFieldSectors.length) choosable.sectors = [...choosable.sectors, ...onFieldSectors];
  if (revealQ) choosable.sectors = [...revealQ.sectors];
  if (rowSectors.length) choosable.sectors = [...choosable.sectors, ...rowSectors];
  // Tap glows like the drag glows: blue-green where a unit moves, red where it Attacks.
  const tones: Record<string, DragKind> = {};
  if (q && !actors) {
    const p0 = "prompt" in q ? String(q.prompt) : "";
    const at = (id: string) => (s.tiles[id] ? sectorOf(s, id) : id);
    if (q.kind === "units" && /\bAttacks?\b/.test(p0)) for (const u of q.options) tones[at(u) ?? u] = "attack";
    if (q.kind === "sectors" && /\b(move|moves|Move|teleport|Teleport|jump|Jump)\b/.test(p0)) for (const k of q.options) tones[k] = "move";
    for (const t of m03) tones[t.sector] = "attack";
    if (!m03.length && (q.kind === "option" || q.kind === "order") && /\bAttacks?\b/.test(p0))
      for (const o of q.options) {
        const k = o.on?.kind === "unit" ? at(o.on.id) : o.on?.kind === "sector" ? o.on.key : undefined;
        if (k) tones[k] = o.id.startsWith("attack:") ? "attack" : "move";
      }
  }
  // M_01 tapped (designer 2026-11-08, I6): its targets are lit at once, red to Attack, blue-green to move.
  if (mechaSel) {
    choosable.sectors = mechaSel.plan.targets.filter((t) => t.answers.length).map((t) => t.sector);
    choosable.units = [mechaSel.tile];
    for (const k of Object.keys(tones)) delete tones[k];
    for (const t of mechaSel.plan.targets) tones[t.sector] = t.kind;
  }
  // A Module selected: only what it would affect is marked (and nothing on the Field is lit).
  if (modSel) {
    choosable.sectors = [];
    choosable.units = [];
  }
  if (abilityDrag) {
    choosable.sectors = abilityDrag.list.map((t) => t.sector);
    choosable.units = [];
    for (const k of Object.keys(tones)) delete tones[k];
    for (const t of abilityDrag.list) tones[t.sector] = abilityDrag.attack ? "attack" : "move";
  }
  const dragApi: DragApi = {
    targets: (o) => (v === game.view ? abilityTargets(data, game, { kind: "option", value: o.id }) : []),
    onTargets: setAbilityDrag,
    sectorAt: (x, y, list) => {
      const field = document.querySelector<HTMLElement>(".field");
      if (!field) return undefined;
      const r = field.getBoundingClientRect();
      const centres: Record<string, [number, number]> = JSON.parse(field.dataset.sectors ?? "{}");
      const rad = Number(field.dataset.tile ?? 0) / 2;
      let best: { t: DropTarget; d: number } | undefined;
      for (const t of list) {
        const c0 = centres[t.sector];
        if (!c0) continue;
        const d = Math.hypot(r.left + c0[0] - x, r.top + c0[1] - y);
        if (d <= rad && (!best || d < best.d)) best = { t, d };
      }
      return best?.t;
    },
    onDrop: (answers) => {
      setPopup(undefined);
      onAnswer(answers);
    },
    onNote: (text) => setNote({ text, warn: true, at: Date.now() }),
  };
  // A Module dragged onto its one target (designer 2026-11-08, build step 3), like a Bay: its X,
  // Overclock and extra payment come from its selection's pop-ups (or none when not selected).
  const modulePlanFor = (id: number): ModPlan => (modSel?.id === id ? modSel : normalise(c, { id, oc: 0, extra: 0 }));
  const moduleOf = (o: Option) => [...(actors?.modules ?? [])].find(([, x]) => x.id === o.id)?.[0];
  const moduleDragApi: DragApi = {
    ...dragApi,
    targets: (o) => {
      const id = moduleOf(o);
      if (id === undefined || v !== game.view) return [];
      const plan = modulePlanFor(id);
      return abilityTargets(data, game, { kind: "option", value: o.id }, (qq) => planAnswer(qq, plan));
    },
    onDrop: (answers) => {
      const id = answers[0]?.kind === "option" ? moduleOf({ id: String(answers[0].value), label: "" }) : undefined;
      if (id !== undefined && modSel?.id === id) paidShown(id);
      setModSelRaw(undefined);
      setPopup(undefined);
      onAnswer(answers);
    },
  };
  const modulePress = useAbilityPress(moduleDragApi, (key) => moduleState(Number(key.slice("module:".length))).onClick?.());
  const splitSum = Object.values(split).reduce((a, b) => a + b, 0);
  const [strike, setStrike] = useState<{ n: number; bay: number; rule: string } | undefined>();
  const addSplit = (id: string) => {
    if (q?.kind !== "split") return;
    const b = q.buckets.find((x) => x.id === id);
    if (!b) return;
    const n = split[id] ?? 0;
    if (n >= b.max || splitSum >= q.total) return;
    const next = { ...split, [id]: n + 1 };
    setSplit(next);
    // Each point of damage to your Flagship is seen landing as it is placed (designer 2026-12-26).
    if (/^Your Flagship takes/.test(q.prompt)) setStrike((x) => ({ n: (x?.n ?? 0) + 1, bay: Number(id.slice(3)), rule: q.rule }));
    // The last one placed answers at once (Undo takes it back).
    if (splitSum + 1 === q.total) send({ kind: "split", value: next });
  };
  const subSplit = (id: string) => setSplit((x) => ({ ...x, [id]: Math.max(0, (x[id] ?? 0) - 1) }));

  /**
   * Where a unit's or sector's pop-up goes: its sector's centre raised by a
   * quarter of the tile's height (designer 2026-11-08), else where the pointer was.
   */
  const centreOf = (id: string): { x: number; y: number } => {
    const field = document.querySelector<HTMLElement>(".field");
    const k = s.tiles[id] ? Object.keys(s.field).find((key) => s.field[key]!.includes(id)) : id;
    const hits: { k: string; x: number; y: number }[] = JSON.parse(field?.dataset.choosable ?? "[]");
    const h = hits.find((x) => x.k === k);
    if (!field || !h) return pointer.current;
    const r = field.getBoundingClientRect();
    const tileH = Number(field.dataset.tile ?? 0);
    // Designer 2026-11-08: centred on the pointy top end of the hexagon.
    return { x: r.left + h.x, y: r.top + h.y - tileH / 2 };
  };
  /** The clickable unit or sector under a screen point, if any (a tap that closes a pop-up opens the next). */
  const choosableAt = (x: number, y: number): string | undefined => {
    const field = document.querySelector<HTMLElement>(".field");
    if (!field) return undefined;
    const r = field.getBoundingClientRect();
    const radius = (Number(field.dataset.tile ?? 0) / 2) * 0.9;
    const hits: { k: string; id: string; x: number; y: number }[] = JSON.parse(field.dataset.choosable ?? "[]");
    let best: { id: string; d: number } | undefined;
    for (const h of hits) {
      const d = Math.hypot(r.left + h.x - x, r.top + h.y - y);
      if (d <= radius * 0.95 && (!best || d < best.d)) best = { id: h.id, d };
    }
    return best?.id;
  };
  const openPopup = (title: string, options: Option[], note?: string, at?: string) => (sfx("popup"), setPopup({ ...(at ? centreOf(at) : pointer.current), title, options, note, at }));
  /**
   * Bubble width (designer 2026-11-08): at least 120 px, and at least 2/3 of a tile's width on big
   * screens; on phones (under 600 px wide) 96 px (designer 2026-11-10: a bit smaller there).
   */
  const tileH = Number(document.querySelector<HTMLElement>(".field")?.dataset.tile ?? 0);
  const bubbleW = window.innerWidth < 600 ? 96 : Math.max(120, Math.round(tileH * 0.866 * (2 / 3)));
  const pick = (id: string) => {
    if (mechaSel) {
      const t = mechaSel.plan.targets.find((x) => x.sector === id && x.answers.length);
      setMechaSel(undefined);
      setPopup(undefined);
      if (t) return onAnswer(t.answers);
      return;
    }
    if (actors) {
      const hw = heatWaveBots.get(id) ? [{ id: `heatwave:${id}`, label: "Heat Wave: pay 1 Heat, 1 damage to this Bot (H5)" }] : [];
      let unitOpts = actors.units.get(id) || hw.length ? [...(actors.units.get(id) ?? []), ...hw] : undefined;
      // M_01 (designer 2026-11-08): Attack also reaches units it can walk to, so it is offered when one exists.
      if (unitOpts && s.tiles[id]?.unitId === "M_01" && v === game.view && !unitOpts.some((o) => o.id === `mecha:${id}:attack`) && m01Targets(data, game, id, "attack").length)
        unitOpts = [{ id: `mecha:${id}:attack`, label: "Attack" }, ...unitOpts];
      if (unitOpts) {
        // No "last Alert" note in the pop-up (designer 2026-11-16).
        return openPopup(describe(c, id), unitOpts, undefined, id);
      }
      const secOpts = actors.sectors.get(id);
      if (secOpts) return openPopup(`Dark sector (${id})`, secOpts, undefined, id);
      return;
    }
    if (!q) return;
    if (revealQ) return revealQ.sectors.includes(id) ? revealAt(id) : undefined;
    const m3 = m03.find((t) => t.sector === (s.tiles[id] ? sectorOf(s, id) : id));
    if (m3) {
      if (!m3.next) return onAnswer(m3.answers);
      const ways = m3.next()?.targets ?? [];
      const pickWay = new Map(ways.map((w) => [`way:${w.sector}`, w.answers]));
      wayAnswers.current = pickWay;
      return openPopup(`${describe(c, id)}: move where first?`, ways.map((w) => ({ id: `way:${w.sector}`, label: `Move to (${w.sector}), then Attack` })), undefined, id);
    }
    if (rowQ && rowSectors.includes(id)) {
      // A tap on a sector selects a row through it (the next one on each tap); its bubble confirms it.
      const through = rowQ.rows!.flatMap((r, i) => (r.includes(id) ? [i] : []));
      const at = rowSel !== undefined ? through.indexOf(rowSel) : -1;
      return setRowSel(through[(at + 1) % through.length]!);
    }
    const here = onField.get(id);
    if (here && (q.kind === "option" || q.kind === "order")) {
      if (here.length === 1) return send({ kind: q.kind, value: here[0]!.id } as Answer);
      return openPopup(s.tiles[id] ? describe(c, id) : `Sector (${id})`, here, undefined, id);
    }
    if (q.kind === "split") return addSplit(id);
    if ((q.kind === "option" || q.kind === "order") && pickIds.includes(id)) return send({ kind: q.kind, value: id } as Answer);
    if (q.kind !== "units" && q.kind !== "sectors") return;
    // One at most: the tap answers ("you may": the foot has Skip), as the tag on it does.
    if (q.max === 1) return q.options.includes(id) ? send({ kind: q.kind, value: [id] } as Answer) : undefined;
    setSelected((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length < q.max ? [...xs, id] : xs));
  };

  // A Module selected but not run yet (designer 2026-11-08): see modulePlan.ts.
  const setModSel = (next: ModPlan | undefined) => {
    // Energy chips show the Reserve filling the bar, and going back when it is let go.
    const was = modSel ? planInfo(c, modSel.id, modSel).slots : [];
    const now = next ? planInfo(c, next.id, next).slots : [];
    if (modSel && next && modSel.id !== next.id) reserveFlights(modSel.id, was, []);
    reserveFlights(next?.id ?? modSel?.id ?? 0, modSel && next && modSel.id !== next.id ? [] : was, now);
    setModSelRaw(next);
  };
  const selectModule = (id: number) => {
    setPopup(undefined);
    setModSel(normalise(c, { id, oc: 0, extra: 0 }));
  };
  const commitModule = () => {
    const sel = modSel;
    const o = sel && actors?.modules.get(sel.id);
    if (!sel || !o) return;
    planRef.current = sel;
    keep(modAffects);
    setModSelRaw(undefined);
    paidShown(sel.id);
    onAnswer([{ kind: "option", value: o.id }]);
  };
  const selInfo = modSel ? planInfo(c, modSel.id, modSel) : undefined;
  useEffect(() => {
    if (!modSel) return;
    // A tap anywhere but the Module and its pop-ups lets it go.
    const off = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest(`[data-module="${modSel.id}"]`) || t?.closest(".mod-pops")) return;
      setModSel(undefined);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setModSel(undefined);
    document.addEventListener("pointerdown", off, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", off, true);
      document.removeEventListener("keydown", esc);
    };
  }); // eslint-disable-line react-hooks/exhaustive-deps
  // What a selected Module, Bay or Order would affect (designer 2026-11-08): a violet outline on
  // those sectors and Modules, kept while it runs (until the action menu is back and a moment has passed).
  const [thingSel, setThingSel] = useState<Option[]>([]);
  const modAffects = useMemo((): Affects => {
    if (!modSel || v !== game.view) return { sectors: [], modules: [] };
    const o = actors?.modules.get(modSel.id);
    return o ? actionAffects(data, game, { kind: "option", value: o.id }, (qq) => planAnswer(qq, modSel), modSel.id) : { sectors: [], modules: [] };
  }, [data, game, v, modSel]); // eslint-disable-line react-hooks/exhaustive-deps
  const thingAffects = useMemo((): Affects => {
    const out: Affects = { sectors: [], modules: [] };
    if (!actors || v !== game.view) return out;
    for (const o of thingSel) {
      const a = actionAffects(data, game, { kind: "option", value: o.id }, () => undefined);
      out.sectors.push(...a.sectors);
      out.modules.push(...a.modules);
    }
    return out;
  }, [data, game, v, thingSel.map((o) => o.id).join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const [kept, setKept] = useState<{ aff: Affects; at: number } | undefined>();
  const keep = (aff: Affects) => setKept(aff.sectors.length || aff.modules.length ? { aff, at: game.answers.length } : undefined);
  const backToMenu = !!actorsOf(realQ) && kept !== undefined && game.answers.length > kept.at;
  useEffect(() => {
    if (!backToMenu) return;
    const t = window.setTimeout(() => setKept(undefined), 1400);
    return () => window.clearTimeout(t);
  }, [backToMenu, game.answers.length]);
  const affectedNow: Affects = modSel ? modAffects : thingSel.length ? thingAffects : (kept?.aff ?? { sectors: [], modules: [] });
  // Questions in the bar (designer 2026-12-27): the sectors a question speaks of are lit, and so is
  // what the answer under the pointer would touch (tried on a copy, never past hidden information).
  const asked = !actors && q && (q.kind === "yesno" || q.kind === "option" || q.kind === "order") && !q.prompt.startsWith("Place energy") ? q : undefined;
  const peeked = useMemo((): Affects => {
    const out: Affects = { sectors: [], modules: [] };
    if (!asked || peekId === undefined || v !== game.view) return out;
    if (asked.kind === "option" && asked.options.some((o) => o.on?.kind === "anomaly")) {
      const o = asked.options.find((x) => x.id === peekId);
      const card = o?.on?.kind === "anomaly" ? data.anomalies.byId.get(o.on.id) : undefined;
      return { sectors: card ? meets(c, card.terms) : [], modules: [] };
    }
    if (peekId in REWARD_PLACE) return out;
    const a: Answer = asked.kind === "yesno" ? { kind: "yesno", value: peekId === "yes" } : { kind: asked.kind, value: peekId };
    const x = actionAffects(data, game, a, () => undefined, undefined, true);
    const named = asked.kind === "yesno" ? [] : sectorsIn(asked.options.find((o) => o.id === peekId)?.label ?? "");
    return { sectors: [...new Set([...x.sectors, ...named])].filter((k) => s.field[k] !== undefined), modules: x.modules };
  }, [data, game, v, asked, peekId]); // eslint-disable-line react-hooks/exhaustive-deps
  const metCards = asked?.kind === "option" ? asked.options.filter((o) => o.on?.kind === "anomaly") : [];
  const spoken = asked && !pickIds.length && !rowQ ? sectorsIn(asked.prompt).filter((k) => s.field[k] !== undefined) : [];
  const onlyCard = metCards.length === 1 && metCards[0]!.on?.kind === "anomaly" ? data.anomalies.byId.get(metCards[0]!.on.id) : undefined;
  // A row chosen by its bubble: its sectors get the running violet outline (designer 2026-11-09).
  const affected = rowQ && rowSel !== undefined ? rowQ.rows![rowSel]! : peeked.sectors.length ? peeked.sectors : onlyCard ? meets(c, onlyCard.terms) : spoken.length ? spoken : affectedNow.sectors;
  const affectedMods = peeked.modules.length ? peeked.modules : affectedNow.modules;
  const modPops: ModPop[] = [];
  if (modSel && selInfo) {
    const d = moduleDef(c, modSel.id);
    if (selInfo.xRange)
      modPops.push({ key: "x", kind: "step", colour: d.colour, label: "X =", value: modSel.x ?? selInfo.xRange[0], min: selInfo.xRange[0], max: selInfo.xRange[1], onStep: (k) => setModSel(normalise(c, { ...modSel, x: (modSel.x ?? selInfo.xRange![0]) + k })) });
    if (selInfo.ocNext === "two") modPops.push({ key: "oc1", kind: "take", colour: d.colour, label: "−2 energy +1 Heat", onClick: () => setModSel({ ...modSel, oc: 1 }) });
    if (selInfo.ocNext === "yellow") modPops.push({ key: "oc2", kind: "take", colour: "Yellow", label: "−1 Yellow +1 Heat", onClick: () => setModSel({ ...modSel, oc: 2 }) });
    const ex = selInfo.extra;
    if (ex?.upTo) modPops.push({ key: "extra", kind: "step", colour: d.colour, label: "Extra", value: modSel.extra, min: 0, max: ex.max, onStep: (k) => setModSel(normalise(c, { ...modSel, extra: modSel.extra + k })) });
    else if (ex && modSel.extra === 0) modPops.push({ key: "extra", kind: "take", colour: d.colour, label: `−${ex.n} energy: ${ex.text.replace(/^Pay \d+ more \w+ energy:?\s*/i, "")}`, onClick: () => setModSel(normalise(c, { ...modSel, extra: ex.n })) });
  }

  // Modules: run one (action menu), choose one (a question about Modules), or place energy on it (a split).
  const moduleState = (id: number): { can: boolean; onClick?: () => void; count?: number } => {
    if (actors) {
      // Designer 2026-11-08: the first tap selects it, a tap on the selected one runs it.
      const o = actors.modules.get(id);
      return o ? { can: true, onClick: () => (modSel?.id === id ? commitModule() : selectModule(id)) } : { can: false };
    }
    // Energy (designer 2026-11-07): answered on the pop-up beside the Module, not on the Module itself.
    if (q?.kind === "option" && (q.energy || q.takeEnergy)) return { can: false };
    if (q && (q.kind === "option" || q.kind === "order") && q.pick === "modules" && q.options.some((o) => o.id === String(id))) return { can: true, onClick: () => send({ kind: q.kind, value: String(id) } as Answer) };
    if (q?.kind === "split" && splitOn === "modules" && q.buckets.some((b) => b.id === String(id))) return { can: true, onClick: () => addSplit(String(id)), count: split[String(id)] ?? 0 };
    return { can: false };
  };
  const modulesWanted = (q && (q.kind === "option" || q.kind === "order") && q.pick === "modules") || splitOn === "modules";
  // Round 28 (designer 2026-11-22): when the Module list does not fit on one screen, exhausted Modules
  // shrink to their name; a tap on one opens it to its full size, a tap anywhere else shrinks it again.
  const modPanel = useRef<HTMLElement>(null);
  const modFullH = useRef(new Map<number, number>());
  const [modTight, setModTight] = useState(false);
  const [modPeek, setModPeek] = useState<number | undefined>();
  useLayoutEffect(() => {
    const el = modPanel.current;
    if (!el) return;
    const work = () => {
      let need = el.querySelector("h3")?.offsetHeight ?? 0;
      for (const m of el.querySelectorAll<HTMLElement>("[data-module]")) {
        const id = Number(m.dataset.module);
        if (!m.classList.contains("folded")) modFullH.current.set(id, m.offsetHeight);
        need += (modFullH.current.get(id) ?? m.offsetHeight) + 6;
      }
      const cs = getComputedStyle(el);
      const room = layout === "C" ? window.innerHeight : el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const tight = need > room + 1;
      // Only when it changes: this runs after every update of the screen, and asking for "the same again"
      // while a press is still being handled made React go round for ever (found 2026-12-27).
      if (tight !== modTight) setModTight(tight);
    };
    work();
    window.addEventListener("resize", work);
    return () => window.removeEventListener("resize", work);
  });
  useEffect(() => {
    if (modPeek === undefined) return;
    const off = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(`[data-module="${modPeek}"]`)) setModPeek(undefined);
    };
    document.addEventListener("pointerdown", off, true);
    return () => document.removeEventListener("pointerdown", off, true);
  }, [modPeek]);
  const energyQ = !actors && q?.kind === "option" && q.energy ? q : undefined;
  const energyFor = (id: number) => energyQ?.energy?.[String(id)];
  const anomalyQ = q?.kind === "option" && q.options.some((o) => o.on?.kind === "anomaly");
  // Modules the tapped Reserve colour can pay for now (8.6): ready, of that colour, its cost covered by
  // the energy on it and the Reserve (in either phase: an Overload Module is lit in the Command phase too).
  const payLitIds = resCard
    ? s.player.modules
        .filter((m) => {
          const d = moduleDef(c, m.id);
          if (!m.ready || d.colour !== resCard.col) return false;
          let cost = 0;
          try {
            cost = moduleCost(c, m.id);
          } catch {
            cost = d.cost === "X" ? 1 : d.cost;
          }
          return payable(c, m.id) >= cost;
        })
        .map((m) => m.id)
    : [];
  const takeQ = !actors && q?.kind === "option" && q.takeEnergy ? q : undefined;
  const baysWanted = splitOn === "bays";
  // Damage to the Flagship (5.2): bubbles by the Bays, not the Bays themselves (designer 2026-11-09).
  const damageQ = !actors && q?.kind === "split" && q.pick === "bays" && /^(Your Flagship takes|Remove \d+ damage from your Flagship)/.test(q.prompt) ? q : undefined;

  const hasField = s.phase !== "setup" && sectorKeys(s).length > 0 && (s.phase !== "preparation" || s.log.some((e) => /^Mission \d/.test(e.text)));
  // Questions that choose units are answered on bubbles on the units (designer 2026-11-09): no banner.
  const pickQ =
    actors || !q || m03.length || rowQ || damageQ || planQ || rotate || !hasField
      ? undefined
      : q.kind === "units" || q.kind === "sectors" || (q.kind === "split" && q.pick === "units")
        ? q
        : (q.kind === "option" || q.kind === "order") && !q.energy && !q.takeEnergy && !q.rows && !q.options.some((o) => o.chips)
          ? q.pick === "units" || (q.pick === undefined && onFieldUnits.length > 0 && onFieldSectors.length === 0 && q.options.every((o) => !o.on || o.on.kind === "unit"))
            ? q
            : undefined
          : undefined;
  const pickItems: PickItem[] = [];
  const pickFoot: PickFoot[] = [];
  let pickPress: (id: string) => void = () => undefined;
  // One quiet line at the foot says what is chosen and for what (the tags say it in one word).
  const pickCaption = revealQ ? revealQ.title : pickQ ? pickLine(data, pickQ.prompt, pickQ.rule) : undefined;
  if (revealQ && !planQ) {
    for (const k of revealQ.sectors) pickItems.push({ id: k, label: "Reveal", tone: "plain" });
    pickPress = revealAt;
    pickFoot.push({ id: "stop", label: revealQ.done > 0 ? "Stop here" : "Skip", onPress: () => send({ kind: "yesno", value: false }) });
  }
  if (pickQ) {
    const verb = verbOf(pickQ.prompt);
    const sub = sourceOf(pickQ.prompt, pickQ.rule);
    if (pickQ.kind === "units" || pickQ.kind === "sectors") {
      // Sectors too (designer 2026-11-10): a bubble on each sector that can be chosen, no banner.
      const kind = pickQ.kind;
      const single = pickQ.max === 1;
      for (const id of pickQ.options) pickItems.push({ id, ...verb, sub, selected: !single && selected.includes(id) });
      pickPress = (id) => (single ? send({ kind, value: [id] }) : setSelected((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length < pickQ.max ? [...xs, id] : xs)));
      if (!single) {
        const n = selected.length;
        const what = pickQ.min === pickQ.max ? `${n} of ${pickQ.max}` : `${n}, up to ${pickQ.max}`;
        pickFoot.push({ id: "confirm", label: n === 0 && pickQ.min === 0 ? "Choose none" : `Confirm (${what})`, primary: n > 0, disabled: n < pickQ.min || n > pickQ.max, onPress: () => send({ kind, value: selected }) });
      } else if (pickQ.min === 0) pickFoot.push({ id: "skip", label: "Skip", onPress: () => send({ kind, value: [] }) });
    } else if (pickQ.kind === "split") {
      for (const b of pickQ.buckets) pickItems.push({ id: b.id, label: verb.tone === "damage" ? "+1 damage" : "+1", sub, tone: verb.tone, count: split[b.id] ?? 0, disabled: (split[b.id] ?? 0) >= b.max });
      pickPress = addSplit;
      pickFoot.push({ id: "count", label: `${splitSum} of ${pickQ.total} placed`, disabled: true, onPress: () => undefined });
      if (splitSum > 0) pickFoot.push({ id: "reset", label: "Start again", onPress: () => setSplit({}) });
    } else if (pickQ.kind === "option" || pickQ.kind === "order") {
      const kind = pickQ.kind;
      const onUnit = new Map<string, Option[]>();
      for (const o of pickQ.options) {
        const u = o.on?.kind === "unit" ? o.on.id : pickQ.pick === "units" && s.tiles[o.id] ? o.id : undefined;
        if (u !== undefined) onUnit.set(u, [...(onUnit.get(u) ?? []), o]);
        else pickFoot.push({ id: o.id, label: o.label, onPress: () => send({ kind, value: o.id } as Answer) });
      }
      for (const [u, os] of onUnit) {
        const own = os.length === 1 && os[0]!.on ? verbOf(os[0]!.label) : verb;
        const label = own.label === "Choose" && os.length === 1 && os[0]!.on ? os[0]!.label.replace(/ \(.*\)$/, "") : os.length > 1 ? "Choose…" : own.label;
        pickItems.push({ id: u, label, tone: own.tone, sub, menu: os.length > 1 });
      }
      pickPress = (u) => {
        const os = onUnit.get(u) ?? [];
        if (os.length === 1) send({ kind, value: os[0]!.id } as Answer);
        else pick(u);
      };
    }
  }

  // Animated symbols instead of the tags (Feature, designer 2027-01-02: SectorMarks.tsx).
  const symbols = feats.choiceLook === "symbols";
  if (symbols) for (const it of pickItems) it.mark = markOf(pickQ?.prompt ?? "", it.label, !it.id.includes(","));
  // The unit about to move, chosen in the answer before ("move which unit?", or the Mecha's own Move).
  const moverSector = symbols && pickItems.some((i) => i.mark?.kind === "move") ? moverOf(s, game.answers.at(-1)) : undefined;

  const co = data.companies.byId.get(s.player.company)!;
  const expedition = expeditionLog(s.campaign, data.campaigns.find((x) => x.prefix === s.campaign)?.missionById.get(s.mission)?.number);
  // The Field shows once a mission is chosen (also while it is empty, to choose sectors at Mission Preparation).
  const crippled = s.flagship.every((x) => x === 0);

  const overhaul = actors?.game.get("overhaul");
  const askOverhaul = () => {
    if (!overhaul) return;
    if (crippled) return answer(overhaul.id);
    const left = s.flagship.reduce((a, b) => a + b, 0);
    const full = co.bays.reduce((a, b) => a + b.integrity, 0);
    setConfirm({
      title: "Overhaul now?",
      text: `Your Flagship is not Crippled: ${left} of ${full} Integrity left (${co.bays.map((b, i) => `Bay ${i + 1} ${s.flagship[i]}/${b.integrity}`).join(", ")}). Overhaul uses one of your ${co.overhaulSlots - s.sheet.overhaulUsed} empty Overhaul slot${co.overhaulSlots - s.sheet.overhaulUsed === 1 ? "" : "s"} (8.8).`,
      yes: "Overhaul",
      onYes: () => answer(overhaul.id),
    });
  };
  const concede = actors?.game.get("concede");
  const askConcede = () =>
    concede &&
    setConfirm({ title: "Concede?", text: "The game ends at once and counts as a loss (10.3).", yes: "Concede", danger: true, onYes: () => answer(concede.id) });
  const endOverload = actors?.game.get("endOverload");
  /** A Bay or Order used from its pop-up: what it affects stays outlined while it runs. */
  const useThing = (o: Option) => {
    if (thingSel.some((x) => x.id === o.id)) keep(thingAffects);
    setThingSel([]);
    answer(o.id);
  };

  // Bays and Orders as buttons (designer 2026-11-08): see Flagship.tsx.
  // Those that target units are greyed out while no unit is on the Field (designer 2026-11-08, round 7).
  const inPlay = s.phase === "command" || s.phase === "overload";
  const abilities = bayAbilities(c);
  const bayViews: BayView[] = co.bays.map((b, i) => {
    const bucket = `bay${i + 1}`;
    const inSplit = baysWanted && q?.kind === "split" && q.buckets.some((x) => x.id === bucket);
    return {
      n: i + 1,
      cur: s.flagship[i]!,
      max: b.integrity,
      abilities: abilities.filter((a) => a.bay === i + 1).map((a) => ({ id: a.id, text: a.text, opt: actors?.bays.get(a.id), noUnits: inPlay && a.overload === inOverload && noUnitToTarget(c, a.id) })),
      split: inSplit && !damageQ ? { count: split[bucket] ?? 0, onAdd: () => addSplit(bucket), onSub: () => subSplit(bucket) } : undefined,
      dim: baysWanted && !inSplit && !damageQ,
    };
  });
  const orderViews: OrderView[] = s.mission
    ? orders(c).map((o) => ({ id: o.id, tokens: o.tokens, text: `${o.overloadOnly ? "[Overload] " : ""}${o.effect}`, word: orderWord(o.effect), opt: actors?.orders.get(o.id), noUnits: inPlay && o.overloadOnly === inOverload && noUnitToTarget(c, o.id) }))
    : [];
  const overhaulButton = <OverhaulButton layout={layout} used={s.sheet.overhaulUsed} slots={co.overhaulSlots} can={!!overhaul} must={crippled && !!overhaul} onPress={askOverhaul} />;
  const flagshipExtras = (
    <>
      {/* Upgrade points are in the Mission card (designer 2026-11-16). */}
      {/* No "Ally" line here (designer 2026-11-20). */}
    </>
  );

  return (
    <div
      className={`game layout-${layout} ${inOverload ? "is-overload" : ""} ${upOpen || prepQ ? "upgrading" : ""} ${win || killOn ? "celebrating" : ""}`}
      style={{ "--bar-h": `${barH}px` } as React.CSSProperties}
      data-prompt={q ? q.prompt : ""}
      data-lit={peekId !== undefined && !actors ? REWARD_PLACE[peekId] : undefined}
      onPointerDownCapture={(e) => {
        pointer.current = { x: e.clientX, y: e.clientY };
      }}
    >
      <header className="bar" ref={barRef}>
        <strong className="bar-title">
          {s.mission ? (
            <>
              <span className="long-name">{missionName(c).long}</span>
              <span className="short-name">{missionName(c).short}</span>
            </>
          ) : (
            "Aphelion 5"
          )}
        </strong>
        {/* The Reserve in the top bar (designer 2026-11-08): each colour in its own bubble; energy flies in and out of it. */}
        <div className="reserve-bar" aria-label="Energy Reserve">
          {/* While a Module is selected, its bar holds energy from here: one less per chip that leaves, one more per chip back (designer 2026-11-21). */}
          {(["Yellow", "Red", "Blue"] as const).map((col) => {
            const inSplit = splitOn === "reserve" && q?.kind === "split" && q.buckets.some((b) => b.id === col);
            // Round 25 (designer 2026-11-21, I33): a tap on a colour lights the Modules it can pay for now and shows its card.
            return (
              <button
                key={col}
                data-reserve={col}
                className={`res-bubble ${col.toLowerCase()} ${inSplit ? "can" : ""} ${splitOn === "reserve" && !inSplit ? "dim" : ""} ${resCard?.col === col ? "open" : ""}`}
                onClick={inSplit ? () => addSplit(col) : (e) => setResCard(resCard?.col === col ? undefined : { col, at: anchorOf(e.currentTarget) })}
                title={`${col} energy in your Reserve${inSplit ? "" : ": tap to see what it can pay for"}`}
              >
                <EnergyGlyph colour={col} />
                {/* Energy being gained or lost (designer 2026-12-27): the number already shows the result. */}
                <b>{Math.max(0, s.player.reserve[col] - held[col] + (inSplit ? (split[col] ?? 0) * (/^Lose/.test(q.prompt) ? -1 : 1) : 0))}</b>
              </button>
            );
          })}
        </div>
        {s.settings.heatModule && <HeatBar heat={s.player.heat} gain={selInfo?.heat ?? 0} short={shortBar} />}
        <span className="spacer" />
        {/* Narrow phones (designer 2026-11-08: everything in one bar on a Galaxy S24): icons instead of words. */}
        <button className="bar-btn" aria-label="Undo" onClick={p.onUndo} disabled={!p.canUndo()} title="Take back your last answer (not past new hidden information)">
          <span className="ico" aria-hidden>
            ↶
          </span>
          <span className="lbl">Undo</span>
        </button>
        <FullscreenButton className="bar-btn bar-full" size={18} />
        <div className="menu-wrap">
          <button className="bar-btn" aria-label="Menu" onClick={() => setMenuOpen((x) => !x)} aria-expanded={menuOpen}>
            <span className="ico" aria-hidden>
              ☰
            </span>
            <span className="lbl">Menu</span>
          </button>
          {menuOpen && (
            <div className="menu panel" role="menu" onClick={() => setMenuOpen(false)}>
              <p className="small">
                <span className="long-name">{missionName(c).long}</span>
                <span className="short-name">{missionName(c).short}</span> · {PHASE[s.phase]}
                <br />
                Threat: {s.run.threat.join(", ") || "—"} · Command tokens {s.player.commandTokens}
                {s.settings.heatModule ? ` · Heat ${s.player.heat}` : ""}
              </p>
              <FullscreenButton className="menu-full" size={16} words />
              <button onClick={() => setShowLog((x) => !x)}>{showLog ? "Hide the log" : "Log"}</button>
              <SoundSettings />
              <NowPlaying />
              <MotionSettings />
              <FeaturesMenu />
              {s.settings.developerMode && q?.shortcuts?.some((o) => o.id === "devWin") && (
                <button onClick={() => answer("devWin")} title="Developer tool: go straight to Mission End with 12 Upgrade points, to try the Upgrade sheet">
                  Developer: win this mission (+12 points)
                </button>
              )}
              {s.settings.developerMode && p.onSoundbooth && (
                <button onClick={p.onSoundbooth} data-action="open-soundbooth" title="Developer tool: every sound, where it is used, and your changes to them">
                  Developer: Soundbooth
                </button>
              )}
              <button onClick={p.onExport} title="Save the game and your Company sheets as text or a file">
                Export save
              </button>
              <button onClick={p.onExportLog}>Export log</button>
              <button className="danger" onClick={askConcede} disabled={!concede} title={concede ? "Concede the game (10.3)" : "You can concede when it is your turn to act"}>
                Concede
              </button>
              <button onClick={p.onLeave}>Leave to the start screen</button>
              {expedition && (
                <p className="menu-lore" data-lore={`log-${expedition.n}`}>
                  First expedition, log {expedition.n}: “{expedition.text}
                  {expedition.last ? "…" : ""}”
                </p>
              )}
            </div>
          )}
        </div>
      </header>

      <aside className="left panel">
        <h3 className="flagship-head">
          <span>Flagship{layout === "A" ? ` — ${co.name}` : ""}</span>
          {layout !== "C" && overhaulButton}
        </h3>
        {layout !== "C" ? (
          <FlagshipDock layout={layout} company={co.id} bays={bayViews} orders={orderViews} commandTokens={s.player.commandTokens} q={q} inOverload={inOverload} onUse={useThing} onSelect={setThingSel} drag={dragApi}>
            {flagshipExtras}
          </FlagshipDock>
        ) : (
          flagshipExtras
        )}
      </aside>

      <section className="center">
        {/* Anomalies on the left (they scroll), the Mission bar always at the right end (designer 2026-11-08). */}
        {s.mission && hasField && (
          <div className="top-strip">
            <AnomalyStrip data={data} cards={s.player.anomalies} q={q} />
            <MissionBar c={c} phase={PHASE[s.phase]} hold={hold} />
          </div>
        )}
        <div className="field-area">
        {hasField ? (
          <FieldView
            data={data}
            state={shownState}
            rotate={rotate}
            damageAsked={!!damageQ && /^Your/.test(damageQ.prompt)}
            strike={strike}
            choosable={choosable}
            tones={tones}
            selected={[...selected, ...Object.keys(split).filter((k) => (split[k] ?? 0) > 0), ...(rowQ && rowSel !== undefined ? rowQ.rows![rowSel]! : [])]}
            onPick={pick}
            onHover={(k, held) => {
              // Round 25 (designer 2026-11-21): the mouse shows nothing over a Dark or Cleared sector
              // with nothing looked at in it; a long tap still shows its card.
              const plain = k !== undefined && !held && !(s.field[k] ?? []).some((t) => s.tiles[t]!.faceUp) && seenInSector(s, k).length === 0;
              setHover(plain ? undefined : k);
            }}
            showHidden={s.settings.developerMode}
            dark={dark}
            dragFor={actors ? (u) => mechaDragPlan(data, game, v, u) : undefined}
            onDrop={(answers) => {
              setPopup(undefined);
              setNote(undefined);
              onAnswer(answers);
            }}
            onNote={(text, warn) => setNote({ text, warn, at: Date.now() })}
            affected={affected}
            onMiss={() => {
              setMechaSel(undefined);
              setModSel(undefined);
            }}
            seed={game.start.seed}
            skipAll={skipAll}
            onCelebrate={setKillOn}
            shake={shake}
          />
        ) : (
          <div className="empty-field">{PHASE[s.phase]}</div>
        )}
        {hasField && allyDropUnit(realQ?.prompt) && <AllyDrop data={data} unitId={allyDropUnit(realQ?.prompt)!} />}
        {/* Not while tiles are in the hand (Bay 3 and other looks: round 25, it covered "Put them back"). */}
        {hover && !popup && hasField && !stackQ && !look && <InfoBubble data={data} state={s} sector={hover} />}
        {(note || p.notice) && <div className={`field-toast ${note?.warn || (!note && p.notice && /^Not/.test(p.notice)) ? "warn" : ""}`}>{note ? note.text : p.notice}</div>}
        {look && !stackQ && hasField && lookAsk ? (
          <StackPicker
            key={`look:${look.map((t) => t.tile).join()}`}
            data={data}
            state={s}
            ask={lookAsk}
            onAnswer={() => {}}
            onClose={() => setLook(undefined)}
            onShow={(sector, stack) => setStackShow(stack ? { sector, stack } : undefined)}
            info={(t) => <HoverInfo data={data} state={s} sector={lookAsk.sector} tileId={t} />}
          />
        ) : (
          look && !stackQ && <LookCard data={data} tiles={look} onClose={() => setLook(undefined)} />
        )}
        {endOverload && <EndOverload onEnd={() => answer(endOverload.id)} />}
        {actors && crippled && overhaul && (
          // Crippled (5.2, designer 2026-11-10): Overhaul is the only action; the Field says so and points at the button.
          <>
            <AskBubble tone="alert" title="Your Flagship is Crippled" icon="Alert is" text="Every Bay is at 0 Integrity. You must Overhaul before anything else." from="rules 5.2 and 8.8" />
            <PointBubbles items={[{ key: "overhaul", selector: "[data-overhaul]", label: "Overhaul", sub: `${co.overhaulSlots - s.sheet.overhaulUsed} slot${co.overhaulSlots - s.sheet.overhaulUsed === 1 ? "" : "s"} left`, tone: "alert", onPress: () => answer(overhaul.id) }]} />
          </>
        )}
        {anomalyQ && hasField && q?.kind === "option" && !win && (
          // Met Anomaly cards (Overload End step 3, 9.3; designer 2026-12-27): a Claim tag hangs under each and
          // points at it, the units and sectors that meet it are lit, the bar at the foot keeps the cards.
          <>
            <AskBubble
              icon="upgrade point"
              title={metCards.length === 1 ? "An Anomaly is ready to claim" : `${metCards.length} Anomalies are ready to claim`}
              text={metCards.length === 1 ? "The lit units and sectors meet it. Claim it for a reward." : "Claim one for a reward."}
              from="Overload End · rule 9.3"
            >
              <AskOptions options={q.options.filter((o) => o.on?.kind !== "anomaly").map((o) => ({ id: o.id, label: metCards.length === 1 ? "Keep the card" : "Keep the cards", }))} onPick={(id) => send({ kind: "option", value: id })} />
            </AskBubble>
            <PointBubbles
              items={metCards.map((o) => ({
                key: o.id,
                selector: `[data-anomaly="${o.on?.kind === "anomaly" ? o.on.id : ""}"]`,
                label: "Claim",
                below: true,
                tone: "gold" as const,
                className: "claim",
                onPeek: (on: boolean) => setPeekId(on ? o.id : undefined),
                onPress: () => {
                  sfx("claim");
                  send({ kind: "option", value: o.id });
                },
              }))}
            />
          </>
        )}
        {hasField && <Fps />}
        {(pickQ || (revealQ && !planQ && !win)) && <UnitPicks items={pickItems} foot={pickFoot} caption={pickCaption} onPress={pickPress} from={moverSector} multi={pickQ !== undefined && pickQ.kind !== "option" && pickQ.kind !== "order" && !((pickQ.kind === "units" || pickQ.kind === "sectors") && pickQ.max === 1)} />}
        {rowQ && hasField && !planQ && <RowBubbles rows={rowQ.rows!} selected={rowSel} onSelect={setRowSel} onConfirm={(i) => send({ kind: "option", value: rowQ.options[i]!.id })} />}
        {win || upOpen ? null : planQ || prepQ ? null : rotate ? (
          // Facing (3.7): turn buttons, no card (designer 2026-11-09). "Done" only when needed.
          hasField && (
            <TurnUnit
              key={rotate.tile}
              unitId={s.tiles[rotate.tile]?.unitId ?? ""}
              facing={rotate.facing}
              mode={feats.turnUnit}
              covered={pickItems.some((i) => i.id === rotate.tile)}
              onTurn={rotate.onTurn}
              done={rotate.done}
            />
          )
        ) : !q ? (
          // Game End (10.3). A won Campaign gets its Company's outro and the Debrief (below); a loss or a concede a loss outro (designer 2026-11-24); this card only for a game with no score.
          hasOutro(s) ? null : (
            <QCard>
              <GameOver state={s} onLeave={p.onLeave} />
            </QCard>
          )
        ) : damageQ ? (
          <FlagshipDamage total={damageQ.total} from={/^\d/.test(damageQ.rule) ? `rule ${damageQ.rule}` : `from ${damageQ.rule}`} buckets={damageQ.buckets} split={split} onAdd={addSplit} onSub={subSplit} repair={/^Remove/.test(damageQ.prompt)} />
        ) : stackQ && q?.kind === "option" && hasField ? (
          <StackPicker
            key={`${stackQ.kind}:${stackQ.sector}`}
            data={data}
            state={s}
            ask={stackQ}
            q={q}
            onAnswer={(value) => send({ kind: "option", value })}
            onShow={(sector, stack) => setStackShow(stack ? { sector, stack } : undefined)}
            info={(t) => <HoverInfo data={data} state={s} sector={stackQ.sector} tileId={t} />}
          />
        ) : actors || anomalyQ || rowQ || pickQ || revealQ ? null : hasField ? (
          <FieldQuestion data={data} state={s} q={q} selected={selected} setSelected={setSelected} onAnswer={send} split={split} onResetSplit={() => setSplit({})} onAddSplit={addSplit} onSubSplit={subSplit} onPeek={setPeekId} />
        ) : onBoard(q) ? (
          <div className="q-banner">
            <QuestionPanel data={data} state={s} q={q} selected={selected} setSelected={setSelected} onAnswer={send} split={split} onResetSplit={() => setSplit({})} />
          </div>
        ) : (
          <QCard>
            <QuestionPanel data={data} state={s} q={q} selected={selected} setSelected={setSelected} onAnswer={send} split={split} onResetSplit={() => setSplit({})} />
          </QCard>
        )}
        </div>
        {layout === "C" && hasField && <FlagshipDock layout="C" company={co.id} bays={bayViews} orders={orderViews} commandTokens={s.player.commandTokens} q={q} inOverload={inOverload} onUse={useThing} onSelect={setThingSel} drag={dragApi} dockExtra={overhaulButton} />}
      </section>

      <aside className="right panel" ref={modPanel} data-tight={modTight || undefined}>
        <h3>Modules</h3>
        {sortedModules(c, s.player.modules).map((m) => {
          const d = moduleDef(c, m.id);
          const st = moduleState(m.id);
          const taking = takeQ?.options.some((o) => o.id === String(m.id));
          const dim = (modulesWanted && !st.can && !energyFor(m.id) && !taking) || (modSel !== undefined && modSel.id !== m.id);
          const sel = modSel?.id === m.id;
          const payLit = resCard !== undefined && payLitIds.includes(m.id);
          const folded = modTight && !m.ready && !st.can && !energyFor(m.id) && !taking && !affectedMods.includes(m.id) && modPeek !== m.id;
          return (
            <ModuleCard
              key={m.id}
              id={m.id}
              def={d}
              ready={m.ready}
              info={sel && selInfo ? selInfo : planInfo(c, m.id)}
              can={st.can}
              selected={sel}
              dim={dim}
              extraClass={`${m.ready && xWouldBeZero(c, m.id, false) ? "x-zero" : ""} ${affectedMods.includes(m.id) ? "affected" : ""} ${energyFor(m.id) ? `energy-target ${energyFor(m.id)!.toLowerCase()}` : ""} ${taking ? "energy-source" : ""} ${payLit ? `pay-lit ${resCard!.col.toLowerCase()}` : ""}`}
              onClick={folded ? () => setModPeek(m.id) : st.onClick}
              folded={folded}
              peek={modTight && modPeek === m.id}
              press={actors?.modules.get(m.id) ? modulePress(`module:${m.id}`, [], [actors.modules.get(m.id)], actors.modules.get(m.id), d.effect) : undefined}
            >
              {st.count !== undefined && <SplitCount n={st.count} onMinus={() => subSplit(String(m.id))} />}
            </ModuleCard>
          );
        })}
      </aside>



      {missionIntro === s.mission && !prepQ && <MissionIntro data={data} state={s} onDone={() => setMissionIntro(undefined)} />}
      {/* The outro (designer 2026-11-16): the last mission is won and scored, the Upgrade sheet closed; or the game is lost or conceded (a loss outro, 2026-11-24). */}
      {!realQ && hasOutro(real.state) && !upOpen && !win && <VictoryOutro data={data} state={real.state} onLeave={p.onLeave} />}
      {win && (
        <MissionWin
          key={win.state.events?.at(-1)?.seq ?? 0}
          show={win}
          onHold={setHold}
          onShake={(f) => (shakeRef.current = f)}
          onDone={() => setWin(undefined)}
          killOn={killOn}
        />
      )}
      {(win || killOn) && (
        <CelebrationSkip
          dimAround={killOn}
          onSkip={() => {
            setSkipAll((n) => n + 1);
            setKillOn(false);
            setHold(0);
            setWin(undefined);
          }}
        />
      )}
      {prepQ && <MissionPrep data={data} state={s} q={prepQ} onAnswer={(kind, value) => send(kind === "several" ? { kind, value: value as string[] } : { kind, value: value as string })} />}
      {upOpen && (
        <UpgradeSheet
          data={data}
          state={real.state}
          q={realQ}
          onAnswer={(a) => {
            if (a.kind === "yesno" && a.value) setUpOpen(false);
            onAnswer([a]);
          }}
          onContinue={() => setUpOpen(false)}
        />
      )}
      {resCard && (
        <PopCard at={resCard.at} label={`${resCard.col} energy`} className="res-card" keepFor="[data-reserve]" onClose={() => setResCard(undefined)}>
          <ReserveCard state={s} col={resCard.col} lit={payLitIds.length} />
        </PopCard>
      )}
      {modSel && <ModulePops id={modSel.id} pops={modPops} />}
      {energyQ && <EnergyPopups q={energyQ} onPick={(id) => send({ kind: "option", value: id })} />}
      {energyQ?.energyFrom && hasField && <FlareEnergyChips q={energyQ} sector={sectorOf(s, energyQ.energyFrom)} onPick={(id) => send({ kind: "option", value: id })} onNote={(text) => setNote({ text, warn: true, at: Date.now() })} />}
      {takeQ && <EnergyPopups q={takeQ} take={{ state: s, data }} onPick={(id) => send({ kind: "option", value: id })} />}
      {popup && (
        <PopupMenu
          key={`${popup.at ?? ""}:${popup.title}`}
          popup={popup}
          bubbleW={bubbleW}
          onPick={answer}
          onClose={() => {
            setPopup(undefined);
            setRowSel(undefined);
            setMechaSel(undefined);
          }}
          tapThrough={(x, y) => {
            // One tap on another clickable unit or sector: the old pop-up goes and the new one opens.
            const id = choosableAt(x, y);
            if (!id || id === popup.at || (s.tiles[popup.at ?? ""] && Object.keys(s.field).find((k) => s.field[k]!.includes(popup.at!)) === id)) return false;
            pointer.current = { x, y };
            setPopup(undefined);
            setRowSel(undefined);
            pick(id);
            return true;
          }}
        />
      )}
      {confirm && <ConfirmBox confirm={confirm} onClose={() => setConfirm(undefined)} />}

      {showLog && (
        <section className="log panel">
          <h3>Log</h3>
          <ol>
            {s.log
              .slice(-200)
              .reverse()
              .map((e, i) => (
                <li key={i}>
                  {e.text} {e.rule && <span className="rule">[{e.rule}]</span>}
                </li>
              ))}
          </ol>
        </section>
      )}
    </div>
  );
}

/**
 * Modules panel order (designer 2026-11-07): Yellow, Red, Blue; then printed
 * cost, highest first, X last; ties in the order you gained them.
 */
export function sortedModules<M extends { id: number }>(c: Parameters<typeof moduleDef>[0], mods: M[]): M[] {
  const rank = { Yellow: 0, Red: 1, Blue: 2 } as const;
  const cost = (id: number) => {
    const x = moduleDef(c, id).cost;
    return x === "X" ? -1 : Number(x);
  };
  return mods
    .map((m, i) => ({ m, i }))
    .sort((a, b) => rank[moduleDef(c, a.m.id).colour] - rank[moduleDef(c, b.m.id).colour] || cost(b.m.id) - cost(a.m.id) || a.i - b.i)
    .map((x) => x.m);
}

/** The energy one answer places: a placeholder glyph until the designer's art (spec "Art"). */
/**
 * The card of one Reserve colour (designer 2026-11-21, round 25, I33): how much of it is in the
 * Reserve, on your Modules and left in the Supply (of 15), and how paying works (8.6); with the Heat
 * module, how Overclock turns extra energy into Heat (H6).
 */
function ReserveCard({ state, col, lit }: { state: GameState; col: "Yellow" | "Red" | "Blue"; lit: number }) {
  const onMods = state.player.modules.reduce((a, m) => a + m.energy[col], 0);
  return (
    <>
      <b>
        <EnergyGlyph colour={col} /> {col} energy
      </b>
      <ul className="res-counts">
        <li>
          In your Reserve <b>{state.player.reserve[col]}</b>
        </li>
        <li>
          On your Modules <b>{onMods}</b>
        </li>
        <li>
          Left in the Supply
          <span>
            <b>{state.supply.energy[col]}</b> of {ENERGY_PER_COLOUR}
          </span>
        </li>
      </ul>
      <p className="small">{lit ? `Lit: the ${lit === 1 ? "ready Module" : `${lit} ready Modules`} it can pay for now (Overload Modules, on a red background, run only in an Overload).` : `No ready ${col} Module of yours can be paid for now.`}</p>
      <p>
        A Module is paid in its own colour: the energy on it first, then your Reserve (8.6).
      </p>
      {state.settings.heatModule && (
        <p>
          <b>Overclock (Heat module):</b> when you run a Module, pay 2 extra energy of its colour to gain 1 Heat; then you may pay 1 extra Yellow to gain 1 more Heat (H6). Select the Module and use its Overclock pop-ups.
        </p>
      )}
    </>
  );
}

export function EnergyGlyph({ colour }: { colour: "Yellow" | "Red" | "Blue" }) {
  return (
    <span className={`glyph ${colour.toLowerCase()}`} aria-label={`${colour} energy`}>
      {colour[0]}
    </span>
  );
}

/** A Power Node's Alert pop-up (designer 2026-11-08): "Gain" and the energy (or Heat) as glyphs. */
function ChipLabel({ chips, label }: { chips: NonNullable<Option["chips"]>; label: string }) {
  if (chips.length === 0) return <span>{label}</span>;
  const heat = chips.every((x) => x === "Heat");
  return (
    <span className="chip-label" aria-label={label}>
      <span>Gain</span>
      <span className="chips">
        {heat ? (
          <>
            <b>{chips.length}</b>
            <Flame />
            <span>Heat</span>
          </>
        ) : (
          chips.map((x, i) => <EnergyGlyph key={i} colour={x as "Yellow" | "Red" | "Blue"} />)
        )}
      </span>
    </span>
  );
}

/**
 * Energy on Modules (designer 2026-11-07): a pop-up to the left of every
 * Module that can take one of the waiting energies, with an arrow to it and
 * the energy's glyph. One tap places one energy; several colours (a Power
 * Node) show all their pop-ups at once, placed in any order.
 */
function EnergyPopups({ q, onPick, take }: { q: Question & { kind: "option" }; onPick: (id: string) => void; take?: { state: GameState; data: GameData } }) {
  const ids = take ? q.options.filter((o) => /^\d+$/.test(o.id)).map((o) => o.id) : q.options.filter((o) => !o.id.startsWith("supply:") && q.energy?.[o.id]).map((o) => o.id);
  const n = q.energyN ?? 1;
  const [pos, setPos] = useState<Record<string, { x: number; y: number; inside: boolean } | undefined>>({});
  const W = 132;
  useLayoutEffect(() => {
    // Bring every target Module into view when they fit (the last, then the first wins if not).
    document.querySelector(`[data-module="${ids[ids.length - 1]}"]`)?.scrollIntoView({ block: "nearest" });
    document.querySelector(`[data-module="${ids[0]}"]`)?.scrollIntoView({ block: "nearest" });
    const place = () => {
      const next: typeof pos = {};
      for (const id of ids) {
        const el = document.querySelector(`[data-module="${id}"]`);
        const panel = el?.closest(".panel");
        if (!el || !panel) continue;
        const r = el.getBoundingClientRect();
        const pr = panel.getBoundingClientRect();
        const y = r.top + r.height / 2;
        if (y < pr.top || y > pr.bottom) continue; // scrolled out of view
        // No room on the left (phone layout): sit inside the Module's right end, clear of its name.
        const inside = r.left < W + 24;
        next[id] = { x: inside ? r.right - W - 10 : r.left - W - 14, y, inside };
      }
      setPos(next);
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [ids.join(",")]);
  return (
    <>
      {ids.map((id, i) => {
        const p = pos[id];
        if (!p) return null;
        // Taking energy away (designer 2026-11-08): the same pop-up, dashed, with an arrow pointing out of the Module.
        if (take) {
          const m = take.state.player.modules.find((x) => String(x.id) === id);
          const cols = (["Yellow", "Red", "Blue"] as const).filter((k) => (m?.energy[k] ?? 0) > 0);
          const n = cols.reduce((a, k) => a + (m?.energy[k] ?? 0), 0);
          return (
            <button key={`${q.prompt}:${id}`} className={`energy-pop take ${(cols[0] ?? "Yellow").toLowerCase()} ${p.inside ? "inside" : ""}`} style={{ left: p.x, top: p.y, width: W, animationDelay: `${i * 50}ms, ${i * 50 + 300}ms` }} onClick={() => onPick(id)} aria-label={q.takeEnergy === "all" ? `Remove all ${n} energy from this Module` : "Remove 1 energy from this Module"}>
              <HudIcon text="supply" className="out-arrow" />
              {cols.slice(0, 2).map((k) => (
                <EnergyGlyph key={k} colour={k} />
              ))}
              <span>{q.takeEnergy === "all" ? `−${n} all` : "−1"}</span>
            </button>
          );
        }
        const col = q.energy![id]!;
        return (
          <button key={`${q.prompt}:${id}`} className={`energy-pop ${col.toLowerCase()} ${p.inside ? "inside" : ""}`} style={{ left: p.x, top: p.y, width: W, animationDelay: `${i * 50}ms, ${i * 50 + 300}ms` }} onClick={() => onPick(id)} aria-label={`Place ${n} ${col} energy on this Module`}>
            <EnergyGlyph colour={col} />
            <span>
              +{n} {col}
            </span>
          </button>
        );
      })}
    </>
  );
}

function SplitCount({ n, onMinus }: { n: number; onMinus: () => void }) {
  return (
    <span className="split-count">
      <b>+{n}</b>
      {n > 0 && (
        <button
          className="mini"
          aria-label="Take one back"
          onClick={(e) => {
            e.stopPropagation();
            onMinus();
          }}
        >
          −
        </button>
      )}
    </span>
  );
}


/** A long label "Name: what it does" shows the name in bold and the rest smaller, cut to fit. */
/** Short pop-up labels for long Mecha abilities (designer 2026-11-10); the full text stays on the card. */
const SHORT_ABILITY: Record<string, string> = { M_05: "Jump: Jump over units to Dark space" };
function popLabel(id: string, label: string): string {
  const m = /:ability:([A-Z]_\d\d)$/.exec(id);
  return (m && SHORT_ABILITY[m[1]!]) || label;
}

function BubbleLabel({ text }: { text: string }) {
  const i = text.indexOf(": ");
  if (text.length <= 30 || i < 0 || i > 24)
    return (
      <span>
        <UnitText text={text} />
      </span>
    );
  return (
    <span className="two">
      <b>
        <UnitText text={text.slice(0, i)} />
      </b>
      <small>
        <UnitText text={text.slice(i + 2)} />
      </small>
    </span>
  );
}

/**
 * A unit's or sector's pop-up (designer 2026-11-07): each action in its own
 * bubble of one standard width, side by side, the row centred on the unit.
 * Long labels get a smaller font and are cut to three lines (the full text
 * shows on hover and is read out). Bubbles spring in (ease-out elastic) and
 * shrink away when one is chosen or the pop-up is closed.
 */
function PopupMenu({ popup, onPick, onClose, tapThrough, bubbleW }: { popup: Popup; onPick: (id: string) => void; onClose: () => void; tapThrough: (x: number, y: number) => boolean; bubbleW: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: popup.x, top: popup.y });
  const [leaving, setLeaving] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    // Centre the group on the unit, kept on screen.
    setPos({ left: Math.max(8, Math.min(popup.x - w / 2, window.innerWidth - w - 8)), top: Math.max(8, Math.min(popup.y - h / 2, window.innerHeight - h - 8)) });
    el.querySelector("button")?.focus({ preventScroll: true });
  }, [popup]);
  const leave = (then: () => void) => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(then, 170);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && leave(onClose);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose, leaving]);
  const items = [...popup.options.map((o) => ({ id: o.id, label: popLabel(o.id, o.label), chips: o.chips, go: () => leave(() => onPick(o.id)), main: popup.commit || o.chips !== undefined })), ...(popup.next ? [{ id: "next", label: popup.next.label, go: popup.next.go, main: false }] : [])];
  return (
    <div className="popup-back" onPointerDown={(e) => (isRightPress(e) ? leave(onClose) : e.target === e.currentTarget && !leaving && !tapThrough(e.clientX, e.clientY) && leave(onClose))}>
      <div ref={box} className={`popup bubbles ${leaving ? "leaving" : ""}`} role="menu" aria-label={popup.title} style={{ ...pos, ["--bw" as string]: `${bubbleW}px`, ["--bs" as string]: String(bubbleW < 120 ? 0.92 : bubbleW / 120) }}>
        <div className="popup-title">
          <UnitText text={/^Dark sector|^Sector/.test(popup.title) ? popup.title : popup.title.replace(/ in \(-?\d+,-?\d+\)/, "")} />
        </div>
        <div className="bubble-row">
          {items.map((o, i) => (
            <button key={`${popup.title}:${o.id}`} role="menuitem" title={o.label} className={`bubble ${o.main ? "primary" : ""} ${o.label.length > 60 ? "tiny" : o.label.length > 30 ? "small-text" : ""}`} style={{ animationDelay: `${i * 45}ms` }} onClick={o.go}>
              {"chips" in o && o.chips ? <ChipLabel chips={o.chips} label={o.label} /> : <><HudIcon text={o.label} /><BubbleLabel text={o.label} /></>}
            </button>
          ))}
        </div>
        {popup.note && <p className="popup-note">{popup.note}</p>}
      </div>
    </div>
  );
}

function ConfirmBox({ confirm, onClose }: { confirm: Confirm; onClose: () => void }) {
  return (
    <div className="textbox-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className={`textbox card hud-box ${confirm.danger ? "alert" : ""}`} role="dialog" aria-label={confirm.title}>
        <h2>
          <HudIcon text={confirm.danger ? "Alert is" : (confirm.yes ?? "")} /> {confirm.title}
        </h2>
        <p>{confirm.text}</p>
        <div className="row">
          <button className={confirm.danger ? "danger" : "primary"} onClick={confirm.onYes}>
            {confirm.yes}
          </button>
          <button onClick={onClose}>Cancel</button>
        </div>
      </section>
    </div>
  );
}

/** Questions answered by tapping the board show a slim banner on the Field; the rest a card. */
function onBoard(q: Question): boolean {
  if (q.kind === "units" || q.kind === "sectors") return true;
  if (q.kind === "split") return q.pick !== undefined;
  if (q.kind === "option" || q.kind === "order") return q.pick !== undefined || q.rows !== undefined || q.energy !== undefined || q.takeEnergy !== undefined || q.options.some((o) => o.on);
  return false;
}

/**
 * A question card over the Field (designer 2026-11-08). While you press anywhere
 * outside it, it turns almost transparent, so the board under it can be seen.
 */
function QCard({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) setPeek(true);
    };
    const up = () => setPeek(false);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);
  return (
    <div ref={ref} className={`q-card ${peek ? "peek" : ""}`} aria-live="polite">
      {children}
    </div>
  );
}

type LookTile = { tile: string; unitId: string; sector?: string | undefined; rule?: string | undefined };

/** What the player just looked at, by sector, top first (placeholder glyphs until the designer's art). */
function LookCard({ data, tiles, onClose }: { data: GameData; tiles: LookTile[]; onClose: () => void }) {
  const by = new Map<string, LookTile[]>();
  for (const t of tiles) by.set(t.sector ?? "", [...(by.get(t.sector ?? "") ?? []), t]);
  return (
    <div className="look-card" role="status" onPointerDown={(e) => e.stopPropagation()}>
      <div className="look-head">
        <b>You looked at</b>
        <button className="mini" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
      {[...by].map(([k, ts]) => (
        <div key={k} className="look-row">
          <span className="small">{k ? `(${k}), top first` : "Taken"}</span>
          <div className="look-tiles">
            {ts.map((t) => {
              const u = data.units.byId.get(t.unitId);
              return (
                <span key={t.tile} className={`look-tile t-${(u?.type ?? "x").toLowerCase()}`} title={u ? `${t.unitId} (${u.type}, Level ${u.level ?? "?"})` : t.unitId}>
                  <UnitGlyph id={t.unitId} size={34} />
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Placeholder glyph for a unit type (designer 2026-11-08: real images later). */
export function typeGlyph(type: string): string {
  return type === "Sleeper" ? "Z" : type[0]!.toUpperCase();
}

/**
 * The second bubble: what the player has looked at in this sector (round 24). Round 28 (designer
 * 2026-11-22): small and in one row, glyphs only: an eye, then the tiles from the top down with an
 * arrow between each ("?" for one not looked at), then the sector's number of tiles.
 */
function SeenInfo({ data, rows, total, dark }: { data: GameData; rows: ReturnType<typeof seenInSector>; total: number; dark: boolean }) {
  return (
    <span className="seen-strip" aria-label={`Looked at in this sector, ${dark ? "from the top" : "beneath the unit"}, down`}>
      <svg className="seen-eye" viewBox="0 0 24 16" width="20" height="14" aria-hidden="true">
        <path d="M1 8c3-4.5 6.6-7 11-7s8 2.5 11 7c-3 4.5-6.6 7-11 7S4 12.5 1 8z" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="8" r="3.2" fill="currentColor" />
      </svg>
      <span className="seen-from">{dark ? "top" : "under"}</span>
      {rows.map((r, i) => {
        const u = r.unitId ? data.units.byId.get(r.unitId) : undefined;
        return (
          <span key={r.tile} className="seen-row" title={`${r.label}: ${u ? u.type : "not looked at"}`}>
            {i > 0 && (
              <span className="seen-arrow" aria-hidden="true">
                ›
              </span>
            )}
            {r.unitId ? <UnitGlyph id={r.unitId} size={22} /> : <span className="seen-q">?</span>}
          </span>
        );
      })}
      <span className="seen-total" data-seen-total={total} title={`${total} tile${total === 1 ? "" : "s"} in this sector`}>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
          <path d="M8 1l6 3.5v7L8 15l-6-3.5v-7z" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        {total}
      </span>
    </span>
  );
}

/** The card text of a sector, as a bubble over the Field that nothing else moves for (designer 2026-11-08). */
function InfoBubble({ data, state, sector }: { data: GameData; state: GameState; sector: string }) {
  const field = document.querySelector<HTMLElement>(".field");
  const centres: Record<string, [number, number]> = JSON.parse(field?.dataset.sectors ?? "{}");
  const at = centres[sector];
  const tileH = Number(field?.dataset.tile ?? 80);
  const w = field?.clientWidth ?? 400;
  if (!at) return null;
  const rows = seenInSector(state, sector);
  const stackHere = state.field[sector] ?? [];
  // Designer 2026-11-22: a Dark sector with tiles looked at shows only the second bubble (no "Dark sector. N tiles.").
  const darkSeen = rows.length > 0 && !!stackHere.length && !state.tiles[stackHere.at(-1)!]!.faceUp;
  const bw = isWide() ? 406 : 280; // 1.45 times as wide on the big PC screen (styles.css)
  // Round 28 (designer 2026-11-22): the second bubble is one small row, always right under the first.
  const room = rows.length > 0 ? (darkSeen ? 50 : 136) : 90;
  const above = at[1] - tileH / 2 > room;
  const tw = darkSeen ? Math.min(bw, 96 + rows.length * 34) : bw;
  const style = { left: Math.max(8, Math.min(at[0] - tw / 2, w - tw - 8)), top: above ? at[1] - tileH / 2 - 6 : at[1] + tileH / 2 + 6 };
  const main = (
    <div className="info-bubble" key="main">
      <HoverInfo data={data} state={state} sector={sector} />
    </div>
  );
  const seen = rows.length > 0 && (
    <div className="info-bubble seen-bubble" key="seen" data-seen={rows.filter((r) => r.unitId).length}>
      <SeenInfo data={data} rows={rows} total={stackHere.length} dark={darkSeen} />
    </div>
  );
  return (
    <div className={`info-pair ${above ? "above" : "below"} stacked`} style={style}>
      {darkSeen ? seen : [main, seen]}
    </div>
  );
}

/**
 * A unit's card text (designer 2026-11-10): "Type. Level N. Strength N" in bold, then one line per
 * trigger ("Drain: ...", bold trigger name), then a description if any, then how many tiles lie
 * beneath. No [1] [2] [3] step numbers.
 */
export function HoverInfo({ data, state, sector, tileId }: { data: GameData; state: GameState; sector: string; tileId?: string }) {
  const c = { data, state };
  const stackHere = state.field[sector] ?? [];
  // A tile in the hand (looked at, being put back: StackPicker) is shown face up, with no "beneath" line.
  const top = tileId ?? stackHere.at(-1);
  // A Dark sector (round 24): how many tiles; what was looked at is in the second bubble (seenInSector).
  if (top && !tileId && !state.tiles[top]!.faceUp) return <b>Dark sector. {stackHere.length} tile{stackHere.length === 1 ? "" : "s"}.</b>;
  if (!top || (!tileId && !state.tiles[top]!.faceUp)) return <span>{sectorLine(data, state, sector)}</span>;
  const d = unitDef(c, top);
  const t = tile(state, top);
  const camp = data.campaigns.find((x) => x.prefix === state.campaign);
  const omega = camp?.omega.find((o) => o.id === d.id);
  const clean = (x: string) => x.replace(/\s*\[\d+\]\s*/g, " ").replace(/\s+/g, " ").trim();
  const safe = <T,>(f: () => T): T | undefined => {
    try {
      return f();
    } catch {
      return undefined;
    }
  };
  const lv = d.type === "Flare" ? undefined : safe(() => level(c, top));
  const str = d.type === "Flare" ? undefined : safe(() => strength(c, top));
  const head = [d.type, lv !== undefined ? `Level ${lv}` : "", str !== undefined ? `Strength ${str}` : ""].filter(Boolean).join(". ") + ".";
  const lines: [string, string][] = [];
  // Sentinels, Flares and Sleepers resolve their effect when their Alert is resolved (4.4-4.6).
  if (d.text.activate && d.text.activate !== "none") lines.push(["Alert", d.text.activate]);
  if (d.text.ability) {
    const m = /^(Command|Passive|Expend|Overload|\[Overload\][^:]*):\s*(.*)$/s.exec(d.text.ability);
    lines.push(m ? [m[1]!, m[2]!] : ["Ability", d.text.ability]);
  }
  if (d.text.drain) lines.push(["Drain", d.text.drain]);
  if (d.text.destroyed) lines.push(["Destroyed", d.text.destroyed]);
  if (omega?.atOverload) lines.push(["At Overload", omega.atOverload]);
  if (omega?.destroyed) lines.push(["Destroyed", omega.destroyed]);
  // Description: what the card is in this game (an Omega's role, a Wreck), when there is one.
  const desc = [omega ? `${omega.role}.` : "", t.tokens.wreck ? "A Wreck." : ""].filter(Boolean).join(" ");
  const below = stackHere.length - 1;
  return (
    <span className="info-lines">
      <b>{head}</b>
      {lines.map(([k, v], i) => (
        <span key={i}>
          <b>{k}:</b> {clean(v)}
        </span>
      ))}
      {desc && <span>{desc}</span>}
      {!tileId && <b>{below === 0 ? "No tiles beneath" : `${below} tile${below === 1 ? "" : "s"} beneath`}</b>}
    </span>
  );
}

function GameOver({ state, onLeave }: { state: GameState; onLeave: () => void }) {
  const e = state.ending;
  const pt = state.settings.playtest;
  if (pt)
    return (
      <div data-playtest-end={state.outcome?.result ?? "lost"}>
        <h3>Playtest: {state.outcome?.result === "won" ? "mission won" : state.outcome?.result === "conceded" ? "mission conceded" : "mission lost"}</h3>
        <p>{state.outcome?.reason}</p>
        <button className="primary" onClick={onLeave}>
          Back to the editor
        </button>
      </div>
    );
  return (
    <div>
      <h3>Game over</h3>
      <p>{state.outcome?.reason}</p>
      {e && (
        <>
          <p>
            <b>Score {e.score}</b>
          </p>
          <ul>
            {e.parts.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
          {e.highScore && <p className="notice">New {e.highScore === "veteran" ? "Veteran ★ " : ""}high score!</p>}
        </>
      )}
      <button className="primary" onClick={onLeave}>
        Back to the menu
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------

function QuestionPanel(p: { data: GameData; state: GameState; q: Question; selected: string[]; setSelected: (x: string[]) => void; onAnswer: (a: Answer) => void; split: Record<string, number>; onResetSplit: () => void }) {
  const { q, state } = p;
  const [amount, setAmount] = usePerQuestion(q, q.kind === "amount" ? q.min : 0);
  const [split, setSplit] = usePerQuestion<Record<string, number>>(q, {});
  const head = (
    <p className="prompt">
      {q.prompt} <span className="rule">rule {q.rule}</span>
    </p>
  );
  switch (q.kind) {
    case "option":
    case "order": {
      // Options naming things on the screen are answered there; the rest stay buttons here.
      const onScreen = (id: string) =>
        q.rows !== undefined ||
        q.options.find((o) => o.id === id)?.on !== undefined ||
        (q.pick === "modules" ? state.player.modules.some((m) => String(m.id) === id) : q.pick === "units" ? state.tiles[id] !== undefined : false);
      const rest = q.options.filter((o) => !onScreen(o.id));
      const there = q.options.length - rest.length;
      return (
        <div>
          {head}
          {there > 0 && (
            <p className="small">
              {q.takeEnergy ? "Tap a pop-up beside a Module to take its energy away." : q.energy ? "Tap an energy pop-up beside a Module to place that energy there, one at a time, in any order." : q.rows ? "Click a sector of the row you want on the Field (the highlighted sectors), then confirm it in the pop-up." : `Click ${q.pick === "modules" ? "one of the highlighted Modules" : "a highlighted unit or sector on the Field"}.`}
            </p>
          )}
          <div className="choices">
            {rest.map((o) => (
              <button key={o.id} className={o.id === "concede" ? "danger" : ""} onClick={() => p.onAnswer({ kind: q.kind, value: o.id } as Answer)}>
                {q.energy?.[o.id] && <EnergyGlyph colour={q.energy[o.id]!} />} <UnitText text={o.label} />
              </button>
            ))}
          </div>
        </div>
      );
    }
    case "yesno":
      return (
        <div>
          {head}
          <div className="choices">
            <button className="primary" onClick={() => p.onAnswer({ kind: "yesno", value: true })}>
              Yes
            </button>
            <button onClick={() => p.onAnswer({ kind: "yesno", value: false })}>No</button>
          </div>
        </div>
      );
    case "units":
    case "sectors": {
      const single = q.min === 1 && q.max === 1;
      const ok = p.selected.length >= q.min && p.selected.length <= q.max;
      const what = q.kind === "units" ? "unit" : "sector";
      return (
        <div>
          {head}
          <p className="small">
            {single ? `Click a highlighted ${what} on the Field.` : `Click ${q.min === q.max ? q.min : `${q.min} to ${q.max}`} highlighted ${what}s on the Field (click again to unselect), then Confirm.`}
          </p>
          {!single && (
            <button className="primary" disabled={!ok} onClick={() => p.onAnswer({ kind: q.kind, value: p.selected } as Answer)}>
              Confirm ({p.selected.length})
            </button>
          )}
        </div>
      );
    }
    case "several": {
      const ok = p.selected.length >= q.min && p.selected.length <= q.max;
      return (
        <div>
          {head}
          <div className="choices">
            {q.options.map((o) => (
              <button key={o.id} className={p.selected.includes(o.id) ? "on" : ""} onClick={() => p.setSelected(p.selected.includes(o.id) ? p.selected.filter((x) => x !== o.id) : [...p.selected, o.id])}>
                <UnitText text={o.label} />
              </button>
            ))}
          </div>
          <button className="primary" disabled={!ok} onClick={() => p.onAnswer({ kind: "several", value: p.selected })}>
            Confirm ({p.selected.length})
          </button>
        </div>
      );
    }
    case "amount":
      return (
        <div>
          {head}
          <div className="stepper">
            <button onClick={() => setAmount(Math.max(q.min, amount - 1))}>−</button>
            <b>{amount}</b>
            <button onClick={() => setAmount(Math.min(q.max, amount + 1))}>+</button>
            <span className="small">
              ({q.min} to {q.max})
            </span>
          </div>
          <button className="primary" onClick={() => p.onAnswer({ kind: "amount", value: amount })}>
            Confirm
          </button>
        </div>
      );
    case "split": {
      if (q.pick) {
        const sum = Object.values(p.split).reduce((a, b) => a + b, 0);
        const things = q.pick === "modules" ? "highlighted Modules" : q.pick === "bays" ? "highlighted Bays" : q.pick === "reserve" ? "highlighted colours in your Reserve" : "highlighted units on the Field";
        return (
          <div>
            {head}
            <p className="small">
              Click the {things}: each click adds 1. {sum} of {q.total} placed; the last one confirms.
            </p>
            {sum > 0 && <button onClick={p.onResetSplit}>Start again</button>}
          </div>
        );
      }
      const sum = Object.values(split).reduce((a, b) => a + b, 0);
      return (
        <div>
          {head}
          {q.buckets.map((b) => {
            const n = split[b.id] ?? 0;
            return (
              <div key={b.id} className="stepper">
                <span className="bucket">{b.label}</span>
                <button onClick={() => setSplit({ ...split, [b.id]: Math.max(0, n - 1) })}>−</button>
                <b>{n}</b>
                <button onClick={() => setSplit({ ...split, [b.id]: Math.min(b.max, n + 1, n + (q.total - sum)) })}>+</button>
                <span className="small">up to {b.max}</span>
              </div>
            );
          })}
          <p className="small">
            {sum} of {q.total} assigned
          </p>
          <button className="primary" disabled={sum !== q.total} onClick={() => p.onAnswer({ kind: "split", value: split })}>
            Confirm
          </button>
        </div>
      );
    }
  }
}

/** Where each Anomaly reward goes (5.5): that part of the screen lights while the pointer rests on it. */
const REWARD_PLACE: Record<string, string> = { repair: "flagship", energy: "reserve", upgrade: "mission" };

/** The sectors whose unit (or Cleared sector) counts towards an Anomaly card (5.5). */
function meets(c: { data: GameData; state: GameState }, terms: readonly string[]): string[] {
  return sectorKeys(c.state).filter((k) => {
    const st = sectorState(c.state, k);
    if (st === "cleared") return terms.includes("Cleared sector");
    if (st !== "occupied") return false;
    const type = unitType(c, c.state.field[k]!.at(-1)!);
    return terms.includes(type) || (terms.includes("non-Bot unit") && type !== "Bot");
  });
}

/** The sector of the unit named by an answer ("units" [tile], or "mecha:<tile>:..."). */
function moverOf(s: GameState, a: Answer | undefined): string | undefined {
  const words = a?.kind === "units" ? a.value : a?.kind === "option" ? a.value.split(/[:|]/) : [];
  const tile = words.find((w) => s.tiles[w]);
  return tile === undefined ? undefined : sectorKeys(s).find((k) => s.field[k]!.includes(tile));
}

/** The line at the foot for a choice made on the Field: "F_08: reveal a unit" with its source named. */
function pickLine(data: GameData, prompt: string, rule: string): string {
  const { title } = askText(prompt, rule);
  const src = sourceOf(prompt, rule);
  return `${src ? `${sourceName(src, data)}: ` : ""}${plainSectors(title)}`;
}

/**
 * A question during a mission that is not answered on the Field's own things (designer 2026-11-10,
 * reworked 2026-12-27): the bar at the foot of the Field (FieldAsk.tsx). Whatever the answer belongs
 * to is pointed at: a Reserve colour, a Module, a Bay; and what an answer would touch lights up while
 * the pointer rests on it.
 */
function FieldQuestion(p: { data: GameData; state: GameState; q: Question; selected: string[]; setSelected: (x: string[]) => void; onAnswer: (a: Answer) => void; split: Record<string, number>; onResetSplit: () => void; onAddSplit: (id: string) => void; onSubSplit: (id: string) => void; onPeek: (id: string | undefined) => void }) {
  const { q, state } = p;
  const [amount, setAmount] = usePerQuestion(q, q.kind === "amount" ? q.min : 0);
  const asked = askText(q.prompt, q.rule);
  const title = plainSectors(asked.title);
  const from = asked.from;
  const legacy = (
    <div className="q-legacy">
      <QuestionPanel data={p.data} state={state} q={q} selected={p.selected} setSelected={p.setSelected} onAnswer={p.onAnswer} split={p.split} onResetSplit={p.onResetSplit} />
    </div>
  );
  const modName = (id: string) => moduleDef({ data: p.data, state }, Number(id)).name;
  switch (q.kind) {
    case "yesno":
      return (
        <AskBubble title={title} from={from}>
          <AskOptions
            options={[
              { id: "yes", label: "Yes", tone: "primary" },
              { id: "no", label: "No" },
            ]}
            onPeek={p.onPeek}
            onPick={(id) => p.onAnswer({ kind: "yesno", value: id === "yes" })}
          />
        </AskBubble>
      );
    case "option":
    case "order": {
      const kind = q.kind;
      const pick = (id: string) => p.onAnswer({ kind, value: id } as Answer);
      const isModule = (id: string) => state.player.modules.some((m) => String(m.id) === id);
      const onScreen = (id: string) => q.rows !== undefined || q.options.find((o) => o.id === id)?.on !== undefined || (q.pick === "modules" ? isModule(id) : q.pick === "units" ? state.tiles[id] !== undefined : false);
      const rest = q.options.filter((o) => !onScreen(o.id));
      const there = q.options.length - rest.length;
      if (q.energy) {
        // Energy to place (4.6): tags beside the Modules, a tray for what goes back to the Supply.
        const left = q.energyLeft ?? {};
        const chips = COLOURS.flatMap((k) => Array.from({ length: left[k] ?? 0 }, () => k));
        const supply = rest.filter((o) => q.energy![o.id]);
        const other = rest.filter((o) => !q.energy![o.id]);
        return (
          <AskBubble
            icon="energy"
            title={q.energyFrom ? "Place the Flare's energy on your Modules" : title}
            text={there > 0 ? (q.energyFrom ? "Tap a tag beside a Module, or drag the energy there." : "Tap a tag beside a Module.") : "No Module can take it now."}
            from={from.replace(/^Place energy \(.*?\) · /, "")}
            status={
              chips.length > 0 && !q.energyFrom ? (
                <div className="hud-chips" aria-label="Energy left to place">
                  {chips.map((k, i) => (
                    <EnergyGlyph key={i} colour={k} />
                  ))}
                </div>
              ) : undefined
            }
          >
            {supply.length > 0 && (
              <div className="ask-choices supply-tray" data-supply-tray>
                <span className="tray-name">
                  <HudIcon text="supply" /> Back to the Supply
                </span>
                {supply.map((o) => (
                  <button key={o.id} className="ask-btn round" title={o.label} aria-label={o.label} onClick={() => pick(o.id)}>
                    <EnergyGlyph colour={q.energy![o.id]!} />
                  </button>
                ))}
              </div>
            )}
            {other.length > 0 && <AskOptions options={other.map((o) => ({ id: o.id, label: o.label }))} onPick={pick} />}
          </AskBubble>
        );
      }
      if (rest.length > 0 && rest.every((o) => o.id in REWARD_PLACE)) {
        // An Anomaly's reward (5.5): what you have now under each; its place on the screen lights.
        const co = p.data.companies.byId.get(state.player.company)!;
        const dmg = co.bays.reduce((a, b, i) => a + b.integrity - state.flagship[i]!, 0);
        const sub: Record<string, React.ReactNode> = {
          repair: `Damage now: ${dmg}`,
          energy: (
            <>
              Reserve:{" "}
              {COLOURS.map((k) => (
                <span key={k} className="sub-energy">
                  <EnergyGlyph colour={k} />
                  {state.player.reserve[k]}
                </span>
              ))}
            </>
          ),
          upgrade: "To spend when the mission ends",
        };
        const art: Record<string, React.ReactNode> = {
          energy: (
            <span className="reward-art">
              {COLOURS.map((k) => (
                <EnergyGlyph key={k} colour={k} />
              ))}
            </span>
          ),
        };
        return (
          <AskBubble icon="upgrade point" title={title} from={from}>
            <AskOptions options={rest.map((o): AskOption => ({ id: o.id, label: o.label, sub: sub[o.id], art: art[o.id] }))} onPeek={p.onPeek} onPick={pick} />
          </AskBubble>
        );
      }
      const modulePick = q.pick === "modules" && !q.takeEnergy;
      const hint = there === 0 ? undefined : q.takeEnergy ? "Tap a tag beside a Module to take its energy away." : modulePick ? "Tap a tag beside one of your Modules." : "Tap a lit unit or sector on the Field.";
      const verb = verbOf(q.prompt).label;
      return (
        <>
          <AskBubble title={title} text={hint} from={from}>
            {rest.length > 0 && <AskOptions options={rest.map((o): AskOption => ({ id: o.id, label: o.label, tone: o.id === "concede" ? "danger" : undefined }))} onPeek={p.onPeek} onPick={pick} />}
          </AskBubble>
          {modulePick && <PointBubbles items={q.options.filter((o) => isModule(o.id)).map((o) => ({ key: o.id, selector: `[data-module="${o.id}"]`, label: verb, onPress: () => pick(o.id) }))} />}
        </>
      );
    }
    case "amount":
      return (
        <AskBubble title={title} text={/ to /.test(title) ? undefined : `${q.min} to ${q.max}`} from={from}>
          <div className="ask-choices">
            <button className="ask-btn round" aria-label="One less" disabled={amount <= q.min} onClick={() => setAmount(Math.max(q.min, amount - 1))}>
              −
            </button>
            <b className="ask-amount">{amount}</b>
            <button className="ask-btn round" aria-label="One more" disabled={amount >= q.max} onClick={() => setAmount(Math.min(q.max, amount + 1))}>
              +
            </button>
            <button className="ask-btn primary" onClick={() => p.onAnswer({ kind: "amount", value: amount })}>
              <HudIcon text="Confirm" /> Confirm
            </button>
          </div>
        </AskBubble>
      );
    case "several": {
      const ok = p.selected.length >= q.min && p.selected.length <= q.max;
      return (
        <AskBubble title={title} from={from}>
          <AskOptions
            options={q.options.map((o): AskOption => ({ id: o.id, label: o.label, tone: p.selected.includes(o.id) ? "on" : undefined, ...(p.selected.includes(o.id) ? { icon: "Confirm" } : {}) }))}
            onPick={(id) => p.setSelected(p.selected.includes(id) ? p.selected.filter((x) => x !== id) : [...p.selected, id])}
          />
          <div className="ask-choices">
            <button className="ask-btn primary" disabled={!ok} onClick={() => p.onAnswer({ kind: "several", value: p.selected })}>
              <HudIcon text="Confirm" /> Confirm ({p.selected.length})
            </button>
          </div>
        </AskBubble>
      );
    }
    case "split": {
      const sum = Object.values(p.split).reduce((a, b) => a + b, 0);
      if (q.pick === "reserve") {
        // Energy gained or lost in chosen colours (designer 2026-12-27): tags hang under the Reserve's
        // counters and point at them; the sockets in the bar fill, a filled one can be taken back.
        const lose = /^Lose/.test(q.prompt);
        const energy = (id: string) => id as (typeof COLOURS)[number];
        return (
          <>
            <AskBubble
              icon="energy"
              title={lose ? `Lose ${q.total} energy` : `Gain ${q.total} energy`}
              text={lose ? "Choose the colours under your Reserve." : "Choose the colours: tap the tags under your Reserve."}
              from={from}
              status={<Sockets total={q.total} filled={q.buckets.flatMap((b) => Array.from({ length: p.split[b.id] ?? 0 }, () => ({ key: b.id, name: `${b.label} energy`, art: <EnergyGlyph colour={energy(b.id)} /> })))} onBack={p.onSubSplit} />}
            />
            <PointBubbles
              items={q.buckets.map((b) => ({
                key: b.id,
                selector: `[data-reserve="${b.id}"]`,
                label: lose ? "−1" : "+1",
                name: `${lose ? "Lose" : "Gain"} 1 ${b.label} energy`,
                art: <EnergyGlyph colour={energy(b.id)} />,
                below: true,
                tone: b.id.toLowerCase() as "yellow" | "red" | "blue",
                count: p.split[b.id] ?? 0,
                disabled: (p.split[b.id] ?? 0) >= b.max || sum >= q.total,
                onPress: () => p.onAddSplit(b.id),
              }))}
            />
          </>
        );
      }
      if (q.pick === "modules" || q.pick === "bays") {
        const sel = (id: string) => (q.pick === "modules" ? `[data-module="${id}"]` : `[data-bay="${id.replace(/^bay/, "")}"]`);
        return (
          <>
            <AskBubble
              title={title}
              text="Tap the tags."
              from={from}
              status={<Sockets total={q.total} filled={q.buckets.flatMap((b) => Array.from({ length: p.split[b.id] ?? 0 }, () => ({ key: b.id, name: b.label, art: "1" })))} onBack={p.onSubSplit} />}
            />
            <PointBubbles items={q.buckets.map((b) => ({ key: b.id, selector: sel(b.id), label: "+1", sub: q.pick === "modules" ? modName(b.id) : b.label, count: p.split[b.id] ?? 0, disabled: (p.split[b.id] ?? 0) >= b.max || sum >= q.total, onPress: () => p.onAddSplit(b.id) }))} />
          </>
        );
      }
      return (
        <AskBubble title={title} from={from}>
          {legacy}
        </AskBubble>
      );
    }
    default:
      return (
        <AskBubble title={title} from={from}>
          {legacy}
        </AskBubble>
      );
  }
}
const COLOURS = ["Yellow", "Red", "Blue"] as const;
