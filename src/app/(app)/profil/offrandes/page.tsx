import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MyOfferings } from "@/components/offering/MyOfferings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MyOfferings");
  return { title: t("title"), robots: { index: false } };
}

export default function MesOffrandes() {
  return (
    <div className="page">
      <MyOfferings />
    </div>
  );
}
