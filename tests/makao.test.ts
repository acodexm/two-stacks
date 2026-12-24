import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cardName,
  face,
  FIRST_JOKER,
  isJoker,
  rank,
  RANKS,
} from "../game/cards";
import {
  canLead,
  DEFAULT_MAKAO,
  FACES,
  moveMakao,
  startMakao,
  viewMakao,
  type MakaoGame,
  type MakaoPlay,
} from "../game/makao";
import { chooseMakaoMove } from "../game/makao-bot";
import { labels } from "../i18n/messages";

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function id(name: string) {
  if (name.startsWith("*")) return FIRST_JOKER + Number(name.slice(1));
  const r = RANKS.findIndex((r) => r === name.slice(0, -1));
  const s = "SHCD".indexOf(name.at(-1)!);
  assert.ok(r !== -1 && s !== -1, "Invalid card " + name);
  return s * 13 + r;
}
const list = (cards: string) => cards.split(" ").map(id);
function deal(top: string, ...hands: string[]) {
  const g = startMakao(
    hands.length,
    { ...DEFAULT_MAKAO, jokers: true },
    () => 0,
  );
  g.players.forEach((p, i) => (p.hand = list(hands[i])));
  g.pile = [(g.top = id(top))];
  const used = [g.top, ...g.players.flatMap((p) => p.hand)];
  assert.equal(used.length, new Set(used).size);
  g.deck = [...FACES, 104, 105, 106].filter((c) => !used.includes(c));
  return g;
}
function play(g: MakaoGame, names: string, options: Partial<MakaoPlay> = {}) {
  moveMakao(g, g.turn, {
    type: "makaoPlay",
    cards: names.split(" ").map((name) => {
      const [card, as] = name.split("=");
      return as ? { card: id(card), as: id(as) } : { card: id(card) };
    }),
    ...options,
  });
}
function putOnDeck(g: MakaoGame, name: string) {
  const card = id(name);
  assert.ok(g.deck.includes(card));
  g.deck = [...g.deck.filter((c) => c !== card), card];
}
const draw = (g: MakaoGame) => moveMakao(g, g.turn, { type: "draw" });
const pass = (g: MakaoGame) => moveMakao(g, g.turn, { type: "pass" });
function checkCards(g: MakaoGame, packs: number, jokers: boolean) {
  const all = [...g.deck, ...g.pile, ...g.players.flatMap((p) => p.hand)];
  assert.equal(new Set(all).size, all.length);
  assert.equal(all.length, packs * (jokers ? 55 : 52));
  assert.equal(all.filter(isJoker).length, jokers ? 3 * packs : 0);
  for (const card of all)
    assert.ok(
      card >= 0 &&
        (card < packs * 52 ||
          (jokers && isJoker(card) && card < FIRST_JOKER + 3 * packs)),
    );
  assert.ok(g.pile.length);
  if (!isJoker(g.pile.at(-1)!)) assert.equal(face(g.pile.at(-1)!), g.top);
}

test("five per player, a neutral opener, and exactly three optional jokers per pack", () => {
  for (const n of [1, 7]) assert.throws(() => startMakao(n), /2 to 6/);
  for (const n of [2, 3, 4, 5, 6])
    for (const jokers of [false, true]) {
      const packs = n <= 4 ? 1 : 2;
      for (let seed = 0; seed < 30; seed++) {
        const g = startMakao(n, { ...DEFAULT_MAKAO, jokers }, random(seed));
        assert.ok(g.players.every((p) => p.hand.length === 5 && !p.skip));
        assert.ok(
          rank(g.top) >= 4 && rank(g.top) <= 9 && !isJoker(g.pile.at(-1)!),
        );
        assert.equal(g.effect, null);
        assert.equal(g.queenBlocks, false);
        assert.equal(g.stopMakao, false);
        checkCards(g, packs, jokers);
        const view = viewMakao(g, 0);
        assert.equal("pile" in view || "deck" in view, false);
        assert.equal("hand" in view.players[1], false);
        assert.deepEqual(view.hand, g.players[0].hand);
      }
    }
  for (const c of FACES) {
    assert.equal(cardName(c + 52), cardName(c));
    assert.equal(labels.pl.cardName(c + 52), labels.pl.cardName(c));
  }
  assert.equal(cardName(109), "Joker");
});

