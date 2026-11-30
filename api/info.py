"""POST /api/info {url} -> video details (title, description, tags, views…) for the YouTube utility tools."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from _common import JSONHandler, extract  # noqa: E402


class handler(JSONHandler):
    def respond(self, data):
        info = extract(data["url"])
        heights = sorted({f["height"] for f in info.get("formats") or [] if f.get("height") and f.get("vcodec") != "none"}, reverse=True)
        return {
            "title": info.get("title"),
            "channel": info.get("uploader") or info.get("channel"),
            "thumbnail": info.get("thumbnail"),
            "duration": info.get("duration_string") or "",
            "heights": heights,
            "sizes": {},
            "id": info.get("id"),
            "site": info.get("extractor_key"),
            "description": info.get("description") or "",
            "tags": info.get("tags") or [],
            "views": info.get("view_count"),
            "likes": info.get("like_count"),
            "comments": info.get("comment_count"),
            "upload_date": info.get("upload_date"),
            "channel_url": info.get("channel_url") or info.get("uploader_url"),
            "followers": info.get("channel_follower_count"),
            "seconds": info.get("duration") or 0,
        }
