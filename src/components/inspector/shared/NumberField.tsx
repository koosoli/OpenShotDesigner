/**
 * A numeric inspector field that can actually be cleared while editing.
 *
 * The plain controlled pattern used across the inspector —
 * `value={n} onChange={e => update(Math.max(5, Number(e.target.value)))}` —
 * makes the minimum undeletable: select the "5", press Backspace, and
 * `Number('')` is 0, `Math.max(5, 0)` is 5, so the field refills itself
 * before the next digit can be typed. Every field with a floor (prop size,
 * lanes, beat…) had some version of this.
 *
 * So the text being typed is a local draft, separate from the committed
 * value. Typing — including clearing the field entirely, or a half-typed
 * "1." or "-" — only touches the draft. The value is parsed, clamped to
 * min/max and committed on blur or Enter; Escape abandons the edit. An
 * empty or unparseable draft on blur reverts to the current value, unless
 * `allowEmpty` says empty is a real state ("not set": DMX patch fields,
 * modifier beam angle…), in which case it commits `undefined`.
 *
 * Two escape hatches keep existing field semantics intact rather than
 * forcing every field into clamp-on-blur:
 *
 * - `clamp={false}` still renders min/max (spinner bounds) but commits the
 *   typed number as-is, for fields whose handler already interprets
 *   out-of-range input — rotation fields wrap 361° to 1°, they do not stop
 *   at 360.
 * - `validate` rejects a parsed number outright (draft reverts, nothing
 *   commits), for fields where an out-of-range value is meaningless rather
 *   than clampable — a wall length of 0, a photometric reference of 0 lux.
 *
 * `live` opts back into committing on every keystroke that already parses
 * to an in-range, valid number, for fields where watching the plan react
 * while typing matters more than the draft. It is off by default: a live
 * commit mid-type is exactly what made the old fields fight the typist.
 */
import React, { useEffect, useRef, useState } from 'react';

interface NumberFieldCommonProps {
  id?: string;
  className?: string;
  'aria-label'?: string;
  title?: string;
  placeholder?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number | 'any';
  /** Round the committed value to a whole number (beats, lane counts…). */
  integer?: boolean;
  /** Clamp to min/max on commit. Default true; see the header for when not. */
  clamp?: boolean;
  /** Reject a parsed value: draft reverts, `onCommit` is not called. */
  validate?: (value: number) => boolean;
  /** Commit valid in-range values as they are typed, not only on blur/Enter. */
  live?: boolean;
}

export type NumberFieldProps = NumberFieldCommonProps &
  (
    | {
        /**
         * Empty means "not set": clearing the field and blurring commits
         * `undefined` instead of reverting.
         */
        allowEmpty: true;
        value: number | undefined;
        onCommit: (value: number | undefined) => void;
      }
    | {
        allowEmpty?: false;
        /**
         * May still be `undefined` for a not-yet-set value that empty does
         * not clear (a photometric reference that does not exist yet):
         * the field shows its placeholder, and blurring empty reverts to it.
         */
        value: number | undefined;
        onCommit: (value: number) => void;
      }
  );

const format = (value: number | undefined): string =>
  value === undefined || !Number.isFinite(value) ? '' : String(value);

export const NumberField: React.FC<NumberFieldProps> = (props) => {
  const {
    id,
    className,
    title,
    placeholder,
    disabled,
    min,
    max,
    step,
    integer,
    clamp = true,
    validate,
    live,
    value,
  } = props;
  const ariaLabel = props['aria-label'];
  const allowEmpty = props.allowEmpty === true;

  const [draft, setDraft] = useState(() => format(value));
  const [focused, setFocused] = useState(false);
  // Enter/Escape commit-or-revert and then blur; the blur that follows must
  // not commit a second time (a second updateElement is a second undo step).
  const suppressBlurCommit = useRef(false);

  // External changes (canvas drag, slider, preset button, another field)
  // show through — but never while the user is mid-edit in this field.
  useEffect(() => {
    if (!focused) setDraft(format(value));
  }, [value, focused]);

  /** Parse + integer-round + clamp + validate. Null = not committable. */
  const parseDraft = (text: string): number | null => {
    const trimmed = text.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return null;
    let next = integer ? Math.round(parsed) : parsed;
    if (clamp) {
      if (min !== undefined) next = Math.max(min, next);
      if (max !== undefined) next = Math.min(max, next);
    }
    if (validate && !validate(next)) return null;
    return next;
  };

  const commit = (text: string) => {
    if (text.trim() === '') {
      if (allowEmpty) {
        if (value !== undefined) (props.onCommit as (v: number | undefined) => void)(undefined);
        setDraft('');
      } else {
        setDraft(format(value));
      }
      return;
    }
    const next = parseDraft(text);
    if (next === null) {
      setDraft(format(value));
      return;
    }
    // Show the clamped/rounded number that was actually committed; the
    // blur sync then replaces it with whatever the parent derived from it
    // (a wrapped rotation, a unit conversion…).
    setDraft(String(next));
    if (next !== value) (props.onCommit as (v: number) => void)(next);
  };

  return (
    <input
      id={id}
      type="number"
      inputMode={integer ? 'numeric' : 'decimal'}
      min={min}
      max={max}
      step={step}
      value={draft}
      placeholder={placeholder}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      className={className}
      onFocus={() => {
        setFocused(true);
        setDraft(format(value));
      }}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        if (!live) return;
        // Only commit a value that is already final-shaped: in range (no
        // clamping a half-typed "3" up to a minimum of 30) and valid.
        const next = parseDraft(text);
        if (
          next !== null &&
          next === Number(text.trim()) &&
          next !== value
        ) {
          (props.onCommit as (v: number) => void)(next);
        }
      }}
      onBlur={() => {
        setFocused(false);
        if (suppressBlurCommit.current) {
          suppressBlurCommit.current = false;
          return;
        }
        commit(draft);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.stopPropagation();
        suppressBlurCommit.current = true;
        if (event.key === 'Enter') commit(draft);
        else setDraft(format(value));
        event.currentTarget.blur();
      }}
    />
  );
};
