#!/usr/bin/env python3
"""Public gateway: lets the live (Vercel) site download YouTube videos through this Mac.

Only YouTube is allowed, nothing else from the desktop server is exposed (no file
conversions, no AI key, no access to your files). Visitors' downloads go to a temporary
folder and are deleted after an hour. Run it with ./start-public.sh, not directly.
"""
import json
import os
import re
import shutil
import tempfile
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

import server  # reuse the desktop downloader (yt-dlp + ffmpeg)

HOST, PORT = "127.0.0.1", 8766
TMP = (Path(tempfile.gettempdir()) / "toolkit-gateway").resolve()  # resolved: macOS /var is a symlink
server.OUT_DIR = TMP  # visitors' files never go to ~/Downloads
MAX_ACTIVE = 2                      # downloads running at once
PER_IP = (30, 600)                  # at most 30 requests per visitor per 10 minutes
KEEP_SECONDS = 3600                 # finished files are deleted after an hour
ALLOWED_ORIGINS = re.compile(r"^https://(youtube-downloader-theta-jade|youtube-downloader-[a-z0-9]+-avora-8767)\.vercel\.app$")
YOUTUBE = re.compile(r"^https://((www|m|music)\.)?(youtube\.com|youtu\.be)/", re.I)

hits = {}
hits_lock = threading.Lock()


def allowed(ip):
    now, (limit, window) = time.time(), PER_IP
    with hits_lock:
        recent = [t for t in hits.get(ip, []) if now - t < window]
        recent.append(now)
        hits[ip] = recent
        return len(recent) <= limit


def active_jobs():
    return sum(1 for j in server.JOBS.values() if j.get("state") in ("starting", "downloading", "processing"))


def cleanup_loop():
    while True:
        cutoff = time.time() - KEEP_SECONDS
        for p in TMP.glob("*"):
            try:
                if p.stat().st_mtime < cutoff:
                    p.unlink() if p.is_file() else shutil.rmtree(p, ignore_errors=True)
            except OSError:
                pass
        for jid, j in list(server.JOBS.items()):
            if j.get("finished", time.time()) < cutoff:
                server.JOBS.pop(jid, None)
        time.sleep(300)


class Gateway(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def cors(self):
        origin = self.headers.get("Origin", "")
        if ALLOWED_ORIGINS.match(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def send_json(self, data, code=200):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def client_ip(self):
        return self.headers.get("CF-Connecting-IP") or self.client_address[0]

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.end_headers()

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path == "/health":
            return self.send_json({"ok": True, "busy": active_jobs() >= MAX_ACTIVE})
        if u.path == "/api/status":
            job = server.JOBS.get(q.get("id", [""])[0])
            if not job:
                return self.send_json({"error": "Unknown download"}, 404)
            if job.get("state") in ("done", "error") and "finished" not in job:
                job["finished"] = time.time()
            data = {k: v for k, v in job.items() if k != "file"}
            data["filename"] = Path(job["file"]).name if job.get("file") else None
            return self.send_json(data)
        if u.path == "/api/file":
            job = server.JOBS.get(q.get("id", [""])[0])
            if not job or job.get("state") != "done":
                return self.send_json({"error": "Not ready"}, 404)
            path = Path(job["file"])
            if not path.exists() or TMP not in path.resolve().parents:
                return self.send_json({"error": "This file has expired. Download it again."}, 410)
            self.send_response(200)
            self.cors()
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("Content-Length", str(path.stat().st_size))
            self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{quote(path.name)}")
            self.end_headers()
            with path.open("rb") as f:
                shutil.copyfileobj(f, self.wfile)
            return None
        return self.send_json({"error": "Not found"}, 404)

    def do_POST(self):
        if not allowed(self.client_ip()):
            return self.send_json({"error": "Too many requests. Please wait a few minutes."}, 429)
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 10000:
                return self.send_json({"error": "Request too large"}, 413)
            data = json.loads(self.rfile.read(n) or b"{}")
            url = str(data.get("url", "")).strip()
            if not YOUTUBE.match(url):
                return self.send_json({"error": "Only YouTube links go through this connection."}, 400)
            if self.path == "/api/info":
                return self.send_json(server.run_info(url, data.get("sizes", True) is not False))
            if self.path == "/api/channel":
                return self.send_json(server.run_channel(url))
            if self.path == "/api/download":
                quality = str(data.get("quality", "best"))
                if quality not in ("best", "audio") and not quality.isdigit():
                    return self.send_json({"error": "Bad quality"}, 400)
                if active_jobs() >= MAX_ACTIVE:
                    return self.send_json({"error": "The downloader is busy with other downloads. Try again in a minute."}, 429)
                job_id = uuid.uuid4().hex
                with server.JOBS_LOCK:
                    server.JOBS[job_id] = {"state": "starting", "percent": 0, "speed": "", "eta": "", "part": 1}
                threading.Thread(target=server.run_job, args=(job_id, url, quality), daemon=True).start()
                return self.send_json({"id": job_id})
            return self.send_json({"error": "Not found"}, 404)
        except Exception as e:  # noqa: BLE001
            return self.send_json({"error": str(e)[:300]}, 500)


if __name__ == "__main__":
    shutil.rmtree(TMP, ignore_errors=True)
    TMP.mkdir(parents=True, exist_ok=True)
    threading.Thread(target=cleanup_loop, daemon=True).start()
    print(f"YouTube gateway on http://{HOST}:{PORT} (YouTube only, temp files in {TMP})", flush=True)
    ThreadingHTTPServer((HOST, PORT), Gateway).serve_forever()
