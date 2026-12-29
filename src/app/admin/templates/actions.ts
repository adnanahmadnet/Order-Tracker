"use server";

import { requireAdmin } from "@/lib/admin-auth";
import { keepActiveItems, syncActiveItems } from "@/lib/item-sync";
import { existingChoice } from "@/lib/item-rules";
import { catalogItem } from "@/lib/boutique-catalog";
import { duplicateFieldNames } from "@/lib/items";
import { copyItemsToWorkspace } from "@/lib/item-share";
import { listWorkspaces } from "@/lib/workspaces";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createMainCategory,
  copyGroup,
  copyItem,
  createSubCategory,
  deleteCategory,
  fieldsFromBuilder,
  getTemplate,
  reorderCategories,
  setItemKind,
  saveTemplate,
  stagesFromBuilder,
  templateIdOf,
  updateCategory,
} from "@/lib/templates";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const colourOf = (f: FormData) => (/^#[0-9a-fA-F]{6}$/.test(str(f, "colour")) ? str(f, "colour") : "#64748b");

export async function createMainAction(f: FormData) {
  await requireAdmin();
  revalidatePath("/admin", "layout");
  const name = str(f, "name");
  if (name) createMainCategory(name, colourOf(f));
  redirect("/admin/templates");
}

export async function createSubAction(f: FormData) {
  await requireAdmin();
  revalidatePath("/admin", "layout");
  // a suggestion was pressed: the item is named after it and remembers what kind of product it is
  const suggested = catalogItem(str(f, "suggest"));
  const name = suggested?.label ?? str(f, "name");
  const parentId = Number(f.get("parentId"));
  if (name && parentId) {
    const templateId = templateIdOf(createSubCategory(parentId, name, colourOf(f), suggested?.key ?? null));
    if (templateId) redirect(`/admin/templates/${templateId}`);
  }
  redirect("/admin/templates");
}

export async function reorderCategoriesAction(parentId: number | null, ids: number[]) {
  await requireAdmin();
  reorderCategories(parentId, ids.map(Number).filter(Number.isInteger));
  revalidatePath("/admin", "layout");
}

export async function updateCategoryAction(f: FormData) {
  await requireAdmin();
  revalidatePath("/admin", "layout");
  const name = str(f, "name");
  if (name) updateCategory(Number(f.get("id")), name, colourOf(f), Number(f.get("parentId")) || undefined);
  if (f.has("kind")) setItemKind(Number(f.get("id")), str(f, "kind"));
  // customers in progress get the new name too, unless the office said to keep them as they are
  const kept = name && existingChoice(f) === "keep" ? keepActiveItems() : 0;
  if (name && !kept) syncActiveItems();
  const back = str(f, "back");
  redirect((back.startsWith("/admin/") ? back : "/admin/templates") + (kept > 0 ? `?kept=${kept}` : ""));
}

export async function deleteCategoryAction(f: FormData) {
  await requireAdmin();
  revalidatePath("/admin", "layout");
  deleteCategory(Number(f.get("id")));
  redirect("/admin/templates");
}

/** Save the category from the drag-and-drop builder (fields and steps arrive as JSON). */
export async function saveCategoryAction(f: FormData) {
  await requireAdmin();
  revalidatePath("/admin", "layout");
  const id = Number(f.get("id"));
  const fields = fieldsFromBuilder(String(f.get("fields") ?? "[]"));
  if (duplicateFieldNames(fields).length > 0) redirect(`/admin/templates/${id}?e=duplicate`);
  const workflowId = Number(f.get("workflowId")) || null; // empty = the item's own custom steps
  let print: unknown;
  try {
    print = f.has("printLayout") ? JSON.parse(String(f.get("printLayout"))) : undefined;
  } catch {
    print = undefined;
  }
  // Save item also saves the name, colour and group typed in the small form above it
  const itemName = str(f, "itemName");
  const sub = itemName ? getTemplate(id)?.sub : null;
  if (sub) updateCategory(sub.id, itemName, colourOf(f), Number(f.get("parentId")) || undefined);
  if (sub && f.has("kind")) setItemKind(sub.id, str(f, "kind"));
  saveTemplate(id, fields, stagesFromBuilder(String(f.get("stages") ?? "[]")), workflowId, print);
  // customers already in progress get the change too, unless the office said (here or on Settings) to keep them as they are
  if (existingChoice(f) === "keep") {
    const kept = keepActiveItems({ templateId: id });
    redirect(`/admin/templates/${id}?saved=1${kept > 0 ? `&kept=${kept}` : ""}`);
  }
  const updated = syncActiveItems({ templateId: id });
  redirect(`/admin/templates/${id}?saved=1${updated > 0 ? `&synced=${updated}` : ""}`);
}

/** Make a copy of an item (its form and steps) in the same group, then open the copy. */
export async function copyItemAction(f: FormData) {
  await requireAdmin();
  revalidatePath("/admin", "layout");
  const newId = copyItem(Number(f.get("id")));
  const templateId = newId ? templateIdOf(newId) : null;
  redirect(templateId ? `/admin/templates/${templateId}?copied=1` : "/admin/templates");
}

/** Make a copy of a whole group with all its items. */
export async function copyGroupAction(f: FormData) {
  await requireAdmin();
  revalidatePath("/admin", "layout");
  copyGroup(Number(f.get("id")));
  redirect("/admin/templates");
}

/** The workspace named in a form: "main" is the first one (its code is empty). */
const codeOf = (v: FormDataEntryValue | null) => (String(v ?? "") === "main" ? "" : String(v ?? ""));

/**
 * "Copy to workspace" on the Items page (a whole group) and on an item's page (that item): a copy of the forms and
 * steps goes into the chosen workspace; nothing changes here. No password of that workspace is asked (as for moving a
 * Front desk person, the user's choice, 29 Dec 2026).
 */
export async function copyToWorkspaceAction(f: FormData) {
  await requireAdmin();
  const itemId = Number(f.get("item")) || undefined;
  const groupId = Number(f.get("group")) || undefined;
  const to = codeOf(f.get("to"));
  const back = itemId ? `/admin/templates/${templateIdOf(itemId) ?? ""}` : "/admin/templates";
  const res = copyItemsToWorkspace(itemId ? { itemId } : { groupId }, to);
  if (!res.ok) redirect(`${back}?ws=${res.error}`);
  const name = listWorkspaces().find((w) => w.code === to)?.name ?? "";
  redirect(`${back}?ws=ok&wsc=${res.copied}&wss=${res.skipped}&wsn=${encodeURIComponent(name)}`);
}
