#!/usr/bin/env python3
"""Local YouTube downloader + audio/video converters website.

Run:  python3 server.py     then open http://127.0.0.1:8765
Needs yt-dlp and ffmpeg (brew install yt-dlp ffmpeg).
Only listens on this computer (127.0.0.1).
"""
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import mimetypes
import urllib.request
import zipfile
from urllib.parse import parse_qs, quote, urlparse

import ai_tools
import converters

HOST, PORT = "127.0.0.1", 8765
HERE = Path(__file__).resolve().parent
OUT_DIR = Path(os.environ.get("OUT_DIR", Path.home() / "Downloads" / "YouTube"))
CONVERT_DIR = OUT_DIR / "Converted"
UPLOAD_DIR = Path(tempfile.gettempdir()) / "ytdl-uploads"
UPLOADS = {}  # upload id -> file path

ENV = dict(os.environ)
ENV["PATH"] = "/opt/homebrew/bin:/usr/local/bin:" + ENV.get("PATH", "")
YTDLP = shutil.which("yt-dlp", path=ENV["PATH"])

JOBS = {}
JOBS_LOCK = threading.Lock()
PROG_RE = re.compile(r"^PROG\s*([\d.]+)%?\|(.*?)\|(.*)$")


def normalize_url(url):
    """vimeo.com pages need a login, but the same video's player link doesn't."""
    m = re.match(r"https?://(?:www\.)?vimeo\.com/(?:.*/)?(\d+)(?:/([0-9a-f]{6,}))?/?(?:[?#].*)?$", url)
    if m:
        return f"https://player.vimeo.com/video/{m.group(1)}" + (f"?h={m.group(2)}" if m.group(2) else "")
    return url


def friendly_error(stderr, fallback):
    err = (stderr.strip().splitlines() or [fallback])[-1]
    low = err.lower()
    if "login" in low or "log in" in low or "cookies" in low or "private" in low or "rate-limit" in low:
        return "This post is only shown to signed-in users, so it can't be downloaded without logging in. Public posts work."
    if "drm" in low:
        return "This video is copy-protected (DRM), so it can't be downloaded."
    if "no video" in low:
        return "There's no video in this post. Try the photo downloader for picture posts."
    return re.sub(r"^ERROR:\s*(\[[^\]]+\]\s*)?(\S+:\s*)?", "", err)


def run_info(url, with_sizes=True):
    out = subprocess.run(
        [YTDLP, "-J", "--no-playlist", "--no-warnings", "--", url],
        capture_output=True, text=True, env=ENV, timeout=120,
    )
    if out.returncode != 0:
        raise RuntimeError(friendly_error(out.stderr, "Could not read that link"))
    info = json.loads(out.stdout)
    duration = info.get("duration") or 0
    heights = sorted(
        {f["height"] for f in info.get("formats", []) if f.get("height") and f.get("vcodec") != "none"},
        reverse=True,
    )
    return {
        "title": info.get("title"),
        "channel": info.get("uploader") or info.get("channel"),
        "thumbnail": info.get("thumbnail"),
        "duration": info.get("duration_string") or "",
        "heights": heights,
        "sizes": estimate_sizes(out.stdout, heights, duration) if with_sizes else {},
        # extra details used by the YouTube utility tools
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
        "seconds": duration,
    }


def run_channel(url):
    """Channel stats from its most recent uploads (yt-dlp, no API key needed)."""
    url = url.rstrip("/")
    if "/@" in url or "/channel/" in url or "/c/" in url or "/user/" in url:
        url = re.sub(r"/(videos|shorts|streams|featured|about)$", "", url) + "/videos"
    out = subprocess.run(
        [YTDLP, "-J", "--flat-playlist", "--playlist-end", "50", "--no-warnings", "--", url],
        capture_output=True, text=True, env=ENV, timeout=120,
    )
    if out.returncode != 0:
        raise RuntimeError((out.stderr.strip().splitlines() or ["Could not read that channel"])[-1])
    info = json.loads(out.stdout)
    videos = [
        {"id": e.get("id"), "title": e.get("title"), "views": e.get("view_count"),
         "duration": e.get("duration")}
        for e in info.get("entries") or [] if e.get("id")
    ]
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


