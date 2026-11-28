const ALLOWED_ORIGINS = [
  "https://katedralsemarang.or.id",
  "https://www.katedralsemarang.or.id",
];

function isAllowedReferer(referer) {
  if (!referer) return false;
  return ALLOWED_ORIGINS.some(
    (origin) => referer === origin || referer.startsWith(`${origin}/`),
  );
}

function forbiddenResponse() {
  return new Response("403 Forbidden", {
    status: 403,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const referer = request.headers.get("Referer");
    const fetchMode = request.headers.get("Sec-Fetch-Mode");
    const fetchDest = request.headers.get("Sec-Fetch-Dest");

    // 1. Protect loader.js (must be loaded as a <script> from katedralsemarang.or.id)
    if (url.pathname.endsWith(".js")) {
      const isDirectNavigation =
        fetchMode === "navigate" || (fetchDest && fetchDest !== "script");
      const hasValidSource =
        isAllowedReferer(referer) || (!referer && fetchDest === "script");

      if (isDirectNavigation || !hasValidSource) {
        return forbiddenResponse();
      }

      const assetResponse = await env.ASSETS.fetch(request);
      const response = new Response(assetResponse.body, assetResponse);
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
      return response;
    }

    // 2. Protect index.html (must be loaded via fetch() from katedralsemarang.or.id)
    if (!ALLOWED_ORIGINS.includes(origin) || fetchMode === "navigate") {
      return forbiddenResponse();
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const response = new Response(assetResponse.body, assetResponse);
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Vary", "Origin");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  },
};
