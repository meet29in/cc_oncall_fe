"use client";

import { useQuery } from "@tanstack/react-query";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { LiveUpdates } from "@/components/live-updates";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useSession } from "@/lib/directory";
import { optional, queries } from "@/lib/queries";
import { cn } from "@/lib/utils";

import { destinations, isCurrent, type Destination } from "./navigation";
import { UserMenu } from "./user-menu";
import { ZoneSwitcher } from "./zone-switcher";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[14rem_minmax(0,1fr)]">
      <a href="#content" className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card lg:flex">
        <Brand className="px-4 pt-5 pb-4" />
        <Destinations />
        <div className="mt-auto flex flex-col gap-1 border-t p-2">
          <ZoneSwitcher />
          <UserMenu />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b bg-card px-4 lg:hidden">
        <Brand />
        <div className="ml-auto w-44">
          <ZoneSwitcher compact />
        </div>
      </header>

      <div className="min-w-0">
        <LiveUpdates />
        <main id="content" tabIndex={-1} className="mx-auto max-w-[88rem] px-4 pt-5 pb-24 outline-none sm:px-6 lg:px-8 lg:pt-7 lg:pb-14">
          {children}
        </main>
      </div>

      <BottomBar />
    </div>
  );
}

/** Three rotation layers settling into one timeline. */
export function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2 text-[0.9375rem] font-bold tracking-tight", className)}>
      <svg viewBox="0 0 20 20" className="size-5 text-primary" aria-hidden fill="currentColor">
        <rect x="2" y="2.5" width="6" height="2.6" rx="1" opacity="0.4" />
        <rect x="6.5" y="6.6" width="9" height="2.6" rx="1" opacity="0.6" />
        <rect x="11" y="10.7" width="7" height="2.6" rx="1" opacity="0.8" />
        <rect x="2" y="14.8" width="16" height="3.4" rx="1" />
      </svg>
      On-call
    </Link>
  );
}

/** How many things on a page are waiting for this person, or for anyone. */
function useWaiting(): Partial<Record<Destination["href"], number>> {
  const { user } = useSession();
  const { data: open } = useQuery(optional(queries.incidents({ status: "triggered" })));
  const { data: swaps } = useQuery(optional(queries.swaps));
  return {
    "/incidents": open?.length,
    "/swaps": swaps?.filter((swap) => swap.status === "pending" && swap.teammateId === user.id).length,
  };
}

function Destinations({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const waiting = useWaiting();
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5 px-2">
      {destinations.map(({ href, label, icon: Icon }) => {
        const current = isCurrent(href, pathname);
        const count = waiting[href];
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              current && "bg-accent font-semibold text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {label}
            {!!count && <Count n={count} alarm={href === "/incidents"} />}
          </Link>
        );
      })}
    </nav>
  );
}

function Count({ n, alarm, className }: { n: number; alarm: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "ml-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-semibold",
        alarm ? "bg-alarm text-background" : "bg-primary text-primary-foreground",
        className,
      )}
    >
      {n}
      <span className="sr-only">{alarm ? " unacknowledged" : " waiting for you"}</span>
    </span>
  );
}

/** Phones get the pages that matter in the middle of the night, within reach of a thumb. */
function BottomBar() {
  const pathname = usePathname();
  const waiting = useWaiting();
  const [open, setOpen] = useState(false);
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      {destinations.slice(0, 3).map(({ href, label, icon: Icon }) => {
        const current = isCurrent(href, pathname);
        const count = waiting[href];
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={cn("relative flex h-14 flex-col items-center justify-center gap-1 text-xs text-muted-foreground", current && "font-semibold text-foreground")}
          >
            <Icon className="size-5" aria-hidden />
            {label}
            {!!count && <Count n={count} alarm={href === "/incidents"} className="absolute top-1 left-1/2 ml-1.5" />}
          </Link>
        );
      })}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" className="h-14 flex-col gap-1 rounded-none text-xs font-normal text-muted-foreground">
            <Menu className="size-5" aria-hidden />
            More
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-72 gap-4 pt-4" aria-describedby={undefined}>
          <SheetTitle className="px-4">All pages</SheetTitle>
          <Destinations onNavigate={() => setOpen(false)} />
          <div className="mt-auto border-t p-2">
            <UserMenu />
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
