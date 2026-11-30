#!/usr/bin/env python3
"""Build the public, browser-only version of the site into dist/ (for Vercel or any static host).

Tools that need this Mac's local server (downloaders, converters, PDF and AI tools) are left out.
"""
import json
import os
import re
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
DIST = HERE / "dist"

shutil.rmtree(DIST, ignore_errors=True)
shutil.copytree(HERE / "static", DIST / "static")
html = (HERE / "index.html").read_text()
# Address of the YouTube gateway on the owner's Mac (set by ./start-public.sh as a Vercel env var).
mac = os.environ.get("MAC_BACKEND_URL", "").strip()
if mac and not re.fullmatch(r"https://[a-z0-9.-]+", mac):
    raise SystemExit(f"MAC_BACKEND_URL doesn't look like an https address: {mac!r}")
flag = (f"<script>window.STATIC_SITE = true; window.MAC_BACKEND = {json.dumps(mac)};</script>\n"
        '<script src="/static/core.js"></script>')
assert html.count('<script src="/static/core.js"></script>') == 1
(DIST / "index.html").write_text(html.replace('<script src="/static/core.js"></script>', flag))
files = sorted(p.relative_to(DIST) for p in DIST.rglob("*") if p.is_file())
print(f"Built {len(files)} files into dist/ (YouTube gateway: {mac or 'not set'}):", *files, sep="\n  ")
