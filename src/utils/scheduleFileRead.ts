/**
 * Reading a schedule / call-sheet file into plain rows (Jamie,
 * 2026-12-30): Excel .xlsx/.xls through SheetJS (loaded only when a
 * file is picked, so it never weighs on first paint), Word .docx
 * through the existing word reader, .csv/.tsv as text. Recognition of
 * what the rows mean lives in domain/scheduling/scheduleFileImport.
 */
import { parseCsvRows } from '../domain/csv';
import { wordBlocks } from '../domain/productionWriting/wordImport';

export interface ScheduleFileContent {
  rows: string[][];
  paragraphs: string[];
}

const cellText = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    // A time-only cell arrives as a date in 1899; a date cell keeps its day.
    if (value.getFullYear() < 1900) {
      return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
    }
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  return String(value).trim();
};

export async function readScheduleFile(file: File): Promise<ScheduleFileContent> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.docx')) {
    const blocks = wordBlocks(new Uint8Array(await file.arrayBuffer()));
    const rows: string[][] = [];
    const paragraphs: string[] = [];
    for (const block of blocks) {
      if (block.kind === 'table') rows.push(...block.rows);
      else if (block.kind !== 'image') paragraphs.push(block.runs.map((run) => run.text).join(''));
    }
    return { rows, paragraphs };
  }
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const XLSX = await import('xlsx');
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const rows: string[][] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
      for (const row of sheetRows) rows.push(row.map(cellText));
    }
    if (!rows.some((row) => row.some((cell) => cell.trim()))) {
      throw new Error('The spreadsheet has no readable rows.');
    }
    return { rows, paragraphs: [] };
  }
  if (/\.(csv|tsv|txt)$/.test(name)) {
    return { rows: parseCsvRows(await file.text()), paragraphs: [] };
  }
  throw new Error('Choose an Excel (.xlsx/.xls/.csv) or Word (.docx) file.');
}
