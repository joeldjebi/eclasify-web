"use client";
import { EmptyState } from "@/components/EmptyState";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="page">
      <EmptyState icon="sparkles" title="Un petit contretemps">
        <p>Nous n&apos;avons pas pu afficher cette page. Vérifiez votre connexion et réessayez.</p>
        <button type="button" className="btn btn-gold" onClick={reset}>
          Réessayer
        </button>
      </EmptyState>
    </div>
  );
}
