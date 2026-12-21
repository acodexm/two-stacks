"use client";
import type { CSSProperties } from "react";
import { Check, Layers, LockKeyhole, Pause, Plus } from "lucide-react";
import { points } from "@/game/cards";
import type { TableView, RoundView } from "@/game/protocol";
import { Avatar, Back } from "./cards";
import { useLanguage } from "./language";
import { Result } from "./results";
import { Message } from "./ui";
import type { TableClient } from "./use-table";

export type BoardProps<G extends RoundView> = {
  game: G;
  table: TableView;
  client: TableClient;
  reduced: boolean;
  leave: () => void;
  log: () => void;
  overlay: boolean;
};

export function Callout({ game, seat }: { game: RoundView; seat: number }) {
  const { t } = useLanguage();
  if (game.kind !== "makao") return null;
  const play = game.events.findLast((e) => e.kind === "makaoPlay");
  if (!play || play.actor !== seat) return null;
  const message = play.finish
    ? t.makao.finish
    : play.stop
      ? t.makao.stop
      : play.call
        ? t.makao.call
        : play.blocked
          ? t.makao.block
          : "";
  if (!message) return null;
  return (
    <span className="callout" key={play.id} role="status">
      {message}
    </span>
  );
}

export function Opponents({
  game,
  table,
}: {
  game: RoundView;
  table: TableView;
}) {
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
          "score" in p && t.pointCount(p.score),
          "skip" in p && p.skip > 0 && t.makao.skip(p.skip),
          t.cardCount(p.count),
          s.away && t.away,
          active && t.playing,
        ]
          .filter(Boolean)
          .join(", ");
        const visibleBacks = Math.min(7, p.count);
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
                  {"score" in p ? (
                    <b>
                      {points(p.score)}
                      <span> {t.pts}</span>
                    </b>
                  ) : p.skip ? (
                    <b className="paused" title={t.makao.skip(p.skip)}>
                      <Pause />
                      {p.skip}
                    </b>
                  ) : null}
                  <span>
                    <Layers />
                    {p.count}
                  </span>
                </div>
              </div>
            </div>
            <div className="hidden-hand" aria-hidden="true" data-seat={i}>
              {Array.from({ length: visibleBacks }, (_, n) => {
                const pos = n - (visibleBacks - 1) / 2;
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
                  {"stage" in p &&
                  game.kind === "stacks" &&
                  p.stage < game.tiebreak
                    ? t.out
                    : t.done}
                </span>
              )}
            </div>
            <Callout game={game} seat={i} />
          </div>
        );
      })}
    </section>
  );
}

export function Stock({
  game,
  allowed,
  onDraw,
}: {
  game: RoundView;
  allowed: boolean;
  onDraw: () => void;
}) {
  const { t } = useLanguage();
  const locked =
    game.kind === "stacks" ? game.locked : game.effect?.kind === "skip";
  const label = locked
    ? t.locked
    : game.drew
      ? t.drawn
      : game.kind === "stacks"
        ? t.draw
        : t.makao.draw(game.effect?.kind === "attack" ? game.effect.count : 1);
  return (
    <button
      type="button"
      className={"pile stock" + (locked ? " locked" : "")}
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
          {locked ? <LockKeyhole /> : game.deckCount}
        </span>
      </span>
      <span className="pile-label">
        {locked ? <LockKeyhole /> : game.drew ? <Check /> : <Plus />}
        {label}
      </span>
    </button>
  );
}

export function TableDialogs({
  client,
  game,
  table,
  reduced,
  leave,
  log,
  overlay,
}: BoardProps<RoundView>) {
  if (overlay) return null;
  return (
    <>
      {client.error && game.phase !== "finished" && (
        <div className="floating-error">
          <Message error={client.error} clear={client.clearError} />
        </div>
      )}
      {game.phase === "finished" && (
        <Result
          table={table}
          game={game}
          client={client}
          reduced={reduced}
          leave={leave}
          log={log}
        />
      )}
    </>
  );
}
