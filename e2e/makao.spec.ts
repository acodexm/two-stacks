import { expect, test, type Page } from "@playwright/test";
import { DEFAULT_MAKAO, FACES } from "../game/makao";
import type { Command } from "../game/protocol";
import { createRoom, tableView, updateRoom, type Room } from "../server/room";
import { commandSchema } from "../server/validation";
import {
  button,
  byCard,
  commit,
  hand,
  quit,
  waitToPlay,
  watch,
} from "./helpers";

test("the game selector, round input and per-deck options work at both limits", async ({
  page,
}) => {
  const watched = watch(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  await button(page, "Play solo").click();
  const field = page.getByRole("spinbutton", { name: "Rounds per match" });
  await expect(field).toHaveValue("4");
  await expect(page.getByRole("switch")).toHaveCount(0);
  await button(page, "Fewer rounds").click();
  await expect(field).toHaveValue("3");
  await field.fill("0");
  await field.press("Enter");
  await expect(field).toHaveValue("1");
  await expect(button(page, "Fewer rounds")).toBeDisabled();
  await field.fill("24");
  await field.blur();
  await expect(field).toHaveValue("20");
  await expect(button(page, "More rounds")).toBeDisabled();
  await button(page, "Close").click();
  await button(page, "Makao").click();
  await expect(page.getByRole("heading", { name: "Makao" })).toBeVisible();
  await page.reload();
  await expect(page).toHaveTitle("Makao");
  await expect(button(page, "Makao")).toHaveAttribute("aria-pressed", "true");
  await button(page, "How to play").click();
  await button(page, "Action cards").click();
  await expect(page.locator(".lesson")).toContainText("K♠");
  await page.getByRole("dialog").getByLabel("Language").selectOption("pl");
  await expect(page.locator(".lesson")).toContainText("Walet");
  await page.getByRole("dialog").getByLabel("Język").selectOption("en");
  await button(page, "Close").click();
  await button(page, "Play solo").click();
  const wild = page.getByRole("switch", { name: /jokers/ });
  const safe = page.getByRole("switch", { name: /Safe queen/ });
  await expect(page.getByRole("switch", { name: "Stop Makao" })).toHaveCount(0);
  await expect(wild).not.toBeChecked();
  await expect(safe).not.toBeChecked();
  await wild.check();
  await safe.check();
  for (let i = 0; i < 2; i++) await button(page, "More opponents").click();
  await expect(wild).toHaveAccessibleName("3 jokers");
  await button(page, "More opponents").click();
  await expect(wild).toHaveAccessibleName("6 jokers");
  await button(page, "More opponents").click();
  await expect(button(page, "More opponents")).toBeDisabled();
  await field.fill("12");
  await button(page, "Deal cards").click();
  await expect(hand(page)).toHaveCount(5);
  await expect(page.locator(".round-short")).toHaveText("Round 1/12");
  await expect(page.locator(".makao-pile")).toHaveCount(1);
  await expect(page.locator(".opponent")).toHaveCount(5);
  await expect(page.locator(".self")).not.toContainText("pts");
  const t = watched.view();
  expect(t.rules).toEqual({
    ...DEFAULT_MAKAO,
    jokers: true,
    queenBlocks: true,
  });
  const game = t.game!;
  if (game.kind !== "makao") throw new Error("Missing Makao view");
  expect(game.deckCount + game.depth + 30).toBe(110);
  await quit(page);
  await button(page, "Play solo").click();
  await expect(wild).not.toBeChecked();
  await expect(safe).not.toBeChecked();
  await button(page, "Close").click();
  await button(page, "Two Stacks").click();
  await button(page, "Play with friends").click();
  await expect(wild).toHaveCount(0);
  expect(watched.errors).toEqual([]);
});

test("the click that leaves the rounds field survives a slow lobby save", async ({
  page,
}) => {
  const host = watch(page);
  await page.goto("/?game=makao");
  await button(page, "Play with friends").click();
  await button(page, "Create room").click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  const commands: string[] = [];
  await page.route("**/api/table", async (route) => {
    const cmd = route.request().postDataJSON();
    if (cmd.type === "act") {
      commands.push(cmd.action.type);
      if (cmd.action.type === "setRounds")
        await new Promise((done) => setTimeout(done, 180));
    }
    await route.continue();
  });
  const rounds = page.getByRole("spinbutton");
  const safe = page.getByRole("switch", { name: /Safe queen/ });
  await rounds.fill("16");
  await safe.click();
  await expect(rounds).toBeEnabled();
  await expect(safe).toBeChecked();
  expect(host.view().roundLimit).toBe(16);
  expect(host.view().rules).toEqual({ ...DEFAULT_MAKAO, queenBlocks: true });

  await rounds.fill("8");
  await button(page, "Add computer player").click();
  await expect(page.locator(".lobby-players li")).toHaveCount(2);
  await expect(page.getByRole("switch", { name: "Stop Makao" })).toBeDisabled();
  expect(host.view().roundLimit).toBe(8);
  expect(commands).toEqual(["setRounds", "setMakao", "setRounds", "addBot"]);
  await page.reload();
  await expect(rounds).toHaveValue("8");
  await expect(safe).toBeChecked();
  await expect(page.locator(".lobby-players li")).toHaveCount(2);
  expect(host.errors).toEqual([]);
});

test("a Makao invite syncs changes, hands and host-only options across languages", async ({
  page,
  browser,
  baseURL,
}) => {
  const host = watch(page);
  const mobile = await browser.newContext({
    baseURL,
    locale: "pl-PL",
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const guest = watch(await mobile.newPage());
  try {
    await page.goto("/");
    await button(page, "Makao").click();
    await button(page, "Play with friends").click();
    await page.getByLabel("Your name").fill("Remi");
    await button(page, "Create room").click();
    await expect(page.getByTestId("room-code")).toBeVisible();
    expect(host.view().rules).toEqual(DEFAULT_MAKAO);
    const stop = page.getByRole("switch", { name: "Stop Makao" });
    await expect(stop).toBeDisabled();
    await expect(stop).not.toBeChecked();
    const link = page.url();
    expect(link).toMatch(/\?room=.{6}&game=makao$/);
    await guest.page.goto(link);
    await guest.page.getByLabel("Twój nick").fill("Miś");
    await button(guest.page, "Dołącz do pokoju").click();
    await expect(page.locator(".lobby-players li")).toHaveCount(2);
    await expect(guest.page.getByRole("switch")).toHaveCount(0);
    await expect(guest.page.locator(".guest-settings")).toContainText(
      "Zasady podstawowe",
    );
    await expect(stop).toBeEnabled();
    await expect(stop).not.toBeChecked();
    await stop.check();
    await expect(guest.page.locator(".guest-settings")).toContainText(
      "Stop Makao",
    );
    await page.getByRole("switch", { name: "3 jokers" }).check();
    await page.getByRole("switch", { name: /Safe queen/ }).check();
    await button(page, "More rounds").click();
    await expect(guest.page.locator(".guest-settings")).toContainText("5 rund");
    await expect(guest.page.locator(".guest-settings")).toContainText(
      "3 jokery",
    );
    await page.getByRole("switch", { name: /Fill empty seats/ }).check();
    await expect(stop).toBeChecked();
    await expect(guest.page.locator(".guest-settings")).toContainText(
      "6 jokerów",
    );
    await expect(guest.page.locator(".guest-settings")).toContainText(
      "Bezpieczna dama",
    );
    await page.getByRole("switch", { name: /Fill empty seats/ }).uncheck();
    await page.getByRole("spinbutton").fill("13");
    await button(page, "Start game").click();
    await expect(hand(page)).toHaveCount(5);
    await expect(hand(guest.page)).toHaveCount(5);
    expect(guest.view().roundLimit).toBe(13);
    const initial = guest.view().game!;
    expect(new Set([...host.view().game!.hand, ...initial.hand]).size).toBe(10);
    await guest.page.reload();
    await expect(hand(guest.page)).toHaveCount(5);
    expect(guest.view().game?.hand).toEqual(initial.hand);
    expect(guest.view().rules).toEqual(host.view().rules);
    const actor = initial.turn === 0 ? host : guest;
    const other = initial.turn === 0 ? guest : host;
    await actor.page.locator(".stock").click();
    await expect
      .poll(() => other.view().game?.players[initial.turn].count)
      .toBe(6);
    await expect(hand(other.page)).toHaveCount(5);
    await guest.page.getByRole("button", { name: "Jak grać" }).click();
    await expect(guest.page.locator(".log-rules")).toContainText("Stop Makao");
    await guest.page.locator(".guide").getByLabel("Język").selectOption("en");
    await button(guest.page, "Close").click();
    await quit(guest.page);
    await quit(page);
    expect([...host.errors, ...guest.errors]).toEqual([]);
  } finally {
    await mobile.close();
  }
});

// A fixed deal and a scripted second seat exercise the real validators and
// engine. Browser tests never rely on the luck of a shuffle for rare actions.
async function fixture(
  page: Page,
  hands: number[][],
  top: number,
  reply: number[],
  {
    stopMakao = false,
    draws = [],
  }: { stopMakao?: boolean; draws?: number[] } = {},
) {
  let room: Room;
  const key = "a".repeat(32);
  await page.route("**/api/table", async (route) => {
    const req = commandSchema.parse(route.request().postDataJSON());
    if (req.type === "create") {
      room = createRoom(req, "TEST22", 0);
      updateRoom(
        room,
        { type: "join", key, code: room.code, name: "Alex", avatar: 1 },
        0,
      );
    } else {
      updateRoom(room, req, 0);
      if (req.type === "act" && req.action.type === "deal") {
        const game = room.game!;
        if (game.kind !== "makao") throw new Error("Wrong game selected");
        game.turn = 0;
        game.players.forEach((p, i) => {
          p.hand = hands[i];
        });
        game.top = top;
        game.pile = [top];
        const used = [top, ...hands.flat(), ...draws];
        game.deck = [...FACES, 104, 105, 106].filter((c) => !used.includes(c));
        game.deck.push(...draws.toReversed());
      }
      if (room.game?.phase === "play" && room.game.turn === 1 && reply.length) {
        const card = reply.shift()!;
        const command: Command = {
          type: "act",
          code: room.code,
          key,
          revision: room.revision,
          action: { type: "makaoPlay", cards: [{ card }] },
        };
        updateRoom(room, command, 0);
      }
    }
    await route.fulfill({ json: tableView(room, 0, 0) });
  });
  await page.goto("/");
  await button(page, "Makao").click();
  await button(page, "Play with friends").click();
  await page.getByRole("switch", { name: /jokers/ }).check();
  await page.getByRole("switch", { name: /Safe queen/ }).check();
  await page.getByLabel("Rounds per match").fill("1");
  await button(page, "Create room").click();
  if (stopMakao) await page.getByRole("switch", { name: "Stop Makao" }).check();
  await button(page, "Start game").click();
  await waitToPlay(page);
  await expect(page.locator(".travelling")).toHaveCount(0);
}

test("a joker, an attack, safe queen, requests, calls and a win in one hand", async ({
  page,
}) => {
  const watched = watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await fixture(
    page,
    [
      [104, 11, 23, 7, 0],
      [15, 17, 20, 8, 42],
    ],
    19,
    [15, 17, 20, 8],
    { stopMakao: true },
  );
  await byCard(page, 104).click();
  await button(page, "Rank 2").click();
  await expect(button(page, "Clubs")).toBeDisabled();
  await button(page, "Hearts").click();
  await expect(commit(page)).toContainText("+2");
  await commit(page).click();
  await expect(page.locator(".stock")).toContainText("Draw 5");
  await byCard(page, 11).click();
  await expect(page.locator(".turn-info")).toContainText("Attack blocked");
  await commit(page).click();
  await expect(page.locator(".stock")).toContainText("Draw 1");
  await byCard(page, 23).dragTo(page.locator(".makao-pile"));
  await button(page, "8").click();
  await expect(hand(page)).toHaveCount(2);
  await expect(byCard(page, 0)).toBeDisabled();
  await byCard(page, 7).click();
  await button(page, "Makao!").click();
  await byCard(page, 7).dragTo(page.locator(".makao-pile"));
  await expect(button(page, "Stop Makao!")).toBeVisible();
  await button(page, "Stop Makao!").click();
  await byCard(page, 0).dragTo(page.locator(".makao-pile"));
  await button(page, "Diamonds").click();
  await expect(page.locator(".match-result h2")).toHaveText(
    "You won the match!",
  );
  await page.locator(".result-links").getByText("Turn history").click();
  const history = page.locator(".game-log");
  await expect(history).toContainText("Attack blocked!");
  await expect(history).toContainText("Stop Makao!");
  await expect(history).toContainText("drew 5 cards.");
  await expect(history).not.toContainText("closest to zero");
  expect(watched.view().game?.players[1].count).toBe(6);
  expect(watched.errors).toEqual([]);
});

test("a queen and a different card only offer Makao after selecting one", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [11, 4],
      [6, 9],
    ],
    19,
    [],
    { stopMakao: true },
  );
  const call = button(page, "Makao!");
  await expect(call).toHaveCount(0);
  await expect(page.locator(".turn-info")).not.toContainText("Call Makao");
  await byCard(page, 11).click();
  await expect(call).toBeVisible();
  await expect(byCard(page, 4)).toBeDisabled();
  await byCard(page, 11).click();
  await expect(call).toHaveCount(0);
});

