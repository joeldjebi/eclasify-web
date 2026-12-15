"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { formatCount } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { api } from "@/lib/client/session";
import { FollowButton } from "./Engagement";

/** Bouton Suivre + nombre d'abonnés, personnalisé une fois connecté. */
export function ProfileFollow({
  kind,
  id,
  detailPath,
  followerCount,
}: {
  kind: "preachers" | "organizations";
  id: string;
  detailPath: string;
  followerCount: number;
}) {
  const s = useSession();
  const t = useTranslations("Common");
  const locale = useLocale();
  const [followed, setFollowed] = useState(false);
  const [count, setCount] = useState(followerCount);
  useEffect(() => {
    if (s.status !== "authenticated") return;
    let alive = true;
    api<{ followedByMe: boolean; followerCount: number }>(detailPath)
      .then((d) => {
        if (!alive) return;
        setFollowed(d.followedByMe);
        setCount(d.followerCount);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [s.status, detailPath]);
  return (
    <>
      <span className="muted">{t("followers", { count, n: formatCount(count, locale) })}</span>
      <FollowButton
        kind={kind}
        id={id}
        followed={followed}
        onChange={(f, c) => {
          setFollowed(f);
          if (c !== undefined) setCount(c);
        }}
      />
    </>
  );
}
