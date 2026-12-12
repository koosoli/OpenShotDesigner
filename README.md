# Open Shot Designer

<div align="center">

<img src="public/open-shot.svg" alt="Open Shot Designer" width="112" height="112" />

[![Version](https://img.shields.io/badge/version-1.21.0-5252cc)](CHANGELOG.md)
[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/koosoli)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-support-ffdd00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/koosoli)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Try_it_now-00C853)](https://koosoli.github.io/OpenShotDesigner/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)

</div>

A free, open-source production planning suite for directors, DPs, ADs and script supervisors: **lined script**, **floor plan**, **shot list**, **storyboard** and **equipment manifest**, plus **scheduling**, **call sheets**, **crew and cast**, **budget**, **locations**, **task board**, **mood boards**, **logistics**, **rigging**, **power** and an on-set **continuity log** — all in one browser tab. Import a screenplay, line it for coverage, block the scene, plan the camera moves, shoot storyboard frames with your own camera, schedule the shoot, log the takes on the day, and export production-ready paperwork. No account, no backend — everything lives in your browser.

It follows the production through the shoot, not just up to it: the continuity page logs takes against the shots you planned and exports them as a spreadsheet **DaVinci Resolve reads as clip metadata**, so the scene, shot, lens and notes land on the footage in your edit ([details](#straight-into-davinci-resolve)).

A screenplay is optional: nothing outside the script tools requires one, so concert, broadcast, event and pure technical floor plans work the same way. Nothing is entered twice either: the budget prices the crew list and the gear on the plan against the days on the schedule, every sheet that names a location gets its address from the same link, and the continuity log starts pre-filled from the plan.

**Try it live:** <https://koosoli.github.io/OpenShotDesigner/>

**Current release:** [v1.21.0](https://github.com/koosoli/OpenShotDesigner/releases/tag/v1.21.0) · [Changelog](CHANGELOG.md)

Use **Find a workspace** to jump to a tool, pin frequently used workspaces,
or switch to **Focus** for a larger drawing or writing area.
[Explore the redesigned studio](docs/studio-layout.md)

The floor plan includes a live 3D view with orbit, pan and zoom, an optional
lighting preview, and a 3D camera viewfinder. Add a 3D snapshot to your printed
blueprint or PDF without leaving the app.

Write a cover, synopsis or note of intent in **Documents**, then build a
production dossier from reports, schedules, call sheets, Word documents,
JSON Canvas boards and outside PDFs in
**Export & Print Studio**. The project file carries the documents, attachments
and print layout together. [See the dossier workflow](#assemble-and-print-a-production-dossier)

---

## How it fits together

A shot exists in four places at once, and every view edits the same thing:

| View | What it is | How it connects |
| --- | --- | --- |
| **Script** | The screenplay, lined for coverage | Each lining *is* a shot |
| **Board** | One storyboard frame per shot | Same shots, its own frame order |
| **Shot List** | The production table / coverage cards | Same shots, its own running order |
| **Floor plan** | Cameras, actors, props, lights | Each shot's camera is a position on the plan |
| **Equipment** | Production gear manifest | Cameras, lights, props & track on the plan become line items |
| **Schedule** | Stripboard, calendar, call sheets, coverage | Scenes *and* setups are schedulable; call sheets derive from the day |
| **Crew** | Crew, cast & contacts | Key roles feed the paperwork; cast link to script characters |
| **Budget** | Rates, VAT, day needs | Crew rate cards, gear on the plan and the schedule price themselves |
| **Continuity** | The take log and the day's checklist | Takes hang off the same shots; coverage is derived from them, and the log exports as Resolve clip metadata |

Line a speech in the script and a camera lands on the floor plan, a row appears in the shot list, and a frame appears on the board. Delete that camera and all three go with it.

---

## A look around

Every screenshot below is the app running the bundled example production — the
one you get by ticking **"Start with the example scenes"**, or from
**Templates → Fill empty modules with examples** in a project you already have.
The photo-cover example uses a still rendered from the bundled scene.

### Block the scene, and the shot list writes itself

![Floor plan and shot list](docs/screenshots/floor-plan.png)

Cameras, actors, lights, props and walls on a scaled plan, with movement paths
drawn as you set them. Each camera on the plan *is* a row in the shot list — and
a lining in the script, and a frame on the board.

Open **Templates** in the drawing toolbar for a furnished **Classroom · 24 seats**.
Its desks are scaled to the actor symbols, and furniture labels are hidden on
the plan. **Shift+Space** can also find built-in templates and saved assemblies.

### Preview the scene and its lighting in 3D

![Live 3D lighting preview beside the floor plan](docs/screenshots/live-3d-lighting.png)

Open **Live 3D** to see walls, openings, actors, cameras, lights and library
assets as you build the plan. Drag to orbit, right or middle-drag to pan, and
scroll to zoom. The orbit turns the same way in every 3D view, including the
ConstructCAD frame. The dolly has track wheels; the slider has its own raised rails.

Enable **Simulate lighting** to see fixture colour, dimmer level, beam spread
and shadows cast by walls, props and actors. Light and shadow are computed per
pixel in WebGL for up to 8 lights and 12 shadow-casting walls; the caption says
when a scene is larger. Adjust ambient light and the scene's default beam tilt.
This is a qualitative preview with illustrative source heights: it does not
calculate calibrated lux, exposure or bounced light. Without WebGL, the 3D view
falls back to an unlit projection. The optional native ConstructCAD renderer
(built from `tools/constructcad-render`) draws the normal overview when it is
available. [Preview details](docs/scene-lighting-and-print.md).

#### Aim lights in 3D

![Beam handle dragged in Live 3D](docs/screenshots/live-3d-beam-aim.png)

With Simulate lighting on, select a light in the plan and an amber handle
appears at the end of its beam. Drag the handle to pan and tilt the beam. The
lamp head turns with it, and **Inspector → Beam aim** updates live. Releasing
the handle is one undo step, and the inspector still accepts exact values.
Stands stay put. Only lights on the floor plan get handles; library lighting
symbols keep the inspector controls.

#### Viewfinder lighting

![Lit viewfinder frame](docs/screenshots/viewfinder-lighting.png)

The 3D camera viewfinder has the same **Simulate lighting** option, with the
same ambient and tilt settings, so a shot can be checked through its lens. Lamps
without a stored tilt stay upright in the viewfinder model.
Pan and tilt slow down at longer focal lengths. Double-click an existing
storyboard thumbnail on the plan to reopen that frame in the viewfinder.

### Put the 3D view on paper

![3D snapshot in the print and PDF studio](docs/screenshots/print-3d-view.png)

In **Export & Print Studio → Floor Plan Blueprint → Section settings**, choose
**2D blueprint**, **3D view**, or both. The snapshot inherits the scene's Live 3D angle and lighting;
adjust its rotation and tilt or fit the whole scene in the print options.
Browser printing, the floor-plan PDF and the production pack can include this
separate image sheet alongside the 2D blueprint. It also works in the complete
package. Without WebGL, the snapshot falls back to an unlit 3D projection.

### Line the script for coverage

![Lined script](docs/screenshots/lined-script.png)

Import a screenplay, highlight what a shot covers, and the classic vertical
lining appears next to the text while a camera lands on the plan.

### Storyboard, from drawings or your own camera

![Storyboard](docs/screenshots/storyboard.png)

One frame per shot — and one per camera keyframe, so a move is boarded at its
start, each waypoint and its end. Drop artwork in, capture the virtual 3D
viewfinder with lens, distortion, tilt and simulated lighting controls, or use
the device camera on the recce. Virtual captures retain the lighting preview.

### The gear list builds itself from the plan

![Equipment manifest](docs/screenshots/equipment.png)

Every camera becomes an expandable package with the scene's actual lenses and
rig; lights carry their Kelvin, intensity and beam angle; track, props and
cables all appear automatically. Export as a truck manifest or a spreadsheet.
The compact manifest groups items by department. Unspecified camera models are
listed as **Generic camera**. Removing a row from the manifest keeps the
placement on the plan.

### Schedule it like an AD

![Stripboard scheduling](docs/screenshots/schedule.png)

A real strip board: shooting days, drag-or-tap placement from the unscheduled
pool, time estimates, meal and company-move banners, day totals and conflict
warnings. Scenes, setups *and* individual shots are all schedulable — so a
project with no screenplay schedules just as well.

### Read the whole production timeline

![Production timeline with a separate column for each shooting day](docs/screenshots/production-timeline.png)

Each calendar day has its own column. Shooting days show crew call and planned
wrap, including wraps after midnight. The print studio offers list, timeline
and month layouts, and can include several views in the same dossier.

### The AD's paperwork: one-liner, DOOD and the time report

![Day out of days](docs/screenshots/dood.png)

The schedule also reads as a **one-liner** (one line per scene, page totals at
every day break), a **day out of days** worked out from the strips (SW / W / WF /
SWF / H, travel, fittings, holidays, drop-and-pickup), and a **performers
production time report** in the SAG-AFTRA Exhibit G layout that flags meal
penalties, short meals, forced calls, overtime and minors' hours as you type.
Every report prints and exports on its own.

![Performers time report](docs/screenshots/time-report.png)

### Issue the call sheet

![Call sheet](docs/screenshots/call-sheet.png)

A live paper preview with readiness warnings: crew call, locations, scheduled
cast, weather, parking, nearest hospital, safety bulletin, transport and
per-person pick-ups, and a next-day look-ahead. The shooting schedule is grouped
under scene headings the way an AD reads it — **Sc 3 · INT. LIVING ROOM - DAY** —
with each strip's scene number and location in their own columns, and each
person's pick-up on their own row. A day that moves between two places gets a
captured map per location, each labelled with the place it shows.

And this is what comes out of the printer — the same data, laid out for paper:

![Printed call sheet](docs/screenshots/call-sheet-print.png)

### Crew, cast and the key roles

![Crew and cast](docs/screenshots/crew.png)

Assign Director, DP, 1st AD, Gaffer and the rest by role — the same fields the
scene inspector and every export read, so they cannot drift apart. Cast link to
screenplay characters, which are detected from the script automatically.
Headshots are repositioned by dragging the picture itself, and each person
carries the rate the budget prices them by.

### The budget prices itself from the schedule

![Budget](docs/screenshots/budget.png)

Every crew and cast member is a row with their rate on it — **per day**, **per
week** (pro-rated over the paid week) or a **flat fee** — and VAT on top at the
rate's own percentage or the production default. Luxembourg's 17 % is the
default, with its reduced rates and the neighbours' a pick away, and a
reverse-charged supplier or a salaried employee is simply 0 %.

Nothing is typed twice: gear on the plans is priced by rates keyed to the master
equipment list, and the numbers follow the schedule — a person costs the days
they are actually needed, a light the days its setup is on. Producers, director,
writers and principal cast sit **above the line** by role, overridable per
person. Anyone without a rate is listed and flagged, never quietly priced at
zero. Print it or export the CSV.

### Who and what each day needs

![Day needs](docs/screenshots/day-needs.png)

The production manager's morning question, answered from the schedule: per
shooting day, the scenes, the cast the day's strips resolve to, the crew, and
the gear its setups put on the plan — as cards, and as people × days and
gear × days grids.

### Power, per truss and per phase

![Power planning](docs/screenshots/power.png)

Sources, circuits and consumers with headroom, load broken down per truss run
and per distro zone, and 3-phase leg assignment with a balance readout. Unknown
wattages stay unknown — they are never counted as zero.

### Locations, on a real map

![Locations](docs/screenshots/locations.png)

Drop a pin and the address fills itself in, or geocode from the address. Keyless
OpenStreetMap, so it works in the static build with no API key.

### Mood boards and the task board

![Mood board](docs/screenshots/moodboard.png)

![Task board](docs/screenshots/tasks.png)

Boards from local files or URLs with a free-form collage and dominant-colour
palette extraction; and a kanban with due dates, priorities, checklists and crew
assignees grouped by department.

### Log the day, and tick it off

On the day the script supervisor's log and the AD's "what did we miss?" list are
the same document, so they are one page here. Log a take against a shot and the
checklist ticks itself off from the takes — nothing stores "this shot is done"
separately, so the two halves cannot disagree. At wrap it names the gaps out
loud: shots scheduled but never shot, and shots with takes but no good one.

Every field starts pre-filled with what the app already knows — the production,
the crew, the scene, the lens and camera on the plan — and you type over only
what was actually different on the day. A shot planned at 24mm but grabbed at
85mm exports as 85mm.

Nobody planned it? Log a pickup: it takes the next free number in whatever
convention the scene already uses (`1/3` → `1/4`, or `1F` → `1G`), so nothing
already on a slate is renumbered, and it is listed apart from the plan so the
shot you actually missed stays visible.

And the whole log leaves the app as clip metadata for your edit, which is the
next section.

### Straight into DaVinci Resolve

The continuity log exports a CSV that DaVinci Resolve imports as **clip
metadata** — not a report you read beside the edit, but data that lands *on* the
footage. In Resolve: **Media Pool → right-click → Import Metadata…**, pick the
file, and Resolve matches each row to a clip **by file name** and writes the
remaining 28 columns onto that clip.

So the scene, shot and take numbers, the good-take flag, the description,
comments and keywords, and the camera settings — type, FPS, shutter, ISO, white
point, lens, filter, aperture and notes — all arrive in your media pool, on the
right clips, ready to sort, filter and smart-bin by. Most of it was already in
the app from planning the shoot; the log just carries it across.

Two things make or break that import, and both fail *silently* — Resolve reports
success and attaches nothing:

- **The header names.** Resolve maps columns by header text, exactly. The
  header row this app writes is byte-identical to Resolve's own template
  (vendored at [`docs/resolve-metadata-template.csv`](docs/resolve-metadata-template.csv))
  and a test asserts it against that file, so a tidy-up can never quietly break
  the import.
- **The file names.** They are the join key, and they are the one thing nobody
  on set knows while logging — clip counters restart per card and an aborted
  take still burns a number. So they are filled *afterwards*, in a
  reconciliation pass against the card's own listing, which shows you the drift
  rather than hiding it. A log that slips by one clip would otherwise attach
  every later row to the wrong shot.

### Assemble and print a production dossier

![Production folder with individual page ordering and a table of contents preview](docs/screenshots/export.png)

In **Export & Print Studio → Production folder**, drag available sections into
the folder and arrange them in print order. Each section opens its actual PDF
pages automatically. Browse the pages, move the section, or resize it by the
corner. The placement applies to each page in the section. **Single document**
prints an individual section using the same PDF renderer.

Open **Folder formatting** to set the cover title, add a table of contents
and control continuous page numbering. The contents page follows the cover
when the cover is first. **Preview table of contents** jumps to the printed
index and **Preview whole folder** lets you browse from the first sheet to the
last. Set the orientation and scale of each sheet in that preview. The page
picker shows the printed page number and section. **Edit source** jumps to the
workspace that supplies a section.

Use **Add dossier essentials** for a cover, synopsis, treatment and note of
intent. Add outside documents by dropping files into the order list:

- **Import PDFs** keeps the original page sizes and orientations.
- **Import Word or Canvas** reflows `.docx` text and tables or renders a `.canvas`
  board with cards and connections. Linked files appear as labels. For exact
  artwork and pagination, export a PDF from the source app. For editable Word
  content, use **Documents → Append Word** instead.
- **Merge PDFs** combines outside files and existing folder PDFs. Reorder files,
  select pages (for example `3, 1-2`), then download the PDF or add it as one section.

**Taking the project to another device?** Save the `.osd` package with media.
It carries editable drafts, converted PDF snapshots and attached merges. Keep
the original Word and Canvas files separately. The temporary merge queue and
download-only results aren't part of the project.
[Import and merge guide](docs/production-folder-imports.md)

Section settings include any combination of list, timeline and
month calendar pages, screenplay title page and cue formatting, and gear or
props filtering. Add **Call Sheets** and tick the shooting days to include.
The catalog also includes shooting schedules, continuity and set reports, budget,
location/scout and task reports. Open **Preview whole folder → Arrange pages**
to drag individual sheets into order, including call sheets and imported PDFs.
Remove and restore sheets there as needed. The contents and page numbers update
with the assembled folder. The order, placement, individual sheet settings,
selected call sheet days and imported PDF files travel with the
`.osd` project package. For the blueprint, **Drawing size** can use more of
the sheet with narrower margins and less blank canvas. Set A4, A3 or Letter,
portrait or landscape, and an optional printed title block. Single blueprints
can also use their own first page number.

### Design a cover and write production documents

![Photo cover with a resizable full-page image frame](docs/screenshots/photo-cover.png)

Open **Documents** in the left navigator to write your cover, synopsis,
treatment, note of intent or production notes. Format text directly on the page, insert and resize images,
or insert a table and add rows and columns. Choose a sans serif, serif or
monospace typeface in **Document font**. Documents and images are saved
with the project and can be printed individually or included in the folder.
On the **Production cover** tab, choose the framed **Classic dossier**, terracotta
**Pitch cover** or blue **Crew packet**. **Use template** fills in available
production details. **Apply layout only** styles the existing cover while
keeping its text and images. The cover layout travels with the project and
appears in the editor, folder preview and PDF.

Choose **Photo cover** to add your own cover image. Turn on **Crop photo**
to zoom or drag the image within its frame. Drag the title over the photo or
focus it and use the arrow keys to position it. The uncropped image, crop and
title positions are saved in the project package. The PDF embeds the visible
crop.

Use **Edit photo frame** to move the frame or resize it by any corner. Drag to
the edges for custom bleed, or select **Full page** for an edge-to-edge photo.
**Include extra cover text** lets you add the saved credits after a full-page
photo. The frame dimensions travel with the project.

## Features

### Projects & Setup

- **Project dashboard** — every production you have worked on in this browser, with scene and shot counts, whether it carries a screenplay, and when it was last saved. Reachable any time from the grid button in the top bar (or "All projects" in the overflow menu on small screens).
- **Instant blocking bootstrap** — every new project and scene setup immediately starts with **Camera A** and **Actor A** pre-positioned in direct line of sight with default **Shot 1 (Medium Shot)**, so you can begin blocking immediately.
- **Start with sample scenes** — tick the box to start from the bundled example scenes: a dialogue master + shot/reverse and a two-camera interrogation, complete with pre-lined screenplays.
- **Manage them** — open, rename, duplicate, download as a project file, or delete, straight from the dashboard.
- **Import lands beside your work** — importing a `.json` project file adds it as its own project instead of overwriting the one you have open.
- **Safe storage** — each project is stored under its own key, so one production with heavy embedded storyboards can't push the others out.

### Live production collaboration

- **Share the production in a browser** — scripts, all scene plans and shots,
  crew/contact details, scheduling and call sheets, budgets, tasks, locations,
  technical planning, review notes and other saved production data synchronize.
  Images and file attachments stay local. Each participant keeps their own
  selected scene and viewport. No installation or hosting account is required.
- Open **Collaborate → Start collaboration → Copy invite link**. After updating
  from 1.6.x, start a **new session** to share the whole production; older links
  retain their original plan-only scope. See the [start guide](docs/collaboration-start-guide-de.md)
  and [scope, security and conflict limits](docs/collaboration-production-sync-2026-10-31.md).

### Lined Script & Screenplay Suite

- **Lined Coverage view** — standard Hollywood layout (Courier, 60-column page) with fluid auto-scaling that dynamically fills available panel or fullscreen space.
- **Screenplay Editor** — write and format scripts directly inside the browser with authentic 12pt Hollywood Courier formatting. What you type is what prints: every element sits at its page indent and wraps where the printed page wraps, on a dark or light page to match the app's theme.
  - **Writing tools** — inline bold/italic/underline, literal find/replace with undo, anchored notes with authors and colours, bookmarks, dialogue alternatives, and act/sequence structure with reorderable scene cards. FDX and Fountain retain supported formatting and metadata; screenplay and sides PDFs embed a bundled Unicode font when needed. See the [writing guide and format limits](docs/scriptcraft-writing-ports-2026-10-30.md).
  - **Final Draft's element flow** — <kbd>Enter</kbd> after a heading gives Action, <kbd>Tab</kbd> at the end of Action gives a Character, <kbd>Enter</kbd> after a Character gives Dialogue, <kbd>Tab</kbd> in Dialogue a Parenthetical. <kbd>Enter</kbd> in the middle of a line splits it, on an empty line it opens the element list, and <kbd>Tab</kbd> / <kbd>Shift+Tab</kbd> on an empty line change its kind forwards and backwards. Typing `int. ` at the start of an action line makes it a heading.
  - **Linked to the floor plan** — every scene heading has its plan: a new scene gets an empty one, a plan drawn first is linked when its scene is written, and plans follow their scenes through renumbering. **+ Plan** on a heading, or **Script Scene** in the Inspector, links one by hand.
  - **Location picker** — ▾ on a scene heading offers the project's locations; a new set typed there becomes a location in the Locations tab.
  - **Dual dialogue** — <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>D</kbd> (or **⇉ Dual** on the cue) sets a speech beside the one above, and the editor shows the two speeches side by side in their printed columns. Fountain `^` and Final Draft dual dialogue import and export intact.
  - **Industry pages** — US Letter (54 lines) or A4 (58), feature or multi-camera format, with (MORE) / (CONT'D) when a speech breaks across pages, no stranded headings or cues, an automatic (CONT'D) when a character speaks again in the same scene, and optional scene CONTINUED marks. Eighths, locked pages, sides and the printed screenplay all come from the same pages, and the editor shows where each page starts.
  - **Element list** — <kbd>Enter</kbd> on an empty line lists the elements (↑ ↓ or 1–7).
  - **Fountain mode** — toggle between WYSIWYG Page View and raw Fountain syntax markdown code.
- **AV Script (2-Column Audio/Visual)** — dedicated production AV table for commercials, documentaries, and multicam setups. Synchronized bidirectionally with floor plan cameras and lined coverage. Prints as a sheet of its own — video down one side, audio down the other, with shot count and running time — and joins the complete package whenever it has rows.
- **Scene numbers detected automatically** — from production-draft sluglines (`8   INT. LOFT - NIGHT   8`), Fountain forced numbers (`#8A#`), or Final Draft scene attributes — and printed in **both margins**, the way a numbered production draft is read.
- **Title page** — the screenplay's cover with title, credit, author(s), source, draft, date, contact and copyright, edited beside a live preview. The fields are Fountain's standard title-page keys, so a script that arrives with a cover keeps it and an exported one carries it back out. Printing the cover is opt-in, and a **DRAFT** stamp is one toggle away (off by default).
- **Cut a scene without losing its number** — deleting a scene heading first *omits* it: the slugline stays in place as **SCENE 12 — OMITTED**, its body is parked and restored verbatim by **Restore**, and deleting it again removes it for good. Scheduled strips for an omitted scene stay visible on the board rather than vanishing, and a new scene can be started directly after an omitted one.
- **Lock the numbers when the script locks** — while you are still writing, scenes are numbered by position and renumber as you insert. One click makes them **production numbers**: a scene inserted between 3 and 4 becomes **3A** (and **3AA** between 3A and 3B), a cut scene stays in place as **OMITTED** with its number, a deleted one leaves a gap, and every other scene keeps the number the breakdown, stripboard and call sheets already quote. Numbers stay editable by hand while locked, and a script imported with production numbers already in it locks on arrival.
- **Link a scene heading to a real location** — the set a heading names ("INT. **LIVING ROOM** - NIGHT") is linked to a project location from the heading itself, so the call sheet gets its address and map pin. One link covers every scene *and* setup that names the same set, and it is changed or undone from the same control — on the heading, on the call sheet, or in the script's location report.
- **Highlight anything to make a shot** — select as little as a single word or multiple speeches; the selection creates a shot on the floor plan with classic vertical lining lines.
- **Persistent text selection** — text highlights remain active and preserved across panel interactions.
- **Adjustable coverage** — drag round handles on a selected lining to extend or shorten it, or grow it to the current selection.

### Floor plan & blocking

- **Top-down floor plan canvas** — drag actors, cameras, and props onto a scaled room; move, resize, and rotate anything.
- **Wall height** — select a wall and enter its height under **Wall Dimensions & Inserts**. The height is used by Live 3D, the viewfinder and ConstructCAD export.
- **3D vehicles** — existing sedan, SUV, police cruiser, grip truck and broadcast vehicle placements have distinct 3D models in Live 3D and the viewfinder.
- **Split screen** — up to four scenes side by side, each with its own pan and zoom, a drop-down naming the scene it shows, and dividers you drag to resize. Work in any of them — a click or drag in a pane edits that scene — and drag objects from one scene to another to move them (<kbd>Alt</kbd> copies).
- **Rotation reads from the camera side** — 0° is facing down the plan for actors, cameras and lights (90° left, 180° up, 270° right).
- **Stacking over walls** — Bring Forward / Bring to Front lifts a prop, shape, light or cable over the walls; Send Backward / Send to Back puts it under them again.
- **Full screen overlay** — dedicated full screen toggle (`Maximize2` / `Minimize2` or <kbd>Esc</kbd> to exit) across Shot List, Storyboard Board, Script, and Inspector.
- **Waypoint animation** — set waypoints for actors, cameras, props **and lights**, add rotation per waypoint, and watch a ghost preview of the move along the path. Fixtures move too: followspots track, practicals ride a dolly, and an event rig repositions between numbers.
- **Group animation** — group any selection (right-click → Group) to rotate it rigidly around a shared pivot and animate the whole group with keyframes. The motion path draws on the plan as a dashed run with numbered, draggable keyframe dots.
- **Camera coverage** — FOV cones with configurable angle, focal length, and distance; easy match-frame blocking.
- **Storyboard thumbnails on the plan** — a shot's artwork sits beside its camera on a leader line and can be dragged anywhere on the canvas.
- **Basic shapes & architectural walls** — walls, doors, windows, rectangles, circles, ellipses, triangles, diamonds, and stars for blocking zones and callout areas.
- **Reference images** — overlay set photos or blueprints as background images with drag, resize, opacity, and visibility toggles.
- **Props & lighting** — furniture presets, light sources with beam wedges, measurement lines, and the full grip range of C-stand modifiers: solid, silk, net and cutter flags plus **cucoloris (cookie)**, **branchaloris** and **barn doors / framing shutters** with an adjustable cut angle.
- **Fixture modifier stacks** — add softboxes, lanterns, Fresnel attachments, grids/eggcrates, gels, snoots, reflectors, diffusion, and barn doors to a light. Active accessories change the shared canvas/print symbol, can override the effective beam when a real angle is known, and flow into equipment manifests.
- **Source-backed photometrics** — enter measured or manufacturer lux/foot-candles at a known distance, calculate inverse-square estimates in lux and fc, and optionally show scale-aware readings along the cone. Missing output or modifier transmission stays unknown; cone readings are off by default.
- **Streets & roads** — draw a carriageway with real width the way you draw a dolly track: straight or curved, six surfaces (asphalt, concrete, cobble, gravel, dirt, rail/tram), lane dividers, centre markings including a zebra crossing, optional pavements and a street name laid along the run.
- **Readable by default** — camera FOV cones and light beams start switched off so a fresh plan is legible; both are one toggle away in Inspector → Display.
- **Production logo** — upload a logo in the inspector's Production Details or on the call sheet; stamped on printed plans, call sheets, reports and PNG blueprints.

### Shot list

- **Cards or production table** — two views of the same list, with inline editing of shot number, name, camera, size, lens, movement, angle, takes, and status.
- **All scenes on demand** — off by default; switch it on to see and edit every scene's shots in one list, each tagged with its scene. Selecting a shot from another scene switches to it.
- **Insert between shots** — inserting after a shot always creates a *new* shot with its own camera on the floor plan (as a letter, `1A`, or with the rest renumbered) — it never overwrites the neighbouring setup.
- **Camera assignment keeps your blocking** — the CAM dropdown lists every camera letter on the floor plan (A, B, C…) plus **"+ New camera"**. Switching a shot from A to B re-letters the camera already blocked for that shot **where it stands** — the camera never respawns somewhere else, and camera B's own position is untouched. If other shots share that camera position, it is copied in place for this shot alone.
- **Synced with the canvas** — selecting a camera selects its shot, and deleting a camera removes its shots and their linings.

### Storyboard & viewfinder camera

- **3D viewfinder** — frame the plan through the selected camera with pan, tilt, lens, sensor and aspect ratio controls. **Reset tilt** returns the camera to its height preset's angle. **Board this frame** saves the preview to the selected storyboard slot. The device camera and attached artwork are available in the same finder. Browsers without WebGL use the 2D blocking view.

- **A tab of its own** — "Board" sits between Shot List and Script: the scene as a wall of frames, one per shot.
- **Same data as everything else** — "Add frame" creates a shot *and* drops its camera on the floor plan; shots added in the shot list or lined from the script appear here automatically, blank until artwork is attached.
- **Artwork** — drop an image on a frame (or click it to browse), toggle fill/fit, replace, or clear it. Frames without art stay blank on purpose. Each frame also has a viewfinder button, so you can open that shot's finder and shoot the frame with the device camera.
- **A frame per camera keyframe** — a shot gets one frame for every position its camera holds: **Start**, one per waypoint (**Beat 2**, **Beat 3**…), and **End**. They sit side by side on the card with the move named above them, are boarded independently, and all of them print. Frames can be added from three places: the board, the **camera inspector** (one uploader per keyframe), or the picture button on each waypoint row. On the floor plan every frame's thumbnail hangs off the camera position it belongs to, and the viewfinder has a Frame switch (with a green dot on the keyframes already boarded) so a capture lands exactly where you mean. Adding or removing a waypoint never re-shuffles the artwork already attached.
- **Rearrange freely** — drag a frame by its handle to arrange the board. The board keeps its **own** order: rearranging frames never reshuffles the shot list.
- **Descriptions in place** — edit the shot name and description on the frame; they are the same fields the shot list and lined script show.
- **Aspect ratio** — switch the whole board between 16:9, 2.39:1, 1.85:1, 4:3, and 9:16; frames (and the storyboard thumbnails on the floor plan) reframe to match.
- **Export from the tab** — the board's Export button opens the print studio straight on the storyboard contact sheet. The Script and Shot List tabs have the same shortcut to their own export.
- **Simulated optical finder** — the framing for any camera, with rule of thirds, crosshair, 90% action / 80% title safe, and a cinema HUD.
- **Shows the storyboard** — when the shot has artwork it fills the frame (toggle it with **Board**), so the drawing and the blocking can be compared side by side.
- **Live camera** — opens the device's own camera (laptop webcam, phone or iPad, front/rear switchable) inside the frame, with every guide drawn on top. A round shutter sits on the picture; **Space** or **Enter** fires it too.
- **Freeze, then keep** — capture locks the finder on the exact moment taken (**CAPTURED FRAME**, with **Retake** to go back live) and stores it, cropped to the camera's aspect ratio, as that shot's storyboard. If the camera has no shot yet, one is created for it automatically.
- **Editable camera settings** — iris/T-stop, ISO, shutter angle (with the matching shutter speed), frame rate, ND, sensor, aspect ratio and camera height are editable from the HUD *and* from the camera inspector, and are stored per camera.
- **Photos stay small** — every storyboard image (captured, dropped, or picked from a file) is downscaled on the way in, so a phone-sized photo can't blow the browser's storage.

### Equipment manifest

- **Derived straight from the plan** — every camera letter on the floor plan becomes one expandable **Camera package** (batteries, media, monitor, wireless TX, follow focus) carrying the scene's actual lenses, rigs, and sensor; lights become fixtures with their Kelvin, intensity, and beam angle; props, dolly track, and rig systems all appear automatically.
- **Current scene or whole production** — switch between the active scene's manifest and an **All Scenes master truck package** that rolls every setup's gear into one list.
- **Spreadsheet or cards** — a production-table data grid (default) or department rubric cards, both editable inline.
- **Find anything fast** — search gear, brands, models, and packages, or filter by color-coded department (Camera, Lighting, Grip, Sound, Power & Media, Cables, Props, Expendables, Other) with live unit counts.
- **Fast Add presets** — one-click common production gear (batteries, SD cards, cables, tape, clamps…) straight into the scene, plus a full department **brand/model catalog** and camera package presets when you add custom gear.
- **Expandable kits** — camera packages open into their line items; add accessories, edit quantities, roles, and specs, or reset a scene back to the floor plan defaults.
- **Export & print** — download the manifest as an Excel/CSV spreadsheet (per scene or all scenes) or print a production-ready truck manifest from the export studio.

### Scheduling & call sheets

- **Stripboard** — an AD's strip board with shooting days, drag-or-tap placement from a searchable unscheduled pool, editable time estimates, day breaks, meal/move/rehearsal banners, per-day totals and conflict warnings.
- **Schedule what you actually have** — screenplay scenes *and* floor-plan setups are both schedulable, and so are individual shots or multi-selected shot groups, so a project with no script schedules just as well.
- **Production calendar** — a ranged timeline of prep, shoot, post and delivery, plus a month grid with event categories, status and assignees.
- **Call sheets** — a day picker with a live paper preview and readiness warnings: crew call, locations, scheduled cast, weather, parking, nearest hospital, safety bulletin, **transport and per-person pick-ups** (time, who, from where), general notes and a next-day look-ahead.
- **Read by scene, like a shooting schedule** — strips are grouped under their scene heading (**Sc 3 · INT. LIVING ROOM - DAY**), with the scene number and location in their own columns. Scenes print their real slugline; a production with no screenplay gets one built from the setup's INT/EXT, location and time of day.
- **Everyone's own line answers their own questions** — an individual call time and a transport pick-up both appear on that person's row in the cast and crew tables, not only in a block at the foot of the sheet. Giving someone a call or a pick-up also puts them on the sheet, whatever the day's scenes resolved to.
- **A map per location** — a day that moves between two places gets one captured OpenStreetMap picture per pinned location, each captioned with the place and address and carrying the name and attribution burned into the image itself, so it survives being photographed. Fetched once on an explicit press and stored with the project, so it prints and travels offline.
- **Draft until you say otherwise** — an unfinished sheet carries a DRAFT watermark on **every** printed page until the day is marked final, and cast contact numbers can be withheld from the copies left on a table.
- **Coverage matrix** — plan what every camera is responsible for at each moment. Rows follow the run-of-show cue list or are added freely; columns are discovered from the cameras on the plan.
- **Printable** — stripboard, calendar, coverage and each day's call sheet all print, with the production logo and strip colours. Printed and PDF strips are filled edge to edge in the same INT/EXT × DAY/NIGHT colours as the board.
- **One-liner & shooting schedule** — every day's scenes one line each (scene, I/E, set, D/N, pages, cast numbers), banners for meals and moves, page totals per day; switch on elements to get the full shooting schedule.
- **Day out of days** — cast, stunts, background and any breakdown category, derived from the strips. Click a cell to mark travel, fitting, rehearsal or holiday; a drop-and-pickup rule (default 10 days) turns long gaps into WD / PW instead of holds. Lives in the schedule, prints and exports to CSV/PDF.
- **What-if while you drag** — dragging a strip shows what the move does to page counts, day length and paid performer days before you drop it.
- **Performers production time report (Exhibit G)** — fill it from the schedule, type 24-hour times, and see meal penalties, short meals, forced calls (rest), overtime (day or weekly contract) and minors' hours. Every limit is a per-sheet setting. On set, a big-button **cast clock** stamps the next time for each performer.
- **Call sheet email** — opens an email draft to everyone called that day with their call times, and downloads the call sheet PDF alongside for you to attach (a mail link cannot carry attachments; no server involved).
- **Cast sides** — one sides PDF per performer with dialogue that day, their cue and lines highlighted, zipped to attach to the email.
- **Daily production report** — Schedule → Day report: scenes, pages, setups and shots against the plan from the continuity log, running totals to date, cast times from the Exhibit G sheet, and delays, accidents and remarks; prints and exports on its own.
- **Shooting schedule PDF** — the one-liner with elements prints in the classic layout: a block per scene in its strip colour, cast by number and every department's elements underneath.
- **Exhibit G form PDF** — the time report prints in the union form's layout (work time, meals, travel time, MPs, forced call, signature column) on US Letter.

### Continuity log & shooting-day checklist

- **One page, two jobs** — the take log and the day's tick-off list, because on a set they are the same job. Coverage is derived from the takes (a shot is covered when it has a good take), so the checklist can never disagree with the log.
- **The wrap gaps, named** — shots scheduled with no takes at all, and shots with takes but no good one. That list is what an AD actually wants at the end of the day.
- **Sticky columns** — a new take inherits the previous one's roll card, keywords and camera settings and increments the take number; changing shot resets it to 1. What describes only this take — file name, good/NG, comments — always starts blank, because inherited-but-wrong metadata is worse than none.
- **Every column editable** — all 29 metadata fields are settable per take, each pre-filled with what the app already knows as a placeholder. Type over it with what was *actually* shot; clear it to fall back to the plan. Nothing is copied, so fixing the shot list still fixes every take that never overrode it.
- **Unplanned shots** — log a pickup and it takes the next free number in the scene's existing convention (`1/3` → `1/4`, `1F` → `1G`); pre-existing numbers never move, because a shot number that has reached a slate or a metadata import cannot be renumbered without invalidating all of it. Provenance is a flag, not part of the number.
- **Plan vs actual stay separate** — an unplanned shot never joins the plan retroactively, or the checklist would stop being able to report the shot you actually missed.
- **File-name reconciliation** — file names are filled *after* the fact against the card's listing, not typed live: clip counters restart per card and an aborted take still burns a number, and a log that drifts by one clip attaches every later row to the wrong clip in Resolve. The pass shows the drift instead of hiding it, and can count on from the last name (`A001C002` → `A001C003`, incrementing the *clip* field, not the reel).
- **Take records** — a take carries its file name, roll card, good/NG flag, comments, keywords and any camera or slate values that differed. Deleting a shot takes its takes with it; deleting a day only unhooks them, because the footage still exists on a card.

### Crew, cast & contacts

- **Crew tab** — people with department, role, three phone numbers (work, private, production-issued), email, company, address, emergency contact and **hotel booking** (name, address, check-in/out), grouped by department.
- **Headshots** — attach a photo and frame it by dragging the picture itself in any direction, with a zoom; the framing is stored beside the image rather than baked into it, so it is reversible and two people can share one photo. Faces appear on the crew list, the contact sheet and the call sheet's cast table.
- **Rates that feed the budget** — an amount, whether it is per day, per week or a flat fee, and the VAT on top, plus a free-text note for what a number cannot say ("kit fee €120/day on top").
- **Key crew** — assign Director, DP, Producer, 1st AD, Gaffer, Key Grip, Sound Mixer and more by role. Director and DP are the same fields the scene inspector and every export use, so the two can never drift apart.
- **Cast ↔ characters** — link a performer to a screenplay character; characters are auto-detected from the attached script, and casting works with no script at all.
- **CSV in and out**, plus a printable contact list with a cast list and an accommodation table.

### Budget, rates & day needs

- **Derived, not typed twice** — the crew list, the plans and the schedule are the inputs; only rates and the costs nothing else knows about are stored. Change a shooting day and the budget follows.
- **Three ways to be paid** — per day, per week (pro-rated across the paid week, which is configurable) or a flat fee, per person and per piece of gear.
- **VAT that matches where you shoot** — a production default with Luxembourg's 17 / 14 / 8 / 3 % first and Germany, France, Belgium, the Netherlands, Austria, Switzerland, Italy, Spain, Ireland and the UK a pick away; any percentage can be typed, any single rate can override the default, and 0 % covers reverse charge and salaried crew. VAT is totalled **per rate**, the way a VAT return wants it.
- **Above and below the line** — producers, director, writers and principal cast are above the line by role, and any person can be moved either way.
- **Equipment prices itself from the plan** — a rate keyed to the master equipment list covers every day a setup using that gear is scheduled, at the peak quantity any single setup needs.
- **Hand lines for the rest** — locations, catering, travel, art, post, insurance, with quantities and their own day counts, plus a contingency percentage on the net.
- **Nothing is silently free** — a person or item with no rate is listed as unpriced rather than counted as zero, and a rate whose gear has left the plan says so instead of vanishing.
- **Day needs** — per shooting day: scenes, cast (resolved from the day's scenes, setups *and* shots), crew, and the gear its setups require, as summary cards plus people × days and gear × days grids.
- **Print or export** — a paper budget with the split, every category, VAT by rate and the unpriced list, or a CSV that opens in Excel.

### Locations, tasks, mood boards & logistics

- **Locations** — sites with type, address, notes and contacts; drop a pin on a keyless OpenStreetMap and the address fills itself in (or geocode from the address), with link-outs to OSM and Google Maps. Scene headings and floor-plan setups link to them by the set name they use, so one link puts the address on every sheet that names it.
- **Task board** — a kanban with due dates, priorities, labels, checklists and **crew assignees grouped by department**, with drag and touch moves.
- **Mood boards** — boards, sections and cards from local files or URLs, a free-form collage you arrange by dragging, dominant-colour palette extraction, and printing.
- **Logistics** — cases and containers with tare weight, payload and volume, packed items, and utilisation that propagates unknowns instead of inventing zeros.

### Technical: DMX, rigging & power

- **Fixture database** — brand/model pickers merging curated film fixtures with an Open Fixture Library snapshot and your own profiles; linking a model brings measured watts, weight, size and DMX modes. Wattage is never guessed from a model name.
- **DMX patching** — universes, start addresses and explicit mode footprints, with 512-crossing, overlap and overflow detection, plus a printable patch sheet.
- **Rigging** — truss profiles and runs, motors, hang points and suspended loads with per-truss load totals. Unknown weights stay unknown.
- **Power** — sources, circuits and consumers with headroom, **load per truss run and per distribution zone**, and **3-phase leg assignment with a phase-balance readout**. A leg nobody assigned is excluded rather than silently loaded onto L1.
- **Cable runs** — lengths follow the drawn route, and a run attached to a device that moves is measured at its furthest position, so the cable is long enough for the take rather than for the mark.
- All of it is a planning aid, not an electrical or structural certification.

### Reports & exports

- **Script breakdown** — scene list with page counts in eighths (measured on the printed pages, overridable per scene) and each scene's **summary** (Final Draft index cards and Fountain `=` lines import with the script, or write them in the list), characters, locations, elements, **breakdown sheets** per scene and a **prop report** built from the tagged screenplay.
- **Script colours & revisions** — highlight by character, location or breakdown category; lock pages (A-pages, omitted pages) and mark revised lines with the standard revision colour sequence, carried into the lined-script PDF. Final Draft (`.fdx`) import and export.
- **Location scouting** — scout notes, ratings, status and photos (with EXIF date and GPS) per location, including candidates for a set.
- **Budget top sheet** — account-numbered summary of the budget, printable.
- **Sides** — per-day or per-selection sides with a character filter, in Courier.
- **Complete package** — one print job with the floor plan, shot list, equipment manifest, DMX patch, storyboards, lined script, breakdown reports, sides, stripboard, coverage matrix, contact list and mood board. Sections with no data are skipped.

### Small screens & touch

- **Adaptive toolbars** — controls shrink on tablets; on phones the tool palette keeps the primary tools and moves the rest into a "More tools" flyout, and the navbar's secondary controls collapse into an overflow menu. The palette fits its height instead of scrolling.
- **Bottom-sheet panels** — on phones the shot list / board / script / inspector become a bottom sheet with peek, half, and full heights; panel tabs and view switchers turn icon-only so nothing runs off the screen (checked for every module by an end-to-end test).
- **Touch and touchpad gestures** — two-finger pinch to zoom and pan the floor plan, with the point under your fingers staying put. On a laptop touchpad a pinch zooms smoothly and a two-finger scroll pans; a mouse wheel zooms at the cursor. Tap the first and last line to select script text without a keyboard.

### Everything else

- **Undo / redo** — full history with keyboard shortcuts; typing in one field merges into a single undo step.
- **Accessible** — WCAG AA contrast on the theme colours and labelled controls, checked with axe in every module in both themes.
- **Dark & light themes** — dark by default, in neutral greys with a muted violet accent; your choice and everything else persists locally in your browser.
- **Exports** — lined script, storyboard, blueprint PNG, print/PDF, CSV, JSON and a complete production package; see the table below.
- **Works offline** — a service worker caches the app shell, and nothing needs a server.
- **Every workspace in every project** - there is no project type to choose; the left navigator lists them all and folds the groups you do not use.

## Usage

1. **Create or open a project** from the dashboard (the grid button in the top bar) — it opens automatically the first time you run the app.
2. **Choose the active scene** from the scene list, or add a new one.
3. **Import your screenplay** in the Script tab (`.fountain`, `.fdx`, `.txt`, or paste it) — it is reformatted into standard screenplay layout.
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
