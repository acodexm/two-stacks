import {
  test,
  expect,
  type Browser,
  type BrowserContext,
} from "@playwright/test";
import { score, type Card, type Pair } from "../game/cards";
import { button, hand, join, makeRoom, playTurn, quit, watch } from "./helpers";

type Player = ReturnType<typeof watch>;
async function openPlayer(
  browser: Browser,
  baseURL: string | undefined,
  contexts: BrowserContext[],
  mobile = false,
) {
  const context = await browser.newContext({
    baseURL,
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  contexts.push(context);
  const page = await context.newPage();
  return watch(page);
}

// Find a sequence of legal plays ending in a tie for this actual shuffled deal.
// This uses the two separate test browsers' hands, never the room's stock.
function tieRoute(
  a: Card[],
  b: Card[],
  tops: Pair<Card>,
  difference = 0,
): Pair<Card>[] | null {
  if (!a.length && !b.length) return difference === 0 ? [] : null;
  if (!a.length) return tieRoute(b, a, tops, -difference);
  for (const left of a)
    for (const right of a) {
      if (left === right) continue;
      const points = score(tops[0], left) + score(tops[1], right);
      const rest = a.filter((c) => c !== left && c !== right);
      const remaining = tieRoute(b, rest, [left, right], -difference - points);
      if (remaining) return [[left, right], ...remaining];
    }
  return null;
}

test("a copied invite, private hands, a real tie-break, guest refresh and host handoff", async ({
  browser,
  baseURL,
}) => {
  const contexts: BrowserContext[] = [];
  try {
    const host = await openPlayer(browser, baseURL, contexts);
    const guest = await openPlayer(browser, baseURL, contexts, true);
    const players = [host, guest];
    // Capture the clipboard call in a test-only buffer.
    await host.page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (s: string) => {
            document.body.dataset.copied = s;
          },
        },
      });
    });
    const link = await makeRoom(host.page, "Luna");
    await button(host.page, "Copy link").click();
    await expect(host.page.locator("body")).toHaveAttribute(
      "data-copied",
      link,
    );
    expect(new URL(link).search).toMatch(/^\?room=[A-Z2-9]{6}$/);
    await guest.page.goto(link);
    await expect(guest.page.locator("dialog")).toContainText("invited");
    await guest.page.getByLabel("Your name").fill(" luNa ");
    await button(guest.page, "Join room").click();
    await expect(guest.page.getByRole("alert")).toContainText("name is taken");
    await guest.page.getByLabel("Your name").fill("Milo");
    await button(guest.page, "Join room").click();
    await expect(guest.page.locator(".lobby-players")).toContainText("Luna");
    await expect(host.page.locator(".lobby-players")).toContainText("Milo");
    await expect(button(guest.page, "Start game")).toHaveCount(0);
    await button(host.page, "Start game").click();
    for (const p of players) await expect(hand(p.page)).toHaveCount(6);
    await expect.poll(() => players.every((p) => p.view()?.game)).toBe(true);
    const hidden = guest.view().game!.hand;
    expect(new Set(players.flatMap((p) => p.view().game!.hand)).size).toBe(12);
    expect(guest.view().game!.tops).toEqual(host.view().game!.tops);
    await guest.page.reload();
    await expect(hand(guest.page)).toHaveCount(6);
    expect(
      await hand(guest.page).evaluateAll((ns) =>
        ns.map((n) => Number(n.getAttribute("data-card"))),
      ),
    ).toEqual(hidden);
    const start = host.view().game!;
    const leader = start.turn;
    let path = tieRoute(
      players[leader].view().game!.hand,
      players[1 - leader].view().game!.hand,
      start.tops,
    );
    if (!path) {
      const first = players[leader];
      await first.page.locator(".stock").click();
      await expect(hand(first.page)).toHaveCount(8);
      path = tieRoute(
        first.view().game!.hand,
        players[1 - leader].view().game!.hand,
        start.tops,
      );
    }
    expect(path).not.toBeNull();
    let game = start;
    let firstOut = -1;
    for (const pair of path!) {
      const current = game.turn;
      game = (await playTurn(players[current].page, pair)).game!;
      if (game.locked && firstOut === -1) {
        firstOut = current;
        for (const p of players)
          await expect(p.page.locator(".stock")).toBeDisabled();
      }
    }
    expect(game.phase).toBe("tiebreak");
    expect(game.turn).toBe(firstOut);
    expect(game.players.map((p) => p.count)).toEqual([2, 2]);
    for (let n = 0; game.phase !== "finished"; n++) {
      expect(n).toBeLessThan(80);
      const actor = players[game.turn];
      await expect.poll(() => actor.view().game!.sequence).toBe(game.sequence);
      await expect(actor.page.locator(".stock")).toBeDisabled();
      game = (await playTurn(actor.page, actor.view().game!.hand, true)).game!;
    }
    for (const p of players)
      await expect(p.page.locator(".result")).toContainText("Tie-break");
    expect(host.view().game!.winner).toBe(guest.view().game!.winner);
    await button(host.page, "Back to lobby").click();
    await expect(guest.page.locator(".lobby")).toBeVisible();
    await quit(host.page);
    await expect(guest.page.locator(".seat-role").first()).toHaveText("Host");
    await button(guest.page, "Add computer player").click();
    await expect(button(guest.page, "Start game")).toBeEnabled();
    await quit(guest.page);
    expect(players.flatMap((p) => p.errors)).toEqual([]);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});

