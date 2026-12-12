# Outside documents in a production folder

Open **Export & Print Studio → Production folder**. Add sections one at a time
or drop multiple files into **Sections in print order**. Use the arrows to
reorder them and **Preview whole folder** to check the assembled pages.

| Input | Result |
| --- | --- |
| Unlocked PDF | **Import PDFs** keeps the original pages, including mixed orientations. |
| Word `.docx` | **Import Word or Canvas** reflows main-body paragraphs, headings, basic bold/italic/underline, lists and tables onto PDF pages. |
| JSON Canvas `.canvas` | **Import Word or Canvas** creates a vector overview of cards, groups and connections. Notes that cannot fit continue on extra pages. URLs and file nodes are labels; referenced files and backgrounds are not fetched. |

For an editable Word draft, choose a document in **Documents** and use
**Append Word**. Text and tables are added after the existing draft as one
undoable edit. This option is unavailable for photo covers. Save legacy `.doc`
files as `.docx` first. Use a PDF exported from the original application for
images, headers, footers, precise styles, pagination or exact visual layout.

## Merge without rebuilding a document

1. Choose **Merge PDFs**. Drop files onto the dialog, choose files, or add an
   existing imported PDF from the folder. You can mix all three formats.
2. Move sources up or down. Leave the page field blank for all pages, or enter
   `3, 1-2` to put page 3 before pages 1 and 2. Numbers refer to the source
   document, starting at 1. Repeated pages are allowed.
3. Enter a name. **Download PDF** saves the combined pages directly without
   folder numbering. **Add to production folder** adds the result as one
   section. Existing sections stay in place; remove any duplicates from the
   order before exporting the full packet.

The merge queue lasts until the dialog closes. Source files are read locally.
Imported snapshots use the existing PDF asset store, so include media when
saving a portable `.osd` project. The Word and Canvas originals are not embedded.

## Implementation notes

- Production writing, folder assembly and local assets (plan §§5.2–5.3).
  Existing document blocks, folder PDF metadata and asset IDs are reused.
  No new persisted fields, migrations, dependencies or online services.
- The merge queue, ranges and import errors are session UI. Attached sections
  and appended blocks use project history and existing collaboration boundaries.
  Binary files stay outside shared state. Conversion runs in the static build.
- `folderDocuments.test.ts` checks parsing, geometry, invalid inputs, page
  selection and PDF composition. `e2e/folder-documents.spec.ts` exercises
  Word editing, preview, merging, downloading and adding a section.
