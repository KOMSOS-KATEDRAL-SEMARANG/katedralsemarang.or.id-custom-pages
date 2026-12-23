/*
 * Natal 2026 widget loader (Cloudflare Worker -> WordPress / Elementor)
 *
 * WordPress HTML widget:
 *   <div id="natal-2026-new-root"></div>
 *   <script src="https://katedralsemarang.mkikatedral.workers.dev/natal-2026-new/loader.js" defer></script>
 *
 * BASE is taken from this script's own URL (folder that contains loader.js and
 * index.html), so moving the folder on the Worker needs no code change.
 * Optional overrides on the <script> tag: data-base="https://.../folder"
 *                                         data-root="my-root-id"
 */
(function () {
  // Must be read synchronously, before any await.
  const SELF = document.currentScript;

  const FALLBACK_BASE =
    "https://katedralsemarang.mkikatedral.workers.dev/natal-2026-new";

  const BASE = (
    (SELF && SELF.dataset.base) ||
    (SELF && SELF.src ? SELF.src.replace(/\/[^/?#]*([?#].*)?$/, "") : "") ||
    FALLBACK_BASE
  ).replace(/\/+$/, "");

  const ROOT_ID = (SELF && SELF.dataset.root) || "natal-2026-new-root";
  const WIDGET_ID = "hut98-app";
  const TAG = "[natal-2026-new]";

  const abs = (u) => new URL(u, BASE + "/").href;

  const triggerGas = () => {
    const fn = window.__ktFallback && window.__ktFallback["natal-2026-new"];
    if (typeof fn === "function") {
      fn();
      return true;
    }
    return false;
  };

  async function init() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;

    // Prevent double initialisation if the embed is included twice
    if (root.dataset.natalLoaded === "1") return;
    root.dataset.natalLoaded = "1";

    // Revalidate every five minutes, but keep only one sessionStorage entry.
    const CACHE_TTL = 5 * 60 * 1000;
    const now = Date.now();
    const ver = Math.floor(now / CACHE_TTL);
    const cacheKey = `natal2026_widget_${BASE}`;
    const cacheTimeKey = `${cacheKey}_saved_at`;

    let html = null;
    try {
      const cachedHtml = sessionStorage.getItem(cacheKey);
      const cachedAt = Number(sessionStorage.getItem(cacheTimeKey) || 0);
      if (cachedHtml && cachedAt && now - cachedAt < CACHE_TTL) {
        html = cachedHtml;
      }
    } catch (_) {}

    if (!html) {
      try {
        const res = await fetch(`${BASE}/index.html?v=${ver}`, {
          mode: "cors",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        html = await res.text();
        try {
          sessionStorage.setItem(cacheKey, html);
          sessionStorage.setItem(cacheTimeKey, String(Date.now()));
        } catch (_) {}
      } catch (err) {
        console.error(TAG, "gagal memuat widget:", err);
        if (triggerGas()) return;
        root.textContent =
          "Gagal memuat jadwal Natal & Tahun Baru. Silakan muat ulang halaman.";
        root.dataset.natalLoaded = "0";
        return;
      }
    }

    const doc = new DOMParser().parseFromString(html, "text/html");

    // 1. Stylesheet links only (never touch favicon / canonical / meta of the host page)
    doc.querySelectorAll('link[rel="stylesheet"][href]').forEach((link) => {
      const href = abs(link.getAttribute("href"));
      if (document.querySelector(`link[href="${CSS.escape(href)}"]`)) return;
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = href;
      document.head.appendChild(l);
    });

    // 2. Inline <style> blocks (scoped by #hut98-app). Standalone-only styles are skipped.
    doc.querySelectorAll("style:not([data-standalone])").forEach((style) => {
      const s = document.createElement("style");
      s.textContent = style.textContent;
      document.head.appendChild(s);
    });

    // 3. Collect ALL scripts in document order, then strip them from the markup
    const scripts = Array.from(doc.querySelectorAll("script")).map((el) => ({
      type: (el.getAttribute("type") || "").trim().toLowerCase(),
      src: el.getAttribute("src"),
      text: el.textContent,
    }));
    doc.querySelectorAll("script").forEach((el) => el.remove());

    // 4. Mount the widget into the host page
    const widget = doc.getElementById(WIDGET_ID);
    if (!widget) {
      console.error(TAG, `#${WIDGET_ID} tidak ditemukan di index.html`);
      if (triggerGas()) return;
      root.dataset.natalLoaded = "0";
      return;
    }

    // Apply the visitor's saved Lite preference before the first widget paint.
    try {
      const savedLite = localStorage.getItem("hut98-lite");
      if (savedLite === "0" || savedLite === "1") {
        widget.setAttribute("data-lite", savedLite);
        const liteButton = widget.querySelector("#liteToggle");
        const liteLabel = widget.querySelector("#liteLabel");
        if (liteButton) liteButton.setAttribute("aria-pressed", savedLite === "1" ? "true" : "false");
        if (liteLabel) liteLabel.textContent = "Mode Lite: " + (savedLite === "1" ? "On" : "Off");
      }
    } catch (_) {}

    root.replaceChildren(document.importNode(widget, true));

    // 5. Run scripts sequentially, in original order
    for (const item of scripts) {
      // JSON-LD & other data blocks: attach as-is, never execute as JS
      if (
        item.type &&
        !/^(text|application)\/(javascript|ecmascript)$|^module$/.test(
          item.type,
        )
      ) {
        const body = item.text.trim();
        if (!body) continue;
        const dup = Array.from(
          document.querySelectorAll(`script[type="${item.type}"]`),
        ).some((n) => n.textContent.trim() === body);
        if (dup) continue;
        const d = document.createElement("script");
        d.type = item.type;
        d.textContent = item.text;
        document.head.appendChild(d);
        continue;
      }

      if (item.src) {
        const src = abs(item.src);
        if (document.querySelector(`script[src="${CSS.escape(src)}"]`))
          continue;
        try {
          await new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = src;
            s.async = false;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
          });
        } catch (err) {
          console.warn(TAG, "gagal memuat skrip:", src);
        }
      } else if (item.text.trim()) {
        const s = document.createElement("script");
        s.textContent = item.text;
        document.body.appendChild(s);
      }
    }

    // Re-run the widget's full-bleed sizing after late DOM injection
    window.dispatchEvent(new Event("resize"));
  }

  init();
})();
