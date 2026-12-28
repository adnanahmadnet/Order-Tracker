import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { isStudio } from "@/lib/studio-auth";
import { safeNext } from "@/lib/admin-session";
import { Notice, btnPrimary, input, select } from "@/components/ui";
import { listWorkspaces } from "@/lib/workspaces";
import { loginAction } from "./actions";

const ERRORS: Record<string, string> = {
  wrong: "Wrong password. Try again.",
  locked: "Too many tries. Wait 5 minutes.",
  unset: "The admin password is not set on the server. Set ADMIN_PASSWORD and SESSION_SECRET (see .env.example).",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string; next?: string }> }) {
  const { e, next } = await searchParams;
  if (await isAdmin()) redirect(safeNext(next));
  if (await isStudio()) redirect("/admin/front-desk");
  const workspaces = listWorkspaces();

  return (
    <main className="flex min-h-[85vh] items-center justify-center p-2">
      <div className="w-full max-w-md">
        <form action={loginAction} className="panel space-y-4 p-6 sm:p-8">
          <div className="flex items-center gap-3.5 pb-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" aria-hidden className="h-13 w-13 shrink-0 rounded-xl border border-rule bg-white object-contain p-1" />
            <div className="min-w-0">
              <h1 className="text-xl">Custom Order Manager</h1>
              <p className="mt-1 text-sm text-muted">Sign in to open your orders.</p>
            </div>
          </div>
          <input type="hidden" name="next" value={safeNext(next)} />
          {workspaces.length > 1 && (
            <label className="block">
              <span className="mb-1.5 block text-base font-medium">Workspace</span>
              <select name="workspace" defaultValue={workspaces.find((w) => w.current)?.code ?? ""} className={select}>
                {workspaces.map((w) => (
                  <option key={w.code || "main"} value={w.code}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-base font-medium">Password</span>
            <input
              type="password"
              name="password"
              required
              autoFocus
              autoComplete="current-password"
              className={input}
              placeholder="Enter your password"
            />
          </label>
          {e && ERRORS[e] && <Notice tone="error">{ERRORS[e]}</Notice>}
          <button className={`${btnPrimary} w-full`}>Sign in</button>
          <p className="-mb-3 -mt-1 text-center">
            <Link href="/admin/change-password" className="inline-flex min-h-11 items-center text-base font-medium text-accent-deep hover:underline">
              Change password
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}
