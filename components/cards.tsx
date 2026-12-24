"use client";
import { memo, useEffect, useRef } from "react";
import { isJoker, isRed, rankText, suit } from "../game/cards";
import { paintCard, readyArt, type Print } from "./card-art";

export const CardFace = memo(function CardFace({
  card,
  large = false,
}: {
  card: Print;
  large?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    function paint() {
      try {
        paintCard(canvas, card, large);
        canvas.hidden = false;
      } catch {
        // A failed paint can leave opaque paper covering the SVG fallback.
        canvas.hidden = true;
      }
    }
    let live = true;
    canvas.addEventListener("contextrestored", paint);
    readyArt(card).then(() => {
      if (live) paint();
    });
    return () => {
      live = false;
      canvas.removeEventListener("contextrestored", paint);
    };
  }, [card, large]);
  const size = large ? 550 : 325;
  // Keep the card readable even when the browser discards canvas pixels.
  return (
    <span className="card-face printed-card" aria-hidden="true">
      {card !== "back" && (
        <svg
          viewBox="0 0 500 700"
          fill={isJoker(card) || isRed(card) ? "#b1242a" : "#161e1c"}
          fontFamily="Georgia, serif"
          fontWeight="bold"
          textAnchor="middle"
        >
          {isJoker(card) ? (
            <text x="250" y="370" fontSize="120">
              Joker
            </text>
          ) : (
            <>
              <text x="75" y="110" fontSize="100">
                {rankText(card)}
              </text>
              <text x="75" y="195" fontSize="86">
                {["♠", "♥", "♣", "♦"][suit(card)]}
              </text>
              <text x="250" y="445" fontSize="260">
                {rankText(card)}
              </text>
            </>
          )}
        </svg>
      )}
      <canvas
        key={String(card)}
        ref={ref}
        width={size}
        height={(size * 7) / 5}
      />
    </span>
  );
});

export function Avatar({ id }: { id: number }) {
  return (
    <span className="avatar" aria-hidden="true">
      <span
        style={{
          backgroundPosition:
            (id % 3) * 50 + "% " + Math.floor(id / 3) * 50 + "%",
        }}
      />
    </span>
  );
}

export function Back() {
  return <span aria-hidden="true" className="back-print" />;
}
