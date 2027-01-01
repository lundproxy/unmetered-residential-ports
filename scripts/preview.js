"use strict";

// Make a single, portable preview of the README and Pages demo. No CDN or
// development server is needed; links within the draft stay in this file.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");

function navigation() {
  function show() {
    const demo = ["#gateway", "#explorer"].includes(location.hash)
      || (!location.hash && document.body.dataset.start === "explorer");
    document.getElementById("readme").hidden = demo;
    document.getElementById("explorer").hidden = !demo;
    const guide = document.getElementById("guide-tab");
    const tools = document.getElementById("tools-tab");
    (demo ? guide : tools).removeAttribute("aria-current");
    (demo ? tools : guide).setAttribute("aria-current", "page");
    document.title = "Unmetered residential ports · " + (demo ? "Capacity lab" : "README");
    const target = document.getElementById(location.hash.slice(1));
    if (location.hash === "#gateway") target.open = true;
    if (target && !["#readme", "#explorer"].includes(location.hash)) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", show);
  show();
}

async function build() {
  const { marked } = await import("marked");
  const markdown = await marked.parse(read("README.md"), { gfm: true });
  const guide = markdown
    .replace(/<h([23])>([^<]+)<\/h\1>/g, (_, level, text) => {
      const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      return '<h' + level + ' id="' + slug + '">' + text + '</h' + level + '>';
    })
    .replace(/src="(assets\/[\w-]+\.(svg|png))"/g, (_, asset, ext) => {
      const mime = ext === "svg" ? "svg+xml" : "png";
      const image = fs.readFileSync(path.join(root, asset)).toString("base64");
      return 'src="data:image/' + mime + ';base64,' + image + '"';
    })
    .replaceAll("https://lundproxy.github.io/unmetered-residential-ports/#gateway", "#gateway")
    .replaceAll("https://lundproxy.github.io/unmetered-residential-ports/", "#explorer");
  const code = [read("docs/traces.js"), read("docs/explorer.js"), "(" + navigation.toString().replaceAll("\r\n", "\n") + ")();"].join("\n")
    .replace(/<\/script/gi, "<\\/script");
  const hash = createHash("sha256").update(code).digest("base64");
  const style = read("docs/styles.css") + "\n" + read("scripts/readme.css");
  const html = read("docs/index.html")
    .replace(/  <script defer .*<\/script>\n/g, "")
    .replace(/  <link rel="canonical".*\n/, "")
    .replace(/  <link rel="stylesheet".*/, () => "<style>\n" + style + "</style>")
    .replace("script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'", "script-src 'sha256-" + hash + "'; style-src 'unsafe-inline'; img-src data:")
    .replace('href="https://github.com/lundproxy/unmetered-residential-ports#readme"', 'href="#readme"')
    .replace('href="https://github.com/lundproxy/unmetered-residential-ports#get-started"', 'href="#get-started"')
    .replace('<section class="demo"', () => '<article id="readme">' + guide + '</article>\n<section hidden class="demo"')
    .replace("</body>", () => "<script>" + code + "</script>\n</body>");
  const file = path.join(root, "preview", "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  fs.writeFileSync(path.join(root, "preview", "explorer.html"),
    html.replace('<article id="readme">', '<article hidden id="readme">')
      .replace('<section hidden class="demo"', '<section class="demo"')
      .replace('<body>', '<body data-start="explorer">'));
  console.log("Local preview:", pathToFileURL(file).href);
}

build();
