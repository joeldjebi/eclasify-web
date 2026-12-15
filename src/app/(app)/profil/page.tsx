import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Profile } from "@/components/Profile";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Profile");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function ProfilPage() {
  return <Profile />;
}
