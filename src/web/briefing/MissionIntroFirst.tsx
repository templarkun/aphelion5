/**
 * The first version of the mission intro, kept unchanged: it plays where the 3D one (MissionIntro.tsx)
 * cannot be drawn, and in the gallery to compare with.
 *
 * The short mission intro (designer 2026-11-16): after the last Mission Preparation screen and
 * before the Field appears. Stars rush past, the mission's name lands with a shock wave, its Field
 * draws itself sector by sector, the objective and the Threat come up, a bar fills ("deploying"),
 * then a ring of light opens on the Field. About 5 seconds at Normal speed; a tap skips to the end.
 * It has the sound of the main intro (filmSound.ts).
 * Words come from the Campaign data and the game; nothing here is a rule.
 */

import { useEffect, useRef, useState } from "react";
import type { GameData } from "../../data/index.js";
import type { GameState } from "../../engine/state.js";
import { useFilmCover } from "../film/cover.js";
import { loreOf } from "./CampaignSelect.js";
import { gateLeft } from "./Gate.js";
import { ms } from "./hud.js";
import { MissionMap } from "./MissionMap.js";
import { eventText, missionLabel, objectiveText } from "./missionText.js";
import { FILM_SOUND, playFilm, type FilmPlayer } from "../filmSound.js";
import { playIntroBurn, playLaunch, playOrbitLock, playTransition } from "./soundHooks.js";
import { briefStyle } from "./styles/index.js";
import { THREAT_NAMES } from "./types.js";

/** The intro at Normal speed, ms; the last OUT_MS of it is the ring opening on the Field. */
export const MISSION_INTRO_MS = 5200;
export const OUT_MS = 800;
/** The soft rising scan of the main intro, this long before the ring opens, ms (as in the main intro). */
export const LOCK_BEFORE = 2800;

export function MissionIntroFirst({ data, state, onDone }: { data: GameData; state: GameState; onDone: () => void }) {
  const total = ms(MISSION_INTRO_MS);
  const out = ms(OUT_MS);
  const [leaving, setLeaving] = useState(false);
  useFilmCover(!leaving && total > 0);
  // It starts when the logo gate over it has opened (the last preparation screen closes with one).
  const [go, setGo] = useState(() => gateLeft() <= 0);
  const cv = useRef<HTMLCanvasElement>(null);
  const done = useRef(false);
  const sound = useRef<FilmPlayer | undefined>(undefined);
  const camp = data.campaigns.find((c) => c.prefix === state.campaign);
  const m = camp?.missionById.get(state.mission);
  const acc = briefStyle().acc;

  function leave(tapped = false): void {
    if (done.current || !go) return;
    done.current = true;
    playLaunch();
    playIntroBurn();
    if (tapped) sound.current?.skip();
    setLeaving(true);
    setTimeout(onDone, out);
  }

  useEffect(() => {
    if (total <= 0 || !m) return void onDone();
    if (!go) {
      const t = setTimeout(() => setGo(true), gateLeft() + 30);
      return () => clearTimeout(t);
    }
    playTransition();
    // The sound of the main intro (designer 2026-12-24): its score's biggest moment falls on the ring that
    // opens on the Field. The game's own music waits until it has rung out (App.tsx).
    const from = performance.now();
    const hit = FILM_SOUND.intro.hit;
    sound.current = playFilm("intro", () => hit + (performance.now() - from - (total - out)) / 1000);
    const lock = setTimeout(() => !done.current && playOrbitLock(), Math.max(0, total - out - LOCK_BEFORE));
    const t = setTimeout(leave, total - out);
    return () => {
      clearTimeout(t);
      clearTimeout(lock);
      sound.current?.stop(3);
    };
  }, [go]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stars rushing out from the middle: fast at first, slowing, then rushing again as the ring opens.
  useEffect(() => {
    const canvas = cv.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g || total <= 0) return;
    const stars = Array.from({ length: 260 }, () => ({
      a: Math.random() * Math.PI * 2,
      z: Math.random(),
      s: 0.4 + Math.random() * 1.4,
    }));
    let raf = 0;
    let last = 0;
    const start = performance.now();
    const frame = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, last ? (now - last) / 1000 : 0));
      last = now;
      const t = (now - start) / total;
      const r = canvas.getBoundingClientRect();
      const k = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(r.width * k);
      const h = Math.round(r.height * k);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const speed = done.current ? 2.6 : t < 0.12 ? 2.2 - t * 12 : 0.5;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = "rgb(2 4 12 / 0.38)";
      g.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.hypot(cx, cy);
      g.lineCap = "round";
      for (const s of stars) {
        const z0 = s.z;
        s.z += dt * speed * (0.25 + s.z);
        if (s.z > 1.1) {
          s.z = 0.02 + Math.random() * 0.1;
          s.a = Math.random() * Math.PI * 2;
          continue;
        }
        const r0 = z0 * z0 * R;
        const r1 = s.z * s.z * R;
        const ca = Math.cos(s.a);
        const sa = Math.sin(s.a);
        g.strokeStyle = s.z > 0.6 ? `rgb(255 255 255 / ${Math.min(1, s.z)})` : `rgb(${acc} / ${0.3 + s.z})`;
        g.lineWidth = s.s * k * (0.4 + s.z);
        g.beginPath();
        g.moveTo(cx + ca * r0, cy + sa * r0);
        g.lineTo(cx + ca * r1 + ca, cy + sa * r1 + sa);
        g.stroke();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!m || total <= 0) return null;
  const lore = loreOf(state.campaign);
  const company = data.companies.byId.get(state.player.company)?.name ?? state.player.company;
  const cols = [...state.run.threat].sort();
  const ev = eventText(m);
  return (
    <div
      className={`mi ${leaving ? "mi-out" : ""}`}
      data-mission-intro={m.id}
      data-mission-film="first"
      style={
        {
          "--mt": `${total}ms`,
          "--mo": `${out}ms`,
          "--acc": acc,
        } as React.CSSProperties
      }
      onPointerDown={() => leave(true)}
      role="status"
      aria-live="polite"
      aria-label={`${missionLabel(m)}. Tap to skip.`}
    >
      <canvas ref={cv} className="mi-stars" aria-hidden="true" />
      <div className="mi-scan" aria-hidden="true" />
      {go && (
        <div className="mi-body">
          <div className="mi-top">
            {lore.title} · {lore.sector}
          </div>
          <div className="mi-name">
            <span className="mi-wave" aria-hidden="true" />
            {missionLabel(m).toUpperCase()}
          </div>
          <div className="mi-co">{company}</div>
          <MissionMap m={m} className="mi-map" fill={`rgb(${acc} / 0.2)`} stroke={`rgb(${acc} / 0.9)`} anim />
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
      )}
      {go && <div className="mi-skip">Tap to skip</div>}
      <div className="mi-ring" aria-hidden="true" />
    </div>
  );
}