test("an attacking king disables ordinary kings and their joker declarations", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [25, 38, 51, 104],
      [6, 9],
    ],
    19,
    [],
  );
  await byCard(page, 25).click();
  await expect(byCard(page, 38)).toBeDisabled();
  await expect(byCard(page, 51)).toBeDisabled();
  await byCard(page, 104).click();
  await expect(button(page, "Clubs")).toBeDisabled();
  await expect(button(page, "Diamonds")).toBeDisabled();
  await button(page, "Spades").click();
  await expect(commit(page)).toContainText("+10");
});

test("a drawn defense unlocks matching cards only while selected", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [18, 1, 7],
      [15, 9, 10],
    ],
    19,
    [15],
    { draws: [14] },
  );
  await byCard(page, 18).dragTo(page.locator(".makao-pile"));
  await page.locator(".stock").click();
  await expect(byCard(page, 1)).toBeDisabled();
  await byCard(page, 14).click();
  await byCard(page, 1).click();
  await expect(button(page, "Makao!")).toBeVisible();
  await byCard(page, 14).click();
  await expect(byCard(page, 1)).toBeDisabled();
  await expect(button(page, "Makao!")).toHaveCount(0);
  await byCard(page, 14).click();
  await byCard(page, 1).click();
  await commit(page).click();
  await expect(page.locator(".makao-pile")).toHaveAccessibleName(
    "+7, 2 of spades",
  );
});

