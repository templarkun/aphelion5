// Puts the game's own web page online (designer 2026-12-30: "Yes, and update it every round"): builds
// dist-site/ and pushes it as one ordinary commit to the branch gh-pages, which holds nothing but the
// built page. `npm run publish:site`. Never force-pushes; nothing changed = nothing pushed.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const git = (args, cwd = ".") => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const BRANCH = "gh-pages";
const from = git(["rev-parse", "--short", "HEAD"]);
if (git(["status", "--porcelain"])) throw new Error("Commit first: the page must be the committed game.");
execFileSync("npm", ["run", "build:site"], { stdio: "inherit" });

const dir = mkdtempSync(join(tmpdir(), "aphelion-site-"));
const online = git(["ls-remote", "--heads", "origin", BRANCH]) !== "";
if (online) git(["fetch", "--depth", "1", "origin", BRANCH]);
git(["worktree", "add", "--detach", "--no-checkout", dir, online ? "FETCH_HEAD" : "HEAD"]);
try {
  if (!online) git(["checkout", "--orphan", "site-first"], dir);
  // Nothing of the project itself, nor of the page before: only what was just built.
  for (const f of readdirSync(dir)) if (f !== ".git") rmSync(join(dir, f), { recursive: true, force: true });
  cpSync("dist-site", dir, { recursive: true });
  git(["add", "-A", "-f", "."], dir);
  if (online && git(["diff", "--cached", "--name-only"], dir) === "") console.log("The web page is already up to date.");
  else {
    git(["commit", "-q", "-m", `Web page built from ${from}`, ...process.argv.slice(2).flatMap((m) => ["-m", m])], dir);
    git(["push", "origin", `HEAD:refs/heads/${BRANCH}`], dir);
    console.log(`Web page pushed to ${BRANCH} (${git(["rev-parse", "--short", "HEAD"], dir)}), built from ${from}.`);
  }
} finally {
  git(["worktree", "remove", "--force", dir]);
  rmSync(dir, { recursive: true, force: true });
  if (!online) try { git(["branch", "-D", "site-first"]); } catch { /* none */ }
}
