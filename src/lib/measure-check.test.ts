import { describe, expect, it } from "vitest";
import type { FieldDef } from "@/db/schema";
import { genderOfGroup, guessKind, resolveKind, suggestionsFor } from "./boutique-catalog";
import { lengthField, lengthProblems, readNumber, type CheckItem } from "./measure-check";

const num = (key: string, label: string): FieldDef => ({ key, label, type: "number", required: false }) as FieldDef;
const item = (key: string, kind: string | null, label: string, lengthLabel: string, length: string): CheckItem => ({
  key,
  label,
  kind,
  fields: [num("sleeve", "Sleeve length"), num("len", lengthLabel), num("chest", "Chest")],
  values: { sleeve: "25", len: length, chest: "42" },
});

describe("the product list", () => {
  it("knows a group's gender and an item's kind from the names the office typed", () => {
    expect(genderOfGroup("Menswear")).toBe("men");
    expect(genderOfGroup("Women")).toBe("women");
    expect(genderOfGroup("Others")).toBeNull();
    expect(guessKind("Sharwani", "Men")?.key).toBe("sherwani");
    expect(guessKind("kurta", "Men")?.key).toBe("kurta");
    expect(guessKind("Princecoat", "Menswear")?.key).toBe("princecoat");
    expect(guessKind("Vest", "Menswear")?.key).toBe("waistcoat");
    expect(guessKind("Bottoms", "Menswear")?.key).toBe("trouser");
    expect(guessKind("long shoes", "Men")?.key).toBe("shoes");
    expect(guessKind("Pagdri", "Menswear")?.key).toBe("pagri");
    expect(guessKind("Kurti", "Ladies")?.key).toBe("kurti");
    expect(guessKind("Gift box", "Men")).toBeNull();
  });

  it("the office's own choice wins over the name, and 'none' is never compared", () => {
    expect(resolveKind("achkan", "Sharwani", "Men")?.key).toBe("achkan");
    expect(resolveKind("none", "Sharwani", "Men")).toBeNull();
    expect(resolveKind(null, "Sharwani", "Men")?.key).toBe("sherwani");
    expect(resolveKind("no-such-kind", "Sharwani", "Men")?.key).toBe("sherwani");
  });

  it("suggests the products of the group's gender and ticks the ones it already has", () => {
    const men = suggestionsFor("Men", [{ name: "Sharwani" }, { name: "My special", kind: "kurta" }]);
    const all = men.flatMap((f) => f.items);
    expect(all.find((i) => i.key === "sherwani")?.have).toBe(true);
    expect(all.find((i) => i.key === "kurta")?.have).toBe(true);
    expect(all.find((i) => i.key === "achkan")?.have).toBe(false);
    expect(all.some((i) => i.key === "lehenga")).toBe(false); // a ladies' item is not offered in Men
    expect(suggestionsFor("Others", []).flatMap((f) => f.items).some((i) => i.key === "lehenga")).toBe(true);
  });
});

describe("the length check before a customer is saved", () => {
  it("reads the number out of what was typed", () => {
    expect(readNumber("40")).toBe(40);
    expect(readNumber("da 32")).toBe(32);
    expect(readNumber("17 1/2")).toBe(17.5);
    expect(readNumber("39.5 inch")).toBe(39.5);
    expect(readNumber("ready")).toBeNull();
    expect(readNumber("")).toBeNull();
  });

  it("finds the garment length box, not the sleeve's", () => {
    expect(lengthField([num("sleeve", "Sleeve length"), num("len", "Kurta Length")])?.key).toBe("len");
    expect(lengthField([num("sleeve", "Sleeve length"), num("chest", "Chest")])).toBeNull();
  });

  it("a kurta the same as or longer than its sherwani warns; a shorter one does not", () => {
    const sherwani = item("1", "sherwani", "Sherwani", "Sherwani length", "40");
    expect(lengthProblems([sherwani, item("2", "kurta", "Kurta", "Kurta Length", "38")])).toEqual([]);
    const same = lengthProblems([sherwani, item("2", "kurta", "Kurta", "Kurta Length", "40")]);
    expect(same).toHaveLength(1);
    expect(same[0].text).toBe("Kurta: Kurta Length (40) is the same as Sherwani: Sherwani length (40). It should be shorter.");
    expect(same[0].keys).toEqual(["2:len", "1:len"]);
    expect(lengthProblems([sherwani, item("2", "kurta", "Kurta", "Kurta Length", "42")])[0].text).toContain("is longer than");
  });

  it("nothing to compare is never a warning", () => {
    const sherwani = item("1", "sherwani", "Sherwani", "Sherwani length", "40");
    expect(lengthProblems([sherwani])).toEqual([]); // no kurta
    expect(lengthProblems([sherwani, item("2", "kurta", "Kurta", "Kurta Length", "")])).toEqual([]); // empty
    expect(lengthProblems([sherwani, item("2", null, "Gift box", "Length", "40")])).toEqual([]); // not a known product
    expect(lengthProblems([item("1", "kurta", "Kurta", "Length", "40"), item("2", "kurta", "Kurta 2", "Length", "40")])).toEqual([]); // two kurtas
  });

  it("the office's gap: shorter, but not by enough, warns too", () => {
    const sherwani = item("1", "sherwani", "Sherwani", "Sherwani length", "40");
    const kurta = item("2", "kurta", "Kurta", "Kurta Length", "39");
    expect(lengthProblems([sherwani, kurta], 0)).toEqual([]);
    expect(lengthProblems([sherwani, kurta], 2)[0].text).toBe("Kurta: Kurta Length (39) is only 1 shorter than Sherwani: Sherwani length (40). It should be at least 2 shorter.");
    expect(lengthProblems([sherwani, item("2", "kurta", "Kurta", "Kurta Length", "38")], 2)).toEqual([]);
  });

  it("the first kurta goes with the first sherwani, the second with the second", () => {
    const problems = lengthProblems([
      item("1", "sherwani", "Sherwani", "Length", "40"),
      item("2", "sherwani", "Sherwani 2", "Length", "44"),
      item("3", "kurta", "Kurta", "Length", "38"),
      item("4", "kurta", "Kurta 2", "Length", "42"), // shorter than its own sherwani (44), though longer than the first
      item("5", "kurta", "Kurta 3", "Length", "44"), // no third sherwani: compared with the last one
    ]);
    expect(problems.map((p) => p.keys)).toEqual([["5:len", "2:len"]]);
  });

  it("a kurta under a prince coat must be longer, a waistcoat under a sherwani shorter, a churidar longer than the trouser", () => {
    expect(lengthProblems([item("1", "princecoat", "Princecoat", "Prince coat Length", "30"), item("2", "kurta", "Kurta", "Kurta Length", "30")])[0].text).toContain("It should be longer.");
    expect(lengthProblems([item("1", "princecoat", "Princecoat", "Prince coat Length", "30"), item("2", "kurta", "Kurta", "Kurta Length", "40")])).toEqual([]);
    expect(lengthProblems([item("1", "sherwani", "Sherwani", "Length", "40"), item("2", "waistcoat", "Vest", "Vest Length", "41")])[0].text).toContain("is longer than");
    expect(lengthProblems([item("1", "trouser", "Bottoms", "Length", "41"), item("2", "churidar", "Churidar", "Length", "40")])[0].text).toContain("is shorter than");
  });
});
