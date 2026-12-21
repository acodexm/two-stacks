import { chooseMove, type Difficulty } from "../game/bot";
import {
  moveMakao,
  startMakao,
  viewMakao,
  type MakaoGame,
  type MakaoRules,
} from "../game/makao";
import { chooseMakaoMove } from "../game/makao-bot";
import type { ErrorMessage } from "../i18n/errors";
import { MAX_PLAYERS } from "../game/cards";
import {
  ANIMALS,
  DEFAULT_ROUNDS,
  type Action,
  type Command,
  type ErrorKind,
  type GameRules,
  type MatchResult,
  type Profile,
  type RoundWin,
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
    public readonly message: ErrorMessage,
  ) {
    super(message);
  }
}

interface Seat extends Profile {
  key: string | null;
  lastSeen: number;
  wins: number;
  previous: number;
  autoFilled?: boolean;
}

export interface Room {
  code: string;
  rules: GameRules;
  mode: "solo" | "friends";
  revision: number;
  match: number;
  round: number;
  roundLimit: number;
  fillBots: boolean;
  results: RoundWin[];
  drawAccepted: boolean;
  host: number;
  seats: Seat[];
  game: Game | MakaoGame | null;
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

function hasHumanPair(room: Room) {
  return (
    room.mode === "friends" &&
    room.seats.filter((s) => s.key !== null).length >= 2
  );
}

function setMakaoRules(room: Room, rules: MakaoRules) {
  if (rules.stopMakao && !hasHumanPair(room))
    throw new TableError(
      "conflict",
      "Stop Makao needs at least two human players.",
    );
  room.rules = rules;
}

function computerControlled(seat: Seat, now: number) {
  return seat.key === null || now - seat.lastSeen >= SUBSTITUTE_MS;
}

// A departure can change the lineup mid-round. Temporary substitutes only
// close the current opportunity to call Stop, without changing the host's rule.
function refreshStopMakao(room: Room, now: number) {
  if (room.rules.kind !== "makao") return;
  room.rules.stopMakao ??= false;
  if (room.rules.stopMakao && !hasHumanPair(room)) room.rules.stopMakao = false;
  const game = room.game;
  if (game?.kind !== "makao") return;
  game.stopMakao = room.rules.stopMakao;
  if (
    game.missed !== null &&
    (!game.stopMakao ||
      computerControlled(room.seats[game.missed], now) ||
      computerControlled(room.seats[game.turn], now))
  )
    game.missed = null;
}

function addComputer(room: Room, random: Random, autoFilled = false) {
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
    autoFilled,
  });
}

// A round is worth exactly one win, including any tie-breaks within it.
// The previous score only determines the starter for the next deal.
function matchResult(room: Room): MatchResult | null {
  if (room.game?.phase !== "finished" || room.round < room.roundLimit)
    return null;
  const best = Math.max(...room.seats.map((s) => s.wins));
  const leaders = room.seats.flatMap((s, i) => (s.wins === best ? [i] : []));
  return { leaders, offerExtra: leaders.length > 1 && !room.drawAccepted };
}

function resetMatch(room: Room) {
  room.game = null;
  room.match++;
  room.round = 0;
  room.results = [];
  room.drawAccepted = false;
  for (const seat of room.seats) {
    seat.wins = 0;
    seat.previous = 0;
  }
}

function deal(room: Room, now: number, random: Random) {
  if (room.game && room.game.phase !== "finished")
    throw new TableError(
      "conflict",
      "Finish this round before dealing another.",
    );
  // Friends can join every open seat until the host actually starts.
  if (!room.game && room.fillBots)
    while (room.seats.length < MAX_PLAYERS) addComputer(room, random, true);
  room.game =
    room.rules.kind === "makao"
      ? startMakao(room.seats.length, room.rules, random)
      : startGame(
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
    rules: { kind: "stacks" },
    mode: command.mode,
    seats: [human(command, now)],
    host: 0,
    revision: 1,
    match: 1,
    round: 0,
    roundLimit: command.roundLimit ?? DEFAULT_ROUNDS,
    fillBots: command.mode === "friends" && !!command.fillBots,
    results: [],
    drawAccepted: false,
    game: null,
    nextActionAt: 0,
    difficulty: command.difficulty,
  };
  if (command.rules?.kind === "makao") setMakaoRules(room, command.rules);
  if (command.mode === "solo") {
    for (let i = 0; i < command.bots; i++) addComputer(room, random);
    deal(room, now, random);
  }
  return room;
}

