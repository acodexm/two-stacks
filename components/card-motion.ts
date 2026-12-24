import { useLayoutEffect, useRef, type RefObject } from "react";
import type { Card } from "@/game/cards";
import type { RoundView } from "@/game/protocol";
import { playedFace } from "@/game/makao";
import { sound } from "./audio";
import { printCard, type Print } from "./card-art";

export type Pose = { x: number; y: number; w: number; angle: number };
export function pose(element: HTMLElement): Pose {
  const face = element.querySelector<HTMLElement>(".in-hand") ?? element;
  const b = face.getBoundingClientRect();
  return {
    x: b.x + b.width / 2,
    y: b.y + b.height / 2,
    w: face.offsetWidth,
    angle: Number(element.dataset.angle ?? 0),
  };
}
function flightPrint(id: Print) {
  const el = printCard(id);
  el.className = "card-face";
  return el;
}

// Animate one physical card in screen space. It turns around its long edge
// while going through a raised midpoint, then settles into the actual DOM slot.
function fly(
  card: Print,
  start: Pose,
  end: Pose,
  delay: number,
  duration: number,
  flip: boolean,
  reveal?: HTMLElement,
  oldTop?: Card,
  back: Print = "back",
) {
  const node = document.createElement("div");
  node.className = "travelling";
  node.setAttribute("aria-hidden", "true");
  node.style.width = end.w + "px";
  node.appendChild(flightPrint(card));
  if (flip) node.appendChild(flightPrint(back));
  document.body.appendChild(node);
  const scale = start.w / end.w;
  const dx = end.x - start.x,
    dy = end.y - start.y;
  const height = Math.min(68, Math.hypot(dx, dy) * 0.19);
  const transform = (
    f: number,
    s: number,
    a: number,
    y: number,
    tilt: number,
    turn: number,
  ) =>
    "translate3d(" +
    (start.x + dx * f) +
    "px," +
    (start.y + dy * f - y) +
    "px,0) translate(-50%,-50%) perspective(1000px) rotateZ(" +
    a +
    "deg) rotateX(" +
    tilt +
    "deg) rotateY(" +
    turn +
    "deg) scale(" +
    s +
    ")";
  const animation = node.animate(
    [
      {
        transform: transform(0, scale, start.angle, 0, 0, flip ? 180 : 0),
        offset: 0,
      },
      {
        transform: transform(
          0.51,
          0.56 * (scale + 1),
          (start.angle + end.angle) / 2 + 7,
          height,
          -11,
          flip ? 86 : 3,
        ),
        offset: 0.45,
      },
      {
        transform: transform(0.96, 1.015, end.angle - 1, 4, 0, flip ? 4 : 0),
        offset: 0.89,
      },
      { transform: transform(1, 1, end.angle, 0, 0, 0), offset: 1 },
    ],
    { delay, duration, easing: "cubic-bezier(.27,.64,.34,1)", fill: "both" },
  );
  const hidden = reveal?.animate([{ opacity: 0 }, { opacity: 0 }], {
    duration: delay + duration,
  });
  let under: HTMLCanvasElement | undefined;
  if (oldTop !== undefined && reveal?.parentElement) {
    under = flightPrint(oldTop);
    under.classList.add("prior-top");
    reveal.parentElement.appendChild(under);
  }
  function clean() {
    // Release temporary pixel buffers without waiting for garbage collection.
    for (const canvas of node.querySelectorAll("canvas")) canvas.width = 0;
    if (under) under.width = 0;
    node.remove();
    hidden?.cancel();
    under?.remove();
  }
  animation.onfinish = clean;
  animation.oncancel = clean;
  return () => {
    animation.cancel();
    clean();
  };
}

