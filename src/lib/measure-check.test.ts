import { describe, expect, it } from "vitest";
import type { FieldDef } from "@/db/schema";
import { genderOfGroup, guessKind, resolveKind, suggestionsFor } from "./boutique-catalog";
import { cleanRules, defaultRules, lengthField, lengthProblems, readNumber, ruleField, ruleWords, type CheckItem, type LengthRule } from "./measure-check";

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
    expect(lengthProblems([sherwani, item("2", null, "Gift box", "Length", "38")])).toEqual([]); // not a known product, another length
    expect(lengthProblems([item("1", "kurta", "Kurta", "Length", "40"), item("2", "kurta", "Kurta 2", "Length", "40")])).toEqual([]); // two kurtas
  });

  it("two different items with the very same length warn once, whatever they are", () => {
    const typed = (key: string, type: string, label: string, length: string, never = false): CheckItem => ({ ...item(key, null, label, "Length", length), type, never });
    const found = lengthProblems([typed("1", "7", "Shoes", "40"), typed("2", "9", "Gift box", "40")]);
    expect(found.map((p) => p.text)).toEqual(["Gift box: Length (40) is the same as Shoes: Length (40). Change it if it should differ."]);
    expect(found[0].keys).toEqual(["2:len", "1:len"]);
    // two of the same type may be the same; a third item equal to both is listed once
    expect(lengthProblems([typed("1", "7", "Shoes", "40"), typed("2", "7", "Shoes 2", "40")])).toEqual([]);
    expect(lengthProblems([typed("1", "7", "Shoes", "40"), typed("2", "7", "Shoes 2", "40"), typed("3", "9", "Cap", "40")])).toHaveLength(1);
    expect(lengthProblems([typed("1", "7", "Shoes", "40"), typed("2", "9", "Cap", "41")])).toEqual([]);
    // a later item of the first one's type is not blamed for the item in between
    expect(lengthProblems([typed("1", "7", "Shoes", "40"), typed("2", "9", "Cap", "40"), typed("3", "7", "Shoes 2", "40")]).map((p) => p.keys[0])).toEqual(["2:len"]);
    expect(lengthProblems([typed("1", "7", "Shoes", "40"), typed("2", "9", "Cap", "40", true)])).toEqual([]); // set to never compared
    // a kurta equal to its sherwani is said once, by its own rule
    const pair = lengthProblems([{ ...item("1", "sherwani", "Sherwani", "Length", "40"), type: "1" }, { ...item("2", "kurta", "Kurta", "Length", "40"), type: "2" }]);
    expect(pair.map((p) => p.text)).toEqual(["Kurta: Length (40) is the same as Sherwani: Length (40). It should be shorter."]);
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

describe("the office's own measurement rules", () => {
  const rule = (over: Partial<LengthRule>): LengthRule => ({ id: "r1", a: "kurta", how: "less", b: "sherwani", box: "", gap: 0, on: true, ...over });
  const sherwani = { ...item("1", "sherwani", "Sherwani", "Length", "40"), type: "5" };
  const kurta = { ...item("2", "kurta", "Kurta", "Length", "40"), type: "6" };
  const only = (rules: LengthRule[], sameLength = false) => ({ rules, sameLength });

  it("the usual rules are the ones the product list had, and a number means those rules with that gap", () => {
    expect(defaultRules().some((r) => r.a === "kurta" && r.how === "less" && r.b === "sherwani")).toBe(true);
    expect(defaultRules(2).every((r) => r.gap === 2 && r.on)).toBe(true);
    expect(lengthProblems([sherwani, kurta], only(defaultRules()))).toEqual(lengthProblems([sherwani, kurta], 0).slice(0, 1));
  });

  it("no rules and the same-length switch off: nothing warns; a rule switched off does not count", () => {
    expect(lengthProblems([sherwani, kurta], only([]))).toEqual([]);
    expect(lengthProblems([sherwani, kurta], only([rule({ on: false })]))).toEqual([]);
    expect(lengthProblems([sherwani, kurta], only([], true))).toHaveLength(1); // only the same-length warning
    expect(lengthProblems([sherwani, kurta], only([rule({})]))).toHaveLength(1);
  });

  it("a rule has its own gap", () => {
    const k = { ...kurta, values: { ...kurta.values, len: "39" } };
    expect(lengthProblems([sherwani, k], only([rule({ gap: 0 })]))).toEqual([]);
    expect(lengthProblems([sherwani, k], only([rule({ gap: 2 })]))[0].text).toContain("It should be at least 2 shorter.");
  });

  it("a rule can be about one item type instead of a kind", () => {
    expect(lengthProblems([sherwani, kurta], only([rule({ a: "t:6", b: "t:5" })]))).toHaveLength(1);
    expect(lengthProblems([sherwani, kurta], only([rule({ a: "t:6", b: "t:99" })]))).toEqual([]); // no such item on this customer
    const shoes = { ...item("3", null, "Shoes", "Length", "40"), type: "7" }; // no kind at all
    expect(lengthProblems([sherwani, shoes], only([rule({ a: "t:7", how: "differ", b: "t:5" })]))[0].text).toContain("It should be different.");
  });

  it("a rule can look at another box, by a word of its name", () => {
    const k = { ...kurta, values: { ...kurta.values, chest: "44" } };
    const same = rule({ box: "chest", how: "same" });
    expect(lengthProblems([sherwani, kurta], only([same]))).toEqual([]); // both 42
    expect(lengthProblems([sherwani, k], only([same]))[0].text).toBe("Kurta: Chest (44) is not the same as Sherwani: Chest (42). They should match.");
    expect(lengthProblems([sherwani, k], only([{ ...same, gap: 2 }]))).toEqual([]); // give or take 2
    expect(lengthProblems([sherwani, k], only([rule({ box: "chest", how: "less" })]))[0].text).toContain("is bigger than");
    expect(lengthProblems([sherwani, k], only([rule({ box: "no such box" })]))).toEqual([]);
    expect(ruleField(sherwani.fields, "")?.key).toBe("len");
    expect(ruleField(sherwani.fields, "Chest")?.key).toBe("chest");
  });

  it("must not be the same, with a gap", () => {
    const k = { ...kurta, values: { ...kurta.values, len: "39" } };
    expect(lengthProblems([sherwani, k], only([rule({ how: "differ" })]))).toEqual([]);
    expect(lengthProblems([sherwani, k], only([rule({ how: "differ", gap: 2 })]))[0].text).toContain("is only 1 apart from");
  });

  it("the same pair of boxes is listed once, and the rule's sentence reads plainly", () => {
    expect(lengthProblems([sherwani, kurta], only([rule({}), rule({ id: "r2", how: "differ" })]))).toHaveLength(1);
    const name = (s: string) => ({ kurta: "Any Kurta", sherwani: "Any Sherwani" })[s] ?? s;
    expect(ruleWords(rule({ gap: 2 }), name)).toBe("Any Kurta: Length must be shorter than Any Sherwani: Length, by at least 2.");
    expect(ruleWords(rule({ box: "Chest", how: "same", gap: 1 }), name)).toBe("Any Kurta: Chest must be the same as Any Sherwani: Chest, give or take 1.");
  });

  it("rules from the form are made safe", () => {
    const got = cleanRules([
      { id: "a b<c>", a: "kurta", how: "less", b: "t:12", box: "  Lower   chest  ", gap: "2.3", on: true },
      { a: "kurta", how: "nonsense", b: "sherwani" },
      { a: "DROP TABLE", how: "less", b: "sherwani" },
      { a: "kurta", how: "same", b: "sherwani", gap: 999 },
      "junk",
    ]);
    expect(got).toHaveLength(2);
    expect(got[0]).toEqual({ id: "abc", a: "kurta", how: "less", b: "t:12", box: "Lower chest", gap: 2.5, on: true });
    expect(got[1].gap).toBe(20);
    expect(cleanRules("no")).toEqual([]);
  });
});
