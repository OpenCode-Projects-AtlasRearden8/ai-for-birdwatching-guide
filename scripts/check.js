const fs = require("node:fs");
const path = require("node:path");
const { build } = require("./build-site");

const root = path.resolve(__dirname, "..");
const docsDir = path.join(root, "docs");
const siteDir = path.join(root, "site");

const requiredCopyright = "Copyright (c) 2026 Asdale Dynamics, LLC";

function wordCount(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .split(/\s+/)
    .filter((token) => /[A-Za-z0-9]/.test(token)).length;
}

function docFiles() {
  return fs
    .readdirSync(docsDir)
    .filter((name) => name.endsWith(".md"))
    .sort();
}

function checkLocalMarkdownLinks(errors) {
  const files = [path.join(root, "README.md"), ...docFiles().map((name) => path.join(docsDir, name))];

  for (const file of files) {
    if (!fs.existsSync(file)) {
      errors.push(`Missing required file: ${path.relative(root, file)}`);
      continue;
    }
    const text = fs.readFileSync(file, "utf8");
    const linkPattern = /\[[^\]]+\]\(([^)]+)\)/g;
    let match;
    while ((match = linkPattern.exec(text)) !== null) {
      const href = match[1].trim();
      if (/^(https?:|mailto:|tel:)/i.test(href) || href.startsWith("#")) {
        continue;
      }
      const targetPart = href.split("#")[0];
      if (!targetPart) {
        continue;
      }
      const target = path.resolve(path.dirname(file), targetPart);
      if (!fs.existsSync(target)) {
        errors.push(
          `Broken local link in ${path.relative(root, file)}: ${href} -> ${path.relative(root, target)}`,
        );
      }
    }
  }
}

function checkSiteLinks(errors) {
  if (!fs.existsSync(siteDir)) {
    errors.push("Missing site directory after build.");
    return;
  }
  const htmlFiles = fs.readdirSync(siteDir).filter((name) => name.endsWith(".html"));
  if (htmlFiles.length < 3) {
    errors.push(`Expected at least 3 generated HTML pages, found ${htmlFiles.length}.`);
  }

  for (const name of htmlFiles) {
    const text = fs.readFileSync(path.join(siteDir, name), "utf8");
    const linkPattern = /(?:href|src)="([^"]+)"/g;
    let match;
    while ((match = linkPattern.exec(text)) !== null) {
      const href = match[1].trim();
      if (
        /^(https?:|mailto:|tel:|data:)/i.test(href) ||
        href.startsWith("#") ||
        href.startsWith("javascript:")
      ) {
        continue;
      }
      const targetPart = href.split("#")[0];
      if (!targetPart) {
        continue;
      }
      const target = path.resolve(siteDir, targetPart);
      if (!fs.existsSync(target)) {
        errors.push(`Broken site link in site/${name}: ${href}`);
      }
    }
  }

  const checklistFile = path.join(siteDir, "07-printable-checklists.html");
  if (fs.existsSync(checklistFile)) {
    const checklist = fs.readFileSync(checklistFile, "utf8");
    if (!checklist.includes("Print this page")) {
      errors.push("Printable checklist page is missing the print button.");
    }
    if (!checklist.includes("\u2610")) {
      errors.push("Printable checklist page is missing rendered checkboxes.");
    }
  } else {
    errors.push("Missing generated printable checklist page.");
  }
}


