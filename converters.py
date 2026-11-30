"""Audio/video converters built on ffmpeg.

Each tool takes uploaded file paths plus options and returns an ffmpeg command
and the output path. run_convert() executes it and reports progress into a job dict.
"""
import json
import re
import shutil
import subprocess
from pathlib import Path

# Shown in the UI; "inputs" are the files each tool needs.
TOOLS = {
    "mp4-to-mp3": {"inputs": ["input"], "ext": "mp3"},
    "mp3-to-mp4": {"inputs": ["input"], "ext": "mp4"},
    "add-music": {"inputs": ["input", "music"], "ext": "mp4"},
    "gif-to-mp4": {"inputs": ["input"], "ext": "mp4"},
    "webp-to-mp4": {"inputs": ["input"], "ext": "mp4"},
    "mkv-to-mp4": {"inputs": ["input"], "ext": "mp4"},
    "mov-to-mp4": {"inputs": ["input"], "ext": "mp4"},
}

MP4_VIDEO = {"h264", "hevc", "av1", "mpeg4"}
MP4_AUDIO = {"aac", "mp3", "ac3", "eac3", "alac", "opus", "flac"}
H264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p"]
EVEN = "scale=trunc(iw/2)*2:trunc(ih/2)*2"  # x264 needs even width/height
COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def probe(env, path):
    """Duration (seconds, may be 0) and the first video/audio codec names."""
    ffprobe = shutil.which("ffprobe", path=env["PATH"])
    r = subprocess.run(
        [ffprobe, "-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name",
         "-of", "json", str(path)],
        capture_output=True, text=True, env=env, timeout=60,
    )
    data = json.loads(r.stdout or "{}")
    try:
        duration = float(data.get("format", {}).get("duration") or 0)
    except ValueError:
        duration = 0
    vcodec = acodec = None
    for s in data.get("streams", []):
        if s.get("codec_type") == "video" and not vcodec:
            vcodec = s.get("codec_name")
        if s.get("codec_type") == "audio" and not acodec:
            acodec = s.get("codec_name")
    return duration, vcodec, acodec


def unique_path(folder, stem, ext):
    path = folder / f"{stem}.{ext}"
    n = 1
    while path.exists():
        path = folder / f"{stem} ({n}).{ext}"
        n += 1
    return path


def build(tool, files, opts, out_dir, env):
    """Return (ffmpeg args after the binary, output path, duration used for progress)."""
    src = Path(files["input"])
    duration, vcodec, acodec = probe(env, src)
    stem = src.stem
    suffix = {"mp4-to-mp3": "", "add-music": " (with music)"}.get(tool, "")
    out = unique_path(out_dir, stem + suffix, TOOLS[tool]["ext"])
    a = ["-i", str(src)]

    if tool == "mp4-to-mp3":
        if not acodec:
            raise ValueError("This video has no sound to extract.")
        kbps = str(opts.get("bitrate", "320"))
        if kbps not in ("128", "192", "256", "320"):
            kbps = "320"
        a += ["-vn", "-c:a", "libmp3lame", "-b:a", kbps + "k"]

    elif tool == "mp3-to-mp4":
        if not acodec:
            raise ValueError("That file has no audio.")
        color = opts.get("color", "#000000")
        color = color if COLOR_RE.match(color) else "#000000"
        size = {"landscape": "1280x720", "square": "1080x1080", "vertical": "720x1280"}.get(
            opts.get("shape"), "1280x720")
        a = ["-f", "lavfi", "-i", f"color=c=0x{color[1:]}:s={size}:r=2", "-i", str(src),
             "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-tune", "stillimage",
             "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest"]

    elif tool == "add-music":
        if not vcodec:
            raise ValueError("The first file must be a video.")
        music = Path(files["music"])
        if not probe(env, music)[2]:
            raise ValueError("The music file has no audio.")
        vol = max(0, min(200, int(opts.get("volume", 100)))) / 100
        a += ["-stream_loop", "-1", "-i", str(music)]  # loop music to cover the whole video
        if opts.get("mode") == "mix" and acodec:
            a += ["-filter_complex",
                  f"[1:a]volume={vol}[m];[0:a][m]amix=inputs=2:duration=first:dropout_transition=0[a]",
                  "-map", "0:v:0", "-map", "[a]"]
        else:
            a += ["-filter_complex", f"[1:a]volume={vol}[a]", "-map", "0:v:0", "-map", "[a]"]
        a += (["-c:v", "copy"] if vcodec in MP4_VIDEO else H264 + ["-vf", EVEN])
        a += ["-c:a", "aac", "-b:a", "192k"]
        if duration:
            a += ["-t", f"{duration:.3f}"]

    elif tool in ("gif-to-mp4", "webp-to-mp4"):
        if not vcodec:
            raise ValueError("That file isn't an image ffmpeg can read.")
        a += H264 + ["-vf", EVEN, "-an"]

    elif tool in ("mkv-to-mp4", "mov-to-mp4"):
        if not vcodec:
            raise ValueError("That file has no video.")
        a += ["-map", "0:v:0", "-map", "0:a:0?"]
        if vcodec in MP4_VIDEO and (acodec is None or acodec in MP4_AUDIO):
            a += ["-c", "copy"]  # just repackage: fast and lossless
            if vcodec == "hevc":
                a += ["-tag:v", "hvc1"]  # so Apple devices play it
        else:
            a += H264 + ["-vf", EVEN, "-c:a", "aac", "-b:a", "192k"]

    else:
        raise ValueError("Unknown tool")

    return a + ["-movflags", "+faststart", str(out)] if out.suffix == ".mp4" else a + [str(out)], out, duration


def run_convert(job, tool, files, opts, out_dir, env):
    try:
        out_dir.mkdir(parents=True, exist_ok=True)
        args, out, duration = build(tool, files, opts, out_dir, env)
        ffmpeg = shutil.which("ffmpeg", path=env["PATH"])
        job.update(state="converting", percent=0 if duration else -1)
        proc = subprocess.Popen(
            [ffmpeg, "-hide_banner", "-nostdin", "-y", "-loglevel", "error", "-progress", "pipe:1", *args],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=env,
        )
        for line in proc.stdout:
            if line.startswith("out_time_us=") and duration:
                try:
                    secs = int(line.split("=", 1)[1]) / 1e6
                    job["percent"] = max(0, min(99.0, secs / duration * 100))
                except ValueError:
                    pass
        err = proc.stderr.read().strip()
        proc.wait()
        if proc.returncode == 0 and out.exists():
            job.update(state="done", percent=100, file=str(out))
        else:
            out.unlink(missing_ok=True)
            job.update(state="error", error=(err.splitlines() or ["Conversion failed"])[-1])
    except Exception as e:  # noqa: BLE001
        job.update(state="error", error=str(e))
