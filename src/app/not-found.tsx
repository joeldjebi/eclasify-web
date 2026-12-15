import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/EmptyState";

export default async function NotFound() {
  const t = await getTranslations("NotFound");
  return (
    <div className="page">
      <EmptyState icon="compass" title={t("title")}>
        <p>{t("text")}</p>
        <Link href="/accueil" className="btn btn-primary">
          {t("home")}
        </Link>
      </EmptyState>
    </div>
  );
}
