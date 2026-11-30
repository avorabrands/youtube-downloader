/* Core: helpers, tool registry, routing, home page and reusable tool builders. */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };

async function api(path, body) {
  const res = await fetch(path, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : undefined);
  let data = {};
  try { data = await res.json(); } catch (_) { /* not json */ }
  if (!res.ok || data.error) throw new Error(data.error || "Something went wrong");
  return data;
}

function human(bytes, approx = true) {
  if (!bytes && bytes !== 0) return "";
  const p = approx ? "~" : "";
  if (bytes >= 1e9) return p + (bytes / 1e9).toFixed(1) + " GB";
  if (bytes >= 1e6) return p + (bytes / 1e6).toFixed(1) + " MB";
  return p + Math.max(1, Math.round(bytes / 1e3)) + " KB";
}
const fmtNum = (n) => (n == null ? "—" : Intl.NumberFormat("en", { notation: n >= 1e5 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n));

async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch (_) {
    const ta = h("<textarea></textarea>"); ta.value = text; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
  }
  if (btn) { const old = btn.textContent; btn.textContent = "Copied!"; setTimeout(() => (btn.textContent = old), 1200); }
}

function saveBlob(blob, filename) {
  const a = h(`<a download="${esc(filename)}"></a>`);
  a.href = URL.createObjectURL(blob);
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const saveText = (text, filename, type = "text/plain") => saveBlob(new Blob([text], { type }), filename);

function readFile(file, as = "dataURL") {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result); r.onerror = () => reject(new Error("Couldn't read that file"));
    as === "text" ? r.readAsText(file) : as === "buffer" ? r.readAsArrayBuffer(file) : r.readAsDataURL(file);
  });
}
const _scripts = {};
/** Load a library from a CDN once (needs internet the first time). */
function loadScript(src) {
  if (!_scripts[src]) _scripts[src] = new Promise((resolve, reject) => {
    const s = document.createElement("script"); s.src = src; s.onload = resolve;
    s.onerror = () => { delete _scripts[src]; reject(new Error("Couldn't load a helper library. Check your internet connection.")); };
    document.head.append(s);
  });
  return _scripts[src];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't open that image")); img.src = src;
  });
}

/* ---------------- registry ---------------- */
const CATS = [
  { id: "youtube", name: "YouTube", desc: "Download videos, music and thumbnails, and handy creator tools." },
  { id: "instagram", name: "Instagram", desc: "Save reels, videos, photos and stories you can see." },
  { id: "facebook", name: "Facebook", desc: "Save Facebook videos and reels." },
  { id: "twitter", name: "Twitter (X)", desc: "Save videos from posts." },
  { id: "linkedin", name: "LinkedIn", desc: "Post formatting and banner tools." },
  { id: "more-social", name: "More sites", desc: "Vimeo and 1,000+ other video sites." },
  { id: "av", name: "Audio & Video", desc: "Convert, compress, trim and add music." },
  { id: "image", name: "Image", desc: "Convert, resize, crop and edit images." },
  { id: "pdf", name: "PDF & Documents", desc: "Make, merge and convert PDFs." },
  { id: "dev", name: "Developer", desc: "Encoders, formatters, minifiers and converters." },
  { id: "css", name: "CSS", desc: "Generators for shadows, gradients, animations and more." },
  { id: "text", name: "Text", desc: "Case converter, fancy text, lorem ipsum and more." },
  { id: "ai", name: "AI writing", desc: "Titles, descriptions and more, written by Claude." },
];
const TOOLS = [];
/** On the public (static) site, tools that need the Mac's local server are left out. */
const STATIC_SITE = !!window.STATIC_SITE;
function tool(def) { TOOLS.push(def); return def; }
const catName = (id) => (CATS.find((c) => c.id === id) || {}).name || id;

/* ---------------- routing & pages ---------------- */
function toolCard(t) {
  return `<a class="tool" href="#/t/${t.id}"><div class="ic">${esc(t.icon || "•")}</div><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></a>`;
}

