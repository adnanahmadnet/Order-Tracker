import { describe, expect, it } from "vitest";
import { DEFAULT_BODY, bodyBoxes, bodyFromForm, cleanBody, cleanBodyConfig } from "./body-measure";

describe("body measurements", () => {
  it("starts with one list (no garment names) and some notes", () => {
    expect(DEFAULT_BODY.rows).toContain("Chest");
    expect(DEFAULT_BODY.rows).toContain("Thigh");
    expect(new Set(DEFAULT_BODY.rows.map((r) => r.toLowerCase())).size).toBe(DEFAULT_BODY.rows.length);
    expect(DEFAULT_BODY.notes).toContain("Add 1 inch");
  });

  it("cleans what the Settings page sends: each name once, empty ones dropped", () => {
    expect(cleanBodyConfig({ rows: ["Chest", "chest", "", "  Waist  "], notes: ["Add 1 inch", "add 1 INCH", "", "Loose"] })).toEqual({ rows: ["Chest", "Waist"], notes: ["Add 1 inch", "Loose"] });
    expect(cleanBodyConfig(null)).toEqual({ rows: [], notes: [] });
  });

  it("keeps only the measurements that were filled in, a value or a note", () => {
    expect(cleanBody({ rows: [{ name: "Chest", value: " 40 ", note: "" }, { name: "Waist", value: "", note: "" }, { name: "Hip", value: "", note: "Add 1 inch" }] })).toEqual({
      rows: [
        { name: "Chest", value: "40", note: "" },
        { name: "Hip", value: "", note: "Add 1 inch" },
      ],
    });
    expect(cleanBody({ rows: [{ name: "Chest", value: "", note: "" }] })).toBeNull();
  });

  it("reads the lines from the form", () => {
    const sent: Record<string, string> = { "b:0:name": "Chest", "b:0:v": "42 ready", "b:0:n": "1 inch less", "b:1:name": "Waist", "b:1:v": "", "b:1:n": "" };
    expect(bodyFromForm((n) => sent[n] ?? "")).toEqual({ rows: [{ name: "Chest", value: "42 ready", note: "1 inch less" }] });
    expect(bodyFromForm(() => "")).toBeNull();
  });

  it("draws the list with what is saved, and keeps saved measurements the list no longer has", () => {
    const saved = { rows: [{ name: "chest", value: "40", note: "" }, { name: "Old one", value: "7", note: "Loose fit" }] };
    expect(bodyBoxes(saved, ["Length", "Chest"])).toEqual([
      { name: "Length", value: "", note: "" },
      { name: "Chest", value: "40", note: "" },
      { name: "Old one", value: "7", note: "Loose fit" },
    ]);
    expect(bodyBoxes(saved, [])).toHaveLength(2); // the list is empty: what was typed still shows
    expect(bodyBoxes(null, [])).toEqual([]);
  });
});
