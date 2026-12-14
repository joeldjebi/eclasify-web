import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function LiveNotFound() {
  return (
    <div className="page">
      <EmptyState icon="live" title="Ce live n'est plus disponible">
        <p>Il a peut-être été retiré par son église. Les prochains directs apparaissent sur l&apos;accueil.</p>
        <Link href="/accueil" className="btn btn-primary">
          Retour à l&apos;accueil
        </Link>
      </EmptyState>
    </div>
  );
}
