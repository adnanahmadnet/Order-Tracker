import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, templates } from "@/db/schema";
import { currentWorkspace } from "./workspace-context";
import { inWorkspace, workspaceExists } from "./workspaces";

// Copying items (their form, steps, printed slips and kind) into another workspace (29 Dec 2026): one item, or a whole
// group with all its items. It is a copy: the items here stay, and the two never follow each other afterwards.
// Over there an item goes into the group with the same name (made when it is not there yet). An item whose name that
// group already has is left alone, so copying twice never makes the same item twice and never overwrites a form.
// Saved steps (a workflow) are a list of this workspace only: the copy keeps the same steps as its own custom steps.

export type ShareError = "same" | "unknown" | "not-found";
export type ShareResult = { ok: true; copied: number; skipped: number } | { ok: false; error: ShareError };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Copies one item (`itemId`, a sub-category) or a whole group (`groupId`) from this request's workspace to `to`. */
export function copyItemsToWorkspace(what: { itemId?: number; groupId?: number }, to: string): ShareResult {
  if (!workspaceExists(to)) return { ok: false, error: "unknown" };
  if (to === currentWorkspace()) return { ok: false, error: "same" };

  const all = db.select().from(categories).all();
  const item = what.itemId ? all.find((c) => c.id === what.itemId && c.parentId !== null) : undefined;
  const group = all.find((c) => c.parentId === null && c.id === (item ? item.parentId : what.groupId));
  if (!group || (what.itemId && !item)) return { ok: false, error: "not-found" };
  const subs = item ? [item] : all.filter((c) => c.parentId === group.id).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  const forms = subs.map((s) => ({ sub: s, tpl: db.select().from(templates).where(eq(templates.categoryId, s.id)).get() }));

  return inWorkspace(to, () =>
    db.transaction((tx) => {
      const there = tx.select().from(categories).all();
      const end = (parentId: number | null) => Math.max(0, ...there.filter((c) => c.parentId === parentId).map((c) => c.position)) + 1;
      let home = there.find((c) => c.parentId === null && same(c.name, group.name))?.id;
      if (!home) home = tx.insert(categories).values({ name: group.name, colour: group.colour, parentId: null, position: end(null) }).returning({ id: categories.id }).get().id;
      const taken = there.filter((c) => c.parentId === home).map((c) => c.name);
      let position = end(home);
      let copied = 0;
      for (const { sub, tpl } of forms) {
        if (taken.some((n) => same(n, sub.name))) continue;
        const id = tx.insert(categories).values({ name: sub.name, colour: sub.colour, parentId: home, position: position++ }).returning({ id: categories.id }).get().id;
        tx.insert(templates)
          .values({ categoryId: id, fields: tpl?.fields ?? [], stages: tpl?.stages ?? [], workflowId: null, printLayout: tpl?.printLayout ?? null, kind: tpl?.kind ?? null })
          .run();
        taken.push(sub.name);
        copied++;
      }
      return { ok: true as const, copied, skipped: forms.length - copied };
    }),
  );
}
