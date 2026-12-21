import { MAX_PLAYERS, MIN_PLAYERS, type Card } from "./cards";
import type { ErrorMessage } from "../i18n/errors";
export class RuleError extends Error {
  constructor(public readonly message: ErrorMessage) {
    super(message);
  }
}
export type Random = () => number;
export const gameRandom: Random = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

export type RoundEvent = { kind: "recycle" } | { kind: "win"; actor: number };

export function appendEvent<E>(
  game: { events: (E & { id: number })[]; sequence: number },
  event: E,
) {
  game.events.push({ ...event, id: ++game.sequence });
  if (game.events.length > 50) game.events.shift();
}

export function shuffle(cards: Card[], random: Random) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function requireSeats(count: number) {
  if (!Number.isInteger(count) || count < MIN_PLAYERS || count > MAX_PLAYERS)
    throw new RuleError("A table needs 2 to 6 players.");
}

export function requireTurn(g: { phase: string; turn: number }, seat: number) {
  if (g.phase === "finished") throw new RuleError("This round is over.");
  if (g.turn !== seat) throw new RuleError("Wait for your turn.");
}
