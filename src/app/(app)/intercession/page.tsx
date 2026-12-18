import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { IntercessionSpace } from "@/components/intercession/IntercessionSpace";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Intercession");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function IntercessionPage() {
  return (
    <div className="page">
      <IntercessionSpace />
    </div>
  );
}
