import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** A unit's picture: art/units/<style>/<ID>.webp, or P_07's other one. */
const UNIT_PICTURE = /art\/(?:units\/)?([a-z0-9-]+)\/(?:[A-Z]_\d\d|B)\.webp$/;

// The web app (stage 8). `npm run dev` serves it; `npm run build` writes dist/.
export default defineConfig({
  plugins: [react()],
  base: "./",
  // Pictures stay inside the page, except the units' (2027-01-02: units/<style>-<ID>-<hash>.webp, src/web/unitArt.ts;
  // there are too many of them for one page). Sounds are files of their own beside it, audio/<name>-<hash>.mp3 (2026-12-24;
  // src/web/soundFiles.ts), at an address relative to the page itself.
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: (file) => !file.endsWith(".mp3") && !UNIT_PICTURE.test(file),
    rollupOptions: { output: { assetFileNames: (a) => {
      const unit = UNIT_PICTURE.exec(a.originalFileNames?.[0] ?? "");
      if (unit) return `units/${unit[1]}-[name]-[hash][extname]`;
      return (a.names?.[0] ?? a.name ?? "").endsWith(".mp3") ? "audio/[name]-[hash][extname]" : "assets/[name]-[hash][extname]";
    } } },
  },
  experimental: { renderBuiltUrl: (file, { hostType }) => ((file.endsWith(".mp3") || file.startsWith("units/")) && hostType === "js" ? { runtime: JSON.stringify(`./${file}`) } : { relative: true }) },
});
