import type { CSSProperties } from "react";

import type { User } from "./types";

/**
 * One hue per person, spread between green and red without touching either, since those
 * mean something. Neighbours in the list are far apart, so small teams are easy to tell
 * apart. Names or initials always go with them.
 */
const hues = [250, 325, 205, 290, 350, 228, 308, 265, 190, 338, 240, 278];

export const hueOf = (user: User | undefined) => hues[(user?.color ?? 0) % hues.length];

/** Sets the hue that the person-solid and person-tint classes color with. */
export const personStyle = (user: User | undefined) => ({ "--hue": hueOf(user) }) as CSSProperties;

export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]].map((w) => [...w][0]) : [...words[0]].slice(0, 2);
  return letters.join("").toUpperCase();
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0];
