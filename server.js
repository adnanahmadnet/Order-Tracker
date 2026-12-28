// Starts the app. Use this, not `next dev` / `next start`: it tells every request which workspace it is for
// (see server/resolve-workspace.cjs), which is what keeps the workspaces' data apart.
//
//   node server.js                         development
//   node server.js start -H 0.0.0.0 -p 3000   production (after `npm run build`)
const args = process.argv.slice(2);
const production = args[0] === "start";
if (production) process.env.NODE_ENV = "production";

const arg = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};
const port = parseInt(arg("-p") || arg("--port") || process.env.PORT || "3000", 10);
const host = arg("-H") || arg("--hostname"); // none = every network address, like `next start`

const { createServer } = require("node:http");
const { AsyncLocalStorage } = require("node:async_hooks");
const next = require("next");
const { resolveWorkspace } = require("./server/resolve-workspace.cjs");

// The app's own code reads the same store (src/lib/workspace-context.ts); it is shared through globalThis.
const store = (globalThis.__workspaceStore ??= new AsyncLocalStorage());
globalThis.__workspaceServer = true;

const app = next({ dev: !production, hostname: host || "localhost", port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    store.run({ code: resolveWorkspace(req.url, req.headers) }, () => handle(req, res));
  });
  server.on("error", (e) => {
    console.error(e.code === "EADDRINUSE" ? `Port ${port} is already in use. Stop the other server or pick another port with -p.` : e);
    process.exit(1);
  });
  server.listen(port, host, () => {
    console.log(`   - Local:        http://localhost:${port}  (${production ? "production" : "development"})`);
  });
});
