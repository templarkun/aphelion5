/**
 * A style of the opening and the menu screens (designer 2026-11-14): its intro film, its colours,
 * its background, its confirm animation and the feel of its sparks. "intro1" is the first one
 * made; others sit beside it and the player switches between them (System options > Style).
 * A style is looks only: no rule and no game data.
 */

import type { ReactElement } from "react";
import type { FilmSoundId } from "../../filmSound.js";

/** The intro film, drawn on one 2D canvas. t in seconds from its start. */
export interface IntroScene {
  draw(g: CanvasRenderingContext2D, w: number, h: number, t: number, mode: "full" | "short"): void;
  /**
   * Gets ready a piece at a time, called once a frame before the film starts; true when it can
   * start (the clock begins then). A film without it starts at once. `early`: nobody waits for it yet
   * ("Tap to begin" is up), so it may take as long as it needs.
   */
  warm?(w: number, h: number, mode: "full" | "short", early?: boolean): boolean;
  /** Gives back what it holds (the graphics card's memory) once the film is over. */
  dispose?(): void;
}

export interface IntroFilm {
  /** Length of the long intro (first visit) and of the short one (later visits), seconds. */
  fullSeconds: number;
  shortSeconds: number;
  /** When the lock closes (sound hook) and when the name comes up, in the long intro. */
  lockAt: number;
  titleAt: number;
  /** The moment shown as one still picture with reduced motion. */
  stillAt: number;
  create(): IntroScene;
  /** The film's score and background (filmSound.ts), and its own effects, in the long intro. */
  sound?: FilmSoundId;
  cues?: { at: number; play: () => void }[];
  /**
   * The short intro's sound (designer 2026-12-24): the end of the same score, lined up on the burn;
   * `scoreAt` is the long film's second of the burn, `at` the short film's.
   */
  burn?: { at: number; scoreAt: number; play: () => void };
  /** The two lines under the name: long intro, short intro. */
  lines: { full: string; short: string };
}

/** What the menu's background painter is told each frame. */
export interface AmbientEnv {
  /** The accent colour now, "r g b". */
  acc: string;
  /** Pointer position, -0.5 .. 0.5 across the window, eased. */
  mx: number;
  my: number;
  /** A step change just happened: 1 forwards, -1 back, fading to 0. */
  rush: number;
  /** Reduced motion: draw one still picture. */
  still: boolean;
}
export type AmbientPainter = (g: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number, env: AmbientEnv) => void;

/** How this style's sparks look: the shape drawn for each kind of particle the screens ask for. */
export type ParticleShape = "spark" | "mote" | "ember" | "ring" | "streak" | "shard" | "plasma";

export interface BriefStyle {
  id: string;
  /** Shown on its button. */
  name: string;
  /** One line under the button. */
  note: string;
  /** The accent colour of the menu screens, "r g b". */
  acc: string;
  intro: IntroFilm;
  /** An earlier version of the film, kept to compare with (Animations gallery only). */
  firstIntro?: IntroFilm;
  /** A new background painter for one menu screen (it keeps its own stars, dust ...). */
  ambient(): AmbientPainter;
  /** The style's own confirm animation. Not shown since 2026-11-16: every style uses the shared logo gate (Gate.tsx). */
  Lock(p: { title: string; sub: string }): ReactElement;
  /** The shape this style draws when a screen asks for a given one (e.g. squares become shards). */
  shape(asked: ParticleShape): ParticleShape;
  /** White sparks under a finger on a button: count, speed, colour. */
  tap: { count: number; speed: number; life: number; rgb: string; size: number; shape: ParticleShape };
}
