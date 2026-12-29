"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { sessionKey } from "@/lib/admin-password";
import { SESSION_DAYS, adminCookie, createSession } from "@/lib/admin-session";
import { COOKIE_SECURE } from "@/lib/config";
import { clearFailures, isLocked, recordFailure } from "@/lib/pin";
import { currentWorkspace } from "@/lib/workspace-context";
import { WS_COOKIE, WS_COOKIE_DAYS } from "@/lib/workspace-cookie";
import { changeWorkspacePassword, createWorkspace, deleteWorkspace, inWorkspace, renameWorkspace, workspaceExists, workspacePasswordOk } from "@/lib/workspaces";

const cookie = { httpOnly: true, sameSite: "lax" as const, secure: COOKIE_SECURE, path: "/" };

/** Back to the page with a notice; `at` keeps that workspace's card and form open. */
const back = (note: string, extra = "") => redirect(`/admin/workspaces?note=${note}${extra}`);
const at = (code: string, tab: string) => `&at=${encodeURIComponent(code || "main")}&tab=${tab}`;

/** This browser's sign-in cookie for a workspace, made new (after its password was set or changed). */
async function signInTo(code: string) {
  const session = await inWorkspace(code, async () => {
    const secret = sessionKey();
    return secret ? { name: adminCookie(), value: await createSession(secret) } : null;
  });
  if (session) (await cookies()).set(session.name, session.value, { ...cookie, maxAge: SESSION_DAYS * 86_400 });
}

/** The wrong-password limit of a workspace, the same one its sign-in page uses. */
async function guard(code: string) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const key = `admin:${ip}`;
  return {
    locked: () => inWorkspace(code, () => isLocked(key)),
    failed: () => inWorkspace(code, () => recordFailure(key)),
    passed: () => inWorkspace(code, () => clearFailures(key)),
  };
}

/** Makes a new, empty workspace and opens it, signed in (the password was just typed here). */
export async function createWorkspaceAction(f: FormData) {
  await requireAdmin();
  const name = String(f.get("name") ?? "");
  const password = String(f.get("password") ?? "");
  const keep = `&name=${encodeURIComponent(name.slice(0, 40))}`;
  if (password !== String(f.get("confirm") ?? "")) return back("differ", keep);

  const made = createWorkspace({ name, password });
  if (!made.ok) return back(made.error, keep);

  (await cookies()).set(WS_COOKIE, made.code, { ...cookie, maxAge: WS_COOKIE_DAYS * 86_400 });
  await signInTo(made.code);
  redirect("/admin/workspaces?note=made");
}

/**
 * Moves this browser to another workspace and signs it in there. No password of that workspace is asked (the user's
 * choice, 29 Dec 2026): an office sign-in in any workspace opens every workspace. The studio sign-in is not an office
 * sign-in, so it cannot switch.
 */
export async function switchWorkspaceAction(f: FormData) {
  await requireAdmin();
  const code = String(f.get("code") ?? "");
  if (!workspaceExists(code)) return back("unknown");
  (await cookies()).set(WS_COOKIE, code, { ...cookie, maxAge: WS_COOKIE_DAYS * 86_400 });
  await signInTo(code);
  redirect("/admin");
}

/** Renames a workspace. The one you are in needs nothing more; another one needs its own password. */
export async function renameWorkspaceAction(f: FormData) {
  await requireAdmin();
  const code = String(f.get("code") ?? "");
  if (!workspaceExists(code)) return back("unknown");
  if (code !== currentWorkspace()) {
    const tries = await guard(code);
    if (tries.locked()) return back("locked", at(code, "rename"));
    if (!workspacePasswordOk(code, String(f.get("password") ?? ""))) {
      tries.failed();
      return back("wrong", at(code, "rename"));
    }
    tries.passed();
  }
  const done = renameWorkspace(code, String(f.get("name") ?? ""));
  back(done.ok ? "renamed" : done.error === "taken" ? "taken" : "name", done.ok ? "" : at(code, "rename"));
}

/** Changes a workspace's admin password; its current one is asked. Every device signed in to it is signed out, except this one. */
export async function changeWorkspacePasswordAction(f: FormData) {
  await requireAdmin();
  const code = String(f.get("code") ?? "");
  if (!workspaceExists(code)) return back("unknown");
  const next = String(f.get("password") ?? "");
  if (next !== String(f.get("confirm") ?? "")) return back("differ", at(code, "password"));
  const tries = await guard(code);
  if (tries.locked()) return back("locked", at(code, "password"));
  const result = changeWorkspacePassword(code, String(f.get("current") ?? ""), next);
  if (result === "wrong") {
    tries.failed();
    return back("wrong", at(code, "password"));
  }
  if (result !== "changed") return back(result, at(code, "password"));
  tries.passed();
  await signInTo(code);
  back("password");
}

/** Deletes a workspace (never the first one); its own password is asked. Its files are put away, not erased. */
export async function deleteWorkspaceAction(f: FormData) {
  await requireAdmin();
  const code = String(f.get("code") ?? "");
  const here = code === currentWorkspace();
  const tries = await guard(code);
  if (tries.locked()) return back("locked", at(code, "delete"));
  const done = deleteWorkspace(code, String(f.get("password") ?? ""));
  if (!done.ok) {
    if (done.error === "wrong") tries.failed();
    return back(done.error === "main" ? "no-main" : done.error, at(code, "delete"));
  }
  const jar = await cookies();
  jar.delete(`admin_session_${code}`);
  jar.delete(`studio_session_${code}`);
  if (here) {
    // the workspace this browser was in is gone: back to the first one (its own sign-in is asked if needed)
    jar.set(WS_COOKIE, "", { ...cookie, maxAge: WS_COOKIE_DAYS * 86_400 });
    redirect("/admin/workspaces?note=deleted");
  }
  back("deleted");
}
