import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";
import { currentWorkspace } from "@/lib/workspace-context";
import { dbFileFor, isKnown } from "@/lib/workspace-registry";
import * as schema from "./schema";

type Db = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

// One open database per workspace ("" = the main one, the file the app always used). On globalThis: the proxy and
// the pages may each load their own copy of this file, and closing a workspace must close it for all of them.
const g = globalThis as unknown as { __workspaceDbs?: Map<string, Db> };
const open = (g.__workspaceDbs ??= new Map<string, Db>());

/** The database of one workspace. Only a workspace that exists is ever opened: a made-up code throws. */
export function dbFor(code: string): Db {
  const have = open.get(code);
  if (have) return have;
  if (code !== "" && !isKnown(code)) throw new Error("No such workspace.");
  const file = dbFileFor(code);
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const made = drizzle(sqlite, { schema });
  // The main database is migrated by `npm run db:migrate`, as always. The others are made and kept up to date here.
  if (code !== "") {
    try {
      migrate(made, { migrationsFolder: "./drizzle" });
    } catch (e) {
      sqlite.close();
      throw e;
    }
  }
  open.set(code, made);
  return made;
}

/** Closes a workspace's database (tests, and cleaning up a workspace that could not be made). */
export function closeDb(code: string): void {
  open.get(code)?.$client.close();
  open.delete(code);
}

/** The database of the workspace the current request is for. Every file keeps importing this one name. */
export const db = new Proxy({} as Db, {
  get(_, prop) {
    const real = dbFor(currentWorkspace());
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
  has: (_, prop) => Reflect.has(dbFor(currentWorkspace()), prop),
  getPrototypeOf: () => Reflect.getPrototypeOf(dbFor(currentWorkspace())),
});
