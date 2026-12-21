"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Action,
  ApiFailure,
  Command,
  Profile,
  TableView,
} from "@/game/protocol";
import type { Difficulty } from "@/game/bot";

type Access = { code: string; key: string };
type Start = Profile &
  (
    | { mode: "join"; code: string }
    | {
        mode: "solo" | "friends";
        bots: number;
        difficulty: Difficulty;
        roundLimit: number;
        fillBots: boolean;
      }
  );

export function getPreference(name: string) {
  try {
    return localStorage.getItem("two-stacks." + name);
  } catch {
    return null;
  }
}
export function savePreference(name: string, value: string) {
  try {
    localStorage.setItem("two-stacks." + name, value);
  } catch {
    /* Private browsing may disable persistence. */
  }
}
function seatKey(code: string) {
  try {
    return sessionStorage.getItem("two-stacks.seat." + code);
  } catch {
    return null;
  }
}
function remember(code: string, key: string | null) {
  try {
    if (key) sessionStorage.setItem("two-stacks.seat." + code, key);
    else sessionStorage.removeItem("two-stacks.seat." + code);
  } catch {
    /* The current session can still play. */
  }
}
function randomKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export function tableURL(code?: string, solo = false) {
  const url = new URL(location.pathname, location.origin);
  if (code) url.searchParams.set(solo ? "solo" : "room", code);
  return url.href;
}

class RequestFailure extends Error {
  constructor(
    public kind: ApiFailure["kind"],
    message: string,
  ) {
    super(message);
  }
}

async function request(command: Command): Promise<TableView | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch("/api/table", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      const failure = (await response.json()) as ApiFailure;
      throw new RequestFailure(failure.kind, failure.error);
    }
    return (await response.json()) as TableView | null;
  } catch (error) {
    if (error instanceof RequestFailure) throw error;
    throw new RequestFailure(
      "retry",
      "Connection lost. Check your connection and try again.",
    );
  } finally {
    clearTimeout(timeout);
  }
}

export function useTable() {
  const [table, setTable] = useState<TableView | null>(null);
  const [access, setAccess] = useState<Access | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState("");
  const submitting = useRef(false);
  const pendingJoin = useRef<Access | null>(null);
  const current = useRef<Access | null>(null);
  const syncNow = useRef<() => void>(() => {});

  const reset = useCallback((message = "") => {
    if (current.current) remember(current.current.code, null);
    current.current = null;
    pendingJoin.current = null;
    setAccess(null);
    setTable(null);
    setInvite("");
    setOffline(false);
    setError(message);
    history.replaceState(history.state, "", tableURL());
  }, []);

  const accept = useCallback((view: TableView) => {
    setOffline(false);
    setTable((prev) =>
      prev && prev.code === view.code && prev.revision > view.revision
        ? prev
        : view,
    );
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const code = (params.get("room") || params.get("solo") || "")
      .trim()
      .toUpperCase();
    if (!code) return;
    if (!/^[A-Z2-9]{6}$/.test(code)) {
      reset("That invite looks incomplete. Ask the host for a new link.");
      return;
    }
    const key = seatKey(code);
    if (key) {
      current.current = { code, key };
      setAccess(current.current);
    } else if (params.has("room")) setInvite(code);
    else reset("Open your solo game in the tab where you started it.");
  }, [reset]);

  // A poll only reads a private view. The server advances a due computer
  // player once, even when several guests check in at the same instant.
  useEffect(() => {
    if (!access) return;
    const identity = access;
    let live = true,
      polling = false,
      failures = 0,
      timer = 0;
    function later(ms: number) {
      clearTimeout(timer);
      if (live) timer = window.setTimeout(poll, ms);
    }
    async function poll() {
      if (!live || polling) return;
      if (submitting.current) return later(300);
      polling = true;
      try {
        const view = await request({ type: "sync", ...identity });
        if (!live || current.current !== access || !view) return;
        failures = 0;
        if (!submitting.current) accept(view);
        const myTurn =
          view.game?.turn === view.me || view.game?.phase === "finished";
        const delay =
          view.botWait !== null
            ? Math.max(100, view.botWait + 35)
            : view.mode === "solo"
              ? 12000
              : myTurn
                ? 2600
                : view.game
                  ? 850
                  : 1100;
        later(document.hidden ? Math.max(4800, delay) : delay);
      } catch (e) {
        if (!live || current.current !== access) return;
        const err = e as RequestFailure;
        if (
          err.kind === "missing" ||
          err.kind === "seat" ||
          err.kind === "invalid"
        )
          return reset(err.message);
        setOffline(true);
        later(Math.min(8000, 900 * 2 ** failures++));
      } finally {
        polling = false;
      }
    }
    function wake() {
      if (!document.hidden) later(0);
    }
    syncNow.current = wake;
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    // Starting the poll on a new revision schedules a fresh bot or player
    // turn immediately after submitting a move, regardless of the old delay.
    later(0);
    return () => {
      live = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [access, accept, reset, table?.revision]);

  async function submit(work: () => Promise<void>) {
    if (submitting.current) return false;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
      return true;
    } catch (e) {
      const err = e as RequestFailure;
      if (access && (err.kind === "missing" || err.kind === "seat"))
        reset(err.message);
      else {
        setError(err.message);
        if (err.kind === "stale" || err.kind === "retry") syncNow.current();
      }
      return false;
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  function enter(options: Start) {
    return submit(async () => {
      const profile = { name: options.name.trim(), avatar: options.avatar };
      const join = options.mode === "join";
      let key = randomKey();
      if (join) {
        key =
          seatKey(options.code) ??
          (pendingJoin.current?.code === options.code
            ? pendingJoin.current.key
            : key);
        pendingJoin.current = { code: options.code, key };
      }
      const view = await request(
        join
          ? { type: "join", key, ...profile, code: options.code }
          : {
              type: "create",
              key,
              ...profile,
              bots: options.bots,
              mode: options.mode,
              difficulty: options.difficulty,
              roundLimit: options.roundLimit,
              fillBots: options.fillBots,
            },
      );
      if (!view) throw new RequestFailure("retry", "Please reopen the table.");
      pendingJoin.current = null;
      remember(view.code, key);
      savePreference("profile", JSON.stringify(profile));
      current.current = { code: view.code, key };
      setAccess(current.current);
      history.replaceState(
        history.state,
        "",
        tableURL(view.code, view.mode === "solo"),
      );
      setInvite("");
      accept(view);
    });
  }
  function act(action: Action) {
    return submit(async () => {
      if (!access || !table) return;
      const view = await request({
        type: "act",
        ...access,
        revision: table.revision,
        action,
      });
      if (view) accept(view);
    });
  }
  function leave() {
    return submit(async () => {
      if (access) {
        try {
          await request({ type: "leave", ...access });
        } catch (e) {
          if (!["missing", "seat"].includes((e as RequestFailure).kind))
            throw e;
        }
      }
      reset();
    });
  }
  return {
    table,
    invite,
    busy,
    offline,
    error,
    enter,
    act,
    leave,
    reset,
    restoring: !!access && !table,
    clearError: () => setError(""),
  };
}
export type TableClient = ReturnType<typeof useTable>;
