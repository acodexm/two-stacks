import { z } from "zod";
import { MAX_PLAYERS } from "../game/cards";
import {
  ANIMALS,
  cleanName,
  CODE_ALPHABET,
  MAX_ROUNDS,
  NAME_LIMIT,
  type Command,
} from "../game/protocol";

const auth = { key: z.string().regex(/^[a-f0-9]{32}$/) };
const table = {
  ...auth,
  code: z
    .string()
    .length(6)
    .refine((code) => [...code].every((c) => CODE_ALPHABET.includes(c))),
};
const profile = {
  avatar: z
    .number()
    .int()
    .min(0)
    .max(ANIMALS.length - 1),
  name: z
    .string()
    .max(80)
    .transform(cleanName)
    .pipe(
      z
        .string()
        .min(1)
        .max(NAME_LIMIT)
        .regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'’\-]*$/u),
    ),
};

const roundLimit = z.number().int().min(1).max(MAX_ROUNDS);
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("draw") }),
  z.object({
    type: z.literal("play"),
    plays: z
      .array(
        z.object({
          card: z.number().int().min(0).max(51),
          stack: z.union([z.literal(0), z.literal(1)]),
        }),
      )
      .min(1)
      .max(2),
  }),
  z.object({ type: z.literal("deal") }),
  z.object({ type: z.literal("setRounds"), roundLimit }),
  z.object({ type: z.literal("setFillBots"), enabled: z.boolean() }),
  z.object({ type: z.literal("extraRound") }),
  z.object({ type: z.literal("finishDraw") }),
  z.object({ type: z.literal("rematch") }),
  z.object({ type: z.literal("addBot") }),
  z.object({
    type: z.literal("remove"),
    seat: z
      .number()
      .int()
      .min(0)
      .max(MAX_PLAYERS - 1),
  }),
  z.object({ type: z.literal("lobby") }),
]);

export const commandSchema: z.ZodType<Command> = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("create"),
    ...auth,
    ...profile,
    mode: z.enum(["solo", "friends"]),
    bots: z
      .number()
      .int()
      .min(0)
      .max(MAX_PLAYERS - 1),
    difficulty: z.enum(["relaxed", "clever"]),
    roundLimit: roundLimit.optional(),
    fillBots: z.boolean().optional(),
  }),
  z.object({ type: z.literal("join"), ...table, ...profile }),
  z.object({ type: z.literal("sync"), ...table }),
  z.object({ type: z.literal("leave"), ...table }),
  z.object({
    type: z.literal("act"),
    ...table,
    revision: z.number().int().nonnegative(),
    action,
  }),
]);
