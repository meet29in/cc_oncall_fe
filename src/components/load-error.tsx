"use client";

import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useEffect, useEffectEvent } from "react";

import { Button } from "@/components/ui/button";
import { ApiError, request } from "@/lib/api";

/** What takes the place of a page that could not load. It comes back by itself, for screens nobody is sitting at. */
export function LoadError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const queries = useQueryErrorResetBoundary();
  const refused = isAnswer(error);
  const retry = useEffectEvent(() => {
    queries.reset();
    reset();
  });

  useEffect(() => {
    if (refused) return;
    const timer = setInterval(async () => {
      if (await isBack()) retry();
    }, 10_000);
    return () => clearInterval(timer);
  }, [refused]);

  return (
    <div role="alert" className="mx-auto max-w-md space-y-3 px-4 py-24 text-center">
      <TriangleAlert className="mx-auto size-8 text-alarm" aria-hidden />
      <h1 className="text-xl font-semibold">This page did not load</h1>
      {refused ? <p className="text-muted-foreground">{error.message}</p> : (
        <div className="space-y-3 text-pretty text-muted-foreground">
          <p>The on-call service is not answering. It may only be restarting, and this page keeps trying.</p>
          <p>If this goes on for more than a few minutes, <strong className="font-semibold text-foreground">pages may not be going out either</strong>. Tell whoever runs the service.</p>
        </div>
      )}
      <Button
        onClick={() => {
          queries.reset();
          reset();
        }}
      >
        Try again
      </Button>
      {error.digest && <p className="text-xs text-muted-foreground">Reference {error.digest}</p>}
    </div>
  );
}

/** The service understood the request and said no, so asking again will not help. */
const isAnswer = (error: unknown) => error instanceof ApiError && error.status >= 400 && error.status < 500;

const isBack = () => request("GET", "/me").then(() => true, isAnswer);
