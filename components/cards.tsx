"use client";
import { memo, useEffect, useRef } from "react";
import { printCard, readyArt, type Print } from "./card-art";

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
    const paint = (printed: HTMLCanvasElement) => {
      canvas.width = printed.width;
      canvas.height = printed.height;
      canvas.getContext("2d")!.drawImage(printed, 0, 0);
    };
    const initial = printCard(card, large);
    paint(initial);
    let live = true;
    readyArt(card).then(() => {
      if (!live) return;
      const loaded = printCard(card, large);
      if (loaded !== initial) paint(loaded);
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
