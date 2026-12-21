"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { points, RANKS, rankText, score } from "@/game/cards";
import { Sheet } from "./ui";
import { Back, CardFace } from "./cards";

function RankPicker({
  label,
  card,
  set,
}: {
  label: string;
  card: number;
  set: (rank: number) => void;
}) {
  return (
    <label className="rank-picker">
      <span className="teaching-card">
        <CardFace card={card} />
      </span>
      <span className="rank-label">
        {label}
        <ChevronDown size={16} />
      </span>
      <select
        value={card % 13}
        aria-label={label + " rank"}
        onChange={(e) => set(Number(e.currentTarget.value))}
      >
        {RANKS.map((r, i) => (
          <option key={r} value={i}>
            {r}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RulesGuide({ close }: { close: () => void }) {
  const [page, setPage] = useState(0);
  const [top, setTop] = useState(2);
  const [card, setCard] = useState(4);
  const delta = score(top, card);
  return (
    <Sheet title="How to play" onClose={close} className="guide">
      <div className="segments">
        {["Your turn", "Scoring", "Winning"].map((item, i) => (
          <button
            key={item}
            aria-pressed={page === i}
            onClick={() => setPage(i)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="lesson" key={page}>
        {page === 0 ? (
          <>
            <div className="example-row" aria-hidden="true">
              <span className="teaching-card">
                <CardFace card={15} />
              </span>
              <span className="teaching-card">
                <Back />
              </span>
              <span className="teaching-card">
                <CardFace card={10} />
              </span>
            </div>
            <p>
              <strong>Finish closest to zero.</strong> Two to six players get
              six cards each from a shuffled 52-card deck. Two cards start the
              stacks. Only you can see your hand.
            </p>
            <p>
              <strong>Play one card on each stack.</strong> Tap a card and then
              a stack, or drag it there. Check the points before you confirm
              both cards.
            </p>
            <p>
              <strong>Need more options?</strong> You can draw exactly two cards
              once per turn. You still play two, in any combination from your
              hand.
            </p>
          </>
        ) : page === 1 ? (
          <>
            <div className="example-row">
              <RankPicker label="Stack" card={top} set={setTop} />
              <output key={delta} className="example-score">
                {points(delta)}
                <span>{delta === -1 ? "point" : "points"}</span>
              </output>
              <RankPicker label="Play" card={card + 13} set={setCard} />
            </div>
            <p aria-live="polite">
              <strong>
                {rankText(card)} on {rankText(top)}
              </strong>{" "}
              skips {Math.abs(delta)} {delta === -1 ? "rank" : "ranks"}. Change
              either card to try another play.
            </p>
            <p>
              Each skipped rank costs one point. Matching and neighboring ranks
              cost nothing. Suits and colors never matter.
            </p>
            <p>
              Count the <strong>shorter way</strong> in either direction. Ace
              sits between king and two, so playing a 2 on a queen skips K and A
              for −2.
            </p>
          </>
        ) : (
          <>
            <p>
              <strong>First out locks the deck.</strong> Once a hand is empty,
              nobody can draw. Play on until every hand is empty. The score
              closest to zero wins.
            </p>
            <p>
              <strong>Tied for the lead?</strong> Only those players get two
              more cards each. The first of them to empty their hand goes first.
              Play one card per turn on either stack, with no draws. Finish all
              hands and repeat for tied leaders until one wins.
            </p>
            <p>
              <strong>Out of draw cards?</strong> Keep both face-up tops and
              reshuffle all cards beneath them.
            </p>
            <p>
              The first round starts at random. The player with the most
              penalties starts the next round, with ties decided randomly.
            </p>
            <p>
              <strong>Win the most rounds to win the match.</strong> Choose the
              number of rounds before the deal. Each round is worth one win and
              penalties reset each round. If first place is tied at the end, the
              host can deal another full round for everyone or finish as a draw.
            </p>
          </>
        )}
      </div>
      <button
        className="primary"
        onClick={() => (page === 2 ? close() : setPage(page + 1))}
      >
        {["See scoring", "How to win", "Got it"][page]}
      </button>
    </Sheet>
  );
}
