"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** A dialog around a form, which starts afresh every time the dialog opens. */
export function FormDialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  // What the form was about is often gone once it closes, so it fades out as it last was.
  const [shown, setShown] = useState(children);
  if (open && shown !== children) setShown(children);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">{shown}</DialogContent>
    </Dialog>
  );
}

export function DialogForm({ title, description, submit, pending, disabled, onSubmit, onCancel, children }: {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** What the main button says. */
  submit: string;
  pending: boolean;
  disabled?: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}) {
  return (
    <form
      noValidate
      className="grid min-w-0 gap-4 *:min-w-0"
      onSubmit={(event) => {
        event.preventDefault();
        // Portals pass events up the React tree, so a form in here must not submit one around it.
        event.stopPropagation();
        onSubmit();
      }}
    >
      <DialogHeader>
        <DialogTitle className="leading-snug wrap-anywhere">{title}</DialogTitle>
        <DialogDescription className={description ? undefined : "sr-only"}>{description ?? title}</DialogDescription>
      </DialogHeader>
      {children}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending || disabled} aria-busy={pending}>{submit}</Button>
      </DialogFooter>
    </form>
  );
}
