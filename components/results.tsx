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
import { roundLabel, ScoreGrid } from "./scoreboard";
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
      <p>{roundLabel(table)} · Scores closest to zero lead.</p>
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
  const [leavingMatch, setLeavingMatch] = useState(false);
  const result = table.matchResult;
  const tied = !!result && result.leaders.length > 1;
  const own = result
    ? !tied && result.leaders[0] === table.me
    : table.me === game.winner;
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
  const winName = table.seats[result?.leaders[0] ?? game.winner].name;
  const title = tied
    ? result.offerExtra
      ? "Tied for first"
      : "Match drawn"
    : result
      ? own
        ? "You won the match!"
        : winName + " wins the match!"
      : own
        ? "You won the round!"
        : winName + " wins the round!";
  const disabled = client.busy || client.offline;
  const lobby = () => void client.act({ type: "lobby" });
  return (
    <Sheet title={title} className={"result" + (result ? " match-result" : "")}>
      <div className="trophy">
        <Trophy />
      </div>
      {result ? (
        <>
          <p>
            {table.round} {table.round === 1 ? "round" : "rounds"} complete
            {table.round > 1 && (
              <> · {table.seats[game.winner].name} won the last round</>
            )}
          </p>
          <ScoreGrid table={table} final />
          {result.offerExtra && (
            <p className="extra-note">
              {host
                ? "Play one more round with everyone or share first place."
                : "Waiting for the host to choose another round or a draw."}
            </p>
          )}
        </>
      ) : (
        <>
          <p>
            {roundLabel(table)}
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
              Only tied leaders continued. The last tie-break decides the
              winner.
            </p>
          )}
        </>
      )}
      <Message error={client.error} />
      {host &&
        (leavingMatch ? (
          <div className="end-match">
            <p>Return to the lobby and clear all wins from this match?</p>
            <button className="primary" disabled={disabled} onClick={lobby}>
              End match
            </button>
            <button className="quiet" onClick={() => setLeavingMatch(false)}>
              Keep playing
            </button>
          </div>
        ) : result?.offerExtra ? (
          <>
            <button
              className="primary"
              disabled={disabled}
              onClick={() => void client.act({ type: "extraRound" })}
            >
              Play one more round
            </button>
            <button
              className="quiet"
              disabled={disabled}
              onClick={() => void client.act({ type: "finishDraw" })}
            >
              Finish as a draw
            </button>
          </>
        ) : (
          <>
            <button
              className="primary"
              disabled={disabled}
              onClick={() =>
                void client.act(result ? { type: "rematch" } : { type: "deal" })
              }
            >
              {result ? "New match" : "Next round"}
            </button>
            {online && (
              <button
                className="quiet"
                disabled={disabled}
                onClick={() => (result ? lobby() : setLeavingMatch(true))}
              >
                Back to lobby
              </button>
            )}
          </>
        ))}
      {!host && !result?.offerExtra && (
        <p className="waiting">
          {result
            ? "Waiting for the host to start a new match…"
            : "Waiting for the host to deal the next round…"}
        </p>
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
