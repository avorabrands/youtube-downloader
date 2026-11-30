/* AI writing tools (Claude, via the local server and your own API key). */
(() => {
  function keyPanel(root, onReady) {
    const box = h(`<div class="card keybox" hidden><b>Connect Claude</b>
      <p class="meta" style="margin:4px 0 10px">These tools use your own Anthropic API key (usage is billed to your Anthropic account).
      Get one at <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a>. It's saved only on this Mac.</p>
      <div class="row"><input type="password" class="k" placeholder="sk-ant-…" autocomplete="off"><button class="sv">Save key</button></div><div class="status kmsg"></div></div>`);
    root.prepend(box);
    const refresh = async () => {
      const s = await api("/api/ai/status");
      box.hidden = s.key && s.sdk;
      if (!s.sdk) $(".kmsg", box).innerHTML = `<span class="error">The AI tools need the Anthropic SDK. Start the site with <code>./start.sh</code>, which sets it up.</span>`;
      onReady(s.key && s.sdk, s);
    };
    $(".sv", box).onclick = async () => {
      try { await api("/api/ai/key", { key: $(".k", box).value }); $(".k", box).value = ""; await refresh(); }
      catch (err) { $(".kmsg", box).className = "status kmsg error"; $(".kmsg", box).textContent = err.message; }
    };
    refresh().catch(() => {});
  }

  /** aiTool({ id, name, desc, icon, server, fields:[{name,label,type,placeholder,rows,items,def}], button }) */
  function aiTool(o) {
    tool({ cat: "ai", ...o, needsMac: true, render(root) {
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
          const { text } = await api("/api/ai", { tool: o.server, fields: collect() });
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
