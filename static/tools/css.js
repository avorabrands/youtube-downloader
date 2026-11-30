/* CSS generators with live preview. All in the browser. */
(() => {
  const hexToRgb = (hex) => { const m = hex.replace("#", "").match(/\w\w/g); return m ? m.map((x) => parseInt(x, 16)) : [0, 0, 0]; };
  const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return a >= 1 ? hex : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(2)})`; };

  function controlsHTML(controls) {
    return controls.map((c) => {
      const label = `<div class="label">${esc(c.label)}</div>`;
      if (c.type === "range") return label + `<div class="field"><input type="range" name="${c.name}" min="${c.min}" max="${c.max}" step="${c.step || 1}" value="${c.def}"><span class="val meta" style="min-width:56px">${c.def}${c.unit || ""}</span></div>`;
      if (c.type === "color") return label + `<div class="field"><input type="color" name="${c.name}" value="${c.def}"><input type="text" data-for="${c.name}" value="${c.def}" style="width:110px"></div>`;
      if (c.type === "select") return label + `<select name="${c.name}" style="width:100%">${c.items.map(([v, l]) => `<option value="${esc(v)}" ${v === c.def ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
      if (c.type === "check") return `<label class="check"><input type="checkbox" name="${c.name}" ${c.def ? "checked" : ""}> ${esc(c.label)}</label>`;
      if (c.type === "text") return label + `<input type="text" name="${c.name}" value="${esc(c.def)}" style="width:100%">`;
      return "";
    }).join("");
  }
  function readControls(root, controls) {
    const v = {};
    controls.forEach((c) => {
      const el = $(`[name="${c.name}"]`, root);
      v[c.name] = c.type === "range" ? +el.value : c.type === "check" ? el.checked : el.value;
    });
    return v;
  }

  /**
   * cssTool({ id, name, desc, icon, controls, css(v) -> { rules: "decl;...", extra?: "@keyframes…", selector? },
   *           previewHTML, stage?: css for the preview area })
   */
  function cssTool(o) {
    return tool({ cat: "css", ...o, render(root) {
      const cls = "pv-" + o.id;
      root.innerHTML = `<div class="two" style="align-items:start"><div class="card" style="margin-top:0">${controlsHTML(o.controls)}
          ${o.presets ? `<div class="label">Presets</div><div class="options presets">${o.presets.map((p, i) => `<button class="soft small" data-p="${i}">${esc(p.name)}</button>`).join("")}</div>` : ""}</div>
        <div><div class="stage" style="border-radius:16px;border:1px solid var(--line);min-height:260px;display:grid;place-items:center;padding:24px;overflow:hidden;${o.stage || "background:var(--chip)"}">
          ${(o.previewHTML || `<div class="X" style="width:160px;height:160px;background:#fff;border-radius:12px"></div>`).replace(/class="X/g, `class="${cls}`)}</div>
          <div class="label">CSS</div><pre class="out code"></pre><div class="actions"><button class="soft small cp">Copy CSS</button>${o.extraActions || ""}</div></div></div><style class="live"></style>`;
      const update = () => {
        const v = readControls(root, o.controls);
        const { rules, extra = "", selector } = o.css(v);
        const pretty = rules.split(";").map((s) => s.trim()).filter(Boolean).map((s) => "  " + s + ";").join("\n");
        $(".code", root).textContent = `${selector || ".element"} {\n${pretty}\n}${extra ? "\n\n" + extra.trim() : ""}`;
        $(".live", root).textContent = `.${cls} { ${rules} } ${extra.replace(/\.element/g, "." + cls)}`;
        $$("input[type=range]", root).forEach((r) => { const c = o.controls.find((x) => x.name === r.name); r.nextElementSibling.textContent = r.value + (c.unit || ""); });
        if (o.after) o.after(v, root, cls);
      };
      $$("input, select", root).forEach((el) => el.addEventListener("input", () => {
        if (el.dataset.for) { if (/^#[0-9a-f]{6}$/i.test(el.value)) $(`[name="${el.dataset.for}"]`, root).value = el.value; }
        else if (el.type === "color") { const t = $(`[data-for="${el.name}"]`, root); if (t) t.value = el.value; }
        update();
      }));
      $$("[data-p]", root).forEach((b) => b.onclick = () => {
        const p = o.presets[+b.dataset.p];
        Object.entries(p.v).forEach(([k, val]) => { const el = $(`[name="${k}"]`, root); if (!el) return; if (el.type === "checkbox") el.checked = val; else el.value = val; const t = $(`[data-for="${k}"]`, root); if (t) t.value = val; });
        update();
      });
      $(".cp", root).onclick = (e) => copyText($(".code", root).textContent, e.target);
      if (o.setup) o.setup(root, cls);
      update();
    } });
  }

  /* ---------- shadows & borders ---------- */
  cssTool({ id: "box-shadow-generator", name: "Box Shadow CSS Generator", icon: "▢", desc: "Design soft, sharp or layered box shadows and copy the CSS.",
    controls: [{ type: "range", name: "x", label: "Horizontal offset", min: -100, max: 100, def: 0, unit: "px" }, { type: "range", name: "y", label: "Vertical offset", min: -100, max: 100, def: 12, unit: "px" },
      { type: "range", name: "blur", label: "Blur", min: 0, max: 150, def: 30, unit: "px" }, { type: "range", name: "spread", label: "Spread", min: -50, max: 50, def: -6, unit: "px" },
      { type: "color", name: "color", label: "Shadow color", def: "#000000" }, { type: "range", name: "op", label: "Opacity", min: 0, max: 1, step: 0.01, def: 0.25 },
      { type: "check", name: "inset", label: "Inset (inner shadow)", def: false }, { type: "check", name: "layer", label: "Add a soft second layer for realism", def: true }],
    presets: [{ name: "Soft", v: { x: 0, y: 12, blur: 30, spread: -6, op: 0.25, inset: false } }, { name: "Sharp", v: { x: 6, y: 6, blur: 0, spread: 0, op: 1, inset: false, layer: false } },
      { name: "Floating", v: { x: 0, y: 30, blur: 60, spread: -12, op: 0.35 } }, { name: "Inner", v: { x: 0, y: 4, blur: 12, spread: 0, op: 0.3, inset: true, layer: false } }],
    css: (v) => {
      let s = `${v.inset ? "inset " : ""}${v.x}px ${v.y}px ${v.blur}px ${v.spread}px ${rgba(v.color, v.op)}`;
      if (v.layer && !v.inset) s += `, 0 ${Math.round(v.y / 4)}px ${Math.round(v.blur / 4)}px ${rgba(v.color, v.op * 0.6)}`;
      return { rules: `box-shadow: ${s}` };
    } });
  cssTool({ id: "css-border-generator", name: "CSS Border Generator", icon: "▭", desc: "Pick border width, style and color for each side.",
    controls: [{ type: "range", name: "w", label: "Width", min: 0, max: 30, def: 4, unit: "px" }, { type: "select", name: "st", label: "Style", def: "solid", items: ["solid", "dashed", "dotted", "double", "groove", "ridge", "inset", "outset"].map((s) => [s, s]) },
      { type: "color", name: "c", label: "Color", def: "#e5322d" }, { type: "select", name: "sides", label: "Sides", def: "all", items: [["all", "All sides"], ["top", "Top"], ["bottom", "Bottom"], ["left", "Left"], ["right", "Right"], ["tb", "Top + bottom"], ["lr", "Left + right"]] },
      { type: "range", name: "r", label: "Corner radius", min: 0, max: 80, def: 12, unit: "px" }],
    css: (v) => {
      const b = `${v.w}px ${v.st} ${v.c}`;
      const map = { all: [`border: ${b}`], top: [`border-top: ${b}`], bottom: [`border-bottom: ${b}`], left: [`border-left: ${b}`], right: [`border-right: ${b}`], tb: [`border-top: ${b}`, `border-bottom: ${b}`], lr: [`border-left: ${b}`, `border-right: ${b}`] };
      return { rules: [...map[v.sides], `border-radius: ${v.r}px`].join(";") };
    } });
  cssTool({ id: "border-radius-generator", name: "CSS Border Radius Generator", icon: "◜", desc: "Round each corner separately, or make blob shapes.",
    controls: [{ type: "range", name: "tl", label: "Top left", min: 0, max: 100, def: 24, unit: "%" }, { type: "range", name: "tr", label: "Top right", min: 0, max: 100, def: 24, unit: "%" },
      { type: "range", name: "br", label: "Bottom right", min: 0, max: 100, def: 24, unit: "%" }, { type: "range", name: "bl", label: "Bottom left", min: 0, max: 100, def: 24, unit: "%" },
      { type: "select", name: "unit", label: "Unit", def: "%", items: [["%", "Percent"], ["px", "Pixels"]] }],
    presets: [{ name: "Pill", v: { tl: 50, tr: 50, br: 50, bl: 50 } }, { name: "Leaf", v: { tl: 70, tr: 0, br: 70, bl: 0 } }, { name: "Blob", v: { tl: 63, tr: 37, br: 54, bl: 46 } }, { name: "Ticket", v: { tl: 10, tr: 40, br: 10, bl: 40 } }],
    previewHTML: `<div class="X" style="width:200px;height:200px;background:linear-gradient(135deg,#e5322d,#7c3aed)"></div>`,
    css: (v) => ({ rules: `border-radius: ${[v.tl, v.tr, v.br, v.bl].map((x) => x + v.unit).join(" ")}` }) });
  cssTool({ id: "css-drop-shadow-generator", name: "CSS Drop Shadow Generator", icon: "☁", desc: "Shadows that follow the shape of transparent images and icons (filter: drop-shadow).",
    controls: [{ type: "range", name: "x", label: "Horizontal offset", min: -50, max: 50, def: 6, unit: "px" }, { type: "range", name: "y", label: "Vertical offset", min: -50, max: 50, def: 10, unit: "px" },
      { type: "range", name: "blur", label: "Blur", min: 0, max: 60, def: 12, unit: "px" }, { type: "color", name: "c", label: "Color", def: "#000000" }, { type: "range", name: "op", label: "Opacity", min: 0, max: 1, step: 0.01, def: 0.4 }],
    previewHTML: `<svg class="X" width="180" height="180" viewBox="0 0 24 24"><path fill="#f5b301" d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>`,
    css: (v) => ({ rules: `filter: drop-shadow(${v.x}px ${v.y}px ${v.blur}px ${rgba(v.c, v.op)})` }) });
  cssTool({ id: "css-text-shadow-generator", name: "CSS Text Shadow Generator", icon: "T", desc: "Add glow, 3D, neon or soft shadows to text.",
    controls: [{ type: "text", name: "t", label: "Preview text", def: "Shadow" }, { type: "range", name: "x", label: "Horizontal offset", min: -30, max: 30, def: 3, unit: "px" },
      { type: "range", name: "y", label: "Vertical offset", min: -30, max: 30, def: 3, unit: "px" }, { type: "range", name: "blur", label: "Blur", min: 0, max: 40, def: 6, unit: "px" },
      { type: "color", name: "c", label: "Shadow color", def: "#e5322d" }, { type: "color", name: "tc", label: "Text color", def: "#1c1b19" }, { type: "select", name: "fx", label: "Effect", def: "plain", items: [["plain", "Plain shadow"], ["neon", "Neon glow"], ["3d", "3D stacked"], ["outline", "Outline"]] }],
    previewHTML: `<div class="X" style="font:800 64px/1.1 -apple-system,sans-serif;text-align:center"></div>`, stage: "background:#f4f2ee",
    css: (v) => {
      let s = `${v.x}px ${v.y}px ${v.blur}px ${v.c}`;
      if (v.fx === "neon") s = [4, 10, 20, 40].map((b) => `0 0 ${b}px ${v.c}`).join(", ");
      if (v.fx === "3d") s = [1, 2, 3, 4, 5].map((i) => `${i}px ${i}px 0 ${v.c}`).join(", ") + `, 6px 6px ${v.blur}px rgba(0, 0, 0, 0.3)`;
      if (v.fx === "outline") s = `-1px -1px 0 ${v.c}, 1px -1px 0 ${v.c}, -1px 1px 0 ${v.c}, 1px 1px 0 ${v.c}`;
      return { rules: `color: ${v.tc}; text-shadow: ${s}` };
    },
    after: (v, root, cls) => { $("." + cls, root).textContent = v.t; } });
  cssTool({ id: "neumorphism-generator", name: "Neumorphism CSS Generator", icon: "◯", desc: "Soft, extruded “neumorphic” UI shapes with matching light and dark shadows.",
    controls: [{ type: "color", name: "bg", label: "Background color", def: "#e0e5ec" }, { type: "range", name: "size", label: "Size", min: 80, max: 260, def: 180, unit: "px" },
      { type: "range", name: "r", label: "Radius", min: 0, max: 130, def: 40, unit: "px" }, { type: "range", name: "d", label: "Distance", min: 2, max: 40, def: 18, unit: "px" },
      { type: "range", name: "i", label: "Intensity", min: 0.05, max: 0.5, step: 0.01, def: 0.2 }, { type: "select", name: "shape", label: "Shape", def: "flat", items: [["flat", "Flat"], ["concave", "Concave"], ["convex", "Convex"], ["pressed", "Pressed"]] }],
    previewHTML: `<div class="X"></div>`,
    css: (v) => {
      const [r, g, b] = hexToRgb(v.bg), sh = (k) => "#" + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x * k)))).map((x) => x.toString(16).padStart(2, "0")).join("");
      const dark = sh(1 - v.i), light = sh(1 + v.i), blur = v.d * 2;
      const bgv = v.shape === "concave" ? `linear-gradient(145deg, ${dark}, ${light})` : v.shape === "convex" ? `linear-gradient(145deg, ${light}, ${dark})` : v.bg;
      const shadow = v.shape === "pressed" ? `inset ${v.d}px ${v.d}px ${blur}px ${dark}, inset -${v.d}px -${v.d}px ${blur}px ${light}` : `${v.d}px ${v.d}px ${blur}px ${dark}, -${v.d}px -${v.d}px ${blur}px ${light}`;
      return { rules: `width: ${v.size}px; height: ${v.size}px; border-radius: ${v.r}px; background: ${bgv}; box-shadow: ${shadow}` };
    },
    after: (v, root) => { $(".stage", root).style.background = v.bg; } });
  cssTool({ id: "glassmorphism-generator", name: "Glassmorphism CSS Generator", icon: "▤", desc: "Frosted-glass cards with blur, transparency and a subtle border.",
    controls: [{ type: "range", name: "blur", label: "Blur", min: 0, max: 40, def: 14, unit: "px" }, { type: "range", name: "op", label: "Transparency", min: 0, max: 0.8, step: 0.01, def: 0.18 },
      { type: "color", name: "c", label: "Glass color", def: "#ffffff" }, { type: "range", name: "sat", label: "Saturation", min: 100, max: 200, def: 160, unit: "%" },
      { type: "range", name: "r", label: "Radius", min: 0, max: 40, def: 18, unit: "px" }, { type: "check", name: "border", label: "Light border", def: true }],
    stage: "background:linear-gradient(135deg,#ff6b6b,#5f27cd 60%,#00d2d3)",
    previewHTML: `<div style="position:relative;width:100%;display:grid;place-items:center"><div style="position:absolute;width:120px;height:120px;border-radius:50%;background:#feca57;left:12%;top:-10px"></div><div style="position:absolute;width:90px;height:90px;border-radius:50%;background:#48dbfb;right:14%;bottom:-6px"></div>
      <div class="X" style="position:relative;width:260px;padding:28px;color:#fff;font-weight:600">Frosted glass card<br><small style="opacity:.85;font-weight:400">The background shows through, softly blurred.</small></div></div>`,
    css: (v) => ({ rules: `background: ${rgba(v.c, v.op)}; backdrop-filter: blur(${v.blur}px) saturate(${v.sat}%); -webkit-backdrop-filter: blur(${v.blur}px) saturate(${v.sat}%); border-radius: ${v.r}px${v.border ? `; border: 1px solid ${rgba(v.c, Math.min(1, v.op + 0.15))}` : ""}; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18)` }) });

  /* ---------- transforms & animation ---------- */
  cssTool({ id: "css-transform-generator", name: "CSS Transform Generator", icon: "⤾", desc: "Rotate, scale, skew, move and tilt in 3D.",
    controls: [{ type: "range", name: "rot", label: "Rotate", min: -180, max: 180, def: 15, unit: "°" }, { type: "range", name: "sc", label: "Scale", min: 0.2, max: 2, step: 0.05, def: 1 },
      { type: "range", name: "tx", label: "Move X", min: -100, max: 100, def: 0, unit: "px" }, { type: "range", name: "ty", label: "Move Y", min: -100, max: 100, def: 0, unit: "px" },
      { type: "range", name: "skx", label: "Skew X", min: -45, max: 45, def: 0, unit: "°" }, { type: "range", name: "sky", label: "Skew Y", min: -45, max: 45, def: 0, unit: "°" },
      { type: "range", name: "rx", label: "Tilt X (3D)", min: -80, max: 80, def: 0, unit: "°" }, { type: "range", name: "ry", label: "Tilt Y (3D)", min: -80, max: 80, def: 0, unit: "°" }],
    previewHTML: `<div class="X" style="width:140px;height:140px;background:linear-gradient(135deg,#e5322d,#f59e0b);border-radius:14px;display:grid;place-items:center;color:#fff;font-weight:800">CSS</div>`,
    css: (v) => {
      const p = [];
      if (v.rx || v.ry) p.push("perspective(600px)");
      if (v.tx || v.ty) p.push(`translate(${v.tx}px, ${v.ty}px)`);
      if (v.rx) p.push(`rotateX(${v.rx}deg)`); if (v.ry) p.push(`rotateY(${v.ry}deg)`);
      if (v.rot) p.push(`rotate(${v.rot}deg)`); if (v.sc !== 1) p.push(`scale(${v.sc})`);
      if (v.skx || v.sky) p.push(`skew(${v.skx}deg, ${v.sky}deg)`);
      return { rules: `transform: ${p.join(" ") || "none"}` };
    } });
  const ANIMS = {
    bounce: "0%, 100% { transform: translateY(0); } 50% { transform: translateY(-40px); }",
    pulse: "0%, 100% { transform: scale(1); } 50% { transform: scale(1.15); }",
    spin: "from { transform: rotate(0deg); } to { transform: rotate(360deg); }",
    shake: "0%, 100% { transform: translateX(0); } 20%, 60% { transform: translateX(-12px); } 40%, 80% { transform: translateX(12px); }",
    fade: "0%, 100% { opacity: 1; } 50% { opacity: 0.2; }",
    wobble: "0%, 100% { transform: rotate(0); } 25% { transform: rotate(-12deg); } 75% { transform: rotate(12deg); }",
    slide: "0% { transform: translateX(-60px); opacity: 0; } 100% { transform: translateX(0); opacity: 1; }",
    flip: "0% { transform: perspective(400px) rotateY(0); } 100% { transform: perspective(400px) rotateY(360deg); }",
  };
  const pretty = (kf) => kf.replace(/\s*\{\s*/g, " {\n    ").replace(/;\s*\}\s*/g, ";\n  }\n  ").replace(/\n  $/, "");
  cssTool({ id: "css-animation-generator", name: "CSS Transition & Animation Generator", icon: "↻", desc: "Pick a ready-made animation, tune timing and easing, and copy keyframes. Hover the box to see the transition.",
    controls: [{ type: "select", name: "a", label: "Animation", def: "bounce", items: Object.keys(ANIMS).map((k) => [k, k[0].toUpperCase() + k.slice(1)]) },
      { type: "range", name: "dur", label: "Duration", min: 0.2, max: 5, step: 0.1, def: 1.2, unit: "s" }, { type: "range", name: "delay", label: "Delay", min: 0, max: 3, step: 0.1, def: 0, unit: "s" },
      { type: "select", name: "ease", label: "Easing", def: "ease-in-out", items: ["ease", "ease-in", "ease-out", "ease-in-out", "linear", "cubic-bezier(0.68, -0.55, 0.27, 1.55)"].map((e) => [e, e]) },
      { type: "select", name: "it", label: "Repeat", def: "infinite", items: [["infinite", "Forever"], ["1", "Once"], ["3", "3 times"]] }, { type: "check", name: "alt", label: "Alternate direction", def: false },
      { type: "range", name: "tdur", label: "Hover transition duration", min: 0.1, max: 2, step: 0.05, def: 0.3, unit: "s" }],
    previewHTML: `<div class="X" style="width:110px;height:110px;background:#e5322d;border-radius:18px"></div>`,
    css: (v) => ({ rules: `animation: ${v.a} ${v.dur}s ${v.ease} ${v.delay}s ${v.it}${v.alt ? " alternate" : ""}; transition: transform ${v.tdur}s ${v.ease}, box-shadow ${v.tdur}s ${v.ease}`,
      extra: `@keyframes ${v.a} {\n  ${pretty(ANIMS[v.a])}\n}\n\n.element:hover {\n  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.3);\n}` }) });

  /* ---------- gradients ---------- */
  const gradControls = [{ type: "select", name: "type", label: "Type", def: "linear", items: [["linear", "Linear"], ["radial", "Radial"], ["conic", "Conic"]] },
    { type: "range", name: "ang", label: "Angle", min: 0, max: 360, def: 135, unit: "°" }, { type: "color", name: "c1", label: "Color 1", def: "#e5322d" },
    { type: "range", name: "p1", label: "Color 1 position", min: 0, max: 100, def: 0, unit: "%" }, { type: "color", name: "c2", label: "Color 2", def: "#7c3aed" },
    { type: "range", name: "p2", label: "Color 2 position", min: 0, max: 100, def: 100, unit: "%" }, { type: "check", name: "use3", label: "Add a third color", def: false }, { type: "color", name: "c3", label: "Color 3", def: "#06b6d4" }];
  const gradient = (v) => {
    const stops = [`${v.c1} ${v.p1}%`, ...(v.use3 ? [`${v.c3} ${Math.round((v.p1 + v.p2) / 2)}%`] : []), `${v.c2} ${v.p2}%`].join(", ");
    return v.type === "radial" ? `radial-gradient(circle, ${stops})` : v.type === "conic" ? `conic-gradient(from ${v.ang}deg, ${stops})` : `linear-gradient(${v.ang}deg, ${stops})`;
  };
  cssTool({ id: "css-gradient-generator", name: "CSS Gradient Generator", icon: "◐", desc: "Make linear, radial and conic gradients with 2 or 3 colors.",
    controls: gradControls, previewHTML: `<div class="X" style="width:100%;height:220px;border-radius:14px"></div>`,
    presets: [{ name: "Sunset", v: { c1: "#ff7e5f", c2: "#feb47b", ang: 90, use3: false } }, { name: "Ocean", v: { c1: "#2193b0", c2: "#6dd5ed", ang: 135 } }, { name: "Purple haze", v: { c1: "#7f00ff", c2: "#e100ff", ang: 45 } }, { name: "Mint", v: { c1: "#00b09b", c2: "#96c93d", ang: 120 } }],
    css: (v) => ({ rules: `background: ${v.c1}; background: ${gradient(v)}` }) });
  cssTool({ id: "css-text-gradient-generator", name: "CSS Text Gradient Generator", icon: "A", desc: "Fill headings with a gradient.",
    controls: [{ type: "text", name: "t", label: "Preview text", def: "Gradient text" }, ...gradControls], stage: "background:var(--card)",
    previewHTML: `<div class="X" style="font:900 60px/1.1 -apple-system,sans-serif;text-align:center"></div>`,
    css: (v) => ({ rules: `background: ${gradient(v)}; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent` }),
    after: (v, root, cls) => { $("." + cls, root).textContent = v.t; } });
  cssTool({ id: "animated-gradient-background", name: "Animated Gradient Background Generator", icon: "≋", desc: "A slowly shifting multi-color background for hero sections.",
    controls: [{ type: "color", name: "c1", label: "Color 1", def: "#ee7752" }, { type: "color", name: "c2", label: "Color 2", def: "#e73c7e" }, { type: "color", name: "c3", label: "Color 3", def: "#23a6d5" },
      { type: "color", name: "c4", label: "Color 4", def: "#23d5ab" }, { type: "range", name: "ang", label: "Angle", min: 0, max: 360, def: -45, unit: "°" }, { type: "range", name: "dur", label: "Speed (seconds per loop)", min: 3, max: 30, def: 12, unit: "s" }],
    previewHTML: `<div class="X" style="width:100%;height:240px;border-radius:14px"></div>`,
    css: (v) => ({ rules: `background: linear-gradient(${v.ang}deg, ${v.c1}, ${v.c2}, ${v.c3}, ${v.c4}); background-size: 400% 400%; animation: gradientShift ${v.dur}s ease infinite`,
      extra: "@keyframes gradientShift {\n  0% { background-position: 0% 50%; }\n  50% { background-position: 100% 50%; }\n  100% { background-position: 0% 50%; }\n}" }) });

  /* ---------- text animations ---------- */
  cssTool({ id: "css-animated-text-generator", name: "CSS Animated Text Generator", icon: "✦", desc: "Shimmer, glow, wave and bounce effects for headings.",
    controls: [{ type: "text", name: "t", label: "Text", def: "Hello there" }, { type: "select", name: "fx", label: "Effect", def: "shimmer", items: [["shimmer", "Shimmer"], ["glow", "Pulsing glow"], ["wave", "Wave"], ["pop", "Pop in"]] },
      { type: "color", name: "c", label: "Color", def: "#e5322d" }, { type: "range", name: "dur", label: "Duration", min: 0.5, max: 6, step: 0.1, def: 2, unit: "s" }],
    previewHTML: `<div class="X" style="font:900 56px/1.2 -apple-system,sans-serif;text-align:center"></div>`, stage: "background:#111",
    css: (v) => {
      if (v.fx === "shimmer") return { rules: `background: linear-gradient(90deg, ${v.c} 0%, #ffffff 50%, ${v.c} 100%); background-size: 200% auto; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; animation: shimmer ${v.dur}s linear infinite`,
        extra: "@keyframes shimmer {\n  to { background-position: -200% center; }\n}" };
      if (v.fx === "glow") return { rules: `color: #fff; animation: glow ${v.dur}s ease-in-out infinite alternate`,
        extra: `@keyframes glow {\n  from { text-shadow: 0 0 4px ${v.c}, 0 0 10px ${v.c}; }\n  to { text-shadow: 0 0 12px ${v.c}, 0 0 30px ${v.c}, 0 0 50px ${v.c}; }\n}` };
      if (v.fx === "wave") return { rules: `color: ${v.c}; display: inline-block`, selector: ".element span",
        extra: `.element span {\n  display: inline-block;\n  animation: wave ${v.dur}s ease-in-out infinite;\n  animation-delay: calc(var(--i) * 0.08s);\n}\n@keyframes wave {\n  0%, 100% { transform: translateY(0); }\n  50% { transform: translateY(-14px); }\n}\n/* HTML: wrap each letter: <span style="--i:0">H</span><span style="--i:1">e</span>… */` };
      return { rules: `color: ${v.c}; animation: pop ${v.dur}s cubic-bezier(0.34, 1.56, 0.64, 1) infinite`,
        extra: "@keyframes pop {\n  0% { transform: scale(0.6); opacity: 0; }\n  40%, 100% { transform: scale(1); opacity: 1; }\n}" };
    },
    after: (v, root, cls) => {
      const el = $("." + cls, root);
      el.innerHTML = v.fx === "wave" ? [...v.t].map((c, i) => `<span style="--i:${i};display:inline-block;animation:wave ${v.dur}s ease-in-out ${i * 0.08}s infinite;color:${v.c}">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("") : esc(v.t);
      $(".live", root).textContent += "@keyframes wave{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}";
    } });
  cssTool({ id: "css-typing-animation-generator", name: "CSS Typing Animation Generator", icon: "⌨", desc: "A typewriter effect with a blinking cursor, in pure CSS.",
    controls: [{ type: "text", name: "t", label: "Text", def: "Hi, I build websites." }, { type: "range", name: "dur", label: "Typing time", min: 0.5, max: 8, step: 0.1, def: 3, unit: "s" },
      { type: "color", name: "c", label: "Text color", def: "#1c1b19" }, { type: "color", name: "cur", label: "Cursor color", def: "#e5322d" }, { type: "check", name: "loop", label: "Repeat", def: true }],
    previewHTML: `<div class="X" style="font:600 30px/1.3 ui-monospace,Menlo,monospace"></div>`, stage: "background:#f4f2ee",
    css: (v) => {
      const n = [...v.t].length;
      return { rules: `color: ${v.c}; width: ${n}ch; white-space: nowrap; overflow: hidden; border-right: 3px solid ${v.cur}; animation: typing ${v.dur}s steps(${n}) ${v.loop ? "infinite alternate" : "forwards"}, blink 0.75s step-end infinite`,
        extra: `@keyframes typing {\n  from { width: 0; }\n}\n@keyframes blink {\n  50% { border-color: transparent; }\n}` };
    },
    after: (v, root, cls) => { const el = $("." + cls, root); el.textContent = v.t; el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; } });

  /* ---------- image filters ---------- */
  cssTool({ id: "css-image-filter-generator", name: "CSS Image Filter Generator", icon: "◑", desc: "Blur, brighten, desaturate or tint images with CSS filters. Try it on your own photo.",
    controls: [{ type: "range", name: "br", label: "Brightness", min: 0, max: 200, def: 100, unit: "%" }, { type: "range", name: "co", label: "Contrast", min: 0, max: 200, def: 100, unit: "%" },
      { type: "range", name: "sa", label: "Saturation", min: 0, max: 300, def: 100, unit: "%" }, { type: "range", name: "gr", label: "Grayscale", min: 0, max: 100, def: 0, unit: "%" },
      { type: "range", name: "se", label: "Sepia", min: 0, max: 100, def: 0, unit: "%" }, { type: "range", name: "hu", label: "Hue rotate", min: 0, max: 360, def: 0, unit: "°" },
      { type: "range", name: "bl", label: "Blur", min: 0, max: 20, step: 0.5, def: 0, unit: "px" }, { type: "range", name: "inv", label: "Invert", min: 0, max: 100, def: 0, unit: "%" }],
    presets: [{ name: "Vintage", v: { se: 60, co: 110, sa: 80, br: 105 } }, { name: "Black & white", v: { gr: 100, co: 120, se: 0, sa: 100 } }, { name: "Vivid", v: { sa: 180, co: 115, gr: 0, se: 0 } }, { name: "Reset", v: { br: 100, co: 100, sa: 100, gr: 0, se: 0, hu: 0, bl: 0, inv: 0 } }],
    previewHTML: `<img class="X" alt="" style="max-width:100%;max-height:300px;border-radius:12px" src="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260"><defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#f9a8d4"/></linearGradient></defs><rect width="400" height="260" fill="url(#s)"/><circle cx="300" cy="80" r="40" fill="#fde047"/><path d="M0 260 L120 120 L200 200 L280 110 L400 260Z" fill="#166534"/><path d="M0 260 L80 190 L160 260Z" fill="#14532d"/></svg>')}">`,
    css: (v) => {
      const f = [];
      if (v.br !== 100) f.push(`brightness(${v.br}%)`); if (v.co !== 100) f.push(`contrast(${v.co}%)`); if (v.sa !== 100) f.push(`saturate(${v.sa}%)`);
      if (v.gr) f.push(`grayscale(${v.gr}%)`); if (v.se) f.push(`sepia(${v.se}%)`); if (v.hu) f.push(`hue-rotate(${v.hu}deg)`); if (v.bl) f.push(`blur(${v.bl}px)`); if (v.inv) f.push(`invert(${v.inv}%)`);
      return { rules: `filter: ${f.join(" ") || "none"}` };
    },
    extraActions: `<label class="btn soft small" style="cursor:pointer">Use my photo<input type="file" accept="image/*" class="own" hidden></label>`,
    setup: (root, cls) => { $(".own", root).onchange = (e) => { if (e.target.files[0]) $("." + cls, root).src = URL.createObjectURL(e.target.files[0]); }; } });

  /* ---------- gradient background collections ---------- */
  function gradientSet(id, name, icon, list) {
    tool({ id, cat: "css", icon, name, desc: `${list.length} ready-made ${name.toLowerCase().replace(" background", "")} backgrounds. Copy the CSS or save as a wallpaper.`, keywords: "gradient wallpaper background",
      render(root) {
        root.innerHTML = `<div class="grid">${list.map((g, i) => `<div class="tool" style="padding:0;overflow:hidden;cursor:default"><div style="height:120px;background:${g}"></div>
          <div style="padding:10px;display:flex;gap:6px;flex-wrap:wrap"><button class="soft small" data-c="${i}">Copy CSS</button><button class="soft small" data-w="${i}">Save 1920×1080</button></div></div>`).join("")}</div>`;
        $$("[data-c]", root).forEach((b) => b.onclick = () => copyText(`background: ${list[+b.dataset.c]};`, b));
        $$("[data-w]", root).forEach((b) => b.onclick = () => {
          const cv = document.createElement("canvas"); cv.width = 1920; cv.height = 1080; const ctx = cv.getContext("2d");
          const g = list[+b.dataset.w], ang = +(g.match(/(\d+)deg/) || [0, 135])[1] * Math.PI / 180;
          const cols = [...g.matchAll(/(#[0-9a-f]{6})\s*(\d+)?%?/gi)];
          const dx = Math.sin(ang) * 1100, dy = -Math.cos(ang) * 1100;
          const lg = ctx.createLinearGradient(960 - dx, 540 - dy, 960 + dx, 540 + dy);
          cols.forEach((m, i) => lg.addColorStop(m[2] ? m[2] / 100 : i / (cols.length - 1), m[1]));
          ctx.fillStyle = lg; ctx.fillRect(0, 0, 1920, 1080);
          cv.toBlob((blob) => saveBlob(blob, `${id}-${+b.dataset.w + 1}.png`));
        });
      } });
  }
  const hsl2hex = (hh, s, l) => { s /= 100; l /= 100; const f = (n) => { const k = (n + hh / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return `#${f(0)}${f(8)}${f(4)}`; };
  const family = (h1, h2, sat, l1, l2, n = 12) => Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), a = [90, 135, 160, 45, 180, 120][i % 6];
    const ha = h1 + (h2 - h1) * t, hb = ha + (i % 2 ? 18 : -14);
    const la = l1 + ((i * 7) % 5) * ((l2 - l1) / 5), lb = Math.min(95, la + 14 + (i % 3) * 6);
    return `linear-gradient(${a}deg, ${hsl2hex((ha + 360) % 360, sat, la)} 0%, ${hsl2hex((hb + 360) % 360, sat - 8, lb)} 100%)`;
  });
  gradientSet("blue-gradient-background", "Blue Gradient Background", "🟦", family(195, 240, 80, 30, 55));
  gradientSet("green-gradient-background", "Green Gradient Background", "🟩", family(90, 165, 65, 28, 50));
  gradientSet("red-gradient-background", "Red Gradient Background", "🟥", family(-10, 15, 80, 35, 55));
  gradientSet("pink-gradient-background", "Pink Gradient Background", "🌸", family(310, 345, 75, 50, 70));
  gradientSet("orange-gradient-background", "Orange Gradient Background", "🟧", family(15, 40, 90, 45, 58));
  gradientSet("yellow-gradient-background", "Yellow Gradient Background", "🟨", family(40, 58, 95, 50, 62));
  gradientSet("black-gradient-background", "Black Gradient Background", "⬛", family(200, 260, 12, 2, 10));
  gradientSet("dark-gradient-background", "Dark Gradient Background", "🌑", family(200, 300, 35, 8, 20));
  gradientSet("light-gradient-background", "Light Gradient Background", "⬜", family(0, 300, 70, 88, 93));
  gradientSet("rainbow-gradient-background", "Rainbow Gradient Background", "🌈", [
    "linear-gradient(90deg, #ff0000 0%, #ff8000 17%, #ffff00 33%, #00c000 50%, #0080ff 67%, #4b00ff 83%, #9400d3 100%)",
    "linear-gradient(135deg, #f72585 0%, #b5179e 25%, #7209b7 50%, #4361ee 75%, #4cc9f0 100%)",
    "linear-gradient(45deg, #ff9a9e 0%, #fad0c4 25%, #fbc2eb 50%, #a6c1ee 75%, #84fab0 100%)",
    "linear-gradient(120deg, #f6d365 0%, #fda085 33%, #f093fb 66%, #5ee7df 100%)",
    "linear-gradient(90deg, #12c2e9 0%, #c471ed 50%, #f64f59 100%)",
    "linear-gradient(160deg, #ff6b6b 0%, #feca57 33%, #48dbfb 66%, #1dd1a1 100%)",
    "linear-gradient(90deg, #e81416 0%, #ffa500 20%, #faeb36 40%, #79c314 60%, #487de7 80%, #70369d 100%)",
    "linear-gradient(135deg, #a8edea 0%, #fed6e3 50%, #fbc2eb 100%)",
    "linear-gradient(45deg, #ee0979 0%, #ff6a00 50%, #ffd200 100%)",
    "linear-gradient(180deg, #ff512f 0%, #f09819 33%, #3cba92 66%, #0ba360 100%)",
    "linear-gradient(90deg, #43cea2 0%, #185a9d 50%, #8e2de2 100%)",
    "linear-gradient(135deg, #fc466b 0%, #3f5efb 100%)",
  ]);

  /* ---------- calculators & converters ---------- */
  tool({ id: "aspect-ratio-calculator", cat: "css", icon: "16:9", name: "Aspect Ratio Calculator", desc: "Find the missing width or height for any ratio, and simplify sizes to a ratio.",
    render(root) {
      root.innerHTML = `<div class="card"><div class="label">Ratio</div><div class="field"><input type="number" class="rw" value="16" min="0.01" step="any"><span>:</span><input type="number" class="rh" value="9" min="0.01" step="any">
        <select class="pre"><option value="">Common…</option>${["16:9", "4:3", "1:1", "9:16", "4:5", "21:9", "3:2", "2:1", "1.91:1"].map((r) => `<option>${r}</option>`).join("")}</select></div>
        <div class="two"><div><div class="label">Width</div><input type="number" class="w" value="1920" style="width:100%"></div><div><div class="label">Height</div><input type="number" class="h" value="1080" style="width:100%"></div></div>
        <div class="hint">Change the width or height and the other one updates to keep the ratio.</div><div class="list res" style="margin-top:14px"></div></div>`;
      const gcd = (a, b) => (b ? gcd(b, a % b) : a);
      const show = () => {
        const w = +$(".w", root).value, hh = +$(".h", root).value, rw = +$(".rw", root).value, rh = +$(".rh", root).value;
        const g = gcd(Math.round(w), Math.round(hh)) || 1;
        $(".res", root).innerHTML = `<div class="item"><span>Simplified ratio of ${w} × ${hh}</span><b>${Math.round(w) / g}:${Math.round(hh) / g}</b></div>
          <div class="item"><span>Decimal</span><b>${(w / hh).toFixed(4)}</b></div>
          <div class="item"><span>CSS</span><code>aspect-ratio: ${rw} / ${rh};</code></div>
          <div class="item"><span>Padding hack (old browsers)</span><code>padding-top: ${((rh / rw) * 100).toFixed(4)}%;</code></div>`;
      };
      $(".w", root).oninput = () => { $(".h", root).value = Math.round(+$(".w", root).value * +$(".rh", root).value / +$(".rw", root).value); show(); };
      $(".h", root).oninput = () => { $(".w", root).value = Math.round(+$(".h", root).value * +$(".rw", root).value / +$(".rh", root).value); show(); };
      const ratioChange = () => $(".w", root).oninput();
      $(".rw", root).oninput = ratioChange; $(".rh", root).oninput = ratioChange;
      $(".pre", root).onchange = (e) => { if (!e.target.value) return; const [a, b] = e.target.value.split(":"); $(".rw", root).value = a; $(".rh", root).value = b; ratioChange(); };
      show();
    } });
  const hexRgb = (dir) => ({ id: dir === "h2r" ? "hex-to-rgb" : "rgb-to-hex", cat: "css", icon: dir === "h2r" ? "#→R" : "R→#",
    name: dir === "h2r" ? "HEX to RGB Converter" : "RGB to HEX Converter", desc: dir === "h2r" ? "Convert HEX colors (one per line) to RGB, RGBA and HSL." : "Convert rgb() or 255,128,0 values (one per line) to HEX.",
    sample: dir === "h2r" ? "#e5322d\n#0af\n#7c3aedcc" : "rgb(229, 50, 45)\n0, 170, 255\nrgba(124, 58, 237, 0.8)",
    run: (t) => t.split("\n").filter((l) => l.trim()).map((line) => {
      if (dir === "h2r") {
        let x = line.trim().replace("#", "");
        if (x.length === 3 || x.length === 4) x = [...x].map((c) => c + c).join("");
        if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(x)) return `${line.trim()}  →  not a HEX color`;
        const [r, g, b] = hexToRgb(x.slice(0, 6)), a = x.length === 8 ? +(parseInt(x.slice(6), 16) / 255).toFixed(2) : null;
        const rr = r / 255, gg = g / 255, bb = b / 255, mx = Math.max(rr, gg, bb), mn = Math.min(rr, gg, bb), l = (mx + mn) / 2;
        let hh = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = (mx === rr ? (gg - bb) / d + (gg < bb ? 6 : 0) : mx === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4) * 60; }
        return `#${x.toLowerCase()}  →  ${a !== null ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`}   hsl(${Math.round(hh)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
      }
      const n = (line.match(/[\d.]+/g) || []).map(Number);
      if (n.length < 3 || n.slice(0, 3).some((v) => v > 255)) return `${line.trim()}  →  needs three numbers from 0 to 255`;
      const hex = "#" + n.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("") + (n.length > 3 && n[3] <= 1 ? Math.round(n[3] * 255).toString(16).padStart(2, "0") : "");
      return `${line.trim()}  →  ${hex}`;
    }).join("\n") });
  textTool(hexRgb("h2r"));
  textTool(hexRgb("r2h"));
})();
