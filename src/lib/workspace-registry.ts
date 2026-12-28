import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Workspaces: several independent offices in one running app. Each has its own database file and its own uploads
// folder, so nothing of one can reach another. This file knows which workspaces exist and where their files are.
// It has no database import (the database itself reads it).
//
// The main workspace has the code "" and uses the files the app always used (DATABASE_URL, UPLOAD_DIR). The others
// have a four-character code and live in <data folder>/workspaces/<code>/. The list is <data folder>/workspaces.json.

export const CODE_RE = /^[a-z0-9]{4}$/;

export type WorkspaceRow = { code: string; name: string; createdAt: number };
export type Registry = { mainName?: string; list: WorkspaceRow[] };

// Read the environment when asked, never when this file loads: tests set DATABASE_URL after their imports.
export const mainDbFile = () => process.env.DATABASE_URL ?? "./data/app.db";
/** The tests' in-memory database: then the list is kept in memory too and nothing is written next to it. */
const inMemory = () => mainDbFile() === ":memory:";
export const dataDir = () => path.dirname(mainDbFile());
const registryFile = () => path.join(dataDir(), "workspaces.json");

// On globalThis: server.js, the proxy and the pages may each load their own copy of this file.
const g = globalThis as unknown as {
  __wsMemory?: Registry;
  __wsKnown?: Set<string>;
  __wsSeen?: number;
};
const known = () => (g.__wsKnown ??= new Set<string>());

export function readRegistry(): Registry {
  if (inMemory()) return (g.__wsMemory ??= { list: [] });
  let text: string;
  try {
    text = fs.readFileSync(registryFile(), "utf8");
  } catch {
    return { list: [] }; // no file yet: only the main workspace
  }
  // a damaged file throws here on purpose: it must be looked at, never silently replaced by an empty list
  const raw = JSON.parse(text) as Registry;
  const list = Array.isArray(raw.list) ? raw.list.filter((w) => CODE_RE.test(w.code) && typeof w.name === "string") : [];
  return { mainName: typeof raw.mainName === "string" ? raw.mainName : undefined, list };
}

export function writeRegistry(next: Registry): void {
  if (inMemory()) {
    g.__wsMemory = next;
    return;
  }
  fs.mkdirSync(dataDir(), { recursive: true });
  const tmp = `${registryFile()}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2));
  fs.renameSync(tmp, registryFile()); // one step, so a crash never leaves half a file
}

/** While a workspace is being made its code must work before it is in the list. */
export const markKnown = (code: string) => void known().add(code);
export const unmarkKnown = (code: string) => void known().delete(code);

/** True for a workspace that exists. A yes is remembered (deleting one takes it out with unmarkKnown); a no looks at the file again when it changed. */
export function isKnown(code: string): boolean {
  if (!CODE_RE.test(code)) return false;
  if (known().has(code)) return true;
  if (!inMemory()) {
    let stamp = 0;
    try {
      stamp = fs.statSync(registryFile()).mtimeMs;
    } catch {
      return false;
    }
    if (stamp === g.__wsSeen) return false;
    g.__wsSeen = stamp;
  }
  for (const w of readRegistry().list) known().add(w.code);
  return known().has(code);
}

export const workspaceFolder = (code: string) => path.join(dataDir(), "workspaces", code);
/** Where a deleted workspace's files are put away (kept, never opened by the app). */
export const deletedFolder = () => path.join(dataDir(), "workspaces-deleted");
export const filesOnDisk = () => !inMemory();

export function dbFileFor(code: string): string {
  if (code === "") return mainDbFile();
  return inMemory() ? ":memory:" : path.join(workspaceFolder(code), "app.db");
}

export function uploadsFor(code: string): string {
  if (code === "") return process.env.UPLOAD_DIR ?? "./data/uploads";
  return inMemory() ? path.join(os.tmpdir(), "custom-order-manager-test", code, "uploads") : path.join(workspaceFolder(code), "uploads");
}
