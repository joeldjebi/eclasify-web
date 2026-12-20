"use client";
import { useTranslations } from "next-intl";
import { useApi } from "@/lib/client/hooks";
import { ID_TYPE_FALLBACK, idTypeOptions, type IdTypeOption } from "@/lib/places";

/** Type de pièce d'identité : liste de l'API (libellés traduits), repli sur les codes connus ; envoie le CODE. */
export function IdTypeSelect({ id, value, onChange }: { id: string; value: string; onChange: (code: string) => void }) {
  const t = useTranslations("Intercession.wallet.kyc");
  const { data } = useApi<IdTypeOption[]>("id-document-types");
  const options = idTypeOptions(data, value, (code) => (t.has(`types.${code}` as never) ? t(`types.${code}` as never) : code), ID_TYPE_FALLBACK);
  return (
    <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.code} value={o.code}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
