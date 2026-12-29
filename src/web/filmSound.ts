/**
 * The sound of the films (designer 2026-12-24: the intro, Void Seal and Withdrawal first, then
 * Homecoming, Orbital Claim, Terraformer 2.0, Sunforge, Surface Terraform, Signal Lost and Star Chart): each film's score and its background sounds. The
 * single effects stay sound hooks called by the films (briefing/soundHooks.ts), so they always fall
 * on their moment; `LEVELS` says how loud each one is under its film.
 *
 * The score is placed by the film's clock: its own big moment (`hit`) falls on the film's, also with
 * the Slow and Fast settings (the music itself is never sped up), when the first tap comes in the
 * middle of the film (browsers play nothing before a tap), and after the page was hidden for a while.
 * It goes on under the Debrief. Skipping the film moves the score to its calm end (`skipTo`); so does
 * the Debrief of a film shorter than its score (the lighter films of Homecoming, Orbital Claim,
 * Terraformer 2.0 and Surface Terraform).
 *
 * To give a film its sound: put its files in art/ (music-film-<id>.mp3, more versions -2, -3 are picked
 * at random; ambient-film-<name>.mp3), run `npm run build:audio`, and add it to FILM_SOUND.
 */

import { audio, busNode, decode, forget, onAudioReady, SOUNDS, type Bus } from "./sound.js";
import { setOwnLevels } from "./soundChoices.js";

export type FilmSoundId = "intro" | "voidseal" | "withdrawal" | "homecoming" | "orbital" | "terraformer2" | "sunforge" | "surface" | "signal" | "starchart";

/** A background sound, looped from film second `from` to `to`; `db` against the effects. */
interface Bed {
  file: string;
  from: number;
  to: number;
  db: number;
  fadeIn: number;
  fadeOut: number;
}
interface FilmSound {
  score: string;
  /** The score's loudness against the effects, dB. */
  db: number;
  /** The film second the score is lined up on (its biggest moment). */
  hit: number;
  /** Where the score goes on from when the film is skipped. */
  skipTo: number;
  beds: Bed[];
}

