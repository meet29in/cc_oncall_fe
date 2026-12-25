"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";

import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getQueryClient } from "@/lib/query-client";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={getQueryClient()}>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        {/* Clear of the main buttons. Those are at the top of a page, and on a phone at the bottom, above the menu. */}
        <Toaster position="bottom-right" mobileOffset={{ bottom: "8.5rem" }} />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
