import React from 'react';
import { wrapScreenplayText } from '../../domain/script';
import type { ScriptTextStyle } from '../../types';
import { StyledScriptText } from './StyledScriptText';
import { capitalizeAfterSentence } from '../../domain/script/autoCapitalize';

/**
 * One screenplay line in the editor, laid out as it prints.
 *
 * The editor used single-line inputs, so a long action line or speech ran out
 * of sight to the right. This is a text area exactly as wide as the element's
 * printed column (in `ch` of a monospaced face, the same 10-to-the-inch grid
 * as the page), growing a row for every row the page will print — so a line
 * wraps on screen where it wraps on paper. A screenplay paragraph is one
 * line of the script, so typed or pasted line breaks become spaces; Enter is
 * the editor's (see ScriptPanel's key handling).
 */
export const ScreenplayLineField = React.forwardRef<
  HTMLTextAreaElement,
  {
    lineId: string;
    value: string;
    styles?: ScriptTextStyle[];
    /** Printed width of the element in characters. */
    width: number;
    onChange: (value: string) => void;
    onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
    onBlur?: () => void;
    autoFocus?: boolean;
    placeholder?: string;
    ariaLabel: string;
    className?: string;
    right?: boolean;
    /** Highlighter ink laid under the text (invisible letters, same wrapping). */
    underlay?: React.ReactNode;
    onClick?: (event: React.MouseEvent<HTMLTextAreaElement>) => void;
  }
>(({ lineId, value, styles, width, onChange, onKeyDown, onBlur, autoFocus, placeholder, ariaLabel, className = '', right, underlay, onClick }, ref) => {
  const rows = Math.max(1, wrapScreenplayText(value || placeholder || '', width).length);
  return (
    <div className={`relative isolate ${className}`} style={{ width: `${width}ch`, maxWidth: '100%' }}>
    {underlay && <div aria-hidden className={`absolute inset-0 -z-10 pointer-events-none whitespace-pre-wrap break-words leading-[inherit] text-transparent ${right ? 'text-right' : ''}`}>{underlay}</div>}
    {!!styles?.length && <div aria-hidden className={`absolute inset-0 pointer-events-none whitespace-pre-wrap break-words leading-[inherit] ${right ? 'text-right' : ''}`}><StyledScriptText text={value} styles={styles} /></div>}
    <textarea
      ref={ref}
      data-line-input={lineId}
      aria-label={ariaLabel}
      autoFocus={autoFocus}
      value={value}
      rows={rows}
      spellCheck
      onChange={(event) => {
        const field = event.target;
        const typed = field.value.replace(/\r?\n/g, ' ');
        const next = capitalizeAfterSentence(value, typed);
        const caret = field.selectionStart;
        onChange(next);
        // Replacing the text moves the caret to the end; put it back where the writer is typing.
        if (next !== typed) queueMicrotask(() => { try { field.setSelectionRange(caret, caret); } catch { /* detached */ } });
      }}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onClick={onClick}
      placeholder={placeholder}
      className={`block resize-none overflow-hidden bg-transparent outline-none rounded leading-[inherit] p-0 ${right ? 'text-right' : ''} ${className}`}
      // The column is exactly the printed width; the browser's word wrap at
      // that width matches the page's.
      style={{ width: '100%', maxWidth: '100%', font: 'inherit', letterSpacing: 'inherit', ...(underlay ? { background: 'transparent', position: 'relative' } : {}), ...(styles?.length ? { color: 'transparent', caretColor: '#64748b', background: 'transparent', position: 'relative' } : {}) }}
    />
    </div>
  );
});
ScreenplayLineField.displayName = 'ScreenplayLineField';
