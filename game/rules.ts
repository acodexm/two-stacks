import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  score,
  type Card,
  type Pair,
  type Placement,
} from "./cards";

import type { ErrorMessage } from "../i18n/errors";
export class RuleError extends Error {
  constructor(public readonly message: ErrorMessage) {
    super(message);
  }
}
export type Random = () => number;
export const gameRandom: Random = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

export type Event =
  | { kind: "draw"; actor: number }
  | {
      kind: "play";
      actor: number;
      plays: (Placement & { previous: Card; points: number })[];
      points: number;
    }
  | { kind: "lock"; actor: number }
  | { kind: "recycle" }
  | { kind: "tie"; actor: number; level: number; players: number[] }
  | { kind: "win"; actor: number };

export interface Player {
  hand: Card[];
  score: number;
  // A later tie-break outranks anyone already eliminated, even when the
  // next tie-break adds more penalties than an eliminated player had.
  stage: number;
}

export interface Game {
  players: Player[];
  deck: Card[];
  piles: Pair<Card[]>;
  phase: "play" | "tiebreak" | "finished";
  turn: number;
  drew: boolean;
  locked: boolean;
  tiebreak: number;
  contenders: number[];
  finished: number[];
  winner: number | null;
  events: (Event & { id: number })[];
  sequence: number;
}

function record(g: Game, event: Event) {
  g.events.push({ ...event, id: ++g.sequence });
  if (g.events.length > 50) g.events.shift();
}

function shuffle(cards: Card[], random: Random) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function startGame(
  previousScores: number[],
  random: Random = gameRandom,
): Game {
  if (
    previousScores.length < MIN_PLAYERS ||
    previousScores.length > MAX_PLAYERS
  )
    throw new RuleError("A table needs 2 to 6 players.");
  const players = previousScores.map<Player>(() => ({
    hand: [],
    score: 0,
    stage: 0,
  }));
  const seats = players.map((_, i) => i);
  const lowest = Math.min(...previousScores);
  const starters = seats.filter((i) => previousScores[i] === lowest);
  const turn = starters[Math.floor(random() * starters.length)];
  const deck = shuffle(
    Array.from({ length: 52 }, (_, i) => i),
    random,
  );
  for (let deal = 0; deal < 6; deal++)
    for (const player of players) player.hand.push(deck.pop()!);
  return {
    players,
    deck,
    piles: [[deck.pop()!], [deck.pop()!]],
    phase: "play",
    turn,
    drew: false,
    locked: false,
    tiebreak: 0,
    contenders: seats,
    finished: [],
    winner: null,
    events: [],
    sequence: 0,
  };
}

export function topCards(g: Game): Pair<Card> {
  return [g.piles[0].at(-1)!, g.piles[1].at(-1)!];
}

function refill(g: Game, random: Random) {
  if (g.deck.length) return;
  const [left, right] = topCards(g);
  const used = [...g.piles[0].slice(0, -1), ...g.piles[1].slice(0, -1)];
  if (used.length) {
    g.piles = [[left], [right]];
    g.deck = shuffle(used, random);
    record(g, { kind: "recycle" });
  }
}

function take(g: Game, seat: number, random: Random) {
  refill(g, random);
  const card = g.deck.pop();
  if (card === undefined) throw new Error("No card available to draw.");
  g.players[seat].hand.push(card);
  refill(g, random);
}

function requireTurn(g: Game, seat: number) {
  if (g.phase === "finished") throw new RuleError("This round is over.");
  if (g.turn !== seat) throw new RuleError("Wait for your turn.");
}

export function draw(g: Game, seat: number, random: Random = gameRandom) {
  requireTurn(g, seat);
  if (g.locked || g.phase !== "play")
    throw new RuleError("The draw pile is locked.");
  if (g.drew) throw new RuleError("You already drew two cards this turn.");
  take(g, seat, random);
  take(g, seat, random);
  g.drew = true;
  record(g, { kind: "draw", actor: seat });
}

function resolveHands(g: Game, random: Random) {
  const best = Math.max(...g.contenders.map((i) => g.players[i].score));
  // Finish order belongs to the stage that just ended. The first tied
  // finisher leads the next stage, then ordinary seating order resumes.
  const leaders = g.finished.filter((i) => g.players[i].score === best);
  if (leaders.length === 1) {
    g.phase = "finished";
    g.winner = leaders[0];
    record(g, { kind: "win", actor: leaders[0] });
    return;
  }
  g.phase = "tiebreak";
  g.tiebreak++;
  g.contenders = leaders;
  g.finished = [];
  g.turn = leaders[0];
  for (const i of leaders) g.players[i].stage = g.tiebreak;
  for (let pass = 0; pass < 2; pass++)
    for (const i of leaders) take(g, i, random);
  record(g, {
    kind: "tie",
    actor: g.turn,
    players: [...leaders],
    level: g.tiebreak,
  });
}

/** Validate the whole move before modifying either stack or the private hand. */
export function play(
  g: Game,
  seat: number,
  placements: Placement[],
  random: Random = gameRandom,
) {
  requireTurn(g, seat);
  const required = g.phase === "tiebreak" ? 1 : 2;
  if (
    placements.length !== required ||
    placements.some((p) => p.stack !== 0 && p.stack !== 1) ||
    new Set(placements.map((p) => p.stack)).size !== required
  )
    throw new RuleError(
      required === 1
        ? "Play one card on either stack."
        : "Play one card on each stack.",
    );
  const player = g.players[seat];
  const cards = new Set(placements.map((p) => p.card));
  if (
    cards.size !== required ||
    placements.some((p) => !player.hand.includes(p.card))
  )
    throw new RuleError("Choose different cards from your hand.");

  const tops = topCards(g);
  const plays = placements.map((p) => ({
    card: p.card,
    stack: p.stack,
    previous: tops[p.stack],
    points: score(tops[p.stack], p.card),
  }));
  const points = plays.reduce((sum, p) => sum + p.points, 0);
  for (const p of plays) g.piles[p.stack].push(p.card);
  player.hand = player.hand.filter((card) => !cards.has(card));
  player.score += points;
  record(g, { kind: "play", plays, points, actor: seat });
  g.drew = false;
  if (!player.hand.length) {
    g.finished.push(seat);
    if (!g.locked) {
      g.locked = true;
      record(g, { kind: "lock", actor: seat });
    }
  }
  if (g.finished.length === g.contenders.length) {
    resolveHands(g, random);
    return;
  }
  // With the pile locked the last player may have several turns in a row.
  do {
    g.turn = (g.turn + 1) % g.players.length;
  } while (!g.players[g.turn].hand.length);
}

export function viewGame(g: Game, seat: number) {
  // Explicit allow-list. Keep even the order of the stock and buried cards
  // out of the response, including in the round summary and every event.
  return {
    hand: g.players[seat].hand,
    tops: topCards(g),
    depth: [g.piles[0].length, g.piles[1].length] as Pair<number>,
    deckCount: g.deck.length,
    phase: g.phase,
    turn: g.turn,
    drew: g.drew,
    locked: g.locked,
    tiebreak: g.tiebreak,
    contenders: g.contenders,
    finished: g.finished,
    winner: g.winner,
    events: g.events,
    sequence: g.sequence,
    players: g.players.map((p) => ({
      count: p.hand.length,
      score: p.score,
      stage: p.stage,
    })),
  };
}
export type GameView = ReturnType<typeof viewGame>;
