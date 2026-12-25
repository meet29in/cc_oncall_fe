"use client";

import { Combobox } from "@/components/combobox";
import { Avatar } from "@/components/person";
import { canBePaged, useSession, useUsers } from "@/lib/directory";
import { zoneCity } from "@/lib/time";
import type { User } from "@/lib/types";

/** Chooses someone who can be paged, or with `viewers`, anyone. Those in `first` are listed ahead of everyone else. */
export function PersonPicker({ first, heading = "In this schedule", exclude = [], onlyFirst = false, viewers = false, ...props }: {
  first?: string[];
  heading?: string;
  exclude?: string[];
  onlyFirst?: boolean;
  viewers?: boolean;
  value?: string;
  onChange: (userId: string) => void;
  children?: React.ReactElement;
  placeholder?: string;
  id?: string;
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const users = useUsers();
  const { user: me } = useSession();
  const available = [...users.values()].filter((u) => (viewers ? u.active : canBePaged(u)) && !exclude.includes(u.id));
  const option = (user: User) => ({
    value: user.id,
    label: user.id === me.id ? `${user.name} (you)` : user.name,
    hint: zoneCity(user.timezone),
    icon: <Avatar user={user} size="sm" />,
  });
  const listed = available.filter((u) => first?.includes(u.id));
  const others = available.filter((u) => !first?.includes(u.id));
  return (
    <Combobox
      placeholder="Choose a person"
      {...props}
      search="Search people"
      groups={[
        { heading: first ? heading : undefined, options: listed.map(option) },
        { heading: first && listed.length > 0 ? "Everyone else" : undefined, options: onlyFirst ? [] : others.map(option) },
      ]}
    />
  );
}
