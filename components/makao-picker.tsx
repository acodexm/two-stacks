"use client";
import { useState } from "react";
import { Club, Diamond, Heart, Spade } from "lucide-react";
import { isJoker, rank, RANKS, type Card } from "@/game/cards";
import { DEMANDS, playedFace, type MakaoCard } from "@/game/makao";
import { useLanguage } from "./language";
import { Sheet } from "./ui";

const marks = [Spade, Heart, Club, Diamond];
function Suits({
  choose,
  allowed,
}: {
  choose: (value: number) => void;
  allowed?: (value: number) => boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="suit-options" role="group" aria-label={t.makao.chooseSuit}>
      {marks.map((Mark, i) => (
        <button
          key={i}
          type="button"
          onClick={() => choose(i)}
          disabled={allowed && !allowed(i)}
          aria-label={t.makao.suits[i]}
        >
          <Mark fill="currentColor" />
          {t.makao.suits[i]}
        </button>
      ))}
    </div>
  );
}

export function MakaoPicker({
  pending,
  allowed,
  select,
  cancel,
}: {
  pending: MakaoCard;
  allowed: (face: Card) => boolean;
  select: (play: MakaoCard, choice?: number) => void;
  cancel: () => void;
}) {
  const { t } = useLanguage();
  const m = t.makao;
  const joker = isJoker(pending.card) && pending.as === undefined;
  const ace = rank(playedFace(pending)) === 0;
  const ranks = RANKS.map((_, r) => marks.some((_, s) => allowed(13 * s + r)));
  const [picked, setPicked] = useState<number | null>(() =>
    ranks.filter(Boolean).length === 1 ? ranks.indexOf(true) : null,
  );
  return (
    <Sheet
      title={joker ? m.jokerAs : ace ? m.chooseSuit : m.chooseRank}
      className="makao-picker"
      onClose={cancel}
    >
      {joker ? (
        <>
          <p>{m.pickRank}</p>
          <div className="rank-options" role="group" aria-label={m.jokerRank}>
            {RANKS.map((r, i) => (
              <button
                type="button"
                key={r}
                aria-label={m.rank(r)}
                aria-pressed={i === picked}
                disabled={!ranks[i]}
                onClick={() => setPicked(i)}
              >
                {r}
              </button>
            ))}
          </div>
          <Suits
            allowed={(s) => picked !== null && allowed(13 * s + picked)}
            choose={(s) => select({ card: pending.card, as: 13 * s + picked! })}
          />
        </>
      ) : ace ? (
        <Suits choose={(s) => select(pending, s)} />
      ) : (
        <>
          <p>{m.rankRequest}</p>
          <div className="rank-options demand-options">
            {DEMANDS.map((n) => (
              <button key={n} type="button" onClick={() => select(pending, n)}>
                {n}
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}
