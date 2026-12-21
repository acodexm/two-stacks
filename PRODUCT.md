# Two Stacks

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

TypeScript with a small server for Codex Pages and local play. The implementation uses React and the Sites Vinext starter, with a Worker and a D1 database for shared rooms.

## Users

One player practising against computer opponents, or a group of friends playing online using a shared link. Every seat needs a unique name within its room. No account or sign-in is required.

## Product purpose

Play the original two-stack game from the first deal through the last tie-break. Starting the game, reading a move and finishing the round should work for players who have never seen these rules.

## Operating context

Open on a 3D card table offering Play solo, Play with friends and How to play. A public link lets friends reach the game without signing in. An invite takes its recipient straight to that room. The host can add computer players individually or fill the remaining seats with bots at the deal.

Share the room URL through the device’s share menu or copy it from the lobby. Each player can independently use English or Polish. Changing language keeps the current seat, cards and selected move.

## Rules and constraints

- Two to six players. Shuffle a 52-card deck without jokers, deal six private cards to each player and start two stacks face up.
- Start at random or with the player carrying the most negative points. Play one card on each stack every turn. Optionally draw exactly two once before committing a turn.
- Suits do not affect scoring. Count intervening ranks along the shorter arc of the rank circle with the ace between king and two. The score for 3 on 5 is −1. Fewest penalties wins.
- Lock the draw pile at the first empty hand. Finish all hands. If the draw pile runs out, keep the visible stack tops and shuffle the remaining played cards.
- Only tied leaders draw two each for a tie-break. The earliest finisher among them starts. Play one card on either stack per turn until empty and repeat for tied leaders if necessary.
- A match defaults to four rounds. Show the winner of each round and a running win count for each player. Only round wins determine first place. Offer another full round for everyone or a shared draw if first place is tied.

## Product principles

- Keep private cards on the right side of the table.
- Make the cost of each play clear before a player commits it.
- Give the cards convincing depth and motion without obscuring ranks or controls.
- Preserve direct, anonymous access to the game.
