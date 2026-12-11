Natal 2026 / Tahun Baru 2027 – optimized deployment

FILES
- index.html  Widget HTML, CSS, event data and page interactions.
- loader.js   WordPress/Elementor loader for the Cloudflare Worker.

CLOUDFLARE WORKER
Replace the existing files in the same /natal-2026-new/ folder with these two files.
Keep the filenames unchanged: index.html and loader.js.

WORDPRESS / ELEMENTOR HTML WIDGET
Keep the existing loading placeholder and root ID. To avoid an old cached
loader.js being reused after deployment, use a version query on the script URL:

<script src="https://katedralsemarang.mkikatedral.workers.dev/natal-2026-new/loader.js?v=lite-default-1" defer></script>

The loader still derives the Worker folder from its own URL, so the query string
does not change the base folder.

CHANGES
- Lite Mode is enabled by default for first-time visitors.
- A visitor's existing saved Lite Mode choice (On or Off) is respected.
- Saved choice is applied before the widget's first paint to avoid a mode flash.
- Lite Mode keeps festive decorations visible but static, and reduces blur,
  animation, text-shadow, filters and large shadows.
- Event JSON-LD generation is deferred until browser idle time; event display,
  filters, views, search, sharing and event data remain in the main render path.
- The session cache keeps one entry with the existing five-minute refresh window.
- On mobile, “TAHUN BARU 2027” uses the same font size as “NATAL 2026”.

The WordPress root element ID and the Worker folder path are unchanged.
