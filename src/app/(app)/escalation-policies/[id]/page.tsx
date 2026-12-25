import type { Metadata } from "next";
import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { PolicyBuilderPage } from "@/components/policies/policy-builder";

export const metadata: Metadata = { title: "Escalation policy" };

export default function PolicyPage({ params }: PageProps<"/escalation-policies/[id]">) {
  return <Suspense fallback={<PageSkeleton />}>{params.then(({ id }) => <PolicyBuilderPage key={id} id={id} />)}</Suspense>;
}
