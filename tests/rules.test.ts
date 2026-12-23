import assert from "node:assert/strict";
import { test } from "node:test";
import { score, type Card, type Pair, type Stack } from "../game/cards";
import { chooseMove } from "../game/bot";
import {
  draw,
  play,
  startGame,
  topCards,
  viewGame,
  type Game,
} from "../game/rules";

function random(seed = 123) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function checkPack(g: Game) {
  const cards = [
    ...g.deck,
    ...g.piles.flat(),
    ...g.players.flatMap((p) => p.hand),
  ];
  assert.deepEqual(
    cards.sort((a, b) => a - b),
    Array.from({ length: 52 }, (_, i) => i),
  );
  assert.ok(g.piles.every((pile) => pile.length > 0));
}

function nextPair(g: Game) {
  const [a, b] = g.players[g.turn].hand;
  play(
    g,
    g.turn,
    [
      { card: a, stack: 0 },
      { card: b, stack: 1 },
    ],
    random(),
  );
}

test("all rank pairs use the shorter path, suppress negative zero and ignore suits", () => {
  const expected = [0, 0, -1, -2, -3, -4, -5, -5, -4, -3, -2, -1, 0];
  for (let i = 0; i < 52; i++)
    for (let j = 0; j < 52; j++)
      assert.equal(score(i, j), expected[(j - i + 52) % 13]);
  assert.equal(score(11, 1), -2); // queen to two
  assert.equal(score(12, 0), 0);
  assert.equal(score(2, 4), -1);
  assert.equal(score(4, 2), -1);
});

test("deal a whole shuffled pack, 6 per seat, and start with the player most behind", () => {
  assert.throws(() => startGame([0]));
  assert.throws(() => startGame(Array(7).fill(0)));
  for (let n = 2; n <= 6; n++) {
    const g = startGame(Array(n).fill(0), random());
    assert.equal(g.deck.length, 50 - n * 6);
    assert.ok(g.players.every((p) => p.hand.length === 6 && p.score === 0));
    checkPack(g);
  }
  assert.equal(startGame([0, -9, -4], random()).turn, 1);
  assert.equal(startGame([-5, 0, -5], () => 0.999).turn, 2);
  assert.equal(startGame([0, 0, 0], () => 0).turn, 0);
});

test("draw exactly two once and allow fetched cards in either combination", () => {
  for (const count of [0, 1, 2]) {
    const g = startGame([-1, 0], random());
    const before = [...g.players[0].hand];
    const stock = g.deck.length;
    draw(g, 0);
    assert.equal(g.players[0].hand.length, 8);
    assert.equal(g.deck.length, stock - 2);
    assert.throws(() => draw(g, 0), /already/);
    const cards = [
      ...g.players[0].hand.slice(6, 6 + count),
      ...before.slice(0, 2 - count),
    ];
    play(g, 0, [
      { card: cards[0], stack: 1 },
      { card: cards[1], stack: 0 },
    ]);
    assert.deepEqual(topCards(g), [cards[1], cards[0]]);
    assert.equal(g.players[0].hand.length, 6);
    assert.equal(g.drew, false);
    checkPack(g);
  }
});

test("reject invalid turns atomically, even when the first card was legal", () => {
  const g = startGame([-1, 0], random());
  const before = structuredClone(g);
  const [a, b] = g.players[0].hand;
  const first = { card: a, stack: 0 as const };
  assert.throws(() => draw(g, 1));
  assert.throws(() => play(g, 1, []));
  assert.throws(() => play(g, 0, [first]));
  assert.throws(() => play(g, 0, [first, { card: a, stack: 1 }]));
  assert.throws(() => play(g, 0, [first, { card: b, stack: 0 }]));
  assert.throws(() =>
    play(g, 0, [first, { card: g.players[1].hand[0], stack: 1 }]),
  );
  assert.throws(() => play(g, 0, [first, { card: b, stack: 2 as Stack }]));
  assert.deepEqual(g, before);
});

