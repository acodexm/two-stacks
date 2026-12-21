import { and, eq, gt, lte } from "drizzle-orm";
import type { Store } from "../server/service";
import type { Room } from "../server/room";
import { getDb } from "./index";
import { rooms } from "./schema";

export function roomStore(): Store {
  const db = getDb();
  return {
    async expire(now) {
      await db.delete(rooms).where(lte(rooms.expiresAt, now));
    },
    async insert(room, expiresAt) {
      const result = await db
        .insert(rooms)
        .values({
          code: room.code,
          data: JSON.stringify(room),
          version: 1,
          expiresAt,
        })
        .onConflictDoNothing();
      return result.meta.changes === 1;
    },
    async read(code, now) {
      const row = await db
        .select()
        .from(rooms)
        .where(and(eq(rooms.code, code), gt(rooms.expiresAt, now)))
        .get();
      return row
        ? { room: JSON.parse(row.data) as Room, version: row.version }
        : null;
    },
    async replace(code, version, room, expiresAt) {
      const current = and(eq(rooms.code, code), eq(rooms.version, version));
      const result = room
        ? await db
            .update(rooms)
            .set({
              data: JSON.stringify(room),
              version: version + 1,
              expiresAt,
            })
            .where(current)
        : await db.delete(rooms).where(current);
      return result.meta.changes === 1;
    },
  };
}
