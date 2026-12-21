"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Undo2 } from "lucide-react";
import {
  FIRST_JOKER,
  isJoker,
  rank,
  type Card,
  type Stack,
} from "@/game/cards";
import {
  canDrawMakao,
  canLead,
  canPlayCard,
  effectAfter,
  playedFace,
  type MakaoCard,
  type MakaoPlay,
  type MakaoView,
} from "@/game/makao";
import type { GameText } from "@/i18n/messages";
import { sound } from "./audio";
import { useCardMotion } from "./card-motion";
import { readyArt } from "./card-art";
import { Avatar, CardFace } from "./cards";
import { Hand } from "./hand";
import { useLanguage } from "./language";
import { MakaoPicker } from "./makao-picker";
import {
  Callout,
  Opponents,
  Stock,
  TableDialogs,
  type BoardProps,
} from "./table-pieces";
import { IconButton } from "./ui";

function MakaoPile({ game, drop }: { game: MakaoView; drop: boolean }) {
  const { t } = useLanguage();
  const m = t.makao;
  const label = m.requirements(game.effect, game.top) || m.pile;
  const top = t.cardName(game.top);
  const recent = game.events.findLast((e) => e.kind === "makaoPlay");
  const block = recent?.blocked && recent.id === game.sequence;
  return (
    <div
      className={"pile stack makao-pile" + (drop ? " drop-target" : "")}
      role="img"
      aria-label={
        label + ", " + (game.wildTop ? "Joker " + m.as + " " : "") + top
      }
      data-stack={0}
    >
      <span className="card-slot">
        {game.depth > 2 && <span className="under-sheet second" />}
        {game.depth > 1 && <span className="under-sheet first" />}
        <span className="top-card" data-top={0}>
          <CardFace card={game.top} />
          {game.wildTop && <span className="wild-mark">Joker</span>}
        </span>
        {!!block && (
          <span key={recent.id} aria-hidden="true" className="blocked-count">
            +{recent.blocked}
          </span>
        )}
      </span>
      <span className={"pile-label" + (game.effect ? " cost" : "")}>
        {label}
      </span>
    </div>
  );
}

type Selection = {
  stamp: number;
  cards: MakaoCard[];
  suit?: number;
  demand?: number;
  pending?: MakaoCard;
  call?: boolean;
  stop?: boolean;
};

function advice(g: MakaoView, playable: boolean, t: GameText) {
  const m = t.makao;
  if (g.drew) return m.playDrawn;
  switch (g.effect?.kind) {
    case "attack":
      return m.defend;
    case "skip":
      return m.wait;
    case "suit":
      return playable ? m.suitRequest(g.effect.suit) : m.noMatch;
    case "demand":
      return playable ? m.demand(g.effect.rank, rank(g.top) === 10) : m.noMatch;
    default:
      return playable ? m.match : m.noMatch;
  }
}

