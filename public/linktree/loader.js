(async function () {
  const BASE = "https://katedralsemarang.mkikatedral.workers.dev/linktree";

  const root = document.getElementById("linktree-root");
  if (!root) return;

  // Prevent double initialisation if the embed is included twice
  if (root.dataset.linktreeLoaded === "1") return;
  root.dataset.linktreeLoaded = "1";

  const ver = Math.floor(Date.now() / (5 * 60 * 1000));
  const cacheKey = `katedral_widget_${BASE}_v${ver}`;

  let html = null;
  try {
    html = sessionStorage.getItem(cacheKey);
  } catch (_) {}

  if (!html) {
    try {
      const res = await fetch(`${BASE}/index.html?v=${ver}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      html = await res.text();
      try {
        sessionStorage.setItem(cacheKey, html);
      } catch (_) {}
    } catch (err) {
      console.error("[linktree] gagal memuat halaman:", err);
      root.textContent = "Gagal memuat Linktree. Silakan muat ulang halaman.";
      return;
    }
  }

  const doc = new DOMParser().parseFromString(html, "text/html");

  // 1. Stylesheet links only (force media="all" so deferred print links activate)
  doc.querySelectorAll('link[rel="stylesheet"][href]').forEach((link) => {
    const href = link.getAttribute("href");
    if (document.querySelector(`link[href="${CSS.escape(href)}"]`)) return;
    const cloned = link.cloneNode(true);
    cloned.media = "all";
    cloned.removeAttribute("onload");
    document.head.appendChild(cloned);
  });

  // 2. Inline <style> blocks
  doc.querySelectorAll("style").forEach((style) => {
    const s = document.createElement("style");
    s.textContent = style.textContent;
    document.head.appendChild(s);
  });

  // 3. Collect ALL scripts in document order (preserving type), then strip them
  const scripts = Array.from(doc.querySelectorAll("script")).map((el) => ({
    src: el.getAttribute("src"),
    type: el.getAttribute("type"),
    text: el.textContent,
  }));
  doc.querySelectorAll("script").forEach((el) => el.remove());

  // 4. Mount the full-page wrapper (#katedral-linktree-app) into WordPress
  const app = doc.getElementById("katedral-linktree-app");
  if (!app) {
    console.error(
      "[linktree] #katedral-linktree-app tidak ditemukan di index.html",
    );
    return;
  }
  root.replaceChildren(document.importNode(app, true));

  // 5. Run scripts sequentially, handling JSON-LD metadata separately from JS
  for (const item of scripts) {
    if (item.type === "application/ld+json") {
      const ld = document.createElement("script");
      ld.type = "application/ld+json";
      ld.textContent = item.text;
      document.head.appendChild(ld);
      continue;
    }

    if (item.src) {
      if (document.querySelector(`script[src="${CSS.escape(item.src)}"]`))
        continue;
      try {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = item.src;
          s.async = false;
          s.onload = resolve;
          s.onerror = reject;
          document.head.appendChild(s);
        });
      } catch (err) {
        console.warn("[linktree] gagal memuat skrip:", item.src);
      }
    } else if (item.text.trim()) {
      const s = document.createElement("script");
      if (item.type) s.type = item.type;
      s.textContent = item.text;
      document.body.appendChild(s);
    }
  }
})();
