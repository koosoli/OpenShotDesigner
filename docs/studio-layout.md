# Project library and workspace layout

Open the library from the top-left app icon or **Project library** in the desktop navigator.
Create a production from a title (optionally with example scenes), import a copy, or use
**Open…** in a supported browser to keep saving to the same file. Search local productions
by title or director. **Continue** resumes the active production. The save icon offers a
package with media or a project-only JSON file.

On desktop, **Find a workspace** accepts a module name or task. Press Enter to open
the first match. The group headings fold and the rail can collapse to icons.
Use **Pages** for full workspaces or **Tabs** to keep them beside the plan. Drag the
inspector edge to resize it, or use the horizontal arrows to cycle widths.
**Focus floor plan** in the top-right plan controls temporarily hides both panels.
Use the same control to restore them. On phones, resize the bottom sheet with the
arrows and open **More tools** for tools that do not fit above it.

## Working in the panels

- Pin a workspace beside its title to put it near the top of the desktop navigator
  and in the compact tab strip. Pins are a preference on this device.
- With nothing selected, **Jump to settings** opens a section of the inspector
  and moves keyboard focus to it.
- The shot list uses cards when docked in a narrow panel. Select **Table** or
  **Cards** to override the automatic layout while the panel stays open.
- Drag **Card size** in Storyboard to compare more frames or inspect larger ones.
  The slider has no effect on printed frame sizes. In Moodboard, use **Add images**
  at the top of the destination section.
- Search Crew to open matching departments. Use **Clear filters** to return to
  the directory. Phone and email links work separately from editing a person.
- Open a task by its title. On wide panels the editor sits beside the board;
  on phones swipe across the columns.
- In **Power**, **Rigging** and **Logistics**, the shortcuts above the form
  open a section and move focus to its heading. In narrow panels use **Jump to
  section**. The report button stays in the header when sections are closed.
- The Logistics day selector scopes both fleet totals and the load list.
  Unrouted containers stay visible. A container with an unknown rolled-up
  weight is excluded and counted separately. If no weight is known, the
  summary says **Unknown** and the report prints a dash.
- **Locations** searches name, address, type and scouting status. Results stay
  in place while editing a match. Clear search to see the full list.
- In **Documents**, select **Focus** to hide template and formatting tools
  and **Show tools** to restore them without closing the editor.
- In **Run of show**, click a timeline segment or use **Jump to cue** to
  edit a cue. The strip spans the resolved cues rather than the whole day.
- In **Continuity**, use **Jump to take** from either the log or the binder.
  The menu includes slate, take number, rating and file name when available.

## Implementation notes

- Scope: workspace navigation and local library presentation (plan §§1.1, 5, 6).
- Filters, plan focus, card size and layout overrides are local session UI only.
  Pins reuse the existing device preference. No project fields,
  schema version, migrations, collaboration documents or presence changes.
- No dependencies or network services added. The logo and library illustration bundle locally
  for standalone and GitHub Pages builds.
- `e2e/studio-layout.spec.ts` covers filtering, resuming, focus and restore,
  keyboard navigation, pins, inspector navigation, contact search, docked shot
  controls and the mobile drawing palette.
- The production desk changes cover technical planning, scheduling, documents
  and location scouting (including plan §§4.1, 13 and 24). New navigation,
  search and writing focus are local session UI. Fleet summaries and timeline
  positions are derived, not stored. `e2e/production-desks.spec.ts` covers the
  seven desks; domain tests cover cue timing, scope and unknown weights.
