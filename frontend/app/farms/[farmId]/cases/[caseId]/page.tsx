import type { Metadata } from "next";
import { CaseDetail } from "@/features/investigations/case-detail";

export const metadata: Metadata = { title: "Investigation — PALM" };

export default async function CasePage(props: {
  params: Promise<{ farmId: string; caseId: string }>;
}) {
  const { farmId, caseId } = await props.params;
  return <CaseDetail farmId={farmId} caseId={caseId} />;
}
