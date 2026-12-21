import {
  test,
  expect,
  type Browser,
  type BrowserContext,
} from "@playwright/test";
import { score, type Card, type Pair } from "../game/cards";
import {
  button,
  dragTurn,
  hand,
  join,
  makeRoom,
  playTurn,
  quit,
  stacksGame,
  watch,
} from "./helpers";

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

// Find legal plays reaching a desired win, loss or tie for this shuffled deal.
// This uses the two separate test browsers' hands, never the room's stock.
function playRoute(
  a: Card[],
  b: Card[],
  tops: Pair<Card>,
  outcome = 0,
  difference = 0,
): Pair<Card>[] | null {
  if (!a.length && !b.length)
    return Math.sign(difference) === outcome ? [] : null;
  if (!a.length) return playRoute(b, a, tops, -outcome, -difference);
  for (const left of a)
    for (const right of a) {
      if (left === right) continue;
      const points = score(tops[0], left) + score(tops[1], right);
      const rest = a.filter((c) => c !== left && c !== right);
      const remaining = playRoute(
        b,
        rest,
        [left, right],
        -outcome,
        -difference - points,
      );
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
    expect(stacksGame(guest.view()).tops).toEqual(stacksGame(host.view()).tops);
    await guest.page.reload();
    await expect(hand(guest.page)).toHaveCount(6);
    expect(
      await hand(guest.page).evaluateAll((ns) =>
        ns.map((n) => Number(n.getAttribute("data-card"))),
      ),
    ).toEqual(hidden);
    const start = stacksGame(host.view());
    const leader = start.turn;
    let path = playRoute(
      players[leader].view().game!.hand,
      players[1 - leader].view().game!.hand,
      start.tops,
    );
    if (!path) {
      const first = players[leader];
      await first.page.locator(".stock").click();
      await expect(hand(first.page)).toHaveCount(8);
      path = playRoute(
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
      game = (await dragTurn(players[current].page, pair)).game!;
      expect(game.tops).toEqual(pair);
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
      const play = n === 0 ? dragTurn : playTurn;
      game = (await play(actor.page, actor.view().game!.hand, true)).game!;
    }
    for (const p of players)
      await expect(p.page.locator(".result")).toContainText("Tie-break");
    expect(host.view().game!.winner).toBe(guest.view().game!.winner);
    await button(host.page, "Back to lobby").click();
    await button(host.page, "End match").click();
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

async function winRound(players: Player[], round: number, winner: number) {
  for (const p of players) {
    await expect.poll(() => p.view()?.round).toBe(round);
    await expect(hand(p.page)).toHaveCount(6);
  }
  const start = stacksGame(players[0].view());
  const first = players[start.turn],
    second = players[1 - start.turn];
  const route = () =>
    playRoute(
      first.view().game!.hand,
      second.view().game!.hand,
      start.tops,
      start.turn === winner ? 1 : -1,
    );
  let plays = route();
  if (!plays) {
    await first.page.locator(".stock").click();
    await expect(hand(first.page)).toHaveCount(8);
    await expect.poll(() => first.view().game?.hand.length).toBe(8);
    plays = route();
  }
  expect(plays).not.toBeNull();
  let game = start;
  for (const pair of plays!)
    game = (await playTurn(players[game.turn].page, pair)).game!;
  expect(game.phase).toBe("finished");
  expect(game.winner).toBe(winner);
  for (const p of players) {
    await expect(p.page.locator(".result")).toBeVisible();
    await expect.poll(() => p.view().results.at(-1)).toEqual({ round, winner });
  }
}

test("a shared two-round match offers an extra deal at one win each and resets after the final", async ({
  browser,
  baseURL,
}) => {
  const contexts: BrowserContext[] = [];
  try {
    const host = await openPlayer(browser, baseURL, contexts);
    const guest = await openPlayer(browser, baseURL, contexts, true);
    const players = [host, guest];
    const link = await makeRoom(host.page, "Nova");
    await expect(host.page.getByLabel("Rounds per match")).toHaveValue("4");
    await join(guest.page, link, "Kai");
    await expect(host.page.locator(".lobby-players li")).toHaveCount(2);
    await host.page.getByLabel("Rounds per match").fill("2");
    await host.page.getByLabel("Rounds per match").blur();
    await expect(guest.page.locator(".guest-settings")).toContainText(
      "2 rounds",
    );
    await expect(guest.page.getByLabel("Rounds per match")).toHaveCount(0);
    await button(host.page, "Start game").click();
    await expect(host.page.locator(".score-pad")).toBeVisible();
    await winRound(players, 1, 0);
    await expect(button(guest.page, "Next round")).toHaveCount(0);
    await button(host.page, "Next round").click();
    await expect(host.page.locator(".score-pad .win-count b")).toHaveText([
      "1",
      "0",
    ]);
    await expect(guest.page.locator(".round-short")).toHaveText("Round 2/2");
    await button(guest.page, "Scoreboard").click();
    await expect(guest.page.locator(".score-sheet .win-count b")).toHaveText([
      "1",
      "0",
    ]);
    await expect(guest.page.locator(".score-sheet .win-mark")).toHaveCount(1);
    await button(guest.page, "Back to table").click();
    await winRound(players, 2, 1);
    await host.page.reload();
    await expect(host.page.locator(".match-result h2")).toHaveText(
      "Tied for first",
    );
    await expect(host.page.locator(".match-result .win-count b")).toHaveText([
      "1",
      "1",
    ]);
    await expect(button(guest.page, "Play one more round")).toHaveCount(0);
    await expect(button(host.page, "Finish as a draw")).toBeEnabled();
    await button(host.page, "Play one more round").click();
    await expect(host.page.locator(".round-long")).toHaveText("Extra round 1");
    await winRound(players, 3, 0);
    await expect(host.page.locator(".match-result h2")).toHaveText(
      "You won the match!",
    );
    await expect(guest.page.locator(".match-result h2")).toHaveText(
      "Nova wins the match!",
    );
    for (const p of players) {
      await expect(p.page.locator(".match-result .win-count b")).toHaveText([
        "2",
        "1",
      ]);
      await expect(p.page.locator(".match-result .win-mark")).toHaveCount(3);
      await expect(p.page.locator(".match-result")).not.toContainText(" pts");
    }
    await button(host.page, "New match").click();
    for (const p of players) {
      await expect(hand(p.page)).toHaveCount(6);
      await expect.poll(() => p.view().results).toEqual([]);
      expect(p.view().seats.map((s) => s.wins)).toEqual([0, 0]);
      expect(p.view().round).toBe(1);
      expect(p.view().roundLimit).toBe(2);
    }
    await Promise.all(players.map((p) => quit(p.page)));
    expect(players.flatMap((p) => p.errors)).toEqual([]);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});

test("host can reserve remaining seats for bots while friends join and see long match score pages", async ({
  browser,
  baseURL,
}) => {
  const contexts: BrowserContext[] = [];
  try {
    const host = await openPlayer(browser, baseURL, contexts);
    const guest = await openPlayer(browser, baseURL, contexts, true);
    const toggle = host.page.getByRole("switch", {
      name: "Fill empty seats with bots",
    });
    await host.page.goto("/");
    await button(host.page, "Play with friends").click();
    await host.page.getByLabel("Your name").fill("Moss");
    await host.page.getByLabel("Rounds per match").fill("10");
    await expect(toggle).not.toBeChecked();
    await toggle.check();
    await button(host.page, "Create room").click();
    await expect(host.page.getByTestId("room-code")).toBeVisible();
    await expect(toggle).toBeChecked();
    await expect(host.page.locator(".lobby-players li")).toHaveCount(1);
    await expect(button(host.page, "Start game")).toBeEnabled();
    await join(guest.page, host.page.url(), "Hazel");
    await expect(guest.page.locator(".guest-settings")).toContainText("4 bots");
    await expect(host.page.locator(".lobby-players li")).toHaveCount(2);
    await toggle.uncheck();
    await expect(guest.page.locator(".guest-settings")).not.toContainText(
      "bots",
    );
    await toggle.check();
    await expect(guest.page.locator(".guest-settings")).toContainText("4 bots");
    await button(host.page, "Start game").click();
    for (const p of [host, guest]) {
      await expect(hand(p.page)).toHaveCount(6);
      await expect(p.page.locator(".opponent")).toHaveCount(5);
      await expect
        .poll(() => p.view().seats.filter((s) => s.bot).length)
        .toBe(4);
    }
    await button(host.page, "Next rounds").click();
    await expect(host.page.locator(".score-pages")).toContainText("6–10 of 10");
    await button(host.page, "Previous rounds").click();
    await expect(host.page.locator(".score-pages")).toContainText("1–5 of 10");
    await button(guest.page, "Scoreboard").click();
    await expect(guest.page.locator(".score-sheet tbody tr")).toHaveCount(6);
    await button(guest.page, "Back to table").click();
    await Promise.all([quit(host.page), quit(guest.page)]);
    expect([...host.errors, ...guest.errors]).toEqual([]);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
