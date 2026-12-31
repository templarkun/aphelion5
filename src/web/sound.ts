/**
 * Sound (designer 2026-11-22, docs/audio-hooks.md): the designer's files, made small by
 * `npm run build:audio` into art/audio/ and published as files of their own beside the page (2026-12-24;
 * soundFiles.ts fetches them). Three volumes, kept in this browser (Menu and System options > Sound): effects, ambient, music; 0 = off.
 *
 * `sfx("hit")` plays art/audio/sfx-hit.mp3, or one of its versions (sfx-hit-2.mp3 ...) at random,
 * never the same one twice in a row when there are several. A name with no file plays nothing, so
 * a hook can be placed before its file arrives. Phones only allow sound after a tap: the player is
 * made and the files unpacked on the first tap or key (`unlock`). Nothing plays while the page is
 * hidden. Music (designer 2026-12-19) is played by music.ts on the music bus; its files are long, so
 * they are unpacked only when about to play and let go afterwards (`decode`, `forget`), never all
 * at the first tap (a phone would hold minutes of unpacked sound).
 */

import { chosen, loudness } from "./soundChoices.js";
import { FILES, fetchAll, soundBytes, urgentIdle } from "./soundFiles.js";

export type Bus = "sfx" | "ambient" | "music";
export interface Volumes {
  sfx: number;
  ambient: number;
  music: number;
}

const KEY = "aphelion5.sound";
const DEFAULTS: Volumes = { sfx: 0.8, ambient: 0.6, music: 0.6 };
export const BUSES: { id: Bus; label: string }[] = [
  { id: "sfx", label: "Sound effects" },
  { id: "ambient", label: "Ambient sound" },
  { id: "music", label: "Music" },
];

/** Each sound's versions: "sfx-hit" -> ["sfx-hit", "sfx-hit-2", ...]. */
export const SOUNDS: Record<string, string[]> = {};
for (const n of Object.keys(FILES).sort()) {
  const base = n.replace(/-\d+$/, "");
  (SOUNDS[base] ??= []).push(n);
}

let vol: Volumes = load();
const subs = new Set<() => void>();