test("lock at the first empty hand, skip empty seats, keep playing while the last player leads", () => {
  const g = startGame([-1, 0, 0], random());
  g.players[0].score = g.players[2].score = -100;
  for (let t = 0; t < 2; t++) {
    nextPair(g);
    draw(g, 1);
    nextPair(g);
    nextPair(g);
  }
  assert.equal(g.locked, false);
  nextPair(g);
  assert.equal(g.locked, true);
  assert.throws(() => draw(g, 1), /locked/);
  nextPair(g);
  nextPair(g);
  assert.equal(g.turn, 1);
  nextPair(g);
  assert.equal(g.turn, 1);
  nextPair(g);
  assert.notEqual(g.phase, "play");
  checkPack(g);
});

test("exhaust and rebuild the stock repeatedly, preserving both top cards", () => {
  const g = startGame(Array(6).fill(0), random());
  let refills = 0;
  for (let i = 0; i < 100; i++) {
    const prev = topCards(g);
    const count = g.deck.length;
    draw(g, g.turn, random(i));
    if (count === 2) {
      refills++;
      assert.equal(g.deck.length, 12);
      assert.deepEqual(
        g.piles.map((p) => p.length),
        [1, 1],
      );
    }
    assert.deepEqual(topCards(g), prev);
    checkPack(g);
    nextPair(g);
  }
  assert.ok(refills > 10);
});

function fixedGame(hands: Card[][], tops: Pair<number>) {
  const g = startGame(
    hands.map(() => 0),
    () => 0,
  );
  g.players.forEach((p, i) => (p.hand = hands[i]));
  g.piles = [[tops[0]], [tops[1]]];
  g.deck = Array.from({ length: 52 }, (_, i) => i).filter(
    (i) => !hands.flat().includes(i) && !tops.includes(i),
  );
  checkPack(g);
  return g;
}

test("an empty hand with a strict lead wins immediately", () => {
  const g = fixedGame(
    [
      [0, 13],
      [1, 14],
      [2, 15],
    ],
    [12, 25],
  );
  g.players[0].score = -2;
  g.players[1].score = -3;
  g.players[2].score = -4;
  nextPair(g);
  assert.equal(g.phase, "finished");
  assert.equal(g.winner, 0);
  assert.deepEqual(g.finished, [0]);
  assert.deepEqual(
    g.events.map((e) => e.kind),
    ["play", "lock", "win"],
  );
  checkPack(g);
});

for (const score of [-1, -2]) {
  test(`an opponent at ${score} can still catch or beat a finisher at -2`, () => {
    const g = fixedGame(
      [
        [0, 13],
        [6, 19, 1, 14],
      ],
      [12, 25],
    );
    g.players[0].score = -2;
    g.players[1].score = score;
    nextPair(g);
    assert.equal(g.phase, "play");
    assert.equal(g.turn, 1);
    nextPair(g);
    assert.equal(g.winner, 0);
    assert.equal(g.players[1].hand.length, 2);
    checkPack(g);
  });
}

test("all three players tied at -9 enter the tie-break, including the last finisher", () => {
  const g = fixedGame(
    [
      [0, 13],
      [1, 14],
      [2, 15],
    ],
    [12, 25],
  );
  for (const player of g.players) player.score = -9;
  for (let i = 0; i < 3; i++) nextPair(g);
  assert.equal(g.phase, "tiebreak");
  assert.deepEqual(g.contenders, [0, 1, 2]);
  assert.deepEqual(
    g.players.map((p) => p.hand.length),
    [2, 2, 2],
  );
  checkPack(g);
});

test("matching a prior finisher's -9 in the second tie-break does not reopen qualification", () => {
  const g = fixedGame(
    [
      [0, 13],
      [1, 14],
      [2, 15],
    ],
    [12, 25],
  );
  g.players[0].score = -9;
  g.players[1].score = g.players[2].score = -8;
  // Four fours keep the leaders tied. Then 4 → 6 → 10 → 9 → 8 costs 1 and 3.
  const deal = [3, 16, 29, 42, 5, 9, 8, 7];
  g.deck = [...g.deck.filter((c) => !deal.includes(c)), ...deal.reverse()];
  for (let i = 0; i < 3; i++) nextPair(g);
  for (let level = 1; level <= 2; level++) {
    assert.equal(g.tiebreak, level);
    assert.deepEqual(g.contenders, [1, 2]);
    while (g.phase === "tiebreak" && g.tiebreak === level)
      play(g, g.turn, [{ card: g.players[g.turn].hand[0], stack: 0 }]);
  }
  assert.deepEqual(
    g.players.map((p) => p.score),
    [-9, -9, -11],
  );
  assert.equal(g.winner, 1);
  checkPack(g);
});

