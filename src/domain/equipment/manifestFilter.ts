import type { EquipmentItem } from '../../types';

export type ManifestContents = 'all' | 'gear' | 'props';

export function filterManifest<Item extends EquipmentItem>(items: Item[], contents: ManifestContents): Item[] {
  return contents === 'all' ? items : items.filter((item) => (item.category === 'props') === (contents === 'props'));
}
