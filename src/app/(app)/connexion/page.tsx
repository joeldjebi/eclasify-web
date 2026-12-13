import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

export default function Connexion() {
  return (
    <div className="page">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
