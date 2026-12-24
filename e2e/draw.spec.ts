import { expect, test } from "@playwright/test";
import { createRoom, tableView, updateRoom, type Room } from "../server/room";
import { commandSchema } from "../server/validation";
import { button, hand, waitToPlay, watch } from "./helpers";

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  deviceScaleFactor: 3,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/159.0.8154.57 Mobile/15E148 Safari/604.1",
  reducedMotion: "no-preference",
});

for (const kind of ["stacks", "makao"]) {
  test(`iPhone can draw and select a new card in ${kind} without extra canvas surfaces`, async ({
    page,
  }) => {
    const log = watch(page);
    let room: Room;
    let draws = 0;
    await page.route("**/api/table", async (route) => {
      const req = commandSchema.parse(route.request().postDataJSON());
      if (req.type === "create") {
        // Start on our turn with a playable first draw in Makao.
        room = createRoom(req, "TEST22", 0, () => 0);
      } else {
        if (req.type === "act" && req.action.type === "draw") draws++;
        updateRoom(room, req, 0);
      }
      await route.fulfill({ json: tableView(room, 0, 0) });
    });
    await page.goto("/?game=" + kind);
    await button(page, "Play solo").tap();
    await button(page, "Deal cards").tap();
    await waitToPlay(page);
    await expect(page.locator(".travelling")).toHaveCount(0);

    // Simulate a browser that can paint the hand but can't allocate
    // extra canvas copies or start audio during a draw.
    await page.evaluate(() => {
      if (window.AudioContext) {
        AudioContext.prototype.createBufferSource = () => {
          throw new DOMException("Audio interrupted", "InvalidStateError");
        };
      }
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        name: string,
        ...args: unknown[]
      ) {
        if (name === "2d" && !this.isConnected)
          throw new DOMException("Cannot allocate canvas", "InvalidStateError");
        return Reflect.apply(original, this, [name, ...args]);
      };
    });
    const sync = page.waitForRequest(
      (req) =>
        draws > 0 &&
        req.url().endsWith("/api/table") &&
        req.postDataJSON().type === "sync",
    );
    await page.locator(".stock").tap();
    await sync;
    expect(log.errors).toEqual([]);
    expect(draws).toBe(1);
    await expect(hand(page)).toHaveCount(kind === "makao" ? 6 : 8);
    await expect(page.locator(".stock")).toBeDisabled();
    await expect(page.locator(".fresh")).toHaveCount(kind === "makao" ? 1 : 2);
    const drawn = hand(page).last();
    await expect
      .poll(() =>
        drawn
          .locator("canvas")
          .evaluate(
            (canvas: HTMLCanvasElement) =>
              canvas.getContext("2d")?.getImageData(10, 10, 1, 1).data[3],
          ),
      )
      .toBe(255);
    await drawn.tap();
    await expect(drawn).toHaveAttribute("aria-pressed", "true");
    expect(log.errors).toEqual([]);
  });
}
