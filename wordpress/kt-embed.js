(function () {
  // The only place the GAS link is set
  var GAS =
    "https://script.google.com/macros/s/AKfycbzZJh2YKvJM1VmOjEKFxhJNtU1MIhvRwFnevZqaxOEAR0bGY_zwdBmtqArUOEJ3H2xaUg/exec";
  var WORKER = "https://katedralsemarang.mkikatedral.workers.dev/";
  var WAIT = 12000;
  var FORCE_GAS = false; // true = every page uses GAS
  // page: [root id used by loader.js, element that proves the page loaded, attribute set synchronously by loader.js]
  var PAGES = {
    linktree: ["linktree-root", "katedral-linktree-app", "data-loaded"],
    "majalah-berkat": ["majalah-berkat-root", "komsos-app", "data-majalah-loaded"],
    "natal-2026-new": ["natal-2026-new-root", "hut98-app", "data-natal-loaded"],
    pengumuman: ["pengumuman-root", "komsos-app", "data-pengumuman-loaded"],
    pernikahan: ["pernikahan-widget-root", "pp-app", "data-misa-loaded"],
    "teks-misa": ["misa-widget-root", "buku-misa-container", "data-misa-loaded"],
  };
  if (/elementor-preview=/.test(location.search)) return;

  var modern = false;
  try {
    new Function("async function f(a){return a?.b ?? 1}");
    modern = !!(
      window.fetch &&
      window.DOMParser &&
      Element.prototype.replaceChildren &&
      window.CSS &&
      CSS.escape
    );
  } catch (e) {}
  // Testing: ?kt=legacy, ?kt=gas, ?kt=gaslegacy
  var test =
    (location.search.match(/[?&]kt=(gaslegacy|gas|legacy)(&|$)/) || [])[1] ||
    "";
  if (/legacy/.test(test)) modern = false;

  // Forward the visitor's query (e.g. ?sekretariat-gereja), dropping WordPress keys
  var query = [];
  var pairs = location.search.slice(1).split("&");
  for (var i = 0; i < pairs.length && query.length < 15; i++) {
    if (
      /^[\w\/-]+(=[\w.%+-]*)?$/.test(pairs[i]) &&
      !/^(page|p|page_id|preview|preview_id|preview_nonce|kt|testgas)(=|$)/i.test(
        pairs[i],
      )
    )
      query.push(pairs[i]);
  }
  var hash = /^#[\w\/-]+$/.test(location.hash) ? location.hash : "";

  // Status dot: green = Cloudflare Worker, blue = GAS backup, grey = loading
  var dot;
  function setDot(env, detail) {
    if (!dot) {
      dot = document.createElement("button");
      dot.type = "button";
      dot.id = "kt-env-dot";
      dot.onclick = function () {
        alert(dot.title);
      };
    }
    dot.style.cssText =
      "position:fixed!important;left:14px!important;top:auto!important;right:auto!important;" +
      "bottom:14px!important;bottom:calc(14px + env(safe-area-inset-bottom,0px))!important;" +
      "z-index:2147483647!important;display:block!important;visibility:visible!important;" +
      "opacity:1!important;pointer-events:auto!important;transform:none!important;" +
      "clip:auto!important;clip-path:none!important;filter:none!important;" +
      "width:12px!important;height:12px!important;min-width:0!important;min-height:0!important;" +
      "margin:0!important;padding:0!important;border:1.5px solid #fff!important;" +
      "border-radius:50%!important;box-shadow:0 1px 4px rgba(0,0,0,.65)!important;cursor:pointer!important";
    if (!dot.parentNode || dot.parentNode !== document.body) {
      document.body.appendChild(dot);
    }
    var color = { worker: "#25d366", gas: "#1e88e5" }[env] || "#9e9e9e";
    dot.style.setProperty
      ? dot.style.setProperty("background", color, "important")
      : (dot.style.background = color);
    dot.setAttribute("data-env", env);
    dot.title =
      { worker: "Cloudflare Worker", gas: "GAS Backup" }[env] || "Loading";
    if (detail) dot.title += " (" + detail + ")";
    dot.setAttribute("aria-label", dot.title);
    if (window.console) console.info("[kt-embed] " + dot.title);
  }

  function start(name) {
    var cfg = PAGES[name],
      root = document.getElementById(cfg[0]);
    if (!root || root.getAttribute("data-kt")) return;
    root.setAttribute("data-kt", "1");
    var loading = root.querySelector("[data-kt-loading]");
    if (loading) document.body.appendChild(loading);
    var frame,
      done = false,
      poll,
      timer,
      loadCheck;

    var version = modern ? "normal" : "legacy";
    setDot("loading", name);

    function isSolidColor(c) {
      return (
        !!c &&
        c !== "transparent" &&
        c !== "rgba(0, 0, 0, 0)" &&
        c !== "initial" &&
        c !== "inherit"
      );
    }

    function getPageBg() {
      try {
        var targets = [document.body, document.documentElement, root];
        for (var i = 0; i < targets.length; i++) {
          var cs = window.getComputedStyle
            ? window.getComputedStyle(targets[i])
            : targets[i].currentStyle;
          if (cs && isSolidColor(cs.backgroundColor)) return cs.backgroundColor;
        }
      } catch (e) {}
      return "";
    }

    function applyPageBg(bg) {
      if (!isSolidColor(bg)) return;
      var targets = [document.documentElement, document.body];
      for (var i = 0; i < targets.length; i++) {
        var el = targets[i];
        if (el.style.setProperty)
          el.style.setProperty("background-color", bg, "important");
        else el.style.backgroundColor = bg;
      }
    }

    var pageBg = getPageBg();

    function ready() {
      if (loading && loading.parentNode)
        loading.parentNode.removeChild(loading);
    }

    function lockScroll() {
      var targets = [document.documentElement, document.body];
      for (var i = 0; i < targets.length; i++) {
        var el = targets[i];
        if (el.style.setProperty) {
          el.style.setProperty("overflow", "hidden", "important");
          el.style.setProperty("overflow-y", "hidden", "important");
          el.style.setProperty("overflow-x", "hidden", "important");
        } else {
          el.style.overflow = "hidden";
        }
      }
    }

    function getHeaderBottom() {
      var bottom = 0;
      var nodes = document.querySelectorAll(
        "#wpadminbar, header.elementor-location-header, [data-elementor-type='header'], header",
      );
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        var cs = window.getComputedStyle
          ? window.getComputedStyle(el)
          : el.currentStyle;
        if (cs && (cs.display === "none" || cs.visibility === "hidden"))
          continue;
        var r = el.getBoundingClientRect();
        if (
          r.height > 0 &&
          r.height < window.innerHeight * 0.35 &&
          r.top >= -10 &&
          r.top < 120
        ) {
          bottom = Math.max(bottom, Math.round(r.bottom));
        }
      }
      return bottom;
    }

    function show(url) {
      if (frame) frame.parentNode.removeChild(frame);
      frame = document.createElement("iframe");
      frame.title = name === "linktree" ? "Linktree Katedral Semarang" : name;
      frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      frame.setAttribute("allow", "fullscreen; clipboard-write");
      frame.setAttribute(
        "sandbox",
        "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation",
      );
      frame.style.cssText =
        "position:fixed;top:0;left:0;width:100%;height:100%;border:0;background:" +
        (pageBg || "#fff") +
        ";z-index:99990";
      // linktree is full screen; other pages stay below the WordPress navbar
      if (name !== "linktree") frame.style.zIndex = "1";
      if (url.indexOf(GAS) === 0) frame.onload = ready;
      frame.src = url;
      document.body.appendChild(frame);

      // lock the page behind the frame, so there is only one scrollbar
      lockScroll();
      if (name === "linktree") return;
      window.scrollTo(0, 0);
      fit();
      window.addEventListener("resize", fit);
      window.addEventListener("load", fit);
      setTimeout(fit, 1000);
    }

    function fit() {
      var top = getHeaderBottom();
      if (!top) {
        var rootTop =
          root.getBoundingClientRect().top + (window.pageYOffset || 0);
        top = Math.max(0, Math.round(rootTop));
      }
      top = Math.min(top, Math.round(window.innerHeight * 0.4));
      var vh = window.visualViewport
        ? Math.round(window.visualViewport.height)
        : window.innerHeight;
      frame.style.top = top + "px";
      frame.style.height = vh - top + "px";
    }

    function gas() {
      if (done) return;
      done = true;
      clearInterval(poll);
      clearTimeout(timer);
      clearTimeout(loadCheck);
      setDot("gas", name + ", " + version);
      // Preserve body/root background before renaming root.id breaks :has(#...-root)
      pageBg = getPageBg() || pageBg;
      if (name !== "linktree") applyPageBg(pageBg);
      root.setAttribute("data-fallback", "1");
      root.id = cfg[0] + "-off"; // a late loader.js finds nothing to mount into
      show(
        GAS +
          "?" +
          ["page=" + name + (modern ? "" : "-legacy")].concat(query).join("&") +
          hash,
      );
    }

    if (
      FORCE_GAS ||
      root.getAttribute("data-kt-source") === "gas" ||
      /gas/.test(test)
    )
      return gas();

    if (!modern) {
      var workerReady = false;
      timer = setTimeout(gas, WAIT);
      window.addEventListener("message", function (e) {
        if (
          frame &&
          e.source === frame.contentWindow &&
          e.data === "natal-ready"
        ) {
          workerReady = true;
          clearTimeout(timer);
          clearTimeout(loadCheck);
          if (!done) setDot("worker", name + ", " + version);
          ready();
        }
      });
      show(
        WORKER +
          name +
          "/legacy.html" +
          (query.length ? "?" + query.join("&") : "") +
          hash,
      );
      if (frame) {
        frame.onerror = function () {
          if (!workerReady && !done) gas();
        };
        frame.onload = function () {
          if (!workerReady && !done) {
            clearTimeout(loadCheck);
            loadCheck = setTimeout(function () {
              if (!workerReady && !done) gas();
            }, 250);
          }
        };
      }
      return;
    }

    window.__ktFallback = window.__ktFallback || {};
    window.__ktFallback[name] = gas;
    if (name === "linktree") window.__ktTriggerGasFallback = gas;
    var began = new Date().getTime();
    poll = setInterval(function () {
      if (root.querySelector("#" + cfg[1])) {
        clearInterval(poll);
        setDot("worker", name + ", " + version);
        ready();
      } else if (
        /gagal memuat|gagal dimuat/i.test(root.textContent) ||
        new Date().getTime() - began > WAIT
      )
        gas();
    }, 300);
    var s = document.createElement("script");
    s.src = WORKER + name + "/loader.js";
    s.setAttribute("data-no-optimize", "1");
    s.onerror = gas;
    s.onload = function () {
      if (
        !done &&
        !root.getAttribute(cfg[2]) &&
        !root.querySelector("#" + cfg[1])
      )
        gas();
    };
    document.body.appendChild(s);
  }

  function run() {
    for (var name in PAGES) start(name);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", run);
  else run();
})();
