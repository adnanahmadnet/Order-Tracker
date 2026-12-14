import { isReviewToken, reviewPhotoAllowed } from "@/lib/review";
import { getPhoto } from "@/lib/stages";
import { get } from "@/lib/storage";

// The review page's pictures: only with that page's secret address, and only the reference pictures of the customer
// whose contract it is showing right now. Everything else is "not found".
export async function GET(req: Request, ctx: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await ctx.params;
  if (!isReviewToken(token)) return new Response("Not found", { status: 404 });
  const photo = getPhoto(Number(id));
  if (!photo || !reviewPhotoAllowed(photo)) return new Response("Not found", { status: 404 });
  const thumb = new URL(req.url).searchParams.get("thumb") === "1";
  const data = await get(thumb ? photo.thumbKey : photo.fileKey);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "content-type": "image/webp", "cache-control": "private, max-age=600" } });
}
