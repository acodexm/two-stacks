import assert from "node:assert/strict";
import { test } from "node:test";
import { commandSchema } from "../server/validation";
import { execute, ROOM_LIFETIME, type Store } from "../server/service";
import { TableError, type Room } from "../server/room";
import type { Action, Command, TableView } from "../game/protocol";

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
const create: Command = {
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

async function setup() {
  const store = new MemoryStore();
  const req = async (command: Command, now = 0) =>
    (await execute(store, commandSchema.parse(command), now, () => 0))!;
  const host = await req(create);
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
  assert.deepEqual(next.game!.tops, [b, a]);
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

test("rematches remember wins and start with the player most behind, then the host can reopen the lobby", async () => {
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
      const previous = view.game!.players.map((p) => p.score);
      view = await req(act(view, 1, { type: "deal" }));
      assert.equal(view.round, 2);
      assert.equal(previous[view.game!.turn], Math.min(...previous));
    }
  }
  const lobby = await req(act(view, 1, { type: "lobby" }));
  assert.equal(lobby.game, null);
  assert.equal(lobby.seats.length, 2);
  assert.equal(store.entries.size, 1);
});

test("unused rooms expire and room creation cleans them up", async () => {
  const { req, store, code } = await setup();
  await assert.rejects(req(sync(code, 1), ROOM_LIFETIME), /not found/);
  await req(create, ROOM_LIFETIME + 1);
  assert.equal(store.entries.size, 1);
});
