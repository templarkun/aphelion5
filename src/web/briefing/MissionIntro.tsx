/**
 * The mission intro before the Field (designer 2026-11-16; in 3D with the Company's Flagship since
 * 2026-12-25): she drops out of a jump and lays the mission's Field plate by plate while the mission's
 * name, objective and Threat stand beside it; then she jumps away and the camera lands exactly on the
 * Field (deploy/film.ts). As long as the first version, with the same sound at the same moments; a tap
 * skips to the end. Where the 3D film cannot be drawn, or is not ready when the logo gate opens, the
 * first version plays (MissionIntroFirst.tsx). Words come from the Campaign data and the game; nothing
 * here is a rule.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GameData } from "../../data/index.js";
import type { GameState } from "../../engine/state.js";
import { winStageReady } from "../celebrate/hd/win.js";
import { FieldView } from "../FieldView.js";
import { FILM_SOUND, playFilm, type FilmPlayer } from "../filmSound.js";
import { useFilmCover } from "../film/cover.js";
import { loreOf } from "./CampaignSelect.js";
import { DEPLOY, LEAD } from "./deploy/film.js";
import { HOLD, startDeploy, type DeployPlayer } from "./deploy/play.js";
import { gateLeft, gateShut } from "./Gate.js";
import { ms } from "./hud.js";
import { LOCK_BEFORE, MISSION_INTRO_MS, MissionIntroFirst, OUT_MS } from "./MissionIntroFirst.js";
import { eventText, missionLabel, objectiveText } from "./missionText.js";
import { readPref } from "./prefs.js";
import { playIntroBurn, playLaunch, playOrbitLock, playTransition } from "./soundHooks.js";
import { holdFlat, isFlat } from "../tilt.js";
import { briefStyle } from "./styles/index.js";
import { THREAT_NAMES } from "./types.js";

/** The film's clock starts this long before the logo gate is gone, ms: by then the doors are off the picture. */
const EARLY = 220;
/** How long it may wait to get ready when no gate hides it, ms. */
const WAIT = 2500;

interface Props {
  data: GameData;
  state: GameState;
  onDone: () => void;
}

export function MissionIntro(p: Props & { first?: boolean }) {
  const total = ms(MISSION_INTRO_MS);
  const [film, setFilm] = useState<"wait" | "hd" | "first">(() => (p.first || total <= 0 ? "first" : "wait"));
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<DeployPlayer | undefined>(undefined);
  useFilmCover(film === "wait");

  useEffect(() => {
    if (film !== "wait") return;
    const from = performance.now();
    const soft = readPref("aphelion5.softgl") === "1";
    let seen = "";
    const id = setInterval(() => {
      const ready = winStageReady();
      if (ready === undefined) return setFilm("first");
      // The Field has just come back into the page: wait until it keeps its place.
      const r = document.querySelector(".field")?.getBoundingClientRect();
      const place = r ? [r.left, r.top, r.width, r.height].join() : "";
      const still = !!r && r.width > 2 && place === seen;
      seen = place;
      if (ready && still && isFlat() && box.current) {
        player.current = startDeploy(box.current, p.state.player.company);
        if (player.current) return setFilm("hd");
      }
      const late = gateLeft() > 0 ? gateShut() <= 0 : performance.now() - from > WAIT;
      if (late && !soft) setFilm("first");
    }, 50);
    return () => clearInterval(id);
  }, [film]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => player.current?.end(), []);
  // A tilted board (a Feature) lies flat while the film lands on it, and leans back after it.
  useEffect(() => (film === "first" ? undefined : holdFlat()), [film === "first"]); // eslint-disable-line react-hooks/exhaustive-deps

  if (film === "first") return <MissionIntroFirst data={p.data} state={p.state} onDone={p.onDone} />;
  return (
    <div ref={box} className="mi mi-3d" data-mission-intro={p.state.mission} data-mission-film={film} style={{ "--mo": `${ms(OUT_MS)}ms` } as React.CSSProperties}>
      {film === "hd" && <Deploy {...p} total={total} player={player.current!} box={box} />}
    </div>
  );
}

