import { useId } from "react";

import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export interface ControlProps {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
}

/** A labelled control, with its hint and whatever is wrong with it. */
export function Field({ label, hint, error, className, children }: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  className?: string;
  children: (control: ControlProps) => React.ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("text-xs wrap-anywhere text-muted-foreground", error && "text-alarm")}>
          {note}
        </p>
      )}
    </div>
  );
}

/** What the API said is wrong with each field of a form. */
export const fieldErrors = (error: Error | null): Record<string, string> => (error instanceof ApiError ? error.fields : {});
