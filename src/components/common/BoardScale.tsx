import { Grid2X2, Grid3X3 } from 'lucide-react';

/** Presentation only: never changes frame aspect ratios or the printed board. */
export function BoardScale({ value, onChange }: { value: number; onChange: (size: number) => void }) {
  return (
    <label className="board-scale flex items-center gap-2 rounded-lg border border-line px-2 bg-surface-sunken text-ink-muted">
      <Grid3X3 size={14} />
      <input type="range" min={220} max={520} step={20} value={value}
        aria-label="Card size" title="Card size" className="w-20 h-8 accent-sky-600 cursor-pointer"
        onChange={event => onChange(event.target.valueAsNumber)} />
      <Grid2X2 size={16} />
    </label>
  );
}