test("reject illegal moves atomically, play by rank or suit and on either side of a queen", () => {
  const g = deal("7S", "7H 8C 2D QS 9D", "9H JD 7D");
  const before = structuredClone(g);
  assert.throws(() => moveMakao(g, 1, { type: "draw" }), /your turn/);
  assert.throws(() => play(g, "7H", { cards: [] }));
  assert.throws(() => play(g, "7H 8C"));
  assert.throws(() => play(g, "7H 7H 7H"));
  assert.throws(() => play(g, "7H 8C 2D"));
  assert.throws(() => play(g, "7H", { call: true }));
  assert.throws(() => play(g, "7H", { stop: true }));
  assert.throws(() => play(g, "7H", { suit: 2 }));
  assert.throws(() => play(g, "7H", { demand: 9 }));
  assert.throws(() => play(g, "7H=KS"));
  assert.throws(() => play(g, "7D"));
  assert.throws(() => play(g, "8C"));
  assert.throws(() => pass(g));
  assert.deepEqual(g, before);
  play(g, "7H");
  play(g, "9H");
  play(g, "QS");
  play(g, "JD", { demand: 9 });
  assert.equal(g.top, id("JD"));
});

test("sets lead with a match, end on the chosen suit, and win immediately", () => {
  const g = deal("5S", "8D 8H 8S 8C", "4S 3C");
  assert.throws(() => play(g, "8D 8H 8S"));
  play(g, "8S 8H 8C 8D");
  assert.equal(g.top, id("8D"));
  assert.equal(g.winner, 0);
  assert.equal(g.phase, "finished");
  assert.equal(g.events.at(-1)?.kind, "win");
  assert.throws(() => draw(g), /over/);
  checkCards(g, 1, true);
  const two = deal("6D", "6C 6H 6S 4S", "QC 9S");
  play(two, "6C 6S 6H", { call: true });
  assert.equal(two.top, id("6H"));
  assert.equal(two.missed, null);
});

test("three 2s add six, a pair of 3s adds six more, and the last suit governs defense", () => {
  const g = deal("6H", "2C 2H 2S 7C 9D", "3S 3C 9C 8D", "8H 7D");
  assert.throws(() => play(g, "2C 2H 2S"));
  play(g, "2H 2C 2S");
  assert.deepEqual(g.effect, { kind: "attack", count: 6, source: id("2S") });
  assert.equal(g.turn, 1);
  assert.throws(() => play(g, "3C 3S"));
  play(g, "3S 3C");
  assert.deepEqual(g.effect, { kind: "attack", count: 12, source: id("3C") });
  assert.equal(g.top, id("3C"));
  putOnDeck(g, "2D");
  draw(g);
  assert.equal(g.players[2].hand.length, 14);
  assert.equal(g.effect, null);
  checkCards(g, 1, true);
});

test("bots can call Makao on a pair and finish with more than four matching cards", () => {
  for (const difficulty of ["relaxed", "clever"] as const) {
    const g = deal("8H", "5H 5D 6C", "5S 5C *0 *1 *2");
    g.stopMakao = true;
    const pick = () => chooseMakaoMove(viewMakao(g, g.turn), difficulty);
    const pair = pick();
    assert.equal(pair.type, "makaoPlay");
    assert.deepEqual(pair.cards, [{ card: id("5H") }, { card: id("5D") }]);
    assert.ok(pair.call);
    moveMakao(g, 0, pair);
    assert.equal(g.missed, null);
    moveMakao(g, 1, pick());
    assert.equal(g.winner, 1);
    checkCards(g, 1, true);
  }
});

test("a voluntary draw can only be followed by the new matching card or a pass", () => {
  const g = deal("6C", "8C 6D", "4C 9C");
  putOnDeck(g, "6H");
  draw(g);
  assert.ok(g.drew && g.turn === 0);
  assert.throws(() => draw(g));
  assert.throws(() => play(g, "8C"));
  assert.throws(() => play(g, "6H 6D"), /card you drew/);
  assert.deepEqual(viewMakao(g, 1).events, [
    { id: 1, kind: "draw", actor: 0, count: 1, penalty: false },
  ]);
  play(g, "6H");
  assert.ok(!g.drew);
  putOnDeck(g, "9H");
  draw(g);
  pass(g);
  assert.equal(g.turn, 0);
  putOnDeck(g, "2D");
  draw(g);
  assert.equal(g.turn, 1);
  assert.equal(g.drew, false);
  assert.ok(g.players[0].hand.includes(id("2D")));
});

