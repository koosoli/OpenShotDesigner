import React from 'react';
import { Highlighter, SeparatorVertical } from 'lucide-react';
import type { ScriptMark, Shot } from '../../types';
import { coverageViewOf, showsHighlights, showsLines, type CoverageView } from '../../domain/script/coverage';
import { useLanguage } from '../../i18n/LanguageContext';

/** How shot coverage is drawn on the script, with a chip per lined shot. */
export const CoverageBar: React.FC<{
  view: CoverageView;
  onViewChange: (view: CoverageView) => void;
  /** Lined shots in script order. */
  marks: readonly ScriptMark[];
  shots: readonly Shot[];
  selectedShotId: string | null;
  onSelectMark: (mark: ScriptMark) => void;
}> = ({ view, onViewChange, marks, shots, selectedShotId, onSelectMark }) => {
  const { t } = useLanguage();
  const highlights = showsHighlights(view);
  const lines = showsLines(view);
  const numberById = new Map(shots.map((shot) => [shot.id, shot.shotNumber]));
  const toggle = (on: boolean) =>
    `px-2 py-0.5 rounded-md text-[11px] font-semibold flex items-center gap-1 border ${on ? 'bg-accent text-white border-transparent' : 'border-line-strong bg-surface text-ink-muted hover:text-ink'}`;
  return (
    <div className="px-2.5 py-1 border-b border-line bg-surface-sunken flex items-center gap-1.5 min-w-0">
      <div role="group" aria-label={t('script.shotCoverageInTheScript')} className="flex items-center gap-1 flex-shrink-0">
        <span className="text-[11px] font-semibold text-ink-muted mr-0.5">{t('scheduleDest.coverage')}</span>
        <button type="button" aria-pressed={highlights} onClick={() => onViewChange(coverageViewOf(!highlights, lines))} className={toggle(highlights)} title={t('script.highlightTheWordsEachShotCovers')}>
          <Highlighter className="w-3 h-3" aria-hidden /> {t('script.highlights')}
        </button>
        <button type="button" aria-pressed={lines} onClick={() => onViewChange(coverageViewOf(highlights, !lines))} className={toggle(lines)} title={t('script.classicLiningLinesInTheMargin')}>
          <SeparatorVertical className="w-3 h-3" aria-hidden /> {t('script.lines')}
        </button>
      </div>
      {view !== 'none' && marks.length > 0 && (
        <ul aria-label={t('script.linedShots')} className="flex items-center gap-1 overflow-x-auto custom-scrollbar min-w-0 py-0.5">
          {marks.map((mark) => {
            const label = numberById.get(mark.shotId) || mark.label;
            const active = mark.shotId === selectedShotId;
            return (
              <li key={mark.id} className="flex-shrink-0">
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectMark(mark)}
                  title={mark.description ? t('script.shotLabelDescription', { label, description: mark.description }) : t('script.shotLabel', { label })}
                  className={`inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface px-1.5 text-[10px] font-bold ${active ? 'ring-2 ring-accent' : ''}`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: mark.color }} aria-hidden />
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
