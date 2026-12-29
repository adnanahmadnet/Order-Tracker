import { FoldTabs } from "@/components/FoldTabs";
import { Icon } from "@/components/Icon";
import { Notice, PageHeader, btnDanger, btnPrimary, btnSecondary, fmtDate, input } from "@/components/ui";
import { MIN_PASSWORD } from "@/lib/admin-password";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { masters, orders, templates } from "@/db/schema";
import { NAME_MAX, inWorkspace, listWorkspaces, workspacesOn, type Workspace } from "@/lib/workspaces";
import { changeWorkspacePasswordAction, createWorkspaceAction, deleteWorkspaceAction, renameWorkspaceAction, switchWorkspaceAction } from "./actions";

const NOTES: Record<string, { tone: "success" | "error"; text: string }> = {
  made: { tone: "success", text: "Workspace made. You are in it now: it is empty, add its items and masters." },
  renamed: { tone: "success", text: "Name saved." },
  password: { tone: "success", text: "Password changed. Other devices signed in to that workspace must sign in again." },
  deleted: { tone: "success", text: "Workspace deleted. Its links and sign-ins no longer work." },
  name: { tone: "error", text: `Give the workspace a name (up to ${NAME_MAX} letters).` },
  taken: { tone: "error", text: "Another workspace already has that name." },
  short: { tone: "error", text: `The password needs at least ${MIN_PASSWORD} characters.` },
  differ: { tone: "error", text: "The two passwords are not the same." },
  wrong: { tone: "error", text: "Wrong password for that workspace." },
  locked: { tone: "error", text: "Too many tries. Wait 5 minutes." },
  off: { tone: "error", text: "Workspaces are switched off on this server. Ask your developer." },
  unknown: { tone: "error", text: "That workspace does not exist." },
  "no-main": { tone: "error", text: "The first workspace cannot be deleted." },
};

const label = "mb-1 block text-sm font-medium";

/** Rename, change password and delete for one workspace. Another workspace's own password is asked for each. */
function Tools({ w, open }: { w: Workspace; open?: string }) {
  const code = <input type="hidden" name="code" value={w.code} />;
  const tabs: Parameters<typeof FoldTabs>[0]["tabs"] = [
    {
      key: "rename",
      label: "Rename",
      icon: "pencil",
      content: (
        <form action={renameWorkspaceAction} className="grid grid-cols-1 gap-3">
          {code}
          <label className="block">
            <span className={label}>Name</span>
            <input name="name" defaultValue={w.name} required maxLength={NAME_MAX} className={input} />
          </label>
          {!w.current && (
            <label className="block">
              <span className={label}>Password of {w.name}</span>
              <input type="password" name="password" required autoComplete="off" className={input} />
            </label>
          )}
          <div>
            <button className={btnSecondary}>Save name</button>
          </div>
        </form>
      ),
    },
    {
      key: "password",
      label: "Change password",
      icon: "lock",
      content: (
        <form action={changeWorkspacePasswordAction} className="grid grid-cols-1 gap-3">
          {code}
          <label className="block">
            <span className={label}>Current password</span>
            <input type="password" name="current" required autoComplete="off" className={input} />
          </label>
          <label className="block">
            <span className={label}>New password</span>
            <input type="password" name="password" required minLength={MIN_PASSWORD} autoComplete="new-password" className={input} />
          </label>
          <label className="block">
            <span className={label}>New password again</span>
            <input type="password" name="confirm" required minLength={MIN_PASSWORD} autoComplete="new-password" className={input} />
          </label>
          <p className="text-sm text-muted">Other devices signed in to {w.name} are signed out. Masters&apos; links are not affected.</p>
          <div>
            <button className={btnSecondary}>Change password</button>
          </div>
        </form>
      ),
    },
  ];
  if (w.code !== "") {
    tabs.push({
      key: "delete",
      label: "Delete",
      icon: "trash",
      danger: true,
      content: (
        <form action={deleteWorkspaceAction} className="space-y-3">
          {code}
          <p className="text-base">
            Delete <strong>{w.name}</strong>? Its customers, items, masters and their links stop working at once.
          </p>
          <label className="block sm:max-w-xs">
            <span className={label}>Password of {w.name}</span>
            <input type="password" name="password" required autoComplete="off" className={input} />
          </label>
          <button className={btnDanger}>Yes, delete this workspace</button>
        </form>
      ),
    });
  }
  return <FoldTabs tabs={tabs} startOpen={open} />;
}

/** What a workspace holds, read from its own database: a few numbers for its card. */
function countsOf(code: string) {
  const n = (table: typeof orders | typeof templates | typeof masters) => db.select({ n: count() }).from(table).get()?.n ?? 0;
  return inWorkspace(code, () => ({ customers: n(orders), items: n(templates), masters: n(masters) }));
}

