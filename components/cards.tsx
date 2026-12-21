"use client";
import { memo, useEffect, useRef } from "react";
import { printCard, readyArt, type Print } from "./card-art";
import { ANIMALS } from "@/game/protocol";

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
    const paint = () => {
      const printed = printCard(card, large);
      canvas.width = printed.width;
      canvas.height = printed.height;
      canvas.getContext("2d")!.drawImage(printed, 0, 0);
    };
    paint();
    let live = true;
    readyArt().then(() => {
      if (live) paint();
    });
    return () => {
      live = false;
    };
  }, [card, large]);
  return (
    <canvas
      aria-hidden="true"
      className="card-face"
      ref={ref}
      width={325}
      height={455}
    />
  );
});

export function Avatar({ id, label }: { id: number; label?: boolean }) {
  return (
    <span
      className="avatar"
      aria-label={label ? ANIMALS[id] : undefined}
      aria-hidden={!label}
    >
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
