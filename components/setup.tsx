"use client";
import { useId, useState, type FormEvent } from "react";
import {
  Check,
  ChevronDown,
  Minus,
  Plus,
  UserRoundPlus,
  X,
} from "lucide-react";
import {
  ANIMALS,
  cleanName,
  DEFAULT_ROUNDS,
  gameName,
  type GameRules,
  MAX_ROUNDS,
  NAME_LIMIT,
  normalizeCode,
  type Action,
  type Profile,
  type TableView,
} from "@/game/protocol";
import { MAX_PLAYERS } from "@/game/cards";
import { DEFAULT_MAKAO, jokerCount, type MakaoRules } from "@/game/makao";
import type { Language } from "@/i18n/messages";
import type { Difficulty } from "@/game/bot";
import { Avatar } from "./cards";
import { LanguageSelect, useLanguage } from "./language";
import { IconButton, Invite, Message, Sheet } from "./ui";
import { getPreference, type TableClient } from "./use-table";

const defaults = {
  en: [
    "Clover",
    "Sunny",
    "Rowan",
    "Charlie",
    "Hazel",
    "Oakley",
    "Sage",
    "Milo",
    "Biscuit",
  ],
  pl: [
    "Szopik",
    "Rudy",
    "Lewko",
    "Sówka",
    "Kicek",
    "Miś",
    "Mruczek",
    "Żabka",
    "Fafik",
  ],
};
function initialProfile(language: Language): Profile {
  try {
    const saved = JSON.parse(getPreference("profile") || "null");
    if (
      saved &&
      typeof saved.name === "string" &&
      Number.isInteger(saved.avatar) &&
      ANIMALS[saved.avatar]
    )
      return saved;
  } catch {
    /* Ignore corrupted local preferences. */
  }
  const avatar = Math.floor(Math.random() * ANIMALS.length);
  return { avatar, name: defaults[language][avatar] };
}

function roundValue(raw: string | null, fallback: number) {
  const n = raw ? Number(raw) : fallback;
  return Number.isFinite(n)
    ? Math.max(1, Math.min(MAX_ROUNDS, Math.round(n)))
    : fallback;
}

function formRounds(form: HTMLFormElement, fallback: number) {
  const field = form.elements.namedItem("roundLimit");
  return field instanceof HTMLInputElement
    ? roundValue(field.value, fallback)
    : fallback;
}

function RoundInput({
  value,
  change,
  disabled,
}: {
  value: number;
  change: (rounds: number) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  const id = useId();
  // Keep the text local until it is complete. A host typing 12 should
  // publish one change to the room, never an intermediate round limit of 1.
  const [draft, setDraft] = useState<string | null>(null);
  const bounded = roundValue(draft, value);
  function commit(next: number) {
    setDraft(null);
    if (value !== next) change(next);
  }
  return (
    <div className="setting-row">
      <label htmlFor={id}>{t.roundsPerMatch}</label>
      <div className="stepper round-control">
        <IconButton
          label={t.fewerRounds}
          disabled={disabled || bounded <= 1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => commit(bounded - 1)}
        >
          <Minus />
        </IconButton>
        <input
          id={id}
          name="roundLimit"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_ROUNDS}
          step={1}
          value={draft ?? value}
          disabled={disabled}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.currentTarget.value)}
          onBlur={() => commit(bounded)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
        <IconButton
          label={t.moreRounds}
          disabled={disabled || bounded >= MAX_ROUNDS}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => commit(bounded + 1)}
        >
          <Plus />
        </IconButton>
      </div>
    </div>
  );
}

