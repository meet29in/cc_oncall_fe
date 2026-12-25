"use client";

import { useMutation } from "@tanstack/react-query";
import { ChevronsUpDown, LogOut, Monitor, Moon, Settings, Sun, UserRoundCog } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";

import { Avatar } from "@/components/person";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuPortal, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { request } from "@/lib/api";
import { useSession, useUsers } from "@/lib/directory";

/** Full page loads, so that nothing the last person could see is left in memory. */
const startOver = (path: string) => window.location.assign(path);

const roles = { admin: "Admin", responder: "Responder", viewer: "View only" };

export function UserMenu() {
  const { user, canSwitchUser, signedInByProxy } = useSession();
  const users = useUsers();
  const { theme, setTheme } = useTheme();
  const signOut = useMutation({
    mutationFn: () => request("POST", "/auth/logout"),
    onSuccess: () => startOver("/login"),
  });
  const switchUser = useMutation({
    mutationFn: (userId: string) => request("POST", "/auth/switch-user", { userId }),
    onSuccess: () => startOver("/"),
  });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50">
        <Avatar user={user} />
        <span className="min-w-0 flex-1 text-sm leading-tight">
          <span className="block truncate font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{roles[user.role]}</span>
        </span>
        <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuItem asChild>
          <Link href="/settings"><Settings /> Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger><Sun className="dark:hidden" /><Moon className="hidden dark:block" /> Theme</DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
                <DropdownMenuRadioItem value="light"><Sun /> Light</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark"><Moon /> Dark</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="system"><Monitor /> Same as device</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
        {canSwitchUser && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger><UserRoundCog /> Switch person</DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent className="max-h-96 overflow-y-auto">
                <DropdownMenuLabel>Development only</DropdownMenuLabel>
                {[...users.values()].filter((u) => u.active).map((u) => (
                  <DropdownMenuItem key={u.id} onSelect={() => switchUser.mutate(u.id)}>
                    <Avatar user={u} size="sm" /> {u.name}
                    {u.role !== "responder" && <span className="ml-auto pl-3 text-xs text-muted-foreground">{roles[u.role]}</span>}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
        )}
        {!signedInByProxy && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => signOut.mutate()}><LogOut /> Sign out</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
