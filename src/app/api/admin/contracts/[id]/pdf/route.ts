import { isAdmin } from "@/lib/admin-auth";
import { orderFormResponse } from "@/lib/contract-pdf";
import { getContract } from "@/lib/review";

// One signed Order Form as a PDF, exactly as it was signed. Office only. `?view=1` shows it instead of downloading it (Print button).
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Admin login needed." }, { status: 401 });
  const c = getContract(Number((await ctx.params).id));
  if (!c) return new Response("Not found", { status: 404 });
  return orderFormResponse({ template: c.template, data: c.data, signed: c }, new URL(req.url).searchParams.get("view") === "1");
}
