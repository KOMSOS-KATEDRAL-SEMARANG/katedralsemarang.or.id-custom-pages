(async function () {
  const BASE = "https://katedralsemarang.mkikatedral.workers.dev/majalah-berkat";
  // Refreshes browser cache every 5 minutes after a git push
  const ver = Math.floor(Date.now() / (5 * 60 * 1000));

  const root = document.getElementById("misa-widget-root");
  if (!root) return;

  // Prevent double initialisation if the embed is included twice
  if (root.dataset.misaLoaded === "1") return;
  root.dataset.misaLoaded = "1";

  let html;
  try {
    const res = await fetch(`${BASE}/index.html?v=${ver}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } catch (err) {
    console.error("[majalah-berkat] gagal memuat widget:", err);
    root.textContent = "Gagal memuat Perpustakaan Majalah Berkat. Silakan muat ulang halaman.";
    return;
  }

  const doc = new DOMParser().parseFromString(html, "text/html");

  // 1. Stylesheet links (Font Awesome, Google Fonts), skipping duplicates
  doc.querySelectorAll("link[href]").forEach((link) => {
    const href = link.getAttribute("href");
    if (document.querySelector(`link[href="${href}"]`)) return;
    document.head.appendChild(link.cloneNode(true));
  });

  // 2. Inline <style> blocks (scoped by #komsos-* / #buku-misa-container selectors)
  doc.querySelectorAll("style").forEach((style) => {
    const s = document.createElement("style");
    s.textContent = style.textContent;
    document.head.appendChild(s);
  });

  // 3. Collect ALL scripts in document order (including the one nested inside
  //    the widget), then strip them from the markup. Scripts parsed by
  //    DOMParser never execute, so we re-create them below.
  const scripts = Array.from(doc.querySelectorAll("script")).map((el) => ({
    src: el.getAttribute("src"),
    text: el.textContent,
  }));
  doc.querySelectorAll("script").forEach((el) => el.remove());

  // 4. Mount the widget root (#komsos-app) into WordPress
  const widget = doc.getElementById("komsos-app");
  if (!widget) {
    console.error("[majalah-berkat] #komsos-app tidak ditemukan di index.html");
    return;
  }
  root.replaceChildren(document.importNode(widget, true));

  // 5. Run scripts sequentially, in original order
  for (const item of scripts) {
    if (item.src) {
      if (document.querySelector(`script[src="${item.src}"]`)) continue;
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
      // The original tag used onload="lucide.createIcons()"; inline
      // attributes are dropped when cloning, so call it here.
      if (/lucide/i.test(item.src) && window.lucide) {
        window.lucide.createIcons();
      }
    } else if (item.text.trim()) {
      // Classic script (the widget code is plain IIFEs, not an ES module)
      const s = document.createElement("script");
      s.textContent = item.text;
      document.body.appendChild(s);
    }
  }

  // The widget listens for window "load" to size the gallery; that event has
  // already fired by the time this loader runs, so trigger a resize instead.
  window.dispatchEvent(new Event("resize"));
})();
