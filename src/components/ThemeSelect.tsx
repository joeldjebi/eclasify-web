"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import styles from "./Page.module.css";

/** Liste déroulante qui met à jour un paramètre de l'adresse (filtres des tendances). */
export function ParamSelect({ name, label, options, value }: { name: string; label: string; options: { value: string; label: string }[]; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select
        className={styles.select}
        value={value}
        onChange={(e) => {
          const sp = new URLSearchParams(params.toString());
          if (e.target.value) sp.set(name, e.target.value);
          else sp.delete(name);
          router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