function move(
  room: Room,
  seat: number,
  action: Extract<Action, { type: "draw" | "play" | "makaoPlay" | "pass" }>,
  now: number,
  random: Random,
) {
  const game = room.game;
  if (!game) throw new TableError("conflict", "Wait for the host to deal.");
  if (game.kind === "makao") {
    if (action.type === "play")
      throw new TableError(
        "conflict",
        "That action belongs to a different game.",
      );
    moveMakao(game, seat, action, random);
    room.nextActionAt = now + (action.type === "makaoPlay" ? 1400 : 900);
  } else {
    const stage = game.tiebreak;
    if (action.type === "draw") draw(game, seat, random);
    else if (action.type === "play") play(game, seat, action.plays, random);
    else
      throw new TableError(
        "conflict",
        "That action belongs to a different game.",
      );
    room.nextActionAt =
      now +
      (game.tiebreak > stage ? 2600 : action.type === "draw" ? 1050 : 1550);
    if (game.winner !== null)
      room.seats.forEach((s, i) => (s.previous = game.players[i].score));
  }
  if (game.winner !== null) {
    room.seats[game.winner].wins++;
    room.results.push({ round: room.round, winner: game.winner });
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
  if (
    action.type === "draw" ||
    action.type === "play" ||
    action.type === "makaoPlay" ||
    action.type === "pass"
  )
    return move(room, seat, action, now, random);
  if (seat !== room.host)
    throw new TableError("conflict", "Only the host can do that.");
  const result = matchResult(room);
  if (action.type === "deal") {
    if (result)
      throw new TableError("conflict", "All scheduled rounds are complete.");
    if (action.roundLimit !== undefined) {
      if (room.game)
        throw new TableError("conflict", "The round is already underway.");
      room.roundLimit = action.roundLimit;
    }
    return deal(room, now, random);
  }
  if (action.type === "extraRound" || action.type === "finishDraw") {
    if (!result?.offerExtra)
      throw new TableError("conflict", "The match is not tied for first.");
    if (action.type === "extraRound") return deal(room, now, random);
    room.drawAccepted = true;
    return;
  }
  if (action.type === "rematch") {
    if (!result || result.offerExtra)
      throw new TableError("conflict", "Finish this match first.");
    resetMatch(room);
    return deal(room, now, random);
  }
  if (room.mode !== "friends")
    throw new TableError("conflict", "This is a solo game.");
  if (action.type === "lobby" && room.game?.phase === "finished") {
    // A changed lineup must never inherit another player's round wins.
    resetMatch(room);
    // Automatic seats are always appended after the lobby's original seats.
    room.seats = room.seats.filter((s) => !s.autoFilled);
    return;
  }
  if (room.game)
    throw new TableError("conflict", "The round is already underway.");
  if (action.type === "setRounds") room.roundLimit = action.roundLimit;
  else if (action.type === "setMakao") {
    if (room.rules.kind !== "makao")
      throw new TableError(
        "conflict",
        "That action belongs to a different game.",
      );
    setMakaoRules(room, action.rules);
  } else if (action.type === "setFillBots") room.fillBots = action.enabled;
  else if (action.type === "addBot") addComputer(room, random);
  else if (action.type === "remove") {
    if (!room.seats[action.seat] || action.seat === seat)
      throw new TableError("conflict", "Choose another seat.");
    removeSeat(room, action.seat);
  }
}

function computerTurn(room: Room, now: number) {
  if (!room.game || room.game.phase === "finished") return false;
  return computerControlled(room.seats[room.game.turn], now);
}

export function tableView(room: Room, me: number, now: number): TableView {
  return {
    code: room.code,
    mode: room.mode,
    rules: room.rules,
    revision: room.revision,
    host: room.host,
    me,
    match: room.match,
    round: room.round,
    roundLimit: room.roundLimit,
    fillBots: room.fillBots,
    results: room.results,
    matchResult: matchResult(room),
    difficulty: room.difficulty,
    seats: room.seats.map(({ name, avatar, key, lastSeen, wins }) => ({
      name,
      avatar,
      wins,
      bot: key === null,
      away: key !== null && now - lastSeen >= AWAY_MS,
    })),
    game: !room.game
      ? null
      : room.game.kind === "makao"
        ? viewMakao(room.game, me)
        : viewGame(room.game, me),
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
  // Preserve seats and wins in local tables created by the original build.
  // Only rounds played since the update have a known order.
  room.match ??= 1;
  room.rules ??= { kind: "stacks" };
  room.roundLimit ??= Math.max(DEFAULT_ROUNDS, room.round);
  room.fillBots ??= false;
  room.results ??= [];
  room.drawAccepted ??= false;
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
    refreshStopMakao(room, now);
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
  refreshStopMakao(room, now);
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
    const action =
      room.game.kind === "makao"
        ? chooseMakaoMove(viewMakao(room.game, turn), room.difficulty, random)
        : chooseMove(viewGame(room.game, turn), room.difficulty, random);
    move(room, turn, action, now, random);
    changed = true;
  }
  if (changed) {
    refreshStopMakao(room, now);
    room.revision++;
  }
  return {
    write: changed || heartbeat ? "save" : "none",
    view: tableView(room, me, now),
  };
}
