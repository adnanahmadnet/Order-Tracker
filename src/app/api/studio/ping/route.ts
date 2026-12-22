import { json, preflight, refuse } from "@/lib/studio-http";

// The studio's developer checks the address and the key with this: it saves nothing.
export const OPTIONS = preflight;

export async function GET(req: Request) {
  return refuse(req) ?? json({ ok: true, message: "The key is right." });
}