test("a drawn 2♥ can defend a 3♥ after a refresh and passes five on with a drop", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [18, 4, 7],
      [15, 9, 10],
    ],
    19,
    [15],
    { draws: [14] },
  );
  const pile = page.locator(".makao-pile");
  await byCard(page, 18).dragTo(pile);
  await expect(commit(page)).toHaveText("Draw 3");
  await commit(page).click();
  await expect(commit(page)).toHaveText("Draw 2 more");
  await page.reload();
  await waitToPlay(page);
  await expect(page.locator(".turn-info")).toContainText("new card to defend");
  await expect(page.locator(".stock")).toBeDisabled();
  await expect(page.locator(".hand-card:enabled")).toHaveCount(1);
  await expect(byCard(page, 14)).toContainText("New");
  await byCard(page, 14).dragTo(pile);
  await expect(pile).toContainText("+5");
  await expect(hand(page)).toHaveCount(2);
  expect(watched.view().game?.turn).toBe(1);
  expect(watched.errors).toEqual([]);
});

test("K♠ and a first-drawn joker can both send a K♥ attack backwards for ten", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [18, 12, 4, 9],
      [25, 7, 10],
    ],
    19,
    [25],
    { draws: [104] },
  );
  const pile = page.locator(".makao-pile");
  await byCard(page, 18).dragTo(pile);
  await expect(pile).toHaveAccessibleName("+5, King of hearts");
  await byCard(page, 12).click();
  await expect(commit(page)).toContainText("+10");
  await byCard(page, 12).click();
  await page.locator(".stock").click();
  await expect(byCard(page, 12)).toBeDisabled();
  await byCard(page, 104).dragTo(pile);
  await button(page, "Rank K").click();
  await expect(button(page, "Hearts")).toBeDisabled();
  await button(page, "Spades").click();
  await expect(pile).toHaveAccessibleName("+10, Joker as King of spades");
  await expect(hand(page)).toHaveCount(3);
  expect(watched.view().game?.turn).toBe(1);
  expect(watched.errors).toEqual([]);
});

