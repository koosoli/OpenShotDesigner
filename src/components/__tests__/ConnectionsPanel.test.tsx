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

describe('ConnectionsPanel diagram shortcuts', () => {
  const loadExample = async () => {
    const view = await open();
    fireEvent.click(screen.getByRole('button', { name: /load example broadcast diagram/i }));
    await waitFor(() => expect(view.project().connectionDiagrams?.length).toBe(1));
    return view;
  };

  it('shows an overview map of the whole diagram', async () => {
    await loadExample();
    expect(screen.getByTestId('diagram-minimap')).toBeTruthy();
    expect(screen.getByTestId('minimap-viewport')).toBeTruthy();
  });

  it('searches device types with Shift+Space and adds the chosen one', async () => {
    const view = await loadExample();
    const before = view.project().connectionDiagrams![0].devices.length;
    fireEvent.keyDown(window, { code: 'Space', key: ' ', shiftKey: true });
    const input = await screen.findByLabelText('Search devices to add');
    fireEvent.change(input, { target: { value: 'speaker' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(view.project().connectionDiagrams![0].devices.length).toBe(before + 1));
    expect(view.project().connectionDiagrams![0].devices.at(-1)!.kind).toBe('speaker');
    expect(screen.queryByLabelText('Search devices to add')).toBeNull();
  });

  it('copies and pastes the selected device with new ids', async () => {
    const view = await loadExample();
    const diagram = view.project().connectionDiagrams![0];
    const device = diagram.devices[0];
    const node = document.querySelector(`[data-device-id="${device.id}"]`)!;
    fireEvent.pointerDown(node, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(node, { button: 0, pointerId: 1 });
    fireEvent.keyDown(window, { key: 'c', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'v', ctrlKey: true });
    await waitFor(() => expect(view.project().connectionDiagrams![0].devices.length).toBe(diagram.devices.length + 1));
    const pasted = view.project().connectionDiagrams![0].devices.at(-1)!;
    expect(pasted.id).not.toBe(device.id);
    expect(pasted.label).toBe(device.label);
    expect(pasted.ports.map((port) => port.id)).not.toContain(device.ports[0].id);
  });
});
