"use client";
import { useEffect, useState } from "react";
import { Club, Crown, Diamond, Heart, Spade, Trophy } from "lucide-react";
import {
  cardName,
  isRed,
  points,
  rankText,
  suit,
  type Card,
} from "@/game/cards";
import type { TableView } from "@/game/protocol";
import type { Event, GameView } from "@/game/rules";
import { sound } from "./audio";
import { Avatar } from "./cards";
import { Message, Sheet } from "./ui";
import type { TableClient } from "./use-table";

function SmallCard({ card }: { card: Card }) {
  const Mark = [Spade, Heart, Club, Diamond][suit(card)];
  return (
    <span
      aria-label={cardName(card)}
      className={"inline-card" + (isRed(card) ? " red" : "")}
    >
      {rankText(card)}
      <Mark fill="currentColor" />
    </span>
  );
}
function Entry({ event, table }: { event: Event; table: TableView }) {
  if (event.kind === "recycle") return <>The deck was reshuffled.</>;
  const name = table.seats[event.actor].name;
  if (event.kind === "draw")
    return (
      <>
        <b>{name}</b> drew two cards.
      </>
    );
  if (event.kind === "tie")
    return (
      <>
        Tie-break {event.level} began with <b>{name}</b>.
      </>
    );
  if (event.kind === "lock")
    return (
      <>
        <b>{name}</b> went out, locking the deck.
      </>
    );
  if (event.kind === "win")
    return (
      <>
        <b>{name}</b> won the round.
      </>
    );
  return (
    <div className="log-play">
      <strong dir="auto">{name}</strong>
      <div>
        {event.plays.map((p) => (
          <span className="log-placement" key={p.stack}>
            <SmallCard card={p.card} /> on <SmallCard card={p.previous} />
          </span>
        ))}
      </div>
      <strong>{points(event.points)}</strong>
    </div>
  );
}

export function GameLog({
  table,
  game,
  close,
}: {
  table: TableView;
  game: GameView;
  close: () => void;
}) {
  return (
    <Sheet title="Turn history" className="game-log" onClose={close}>
      <p>Round {table.round} · Scores closest to zero lead.</p>
      <ul className="log-scores">
        {table.seats.map((s, i) => (
          <li key={s.name}>
            <Avatar id={s.avatar} />
            <strong dir="auto">{s.name}</strong>
            {i === table.me ? " (you)" : ""}
            <span>{game.players[i].count} cards</span>
            <b>{points(game.players[i].score)}</b>
          </li>
        ))}
      </ul>
      <h3>Latest moves</h3>
      {!game.events.length && <p>No cards played yet.</p>}
      <ol className="entries">
        {[...game.events].reverse().map((e) => (
          <li key={e.id}>
            <Entry event={e} table={table} />
          </li>
        ))}
      </ol>
      <button className="quiet" onClick={close}>
        Back to table
      </button>
    </Sheet>
  );
}

interface ResultProps {
  table: TableView;
  game: GameView;
  client: TableClient;
  reduced: boolean;
  log: () => void;
  leave: () => void;
}
export function Result({
  table,
  game,
  client,
  reduced,
  log,
  leave,
}: ResultProps) {
  const [ready, setReady] = useState(reduced);
  const own = table.me === game.winner;
  useEffect(() => {
    const timer = setTimeout(
      () => {
        setReady(true);
        if (own) sound("win");
      },
      reduced ? 0 : 780,
    );
    return () => clearTimeout(timer);
  }, [own, reduced]);
  if (!ready || game.winner === null) return null;
  const order = table.seats
    .map((s, i) => ({ ...s, i, ...game.players[i] }))
    .sort((a, b) => b.stage - a.stage || b.score - a.score);
  const host = table.host === table.me;
  const online = table.mode === "friends";
  return (
    <Sheet
      title={own ? "You won!" : table.seats[game.winner].name + " wins!"}
      className="result"
    >
      <div className="trophy">
        <Trophy />
      </div>
      <p>
        Round {table.round}
        {game.tiebreak > 0 ? " · Tie-break " + game.tiebreak : ""} complete
      </p>
      <ul className="standings">
        {order.map((s, i) => (
          <li key={s.name}>
            <Avatar id={s.avatar} />
            <span className="result-name">
              <strong dir="auto">{s.name}</strong>
              {s.i === table.me ? " (you)" : ""}
              <small>
                {s.wins} {s.wins === 1 ? "win" : "wins"}
                {s.stage ? " · Tie-break " + s.stage : ""}
              </small>
            </span>
            {i === 0 && <Crown />}
            <b>{points(s.score)} pts</b>
          </li>
        ))}
      </ul>
      {game.tiebreak > 0 && (
        <p className="result-note">
          Only tied leaders continued. The last tie-break decides the winner.
        </p>
      )}
      <Message error={client.error} />
      {host ? (
        <button
          className="primary"
          disabled={client.busy}
          onClick={() => void client.act({ type: "deal" })}
        >
          Play again
        </button>
      ) : (
        <p className="waiting">Waiting for the host to deal again…</p>
      )}
      {online && host && (
        <button
          className="quiet"
          disabled={client.busy}
          onClick={() => void client.act({ type: "lobby" })}
        >
          Back to lobby
        </button>
      )}
      <div className="result-links">
        <button onClick={log}>Turn history</button>
        <button
          disabled={client.busy}
          onClick={() => (online ? leave() : void client.leave())}
        >
          {online ? "Leave room" : "Main menu"}
        </button>
      </div>
    </Sheet>
  );
}