/** One number of a workspace's card. */
function Count({ n, word, icon }: { n: number; word: string; icon: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-rule bg-paper-2 px-3 py-2.5">
      <Icon name={icon} className="h-5 w-5 shrink-0 max-sm:hidden" />
      <div className="min-w-0">
        <p className="text-xl font-semibold leading-none">{n}</p>
        <p className="truncate text-sm text-muted">{word}</p>
      </div>
    </div>
  );
}

// each workspace keeps its own tile colour, by its place in the list
const TILES = ["bg-accent", "bg-ok", "bg-cool", "bg-thread"];

/** Workspaces: separate offices in the same app, each with its own customers, items, masters, links and password. */
export default async function Workspaces({ searchParams }: { searchParams: Promise<{ note?: string; name?: string; at?: string; tab?: string }> }) {
  const { note, name, at, tab } = await searchParams;
  const all = listWorkspaces();
  const on = workspacesOn();
  const said = note ? NOTES[note] : undefined;
  const failedCreate = !!said && said.tone === "error" && !at;

  return (
    <div className="space-y-5">
      <PageHeader icon="categories" title="Workspaces" sub="Separate offices in one app. Each has its own customers, items and masters." />
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
      {!on && <Notice tone="warning">New workspaces cannot be made on this server yet. Ask your developer to start it with the new start command.</Notice>}

      <ul className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {all.map((w, i) => {
          const c = countsOf(w.code);
          return (
            <li key={w.code || "main"} className={`panel overflow-hidden !p-0 ${w.current ? "border-accent ring-1 ring-accent/40" : ""}`}>
              <div className={`flex flex-wrap items-center gap-3 border-b border-rule/70 px-4 py-3 sm:px-5 ${w.current ? "bg-accent-soft/60" : "bg-paper-3/40"}`}>
                <span aria-hidden className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-xl font-semibold uppercase text-white ${TILES[i % TILES.length]}`}>
                  {w.name.slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="max-w-none break-words text-xl font-semibold leading-tight">{w.name}</h2>
                  <p className="text-sm text-muted">{w.createdAt ? `Made ${fmtDate(new Date(w.createdAt))}` : "The first workspace"}</p>
                </div>
                {w.current ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-white">
                    <Icon name="check" className="h-4 w-4 text-current" /> You are here
                  </span>
                ) : (
                  <form action={switchWorkspaceAction}>
                    <input type="hidden" name="code" value={w.code} />
                    <button className={btnPrimary}>Open</button>
                  </form>
                )}
              </div>

              <div className="space-y-4 p-4 sm:p-5">
                <div className="grid grid-cols-3 gap-2">
                  <Count n={c.customers} word={c.customers === 1 ? "customer" : "customers"} icon="customers" />
                  <Count n={c.items} word={c.items === 1 ? "item" : "items"} icon="categories" />
                  <Count n={c.masters} word={c.masters === 1 ? "master" : "masters"} icon="masters" />
                </div>
                <Tools w={w} open={at === (w.code || "main") ? tab : undefined} />
              </div>
            </li>
          );
        })}

        {on && (
          <li className="panel border-dashed !p-0">
            <details className="group/new" open={failedCreate || all.length === 1}>
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-dashed border-accent/60 bg-accent-soft/60 text-accent-deep">
                  <Icon name="plus" className="h-6 w-6 text-current" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xl font-semibold leading-tight">New workspace</span>
                  <span className="block text-sm text-muted">It starts empty. Nothing is copied from this one.</span>
                </span>
                <Icon name="chevron" className="h-5 w-5 shrink-0 text-muted transition-transform group-open/new:rotate-180" />
              </summary>
              <form action={createWorkspaceAction} className="grid grid-cols-1 gap-3 border-t border-rule/70 p-4 sm:p-5">
                <label className="block">
                  <span className={label}>Name</span>
                  <input name="name" required maxLength={NAME_MAX} defaultValue={failedCreate ? name : ""} placeholder="e.g. Ladies" className={input} />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={label}>Its sign-in password</span>
                    <input type="password" name="password" required minLength={MIN_PASSWORD} autoComplete="new-password" className={input} />
                  </label>
                  <label className="block">
                    <span className={label}>The password again</span>
                    <input type="password" name="confirm" required minLength={MIN_PASSWORD} autoComplete="new-password" className={input} />
                  </label>
                </div>
                <p className="text-sm text-muted">The password is only asked on the sign-in page. Opening it from here needs none.</p>
                <div>
                  <button className={btnPrimary}>
                    <Icon name="plus" className="h-4 w-4 text-current" /> Create workspace
                  </button>
                </div>
              </form>
            </details>
          </li>
        )}
      </ul>
    </div>
  );
}
