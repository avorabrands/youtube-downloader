/* AI writing tools (Claude). Desktop: through the local server. Public site: straight from the
   visitor's browser to Anthropic with their own key, which never leaves their browser except to Anthropic. */
(() => {
  const MODEL = "claude-opus-5-5";
  const SDK = "https://esm.sh/@anthropic-ai/sdk@1.8.0";
  const KEY_SLOT = "anthropic-api-key";
  const getKey = () => { try { return localStorage.getItem(KEY_SLOT) || ""; } catch (_) { return ""; } };
  const setKey = (k) => { try { k ? localStorage.setItem(KEY_SLOT, k) : localStorage.removeItem(KEY_SLOT); } catch (_) { /* private mode */ } };
  let prompts = null;
  const loadPrompts = async () => prompts || (prompts = await (await fetch("/static/ai-prompts.json")).json());

  function keyPanel(root, onReady) {
    const where = STATIC_SITE ? "It's kept only in this browser and sent only to Anthropic." : "It's saved only on this Mac.";
    const box = h(`<div class="card keybox" hidden><b>Connect Claude</b>
      <p class="meta" style="margin:4px 0 10px">These tools use your own Anthropic API key (usage is billed to your Anthropic account).
      Get one at <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a>. ${where}</p>
      <div class="row"><input type="password" class="k" placeholder="sk-ant-…" autocomplete="off"><button class="sv">Save key</button></div><div class="status kmsg"></div></div>`);
    root.prepend(box);
    const forget = h(`<p class="foot"><button class="ghost forget" hidden>Forget my API key</button></p>`);
    root.append(forget);
    const refresh = async () => {
      if (STATIC_SITE) {
        const has = !!getKey(); box.hidden = has; $(".forget", forget).hidden = !has; onReady(has); return;
      }
      const s = await api("/api/ai/status");
      box.hidden = s.key && s.sdk;
      if (!s.sdk) $(".kmsg", box).innerHTML = `<span class="error">The AI tools need the Anthropic SDK. Start the site with <code>./start.sh</code>, which sets it up.</span>`;
      onReady(s.key && s.sdk, s);
    };
    $(".sv", box).onclick = async () => {
      const k = $(".k", box).value.trim();
      try {
        if (STATIC_SITE) {
          if (!/^sk-ant-\S{20,}$/.test(k)) throw new Error("That doesn't look like an Anthropic API key (they start with sk-ant-).");
          setKey(k);
        } else await api("/api/ai/key", { key: k });
        $(".k", box).value = ""; await refresh();
      } catch (err) { $(".kmsg", box).className = "status kmsg error"; $(".kmsg", box).textContent = err.message; }
    };
    $(".forget", forget).onclick = () => { setKey(""); refresh(); };
    refresh().catch(() => {});
  }

  /** Public site: call Claude from the browser with the visitor's own key. */
  async function generateInBrowser(toolId, fields) {
    const spec = (await loadPrompts())[toolId];
    const parts = spec.fields.map((n) => [n, String(fields[n] || "").trim()]).filter(([, v]) => v).map(([n, v]) => `<${n}>\n${v.slice(0, 20000)}\n</${n}>`);
    if (!parts.length) throw new Error("Fill in at least the main box first.");
    const { default: Anthropic } = await import(SDK);
    const client = new Anthropic({ apiKey: getKey(), dangerouslyAllowBrowser: true });
    let res;
    try {
      res = await client.beta.messages.create({
        model: MODEL, max_tokens: 16000, system: spec.system, output_config: { effort: spec.effort },
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", // if a safety check declines, retry on a suitable model
        messages: [{ role: "user", content: "Here are the details, inside tags:\n\n" + parts.join("\n\n") }],
      });
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) throw new Error("Your API key wasn't accepted. Use “Forget my API key” below and add it again.");
      if (err instanceof Anthropic.PermissionDeniedError) throw new Error("Your API key doesn't have access to this model.");
      if (err instanceof Anthropic.RateLimitError) throw new Error("Too many requests right now. Wait a minute and try again.");
      if (err instanceof Anthropic.APIConnectionError) throw new Error("Couldn't reach Claude. Check your internet connection.");
      if (err instanceof Anthropic.APIError && err.status >= 500) throw new Error("Claude is having trouble right now. Try again in a moment.");
      throw new Error("Request failed: " + (err.message || err));
    }
    if (res.stop_reason === "refusal") throw new Error("Claude declined to write this. Try rewording your details.");
    let text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    if (!text) throw new Error("Claude didn't return any text. Try again.");
    if (res.stop_reason === "max_tokens") text += "\n\n[cut off: too long]";
    return text;
  }

  /** aiTool({ id, name, desc, icon, server, fields:[{name,label,type,placeholder,rows,items,def}], button }) */
  function aiTool(o) {
    tool({ cat: "ai", ...o, render(root) {
      const field = (f) => {
        const label = `<div class="label">${esc(f.label)}</div>`;
        if (f.type === "area") return label + `<textarea class="prose" name="${f.name}" placeholder="${esc(f.placeholder || "")}" style="min-height:${(f.rows || 4) * 24}px"></textarea>`;
        if (f.type === "select") return label + `<select name="${f.name}" style="width:100%">${f.items.map((x) => `<option ${x === f.def ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
        if (f.type === "checks") return label + `<div class="options">${f.items.map((x) => `<label class="check" style="margin:0 12px 0 0"><input type="checkbox" name="${f.name}" value="${esc(x)}" ${(f.def || []).includes(x) ? "checked" : ""}> ${esc(x)}</label>`).join("")}</div>`;
        if (f.type === "check") return `<label class="check"><input type="checkbox" name="${f.name}" ${f.def ? "checked" : ""}> ${esc(f.label)}</label>`;
        return label + `<input type="text" name="${f.name}" placeholder="${esc(f.placeholder || "")}" style="width:100%">`;
      };
      root.innerHTML = `<div class="card form">${o.fields.map(field).join("")}<button class="go gen">${esc(o.button || "Write it")}</button><div class="status msg"></div></div>
        <div class="card outbox" hidden><div class="label">Result</div><pre class="out res" style="font-family:inherit;font-size:15px;line-height:1.6"></pre>
          <div class="actions"><button class="soft small cp">Copy</button><button class="soft small again">Write another version</button></div></div>
        <p class="foot">Written by Claude. Check facts and edit before you post or send it.</p>`;
      let ready = false;
      keyPanel(root, (ok) => { ready = ok; $(".gen", root).disabled = !ok; });
      const collect = () => {
        const v = {};
        o.fields.forEach((f) => {
          if (f.type === "checks") v[f.name] = $$(`input[name="${f.name}"]:checked`, root).map((c) => c.value).join(", ");
          else if (f.type === "check") v[f.name] = $(`[name="${f.name}"]`, root).checked ? "yes" : "no";
          else v[f.name] = $(`[name="${f.name}"]`, root).value;
        });
        return v;
      };
      const run = async () => {
        if (!ready) return;
        const btn = $(".gen", root), msg = $(".msg", root);
        btn.disabled = true; msg.className = "status msg"; msg.textContent = "Claude is writing… (usually 5–20 seconds)";
        try {
          const text = STATIC_SITE ? await generateInBrowser(o.server, collect()) : (await api("/api/ai", { tool: o.server, fields: collect() })).text;
          $(".res", root).textContent = text; $(".outbox", root).hidden = false; msg.textContent = "";
        } catch (err) { msg.className = "status msg error"; msg.textContent = err.message; }
        btn.disabled = false;
      };
      $(".gen", root).onclick = run; $(".again", root).onclick = run;
      $(".cp", root).onclick = (e) => copyText($(".res", root).textContent, e.target);
    } });
  }

  aiTool({ id: "ai-youtube-title-generator", server: "youtube-title", icon: "AI", name: "AI YouTube Title Generator",
    desc: "Get 10 click-worthy (but honest) title ideas for your video.", button: "Write titles",
    fields: [{ name: "topic", label: "What's the video about?", type: "area", rows: 3, placeholder: "I tested 5 budget mechanical keyboards for a month…" },
      { name: "keyword", label: "Main keyword (optional)", placeholder: "budget mechanical keyboard" },
      { name: "audience", label: "Who is it for? (optional)", placeholder: "students, beginners…" },
      { name: "style", label: "Style", type: "select", items: ["Balanced", "Curiosity", "How-to / educational", "Listicle", "Bold & punchy", "With emojis"], def: "Balanced" }] });
  aiTool({ id: "ai-youtube-description-generator", server: "youtube-description", icon: "AI", name: "YouTube Description Generator",
    desc: "Write an SEO-friendly description with a strong opening, chapters, links and hashtags.", button: "Write description",
    fields: [{ name: "title", label: "Video title", placeholder: "I Tried 5 Budget Mechanical Keyboards" },
      { name: "summary", label: "What happens in the video?", type: "area", rows: 4, placeholder: "Key points, what viewers learn…" },
      { name: "keyword", label: "Main keyword (optional)" },
      { name: "links", label: "Links to include (optional, one per line)", type: "area", rows: 3, placeholder: "Keyboard list: https://…\nInstagram: https://…" },
      { name: "chapters", label: "Add a chapters section", type: "check", def: true }] });
  aiTool({ id: "blog-to-social", server: "blog-to-social", icon: "AI", name: "Blog to Social Content Generator",
    desc: "Turn a blog post into ready-to-post content for X, LinkedIn, Instagram and Facebook.", button: "Write posts",
    fields: [{ name: "blog", label: "Paste your blog post", type: "area", rows: 10 },
      { name: "platforms", label: "Platforms", type: "checks", items: ["X/Twitter", "LinkedIn", "Instagram", "Facebook"], def: ["X/Twitter", "LinkedIn", "Instagram"] },
      { name: "tone", label: "Tone", type: "select", items: ["Friendly", "Professional", "Witty", "Inspirational", "Straight to the point"], def: "Friendly" }] });
  aiTool({ id: "ai-cover-letter-generator", server: "cover-letter", icon: "AI", name: "AI Cover Letter Generator",
    desc: "A tailored cover letter from the job description and your real experience.", button: "Write cover letter",
    fields: [{ name: "name", label: "Your name" }, { name: "job_title", label: "Job title", placeholder: "Frontend Developer" },
      { name: "company", label: "Company" }, { name: "manager", label: "Hiring manager's name (optional)" },
      { name: "job_description", label: "Job description", type: "area", rows: 6, placeholder: "Paste the job posting…" },
      { name: "background", label: "Your experience and skills", type: "area", rows: 6, placeholder: "Paste your resume or list your experience, skills and wins…" },
      { name: "tone", label: "Tone", type: "select", items: ["Professional", "Warm", "Confident", "Enthusiastic"], def: "Professional" },
      { name: "length", label: "Length", type: "select", items: ["Short (~150 words)", "Standard (~250 words)", "Detailed (~400 words)"], def: "Standard (~250 words)" }] });
})();
