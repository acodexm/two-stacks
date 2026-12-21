import assert from "node:assert/strict";
import test from "node:test";
import { labels, preferredLanguage } from "../i18n/messages";
import { localizeError } from "../i18n/errors";
import { guides } from "../i18n/guide";

test("saved language takes priority over supported browser languages", () => {
  assert.equal(preferredLanguage(null, ["pl-PL", "en-US"]), "pl");
  assert.equal(preferredLanguage("en", ["pl-PL"]), "en");
  assert.equal(preferredLanguage("pl", ["en-US"]), "pl");
  assert.equal(preferredLanguage(null, ["en-GB", "pl"]), "en");
  assert.equal(preferredLanguage("broken", ["fr", "PL_pl"]), "pl");
  assert.equal(preferredLanguage(null, []), "en");
  assert.equal(preferredLanguage(null, ["de-CH"]), "en");
});

test("Polish card, round, point and win counts use the correct forms", () => {
  const { pl, en } = labels;
  assert.deepEqual([0, 1, 2, 4, 5, 12, 14, 21, 22, 32, 38].map(pl.cardCount), [
    "0 kart",
    "1 karta",
    "2 karty",
    "4 karty",
    "5 kart",
    "12 kart",
    "14 kart",
    "21 kart",
    "22 karty",
    "32 karty",
    "38 kart",
  ]);
  assert.deepEqual([1, 4, 10, 12, 20].map(pl.roundCount), [
    "1 runda",
    "4 rundy",
    "10 rund",
    "12 rund",
    "20 rund",
  ]);
  assert.deepEqual([-1, -2, -4, -5, -11, -13, -23, 0].map(pl.pointWord), [
    "punkt",
    "punkty",
    "punkty",
    "punktów",
    "punktów",
    "punktów",
    "punkty",
    "punktów",
  ]);
  assert.deepEqual([1, 2, 5, 14].map(pl.winsCount), [
    "1 wygrana",
    "2 wygrane",
    "5 wygranych",
    "14 wygranych",
  ]);
  assert.equal(en.pointCount(-1), "−1 point");
  assert.equal(en.cardCount(1), "1 card");
  assert.equal(pl.botsAtDeal(1), "Przy rozdaniu dołączy 1 bot.");
  assert.equal(pl.botsAtDeal(4), "Przy rozdaniu dołączą 4 boty.");
  assert.equal(pl.botsAtDeal(5), "Przy rozdaniu dołączy 5 botów.");
});

test("all 52 Polish card descriptions are distinct and use local suits", () => {
  const names = Array.from({ length: 52 }, (_, i) => labels.pl.cardName(i));
  assert.equal(new Set(names).size, 52);
  assert.equal(names[0], "as pik");
  assert.equal(names[23], "walet kier");
  assert.equal(names[37], "dama trefl");
  assert.equal(names[51], "król karo");
  assert.equal(labels.en.cardName(0), "Ace of spades");
  assert.match(guides.pl.skipped(1), /1 pominięta wartość/);
  assert.match(guides.pl.skipped(2), /2 pominięte wartości/);
  assert.match(guides.pl.skipped(5), /5 pominiętych wartości/);
});

test("server messages translate at display time with safe Polish fallbacks", () => {
  assert.equal(
    localizeError("en", "Wait for your turn."),
    "Wait for your turn.",
  );
  assert.equal(
    localizeError("pl", "Wait for your turn."),
    "Poczekaj na swoją kolej.",
  );
  assert.equal(
    localizeError("pl", "That name is taken. Try another one."),
    "Ten nick jest już zajęty. Wybierz inny.",
  );
  assert.equal(localizeError("pl", ""), "");
  assert.equal(
    localizeError("pl", "Unknown failure"),
    "Coś poszło nie tak. Spróbuj ponownie.",
  );
});
