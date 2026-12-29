/**
 * Full screen (designer 2026-12-29: "see this game in full screen without artifact menu"): the whole page,
 * so films, pop-ups and cards show in it too. A browser allows it only from a press; where it refuses
 * (some apps, iPhones) the button says what to do instead. Screen only.
 */

import { useSyncExternalStore } from "react";

type OldDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type OldEl = HTMLElement & { webkitRequestFullscreen?: () => void };

export const isFull = (): boolean => !!(document.fullscreenElement ?? (document as OldDoc).webkitFullscreenElement);

/** Opened from the home screen or as an app of its own: there is no browser round the game to hide. */
export const ownWindow = (): boolean => typeof matchMedia === "function" && matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches && !isFull();

export const REFUSED = "Full screen is not allowed here. Open the game's link in a browser (Chrome) and press this button there.";

/** Into full screen or out of it; resolves with a message for the player when it was refused. */
export async function toggleFull(): Promise<string | undefined> {
  const d = document as OldDoc;
  const el = document.documentElement as OldEl;
  try {
    if (isFull()) await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.());
    else if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    else return REFUSED;
    return undefined;
  } catch {
    return REFUSED;
  }
}

const EVENTS = ["fullscreenchange", "webkitfullscreenchange"];
const listen = (f: () => void) => {
  for (const e of EVENTS) document.addEventListener(e, f);
  return () => {
    for (const e of EVENTS) document.removeEventListener(e, f);
  };
};

/** Whether the game fills the screen now (also when Esc or the back gesture ended it). */
export const useFull = (): boolean => useSyncExternalStore(listen, isFull, () => false);
