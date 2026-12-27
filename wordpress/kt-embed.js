(function () {
  // The only place the GAS link is set
  var GAS =
    "https://script.google.com/macros/s/AKfycbzZJh2YKvJM1VmOjEKFxhJNtU1MIhvRwFnevZqaxOEAR0bGY_zwdBmtqArUOEJ3H2xaUg/exec";
  var WORKER = "https://katedralsemarang.mkikatedral.workers.dev/";
  // Backup copy of the legacy pages on another host (needs a public repo)
  var MIRROR =
    "https://cdn.jsdelivr.net/gh/KOMSOS-KATEDRAL-SEMARANG/katedralsemarang.or.id-custom-pages@main/public/";
  // Last resort, e.g. "https://yourname.carrd.co/". Empty = the flow ends on the legacy page
  var CARRD = "";
  // false = skip the frame and redirect straight to CARRD (use if it shows blank or "refused to connect")
  var CARRD_IN_FRAME = true;
  // Longest wait per step in ms. A step that errors moves on sooner
  var WAIT = { script: 4000, loader: 9000, gas: 8000, legacy: 9000, mirror: 9000, carrd: 6000 };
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
  // Testing: ?kt=legacy, ?kt=gas, ?kt=gaslegacy, ?kt=mirror, ?kt=carrd
  var test =
    (location.search.match(/[?&]kt=(gaslegacy|gas|legacy|mirror|carrd)(&|$)/) || [])[1] ||
    "";
  if (/legacy|mirror/.test(test)) modern = false;

  // Forward the visitor's query (e.g. ?sekretariat-gereja), dropping WordPress keys
  var query = [];
  var pairs = location.search.slice(1).split("&");
  for (var i = 0; i < pairs.length && query.length < 15; i++) {
    if (
      /^[\w\/-]+(=[\w.%+-]*)?$/.test(pairs[i]) &&
      !/^(page|p|page_id|preview|preview_id|preview_nonce|kt|testgas)(=|$)/i.test(
        pairs[i]
      )
    )
      query.push(pairs[i]);
  }
  var hash = /^#[\w\/-]+$/.test(location.hash) ? location.hash : "";

  // Status dot: green = Worker, blue = GAS, orange = legacy, purple = Carrd, grey = loading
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
    var color =
      { worker: "#25d366", gas: "#1e88e5", legacy: "#fb8c00", carrd: "#8e24aa" }[
        env
      ] || "#9e9e9e";
    dot.style.setProperty
      ? dot.style.setProperty("background", color, "important")
      : (dot.style.background = color);
    dot.setAttribute("data-env", env);
    dot.title =
      {
        worker: "Cloudflare Worker",
        gas: "GAS Backup",
        legacy: "Legacy",
        carrd: "Carrd",
      }[env] || "Loading";
    if (detail) dot.title += " (" + detail + ")";
    dot.setAttribute("aria-label", dot.title);
    if (window.console) console.info("[kt-embed] " + dot.title);
  }

  // Spinner and message. It never blocks clicks, and only appears if loading takes over 400 ms
  function notice() {
    var box, label, spin, later, slow;
    var style = document.createElement("style");
    style.textContent =
      "@-webkit-keyframes kt-spin{to{-webkit-transform:rotate(360deg)}}" +
      "@keyframes kt-spin{to{transform:rotate(360deg)}}";
    document.getElementsByTagName("head")[0].appendChild(style);
    box = document.createElement("div");
    box.setAttribute("role", "status");
    box.setAttribute("data-kt-notice", "1");
    spin = document.createElement("div");
    spin.style.cssText =
      "width:32px;height:32px;margin:0 auto 10px;border-radius:50%;border:4px solid #e8ddcf;" +
      "border-top-color:#966331;-webkit-animation:kt-spin .8s linear infinite;animation:kt-spin .8s linear infinite";
    label = document.createElement("div");
    box.appendChild(spin);
    box.appendChild(label);
    function place(css) {
      box.style.cssText =
        "position:fixed;left:50%;width:240px;margin-left:-136px;padding:16px;z-index:99995;" +
        "background:#fff;color:#5f3f1f;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,.2);" +
        "font:14px/1.4 sans-serif;text-align:center;pointer-events:none;" + css;
    }
    function hide() {
      clearTimeout(later);
      clearTimeout(slow);
      if (box.parentNode) box.parentNode.removeChild(box);
    }
    return {
      wait: function (text) {
        hide();
        place("top:42%");
        spin.style.display = "block";
        label.textContent = text;
        later = setTimeout(function () {
          document.body.appendChild(box);
        }, 400);
        slow = setTimeout(function () {
          label.textContent = text + " Mohon tunggu sebentar.";
        }, 3000);
      },
      end: function (text) {
        hide();
        place("bottom:40px");
        spin.style.display = "none";
        label.textContent = text;
        document.body.appendChild(box);
      },
      hide: hide,
    };
  }

  function start(name) {
    var cfg = PAGES[name],
      root = document.getElementById(cfg[0]);
    if (!root || root.getAttribute("data-kt")) return;
    root.setAttribute("data-kt", "1");
    var loading = root.querySelector("[data-kt-loading]");
    // our own notice replaces any placeholder inside the root
    if (loading) loading.parentNode.removeChild(loading);
    var note = notice(),
      workerDown = false,
      scriptTimer;
    note.wait("Memuat halaman...");
    var frame,
      step = "",
      ok = false,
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
      note.hide();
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
        "#wpadminbar, header.elementor-location-header, [data-elementor-type='header'], header"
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
        "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation" +
          (modern ? "" : " allow-top-navigation")
      );
      frame.style.cssText =
        "position:fixed;top:0;left:0;width:100%;height:100%;border:0;background:" +
        (pageBg || "#fff") +
        ";z-index:99990";
      // linktree is full screen; other pages stay below the WordPress navbar
      if (name !== "linktree") frame.style.zIndex = "1";
      if (url) frame.src = url;
      document.body.appendChild(frame);

      // lock the page behind the frame, so there is only one scrollbar
      lockScroll();
      if (name === "linktree") return;
      window.scrollTo(0, 0);
      fit();
      // the same function is only registered once, however many frames we show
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

    // Order of attempts. Old browsers cannot run loader.js
    var steps = modern ? ["loader", "gas", "legacy", "mirror"] : ["legacy", "mirror", "gas"];
    if (CARRD) steps.push("carrd");

    function stop() {
      clearInterval(poll);
      clearTimeout(timer);
      clearTimeout(loadCheck);
      clearTimeout(scriptTimer);
    }

    function success(env) {
      ok = true;
      stop();
      setDot(env, name + ", " + version);
      ready();
    }

    // Move on only if the step that failed is still the current one
    function fail(failed) {
      if (ok || failed !== step) return;
      var next = steps[steps.indexOf(step) + 1];
      if (next) return run(next);
      // nothing left: stay on the last page
      stop();
      note.end("Halaman belum bisa dibuka. Periksa koneksi lalu muat ulang.");
    }

    function extra() {
      return (query.length ? "?" + query.join("&") : "") + hash;
    }

    function redirect() {
      stop();
      window.location.replace(CARRD);
    }

    function run(next) {
      stop();
      if (step === "loader" || (!step && next !== "loader")) leaveRoot();
      step = next;
      var current = next;
      // old devices are slower, so they get longer
      var limit = WAIT[next] * (modern ? 1 : 1.5);
      // same host as loader.js: don't wait long if that could not be reached
      if (next === "legacy" && workerDown) limit = 4000;
      if (current !== steps[0]) note.wait("Mencoba jalur cadangan...");
      var giveUp = function () {
        fail(current);
      };

      if (next === "loader") return loadWorker();

      setDot("loading", name);
      if (next === "carrd") {
        if (!CARRD_IN_FRAME) return redirect();
        timer = setTimeout(redirect, limit);
        show(CARRD);
        frame.onload = function () {
          success("carrd");
        };
        // catches a blocked or unreachable site, which still fires onload
        if (window.fetch)
          window.fetch(CARRD, { mode: "no-cors" })["catch"](redirect);
        return;
      }

      timer = setTimeout(giveUp, limit);
      if (next === "gas") {
        show(
          GAS +
            "?" +
            ["page=" + name + (modern ? "" : "-legacy")]
              .concat(query)
              .join("&") +
            hash
        );
        return;
      }

      if (next === "mirror") return loadMirror(current, giveUp);

      // legacy.html on the Worker: it posts "natal-ready" when it has run
      show(WORKER + name + "/legacy.html" + extra());
      frame.onerror = giveUp;
      frame.onload = function () {
        clearTimeout(loadCheck);
        if (!ok) loadCheck = setTimeout(giveUp, 250);
      };
    }

    // The CDN serves .html as plain text, so fetch it and write it into the frame
    function loadMirror(current, giveUp) {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", MIRROR + name + "/legacy.html");
      xhr.onload = function () {
        if (ok || step !== current) return;
        if (xhr.status !== 200) return giveUp();
        show("");
        var doc = frame.contentWindow.document;
        doc.open();
        doc.write(xhr.responseText);
        doc.close();
      };
      xhr.onerror = giveUp;
      xhr.send();
    }

    function leaveRoot() {
      // Preserve body/root background before renaming root.id breaks :has(#...-root)
      pageBg = getPageBg() || pageBg;
      if (name !== "linktree") applyPageBg(pageBg);
      root.setAttribute("data-fallback", "1");
      root.id = cfg[0] + "-off"; // a late loader.js finds nothing to mount into
    }

    function loadWorker() {
      var fallback = function () {
        fail("loader");
      };
      window.__ktFallback = window.__ktFallback || {};
      window.__ktFallback[name] = fallback;
      if (name === "linktree") window.__ktTriggerGasFallback = fallback;
      var began = new Date().getTime();
      poll = setInterval(function () {
        if (root.querySelector("#" + cfg[1])) {
          success("worker");
        } else if (
          /gagal memuat|gagal dimuat/i.test(root.textContent) ||
          new Date().getTime() - began > WAIT.loader
        )
          fallback();
      }, 300);
      var s = document.createElement("script");
      s.src = WORKER + name + "/loader.js";
      s.setAttribute("data-no-optimize", "1");
      var unreachable = function () {
        workerDown = true;
        fallback();
      };
      scriptTimer = setTimeout(unreachable, WAIT.script);
      s.onerror = unreachable;
      s.onload = function () {
        clearTimeout(scriptTimer);
        if (!root.getAttribute(cfg[2]) && !root.querySelector("#" + cfg[1]))
          fallback();
      };
      document.body.appendChild(s);
    }

    window.addEventListener("message", function (e) {
      if (!frame) return;
      if (
        (step === "legacy" || step === "mirror") &&
        e.source === frame.contentWindow &&
        e.data === "natal-ready"
      )
        success("legacy");
      // GAS runs the page in a nested googleusercontent.com frame
      else if (
        step === "gas" &&
        e.data === "kt-gas-ready" &&
        /^https:\/\/[\w.-]+\.googleusercontent\.com$/.test(e.origin)
      )
        success("gas");
    });

    var first = steps[0];
    if (
      FORCE_GAS ||
      root.getAttribute("data-kt-source") === "gas" ||
      /gas/.test(test)
    )
      first = "gas";
    if (test === "mirror") first = "mirror";
    if (test === "carrd" && CARRD) first = "carrd";
    run(first);
  }

  function run() {
    for (var name in PAGES) start(name);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", run);
  else run();
})();
