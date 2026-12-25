"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function CopyButton({ text, label, ...props }: { text: string; label: string } & React.ComponentProps<typeof Button>) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      toast.error("Your browser did not allow copying. Select the text and copy it by hand.");
    }
  };
  return (
    <Button type="button" variant="outline" onClick={copy} {...props}>
      {copied ? <Check /> : <Copy />} <span aria-live="polite">{copied ? "Copied" : label}</span>
    </Button>
  );
}
