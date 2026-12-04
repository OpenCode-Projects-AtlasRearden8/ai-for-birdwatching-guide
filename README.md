# The Backyard Birder's AI Field Companion

A substantive, beginner-friendly manual for backyard birdwatchers and local club members who juggle field guides, eBird checklists, and conflicting identification apps. It covers AI-assisted ID, birdsong practice, trip planning, observation logs, and verification with eBird, Merlin, and local experts. Includes printable checklists and no-overclaim drills in warm plain English.

Published by **Asdale Dynamics, LLC**. Copyright (c) 2026 Asdale Dynamics, LLC.

## Who this is for

- Backyard birders who want to identify birds without pretending to be certain.
- Club members who keep eBird checklists and want to improve data quality.
- Beginners who feel overwhelmed by field guides, apps, and conflicting advice.
- Anyone who wants a calm, repeatable birding practice with less screen time and better notes.

## What is inside

| Chapter | What it helps you do |
| --- | --- |
| [Getting started](docs/01-getting-started.md) | Build a simple observe-record-check loop and a home patch. |
| [AI-assisted ID](docs/02-ai-assisted-id.md) | Use Merlin, BirdNET, and field guides without overclaiming. |
| [Birdsong practice](docs/03-birdsong-practice.md) | Train your ears with sound maps, recordings, and active recall. |
| [Trip planning](docs/04-trip-planning.md) | Use eBird hotspots and bar charts to plan a realistic outing. |
| [Observation logs](docs/05-observation-logs.md) | Keep field notes and eBird comments that teach you something. |
| [Verifying sightings](docs/06-verifying-sightings.md) | Work with reviewers, experts, and rare-bird protocol. |
| [Printable checklists](docs/07-printable-checklists.md) | Print field sheets, drills, and review pages. |

The manual also has a static HTML site generated from the Markdown chapters. The printable checklist chapter has print-friendly styling.

## Usage

Requirements: Node.js 18 or newer. There are no npm dependencies to install. Python 3 is optional, for serving the site locally.

Clone or enter the project folder, then run the commands below from the project root.

```bash
# Run the offline automated tests
npm test

# Run the content and link checks directly
npm run check

# Build the static HTML site from docs/
npm run build

# Serve the built site at http://localhost:8080
python3 -m http.server 8080 -d site
```

You can also open `site/index.html` directly in a browser after building. The generated pages use relative links, so the site works offline from the local file system.

### Editing workflow

There is no Makefile and no build step for the Markdown chapters. Edit files in `docs/`, run `npm run build`, and commit the regenerated `site/` pages.

### Verify the project

```bash
npm test && npm run check && npm run build
```

The test suite checks that:

- At least three chapters have 3,000 or more words.
- Local Markdown links resolve to real files.
- The README has a Usage section with runnable commands.
- The LICENSE contains the required copyright line.
- The site builds and every generated page has working local links.
- Forbidden unfinished-content markers are absent.

## Project layout

```text
.
├── docs/                  # Source manual in Markdown
├── site/                  # Generated static HTML site
│   ├── index.html
│   ├── 01-getting-started.html
│   ├── 02-ai-assisted-id.html
│   ├── 03-birdsong-practice.html
│   ├── 04-trip-planning.html
│   ├── 05-observation-logs.html
│   ├── 06-verifying-sightings.html
│   ├── 07-printable-checklists.html
│   ├── print.css
│   └── styles.css
├── scripts/
│   ├── build-site.js      # Minimal offline Markdown-to-HTML builder
│   └── check.js           # Content, word-count, and link checks
├── test/
│   └── check.test.js      # node:test suite
├── idea.md                # Product rationale and quality-gate verdict
├── README.md
├── LICENSE
└── STATUS.md
```

## Editorial principles

- Observe first, record second, ask the machine third, verify fourth.
- Treat app suggestions as hypotheses, not verdicts.
- Use broader categories when the evidence is weak.
- Protect sensitive locations and never use playback for rare or nesting birds.
- Credit local experts and reviewers for their time.
- Keep the language warm, plain, and free of condescension.

## Accuracy and affiliation

This is an independent educational manual. It is not affiliated with or endorsed by eBird, Merlin, Cornell Lab of Ornithology, BirdNET, or any local birding club. Product names are used for identification and education only. Bird identification is inherently uncertain; always follow local guidance and your own observations.

## License

MIT License. See [LICENSE](LICENSE).

Copyright (c) 2026 **Asdale Dynamics, LLC**.
