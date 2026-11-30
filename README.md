# YouTube Downloader

A small local website for downloading YouTube videos at any available resolution
(144p up to 4K/8K) or as MP3 audio, with an estimated file size for each choice.

It also has audio/video converters (all done locally with ffmpeg):
MP4 → MP3, MP3 → MP4, Add music to video, GIF → MP4, MKV → MP4, MOV → MP4, WebP → MP4.
Converted files go to `~/Downloads/YouTube/Converted`.

Runs on your own computer only (127.0.0.1). It is not meant to be hosted publicly.

## Setup (macOS)

```bash
brew install yt-dlp ffmpeg
```

## Run the website

```bash
python3 server.py
```

Open http://127.0.0.1:8765, paste a link, pick a quality, and download.
Files are saved to `~/Downloads/YouTube` (change with `OUT_DIR=/some/folder python3 server.py`).

## Command-line version

```bash
./ytdl.sh <url>          # lists resolutions and asks
./ytdl.sh <url> best     # highest quality
./ytdl.sh <url> 1080     # 1080p or the next best below
./ytdl.sh <url> audio    # mp3
```

Only download videos you have the right to keep (your own uploads, Creative Commons, etc.).