test("six isolated browser sessions play to the same result and refuse a seventh seat", async ({
  browser,
  baseURL,
}) => {
  const contexts: BrowserContext[] = [];
  try {
    const host = await openPlayer(browser, baseURL, contexts);
    const link = await makeRoom(host.page, "Sky");
    const others = await Promise.all(
      ["Orion", "Maple", "Moon", "River", "Brook"].map(async (name, i) => {
        const p = await openPlayer(browser, baseURL, contexts, i % 2 === 0);
        await join(p.page, link, name);
        return p;
      }),
    );
    const players: Player[] = [host, ...others];
    await expect(host.page.locator(".lobby-players li")).toHaveCount(6);
    const extra = await openPlayer(browser, baseURL, contexts);
    await extra.page.goto("/");
    await button(extra.page, "Play with friends").click();
    await button(extra.page, "Join with code").click();
    await extra.page.getByLabel("Your name").fill("Sunny");
    await extra.page.getByLabel("Room code").fill(host.view().code);
    await button(extra.page, "Join room").click();
    await expect(extra.page.getByRole("alert")).toContainText("six seats");
    await button(host.page, "Start game").click();
    await Promise.all(players.map((p) => expect(hand(p.page)).toHaveCount(6)));
    await expect.poll(() => players.every((p) => p.view()?.game)).toBe(true);
    players.sort((a, b) => a.view().me - b.view().me);
    expect(new Set(players.flatMap((p) => p.view().game!.hand)).size).toBe(36);
    let game = host.view().game!;
    let n = 0;
    while (game.phase !== "finished") {
      const actor = players[game.turn];
      await expect.poll(() => actor.view().game!.sequence).toBe(game.sequence);
      const myCards = actor.view().game!.hand;
      game = (await playTurn(actor.page, myCards, game.phase === "tiebreak"))
        .game!;
      expect(++n).toBeLessThan(70);
    }
    expect(n).toBeGreaterThanOrEqual(18);
    await Promise.all(
      players.map((p) =>
        expect(p.page.locator(".standings li")).toHaveCount(6),
      ),
    );
    expect(new Set(players.map((p) => p.view().game?.winner)).size).toBe(1);
    expect(players.flatMap((p) => p.errors)).toEqual([]);
    await Promise.all(players.map((p) => quit(p.page)));
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});

test("manual invite, concurrent departure and reconnect preserve the right guest's hand", async ({
  browser,
  baseURL,
}) => {
  const contexts: BrowserContext[] = [];
  try {
    const host = await openPlayer(browser, baseURL, contexts);
    const departing = await openPlayer(browser, baseURL, contexts);
    const guest = await openPlayer(browser, baseURL, contexts, true);
    // Plain HTTP on a LAN may have neither clipboard API nor copy permission.
    await host.page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: undefined });
      document.execCommand = () => false;
    });
    const link = await makeRoom(host.page, "Gwen");
    await button(host.page, "Copy link").click();
    await expect(host.page.getByLabel("Invite link")).toHaveValue(link);
    await join(departing.page, link, "Reed");
    await join(guest.page, link, "Juniper");
    await expect(host.page.locator(".lobby-players li")).toHaveCount(3);
    await button(host.page, "Remove Reed").click();
    await expect(button(host.page, "Remove player")).toBeVisible();
    await quit(departing.page);
    await expect(button(host.page, "Remove player")).toHaveCount(0);
    await expect(host.page.locator(".lobby-players li")).toHaveCount(2);
    await expect(host.page.locator(".lobby-players")).toContainText("Juniper");
    await button(host.page, "Start game").click();
    await expect(hand(guest.page)).toHaveCount(6);
    const before = await hand(guest.page).evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-card")),
    );
    await guest.page.context().setOffline(true);
    await expect(guest.page.locator(".network")).toContainText("Reconnecting");
    await expect(hand(guest.page).first()).toBeDisabled();
    await guest.page.context().setOffline(false);
    await expect(guest.page.locator(".network")).toHaveCount(0);
    expect(
      await hand(guest.page).evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-card")),
      ),
    ).toEqual(before);
    await quit(host.page);
    await expect.poll(() => guest.view().host).toBe(guest.view().me);
    await expect.poll(() => guest.view().seats[0].bot).toBe(true);
    await quit(guest.page);
    expect([host, departing, guest].flatMap((p) => p.errors)).toEqual([]);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
