/**
 * Music and the ambient bed (designer 2026-12-19, plan in the project's audio/music-plan.md).
 *
 * Two styles, switched in the game Menu (designer 2026-12-19, to hear both in play and choose):
 * - "continuous" (a): music all the time. A gameplay piece loops once or twice, then crossfades into
 *   another, shuffled, never the same twice in a row.
 * - "waves" (b): quiet is the normal state (a tenth of the volume, pieces still change under it);
 *   a trigger below lifts it to full for about 75 s, and after 4-6 minutes with no trigger one
 *   piece plays full; a Sentinel revealed is a trigger only here.
 *
 * Triggers (both styles): an Overload crossfades into an Overload piece (6 s) and, when it ends,
 * quickly back (2 s, designer 2026-12-19); an Omega revealed does the same for about 90 s; an Omega destroyed plays the
 * sting with the music dipped a little under it (or a lift instead of the piece playing). The
 * Command Deck and Mission Preparation screens ("menu") loop the main theme.
 * The ambient bed (ship hum) loops under the Field on the Ambient slider. The Menu shows the name
 * of the piece playing, with a Copy button (`nowPlaying`).
 * Ambience (designer 2026-12-19): one of the beds (field, bridge, hull) at random each time play
 * starts, the same bed through its Overloads; now and then a short ship sound (sensor ping, comms,
 * coolant vent, reactor swell ...) on the Ambient slider: every 25-60 s while the music is quiet,
 * every 60-120 s (a little quieter) while it plays full; in an Overload only the reactor ones;
 * never the same twice in a row, panned at random; none in menus or after 2 minutes untouched.
 *
 * Files come from art/audio (music-*, ambient-*); a missing file plays nothing. Nothing is
 * unpacked before it is about to play, and a piece is let go once it has faded out.
 */

import { audio, busNode, decode, filesStarting, forget, hasFile, onAudioReady } from "./sound.js";
import { isOn, loudness, onSoundChoices } from "./soundChoices.js";

export type MusicMode = "off" | "menu" | "play" | "overload";
export type MusicStyle = "continuous" | "waves";
export type MusicTrigger = "omega-reveal" | "sentinel-reveal";

/** What a revealed unit does to the music: a Beta, a Gamma or a Sentinel; not an Alpha (designer 2026-12-26). `role`: the unit list's ("Alpha unit"). */
export function revealTrigger(type: string, role: string | undefined): MusicTrigger | undefined {
  if (type === "Omega") return role === "Alpha unit" ? undefined : "omega-reveal";
  return type === "Sentinel" ? "sentinel-reveal" : undefined;
}

