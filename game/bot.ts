import { score, type Placement, type Stack } from "./cards";
import { gameRandom, type GameView, type Random } from "./rules";

type Choice = { type: "draw" } | { type: "play"; plays: Placement[] };
export type Difficulty = "relaxed" | "clever";

// A bot receives exactly the view a person at its seat would get. In
// particular it cannot look at the next draw or another player's hand.
export function chooseMove(
  g: GameView,
  difficulty: Difficulty,
  random: Random = gameRandom,
): Choice {
  const options: { plays: Placement[]; value: number; score: number }[] = [];
  function consider(plays: Placement[]) {
    const delta = plays.reduce(
      (sum, p) => sum + score(g.tops[p.stack], p.card),
      0,
    );
    // For equal costs the clever player tries to keep cards that go well
    // with the new tops. No assumption about opponents' hidden cards.
    const left = plays.find((p) => p.stack === 0)?.card ?? g.tops[0];
    const right = plays.find((p) => p.stack === 1)?.card ?? g.tops[1];
    const rest = g.hand.filter((card) => !plays.some((p) => p.card === card));
    const flexibility = rest.reduce(
      (sum, card) => sum + Math.max(score(left, card), score(right, card)),
      0,
    );
    const value =
      difficulty === "clever"
        ? delta + flexibility * 0.02 + random() * 0.01
        : delta + random() * 2.8;
    options.push({ plays, score: delta, value });
  }
  if (g.phase === "tiebreak") {
    for (const card of g.hand)
      for (const stack of [0, 1] as Stack[]) consider([{ stack, card }]);
  } else {
    for (const left of g.hand)
      for (const right of g.hand)
        if (left !== right)
          consider([
            { stack: 0, card: left },
            { stack: 1, card: right },
          ]);
  }
  const best = options.reduce((a, b) => (a.value >= b.value ? a : b));
  // Drawing can buy a better move but also postpones the deck lock.
  if (
    !g.locked &&
    !g.drew &&
    best.score <= (difficulty === "clever" ? -3 : -5) &&
    random() < 0.8
  )
    return { type: "draw" };
  return { type: "play", plays: best.plays };
}
