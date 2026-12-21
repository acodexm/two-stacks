# Two Stacks and Makao artwork

The built-in ImageGen tool produced the eight images below for these games. The sources were encoded as WebP. Each image has its original generation prompt alongside it.

| Image | Use | Prompt |
| --- | --- | --- |
| [Felt table](public/art/felt.webp) | Opening scene and the close-up playing surface | [Landscape](public/art/felt.webp.json) |
| [Tall table](public/art/portrait.webp) | Phone layout, using the landscape scene as a reference | [Portrait](public/art/portrait.webp.json) |
| [Two Stacks wordmark](public/art/wordmark.webp) | Transparent title lettering | [Lettering](public/art/wordmark.webp.json) |
| [Makao wordmark](public/art/makao.webp) | Companion title based on the Two Stacks lettering | [Makao lettering](public/art/makao.webp.json) |
| [Courts](public/art/courts.webp) | Ace of spades, king, queen and jack illustrations | [Deck art](public/art/courts.webp.json) |
| [Joker](public/art/joker.webp) | Cat jester for Makao, using the court illustrations as a reference | [Jester illustration](public/art/joker.webp.json) |
| [Patterned back](public/art/back.webp) | Face-down cards, using the deck on the table as a reference | [Card back](public/art/back.webp.json) |
| [Portraits](public/art/portraits.webp) | Nine player avatars, using the court illustrations as a reference | [Characters](public/art/portraits.webp.json) |

[Card printing](components/card-art.ts) draws the ranks, pips and corner indices from the actual cards. [The opening fan](components/fan-scene.ts) uses the printed faces and backs as textures on beveled Three.js meshes. [Table animations](components/card-motion.ts) reuse those same faces for deals, draws and plays.

The interface uses Calistoga and Nunito from Fontsource and Lucide icons. The sound effects are synthesized locally with the Web Audio API.
