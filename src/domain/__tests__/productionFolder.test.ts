import { describe, expect, it } from 'vitest';
import { createProject } from '../../utils/projectLibrary';
import { collectProjectAssetIds, remapProjectAssetIds } from '../media/projectAssetReferences';
import { migrateProject } from '../migrations';
import { CALENDAR_PRINT_VIEWS, cloneProductionFolder, isProductionFolder, togglePrintView, type ProductionFolder } from '../printing/productionFolder';
import { indexStartPages, printPageLabel, startPrintPage } from '../printing/presentation';
import { blueprintViewport } from '../printing/blueprintViewport';

const annexId = 'folder-pdf-annex';
const folder: ProductionFolder = {
  sections: ['productioncover', 'synopsis', annexId, 'calendar'],
  pdfs: [{ id: annexId, name: 'Budget.pdf', pages: 2, assetId: 'asset-local-budget' }],
  placements: { [annexId]: { scale: .8, x: .1, y: .1 } },
  options: { calendar: { views: ['list', 'timeline', 'month'], month: '2026-12' } },
};

describe('production folder', () => {
  it('migrates schema 49 and accepts portable 3D framing and shot-list settings', () => {
    const previous = { ...createProject({ title: 'Winter unit' }), schemaVersion: 49, productionFolder: folder };
    expect(migrateProject(previous).project).toEqual({ ...previous, schemaVersion: 53 });
    const sceneView = { angle: 90, tilt: 45, zoom: 2, panX: .25, panY: 0, lighting: true, bounce: false, ambient: .4, lightTilt: 20 };
    const options = { ...folder.options, floorplan: { blueprint: false, scene3d: true, sceneView },
      shotlist: { thumbnails: true, thumbnailSize: 'XL' as const } };
    expect(isProductionFolder({ ...folder, options })).toBe(true);
    expect(isProductionFolder({ ...folder, options: { ...options, floorplan: { ...options.floorplan, sceneView: { ...sceneView, zoom: 0 } } } }))
      .toBe(false);
    expect(isProductionFolder({ ...folder, options: { ...options, shotlist: { thumbnails: true, thumbnailSize: 'A4' } } }))
      .toBe(false);
  });

  it('preserves legacy project content and clones page overrides against new PDF and day IDs', () => {
    const previous = { ...createProject({ title: 'Winter unit' }), schemaVersion: 48, productionFolder: folder };
    expect(migrateProject(previous).project).toEqual({ ...previous, schemaVersion: 53 });
    const source = { ...folder, sections: [...folder.sections, 'callsheets'], callSheetDayIds: ['day-old'],
      pageArrangement: { order: [{ section: annexId, page: 2 }], removed: [{ section: 'callsheets', dayId: 'day-old', page: 1 }] } };
    expect(isProductionFolder(source)).toBe(true);
    const copy = cloneProductionFolder(source, new Map([['day-old', 'day-new']]));
    expect(copy.pageArrangement).toEqual({
      order: [{ section: copy.pdfs?.[0].id, page: 2 }], removed: [{ section: 'callsheets', dayId: 'day-new', page: 1 }],
    });
    expect(copy.callSheetDayIds).toEqual(['day-new']);
    expect(isProductionFolder(copy)).toBe(true);
    expect(isProductionFolder({ ...source, pageArrangement: { order: [{ section: annexId, page: 0 }] } })).toBe(false);
  });

  it('migrates schema 47 and remaps individual sheet settings on imported PDFs', () => {
    const previous = { ...createProject({ title: 'Winter unit' }), schemaVersion: 47, productionFolder: folder };
    expect(migrateProject(previous).project).toEqual({ ...previous, schemaVersion: 53 });
    const copy = cloneProductionFolder({ ...folder, pageLayouts: { [annexId]: { '2': { orientation: 'portrait', scale: .8 } } } });
    expect(copy.pageLayouts?.[copy.pdfs![0].id]?.['2']).toEqual({ orientation: 'portrait', scale: .8 });
    expect(isProductionFolder(copy)).toBe(true);
  });
  it('migrates schema 46 without changing the existing order or attached PDFs', () => {
    const previous = { ...createProject({ title: 'Winter unit' }), schemaVersion: 46, productionFolder: folder };
    expect(migrateProject(previous).project).toEqual({ ...previous, schemaVersion: 53 });
  });

  it('migrates schema 45 exactly, including existing writer blocks', () => {
    const previous = createProject({ title: 'Winter unit' });
    previous.schemaVersion = 45;
    previous.productionDocuments = { intent: [{ kind: 'heading', runs: [{ text: 'Follow the rehearsals' }] }] };
    expect(migrateProject(previous).project).toEqual({ ...previous, schemaVersion: 53 });
  });

  it('keeps PDF references in project packages and remaps them during a copy', () => {
    const project = { ...createProject({ title: 'Budget' }), productionFolder: folder };
    expect(collectProjectAssetIds(project)).toEqual(['asset-local-budget']);
    const rewritten = remapProjectAssetIds(project, { 'asset-local-budget': 'asset-local-reimported' }).project;
    expect(collectProjectAssetIds(rewritten)).toEqual(['asset-local-reimported']);
    const copy = cloneProductionFolder(folder);
    const id = copy.pdfs![0].id;
    expect(id).not.toBe(annexId);
    expect(copy.sections[2]).toBe(id);
    expect(copy.placements?.[id]).toEqual(folder.placements?.[annexId]);
    expect(isProductionFolder(copy)).toBe(true);
  });

  it('rejects unknown sections and allows a missing attachment on collaborators’ devices', () => {
    expect(isProductionFolder(folder)).toBe(true);
    expect(isProductionFolder({ ...folder, pdfs: [{ id: annexId, name: 'Budget.pdf', pages: 2 }] })).toBe(true);
    expect(isProductionFolder({ ...folder, pdfs: [] })).toBe(false);
    expect(isProductionFolder({ ...folder, options: { calendar: { views: [] } } })).toBe(false);
  });

  it('orders multiple calendar views and retains at least one', () => {
    expect(togglePrintView(['month'], 'list', CALENDAR_PRINT_VIEWS)).toEqual(['list', 'month']);
    expect(togglePrintView(['list', 'month'], 'timeline', CALENDAR_PRINT_VIEWS)).toEqual(CALENDAR_PRINT_VIEWS);
    expect(togglePrintView(['month'], 'month', CALENDAR_PRINT_VIEWS)).toEqual(['month']);
  });

  it('counts all physical pages before assigning index ranges and labels', () => {
    expect(indexStartPages([1, 3, 5], 2, 1)).toEqual([1, 4, 7]);
    expect(indexStartPages([1, 3, 5], 2, 0, 10)).toEqual([12, 13, 16]);
    expect(printPageLabel(2, 9)).toBe('Page 3 of 9');
    expect(printPageLabel(2, 9, 10)).toBe('Page 12');
    expect(startPrintPage(0)).toBe(1);
    expect(startPrintPage(Infinity)).toBe(1);
  });

  it('validates print formatting before saving or receiving it', () => {
    expect(isProductionFolder({ ...folder, presentation: { title: 'Review packet', contents: true, startPage: 12 } })).toBe(true);
    expect(isProductionFolder({ ...folder, presentation: { startPage: -1 } })).toBe(false);
    expect(isProductionFolder({
      ...folder, options: { floorplan: { blueprint: true, scene3d: false, format: { orientation: 'diagonal' } } },
    })).toBe(false);
  });

  it('uses the size of the actual drawing and keeps its center in page-filling mode', () => {
    const input = {
      elements: [],
      images: [{ id: 'ref', url: '', visible: true, x: -250, y: -110, width: 200, height: 100,
        opacity: 1, locked: false, rotation: 0 }],
      zoom: { z: 1, panX: 0, panY: 0 },
    };
    const standard = blueprintViewport({ ...input, fillPage: false });
    const large = blueprintViewport({ ...input, fillPage: true });
    expect(large).toMatchObject({ fullWidth: 240, fullHeight: 140, fullMinX: -270, fullMinY: -130 });
    expect(standard.fullWidth).toBe(800);
    expect(large.fullMinX + large.fullWidth / 2).toBe(standard.fullMinX + standard.fullWidth / 2);
  });
});
