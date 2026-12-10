import { describe, expect, it } from 'vitest';
import { collectProjectAssetIds, remapProjectAssetIds } from '../media/projectAssetReferences';
import { createProject } from '../../utils/projectLibrary';
import { migrateProject } from '../migrations';
import { isProductionDocuments } from '../productionWriting/validation';
import { balanceWritingHeading, wrapWritingRuns } from '../productionWriting/layout';
import { mapWritingDocuments } from '../productionWriting/collections';
import { COVER_TEMPLATES } from '../productionWriting/coverTemplates';

describe('production documents', () => {
  it('keeps existing schema 50 covers and transfers the optional cover layout', () => {
    const cover = [{ kind: 'heading', runs: [{ text: 'Personal cover' }] }] as const;
    const legacy = { ...createProject({ title: 'Winter unit' }), schemaVersion: 50, productionDocuments: { cover } };
    const { project } = migrateProject(legacy);
    expect(project.schemaVersion).toBe(53);
    expect(project.productionDocuments).toEqual({ cover });
    const styled = { ...project.productionDocuments, coverStyle: 'pitch' as const };
    expect(isProductionDocuments(styled)).toBe(true);
    expect(isProductionDocuments({ ...styled, coverStyle: 'unknown' })).toBe(false);
    expect(mapWritingDocuments(styled, (blocks) => [...blocks])).toEqual(styled);
  });

  it('creates three editable layouts with the production title and available credits', () => {
    const project = { ...createProject({ title: 'Coastal unit' }), director: 'Rae Vale' };
    for (const template of COVER_TEMPLATES) {
      const cover = template.build(project);
      expect(cover.filter(({ kind }) => kind === 'heading')).toMatchObject([{ runs: [{ text: 'Coastal unit' }] }]);
      expect(cover.flatMap(({ runs }) => runs.map(({ text }) => text)).join(' ')).toContain('Rae Vale');
      expect(isProductionDocuments({ cover, coverStyle: template.id })).toBe(true);
    }
  });

  it('migrates schema 43 prose without changing its text or cover alignment', () => {
    const source = {
      schemaVersion: 43, setups: [], productionCoverText: 'A new film\r\n\r\nWinter unit',
      noteOfIntent: 'Observe the crew.\nFollow the action.',
    };
    const { project } = migrateProject(source);
    expect(project.schemaVersion).toBe(53);
    expect(project.productionDocuments).toEqual({
      cover: [
        { kind: 'paragraph', align: 'center', runs: [{ text: 'A new film' }] },
        { kind: 'paragraph', align: 'center', runs: [] },
        { kind: 'paragraph', align: 'center', runs: [{ text: 'Winter unit' }] },
      ],
      intent: [
        { kind: 'paragraph', runs: [{ text: 'Observe the crew.' }] },
        { kind: 'paragraph', runs: [{ text: 'Follow the action.' }] },
      ],
    });
    expect(project).not.toHaveProperty('productionCoverText');
    expect(migrateProject(project).project).toEqual(project);
    expect(source.noteOfIntent).toBe('Observe the crew.\nFollow the action.');
  });

  it('validates structured prose at the project boundary', () => {
    expect(isProductionDocuments({ cover: [{ kind: 'heading', runs: [{ text: 'Winter unit', bold: true }] }] })).toBe(true);
    expect(isProductionDocuments({ intent: [{ kind: 'paragraph', runs: [{ text: 10 }] }] })).toBe(false);
    expect(isProductionDocuments({ cover: [{ kind: 'img', runs: [{ text: 'Unsupported block' }] }] })).toBe(false);
  });

  it('preserves schema 44 text and packages references introduced by schema 45', () => {
    const project = createProject({ title: 'Winter unit' });
    const legacy = { ...project, schemaVersion: 44, productionDocuments: {
      cover: [{ kind: 'heading', runs: [{ text: 'Winter unit' }] }],
    } };
    expect(migrateProject(legacy).project.productionDocuments).toEqual(legacy.productionDocuments);
    project.productionDocuments = {
      cover: [{ kind: 'image', id: 'cover-image', assetId: 'asset-local-image', alt: 'Photo', width: .5 }],
      intent: [{ kind: 'table', id: 'table', width: 1, rows: [['Location'], ['Main stage']] }],
    };
    expect(isProductionDocuments(project.productionDocuments)).toBe(true);
    expect(collectProjectAssetIds(project)).toEqual(['asset-local-image']);
    const result = remapProjectAssetIds(project, { 'asset-local-image': 'asset-sha256-persistent' });
    expect(collectProjectAssetIds(result.project)).toEqual(['asset-sha256-persistent']);
    expect(result.project.productionDocuments?.intent).toEqual(project.productionDocuments.intent);
  });

  it('wraps across inline formatting and keeps soft line breaks and long words', () => {
    expect(wrapWritingRuns([
      { text: 'Early ' },
      { text: 'morning\n', bold: true },
      { text: '0123456789', italic: true },
    ], 8, () => 1)).toEqual([
      { runs: [{ text: 'Early' }], width: 5 },
      { runs: [{ text: 'morning', bold: true }], width: 7 },
      { runs: [{ text: '01234567', italic: true }], width: 8 },
      { runs: [{ text: '89', italic: true }], width: 2 },
    ]);
  });

  it('balances long cover headings without adding lines or splitting words', () => {
    const input = [{ text: 'The Last Hours at the Shore' }];
    const lines = balanceWritingHeading(input, 23, () => 1);
    expect(lines.map(({ runs }) => runs.map(({ text }) => text).join(''))).toEqual(['The Last Hours', 'at the Shore']);
    expect(balanceWritingHeading([{ text: 'International' }], 8, () => 1)).toEqual([
      { runs: [{ text: 'Internat' }], width: 8 }, { runs: [{ text: 'ional' }], width: 5 },
    ]);
  });
});
