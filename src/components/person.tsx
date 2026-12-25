"use client";

import { useUsers } from "@/lib/directory";
import { firstName, initials, personStyle } from "@/lib/people";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";

const sizes = { sm: "size-5 text-[0.5625rem]", md: "size-7 text-[0.6875rem]", lg: "size-10 text-sm" };

/** A person's initials on their own color. Decorative: always put the name nearby. */
export function Avatar({ user, size = "md", className }: { user: User | undefined; size?: keyof typeof sizes; className?: string }) {
  return (
    <span
      aria-hidden
      style={personStyle(user)}
      className={cn("person-solid inline-grid shrink-0 place-items-center rounded-full font-semibold", sizes[size], className)}
    >
      {initials(user?.name ?? "?")}
    </span>
  );
}

/** Someone's avatar and name. */
export function Person({ id, size = "sm", short = false, className }: {
  id: string;
  size?: keyof typeof sizes;
  short?: boolean;
  className?: string;
}) {
  const user = useUsers().get(id);
  const name = user?.name ?? "Someone who has left";
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <Avatar user={user} size={size} />
      <span className="truncate">{short ? firstName(name) : name}</span>
    </span>
  );
}
