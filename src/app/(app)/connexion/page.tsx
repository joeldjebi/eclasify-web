import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Login");
  return { title: t("title"), robots: { index: false } };
}

export default function Connexion() {
  return (
    <div className="page">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