test("the first attack draw can counter a 3♥ or cancel it with an enabled safe queen", () => {
  for (const [first, response, total] of [
    ["2H", "2H", 5],
    ["3S", "3S", 6],
    ["KH", "KH", 8],
    ["*0", "*0=2H", 5],
    ["QS", "QS", 0],
    ["*0", "*0=QS", 0],
  ] as const) {
    const g = deal("6H", "3H 9D", "7D 8C", "9S 4D");
    g.queenBlocks = total === 0;
    play(g, "3H");
    putOnDeck(g, first);
    draw(g);
    assert.equal(g.turn, 1);
    assert.ok(g.drew);
    assert.deepEqual(g.players[1].hand, list("7D 8C " + first));
    assert.deepEqual(g.effect, { kind: "attack", count: 3, source: id("3H") });
    if (first === "*0") assert.throws(() => play(g, "*0=9H"), /match/);
    play(g, response);
    assert.equal(g.turn, 2);
    assert.equal(g.drew, false);
    assert.deepEqual(g.players[1].hand, list("7D 8C"));
    assert.deepEqual(
      g.effect,
      total ? { kind: "attack", count: total, source: g.top } : null,
    );
    checkCards(g, 1, true);
  }
});

test("a failed first defense draws the entire attack once, even if the second card fits", () => {
  for (const first of ["9H", "2C", "QS", "QH", "KS"]) {
    const g = deal("6H", "3H 8C", "7C 5D");
    play(g, "3H");
    for (const c of ["*1", "2H", first]) putOnDeck(g, c);
    draw(g);
    assert.deepEqual(g.players[1].hand, list("7C 5D " + first + " 2H *1"));
    assert.equal(g.turn, 0);
    assert.equal(g.drew, false);
    assert.equal(g.effect, null);
    assert.deepEqual(g.events.slice(1), [
      { kind: "draw", actor: 1, count: 3, penalty: false, id: 2 },
    ]);
    checkCards(g, 1, true);
  }
});

test("a rescue must lead and can take matching cards and jokers with it", () => {
  const g = deal("6H", "3H 9D", "2S 2C *0 8D");
  play(g, "3H");
  putOnDeck(g, "2H");
  draw(g);
  assert.throws(() => play(g, "2S 2H"), /card you drew/);
  assert.throws(() => play(g, "2H 8D"), /match/);
  assert.throws(() => play(g, "2H 2C", { call: true }), /one card/);
  play(g, "2H 2S *0=2D 2C", { call: true });
  assert.deepEqual(g.effect, { kind: "attack", count: 11, source: id("2C") });
  assert.deepEqual(g.players[1].hand, list("8D"));
  checkCards(g, 1, true);
});

test("a bot can go out by combining a drawn joker with its threes", () => {
  const g = deal("6H", "2H 9D", "3S 3C");
  play(g, "2H");
  putOnDeck(g, "*0");
  draw(g);
  moveMakao(g, 1, chooseMakaoMove(viewMakao(g, 1), "clever"));
  assert.equal(g.winner, 1);
  assert.deepEqual(g.effect, { kind: "attack", count: 11, source: id("3C") });
  checkCards(g, 1, true);
});

test("declining a drawn defense takes only the balance of a stacked attack", () => {
  const g = deal("6H", "2H 3S 3C", "3H 9D");
  g.stopMakao = true;
  play(g, "2H");
  play(g, "3H");
  assert.throws(() => pass(g), /draw first/);
  putOnDeck(g, "3D");
  draw(g);
  assert.equal(g.missed, 1);
  const pending = structuredClone(g);
  assert.throws(() => draw(g), /cannot draw/);
  assert.throws(() => play(g, "3S"), /card you drew/);
  assert.throws(() => play(g, "3S 3D"), /card you drew/);
  assert.deepEqual(g, pending);
  pass(g);
  assert.equal(g.missed, null);
  assert.equal(g.players[0].hand.length, 7);
  assert.equal(g.turn, 1);
  assert.equal(g.drew, false);
  assert.equal(g.effect, null);
  assert.deepEqual(
    g.events.filter((e) => e.kind === "draw").map((e) => e.count),
    [1, 4],
  );
  checkCards(g, 1, true);
});

