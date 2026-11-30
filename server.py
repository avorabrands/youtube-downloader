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
from urllib.parse import parse_qs, quote, urlparse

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


def run_info(url):
    out = subprocess.run(
        [YTDLP, "-J", "--no-playlist", "--no-warnings", "--", url],
        capture_output=True, text=True, env=ENV, timeout=90,
    )
    if out.returncode != 0:
        raise RuntimeError((out.stderr.strip().splitlines() or ["Could not read that link"])[-1])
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
        "sizes": estimate_sizes(out.stdout, heights, duration),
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
    tmpl = str(OUT_DIR / "%(title)s [%(height)sp].%(ext)s")
    base = [YTDLP, "--no-playlist", "--newline", "--progress",
            "--progress-template", "download:PROG %(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s",
            "--print", "after_move:FILE %(filepath)s"]
    if quality == "audio":
        return base + ["-x", "--audio-format", "mp3", "--audio-quality", "0",
                       "-o", str(OUT_DIR / "%(title)s.%(ext)s"), "--", url]
    return base + format_args(quality) + ["--merge-output-format", "mp4", "-o", tmpl, "--", url]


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
            job.update(state="error", error=last_err or "Download failed")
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

    def read_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path in ("/", "/index.html"):
            body = (HERE / "index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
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
        for key in converters.TOOLS[tool]["inputs"]:
            path = UPLOADS.get(str((data.get("files") or {}).get(key, "")))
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
        except Exception as e:  # noqa: BLE001
            return self.send_json({"error": str(e)}, 500)
        if not YTDLP:
            return self.send_json({"error": "yt-dlp is not installed. Run: brew install yt-dlp"}, 500)
        try:
            data = self.read_json()
            url = str(data.get("url", "")).strip()
            if not url.startswith(("http://", "https://")):
                return self.send_json({"error": "Paste a full video link (https://…)"}, 400)
            if self.path == "/api/info":
                return self.send_json(run_info(url))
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
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
