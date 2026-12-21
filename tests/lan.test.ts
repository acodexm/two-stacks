import { test } from "node:test";
import assert from "node:assert/strict";
import { privateAddresses } from "../scripts/lan-address.mjs";

test("the optional LAN launcher limits its bind address to a private interface", () => {
  const entry = (address: string, internal = false) => ({
    family: "IPv4",
    address,
    internal,
  });
  assert.deepEqual(
    privateAddresses({
      en0: [entry("192.168.3.2"), entry("203.0.113.1")],
      eth0: [
        entry("172.15.0.1"),
        entry("172.16.0.1"),
        entry("172.31.0.1"),
        entry("172.32.0.1"),
      ],
      wlan0: [entry("10.0.0.8"), entry("127.0.0.1", true)],
      utun3: [entry("10.0.4.3")],
      docker0: [entry("172.17.1.1")],
    }),
    ["192.168.3.2", "172.16.0.1", "172.31.0.1", "10.0.0.8"],
  );
  assert.deepEqual(privateAddresses({ lo: [entry("127.0.0.1", true)] }), []);
});
