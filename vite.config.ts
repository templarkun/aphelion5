import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The web app (stage 8). `npm run dev` serves it; `npm run build` writes dist/.
export default defineConfig({
  plugins: [react()],
  base: "./",
  // Pictures and sounds stay inside the page (the published Artifact is one file); the music pieces are up to 1.5 MB.
  build: { outDir: "dist", chunkSizeWarningLimit: 2000, assetsInlineLimit: 4_000_000 },
});
