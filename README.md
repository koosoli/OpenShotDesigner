# Open Shot Designer

English | [简体中文](README.zh-CN.md)

<div align="center">

<img src="logo/big.png" alt="Open Shot Designer" width="340" />

**Plan the shot. Coordinate the production. Keep the story connected.**

[Try the live app](https://koosoli.github.io/OpenShotDesigner/) · [Feature reference](docs/feature-reference.md) · [Changelog](CHANGELOG.md)

[![Version](https://img.shields.io/badge/version-1.28.0-5252cc)](CHANGELOG.md)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Try_it_now-00C853)](https://koosoli.github.io/OpenShotDesigner/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-support-ffdd00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/koosoli)
[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/koosoli)

</div>

Open Shot Designer is a free, open-source, local-first production planning suite. Block a scene, design camera coverage, schedule the shoot and carry the plan through to the set and edit. It runs in your browser, with no account or server required for standalone work.

A screenplay is **optional**. Use the same tools for film, documentaries, commercials, music videos, interviews, concerts, broadcast, live events, photo shoots or technical floor plans. Workspaces can be used independently and connected when useful.

![Full-screen floor plan and camera blocking](docs/screenshots/workspace-floor-plan.png)

## One production, connected workspaces

A camera on the floor plan can be the same shot in the shot list, storyboard and lined script. Schedule scenes, setups or shots; derive equipment and day needs from the plan; and log what was actually shot against it. Changes flow through related views without requiring every department to use every tool.

### Plan and visualize the shot

Build scaled **floor plans** with cameras, talent, lighting, scenery and movement paths. Animate blocking, preview the scene in **Live 3D**, and use the virtual camera viewfinder to explore framing and capture storyboard images. The lighting simulation is a qualitative preview, not a calibrated exposure calculation. [3D preview details](docs/scene-lighting-and-print.md)

![Full-screen Live 3D view with simulated lighting enabled](docs/screenshots/workspace-live-3d.png)

![Camera viewfinder with simulated lighting enabled](docs/screenshots/viewfinder-lighting-current.png)

The **shot list** and **storyboard** give the same coverage a production-table or visual treatment. Storyboards can include artwork, device-camera photos and viewfinder captures, including frames for camera moves.

![Full-page shot list workspace](docs/screenshots/workspace-shot-list.png)

![Full-page storyboard workspace](docs/screenshots/workspace-storyboard.png)

### Write, break down and line a script

Write or import a screenplay, create lined coverage, and connect shots to the floor plan. The script workspace also includes an A/V script, scene breakdowns, revisions, sides and reports. Fountain and Final Draft workflows are supported; see the [writing and format guide](docs/scriptcraft-writing-ports-2026-10-30.md).

![Full-page screenplay editor](docs/screenshots/workspace-screenplay.png)

![Full-page lined script workspace](docs/screenshots/workspace-script.png)

### Schedule and prepare the shoot

Arrange scenes, setups and shots on the **stripboard**, with day totals, meal and move banners and conflict warnings. Move from there to call sheets, a production timeline, one-liners, day out of days, coverage and daily reports. Crew, cast and locations feed the paperwork; budget and day-needs views bring together rates, scheduled people and equipment. Record actual spending and compare it with estimates.

![Full-page production schedule workspace](docs/screenshots/workspace-schedule.png)

![Production timeline across prep, shoot and post](docs/screenshots/workspace-production-timeline.png)

![Full-page call sheet workspace](docs/screenshots/workspace-call-sheet.png)

![Full-page production budget workspace](docs/screenshots/workspace-budget.png)

For live events and broadcast, build a **run of show** with timed cues, segments and department notes, and use the coverage matrix to plan camera responsibilities.

### Take the plan onto set and into the edit

The **continuity log** tracks takes against planned shots and highlights missing coverage. Log pickups and actual camera settings, then export clip metadata for DaVinci Resolve or Avid. Resolve matches by file name, so reconcile the log with the camera card listing before importing. A continuity binder holds scene-by-scene wardrobe, hair, makeup and prop notes with photos and flags potential inconsistencies. The on-set view puts shot progress and take controls at hand. [Resolve workflow](docs/feature-reference.md#straight-into-davinci-resolve)

![Full-page continuity workspace](docs/screenshots/workspace-continuity.png)

### Plan the technical production

Build equipment manifests from the plan and work with fixture data, DMX patching, cable routes, rigging and power distribution. The **Technical connections** workspace maps broadcast, AV and IT signal flow and derives patch lists from the diagrams. Unknown technical values remain unknown; power and rigging calculations are planning aids, not engineering or safety certification. Locations, logistics, mood boards and tasks round out the production office.

![Full-page equipment workspace](docs/screenshots/workspace-gear.png)

The **task board** keeps production work visible by status, assignee, due date and priority.

![Full-page production task board](docs/screenshots/workspace-tasks.png)

### Build and export the production folder

The **Export & Print Studio** assembles an entire production folder from live project data: blueprints, shot lists, storyboards, call sheets, schedules, technical reports and more. Drag sections into order, preview the complete folder, then **reorder or remove individual pages**. Set page orientation and scale, add a cover, table of contents and page numbers, and download or print the result as a PDF.

Bring in outside PDFs, Word documents and JSON Canvas boards, or merge selected PDF pages into the folder. Word content reflows and Canvas links appear as labels; use a PDF when exact original layout matters. Export individual documents or a production pack, and save an `.osd` package with media to move the project and folder layout between devices. [Production dossier workflow](docs/feature-reference.md#assemble-and-print-a-production-dossier)

![Export and Print Studio showing the production folder and individual page ordering](docs/screenshots/workspace-export-studio.png)

### Collaborate when you need to

Optional live collaboration synchronizes shared production data; images and file attachments remain local. Standalone use remains available without collaboration. [Collaboration scope and limits](docs/collaboration-production-sync-2026-10-31.md)

For the full set of workspaces, capabilities and workflow details, see the [feature reference](docs/feature-reference.md). The screenshots above use the bundled example production; choose **Start with the example scenes** when creating a project.

---

## Usage

1. **Create or open a project** from the dashboard (the grid button in the top bar) — it opens automatically the first time you run the app.
2. **Choose the active scene** from the scene list, or add a new one.
3. **Optionally import your screenplay** in the Script tab (`.fountain`, `.fdx`, `.txt`, or paste it) — it is reformatted into standard screenplay layout.
4. **Add a room** — draw a floor plan outline or drop a reference image.
5. **Line the script** — highlight the text a shot covers and press **Make Shot**; a camera lands on the floor plan and a lining line appears next to the text. Use **Line existing shot…** to attach a shot you already created.
6. **Block the scene** — drag elements, resize/rotate them, and add waypoints to plan moves.
7. **Refine the coverage** — drag a lining's handles to extend it, add a squiggle where the subject is out of frame, and mark shots that continue onto the next page.
8. **Fill the board** — drop artwork on the frames, or open the viewfinder and shoot them with your camera on the recce.
9. **Build the crew** — add people on the Crew tab and assign the key roles; Director and DP flow straight into every export.
10. **Schedule it** — drag scenes, setups or shots onto shooting days in the Schedule tab, then fill in each day's call sheet.
11. **Price it** — give people their rates on the Crew tab and the gear its rates on the Budget tab; the days come from the schedule you just built.
12. **Polish & present** — tweak display settings, then export the lined script, storyboard, blueprint PNG, PDF, CSV, or the complete package for your crew.

New to it? **Templates → Fill empty modules with examples** loads a worked example production into whatever the current project is still missing — crew, shooting days, call sheets, locations, tasks, mood board, rigging and power. It only fills what is empty and never touches anything you have already made.

## Lining a script — quick reference

| Action | How |
| --- | --- |
| Make a shot from the script | Select any text (a word to several speeches) → **Make Shot** |
| Line a shot that already exists | Script icon on the shot in the shot list, or **Line existing shot…** in the selection bar |
| Select on touch | Tap the first line, tap the last line |
| Extend / shorten a lining | Select the lining, drag the round handle at either end (or **Extend to selection**) |
| Mark out-of-frame | Select the lining, highlight the stretch → **Squiggle selection** |
| Continue onto the next page | Select the lining → **Continues next page** (adds the arrowhead) |
| Describe the shot on the line | Type in the lining's description field, or set the shot's framing note |
| Remove a lining | Hover the lining → trash icon (removes the shot too), or **Unline** to keep the shot |

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `?` | Toggle the keyboard shortcuts overlay |
| `Ctrl/⌘ + Z` | Undo |
| `Ctrl/⌘ + Shift + Z` | Redo |
| `Delete` / `Backspace` | Delete selected element |
| `Ctrl/⌘ + D` | Duplicate selected element(s) |
| `R` | Rotate (per selected waypoint) |
| `Shift + Space` | Quick asset search |
| `Space` / `Enter` | Shutter, while the viewfinder's live camera is running |
| `Esc` | Deselect / close overlays |

## Export Formats

| Format | What you get |
| --- | --- |
| **Lined script** | The screenplay with every scene's linings, shot bubbles, and descriptions, scene numbers in both margins and an optional title page. Prints the **lined portions only** by default (with `⋯` where material is skipped) — switch to "Full screenplay" for the whole script |
| **Storyboard** | Contact sheet of the scene's frames in board order, with shot number, camera, description, and blank frames where there is no art yet |
| **Equipment manifest** | Scene or all-scenes master truck package — print sheet (PDF) or CSV/Excel spreadsheet |
| **PNG** | High-resolution blueprint render (1×/2×/3×) with a title block carrying your production logo |
| **Print view (PDF)** | Page-ready layout — print or "Save as PDF" from your browser |
| **CSV** | Shot list spreadsheet (per scene, or all scenes in one file), or the AV script as a spreadsheet |
| **AV script** | The two-column video/audio sheet on its own, with shot count and running time |
| **Call sheet** | Per-day sheet with crew call, locations and their maps, the schedule grouped by scene heading, cast, transport & pick-ups, weather, safety and a next-day look-ahead |
| **Budget** | Print sheet with above/below-the-line totals, every category, VAT by rate and the unpriced list — or a CSV spreadsheet |
| **Stripboard / calendar / coverage** | The schedule as an AD board, a calendar, or the multi-camera coverage grid |
| **Script reports** | Breakdown by scene, character and location, plus a day-out-of-days |
| **Sides** | Per-day or per-selection sides in Courier, filterable by character |
| **Contact list** | Departments, cast list and accommodation table |
| **DMX patch** | Universe patch sheet with modes, start/end addresses and footprints |
| **Continuity / Resolve metadata** | The take log as a **DaVinci Resolve metadata CSV** (Media Pool → right-click → Import Metadata…) — byte-identical headers, CRLF, no BOM — plus a printable continuity report and wrap checklist |
| **Complete package** | Everything above that has data, in one print job |
| **JSON** | Full project backup — import to restore or share |
| **Google Drive** | Save `.osd` projects to Drive and open them again from the project dashboard (sign in with Google; needs internet, everything else stays offline) |
| **Nextcloud / WebDAV** | Save and open `.osd` projects on your own Nextcloud/WebDAV server from the project dashboard (server address + app password; needs internet) |
| **Sharing through the cloud** | A project opened from Drive or Nextcloud saves back to the same file. If someone else saved it in the meantime, the two versions are merged: changes on either side are kept and only a value you both changed differently is put to you, item by item |
| **Schedule CSV import** | Schedule → Import CSV: one-liner or stripboard exports from other tools or a spreadsheet; scene numbers are matched to the screenplay |
| **Final Draft tags** | Breakdown elements tagged in Final Draft's Tagger arrive with the `.fdx` import |

Projects are stored in your browser's IndexedDB (with a `localStorage` fallback) and images live in a content-addressed asset store, so **download a JSON backup** before clearing site data or moving to another machine.

## Tech Stack

- [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org)
- [Vite 6](https://vitejs.dev)
- [Tailwind CSS v4](https://tailwindcss.com)
- [lucide-react](https://lucide.dev) icons
- Zero backend — IndexedDB-first local storage in your browser (with a `localStorage` fallback); images live in a content-addressed asset store.

## Getting Started

```bash
# install dependencies
npm install

# start the dev server (http://localhost:3000)
npm run dev

# type-check, lint (ESLint) and verify source encoding
npm run lint

# run the test suite once
npm test

# production build
npm run build

# regenerate the bundled fixture snapshot in src/generated/
npm run fixtures:build

# refresh the production gallery from a fresh demo project
npm exec --no -- playwright install chromium
node scripts/capture-production-gallery.mjs

# capture additional workspace screenshots
node scripts/capture-screenshots.mjs

# preview the production build locally
npm run preview
```

> Note: the existing `node_modules` may already be present; if not, `npm install` will set everything up.

## Headless automation and MCP

Use the local CLI to inspect exported projects, list shots, check references, and apply a batch of supported edits. MCP clients can use the same operations over stdio. See [setup and examples](docs/headless-agent.md).

## Deploying to GitHub Pages

This repo includes a ready-to-use workflow (`.github/workflows/deploy.yml`). It builds the app with the correct base path and publishes it to GitHub Pages on every push to `main`.

To activate it:

1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Done — every push to `main` redeploys automatically to <https://koosoli.github.io/OpenShotDesigner/>.

## Project Structure

```
src/
├── components/
│   ├── canvas/        # Floor plan: actors, cameras, props, lighting, roads, grid, storyboard thumbs
│   ├── script/        # Screenplay parser, lined script page, script panel
│   ├── storyboard/    # Storyboard board tab
│   ├── shotlist/      # Shot list (cards + production table)
│   ├── equipment/     # Equipment manifest (spreadsheet + cards, presets, packages)
│   ├── schedule/      # Stripboard, calendar, call sheets, coverage matrix
│   ├── contacts/      # Crew, cast & contacts with key-role assignment
│   ├── budget/        # Budget, rate cards, day needs
│   ├── locations/     # Locations with a keyless OpenStreetMap picker
│   ├── tasks/         # Task board
│   ├── moodboard/     # Mood boards, collage, palette
│   ├── logistics/     # Cases, containers, packed items
│   ├── continuity/    # Take log, shooting-day checklist, Resolve metadata export
│   ├── rigging/       # Truss runs, motors, suspended loads
│   ├── power/         # Sources, circuits, per-truss load, phase balance
│   ├── reports/       # Printable call sheets, budget, stripboard, sides, breakdown, contact list
│   ├── viewfinder/    # Simulated finder + live device camera
│   ├── inspector/     # Plan & scene settings, and the selected-element inspector
│   ├── dashboard/     # Project dashboard (create / open / manage productions)
│   ├── timeline/      # Blocking playback bar
│   ├── toolbar/       # Top navbar, left tool palette, quick search
│   └── export/        # Print & export studio
├── domain/            # Business logic, framework-free and unit-tested
│   ├── people/        # Crew, cast, key production roles
│   ├── script/        # Breakdown, sides, omission, line reconciliation
│   ├── scheduling/    # Days, blocks, calendar, coverage, printable stripboard
│   ├── budget/        # Rate cards, VAT, derived budget totals
│   ├── reports/       # Call sheet, day locations, day needs, day-out-of-days
│   ├── fixtures/      # Fixture catalog, OFL adapter, custom profiles
│   ├── cable/         # Routed run length incl. device movement, signal flow
│   ├── power/         # Load, headroom, grouping, phase balance
│   ├── rigging/       # Truss loads
│   ├── continuity/    # Takes, sticky columns, file-name reconciliation, Resolve CSV
│   ├── shots/         # Shot numbering, incl. inserts that never renumber the plan
│   ├── plan/          # Group animation, freehand, visibility, speech
│   ├── migrations/    # Versioned, lossless project schema migrations
│   └── …              # locations, logistics, moodboard, tasks, assets, storage
├── context/           # Global state (project, screenplay, selection, history)
├── constants/         # Presets (framing, props, lighting, exposure)
├── utils/             # Project library, storyboard order, export helpers, image tools, breakpoints
└── types/             # Shared TypeScript types
```

Business logic lives in `src/domain/` rather than in components, every persisted
schema change ships a versioned migration with a fixture test, and missing
technical data stays `unknown` instead of being substituted with `0`.

## License

Released under the [GNU General Public License v3.0](LICENSE).

The screenplay page-break rules, dual-dialogue layout, Final Draft element
flow and the word-level draft comparison follow
[ScriptCraft](https://github.com/NoJuanNobody/scriptcraft) (MIT OR
Apache-2.0), reimplemented in TypeScript.
The extended screenplay writing tools follow the same source. Bundled Courier
Badi fonts use SIL OFL 1.1; see [third-party notices](THIRD_PARTY_NOTICES.md).

## Support

Open Shot Designer is free — if it helps your productions, consider supporting development:

- [Sponsor on GitHub](https://github.com/sponsors/koosoli)
- [Buy Me a Coffee](https://buymeacoffee.com/koosoli)

