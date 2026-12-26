"use client";

import { Input } from "@/components/ui/input";
import { toIdentifier } from "@/lib/identifiers";

/** Lets people type as they like, and makes an identifier of it once they press Enter or leave. */
export function IdentifierInput({ value, onChange, ...props }: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
}) {
  const tidy = () => {
    if (toIdentifier(value) !== value) onChange(toIdentifier(value));
  };
  return (
    <Input
      {...props}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={tidy}
      onKeyDown={(event) => event.key === "Enter" && !event.nativeEvent.isComposing && tidy()}
    />
  );
}
