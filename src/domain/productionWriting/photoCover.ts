import { isAssetRef } from '../media/imageRef';
import type { WritingBlock, WritingTextBlock } from './document';
import { balanceWritingHeading } from './layout';
import { isFullPagePhotoFrame, isPhotoFrame, PHOTO_COVER_FIELD, type PhotoFrame } from './photoFrame';

export interface PhotoCrop { x: number; y: number; zoom: number }
export interface PhotoTitle { x: number; y: number; size: number; tone: 'light' | 'dark' }
export interface PhotoCoverImage { id: string; assetId?: string; name: string }
export interface PhotoCover {
  image?: PhotoCoverImage;
  crop: PhotoCrop;
  title: PhotoTitle;
  frame?: PhotoFrame;
  includeText?: boolean;
}

export const PHOTO_COVER_PAGE = { width: 595.28, height: 841.89 } as const;
export const DEFAULT_PHOTO_CROP: PhotoCrop = { x: .5, y: .5, zoom: 1 };
export const DEFAULT_PHOTO_COVER: PhotoCover = { crop: DEFAULT_PHOTO_CROP, title: { x: 0, y: .89, size: 50, tone: 'light' } };
export const MAX_PHOTO_ZOOM = 4;
export const MIN_PHOTO_TITLE_SIZE = 18;
export const MAX_PHOTO_TITLE_SIZE = 84;

export const unitPosition = (value: number) => Math.min(1, Math.max(0, value));
export const photoCoverFrame = (value: PhotoCover) => value.frame ?? PHOTO_COVER_FIELD;
export const photoCoverIncludesText = (value: PhotoCover) => value.includeText ?? !isFullPagePhotoFrame(photoCoverFrame(value));

export function photoImageBox(frameWidth: number, frameHeight: number, imageWidth: number, imageHeight: number, crop: PhotoCrop) {
  const scale = Math.max(frameWidth / imageWidth, frameHeight / imageHeight) * crop.zoom;
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return { x: (frameWidth - width) * crop.x, y: (frameHeight - height) * crop.y, width, height };
}

export function photoTitleBox(text: string, title: PhotoTitle, measure: (text: string, size: number) => number, frame = PHOTO_COVER_FIELD) {
  const frameWidth = frame.width * PHOTO_COVER_PAGE.width;
  const frameHeight = frame.height * PHOTO_COVER_PAGE.height;
  const inset = Math.min(frameWidth, frameHeight) * .052;
  const maxWidth = frameWidth - inset * 2;
  const maxHeight = frameHeight - inset * 2;
  const runs = [{ text }];
  const layout = (size: number) => {
    const lines = balanceWritingHeading(runs, maxWidth, (letter) => measure(letter, size));
    const lineHeight = size * 1.12;
    return { lines, lineHeight, height: lines.length * lineHeight, width: Math.max(...lines.map((line) => line.width)), size };
  };
  let box = layout(title.size);
  while (box.height > maxHeight) box = layout(box.size * .8);
  const travelX = Math.max(0, maxWidth - box.width);
  const travelY = Math.max(0, maxHeight - box.height);
  return { ...box, x: inset + travelX * title.x, y: inset + travelY * title.y, travelX, travelY, frameWidth, frameHeight };
}

export function splitPhotoCover(blocks: WritingBlock[]) {
  const heading = blocks.find((block): block is WritingTextBlock => block.kind === 'heading');
  if (!heading) return { heading, body: blocks };
  const index = blocks.indexOf(heading);
  return { heading, body: [...blocks.slice(0, index), ...blocks.slice(index + 1)] };
}

export function photoCoverTitle(heading: WritingTextBlock | undefined, projectTitle: string) {
  return heading ? heading.runs.map(({ text }) => text).join('') : projectTitle;
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const within = (value: unknown, min: number, max: number) => typeof value === 'number' && value >= min && value <= max;

export function isPhotoCover(value: unknown): value is PhotoCover {
  if (!isRecord(value)) return false;
  const { crop, title, image, frame, includeText } = value;
  return isRecord(crop) && within(crop.x, 0, 1) && within(crop.y, 0, 1) && within(crop.zoom, 1, MAX_PHOTO_ZOOM) &&
    isRecord(title) && within(title.x, 0, 1) && within(title.y, 0, 1) && within(title.size, MIN_PHOTO_TITLE_SIZE, MAX_PHOTO_TITLE_SIZE) &&
    (title.tone === 'light' || title.tone === 'dark') &&
    (frame === undefined || isPhotoFrame(frame)) && (includeText === undefined || typeof includeText === 'boolean') &&
    (image === undefined || (isRecord(image) && typeof image.id === 'string' && !!image.id &&
      typeof image.name === 'string' && (image.assetId === undefined || (typeof image.assetId === 'string' && isAssetRef(image.assetId)))));
}
