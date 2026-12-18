import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { Avatar } from "@/components/Cover";
import { PublicStatsLine } from "@/components/intercession/IntercessorCard";
import { PublicTestimonies } from "@/components/intercession/PublicTestimonies";
import styles from "@/components/prayer/Prayer.module.css";
import { getIntercessor, isUuid } from "@/lib/api-server";
import { formatDate, truncate } from "@/lib/format";

type Props = { params: Promise<{ id: string }> };
export const revalidate = 300;

const load = async (id: string) => (isUuid(id) ? getIntercessor(id) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const i = await load((await params).id);
  const t = await getTranslations("IntercessorsPublic");
  if (!i) return { title: t("notFound"), robots: { index: false } };
  const description = truncate(i.bio || t("profileDescription", { name: i.displayName }), 180);
  return {
    title: i.displayName,
    description,
    alternates: { canonical: `/intercesseurs/${i.id}` },
    openGraph: { type: "profile", title: i.displayName, description, images: i.photoUrl ? [{ url: i.photoUrl }] : undefined },
  };
}

export default async function IntercesseurPage({ params }: Props) {
  const i = await load((await params).id);
  if (!i) notFound();
  const [t, locale] = await Promise.all([getTranslations("IntercessorsPublic"), getLocale() as Promise<Locale>]);
  return (
    <div className="page">
      <div className={`${styles.wrap} ${styles.wide}`}>
        <Link href="/intercesseurs" className="accent-text">
          {t("back")}
        </Link>
        <header className={styles.pray} style={{ background: "none", padding: 0, alignItems: "center", gap: 18 }}>
          <Avatar src={i.photoUrl} name={i.displayName} size={96} />
          <div className={styles.prayBody}>
            <h1 className={styles.title}>{i.displayName}</h1>
            <p className="muted">
              {i.organization ? (
                <>
                  <Link href={`/e/${i.organization.slug}`} className="accent-text">
                    {i.organization.name}
                  </Link>
                  {" · "}
                </>
              ) : null}
              {i.country.name} · {t("since", { date: formatDate(i.since, locale, { day: undefined }) })}
            </p>
            <PublicStatsLine stats={i.stats} />
          </div>
        </header>
        {i.bio ? <p className={styles.lead}>{i.bio}</p> : null}
        <section className={styles.section} aria-label={t("testimonies")}>
          <h2 className={styles.label}>{t("testimonies")}</h2>
          <PublicTestimonies intercessorId={i.id} initial={i.testimonies.items} nextCursor={i.testimonies.nextCursor} />
        </section>
      </div>
    </div>
  );
}
