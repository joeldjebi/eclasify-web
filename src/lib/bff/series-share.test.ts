import { describe, expect, it } from "vitest";
import { isProxyAllowed } from "./core";

describe("relais : partage de série et graine", () => {
  it("laisse passer la création d'un lien de série et les listes avec graine", () => {
    expect(isProxyAllowed("POST", "catalog/series/0a1b2c3d-0000-4000-8000-000000000000/shares")).toBe(true);
    expect(isProxyAllowed("GET", "catalog/teachings")).toBe(true);
    expect(isProxyAllowed("GET", "catalog/featured")).toBe(true);
  });
  it("refuse toujours l'administration", () => {
    expect(isProxyAllowed("POST", "admin/series/x/shares")).toBe(false);
  });
});
