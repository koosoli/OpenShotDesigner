import React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

/** Marks a tab as somewhere a dragged beat or act can be dropped. */
export const TAB_ATTRIBUTE = 'data-story-canvas';
export const MAIN_KEY = 'main';

export const CanvasTabs: React.FC<{
  canvases: Array<{ id: string | undefined; title: string }>;
  activeId: string | undefined;
  /** Tab key under a drag in progress. */
  dropKey: string | null;
  onSelect: (id: string | undefined) => void;
  onAdd: () => void;
  onRename: (id: string | undefined) => void;
  onDelete: (id: string) => void;
}> = ({ canvases, activeId, dropKey, onSelect, onAdd, onRename, onDelete }) => (
  <div className="flex items-center gap-1 overflow-x-auto border-b border-line px-4 py-1">
    <div role="tablist" aria-label="Canvases" className="flex items-center gap-1">
      {canvases.map((canvas) => {
        const key = canvas.id ?? MAIN_KEY;
        const active = canvas.id === activeId;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            {...{ [TAB_ATTRIBUTE]: key }}
            onClick={() => onSelect(canvas.id)}
            onDoubleClick={() => onRename(canvas.id)}
            className={`whitespace-nowrap rounded-lg border px-3 py-1 text-xs font-semibold ${dropKey === key && !active
              ? 'border-accent bg-accent text-white'
              : active ? 'border-line-strong bg-surface-hover text-ink' : 'border-transparent text-ink-muted hover:bg-surface-hover'}`}
          >
            {canvas.title}
          </button>
        );
      })}
    </div>
    <button type="button" aria-label="Rename canvas" title="Rename canvas" onClick={() => onRename(activeId)} className="rounded p-1 text-ink-muted hover:text-ink"><Pencil className="size-3.5" /></button>
    {activeId && (
      <button type="button" aria-label="Delete canvas" title="Delete canvas (its beats move to the main canvas)" onClick={() => onDelete(activeId)} className="rounded p-1 text-ink-muted hover:text-rose-500"><Trash2 className="size-3.5" /></button>
    )}
    <button type="button" aria-label="Add canvas" title="Add canvas" onClick={onAdd} className="rounded p-1 text-ink-muted hover:text-ink"><Plus className="size-4" /></button>
  </div>
);
