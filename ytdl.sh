#!/usr/bin/env bash
# YouTube downloader: pick any available resolution (144p … 4K/8K), or "best".
# Needs: yt-dlp, ffmpeg   (brew install yt-dlp ffmpeg)
#
# Usage:
#   ./ytdl.sh <url>                 # shows resolutions, asks which one
#   ./ytdl.sh <url> best            # highest available
#   ./ytdl.sh <url> 1080            # 1080p (or the next best below it)
#   ./ytdl.sh <url> audio           # audio only (mp3)
# Downloads go to ~/Downloads/YouTube (override with OUT_DIR=...).

set -euo pipefail

URL="${1:-}"
CHOICE="${2:-}"
OUT_DIR="${OUT_DIR:-$HOME/Downloads/YouTube}"

if [[ -z "$URL" ]]; then
  read -rp "YouTube URL: " URL
fi
for bin in yt-dlp ffmpeg; do
  command -v "$bin" >/dev/null || { echo "Missing $bin — run: brew install $bin"; exit 1; }
done
mkdir -p "$OUT_DIR"

if [[ -z "$CHOICE" ]]; then
  echo "Checking available resolutions…"
  heights=$(yt-dlp --no-playlist --print "%(formats.:.height)s" "$URL" 2>/dev/null \
    | tr -d '[] ' | tr ',' '\n' | grep -E '^[0-9]+$' | sort -n -u -r || true)
  title=$(yt-dlp --no-playlist --print "%(title)s" "$URL" 2>/dev/null || echo "?")
  echo
  echo "Video: $title"
  echo "Available resolutions:"
  echo "  best  (highest available)"
  for h in $heights; do echo "  ${h}p"; done
  echo "  audio (mp3 only)"
  echo
  read -rp "Choose (e.g. best, 1080, 720, audio): " CHOICE
fi

CHOICE="${CHOICE%p}"
TEMPLATE="$OUT_DIR/%(title)s [%(height)sp].%(ext)s"

case "$CHOICE" in
  audio)
    yt-dlp --no-playlist -x --audio-format mp3 --audio-quality 0 \
      -o "$OUT_DIR/%(title)s.%(ext)s" "$URL" ;;
  best|"")
    yt-dlp --no-playlist -f "bv*+ba/b" --merge-output-format mp4 \
      -S "res,fps,vcodec:h264,acodec:m4a" -o "$TEMPLATE" "$URL" ;;
  *[!0-9]*)
    echo "Unknown choice: $CHOICE"; exit 1 ;;
  *)
    yt-dlp --no-playlist -f "bv*[height<=$CHOICE]+ba/b[height<=$CHOICE]" \
      --merge-output-format mp4 -S "res,fps,vcodec:h264,acodec:m4a" \
      -o "$TEMPLATE" "$URL" ;;
esac

echo
echo "Done. Saved in: $OUT_DIR"
