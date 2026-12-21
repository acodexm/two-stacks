"use client";
import { useEffect, useState } from "react";
import {
  BookOpen,
  History,
  LogOut,
  Trophy,
  UserRound,
  UsersRound,
  WifiOff,
} from "lucide-react";
import { Brand } from "./brand";
import { LanguageSelect, useLanguage } from "./language";
import { setMuted, sound, unlockSound } from "./audio";
import { Board } from "./board";
import { GameLog } from "./results";
import { roundLabel, Scoreboard, ScoreSheet } from "./scoreboard";
import { RulesGuide } from "./rules-guide";
import { Lobby, Setup } from "./setup";
import { Controls, IconButton, Message, Sheet } from "./ui";
import { getPreference, savePreference, useTable } from "./use-table";

export function TwoStacks() {
  const { t } = useLanguage();
  const client = useTable();
  const { table, error, invite } = client;
  const [dialog, setDialog] = useState<
    "solo" | "friends" | "guide" | "leave" | "log" | "scores" | null
  >(null);
  const [muted, changeMute] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setDialog(null);
  }, [table?.code, table?.match, table?.round]);

  useEffect(() => {
    setReady(true);
    const off = getPreference("muted") === "yes";
    setMuted(off);
    changeMute(off);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    function read() {
      setReduced(media.matches);
    }
    read();
    media.addEventListener("change", read);
    return () => media.removeEventListener("change", read);
  }, []);
  const close = () => {
    setDialog(null);
    client.clearError();
  };
  function toggleSound() {
    setMuted(!muted);
    changeMute(!muted);
    savePreference("muted", !muted ? "yes" : "no");
    if (muted) {
      unlockSound();
      sound("turn");
    }
  }
  function show(next: typeof dialog) {
    client.clearError();
    setDialog(next);
    sound("click");
  }
  const game = table?.game;
  const leaving = () => show("leave");
  const controls = (
    <Controls
      muted={muted}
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
                {game.tiebreak > 0 && <small>{t.tie(game.tiebreak)}</small>}
              </div>
            </div>
            {controls}
          </header>
          <Board
            key={[table.code, table.match, table.round].join("-")}
            client={client}
            table={table}
            game={game}
            reduced={reduced}
            leave={leaving}
            log={() => show("log")}
            overlay={dialog !== null}
          />
          <Scoreboard key={table.match + "-" + table.round} table={table} />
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
                <Brand reduced={reduced} onShuffle={() => sound("shuffle")} />
                <nav className="menu-buttons" aria-label={t.modes}>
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
      {dialog === "guide" && <RulesGuide close={close} />}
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
