const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const docsDir = path.join(root, "docs");
const siteDir = path.join(root, "site");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function plainText(value) {
  return String(value)
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_~]/g, "")
    .trim();
}

function slugify(value) {
  return plainText(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function rewriteHref(href) {
  if (/^(https?:|mailto:|tel:)/i.test(href) || href.startsWith("#")) {
    return href;
  }
  return href.replace(/\.md(?=(#|$))/, ".html");
}

function inline(text) {
  const codes = [];
  let output = escapeHtml(text);
  output = output.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(code);
    return `\u0000CODE${codes.length - 1}\u0000`;
  });
  output = output.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    return `<a href="${rewriteHref(href)}">${label}</a>`;
  });
  output = output.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  output = output.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  output = output.replace(/\u0000CODE(\d+)\u0000/g, (_, index) => {
    return `<code>${codes[Number(index)]}</code>`;
  });
  return output;
}

function isBlockStart(line) {
  return (
    /^#{1,6}\s+/.test(line) ||
    /^---+$/.test(line.trim()) ||
    /^```/.test(line) ||
    /^>\s?/.test(line) ||
    /^\s*[-*]\s+/.test(line) ||
    /^\s*\d+\.\s+/.test(line) ||
    /^\s*\|/.test(line)
  );
}

function splitRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function renderTable(lines) {
  const header = splitRow(lines[0]);
  const body = lines.slice(2).map(splitRow);
  const head = header.map((cell) => `<th>${inline(cell)}</th>`).join("");
  const rows = body
    .map((cells) => `<tr>${cells.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`)
    .join("");
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderList(items, ordered, currentFile) {
  const tag = ordered ? "ol" : "ul";
  const rendered = items
    .map((item) => {
      let content = item;
      let box = "";
      if (/^\[ \]\s+/.test(content)) {
        box = '<span class="checkbox" aria-hidden="true">\u2610</span> ';
        content = content.replace(/^\[ \]\s+/, "");
      } else if (/^\[[xX]\]\s+/.test(content)) {
        box = '<span class="checkbox" aria-hidden="true">\u2611</span> ';
        content = content.replace(/^\[[xX]\]\s+/, "");
      }
      return `<li>${box}${inline(content, currentFile)}</li>`;
    })
    .join("");
  return `<${tag}>${rendered}</${tag}>`;
}

function markdownToHtml(markdown, currentFile) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const output = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (/^```/.test(line.trim())) {
      const fence = line.trim().slice(0, 3);
      const code = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith(fence)) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;
      output.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = slugify(text);
      output.push(`<h${level} id="${id}">${inline(text, currentFile)}</h${level}>`);
      index += 1;
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      output.push("<hr>");
      index += 1;
      continue;
    }

    if (
      line.includes("|") &&
      index + 1 < lines.length &&
      /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1])
    ) {
      const tableLines = [line, lines[index + 1]];
      index += 2;
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
        tableLines.push(lines[index]);
        index += 1;
      }
      output.push(renderTable(tableLines));
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        quote.push(lines[index].replace(/^>\s?/, ""));
        index += 1;
      }
      output.push(`<blockquote><p>${inline(quote.join(" "), currentFile)}</p></blockquote>`);
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*]\s+/, ""));
        index += 1;
      }
      output.push(renderList(items, false, currentFile));
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+\.\s+/, ""));
        index += 1;
      }
      output.push(renderList(items, true, currentFile));
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    output.push(`<p>${inline(paragraph.join(" "), currentFile)}</p>`);
  }

  return output.join("\n");
}

function pageName(fileName) {
  return fileName.replace(/\.md$/, ".html");
}

