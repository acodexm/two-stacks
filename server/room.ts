import { chooseMove, type Difficulty } from "../game/bot";
import { MAX_PLAYERS } from "../game/cards";
import {
  ANIMALS,
  type Action,
  type Command,
  type ErrorKind,
  type Profile,
  type TableView,
} from "../game/protocol";
import {
  draw,
  gameRandom,
  play,
  startGame,
  viewGame,
  type Game,
  type Random,
} from "../game/rules";

const AWAY_MS = 30_000;
const SUBSTITUTE_MS = 60_000;
const HEARTBEAT_MS = 10_000;
const BOT_NAMES = [
  "Remy",
  "Ruby",
  "Leo",
  "Olive",
  "Pip",
  "Bruno",
  "Cleo",
  "Finn",
  "Scout",
];

export class TableError extends Error {
  constructor(
    public kind: ErrorKind,
    message: string,
  ) {
    super(message);
  }
}

interface Seat extends Profile {
  key: string | null;
  lastSeen: number;
  wins: number;
  previous: number;
}

export interface Room {
  code: string;
  mode: "solo" | "friends";
  revision: number;
  round: number;
  host: number;
  seats: Seat[];
  game: Game | null;
  difficulty: Difficulty;
  nextActionAt: number;
}

function human(
  { name, avatar, key }: Profile & { key: string },
  now: number,
): Seat {
  return { name, avatar, key, lastSeen: now, wins: 0, previous: 0 };
}

function taken(room: Room, name: string) {
  return room.seats.some((s) => s.name.toLowerCase() === name.toLowerCase());
}

function addComputer(room: Room, random: Random) {
  if (room.seats.length >= MAX_PLAYERS)
    throw new TableError("conflict", "All six seats are taken.");
  const available = ANIMALS.map((_, i) => i).filter(
    (i) =>
      !room.seats.some((s) => s.avatar === i) && !taken(room, BOT_NAMES[i]),
  );
  const fallback = ANIMALS.map((_, i) => i).filter(
    (i) => !taken(room, BOT_NAMES[i]),
  );
  const pool = available.length ? available : fallback;
  const avatar = pool[Math.floor(random() * pool.length)];
  room.seats.push({
    name: BOT_NAMES[avatar],
    avatar,
    previous: 0,
    lastSeen: 0,
    key: null,
    wins: 0,
  });
}

function deal(room: Room, now: number, random: Random) {
  if (room.game && room.game.phase !== "finished")
    throw new TableError(
      "conflict",
      "Finish this round before dealing another.",
    );
  room.game = startGame(
    room.seats.map((s) => s.previous),
    random,
  );
  room.round++;
  room.nextActionAt = now + 1900;
}

export function createRoom(
  command: Extract<Command, { type: "create" }>,
  code: string,
  now: number,
  random = gameRandom,
): Room {
  const room: Room = {
    code,
    mode: command.mode,
    seats: [human(command, now)],
    host: 0,
    revision: 1,
    round: 0,
    game: null,
    nextActionAt: 0,
    difficulty: command.difficulty,
  };
  if (command.mode === "solo") {
    for (let i = 0; i < command.bots; i++) addComputer(room, random);
    deal(room, now, random);
  }
  return room;
}

function move(
  room: Room,
  seat: number,
  action: Extract<Action, { type: "draw" | "play" }>,
  now: number,
  random: Random,
) {
  const game = room.game;
  if (!game) throw new TableError("conflict", "Wait for the host to deal.");
  const stage = game.tiebreak;
  if (action.type === "draw") draw(game, seat, random);
  else play(game, seat, action.plays, random);
  room.nextActionAt =
    now + (game.tiebreak > stage ? 2600 : action.type === "draw" ? 1050 : 1550);
  if (game.winner !== null) {
    room.seats[game.winner].wins++;
    room.seats.forEach((s, i) => (s.previous = game.players[i].score));
  }
}

function removeSeat(room: Room, seat: number) {
  room.seats.splice(seat, 1);
  if (room.host > seat) room.host--;
  else if (seat === room.host)
    room.host = room.seats.findIndex((s) => s.key !== null);
}

