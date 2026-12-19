/**
 * Music and the ambient bed (designer 2026-12-19, plan in the project's audio/music-plan.md).
 *
 * - Command Deck and the Mission Preparation screens ("menu"): the main theme loops.
 * - The Field ("play"): music in waves. One gameplay piece plays through once (it fades in and out
 *   by itself), then 60 to 120 s of quiet with only the ambient bed, then another piece, shuffled,
 *   never the same twice in a row.
 * - Overload ("overload"): whatever plays crossfades over 6 s into a piece from the Overload pool,
 *   shuffled the same way; after about 2.5 minutes of one Overload it crossfades to another. When the
 *   Overload ends it fades back out over 6 s and the next wave comes after a short quiet.
 * - An Omega destroyed: the short sting plays on top and the music dips under it.
 * - The ambient bed (ship hum) loops under the Field on the Ambient slider.
 * - The Menu shows the name of the piece playing, with a Copy button (`nowPlaying`).
 *
 * Files come from art/audio (music-*, ambient-*); a missing file plays nothing. Nothing is
 * unpacked before it is about to play, and a piece is let go once it has faded out.
 */

import { audio, busNode, decode, filesStarting, forget, hasFile, onAudioReady } from "./sound.js";

export type MusicMode = "off" | "menu" | "play" | "overload";

/** The names the player sees (and copies) for each file. */
const NAMES: Record<string, string> = {
  "music-theme": "Main theme",
  "music-wave-drift": "Drift",
  "music-wave-vigil": "Vigil",
  "music-overload-a": "Overload A",
  "music-overload-c": "Overload C",
  "music-overload-a3": "Overload A3",
  "music-overload-a3-soft": "Overload A3 soft",
  "music-overload-c3": "Overload C3",
  "music-overload-c3-soft": "Overload C3 soft",
  "music-sting-omega": "Omega down (sting)",
};
export function trackName(file: string): string {
  return NAMES[file] ?? file.replace(/^music-/, "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export const THEME = "music-theme";
export const STING = "music-sting-omega";
export const AMBIENT = "ambient-field";
export const WAVES = () => filesStarting("music-wave-");
export const OVERLOADS = () => filesStarting("music-overload-");

/** Seconds (exported for the tests). */
export const TIMING = { crossfade: 6, menuFade: 3, gapMin: 60, gapMax: 120, afterOverload: 10, firstWave: 4, overloadSwitch: 150, stingDip: 0.35 };

interface Voice {
  file: string;
  src: AudioBufferSourceNode;
  gain: GainNode;
  loop: boolean;
}

let mode: MusicMode = "off";
let gen = 0; // bumps on every change, so a late unpack never starts a piece that is no longer wanted
let voices: Voice[] = [];
let mix: GainNode | undefined; // all music goes through it, so a sting can dip everything at once
let timers: ReturnType<typeof setTimeout>[] = [];
let lastWave = "";
let lastOverload = "";
let current: string | undefined;
let lastPlayed: string | undefined;
let ambient: { src: AudioBufferSourceNode; gain: GainNode } | undefined;
const subs = new Set<() => void>();

/** What plays now (undefined in a quiet gap), and the piece before it. */
export function nowPlaying(): { now: string | undefined; last: string | undefined; mode: MusicMode } {
  return { now: current && trackName(current), last: lastPlayed && trackName(lastPlayed), mode };
}
export function onNowPlaying(f: () => void): () => void {
  subs.add(f);
  return () => subs.delete(f);
}
function changed(): void {
  for (const f of subs) f();
}
function setCurrent(file: string | undefined): void {
  if (file) lastPlayed = file;
  current = file;
  changed();
}

/** Picks from `pool`, never `last` when there is another. */
export function pick(pool: string[], last: string, rnd: () => number = Math.random): string | undefined {
  const from = pool.length > 1 ? pool.filter((f) => f !== last) : pool;
  return from[Math.floor(rnd() * from.length)];
}

/** Tells the player where the game is; it does the rest. */
export function setMusicMode(m: MusicMode): void {
  if (m === mode) return;
  const before = mode;
  mode = m;
  changed();
  apply(before);
}

function later(sec: number, f: () => void): void {
  timers.push(setTimeout(f, sec * 1000));
}
function clearTimers(): void {
  for (const t of timers) clearTimeout(t);
  timers = [];
}

function apply(before: MusicMode): void {
  const c = audio();
  if (!c) return; // the first tap makes the player; onAudioReady calls apply again
  gen++;
  clearTimers();
  setAmbient(mode === "play" || mode === "overload");
  if (mode === "off") {
    fadeAll(2);
    setCurrent(undefined);
  } else if (mode === "menu") {
    if (voices.some((v) => v.file === THEME)) return;
    start(THEME, { loop: true, fadeIn: TIMING.menuFade, fadeOthers: TIMING.menuFade });
  } else if (mode === "overload") {
    startOverload();
  } else if (mode === "play") {
    // Leaving the theme or an Overload: fade it out, then a wave after a short quiet.
    const fade = before === "overload" ? TIMING.crossfade : TIMING.menuFade;
    if (voices.some((v) => v.loop)) {
      fadeAll(fade);
      setCurrent(undefined);
    }
    if (!voices.some((v) => !v.loop)) later(before === "overload" ? fade + TIMING.afterOverload : TIMING.firstWave, nextWave);
  }
}

function startOverload(): void {
  const f = pick(OVERLOADS(), lastOverload);
  if (!f) return;
  lastOverload = f;
  start(f, { loop: true, fadeIn: TIMING.crossfade, fadeOthers: TIMING.crossfade });
  const g = gen;
  later(TIMING.overloadSwitch, () => {
    if (g === gen && mode === "overload") startOverload();
  });
}

function nextWave(): void {
  if (mode !== "play") return;
  const f = pick(WAVES(), lastWave);
  if (!f) return;
  lastWave = f;
  start(f, {
    loop: false,
    fadeIn: 0.05,
    fadeOthers: 1,
    onEnd: () => {
      if (mode !== "play") return;
      setCurrent(undefined);
      later(TIMING.gapMin + Math.random() * (TIMING.gapMax - TIMING.gapMin), nextWave);
    },
  });
}

function mixNode(c: AudioContext): GainNode | undefined {
  const bus = busNode("music");
  if (!bus) return undefined;
  if (!mix) {
    mix = c.createGain();
    mix.connect(bus);
  }
  return mix;
}

function start(file: string, o: { loop: boolean; fadeIn: number; fadeOthers: number; onEnd?: () => void }): void {
  const c = audio();
  if (!c || !hasFile(file)) return;
  const g = gen;
  fadeAll(o.fadeOthers);
  setCurrent(file);
  void decode(file).then((b) => {
    const out = mixNode(c);
    if (!b || !out || g !== gen) return;
    const src = c.createBufferSource();
    src.buffer = b;
    src.loop = o.loop;
    const gain = c.createGain();
    const t = c.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + Math.max(0.05, o.fadeIn));
    src.connect(gain).connect(out);
    const v: Voice = { file, src, gain, loop: o.loop };
    voices.push(v);
    src.onended = () => {
      voices = voices.filter((x) => x !== v);
      if (!voices.some((x) => x.file === file)) forget(file);
      if (!o.loop && g === gen) o.onEnd?.();
    };
    src.start(t);
  });
}

/** Fades every playing piece out over `sec` and stops it. */
function fadeAll(sec: number): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  for (const v of voices) {
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.linearRampToValueAtTime(0, t + Math.max(0.05, sec));
    try {
      v.src.stop(t + Math.max(0.05, sec) + 0.05);
    } catch {
      /* already stopped */
    }
  }
}