/** The film running: its clock, its sound, its words. */
function Deploy({ data, state, onDone, total, player, box }: Props & { total: number; player: DeployPlayer; box: React.RefObject<HTMLDivElement | null> }) {
  const out = ms(OUT_MS);
  const [phase, setPhase] = useState<"doors" | "film" | "land" | "skip">("doors");
  useFilmCover(phase === "doors" || phase === "film");
  const now = useRef(phase);
  const sound = useRef<FilmPlayer | undefined>(undefined);
  const skip = useRef<() => void>(() => {});
  const camp = data.campaigns.find((c) => c.prefix === state.campaign);
  const m = camp?.missionById.get(state.mission);

  useEffect(() => {
    if (!m) return void onDone();
    const speed = MISSION_INTRO_MS / total;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (f: () => void, after: number) => timers.push(setTimeout(f, Math.max(0, after)));
    const step = (p: typeof phase) => setPhase((now.current = p));
    let from = 0;
    let raf = 0;
    let gone = false;
    const over = () => {
      if (gone) return;
      gone = true;
      onDone();
    };
    const away = () => {
      if (now.current !== "film" || readPref(HOLD)) return;
      step("land");
      playLaunch();
      playIntroBurn();
    };
    skip.current = () => {
      if (now.current !== "film") return;
      step("skip");
      playLaunch();
      playIntroBurn();
      sound.current?.skip();
      later(over, out);
    };
    const begin = () => {
      from = performance.now();
      step("film");
      playTransition();
      // The sound of the main intro (designer 2026-12-24): its score's biggest moment falls on her jump away.
      const hit = FILM_SOUND.intro.hit;
      sound.current = playFilm("intro", () => hit + (performance.now() - from - (total - out)) / 1000);
      later(() => now.current === "film" && playOrbitLock(), total - out - LOCK_BEFORE);
      later(away, total - out);
      // The clock on the wall ends it, whatever the pictures do (a hidden page draws none).
      if (!readPref(HOLD)) later(() => now.current !== "skip" && over(), total);
    };
    const wait = () => {
      if (gateLeft() <= EARLY) begin();
      else timers.push(setTimeout(wait, Math.max(10, gateLeft() - EARLY)));
    };
    wait();
    const frame = () => {
      const held = Number(readPref(HOLD)) || 0;
      const t = held > 0 ? held : from ? ((performance.now() - from) / 1000) * speed : Math.max(-LEAD, (-(gateLeft() - EARLY) / 1000) * speed);
      try {
        // Skipped: the ring opens on the Field over the moment she was in.
        player.frame(now.current === "skip" ? Math.min(t, DEPLOY.away) : Math.min(t, DEPLOY.total));
      } catch (e) {
        console.warn("The 3D mission intro stopped.", e);
        player.end();
        if (!from) begin();
        return skip.current();
      }
      if (box.current) {
        if (held > 0) box.current.dataset.held = String(held);
        else delete box.current.dataset.held;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      sound.current?.stop(3);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.classList.toggle("mi-out", phase === "skip");
    el.classList.toggle("mi-land", phase === "land");
    el.dataset.arrival = player.arrival;
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!m) return null;
  const lore = loreOf(state.campaign);
  const company = data.companies.byId.get(state.player.company)?.name ?? state.player.company;
  const cols = [...state.run.threat].sort();
  const ev = eventText(m);
  return (
    <div
      className={`mi-hud ${phase === "doors" ? "" : "on"}`}
      style={{ "--mt": `${total}ms`, "--mo": `${out}ms`, "--acc": briefStyle().acc } as React.CSSProperties}
      onPointerDown={() => skip.current()}
      role="status"
      aria-live="polite"
      aria-label={`${missionLabel(m)}. Tap to skip.`}
    >
      <div className="mi-head">
        <div className="mi-top">
          {lore.title} · {lore.sector}
        </div>
        <div className="mi-name">{missionLabel(m).toUpperCase()}</div>
        <div className="mi-co">{company}</div>
      </div>
      <div className="mi-foot">
        <ul className="mi-lines">
          <li style={{ "--i": 0 } as React.CSSProperties}>
            <b>Objective</b> {camp ? objectiveText(camp, m) : ""}
          </li>
          {cols.length > 0 && (
            <li style={{ "--i": 1 } as React.CSSProperties}>
              <b>Threat</b> {THREAT_NAMES[cols.length]} · {cols.join(" + ")}
            </li>
          )}
          {ev !== "None" && (
            <li style={{ "--i": 2 } as React.CSSProperties}>
              <b>Event</b> {ev}
            </li>
          )}
        </ul>
        <div className="mi-deploy">
          <div className="mi-label">Deploying to the Field</div>
          <div className="mi-bar">
            <i />
          </div>
        </div>
      </div>
      <div className="mi-skip">Tap to skip</div>
      <div className="mi-ring" aria-hidden="true" />
    </div>
  );
}

/** Played from the Animations gallery: over a made-up Field, on which it lands. */
export function MissionIntroPreview({ data, state, first, onClose }: { data: GameData; state: GameState; first?: boolean | undefined; onClose: () => void }) {
  return createPortal(
    <div className="cb-preview mi-preview">
      <div className="cb-pv-field">
        <FieldView data={data} state={state} choosable={{ sectors: [], units: [] }} selected={[]} onPick={() => {}} onHover={() => {}} showHidden={false} dark />
      </div>
      <Over data={data} state={state} first={!!first} onClose={onClose} />
    </div>,
    document.body,
  );
}
function Over({ data, state, first, onClose }: { data: GameData; state: GameState; first: boolean; onClose: () => void }) {
  const [done, setDone] = useState(false);
  useFilmCover(true);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(onClose, 900);
    return () => clearTimeout(t);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  return done ? null : <MissionIntro data={data} state={state} first={first} onDone={() => setDone(true)} />;
}
