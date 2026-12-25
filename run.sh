#!/usr/bin/env bash
# Serve the demo on http://localhost:$PORT (default 8000).
set -euo pipefail
cd "$(dirname "$0")"
. ./env.sh
install_node
vite build --logLevel warn
PORT="${PORT:-8000}"
echo "Cut Strip: http://localhost:$PORT"
export NODE_OPTIONS="--preserve-symlinks --preserve-symlinks-main"
exec node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port "$PORT" --strictPort
