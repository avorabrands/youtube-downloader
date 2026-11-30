#!/usr/bin/env bash
# Let the live site (Vercel) download YouTube videos through this Mac.
#
# Starts the YouTube-only gateway, opens a free Cloudflare tunnel to it, tells the live
# site the tunnel's address and redeploys it (~30 seconds). Keep this window open;
# press Ctrl-C to stop. While it's stopped, the live site says YouTube is offline.
set -euo pipefail
cd "$(dirname "$0")"

SCOPE="avora-8767"   # your Vercel team (AVORA)
VERCEL=(npx --yes vercel@latest)

for bin in yt-dlp ffmpeg cloudflared; do
  command -v "$bin" >/dev/null || { echo "Installing $bin…"; brew install "$bin"; }
done
if [[ ! -x .venv/bin/python ]]; then
  "$(command -v /opt/homebrew/bin/python3 || command -v python3)" -m venv .venv
  .venv/bin/pip install -q anthropic
fi
if lsof -ti tcp:8766 >/dev/null 2>&1; then
  echo "Something is already using port 8766 (is start-public.sh already running in another window?)"; exit 1
fi

TUNNEL_LOG=$(mktemp)
cleanup() { kill "${GATEWAY_PID:-}" "${TUNNEL_PID:-}" 2>/dev/null || true; rm -f "$TUNNEL_LOG"; echo; echo "Stopped. YouTube on the live site is offline until you run this again."; }
trap cleanup EXIT INT TERM

.venv/bin/python gateway.py & GATEWAY_PID=$!
cloudflared tunnel --no-autoupdate --url http://127.0.0.1:8766 >"$TUNNEL_LOG" 2>&1 & TUNNEL_PID=$!

echo "Opening a secure tunnel…"
URL=""
for _ in $(seq 1 60); do
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" | head -1 || true)
  [[ -n "$URL" ]] && break
  sleep 1
done
[[ -n "$URL" ]] || { echo "Couldn't open the tunnel:"; tail -5 "$TUNNEL_LOG"; exit 1; }

echo "Waiting for $URL to come online…"
for _ in $(seq 1 60); do
  curl -fsS -m 5 "$URL/health" >/dev/null 2>&1 && break
  sleep 2
done
curl -fsS -m 5 "$URL/health" >/dev/null || { echo "The tunnel didn't come online. Try again."; exit 1; }

echo "Telling the live site where to find this Mac and redeploying (about 30 seconds)…"
"${VERCEL[@]}" env add MAC_BACKEND_URL production --value "$URL" --force --no-sensitive --yes --scope "$SCOPE" >/dev/null
DEPLOY_OUT=$("${VERCEL[@]}" deploy --prod --yes --scope "$SCOPE" 2>&1) || { echo "$DEPLOY_OUT" | tail -15; exit 1; }
SITE=$(echo "$DEPLOY_OUT" | grep -oE 'Production URL: https://[^ "]+' | head -1 | sed 's/Production URL: //')

echo
echo "✅ YouTube downloads on the live site now run through this Mac."
echo "   Site: ${SITE:-https://youtube-downloader-theta-jade.vercel.app}"
echo "   Keep this window open. Press Ctrl-C to stop."
wait "$TUNNEL_PID"
