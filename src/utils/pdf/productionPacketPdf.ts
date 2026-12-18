import { PDFDocument, type PDFPage } from 'pdf-lib';
import { isBuiltInPrintSection, PRINT_SECTION_LABELS } from '../../domain/printing/productionFolder';
import type { FolderPresentation } from '../../domain/printing/presentation';
import type { PagePlacement } from '../../domain/printing/pagePlacement';
import { bytesToBlob, downloadBlob } from '../download';
import { buildPdfFilename, buildProductionPackZipFilename, zipPdfs } from './index';
import { renderSectionPdf, resolveProjectLogo, type SectionPdfContext, type PacketSection, type RenderedPdf } from './exportStudio';
import { copySectionPages } from './packetPages';
import { formatPdfPage, placePdfContent } from './pagePlacement';
import { readFolderPdf } from './folderPdfAssets';
import { renderPacketContents } from './packetContents';
import { stampPacketPageNumbers } from './packetPageNumbers';
import { stampPacketPages } from './packetPageStamp';
import { CONTENTS_SECTION, type PacketPage } from '../../domain/printing/pageLayout';
import { startPrintPage } from '../../domain/printing/presentation';
import { arrangePrintPages, sourcePageKey, type PrintSourcePage } from '../../domain/printing/pageArrangement';
import { folderContents } from '../../domain/printing/folderContents';

export type PacketPlacements = Partial<Record<string, PagePlacement>>;
export interface RenderedPacketPdf extends RenderedPdf {
  pageMap?: PacketPage[];
  removedPages?: PacketPage[];
}

export const folderSectionTitle = (section: string, ctx: SectionPdfContext, fallback?: string) =>
  section === 'floorplan' && ctx.blueprintFormat?.title?.trim() ? ctx.blueprintFormat.title.trim()
    : isBuiltInPrintSection(section) ? PRINT_SECTION_LABELS[section] : fallback ?? section;

export async function renderFolderSection(section: string, ctx: SectionPdfContext): Promise<RenderedPdf> {
  if (isBuiltInPrintSection(section)) return renderSectionPdf(section, ctx);
  const pdf = ctx.project.productionFolder?.pdfs?.find((item) => item.id === section);
  if (!pdf) throw new Error('This PDF is missing from the production folder.');
  return { bytes: await readFolderPdf(pdf), filename: pdf.name.toLowerCase().endsWith('.pdf') ? pdf.name : pdf.name + '.pdf' };
}

export async function renderPacketPdf(
  sections: readonly string[], ctx: SectionPdfContext, placements: PacketPlacements = {}, presentation?: FolderPresentation,
): Promise<RenderedPacketPdf> {
  if (!sections.length) throw new Error('Choose at least one section for the print package.');
  const folder = presentation !== undefined || sections.length > 1;
  if (!folder && !placements[sections[0]] && !ctx.project.productionFolder?.pageLayouts?.[sections[0]]) {
    return renderFolderSection(sections[0], ctx);
  }
  const options = presentation ?? {};
  const production = ctx.project.title.trim() || 'Untitled production';
  const title = options.title?.trim() || `${production} — Production folder`;
  const showNumbers = folder && options.showPageNumbers !== false;
  const packet = await PDFDocument.create();
  packet.setTitle(title);
  type SourcePage = { info: PacketPage; source: PrintSourcePage };
  const candidates: SourcePage[] = [];
  const sourceDocuments = new Map<string, PDFDocument>();
  let singleFilename = '';
  const overrides = ctx.project.productionFolder?.pageLayouts;
  for (const section of sections) {
    const { bytes, filename, pageOrigins } = await renderFolderSection(section, folder
      ? { ...ctx, showPageNumbers: false, coverTitle: options.title?.trim() } : ctx);
    singleFilename = filename;
    const title = folderSectionTitle(section, ctx, filename);
    const document = await PDFDocument.load(bytes);
    sourceDocuments.set(section, document);
    document.getPageIndices().forEach((offset) => {
      const sectionPage = offset + 1;
      const origin = pageOrigins?.[offset];
      const source = origin ? { section, page: origin.page, dayId: origin.dayId } : { section, page: sectionPage };
      candidates.push({ source, info: { section, sectionPage, title: origin?.title ?? title, source } });
    });
  }
  const { visible, removed } = arrangePrintPages(candidates, folder ? ctx.project.productionFolder?.pageArrangement : undefined);
  if (!visible.length) throw new Error('All pages are removed from the folder. Restore pages to print it.');
  const visibleBySection = new Map<string, SourcePage[]>();
  for (const entry of visible) {
    const section = entry.info.section;
    const group = visibleBySection.get(section) ?? [];
    group.push(entry);
    visibleBySection.set(section, group);
  }
  const copies = new Map<string, PDFPage>();
  // Copy visible pages only so omitted page objects are never written to the output.
  for (const [section, group] of visibleBySection) {
    const pages = await copySectionPages(packet, sourceDocuments.get(section)!, placements[section],
      group.map(({ info }) => info.sectionPage - 1));
    pages.forEach((page, offset) => {
      const { info, source } = group[offset];
      const override = overrides?.[section]?.[info.sectionPage];
      formatPdfPage(page, override);
      if (showNumbers && (!isBuiltInPrintSection(section) || override?.orientation)) {
        const crop = page.getCropBox();
        const height = page.getRotation().angle % 180 === 0 ? crop.height : crop.width;
        const scale = Math.max(.35, 1 - 27 / height);
        placePdfContent(page, { scale, x: (1 - scale) / 2, y: 0 });
      }
      copies.set(sourcePageKey(source), page);
    });
  }
  const pageMap = visible.map(({ info }) => info);
  for (const { source } of visible) packet.addPage(copies.get(sourcePageKey(source))!);
  if (folder && options.contents) {
    const contentsLayout = folderContents(pageMap);
    const contents = await PDFDocument.load(await renderPacketContents({
      title, sections: contentsLayout.sections, insertionIndex: contentsLayout.insertionIndex, startPage: showNumbers ? options.startPage : 1,
    }));
    const pages = await packet.copyPages(contents, contents.getPageIndices());
    const first = contentsLayout.firstPage;
    pages.forEach((page, offset) => {
      formatPdfPage(page, overrides?.[CONTENTS_SECTION]?.[offset + 1]);
      packet.insertPage(first + offset, page);
    });
    pageMap.splice(first, 0, ...pages.map((_, offset) => ({ section: CONTENTS_SECTION, sectionPage: offset + 1, title: 'Contents' })));
  }
  if (showNumbers) {
    const start = startPrintPage(options.startPage);
    pageMap.forEach((page, index) => { page.folio = start + index; });
    await stampPacketPageNumbers(packet, start);
  }
  if (folder && options.stamp) {
    await stampPacketPages(packet, options.stamp, options.stamp.logo ? await resolveProjectLogo(ctx.project) : undefined);
  }
  const filename = folder ? buildPdfFilename({ production, document: 'production-folder', qualifier: options.title?.trim() })
    : singleFilename;
  return { bytes: await packet.save(), filename, pageMap, removedPages: removed.map(({ info }) => info) };
}