test("a first-card joker can block a stacked attack as the safe queen", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [14, 6, 8],
      [15, 9, 4],
    ],
    19,
    [15],
  );
  const pile = page.locator(".makao-pile");
  await byCard(page, 14).dragTo(pile);
  await expect(page.locator(".stock")).toContainText("Draw 5");
  await page.locator(".stock").click();
  await expect(commit(page)).toHaveText("Draw 4 more");
  await byCard(page, 106).dragTo(pile);
  await expect(button(page, "Rank 9")).toBeDisabled();
  await button(page, "Rank Q").click();
  await expect(button(page, "Hearts")).toBeDisabled();
  await button(page, "Spades").click();
  await expect(pile).toHaveAccessibleName(/Joker as Queen of spades/);
  await expect(page.locator(".my-row .callout")).toHaveText("Attack blocked!");
  await expect(hand(page)).toHaveCount(2);
  expect(watched.errors).toEqual([]);
});

test("a player can decline a first-card defense and draw just the remaining cards", async ({
  page,
}) => {
  const watched = watch(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [14, 6],
      [15, 9],
    ],
    19,
    [15],
    { stopMakao: true, draws: [25] },
  );
  await byCard(page, 14).dragTo(page.locator(".makao-pile"));
  await commit(page).click();
  await expect(commit(page)).toHaveText("Draw 5");
  await page.locator(".stock").click();
  await expect(commit(page)).toHaveText("Draw 4 more");
  await expect(button(page, "Makao!")).toHaveCount(0);
  for (const label of ["Stop Makao!", "Draw 4 more"]) {
    await expect(button(page, label)).toBeInViewport({ ratio: 1 });
  }
  await byCard(page, 25).click();
  await expect(page.locator(".turn-info")).toContainText("+10");
  await byCard(page, 25).click();
  await expect(commit(page)).toHaveText("Draw 4 more");
  await button(page, "How to play").click();
  await page.locator(".guide").getByLabel("Language").selectOption("pl");
  await button(page, "Zamknij").click();
  for (const label of ["Stop Makao!", "Dobierz jeszcze 4"]) {
    await expect(button(page, label)).toBeInViewport({ ratio: 1 });
  }
  await commit(page).click();
  await expect(hand(page)).toHaveCount(6);
  await expect(page.locator(".board.my-turn")).toHaveCount(0);
  await expect(page.locator(".stock")).toContainText("Dobierz 1");
  expect(watched.errors).toEqual([]);
});

