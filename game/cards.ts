/** A physical card has a unique ID, even in a two-deck Makao game. */
export type Card = number;
export type Stack = 0 | 1;
export type Pair<T> = [T, T];
export type Placement = { stack: Stack; card: Card };

export const RANKS = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
] as const;
export const SUITS = ["spades", "hearts", "clubs", "diamonds"] as const;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const PACK_SIZE = 52;
export const FIRST_JOKER = PACK_SIZE * 2;
export const isJoker = (card: Card) => card >= FIRST_JOKER;
/** Only call on standard cards. The second pack has identical faces. */
export const face = (card: Card) => card % PACK_SIZE;
export const rank = (card: Card) => card % 13;
export const suit = (card: Card) => Math.floor(face(card) / 13);
export const isRed = (card: Card) => suit(card) % 2 === 1;
export const rankText = (card: Card) => RANKS[rank(card)];
const spoken: Record<string, string> = {
  A: "Ace",
  J: "Jack",
  Q: "Queen",
  K: "King",
};
export function cardName(card: Card) {
  if (isJoker(card)) return "Joker";
  return (
    (spoken[rankText(card)] ?? rankText(card)) + " of " + SUITS[suit(card)]
  );
}
export function points(value: number) {
  return value < 0 ? "−" + Math.abs(value) : String(value);
}

/** Score only ranks strictly between the two cards on the shorter arc. */
export function score(top: Card, card: Card) {
  const difference = Math.abs(rank(top) - rank(card));
  const distance = Math.min(difference, 13 - difference);
  return distance <= 1 ? 0 : 1 - distance;
}
