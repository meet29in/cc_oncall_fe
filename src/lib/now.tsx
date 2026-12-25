"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

const ServerNow = createContext(0);

/** Gives the first render in the browser the same "now" as the one on the server. */
export function NowProvider({ at, children }: { at: number; children: React.ReactNode }) {
  return <ServerNow value={at}>{children}</ServerNow>;
}

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

/** One timer for the whole page, so everything that counts down does so together. */
function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => listeners.forEach((notify) => notify()), 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** The current time. The component renders again each time another `step` ms have passed. */
export function useNow(step = 10_000): number {
  const server = useContext(ServerNow);
  const round = (t: number) => Math.floor(t / step) * step;
  return useSyncExternalStore(
    subscribe,
    () => round(Date.now()),
    () => round(server),
  );
}
