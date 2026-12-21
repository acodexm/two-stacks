"use client";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Crown, Trophy } from "lucide-react";
import type { TableView } from "@/game/protocol";
import { Avatar } from "./cards";
import { useLanguage } from "./language";
import type { GameText } from "@/i18n/messages";
import { IconButton, Sheet } from "./ui";

export function roundLabel({ round, roundLimit }: TableView, t: GameText) {
  return round <= roundLimit
    ? t.roundOf(round, roundLimit)
    : t.extra(round - roundLimit);
}

// Keep each player in the same row during a match. Only the final scorecard
// ranks the rows by wins. A shared lead gets a crown on every winning row.
export function ScoreGrid({
  table,
  final = false,
}: {
  table: TableView;
  final?: boolean;
}) {
  const { t } = useLanguage();
  const total = Math.max(table.roundLimit, table.round);
  // Keep the default four rounds and a possible extra round together.
  const size = Math.ceil(total / Math.ceil(total / 5));
  const [offset, setOffset] = useState(
    () => Math.floor((table.round - 1) / size) * size,
  );
  const columns = Array.from(
    { length: Math.min(size, total - offset) },
    (_, i) => offset + i + 1,
  );
  const wins = new Map(
    table.results.map(({ round, winner }) => [round, winner]),
  );
  const players = table.seats.map((s, seat) => ({ ...s, seat }));
  if (final) players.sort((a, b) => b.wins - a.wins);
  const active = table.game?.phase !== "finished" ? table.round : 0;
  return (
    <div className="scores">
      <table
        className="score-grid"
        aria-label={t.roundWins}
        data-rounds={columns.length}
      >
        <thead>
          <tr>
            <th scope="col">{t.player}</th>
            {columns.map((n) => (
              <th
                key={n}
                scope="col"
                aria-label={t.round(n)}
                aria-current={n === active ? "step" : undefined}
              >
                {n}
              </th>
            ))}
            <th scope="col">{t.wins}</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => {
            const winner = final && table.matchResult?.leaders.includes(p.seat);
            return (
              <tr
                key={p.seat}
                data-player={p.seat}
                className={winner ? "champion" : undefined}
              >
                <th scope="row" title={p.name}>
                  <span className="score-player">
                    <Avatar id={p.avatar} />
                    <span>
                      <strong dir="auto">{p.name}</strong>
                      {p.seat === table.me && <small>{t.you}</small>}
                    </span>
                  </span>
                </th>
                {columns.map((n) => {
                  const won = wins.get(n) === p.seat;
                  return (
                    <td
                      key={n}
                      className={n === active ? "current" : undefined}
                    >
                      {won ? (
                        <span className="win-mark" title={t.winMark(p.name, n)}>
                          <Check aria-hidden="true" />
                          <span className="sr-only">{t.wonRound(n)}</span>
                        </span>
                      ) : (
                        <span className="no-win" aria-hidden="true" />
                      )}
                    </td>
                  );
                })}
                <td className="win-count">
                  {winner && <Crown aria-label={t.first} />}
                  <b>{p.wins}</b>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {total > size && (
        <div className="score-pages">
          <IconButton
            label={t.previous}
            disabled={offset === 0}
            onClick={() => setOffset(offset - size)}
          >
            <ChevronLeft />
          </IconButton>
          <span aria-live="polite">
            {t.page(columns[0], columns.at(-1)!, total)}
          </span>
          <IconButton
            label={t.next}
            disabled={offset + size >= total}
            onClick={() => setOffset(offset + size)}
          >
            <ChevronRight />
          </IconButton>
        </div>
      )}
    </div>
  );
}

export function Scoreboard({ table }: { table: TableView }) {
  const { t } = useLanguage();
  return (
    <aside className="score-pad" aria-labelledby="score-heading">
      <h2 id="score-heading">
        <Trophy aria-hidden="true" />
        {t.scoreboard}
      </h2>
      <ScoreGrid table={table} />
    </aside>
  );
}

export function ScoreSheet({
  table,
  close,
}: {
  table: TableView;
  close: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Sheet title={t.scoreboard} className="score-sheet" onClose={close}>
      <p>
        {roundLabel(table, t)} · {t.checkGuide}
      </p>
      <ScoreGrid table={table} final={!!table.matchResult} />
      <button className="quiet" onClick={close}>
        {t.back}
      </button>
    </Sheet>
  );
}
