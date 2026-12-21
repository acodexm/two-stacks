import type { Difficulty } from "./bot";
import type { Placement } from "./cards";
import type { GameView } from "./rules";

export const ANIMALS = [
  "Raccoon",
  "Fox",
  "Lion",
  "Owl",
  "Rabbit",
  "Bear",
  "Cat",
  "Frog",
  "Dog",
] as const;
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const NAME_LIMIT = 16;
export type Profile = { name: string; avatar: number };
export type PublicSeat = Profile & {
  bot: boolean;
  away: boolean;
  wins: number;
};
export type TableView = {
  code: string;
  revision: number;
  mode: "solo" | "friends";
  me: number;
  host: number;
  seats: PublicSeat[];
  round: number;
  difficulty: Difficulty;
  game: GameView | null;
  botWait: number | null;
};

export type Action =
  | { type: "draw" }
  | { type: "play"; plays: Placement[] }
  | { type: "addBot" }
  | { type: "remove"; seat: number }
  | { type: "deal" }
  | { type: "lobby" };

export type Command = { key: string } & (
  | ({
      type: "create";
      mode: "solo" | "friends";
      bots: number;
      difficulty: Difficulty;
    } & Profile)
  | ({ type: "join"; code: string } & Profile)
  | { type: "sync"; code: string }
  | { type: "leave"; code: string }
  | { type: "act"; code: string; revision: number; action: Action }
);
export type ErrorKind =
  "invalid" | "missing" | "seat" | "stale" | "conflict" | "retry";
export type ApiFailure = { error: string; kind: ErrorKind };

export function cleanName(input: string) {
  return input.normalize("NFKC").trim().replace(/\s+/gu, " ");
}
export function normalizeCode(input: string) {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
}
