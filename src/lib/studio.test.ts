import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

process.env.DATABASE_URL = ":memory:";

let s: typeof import("./studio");
let d: typeof import("./desk");

beforeAll(async () => {
  const { db } = await import("@/db");
  migrate(db, { migrationsFolder: "./drizzle" });
  s = await import("./studio");
  d = await import("./desk");
});

const sent = {
  id: "c-1001",
  name: "  Ayaan   Siddiqui ",
  phone: "(832) 555-0148",
  event_date: "2027-03-20",
  consent: true,
  dept: "MEN",
  visit: "2",
  ref: "M-1042",
  consultant: "Anas",
  event_role: ["Groom", "groom", ""],
  silhouette: "Sherwani, Prince Coat",
  color_palette: ["Ivory", "Gold"],
  craftsmanship: ["Zardozi"],
  notes: " Likes a long cut \r\n second line ",
  order_deadline: "January 23, 2027",
};

describe("studio link", () => {
  it("lets in only the right key", () => {
    expect(s.isStudioKey("anything")).toBe(false); // no key made yet
    const key = s.studioKey();
    expect(s.isStudioKey(key)).toBe(true);
    expect(s.isStudioKey(` ${key} `)).toBe(true);
    expect(s.isStudioKey(key + "x")).toBe(false);
    expect(s.isStudioKey("")).toBe(false);
    expect(s.keyOf(new Request("http://x", { headers: { authorization: `Bearer ${key}` } }))).toBe(key);
    expect(s.keyOf(new Request("http://x", { headers: { "x-studio-key": key } }))).toBe(key);
    const fresh = s.newStudioKey();
    expect(s.isStudioKey(key)).toBe(false);
    expect(s.isStudioKey(fresh)).toBe(true);
  });

  it("tidies what the studio sent and says what is wrong", () => {
    const ok = s.cleanStudio(sent);
    expect(ok).toHaveProperty("value");
    if (!("value" in ok)) return;
    expect(ok.value).toMatchObject({ externalId: "c-1001", firstName: "Ayaan", lastName: "Siddiqui", phone: "+18325550148", consent: true, dept: "men", visit: 2, ref: "M-1042", eventDate: "2027-03-20", deadline: "January 23, 2027" });
    expect(ok.value.eventRole).toEqual(["Groom"]);
    expect(ok.value.silhouette).toEqual(["Sherwani", "Prince Coat"]);
    expect(ok.value.notes).toBe("Likes a long cut \n second line");
    // the other spelling of the names is taken too; consent not sent = not known
    const camel = s.cleanStudio({ fullName: "Sara", phoneNumber: "7135550123", eventDate: "2027-01-02", colorPalette: ["Navy"] });
    expect("value" in camel && camel.value).toMatchObject({ firstName: "Sara", lastName: "", eventDate: "2027-01-02", palette: ["Navy"], visit: 1 });
    expect("value" in camel && camel.value.consent).toBeUndefined();
    expect(s.cleanStudio({ ...sent, name: "" })).toHaveProperty("error");
    expect(s.cleanStudio({ ...sent, phone: "12" })).toHaveProperty("error");
    expect(s.cleanStudio({ ...sent, event_date: "20/03/2027" })).toHaveProperty("error");
    expect(s.cleanStudio(null)).toHaveProperty("error");
  });

  it("makes the person once (by phone) and the consultation once (by its id)", () => {
    const v = s.cleanStudio(sent);
    if (!("value" in v)) throw new Error("bad");
    const first = s.deskFromStudio(v.value);
    expect(first.created).toBe(true);
    const row = d.getDeskCustomer(first.id)!;
    expect(row).toMatchObject({ firstName: "Ayaan", lastName: "Siddiqui", phone: "+18325550148", consent: true });
    const c1 = s.saveConsultation(first.id, v.value);
    expect(c1.created).toBe(true);
    // sent again with a change: the same person and the same consultation
    const again = s.cleanStudio({ ...sent, name: "Someone Else", consent: false, notes: "changed" });
    if (!("value" in again)) throw new Error("bad");
    const second = s.deskFromStudio(again.value);
    expect(second).toEqual({ id: first.id, created: false });
    expect(d.getDeskCustomer(first.id)).toMatchObject({ firstName: "Ayaan", consent: false }); // the name stays, the answer is the new one
    expect(s.saveConsultation(first.id, again.value)).toEqual({ id: c1.id, created: false });
    const list = s.consultationsOf([first.id]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ notes: "changed", visit: 2, ref: "M-1042", photoIds: [] });
    expect(s.findConsultation("c-1001")?.id).toBe(c1.id);
    expect(s.findConsultation(String(c1.id))?.id).toBe(c1.id);
    expect(s.findConsultation("nope")).toBeUndefined();
    expect(s.studioEventDate(first.id)).toBe("2027-03-20");
    // another visit is another consultation of the same person
    const third = s.cleanStudio({ ...sent, id: "c-1002", visit: 3 });
    if (!("value" in third)) throw new Error("bad");
    expect(s.saveConsultation(first.id, third.value).created).toBe(true);
    expect(s.consultationsOf([first.id]).map((c) => c.visit)).toEqual([3, 2]);
  });

  it("the iPad's address finds or makes the person, and the full send takes that visit over", () => {
    const link = { name: "Bilal Khan", phone: "7135550999", event_date: "2027-05-01", dept: "men", visit: "1", ref: "M-2000" };
    const came = s.studioArrival(link);
    if ("error" in came) throw new Error(came.error);
    expect(came.created).toBe(true);
    expect(d.getDeskCustomer(came.deskId)).toMatchObject({ firstName: "Bilal", lastName: "Khan", consent: false });
    // opened again (a refresh): nothing is made twice
    const back = s.studioArrival(link);
    expect(back).toEqual({ deskId: came.deskId, created: false });
    expect(s.consultationsOf([came.deskId])).toHaveLength(1);
    // then the studio sends the whole consultation for that visit: the same row gets it
    const full = s.cleanStudio({ ...link, id: "c-2000", consultant: "Staff", silhouette: ["Kurta Pajama"], notes: "wide" });
    if (!("value" in full)) throw new Error("bad");
    s.saveConsultation(came.deskId, full.value);
    const list = s.consultationsOf([came.deskId]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ externalId: "c-2000", consultant: "Staff", silhouette: ["Kurta Pajama"], eventDate: "2027-05-01" });
    // the address opened after the full send does not empty it
    s.studioArrival({ ...link, event_date: "" });
    expect(s.consultationsOf([came.deskId])[0]).toMatchObject({ consultant: "Staff", notes: "wide", eventDate: "2027-05-01" });
    expect(s.consultationsOf([came.deskId])).toHaveLength(1);
    expect(s.studioArrival({ name: "No Phone" })).toHaveProperty("error");
  });

  it("deleting a sign-in takes its consultations with it", () => {
    const came = s.studioArrival({ name: "Gone Soon", phone: "7135550777", visit: "1" });
    if ("error" in came) throw new Error(came.error);
    expect(s.consultationsOf([came.deskId])).toHaveLength(1);
    expect(d.deleteDeskCustomer(came.deskId)).toBe("deleted");
    expect(s.consultationsOf([came.deskId])).toHaveLength(0);
  });
});
