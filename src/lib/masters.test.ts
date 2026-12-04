import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let m: typeof import("./masters");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  m = await import("./masters");
});

const get = (id: number) => m.listMasters().find((x) => x.id === id)!;

describe("editing a master", () => {
  it("renames him and sets his WhatsApp number without touching his link, PIN or sign-in", () => {
    const id = m.createMaster({ name: "Naeem", pin: "1234A", whatsappNumber: "923001111111" });
    const before = get(id);

    expect(m.updateMaster(id, { name: "  Naeem Khan ", whatsappNumber: "+92 300-222 2222" })).toBe("saved");
    const after = get(id);
    expect(after.name).toBe("Naeem Khan");
    expect(after.whatsappNumber).toBe("923002222222");
    expect(after.token).toBe(before.token);
    expect(after.pinHash).toBe(before.pinHash);
    expect(after.sessionSecret).toBe(before.sessionSecret);
  });

  it("clears the number when it is left empty", () => {
    const id = m.createMaster({ name: "Ali", pin: "1", whatsappNumber: "923003333333" });
    expect(m.updateMaster(id, { name: "Ali", whatsappNumber: "" })).toBe("saved");
    expect(get(id).whatsappNumber).toBeNull();
  });

  it("refuses an empty name and changes nothing", () => {
    const id = m.createMaster({ name: "Bilal", pin: "1", whatsappNumber: "923004444444" });
    expect(m.updateMaster(id, { name: "   ", whatsappNumber: "1" })).toBe("no-name");
    expect(get(id).name).toBe("Bilal");
    expect(get(id).whatsappNumber).toBe("923004444444");
  });
});
