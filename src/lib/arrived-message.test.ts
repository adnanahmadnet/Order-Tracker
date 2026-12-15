import { describe, expect, it } from "vitest";
import { arrivedMessage } from "./arrived-message";
import { waLink } from "./whatsapp";

const REST = "order has arrived. Please schedule your fittings at your earliest availability. You may respond to this message or call the store at 713-532-3232";

describe("the message that tells the customer their order has arrived", () => {
  it("names the customer and what arrived, each kind once", () => {
    expect(arrivedMessage("Sara Khan", ["Sherwani"])).toBe(`Hi Sara Khan, your custom Sherwani ${REST}`);
    expect(arrivedMessage("Sara Khan", ["Sherwani", "Kurta"])).toBe(`Hi Sara Khan, your custom Sherwani and Kurta ${REST}`);
    expect(arrivedMessage(" Sara Khan ", ["Sherwani", "Kurta", "Sherwani", "Shoes"])).toBe(`Hi Sara Khan, your custom Sherwani, Kurta and Shoes ${REST}`);
    expect(arrivedMessage("Sara Khan", [])).toBe(`Hi Sara Khan, your custom ${REST}`);
  });

  it("opens the customer's own chat with the text ready", () => {
    const text = arrivedMessage("Sara & Ali", ["Sherwani"]);
    const url = new URL(waLink("+17135550123", "") + encodeURIComponent(text)); // as the box builds it
    expect(url.pathname).toBe("/17135550123");
    expect(url.searchParams.get("text")).toBe(text);
  });
});