def estimate_sizes(info_json, heights, duration):
    """Ask yt-dlp (offline, from the info already fetched) how big each choice would be,
    using the exact same format rules as the real download."""
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as tmp:
        tmp.write(info_json)
    try:
        def size_for(quality):
            spec = format_args(quality)
            r = subprocess.run(
                [YTDLP, "--load-info-json", tmp.name, "--no-warnings", *spec,
                 "--print", "%(filesize,filesize_approx)s"],
                capture_output=True, text=True, env=ENV, timeout=60,
            )
            val = r.stdout.strip().splitlines()[-1] if r.stdout.strip() else ""
            return quality, int(float(val)) if re.fullmatch(r"[\d.]+", val) else 0

        with ThreadPoolExecutor(max_workers=6) as pool:
            results = dict(pool.map(size_for, ["best"] + [str(h) for h in heights]))
    finally:
        os.unlink(tmp.name)
    sizes = {k: v for k, v in results.items() if v}
    if duration:
        sizes["audio"] = duration * 245_000 / 8  # mp3 at best VBR is ~245 kbps
    return sizes


SORT = ["-S", "res,fps,vcodec:h264,acodec:m4a"]


def format_args(quality):
    if quality == "best":
        return ["-f", "bv*+ba/b"] + SORT
    h = int(quality)
    return ["-f", f"bv*[height<={h}]+ba/b[height<={h}]"] + SORT


def build_cmd(url, quality):
    tmpl = str(OUT_DIR / "%(title).150B [%(height)sp].%(ext)s")
    base = [YTDLP, "--no-playlist", "--newline", "--progress",
            "--progress-template", "download:PROG %(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s",
            "--print", "after_move:FILE %(filepath)s"]
    if quality == "audio":
        return base + ["-x", "--audio-format", "mp3", "--audio-quality", "0",
                       "-o", str(OUT_DIR / "%(title).150B.%(ext)s"), "--", url]
    return base + format_args(quality) + ["--merge-output-format", "mp4", "-o", tmpl, "--", url]


GALLERY_DL = shutil.which("gallery-dl", path=ENV["PATH"])


def run_images_job(job, url):
    """Download all photos/videos of a post, story or highlight with gallery-dl."""
    try:
        tool = shutil.which("gallery-dl", path=ENV["PATH"])
        if not tool:
            raise RuntimeError("gallery-dl is not installed. Run: brew install gallery-dl")
        job.update(state="downloading", percent=-1)
        with tempfile.TemporaryDirectory() as tmp:
            cmd = [tool, "-D", tmp, "--filename", "{num:>02}_{filename}.{extension}"]
            r = subprocess.run(cmd + ["--", url], capture_output=True, text=True, env=ENV, timeout=600)
            got = sorted(p for p in Path(tmp).iterdir() if p.is_file())
            if not got:
                err = (r.stderr.strip().splitlines() or ["Nothing to download at that link"])[-1]
                if "login" in err.lower() or "401" in err or "redirect" in err.lower():
                    err = "This post is only shown to signed-in users, so it can't be downloaded without logging in. Public posts work."
                raise RuntimeError(re.sub(r"^\[[^\]]*\]\s*\[?\w*\]?\s*", "", err))
            OUT_DIR.mkdir(parents=True, exist_ok=True)
            host = (urlparse(url).hostname or "post").replace("www.", "").split(".")[0]
            slug = re.sub(r"[^\w-]", "", urlparse(url).path.strip("/").split("/")[-1])[:40] or "post"
            if len(got) == 1:
                out = converters.unique_path(OUT_DIR, f"{host} {slug}", got[0].suffix.lstrip("."))
                shutil.copy(got[0], out)
            else:
                out = converters.unique_path(OUT_DIR, f"{host} {slug}", "zip")
                with zipfile.ZipFile(out, "w") as z:
                    for p in got:
                        z.write(p, p.name)
            job.update(state="done", percent=100, file=str(out), count=len(got))
    except Exception as e:  # noqa: BLE001
        job.update(state="error", error=str(e))