function load(): Volumes {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Volumes> | null;
    const ok = (x: unknown, d: number) => (typeof x === "number" && x >= 0 && x <= 1 ? x : d);
    return { sfx: ok(v?.sfx, DEFAULTS.sfx), ambient: ok(v?.ambient, DEFAULTS.ambient), music: ok(v?.music, DEFAULTS.music) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function volumes(): Volumes {
  return vol;
}
export function onVolumes(f: () => void): () => void {
  subs.add(f);
  return () => subs.delete(f);
}
export function setVolume(bus: Bus, v: number): void {
  vol = { ...vol, [bus]: Math.max(0, Math.min(1, v)) };
  try {
    localStorage.setItem(KEY, JSON.stringify(vol));
  } catch {
    /* kept for this visit only */
  }
  applyGains();
  for (const f of subs) f();
}

// ---- The player (Web Audio) ----

let ctx: AudioContext | undefined;
const gains: Partial<Record<Bus, GainNode>> = {};
const buffers = new Map<string, Promise<AudioBuffer | undefined>>();
const last = new Map<string, string>();
const lastAt = new Map<string, number>();
let decoded = 0;

/** Loudness from the slider: squared, so the slider's middle sounds like half. */
const level = (v: number) => v * v;

function applyGains(): void {
  if (!ctx) return;
  for (const b of BUSES) gains[b.id]?.gain.setTargetAtTime(level(vol[b.id]), ctx.currentTime, 0.02);
}

/**
 * Unpacks files before the first tap (the player itself may only be made at a tap): an offline context
 * can do that without playing anything. So the sound is there the moment the player taps to begin.
 */
let offline: BaseAudioContext | undefined;
function unpacker(): BaseAudioContext | undefined {
  try {
    return (offline ??= typeof OfflineAudioContext === "undefined" ? undefined : new OfflineAudioContext(1, 1, 44100));
  } catch {
    return undefined;
  }
}
/**
 * What is unpacked ahead: the first two versions of each effect, and the ambient files. A third version
 * and later ones are fetched ahead but unpacked when first played, which takes a few milliseconds: with
 * about six versions of every sound (2026-12-25) a phone would else hold hundreds of unpacked files.
 */
export function unpackedAhead(name: string): boolean {
  if (name.startsWith("music-") || name.startsWith("ambient-film-")) return false;
  return !name.startsWith("sfx-") || (SOUNDS[name.replace(/-\d+$/, "")] ?? []).indexOf(name) < 2;
}
/** Unpacks those files, a few at a time, so the first play of each is instant. */
let unpacking = false;
export function unpackAll(): void {
  if (unpacking) return;
  unpacking = true;
  // Music and the films' backgrounds are unpacked when about to play (music.ts, filmSound.ts).
  // Their files are fetched ahead all the same, last, so they start without a wait.
  const later = (n: string) => !unpackedAhead(n);
  const names = Object.keys(FILES).filter((n) => !later(n));
  let running = 6;
  const next = async (): Promise<void> => {
    // A film's score or a sound asked for now comes first.
    await urgentIdle();
    const n = names.shift();
    if (n) return buffer(n, true).then(next);
    if (--running === 0) fetchAll(Object.keys(FILES).filter(later));
  };
  for (let i = 0; i < 6; i++) void next();
}

function buffer(name: string, ahead = false): Promise<AudioBuffer | undefined> {
  let p = buffers.get(name);
  if (!p) {
    const c = ctx ?? unpacker();
    if (!c || !FILES[name]) return Promise.resolve(undefined);
    // A file that cannot be fetched or read plays nothing; it never stops the game. It is not kept as
    // failed: the next time the sound is asked for, it is tried again.
    const mine: Promise<AudioBuffer | undefined> = soundBytes(name, ahead)
      .then((bytes) => (bytes ? c.decodeAudioData(bytes) : undefined))
      .then((b) => (b && decoded++, b))
      // Unpacked before the first tap and that failed: the player tries again once it exists.
      .catch(() => (c !== ctx && ctx ? soundBytes(name).then((bytes) => (bytes ? ctx!.decodeAudioData(bytes) : undefined)).catch(() => undefined) : undefined))
      .then((b) => {
        if (!b && buffers.get(name) === mine) buffers.delete(name);
        return b;
      });
    p = mine;
    buffers.set(name, p);
  }
  return p;
}

/**
 * The last step before the speakers (designer 2026-12-24, deep bass): only the very loudest moments are
 * held down, so a bass drop under the music never crackles. Below -3 dB nothing changes (the gain
 * after it takes back the lift browsers add by themselves).
 */
export function limiter(c: BaseAudioContext): AudioNode {
  const l = c.createDynamicsCompressor();
  l.threshold.value = -3;
  l.knee.value = 0;
  l.ratio.value = 20;
  l.attack.value = 0.002;
  l.release.value = 0.15;
  const back = c.createGain();
  back.gain.value = 10 ** ((-0.6 * 2.85) / 20);
  l.connect(back).connect(c.destination);
  return l;
}

/** Makes the player on the first tap or key (phones allow sound only then) and unpacks the files. */
export function unlock(): void {
  if (typeof window === "undefined") return;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return;
    }
    const master = limiter(ctx);
    for (const b of BUSES) {
      const g = ctx.createGain();
      g.gain.value = level(vol[b.id]);
      g.connect(master);
      gains[b.id] = g;
    }
    unpackAll();
    for (const f of readySubs) f();
  }
  if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
}

// ---- For music.ts: the player, its buses, and long files unpacked and let go one by one ----

const readySubs = new Set<() => void>();
/** The player once it exists (after the first tap), else undefined. */
export function audio(): AudioContext | undefined {
  return ctx;
}
/** Calls `f` once the player exists (now, if it does). */
export function onAudioReady(f: () => void): () => void {
  readySubs.add(f);
  if (ctx) f();
  return () => readySubs.delete(f);
}
/** The bus's volume node (the slider), once the player exists. */
export function busNode(bus: Bus): GainNode | undefined {
  return gains[bus];
}
/** Whether a packed file of this name exists ("music-theme"). */
export function hasFile(name: string): boolean {
  return name in FILES;
}
/** The packed file names that start with `prefix`. */
export function filesStarting(prefix: string): string[] {
  return Object.keys(FILES).filter((n) => n.startsWith(prefix)).sort();
}
/** Unpacks one file (kept until `forget`). */
export function decode(name: string): Promise<AudioBuffer | undefined> {
  return buffer(name);
}
/** Lets an unpacked file go (music after it has played). */
export function forget(name: string): void {
  buffers.delete(name);
}

if (typeof window !== "undefined") {
  for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
}

/** How many of one sound may start at once (an Order hitting every unit: a few, not twenty). */
const MAX_TOGETHER = 3;
/** An effect whose file arrives later than this after its moment is not played at all (seconds). */
const TOO_LATE = 0.4;
const together = new Map<string, number>();

export interface SfxOptions {
  delay?: number | undefined;
  volume?: number | undefined;
  /** An intro's or outro's own sound: as made, whatever is changed in the Soundbooth. */
  film?: boolean | undefined;
}

/**
 * Plays one sound effect. `delay` in seconds from now; `volume` 0..1 on top of the slider.
 * The same sound again within 40 ms counts as the same moment (up to MAX_TOGETHER, a little quieter each).
 */
