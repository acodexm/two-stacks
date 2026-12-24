import {
  face,
  FIRST_JOKER,
  isJoker,
  PACK_SIZE,
  rank,
  suit,
  type Card,
} from "./cards";
import {
  appendEvent,
  gameRandom,
  requireSeats,
  requireTurn,
  RuleError,
  shuffle,
  type Random,
  type RoundEvent,
} from "./round";

export type MakaoRules = {
  kind: "makao";
  jokers: boolean;
  queenBlocks: boolean;
  stopMakao: boolean;
};
export const DEFAULT_MAKAO: MakaoRules = {
  kind: "makao",
  jokers: false,
  queenBlocks: false,
  stopMakao: false,
};
export const packCount = (seats: number) => (seats > 4 ? 2 : 1);
export const jokerCount = (seats: number) => packCount(seats) * 3;
export const DEMANDS = [5, 6, 7, 8, 9, 10] as const;
export const FACES = Array.from({ length: PACK_SIZE }, (_, i) => i);

export type MakaoCard = { card: Card; as?: Card };
export type MakaoPlay = {
  type: "makaoPlay";
  cards: MakaoCard[];
  suit?: number;
  demand?: number;
  call?: boolean;
  stop?: boolean;
};
export type MakaoMove = MakaoPlay | { type: "draw" } | { type: "pass" };
export type MakaoEffect =
  | { kind: "attack"; count: number; source: Card }
  | { kind: "skip"; count: number }
  | { kind: "demand"; rank: number; by: number }
  | { kind: "suit"; suit: number }
  | null;

export type MakaoEvent =
  | RoundEvent
  | { kind: "draw"; actor: number; count: number; penalty?: boolean }
  | { kind: "pass"; actor: number }
  | { kind: "skip"; actor: number }
  | {
      kind: "makaoPlay";
      actor: number;
      cards: MakaoCard[];
      previous: Card;
      effect: MakaoEffect;
      blocked: number;
      finish: boolean;
      call: boolean;
      stop: boolean;
    };

type Position = {
  // The declared face is public. The pile always retains the physical joker.
  top: Card;
  effect: MakaoEffect;
  queenBlocks: boolean;
};
const record = appendEvent<MakaoEvent>;

export interface MakaoGame extends Position {
  kind: "makao";
  players: { hand: Card[]; skip: number }[];
  deck: Card[];
  pile: Card[];
  phase: "play" | "finished";
  turn: number;
  drew: boolean;
  stopMakao: boolean;
  missed: number | null;
  winner: number | null;
  events: (MakaoEvent & { id: number })[];
  sequence: number;
}

export function startMakao(
  seats: number,
  rules: MakaoRules = DEFAULT_MAKAO,
  random: Random = gameRandom,
): MakaoGame {
  requireSeats(seats);
  const turn = Math.floor(random() * seats);
  const deck = Array.from(
    { length: PACK_SIZE * packCount(seats) },
    (_, i) => i,
  );
  if (rules.jokers)
    for (let i = 0; i < jokerCount(seats); i++) deck.push(FIRST_JOKER + i);
  shuffle(deck, random);
  const players = Array.from({ length: seats }, () => ({
    hand: [] as Card[],
    skip: 0,
  }));
  for (let deal = 0; deal < 5; deal++)
    for (const player of players) player.hand.push(deck.pop()!);
  const pile: Card[] = [];
  let opening: Card;
  do {
    opening = deck.pop()!;
    pile.push(opening);
  } while (isJoker(opening) || rank(opening) < 4 || rank(opening) > 9);
  return {
    kind: "makao",
    players,
    deck,
    pile,
    turn,
    top: face(opening),
    effect: null,
    queenBlocks: rules.queenBlocks,
    phase: "play",
    drew: false,
    stopMakao: rules.stopMakao,
    missed: null,
    winner: null,
    events: [],
    sequence: 0,
  };
}

export function viewMakao(game: MakaoGame, seat: number) {
  return {
    kind: game.kind,
    hand: game.players[seat].hand,
    players: game.players.map((p) => ({ count: p.hand.length, skip: p.skip })),
    deckCount: game.deck.length,
    depth: game.pile.length,
    top: game.top,
    wildTop: isJoker(game.pile.at(-1)!),
    effect: game.effect,
    queenBlocks: game.queenBlocks,
    phase: game.phase,
    turn: game.turn,
    drew: game.drew,
    stopMakao: game.stopMakao,
    missed: game.missed,
    winner: game.winner,
    events: game.events,
    sequence: game.sequence,
  };
}
export type MakaoView = ReturnType<typeof viewMakao>;