function renderHome(main, query = "") {
  main.className = "";
  const q = query.trim().toLowerCase();
  if (q) {
    const hits = TOOLS.filter((t) => (t.name + " " + t.desc + " " + catName(t.cat) + " " + (t.keywords || "")).toLowerCase().includes(q));
    main.innerHTML = `<h1>Results for “${esc(query)}”</h1><p class="sub">${hits.length} tool${hits.length === 1 ? "" : "s"}</p>
      ${hits.length ? `<div class="grid">${hits.map(toolCard).join("")}</div>` : `<p class="empty">No tools match. Try “mp3”, “pdf” or “gradient”.</p>`}`;
    return;
  }
  main.innerHTML = `<h1>Everyday <span>Toolkit</span></h1>
    <p class="sub">${TOOLS.length} free tools${STATIC_SITE ? " that run right in your browser" : " that run on your own computer"}. No sign-up, and your files never leave your device.</p>
    <div class="chips">${CATS.filter((c) => TOOLS.some((t) => t.cat === c.id)).map((c) => `<a class="chip" href="#/c/${c.id}">${esc(c.name)} <small>${TOOLS.filter((t) => t.cat === c.id).length}</small></a>`).join("")}</div>
    ${CATS.map((c) => {
      const list = TOOLS.filter((t) => t.cat === c.id);
      if (!list.length) return "";
      return `<h2 class="cat">${esc(c.name)} <a href="#/c/${c.id}">See all ${list.length} →</a></h2>
        <div class="grid">${list.slice(0, 8).map(toolCard).join("")}</div>`;
    }).join("")}`;
}

function renderCat(main, cat) {
  main.className = "";
  const list = TOOLS.filter((t) => t.cat === cat.id);
  main.innerHTML = `<a class="crumb" href="#/">← All tools</a><h1>${esc(cat.name)} <span>tools</span></h1>
    <p class="sub">${esc(cat.desc)}</p><div class="grid">${list.map(toolCard).join("")}</div>`;
}

function renderTool(main, t) {
  main.className = "narrow";
  main.innerHTML = `<a class="crumb" href="#/c/${t.cat}">← ${esc(catName(t.cat))} tools</a>
    <h1>${esc(t.name)}</h1><p class="sub">${esc(t.desc)}</p><div class="tool-root"></div>`;
  try { t.render($(".tool-root", main)); } catch (err) {
    $(".tool-root", main).innerHTML = `<p class="status error">${esc(err.message)}</p>`;
    console.error(err);
  }
}

function route() {
  const main = $("#app");
  const hash = location.hash || "#/";
  const search = $("#search");
  if (hash.startsWith("#/t/")) {
    const t = TOOLS.find((x) => x.id === hash.slice(4));
    if (t) { renderTool(main, t); document.title = t.name + " · Everyday Toolkit"; window.scrollTo(0, 0); return; }
  }
  if (hash.startsWith("#/c/")) {
    const c = CATS.find((x) => x.id === hash.slice(4));
    if (c) { renderCat(main, c); document.title = c.name + " tools · Everyday Toolkit"; window.scrollTo(0, 0); return; }
  }
  if (hash.startsWith("#/search/")) {
    const q = decodeURIComponent(hash.slice(9));
    if (search.value !== q) search.value = q;
    renderHome(main, q); return;
  }
  search.value = "";
  document.title = "Everyday Toolkit";
  renderHome(main);
}

function startApp() {
  window.addEventListener("hashchange", route);
  $("#search").addEventListener("input", (e) => {
    const q = e.target.value;
    history.replaceState(null, "", q ? "#/search/" + encodeURIComponent(q) : "#/");
    route();
  });
  route();
}

