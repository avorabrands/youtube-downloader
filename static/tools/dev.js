/* Developer tools: encoders, formatters, minifiers, data converters. All run in the browser. */
(() => {
  const LIB = {
    beautify: "https://cdnjs.cloudflare.com/ajax/libs/js-beautify/1.15.1/beautify.min.js",
    beautifyCss: "https://cdnjs.cloudflare.com/ajax/libs/js-beautify/1.15.1/beautify-css.min.js",
    beautifyHtml: "https://cdnjs.cloudflare.com/ajax/libs/js-beautify/1.15.1/beautify-html.min.js",
    terser: "https://cdn.jsdelivr.net/npm/terser@5.31.0/dist/bundle.min.js",
    yaml: "https://cdnjs.cloudflare.com/ajax/libs/js-yaml/4.1.0/js-yaml.min.js",
  };
  const ED = { encode: "Encode", decode: "Decode" };
  const utf8ToB64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const b64ToUtf8 = (s) => {
    const clean = s.trim().replace(/^data:[^,]*,/, "").replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
    try { return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(clean), (c) => c.charCodeAt(0))); }
    catch (_) { throw new Error("That isn't valid Base64 text."); }
  };

  textTool({ id: "base64-encoder-decoder", cat: "dev", icon: "B64", name: "Text to Base64", modes: [["encode", "Encode"], ["decode", "Decode"]],
    desc: "Encode text to Base64 or decode Base64 back to text (UTF-8 safe).", sample: (m) => (m === "decode" ? "SGVsbG8sIHdvcmxkISDwn5GL" : "Hello, world! 👋"),
    run: (t, m) => (m === "decode" ? b64ToUtf8(t) : utf8ToB64(t)) });
  textTool({ id: "url-encoder-decoder", cat: "dev", icon: "%20", name: "URL Encode / Decode", modes: [["encode", "Encode"], ["decode", "Decode"]],
    desc: "Make text safe for URLs, or turn %20-style text back to normal.", sample: (m) => (m === "decode" ? "name%3DJane%20Doe%26city%3DS%C3%A3o%20Paulo" : "name=Jane Doe&city=São Paulo"),
    options: [{ type: "radio", name: "scope", label: "Encode as", def: "component", items: [["component", "Part of a URL <small>encodes / ? & =</small>"], ["full", "Whole URL"]] }],
    run: (t, m, o) => {
      if (m === "decode") { try { return decodeURIComponent(t.replace(/\+/g, " ")); } catch (_) { throw new Error("That text has a broken % sequence."); } }
      return o.scope === "full" ? encodeURI(t) : encodeURIComponent(t);
    } });
  textTool({ id: "html-encoder-decoder", cat: "dev", icon: "&lt;", name: "HTML Encode / Decode", modes: [["encode", "Encode"], ["decode", "Decode"]],
    desc: "Escape HTML so it shows as text, or turn &amp;lt; entities back into characters.",
    sample: (m) => (m === "decode" ? "&lt;p class=&quot;x&quot;&gt;Tom &amp; Jerry&lt;/p&gt;" : '<p class="x">Tom & Jerry</p>'),
    options: [{ type: "radio", name: "all", label: "Encode", def: "basic", items: [["basic", "Only special characters"], ["all", "Also non-ASCII (é → &amp;#233;)"]] }],
    run: (t, m, o) => {
      if (m === "decode") { const d = document.createElement("textarea"); d.innerHTML = t; return d.value; }
      let s = esc(t);
      if (o.all === "all") s = [...s].map((c) => (c.codePointAt(0) > 126 ? `&#${c.codePointAt(0)};` : c)).join("");
      return s;
    } });
  textTool({ id: "text-to-slug", cat: "dev", icon: "a-b", name: "Text to Slug Generator", desc: "Turn titles into clean URL slugs like my-blog-post-title.",
    sample: "10 Tips for Café Owners — Grow Your Business in 2026!",
    options: [{ type: "radio", name: "sep", label: "Separator", def: "-", items: [["-", "hyphen-case"], ["_", "under_score"]] }],
    run: (t, m, o) => t.split("\n").map((line) => line.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, o.sep).replace(new RegExp(`^\\${o.sep}+|\\${o.sep}+$`, "g"), "")).join("\n") });

  /* ---------- JWT ---------- */
  const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  tool({ id: "jwt-decoder-encoder", cat: "dev", icon: "JWT", name: "JWT Decode / Encode",
    desc: "Read the header and payload of a JSON Web Token, check expiry, or make a signed HS256 token.",
    render(root) {
      root.innerHTML = `<div class="options"><label class="opt"><input type="radio" name="m" value="d" checked><span>Decode</span></label><label class="opt"><input type="radio" name="m" value="e"><span>Encode (HS256)</span></label></div>
        <div class="dec"><div class="label">Token</div><textarea class="tok" placeholder="eyJhbGciOi…"></textarea><div class="status msg"></div>
          <div class="two"><div><div class="label">Header</div><pre class="out hd"></pre></div><div><div class="label">Payload</div><pre class="out pl"></pre></div></div><div class="list times" style="margin-top:10px"></div></div>
        <div class="enc" hidden><div class="label">Payload (JSON)</div><textarea class="pin">{\n  "sub": "1234567890",\n  "name": "Jane Doe",\n  "iat": ${Math.floor(Date.now() / 1000)}\n}</textarea>
          <div class="label">Secret</div><input type="text" class="sec" value="my-secret" style="width:100%">
          <div class="actions"><button class="sign">Make token</button></div><div class="label">Token</div><pre class="out tout"></pre>
          <div class="actions"><button class="soft small cp">Copy token</button></div></div>
        <div class="hint">Everything happens in your browser. Decoding doesn't check the signature.</div>`;
      $$("input[name=m]", root).forEach((r) => r.onchange = () => { const e = r.value === "e" && r.checked; $(".enc", root).hidden = !e; $(".dec", root).hidden = e; });
      const dec = (part) => JSON.parse(b64ToUtf8(part));
      $(".tok", root).addEventListener("input", () => {
        const msg = $(".msg", root); msg.className = "status msg"; msg.textContent = "";
        $(".hd", root).textContent = $(".pl", root).textContent = ""; $(".times", root).innerHTML = "";
        const t = $(".tok", root).value.trim().replace(/^Bearer\s+/i, ""); if (!t) return;
        try {
          const [a, b] = t.split("."); if (!b) throw new Error("A JWT has three parts separated by dots.");
          const head = dec(a), pay = dec(b);
          $(".hd", root).textContent = JSON.stringify(head, null, 2); $(".pl", root).textContent = JSON.stringify(pay, null, 2);
          const now = Date.now() / 1000;
          $(".times", root).innerHTML = [["iat", "Issued"], ["nbf", "Valid from"], ["exp", "Expires"]].filter(([k]) => pay[k]).map(([k, l]) =>
            `<div class="item"><span>${l}: <b>${new Date(pay[k] * 1000).toLocaleString()}</b></span>${k === "exp" ? `<b style="color:${pay.exp < now ? "var(--accent)" : "#16a34a"}">${pay.exp < now ? "Expired" : "Valid"}</b>` : ""}</div>`).join("");
        } catch (err) { msg.className = "status msg error"; msg.textContent = err.message.includes("JSON") ? "That token isn't readable." : err.message; }
      });
      $(".sign", root).onclick = async () => {
        try {
          const payload = JSON.parse($(".pin", root).value);
          const enc = new TextEncoder();
          const head = b64url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))), body = b64url(enc.encode(JSON.stringify(payload)));
          const key = await crypto.subtle.importKey("raw", enc.encode($(".sec", root).value), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
          const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(head + "." + body)));
          $(".tout", root).textContent = `${head}.${body}.${b64url(sig)}`;
        } catch (err) { $(".tout", root).textContent = "Payload must be valid JSON."; }
      };
      $(".cp", root).onclick = (e) => copyText($(".tout", root).textContent, e.target);
    } });

  /* ---------- formatters & minifiers ---------- */
  const indent = [{ type: "radio", name: "ind", label: "Indent", def: "2", items: [["2", "2 spaces"], ["4", "4 spaces"], ["tab", "Tabs"]] }];
  const indOpts = (o) => (o.ind === "tab" ? { indent_with_tabs: true, indent_size: 1 } : { indent_size: +o.ind || 2 });
  textTool({ id: "css-formatter", cat: "dev", icon: "{ }", name: "CSS Formatter", desc: "Make messy or minified CSS readable.", options: indent, outName: "style.css",
    sample: ".a{color:red;margin:0 auto}.b:hover{background:#fff}@media(max-width:600px){.a{display:none}}",
    run: async (t, m, o) => { await loadScript(LIB.beautifyCss); return css_beautify(t, indOpts(o)); } });
  textTool({ id: "css-minifier", cat: "dev", icon: "min", name: "CSS Minifier", desc: "Shrink CSS by removing comments, spaces and line breaks.", outName: "style.min.css",
    sample: "/* main */\n.card {\n  color: #ff0000;\n  margin: 0px auto;\n}\n\n.card:hover {\n  background: white;\n}",
    run: (t) => {
      const out = t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,>+~])\s*/g, "$1").replace(/;}/g, "}").replace(/\b0(px|em|rem|%)/g, "0").trim();
      return out;
    } });
  textTool({ id: "javascript-formatter", cat: "dev", icon: "JS", name: "JavaScript Formatter", desc: "Pretty-print minified or messy JavaScript.", options: indent, outName: "script.js",
    sample: "function add(a,b){return a+b}const xs=[1,2,3].map(x=>add(x,1));if(xs.length){console.log(xs)}",
    run: async (t, m, o) => { await loadScript(LIB.beautify); return js_beautify(t, indOpts(o)); } });
  textTool({ id: "javascript-minifier", cat: "dev", icon: "min", name: "JavaScript Minifier", desc: "Shrink JavaScript safely with Terser (renames local variables, drops comments).", outName: "script.min.js", live: false, button: "Minify",
    sample: "// adds two numbers\nfunction addNumbers(first, second) {\n  const total = first + second;\n  return total;\n}\nconsole.log(addNumbers(2, 3));",
    run: async (t) => {
      await loadScript(LIB.terser);
      try { const r = await Terser.minify(t, { compress: true, mangle: true }); return r.code; }
      catch (err) { throw new Error("JavaScript error: " + err.message + (err.line ? ` (line ${err.line})` : "")); }
    } });
  textTool({ id: "html-formatter", cat: "dev", icon: "</>", name: "HTML Formatter", desc: "Indent HTML so it's easy to read.", options: indent, outName: "page.html",
    sample: '<div class="card"><h2>Title</h2><ul><li>One</li><li>Two</li></ul><p>Some <b>bold</b> text.</p></div>',
    run: async (t, m, o) => { await loadScript(LIB.beautifyHtml); return html_beautify(t, { ...indOpts(o), wrap_line_length: 0 }); } });
  textTool({ id: "html-minifier", cat: "dev", icon: "min", name: "HTML Minifier", desc: "Shrink HTML by removing comments and extra whitespace (keeps <pre> and <textarea> as they are).", outName: "page.min.html",
    sample: '<!-- header -->\n<div class="card">\n    <h2>  Title  </h2>\n    <p>\n      Some text\n    </p>\n</div>',
    run: (t) => {
      const keep = [];
      let s = t.replace(/<(pre|textarea|script|style)[\s\S]*?<\/\1>/gi, (m) => `\u0000${keep.push(m) - 1}\u0000`);
      s = s.replace(/<!--(?!\[if)[\s\S]*?-->/g, "").replace(/\s+/g, " ").replace(/>\s+</g, "><").trim();
      return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]);
    } });

  /* ---------- JSON ---------- */
  const parseJSON = (t) => {
    try { return JSON.parse(t); } catch (err) {
      const m = err.message.match(/position (\d+)/);
      if (m) { const pos = +m[1], line = t.slice(0, pos).split("\n").length, col = pos - t.lastIndexOf("\n", pos - 1); throw new Error(`Invalid JSON at line ${line}, column ${col}: ${err.message.replace(/ in JSON.*$/, "")}`); }
      throw new Error("Invalid JSON: " + err.message);
    }
  };
  const SAMPLE_JSON = '{"name":"Jane","age":31,"tags":["admin","editor"],"address":{"city":"Pune","zip":"411001"},"active":true}';
  textTool({ id: "json-formatter", cat: "dev", icon: "{…}", name: "JSON Formatter", desc: "Pretty-print, minify or sort JSON.", sample: SAMPLE_JSON, outName: "data.json",
    modes: [["pretty", "Pretty"], ["minify", "Minify"], ["sort", "Pretty + sort keys"]],
    run: (t, m) => {
      const v = parseJSON(t);
      const sortKeys = (x) => (Array.isArray(x) ? x.map(sortKeys) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortKeys(x[k])])) : x);
      return m === "minify" ? JSON.stringify(v) : JSON.stringify(m === "sort" ? sortKeys(v) : v, null, 2);
    } });
  textTool({ id: "json-validator", cat: "dev", icon: "✓", name: "JSON Validator", desc: "Check if JSON is valid and see exactly where any error is.", sample: '{"name": "Jane", "age": 31,}',
    run: (t) => { const v = parseJSON(t); const type = Array.isArray(v) ? `array with ${v.length} items` : typeof v === "object" && v ? `object with ${Object.keys(v).length} keys` : typeof v; return `✓ Valid JSON (${type})`; } });
  tool({ id: "json-viewer", cat: "dev", icon: "🌲", name: "JSON Viewer", desc: "Explore JSON as a collapsible tree and copy the path to any value.",
    render(root) {
      root.innerHTML = `<textarea class="in" placeholder="Paste JSON…"></textarea><div class="actions"><button class="soft small sample">Try an example</button>
        <button class="soft small ex">Expand all</button><button class="soft small co">Collapse all</button></div><div class="status msg"></div>
        <div class="out tree" style="font-size:13px"></div><div class="meta path" style="margin-top:6px"></div>`;
      const node = (k, v, path) => {
        const key = k === null ? "" : `<span style="color:#7c3aed">${esc(k)}</span>: `;
        if (v && typeof v === "object") {
          const entries = Array.isArray(v) ? v.map((x, i) => [i, x]) : Object.entries(v);
          const label = Array.isArray(v) ? `[${v.length}]` : `{${entries.length}}`;
          return `<details open><summary data-p="${esc(path)}" style="cursor:pointer">${key}<span class="meta">${label}</span></summary><div style="padding-left:18px;border-left:1px solid var(--line)">${entries.map(([ck, cv]) =>
            node(ck, cv, Array.isArray(v) ? `${path}[${ck}]` : /^[A-Za-z_$][\w$]*$/.test(ck) ? `${path}.${ck}` : `${path}[${JSON.stringify(ck)}]`)).join("")}</div></details>`;
        }
        const color = typeof v === "string" ? "#16a34a" : typeof v === "number" ? "#d97706" : "#2563eb";
        return `<div data-p="${esc(path)}" style="cursor:pointer">${key}<span style="color:${color}">${esc(JSON.stringify(v))}</span></div>`;
      };
      const render = () => {
        const msg = $(".msg", root); msg.className = "status msg"; msg.textContent = "";
        if (!$(".in", root).value.trim()) { $(".tree", root).innerHTML = ""; return; }
        try { $(".tree", root).innerHTML = node(null, parseJSON($(".in", root).value), "$"); }
        catch (err) { msg.className = "status msg error"; msg.textContent = err.message; }
      };
      $(".in", root).addEventListener("input", render);
      $(".tree", root).addEventListener("click", (e) => { const p = e.target.closest("[data-p]"); if (p) $(".path", root).textContent = "Path: " + p.dataset.p; });
      $(".sample", root).onclick = () => { $(".in", root).value = SAMPLE_JSON; render(); };
      $(".ex", root).onclick = () => $$("details", root).forEach((d) => (d.open = true));
      $(".co", root).onclick = () => $$("details", root).forEach((d, i) => (d.open = i === 0));
    } });

  /* ---------- data converters ---------- */
  function parseCSV(text, delim) {
    if (delim === "auto") { const first = text.split("\n")[0]; delim = [",", ";", "\t", "|"].sort((a, b) => first.split(b).length - first.split(a).length)[0]; }
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => c !== ""));
  }
  const typed = (v) => (v === "" ? "" : /^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v) ? Number(v) : v === "true" ? true : v === "false" ? false : v === "null" ? null : v);
  textTool({ id: "csv-to-json", cat: "dev", icon: "CSV", name: "CSV to JSON Converter", desc: "Turn spreadsheet CSV data into JSON. Detects commas, semicolons and tabs.", outName: "data.json",
    sample: 'name,age,city\nJane Doe,31,"Pune, India"\nRavi,27,Delhi',
    options: [{ type: "radio", name: "shape", label: "Output", def: "objects", items: [["objects", "List of objects <small>uses the first row as keys</small>"], ["arrays", "List of rows"]] },
      { type: "radio", name: "types", label: "Values", def: "typed", items: [["typed", "Detect numbers and true/false"], ["text", "Keep everything as text"]] }],
    run: (t, m, o) => {
      const rows = parseCSV(t, "auto"); if (!rows.length) return "[]";
      const conv = o.types === "typed" ? typed : (v) => v;
      if (o.shape === "arrays") return JSON.stringify(rows.map((r) => r.map(conv)), null, 2);
      const [head, ...rest] = rows;
      return JSON.stringify(rest.map((r) => Object.fromEntries(head.map((k, i) => [k.trim() || `column${i + 1}`, conv(r[i] ?? "")]))), null, 2);
    } });
  textTool({ id: "xml-to-json", cat: "dev", icon: "XML", name: "XML to JSON Converter", desc: "Convert XML to JSON. Attributes become @name keys.", outName: "data.json",
    sample: '<library><book id="1" lang="en"><title>Dune</title><year>1965</year></book><book id="2"><title>Emma</title><year>1815</year></book></library>',
    run: (t) => {
      const doc = new DOMParser().parseFromString(t, "application/xml");
      const err = doc.querySelector("parsererror"); if (err) throw new Error("Invalid XML: " + err.textContent.split("\n")[0]);
      const conv = (el) => {
        const obj = {};
        for (const a of el.attributes) obj["@" + a.name] = typed(a.value);
        const kids = [...el.children];
        if (!kids.length) { const text = el.textContent.trim(); return el.attributes.length ? (text ? { ...obj, "#text": typed(text) } : obj) : typed(text); }
        kids.forEach((k) => { const v = conv(k); if (k.tagName in obj) { if (!Array.isArray(obj[k.tagName])) obj[k.tagName] = [obj[k.tagName]]; obj[k.tagName].push(v); } else obj[k.tagName] = v; });
        return obj;
      };
      return JSON.stringify({ [doc.documentElement.tagName]: conv(doc.documentElement) }, null, 2);
    } });
  textTool({ id: "yaml-to-json", cat: "dev", icon: "YML", name: "YAML to JSON Converter", desc: "Convert YAML (like config files) to JSON, or JSON back to YAML.", outName: (m) => (m === "y2j" ? "data.json" : "data.yaml"),
    modes: [["y2j", "YAML → JSON"], ["j2y", "JSON → YAML"]],
    sample: (m) => (m === "j2y" ? SAMPLE_JSON : "name: Jane\nage: 31\ntags:\n  - admin\n  - editor\naddress:\n  city: Pune"),
    run: async (t, m) => {
      await loadScript(LIB.yaml);
      if (m === "j2y") return jsyaml.dump(parseJSON(t));
      try { return JSON.stringify(jsyaml.load(t), null, 2); } catch (err) { throw new Error("Invalid YAML: " + err.reason + (err.mark ? ` (line ${err.mark.line + 1})` : "")); }
    } });
  textTool({ id: "string-to-json", cat: "dev", icon: '"…"', name: "String to JSON Converter", desc: "Turn an escaped JSON string (with \\\" and \\n) back into readable JSON, or escape JSON into a string.",
    modes: [["unescape", "String → JSON"], ["escape", "JSON → String"]],
    sample: (m) => (m === "escape" ? SAMPLE_JSON : '"{\\"name\\":\\"Jane\\",\\"tags\\":[\\"a\\",\\"b\\"],\\"note\\":\\"line1\\\\nline2\\"}"'),
    run: (t, m) => {
      if (m === "escape") return JSON.stringify(JSON.stringify(parseJSON(t)));
      let s = t.trim();
      if (!s.startsWith('"')) s = '"' + s + '"';
      let v; try { v = JSON.parse(s); } catch (_) { throw new Error("That string has a broken escape sequence."); }
      try { return JSON.stringify(JSON.parse(v), null, 2); } catch (_) { return v; }
    } });

  /* ---------- file ⇄ Base64 ---------- */
  function fileBase64({ id, name, accept, desc, kind }) {
    tool({ id, cat: "dev", icon: "B64", name, desc, keywords: "data uri base64", render(root) {
      root.innerHTML = `<div class="options"><label class="opt"><input type="radio" name="m" value="e" checked><span>File → Base64</span></label>
        <label class="opt"><input type="radio" name="m" value="d"><span>Base64 → File</span></label></div>
        <div class="enc card"><div class="drops"></div><div class="status msg"></div><div class="pv" style="margin-top:10px"></div>
          <div class="label">Data URI</div><textarea class="uri" readonly></textarea><div class="actions"><button class="soft small c1">Copy data URI</button><button class="soft small c2">Copy Base64 only</button><button class="soft small c3">Copy as CSS / HTML</button></div></div>
        <div class="dec card" hidden><div class="label">Base64 or data URI</div><textarea class="bin" placeholder="data:${accept.split(",")[0]};base64,…"></textarea>
          <div class="actions"><button class="mk">Make file</button></div><div class="status msg2"></div><div class="pv2" style="margin-top:10px"></div></div>`;
      $$("input[name=m]", root).forEach((r) => r.onchange = () => { const d = r.value === "d" && r.checked; $(".dec", root).hidden = !d; $(".enc", root).hidden = d; });
      let uri = "", fname = "";
      $(".drops", root).append(dropZone({ label: name.replace("Encode ", "").replace(" to Base64", "") + " file", accept }, async (f) => {
        uri = await readFile(f); fname = f.name;
        $(".uri", root).value = uri;
        $(".msg", root).textContent = `${human(f.size, false)} file → ${human(uri.length, false)} of text (${Math.round((uri.length / f.size - 1) * 100)}% bigger)`;
        $(".pv", root).innerHTML = kind === "pdf" ? "" : `<img src="${uri}" style="max-width:100%;max-height:240px;border-radius:8px">`;
      }));
      $(".c1", root).onclick = (e) => copyText(uri, e.target);
      $(".c2", root).onclick = (e) => copyText(uri.split(",")[1] || "", e.target);
      $(".c3", root).onclick = (e) => copyText(kind === "pdf" ? `<embed src="${uri}" type="application/pdf" width="100%" height="600">` : `background-image: url("${uri}");\n\n<img src="${uri}" alt="">`, e.target);
      $(".mk", root).onclick = () => {
        const raw = $(".bin", root).value.trim(), msg = $(".msg2", root);
        msg.className = "status msg2";
        try {
          const m = raw.match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
          const mime = m ? m[1] || "application/octet-stream" : accept.split(",")[0];
          const bytes = Uint8Array.from(atob((m ? m[3] : raw).replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
          const blob = new Blob([bytes], { type: mime });
          const ext = (mime.split("/")[1] || "bin").replace("jpeg", "jpg").replace("svg+xml", "svg");
          $(".pv2", root).innerHTML = mime.startsWith("image/") ? `<img src="${URL.createObjectURL(blob)}" style="max-width:100%;max-height:240px;border-radius:8px">` : "";
          msg.textContent = `${human(bytes.length, false)} ${mime} file`;
          saveBlob(blob, "decoded." + ext);
        } catch (_) { msg.className = "status msg2 error"; msg.textContent = "That isn't valid Base64."; }
      };
    } });
  }
  fileBase64({ id: "image-base64", name: "Encode Image to Base64", accept: "image/*", desc: "Turn any image into a Base64 data URI for HTML, CSS or JSON, or decode one back." });
  fileBase64({ id: "png-base64", name: "Encode PNG to Base64", accept: "image/png", desc: "Turn a PNG into a Base64 data URI, or decode one back to a PNG." });
  fileBase64({ id: "jpg-base64", name: "Encode JPG to Base64", accept: "image/jpeg", desc: "Turn a JPG into a Base64 data URI, or decode one back to a JPG." });
  fileBase64({ id: "gif-base64", name: "Encode GIF to Base64", accept: "image/gif", desc: "Turn a GIF into a Base64 data URI, or decode one back." });
  fileBase64({ id: "webp-base64", name: "Encode WebP to Base64", accept: "image/webp", desc: "Turn a WebP image into a Base64 data URI, or decode one back." });
  fileBase64({ id: "pdf-base64", name: "Encode PDF to Base64", accept: "application/pdf", kind: "pdf", desc: "Turn a PDF into Base64 (for APIs and embeds), or decode Base64 back into a PDF." });

  /* ---------- color contrast ---------- */
  tool({ id: "color-contrast-checker", cat: "dev", icon: "Aa", name: "Accessibility Color Contrast Checker", keywords: "wcag a11y",
    desc: "Check text and background colors against WCAG AA and AAA, and get a fix if they fail.",
    render(root) {
      root.innerHTML = `<div class="card"><div class="two"><div><div class="label">Text color</div><div class="field"><input type="color" class="fg" value="#767676"><input type="text" class="fgt" value="#767676" style="width:120px"></div></div>
        <div><div class="label">Background color</div><div class="field"><input type="color" class="bg" value="#ffffff"><input type="text" class="bgt" value="#ffffff" style="width:120px"></div></div></div>
        <div class="pv" style="margin-top:16px;border-radius:12px;padding:20px;border:1px solid var(--line)"><div style="font-size:28px;font-weight:700">Large heading text</div><div style="font-size:16px;margin-top:6px">Normal body text looks like this. The quick brown fox jumps over the lazy dog.</div></div>
        <div style="display:flex;align-items:baseline;gap:8px;margin-top:16px"><b class="ratio" style="font-size:40px;letter-spacing:-.03em"></b><span class="meta">contrast ratio</span></div>
        <div class="list res"></div><div class="fix hint"></div></div>`;
      const lum = (hex) => { const c = hex.match(/\w\w/g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const norm = (v) => { v = v.trim().replace("#", ""); if (/^[0-9a-f]{3}$/i.test(v)) v = [...v].map((c) => c + c).join(""); return /^[0-9a-f]{6}$/i.test(v) ? "#" + v.toLowerCase() : null; };
      const calc = () => {
        const fg = $(".fg", root).value, bg = $(".bg", root).value, r = ratio(fg, bg);
        $(".pv", root).style.cssText += `;color:${fg};background:${bg}`;
        $(".ratio", root).textContent = r.toFixed(2) + ":1";
        const rows = [["AA normal text", 4.5], ["AA large text (18pt+ or 14pt bold)", 3], ["AAA normal text", 7], ["AAA large text", 4.5], ["UI parts & icons", 3]];
        $(".res", root).innerHTML = rows.map(([l, need]) => `<div class="item"><span>${l} <small class="meta">needs ${need}:1</small></span><b style="color:${r >= need ? "#16a34a" : "var(--accent)"}">${r >= need ? "Pass" : "Fail"}</b></div>`).join("");
        if (r < 4.5) { // suggest a darker/lighter text color that passes AA
          const darker = lum(bg) > 0.18; let c = fg.match(/\w\w/g).map((x) => parseInt(x, 16));
          for (let i = 0; i < 100 && ratio("#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""), bg) < 4.5; i++) c = c.map((v) => Math.max(0, Math.min(255, v + (darker ? -4 : 4))));
          const sug = "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
          $(".fix", root).innerHTML = `Closest text color that passes AA: <b>${sug}</b> <button class="soft small usefix">Use it</button>`;
          $(".usefix", root).onclick = () => { $(".fg", root).value = $(".fgt", root).value = sug; calc(); };
        } else $(".fix", root).textContent = "";
      };
      [["fg", "fgt"], ["bg", "bgt"]].forEach(([c, t]) => {
        $("." + c, root).addEventListener("input", () => { $("." + t, root).value = $("." + c, root).value; calc(); });
        $("." + t, root).addEventListener("input", () => { const v = norm($("." + t, root).value); if (v) { $("." + c, root).value = v; calc(); } });
      });
      calc();
    } });
})();
