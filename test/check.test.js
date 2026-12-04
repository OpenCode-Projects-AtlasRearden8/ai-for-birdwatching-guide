const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { runChecks, wordCount } = require("../scripts/check");
const { markdownToHtml, rewriteHref, slugify } = require("../scripts/build-site");

test("the full content and site gate passes", () => {
  const { errors, stats } = runChecks();
  assert.deepEqual(errors, []);
  assert.ok(stats.chapters >= 3, "expected at least three chapters");
  assert.ok(stats.substantialDocs >= 3, "expected at least three 3000+ word chapters");
  assert.ok(stats.totalWords >= 12000, "expected a substantive total word count");
  assert.ok(stats.generatedPages >= 3, "expected at least three generated site pages");
  assert.equal(stats.ideaFields, 5, "idea.md should have all five demand fields");
  assert.equal(stats.ideaVerdict, "VERDICT: BUILD");
});

test("idea.md keeps each demand field on its own labeled line", () => {
  const idea = fs.readFileSync(path.join(__dirname, "..", "idea.md"), "utf8");
  const lines = idea.trim().split(/\r?\n/);
  assert.equal(lines.length, 6);
  const labels = ["Problem:", "Who:", "Today:", "Alternatives:", "Why this wins:"];
  labels.forEach((label, index) => {
    assert.ok(lines[index].startsWith(label + " "), `${label} should start line ${index + 1}`);
    assert.ok(lines[index].slice(label.length).trim().length >= 20, `${label} should be specific`);
  });
  assert.equal(lines[5], "VERDICT: BUILD");
});

test("the four main chapters clear the 3000-word bar", () => {
  const names = [
    "02-ai-assisted-id.md",
    "03-birdsong-practice.md",
    "05-observation-logs.md",
    "06-verifying-sightings.md",
  ];
  for (const name of names) {
    const markdown = fs.readFileSync(path.join(__dirname, "..", "docs", name), "utf8");
    assert.ok(wordCount(markdown) >= 3000, `${name} should have 3000+ words`);
  }
});

test("markdown links are rewritten to local html pages", () => {
  assert.equal(rewriteHref("02-ai-assisted-id.md"), "02-ai-assisted-id.html");
  assert.equal(rewriteHref("02-ai-assisted-id.md#drills"), "02-ai-assisted-id.html#drills");
  assert.equal(rewriteHref("https://ebird.org"), "https://ebird.org");
});

test("the converter renders headings, links, lists, checkboxes, and tables", () => {
  const html = markdownToHtml(
    [
      "# A Title",
      "",
      "A [link](02-ai-assisted-id.md) and **bold** text.",
      "",
      "- [ ] one task",
      "- [x] another task",
      "",
      "| A | B |",
      "| --- | --- |",
      "| 1 | 2 |",
    ].join("\n"),
    "index.md",
  );

  assert.match(html, /<h1 id="a-title">A Title<\/h1>/);
  assert.match(html, /href="02-ai-assisted-id.html"/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /\u2610/);
  assert.match(html, /\u2611/);
  assert.match(html, /<table>/);
  assert.match(html, /<td>1<\/td>/);
});

test("heading ids are stable and readable", () => {
  assert.equal(slugify("AI-Assisted Identification Without Overclaiming"), "ai-assisted-identification-without-overclaiming");
  assert.equal(slugify("What reviewers look for"), "what-reviewers-look-for");
});

test("the generated site includes navigation, footer credit, and printable checkboxes", () => {
  const siteDir = path.join(__dirname, "..", "site");
  const index = fs.readFileSync(path.join(siteDir, "index.html"), "utf8");
  const checklists = fs.readFileSync(path.join(siteDir, "07-printable-checklists.html"), "utf8");

  assert.match(index, /The Backyard Birder's AI Field Companion/);
  assert.match(index, /Copyright \(c\) 2026 Asdale Dynamics, LLC/);
  assert.match(index, /aria-label="Chapters"/);
  assert.match(checklists, /Print this page/);
  assert.match(checklists, /\u2610/);
});
