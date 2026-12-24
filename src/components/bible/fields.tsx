import React from 'react';

export const button = 'flex items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1.5 text-xs font-semibold text-ink-soft hover:bg-surface-hover disabled:opacity-50';
export const primaryButton = 'flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50';
export const control = 'w-full min-w-0 rounded-lg border border-line bg-field px-2.5 py-1.5 text-sm text-ink';
export const heading = 'text-[10px] font-bold uppercase tracking-wider text-ink-muted';

interface FieldProps {
  label: string;
  value: string | undefined;
  onCommit: (value: string) => void;
  /** Renders a textarea with this many rows. */
  rows?: number;
  type?: 'text' | 'date';
  placeholder?: string;
  list?: string;
}

/** Commits on blur, so one edit is one undo step. Remounts when the stored value changes. */
export const Field: React.FC<FieldProps> = ({ label, value = '', onCommit, rows, type = 'text', placeholder, list }) => {
  const commit = (next: string) => {
    if (next !== value) onCommit(next);
  };
  return (
    <label className="block min-w-0">
      <span className={heading}>{label}</span>
      {rows ? (
        <textarea key={value} defaultValue={value} rows={rows} placeholder={placeholder} onBlur={(event) => commit(event.target.value)} className={`${control} mt-1 resize-y`} />
      ) : (
        <input key={value} type={type} list={list} defaultValue={value} placeholder={placeholder} onBlur={(event) => commit(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} className={`${control} mt-1`} />
      )}
    </label>
  );
};
