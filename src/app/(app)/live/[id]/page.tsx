import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { LiveView } from "@/components/live/LiveView";
import { getLive } from "@/lib/api-server";
import { SITE_URL } from "@/lib/config";
import { truncate } from "@/lib/format";
import { isLiveId, platformLabel } from "@/lib/lives";

type Props = { params: Promise<{ id: string }> };

export const revalidate = 30;

async function load(id: string) {
  return isLiveId(id) ? getLive(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const l = await load(id);
  const t = await getTranslations("Lives");
  if (!l) return { title: t("metaNotFound"), robots: { index: false } };
  const platform = platformLabel(l.platform, t("platformFallback"));
  const lead =
    l.status === "LIVE"
      ? t("metaLeadLive", { name: l.org.name, platform })
      : l.status === "SCHEDULED"
        ? t("metaLeadScheduled", { name: l.org.name, platform })
        : t("metaLeadEnded", { name: l.org.name });
  const description = truncate(l.description ? t("metaWithDescription", { lead, description: l.description }) : t("metaFollow", { lead }), 180);
  const title = `${l.title} · ${l.org.name}`;
  return {
    title,
    description,
    alternates: { canonical: `/live/${l.id}` },
    // Un live terminé reste consultable, sans être proposé aux moteurs de recherche
    robots: l.status === "ENDED" ? { index: false } : undefined,
    openGraph: {
      type: "video.other",
      title,
      description,
      url: `${SITE_URL}/live/${l.id}`,
      images: l.org.logoUrl ? [{ url: l.org.logoUrl }] : undefined,
    },
    twitter: { card: "summary", title, description },
  };
}

export default async function LivePage({ params }: Props) {
  const { id } = await params;
  const l = await load(id);
  if (!l) notFound();
  return <LiveView initial={l} />;
}
