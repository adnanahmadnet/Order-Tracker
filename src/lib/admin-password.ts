import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { checkPassword } from "./admin-session";
import { getSetting, setSetting } from "./settings";
import { currentWorkspace } from "./workspace-context";

// The admin password. It starts as ADMIN_PASSWORD from the server's env. A password chosen on "Change password"
// (which asks for the current one) is kept hashed in app_settings and replaces it, until ADMIN_PASSWORD is changed
// on the server: that is the way back in when the password is forgotten.

export const MIN_PASSWORD = 8;

const PASSWORD_KEY = "admin_password";

/** `env` marks which ADMIN_PASSWORD it replaced; `stamp` is new each time, to sign out earlier sign-ins. */
type Chosen = { hash: string; env: string; stamp: string };

function hash(text: string): string {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(text, salt, 32).toString("hex")}`;
}

function matches(text: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  return timingSafeEqual(expected, scryptSync(text, Buffer.from(saltHex, "hex"), expected.length));
}

const envMark = () =>
  createHmac("sha256", process.env.SESSION_SECRET ?? "").update(process.env.ADMIN_PASSWORD ?? "").digest("hex");

function saved(): Chosen | null {
  const raw = getSetting(PASSWORD_KEY);
  return raw ? (JSON.parse(raw) as Chosen) : null;
}

export function passwordOk(typed: string): boolean {
  const chosen = saved();
  // A workspace other than the main one only has the password it was made with (or changed to): the server's
  // ADMIN_PASSWORD never opens it.
  if (currentWorkspace() !== "") return !!chosen && matches(typed, chosen.hash);
  if (chosen && chosen.env === envMark()) return matches(typed, chosen.hash);
  return checkPassword(typed, process.env.ADMIN_PASSWORD);
}

/** The key that signs the admin cookie. Undefined (nobody is signed in) without a long enough SESSION_SECRET. */
export function sessionKey(): string | undefined {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) return undefined;
  const chosen = saved();
  const ws = currentWorkspace();
  // its own key per workspace, so a sign-in cookie of one never counts in another
  if (ws !== "") return chosen ? `${secret}.ws.${ws}.${chosen.stamp}` : undefined;
  return chosen ? `${secret}.${chosen.stamp}` : secret;
}

// the same hashing, for the studio's own password (src/lib/studio-access.ts)
export { hash as hashPassword, matches as passwordMatches };

/** The first password of a workspace that was just made (run inside that workspace). */
export function setInitialPassword(next: string): void {
  const chosen: Chosen = { hash: hash(next), env: envMark(), stamp: randomBytes(12).toString("hex") };
  setSetting(PASSWORD_KEY, JSON.stringify(chosen));
}

export type ChangeResult = "changed" | "short" | "wrong";

export function changePassword(current: string, next: string): ChangeResult {
  if (!passwordOk(current)) return "wrong";
  if (next.trim().length < MIN_PASSWORD) return "short";
  const chosen: Chosen = { hash: hash(next), env: envMark(), stamp: randomBytes(12).toString("hex") };
  setSetting(PASSWORD_KEY, JSON.stringify(chosen));
  return "changed";
}
