import type { SectionPdfContext, RenderedPdf } from './exportStudio';
import { renderSvgToPngBytes } from '../exportFloorPlanPng';
import { createFloorPlanPdf, buildFloorPlanPdfFilename } from './floorPlanPdf';

/** The blueprint and optional 3D sheet share one export snapshot. */
export async function renderFloorPlanSection(ctx: SectionPdfContext,
  header: { title: string; date?: string; logoPngBytes?: Uint8Array }): Promise<RenderedPdf> {
  const showBlueprint = ctx.includeBlueprint !== false;
  if (showBlueprint && !ctx.floorPlanSvg) throw new Error('The floor plan blueprint is still preparing.');
  const { activeSetup, project } = ctx;
  const png = showBlueprint && ctx.floorPlanSvg ? await renderSvgToPngBytes(ctx.floorPlanSvg, {
    stampTitle: false, includeDrawingBounds: !ctx.blueprintHasCustomViewport,
    title: project.title, subtitle: `SCENE ${activeSetup.sceneNumber}: ${activeSetup.name}`,
  }) : undefined;
  const bytes = await createFloorPlanPdf({
    productionTitle: header.title, sceneName: `Scene ${activeSetup.sceneNumber}: ${activeSetup.name}`,
    ...(header.date ? { date: header.date } : {}),
    ...(png ? { imageBytes: png, mimeType: 'image/png' } : {}),
    includeBlueprint: showBlueprint, scene3dSnapshot: ctx.scene3dSnapshot, logoPngBytes: header.logoPngBytes,
    format: { ...ctx.blueprintFormat, showPageNumbers: ctx.showPageNumbers ?? ctx.blueprintFormat?.showPageNumbers },
  });
  return { bytes, filename: buildFloorPlanPdfFilename({ productionTitle: header.title }) };
}
