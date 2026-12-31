// Plain JavaScript, so that it also runs on a Node without TypeScript support.
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

/** Shows the output of the command, and tells whether it succeeded. */
const run = (command, ...args) => spawnSync(command, args, { stdio: "inherit" }).status === 0;

function git(...args) {
  const { status, stdout } = spawnSync("git", args, { encoding: "utf8" });
  if (status !== 0) stop(`Nem sikerült: git ${args.join(" ")}`);
  return stdout.trim();
}

// Everything is checked before the push, so that GitHub and Fly.io get the same version.
if (git("branch", "--show-current") !== "main") {
  stop("Csak a main ágról lehet kitelepíteni. Válts át rá: git switch main");
}
// Fly.io gets the files of this folder, not the last commit.
if (git("status", "--porcelain") !== "") {
  stop("Van olyan változtatásod, ami nincs commitolva. Commitold, és indítsd újra.");
}

// The installer does not add its folder to the PATH.
const fly = ["fly", join(homedir(), ".fly", "bin", "fly")].find(
  (command) => !spawnSync(command, ["version"]).error,
);
if (!fly) stop("Nincs telepítve a flyctl. Így telepítheted: https://fly.io/docs/flyctl/install/");
if (spawnSync(fly, ["auth", "whoami"]).status !== 0) {
  stop(`Nem érem el a Fly.io-fiókodat. Lépj be, és indítsd újra: ${fly} auth login`);
}

console.log("Feltöltés a GitHubra…");
if (!run("git", "push", "origin", "main")) {
  stop("A GitHubra nem sikerült feltölteni, ezért az éles oldalt sem frissítettem.");
}

console.log("\nKitelepítés a Fly.io-ra…");
if (!run(fly, "deploy", "--ha=false", "--remote-only")) {
  stop("A GitHubra felkerült, de a Fly.io-ra nem sikerült kitelepíteni. Indítsd újra.");
}
console.log("\nKész: a GitHubon és az éles oldalon is a legújabb változat van.");