function MatchSettings({
  roundLimit,
  savingRounds,
  fillBots,
  changeRounds,
  changeFill,
  disabled,
  seats,
  rules,
  changeMakao,
  humans,
}: {
  roundLimit: number;
  savingRounds?: boolean;
  fillBots?: boolean;
  changeRounds?: (rounds: number) => void;
  changeFill?: (enabled: boolean) => void;
  disabled?: boolean;
  seats: number;
  rules: GameRules;
  changeMakao?: (rules: MakaoRules) => void;
  humans?: number;
}) {
  const { t } = useLanguage();
  const openSeats = MAX_PLAYERS - seats;
  const jokers = t.jokers(jokerCount(fillBots ? MAX_PLAYERS : seats));
  const fillNote =
    humans === undefined
      ? t.inviteUntilDeal
      : openSeats === 0
        ? t.full
        : t.botsAtDeal(openSeats);
  if (!changeRounds)
    return (
      <p className="guest-settings" role="status">
        {t.roundCount(roundLimit)}
        {fillBots && !!openSeats && " · " + fillNote}
        {rules.kind === "makao" && (
          <span>{t.makaoOptions(rules, fillBots ? MAX_PLAYERS : seats)}</span>
        )}
      </p>
    );
  function toggle(
    label: string,
    note: string,
    enabled: boolean,
    change: (enabled: boolean) => void,
    unavailable = false,
  ) {
    return (
      <label className="rule-toggle">
        <span>
          {label}
          {note && <small>{note}</small>}
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          checked={enabled}
          disabled={disabled || unavailable}
          onChange={(e) => change(e.currentTarget.checked)}
        />
      </label>
    );
  }
  return (
    <div className="match-settings">
      <RoundInput
        value={roundLimit}
        change={changeRounds}
        disabled={disabled || savingRounds}
      />
      {changeFill &&
        toggle(t.fillBots, fillBots ? fillNote : "", !!fillBots, changeFill)}
      {rules.kind === "makao" && changeMakao && (
        <fieldset className="makao-options">
          <legend>Makao</legend>
          {toggle(jokers, t.jokerNote, rules.jokers, (jokers) =>
            changeMakao({ ...rules, jokers }),
          )}
          {toggle(t.safeQueen, t.queenNote, rules.queenBlocks, (queenBlocks) =>
            changeMakao({ ...rules, queenBlocks }),
          )}
          {humans !== undefined &&
            toggle(
              t.stopMakao,
              humans < 2 ? t.stopNeedsPlayers : t.stopNote,
              rules.stopMakao,
              (stopMakao) => changeMakao({ ...rules, stopMakao }),
              humans < 2,
            )}
        </fieldset>
      )}
    </div>
  );
}

