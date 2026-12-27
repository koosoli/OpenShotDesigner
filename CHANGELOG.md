# Changelog

All notable changes to Open Shot Designer are documented here. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions
follow [Semantic Versioning](https://semver.org/).

## [1.29.2] - 2026-12-27

### Fixed

- Restore English readiness destination labels and prefer exact workspace
  matches in the command center, including Call sheets.

## [1.29.1] - 2026-12-27

### Fixed

- Split inspector code into a separate bundle to restore the entry bundle size
  budget and unblock the GitHub Pages deployment.

## [1.29.0] - 2026-12-27

### Added

- Simplified Chinese interface translations and a language switcher on the
  project library and toolbar. English remains the default; a selected
  language is remembered locally. German remains partially translated.
- Simplified Chinese README and documentation alongside the existing originals.

### Notes

- Interface language is independent of document and paperwork language.
  Existing project data and machine-readable export headers are unchanged.
- No dependencies or persistent project schema changes were added.

## [1.28.0] - 2026-12-24

### Added

- **Overview.** Projects now open on a page showing the cover, logline, progress of each stage with
  one highlighted next step, storyboard frames and progress of the shoot. The production name,
  director, cinematographer, production company and client can be edited there.
- **3D view gestures.** Pinch to zoom and two fingers to pan in Live 3D; double-click resets.
- **Story beats.** Logline, beats and cause-and-effect links with an open threads list, optional
  collapsible acts, several canvases, a minimap, pinch zoom and "Tidy up".
- **Bible & brief.** Character profiles with reference images, world notes, files and links, and a
  client brief with concept approval. Actor details are the same records as on the Crew page.
- **Interviews** with must-asks, an on-set mode, good answers and call sheet slots.
- **Delivery & releases.** Deliverables, on-camera release status, signed release files and erasing a
  person's data.
- **Storyboard** drawing on frames, image paste, an image library and full-screen present mode with
  animatic playback.
- **Script.** Shot coverage as highlights, lining lines or both, a searchable scene navigator, and a
  Script column in the shot list.
- **Schedule, library and shot list.** Skip reasons and per-day shot progress, daily backups,
  grouping and archiving in the project library, example projects and shot defaults.
- **Printing and sharing.** Print Studio sections for the new workspaces, a client production plan,
  and view-only HTML files for client, cast and crew.
- Project schema v57.

### Changed

- People in the 3D views are smooth, human-shaped figures instead of blocks.
- Navigation is grouped into Develop, Shoot prep, Production office, Technical, Schedule and Client
  work, with Overview on top and Floor plan first in Shoot prep.
- Much faster 3D views: unlit Live 3D is drawn by WebGL, and rebuilding a scene with people takes a
  small fraction of the time.
- Quick search finds the floor plan by "floor" or "floorplan" and lists it first.

### Fixed

- A project containing unplanned shots (added from Continuity) can be imported again. Shots with no
  camera assigned were rejected as "references missing camera", and were dropped when sharing a live
  collaboration session. Existing exported files import as they are (#28).
- Fitting a floor plan no longer zooms a nearly empty one until its symbols hang off the edges.

## [1.27.0] - 2026-12-18

### Added

- **Unlined screenplay.** The Screenplay section has a "Shot linings" choice: lined, unlined (the
  clean full screenplay) or both, lined first and then unlined, in one PDF.

### Fixed

- Floor plan with the 3D view ticked now prints a 3D page for every selected scene, not only the
  first one. Each page waits for the 3D picture of its own scene.
- The Print Studio preview of several scenes no longer fails: previews and exports each take turns
  on the shared on-screen drawing instead of switching scenes underneath one another.

## [1.26.0] - 2026-12-18

### Added

- **Scene order in the Print Studio.** Move scenes up and down for the floor plans and for the
  shot list across scenes. Each scene prints once, in the order chosen.
- **Declutter menu for the floor plan blueprint** (layers, labels per category, light details,
  shot info on cameras, label and cone opacity), with a reset to what the canvas shows.

### Changed

- The blueprint now starts as "As Shown on Canvas", so the printout matches the canvas by
  default, including the grid and storyboard frames. "Full Blueprint" is one click away.

### Fixed

- Printing several scenes could capture a scene's drawing before it had finished switching,
  repeating or misplacing pages. Each page now waits for its own scene.

## [1.25.1] - 2026-12-18

### Fixed

- The Screenplay PDF now shows the shot linings: a vertical line per shot in the right margin,
  with the shot number in a bubble, a crossbar at the end (an arrowhead when the shot carries on)
  and a squiggle where the subject is out of frame. Overlapping shots stand side by side.
- Printing the floor plans of several scenes (or several blueprint pages) no longer leaves the
  Print Studio preview stuck on "rendering": capturing the pages restarted the preview in a loop.

## [1.25.0] - 2026-12-18

### Added

- **Shot list across scenes.** The Print Studio shot list can include the shots of all scenes.
- **Several blueprint pages.** Save zoomed and panned portions of the floor plan blueprint;
  each prints on its own page, for every ticked scene.
- Screenplay editor capitalises the first letter of a sentence after a full stop, `!` or `?`
  (abbreviations, initials and ellipses are left alone).

### Changed

- "Lined Script" is now called "Screenplay" in the export and Print Studio.

### Fixed

- Screenplay PDF export no longer cancels when the script contains a character the font lacks
  (for example the midline ellipsis U+22EF). It prints a look-alike, or `?`, and finishes.

## [1.24.0] - 2026-12-18

### Added

- **Logo, watermark and footer text in the Print Studio.** Folder formatting can stamp a
  footer line, a diagonal watermark and the production logo on every page or only the first.
- **Print the floor plans of several scenes at once.** Tick the scenes to include; they are
  joined into one numbered PDF.
- **Technical connections:** an overview map of the whole flow chart, copy / paste /
  duplicate / cut of devices (Ctrl+C, V, D, X), and Shift+Space to search and add devices.

### Changed

- The connection diagram uses more of the available width and height.

### Fixed

- Script PDF export no longer fails for scripts imported from other apps. Text files in
  Windows-1252 / Latin-1 are now decoded correctly instead of turning umlauts into broken
  characters, damaged characters print as `?` instead of aborting the export, and a failed
  font-module load is retried with a clear message.
- Viewfinder Previous / Next camera now steps A, B, C in letter order, and a frozen capture
  is no longer carried over to the next camera.

## [1.23.0] - 2026-12-17

### Added

- **Device colours in Technical connections.** Every kind of device now has its own
  colour (inputs, outputs, switchers, audio, network, recorders and more), so a
  diagram reads at a glance. Pick a different colour for any single device in the
  inspector from a swatch palette or a custom colour, and reset it to the default.
- A device colour legend on the canvas, in the on-screen print view and in the PDF.

### Changed

- Device names in the diagram PDF are centred in their boxes, as on screen.
- Cable labels in the diagram PDF avoid overlapping devices and each other.
- Project schema version 55 adds an optional device `color`. Existing projects
  migrate automatically and load unchanged.

## [1.22.0] - 2026-12-17

### Added

- **Technical connections** workspace for broadcast, AV and IT signal-flow diagrams.
  Place devices (cameras, switchers, audio, network, displays, speakers and more),
  drag from one port to another to wire them, and edit devices, ports and cables in
  the inspector. Cables are colour-coded by signal and routed around devices on
  separate lanes.
- An editable **patch list** derived from the diagram, with search, an issues-only
  filter, inline edits, compatibility warnings and CSV export. Cable lengths are
  only ever the ones you enter; an unknown length stays unknown.
- Diagram and patch-list **PDFs**, and a Technical Connections document in the
  Export & Print Studio and production folder, with options to print the diagram,
  the patch list, or both, for any selection of diagrams.
- A bundled example broadcast diagram, available from the empty state and from
  "Fill with example data".

### Changed

- Project schema version 54 adds optional `connectionDiagrams`. Existing projects
  migrate automatically and load unchanged.

## [1.21.1] - 2026-12-13

### Fixed

- Long task columns now scroll independently. The column heading and **Add a task**
  field stay in place while you scroll through cards, so you can add and edit
  tasks without zooming out ([#25](https://github.com/koosoli/OpenShotDesigner/issues/25)).

## [1.21.0] - 2026-12-12

### Added

- Append Word `.docx` text and tables to editable production documents, or
  import Word and JSON Canvas `.canvas` files as production folder PDF sections.
- Merge outside PDFs and folder attachments locally. Choose page ranges,
  reorder sources and download the result or attach it to the folder.
- Search and pin workspaces, focus on the floor plan or writing area, and
  navigate inspector settings, cues and takes directly.

### Changed

- Refreshed the logo, project library, desktop and mobile layouts, and
  production workspaces in light and dark themes.
- Portable `.osd` packages reuse the existing format for editable text and
  PDF attachments. Save with media to take converted and merged PDFs with you.

### Fixed

- Corrected cue timeline scaling and aligned daily fleet totals in Logistics
  and printed reports. Missing weights stay unknown.

## [1.20.0] - 2026-12-10

### Added

- Production documents with editable cover, synopsis, treatment, note of intent
  and notes, with fonts, resizable images and tables.
- Four cover templates. The photo cover has a crop editor, movable title and
  resizable frame that can fill the page.
- A production-folder designer with live PDF previews, drag-and-drop sections
  and pages, imported PDFs, call sheets for chosen shooting days, and automatic
  contents and page numbers.
- A **Templates** button on the floor plan and in quick search, including a
  furnished 24-seat classroom scaled to the actor symbols.

### Changed

- The print studio offers per-sheet orientation and scaling, calendar list,
  timeline and month views, and gear-only or props-only manifests. Printing and
  PDF download use the same rendered pages.
- The gear list groups all departments in a compact table. Removing a derived
  row from the manifest keeps its placement on the plan.
- Live 3D follows blocking playback. The viewfinder slows pan and tilt for
  longer lenses, and floor-plan storyboard thumbnails reopen their captured
  image for editing.
- The timeline shows each shooting day's crew call and planned wrap, including
  overnight wraps.

### Fixed

- Older project files with stale camera-to-shot links can open again. Portable
  `.osd` files carry the dossier settings, images and attached PDFs.
- Screenplay character shortcuts follow the names currently used in the script.
- Virtual viewfinder captures appear on the storyboard. The floor-plan asset
  picker closes with Escape or a click on the blank canvas.
- Location map requests send a referrer to OpenStreetMap and display tile
  failures in the picker.

## [1.19.1] - 2026-12-03

- The plan is fitted to the canvas when a project is created or opened, and stays fitted while panels open, the navigator collapses or the window resizes, until you zoom or pan yourself.
- On phones and tablets the plan, its zoom controls and the timeline stay above the panel sheet instead of behind it.
- Below the navigator width the extra "Find a workspace" bar is gone; the panel's tabs and Workspaces menu navigate.
- View switchers stay on one row of icons on a phone instead of wrapping to three rows.
- The side panel opens narrower on tablet-width screens.
- New example projects and template inserts receive unique IDs while retaining their camera, script and schedule links.

## [1.19.0] - 2026-12-03

- Every project has every workspace. New Project no longer asks for a production type, and View no longer has a list of workspaces to show or hide.
- Projects created with a preset show all workspaces again; nothing in a project file changes.

## [1.18.0] - 2026-11-27

- Shift+Space and Ctrl/Cmd+K can find and open every workspace page and schedule view.
- Search accepts aliases such as screenplay for Script and prioritizes exact page names.

## [1.17.0] - 2026-11-27

- A left navigator lists every workspace and every schedule view; groups fold, and the rail collapses to icons.
- Workspaces open as full pages, or as tabs beside the floor plan: the Pages / Tabs switch sits above each workspace.
- The top bar keeps project, setup, history, View, Collaborate, Save and Export; files, templates, theme and support moved into More. Snap and Viewfinder sit on the plan.
- Full pages use a centred column for lists and forms, and larger storyboard frames, task columns and moodboard sections.
- Scrollbars follow the colour theme everywhere.
- Top-bar menus open over a full-page workspace instead of behind it.
- Production readiness and review notes stay reachable from a full-page workspace.
- The personal call calendar picker and time-report warnings are named for screen readers.
## [1.16.1] - 2026-11-26

- Fixed top-bar menus opening behind full-width workspaces.

## [1.16.0] - 2026-11-26

- Scheduling, call sheets and other production workspaces open full-width, with a one-click return to working beside the plan.
- Workspace navigation now uses labeled shortcuts tailored to the production preset.

## [1.15.2] - 2026-11-09

### Added

- Local MCP server and headless CLI for inspecting exported projects, listing
  shots, and checking references.
- Batch edits for production details, paperwork language, and setup locations.
  Edits save to a new file for review and re-import. Native project output
  carries its referenced media.
- [Setup instructions and examples](docs/headless-agent.md) for both interfaces.

## [1.15.1] - 2026-11-09

### Fixed

- Narrow spotlights can now produce bounced fill when they hit a wall away
  from the centre of its face.

## [1.15.0] - 2026-11-09

### Added

- Live 3D has a fullscreen toggle and a divider that supports dragging and arrow keys.
- Active fixtures show a bright lens or emitting surface in the lighting preview.
- The optional **Bounce light** checkbox previews diffuse fill from lit walls and
  reflector boards. The effect depends on the scene and fixture aim.
- Compatible GPUs use tiled direct lighting for larger scenes, with support for
  up to 64 lights and 96 shadow casters.

## [1.14.0] - 2026-11-08

### Fixed

- The ConstructCAD frame in Live 3D turns the same way as the WebGL and
  preview views. Before, the orbit direction reversed whenever the
  ConstructCAD renderer was active, for example with Simulate lighting off.

### Added

- Beam handles in Live 3D with simulated lighting. Each selected light shows an
  amber handle at the end of its beam; drag it to pan and tilt the beam in 3D.
  The change is written to the fixture's beam pan and tilt live and recorded as
  one undo step on release. Only lights are supported; library lighting symbols
  keep the 2D aim controls.

### Changed

- Lamp heads in the 3D model turn with the beam's pan and tilt, pivoting about
  the head. Stands and bases stay put, and the beam and the model share one
  direction. Unset tilts follow the scene's default beam tilt in Live 3D and the
  3D print sheet. The viewfinder still shows unset-tilt lamps upright.

- Simulated lighting in Live 3D and the viewfinder is evaluated per pixel in
  WebGL instead of baked per vertex on the CPU. Light pools and wall shadows
  are smooth with sharp shadow edges, and the CPU cost that grew with lights
  times walls is gone. Lit previews light and shadow the first 8 lights and 12
  walls; the caption says so when a scene is larger. Walls with more than 8
  sides cast no shadow in lit previews. The lighting remains a qualitative
  preview, not calibrated lux. Unlit views are unchanged.

## [1.13.0] — 2026-11-06

### Added

- Per-fixture **Beam aim** controls in the inspector, with pan and tilt sliders
  and numeric entry for regular fixtures and named library lights. Pan is
  relative to the fixture body; positive tilt aims down. Reset pan or inherit
  the scene's default tilt. Aim survives undo/redo, reload and JSON export.
- Simulated lighting in the virtual viewfinder, sharing Live 3D's settings.
  Lens, sensor and camera tilt remain active; captured storyboard frames retain
  the lighting preview. Moving lights use the selected beat. Device-camera
  feeds and attached artwork are unaffected.
- Refreshed README storyboard screenshot using the current UI and 3D captures.

### Changed

- Camera optical changes reuse the lighting mesh instead of recalculating it.
- The viewfinder controls can scroll on smaller displays.
- Project schema 42 stores optional beam pan and tilt. The v41-to-v42 migration
  preserves existing placements and aim defaults without backfilling values.
  The generated collaboration schema accepts the same fields.
- Fixture beam and viewfinder exposure controls are extracted into focused
  components. No dependencies added. Lighting remains a qualitative preview,
  without calibrated lux, exposure or bounced light.

## [1.12.0] — 2026-11-06

### Added

- Optional 3D image sheets in the floor-plan print/PDF options and complete
  package. The snapshot shares Live 3D's orbit and lighting settings, with
  rotation, tilt and fit controls in the export studio. The direct PDF and
  production pack retain the blueprint and add the 3D view on a separate page.
- Live 3D lighting preview with fixture colour, dimmer level, beam spread,
  distance falloff and direct shadows through the scene's geometry and wall
  openings. Ambient light and shared beam tilt are adjustable. This is an
  approximate visual aid, without calibrated lux, exposure or bounced light.
- README screenshots and instructions for lighting preview and 3D printing.

### Changed

- Lighting calculations are cached separately from camera movement. Orbiting
  uses lightweight frames, with a sharper view after release.
- Browsers without WebGL can print a rasterized 3D projection; the caption
  explicitly identifies when lighting is omitted.
- The live canvas and its controls stay hidden during browser printing.
- Export controls and the floor-plan PDF renderer are extracted into focused
  modules. Preview settings and image bytes remain local session/export state;
  no persisted schema changes, migrations or dependencies are needed.

## [1.11.0] — 2026-11-06

### Added

- Shared-library equipment from the production offer, with searchable symbols,
  physical placement sizes and illustrative 3D models.
- Dedicated 3D geometry across the built-in asset catalog: stage, audio, grip,
  furniture, modifiers, hand props, cables, roads and straight/curved dolly tracks.
- Height above ground for every plan object, with a slider and direct numeric
  input. Elevation affects Live 3D, the viewfinder and supported CAD export.

### Fixed

- The dolly now has a platform, pedestal and eight track wheels. Its wheel
  spacing follows the drawn track gauge and its treads sit on the rails.
  The slider keeps its separate elevated rails, carriage and support stands.
- Live 3D displays lightweight completed frames during dragging, then sharpens
  after release instead of freezing while the pointer continues to move.
- Library labels stay upright below rotated symbols. Named fixture variants use
  the standard fixture artwork in search, canvas and print.

### Changed

- Settled local 3D renders follow the viewport and display density up to 2048
  pixels. The virtual viewfinder renders up to 1920 pixels on its longer side.
- Physical-size placement uses plan calibration; textile sizes such as 8×8 ft
  retain their real footprint. Existing symbols can reset to physical size.
- Project schema 41 adds optional object elevation; earlier projects preserve
  their placements through a deterministic migration. No dependencies added.

## [1.10.0] — 2026-11-04

### Added

- The 3D viewfinder has a per-camera tilt control with a reset to the height
  preset's angle. Storyboard capture uses the tilted view.
- The wall inspector accepts a height in the plan's units. Live 3D, the
  viewfinder and ConstructCAD exports use the saved height.
- Sedan, SUV, police cruiser, grip truck and broadcast vehicle placements
  have distinct models in Live 3D and the viewfinder.

### Changed

- Project schema 40 stores optional tilt and wall height. Earlier projects
  retain their framing presets and default wall heights.

## [1.9.0] — 2026-11-04

### Added

- The viewfinder renders the plan from the selected camera in 3D. Lens,
  sensor, aspect ratio and camera waypoints affect the framing, and walls
  occlude subjects behind them. Wide lenses introduce progressively stronger
  barrel distortion in the virtual viewfinder and storyboard captures.
- Board this frame saves the virtual camera image to the selected storyboard
  slot. The device camera and attached artwork are available in the same
  finder, with a 2D blocking view on browsers without WebGL.

### Changed

- Viewfinder walls stay legible against the darker sky and floor, including
  dark wall finishes and walls farther from the camera.

## [1.8.1] — 2026-11-04

### Changed

- Live 3D uses distinct models for cinema cameras, camera rigs, Fresnels,
  panels, softboxes, LED PARs and moving heads in both preview renderers.
- The CAD preview opens next to Live 3D, keeping the main toolbar usable on
  phones and leaving more room for the project title on desktop.

## [1.8.0] — 2026-11-04

### Added

- Docked Live 3D with orbit, pan and zoom, plus an optional local ConstructCAD
  GPU renderer. The standalone web build includes an SVG preview.
- ConstructCAD macro export for editable walls and hosted openings.
- Eleven ConstructCAD furniture and cabinet families in the 3D preview,
  including round tables, beds and cabinets. Existing matching assets use
  the new geometry. The [furniture attribution](docs/furniture-attribution.md)
  records the source and license.
- Search and browsing for moving-head lights, LED PARs and a DJ booth.

### Changed

- Wall Chain places connected segments with snapping and typed dimensions.
  Straight wall joins and openings share geometry across plan and 3D views.
- Doors and windows can retain their host wall through edits, copies and saves.
  Schema 39 assigns hosts to legacy openings with a unique wall match.

## [1.7.1] — 2026-10-31

### Changed

- Collaboration now explicitly explains public IP visibility before starting
  or joining a direct session and while it is active. Encryption protects
  production content in transit; direct peer connections do not hide IP addresses.
  The optional private relay's different confidentiality limits are also stated
  before starting it.

### Fixed

- Unreachable public discovery services now get three quick connection
  attempts, followed by a five-minute cooldown between probes. Healthy
  services and existing browser-to-browser sessions keep working. A relay
  that opens and immediately closes no longer resets its retry budget.
- Synchronous WebSocket connection failures are isolated to that discovery
  service. Leaving cancels retries; services quarantined for oversized or
  excessive input remain closed. Browser-generated network failures may still
  appear for initial attempts and later cooldown probes.

## [1.7.0] — 2026-10-31

### Added

- **Whole-production collaboration.** New sessions synchronize the screenplay,
  all scene plans, crew and contacts, schedules, call sheets, budgets, tasks,
  locations, technical planning, review notes and named revisions. Images and
  file attachments are automatically excluded from the wire document. New
  local attachments do not stop collaboration and survive incoming edits.
- Stable record identities merge independent offline edits and concurrent
  insertions; paragraph text and formatting stay atomic. Local Undo preserves
  incoming edits. Scene selection, zoom, playback and library identity remain
  personal. The original production stays in the library.
- Full closed runtime schemas for every shared module, with bounded path
  assembly, worker validation and media rejection before application. Existing
  transport limits remain unchanged. Old invitations remain plan-only; create
  a new session on 1.7.0 to share the whole production.

### Fixed

- Provider focus tests now unmount their components, preventing an autosave
  timer from firing after the test browser environment has been disposed.

## [1.6.1] — 2026-10-30

### Fixed

- Plans containing backgrounds, storyboards or custom lighting files can now
  start collaboration by explicitly choosing **Share without images**. Only
  the shared copy omits those resources; the original remains in the library
  with its media. Incoming shared documents still reject unsupported media.
- Invitation controls appear at the top of the collaboration panel after
  starting, with keyboard focus on the link. Unavailable clipboard access
  selects the link for manual copying instead of throwing an uncaught error.

## [1.6.0] — 2026-10-30

### Added

- **Browser collaboration preview.** Start a session from **Collaborate** and
  invite others with a link. The default uses encrypted WebRTC connections
  and public discovery services: participants and session creators need no
  installation, hosting account or connection configuration. One floor plan
  and its shots are shared in a separate local copy; the original production
  stays in the project library. The preview supports six participants,
  2,000 objects and 2 MiB of synchronization state, without embedded media.
  Restricted networks can still prevent direct connections. Anyone with the
  invitation can edit and keep a copy; individual revocation and read-only
  roles are not included.
- **Screenplay writing tools:** bold, italic and underline, literal find and
  replace, anchored notes with authors and colours, bookmarks, dialogue
  alternatives, act/sequence structure and reorderable scene cards. Open
  **Script → Screenplay → Writing tools**.
- **Unicode screenplay and sides PDFs** with locally bundled Courier Badi
  fonts. Cyrillic and Greek text stays selectable; unsupported glyphs stop
  the export with an explicit error rather than silently becoming `?`.
- An optional authenticated private collaboration relay for operators who
  deliberately choose to run one. It is not required for the default mode.

### Changed

- FDX and Fountain preserve supported inline formatting and writing metadata.
  Some annotations and alternatives use documented extensions; native
  project files remain the complete format.
- Project schema is now **38**. Existing projects migrate without changing
  their line IDs or legacy note content. Projects saved by 1.6.0 require
  1.6.0 or later to reopen.
- Pages deployment checks out the exact commit that passed CI.

### Fixed

- Formatting and note anchors follow text edits, paragraph splits and Unicode
  capitals such as `ß → SS`; scene moves retain production references.
- The draft archive saves the edited screenplay instead of stale import text.
- An older completed write can no longer display **Saved locally** while a
  newer edit is still waiting for its autosave.
- Collaboration validates incoming updates before applying or acknowledging
  them, bounds transfer size and rates, and preserves the original project
  across joins, reconnects and failed cache operations. Invite signaling is
  encrypted; malicious markup is rendered as text.
- Budget controls wrap within narrow smartphone screens.

See the [collaboration guide](docs/collaboration-start-guide-de.md),
[writing guide](docs/scriptcraft-writing-ports-2026-10-30.md) and the linked
audit reports for the tested scope and remaining limits.

## [1.5.1] — 2026-10-24

### Fixed

- **"This project was changed in another browser tab" with no other tab
  open.** A tab reloaded or closed in the middle of a save could leave a
  marker claiming a newer save than the one that reached storage, and the
  reloaded tab then refused every save and kept showing the warning. Only a
  save made by another tab after this page was opened now counts; a real
  second tab is still detected.
- The warning for a real conflict now offers **Keep this tab's version**
  beside **Reload**.

## [1.5.0] — 2026-10-24

### Added

- **Split screen on the floor plan.** The split button in the canvas toolbar
  shows scenes side by side (up to four), each with its own pan and zoom.
  Every pane names its scene in a drop-down that picks what it shows (picking
  a scene shown elsewhere swaps them), and the dividers drag to resize the
  panes. You work in any pane: click or press-and-drag in it and that scene
  is the one being edited, right there.
- **Drag objects between scenes.** Drag anything from one pane onto another
  to move it there (hold <kbd>Alt</kbd> to copy). A camera brings a copy of
  its shot, numbered in its new scene.
- **Bring to Front / Send to Back** in the right-click menu.
- **Script scenes and floor plans stay linked.** A scene written in the
  screenplay gets an empty plan in the scene list as soon as its heading is
  there, and the plan's name follows the heading as you type it. A plan drawn
  on the canvas first is linked to the scene of its number when that scene is
  written. Linked plans follow their scene when the script is renumbered. Each heading shows its plan (or offers **+ Plan** to make or link
  one), and the Inspector's **Script Scene** picker links or unlinks a plan by
  hand.
- **The screenplay editor has a light mode**: a white page with dark type,
  following the app's theme.

### Changed

- **The screenplay editor is WYSIWYG while you write.** Every element sits at
  its printed indent and width and wraps exactly where the printed page will,
  so long action and dialogue no longer run out of sight; ↑ and ↓ move through
  the wrapped lines of a paragraph before leaving it. Dual dialogue is written
  side by side, in the two columns it prints in.
- **0° now means facing down** for actors, cameras and lights: an actor facing
  the camera at the foot of the plan reads 0° (90° left, 180° up, 270°
  right). Saved projects look exactly as before; only the numbers shown and
  typed change. Walls, furniture and text keep 0° = as drawn.
- Importing a plain-text or Fountain script joins hard-wrapped action and
  dialogue lines back into paragraphs, so they wrap to the page in the editor.
- Project files are now schema version 37 (objects over walls, scene ↔ plan
  links). Older projects open and upgrade as before; files saved by 1.5.0
  need 1.5.0 or later to open.

### Fixed

- Pasting walls (or any line, track or cable) into another scene kept one end
  where it was, so walls came out diagonal. They now move as a whole, and a
  paste into a different scene lands in the same place.
- **Bring Forward** on a prop, shape, light or cable now lifts it over the
  walls instead of doing nothing visible.

## [1.4.2] — 2026-10-17

### Added

- **Drop a screenplay on the Script panel** to import it (PDF, Final Draft,
  Fountain, Word, Celtx or plain text). Dropping a PDF used to make the
  browser open the file in place of the app.

### Fixed

- PDF import of production drafts:
  - A reader's name stamped on every page (and any diagonal watermark) no
    longer lands in the script as stray lines or glued into sentences.
  - Front matter spread over several pages (a cover sheet, the title page, a
    legal notice, an epigraph) is read as such: the title page fills the
    cover, the rest becomes script notes.
  - Title pages with two contact blocks side by side and a legal paragraph
    read correctly; long paragraphs go to the cover's notes, not the author.
  - Pages a damaged PDF does not let us read in full are named after the
    import, so they can be checked against the PDF instead of losing text
    silently. PDF text is read on the page itself, which is what makes this
    warning possible.

## [1.4.1] — 2026-10-17

### Changed

- **Dark mode is the default** (a saved choice of light is kept), applied
  before the app paints so there is no white flash on load.
- **Neutral greys and a new accent**: the interface greys are true neutral
  grey instead of blue-tinted slate, and the accent is a dusty violet instead
  of sky blue. Both are set in one place (`src/index.css`); white text on the
  accent meets WCAG AA in both themes. The floor plan's selection outline
  stays blue so it shows against any drawing.
- **Touchpad zoom**: a pinch zooms in proportion to the gesture instead of a
  fixed step per event (touchpads send dozens per pinch, which made zoom jump),
  two-finger scrolling pans the floor plan instead of zooming, and a mouse
  wheel zooms about one step per notch. Safari's trackpad pinch is handled
  the same way.

### Fixed

- Storyboard frames set to show the whole picture were cropped in the shot
  list (cards, table, drag chip), the print view and the A/V script: they
  read a retired shot-level setting instead of the frame's own. The large
  view now always shows the whole frame.

## [1.4.0] — 2026-10-15

### Added

- **Industry screenplay pages** (rules ported from ScriptCraft): US Letter
  (54 lines) or A4 (58); a speech that breaks across pages gets (MORE) and
  the cue again as NAME (CONT'D), split at a sentence end and never after a
  parenthetical; scene headings and cues are never stranded at the foot of a
  page; action splits only with two lines each side; automatic (CONT'D) when a
  character speaks again in the same scene (toggle in the lined script bar).
  Eighths, the page markers, locked pages / A-pages and the screenplay PDF all
  use these same pages, so the page a call sheet names is the page printed.
- **Dual dialogue**: Ctrl/⌘+D or **⇉ Dual** on a cue sets the speech beside
  the one above; it prints side by side and splits both columns on a page
  break. Fountain `^` and Final Draft `<DualDialogue>` round-trip — Final
  Draft dual dialogue used to import as one action line holding both speeches.
- **Scene summaries and card colours**: Final Draft index cards (summary and
  colour) and Fountain `= synopsis` lines import with the script, can be
  written in Reports → Scene list, export back out, and feed the one-liner,
  the stripboard and the breakdown sheets. A Final Draft summary no longer
  ends up glued to the slugline.
- **Word-level draft comparison**: the "Review revised screenplay" dialog
  shows, scene by scene, which lines were reworded (word by word), added, cut
  or moved. A reworded line keeps its linings and breakdown tags on re-import
  and gets the revision asterisk.
- **Import PDF, Word, Celtx and HTML screenplays**: a PDF is read by its
  columns (cover, scene numbers, wrapped lines, and speeches split by
  (MORE)/(CONT'D) put back together; page numbers, headers and revision
  asterisks dropped); Word documents by their element styles, or by indent
  when typed by hand; Celtx projects and HTML by their element classes. A
  scanned PDF (pictures of pages) says so instead of importing nothing.
  pdf.js loads only when a PDF is imported.
- **Location picker on scene headings**: ▾ beside the set lists the project's
  locations and the sets the script already uses. A new set typed into a
  heading becomes a project location when you move on, so it is in the
  Locations tab ready for an address.
- **Final Draft fidelity**: a Final Draft title page now imports; revision
  sets come in as this app's revision colours (the writer's starred lines
  stay starred, in their colour) and go back out; the paper and automatic
  (CONT'D) setting travel both ways.
- **Multi-camera format** (Lined script bar → Format): dialogue double-spaced,
  action in capitals, every scene on a new page, so a sitcom's pages and
  eighths are counted the way it prints. Travels with Final Draft files.
- **Scene CONTINUED marks** (toggle in the Lined script bar): (CONTINUED) at
  the foot of a page and CONTINUED: at the top of the next where a scene runs
  over, as production drafts print. Travels with Final Draft files.
- **Page breaks in the screenplay editor**: a dashed rule with the page number
  where each printed page starts (locked labels included).
- **Element list**: Enter on an empty line opens Final Draft's list of
  elements — ↑ ↓ or 1–7, then Enter; Esc closes it.
- **Final Draft script notes** import as script notes under the line they
  were attached to, and export back as Final Draft notes.
- **Dual dialogue from PDFs**: two speeches side by side import as dual
  dialogue.
- **Character report**: speeches, words, pages of their scenes and the page
  they first speak on, on screen and in the PDF. The scene report PDF gains
  the printed page each scene starts on. Both use locked page labels (12A).

### Changed

- **Final Draft's element flow** in the screenplay editor: Enter after action
  is action and after a cue is dialogue; Tab at the end of a line starts the
  next element (action → character, dialogue → parenthetical), Tab / Shift+Tab
  on an empty line change its kind; Enter mid-line splits it; `int. ` on an
  action line makes a heading; taking a character suggestion with Enter moves
  on to the dialogue.
- The screenplay PDF prints page numbers from page 2 and no longer prints
  script notes; without a cover, its title block is a slim line in the top
  margin so page one holds a full page of script.
- Fountain `===` imports as a page break.
- A shot that is not a standard shot call ("BIG HEAD OF MARA") is written to
  Fountain as `!… [[shot]]` and reads back as a shot instead of a cue.
- A continued dual-dialogue cue ("BARTHOLOMEW (CONT'D)") stays inside its
  column.
- **Cast sides** are laid out by the screenplay rules, on their compact page:
  (MORE) / (CONT'D) where a speech breaks, dual dialogue side by side,
  automatic (CONT'D), and no stranded headings or cues.

### Fixed

- Final Draft outline paragraphs (acts, sequences) imported as action lines;
  they are kept as script notes now.
- A cue with a lower-case extension ("EDWARD (cont'd)") imported as action,
  taking its speech with it; found on a real production PDF (100 cues in
  Big Fish).
- Reports → DOOD opened the Schedule on its board when the browser could not
  save preferences (storage full or blocked); it now always opens the day out
  of days.

### Migration

- Project schema v36 (stamp only): optional `screenplayLayout` (paper,
  automatic (CONT'D), format, scene CONTINUED), and
  `dual` / `synopsis` / `sceneColor` on script lines.
- Pages are now 54 lines (Letter), not the old 55-line estimate: eighths shift
  slightly, and a script whose pages were locked before may show an A-page
  where a locked page no longer fits — unlock and lock again to re-freeze.

## [1.3.0] — 2026-10-13

### Added

- **Screenplay editor pickers**: scene headings have a dropdown for INT. /
  EXT. / INT./EXT. / EXT./INT. / I/E. / EST. and one for the time of day
  (DAY, NIGHT, DAWN, DUSK, CONTINUOUS, LATER… plus any time the script
  already uses); the set is typed between them. Typing or pasting a whole
  heading still works and fills the pickers.
- Character cues get a ( ) picker that adds or removes V.O., O.S., O.C.,
  CONT'D, PRE-LAP, FILTERED…; transition, shot and parenthetical lines suggest
  the standard ones (CUT TO:, SMASH CUT TO:, ANGLE ON, INSERT, (beat),
  (whispering)…) as you type.
- **Keyboard-only screenplay writing**: ↑ / ↓ move between lines; every
  suggestion list (locations, characters, times, cue extensions, transitions,
  shots, parentheticals) is driven with ↑ / ↓ and taken with Enter or Tab;
  Alt+↑/↓ changes INT./EXT. and Alt+Shift+↑/↓ the time of day; ← / → at the
  ends of the set field reach the pickers. All listed in the shortcut sheet (?).
- **New scenes get a floor-plan setup**: a scene heading written in the
  screenplay editor creates a setup named after it, with one example camera
  (Camera A, Shot 1) and no actor, without switching away from the setup you
  have open. Imported or pasted drafts don't, and a scene number that already
  has a setup is left alone. Reports → "Create setup" builds the same.

### Changed

- The screenplay suggestions are the editor's own lists instead of the
  browser's autocomplete, so they look the same everywhere and work from the
  keyboard.

## [1.2.0] — 2026-10-11

### Added

- **Daily production report** in Schedule (Day report): progress from the
  continuity log, running totals to date, cast times from the Exhibit G sheet,
  delays / accidents / remarks; own Print and PDF. The export-studio DPR gains
  the same sections.
- **Exhibit G form PDF** in the union form's layout (US Letter).
- **Shooting schedule PDF** in the classic block-per-scene layout, with cast
  names.
- **Cast sides**: one highlighted sides PDF per performer for a shooting day,
  zipped, from the call sheet; sides filtered to a character highlight that
  character's lines.
- **Cloud save-back**: open projects from Google Drive (new) or Nextcloud,
  save them back to the same file, and get asked — save a copy or replace —
  when someone else saved in between (ETag / modifiedTime checks).
- Pasting a new draft over a script now goes through the same compare → mark
  changes → keep history flow as importing a file.
- **Merging cloud saves**: when someone saved the same Drive or Nextcloud file
  since you opened it, your save merges with theirs — changes on either side
  are kept, and only a value both of you changed differently is put to you
  (mine / theirs per item). The merge is one undo step.
- **Final Draft breakdown tags** import with the screenplay: Tagger elements
  (props, wardrobe, vehicles, stunts…) become breakdown elements on the lines
  they were tagged on.
- **Schedule import from CSV**: one-liner or stripboard exports from other
  scheduling tools or spreadsheets — day columns or "Day 3 / End of Day 2"
  rows, scene numbers matched to the screenplay, meals and moves as banners.

### Changed

- Decluttered UI: quiet top bar (ghost buttons, neutral icons), panel tabs and
  view switchers that never break labels or truncate the active tab, quieter
  shot-list, equipment and script toolbars, calmer inspector sections.
- Fixed overlapping text in the schedule's day headers and the shot-list
  toolbar.
- Entry bundle 471 → 362 KiB: dashboard, quick search, on-set mode and the DMX
  view load on demand.
- Equipment, script and context code split into focused files (item and
  package dialogs, gear options, A/V script view, element clipboard).
- Every project write in a component is now a named command (ratchet at 0);
  ~175 more light/dark class pairs moved to tokens or `dark:` variants;
  equipment list edits moved out of the main context.
- Dependency updates (from Dependabot #15).

### Migration

- Project schema v35 (stamp only): optional `productionReportNotes`.

## [1.1.0] — 2026-10-10

Production paperwork release: the reports an AD and a script supervisor hand
out every day, built from the data the app already has.

### Added

- **Page counts in eighths** — every scene measured on a standard 55-line
  Courier page, shown in the scene list, strips, one-liner and call sheets;
  overridable per scene.
- **Breakdown sheets & prop report** — one sheet per scene (cast, stunts,
  extras, props, wardrobe, vehicles, effects…) and a prop report built from the
  tagged screenplay.
- **Script colour highlighter** — highlight by character (with name mentions),
  location or breakdown category; colours per character are editable.
- **Locked pages & revisions** — lock page breaks (A-pages, omitted pages) and
  mark revised lines with the standard revision colour sequence; both carry
  into the lined-script PDF.
- **Final Draft export** (`.fdx`), alongside the existing import.
- **One-liner & shooting schedule** in the schedule, with page totals at each
  day break and optional breakdown elements.
- **Day out of days** — cast, stunts, background and any breakdown category,
  derived from the strips; manual travel / fitting / rehearsal / holiday cells;
  drop-and-pickup rule (WD/PW). Lives in Schedule.
- **What-if while dragging strips** — page, day-length and paid-day impact
  before you drop.
- **Performers production time report (SAG-AFTRA Exhibit G)** — filled from
  the schedule; warns about meal penalties, short meals, forced calls,
  overtime (day or weekly contract) and minors' hours, with per-sheet rule
  limits. On-set **cast clock** stamps times with one tap.
- **Location scouting** — notes, ratings, status and photos (EXIF date/GPS)
  per location, including set candidates.
- **Budget top sheet** with account numbers.
- **Call sheet email draft** with the PDF downloaded alongside.
- **Bigger storyboards in the shot list** (S/M/L/XL), also reflected in the
  shot-list print and PDF.
- **Print or export any single report** — every report has its own Print and
  PDF button, and print uses the same document as the PDF.
- **Getting started checklist**, keyboard shortcut sheet (`?`), empty states
  and panel headers across modules; new production icons in the toolbar.
- Example data for every new module when "fill empty modules with examples"
  is chosen, including a sample Exhibit G sheet.

### Changed

- Stripboard print/PDF fills each strip edge to edge in the board's
  INT/EXT × DAY/NIGHT colours.
- Phone layout: top bar, panel tabs and view switchers compact to icons; the
  production module menu opens as a bottom sheet.
- Contrast raised to WCAG AA across the theme (accent, muted text, status
  colours); unlabelled form controls named. Checked by axe in every module, in
  light and dark.
- Schedule derivations (DOOD, one-liner, what-if) index their lookups — about
  10× faster on a 40-day schedule.
- Typing in a field merges into one undo step.
- More writes go through named commands (production details, takes,
  logistics, day filters), so undo entries say what changed.
- The language switch is hidden for now; the app is English-only.

### Removed

- The backup-reminder pop-up.

### Migration

- Project schema v34 (stamp only). New optional fields: page-length overrides,
  revision marks and page locks, DOOD overrides and drop rule, performer time
  reports (with `contract` and per-sheet `limits`), location scouts. Older
  projects open unchanged.

## [1.0.2] — 2026-09-29

### Added

- **Nextcloud/WebDAV backup & restore** — manual `.osd` up- and download to
  your own server from the project dashboard's cloud dialog (Basic auth with
  an app password, remembered only on request). Listed server backups import
  back through the file-import path.
- **Stale-backup reminder** — the dashboard names the last backup
  ("last backup 12 days ago") once it is over 7 days old. Every
  project-level artifact (file, package, cloud upload) stamps the clock.
- **Persistent browser storage** — the app asks for the persistent storage
  bucket at startup so browsers do not quietly evict productions.

## [1.0.1] — 2026-09-29

### Added

- **True Hollywood screenplay PDF** — US Letter, 12pt Courier on the classic
  60-column grid (action full-width, character cues 2.2", parentheticals
  1.6", dialogue 1.0" × 3.5", transitions flush right), single-spaced with
  blank lines between blocks.
- **Title-page cover in the PDF** — prints first on its own page when enabled
  (mirroring the print view) and replaces the paperwork title block; without
  it the block stays as the production's name on the page. The cover Date
  field suggests today's date.
- **Screenplay export options** — Bold characters and Scene numbers
  checkboxes in the export studio, driving print preview and PDF alike
  (both off/on by Hollywood default respectively).
- **Cloud export (manual backup)** — save any production as an `.osd`
  package to your own Google Drive from the project dashboard (Google button
  next to Storage, one-click sign-in, same-name refresh in place). One-way
  backup, not sync; Drive file scope only.
- **Visible version + support** — tiny `v1.0.1` stamp under the product name,
  full-size sponsor buttons in the toolbar, version/support footer on the
  dashboard, GitHub Sponsor button via `FUNDING.yml`.
- **Release automation** — pushing a `v*` tag publishes a GitHub Release with
  the changelog section and the built app attached.

### Changed

- Fountain and PDF export buttons sit side by side in the Script tab.
- Dependency updates via Dependabot (#8: GitHub Actions v7/v5; #11: React
  19.3, Vite 8.3, Vitest 5, TypeScript 5.9 and more; #12: patch round).
- Byte-array downloads funnel through a `bytesToBlob` helper, keeping the
  build forward-compatible with newer `@types/node` (no behaviour change).

## [1.0.0] — 2026-09-26

First public open-source release. A free, local-first production planning
suite: lined script, floor plan, shot list, storyboard and equipment manifest,
plus scheduling, call sheets, crew and cast, budget, locations, tasks, mood
boards, logistics, rigging, power and an on-set continuity log — in one
browser tab, with no account and no backend.

### Added

- **Script suite** — screenplay editor (WYSIWYG + Fountain), lined coverage
  with drag-adjustable linings, AV two-column script, scene-number locking
  (`3A` inserts, omitted-scene handling), title page with draft stamp, and
  location links from scene headings.
- **Floor plan & blocking** — scaled canvas with actors, cameras (FOV cones,
  focal length, sensor), lights with beams and modifier stacks, props,
  walls/doors/windows, streets, shapes, reference images, waypoints with
  rotation, group animation, and storyboard thumbnails on the plan.
- **Shot list** — cards + production table, insert-between-shots numbering
  that never renumbers the plan, camera re-lettering that keeps blocking,
  all-scenes view.
- **Storyboard & viewfinder** — one frame per shot and per camera keyframe,
  drag-to-reorder board order, simulated optical finder with guides, live
  device-camera capture stored as storyboard art, per-camera exposure settings.
- **Equipment manifest** — derived from the plan (camera packages, fixtures
  with Kelvin/beam, track, props, cables), current-scene + all-scenes truck
  package, spreadsheet/cards views, presets and brand/model catalog.
- **Scheduling & call sheets** — stripboard (scenes, setups, shots), production
  calendar, coverage matrix, per-day call sheets with readiness warnings,
  per-person calls and pick-ups, per-location maps, draft watermark.
- **Continuity log** — take log + shooting-day checklist as one page, sticky
  columns, plan-vs-actual separation, pickup numbering, file-name
  reconciliation, **DaVinci Resolve metadata CSV export** (byte-identical
  headers, verified by test).
- **Crew, cast & contacts** — departments, key-role assignment, cast ↔
  character links, headshots with reversible framing, rates, CSV in/out,
  printable contact list.
- **Budget & day needs** — derived from crew + plan + schedule, per-day /
  per-week / flat rates, per-rate VAT with EU presets, above/below-the-line,
  unpriced-is-flagged (never silent zero), print + CSV.
- **Locations, tasks, mood boards, logistics** — keyless OpenStreetMap
  picker with reverse geocoding, kanban, collage boards with palette
  extraction, cases/containers with unknown-propagating utilisation.
- **Technical planning** — fixture database (curated + Open Fixture Library
  snapshot + custom profiles, no wattage guessed from model names), DMX patch
  with overlap detection, truss/rigging loads, power with per-truss and
  per-phase balance, cable runs measured along drawn routes. Planning aids
  only — not engineering certification.
- **Reports & export** — breakdown, sides, stripboard/calendar/coverage
  prints, DMX patch sheet, continuity report, contact list, blueprint PNG,
  JSON backup, `.osd` portable packages, and a one-click complete package.
- **Platform** — IndexedDB-first local storage with localStorage fallback,
  offline-capable static build (GitHub Pages), dark/light themes, undo/redo,
  touch + keyboard support, workspace presets, PDF exports.

### Fixed

- Storage is per-project so one heavy production can't evict the others;
  imports land beside open work instead of overwriting it.

### Notes

- Missing technical data is shown as `unknown`, never silently counted as `0`.
- Quantities are stored in explicit canonical SI units; display units convert
  at the boundary only.
- License: GPL-3.0 — see [LICENSE](LICENSE).
- Support the project: [GitHub Sponsors](https://github.com/sponsors/koosoli)
  · [Buy Me a Coffee](https://buymeacoffee.com/koosoli).
