/**
 * The piece of music playing now, in the game's Menu (designer 2026-12-19: "Put a name of the
 * melody that currently playing inside a gameplay menu (with the ability to copy the name)"),
 * so the designer can say which pieces to keep. Under it the music style (designer 2026-12-19):
 * Continuous (music all the time) or Waves (quiet by default; full only on triggers, and one piece after a long quiet).
 */

import { useEffect, useState } from "react";
import { nowPlaying, onNowPlaying, setMusicStyle, type MusicStyle } from "./music.js";

const STYLES: [MusicStyle, string][] = [
  ["continuous", "Continuous"],
  ["waves", "Waves"],
];

function copyText(text: string): Promise<boolean> {
  const fallback = () => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  };
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).then(() => true, () => fallback());
  return Promise.resolve(fallback());
}

export function NowPlaying() {
  const [np, setNp] = useState(nowPlaying());
  const [copied, setCopied] = useState(false);
  useEffect(() => onNowPlaying(() => setNp(nowPlaying())), []);
  const name = np.now ?? np.last;
  return (
    <div className="now-playing" onClick={(e) => e.stopPropagation()} data-now-playing={name ?? ""}>
      <span className="np-title">Music</span>
      <span className="np-name" data-np-name>
        {np.now ? (np.quiet ? `${np.now} (quiet)` : np.now) : name ? `Quiet · last: ${name}` : "Nothing yet"}
      </span>
      {name && (
        <button
          className="np-copy"
          data-action="copy-track"
          onClick={() =>
            void copyText(name).then((ok) => {
              setCopied(ok);
              setTimeout(() => setCopied(false), 1500);
            })
          }
        >
          {copied ? "Copied" : "Copy name"}
        </button>
      )}
      <span className="np-styles" role="group" aria-label="Music style">
        {STYLES.map(([id, label]) => (
          <button key={id} className={np.style === id ? "np-style on" : "np-style"} data-music-style={id} aria-pressed={np.style === id} onClick={() => setMusicStyle(id)}>
            {label}
          </button>
        ))}
      </span>
    </div>
  );
}
