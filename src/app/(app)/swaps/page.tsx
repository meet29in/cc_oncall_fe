import type { Metadata } from "next";

import { SwapsPage } from "@/components/swaps/swaps-page";

export const metadata: Metadata = { title: "Swaps and time off" };

export default function Page() {
  return <SwapsPage />;
}
