import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clientIp,
  forwardHeaders,
  isAllowedOrigin,
  isProxyAllowed,
  isSecureRequest,
  jwtExpiry,
  refreshCookieName,
  refreshCookieOptions,
  resetRotationCache,
  rotateOnce,
} from "./core";

const h = (init: Record<string, string>) => new Headers(init);

describe("CSRF : vérification de l'origine", () => {
  it("laisse passer les lectures", () => {
    expect(isAllowedOrigin("GET", h({}))).toBe(true);
  });
  it("accepte la même origine (derrière Apache)", () => {
    expect(isAllowedOrigin("POST", h({ origin: "https://eclesify.com", "x-forwarded-host": "eclesify.com", host: "127.0.0.1:3601" }))).toBe(true);
    expect(isAllowedOrigin("POST", h({ origin: "http://localhost:3002", host: "localhost:3002" }))).toBe(true);
  });
  it("refuse une autre origine, l'origine null et l'absence d'indice", () => {
    expect(isAllowedOrigin("POST", h({ origin: "https://evil.example", host: "eclesify.com" }))).toBe(false);
    expect(isAllowedOrigin("DELETE", h({ origin: "null", host: "eclesify.com" }))).toBe(false);
    expect(isAllowedOrigin("POST", h({ host: "eclesify.com" }))).toBe(false);
    expect(isAllowedOrigin("POST", h({ host: "eclesify.com", "sec-fetch-site": "cross-site" }))).toBe(false);
  });
  it("accepte Sec-Fetch-Site same-origin sans Origin, et les origines déclarées", () => {
    expect(isAllowedOrigin("POST", h({ host: "x", "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isAllowedOrigin("POST", h({ origin: "https://eclesify.com", host: "127.0.0.1:3601" }), ["https://eclesify.com"])).toBe(true);
  });
});

describe("liste blanche du relais", () => {
  it("autorise le catalogue et les routes du fidèle", () => {
    expect(isProxyAllowed("GET", "catalog/teachings")).toBe(true);
    expect(isProxyAllowed("POST", "catalog/teachings/abc/listens/qualify")).toBe(true);
    expect(isProxyAllowed("PUT", "me/progress/abc")).toBe(true);
    expect(isProxyAllowed("DELETE", "me/follows/preachers/abc")).toBe(true);
    expect(isProxyAllowed("POST", "teachings/abc/comments")).toBe(true);
    expect(isProxyAllowed("PATCH", "comments/abc")).toBe(true);
    expect(isProxyAllowed("POST", "auth/me/avatar")).toBe(true);
    expect(isProxyAllowed("DELETE", "auth/me")).toBe(true);
  });
  it("refuse la session, l'administration et les chemins piégés", () => {
    expect(isProxyAllowed("POST", "auth/refresh")).toBe(false);
    expect(isProxyAllowed("POST", "auth/otp/verify")).toBe(false);
    expect(isProxyAllowed("GET", "admin/users")).toBe(false);
    expect(isProxyAllowed("GET", "catalog/../admin")).toBe(false);
    expect(isProxyAllowed("DELETE", "catalog/teachings")).toBe(false);
    expect(isProxyAllowed("PATCH", "organizations/abc")).toBe(false);
  });
  it("autorise les serviteurs de Dieu (annuaire, suivi, signalement, demande, identité), rien d'autre", () => {
    const id = "3f2c9a1e-0000-4000-8000-000000000001";
    expect(isProxyAllowed("GET", "servant-types")).toBe(true);
    expect(isProxyAllowed("GET", "countries/CI/cities")).toBe(true);
    expect(isProxyAllowed("GET", "id-document-types")).toBe(true);
    expect(isProxyAllowed("POST", "countries/CI/cities")).toBe(false);
    expect(isProxyAllowed("GET", "servants")).toBe(true);
    expect(isProxyAllowed("GET", "servants/prophete-jean-k")).toBe(true);
    expect(isProxyAllowed("POST", `servants/${id}/follow`)).toBe(true);
    expect(isProxyAllowed("DELETE", `servants/${id}/follow`)).toBe(true);
    expect(isProxyAllowed("POST", `servants/${id}/report`)).toBe(true);
    expect(isProxyAllowed("GET", "me/servant")).toBe(true);
    expect(isProxyAllowed("POST", "me/servant")).toBe(true);
    expect(isProxyAllowed("PATCH", "me/servant")).toBe(true);
    expect(isProxyAllowed("GET", "me/servant/eligibility")).toBe(true);
    expect(isProxyAllowed("POST", "me/servant/reactivation")).toBe(true);
    expect(isProxyAllowed("GET", "me/servant/kyc")).toBe(true);
    expect(isProxyAllowed("POST", "me/servant/kyc")).toBe(true);
    expect(isProxyAllowed("DELETE", "me/servant")).toBe(false);
    expect(isProxyAllowed("POST", "servants")).toBe(false);
    expect(isProxyAllowed("PATCH", `servants/${id}`)).toBe(false);
    expect(isProxyAllowed("GET", "admin/servants")).toBe(false);
    expect(isProxyAllowed("GET", "admin/servant-types")).toBe(false);
  });
  it("autorise les semences du fidèle, jamais le callback de paiement", () => {
    const id = "3f2c9a1e-0000-4000-8000-000000000001";
    expect(isProxyAllowed("POST", "seeds")).toBe(true);
    expect(isProxyAllowed("GET", `seeds/${id}`)).toBe(true);
    expect(isProxyAllowed("GET", "me/seeds")).toBe(true);
    expect(isProxyAllowed("GET", "seeds")).toBe(false);
    expect(isProxyAllowed("DELETE", `seeds/${id}`)).toBe(false);
    expect(isProxyAllowed("POST", "payments/fineopay/callback")).toBe(false);
    expect(isProxyAllowed("GET", "organizations/abc/seeds")).toBe(false);
  });
  it("autorise la boutique du fidèle (lecture, commande, suivi, mes achats), rien d'autre", () => {
    const id = "3f2c9a1e-0000-4000-8000-000000000001";
    expect(isProxyAllowed("GET", "shop/organizations/eglise-source/products")).toBe(true);
    expect(isProxyAllowed("GET", `shop/products/${id}`)).toBe(true);
    expect(isProxyAllowed("GET", `shop/teachings/${id}/products`)).toBe(true);
    expect(isProxyAllowed("GET", `shop/series/${id}/products`)).toBe(true);
    expect(isProxyAllowed("GET", "shop/quote")).toBe(true);
    expect(isProxyAllowed("POST", "shop/orders")).toBe(true);
    expect(isProxyAllowed("GET", `shop/orders/${id}`)).toBe(true);
    expect(isProxyAllowed("GET", "me/shop/orders")).toBe(true);
    // pas de création ni de modification de produit, pas de commandes d'un ministère, pas de retrait ni d'administration
    expect(isProxyAllowed("POST", `shop/products/${id}`)).toBe(false);
    expect(isProxyAllowed("DELETE", `shop/orders/${id}`)).toBe(false);
    expect(isProxyAllowed("GET", "shop/orders")).toBe(false);
    expect(isProxyAllowed("POST", "shop/quote")).toBe(false);
    expect(isProxyAllowed("POST", "me/shop/orders")).toBe(false);
    expect(isProxyAllowed("GET", `organizations/${id}/shop/orders`)).toBe(false);
    expect(isProxyAllowed("POST", `organizations/${id}/shop/orders/pickup`)).toBe(false);
    expect(isProxyAllowed("GET", "admin/shop/orders")).toBe(false);
    expect(isProxyAllowed("GET", "shop/products/../admin")).toBe(false);
  });
  it("autorise la lecture des lives (et rien d'autre)", () => {
    expect(isProxyAllowed("GET", "lives")).toBe(true);
    expect(isProxyAllowed("GET", "lives/3f2c9a1e-0000-4000-8000-000000000001")).toBe(true);
    expect(isProxyAllowed("GET", "organizations/3f2c9a1e-0000-4000-8000-000000000001/lives")).toBe(true);
    expect(isProxyAllowed("POST", "lives")).toBe(false);
    expect(isProxyAllowed("DELETE", "lives/abc")).toBe(false);
    expect(isProxyAllowed("GET", "lives/abc/admin")).toBe(false);
    expect(isProxyAllowed("GET", "organizations/abc")).toBe(false);
    expect(isProxyAllowed("GET", "organizations/abc/members")).toBe(false);
  });
  it("autorise les demandes de prière du fidèle et le mur, jamais la boîte de l'église", () => {
    const id = "3f2c9a1e-0000-4000-8000-000000000001";
    expect(isProxyAllowed("POST", "me/prayer-requests")).toBe(true);
    expect(isProxyAllowed("GET", "me/prayer-requests")).toBe(true);
    expect(isProxyAllowed("GET", "me/prayer-requests/churches")).toBe(true);
    expect(isProxyAllowed("GET", `me/prayer-requests/${id}`)).toBe(true);
    expect(isProxyAllowed("DELETE", `me/prayer-requests/${id}`)).toBe(true);
    expect(isProxyAllowed("POST", `me/prayer-requests/${id}/answered`)).toBe(true);
    expect(isProxyAllowed("POST", `me/prayer-requests/${id}/close`)).toBe(true);
    expect(isProxyAllowed("GET", "prayer-wall")).toBe(true);
    expect(isProxyAllowed("GET", "prayer-wall/mine")).toBe(true);
    expect(isProxyAllowed("POST", `prayer-wall/${id}/pray`)).toBe(true);
    expect(isProxyAllowed("POST", `prayer-wall/${id}/report`)).toBe(true);
    expect(isProxyAllowed("DELETE", `prayer-wall/${id}`)).toBe(true);
    // Côté église et Super Admin : jamais depuis le site des fidèles
    expect(isProxyAllowed("GET", `prayer-requests/${id}`)).toBe(false);
    expect(isProxyAllowed("POST", `prayer-requests/${id}/prayed`)).toBe(false);
    expect(isProxyAllowed("GET", `organizations/${id}/prayer-requests`)).toBe(false);
    expect(isProxyAllowed("PATCH", `prayer-wall/${id}/moderation`)).toBe(false);
    expect(isProxyAllowed("GET", "admin/prayer-wall")).toBe(false);
    expect(isProxyAllowed("PUT", "prayer-wall")).toBe(false);
  });
  it("autorise l'impact (« m'a aidé ») et les témoignages publics, rien de plus", () => {
    const id = "3f2c9a1e-0000-4000-8000-000000000001";
    expect(isProxyAllowed("GET", `teachings/${id}/impact`)).toBe(true);
    expect(isProxyAllowed("POST", `teachings/${id}/impact`)).toBe(true);
    expect(isProxyAllowed("DELETE", `teachings/${id}/impact`)).toBe(true);
    expect(isProxyAllowed("PUT", `teachings/${id}/impact`)).toBe(false);
    expect(isProxyAllowed("GET", `teachings/${id}/testimonies`)).toBe(true);
    expect(isProxyAllowed("POST", `teachings/${id}/testimonies`)).toBe(false);
    expect(isProxyAllowed("GET", "testimonies/featured")).toBe(true);
    expect(isProxyAllowed("GET", "testimonies/charter")).toBe(true);
    expect(isProxyAllowed("POST", `testimonies/${id}/report`)).toBe(true);
    expect(isProxyAllowed("GET", `testimonies/${id}`)).toBe(false);
    expect(isProxyAllowed("PATCH", `testimonies/${id}/moderate`)).toBe(false);
    expect(isProxyAllowed("GET", "catalog/needs")).toBe(true);
    // Onglets « Pour ce que vous vivez » : messages d'un thème, chargés depuis le navigateur
    expect(isProxyAllowed("GET", "catalog/teachings")).toBe(true);
    expect(isProxyAllowed("GET", "catalog/themes")).toBe(true);
  });
});

describe("en-têtes transmis à l'API", () => {
  it("garde la dernière IP (ajoutée par Apache) et un Bearer valide seulement", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("2.2.2.2");
    expect(clientIp(h({}))).toBeNull();
    const out = forwardHeaders(h({ authorization: "Bearer abc.def", "x-forwarded-for": "9.9.9.9", cookie: "secret=1" }));
    expect(out.get("authorization")).toBe("Bearer abc.def");
    expect(out.get("x-forwarded-for")).toBe("9.9.9.9");
    expect(out.get("cookie")).toBeNull();
    expect(forwardHeaders(h({ authorization: "Basic xyz" })).get("authorization")).toBeNull();
  });
});

describe("cookie de session", () => {
  it("httpOnly, SameSite=Lax, Secure et préfixe __Host- en HTTPS", () => {
    expect(refreshCookieName(true)).toBe("__Host-ecl_rt");
    expect(refreshCookieName(false)).toBe("ecl_rt");
    const o = refreshCookieOptions(true);
    expect(o).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    expect(o.maxAge).toBeGreaterThan(86_400);
    expect(isSecureRequest(h({ "x-forwarded-proto": "https" }), "http://127.0.0.1:3601/")).toBe(true);
    expect(isSecureRequest(h({}), "http://localhost:3002/")).toBe(false);
  });
});

describe("rotation unique du refresh token", () => {
  afterEach(() => resetRotationCache());
  it("partage le résultat entre requêtes simultanées", async () => {
    const rotate = vi.fn(async () => ({ accessToken: "a", refreshToken: "r2" }));
    const [x, y] = await Promise.all([rotateOnce("tok", rotate), rotateOnce("tok", rotate)]);
    expect(rotate).toHaveBeenCalledTimes(1);
    expect(x).toEqual(y);
  });
  it("oublie un échec pour permettre un nouvel essai", async () => {
    const rotate = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ accessToken: "a", refreshToken: "b" });
    await expect(rotateOnce("t2", rotate)).rejects.toThrow();
    await expect(rotateOnce("t2", rotate)).resolves.toEqual({ accessToken: "a", refreshToken: "b" });
  });
  it("expire après le délai de grâce", async () => {
    let now = 0;
    const rotate = vi.fn(async () => ({ accessToken: "a", refreshToken: "b" }));
    await rotateOnce("t3", rotate, () => now);
    now = 60_000;
    await rotateOnce("t3", rotate, () => now);
    expect(rotate).toHaveBeenCalledTimes(2);
  });
});

describe("jwtExpiry", () => {
  it("lit exp", () => {
    const payload = Buffer.from(JSON.stringify({ exp: 1_800_000_000 })).toString("base64url");
    expect(jwtExpiry(`h.${payload}.s`)).toBe(1_800_000_000_000);
    expect(jwtExpiry("pas-un-jwt")).toBeNull();
  });
});
