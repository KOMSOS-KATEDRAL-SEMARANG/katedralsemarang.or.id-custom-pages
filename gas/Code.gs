var PAGES = {};
["linktree", "majalah-berkat", "natal-2026-new", "pengumuman", "pernikahan", "teks-misa"].forEach(function (name) {
  PAGES[name] = name + "/index";
  PAGES[name + "-legacy"] = name + "/legacy";
});

function renderMessage(title, message) {
  return HtmlService.createHtmlOutput(
    '<div style="font-family:sans-serif;text-align:center;padding:40px 16px;color:#222">' +
    '<h2>' + title + '</h2>' +
    '<p>' + message + '</p>' +
    '<p><a href="https://katedralsemarang.or.id/">Buka website Katedral Semarang</a></p>' +
    '</div>'
  )
    .setTitle("Katedral Semarang")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var key = (params.page || "linktree").replace(/^\/+|\/+$/g, "");
  var file = Object.prototype.hasOwnProperty.call(PAGES, key) ? PAGES[key] : null;

  if (!file) {
    return renderMessage(
      "Halaman tidak ditemukan",
      "Halaman <code>" + key.replace(/[<>&"']/g, "") + "</code> tidak tersedia."
    );
  }

  try {
    // lets the WordPress embed know the backup page really loaded
    return HtmlService.createHtmlOutputFromFile(file)
      .append('<script>window.top.postMessage("kt-gas-ready","*")</script>')
      .setTitle("Katedral Semarang")
      .addMetaTag("viewport", "width=device-width, initial-scale=1")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return renderMessage(
      "Halaman belum tersedia di cadangan",
      "File cadangan untuk halaman ini belum ditemukan."
    );
  }
}

function testGasPages() {
  Object.keys(PAGES).forEach(function (key) {
    var name = PAGES[key];
    try {
      HtmlService.createHtmlOutputFromFile(name);
      Logger.log("OK   - " + key + " -> " + name + ".html");
    } catch (err) {
      Logger.log("MISS - " + key + " -> " + name + ".html (" + err.message + ")");
    }
  });
}