function act(
  room: Room,
  seat: number,
  action: Action,
  now: number,
  random: Random,
) {
  if (action.type === "draw" || action.type === "play")
    return move(room, seat, action, now, random);
  if (seat !== room.host)
    throw new TableError("conflict", "Only the host can do that.");
  if (action.type === "deal") return deal(room, now, random);
  if (room.mode !== "friends")
    throw new TableError("conflict", "This is a solo game.");
  if (action.type === "lobby" && room.game?.phase === "finished") {
    room.game = null;
    return;
  }
  if (room.game)
    throw new TableError("conflict", "The round is already underway.");
  if (action.type === "addBot") addComputer(room, random);
  else if (action.type === "remove") {
    if (!room.seats[action.seat] || action.seat === seat)
      throw new TableError("conflict", "Choose another seat.");
    removeSeat(room, action.seat);
  }
}

function computerTurn(room: Room, now: number) {
  if (!room.game || room.game.phase === "finished") return false;
  const active = room.seats[room.game.turn];
  return active.key === null || now - active.lastSeen >= SUBSTITUTE_MS;
}

export function tableView(room: Room, me: number, now: number): TableView {
  return {
    code: room.code,
    mode: room.mode,
    revision: room.revision,
    host: room.host,
    me,
    round: room.round,
    difficulty: room.difficulty,
    seats: room.seats.map(({ name, avatar, key, lastSeen, wins }) => ({
      name,
      avatar,
      wins,
      bot: key === null,
      away: key !== null && now - lastSeen >= AWAY_MS,
    })),
    game: room.game ? viewGame(room.game, me) : null,
    botWait: computerTurn(room, now)
      ? Math.max(0, room.nextActionAt - now)
      : null,
  };
}

type Update = { write: "none" | "save" | "delete"; view: TableView | null };

// Called on a private copy read at one storage version. A failed compare-and-
// swap discards this whole result, including any speculative draw or bot move.
export function updateRoom(
  room: Room,
  req: Exclude<Command, { type: "create" }>,
  now: number,
  random: Random = gameRandom,
): Update {
  let me = room.seats.findIndex((seat) => seat.key === req.key);
  let changed = false;
  let heartbeat = false;
  if (me === -1 && req.type === "join") {
    if (room.mode === "solo")
      throw new TableError("missing", "This table is for solo play.");
    if (room.game)
      throw new TableError(
        "conflict",
        "This table is already playing. Ask the host to return to the lobby after the round.",
      );
    if (room.seats.length >= MAX_PLAYERS)
      throw new TableError("conflict", "All six seats are taken.");
    if (taken(room, req.name))
      throw new TableError("conflict", "That name is taken. Try another one.");
    me = room.seats.push(human(req, now)) - 1;
    changed = true;
  }
  if (me === -1)
    throw new TableError("seat", "You no longer have a seat at this table.");
  if (req.type === "leave") {
    if (room.game) {
      room.seats[me].key = null;
      if (room.host === me)
        room.host = room.seats.findIndex((s) => s.key !== null);
    } else removeSeat(room, me);
    room.revision++;
    return { write: room.host < 0 ? "delete" : "save", view: null };
  }

  if (now - room.seats[me].lastSeen >= HEARTBEAT_MS) {
    room.seats[me].lastSeen = now;
    heartbeat = true;
  }
  if (now - room.seats[room.host].lastSeen >= SUBSTITUTE_MS) {
    room.host = me;
    changed = true;
  }
  if (req.type === "act") {
    if (req.revision !== room.revision)
      throw new TableError(
        "stale",
        "The table has changed. Check the latest cards and try again.",
      );
    act(room, me, req.action, now, random);
    changed = true;
  } else if (
    req.type === "sync" &&
    room.game &&
    now >= room.nextActionAt &&
    computerTurn(room, now)
  ) {
    const { turn } = room.game;
    const action = chooseMove(
      viewGame(room.game, turn),
      room.difficulty,
      random,
    );
    move(room, turn, action, now, random);
    changed = true;
  }
  if (changed) room.revision++;
  return {
    write: changed || heartbeat ? "save" : "none",
    view: tableView(room, me, now),
  };
}
