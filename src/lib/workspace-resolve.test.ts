import { describe, expect, it } from "vitest";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { resolveWorkspace } = require("../../server/resolve-workspace.cjs") as { resolveWorkspace: (url: string, headers: Record<string, string | string[] | undefined>) => string };

describe("which workspace a request is for", () => {
  it("office pages follow the ws cookie", () => {
    expect(resolveWorkspace("/admin/customers", { cookie: "a=1; ws=k3p9; b=2" })).toBe("k3p9");
    expect(resolveWorkspace("/live?sort=my", { cookie: "ws=k3p9" })).toBe("k3p9");
    expect(resolveWorkspace("/api/admin/photos/4", { cookie: "ws=k3p9" })).toBe("k3p9");
    expect(resolveWorkspace("/admin", {})).toBe("");
    expect(resolveWorkspace("/admin", { cookie: "ws=../../x" })).toBe("");
    expect(resolveWorkspace("/admin", { cookie: "ws=K3P9" })).toBe("");
    expect(resolveWorkspace("/admin", { cookie: "ws=k3p99" })).toBe("");
    expect(resolveWorkspace("/admin", { cookie: "xws=k3p9" })).toBe("");
  });

  it("a personal link carries its workspace and never follows the cookie", () => {
    const cookie = "ws=zz11";
    expect(resolveWorkspace("/m/k3p9.AbC-d_E/orders/4", { cookie })).toBe("k3p9");
    expect(resolveWorkspace("/api/m/k3p9.AbC/translate", { cookie })).toBe("k3p9");
    expect(resolveWorkspace("/r/k3p9.AbC", { cookie })).toBe("k3p9");
    expect(resolveWorkspace("/desk/k3p9.AbC", { cookie })).toBe("k3p9");
    expect(resolveWorkspace("/review/k3p9.AbC?x=1", { cookie })).toBe("k3p9");
    expect(resolveWorkspace("/api/review/k3p9.AbC/photos/3", { cookie })).toBe("k3p9");
    // a link of the main workspace has no prefix (its random part may hold - and _ but never a dot)
    expect(resolveWorkspace("/m/AbC-d_EfGhIjKlMnOpQrStUvWxYz012345/orders/4", { cookie })).toBe("");
    expect(resolveWorkspace("/m/abcd-efgh", { cookie })).toBe("");
  });

  it("a malformed prefix is the main workspace", () => {
    expect(resolveWorkspace("/m/K3P9.abc", {})).toBe("");
    expect(resolveWorkspace("/m/k3p.abc", {})).toBe("");
    expect(resolveWorkspace("/m/k3p99.abc", {})).toBe("");
    expect(resolveWorkspace("/m/..%2F..%2Fx.abc", {})).toBe("");
    expect(resolveWorkspace("/m/%E0%A4%A", {})).toBe("");
    expect(resolveWorkspace("/m/", {})).toBe("");
  });

  it("the studio app's requests carry it in the key", () => {
    expect(resolveWorkspace("/api/studio/consultation", { authorization: "Bearer k3p9.secret", cookie: "ws=zz11" })).toBe("k3p9");
    expect(resolveWorkspace("/api/studio/ping", { "x-studio-key": "k3p9.secret" })).toBe("k3p9");
    expect(resolveWorkspace("/api/studio/ping", { authorization: "Bearer plainmainkey", cookie: "ws=zz11" })).toBe("");
    expect(resolveWorkspace("/api/studio/ping", { cookie: "ws=zz11" })).toBe("");
  });
});
