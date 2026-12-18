import { isAdmin } from "@/lib/admin-auth";
import { shipmentFile } from "@/lib/shipment-files";
import { get } from "@/lib/storage";

// A file the office added to a shipment (picture or PDF). Admin only. ?thumb=1 = the small picture, ?download=1 = save it.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Admin login needed." }, { status: 401 });
  const row = shipmentFile(Number((await ctx.params).id));
  const query = new URL(req.url).searchParams;
  const thumb = query.get("thumb") === "1" && row?.thumbKey;
  const data = row ? await get(thumb || row.fileKey) : null;
  if (!row || !data) return new Response("Not found", { status: 404 });
  const ext = row.kind === "pdf" ? "pdf" : "webp";
  const name = `${row.name.replace(/[^\w .-]/g, "_") || "file"}.${ext}`;
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": row.kind === "pdf" ? "application/pdf" : "image/webp",
      "content-disposition": `${query.get("download") === "1" ? "attachment" : "inline"}; filename="${name}"`,
      "cache-control": "private, no-store",
    },
  });
}
