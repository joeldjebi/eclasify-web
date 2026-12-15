import { useTranslations } from "next-intl";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function LiveNotFound() {
  const t = useTranslations("Lives");
  return (
    <div className="page">
      <EmptyState icon="live" title={t("notFoundTitle")}>
        <p>{t("notFoundText")}</p>
        <Link href="/accueil" className="btn btn-primary">
          {t("backHome")}
        </Link>
      </EmptyState>
    </div>
  );
}
