// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../pdf/imageBytes', () => ({
  resolvePdfImageBytes: async () => ({ bytes: new Uint8Array([1, 2, 3]), mimeType: 'image/png' }),
}));
import { readScene3DPrintSnapshot } from '../scene3DPrintSnapshot';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
afterEach(() => { document.body.innerHTML = ''; });

describe('readScene3DPrintSnapshot', () => {
  it('waits for the picture of the requested scene instead of taking the previous scene\'s', async () => {
    const img = document.createElement('img');
    img.id = 'print-scene3d-image';
    img.dataset.setupId = 'scene-1';
    img.dataset.caption = 'one';
    img.src = PNG;
    img.decode = () => Promise.resolve();
    document.body.append(img);
    const pending = readScene3DPrintSnapshot('scene-2');
    let settled = false;
    void pending.then(() => { settled = true; });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(settled).toBe(false);
    img.dataset.setupId = 'scene-2';
    img.dataset.caption = 'two';
    img.setAttribute('src', PNG + 'AA');
    await expect(pending).resolves.toMatchObject({ caption: 'two' });
  });
});
