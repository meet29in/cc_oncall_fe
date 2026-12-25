"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";

import { LoadError } from "@/components/load-error";

/** For when not even the sign-in can be checked, such as while the backend is down. */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  return (
    <LoadError
      error={error}
      reset={() =>
        startTransition(() => {
          // What failed ran on the server, so it is the server that has to try again.
          router.refresh();
          reset();
        })
      }
    />
  );
}