export const playedFace = (play: MakaoCard) => play.as ?? face(play.card);
const SPADES_QUEEN = 11;
const SPADES_KING = 12;
const HEARTS_KING = 25;

export function attackValue(card: Card) {
  if (card === SPADES_KING || card === HEARTS_KING) return 5;
  const r = rank(card);
  return r === 1 || r === 2 ? r + 1 : 0;
}

/** Check the first declared face against the pile. */
export function canLead({ top, effect, queenBlocks }: Position, card: Card) {
  const r = rank(card);
  if (effect?.kind === "attack") {
    if (queenBlocks && card === SPADES_QUEEN) return true;
    const source = effect.source;
    if (rank(source) === 12)
      return (
        card === SPADES_KING ||
        ((r === 1 || r === 2) && suit(card) === suit(source))
      );
    return (
      r === rank(source) ||
      (suit(card) === suit(source) && attackValue(card) > 0)
    );
  }
  if (effect?.kind === "skip") return r === 3;
  if (effect?.kind === "demand")
    return r + 1 === effect.rank || (r === 10 && rank(top) === 10);
  if (effect?.kind === "suit") return r === 0 || suit(card) === effect.suit;
  return (
    r === 11 || rank(top) === 11 || r === rank(top) || suit(card) === suit(top)
  );
}

export function canPlayCard(game: MakaoView, card: Card) {
  if (game.drew && game.hand.at(-1) !== card) return false;
  return isJoker(card) || canLead(game, face(card));
}

export function canPlaySet(game: Pick<MakaoGame, "drew" | "effect">) {
  return !game.drew || game.effect?.kind === "attack";
}

export function canStack(previous: Card, next: Card) {
  if (rank(previous) !== rank(next)) return false;
  // An ordinary king can precede an attacking king, but cannot cover it.
  return (
    rank(previous) !== 12 || !attackValue(previous) || attackValue(next) > 0
  );
}

export function canDrawMakao(game: MakaoView) {
  if (game.drew || game.effect?.kind === "skip") return false;
  const demand = game.effect;
  return (
    demand?.kind !== "demand" ||
    !game.hand.some((c) => !isJoker(c) && rank(c) + 1 === demand.rank)
  );
}

function refill(g: MakaoGame, random: Random) {
  if (g.deck.length || g.pile.length < 2) return;
  g.deck = shuffle(g.pile.splice(0, g.pile.length - 1), random);
  record(g, { kind: "recycle" });
}

function take(
  g: MakaoGame,
  seat: number,
  amount: number,
  random: Random,
  penalty = false,
) {
  refill(g, random);
  let count = 0;
  while (count < amount && g.deck.length) {
    g.players[seat].hand.push(g.deck.pop()!);
    count++;
    refill(g, random);
  }
  // With every other card in a hand even a penalty can run short.
  record(g, { kind: "draw", actor: seat, count, penalty });
}

function advance(g: MakaoGame, backwards = false) {
  g.drew = false;
  const actor = g.turn;
  const n = g.players.length;
  do {
    g.turn = (g.turn + (backwards ? -1 : 1) + n) % n;
    const next = g.players[g.turn];
    if (!next.skip) break;
    next.skip--;
    record(g, { kind: "skip", actor: g.turn });
  } while (true);
  // A paused player cannot be attacked. If everyone else is paused the
  // attack expires rather than falling on the player who started it.
  if (g.turn === actor) {
    g.missed = null;
    if (g.effect?.kind === "attack") g.effect = null;
  }
}

function finishWithoutPlay(g: MakaoGame) {
  const effect = g.effect;
  g.missed = null;
  if (effect?.kind === "demand" && effect.by === g.turn) g.effect = null;
  advance(g);
}

export function effectAfter(
  g: Position & { turn: number },
  play: MakaoPlay,
): MakaoEffect {
  const { effect } = g;
  const faces = play.cards.map(playedFace);
  const r = rank(faces[0]);
  if (r === 0) return { kind: "suit", suit: play.suit! };
  if (r === 10) return { kind: "demand", rank: play.demand!, by: g.turn };
  if (r === 3)
    return {
      kind: "skip",
      count: (effect?.kind === "skip" ? effect.count : 0) + faces.length,
    };
  if (effect?.kind === "demand") return effect.by === g.turn ? null : effect;
  const source = faces.findLast((card) => attackValue(card) > 0);
  if (source !== undefined)
    return {
      kind: "attack",
      source,
      count: faces.reduce(
        (total, card) => total + attackValue(card),
        effect?.kind === "attack" ? effect.count : 0,
      ),
    };
  return null;
}

