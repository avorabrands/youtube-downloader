"""Shared helpers for the Vercel functions (public site). Files starting with _ aren't deployed as functions."""
import json
import re
from http.server import BaseHTTPRequestHandler


def friendly_error(msg):
    low = msg.lower()
    if "sign in to confirm" in low or "bot" in low:
        return "YouTube is blocking requests from this website's server. Use the desktop version to download from YouTube."
    if "login" in low or "log in" in low or "cookies" in low or "private" in low or "rate-limit" in low:
        return "This post is only shown to signed-in users, so it can't be downloaded without logging in. Public posts work."
    if "drm" in low:
        return "This video is copy-protected (DRM), so it can't be downloaded."
    if "unsupported url" in low:
        return "That link isn't a video page this tool recognizes."
    return re.sub(r"^ERROR:\s*(\[[^\]]+\]\s*)?(\S+:\s*)?", "", msg.strip().splitlines()[-1] if msg.strip() else "Could not read that link")


def normalize_url(url):
    """vimeo.com pages need a login, but the same video's player link doesn't."""
    m = re.match(r"https?://(?:www\.)?vimeo\.com/(?:.*/)?(\d+)(?:/([0-9a-f]{6,}))?/?(?:[?#].*)?$", url)
    if m:
        return f"https://player.vimeo.com/video/{m.group(1)}" + (f"?h={m.group(2)}" if m.group(2) else "")
    return url


# When YouTube blocks the server, it sometimes still answers as one of its other apps.
YOUTUBE_FALLBACK_CLIENTS = ["tv_simply", "web_safari", "mweb", "tv", "android_vr", "web_embedded"]


def extract(url, flat=False, playlist_end=None):
    import yt_dlp  # noqa: PLC0415
    opts = {"quiet": True, "no_warnings": True, "skip_download": True, "noplaylist": not flat}
    if flat:
        opts.update(extract_flat="in_playlist", playlistend=playlist_end or 50)
    is_youtube = re.search(r"(youtube\.com|youtu\.be)/", url) is not None
    attempts = [None] + (YOUTUBE_FALLBACK_CLIENTS if is_youtube else [])
    last = None
    for client in attempts:
        o = dict(opts)
        if client:
            o["extractor_args"] = {"youtube": {"player_client": [client]}}
        try:
            with yt_dlp.YoutubeDL(o) as ydl:
                info = ydl.sanitize_info(ydl.extract_info(url, download=False))
            info["_client"] = client or "default"
            return info
        except Exception as e:  # noqa: BLE001
            last = e
            if "sign in to confirm" not in str(e).lower() and "bot" not in str(e).lower():
                break  # a different problem; other clients won't help
    raise ValueError(friendly_error(str(last)))


class JSONHandler(BaseHTTPRequestHandler):
    """POST {url, ...} -> JSON. Subclasses implement respond(data) -> dict."""

    def send_json(self, data, code=200):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
            data = json.loads(self.rfile.read(n) or b"{}")
            url = str(data.get("url", "")).strip()
            if not url.startswith(("http://", "https://")):
                return self.send_json({"error": "Paste a full link, starting with https://"}, 400)
            data["url"] = normalize_url(url)
            self.send_json(self.respond(data))
        except ValueError as e:
            self.send_json({"error": str(e)}, 400)
        except Exception as e:  # noqa: BLE001
            self.send_json({"error": "Something went wrong: " + str(e)[:200]}, 500)

    def log_message(self, *a):
        pass
