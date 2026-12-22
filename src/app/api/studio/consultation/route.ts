import { APP_URL } from "@/lib/config";
import { syncDeskCustomerSoon } from "@/lib/pos-sync";
import { addStudioPhotos, cleanStudio, deskFromStudio, saveConsultation } from "@/lib/studio";
import { json, preflight, refuse } from "@/lib/studio-http";

/**
 * The studio app sends a customer's consultation here (see docs/11-studio-link.md).
 * JSON, or a form (multipart) with the same names plus the pictures as "photos". Sending the same "id" again changes
 * the same consultation. Answers with the address to open on the iPad.
 */
export const OPTIONS = preflight;

export async function POST(req: Request) {
  const no = refuse(req);
  if (no) return no;

  let raw: Record<string, unknown> = {};
  let files: File[] = [];
  try {
    if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const form = await req.formData();
      files = [...form.getAll("photos"), ...form.getAll("photo")].filter((x): x is File => x instanceof File);
      const data = form.get("data"); // everything as one JSON text, or each value under its own name
      raw = typeof data === "string" && data.trim() ? JSON.parse(data) : {};
      for (const [k, v] of form.entries()) {
        if (typeof v !== "string" || k === "data") continue;
        const many = form.getAll(k).filter((x): x is string => typeof x === "string");
        raw[k] = many.length > 1 ? many : v;
      }
    } else {
      raw = await req.json();
    }
  } catch {
    return json({ ok: false, error: "The body could not be read. Send JSON, or a form (multipart)." }, 400);
  }

  const res = cleanStudio(raw);
  if ("error" in res) return json({ ok: false, error: res.error }, 422);
  const desk = deskFromStudio(res.value);
  const saved = saveConsultation(desk.id, res.value);
  const photos = files.length ? await addStudioPhotos(saved.id, files) : { saved: 0, skipped: 0 };
  if (desk.created) syncDeskCustomerSoon(desk.id); // a new person goes to the POS like any sign-in

  return json({
    ok: true,
    consultation_id: saved.id,
    customer_id: desk.id,
    new_customer: desk.created,
    new_consultation: saved.created,
    photos_saved: photos.saved,
    photos_skipped: photos.skipped,
    open_url: `${APP_URL}/admin/front-desk?start=${desk.id}#desk-${desk.id}`,
  });
}
