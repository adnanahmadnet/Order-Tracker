import { Icon } from "./Icon";
import { Notice, btnSecondary } from "./ui";

type Act = (f: FormData) => Promise<void>;
export type OtherSpace = { code: string; name: string };

/** Pick another workspace and copy one item (`item`) or a whole group with its items (`group`) into it. */
export function WorkspaceCopy({ item, group, others, action, label }: { item?: number; group?: number; others: OtherSpace[]; action: Act; label: string }) {
  if (others.length === 0) return null;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      {item ? <input type="hidden" name="item" value={item} /> : <input type="hidden" name="group" value={group} />}
      {others.length === 1 ? (
        <input type="hidden" name="to" value={others[0].code} />
      ) : (
        <select name="to" required defaultValue="" aria-label="Workspace" className="select min-h-10 w-auto min-w-40 text-base">
          <option value="" disabled>
            To which workspace?
          </option>
          {others.map((w) => (
            <option key={w.code} value={w.code}>
              {w.name}
            </option>
          ))}
        </select>
      )}
      <button className={btnSecondary}>
        <Icon name="copy" className="h-4 w-4" /> {others.length === 1 ? `${label} to ${others[0].name}` : label}
      </button>
    </form>
  );
}

/** What a copy to another workspace did, from the page address (`ws`, `wsc`, `wss`, `wsn`). */
export function WorkspaceCopyNotice({ ws, copied, skipped, name }: { ws?: string; copied?: string; skipped?: string; name?: string }) {
  if (!ws) return null;
  if (ws !== "ok") return <Notice tone="error">{ws === "same" ? "Not copied: that is this workspace." : ws === "unknown" ? "Not copied: that workspace is no longer there." : "Not copied: the item was not found."}</Notice>;
  const c = Number(copied) || 0;
  const s = Number(skipped) || 0;
  const to = (name || "the other workspace").slice(0, 60);
  const items = (n: number) => `${n} item${n === 1 ? "" : "s"}`;
  if (c === 0) return <Notice tone="warning">Nothing copied: {to} already has {s === 1 ? "an item with this name" : `these ${items(s)}`}.</Notice>;
  return (
    <Notice tone="success">
      {items(c)} copied to {to}.{s > 0 ? ` ${items(s)} already there, left as ${s === 1 ? "it is" : "they are"}.` : ""}
    </Notice>
  );
}
