import { describe, expect, it } from "vitest";
import { copiedValues, copyableFields, pictureBoxes, sameForm } from "./copy-values";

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
    const { values, replaced } = copiedValues(fields, source, target);
    expect(values).toEqual({ chest: "40", chest__note: "Add 1 inch", waist: "36", colour: "offwhite", dn: "1991 Spiderman" });
    expect(replaced).toBe(1); // only "Black" was filled in and changes
  });

  it("copies pictures only from the boxes that can have them, not the reference or design pictures", () => {
    const withChoice = [...fields, { key: "style", type: "select", label: "Style" }];
    expect(pictureBoxes(withChoice).map((f) => f.key)).toEqual(["chest", "waist", "colour"]);
  });

  it("is offered between items with the same boxes only", () => {
    expect(sameForm(fields, [...fields])).toBe(true);
    expect(sameForm(fields, fields.slice(0, 2))).toBe(false);
    expect(sameForm([], [])).toBe(false);
  });
});
