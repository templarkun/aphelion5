import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FEATURE_ROWS, FONT_PICKS, features } from "../../src/web/features.js";
import { FONT_PAIRS, titleFont, titleStack } from "../../src/web/fonts.js";

const css = readFileSync("src/web/fonts.css", "utf8");
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

describe("fonts (designer 2027-01-02)", () => {
  it("offers every pair and the device's own font, Tektur + Saira first and the default", () => {
    expect(FEATURE_ROWS[0]!.key).toBe("fonts");
    expect(FONT_PICKS.map((x) => x.id)).toEqual(["tektur", "oxanium", "chakra", "exo", "orbitron", "rajdhani", "michroma", "device"]);
    expect(features().fonts).toBe("tektur");
  });
  it("has the files of every font, and its license", () => {
    const licenses = readFileSync("art/fonts/LICENSES.txt", "utf8");
    expect(licenses).toContain("SIL OPEN FONT LICENSE Version 1.1");
    for (const pair of Object.values(FONT_PAIRS)) {
      for (const name of pair ? [pair.title, pair.text] : []) {
        expect(css, name).toContain(`font-family: "${name}"`);
        expect(licenses, name).toMatch(new RegExp(`^${name.replace("A5 ", "")}.*: Copyright`, "m"));
      }
    }
    for (const [, url] of css.matchAll(/url\("\.\.\/\.\.\/(.+?)"\)/g)) expect(existsSync(url!), url).toBe(true);
  });
  it("takes Tektur's Y from Oxanium (02Y read as 02V), with the same weights so that browsers join them", () => {
    const faces = css.match(/@font-face \{ font-family: "A5 Tektur".*\}/g)!;
    expect(faces).toHaveLength(2);
    expect(faces[1]).toContain("oxanium.woff2");
    expect(faces[1]).toContain("unicode-range: U+59");
    for (const f of faces) expect(f).toContain("font-weight: 400 900");
  });
  it("always falls back on the device's font, and names it nowhere else", () => {
    expect(titleStack("tektur")).toMatch(/^"A5 Tektur", system-ui/);
    expect(titleFont()).toMatch(/^system-ui/); // nothing unpacked yet
    const others = files("src/web").filter((f) => /\.(css|tsx?)$/.test(f) && !/fonts\.(css|ts)$/.test(f));
    expect(others.filter((f) => readFileSync(f, "utf8").includes("system-ui"))).toEqual([]);
  });
});
