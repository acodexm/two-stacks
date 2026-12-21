"use client";
import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Card, Stack } from "@/game/cards";
import { useLanguage } from "./language";
import { CardFace } from "./cards";

interface HandProps {
  cards: Card[];
  disabled: boolean;
  selected: Card | null;
  fresh: Card[];
  pick: (c: Card) => void;
  over: (c: Card | null) => void;
  dragTarget: (s: Stack | null) => void;
  drop: (card: Card, stack: Stack) => void;
}
type Gesture = {
  id: number;
  card: Card;
  startX: number;
  startY: number;
  dragged: boolean;
};
type Drag = { card: Card; dx: number; dy: number };

function hitStack(x: number, y: number): Stack | null {
  for (const node of document.querySelectorAll<HTMLElement>("[data-stack]")) {
    const r = node.getBoundingClientRect();
    if (
      x >= r.left - 7 &&
      x <= r.right + 7 &&
      y >= r.top - 8 &&
      y <= r.bottom + 8
    )
      return Number(node.dataset.stack) as Stack;
  }
  return null;
}

export function Hand({
  cards,
  disabled,
  selected,
  fresh,
  pick,
  over,
  dragTarget,
  drop,
}: HandProps) {
  const { t } = useLanguage();
  const gesture = useRef<Gesture | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const skipClick = useRef(false);
  function down(e: PointerEvent<HTMLButtonElement>, card: Card) {
    if (disabled || e.button !== 0 || !e.isPrimary) return;
    skipClick.current = false;
    gesture.current = {
      id: e.pointerId,
      card,
      startX: e.clientX,
      startY: e.clientY,
      dragged: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || disabled) return;
    const dx = e.clientX - g.startX,
      dy = e.clientY - g.startY;
    if (!g.dragged && Math.hypot(dx, dy) < 7) return;
    g.dragged = true;
    setDrag({ card: g.card, dx, dy });
    over(g.card);
    dragTarget(hitStack(e.clientX, e.clientY));
  }
  function up(e: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (g.dragged) {
      skipClick.current = true;
      const stack = hitStack(e.clientX, e.clientY);
      if (!cancelled && stack !== null && !disabled) drop(g.card, stack);
      setDrag(null);
      over(null);
      dragTarget(null);
    }
  }
  return (
    <div
      className="hand"
      aria-label={t.hand}
      role="group"
      style={{ "--gaps": Math.max(cards.length - 1, 1) } as CSSProperties}
    >
      {cards.map((card, i) => {
        const offset = i - (cards.length - 1) / 2;
        const angle =
          Math.min(5.5, 26 / Math.max(1, cards.length - 1)) * offset;
        const held = drag?.card === card;
        const isPicked = selected === card;
        const style = {
          "--offset": offset,
          "--angle": angle + "deg",
          "--lift": (offset ** 2 / Math.max(cards.length - 1, 1)) * 0.116,
          "--z": i + 1,
          "--drag-x": held ? drag.dx + "px" : undefined,
          "--drag-y": held ? drag.dy + "px" : undefined,
        } as CSSProperties;
        return (
          <button
            key={card}
            className={
              "hand-card" +
              (held ? " dragging" : "") +
              (isPicked ? " picked" : "")
            }
            style={style}
            disabled={disabled}
            aria-label={
              t.cardName(card) + (fresh.includes(card) ? t.drawnCard : "")
            }
            data-angle={held ? 0 : angle}
            data-movable={card}
            data-card={card}
            aria-pressed={isPicked}
            onClick={(e) => {
              if (skipClick.current && e.detail > 0) {
                skipClick.current = false;
                return;
              }
              pick(card);
            }}
            onPointerDown={(e) => down(e, card)}
            onPointerMove={move}
            onPointerUp={(e) => up(e)}
            onPointerCancel={(e) => up(e, true)}
            onLostPointerCapture={(e) => up(e, true)}
            onPointerEnter={(e) => {
              if (!drag && !disabled && e.pointerType === "mouse") over(card);
            }}
            onPointerLeave={() => {
              if (!drag) over(null);
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible")) over(card);
            }}
            onBlur={() => over(null)}
          >
            <span className="in-hand">
              <CardFace card={card} />
              {fresh.includes(card) && <span className="fresh">{t.fresh}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
