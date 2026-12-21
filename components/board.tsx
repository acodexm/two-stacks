"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Layers, LockKeyhole, Plus, Repeat2, Undo2 } from "lucide-react";
import { points, rankText, score, type Card, type Stack } from "@/game/cards";
import {
  blankDraft,
  pickCard,
  pickStack,
  placements,
  stage,
  type Draft,
} from "@/game/draft";
import type { TableView } from "@/game/protocol";
import type { GameView } from "@/game/rules";
import { sound } from "./audio";
import { useLanguage } from "./language";
import type { GameText } from "@/i18n/messages";
import { Avatar, Back, CardFace } from "./cards";
import { useCardMotion } from "./card-motion";
import { Hand } from "./hand";
import { Result } from "./results";
import { IconButton, Message } from "./ui";
import type { TableClient } from "./use-table";

interface Snapshot {
  game: GameView;
  table: TableView;
}

function Opponents({ game, table }: Snapshot) {
  const { t } = useLanguage();
  const others = Array.from(
    { length: table.seats.length - 1 },
    (_, i) => (table.me + 1 + i) % table.seats.length,
  );
  return (
    <section
      className="opponents"
      aria-label={t.otherPlayers}
      data-count={others.length}
    >
      {others.map((i) => {
        const s = table.seats[i],
          p = game.players[i];
        const active = game.turn === i && game.phase !== "finished";
        const out = p.count === 0;
        const label = [
          s.name,
          s.bot && t.computer,
          t.pointCount(p.score),
          t.cardCount(p.count),
          s.away && t.away,
          active && t.playing,
        ]
          .filter(Boolean)
          .join(", ");
        return (
          <div
            key={s.name}
            className={
              "opponent" + (active ? " active" : "") + (out ? " out" : "")
            }
            aria-label={label}
            title={label}
          >
            <div className="opponent-id">
              <Avatar id={s.avatar} />
              <div className="opponent-info">
                <div className="seat-name">
                  <strong dir="auto">{s.name}</strong>
                  {(s.away || s.bot) && (
                    <small>{s.away ? t.away : t.cpu}</small>
                  )}
                </div>
                <div className="seat-details">
                  <b>
                    {points(p.score)}
                    <span> {t.pts}</span>
                  </b>
                  <span>
                    <Layers />
                    {p.count}
                  </span>
                </div>
              </div>
            </div>
            <div className="hidden-hand" aria-hidden="true" data-seat={i}>
              {Array.from({ length: p.count }, (_, n) => {
                const pos = n - (p.count - 1) / 2;
                return (
                  <span
                    key={n}
                    style={
                      { "--pos": pos, "--arc": pos * pos } as CSSProperties
                    }
                  >
                    <Back />
                  </span>
                );
              })}
              {out && (
                <span className="out-label">
                  <Check />
                  {p.stage < game.tiebreak ? t.out : t.done}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

interface PileProps {
  stack: Stack;
  top: Card;
  depth: number;
  proposed: Card | null;
  candidate: Card | null;
  target: boolean;
  hovered: boolean;
  disabled: boolean;
  click: () => void;
}
function Pile({
  stack,
  top,
  depth,
  proposed,
  candidate,
  target,
  hovered,
  disabled,
  click,
}: PileProps) {
  const { t } = useLanguage();
  const empty = proposed === null;
  const preview = proposed ?? candidate;
  const delta = preview === null ? null : score(top, preview);
  const title = [
    t.stack(stack + 1),
    t.cardName(top),
    !empty && t.readyCard(t.cardName(proposed)),
    delta !== null && t.pointCount(delta),
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <button
      className={
        "stack pile" +
        (empty ? "" : " staged") +
        (target ? " targeted" : "") +
        (hovered ? " drop-target" : "") +
        (candidate !== null ? " available" : "")
      }
      type="button"
      disabled={disabled}
      onClick={click}
      data-stack={stack}
      aria-label={title}
      aria-pressed={target || !empty}
    >
      <span className="card-slot">
        {depth > 2 && <span className="under-sheet second" />}
        {depth > 1 && <span className="under-sheet first" />}
        <span className="top-card" data-top={stack}>
          <CardFace card={top} />
        </span>
        {!empty && (
          <span className="proposed-card" data-movable={proposed}>
            <CardFace card={proposed} />
            <span className="check-mark">
              <Check />
            </span>
          </span>
        )}
      </span>
      <span
        className={
          "pile-label" +
          (delta !== null ? " cost" : "") +
          (delta === 0 ? " free" : "")
        }
      >
        {delta === null ? (
          t.stack(stack + 1)
        ) : (
          <>
            {!empty && (
              <span className="on-rank">
                {rankText(proposed)} {t.on} {rankText(top)}
              </span>
            )}
            {points(delta)} {t.pt(delta)}
          </>
        )}
      </span>
    </button>
  );
}

function Stock({
  game,
  allowed,
  onDraw,
}: {
  game: GameView;
  allowed: boolean;
  onDraw: () => void;
}) {
  const { t } = useLanguage();
  const label = game.locked ? t.locked : game.drew ? t.drawn : t.draw;
  return (
    <button
      type="button"
      className={"pile stock" + (game.locked ? " locked" : "")}
      disabled={!allowed}
      onClick={onDraw}
      aria-label={label + ", " + t.stock(game.deckCount)}
    >
      <span
        className="card-slot"
        data-deck
        style={
          {
            "--stock": Math.max(3, Math.min(11, game.deckCount * 0.3)) + "px",
          } as CSSProperties
        }
      >
        <Back />
        <span className="stock-count">
          {game.locked ? <LockKeyhole /> : game.deckCount}
        </span>
      </span>
      <span className="pile-label">
        {game.locked ? <LockKeyhole /> : game.drew ? <Check /> : <Plus />}
        {label}
      </span>
    </button>
  );
}

function guideText(draft: Draft, g: GameView, me: number, t: GameText) {
  if (g.phase === "finished") return t.handsEmpty;
  if (g.turn !== me) {
    if (g.tiebreak > 0 && !g.contenders.includes(me)) return t.watchTie;
    if (!g.hand.length) return t.othersFinishing;
    if (g.drew) return t.drewTwo;
    if (g.locked) return g.tiebreak ? t.single : t.lockedWaiting;
    return t.waitTurn;
  }
  if (draft.target !== null) return t.pickFor(draft.target + 1);
  if (draft.selected !== null) return t.stackFor(t.cardName(draft.selected));
  const count = placements(draft).length;
  if (count === (g.tiebreak ? 1 : 2)) return t.confirm;
  if (count) return t.placeOn(draft.slots[0] === null ? 1 : 2);
  if (g.tiebreak) return t.playSingle;
  if (g.locked) return t.lockedTurn;
  if (g.drew) return t.drewTurn;
  return t.pick;
}

type BoardProps = Snapshot & {
  client: TableClient;
  reduced: boolean;
  leave: () => void;
  log: () => void;
  overlay: boolean;
};
export function Board({
  client,
  game,
  table,
  reduced,
  leave,
  log,
  overlay,
}: BoardProps) {
  const { t } = useLanguage();
  const me = table.me;
  const finished = game.phase === "finished",
    tie = game.tiebreak > 0;
  const mine = game.turn === me && !finished;
  const disabled = !mine || client.busy || client.offline;
  const lastPlay = game.events.findLast((e) => e.kind === "play");
  const turnStamp = lastPlay?.id ?? 0;
  const [draftState, setDraftState] = useState({
    stamp: turnStamp,
    plan: blankDraft(),
  });
  const [hover, setHover] = useState<Card | null>(null);
  const [dragTarget, setDragTarget] = useState<Stack | null>(null);
  const draft = turnStamp === draftState.stamp ? draftState.plan : blankDraft();
  const moves = placements(draft);
  const ready = moves.length === (tie ? 1 : 2);
  const total = moves.reduce(
    (sum, m) => sum + score(game.tops[m.stack], m.card),
    0,
  );
  const freeCards = game.hand.filter((c) => !draft.slots.includes(c));
  const pending =
    mine &&
    (moves.length > 0 || draft.selected !== null || draft.target !== null);
  const fresh = mine && game.drew ? game.hand.slice(-2) : [];
  const candidate = mine
    ? (draft.selected ??
      (hover !== null && freeCards.includes(hover) ? hover : null))
    : null;
  const scene = useRef<HTMLDivElement>(null);
  const prepare = useCardMotion(scene, game, me, reduced);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const recent = game.events.at(-1);
    const message =
      recent?.kind === "tie"
        ? t.tieNotice(recent.level)
        : recent?.kind === "lock"
          ? t.lockNotice(table.seats[recent.actor].name)
          : game.events.slice(-2).some((e) => e.kind === "recycle")
            ? t.shuffled
            : "";
    if (!message) return;
    setNotice(message);
    const timer = setTimeout(() => setNotice(""), 2600);
    return () => {
      clearTimeout(timer);
      setNotice("");
    };
  }, [game.sequence, t]); // eslint-disable-line react-hooks/exhaustive-deps

  function update(plan: Draft) {
    if (disabled) return;
    const placing = plan.slots.some((c, i) => c !== draft.slots[i]);
    if (placing) prepare();
    setHover(null);
    sound(placing ? "place" : "card");
    setDraftState({ stamp: turnStamp, plan });
  }

  function commit() {
    if (!ready || disabled) return;
    setHover(null);
    void client.act({ type: "play", plays: moves });
  }
  const swap = () =>
    update({
      slots: [draft.slots[1], draft.slots[0]],
      selected: null,
      target: null,
    });
  const pile = (stack: Stack) => (
    <Pile
      stack={stack}
      top={game.tops[stack]}
      depth={game.depth[stack]}
      proposed={draft.slots[stack]}
      candidate={candidate}
      target={draft.target === stack}
      hovered={dragTarget === stack}
      disabled={disabled}
      click={() => update(pickStack(draft, stack, tie))}
    />
  );

  return (
    <div ref={scene} className={"board" + (mine ? " my-turn" : "")}>
      <Opponents table={table} game={game} />
      <section className="piles" aria-label={t.piles}>
        {pile(0)}
        <Stock
          game={game}
          allowed={!disabled && !game.locked && !game.drew}
          onDraw={() => {
            setHover(null);
            void client.act({ type: "draw" });
          }}
        />
        {pile(1)}
      </section>
      <div className="turn-info" role="status" aria-live="polite">
        <strong>
          {finished
            ? t.complete
            : mine
              ? t.yourTurn
              : t.turn(table.seats[game.turn].name)}
        </strong>
        <span>
          {!finished && !mine && table.seats[game.turn].away
            ? t.cover
            : guideText(draft, game, me, t)}
        </span>
      </div>
      <div className="hand-area">
        {freeCards.length > 0 ? (
          <Hand
            cards={freeCards}
            disabled={disabled}
            selected={draft.selected}
            fresh={fresh}
            pick={(card) => update(pickCard(draft, card, tie))}
            over={setHover}
            dragTarget={setDragTarget}
            drop={(card, stack) => update(stage(draft, card, stack, tie))}
          />
        ) : (
          <div className="empty-hand">
            {ready
              ? t.ready
              : finished
                ? ""
                : game.contenders.includes(me)
                  ? t.empty
                  : t.watching}
          </div>
        )}
      </div>
      <footer className="my-row">
        <div className="self">
          <Avatar id={table.seats[me].avatar} />
          <div>
            <strong dir="auto">{table.seats[me].name}</strong>
            <span>
              {t.you} · {points(game.players[me].score)} {t.pts}
            </span>
          </div>
        </div>
        <div className="actions">
          {pending && (
            <IconButton
              label={t.undo}
              disabled={disabled}
              onClick={() => update(blankDraft())}
            >
              <Undo2 />
            </IconButton>
          )}
          {moves.length > 0 && (
            <IconButton
              label={ready && !tie ? t.swap : t.switchStack}
              disabled={disabled}
              onClick={swap}
            >
              <Repeat2 />
            </IconButton>
          )}
          <button
            type="button"
            className="primary commit"
            disabled={!ready || disabled || draft.selected !== null}
            onClick={commit}
          >
            {tie ? t.playCard : t.playCards}
            {ready && <span>{points(total)}</span>}
          </button>
        </div>
      </footer>
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
      {client.error && !overlay && (
        <div className="floating-error">
          <Message error={client.error} clear={client.clearError} />
        </div>
      )}
      {finished && !overlay && (
        <Result
          table={table}
          game={game}
          client={client}
          reduced={reduced}
          leave={leave}
          log={log}
        />
      )}
    </div>
  );
}
