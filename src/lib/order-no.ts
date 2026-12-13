/**
 * The office's order number as it is written on screen: "#12" for a customer added this year, "#12 (2026)" for one
 * from an earlier year, because the numbers start again at 1 each New Year. No database import: any page can use it.
 */
export function orderNo(orderNumber: number, createdAt: Date | null | undefined, now = new Date()): string {
  const year = createdAt?.getFullYear();
  return year && year !== now.getFullYear() ? `#${orderNumber} (${year})` : `#${orderNumber}`;
}
