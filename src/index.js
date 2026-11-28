const ALLOWED_ORIGINS = [
  "https://katedralsemarang.or.id",
  "https://www.katedralsemarang.or.id",
];

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const fetchMode = request.headers.get("Sec-Fetch-Mode");

    // Block direct browser address-bar visits and unauthorized domains
    if (!ALLOWED_ORIGINS.includes(origin) || fetchMode === "navigate") {
      return new Response("403 Forbidden", {
        status: 403,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "X-Robots-Tag": "noindex, nofollow",
        },
      });
    }

    // Fetch the HTML from ./public and attach CORS headers
    const assetResponse = await env.ASSETS.fetch(request);
    const response = new Response(assetResponse.body, assetResponse);
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Vary", "Origin");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  },
};
