import { ArrowDown, ArrowUp } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Buttons that move an item within a list. They work with a keyboard, a thumb and a screen reader alike. */
export function MoveButtons({ what, index, count, onMove, size = "icon-sm" }: {
  what: string;
  /** Position as shown, from the top. */
  index: number;
  count: number;
  onMove: (to: number) => void;
  size?: "icon-sm" | "icon-xs";
}) {
  return (
    <span className="inline-flex shrink-0">
      <Button type="button" variant="ghost" size={size} aria-label={`Move ${what} up`} disabled={index === 0} onClick={() => onMove(index - 1)}><ArrowUp /></Button>
      <Button type="button" variant="ghost" size={size} aria-label={`Move ${what} down`} disabled={index === count - 1} onClick={() => onMove(index + 1)}><ArrowDown /></Button>
    </span>
  );
}

/** A copy of a list with one item moved. */
export function moved<T>(items: T[], from: number, to: number): T[] {
  const next = items.toSpliced(from, 1);
  return next.toSpliced(to, 0, items[from]);
}
