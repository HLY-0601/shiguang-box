import { notFound } from "next/navigation";

import { SpiritDetail } from "@/components/spirit-detail";
import { getAutoUnlockedGuids } from "@/lib/sky-data";
import { getSpiritDetailData } from "@/lib/sky-selectors";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ guid: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { guid } = await params;
  const detail = getSpiritDetailData(guid);
  if (!detail) return { title: "先祖不存在 · Sky Planner" };
  return {
    title: `${detail.spirit.nameZh ?? detail.spirit.name} · Sky Planner`,
  };
}

export default async function SpiritPage({ params }: PageProps) {
  const { guid } = await params;
  const detail = getSpiritDetailData(guid);
  if (!detail) notFound();

  return <SpiritDetail data={detail} autoUnlocked={getAutoUnlockedGuids()} />;
}
