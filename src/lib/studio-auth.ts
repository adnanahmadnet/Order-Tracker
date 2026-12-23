import { cookies } from "next/headers";
import { verifySession } from "./admin-session";
import { STUDIO_COOKIE, studioSessionKey } from "./studio-access";

/** True when this browser is signed in with the limited studio password (not the office's). */
export async function isStudio(): Promise<boolean> {
  const token = (await cookies()).get(STUDIO_COOKIE)?.value;
  return verifySession(token, studioSessionKey());
}
