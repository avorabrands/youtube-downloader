#!/usr/bin/env bash
# Start the Everyday Toolkit website at http://127.0.0.1:8765
# First run: sets up a local Python environment for the AI tools.
set -euo pipefail
cd "$(dirname "$0")"

for bin in yt-dlp ffmpeg gallery-dl; do
  command -v "$bin" >/dev/null || { echo "Installing $bin…"; brew install "$bin"; }
done

if [[ ! -x .venv/bin/python ]]; then
  PY=$(command -v /opt/homebrew/bin/python3 || command -v python3)
  echo "Setting up Python environment…"
  "$PY" -m venv .venv
  .venv/bin/pip install -q anthropic
fi

exec .venv/bin/python server.py