test("a bot can defend a king with its first draw after a reshuffle", () => {
  const g = deal("6S", "KS 8D", "8H 4C", "9C 7D");
  putOnDeck(g, "2S");
  const counter = g.deck.pop()!;
  g.players[1].hand.push(...g.deck.splice(0));
  g.pile.unshift(counter);
  moveMakao(g, 0, { type: "makaoPlay", cards: [{ card: id("KS") }] }, () => 0);
  assert.ok(g.events.some((e) => e.kind === "recycle"));
  assert.equal(g.turn, 2);
  const bot = () => chooseMakaoMove(viewMakao(g, 2), "clever");
  moveMakao(g, 2, bot());
  assert.equal(g.turn, 2);
  assert.ok(g.drew);
  assert.equal(g.players[2].hand.at(-1), counter);
  moveMakao(g, 2, bot());
  assert.deepEqual(g.effect, { kind: "attack", count: 7, source: counter });
  assert.equal(g.turn, 0);
  checkCards(g, 1, true);
});

test("attacks accumulate by rank and suit, including a suited 3 on an attacking king", () => {
  const g = deal("6C", "2C 3H 9D", "2H 5D", "KH 3C 7C");
  play(g, "2C");
  play(g, "2H");
  assert.throws(() => play(g, "3C"));
  play(g, "KH");
  assert.deepEqual(g.effect, { kind: "attack", count: 9, source: id("KH") });
  play(g, "3H");
  assert.equal(g.turn, 1);
  assert.deepEqual(g.effect, { kind: "attack", count: 12, source: id("3H") });
  putOnDeck(g, "8D");
  draw(g);
  assert.equal(g.players[1].hand.length, 13);
  assert.equal(g.effect, null);
  assert.equal(g.turn, 2);
  checkCards(g, 1, true);
  const plain = deal("6C", "KC KS", "KD 4D");
  play(plain, "KC");
  assert.equal(plain.effect, null);
  play(plain, "KD");
  assert.equal(plain.effect, null);
});

test("ordinary kings cannot cover an attacking king within a set or in defense", () => {
  for (const king of ["KH", "KS"]) {
    const g = deal("QH", king + " KC KD *0 8D", "7S *1");
    for (const cover of ["KC", "KD", "*0=KC", "*0=KD"])
      assert.throws(() => play(g, king + " " + cover), /match/);
    assert.throws(() => play(g, "KC *0=" + king + " KD"), /match/);
    play(g, "KC KD " + king);
    assert.deepEqual(g.effect, { kind: "attack", count: 5, source: id(king) });
    assert.throws(() => play(g, "*1=KD"), /match/);
    assert.throws(() => play(g, "*1=KC"), /match/);
    checkCards(g, 1, true);
  }
});

test("K♠ counters K♥ and a joker as K♠ can keep the attack going backwards", () => {
  const g = deal("6H", "KH *0 8D", "KS 7C 9C", "3S 6S 9D");
  play(g, "KH");
  assert.equal(g.turn, 1);
  play(g, "KS");
  assert.equal(g.turn, 0);
  assert.deepEqual(g.effect, { kind: "attack", count: 10, source: id("KS") });
  assert.throws(() => play(g, "*0=KH"), /match/);
  play(g, "*0=KS");
  assert.equal(g.turn, 2);
  assert.deepEqual(g.effect, { kind: "attack", count: 15, source: id("KS") });
  play(g, "3S");
  assert.equal(g.turn, 0);
  assert.deepEqual(g.effect, { kind: "attack", count: 18, source: id("3S") });
  checkCards(g, 1, true);
});

test("a bot can send a king attack backwards with a first-drawn K♠ or joker", () => {
  for (const first of ["KS", "*0"]) {
    const g = deal("6H", "KH 8C", "8D 5C", "2S 7S");
    play(g, "KH");
    putOnDeck(g, first);
    draw(g);
    assert.ok(g.drew);
    assert.equal(g.turn, 1);
    const reply = chooseMakaoMove(viewMakao(g, 1), "clever", () => 0);
    moveMakao(g, 1, reply);
    assert.equal(g.turn, 0);
    assert.deepEqual(g.effect, { kind: "attack", count: 10, source: id("KS") });
    assert.equal(g.pile.at(-1), id(first));
    checkCards(g, 1, true);
  }
});

