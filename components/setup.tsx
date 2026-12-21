"use client";
import { useState, type FormEvent } from "react";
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
  MAX_ROUNDS,
  NAME_LIMIT,
  normalizeCode,
  type Action,
  type Profile,
  type TableView,
} from "@/game/protocol";
import { MAX_PLAYERS } from "@/game/cards";
import type { Difficulty } from "@/game/bot";
import { Avatar } from "./cards";
import { IconButton, Invite, Message, Sheet } from "./ui";
import { getPreference, type TableClient } from "./use-table";

const defaults = [
  "Clover",
  "Sunny",
  "Rowan",
  "Charlie",
  "Hazel",
  "Oakley",
  "Sage",
  "Milo",
  "Biscuit",
];
function initialProfile(): Profile {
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
  return { avatar, name: defaults[avatar] };
}

function MatchSettings({
  roundLimit,
  fillBots,
  changeRounds,
  changeFill,
  disabled,
  openSeats,
}: {
  roundLimit: number;
  fillBots?: boolean;
  changeRounds?: (rounds: number) => void;
  changeFill?: (enabled: boolean) => void;
  disabled?: boolean;
  openSeats?: number;
}) {
  const fillNote =
    openSeats === undefined
      ? "Friends can join until the host deals."
      : openSeats === 0
        ? "Every seat is taken."
        : openSeats +
          (openSeats === 1 ? " bot" : " bots") +
          " will join at the deal.";
  if (!changeRounds)
    return (
      <p className="guest-settings" role="status">
        {roundLimit} {roundLimit === 1 ? "round" : "rounds"}
        {fillBots && !!openSeats && " · " + fillNote}
      </p>
    );
  return (
    <div className="match-settings">
      <label className="setting-row">
        Rounds per match
        <span className="round-control">
          <select
            value={roundLimit}
            aria-label="Rounds per match"
            disabled={disabled}
            onChange={(e) => changeRounds(Number(e.currentTarget.value))}
          >
            {Array.from({ length: MAX_ROUNDS }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1} {i === 0 ? "round" : "rounds"}
              </option>
            ))}
          </select>
          <ChevronDown />
        </span>
      </label>
      {changeFill && (
        <label className="fill-seats">
          <span>
            Fill empty seats with bots
            {fillBots && <small>{fillNote}</small>}
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-label="Fill empty seats with bots"
            checked={fillBots}
            disabled={disabled}
            onChange={(e) => changeFill(e.currentTarget.checked)}
          />
        </label>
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
  const [mode, setMode] = useState(initial);
  const [profile, setProfile] = useState(initialProfile);
  const [bots, setBots] = useState(1);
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
  function submit(e: FormEvent) {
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
            roundLimit,
            fillBots,
          },
    );
  }
  return (
    <Sheet
      title={
        solo
          ? "Play solo"
          : client.invite
            ? "Join a table"
            : "Play with friends"
      }
      onClose={client.busy ? undefined : close}
      className="setup"
    >
      <form onSubmit={submit}>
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
              Create a room
            </button>
            <button
              type="button"
              aria-pressed={join}
              onClick={() => {
                setMode("join");
                clear();
              }}
            >
              Join with code
            </button>
          </div>
        )}
        {client.invite && (
          <p className="invited">
            You’re invited to room <strong>{client.invite}</strong>.
          </p>
        )}
        <div className="name-row">
          <button
            className="choose-avatar"
            type="button"
            aria-label="Choose a portrait"
            aria-expanded={choosing}
            onClick={() => setChoosing(!choosing)}
          >
            <Avatar id={profile.avatar} />
            <span>
              <ChevronDown />
            </span>
          </button>
          <label className="field">
            Your name
            <input
              required
              autoComplete="nickname"
              autoCapitalize="words"
              maxLength={NAME_LIMIT}
              placeholder="Enter your name"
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
            {ANIMALS.map((animal, i) => (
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
              <span>Computer opponents</span>
              <div className="stepper">
                <IconButton
                  label="Fewer opponents"
                  disabled={bots <= 1}
                  onClick={() => setBots(bots - 1)}
                >
                  <Minus />
                </IconButton>
                <output aria-label="Opponents">{bots}</output>
                <IconButton
                  label="More opponents"
                  disabled={bots >= 5}
                  onClick={() => setBots(bots + 1)}
                >
                  <Plus />
                </IconButton>
              </div>
            </div>
            <div className="field">
              Difficulty
              <div className="segments">
                {(["relaxed", "clever"] as const).map((d) => (
                  <button
                    type="button"
                    key={d}
                    aria-pressed={difficulty === d}
                    onClick={() => setDifficulty(d)}
                  >
                    {d === "relaxed" ? "Relaxed" : "Clever"}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : join ? (
          !client.invite && (
            <label className="field">
              Room code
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
          <p>Share a room link with up to five friends.</p>
        )}
        {!join && (
          <MatchSettings
            roundLimit={roundLimit}
            changeRounds={setRounds}
            fillBots={fillBots}
            changeFill={solo ? undefined : setFillBots}
            disabled={client.busy}
          />
        )}
        <Message error={localError || client.error} />
        <button className="primary" type="submit" disabled={client.busy}>
          {client.busy
            ? "Opening table…"
            : solo
              ? "Deal cards"
              : join
                ? "Join room"
                : "Create room"}
        </button>
      </form>
    </Sheet>
  );
}

type SettingAction = Extract<Action, { type: "setRounds" | "setFillBots" }>;

export function Lobby({
  client,
  table,
  leave,
}: {
  client: TableClient;
  table: TableView;
  leave: () => void;
}) {
  const hosting = table.host === table.me;
  const [kick, setKick] = useState<{ seat: number; revision: number } | null>(
    null,
  );
  const [saving, setSaving] = useState<SettingAction | null>(null);
  const roundLimit =
    saving?.type === "setRounds" ? saving.roundLimit : table.roundLimit;
  const fillBots =
    saving?.type === "setFillBots" ? saving.enabled : table.fillBots;
  const canStart = table.seats.length >= 2 || fillBots;
  const busy = client.busy || client.offline || !!saving;
  async function updateSetting(action: SettingAction) {
    setSaving(action);
    try {
      await client.act(action);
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
        <span className="sr-only">Two Stacks</span>
      </h1>
      <div className="paper-panel">
        <div className="lobby-heading">
          <h2 id="lobby-title">Game room</h2>
          <span>
            {table.seats.length} / {MAX_PLAYERS} players
          </span>
        </div>
        <Invite code={table.code} />
        <MatchSettings
          roundLimit={roundLimit}
          fillBots={fillBots}
          openSeats={MAX_PLAYERS - table.seats.length}
          disabled={busy}
          changeRounds={
            hosting
              ? (roundLimit) =>
                  void updateSetting({ type: "setRounds", roundLimit })
              : undefined
          }
          changeFill={
            hosting
              ? (enabled) =>
                  void updateSetting({ type: "setFillBots", enabled })
              : undefined
          }
        />
        <ul className="lobby-players" aria-label="Players" aria-live="polite">
          {table.seats.map((s, i) => (
            <li key={s.name}>
              <Avatar id={s.avatar} />
              <strong dir="auto">{s.name}</strong>
              {i === table.me && <span>(you)</span>}
              <span className="seat-role">
                {s.away
                  ? "Away"
                  : i === table.host
                    ? "Host"
                    : s.bot
                      ? "CPU"
                      : ""}
              </span>
              {hosting && i !== table.me && (
                <IconButton
                  className="remove"
                  label={"Remove " + s.name}
                  disabled={client.busy}
                  onClick={() =>
                    s.bot
                      ? void client.act({ type: "remove", seat: i })
                      : setKick({ seat: i, revision: table.revision })
                  }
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
            disabled={client.busy}
            onClick={() => void client.act({ type: "addBot" })}
          >
            <UserRoundPlus />
            Add computer player
          </button>
        )}
        <Message error={client.error} clear={client.clearError} />
        {hosting ? (
          <button
            className="primary"
            disabled={!canStart || busy}
            onClick={() => void client.act({ type: "deal" })}
          >
            {!canStart ? "Waiting for players…" : "Start game"}
          </button>
        ) : (
          <p className="waiting" role="status">
            Waiting for {table.seats[table.host].name} to start the game…
          </p>
        )}
      </div>
      <button className="text-button leave-lobby" onClick={leave}>
        Leave room
      </button>
      {target && kick !== null && (
        <Sheet title="Remove player?" onClose={() => setKick(null)}>
          <p>{target.name} will lose their seat at this table.</p>
          <button
            className="primary"
            onClick={() => {
              void client.act({ type: "remove", seat: kick.seat });
              setKick(null);
            }}
          >
            Remove player
          </button>
          <button className="quiet" onClick={() => setKick(null)}>
            Cancel
          </button>
        </Sheet>
      )}
    </section>
  );
}