test("tap to undo, drag a four to play immediately and accept two stacked skips", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [4, 17, 30, 3, 7],
      [16, 9, 10, 12, 8],
    ],
    6,
    [16],
  );
  await byCard(page, 3).click();
  await expect(commit(page)).toBeEnabled();
  await button(page, "Undo selection").click();
  await byCard(page, 3).dragTo(page.locator(".makao-pile"));
  await expect(commit(page)).toHaveText("Skip 2 turns");
  await expect(page.locator(".stock")).toBeDisabled();
  await commit(page).click();
  await expect(page.locator(".board.my-turn")).toHaveCount(0);
  expect(watched.view().game?.players[0]).toEqual({ count: 4, skip: 1 });
  expect(watched.errors).toEqual([]);
});

test("a slow drop stays on the pile, recovers from rejection and retries once", async ({
  page,
}) => {
  const watched = watch(page);
  await fixture(
    page,
    [
      [4, 17, 7],
      [16, 9],
    ],
    6,
    [],
  );
  const response = Promise.withResolvers<void>();
  let plays = 0;
  await page.route("**/api/table", async (route) => {
    if (
      route.request().postDataJSON().action?.type === "makaoPlay" &&
      ++plays === 1
    ) {
      await response.promise;
      return route.fulfill({
        status: 409,
        json: {
          kind: "conflict",
          error: "The table is busy. Please try again.",
        },
      });
    }
    return route.fallback();
  });
  const card = byCard(page, 4);
  const pile = page.locator(".makao-pile");
  await card.dragTo(pile);
  try {
    await expect(card).toBeDisabled();
    await expect(card).toHaveClass(/dragging/);
    await expect(commit(page)).toBeDisabled();
    await expect.poll(() => plays).toBe(1);
  } finally {
    response.resolve();
  }
  await expect(page.getByRole("alert")).toContainText("Please try again");
  await expect(card).not.toHaveClass(/dragging/);
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await expect(commit(page)).toBeEnabled();
  await card.dragTo(pile);
  await expect(hand(page)).toHaveCount(2);
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(plays).toBe(2);
  expect(watched.errors).toEqual([]);
});