/* ---------------- shared progress widget ---------------- */
function progressUI(host) {
  host.innerHTML = `<div class="bar" hidden><div></div></div><div class="status"></div>
    <div class="result"></div><a class="save" hidden><button type="button">Save file</button></a>`;
  const bar = $(".bar", host), fill = bar.firstElementChild, status = $(".status", host), save = $(".save", host);
  return {
    result: $(".result", host),
    reset() { bar.hidden = true; bar.classList.remove("busy"); fill.style.width = "0"; status.className = "status"; status.textContent = ""; save.hidden = true; this.result.innerHTML = ""; },
    show(text, pct) {
      bar.hidden = false; bar.classList.toggle("busy", pct < 0);
      if (pct >= 0) fill.style.width = pct + "%";
      status.className = "status"; status.textContent = text;
    },
    done(id, s, base = "") {
      let text = "Done — " + s.filename;
      if (s.size) {
        text += " · " + human(s.size, false);
        if (s.input_size && s.size < s.input_size) text += ` (${Math.round((1 - s.size / s.input_size) * 100)}% smaller)`;
      }
      if (s.count > 1) text += ` · ${s.count} files in a zip`;
      if (s.pages > 1) text += ` · ${s.pages} pages in a zip`;
      this.show(text, 100); save.href = base + "/api/file?id=" + id; save.removeAttribute("download"); save.hidden = false;
    },
    doneBlob(blob, name, inputSize, pages) {
      let text = `Done — ${name} · ${human(blob.size, false)}`;
      if (inputSize && blob.size < inputSize) text += ` (${Math.round((1 - blob.size / inputSize) * 100)}% smaller)`;
      if (pages > 1) text += ` · ${pages} pages in a zip`;
      this.show(text, 100);
      if (save.href.startsWith("blob:")) URL.revokeObjectURL(save.href);
      save.href = URL.createObjectURL(blob); save.download = name; save.hidden = false;
    },
    fail(msg) { bar.hidden = true; status.className = "status error"; status.textContent = msg; },
  };
}

function pollJob(id, ui, describe, base = "") {
  return new Promise((resolve) => {
    const tick = async () => {
      try {
        const s = await api(base + "/api/status?id=" + id);
        if (s.state === "done") { ui.done(id, s, base); return resolve(s); }
        if (s.state === "error") { ui.fail(s.error); return resolve(null); }
        ui.show(describe(s), s.percent);
        setTimeout(tick, 600);
      } catch (err) { ui.fail(err.message); resolve(null); }
    };
    tick();
  });
}

/* ---------------- YouTube on the public site goes through the owner's Mac ---------------- */
const MAC_BACKEND = String(window.MAC_BACKEND || "").replace(/\/+$/, "");
const isYouTube = (u) => /^https?:\/\/((www|m|music)\.)?(youtube\.com|youtu\.be)\//i.test(String(u).trim());
let macCheck = null;
async function macOnline() {
  if (!MAC_BACKEND) return false;
  if (macCheck && Date.now() - macCheck.at < 20000) return macCheck.ok;
  let ok = false;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
    ok = (await fetch(MAC_BACKEND + "/health", { signal: ctl.signal })).ok; clearTimeout(t);
  } catch (_) { ok = false; }
  macCheck = { ok, at: Date.now() };
  return ok;
}
/** Where to send a request about this link: "" = this site's own server, or the Mac gateway for YouTube. */
async function backendFor(url) {
  if (!STATIC_SITE || !isYouTube(url)) return "";
  if (await macOnline()) return MAC_BACKEND;
  throw new Error(MAC_BACKEND
    ? "YouTube downloads are offline right now because the computer that runs them is switched off. Please try again later."
    : "YouTube downloads aren't available on this site yet.");
}

/* ---------------- builder: download from a link ---------------- */
const QLABELS = { 4320: "8K", 2160: "4K", 1440: "2K", 1080: "Full HD", 720: "HD" };

/**
 * downloaderTool({ id, cat, name, desc, icon, placeholder, mode })
 * mode: "video" (pick a quality), "audio" (MP3 only), "images" (all photos/videos in a post)
 */
