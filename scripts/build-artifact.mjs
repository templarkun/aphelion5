// Builds the web app for publishing as a claude.ai Artifact, so the designer can play in a browser without
// installing anything: one html file, dist-artifact/aphelion5.html, and the sounds beside it in
// dist-artifact/audio/ (2026-12-24), the units' pictures in dist-artifact/units/ (2027-01-02). The published page keeps the files it already has, so most rounds
// publish the html alone. This script compares with the list of files last published
// (art/audio-published.json, in the repo) and says which files to add and which to remove.
// `npm run build:artifact`; after publishing changed files: `npm run build:artifact -- --published`.
import { build } from "vite";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const LIST = "art/audio-published.json";
const listed = () => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")) : []);
if (process.argv.includes("--published")) {
  const now = JSON.parse(readFileSync("dist-artifact/audio-files.json", "utf8"));
  writeFileSync(LIST, `${JSON.stringify(now, null, 1)}\n`);
  console.log(`${LIST}: ${now.length} files`);
  process.exit(0);
}

const out = await build({
  configFile: "vite.config.ts",
  logLevel: "warn",
  build: { write: false, cssCodeSplit: false, rollupOptions: { output: { inlineDynamicImports: true } } },
});
const files = (Array.isArray(out) ? out : [out]).flatMap((o) => o.output);
const js = files.filter((f) => f.type === "chunk").map((f) => f.code);
const css = files.filter((f) => f.type === "asset" && f.fileName.endsWith(".css")).map((f) => String(f.source));
if (js.length !== 1) throw new Error(`expected one script, got ${js.length}`);
const safe = (s, tag) => s.replaceAll(`</${tag}`, `<\\/${tag}`);
// The Artifact host adds doctype, head and body itself.
const own = (name) => name.endsWith(".mp3") || name.startsWith("units/"); // sounds, and the units' pictures (2027-01-02)
const sounds = files.filter((f) => f.type === "asset" && own(f.fileName));
const other = files.filter((f) => f.type === "asset" && !/\.(css|html)$/.test(f.fileName) && !own(f.fileName)).map((f) => f.fileName);
if (other.length) throw new Error(`files the page would not have: ${other.join(", ")}`);
const html = `<title>Aphelion 5</title>
<style>${safe(css.join("\n"), "style")}</style>
<div id="root"></div>
<script type="module">${safe(js[0], "script")}</script>
`;
rmSync("dist-artifact/audio", { recursive: true, force: true });
rmSync("dist-artifact/units", { recursive: true, force: true });
mkdirSync("dist-artifact/audio", { recursive: true });
mkdirSync("dist-artifact/units", { recursive: true });
for (const s of sounds) writeFileSync(`dist-artifact/${s.fileName}`, s.source);
const now = sounds.map((s) => s.fileName).sort();
writeFileSync("dist-artifact/audio-files.json", JSON.stringify(now));
writeFileSync("dist-artifact/aphelion5.html", html);
console.log(`dist-artifact/aphelion5.html ${(html.length / 1024).toFixed(0)} kB`);
const before = listed();
const add = now.filter((f) => !before.includes(f));
const remove = before.filter((f) => !now.includes(f));
if (!add.length && !remove.length) console.log("Sounds and unit pictures: as published. Publish the html alone (as index.html).");
else {
  const publish = {
    files: [{ as: "index.html", path: resolve("dist-artifact/aphelion5.html") }, ...add.map((f) => ({ as: f, path: resolve("dist-artifact", f) }))],
    remove,
  };
  writeFileSync("dist-artifact/publish.json", JSON.stringify(publish, null, 1));
  console.log(`Sounds or unit pictures changed: ${add.length} to add, ${remove.length} to remove. Publish what dist-artifact/publish.json lists, then run: npm run build:artifact -- --published`);
}
