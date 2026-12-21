import type { Difficulty } from "./bot";
import { isJoker, PACK_SIZE, rank, suit } from "./cards";
import {
  attackValue,
  canLead,
  canPlayCard,
  DEMANDS,
  FACES,
  packCount,
  playedFace,
  type MakaoCard,
  type MakaoMove,
  type MakaoView,
} from "./makao";
import { gameRandom, type Random } from "./round";

// Like a human, the bot can see its own cards and public effects only.
export function chooseMakaoMove(
  game: MakaoView,
  difficulty: Difficulty,
  random: Random = gameRandom,
): MakaoMove {
  const { hand, effect } = game;
  const clever = difficulty === "clever";
  const natural = hand.filter((c) => !isJoker(c));
  const wild = hand.filter(isJoker);
  const crowded =
    game.players.reduce((n, p) => n + p.count, 0) >
    PACK_SIZE * packCount(game.players.length) * 0.6;
  let best: MakaoCard[] = [];
  let bestValue = -Infinity;

  function consider(first: MakaoCard) {
    const card = playedFace(first);
    const r = rank(card);
    const cards = [first];
    if (!game.drew) {
      // Prefer real cards for a set, then fill missing slots with jokers.
      const rest = [...natural.filter((c) => rank(c) === r), ...wild].filter(
        (c) => c !== first.card,
      );
      // Avoid feeding an endless attack chain when most of the pack is
      // already in hands. Save the wilds for defense or a finishing set.
      if (
        rest.length >= 2 &&
        (hand.length <= 4 || !(crowded && attackValue(card)))
      ) {
        for (const other of rest.slice(0, 3))
          if (!isJoker(other) || hand.length <= 4 || !attackValue(card))
            cards.push(
              isJoker(other) ? { card: other, as: card } : { card: other },
            );
        if (cards.length === 2) cards.pop();
      }
    }
    const last = playedFace(cards.at(-1)!);
    let value = cards.length * 10 + random();
    const pressure = cards.reduce((n, c) => n + attackValue(playedFace(c)), 0);
    if (crowded && pressure) value -= 8;
    if (cards.length === hand.length) value += 100;
    if (clever) {
      // Keep flexible cards for later and leave a useful suit on top.
      if (!crowded) value += Math.min(pressure, 5);
      if (r === 3) value += 2;
      value += natural.filter((c) => suit(c) === suit(last)).length * 0.6;
      if (r === 11) value -= 2;
      if (isJoker(first.card)) value -= 6;
      if (effect?.kind === "attack" && r === 11) value += 6;
    }
    if (value > bestValue) {
      best = cards;
      bestValue = value;
    }
  }

  for (const card of natural) if (canPlayCard(game, card)) consider({ card });
  // All jokers are interchangeable, except that only a freshly drawn one
  // can be played after drawing.
  const joker = wild.find((c) => canPlayCard(game, c));
  if (joker !== undefined) {
    for (const as of FACES)
      if (canLead(game, as)) consider({ card: joker, as });
  }
  if (!best.length)
    return game.drew || effect?.kind === "skip"
      ? { type: "pass" }
      : { type: "draw" };

  function prefer(choices: readonly number[], score: (n: number) => number) {
    const options = choices.map((n) => ({
      n,
      value: (clever ? score(n) : 0) + random(),
    }));
    return options.reduce((a, b) => (a.value > b.value ? a : b)).n;
  }
  const r = rank(playedFace(best[0]));
  const kept = natural.filter((c) => !best.some((p) => p.card === c));
  return {
    type: "makaoPlay",
    cards: best,
    suit:
      r === 0
        ? prefer([0, 1, 2, 3], (s) => kept.filter((c) => suit(c) === s).length)
        : undefined,
    demand:
      r === 10
        ? prefer(DEMANDS, (n) => kept.filter((c) => rank(c) + 1 === n).length)
        : undefined,
    call: hand.length - best.length === 1,
    stop: game.missed !== null,
  };
}
