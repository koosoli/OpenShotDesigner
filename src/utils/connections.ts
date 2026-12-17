/**
 * Download helpers for the Technical Connections workspace.
 *
 * Everything here derives from the same domain functions the canvas and the
 * patch view use: the CSV is `connectionPatchCsv(buildConnectionPatchRows(...))`
 * and the PDFs come from `connectionsPdf.ts`. Nothing re-types a cable row.
 */
import type { Project } from '../types';
import {
  buildConnectionPatchRows,
  connectionPatchCsv,
  type ConnectionDiagram,
} from '../domain/connections';
import { bytesToBlob, downloadBlob, downloadCsv, safeFileName } from './download';
import {
  buildConnectionsPdfFilename,
  createConnectionsDiagramPdf,
  createConnectionsPatchListPdf,
} from './pdf/connectionsPdf';
import { resolvePdfImageBytes } from './pdf/imageBytes';

const productionTitleOf = (project: Project): string =>
  project.title?.trim() || 'Untitled production';

/** CSV text for one diagram's derived patch list. */
export const connectionPatchCsvForDiagram = (diagram: ConnectionDiagram): string =>
  connectionPatchCsv(buildConnectionPatchRows(diagram));

/** Filesystem-safe CSV filename for one diagram's patch list. */
export const connectionPatchCsvFilename = (
  productionTitle: string,
  diagramName: string,
): string => {
  const base = safeFileName(
    `${productionTitle || 'Untitled production'}_${diagramName || 'connections'}_patch-list`,
    'technical-connections_patch-list',
  );
  return `${base}.csv`;
};

/** Download one diagram's patch list as CSV (Excel-safe UTF-8 BOM). */
export const downloadConnectionPatchCsv = (
  project: Project,
  diagram: ConnectionDiagram,
): void => {
  downloadCsv(
    connectionPatchCsvForDiagram(diagram),
    connectionPatchCsvFilename(productionTitleOf(project), diagram.name),
    { excelBom: true },
  );
};

const resolveLogoPng = async (project: Project): Promise<Uint8Array | undefined> => {
  const resolved = await resolvePdfImageBytes(project.logo);
  if (!resolved || !resolved.mimeType.includes('png')) return undefined;
  return resolved.bytes;
};

const diagramPdfInput = async (project: Project, diagram: ConnectionDiagram) => {
  const logoPngBytes = await resolveLogoPng(project);
  return {
    productionTitle: productionTitleOf(project),
    diagrams: [diagram],
    ...(logoPngBytes ? { logoPngBytes } : {}),
  };
};

const pdfFilenameFor = (
  project: Project,
  diagram: ConnectionDiagram,
  kind: 'diagram' | 'patch-list',
): string => {
  const date = project.date && /^\d{4}-\d{2}-\d{2}$/.test(project.date) ? project.date : undefined;
  return buildConnectionsPdfFilename({
    productionTitle: productionTitleOf(project),
    diagramName: diagram.name,
    kind,
    ...(date ? { date } : {}),
  });
};

/** Build and hand the browser a diagram sheet PDF for one diagram. */
export const downloadConnectionDiagramPdf = async (
  project: Project,
  diagram: ConnectionDiagram,
): Promise<string> => {
  const input = await diagramPdfInput(project, diagram);
  const bytes = await createConnectionsDiagramPdf(input);
  const filename = pdfFilenameFor(project, diagram, 'diagram');
  downloadBlob(bytesToBlob(bytes, 'application/pdf'), filename);
  return filename;
};

/** Build and hand the browser a patch-list PDF for one diagram. */
export const downloadConnectionPatchListPdf = async (
  project: Project,
  diagram: ConnectionDiagram,
): Promise<string> => {
  const input = await diagramPdfInput(project, diagram);
  const bytes = await createConnectionsPatchListPdf(input);
  const filename = pdfFilenameFor(project, diagram, 'patch-list');
  downloadBlob(bytesToBlob(bytes, 'application/pdf'), filename);
  return filename;
};
