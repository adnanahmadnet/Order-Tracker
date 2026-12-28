import { isAdmin } from "@/lib/admin-auth";
import { isStudio } from "@/lib/studio-auth";
import { get } from "@/lib/storage";
import { studioPhoto } from "@/lib/studio";

// A reference photo of a studio consultation. The office, and the studio's limited sign-in.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin()) && !(await isStudio())) return Response.json({ error: "Admin login needed." }, { status: 401 });
  const photo = studioPhoto(Number((await ctx.params).id));
  if (!photo) return new Response("Not found", { status: 404 });
  const thumb = new URL(req.url).searchParams.get("thumb") === "1";
  const data = await get(thumb ? photo.thumbKey : photo.fileKey);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "content-type": "image/webp", "cache-control": "private, max-age=3600", vary: "cookie" } });
}
