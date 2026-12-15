import { ImageResponse } from "next/og";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { getTeaching, isUuid } from "@/lib/api-server";
import { formatDuration } from "@/lib/format";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Texte neutre : `alt` est statique (pas de langue de requête ici) ; le visuel, lui, est traduit.
export const alt = "Eclesify";
export const revalidate = 3600;

/**
 * Aperçu WhatsApp / Facebook : adresse stable (les liens signés des pochettes expirent),
 * pochette + titre + pasteur, aux couleurs d'Eclesify.
 */
export default async function OgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = isUuid(id) ? await getTeaching(id) : null;
  const [tr, locale] = await Promise.all([getTranslations("OgImage"), getLocale() as Promise<Locale>]);
  const title = t?.title ?? "Eclesify";
  const by = t ? [t.preacher?.name, t.branch.organization.name].filter(Boolean).join(" · ") : tr("fallbackBy");
  const cover = t?.coverUrl ?? t?.coverWideUrl ?? null;
  let coverData: string | null = null;
  if (cover) {
    try {
      const res = await fetch(cover, { signal: AbortSignal.timeout(5000) });
      const type = res.headers.get("content-type") ?? "image/jpeg";
      if (res.ok && /image\/(jpeg|png)/.test(type)) {
        coverData = `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
      }
    } catch {
      coverData = null;
    }
  }
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 56,
          padding: 64,
          background: "#FFFFFF",
          color: "#0E1116",
        }}
      >
        {coverData ? (
          <img src={coverData} width={420} height={420} style={{ borderRadius: 28, objectFit: "cover" }} alt="" />
        ) : (
          <div style={{ width: 420, height: 420, borderRadius: 28, background: "#F2F4F7", display: "flex", alignItems: "center", justifyContent: "center", color: "#0E1116", fontSize: 64, fontWeight: 800 }}>
            Eclesify
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 20 }}>
          <div style={{ display: "flex", fontSize: 26, color: "#1D4ED8", fontWeight: 700, letterSpacing: 2 }}>
            {t?.mediaKind === "VIDEO" ? tr("video") : tr("sermon")}
            {t?.durationSec ? ` · ${formatDuration(t.durationSec, locale)}` : ""}
          </div>
          <div style={{ display: "flex", fontSize: title.length > 60 ? 48 : 62, fontWeight: 700, lineHeight: 1.1 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 30, color: "#596170" }}>{by}</div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 26, color: "#1D4ED8" }}>{tr("listenOn")}</div>
        </div>
      </div>
    ),
    size,
  );
}
