"use client";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/EmptyState";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("AppError");
  return (
    <div className="page">
      <EmptyState icon="sparkles" title={t("title")}>
        <p>{t("text")}</p>
        <button type="button" className="btn btn-primary" onClick={reset}>
          {t("retry")}
        </button>
      </EmptyState>
    </div>
  );
}
