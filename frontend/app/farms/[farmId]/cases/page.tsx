import { redirect } from "next/navigation";

export default async function Page({
  params,
}: {
  params: Promise<{ farmId: string }>;
}) {
  const { farmId } = await params;
  redirect(`/?${new URLSearchParams({ farm: farmId, view: "care" })}`);
}
