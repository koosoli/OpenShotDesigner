import { describe, expect, it } from 'vitest';
import { folderContents } from './folderContents';
import { arrangePrintPages, moveArrangedSection, movePacketPage, setPacketPageRemoved, type PrintSourcePage } from './pageArrangement';
import { indexStartPages } from './presentation';

const cover = { section: 'productioncover', page: 1 };
const dayA = { section: 'callsheets', dayId: 'day-a', page: 1 };
const dayB = { section: 'callsheets', dayId: 'day-b', page: 1 };
const first = { section: 'folder-pdf-annex', page: 1 };
const second = { section: 'folder-pdf-annex', page: 2 };
const third = { section: 'folder-pdf-annex', page: 3 };
const sources = [cover, dayA, dayB, first, second];
const candidates = (pages: PrintSourcePage[]) => pages.map((source) => ({ source }));

describe('print folder page order', () => {
  it('moves an imported page, removes a specific call sheet, and restores it in place', () => {
    const moved = movePacketPage(undefined, sources, second, 1);
    const arrangement = setPacketPageRemoved(moved, dayA, true);
    expect(arrangePrintPages(candidates(sources), arrangement)).toEqual({
      visible: candidates([cover, second, dayB, first]), removed: candidates([dayA]),
    });
    const restored = setPacketPageRemoved(arrangement, dayA, false);
    expect(arrangePrintPages(candidates(sources), restored).visible).toEqual(candidates([cover, second, dayA, dayB, first]));
  });

  it('keeps individual call sheets stable when other days disappear and adds new PDF pages', () => {
    const arrangement = setPacketPageRemoved(movePacketPage(undefined, sources, second, 1), dayB, true);
    expect(arrangePrintPages(candidates([cover, dayB, first, second, third]), arrangement)).toEqual({
      visible: candidates([cover, second, first, third]), removed: candidates([dayB]),
    });
  });

  it('moves a whole section without discarding its page order or exclusions', () => {
    const arrangement = setPacketPageRemoved(movePacketPage(undefined, sources, second, 1), dayA, true);
    const moved = moveArrangedSection(arrangement, first.section, [first.section, cover.section, dayA.section]);
    expect(arrangePrintPages(candidates(sources), moved)).toEqual({
      visible: candidates([second, first, cover, dayB]), removed: candidates([dayA]),
    });
  });

  it('indexes split sections and separately indexes each visible shooting day', () => {
    const pages: PrintSourcePage[] = [cover, second, dayA, dayB, first, third];
    const result = folderContents(pages.map((source) => ({
      source, section: source.section, title: source.dayId ?? source.section, sectionPage: source.page,
    })));
    expect(result.firstPage).toBe(1);
    expect(result.sections.map(({ title, pages }) => [title, pages])).toEqual([
      ['productioncover', 1], ['folder-pdf-annex', 1], ['day-a', 1], ['day-b', 1], ['folder-pdf-annex', 2],
    ]);
    expect(indexStartPages(result.sections.map(({ pages }) => pages), 1, result.insertionIndex, 10)).toEqual([10, 12, 13, 14, 15]);
  });
});
