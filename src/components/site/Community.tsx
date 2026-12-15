import Link from "next/link";
import { Avatar } from "@/components/Cover";
import { Icon } from "@/components/Icon";
import { getCountries, getOrganization, getOrganizations, getPreachers } from "@/lib/api-server";
import { plural } from "@/lib/format";
import { PRO_URL } from "@/lib/config";
import type { OrganizationCard, PreacherCard } from "@/lib/types";
import { buildCommunity, mainCity } from "./communityData";
import styles from "./Landing.module.css";

/** Pages lues au plus (100 par page, plafond de l'API). */
const MAX_PAGES = 3;
const SHOWN = 12;

const num = (n: number) => n.toLocaleString("fr-FR");

async function allPages<T>(load: (page: number) => Promise<{ items: T[]; total: number } | null>) {
  const first = await load(1);
  if (!first) return null;
  const pages = Math.min(MAX_PAGES, Math.ceil(first.total / 100));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => load(i + 2)));
  return { items: [first, ...rest].flatMap((p) => p?.items ?? []), total: first.total };
}

/** « Ils sont déjà sur Eclesify » : églises vérifiées, pasteurs et pays, lus dans le catalogue public. */
export async function Community() {
  const [orgs, preachers, countries] = await Promise.all([
    allPages<OrganizationCard>((page) => getOrganizations({ page, limit: 100 })),
    allPages<PreacherCard>((page) => getPreachers({ page, limit: 100 })),
    getCountries(),
  ]);
  if (!orgs || orgs.items.length === 0) return null;

  const draft = buildCommunity({ orgs: orgs.items, orgTotal: orgs.total, preachers: preachers?.items ?? [], preacherTotal: preachers?.total, countries, maxChurches: SHOWN, maxPreachers: SHOWN });
  // Ville du siège, pour les églises affichées seulement (fiches publiques mises en cache)
  const details = await Promise.all(draft.churches.map((c) => getOrganization(c.org.slug)));
  const cities = Object.fromEntries(details.flatMap((d) => (d ? [[d.id, mainCity(d.branches)]] : [])));
  const data = buildCommunity({ orgs: orgs.items, orgTotal: orgs.total, preachers: preachers?.items ?? [], preacherTotal: preachers?.total, countries, cities, maxChurches: SHOWN, maxPreachers: SHOWN });

  return (
    <section id="communaute" className={styles.block} aria-labelledby="communaute-title">
      <div className={styles.head}>
        <p className={styles.kicker}>Communauté</p>
        <h2 id="communaute-title" className={styles.h2}>
          Ils sont déjà sur Eclesify
        </h2>
        <p className={styles.lead}>
          Chaque église est vérifiée avant de publier. Rejoignez les communautés qui partagent déjà leurs prédications
          {data.countries.length > 1 ? " d'un pays à l'autre" : ""}.
        </p>
      </div>

      {data.showStats ? (
        <dl className={styles.stats}>
          <div>
            <dt>{data.churchCount > 1 ? "églises vérifiées" : "église vérifiée"}</dt>
            <dd>{num(data.churchCount)}</dd>
          </div>
          {data.preacherCount > 0 ? (
            <div>
              <dt>{data.preacherCount > 1 ? "pasteurs" : "pasteur"}</dt>
              <dd>{num(data.preacherCount)}</dd>
            </div>
          ) : null}
          <div>
            <dt>pays</dt>
            <dd>{data.countries.length}</dd>
          </div>
        </dl>
      ) : null}

      <h3 className={styles.h3}>Églises vérifiées</h3>
      <ul className={styles.churches}>
        {data.churches.map(({ org, city, country }) => (
          <li key={org.id}>
            <Link href={`/e/${org.slug}`} className={styles.church} prefetch={false}>
              <span className={styles.logo}>
                <Avatar src={org.logoUrl} name={org.acronym ?? org.name} size={88} />
              </span>
              <span className={styles.churchName}>
                {org.name}
                <Icon name="verified" size={14} filled className={styles.verified} title="Église vérifiée" />
              </span>
              {city || country ? (
                <span className={styles.place}>
                  {country ? <span aria-hidden="true">{country.flag} </span> : null}
                  {[city, country?.name].filter(Boolean).join(", ")}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
      {data.churchCount > data.churches.length ? (
        <p className={styles.more}>
          <Link href="/explorer#eglises" className="section-link">
            Voir les {num(data.churchCount)} églises
          </Link>
        </p>
      ) : null}

      {data.preachers.length > 0 ? (
        <>
          <h3 className={styles.h3}>Leurs pasteurs</h3>
          <ul className={styles.preachers}>
            {data.preachers.map((p) => {
              const church = p.churches.find((c) => c.verified !== false) ?? p.churches[0];
              return (
                <li key={p.id}>
                  <Link href={`/p/${p.id}`} className={styles.preacher} prefetch={false}>
                    <Avatar src={p.avatarUrl} name={p.name} size={64} />
                    <span className={styles.preacherName}>{p.name}</span>
                    {church ? <span className={styles.place}>{church.acronym ?? church.name}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      {data.countries.length > 0 ? (
        <>
          <h3 className={styles.h3}>{data.countries.length > 1 ? "Pays représentés" : "Pays représenté"}</h3>
          <ul className={styles.countries}>
            {data.countries.map((c) => (
              <li key={c.iso2} className={styles.country}>
                <span className={styles.flag} aria-hidden="true">
                  {c.flag}
                </span>
                <span>
                  <strong>{c.name}</strong>
                  <span className={styles.place}>{plural(c.churches, "église", "églises")}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className={styles.joinBand}>
        <p>
          <strong>Votre église n&apos;y est pas encore ?</strong>
          <span>Inscrivez-la avec ses branches : elle rejoint la communauté après vérification.</span>
        </p>
        <a href={PRO_URL} className="btn btn-primary">
          Inscrire mon église
        </a>
      </div>
    </section>
  );
}
