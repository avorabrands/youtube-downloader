/* Browser engines: run the file tools entirely in the visitor's browser (used on the public site).
 * Each engine: async (files, opts, progress) => { blob, name, text? }
 *   files: { input: File, music: File, "inputs*": File[] }   progress(text, pct)  pct -1 = busy
 */
(() => {
  const LIB = {
    ffmpegCore: "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd",
    pdfLib: "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js",
    pdfjs: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js",
    pdfjsWorker: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js",
    jszip: "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",
    tesseract: "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",
    mammoth: "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js",
    html2pdf: "https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.2/dist/html2pdf.bundle.min.js",
    heic2any: "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js",
  };
  const stem = (f) => f.name.replace(/\.[^.]+$/, "");
  const ext = (f) => (f.name.match(/\.([^.]+)$/) || [, ""])[1].toLowerCase();

  /* ================= ffmpeg.wasm ================= */
  let ffPromise = null, ffLog = [];
  async function blobURL(url, type) {
    const r = await fetch(url); if (!r.ok) throw new Error("Couldn't download the video engine.");
    return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type }));
  }
  function getFF(progress) {
    if (!ffPromise) ffPromise = (async () => {
      progress("Loading the video engine (about 30 MB, first time only)…", -1);
      await loadScript("/static/vendor/ffmpeg/ffmpeg.js");
      const ff = new FFmpegWASM.FFmpeg();
      ff.on("log", ({ message }) => { ffLog.push(message); if (ffLog.length > 400) ffLog.shift(); });
      await ff.load({ coreURL: await blobURL(LIB.ffmpegCore + "/ffmpeg-core.js", "text/javascript"),
        wasmURL: await blobURL(LIB.ffmpegCore + "/ffmpeg-core.wasm", "application/wasm") });
      return ff;
    })().catch((e) => { ffPromise = null; throw e; });
    return ffPromise;
  }
  async function ffWrite(ff, file, name) { await ff.writeFile(name, new Uint8Array(await file.arrayBuffer())); }
  /** Duration (s) and first video/audio codec, read from ffmpeg's own banner. */
  async function probe(ff, name) {
    ffLog = [];
    await ff.exec(["-hide_banner", "-i", name]);
    const log = ffLog.join("\n");
    const d = log.match(/Duration: (\d+):(\d+):([\d.]+)/);
    const v = log.match(/Stream #\d+:\d+.*?: Video: (\w+)/), a = log.match(/Stream #\d+:\d+.*?: Audio: (\w+)/);
    return { duration: d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0, vcodec: v ? v[1] : null, acodec: a ? a[1] : null };
  }
  /** A crashed ffmpeg.wasm can't be reused, so throw it away; the next job loads a fresh one. */
  function resetFF(ff) { try { ff.terminate(); } catch (_) { /* already gone */ } ffPromise = null; }

  async function ffRun(ff, args, outName, mime, progress, label = "Converting") {
    ffLog = [];
    let last = Date.now();
    const onProg = ({ progress: p }) => { last = Date.now(); if (p >= 0 && p <= 1) progress(`${label}… ${Math.round(p * 100)}%`, p * 100); };
    const onLog = () => { last = Date.now(); };
    ff.on("progress", onProg); ff.on("log", onLog);
    progress(label + "…", 0);
    let code, stalled = false;
    const watchdog = setInterval(() => { if (Date.now() - last > 60000) { stalled = true; resetFF(ff); } }, 5000);
    try { code = await ff.exec(args); } catch (_) { code = -1; } finally { clearInterval(watchdog); ff.off("progress", onProg); ff.off("log", onLog); }
    if (stalled) throw new Error("The conversion stopped responding. Please try again.");
    let data;
    try { data = await ff.readFile(outName); } catch (_) { data = null; }
    if (code !== 0 || !data || !data.length) {
      resetFF(ff);
      const err = ffLog.filter((l) => /error|invalid|not found|unsupported/i.test(l)).pop();
      throw new Error(err ? "Conversion failed: " + err.trim() : "Conversion failed. The file may be damaged or in a format this engine can't read.");
    }
    return new Blob([data.buffer], { type: mime });
  }

  /** Animated WebP isn't readable by this ffmpeg build, so decode it with the browser and hand over PNG frames. */
  async function webpFrames(ff, file, progress) {
    if (!("ImageDecoder" in window)) throw new Error("Animated WebP needs Chrome or Edge on the public site (or use the desktop version).");
    progress("Reading animation frames…", -1);
    const dec = new ImageDecoder({ data: file.stream(), type: "image/webp" });
    await dec.tracks.ready;
    const n = dec.tracks.selectedTrack ? dec.tracks.selectedTrack.frameCount : 1;
    let total = 0, w = 0, h = 0;
    for (let i = 0; i < n; i++) {
      const { image } = await dec.decode({ frameIndex: i });
      w = image.displayWidth; h = image.displayHeight; total += (image.duration || 100000) / 1e6;
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(image, 0, 0); image.close();
      await ff.writeFile(`f${String(i).padStart(5, "0")}.png`, new Uint8Array(await (await toBlob(cv, "image/png")).arrayBuffer()));
    }
    dec.close();
    return { count: n, fps: Math.max(1, Math.min(60, n / (total || n / 10))) };
  }
  async function clearFrames(ff, count) { for (let i = 0; i < count; i++) { try { await ff.deleteFile(`f${String(i).padStart(5, "0")}.png`); } catch (_) { /* ok */ } } }
  const MP4_V = ["h264", "hevc", "av1", "mpeg4"], MP4_A = ["aac", "mp3", "ac3", "eac3", "alac", "opus", "flac"];
  const H264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p"];
  const EVEN = "scale=trunc(iw/2)*2:trunc(ih/2)*2";
  const parseTime = (v) => {
    v = String(v || "").trim(); if (!v) return null;
    if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(v)) throw new Error(`Can't read the time "${v}". Use seconds or m:ss.`);
    return v.split(":").reduce((s, p) => s * 60 + parseFloat(p), 0);
  };

  async function videoEngine(tool, files, o, progress) {
    const ff = await getFF(progress);
    const src = files.input;
    const isWebp = ext(src) === "webp" || src.type === "image/webp";
    let inName = "in." + (ext(src) || "bin"), frames = null, info;
    if (isWebp) {
      // animated WebP: hand ffmpeg an image sequence instead
      frames = await webpFrames(ff, src, progress);
      inName = "f%05d.png";
      info = { duration: frames.count / frames.fps, vcodec: "png", acodec: null };
    } else {
      progress("Reading " + src.name + "…", -1);
      await ffWrite(ff, src, inName);
      info = await probe(ff, inName);
    }
    const input = frames ? ["-framerate", frames.fps.toFixed(3), "-i", inName] : ["-i", inName];
    let args = [...input], out, mime = "video/mp4", name;
    try {
      if (tool === "mp4-to-mp3") {
        if (!info.acodec) throw new Error("This video has no sound to extract.");
        const kbps = ["128", "192", "256", "320"].includes(String(o.bitrate)) ? o.bitrate : "320";
        out = "out.mp3"; mime = "audio/mpeg"; name = stem(src) + ".mp3";
        args.push("-vn", "-c:a", "libmp3lame", "-b:a", kbps + "k");
      } else if (tool === "mp3-to-mp4") {
        if (!info.acodec) throw new Error("That file has no audio.");
        const color = /^#[0-9a-f]{6}$/i.test(o.color || "") ? o.color : "#000000";
        const size = { square: "1080x1080", vertical: "720x1280" }[o.shape] || "1280x720";
        out = "out.mp4"; name = stem(src) + ".mp4";
        args = ["-f", "lavfi", "-i", `color=c=0x${color.slice(1)}:s=${size}:r=2`, "-i", inName, "-map", "0:v", "-map", "1:a",
          "-c:v", "libx264", "-tune", "stillimage", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest"];
      } else if (tool === "add-music") {
        if (!info.vcodec) throw new Error("The first file must be a video.");
        await ffWrite(ff, files.music, "music." + (ext(files.music) || "mp3"));
        const vol = Math.max(0, Math.min(200, +o.volume || 100)) / 100;
        out = "out.mp4"; name = stem(src) + " (with music).mp4";
        args.push("-stream_loop", "-1", "-i", "music." + (ext(files.music) || "mp3"));
        if (o.mode === "mix" && info.acodec) args.push("-filter_complex", `[1:a]volume=${vol}[m];[0:a][m]amix=inputs=2:duration=first:dropout_transition=0[a]`, "-map", "0:v:0", "-map", "[a]");
        else args.push("-filter_complex", `[1:a]volume=${vol}[a]`, "-map", "0:v:0", "-map", "[a]");
        args.push(...(MP4_V.includes(info.vcodec) ? ["-c:v", "copy"] : [...H264, "-vf", EVEN]), "-c:a", "aac", "-b:a", "192k");
        if (info.duration) args.push("-t", info.duration.toFixed(3));
      } else if (tool === "gif-to-mp4" || tool === "webp-to-mp4") {
        if (!info.vcodec) throw new Error("That file isn't an animation this engine can read.");
        out = "out.mp4"; name = stem(src) + ".mp4"; args.push(...H264, "-vf", EVEN, "-an");
      } else if (tool === "mkv-to-mp4" || tool === "mov-to-mp4") {
        if (!info.vcodec) throw new Error("That file has no video.");
        out = "out.mp4"; name = stem(src) + ".mp4"; args.push("-map", "0:v:0", "-map", "0:a:0?");
        if (MP4_V.includes(info.vcodec) && (!info.acodec || MP4_A.includes(info.acodec))) { args.push("-c", "copy"); if (info.vcodec === "hevc") args.push("-tag:v", "hvc1"); }
        else args.push(...H264, "-vf", EVEN, "-c:a", "aac", "-b:a", "192k");
      } else if (tool === "compress-video") {
        if (!info.vcodec) throw new Error("That file has no video.");
        const crf = { high: "23", medium: "27", small: "31" }[o.level] || "27";
        const maxH = { 1080: 1080, 720: 720, 480: 480 }[String(o.height)];
        out = "out.mp4"; name = stem(src) + " (compressed).mp4";
        args.push("-map", "0:v:0", "-map", "0:a:0?", "-c:v", "libx264", "-preset", "veryfast", "-crf", crf, "-pix_fmt", "yuv420p",
          "-vf", maxH ? `scale=-2:'min(${maxH},ih)'` : EVEN, "-c:a", "aac", "-b:a", "128k");
      } else if (tool === "video-to-gif" || tool === "trim-video") {
        if (!info.vcodec) throw new Error("That file has no video.");
        let start = parseTime(o.start) || 0, end = parseTime(o.end);
        if (info.duration && start >= info.duration) throw new Error("The start time is after the end of the video.");
        end = end && info.duration ? Math.min(end, info.duration) : end || info.duration || null;
        if (tool === "video-to-gif") end = Math.min(end || start + 5, start + 30);
        if (end && end <= start) throw new Error("The end time must be after the start time.");
        if (!info.duration) { start = 0; end = null; }
        const len = end ? end - start : 0;
        args = [...(start ? ["-ss", start.toFixed(3)] : []), ...(len ? ["-t", len.toFixed(3)] : []), ...input];
        if (tool === "video-to-gif") {
          const scale = String(o.width) === "orig" ? "" : `scale=${Math.max(120, Math.min(1280, +o.width || 480))}:-1:flags=lanczos,`;
          const fps = Math.max(5, Math.min(30, +o.fps || 12));
          out = "out.gif"; mime = "image/gif"; name = stem(src) + ".gif";
          args.push("-filter_complex", `fps=${fps},${scale}split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4`, "-loop", "0");
        } else {
          out = "out.mp4"; name = stem(src) + " (trimmed).mp4";
          args.push("-map", "0:v:0", "-map", "0:a:0?", ...H264, "-vf", EVEN, "-c:a", "aac", "-b:a", "192k");
        }
      }
      if (out.endsWith(".mp4")) args.push("-movflags", "+faststart");
      args.push(out);
      return { blob: await ffRun(ff, args, out, mime, progress), name };
    } finally {
      if (frames) await clearFrames(ff, frames.count);
      for (const f of [inName, "music.mp3", "music." + (files.music ? ext(files.music) : ""), "out.mp3", "out.mp4", "out.gif"]) { try { await ff.deleteFile(f); } catch (_) { /* not there */ } }
    }
  }

  /* ================= images (canvas) ================= */
  async function decode(file) {
    let blob = file;
    if (/^hei[cf]$/.test(ext(file)) || /heic|heif/.test(file.type)) {
      await loadScript(LIB.heic2any);
      const r = await heic2any({ blob: file, toType: "image/png" });
      blob = Array.isArray(r) ? r[0] : r;
    }
    try { return await loadImage(URL.createObjectURL(blob)); }
    catch (_) { throw new Error(`This browser can't open ${ext(file).toUpperCase() || "that"} images.`); }
  }
  function draw(img, w, h, whiteBg) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    if (whiteBg) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    // big reductions look better done in halves
    let src = img, sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    while (sw / 2 > w && sh / 2 > h) {
      const t = document.createElement("canvas"); t.width = Math.round(sw / 2); t.height = Math.round(sh / 2);
      const tc = t.getContext("2d"); tc.imageSmoothingQuality = "high"; tc.drawImage(src, 0, 0, t.width, t.height);
      src = t; sw = t.width; sh = t.height;
    }
    ctx.drawImage(src, 0, 0, w, h);
    return cv;
  }
  const toBlob = (cv, type, q) => new Promise((res, rej) => cv.toBlob((b) => (b && b.type === type ? res(b) : rej(new Error(`This browser can't save ${type.split("/")[1].toUpperCase()} images. Try Chrome.`))), type, q));
  function bmpBlob(cv) {
    const { width: w, height: h } = cv, d = cv.getContext("2d").getImageData(0, 0, w, h).data;
    const row = Math.ceil((w * 3) / 4) * 4, size = 54 + row * h, buf = new DataView(new ArrayBuffer(size));
    [[0, 0x4d42, 2], [2, size, 4], [10, 54, 4], [14, 40, 4], [18, w, 4], [22, h, 4], [26, 1, 2], [28, 24, 2], [34, row * h, 4]].forEach(([o, v, n]) => (n === 2 ? buf.setUint16(o, v, true) : buf.setUint32(o, v, true)));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((h - 1 - y) * w + x) * 4, o = 54 + y * row + x * 3;
      buf.setUint8(o, d[i + 2]); buf.setUint8(o + 1, d[i + 1]); buf.setUint8(o + 2, d[i]);
    }
    return new Blob([buf.buffer], { type: "image/bmp" });
  }
  async function icoBlob(cv) {
    const png = new Uint8Array(await (await toBlob(cv, "image/png")).arrayBuffer());
    const head = new DataView(new ArrayBuffer(22));
    head.setUint16(2, 1, true); head.setUint16(4, 1, true);
    head.setUint8(6, cv.width % 256); head.setUint8(7, cv.height % 256);
    head.setUint16(10, 1, true); head.setUint16(12, 32, true); head.setUint32(14, png.length, true); head.setUint32(18, 22, true);
    return new Blob([head.buffer, png], { type: "image/x-icon" });
  }
  async function encode(cv, fmt, quality, progress) {
    if (fmt === "jpg") return toBlob(cv, "image/jpeg", quality);
    if (fmt === "png") return toBlob(cv, "image/png");
    if (fmt === "webp") return toBlob(cv, "image/webp", quality);
    if (fmt === "bmp") return bmpBlob(cv);
    if (fmt === "ico") return icoBlob(cv);
    if (fmt === "gif") {
      const ff = await getFF(progress);
      await ff.writeFile("img.png", new Uint8Array(await (await toBlob(cv, "image/png")).arrayBuffer()));
      try { return await ffRun(ff, ["-i", "img.png", "-filter_complex", "split[a][b];[a]palettegen[p];[b][p]paletteuse", "out.gif"], "out.gif", "image/gif", progress, "Saving GIF"); }
      finally { for (const f of ["img.png", "out.gif"]) { try { await ff.deleteFile(f); } catch (_) { /* ok */ } } }
    }
    throw new Error(`${fmt.toUpperCase()} output needs the desktop version.`);
  }
  const imgFmt = (f) => ({ jpeg: "jpg", jpg: "jpg", png: "png", webp: "webp", gif: "png", bmp: "bmp" }[ext(f)] || "png");

  async function imageEngine(tool, files, o, progress) {
    const src = files.input;
    progress("Opening image…", -1);
    const img = await decode(src), w = img.naturalWidth, h = img.naturalHeight;
    if (tool === "convert-image") {
      const fmt = o.format || "jpg";
      let tw = w, th = h;
      if (fmt === "ico" && Math.max(w, h) > 256) { const k = 256 / Math.max(w, h); tw = Math.round(w * k); th = Math.round(h * k); }
      const cv = draw(img, tw, th, fmt === "jpg" || fmt === "bmp");
      return { blob: await encode(cv, fmt, 0.9, progress), name: `${stem(src)}.${fmt}` };
    }
    if (tool === "compress-image") {
      const fmt = o.format === "webp" ? "webp" : "jpg", q = { high: 0.82, medium: 0.68, small: 0.5 }[o.level] || 0.68;
      return { blob: await encode(draw(img, w, h, fmt === "jpg"), fmt, q), name: `${stem(src)} (compressed).${fmt}` };
    }
    if (tool === "resize-image" || tool === "upscale-image") {
      let nw = tool === "upscale-image" ? w * (+o.scale || 2) : o.mode === "width" ? +o.width || w : Math.round(w * (+o.percent || 50) / 100);
      nw = Math.max(1, Math.min(16000, Math.round(nw)));
      const nh = Math.max(1, Math.round(h * nw / w));
      if (nw * nh > 268e6) throw new Error("That would be too big for the browser. Try a smaller size.");
      const fmt = imgFmt(src);
      return { blob: await encode(draw(img, nw, nh, fmt === "jpg" || fmt === "bmp"), fmt, 0.92), name: `${stem(src)} (${tool === "upscale-image" ? (o.scale || 2) + "x" : nw + "x" + nh}).${fmt}` };
    }
    throw new Error("Unknown image tool");
  }

  /* ================= PDF & documents ================= */
  async function imagesToPdf(files, o, progress) {
    await loadScript(LIB.pdfLib);
    const pdf = await PDFLib.PDFDocument.create(), list = files["inputs*"];
    for (let i = 0; i < list.length; i++) {
      progress(`Adding page ${i + 1} of ${list.length}…`, (i / list.length) * 100);
      const img = await decode(list[i]), cv = draw(img, img.naturalWidth, img.naturalHeight, true);
      const jpg = await pdf.embedJpg(new Uint8Array(await (await toBlob(cv, "image/jpeg", 0.92)).arrayBuffer()));
      const page = pdf.addPage([cv.width * 0.75, cv.height * 0.75]);
      page.drawImage(jpg, { x: 0, y: 0, width: cv.width * 0.75, height: cv.height * 0.75 });
    }
    return { blob: new Blob([await pdf.save()], { type: "application/pdf" }), name: (list.length === 1 ? stem(list[0]) : "images") + ".pdf" };
  }
  async function mergePdf(files, o, progress) {
    await loadScript(LIB.pdfLib);
    const out = await PDFLib.PDFDocument.create(), list = files["inputs*"];
    for (let i = 0; i < list.length; i++) {
      progress(`Adding ${list[i].name}…`, (i / list.length) * 100);
      let src;
      try { src = await PDFLib.PDFDocument.load(await list[i].arrayBuffer()); }
      catch (e) { throw new Error(/encrypt/i.test(e.message) ? `${list[i].name} is password protected.` : `Couldn't read ${list[i].name}.`); }
      (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
    }
    return { blob: new Blob([await out.save()], { type: "application/pdf" }), name: "merged.pdf" };
  }
  async function pdfjs() {
    await loadScript(LIB.pdfjs);
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) pdfjsLib.GlobalWorkerOptions.workerSrc = await blobURL(LIB.pdfjsWorker, "text/javascript");
    return pdfjsLib;
  }
  async function pdfToImages(files, o, progress) {
    const lib = await pdfjs();
    let doc;
    try { doc = await lib.getDocument({ data: await files.input.arrayBuffer() }).promise; }
    catch (e) { throw new Error(e.name === "PasswordException" ? "That PDF is password protected." : "Couldn't read that PDF."); }
    const fmt = o.format === "jpg" ? "jpg" : "png", scale = (+o.dpi || 150) / 72, pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      progress(`Rendering page ${i} of ${doc.numPages}…`, ((i - 1) / doc.numPages) * 100);
      const page = await doc.getPage(i), vp = page.getViewport({ scale });
      const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      pages.push(await toBlob(cv, fmt === "jpg" ? "image/jpeg" : "image/png", 0.9));
    }
    if (pages.length === 1) return { blob: pages[0], name: `${stem(files.input)}.${fmt}`, pages: 1 };
    await loadScript(LIB.jszip);
    const zip = new JSZip(), pad = String(pages.length).length;
    pages.forEach((b, i) => zip.file(`page-${String(i + 1).padStart(pad, "0")}.${fmt}`, b));
    return { blob: await zip.generateAsync({ type: "blob" }), name: `${stem(files.input)} pages.zip`, pages: pages.length };
  }
  async function ocr(files, o, progress) {
    await loadScript(LIB.tesseract);
    progress("Loading text recognition (first time takes a moment)…", -1);
    const worker = await Tesseract.createWorker("eng", 1, {
      logger: (m) => { if (m.status === "recognizing text") progress(`Reading text… ${Math.round(m.progress * 100)}%`, m.progress * 100); },
    });
    try {
      const img = await decode(files.input), cv = draw(img, img.naturalWidth, img.naturalHeight, true);
      const { data } = await worker.recognize(cv);
      const text = (data.text || "").trim();
      if (!text) throw new Error("No text found in that image.");
      return { blob: new Blob([text + "\n"], { type: "text/plain" }), name: `${stem(files.input)} (text).txt`, text };
    } finally { await worker.terminate(); }
  }
  async function htmlToPdf(html, name, progress, baseResolver) {
    await loadScript(LIB.html2pdf);
    progress("Laying out pages…", -1);
    // The wrapper keeps the page out of sight; the content itself must have no off-screen position,
    // because the PDF library copies the element's own styles when it takes its snapshot.
    const wrap = document.createElement("div");
    wrap.style.cssText = "position:fixed;left:-10000px;top:0";
    const page = document.createElement("div");
    page.style.cssText = "width:718px;background:#fff;color:#111;font:15px/1.6 Georgia,serif";
    page.innerHTML = html;
    page.querySelectorAll("script,iframe,object,embed").forEach((n) => n.remove());
    if (baseResolver) await baseResolver(page);
    wrap.append(page); document.body.append(wrap);
    try {
      const blob = await html2pdf().set({ margin: 15, filename: name, image: { type: "jpeg", quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }, pagebreak: { mode: ["css", "legacy"], before: ".ch" } }).from(page).outputPdf("blob");
      return { blob, name };
    } finally { wrap.remove(); }
  }
  async function docToPdf(files, o, progress) {
    const f = files.input, e = ext(f), name = stem(f) + ".pdf";
    if (e === "docx") {
      await loadScript(LIB.mammoth);
      progress("Reading the document…", -1);
      const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
      return htmlToPdf(r.value, name, progress);
    }
    if (e === "html" || e === "htm") return htmlToPdf(await f.text(), name, progress);
    if (e === "txt") return htmlToPdf(`<pre style="white-space:pre-wrap;font:14px/1.5 Menlo,monospace">${esc(await f.text())}</pre>`, name, progress);
    if (e === "epub") {
      await loadScript(LIB.jszip);
      progress("Opening the book…", -1);
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      const container = await zip.file("META-INF/container.xml").async("text");
      const opfPath = container.match(/full-path="([^"]+)"/)[1], dir = opfPath.replace(/[^/]*$/, "");
      const opf = new DOMParser().parseFromString(await zip.file(opfPath).async("text"), "application/xml");
      const items = {}; opf.querySelectorAll("manifest > item").forEach((it) => (items[it.getAttribute("id")] = it.getAttribute("href")));
      const norm = (p) => p.split("/").reduce((a, s) => (s === ".." ? a.slice(0, -1) : s && s !== "." ? [...a, s] : a), []).join("/");
      let html = "";
      for (const ref of opf.querySelectorAll("spine > itemref")) {
        const href = items[ref.getAttribute("idref")]; if (!href) continue;
        const path = norm(dir + decodeURIComponent(href)), file = zip.file(path); if (!file) continue;
        const doc = new DOMParser().parseFromString(await file.async("text"), "text/html");
        for (const img of doc.querySelectorAll("img, image")) {
          const attr = img.tagName.toLowerCase() === "image" ? "xlink:href" : "src";
          const p = norm(path.replace(/[^/]*$/, "") + decodeURIComponent(img.getAttribute(attr) || ""));
          const data = zip.file(p); if (data) img.setAttribute(attr, URL.createObjectURL(await data.async("blob")));
        }
        html += `<div class="ch">${doc.body ? doc.body.innerHTML : ""}</div>`;
      }
      if (!html) throw new Error("That EPUB has no readable chapters.");
      return htmlToPdf(`<style>img{max-width:100%}</style>${html}`, name, progress);
    }
    throw new Error(e === "doc" || e === "rtf" || e === "odt"
      ? `.${e} files need the desktop version. Save it as .docx first, then try again.`
      : "Supported here: DOCX, HTML, TXT and EPUB.");
  }

  window.ENGINES = {};
  ["mp4-to-mp3", "mp3-to-mp4", "add-music", "gif-to-mp4", "webp-to-mp4", "mkv-to-mp4", "mov-to-mp4", "compress-video", "video-to-gif", "trim-video"]
    .forEach((t) => (ENGINES[t] = (f, o, p) => videoEngine(t, f, o, p)));
  ["convert-image", "compress-image", "resize-image", "upscale-image"].forEach((t) => (ENGINES[t] = (f, o, p) => imageEngine(t, f, o, p)));
  Object.assign(ENGINES, { "images-to-pdf": imagesToPdf, "merge-pdf": mergePdf, "pdf-to-images": pdfToImages, "image-to-text": ocr, "doc-to-pdf": docToPdf });
})();
