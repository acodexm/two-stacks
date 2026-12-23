import assert from "node:assert/strict";
import { test } from "node:test";
import { commandSchema } from "../server/validation";
import { execute, ROOM_LIFETIME, type Store } from "../server/service";
import { TableError, type Room } from "../server/room";
import { DEFAULT_MAKAO, FACES } from "../game/makao";
import type { Action, Command, GameRules, TableView } from "../game/protocol";

class MemoryStore implements Store {
  entries = new Map<string, { room: Room; version: number; expires: number }>();
  async expire(now: number) {
    for (const [k, v] of this.entries)
      if (now >= v.expires) this.entries.delete(k);
  }
  async insert(room: Room, expires: number) {
    if (this.entries.has(room.code)) return false;
    this.entries.set(room.code, {
      room: structuredClone(room),
      version: 1,
      expires,
    });
    return true;
  }
  async read(code: string, now: number) {
    const row = this.entries.get(code);
    return row && now < row.expires ? structuredClone(row) : null;
  }
  async replace(
    code: string,
    version: number,
    room: Room | null,
    expires: number,
  ) {
    if (version !== this.entries.get(code)?.version) return false;
    if (room)
      this.entries.set(code, {
        room: structuredClone(room),
        version: version + 1,
        expires,
      });
    else this.entries.delete(code);
    return true;
  }
}

const key = (n: number) => String(n).padStart(32, "0");
const create: Extract<Command, { type: "create" }> = {
  type: "create",
  key: key(1),
  avatar: 0,
  name: "Pip",
  mode: "friends",
  bots: 0,
  difficulty: "clever",
};
const join = (code: string, num: number) => ({
  type: "join" as const,
  code,
  key: key(num),
  avatar: 1,
  name: "Guest " + num,
});
const sync = (code: string, num: number) => ({
  type: "sync" as const,
  code,
  key: key(num),
});
const leave = (code: string, num: number) => ({
  type: "leave" as const,
  code,
  key: key(num),
});
const act = (t: TableView, num: number, action: Action) => ({
  type: "act" as const,
  code: t.code,
  key: key(num),
  revision: t.revision,
  action,
});

async function setup(rules?: GameRules) {
  const store = new MemoryStore();
  const req = async (command: Command, now = 0) =>
    (await execute(store, commandSchema.parse(command), now, () => 0))!;
  const host = await req({ ...create, rules });
  const guest = await req(join(host.code, 2));
  return { store, req, host, guest, code: host.code };
}

test("validate names and opaque seat keys, normalize spaces, reject malformed moves", () => {
  const normalized = commandSchema.parse({ ...create, name: "  Zoë   W.  " });
  assert.equal(normalized.type === "create" && normalized.name, "Zoë W.");
  for (const name of ["", "  ", "<b>Joe</b>", "a".repeat(17), "a\u200b"]) {
    assert.equal(commandSchema.safeParse({ ...create, name }).success, false);
  }
  assert.equal(
    commandSchema.safeParse({ ...create, key: "abc" }).success,
    false,
  );
  assert.equal(commandSchema.safeParse({ ...create, bots: 6 }).success, false);
  assert.equal(
    commandSchema.safeParse({
      type: "act",
      key: key(1),
      code: "ABCDEF",
      revision: 0,
      action: { type: "play", plays: [{ stack: 0, card: 52 }] },
    }).success,
    false,
  );
});

test("lobby is private, names are unique in a room and retrying a join is idempotent", async () => {
  const { req, host, guest, code } = await setup();
  assert.equal(guest.me, 1);
  assert.equal(guest.seats.length, 2);
  assert.equal(guest.game, null);
  assert.equal(JSON.stringify(guest).includes(key(1)), false);
  assert.deepEqual(await req(join(code, 2)), guest);
  await assert.rejects(
    req({ ...join(code, 4), name: "  pIP " }),
    /name is taken/,
  );
  await assert.rejects(req(sync(code, 3)), /no longer/);
  await assert.rejects(req(act(guest, 2, { type: "deal" })), /Only the host/);
  await assert.rejects(req(act(host, 1, { type: "deal" })), /has changed/);
  const start = await req(act(guest, 1, { type: "deal" }));
  assert.equal(start.game?.players[1].count, 6);
  assert.equal(start.game?.hand.length, 6);
  const second = await req(sync(code, 2));
  assert.equal(
    second.game?.hand.some((c) => start.game!.hand.includes(c)),
    false,
  );
  await assert.rejects(req(join(code, 3)), /already playing/);
  assert.deepEqual(await req(join(code, 2)), second);
  await assert.rejects(
    req(act(start, 1, { type: "deal" })),
    /Finish this round/,
  );
});

test("simultaneous joins do not overwrite seats or exceed six", async () => {
  const { req, code } = await setup();
  const results = await Promise.allSettled(
    [3, 4, 5, 6, 7].map((n) => req(join(code, n))),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 4);
  const room = await req(sync(code, 1));
  assert.equal(room.seats.length, 6);
  assert.equal(new Set(room.seats.map((s) => s.name)).size, 6);
  await assert.rejects(req(act(room, 1, { type: "addBot" })), /All six/);
});

