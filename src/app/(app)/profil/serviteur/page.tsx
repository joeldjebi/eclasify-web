import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ServantSpace } from "@/components/servants/ServantSpace";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Servants.space");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function MonEspaceServiteur() {
  return (
    <div className="page">
      <ServantSpace />
    </div>
  );
}
