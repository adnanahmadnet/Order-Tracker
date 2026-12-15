"use server";

import { requireAdmin } from "@/lib/admin-auth";
import { arrivals, setArrived, setTold, type Arrival } from "@/lib/arrived";

// The Items arrived box. These answer with the fresh list instead of reloading the page, so what is typed in the
// customer form below and not saved yet stays.

export async function setArrivedAction(orderId: number, itemId: number, on: boolean): Promise<Arrival[]> {
  await requireAdmin();
  setArrived(Number(orderId), Number(itemId), on === true);
  return arrivals(Number(orderId));
}

export async function setToldAction(orderId: number, itemIds: number[], on: boolean): Promise<Arrival[]> {
  await requireAdmin();
  setTold(Number(orderId), Array.isArray(itemIds) ? itemIds.map(Number) : [], on === true);
  return arrivals(Number(orderId));
}