function checkIdea(errors, stats) {
  const ideaFile = path.join(root, "idea.md");
  if (!fs.existsSync(ideaFile)) {
    errors.push("Missing idea.md quality-gate file.");
    return;
  }
  const lines = fs
    .readFileSync(ideaFile, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const labels = ["Problem", "Who", "Today", "Alternatives", "Why this wins"];
  let filled = 0;

  if (lines.length !== labels.length + 1) {
    errors.push(`idea.md should contain exactly ${labels.length + 1} non-empty lines, found ${lines.length}.`);
  }

  labels.forEach((label, index) => {
    const line = lines[index] || "";
    const prefix = `${label}: `;
    if (!line.startsWith(prefix)) {
      errors.push(`idea.md line ${index + 1} must start with "${prefix}".`);
      return;
    }
    const value = line.slice(prefix.length).trim();
    if (value.length < 20) {
      errors.push(`idea.md field "${label}" needs a specific, filled value.`);
      return;
    }
    filled += 1;
  });

  const verdictLine = lines[labels.length] || "";
  if (verdictLine !== "VERDICT: BUILD") {
    errors.push('idea.md last line must be exactly "VERDICT: BUILD".');
  }

  stats.ideaFields = filled;
  stats.ideaVerdict = verdictLine;
  if (filled !== labels.length) {
    errors.push(`idea.md demand check requires all ${labels.length} fields filled; found ${filled}.`);
  }
}

function runChecks() {
  const errors = [];
  const stats = {};

  if (!fs.existsSync(docsDir)) {
    return { errors: ["Missing docs/ directory."], stats };
  }

  const files = docFiles();
  const nonIndex = files.filter((name) => name !== "index.md");
  const counts = nonIndex.map((name) => ({
    name,
    words: wordCount(fs.readFileSync(path.join(docsDir, name), "utf8")),
  }));

  stats.docs = files.length;
  stats.chapters = nonIndex.length;
  stats.totalWords = counts.reduce((sum, item) => sum + item.words, 0);
  stats.substantialDocs = counts.filter((item) => item.words >= 3000).length;
  stats.wordCounts = counts;

  if (nonIndex.length < 3) {
    errors.push(`Expected at least 3 chapters, found ${nonIndex.length}.`);
  }
  if (stats.substantialDocs < 3) {
    errors.push(
      `Expected at least 3 chapters with 3000+ words, found ${stats.substantialDocs}: ${counts
        .map((item) => `${item.name}=${item.words}`)
        .join(", ")}`,
    );
  }

  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
  if (!/^## Usage$/m.test(readme)) {
    errors.push("README.md is missing a Usage section.");
  }
  for (const command of ["npm test", "npm run check", "npm run build", "python3 -m http.server"]) {
    if (!readme.includes(command)) {
      errors.push(`README.md Usage section is missing command: ${command}`);
    }
  }
  if (!readme.includes("Asdale Dynamics, LLC")) {
    errors.push("README.md is missing the Asdale Dynamics, LLC credit.");
  }

  const license = fs.readFileSync(path.join(root, "LICENSE"), "utf8");
  if (!license.includes(requiredCopyright)) {
    errors.push(`LICENSE is missing the exact copyright line: ${requiredCopyright}`);
  }

  checkIdea(errors, stats);
  checkLocalMarkdownLinks(errors);

  const markerWords = ["TO" + "DO", "FIX" + "ME", "T" + "BD"];
  const forbidden = new RegExp(`\\b(${markerWords.join("|")})\\b|${["lorem", "ipsum"].join(" ")}`, "i");
  const textFiles = [
    path.join(root, "README.md"),
    path.join(root, "idea.md"),
    ...files.map((name) => path.join(docsDir, name)),
    path.join(root, "scripts", "build-site.js"),
    path.join(root, "test", "check.test.js"),
  ];
  for (const file of textFiles) {
    if (!fs.existsSync(file)) {
      continue;
    }
    const text = fs.readFileSync(file, "utf8");
    if (forbidden.test(text)) {
      errors.push(`Unfinished-content marker found in ${path.relative(root, file)}.`);
    }
  }

  try {
    const built = build();
    stats.generatedPages = built.length;
    if (built.length < 3) {
      errors.push("Site build produced fewer than 3 pages.");
    }
  } catch (error) {
    errors.push(`Site build failed: ${error.message}`);
  }

  checkSiteLinks(errors);

  return { errors, stats };
}

if (require.main === module) {
  const { errors, stats } = runChecks();
  process.stdout.write("Content check\n");
  process.stdout.write(`  idea fields filled: ${stats.ideaFields || 0}/5 (${stats.ideaVerdict || "missing"})\n`);
  process.stdout.write(`  chapters: ${stats.chapters}\n`);
  process.stdout.write(`  total words: ${stats.totalWords}\n`);
  process.stdout.write(`  chapters with 3000+ words: ${stats.substantialDocs}\n`);
  process.stdout.write(`  generated pages: ${stats.generatedPages || 0}\n`);
  if (errors.length > 0) {
    process.stdout.write("\nFailures:\n");
    for (const error of errors) {
      process.stdout.write(`  - ${error}\n`);
    }
    process.exitCode = 1;
  } else {
    process.stdout.write("\nAll checks passed.\n");
  }
}

module.exports = { runChecks, wordCount };
