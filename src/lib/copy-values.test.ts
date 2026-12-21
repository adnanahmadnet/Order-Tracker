import { describe, expect, it } from "vitest";
import { canCopy, copiedValues, copyableFields, matchBoxes, pictureBoxes } from "./copy-values";

const fields = [
  { key: "h", type: "heading", label: "Measurements" },
  { key: "chest", type: "number", label: "Chest" },
  { key: "waist", type: "number", label: "Waist" },
  { key: "colour", type: "text", label: "Fabric Color" },
  { key: "dn", type: "designnumber", label: "Design number" },
  { key: "name", type: "customername", label: "Customer" },
  { key: "pic", type: "picture", label: "Reference picture" },
];

describe("copying one item's values to a second item of the same kind", () => {
  it("copies the filled boxes and notes, never the design number, pictures or order boxes", () => {
    expect(copyableFields(fields).map((f) => f.key)).toEqual(["chest", "waist", "colour"]);
    const source = { chest: "40", chest__note: "Add 1 inch", waist: "", colour: "offwhite", dn: "1992", pic: "x" };
    const target = { chest: "", waist: "36", colour: "Black", dn: "1991 Spiderman" };
    const { values, replaced } = copiedValues(fields, fields, source, target);
    expect(values).toEqual({ chest: "40", chest__note: "Add 1 inch", waist: "36", colour: "offwhite", dn: "1991 Spiderman" });
    expect(replaced).toBe(1); // only "Black" was filled in and changes
  });

  it("copies pictures only from the boxes that can have them, not the reference or design pictures", () => {
    const withChoice = [...fields, { key: "style", type: "select", label: "Style" }];
    expect(pictureBoxes(withChoice).map((f) => f.key)).toEqual(["chest", "waist", "colour"]);
  });

  it("is offered when at least one box has a partner", () => {
    expect(canCopy(fields, [...fields])).toBe(true);
    expect(canCopy(fields, fields.slice(0, 2))).toBe(true); // Chest is on both
    expect(canCopy(fields, [{ key: "x", type: "number", label: "Heel" }])).toBe(false);
    expect(canCopy([], [])).toBe(false);
  });

  it("copies from another kind of item by the name of the box (a Kurta from a Sherwani)", () => {
    const sherwani = [
      { key: "s1", type: "number", label: "Length" },
      { key: "s2", type: "number", label: "Chest" },
      { key: "s3", type: "number", label: "Sleeves" },
      { key: "s4", type: "select", label: "Collar", options: ["Round", "Band"] },
      { key: "s5", type: "designnumber", label: "Design number" },
    ];
    const kurta = [
      { key: "k1", type: "text", label: " chest: " }, // another key, capitals and kind of writing box: still Chest
      { key: "k2", type: "number", label: "Length" },
      { key: "k3", type: "number", label: "Waist" },
      { key: "k4", type: "select", label: "Collar", options: ["Round", "V"] },
      { key: "k5", type: "date", label: "Sleeves" }, // same name, another sort of answer: not a partner
    ];
    expect(matchBoxes(sherwani, kurta).map((p) => `${p.from.key}>${p.to.key}`)).toEqual(["s2>k1", "s1>k2", "s4>k4"]);
    const from = { s1: "42", s1__note: "Add 1 inch", s2: "40", s3: "25", s4: "Band", s5: "1992" };
    const { values, replaced, copied } = copiedValues(sherwani, kurta, from, { k2: "38", k3: "34", k4: "V" });
    // Length and Chest come across; Waist has no partner and stays; "Band" is not in the Kurta list, so V stays
    expect(values).toEqual({ k1: "40", k2: "42", k2__note: "Add 1 inch", k3: "34", k4: "V" });
    expect(replaced).toBe(1);
    expect(copied).toBe(2);
    expect(copiedValues(sherwani, kurta, { ...from, s4: "Round" }, {}).values.k4).toBe("Round");
  });

  it("matches a name used twice in order", () => {
    const two = [
      { key: "a", type: "number", label: "Length" },
      { key: "b", type: "number", label: "Length" },
    ];
    const other = [
      { key: "c", type: "number", label: "Length" },
      { key: "d", type: "number", label: "Length" },
    ];
    expect(matchBoxes(two, other).map((p) => p.from.key + p.to.key)).toEqual(["ac", "bd"]);
  });
});