test("king of spades targets the preceding player, who can send the attack back", () => {
  const g = deal("6S", "KS 8D", "2C 8C", "KH 3S 9C");
  play(g, "KS");
  assert.equal(g.turn, 2);
  assert.throws(() => play(g, "KH"));
  play(g, "3S");
  assert.equal(g.turn, 0);
  putOnDeck(g, "7H");
  draw(g);
  assert.equal(g.players[0].hand.length, 9);
  assert.equal(g.turn, 1);
});

test("only an enabled Q♠ cancels all of a 2, 3 or king attack, including a chain", () => {
  for (const lead of ["2H", "3H", "KH", "KS"]) {
    const g = deal(lead === "KS" ? "6S" : "6H", lead + " 8C", "QS QH 3D");
    play(g, lead);
    assert.throws(() => play(g, "QS"));
    g.queenBlocks = true;
    assert.throws(() => play(g, "QH"));
    play(g, "QS");
    assert.equal(g.effect, null);
    assert.equal(g.players[1].hand.length, 2);
    play(g, "8C");
    assert.equal(g.winner, 0);
  }
  const chain = deal("6H", "2H QS 8D", "3H QD");
  chain.queenBlocks = true;
  play(chain, "2H");
  play(chain, "3H");
  play(chain, "QS");
  assert.equal(chain.effect, null);
});

test("stacked fours pause for the right number of turns and protect paused players", () => {
  const g = deal("7H", "4H 2C 8D", "4C 7C 9D", "QS 8H");
  g.queenBlocks = true;
  play(g, "4H");
  play(g, "4C");
  assert.throws(() => play(g, "QS"));
  assert.throws(() => draw(g));
  pass(g);
  assert.equal(g.players[2].skip, 1);
  assert.equal(g.turn, 0);
  play(g, "2C");
  putOnDeck(g, "7D");
  draw(g);
  assert.equal(g.turn, 0);
  assert.equal(g.players[2].skip, 0);
  assert.equal(g.players[2].hand.length, 2);
  assert.equal(g.events.filter((e) => e.kind === "skip").length, 2);
});

test("jack demands last through the requester and can only be changed on a jack", () => {
  const g = deal("6C", "JC 9S 7S", "JH 9H 8C", "9D JD QS 8S");
  assert.throws(() => play(g, "JC"));
  assert.throws(() => play(g, "JC", { demand: 4 }));
  play(g, "JC", { demand: 7 });
  play(g, "JH", { demand: 9 });
  assert.throws(() => draw(g));
  assert.throws(() => play(g, "QS"));
  play(g, "9D");
  assert.ok(!canLead(g, id("JS")));
  play(g, "9S");
  assert.ok(g.effect);
  play(g, "9H");
  assert.equal(g.effect, null);
  const drawOnly = deal("6C", "JC 5H", "9H 6S");
  play(drawOnly, "JC", { demand: 10 });
  putOnDeck(drawOnly, "5D");
  draw(drawOnly);
  assert.ok(drawOnly.effect);
  putOnDeck(drawOnly, "8C");
  draw(drawOnly);
  assert.equal(drawOnly.effect, null);
});

test("ace sets the suit, including its original suit, until a matching play or another ace", () => {
  const g = deal("6C", "AC 9D 7S", "AS 9C 8H");
  assert.throws(() => play(g, "AC"));
  play(g, "AC", { suit: 1 });
  assert.throws(() => play(g, "9C"));
  play(g, "AS", { suit: 0 });
  assert.throws(() => play(g, "9D"));
  play(g, "7S");
  assert.equal(g.effect, null);
});