export function MakaoBoard(props: BoardProps<MakaoView>) {
  const { client, game, table, reduced } = props;
  const { t } = useLanguage();
  const m = t.makao;
  const scene = useRef<HTMLDivElement>(null);
  useCardMotion(scene, game, table.me, reduced);
  const jokers = table.rules.kind === "makao" && table.rules.jokers;
  useEffect(() => {
    if (jokers) void readyArt(FIRST_JOKER);
  }, [jokers]);
  const [target, setTarget] = useState<Stack | null>(null);
  const empty: Selection = { stamp: game.sequence, cards: [] };
  const [selection, setSelection] = useState<Selection>(empty);
  // A poll or language change keeps a private selection. A move, including
  // a substitute's turn while this tab was away, always invalidates it.
  const draft = selection.stamp === game.sequence ? selection : empty;
  const { cards, suit, demand, stop, call, pending } = draft;
  const count = cards.length;
  const left = game.hand.length - count;
  const ready = count === 1 || count === 3 || count === 4;
  const finished = game.phase === "finished";
  const mine = game.turn === table.me && !finished;
  const disabled = !mine || client.busy || client.offline;
  const playable = game.hand.some((c) => canPlayCard(game, c));
  const canDraw = canDrawMakao(game);
  const canPass = game.drew || game.effect?.kind === "skip";
  const showCall = mine && ready && left === 1;
  const missed = game.missed;
  const showStop = mine && missed !== null && playable;
  const firstRank = count ? rank(playedFace(cards[0])) : null;
  const matches = (c: Card) => isJoker(c) || rank(c) === firstRank;
  const canAdd =
    !game.drew &&
    count > 0 &&
    count < 4 &&
    game.hand.filter(matches).length >= 3;
  const isSelected = (c: Card) => cards.some((p) => p.card === c);
  const available = (c: Card) =>
    isSelected(c) || (canAdd && matches(c)) || canPlayCard(game, c);
  const showOptions = (p: MakaoCard) => setSelection({ ...draft, pending: p });

  function select(p: MakaoCard, choice?: number) {
    const value = rank(playedFace(p));
    if (canAdd && value === firstRank) {
      setSelection({
        ...draft,
        cards: [...cards, p],
        pending: undefined,
        call: false,
      });
    } else if ((value === 0 || value === 10) && choice === undefined) {
      showOptions(p);
    } else {
      setSelection({
        ...empty,
        cards: [p],
        stop,
        suit: value === 0 ? choice : undefined,
        demand: value === 10 ? choice : undefined,
      });
    }
  }

  function pick(card: Card) {
    if (disabled || !available(card)) return;
    sound("card");
    if (isSelected(card)) {
      const remaining = cards.filter((p) => p.card !== card);
      if (remaining.length && canLead(game, playedFace(remaining[0])))
        setSelection({ ...draft, cards: remaining, call: false });
      else setSelection({ ...empty, stop });
    } else if (isJoker(card)) showOptions({ card });
    else select({ card });
  }
  const play: MakaoPlay = {
    type: "makaoPlay",
    cards,
    suit,
    demand,
    call,
    stop,
  };
  const upcoming = ready ? effectAfter(game, play) : null;
  const preview = left > 0 ? m.effectName(upcoming) : "";
  const calling = showCall || showStop;
  const drawCount = game.effect?.kind === "attack" ? game.effect.count : 1;
  const fallback = mine && (canPass || (!playable && canDraw));
  const primary =
    count || !fallback
      ? count > 1
        ? t.playCards
        : t.playCard
      : game.effect?.kind === "skip"
        ? m.skip(game.effect.count)
        : game.drew
          ? m.pass
          : m.draw(drawCount);
  function prompt() {
    if (finished) return m.firstOut;
    if (!mine) {
      if (table.seats[game.turn].away) return t.cover;
      if (game.players[table.me].skip)
        return m.skip(game.players[table.me].skip);
      return m.requirements(game.effect, game.top) || t.waitTurn;
    }
    if (count === 2) return m.completeSet;
    if (showCall && !call) return m.lastCard;
    if (showStop && !stop) return m.missed(table.seats[missed].name);
    if (!ready) return advice(game, playable, t);
    if (left === 0 && count > 1) return m.finish;
    if (game.effect?.kind === "attack" && !upcoming) return m.block;
    if (canAdd && count === 1) return m.addSet;
    return count > 1
      ? m.set(count)
      : t.readyCard(t.cardName(playedFace(cards[0])));
  }
  const me = table.seats[table.me];
  return (
    <div className={"board makao-board" + (mine ? " my-turn" : "")} ref={scene}>
      <Opponents table={table} game={game} />
      <section className="piles" aria-label={t.piles}>
        <Stock
          game={game}
          allowed={!disabled && !count && canDraw}
          onDraw={() => void client.act({ type: "draw" })}
        />
        <MakaoPile game={game} drop={target !== null} />
      </section>
      <div className="turn-info" role="status" aria-live="polite">
        <strong>
          {finished
            ? t.complete
            : mine
              ? t.yourTurn
              : t.turn(table.seats[game.turn].name)}
          {calling && preview && (
            <span className="call-preview">{preview}</span>
          )}
        </strong>
        <span>{prompt()}</span>
      </div>
      <div className="hand-area">
        <Hand
          cards={game.hand}
          disabled={disabled}
          selected={cards.map((p) => p.card)}
          available={mine ? available : undefined}
          declared={(c) => cards.find((p) => p.card === c)?.as}
          fresh={mine && game.drew ? game.hand.slice(-1) : []}
          pick={pick}
          dragTarget={setTarget}
          drop={pick}
        />
      </div>
      <footer className="my-row">
        <Callout game={game} seat={table.me} />
        <div className="self">
          <Avatar id={me.avatar} />
          <div>
            <strong dir="auto">{me.name}</strong>
            <span>
              {t.you} · {t.cardCount(game.hand.length)}
            </span>
          </div>
        </div>
        <div className="actions">
          {!!count && (
            <IconButton
              label={t.undo}
              disabled={disabled}
              onClick={() => setSelection(empty)}
            >
              <Undo2 />
            </IconButton>
          )}
          {showStop && (
            <button
              className="makao-call"
              aria-pressed={!!stop}
              type="button"
              disabled={disabled}
              onClick={() => setSelection({ ...draft, stop: !stop })}
            >
              {stop && <Check />} {m.stop}
            </button>
          )}
          {showCall && (
            <button
              className="makao-call"
              aria-pressed={!!call}
              type="button"
              disabled={disabled}
              onClick={() => setSelection({ ...draft, call: !call })}
            >
              {call && <Check />} {m.call}
            </button>
          )}
          <button
            type="button"
            className="primary commit"
            disabled={disabled || (count ? !ready : !fallback)}
            onClick={() =>
              void client.act(
                ready ? play : { type: canPass ? "pass" : "draw" },
              )
            }
          >
            {primary}
            {!calling && preview && <span>{preview}</span>}
          </button>
        </div>
      </footer>
      {pending && !props.overlay && mine && (
        <MakaoPicker
          key={pending.as ?? pending.card}
          pending={pending}
          allowed={(c) => (canAdd ? rank(c) === firstRank : canLead(game, c))}
          select={select}
          cancel={() => setSelection({ ...draft, pending: undefined })}
        />
      )}
      <TableDialogs {...props} />
    </div>
  );
}
