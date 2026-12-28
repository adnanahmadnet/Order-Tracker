#!/usr/bin/env bash
# One time, on a server that was set up before workspaces existed: makes the service start the app through
# server.js (which is what keeps the workspaces apart) instead of `next start`. The address and port stay as they are.
# Run it after `bash deploy/linux/update.sh`. A few seconds offline.
#   bash deploy/linux/use-workspace-server.sh
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SERVICE="order-manager"
UNIT="/etc/systemd/system/$SERVICE.service"

if grep -q "server.js start" "$UNIT"; then
  echo "Already done: the service starts the app through server.js."
  exit 0
fi
if ! grep -q "node_modules/next/dist/bin/next start" "$UNIT"; then
  echo "The service file does not look as expected. Nothing was changed. Its start line is:"
  grep ExecStart "$UNIT" || true
  exit 1
fi
[ -f "$ROOT/server.js" ] || { echo "server.js is missing: run deploy/linux/update.sh first."; exit 1; }

sudo cp "$UNIT" "$UNIT.before-workspaces"
sudo sed -i "s#node_modules/next/dist/bin/next start#server.js start#" "$UNIT"
sudo systemctl daemon-reload
sudo systemctl restart "$SERVICE"
sleep 6
systemctl is-active "$SERVICE"
grep ExecStart "$UNIT"
echo "Done. To undo: sudo cp $UNIT.before-workspaces $UNIT && sudo systemctl daemon-reload && sudo systemctl restart $SERVICE"
