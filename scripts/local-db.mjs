import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { projectRoot } from "./sites-env.mjs";

// Run only local migrations, including on clean checkouts before a first build.
const run = spawnSync(
  process.execPath,
  [
    "./node_modules/wrangler/bin/wrangler.js",
    "d1",
    "migrations",
    "apply",
    "DB",
    "--local",
    "--config",
    "scripts/local-d1.json",
    "--persist-to",
    resolve(projectRoot, ".wrangler/state"),
  ],
  { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, CI: "1" } },
);
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
