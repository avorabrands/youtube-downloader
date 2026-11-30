# Everyday Toolkit

A local website with 138 free tools that run on your own Mac: video downloaders for YouTube,
Instagram, Facebook, X, Vimeo and 1,000+ sites; audio/video and image converters; PDF and
document tools; developer, CSS and text tools; and AI writing tools powered by Claude.

It only listens on this computer (127.0.0.1) and is not meant to be hosted publicly.

## Start it

```bash
./start.sh
```

Then open http://127.0.0.1:8765. The first run installs `yt-dlp`, `ffmpeg` and `gallery-dl`
with Homebrew if needed, and sets up a local Python environment for the AI tools.

Downloads go to `~/Downloads/YouTube`, converted files to `~/Downloads/YouTube/Converted`
(change with `OUT_DIR=/some/folder ./start.sh`).

## What runs where

| Tools | How |
|---|---|
| Downloaders | `yt-dlp` (videos) and `gallery-dl` (Instagram photo posts). No logins: public posts only. |
| Audio/video | `ffmpeg` |
| Images | macOS `sips`, plus `cwebp` for WebP |
| PDF, text recognition | `macos_helper.swift` (PDFKit, Vision), built automatically on first use |
| Word/HTML/EPUB to PDF | macOS `textutil` + Google Chrome (headless) |
| Developer, CSS, text | In the browser; a few load libraries from a CDN the first time |
| AI writing | Claude Opus 5.5 with your own Anthropic API key (paste it on any AI tool page; saved only on this Mac) |

## Public site (Vercel)

Live at https://youtube-downloader-theta-jade.vercel.app. Every push to `main` redeploys it.
There, the file tools run in the visitor's browser, the AI tools use the visitor's own API key,
and other sites' downloads use the Vercel functions in `api/`.

YouTube blocks Vercel's servers, so YouTube on the live site runs through this Mac:

```bash
./start-public.sh
```

This starts a YouTube-only gateway (`gateway.py`: no other tools, files or API key exposed,
2 downloads at a time, files deleted after an hour), opens a free Cloudflare tunnel, saves its
address on Vercel and redeploys. Keep the window open; Ctrl-C stops it, and the live site then
says YouTube is offline.

## Command-line version

```bash
./ytdl.sh <url> [best|1080|720|audio]
```

Only download videos you have the right to keep (your own uploads, Creative Commons, etc.).
