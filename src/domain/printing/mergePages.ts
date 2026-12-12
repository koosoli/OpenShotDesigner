/** User-facing ranges are one-based; PDF page indices are zero-based. */
export function mergePageIndices(range: string, count: number): number[] {
  if (!Number.isSafeInteger(count) || count < 1) throw new Error('This document has no pages.');
  if (!range.trim()) return Array.from({ length: count }, (_, i) => i);
  const output: number[] = [];
  for (const part of range.split(',')) {
    const match = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(part);
    if (!match) throw new Error('Use page numbers or ranges, for example 1, 3-5.');
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || start > end || end > count) throw new Error(`Choose pages between 1 and ${count} in ascending ranges.`);
    if (output.length + end - start + 1 > 10000) throw new Error('Select at most 10,000 pages.');
    for (let page = start; page <= end; page++) output.push(page - 1);
  }
  return output;
}
