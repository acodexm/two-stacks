import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// A deal, its seats and the draw pile change atomically as one record. The
// write version also protects presence updates from racing a player's move.
export const rooms = sqliteTable(
  "rooms",
  {
    code: text("code").primaryKey(),
    version: integer("version").notNull(),
    expiresAt: integer("expires_at").notNull(),
    data: text("data").notNull(),
  },
  (table) => [index("rooms_expiry").on(table.expiresAt)],
);
