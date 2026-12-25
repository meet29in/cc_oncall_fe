"use client";

import { createContext, useContext, useState } from "react";

import { zoneCookie } from "./zone-cookie";

interface DisplayZone {
  /** The timezone that times are shown in. */
  zone: string;
  setZone: (zone: string) => void;
}

const Context = createContext<DisplayZone | null>(null);

/** Lets people read the whole app in any timezone. A cookie tells the server which. */
export function ZoneProvider({ initial, children }: { initial: string; children: React.ReactNode }) {
  const [zone, setZone] = useState(initial);
  const choose = (next: string) => {
    document.cookie = `${zoneCookie}=${encodeURIComponent(next)}; path=/; max-age=31536000; samesite=lax`;
    setZone(next);
  };
  return <Context value={{ zone, setZone: choose }}>{children}</Context>;
}

export function useDisplayZone(): DisplayZone {
  const value = useContext(Context);
  if (!value) throw new Error("useDisplayZone needs a ZoneProvider above it");
  return value;
}
