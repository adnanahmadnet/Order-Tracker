// Which workspace a request is for. Plain JavaScript: server.js (not bundled by Next) loads it, and a test checks it.
// It only reads the code; whether that workspace exists is checked inside the app (an unknown code = the main one).
//
//   - a personal link (master, receiving, the two tablet pages) carries its workspace in the token: "<code>.<token>".
//     The office's cookie is never used for these, so a link always opens its own workspace.
//   - the studio app's requests carry it in the key the same way.
//   - everything else (the office pages) follows the cookie "ws".

const CODE = /^[a-z0-9]{4}$/;
const TOKEN_PATHS = ["/m/", "/r/", "/desk/", "/review/", "/api/m/", "/api/review/"];

function prefixOf(token) {
  const dot = token.indexOf(".");
  if (dot !== 4) return "";
  const code = token.slice(0, 4);
  return CODE.test(code) ? code : "";
}

function header(headers, name) {
  const v = headers[name];
  return Array.isArray(v) ? v[0] || "" : v || "";
}

function resolveWorkspace(url, headers) {
  const path = String(url || "/").split("?")[0];
  for (const start of TOKEN_PATHS) {
    if (path.startsWith(start)) {
      let token = path.slice(start.length).split("/")[0];
      try {
        token = decodeURIComponent(token);
      } catch {}
      return prefixOf(token);
    }
  }
  if (path.startsWith("/api/studio/")) {
    const bearer = /^Bearer\s+(.+)$/i.exec(header(headers, "authorization"));
    return prefixOf((bearer ? bearer[1] : header(headers, "x-studio-key")).trim());
  }
  const m = /(?:^|;\s*)ws=([^;]*)/.exec(header(headers, "cookie"));
  return m && CODE.test(m[1]) ? m[1] : "";
}

module.exports = { resolveWorkspace };
