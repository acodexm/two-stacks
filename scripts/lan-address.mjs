// Prefer a single physical LAN interface. Never bind to a wildcard, an
// Internet-facing IP, or the user's VPN as a side effect of a local game.
export function privateAddresses(interfaces) {
  const local = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
  return Object.entries(interfaces)
    .filter(
      ([name]) =>
        !/^(utun|tun|tap|tailscale|docker|br-|veth|virbr|vmnet|vbox|wg)/i.test(
          name,
        ),
    )
    .flatMap(([, items]) => items ?? [])
    .filter(
      (item) =>
        !item.internal && item.family === "IPv4" && local.test(item.address),
    )
    .map((item) => item.address);
}
