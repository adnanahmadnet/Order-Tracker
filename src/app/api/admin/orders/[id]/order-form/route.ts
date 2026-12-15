import { isAdmin } from "@/lib/admin-auth";
import { orderFormFor, orderFormResponse } from "@/lib/contract-pdf";

// A customer's Order Form as a PDF (the signed copy when nothing changed since). Office only. `?view=1` shows it instead of downloading it (Print button).
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Admin login needed." }, { status: 401 });
  const form = orderFormFor(Number((await ctx.params).id));
  if (!form) return new Response("Not found", { status: 404 });
  return orderFormResponse(form, new URL(req.url).searchParams.get("view") === "1");
}
