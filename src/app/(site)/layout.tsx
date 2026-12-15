import { getTranslations } from "next-intl/server";
import { PlayerBar } from "@/components/player/PlayerBar";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("Metadata");
  return (
    <>
      <a href="#contenu" className="skip-link">
        {t("skipToContent")}
      </a>
      <SiteHeader />
      <main id="contenu">{children}</main>
      <SiteFooter />
      <PlayerBar withTabBar={false} />
    </>
  );
}
