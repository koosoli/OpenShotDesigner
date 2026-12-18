import { PDFDocument } from 'pdf-lib';
import type { SectionPdfContext, RenderedPdf } from './exportStudio';
import { renderSvgToPngBytes } from '../exportFloorPlanPng';
import { createFloorPlanPdf, buildFloorPlanPdfFilename } from './floorPlanPdf';
import { stampPacketPageNumbers } from './packetPageNumbers';
import { startPrintPage } from '../../domain/printing/presentation';

/** The blueprint and optional 3D sheet share one export snapshot. */
export async function renderFloorPlanSection(ctx: SectionPdfContext,
  header: { title: string; date?: string; logoPngBytes?: Uint8Array }): Promise<RenderedPdf> {
  try { return await renderFloorPlanSceneSet(ctx, header); }
  finally { ctx.floorPlanScenesDone?.(); }
}

async function renderFloorPlanSceneSet(ctx: SectionPdfContext,
  header: { title: string; date?: string; logoPngBytes?: Uint8Array }): Promise<RenderedPdf> {
  const showBlueprint = ctx.includeBlueprint !== false;
  const { project } = ctx;
  const filename = buildFloorPlanPdfFilename({ productionTitle: header.title });
  const showPageNumbers = ctx.showPageNumbers ?? ctx.blueprintFormat?.showPageNumbers;

  const renderScene = async (
    setup: typeof ctx.activeSetup, label: string | undefined, svg: SVGSVGElement | null | undefined, customViewport: boolean,
    scene3dSnapshot: SectionPdfContext['scene3dSnapshot'], numbers: boolean | undefined,
  ) => {
    if (showBlueprint && !svg) throw new Error('The floor plan blueprint is still preparing.');
    const png = showBlueprint && svg ? await renderSvgToPngBytes(svg, {
      stampTitle: false, includeDrawingBounds: !customViewport,
      title: project.title, subtitle: `SCENE ${setup.sceneNumber}: ${setup.name}${label ? ` — ${label}` : ''}`,
    }) : undefined;
    return createFloorPlanPdf({
      productionTitle: header.title, sceneName: `Scene ${setup.sceneNumber}: ${setup.name}${label ? ` — ${label}` : ''}`,
      ...(header.date ? { date: header.date } : {}),
      ...(png ? { imageBytes: png, mimeType: 'image/png' } : {}),
      includeBlueprint: showBlueprint, scene3dSnapshot, logoPngBytes: header.logoPngBytes,
      format: { ...ctx.blueprintFormat, showPageNumbers: numbers },
    });
  };

  const scenes = ctx.floorPlanScenes;
  if (!scenes || scenes.length < 2) {
    // A single ticked scene still goes through its own preparation.
    const only = scenes?.[0];
    const prepared = only ? await only.prepare() : undefined;
    const bytes = await renderScene(only?.setup ?? ctx.activeSetup, only?.label, prepared ? prepared.svg : ctx.floorPlanSvg,
      prepared ? prepared.customViewport : !!ctx.blueprintHasCustomViewport,
      prepared ? prepared.scene3dSnapshot : ctx.scene3dSnapshot, showPageNumbers);
    return { bytes, filename };
  }

  // Several scenes: one document per scene, joined and numbered as one.
  const merged = await PDFDocument.create();
  merged.setTitle(`${ctx.blueprintFormat?.title?.trim() || 'Floor Plan'} - ${header.title}`);
  for (const scene of scenes) {
    const prepared = await scene.prepare();
    const bytes = await renderScene(scene.setup, scene.label, prepared.svg, prepared.customViewport, prepared.scene3dSnapshot, false);
    const part = await PDFDocument.load(bytes);
    (await merged.copyPages(part, part.getPageIndices())).forEach((page) => merged.addPage(page));
  }
  if (showPageNumbers !== false) await stampPacketPageNumbers(merged, startPrintPage(ctx.blueprintFormat?.startPage));
  return { bytes: await merged.save(), filename };
}