/** The names the player sees (and copies) for each file. */
const NAMES: Record<string, string> = {
  "music-theme": "Main theme",
  "music-wave-drift": "Drift",
  "music-wave-vigil": "Vigil",
  "music-wave-orbit": "Orbit",
  "music-overload-c": "Overload C",
  "music-overload-a3": "Overload A3",
  "music-overload-a3-soft": "Overload A3 soft",
  "music-wave-meridian": "Meridian",
  "music-wave-halo": "Halo",
  "music-wave-waypoint": "Waypoint",
  "music-sting-omega": "Omega down (sting)",
  "music-sting-omega-pulse": "Omega down: Pulse",
  "music-sting-omega-echo": "Omega down: Echo",
  "music-lift-momentum": "Momentum",
};
export function trackName(file: string): string {
  return NAMES[file] ?? file.replace(/^music-/, "").replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export const THEME = "music-theme";
/** The Omega stings: one at random, never the one before. */
export const STINGS = () => filesStarting("music-sting-omega");
/** Longer lifts that play instead of the current piece, once, a little more upbeat (designer 2026-12-19). */
export const LIFTS = () => filesStarting("music-lift-");
export const AMBIENT = "ambient-field";
/** The ambient beds: one picked at random each time play starts (each mission), never the one before. */
export const BEDS = () => filesStarting("ambient-").filter((f) => !f.startsWith("ambient-oneshot-") && !f.startsWith("ambient-film-"));
/** Short sounds of the ship played now and then in play (designer 2026-12-19). */
export const ONESHOTS = () => filesStarting("ambient-oneshot-");
/** The ones that also fit an Overload (the reactor under strain). */
export const OVERLOAD_ONESHOTS = ["ambient-oneshot-reactor-swell", "ambient-oneshot-coolant-vent", "ambient-oneshot-power-shift"];
export const WAVES = () => filesStarting("music-wave-");
export const OVERLOADS = () => filesStarting("music-overload-");

/** Seconds (exported for the tests). */
export const TIMING = {
  menuFade: 3,
  intoOverload: 6,
  outOfOverload: 2, // designer 2026-12-19: back to command music fast (was 12 s)
  switchFade: 6,
  omegaBoost: 90,
  overloadSet: 150, // an Overload piece plays about this long before the next
  quietLevel: 0.1, // Waves: quiet is the normal state, a tenth of the volume, not silence
  quietFade: 8,
  liftHold: 75, // Waves: a trigger brings the music up to full for about this long, then it sinks back
  longQuietMin: 240, // Waves: after this long quiet with no trigger (random between min and max) ...
  longQuietMax: 360, // ... one piece plays at full volume, then quiet again
  backFade: 4, // a trigger during a quiet phase brings the music back this fast
  stingDip: 0.55, // a short sting plays together with the piece, which dips a little under it
  retry: 12, // a file that could not be fetched is tried again after this
  liftFade: 2, // a lift crossfades in this fast instead of the piece playing
  bedFade: 8, // a new ambient bed crossfades in this slowly
  shotQuiet: [25, 60] as [number, number], // seconds between ship sounds while the music is quiet (Waves)
  shotFull: [60, 120] as [number, number], // ... and while it plays at full volume (a little quieter then)
  shotIdle: 120, // no ship sounds after this long with nobody touching the game
};
/** Loops of one gameplay piece before the next, picked at random (Waves: the pieces go on changing under the quiet). */
export const LOOPS = { continuous: [1, 2], waves: [1, 2] } as const;

const STYLE_KEY = "aphelion5.musicStyle";
function readStyle(): MusicStyle {
  try {
    return localStorage.getItem(STYLE_KEY) === "waves" ? "waves" : "continuous";
  } catch {
    return "continuous";
  }
}

interface Voice {
  file: string;
  src: AudioBufferSourceNode;
  gain: GainNode;
}

type Want = "none" | "theme" | "play" | "overload";

let mode: MusicMode = "off"; // what plays: `asked`, or "off" while held
let asked: MusicMode = "off";
let held = false;
let style: MusicStyle = readStyle();
let want: Want = "none";
let gen = 0; // bumps whenever a new piece is chosen, so a late unpack or timer does nothing
let voices: Voice[] = [];
let mix: GainNode | undefined; // the sting's dip
let level: GainNode | undefined; // the quiet phase
let setTimer: ReturnType<typeof setTimeout> | undefined;
let quietTimer: ReturnType<typeof setTimeout> | undefined; // Waves: the long quiet's one full piece
let liftTimer: ReturnType<typeof setTimeout> | undefined; // Waves: back to quiet after a lift
let boostTimer: ReturnType<typeof setTimeout> | undefined;
let boostUntil = 0;
let quiet = false;
const last: Record<string, string> = {};
let current: string | undefined;
let lastPlayed: string | undefined;
let ambient: { src: AudioBufferSourceNode; gain: GainNode; file: string } | undefined;
let shotTimer: ReturnType<typeof setTimeout> | undefined;
let touchedAt = Date.now();
const shotLog: string[] = [];
const subs = new Set<() => void>();

/** What plays now, the piece before it, and whether the music is in a quiet phase. */
export function nowPlaying(): { now: string | undefined; last: string | undefined; mode: MusicMode; style: MusicStyle; quiet: boolean } {
  return { now: current && trackName(current), last: lastPlayed && trackName(lastPlayed), mode, style, quiet };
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
export function pick(pool: string[], last: string | undefined, rnd: () => number = Math.random): string | undefined {
  const from = pool.length > 1 ? pool.filter((f) => f !== last) : pool;
  return from[Math.floor(rnd() * from.length)];
}

export function musicStyle(): MusicStyle {
  return style;
}
export function setMusicStyle(s: MusicStyle): void {
  if (s === style) return;
  style = s;
  try {
    localStorage.setItem(STYLE_KEY, s);
  } catch {
    /* private mode */
  }
  if (s === "continuous") wake(TIMING.backFade);
  else if (want === "play") goQuiet();
  changed();
}

/** Tells the player where the game is; it does the rest. */
export function setMusicMode(m: MusicMode): void {
  asked = m;
  apply(held ? "off" : m);
}
/** An intro plays over the screen (also over a saved game): the music under it waits (designer 2026-12-24). */
export function holdMusic(on: boolean): void {
  if (on === held) return;
  held = on;
  apply(on ? "off" : asked);
}
function apply(m: MusicMode): void {
  if (m === mode) return;
  mode = m;
  if (m !== "play" && m !== "overload") endBoost();
  changed();
  refresh();
}

/** Something happened on the Field (the Field's animation of it has started). */
export function musicTrigger(t: MusicTrigger): void {
  if (mode !== "play" && mode !== "overload") return;
  if (t === "sentinel-reveal") {
    if (style === "waves") lift(TIMING.backFade, TIMING.liftHold);
    return;
  }
  lift(TIMING.backFade, TIMING.liftHold);
  if (t === "omega-reveal") {
    boostUntil = Date.now() + TIMING.omegaBoost * 1000;
    if (boostTimer) clearTimeout(boostTimer);
    boostTimer = setTimeout(() => {
      boostTimer = undefined;
      boostUntil = 0;
      refresh();
    }, TIMING.omegaBoost * 1000);
    refresh();
  }
}

function endBoost(): void {
  boostUntil = 0;
  if (boostTimer) clearTimeout(boostTimer);
  boostTimer = undefined;
}

function wanted(): Want {
  if (mode === "menu") return "theme";
  if (mode === "overload" || (mode === "play" && boostUntil > Date.now())) return "overload";
  if (mode === "play") return "play";
  return "none";
}

/** Works out what should play now and crossfades to it if that changed. */
function refresh(): void {
  const c = audio();
  if (!c) return; // the first tap makes the player; onAudioReady calls refresh again
  setAmbient(mode === "play" || mode === "overload");
  const w = wanted();
  if (w === want) return;
  const before = want;
  want = w;
  if (w === "none") {
    gen++;
    clearSet();
    fadeAll(2);
    setCurrent(undefined);
    return;
  }
  if (w !== "play") wake(TIMING.backFade); // the theme and Overload music are always full
  else if (style === "waves") {
    // Waves: out of an Overload (or an Omega's boost) the music stays up a while, then sinks;
    // coming into play it starts quiet
    if (before === "overload") lift(0.05, TIMING.liftHold);
    else goQuiet(TIMING.menuFade);
  }
  const fade = w === "overload" ? TIMING.intoOverload : before === "overload" ? TIMING.outOfOverload : TIMING.menuFade;
  next(fade);
}

/** The pieces that may play now, without those switched off in the Soundbooth. */
function poolOf(w: Want): string[] {
  return (w === "theme" ? [THEME] : w === "overload" ? OVERLOADS() : w === "play" ? WAVES() : []).filter(isOn);
}

/** Crossfades into the next piece of the wanted pool. */
function next(fade: number): void {
  const f = pick(poolOf(want), last[want]);
  if (!f) {
    // Every piece of the pool is switched off in the Soundbooth: silence.
    gen++;
    clearSet();
    fadeAll(fade);
    return setCurrent(undefined);
  }
  if (want === "theme" && voices.some((v) => v.file === THEME)) return;
  last[want] = f;
  start(f, fade);
}

function clearSet(): void {
  if (setTimer) clearTimeout(setTimer);
  setTimer = undefined;
}

/** When a piece has played its loops: the next piece (in Waves the level stays as it is). */
function planSet(duration: number, g: number): void {
  if (want === "theme" || duration <= 0) return;
  let secs: number;
  if (want === "overload") secs = Math.max(1, Math.round(TIMING.overloadSet / duration)) * duration;
  else {
    const [lo, hi] = LOOPS[style];
    secs = (lo + Math.floor(Math.random() * (hi - lo + 1))) * duration;
  }
  const lead = want === "overload" ? TIMING.switchFade : TIMING.switchFade;
  if (setTimer) clearTimeout(setTimer);
  setTimer = setTimeout(() => {
    setTimer = undefined;
    if (g !== gen) return;
    next(TIMING.switchFade);
  }, Math.max(1, secs - lead) * 1000);
}

function clearQuiet(): void {
  if (quietTimer) clearTimeout(quietTimer);
  quietTimer = undefined;
  if (liftTimer) clearTimeout(liftTimer);
  liftTimer = undefined;
}

/** Waves: sinks to the quiet level (the normal state) and waits for a trigger, or a long quiet. */
function goQuiet(sec: number = TIMING.quietFade): void {
  clearQuiet();
  if (style !== "waves" || want !== "play") return;
  quiet = true;
  changed();
  if (level) ramp(level, TIMING.quietLevel, sec);
  const secs = TIMING.longQuietMin + Math.random() * (TIMING.longQuietMax - TIMING.longQuietMin);
  quietTimer = setTimeout(() => {
    quietTimer = undefined;
    if (!quiet || style !== "waves" || want !== "play") return;
    // one piece at full volume after a long quiet stretch
    next(TIMING.quietFade);
    const v = voices[voices.length - 1];
    lift(TIMING.quietFade, Math.max(TIMING.liftHold, v?.src.buffer?.duration ?? 0));
  }, secs * 1000);
}

/** Waves: full volume over `sec`, back to quiet after `hold` seconds. Continuous: just full. */
function lift(sec: number, hold: number): void {
  wake(sec);
  if (style !== "waves" || want === "theme" || want === "none") return;
  liftTimer = setTimeout(() => {
    liftTimer = undefined;
    if (want === "play") goQuiet();
  }, hold * 1000);
}

/** Full volume over `sec` (ends a quiet stretch and any planned sink). */
function wake(sec: number): void {
  clearQuiet();
  const wasQuiet = quiet;
  quiet = false;
  if (level) ramp(level, 1, sec);
  if (wasQuiet) changed();
}

function ramp(g: GainNode, to: number, sec: number): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(g.gain.value, t);
  g.gain.linearRampToValueAtTime(to, t + Math.max(0.05, sec));
}

function mixNode(c: AudioContext): GainNode | undefined {
  const bus = busNode("music");
  if (!bus) return undefined;
  if (!mix || !level) {
    level = c.createGain();
    level.connect(bus);
    mix = c.createGain();
    mix.connect(level);
  }
  return mix;
}

/** A file that could not be fetched: silence for now, and another try a little later. */
function again(f: () => void): void {
  setTimeout(f, TIMING.retry * 1000);
}

function start(file: string, fade: number, once = false): void {
  const c = audio();
  if (!c || !hasFile(file)) return;
  const g = ++gen;
  clearSet();
  fadeAll(fade);
  setCurrent(file);
  void decode(file).then((b) => {
    const out = mixNode(c);
    if (g !== gen) return;
    if (!b) return again(() => g === gen && (once ? next(fade) : start(file, fade)));
    if (!out) return;
    const src = c.createBufferSource();
    src.buffer = b;
    src.loop = !once;
    const gain = c.createGain();
    const t = c.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(loudness(file), t + Math.max(0.05, fade));
    src.connect(gain).connect(out);
    const v: Voice = { file, src, gain };
    voices.push(v);
    src.onended = () => {
      voices = voices.filter((x) => x !== v);
      if (!voices.some((x) => x.file === file)) forget(file);
    };
    src.start(t);
    if (!once) planSet(b.duration, g);
    else {
      // a lift plays once, then crossfades into the next piece of the pool before it ends
      if (setTimer) clearTimeout(setTimer);
      setTimer = setTimeout(() => {
        setTimer = undefined;
        if (g === gen) next(TIMING.switchFade);
      }, Math.max(1, b.duration - TIMING.switchFade) * 1000);
      if (style === "waves") lift(fade, b.duration);
    }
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
  if (on && !ambient) {
    const f = pick(BEDS().filter((x) => hasFile(x) && isOn(x)), last.bed);
    if (!f) return;
    last.bed = f;
    const gain = c.createGain();
    gain.gain.value = 0;
    gain.connect(bus);
    ambient = { src: c.createBufferSource(), gain, file: f };
    const a = ambient;
    void decode(f).then((b) => {
      if (ambient !== a) return;
      if (!b) {
        ambient = undefined;
        return again(() => !ambient && mode !== "off" && mode !== "menu" && setAmbient(true));
      }
      a.src.buffer = b;
      a.src.loop = true;
      a.src.connect(gain);
      a.src.start();
      gain.gain.setValueAtTime(0, c.currentTime);
      gain.gain.linearRampToValueAtTime(loudness(f), c.currentTime + TIMING.bedFade);
    });
    planShot();
  } else if (!on && ambient) {
    const a = ambient;
    ambient = undefined;
    if (shotTimer) clearTimeout(shotTimer);
    shotTimer = undefined;
    const t = c.currentTime;
    a.gain.gain.cancelScheduledValues(t);
    a.gain.gain.setValueAtTime(a.gain.gain.value, t);
    a.gain.gain.linearRampToValueAtTime(0, t + 2);
    try {
      a.src.stop(t + 2.1);
    } catch {
      /* never started */
    }
    const file = a.file;
    setTimeout(() => {
      if (ambient?.file !== file) forget(file);
    }, 2500);
  }
}

/** The next ship sound, after a wait that depends on how loud the music is now. */
function planShot(): void {
  if (shotTimer) clearTimeout(shotTimer);
  const [lo, hi] = quiet ? TIMING.shotQuiet : TIMING.shotFull;
  shotTimer = setTimeout(playShot, (lo + Math.random() * (hi - lo)) * 1000);
}

/** Plays one ship sound now (the browser check calls it through `__ambientShot`). */
function playShot(): string | undefined {
  shotTimer = undefined;
  if (!ambient) return undefined;
  planShot();
  if (Date.now() - touchedAt > TIMING.shotIdle * 1000 || (typeof document !== "undefined" && document.hidden)) return undefined;
  const c = audio();
  const bus = busNode("ambient");
  const pool = (mode === "overload" || want === "overload" ? OVERLOAD_ONESHOTS : ONESHOTS()).filter((x) => hasFile(x) && isOn(x));
  const f = pick(pool, last.shot);
  if (!c || !bus || !f) return undefined;
  last.shot = f;
  shotLog.push(f);
  if (shotLog.length > 20) shotLog.shift();
  void decode(f).then((b) => {
    if (!b) return;
    const src = c.createBufferSource();
    src.buffer = b;
    const g = c.createGain();
    g.gain.value = loudness(f) * (quiet ? 1 : 0.7) * (0.8 + Math.random() * 0.2);
    const pan = c.createStereoPanner();
    pan.pan.value = (Math.random() * 2 - 1) * 0.7;
    src.connect(g).connect(pan).connect(bus);
    src.onended = () => forget(f);
    src.start();
  });
  return f;
}

if (typeof window !== "undefined")
  for (const ev of ["pointerdown", "keydown", "wheel", "pointermove"])
    window.addEventListener(ev, () => (touchedAt = Date.now()), { capture: true, passive: true });

/**
 * An Omega destroyed (designer 2026-12-19): one of the stings or lifts at random, never the one before.
 * A short sting plays on top of the piece playing, which dips a little under it and goes on.
 * A lift (in play only, not in an Overload) crossfades in instead of the piece playing, plays once,
 * then the next piece follows.
 */
export function omegaSting(): void {
  const c = audio();
  if (!c || mode === "off") return;
  const pool = (want === "play" ? [...STINGS(), ...LIFTS()] : STINGS()).filter(isOn);
  const f = pick(pool, last.sting);
  if (!f) return;
  last.sting = f;
  lift(TIMING.backFade, TIMING.liftHold);
  if (f.startsWith("music-lift-")) {
    start(f, TIMING.liftFade, true);
    return;
  }
  void decode(f).then((b) => {
    const out = mixNode(c);
    const bus = busNode("music");
    if (!b || !out || !bus) return;
    const t = c.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(TIMING.stingDip, t + 0.4);
    out.gain.setValueAtTime(TIMING.stingDip, t + Math.max(0.5, b.duration * 0.45));
    out.gain.linearRampToValueAtTime(1, t + Math.max(1, b.duration * 0.85));
    const src = c.createBufferSource();
    src.buffer = b;
    const g = c.createGain();
    g.gain.value = loudness(f);
    src.connect(g).connect(bus); // not through the dip
    src.start(t);
  });
}

onAudioReady(() => refresh());

/** The Soundbooth changed something: the piece playing follows its loudness; one switched off gives way to another. */
onSoundChoices(() => {
  const v = voices.find((x) => x.file === current);
  if (v) ramp(v.gain, loudness(v.file), 0.2);
  if (ambient?.src.buffer) ramp(ambient.gain, loudness(ambient.file), 0.2);
  if (want !== "none" && (current ? !isOn(current) : poolOf(want).length)) next(TIMING.menuFade);
  if (ambient && !isOn(ambient.file)) {
    setAmbient(false);
    setAmbient(true);
  } else if (!ambient && (mode === "play" || mode === "overload")) setAmbient(true);
});

if (typeof window !== "undefined")
  Object.assign(window, {
    __music: () => ({ ...nowPlaying(), want, playing: voices.map((v) => v.file), ambient: !!ambient, bed: ambient?.file, shots: [...shotLog], level: level?.gain.value ?? 1, boost: boostUntil > Date.now() }),
    __musicTrigger: musicTrigger,
    __ambientShot: () => playShot(),
    __musicQuiet: () => {
      endBoost();
      refresh();
      goQuiet(1);
    },
  });
