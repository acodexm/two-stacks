import { expect, test } from "@playwright/test";
import {
  byCard,
  button,
  commit,
  hand,
  pile,
  playTurn,
  quit,
  waitToPlay,
  watch,
} from "./helpers";

test("the guide calculates both directions, settings persist and dialogs close with Escape", async ({
  page,
}) => {
  const log = watch(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Two Stacks" })).toBeVisible();
  await button(page, "Mute sound").click();
  await page.reload();
  await expect(button(page, "Turn sound on")).toBeVisible();
  await button(page, "How to play").click();
  await button(page, "Scoring").click();
  const top = page.getByLabel("Stack rank"),
    play = page.getByLabel("Play rank");
  await top.selectOption("11");
  await play.selectOption("1");
  await expect(page.locator(".example-score")).toContainText("−2");
  await top.selectOption("4");
  await play.selectOption("2");
  await expect(page.locator(".example-score")).toContainText("−1");
  await top.selectOption("12");
  await play.selectOption("0");
  await expect(page.locator(".example-score")).toContainText("0");
  await button(page, "Winning").click();
  await expect(page.locator("dialog")).toContainText("Tied for the lead");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(log.errors).toEqual([]);
});

test("animated solo game handles drag, undo, once-only draw, refresh, swap, end and another deal", async ({
  page,
}) => {
  const log = watch(page);
  await page.goto("/");
  await button(page, "Play solo").click();
  await expect(page.getByLabel("Rounds per match")).toHaveValue("4");
  await button(page, "Choose a portrait").click();
  await button(page, "Fox").click();
  await page.getByLabel("Your name").fill("Maria");
  await button(page, "Clever").click();
  await button(page, "Deal cards").click();
  await expect(hand(page)).toHaveCount(6);
  await waitToPlay(page);
  await expect(page.locator(".travelling")).toHaveCount(0);
  await hand(page).first().dragTo(pile(page, 1));
  await expect(page.locator(".proposed-card")).toHaveCount(1);
  await expect(commit(page)).toBeDisabled();
  await button(page, "Switch stack").click();
  await expect(pile(page, 0)).toHaveClass(/staged/);
  await button(page, "Undo selection").click();
  await expect(hand(page)).toHaveCount(6);
  await page.locator(".stock").click();
  await expect(hand(page)).toHaveCount(8);
  await expect(page.locator(".stock")).toBeDisabled();
  await expect(page.locator(".fresh")).toHaveCount(2);
  const drawn = await hand(page).evaluateAll((cards) =>
    cards.map((el) => el.getAttribute("data-card")),
  );
  await page.reload();
  await expect(hand(page)).toHaveCount(8);
  expect(
    await hand(page).evaluateAll((cards) =>
      cards.map((el) => el.getAttribute("data-card")),
    ),
  ).toEqual(drawn);
  await expect(page.locator(".stock")).toBeDisabled();
  await pile(page, 0).click();
  await byCard(page, Number(drawn[6])).click();
  await byCard(page, Number(drawn[7])).click();
  await pile(page, 1).click();
  await expect(commit(page)).toBeEnabled();
  await button(page, "Swap cards").click();
  await expect(pile(page, 0).locator(".proposed-card")).toHaveAttribute(
    "data-movable",
    drawn[7]!,
  );
  await commit(page).click();
  await expect(page.locator(".proposed-card")).toHaveCount(0);
  await button(page, "Turn history").click();
  await expect(page.locator(".game-log")).toContainText("Maria drew two cards");
  await button(page, "Back to table").click();
  let moves = 0;
  while (true) {
    await expect(page.locator(".board.my-turn,.result")).toHaveCount(1, {
      timeout: 30000,
    });
    if (await page.locator(".result").isVisible()) break;
    await expect(page.locator(".travelling")).toHaveCount(0);
    const game = log.view().game!;
    await playTurn(page, game.hand, game.phase === "tiebreak");
    expect(++moves).toBeLessThan(20);
  }
  await expect(page.locator(".standings li")).toHaveCount(2);
  await button(page, "Next round").click();
  await expect(page.locator(".round-long")).toHaveText("Round 2 of 4");
  await expect(page.locator(".score-pad .win-mark")).toHaveCount(1);
  await expect(hand(page)).toHaveCount(6);
  await quit(page);
  expect(log.errors).toEqual([]);
});

test("a narrow touch screen can tap every card in an eight-card hand without canvas rendering", async ({
  browser,
  baseURL,
  browserName,
}) => {
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    isMobile: browserName !== "firefox",
    reducedMotion: "reduce",
  });
  try {
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      const previous = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        name: string,
        ...args: unknown[]
      ) {
        if (name === "webgl2" || name === "2d") return null;
        return Reflect.apply(previous, this, [name, ...args]);
      };
    });
    const log = watch(page);
    await page.goto("/");
    await expect(page.locator(".fan-fallback canvas")).toHaveCount(3);
    await button(page, "Play solo").tap();
    await button(page, "Deal cards").tap();
    await waitToPlay(page);
    await page.locator(".stock").tap();
    await expect(hand(page)).toHaveCount(8);
    await expect(page.locator(".travelling")).toHaveCount(0);
    for (let i = 0; i < 8; i++) {
      const card = hand(page).nth(i);
      const fallback = card.locator(".printed-card svg");
      await expect(fallback).toBeVisible();
      await expect(fallback.locator("text").nth(1)).toHaveText(/[♠♥♣♦]/);
      await card.tap();
      await expect(card).toHaveAttribute("aria-pressed", "true");
      await card.tap();
      await expect(card).toHaveAttribute("aria-pressed", "false");
    }
    await hand(page).nth(5).tap();
    await pile(page, 0).tap();
    await hand(page).nth(1).tap();
    await pile(page, 1).tap();
    await expect(commit(page)).toBeEnabled();
    await commit(page).tap();
    await expect(hand(page)).toHaveCount(6);
    await quit(page);
    expect(log.errors).toEqual([]);
  } finally {
    await ctx.close();
  }
});
