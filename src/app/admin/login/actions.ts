"use server";

import { COOKIE_SECURE } from "@/lib/config";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { passwordOk, sessionKey } from "@/lib/admin-password";
import { ADMIN_COOKIE, SESSION_DAYS, createSession, safeNext } from "@/lib/admin-session";
import { STUDIO_COOKIE, studioPasswordOk, studioSessionKey } from "@/lib/studio-access";
import { clearFailures, isLocked, recordFailure } from "@/lib/pin";

export async function loginAction(f: FormData) {
  const next = safeNext(String(f.get("next") ?? ""));
  const secret = sessionKey();
  if (!process.env.ADMIN_PASSWORD || !secret) redirect("/admin/login?e=unset");

  // wrong-password limit, per visitor address (resets on restart)
  const h = await headers();
  const key = `admin:${h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local"}`;
  if (isLocked(key)) redirect(`/admin/login?e=locked&next=${encodeURIComponent(next)}`);

  const typed = String(f.get("password") ?? "");
  const jar = await cookies();
  const cookie = { httpOnly: true, sameSite: "lax" as const, secure: COOKIE_SECURE, path: "/", maxAge: SESSION_DAYS * 86_400 };

  if (!passwordOk(typed)) {
    // the studio's limited password: Front desk only (the iPad's address keeps its query, so the customer opens)
    const studioSecret = studioSessionKey();
    if (studioSecret && studioPasswordOk(typed)) {
      clearFailures(key);
      jar.delete(ADMIN_COOKIE);
      jar.set(STUDIO_COOKIE, await createSession(studioSecret), cookie);
      const there = next.startsWith("/admin/front-desk") ? next : "/admin/front-desk";
      redirect(there);
    }
    recordFailure(key);
    redirect(`/admin/login?e=wrong&next=${encodeURIComponent(next)}`);
  }
  clearFailures(key);
  jar.delete(STUDIO_COOKIE);
  jar.set(ADMIN_COOKIE, await createSession(secret), cookie);
  redirect(next);
}

export async function logoutAction() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  jar.delete(STUDIO_COOKIE);
  redirect("/admin/login");
}
