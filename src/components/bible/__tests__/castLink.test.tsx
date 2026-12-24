import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { renderPanel } from '../../__tests__/renderPanel';

afterEach(cleanup);

describe('casting from the bible', () => {
  it('creates the actor as a contact and edits that same record', async () => {
    const view = await renderPanel({ module: 'bible/BiblePanel', exportName: 'BiblePanel' });
    fireEvent.click(screen.queryByRole('button', { name: 'Add character' }) ?? screen.getByRole('button', { name: 'Add' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Mara' } });
    await view.act(() => { fireEvent.click(within(dialog).getByRole('button', { name: 'Add' })); });

    fireEvent.click(screen.getByRole('button', { name: 'New actor' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Actor name' }), { target: { value: 'Ana Ruiz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add and cast' }));
    const age = screen.getByRole('textbox', { name: 'Actor age' });
    fireEvent.change(age, { target: { value: '42' } });
    fireEvent.blur(age);

    const actor = view.project().people?.find((person) => person.displayName === 'Ana Ruiz');
    expect(actor?.age).toBe('42');
    expect(view.project().castAssignments?.find((cast) => cast.personId === actor?.id)).toBeTruthy();
    expect(view.project().characterProfiles ?? []).toEqual([]);
  });
});
