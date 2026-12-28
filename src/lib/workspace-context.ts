import { AsyncLocalStorage } from "node:async_hooks";
import { isKnown } from "./workspace-registry";

// Which workspace the request being handled belongs to. server.js wraps every request in this store.
// server.js (not bundled by Next) and the app's own code (bundled) must share ONE store, so it lives on globalThis.
export type WorkspaceContext = { code: string };

const g = globalThis as unknown as { __workspaceStore?: AsyncLocalStorage<WorkspaceContext>; __workspaceServer?: boolean };
export const workspaceStore = (g.__workspaceStore ??= new AsyncLocalStorage<WorkspaceContext>());

/**
 * The code of the workspace this request is for; "" = the main workspace.
 * Also "" when there is no request (tests, scripts, the build) and for a code that does not exist: a stale cookie
 * or a link with a made-up prefix is then simply the main workspace everywhere (database, files, cookie names,
 * new links), where the usual sign-in and "link not valid" checks apply.
 */
export function currentWorkspace(): string {
  const code = workspaceStore.getStore()?.code ?? "";
  return code !== "" && isKnown(code) ? code : "";
}

/** True only under server.js. With plain `next dev` / `next start` there is one workspace and no more can be made. */
export const workspacesOn = (): boolean => g.__workspaceServer === true;