function downloaderTool(o) {
  return tool({
    ...o,
    render(root) {
      root.innerHTML = `<form class="row"><input type="url" placeholder="${esc(o.placeholder || "Paste a link…")}" required>
          <button type="submit">${o.mode === "images" ? "Download" : "Get " + (o.mode === "audio" ? "audio" : "video")}</button></form>
        <div class="status lookup"></div>
        <div class="card info" hidden></div>
        ${o.mode === "images" ? `<div class="prog"></div>` : ""}
        ${o.note ? `<div class="notice">${o.note}</div>` : ""}`;
      const form = $("form", root), input = $("input[type=url]", root), lookup = $(".lookup", root), card = $(".info", root);
      const busy = (text) => { card.hidden = true; lookup.className = "status lookup"; lookup.textContent = text; };
      const fail = (err) => { lookup.className = "status lookup error"; lookup.textContent = err.message; };

      /** Full flow (desktop, or YouTube via the Mac gateway): pick a quality, download, save. */
      async function fullFlow(url, base) {
        busy(base ? "Reading the video… (through the YouTube downloader)" : "Reading the link…");
        const info = await api(base + "/api/info", { url, sizes: o.mode !== "audio" });
        const sub = (label, k) => [label, info.sizes && info.sizes[k] ? human(info.sizes[k]) : ""].filter(Boolean).join(" · ");
        const radio = (v, text, s, checked) => `<label class="opt"><input type="radio" name="q" value="${v}" ${checked ? "checked" : ""}><span>${text}${s ? ` <small>${s}</small>` : ""}</span></label>`;
        const choices = o.mode === "audio"
          ? radio("audio", "MP3 audio", info.seconds ? human(info.seconds * 245000 / 8) : "", true)
          : radio("best", "Best", sub("highest", "best"), true)
            + info.heights.map((hh) => radio(hh, hh + "p", sub(QLABELS[hh], String(hh)))).join("")
            + radio("audio", "Audio", sub("mp3", "audio"));
        card.innerHTML = `<div class="video">${info.thumbnail ? `<img src="${esc(info.thumbnail)}" alt="" referrerpolicy="no-referrer">` : ""}
            <div><h3>${esc(info.title || "Untitled")}</h3><div class="meta">${esc([info.channel, info.duration].filter(Boolean).join(" · "))}</div></div></div>
          <div class="label">${o.mode === "audio" ? "Format" : "Quality"}</div><div class="options">${choices}</div>
          <button class="go dl">Download</button><div class="prog"></div>
          ${base ? `<div class="hint">When it's ready, click “Save file”. Files are kept for one hour.</div>` : ""}`;
        card.hidden = false; lookup.textContent = "";
        const ui = progressUI($(".prog", card));
        $(".dl", card).addEventListener("click", async (ev) => {
          const b = ev.currentTarget; b.disabled = true; ui.reset(); ui.show("Starting…", 0);
          try {
            const { id } = await api(base + "/api/download", { url, quality: $("input[name=q]:checked", card).value });
            await pollJob(id, ui, (s) => {
              if (s.state === "processing") return "Finishing up…";
              if (s.state !== "downloading") return "Starting…";
              return `${s.part > 1 ? "Audio: " : ""}${s.percent.toFixed(1)}% · ${s.speed} · ${s.eta} left`;
            }, base);
          } catch (err) { ui.fail(err.message); }
          b.disabled = false;
        });
      }

      /** Public site, other sites: the server finds the media; the browser downloads it straight from the source. */
      async function linkFlow(url) {
        busy("Reading the link… (can take 20 seconds)");
        const info = await api("/api/links", { url, mode: o.mode });
        const items = info.downloads.filter((d) => o.mode !== "audio" || d.kind === "audio");
        if (!items.length) throw new Error("No downloadable file found at that link.");
        card.innerHTML = `${info.title ? `<div class="video">${info.thumbnail ? `<img src="${esc(info.thumbnail)}" alt="" referrerpolicy="no-referrer">` : ""}
            <div><h3>${esc(info.title)}</h3><div class="meta">${esc([info.channel, info.duration].filter(Boolean).join(" · "))}</div></div></div>` : ""}
          <div class="label">Downloads</div><div class="list">${items.map((d) => `<div class="item"><span><b>${esc(d.label)}</b>
            <small class="meta">${esc([d.ext && d.ext.toUpperCase(), d.size ? human(d.size) : ""].filter(Boolean).join(" · "))}</small></span>
            <a class="btn small" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer" download>Download</a></div>`).join("")}</div>
          <div class="hint">If it opens in a new tab instead of downloading, right-click (or long-press) it and choose “Save video as…”.</div>`;
        card.hidden = false; lookup.textContent = "";
      }

      if (o.mode === "images" && !STATIC_SITE) {
        const ui = progressUI($(".prog", root));
        form.addEventListener("submit", async (e) => {
          e.preventDefault(); ui.reset();
          const btn = $("button", form); btn.disabled = true;
          try {
            const { id } = await api("/api/images", { url: input.value.trim() });
            await pollJob(id, ui, () => "Downloading…");
          } catch (err) { ui.fail(err.message); }
          btn.disabled = false;
        });
        return;
      }

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const url = input.value.trim(), btn = $("button", form);
        btn.disabled = true;
        try {
          if (!STATIC_SITE) await fullFlow(url, "");
          else if (isYouTube(url) && o.mode !== "images") { busy("Connecting to the YouTube downloader…"); await fullFlow(url, await backendFor(url)); }
          else await linkFlow(url);
        } catch (err) { fail(err); }
        btn.disabled = false;
      });
    },
  });
}

/* ---------------- builder: file in, file out (server) ---------------- */
function optionsHTML(opts = []) {
  return opts.map((o) => {
    const label = o.label ? `<div class="label">${esc(o.label)}</div>` : "";
    if (o.type === "radio") return label + `<div class="options">${o.items.map(([v, t]) =>
      `<label class="opt"><input type="radio" name="${o.name}" value="${esc(v)}" ${v === o.def ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>`;
    if (o.type === "range") return label + `<div class="field"><input type="range" name="${o.name}" min="${o.min}" max="${o.max}" step="${o.step || 1}" value="${o.def}">
      <span class="val">${o.def}${o.unit || ""}</span></div>` + (o.hint ? `<div class="hint">${o.hint}</div>` : "");
    if (o.type === "color") return label + `<div class="field"><input type="color" name="${o.name}" value="${o.def}">
      <div class="swatches">${(o.swatches || []).map((c) => `<button type="button" class="swatch" style="background:${c}" data-color="${c}" aria-label="${c}"></button>`).join("")}</div></div>`;
    if (o.type === "number") return label + `<div class="field"><input type="number" name="${o.name}" value="${o.def}" min="${o.min ?? ""}" max="${o.max ?? ""}">${o.unit ? `<span class="meta">${o.unit}</span>` : ""}</div>` + (o.hint ? `<div class="hint">${o.hint}</div>` : "");
    if (o.type === "text") return label + `<input type="text" name="${o.name}" value="${esc(o.def || "")}" placeholder="${esc(o.placeholder || "")}" style="width:100%">` + (o.hint ? `<div class="hint">${o.hint}</div>` : "");
    return "";
  }).join("");
}

function wireOptions(root, opts = []) {
  $$("input[type=range]", root).forEach((r) => {
    const spec = opts.find((o) => o.name === r.name) || {};
    r.addEventListener("input", () => { r.nextElementSibling.textContent = r.value + (spec.unit || ""); });
  });
  $$(".swatch", root).forEach((b) => b.addEventListener("click", () => {
    b.closest(".field").querySelector("input[type=color]").value = b.dataset.color;
  }));
}

function readOptions(root, opts = []) {
  const out = {};
  opts.forEach((o) => {
    if (o.type === "radio") out[o.name] = ($(`input[name="${o.name}"]:checked`, root) || {}).value;
    else { const el = $(`[name="${o.name}"]`, root); if (el) out[o.name] = o.type === "range" || o.type === "number" ? Number(el.value) : el.value; }
  });
  return out;
}

function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload?name=" + encodeURIComponent(file.name));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch (_) { /* ignore */ }
      xhr.status === 200 && data.id ? resolve(data.id) : reject(new Error(data.error || "Upload failed"));
    };
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(file);
  });
}

