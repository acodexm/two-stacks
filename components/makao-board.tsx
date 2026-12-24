"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Undo2 } from "lucide-react";
import {
  face,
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
  canPlaySet,
  canStack,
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
  pending?: { play: MakaoCard; dropped: boolean };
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
  const { cards, call, pending } = draft;
  const count = cards.length;
  const left = game.hand.length - count;
  const finished = game.phase === "finished";
  const mine = game.turn === table.me && !finished;
  const disabled = !mine || client.busy || client.offline;
  const playable = game.hand.some((c) => canPlayCard(game, c));
  const canDraw = canDrawMakao(game);
  const canPass = game.drew || game.effect?.kind === "skip";
  const missed = game.missed;
  const showStop = mine && game.stopMakao && missed !== null && playable;
  const stop = showStop && draft.stop;
  const last = count ? playedFace(cards[count - 1]) : null;
  const selected = cards.map((p) => p.card);
  const stackable = new Set(
    !canPlaySet(game) || last === null
      ? []
      : game.hand.filter(
          (c) =>
            !selected.includes(c) && (isJoker(c) || canStack(last, face(c))),
        ),
  );
  const canAdd = stackable.size > 0;
  const available = (c: Card) =>
    selected.includes(c) ||
    stackable.has(c) ||
    ((last === null || rank(c) !== rank(last)) && canPlayCard(game, c));
  function proposal(next: Selection): MakaoPlay | null {
    if (next.pending || !next.cards.length) return null;
    return {
      type: "makaoPlay",
      cards: next.cards,
      suit: next.suit,
      demand: next.demand,
      call: game.hand.length - next.cards.length === 1 && next.call,
      stop: showStop && next.stop,
    };
  }

  // Only the drop and its required choices can submit a move. A tap, poll
  // or cancelled picker must leave the selection editable.
  function select(p: MakaoCard, dropped: boolean, choice?: number) {
    if (disabled) return;
    const value = rank(playedFace(p));
    const append = stackable.has(p.card);
    if (
      (isJoker(p.card) && p.as === undefined) ||
      (!append && (value === 0 || value === 10) && choice === undefined)
    ) {
      setSelection({ ...draft, pending: { play: p, dropped } });
      return;
    }
    const chosen = append ? [...cards, p] : [p];
    const next: Selection = {
      ...empty,
      cards: chosen,
      stop,
      call: call && game.hand.length - chosen.length === 1,
      suit: append ? draft.suit : value === 0 ? choice : undefined,
      demand: append ? draft.demand : value === 10 ? choice : undefined,
    };
    setSelection(next);
    const action = proposal(next);
    // Let the player call before a drop can incur a missed-call penalty.
    const needsCall =
      game.stopMakao && game.hand.length - chosen.length === 1 && !next.call;
    if (dropped && action && !needsCall) return client.act(action);
  }

  const play = proposal(draft);
  const ready = !!play;
  const showCall = mine && ready && left === 1;

  function pick(card: Card, dropped = false) {
    if (disabled || pending || !available(card)) return;
    sound("card");
    if (!selected.includes(card)) return select({ card }, dropped);
    if (dropped) return play ? client.act(play) : undefined;
    const remaining = cards.filter((p) => p.card !== card);
    if (
      remaining.length &&
      (!game.drew || card !== game.hand.at(-1)) &&
      canLead(game, playedFace(remaining[0]))
    )
      setSelection({ ...draft, cards: remaining, call: false });
    else setSelection({ ...empty, stop });
  }
  const upcoming = play ? effectAfter(game, play) : null;
  const preview = left > 0 ? m.effectName(upcoming) : "";
  const calling = showCall || showStop;
  const fallback = mine && (canPass || (!playable && canDraw));
  const defending = game.drew && game.effect?.kind === "attack";
  function actionLabel() {
    if (count || !fallback) return count > 1 ? t.playCards : t.playCard;
    if (game.effect?.kind === "skip") return m.skip(game.effect.count);
    if (game.effect?.kind === "attack")
      return game.drew
        ? m.drawMore(game.effect.count - 1)
        : m.draw(game.effect.count);
    return game.drew ? m.pass : m.draw(1);
  }
  function prompt() {
    if (finished) return m.firstOut;
    if (!mine) {
      if (table.seats[game.turn].away) return t.cover;
      if (game.players[table.me].skip)
        return m.skip(game.players[table.me].skip);
      return m.requirements(game.effect, game.top) || t.waitTurn;
    }
    if (defending && !count) return m.drawnDefense;
    if (game.stopMakao && showCall && !call) return m.lastCard;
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
          selected={selected}
          available={mine ? available : undefined}
          stackable={mine ? stackable : undefined}
          declared={(c) => cards.find((p) => p.card === c)?.as}
          fresh={mine && game.drew ? game.hand.slice(-1) : []}
          pick={pick}
          dragTarget={setTarget}
          drop={(card) => pick(card, true)}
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
              void client.act(play ?? { type: canPass ? "pass" : "draw" })
            }
          >
            {actionLabel()}
            {!calling && preview && <span>{preview}</span>}
          </button>
        </div>
      </footer>
      {pending && !props.overlay && mine && (
        <MakaoPicker
          key={pending.play.as ?? pending.play.card}
          pending={pending.play}
          allowed={(c) =>
            last !== null && stackable.has(pending.play.card)
              ? canStack(last, c)
              : canLead(game, c)
          }
          select={(p, choice) => select(p, pending.dropped, choice)}
          cancel={() => setSelection({ ...draft, pending: undefined })}
        />
      )}
      <TableDialogs {...props} />
    </div>
  );
}
