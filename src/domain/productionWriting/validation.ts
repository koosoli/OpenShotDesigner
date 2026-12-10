import { isAssetRef } from '../media/imageRef';
import { isWritingFont, MIN_WRITING_BLOCK_WIDTH, type ProductionDocuments } from './document';
import { productionWritingKinds } from './collections';
import { isCoverStyle } from './coverPresentation';
import { isPhotoCover } from './photoCover';

const blockKinds = new Set(['paragraph', 'heading', 'subheading', 'bullet', 'numbered']);
const alignments = new Set(['left', 'center', 'right']);
const roles = new Set<string>(productionWritingKinds);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const optionalBoolean = (value: unknown): boolean => value === undefined || typeof value === 'boolean';

function validBlock(block: unknown): boolean {
  if (!isRecord(block)) return false;
  if (block.align !== undefined && (typeof block.align !== 'string' || !alignments.has(block.align))) return false;
  if (block.kind === 'image' || block.kind === 'table') {
    if (typeof block.id !== 'string' || !block.id ||
      typeof block.width !== 'number' || block.width < MIN_WRITING_BLOCK_WIDTH || block.width > 1 || !Number.isFinite(block.width)) return false;
    if (block.kind === 'image') return (block.assetId === undefined || (typeof block.assetId === 'string' && isAssetRef(block.assetId))) && typeof block.alt === 'string';
    const rows = block.rows;
    if (!Array.isArray(rows) || !rows.length || !Array.isArray(rows[0]) || !rows[0].length) return false;
    return rows.every((row: unknown) => Array.isArray(row) && row.length === rows[0].length &&
      row.every((cell: unknown) => typeof cell === 'string'));
  }
  return typeof block.kind === 'string' && blockKinds.has(block.kind) && Array.isArray(block.runs) &&
    block.runs.every((run: unknown) => isRecord(run) && typeof run.text === 'string' &&
      optionalBoolean(run.bold) && optionalBoolean(run.italic) && optionalBoolean(run.underline));
}

export function isProductionDocuments(value: unknown): value is ProductionDocuments {
  const ids = new Set<string>();
  return isRecord(value) && Object.entries(value).every(([role, blocks]) => {
    if (role === 'coverStyle') return isCoverStyle(blocks);
    if (role === 'photoCover') return isPhotoCover(blocks);
    if (role === 'fonts') return isRecord(blocks) && Object.entries(blocks).every(([kind, font]) => roles.has(kind) && isWritingFont(font));
    return roles.has(role) &&
    Array.isArray(blocks) && blocks.every((block: unknown) => {
      if (!validBlock(block)) return false;
      if (!isRecord(block) || typeof block.id !== 'string') return true;
      if (ids.has(block.id)) return false;
      ids.add(block.id);
      return true;
    });
  });
}