export type ProductionPackPdfSection = string;

export interface ProductionPackPdfZipOptions {
  /** Override the default core document selection. */
  sections?: readonly ProductionPackPdfSection[];
  placements?: PacketPlacements;
}

const CORE_PRODUCTION_PACK_SECTIONS: readonly ProductionPackPdfSection[] = [
  'shotlist',
  'equipment',
  'continuity',
  'camerareport',
  'soundreport',
  'storyboard',
  'floorplan',
];

type SectionPdfRenderer = (section: PacketSection, ctx: SectionPdfContext) => Promise<RenderedPdf>;

/** A section that could not be rendered, and why. */
export interface ProductionPackFailure {
  section: ProductionPackPdfSection;
  reason: string;
}

export interface ProductionPackResult {
  documents: RenderedPdf[];
  /** Sections that failed. Empty when the pack is complete. */
  failures: ProductionPackFailure[];
}

/**
 * Render the core paperwork, isolating one document's failure from the rest.
 *
 * Isolation is right: a missing live floor-plan SVG must not cost the producer
 * the other six documents. Isolation SILENTLY was not. This used to return
 * only the successes, so a pack missing its call sheet was indistinguishable
 * from a complete one — you get a ZIP, you hand it out, and the gap turns up
 * on the shooting day. The failures now travel with the result so the caller
 * can say what is not in the archive.
 */
export const renderProductionPackPdfs = async (
  ctx: SectionPdfContext,
  options: ProductionPackPdfZipOptions = {},
  render: SectionPdfRenderer = renderSectionPdf,
): Promise<ProductionPackResult> => {
  const documents: RenderedPdf[] = [];
  const failures: ProductionPackFailure[] = [];
  for (const section of options.sections ?? CORE_PRODUCTION_PACK_SECTIONS) {
    try {
      const rendered = await (isBuiltInPrintSection(section) ? render(section, ctx) : renderFolderSection(section, ctx));
      const placement = options.placements?.[section];
      const overrides = ctx.project.productionFolder?.pageLayouts?.[section];
      if (!placement && !overrides) {
        documents.push(rendered);
        continue;
      }
      const pdf = await PDFDocument.load(rendered.bytes);
      pdf.getPages().forEach((page, offset) => {
        if (placement) placePdfContent(page, placement);
        formatPdfPage(page, overrides?.[offset + 1]);
      });
      documents.push({ ...rendered, bytes: await pdf.save() });
    } catch (error) {
      failures.push({
        section,
        reason: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
  return { documents, failures };
};

/**
 * Render the core paperwork and download it as one deterministic ZIP archive.
 *
 * Returns the filename AND whatever could not be rendered, so the caller can
 * tell the user the pack is short a document rather than letting them assume
 * a ZIP is a complete ZIP.
 */
export const downloadProductionPackPdfZip = async (
  ctx: SectionPdfContext,
  options?: ProductionPackPdfZipOptions,
): Promise<{ filename: string; failures: ProductionPackFailure[] }> => {
  const { documents, failures } = await renderProductionPackPdfs(ctx, options);
  if (documents.length === 0) throw new Error('No production-pack PDFs could be created.');
  const filename = buildProductionPackZipFilename((ctx.project.title || 'Untitled production'));
  const files = Object.fromEntries(documents.map((document, index) => {
    const position = String(index + 1).padStart(String(documents.length).length, '0');
    const name = document.filename.replace(/[\\/:*?"<>|]/g, '_');
    return [`${position}-${name}`, document.bytes];
  }));
  const archive = zipPdfs(files);
  downloadBlob(bytesToBlob(archive, 'application/zip'), filename);
  return { filename, failures };
};
