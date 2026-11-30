/* Text tools: case converter, fancy text, glitch text, lorem ipsum. */
(() => {
  /* ---------- case converter ---------- */
  const words = (t) => t.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_\-./]+/g, " ").trim().split(/\s+/).filter(Boolean);
  const SMALL = new Set("a an and as at but by for in nor of on or so the to up yet vs via".split(" "));
  const CASES = {
    upper: ["UPPER CASE", (t) => t.toUpperCase()],
    lower: ["lower case", (t) => t.toLowerCase()],
    sentence: ["Sentence case", (t) => t.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)([\p{L}])/gu, (m, a, b) => a + b.toUpperCase()).replace(/\bi\b/g, "I")],
    title: ["Title Case", (t) => t.toLowerCase().replace(/[\p{L}\d']+/gu, (w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))],
    capital: ["Capitalize Each Word", (t) => t.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase())],
    alternate: ["aLtErNaTiNg", (t) => { let i = 0; return [...t].map((c) => (/\p{L}/u.test(c) ? (i++ % 2 ? c.toUpperCase() : c.toLowerCase()) : c)).join(""); }],
    inverse: ["iNVERSE", (t) => [...t].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("")],
    camel: ["camelCase", (t) => t.split("\n").map((l) => words(l).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("")).join("\n")],
    pascal: ["PascalCase", (t) => t.split("\n").map((l) => words(l).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join("")).join("\n")],
    snake: ["snake_case", (t) => t.split("\n").map((l) => words(l).map((w) => w.toLowerCase()).join("_")).join("\n")],
    kebab: ["kebab-case", (t) => t.split("\n").map((l) => words(l).map((w) => w.toLowerCase()).join("-")).join("\n")],
    constant: ["CONSTANT_CASE", (t) => t.split("\n").map((l) => words(l).map((w) => w.toUpperCase()).join("_")).join("\n")],
    dot: ["dot.case", (t) => t.split("\n").map((l) => words(l).map((w) => w.toLowerCase()).join(".")).join("\n")],
  };
  tool({ id: "case-converter", cat: "text", icon: "Aa", name: "All in One Case Converter", desc: "Switch text between UPPER, lower, Title, Sentence, camelCase, snake_case and more.",
    render(root) {
      root.innerHTML = `<textarea class="in prose" placeholder="Type or paste your text…"></textarea>
        <div class="options" style="margin-top:10px">${Object.entries(CASES).map(([k, [l]]) => `<button class="soft small" data-k="${k}">${esc(l)}</button>`).join("")}</div>
        <div class="field" style="justify-content:space-between;margin-top:10px"><span class="meta cnt"></span>
          <span class="actions" style="margin:0"><button class="soft small cp">Copy</button><button class="soft small dl">Download</button><button class="soft small clr">Clear</button></span></div>`;
      const ta = $(".in", root);
      const count = () => { const t = ta.value; $(".cnt", root).textContent = `${[...t].length} characters · ${t.trim() ? t.trim().split(/\s+/).length : 0} words · ${t ? t.split("\n").length : 0} lines`; };
      $$("[data-k]", root).forEach((b) => b.onclick = () => { ta.value = CASES[b.dataset.k][1](ta.value); count(); });
      ta.addEventListener("input", count);
      $(".cp", root).onclick = (e) => copyText(ta.value, e.target);
      $(".dl", root).onclick = () => saveText(ta.value, "text.txt");
      $(".clr", root).onclick = () => { ta.value = ""; count(); };
      count();
    } });

  /* ---------- fancy text ---------- */
  const mapRange = (start, startLow, startDigit, except = {}) => (c) => {
    if (except[c]) return except[c];
    const code = c.codePointAt(0);
    if (code >= 65 && code <= 90 && start) return String.fromCodePoint(start + code - 65);
    if (code >= 97 && code <= 122 && startLow) return String.fromCodePoint(startLow + code - 97);
    if (code >= 48 && code <= 57 && startDigit) return String.fromCodePoint(startDigit + code - 48);
    return c;
  };
  const table = (from, to) => { const f = [...from], t = [...to]; return (c) => { const i = f.indexOf(c); return i >= 0 ? t[i] : c; }; };
  const ABC = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const FANCY = [
    ["Bold", mapRange(0x1D400, 0x1D41A, 0x1D7CE)],
    ["Italic", mapRange(0x1D434, 0x1D44E, 0, { h: "ℎ" })],
    ["Bold italic", mapRange(0x1D468, 0x1D482)],
    ["Script", mapRange(0x1D49C, 0x1D4B6, 0, { B: "ℬ", E: "ℰ", F: "ℱ", H: "ℋ", I: "ℐ", L: "ℒ", M: "ℳ", R: "ℛ", e: "ℯ", g: "ℊ", o: "ℴ" })],
    ["Bold script", mapRange(0x1D4D0, 0x1D4EA)],
    ["Fraktur", mapRange(0x1D504, 0x1D51E, 0, { C: "ℭ", H: "ℌ", I: "ℑ", R: "ℜ", Z: "ℨ" })],
    ["Bold fraktur", mapRange(0x1D56C, 0x1D586)],
    ["Double-struck", mapRange(0x1D538, 0x1D552, 0x1D7D8, { C: "ℂ", H: "ℍ", N: "ℕ", P: "ℙ", Q: "ℚ", R: "ℝ", Z: "ℤ" })],
    ["Sans bold", mapRange(0x1D5D4, 0x1D5EE, 0x1D7EC)],
    ["Sans italic", mapRange(0x1D608, 0x1D622)],
    ["Monospace", mapRange(0x1D670, 0x1D68A, 0x1D7F6)],
    ["Circled", mapRange(0x24B6, 0x24D0, 0, { 0: "⓪", 1: "①", 2: "②", 3: "③", 4: "④", 5: "⑤", 6: "⑥", 7: "⑦", 8: "⑧", 9: "⑨" })],
    ["Negative circled", mapRange(0x1F150, 0x1F150 - 32 + 32, 0, {})],
    ["Squared", mapRange(0x1F130, 0, 0)],
    ["Fullwidth", (c) => (c === " " ? "　" : c.codePointAt(0) >= 33 && c.codePointAt(0) <= 126 ? String.fromCodePoint(c.codePointAt(0) + 0xFEE0) : c)],
    ["Small caps", table("abcdefghijklmnopqrstuvwxyz", "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ")],
    ["Superscript", table("abcdefghijklmnoprstuvwxyz0123456789+-=()", "ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾")],
    ["Upside down", null],
    ["Bubbles & stars", null],
    ["Strikethrough", null], ["Underline", null], ["Wavy", null],
  ];
  const FLIP = table("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?'\"()[]{}<>&_", "ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz∀ꓭƆꓷƎℲ⅁HIſꓘ⅂WNOԀΌꓤSꓕՈΛMX⅄Z0ƖᄅƐㄣϛ9ㄥ86˙'¡¿,„)(][}{><⅋‾");
  const fancy = (name, fn, t) => {
    if (name === "Upside down") return [...t].reverse().map(FLIP).join("");
    if (name === "Bubbles & stars") return "★·.·´¯`·.·★ " + t + " ★·.·´¯`·.·★";
    if (name === "Strikethrough") return [...t].map((c) => c + "̶").join("");
    if (name === "Underline") return [...t].map((c) => c + "̲").join("");
    if (name === "Wavy") return [...t].map((c) => c + "̰").join("");
    if (name === "Negative circled") return [...t].map((c) => { const u = c.toUpperCase().codePointAt(0); return u >= 65 && u <= 90 ? String.fromCodePoint(0x1F150 + u - 65) : c; }).join("");
    if (name === "Squared") return [...t].map((c) => { const u = c.toUpperCase().codePointAt(0); return u >= 65 && u <= 90 ? String.fromCodePoint(0x1F130 + u - 65) : c; }).join("");
    return [...t].map(fn).join("");
  };
  tool({ id: "fancy-text-generator", cat: "text", icon: "𝓕", name: "Fancy Text Generator", desc: "Turn text into 20+ fancy font styles you can copy and paste into bios, posts and names.",
    render(root) {
      root.innerHTML = `<input type="text" class="in" value="Fancy text" style="width:100%;font-size:18px"><div class="list res" style="margin-top:14px"></div>
        <div class="hint">These are special Unicode characters, so they work almost everywhere. Screen readers may not read them well, so avoid them for important info.</div>`;
      const draw = () => {
        const t = $(".in", root).value || "Fancy text";
        $(".res", root).innerHTML = FANCY.map(([n, fn]) => { const s = fancy(n, fn, t); return `<div class="item"><span style="font-size:18px">${esc(s)}<br><small class="meta">${n}</small></span><button class="soft small" data-c="${esc(s)}">Copy</button></div>`; }).join("");
        $$("[data-c]", root).forEach((b) => b.onclick = () => copyText(b.dataset.c, b));
      };
      $(".in", root).addEventListener("input", draw); draw();
    } });

  /* ---------- glitch (zalgo) text ---------- */
  const UP = [...Array(0x36F - 0x300 + 1)].map((_, i) => String.fromCharCode(0x300 + i)).filter((c, i) => i < 21 || (i > 50 && i < 80));
  const DOWN = [...Array(0x36F - 0x300 + 1)].map((_, i) => String.fromCharCode(0x300 + i)).filter((c, i) => i >= 21 && i < 50);
  tool({ id: "glitch-text-generator", cat: "text", icon: "Z̷", name: "Glitch Text Generator", desc: "Make creepy, glitchy “zalgo” text by stacking marks above and below letters.",
    render(root) {
      root.innerHTML = `<input type="text" class="in" value="glitch" style="width:100%;font-size:18px">
        <div class="label">Intensity</div><div class="field"><input type="range" class="lv" min="1" max="20" value="6"><span class="meta lvv">6</span></div>
        <div class="options" style="margin-top:8px"><label class="check"><input type="checkbox" class="up" checked> Above</label><label class="check"><input type="checkbox" class="dn" checked> Below</label></div>
        <div class="out res" style="margin-top:20px;font-size:30px;padding:36px 16px;line-height:2.2;text-align:center;font-family:inherit"></div>
        <div class="actions"><button class="soft small re">Shuffle</button><button class="soft small cp">Copy</button></div>`;
      const gen = () => {
        const n = +$(".lv", root).value; $(".lvv", root).textContent = n;
        const pick = (a) => a[Math.floor(Math.random() * a.length)];
        $(".res", root).textContent = [...($(".in", root).value || "glitch")].map((c) => c === " " ? c : c
          + ($(".up", root).checked ? Array.from({ length: Math.ceil(Math.random() * n) }, () => pick(UP)).join("") : "")
          + ($(".dn", root).checked ? Array.from({ length: Math.ceil(Math.random() * n) }, () => pick(DOWN)).join("") : "")).join("");
      };
      $$("input", root).forEach((el) => el.addEventListener("input", gen));
      $(".re", root).onclick = gen; $(".cp", root).onclick = (e) => copyText($(".res", root).textContent, e.target);
      gen();
    } });

  /* ---------- lorem ipsum ---------- */
  const LOREM = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum".split(" ");
  tool({ id: "lorem-ipsum-generator", cat: "text", icon: "Lo", name: "Lorem Ipsum Generator", desc: "Placeholder text by paragraphs, sentences or words, as plain text or HTML.",
    render(root) {
      root.innerHTML = `<div class="card"><div class="field"><input type="number" class="n" value="3" min="1" max="200">
          <select class="unit"><option value="p">Paragraphs</option><option value="s">Sentences</option><option value="w">Words</option></select>
          <select class="fmt"><option value="text">Plain text</option><option value="html">HTML &lt;p&gt; tags</option></select></div>
        <label class="check"><input type="checkbox" class="start" checked> Start with “Lorem ipsum dolor sit amet…”</label>
        <div class="actions"><button class="gen">Generate</button><button class="soft cp">Copy</button></div>
        <pre class="out res" style="margin-top:12px;font-family:inherit;font-size:15px;line-height:1.6"></pre></div>`;
      const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
      const sentence = () => { const w = Array.from({ length: rnd(6, 14) }, () => LOREM[rnd(0, LOREM.length - 1)]); if (w.length > 8) w[rnd(3, w.length - 3)] += ","; const s = w.join(" "); return s[0].toUpperCase() + s.slice(1) + "."; };
      const gen = () => {
        const n = Math.max(1, Math.min(200, +$(".n", root).value || 1)), unit = $(".unit", root).value;
        let parts;
        if (unit === "w") parts = [Array.from({ length: n }, () => LOREM[rnd(0, LOREM.length - 1)]).join(" ")];
        else if (unit === "s") parts = [Array.from({ length: n }, sentence).join(" ")];
        else parts = Array.from({ length: n }, () => Array.from({ length: rnd(4, 7) }, sentence).join(" "));
        if ($(".start", root).checked) {
          const lead = "Lorem ipsum dolor sit amet, consectetur adipiscing elit.";
          parts[0] = unit === "w" ? LOREM.slice(0, Math.min(n, 8)).join(" ").replace(/^l/, "L") + (n > 8 ? " " + parts[0].split(" ").slice(8).join(" ") : "") : lead + " " + parts[0].split(". ").slice(1).join(". ");
        }
        $(".res", root).textContent = $(".fmt", root).value === "html" ? parts.map((p) => `<p>${p.trim()}</p>`).join("\n\n") : parts.map((p) => p.trim()).join("\n\n");
      };
      $(".gen", root).onclick = gen; $$("select, input", root).forEach((el) => el.addEventListener("change", gen));
      $(".cp", root).onclick = (e) => copyText($(".res", root).textContent, e.target);
      gen();
    } });
})();
