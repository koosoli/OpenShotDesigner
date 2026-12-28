/**
 * The inspector number field, driven the way a user drives it.
 *
 * The bug this exists for: a prop height sitting at its minimum of 5 could
 * not be deleted — the old onChange clamped `Number('')` straight back to
 * 5, so Backspace appeared to do nothing and a new value could only be
 * typed by appending digits. These cases pin the draft/commit split that
 * fixes it: clearing is allowed while editing, and the value only moves
 * (clamped) on blur or Enter.
 */
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NumberField } from './NumberField';

afterEach(cleanup);

/** A controlled host, so commits flow back in as the new value like the inspector. */
const Host = ({
  initial,
  onCommit,
  ...rest
}: {
  initial: number;
  onCommit?: (value: number) => void;
  min?: number;
  max?: number;
  integer?: boolean;
}) => {
  const [value, setValue] = useState(initial);
  return (
    <NumberField
      aria-label="Height"
      value={value}
      onCommit={(next) => {
        onCommit?.(next);
        setValue(next);
      }}
      {...rest}
    />
  );
};

describe('NumberField', () => {
  it('can be cleared while editing without the minimum refilling it', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Host initial={5} min={5} max={3000} onCommit={onCommit} />);
    const field = screen.getByLabelText('Height') as HTMLInputElement;

    await user.click(field);
    await user.clear(field);

    expect(field.value).toBe('');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits a typed replacement on blur', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Host initial={5} min={5} max={3000} onCommit={onCommit} />);
    const field = screen.getByLabelText('Height') as HTMLInputElement;

    await user.click(field);
    await user.clear(field);
    await user.type(field, '120');
    expect(onCommit).not.toHaveBeenCalled();

    await user.tab();

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(120);
    expect(field.value).toBe('120');
  });

  it('commits on Enter, once', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Host initial={60} min={30} max={150} onCommit={onCommit} />);
    const field = screen.getByLabelText('Height') as HTMLInputElement;

    await user.click(field);
    await user.clear(field);
    await user.type(field, '90{Enter}');

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(90);
    expect(field.value).toBe('90');
    expect(document.activeElement).not.toBe(field);
  });

  it('reverts to the current value when blurred empty', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Host initial={5} min={5} max={3000} onCommit={onCommit} />);
    const field = screen.getByLabelText('Height') as HTMLInputElement;

    await user.click(field);
    await user.clear(field);
    await user.tab();

    expect(onCommit).not.toHaveBeenCalled();
    expect(field.value).toBe('5');
  });

  it('clamps to min and max on commit', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Host initial={60} min={30} max={150} onCommit={onCommit} />);
    const field = screen.getByLabelText('Height') as HTMLInputElement;

    await user.click(field);
    await user.clear(field);
    await user.type(field, '2');
    await user.tab();
    expect(onCommit).toHaveBeenLastCalledWith(30);
    expect(field.value).toBe('30');

    await user.click(field);
    await user.clear(field);
    await user.type(field, '9999');
    await user.tab();
    expect(onCommit).toHaveBeenLastCalledWith(150);
    expect(field.value).toBe('150');
  });

  it('rounds to a whole number when integer is set', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Host initial={2} min={1} max={8} integer onCommit={onCommit} />);
    const field = screen.getByLabelText('Height') as HTMLInputElement;

    await user.click(field);
    await user.clear(field);
    await user.type(field, '3.6');
    await user.tab();

    expect(onCommit).toHaveBeenCalledWith(4);
    expect(field.value).toBe('4');
  });

  it('Escape abandons the edit', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<Host initial={60} min={30} max={150} onCommit={onCommit} />);
    const field = screen.getByLabelText('Height') as HTMLInputElement;

    await user.click(field);
    await user.clear(field);
    await user.type(field, '90{Escape}');

    expect(onCommit).not.toHaveBeenCalled();
    expect(field.value).toBe('60');
  });

  it('commits undefined when cleared if empty means "not set"', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const OptionalHost = () => {
      const [value, setValue] = useState<number | undefined>(12);
      return (
        <NumberField
          aria-label="DMX address"
          allowEmpty
          min={1}
          max={512}
          value={value}
          onCommit={(next) => {
            onCommit(next);
            setValue(next);
          }}
        />
      );
    };
    render(<OptionalHost />);
    const field = screen.getByLabelText('DMX address') as HTMLInputElement;

    await user.click(field);
    await user.clear(field);
    await user.tab();

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith(undefined);
    expect(field.value).toBe('');
  });

  it('shows external value changes while not editing', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <NumberField aria-label="Height" value={60} onCommit={() => {}} />,
    );
    const field = screen.getByLabelText('Height') as HTMLInputElement;
    expect(field.value).toBe('60');

    rerender(<NumberField aria-label="Height" value={75} onCommit={() => {}} />);
    expect(field.value).toBe('75');

    // Mid-edit, an external change must not overwrite the draft.
    await user.click(field);
    await user.clear(field);
    await user.type(field, '9');
    rerender(<NumberField aria-label="Height" value={80} onCommit={() => {}} />);
    expect(field.value).toBe('9');
  });
});
