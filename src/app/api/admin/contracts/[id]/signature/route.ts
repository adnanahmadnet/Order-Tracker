import { isAdmin } from "@/lib/admin-auth";
import { getContract } from "@/lib/review";
import { get } from "@/lib/storage";

// The signature picture of a signed contract. Office only.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Admin login needed." }, { status: 401 });
  const c = getContract(Number((await ctx.params).id));
  const data = c ? await get(c.signatureKey) : null;
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "content-type": "image/png", "cache-control": "private, max-age=3600", vary: "cookie" } });
}