const EVER = 600;
export const FILM_SOUND: Record<FilmSoundId, FilmSound> = {
  intro: {
    score: "music-film-intro",
    db: -3,
    hit: 9.3,
    skipTo: 10.4,
    beds: [{ file: "ambient-film-intro", from: 0, to: 10.4, db: 2, fadeIn: 1, fadeOut: 1 }],
  },
  voidseal: {
    score: "music-film-voidseal",
    db: -3,
    hit: 16.3,
    skipTo: 17.5,
    beds: [
      { file: "ambient-film-void", from: 0, to: 15.95, db: 4, fadeIn: 0.8, fadeOut: 0.15 },
      { file: "ambient-film-nebula", from: 16.6, to: EVER, db: 2, fadeIn: 2, fadeOut: 2 },
    ],
  },
  withdrawal: {
    score: "music-film-withdrawal",
    db: -5,
    hit: 7.3,
    skipTo: 7.9,
    beds: [{ file: "ambient-film-withdrawal", from: 0, to: 7.35, db: -4, fadeIn: 1, fadeOut: 0.2 }],
  },
  homecoming: {
    score: "music-film-homecoming",
    db: -3,
    hit: 17.4,
    skipTo: 19.2,
    beds: [{ file: "ambient-film-home-port", from: 0.6, to: EVER, db: 0, fadeIn: 1.5, fadeOut: 3 }],
  },
  orbital: {
    score: "music-film-orbital",
    db: -3,
    hit: 10,
    skipTo: 18.8,
    beds: [{ file: "ambient-film-orbit", from: 0, to: EVER, db: 3, fadeIn: 1, fadeOut: 3 }],
  },
  terraformer2: {
    score: "music-film-terraformer2",
    db: -3,
    hit: 13,
    skipTo: 18.8,
    beds: [{ file: "ambient-film-terraform", from: 0, to: EVER, db: 0, fadeIn: 1.5, fadeOut: 3 }],
  },
  sunforge: {
    score: "music-film-sunforge",
    db: -3,
    hit: 16.6,
    skipTo: 23.5,
    beds: [
      { file: "ambient-film-star", from: 0, to: 13.6, db: 0, fadeIn: 1, fadeOut: 0.8 }, // dark: the eclipse
      { file: "ambient-film-star", from: 17, to: EVER, db: -2, fadeIn: 2, fadeOut: 3 },
    ],
  },
  surface: {
    score: "music-film-surface",
    db: -3,
    hit: 14.8,
    skipTo: 18,
    beds: [
      { file: "ambient-film-dust-storm", from: 0, to: 7, db: 0, fadeIn: 0.5, fadeOut: 3.5 }, // the storm, until the sky is clear
      { file: "ambient-film-sea", from: 12.6, to: EVER, db: 0, fadeIn: 3, fadeOut: 3 },
      // The rain, big soft drops (designer 2026-12-25), exactly while it is on screen (RAIN in surface/timeline.ts).
      { file: "ambient-film-rain", from: 3.7, to: 8, db: -10, fadeIn: 1.2, fadeOut: 1.9 },
      // The river: deep, slow swirls and large bubbles (designer 2026-12-25: the first one could not be heard).
      // It grows as the canyon beds fill, is fullest on the flight down the river (10.2 - 14.8) and is left behind
      // as the camera climbs over the sea; the sea's own sound waits for the canyon's mouth, so it does not cover it.
      { file: "ambient-film-river", from: 6.6, to: 19.5, db: -7, fadeIn: 2.4, fadeOut: 4.7 },
    ],
  },
  starchart: {
    score: "music-film-starchart",
    db: -3,
    hit: 12.8,
    skipTo: 20.4,
    beds: [{ file: "ambient-film-galaxy", from: 0, to: EVER, db: 0, fadeIn: 1, fadeOut: 3 }],
  },
  signal: {
    score: "music-film-signal",
    db: -3,
    hit: 6.8,
    skipTo: 8,
    beds: [{ file: "ambient-film-signal-room", from: 0, to: 7.5, db: 0, fadeIn: 0.6, fadeOut: 0.7 }], // gone with the display
  },
};

/** How loud each effect is under its film, dB (0 = as the file is). */
export const LEVELS: Record<string, number> = {
  "orbit-lock": -1,
  "void-drone": -6,
  "voidseal-ship-pass": -7,
  "seal-anchor-launch": -8,
  "seal-anchor-strike": -5,
  "seal-weave": -10,
  "seal-weave-web": -9,
  "seal-thrum": -3,
  "seal-lance-charge": -7,
  "seal-lance-fire": -1,
  "void-collapse": -2,
  "starlight-return": -9,
  "seal-beacon": -13,
  "evac-launch": -5,
  "craft-lost": -5,
  "hull-impact": -3,
  "jump-arrival": -2,
  "home-ship-pass": -9,
  "escort-flyby": -7,
  "escort-spiral": -6,
  "home-stream": -14,
  "home-crystal": -9,
  "dock-clamp": -3,
  "home-shell": -5,
  "home-wave": -1,
  "sky-beam": -4,
  "flagship-arrive": -6,
  "orbital-lock": -3,
  "sat-snap": -13,
  "grid-sweep": -4,
  "asset-secured": -17,
  "claim-build": 1,
  "claim-beacon": -9,
  "claim-dawn": -7,
  "bay-doors": -4,
  "retro-thrust": -12,
  "reentry-streak": -5,
  "terraform-shockwave": -5,
  "world-dawn": -7,
  "world-wave": 1,
  "forge-swarm": -7,
  "forge-shell": -3,
  "forge-keystone": -3,
  "forge-eclipse": -6,
  "forge-thrum": -3,
  "forge-ignite": -4,
  "forge-jets": 2,
  "forge-relay": -9,
  "forge-lattice": -6,
  "spire-ignition": -8,
  "atmosphere-clear": -5,
  "water-flow": -5,
  "river-flight": -3,
  "river-sea": 1,
  "ship-descend": -9,
  "lifter-pass": -9,
  "bridge-lock": -9,
  "chart-charge": -5,
  "chart-jump": -1,
  "star-ignite": -6,
  "constellation-link": -8,
  "chart-return": -4,
  "chart-unfold": -3,
  "star-nova": 1,
  "chart-ascend": -6,
  "galaxy-wave": 1,
  "hostile-surge": -5,
  "sector-fall": -5,
  "signal-glitch": -7,
  "beacon-lost": -2,
  "screen-off": -1,
  // The mission celebrations (designer 2026-12-25): bass under their blows, and the count in place of the voice.
  "deep-drop": -8,
  "deep-boom": -7,
  "deep-swell": -12,
  "count-lock": -12,
};
const amp = (db: number) => 10 ** (db / 20);
/** The volume to give `sfx` for one of the films' effects. */
export const filmLevel = (name: string): number => amp(LEVELS[name] ?? 0);
setOwnLevels(filmLevel);

