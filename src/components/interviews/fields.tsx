import React, { useState } from 'react';

export const toolButton = 'flex min-h-9 items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-sunken disabled:opacity-40';
export const primaryButton = 'flex min-h-9 items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-40';
export const iconButton = 'grid size-9 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink disabled:opacity-30';
export const fieldClass = 'min-h-9 rounded-lg border border-line-strong bg-field px-2.5 py-1.5 text-sm text-ink';

type CommitFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur'> & {
  value: string;
  onCommit: (value: string) => void;
  /** Return true when the key was handled together with the current text. */
  onKey?: (event: React.KeyboardEvent<HTMLInputElement>, draft: string) => boolean;
};

/** A text input that writes on leaving, so one edit is one undo step. */
export const CommitField: React.FC<CommitFieldProps> = ({ value, onCommit, onKey, ...props }) => {
  const [state, setState] = useState({ source: value, draft: value });
  if (state.source !== value) setState({ source: value, draft: value });
  return (
    <input
      {...props}
      value={state.draft}
      onChange={(event) => setState({ source: value, draft: event.target.value })}
      onBlur={() => { if (state.draft !== value) onCommit(state.draft); }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || onKey?.(event, state.draft)) return;
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') setState({ source: value, draft: value });
      }}
    />
  );
};
