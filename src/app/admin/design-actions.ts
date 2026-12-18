"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { addDesignPictures, addSection, checkName, createDesign, deleteSection, getDesign, listSections, removeDesignPicture, renameSection, updateDesign, type SectionOption } from "@/lib/designs";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const files = (f: FormData, k: string) => f.getAll(k).filter((x): x is File => x instanceof File && x.size > 0);

/** Saves the pictures and returns how many could NOT be saved (not a picture, or broken). */
async function addPictures(id: number, list: File[]): Promise<number> {
  return list.length - (await addDesignPictures(id, list));
}
const skippedPart = (n: number) => (n > 0 ? `&skipped=${n}` : "");

/** What is wrong with this design number (empty, or already in the list), or "" when it is fine. Asked by the form before it is sent. */
export async function checkDesignNumberAction(name: string, ownId?: number): Promise<string> {
  await requireAdmin();
  try {
    checkName(String(name), ownId === undefined ? undefined : Number(ownId));
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}

/** Adds a design to the library with its pictures. */
export async function createDesignAction(f: FormData) {
  await requireAdmin();
  let id: number;
  try {
    id = createDesign({ name: str(f, "name"), notes: str(f, "notes"), section: str(f, "section"), price: str(f, "price") });
  } catch (e) {
    redirect(`/admin/designs?e=${encodeURIComponent((e as Error).message)}`);
  }
  const skipped = await addPictures(id, files(f, "pics"));
  redirect(`/admin/designs?added=${id}&show=${encodeURIComponent(getDesign(id)?.section ?? "men")}${skippedPart(skipped)}`);
}

export type SectionsResult = { sections: SectionOption[]; key: string } | { error: string };

// The Section dropdown calls these directly (no redirect), so the form around it keeps what was typed.
async function changeSections(change: () => string): Promise<SectionsResult> {
  await requireAdmin();
  try {
    const key = change();
    revalidatePath("/admin/designs", "layout");
    return { sections: listSections(), key };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function addSectionAction(name: string): Promise<SectionsResult> {
  return changeSections(() => addSection(String(name)).key);
}

export async function renameSectionAction(key: string, name: string): Promise<SectionsResult> {
  return changeSections(() => renameSection(String(key), String(name)).key);
}

/** The deleted section's designs move to Mens, which is the key returned. */
export async function deleteSectionAction(key: string): Promise<SectionsResult> {
  return changeSections(() => {
    deleteSection(String(key));
    return "men";
  });
}

/** Saves the number, section, price and notes of a design and adds the pictures chosen. */
export async function saveDesignAction(f: FormData) {
  await requireAdmin();
  const id = Number(f.get("id"));
  try {
    updateDesign(id, { name: str(f, "name"), notes: str(f, "notes"), section: str(f, "section"), price: str(f, "price") });
  } catch (e) {
    redirect(`/admin/designs/${id}?e=${encodeURIComponent((e as Error).message)}`);
  }
  const skipped = await addPictures(id, files(f, "pics"));
  revalidatePath("/admin/designs");
  redirect(`/admin/designs/${id}?saved=1${skippedPart(skipped)}`);
}

export async function removeDesignPictureAction(f: FormData) {
  await requireAdmin();
  const id = Number(f.get("id"));
  await removeDesignPicture(id, Number(f.get("photoId")));
  revalidatePath(`/admin/designs/${id}`);
  redirect(`/admin/designs/${id}`);
}

/** Hides a design from the picker on the customer form (or shows it again). Designs are never deleted. */
export async function setDesignActiveAction(f: FormData) {
  await requireAdmin();
  const id = Number(f.get("id"));
  const d = getDesign(id);
  if (d) updateDesign(id, { name: d.name, notes: d.notes, active: f.get("active") === "1" });
  redirect(`/admin/designs/${id}`);
}
