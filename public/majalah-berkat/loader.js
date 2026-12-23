(async function () {
  const BASE =
    "https://katedralsemarang.mkikatedral.workers.dev/majalah-berkat";

  const root = document.getElementById("majalah-berkat-root");
  if (!root) return;

  const triggerGas = () => {
    const fn = window.__ktFallback && window.__ktFallback["majalah-berkat"];
    if (typeof fn === "function") {
      fn();
      return true;
    }
    return false;
  };

  // Prevent double initialisation if the embed is included twice
  if (root.dataset.majalahLoaded === "1") return;
  root.dataset.majalahLoaded = "1";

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
      console.error("[majalah-berkat] gagal memuat widget:", err);
      if (triggerGas()) return;
      root.textContent =
        "Gagal memuat Perpustakaan Majalah Berkat. Silakan muat ulang halaman.";
      return;
    }
  }

  const doc = new DOMParser().parseFromString(html, "text/html");

  // 1. Stylesheet links only (avoids overwriting WordPress favicon/canonical links)
  doc.querySelectorAll('link[rel="stylesheet"][href]').forEach((link) => {
    const href = link.getAttribute("href");
    if (document.querySelector(`link[href="${CSS.escape(href)}"]`)) return;
    document.head.appendChild(link.cloneNode(true));
  });

  // 2. Inline <style> blocks (scoped by #komsos-* selectors)
  doc.querySelectorAll("style").forEach((style) => {
    const s = document.createElement("style");
    s.textContent = style.textContent;
    document.head.appendChild(s);
  });

  // 3. Collect ALL scripts in document order, then strip them from the markup
  const scripts = Array.from(doc.querySelectorAll("script")).map((el) => ({
    src: el.getAttribute("src"),
    text: el.textContent,
  }));
  doc.querySelectorAll("script").forEach((el) => el.remove());

  // 4. Mount the widget root (#komsos-app) into WordPress
  const widget = doc.getElementById("komsos-app");
  if (!widget) {
    console.error("[majalah-berkat] #komsos-app tidak ditemukan di index.html");
    triggerGas();
    return;
  }
  root.replaceChildren(document.importNode(widget, true));

  // 5. Run scripts sequentially, in original order
  for (const item of scripts) {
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
        console.warn("[majalah-berkat] gagal memuat skrip:", item.src);
      }
      if (/lucide/i.test(item.src) && window.lucide) {
        window.lucide.createIcons();
      }
    } else if (item.text.trim()) {
      const s = document.createElement("script");
      s.textContent = item.text;
      document.body.appendChild(s);
    }
  }

  // Trigger resize so gallery sizing runs after late DOM injection
  window.dispatchEvent(new Event("resize"));
})();
