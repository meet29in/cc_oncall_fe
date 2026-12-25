import { Skeleton } from "@/components/ui/skeleton";

/** The frame of the app, shown while the server works out who is signed in. */
export function ShellSkeleton() {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[14rem_minmax(0,1fr)]" aria-busy>
      <div className="hidden border-r bg-card lg:block" />
      <div className="h-12 border-b bg-card lg:hidden" />
      <div className="mx-auto w-full max-w-[88rem] space-y-4 px-4 pt-7 sm:px-6 lg:px-8">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    </div>
  );
}