test("every joker face is possible, including functional cards, with physical IDs preserved", () => {
  for (const as of FACES) {
    const g = deal("QH", "*0 9H", "6H 3S");
    assert.throws(() => play(g, "*0"));
    assert.throws(() => play(g, "*0", { cards: [{ card: 104, as: 52 }] }));
    moveMakao(g, 0, {
      type: "makaoPlay",
      cards: [{ card: 104, as }],
      demand: rank(as) === 10 ? 7 : undefined,
      suit: rank(as) === 0 ? 2 : undefined,
    });
    const v = viewMakao(g, 1);
    assert.equal(v.top, as);
    assert.equal(v.wildTop, true);
    assert.equal(g.pile.at(-1), 104);
    checkCards(g, 1, true);
  }
  const g = deal("6H", "3H 9H", "*0 7S");
  play(g, "3H");
  assert.throws(() => play(g, "*0=4S"));
  assert.throws(() => play(g, "*0=QS"));
  g.queenBlocks = true;
  play(g, "*0=QS");
  assert.equal(g.effect, null);
  const set = deal("6H", "*0 8C *1", "5H 4S");
  play(set, "*0=8H 8C *1=8S");
  assert.equal(set.winner, 0);
});

test("Stop Makao is off by default, even if an old game recorded a missed call", () => {
  const g = deal("6H", "8H 9D", "8C 3H");
  play(g, "8H");
  assert.equal(g.missed, null);
  g.missed = 0;
  const before = structuredClone(g);
  assert.throws(() => play(g, "8C", { stop: true }), /no missed/);
  assert.deepEqual(g, before);
  play(g, "8C", { call: true });
  assert.equal(g.players[0].hand.length, 1);
  assert.equal(g.missed, null);
});

test("a missed call is punishable on the next play only, including after a playable draw", () => {
  const g = deal("6H", "8H 9D", "8C 3H 9S", "KC 5D");
  g.stopMakao = true;
  play(g, "8H");
  assert.equal(g.missed, 0);
  for (const difficulty of ["clever", "relaxed"] as const) {
    const bot = chooseMakaoMove(viewMakao(g, 1), difficulty);
    assert.equal(bot.type, "makaoPlay");
    assert.ok(!bot.stop);
  }
  putOnDeck(g, "8S");
  draw(g);
  play(g, "8S", { stop: true });
  assert.equal(g.players[0].hand.length, 6);
  assert.equal(g.missed, null);
  assert.throws(() => play(g, "KC", { stop: true }));
  const declared = deal("6H", "8H 9D", "8C 3H");
  declared.stopMakao = true;
  play(declared, "8H", { call: true });
  assert.throws(() => play(declared, "8C", { stop: true }));
  play(declared, "8C");
  putOnDeck(declared, "9S");
  draw(declared);
  assert.equal(declared.missed, null);
});

test("recycling keeps the declared joker on top and never duplicates unavailable cards", () => {
  const g = deal("6H", "*0 3H", "8D 4C");
  g.pile.unshift(...g.deck.splice(0));
  play(g, "*0=KH");
  assert.deepEqual(g.pile, [104]);
  assert.equal(g.top, id("KH"));
  assert.ok(g.events.some((e) => e.kind === "recycle"));
  putOnDeck(g, "7D");
  draw(g);
  assert.equal(g.players[1].hand.length, 7);
  checkCards(g, 1, true);
  g.players[0].hand.push(...g.deck.splice(0));
  draw(g);
  assert.equal(g.turn, 1);
  checkCards(g, 1, true);
});

test("bot games finish at every table size with every combination of house rules", () => {
  for (const jokers of [false, true])
    for (const queenBlocks of [false, true])
      for (let n = 2; n <= 6; n++)
        for (let seed = 1; seed <= 30; seed++) {
          const rng = random(seed * 200 + n);
          const g = startMakao(
            n,
            { ...DEFAULT_MAKAO, jokers, queenBlocks },
            rng,
          );
          let steps = 0;
          while (g.phase === "play") {
            assert.ok(
              ++steps < 1000,
              JSON.stringify({ n, seed, jokers, queenBlocks }),
            );
            const move = chooseMakaoMove(
              viewMakao(g, g.turn),
              steps % 2 ? "clever" : "relaxed",
              rng,
            );
            moveMakao(g, g.turn, move, rng);
            checkCards(g, n <= 4 ? 1 : 2, jokers);
            assert.equal(g.missed, null);
            assert.ok(g.events.length <= 50);
            assert.ok(g.players[g.turn].skip === 0);
          }
          assert.equal(g.players.filter((p) => p.hand.length === 0).length, 1);
          assert.equal(g.players[g.winner!].hand.length, 0);
        }
});
