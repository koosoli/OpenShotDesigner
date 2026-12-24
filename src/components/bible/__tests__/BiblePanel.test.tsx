import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { renderPanel } from '../../__tests__/renderPanel';

afterEach(cleanup);

const mount = () => renderPanel({ module: 'bible/BiblePanel', exportName: 'BiblePanel' });
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const commit = (label: string, value: string) => {
  const input = screen.getByRole('textbox', { name: label });
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};

describe('BiblePanel', () => {
  it('adds a character and keeps it, with its profile, after a script edit', async () => {
    const view = await mount();
    const addButton = screen.queryByRole('button', { name: 'Add character' }) ?? screen.getByRole('button', { name: 'Add' });
    fireEvent.click(addButton);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Night porter' } });
    await view.act(() => { fireEvent.click(within(dialog).getByRole('button', { name: 'Add' })); });
    const added = view.project().characters?.find((c) => c.canonicalName === 'NIGHT PORTER');
    expect(added).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /NIGHT PORTER/ }));
    commit('Character age', '60s');
    await view.act(() => view.api().setScriptLines([{ id: 'line-1', lineNumber: 1, type: 'scene', text: 'INT. HALL - DAY' }]));
    expect(view.project().characters?.some((c) => c.id === added!.id)).toBe(true);
    expect(view.project().characterProfiles).toEqual([{ characterId: added!.id, age: '60s' }]);
  });

  it('records approval and clears it when the concept changes', async () => {
    const view = await mount();
    tab('Brief');
    commit('Concept', 'One long take');
    fireEvent.click(screen.getByRole('button', { name: 'Mark concept as approved' }));
    fireEvent.change(screen.getByLabelText('Approved by'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record approval' }));
    expect(view.project().brief?.approval?.by).toBe('Ana');
    commit('Concept', 'Two takes');
    expect(view.project().brief?.approval).toBeUndefined();
  });

  it('refuses an unsafe link and stores a safe one', async () => {
    const view = await mount();
    tab('Files & links');
    const address = screen.getByLabelText('Address');
    fireEvent.change(address, { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.change(address, { target: { value: 'example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
    expect(view.project().referenceLinks?.map((link) => link.url)).toEqual(['https://example.com']);
    expect(screen.getByRole('link').getAttribute('rel')).toBe('noopener noreferrer');
  });
});
