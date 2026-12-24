/**
 * The two intros, over the page when the game opens (designer 2026-11-14). The film itself comes
 * from the chosen style (styles/<id>/scene.ts); this shell is the same for every style.
 * First visit with a style: its long film (about 10 seconds), the lock closes, the mark and the
 * name come up, and the view goes into the Campaign screen.
 * Browsers play no sound before the player touches the page, so an intro that starts by itself waits
 * behind "Tap to begin" (BeginGate.tsx, designer 2026-12-24): it gets ready there, and starts with its
 * sound at the tap.
 * Later visits: its 1.5-second film. Two taps within 1 second skip the long one (the first tap
 * shows the hint and a 1-second bar). Reduced motion: one still picture, briefly.
 */

import { useEffect, useRef, useState } from "react";
import { useFilmCover } from "../film/cover.js";
import { filmFrame } from "../film/FilmFps.js";
import { isStill } from "../motion.js";
import { audio, unpackAll, volumes } from "../sound.js";
import { BeginGate } from "./BeginGate.js";
import { markIntroSeen, readPref } from "./prefs.js";
import { filmSoundReady, playFilm, readyFilm, SOUND_WAIT, type FilmPlayer } from "../filmSound.js";
import { playFlyBy, playOrbitLock } from "./soundHooks.js";
import { briefStyle, STYLES } from "./styles/index.js";

const SKIP_WINDOW = 1000;
const LEAVE_MS = 420;

/** The mark: an orbit with its far point (the aphelion) lit, and the numeral. */
export function Logo({ size = 120, draw = false }: { size?: number; draw?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-60 -60 120 120" fill="none" stroke="rgb(var(--acc))" className={draw ? "bf-draw" : ""} aria-hidden="true">
      <ellipse rx="54" ry="22" transform="rotate(-24)" strokeWidth="1.6" pathLength={1} />
      <ellipse rx="54" ry="22" transform="rotate(24)" strokeWidth="0.6" opacity="0.5" pathLength={1} style={{ "--d": 250 } as React.CSSProperties} />
      <polygon points="0,-30 26,-15 26,15 0,30 -26,15 -26,-15" strokeWidth="2" pathLength={1} style={{ "--d": 450 } as React.CSSProperties} />
      <circle cx="-49.3" cy="21.9" r="3.4" fill="rgb(251 191 36)" stroke="none" className="bf-pulse" />
      <text y="10" textAnchor="middle" fontSize="28" fontWeight="800" fill="rgb(var(--acc))" stroke="none" fontFamily="ui-monospace, Menlo, Consolas, monospace">
        5
      </text>
    </svg>
  );
}

