import { Skeleton } from "@/components/ui/skeleton";

/** Stands in for a page while it loads. */
export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy aria-label="Loading">
      <Skeleton className="h-12 w-96 max-w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
