import { ProgressTools } from "@/components/progress-tools";
import { SpiritBrowser } from "@/components/spirit-browser";
import { getSkyData } from "@/lib/sky-data";
import { getSpiritsPageData } from "@/lib/sky-selectors";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "先祖图鉴 · Sky Planner",
};

export default function SpiritsPage() {
  const data = getSpiritsPageData();

  // Revisits are only needed on the detail page; keep the payload small.
  const totalItems = getSkyData().itemsByGuid.size;

  return (
    <>
      <ProgressTools totalItems={totalItems} />
      <SpiritBrowser
        spirits={data.spirits}
        seasons={data.seasons}
        autoUnlocked={data.autoUnlocked}
      />
    </>
  );
}
