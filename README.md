# Two Stacks and Makao

Two card games for two to six players. In **Two Stacks**, play to both stacks and finish closest to zero. In **Makao**, shed your last card before anyone else. Play solo against one to five computer opponents or share a room with friends. Players need no accounts.

## Play locally

Use Node.js 22.13 or newer and npm. From this folder, run the following once to install, build and start the game.

```sh
npm ci --include=dev --include=optional
npm run play
```

Open the address printed by the server, usually [127.0.0.1:8787](http://127.0.0.1:8787/). The launcher sets up a local database automatically. On later visits, `npm start` reuses the last build. Use `npm run play` after source changes. Stop the server with Ctrl+C.

- Select **Two Stacks** or **Makao** above the play buttons. The title, cards, settings and **How to play** guide follow your choice. The menu link `/?game=makao` opens directly on Makao.
- **Play solo** lets you choose a portrait, name, number of opponents and Relaxed or Clever play.
- Choose **Play with friends** and **Create room**, then select **Share**. Friends open the link, confirm their name and select **Join room**. The room code is already included. Names are unique within each room, ignoring case.
- **Copy link** copies the same invite. When the device has no share menu, **Share** copies the link or shows a selectable link. Friends can also use **Join with code** and the six characters shown in the lobby.
- Choose **English** or **Polski** with the globe on the main menu, in the lobby, on an invitation or in **How to play**. The first visit uses the browser’s preferred supported language. Players at the same table can use different languages.
- For a mixed table, the host can add individual computer players or turn on **Fill empty seats with bots**. With this switch on, the remaining seats stay open to friends until the host chooses **Start game**. Two people and four bots, for instance, make a full table of six.
- The Two Stacks guide includes a scoring calculator. The Makao guide explains special cards, calls and the active rules at your table.

A loopback link works on the host computer only. To try two players there, open the link in a private window or another browser. Each player needs a separate tab session.

### Play on the same Wi-Fi

On a trusted private network, stop the local server and run the LAN launcher on one computer.

```sh
npm run play:lan
```

Open the **network address printed by the launcher** on the host computer before creating the room. This makes the invitation work on other devices on that network. Keep the computer awake and the server running. If clipboard access is unavailable, the lobby shows a selectable link. If the network blocks connections between devices, use another network or a hosted game.

The launcher listens on a private IPv4 address on port 8788. Set `TABLE_HOST` to choose another detected local address if several are available. This mode uses plain HTTP and is intended for a trusted LAN. For internet play, publish the server-backed project over HTTPS.

## Playing Two Stacks

1. Shuffle a standard 52-card deck without jokers. Deal six private cards to each seat. Two face-up cards start the stacks and the rest form a face-down draw pile in the middle.
2. The first deal of a match has a random starter. In later rounds the player with the most negative score from the previous round starts. Tied starters are chosen at random. Each round starts at zero.
3. On your turn you may select **Draw 2** once. Drawing is final. Choose any two cards from your hand, including either or both new cards, and put one on each stack.
4. Drag a card onto each stack. The drop that fills the second stack plays both cards immediately. In a tie-break a single drop plays the card. To preview the score, tap a card and a stack in either order or tap two cards to place them left to right. You can take cards back, swap stacks or undo before choosing **Play cards**.
5. The first empty hand locks the deck. After each play, including in tie-breaks, a player with an empty hand wins immediately if they have fewer penalties than every other contender. If the stock runs out, keep the visible top of each stack and shuffle the buried cards into a new draw pile.
6. The score closest to zero wins. If leaders tie, only those players receive two new cards each. The first of them to have emptied their hand leads. Play one card per turn on either stack, without drawing. Keep the scores and repeat for tied leaders until one wins.

### Scoring

Each rank strictly between the two cards on the shortest path costs one point. Suits and colors have no effect. Ace sits between king and two. The two stack costs add together.

| Play | Ranks skipped | Score |
| --- | --- | ---: |
| 3 on 3, 4 on 3 or A on K | None | 0 |
| 5 on 3 or 3 on 5 | 4 | −1 |
| 2 on Q | K and A | −2 |

## Playing Makao

The base game follows the [HoldemShop Makao guide](https://holdemshop.pl/blog/news/makao-zasady-popularnej-gry-karcianej). Deal five cards each and start with a 5–10. A random player leads each round. The first empty hand wins.

- Match rank or suit. Drop a card on the pile to play immediately, or tap to select and confirm. For an ace, jack or joker, a drop plays as soon as you finish the required choices.
- Play two or more cards of the same rank together. Tap a legal first card, then add cards marked **+**. Tap again to deselect. Drag any selected card to the pile or use **Play cards**. The last card becomes the top card. Effects add up, so three 2s attack for six cards.
- Outside an attack, draw one instead and play just that card or pass. A mismatch ends the turn automatically.
- Twos and threes build a draw attack. K♥ adds five against the next player and K♠ adds five against the previous player. Counter either attacking king with a 2 or 3 of its suit, or play K♠ (including a joker declared as K♠) to send the full attack plus five backwards. For example, K♥ followed by K♠ sends ten cards back to the attacker. Play resumes clockwise once the backwards attack ends. K♣ and K♦ cannot cover an attacking king, even within a set.
- Fours stack skipped turns. Aces choose a suit, jacks request a rank, and queens are wild outside active effects.
- When drawing under attack, only the first card can save you. If it can defend, select it first and optionally add cards of the same rank. Against 3♥, a drawn 2♥ passes five cards on, K♥ passes eight, and an enabled Q♠ cancels the attack. A joker can represent any legal defense. If you decline or the first card cannot defend, take the remaining cards and end your turn. The first card counts toward the penalty.
- Select the cards to play. **Makao!** appears only when the selection leaves one card. Call before confirming or dragging the selection. With Stop Makao enabled, a direct drop that leaves one card waits for confirmation so you can call. By default, missing the call carries no penalty.

All house rules start **off**. Jokers and safe queen are available in setup and the lobby. The host can enable **Stop Makao** in the lobby once at least two humans are seated, even with bots. If a human misses a call, the next player can choose **Stop Makao!** before playing to make them draw five. Only humans can give or receive this penalty. A computer turn closes the opportunity, including when a computer covers an absent player. If fewer than two humans remain at the table, the setting switches off.

| Players at the deal | Decks | Jokers when enabled |
| --- | ---: | ---: |
| 2–4 | 1 | 3 |
| 5–6 | 2 | 6 |

Each joker can represent any face. Choose its rank and suit, then follow that card’s rules. **Safe queen** lets Q♠ cancel the whole draw attack, including stacked twos, threes and attacking kings.

## Winning a match

- Use **−** and **+** or type a number into **Rounds per match** before dealing. Both games default to four rounds and allow one to twenty. A room host can change this in the lobby.
- The scoreboard beside the table marks each round winner with a check and shows total wins. On smaller screens, open it with the trophy button. Use the arrows to review earlier rounds in a long match.
- Each completed round is worth one win, including a round settled by tie-breaks. The most wins takes the match. Penalty points reset with each deal and never decide the match standings.
- If first place is tied, the host can choose **Play one more round** for everyone or **Finish as a draw** to share first place. A further tie brings back the same choice.
- **New match** clears wins and deals to the same players. **Back to lobby** clears the match and frees seats filled automatically, keeping any bots added individually.

## Rooms and reconnecting

- On the hosted game, the server stores the room, game rules, hands and match progress in Cloudflare D1. A rematch keeps the room settings. A new room starts with the defaults.
- Refresh the same tab to resume a seat. The tab keeps its private seat key in session storage. An invitation carries the room code and, for Makao, the game choice. Each browser remembers its own name, portrait, sound and language in local storage.
- An absent player appears away after about 30 seconds. After about a minute, a computer can cover their turns while others are connected. An active guest can take over as host. Reconnecting with the original tab reclaims control of the hand.
- Choosing **Leave game** gives up that seat. In a running multiplayer game, a computer takes over if other players remain. The host can return to the lobby between rounds to change the lineup.
- Open **Turn history** to see scores and up to 50 recent events. Unused rooms expire after 24 hours. An explicit departure by the last human closes a room.

## Codex Pages hosting

This project uses the Sites Vinext starter, a Cloudflare Worker and D1. Both play modes use the server. Keep the client, Worker and database binding together.

1. This checkout is registered with **Sites** through [the hosting manifest](.openai/hosting.json). Use that project for updates and preserve public access so signed-out visitors can play.
2. Preserve the `DB` D1 binding and omit the `static` field. The Sites build runs the project build and packages `dist/server/index.js`, `dist/client/` and `dist/.openai/`. The schema and migration are tracked under [db](db/) and [drizzle](drizzle/). Sites provisions the hosted database and applies migrations during publication. Local rooms stay local.
3. Open the published HTTPS address, create a new room and check the link in a signed-out browser. Anyone with the room link or code can request a seat in an open lobby. A private hosting audience requires visitors to sign in before they reach the game.

No external account service, API key or separate multiplayer server is needed. The anonymous guest model is intended for small groups of friends.

## Development and verification

| Command | Purpose |
| --- | --- |
| `npm run dev` | Apply local migrations and start hot reload, normally on port 5173 |
| `npm run check` | Run TypeScript, unit and simulation tests, then build for hosting |
| `npm test` | Check the game, rooms and LAN address selection |
| `npm run test:e2e` | Build and run Playwright against a local Worker on port 8798 |
| `npm run db:generate` | Generate a new migration after editing the schema |
| `npm run db:local` | Apply pending migrations to the local database |

Browser tests use installed Chrome when available. Run `npx playwright install chromium` if needed. Install Firefox and WebKit with `npx playwright install firefox webkit` and set `TABLE_BROWSER` to `firefox` or `webkit` to test those engines. Set `TABLE_TEST_URL` to a running local game to skip the test server. Browser tests create temporary rooms, so use a local test instance.

Each game has its own rules and computer players. See [Two Stacks rules](game/rules.ts), [Two Stacks bots](game/bot.ts), [Makao rules](game/makao.ts) and [Makao bots](game/makao-bot.ts). The [table endpoint](app/api/table/route.ts) validates each command, checks the seat and the room revision, and returns only the caller's hand and public table state. [Versioned database writes](db/store.ts) prevent two concurrent moves from both applying. Clients poll for changes and advance due computer turns through the server.

The [opening scene](components/fan-scene.ts) uses Three.js with a canvas fallback. Cards animate from their positions on the table and honor reduced-motion preferences. See [the artwork and generation prompts](ART.md) and [the design system](DESIGN.md) for the visual sources.
