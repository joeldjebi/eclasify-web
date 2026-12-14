import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";

export default function NotFound() {
  return (
    <div className="page">
      <EmptyState icon="compass" title="Cette page n'est plus disponible">
        <p>Le message a peut-être été retiré par son église. Beaucoup d&apos;autres vous attendent !</p>
        <Link href="/accueil" className="btn btn-primary">
          Retour à l&apos;accueil
        </Link>
      </EmptyState>
    </div>
  );
}
