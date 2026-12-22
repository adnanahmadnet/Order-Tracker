import { isStudioKey, keyOf } from "./studio";

/**
 * Shared by the studio's receiving addresses. The studio app may send from its own computer or from the page on the
 * iPad (another address than ours), so any address may call; the secret key is what lets a request in.
 */
export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, x-studio-key",
  "access-control-max-age": "86400",
};

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

/** The browser's question before a send from a page. */
export const preflight = () => new Response(null, { status: 204, headers: CORS });

/** Null when the key is right; else the answer to send back. */
export function refuse(req: Request): Response | null {
  return isStudioKey(keyOf(req)) ? null : json({ ok: false, error: "Wrong or missing key. Send it as 'Authorization: Bearer <key>'." }, 401);
}
