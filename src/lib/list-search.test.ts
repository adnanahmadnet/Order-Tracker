import { describe, expect, it } from "vitest";
import { cleanQuery, matchesQuery } from "./list-search";

const bilal = { text: ["Bilal Ahmed", "NS-1042", null], orderNumbers: [12] };

describe("list search", () => {
  it("tidies the search text", () => {
    expect(cleanQuery("  bilal   ahmed ")).toBe("bilal ahmed");
    expect(cleanQuery(undefined)).toBe("");
    expect(cleanQuery(["x", "y"])).toBe("x");
    expect(cleanQuery("a".repeat(150))).toHaveLength(100);
  });

  it("finds every row when the search is empty", () => {
    expect(matchesQuery("", bilal)).toBe(true);
    expect(matchesQuery("   ", bilal)).toBe(true);
  });

  it("matches a name or a design number, any capitals, part of a word", () => {
    expect(matchesQuery("bil", bilal)).toBe(true);
    expect(matchesQuery("ns-10", bilal)).toBe(true);
    expect(matchesQuery("AHMED", bilal)).toBe(true);
    expect(matchesQuery("usman", bilal)).toBe(false);
  });

  it("needs every word to be found", () => {
    expect(matchesQuery("bilal 1042", bilal)).toBe(true);
    expect(matchesQuery("bilal usman", bilal)).toBe(false);
  });

  it("matches the order number exactly, with or without #", () => {
    expect(matchesQuery("12", bilal)).toBe(true);
    expect(matchesQuery("#12", bilal)).toBe(true);
    expect(matchesQuery("1", { text: ["Bilal"], orderNumbers: [12] })).toBe(false);
    expect(matchesQuery("#112", bilal)).toBe(false);
    expect(matchesQuery("7", { text: ["Usman"], orderNumbers: [3, 7] })).toBe(true); // a shipment with several orders
  });
});