function setAmbient(on: boolean): void {
  const c = audio();
  const bus = busNode("ambient");
  if (!c || !bus) return;
  if (on && !ambient && hasFile(AMBIENT)) {
    const g = gen;
    const gain = c.createGain();
    gain.gain.value = 0;
    gain.connect(bus);
    ambient = { src: c.createBufferSource(), gain };
    const a = ambient;
    void decode(AMBIENT).then((b) => {
      if (!b || ambient !== a) return;
      a.src.buffer = b;
      a.src.loop = true;
      a.src.connect(gain);
      a.src.start();
      gain.gain.linearRampToValueAtTime(1, c.currentTime + 3);
      void g;
    });
  } else if (!on && ambient) {
    const a = ambient;
    ambient = undefined;
    const t = c.currentTime;
    a.gain.gain.cancelScheduledValues(t);
    a.gain.gain.setValueAtTime(a.gain.gain.value, t);
    a.gain.gain.linearRampToValueAtTime(0, t + 2);
    try {
      a.src.stop(t + 2.1);
    } catch {
      /* never started */
    }
  }
}

/** An Omega destroyed (designer 2026-12-19): the sting on top, the music dipping under it. */
export function omegaSting(): void {
  const c = audio();
  if (!c || mode === "off" || !hasFile(STING)) return;
  void decode(STING).then((b) => {
    const out = mixNode(c);
    const bus = busNode("music");
    if (!b || !out || !bus) return;
    const t = c.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(TIMING.stingDip, t + 0.4);
    out.gain.setValueAtTime(TIMING.stingDip, t + Math.max(0.5, b.duration - 2));
    out.gain.linearRampToValueAtTime(1, t + b.duration + 0.5);
    const src = c.createBufferSource();
    src.buffer = b;
    src.connect(bus); // not through the dip
    src.start(t);
  });
}

onAudioReady(() => apply("off"));

if (typeof window !== "undefined") Object.assign(window, { __music: () => ({ ...nowPlaying(), playing: voices.map((v) => v.file), ambient: !!ambient }) });
