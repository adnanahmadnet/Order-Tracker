import { randomInt } from "node:crypto";
import fs from "node:fs";
import { closeDb, dbFor } from "@/db";
import { MIN_PASSWORD, changePassword, passwordOk, setInitialPassword, type ChangeResult } from "./admin-password";
import { currentWorkspace, workspaceStore, workspacesOn } from "./workspace-context";
import path from "node:path";
import { CODE_RE, deletedFolder, filesOnDisk, isKnown, markKnown, readRegistry, unmarkKnown, workspaceFolder, writeRegistry } from "./workspace-registry";

// Workspaces: each is a separate office in the same app, with its own customers, items, masters, links, settings
// and admin password. How a request finds its workspace: server/resolve-workspace.cjs. Where the files are:
// workspace-registry.ts.

export { workspacesOn };
export const MAIN_NAME = "Main";
export const NAME_MAX = 40;

export type Workspace = { code: string; name: string; createdAt: number | null; current: boolean };

export function listWorkspaces(): Workspace[] {
  const reg = readRegistry();
  const now = currentWorkspace();
  return [
    { code: "", name: reg.mainName || MAIN_NAME, createdAt: null, current: now === "" },
    ...reg.list.map((w) => ({ code: w.code, name: w.name, createdAt: w.createdAt, current: w.code === now })),
  ];
}

export const workspaceExists = (code: string): boolean => code === "" || isKnown(code);

export function currentWorkspaceInfo(): Workspace {
  return listWorkspaces().find((w) => w.current) ?? { code: "", name: MAIN_NAME, createdAt: null, current: true };
}

/** Runs something as another workspace (signing in to it, setting it up). An unknown code runs as the main one: check workspaceExists first. */
export function inWorkspace<T>(code: string, fn: () => T): T {
  return workspaceStore.run({ code }, fn);
}

const cleanName = (name: string) => name.replace(/\s+/g, " ").trim();
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function nameTaken(name: string, exceptCode?: string): boolean {
  return listWorkspaces().some((w) => w.code !== exceptCode && sameName(w.name, name));
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";
function newCode(): string {
  for (;;) {
    let code = "";
    for (let i = 0; i < 4; i++) code += LETTERS[randomInt(LETTERS.length)];
    if (CODE_RE.test(code) && !isKnown(code) && !fs.existsSync(workspaceFolder(code))) return code;
  }
}

export type CreateResult = { ok: true; code: string } | { ok: false; error: "name" | "short" | "taken" | "off" };

/** Makes a new, empty workspace: its own database (all tables, no rows) and its own admin password. */
export function createWorkspace(input: { name: string; password: string }): CreateResult {
  if (!workspacesOn()) return { ok: false, error: "off" };
  const name = cleanName(input.name);
  if (!name || name.length > NAME_MAX) return { ok: false, error: "name" };
  if (input.password.trim().length < MIN_PASSWORD) return { ok: false, error: "short" };
  if (nameTaken(name)) return { ok: false, error: "taken" };

  const code = newCode();
  markKnown(code); // lets its database open before it is in the list
  try {
    dbFor(code); // makes the folder and the database with every table
    inWorkspace(code, () => setInitialPassword(input.password));
    const reg = readRegistry();
    // written last: a workspace is only listed once it has its database and its password
    writeRegistry({ ...reg, list: [...reg.list, { code, name, createdAt: Date.now() }] });
  } catch (e) {
    unmarkKnown(code);
    closeDb(code);
    fs.rmSync(workspaceFolder(code), { recursive: true, force: true });
    throw e;
  }
  return { ok: true, code };
}

export type RenameResult = { ok: true } | { ok: false; error: "name" | "taken" | "unknown" };

export function renameWorkspace(code: string, to: string): RenameResult {
  const name = cleanName(to);
  if (!name || name.length > NAME_MAX) return { ok: false, error: "name" };
  if (!workspaceExists(code)) return { ok: false, error: "unknown" };
  if (nameTaken(name, code)) return { ok: false, error: "taken" };
  const reg = readRegistry();
  if (code === "") writeRegistry({ ...reg, mainName: name });
  else writeRegistry({ ...reg, list: reg.list.map((w) => (w.code === code ? { ...w, name } : w)) });
  return { ok: true };
}

/** True when `password` is the admin password of that workspace (the way to prove a workspace is yours). */
export function workspacePasswordOk(code: string, password: string): boolean {
  return workspaceExists(code) && inWorkspace(code, () => passwordOk(password));
}

/** Changes a workspace's admin password; its current one is needed. Everybody signed in to it is signed out. */
export function changeWorkspacePassword(code: string, current: string, next: string): ChangeResult | "unknown" {
  if (!workspaceExists(code)) return "unknown";
  return inWorkspace(code, () => changePassword(current, next));
}

export type DeleteResult = { ok: true } | { ok: false; error: "main" | "unknown" | "wrong" };

/**
 * Deletes a workspace; its admin password is needed. The first workspace cannot be deleted.
 * It leaves the list at once (its links and sign-ins stop working), and its database and pictures are put away in
 * <data folder>/workspaces-deleted/<code>-<time>/, where the app never looks: a developer can bring it back.
 */
export function deleteWorkspace(code: string, password: string): DeleteResult {
  if (code === "") return { ok: false, error: "main" };
  if (!isKnown(code)) return { ok: false, error: "unknown" };
  if (!workspacePasswordOk(code, password)) return { ok: false, error: "wrong" };

  const reg = readRegistry();
  writeRegistry({ ...reg, list: reg.list.filter((w) => w.code !== code) });
  unmarkKnown(code); // from here on nothing can open it again
  closeDb(code);
  if (filesOnDisk()) {
    try {
      fs.mkdirSync(deletedFolder(), { recursive: true });
      fs.renameSync(workspaceFolder(code), path.join(deletedFolder(), `${code}-${Date.now()}`));
    } catch {
      // a file still in use (Windows): the folder stays where it is, unlisted and never opened; a new workspace never takes its code
    }
  }
  return { ok: true };
}
