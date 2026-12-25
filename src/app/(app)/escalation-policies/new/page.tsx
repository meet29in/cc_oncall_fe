import type { Metadata } from "next";

import { PolicyBuilderPage } from "@/components/policies/policy-builder";

export const metadata: Metadata = { title: "New escalation policy" };

export default function NewPolicyPage() {
  return <PolicyBuilderPage />;
}
