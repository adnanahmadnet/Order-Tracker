"use server";

import { headers } from "next/headers";
import { MIN_PASSWORD, changePassword, sessionKey } from "@/lib/admin-password";
import { clearFailures, isLocked, recordFailure } from "@/lib/pin";
import { currentWorkspace } from "@/lib/workspace-context";

export type ChangeState = { done?: boolean; error?: string };

/** Open to signed-out visitors (it is on the sign-in page), so the current password is the only way through. */
export async function changePasswordAction(_: ChangeState, f: FormData): Promise<ChangeState> {
  if ((currentWorkspace() === "" && !process.env.ADMIN_PASSWORD) || !sessionKey()) return { error: "The server is not set up. Ask your developer." };

  // the same wrong-password limit as signing in, so this page gives no extra guesses
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const key = `admin:${ip}`;
  if (isLocked(key)) return { error: "Too many tries. Wait 5 minutes." };

  const next = String(f.get("password") ?? "");
  if (next !== String(f.get("confirm") ?? "")) return { error: "The two new passwords are not the same." };
  const result = changePassword(String(f.get("current") ?? ""), next);
  if (result === "wrong") {
    recordFailure(key);
    return { error: "Wrong current password." };
  }
  if (result === "short") return { error: `Use at least ${MIN_PASSWORD} characters.` };
  clearFailures(key);
  return { done: true };
}
