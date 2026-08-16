#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

if [[ ! -d "$ROOT/backend/.venv" ]]; then
  echo "Backend-venv fehlt. Erst: python3 -m venv backend/.venv && backend/.venv/bin/pip install -r backend/requirements.txt"
  exit 1
fi
if [[ ! -d "$ROOT/frontend/node_modules" ]]; then
  echo "Frontend-Module fehlen. Erst: cd frontend && npm install"
  exit 1
fi

cd "$ROOT/backend"
# shellcheck disable=SC1091
source .venv/bin/activate
uvicorn app.main:app --reload --reload-dir app --host 127.0.0.1 --port 8000 &
BACK=$!

cd "$ROOT/frontend"
npm run dev -- --host 127.0.0.1 --port 5180 &
FRONT=$!

cleanup() {
  kill "$BACK" "$FRONT" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Booth:  http://127.0.0.1:5180"
echo "API:    http://127.0.0.1:8000/api/health"
wait