/** A drop zone. multiple: keeps a reorderable list. onChange(filesOrFile) */
function dropZone(spec, onChange) {
  const zone = h(`<div><label class="drop"><input type="file" accept="${esc(spec.accept || "")}" ${spec.multiple ? "multiple" : ""}>
    <strong>${esc(spec.label)}</strong><span>Drop ${spec.multiple ? "files" : "it"} here or click to choose</span></label>
    ${spec.multiple ? `<ul class="filelist"></ul>` : ""}</div>`);
  const label = $(".drop", zone), input = $("input", zone);
  let list = [];
  const renderList = () => {
    const ul = $(".filelist", zone);
    ul.innerHTML = list.map((f, i) => `<li><span>${i + 1}. ${esc(f.name)}</span><small class="meta">${human(f.size, false)}</small>
      <button type="button" data-up="${i}" ${i ? "" : "disabled"} title="Move up">↑</button><button type="button" data-rm="${i}" title="Remove">✕</button></li>`).join("");
    $$("[data-rm]", ul).forEach((b) => b.onclick = () => { list.splice(+b.dataset.rm, 1); renderList(); onChange(list); });
    $$("[data-up]", ul).forEach((b) => b.onclick = () => { const i = +b.dataset.up; [list[i - 1], list[i]] = [list[i], list[i - 1]]; renderList(); onChange(list); });
  };
  const add = (files) => {
    if (!files || !files.length) return;
    if (spec.multiple) { list.push(...files); renderList(); onChange(list); return; }
    const f = files[0];
    label.classList.add("has"); $("strong", label).textContent = f.name;
    $("span", label).textContent = human(f.size, false) + " · click to change";
    onChange(f);
  };
  input.addEventListener("change", (e) => { add([...e.target.files]); input.value = ""; });
  label.addEventListener("dragover", (e) => { e.preventDefault(); label.classList.add("over"); });
  label.addEventListener("dragleave", () => label.classList.remove("over"));
  label.addEventListener("drop", (e) => { e.preventDefault(); label.classList.remove("over"); add([...e.dataTransfer.files]); });
  return zone;
}