test("three fives require a legal lead and can go out in a single drop", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [4, 17, 30],
      [16, 9, 10, 12, 8],
    ],
    6,
    [],
  );
  await expect(byCard(page, 17)).toBeDisabled();
  await byCard(page, 4).click();
  await expect(page.locator(".hand .add-card")).toHaveCount(2);
  await byCard(page, 17).click();
  await expect(commit(page)).toBeEnabled();
  await expect(commit(page)).toHaveText("Play cards");
  await byCard(page, 30).click();
  await expect(commit(page)).toBeEnabled();
  await expect(page.locator(".turn-info")).toContainText("Makao and out!");
  await byCard(page, 17).dragTo(page.locator(".makao-pile"));
  await expect(page.locator(".match-result")).toBeVisible();
  expect(watched.errors).toEqual([]);
});

test("tapping three twos previews +6, updates the order on removal and commits one attack", async ({
  page,
}) => {
  const watched = watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [14, 1, 27, 7, 9],
      [6, 4, 5],
    ],
    19,
    [],
  );
  await expect(byCard(page, 1)).toBeDisabled();
  await byCard(page, 14).click();
  await expect(page.locator(".turn-info")).toContainText("marked +");
  await expect(commit(page)).toContainText("+2");
  await byCard(page, 1).locator(".add-card").click();
  await expect(commit(page)).toContainText("+4");
  await byCard(page, 27).click();
  await expect(commit(page)).toContainText("+6");
  await byCard(page, 1).click();
  await expect(commit(page)).toContainText("+4");
  await expect(byCard(page, 27).locator(".pick-order")).toHaveText("2");
  await byCard(page, 1).click();
  await expect(byCard(page, 1).locator(".pick-order")).toHaveText("3");
  await expect(commit(page)).toContainText("+6");
  await commit(page).click();
  await expect(hand(page)).toHaveCount(2);
  await expect(page.locator(".makao-pile")).toHaveAccessibleName(
    "+6, 2 of spades",
  );
  const g = watched.view().game!;
  expect(g.events).toMatchObject([
    {
      kind: "makaoPlay",
      cards: [{ card: 14 }, { card: 27 }, { card: 1 }],
      effect: { kind: "attack", count: 6, source: 1 },
    },
  ]);
  expect(watched.errors).toEqual([]);
});

