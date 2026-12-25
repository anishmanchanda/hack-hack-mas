# Sourced by run.sh and test.sh. Keeps every cache inside this folder.
export npm_config_cache="$PWD/.cache/npm" npm_config_audit=false npm_config_fund=false npm_config_update_notifier=false
export PIP_CACHE_DIR="$PWD/.cache/pip" PIP_DISABLE_PIP_VERSION_CHECK=1 PYTHONPYCACHEPREFIX="$PWD/.cache/pycache"
export TMPDIR="$PWD/.cache/tmp"
mkdir -p .cache/tmp

# Lets Node load packages when parent folders are not readable. Never applied to npm: it breaks npm installs that are symlinks.
local_node() { NODE_OPTIONS="--preserve-symlinks --preserve-symlinks-main" node "$@"; }
vite() { local_node node_modules/vite/bin/vite.js "$@"; }

install_node() {
  command -v node >/dev/null || { echo "Node.js 22.12 or newer is required." >&2; return 1; }
  if [ ! -f node_modules/.cut-strip ] || ! cmp -s package-lock.json node_modules/.cut-strip; then
    echo "Installing npm packages..."
    npm ci && cp package-lock.json node_modules/.cut-strip
  fi
}

install_python() {
  if .venv/bin/python -m pytest --version >/dev/null 2>&1 && cmp -s requirements.txt .venv/.cut-strip; then return; fi
  if [ ! -x .venv/bin/python ]; then
    local p found=""
    for p in python3.12 python3.13 python3.11 python3.10 python3.14 python3; do
      if command -v "$p" >/dev/null; then found=$p; break; fi
    done
    [ -n "$found" ] || { echo "Python 3.10 to 3.14 is required for the tests." >&2; return 1; }
    "$found" -m venv .venv || return 1
  fi
  echo "Installing Python packages..."
  .venv/bin/python -m pip --version >/dev/null 2>&1 || .venv/bin/python -m ensurepip || return 1
  .venv/bin/python -m pip install -q -r requirements.txt && cp requirements.txt .venv/.cut-strip
}

install_browser() {
  .venv/bin/python -c 'import PySide6.QtWebEngineWidgets' 2>/dev/null && return
  echo "Installing Chromium for Qt..."
  .venv/bin/python -m pip install -q --no-cache-dir -r requirements-browser.txt
}
