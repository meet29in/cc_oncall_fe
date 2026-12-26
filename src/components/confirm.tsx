"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export interface Confirmation {
  title: string;
  /** What will happen, including what cannot be undone. */
  description: React.ReactNode;
  /** What the button says. Name the action, not "OK". */
  action: string;
  run: () => Promise<unknown>;
}

/** Asks before doing something that is hard to take back. */
export function ConfirmDialog({ confirmation, onClose }: { confirmation: Confirmation | null; onClose: () => void }) {
  const [shown, setShown] = useState(confirmation);
  if (confirmation && shown !== confirmation) setShown(confirmation);
  const act = useMutation({ mutationFn: (c: Confirmation) => c.run(), onSuccess: onClose });
  return (
    <AlertDialog open={confirmation !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">{shown?.title}</AlertDialogTitle>
          <AlertDialogDescription asChild><div>{shown?.description}</div></AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Go back</AlertDialogCancel>
          <Button variant="destructive" disabled={act.isPending} onClick={() => shown && act.mutate(shown)}>{shown?.action}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
