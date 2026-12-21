"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { MAX_PLAYERS, points, RANKS, rankText, score } from "@/game/cards";
import { Sheet } from "./ui";
import { guides } from "@/i18n/guide";
import { makaoGuides } from "@/i18n/makao";
import type { GameRules, TableView } from "@/game/protocol";
import { LanguageSelect, useLanguage } from "./language";
import { Back, CardFace } from "./cards";

function RankPicker({
  label,
  rankLabel,
  card,
  set,
}: {
  label: string;
  rankLabel: string;
  card: number;
  set: (rank: number) => void;
}) {
  return (
    <label className="rank-picker">
      <span className="teaching-card">
        <CardFace card={card} />
      </span>
      <span className="rank-label">
        {label}
        <ChevronDown size={16} />
      </span>
      <select
        value={card % 13}
        aria-label={rankLabel}
        onChange={(e) => set(Number(e.currentTarget.value))}
      >
        {RANKS.map((r, i) => (
          <option key={r} value={i}>
            {r}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RulesGuide({
  kind,
  close,
  table,
}: {
  kind: GameRules["kind"];
  close: () => void;
  table: TableView | null;
}) {
  const { language, t } = useLanguage();
  const guide = guides[language];
  const makao = kind === "makao" ? makaoGuides[language] : null;
  const [page, setPage] = useState(0);
  const [top, setTop] = useState(2);
  const [card, setCard] = useState(4);
  const delta = score(top, card);
  return (
    <Sheet
      title={makao ? "Makao" : t.guide}
      onClose={close}
      className="guide"
      headerControl={<LanguageSelect />}
    >
      {table?.rules.kind === "makao" && (
        <p className="log-rules">
          {t.makao.table} ·{" "}
          {t.makaoOptions(
            table.rules,
            table.fillBots ? MAX_PLAYERS : table.seats.length,
          )}
        </p>
      )}
      <div className="segments">
        {(makao ?? guide).tabs.map((item, i) => (
          <button
            key={item}
            aria-pressed={page === i}
            onClick={() => setPage(i)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="lesson" key={page}>
        {page === 0 ? (
          <>
            <div className="example-row" aria-hidden="true">
              <span className="teaching-card">
                <CardFace card={makao ? 19 : 15} />
              </span>
              <span className="teaching-card">
                <Back />
              </span>
              <span className="teaching-card">
                <CardFace card={makao ? 6 : 10} />
              </span>
            </div>
          </>
        ) : page === 1 && !makao ? (
          <>
            <div className="example-row">
              <RankPicker
                label={guide.stack}
                rankLabel={guide.stackRank}
                card={top}
                set={setTop}
              />
              <output key={delta} className="example-score">
                {points(delta)}
                <span>{t.pointWord(delta)}</span>
              </output>
              <RankPicker
                label={guide.play}
                rankLabel={guide.playRank}
                card={card + 13}
                set={setCard}
              />
            </div>
            <p aria-live="polite">
              <strong>
                {rankText(card)} {t.on} {rankText(top)}
              </strong>{" "}
              {guide.skipped(Math.abs(delta))}
            </p>
          </>
        ) : null}
        {(makao
          ? makao.pages[page]
          : [guide.turn, guide.scoring, guide.winning][page]
        ).map(([lead, body]) => (
          <p key={lead}>
            <strong>{lead}</strong> {body}
          </p>
        ))}
      </div>
      <button
        className="primary"
        onClick={() => (page === 2 ? close() : setPage(page + 1))}
      >
        {(makao ?? guide).next[page]}
      </button>
    </Sheet>
  );
}