test("a tie deals only to tied leaders, earliest qualifying finisher leads and ties can repeat", () => {
  const g = fixedGame(
    [
      [6, 19],
      [0, 13],
      [26, 39],
    ],
    [5, 18],
  );
  // Last two players incur equal penalties and seat 0 has already lost.
  g.players[0].score = -20;
  // Make both leaders finish at the same score after the 6-to-A jump.
  g.players[2].score = -10;
  // The next two hands are all twos so the first tie-break also ties.
  const twos = [1, 14, 27, 40];
  g.deck = [...g.deck.filter((c) => !twos.includes(c)), ...twos];
  for (let i = 0; i < 3; i++) nextPair(g);
  assert.equal(g.tiebreak, 1);
  assert.equal(g.turn, 1);
  assert.deepEqual(g.contenders, [1, 2]);
  assert.deepEqual(
    g.players.map((p) => p.hand.length),
    [0, 2, 2],
  );
  assert.throws(() => nextPair(g));
  assert.throws(() => draw(g, 1));
  for (let i = 0; i < 4; i++) {
    assert.equal(g.turn, 1 + (i % 2));
    play(g, g.turn, [{ card: g.players[g.turn].hand[0], stack: 1 }]);
  }
  assert.equal(g.tiebreak, 2);
  assert.equal(g.turn, 1);
  assert.deepEqual(
    g.players.map((p) => p.hand.length),
    [0, 2, 2],
  );
  checkPack(g);
});

test("an eliminated seat cannot win by sitting out a costly tie-break", () => {
  const g = fixedGame(
    [
      [0, 13],
      [26, 39],
      [1, 14],
    ],
    [12, 25],
  );
  g.players[2].score = -1;
  const deal = [6, 10, 19, 23];
  g.deck = [...g.deck.filter((c) => !deal.includes(c)), ...deal.reverse()];
  for (let i = 0; i < 3; i++) nextPair(g);
  assert.deepEqual(g.contenders, [0, 1]);
  for (let i = 0; i < 4; i++)
    play(g, g.turn, [
      { card: g.players[g.turn].hand[0], stack: (i % 2) as Stack },
    ]);
  assert.equal(g.winner, 1);
  assert.equal(g.phase, "finished");
  assert.ok(g.players[1].score < g.players[2].score);
  assert.throws(() => draw(g, 1));
  assert.throws(() => play(g, 1, []));
  checkPack(g);
});

test("a view exposes own hand, public plays and counts only", () => {
  const g = startGame([-1, 0], random());
  draw(g, 0);
  const v = viewGame(g, 1);
  assert.deepEqual(v.hand, g.players[1].hand);
  assert.equal(v.players[0].count, 8);
  assert.equal("hand" in v.players[0], false);
  assert.equal("piles" in v, false);
  assert.equal("deck" in v, false);
  assert.deepEqual(v.events, [{ kind: "draw", actor: 0, id: 1 }]);
});

test("seeded bot matches from 2 to 6 players terminate with all 52 cards accounted for", () => {
  for (let n = 2; n <= 6; n++)
    for (let seed = 0; seed < 100; seed++) {
      const rng = random(1 + seed * 100 + n);
      const g = startGame(Array(n).fill(0), rng);
      let steps = 0;
      while (g.phase !== "finished") {
        assert.ok(++steps < 300);
        const move = chooseMove(
          viewGame(g, g.turn),
          steps % 3 ? "clever" : "relaxed",
          rng,
        );
        if (move.type === "draw") draw(g, g.turn, rng);
        else play(g, g.turn, move.plays, rng);
        checkPack(g);
      }
      assert.ok(g.winner !== null && g.contenders.includes(g.winner));
      const winner = g.players[g.winner];
      assert.equal(winner.hand.length, 0);
      for (const i of g.contenders)
        if (i !== g.winner) assert.ok(g.players[i].score < winner.score);
    }
});
