#!/usr/bin/env python3
"""Build the public, browser-only version of the site into dist/ (for Vercel or any static host).

Tools that need this Mac's local server (downloaders, converters, PDF and AI tools) are left out.
"""
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
DIST = HERE / "dist"

shutil.rmtree(DIST, ignore_errors=True)
shutil.copytree(HERE / "static", DIST / "static")
html = (HERE / "index.html").read_text()
flag = '<script>window.STATIC_SITE = true;</script>\n<script src="/static/core.js"></script>'
assert html.count('<script src="/static/core.js"></script>') == 1
(DIST / "index.html").write_text(html.replace('<script src="/static/core.js"></script>', flag))
files = sorted(p.relative_to(DIST) for p in DIST.rglob("*") if p.is_file())
print(f"Built {len(files)} files into dist/:", *files, sep="\n  ")