export function Setup({
  client,
  initial,
  close,
}: {
  client: TableClient;
  initial: "solo" | "friends" | "join";
  close: () => void;
}) {
  const { t, language } = useLanguage();
  const [mode, setMode] = useState(initial);
  const [profile, setProfile] = useState(() => initialProfile(language));
  const [bots, setBots] = useState(1);
  const [rules, setRules] = useState<GameRules>(
    client.kind === "makao" ? DEFAULT_MAKAO : { kind: "stacks" },
  );
  const [roundLimit, setRounds] = useState(DEFAULT_ROUNDS);
  const [fillBots, setFillBots] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>("relaxed");
  const [code, setCode] = useState(client.invite);
  const [choosing, setChoosing] = useState(false);
  const [localError, setLocalError] = useState("");
  const clear = () => {
    client.clearError();
    setLocalError("");
  };
  const solo = mode === "solo",
    join = mode === "join";
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = cleanName(profile.name);
    if (!name) return setLocalError("Enter a name to take a seat.");
    if (join && code.length !== 6)
      return setLocalError("Enter all six characters of the room code.");
    const start = { name, avatar: profile.avatar };
    void client.enter(
      join
        ? { ...start, mode: "join", code }
        : {
            ...start,
            mode,
            bots: solo ? bots : 0,
            difficulty,
            rules,
            roundLimit: formRounds(e.currentTarget, roundLimit),
            fillBots,
          },
    );
  }
  return (
    <Sheet
      title={solo ? t.solo : client.invite ? t.joinTable : t.friends}
      onClose={client.busy ? undefined : close}
      className={solo ? "setup solo-setup" : "setup"}
    >
      <form onSubmit={submit} noValidate>
        {!solo && !client.invite && (
          <div className="segments">
            <button
              type="button"
              aria-pressed={!join}
              onClick={() => {
                setMode("friends");
                clear();
              }}
            >
              {t.createTab}
            </button>
            <button
              type="button"
              aria-pressed={join}
              onClick={() => {
                setMode("join");
                clear();
              }}
            >
              {t.joinCode}
            </button>
          </div>
        )}
        {client.invite && (
          <div className="invite-heading">
            <p className="invited">
              {t.invitation} <strong>{client.invite}</strong>.
            </p>
            <LanguageSelect />
          </div>
        )}
        <div className="name-row">
          <button
            className="choose-avatar"
            type="button"
            aria-label={t.portrait}
            aria-expanded={choosing}
            onClick={() => setChoosing(!choosing)}
          >
            <Avatar id={profile.avatar} />
            <span>
              <ChevronDown />
            </span>
          </button>
          <label className="field">
            {t.yourName}
            <input
              required
              autoComplete="nickname"
              autoCapitalize="words"
              maxLength={NAME_LIMIT}
              placeholder={t.enterName}
              value={profile.name}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => {
                setProfile({ ...profile, name: e.target.value });
                clear();
              }}
            />
          </label>
        </div>
        {choosing && (
          <div className="portraits">
            {t.animals.map((animal, i) => (
              <button
                type="button"
                key={animal}
                aria-label={animal}
                aria-pressed={i === profile.avatar}
                onClick={() => {
                  setProfile({ ...profile, avatar: i });
                  setChoosing(false);
                }}
              >
                <Avatar id={i} />
                {i === profile.avatar && <Check />}
              </button>
            ))}
          </div>
        )}
        {solo ? (
          <>
            <div className="setting-row">
              <span>{t.computers}</span>
              <div className="stepper">
                <IconButton
                  label={t.fewer}
                  disabled={bots <= 1}
                  onClick={() => setBots(bots - 1)}
                >
                  <Minus />
                </IconButton>
                <output aria-label={t.opponents}>{bots}</output>
                <IconButton
                  label={t.more}
                  disabled={bots >= 5}
                  onClick={() => setBots(bots + 1)}
                >
                  <Plus />
                </IconButton>
              </div>
            </div>
            <div className="field">
              {t.difficulty}
              <div className="segments">
                {(["relaxed", "clever"] as const).map((d) => (
                  <button
                    type="button"
                    key={d}
                    aria-pressed={difficulty === d}
                    onClick={() => setDifficulty(d)}
                  >
                    {d === "relaxed" ? t.relaxed : t.clever}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : join ? (
          !client.invite && (
            <label className="field">
              {t.roomCode}
              <input
                className="room-input"
                placeholder="ABCDEF"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={code}
                onChange={(e) => {
                  const val = e.target.value;
                  setCode(normalizeCode(val.split(/room=/i).at(-1) || ""));
                  clear();
                }}
              />
            </label>
          )
        ) : (
          <p>{t.shareIntro}</p>
        )}
        {!join && (
          <MatchSettings
            roundLimit={roundLimit}
            changeRounds={setRounds}
            seats={solo ? bots + 1 : 1}
            rules={rules}
            changeMakao={setRules}
            fillBots={fillBots}
            changeFill={solo ? undefined : setFillBots}
            disabled={client.busy}
          />
        )}
        <Message error={localError || client.error} />
        <button className="primary" type="submit" disabled={client.busy}>
          {client.busy ? t.opening : solo ? t.deal : join ? t.join : t.create}
        </button>
      </form>
    </Sheet>
  );
}

type LobbyAction = Extract<
  Action,
  { type: "setFillBots" | "setMakao" | "addBot" | "remove" | "deal" }
>;

export function Lobby({
  client,
  table,
  leave,
}: {
  client: TableClient;
  table: TableView;
  leave: () => void;
}) {
  const { t } = useLanguage();
  const hosting = table.host === table.me;
  const [kick, setKick] = useState<{ seat: number; revision: number } | null>(
    null,
  );
  const [roundSave, setRoundSave] = useState<{
    value: number;
    revision: Promise<number | null>;
  } | null>(null);
  const [saving, setSaving] = useState<LobbyAction | null>(null);
  const roundLimit = roundSave?.value ?? table.roundLimit;
  const fillBots =
    saving?.type === "setFillBots" ? saving.enabled : table.fillBots;
  const rules = saving?.type === "setMakao" ? saving.rules : table.rules;
  const canStart = table.seats.length >= 2 || fillBots;
  const busy = client.offline || !!saving || (client.busy && !roundSave);
  async function saveRounds(roundLimit: number) {
    const revision = client.act({ type: "setRounds", roundLimit });
    setRoundSave({ value: roundLimit, revision });
    await revision;
    setRoundSave(null);
  }
  async function submit(action: LobbyAction) {
    setSaving(action);
    try {
      // Blurring a typed round count happens before the next button's click.
      // Keep that click, but never replay it against an unrelated room change.
      const revision = roundSave ? await roundSave.revision : table.revision;
      if (revision === null) return;
      if (action.type === "remove" && !table.seats[action.seat].bot)
        setKick({ seat: action.seat, revision });
      else await client.act(action, revision);
    } finally {
      setSaving(null);
    }
  }
  // A concurrent departure can move everyone up a seat. Never let a stale
  // confirmation remove the person who just moved into that position.
  const target =
    kick?.revision === table.revision ? table.seats[kick.seat] : undefined;
  return (
    <section className="lobby" aria-labelledby="lobby-title">
      <h1 className="small-wordmark">
        <span className="sr-only">{gameName(rules.kind)}</span>
      </h1>
      <form
        className="paper-panel"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (hosting && canStart && !busy)
            void submit({
              type: "deal",
              roundLimit: formRounds(e.currentTarget, roundLimit),
            });
        }}
      >
        <div className="lobby-heading">
          <h2 id="lobby-title">
            {rules.kind === "makao" ? "Makao" : t.gameRoom}
          </h2>
          <span>
            {table.seats.length} / {MAX_PLAYERS} {t.playersCount}
          </span>
        </div>
        <Invite code={table.code} kind={rules.kind} />
        <MatchSettings
          roundLimit={roundLimit}
          savingRounds={!!roundSave}
          fillBots={fillBots}
          humans={table.seats.filter((seat) => !seat.bot).length}
          seats={table.seats.length}
          rules={rules}
          changeMakao={
            hosting
              ? (rules) => void submit({ type: "setMakao", rules })
              : undefined
          }
          disabled={busy}
          changeRounds={hosting ? saveRounds : undefined}
          changeFill={
            hosting
              ? (enabled) => void submit({ type: "setFillBots", enabled })
              : undefined
          }
        />
        <ul className="lobby-players" aria-label={t.players} aria-live="polite">
          {table.seats.map((s, i) => (
            <li key={s.name}>
              <Avatar id={s.avatar} />
              <strong dir="auto">{s.name}</strong>
              {i === table.me && <span>{t.youNote}</span>}
              <span className="seat-role">
                {s.away
                  ? t.away
                  : i === table.host
                    ? t.host
                    : s.bot
                      ? t.cpu
                      : ""}
              </span>
              {hosting && i !== table.me && (
                <IconButton
                  className="remove"
                  label={t.remove(s.name)}
                  disabled={busy}
                  onClick={() => void submit({ type: "remove", seat: i })}
                >
                  <X />
                </IconButton>
              )}
            </li>
          ))}
        </ul>
        {hosting && table.seats.length < MAX_PLAYERS && (
          <button
            className="add-bot"
            type="button"
            disabled={busy}
            onClick={() => void submit({ type: "addBot" })}
          >
            <UserRoundPlus />
            {t.addBot}
          </button>
        )}
        <Message error={client.error} clear={client.clearError} />
        {hosting ? (
          <button
            className="primary"
            type="submit"
            disabled={!canStart || busy}
            // Commit a focused number field with the deal in one revision.
            onPointerDown={(e) => e.preventDefault()}
          >
            {!canStart ? t.waiting : t.start}
          </button>
        ) : (
          <p className="waiting" role="status">
            {t.waitStart(table.seats[table.host].name)}
          </p>
        )}
      </form>
      <button className="text-button leave-lobby" onClick={leave}>
        {t.leaveRoom}
      </button>
      {target && kick !== null && (
        <Sheet title={t.removeQuestion} onClose={() => setKick(null)}>
          <p>{t.removeNote(target.name)}</p>
          <button
            className="primary"
            onClick={() => {
              void client.act({ type: "remove", seat: kick.seat });
              setKick(null);
            }}
          >
            {t.removePlayer}
          </button>
          <button className="quiet" onClick={() => setKick(null)}>
            {t.cancel}
          </button>
        </Sheet>
      )}
    </section>
  );
}
