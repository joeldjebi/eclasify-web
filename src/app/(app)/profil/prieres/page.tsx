import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MyPrayers } from "@/components/prayer/MyPrayers";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Prayer.mine");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function MesPrieres() {
  return (
    <div className="page">
      <MyPrayers />
    </div>
  );
}
