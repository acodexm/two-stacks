import { spawnSync } from "node:child_process";
import { networkInterfaces } from "node:os";
import { privateAddresses } from "./lan-address.mjs";

const choices = privateAddresses(networkInterfaces());
const ip = process.env.TABLE_HOST || choices[0];
if (!ip || !choices.includes(ip)) {
  console.error(
    "Choose an available private Wi-Fi or Ethernet address for TABLE_HOST. Use npm run play to play on just this device.",
  );
  process.exit(1);
}
const port = 8788;
const url = "http://" + ip + ":" + port + "/";
if (process.argv.includes("--check")) {
  console.log(
    "Found a private local address. No network listener was started.",
  );
  process.exit(0);
}
console.log(
  "Use this on a trusted network. Open " +
    url +
    " and copy an invite from the game room.",
);
const run = spawnSync(
  process.execPath,
  [
    "./node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--config",
    "dist/server/wrangler.json",
    "--local",
    "--persist-to",
    ".wrangler/state",
    "--ip",
    ip,
    "--port",
    String(port),
    "--inspector-port",
    "0",
  ],
  { stdio: "inherit" },
);
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
