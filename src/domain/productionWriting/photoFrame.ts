export interface PhotoFrame { x: number; y: number; width: number; height: number }
export type PhotoFrameCorner = 'top left' | 'top right' | 'bottom left' | 'bottom right';

export const PHOTO_COVER_FIELD: Readonly<PhotoFrame> = { x: .066, y: .060, width: .868, height: .637 };
export const FULL_PAGE_PHOTO_FRAME: Readonly<PhotoFrame> = { x: 0, y: 0, width: 1, height: 1 };
export const MIN_PHOTO_FRAME_SIZE = .12;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const isFullPagePhotoFrame = (frame: PhotoFrame) => frame.width === 1 && frame.height === 1;

export function movePhotoFrame(frame: PhotoFrame, dx: number, dy: number): PhotoFrame {
  return {
    ...frame,
    x: clamp(frame.x + dx, 0, 1 - frame.width),
    y: clamp(frame.y + dy, 0, 1 - frame.height),
  };
}

export function resizePhotoFrame(frame: PhotoFrame, corner: PhotoFrameCorner, dx: number, dy: number): PhotoFrame {
  const [vertical, horizontal] = corner.split(' ');
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;
  const x = horizontal === 'left' ? clamp(frame.x + dx, 0, right - MIN_PHOTO_FRAME_SIZE) : frame.x;
  const y = vertical === 'top' ? clamp(frame.y + dy, 0, bottom - MIN_PHOTO_FRAME_SIZE) : frame.y;
  return {
    x, y,
    width: (horizontal === 'right' ? clamp(right + dx, x + MIN_PHOTO_FRAME_SIZE, 1) : right) - x,
    height: (vertical === 'bottom' ? clamp(bottom + dy, y + MIN_PHOTO_FRAME_SIZE, 1) : bottom) - y,
  };
}

/** Leave room for title details under the photo, or start them on a new sheet. */
export function photoCoverTextStart(frame: PhotoFrame): number | undefined {
  const start = frame.y + frame.height + .044;
  return start <= .80 ? start : undefined;
}

export function isPhotoFrame(value: unknown): value is PhotoFrame {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const { x, y, width, height } = value as Record<string, unknown>;
  const finite = (part: unknown): part is number => typeof part === 'number' && Number.isFinite(part);
  return finite(x) && finite(y) && finite(width) && finite(height) && x >= 0 && y >= 0 &&
    width >= MIN_PHOTO_FRAME_SIZE - 1e-10 && height >= MIN_PHOTO_FRAME_SIZE - 1e-10 &&
    x + width <= 1 + 1e-10 && y + height <= 1 + 1e-10;
}