/**
 * The mixes were made with every slider equal; the game's sliders start at 0.8 for effects and 0.6 for
 * music and ambient (squared), so score and background are raised by the difference.
 */
export const BUS_MATCH = 0.8 ** 2 / 0.6 ** 2;

/** Where in the score's file to be at film second `t`, at film speed `speed`: `hit` always falls on `hit`. */
export function scoreAt(hit: number, t: number, speed: number): number {
  return hit + (t - hit) / speed;
}

export interface FilmPlayer {
  /** The film was skipped: the score's calm end. */
  skip(): void;
  /** Lets everything fade out over `sec`. */
  stop(sec?: number): void;
}

interface Playing {
  file: string;
  src: AudioBufferSourceNode;
  gain: GainNode;
}

/** `drift`: how many seconds the score is away from its film's picture (for the browser check). */
let now: { id: FilmSoundId; score: string | undefined; live: Playing[]; drift: () => number | undefined } | undefined;

/** The version of the score picked, and unpacked, ahead of its film (`readyFilm`). */
const picked = new Map<FilmSoundId, string>();
function pickScore(id: FilmSoundId): string | undefined {
  const versions = SOUNDS[FILM_SOUND[id].score] ?? [];
  return versions[Math.floor(Math.random() * versions.length)];
}
/** Unpacks a film's score and backgrounds before it starts, so it has its sound from its first moment. */
export function readyFilm(id: FilmSoundId): Promise<unknown> {
  const score = picked.get(id) ?? pickScore(id);
  if (score) picked.set(id, score);
  return Promise.all([...(score ? [score] : []), ...FILM_SOUND[id].beds.map((b) => b.file)].map((n) => decode(n)));
}

/**
 * Whether a film may start now: its score and backgrounds are unpacked, or cannot be heard anyway, or the
 * wait has been long enough (a slow connection: the score then joins in at the film's own second).
 */
const waits = new Map<FilmSoundId, { at: number; ready: boolean }>();
export function filmSoundReady(id: string): boolean {
  if (!(id in FILM_SOUND)) return true;
  const film = id as FilmSoundId;
  let w = waits.get(film);
  if (!w) {
    const mine = { at: performance.now(), ready: false };
    waits.set(film, (w = mine));
    void readyFilm(film).then(() => (mine.ready = true));
  }
  return w.ready || audio()?.state !== "running" || performance.now() - w.at > SOUND_WAIT;
}
/** The longest a film waits for its sound (milliseconds). */
export const SOUND_WAIT = 2500;