test("two simultaneous requests for the same name grant exactly one seat", async () => {
  const { req, code } = await setup();
  const results = await Promise.allSettled(
    [3, 4].map((n) => req({ ...join(code, n), name: "Sky" })),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal((await req(sync(code, 1))).seats.length, 3);
});

test("double-tap draws, out-of-turn play and stale retries do not mutate a second time", async () => {
  const { req, guest, code } = await setup();
  const t = await req(act(guest, 1, { type: "deal" }));
  await assert.rejects(req(act(t, 2, { type: "draw" })), /your turn/);
  const pair = await Promise.allSettled(
    [0, 1].map(() => req(act(t, 1, { type: "draw" }))),
  );
  assert.equal(pair.filter((r) => r.status === "fulfilled").length, 1);
  const fresh = await req(sync(code, 1));
  assert.equal(fresh.game!.hand.length, 8);
  assert.equal(fresh.game!.deckCount, t.game!.deckCount - 2);
  await assert.rejects(req(act(fresh, 1, { type: "draw" })), /already drew/);
  const [a, b] = fresh.game!.hand;
  const move = act(fresh, 1, {
    type: "play",
    plays: [
      { card: a, stack: 1 },
      { card: b, stack: 0 },
    ],
  });
  const next = await req(move);
  await assert.rejects(
    req(move),
    (e: unknown) => e instanceof TableError && e.kind === "stale",
  );
  assert.equal(next.game?.kind, "stacks");
  assert.deepEqual(next.game.tops, [b, a]);
  assert.equal((await req(sync(code, 2))).game!.turn, 1);
});

test("lobby removals keep the host index accurate and the final leave closes the table", async () => {
  const { req, guest, code } = await setup();
  const withBot = await req(act(guest, 1, { type: "addBot" }));
  assert.ok(withBot.seats[2].bot);
  assert.ok(withBot.seats[2].name !== "Pip");
  const noGuest = await req(act(withBot, 1, { type: "remove", seat: 1 }));
  assert.equal(noGuest.seats.length, 2);
  await assert.rejects(req(sync(code, 2)), /no longer/);
  await req(join(code, 3));
  await req(leave(code, 1));
  const nextHost = await req(sync(code, 3));
  assert.equal(nextHost.host, 1);
  await req(act(nextHost, 3, { type: "remove", seat: 0 }));
  assert.equal((await req(sync(code, 3))).host, 0);
  await req(leave(code, 3));
  await assert.rejects(req(sync(code, 3)), /not found/);
});

test("away status, temporary substitute, reconnection and permanent handoff", async () => {
  const { req, guest, code } = await setup();
  await req(act(guest, 1, { type: "deal" }));
  const waiting = await req(sync(code, 2), 35000);
  assert.equal(waiting.game!.turn, 0);
  assert.equal(waiting.seats[0].away, true);
  const continued = await req(sync(code, 2), 61000);
  assert.equal(continued.host, 1);
  assert.equal(continued.game!.sequence >= 1, true);
  assert.equal(continued.seats[0].bot, false);
  const reconnected = await req(sync(code, 1), 62500);
  assert.equal(reconnected.me, 0);
  assert.equal(reconnected.seats[0].away, false);
  await req(leave(code, 2), 63000);
  const next = await req(sync(code, 1), 64000);
  assert.equal(next.host, 0);
  assert.equal(next.seats[1].bot, true);
  await assert.rejects(req(sync(code, 2), 65000), /no longer/);
});

test("solo three-way -9 tie deals the human in and waits for their play", async () => {
  const store = new MemoryStore();
  const req = async (command: Command, now: number) =>
    (await execute(store, commandSchema.parse(command), now, () => 0))!;
  const { code } = await req({ ...create, mode: "solo", bots: 2 }, 0);
  const game = store.entries.get(code)!.room.game!;
  assert.equal(game.kind, "stacks");
  game.turn = 1;
  game.players.forEach((p, i) => {
    p.score = -9;
    const rank = (i + 2) % 3;
    p.hand = [rank, rank + 13];
  });
  game.piles = [[12], [25]];
  game.deck = Array.from({ length: 26 }, (_, i) => i + 26);
  const poll = (now: number) => req(sync(code, 1), now);
  await poll(3000);
  let t = await poll(6000);
  assert.equal(t.game?.turn, 0);
  t = await req(
    act(t, 1, {
      type: "play",
      plays: [
        { card: 2, stack: 0 },
        { card: 15, stack: 1 },
      ],
    }),
    7000,
  );
  assert.equal(t.game?.kind, "stacks");
  assert.deepEqual(t.game.contenders, [1, 2, 0]);
  assert.equal(t.game.hand.length, 2);
  assert.equal(t.game.phase, "tiebreak");
  assert.deepEqual(t.game.events.at(-1), {
    kind: "tie",
    actor: 1,
    level: 1,
    score: -9,
    players: [1, 2, 0],
    id: t.game.sequence,
  });
  await poll(10000);
  await poll(13000);
  const waiting = await poll(90000);
  assert.equal(waiting.game?.turn, 0);
  assert.equal(waiting.botWait, null);
  const played = await req(
    act(waiting, 1, {
      type: "play",
      plays: [{ card: t.game.hand[0], stack: 0 }],
    }),
    91000,
  );
  assert.equal(played.game?.hand.length, 1);
});

test("solo rooms deal immediately, disallow joins and respect bot delay", async () => {
  const store = new MemoryStore();
  const rng = () => 0.9;
  const solo = (await execute(
    store,
    { ...create, mode: "solo", bots: 5 },
    0,
    rng,
  ))!;
  assert.equal(solo.game!.turn, 5);
  assert.equal(solo.seats.length, 6);
  assert.equal(new Set(solo.seats.map((s) => s.name)).size, 6);
  assert.equal(solo.botWait, 1900);
  await assert.rejects(execute(store, join(solo.code, 2), 0), /solo/);
  const early = await execute(store, sync(solo.code, 1), 1899);
  assert.equal(early!.revision, solo.revision);
  const advanced = await execute(store, sync(solo.code, 1), 1900);
  assert.equal(advanced!.revision, solo.revision + 1);
});

test("the next round remembers wins and starts with the player most behind, then the host can reopen the lobby", async () => {
  const { req, guest, code, store } = await setup();
  let view = await req(act(guest, 1, { type: "deal" }));
  for (let round = 1; round <= 2; round++) {
    while (view.game!.phase !== "finished") {
      const current = view.game!.turn + 1;
      const game = (await req(sync(code, current))).game!;
      const [a, b] = game.hand;
      view = await req(
        act(view, current, {
          type: "play",
          plays:
            game.phase === "play"
              ? [
                  { stack: 0, card: a },
                  { stack: 1, card: b },
                ]
              : [{ stack: 0, card: a }],
        }),
      );
    }
    assert.equal(
      view.seats.reduce((total, s) => total + s.wins, 0),
      round,
    );
    if (round === 1) {
      assert.equal(view.game?.kind, "stacks");
      const previous = view.game.players.map((p) => p.score);
      view = await req(act(view, 1, { type: "deal" }));
      assert.equal(view.round, 2);
      assert.equal(previous[view.game!.turn], Math.min(...previous));
    }
  }
  const lobby = await req(act(view, 1, { type: "lobby" }));
  assert.equal(lobby.game, null);
  assert.equal(lobby.seats.length, 2);
  assert.equal(lobby.round, 0);
  assert.deepEqual(lobby.results, []);
  assert.ok(lobby.seats.every((s) => s.wins === 0));
  assert.equal(store.entries.size, 1);
});

test("default four rounds, validated count, and only the host can edit the lobby", async () => {
  const { req, guest, code } = await setup();
  assert.equal(guest.roundLimit, 4);
  assert.equal(guest.fillBots, false);
  for (const roundLimit of [-1, 0, 1.5, 21, "3", null]) {
    assert.equal(
      commandSchema.safeParse({ ...create, roundLimit }).success,
      false,
    );
    for (const type of ["setRounds", "deal"])
      assert.equal(
        commandSchema.safeParse({
          ...act(guest, 1, { type: "deal" }),
          action: { type, roundLimit },
        }).success,
        false,
      );
  }
  assert.equal(
    commandSchema.safeParse({ ...create, fillBots: "yes" }).success,
    false,
  );
  await assert.rejects(
    req(act(guest, 2, { type: "setRounds", roundLimit: 6 })),
    /host/,
  );
  await assert.rejects(
    req(act(guest, 2, { type: "setFillBots", enabled: true })),
    /host/,
  );
  const changed = await req(
    act(guest, 1, { type: "setRounds", roundLimit: 20 }),
  );
  assert.equal((await req(sync(code, 2))).roundLimit, 20);
  await assert.rejects(
    req(act(changed, 2, { type: "deal", roundLimit: 13 })),
    /host/,
  );
  const dealt = await req(act(changed, 1, { type: "deal", roundLimit: 13 }));
  assert.equal(dealt.seats.length, 2);
  assert.equal(dealt.roundLimit, 13);
  await assert.rejects(
    req(act(dealt, 1, { type: "deal", roundLimit: 8 })),
    /underway/,
  );
  assert.equal((await req(sync(code, 2))).roundLimit, 13);
  await assert.rejects(
    req(act(dealt, 1, { type: "setRounds", roundLimit: 4 })),
    /underway/,
  );
  await assert.rejects(
    req(act(dealt, 1, { type: "setFillBots", enabled: true })),
    /underway/,
  );
  await assert.rejects(req(act(dealt, 1, { type: "extraRound" })), /not tied/);
  await assert.rejects(req(act(dealt, 1, { type: "rematch" })), /Finish/);
});

test("auto-fill waits for the deal and frees only automatic seats on return to the lobby", async () => {
  const { req, guest, code } = await setup();
  let t = await req(act(guest, 1, { type: "setFillBots", enabled: true }));
  t = await req(act(t, 1, { type: "addBot" }));
  const manualBot = t.seats[2].name;
  t = await req(join(code, 3));
  assert.equal(t.fillBots, true);
  assert.equal(t.seats.length, 4);
  t = await req(act(t, 1, { type: "deal" }));
  assert.equal(t.seats.length, 6);
  assert.equal(t.seats.filter((s) => s.bot).length, 3);
  assert.equal(new Set(t.seats.map((s) => s.name)).size, 6);
  assert.equal(t.game!.deckCount, 14);
  for (let step = 0; step < 120; step++) {
    const now = step * 3000;
    for (const id of [1, 2, 3]) t = await req(sync(code, id), now);
    if (t.game!.phase === "finished") break;
    const idx = t.game!.turn;
    if (t.seats[idx].bot) continue;
    const id = [1, 2, 0, 3][idx];
    t = await req(sync(code, id), now);
    const [a, b] = t.game!.hand;
    t = await req(
      act(t, id, {
        type: "play",
        plays:
          t.game!.phase === "tiebreak"
            ? [{ stack: 0, card: a }]
            : [
                { stack: 0, card: a },
                { stack: 1, card: b },
              ],
      }),
      now,
    );
  }
  assert.equal(t.results.length, 1);
  const lobby = await req(act(t, 1, { type: "lobby" }), 125000);
  assert.equal(lobby.seats.length, 4);
  assert.equal(lobby.seats[2].name, manualBot);
  assert.equal(lobby.fillBots, true);
  assert.equal(lobby.round, 0);
  assert.deepEqual(lobby.results, []);
  assert.ok(lobby.seats.every((s) => s.wins === 0));
});

test("a host alone can opt into six seats at creation, and solo always respects the selected bot count", async () => {
  const store = new MemoryStore();
  const room = (await execute(store, {
    ...create,
    roundLimit: 1,
    fillBots: true,
  }))!;
  assert.equal(room.seats.length, 1);
  const dealt = (await execute(store, act(room, 1, { type: "deal" })))!;
  assert.equal(dealt.roundLimit, 1);
  assert.equal(dealt.seats.length, 6);
  assert.ok(dealt.seats.slice(1).every((s) => s.bot));
  const solo = (await execute(store, {
    ...create,
    mode: "solo",
    bots: 2,
    fillBots: true,
    roundLimit: 3,
  }))!;
  assert.equal(solo.seats.length, 3);
  assert.equal(solo.roundLimit, 3);
  assert.equal(solo.fillBots, false);
});

// Give the chosen player a decisive starting margin to test a specific
// match ordering. All hands are dealt and played through the normal API.
async function series(roundLimit: number, players = 2) {
  const { req, store, code, guest } = await setup();
  let table = guest;
  for (let id = 3; id <= players; id++) table = await req(join(code, id));
  table = await req(act(table, 1, { type: "setRounds", roundLimit }));
  async function finish(winner: number, penalty = 100, extra = false) {
    table = await req(act(table, 1, { type: extra ? "extraRound" : "deal" }));
    assert.equal(table.matchResult, null);
    assert.equal(table.game?.kind, "stacks");
    assert.ok(table.game.players.every((p) => p.count === 6 && p.score === 0));
    const game = store.entries.get(code)!.room.game!;
    assert.equal(game.kind, "stacks");
    game.players.forEach((p, i) => {
      if (i !== winner) p.score = -penalty;
    });
    while (table.game!.phase !== "finished") {
      const current = table.game!.turn + 1;
      const [a, b] = (await req(sync(code, current))).game!.hand;
      table = await req(
        act(table, current, {
          type: "play",
          plays: [
            { stack: 0, card: a },
            { stack: 1, card: b },
          ],
        }),
      );
    }
    assert.equal(table.results.at(-1)?.winner, winner);
    assert.equal(
      table.seats.reduce((n, s) => n + s.wins, 0),
      table.round,
    );
    return table;
  }
  return { finish, req, code };
}

test("a match counts round wins only, never adds penalties, and resets cleanly for a rematch", async () => {
  const { finish, req, code } = await series(3);
  const first = await finish(0);
  const second = await finish(0);
  assert.equal(
    second.matchResult,
    null,
    "play the chosen number even after a decisive lead",
  );
  const final = await finish(1, 1000);
  assert.deepEqual(final.results, [
    { round: 1, winner: 0 },
    { round: 2, winner: 0 },
    { round: 3, winner: 1 },
  ]);
  assert.deepEqual(
    final.seats.map((s) => s.wins),
    [2, 1],
  );
  assert.equal(final.game?.kind, "stacks");
  assert.ok(final.game.players[0].score < -900);
  assert.deepEqual(final.matchResult, { leaders: [0], offerExtra: false });
  assert.deepEqual((await req(sync(code, 2))).matchResult, final.matchResult);
  await assert.rejects(req(act(final, 1, { type: "deal" })), /complete/);
  await assert.rejects(req(act(final, 1, { type: "extraRound" })), /not tied/);
  await assert.rejects(req(act(final, 2, { type: "rematch" })), /host/);
  const reset = await req(act(final, 1, { type: "rematch" }));
  assert.equal(reset.round, 1);
  assert.equal(reset.roundLimit, 3);
  assert.equal(reset.match, first.match + 1);
  assert.deepEqual(
    reset.seats.map((s) => s.wins),
    [0, 0],
  );
  assert.deepEqual(reset.results, []);
  assert.equal(reset.matchResult, null);
});

test("a tied match offers full extra rounds for everyone as often as needed", async () => {
  const { finish, req } = await series(2, 3);
  await finish(0);
  const tied = await finish(1, 1000);
  assert.deepEqual(tied.matchResult, { leaders: [0, 1], offerExtra: true });
  await assert.rejects(req(act(tied, 2, { type: "extraRound" })), /host/);
  await assert.rejects(req(act(tied, 1, { type: "rematch" })), /Finish/);
  await assert.rejects(req(act(tied, 1, { type: "deal" })), /complete/);
  const again = await finish(2, 100, true);
  assert.equal(again.round, 3);
  assert.deepEqual(again.matchResult, { leaders: [0, 1, 2], offerExtra: true });
  const end = await finish(0, 100, true);
  assert.equal(end.round, 4);
  assert.equal(end.roundLimit, 2);
  assert.deepEqual(end.matchResult, { leaders: [0], offerExtra: false });
  assert.deepEqual(
    end.seats.map((s) => s.wins),
    [2, 1, 1],
  );
});

test("the host can accept a draw and stale requests cannot undo that decision", async () => {
  const { finish, req, code } = await series(2);
  await finish(0);
  const tied = await finish(1);
  await assert.rejects(req(act(tied, 2, { type: "finishDraw" })), /host/);
  const draw = await req(act(tied, 1, { type: "finishDraw" }));
  assert.deepEqual(draw.matchResult, { leaders: [0, 1], offerExtra: false });
  assert.deepEqual((await req(sync(code, 2))).matchResult, draw.matchResult);
  await assert.rejects(req(act(tied, 1, { type: "extraRound" })), /changed/);
  await assert.rejects(req(act(draw, 1, { type: "extraRound" })), /not tied/);
  assert.equal((await req(act(draw, 1, { type: "rematch" }))).round, 1);
});

test("unused rooms expire and room creation cleans them up", async () => {
  const { req, store, code } = await setup();
  await assert.rejects(req(sync(code, 1), ROOM_LIFETIME), /not found/);
  await req(create, ROOM_LIFETIME + 1);
  assert.equal(store.entries.size, 1);
});

test("Makao has opt-in rules, validates declarations and rejects cross-game moves", async () => {
  const request = commandSchema.parse({ ...create, rules: { kind: "makao" } });
  assert.equal(request.type, "create");
  assert.deepEqual(request.rules, {
    kind: "makao",
    jokers: false,
    queenBlocks: false,
    stopMakao: false,
  });
  for (const rules of [
    { kind: "makao", jokers: 3 },
    { kind: "makao", queenBlocks: "false" },
    { kind: "makao", stopMakao: "true" },
    { kind: "stacks", queenBlocks: true },
    { kind: "unknown" },
  ])
    assert.equal(commandSchema.safeParse({ ...create, rules }).success, false);
  const { req, guest } = await setup();
  const options = { ...DEFAULT_MAKAO, jokers: true, queenBlocks: true };
  await assert.rejects(
    req(act(guest, 1, { type: "setMakao", rules: options })),
    /different game/,
  );
  const t = await req(act(guest, 1, { type: "deal" }));
  await assert.rejects(
    req(act(t, 1, { type: "makaoPlay", cards: [{ card: 0 }] })),
    /different game/,
  );
  await assert.rejects(req(act(t, 1, { type: "pass" })), /different game/);
  for (const move of [
    { cards: [] },
    { cards: [{ card: 110 }] },
    { cards: [{ card: 104, as: 52 }] },
    { cards: [{ card: 104, as: 1.5 }] },
    { cards: [{ card: 0 }], suit: 4 },
    { cards: [{ card: 10 }], demand: 11 },
    { cards: [{ card: 11 }], call: "yes" },
  ]) {
    assert.equal(
      commandSchema.safeParse({
        ...act(t, 1, { type: "pass" }),
        action: { type: "makaoPlay", ...move },
      }).success,
      false,
    );
  }
  assert.ok(
    commandSchema.safeParse(
      act(t, 1, {
        type: "makaoPlay",
        cards: [{ card: 109, as: 51 }],
      }),
    ).success,
  );
});

test("the API allows a stack of all eight twos and six jokers in a two-deck room", async () => {
  const { req, code, store } = await setup({ ...DEFAULT_MAKAO, jokers: true });
  for (const seat of [3, 4, 5]) await req(join(code, seat));
  const t = await req(act(await req(sync(code, 1)), 1, { type: "deal" }));
  const game = store.entries.get(code)!.room.game!;
  assert.equal(game.kind, "makao");
  const twos = [1, 14, 27, 40, 53, 66, 79, 92];
  const jokers = [104, 105, 106, 107, 108, 109];
  game.turn = 0;
  game.pile = [(game.top = 6)];
  game.players[0].hand = [...twos, ...jokers, 7, 8];
  game.deck = Array.from({ length: 104 }, (_, i) => i).filter(
    (c) => c !== game.top && !game.players[0].hand.includes(c),
  );
  for (const p of game.players.slice(1)) p.hand = game.deck.splice(0, 5);
  const cards = [
    ...twos.map((card) => ({ card })),
    ...jokers.map((card) => ({ card, as: 14 })),
  ];
  assert.equal(
    commandSchema.safeParse(
      act(t, 1, {
        type: "makaoPlay",
        cards: [...cards, cards[0]],
      }),
    ).success,
    false,
  );
  const after = await req(act(t, 1, { type: "makaoPlay", cards }));
  assert.deepEqual(after.game?.hand, [7, 8]);
  const next = (await req(sync(code, 2))).game!;
  assert.equal(next.kind, "makao");
  assert.deepEqual(next.effect, { kind: "attack", count: 28, source: 14 });
  assert.equal(next.turn, 1);
  assert.equal(next.wildTop, true);
});

test("a first-card defense stays private, survives reconnect and cannot be drawn twice", async () => {
  const { req, code, guest, store } = await setup(DEFAULT_MAKAO);
  const t = await req(act(guest, 1, { type: "deal" }));
  const game = store.entries.get(code)!.room.game!;
  assert.equal(game.kind, "makao");
  game.players[0].hand = [15, 4, 8];
  game.players[1].hand = [25, 5, 9];
  game.top = 19;
  game.pile = [game.top];
  game.deck = FACES.filter((c) => ![15, 4, 8, 25, 5, 9, 19, 14].includes(c));
  game.deck.push(14);
  const attack = await req(
    act(t, 1, { type: "makaoPlay", cards: [{ card: 15 }] }),
  );
  const draw = act(attack, 2, { type: "draw" });
  const requests = await Promise.allSettled([req(draw), req(draw)]);
  assert.equal(requests.filter((r) => r.status === "fulfilled").length, 1);
  const pending = await req(sync(code, 2));
  const observer = await req(sync(code, 1));
  assert.equal(pending.game?.kind, "makao");
  assert.equal(observer.game?.kind, "makao");
  assert.equal(pending.game.turn, 1);
  assert.equal(pending.game.drew, true);
  assert.deepEqual(pending.game.hand, [25, 5, 9, 14]);
  assert.deepEqual(observer.game.hand, [4, 8]);
  assert.deepEqual(observer.game.events.at(-1), {
    id: 2,
    kind: "draw",
    actor: 1,
    count: 1,
    penalty: false,
  });
  assert.equal("hand" in observer.game.players[1], false);
  await assert.rejects(req(act(pending, 2, { type: "draw" })), /cannot draw/);
  await assert.rejects(
    req(act(pending, 2, { type: "makaoPlay", cards: [{ card: 25 }] })),
    /card you drew/,
  );
  const counter = await req(
    act(pending, 2, { type: "makaoPlay", cards: [{ card: 14 }] }),
  );
  assert.equal(counter.game?.kind, "makao");
  assert.deepEqual(counter.game.effect, {
    kind: "attack",
    count: 5,
    source: 14,
  });
  assert.equal(counter.game.turn, 0);
  await assert.rejects(req(act(pending, 2, { type: "pass" })), /changed/);
});

const stopRules = { ...DEFAULT_MAKAO, stopMakao: true };
const enableStop = { type: "setMakao" as const, rules: stopRules };

test("the host needs a second human to enable Stop Makao and a bot cannot replace one", async () => {
  const { req, guest, code } = await setup(DEFAULT_MAKAO);
  for (const mode of ["solo", "friends"] as const)
    await assert.rejects(
      req({ ...create, mode, bots: 1, rules: stopRules }),
      /two human/,
    );
  await assert.rejects(req(act(guest, 2, enableStop)), /host/);
  let t = await req(act(guest, 1, { type: "addBot" }));
  t = await req(act(t, 1, enableStop));
  assert.deepEqual(t.rules, stopRules);
  t = await req(act(t, 1, { type: "remove", seat: 1 }));
  assert.deepEqual(t.rules, DEFAULT_MAKAO);
  await assert.rejects(req(act(t, 1, enableStop)), /two human/);
  t = await req(join(code, 3));
  assert.deepEqual(t.rules, DEFAULT_MAKAO);
  await req(act(t, 1, enableStop));
  await req(leave(code, 3));
  assert.deepEqual((await req(sync(code, 1))).rules, DEFAULT_MAKAO);
});

async function missedCall(third: "human" | "bot") {
  const { store, req, guest, code } = await setup(DEFAULT_MAKAO);
  let t = await req(act(guest, 1, enableStop));
  t = await req(
    third === "human" ? join(code, 3) : act(t, 1, { type: "addBot" }),
  );
  t = await req(act(t, 1, { type: "deal" }));
  const g = store.entries.get(code)!.room.game!;
  assert.equal(g.kind, "makao");
  assert.equal(g.stopMakao, true);
  const hands = [
    [11, 5],
    [24, 6],
    [37, 7],
  ];
  g.players.forEach((p, i) => (p.hand = hands[i]));
  g.top = 8;
  g.pile = [g.top];
  g.deck = FACES.filter((c) => c !== g.top && !hands.flat().includes(c));
  t = await req(act(t, 1, { type: "makaoPlay", cards: [{ card: 11 }] }));
  assert.equal(t.game?.kind, "makao");
  assert.equal(t.game.missed, 0);
  const stop = act(t, 2, {
    type: "makaoPlay",
    cards: [{ card: 24 }],
    stop: true,
  });
  return { req, t, code, stop };
}

test("only consecutive human turns can give a Stop Makao penalty at a mixed table", async () => {
  const { req, code, stop } = await missedCall("bot");
  const t = await req(stop);
  assert.equal(t.game?.kind, "makao");
  assert.deepEqual(
    t.game.players.map((p) => p.count),
    [6, 1, 2],
  );
  assert.equal(t.game.turn, 2);
  assert.equal(t.game.missed, null);
  const after = await req(sync(code, 2), 1500);
  assert.equal(after.game?.kind, "makao");
  assert.equal(after.game.turn, 0);
  assert.equal(after.game.players[1].count, 1);
  assert.equal(after.game.missed, null);
  await assert.rejects(
    req(act(after, 1, { type: "makaoPlay", cards: [{ card: 5 }], stop: true })),
    /no missed/,
  );
});

test("a departing target clears the missed call and the last human loses the option", async () => {
  const { req, code } = await missedCall("human");
  await req(leave(code, 1));
  const t = await req(sync(code, 2));
  assert.deepEqual(t.rules, stopRules);
  assert.equal(t.game?.kind, "makao");
  assert.equal(t.game.missed, null);
  await assert.rejects(
    req(act(t, 2, { type: "makaoPlay", cards: [{ card: 24 }], stop: true })),
    /no missed/,
  );
  await req(leave(code, 3));
  const alone = await req(sync(code, 2));
  assert.deepEqual(alone.rules, DEFAULT_MAKAO);
  assert.equal(alone.game?.kind, "makao");
  assert.equal(alone.game.stopMakao, false);
});

test("a temporary substitute can neither call Stop Makao nor take the penalty", async () => {
  const { req, code, stop } = await missedCall("human");
  await assert.rejects(req(stop, 61000), /no missed/);
  const covered = await req(sync(code, 1), 61000);
  assert.equal(covered.game?.kind, "makao");
  assert.deepEqual(covered.rules, stopRules);
  assert.equal(covered.game.turn, 2);
  assert.equal(covered.game.players[0].count, 1);
  assert.equal(covered.game.missed, null);
});

test("old Makao rooms resume with Stop Makao off and no outstanding penalty", async () => {
  const { req, code, guest, store } = await setup(DEFAULT_MAKAO);
  const dealt = await req(act(guest, 1, { type: "deal" }));
  const room = store.entries.get(code)!.room;
  assert.equal(room.game?.kind, "makao");
  Reflect.deleteProperty(room.rules, "stopMakao");
  Reflect.deleteProperty(room.game, "stopMakao");
  room.game.missed = 1;
  const t = await req(sync(code, 1));
  assert.deepEqual(t.rules, DEFAULT_MAKAO);
  assert.deepEqual(t.game, dealt.game);
});

test("players share Makao settings, private deals, rematches and lobby resets", async () => {
  const store = new MemoryStore();
  const req = async (command: Command, now = 0) =>
    (await execute(store, commandSchema.parse(command), now, () => 0))!;
  const rules = {
    ...DEFAULT_MAKAO,
    jokers: true,
    queenBlocks: true,
    stopMakao: true,
  };
  let t = await req({
    ...create,
    rules: DEFAULT_MAKAO,
    roundLimit: 1,
  });
  const code = t.code;
  t = await req(join(code, 2));
  await assert.rejects(req(act(t, 2, { type: "setMakao", rules })), /host/);
  t = await req(act(t, 1, { type: "setMakao", rules }));
  assert.deepEqual((await req(sync(code, 2))).rules, rules);
  t = await req(act(t, 1, { type: "deal" }));
  assert.equal(t.game?.kind, "makao");
  assert.equal(t.game.queenBlocks, true);
  assert.equal(t.game.deckCount + t.game.depth + 10, 55);
  const guest = await req(sync(code, 2));
  assert.equal(guest.game?.kind, "makao");
  assert.equal(guest.game.top, t.game.top);
  assert.equal(guest.game.hand.length, 5);
  assert.equal(new Set([...guest.game.hand, ...t.game.hand]).size, 10);
  assert.equal("pile" in guest.game || "deck" in guest.game, false);
  assert.ok(guest.game.players.every((p) => !("hand" in p)));
  await assert.rejects(req(act(t, 1, { type: "setMakao", rules })), /underway/);
  await assert.rejects(
    req(act(t, 1, { type: "play", plays: [{ stack: 0, card: 0 }] })),
    /different game/,
  );
  await assert.rejects(req(act(t, 2, { type: "draw" })), /your turn/);
  await assert.rejects(
    req(
      act(t, 1, { type: "makaoPlay", cards: [{ card: guest.game.hand[0] }] }),
    ),
    /hand/,
  );
  const g = store.entries.get(code)!.room.game!;
  assert.equal(g.kind, "makao");
  g.players[0].hand = [104];
  g.players[1].hand = [20, 33];
  const last = act(t, 1, { type: "makaoPlay", cards: [{ card: 104, as: 11 }] });
  const results = await Promise.allSettled([req(last), req(last)]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  t = await req(sync(code, 2));
  assert.equal(t.game?.winner, 0);
  assert.equal(t.seats[0].wins, 1);
  assert.deepEqual(t.matchResult, { leaders: [0], offerExtra: false });
  assert.deepEqual(t.results, [{ round: 1, winner: 0 }]);
  t = await req(act(t, 1, { type: "rematch" }));
  assert.equal(t.game?.kind, "makao");
  assert.deepEqual(t.rules, rules);
  assert.equal(t.seats[0].wins, 0);
  assert.equal(t.game.hand.length, 5);
  const rematch = store.entries.get(code)!.room.game!;
  assert.equal(rematch.kind, "makao");
  rematch.players[0].hand = [11];
  t = await req(act(t, 1, { type: "makaoPlay", cards: [{ card: 11 }] }));
  t = await req(act(t, 1, { type: "lobby" }));
  assert.deepEqual(t.rules, rules);
  t = await req(act(t, 1, { type: "setFillBots", enabled: true }));
  t = await req(act(t, 1, { type: "deal" }));
  assert.equal(t.game?.kind, "makao");
  assert.equal(t.seats.length, 6);
  assert.equal(t.game.deckCount + t.game.depth + 30, 110);
  const substitute = await req(sync(code, 2), 61_000);
  assert.equal(substitute.host, 1);
  assert.deepEqual(substitute.rules, rules);
  assert.ok(substitute.game!.sequence > 0);
});

test("solo Makao bots, next rounds and old saved Two Stacks rooms use the right engine", async () => {
  const { req, store, code } = await setup();
  const table = await req(sync(code, 1));
  await req(act(table, 1, { type: "deal" }));
  const old = store.entries.get(code)!.room;
  Reflect.deleteProperty(old, "rules");
  Reflect.deleteProperty(old.game!, "kind");
  const restored = await req(sync(code, 1));
  assert.deepEqual(restored.rules, { kind: "stacks" });
  assert.equal(restored.game?.kind, "stacks");
  assert.equal(
    (await req(act(restored, 1, { type: "draw" }))).game?.hand.length,
    8,
  );

  for (let bots = 1; bots <= 5; bots++) {
    const soloStore = new MemoryStore();
    const random = () => 0.9;
    const rules = { ...DEFAULT_MAKAO, jokers: true };
    const t: TableView = (await execute(
      soloStore,
      { ...create, mode: "solo", bots, rules },
      0,
      random,
    ))!;
    assert.equal(t.game?.kind, "makao");
    assert.equal(
      t.game.deckCount + t.game.depth + 5 * (bots + 1),
      bots < 4 ? 55 : 110,
    );
    assert.equal(t.botWait, 1900);
    const played = (await execute(soloStore, sync(t.code, 1), 1900, random))!;
    assert.equal(played.revision, t.revision + 1);
    const g = soloStore.entries.get(t.code)!.room.game!;
    assert.equal(g.kind, "makao");
    g.turn = 0;
    g.effect = null;
    g.drew = false;
    g.players[0].hand = [11];
    const end = (await execute(
      soloStore,
      act(played, 1, { type: "makaoPlay", cards: [{ card: 11 }] }),
      1901,
    ))!;
    const next = (await execute(
      soloStore,
      act(end, 1, { type: "deal" }),
      1902,
    ))!;
    assert.equal(next.round, 2);
    assert.deepEqual(next.rules, rules);
    assert.equal(next.seats[0].wins, 1);
    assert.equal(next.game?.kind, "makao");
  }
});
