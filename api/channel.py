"""POST /api/channel {url} -> a YouTube channel's subscribers and its latest 50 videos."""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from _common import JSONHandler, extract  # noqa: E402


class handler(JSONHandler):
    def respond(self, data):
        url = data["url"].rstrip("/")
        if any(p in url for p in ("/@", "/channel/", "/c/", "/user/")):
            url = re.sub(r"/(videos|shorts|streams|featured|about)$", "", url) + "/videos"
        info = extract(url, flat=True, playlist_end=50)
        videos = [{"id": e.get("id"), "title": e.get("title"), "views": e.get("view_count"), "duration": e.get("duration")}
                  for e in info.get("entries") or [] if e.get("id")]
        thumbs = [t for t in info.get("thumbnails") or [] if t.get("url")]
        avatar = next((t["url"] for t in thumbs if t.get("id") == "avatar_uncropped"), thumbs[-1]["url"] if thumbs else None)
        return {
            "name": info.get("channel") or info.get("uploader") or info.get("title"),
            "handle": info.get("uploader_id"),
            "url": info.get("channel_url") or url,
            "followers": info.get("channel_follower_count"),
            "description": info.get("description") or "",
            "avatar": avatar,
            "videos": videos,
        }
