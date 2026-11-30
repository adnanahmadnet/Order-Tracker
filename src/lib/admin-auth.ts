import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sessionKey } from "./admin-password";
import { ADMIN_COOKIE, verifySession } from "./admin-session";

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return verifySession(token, sessionKey());
}

/**
 * Second line of defence behind proxy.ts: call at the start of every admin server action.
 * (A server action is a POST to a page URL, so we do not rely on the proxy alone.)
 */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}
