import { describe, expect, it } from "vitest";
import { DEFAULT_BODY, bodyBoxes, bodyComments, bodyFromForm, cleanBody, cleanBodyConfig, commentNote, commentsForItem, tagsForComment } from "./body-measure";

describe("body measurements", () => {
  it("starts with one list (no garment names) and some notes", () => {
    expect(DEFAULT_BODY.rows).toContain("Chest");
    expect(DEFAULT_BODY.rows).toContain("Thigh");
    expect(new Set(DEFAULT_BODY.rows.map((r) => r.toLowerCase())).size).toBe(DEFAULT_BODY.rows.length);
    expect(DEFAULT_BODY.notes).toContain("Add 1 inch");
  });

  it("cleans what the Settings page sends: each name once, empty ones dropped", () => {
    expect(cleanBodyConfig({ rows: ["Chest", "chest", "", "  Waist  "], notes: ["Add 1 inch", "add 1 INCH", "", "Loose"] })).toEqual({ rows: ["Chest", "Waist"], notes: ["Add 1 inch", "Loose"], tags: [], comments: [] });
    expect(cleanBodyConfig({ rows: [], tags: ["Slim", "slim", " Belly "] }).tags).toEqual(["Slim", "Belly"]);
    expect(cleanBodyConfig(null)).toEqual({ rows: [], notes: [], tags: [], comments: [] });
    // the ready comments: each name once, each with its own tags
    const cfg = cleanBodyConfig({ rows: [], tags: ["Belly"], comments: [{ name: " Sherwani ", tags: ["Long", "long", ""] }, { name: "sherwani", tags: ["x"] }, { name: "", tags: ["y"] }, { name: "Pant" }] });
    expect(cfg.comments).toEqual([{ name: "Sherwani", tags: ["Long"] }, { name: "Pant", tags: [] }]);
    expect(tagsForComment(" sherwani", cfg.comments, cfg.tags)).toEqual(["Long"]);
    expect(tagsForComment("Shoes", cfg.comments, cfg.tags)).toEqual(["Belly"]);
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
    // a comment and ticked tags are kept, also with no measurement filled in
    const more: Record<string, string> = { "b:0:name": "Chest", "b:0:v": "", "b:0:n": "", "b:c:0:name": " Sherwani ", "b:c:0:text": " Stands very straight \r\n second line ", "b:c:1:name": "Kurta", "b:c:1:text": "", "b:c:2:text": "no name", "b:c:0:tag:0": "Slim fit", "b:c:0:tag:3": "Belly", "b:c:3:name": "Shirt", "b:c:3:tag:1": "Regular fit" };
    expect(bodyFromForm((n) => more[n] ?? "")).toEqual({ rows: [], comments: [{ name: "Sherwani", text: "Stands very straight \n second line", tags: ["Slim fit", "Belly"] }, { name: "General", text: "no name" }, { name: "Shirt", text: "", tags: ["Regular fit"] }] });
  });

  it("puts a named comment on the item of that name or kind, and a General one on none", () => {
    const body = { rows: [], comment: "old single one", comments: [{ name: "Sherwani", text: "keep it long" }, { name: "shoes", text: "wide" }] };
    const kindOf = (n: string) => (/sh[ae]rwani/i.test(n) ? "sherwani" : null);
    expect(commentsForItem(body, { label: "Sharwani 2", typeName: "Sharwani", kind: "sherwani" }, kindOf).map((c) => c.text)).toEqual(["keep it long"]);
    expect(commentsForItem(body, { label: "Shoes", typeName: "shoes", kind: null }, kindOf).map((c) => c.text)).toEqual(["wide"]);
    expect(commentsForItem(body, { label: "Kurta", typeName: "Kurta", kind: "kurta" }, kindOf)).toEqual([]);
    expect(bodyComments(body)[0]).toEqual({ name: "General", text: "old single one" });
    // tags saved for the whole block before each comment had its own: they go on the General comment
    expect(bodyComments({ rows: [], tags: ["Belly"] })).toEqual([{ name: "General", text: "", tags: ["Belly"] }]);
    expect(bodyComments({ rows: [], comment: "old", tags: ["Belly"] })).toEqual([{ name: "General", text: "old", tags: ["Belly"] }]);
    expect(commentNote({ name: "Shirt", text: "add this", tags: ["Slim fit", "Regular fit"] })).toBe("add this\nTags: Slim fit, Regular fit");
    expect(commentNote({ name: "Shirt", text: "", tags: ["Slim fit"] })).toBe("Tags: Slim fit");
    expect(commentNote({ name: "Shirt", text: "plain" })).toBe("plain");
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
