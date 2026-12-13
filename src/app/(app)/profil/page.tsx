import type { Metadata } from "next";
import { Profile } from "@/components/Profile";

export const metadata: Metadata = { title: "Mon profil", robots: { index: false } };

export default function ProfilPage() {
  return <Profile />;
}
