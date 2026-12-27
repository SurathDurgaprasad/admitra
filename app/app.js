// AdMitra studio front end. Builds the form, renders the ad pack and poster.
import { CATEGORIES, TONES, LANGUAGES, PLANS, cleanBrief, briefProblems, buildRequest } from "./lib/prompts.js";
import { generateDemoPack } from "./lib/demo-generator.js";
import { SAMPLE_BRIEF, SAMPLE_GLOSS } from "./lib/sample-pack.js";

{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const FIELDS = ["business", "business_te", "category", "area", "city", "offer", "price", "mrp", "when", "contact", "notes"];
  let serverMode = "demo";
  let needsCode = false;
  let current = null;
  let currentBrief = null;
  let pickedPlan = "business";

  // ---------- form ----------
  $("category").innerHTML = CATEGORIES.map((c) => `<option value="${c.id}">${esc(c.label)}</option>`).join("");
  const chips = (name, list) => list.map((x) => `<input type="radio" name="${name}" id="${name}-${x.id}" value="${x.id}"><label for="${name}-${x.id}">${esc(x.label)}</label>`).join("");
  $("tones").innerHTML = chips("tone", TONES);
  $("languages").innerHTML = chips("language", LANGUAGES);

  function fill(b) {
    for (const k of FIELDS) $(k).value = b[k] ?? "";
    $(`tone-${b.tone}`).checked = true;
    $(`language-${b.language}`).checked = true;
  }
  function read() {
    const raw = Object.fromEntries(FIELDS.map((k) => [k, $(k).value]));
    raw.tone = document.querySelector("input[name=tone]:checked")?.value;
    raw.language = document.querySelector("input[name=language]:checked")?.value;
    return cleanBrief(raw);
  }

  // ---------- poster ----------
  const POT = `<svg viewBox="0 0 220 230" role="img" aria-label="Clay biryani pot with steam"><g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"><path d="M75 62c-8-12 8-20 0-32s8-20 0-28"/><path d="M110 58c-8-12 8-20 0-32s8-20 0-28"/><path d="M145 62c-8-12 8-20 0-32s8-20 0-28"/></g><ellipse cx="110" cy="96" rx="82" ry="38" fill="#fff4d6" stroke="#20160f" stroke-width="6"/><g fill="#eca028"><ellipse cx="82" cy="90" rx="9" ry="4"/><ellipse cx="120" cy="84" rx="9" ry="4"/><ellipse cx="140" cy="98" rx="9" ry="4"/><ellipse cx="100" cy="104" rx="9" ry="4"/></g><ellipse cx="110" cy="168" rx="104" ry="58" fill="#96462a" stroke="#20160f" stroke-width="7"/><rect x="22" y="110" width="176" height="24" rx="10" fill="#78341c" stroke="#20160f" stroke-width="6"/><path d="M20 168q90 44 180 0" fill="none" stroke="#f4b400" stroke-width="10"/><g fill="#fff"><circle cx="40" cy="178" r="7"/><circle cx="75" cy="190" r="7"/><circle cx="110" cy="194" r="7"/><circle cx="145" cy="190" r="7"/><circle cx="180" cy="178" r="7"/></g></svg>`;
  const BAG = `<svg viewBox="0 0 220 230" role="img" aria-label="Shopping bag"><path d="M70 80c0-40 80-40 80 0" fill="none" stroke="#20160f" stroke-width="10"/><rect x="30" y="80" width="160" height="140" rx="16" fill="#96462a" stroke="#20160f" stroke-width="7"/><path d="M30 130h160" stroke="#f4b400" stroke-width="12"/><g fill="#fff"><circle cx="60" cy="170" r="8"/><circle cx="110" cy="170" r="8"/><circle cx="160" cy="170" r="8"/></g></svg>`;

  function renderPoster(pack, b) {
    const p = pack.poster;
    const loc = [b.area, b.city].filter(Boolean).join(", ");
    const art = b.category === "restaurant" || b.category === "sweets" ? POT : BAG;
    $("poster").innerHTML = `
      <div class="p-brand"><span lang="te" style="font:inherit;color:inherit;text-align:left">${esc(b.business_te || b.business)}</span><span>${esc(loc)}</span></div>
      <p class="p-head" lang="te">${esc(p.headline_te)}</p>
      <p class="p-rib" lang="te">${esc(p.subline_te)}</p>
      <div class="p-mid">
        <div>
          <ul class="p-items" lang="te">${p.items_te.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
          <div class="p-badge">${p.mrp ? `<s>₹${esc(p.mrp)}</s>` : ""}<b>₹${esc(p.price)}</b><i lang="te">మాత్రమే</i></div>
        </div>
        <div class="p-art">${art}</div>
      </div>
      <div class="p-foot">${p.when_te ? `<p lang="te">${esc(p.when_te)}</p>` : ""}<b lang="te">${esc(p.cta_te)}</b></div>`;
    $("poster").classList.remove("fresh");
    void $("poster").offsetWidth;
    $("poster").classList.add("fresh");
    $("poster-cap").textContent = pack.source === "sample"
      ? "Sample poster for a fictional restaurant. The number is a placeholder."
      : pack.source === "claude" ? "Poster copy written by Claude. Check every line before posting." : "Template draft from demo mode.";
  }

  // ---------- pack ----------
  const TABS = [
    ["concept", "Idea"], ["script", "Script and storyboard"], ["poster", "Poster and video"],
    ["captions", "Captions"], ["status", "WhatsApp status"], ["prompt", "What Claude receives"],
  ];
  $("tabs").innerHTML = TABS.map(([id, label], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${i === 0}">${label}</button>`).join("");
  $("panels").innerHTML = TABS.map(([id], i) => `<div class="panel${i === 0 ? " on" : ""}" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}"></div>`).join("");
  function selectTab(id) {
    for (const [t] of TABS) {
      $(`tab-${t}`).setAttribute("aria-selected", String(t === id));
      $(`panel-${t}`).classList.toggle("on", t === id);
    }
  }
  $("tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) selectTab(b.id.slice(4)); });
  $("tabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const ids = TABS.map(([t]) => t);
    const i = ids.findIndex((t) => $(`tab-${t}`).getAttribute("aria-selected") === "true");
    const next = ids[(i + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length];
    selectTab(next); $(`tab-${next}`).focus();
  });

  const gloss = (te, en) => (en && en !== te ? `<p class="en">${esc(en)}</p>` : "");
  const glossOf = (te) => SAMPLE_GLOSS[te];
  const copyBox = (title, text, extra = "") => `<div class="copyable"><h3>${esc(title)}</h3><button type="button" class="copy" data-copy="${esc(text + extra)}">Copy</button><div lang="te">${esc(text)}</div>${extra ? `<p class="tags">${esc(extra.trim())}</p>` : ""}</div>`;

  function renderPack(pack, b) {
    const c = pack.concept;
    $("pack-title").textContent = `Ad pack for ${b.business}`;
    $("panel-concept").innerHTML = `<div class="concept">
      <div><p class="big-te" lang="te">${esc(c.title_te)}</p>${gloss(c.title_te, c.title_en)}
        <h3 style="margin-top:22px">The idea</h3><p>${esc(c.idea_en)}</p>
        <h3>Why it works</h3><p>${esc(c.why_it_works_en)}</p></div>
      <div class="note"><b>Check before you post</b><ul>${pack.review_notes_en.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div></div>`;

    $("panel-script").innerHTML = `<p>${pack.script.duration_sec} second spot, ${pack.script.scenes.length} shots. Each frame shows what the camera sees, then the line and the sound.</p>
      <div class="boards">${pack.script.scenes.map((s, i) => `<article class="frame">
        <div class="frame-top"><span>Shot ${i + 1}</span><span>${esc(s.seconds)} s</span></div>
        <div class="frame-shot"><span>${esc(s.visual_en)}</span><em>${esc(s.camera_en)}</em></div>
        <div class="frame-line"><div class="who">${esc(s.speaker)}</div><p class="te" lang="te">${esc(s.line_te)}</p>${gloss(s.line_te, s.line_en)}${s.sound_en ? `<p class="snd">Sound: ${esc(s.sound_en)}</p>` : ""}</div>
      </article>`).join("")}</div>`;

    const p = pack.poster;
    const posterGloss = [p.headline_te, p.subline_te, ...p.items_te, p.when_te, p.cta_te]
      .filter(Boolean).map((t) => [t, glossOf(t) || (t === p.headline_te ? p.headline_en : t === p.subline_te ? p.subline_en : "")]);
    $("panel-poster").innerHTML = pack.source === "sample"
      ? `<div class="media">
          <figure><img src="assets/poster-1080x1350.png" alt="Sample poster: ${esc(p.headline_en)}, ₹${esc(p.price)}" width="1080" height="1350"><figcaption>Instagram and Facebook post, 1080 by 1350 PNG</figcaption></figure>
          <figure><img src="assets/whatsapp-status-1080x1920.png" alt="WhatsApp status version of the poster" width="1080" height="1920"><figcaption>WhatsApp status and Reels cover, 1080 by 1920 PNG</figcaption></figure>
          <figure><video src="assets/promo-15s.mp4" controls playsinline preload="metadata" width="1080" height="1920"></video><figcaption>15 second vertical cut of the script, silent. Voice-over is added in production.</figcaption></figure>
        </div>
        <h3 style="margin-top:28px">Poster lines and their meaning</h3>
        <ul>${posterGloss.map(([t, e]) => `<li><span lang="te">${esc(t)}</span>${e ? ` <span class="en" style="display:inline">${esc(e)}</span>` : ""}</li>`).join("")}</ul>`
      : `<p>The live poster at the top of the page is this pack's poster. In the studio build, <code>scripts/render_assets.py</code> renders it to PNG files and a 15 second video.</p>
        <ul>${posterGloss.map(([t, e]) => `<li><span lang="te">${esc(t)}</span>${e ? ` <span class="en" style="display:inline">${esc(e)}</span>` : ""}</li>`).join("")}</ul>`;

    const tags = "\n\n" + pack.captions.hashtags.join(" ");
    const capGloss = (t) => t.split("\n").map((l) => glossOf(l.trim())).filter(Boolean);
    $("panel-captions").innerHTML = copyBox("Instagram", pack.captions.instagram, tags)
      + capGloss(pack.captions.instagram).map((g) => `<p class="en">${esc(g)}</p>`).join("")
      + `<div style="height:14px"></div>` + copyBox("Facebook", pack.captions.facebook)
      + pack.captions.facebook.split("\n").flatMap((l) => l.split(/(?<=[.?])\s+/)).map((l) => glossOf(l.trim())).filter(Boolean).map((g) => `<p class="en">${esc(g)}</p>`).join("");

    $("panel-status").innerHTML = `<p>Three statuses to post across the day, morning to evening.</p><div class="status-row">${pack.whatsapp_status.map((s) => `<div class="status"><span lang="te">${esc(s.line_te)}</span>${gloss(s.line_te, s.line_en)}</div>`).join("")}</div>`;

    const req = buildRequest(b);
    $("panel-prompt").innerHTML = `<p>${serverMode === "claude" ? "This pack came from the Claude API." : "In demo mode nothing is sent. With an API key on the server, this is the request it makes."} The reply is forced into the ad pack schema, so the page can always render it.</p>
      <pre class="prompt">${esc(JSON.stringify({ ...req, output_config: { ...req.output_config, format: { type: "json_schema", schema: "(ad pack schema, see app/lib/prompts.js)" } } }, null, 2))}</pre>`;
  }

  $("panels").addEventListener("click", async (e) => {
    const btn = e.target.closest(".copy");
    if (!btn) return;
    try { await navigator.clipboard.writeText(btn.dataset.copy); btn.textContent = "Copied"; }
    catch { btn.textContent = "Select and copy"; }
    setTimeout(() => (btn.textContent = "Copy"), 1800);
  });
  $("gloss").addEventListener("change", (e) => document.body.classList.toggle("no-gloss", !e.target.checked));

  // ---------- plans ----------
  function renderPlans() {
    $("plan-row").innerHTML = PLANS.map((p) => `<article class="plan${p.id === pickedPlan ? " pick" : ""}">
      <h3>${p.name}</h3><div class="amt">₹${p.price.toLocaleString("en-IN")} <small>a month</small></div>
      <ul><li>${p.posters} posters with captions and status lines</li>
      <li>${p.videos ? `${p.videos} short videos, up to 30 seconds` : "No video"}</li>
      <li>Telugu and English, with meanings to check</li>
      ${p.id === "premium" ? "<li>Priority turnaround on festival days</li>" : ""}</ul>
      <button type="button" data-plan="${p.id}">${p.id === pickedPlan ? "Selected" : `Choose ${p.name}`}</button></article>`).join("");
  }
  $("plan-row").addEventListener("click", (e) => { const b = e.target.closest("[data-plan]"); if (b) { pickedPlan = b.dataset.plan; renderPlans(); } });

  // ---------- generate ----------
  // The sample always comes from the hand-written pack, so it never uses a plan's quota.
  async function generate(b) {
    if (serverMode !== "claude" || generateDemoPack(b).source === "sample") return generateDemoPack(b);
    const headers = { "content-type": "application/json" };
    if (needsCode) {
      const code = $("access").value.trim();
      if (!code) throw new Error("Enter your access code to write a new ad.");
      headers["x-access-code"] = code;
      try { sessionStorage.setItem("admitra.code", code); } catch {}
    }
    const r = await fetch("/api/generate", { method: "POST", headers, body: JSON.stringify(b) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || data.error || !data.pack) throw new Error(data.error || "The studio could not write this ad. Try again.");
    if (data.limit) $("mode").textContent = `Written by Claude. You've used ${data.used} of ${data.limit} ad packs this month.`;
    return data.pack;
  }

  function show(pack, b) {
    current = pack; currentBrief = b;
    renderPoster(pack, b);
    renderPack(pack, b);
    try { localStorage.setItem("admitra.lastBrief", JSON.stringify(b)); } catch {}
  }

  $("brief").addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = read();
    const problems = briefProblems(b);
    $("problems").textContent = problems.join(" ");
    if (problems.length) return;
    $("go").disabled = true; $("go").textContent = "Writing your ad…";
    try {
      show(await generate(b), b);
      if (matchMedia("(max-width:900px)").matches) $("poster").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      $("problems").textContent = err.message;
    } finally {
      $("go").disabled = false; $("go").textContent = "Write my ad";
    }
  });
  $("sample").addEventListener("click", () => { fill(SAMPLE_BRIEF); $("problems").textContent = ""; show(generateDemoPack(cleanBrief(SAMPLE_BRIEF)), cleanBrief(SAMPLE_BRIEF)); });

  // ---------- start ----------
  let start = SAMPLE_BRIEF;
  try { const saved = JSON.parse(localStorage.getItem("admitra.lastBrief") || "null"); if (saved?.business) start = saved; } catch {}
  fill(start);
  const b0 = cleanBrief(start);
  show(generateDemoPack(b0), b0);
  renderPlans();

  fetch("/api/health").then((r) => (r.ok ? r.json() : null)).then((h) => {
    if (h?.mode === "claude") {
      serverMode = "claude";
      needsCode = h.access === "code";
      $("code-row").hidden = !needsCode;
      try { $("access").value = sessionStorage.getItem("admitra.code") || ""; } catch {}
      $("mode").textContent = `Connected to Claude. Each brief is written fresh${needsCode ? " and counts toward your monthly plan" : ""}.`;
    }
  }).catch(() => {});
}