export function IntroSequence({ mode, onDone, styleId, first, preview }: { mode: "full" | "short"; onDone: () => void; styleId?: string; /** The style's earlier film (gallery). */ first?: boolean | undefined; preview?: boolean }) {
  const still = isStill();
  // The style chosen when this intro started: a switch in the middle does not change the film.
  // The Animations gallery names the style to show (designer 2026-12-01), whatever style is chosen.
  const style = useRef(STYLES.find((s) => s.id === styleId) ?? briefStyle()).current;
  const film = (first && style.firstIntro) || style.intro;
  // For taking pictures (scripts/build-gallery.mjs): the gallery's film stands at this moment, in seconds.
  const hold = preview ? Number(readPref("aphelion5.introAt")) || 0 : 0;
  const long = mode === "full" && !still;
  const cv = useRef<HTMLCanvasElement>(null);
  // Not needed when the page has been touched already (a replay), with every volume at 0, or for a still picture.
  const [gate, setGate] = useState(() => !preview && !still && !audio() && Object.values(volumes()).some((v) => v > 0));
  const waiting = useRef(gate);
  const begunAt = useRef(0);
  const soundReady = useRef(!gate);
  const [title, setTitle] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useFilmCover(!leaving);
  const [armed, setArmed] = useState(0); // counts first taps: each one restarts the 1-second bar
  const armedAt = useRef(0);
  const done = useRef(false);
  const sound = useRef<FilmPlayer | undefined>(undefined);

  function finish(ended = false): void {
    if (done.current) return;
    done.current = true;
    if (mode === "full" && !preview) markIntroSeen(style.id);
    // Seen to its end, the last chord rings out over the Command Deck; skipped, it goes quickly.
    sound.current?.stop(ended ? 3 : 0.8);
    setLeaving(true);
    setTimeout(onDone, still ? 0 : LEAVE_MS);
  }

  useEffect(() => {
    const canvas = cv.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return void finish();
    const scene = film.create();
    const total = long ? film.fullSeconds : film.shortSeconds;
    let raf = 0;
    let start = 0;
    let locked = false;
    let burnt = false;
    const cues = film.cues ?? [];
    let cue = 0;
    let stillEnd: ReturnType<typeof setTimeout> | undefined;
    if (waiting.current) {
      const ready = film.sound && (long || film.burn) ? readyFilm(film.sound) : Promise.resolve();
      void ready.then(() => (soundReady.current = true)).then(unpackAll);
    }
    const frame = (now: number) => {
      const r = canvas.getBoundingClientRect();
      if (!start) {
        const soundOn = soundReady.current && audio()?.state === "running";
        if (waiting.current || (begunAt.current && !soundOn && performance.now() - begunAt.current < SOUND_WAIT)) {
          if (r.width >= 2) scene.warm?.(r.width, r.height, long ? "full" : "short", waiting.current);
          raf = requestAnimationFrame(frame);
          return;
        }
        // Played from the gallery or again: the same short wait for its sound.
        if (!begunAt.current && !still && !hold && film.sound && (long || film.burn) && !filmSoundReady(film.sound)) {
          if (r.width >= 2) scene.warm?.(r.width, r.height, long ? "full" : "short");
          raf = requestAnimationFrame(frame);
          return;
        }
        // The film gets ready first (a moment of black); its clock and its sound begin after that.
        if (r.width >= 2 && scene.warm && !scene.warm(r.width, r.height, still || long ? "full" : "short")) {
          raf = requestAnimationFrame(frame);
          return;
        }
        start = now;
        if (long && film.sound && !hold) sound.current = playFilm(film.sound, () => (performance.now() - start) / 1000);
        if (!long) playFlyBy();
        // The short intro has the end of the long one's score, its big moment on the burn (designer 2026-12-24).
        if (!long && !still && film.sound && film.burn) {
          const from = film.burn.scoreAt - film.burn.at;
          sound.current = playFilm(film.sound, () => from + (performance.now() - start) / 1000);
        }
        if (still) stillEnd = setTimeout(() => finish(), 700);
      }
      // Reduced motion: one moment of the long film, still.
      const t = hold || (still ? film.stillAt : (now - start) / 1000);
      const k = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(r.width * k));
      const h = Math.max(1, Math.round(r.height * k));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      g.setTransform(k, 0, 0, k, 0, 0);
      try {
        // Nothing is drawn while the canvas has no size (it is just being taken off the page).
        if (r.width >= 2 && r.height >= 2) scene.draw(g, r.width, r.height, still ? t : Math.min(t, total), still ? "full" : long ? "full" : "short");
        if (!still && !hold) filmFrame(w, h);
      } catch (e) {
        // A film that cannot be drawn must never keep the player from the game: end the intro.
        console.error(e);
        return void finish();
      }
      while (long && !hold && cue < cues.length && cues[cue]!.at <= t) cues[cue++]!.play();
      if (!long && !still && film.burn && !burnt && t >= film.burn.at) {
        burnt = true;
        film.burn.play();
      }
      if (long && !locked && t >= film.lockAt) {
        locked = true;
        playOrbitLock();
      }
      if (long && t >= film.titleAt) setTitle(true);
      if (still || hold) return void (canvas.dataset.held = "1");
      if (t >= total - LEAVE_MS / 1000) finish(true);
      if (t < total + 0.5) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(stillEnd);
      sound.current?.stop();
      scene.dispose?.();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Two taps (or key presses) within 1 second skip the long intro; the short one needs no skip. */
  function tap(): void {
    if (!long || done.current || gate) return;
    const now = Date.now();
    if (now - armedAt.current <= SKIP_WINDOW) return finish();
    armedAt.current = now;
    setArmed((n) => n + 1);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => (e.key === "Escape" || e.key === "Enter" || e.key === " ") && tap();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const [, tickHint] = useState(0);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => tickHint((n) => n + 1), SKIP_WINDOW + 30);
    return () => clearTimeout(t);
  }, [armed]);
  const hintOn = armed > 0 && Date.now() - armedAt.current <= SKIP_WINDOW;

  return (
    <div
      className={`bf-intro ${leaving ? "bf-leave" : ""}`}
      data-intro={long ? "full" : "short"}
      data-intro-style={style.id}
      onPointerDown={tap}
      role={gate ? undefined : long ? "button" : "status"}
      aria-label={gate ? undefined : long ? "Intro. Tap twice to skip." : "Aphelion 5"}
      tabIndex={long && !gate ? 0 : undefined}
    >
      <canvas ref={cv} className="absolute inset-0 h-full w-full" />
      {gate && (
        <BeginGate
          onBegin={() => {
            waiting.current = false;
            begunAt.current = performance.now();
          }}
          onGone={() => setGate(false)}
        />
      )}
      {long && title && (
        <div className="bf-title-in pointer-events-none absolute inset-x-0 bottom-[12%] flex flex-col items-center px-4 text-center">
          <Logo size={84} draw />
          <div className="bf-glow bf-name mt-2 text-3xl font-extrabold tracking-[0.34em] text-white sm:text-5xl" style={{ paddingLeft: "0.34em" }}>
            APHELION 5
          </div>
          <div className="mt-2 text-[12px] font-semibold tracking-[0.4em] text-amber-200 sm:text-sm">{film.lines.full}</div>
        </div>
      )}
      {!long && !gate && (
        <div className="bf-title-in pointer-events-none absolute inset-x-0 bottom-[14%] flex flex-col items-center px-4 text-center" style={{ animationDuration: "0.35s" }}>
          <Logo size={64} />
          <div className="bf-glow bf-name mt-1 text-xl font-extrabold tracking-[0.3em] text-white sm:text-3xl" style={{ paddingLeft: "0.3em" }}>
            APHELION 5
          </div>
          <div className="mt-1 text-[12px] font-semibold tracking-[0.3em] text-amber-200">{film.lines.short}</div>
        </div>
      )}
      {long && !gate && (
        <div className="absolute inset-x-0 bottom-4 text-center text-[11px] font-semibold tracking-[0.3em]" data-skip={hintOn ? "armed" : "idle"}>
          {hintOn ? (
            <div className="mx-auto w-56">
              <div className="text-amber-200">TAP AGAIN TO SKIP</div>
              <div className="mt-1 h-[3px] rounded bg-white/20">
                <div key={armed} className="bf-skipbar h-full rounded bg-amber-300" />
              </div>
            </div>
          ) : (
            <div className="text-sky-100/70">
              TAP TWICE TO SKIP
            </div>
          )}
        </div>
      )}
    </div>
  );
}
