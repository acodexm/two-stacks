import { expect, type Page } from "@playwright/test";
import type { GameView } from "../game/rules";
import type { TableView } from "../game/protocol";
import type { Card } from "../game/cards";

export const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
export const hand = (page: Page) => page.locator("[data-card]");
export const byCard = (page: Page, id: Card) =>
  page.locator('[data-card="' + id + '"]');
export const pile = (page: Page, stack: number) =>
  page.locator('[data-stack="' + stack + '"]');
export const commit = (page: Page) => page.locator(".commit");

export function watch(page: Page) {
  let latest: TableView | undefined;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", async (response) => {
    if (response.url().endsWith("/api/table") && response.ok()) {
      try {
        const view = (await response.json()) as TableView | null;
        if (
          !view ||
          (latest?.code === view.code && latest.revision > view.revision)
        )
          return;
        if (JSON.stringify(view).includes('"key":'))
          errors.push("Leaked a seat key");
        if (view.game) {
          if (
            "deck" in view.game ||
            "piles" in view.game ||
            "pile" in view.game ||
            view.game.players.some((p) => "hand" in p)
          )
            errors.push("Leaked hidden cards");
        }
        latest = view;
      } catch {
        /* Navigating during a poll can invalidate its body. */
      }
    }
  });
  return { page, errors, view: () => latest! };
}

export async function makeRoom(page: Page, name: string) {
  await page.goto("/");
  await button(page, "Play with friends").click();
  await page.getByLabel("Your name").fill(name);
  await button(page, "Create room").click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  return page.url();
}

export async function join(page: Page, link: string, name: string) {
  await page.goto(link);
  await page.getByLabel("Your name").fill(name);
  await button(page, "Join room").click();
  await expect(page.locator(".lobby-players")).toContainText(name);
}

export async function waitToPlay(page: Page) {
  await expect(page.locator(".board.my-turn")).toBeVisible({ timeout: 26000 });
}

export function stacksGame(table: TableView): GameView {
  if (table.game?.kind !== "stacks")
    throw new Error("Expected a Two Stacks deal");
  return table.game;
}

export async function playTurn(page: Page, cards: Card[], tie = false) {
  await waitToPlay(page);
  await byCard(page, cards[0]).click();
  if (tie) await pile(page, 1).click();
  else await byCard(page, cards[1]).click();
  await expect(commit(page)).toBeEnabled();
  return playResponse(page, () => commit(page).click());
}

export async function dragTurn(page: Page, cards: Card[], tie = false) {
  await waitToPlay(page);
  if (!tie) {
    await byCard(page, cards[0]).dragTo(pile(page, 0));
    await expect(pile(page, 0)).toHaveClass(/staged/);
    await expect(commit(page)).toBeDisabled();
  }
  return playResponse(page, () =>
    byCard(page, cards[tie ? 0 : 1]).dragTo(pile(page, 1)),
  );
}

async function playResponse(page: Page, submit: () => Promise<void>) {
  const response = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/table") &&
      r.request().postDataJSON()?.action?.type === "play",
  );
  await submit();
  const result = await response;
  expect(result.ok()).toBe(true);
  const table = (await result.json()) as TableView;
  return { ...table, game: stacksGame(table) };
}

export async function quit(page: Page) {
  const end = page.locator(".result");
  let label = "Leave game";
  if (await end.isVisible()) {
    const menu = button(page, "Main menu");
    if (await menu.isVisible()) {
      await menu.click();
      await expect(button(page, "Play solo")).toBeVisible();
      return;
    }
    await end.getByText("Leave room").click();
  } else if (await page.locator(".lobby").isVisible()) {
    label = "Leave room";
    await page.locator(".leave-lobby").click();
  } else await button(page, "Leave game").click();
  await page
    .locator(".leave-dialog")
    .getByRole("button", { name: label, exact: true })
    .click();
  await expect(button(page, "Play solo")).toBeVisible();
}
