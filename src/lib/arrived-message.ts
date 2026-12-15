// The message that tells a CUSTOMER their order is in the shop (wording given by the office, 15 Dec 2026).
// No database import: the box on the customer's page builds it in the browser as items are ticked.

export const STORE_PHONE = "713-532-3232";

/** "Sherwani", "Sherwani and Kurta", "Sherwani, Kurta and Shoes"; the same kind twice is said once. */
function kindsInWords(kinds: string[]): string {
  const names = [...new Set(kinds.map((k) => k.trim()).filter(Boolean))];
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Never a due date, a price or an order number: only who it is for and what arrived. */
export function arrivedMessage(customerName: string, kinds: string[]): string {
  const what = kindsInWords(kinds);
  return `Hi ${customerName.trim()}, your custom ${what ? `${what} ` : ""}order has arrived. Please schedule your fittings at your earliest availability. You may respond to this message or call the store at ${STORE_PHONE}`;
}
