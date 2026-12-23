# Two Stacks and Makao

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

TypeScript with a small server for Codex Pages and local play. The implementation uses React and the Sites Vinext starter, with a Worker and a D1 database for shared rooms.

## Users

One player practising against computer opponents, or a group of friends playing online using a shared link. Every seat needs a unique name within its room. No account or sign-in is required.

## Product purpose

Play Two Stacks or Makao from the first deal through the end of a match. Starting the game, reading a move and finishing the round should work for players who have never seen these rules.

## Operating context

Choose Two Stacks or Makao at the same 3D card table, then Play solo, Play with friends or How to play. A public link lets friends reach the game without signing in. An invite takes its recipient straight to that room. The host can add computer players individually or fill the remaining seats with bots at the deal.

Share the room URL through the device’s share menu or copy it from the lobby. Each player can independently use English or Polish. Changing language keeps the current seat, cards and selected move.

## Rules and constraints

Both games support two to six players. A match defaults to four rounds. Show the winner of each round and a running win count for each player. Only round wins determine first place. Offer another full round for everyone or a shared draw if first place is tied.

A drop plays a complete legal move immediately, after any required card choices. Tapping keeps the selection editable until the player confirms.

### Two Stacks

- Shuffle a 52-card deck without jokers, deal six private cards to each player and start two stacks face up.
- Start at random or with the player carrying the most negative points. Play one card on each stack every turn. Optionally draw exactly two once before committing a turn.
- Suits do not affect scoring. Count intervening ranks along the shorter arc of the rank circle with the ace between king and two. The score for 3 on 5 is −1. Fewest penalties wins.
- Lock the draw pile at the first empty hand. End the round as soon as a player with an empty hand has fewer penalties than every other contender. If the draw pile runs out, keep the visible stack tops and shuffle the remaining played cards.
- Only tied leaders draw two each for a tie-break. The earliest finisher among them starts. Play one card on either stack per turn and repeat for tied leaders if necessary.

### Makao

- Deal five cards per player from one pack at two to four seats or two packs at five to six seats. The first empty hand wins.
- Show the current request or attack, legal cards, and the result of a proposed play. Allow players to call Makao before dropping or confirming their cards.
- Let players tap multiple cards of one rank and play them together. The first card must fit, the last stays on top, and each card contributes to the total. Three 2s attack for six.
- Allow K♠ or a joker declared as K♠ to counter either attacking king. Add five to the full attack and target the previous eligible player.
- When drawing under attack, offer an immediate defense with the first card only. Keep the full attack when countering. If the player declines or cannot defend, draw the rest of the penalty and end the turn.
- Start with jokers, safe queen and Stop Makao off. Hosts can enable three jokers per pack and let Q♠ block draw attacks independently.
- Allow the host to enable Stop Makao in the lobby with at least two humans. Only humans can call Stop Makao or receive its five-card penalty, even at mixed tables.

## Product principles

- Keep private cards on the right side of the table.
- Make the cost of each play clear before a player commits it.
- Give the cards convincing depth and motion without obscuring ranks or controls.
- Preserve direct, anonymous access to the game.
