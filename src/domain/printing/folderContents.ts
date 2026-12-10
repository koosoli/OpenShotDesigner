import type { PacketPage } from './pageLayout';

export function folderContents(pages: readonly PacketPage[]) {
  const sections: { title: string; pages: number; section: string; dayId?: string }[] = [];
  for (const page of pages) {
    const previous = sections.at(-1);
    const dayId = page.source?.dayId;
    if (previous?.section === page.section && previous.dayId === dayId) previous.pages += 1;
    else sections.push({ title: page.title, section: page.section, dayId, pages: 1 });
  }
  const firstAfterCover = sections.findIndex(({ section }) => section !== 'productioncover');
  const insertionIndex = firstAfterCover < 0 ? sections.length : firstAfterCover;
  const firstPage = sections.slice(0, insertionIndex).reduce((count, section) => count + section.pages, 0);
  return { sections, insertionIndex, firstPage };
}
