import { CODE_ALPHABET, type Command, type TableView } from "../game/protocol";
import { gameRandom, type Random } from "../game/rules";
import {
  createRoom,
  TableError,
  tableView,
  updateRoom,
  type Room,
} from "./room";

export const ROOM_LIFETIME = 24 * 60 * 60 * 1000;

export interface Store {
  expire(now: number): Promise<void>;
  insert(room: Room, expires: number): Promise<boolean>;
  read(
    code: string,
    now: number,
  ): Promise<{ room: Room; version: number } | null>;
  replace(
    code: string,
    version: number,
    room: Room | null,
    expires: number,
  ): Promise<boolean>;
}

function makeCode(random: Random) {
  return Array.from(
    { length: 6 },
    () => CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)],
  ).join("");
}

export async function execute(
  store: Store,
  req: Command,
  now = Date.now(),
  random = gameRandom,
): Promise<TableView | null> {
  const expiry = now + ROOM_LIFETIME;
  if (req.type === "create") {
    await store.expire(now);
    for (let attempt = 0; attempt < 5; attempt++) {
      const room = createRoom(req, makeCode(random), now, random);
      if (await store.insert(room, expiry)) return tableView(room, 0, now);
    }
  } else {
    for (let attempt = 0; attempt < 8; attempt++) {
      const current = await store.read(req.code, now);
      if (!current)
        throw new TableError(
          "missing",
          "Table not found. Check the code or ask for a new invite.",
        );
      const { room, version } = current;
      const result = updateRoom(room, req, now, random);
      if (result.write === "none") return result.view;
      const next = result.write === "delete" ? null : room;
      if (await store.replace(req.code, version, next, expiry))
        return result.view;
    }
  }
  throw new TableError("retry", "The table is busy. Please try again.");
}
