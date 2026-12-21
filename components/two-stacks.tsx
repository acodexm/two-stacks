"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  BookOpen,
  History,
  Layers2,
  LogOut,
  Spade,
  Trophy,
  UserRound,
  UsersRound,
  WifiOff,
} from "lucide-react";
import { Brand } from "./brand";
import { LanguageSelect, useLanguage } from "./language";
import { setMuted, sound, unlockSound } from "./audio";
import { Board } from "./board";
import { gameName } from "@/game/protocol";
import { GameLog } from "./results";
import { roundLabel, Scoreboard, ScoreSheet } from "./scoreboard";
import { RulesGuide } from "./rules-guide";
import { Lobby, Setup } from "./setup";
import { Controls, IconButton, Message, Sheet } from "./ui";
import {
  getPreference,
  savePreference,
  useTable,
  type TableClient,
} from "./use-table";

function motionPreference() {
  return window.matchMedia("(prefers-reduced-motion: reduce)");
}
function watchMotion(change: () => void) {
  const media = motionPreference();
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

export function TwoStacks() {
  const client = useTable();
  const { table, kind } = client;
  useEffect(() => {
    document.title = gameName(kind);
  }, [kind]);
  const [muted, changeMute] = useState(() => getPreference("muted") === "yes");
  useEffect(() => {
    setMuted(muted);
  }, [muted]);
  function toggleSound() {
    setMuted(!muted);
    changeMute(!muted);
    savePreference("muted", !muted ? "yes" : "no");
    if (muted) {
      unlockSound();
      sound("turn");
    }
  }
  // New rounds and room changes close sheets and clear private card drafts.
  const scene = [table?.code, table?.match, table?.round].join("-");
  return (
    <Screen
      key={scene}
      client={client}
      muted={muted}
      toggleSound={toggleSound}
    />
  );
}

function Screen({
  client,
  muted,
  toggleSound,
}: {
  client: TableClient;
  muted: boolean;
  toggleSound: () => void;
}) {
  const { t } = useLanguage();
  const { ready, table, error, invite, kind } = client;
  const [dialog, setDialog] = useState<
    "solo" | "friends" | "guide" | "leave" | "log" | "scores" | null
  >(null);
  const reduced = useSyncExternalStore(
    watchMotion,
    () => motionPreference().matches,
    () => false,
  );
  const close = () => {
    setDialog(null);
    client.clearError();
  };
  function show(next: typeof dialog) {
    client.clearError();
    setDialog(next);
    sound("click");
  }
  const game = table?.game;
  const leaving = () => show("leave");
  const controls = (
    <Controls
      muted={ready && muted}
      toggleSound={toggleSound}
      rules={table ? () => show("guide") : undefined}
    >
      {!game && <LanguageSelect />}
      {game && (
        <>
          <IconButton
            className="show-scores"
            label={t.scoreboard}
            onClick={() => show("scores")}
          >
            <Trophy />
          </IconButton>
          <IconButton label={t.history} onClick={() => show("log")}>
            <History />
          </IconButton>
        </>
      )}
    </Controls>
  );

  return (
    <main
      inert={!ready}
      data-game={kind}
      aria-busy={!ready}
      className={
        "game-screen " + (game ? "at-table" : table ? "in-lobby" : "home")
      }
      onPointerDownCapture={unlockSound}
      onKeyDownCapture={unlockSound}
    >
      {game && table ? (
        <>
          <header className="game-header">
            <div className="round-title">
              <IconButton label={t.leaveGame} onClick={leaving}>
                <LogOut />
              </IconButton>
              <div>
                <span className="round-long">{roundLabel(table, t)}</span>
                <span className="round-short">
                  {table.round <= table.roundLimit
                    ? t.round(table.round) + "/" + table.roundLimit
                    : t.shortExtra(table.round - table.roundLimit)}
                </span>
                {game.kind === "makao" ? (
                  <small>Makao</small>
                ) : (
                  game.tiebreak > 0 && <small>{t.tie(game.tiebreak)}</small>
                )}
              </div>
            </div>
            {controls}
          </header>
          <Board
            client={client}
            table={table}
            game={game}
            reduced={reduced}
            leave={leaving}
            log={() => show("log")}
            overlay={dialog !== null}
          />
          <Scoreboard table={table} />
          {dialog === "scores" && <ScoreSheet table={table} close={close} />}
          {dialog === "log" && (
            <GameLog table={table} game={game} close={close} />
          )}
        </>
      ) : (
        <>
          <div className="menu-utility">{controls}</div>
          {client.restoring ? (
            <div className="restoring" role="status">
              {t.restoring}
              <button className="text-button" onClick={() => client.reset()}>
                {t.menu}
              </button>
            </div>
          ) : table ? (
            <Lobby table={table} client={client} leave={leaving} />
          ) : (
            <>
              <div className="main-menu">
                <Brand
                  kind={kind}
                  reduced={reduced}
                  onShuffle={() => sound("shuffle")}
                />
                <nav className="menu-buttons" aria-label={t.modes}>
                  <div
                    className="game-selector"
                    role="group"
                    aria-label={t.chooseGame}
                  >
                    {(["stacks", "makao"] as const).map((id) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={kind === id}
                        onClick={() => {
                          if (id !== kind) {
                            client.selectGame(id);
                            sound("shuffle");
                          }
                        }}
                      >
                        {id === "stacks" ? (
                          <Layers2 />
                        ) : (
                          <Spade fill="currentColor" />
                        )}
                        {gameName(id)}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="primary menu-choice"
                    onClick={() => show("solo")}
                  >
                    <UserRound />
                    {t.solo}
                  </button>
                  <button
                    type="button"
                    className="secondary menu-choice"
                    onClick={() => show("friends")}
                  >
                    <UsersRound />
                    {t.friends}
                  </button>
                  <button
                    type="button"
                    className="text-button instructions"
                    onClick={() => show("guide")}
                  >
                    <BookOpen />
                    {t.guide}
                  </button>
                </nav>
              </div>
              {(invite || dialog === "friends" || dialog === "solo") && (
                <Setup
                  client={client}
                  initial={
                    invite ? "join" : dialog === "solo" ? "solo" : "friends"
                  }
                  close={() => {
                    close();
                    client.reset();
                  }}
                />
              )}
              {!invite &&
                dialog !== "solo" &&
                dialog !== "friends" &&
                error && (
                  <div className="floating-error">
                    <Message error={error} clear={client.clearError} />
                  </div>
                )}
            </>
          )}
        </>
      )}
      {dialog === "guide" && (
        <RulesGuide kind={kind} table={table} close={close} />
      )}
      {dialog === "leave" && table && (
        <Sheet
          title={game ? t.leaveGameQuestion : t.leaveRoomQuestion}
          onClose={close}
          className="leave-dialog"
        >
          <p>
            {table.mode === "solo"
              ? t.endSolo
              : game?.phase === "finished"
                ? t.endOnline
                : game
                  ? t.substitute
                  : t.giveUp}
          </p>
          <Message error={error} />
          <button
            className="primary"
            disabled={client.busy}
            onClick={async () => {
              if (await client.leave()) close();
            }}
          >
            {game ? t.leaveGame : t.leaveRoom}
          </button>
          <button className="quiet" onClick={close}>
            {t.stay}
          </button>
        </Sheet>
      )}
      {client.offline && (
        <div role="status" className="network">
          <WifiOff />
          {t.reconnect}
        </div>
      )}
    </main>
  );
}
