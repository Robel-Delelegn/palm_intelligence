import type { Metadata } from "next";
import { CaseList } from "@/features/investigations/case-list";

export const metadata: Metadata = { title: "Investigations — PALM" };

export default async function CasesPage(props: {
  params: Promise<{ farmId: string }>;
}) {
  const { farmId } = await props.params;
  return <CaseList farmId={farmId} />;
}
