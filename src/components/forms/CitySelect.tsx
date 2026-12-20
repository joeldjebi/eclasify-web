"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DEFAULT_COUNTRY } from "@/lib/config";
import { useApi, useSession } from "@/lib/client/hooks";
import { OTHER_CITY, cityNames, type CityOption } from "@/lib/places";
import styles from "../prayer/Prayer.module.css";

/**
 * Ville facultative d'un fidèle : liste des villes du pays du compte (repli sur la Côte d'Ivoire),
 * « Autre ville… » pour saisir un nom, et repli complet sur le champ texte si la liste n'a pas pu
 * être chargée (jamais bloquant). La valeur reste le NOM de la ville (texte).
 */
export function CitySelect({
  id,
  value,
  onChange,
  max = 60,
  describedBy,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  max?: number;
  describedBy?: string;
  placeholder?: string;
}) {
  const t = useTranslations("Places");
  const { me } = useSession();
  const iso = (me?.country?.iso2 || DEFAULT_COUNTRY).toUpperCase();
  const { data, loading } = useApi<CityOption[]>(`countries/${iso}/cities`);
  const [other, setOther] = useState(false);
  const names = cityNames(data);

  const textInput = (inputId: string, label?: string) => (
    <input
      id={inputId}
      className="input"
      type="text"
      autoComplete="address-level2"
      maxLength={max}
      placeholder={placeholder}
      aria-label={label}
      aria-describedby={describedBy}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );

  // Liste indisponible : champ texte comme avant
  if (!loading && names.length === 0) return textInput(id);

  const custom = other || (value !== "" && !names.includes(value));
  return (
    <>
      <select
        id={id}
        className="input"
        disabled={loading}
        aria-describedby={describedBy}
        value={custom ? OTHER_CITY : value}
        onChange={(e) => {
          if (e.target.value === OTHER_CITY) {
            setOther(true);
            return;
          }
          setOther(false);
          onChange(e.target.value);
        }}
      >
        <option value="">{t("none")}</option>
        {names.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
        <option value={OTHER_CITY}>{t("other")}</option>
      </select>
      {custom ? <div className={styles.field}>{textInput(`${id}-autre`, t("otherLabel"))}</div> : null}
    </>
  );
}
