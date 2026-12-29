import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { checkPassword } from "./admin-session";
import { getSetting, setSetting } from "./settings";
import { currentWorkspace, workspaceStore } from "./workspace-context";

// The admin password. It starts as ADMIN_PASSWORD from the server's env. A password chosen on "Change password"
// (which asks for the current one) is kept hashed in app_settings and replaces it, until ADMIN_PASSWORD is changed
// on the server: that is the way back in when the password is forgotten.

export const MIN_PASSWORD = 8;

// One password for every workspace (29 Dec 2026, user request): the first (main) workspace's. A workspace has no
// password of its own; its sign-in is checked against the main one and its cookie is signed with a key made from the
// main one's, so changing the password signs out every workspace.
const inMain = <T,>(fn: () => T): T => workspaceStore.run({ code: "" }, fn);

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
  if (currentWorkspace() !== "") return inMain(() => passwordOk(typed));
  const chosen = saved();
  if (chosen && chosen.env === envMark()) return matches(typed, chosen.hash);
  return checkPassword(typed, process.env.ADMIN_PASSWORD);
}

/** The key that signs the admin cookie. Undefined (nobody is signed in) without a long enough SESSION_SECRET. */
export function sessionKey(): string | undefined {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) return undefined;
  const ws = currentWorkspace();
  // its own key per workspace (so a sign-in cookie of one never counts in another), made from the main key, so a
  // new password signs out all of them
  if (ws !== "") {
    const main = inMain(() => sessionKey());
    return main ? `${main}.ws.${ws}` : undefined;
  }
  const chosen = saved();
  return chosen ? `${secret}.${chosen.stamp}` : secret;
}

// the same hashing, for the studio's own password (src/lib/studio-access.ts)
export { hash as hashPassword, matches as passwordMatches };

export type ChangeResult = "changed" | "short" | "wrong";

/** Changes THE password (the main workspace's), also when asked from another workspace; every sign-in is signed out. */
export function changePassword(current: string, next: string): ChangeResult {
  if (currentWorkspace() !== "") return inMain(() => changePassword(current, next));
  if (!passwordOk(current)) return "wrong";
  if (next.trim().length < MIN_PASSWORD) return "short";
  const chosen: Chosen = { hash: hash(next), env: envMark(), stamp: randomBytes(12).toString("hex") };
  setSetting(PASSWORD_KEY, JSON.stringify(chosen));
  return "changed";
}