/** Starts a film's score and background; `clock` gives the film's second now. */
export function playFilm(id: FilmSoundId, clock: () => number, speed = 1): FilmPlayer {
  const f = FILM_SOUND[id];
  const score = picked.get(id) ?? pickScore(id);
  picked.delete(id);
  waits.delete(id);
  const me = { id, score, live: [] as Playing[], drift: () => undefined as number | undefined };
  now = me;
  let run = 0; // bumps at every new start, so a late unpack does nothing
  let over = false;
  let skippedAt = 0; // the page's clock when the film was skipped
  const time = () => (skippedAt ? f.skipTo + ((performance.now() - skippedAt) / 1000) * speed : clock());

  function hush(sec: number): void {
    const c = audio();
    if (!c) return;
    const t = c.currentTime;
    for (const p of me.live) {
      p.gain.gain.cancelScheduledValues(t);
      p.gain.gain.setValueAtTime(p.gain.gain.value, t);
      p.gain.gain.linearRampToValueAtTime(0, t + sec);
      p.src.stop(t + sec + 0.05);
    }
    me.live = [];
  }
  function play(c: AudioContext, bus: Bus, file: string, loop: boolean, start: (src: AudioBufferSourceNode, g: AudioParam, late: boolean) => boolean): void {
    const r = run;
    const asked = performance.now();
    void decode(file).then((b) => {
      const out = busNode(bus);
      if (!b || !out || r !== run || over) return;
      const src = c.createBufferSource();
      src.buffer = b;
      src.loop = loop;
      const gain = c.createGain();
      gain.gain.value = 0;
      src.connect(gain).connect(out);
      if (!start(src, gain.gain, performance.now() - asked > 300)) return;
      const p = { file, src, gain };
      me.live.push(p);
      src.onended = () => {
        me.live = me.live.filter((x) => x !== p);
        if (over || !loop) if (!now?.live.some((x) => x.file === file)) forget(file);
      };
    });
  }
  function begin(fade: number): void {
    const c = audio();
    if (!c || over) return;
    run++;
    if (score)
      play(c, "music", score, false, (src, g, late) => {
        const pos = scoreAt(f.hit, time(), speed);
        if (pos >= src.buffer!.duration) return false;
        const t = c.currentTime + Math.max(0, -pos);
        g.setValueAtTime(0, t);
        g.linearRampToValueAtTime(amp(f.db) * BUS_MATCH, t + (late ? Math.max(fade, 0.8) : fade)); // a file that came late joins in softly
        src.start(t, Math.max(0, pos));
        me.drift = () => c.currentTime - t + Math.max(0, pos) - scoreAt(f.hit, time(), speed);
        return true;
      });
    for (const b of f.beds)
      play(c, "ambient", b.file, true, (src, g) => {
        const T = time();
        if (T >= b.to - (T > b.from ? b.fadeOut : 0)) return false; // over, or already on its way out
        const t = c.currentTime + Math.max(0, b.from - T) / speed;
        const end = c.currentTime + (b.to - T) / speed;
        const full = amp(b.db) * BUS_MATCH;
        g.setValueAtTime(0, t);
        g.linearRampToValueAtTime(full, Math.min(t + b.fadeIn, end - b.fadeOut));
        g.setValueAtTime(full, end - b.fadeOut);
        g.linearRampToValueAtTime(0, end);
        src.start(t);
        src.stop(end + 0.05);
        return true;
      });
  }
  const offReady = onAudioReady(() => begin(0.05));
  // The player stands still while the page is hidden, the film's clock does not: line up again.
  const seen = () => {
    if (document.hidden || over) return;
    hush(0.05);
    begin(0.6);
  };
  document.addEventListener("visibilitychange", seen);
  return {
    skip() {
      if (over || skippedAt) return;
      hush(0.5);
      skippedAt = performance.now();
      begin(1);
    },
    stop(sec = 1.5) {
      if (over) return;
      over = true;
      offReady();
      document.removeEventListener("visibilitychange", seen);
      hush(sec);
      if (now === me) now = undefined;
    },
  };
}

if (typeof window !== "undefined") Object.assign(window, { __film: () => now && { id: now.id, score: now.score, playing: now.live.map((p) => p.file), drift: now.drift() } });
