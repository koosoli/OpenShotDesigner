import React from 'react';
import type { ScriptMark } from '../../types';
import type { CoverageSegment } from '../../domain/script/coverage';

/**
 * The highlighter ink behind one stretch of words. One wash of colour: the
 * selected shot, or else the most specific one (the one that starts last). The
 * other shots sharing the words are thin rules underneath, so a master covering
 * the whole scene stays visible without striping every line.
 */
export const coverageInk = (marks: readonly ScriptMark[], selectedShotId: string | null): React.CSSProperties => {
  const selected = marks.find((mark) => mark.shotId === selectedShotId);
  const top = selected ?? marks[marks.length - 1];
  const wash = `color-mix(in srgb, ${top.color} ${selected ? 45 : 24}%, transparent)`;
  const rules = marks.filter((mark) => mark !== top);
  return {
    backgroundImage: [
      ...rules.map((mark) => `linear-gradient(${mark.color}, ${mark.color})`),
      `linear-gradient(${wash}, ${wash})`,
    ].join(', '),
    backgroundSize: [...rules.map(() => '100% 2px'), '100% 100%'].join(', '),
    backgroundPosition: [...rules.map((_, i) => `0 calc(100% - ${i * 3}px)`), '0 0'].join(', '),
    backgroundRepeat: 'no-repeat',
    ...(selected ? { boxShadow: `0 0 0 1px ${selected.color}` } : {}),
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
    WebkitPrintColorAdjust: 'exact',
    printColorAdjust: 'exact',
  };
};

/**
 * A line's text with its covered passages inked and the letters invisible: laid
 * exactly under the real text, which keeps its single text node (selection
 * offsets and lining anchors are read off it).
 */
export const CoverageText: React.FC<{
  text: string;
  segments: readonly CoverageSegment<ScriptMark>[];
  selectedShotId: string | null;
}> = ({ text, segments, selectedShotId }) => (
  <>
    {segments.map((segment, index) => (
      <React.Fragment key={segment.start}>
        {text.slice(index ? segments[index - 1].end : 0, segment.start)}
        <span
          data-coverage={segment.marks.map((mark) => mark.id).join(' ')}
          className="rounded-[2px]"
          style={coverageInk(segment.marks, selectedShotId)}
        >
          {text.slice(segment.start, segment.end)}
        </span>
      </React.Fragment>
    ))}
    {text.slice(segments[segments.length - 1]?.end ?? 0)}
  </>
);