/**
 * fileTool({ id, cat, name, desc, icon, server, inputs:[{key,label,accept,multiple}], options:[...], fixed:{} })
 * Uploads to the local server, runs a conversion and offers the result.
 */
function fileTool(o) {
  return tool({
    ...o,
    needsMac: true,
    render(root) {
      root.innerHTML = `<div class="card"><div class="drops"></div><div class="opts"></div>
        <button class="go">Convert</button><div class="prog"></div></div>${o.note ? `<div class="notice">${o.note}</div>` : ""}
        <p class="foot">${STATIC_SITE ? "Your files are processed in this browser and never uploaded." : "Results are also saved to Downloads/YouTube/Converted."}</p>`;
      const picked = {};
      const btn = $(".go", root);
      const update = () => {
        const missing = o.inputs.filter((i) => !picked[i.key] || (i.multiple && !picked[i.key].length));
        btn.disabled = missing.length > 0;
        btn.textContent = missing.length ? "Add " + missing.map((i) => i.label.split(" (")[0].toLowerCase()).join(" and ") : (o.button || "Convert");
      };
      o.inputs.forEach((inp) => $(".drops", root).append(dropZone(inp, (f) => { picked[inp.key] = f; update(); })));
      $(".opts", root).innerHTML = optionsHTML(o.options);
      wireOptions(root, o.options);
      update();
      const ui = progressUI($(".prog", root));
      btn.addEventListener("click", async () => {
        btn.disabled = true; ui.reset();
        const showText = (text) => {
          ui.result.innerHTML = `<div class="label">Text found</div><pre class="out"></pre><div class="actions"><button class="soft small cp">Copy text</button></div>`;
          $(".out", ui.result).textContent = text;
          $(".cp", ui.result).onclick = (e) => copyText(text, e.target);
        };
        if (STATIC_SITE) {
          // Public site: convert right here in the browser.
          try {
            const files = {};
            o.inputs.forEach((i) => (files[i.multiple ? i.key + "*" : i.key] = picked[i.key]));
            const inSize = o.inputs.flatMap((i) => (i.multiple ? picked[i.key] : [picked[i.key]])).reduce((n, f) => n + f.size, 0);
            const r = await ENGINES[o.server](files, { ...readOptions(root, o.options), ...(o.fixed || {}) }, (t, p) => ui.show(t, p));
            ui.doneBlob(r.blob, r.name, inSize, r.pages);
            if (r.text) showText(r.text);
          } catch (err) { console.error(err); ui.fail(err.message || "Conversion failed"); }
          update();
          return;
        }
        try {
          const all = o.inputs.flatMap((i) => (i.multiple ? picked[i.key] : [picked[i.key]]));
          const total = all.reduce((n, f) => n + f.size, 0) || 1;
          let before = 0;
          const ids = {};
          for (const inp of o.inputs) {
            const files = inp.multiple ? picked[inp.key] : [picked[inp.key]];
            const got = [];
            for (const f of files) {
              got.push(await uploadFile(f, (p) => {
                const pct = ((before + p * f.size) / total) * 100;
                ui.show(`Loading ${f.name}… ${pct.toFixed(0)}%`, pct);
              }));
              before += f.size;
            }
            ids[inp.multiple ? inp.key + "*" : inp.key] = inp.multiple ? got : got[0];
          }
          ui.show("Starting…", 0);
          const { id } = await api("/api/convert", { tool: o.server, files: ids, options: { ...readOptions(root, o.options), ...(o.fixed || {}) } });
          const s = await pollJob(id, ui, (s) => (s.percent >= 0 ? `Working… ${s.percent.toFixed(0)}%` : "Working…"));
          if (s && s.text) showText(s.text);
        } catch (err) { ui.fail(err.message); }
        update();
      });
    },
  });
}