def run_job(job_id, url, quality):
    job = JOBS[job_id]
    try:
        OUT_DIR.mkdir(parents=True, exist_ok=True)
        proc = subprocess.Popen(build_cmd(url, quality), stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, text=True, env=ENV)
        last_err = ""
        for line in proc.stdout:
            line = line.strip()
            m = PROG_RE.match(line)
            if m:
                pct = float(m.group(1))
                if job["percent"] > 90 and pct < 10:
                    job["part"] += 1  # moved on to the audio stream
                job.update(percent=pct, speed=m.group(2).strip(), eta=m.group(3).strip(), state="downloading")
            elif line.startswith("FILE "):
                job["file"] = line[5:]
            elif "[Merger]" in line or "[ExtractAudio]" in line:
                job["state"] = "processing"
            elif line.startswith("ERROR"):
                last_err = line
        proc.wait()
        if proc.returncode == 0 and job.get("file"):
            job.update(state="done", percent=100)
        else:
            job.update(state="error", error=friendly_error(last_err, "Download failed"))
    except Exception as e:  # noqa: BLE001
        job.update(state="error", error=str(e))


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send_json(self, data, code=200):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_bytes(self, body, ctype, cache=True, disposition=None):
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        if not cache:
            self.send_header("Cache-Control", "no-cache")
        if disposition:
            self.send_header("Content-Disposition", disposition)
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path in ("/", "/index.html"):
            self.send_bytes((HERE / "index.html").read_bytes(), "text/html; charset=utf-8")
        elif u.path.startswith("/static/"):
            path = (HERE / u.path.lstrip("/")).resolve()
            if not path.is_file() or (HERE / "static") not in path.parents:
                return self.send_json({"error": "Not found"}, 404)
            ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            if ctype.startswith("text/") or ctype.endswith("javascript"):
                ctype += "; charset=utf-8"
            self.send_bytes(path.read_bytes(), ctype, cache=False)
        elif u.path == "/api/thumb":
            # Proxy YouTube thumbnails so the page can save them (browsers block cross-site downloads).
            url = q.get("url", [""])[0]
            host = urlparse(url).hostname or ""
            if not (url.startswith("https://") and (host == "ytimg.com" or host.endswith(".ytimg.com"))):
                return self.send_json({"error": "Only YouTube thumbnails"}, 400)
            try:
                with urllib.request.urlopen(url, timeout=20) as r:
                    data, ctype = r.read(), r.headers.get("Content-Type", "image/jpeg")
            except Exception:  # noqa: BLE001
                return self.send_json({"error": "That thumbnail size isn't available"}, 404)
            name = re.sub(r"[^\w.\-]", "_", q.get("name", ["thumbnail"])[0])[:80]
            self.send_bytes(data, ctype, disposition=f"attachment; filename={name}.jpg")
        elif u.path == "/api/ai/status":
            self.send_json(ai_tools.status())
        elif u.path == "/api/status":
            job = JOBS.get(q.get("id", [""])[0])
            if not job:
                return self.send_json({"error": "Unknown job"}, 404)
            data = {k: v for k, v in job.items() if k != "file"}
            data["filename"] = Path(job["file"]).name if job.get("file") else None
            self.send_json(data)
        elif u.path == "/api/file":
            job = JOBS.get(q.get("id", [""])[0])
            if not job or job.get("state") != "done":
                return self.send_json({"error": "Not ready"}, 404)
            path = Path(job["file"])
            self.send_response(200)
            self.send_header("Content-Type", mimetypes.guess_type(path.name)[0] or "application/octet-stream")
            self.send_header("Content-Length", str(path.stat().st_size))
            self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{quote(path.name)}")
            self.end_headers()
            with path.open("rb") as f:
                shutil.copyfileobj(f, self.wfile)
        else:
            self.send_json({"error": "Not found"}, 404)

    def handle_upload(self):
        q = parse_qs(urlparse(self.path).query)
        name = re.sub(r"[^\w.\- ()]", "_", q.get("name", ["file"])[0]).strip(" .")[:120] or "file"
        remaining = int(self.headers.get("Content-Length") or 0)
        if remaining <= 0:
            return self.send_json({"error": "Empty file"}, 400)
        upload_id = uuid.uuid4().hex[:12]
        folder = UPLOAD_DIR / upload_id
        folder.mkdir(parents=True)
        path = folder / name
        with path.open("wb") as f:
            while remaining > 0:
                chunk = self.rfile.read(min(1 << 20, remaining))
                if not chunk:
                    break
                f.write(chunk)
                remaining -= len(chunk)
        UPLOADS[upload_id] = path
        self.send_json({"id": upload_id, "name": name, "size": path.stat().st_size})

    def handle_convert(self):
        data = self.read_json()
        tool = data.get("tool")
        if tool not in converters.TOOLS:
            return self.send_json({"error": "Unknown tool"}, 400)
        files = {}
        given = data.get("files") or {}
        for key in converters.TOOLS[tool]:
            if key.endswith("*"):  # several files
                ids = given.get(key) if isinstance(given.get(key), list) else []
                paths = [UPLOADS.get(str(i)) for i in ids]
                if not paths or not all(paths):
                    return self.send_json({"error": "Please add the files first"}, 400)
                files[key] = paths
                continue
            path = UPLOADS.get(str(given.get(key, "")))
            if not path:
                return self.send_json({"error": "Please add all the files first"}, 400)
            files[key] = path
        job_id = uuid.uuid4().hex[:12]
        with JOBS_LOCK:
            JOBS[job_id] = {"state": "starting", "percent": 0}
        threading.Thread(
            target=converters.run_convert,
            args=(JOBS[job_id], tool, files, data.get("options") or {}, CONVERT_DIR, ENV),
            daemon=True,
        ).start()
        self.send_json({"id": job_id})

    def do_POST(self):
        try:
            if self.path.startswith("/api/upload"):
                return self.handle_upload()
            if self.path == "/api/convert":
                return self.handle_convert()
            if self.path == "/api/ai/key":
                ai_tools.save_key(self.read_json().get("key"))
                return self.send_json(ai_tools.status())
            if self.path == "/api/ai":
                data = self.read_json()
                return self.send_json({"text": ai_tools.generate(str(data.get("tool")), data.get("fields") or {})})
        except ValueError as e:
            return self.send_json({"error": str(e)}, 400)
        except Exception as e:  # noqa: BLE001
            return self.send_json({"error": str(e)}, 500)
        if not YTDLP:
            return self.send_json({"error": "yt-dlp is not installed. Run: brew install yt-dlp"}, 500)
        try:
            data = self.read_json()
            url = str(data.get("url", "")).strip()
            if not url.startswith(("http://", "https://")):
                return self.send_json({"error": "Paste a full link, starting with https://"}, 400)
            url = normalize_url(url)
            if self.path == "/api/info":
                return self.send_json(run_info(url, data.get("sizes", True) is not False))
            if self.path == "/api/channel":
                return self.send_json(run_channel(url))
            if self.path == "/api/images":
                job_id = uuid.uuid4().hex[:12]
                with JOBS_LOCK:
                    JOBS[job_id] = {"state": "starting", "percent": -1}
                threading.Thread(target=run_images_job, args=(JOBS[job_id], url), daemon=True).start()
                return self.send_json({"id": job_id})
            if self.path == "/api/download":
                quality = str(data.get("quality", "best"))
                if quality not in ("best", "audio") and not quality.isdigit():
                    return self.send_json({"error": "Bad quality"}, 400)
                job_id = uuid.uuid4().hex[:12]
                with JOBS_LOCK:
                    JOBS[job_id] = {"state": "starting", "percent": 0, "speed": "", "eta": "", "part": 1}
                threading.Thread(target=run_job, args=(job_id, url, quality), daemon=True).start()
                return self.send_json({"id": job_id})
            self.send_json({"error": "Not found"}, 404)
        except Exception as e:  # noqa: BLE001
            self.send_json({"error": str(e)}, 500)


if __name__ == "__main__":
    print(f"YouTube Downloader running at http://{HOST}:{PORT}")
    print(f"Files are saved to {OUT_DIR}")
    if not YTDLP:
        print("WARNING: yt-dlp not found. Run: brew install yt-dlp")
    shutil.rmtree(UPLOAD_DIR, ignore_errors=True)  # clear uploads from earlier runs
    try:
        httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError as e:
        if e.errno == 48:  # address already in use
            print(f"\nThe site is already running. Open http://{HOST}:{PORT}")
            print(f"(To restart it, stop the other copy first: lsof -ti tcp:{PORT} | xargs kill)")
            raise SystemExit(0)
        raise
    print("Open that address in your browser. Keep this window open; press Ctrl-C to stop.", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
