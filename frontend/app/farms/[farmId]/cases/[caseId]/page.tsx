import { redirect } from "next/navigation";

export default async function Page({
  params,
}: {
  params: Promise<{ farmId: string; caseId: string }>;
}) {
  const { farmId, caseId } = await params;
  redirect(
    `/?${new URLSearchParams({ farm: farmId, view: "care", case: caseId })}`,
  );
}
