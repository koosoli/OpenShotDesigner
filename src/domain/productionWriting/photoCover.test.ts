import { describe, expect, it } from 'vitest';
import { createProject } from '../../utils/projectLibrary';
import { collectProjectAssetIds, remapProjectAssetIds } from '../media/projectAssetReferences';
import { migrateProject } from '../migrations';
import { cloneProjectWithNewIds } from '../clone';
import { productionProject, productionView } from '../../collaboration/productionModel';
import { DEFAULT_PHOTO_COVER, isPhotoCover, photoImageBox, photoTitleBox, splitPhotoCover } from './photoCover';
import type { WritingBlock } from './document';

describe('photo cover', () => {
  it('fills and crops a frame without stretching the image', () => {
    expect(photoImageBox(100, 100, 200, 100, { x: .25, y: .5, zoom: 1 })).toEqual({ x: -25, y: 0, width: 200, height: 100 });
    expect(photoImageBox(100, 100, 100, 200, { x: 1, y: 1, zoom: 2 })).toEqual({ x: -100, y: -300, width: 200, height: 400 });
  });

  it('keeps dragged title geometry inside the photo and preserves the remaining cover text', () => {
    const blocks: WritingBlock[] = [{ kind: 'heading', runs: [{ text: 'Rising tides' }] }, { kind: 'paragraph', runs: [{ text: 'Harbour Unit' }] }];
    expect(splitPhotoCover(blocks)).toEqual({ heading: blocks[0], body: [blocks[1]] });
    const right = photoTitleBox('Rising tides', { ...DEFAULT_PHOTO_COVER.title, x: 1, y: 1 }, (_letter, size) => size * .5);
    const left = photoTitleBox('Rising tides', { ...DEFAULT_PHOTO_COVER.title, x: 0, y: 0 }, (_letter, size) => size * .5);
    expect(right.x - left.x).toBeCloseTo(right.travelX);
    expect(right.y - left.y).toBeCloseTo(right.travelY);
    expect(right.x + right.width).toBeLessThan(right.frameWidth);
    expect(right.y + right.height).toBeLessThan(right.frameHeight);
  });

  it('keeps the original image as a portable reference and restores local collaboration attachments by id', () => {
    const project = createProject({ title: 'Rising tides' });
    const legacy = { ...project, schemaVersion: 51, productionDocuments: { coverStyle: 'pitch' } };
    expect(migrateProject(legacy).project).toEqual({ ...legacy, schemaVersion: 53 });
    const image = { id: 'cover-image-one', assetId: 'asset-local-test-cover', name: 'still.jpg' };
    const photoCover = { ...DEFAULT_PHOTO_COVER, image };
    project.productionDocuments = { coverStyle: 'photo', photoCover };
    expect(isPhotoCover(photoCover)).toBe(true);
    expect(isPhotoCover({ ...photoCover, crop: { x: -1, y: .5, zoom: 1 } })).toBe(false);
    expect(collectProjectAssetIds(project)).toEqual([image.assetId]);
    const remapped = remapProjectAssetIds(project, { [image.assetId]: 'asset-local-copy-cover' }).project;
    expect(remapped.productionDocuments?.photoCover?.image?.assetId).toBe('asset-local-copy-cover');
    expect(cloneProjectWithNewIds(project).productionDocuments?.photoCover?.image?.id).not.toBe(image.id);
    const shared = productionProject(project);
    expect(shared.productionDocuments?.photoCover?.image?.assetId).toBeUndefined();
    expect(productionView(shared, project).productionDocuments?.photoCover).toEqual(photoCover);
  });
});
