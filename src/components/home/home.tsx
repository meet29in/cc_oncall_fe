"use client";

import { PageSkeleton } from "@/components/page-skeleton";
import { OverrideDialog, type OverrideDraft } from "@/components/schedules/override-dialog";
import { SwapDialog, type SwapDraft } from "@/components/swaps/swap-dialog";
import { useBoard } from "@/hooks/use-board";
import { useTransientState } from "@/hooks/use-transient-state";
import { useSession } from "@/lib/directory";

import { Board } from "./board";
import { GettingStarted } from "./getting-started";
import { MyShifts } from "./my-shifts";
import { NeedsYou } from "./needs-you";
import { OnCallNow } from "./on-call-now";
import { Status } from "./status";

export function Home() {
  const { canRespond } = useSession();
  const { board, range } = useBoard();
  const [override, setOverride] = useTransientState<OverrideDraft | null>(null);
  const [swap, setSwap] = useTransientState<SwapDraft | null>(null);

  if (!board) return <PageSkeleton />;
  return (
    <>
      <Status board={board} />
      <GettingStarted />
      <NeedsYou board={board} onOverride={setOverride} onSwap={setSwap} />
      {board.length > 0 && (
        <div className="mt-8 grid gap-x-8 gap-y-10 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <Board board={board} range={range} onOverride={setOverride} />
          <div className="grid content-start gap-10 md:grid-cols-2 xl:grid-cols-1">
            <OnCallNow board={board} />
            {canRespond && <MyShifts onSwap={setSwap} />}
          </div>
        </div>
      )}
      <OverrideDialog draft={override} onClose={() => setOverride(null)} />
      <SwapDialog draft={swap} onClose={() => setSwap(null)} />
    </>
  );
}
