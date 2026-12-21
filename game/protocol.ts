import type { Difficulty } from "./bot";
import type { Placement } from "./cards";
import type { GameView } from "./rules";
import type { MakaoMove, MakaoRules, MakaoView } from "./makao";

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
export const DEFAULT_ROUNDS = 4;
export const MAX_ROUNDS = 20;
export type GameRules = { kind: "stacks" } | MakaoRules;
export type RoundView = GameView | MakaoView;
export const gameName = (kind: GameRules["kind"]) =>
  kind === "makao" ? "Makao" : "Two Stacks";
export type Profile = { name: string; avatar: number };
export type RoundWin = { round: number; winner: number };
export type MatchResult = { leaders: number[]; offerExtra: boolean };
export type PublicSeat = Profile & {
  bot: boolean;
  away: boolean;
  wins: number;
};
export type TableView = {
  code: string;
  rules: GameRules;
  revision: number;
  mode: "solo" | "friends";
  me: number;
  host: number;
  seats: PublicSeat[];
  match: number;
  round: number;
  roundLimit: number;
  fillBots: boolean;
  results: RoundWin[];
  matchResult: MatchResult | null;
  difficulty: Difficulty;
  game: RoundView | null;
  botWait: number | null;
};

export type Action =
  | MakaoMove
  | { type: "play"; plays: Placement[] }
  | { type: "addBot" }
  | { type: "remove"; seat: number }
  | { type: "deal"; roundLimit?: number }
  | { type: "setRounds"; roundLimit: number }
  | { type: "setMakao"; rules: MakaoRules }
  | { type: "setFillBots"; enabled: boolean }
  | { type: "extraRound" }
  | { type: "finishDraw" }
  | { type: "rematch" }
  | { type: "lobby" };

export type Command = { key: string } & (
  | ({
      type: "create";
      mode: "solo" | "friends";
      bots: number;
      difficulty: Difficulty;
      rules?: GameRules;
      roundLimit?: number;
      fillBots?: boolean;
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
