import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Library } from "@/components/Library";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("library"), robots: { index: false } };
}

export default function Bibliotheque() {
  return (
    <Suspense>
      <Library />
    </Suspense>
  );
}
