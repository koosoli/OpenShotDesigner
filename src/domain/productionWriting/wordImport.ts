import { strFromU8, unzipSync } from 'fflate';
import { createId } from '../ids';
import type { WritingBlock, WritingRun, WritingTextBlock } from './document';

const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const strict = 'http://purl.oclc.org/ooxml/wordprocessingml/main';
const isWord = (el: Element) => el.namespaceURI === word || el.namespaceURI === strict;
const children = (parent: Element, tag: string) =>
  Array.from(parent.children).filter(el => isWord(el) && el.localName === tag);
const first = (parent: Element, tag: string) => children(parent, tag)[0];
const value = (el?: Element) => el?.getAttributeNS(el.namespaceURI, 'val') ?? '';
const enabled = (el?: Element) => !!el && !['false', 'off', '0', 'none'].includes(value(el));

export async function readWordFile(file: File) {
  if (!/\.docx$/i.test(file.name)) throw new Error('Save this document as a Word .docx file first.');
  if (file.size > 64 * 1024 * 1024) throw new Error('Word documents must be under 64 MB. Try exporting a PDF.');
  return wordBlocks(new Uint8Array(await file.arrayBuffer()));
}

function paragraph(p: Element): WritingTextBlock {
  const props = first(p, 'pPr');
  const style = props ? value(first(props, 'pStyle')).toLowerCase().replace(/\s/g, '') : '';
  const align = props && value(first(props, 'jc'));
  const kind = /^(title|heading1)$/.test(style) ? 'heading'
    : /^(subtitle|heading\d+)$/.test(style) ? 'subheading'
    : style.startsWith('listnumber') ? 'numbered'
    : style.startsWith('listbullet') || (props && first(props, 'numPr')) ? 'bullet' : 'paragraph';
  const runs: WritingRun[] = [];
  for (const run of Array.from(p.getElementsByTagNameNS(p.namespaceURI, 'r'))) {
    const format = first(run, 'rPr');
    const text = Array.from(run.children).filter(isWord).map(child => {
      if (child.localName === 't') return child.textContent ?? '';
      if (child.localName === 'br' || child.localName === 'cr') return '\n';
      return child.localName === 'tab' ? '    ' : '';
    }).join('');
    if (!text) continue;
    runs.push({ text,
      ...(format && enabled(first(format, 'b')) && { bold: true }),
      ...(format && enabled(first(format, 'i')) && { italic: true }),
      ...(format && enabled(first(format, 'u')) && { underline: true }),
    });
  }
  return { kind, runs, ...(align === 'center' || align === 'right' ? { align } : {}) };
}

/** Reflow the main story only. Never resolve external Word relationships or run embedded content. */
export function wordBlocks(bytes: Uint8Array): WritingBlock[] {
  let xml: string;
  try {
    const entries = unzipSync(bytes, { filter: entry =>
      entry.name === 'word/document.xml' && entry.originalSize <= 8 * 1024 * 1024 });
    const main = entries['word/document.xml'];
    if (!main) throw new Error();
    xml = strFromU8(main);
  } catch {
    throw new Error('Choose an unlocked Word .docx with a main document under 8 MB.');
  }
  if (/<!DOCTYPE/i.test(xml)) throw new Error('Unsupported Word XML.');
  const root = new DOMParser().parseFromString(xml, 'application/xml').documentElement;
  const body = isWord(root) && first(root, 'body');
  if (!body) throw new Error('The Word document is malformed.');
  const blocks: WritingBlock[] = [];
  for (const child of Array.from(body.children).filter(isWord)) {
    if (child.localName === 'p') blocks.push(paragraph(child));
    if (child.localName !== 'tbl') continue;
    const rows = children(child, 'tr').map(row => children(row, 'tc').map(cell =>
      children(cell, 'p').map(p => paragraph(p).runs.map(run => run.text).join('')).join('\n')));
    const columns = rows.reduce((max, row) => Math.max(max, row.length), 0);
    if (!columns) continue;
    if (columns > 64 || columns * rows.length > 20000) throw new Error('This Word table is too large. Export it as PDF instead.');
    for (const row of rows) while (row.length < columns) row.push('');
    blocks.push({ kind: 'table', id: createId('table'), width: 1, rows });
  }
  if (!blocks.some(block => block.kind === 'table' || ('runs' in block && block.runs.some(run => run.text.trim())))) {
    throw new Error('No readable Word text or tables. Export the document as PDF to retain artwork.');
  }
  return blocks;
}
