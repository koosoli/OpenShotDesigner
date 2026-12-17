/**
 * Small form primitives shared by the diagram inspector.
 *
 * Text fields commit on blur or Enter, never per keystroke: every commit is a
 * project command and therefore an undo step. Escape reverts the draft. An
 * optional `onCommit` return of `false` means the command rejected the value,
 * in which case the field snaps back to what is still persisted.
 */
import React, { useEffect, useState } from 'react';

export const INPUT_CLASS =
  'h-8 w-full min-w-0 rounded-md border border-line bg-surface px-2 text-xs text-ink placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-accent/40 disabled:opacity-50';

export const LABEL_CLASS =
  'block text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1';

interface DraftFieldProps {
  label: string;
  value: string;
  /** Return false (or throw) when the value was rejected; the draft reverts. */
  onCommit: (next: string) => boolean | void;
  placeholder?: string;
  multiline?: boolean;
  type?: 'text' | 'number';
  min?: number;
  max?: number;
  step?: number;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  /** Keep the label for screen readers only (inline table cells). */
  hideLabel?: boolean;
}

export const DraftField: React.FC<DraftFieldProps> = ({
  label,
  value,
  onCommit,
  placeholder,
  multiline = false,
  type = 'text',
  min,
  max,
  step,
  ariaLabel,
  className = '',
  disabled = false,
  hideLabel = false,
}) => {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    if (draft === value) return;
    let accepted: boolean | void = true;
    try {
      accepted = onCommit(draft);
    } catch {
      accepted = false;
    }
    if (accepted === false) setDraft(value);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setDraft(value);
      event.currentTarget.blur();
      return;
    }
    if (event.key === 'Enter' && (!multiline || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      commit();
      event.currentTarget.blur();
    }
  };

  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={hideLabel ? 'sr-only' : LABEL_CLASS}>{label}</span>
      {multiline ? (
        <textarea
          value={draft}
          aria-label={ariaLabel ?? label}
          placeholder={placeholder}
          disabled={disabled}
          rows={2}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
          className={`${INPUT_CLASS} h-auto py-1.5 resize-y leading-snug`}
        />
      ) : (
        <input
          type={type}
          value={draft}
          aria-label={ariaLabel ?? label}
          placeholder={placeholder}
          disabled={disabled}
          min={min}
          max={max}
          step={step}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={onKeyDown}
          className={INPUT_CLASS}
        />
      )}
    </label>
  );
};

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  children: React.ReactNode;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}

export const SelectField: React.FC<SelectFieldProps> = ({
  label,
  value,
  onChange,
  children,
  ariaLabel,
  className = '',
  disabled = false,
}) => (
  <label className={`block min-w-0 ${className}`}>
    <span className={LABEL_CLASS}>{label}</span>
    <select
      value={value}
      aria-label={ariaLabel ?? label}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className={`${INPUT_CLASS} pr-1`}
    >
      {children}
    </select>
  </label>
);

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
