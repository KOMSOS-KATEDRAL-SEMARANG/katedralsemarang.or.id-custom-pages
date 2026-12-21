// ES5 only, so old browsers can run it too
(function () {
    // Fetch index.html from wherever this loader came from (main or backup)
    var me = document.currentScript;
    var BASE = me && me.src
        ? me.src.replace(/\/loader\.js.*$/, "")
        : "https://katedralsemarang.mkikatedral.workers.dev/linktree";
    var root = document.getElementById("linktree-root");
    if (!root || root.getAttribute("data-loaded")) return;
    root.setAttribute("data-loaded", "1");

    function showHelp(reason, cause) {
        var box = document.getElementById("linktree-cause");
        if (box) box.textContent = "Kemungkinan penyebab: " + (cause ||
            "halaman tidak dapat diproses, mungkin browser versi lama.") + " (" + reason + ")";
        if (window.console) console.error("[linktree]", reason);
        var help = document.getElementById("linktree-help");
        if (help) {
            help.style.webkitAnimation = help.style.animation = "none";
            help.style.visibility = "visible";
        } else {
            root.textContent = "Gagal memuat Linktree. Silakan muat ulang halaman.";
        }
    }

    function mount(html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var app = doc.getElementById("katedral-linktree-app");
        if (!app) return showHelp("isi salah", "server mengirim halaman yang keliru.");

        var each = function (selector, fn) {
            Array.prototype.forEach.call(doc.querySelectorAll(selector), fn);
        };
        each('link[rel="stylesheet"][href]', function (link) {
            var copy = document.importNode(link, true);
            copy.media = "all";
            copy.removeAttribute("onload");
            document.head.appendChild(copy);
        });
        each("style", function (style) {
            var s = document.createElement("style");
            s.textContent = style.textContent;
            document.head.appendChild(s);
        });

        var scripts = Array.prototype.slice.call(doc.querySelectorAll("script"));
        scripts.forEach(function (el) { el.parentNode.removeChild(el); });

        var mounted = document.importNode(app, true);
        root.innerHTML = "";
        root.appendChild(mounted);

        // Inline scripts run one by one: a syntax error in one does not stop the next
        scripts.forEach(function (el) {
            var s = document.createElement("script");
            if (el.type) s.type = el.type;
            s.textContent = el.textContent;
            document.body.appendChild(s);
        });
    }

    var xhr = new XMLHttpRequest();
    xhr.open("GET", BASE + "/index.html?v=" + Math.floor(new Date().getTime() / 300000));
    xhr.onload = function () {
        if (xhr.status !== 200) return showHelp("HTTP " + xhr.status, "server Linktree sedang bermasalah.");
        try { mount(xhr.responseText); } catch (e) { showHelp(e); }
    };
    xhr.onerror = function () { showHelp("jaringan", "koneksi terputus, atau pemblokir iklan/jaringan memblokir server."); };
    xhr.send();
})();