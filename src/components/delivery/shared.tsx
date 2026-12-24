import React from 'react';

export const inputClass = 'w-full min-w-0 rounded-lg border border-line bg-field px-2 py-1.5 text-xs text-ink';
export const buttonClass = 'inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-sunken disabled:opacity-50';
export const primaryButtonClass = 'inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white';

export const Field: React.FC<{ label: string; className?: string; children: React.ReactNode }> = ({ label, className = '', children }) => (
  <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
    <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">{label}</span>
    {children}
  </label>
);

interface TextFieldProps {
  label: string;
  value: string;
  onCommit: (value: string) => void;
  placeholder?: string;
  className?: string;
  multiline?: boolean;
}

/** Writes on blur (or Enter), so one edit is one undo step; follows undo through `key`. */
export const TextField: React.FC<TextFieldProps> = ({ label, value, onCommit, placeholder, className, multiline }) => {
  const commit = (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.target.value !== value) onCommit(event.target.value);
  };
  return (
    <Field label={label} className={className}>
      {multiline ? (
        <textarea key={value} defaultValue={value} rows={2} placeholder={placeholder} onBlur={commit} className={inputClass} />
      ) : (
        <input
          key={value}
          defaultValue={value}
          placeholder={placeholder}
          onBlur={commit}
          onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
          className={inputClass}
        />
      )}
    </Field>
  );
};