/* ---------------- builder: text in, text out (browser only) ---------------- */
/**
 * textTool({ id, cat, name, desc, icon, placeholder, modes:[[value,label]], run(text, mode, root) -> string,
 *            options, live (default true), outName, sample })
 */
function textTool(o) {
  return tool({
    ...o,
    render(root) {
      root.innerHTML = `${o.modes ? `<div class="options modes">${o.modes.map(([v, l], i) =>
          `<label class="opt"><input type="radio" name="mode" value="${v}" ${i ? "" : "checked"}><span>${l}</span></label>`).join("")}</div>` : ""}
        <div class="opts">${optionsHTML(o.options)}</div>
        <div class="label">Input</div><textarea class="in ${o.prose ? "prose" : ""}" placeholder="${esc(o.placeholder || "Paste here…")}"></textarea>
        <div class="actions">${o.live === false ? `<button class="run">${esc(o.button || "Convert")}</button>` : ""}
          ${o.sample ? `<button class="soft small sample">Try an example</button>` : ""}<button class="soft small clear">Clear</button></div>
        <div class="label">Output</div><pre class="out"></pre><div class="status msg"></div>
        <div class="actions"><button class="soft small cp">Copy</button><button class="soft small dl">Download</button></div>`;
      wireOptions(root, o.options);
      const input = $(".in", root), out = $(".out", root), msg = $(".msg", root);
      const mode = () => ($("input[name=mode]:checked", root) || {}).value;
      let seq = 0;
      const go = async () => {
        const my = ++seq;
        msg.className = "status msg"; msg.textContent = "";
        if (!input.value) { out.textContent = ""; return; }
        try {
          const result = await o.run(input.value, mode(), readOptions(root, o.options), root);
          if (my === seq) out.textContent = result;
        } catch (err) {
          if (my !== seq) return;
          out.textContent = ""; msg.className = "status msg error"; msg.textContent = err.message;
        }
      };
      if (o.live !== false) { input.addEventListener("input", go); $$("input, select", root).forEach((el) => el.addEventListener("change", go)); }
      else $(".run", root).addEventListener("click", go);
      if (o.sample) $(".sample", root).onclick = () => { input.value = typeof o.sample === "function" ? o.sample(mode()) : o.sample; go(); };
      $(".clear", root).onclick = () => { input.value = ""; go(); };
      $(".cp", root).onclick = (e) => copyText(out.textContent, e.target);
      $(".dl", root).onclick = () => saveText(out.textContent, typeof o.outName === "function" ? o.outName(mode()) : (o.outName || "output.txt"));
    },
  });
}

/* ---------------- builder: browser-side image editing ---------------- */
/** imageTool({ ..., options, apply(img, opts, canvas) , outType }) — live preview + save */
function imageTool(o) {
  return tool({
    ...o,
    render(root) {
      root.innerHTML = `<div class="card"><div class="drops"></div><div class="opts">${optionsHTML(o.options)}</div>
        <div class="label">Preview</div><div class="preview"><canvas></canvas></div>
        <div class="actions"><button class="save-img" disabled>Save image</button></div><div class="status msg"></div></div>`;
      wireOptions(root, o.options);
      const canvas = $("canvas", root);
      let img = null, file = null;
      const draw = () => {
        if (!img) return;
        try { o.apply(img, readOptions(root, o.options), canvas, root); $(".save-img", root).disabled = false; }
        catch (err) { $(".msg", root).className = "status msg error"; $(".msg", root).textContent = err.message; }
      };
      $(".drops", root).append(dropZone({ label: "Image", accept: "image/*" }, async (f) => {
        file = f; img = await loadImage(URL.createObjectURL(f)); draw();
      }));
      $$("input", $(".opts", root)).forEach((el) => el.addEventListener("input", draw));
      $(".save-img", root).onclick = () => {
        const type = o.outType || (file.type === "image/jpeg" ? "image/jpeg" : "image/png");
        canvas.toBlob((b) => saveBlob(b, file.name.replace(/\.[^.]+$/, "") + (o.suffix || "-edited") + (type === "image/jpeg" ? ".jpg" : ".png")), type, 0.92);
      };
      if (o.setup) o.setup(root, canvas, () => img, draw);
    },
  });
}
