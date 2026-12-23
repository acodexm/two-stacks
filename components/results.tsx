"use client";
import { useEffect, useState } from "react";
import { Club, Crown, Diamond, Heart, Spade, Trophy } from "lucide-react";
import {
  isJoker,
  isRed,
  points,
  rankText,
  suit,
  type Card,
} from "@/game/cards";
import type { MakaoEvent } from "@/game/makao";
import type { RoundView, TableView } from "@/game/protocol";
import type { Event } from "@/game/rules";
import { sound } from "./audio";
import { useLanguage } from "./language";
import { Avatar } from "./cards";
import { roundLabel, ScoreGrid } from "./scoreboard";
import { Message, Sheet } from "./ui";
import type { TableClient } from "./use-table";

function SmallCard({ card }: { card: Card }) {
  const { t } = useLanguage();
  if (isJoker(card)) return <b>{t.cardName(card)}</b>;
  const Mark = [Spade, Heart, Club, Diamond][suit(card)];
  return (
    <span
      aria-label={t.cardName(card)}
      className={"inline-card" + (isRed(card) ? " red" : "")}
    >
      {rankText(card)}
      <Mark fill="currentColor" />
    </span>
  );
}
function Entry({
  event,
  table,
}: {
  event: Event | MakaoEvent;
  table: TableView;
}) {
  const { t } = useLanguage();
  if (event.kind === "recycle") return <>{t.reshuffled}</>;
  const name = table.seats[event.actor].name;
  if (event.kind === "draw")
    return (
      <>
        <b>{name}</b>{" "}
        {"count" in event ? t.logMakaoDraw(event.count) : t.logDraw}
        {"penalty" in event && event.penalty && " " + t.makao.penalty + "."}
      </>
    );
  if (event.kind === "skip" || event.kind === "pass")
    return (
      <>
        <b>{name}</b> {event.kind === "skip" ? t.makao.skipped : t.makao.passed}
      </>
    );
  if (event.kind === "makaoPlay") {
    const note = event.blocked
      ? t.makao.block
      : t.makao.effectName(event.effect);
    return (
      <div className="makao-entry">
        <b dir="auto">{name}</b> {t.makao.played}{" "}
        {event.cards.map(({ card, as }) => (
          <span key={card}>
            <SmallCard card={card} />
            {as !== undefined && (
              <>
                {" "}
                {t.makao.as} <SmallCard card={as} />
              </>
            )}
          </span>
        ))}
        {note && " · " + note}
        {event.call && <b> {t.makao.call}</b>}
        {event.stop && <b> {t.makao.stop}</b>}
        {event.finish && <b> {t.makao.finish}</b>}
      </div>
    );
  }
  if (event.kind === "tie")
    return (
      <>
        {t.logTie(event.level)} <b>{name}</b>.{" "}
        {event.players.map((i) => table.seats[i].name).join(", ")}
        {event.score !== undefined && " · " + points(event.score) + " " + t.pts}
      </>
    );
  if (event.kind === "lock")
    return (
      <>
        <b>{name}</b> {t.logLock}
      </>
    );
  if (event.kind === "win")
    return (
      <>
        <b>{name}</b> {t.logWin}
      </>
    );
  return (
    <div className="log-play">
      <strong dir="auto">{name}</strong>
      <div>
        {event.plays.map((p) => (
          <span className="log-placement" key={p.stack}>
            <SmallCard card={p.card} /> {t.on} <SmallCard card={p.previous} />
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
  game: RoundView;
  close: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Sheet title={t.history} className="game-log" onClose={close}>
      <p>
        {roundLabel(table, t)} ·{" "}
        {game.kind === "makao" ? t.makao.firstOut : t.closest}
        {table.rules.kind === "makao" && (
          <small className="log-rules">
            {t.makaoOptions(table.rules, table.seats.length)}
          </small>
        )}
      </p>
      <ul className="log-scores">
        {table.seats.map((s, i) => (
          <li key={s.name}>
            <Avatar id={s.avatar} />
            <strong dir="auto">{s.name}</strong>
            {i === table.me ? " " + t.youNote : ""}
            <span>{t.cardCount(game.players[i].count)}</span>
            {game.kind === "stacks" && <b>{points(game.players[i].score)}</b>}
          </li>
        ))}
      </ul>
      <h3>{t.latest}</h3>
      {!game.events.length && <p>{t.noCards}</p>}
      <ol className="entries">
        {[...game.events].reverse().map((e) => (
          <li key={e.id}>
            <Entry event={e} table={table} />
          </li>
        ))}
      </ol>
      <button className="quiet" onClick={close}>
        {t.back}
      </button>
    </Sheet>
  );
}

interface ResultProps {
  table: TableView;
  game: RoundView;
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
  const { t } = useLanguage();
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
  const tie = game.kind === "stacks" ? game.tiebreak : 0;
  const firstTie =
    game.kind === "stacks"
      ? game.events.find((e) => e.kind === "tie" && e.level === 1)
      : undefined;
  const order = table.seats
    .map((s, i) => {
      const p = game.players[i];
      return {
        ...s,
        i,
        count: p.count,
        stage: "stage" in p ? p.stage : 0,
        score: "score" in p ? p.score : 0,
      };
    })
    .sort((a, b) =>
      game.kind === "makao"
        ? a.count - b.count
        : b.stage - a.stage || b.score - a.score,
    );
  const host = table.host === table.me;
  const online = table.mode === "friends";
  const winName = table.seats[result?.leaders[0] ?? game.winner].name;
  const title = tied
    ? result.offerExtra
      ? t.tied
      : t.drawnMatch
    : result
      ? own
        ? t.youWon
        : t.matchWinner(winName)
      : own
        ? t.youWonRound
        : t.roundWinner(winName);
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
            {t.roundsComplete(table.round)}
            {table.round > 1 && (
              <> · {t.lastRound(table.seats[game.winner].name)}</>
            )}
          </p>
          <ScoreGrid table={table} final />
          {result.offerExtra && (
            <p className="extra-note">{host ? t.extraOffer : t.waitChoice}</p>
          )}
        </>
      ) : (
        <>
          <p>
            {t.roundComplete(
              roundLabel(table, t) + (tie > 0 ? " · " + t.tie(tie) : ""),
            )}
          </p>
          <ul className="standings">
            {order.map((s, i) => (
              <li key={s.name}>
                <Avatar id={s.avatar} />
                <span className="result-name">
                  <strong dir="auto">{s.name}</strong>
                  {s.i === table.me ? " " + t.youNote : ""}
                  <small>
                    {t.winsCount(s.wins)}
                    {s.stage ? " · " + t.tie(s.stage) : ""}
                  </small>
                </span>
                {i === 0 && <Crown />}
                <b>
                  {game.kind === "makao"
                    ? t.cardCount(s.count)
                    : (s.stage &&
                      firstTie?.kind === "tie" &&
                      firstTie.score !== undefined
                        ? points(firstTie.score) + " → "
                        : "") +
                      points(s.score) +
                      " " +
                      t.pts}
                </b>
              </li>
            ))}
          </ul>
          {tie > 0 && <p className="result-note">{t.tieNote}</p>}
        </>
      )}
      <Message error={client.error} />
      {host &&
        (leavingMatch ? (
          <div className="end-match">
            <p>{t.reset}</p>
            <button className="primary" disabled={disabled} onClick={lobby}>
              {t.end}
            </button>
            <button className="quiet" onClick={() => setLeavingMatch(false)}>
              {t.keepPlaying}
            </button>
          </div>
        ) : result?.offerExtra ? (
          <>
            <button
              className="primary"
              disabled={disabled}
              onClick={() => void client.act({ type: "extraRound" })}
            >
              {t.anotherRound}
            </button>
            <button
              className="quiet"
              disabled={disabled}
              onClick={() => void client.act({ type: "finishDraw" })}
            >
              {t.finishDraw}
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
              {result ? t.newMatch : t.nextRound}
            </button>
            {online && (
              <button
                className="quiet"
                disabled={disabled}
                onClick={() => (result ? lobby() : setLeavingMatch(true))}
              >
                {t.lobby}
              </button>
            )}
          </>
        ))}
      {!host && !result?.offerExtra && (
        <p className="waiting">{result ? t.waitNew : t.waitDeal}</p>
      )}
      <div className="result-links">
        <button onClick={log}>{t.history}</button>
        <button
          disabled={client.busy}
          onClick={() => (online ? leave() : void client.leave())}
        >
          {online ? t.leaveRoom : t.menu}
        </button>
      </div>
    </Sheet>
  );
}
