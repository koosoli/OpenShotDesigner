import type { Ref } from 'react';
import { Crosshair, Pencil, Trash2 } from 'lucide-react';
import type { EquipmentItem, MasterEquipmentItem } from '../../types';

export function CompactManifest({ items, editable, department, onEdit, onRemove, onLocate, wrapRef, highlighted, groupByDepartment }: {
  items: (EquipmentItem | MasterEquipmentItem)[];
  editable: boolean;
  groupByDepartment: boolean;
  highlighted: ReadonlySet<string>;
  wrapRef: Ref<HTMLDivElement>;
  department: (item: EquipmentItem) => string;
  onEdit: (item: EquipmentItem) => void;
  onRemove: (id: string) => void;
  onLocate: (item: EquipmentItem) => void;
}) {
  const groups = new Map<string, typeof items>();
  if (groupByDepartment) {
    for (const item of items) {
      const label = department(item);
      const group = groups.get(label);
      if (group) group.push(item);
      else groups.set(label, [item]);
    }
  } else groups.set('', items);
  return (
    <div ref={wrapRef} className="overflow-auto rounded-lg border border-line bg-surface">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="sticky top-0 bg-surface-sunken text-ink-muted">
          <tr>
            <th scope="col" className="px-3 py-2">Item</th>

            <th scope="col" className="px-3 py-2 text-right">{editable ? 'Qty' : 'Peak qty'}</th>
            {editable && <th scope="col" className="px-3 py-2 text-right">Actions</th>}
          </tr>
        </thead>
        {[...groups].map(([label, group]) => <tbody key={label} aria-label={label || undefined} className="divide-y divide-line">
          {label && <tr><th scope="rowgroup" colSpan={editable ? 3 : 2}
            className="border-y border-line bg-surface-sunken px-3 py-2 text-sm font-semibold text-ink">{label}</th></tr>}
          {group.map((item) => {
            const model = [item.brand, item.model].filter(Boolean).join(' ');
            return (
              <tr key={item.id} className={highlighted.has(item.id) ? 'bg-accent-soft' : 'hover:bg-surface-hover'} data-elem-id={item.id}>
                <th scope="row" className="px-3 py-2 font-semibold">
                  <div className="break-words">{item.name}</div>
                  {model && model !== item.name && <div className="font-normal text-ink-muted">{model}</div>}
                </th>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono">
                  {'maxConcurrentQuantity' in item ? item.maxConcurrentQuantity : item.quantity}
                </td>
                {editable && <td className="px-2 py-1 text-right">
                  <div className="inline-flex items-center gap-0.5">
                    {item.elementId && <button type="button" className="rounded p-2 hover:bg-surface-sunken"
                      aria-label={`Locate ${item.name} on the plan`} title="Locate on plan" onClick={() => onLocate(item)}>
                      <Crosshair size={14} />
                    </button>}
                    <button type="button" className="rounded p-2 hover:bg-surface-sunken"
                      aria-label={`Edit ${item.name}`} title="Edit item" onClick={() => onEdit(item)}><Pencil size={14} /></button>
                    <button type="button" className="rounded p-2 text-rose-600 hover:bg-surface-sunken"
                      aria-label={`Remove ${item.name} from the manifest`} title="Remove from manifest" onClick={() => onRemove(item.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>}
              </tr>
            );
          })}
        </tbody>)}
      </table>
    </div>
  );
}
