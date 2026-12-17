import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderPanel } from './renderPanel';

afterEach(cleanup);

const open = () => renderPanel({ module: 'connections/ConnectionsPanel', exportName: 'ConnectionsPanel' });

describe('ConnectionsPanel', () => {
  it('starts empty and loads the example diagram into the project', async () => {
    const view = await open();
    expect(screen.getByText('No connection diagrams yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /load example broadcast diagram/i }));
    await waitFor(() => expect(view.project().connectionDiagrams?.length).toBe(1));
    const diagram = view.project().connectionDiagrams![0];
    expect(diagram.devices.length).toBeGreaterThan(10);
    expect(screen.getByRole('tab', { selected: true }).textContent).toContain(diagram.name);
  });

  it('adds a blank diagram and a device from the palette', async () => {
    const view = await open();
    fireEvent.click(screen.getByRole('button', { name: /^add diagram$/i }));
    await waitFor(() => expect(view.project().connectionDiagrams?.length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: /source \/ player/i }));
    await waitFor(() => expect(view.project().connectionDiagrams![0].devices.length).toBe(1));
  });

  it('shows the derived patch list and edits a cable length through a command', async () => {
    const view = await open();
    fireEvent.click(screen.getByRole('button', { name: /load example broadcast diagram/i }));
    await waitFor(() => expect(view.project().connectionDiagrams?.length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: /^patch list/i }));
    const input = await screen.findByLabelText('Length in metres for cable 1');
    fireEvent.change(input, { target: { value: '42' } });
    fireEvent.blur(input);
    await waitFor(() => expect(view.project().connectionDiagrams![0].cables[0].lengthM).toBe(42));
  });

  it('rejects a negative length and leaves the cable unchanged', async () => {
    const view = await open();
    fireEvent.click(screen.getByRole('button', { name: /load example broadcast diagram/i }));
    await waitFor(() => expect(view.project().connectionDiagrams?.length).toBe(1));
    const before = view.project().connectionDiagrams![0].cables[0].lengthM;
    fireEvent.click(screen.getByRole('button', { name: /^patch list/i }));
    const input = await screen.findByLabelText('Length in metres for cable 1');
    fireEvent.change(input, { target: { value: '-5' } });
    fireEvent.blur(input);
    expect(view.project().connectionDiagrams![0].cables[0].lengthM).toBe(before);
  });

  it('deletes a cable from the patch list', async () => {
    const view = await open();
    fireEvent.click(screen.getByRole('button', { name: /load example broadcast diagram/i }));
    await waitFor(() => expect(view.project().connectionDiagrams?.length).toBe(1));
    const count = view.project().connectionDiagrams![0].cables.length;
    fireEvent.click(screen.getByRole('button', { name: /^patch list/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete cable 1' }));
    await waitFor(() => expect(view.project().connectionDiagrams![0].cables.length).toBe(count - 1));
  });
});