test("dropping a second matching card leaves time to call Makao on the pair", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [17, 4, 8],
      [6, 9, 10],
    ],
    19,
    [],
    { stopMakao: true },
  );
  await byCard(page, 17).click();
  await expect(button(page, "Makao!")).toHaveCount(0);
  await byCard(page, 4).dragTo(page.locator(".makao-pile"));
  await button(page, "Makao!").click();
  await commit(page).click();
  await expect(hand(page)).toHaveCount(1);
  await expect(page.locator(".my-row .callout")).toHaveText("Makao!");
  expect(watched.view().game?.events).toMatchObject([
    {
      kind: "makaoPlay",
      cards: [{ card: 17 }, { card: 4 }],
      call: true,
    },
  ]);
  expect(watched.errors).toEqual([]);
});

test("a fifth card can join a stack as a joker of the selected rank", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [1, 14, 27, 40, 104, 8, 7],
      [5, 6],
    ],
    19,
    [],
  );
  for (const card of [14, 1, 27, 40]) await byCard(page, card).click();
  await expect(commit(page)).toContainText("+8");
  await byCard(page, 104).click();
  await expect(button(page, "Rank 3")).toBeDisabled();
  await expect(button(page, "Rank 2")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Diamonds").click();
  await expect(commit(page)).toContainText("+10");
  await byCard(page, 1).dragTo(page.locator(".makao-pile"));
  await expect(hand(page)).toHaveCount(2);
  await expect(page.locator(".makao-pile")).toHaveAccessibleName(
    "+10, Joker as 2 of diamonds",
  );
  expect(watched.errors).toEqual([]);
});

test("a missed call is harmless by default and dropping a third card plays the whole set", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [4, 17, 30, 6, 9],
      [19, 8],
    ],
    32,
    [19],
  );
  const target = page.locator(".makao-pile");
  await byCard(page, 6).dragTo(page.locator(".stock"));
  await expect(hand(page)).toHaveCount(5);
  await expect(byCard(page, 6)).toHaveAttribute("aria-pressed", "false");
  await byCard(page, 6).dragTo(target);
  await expect(hand(page)).toHaveCount(4);
  await expect(button(page, "Stop Makao!")).toHaveCount(0);
  await expect(page.locator(".turn-info")).not.toContainText("missed Makao");
  await byCard(page, 17).click();
  await byCard(page, 4).click();
  await expect(commit(page)).toBeEnabled();
  await expect(page.locator(".turn-info")).toContainText("2 cards selected");
  await expect(button(page, "Makao!")).toHaveCount(0);
  await byCard(page, 30).click();
  await button(page, "Makao!").click();
  await byCard(page, 30).dragTo(target);
  await expect(hand(page)).toHaveCount(1);
  await expect(page.locator(".my-row .callout")).toHaveText("Makao!");
  const g = watched.view().game;
  expect(g?.kind === "makao" && g.top).toBe(30);
  expect(g?.players[1].count).toBe(1);
  expect(watched.errors).toEqual([]);
});

