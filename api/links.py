"""POST /api/links {url, mode} -> direct download links the visitor's browser can save.

The public site can't merge separate video and audio streams, so it offers the files a site
serves whole: combined video+audio, audio only, or (mode "images") every photo/video in a post.
"""
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(__file__))
from _common import JSONHandler, extract, friendly_error  # noqa: E402


def direct(f):
    return f.get("url") and f.get("protocol") in ("https", "http")


def links_for_video(info):
    formats = info.get("formats") or [info]
    out = []
    combined = [f for f in formats if direct(f) and f.get("vcodec") not in (None, "none") and f.get("acodec") not in (None, "none")]
    combined.sort(key=lambda f: (f.get("height") or 0, f.get("tbr") or 0), reverse=True)
    seen = set()
    for f in combined:
        h = f.get("height")
        if h in seen:
            continue
        seen.add(h)
        out.append({"kind": "video", "label": f"{h}p video" if h else "Video", "ext": f.get("ext"), "url": f["url"],
                    "size": f.get("filesize") or f.get("filesize_approx")})
    audio = [f for f in formats if direct(f) and f.get("vcodec") == "none" and f.get("acodec") not in (None, "none")]
    audio.sort(key=lambda f: (f.get("ext") == "m4a", f.get("abr") or 0), reverse=True)
    picked, kinds = [], set()
    for f in audio:  # best one per file type (e.g. one m4a, one webm)
        if f.get("ext") not in kinds:
            kinds.add(f.get("ext"))
            picked.append(f)
    for f in picked[:2]:
        abr = f" · {round(f['abr'])} kbps" if f.get("abr") else ""
        out.append({"kind": "audio", "label": f"Audio only{abr}", "ext": f.get("ext"), "url": f["url"],
                    "size": f.get("filesize") or f.get("filesize_approx")})
    if not out and direct(info):  # single-file sites (many put the file on the top level)
        out.append({"kind": "video", "label": "Video", "ext": info.get("ext"), "url": info["url"], "size": info.get("filesize")})
    if not out:
        raise ValueError("This site only streams the video in pieces, which the public site can't save. Use the desktop version.")
    return out


def links_for_post(url):
    r = subprocess.run([sys.executable, "-m", "gallery_dl", "-g", "--", url], capture_output=True, text=True, timeout=50)
    urls = [u.strip().lstrip("| ") for u in r.stdout.splitlines() if u.strip().lstrip("| ").startswith("http")]
    if not urls:
        raise ValueError(friendly_error(r.stderr or "Nothing to download at that link"))
    items = []
    for i, u in enumerate(urls, 1):
        is_video = any(x in u.split("?")[0].lower() for x in (".mp4", ".mov", ".webm"))
        items.append({"kind": "video" if is_video else "image", "label": f"{'Video' if is_video else 'Photo'} {i}",
                      "ext": "mp4" if is_video else "jpg", "url": u})
    return items


class handler(JSONHandler):
    def respond(self, data):
        if data.get("mode") == "images":
            return {"title": None, "downloads": links_for_post(data["url"])}
        info = extract(data["url"])
        return {
            "title": info.get("title"),
            "channel": info.get("uploader") or info.get("channel"),
            "thumbnail": info.get("thumbnail"),
            "duration": info.get("duration_string") or "",
            "downloads": links_for_video(info),
        }
