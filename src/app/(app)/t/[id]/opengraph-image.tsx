import { ImageResponse } from "next/og";
import { getTeaching, isUuid } from "@/lib/api-server";
import { formatDuration } from "@/lib/format";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Prédication sur Eclesify";
export const revalidate = 3600;

/**
 * Aperçu WhatsApp / Facebook : adresse stable (les liens signés des pochettes expirent),
 * pochette + titre + pasteur, aux couleurs d'Eclesify.
 */
export default async function OgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = isUuid(id) ? await getTeaching(id) : null;
  const title = t?.title ?? "Eclesify";
  const by = t ? [t.preacher?.name, t.branch.organization.name].filter(Boolean).join(" · ") : "Les prédications de vos églises";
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
          background: "linear-gradient(135deg, #2D281F 0%, #16130E 70%)",
          color: "#F6F0E4",
        }}
      >
        {coverData ? (
          <img src={coverData} width={420} height={420} style={{ borderRadius: 28, objectFit: "cover" }} alt="" />
        ) : (
          <div style={{ width: 420, height: 420, borderRadius: 28, background: "#F2B544", display: "flex", alignItems: "center", justifyContent: "center", color: "#1F1606", fontSize: 64, fontWeight: 800 }}>
            Eclesify
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 20 }}>
          <div style={{ display: "flex", fontSize: 26, color: "#F2B544", fontWeight: 700, letterSpacing: 2 }}>
            {t?.mediaKind === "VIDEO" ? "VIDÉO" : "PRÉDICATION"}
            {t?.durationSec ? ` · ${formatDuration(t.durationSec)}` : ""}
          </div>
          <div style={{ display: "flex", fontSize: title.length > 60 ? 48 : 62, fontWeight: 700, lineHeight: 1.1 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 30, color: "#BDB29D" }}>{by}</div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 26, color: "#F6F0E4" }}>Écouter sur Eclesify</div>
        </div>
      </div>
    ),
    size,
  );
}
