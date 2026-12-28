import { randomBytes } from "node:crypto";
import { MIN_PASSWORD, hashPassword, passwordMatches, passwordOk } from "./admin-password";
import { getSetting, setSetting } from "./settings";
import { currentWorkspace } from "./workspace-context";

// The studio sign-in: a second, limited password for the studio iPads. It opens Front desk to look people up and
// nothing else (the proxy and the Front desk page enforce that). It has its own cookie and its own signing key, so a
// studio cookie never counts as an admin one. The office sets it on Settings > Studio link.

export function studioCookie(): string {
  const ws = currentWorkspace();
  return ws ? `studio_session_${ws}` : "studio_session";
}

const KEY = "studio_password";

/** `stamp` is new each time the password is set, which signs out every earlier studio sign-in. */
type Saved = { hash: string; stamp: string };

function saved(): Saved | null {
  const raw = getSetting(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Saved;
  } catch {
    return null;
  }
}

export function studioPasswordSet(): boolean {
  return saved() !== null;
}

export function studioPasswordOk(typed: string): boolean {
  const s = saved();
  return !!s && passwordMatches(typed, s.hash);
}

/** The key that signs the studio cookie. Undefined (nobody can be signed in) with no studio password or no long SESSION_SECRET. */
export function studioSessionKey(): string | undefined {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) return undefined;
  const s = saved();
  if (!s) return undefined;
  const ws = currentWorkspace();
  return ws ? `${secret}.ws.${ws}.studio.${s.stamp}` : `${secret}.studio.${s.stamp}`;
}

export type StudioPasswordResult = "set" | "short" | "same";

/** Sets or changes the studio password. It may not be the admin password: that would open the whole office. */
export function setStudioPassword(next: string): StudioPasswordResult {
  if (next.trim().length < MIN_PASSWORD) return "short";
  if (passwordOk(next)) return "same";
  setSetting(KEY, JSON.stringify({ hash: hashPassword(next), stamp: randomBytes(12).toString("hex") } satisfies Saved));
  return "set";
}

/** Switches the studio sign-in off; every studio iPad is signed out. */
export function removeStudioPassword() {
  setSetting(KEY, "");
}