test("a dropped joker waits for all choices and cancelling cannot auto-play a later tap", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [104, 7, 8],
      [19, 2],
    ],
    6,
    [],
  );
  const joker = byCard(page, 104);
  const target = page.locator(".makao-pile");
  const actions: Command[] = [];
  page.on("request", (request) => {
    if (!request.url().endsWith("/api/table")) return;
    const body = request.postDataJSON();
    if (body.type === "act") actions.push(body);
  });
  await joker.dragTo(target);
  await button(page, "Rank A").click();
  await button(page, "Spades").click();
  await expect(page.getByRole("dialog")).toContainText("Choose a suit");
  await button(page, "Close").click();
  await byCard(page, 7).click();
  await expect(commit(page)).toBeEnabled();
  await button(page, "Undo selection").click();
  await joker.dragTo(target);
  await button(page, "Rank J").click();
  await button(page, "Spades").click();
  await expect(page.getByRole("dialog")).toContainText("Request a rank");
  expect(actions).toHaveLength(0);
  await button(page, "9").click();
  await expect(hand(page)).toHaveCount(2);
  await expect(target).toContainText("Rank 9");
  expect(actions).toHaveLength(1);
  expect(actions[0]).toMatchObject({
    action: { type: "makaoPlay", demand: 9, cards: [{ card: 104, as: 10 }] },
  });
  expect(watched.errors).toEqual([]);
});

test("a long mobile hand reveals the drawn joker and allows dragging out of the strip", async ({
  page,
}) => {
  const watched = watch(page);
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [4, 17, 30, 2, 1, 21, 22, 23, 24, 25, 16, 15, 5, 39],
      [7, 9, 10, 12, 8],
    ],
    6,
    [],
  );
  const strip = page.locator(".long-hand");
  expect(await strip.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
    true,
  );
  await page.locator(".stock").click();
  const drawn = byCard(page, 106);
  await expect(drawn).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator(".hand-card:enabled")).toHaveCount(1);
  await expect(commit(page)).toHaveText("Pass");
  await drawn.dragTo(page.locator(".makao-pile"));
  await button(page, "Rank Q").click();
  await button(page, "Clubs").click();
  await expect(page.locator(".makao-pile")).toHaveAccessibleName(
    /Joker as Queen of clubs/,
  );
  await expect(page.locator(".travelling")).toHaveCount(0);
  expect(watched.errors).toEqual([]);
});

test("a declared joker flips into its chosen face and Makao is announced", async ({
  page,
}) => {
  const watched = watch(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await fixture(
    page,
    [
      [104, 7],
      [15, 17, 20, 8, 42],
    ],
    19,
    [],
  );
  await byCard(page, 104).click();
  await button(page, "Rank 2").click();
  await button(page, "Hearts").click();
  await button(page, "Makao!").click();
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector(".travelling .card-face:nth-child(2)")) {
        document.documentElement.dataset.jokerFlip = "yes";
        observer.disconnect();
      }
    });
    observer.observe(document.body, { subtree: true, childList: true });
  });
  await commit(page).click();
  await expect(page.locator(".my-row .callout")).toHaveText("Makao!");
  await expect(page.locator("html")).toHaveAttribute("data-joker-flip", "yes");
  await expect(page.locator(".travelling")).toHaveCount(0);
  await expect(page.locator(".makao-pile")).toHaveAccessibleName(
    /Joker as 2 of hearts/,
  );
  expect(watched.errors).toEqual([]);
});

test("the effect preview stays visible alongside both Makao calls on a narrow phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fixture(
    page,
    [
      [6, 14, 8],
      [19, 4],
    ],
    32,
    [19],
    { stopMakao: true },
  );
  await byCard(page, 6).click();
  await commit(page).click();
  await button(page, "Stop Makao!").waitFor();
  await byCard(page, 14).click();
  await expect(
    page.locator(".turn-info").getByText("+2", { exact: true }),
  ).toBeInViewport();
  for (const label of ["Makao!", "Stop Makao!"]) {
    await expect(button(page, label)).toBeInViewport({ ratio: 1 });
    await button(page, label).click();
  }
  await expect(commit(page)).toBeInViewport({ ratio: 1 });
  await expect(commit(page)).toBeEnabled();
  await expect(page.locator(".turn-info")).toContainText("+2");
  await commit(page).click();
  await expect(page.locator(".stock")).toContainText("Draw 2");
});
