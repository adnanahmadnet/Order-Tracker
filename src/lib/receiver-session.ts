import { cookies } from "next/headers";
import { getReceiverByToken } from "./receivers";

/** Returns the receiving employee only if the link is valid, active, and the PIN cookie matches. */
export async function requireReceiver(token: string) {
  const r = getReceiverByToken(token);
  if (!r || !r.active) return null;
  const cookie = (await cookies()).get(`rs_${token}`)?.value;
  return cookie && cookie === r.sessionSecret ? r : null;
}

export type ReceiverLinkState = "ok" | "invalid" | "need-pin";

export async function receiverLinkState(token: string): Promise<ReceiverLinkState> {
  const r = getReceiverByToken(token);
  if (!r || !r.active) return "invalid";
  return (await requireReceiver(token)) ? "ok" : "need-pin";
}