export function useCardMotion(
  root: RefObject<HTMLDivElement | null>,
  game: RoundView,
  me: number,
  reduced: boolean,
) {
  const prior = useRef<RoundView | null>(null);
  const handPoses = useRef(new Map<Card, Pose>());
  const active = useRef(new Set<() => void>());
  const pending = useRef(new Map<Card, Pose>());
  function prepare() {
    const scene = root.current;
    if (!scene || reduced) return;
    pending.current.clear();
    for (const node of scene.querySelectorAll<HTMLElement>("[data-movable]")) {
      pending.current.set(Number(node.dataset.movable), pose(node));
    }
  }
  useLayoutEffect(() => {
    const flights = active.current;
    return () => {
      for (const cancel of flights) cancel();
      flights.clear();
    };
  }, []);
  useLayoutEffect(() => {
    const scene = root.current;
    if (!scene) return;
    const before = prior.current;
    prior.current = game;
    const events = game.events.filter(
      (e) => e.id > (before?.sequence ?? game.sequence),
    );
    const deck = scene.querySelector<HTMLElement>("[data-deck]")!;
    const start = pose(deck);
    function run(...args: Parameters<typeof fly>) {
      if (reduced) return;
      const stop = fly(...args);
      active.current.add(stop);
      setTimeout(() => active.current.delete(stop), args[3] + args[4] + 50);
    }
    const occupant = (seat: number) =>
      scene!.querySelector<HTMLElement>('[data-seat="' + seat + '"]');
    const cardNode = (id: Card) =>
      scene!.querySelector<HTMLElement>('[data-movable="' + id + '"]');
    const top = (index: number) =>
      scene!.querySelector<HTMLElement>('[data-top="' + index + '"]')!;
    const tops = game.kind === "makao" ? [game.top] : game.tops;
    const deal =
      (!before && !game.sequence) ||
      (game.kind === "stacks" &&
        before?.kind === "stacks" &&
        game.tiebreak > before.tiebreak);
    if (deal) {
      sound("deal");
      const time = before ? 500 : 0;
      game.hand.forEach((card, i) => {
        const node = cardNode(card);
        if (node) run(card, start, pose(node), time + 80 * i, 380, true, node);
      });
      if (!before)
        tops.forEach((card, i) => {
          const dest = top(i);
          run(card, start, pose(dest), 270 + 100 * i, 390, true, dest);
        });
      game.players.forEach((p, seat) => {
        const node = occupant(seat);
        if (seat === me || !p.count || !node) return;
        const to = pose(node);
        to.w = Math.min(54, start.w * 0.55);
        for (let i = 0; i < Math.min(p.count, 3); i++)
          run("back", start, to, time + 120 * i + seat * 24, 315, false);
      });
    }
    function react(seat: number, happy: boolean) {
      if (reduced) return;
      const owner =
        seat === me
          ? scene?.querySelector(".self")
          : occupant(seat)?.closest(".opponent");
      owner
        ?.querySelector(".avatar")
        ?.animate(
          happy
            ? [
                { transform: "translateY(0)" },
                { transform: "translateY(-9px) rotate(-12deg) scale(1.09)" },
                { transform: "translateY(1px) rotate(6deg) scale(.96)" },
                { transform: "translateY(-3px) rotate(-3deg)" },
                { transform: "translateY(0)" },
              ]
            : [
                { transform: "rotate(0)" },
                { transform: "rotate(-13deg) translateX(-3px)" },
                { transform: "rotate(10deg) translateX(3px)" },
                { transform: "rotate(-7deg) translateX(-2px)" },
                { transform: "rotate(0)" },
              ],
          { duration: 540, delay: 220, easing: "ease-out" },
        );
    }
    for (const event of events) {
      if (event.kind === "draw") {
        sound("shuffle");
        // On iOS, let the hand reflow directly. Avoid compositing extra
        // front/back canvases over a hand that is changing size.
        if (reduced || /iPhone|iPad|iPod/.test(navigator.userAgent)) continue;
        const amount = "count" in event ? event.count : 2;
        if (amount > 1) react(event.actor, false);
        if (event.actor === me) {
          game.hand
            .filter((c) => !before?.hand.includes(c))
            .slice(0, 8)
            .forEach((card, i) => {
              const node = cardNode(card);
              if (node)
                run(
                  card,
                  start,
                  pose(node),
                  i * Math.min(125, 450 / amount),
                  430,
                  true,
                  node,
                );
            });
        } else {
          const node = occupant(event.actor);
          if (node) {
            const to = pose(node);
            to.w = Math.min(56, start.w * 0.55);
            for (let i = 0; i < Math.min(6, amount); i++)
              run(
                "back",
                start,
                to,
                i * Math.min(120, 450 / amount),
                365,
                false,
              );
          }
        }
      }
      if (event.kind === "skip") react(event.actor, false);
      if (event.kind === "makaoPlay") {
        sound("place");
        if (event.call || event.blocked || event.cards.length > 1)
          react(event.actor, true);
        const dest = top(0);
        const origin = occupant(event.actor);
        const last = event.cards.length - 1;
        if (tops[0] !== playedFace(event.cards[last]) || reduced) continue;
        event.cards.forEach((p, i) => {
          const from = origin ? pose(origin) : handPoses.current.get(p.card);
          if (!from) return;
          if (origin) from.w = Math.min(65, start.w * 0.57);
          // A wild flips from the actual jester print to its declared face.
          run(
            playedFace(p),
            from,
            pose(dest),
            i * 82,
            420,
            !!origin || p.as !== undefined,
            i === last ? dest : undefined,
            i === last ? event.previous : undefined,
            p.as !== undefined ? p.card : "back",
          );
        });
        if (event.blocked)
          dest.animate(
            [
              { transform: "rotate(0)" },
              { transform: "translateX(-8%) rotate(-12deg)" },
              { transform: "translateX(10%) rotate(9deg)" },
              { transform: "rotate(0)" },
            ],
            { duration: 420, delay: 420 + 82 * last, easing: "ease-out" },
          );
      }
      if (event.kind === "play") {
        sound("place");
        if (!event.points) react(event.actor, true);
        const actor = occupant(event.actor);
        if (event.actor !== me && actor) {
          const from = pose(actor);
          from.w = Math.min(65, start.w * 0.57);
          event.plays.forEach(({ stack, card, previous }, i) => {
            const node = top(stack);
            if (tops[stack] === card)
              run(card, from, pose(node), i * 95, 415, true, node, previous);
          });
        } else if (!reduced) {
          event.plays.forEach(({ stack }) =>
            top(stack).animate(
              [{ scale: 1.04 }, { scale: 0.98 }, { scale: 1 }],
              { duration: 270 },
            ),
          );
        }
      }
    }
    if (game.kind === "makao" && !reduced) {
      handPoses.current.clear();
      for (const node of scene.querySelectorAll<HTMLElement>("[data-card]")) {
        // A long hand drags a copy outside the scrolling strip. Its original
        // stays in the strip and is no longer the start of the landing motion.
        const from = node.matches(".long-hand .dragging") ? top(0) : node;
        handPoses.current.set(Number(node.dataset.card), pose(from));
      }
    }
    if (
      !reduced &&
      before &&
      before.turn !== me &&
      game.turn === me &&
      game.phase !== "finished"
    )
      sound("turn");
    if (pending.current.size) {
      for (const [card, from] of pending.current) {
        const node = cardNode(card);
        if (!node) continue;
        const to = pose(node);
        if (
          Math.hypot(to.x - from.x, to.y - from.y) > Math.min(98, start.w * 1.1)
        )
          run(card, from, to, 0, 305, false, node);
      }
      pending.current.clear();
    }
  });
  return prepare;
}
