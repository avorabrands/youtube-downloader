"""File tools: audio/video (ffmpeg), images (macOS sips + cwebp),
PDF and text recognition (macos_helper.swift), documents to PDF (textutil + Chrome).

build() turns a tool + uploaded files + options into a list of commands, an
output path and an optional post-step. run_convert() runs them, reporting
ffmpeg progress into a job dict.
"""
import json
import os
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from urllib.parse import unquote

HERE = Path(__file__).resolve().parent
HELPER_SRC = HERE / "macos_helper.swift"
HELPER_BIN = Path.home() / "Library" / "Caches" / "youtube-downloader" / "macos_helper"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# Which uploaded files each tool needs. A key ending in * takes several files.
TOOLS = {
    # PDF & documents
    "images-to-pdf": ["inputs*"],
    "merge-pdf": ["inputs*"],
    "pdf-to-images": ["input"],
    "doc-to-pdf": ["input"],
    "image-to-text": ["input"],
    "upscale-image": ["input"],
    # audio & video converters
    "mp4-to-mp3": ["input"],
    "mp3-to-mp4": ["input"],
    "add-music": ["input", "music"],
    "gif-to-mp4": ["input"],
    "webp-to-mp4": ["input"],
    "mkv-to-mp4": ["input"],
    "mov-to-mp4": ["input"],
    # video tools
    "compress-video": ["input"],
    "video-to-gif": ["input"],
    "trim-video": ["input"],
    # image tools
    "convert-image": ["input"],
    "compress-image": ["input"],
    "resize-image": ["input"],
}

MP4_VIDEO = {"h264", "hevc", "av1", "mpeg4"}
MP4_AUDIO = {"aac", "mp3", "ac3", "eac3", "alac", "opus", "flac"}
H264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p"]
EVEN = "scale=trunc(iw/2)*2:trunc(ih/2)*2"  # x264 needs even width/height
COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
IMAGE_FORMATS = {  # our name -> sips format name (webp is written by cwebp)
    "jpg": "jpeg", "png": "png", "heic": "heic", "webp": None, "gif": "gif", "bmp": "bmp",
    "tiff": "tiff", "avif": "avif", "ico": "ico", "pdf": "pdf",
}


def helper(env):
    """Path to the compiled Swift helper, building it the first time (or after edits)."""
    if not HELPER_BIN.exists() or HELPER_BIN.stat().st_mtime < HELPER_SRC.stat().st_mtime:
        HELPER_BIN.parent.mkdir(parents=True, exist_ok=True)
        r = subprocess.run([which("swiftc", env), "-O", str(HELPER_SRC), "-o", str(HELPER_BIN)],
                           capture_output=True, text=True, env=env, timeout=600)
        if r.returncode != 0:
            raise ValueError("Couldn't build the PDF helper. Is Xcode or its command line tools installed?")
    return str(HELPER_BIN)


def chrome_pdf(env, html_path, out, workdir):
    if not Path(CHROME).exists():
        raise ValueError("Google Chrome is needed to make PDFs from documents.")
    profile = Path(workdir) / "chrome-profile"
    return [CHROME, "--headless=new", "--disable-gpu", "--no-first-run", "--no-pdf-header-footer",
            "--allow-file-access-from-files", f"--user-data-dir={profile}",
            f"--print-to-pdf={out}", Path(html_path).as_uri()]


def epub_to_html(src, workdir):
    """Unpack an EPUB and join its chapters (in reading order) into one HTML file."""
    root = Path(workdir) / "epub"
    with zipfile.ZipFile(src) as z:
        for name in z.namelist():  # extract safely (no paths outside the folder)
            target = (root / name).resolve()
            if root.resolve() in target.parents:
                z.extract(name, root)
    container = ET.parse(root / "META-INF" / "container.xml")
    opf_rel = next(e.get("full-path") for e in container.iter() if e.tag.endswith("rootfile"))
    opf_path = root / opf_rel
    opf = ET.parse(opf_path)
    items = {e.get("id"): e.get("href") for e in opf.iter() if e.tag.endswith("}item")}
    spine = [items.get(e.get("idref")) for e in opf.iter() if e.tag.endswith("itemref")]
    chapters = [(opf_path.parent / unquote(h)).resolve() for h in spine if h]
    if not chapters:
        raise ValueError("That EPUB has no readable chapters.")
    base = chapters[0].parent
    styles, bodies = set(), []
    for ch in chapters:
        if not ch.exists():
            continue
        text = ch.read_text("utf-8", errors="replace")
        styles.update(re.findall(r"<link[^>]+stylesheet[^>]*>", text, re.I))
        styles.update(re.findall(r"<style[^>]*>.*?</style>", text, re.I | re.S))
        m = re.search(r"<body[^>]*>(.*)</body>", text, re.I | re.S)
        bodies.append(m.group(1) if m else text)
    html = (f'<!doctype html><html><head><meta charset="utf-8"><base href="{base.as_uri()}/">'
            + "".join(styles) + "<style>.ch{break-before:page}img{max-width:100%}</style></head><body>"
            + "".join(f'<div class="ch">{b}</div>' for b in bodies) + "</body></html>")
    out = base / "__book.html"
    out.write_text(html, "utf-8")
    return out