function readPages() {
  return fs
    .readdirSync(docsDir)
    .filter((name) => name.endsWith(".md"))
    .sort((a, b) => {
      if (a === "index.md") return -1;
      if (b === "index.md") return 1;
      return a.localeCompare(b);
    })
    .map((fileName) => {
      const markdown = fs.readFileSync(path.join(docsDir, fileName), "utf8");
      const titleMatch = markdown.match(/^#\s+(.+)$/m);
      return {
        fileName,
        href: pageName(fileName),
        title: titleMatch ? plainText(titleMatch[1]) : fileName,
        markdown,
      };
    });
}

const styles = `:root {
  color-scheme: light;
  --ink: #25302a;
  --muted: #5d6b63;
  --paper: #fbf8f1;
  --panel: #f2ecdf;
  --line: #d8cfbd;
  --accent: #2f5d46;
  --accent-2: #9b4a2f;
  --focus: #b45309;
}

* { box-sizing: border-box; }

html { scroll-behavior: smooth; }

body {
  margin: 0;
  background: var(--paper);
  color: var(--ink);
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
  font-size: 1.08rem;
  line-height: 1.72;
}

a { color: var(--accent); text-underline-offset: 0.18em; }
a:hover { color: var(--accent-2); }
a:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }

.skip {
  position: absolute;
  left: -999px;
  top: 0;
  background: var(--ink);
  color: var(--paper);
  padding: 0.6rem 1rem;
  z-index: 10;
}
.skip:focus { left: 1rem; top: 1rem; }

.wrap { width: min(74rem, 100% - 2.5rem); margin-inline: auto; }

.site-header {
  background: linear-gradient(180deg, #e8f0e5, #f2ecdf);
  border-bottom: 1px solid var(--line);
  padding: 1.6rem 0 1.1rem;
}

.brand {
  display: inline-block;
  color: var(--ink);
  font-size: clamp(1.35rem, 2.5vw, 2rem);
  font-weight: 700;
  letter-spacing: -0.01em;
  text-decoration: none;
}

.tagline { margin: 0.2rem 0 1rem; color: var(--muted); font-style: italic; }

nav[aria-label="Chapters"] {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.8rem;
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 0.92rem;
}

nav[aria-label="Chapters"] a {
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 0.28rem 0.7rem;
  text-decoration: none;
  background: rgba(255, 255, 255, 0.48);
}

nav[aria-label="Chapters"] a[aria-current="page"] {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

main.wrap { padding: 2.4rem 0 3rem; }

article.doc {
  background: #fffdf8;
  border: 1px solid var(--line);
  border-radius: 1rem;
  box-shadow: 0 0.4rem 1.4rem rgba(59, 47, 30, 0.06);
  padding: clamp(1.3rem, 4vw, 3.2rem);
}

article.doc h1 {
  margin-top: 0;
  font-size: clamp(2rem, 5vw, 3.2rem);
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: #213d2d;
}

article.doc h2 {
  margin-top: 2.6rem;
  padding-top: 1rem;
  border-top: 1px solid var(--line);
  font-size: clamp(1.4rem, 3vw, 1.9rem);
  line-height: 1.2;
  color: #2c4937;
}

article.doc h3 { margin-top: 1.9rem; font-size: 1.22rem; color: #31513d; }
article.doc h4 { margin-top: 1.5rem; font-size: 1.06rem; }

article.doc p, article.doc li { max-width: 72ch; }
article.doc ul, article.doc ol { padding-left: 1.5rem; }
article.doc li { margin: 0.28rem 0; }

article.doc blockquote {
  margin: 1.4rem 0;
  padding: 0.85rem 1.1rem;
  border-left: 0.3rem solid var(--accent);
  background: var(--panel);
  border-radius: 0 0.5rem 0.5rem 0;
  color: #33443a;
}

article.doc blockquote p { margin: 0; }

article.doc code {
  background: #efe8d9;
  border: 1px solid #ded4c0;
  border-radius: 0.28rem;
  padding: 0.05em 0.28em;
  font-size: 0.9em;
}

article.doc pre {
  overflow-x: auto;
  background: #23342b;
  color: #f7f1e5;
  padding: 1rem;
  border-radius: 0.6rem;
}

article.doc pre code { background: none; border: 0; padding: 0; color: inherit; }

article.doc hr { margin: 2.2rem 0; border: 0; border-top: 1px solid var(--line); }

.table-wrap { overflow-x: auto; margin: 1.4rem 0; }

table { border-collapse: collapse; width: 100%; font-size: 0.98rem; }
th, td { border: 1px solid var(--line); padding: 0.5rem 0.65rem; text-align: left; vertical-align: top; }
th { background: var(--panel); }

.checkbox { font-family: ui-sans-serif, system-ui, sans-serif; color: var(--accent); font-size: 1.1em; }

.print-button {
  display: inline-block;
  margin: 0 0 1.2rem;
  border: 1px solid var(--accent);
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  padding: 0.55rem 1rem;
  font: inherit;
  font-family: ui-sans-serif, system-ui, sans-serif;
  font-size: 0.95rem;
  cursor: pointer;
}
.print-button:hover { background: #244a37; }

.site-footer {
  border-top: 1px solid var(--line);
  padding: 1.4rem 0 2.2rem;
  color: var(--muted);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 0.88rem;
}
.site-footer p { margin: 0.2rem 0; }

@media (max-width: 600px) {
  body { font-size: 1rem; }
  .wrap { width: min(100% - 1.2rem, 74rem); }
  article.doc { border-radius: 0.6rem; }
}
`;

const printStyles = `@media print {
  :root { --paper: #fff; --ink: #000; }
  body { background: #fff; color: #000; font-size: 11pt; line-height: 1.45; }
  .site-header, .site-footer, .skip, .print-button { display: none !important; }
  main.wrap { width: 100%; padding: 0; }
  article.doc {
    border: 0;
    box-shadow: none;
    border-radius: 0;
    padding: 0;
    background: #fff;
  }
  article.doc h1 { font-size: 22pt; }
  article.doc h2 { font-size: 15pt; page-break-after: avoid; border-top: 0; padding-top: 0; margin-top: 1.4rem; }
  article.doc h3 { font-size: 12pt; page-break-after: avoid; }
  article.doc p, article.doc li { max-width: none; }
  a { color: #000; text-decoration: underline; }
  .checkbox { color: #000; }
  article.doc blockquote { background: transparent; border-left: 2pt solid #000; }
  table, th, td { border-color: #000; }
  th { background: #eee; }
  article.doc pre { background: #f2f2f2; color: #000; border: 1px solid #999; }
  article.doc pre code { color: #000; }
  a[href^="http"]::after { content: " (" attr(href) ")"; font-size: 8pt; }
  h2, h3 { break-after: avoid; }
  table, blockquote, pre { break-inside: avoid; }
}
`;

function pageTemplate({ page, pages, body }) {
  const nav = [
    `<a href="index.html"${page.href === "index.html" ? ' aria-current="page"' : ""}>Home</a>`,
    ...pages
      .filter((item) => item.href !== "index.html")
      .map(
        (item) =>
          `<a href="${item.href}"${page.href === item.href ? ' aria-current="page"' : ""}>${escapeHtml(
            item.title,
          )}</a>`,
      ),
  ].join("\n");

  const printButton = page.fileName.startsWith("07-")
    ? '<button class="print-button" type="button" onclick="window.print()">Print this page</button>'
    : "";

  const documentTitle =
    page.href === "index.html"
      ? page.title
      : `${page.title} | The Backyard Birder's AI Field Companion`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(documentTitle)}</title>
<meta name="description" content="A beginner-friendly, local-first manual for AI-assisted bird identification, birdsong practice, observation logs, and eBird verification.">
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="print.css" media="print">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="index.html">The Backyard Birder's AI Field Companion</a>
    <p class="tagline">Observe first. Record second. Verify before you publish.</p>
    <nav aria-label="Chapters">
${nav}
    </nav>
  </div>
</header>
<main id="main" class="wrap">
${printButton}
<article class="doc">
${body}
</article>
</main>
<footer class="site-footer">
  <div class="wrap">
    <p>Copyright (c) 2026 Asdale Dynamics, LLC. MIT licensed.</p>
    <p>Independent educational manual. Not affiliated with eBird, Merlin, BirdNET, or Cornell Lab of Ornithology.</p>
  </div>
</footer>
</body>
</html>
`;
}

function build() {
  const pages = readPages();
  fs.mkdirSync(siteDir, { recursive: true });
  fs.writeFileSync(path.join(siteDir, "styles.css"), styles, "utf8");
  fs.writeFileSync(path.join(siteDir, "print.css"), printStyles, "utf8");

  for (const page of pages) {
    const body = markdownToHtml(page.markdown, page.fileName);
    fs.writeFileSync(path.join(siteDir, page.href), pageTemplate({ page, pages, body }), "utf8");
  }

  return pages.map((page) => page.href);
}

if (require.main === module) {
  const written = build();
  process.stdout.write(`Built ${written.length} pages in site/\n`);
  for (const file of written) {
    process.stdout.write(`  site/${file}\n`);
  }
}

module.exports = { build, markdownToHtml, plainText, slugify, rewriteHref };
