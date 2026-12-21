"use client";
import { useSyncExternalStore } from "react";

// The first hydrated render matches the static menu. Then show this tab's
// invite, seat and personal preferences together, before enabling the menu.
const subscribe = () => () => {};
export function useBrowserReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