function validatePlay(g: MakaoGame, play: MakaoPlay) {
  const hand = g.players[g.turn].hand;
  const { cards, demand, suit: requested } = play;
  if (
    !cards.length ||
    new Set(cards.map((c) => c.card)).size !== cards.length ||
    cards.some(({ card }) => !hand.includes(card))
  )
    throw new RuleError("Choose distinct cards from your hand.");
  if (
    (g.drew && cards[0].card !== hand.at(-1)) ||
    (cards.length > 1 && !canPlaySet(g))
  )
    throw new RuleError("Play the card you drew or pass.");
  if (
    cards.some(({ card, as }) =>
      isJoker(card)
        ? as === undefined || !FACES.includes(as)
        : as !== undefined,
    )
  )
    throw new RuleError("Choose a face for each joker only.");
  const first = playedFace(cards[0]);
  const r = rank(first);
  if (
    !canLead(g, first) ||
    cards.some(
      (c, i) => i > 0 && !canStack(playedFace(cards[i - 1]), playedFace(c)),
    )
  )
    throw new RuleError("Those cards do not match the current play.");
  if (
    r === 0
      ? requested === undefined || ![0, 1, 2, 3].includes(requested)
      : requested !== undefined
  )
    throw new RuleError("Choose a suit only when playing an ace.");
  if (
    r === 10
      ? demand === undefined ||
        !Number.isInteger(demand) ||
        demand < 5 ||
        demand > 10
      : demand !== undefined
  )
    throw new RuleError(
      "Request a rank from 5 to 10 only when playing a jack.",
    );
  if (play.call && hand.length - cards.length !== 1)
    throw new RuleError("Call Makao when you have one card left.");
  if (play.stop && (!g.stopMakao || g.missed === null))
    throw new RuleError("There is no missed Makao call.");
}

export function moveMakao(
  g: MakaoGame,
  seat: number,
  move: MakaoMove,
  random: Random = gameRandom,
) {
  requireTurn(g, seat);
  const { effect } = g;
  if (move.type === "pass") {
    if (effect?.kind === "skip") {
      g.players[seat].skip = effect.count - 1;
      g.effect = null;
      record(g, { kind: "skip", actor: seat });
    } else if (!g.drew) {
      throw new RuleError("Play a card or draw first.");
    } else if (effect?.kind === "attack") {
      // The first card is already in hand. Declining it ends the defense.
      take(g, seat, effect.count - 1, random);
      g.effect = null;
    } else record(g, { kind: "pass", actor: seat });
    return finishWithoutPlay(g);
  }
  if (move.type === "draw") {
    const view = viewMakao(g, seat);
    if (!canDrawMakao(view)) throw new RuleError("You cannot draw now.");
    // Check only the first card, privately, so a failed defense is one draw
    // in the history. A successful counter still faces the full attack.
    refill(g, random);
    const first = g.deck.at(-1);
    const playable = first !== undefined && canPlayCard(view, first);
    const amount = !playable && effect?.kind === "attack" ? effect.count : 1;
    take(g, seat, amount, random);
    if (playable) {
      g.drew = true;
      return;
    }
    if (effect?.kind === "attack") g.effect = null;
    return finishWithoutPlay(g);
  }

  validatePlay(g, move);
  const player = g.players[seat];
  const cards = new Set(move.cards.map((p) => p.card));
  const previous = g.top;
  g.effect = effectAfter(g, move);
  player.hand = player.hand.filter((card) => !cards.has(card));
  g.pile.push(...cards);
  g.top = playedFace(move.cards.at(-1)!);
  record(g, {
    kind: "makaoPlay",
    actor: seat,
    cards: move.cards,
    previous,
    effect: g.effect,
    blocked: effect?.kind === "attack" && !g.effect ? effect.count : 0,
    finish: !player.hand.length && cards.size > 1,
    call: !!move.call,
    stop: !!move.stop,
  });
  refill(g, random);
  if (move.stop && g.missed !== null) take(g, g.missed, 5, random, true);
  g.missed =
    g.stopMakao && player.hand.length === 1 && !move.call ? seat : null;
  g.drew = false;
  if (!player.hand.length) {
    g.phase = "finished";
    g.winner = seat;
    record(g, { kind: "win", actor: seat });
    return;
  }
  advance(g, g.effect?.kind === "attack" && g.effect.source === SPADES_KING);
}
