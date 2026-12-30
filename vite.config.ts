import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The web app (stage 8). `npm run dev` serves it; `npm run build` writes dist/.
export default defineConfig({
  plugins: [react()],
  base: "./",
  // Pictures stay inside the page. Sounds are files of their own beside it, audio/<name>-<hash>.mp3 (2026-12-24;
  // src/web/soundFiles.ts), at an address relative to the page itself.
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: (file) => !file.endsWith(".mp3"),
    rollupOptions: { output: { assetFileNames: (a) => (a.names?.[0] ?? a.name ?? "").endsWith(".mp3") ? "audio/[name]-[hash][extname]" : "assets/[name]-[hash][extname]" } },
  },
  experimental: { renderBuiltUrl: (file, { hostType }) => (file.endsWith(".mp3") && hostType === "js" ? { runtime: JSON.stringify(`./${file}`) } : { relative: true }) },
});
