// The game as a web page of its own (designer 2026-12-29), for GitHub Pages: dist-site/, a plain folder of
// files that works at any address. `npm run build:site`. How it gets online: CLAUDE.md, "Own web page".
import { build } from "vite";
import { readdirSync, statSync, writeFileSync } from "node:fs";

await build({ configFile: "vite.config.ts", logLevel: "warn", build: { outDir: "dist-site", emptyOutDir: true } });
writeFileSync("dist-site/.nojekyll", ""); // GitHub serves the files as they are
const size = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(`${d}/${e.name}`) : statSync(`${d}/${e.name}`).size), 0);
console.log(`dist-site/ ${(size("dist-site") / 1e6).toFixed(1)} MB`);