def which(name, env):
    path = shutil.which(name, path=env["PATH"] + ":/opt/local/bin")
    if not path:
        raise ValueError(f"{name} is not installed on this Mac.")
    return path


def probe(env, path):
    """Duration (seconds, may be 0) and the first video/audio codec names."""
    r = subprocess.run(
        [which("ffprobe", env), "-v", "error", "-show_entries",
         "format=duration:stream=codec_type,codec_name", "-of", "json", str(path)],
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


def num(opts, key, default, lo, hi):
    try:
        return max(lo, min(hi, float(opts.get(key, default))))
    except (TypeError, ValueError):
        return default


def parse_time(value):
    """'75', '1:15', '0:01:15.5' -> seconds. Blank -> None."""
    value = str(value or "").strip()
    if not value:
        return None
    if not re.fullmatch(r"\d+(:\d{1,2}){0,2}(\.\d+)?", value):
        raise ValueError(f"Can't read the time '{value}'. Use seconds or m:ss.")
    secs = 0.0
    for part in value.split(":"):
        secs = secs * 60 + float(part)
    return secs


# ---------------------------------------------------------------- images

def image_size(env, path):
    r = subprocess.run([which("sips", env), "-g", "pixelWidth", "-g", "pixelHeight", str(path)],
                       capture_output=True, text=True, env=env, timeout=60)
    w = re.search(r"pixelWidth: (\d+)", r.stdout)
    h = re.search(r"pixelHeight: (\d+)", r.stdout)
    if not (w and h):
        raise ValueError("That file isn't an image this Mac can read.")
    return int(w.group(1)), int(h.group(1))


def image_cmds(env, src, out, fmt, quality, resize, workdir):
    """Commands writing src as fmt (jpg/png/heic/webp) with optional sips resize args."""
    sips = which("sips", env)
    if fmt == "webp":
        tmp = Path(workdir) / "step.png"
        return [[sips, "-s", "format", "png", *resize, str(src), "--out", str(tmp)],
                [which("cwebp", env), "-quiet", "-q", str(int(quality)), "-metadata", "icc",
                 str(tmp), "-o", str(out)]]
    opts = ["-s", "formatOptions", str(int(quality))] if fmt in ("jpg", "heic") else []
    return [[sips, "-s", "format", IMAGE_FORMATS[fmt], *opts, *resize, str(src), "--out", str(out)]]


def write_ico(png, out):
    """An .ico holding one PNG image (supported by every modern browser and OS)."""
    data = png.read_bytes()
    w, h = int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    header = (0).to_bytes(2, "little") + (1).to_bytes(2, "little") + (1).to_bytes(2, "little")
    entry = bytes([w % 256, h % 256, 0, 0]) + (1).to_bytes(2, "little") + (32).to_bytes(2, "little") \
        + len(data).to_bytes(4, "little") + (6 + 16).to_bytes(4, "little")
    out.write_bytes(header + entry + data)
    return out


def src_image_format(src):
    ext = src.suffix.lower().lstrip(".")
    return {"jpeg": "jpg", "heif": "heic"}.get(ext, ext) if ext in ("jpg", "jpeg", "png", "heic", "heif", "webp") else "jpg"


# ---------------------------------------------------------------- build

def zip_or_single(files, out_zip, single_out):
    """One file -> copy it to single_out; several -> zip them into out_zip. Returns the result path."""
    files = sorted(files)
    if len(files) == 1:
        shutil.copy(files[0], single_out)
        return single_out
    with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(f, f.name)
    return out_zip


def build_docs(tool, files, opts, out_dir, env, workdir):
    """PDF, document and text-recognition tools. Returns (cmds, out, 0, post)."""
    if tool == "images-to-pdf":
        srcs = [Path(p) for p in files["inputs*"]]
        # Re-save every image as PNG first, so HEIC/WebP/AVIF all work the same way.
        pngs, cmds = [], []
        for i, s in enumerate(srcs):
            png = Path(workdir) / f"{i:04d}.png"
            cmds.append([which("sips", env), "-s", "format", "png", str(s), "--out", str(png)])
            pngs.append(png)
        out = unique_path(out_dir, srcs[0].stem if len(srcs) == 1 else "images", "pdf")
        cmds.append([helper(env), "images2pdf", str(out), *map(str, pngs)])
        return cmds, out, 0, None

    if tool == "merge-pdf":
        srcs = [Path(p) for p in files["inputs*"]]
        out = unique_path(out_dir, "merged", "pdf")
        return [[helper(env), "merge", str(out), *map(str, srcs)]], out, 0, None

    src = Path(files["input"])
    if tool == "pdf-to-images":
        fmt = "jpg" if opts.get("format") == "jpg" else "png"
        dpi = str(int(num(opts, "dpi", 150, 50, 600)))
        pages = Path(workdir) / "pages"
        pages.mkdir()
        zip_out = unique_path(out_dir, src.stem + " pages", "zip")
        single = unique_path(out_dir, src.stem, fmt)
        result = {}

        def post(job):
            result["out"] = zip_or_single(list(pages.iterdir()), zip_out, single)
            job["pages"] = len(list(pages.iterdir()))
            return result["out"]
        return [[helper(env), "pdf2img", str(src), str(pages), fmt, dpi]], None, 0, post

    if tool == "image-to-text":
        out = unique_path(out_dir, src.stem + " (text)", "txt")
        png = Path(workdir) / "ocr.png"

        def post(job):
            r = subprocess.run([helper(env), "ocr", str(png)], capture_output=True, text=True, env=env, timeout=300)
            if r.returncode != 0:
                raise ValueError(r.stderr.strip() or "Text recognition failed")
            text = r.stdout.strip()
            if not text:
                raise ValueError("No text found in that image.")
            out.write_text(text + "\n", "utf-8")
            job["text"] = text
            return out
        return [[which("sips", env), "-s", "format", "png", str(src), "--out", str(png)]], None, 0, post

    if tool == "doc-to-pdf":
        ext = src.suffix.lower()
        out = unique_path(out_dir, src.stem, "pdf")
        if ext in (".html", ".htm"):
            return [chrome_pdf(env, src, out, workdir)], out, 0, None
        if ext == ".epub":
            return [chrome_pdf(env, epub_to_html(src, workdir), out, workdir)], out, 0, None
        if ext in (".doc", ".docx", ".rtf", ".odt", ".txt", ".wordml", ".webarchive"):
            html = Path(workdir) / "doc.html"
            return [[which("textutil", env), "-convert", "html", "-output", str(html), str(src)],
                    chrome_pdf(env, html, out, workdir)], out, 0, None
        raise ValueError("Supported: DOC, DOCX, RTF, ODT, TXT, HTML and EPUB files.")

    raise ValueError("Unknown tool")


def build(tool, files, opts, out_dir, env, workdir):
    """Return (commands, output path, seconds of output for ffmpeg progress[, post-step])."""
    if tool in ("images-to-pdf", "merge-pdf", "pdf-to-images", "image-to-text", "doc-to-pdf"):
        return build_docs(tool, files, opts, out_dir, env, workdir)
    src = Path(files["input"])
    stem = src.stem

    # ---- images
    if tool in ("convert-image", "compress-image", "resize-image", "upscale-image"):
        w, h = image_size(env, src)
        if tool == "convert-image":
            fmt = opts.get("format") if opts.get("format") in IMAGE_FORMATS else "jpg"
            out = unique_path(out_dir, stem, fmt)
            if fmt == "ico":
                # sips only writes square icons, so wrap a PNG (max 256 px) in an .ico ourselves
                png = Path(workdir) / "icon.png"
                resize = ["-Z", "256"] if max(w, h) > 256 else []
                return ([[which("sips", env), "-s", "format", "png", *resize, str(src), "--out", str(png)]],
                        None, 0, lambda job: write_ico(png, out))
            return image_cmds(env, src, out, fmt, 90, [], workdir), out, 0
        if tool == "upscale-image":
            factor = int(num(opts, "scale", 2, 2, 4))
            if max(w, h) * factor > 16000:
                raise ValueError("That would be bigger than 16000 px. Try a smaller scale.")
            fmt = src_image_format(src)
            out = unique_path(out_dir, f"{stem} ({factor}x)", fmt)
            return image_cmds(env, src, out, fmt, 92, ["-z", str(h * factor), str(w * factor)], workdir), out, 0
        if tool == "compress-image":
            fmt = opts.get("format") if opts.get("format") in ("jpg", "webp") else "jpg"
            quality = {"high": 82, "medium": 68, "small": 50}.get(opts.get("level"), 68)
            out = unique_path(out_dir, stem + " (compressed)", fmt)
            return image_cmds(env, src, out, fmt, quality, [], workdir), out, 0
        # resize
        if opts.get("mode") == "width":
            new_w = int(num(opts, "width", w, 16, 16000))
        else:
            new_w = int(w * num(opts, "percent", 50, 1, 400) / 100)
        new_w = max(1, new_w)
        new_h = max(1, round(h * new_w / w))
        fmt = src_image_format(src)
        out = unique_path(out_dir, f"{stem} ({new_w}x{new_h})", fmt)
        resize = ["-z", str(new_h), str(new_w)]
        return image_cmds(env, src, out, fmt, 90, resize, workdir), out, 0

    # ---- audio & video
    duration, vcodec, acodec = probe(env, src)
    ext = {"mp4-to-mp3": "mp3", "video-to-gif": "gif"}.get(tool, "mp4")
    suffix = {"add-music": " (with music)", "compress-video": " (compressed)", "trim-video": " (trimmed)"}.get(tool, "")
    out = unique_path(out_dir, stem + suffix, ext)
    a = ["-i", str(src)]
    length = duration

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
        color = color if COLOR_RE.match(str(color)) else "#000000"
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
        vol = num(opts, "volume", 100, 0, 200) / 100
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

    elif tool == "compress-video":
        if not vcodec:
            raise ValueError("That file has no video.")
        crf = {"high": "23", "medium": "27", "small": "31"}.get(opts.get("level"), "27")
        max_h = {"1080": 1080, "720": 720, "480": 480}.get(str(opts.get("height")))
        vf = f"scale=-2:'min({max_h},ih)'" if max_h else EVEN
        a += ["-map", "0:v:0", "-map", "0:a:0?", "-c:v", "libx264", "-preset", "medium", "-crf", crf,
              "-pix_fmt", "yuv420p", "-vf", vf, "-c:a", "aac", "-b:a", "128k"]

    elif tool in ("video-to-gif", "trim-video"):
        if not vcodec:
            raise ValueError("That file has no video.")
        start = parse_time(opts.get("start")) or 0
        end = parse_time(opts.get("end"))
        if duration and start >= duration:
            raise ValueError("The start time is after the end of the video.")
        end = min(end, duration) if (end and duration) else (end or duration)
        if tool == "video-to-gif":
            end = min(end or start + 5, start + 30)  # keep GIFs to 30 seconds at most
        if end and end <= start:
            raise ValueError("The end time must be after the start time.")
        if not duration:
            # e.g. animated WebP: no timestamps, so ffmpeg can't seek; take the whole thing
            start, end = 0, None
        length = (end - start) if end else 0
        a = (["-ss", f"{start:.3f}"] if start else []) + (["-t", f"{length:.3f}"] if length else []) + ["-i", str(src)]
        if tool == "video-to-gif":
            scale = "" if str(opts.get("width")) == "orig" else f"scale={int(num(opts, 'width', 480, 120, 1280))}:-1:flags=lanczos,"
            fps = int(num(opts, "fps", 12, 5, 30))
            a += ["-filter_complex",
                  f"fps={fps},{scale}split[s0][s1];"
                  "[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4",
                  "-loop", "0"]
        else:
            a += ["-map", "0:v:0", "-map", "0:a:0?"] + H264 + ["-vf", EVEN, "-c:a", "aac", "-b:a", "192k"]

    else:
        raise ValueError("Unknown tool")

    if ext == "mp4":
        a += ["-movflags", "+faststart"]
    ffmpeg = [which("ffmpeg", env), "-hide_banner", "-nostdin", "-y", "-loglevel", "error",
              "-progress", "pipe:1"]
    return [ffmpeg + a + [str(out)]], out, length


def run_convert(job, tool, files, opts, out_dir, env):
    out = None
    try:
        out_dir.mkdir(parents=True, exist_ok=True)
        paths = [p for v in files.values() for p in (v if isinstance(v, list) else [v])]
        job["input_size"] = sum(Path(p).stat().st_size for p in paths)
        with tempfile.TemporaryDirectory() as workdir:
            built = build(tool, files, opts, out_dir, env, workdir)
            cmds, out, duration = built[:3]
            post = built[3] if len(built) > 3 else None
            job.update(state="converting", percent=0 if duration else -1)
            for cmd in cmds:
                # stderr goes to a file so a chatty program (Chrome) can't fill the pipe and hang
                with tempfile.TemporaryFile("w+") as errf:
                    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=errf,
                                            text=True, env=env, cwd=workdir)
                    for line in proc.stdout:
                        if line.startswith("out_time_us=") and duration:
                            try:
                                secs = int(line.split("=", 1)[1]) / 1e6
                                job["percent"] = max(0, min(99.0, secs / duration * 100))
                            except ValueError:
                                pass
                    proc.wait()
                    errf.seek(0)
                    err = errf.read().strip()
                if proc.returncode != 0:
                    raise ValueError((err.splitlines() or ["Conversion failed"])[-1])
            if post:
                out = post(job)
        if out is None or not out.exists():
            raise ValueError("Conversion failed")
        job.update(state="done", percent=100, file=str(out), size=out.stat().st_size)
    except Exception as e:  # noqa: BLE001
        if out is not None:
            out.unlink(missing_ok=True)
        job.update(state="error", error=str(e))
