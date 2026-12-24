// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderPanel } from './renderPanel';

const open = async () => {
  const panel = await renderPanel({ module: 'storyboard/StoryboardPanel', exportName: 'StoryboardPanel' });
  if (panel.project().setups[0].shots.length === 0) {
    await panel.act(() => { panel.api().createCameraAndShot(); });
  }
  return panel;
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('StoryboardPanel', () => {
  it('remembers the frames-per-row choice on the device', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: '4' }));
    expect(screen.getByRole('button', { name: '4' }).getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('openshotdesigner_ui_storyboard_per_row')).toBe('4');
  });

  it('presents the board and closes on Escape', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Present' }));
    expect(screen.getByRole('dialog', { name: 'Storyboard presentation' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Storyboard presentation' })).toBeNull();
  });

  it('opens the drawing editor and the image library from a blank frame', async () => {
    await open();
    fireEvent.click(screen.getAllByRole('button', { name: 'Draw' })[0]);
    expect(screen.getByRole('button', { name: 'Camera move arrow' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save frame' }).hasAttribute('disabled')).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click((await screen.findAllByRole('button', { name: 'Library' }))[0]);
    expect(screen.getByRole('dialog', { name: 'Image library' })).toBeTruthy();
  });

  // Saving a drawing, pasting and library picks all write a frame this way.
  it('can undo replacing a frame\'s art', async () => {
    const panel = await open();
    const shot = () => panel.project().setups[0].shots[0];
    const write = (image: string) => panel.act(() => {
      panel.api().updateShot(shot().id, { storyboardFrames: { start: { image } } });
    });
    await write('asset-local-original');
    await write('asset-local-drawn');
    await panel.act(() => { panel.api().undo(); });
    expect(shot().storyboardFrames?.start.image).toBe('asset-local-original');
  });
});
