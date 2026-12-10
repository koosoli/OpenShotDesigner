import { describe, expect, it } from 'vitest';
import { DEFAULT_PHOTO_COVER, isPhotoCover, photoCoverFrame, photoCoverIncludesText, photoTitleBox } from './photoCover';
import { FULL_PAGE_PHOTO_FRAME, isPhotoFrame, movePhotoFrame, PHOTO_COVER_FIELD, photoCoverTextStart, resizePhotoFrame } from './photoFrame';
import { migrateProject } from '../migrations';
import { createProject } from '../../utils/projectLibrary';

describe('cover photo frame', () => {
  it('moves a frame within the page without resizing it', () => {
    expect(movePhotoFrame({ x: .20, y: .20, width: .75, height: .50 }, .50, -.50))
      .toEqual({ x: .25, y: 0, width: .75, height: .50 });
  });

  it('holds the opposite corner when resizing and reaches each page edge', () => {
    const expanded = resizePhotoFrame({ x: .25, y: .25, width: .5, height: .5 }, 'top left', -.5, -.5);
    expect(expanded).toEqual({ x: 0, y: 0, width: .75, height: .75 });
    expect(resizePhotoFrame(expanded, 'bottom right', .5, .5)).toEqual(FULL_PAGE_PHOTO_FRAME);
    const shrunk = resizePhotoFrame(expanded, 'top left', 1, 1);
    expect(shrunk.width).toBeCloseTo(.12);
    expect(shrunk.height).toBeCloseTo(.12);
    expect(isPhotoFrame(shrunk)).toBe(true);
    expect(isPhotoFrame({ x: -.2, y: .1, width: .9, height: .7 })).toBe(false);
  });

  it('retains the original frame for schema 52 and allows full-page or text-continuation covers', () => {
    const legacy = { ...createProject({ title: 'Rising tides' }), schemaVersion: 52,
      productionDocuments: { coverStyle: 'photo', photoCover: DEFAULT_PHOTO_COVER } };
    const { project } = migrateProject(legacy);
    expect(project.schemaVersion).toBe(53);
    expect(photoCoverFrame(project.productionDocuments!.photoCover!)).toEqual(PHOTO_COVER_FIELD);
    const full = { ...DEFAULT_PHOTO_COVER, frame: FULL_PAGE_PHOTO_FRAME };
    expect(isPhotoCover(full)).toBe(true);
    expect(photoCoverIncludesText(full)).toBe(false);
    expect(photoCoverIncludesText({ ...full, includeText: true })).toBe(true);
    expect(photoCoverTextStart(full.frame)).toBeUndefined();
    expect(photoCoverTextStart(PHOTO_COVER_FIELD)).toBeCloseTo(.741);
    const fullTitle = photoTitleBox('Rising tides', full.title, (_text, size) => size * .5, full.frame);
    expect(fullTitle.frameWidth).toBeCloseTo(595.28);
    expect(fullTitle.frameHeight).toBeCloseTo(841.89);
  });
});
