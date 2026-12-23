(async function () {
  const BASE = "https://katedralsemarang.mkikatedral.workers.dev/pernikahan";
  const root = document.getElementById("pernikahan-widget-root");
  if (!root) return;

  const triggerGas = () => {
    const fn = window.__ktFallback && window.__ktFallback.pernikahan;
    if (typeof fn === "function") {
      fn();
      return true;
    }
    return false;
  };

  // Prevent double initialisation if the embed is included twice
  if (root.dataset.misaLoaded === "1") return;
  root.dataset.misaLoaded = "1";

  const ver = Math.floor(Date.now() / (5 * 60 * 1000));
  const cacheKey = `katedral_widget_${BASE}_v${ver}`;

  try {
    let html = null;
    try {
      html = sessionStorage.getItem(cacheKey);
    } catch (_) {}

    if (!html) {
      const res = await fetch(`${BASE}/index.html?v=${ver}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      html = await res.text();
      try {
        sessionStorage.setItem(cacheKey, html);
      } catch (_) {}
    }

    const doc = new DOMParser().parseFromString(html, "text/html");

    // 1. Inject Google Fonts & stylesheet links only
    doc.querySelectorAll('link[rel="stylesheet"][href]').forEach((link) => {
      const href = link.getAttribute("href");
      if (!document.querySelector(`link[href="${CSS.escape(href)}"]`)) {
        document.head.appendChild(link.cloneNode(true));
      }
    });

    // 2. Inject scoped <style> blocks
    doc.querySelectorAll("style").forEach((style) => {
      const s = document.createElement("style");
      s.textContent = style.textContent;
      document.head.appendChild(s);
    });

    // 3. Mount #pp-app into WordPress
    const widget = doc.getElementById("pp-app");
    if (!widget) {
      throw new Error("#pp-app tidak ditemukan di index.html");
    }
    root.replaceChildren(document.importNode(widget, true));

    // 4. Load external libraries sequentially
    for (const extScript of doc.querySelectorAll("script[src]")) {
      const src = extScript.getAttribute("src");
      if (!src || document.querySelector(`script[src="${CSS.escape(src)}"]`)) {
        continue;
      }
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }

    // 5. Execute the widget's module script
    const inlineScript = doc.querySelector(
      'script:not([src]):not([type="application/ld+json"])',
    );
    if (inlineScript && inlineScript.textContent.trim()) {
      const s = document.createElement("script");
      s.type = "module";
      s.textContent = inlineScript.textContent;
      document.body.appendChild(s);
    }
  } catch (err) {
    console.error("[pernikahan] Gagal memuat Pengumuman Pernikahan:", err);
    if (triggerGas()) return;
    root.innerHTML = `
      <div style="text-align:center; padding:24px; background:#f7f5f0; border-radius:8px;">
        <p style="color:#5f3f1f; margin-bottom:12px;">Gagal memuat Pengumuman Pernikahan</p>
      </div>
    `;
  }
})();
