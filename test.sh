#!/usr/bin/env bash
# Install what is missing, then run every automated test. Non-zero exit on any failure.
set -euo pipefail
cd "$(dirname "$0")"
. ./env.sh
install_node
install_python
echo "== Types and build"
local_node node_modules/typescript/bin/tsc --noEmit
vite build --logLevel warn
echo "== TypeScript solver writes its answers for Python to check"
local_node --import tsx checks/compare.ts
# The two suites are independent, so they run side by side.
.venv/bin/python -m pytest -q > .cache/pytest.log 2>&1 & py=$!
echo "== Vitest"
js=0; local_node node_modules/vitest/vitest.mjs run || js=$?
echo "== Pytest: independent solver comparison"
pyc=0; wait "$py" || pyc=$?
cat .cache/pytest.log
[ "$js" -eq 0 ] && [ "$pyc" -eq 0 ] || { echo "TESTS FAILED"; exit 1; }
if [ "${BROWSER:-0}" = 1 ]; then
  echo "== Browser walk-through"
  install_browser
  .venv/bin/python checks/walkthrough.py 2> .cache/walkthrough.err || { tail -20 .cache/walkthrough.err; echo "TESTS FAILED"; exit 1; }
else
  echo "== Browser walk-through not run. BROWSER=1 ./test.sh runs it, after a large download of Chromium for Qt."
fi
echo "ALL SELECTED TESTS PASSED"