export function sfx(name: string, opts: SfxOptions = {}): void {
  play("sfx", name, opts);
}

/** The last sounds asked for (the browser check reads it as `window.__soundLog`). */
const log: string[] = [];
/** The files really played, after the Soundbooth's changes (`window.__soundPlayed`). */
const played: string[] = [];
const playedSubs = new Set<(file: string, seconds: number) => void>();
const wasPlayed = (file: string, seconds: number): void => {
  if (played.push(file) > 80) played.shift();
  for (const f of playedSubs) f(file, seconds);
};
/** Calls `f` the moment any effect starts to sound, with its file and length (the Soundbooth lights up). */
export function onPlayed(f: (file: string, seconds: number) => void): () => void {
  playedSubs.add(f);
  return () => void playedSubs.delete(f);
}

/** The Soundbooth plays an animation to judge one sound in it. */
export interface Audition {
  /** "sfx-rail". */
  id: string;
  /** This version of it each time; else as the game would choose. */
  file?: string | undefined;
  /** The animation's other sounds stay silent. */
  only?: boolean | undefined;
}
let audition: Audition | undefined;
export const setAudition = (a: Audition | undefined): void => void (audition = a);

function play(bus: Bus, name: string, opts: SfxOptions = {}): void {
  log.push(name);
  if (log.length > 80) log.shift();
  // The Soundbooth's changes on this device: versions off, another sound in its place, louder or quieter.
  const id = `${bus}-${name}`;
  const as = opts.film ? { files: SOUNDS[id] ?? [], volume: 1 } : chosen(id, SOUNDS);
  if (audition?.only && audition.id !== id) return;
  const mine = audition?.id === id ? audition.file : undefined;
  const versions = mine ? [mine] : as.files;
  const booth = mine ? loudness(id) : as.volume;
  if (!ctx || !versions.length || vol[bus] <= 0 || document.hidden) return;
  const now = performance.now();
  const key = name;
  const near = now - (lastAt.get(key) ?? -1e9) < 40;
  const n = near ? (together.get(key) ?? 0) + 1 : 0;
  if (n >= MAX_TOGETHER) return;
  together.set(key, n);
  lastAt.set(key, now);
  const pool = versions.length > 1 ? versions.filter((v) => v !== last.get(key)) : versions;
  const pick = pool[Math.floor(Math.random() * pool.length)]!;
  last.set(key, pick);
  const c = ctx;
  const when = c.currentTime + Math.max(0, opts.delay ?? 0);
  void buffer(pick).then((b) => {
    if (!b || !gains[bus] || c.currentTime > when + TOO_LATE) return;
    const src = c.createBufferSource();
    src.buffer = b;
    const g = c.createGain();
    g.gain.value = (opts.volume ?? 1) * booth * (n ? 0.7 : 1);
    src.connect(g).connect(gains[bus]!);
    src.start(Math.max(when, c.currentTime));
    wasPlayed(pick, b.duration);
  });
}

/**
 * The Soundbooth plays one file by itself, on its own volume slider: `volume` is asked again while it plays, so
 * the loudness can be turned as it is heard (`turn`). Returns how to stop it; `ended` also when it was stopped or cannot be had.
 */
export function playFile(file: string, volume: () => number, ended: () => void): { stop: () => void; turn: () => void } {
  let src: AudioBufferSourceNode | undefined;
  let gain: GainNode | undefined;
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    if (file.startsWith("music-")) forget(file);
    ended();
  };
  unlock();
  void buffer(file).then((b) => {
    const out = gains[file.startsWith("music-") ? "music" : file.startsWith("ambient-") ? "ambient" : "sfx"];
    if (over) return;
    if (!b || !ctx || !out) return end();
    src = ctx.createBufferSource();
    src.buffer = b;
    gain = ctx.createGain();
    gain.gain.value = volume();
    src.connect(gain).connect(out);
    src.onended = end;
    src.start();
    wasPlayed(file, b.duration);
  });
  return {
    stop: () => {
      if (src && gain && ctx && !over) {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        src.stop(ctx.currentTime + 0.1);
      }
      end();
    },
    turn: () => void (gain && ctx && gain.gain.setTargetAtTime(volume(), ctx.currentTime, 0.03)),
  };
}

/** Test hooks: the sounds the page knows, and the last ones asked for (the browser check reads them). */
if (typeof window !== "undefined") Object.assign(window, { __sounds: () => Object.keys(SOUNDS), __soundLog: log, __soundPlayed: played, __soundDecoded: () => decoded, __soundFiles: () => Object.keys(FILES).length, __soundNames: () => Object.keys(FILES), __soundAhead: () => Object.keys(FILES).filter(unpackedAhead).length });
