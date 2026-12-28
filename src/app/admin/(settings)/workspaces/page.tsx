import { FoldTabs } from "@/components/FoldTabs";
import { Icon } from "@/components/Icon";
import { Notice, PageHeader, btnDanger, btnPrimary, btnSecondary, fmtDate, input } from "@/components/ui";
import { MIN_PASSWORD } from "@/lib/admin-password";
import { NAME_MAX, listWorkspaces, workspacesOn, type Workspace } from "@/lib/workspaces";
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
        <form action={renameWorkspaceAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          <div className="sm:col-span-2">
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
        <form action={changeWorkspacePasswordAction} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
          <p className="text-sm text-muted sm:col-span-3">Other devices signed in to {w.name} are signed out. Masters&apos; links are not affected.</p>
          <div className="sm:col-span-3">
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

/** Workspaces: separate offices in the same app, each with its own customers, items, masters, links and password. */
export default async function Workspaces({ searchParams }: { searchParams: Promise<{ note?: string; name?: string; at?: string; tab?: string }> }) {
  const { note, name, at, tab } = await searchParams;
  const all = listWorkspaces();
  const on = workspacesOn();
  const said = note ? NOTES[note] : undefined;
  const failedCreate = !!said && said.tone === "error" && !at;

  return (
    <div className="space-y-5">
      <PageHeader icon="categories" title="Workspaces" sub="Each workspace has its own customers, items, masters and password." />
      {said && <Notice tone={said.tone}>{said.text}</Notice>}
      {!on && <Notice tone="warning">New workspaces cannot be made on this server yet. Ask your developer to start it with the new start command.</Notice>}

      <section className="space-y-3">
        {all.map((w) => (
          <article key={w.code || "main"} className={`panel space-y-3 ${w.current ? "border-accent" : ""}`}>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-lg font-semibold text-white">{w.name.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-semibold">{w.name}</h2>
                <p className="text-sm text-muted">{w.createdAt ? `Made ${fmtDate(new Date(w.createdAt))}` : "The first workspace"}</p>
              </div>
              {w.current ? (
                <span className="shrink-0 rounded-lg bg-accent-soft px-2 py-0.5 text-sm font-medium text-accent-deep">You are here</span>
              ) : (
                <form action={switchWorkspaceAction}>
                  <input type="hidden" name="code" value={w.code} />
                  <button className={btnSecondary}>Open</button>
                </form>
              )}
            </div>
            <Tools w={w} open={at === (w.code || "main") ? tab : undefined} />
          </article>
        ))}
        <p className="text-sm text-muted">Opening another workspace asks for its own password the first time.</p>
      </section>

      {on && (
        <section className="panel space-y-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Icon name="plus" className="h-5 w-5" /> New workspace
            </h2>
            <p className="text-sm text-muted">It starts empty. Nothing is copied from this one.</p>
          </div>
          <form action={createWorkspaceAction} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <label className="block">
              <span className={label}>Name</span>
              <input name="name" required maxLength={NAME_MAX} defaultValue={failedCreate ? name : ""} placeholder="e.g. Ladies" className={input} />
            </label>
            <label className="block">
              <span className={label}>Its admin password</span>
              <input type="password" name="password" required minLength={MIN_PASSWORD} autoComplete="new-password" className={input} />
            </label>
            <label className="block">
              <span className={label}>The password again</span>
              <input type="password" name="confirm" required minLength={MIN_PASSWORD} autoComplete="new-password" className={input} />
            </label>
            <div className="md:col-span-3">
              <button className={btnPrimary}>Create workspace</button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
