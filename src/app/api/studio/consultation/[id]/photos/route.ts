import { addStudioPhotos, findConsultation } from "@/lib/studio";
import { json, preflight, refuse } from "@/lib/studio-http";

/**
 * Reference photos of a consultation that was already sent: a form (multipart) with the pictures as "photos".
 * [id] is the studio's own id of the consultation, or the number we answered with.
 */
export const OPTIONS = preflight;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const no = refuse(req);
  if (no) return no;
  const row = findConsultation(decodeURIComponent((await ctx.params).id));
  if (!row) return json({ ok: false, error: "No consultation with that id. Send the consultation first." }, 404);
  let files: File[] = [];
  try {
    const form = await req.formData();
    files = [...form.getAll("photos"), ...form.getAll("photo")].filter((x): x is File => x instanceof File);
  } catch {
    return json({ ok: false, error: "Send the pictures as a form (multipart), each under the name photos." }, 400);
  }
  if (files.length === 0) return json({ ok: false, error: "No picture was sent." }, 422);
  const res = await addStudioPhotos(row.id, files);
  return json({ ok: true, consultation_id: row.id, photos_saved: res.saved, photos_skipped: res.skipped });
}
