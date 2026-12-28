"use server";

import { COOKIE_SECURE } from "@/lib/config";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { passwordOk, sessionKey } from "@/lib/admin-password";
import { SESSION_DAYS, adminCookie, createSession, safeNext } from "@/lib/admin-session";
import { studioCookie, studioPasswordOk, studioSessionKey } from "@/lib/studio-access";
import { clearFailures, isLocked, recordFailure } from "@/lib/pin";
import { currentWorkspace } from "@/lib/workspace-context";
import { WS_COOKIE, WS_COOKIE_DAYS } from "@/lib/workspace-cookie";
import { inWorkspace, workspaceExists } from "@/lib/workspaces";

type Outcome =
  | { kind: "unset" | "locked" | "wrong" }
  | { kind: "admin" | "studio"; cookie: string; other: string; value: string };

export async function loginAction(f: FormData) {
  const next = safeNext(String(f.get("next") ?? ""));
  // which workspace to sign in to: the one chosen on the page, else the one this browser is on
  const asked = f.get("workspace");
  const ws = typeof asked === "string" && workspaceExists(asked) ? asked : currentWorkspace();

  // wrong-password limit, per visitor address and workspace (resets on restart)
  const h = await headers();
  const key = `admin:${h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local"}`;
  const typed = String(f.get("password") ?? "");

  // everything that reads the workspace's own data (its password, its key, its cookie names) runs as that workspace
  const outcome = await inWorkspace(ws, async (): Promise<Outcome> => {
    const secret = sessionKey();
    // the main workspace's password comes from the server's settings; the others have their own saved one
    if ((ws === "" && !process.env.ADMIN_PASSWORD) || !secret) return { kind: "unset" };
    if (isLocked(key)) return { kind: "locked" };
    if (passwordOk(typed)) {
      clearFailures(key);
      return { kind: "admin", cookie: adminCookie(), other: studioCookie(), value: await createSession(secret) };
    }
    // the studio's limited password: Front desk only (the iPad's address keeps its query, so the customer opens)
    const studioSecret = studioSessionKey();
    if (studioSecret && studioPasswordOk(typed)) {
      clearFailures(key);
      return { kind: "studio", cookie: studioCookie(), other: adminCookie(), value: await createSession(studioSecret) };
    }
    recordFailure(key);
    return { kind: "wrong" };
  });

  const jar = await cookies();
  const cookie = { httpOnly: true, sameSite: "lax" as const, secure: COOKIE_SECURE, path: "/" };
  // the browser stays on the workspace that was chosen, also after a wrong password
  if (ws !== currentWorkspace()) jar.set(WS_COOKIE, ws, { ...cookie, maxAge: WS_COOKIE_DAYS * 86_400 });

  if (!("cookie" in outcome)) {
    return redirect(outcome.kind === "unset" ? "/admin/login?e=unset" : `/admin/login?e=${outcome.kind}&next=${encodeURIComponent(next)}`);
  }

  jar.delete(outcome.other);
  jar.set(outcome.cookie, outcome.value, { ...cookie, maxAge: SESSION_DAYS * 86_400 });
  if (outcome.kind === "studio") redirect(next.startsWith("/admin/front-desk") ? next : "/admin/front-desk");
  redirect(next);
}

export async function logoutAction() {
  const jar = await cookies();
  jar.delete(adminCookie());
  jar.delete(studioCookie());
  redirect("/admin/login");
}
