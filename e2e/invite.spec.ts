import { test, expect, type Page } from "@playwright/test";
import { button, hand, makeRoom, quit, watch, playTurn } from "./helpers";

async function installShareProbe(page: Page) {
  // Capture the Web Share payload without invoking the device's real contacts.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.clipboard = value;
        },
      },
    });
    Object.defineProperty(navigator, "canShare", {
      value: () => document.body.dataset.scenario !== "unsupported",
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data: ShareData) => {
        if (document.body.dataset.scenario === "cancel")
          throw new DOMException("cancelled", "AbortError");
        if (document.body.dataset.scenario === "blocked")
          throw new DOMException("blocked", "NotAllowedError");
        document.body.dataset.shared = JSON.stringify(data);
      },
    });
  });
}

test("a Polish host shares a clean URL and an English guest joins directly, plays and sees the same winner", async ({
  browser,
  baseURL,
}) => {
  const host = await browser.newContext({
    baseURL,
    locale: "pl-PL",
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const guest = await browser.newContext({
    baseURL,
    locale: "en-US",
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 },
  });
  const a = watch(await host.newPage()),
    b = watch(await guest.newPage());
  const h = a.page,
    g = b.page;
  try {
    await installShareProbe(h);
    await h.goto("/");
    await expect(h.locator("html")).toHaveAttribute("lang", "pl");
    await button(h, "Graj ze znajomymi").click();
    await h.getByLabel("Twój nick").fill("Łucja");
    await h.getByLabel("Liczba rund").selectOption("1");
    await button(h, "Utwórz pokój").click();
    const code = await h.getByTestId("room-code").innerText();
    await button(h, "Udostępnij").click();
    const payload = JSON.parse(
      (await h.locator("body").getAttribute("data-shared"))!,
    );
    expect(payload).toEqual({
      title: "Two Stacks",
      text: "Dołącz do mojego stołu w Two Stacks!",
      url: new URL("/?room=" + code, baseURL).href,
    });
    await expect(h.locator("body")).not.toHaveAttribute("data-clipboard", /.+/);
    await button(h, "Kopiuj link").click();
    await expect(h.locator("body")).toHaveAttribute(
      "data-clipboard",
      payload.url,
    );

    await g.goto(payload.url);
    const dialog = g.getByRole("dialog");
    await expect(dialog).toContainText(code);
    await expect(dialog.getByLabel("Room code")).toHaveCount(0);
    await expect(dialog.getByLabel("Language")).toHaveValue("en");
    await dialog.getByLabel("Your name").fill("Łucja");
    await dialog.getByLabel("Language").selectOption("pl");
    await expect(dialog.getByLabel("Twój nick")).toHaveValue("Łucja");
    await button(g, "Dołącz do pokoju").click();
    await expect(g.getByRole("alert")).toContainText(
      "Ten nick jest już zajęty.",
    );
    await dialog.getByLabel("Język").selectOption("en");
    await expect(g.getByRole("alert")).toContainText("That name is taken");
    await dialog.getByLabel("Your name").fill("Ben");
    await button(g, "Join room").click();
    await expect(h.locator(".lobby-players")).toContainText("Ben");
    await expect(g.locator(".lobby-players")).toContainText("Łucja");
    await button(h, "Rozpocznij grę").click();
    await expect(hand(h)).toHaveCount(6);
    await expect(hand(g)).toHaveCount(6);
    await expect(h.locator(".round-short")).toHaveText("Runda 1/1");
    await expect(g.locator(".round-long")).toHaveText("Round 1 of 1");
    await expect(hand(h).first()).toHaveAttribute(
      "aria-label",
      /(pik|kier|trefl|karo)$/,
    );
    await button(h, "Tabela wyników").click();
    await expect(h.locator(".score-sheet")).toContainText("Wygrane");
    await button(h, "Wróć do stołu").click();

    // Changing languages during a turn must keep the cards and any draft.
    await expect.poll(() => a.view()?.game?.phase).toBe("play");
    const start = a.view().game!;
    const actor = start.turn === 0 ? h : g;
    const wasPL = actor === h;
    await hand(actor).first().click();
    const picked = hand(actor).first();
    await button(actor, wasPL ? "Jak grać" : "How to play").click();
    await actor
      .locator(".guide select[aria-label]")
      .last()
      .selectOption(wasPL ? "en" : "pl");
    await button(actor, wasPL ? "Close" : "Zamknij").click();
    await expect(picked).toHaveAttribute("aria-pressed", "true");
    await button(actor, wasPL ? "Undo selection" : "Cofnij wybór").click();
    await button(actor, wasPL ? "How to play" : "Jak grać").click();
    await actor
      .locator(".guide .language-choice select")
      .selectOption(wasPL ? "pl" : "en");
    await button(actor, wasPL ? "Zamknij" : "Close").click();
    expect(a.view().game!.hand).toEqual(start.hand);
    let game = start;
    for (let i = 0; game.phase !== "finished"; i++) {
      expect(i).toBeLessThan(80);
      const current = game.turn === 0 ? a : b;
      await expect
        .poll(() => current.view().game?.sequence)
        .toBe(game.sequence);
      game = (
        await playTurn(
          current.page,
          current.view().game!.hand,
          game.phase === "tiebreak",
        )
      ).game!;
    }
    await expect(h.locator(".match-result h2")).toContainText(/wygrywa.*mecz/i);
    await expect(g.locator(".match-result h2")).toContainText(
      /(wins|won) the match/i,
    );
    await expect(h.locator(".match-result .win-mark")).toHaveCount(1);
    expect(a.view().results).toEqual(b.view().results);
    await h.locator(".result-links").getByText("Historia ruchów").click();
    await expect(h.locator(".game-log")).toContainText("wygrywa rundę");
    await button(h, "Wróć do stołu").click();
    await button(h, "Wróć do pokoju").click();
    await expect(g.locator(".lobby")).toBeVisible();
    await quit(g);
    await h.locator(".leave-lobby").click();
    await h
      .locator(".leave-dialog")
      .getByText("Opuść pokój", { exact: true })
      .click();
    await expect(button(h, "Graj solo")).toBeVisible();
    expect([...a.errors, ...b.errors]).toEqual([]);
  } finally {
    await Promise.all([host.close(), guest.close()]);
  }
});

test("share cancellation keeps the clipboard intact and unavailable sharing falls back to copying the URL", async ({
  page,
}) => {
  await installShareProbe(page);
  const link = await makeRoom(page, "Parker");
  await page.locator("body").evaluate((b) => {
    b.dataset.scenario = "cancel";
    b.dataset.clipboard = "previous";
  });
  await button(page, "Share").click();
  await expect(button(page, "Share")).toBeEnabled();
  await expect(page.locator("body")).toHaveAttribute(
    "data-clipboard",
    "previous",
  );
  for (const scenario of ["unsupported", "blocked", "missing"]) {
    await page.locator("body").evaluate((b, mode) => {
      b.dataset.scenario = mode;
      b.dataset.clipboard = "previous";
      if (mode === "missing")
        Object.defineProperty(navigator, "share", { value: undefined });
    }, scenario);
    await button(page, "Share").click();
    await expect(page.locator("body")).toHaveAttribute("data-clipboard", link);
    await expect(page.locator(".invite")).toContainText("Link copied");
  }
  await expect(page.locator("body")).not.toHaveAttribute("data-shared", /.+/);
  await quit(page);
});

test("Polish can be chosen, persists across reloads, and manual invite sharing works on a small screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    document.execCommand = () => false;
  });
  await page.goto("/");
  await page.getByLabel("Language").selectOption("pl");
  await expect(button(page, "Graj solo")).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  await expect(page.getByLabel("Język")).toHaveValue("pl");
  await button(page, "Jak grać").click();
  await button(page, "Punkty").click();
  await page.getByLabel("Wartość karty na stosie").selectOption("11");
  await page.getByLabel("Wartość zagrywanej karty").selectOption("1");
  await expect(page.locator(".example-score")).toContainText("−2punkty");
  await expect(page.locator(".lesson")).toContainText("2 pominięte wartości");
  await button(page, "Wygrana").click();
  await expect(page.locator(".lesson")).toContainText("Dogrywkę");
  await button(page, "Rozumiem").click();
  await button(page, "Graj solo").click();
  await button(page, "Wybierz awatar").click();
  await button(page, "Żaba").click();
  await page.getByLabel("Twój nick").fill(" ");
  await button(page, "Rozdaj karty").click();
  await expect(page.getByRole("alert")).toContainText("Wpisz swój nick");
  await button(page, "Zamknij").click();
  await button(page, "Graj ze znajomymi").click();
  await page.getByLabel("Twój nick").fill("Żaneta");
  await button(page, "Utwórz pokój").click();
  await button(page, "Udostępnij").click();
  await expect(page.getByLabel("Link do pokoju")).toHaveValue(page.url());
  await expect(page.getByLabel("Link do pokoju")).toBeFocused();
  expect(
    await page
      .locator(".invite")
      .evaluate((n) => n.scrollWidth - n.clientWidth),
  ).toBeLessThanOrEqual(1);
  await page.getByLabel("Język").selectOption("en");
  await quit(page);
});
