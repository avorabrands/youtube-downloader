/* Social media tools: downloaders for YouTube, Instagram, Facebook, X, Vimeo + creator utilities. */
(() => {
  const YT = "https://www.youtube.com/watch?v=…";
  const LEGAL = "Only download videos you made or have the right to keep.";

  /* ---------- YouTube downloaders ---------- */
  downloaderTool({ id: "youtube-video-downloader", cat: "youtube", icon: "▶", mode: "video", name: "YouTube Video Downloader",
    desc: "Save any YouTube video in any quality from 144p to 4K/8K, with file sizes shown.", placeholder: YT, note: LEGAL, keywords: "yt" });
  downloaderTool({ id: "youtube-to-mp4", cat: "youtube", icon: "MP4", mode: "video", name: "YouTube to MP4",
    desc: "Convert a YouTube link to an MP4 file you can play anywhere.", placeholder: YT, note: LEGAL });
  downloaderTool({ id: "youtube-to-mp3", cat: "youtube", icon: "MP3", mode: "audio", name: "YouTube to MP3",
    desc: "Get the audio of any YouTube video as a high-quality MP3.", placeholder: YT, note: LEGAL });
  downloaderTool({ id: "youtube-shorts-downloader", cat: "youtube", icon: "S", mode: "video", name: "YouTube Shorts Downloader",
    desc: "Save YouTube Shorts as vertical MP4 videos.", placeholder: "https://www.youtube.com/shorts/…", note: LEGAL });
  downloaderTool({ id: "youtube-music-downloader", cat: "youtube", icon: "♪", mode: "audio", name: "YouTube Music Downloader",
    desc: "Save tracks from YouTube or YouTube Music as MP3.", placeholder: "https://music.youtube.com/watch?v=…", note: LEGAL });
  downloaderTool({ id: "youtube-song-downloader", cat: "youtube", icon: "♫", mode: "audio", name: "YouTube Song Downloader",
    desc: "Turn a song's YouTube video into an MP3 for offline listening.", placeholder: YT, note: LEGAL });
  downloaderTool({ id: "youtube-movie-downloader", cat: "youtube", icon: "🎬", mode: "video", name: "YouTube Movie Downloader",
    desc: "Save full-length free movies and long videos from YouTube.", placeholder: YT,
    note: "Works for free movies and long videos. Rented or bought YouTube movies are copy-protected and can't be downloaded. " + LEGAL });
  downloaderTool({ id: "all-video-downloader", cat: "more-social", icon: "ALL", mode: "video", name: "All Video Downloader",
    desc: "Paste a link from YouTube, Instagram, Facebook, X, TikTok, Vimeo, Reddit and 1,000+ other sites.",
    placeholder: "Paste any video link…", note: LEGAL, keywords: "tiktok reddit dailymotion twitch" });
  downloaderTool({ id: "vimeo-video-downloader", cat: "more-social", icon: "V", mode: "video", name: "Vimeo Video Downloader",
    desc: "Save Vimeo videos in the quality you pick.", placeholder: "https://vimeo.com/…", note: LEGAL });

  /* ---------- Instagram ---------- */
  const IGNOTE = "Works with public posts. Instagram hides some posts from people who aren't signed in, and those can't be downloaded here. " + LEGAL;
  downloaderTool({ id: "instagram-video-downloader", cat: "instagram", icon: "IG", mode: "video", name: "Instagram Video Downloader",
    desc: "Save Instagram videos as MP4.", placeholder: "https://www.instagram.com/p/…", note: IGNOTE });
  downloaderTool({ id: "instagram-reel-downloader", cat: "instagram", icon: "R", mode: "video", name: "Instagram Reel Downloader",
    desc: "Save Instagram Reels in full quality.", placeholder: "https://www.instagram.com/reel/…", note: IGNOTE });
  downloaderTool({ id: "instagram-to-mp4", cat: "instagram", icon: "MP4", mode: "video", name: "Instagram to MP4",
    desc: "Turn an Instagram video or reel link into an MP4 file.", placeholder: "https://www.instagram.com/reel/…", note: IGNOTE });
  downloaderTool({ id: "instagram-post-downloader", cat: "instagram", icon: "P", mode: "images", name: "Instagram Post Downloader",
    desc: "Save every photo and video in a post, including carousels.", placeholder: "https://www.instagram.com/p/…", note: IGNOTE });
  downloaderTool({ id: "instagram-image-downloader", cat: "instagram", icon: "IMG", mode: "images", name: "Instagram Image Downloader",
    desc: "Save Instagram photos in full resolution.", placeholder: "https://www.instagram.com/p/…", note: IGNOTE });

  /* ---------- Facebook / X ---------- */
  const FBNOTE = "Works with public videos. Videos shared only with friends or groups can't be downloaded. " + LEGAL;
  downloaderTool({ id: "facebook-video-downloader", cat: "facebook", icon: "FB", mode: "video", name: "Facebook Video Downloader",
    desc: "Save Facebook videos in HD.", placeholder: "https://www.facebook.com/…/videos/…", note: FBNOTE });
  downloaderTool({ id: "facebook-reel-downloader", cat: "facebook", icon: "R", mode: "video", name: "Facebook Reel Downloader",
    desc: "Save Facebook Reels as MP4.", placeholder: "https://www.facebook.com/reel/…", note: FBNOTE });
  downloaderTool({ id: "twitter-video-downloader", cat: "twitter", icon: "X", mode: "video", name: "Twitter (X) Video Downloader",
    desc: "Save videos from X posts in the best quality.", placeholder: "https://x.com/user/status/…", note: LEGAL });
  downloaderTool({ id: "twitter-to-mp4", cat: "twitter", icon: "MP4", mode: "video", name: "Twitter (X) to MP4",
    desc: "Turn a video post link into an MP4 file.", placeholder: "https://x.com/user/status/…", note: LEGAL });

  /* ---------- Tweets finder: builds an X advanced search ---------- */
  tool({ id: "tweets-finder", cat: "twitter", icon: "🔎", name: "Tweets Finder",
    desc: "Find posts by words, account, date range and popularity using X's advanced search.",
    render(root) {
      const f = (n, l, ph, type = "text") => `<div><div class="label">${l}</div><input type="${type}" name="${n}" placeholder="${ph}" style="width:100%"></div>`;
      root.innerHTML = `<div class="card"><div class="two">
        ${f("all", "All of these words", "climate solar")}${f("phrase", "This exact phrase", "happy hour")}
        ${f("any", "Any of these words", "cats dogs")}${f("none", "None of these words", "spam")}
        ${f("from", "From account", "@nasa")}${f("to", "Replying to account", "@someone")}
        ${f("mention", "Mentioning account", "@brand")}${f("tags", "Hashtags", "#ai #design")}
        ${f("since", "From date", "", "date")}${f("until", "To date", "", "date")}
        ${f("faves", "At least this many likes", "100", "number")}${f("rts", "At least this many reposts", "10", "number")}
        </div>
        <div class="label">Language</div><select name="lang"><option value="">Any</option><option value="en">English</option><option value="es">Spanish</option><option value="hi">Hindi</option><option value="fr">French</option><option value="de">German</option><option value="ja">Japanese</option><option value="pt">Portuguese</option></select>
        <label class="check"><input type="checkbox" name="media"> Only posts with videos or images</label>
        <label class="check"><input type="checkbox" name="noreplies"> Hide replies</label>
        <div class="label">Search query</div><pre class="out q"></pre>
        <div class="actions"><a class="btn open" target="_blank" rel="noopener">Search on X</a><button class="soft cp">Copy query</button></div></div>`;
      const v = (n) => ($(`[name=${n}]`, root).value || "").trim();
      const build = () => {
        const q = [];
        if (v("all")) q.push(v("all"));
        if (v("phrase")) q.push(`"${v("phrase")}"`);
        if (v("any")) q.push("(" + v("any").split(/\s+/).join(" OR ") + ")");
        if (v("none")) q.push(...v("none").split(/\s+/).map((w) => "-" + w));
        if (v("tags")) q.push(...v("tags").split(/\s+/).map((t) => (t.startsWith("#") ? t : "#" + t)));
        if (v("from")) q.push("from:" + v("from").replace("@", ""));
        if (v("to")) q.push("to:" + v("to").replace("@", ""));
        if (v("mention")) q.push("@" + v("mention").replace("@", ""));
        if (v("faves")) q.push("min_faves:" + v("faves"));
        if (v("rts")) q.push("min_retweets:" + v("rts"));
        if (v("since")) q.push("since:" + v("since"));
        if (v("until")) q.push("until:" + v("until"));
        if (v("lang")) q.push("lang:" + v("lang"));
        if ($("[name=media]", root).checked) q.push("filter:media");
        if ($("[name=noreplies]", root).checked) q.push("-filter:replies");
        const query = q.join(" ");
        $(".q", root).textContent = query || "(fill in at least one box)";
        $(".open", root).href = "https://x.com/search?f=live&q=" + encodeURIComponent(query);
        return query;
      };
      $$("input, select", root).forEach((el) => el.addEventListener("input", build));
      $(".cp", root).onclick = (e) => copyText(build(), e.target);
      build();
    } });

  /* ---------- YouTube utilities ---------- */
  const ytId = (url) => {
    const m = String(url).match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || String(url).match(/^([\w-]{11})$/);
    return m ? m[1] : null;
  };

  tool({ id: "youtube-thumbnail-downloader", cat: "youtube", icon: "🖼", name: "YouTube Thumbnail Downloader",
    desc: "Get a video's thumbnail in every size, up to full HD.",
    render(root) {
      root.innerHTML = `<form class="row"><input type="text" placeholder="${YT}" required><button>Get thumbnails</button></form>
        <div class="status msg"></div><div class="thumbs" style="margin-top:16px"></div>`;
      $("form", root).onsubmit = (e) => {
        e.preventDefault();
        const id = ytId($("input", root).value);
        $(".msg", root).className = "status msg"; $(".msg", root).textContent = "";
        if (!id) { $(".msg", root).className = "status msg error"; $(".msg", root).textContent = "That doesn't look like a YouTube link."; return; }
        const sizes = [["maxresdefault", "Full HD 1280×720"], ["sddefault", "SD 640×480"], ["hqdefault", "HQ 480×360"], ["mqdefault", "Medium 320×180"], ["default", "Small 120×90"]];
        $(".thumbs", root).innerHTML = sizes.map(([k, l]) => {
          const src = `https://i.ytimg.com/vi/${id}/${k}.jpg`;
          return `<figure><img src="${src}" alt="" referrerpolicy="no-referrer"><figcaption>${l}
            <a class="btn small" ${STATIC_SITE ? `href="${src}" target="_blank" rel="noopener"` : `href="/api/thumb?url=${encodeURIComponent(src)}&name=${id}-${k}"`}>${STATIC_SITE ? "Open" : "Save"}</a></figcaption></figure>`;
        }).join("");
        $$(".thumbs img", root).forEach((img) => img.onload = () => {
          if (img.naturalWidth === 120 && !img.src.endsWith("/default.jpg")) img.closest("figure").remove(); // size doesn't exist
        });
      };
    } });

  tool({ id: "youtube-title-description-extractor", cat: "youtube", needsMac: true, icon: "T", name: "YouTube Title & Description Extractor",
    desc: "Copy a video's title, description and tags in one click.",
    render(root) {
      root.innerHTML = `<form class="row"><input type="url" placeholder="${YT}" required><button>Extract</button></form><div class="status msg"></div><div class="res"></div>`;
      $("form", root).onsubmit = async (e) => {
        e.preventDefault(); const msg = $(".msg", root); msg.className = "status msg"; msg.textContent = "Reading video…"; $(".res", root).innerHTML = "";
        try {
          const i = await api((await backendFor($("input", root).value)) + "/api/info", { url: $("input", root).value.trim(), sizes: false });
          msg.textContent = "";
          const block = (label, text) => `<div class="label">${label}</div><pre class="out">${esc(text || "(none)")}</pre>
            <div class="actions"><button class="soft small" data-copy="${esc(text)}">Copy ${label.toLowerCase()}</button></div>`;
          $(".res", root).innerHTML = `<div class="card">${block("Title", i.title)}${block("Description", i.description)}${block("Tags", (i.tags || []).join(", "))}</div>`;
          $$("[data-copy]", root).forEach((b) => b.onclick = () => copyText(b.dataset.copy, b));
        } catch (err) { msg.className = "status msg error"; msg.textContent = err.message; }
      };
    } });

  tool({ id: "youtube-channel-stats", cat: "youtube", needsMac: true, icon: "📊", name: "YouTube Channel Stats",
    desc: "See a channel's subscribers and how its latest 50 videos are doing.",
    render(root) {
      root.innerHTML = `<form class="row"><input type="url" placeholder="https://www.youtube.com/@channel" required><button>Get stats</button></form>
        <div class="status msg"></div><div class="res"></div>`;
      $("form", root).onsubmit = async (e) => {
        e.preventDefault(); const msg = $(".msg", root); msg.className = "status msg"; msg.textContent = "Reading channel… (this can take 20 seconds)"; $(".res", root).innerHTML = "";
        try {
          const c = await api((await backendFor($("input", root).value)) + "/api/channel", { url: $("input", root).value.trim() });
          msg.textContent = "";
          const views = c.videos.map((v) => v.views || 0);
          const total = views.reduce((a, b) => a + b, 0);
          const avg = views.length ? total / views.length : 0;
          const sorted = [...views].sort((a, b) => a - b);
          const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
          const top = [...c.videos].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 10);
          $(".res", root).innerHTML = `<div class="card"><div class="video">${c.avatar ? `<img src="${esc(c.avatar)}" style="width:72px;aspect-ratio:1;border-radius:50%" referrerpolicy="no-referrer">` : ""}
              <div><h3>${esc(c.name)}</h3><div class="meta">${esc(c.handle || "")}</div></div></div>
            <div class="stats" style="margin-top:14px">
              <div class="stat"><b>${fmtNum(c.followers)}</b><small>Subscribers</small></div>
              <div class="stat"><b>${fmtNum(avg)}</b><small>Average views (last ${views.length})</small></div>
              <div class="stat"><b>${fmtNum(median)}</b><small>Typical (median) views</small></div>
              <div class="stat"><b>${fmtNum(total)}</b><small>Views on last ${views.length} videos</small></div>
              <div class="stat"><b>${c.followers ? ((avg / c.followers) * 100).toFixed(1) + "%" : "—"}</b><small>Views per subscriber</small></div>
            </div>
            <div class="label">Most viewed recent videos</div>
            <div class="list">${top.map((v) => `<div class="item"><span><a href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener">${esc(v.title)}</a></span><b>${fmtNum(v.views)}</b></div>`).join("")}</div></div>`;
        } catch (err) { msg.className = "status msg error"; msg.textContent = err.message; }
      };
    } });

  tool({ id: "youtube-embed-generator", cat: "youtube", icon: "</>", name: "YouTube Embed Generator",
    desc: "Make embed code with autoplay, start time, looping and a privacy-friendly player.",
    render(root) {
      root.innerHTML = `<div class="card"><div class="label">Video link</div><input type="text" class="u" placeholder="${YT}" style="width:100%">
        <div class="two"><div><div class="label">Start at (seconds)</div><input type="number" class="start" min="0" value="0" style="width:100%"></div>
          <div><div class="label">Size</div><select class="size" style="width:100%"><option value="resp">Responsive (fills width)</option><option value="560x315">560 × 315</option><option value="640x360">640 × 360</option><option value="853x480">853 × 480</option><option value="1280x720">1280 × 720</option></select></div></div>
        ${["autoplay|Autoplay (starts muted)", "loop|Loop", "nocontrols|Hide controls", "privacy|Privacy-enhanced (no cookies until play)", "cc|Show captions"].map((x) => {
          const [k, l] = x.split("|"); return `<label class="check"><input type="checkbox" class="${k}" ${k === "privacy" ? "checked" : ""}> ${l}</label>`; }).join("")}
        <div class="label">Embed code</div><pre class="out code"></pre><div class="actions"><button class="soft small cp">Copy code</button></div>
        <div class="label">Preview</div><div class="pv"></div></div>`;
      const build = () => {
        const id = ytId($(".u", root).value);
        if (!id) { $(".code", root).textContent = "Paste a YouTube link above."; $(".pv", root).innerHTML = ""; return ""; }
        const p = new URLSearchParams();
        const on = (c) => $("." + c, root).checked;
        if (on("autoplay")) { p.set("autoplay", "1"); p.set("mute", "1"); }
        if (on("loop")) { p.set("loop", "1"); p.set("playlist", id); }
        if (on("nocontrols")) p.set("controls", "0");
        if (on("cc")) p.set("cc_load_policy", "1");
        const start = parseInt($(".start", root).value, 10); if (start > 0) p.set("start", start);
        const host = on("privacy") ? "www.youtube-nocookie.com" : "www.youtube.com";
        const src = `https://${host}/embed/${id}${p.toString() ? "?" + p : ""}`;
        const attrs = `src="${src}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen`;
        const size = $(".size", root).value;
        const code = size === "resp"
          ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;">\n  <iframe style="position:absolute;top:0;left:0;width:100%;height:100%;" ${attrs}></iframe>\n</div>`
          : `<iframe width="${size.split("x")[0]}" height="${size.split("x")[1]}" ${attrs}></iframe>`;
        $(".code", root).textContent = code;
        $(".pv", root).innerHTML = `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px"><iframe style="position:absolute;inset:0;width:100%;height:100%;border:0" ${attrs}></iframe></div>`;
        return code;
      };
      $$("input, select", root).forEach((el) => el.addEventListener("change", build));
      $(".u", root).addEventListener("input", build);
      $(".cp", root).onclick = (e) => copyText(build(), e.target);
      build();
    } });

  tool({ id: "youtube-thumbnail-preview", cat: "youtube", icon: "👁", name: "YouTube Thumbnail Preview",
    desc: "See how your thumbnail and title look on the home feed, search and sidebar before you publish.",
    render(root) {
      root.innerHTML = `<div class="card"><div class="drops"></div>
        <div class="two"><div><div class="label">Title</div><input type="text" class="t" value="My video title goes here — make it count" style="width:100%"></div>
        <div><div class="label">Channel name</div><input type="text" class="c" value="My Channel" style="width:100%"></div></div>
        <div class="two"><div><div class="label">Views</div><input type="text" class="v" value="12K views" style="width:100%"></div>
        <div><div class="label">Length</div><input type="text" class="d" value="10:24" style="width:100%"></div></div>
        <label class="check"><input type="checkbox" class="dark"> Dark mode</label></div><div class="pv" style="margin-top:16px"></div>`;
      let src = "";
      $(".drops", root).append(dropZone({ label: "Thumbnail image (1280×720 is best)", accept: "image/*" }, (f) => { src = URL.createObjectURL(f); draw(); }));
      const draw = () => {
        const dark = $(".dark", root).checked;
        const bg = dark ? "#0f0f0f" : "#fff", fg = dark ? "#f1f1f1" : "#0f0f0f", mut = dark ? "#aaa" : "#606060";
        const t = esc($(".t", root).value), c = esc($(".c", root).value), v = esc($(".v", root).value), d = esc($(".d", root).value);
        const thumb = (w) => `<div style="position:relative;width:${w};aspect-ratio:16/9;border-radius:${w === "100%" ? 12 : 8}px;overflow:hidden;background:#888 ${src ? `url(${src}) center/cover` : ""};flex-shrink:0">
          <span style="position:absolute;right:6px;bottom:6px;background:rgba(0,0,0,.8);color:#fff;font:600 12px sans-serif;padding:1px 4px;border-radius:4px">${d}</span></div>`;
        const avatar = `<div style="width:36px;height:36px;border-radius:50%;background:#c4302b;color:#fff;display:grid;place-items:center;font:700 15px sans-serif;flex-shrink:0">${c.charAt(0) || "?"}</div>`;
        const clamp = (n) => `display:-webkit-box;-webkit-line-clamp:${n};-webkit-box-orient:vertical;overflow:hidden`;
        $(".pv", root).innerHTML = `<div style="background:${bg};color:${fg};border-radius:16px;padding:16px;font-family:Roboto,Arial,sans-serif;border:1px solid var(--line)">
          <div class="label" style="color:${mut}">Home feed</div>
          <div style="max-width:360px">${thumb("100%")}<div style="display:flex;gap:12px;margin-top:12px">${avatar}
            <div><div style="font-weight:600;font-size:16px;line-height:22px;${clamp(2)}">${t}</div><div style="color:${mut};font-size:14px;margin-top:4px">${c}<br>${v} • 2 days ago</div></div></div></div>
          <div class="label" style="color:${mut};margin-top:24px">Search results</div>
          <div style="display:flex;gap:16px;flex-wrap:wrap">${thumb("min(360px,100%)")}<div style="flex:1;min-width:200px"><div style="font-size:18px;line-height:26px;${clamp(2)}">${t}</div>
            <div style="color:${mut};font-size:12px;margin:4px 0 10px">${v} • 2 days ago</div><div style="display:flex;align-items:center;gap:8px;color:${mut};font-size:12px">${avatar.replace(/36px/g, "24px")}${c}</div></div></div>
          <div class="label" style="color:${mut};margin-top:24px">Up next (sidebar)</div>
          <div style="display:flex;gap:8px;max-width:420px">${thumb("168px")}<div><div style="font-weight:600;font-size:14px;line-height:20px;${clamp(2)}">${t}</div>
            <div style="color:${mut};font-size:12px;margin-top:4px">${c}<br>${v} • 2 days ago</div></div></div></div>`;
      };
      $$("input", root).forEach((el) => el.addEventListener("input", draw));
      draw();
    } });

  tool({ id: "youtube-seo-score-checker", cat: "youtube", needsMac: true, icon: "SEO", name: "YouTube SEO Score Checker",
    desc: "Score a video's title, description, tags and hashtags, with tips to improve them.",
    render(root) {
      root.innerHTML = `<form class="row"><input type="url" placeholder="${YT}" required><button>Check</button></form>
        <div class="label">Main keyword (optional)</div><input type="text" class="kw" placeholder="e.g. home workout" style="width:100%">
        <div class="status msg"></div><div class="res"></div>`;
      $("form", root).onsubmit = async (e) => {
        e.preventDefault(); const msg = $(".msg", root); msg.className = "status msg"; msg.textContent = "Reading video…"; $(".res", root).innerHTML = "";
        try {
          const i = await api((await backendFor($("input", root).value)) + "/api/info", { url: $("input", root).value.trim(), sizes: false });
          msg.textContent = "";
          const title = i.title || "", desc = i.description || "", tags = i.tags || [];
          const kw = ($(".kw", root).value.trim() || "").toLowerCase();
          const hashtags = (desc.match(/#[\p{L}\d_]+/gu) || []);
          const chapters = (desc.match(/^\s*\(?\d{1,2}:\d{2}/gm) || []).length;
          const links = (desc.match(/https?:\/\//g) || []).length;
          const words = desc.split(/\s+/).filter(Boolean).length;
          const checks = [
            [title.length >= 30 && title.length <= 70, 15, `Title length is ${title.length} characters`, "Aim for 30–70 characters so it isn't cut off in search."],
            [!kw || title.toLowerCase().includes(kw), 15, kw ? "Keyword is in the title" : "No keyword given (title check skipped)", "Put your main keyword in the title, ideally near the start."],
            [words >= 150, 15, `Description has ${words} words`, "Write at least 150 words; the first 2 lines matter most."],
            [!kw || desc.slice(0, 200).toLowerCase().includes(kw), 10, kw ? "Keyword is in the first 200 characters of the description" : "Keyword check in description skipped", "Mention the keyword early in the description."],
            [tags.length >= 5, 10, `${tags.length} tags`, "Add 5–15 relevant tags, including spelling variations."],
            [!kw || tags.some((t) => t.toLowerCase().includes(kw)), 5, kw ? "Keyword is in the tags" : "Keyword check in tags skipped", "Add your keyword as a tag."],
            [hashtags.length >= 1 && hashtags.length <= 15, 10, `${hashtags.length} hashtags`, "Use 1–3 hashtags (more than 15 makes YouTube ignore them all)."],
            [chapters >= 3, 10, `${chapters} chapter timestamps`, "Add chapters (0:00 Intro, …) so viewers can jump around and get key moments in search."],
            [links >= 1, 5, `${links} links in the description`, "Link to related videos, playlists or your site."],
            [!!i.thumbnail, 5, "Has a thumbnail", "Upload a custom thumbnail."],
          ];
          const score = checks.reduce((n, [ok, pts]) => n + (ok ? pts : 0), 0);
          const color = score >= 80 ? "#16a34a" : score >= 55 ? "#d97706" : "var(--accent)";
          $(".res", root).innerHTML = `<div class="card"><div class="video">${i.thumbnail ? `<img src="${esc(i.thumbnail)}" referrerpolicy="no-referrer">` : ""}<div><h3>${esc(title)}</h3>
            <div class="meta">${fmtNum(i.views)} views · ${fmtNum(i.likes)} likes</div></div></div>
            <div style="display:flex;align-items:baseline;gap:10px;margin-top:16px"><b style="font-size:44px;color:${color};letter-spacing:-.03em">${score}</b><span class="meta">/ 100 SEO score</span></div>
            <div class="list" style="margin-top:12px">${checks.map(([ok, pts, label, tip]) => `<div class="item"><b style="color:${ok ? "#16a34a" : "var(--accent)"}">${ok ? "✓" : "✕"}</b>
              <span>${esc(label)}${ok ? "" : `<br><small class="meta">${esc(tip)}</small>`}</span><small class="meta">${pts} pts</small></div>`).join("")}</div></div>`;
        } catch (err) { msg.className = "status msg error"; msg.textContent = err.message; }
      };
    } });

  tool({ id: "youtube-earnings-calculator", cat: "youtube", icon: "$", name: "YouTube Earnings Calculator",
    desc: "Estimate ad earnings from your daily views and your niche's typical RPM.",
    render(root) {
      root.innerHTML = `<div class="card">
        <div class="label">Daily views</div><div class="field"><input type="range" class="views" min="100" max="1000000" step="100" value="10000"><b class="vl"></b></div>
        <div class="label">Niche</div><select class="niche" style="width:100%">
          <option value="1.5,4">Entertainment / vlogs</option><option value="0.5,2">Gaming</option><option value="1,3">Music</option>
          <option value="3,8">Education / how-to</option><option value="5,12">Tech &amp; reviews</option><option value="8,20">Finance, business, crypto</option>
          <option value="2,6">Health &amp; fitness</option><option value="1.5,5">Food, travel, lifestyle</option></select>
        <div class="stats res" style="margin-top:16px"></div>
        <div class="hint">RPM is what you keep per 1,000 views after YouTube's share (it already allows for views without ads). Real earnings vary a lot by country, season and audience. Shorts earn much less.</div></div>`;
      const money = (n) => "$" + Intl.NumberFormat("en", { maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);
      const calc = () => {
        const views = +$(".views", root).value;
        const [lo, hi] = $(".niche", root).value.split(",").map(Number);
        $(".vl", root).textContent = fmtNum(views);
        const day = (r) => (views / 1000) * r;
        const span = (k) => `${money(day(lo) * k)} – ${money(day(hi) * k)}`;
        $(".res", root).innerHTML = [["Per day", 1], ["Per month", 30], ["Per year", 365]].map(([l, k]) => `<div class="stat"><b style="font-size:17px">${span(k)}</b><small>${l}</small></div>`).join("")
          + `<div class="stat"><b style="font-size:17px">$${lo}–$${hi}</b><small>RPM for this niche</small></div>`;
      };
      $$("input, select", root).forEach((el) => el.addEventListener("input", calc));
      calc();
    } });

  /* ---------- Free-licensed music (Wikimedia Commons) ---------- */
  tool({ id: "copyright-free-music", cat: "youtube", icon: "🎵", name: "Download Copyright Free Music",
    desc: "Search thousands of freely licensed songs and sounds (Creative Commons and public domain) from Wikimedia Commons.",
    render(root) {
      root.innerHTML = `<form class="row"><input type="text" placeholder="Try: piano, upbeat, ambient, guitar, orchestra" required><button>Search</button></form>
        <div class="status msg"></div><div class="list res" style="margin-top:12px"></div>
        <div class="notice">Every track shows its license. Most need you to credit the artist (CC BY) or share alike (CC BY-SA); public domain (CC0/PD) needs nothing. Check the license before using a track.</div>`;
      $("form", root).onsubmit = async (e) => {
        e.preventDefault(); const msg = $(".msg", root); msg.className = "status msg"; msg.textContent = "Searching…"; $(".res", root).innerHTML = "";
        try {
          const q = $("input", root).value.trim();
          const p = new URLSearchParams({ action: "query", format: "json", origin: "*", generator: "search", gsrnamespace: "6",
            gsrsearch: `filetype:audio ${q}`, gsrlimit: "30", prop: "imageinfo", iiprop: "url|size|extmetadata|mime" });
          const data = await (await fetch("https://commons.wikimedia.org/w/api.php?" + p)).json();
          const pages = Object.values((data.query || {}).pages || {}).sort((a, b) => a.index - b.index);
          msg.textContent = pages.length ? `${pages.length} results` : "No results. Try a simpler word.";
          $(".res", root).innerHTML = pages.map((pg) => {
            const ii = pg.imageinfo[0], m = ii.extmetadata || {};
            const name = pg.title.replace(/^File:/, "").replace(/\.[^.]+$/, "").replace(/_/g, " ");
            const artist = (m.Artist ? m.Artist.value.replace(/<[^>]+>/g, "") : "Unknown artist").trim();
            const lic = m.LicenseShortName ? m.LicenseShortName.value : "See page";
            return `<div class="item" style="flex-wrap:wrap"><span><b>${esc(name)}</b><br><small class="meta">${esc(artist)} · ${esc(lic)} · ${human(ii.size, false)}</small></span>
              <audio controls preload="none" src="${esc(ii.url)}" style="height:34px"></audio>
              <a class="btn small" href="${esc(ii.url)}" download target="_blank" rel="noopener">Download</a>
              <a class="btn small soft" href="${esc(ii.descriptionurl)}" target="_blank" rel="noopener">License</a></div>`;
          }).join("");
        } catch (err) { msg.className = "status msg error"; msg.textContent = "Couldn't reach Wikimedia Commons. Check your internet connection."; }
      };
    } });

  /* ---------- name generators (offline) ---------- */
  function nameGenerator({ id, cat, name, desc, icon, max, sep, rules }) {
    tool({ id, cat, name, desc, icon, render(root) {
      root.innerHTML = `<div class="card"><div class="two"><div><div class="label">Your name or topic words</div><input type="text" class="w" placeholder="e.g. priya travel food" style="width:100%"></div>
        <div><div class="label">Style</div><select class="s" style="width:100%"><option value="all">Mix of everything</option><option value="pro">Professional</option><option value="fun">Fun &amp; creative</option><option value="short">Short</option></select></div></div>
        <button class="go gen">Generate names</button><div class="list res" style="margin-top:14px"></div><div class="hint">${rules}</div></div>`;
      const PRE = { pro: ["the", "real", "official", "hey", "its"], fun: ["just", "simply", "daily", "lil", "mr", "ms", "team", "planet", "super"], short: [] };
      const SUF = { pro: ["hq", "studio", "media", "co", "official", "works", "lab", "tv", "hub", "academy"], fun: ["vibes", "diaries", "world", "life", "nation", "squad", "tales", "land", "verse", "ish", "ly"], short: ["x", "io", "go", "hq"] };
      const gen = () => {
        const words = $(".w", root).value.toLowerCase().replace(/[^\p{L}\d\s]/gu, "").split(/\s+/).filter(Boolean);
        if (!words.length) { $(".res", root).innerHTML = `<p class="meta">Type a word or two first.</p>`; return; }
        const style = $(".s", root).value;
        const pick = (a) => a[Math.floor(Math.random() * a.length)];
        const pres = style === "all" ? [...PRE.pro, ...PRE.fun] : PRE[style];
        const sufs = style === "all" ? [...SUF.pro, ...SUF.fun, ...SUF.short] : SUF[style];
        const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
        const out = new Set();
        for (let n = 0; out.size < 24 && n < 400; n++) {
          const w = pick(words), w2 = words.length > 1 ? pick(words.filter((x) => x !== w)) : null;
          const parts = [];
          const r = Math.random();
          if (r < 0.3 && pres.length) parts.push(pick(pres));
          parts.push(w);
          if (w2 && Math.random() < 0.5) parts.push(w2);
          if (Math.random() < 0.6 && sufs.length) parts.push(pick(sufs));
          if (parts.length === 1) parts.push(pick(sufs.length ? sufs : ["hq"]));
          let s = sep === "space" ? parts.map(cap).join(Math.random() < 0.5 ? " " : "")
            : parts.join(pick(["", "", ".", "_"]));
          if (sep !== "space" && Math.random() < 0.15) s += Math.floor(Math.random() * 90 + 10);
          if (style === "short" && s.length > 12) continue;
          if (s.length <= max && !/^[._]|[._]$|\.\./.test(s)) out.add(s);
        }
        $(".res", root).innerHTML = [...out].map((s) => `<div class="item"><span>${sep === "space" ? "" : "@"}${esc(s)}</span><small class="meta">${s.length}/${max}</small>
          <button class="soft small" data-c="${esc(s)}">Copy</button></div>`).join("");
        $$("[data-c]", root).forEach((b) => b.onclick = () => copyText(b.dataset.c, b));
      };
      $(".gen", root).onclick = gen;
      $(".w", root).addEventListener("keydown", (e) => e.key === "Enter" && gen());
    } });
  }
  nameGenerator({ id: "instagram-username-generator", cat: "instagram", icon: "@", name: "Instagram Username Generator",
    desc: "Get catchy username ideas from your name or interests.", max: 30, sep: "handle",
    rules: "Instagram usernames: up to 30 characters, letters, numbers, periods and underscores. Check availability on Instagram." });
  nameGenerator({ id: "youtube-channel-name-generator", cat: "youtube", icon: "Aa", name: "YouTube Channel Name Generator",
    desc: "Brainstorm channel names from your name or topic.", max: 50, sep: "space",
    rules: "Channel names can be up to 50 characters. Search YouTube to make sure a name isn't already taken." });

  /* ---------- banner / design canvases ---------- */
  function bannerTool({ id, cat, name, desc, icon, w, h, safe, safeLabel }) {
    tool({ id, cat, name, desc, icon, render(root) {
      root.innerHTML = `<div class="card"><div class="two">
          <div><div class="label">Headline</div><input type="text" class="t1" value="Your Channel Name" style="width:100%"></div>
          <div><div class="label">Tagline</div><input type="text" class="t2" value="New videos every week" style="width:100%"></div></div>
        <div class="label">Background</div><div class="options">${[["solid", "Solid color"], ["grad", "Gradient"], ["img", "My image"]].map(([v, l], i) =>
          `<label class="opt"><input type="radio" name="bg" value="${v}" ${i === 1 ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
        <div class="field" style="margin-top:10px"><input type="color" class="c1" value="#e5322d"><input type="color" class="c2" value="#5b21b6"><span class="meta">Background colors</span>
          <input type="color" class="tc" value="#ffffff"><span class="meta">Text</span></div>
        <div class="drops" style="margin-top:10px"></div>
        <div class="label">Text size</div><div class="field"><input type="range" class="fs" min="40" max="220" value="${Math.round(h / 6)}"><span class="meta">Position</span>
          <select class="al"><option value="center">Center</option><option value="left">Left</option><option value="right">Right</option></select></div>
        <label class="check"><input type="checkbox" class="guide" checked> Show safe area (${safeLabel}) — not saved</label>
        <div class="label">Preview (${w} × ${h} px)</div><div class="preview"><canvas></canvas></div>
        <div class="actions"><button class="save-b">Save PNG</button></div></div>`;
      const cv = $("canvas", root); cv.width = w; cv.height = h; const ctx = cv.getContext("2d");
      let img = null;
      $(".drops", root).append(dropZone({ label: "Background image (optional)", accept: "image/*" }, async (f) => {
        img = await loadImage(URL.createObjectURL(f)); $("input[value=img]", root).checked = true; draw();
      }));
      const draw = (forSave) => {
        const bg = $("input[name=bg]:checked", root).value, c1 = $(".c1", root).value, c2 = $(".c2", root).value;
        if (bg === "img" && img) {
          const s = Math.max(w / img.width, h / img.height);
          ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
        } else if (bg === "grad") {
          const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        } else { ctx.fillStyle = c1; ctx.fillRect(0, 0, w, h); }
        const [sx, sy, sw, sh] = safe;
        const al = $(".al", root).value, fs = +$(".fs", root).value;
        const x = al === "left" ? sx + 40 : al === "right" ? sx + sw - 40 : sx + sw / 2;
        ctx.textAlign = al; ctx.textBaseline = "middle"; ctx.fillStyle = $(".tc", root).value;
        ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = fs / 8;
        ctx.font = `800 ${fs}px -apple-system, "Segoe UI", sans-serif`;
        ctx.fillText($(".t1", root).value, x, sy + sh / 2 - fs * 0.35, sw - 80);
        ctx.font = `500 ${Math.round(fs * 0.42)}px -apple-system, "Segoe UI", sans-serif`;
        ctx.fillText($(".t2", root).value, x, sy + sh / 2 + fs * 0.55, sw - 80);
        ctx.shadowBlur = 0;
        if (!forSave && $(".guide", root).checked) {
          ctx.setLineDash([16, 12]); ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.strokeRect(sx, sy, sw, sh); ctx.setLineDash([]);
        }
      };
      $$("input, select", root).forEach((el) => el.addEventListener("input", () => draw()));
      $(".save-b", root).onclick = () => { draw(true); cv.toBlob((b) => saveBlob(b, id + ".png")); draw(); };
      draw();
    } });
  }
  bannerTool({ id: "youtube-banner-maker", cat: "youtube", icon: "▭", name: "YouTube Banner Maker",
    desc: "Design a 2560×1440 channel banner with the safe area that shows on every device.",
    w: 2560, h: 1440, safe: [507, 508, 1546, 423], safeLabel: "1546 × 423 shows on all devices" });
  bannerTool({ id: "linkedin-banner-generator", cat: "linkedin", icon: "in", name: "LinkedIn Banner Generator",
    desc: "Make a 1584×396 LinkedIn background image that stays clear of your profile photo.",
    w: 1584, h: 396, safe: [568, 40, 976, 316], safeLabel: "right side, clear of your profile photo" });

  /* ---------- LinkedIn text formatter (Unicode styles) ---------- */
  const STYLES = {
    bold: [0x1D400, 0x1D41A, 0x1D7CE], italic: [0x1D434, 0x1D44E, null], bolditalic: [0x1D468, 0x1D482, null],
    sans: [0x1D5A0, 0x1D5BA, 0x1D7E2], sansbold: [0x1D5D4, 0x1D5EE, 0x1D7EC], sansitalic: [0x1D608, 0x1D622, null],
    mono: [0x1D670, 0x1D68A, 0x1D7F6], script: [0x1D4D0, 0x1D4EA, null],
  };
  const ITALIC_H = { italic: "ℎ" };
  function styleText(text, style) {
    if (style === "underline") return [...text].map((c) => c + "̲").join("");
    if (style === "strike") return [...text].map((c) => c + "̶").join("");
    const [up, low, dig] = STYLES[style];
    return [...text].map((c) => {
      const code = c.codePointAt(0);
      if (c === "h" && ITALIC_H[style]) return ITALIC_H[style];
      if (code >= 65 && code <= 90) return String.fromCodePoint(up + code - 65);
      if (code >= 97 && code <= 122) return String.fromCodePoint(low + code - 97);
      if (dig && code >= 48 && code <= 57) return String.fromCodePoint(dig + code - 48);
      return c;
    }).join("");
  }
  window.styleText = styleText;
  tool({ id: "linkedin-text-formatter", cat: "linkedin", icon: "B", name: "LinkedIn Text Formatter",
    desc: "Add bold, italic, underline and bullet points to LinkedIn posts. Select text and click a style.",
    render(root) {
      const styles = [["bold", "𝐁𝐨𝐥𝐝"], ["italic", "𝐼𝑡𝑎𝑙𝑖𝑐"], ["bolditalic", "𝑩𝒐𝒍𝒅 𝑰𝒕𝒂𝒍𝒊𝒄"], ["sansbold", "𝗦𝗮𝗻𝘀 𝗯𝗼𝗹𝗱"], ["sansitalic", "𝘚𝘢𝘯𝘴 𝘪𝘵𝘢𝘭𝘪𝘤"], ["mono", "𝙼𝚘𝚗𝚘"], ["script", "𝓢𝓬𝓻𝓲𝓹𝓽"], ["underline", "U̲n̲d̲e̲r̲"], ["strike", "S̶t̶r̶i̶k̶e̶"]];
      root.innerHTML = `<div class="card"><div class="options">${styles.map(([k, l]) => `<button class="soft small" data-s="${k}">${l}</button>`).join("")}
          <button class="soft small" data-b="•">• Bullets</button><button class="soft small" data-b="✅">✅ Checks</button><button class="soft small" data-b="→">→ Arrows</button><button class="soft small" data-n>1. Numbers</button></div>
        <textarea class="prose ed" style="margin-top:12px;min-height:260px" placeholder="Write your post, select some words, then click a style above."></textarea>
        <div class="field" style="justify-content:space-between;margin-top:6px"><span class="meta cnt"></span><span class="meta fold"></span></div>
        <div class="actions"><button class="cp">Copy post</button></div>
        <div class="hint">LinkedIn shows about 210 characters before “…see more” — make your opening count. Styled letters may not be read out by screen readers, so use them sparingly.</div></div>`;
      const ed = $(".ed", root);
      const count = () => { $(".cnt", root).textContent = `${[...ed.value].length} / 3000 characters`; $(".fold", root).textContent = "First lines before “see more”: " + JSON.stringify([...ed.value].slice(0, 60).join("")).slice(1, -1) + "…"; };
      const replaceSel = (fn) => {
        const s = ed.selectionStart, e = ed.selectionEnd;
        if (s === e) return;
        const out = fn(ed.value.slice(s, e));
        ed.setRangeText(out, s, e, "select"); ed.focus(); count();
      };
      $$("[data-s]", root).forEach((b) => b.onclick = () => replaceSel((t) => styleText(t, b.dataset.s)));
      $$("[data-b]", root).forEach((b) => b.onclick = () => replaceSel((t) => t.split("\n").map((l) => (l.trim() ? `${b.dataset.b} ${l}` : l)).join("\n")));
      $("[data-n]", root).onclick = () => replaceSel((t) => { let n = 0; return t.split("\n").map((l) => (l.trim() ? `${++n}. ${l}` : l)).join("\n"); });
      ed.addEventListener("input", count);
      $(".cp", root).onclick = (e) => copyText(ed.value, e.target);
      count();
    } });
})();
