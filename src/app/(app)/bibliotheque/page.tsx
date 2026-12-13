import type { Metadata } from "next";
import { Suspense } from "react";
import { Library } from "@/components/Library";

export const metadata: Metadata = { title: "Bibliothèque", robots: { index: false } };

export default function Bibliotheque() {
  return (
    <Suspense>
      <Library />
    </Suspense>
  );
}
