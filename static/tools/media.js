/* Audio/video, image and PDF/document tools. */
(() => {
  const VIDEO = "video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v";
  const AUDIO = "audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac";
  const IMAGES = "image/*,.heic,.heif,.avif,.svg";
  const one = (label, accept) => [{ key: "input", label, accept }];

  /* ================= Audio & Video ================= */
  fileTool({ id: "mp4-to-mp3", cat: "av", icon: "MP3", name: "MP4 to MP3", server: "mp4-to-mp3",
    desc: "Pull the soundtrack out of any video and save it as an MP3.", inputs: one("Video file", VIDEO),
    options: [{ type: "radio", name: "bitrate", label: "MP3 quality", def: "320",
      items: [["320", "320 kbps <small>best</small>"], ["256", "256 kbps"], ["192", "192 kbps"], ["128", "128 kbps <small>smallest</small>"]] }] });
  fileTool({ id: "mp3-to-mp4", cat: "av", icon: "MP4", name: "MP3 to MP4", server: "mp3-to-mp4",
    desc: "Turn audio into a video with a solid color background, for sites that only accept video.",
    inputs: one("Audio file", AUDIO),
    options: [{ type: "color", name: "color", label: "Background color", def: "#000000", swatches: ["#000000", "#ffffff", "#e5322d", "#1d4ed8", "#16a34a", "#7c3aed"] },
      { type: "radio", name: "shape", label: "Video shape", def: "landscape", items: [["landscape", "Landscape <small>16:9</small>"], ["square", "Square <small>1:1</small>"], ["vertical", "Vertical <small>9:16</small>"]] }] });
  fileTool({ id: "add-music-to-video", cat: "av", icon: "♫", name: "Add Music to Video", server: "add-music",
    desc: "Put your own song under a video. Replace the original sound or mix both.",
    inputs: [{ key: "input", label: "Video file", accept: VIDEO }, { key: "music", label: "Music file (MP3, M4A, WAV…)", accept: AUDIO }],
    options: [{ type: "radio", name: "mode", label: "Original video sound", def: "replace", items: [["replace", "Replace with music"], ["mix", "Keep it and mix in music"]] },
      { type: "range", name: "volume", label: "Music volume", min: 0, max: 200, def: 100, unit: "%", hint: "Music loops if shorter than the video and stops where the video ends. Need a track? Try “Download Copyright Free Music” in YouTube tools." }] });
  fileTool({ id: "gif-to-mp4", cat: "av", icon: "GIF", name: "GIF to MP4", server: "gif-to-mp4",
    desc: "Turn an animated GIF into a much smaller, smoother MP4 video.", inputs: one("GIF file", ".gif,image/gif") });
  fileTool({ id: "mkv-to-mp4", cat: "av", icon: "MKV", name: "MKV to MP4", server: "mkv-to-mp4",
    desc: "Make MKV videos play on phones, browsers and editors. Usually instant, with no quality loss.", inputs: one("MKV file", ".mkv,video/x-matroska") });
  fileTool({ id: "mov-to-mp4", cat: "av", icon: "MOV", name: "MOV to MP4", server: "mov-to-mp4",
    desc: "Convert iPhone and QuickTime MOV videos to MP4 that plays everywhere.", inputs: one("MOV file", ".mov,video/quicktime") });
  fileTool({ id: "webp-to-mp4", cat: "av", icon: "WEBP", name: "WebP to MP4", server: "webp-to-mp4",
    desc: "Turn an animated WebP image into an MP4 video that's easy to share.", inputs: one("Animated WebP file", ".webp,image/webp") });
  fileTool({ id: "compress-video", cat: "av", icon: "⇲", name: "Video Compressor", server: "compress-video",
    desc: "Shrink big videos for email, WhatsApp or uploads while keeping them watchable.", inputs: one("Video file", VIDEO),
    options: [{ type: "radio", name: "level", label: "Quality", def: "medium", items: [["high", "High <small>bigger</small>"], ["medium", "Balanced"], ["small", "Smallest file"]] },
      { type: "radio", name: "height", label: "Maximum size", def: "keep", items: [["keep", "Keep original"], ["1080", "1080p"], ["720", "720p"], ["480", "480p"]] }] });
  fileTool({ id: "video-to-gif", cat: "av", icon: "→GIF", name: "Video to GIF", server: "video-to-gif",
    desc: "Turn a short part of a video into a looping GIF (up to 30 seconds).", inputs: one("Video file", VIDEO),
    options: [{ type: "text", name: "start", label: "Start at", def: "0", placeholder: "0 or 1:05" },
      { type: "text", name: "end", label: "End at", def: "5", placeholder: "5 or 1:12", hint: "Seconds or minutes:seconds." },
      { type: "radio", name: "width", label: "Width", def: "480", items: [["320", "320 px"], ["480", "480 px"], ["640", "640 px"], ["800", "800 px"]] },
      { type: "radio", name: "fps", label: "Smoothness", def: "12", items: [["8", "8 fps <small>smallest</small>"], ["12", "12 fps"], ["20", "20 fps"], ["25", "25 fps <small>smoothest</small>"]] }] });
  fileTool({ id: "trim-video", cat: "av", icon: "✂", name: "Trim Video", server: "trim-video",
    desc: "Cut a video down to just the part you want.", inputs: one("Video file", VIDEO),
    options: [{ type: "text", name: "start", label: "Start at", def: "0", placeholder: "0 or 1:05" },
      { type: "text", name: "end", label: "End at", def: "", placeholder: "leave blank for the end", hint: "Seconds or minutes:seconds, e.g. 1:30." }] });

  /* ================= Image: format converters (server, via macOS) ================= */
  const conv = (id, from, to, accept, extra = {}) => fileTool({
    id, cat: extra.cat || "image", icon: to.toUpperCase(), name: `${from} to ${to.toUpperCase()}`, server: "convert-image",
    desc: extra.desc || `Convert ${from} images to ${to.toUpperCase()}.`, inputs: one(`${from} image`, accept), fixed: { format: to }, keywords: extra.keywords });
  conv("jpg-to-png", "JPG", "png", ".jpg,.jpeg,image/jpeg", { desc: "Convert JPG photos to lossless PNG." });
  conv("jpg-to-webp", "JPG", "webp", ".jpg,.jpeg,image/jpeg", { desc: "Make JPG images smaller for the web with WebP." });
  conv("png-to-jpg", "PNG", "jpg", ".png,image/png", { desc: "Convert PNG images to smaller JPG files (transparent areas turn white)." });
  conv("png-to-webp", "PNG", "webp", ".png,image/png", { desc: "Shrink PNG images with WebP, keeping transparency." });
  conv("png-to-ico", "PNG", "ico", ".png,image/png", { desc: "Make a favicon (.ico) from a PNG. Larger images are scaled to 256 px.", keywords: "favicon" });
  conv("webp-to-jpg", "WebP", "jpg", ".webp,image/webp");
  conv("webp-to-png", "WebP", "png", ".webp,image/webp");
  conv("heic-to-jpg", "HEIC", "jpg", ".heic,.heif,image/heic", { desc: "Open iPhone photos anywhere by converting HEIC to JPG.", keywords: "iphone" });
  conv("heic-to-png", "HEIC", "png", ".heic,.heif,image/heic", { keywords: "iphone" });
  conv("avif-to-jpg", "AVIF", "jpg", ".avif,image/avif");
  conv("avif-to-png", "AVIF", "png", ".avif,image/avif");
  conv("svg-to-png", "SVG", "png", ".svg,image/svg+xml", { desc: "Turn SVG vector files into PNG images." });
  fileTool({ id: "webp-to-gif", cat: "image", icon: "GIF", name: "WebP to GIF", server: "video-to-gif",
    desc: "Convert animated (or still) WebP images to GIF.", inputs: one("WebP file", ".webp,image/webp"),
    fixed: { start: "0", end: "30", width: "orig" },
    options: [{ type: "radio", name: "fps", label: "Smoothness", def: "12", items: [["8", "8 fps"], ["12", "12 fps"], ["20", "20 fps"], ["25", "25 fps"]] }] });
  fileTool({ id: "image-converter", cat: "image", icon: "⇄", name: "Image Converter", server: "convert-image",
    desc: "Convert between JPG, PNG, WebP, HEIC, AVIF, GIF, TIFF, BMP and ICO.", inputs: one("Image", IMAGES),
    options: [{ type: "radio", name: "format", label: "Convert to", def: "jpg",
      items: ["jpg", "png", "webp", "heic", "avif", "gif", "tiff", "bmp", "ico"].filter((f) => !STATIC_SITE || !["heic", "avif", "tiff"].includes(f)).map((f) => [f, f.toUpperCase()]) }] });
  fileTool({ id: "image-compressor", cat: "image", icon: "⇲", name: "Image Compressor", server: "compress-image",
    desc: "Make photos much smaller with little visible difference.", inputs: one("Image", IMAGES),
    options: [{ type: "radio", name: "format", label: "Save as", def: "jpg", items: [["jpg", "JPG <small>works everywhere</small>"], ["webp", "WebP <small>smallest</small>"]] },
      { type: "radio", name: "level", label: "Compression", def: "medium", items: [["high", "Light"], ["medium", "Balanced"], ["small", "Strong"]] }] });
  fileTool({ id: "image-resizer", cat: "image", icon: "↔", name: "Image Resizer", server: "resize-image",
    desc: "Resize an image by percentage or to an exact width (height follows).", inputs: one("Image", IMAGES),
    options: [{ type: "radio", name: "mode", label: "Resize by", def: "percent", items: [["percent", "Percentage"], ["width", "Exact width"]] },
      { type: "range", name: "percent", label: "Percentage", min: 5, max: 200, def: 50, unit: "%" },
      { type: "number", name: "width", label: "Width (used with “Exact width”)", def: 1080, min: 16, max: 16000, unit: "px" }] });
  fileTool({ id: "image-upscaler", cat: "image", icon: "2×", name: "Image Upscaler", server: "upscale-image",
    desc: "Enlarge images 2×, 3× or 4× with high-quality smoothing.", inputs: one("Image", IMAGES),
    options: [{ type: "radio", name: "scale", label: "Enlarge", def: "2", items: [["2", "2×"], ["3", "3×"], ["4", "4×"]] }],
    note: "This uses high-quality resampling, not AI, so it makes images bigger without inventing new detail." });

  /* ================= Image: browser-side editors ================= */
  imageTool({ id: "pixelate-image", cat: "image", icon: "▦", name: "Pixelate Image", suffix: "-pixelated",
    desc: "Turn a picture into pixel art, or blur out faces and details.",
    options: [{ type: "range", name: "size", label: "Pixel size", min: 2, max: 80, def: 12, unit: " px" }],
    apply(img, o, cv) {
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const ctx = cv.getContext("2d"), s = Math.max(1, o.size);
      const sw = Math.max(1, Math.ceil(cv.width / s)), sh = Math.max(1, Math.ceil(cv.height / s));
      const tmp = document.createElement("canvas"); tmp.width = sw; tmp.height = sh;
      tmp.getContext("2d").drawImage(img, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(tmp, 0, 0, sw, sh, 0, 0, cv.width, cv.height);
    } });
  imageTool({ id: "image-color-inverter", cat: "image", icon: "◐", name: "Image Color Inverter", suffix: "-inverted",
    desc: "Invert colors to make a negative, or turn images black and white.",
    options: [{ type: "radio", name: "effect", label: "Effect", def: "invert", items: [["invert", "Invert colors"], ["gray", "Black & white"], ["sepia", "Sepia"], ["both", "Invert + B&W"]] }],
    apply(img, o, cv) {
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const ctx = cv.getContext("2d");
      ctx.filter = { invert: "invert(1)", gray: "grayscale(1)", sepia: "sepia(1)", both: "invert(1) grayscale(1)" }[o.effect];
      ctx.drawImage(img, 0, 0); ctx.filter = "none";
    } });

  tool({ id: "image-cropper", cat: "image", icon: "⌗", name: "Image Cropper",
    desc: "Crop images by dragging a box, with presets for square, 16:9, stories and more.",
    render(root) {
      root.innerHTML = `<div class="card"><div class="drops"></div>
        <div class="label">Shape</div><div class="options">${[["free", "Free"], ["1", "Square 1:1"], ["1.7778", "16:9"], ["0.5625", "9:16 Story"], ["0.8", "4:5 Post"], ["1.3333", "4:3"], ["3", "3:1 Header"]].map(([v, l], i) =>
          `<label class="opt"><input type="radio" name="ar" value="${v}" ${i ? "" : "checked"}><span>${l}</span></label>`).join("")}</div>
        <div class="label">Drag on the image to choose the area</div>
        <div class="preview" style="position:relative;user-select:none;touch-action:none"><canvas class="view"></canvas></div>
        <div class="meta dims" style="margin-top:6px"></div>
        <div class="actions"><button class="save-c" disabled>Save cropped image</button></div></div>`;
      const view = $(".view", root), ctx = view.getContext("2d");
      let img = null, file = null, sel = null, drag = null;
      const ar = () => { const v = $("input[name=ar]:checked", root).value; return v === "free" ? null : +v; };
      const draw = () => {
        if (!img) return;
        ctx.drawImage(img, 0, 0, view.width, view.height);
        if (!sel) return;
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(0, 0, view.width, sel.y); ctx.fillRect(0, sel.y + sel.h, view.width, view.height - sel.y - sel.h);
        ctx.fillRect(0, sel.y, sel.x, sel.h); ctx.fillRect(sel.x + sel.w, sel.y, view.width - sel.x - sel.w, sel.h);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(sel.x, sel.y, sel.w, sel.h);
        const k = img.naturalWidth / view.width;
        $(".dims", root).textContent = `Crop: ${Math.round(sel.w * k)} × ${Math.round(sel.h * k)} px`;
      };
      const fit = (x0, y0, x1, y1) => {
        let w = Math.abs(x1 - x0), hh = Math.abs(y1 - y0);
        const r = ar(); if (r) { if (w / hh > r) w = hh * r; else hh = w / r; }
        let x = x1 < x0 ? x0 - w : x0, y = y1 < y0 ? y0 - hh : y0;
        x = Math.max(0, Math.min(x, view.width - w)); y = Math.max(0, Math.min(y, view.height - hh));
        return { x, y, w, h: hh };
      };
      const defaultSel = () => { const r = ar() || view.width / view.height; let w = view.width * 0.8, hh = w / r; if (hh > view.height * 0.8) { hh = view.height * 0.8; w = hh * r; } sel = { x: (view.width - w) / 2, y: (view.height - hh) / 2, w, h: hh }; };
      const pos = (e) => { const b = view.getBoundingClientRect(); return [(e.clientX - b.left) * view.width / b.width, (e.clientY - b.top) * view.height / b.height]; };
      view.addEventListener("pointerdown", (e) => {
        if (!img) return; const [x, y] = pos(e); view.setPointerCapture(e.pointerId);
        drag = sel && x > sel.x && x < sel.x + sel.w && y > sel.y && y < sel.y + sel.h ? { move: true, dx: x - sel.x, dy: y - sel.y } : { x, y };
      });
      view.addEventListener("pointermove", (e) => {
        if (!drag) return; const [x, y] = pos(e);
        if (drag.move) { sel.x = Math.max(0, Math.min(x - drag.dx, view.width - sel.w)); sel.y = Math.max(0, Math.min(y - drag.dy, view.height - sel.h)); }
        else if (Math.abs(x - drag.x) > 4) sel = fit(drag.x, drag.y, x, y);
        draw();
      });
      view.addEventListener("pointerup", () => (drag = null));
      $$("input[name=ar]", root).forEach((r) => r.onchange = () => { defaultSel(); draw(); });
      $(".drops", root).append(dropZone({ label: "Image", accept: "image/*" }, async (f) => {
        file = f; img = await loadImage(URL.createObjectURL(f));
        const maxW = Math.min(img.naturalWidth, 1400);
        view.width = maxW; view.height = Math.round(img.naturalHeight * maxW / img.naturalWidth);
        defaultSel(); draw(); $(".save-c", root).disabled = false;
      }));
      $(".save-c", root).onclick = () => {
        const k = img.naturalWidth / view.width, out = document.createElement("canvas");
        out.width = Math.round(sel.w * k); out.height = Math.round(sel.h * k);
        out.getContext("2d").drawImage(img, sel.x * k, sel.y * k, out.width, out.height, 0, 0, out.width, out.height);
        const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
        out.toBlob((b) => saveBlob(b, file.name.replace(/\.[^.]+$/, "") + "-cropped" + (type === "image/jpeg" ? ".jpg" : ".png")), type, 0.92);
      };
    } });

  tool({ id: "image-color-picker", cat: "image", icon: "💧", name: "Image Color Picker",
    desc: "Click anywhere on an image to get its HEX, RGB and HSL color, plus the image's main colors.",
    render(root) {
      root.innerHTML = `<div class="card"><div class="drops"></div><div class="label">Click the image to pick a color</div>
        <div class="preview"><canvas style="cursor:crosshair"></canvas></div>
        <div class="field" style="margin-top:12px"><div class="sw" style="width:56px;height:56px;border-radius:12px;border:1px solid var(--line);background:#fff"></div>
          <div class="vals list" style="flex:1"></div></div>
        <div class="label">Main colors</div><div class="swatches pal"></div></div>`;
      const cv = $("canvas", root), ctx = cv.getContext("2d", { willReadFrequently: true });
      const toHex = (r, g, b) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
      const toHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let hh = 0, s = 0; const l = (mx + mn) / 2;
        if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; }
        return `hsl(${Math.round(hh)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`; };
      const show = (r, g, b) => {
        $(".sw", root).style.background = toHex(r, g, b);
        $(".vals", root).innerHTML = [toHex(r, g, b).toUpperCase(), `rgb(${r}, ${g}, ${b})`, toHsl(r, g, b)].map((v) =>
          `<div class="item"><span><code>${v}</code></span><button class="soft small" data-c="${v}">Copy</button></div>`).join("");
        $$("[data-c]", root).forEach((b2) => b2.onclick = () => copyText(b2.dataset.c, b2));
      };
      cv.addEventListener("click", (e) => {
        const bx = cv.getBoundingClientRect();
        const d = ctx.getImageData(Math.floor((e.clientX - bx.left) * cv.width / bx.width), Math.floor((e.clientY - bx.top) * cv.height / bx.height), 1, 1).data;
        show(d[0], d[1], d[2]);
      });
      $(".drops", root).append(dropZone({ label: "Image", accept: "image/*" }, async (f) => {
        const img = await loadImage(URL.createObjectURL(f));
        const w = Math.min(img.naturalWidth, 1400); cv.width = w; cv.height = Math.round(img.naturalHeight * w / img.naturalWidth);
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        // palette: bucket colors and take the most common
        const data = ctx.getImageData(0, 0, cv.width, cv.height).data, counts = new Map();
        for (let i = 0; i < data.length; i += 4 * 7) {
          if (data[i + 3] < 128) continue;
          const key = (data[i] >> 4) << 8 | (data[i + 1] >> 4) << 4 | (data[i + 2] >> 4);
          counts.set(key, (counts.get(key) || 0) + 1);
        }
        const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k]) => [((k >> 8) & 15) * 17, ((k >> 4) & 15) * 17, (k & 15) * 17]);
        $(".pal", root).innerHTML = top.map(([r, g, b]) => `<button class="swatch" style="width:40px;height:40px;background:${toHex(r, g, b)}" data-rgb="${r},${g},${b}" title="${toHex(r, g, b)}"></button>`).join("");
        $$("[data-rgb]", root).forEach((b) => b.onclick = () => show(...b.dataset.rgb.split(",").map(Number)));
        if (top[0]) show(...top[0]);
      }));
    } });

  tool({ id: "png-to-svg", cat: "image", icon: "SVG", name: "PNG to SVG",
    desc: "Trace a PNG or JPG into a scalable SVG vector. Works best on logos, icons and flat artwork.",
    render(root) {
      root.innerHTML = `<div class="card"><div class="drops"></div>
        <div class="label">Detail</div><div class="options">${[["logo", "Logo / few colors"], ["art", "Illustration"], ["detail", "High detail"]].map(([v, l], i) =>
          `<label class="opt"><input type="radio" name="lvl" value="${v}" ${i ? "" : "checked"}><span>${l}</span></label>`).join("")}</div>
        <button class="go trace" disabled>Convert to SVG</button><div class="status msg"></div>
        <div class="preview pv" style="margin-top:12px;background:#fff" hidden></div>
        <div class="actions"><button class="save-s" hidden>Save SVG</button></div></div>`;
      let file = null, svg = "";
      $(".drops", root).append(dropZone({ label: "PNG or JPG image", accept: "image/png,image/jpeg,image/webp" }, (f) => { file = f; $(".trace", root).disabled = false; }));
      $(".trace", root).onclick = async () => {
        const msg = $(".msg", root); msg.className = "status msg"; msg.textContent = "Tracing…";
        try {
          if (!window.ImageTracer) await new Promise((res, rej) => { const s = document.createElement("script");
            s.src = "https://cdn.jsdelivr.net/npm/imagetracerjs@1.2.6/imagetracer_v1.2.6.js"; s.onload = res; s.onerror = () => rej(new Error("Couldn't load the tracer (needs internet once).")); document.head.append(s); });
          const img = await loadImage(URL.createObjectURL(file));
          const w = Math.min(img.naturalWidth, 1200), hh = Math.round(img.naturalHeight * w / img.naturalWidth);
          const cv = document.createElement("canvas"); cv.width = w; cv.height = hh; const c = cv.getContext("2d"); c.drawImage(img, 0, 0, w, hh);
          const lvl = $("input[name=lvl]:checked", root).value;
          const opts = { logo: { numberofcolors: 8, ltres: 1, qtres: 1, pathomit: 8 }, art: { numberofcolors: 16, ltres: 0.5, qtres: 0.5, pathomit: 4 }, detail: { numberofcolors: 32, ltres: 0.2, qtres: 0.2, pathomit: 1 } }[lvl];
          svg = ImageTracer.imagedataToSVG(c.getImageData(0, 0, w, hh), { ...opts, viewbox: true, roundcoords: 1 });
          $(".pv", root).innerHTML = svg; $(".pv", root).hidden = false; $(".pv svg", root).style.cssText = "width:100%;height:auto;display:block";
          $(".save-s", root).hidden = false; msg.textContent = `Done · ${human(new Blob([svg]).size, false)}`;
        } catch (err) { msg.className = "status msg error"; msg.textContent = err.message; }
      };
      $(".save-s", root).onclick = () => saveText(svg, file.name.replace(/\.[^.]+$/, "") + ".svg", "image/svg+xml");
    } });

  /* ================= PDF & documents ================= */
  const toPdf = (id, from, accept, desc, multiple = true) => fileTool({ id, cat: "pdf", icon: "PDF", name: `${from} to PDF`, server: "images-to-pdf", desc,
    inputs: [{ key: "inputs", label: `${from} file${multiple ? "s (one page each, in this order)" : ""}`, accept, multiple: true }], button: "Make PDF" });
  toPdf("jpg-to-pdf", "JPG", ".jpg,.jpeg,image/jpeg", "Put one or more JPG photos into a single PDF, one per page.");
  toPdf("png-to-pdf", "PNG", ".png,image/png", "Put one or more PNG images into a single PDF.");
  toPdf("heic-to-pdf", "HEIC", ".heic,.heif,image/heic", "Turn iPhone HEIC photos into a PDF.");
  toPdf("image-to-pdf", "Image", IMAGES, "Combine any images (JPG, PNG, WebP, HEIC, AVIF…) into one PDF.");
  fileTool({ id: "merge-pdf", cat: "pdf", icon: "⊕", name: "Merge PDF", server: "merge-pdf", button: "Merge",
    desc: "Join several PDFs into one, in the order you choose.", inputs: [{ key: "inputs", label: "PDF files (in this order)", accept: ".pdf,application/pdf", multiple: true }] });
  const fromPdf = (id, to) => fileTool({ id, cat: "pdf", icon: to.toUpperCase(), name: `PDF to ${to.toUpperCase()}`, server: "pdf-to-images",
    desc: `Turn every page of a PDF into a ${to.toUpperCase()} image (several pages come as a zip).`, inputs: one("PDF file", ".pdf,application/pdf"),
    fixed: { format: to }, options: [{ type: "radio", name: "dpi", label: "Image quality", def: "150", items: [["72", "Screen <small>72 dpi</small>"], ["150", "Standard <small>150 dpi</small>"], ["300", "Print <small>300 dpi</small>"]] }] });
  fromPdf("pdf-to-jpg", "jpg");
  fromPdf("pdf-to-png", "png");
  fileTool({ id: "image-to-text", cat: "pdf", icon: "OCR", name: "Image to Text (OCR)", server: "image-to-text", button: "Get text",
    desc: "Copy the text out of screenshots, photos and scans.", inputs: one("Image with text", IMAGES), keywords: "ocr extract text" });
  const docPdf = (id, name, accept, desc) => fileTool({ id, cat: "pdf", icon: "PDF", name, server: "doc-to-pdf", desc, inputs: one(name.replace(" to PDF", "") + " file", accept), button: "Make PDF" });
  docPdf("word-to-pdf", "Word to PDF", ".doc,.docx", "Turn Word documents (.doc or .docx) into PDF.");
  docPdf("docx-to-pdf", "DOCX to PDF", ".docx", "Convert .docx files to PDF.");
  docPdf("doc-to-pdf", "DOC to PDF", ".doc,.rtf,.odt,.txt", "Convert older .doc files (and RTF, ODT or TXT) to PDF.");
  docPdf("html-to-pdf", "HTML to PDF", ".html,.htm", "Print an HTML file to a clean PDF.");
  docPdf("epub-to-pdf", "EPUB to PDF", ".epub", "Turn an EPUB e-book into a PDF you can print or read anywhere.");
})();
